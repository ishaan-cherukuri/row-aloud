/** Draws charts for the built-in example and the recognition tests. */
export type Mark = 'k' | 'p' | 'yo' | 'k2tog' | 'ssk' | 'sk2p' | 'cable' | '-' | '_' | 'x';
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function drawChart(ctx: Ctx, rows: Mark[][], size: number, x0: number, y0: number, step = 1) {
  const n = rows[0].length;
  ctx.lineCap = 'round';
  rows.forEach((row, r) => row.forEach((m, c) => {
    if (m === '-' || m === '_') return;
    const x = x0 + c * size, y = y0 + r * size, w = m === 'cable' ? 4 : 1;
    ctx.fillStyle = m === 'x' ? '#aab3bd' : '#fff';
    ctx.fillRect(x, y, size * w, size);
    ctx.strokeStyle = '#7d8a99'; ctx.lineWidth = Math.max(1, size / 26);
    ctx.strokeRect(x, y, size * w, size);
    ctx.strokeStyle = ctx.fillStyle = '#10243a'; ctx.lineWidth = Math.max(1.4, size / 11);
    const p = (...pts: number[]) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx.lineTo(x + pts[i] * size, y + pts[i + 1] * size); ctx.stroke(); };
    if (m === 'p') { ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size * 0.13, 0, 7); ctx.fill(); }
    if (m === 'yo') { ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size * 0.25, 0, 7); ctx.stroke(); }
    if (m === 'k2tog') p(0.26, 0.76, 0.74, 0.24);
    if (m === 'ssk') p(0.26, 0.24, 0.74, 0.76);
    if (m === 'sk2p') { p(0.22, 0.76, 0.5, 0.24, 0.78, 0.76); p(0.5, 0.24, 0.5, 0.76); }
    if (m === 'cable') { p(0.3, 0.85, 2.3, 0.15); p(1.7, 0.85, 3.7, 0.15); p(0.3, 0.15, 1.5, 0.45); p(2.5, 0.55, 3.7, 0.85); }
  }));
  ctx.fillStyle = '#10243a'; ctx.font = `600 ${size * 0.42}px "Atkinson Hyperlegible Next Variable", sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  rows.forEach((_, r) => ctx.fillText(String((rows.length - 1 - r) * step + 1), x0 + n * size + size * 0.25, y0 + (r + 0.54) * size));
}

const art = [
  'kkkkkYSYkkkkk',
  'kkkkY/k\\Ykkkk',
  'kkkY/kkk\\Ykkk',
  'kkY/kkkkk\\Ykk',
  'k\\YkkkkkkkY/k',
  'kk\\YkkkkkY/kk',
  'kkk\\YkkkY/kkk',
];
/** A small original lace diamond. The slants are drawn as they lean on the right side of the fabric. */
export const EXAMPLE: Mark[][] = art.map((r) => [...r].map((c) => {
  if (c === 'Y') return 'yo';
  if (c === 'S') return 'sk2p';
  if (c === 'k') return 'k';
  return c === '\\' ? 'ssk' : 'k2tog';
}));
