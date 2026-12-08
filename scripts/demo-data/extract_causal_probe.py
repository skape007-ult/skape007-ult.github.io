"""Extract the causal-probe demo datasets from a local checkout of the repository.

Run with that repository's own environment, from its root:
    .venv/bin/python <site>/scripts/demo-data/extract_causal_probe.py <site>/src/data

Nothing is fitted here that the repository does not already define: the hypothesis-only
classifier is P(valid | exact hypothesis string) over the official train split, as in
scripts/14_benchmark_baselines.py (c2c_official). Its accuracy and AUROC on the official
test split are recomputed and must equal the stored values in results/benchmark_baselines.json.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

from causal_probe import data, stats

out_dir = Path(sys.argv[1])
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
stored = json.loads(Path("results/benchmark_baselines.json").read_text())
stored_test = stored["corr2cause_official_splits"]["test"]["hypothesis_only"]

# ---- hypothesis-only classifier, recomputed exactly as in scripts/14_benchmark_baselines.py
train = data.load_c2c("train")
test = data.load_c2c("test")
ytr = np.array([i["label"] for i in train])
keys = np.array([i["query"] for i in train])
hyp_prior = {k: float(ytr[keys == k].mean()) for k in np.unique(keys)}
base = float(ytr.mean())
y = np.array([i["label"] for i in test])
hp = np.array([hyp_prior.get(i["query"], base) for i in test])
p = np.clip(hp, 1e-4, 1 - 1e-4)
score = np.log(p / (1 - p))
pred = (score > 0.0).astype(int)
accuracy = float(stats.accuracy(y, pred))
auroc = float(stats.auroc(y, score))
assert accuracy == stored_test["accuracy"]["est"], (accuracy, stored_test["accuracy"]["est"])
assert abs(auroc - stored_test["auroc"]["est"]) < 1e-12, (auroc, stored_test["auroc"]["est"])
assert len(test) == stored_test["n"] == 1162

# ---- a fixed, unselected sample of test items: every 41st item of the official test split
STRIDE = 41
sample = []
for idx in range(0, len(test), STRIDE):
    item = test[idx]
    sample.append({
        "index": idx,
        "premise": item["context"],
        "hypothesis": item["query"],
        "label": int(item["label"]),
        "pTrain": round(float(hp[idx]), 4),
        "prediction": int(pred[idx]),
    })
sample_correct = sum(s["label"] == s["prediction"] for s in sample)

explorer = {
    "source": {
        "repository": "skape007-ult/causal-probe",
        "commit": commit,
        "dataset": stored["data"]["corr2cause"],
        "stored": "results/benchmark_baselines.json: corr2cause_official_splits.test.hypothesis_only",
    },
    "test": {
        "n": int(len(test)),
        "premises": stored_test["n_clusters"],
        "accuracy": accuracy,
        "correct": int((pred == y).sum()),
        "auroc": stored_test["auroc"],
        "fracValid": float(y.mean()),
        "hypothesisStrings": len(hyp_prior),
    },
    "sample": {"stride": STRIDE, "n": len(sample), "correct": sample_correct, "items": sample},
}
(out_dir / "probe-explorer.json").write_text(json.dumps(explorer, indent=1) + "\n")

# ---- probe vs strongest text-only baseline: report/tables/audited_verdict.md, verbatim
rows = []
num = re.compile(r"(-?\+?\d\.\d+) \[(-?\+?\d\.\d+), (-?\+?\d\.\d+)\]")
for line in Path("report/tables/audited_verdict.md").read_text().splitlines():
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    if len(cells) != 11 or cells[0] in ("Model", "---"):
        continue
    probe, baseline, gap = (num.match(cells[i]) for i in (2, 4, 5))
    rows.append({
        "model": cells[0],
        "dataset": cells[1].replace(" †", ""),
        "footnote": "†" in cells[1],
        "probe": [float(v) for v in probe.groups()],
        "baselineName": cells[3],
        "baseline": [float(v) for v in baseline.groups()],
        "gap": [float(v) for v in gap.groups()],
        "auditedCriterionMet": cells[8],
    })
assert len(rows) == 14
eight = [r for r in rows if r["dataset"] in ("Corr2Cause pool", "CLadder")]
assert len(eight) == 8 and all(r["probe"][0] < r["baseline"][0] for r in rows)
(out_dir / "probe-verdict.json").write_text(json.dumps({
    "source": {"repository": "skape007-ult/causal-probe", "commit": commit, "file": "report/tables/audited_verdict.md"},
    "rows": rows,
}, indent=1) + "\n")

# ---- steering: rank of each gold direction among itself and its 20 matched controls
mult = json.loads(Path("results/steering_controls_multiplicity.json").read_text())
arms = [{
    "model": a["model"], "pool": a["tag"], "token": a["token"], "layer": a["layer"], "direction": a["direction"],
    "rank": a["abs_rank_1_is_largest"], "slope": round(a["slope_per_s"], 4), "z": round(a["z_vs_controls"], 3),
    "controls": a["n_controls"], "siteResponds": a["site_responds_positive_control_beyond_all_controls"],
} for a in mult["arms"]]
summary = mult["summary"]["all"]
assert len(arms) == summary["n_comparisons"] == 32
assert sum(a["rank"] == 1 for a in arms) == summary["n_rank_1_in_absolute_slope"] == 4
assert all(a["controls"] == 20 for a in arms)
(out_dir / "probe-steering.json").write_text(json.dumps({
    "source": {"repository": "skape007-ult/causal-probe", "commit": commit, "file": "results/steering_controls_multiplicity.json"},
    "summary": {k: summary[k] for k in ("n_comparisons", "n_rank_1_in_absolute_slope", "expected_rank_1_by_chance",
                                        "p_at_least_this_many_rank_1", "bonferroni_p_for_one_rank_1_arm")},
    "arms": arms,
}, indent=1) + "\n")

print(f"steering: {len(arms)} comparisons, {sum(a['rank'] == 1 for a in arms)} at rank 1")
print(f"hypothesis-only: accuracy {accuracy:.4f} ({int((pred == y).sum())}/{len(test)}), AUROC {auroc:.4f}; sample {sample_correct}/{len(sample)}")
print(f"verdict rows: {len(rows)} ({len(eight)} in the eight model x benchmark cells)")
