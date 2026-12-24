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
| `short` | Other words for a Short: `{"sub": "..."}` or a `title`. For when "left" becomes "above" |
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
| `glass` | 1280x960, 30 fps | For a screen inside a set. It does not fade, so the last frame can be held. No title or source: put the source elsewhere in the shot |
| `still` | 3840x2160 | `--at 6.5` picks the moment |
| `web` | One HTML file | Plays live, no network needed |

`--size 1180x640` changes any format to an exact size, for example to fill a panel inside a set. Run the check with the same `--size` first.

## Sound

Clips are silent unless you ask. `--sound` adds a quiet track made from the scene: a low hum, a pen that is heard while the beam draws, and a soft note as each step lands. `beam sound my-scene.json` saves only the track. Leave it off under a voice that already has a music bed.

## Gallery

`beam gallery examples/*.json --out gallery` builds a folder with every scene playing live, one at a time. Open `gallery/index.html`.

## Parts

### bars

Compare two to eight amounts. Values start at zero and cannot be negative.

`"bars": [["Before", 41.5], ["After", 78.2, "hot"]]`. `"hot"` makes one amber. Options: `prefix`, `suffix`, `decimals` (1), `gap_after` (`[2]` leaves a space after the second bar), `orbit` (camera swing in degrees, 26).

### line

One to four lines over time, steps or any other number.

`"line": {"Sonnet": [[1, 20], [2, 35]], "Opus": [[1, 40], [2, 44]]}, "x": "week", "y": "passed (%)"`. Each point is `[x, y]`, and x must go up. `x` and `y` name the axes and are needed: put the unit in them.

| Option | Meaning |
|---|---|
| `hot` | The name of the one line drawn in amber |
| `marks` | Up to four notes on the x axis: `[{"at": 700, "text": "it gets it"}]` |
| `log_x`, `log_y` | `true` makes each step along the axis a multiplication, such as 1, 10, 100. Values must then be above zero. The axis name says "log scale" |

Each line is named where it ends. A line that stops early is joined to its name by dots. The y axis starts at zero, unless the values are all far from zero; read the lowest number on it. Steps are the line names, then the mark texts, so a mark cannot come before the last line has started. With up to 14 points in a line each point shows as a dot. Keep it under 500; 30 is usually plenty.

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

`"flow": "you > agent > model > agent > answer"`. Options: `boxes` places them yourself as `[column, row]`, `hot` lists amber boxes, `orbit`.

## Showpieces

Finished pictures of real things. Their data is in the box, so there is nothing to fill in but the words. `examples/reel.json` plays all of them in 90 seconds. Each works in every format; a Short stacks things that sit side by side in an episode.

Beats move their steps. Pin one step and the ones before it stretch to fit, so the picture never waits in the dark.

### descent

`"descent": "edu-01"`. A small model learning to add, as the valley it trained through. Each line across the valley is one saved checkpoint with every weight nudged sideways and scored again. Green is its score on sums it never saw, amber on sums it was trained on. The gap between them is memorising.

The step counter, the two percentages and the model's answer to 17 + 42 change as it plays. Each is the true value at that moment; between two checkpoints the numbers are read off a straight line and the answer is the nearer one's. Steps: `memorises` and `understands`, when the seen and then the unseen sums pass 90%. Length 16 s.

### transformer

`"transformer": "edu-01"`. All 997,440 weights of the same model, one dot each, and one sum passing through. The arcs are its real attention, the skyline is its real neurons, and the bars at the end are how likely it finds each answer. Steps: `embed`, `layer 1`, `layer 2`, `answer`. Length 14 s.

The title goes at the top here, because the weights fill the floor.

### curve

`"curve": "37.a1"`. One elliptic curve twice: flat, and as a torus. Dots are the first 25 multiples of one point, P. Amber shows P + 2P = 3P, a straight line on the flat curve and a turn on the torus. Steps: `curves`, `points`, `addition`. Length 14 s.

### rank

`"rank": "0-3"`. Four elliptic curves whose points run in 0, 1, 2 and 3 independent directions. Below each is the size of its L-function near s = 1: the higher the rank, the flatter it lies. Amber marks the one that does not reach zero. Steps: `rank 0` to `rank 3`. Length 9 s.

Take care with the words. The picture shows the two counts agree for these four curves. That they always agree is the Birch and Swinnerton-Dyer conjecture, which is open in general, so do not write that it is proved.

### portrait

`"portrait": "legendre"` or `"fourier"`. One face, drawn stroke by stroke. `title` is the name and `sub` the line under it. Credit the artist in `source`. Steps: `shading`, `likeness` (the strokes placed by hand), `name`. Length 9 s.

To add a face you need a picture you may use, ideally an engraving, and a small file that says where things are: an outline, the edge of the skin, the eyes and mouth, and a few key strokes. `tools/faces/fourier.json` is a complete one, and the top of `tools/engraving.py` explains each setting. It needs [uv](https://docs.astral.sh/uv/) and takes about half a minute:

```sh
uv run tools/engraving.py gauss.png gauss.json --out gauss.bin
```

Then use `"portrait": "gauss.bin"` in a scene file beside it. Expect to adjust the key strokes a few times: they carry the likeness.

Where the data and pictures come from: [credits](../assets/showpieces/CREDITS.md). `tools/pack_showpieces.py` made the data files.
