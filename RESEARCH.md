# Research — 30 December 2026

## Problem statement
This helps **knitters who can't follow symbol charts (low-vision, blind, dyslexic, or who lose their place in a grid)** turn a chart they already own into written, row-by-row instructions. They struggle to do that today because every converter I found makes them redraw the chart square by square first, and chatbots get it wrong without saying so.

## Evidence I opened and read
Names and usernames are left out. "First-hand" means the person has the problem themselves.

| Date | First-hand? | What they said | Source |
|---|---|---|---|
| Feb 2026 | Yes | "I can really only following patterns that are written out stitch by stitch." Had a chatbot convert a yoke chart, knitted it, and "the holes are massive". | [KnittingHelp](https://forum.knittinghelp.com/t/171122) |
| May 2021 | Yes | "I can read and do lengthy written out patterns, but not charts." | [Ribblr](https://meet.ribblr.com/t/from-written-to-charts/10135) |
| Mar 2022 | Yes | Vision tracking "makes charts very hard to follow"; has passed up buying chart-only patterns. | Same thread |
| Jun 2019 | Yes | "I knit only from the written word. Dyslexia makes reading chart, written with symbols impossible." | [Designer's blog comments](https://katedaviesdesigns.com/2019/06/24/inside-and-outside-the-red-box/) |
| Jun 2014 | Yes | "I have low vision and would really appreciate it if you could work out the text directions for me." | [Fingering Yarn](https://fingeringyarn.com/written-charts/) |
| Oct 2011 | Yes | "I have a whole directory of charted patterns that I have purchased that I cannot read." | Same page |
| Apr 2014 | Yes | "I get so confused on charts." A helper wrote out four rows by hand and had to correct one. | [KnittingHelp](https://forum.knittinghelp.com/t/convert-chart-to-written/82282) |

**Current workarounds:** volunteers transcribe charts by hand ("probably within a couple of weeks", per the 2014 Fingering Yarn reply); redraw the chart in an editor; a finger or sticky note under the row; ask a forum; ask a chatbot; don't buy the pattern.

**How often:** every charted pattern, then every row of it. **Cost:** weeks of waiting, a wrongly knitted garment, or patterns already paid for and unusable. No source gave hours spent, so I don't claim a figure.

**Gaps:** search summaries mention a 2021 CHI paper, "Stitching Together the Experiences of Disabled Knitters", which appears directly on point, but the publisher blocked access, so it isn't counted. Several complaints are old. The February 2026 one is the only one from the last 12 months.

## Competitors
| Tool | Reads an existing lace/cable chart? | Notes |
|---|---|---|
| [StitchOwl](https://stitchowl.com/chart-to-written-instructions) | No. "Start a grid the same size as your chart and color it in." | Free rows; photo import is colourwork |
| [Stitch Fiddle](https://www.stitchfiddle.com/en/help/1pen-80n7rh/written-instructions) | No, built in its editor first | Pricing page lists written instructions under Premium, $24.95/yr |
| [KnittingChart.com](https://knittingchart.com/best-knitting-chart-software) | Colourwork PDFs only | Pro $24/yr |
| [Knyt Studio](https://www.knytstudio.com/knitting-chart-maker) | No, drawn in editor | Free to start |
| [A fully automatic reader](https://year-of-ai-giving.netlify.app/days/day-016/) (Dec 2026) | Yes, from PDFs | Its author reports 84 of 320 rows right on unseen patterns, then 19 of 261, and that wrong rows can pass unmarked |

That last result shaped the design. Automatic reading fails mostly on *naming* symbols, which differ by publisher. A person with the key can name a symbol at a glance. So the software does the tedious part (finding the grid, grouping identical squares, writing and checking rows) and the person does the part they're good at.

## All problems considered
The brief asked for ten problems with three complaints each. Many forums blocked automated reading, so only the winner met that bar. The rest were dropped, and are recorded here with what I could actually open.

| # | Problem | Who | Workaround | Opened evidence | Why dropped |
|---|---|---|---|---|---|
| 1 | Chart to words | Knitters | Hand transcription | 7 first-hand | **Chosen** |
| 2 | Recital running order vs costume changes | Dance studios | Index cards; paid tools | [2014 article](https://dance-teacher.com/technology-recital-conflict-manager/), [vendor post](https://www.pembee.app/blog/dance-recital-ideas) | No first-hand complaints opened; a $2.49 tool is listed |
| 3 | Substitute bus drivers on paper route sheets | Drivers, families | Asking the children | [2016](https://www.wuft.org/news/2016/04/20/substitute-bus-driver-competence-called-into-question/), [Wake County](https://abc11.com/post/wake-parents-demand-answers-substitute-bus-driver-misses-stops-police-investigate/19638840/) | Phone use while driving is restricted; safety liability |
| 4 | Practice tracks for choirs | Volunteer directors | Recording parts on a phone | [2020 thread](https://forum.musicasacra.com/forum/discussion/comment/213541) | One complaint; several tools exist |
| 5 | Rebuilding travel history for citizenship | Applicants | Spreadsheets, stamps, email | [Guide](https://www.clearboxlegal.com/guides/simplifying-naturalization-finding-your-travel-history) | Forums blocked; legal risk |
| 6 | Church volunteer rotas | Coordinators | Excel | [2018 thread](https://techcommunity.microsoft.com/t5/excel/how-to-set-up-volunteer-rota/td-p/183931) | One complaint; crowded |
| 7 | Keypad tones failing with hearing aids | Hearing-aid users | Switch to speaker mid-call | Threads unavailable | Not fixable from a website |
| 8 | Cottage food labels | Home bakers | Manual | Search only | At least six free generators |
| 9 | Potassium/phosphorus data gaps | Kidney patients | Several apps | Search only | Medical risk; missing data, not missing software |
| 10 | IEP service-minute tracking | Special educators | Spreadsheets | Search only | No complaints opened; several new tools |
| 11 | Handbell assignments | Bell directors | Charts, Excel | [2026 thread](https://groups.google.com/g/handbell-l/c/CWc6Vg3U5xc) | The complaint was interpersonal |
| 12 | Equal playing time | Youth coaches | Spreadsheets | Search only | Many free tools |

## Scores (1–5; first three doubled; max 60)
| | Help | Evidence | Severity | Advantage | Speed | Reach | Solo use | Return/share | Feasible | Total |
|---|---|---|---|---|---|---|---|---|---|---|
| Chart to words | 5 | 5 | 4 | 5 | 4 | 5 | 5 | 5 | 3 | **55** |
| Recital order | 4 | 2 | 3 | 3 | 4 | 3 | 5 | 3 | 5 | 41 |
| Choir tracks | 4 | 2 | 4 | 2 | 3 | 4 | 5 | 4 | 3 | 41 |
| Travel history | 4 | 2 | 4 | 3 | 3 | 4 | 5 | 2 | 4 | 41 |
| Bus route sheets | 5 | 3 | 5 | 2 | 2 | 3 | 5 | 3 | 1 | 42 |

Solution sketches for the others: a drag-and-lock order optimiser; a MIDI-to-part-tracks player; a passport/I-94 paste-in that builds the trip list; a spoken route rehearsal.

## Trying to disprove it
- **Would people switch?** They already wait weeks for a volunteer or trust a chatbot. The bar is low, but real scans must work.
- **Already free?** Drawing tools are. Reading an existing symbol chart isn't, except the experimental reader above.
- **Copyright?** Personal format-shifting of an owned pattern is a different thing from redistribution. The image never leaves the device, and the page says to share only what you may.
- **Biggest weakness:** someone who can't see the chart at all still needs help naming the symbols. The product must say so, and make the result easy to hand over.

**App or game:** app. This is a conversion job, and play wouldn't help.
**Bias check:** the choice rests on the table above and nothing about the person who commissioned it.

## Does it solve what they said? (checked after building)
No one from these threads has used it. This compares what the product does with what they wrote.

| Complaint | Result | Why |
|---|---|---|
| Feb 2026: chatbot conversion left "massive" holes | **Partly** | Rows come from the picture and the person's own names, and stitch counts are checked. It can't catch a wrong name that uses the same number of stitches, or check stitches between charts. Yokes that change count on purpose raise a warning. |
| May 2021: reads written patterns, not charts | **Solved** for charts with drawn squares | Every row is written out in standard abbreviations or full words. |
| Mar 2022: vision tracking makes charts hard | **Solved** once symbols are named | One row at a time in large type, with speech; the matching chart row lights up. |
| Jun 2019: dyslexia makes symbols impossible | **Partly** | Rows are words, and can be full words instead of abbreviations. Each symbol still has to be matched to the key once. |
| Jun 2014: low vision, asked for text directions | **Partly** | Large type, screen reader and print work. Naming symbols takes some sight, or a helper who sends back a link. |
| Oct 2011: a directory of bought charts they can't read | **Partly** | Opens PDFs directly, but one chart at a time, and scanned or tiny charts read badly. |
| Apr 2014: confused by charts; hand-written help had an error | **Solved** for charts with drawn squares | Rows are written in seconds and mismatched counts are pointed out. |

## What was measured
- One lace chart (23×12) was compared with its published source text. All 12 rows matched in Chrome and WebKit from the PDF, and from two simulated phone photos (tilted, shaded, blurred). 276 squares needed 6 names. The names were supplied by the test, from the known answer.
- Grid size was right on two CC0 mitten charts (39×114 and 39×134) and four charts from a free chart-making package. Symbol grouping on those was checked by eye, not against a source.
- Three thumbnails from a 2004 article, with squares about 13 pixels high, were misread. The app now warns about pictures that small.
- Not tested: real phone photos of printed charts, real screen readers, real knitters.
