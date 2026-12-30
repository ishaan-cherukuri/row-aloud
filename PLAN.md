# Plan

**Problem:** see RESEARCH.md.

| Feature | Complaint it answers |
|---|---|
| Open a photo, screenshot or PDF; the grid is found for you | "A whole directory of charted patterns that I have purchased that I cannot read" |
| Identical squares grouped; name each symbol once | Redrawing square by square |
| Written rows with RS/WS, repeats, plain words or abbreviations | "Only following patterns that are written out stitch by stitch" |
| Stitch-count check between rows | The chatbot conversion that failed silently |
| One row at a time, large, read aloud, place kept | Losing your place; low vision |
| Link, text file, print | Volunteers who transcribe for others |

**First 30 seconds:** the page opens on a small lace chart already turned into words. Tap a row and it lights up on the chart. One button: "Open your chart".

**Smallest full solution:** everything above, on-device.
**Cut:** accounts, chart drawing, crochet symbols, AI naming, multiple saved projects, left-handed direction, Braille file formats (plain text works with braille displays).

**Return/share:** a chart takes days to knit, so the reader keeps your place. One person converts, and the link serves everyone else.

**Tonight:** core logic and tests → recognition → UI → deploy → test on real charts → polish.
**Later nights:** auto-reading a PDF's key; saved library.

**Stack:** Vite, TypeScript, no framework, pdf.js. No backend, no keys. Chart data travels in the URL fragment, which browsers don't send to the server.
