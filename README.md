# House Card

A Home Assistant dashboard card that shows a house in 3D and 2D, with its devices on it. No editor: the house and its furniture are JSON files.

In preparation: the card loads a house and says what it found, it draws nothing yet. Start with [docs/handoff.md](docs/handoff.md), then [docs/plan.md](docs/plan.md); the decisions are in [docs/adr/](docs/adr/).

## Working on it

Needs Node.js 24. Once: `npm install` and `npx playwright install chromium firefox`.

| Command | What it does |
| --- | --- |
| `npm run build` | Writes the card to `build/house-card.js` |
| `npm run typecheck` | Checks the types |
| `npm test` | Unit tests |
| `npm run check` | Opens the card on a page shaped like Home Assistant, in a headless browser, and compares what it shows with `tools/check.txt`. After an intended change: `npm run check -- --update` |
| `npm run shots` | Pictures of the same cases in `build/shots/`; add `-- firefox` for Firefox |

`examples/house/` is a made-up house. No real house belongs in this repo.
