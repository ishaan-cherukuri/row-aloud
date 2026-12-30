import { describe, expect, it } from 'vitest';
import { type Chart, type Options, CONT, OUTSIDE, asText, check, colour, defaults, find, maybeEveryOther, writeRows } from './pattern';
import { decode, encode, validate } from './share';

const key: Record<string, [string, number]> = { k: ['k', 1], p: ['p', 1], o: ['yo', 1], '/': ['k2tog', 1], '\\': ['ssk', 1], x: ['no stitch', 1], C: ['2/2 RC', 4] };
const ids = Object.keys(key);
/** Top row first, like a chart. `-` continues a cable, `_` is outside the chart. */
const make = (rows: string[], options: Partial<Options> = {}): Chart => ({
  title: 'T', options: { ...defaults, ...options },
  symbols: ids.map((i) => ({ stitch: find(key[i][0]), width: key[i][1] })),
  cells: rows.map((r) => [...r].map((c) => (c === '-' ? CONT : c === '_' ? OUTSIDE : ids.indexOf(c)))),
});
const text = (c: Chart) => writeRows(c).map((r) => r.text);

describe('writeRows', () => {
  it('reads from the bottom, right side right-to-left, wrong side left-to-right with swapped stitches', () => {
    expect(text(make(['kkp/o', 'ok\\pk']))).toEqual(['k1, p1, ssk, k1, yo', 'p2, k1, p2tog, yo']);
  });
  it('reads every round right-to-left in the round', () => {
    expect(text(make(['pkk', 'pkk'], { worked: 'round' }))).toEqual(['k2, p1', 'k2, p1']);
  });
  it('fills in rows the chart leaves out', () => {
    const rows = writeRows(make(['kk', 'pk'], { everyRow: false }));
    expect(rows.map((r) => [r.number, r.side, r.text])).toEqual([
      [1, 'RS', 'k1, p1'], [2, 'WS', 'purl all stitches'], [3, 'RS', 'k2'], [4, 'WS', 'purl all stitches']]);
  });
  it('skips no-stitch squares without breaking a run, and squares outside the chart', () => {
    expect(text(make(['_kxk_']))).toEqual(['k2']);
  });
  it('folds back-to-back repeats', () => {
    expect(text(make(['k/o/o/ok']))).toEqual(['k1, (yo, k2tog) 3 times, k1']);
    expect(text(make(['k/o/o/ok'], { words: true }))).toEqual(['knit 1, 3 times: yarn over, knit 2 together, end repeat, knit 1']);
  });
  it('treats a cable as one symbol over several squares', () => {
    const rows = writeRows(make(['pC---p']));
    expect(rows[0]).toMatchObject({ text: 'p1, 2/2 RC, p1', uses: 6, makes: 6 });
  });
  it('marks the pattern repeat', () => {
    // From the right: k, then repeat of 2 (yo, k2tog), then k.
    expect(text(make(['k/ok'], { repeatFrom: 2, repeatTo: 3 }))).toEqual(['k1, *yo, k2tog; repeat from * to last 1 stitch, k1']);
  });
  it('keeps a cable inside the repeat when its squares are', () => {
    expect(text(make(['kC---k'], { repeatFrom: 2, repeatTo: 5 }))).toEqual(['k1, *2/2 RC; repeat from * to last 1 stitch, k1']);
  });
  it('writes colourwork', () => {
    const c: Chart = { title: '', options: { ...defaults }, symbols: [{ stitch: colour('MC'), width: 1 }, { stitch: colour('blue'), width: 1 }], cells: [[0, 1, 1], [0, 1, 1]] };
    expect(text(c)).toEqual(['k2 blue, k1 MC', 'p1 MC, p2 blue']);
  });
  it('leaves a visible gap for a symbol nobody has named', () => {
    const c = make(['kk']); c.symbols[0].stitch = null;
    expect(writeRows(c)[0]).toMatchObject({ text: '(symbol 1) 2 times', uses: null });
  });
});

describe('check', () => {
  it('passes a balanced chart', () => {
    expect(check(writeRows(make(['k/ok', 'ko\\k'])))).toEqual([]);
  });
  it('reports the mismatch between rows', () => {
    // Row 1 leaves 4. Row 2 has two yarn overs, which use nothing, so it only needs 2.
    expect(check(writeRows(make(['kook', 'kkkk'])))).toEqual([{ row: 2, prev: 1, needs: 2, has: 4 }]);
  });
});

describe('sharing', () => {
  it('survives a round trip', async () => {
    const c = make(['kC---k', 'k/okkk'], { words: true, everyRow: false });
    expect(await decode(await encode(c))).toEqual(c);
  });
  it('rejects damaged or hostile links', async () => {
    await expect(decode('nonsense')).rejects.toThrow();
    const c = make(['kk']);
    expect(() => validate({ ...c, cells: [[99]] })).toThrow();
    expect(() => validate({ ...c, cells: [[0], [0, 0]] })).toThrow();
  });
});

it('exports text with a key for the abbreviations used', () => {
  expect(asText(make(['k/ok']))).toBe('T\n\nRow 1 (RS): k1, yo, k2tog, k1. [4 stitches]\n\nAbbreviations\nk: knit\np: purl\nyo: yarn over\nk2tog: knit 2 together\np2tog: purl 2 together\n');
});

it('suspects a lace chart that only draws odd rows, but not one with plain rows drawn', () => {
  const lace = ['ko/kk', 'kk\\ok', 'ko/kk', 'kk\\ok'];
  expect(maybeEveryOther(make(lace))).toBe(true);
  expect(maybeEveryOther(make(lace, { everyRow: false }))).toBe(false);
  expect(maybeEveryOther(make(lace.flatMap((r) => ['ppppp', r])))).toBe(false);
});
