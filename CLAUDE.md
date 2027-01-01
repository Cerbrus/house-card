# CLAUDE.md

## Project

- `house-card` is a Home Assistant dashboard card (`type: custom:house-card`): a house in 3D and 2D with its devices on it. It replaces Easy Floorplan plus the renderer in the owner's HomeAssistant repo.
- Read [docs/handoff.md](docs/handoff.md) first: goal, what exists, lessons, first task.

## Rules

- **No data of the owner's house in this repo.** The repo is public ([ADR-0006](docs/adr/0006-public-under-mit-installed-through-releases.md)), so every commit is published at once. The house file, its models, photos, entity ids, addresses and host names stay in the HomeAssistant repo or outside git. Tests and examples use a made-up house. The one exception, chosen by the owner on 2026-12-30 and renewed on 2027-01-01: the picture `docs/house.png` on top of the README, a 3D render of the ground floor at night, made from the showcase data, so with room names and with badges of invented devices. Any other picture of the house needs the owner's own yes in this session. The live showcase on GitHub Pages ([ADR-0008](docs/adr/0008-a-live-showcase-on-pages-with-the-owners-house.md)) fetches the house from the HomeAssistant repo at deploy time, so it is only in the Pages artifact, never in a commit.
- **The HomeAssistant repo belongs to its own agent** (Herdr space `HomeAssistant`). Read it freely, never edit, commit or push there, and never publish to Home Assistant. Send that agent a request instead; see the `herdr` skill.
- **Ask before publishing anything**: every release (a tag `v*` publishes one), and listing the card in the Marketplace's default list.
- **Decisions go in `docs/adr/`**, one short file each: context, decision, alternatives, consequences. Ask for the reason when it is not known.
- **Docs change in the same commit** as what they describe.
- No explanatory comments in the code; clear names instead.
