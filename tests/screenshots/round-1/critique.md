# Round 1 critique

Screenshots: `tests/screenshots/round-1/` (8 pages; chromium at 360x800, 390x844, 1440x900, 2560x1080; webkit and firefox at 390x844 and 1440x900; above the fold and full page).

Compared against the references: Rauno (statement hero, restraint), Brittany Chiang (sticky index, clear hierarchy), Linear and Raycast (hairlines, keycaps, pill nav), transformer-circuits and Neuronpedia (activation grids).

## Scores (1 to 5)

| Criterion | Score | Notes |
| --- | --- | --- |
| First-5-second clarity (name, what he does, where results are) | 4 | Name and tagline land immediately; "View research" is the only lime button and the Research heading peeks above the fold at 1440x900. |
| Hierarchy | 3 | The large research tile works, but its three readout labels are squeezed into narrow columns and wrap to five lines of mono text, so the key numbers lose their weight. |
| Spacing rhythm | 4 | Consistent 96px section rhythm and 16px grid gaps. Hero has a slightly empty band under the status line. |
| Typographic contrast | 4 | Sans / Mono / Pixel roles are clear. Section titles and the large tile title are the same size. |
| Accent discipline | 3 | Too much lime in the Research and Timeline sections: lime chip text, lime numbers, lime bars, five lime timeline dots and a lime rail all at once. |
| "Looks like a template?" (5 = clearly not) | 4 | The activation field and pixel readouts give it its own identity; the About block is still generic. |
| Mobile thumb reach | 3 | Hero actions wrap 2 + 1 with a stranded "Copy email"; the eyebrow wraps with an orphaned "· Computer Science". |
| Hero legibility over the shader | 3 | The mask is positioned in viewport percentages. At 2560px the text block sits in the middle of the screen, outside the darkest part of the mask, so lit cells can pass behind the tagline. On phones the mask hides almost the whole field. |

## Top issues and fixes

1. **Hero scrim tied to the viewport, not the text.** Replaced the radial mask with a solid scrim anchored to the text block (fading out beyond it), so the text is always on plain `--bg` at any width and the field stays visible around it.
2. **Accent overuse.** "Done" chips keep the accent outline and dot but use neutral text; timeline dots are neutral; lime is left for readouts, the probe and rail, focus and the primary button.
3. **Phone hero.** Eyebrow now breaks between its three segments; the primary action is full width with CV and Copy email sharing the next row.
4. **Large tile readouts.** Changed from three cramped columns to three instrument rows (number, label, scale bar) separated by hairlines.
5. **Stale section index.** The sticky index kept its last item highlighted after scrolling back to the top; it now clears while the hero is in view.
6. **Empty demo frame** on the grokking case study. Added a real screenshot of the visualiser behind the "Load interactive demo" button.

Cross-browser: chromium, webkit and firefox render the same layout; no browser-specific defects found in this round.
