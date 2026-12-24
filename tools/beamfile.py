"""One small binary container for picture data. src/engine/pack.js reads it.

uint32 header size, a JSON header {"meta": ..., "arrays": {name: [type, byte offset, count]}}, then the raw arrays.
Everything is little-endian and every part starts on a multiple of four bytes.
"""
import json
from pathlib import Path

import numpy as np

TYPES = {"i1": np.int8, "i2": np.int16, "u2": np.uint16, "f4": np.float32, "i4": np.int32}


def write(path, meta, arrays):
    head, body, at = {}, b"", 0
    for name, (kind, values) in arrays.items():
        a = np.asarray(values)
        info = None if kind == "f4" else np.iinfo(TYPES[kind])
        if info and a.size and (a.min() < info.min or a.max() > info.max):
            raise SystemExit(f"{name}: values do not fit in {kind}")
        raw = a.astype(np.dtype(TYPES[kind]).newbyteorder("<")).tobytes()
        head[name] = [kind, at, a.size]
        raw += b"\0" * (-len(raw) % 4)
        body += raw
        at += len(raw)
    top = json.dumps({"meta": meta, "arrays": head}, separators=(",", ":"), ensure_ascii=False).encode()
    top += b" " * (-len(top) % 4)
    Path(path).write_bytes(len(top).to_bytes(4, "little") + top + body)
    return 4 + len(top) + len(body)


def read(path):
    raw = Path(path).read_bytes()
    n = int.from_bytes(raw[:4], "little")
    head = json.loads(raw[4:4 + n])
    return head["meta"], {k: np.frombuffer(raw, np.dtype(TYPES[t]).newbyteorder("<"), c, 4 + n + at) for k, (t, at, c) in head["arrays"].items()}


def portrait(path, strokes, keys, credit=""):
    """strokes: [[x, y, relief, brightness], ...] per line. keys: (group, points) pairs, drawn in order."""
    groups = ["fine", "hair", "bold"]
    lines = [*strokes, *(pts for _, pts in keys)]
    v = np.array([p for ln in lines for p in ln], float)
    ints = np.rint(v * [1e4, 1e4, 1e4, 1e3])
    if np.abs(ints / [1e4, 1e4, 1e4, 1e3] - v).max() > 5.1e-4:
        raise SystemExit("portrait: positions need four decimals and brightness three")
    return write(path, {"kind": "portrait", "strokes": len(strokes), "credit": credit}, {
        "points": ("i2", ints.ravel()),
        "lengths": ("i2", [len(ln) for ln in lines]),
        "groups": ("i1", [groups.index(g if g in groups else "bold") for g, _ in keys]),
    })
