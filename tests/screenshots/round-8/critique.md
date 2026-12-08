# Round 8: v3 demos, first pass

Screenshots: every demo in its main states at 390 and 1440 wide, plus what reduced-motion visitors get
(`node tests/demo-shots.mjs 8`). New states in this round: the typed-text replay beside the Serial Typist video;
the grokking embedding panels at the last training step; the phase diagram's Theory and Disagreements views;
and the nanoGPT page (tokenizer playground, loss chart, sample browser, the in-browser model after a reply).

## What holds up

- Serial Typist replay: video and text sit side by side on a desktop and stack on a phone; the text box keeps its height as the text grows, so nothing below it jumps. With reduced motion it opens on the final text with only the scrubber.
- Grokking: at step 25,000 the weight-decay panel shows the rings and the no-decay panel a loose cloud, at both widths. The step marker under each panel lines up with the accuracy jump.
- Phase diagram: one grid, three views. In the Disagreements view the 123 cells stand out and the rest are dimmed, not removed, so the regions stay readable.
- nanoGPT: the two tokenizer panels sit side by side on a desktop and stack on a phone; unknown tokens are marked by a dashed outline as well as colour. The conversation picker wraps to two rows on a phone without overflowing.

## Problems found, and the first refinement pass

1. nanoGPT loss chart, 390 wide: the chart was scaled down until its axis and line labels were about 5 px tall. Fixed: on a phone the axis labels, lines and points are enlarged, and the end-of-line labels give way to the legend under the chart (the paragraph above and the table carry the same numbers).
2. nanoGPT in-browser model: the status line ("27 tokens in 0.4 s…") sat above the form, away from the reply it describes. Fixed: it follows the reply.
3. nanoGPT in-browser model: the badge said the output was "unedited", but a filter can refuse a word there. Fixed: "Live output from the 8-bit copy"; the filter is described in the text above and reported in the status line when it acts.
4. Tokenizer playground, 390 wide: the text box showed two lines and cut the third. Fixed: three rows.
5. causal-probe explorer, 360 wide: the new dataset link pushed the page 1 px wider than the screen. Fixed: source lines may break anywhere.
6. Home, command palette: the Builds entry still carried search keywords for the three removed projects. Fixed.

Not a page problem: in tall element screenshots the fixed header and the off-screen skip link are painted part-way down the image. They are fixed to the viewport and appear there only because the capture is taller than the screen.
