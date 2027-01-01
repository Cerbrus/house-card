# The files of a house

The card reads three JSON files. People and agents do not edit those: they edit a source folder with many small files, and a build combines them ([ADR-0002](adr/0002-json-source-folder-combined-by-a-build.md)).

New here? [tutorial.md](tutorial.md) builds a first house step by step, with pictures. This page is the reference: [what the card reads](#what-the-card-reads), [every key](#every-key), [the source folder](#the-source-folder) and [building](#building).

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

The slider in 3D cuts the house open per floor: just under the floor above, and the top floor 48 cm under its own ceiling (`storey`). A top floor under a sloping roof (`pitch`), an attic, is cut at 64 cm, so what stands under the slope shows.

3D needs one floor with `whole: true` and a `roof`: the view of the whole house. A house without it is shown in 2D only, and the card says so in a notice. A house with one storey is enough.

`house` and `devices` in the card's configuration are addresses, or the content itself. Files under `www` of Home Assistant can be downloaded without logging in, so with the content in the card the floor plan and the entity ids stay behind the login. A house given as content names its models by their whole address, such as `"models": ["/local/house/models.json"]`, because it has no file of its own to look next to.

A model may have a `name`, a readable name next to its key, such as the product it is. The card does not show it yet.

`materials` in the house says what its walls are made of, where the standard sizes do not fit: `studs` (`from`, `second`, `every`: where the metal studs of a stud wall stand, in cm), `pipeStuds` (the places of the studs in a wall with pipes, from its end), and the sizes of a `stud`, of the `blocks` and of the `flue`. Without it the card uses standard sizes.

## Every key

The schemas in `schema/` are the exact description: every key, its type, and which keys are required. An unknown key is a mistake, so a typing error never passes silently. The tables below say what each key means. A key with a star is required. [tutorial.md](tutorial.md) builds a house with the common ones, step by step.

"Along the wall" means a plan coordinate: the `x` of a point for a wall that runs left to right, its `y` for a wall that runs from back to front. The `left` and `right` side of a wall are the sides as you go from its first point to its second, on the plan.

### The house

`house.json`.

| Key | Meaning |
| --- | --- |
| `format`* | Always `1` |
| `name` | A name for the house. Not shown |
| `width`*, `height`* | The size of the plan in cm: the house and any margin around it. `x` runs from 0 to `width`, `y` from 0 to `height` |
| `wallHeight`* | The height of a room, floor to ceiling. Window sills are shares of it |
| `wallOpacity` | How solid the walls are in the Transparent style of 3D, from 0 to 1. 0.35 without it |
| `rotation` | Turns the 2D drawing on a wide card: 90, 180 or 270 degrees |
| `lighting` | `front`*: the compass direction the street side (high `y`) faces, 0 north, 90 east, 180 south, 270 west. With it the sun stands where it stands at that moment, for the place set in Home Assistant, and the lamps give light. Without `lighting`, or when Home Assistant has no place set, the house is drawn in an even light |
| `floor` | The id of the floor the card opens on. The first floor without it |
| `floors`* | The floors, lowest first. In a source folder: their ids |
| `models` | The model files, as addresses next to the house file. The build writes it |
| `materials` | What the inside of the walls looks like where a wall is cut open, when the standard sizes do not fit. `stud`: the profile of a metal stud (`web`, `flange`, `thick`, `lip`). `studs`: where the studs of a stud wall stand (`from`, then `second`, then one `every` so many cm). `pipeStuds`: the places of the studs in a wall with pipes, from its end. `blocks`: the blocks of such a wall (`depth`, one `every` so many cm, `joint`). `flue`: the thickness of the `shell` of a chimney and of its wall to the neighbours (`party`) |

### Floors

`floors/<id>.json`, or the same keys spread over files in `floors/<id>/`.

| Key | Meaning |
| --- | --- |
| `id`* | Its name in `floors` of the house and in the device files |
| `name`* | Shown on the card |
| `short` | The word on the floor buttons and on the slider. `name` without it |
| `base` | How high the floor lies above the ground floor. 0 without it |
| `storey` | The distance to the floor above: the room height plus the thickness of that floor. Stairs that rise at least three quarters of it are drawn on the floor above too, and the slider cuts the top floor 48 cm under it |
| `pitch` | For an attic: the shape of the sloping roof above this floor, which cuts its walls. `from` and `to` are the `y` where the two slopes start, `eave` their height there and `ridge` the height in the middle, all counted from this floor |
| `whole` | `true`: not a storey but the view of the whole house. 3D needs one such floor, with a `roof`; put it last in `floors`. It has no walls or rooms of its own |
| `roof` | On the `whole` floor. See below |
| `height` | On the `whole` floor: the height of the whole house, for the slider. Without it the card takes the top of the roof |
| `pits` | Holes in the floor, each as `[x, y, x, y]` of two opposite corners, for something that lies below the floor, such as the foot of a cellar stair |
| `walls`, `openings`, `areas`, `furniture`, `lamps` | Lists of what is on the floor. See below |

The `roof` is a saddle roof whose ridge runs along `x`. Where the top storey has no `pitch` of its own, so no attic whose walls reach the ridge, the card closes the roof at both ends with a gable: as thick as the wall of the top storey under it, in its brick, or as a cut surface when that wall is `shared`.

| Key | Meaning |
| --- | --- |
| `base`* | The height it starts at above the ground floor: the top of the highest storey |
| `pitch`* | Its shape seen from the side: the slopes start at `y` = `from` and `y` = `to`, at a height of `eave` above `base`, and meet in the middle at a height of `ridge` above `base` |
| `sides`* | The `x` of its left and right end: as a rule the outer faces of the side walls, not their middle lines |
| `overhang` | How far the tiles run on past `from` and `to`. 0 without it |
| `thickness` | The thickness of the roof. 12 without it |
| `courses` | The number of rows of tiles per slope. Without it a row is about 28 cm |
| `panels` | Solar panels on the slope at the street side: `rows` and `columns` of panels of `width` by `height`, with a `gap` between them, the first one at `x` and `top` cm down from the ridge along the slope |

### Walls

| Key | Meaning |
| --- | --- |
| `id`* | Its name |
| `x1`*, `y1`*, `x2`*, `y2`* | The two ends of its middle line |
| `thickness`* | Its thickness, half on each side of that line |
| `finishes` | Paint, tiles or wallpaper, a list. `side`*: `left` or `right`, or `start` or `end` for a head end of the wall. `color`*. `top`: how high it goes, to the ceiling without it. `from` and `to`: the part of the wall it covers, along the wall, all of it without them. `texture`. `seam`: a place along the wall where a joint between tiles has to be. `course`: the height of one brick with its joint, 6.5 without it |
| `shared` | `true`: its outside borders the neighbours, so it is drawn as a cut surface and not as brick |
| `brick` | The colour of its bricks, when they differ from the rest of the house |
| `indoors` | For an outer wall that has a room on both sides, such as the wall between the house and an extension: no bricks on its faces. The value is the direction `[x, y]` of its former outside |
| `frame` | What is inside a wall that is not built of bricks, shown where it is cut: `studs` (boards on metal studs) or `pipes` (blocks, studs and pipes). With `studs`, `bricks` is the place along the wall up to which it is bricks after all |
| `columns` | Brick columns on its outside, a list: `side`* (`left` or `right`), and `from`* and `to`* along the wall |
| `cove` | A lowered part of the ceiling along its right side: `from`* and `to`* along the wall, `low`* the height of its underside, `depth`* how far it comes out, and `lights`, the places of spots in it along the wall |
| `niche` | A box set in the wall, open on its `side`*: `from`* and `to`* along the wall, `low`* and `tall`* its height above the floor and its own height, `depth`* inside, `color`*, `proud` how far it sticks out of the wall, and `hole` how deep the wall behind it is open |
| `shelves` | Shelves between inner walls that end at this wall, a list: `x`* and `y`* as from-to pairs on the plan, `low`*, `tall`*, `color`*. They go away with the wall when it is lowered |
| `reveal` | Fades the wall while you look at it from one side, so it does not hide the room: `facing`* is that direction `[x, y]`, `opacity`* how solid it stays. Only on the floor that is shown |
| `lowersWith` | Ids of outer walls: this wall is lowered as soon as one of them is |
| `slopeWith` | `{ "a": "b" }`: where this wall meets wall `a`, it slopes down when wall `b` is lowered instead |

### Openings

Doors, windows and gaps. An opening cuts the wall it lies in; it does not name that wall.

| Key | Meaning |
| --- | --- |
| `id`* | Its name |
| `type`* | `door`, `window`, or `passage` for a gap without a door |
| `x`*, `y`* | Its middle, on the middle line of its wall |
| `length`* | Its width along the wall |
| `angle`* | The direction of its wall: 0 for a wall along `x`, 90 for a wall along `y` |
| `sill` | The height of its lower edge, as a share of `wallHeight`: 0.32 is 80 cm under a ceiling of 250. 0.35 for a window without it; a door starts at the floor |
| `openingHeight` | Its own height in cm. Without it a window ends at 85% of the wall and a door is 210 high |
| `swing` | How a door turns. `hinge`*: the end with the hinges, `1` the end with the higher `x` (higher `y` for `angle` 90), `-1` the other. `side`*: the side it opens to, `1` towards higher `y` (lower `x` for `angle` 90), `-1` the other. `turn`: how far it opens, 90 degrees without it. `depth`: the depth of its frame. Without `swing` a door stays closed |
| `motion` | `slide`: a sliding door, which moves `slide` cm along the wall when it opens, drawn at `offset` from the middle of the wall. `fixed` and `swing` are accepted and change nothing |
| `offset` | How far a door lies from the middle of its wall, towards higher `y` (lower `x` for `angle` 90) |
| `leaf` | A panelled door. `outside`*, `inside`* and `frame`*: its colours. `out`: `1` or `-1`, which side is the outside. `panels`: the number of raised panels below the glass. `handle`: `1` or `-1`, the end with the handle. `knob`: `true` for a round knob outside. `glass`: `low`* and `high`* its heights, `panes`* a list of from-to pairs across the door, `between` a panel between the panes, `patterned` for glass that blurs |
| `panes` | A glass door or a window with bars: `rows`* of panes, `stile`* the width of its frame, `bar` the width of the bars, `foot` the height of its bottom rail (`0` lets the glass run to the floor) |
| `lever` | The colour of the handles of a door |
| `closet` | `true`: the door of a cupboard, with a handle on one side only |
| `inactiveColor` | The colour of the frame of a window, or of the leaf of a plain door |
| `frame` | The width of the frame of a window. 4 without it |
| `slit` | The width that the outer wall leaves open, for a window that is wider inside than outside |
| `hammered` | `true`: bumpy glass that blurs what is behind it |
| `foil` | The height of privacy foil on the lower part of the glass |
| `sills` | Window sills and ledges that belong to the wall and go down with it, a list: `width`*, `depth`*, `shift`* (from the middle of the wall, towards higher `y`), `low`* and `tall`* (its height above the floor and its thickness), `color`*, `texture` |
| `arch` | A row of upright bricks above the opening: `color`* and `mortar`* |
| `shutterOffset` | Where its roller shutter hangs: the distance from the middle of the wall, towards higher `y`. More than half the wall's thickness puts it outside. The shutter itself is drawn when the device file gives the opening a `shutterEntity` |
| `reveal` | As for a wall |

### Areas

The rooms.

| Key | Meaning |
| --- | --- |
| `id`*, `name`* | Its name, and the name written in the room |
| `points`* | The corners of its floor as `{ "x", "y" }`, around the room, on the inner faces of the walls |
| `color`* | The colour of its floor |
| `opacity` | How strong that colour is in 2D, from 0 to 1 |
| `texture` | Its material, see [Textures](#textures) |
| `seam` | An `x` where a joint between floor tiles has to be |
| `nameHeight` | How high its name hangs in 3D. 200 without it |
| `labelSize` | The size of its name, 15 without it |

### Furniture

A piece of furniture puts a model somewhere.

| Key | Meaning |
| --- | --- |
| `id`* | Its name |
| `type`* | The name of its model |
| `x`*, `y`* | Its middle on the plan |
| `w`, `h`, `height3d` | Its width, depth and height. The model is stretched to them. The size of the model without them |
| `angle` | Turns it around its middle. Its front faces the street with 0, lower `x` with 90, the back with 180, higher `x` with 270 |
| `elevation` | `from`*: how high it hangs or stands above the floor |
| `color` | Its colour: the colour of every part of the model without a colour of its own |
| `texture` | Its material, see [Textures](#textures) |
| `lining` | For a lamp: the colour of its inside, which shines while the lamp is on |
| `taper` | The size of its top relative to its foot: 0.7 makes it narrower upwards |
| `lean` | `[x, y]`: how far its top is shifted against its foot, for a thing that leans |
| `lamp` | The id of the lamp it belongs to. Its parts with `glow` shine while that lamp is on, and a tap on it switches a lamp without an entity |
| `shadow` | `false`: it throws no shadow |
| `hanging` | `true`: it keeps its height when the slider cuts through it, as a lamp on a cord |
| `door` | The id of a door it moves with, such as the rail of a sliding door. Only the parts of its model with `moves` move |
| `swing` | Makes the piece itself a door that can be tapped, such as a cupboard door: `at`* the place `[x, y]` of its hinges, `turn`* in degrees, and `handle` as `[x, y, height]` |
| `reveal` | As for a wall |
| `flat` | `true`: only in 2D |
| `outside` | `true`: a detail on an outer wall, lowered and hidden with that wall, and not in 2D. `"always"`: a normal piece that is left out of 2D |
| `flue` | `left` or `right`: a block that is a hollow chimney, with the neighbours on that side. `inside`: only the hollow, in a chimney built of walls |

### Lamps

| Key | Meaning |
| --- | --- |
| `id`* | Its name |
| `at`* | `[x, y, height]` of the bulb |
| `power`* | Its strength: 1 is a normal lamp |
| `reach`* | How far its light gets, in cm |
| `kelvin`, `color` | The colour of its light, see [above](#what-the-card-reads). 2700 kelvin without either |
| `switch` | Lamps with the same name go on and off together |
| `row` | `[x, y]`: half the length of a row of spots that this lamp stands for, from `at` to its end |
| `low` | How far below its floor it still shines, for a lamp above a pit |
| `outside` | `true`: a lamp on an outer wall, which also lights the outside |

### Models

`models/**/<name>.json`: the name of the file is the name of the model.

| Key | Meaning |
| --- | --- |
| `size`* | `width`*, `depth`* and `height`*: the box the model is described in. `x` runs from 0 to `width`, `y` from 0 to `depth` with the front at `depth`, the height from 0 up |
| `parts`* | The shapes it is built from |
| `name` | A readable name, such as the product it is. Not shown |
| `stairs` | `true`: drawn in 2D as steps with an arrow, see [below](#the-source-folder) |
| `symbol` | Its own drawing for 2D, in a square of 100 by 100 that is stretched over the piece: `rect` `[x, y, width, height]`, `circle` `[x, y, radius]`, `line` `[x, y, x, y]`, `polygon` and `polyline` (lists of points). `role`: `body` is filled, `line` is only a line |

A part is one shape, with options.

| Key | Meaning |
| --- | --- |
| `box` | `[width, depth, height]`. `position` is its lowest corner |
| `cylinder` | `radius`* and `height`*, standing up. `position` is the middle of its foot |
| `extrude` | `polygon`*, a shape on the floor as a list of `[x, y]`, pulled up by `height`* |
| `disc` | A lying cylinder with this radius; `y` is the `[from, to]` it runs over |
| `profile` | An upright shape as a list of `[x, height]`, pulled from front to back over `y`, a `[from, to]` pair |
| `soft` | A cushion of `[width, depth, height]`, with `round` the radius of its edges per direction, and `bulge` and `folds` in cm |
| `mesh` | A free shape, see [above](#what-the-card-reads) |
| `repeat`, `step`, `part` | Draws `part` `repeat` times, each one moved by `step`, an `[x, y, height]` |
| `position` | `[x, y, height]` of the part in the model |
| `color` | Its colour. The colour of the piece without it |
| `alpha` | How solid it is, from 0 to 1. `"material": "glass"` is 0.3 |
| `texture`, `grain`, `row` | Its material; the direction of a wood grain in degrees, 0 along the width; and for `shingles` and `digit` which row or segment it is |
| `taper`, `lean` | The size of its top relative to its foot, and the shift `[x, y]` of its top |
| `prints` | Images on it, see [above](#what-the-card-reads) |
| `glow` | `true`: the part of a lamp that shines |
| `moves` | `true`: it moves with the door of its piece |
| `tread` | `true`: a step of stairs, for 2D |
| `lining` | `true`: the inside is drawn too and the top is left open, for a hollow thing |
| `mirror` | `true`: it reflects the room |
| `hidden` | `true`: not drawn, but it can be tapped |
| `plain` | `true`: no lines on it |
| `concave` | `true`: needed for an `extrude` with a dent in it |
| `back` | `true`: its underside is drawn too, for a part that is seen from below |

### Devices

`devices.json` for what belongs to no floor, and `devices/<floor id>.json` per floor.

| Key | Meaning |
| --- | --- |
| `format`* | Always `1`, in `devices.json` |
| `lighting` | `clouds`: a weather entity; its `cloud_coverage` dims the sun |
| `badges` | The round markers of a floor, a list. See below and [above](#what-the-card-reads) |
| `furniture` | By the id of a piece: `entity`*, `activeColor` (its colour while the entity is on), and the actions |
| `openings` | By the id of an opening: `shutterEntity`, a cover whose position draws the roller shutter, and the actions |
| `lamps` | By the id of a lamp: `entity`*, the light it follows |

A badge:

| Key | Meaning |
| --- | --- |
| `id`* | Its name |
| `x`*, `y`* | Its place on the plan |
| `elevation` | `from`*: its height above the floor |
| `icon`* | An icon of Home Assistant, such as `mdi:thermostat` |
| `name`* | What it is called |
| `entity` | The entity it shows. A badge without one is only a mark |
| `showName`, `showState` | `true`: the name, the state, in a label next to it |
| `readings` | Attributes to add to that label: `[{ "attribute": "temperature" }]` |
| `badgeContent` | `value`: the state, or the `attribute` named next to it, in the marker instead of the icon |
| `stateColor` | A list of `{ "state", "color", "icon" }`: the colour, and optionally another icon, while the entity has that state. An entry without `state` counts for every other state |
| `activeColor` | Its colour while the entity is active, when no `stateColor` fits. Yellow without it |
| `hideStateMatch` | A state that is left out of the label |
| `facing` | `[x, y]`: the direction of the outer wall it hangs on. It hides in 3D while that wall faces away |
| `size`, `labelSize` | The size of the marker (34) and of its label (14) |
| `tap_action`, `hold_action`, `double_tap_action` | What a tap, a hold and a double tap do, as on Home Assistant's own cards |
| `color` | Accepted and not used |

### Textures

A `texture` is one of `brick`, `roof`, `planks`, `wood`, `birch`, `ash` (black wood), `concrete`, `stone`, `quartz`, `slate`, `tiles`, `wide-tiles` (rows of 30 cm, on a wall), `herringbone`, `fabric`, `doormat`, `cladding`, `bitumen`, `cut`, `ribbed`, `shingles`, `frosted`, `wallpaper` and `digit`. A part with `digit` is one segment of a clock that shows the time of the map: its `row` is 7 times the digit (0 to 3) plus the segment (a to g as 0 to 6), and 28 for a dot that is always lit. They are drawn in 3D; in 2D only `wood`, `birch`, `planks` and `herringbone` change the fill.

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
- `examples/house/` is a small made-up house in this layout. `examples/tutorial/` is the house that [tutorial.md](tutorial.md) builds. `examples/starter/` is the smallest one, to copy and start your own house from, with an `AGENTS.md` for the AI agent that helps you.

## Building

```
npm run house -- <source folder> <result folder>
```

The build reads the folder, runs the scripts, and checks:

- every file against its schema, named by its source file: `floors/first.json: walls/2/thickness must be number`
- that nothing points nowhere: a piece of furniture whose model does not exist, a device for a piece that is not on that floor, a lamp or door that is not there, an id that is used twice

With a problem it writes nothing. Otherwise it writes `house.json`, `models.json` and `devices.json` to the result folder, and prints a `version` of their content for the card's configuration. The card repeats the same checks when it loads the files, and shows the problems on the card.

Scripts run with `python`, or with the program in the environment variable `PYTHON`.
