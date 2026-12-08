# Round 2 critique

Screenshots: `tests/screenshots/round-2/` (8 pages; chromium at 360x800, 390x844, 768x1024, 1440x900, 2560x1080; webkit and firefox at 390x844 and 1440x900; above the fold and full page). 768x1024 was added to the matrix this round.

## What changed since round 1

Text-anchored hero scrim, neutral "Done" chips and timeline dots, full-width primary action on phones, readout rows in the large research tile, section index that clears at the top, a real poster for the grokking demo.

## Scores (1 to 5)

| Criterion | Score | Notes |
| --- | --- | --- |
| First-5-second clarity | 5 | Name, one-sentence statement, one lime button, live status line; the Research heading is visible at the bottom of a 1440x900 window. |
| Hierarchy | 4 | The large tile now reads as an instrument panel: number, label, scale. Remaining: the sticky index and the section headings both print "01 Research" side by side at 1280px and up; the large tile title is the same size as the section title. |
| Spacing rhythm | 4 | Even. The case-study meta row wraps untidily on phones (chip, dates, name, chip, conference all in one wrapping row). |
| Typographic contrast | 4 | Good roles. The About section is all 15 to 18px text with nothing to anchor it. |
| Accent discipline | 4 | Lime is now readouts, probe, rail, focus and primary button. Timeline titles still carry five bright lime underlines in a column. |
| "Looks like a template?" (5 = clearly not) | 4 | Hero and readouts are distinctive. About still reads like a default definition list. |
| Mobile thumb reach | 5 | 44px targets; primary action spans the width, secondary actions sit side by side directly under it; menu and palette are in the top pill. |
| Hero legibility over the shader | 4 | Text is always on solid `--bg`. At 2560px the scrim's short fade makes its rectangular edge noticeable against the bright field. |

## Top issues and fixes

1. **Duplicate section numbering** next to the sticky index. The inline number is hidden at 1280px and up, where the index already shows it.
2. **Loud timeline underlines.** Timeline links use a quiet grey underline that turns lime on hover or focus.
3. **Flat About section.** The short bio is set as a 28px statement; the long bio stays at reading size.
4. **Case-study meta on phones.** Conference and other notes moved to their own row under the status / dates / name row.
5. **Visible scrim edge on ultrawide.** Fade distances roughly doubled so the scrim dissolves into the field.
6. **Tile title vs section title.** Large tile title dropped one step (24px) below the section titles (28px).
7. **Muddy demo poster.** Shade lightened so the visualiser screenshot reads as a preview.

Cross-browser: no differences between chromium, webkit and firefox beyond font rasterisation.
