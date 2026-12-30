import { expect, it } from 'vitest';
import { type Img, cut, findGrids, group, guess, layout, settle } from './vision';

/** Paint a chart straight into pixels: 28px squares, `/` `\` `o` `.` marks, `~` for no square at all, `#` for grey. */
function paint(rows: string[], S = 28, pad = 30): Img {
  const width = rows[0].length * S + pad * 2 + 40, height = rows.length * S + pad * 2;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const dot = (x: number, y: number, v: number) => { const i = (Math.round(y) * width + Math.round(x)) * 4; data[i] = data[i + 1] = data[i + 2] = v; };
  rows.forEach((r, j) => [...r].forEach((m, i) => {
    if (m === '~') return;
    const x = pad + i * S, y = pad + j * S;
    if (m === '#') for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) dot(x + a, y + b, 170);
    for (let t = 0; t <= S; t++) { dot(x + t, y, 120); dot(x + t, y + S, 120); dot(x, y + t, 120); dot(x + S, y + t, 120); }
    for (let t = 7; t <= S - 7; t += 0.5) for (let w = -1; w <= 1; w++) {
      if (m === '/') dot(x + t + w, y + S - t, 20);
      if (m === '\\') dot(x + t + w, y + t, 20);
      const a = (t / S) * 30;
      if (m === 'o') dot(x + S / 2 + Math.cos(a) * (7 + w), y + S / 2 + Math.sin(a) * (7 + w), 20);
    }
    if (m === '.') for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) dot(x + S / 2 + a, y + S / 2 + b, 20);
  }));
  return { data, width, height };
}

const art = ['~~-----~~', '~-o/-\\o-~', '-o/---\\o-', '.-#o/\\-o.'];

it('finds the grid, the stepped outline and one group per symbol', () => {
  const img = paint(art);
  const [grid] = findGrids(img);
  expect([grid.cols, grid.rows]).toEqual([9, 4]);
  const { squares, outside } = cut(img, grid);
  expect(outside).toHaveLength(6);
  const groups = group(squares);
  const cells = layout(grid, groups, outside);
  const names = cells.map((r) => r.map((g) => (g < 0 ? '~' : { k: '-', p: '.', yo: 'o', k2tog: '/', ssk: '\\' }[guess(groups[g])!] ?? '#')).join(''));
  expect(names).toEqual(art);
});

it('finds nothing in a blank page', () => {
  expect(findGrids({ width: 200, height: 200, data: new Uint8ClampedArray(160000).fill(255) })).toEqual([]);
});

it('pulls a slightly wrong grid back onto the lines', () => {
  const img = paint(art), [grid] = findGrids(img);
  const off = { ...grid, quad: grid.quad.map(([x, y], i) => [x + [4, -3, 3, -4][i], y + [-3, 4, 3, -2][i]]) as typeof grid.quad };
  settle(img, off).quad.forEach((p, i) => p.forEach((v, k) => expect(Math.abs(v - grid.quad[i][k])).toBeLessThan(1.5)));
});
