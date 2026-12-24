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
