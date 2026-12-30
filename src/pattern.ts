/** What a symbol tells you to do. `uses` and `makes` are stitches taken from and left on the needles. */
export interface Stitch {
  abbr: string;
  say: string;
  /** Wrong-side version, for charts worked flat. */
  wsAbbr: string;
  wsSay: string;
  uses: number;
  makes: number;
  /** Abbreviation can be followed by a count: k5, p2. */
  counts?: boolean;
  /** Empty chart square that isn't a stitch. */
  none?: boolean;
  /** Yarn colour; worked as knit (or purl on the wrong side). */
  colour?: boolean;
}

/** One group of identical chart squares. `stitch` is null until someone names it. */
export interface ChartSymbol {
  stitch: Stitch | null;
  width: number;
}

export interface Options {
  worked: 'flat' | 'round';
  firstSide: 'RS' | 'WS';
  /** false when the chart only shows every other row. */
  everyRow: boolean;
  /** What to do on rows the chart leaves out. */
  between: 'plain' | 'asSeen';
  firstRow: number;
  words: boolean;
  /** Pattern repeat, as stitch columns counted from the right edge of the chart. */
  repeatFrom: number;
  repeatTo: number;
}

export const defaults: Options = {
  worked: 'flat', firstSide: 'RS', everyRow: true, between: 'plain',
  firstRow: 1, words: false, repeatFrom: 0, repeatTo: 0,
};

/** cells[0] is the top of the chart. CONT marks squares covered by the symbol to their left. */
export const CONT = -1;
export const OUTSIDE = -2;
export interface Chart {
  title: string;
  symbols: ChartSymbol[];
  cells: number[][];
  options: Options;
}

export interface Row {
  number: number;
  side: 'RS' | 'WS';
  /** Index into cells, or null for a row the chart leaves out. */
  chartRow: number | null;
  text: string;
  spoken: string;
  uses: number | null;
  makes: number | null;
}

const st = (abbr: string, say: string, wsAbbr: string, wsSay: string, uses = 1, makes = 1, extra: Partial<Stitch> = {}): Stitch =>
  ({ abbr, say, wsAbbr, wsSay, uses, makes, ...extra });

// Meanings and wrong-side equivalents follow common published usage. The pattern's own key always wins.
export const LIBRARY: Record<string, Stitch[]> = {
  'Most common': [
    st('k', 'knit', 'p', 'purl', 1, 1, { counts: true }),
    st('p', 'purl', 'k', 'knit', 1, 1, { counts: true }),
    st('yo', 'yarn over', 'yo', 'yarn over', 0, 1),
    st('k2tog', 'knit 2 together', 'p2tog', 'purl 2 together', 2, 1),
    st('ssk', 'slip, slip, knit', 'ssp', 'slip, slip, purl', 2, 1),
    st('no stitch', 'no stitch', 'no stitch', 'no stitch', 0, 0, { none: true }),
  ],
  'Decreases': [
    st('sk2p', 'slip 1, knit 2 together, pass slipped stitch over', 'sssp', 'slip 3 one at a time, purl 3 together through the back loop', 3, 1),
    st('cdd', 'centred double decrease', 'cddp', 'centred double decrease, purled', 3, 1),
    st('k3tog', 'knit 3 together', 'p3tog', 'purl 3 together', 3, 1),
    st('sssk', 'slip, slip, slip, knit', 'sssp', 'slip 3 one at a time, purl 3 together through the back loop', 3, 1),
    st('p2tog', 'purl 2 together', 'k2tog', 'knit 2 together', 2, 1),
    st('ssp', 'slip, slip, purl', 'ssk', 'slip, slip, knit', 2, 1),
    st('p3tog', 'purl 3 together', 'k3tog', 'knit 3 together', 3, 1),
    st('skp', 'slip 1, knit 1, pass slipped stitch over', 'ssp', 'slip, slip, purl', 2, 1),
    st('bo', 'bind off 1', 'bo', 'bind off 1', 1, 0),
  ],
  'Increases': [
    st('m1l', 'make 1 left', 'm1lp', 'make 1 left, purled', 0, 1),
    st('m1r', 'make 1 right', 'm1rp', 'make 1 right, purled', 0, 1),
    st('m1', 'make 1', 'm1p', 'make 1, purled', 0, 1),
    st('m1p', 'make 1, purled', 'm1', 'make 1', 0, 1),
    st('kfb', 'knit into front and back', 'pfb', 'purl into front and back', 1, 2),
  ],
  'Other single stitches': [
    st('k tbl', 'knit through the back loop', 'p tbl', 'purl through the back loop'),
    st('p tbl', 'purl through the back loop', 'k tbl', 'knit through the back loop'),
    st('sl 1 wyib', 'slip 1 with yarn in back', 'sl 1 wyif', 'slip 1 with yarn in front'),
    st('sl 1 wyif', 'slip 1 with yarn in front', 'sl 1 wyib', 'slip 1 with yarn in back'),
    st('bobble', 'make a bobble', 'bobble', 'make a bobble'),
  ],
  'Cables': [
    st('1/1 RC', '1 over 1 right cross', '1/1 RC', '1 over 1 right cross', 2, 2),
    st('1/1 LC', '1 over 1 left cross', '1/1 LC', '1 over 1 left cross', 2, 2),
    st('2/1 RC', '2 over 1 right cross', '2/1 RC', '2 over 1 right cross', 3, 3),
    st('2/1 LC', '2 over 1 left cross', '2/1 LC', '2 over 1 left cross', 3, 3),
    st('2/1 RPC', '2 over 1 right purl cross', '2/1 RPC', '2 over 1 right purl cross', 3, 3),
    st('2/1 LPC', '2 over 1 left purl cross', '2/1 LPC', '2 over 1 left purl cross', 3, 3),
    st('2/2 RC', '2 over 2 right cross', '2/2 RC', '2 over 2 right cross', 4, 4),
    st('2/2 LC', '2 over 2 left cross', '2/2 LC', '2 over 2 left cross', 4, 4),
    st('3/3 RC', '3 over 3 right cross', '3/3 RC', '3 over 3 right cross', 6, 6),
    st('3/3 LC', '3 over 3 left cross', '3/3 LC', '3 over 3 left cross', 6, 6),
  ],
};
export const ALL = Object.values(LIBRARY).flat();
export const find = (abbr: string) => ALL.find((s) => s.abbr === abbr)!;
export const colour = (name: string): Stitch =>
  st(name, name, name, name, 1, 1, { colour: true });

interface Token { key: string; n: number; text: (words: boolean) => string }

function tokenise(symbols: { s: ChartSymbol; i: number }[], side: 'RS' | 'WS'): Token[] {
  const out: Token[] = [];
  for (const { s, i } of symbols) {
    const d = s.stitch;
    if (d?.none) continue;
    const key = d ? (side === 'RS' ? d.abbr : d.wsAbbr) + (d.colour ? '/colour' : '') : `?${i}`;
    const last = out.at(-1);
    if (last?.key === key) { last.n++; continue; }
    const t: Token = {
      key, n: 1,
      text: (words) => {
        if (!d) return t.n > 1 ? `(symbol ${i + 1}) ${t.n} times` : `(symbol ${i + 1})`;
        const [abbr, say] = side === 'RS' ? [d.abbr, d.say] : [d.wsAbbr, d.wsSay];
        if (d.colour) {
          const verb = side === 'RS' ? ['k', 'knit '] : ['p', 'purl '];
          return `${words ? verb[1] : verb[0]}${t.n} ${abbr}`;
        }
        if (d.counts) return words ? `${say} ${t.n}` : `${abbr}${t.n}`;
        if (t.n === 1) return words ? say : abbr;
        return words ? `${say}, ${t.n} times` : `(${abbr}) ${t.n} times`;
      },
    };
    out.push(t);
  }
  return out;
}

/** Fold the most worthwhile back-to-back repeat, then do the same either side of it. */
function phrase(tokens: Token[], words: boolean): string[] {
  let best = { save: 0, at: 0, len: 0, times: 0 };
  const same = (a: number, b: number) => tokens[a].key === tokens[b].key && tokens[a].n === tokens[b].n;
  for (let at = 0; at < tokens.length; at++) {
    for (let len = 2; at + len * 2 <= tokens.length; len++) {
      let k = 0;
      while (at + len + k < tokens.length && same(at + k, at + len + k)) k++;
      const times = 1 + Math.floor(k / len);
      const save = (times - 1) * len;
      if (times > 1 && save > best.save) best = { save, at, len, times };
    }
  }
  if (!best.save) return tokens.map((t) => t.text(words));
  const { at, len, times } = best;
  const inner = tokens.slice(at, at + len).map((t) => t.text(words)).join(', ');
  return [
    ...phrase(tokens.slice(0, at), words),
    words ? `${times} times: ${inner}, end repeat` : `(${inner}) ${times} times`,
    ...phrase(tokens.slice(at + len * times), words),
  ];
}

const plural = (n: number) => `${n} ${n === 1 ? 'stitch' : 'stitches'}`;

function sum(symbols: ChartSymbol[], key: 'uses' | 'makes'): number | null {
  let n = 0;
  for (const s of symbols) { if (!s.stitch) return null; n += s.stitch[key]; }
  return n;
}

export function writeRows(chart: Chart): Row[] {
  const { symbols, cells, options: o } = chart;
  const rows: Row[] = [];
  const cols = cells[0]?.length ?? 0;
  const step = o.everyRow ? 1 : 2;
  const flip = (s: 'RS' | 'WS') => (o.worked === 'round' ? 'RS' : s === 'RS' ? 'WS' : 'RS');
  for (let up = 0; up < cells.length; up++) {
    const chartRow = cells.length - 1 - up;
    const first = o.worked === 'round' ? 'RS' : o.firstSide;
    const side = (up * step) % 2 ? flip(first) : first;
    const number = o.firstRow + up * step;
    // Position counted from the right edge, starting at 1.
    let squares = cells[chartRow]
      .map((i, c) => ({ i, from: cols - c - (symbols[i]?.width ?? 1) + 1 }))
      .filter((q) => q.i >= 0)
      .map((q) => ({ ...q, s: symbols[q.i] }));
    if (side === 'RS') squares = squares.reverse();
    const write = (words: boolean) => {
      const hasRepeat = o.repeatFrom > 0 && o.repeatTo >= o.repeatFrom;
      const inside = (q: { from: number }) => hasRepeat && q.from >= o.repeatFrom && q.from <= o.repeatTo;
      const a = squares.findIndex(inside);
      if (a < 0) return phrase(tokenise(squares, side), words).join(', ');
      const b = squares.findLastIndex(inside) + 1;
      const [pre, mid, post] = [squares.slice(0, a), squares.slice(a, b), squares.slice(b)]
        .map((part) => phrase(tokenise(part, side), words).join(', '));
      if (!mid) return [pre, post].filter(Boolean).join(', ');
      const left = sum(squares.slice(b).map((q) => q.s), 'uses');
      const until = !post ? 'to end' : left === null ? 'until you reach the stitches after the repeat' : left ? `to last ${plural(left)}` : 'to end';
      return `${pre && pre + ', '}${words ? 'start of repeat: ' : '*'}${mid}; repeat from ${words ? 'start of repeat' : '*'} ${until}${post && ', ' + post}`;
    };
    const list = squares.map((q) => q.s);
    rows.push({
      number, side, chartRow, text: write(o.words) || 'no stitches', spoken: write(true) || 'no stitches',
      uses: sum(list, 'uses'), makes: sum(list, 'makes'),
    });
    if (!o.everyRow) {
      const s = flip(side);
      const text = o.between === 'asSeen'
        ? 'work each stitch as it looks: knit the knits, purl the purls and yarn overs'
        : s === 'WS' ? 'purl all stitches' : 'knit all stitches';
      const said = o.between === 'asSeen' && s === 'RS' ? 'work each stitch as it looks: knit the knits and yarn overs, purl the purls' : text;
      rows.push({ number: number + 1, side: s, chartRow: null, text: said, spoken: said, uses: rows.at(-1)!.makes, makes: rows.at(-1)!.makes });
    }
  }
  return rows;
}

export interface Problem { row: number; prev: number; needs: number; has: number }

/** Each row must use exactly the stitches the row before it left. A mismatch usually means a misread square. */
export function check(rows: Row[]): Problem[] {
  const out: Problem[] = [];
  const charted = rows.filter((r) => r.chartRow !== null);
  for (let i = 1; i < charted.length; i++) {
    const [a, b] = [charted[i - 1], charted[i]];
    if (a.makes !== null && b.uses !== null && a.makes !== b.uses) out.push({ row: b.number, prev: a.number, needs: b.uses, has: a.makes });
  }
  return out;
}

export function rowLabel(r: Row, o: Options): string {
  return o.worked === 'round' ? `Round ${r.number}` : `Row ${r.number} (${o.words ? (r.side === 'RS' ? 'right side' : 'wrong side') : r.side})`;
}

export function asText(chart: Chart): string {
  const rows = writeRows(chart);
  const o = chart.options;
  const plain = !(o.repeatFrom > 0 && o.repeatTo >= o.repeatFrom);
  const used = new Set(chart.cells.flat());
  const names = new Map<string, string>();
  chart.symbols.forEach(({ stitch: s }, i) => {
    if (!s || s.none || s.colour || !used.has(i)) return;
    names.set(s.abbr, s.say);
    if (o.worked === 'flat' && o.everyRow) names.set(s.wsAbbr, s.wsSay);
  });
  return [
    chart.title || 'Knitting chart', '',
    ...rows.map((r) => `${rowLabel(r, o)}: ${r.text}.${plain && r.makes !== null ? ` [${plural(r.makes)}]` : ''}`),
    ...(o.words ? [] : ['', 'Abbreviations', ...[...names].filter(([a, b]) => a !== b).map(([a, b]) => `${a}: ${b}`)]),
    '',
  ].join('\n');
}

/**
 * Shaping on nearly every line is a sign that the chart leaves out the plain rows between.
 * The stitch counts can't reveal that, so the person has to be asked.
 */
export function maybeEveryOther({ cells, symbols, options }: Chart): boolean {
  if (!options.everyRow || cells.length < 4) return false;
  const shaped = cells.filter((r) => r.some((i) => { const s = i >= 0 && symbols[i]?.stitch; return s && !s.none && !(s.uses === s.makes); }));
  return shaped.length > cells.length * 0.75;
}
