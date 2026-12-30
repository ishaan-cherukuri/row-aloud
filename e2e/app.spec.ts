import AxeBuilder from '@axe-core/playwright';
import { type Browser, type Page, chromium, expect, test } from '@playwright/test';

// Pictures are always made in Chromium: the bundled WebKit exports empty canvases.
let studio: Browser;
test.beforeAll(async () => { studio = await chromium.launch(); });
test.afterAll(() => studio.close());
async function paint<T>(f: (a: T) => Promise<string>, a: T): Promise<Buffer> {
  const p = await studio.newPage();
  await p.goto('http://localhost:5199/');
  const url = await p.evaluate(f as never, a as never) as string;
  await p.close();
  return Buffer.from(url.split(',')[1], 'base64');
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  await page.goto('/');
  await expect(page.locator('#list li').first()).toBeVisible();
});

type Look = { slant?: boolean; phone?: boolean };
/** Draw a chart in the browser and open it as a file, like a photo or screenshot would be. */
async function open(page: Page, rows: string[], look: Look = {}) {
  const buffer = await paint(async ({ rows, look }: { rows: string[]; look: Look }) => {
    const { drawChart } = await import(/* @vite-ignore */ '/src/draw.ts' as string);
    const names: Record<string, string> = { k: 'k', p: 'p', o: 'yo', '/': 'k2tog', '\\': 'ssk', A: 'sk2p', C: 'cable', '-': '-', _: '_', x: 'x' };
    const S = 44, c = document.createElement('canvas');
    c.width = rows[0].length * S + 160; c.height = rows.length * S + 120;
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    if (look.slant) { x.translate(20, 0); x.rotate(0.035); }
    drawChart(x, rows.map((r) => [...r].map((m) => names[m])), S, 40, 40);
    if (look.phone) { x.resetTransform(); const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, 'rgba(80,60,20,.08)'); g.addColorStop(1, 'rgba(30,30,60,.35)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
    return c.toDataURL(look.phone ? 'image/jpeg' : 'image/png', 0.7);
  }, { rows, look });
  await page.setInputFiles('#file', { name: 'My shawl.png', mimeType: look.phone ? 'image/jpeg' : 'image/png', buffer });
  await expect(page.locator('#title')).toHaveValue('My shawl');
  await expect(page.locator('body')).not.toHaveAttribute('aria-busy', 'true');
}
const row = (page: Page, n: number) => page.locator('#list li').nth(n - 1);

test('the example is ready to read at once', async ({ page }) => {
  await expect(row(page, 1)).toContainText('k3, k2tog, yo, k3, yo, ssk, k3');
  await expect(row(page, 13)).toContainText('k5, yo, sk2p, yo, k5');
  await expect(page.locator('#checks')).toContainText('The stitch counts add up');
});

for (const look of [{}, { slant: true }, { phone: true }, { slant: true, phone: true }] as Look[]) {
  test(`reads a chart from a picture ${JSON.stringify(look)}`, async ({ page }) => {
    await open(page, ['kko/\\okk', 'ppkkkkpp', 'k/okko\\k', 'ppkkkkpp'], look);
    await expect(row(page, 1)).toContainText('p2, k4, p2');
    await expect(row(page, 3)).toContainText('p2, k4, p2');
    await expect(row(page, 2)).toContainText('p1, p2tog, yo, p2, yo, ssp, p1');
    await expect(page.locator('#checks')).toContainText('add up')
  });
}

test('one unnamed symbol: name it once and every row fills in', async ({ page }) => {
  await open(page, ['koAokoAok', 'kkkkkkkkk']);
  await expect(page.locator('#key-note')).toContainText('1 of');
  await expect(row(page, 2)).toContainText('(symbol');
  await expect(page.locator('#symbols .unnamed')).toContainText('First in row 2, square 3 from the right');
  await page.locator('#symbols .unnamed select').selectOption('sk2p');
  await expect(page.locator('#symbols .unnamed')).toHaveCount(0);
  await page.locator('#worked').selectOption('round');
  await expect(row(page, 2)).toContainText('(k1, yo, sk2p, yo) 2 times');
  await page.locator('#confirm').click();
  await expect(page.locator('#key-note')).toContainText('symbols are named');
});

test('asks when a lace chart may only draw odd rows', async ({ page }) => {
  await open(page, ['ko/kkk', 'kk\\okk', 'ko/kkk', 'kk\\okk']);
  await expect(page.locator('#rows-ask')).toBeVisible();
  await page.getByRole('button', { name: 'Odd rows only' }).click();
  await expect(page.locator('#rows-ask')).toBeHidden();
  await expect(row(page, 2)).toContainText('purl all stitches');
  await expect(row(page, 7)).toContainText('Row 7');
});

test('a wrong name is caught by the stitch count', async ({ page }) => {
  await open(page, ['kko/kkkk', 'kkkkkkkk']);
  await expect(page.locator('#checks')).toContainText('add up');
  const wrong = page.locator('#symbols select').filter({ has: page.locator('option[value=k2tog]') });
  for (const sel of await wrong.all()) if (await sel.inputValue() === 'k2tog') { await sel.selectOption('k3tog'); break; }
  await expect(page.locator('#checks')).toContainText('Row 2 needs 9 stitches, but row 1 leaves 8');
});

test('cables count as one symbol, and joins can be undone', async ({ page }) => {
  await open(page, ['ppkkkkpp', 'ppkkkkpp', 'ppC---pp', 'ppkkkkpp', 'ppkkkkpp', 'ppC---pp', 'ppkkkkpp']);
  await page.locator('#symbols .unnamed select').selectOption('2/2 RC');
  await page.locator('#worked').selectOption('round');
  for (const n of [2, 5]) await expect(row(page, n)).toContainText('p2, 2/2 RC, p2');
  await expect(row(page, 2)).toContainText('8 stitches');
  await page.locator('#view').focus();
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#fix')).toContainText('2/2 RC');
  await page.locator('#fix input').fill('2'); await page.locator('#fix input').press('Tab');
  // Both cables split the same way: a new 2-wide symbol and two single squares.
  for (const n of [2, 5]) await expect(row(page, n)).toContainText('p2, (symbol 5) 2 times, (symbol 4), p2');
});

test('correct a single square from the keyboard', async ({ page }) => {
  await open(page, ['kkkk', 'kpkk', 'kkkk', 'kkkk']);
  await page.locator('#worked').selectOption('round');
  await page.locator('#view').focus();
  await page.keyboard.press('ArrowLeft'); // row 1, square 1
  await expect(page.locator('#fix')).toContainText('Row 1, square 1 from the right');
  await page.keyboard.press('ArrowLeft');
  const purl = await page.locator('#fix option', { hasText: 'p, purl' }).getAttribute('value');
  await page.locator('#fix select').selectOption(purl!);
  await expect(row(page, 1)).toContainText('k1, p1, k2');
});

test('reader moves by key, keeps your place and lights up the chart', async ({ page }) => {
  await page.locator('#knit').click();
  await expect(page.locator('#reader')).toContainText('Row 3 (RS), 3 of 14');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#reader')).toContainText('purl all stitches');
  await page.keyboard.press('Escape');
  await expect(page.locator('#list li.now')).toContainText('Row 4');
});

test('a link opens straight to the words, and rejects damage', async ({ page, context }) => {
  await open(page, ['ko/k', 'kkkk']);
  await page.evaluate(() => { navigator.clipboard.writeText = async (t: string) => { (window as unknown as { copied: string }).copied = t; }; });
  await page.locator('#link').click();
  await expect(page.locator('#status')).toContainText('Link copied');
  const url = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.locator('#title')).toHaveValue('My shawl', { timeout: 5000 });
  await expect(other.locator('#list li').first()).toContainText('k4');
  await expect(other.locator('#picture')).toBeHidden();
  const third = await context.newPage();
  await third.goto(url.slice(0, -12));
  await expect(third.locator('#alert')).toContainText('damaged');
  await expect(third.locator('#list li').first()).toBeVisible();
});

test('unfinished work can be picked up again', async ({ page }) => {
  await open(page, ['ko/k', 'kkkk']);
  await page.reload();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect(page.locator('#title')).toHaveValue('My shawl');
});

test('no chart in the picture: explains what to do', async ({ page }) => {
  await page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: await paint(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d')!.fillText('hello', 40, 40); return c.toDataURL(); }, null) });
  await expect(page.locator('#alert')).toContainText('Move the four corner markers');
  await expect(page.locator('.corner')).toHaveCount(4);
  await page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(page.locator('#alert')).toContainText("couldn't open that file");
});

test('accessibility scan is clean in every state', async ({ page }) => {
  const scan = async (state: string) => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${state}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
  await scan('example');
  await page.locator('#knit').click(); await scan('reader');
  await open(page, ['koAokoAok', 'kkkkkkkkk']); await scan('unnamed');
  await page.locator('#adjust summary').click(); await scan('adjust');
  await page.emulateMedia({ colorScheme: 'dark' }); await scan('dark');
});

test('nothing spills sideways', async ({ page }) => {
  await open(page, ['koAokoAok', 'kkkkkkkkk']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
