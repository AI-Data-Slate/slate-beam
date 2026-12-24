# /// script
# requires-python = ">=3.11"
# dependencies = ["Hershey-Fonts==2.1.0"]
# ///
"""Put Greek letters into assets/fonts.json, from the Hershey "greeks" face.

    uv run tools/greek.py            rewrite them
    uv run tools/greek.py --check    only confirm the file matches

That face holds the alphabet in Greek order: A to X are alpha to omega (so C is gamma and G is eta, not G and H).
Its y axis points down with the baseline at 9 and capitals 21 units tall.
"""
import json
import sys
from pathlib import Path

from HersheyFonts import HersheyFonts

FILE = Path(__file__).resolve().parent.parent / "assets/fonts.json"
UPPER, LOWER = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ", "αβγδεζηθικλμνξοπρστυφχψω"
BASE, K, SIDE = 9, 0.7 / 21, 0.08  # capitals 0.7 em tall, like Relief


def greek():
    face, out = HersheyFonts(), {}
    face.load_default_font("greeks")
    for first, letters in (("A", UPPER), ("a", LOWER)):
        for i, letter in enumerate(letters):
            strokes = [list(s) for s in face.strokes_for_text(chr(ord(first) + i))]
            xs = [x for s in strokes for x, _ in s]
            assert strokes, letter
            out[letter] = {"p": [[[round((x - min(xs)) * K + SIDE, 4), round((BASE - y) * K, 4)] for x, y in s] for s in strokes],
                           "w": round((max(xs) - min(xs)) * K + 2 * SIDE, 4)}
    return out


if __name__ == "__main__":
    font = json.loads(FILE.read_text())
    relief = {"π"}  # Relief also has δ and ω, but draws them like Δ and Ω
    new = {**font, **{k: v for k, v in greek().items() if k not in relief}}
    text = json.dumps(new, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n"
    if "--check" in sys.argv:
        sys.exit(0 if text == FILE.read_text() else "assets/fonts.json does not match tools/greek.py")
    FILE.write_text(text)
    print("Hershey letters:", "".join(k for k in greek() if k not in relief))
