# Round 6: interactive demos, second pass

Screenshots: every demo in its main states at 390 and 1440 wide, plus the static fallback each keeps for
reduced motion (`node tests/demo-shots.mjs 6`). States: Serial Typist empty, after typing and in replay;
grokking with and without weight decay; the explorer on its first item and on a miss with the premise
hidden; both causal-probe charts; the phase diagram with and without the disagreements marked.

## What holds up

- Round 5's fixes hold at both widths: the grokking chart is readable on a phone, legends sit on one line, buttons are legible.
- The static fallbacks are complete on their own: a figure or the first item, the tables with every number, and a clearly labelled button to load the interactive version.
- Replay of the recorded session shows the same figures as the server-rendered summary above it (92.9 wpm burst, 14 / 37 / 56 key pairs).

## Problems found, and the second refinement pass

1. Chart read-outs on the steering chart were oversized and cut off at the left edge: the case-study body rule for direct children overrode the tooltip's size, and it was positioned in page coordinates. Fixed: the read-out is fixed to the viewport, 280 px at most, kept on screen, and drops below the mark when there is no room above.
2. Sparsity sweep, 390 wide: the bar chart was scaled down until its labels were unreadable. Fixed: drawn at the width it is shown.
3. Serial Typist: "Raw / active / peak" wrapped onto two lines at both widths. Fixed: the three speeds are a short list, one per line, each with its meaning.
4. Serial Typist, 390 wide: "260 ms" broke across two lines in the tables and the last column of the second table was cut off. Fixed: number cells never wrap and the first column gives way instead.
5. Serial Typist, 390 wide: the source switch wrapped into a two-line pill. Fixed: shorter label ("Replay my session") and tighter padding on a phone.
6. Serial Typist: the backspace key cap was too narrow for its label. Fixed.
7. Video caption read "Recorded2026-04-24". Fixed: "Recorded 24 April 2026", and the same date format in the replay text.
8. Steering chart: dots were small and the plot looked empty. Fixed: larger dots and a plot height that fits the tallest column.
9. Probe chart, 390 wide: the first and last axis labels hung outside the track. Fixed.
10. Heat level 4 on the on-screen keyboard had 4.1:1 contrast for its label. Fixed: 4.85:1.

## Checked again in round 7

`node tests/demo-shots.mjs 7`: the read-out is on screen at both widths, the sparsity chart and the typing tables are readable at 390, and no stat wraps.

## Accepted

- In element screenshots of tall frames the sticky navigation and the skip link appear part-way down the image. That is how the capture is stitched; neither is visible there in a real viewport.
- The slowest pair in the replay is "io" at 3,233 ms, which is a pause. It is what the session's stored report lists (it was written before the pipeline learned to drop pauses), and the replay is kept faithful to it.
