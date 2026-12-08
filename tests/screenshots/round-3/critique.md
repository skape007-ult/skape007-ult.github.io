# Round 3 critique

Screenshots: `tests/screenshots/round-3/` (8 pages; chromium at 360x800, 390x844, 768x1024, 1440x900, 2560x1080; webkit and firefox at 390x844 and 1440x900; above the fold and full page).

## What changed since round 2

Inline section numbers hidden where the sticky index shows them, quiet timeline underlines, short bio set as a 28px statement, case-study notes on their own row, longer scrim fades in the hero, large tile title one step below section titles, lighter demo poster shade. The terminal easter egg and the visuals default setting were added; neither changes the default view.

## Scores (1 to 5)

| Criterion | Score | Notes |
| --- | --- | --- |
| First-5-second clarity | 5 | Name, statement, a single lime action, a live status line. Research starts at the bottom edge of the first screen on laptop and phone. |
| Hierarchy | 4 | Three clear levels: hero statement, section titles with hairlines, tiles. In the large tile the eye goes number, label, bar. The sticky index carries orientation on wide screens without competing with headings. |
| Spacing rhythm | 4 | 96px (64px on phones) between sections, 16px grid gaps, 24 to 32px tile padding, hairlines instead of boxes for lists. The hero keeps a deliberate quiet band under the status line. |
| Typographic contrast | 5 | Geist Sans for statements, Geist Mono for metadata and labels, Geist Pixel only for readout numbers, the 404 code and the terminal. Sizes step 88 / 28 / 24 / 18 / 16 / 12. |
| Accent discipline | 4 | Lime appears on: the primary button, readout numbers and bars, the probe and timeline rail, status dots, focus rings and link hover. Amber only on "In progress"; blue only inside the field. |
| "Looks like a template?" (5 = clearly not) | 4 | The activation field, the readout rows with scale bars and the pixel numerals make it read as an instrument rather than a portfolio theme. No gradients, glass, emoji, skill bars or logo walls. |
| Mobile thumb reach | 5 | All targets are at least 44px; primary action spans the width; menu, palette and copy actions are reachable with one hand. No horizontal scroll at 360px. |
| Hero legibility over the shader | 5 | Text sits on a solid `--bg` scrim anchored to the text block (about 16:1 for the heading and body, about 6.4:1 for the muted half of the tagline, which is large text). The field is visible around the text at every width from 360 to 2560px. |

All scores are 4 or higher, so the loop stops here.

## Remaining notes (not blocking)

- The About fact list is intentionally plain; it will gain weight once there are links for other work and a headshot (both listed in `TODO.md`).
- Three case studies have no Question or Limitations section yet because that text was not supplied; the layout simply omits the sections (listed in `TODO.md`).
- Cross-browser: chromium, webkit and firefox match. Shared-element page transitions only run in browsers that support cross-document view transitions; others navigate normally.
