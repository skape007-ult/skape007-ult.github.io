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
demos:
  - grokking
todos:
  - "Grokking case study: add a Question section"
---

## The task

A 1-layer transformer learns addition modulo 97: given a and b, predict (a + b) mod 97. It is trained on 30% of all pairs and tested on the rest, so test accuracy measures whether it has learned the rule or only memorised the pairs it saw.

## Approach

The same model is trained with three seeds at weight decay 1.0, and three more with weight decay switched off and everything else identical. A pre-registered logit-level analysis (5 seeds) removes the model's 5 key Fourier frequencies from its logits and compares against 100 random same-size sets.

## Results

- **Memorises fast, generalises late.** Training accuracy hits about 99% by step ~130, but test accuracy crosses 95% only at steps 4,216, 5,785 and 9,868 across the three seeds.
- **Never without weight decay.** With weight decay off, none of the three seeds generalises within 25,000 steps: they memorise just as fast and finish at 3.0%, 4.1% and 4.3% test accuracy.
- **Rings.** In the 2-D view below, the 97 number embeddings organise into rings as the model generalises. Without weight decay they stay a diffuse cloud.
- **Fourier ablation.** Removing the model's 5 key Fourier frequencies from its logits drops training accuracy to 0.8–5.7% across 5 seeds (chance is 1.03%), while each of 100 random same-size sets leaves it at 99% or more.

## Limitations & negative results

- The rings are not ordered by number value.
- The 2-D embedding view is lossy: the top two PCA components hold only 8–27% of the embedding variance. It shows the dominant structure, not everything the network learned.
- "Never" means not within 25,000 steps. The runs without weight decay might generalise much later.
- One task, one prime, one architecture, and three seeds per setting: enough to show the results are not a one-run fluke, too few to describe how the timing varies. The grokking step already varies 2.3× across them.
