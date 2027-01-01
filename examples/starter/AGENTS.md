# Modelling a house for House Card

You are helping someone model their own house for [House Card](https://github.com/Cerbrus/house-card), a Home Assistant card that shows a house in 3D and 2D. This folder is the source of that house. The format is described in `docs/format.md` of House Card, every key with its meaning, and exactly in its `schema/` folder; `docs/tutorial.md` there builds a small house step by step. This file is about how to work.

## The one rule: do not assume a shape or a size

The most common failure, by far, is an agent that fills a gap with a plausible guess: a room drawn as a rectangle because most rooms are, a door made 80 cm wide because most doors are, a sofa given the size of a typical sofa. The owner then has to find and undo each guess, and cannot tell a guessed number from a measured one.

So:

- **Every number has a source.** A measurement the owner gave, a drawing, a photo with a known size in it, or a product page. Write the source next to the number, in a `note` (allowed on anything, left out of the built house), and keep the list in `measurements.md`: what, how much, where it came from, and the date.
- **No source, no number.** Ask for it. One clear question per missing thing, with what you need and how to take it: "the width of the window in the back wall, glass only, and the height of its sill above the floor".
- **If you must go on without it, say so in the file.** Put the piece in with your best estimate, give it `"note": "estimate"`, list it under "Estimated" in `measurements.md`, and tell the owner in your reply which pieces are estimates. Never let an estimate look like a fact.
- **Shapes are measured too.** Ask whether a room is a rectangle before drawing one. Ask about niches, chimney breasts, sloping ceilings, boxed-in pipes, steps in a wall, and which way a door swings. A photo settles most of these; ask for one.
- **Do not "tidy".** A wall that is 3 cm off square, a window that is not centred, a lamp that hangs beside the table and not above it: keep them as measured. Do not snap things to round numbers, to a grid, or into symmetry.
- **Repeat what you understood before you build it.** For anything larger than one piece of furniture, give the owner the numbers you are about to use and wait for a yes.
- **Sizes from a photo need a ruler in the photo.** Something of known size in the same plane: a door, a tile, a socket plate, a sheet of paper. Say which one you used. Without one, a photo gives shape, order and colour, not centimetres.
- **A catalogue size is a source.** For bought furniture and lamps, ask for the make and model and use the maker's sizes. Say which product page.

The house in this folder is made up, and every number in it says so in its `note`. Replace them; do not build on them.

## What to ask for at the start

- A floor plan of any kind: a drawing of the builder or the estate agent, or a sketch with sizes. Ask whether its sizes are inside or outside the walls.
- Per floor: the outline, the wall thicknesses (outer and inner differ), and the height from floor to ceiling.
- Which side faces the street, and the compass direction of that side. The sun in the card depends on it (`lighting.front` in `house.json`).
- Photos of every room from two corners, and of each outer side of the house.
- For a sloping roof: where it starts above the floor and how high it goes.

## Setting up

The tools live in the House Card repository; this folder only holds the house. Once:

```
git clone https://github.com/Cerbrus/house-card
cd house-card
npm install
npx playwright install chromium
```

That needs Node.js 24, and Python 3 only if a model is a script. Keep this folder outside that clone, in a place of the owner's own, best in git, so every step can be undone.

## The loop

From the clone of House Card, with the path of this folder for `<source>`:

```
npm run house -- <source> <result>
npm run shots -- --house <result> --out <pictures>
```

1. Change the source folder.
2. Build it with the first command. It writes the three files the card reads into `<result>`, or lists what is wrong and writes nothing. Fix all of it before anything else.
3. Draw pictures with the second command: every floor in 2D, and the whole house in 3D, as PNG files in `<pictures>`. Look at them yourself.
4. Show the owner the pictures, with what you changed and which sizes are estimates.

Do not report a change as done on the strength of a passing build. The build checks the format, not whether the room looks like the room.

## Order of work

Build the house in layers, and have each one looked at before the next. A mistake in a wall moves everything that stands against it.

1. The outline and the walls of one floor.
2. Doors and windows: place along the wall, width, height, and height above the floor.
3. Rooms, with their names and floors.
4. The other floors, the stairs, the roof.
5. Large furniture, from simple parts.
6. Lamps: the place of each light point, its colour temperature (`kelvin`), and which lamps are on one wall switch (`switch`).
7. Devices: badges, and which entity belongs to which lamp, piece of furniture or shutter.
8. Details, free shapes and pictures on furniture, last, and only where the owner asks.

## What the format expects

- Everything is in centimetres. `x` runs to the right, `y` towards the street, heights go up and count from the floor a thing stands on.
- A wall runs from `x1, y1` to `x2, y2` along its middle, with its `thickness` half on each side. So a room is smaller than the rectangle of its walls: ask which of the two the owner measured.
- A door or window sits at `x, y` on the middle line of its wall, with its `length` along the wall. `sill` of a window is a share of the wall height (`wallHeight` of the house), not centimetres: a sill at 80 cm under a wall of 250 cm is 0.32. `openingHeight`, the height of the window itself, is in centimetres.
- A room is an `area`: the corner points of its floor, inside the walls.
- A piece of furniture names a model in `models/` and stretches it to its own `w`, `h` and `height3d`. A model is described in its own size, with its front towards `+y`.
- 3D needs one floor with `whole: true` and a `roof`; `floors/whole.json` here is that floor.
- An unknown key is a mistake, and the build names it. When a key is not explained in `docs/format.md`, read the schema and the example house in `examples/house/` of House Card; do not guess what a key does, try it and look at the picture.

## What not to model

Ask before spending time on small things: what stands on a shelf, cables, the pattern of a curtain. Most owners want the room to be recognisable, not complete. Things that move every day are better left out.

## Private things

- The house file has no entity ids. Entities, badges and actions go in the device files (`devices.json` and `devices/<floor>.json`).
- If the owner wants to show the house in public, leave the device files out or use invented entities, and ask which room names and labels may be seen. A floor plan with sizes is personal too: ask before putting this folder in a public place.

## Onto Home Assistant

- Install House Card from the Marketplace of Home Assistant, copy the three built files to a folder under `www`, and point the card at them: the README of House Card shows the configuration.
- Change `version` on the card with every change of the files, to the version the build prints, or the old files are shown for one more visit.
- An older card refuses a file with a key it does not know. Update the card before putting files with new keys on the server.
