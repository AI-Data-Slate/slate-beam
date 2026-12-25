# Guide

A scene is a JSON file with one part in it. `beam new <part>` writes one that already works, so start there and edit.

## Settings every scene has

| Setting | Meaning |
|---|---|
| `title` | The point of the picture, in capitals, short enough for one line |
| `sub` | One plain sentence under it |
| `source` | Where the numbers come from. Needed for anything measured |
| `illustrative` | `true` if the numbers are made up. The picture then says so |
| `seconds` | Length, 1 to 180. Leave it out and the part picks a sensible one; `beam check` tells you which |
| `voice`, `beats` | Timing to a voice track, below |
| `short` | Other words for a Short: `{"sub": "..."}` or a `title`. For when "left" becomes "above" |
| `notes` | For you. Never shown, and left out of exported pages |

In any text, `^2^` raises and `_1_` lowers what is between the marks. A single `_` or `^`, as in `read_file`, is refused; write a space.

A scene can read any file you can, so look through scene files from strangers before you use them.

## Checking

`beam check my-scene.json --for episode,short` looks for mistakes and layout problems without drawing. For one file it also prints the length and when each step starts and finishes:

```
  9.0 s long. Steps: Before 0.8-2.2, After 1.3-2.7
```

It checks what can be measured: size, overlap, edges, timing. It does not know whether the title is true or the picture is clear, so look at it as well.

## Timing to the voice

Every part has named steps: each bar, each stop in a flow. `beats` says when a step **starts**, in seconds from the start of the scene or by the words being spoken. A step takes time to finish, so if the end is what matters, as when two lines meet, start it earlier. `beam check` prints both times.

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

The voice file sits beside the scene, or give a path from there. It is a list of lines, with times in seconds:

```json
[
  { "text": "The new model costs more.", "start_s": 12.8, "end_s": 14.6 },
  { "text": "In fact it is twice the bill.", "start_s": 15.0, "end_s": 17.2 }
]
```

`voice_start` is where this scene begins in that track. A phrase must be inside one line. If it is said twice, add `"line": 3`, counting from 1.

Steps you leave out move with the ones you set. Those after the last one you set keep their usual spacing. Those between two are spread between them. Those before the first are squeezed if there is no room. A name that occurs twice, such as `agent` in a flow, is `agent`, then `agent#2`.

Timings are per line, so the moment inside a line is an estimate from the length of the text. Use seconds when it has to be exact.

## Several pictures in one clip

```json
{ "shots": [ { "title": "...", "bars": [] }, { "title": "...", "flow": "a > b" } ] }
```

Each shot is a full scene and they play in order. A shot can also be the name of another scene file: `"shots": ["bill.json", "agent.json"]`.

Beats in seconds count from the start of their own shot. For one voice over the whole clip, put `voice` and `voice_start` beside `shots`. A shot that is a file with its own `voice` keeps using that.

## Formats

| `--for` | Size | Notes |
|---|---|---|
| `episode` | 1920x1080, 30 fps | `--scale 2` gives 4K |
| `short` | 1080x1920, 30 fps | Words move to the top, clear of the app's buttons |
| `glass` | 1280x960, 30 fps | For a screen inside a set. It does not fade, so the last frame can be held. No title or source: put the source elsewhere in the shot |
| `still` | 3840x2160 | `--at 6.5` picks the moment |
| `web` | One HTML file | Plays live, no network needed |

`--size 1180x640` changes any format to an exact size, for example to fill a panel inside a set. Run the check with the same `--size` first. The largest clip is 4096x2304.

`beam check my-scene.json --words` lists every word and number the scene puts on screen, for whoever checks the facts.

`beam check` also prints a `hurry` line for text that is still there when its picture goes but had no time to be read: about half a second plus a quarter second a word. It does not stop a render. Start that step earlier, let the picture stay longer, or use fewer words. This happens most when a step hangs on the last word of a spoken line.

`--no-words` leaves out all lettering and keeps the rest exactly where it was. Use it for thumbnail or poster art, where the headline is set by something else.

## Sound

Clips are silent unless you ask. `--sound` adds a quiet track made from the scene: a low hum, a pen that is heard while the beam draws, and a soft note as each step lands. `beam sound my-scene.json` saves only the track. Leave it off under a voice that already has a music bed.

## Gallery

`beam gallery examples/*.json --out gallery` builds a folder with every scene playing live, one at a time. Open `gallery/index.html`.

## Parts

### bars

Compare two to eight amounts. Values start at zero and cannot be negative.

`"bars": [["Before", 41.5], ["After", 78.2, "hot"]]`. `"hot"` makes one amber. Options: `prefix`, `suffix`, `decimals` (1, or more when two bars would otherwise read the same), `gap_after` (`[2]` leaves a space after the second bar), `orbit` (camera swing in degrees, 26).

### line

One to four lines over time, steps or any other number.

`"line": {"Sonnet": [[1, 20], [2, 35]], "Opus": [[1, 40], [2, 44]]}, "x": "week", "y": "passed (%)"`. Each point is `[x, y]`, and x must go up. `x` and `y` name the axes and are needed: put the unit in them.

| Option | Meaning |
|---|---|
| `hot` | The name of the one line drawn in amber |
| `marks` | Up to four notes on the x axis: `[{"at": 700, "text": "it gets it"}]` |
| `log_x`, `log_y` | `true` makes each step along the axis a multiplication, such as 1, 10, 100. Values must then be above zero. The axis name says "log scale" |

Each line is named where it ends. A line that stops early is joined to its name by dots. The y axis starts at zero when the lowest value is less than 40% of the highest, and just below the lowest value otherwise. The numbers on the axis show which. Steps are the line names, then the mark texts, so a mark cannot come before the last line has started. A line takes about three seconds to draw. If a mark says what the lines show, give it a beat after they finish. With up to 14 points in a line each point shows as a dot. Keep it under 500; 30 is usually plenty.

### scatter

Up to twelve named points on two scales.

`"scatter": [["Qwen 27B", 4.1, 62], ["Opus", 30, 81, "hot"]], "x": "cost per task ($)", "y": "passed (%)"`. Each point is `[name, x, y]`. `"hot"` makes one amber. `x` and `y` name the axes and are needed.

Options: `better` writes a small "better" with an arrow, top right. It takes `up`, `down`, `left`, `right`, `up-left`, `up-right`, `down-left` or `down-right`. `log_x` and `log_y` work as in `line`, and help when most points sit in one corner.

Names find their own places, with a thin line back to the point when it is crowded. No name is ever left out: if there is no room, two names overlap and `beam check` tells you which. Shorten the names or drop a point. Check the `short` format too, where there is least room.

### timeline

Up to eight events in order. It runs across, or down the page in a Short.

`"timeline": [["1847", "Cauchy describes gradient descent"], ["1965", "a chip law is named", "hot"]]`. Each event is `[when, what]`, both in quotes. `"hot"` makes one amber.

Options: `scale`. With `"scale": true` the gaps match the real time between events. That needs every label to be a year (`1847`) or a date (`2024-05` or `2024-05-17`). If any label is something else, or `scale` is left out, the events are evenly spaced.

Steps are the `when` labels.

### number

One big figure and what it means.

`"number": "2.25x", "means": "as much per task", "was": "1.01", "now": "2.28"`. Write the figure in quotes, with its unit, exactly as it should appear. It is written on stroke by stroke and never counts up. `means` is needed.

Options: `was` and `now` show the two amounts behind the figure. Use both or neither. The tool does not check the sum, so make sure they agree.

Steps are `was`, `now` and `number`.

### flow

Boxes and arrows with a pulse that follows the path. Up to nine boxes.

`"flow": "you > agent > model > agent > answer"`. Options: `hot` lists amber boxes, `orbit` is the camera swing in degrees, and `boxes` places them yourself as `[column, row]`, counted from 0:

```json
"boxes": { "you": [0, 0], "agent": [1, 0], "model": [2, 0], "answer": [1, 1] }
```

An arrow that skips a box goes round it: forward over the top, back underneath. Each step is the pulse reaching that box. It sets off for the next one at once and gets there about three quarters of the way to the next step, so a long gap is a slow trip. Names of up to ten letters stay readable. Amber means "look here"; if it stands for something, such as slow, say so.

`arrows` puts a word or two beside an arrow, up to 16 letters:

```json
"arrows": { "cache > server": "miss", "server > cache": "page" }
```

The key names an arrow that is in the flow, in the direction the pulse travels. Each word finds its own clear spot, and the boxes move apart to make room, so everything gets a little smaller; with five boxes or more in a row, keep the words very short. A word lights up while the pulse is on its arrow. An arrow the pulse takes twice keeps one word. If there is no clear spot, `beam check` says which arrow. `examples/request.json` shows it.

### equation

A formula worked through with real numbers. The formula is written once. Then each row puts its numbers under the symbols and writes the result. Up to six rows and eight symbols.

```json
{
  "equation": "w_new_ = w − η · g",
  "where": { "w": "the weight", "η": "step size", "g": "the slope" },
  "rows": [
    { "w": "0.80", "η": 0.25, "g": "1.60", "result": "0.40" },
    { "w": "0.40", "η": 0.25, "g": "0.80", "result": "0.20" }
  ],
  "compute": "w - η * g",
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

A few signs are not in the lettering, such as `∇`. The check names them and says what to write instead.

Steps: `formula`, `row 1`, `row 2` and so on, `summary`.

### quote

A short quotation on a card, up to 240 characters.

`"quote": "the exact words", "by": "who", "where": "title, date", "stress": "exact"`. You need `by` or `where`. `stress` makes some of the words amber; copy them exactly. The quotation marks are drawn for you. Copy the words from the source itself, not from memory.

Steps: `quote`, `by`.

### terminal

Commands typed out letter by letter, and what came back. Up to twelve lines.

`"terminal": ["$ beam check agent.json", "agent.json (episode): ok"], "hot": [2]`. A line that starts with `$` is typed. Other lines appear at once. `hot` lists the amber lines, counted from 1. Long lines wrap: 33 characters fit on one row of a Short, and 16 rows is the most. Show what the command really printed.

Steps: `line 1`, `line 2` and so on.

### words

One to four big lines of lettering with depth, for an opening or a closing card.

`"words": ["THE PATTERN", "A COMPUTER", "REVEALED"], "hot": [3]`. `hot` lists the amber lines, counted from 1. Up to 22 characters a line; shorter is bigger. In a Short, `sub` is centred right under the lettering; use it to spell out what an abbreviation in the big words stands for.

Steps: `line 1`, `line 2` and so on.

### tape

Punched paper tape running through space, with your numbers on it in binary.

`"tape": [5, 7, 8, 9, 17]`. One to sixty whole numbers from 0 to 1023. Each takes two rows of five holes, high half first, then a blank row. The tape is a picture of the idea, not of any real machine's code, so say in `source` what the numbers are.

Steps: `tape`.

### svg

A line drawing you already have, redrawn by the beam.

`"svg": "diagram.svg", "hot": ["cache"], "depth": 0.3`. The path is relative to the scene file. You can also paste the markup itself, starting with `<svg`. `hot` lists ids or classes to make amber. `depth` is how thick the drawing looks, from 0 (flat) to 1.

- Every line is drawn in one weight and one green. Fills are left out, and a filled shape with no line gives its outline. That includes a background rectangle, so delete it if you do not want a frame.
- Text is redrawn in the beam lettering at the same place and size. If it comes out too small to read, the check says so. Make it bigger in the drawing.
- Images, masks, clipping, filters, gradient fills, animation and embedded web pages cannot become lines. You get a list of what was found. Change the drawing, or name them in `"ignore": ["image"]` to go on without them. The picture then says what was left out.
- Arrowheads are drawn as outlines. Style rules can use a tag, a `.class` or an `#id`.
- Nothing is loaded from outside the file. The most is 2 MB, 5000 elements and 40,000 points.

Steps: `drawing`.

## Showpieces

Finished pictures of real things. Their data is in the box, so there is nothing to fill in but the words. `examples/reel.json` plays all of them in 90 seconds. `examples/bsd.json` mixes them with a chart and a number to explain the Birch and Swinnerton-Dyer conjecture in 60. Each works in every format; a Short stacks things that sit side by side in an episode.

Beats move their steps. Pin one step and the ones before it stretch to fit, so the picture never waits in the dark.

### descent

`"descent": "edu-01"`. A small model learning to add, as the valley it trained through. Each line across the valley is one saved checkpoint with every weight nudged sideways and scored again. Green is its score on sums it never saw, amber on sums it was trained on. The gap between them is memorising.

The step counter, the two percentages and the model's answer to 17 + 42 change as it plays. Each is the true value at that moment; between two checkpoints the numbers are read off a straight line and the answer is the nearer one's. Steps: `memorises` and `understands`, when the seen and then the unseen sums pass 90%. Length 16 s.

### transformer

`"transformer": "edu-01"`. All 997,440 weights of the same model, one dot each, and one sum passing through. The arcs are how much attention each token really pays to the earlier ones; what it pays to itself is not drawn. The skyline is its real neurons, and the bars at the end show how likely it finds each answer. Steps: `embed`, `layer 1`, `layer 2`, `answer`. Length 14 s.

The title goes at the top here, because the weights fill the floor.

### curve

`"curve": "37.a1"`. One elliptic curve twice: flat, and as a torus. Dots are the first 25 multiples of one point, P. Five of them lie too far out to fit on the flat picture and show only on the torus. Amber shows P + 2P = 3P, a straight line on the flat curve and a turn on the torus. Steps: `curves`, `points`, `addition`. Length 14 s.

### rank

`"rank": "0-3"`. Four elliptic curves whose points run in 0, 1, 2 and 3 independent directions. Below each is the size of its L-function near s = 1. At rank 0 it does not reach zero, and amber marks the gap. The others touch zero, and the higher the rank, the flatter they lie there. Each L-function is scaled by its own leading coefficient so the shapes can be compared; do not read true heights off them. Steps: `rank 0` to `rank 3`. Length 9 s. `"sides": true` shows the finished picture and writes the two counts next to it, directions above and flatness below (steps `directions`, `flatness`, `equal`).

Take care with the words. The picture shows the two counts agree for these four curves. That they always agree is the Birch and Swinnerton-Dyer conjecture, which is open in general, so do not write that it is proved.

### chord

`"chord": "37.a1"`. How two points with fraction coordinates make a third: a line through both meets the curve again, and that point flipped over is a new one to use. Two rounds with their exact fractions, then the first 40 multiples of one point. Steps: `curve`, `line` (the two points light up 0.9 s before it), `third`, `flip`, `again`, `more`. Length 14 s.

### directions

`"directions": "0-3"`, or one rank such as `"2"`. Rank as something you can see: four points and no more, then a line of points, a sheet and a volume. Amber arrows are the independent directions. The spacing and angles are each curve's own, from its height pairing. Steps: `rank 0` to `rank 3`. Length 13 s.

### clock

`"clock": "37.a1", "primes": [5, 7, 11, 13, 17, 19]`. The solutions of the curve counted on a dial with p hours: the hour is x, the ring is y, and the amber dot is the one point at infinity. One dial per prime, stacked into a tower, then each count divided by its prime. The counts are worked out as it draws. `clock` can also be `32.a3`. Up to seven primes, from 2 to 31, without the ones where the curve breaks. Steps: each prime, then `divide`, which `"divide": false` leaves out. Length 14 s or more.

### climb

`"climb": "0-3"`. What Birch and Swinnerton-Dyer's computer revealed: those ratios multiplied together, prime after prime, for four curves of rank 0 to 3. Up is the log of the product, across is the log of the log of the prime, and on those axes the slope is roughly the rank. Each green label is a slope fitted to the data; the amber lines have slopes of exactly 0, 1, 2 and 3. The curves are slid up or down to one start, which changes no slope, and the picture says so. Steps: `rank 0` to `rank 3`, `slopes`. Length 15 s.

These are four examples. That it always works is the conjecture.

`examples/discovery.json` plays these with `words` and `tape` as one story.

### triangle

`"triangle": 5` or `[5, 1, 157]`. A right triangle with fraction sides and a whole-number area, or, for area 1, a long side that never closes the corner. There are exact triangles on file for 5, 6, 7, 34, 41 and 157. The sides of 157 fill the page with digits; `"bill": true` labels them like a phone bill. Steps, for each area: `5` (it draws), then `5 sides`, or `1 none` for an area that has no triangle. Length 9 s.

### trade

`"trade": 5` (or 6, 7). The triangle becomes a fraction point on y² = x³ − 25x, and the point becomes the triangle again. The point is worked out in exact fractions as it draws. Steps: `triangle`, `curve`, `there`, `back`. Length 10 s.

### footprints

`"footprints": [5, 7, 11]`. The first fourteen multiples of a point on y² + y = x³ − x, in exact fractions, each reduced to remainders and dropped onto every clock. It counts how many different places have been hit. This is the idea behind the counting: more directions, more footprints. Steps: `points`, `land`. Length 11 s.

### ghost

`"ghost": [2, 3, 5, 7, 11, 13]`. Selmer's equation 3x³ + 4y³ + 5z³ = 0 has an answer on every clock and in decimals, but none in fractions. Answers on the clocks are found as it draws. It shows what Sha counts; the equation belongs to another curve than the ones in `strong`, so say so. Steps: `equation`, `clocks`, `decimals`, `fractions`. Length 13 s.

### eggs

`"eggs": 41` or `[41, 157]`. Tunnell's test: the whole-number points on two egg-shaped shells are counted, and if the first count is exactly twice the second there is a right triangle of that area with fraction sides. Every triple is tried as it draws. Areas must be odd and have no square factor. The "no" is proved; the "yes" needs the rank part of BSD, so say that in `source` or in the voice. Steps, for each area: `41 first`, `41 second`, `41 answer`. Length 11 s for one, 9 s more for each extra.

### hasse

`"hasse": "37.a1"`. The points counted on each clock stay in a narrow band around p + 1. `to` is the largest clock (53). `odd` adds a count that breaks the rule: `{"p": 13, "count": 30, "name": "the video tool: 30"}`. Steps: `counts`, `band`, `odd one out`. Length 9 s.

### landing

`"landing": "389.a1"` (or `37.a1`, `5077.a1`). The camera zooms in where an L-function reaches zero, and the curve settles onto a number times a power of (s − 1). The dashed amber line is that product, the green one is the function itself. Steps: `curve`, `zoom`, `power` (how flat), `number` (how steep), then the names `weak` and `strong`. Length 11 s.

### strong

`"strong": "389.a1"` (or `32.a3`, `37.a1`, `5077.a1`). The strong formula taken apart into five pieces, then the number from the remainders and the number from the pieces, digit by digit. It is a numerical match, not a proof: the last piece, Sha, is assumed to be 1. `"sum": false` shows only the pieces. Steps: `loops`, `spacing`, `primes`, `circles`, `ghost`, `remainders`, `pieces`. Length 18 s.

### squeeze

`"squeeze": 2`. How two counts are proved equal. Each direction of points sends light across and the landing drops one degree flatter; then each degree of flatness gives a direction back, with a point at its end. `"side": "points"` or `"landing"` plays only one half. Schematic. Steps: `direction 1`..., `back 1`..., `equal`. Length 14 s.

### budget

`"budget": {"rows": [[8,8,2,4,9], ...], "primes": [2,3,5,13]}`. A square grid of whole numbers keeps only remainders at one prime after another. Rows that can be built from the others go out, and each one is paid for from a single purse. The purse is as tall as the log of Hadamard's bound, and a row lost at p costs log p. `"purse": "last"` keeps the purse away until all rows are lost, then pays for them at once (step `purse`). `"block": "grow"` gives the grid a third side and takes the purse away, `"block": "back"` returns it. Those two are schematic. For a grid the law holds every time; for a block it holds for what each prime takes on average, and the line under the picture says so. Steps: `prime 2`..., or `third side` and `purse gone` / `purse back`. Length 14 s.

### share

`"share": [2, 3]`. The price of one shared bit in arithmetic tensor geometry: sides of a block pinned to points of a page, one apart. Two points pay their distance, 1. Three pay half the way round the triangle, 3/2, measured off along a ruler. Steps: `2 points`, `2 price`, `3 points`, `3 price`. Length 13 s.

`examples/bsd_proof.json` plays several of these as one story.

### portrait

`"portrait": "legendre"` or `"fourier"`. One face, drawn stroke by stroke. `title` is the name and `sub` the line under it. Credit the artist in `source`. Steps: `shading`, `likeness` (the strokes placed by hand), `name`. Length 9 s.

To add a face you need a picture you may use, ideally an engraving, and a small file that says where things are: an outline, the edge of the skin, the eyes and mouth, and a few key strokes. `tools/faces/fourier.json` is a complete one, and the top of `tools/engraving.py` explains each setting. It needs [uv](https://docs.astral.sh/uv/) and takes about half a minute:

```sh
uv run tools/engraving.py gauss.png gauss.json --out gauss.bin
```

Then use `"portrait": "gauss.bin"` in a scene file beside it. Expect to adjust the key strokes a few times: they carry the likeness.

Where the data and pictures come from: [credits](../assets/showpieces/CREDITS.md). `tools/pack_showpieces.py` made the data files.
