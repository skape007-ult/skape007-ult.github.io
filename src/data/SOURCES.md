# Data sources for the interactive demos

Every number and plot in a demo is read from a result file in the project's own repository. Nothing is
typed in by hand or estimated. The files in this folder and in `public/demos/` are produced by three scripts:

```sh
# Serial Typist, grokking, superposition (reads the repositories' result files)
node scripts/demo-data/extract.mjs

# causal-probe (needs that repository's Python environment for scikit-learn's AUROC)
cd ~/Documents/causal-probe/causal-probe
.venv/bin/python ~/Documents/skape007-ult.github.io/scripts/demo-data/extract_causal_probe.py ~/Documents/skape007-ult.github.io/src/data

# nanoGPT (needs that repository's Python environment, its two checkpoints and the transcript file)
~/skape/sahil_ai/.venv/bin/python scripts/demo-data/nanogpt_export.py --repo ~/skape/sahil_ai --out public/demos
```

Repository locations default to the paths on my machine; override them with `TYPIST_DIR`, `GROKKING_DIR` and
`SUPERPOSITION_DIR`. Both scripts stop with an error if a value they extract does not match the figure published
in that repository's README or results file, so a stale or edited source cannot reach the site unnoticed.

## Datasets

| File here | Used by | Source repository and commit | Source files | Checked against |
| --- | --- | --- | --- | --- |
| `typist-session.json` | Serial Typist: the typed-text replay beside the video | `skape007-ult/serial_typist` @ `177fd04` | `sessions/20260424_121126/keystrokes.csv` (key down / up times), `events_v2.csv` (finger assigned to each press), `frame_timestamps.csv` (capture time of each video frame, used to keep the typed text in step with the video) | 157 key presses, as in `analysis.json`; frame times increase and span every key event |
| `typist-report.json` | Serial Typist: "What that session showed", page text | `skape007-ult/serial_typist` @ `177fd04` | `sessions/20260424_121126/analysis.json`, `labels.csv`, `events_v2.csv`, `events_v2_wrist.csv` | README: 84.8% finger and 97.0% hand accuracy on 66 labelled presses (56 and 64 of 66); wrist-relative variant 80.3% (53 of 66) |
| `grokking-curves.json` | Grokking scrubber and its table | `skape007-ult/grokking-visualiser` @ `8c4d6b4` | `site/data/runs/baseline.json`, `site/data/runs/no_decay.json` (seed 0 plus `seed_runs` 1 and 2 in each) | README: first step at 95% test accuracy is 9,868 / 5,785 / 4,216 for seeds 0 / 1 / 2; never reached without weight decay |
| `public/demos/grokking-embeddings.json` | Grokking: the two embedding panels | `skape007-ult/grokking-visualiser` @ `8c4d6b4` | `embedding_frames` of seed 0 in `site/data/runs/baseline.json` (50 snapshots) and `no_decay.json` (40 snapshots) | 97 points per snapshot; last snapshot is at the last training step |
| `superposition-phase.json` | Phase diagram, sparsity sweep and its table | `skape007-ult/toy-models-superposition` @ `ead0921` | `results/phase2.json`, `results/phase1.json` | Stored agreement 0.8633 = 777 of 900 cells, recounted from the two grids |
| `probe-explorer.json` | Shortcut explorer | `skape007-ult/causal-probe` @ `38faa99` | Corr2Cause official splits (`causal-nlp/corr2cause` @ `42ba12c`: `train.csv`, `test.csv`); `results/benchmark_baselines.json` | Stored hypothesis-only test accuracy 0.8554 (994 of 1,162) and AUROC 0.8947 [0.8628, 0.9193], reproduced exactly |
| `probe-verdict.json` | Probe against text-only baseline chart and table | `skape007-ult/causal-probe` @ `38faa99` | `report/tables/audited_verdict.md` | 14 rows parsed; probe below baseline in all 8 Corr2Cause pool and CLadder rows |
| `probe-steering.json` | Steering rank chart and table | `skape007-ult/causal-probe` @ `38faa99` | `results/steering_controls_multiplicity.json` | 32 comparisons, 20 controls each, 4 at rank 1 (expected by chance 1.52) |

| `public/demos/nanogpt-vocab.json` | nanoGPT: tokenizer playground | `skape007-ult/nanogpt-experiments` @ `3ea2e9b` | Vocabularies stored in the checkpoints `best_model_v2.pt` (`vocab_words`) and `best_model_v3.pt` (`tokenizer.vocab`) | 4,213 and 5,398 entries, as in the README |
| `public/demos/nanogpt-samples.json` | nanoGPT: sample browser and its table | `skape007-ult/nanogpt-experiments` @ `3ea2e9b` | `best_model_v3.pt`, sampled by `scripts/demo-data/nanogpt_export.py` | 36 replies drawn; none contains 8 consecutive words of the transcript |
| `public/demos/nanogpt-model.bin`, `nanogpt-model.json` | nanoGPT: "Try it in your browser" | `skape007-ult/nanogpt-experiments` @ `3ea2e9b` | `best_model_v3.pt` weights, 8 bits each | `tests/nanogpt-model.spec.ts`: the browser code gives PyTorch's top five next words and logits on a reference prompt |
| `public/demos/nanogpt-ngrams.bin` | nanoGPT: copy filter of the in-browser model | `skape007-ult/nanogpt-experiments` @ `3ea2e9b` | `input_texts/the_office.txt` (not in the repository), hashed | Holds no text: a 1 MB Bloom filter over runs of 8 words |
| `nanogpt-training.json` | nanoGPT: loss chart and its table | `skape007-ult/nanogpt-experiments` @ `3ea2e9b` | Reference run log at the end of `training_scripts/train_v2.py` | Ten evaluations, copied as logged |

## Notes on each dataset

**Serial Typist.** The `sessions/` folder is listed in that repository's `.gitignore`, so the session files exist
only on my machine; the commit above is the code that produced them. The session is the one shown in the video.
The replay shows what was typed in it, rebuilt from the key log with Backspace applied: "wOh so I can start
typing. I think I might need some kind of message in the terminal that tells me to wait for me typing." The
leading "w" is in the log and is shown as typed.

The typed-text replay beside the video uses the video as its clock. The video is 983 frames at a fixed 30 frames
per second, but the camera did not capture at an even rate, so each video time is mapped to session time through
`frame_timestamps.csv`. Key times and frame times are used as recorded; nothing is retimed.

The in-browser analysis (`src/scripts/demos/typist-analysis.ts`) is a port of the repository's `analyze.py`.
`tests/typist-analysis.spec.ts` runs the port on the recorded session and compares it with `analysis.json`
number for number. That file was written before `analyze.py` gained its filter for long pauses between key pairs,
so that test runs with the filter off to match it; text typed by a visitor is analysed with the filter on, as
the current code does.

"Replay my typing" in the "Try it" demo plays back the visitor's own key presses from that visit, at the times
the browser recorded them, with any pause longer than 2 seconds shortened to 2. It uses no stored data, and nothing typed leaves the page.

"Try it" mode has no camera, so it assigns each key to the finger standard touch typing uses for it
(`CANONICAL_FINGERINGS` in `analyze.py`). The page says so next to the results.

The repository's README gives an accuracy figure for the v2.1 attempt. The `events_v2_1.csv` now in the session
folder does not reproduce it, so the page does not show it.

**Grokking.** Curves are the visualiser's own logged points (200 to 220 per run, log-spaced), all of them, unchanged.
The final test accuracies in the table (100.00%, and 3.02% / 4.05% / 4.33% without weight decay) are the last
logged values.

The embedding panels show the visualiser's stored `embedding_frames` for seed 0 of each run: the 97 number
embeddings projected onto that run's own first two principal components, fitted once on its final snapshot.
Coordinates are copied unchanged. Each panel shows the latest snapshot at or before the selected step.

**Superposition.** Grids are stored row by row from density 1 (bottom of the chart) to density 0.01, and from
relative importance 0.1 to 10. The bars in the sparsity sweep are the feature norms of seed 0 at each sparsity;
the counts of represented features are for seeds 0, 1 and 2.

**causal-probe: explorer.** The classifier is the repository's `hypothesis_only` baseline
(`scripts/14_benchmark_baselines.py`, `c2c_official`): for each test item it looks up the share of training
items with the same hypothesis sentence that are labelled valid, and predicts "valid" when that share is above
one half. The extraction script recomputes it for all 1,162 test items and confirms the stored accuracy and
AUROC before writing anything. The 29 items on the page are every 41st test item (items 1, 42, 83, …), not a
selection: 26 of 29 match the label. Corr2Cause is by Jin et al. (2024); the repository itself does not
redistribute the benchmark, and the site shows only this 29-item sample with attribution.

**causal-probe: verdict.** Accuracy and 95% intervals are copied from the table as published. The chart shows the
eight Corr2Cause pool and CLadder rows; the six debiased-pool rows are in the table under it.

**causal-probe: steering.** `rank` is the repository's `abs_rank_1_is_largest`: the position of the
correct-answer direction among itself and its 20 matched controls, by size of steering effect.

**nanoGPT.** The repository publishes no weights, vocabularies or transcripts, so the export script reads them
from my local checkout (same commit). Every figure in the page text is from the repository's README; the loss
chart is the v2 reference log kept in `train_v2.py`. No log of the v3 run was kept, so the page carries a TODO
in place of a v3 curve.

*Vocabularies.* Copied from the two checkpoints. The playground's old tokenizer is the one the v1/v2 training
text went through (split on whitespace); the old chat path also lower-cased and lemmatized the prompt with
WordNet, which the page says it does not reproduce.

*Samples.* Four opening lines (the first two are the README's own examples) × temperatures 0.5, 0.8, 1.1 × seeds
1, 2, 3, drawn once on CPU with `generate.py`'s defaults (top-k 50, top-p 0.92, repetition penalty 1.15, at most
80 tokens, `<UNK>` banned, stop at the next speaker tag). All 36 are published as drawn. A reply would be left
out if it contained 8 or more consecutive words of the transcript (words compared in lower case, punctuation
and speaker tags ignored); none did. Seeds give different text on CPU than on the Apple GPU the README's
examples were sampled on.

*In-browser model.* The v3 weights with each row of each matrix scaled to 8-bit integers (one float scale per
row; LayerNorm weights stay as floats): 12.9 MB against 51 MB. On the reference prompt the largest difference
from the original logits was 0.05 and the five most likely next words were the same. `nanogpt-model.ts` is a
port of `models/transformer_v2.py` and its `generate()`; it is checked against PyTorch in
`tests/nanogpt-model.spec.ts`. The copy filter is a Bloom filter over the transcript's 570,163 distinct runs
of 8 words: a candidate word that would complete such a run is refused and another is drawn. A Bloom filter
can also refuse a run that is not in the transcript (rarely); it cannot be read back into text.

## Other media

| File | Source |
| --- | --- |
| `public/typist-demo.mp4`, `public/typist-demo-poster.jpg` | `sessions/20260424_121126/session_overlay.mp4` from the Serial Typist rig, re-encoded to 656×480 H.264 without sound; the poster is a frame from it |
| `src/assets/figures/typist-session-diagnostics.png` | `sessions/20260424_121126/diagnostics.png`, unchanged |
| `src/assets/figures/typist-monkeytype-wpm.png` | `assets/typing_graph.png` in the Serial Typist repository, unchanged |
