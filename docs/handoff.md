# Handoff

Written on 2026-12-29 by the agent of the HomeAssistant repo, which built the current map.

## Goal

One card of our own that replaces two things: the Marketplace card Easy Floorplan, and our three.js renderer that is hooked into it from outside.

What the owner asked for:

- the full 3D view that exists now
- a 2D view that does not lag, with all interactivity that exists now
- no editor: the owner has the agent make the changes
- if possible, 2D and 3D views and models that can be imported, stored as JSON or XML
- a new repository and Herdr space

## Decided and proposed

| Subject | State |
|---|---|
| Name `house-card`, private repo | Decided by the owner |
| No editor | Decided by the owner |
| This session builds the card, the HomeAssistant agent keeps the house data and publishes to Home Assistant | Proposed to the owner, who then asked for this handoff |
| JSON, not XML: Home Assistant and the browser both read it directly | Proposed |
| The JSON of the house as the source instead of the Python scripts; scripts only for models with much repetition | Proposed, not confirmed. Put it in the plan |
| House and model files loaded by the card at runtime, checked against a schema, so new furniture needs no new version of the card | Proposed |
| The 2D shape of a piece follows from its 3D model, with an own symbol where that looks better | Proposed. Two separate sources gave stairs with 6 steps in 2D and 12 in 3D |
| 2D on a canvas, badges and room names as HTML above it, as in 3D | Proposed |
| glTF import | Proposed to leave out of version 1: Outline and the cut walls need our own shapes |

## First task: a plan, no code

Write `docs/plan.md` and have the owner review it before any code. It holds:

1. **Every interaction and visual of today**, as a checklist: tap, hold and double tap on rooms, doors, shutters, furniture and badges; keyboard and screen readers; dragging, pinching, wheel; slider, view cube, floor buttons, styles, lighting and time, opening doors, reset; phone layout; without WebGL; what is remembered between visits. Take it from the code and the docs, not from this list.
2. **The file format**: house, models, devices, with a schema and a small made-up house as example.
3. **What is taken over, rewritten and dropped**, per file.
4. **Steps in order**, each with something to look at, and how the result is compared with the current map.
5. **Open questions**, with a recommendation each.

Look at how comparable cards load their data before settling the format: [homescape](https://github.com/muratozturkdev/homescape), [houseplan-card](https://github.com/Matysh/houseplan-card), [ha-diorama](https://github.com/CarlesRojas/ha-diorama). Only their descriptions were read so far.

## What exists

All in the HomeAssistant repo, `C:\DEV\~Cerbrus\HomeAssistant`:

| Path | What |
|---|---|
| `docs/house-map.md` | How the map works, its data fields, how it is built, checked and published. Read it completely |
| `docs/adr/0053` to `0061` | The decisions about the map and their reasons |
| `tools/house-map/src/` | The renderer, about 4,600 lines of JavaScript: `orbit.js` (view, controls, hooks into the card), `view.js` (three.js, shaders), `house.js` (walls, roof, cuts), `sketch.js` (models, lines), `section.js` (slicing), `light.js` and `sun.js`, `swing.js` (doors), `cube.js`, `plan.js` (corrections of the 2D drawing) |
| `tools/house-map/house.py`, `ground-floor.json`, `models/` | The house, about 3,300 lines of Python with the models |
| `tools/house-map/build/config.json` | The generated card configuration, 135 KB: floors with walls, openings, areas, furniture, items and lamps. Not in git |
| `tools/house-map/build/models.json` | 153 models, 216 KB: boxes, cylinders, extruded and upright shapes with colours. Now bundled into the renderer. Not in git |
| `tools/house-map/build/easy-floorplan-card.js` | The bundle of Easy Floorplan 3.5.0. Not in git |
| `tools/house-map/check.mjs`, `stage.mjs`, `perf.mjs`, `render.mjs` | Regression check (45 to 55 s), test page with fake entities, speed, pictures |

The source of [Easy Floorplan](https://github.com/irori-org/easy-floorplan) is MIT. Parts can be reused with its copyright notice. The owner has decided against a PR to it and against a fork.

## Lessons

- **The owner likes the 2D style of the current card**: solid fills with a tint, coloured outlines, walls at true thickness. A 2D view that looks like the 3D one from above was built and rejected. Match the style, ask before changing it.
- **Firefox on Windows is the owner's browser**, at 2880 x 1800 with a scale of 1.5. Chromium being smooth says nothing about it. ADR-0055, 0060 and 0061 hold what went wrong.
- **Test in the shape of Home Assistant**: a sidebar beside the map, a clipped `ha-card`, icons as SVG. A bare test page zoomed smoothly in Firefox while the real one stood still. The owner's installed Firefox with an empty profile showed the lag; the Firefox of Playwright hardly did.
- **Large SVG is the slow part**, not JavaScript. Moving a finished picture frame by frame from `requestAnimationFrame` was smooth, a CSS animation of the same layer was not.
- **Shaders block Firefox** while they compile. Few shaders, started together, with a fence.
- **Labels and badges** are HTML moved with `translate`; that performs well.
- Test windows go on the owner's bottom left screen, and get closed afterwards.

## Working with the owner

- A question is not an order: answer, and wait for a go before building or publishing.
- Show pictures or a page to look at early; the owner notices small differences.
- The current map stays live and unchanged until the owner approves the new card.
