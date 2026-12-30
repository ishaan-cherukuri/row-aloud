import { type Chart, type Stitch, defaults, CONT, OUTSIDE } from './pattern';

const pipe = async (bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());

export async function encode(chart: Chart): Promise<string> {
  const raw = await pipe(new TextEncoder().encode(JSON.stringify(chart)), new CompressionStream('deflate-raw'));
  let s = '';
  for (const b of raw) s += String.fromCharCode(b);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Links come from strangers, so rebuild the chart field by field and reject anything odd. */
export async function decode(code: string): Promise<Chart> {
  const bin = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = await pipe(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
  return validate(JSON.parse(new TextDecoder().decode(bytes)));
}

export function validate(d: Chart): Chart {
  const str = (v: unknown, max = 200) => { if (typeof v !== 'string') throw new Error('bad text'); return v.slice(0, max); };
  const int = (v: unknown, lo: number, hi: number) => {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) throw new Error('bad number');
    return v;
  };
  if (!Array.isArray(d.symbols) || !Array.isArray(d.cells) || d.symbols.length > 500 || d.cells.length > 400) throw new Error('bad chart');
  const symbols = d.symbols.map((s) => ({
    width: int(s.width, 1, 400),
    stitch: s.stitch && {
      abbr: str(s.stitch.abbr), say: str(s.stitch.say), wsAbbr: str(s.stitch.wsAbbr), wsSay: str(s.stitch.wsSay),
      uses: int(s.stitch.uses, 0, 400), makes: int(s.stitch.makes, 0, 400),
      ...(s.stitch.counts && { counts: true }), ...(s.stitch.none && { none: true }), ...(s.stitch.colour && { colour: true }),
    } satisfies Stitch,
  }));
  const cols = d.cells[0]?.length;
  if (!cols || cols > 400) throw new Error('bad chart');
  const cells = d.cells.map((r) => {
    if (r.length !== cols) throw new Error('bad row');
    return r.map((c) => (c === CONT || c === OUTSIDE ? c : int(c, 0, symbols.length - 1)));
  });
  const o = d.options;
  return {
    title: str(d.title), symbols, cells,
    options: {
      worked: o.worked === 'round' ? 'round' : 'flat', firstSide: o.firstSide === 'WS' ? 'WS' : 'RS',
      everyRow: o.everyRow !== false, between: o.between === 'asSeen' ? 'asSeen' : 'plain', words: o.words === true,
      firstRow: int(o.firstRow ?? defaults.firstRow, 0, 9999),
      repeatFrom: int(o.repeatFrom ?? 0, 0, 400), repeatTo: int(o.repeatTo ?? 0, 0, 400),
    },
  };
}
