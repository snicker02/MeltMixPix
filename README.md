# MeltMixPix

Image tiler & effects. Glitch an image, pan and zoom into the part you want, then tile it into grids, brick walls, herringbone, hexagons, octagons, L-shapes, triangles, rhombuses and basketweave.

Live at **https://snicker02.github.io/MeltMixPix/** · community: [MeltMixPix on Facebook](https://www.facebook.com/groups/meltmixpix) · old home: https://sites.google.com/view/meltmixpix

## How it works

`source → pan & zoom → effect → mirror → pre-tile grid → tile shape`

- **Source** — open an image (button, drag and drop, or paste). Drag the box on the small source view to pan; wheel or pinch to zoom; double-click / double-tap to reset. A colourful demo picture is loaded at start so there's something to play with. Photos bigger than 2400 px are scaled down on load.
- **Effect** — Noise, Scan Lines, Slice Shift, Pixel Sort, Channel Shift, Block Displacement, Invert Blocks/Circles, Sierpinski Carpet, Wave Distortion, Fractal Zoom. The view shows the effect **live** as you move its sliders. Random effects have a 🎲 **Reroll** button; the layout stays put until you reroll. **Apply effect** bakes it (with the current pan & zoom) into the source so you can stack another effect on top; **Undo / Redo** (Ctrl+Z / Ctrl+Shift+Z) step through the stack.
- **Tiling** — shape, mirror, tiles X/Y, shape scale, skew & stagger (Skewed), pre-tile grid.
- **Output** — width × height (keep aspect or not), size presets, **Save PNG**, Save to shelf. The tiles are drawn at the output size, so big outputs stay sharp (max 8192 px a side).

On phones the view stays docked at the top (left in landscape) with Source / Effect / Tiling / Output tabs underneath.

No frameworks, no web fonts, no build step: plain ES modules.

```
index.html
css/styles.css
js/main.js            UI, live preview, apply / undo, export
js/tiling.js          mirror, pre-tile and the tile shapes
js/effects/index.js   effect list + parameter definitions (the UI is built from these)
js/effects/*.js       one file per effect, seeded and resolution-independent
tests/effects.test.mjs   node tests/effects.test.mjs
snicker-ui.js         shared themes + export names (vendored, don't edit here)
```

## Shared image shelf

The **⇄ Shelf** button opens the image shelf shared by all apps on [snicker02.github.io](https://snicker02.github.io/#shelf). It stores images in this browser only (IndexedDB), and every app on the site can read the same shelf.

- **Save current** puts the current tiled image (at the output size) on the shelf.
- **Send to ↗** opens another app in a new tab with the image already loaded.
- **Load here** brings a shelf image into this app as the source image, the same as Open. Opening the app with `?shelf=<id>` does the same on start, which is how Send to works.

The shelf code lives in [`snicker02.github.io/shared/bridge.js`](https://github.com/snicker02/snicker02.github.io/blob/main/shared/bridge.js). If it can't load (for example when you're offline), the app works as before and the shelf buttons are hidden.

## UI themes & export file names

- **Theme picker** (the ◐ button at the end of the top bar): Default, Dark, Grey, Midnight, Light, Sepia, Contrast. The choice is shared by every snicker02 app, so you only pick it once.
- **Image exports** are named `MeltMixPix YYMMDDHHmm.png`; a second export in the same minute gets ` 2` added.
- Both come from the shared `snicker-ui.js`.

## Changelog

**2.0.0**
- Effects now preview live — no more Apply-and-Undo to see what a slider does.
- Fixed pan & zoom being applied twice after Apply effect; Apply now bakes what you see and resets the view, and Undo brings back the previous pan & zoom.
- Effects are seeded (🎲 Reroll for a new layout) and sized from the image, so the preview matches the saved image.
- Tiles are drawn at the output size instead of being scaled up afterwards, so large saves are sharp.
- Square/Triangle is now a proper elongated triangular tiling (it drew thin slivers before); Rhombus rows now tessellate without gaps.
- New effect options: colour noise, scan-line thickness & direction, pixel-sort brighter/darker and reverse, invert shapes, Sierpinski hole fill, separate Fractal Zoom depth.
- Removed the Tailwind CDN and Google Fonts — the app has no outside dependencies and works offline.
- New layout: big view with a side panel on desktop; docked view with tabs on phones; touch pan / pinch / double-tap on the source.
- Open by drag and drop or paste; built-in demo image; size presets.

## License

MIT — see [LICENSE](LICENSE).
