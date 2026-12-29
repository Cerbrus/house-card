# CLAUDE.md

## Project

- `house-card` is a Home Assistant dashboard card (`type: custom:house-card`): a house in 3D and 2D with its devices on it. It replaces Easy Floorplan plus the renderer in the owner's HomeAssistant repo.
- Read [docs/handoff.md](docs/handoff.md) first: goal, what exists, lessons, first task.

## Rules

- **No data of the owner's house in this repo.** The repo is private now and may become public. The house file, its models, photos, entity ids, addresses and host names stay in the HomeAssistant repo or outside git. Tests and examples use a made-up house.
- **The HomeAssistant repo belongs to its own agent** (Herdr space `HomeAssistant`). Read it freely, never edit, commit or push there, and never publish to Home Assistant. Send that agent a request instead; see the `herdr` skill.
- **Ask before publishing anything**: making the repo public, releases, the Marketplace.
- **Decisions go in `docs/adr/`**, one short file each: context, decision, alternatives, consequences. Ask for the reason when it is not known.
- **Docs change in the same commit** as what they describe.
- No explanatory comments in the code; clear names instead.
