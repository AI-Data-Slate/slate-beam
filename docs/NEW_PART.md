# Adding a part

A part is one file in `src/parts/`, plus one line in `src/parts/index.js`. Copy `bars.js` as a starting point.

```js
export default {
  about: 'One line for "beam parts"',
  measured: true,            // true if it shows data: the scene must then name a source
  seconds: 9,                // usual length
  options: ['decimals'],     // settings it accepts besides its own key and the common ones
  starter: { ... },          // a complete scene that "beam new" writes; must pass the check in every format
  validate(q, err) {},       // err('path', 'what is wrong and what to do'); report everything, do not throw
  steps(q) {},               // [{ name, at, for }] what appears, when, and how long it takes. Beats move these
  draw(t, B, q, P, data) {}, // draw the moment t (seconds). q.at[i] is when step i starts, after beats
  load(q, io) {},            // optional: io.read(path) or io.asset(path) returns bytes; return { key: data }
  words(q) {},               // optional: { place: 'top' or 'centre', from, over } moves the title and when it is written
};
```

`load` runs on the computer, never in the browser. Its result arrives in `draw` as `data`, and must survive JSON. For anything large, write a file with `tools/beamfile.py`, return it as base64, and open it with `B.once(name, data.key, unpack)`: it is decoded the first time and kept. `B.once` is also the place to build solids and GPU buffers. Give each scene's data its own key, because shots share one `data`.

A step can say `stretch: true`. If only a later step is pinned, it then moves in proportion instead of keeping its distance. For one continuous move, such as a flight, `warp(t, usual, q.at)` in `src/engine/math.js` turns beats into a smooth change of speed.

## Drawing

Space is x right, y away from you, z up. `B.cam` starts empty, so call `frame(...)` first.

| Call | Draws |
|---|---|
| `B.seg(ax,ay,az, bx,by,bz, e0,e1, width, ch)` | A line. `e` is brightness at each end; `ch` 1 is amber |
| `B.dot([x,y,z], e, width, ch)` | A point of light |
| `B.poly(points, e, width, ch)` | A path; `e` can be a function of position 0 to 1 |
| `B.text(str, {at, size, right, up, align, e, w, ch, show})` | Lettering. `show` 0 to 1 writes it on. `^2^` raises, `_2_` lowers. `leaves: true` lets a flying camera pass it, once it could be read for a second |
| `B.overlay()` | Switches to flat page units: 1080 tall, y down |
| `B.flush({hide, bias, ghost})` | Sends strokes. Call before changing camera and at the end |
| `B.mesh`, `B.occlude`, `B.fill` | A solid that hides strokes behind it and catches rim light |

`frame(B, P, {...})` in `src/layout.js` aims the camera. Give it `bounds`, the box your part fills, and it backs off to fit narrow formats. `P.tall` is true for Shorts, `P.min` is the smallest readable size, `P.body` is the free area. Titles and sources are drawn for you; `wordsEnd(B, P, q)` is where they stop in a Short.

For a flat chart use `board(B, P, k)` instead, with `k` the position in the move, 0 to 1. It aims a gentle camera and gives you a sheet `W` by `H` in page units, x right and z up, on which `P.min` is always readable. Draw with its `line`, `dot` and `text`. `axes(...)` adds a grid with round ticks, and `spread(...)` moves labels apart. Keep data and grid both at y = 0, so the camera cannot shift one against the other.

For words and flat drawings use `sheet(B, P, t, seconds, { w, h })`, also in `src/layout.js`. It stands a block of `w` by `h` page units upright in space, with a slow camera, and gives you `text`, `plain`, `line` and `card` to draw on it. Lay out letters at `sheetMin(P)` or larger. `quote.js` is a short example.

Brightness guide: faint grid 0.1, quiet line 0.3, normal line 0.8, words 1.1, highlight 1.6, the hot moving point 8 to 16. Width 0.7 is a hairline, 1.4 is bold.

## Rules

- Draw from `t` alone. Keep nothing between frames, so any frame can be drawn by itself.
- Never count a number up. Write the final value when its mark arrives.
- One amber accent per picture.
- If something is missing or summarised, say so on screen.

Run `bun test`. It checks your starter in every format and plants faults to prove the checker works. The golden strokes in `test/golden.json` and `test/golden_showpieces.json` hold pictures that a person has looked at and approved; record new ones only after that.
