---
title: "Natural-deduction proof generation with a small transformer"
cardTitle: "Natural-deduction proof generation with a small transformer"
name: natural-deduction
order: 4
sort: 2026.08
status: done
dates: "Aug – Sep 2026"
size: half
summary: "A 3.25M-parameter decoder-only transformer trained from scratch writes formal natural-deduction proofs judged only by an independent verifier: 86.9% greedy accuracy on 8,622 held-out theorems."
readouts:
  - value: "86.9%"
    label: "greedy accuracy on 8,622 held-out theorems"
    scaleMax: 100
codeOnRequest: true
todos:
  - "Natural-deduction case study: add a Question section"
  - "Natural-deduction card: add a figure (there is no public repository to take one from)"
---

## Approach

A 3.25M-parameter decoder-only transformer, trained from scratch, writes formal natural-deduction proofs. Proofs are judged only by an independent verifier.

## Results

- 86.9% greedy accuracy on 8,622 held-out theorems.

## Limitations & negative results

- A data audit found 75% of held-out "length 6" theorems admit a shorter verified proof, reported as a limitation.
