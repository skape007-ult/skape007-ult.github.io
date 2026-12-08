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
---

## What superposition is

A neural network usually has more things it would like to keep track of (features) than it has dimensions to store them in. Superposition is the network storing several features in the same dimensions anyway, as overlapping directions, and putting up with the interference between them. It pays off when features are sparse: two features that are rarely active at the same time rarely get in each other's way.

## The setup

The smallest possible case: two features squeezed into one hidden dimension (n = 2, m = 1).

- **Input.** Each feature is zero with probability S, and otherwise a random value between 0 and 1.
- **Model.** The input is compressed by a weight matrix W, expanded again by the same weights, shifted by a bias and passed through a ReLU, which sets anything negative to zero: x′ = ReLU(WᵀWx + b).
- **Loss.** The squared error between x′ and x, with each feature's error weighted by its importance, so a mistake on an important feature costs more.

The phase diagram asks one question of every setting: with only one dimension to spend, does the model keep feature 0, keep feature 1, or keep both in superposition?

## Approach

A reproduction of Elhage et al. (2022), *Toy Models of Superposition*, written from scratch in PyTorch, with one extension using a sparse autoencoder. The phase diagram is a 30 × 30 grid with 3 seeds per cell: 2,700 small models, each trained for 10,000 steps.

## Results

- **Phase diagram.** The trained models show the same three regions as the paper, and agree with the theory on 777 of 900 cells (0.86). On the 747 cells where all three seeds agree with each other, agreement with the theory is 0.94.
- **Sparsity sweep.** With 20 features and 5 dimensions, the number of features the model represents (weight norm above 0.5) grows from 5, 5, 5 across three seeds on dense inputs (S = 0) to 9, 10, 9 at S = 0.9 and 13, 13, 14 at S = 0.999. From S = 0.9 it packs in more features than it has dimensions.
- **Sparse-autoencoder extension.** A sparse autoencoder with 20 dictionary elements, trained on the 5-dimensional hidden activations, recovers 9 of 9, 10 of 10 and 10 of 11 of the represented features at S = 0.9, 0.97 and 0.99 (cosine above 0.9).

## Limitations & negative results

- The agreement of 0.86 leaves 123 cells where trained models and theory differ: near the boundaries between regions, and in speckled stripes inside the superposition region. In 17% of cells the three seeds do not all agree with each other.
- 13% of the trained models (344 of 2,700) end with both weights of the same sign, which is counted as superposition here. A follow-up check found these are higher-loss local minima, not a solution the theory misses.
- The theory here is a numerical optimisation on Monte-Carlo samples, not the paper's closed-form expressions.
- At S = 0.999 only 13 to 14 of the 20 features clear the 0.5-norm threshold, where the paper's figure shows nearly all 20. Training for 5 and 20 times as many steps does not change that.
- The autoencoder fails on dense inputs: at S = 0 it recovers only 2 of 5 features, and at S = 0.999 it recovers 9 of 13.
