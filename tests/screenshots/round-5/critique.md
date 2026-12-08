# Round 5: interactive demos, first pass

Screenshots: every demo frame on the four case-study pages at 390 and 1440 wide
(`node tests/section-shots.mjs 5 <path> .dm`).

## What holds up

- The demos sit inside the case-study column on the same surface, hairlines, mono labels and radii as the rest of the page; nothing reads as an embedded widget.
- Chart colours are a separate, checked palette (green, blue, orange on the dark surface). The lime accent is kept for emphasis only: the grok marker, the rank-1 column, focus rings.
- Every chart has a second encoding besides colour: a dashed test line, round against square markers, direct labels.

## Problems found, and the first refinement pass

1. Grokking, 390 wide: the chart was drawn at desktop size and scaled down, so its labels were about 6 px tall. Fixed: the chart is drawn at the width it is shown, with its own phone height.
2. Grokking: the "95% test" label ran into the axis and the two end labels sat on top of each other when both curves end at 100%. Fixed: the label sits above the plot and the end labels separate.
3. "Open full interactive visualiser" had body-link colour on the lime button and was hard to read. Fixed.
4. Legends stacked one per line because the case-study list rule won over the legend rule. Fixed.
5. Missing spaces where a line break fell between a number and a word ("900cells", "26 of 29on"). Fixed.
6. Probe chart: the "gap" column header collided with the last axis label; model names wrapped. Fixed with a wider value column and a gap between track and value.
7. Serial Typist: the empty state and the fingering note were squeezed into a narrow measure. Fixed: both run the width of the frame.
8. Tables: the first column wrapped mid-phrase on desktop. Fixed.

## Accepted

- The shortcut explorer shows long premises in full. They are the benchmark's own wording and the point of the demo is to read them.
