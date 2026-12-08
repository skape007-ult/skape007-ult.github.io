---
title: "nanoGPT experiments"
name: nanogpt-experiments
section: builds
order: 2
sort: 2026.03
status: done
dates: "2026"
summary: "A word-level adaptation of nanoGPT, trained on the dialogue of The Office (US) to hold in-character conversations. Rebuilding the tokenizer cut unknown tokens from 12.7% to 3.2% of the training text."
readouts:
  - value: "12.7% → 3.2%"
    label: "share of training tokens that are unknown, before and after the tokenizer rebuild"
  - value: "12.7M"
    label: "parameters in the final model: 6 layers, 6 heads, 384 dimensions"
  - value: "4.22"
    label: "best validation loss, at step 1,500 (perplexity 68)"
links:
  repo: https://github.com/skape007-ult/nanogpt-experiments
demos:
  - nanogpt
todos:
  - "nanoGPT page: confirm the project dates (shown as 2026; the repository's commits are dated September 2026)"
---

## What it is

A word-level GPT adapted from Andrej Karpathy's [nanoGPT](https://github.com/karpathy/nanoGPT), starting from his "Let's build GPT" lecture, and trained on the complete dialogue of *The Office (US)*. The aim is an in-character, multi-turn conversation: you speak as one character and the model replies as another.

It developed in three iterations.

1. **v1.** A first-principles GPT in the style of Karpathy's "Let's build GPT" lecture.
2. **v2.** A refactor aligned with nanoGPT's `model.py`, with every change annotated in the code.
3. **v3.** Output quality: a new tokenizer, a bigger context and model, better sampling and multi-turn chat.

## What I changed from nanoGPT

The core recipe is nanoGPT's: a decoder-only transformer with causal self-attention, pre-LayerNorm blocks, weight tying, and AdamW with cosine learning-rate decay. The changes adapt it to a different problem, modelling a TV script as a conversation between named speakers.

- **Data.** *The Office* scripts, one `<SPEAKER> line` per row, in place of Shakespeare or OpenWebText.
- **Tokenization.** A custom word-level vocabulary in place of characters or GPT-2 BPE: punctuation is split into its own tokens, words are lower-cased and their casing is restored on output, and words below a frequency threshold become `<UNK>`.
- **Speakers.** Each character is a single `<NAME>` token. The top 30 speakers are kept and the rest are collapsed into `<GUEST>`.
- **Inference.** Interactive multi-turn chat in place of unconditional sampling. Replies stop at the next speaker tag.
- **Hardware.** Runs on Apple Silicon, CUDA or CPU.

## Why word-level

I chose word-level because what I wanted to study was conversation, not spelling. A character-level model spends much of its capacity, and most of its context window, on learning to spell: 128 characters is barely one line of dialogue, while 128 words is several turns of a scene. GPT-2's BPE has the opposite problem for a dataset this small: its vocabulary has about 50,000 entries, most of which never appear in the scripts, so a large embedding table would be trained on under a million tokens.

A word-level vocabulary built from the scripts themselves sits in between. It has about 5,400 entries, and each speaker is exactly one token, so "who is talking" is something the model can condition on directly. It also keeps the whole pipeline small enough to read and check by hand.

The cost is that rare words are lost: any word seen fewer than 5 times becomes `<UNK>` and is never generated. A subword (BPE) tokenizer would fix that, at the cost of the simple word-level design.

## The tokenizer rebuild

The v2 model reached a reasonable validation loss, but its chat replies were mostly word salad. Looking at the pipeline turned up six causes, and the largest was the tokenizer.

v1 and v2 split the text on whitespace only, so `office`, `office.` and `office,` were three different words, and **12.7% of all training tokens were `<UNK>`**. v3 splits punctuation into separate tokens, and `<UNK>` falls to **3.2%**: from 1 token in 8 to 1 in 30. The vocabulary grew from 4,213 to 5,398 entries and the training text from 625,732 to 778,865 tokens (v3 counts punctuation marks as tokens).

The other five fixes in v3:

- **One tokenizer for training and chat.** Training had used the raw text, but chat prompts were lower-cased and lemmatized, so prompt words mapped to different ids or to `<UNK>`.
- **A real speaker tag for the user.** The chat prompt used a `<YOU>` token that never appears in the training data, so the model was conditioned on an untrained, random embedding.
- **`<UNK>` left out of the loss.** Before, capacity was spent learning to predict `<UNK>`.
- **A 128-token context with chat history**, in place of 64 tokens and a fixed prompt with no memory.
- **Sampling that stops at the next speaker tag**, with nucleus (top-p) sampling and a repetition penalty, and casing and punctuation restored in the output.

## Model and training

The v3 model has 6 layers, 6 heads and 384 dimensions: 12.7M parameters, with a 128-token context. The v2 model had 4.2M parameters and a 64-token context.

Training v3: learning rate 1e-3 with a 200-step warmup and cosine decay to 1e-4, dropout 0.25, weight decay 0.1 and gradient clipping. Every 250 steps the loss is averaged over 100 batches for each split, the best checkpoint by validation loss is kept, and training stops early when validation loss stops improving. The data is split 90/10, and the validation set is the end of the series. The run took 29 minutes on an Apple M-series GPU and stopped early at step 3,000.

## Results

- **Unknown tokens:** 12.7% in v2, 3.2% in v3.
- **Best validation loss:** 4.43 at step 3,000 in v2; 4.22 at step 1,500 in v3 (perplexity 68).

The two losses are not directly comparable: v3 uses a different vocabulary, counts punctuation as tokens and excludes `<UNK>`. The replies are the better comparison, and the sample browser below shows what the v3 model produces.

## Limitations & negative results

- **Both models overfit this small dataset.** In the v3 run, validation loss bottomed out at step 1,500 (4.22) while training loss kept falling, from 3.34 to 2.52 by step 3,000. Under 1M tokens is small for a 12.7M-parameter model.
- **Replies are not reliably coherent.** They are recognisably in each character's voice and on topic for a line or two.
- **Rare words are lost.** Words seen fewer than 5 times become `<UNK>` and are never generated.
- **Speaker identity is a single token.** Guest characters all share `<GUEST>`, so the model cannot tell them apart.
- **The validation split is the end of the series.** The last 10% of tokens is from late seasons, so the validation set partly measures how well the model handles later storylines.

No transcript data is published here or in the repository. *The Office* is the property of its respective rights holders.
