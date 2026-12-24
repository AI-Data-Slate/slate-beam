# slate-beam

Glowing green-on-black 3D diagrams and animations, from small text files. The look is a 1960s vector display with modern manners: true black, clean hairlines, slow camera, one amber accent.

Made for [AI Data Slate](https://ai-data-slate.github.io/).

```json
{
  "title": "WHAT AN AGENT ACTUALLY DOES",
  "sub": "it loops until the model stops asking for tools",
  "flow": "you > agent > model > agent > tools > agent > model > agent > answer"
}
```

That file is a complete animation. The same file makes a 16:9 clip, a 9:16 Short, a 4K still, a clip for an in-scene screen, or a live web page.

## Use it

You need [Bun](https://bun.sh). There is nothing to install after cloning.

```sh
bun bin/beam.js parts                              # what you can draw
bun bin/beam.js new bars my-chart.json             # start from a working file
bun bin/beam.js preview my-chart.json              # watch it live; updates when you save
bun bin/beam.js check my-chart.json --for short    # find mistakes without drawing
bun bin/beam.js render my-chart.json --for short   # save the clip
```

`bun link` puts `beam` on your path. Rendering needs Chrome and a graphics card, and `ffmpeg` for clips. Previews and web pages need a browser with WebGL2 and a graphics card. Checking runs anywhere.

- [Guide](docs/GUIDE.md): the file format, timing to a voice track, every part
- [Adding a part](docs/NEW_PART.md)
- [Plan](PLAN.md): what is built and what comes next

## House rules the tool enforces

- Measured values name their source on screen. Made-up ones say so.
- A paused frame is true: a chart's numbers appear at their final value and never count up. The training picture shows a running count, and each value is the real one for that step.
- Words are big enough to read, inside the frame, and never overlap.
- Nothing flashes more than three times in a second.

## Licence

Code: MIT. Lettering: [Relief SingleLine](https://github.com/isdat-type/Relief-SingleLine) under the SIL Open Font License ([assets/OFL.txt](assets/OFL.txt)), which also covers the converted copy in `assets/fonts.json`. Greek and maths symbols come from the Hershey Fonts, originally created by Dr. A. V. Hershey while working at the U.S. National Bureau of Standards. Portraits and showpiece data: [credits](assets/showpieces/CREDITS.md).
