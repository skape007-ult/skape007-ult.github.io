---
title: "Do small language models represent causal answers they get wrong?"
cardTitle: "Do small language models represent causal answers they get wrong?"
name: causal-probe
order: 1
sort: 2026.11
status: in-progress
dates: "Nov 2026 – present"
size: large
summary: "A study of whether small open models (Qwen2.5 0.5B–7B, Gemma-2 2B and 9B) answering Corr2Cause and CLadder questions wrongly still encode the correct answer, using linear probes, steering against 20 matched random control directions, and activation patching, with every claim tested against text-only baselines."
readouts:
  - value: "0.895"
    label: "AUROC of a classifier that never sees the premise (Corr2Cause official test split)"
    scaleMax: 1
  - value: "4 / 32"
    label: "steering comparisons beating all 20 matched controls; none survives multiple-comparison correction"
    scaleMax: 32
  - value: "86%"
    label: "labels predicted by the hypothesis string alone (an early claim was retracted)"
    scaleMax: 100
cardReadouts:
  - value: "0.895"
    label: "AUROC from text alone, without the premise; probes never beat text-only baselines"
    scaleMax: 1
figure:
  src: ../../assets/figures/causal-probe-debiased-ladder.png
  alt: "Dot plot of accuracy on held-out premises of the debiased Corr2Cause pool. Probes on six models' activations score 0.633 to 0.784; text-only classifiers of increasing strength score 0.500 to 0.887; dashed line at chance."
  path: figures/fig13_debiased_ladder.png
  url: https://github.com/skape007-ult/causal-probe/blob/main/figures/fig13_debiased_ladder.png
links:
  repo: https://github.com/skape007-ult/causal-probe
  branch: https://github.com/skape007-ult/causal-probe/tree/exp/finetune
notes:
  - status: abstract-submitted
    text: "ASSU Undergraduate Research Conference (University of Toronto)"
followUp:
  status: in-progress
  title: "Follow-up: pre-registered LoRA fine-tuning study"
  text: "A pre-registered LoRA fine-tuning study on Qwen2.5-1.5B-Instruct (21 models, five training conditions, Holm-corrected tests). Balanced training beats official data on a balanced held-out pool (+0.14 within-hypothesis AUROC), but the gain cannot yet be separated from extra exposure to the tested hypotheses."
  link:
    label: "exp/finetune branch"
    url: https://github.com/skape007-ult/causal-probe/tree/exp/finetune
demos:
  - probe
---

## Question

Do small open models (Qwen2.5 0.5B–7B, Gemma-2 2B and 9B) that answer Corr2Cause and CLadder questions wrongly still encode the correct answer?

## Approach

Linear probes, steering against 20 matched random control directions, and activation patching, with every claim tested against text-only baselines.

## Results

- A classifier that never sees the premise reaches AUROC 0.895 on Corr2Cause's official test split.
- On a debiased pool the Qwen2.5-3B probe's accuracy (0.765) only equals a lookup of the premise statements, and the model's own answers are at chance.
- Steering along the gold-label direction beat all 20 matched controls in 4 of 32 comparisons, and none survives a multiple-comparison correction.

## Limitations & negative results

- An early positive claim was retracted when the hypothesis string alone predicted 86% of labels.
- None of the steering comparisons survives a multiple-comparison correction.
