import { CONT, OUTSIDE } from './pattern';

/** Everything here is plain array work on RGBA pixels, so it runs on-device and in tests. */
export interface Img { data: Uint8ClampedArray; width: number; height: number }
export type Pt = [number, number];
/** Corners: top left, top right, bottom right, bottom left. */
export interface Grid { quad: [Pt, Pt, Pt, Pt]; cols: number; rows: number }

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

function luma({ data, width, height }: Img): Float32Array {
  const g = new Float32Array(width * height);
  for (let i = 0; i < g.length; i++) g[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
  return g;
}

/** Pixels on a dark line at least `min` long, running along the axis with stride `along`. */
function lines(g: Float32Array, w: number, h: number, vertical: boolean, min: number, steps: boolean): Uint8Array {
  const across = vertical ? 1 : w, along = vertical ? w : 1;
  const nAcross = vertical ? w : h, nAlong = vertical ? h : w;
  const on = new Uint8Array(g.length), keep = new Uint8Array(g.length);
  const D = 4;
  for (let a = D; a < nAcross - D; a++) {
    for (let b = 0; b < nAlong; b++) {
      const i = a * across + b * along;
      // Darker than what lies a few pixels to both sides: a thin line, not the edge of a filled square.
      if (g[i] < Math.min(g[i - D * across], g[i + D * across]) - 12) on[i] = 1;
      else if (steps && Math.abs(g[i - across] - g[i + across]) > 40) on[i] = 1;
    }
  }
  for (let a = 1; a < nAcross - 1; a++) {
    let start = -1, last = -9;
    for (let b = 0; b <= nAlong; b++) {
      const i = a * across + b * along;
      const hit = b < nAlong && (on[i] || on[i - across] || on[i + across]);
      if (hit) { if (start < 0) start = b; last = b; }
      else if (start >= 0 && (b - last > 3 || b === nAlong)) {
        if (last - start >= min) for (let k = start; k <= last; k++) if (on[a * across + k * along]) keep[a * across + k * along] = 1;
        start = -1;
      }
    }
  }
  return keep;
}

interface Comb { offset: number; pitch: number; count: number; score: number }

/** Fit evenly spaced teeth to a profile, allowing for missing lines (cables) and extra-bold ones (every 10th). */
function comb(raw: Float64Array): Comb | null {
  const n = raw.length;
  const p = new Float64Array(n);
  for (let i = 0; i < n; i++) p[i] = Math.max(raw[i], raw[i - 1] ?? 0, raw[i + 1] ?? 0);
  const peaks: number[] = [];
  for (let i = 1; i < n - 1; i++) if (raw[i] > 0 && raw[i] >= raw[i - 1] && raw[i] > raw[i + 1]) peaks.push(raw[i]);
  if (peaks.length < 3) return null;
  peaks.sort((a, b) => b - a);
  const cap = peaks[Math.min(peaks.length - 1, 3)] * 0.6;
  if (cap <= 0) return null;
  for (let i = 0; i < n; i++) p[i] = Math.min(1, p[i] / cap);
  const lo = p.findIndex((v) => v > 0.25), hi = n - 1 - [...p].reverse().findIndex((v) => v > 0.25);
  const span = hi - lo;
  let all: { pitch: number; offset: number; score: number }[] = [];
  for (let pitch = 7; pitch <= span / 2; pitch += Math.max(0.05, (pitch * pitch) / span / 6)) {
    let best = { pitch, offset: 0, score: -1 };
    for (let off = 0; off < pitch; off += 1) {
      let s = 0, k = 0;
      for (let x = lo - 1 + off; x <= hi + 1; x += pitch) { s += p[Math.round(x)] ?? 0; k++; }
      if (k > 2 && s / k > best.score) best = { pitch, offset: lo - 1 + off, score: s / k };
    }
    all.push(best);
  }
  if (!all.length) return null;
  const top = Math.max(...all.map((a) => a.score));
  // Every multiple of the true spacing also scores well, so take the smallest that does.
  all = all.filter((a) => a.score >= top * 0.8);
  const near = all.filter((a) => a.pitch < all[0].pitch * 1.12);
  let { pitch, offset } = near.reduce((a, b) => (b.score > a.score ? b : a));
  // Snap each tooth to the real line and refit.
  for (let round = 0; round < 3; round++) {
    let sx = 0, sk = 0, sxx = 0, skx = 0, m = 0;
    for (let k = 0, x = offset; x <= hi + 2; k++, x = offset + k * pitch) {
      const r = Math.max(2, pitch * 0.18);
      let w = 0, c = 0;
      for (let i = Math.ceil(x - r); i <= x + r; i++) if (raw[i] > 0) { const v = Math.min(raw[i], cap); w += v; c += v * i; }
      if (w < cap * 0.4) continue;
      const at = c / w; m++; sx += at; sk += k; sxx += k * k; skx += k * at;
    }
    if (m < 3) break;
    const slope = (m * skx - sk * sx) / (m * sxx - sk * sk);
    offset = (sx - slope * sk) / m; pitch = slope;
  }
  let first = Infinity, last = -1, hits = 0;
  for (let k = -1; offset + k * pitch <= hi + pitch * 0.3; k++) {
    const x = Math.round(offset + k * pitch);
    if (Math.max(p[x] ?? 0, p[x - 1] ?? 0, p[x + 1] ?? 0) > 0.15) { first = Math.min(first, k); last = k; hits++; }
  }
  if (last <= first) return null;
  return { offset: offset + first * pitch, pitch, count: last - first, score: hits / (last - first + 1) };
}

/** Find every chart-like grid in the image, biggest first. `steps` also treats colour changes as lines. */
export function findGrids(img: Img, steps = false): Grid[] {
  const { width: w, height: h } = img;
  const g = luma(img);
  const V = lines(g, w, h, true, 12, steps), H = lines(g, w, h, false, 12, steps);
  // Join line pixels into connected blobs on a coarse mesh.
  const S = 4, bw = Math.ceil(w / S), bh = Math.ceil(h / S);
  const block = new Uint8Array(bw * bh), label = new Int32Array(bw * bh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (V[y * w + x] || H[y * w + x]) block[((y / S) | 0) * bw + ((x / S) | 0)] = 1;
  const blobs: { id: number; x0: number; x1: number; y0: number; y1: number }[] = [];
  let id = 0;
  for (let i = 0; i < block.length; i++) {
    if (!block[i] || label[i]) continue;
    const b = { id: ++id, x0: bw, x1: 0, y0: bh, y1: 0 };
    const stack = [i]; label[i] = id;
    while (stack.length) {
      const j = stack.pop()!, x = j % bw, y = (j / bw) | 0;
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, k = ny * bw + nx;
        if (nx >= 0 && ny >= 0 && nx < bw && ny < bh && block[k] && !label[k]) { label[k] = id; stack.push(k); }
      }
    }
    if ((b.x1 - b.x0) * S > 40 && (b.y1 - b.y0) * S > 20) blobs.push(b);
  }
  const found: { grid: Grid; size: number }[] = [];
  blobs.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
  for (const b of blobs.slice(0, 12)) {
    const vx: number[] = [], vy: number[] = [], hx: number[] = [], hy: number[] = [];
    for (let y = b.y0 * S; y < Math.min(h, (b.y1 + 1) * S); y++) for (let x = b.x0 * S; x < Math.min(w, (b.x1 + 1) * S); x++) {
      if (label[((y / S) | 0) * bw + ((x / S) | 0)] !== b.id) continue;
      if (V[y * w + x]) { vx.push(x); vy.push(y); }
      if (H[y * w + x]) { hx.push(x); hy.push(y); }
    }
    const cx = ((b.x0 + b.x1) * S) / 2, cy = ((b.y0 + b.y1) * S) / 2;
    const R = Math.ceil(Math.hypot((b.x1 - b.x0 + 2) * S, (b.y1 - b.y0 + 2) * S) / 2) + 4;
    const profile = (xs: number[], ys: number[], t: number, vert: boolean, every = 1) => {
      const out = new Float64Array(R * 2 + 1), c = Math.cos(t), s = Math.sin(t);
      for (let i = 0; i < xs.length; i += every) {
        const dx = xs[i] - cx, dy = ys[i] - cy;
        out[Math.round(vert ? dx * c + dy * s : dy * c - dx * s) + R]++;
      }
      return out;
    };
    let tilt = 0, coarse = 0, best = -1;
    const every = Math.max(1, ((vx.length + hx.length) / 30000) | 0);
    const angles = Array.from({ length: 41 }, (_, i) => -5 + i * 0.25);
    for (const d of [...angles, ...[-3, -2, -1, 1, 2, 3].map((k) => k * 0.05)]) {
      const fine = Math.abs(d) < 0.2 && d !== 0;
      const t = (d * Math.PI) / 180 + (fine ? coarse : 0);
      let q = 0;
      for (const v of profile(vx, vy, t, true, every)) q += v * v;
      for (const v of profile(hx, hy, t, false, every)) q += v * v;
      const e = t === 0 ? q * 1.02 : q;
      if (e > best) { best = e; tilt = t; }
      if (d === 5) coarse = tilt;
    }
    const X = comb(profile(vx, vy, tilt, true)), Y = comb(profile(hx, hy, tilt, false));
    if (!X || !Y || X.count < 3 || Y.count < 2 || X.score < 0.6 || Y.score < 0.6) continue;
    if (X.pitch / Y.pitch > 4 || Y.pitch / X.pitch > 4) continue;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const at = (u: number, v: number): Pt => [cx + u * c - v * s, cy + u * s + v * c];
    const [u0, u1] = [X.offset - R, X.offset - R + X.pitch * X.count], [v0, v1] = [Y.offset - R, Y.offset - R + Y.pitch * Y.count];
    const grid = trim(img, { cols: X.count, rows: Y.count, quad: [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)] });
    found.push({ size: grid.cols * grid.rows, grid });
  }
  return found.sort((a, b) => b.size - a.size).map((f) => f.grid);
}

/** Map unit-square coordinates to the image, allowing for a photo taken at an angle. */
export function warp([a, b, c, d]: Grid['quad']): (u: number, v: number) => Pt {
  const sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1];
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const m = [b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1], a[1]];
  return (u, v) => { const k = g * u + h * v + 1; return [(m[0] * u + m[1] * v + m[2]) / k, (m[3] * u + m[4] * v + m[5]) / k]; };
}

const N = 20; // samples per square side

/** How strongly a line shows on one side of a square: 0 for none, towards 1 for black on a paler colour. */
function edgeMeter(img: Img, { quad, cols, rows }: Grid, steps: boolean) {
  const to = warp(quad), px = sampler(img);
  return (r: number, c: number, vertical: boolean) => {
    const hits: number[] = [];
    for (let t = 0.12; t < 0.9; t += 0.07) {
      const g = (o: number) => {
        const [x, y] = vertical ? to((c + o) / cols, (r + t) / rows) : to((c + t) / cols, (r + o) / rows);
        return px(x, y, 0) * 0.3 + px(x, y, 1) * 0.59 + px(x, y, 2) * 0.11;
      };
      let line = 255;
      for (let o = -0.14; o <= 0.141; o += 0.02) line = Math.min(line, g(o));
      // Palest nearby point on each side, so a symbol's own strokes don't hide the line.
      const side = Math.min(Math.max(g(-0.18), g(-0.22), g(-0.27)), Math.max(g(0.18), g(0.22), g(0.27)));
      let step = 0;
      for (let k = 0; steps && k < 3; k++) {
        const at = (o: number) => { const [x, y] = vertical ? to((c + o) / cols, (r + t) / rows) : to((c + t) / cols, (r + o) / rows); return px(x, y, k); };
        step = Math.max(step, Math.abs(at(-0.2) - at(0.2)));
      }
      // A change of colour is a boundary even where no line is visible.
      hits.push(Math.max((side - line) / (side + 25), step > 40 ? 0.5 : 0));
    }
    return median(hits);
  };
}

/** Drop outer rows and columns with no fully ruled square in them, such as a strip of row-number arrows. */
function trim(img: Img, grid: Grid): Grid {
  const { cols, rows } = grid, edge = edgeMeter(img, grid, true), min = 0.06;
  const ruled = (r: number, c: number) => edge(r, c, true) > min && edge(r, c + 1, true) > min && edge(r, c, false) > min && edge(r + 1, c, false) > min;
  const colOk = (c: number) => { for (let r = 0; r < rows; r++) if (ruled(r, c)) return true; return false; };
  const rowOk = (r: number) => { for (let c = 0; c < cols; c++) if (ruled(r, c)) return true; return false; };
  let [c0, c1, r0, r1] = [0, cols, 0, rows];
  while (c1 - c0 > 3 && !colOk(c0)) c0++;
  while (c1 - c0 > 3 && !colOk(c1 - 1)) c1--;
  while (r1 - r0 > 2 && !rowOk(r0)) r0++;
  while (r1 - r0 > 2 && !rowOk(r1 - 1)) r1--;
  const to = warp(grid.quad), at = (c: number, r: number) => to(c / cols, r / rows);
  // And put back an outer strip whose border was cropped away: the cross lines still run into it.
  const inside = (c: number, r: number) => { const [x, y] = at(c, r); return x >= 0 && y >= 0 && x < img.width && y < img.height; };
  const crossed = (n: number, f: (i: number) => number) => median(Array.from({ length: n + 1 }, (_, i) => f(i))) > min * 2;
  if (inside(c0 - 0.8, r0) && crossed(r1 - r0, (i) => edge(r0 + i, c0 - 1, false))) c0--;
  if (inside(c1 + 0.8, r0) && crossed(r1 - r0, (i) => edge(r0 + i, c1, false))) c1++;
  if (inside(c0, r0 - 0.8) && crossed(c1 - c0, (i) => edge(r0 - 1, c0 + i, true))) r0--;
  if (inside(c0, r1 + 0.8) && crossed(c1 - c0, (i) => edge(r1, c0 + i, true))) r1++;
  return { cols: c1 - c0, rows: r1 - r0, quad: [at(c0, r0), at(c1, r0), at(c1, r1), at(c0, r1)] };
}

export interface Square { row: number; col: number; width: number; bg: number[]; ink: Float32Array; amount: number }
export interface Group { width: number; members: Square[]; bg: number[]; ink: Float32Array; amount: number }

function sampler({ data, width, height }: Img) {
  return (x: number, y: number, ch: number) => {
    x = Math.min(width - 1.001, Math.max(0, x)); y = Math.min(height - 1.001, Math.max(0, y));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * width + x0) * 4 + ch, r = width * 4;
    return (data[i] * (1 - fx) + data[i + 4] * fx) * (1 - fy) + (data[i + r] * (1 - fx) + data[i + r + 4] * fx) * fy;
  };
}

/** Cut the grid into squares, joining those with no line between them. Also lists squares outside the edge of a stepped chart. */
export function cut(img: Img, grid: Grid, join = true): { squares: Square[]; outside: [number, number][] } {
  const { cols, rows } = grid;
  const to = warp(grid.quad), px = sampler(img);
  const sample = (r: number, c: number, wide: number) => {
    const inset = 0.13, W = N * wide, rgb = new Float32Array(W * N * 3);
    for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
      for (let q = 0; q < 4; q++) {
        const u = c + inset + ((wide - 2 * inset) * (i + 0.25 + (q & 1) * 0.5)) / W, v = r + inset + ((1 - 2 * inset) * (j + 0.25 + (q >> 1) * 0.5)) / N;
        const [x, y] = to(u / cols, v / rows);
        for (let k = 0; k < 3; k++) rgb[(j * W + i) * 3 + k] += px(x, y, k) / 4;
      }
    }
    return rgb;
  };
  const measure = (r: number, c: number, wide: number): Square => {
    const rgb = sample(r, c, wide), n = rgb.length / 3;
    const bg = [0, 1, 2].map((k) => { const a: number[] = []; for (let i = 0; i < n; i += 1) a.push(rgb[i * 3 + k]); a.sort((x, y) => x - y); return a[(a.length * 0.6) | 0]; });
    const ink = new Float32Array(n);
    let amount = 0;
    for (let i = 0; i < n; i++) {
      const d = (Math.abs(rgb[i * 3] - bg[0]) + Math.abs(rgb[i * 3 + 1] - bg[1]) + Math.abs(rgb[i * 3 + 2] - bg[2])) / 3;
      ink[i] = Math.min(1, Math.max(0, (d - 22) / 70)); amount += ink[i];
    }
    amount /= N * N;
    return { row: r, col: c, width: wide, bg, ink, amount };
  };
  const edge = edgeMeter(img, grid, false);
  const vEdge = Array.from({ length: rows }, (_, r) => Array.from({ length: cols + 1 }, (_, c) => edge(r, c, true)));
  const hEdge = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols }, (_, c) => edge(r, c, false)));
  const cutoff = (e: number[][]) => Math.min(0.1, Math.max(0.03, median(e.flat().filter((x) => x > 0.03)) * 0.3));
  const vCut = cutoff(vEdge), hCut = cutoff(hEdge);
  const single = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => measure(r, c, 1)));
  // Two plain squares of different colours have a boundary even where no line shows. A shaded cable doesn't count.
  const shift = (a?: Square, b?: Square) => !!a && !!b && a.amount < 0.02 && b.amount < 0.02 && a.bg.some((v, k) => Math.abs(v - b.bg[k]) > 40);
  const missing = vEdge.map((e, r) => e.map((x, c) => x < vCut && !shift(single[r][c - 1], single[r][c])));
  const open = hEdge.map((e, r) => e.map((x, c) => x < hCut && !shift(single[r - 1]?.[c], single[r]?.[c])));
  const gaps = missing.flatMap((r) => r.slice(1, -1)), linesReliable = gaps.filter(Boolean).length < gaps.length * 0.4;

  const page = [0, 1, 2].map((k) => median(single.flat().map((s) => s.bg[k]).sort((a, b) => b - a).slice(0, Math.max(1, (rows * cols) >> 3))));
  const out = single.map((r) => r.map(() => false));
  if (linesReliable) {
    const blank = (r: number, c: number) => single[r][c].amount < 0.02 && single[r][c].bg.every((v, k) => Math.abs(v - page[k]) < 30);
    const queue: [number, number][] = [];
    const visit = (r: number, c: number) => { if (r >= 0 && c >= 0 && r < rows && c < cols && !out[r][c] && blank(r, c)) { out[r][c] = true; queue.push([r, c]); } };
    // If even the marked squares have no border on a side, the picture was cropped there: that says nothing about shape.
    const cropped = (side: [boolean, Square][]) => {
      const m = side.filter(([, q]) => q.amount > 0.03);
      return side.every(([gap]) => gap) || m.filter(([gap]) => gap).length > m.length / 2;
    };
    const along = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
    const sides: { gaps: [boolean, Square][]; at: (i: number) => [number, number] }[] = [
      { gaps: along(rows, (r) => [missing[r][0], single[r][0]]), at: (r) => [r, 0] },
      { gaps: along(rows, (r) => [missing[r][cols], single[r][cols - 1]]), at: (r) => [r, cols - 1] },
      { gaps: along(cols, (c) => [open[0][c], single[0][c]]), at: (c) => [0, c] },
      { gaps: along(cols, (c) => [open[rows][c], single[rows - 1][c]]), at: (c) => [rows - 1, c] },
    ];
    for (const { gaps: g, at } of sides) if (!cropped(g)) g.forEach(([gap], i) => { if (gap) visit(...at(i)); });
    while (queue.length) {
      const [r, c] = queue.pop()!;
      if (missing[r][c]) visit(r, c - 1);
      if (missing[r][c + 1]) visit(r, c + 1);
      if (open[r][c]) visit(r - 1, c);
      if (open[r + 1][c]) visit(r + 1, c);
    }
  }
  const squares: Square[] = [], outside: [number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (out[r][c]) { outside.push([r, c]); continue; }
    let wide = 1;
    while (join && linesReliable && c + wide < cols && missing[r][c + wide] && !out[r][c + wide]) wide++;
    squares.push(wide === 1 ? single[r][c] : measure(r, c, wide));
    c += wide - 1;
  }
  return { squares, outside };
}

function prepare(s: Square): Float32Array {
  // Centre the mark, then blur, so a pixel or two of drift doesn't matter.
  const W = s.ink.length / N;
  let x0 = W, x1 = -1, y0 = N, y1 = -1;
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) if (s.ink[j * W + i] > 0.35) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  const lim = (v: number) => Math.max(-3, Math.min(3, Math.round(v)));
  const dx = x1 < 0 ? 0 : lim((x0 + x1 - W + 1) / 2), dy = x1 < 0 ? 0 : lim((y0 + y1 - N + 1) / 2);
  const out = new Float32Array(s.ink.length);
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
    let t = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const x = i + dx + a, y = j + dy + b;
      if (x >= 0 && y >= 0 && x < W && y < N) t += s.ink[y * W + x];
    }
    out[j * W + i] = t / 9;
  }
  return out;
}

const BLANK = 0.015;
/** 0 for identical marks; above about 0.36 they are different symbols. */
export function differs(a: { ink: Float32Array; amount: number; bg: number[] }, b: typeof a): number {
  const tone = Math.max(...a.bg.map((v, k) => Math.abs(v - b.bg[k])));
  if (tone > 42) return 9;
  if (a.amount < BLANK && b.amount < BLANK) return tone / 100;
  if (a.amount < BLANK || b.amount < BLANK) return 5;
  let diff = 0, all = 0;
  for (let i = 0; i < a.ink.length; i++) { diff += Math.abs(a.ink[i] - b.ink[i]); all += Math.max(a.ink[i], b.ink[i]); }
  return diff / (all || 1);
}

/** Group squares that look alike. Errs towards splitting: two groups can share a name, but one group can't hold two symbols. */
export function group(squares: Square[], strict = 0.36): Group[] {
  const groups: Group[] = [];
  const ready = squares.map((s) => ({ s, f: { ink: prepare(s), amount: s.amount, bg: s.bg } }));
  const add = (g: Group, r: (typeof ready)[number]) => {
    const n = g.members.length;
    if (n < 40) {
      for (let i = 0; i < g.ink.length; i++) g.ink[i] = (g.ink[i] * n + r.f.ink[i]) / (n + 1);
      g.bg = g.bg.map((v, k) => (v * n + r.f.bg[k]) / (n + 1));
      g.amount = (g.amount * n + r.f.amount) / (n + 1);
    }
    g.members.push(r.s);
  };
  const nearest = (r: (typeof ready)[number]) => {
    let best: Group | null = null, d = strict;
    for (const g of groups) if (g.width === r.s.width) { const x = differs(g, r.f); if (x < d) { d = x; best = g; } }
    return best;
  };
  for (const r of ready) {
    const g = nearest(r);
    if (g) add(g, r); else groups.push({ width: r.s.width, members: [r.s], bg: [...r.f.bg], ink: r.f.ink.slice(), amount: r.f.amount });
  }
  // Second pass against settled averages.
  for (const g of groups) g.members = [];
  for (const r of ready) (nearest(r) ?? groups.find((g) => g.width === r.s.width && differs(g, r.f) < 9) ?? groups.find((g) => g.width === r.s.width)!).members.push(r.s);
  const how = (g: Group, s: Square) => differs(g, { ink: prepare(s), amount: s.amount, bg: s.bg });
  for (const g of groups) if (g.members.length < 600) {
    const d = new Map(g.members.map((m) => [m, how(g, m)]));
    g.members.sort((a, b) => d.get(b)! - d.get(a)!); // least typical first, so mistakes are easy to spot
  }
  return groups.filter((g) => g.members.length).sort((a, b) => b.members.length - a.members.length);
}

/** Suggest a name for simple, near-universal marks. Anything doubtful returns null. */
/** `paper` is how bright the palest squares are, so a dim photo is judged by its own white. */
export function guess(g: Group, paper = 255): 'k' | 'p' | 'yo' | 'k2tog' | 'ssk' | null {
  if (g.width > 1) return null;
  const light = Math.min(...g.bg) > Math.min(200, paper - 45);
  if (g.amount < BLANK) return light ? 'k' : null; // grey means purl to one publisher and "no stitch" to another
  const on: Pt[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (g.ink[j * N + i] > 0.3) on.push([i, j]);
  if (on.length < 4) return null;
  const xs = on.map((p) => p[0]), ys = on.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = x1 - x0 + 1, h = y1 - y0 + 1, fill = on.length / (w * h);
  const mx = xs.reduce((a, b) => a + b) / on.length, my = ys.reduce((a, b) => a + b) / on.length;
  if (light && w > h * 2.2 && h < N * 0.4 && fill > 0.6) return 'p';
  if (light && h > w * 2.5 && w < N * 0.4 && fill > 0.6) return 'k';
  const ratio = w / h;
  const hole = g.ink[Math.round((y0 + y1) / 2) * N + Math.round((x0 + x1) / 2)];
  if (light && w < N * 0.62 && h < N * 0.62 && fill > 0.6 && hole > 0.6 && ratio > 0.7 && ratio < 1.4) return 'p';
  if (ratio > 0.6 && ratio < 1.5 && w > N * 0.35 && hole < 0.35) {
    // A ring has ink in all eight directions and stays a steady distance from the middle.
    const seen = new Set<number>(); let far = 0, close = 9;
    for (const [x, y] of on) {
      const dx = (x - (x0 + x1) / 2) / (w / 2), dy = (y - (y0 + y1) / 2) / (h / 2), r = Math.hypot(dx, dy);
      seen.add(Math.round((Math.atan2(dy, dx) / Math.PI) * 4 + 8) % 8); far = Math.max(far, r); close = Math.min(close, r);
    }
    if (seen.size === 8 && far < 1.22 && close > 0.2) return 'yo';
  }
  if (!light) return null;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of on) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  const lean = sxy / Math.sqrt(sxx * syy || 1);
  if (Math.abs(lean) > 0.86 && ratio > 0.4 && ratio < 2.2) return lean < 0 ? 'k2tog' : 'ssk';
  return null;
}

/** Lay groups back out as a chart grid of group numbers. */
export function layout(grid: Grid, groups: Group[], outside: [number, number][]): number[][] {
  const cells = Array.from({ length: grid.rows }, () => Array<number>(grid.cols).fill(CONT));
  for (const [r, c] of outside) cells[r][c] = OUTSIDE;
  groups.forEach((g, i) => g.members.forEach((m) => { cells[m.row][m.col] = i; }));
  return cells;
}

/** Side length of a typical square in pixels. */
/** Nudge the four corners until the grid sits right on the drawn lines: photos bend and tilt more than the first fit allows. */
export function settle(img: Img, grid: Grid): Grid {
  const { cols, rows } = grid, px = sampler(img), size = squareSize(grid);
  const edges: [number, number, boolean][] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    if (r < rows) edges.push([c, r + 0.25, true], [c, r + 0.75, true]);
    if (c < cols) edges.push([c + 0.25, r, false], [c + 0.75, r, false]);
  }
  const every = Math.ceil(edges.length / 2500), used = edges.filter((_, i) => i % every === 0);
  const score = (quad: Grid['quad']) => {
    const to = warp(quad);
    let sum = 0;
    for (const [c, r, vertical] of used) {
      const g = (o: number) => { const [x, y] = to((vertical ? c + o : c) / cols, (vertical ? r : r + o) / rows); return px(x, y, 1); };
      const line = (g(-0.03) + g(0) * 2 + g(0.03)) / 4;
      sum += Math.max(0, Math.min(60, Math.min(g(-0.2), g(0.2)) - line)); // capped, so bold symbols can't pull it
    }
    return sum;
  };
  let quad = grid.quad.map((p) => [...p]) as Grid['quad'], best = score(quad);
  const before = best;
  for (let step = size * 0.16; step > 0.2; step /= 2) for (let again = 0, moved = true; moved && again < 8; again++) {
    moved = false;
    for (let i = 0; i < 4; i++) for (const k of [0, 1] as const) for (const d of [-step, step]) {
      const next = quad.map((p) => [...p]) as Grid['quad'];
      next[i][k] += d;
      const got = score(next);
      if (got > best) { best = got; quad = next; moved = true; }
    }
  }
  return best > before * 1.06 ? { ...grid, quad } : grid; // a grid that already fits is left alone
}

export function squareSize({ quad: [a, b, , d], cols, rows }: Grid): number {
  return Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]) / cols, Math.hypot(d[0] - a[0], d[1] - a[1]) / rows);
}

export const scaleGrid = (g: Grid, k: number): Grid => ({ ...g, quad: g.quad.map(([x, y]) => [x * k, y * k]) as Grid['quad'] });
