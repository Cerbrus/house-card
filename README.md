# House Card

![The ground floor of a house in 3D at night, cut open from above: the lamps are on in the living room with its sofa and TV, the kitchen, the hall and the utility room, and badges show devices such as the thermostat at 21 degrees, the TV, the shutters and the network](https://raw.githubusercontent.com/Cerbrus/house-card/master/docs/house.png)

A dashboard card for Home Assistant that shows your house in 3D and in 2D, with its devices where they are.

**[Try it in your browser](https://cerbrus.github.io/house-card/)**: a whole house, no Home Assistant needed. Tap a lamp to switch it.

**[Watch the video](https://cerbrus.github.io/house-card/video)**: the card at work.

- **3D**: the house from any side, as solid walls, see-through walls, an outline or a wireframe. A slider cuts the house open and picks the floor; a cube looks at it from a chosen side.
- **Light**: the sun where it stands at that moment, and the lamps that are on. Another time or day can be chosen.
- **2D**: a floor plan per floor, with a tap on a room to zoom in.
- **Doors** open and close by a tap, in 3D and in 2D.
- **Devices** show as badges with their state. A tap, a hold or a double tap on a badge, on a piece of furniture or on a window with a shutter does what you configured: details, toggle, navigate or a service.
- **Phone**: its own layout, with the buttons below the map.

Furniture is built from simple parts or free shapes, and can carry images such as labels and screens.

The card has no editor. The house is a set of JSON files that you write, or have written, and build into three files for the card.

- **[The tutorial](docs/tutorial.md)** builds a first house step by step, with a picture of every step: walls, a roof, doors and windows, rooms, furniture, lamps, a second floor, and devices from Home Assistant.
- **[The format](docs/format.md)** describes every key.
- **The preferred way to build a real house is with an AI agent**, such as Claude Code, that writes the files with you. Copy [examples/starter/](examples/starter/): a small house to start from, with an `AGENTS.md` that tells the agent how to work, above all never to guess a shape or a size.

## Make your first house

You need [Node.js](https://nodejs.org) 24 and git; Home Assistant comes last.

1. Get the tools: `git clone https://github.com/Cerbrus/house-card`, then in that folder `npm install` and `npx playwright install chromium`.
2. Copy [examples/house/](examples/house/) to a folder of your own, outside the clone, and edit it: `house.json` for the house, `floors/` for the walls, doors, rooms, furniture and lamps of each floor, `models/` for the shapes of furniture, `devices/` for your entities. [The tutorial](docs/tutorial.md) explains each of them.
3. Build it: `npm run house -- <your folder> <result folder>`. That checks your files and writes `house.json`, `models.json` and `devices.json`, or says what is wrong and where. It also prints a `version`.
4. Look at it without Home Assistant: `npm run shots -- --house <result folder> --out <picture folder>` draws every floor in 2D and the house in 3D.
5. Put the result in place: install the card, copy the result folder to `www/house/` of Home Assistant, and add the card to a dashboard, as below.

**Files in `www` can be downloaded by anyone who can reach your Home Assistant, without logging in**: the floor plan, the room names and the entity ids included. If that is not what you want, give the card the content in place of the address: `house` and `devices` accept the content of the built files as well, and a dashboard is only readable after logging in. [The tutorial](docs/tutorial.md#who-can-read-these-files) shows how.

## Installing

<!-- ha-marketplace:exclude-start -->
[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Cerbrus&repository=house-card&category=plugin)

In the Marketplace of Home Assistant (HACS), add `https://github.com/Cerbrus/house-card` as a custom repository of the type Dashboard and download House Card.
<!-- ha-marketplace:exclude-end -->

Put the three files of your house in the `www` folder of Home Assistant, and the card on a dashboard, best in a view of the type panel:

```yaml
type: custom:house-card
house: /local/house/house.json
devices: /local/house/devices.json
version: 3f9a2c1e
```

`version` is printed when you build the house; change it with every change of the files, or Home Assistant keeps showing the old ones for one more visit. What changed per release is in [CHANGELOG.md](CHANGELOG.md).

## Working on it

Start with [docs/handoff.md](docs/handoff.md) for where the card comes from and [docs/plan.md](docs/plan.md) for what it had to do; the decisions are in [docs/adr/](docs/adr/).

Needs Node.js 24, and Python 3 for models that are scripts. Once: `npm install` and `npx playwright install chromium firefox`.

| Command | What it does |
| --- | --- |
| `npm run build` | Writes the card to `build/house-card.js` |
| `npm run schema` | Writes the types of the format from `schema/` to `src/generated/`. The other commands run it themselves |
| `npm run typecheck` | Checks the types |
| `npm test` | Unit tests |
| `npm run check` | Opens the card on a page shaped like Home Assistant, in a headless browser, and compares what it shows with `tools/check.txt`. After an intended change: `npm run check -- --update` |
| `npm run shots` | Pictures of the same cases in `build/shots/`; add `-- firefox` for Firefox. With `-- --house <result folder> --out <folder>` it draws every floor of any built house in 2D and the whole house in 3D, and `--states <file>` gives it entity states |
| `npm run perf` | Measures the 2D zoom at 2880 x 1800: frames, the longest gap between two, and the time to draw a floor. Add `-- firefox`, and `--house <result folder> --room <x,y>` for another house |
| `npm run house -- <source folder> <result folder>` | Combines a source folder into the three files the card reads, or lists what is wrong |
| `npm run dist` | Writes the minified card to `dist/house-card.js`, as a release holds it |

A release is made by pushing a tag `v*`: a workflow checks, builds and publishes it, with the section of that version in [CHANGELOG.md](CHANGELOG.md) as its notes. Those notes are what Home Assistant shows with an update, so a version without a section is not released.

`examples/house/` is a made-up house as a source folder; `npm run example` builds it into `build/example/`. `examples/tutorial/` is the house of [the tutorial](docs/tutorial.md), whose pictures are in `docs/tutorial/`, and `examples/starter/` the folder to copy for an AI agent. The picture on top of this page is the one thing of a real house in this repo; no house files, entity ids or other pictures of a real house belong here.

## Licence

[MIT](LICENSE). The released file includes [three.js](https://threejs.org), also MIT.
