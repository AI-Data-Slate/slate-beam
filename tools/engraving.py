#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "scipy>=1.14", "pillow>=11"]
# ///
"""Turn a line engraving into strokes for the portrait part. It needs the picture and a small face file.

  uv run tools/engraving.py picture.png tools/faces/fourier.json --out my-face.bin
  uv run tools/engraving.py picture.png tools/faces/fourier.json --check assets/showpieces/fourier.bin

Direction comes from the engraver's own lines (fine gradients); brightness comes from the shading they add up to
(the same picture blurred past the line spacing). Along the outline the brightness flips to follow ink, so loose
hair and dark cloth get a lit edge against black glass instead of a glowing halo of paper.

The face file, in pixels of the picture:
  box       [left, top, right, bottom], the part of the picture to use
  outline   points around the whole figure
  face      points around the skin
  details   ovals to keep sharp: {"at": [x, y], "size": [half width, half height]}. Both eyes and the mouth
  iris      {"at": [x, y], "radius": r}, left dark so the drawn eye shows
  keys      the strokes that carry the likeness, in drawing order: {"strength": 0.6, "points": [[x, y], ...]} or
            {"strength": 0.5, "arc": [x, y, radius, from degree, to degree]}. "group" can be "fine", "hair" or "bold"
  fade      [from, to], heights between which the figure fades out. Optional, with:
  shoulders height where the sides start to fade and unlit parts count as cloth
  cloth     height below which everything counts as cloth
  scale, spacing   working enlargement (3) and gap between strokes in pixels (2.45). Optional
  credit    who made the picture, kept inside the file. Optional
  sha256    of the picture the points were placed on. Optional; a different picture gives a warning
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.interpolate import PchipInterpolator

import beamfile

smooth = ndi.gaussian_filter


def poly_mask(shape, pts, box, scale):
    im = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon([((x - box[0]) * scale, (y - box[1]) * scale) for x, y in pts], fill=255)
    return smooth(np.asarray(im, float) / 255, 1.6 * scale) > 0.5


def streamlines(theta, dens, mask, rng, spacing, min_len, max_len, step=0.75):
    """Evenly spaced strokes along the direction field; denser areas get closer strokes."""
    h, w = theta.shape
    cell = 2.0
    occ = {}

    def near(x, y, r):
        i, j = int(x / cell), int(y / cell)
        k = int(r / cell) + 1
        for a in range(i - k, i + k + 1):
            for b in range(j - k, j + k + 1):
                for q in occ.get((a, b), ()):
                    if (q[0] - x) ** 2 + (q[1] - y) ** 2 < r * r:
                        return True
        return False

    def walk(x, y, sgn):
        pts, px, py = [], None, None
        for _ in range(int(max_len / step)):
            xi, yi = int(x), int(y)
            if not (1 <= xi < w - 1 and 1 <= yi < h - 1) or not mask[yi, xi]:
                break
            if pts and near(x, y, 0.55 * spacing(dens[yi, xi])):
                break
            pts.append((x, y))
            c, s = np.cos(theta[yi, xi]), np.sin(theta[yi, xi])
            if px is None:
                c, s = c * sgn, s * sgn
            elif c * px + s * py < 0:
                c, s = -c, -s
            px, py = c, s
            x, y = x + c * step, y + s * step
        return pts

    lines = []
    ys, xs = np.nonzero(mask)
    order = rng.permutation(len(xs))
    order = order[np.argsort(-dens[ys[order], xs[order]], kind="stable")]
    for k in order:
        x, y = xs[k] + rng.random(), ys[k] + rng.random()
        yi, xi = min(int(y), h - 1), min(int(x), w - 1)
        if dens[yi, xi] < 0.03 or near(x, y, spacing(dens[yi, xi])):
            continue
        line = walk(x, y, -1)[::-1][:-1] + walk(x, y, 1)
        if len(line) * step < min_len:
            continue
        for q in line:
            occ.setdefault((int(q[0] / cell), int(q[1] / cell)), []).append(q)
        lines.append(np.array(line))
    return lines


def points_of(key):
    if "arc" in key:
        cx, cy, r, a0, a1 = key["arc"]
        return [(cx + r * np.cos(np.radians(a)), cy + r * np.sin(np.radians(a))) for a in np.linspace(a0, a1, 14)]
    return key["points"]


def engraving(picture, spec):
    box, scale, spacing = spec["box"], spec.get("scale", 3), spec.get("spacing", 2.45)
    im = Image.open(picture).convert("L").crop(box)
    im = im.resize((im.width * scale, im.height * scale), Image.LANCZOS)
    lum = np.asarray(im, float) / 255
    h, w = lum.shape
    body, skin = poly_mask(lum.shape, spec["outline"], box, scale), poly_mask(lum.shape, spec["face"], box, scale)
    paper = np.median(lum[~body])

    def tensor(a, weights):
        gx, gy = ndi.sobel(a, 1), ndi.sobel(a, 0)
        xx = yy = xy = 0
        for r, wt in weights:
            xx, yy, xy = xx + wt * smooth(gx * gx, r * scale), yy + wt * smooth(gy * gy, r * scale), xy + wt * smooth(gx * gy, r * scale)
        c, q = xx - yy, 2 * xy
        n = np.hypot(c, q).clip(1e-12)
        return c / n, q / n

    # skin is cross-hatched, so its line directions disagree; there the strokes follow the modelling of the face
    c0, q0 = tensor(smooth(lum, 0.7 * scale), ((2.2, 1.0), (5.0, 0.25), (11.0, 0.04)))
    c1, q1 = tensor(smooth(lum, 2.6 * scale), ((3.0, 1.0), (8.0, 0.5), (18.0, 0.25)))
    m = smooth(ndi.binary_erosion(skin, iterations=int(3 * scale)).astype(float), 3 * scale)
    theta = 0.5 * np.arctan2(q0 * (1 - m) + q1 * m, c0 * (1 - m) + c1 * m) + np.pi / 2

    shade = smooth(lum, 1.7 * scale)
    fine = np.zeros_like(lum)
    y_, x_ = np.mgrid[0:h, 0:w] / scale
    for d in spec.get("details", []):  # the eyes are drawn, not hatched: keep them sharp
        (cx, cy), (rx, ry) = d["at"], d["size"]
        fine = np.maximum(fine, np.clip(1.6 - 1.1 * np.hypot((x_ + box[0] - cx) / rx, (y_ + box[1] - cy) / ry), 0, 1))
    shade = shade * (1 - fine) + smooth(lum, 0.8 * scale) * fine
    lo, hi = np.percentile(shade[body], [2, 97])
    light = np.clip((shade - lo) / (hi - lo), 0, 1)
    local = shade - smooth(lum, 9 * scale)
    tone = np.clip(light ** 1.25 * 0.92 + 2.6 * np.clip(local, 0, 1) - 2.4 * np.clip(-local, 0, 1), 0, 1.25)
    d = ndi.distance_transform_edt(body) / scale
    rim = np.clip(1 - d / 13, 0, 1) * ~skin
    ink = np.clip((paper - smooth(lum, 0.9 * scale)) / paper * 2.0, 0, 1)
    tone = tone * (1 - rim) + rim * 0.62 * ink
    tone[skin] = np.clip(tone[skin], 0, 1.05)
    yy = np.arange(h)[:, None] / scale + box[1]
    xx = np.arange(w)[None] / scale + box[0]
    for i in spec.get("iris", []):
        tone = tone * np.clip((np.hypot(xx - i["at"][0], yy - i["at"][1]) - i["radius"]) / 1.2, 0, 1)
    if "fade" in spec:
        a, b = spec["fade"]
        low = spec.get("shoulders", a)
        cloth = (yy > spec.get("cloth", b)) | ((yy > low) & ~skin)
        vig = np.clip((b - yy) / (b - a), 0, 1) ** 1.3 * np.clip((xx - box[0]) / 45, 0, 1) * np.clip((box[2] - xx) / 30, 0, 1)
        tone = tone * np.where(cloth, 0.72, 1.0) * np.where(yy > low, vig, 1.0)

    def dome(mask, k):
        e = ndi.distance_transform_edt(mask)
        return smooth(np.sqrt(np.clip(1 - (1 - np.clip(e / (k * e.max()), 0, 1)) ** 2, 0, 1)), 5 * scale)

    relief = 0.62 * dome(body, 0.8) + 0.42 * dome(skin, 0.85) + 0.35 * (smooth(lum, 3 * scale) - smooth(lum, 16 * scale))
    dens = np.clip(0.30 + 0.9 * tone, 0, 1) * body * (tone > 0.02)
    lines = streamlines(theta, dens, body & (tone > 0.02), np.random.default_rng(7), lambda q: scale * spacing * (1.30 - 0.45 * min(q, 1)), 6 * scale, 90 * scale)

    def vertex(x, y, z, k):
        return [round(float((x - w / 2) / h), 4), round(float((h / 2 - y) / h), 4), round(float(z), 4), round(float(k), 3)]

    strokes = []
    for ln in lines:
        ln = np.stack([ndi.gaussian_filter1d(ln[:, k], 2.5, mode="nearest") for k in (0, 1)], 1)[::5]
        if len(ln) < 2:
            continue
        xi, yi = ln[:, 0].astype(int).clip(0, w - 1), ln[:, 1].astype(int).clip(0, h - 1)
        strokes.append([vertex(*v) for v in zip(ln[:, 0], ln[:, 1], relief[yi, xi], tone[yi, xi])])
    keys = []
    for key in spec["keys"]:
        e, q = key["strength"], (np.array(points_of(key), float) - box[:2]) * scale
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        u = np.linspace(0, d[-1], max(5, int(d[-1] / (0.8 * scale))))
        c = np.stack([PchipInterpolator(d, q[:, k])(u) for k in (0, 1)], 1)
        f = 0.35 + 0.65 * np.minimum(1, np.minimum(u, d[-1] - u) / (3 * scale)) if e < 1 else np.ones(len(u))  # taper like a pen
        z = relief[c[:, 1].astype(int), c[:, 0].astype(int)]
        keys.append((key.get("group", "fine"), [vertex(x, y, float(v) + 0.01, e * k) for x, y, v, k in zip(c[:, 0], c[:, 1], z, f)]))
    return strokes, keys


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("picture", type=Path)
    ap.add_argument("face", type=Path, help="the face file (JSON)")
    ap.add_argument("--out", type=Path, help="portrait file to write; name it in a scene as \"portrait\": \"my-face.bin\"")
    ap.add_argument("--check", type=Path, help="compare with this portrait file and write nothing")
    a = ap.parse_args()
    if not (a.out or a.check):
        ap.error("say where to write with --out, or what to compare with --check")
    spec = json.loads(a.face.read_text())
    if spec.get("sha256", "") not in ("", hashlib.sha256(a.picture.read_bytes()).hexdigest()):
        print("warning: this is not the picture the points were placed on, so the strokes will differ")
    strokes, keys = engraving(a.picture, spec)
    print(f"{len(strokes)} strokes with {sum(map(len, strokes))} points, {len(keys)} key strokes")
    if a.out:
        print(f"wrote {a.out} ({beamfile.portrait(a.out, strokes, keys, spec.get('credit', '')) / 1000:.1f} kB)")
    if a.check:
        meta, old = beamfile.read(a.check)
        lines = [*strokes, *(pts for _, pts in keys)]
        if meta["strokes"] != len(strokes) or old["lengths"].tolist() != [len(ln) for ln in lines]:
            raise SystemExit("DIFFERENT: not the same strokes")
        new = np.rint(np.array([p for ln in lines for p in ln]) * [1e4, 1e4, 1e4, 1e3]).ravel()
        off = np.abs(new - old["points"]).max()
        print("same strokes; largest difference", off, "in the last stored digit")
        raise SystemExit(0 if off <= 1 else 1)
