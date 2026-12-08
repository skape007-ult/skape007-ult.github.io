# Round 9: v3 demos, second pass

Screenshots: the same states as round 8 after its fixes (`node tests/demo-shots.mjs 9`).

## Checked

- nanoGPT loss chart, 390 wide: tick labels are readable, both lines and their points are clear, and the legend under the chart names them. At 1440 the direct labels ("best val 4.43", "val 4.53", "train 3.12") are back and do not collide.
- nanoGPT sample browser: a long reply (Pam to Michael, temperature 1.1, seed 3) wraps inside its box at 390 wide; the box grows instead of scrolling.
- nanoGPT in-browser model: load button, progress bar, form, reply and status read top to bottom in the order they are used.
- Serial Typist replay with reduced motion: final text, scrubber at the end, "157 of 157 key presses"; no Play button or speed control.
- Phase diagram, Theory view: caption, legend and read-out all name the view being shown.

## Left as it is

- The replay text starts "wOh so I can…": the leading "w" is in the key log, and the text is shown as typed.
- The nanoGPT replies are short and often incoherent ("What?" is the most common). They are the model's output, shown as drawn; the page says replies are not reliably coherent.
- On a 390-wide loss chart the "3" on the loss axis and the "0" on the step axis sit close together at the corner. They do not touch.
