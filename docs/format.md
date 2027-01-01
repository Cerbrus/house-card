# The files of a house

The card reads three JSON files. People and agents do not edit those: they edit a source folder with many small files, and a build combines them ([ADR-0002](adr/0002-json-source-folder-combined-by-a-build.md)).

Everything is in centimetres. `x` runs to the right, `y` towards the street, heights go up and count from the floor a thing stands on.

## What the card reads

| File | Contents | Schema |
| --- | --- | --- |
| `house.json` | Size, wall height, start view, and the floors with their walls, openings, rooms, furniture and lamps. No entity ids | `schema/house.schema.json` |
| `models.json` | The furniture models by name: a size and parts, and a 2D symbol where the outline of the parts is not good enough | `schema/models.schema.json` |
| `devices.json` | Per floor the badges, and which entity and actions belong to which piece of furniture, opening or lamp | `schema/devices.schema.json` |

The card's configuration names the house and the devices; the house names its model file, relative to itself:

```yaml
type: custom:house-card
house: /local/house/house.json
devices: /local/house/devices.json
version: 3f9a2c1e
floor: ground
view: 3d
```

A badge shows its `icon` in a round marker and, to its right, a label of its `name` (with `showName`), its state (with `showState`) and the attributes in `readings`. Its colour is the first entry of `stateColor` with the entity's state, else the entry without a state, else `activeColor` (yellow without one) while the entity is active, else plain. Active is on, open, home or playing; for heating it is every mode but off, whatever it does at the moment. `color` is accepted and not used. In 2D badges that would lie on each other are set above each other on the screen in the order of their height above the floor (`elevation.from`): the lowest stays, each next one moves up by six tenths of the difference in height and at least a whole badge. A badge with room around it stays at its place. A label that would cover another badge or label, or run out of the card, goes to the left of its badge, else below it, else above it, whichever is free first, and stays there until that room is gone. The badge under the pointer comes to the front. `size` (34) and `labelSize` (14, and 15 for the `labelSize` of a room name) are in plan units: they grow and shrink with the map, not with zooming, and count double on a phone. `badgeContent: "value"` puts the state, or the `attribute`, in the marker instead of the icon. `hideStateMatch` leaves the state out of the label while it has that value, and `facing` hides a badge on an outer wall in 3D while that wall faces away.

A lamp of the house gives light in 3D. With an `entity` in the devices it follows that entity. Without one it is on in the evening, and shows a small marker of its own at its place (`at`), without a label: a tap on it, or on a piece of furniture that belongs to the lamp, switches the lamp on or off. That choice lives in the open card only: nothing is sent to Home Assistant, and after the page is loaded again the lamp follows the evening again. The colour of its light is `color`, or `kelvin`, its colour temperature from 1000 to 12000 (a value outside is taken as the nearest end): 2700 is the warm white of a living room, 4000 the cool white of a kitchen or an office, 6500 daylight. The colour is softened the way the eye gets used to a lamp, so 2700 is a warm cream and not orange. `color` wins when a lamp has both; a lamp with neither is 2700. Lamps with the same `switch` in the house (any name, such as the wall switch they hang on) go on and off together; a lamp without `switch` goes alone.

Actions are `tap_action`, `hold_action` and `double_tap_action` as on Home Assistant's own cards, with `more-info`, `toggle`, `navigate`, `call-service` or `perform-action`, and `none`. A badge with an entity and no `tap_action` toggles a light, switch, fan or helper and opens the details of anything else; furniture does nothing without one; a window with a `shutterEntity` opens its details.

`version` is any text that changes when the files change; the build prints one. The card adds it to the address of every file it fetches. Home Assistant answers a file it has seen before from its own store and only fetches the new one for the next visit, so without a new `version` a changed house shows at the second load, and a new house file can meet old models for a moment. Put the new files on the server first and change `version` after that: the other way round Home Assistant stores the old files under the new version.

`rotation` of the house turns the 2D drawing in quarter turns on a wide card. On a card up to 600 px wide, a phone held upright, 2D opens unturned instead, with the street side (high `y`) at the bottom, which fits a deep house better; the turn buttons still turn it.

`view` is `3d` (the default) or `2d`: what the map opens with. A shutter is drawn at its `shutterOffset` from the middle of the wall, across the opening: towards `+y` for an opening with `angle` 0. A value larger than half the wall's thickness puts it on the outside of the wall, where it hangs. Windows in one line that share a `shutterEntity` and are at most 15 cm apart are drawn as one shutter, with its two marks at a third and two thirds of the whole.

`floor` is the floor the map opens on; without it the house's own `floor` counts, then the first floor. `house` and `devices` may also be the content itself.

A key that is new in a version of the card is refused by older versions, so update the card before you put files with new keys on the server.

Every file has `format: 1`. The card refuses a higher number and says to update the card.

A `texture` is one of `brick`, `roof`, `planks`, `wood`, `birch`, `ash` (black wood), `concrete`, `stone`, `quartz`, `slate`, `tiles`, `wide-tiles` (rows of 30 cm, on a wall), `herringbone`, `fabric`, `doormat`, `cladding`, `bitumen`, `cut`, `ribbed`, `shingles`, `frosted`, `wallpaper` and `digit`. A part with `digit` is one segment of a clock that shows the time of the map: its `row` is 7 times the digit (0 to 3) plus the segment (a to g as 0 to 6), and 28 for a dot that is always lit. They are drawn in 3D; in 2D only `wood`, `birch`, `planks` and `herringbone` change the fill.

A part of a model is a `box`, `cylinder`, `disc`, `extrude`, `profile`, `soft` cushion or a `mesh`: a free shape. The side of a `cylinder` and a `disc` is shaded smooth; an `extrude` or `profile` keeps flat faces.

```json
{ "mesh": { "points": [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0, 5, 5, 8], "triangles": [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4], "quads": [3, 2, 1, 0], "crease": 40 }, "color": "#2f6f8f" }
```

- `points` is one list of `x, y, z` in cm, in the space of the model. `triangles` and `quads` are lists of point numbers, from 0, three or four per face, counter-clockwise seen from outside.
- Faces that share a point are shaded as one smooth surface. Where two faces differ more than `crease` degrees (40 without it) the edge is sharp. Outline draws only the silhouette, the sharp edges and the open edges of a mesh, not every triangle; Wireframe draws every triangle, as for other parts.
- `position`, `color`, `texture`, `alpha`, `lining` (the inner side is drawn too, for a hollow thing with an open edge), `moves`, `glow`, `hidden` and `repeat` work as on other parts. A mesh throws and takes shadows, is cut by the slider and moves with a door like any part.
- In 2D a mesh is drawn as the outline of its points seen from above, unless the model has its own `symbol`.

`prints` on a part lays images over it, at most four, the later one on top. An image is a PNG, WebP or SVG file in the folder of the house file or a folder below it; `image` is its path from there, such as `textures/label.svg`. Where the image is see-through, the colour or texture of the part shows.

```json
{ "box": [50, 36, 32], "color": "#b98a54", "prints": [
  { "image": "textures/label.svg", "at": [5, 36, 6], "across": [40, 0, 0], "up": [0, 0, 20], "depth": 1 },
  { "image": "textures/band.png", "at": [25, 18, 10], "axis": [0, 0, 12], "from": [1, 0, 0], "turn": 360, "area": [0, 0, 1, 0.5] }
] }
```

- A flat print has `at`, the lower left corner of the picture, and `across` and `up`, its lower and left edge as vectors in cm, as someone who looks at the picture sees them. `x` runs to the right and `y` to the front of the model, so on the front of a box `across` is `+x` and `up` is `+z`. The picture is laid straight back onto whatever of the part lies within `depth` cm behind it (1 without it), and only onto faces turned toward the picture, so not onto the back or the inner side.
- A round print has `at`, the foot of an axis, `axis`, a vector whose length is the height of the picture, `from`, the direction of the left edge of the picture, and `turn`, the degrees it covers (360 without it: all around, and then the two edges meet). It lands only on faces turned away from the axis.
- `area` is the part of the image that is used: `x`, `y`, `width` and `height` in shares of the image, from its top left corner. Several small pictures can share one file that way; leave some empty room between them, because from far away neighbours blend.
- `mirror: true` lays the picture on mirrored, left and right swapped. The left and the right one of a pair, such as two boots, can share one drawing that way.
- The card holds at most 16 images, each scaled to at most 1024 px. An SVG is drawn once, at 1024 px; use shapes with their own colours in it, no fonts and no other files. An image that is missing or broken leaves its parts in their own colour, and the card says so in a notice.
- A source folder keeps an image at the same path as the built house, so `textures/label.svg` lies in `textures/` of the source; the build copies the ones that are used.

3D needs one floor with `whole: true` and a `roof`: the view of the whole house. A house without it is shown in 2D only, and the card says so in a notice.

A model may have a `name`, a readable name next to its key, such as the product it is. The card does not show it yet.

`materials` in the house says what its walls are made of, where the standard sizes do not fit: `studs` (`from`, `second`, `every`: where the metal studs of a stud wall stand, in cm), `pipeStuds` (the places of the studs in a wall with pipes, from its end), and the sizes of a `stud`, of the `blocks` and of the `flue`. Without it the card uses standard sizes.

The schemas are the exact description: every key, its type, and which keys are required. An unknown key is a mistake, so a typing error never passes silently. What the keys of walls, openings, furniture and model parts mean is described with the renderer they come from, in `docs/house-map.md` of the HomeAssistant repo, until that renderer moves here in step 4 of the [plan](plan.md).

## The source folder

```
house.json              everything of the house except its floors; "floors" lists their ids, in order
devices.json            optional: what belongs to no floor, such as the weather entity for the clouds
floors/<id>.json        one floor: walls, openings, areas, furniture, lamps
floors/<id>/**/*.json   or the same floor spread over files, for example walls.json and furniture/<room>.json
devices/<id>.json       the badges and entities of that floor; may be a folder in the same way
models/**/<name>.json   one model; the folders in between are free, for themes
models/**/<name>.py     a script that prints {"<name>": model, ...}, for models with much repetition
```

- The name of a model is the name of its file. A script may print several models.
- A model is described in its own size: `x` from 0 to its `width`, `y` from 0 to its `depth`, with its front towards `+y`. A piece stretches it to its own `w`, `h` and `height3d`, and turns it by its `angle` around its middle.
- A piece is filled with a little of its own colour over the floor of its room, and mostly its own colour when its `texture` is wood; a piece whose middle lies in a wall takes the floor of the room it touches. A sliding door is drawn at its `offset` from the middle of the wall, on its rail, and moves along the wall by `slide` when it opens.

In 2D a piece is a rectangle of its size, or a circle when its model is one cylinder, with the outline of every part that rises at least 8 cm above its largest surface and is at least 3 cm thick, such as the back and arms of a sofa or the back of a chair. A `symbol` replaces that: shapes in a square of 100 by 100 that is stretched over the piece, where a part with `role: "line"` is drawn without a fill.
- A model with `stairs: true` is drawn in 2D as its steps: the parts marked `tread: true`, or without any mark its parts that lie flat, are at least 6 cm wide and have nothing of the model above their middle (so the tread counts, and what hangs under it does not). They show on its own floor and on the floor above when it rises at least three quarters of the way to it. Each step is fainter than the one before; the faintest is the one farthest from the floor that is shown. A line along the middle of the steps, rounded where the stairs turn, runs from the first step to the last and ends in an arrow that points upstairs.
- A file or folder whose name starts with `_` is skipped, for helpers of the scripts.
- What a script prints is never edited by hand.
- A floor in a folder is the sum of its files: lists are joined in the order of the file names, and a single value may be set in one file only.
- `note` is allowed on anything, for where a number comes from ("measured", "from a photo"). The build leaves notes out of the result.
- `examples/house/` is a small made-up house in this layout.

## Building

```
npm run house -- <source folder> <result folder>
```

The build reads the folder, runs the scripts, and checks:

- every file against its schema, named by its source file: `floors/first.json: walls/2/thickness must be number`
- that nothing points nowhere: a piece of furniture whose model does not exist, a device for a piece that is not on that floor, a lamp or door that is not there, an id that is used twice

With a problem it writes nothing. Otherwise it writes `house.json`, `models.json` and `devices.json` to the result folder, and prints a `version` of their content for the card's configuration. The card repeats the same checks when it loads the files, and shows the problems on the card.

Scripts run with `python`, or with the program in the environment variable `PYTHON`.

## Converting the map of the old card

```
npm run convert -- <config.json> <models.json> <new source folder> [--themes <themes.json>]
```

Once, for the map that Easy Floorplan and the old renderer showed. `config.json` is the dashboard or the card, `models.json` the models of the old renderer. `themes.json` is optional: `{"sofa": "seating"}` puts that model in `models/seating/`.

- Keys that are ours keep their name, their place and their value.
- Entities and actions move to the devices: `entity`, `activeColor` and the actions of furniture, `shutterEntity` and the actions of openings, `entity` of lamps, the weather entity of the lighting. Markers become badges.
- Keys that only the old card read are dropped, and the report counts them: the card's own options, `showShutterIcon`, and of markers `kind`, `labelPosition`, `disableLabelColor` and the switch of `hideStateMatch`.
- A model gets a `symbol` only when the old symbol was more than a rectangle. A type that only the old card knew keeps its 3D shape and loses its 2D symbol.
- A key the converter does not know is passed on untouched, so the build refuses it and names it.
- `--extra <file>` adds the keys of that JSON file to `house.json`, for what the old map kept in its code instead of its data: a `name`, and the `materials`.

After writing, the converter reads the new folder back and compares it with the old map, element by element: every value of the old map must be there, at the same place and in the same order, and nothing may be added. Numbers are never rounded. The converter can be run again at any time, into a new folder. It ends with an error when a value differs or the build would refuse the folder.
