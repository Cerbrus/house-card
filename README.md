# House Card

A Home Assistant dashboard card that shows a house in 3D and 2D, with its devices on it. No editor: the house and its furniture are JSON files.

In preparation: the card loads a house, checks it and says what it found; it draws nothing yet. Start with [docs/handoff.md](docs/handoff.md), then [docs/plan.md](docs/plan.md); the decisions are in [docs/adr/](docs/adr/), the files of a house in [docs/format.md](docs/format.md).

## Working on it

Needs Node.js 24, and Python 3 for models that are scripts. Once: `npm install` and `npx playwright install chromium firefox`.

| Command | What it does |
| --- | --- |
| `npm run build` | Writes the card to `build/house-card.js` |
| `npm run schema` | Writes the types of the format from `schema/` to `src/generated/`. The other commands run it themselves |
| `npm run typecheck` | Checks the types |
| `npm test` | Unit tests |
| `npm run check` | Opens the card on a page shaped like Home Assistant, in a headless browser, and compares what it shows with `tools/check.txt`. After an intended change: `npm run check -- --update` |
| `npm run shots` | Pictures of the same cases in `build/shots/`; add `-- firefox` for Firefox |

| `npm run house -- <source folder> <result folder>` | Combines a source folder into the three files the card reads, or lists what is wrong |
| `npm run convert -- <config.json> <models.json> <new folder>` | Turns the map of the old card into a source folder, once, and checks that no value changed |

`examples/house/` is a made-up house as a source folder; `npm run example` builds it into `build/example/`. No real house belongs in this repo.
