---
title: "Grokking on modular addition"
cardTitle: "Grokking on modular addition"
name: grokking
order: 2
sort: 2026.10
status: done
dates: "Oct – Nov 2026"
size: small
summary: "A 1-layer transformer trained on 30% of (a+b) mod 97 first reaches 95% test accuracy between steps 4,216 and 9,868 across three seeds; with weight decay off, no seed generalises within 25,000 steps."
readouts:
  - value: "4,216–9,868"
    label: "steps to first reach 95% test accuracy across three seeds"
    scaleMax: 25000
figure:
  src: ../../assets/figures/grokking-baseline.png
  alt: "Two plots against training step on a log scale for (a+b) mod 97 with weight decay 1.0 and 30% of the data: train accuracy reaches 1.0 after about 100 steps while test accuracy rises only near step 10,000; the matching train and test cross-entropy loss curves."
  path: notes/plots/phase0_baseline.png
  url: https://github.com/skape007-ult/grokking-visualiser/blob/main/notes/plots/phase0_baseline.png
links:
  repo: https://github.com/skape007-ult/grokking-visualiser
  demo: https://skape007-ult.github.io/grokking-visualiser/
demo:
  url: https://skape007-ult.github.io/grokking-visualiser/
  title: "Grokking visualiser"
  poster: /demos/grokking-visualiser.avif
todos:
  - "Grokking case study: add a Question section"
  - "Grokking case study: add a Limitations & negative results section"
---

## Approach

A 1-layer transformer trained on 30% of (a+b) mod 97, across three seeds, with a comparison run with weight decay off. A pre-registered logit-level analysis (5 seeds) removes the model's 5 key Fourier frequencies from its logits and compares against 100 random same-size sets.

## Results

- The model first reaches 95% test accuracy between steps 4,216 and 9,868 across three seeds.
- With weight decay off, no seed generalises within 25,000 steps.
- Removing the model's 5 key Fourier frequencies from its logits drops training accuracy to about 1–6%, while each of 100 random same-size sets leaves it at 99% or more.
