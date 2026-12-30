# House Card

A Home Assistant dashboard card that shows a house in 3D and 2D, with its devices on it. No editor: the house and its furniture are JSON files.

In preparation, not yet tried on a real Home Assistant: the card loads a house, checks it and draws it in 2D and in 3D with the controls of the current map: slider, view cube, lower walls, lighting and time, doors, reset, and what the browser remembers. Devices show as badges with labels, and badges, furniture and shuttered windows act on tap, hold and double tap. Everything in reach of the keyboard, a phone layout, and 2D when WebGL is missing. Start with [docs/handoff.md](docs/handoff.md), then [docs/plan.md](docs/plan.md); the decisions are in [docs/adr/](docs/adr/), the files of a house in [docs/format.md](docs/format.md).

## Installing

In the Marketplace of Home Assistant (HACS), add `https://github.com/Cerbrus/house-card` as a custom repository of the type Dashboard, download House Card, and put the card on a dashboard:

```yaml
type: custom:house-card
house: /local/house/house.json
devices: /local/house/devices.json
```

The house itself is a folder of files that you build and put in `www`: see [docs/format.md](docs/format.md). The card has no editor.

## Working on it

Needs Node.js 24, and Python 3 for models that are scripts. Once: `npm install` and `npx playwright install chromium firefox`.

| Command | What it does |
| --- | --- |
| `npm run build` | Writes the card to `build/house-card.js` |
| `npm run schema` | Writes the types of the format from `schema/` to `src/generated/`. The other commands run it themselves |
| `npm run typecheck` | Checks the types |
| `npm test` | Unit tests |
| `npm run check` | Opens the card on a page shaped like Home Assistant, in a headless browser, and compares what it shows with `tools/check.txt`. After an intended change: `npm run check -- --update` |
| `npm run shots` | Pictures of the same cases in `build/shots/`; add `-- firefox` for Firefox. With `-- --house <result folder> --out <folder>` it draws every floor of any built house, and `--states <file>` gives it entity states |
| `npm run compare -- --house <result folder> --old <folder> --out <folder>` | Draws the 3D views listed in `<old>/shots.json` and compares each with the old picture of the same name, pixel by pixel, into a page with old, new and difference |
| `npm run perf` | Measures the 2D zoom at 2880 x 1800: frames, the longest gap between two, and the time to draw a floor. Add `-- firefox`, and `--house <result folder> --room <x,y>` for another house |

| `npm run house -- <source folder> <result folder>` | Combines a source folder into the three files the card reads, or lists what is wrong |
| `npm run convert -- <config.json> <models.json> <new folder>` | Turns the map of the old card into a source folder, once, and checks that no value changed |

| `npm run dist` | Writes the minified card to `dist/house-card.js`, as a release holds it |

A release is made by pushing a tag `v*`: a workflow checks, builds and publishes it, with the section of that version in [CHANGELOG.md](CHANGELOG.md) as its notes. Those notes are what Home Assistant shows with an update, so a version without a section is not released.

`examples/house/` is a made-up house as a source folder; `npm run example` builds it into `build/example/`. No real house belongs in this repo.

## Licence

[MIT](LICENSE). The released file includes [three.js](https://threejs.org), also MIT.
