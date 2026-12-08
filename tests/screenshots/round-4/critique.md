# Round 4: December content update

Screenshots: every new or changed section at 390 and 1440 wide (`node tests/section-shots.mjs 4 <path> <selector...>`).

## What holds up against the existing pages

- Honours, Beyond research, News and Talks reuse the hairline-row rhythm of Timeline, so they read as part of the same page and not as a second design.
- Research cards now open with the finding. Each repository figure sits on a light plate so its own axes stay legible on the dark surface.
- The Fiction pages use the case-study measure and type scale; the featured story is visibly the lead.
- The hero is unchanged apart from the new line and the removed sweep.

## Problems found, and the one refinement pass

1. Grokking card, 390 wide: "Interactive demo" and "Case study" each broke across two lines in the card foot. Fixed: the foot wraps as whole labels and never mid-phrase.
2. Writing: the Fiction entry had "Fiction" as both its label and its title. Fixed: the label is now "Short stories".

## Accepted

- Repository figures are small on a phone. They are thumbnails of the real plots; the case study shows each at full width with a link to the file.
