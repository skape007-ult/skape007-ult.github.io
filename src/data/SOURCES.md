# Data sources for the interactive demos

Every number and plot in a demo is read from a result file in the project's own repository. Nothing is
typed in by hand, estimated or re-run in the browser. The files in this folder are produced by two scripts:

```sh
# Serial Typist, grokking, superposition (reads the repositories' result files)
node scripts/demo-data/extract.mjs

# causal-probe (needs that repository's Python environment for scikit-learn's AUROC)
cd ~/Documents/causal-probe/causal-probe
.venv/bin/python ~/Documents/skape007-ult.github.io/scripts/demo-data/extract_causal_probe.py ~/Documents/skape007-ult.github.io/src/data
```

Repository locations default to the paths on my machine; override them with `TYPIST_DIR`, `GROKKING_DIR` and
`SUPERPOSITION_DIR`. Both scripts stop with an error if a value they extract does not match the figure published
in that repository's README or results file, so a stale or edited source cannot reach the site unnoticed.

## Datasets

| File here | Used by | Source repository and commit | Source files | Checked against |
| --- | --- | --- | --- | --- |
| `typist-session.json` | Serial Typist: replay mode | `skape007-ult/serial_typist` @ `177fd04` | `sessions/20260424_121126/keystrokes.csv` (key down / up times), `events_v2.csv` (finger assigned to each press) | 157 key presses, as in `analysis.json` |
| `typist-report.json` | Serial Typist: "What that session showed", page text | `skape007-ult/serial_typist` @ `177fd04` | `sessions/20260424_121126/analysis.json`, `labels.csv`, `events_v2.csv`, `events_v2_wrist.csv` | README: 84.8% finger and 97.0% hand accuracy on 66 labelled presses (56 and 64 of 66); wrist-relative variant 80.3% (53 of 66) |
| `grokking-curves.json` | Grokking scrubber and its table | `skape007-ult/grokking-visualiser` @ `8c4d6b4` | `site/data/runs/baseline.json`, `site/data/runs/no_decay.json` (seed 0 plus `seed_runs` 1 and 2 in each) | README: first step at 95% test accuracy is 9,868 / 5,785 / 4,216 for seeds 0 / 1 / 2; never reached without weight decay |
| `superposition-phase.json` | Phase diagram, sparsity sweep and its table | `skape007-ult/toy-models-superposition` @ `ead0921` | `results/phase2.json`, `results/phase1.json` | Stored agreement 0.8633 = 777 of 900 cells, recounted from the two grids |
| `probe-explorer.json` | Shortcut explorer | `skape007-ult/causal-probe` @ `38faa99` | Corr2Cause official splits (`causal-nlp/corr2cause` @ `42ba12c`: `train.csv`, `test.csv`); `results/benchmark_baselines.json` | Stored hypothesis-only test accuracy 0.8554 (994 of 1,162) and AUROC 0.8947 [0.8628, 0.9193], reproduced exactly |
| `probe-verdict.json` | Probe against text-only baseline chart and table | `skape007-ult/causal-probe` @ `38faa99` | `report/tables/audited_verdict.md` | 14 rows parsed; probe below baseline in all 8 Corr2Cause pool and CLadder rows |
| `probe-steering.json` | Steering rank chart and table | `skape007-ult/causal-probe` @ `38faa99` | `results/steering_controls_multiplicity.json` | 32 comparisons, 20 controls each, 4 at rank 1 (expected by chance 1.52) |

## Notes on each dataset

**Serial Typist.** The `sessions/` folder is listed in that repository's `.gitignore`, so the session files exist
only on my machine; the commit above is the code that produced them. The session is the one shown in the video.
The replay shows what was typed in it: "Oh so I can start typing. I think I might need some kind of message in the
terminal that tells me to wait for me typing."

The in-browser analysis (`src/scripts/demos/typist-analysis.ts`) is a port of the repository's `analyze.py`.
`tests/typist-analysis.spec.ts` runs the port on the recorded session and compares it with `analysis.json`
number for number. That file was written before `analyze.py` gained its filter for long pauses between key pairs,
so the replay runs with the filter off to match it; text typed by a visitor is analysed with the filter on, as
the current code does.

"Try it" mode has no camera, so it assigns each key to the finger standard touch typing uses for it
(`CANONICAL_FINGERINGS` in `analyze.py`). The page says so next to the results.

The 58% figure for the v2.1 attempt in the page text comes from the repository's README only. The
`events_v2_1.csv` now in the session folder does not reproduce it, so that number is quoted, not recomputed, and
no demo uses it.

**Grokking.** Curves are the visualiser's own logged points (200 to 220 per run, log-spaced), all of them, unchanged.
The final test accuracies in the table (100.00%, and 3.02% / 4.05% / 4.33% without weight decay) are the last
logged values.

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

## Other media

| File | Source |
| --- | --- |
| `public/typist-demo.mp4`, `public/typist-demo-poster.jpg` | `sessions/20260424_121126/session_overlay.mp4` from the Serial Typist rig, re-encoded to 656×480 H.264 without sound; the poster is a frame from it |
| `src/assets/figures/typist-session-diagnostics.png` | `sessions/20260424_121126/diagnostics.png`, unchanged |
| `src/assets/figures/typist-monkeytype-wpm.png` | `assets/typing_graph.png` in the Serial Typist repository, unchanged |
