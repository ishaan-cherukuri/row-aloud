import type { Grid } from './vision';
import { scan } from './scan';

export interface Page { label: string; canvas: HTMLCanvasElement; grids: Grid[] }

const LONG = 3000;
/** White margin, so a screenshot cropped right to the chart's edge still shows its outer lines. */
const PAD = 24;

function draw(source: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const k = Math.min(1, LONG / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)) + PAD * 2; c.height = Math.max(1, Math.round(h * k)) + PAD * 2;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(source, PAD, PAD, c.width - PAD * 2, c.height - PAD * 2);
  return c;
}

const size = (p: Page) => (p.grids[0] ? p.grids[0].cols * p.grids[0].rows : 0);
const breathe = () => new Promise((r) => setTimeout(r));

/** Returns pages worth showing, and the index of the one with the biggest chart. */
export async function openFile(file: Blob & { name?: string }, say: (s: string) => void): Promise<{ pages: Page[]; best: number }> {
  if (file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf')) return openPdf(file, say);
  // An <img> opens whatever the browser can show and applies a photo's own rotation.
  const img = new Image(), url = URL.createObjectURL(file);
  img.src = url;
  try { await img.decode(); }
  catch { throw new Error("I couldn't open that file. Try a JPEG, a PNG, a screenshot or a PDF."); }
  finally { URL.revokeObjectURL(url); }
  const canvas = draw(img, img.naturalWidth || 1000, img.naturalHeight || 1000);
  say('Looking for the chart…'); await breathe();
  return { pages: [{ label: '', canvas, grids: scan(canvas) }], best: 0 };
}

async function openPdf(file: Blob, say: (s: string) => void) {
  say('Opening the PDF…');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), wasmUrl: '/pdfjs/wasm/', standardFontDataUrl: '/pdfjs/standard_fonts/', cMapUrl: '/pdfjs/cmaps/', cMapPacked: true });
  const doc = await task.promise.catch((e: Error) => {
    throw new Error(e.name === 'PasswordException' ? 'That PDF has a password. Take a screenshot of the chart and open that instead.' : "I couldn't open that PDF. A screenshot of the chart will work too.");
  });
  const pages: Page[] = [];
  const count = Math.min(doc.numPages, 40); // shortcut: first 40 pages only, raise if longer pattern books come up
  for (let n = 1; n <= count; n++) {
    say(`Looking for charts: page ${n} of ${count}…`);
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 2400 / Math.max(base.width, base.height), offsetX: PAD, offsetY: PAD });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width) + PAD * 2; canvas.height = Math.round(viewport.height) + PAD * 2;
    await page.render({ canvas, viewport }).promise;
    const grids = scan(canvas).filter((g) => g.cols * g.rows >= 12);
    page.cleanup();
    if (grids.length || count === 1) pages.push({ label: `Page ${n}`, canvas, grids });
    else { canvas.width = 0; if (n === count && !pages.length) throw new Error("I couldn't find a chart in that PDF. Take a screenshot of just the chart and open that."); }
    await breathe();
  }
  await task.destroy();
  return { pages, best: pages.reduce((b, p, i) => (size(p) > size(pages[b]) ? i : b), 0) };
}
