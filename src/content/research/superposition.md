---
title: "Toy Models of Superposition, a reproduction"
cardTitle: "Toy Models of Superposition, a reproduction"
name: superposition
order: 3
sort: 2026.109
status: done
dates: "Nov 2026"
size: small
summary: "Reproduced Elhage et al. (2022): the n=2, m=1 phase diagram matches numerical theory on 0.86 of cells. Extension: a sparse autoencoder recovers all, or all but one, of the 9–11 features the toy model represents in the superposition regime."
readouts:
  - value: "0.86"
    label: "of phase-diagram cells matching numerical theory (n=2, m=1)"
    scaleMax: 1
figure:
  src: ../../assets/figures/superposition-phase-diagram.png
  alt: "Five n=2, m=1 phase diagrams of feature density against the relative importance of feature 1, each cell marked not represented, dedicated dimension or superposition: the majority of three seeds, each seed, and theory; agreement of the majority with theory is 0.86."
  path: figures/phase2_phase_diagram.png
  url: https://github.com/skape007-ult/toy-models-superposition/blob/main/figures/phase2_phase_diagram.png
links:
  repo: https://github.com/skape007-ult/toy-models-superposition
demos:
  - superposition
todos:
  - "Superposition case study: add a Question section"
  - "Superposition case study: add a Limitations & negative results section"
---

## Approach

A reproduction of Elhage et al. (2022), with one extension using a sparse autoencoder.

## Results

- The n=2, m=1 phase diagram matches numerical theory on 0.86 of cells.
- Extension: a sparse autoencoder recovers all, or all but one, of the 9–11 features the toy model represents in the superposition regime.
