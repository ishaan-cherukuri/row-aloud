import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import './style.css';
import { type Chart, type ChartSymbol, type Row, type Stitch, ALL, CONT, LIBRARY, OUTSIDE, asText, check, colour, defaults, find, maybeEveryOther, rowLabel, writeRows } from './pattern';
import { type Grid, type Group, type Img, type Pt, cut, differs, group, guess, layout, squareSize, warp } from './vision';
import { forReading, scan } from './scan';
import { type Page, openFile } from './open';
import { decode, encode, validate } from './share';
import { EXAMPLE, drawChart } from './draw';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type Kid = Node | string | false | null | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.includes('-')) e.setAttribute(k, String(v)); else (e as unknown as Record<string, unknown>)[k] = v;
  e.append(...kids.filter((k): k is Node | string => !!k || k === ''));
  return e;
}
const input = (id: string) => $<HTMLInputElement>(id), select = (id: string) => $<HTMLSelectElement>(id);

// ---- State -------------------------------------------------------------

let chart: Chart = { title: '', symbols: [], cells: [], options: { ...defaults } };
/** Everything tied to a picture. Null when the chart came from a link. */
let pic: { pages: Page[]; page: number; which: number; grid: Grid; read: { img: Img; grid: Grid }; groups: Group[] } | null = null;
let isExample = false;
/** Symbols whose name was suggested and nobody has confirmed. */
let suggested = new Set<number>();
let rows: Row[] = [];
let at = 0;
let reading = false;
let lit: number | null = null; // symbol outlined on the chart
let picked: [number, number] | null = null; // square being corrected

const tell = (s: string) => { $('status').textContent = s; };
const warn = (s: string) => { $('alert').textContent = s; };
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode: nothing to do */ } } };

// ---- Reading the picture -----------------------------------------------

function read(keep: boolean) {
  if (!pic) return;
  const old = keep ? pic.groups.map((g, i) => ({ g, stitch: chart.symbols[i]?.stitch ?? null, sure: !suggested.has(i) })) : [];
  pic.read = forReading(pic.pages[pic.page].canvas, pic.grid);
  const { squares, outside } = cut(pic.read.img, pic.read.grid, input('join').checked);
  pic.groups = group(squares);
  suggested = new Set();
  const isPlain = (g: Group) => g.amount < 0.015, squaresIn = (l: Group[]) => l.reduce((n, g) => n + g.members.length, 0);
  const plain = pic.groups.filter(isPlain);
  const paper = Math.max(0, ...pic.groups.map((g) => Math.min(...g.bg)));
  const colourwork = squaresIn(plain) > squares.length * 0.9 && plain.some((g) => Math.max(...g.bg) - Math.min(...g.bg) > 45);
  chart.symbols = pic.groups.map((g, i): ChartSymbol => {
    const match = old.filter((o) => o.stitch && o.g.width === g.width).map((o) => ({ o, d: differs(o.g, g) })).sort((a, b) => a.d - b.d)[0];
    if (match && match.d < 0.36) { if (!match.o.sure) suggested.add(i); return { width: g.width, stitch: match.o.stitch }; }
    suggested.add(i);
    if (colourwork && isPlain(g)) return { width: g.width, stitch: colour(`colour ${String.fromCharCode(65 + (i % 26))}`) };
    const name = guess(g, paper);
    if (!name) suggested.delete(i);
    return { width: g.width, stitch: name && { ...find(name) } };
  });
  chart.cells = layout(pic.read.grid, pic.groups, outside);
  if (!keep) Object.assign(chart.options, { repeatFrom: 0, repeatTo: 0 });
  picked = lit = null; at = 0;
  $<HTMLDetailsElement>('key-box').open = $<HTMLDetailsElement>('setup').open = !isExample;
}

function useGrid(grid: Grid) {
  if (!pic) return;
  pic.grid = grid;
  read(false);
  renderAll();
}

/** Used when no grid is found, so the corners have somewhere to start. */
const fallback = (c: HTMLCanvasElement): Grid => {
  const [a, b, d, e] = [c.width * 0.1, c.width * 0.9, c.height * 0.1, c.height * 0.9];
  return { cols: 10, rows: 10, quad: [[a, d], [b, d], [b, e], [a, e]] };
};

function choose(page: number, which: number) {
  if (!pic) return;
  pic.page = page; pic.which = which;
  const p = pic.pages[page], grid = p.grids[which];
  $<HTMLDetailsElement>('adjust').open = !grid;
  if (grid) warn('');
  else warn("I couldn't find the squares. Move the four corner markers onto the chart's corners, then type how many squares across and how many rows.");
  useGrid(grid ?? fallback(p.canvas));
}

async function load(file: Blob & { name?: string }) {
  warn(''); tell('Opening…');
  document.body.setAttribute('aria-busy', 'true');
  try {
    const { pages, best } = await openFile(file, tell);
    history.replaceState(null, '', location.pathname);
    isExample = false; stopReading();
    chart = { title: (file.name ?? '').replace(/\.[^.]+$/, ''), symbols: [], cells: [], options: { ...defaults, words: chart.options.words } };
    input('join').checked = true; rowsKnown = false;
    pic = { pages, page: 0, which: 0, grid: fallback(pages[0].canvas), read: forReading(pages[0].canvas, fallback(pages[0].canvas)), groups: [] };
    choose(best, 0);
    const g = pic.grid;
    const tiny = squareSize(g) < 15; // below this, symbols are too few pixels to tell apart
    tell(!pages[best].grids[0] ? '' : `Found a chart: ${g.cols} squares across, ${g.rows} rows. ${tiny ? "It's very small, so expect mistakes. A larger picture will read better: zoom in on the chart before taking the screenshot." : "Now check the symbols against your pattern's key."}`);
    $('picture').scrollIntoView({ block: 'start' });
  } catch (e) {
    tell(''); warn(e instanceof Error && e.message.startsWith('I ') ? e.message : "Something went wrong reading that file. A screenshot of just the chart often works better.");
  } finally { document.body.removeAttribute('aria-busy'); }
}

// ---- The picture ---------------------------------------------------------

const view = $<HTMLCanvasElement>('view');

/** The visible part of the page: the chart plus a margin. Adjusting shows the whole page. */
function windowOn(): { x: number; y: number; w: number; h: number } {
  const c = pic!.pages[pic!.page].canvas;
  if ($<HTMLDetailsElement>('adjust').open) return { x: 0, y: 0, w: c.width, h: c.height };
  const xs = pic!.grid.quad.map((p) => p[0]), ys = pic!.grid.quad.map((p) => p[1]);
  const m = Math.max(24, (Math.max(...xs) - Math.min(...xs)) * 0.06);
  const x = Math.max(0, Math.min(...xs) - m), y = Math.max(0, Math.min(...ys) - m);
  return { x, y, w: Math.min(c.width, Math.max(...xs) + m) - x, h: Math.min(c.height, Math.max(...ys) + m) - y };
}

function renderPicture() {
  if (!pic) return;
  const { grid } = pic, src = pic.pages[pic.page].canvas, win = windowOn();
  const adjusting = $<HTMLDetailsElement>('adjust').open;
  const px = Math.min(2, devicePixelRatio || 1), k = Math.min(3, ($('stage').clientWidth * px) / win.w);
  view.width = win.w * k; view.height = win.h * k;
  const x = view.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, win.x, win.y, win.w, win.h, 0, 0, view.width, view.height);
  const to = warp(grid.quad);
  const p = (c: number, r: number): Pt => { const [a, b] = to(c / grid.cols, r / grid.rows); return [(a - win.x) * k, (b - win.y) * k]; };
  const box = (c: number, r: number, w: number, h = 1) => { x.beginPath(); for (const q of [p(c, r), p(c + w, r), p(c + w, r + h), p(c, r + h)]) x.lineTo(...q); x.closePath(); };
  const now = rows[at]?.chartRow;
  if (!adjusting && now !== null && now !== undefined) {
    x.globalCompositeOperation = 'multiply'; x.fillStyle = '#ffd84d'; box(0, now, grid.cols); x.fill();
    x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#10243a'; x.lineWidth = 2 * px; x.stroke();
  }
  if (adjusting) {
    x.strokeStyle = '#0b63ce'; x.lineWidth = px;
    x.beginPath();
    for (let c = 0; c <= grid.cols; c++) { x.moveTo(...p(c, 0)); x.lineTo(...p(c, grid.rows)); }
    for (let r = 0; r <= grid.rows; r++) { x.moveTo(...p(0, r)); x.lineTo(...p(grid.cols, r)); }
    x.stroke();
  }
  if (lit !== null) {
    x.strokeStyle = '#0b63ce'; x.lineWidth = 3 * px;
    chart.cells.forEach((row, r) => row.forEach((s, c) => { if (s === lit) { box(c, r, chart.symbols[s].width); x.stroke(); } }));
  }
  if (picked) { x.strokeStyle = '#0b63ce'; x.lineWidth = 5 * px; box(picked[1], picked[0], chart.symbols[chart.cells[picked[0]][picked[1]]]?.width ?? 1); x.stroke(); }
  view.setAttribute('aria-label', `The chart, ${grid.cols} squares across and ${grid.rows} rows. Every row is written out under The words. Use arrow keys to pick a square and correct it.`);
  $('frame').querySelectorAll('.corner').forEach((n) => n.remove());
  if (adjusting) grid.quad.forEach((q, i) => $('frame').append(corner(i, q, win)));
}

function corner(i: number, q: Pt, win: { x: number; y: number; w: number; h: number }) {
  const b = el('button', { className: 'corner', 'aria-label': `${['Top left', 'Top right', 'Bottom right', 'Bottom left'][i]} corner. Arrow keys move it.` });
  const place = () => { const [x, y] = pic!.grid.quad[i]; b.style.left = `${((x - win.x) / win.w) * 100}%`; b.style.top = `${((y - win.y) / win.h) * 100}%`; };
  const move = (x: number, y: number) => { const c = pic!.pages[pic!.page].canvas; const quad = [...pic!.grid.quad] as Grid['quad']; quad[i] = [Math.min(c.width, Math.max(0, x)), Math.min(c.height, Math.max(0, y))]; pic!.grid = { ...pic!.grid, quad }; place(); };
  place(); void q;
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    b.onpointermove = (m) => { const r = view.getBoundingClientRect(); move(win.x + ((m.clientX - r.left) / r.width) * win.w, win.y + ((m.clientY - r.top) / r.height) * win.h); };
    b.onpointerup = b.onpointercancel = () => { b.onpointermove = b.onpointerup = b.onpointercancel = null; reread(); };
  };
  b.onkeydown = (e) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1, [x, y] = pic!.grid.quad[i];
    move(x + d[0] * n, y + d[1] * n); later(() => { reread(); document.querySelectorAll<HTMLElement>('.corner')[i]?.focus(); });
  };
  return b;
}

let timer = 0;
const later = (f: () => void) => { clearTimeout(timer); timer = window.setTimeout(f, 400); };
function reread() { warn(''); read(true); renderAll(); }

view.onclick = (e) => {
  if (!pic || $<HTMLDetailsElement>('adjust').open) return;
  const r = view.getBoundingClientRect(), win = windowOn();
  const X = win.x + ((e.clientX - r.left) / r.width) * win.w, Y = win.y + ((e.clientY - r.top) / r.height) * win.h;
  // Nearest square centre; exact enough and works for tilted photos.
  const to = warp(pic.grid.quad); let best: [number, number] = [0, 0], d = Infinity;
  chart.cells.forEach((row, i) => row.forEach((_, c) => { const [a, b] = to((c + 0.5) / pic!.grid.cols, (i + 0.5) / pic!.grid.rows), q = (a - X) ** 2 + (b - Y) ** 2; if (q < d) { d = q; best = [i, c]; } }));
  pick(...best);
};
view.onkeydown = (e) => {
  const d = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] } as Record<string, number[]>)[e.key];
  if (!d || !pic || $<HTMLDetailsElement>('adjust').open) return;
  e.preventDefault(); e.stopPropagation();
  const last = chart.cells.length - 1, wide = chart.cells[0].length;
  let [r, c] = picked ?? [last + (d[0] ? 1 : 0), wide - (d[1] ? 0 : 1)];
  do { r += d[0]; c += d[1]; } while (d[1] && chart.cells[r]?.[c] === CONT);
  if (r >= 0 && c >= 0 && r <= last && c < wide) pick(r, c);
};

function pick(r: number, c: number) {
  while (c > 0 && chart.cells[r][c] === CONT) c--;
  picked = [r, c];
  const row = rows.findIndex((q) => q.chartRow === r);
  if (row >= 0) goTo(row, false);
  renderPicture(); renderFix();
}

const nameOf = (i: number) => { const s = chart.symbols[i]?.stitch; return s ? (s.none || s.colour || s.abbr === s.say ? s.say : `${s.abbr}, ${s.say}`) : `symbol ${i + 1}, not named yet`; };

function renderFix() {
  const box = $('fix');
  box.hidden = !picked;
  if (!picked || !pic) return;
  const [r, c] = picked, now = chart.cells[r][c], wide = chart.cells[0].length;
  const which = `${rows.find((q) => q.chartRow === r)?.number ?? ''}`, from = wide - c - (chart.symbols[now]?.width ?? 1) + 1;
  const sel = el('select', {}, ...chart.symbols.map((_, i) => el('option', { value: String(i), textContent: nameOf(i) })), el('option', { value: 'new', textContent: 'A different symbol' }), el('option', { value: String(OUTSIDE), textContent: 'Not part of the chart' }));
  sel.value = String(now);
  sel.onchange = () => {
    const w = chart.symbols[now]?.width ?? 1;
    let next = Number(sel.value);
    if (sel.value === 'new') { next = addSymbol(w, r, c); $<HTMLDetailsElement>('key-box').open = true; }
    const nw = next >= 0 ? chart.symbols[next].width : 1;
    for (let k = 1; k < w; k++) chart.cells[r][c + k] = now; // un-join what was there
    if (w > 1 && nw < w) { const single = addSymbol(1, r, c); for (let k = 0; k < w; k++) chart.cells[r][c + k] = single; }
    place(r, c, next, nw);
    renderAll(); renderFix(); box.querySelector('select')?.focus();
  };
  const width = el('input', { type: 'number', min: '1', max: String(wide - c), value: String(chart.symbols[now]?.width ?? 1) });
  width.onchange = () => { const w = Math.min(wide - c, Math.max(1, Number(width.value) || 1)); joinLike(r, c, w); renderAll(); renderFix(); box.querySelector('input')?.focus(); };
  box.replaceChildren(
    el('p', { role: 'status' }, el('strong', {}, `Row ${which}, square ${from} from the right: ${now === OUTSIDE ? 'not part of the chart' : nameOf(now)}`)),
    el('div', { className: 'fields' },
      el('label', {}, 'This square is', sel),
      now >= 0 && el('label', {}, 'One symbol covering this many squares', width)),
    el('button', { onclick: () => { picked = null; renderPicture(); renderFix(); view.focus({ preventScroll: true }); } }, 'Done'));
}

/** A new group cut from the picture at one spot. */
function addSymbol(width: number, r: number, c: number): number {
  const g = pic!.read.grid, to = warp(g.quad);
  const q = ([[c, r], [c + width, r], [c + width, r + 1], [c, r + 1]] as Pt[]).map(([u, v]) => to(u / g.cols, v / g.rows)) as Grid['quad'];
  const s = cut(pic!.read.img, { quad: q, cols: 1, rows: 1 }, false).squares[0];
  const base = s ?? { bg: [255, 255, 255], ink: new Float32Array(400), amount: 0 };
  pic!.groups.push({ width, members: [{ ...base, row: r, col: c, width }], bg: base.bg, ink: base.ink, amount: base.amount });
  return chart.symbols.push({ width, stitch: null }) - 1;
}

function place(r: number, c: number, s: number, w: number) {
  chart.cells[r][c] = s;
  for (let k = 1; k < w; k++) chart.cells[r][c + k] = CONT;
}

/** Join squares into one symbol here and everywhere the same run of squares appears. */
function joinLike(r: number, c: number, w: number) {
  const old = chart.cells[r][c], had = chart.symbols[old].width;
  if (w === had) return;
  const run = chart.cells[r].slice(c, c + Math.max(w, had));
  const next = addSymbol(w, r, c), single = w < had ? addSymbol(1, r, c + w) : -1;
  chart.cells.forEach((row, i) => {
    for (let k = 0; k + run.length <= row.length; k++) if (run.every((v, j) => row[k + j] === v)) {
      if (single >= 0) for (let j = 0; j < had; j++) row[k + j] = single;
      place(i, k, next, w);
      for (let j = k + w; row[j] === CONT; j++) row[j] = next; // the tail of a symbol we cut into
      k += Math.max(w, had) - 1;
    }
  });
}

// ---- The symbols -----------------------------------------------------------

function swatch(r: number, c: number, width: number, height: number): HTMLCanvasElement {
  const { img, grid } = pic!.read, to = warp(grid.quad);
  const [x0, y0] = to(c / grid.cols, r / grid.rows), [x1, y1] = to((c + width) / grid.cols, (r + 1) / grid.rows);
  const w = Math.max(1, Math.round(x1 - x0)), h = Math.max(1, Math.round(y1 - y0));
  const cv = el('canvas', { width: w, height: h });
  const from = pic!.pages[pic!.page].canvas, k = from.width / img.width;
  cv.width = w * 2; cv.height = h * 2;
  cv.getContext('2d')!.drawImage(from, x0 * k, y0 * k, w * k, h * k, 0, 0, w * 2, h * 2);
  cv.style.height = `${height}px`;
  return cv;
}

function renderSymbols() {
  if (!pic) return;
  const count = chart.symbols.map(() => 0);
  const where: [number, number][][] = chart.symbols.map(() => []);
  chart.cells.forEach((row, r) => row.forEach((s, c) => { if (s >= 0) { count[s]++; where[s].push([r, c]); } }));
  const used = chart.symbols.map((_, i) => i).filter((i) => count[i]);
  const blank = used.filter((i) => !chart.symbols[i].stitch).length, unsure = used.filter((i) => suggested.has(i)).length;
  $('key-note').textContent = isExample
    ? 'This is an example. On your own chart, name each symbol once and every square like it is filled in.'
    : blank ? `${blank} of ${used.length} symbols still need a name. Find each one in your pattern's key. Two of these can have the same name.`
      : unsure ? "I've suggested names for the common ones. Symbols vary between designers, so check them against your pattern's key."
        : `All ${used.length} symbols are named.`;
  $('confirm').hidden = isExample || !!blank || !unsure;
  $('key-sum').textContent = `The ${used.length} symbols`;
  // Unnamed first, then by how often they appear.
  used.sort((a, b) => Number(!!chart.symbols[a].stitch) - Number(!!chart.symbols[b].stitch) || count[b] - count[a]);
  $('symbols').replaceChildren(...used.map((i) => symbolItem(i, count[i], where[i])));
}

function symbolItem(i: number, count: number, where: [number, number][]) {
  const sym = chart.symbols[i], s = sym.stitch;
  const known = s && ALL.some((a) => a.abbr === s.abbr && a.say === s.say);
  const sel = el('select', { id: `sym-${i}` }, el('option', { value: '', textContent: 'Choose a stitch' }),
    ...Object.entries(LIBRARY).map(([label, list]) => {
      const fits = list.filter((q) => q.none || (label === 'Cables' ? q.uses === sym.width : true));
      return fits.length ? el('optgroup', { label }, ...fits.map((q) => el('option', { value: q.abbr, textContent: q.abbr === q.say ? q.say : `${q.abbr}: ${q.say}` }))) : '';
    }),
    el('option', { value: 'colour', textContent: 'A yarn colour' }), el('option', { value: 'custom', textContent: 'Something else' }));
  sel.value = !s ? '' : s.colour ? 'colour' : known ? s.abbr : 'custom';
  if (sel.value === '' && s) sel.value = 'custom';
  sel.onchange = () => {
    const v = sel.value;
    sym.stitch = !v ? null : v === 'colour' ? colour('') : v === 'custom' ? { abbr: '', say: '', wsAbbr: '', wsSay: '', uses: sym.width, makes: sym.width } : { ...ALL.find((q) => q.abbr === v)! };
    if (sym.stitch?.counts && sym.width > 1) Object.assign(sym.stitch, { uses: 1, makes: 1 });
    suggested.delete(i); renderAll();
    ($(`sym-${i}-abbr`) ?? $(`sym-${i}`))?.focus();
  };
  const best = pic!.groups[i].members.at(-1), typical = where.find(([r, c]) => best?.row === r && best.col === c) ?? where[0];
  const pictureOf = swatch(...typical, sym.width, 64); pictureOf.className = 'swatch'; pictureOf.setAttribute('aria-hidden', 'true');
  // The least typical members are where a wrong grouping would show.
  const odd = pic!.groups[i].members.slice(0, 3).filter((m) => count > 3 && where.some(([r, c]) => r === m.row && c === m.col) && pic!.groups[i].amount > 0.015);
  // Where to look on a paper chart, or what to tell a helper: the first one met while knitting.
  const [fr, fc] = where.reduce((a, b) => (b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a));
  const spot = isExample ? '' : ` First in row ${rows.find((q) => q.chartRow === fr)?.number ?? 1}, square ${chart.cells[0].length - fc - sym.width + 1} from the right.`;
  const li = el('li', { className: s ? '' : 'unnamed' }, pictureOf,
    el('div', {}, el('label', { htmlFor: sel.id }, `Symbol ${i + 1}`), sel,
      el('p', { className: 'hint need' }, `${count} ${count === 1 ? 'square' : 'places'}${sym.width > 1 ? `, ${sym.width} squares wide` : ''}. ${!s ? 'Needs a name.' : suggested.has(i) && !isExample ? 'Suggested: check your key.' : ''}${spot}`)));
  if (odd.length && !isExample) li.append(el('div', { className: 'odd hint' }, 'Tap any that don\'t match:', ...odd.map((m) => el('button', { 'aria-label': `Check a square in this group, row ${rows.find((q) => q.chartRow === m.row)?.number}`, onclick: () => { pick(m.row, m.col); $('fix').scrollIntoView({ block: 'nearest' }); $('fix').querySelector('select')?.focus(); } }, swatch(m.row, m.col, m.width, 42)))));
  if (s && (sel.value === 'custom' || s.colour)) li.append(custom(i, s));
  li.onmouseenter = li.onfocus = () => { lit = i; renderPicture(); };
  li.onmouseleave = () => { lit = null; renderPicture(); };
  li.addEventListener('focusin', () => { if (lit !== i) { lit = i; renderPicture(); } });
  li.addEventListener('focusout', () => { lit = null; renderPicture(); });
  return li;
}

function custom(i: number, s: Stitch) {
  const text = (id: string, label: string, value: string, set: (v: string) => void) => {
    const f = el('input', { type: 'text', id: `sym-${i}-${id}`, value, maxLength: 160, autocomplete: 'off' });
    f.oninput = () => { set(f.value.trim()); renderWords(); save(); };
    return el('label', {}, label, f);
  };
  const num = (label: string, value: number, set: (v: number) => void) => {
    const f = el('input', { type: 'number', min: '0', max: '99', value: String(value), inputMode: 'numeric' });
    f.oninput = () => { set(Math.min(99, Math.max(0, Math.round(Number(f.value)) || 0))); renderWords(); save(); };
    return el('label', {}, label, f);
  };
  if (s.colour) return el('div', { className: 'custom' }, text('abbr', 'Colour name', s.abbr, (v) => { s.abbr = s.say = s.wsAbbr = s.wsSay = v || `colour ${i + 1}`; }));
  return el('div', { className: 'custom fields' },
    text('abbr', 'Short name', s.abbr, (v) => { if (s.wsAbbr === s.abbr) s.wsAbbr = v; s.abbr = v; }),
    text('say', 'What to do, in words', s.say, (v) => { if (s.wsSay === s.say) s.wsSay = v; s.say = v; }),
    chart.options.worked === 'flat' && chart.options.everyRow && text('ws', 'On wrong-side rows', s.wsSay, (v) => { s.wsSay = v; s.wsAbbr = v; }),
    num('Stitches it uses', s.uses, (v) => { s.uses = v; }), num('Stitches it leaves', s.makes, (v) => { s.makes = v; }));
}

// ---- The words ---------------------------------------------------------------

/** True once the person has said whether the chart draws every row. */
let rowsKnown = false;
const sayRows = (everyRow: boolean) => {
  chart.options.everyRow = everyRow; rowsKnown = true;
  renderWords(); save(); $('words').focus();
  tell(everyRow ? 'Kept every row.' : 'Added the rows between.');
};
$('rows-all').onclick = () => sayRows(true);
$('rows-half').onclick = () => sayRows(false);

function renderWords() {
  const o = chart.options;
  rows = chart.cells.length ? writeRows(chart) : [];
  at = Math.min(at, Math.max(0, rows.length - 1));
  if (document.activeElement !== $('title')) input('title').value = chart.title;
  select('worked').value = o.worked; select('every').value = o.everyRow ? 'yes' : 'no'; select('between').value = o.between;
  select('full').value = o.words ? 'yes' : 'no'; select('side').value = o.firstSide;
  for (const [id, v] of [['first', o.firstRow], ['rep-a', o.repeatFrom], ['rep-b', o.repeatTo]] as const) if (document.activeElement !== $(id)) input(id).value = String(v);
  $('between-l').hidden = o.everyRow; $('side-l').hidden = o.worked === 'round';

  $('h-words').dataset.title = chart.title;
  $('setup-sum').textContent = `${o.worked === 'round' ? 'In the round' : 'Worked flat'}, chart shows ${o.everyRow ? 'every row' : 'every other row'}, in ${o.words ? 'full words' : 'abbreviations'}`;
  document.querySelector('main')!.classList.toggle('example', isExample);

  const missing = rows.some((r) => r.uses === null), problems = check(rows), box = $('checks');
  box.className = missing || problems.length ? 'bad' : '';
  const Row_ = o.worked === 'round' ? 'Round' : 'Row';
  box.replaceChildren(
    el('p', {}, el('strong', {}, missing ? 'Some squares have no name yet.' : problems.length ? 'The stitch counts don\'t add up.' : 'The stitch counts add up.'),
      missing ? ` They're marked in the rows below.${pic ? ' Name them under The symbols.' : ''}` : problems.length
        ? ' A symbol may have the wrong name, or a square was misread. Some patterns change the count on purpose.' : ' Each row uses exactly the stitches the row before it leaves.'),
    ...(problems.length ? [el('ul', {}, ...problems.slice(0, 6).map((p) => el('li', {}, `${Row_} ${p.row} needs ${p.needs} ${p.needs === 1 ? 'stitch' : 'stitches'}, but ${Row_.toLowerCase()} ${p.prev} leaves ${p.has}.`)),
      problems.length > 6 && el('li', {}, `And ${problems.length - 6} more.`))] : []));
  $('rows-ask').hidden = rowsKnown || !pic || isExample || !maybeEveryOther(chart);

  const hasRepeat = o.repeatFrom > 0 && o.repeatTo >= o.repeatFrom;
  $('list').replaceChildren(...rows.map((r, i) => {
    const text = el('span'); marked(text, r.text);
    const li = el('li', { className: i === at ? 'now' : '' }, el('b', {}, `${rowLabel(r, o)}`), text, !hasRepeat && r.makes !== null && el('small', {}, `  ${r.makes} ${r.makes === 1 ? 'stitch' : 'stitches'}`));
    if (i === at) li.setAttribute('aria-current', 'true');
    li.onclick = () => { if (!getSelection()?.toString()) goTo(i, false); };
    return li;
  }));
  $('list').hidden = reading;
  if (reading) renderReader(false);
}

function marked(into: HTMLElement, text: string) {
  into.append(...text.split(/(\(symbol \d+\))/).map((t, i) => (i % 2 ? el('mark', {}, t) : t)));
}

function goTo(i: number, speak = true) {
  at = Math.min(rows.length - 1, Math.max(0, i));
  $('list').querySelectorAll('li').forEach((li, k) => { li.classList.toggle('now', k === at); if (k === at) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current'); });
  renderPicture();
  if (reading) renderReader(speak);
  store.set('place', String(at)); if (location.hash) store.set(`place${location.hash.slice(-24)}`, String(at));
}

let voice = false, slow = false, lock: WakeLockSentinel | null = null;
function say() {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const r = rows[at], u = new SpeechSynthesisUtterance(`${chart.options.worked === 'round' ? 'Round' : 'Row'} ${r.number}. ${r.spoken}.`);
  u.lang = 'en'; u.rate = slow ? 0.65 : 0.9;
  speechSynthesis.speak(u);
}

function renderReader(speak: boolean) {
  const box = $('reader'), r = rows[at];
  if (!box.firstChild) {
    const tick = (label: string, on: boolean, f: (v: boolean) => void) => { const t = el('input', { type: 'checkbox', checked: on }); t.onchange = () => f(t.checked); return el('label', { className: 'tick' }, t, label); };
    box.append(
      el('div', { id: 'live', 'aria-live': 'polite', 'aria-atomic': 'true' }, el('p', { className: 'which' }), el('p', { className: 'now-row' })),
      el('div', { className: 'steps' }, el('button', { id: 'back', onclick: () => goTo(at - 1) }, 'Back'), el('button', { id: 'next', className: 'main', onclick: () => goTo(at + 1) }, 'Next row')),
      el('div', { className: 'tools' },
        'speechSynthesis' in window && tick('Say each row aloud', voice, (v) => { voice = v; $('live').setAttribute('aria-live', v ? 'off' : 'polite'); if (v) say(); else speechSynthesis.cancel(); }),
        'speechSynthesis' in window && tick('Slowly', slow, (v) => { slow = v; if (voice) say(); }),
        'speechSynthesis' in window && el('button', { onclick: say }, 'Say it again'),
        el('button', { onclick: () => { stopReading(); renderWords(); $('knit').focus(); } }, 'Show all the rows')));
  }
  const text = box.querySelector<HTMLElement>('.now-row')!;
  box.querySelector('.which')!.textContent = `${rowLabel(r, chart.options)}, ${at + 1} of ${rows.length}`;
  text.textContent = ''; marked(text, r.text);
  $<HTMLButtonElement>('back').disabled = at === 0; $<HTMLButtonElement>('next').disabled = at === rows.length - 1;
  if (speak && voice) say();
}

function startReading() {
  if (!rows.length) return;
  reading = true; $('reader').hidden = false; $('list').hidden = true; $('knit').hidden = true;
  renderReader(true); $('reader').scrollIntoView({ block: 'center' }); $('next').focus({ preventScroll: true });
  void navigator.wakeLock?.request('screen').then((l) => { lock = l; }, () => {});
}
function stopReading() {
  reading = false; $('reader').hidden = true; $('list').hidden = false; $('knit').hidden = false;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  void lock?.release(); lock = null;
}
document.addEventListener('keydown', (e) => {
  if (!reading || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.('input[type=text],input[type=number],select,.corner,canvas')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goTo(at + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goTo(at - 1); }
  if (e.key === 'Escape') { stopReading(); renderWords(); $('knit').focus(); }
});

// ---- Everything together --------------------------------------------------------

function renderPages() {
  if (!pic) return;
  const all = pic.pages.flatMap((p, i) => p.grids.map((g, k) => ({ i, k, g, label: p.label })));
  const big = Math.max(...all.map((a) => a.g.cols * a.g.rows), 0);
  const list = all.filter((a) => a.g.cols * a.g.rows > Math.min(30, big / 8)).slice(0, 12);
  $('pages').hidden = list.length < 2;
  $('pages').replaceChildren(...list.map((a) => el('button', { 'aria-pressed': String(a.i === pic!.page && a.k === pic!.which), onclick: () => choose(a.i, a.k) }, `${a.label ? a.label + ': ' : ''}${a.g.cols} by ${a.g.rows}`)));
}

function renderAll() {
  if (pic) {
    if (document.activeElement !== $('cols')) input('cols').value = String(pic.grid.cols);
    if (document.activeElement !== $('rows')) input('rows').value = String(pic.grid.rows);
    $('chart-note').textContent = isExample ? 'This is an example. Tap a row in the words to find it here.' : 'Tap any square to correct it.';
  }
  renderPages(); renderWords(); renderPicture(); renderSymbols(); renderFix(); save();
}

/** Remember the words, never the picture. */
function save() {
  // Kept ready, because Safari only allows copying straight after a tap.
  encode(chart).then((c) => { code = c; }, () => {});
  if (!isExample && chart.cells.length) store.set('chart', JSON.stringify(chart));
}
let code = '';

function showWithoutPicture(c: Chart, note: string, place: number) {
  chart = c; pic = null; isExample = false; at = place;
  document.querySelector('main')!.classList.add('shared');
  tell(note); renderWords(); save();
}
function showWithPicture() { document.querySelector('main')!.classList.remove('shared'); }

async function example() {
  await document.fonts.ready;
  const size = 56, c = document.createElement('canvas');
  c.width = size * 14.4; c.height = size * 7.8;
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  drawChart(x, EXAMPLE, size, size * 0.4, size * 0.4, 2);
  isExample = true;
  chart = { title: 'Example: lace diamond', symbols: [], cells: [], options: { ...defaults, everyRow: false } };
  const grids = scan(c), grid = grids[0];
  pic = { pages: [{ label: '', canvas: c, grids }], page: 0, which: 0, grid, read: forReading(c, grid), groups: [] };
  read(false);
  // The example is read like any other chart; only its one unusual symbol is named for you.
  chart.symbols.forEach((s, i) => { if (!s.stitch) s.stitch = { ...find(EXAMPLE[pic!.groups[i].members[0].row][pic!.groups[i].members[0].col]) }; });
  suggested.clear();
  at = 2;
  showWithPicture(); renderAll();
}

async function start() {
  const m = location.hash.match(/^#c=(.+)$/);
  if (m) {
    try {
      const c = await decode(m[1]);
      return showWithoutPicture(c, 'Someone turned this chart into words for you.', Number(store.get(`place${location.hash.slice(-24)}`)) || 0);
    } catch { warn("That link is damaged or incomplete. Ask for it to be sent again. Here's an example instead."); }
  }
  await example();
  const old = store.get('chart');
  if (old && !m) try {
    const c = validate(JSON.parse(old));
    $('status').replaceChildren(`You were working on ${c.title || 'a chart'}. `, el('button', { onclick: () => { showWithoutPicture(c, `Carrying on with ${c.title || 'your chart'}. The picture isn't kept, only the words.`, Number(store.get('place')) || 0); $('words').focus(); } }, 'Carry on'));
  } catch { /* an older or damaged save: start fresh */ }
}

// ---- Controls --------------------------------------------------------------------

const file = input('file');
$('open').onclick = () => file.click();
file.onchange = () => { const f = file.files?.[0]; file.value = ''; if (f) { showWithPicture(); void load(f); } };
document.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files ?? [])][0]; if (f) { e.preventDefault(); showWithPicture(); void load(f); } });
for (const t of ['dragover', 'dragleave', 'drop'] as const) document.addEventListener(t, (e) => {
  e.preventDefault(); document.body.classList.toggle('drop', t === 'dragover');
  const f = t === 'drop' ? e.dataTransfer?.files[0] : null; if (f) { showWithPicture(); void load(f); }
});
$('adjust').addEventListener('toggle', renderPicture);
for (const id of ['cols', 'rows'] as const) input(id).oninput = () => { const n = Math.round(Number(input(id).value)); if (pic && n >= 1 && n <= 300) later(() => { pic!.grid = { ...pic!.grid, [id]: n }; reread(); }); };
input('join').onchange = reread;
$('again').onclick = () => { if (!pic) return; const p = pic.pages[pic.page]; p.grids = scan(p.canvas); input('join').checked = true; choose(pic.page, 0); };
$('confirm').onclick = () => { suggested.clear(); $<HTMLDetailsElement>('key-box').open = $<HTMLDetailsElement>('setup').open = false; renderAll(); $('words').focus({ preventScroll: true }); $('words').scrollIntoView({ block: 'start' }); };
const option = (id: string, set: (v: string) => void) => { $(id).addEventListener('input', () => { set((($(id)) as HTMLInputElement).value); renderAll(); }); };
const whole = (v: string, max: number) => Math.min(max, Math.max(0, Math.round(Number(v)) || 0));
option('worked', (v) => { chart.options.worked = v === 'round' ? 'round' : 'flat'; });
option('every', (v) => { rowsKnown = true; chart.options.everyRow = v === 'yes'; at = 0; });
option('between', (v) => { chart.options.between = v === 'asSeen' ? 'asSeen' : 'plain'; });
option('full', (v) => { chart.options.words = v === 'yes'; });
option('side', (v) => { chart.options.firstSide = v === 'WS' ? 'WS' : 'RS'; });
option('first', (v) => { chart.options.firstRow = whole(v, 9999); });
option('rep-a', (v) => { chart.options.repeatFrom = whole(v, 400); });
option('rep-b', (v) => { chart.options.repeatTo = whole(v, 400); });
input('title').oninput = () => { chart.title = input('title').value; save(); };
$('knit').onclick = startReading;
$('print').onclick = () => { stopReading(); renderWords(); print(); };
async function toClipboard(text: string, done: string) {
  try { await navigator.clipboard.writeText(text); tell(done); }
  catch { warn('Your browser blocked copying. Use Save as a text file instead.'); }
}
$('copy').onclick = () => toClipboard(asText(chart), 'Copied the written rows.');
$('link').onclick = () => toClipboard(`${location.origin}/#c=${code}`, 'Link copied. It opens straight to these rows, without the picture. Only share patterns you have the right to share.');
$('save').onclick = () => {
  const a = el('a', { href: URL.createObjectURL(new Blob([asText(chart)], { type: 'text/plain;charset=utf-8' })), download: `${(chart.title || 'chart').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'chart'}.txt` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); tell('Saved as a text file.');
};
addEventListener('resize', () => later(renderPicture));
addEventListener('hashchange', () => location.reload());
void start();
