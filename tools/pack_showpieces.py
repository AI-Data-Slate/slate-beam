#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2"]
# ///
"""Turn the measured results behind the showpieces into the small files in assets/showpieces/.

  uv run tools/pack_showpieces.py --data results/ --out assets/showpieces

The results folder holds what the measuring scripts wrote:
  valley.json        loss of the toy model at each saved checkpoint, nudged sideways by 97 amounts
  weights_f16.npy    one row of weights per checkpoint, with names, shapes and steps in weights.json
  activations.json   the finished model's real activity for "17 + 42 ="
  curves.json        PARI's values for four elliptic curves
  torus.json         contour lines of x on the torus of 37.a1
  portrait.json      strokes and key strokes for each face

Nothing here is lossy except the weights: each matrix is scaled so its 99.7th percentile is 127, then rounded to
one byte. Everything else is stored as the exact decimals (whole numbers over 10^n) or exact 32-bit floats it had.
"""
import argparse
import json
from pathlib import Path

import numpy as np

import beamfile

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--data", type=Path, required=True, help="folder with the results listed above")
ap.add_argument("--out", type=Path, required=True)
ap.add_argument("--checkpoint", type=int, default=-1, help="which saved checkpoint the transformer shows (default: the last)")
a = ap.parse_args()
a.out.mkdir(parents=True, exist_ok=True)
get = lambda name: json.loads((a.data / name).read_text())
size = {}


def whole(values, per):
    """Decimals as whole numbers. Dividing by `per` gives back exactly the same number."""
    v = np.asarray(values, float)
    n = np.rint(v * per)
    assert (n / per == v).all(), "more decimals than expected"
    return n


# ---- gradient descent
v = get("valley.json")
loss = np.array([v["val"], v["train"]])
assert (loss.astype(np.float32).astype(float) == loss).all()
size["descent"] = beamfile.write(a.out / "descent.bin", {
    "kind": "valley", "steps": v["steps"], "nudge": v["a"], "seen": v["train_acc"], "unseen": v["val_acc"], "answer": v["pred"], "method": v["method"],
}, {"loss": ("f4", loss.ravel())})

# ---- transformer
info, w = get("weights.json"), np.load(a.data / "weights_f16.npy", mmap_mode="r")
row, q, params, at = np.asarray(w[a.checkpoint], np.float32), [], {}, 0
for name, shape in info["params"]:
    n = int(np.prod(shape))
    x = row[at:at + n]
    q.append(np.clip(np.round(x / np.percentile(np.abs(x), 99.7) * 127), -127, 127).astype(np.int8))
    params[name] = [at, *shape]
    at += n
act = get("activations.json")["final"]
size["transformer"] = beamfile.write(a.out / "transformer.bin", {
    "kind": "weights", "step": info["steps"][a.checkpoint], "count": at, "params": params,
    "residual": np.round(np.linalg.norm(np.array(act["resid"]), axis=-1), 3).tolist(),
    "attention": act["attn"], "neurons": [layer[3] for layer in act["mlp"]], "answer": act["lens_last"][4],
}, {"weights": ("i1", np.concatenate(q))})

# ---- elliptic curves: the flat curve, its torus, and the four L-functions
c, t = get("curves.json"), get("torus.json")
e = c["37.a1"]
size["curve"] = beamfile.write(a.out / "curve.bin", {
    "kind": "curve", "label": "37.a1", "period": e["periods"][0][0], "multiples": [[m["x"], m["y"], m["z"][0]] for m in e["multiples"]],
}, {
    "contours": ("u2", whole([p for ln in t["lines"] for p in ln["p"]], 1e4).ravel()),
    "lengths": ("u2", [len(ln["p"]) for ln in t["lines"]]),
    "real": ("i1", [ln["k"] == "re" for ln in t["lines"]]),
})
four = ["32.a3", "37.a1", "389.a1", "5077.a1"]
assert [c[k]["analytic_rank"] for k in four] == [0, 1, 2, 3]
disc = c[four[0]]["disc"]
size["rank"] = beamfile.write(a.out / "rank.bin", {
    "kind": "rank", "labels": four, "rings": disc["nr"], "around": disc["na"], "order": [c[k]["disc"]["order_fit"] for k in four], "heights": [c[k].get("height_matrix", []) for k in four],
}, {"size": ("i4", whole([c[k]["disc"]["abs"] for k in four], 1e6).ravel())})

# ---- the running products Birch and Swinnerton-Dyer watched: points on the curve mod p, over p, multiplied over good primes
prod = [c[k]["product"] for k in four]
size["climb"] = beamfile.write(a.out / "climb.bin", {"kind": "climb", "labels": four, "count": [len(v) for v in prod]}, {
    "primes": ("i4", [p for v in prod for p, _ in v]),
    "product": ("f4", [x for v in prod for _, x in v]),
})

# ---- portraits
faces = get("portrait.json")
for name, key, credit in (("legendre", "legendre", "after Julien-Leopold Boilly, 1820"), ("fourier", "fourier_engraving", "engraving after Julien-Leopold Boilly")):
    size[name] = beamfile.portrait(a.out / f"{name}.bin", faces[key]["strokes"], faces[key]["keys"], credit)

for k, n in size.items():
    print(f"{k:12} {n / 1000:8.1f} kB")
print(f"{'total':12} {sum(size.values()) / 1000:8.1f} kB")
