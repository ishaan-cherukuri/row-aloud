# Row Aloud

Turn a knitting chart into written rows. **[row-aloud.vercel.app](https://row-aloud.vercel.app)**

![Row Aloud showing a lace chart on the left and the same chart as written rows on the right](docs/screenshot.png)

**The problem.** Many patterns only come as symbol charts. Some knitters can't follow them, because of low vision, dyslexia, or losing their place in a grid. Other converters make you redraw the chart first, or read colourwork only.

**Who it helps.** Knitters who work from words, and anyone who writes out charts for them.

**How it works**
1. Open a photo, screenshot or PDF of a chart.
2. It finds the grid and groups the squares that look the same. You name each symbol once, from your pattern's key.
3. You get every row in words, with a check that the stitch counts add up. Read it one row at a time, hear it, print it, or send a link.

Free, no account. The chart never leaves your device.

**What it can't do**
- Naming symbols takes some sight, or someone to help.
- Charts without visible square edges, handwriting and very small pictures are often misread.
- The stitch count can't catch everything. It can't tell a left-leaning decrease from a right-leaning one.
- PDFs: it looks at the first 40 pages.

## Run it
```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npx playwright install chromium webkit
npm run dev -- --port 5199   # in one terminal
npm run e2e                  # in another
npm run build
```
Plain TypeScript and Vite, no server. `src/vision.ts` finds and compares squares, `src/pattern.ts` writes and checks rows, `src/main.ts` is the page.

Something still annoying? [Tell me](https://github.com/ishaan-cherukuri/row-aloud/issues/new).

MIT licence. Uses [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0) and [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) (SIL Open Font License).
