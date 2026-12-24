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

### flow

Boxes and arrows with a pulse that follows the path. Up to nine boxes.

`"flow": "you > agent > model > agent > answer"`. Options: `boxes` places them yourself as `[column, row]`, `hot` lists amber boxes, `orbit`.
