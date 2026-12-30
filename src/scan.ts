import { type Grid, type Img, findGrids, scaleGrid, settle, squareSize } from './vision';

type Source = HTMLCanvasElement | OffscreenCanvas;

function pixels(src: Source, k: number): Img {
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return x.getImageData(0, 0, c.width, c.height);
}

const MAX = 14e6; // pixels; keeps older phones alive
const fit = (src: Source, k: number) => Math.min(k, Math.sqrt(MAX / (src.width * src.height)));

/** Find charts, looking again at double size when the squares are tiny. Grids are in source coordinates. */
export function scan(src: Source): Grid[] {
  const size = (g: Grid[]) => (g[0] ? g[0].cols * g[0].rows : 0);
  const once = pixels(src, 1);
  let best = findGrids(once);
  // Colourwork: strong colour changes can hide thin lines, or there may be none drawn.
  const bolder = findGrids(once, true);
  if (size(bolder) > size(best) * 1.25) best = bolder;
  const k = fit(src, 2);
  if (k > 1.2 && (!best[0] || squareSize(best[0]) < 20)) {
    for (const steps of [false, true]) {
      const closer = findGrids(pixels(src, k), steps).map((g) => scaleGrid(g, 1 / k));
      if (size(closer) > size(best) * (steps ? 1.25 : 1.05)) best = closer;
    }
  }
  return best.map((g) => settle(once, g));
}

/** Pixels and matching grid at a size where each square is big enough to compare. */
export function forReading(src: Source, grid: Grid): { img: Img; grid: Grid } {
  const s = squareSize(grid);
  const k = s < 30 ? fit(src, 34 / s) : s > 70 ? 60 / s : 1;
  return { img: pixels(src, k), grid: scaleGrid(grid, k) };
}
