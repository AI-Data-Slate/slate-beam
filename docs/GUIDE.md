# Guide

A scene is a JSON file with one part in it. `beam new <part>` writes one that already works, so start there and edit.

## Settings every scene has

| Setting | Meaning |
|---|---|
| `title` | The point of the picture, in capitals, short enough for one line |
| `sub` | One plain sentence under it |
| `source` | Where the numbers come from. Needed for anything measured |
| `illustrative` | `true` if the numbers are made up. The picture then says so |
| `seconds` | Length. Leave it out and the part picks a sensible one |
| `voice`, `beats` | Timing to a voice track, below |
| `notes` | For you. Never shown |

## Timing to the voice

Every part has named steps: each bar, each stop in a flow. `beats` says when a step happens, in seconds or by the words being spoken:

```json
{
  "voice": "scene_01.timings.json",
  "voice_start": 12.4,
  "beats": {
    "Sonnet 5.5": 1.5,
    "Sonnet 5.6": { "says": "twice the bill" }
  }
}
```

The voice file is a list of lines with `text`, `start_s` and `end_s`. `voice_start` is where this scene begins in that track. Steps you leave out keep their usual spacing. If a phrase is said twice, add `"line": 3`. A name that occurs twice, such as `agent` in a flow, is `agent`, then `agent#2`.

Timings are per line, so the moment inside a line is an estimate from the length of the text. Use seconds when it has to be exact.

## Several pictures in one clip

```json
{ "shots": [ { "title": "...", "bars": [] }, { "title": "...", "flow": "a > b" } ] }
```

Each shot is a full scene and they play in order. A `voice` beside `shots` covers all of them.

## Formats

| `--for` | Size | Notes |
|---|---|---|
| `episode` | 1920x1080, 30 fps | `--scale 2` gives 4K |
| `short` | 1080x1920, 30 fps | Words move to the top, clear of the app's buttons |
| `glass` | 1280x960, 30 fps | For a screen inside a set. No title or source: put the source elsewhere in the shot |
| `still` | 3840x2160 | `--at 6.5` picks the moment |
| `web` | One HTML file | Plays live, no network needed |

## Parts

### bars

Compare two to eight amounts. Values start at zero and cannot be negative.

`"bars": [["Before", 41.5], ["After", 78.2, "hot"]]`. `"hot"` makes one amber. Options: `prefix`, `suffix`, `decimals` (1), `gap_after` (`[2]` leaves a space after the second bar), `orbit` (camera swing in degrees, 26).

### flow

Boxes and arrows with a pulse that follows the path. Up to nine boxes.

`"flow": "you > agent > model > agent > answer"`. Options: `boxes` places them yourself as `[column, row]`, `hot` lists amber boxes, `orbit`.

### equation

A formula worked through with real numbers. The formula is written once. Then each row puts its numbers under the symbols and writes the result. Up to six rows and eight symbols.

```json
{
  "equation": "w_new_ = w − rate · g",
  "where": { "w": "the weight", "rate": "step size", "g": "the slope" },
  "rows": [
    { "w": "0.80", "rate": 0.25, "g": "1.60", "result": "0.40" },
    { "w": "0.40", "rate": 0.25, "g": "0.80", "result": "0.20" }
  ],
  "compute": "w - rate * g",
  "summary": "each step moves downhill"
}
```

| Setting | Meaning |
|---|---|
| `equation` | The formula as people read it. `x^2^` raises, `x_1_` lowers, fractions use `/` |
| `rows` | One line of numbers per step: every symbol, and `result` |
| `compute` | The same formula for the calculator. A row with a wrong `result` is refused. Leave it out and nothing is checked |
| `where` | What each symbol means, in a few words |
| `summary` | One closing sentence, shown in a box |

`compute` knows numbers, your symbols, `+ - * / ^`, brackets, `sqrt`, `exp` and `log` (the natural one). It takes the numbers in the row as exact, and the result must match to the last digit shown.

A column shows all its numbers to the same number of places. JSON drops a last zero, so write `"0.60"` in quotes to keep it. The result goes on the side of the `=` that has no numbers. Two symbols side by side, as in `mc^2^`, get a dot between their numbers.

A few signs are not in the lettering, such as `∇` and `ψ`. The check names them and says what to write instead.

Steps: `formula`, `row 1`, `row 2` and so on, `summary`.

### quote

A short quotation on a card, up to 240 characters.

`"quote": "the exact words", "by": "who", "where": "title, date", "stress": "exact"`. You need `by` or `where`. `stress` makes some of the words amber; copy them exactly. The quotation marks are drawn for you. Copy the words from the source itself, not from memory.

Steps: `quote`, `by`.

### terminal

Commands typed out letter by letter, and what came back. Up to twelve lines.

`"terminal": ["$ beam check agent.json", "agent.json (episode): ok"], "hot": [2]`. A line that starts with `$` is typed. Other lines appear at once. `hot` lists the amber lines, counted from 1. Long lines wrap: 33 characters fit on one row of a Short, and 16 rows is the most. Show what the command really printed.

Steps: `line 1`, `line 2` and so on.

### svg

A line drawing you already have, redrawn by the beam.

`"svg": "diagram.svg", "hot": ["cache"], "depth": 0.3`. The path is relative to the scene file. You can also paste the markup itself, starting with `<svg`. `hot` lists ids or classes to make amber. `depth` is how thick the drawing looks, from 0 (flat) to 1.

- Every line is drawn in one weight and one green. Fills are left out, and a filled shape with no line gives its outline. That includes a background rectangle, so delete it if you do not want a frame.
- Text is redrawn in the beam lettering at the same place and size. If it comes out too small to read, the check says so. Make it bigger in the drawing.
- Images, masks, clipping, filters, arrow markers, gradient fills, animation and embedded web pages cannot become lines. You get a list of what was found. Change the drawing, or name them in `"ignore": ["image"]` to go on without them. The picture then says what was left out.
- Draw arrowheads as plain lines. Style rules can use a tag, a `.class` or an `#id`.
- Nothing is loaded from outside the file. The most is 2 MB, 5000 elements and 40,000 points.

Steps: `drawing`.
