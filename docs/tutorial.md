# Your first house, step by step

> **The preferred way to build a house is to let an AI agent write the files.** A real house is thousands of numbers. An AI coding agent, such as Claude Code, can write them with you: you bring the measurements, the drawings and the photos; the agent types the JSON, builds it, draws the pictures and shows them to you. For that, copy [`examples/starter/`](../examples/starter/) to a folder of your own and open the agent in it. Its `AGENTS.md` tells the agent how to work: what to ask you for, how to build and look, and above all never to guess a shape or a size.

With that in mind, here is how to do it by hand. It is worth following once: it is what makes you able to read what the agent wrote, to say what is wrong in a picture, and to change a number yourself.

This page builds a small house from an empty folder: two floors, a hall, a living room, a table, a few lamps and a thermostat. Every step adds one kind of thing, shows the text you type and a picture of the result. The finished house is in [`examples/tutorial/`](../examples/tutorial/).

It takes about an hour to follow. After it you know enough to draw your own house; [format.md](format.md) then lists every key there is.

- [What you need](#what-you-need)
- [How a house is written](#how-a-house-is-written)
- [1. The house and its walls](#1-the-house-and-its-walls)
- [2. A roof, and 3D](#2-a-roof-and-3d)
- [3. Doors and windows](#3-doors-and-windows)
- [4. Rooms](#4-rooms)
- [5. Furniture](#5-furniture)
- [6. Lamps](#6-lamps)
- [7. A second floor and stairs](#7-a-second-floor-and-stairs)
- [8. Devices from Home Assistant](#8-devices-from-home-assistant)
- [9. Onto Home Assistant](#9-onto-home-assistant)
- [When something is wrong](#when-something-is-wrong)
- [Where to go next](#where-to-go-next)

## What you need

- [Node.js](https://nodejs.org) 24, and git.
- A text editor. One that understands JSON (Visual Studio Code, for example) marks a missing comma at once.
- A tape measure, or a floor plan with sizes, for your own house later. The house on this page is made up.

You do not need Home Assistant until step 9: the pictures are drawn on your own computer.

Get the tools once:

```
git clone https://github.com/Cerbrus/house-card
cd house-card
npm install
npx playwright install chromium
```

Make a folder for your house somewhere outside that clone, for example `my-house`. Everything you write goes in there.

Two commands do the work, both run from the `house-card` folder:

```
npm run house -- ../my-house ../my-house-built
npm run shots -- --house ../my-house-built --out ../my-house-pictures
```

The first reads your folder, checks it, and writes the three files the card reads into `my-house-built`. With a mistake it writes nothing and says where the mistake is. The second draws that house: every floor in 2D as `<floor>-normal.png` and `<floor>-outline.png`, and the house in 3D as `3d.png`.

So the loop is: change a file, run both commands, look at the pictures.

## How a house is written

- **Files.** A house is a folder of small JSON files: one for the house, one per floor, one per furniture model. The build combines them.
- **Centimetres.** Every size and place is in centimetres.
- **The plan.** Think of a sheet of paper with the house drawn from above. `x` runs to the right. `y` runs down the sheet, towards the street: the back of the house is at the top, the front door at the bottom. The point `0, 0` is the top left corner.
- **Heights** go up, and count from the floor a thing stands on.
- **Ids.** Walls, doors, rooms, furniture and lamps each have an `id`: a short name you choose, such as `front-door`. Devices are tied to them by that name later.
- **Unknown keys are mistakes.** A typing error such as `"colour"` is refused by the build, so it never passes silently.
- **Notes.** `"note": "measured on 3 May"` is allowed on anything. The build leaves notes out of the result.

## 1. The house and its walls

The house on this page is 700 cm wide and 500 cm deep, measured between the middles of its outer walls. The outer walls are 30 cm thick, and one inner wall of 10 cm splits it into a hall and a living room.

Start with `my-house/house.json`:

```json
{
  "format": 1,
  "name": "Tutorial house",
  "width": 760,
  "height": 560,
  "wallHeight": 250,
  "floors": ["ground"]
}
```

- `width` and `height` are the size of the sheet of paper: the house plus a margin. Here the house starts 30 cm from the top left corner, so the sheet is 760 by 560.
- `wallHeight` is the height of a room, floor to ceiling.
- `floors` lists the floors by id, lowest first. Each one is a file in `floors/`.

Then the floor, `my-house/floors/ground.json`:

```json
{
  "id": "ground",
  "name": "Ground floor",
  "short": "Ground",
  "base": 0,
  "storey": 275,
  "walls": [
    { "id": "back", "x1": 30, "y1": 30, "x2": 730, "y2": 30, "thickness": 30 },
    { "id": "right", "x1": 730, "y1": 30, "x2": 730, "y2": 530, "thickness": 30 },
    { "id": "front", "x1": 730, "y1": 530, "x2": 30, "y2": 530, "thickness": 30 },
    { "id": "left", "x1": 30, "y1": 530, "x2": 30, "y2": 30, "thickness": 30 },
    { "id": "hall", "x1": 280, "y1": 30, "x2": 280, "y2": 530, "thickness": 10 }
  ]
}
```

- `name` is shown on the card; `short` is the word on the floor buttons.
- `base` is how high the floor lies above the ground floor, and `storey` is the distance from this floor to the next one: the room height plus the thickness of the floor above.
- A wall runs from `x1, y1` to `x2, y2` **along its middle line**, and its `thickness` lies half on each side. The back wall above has its middle at `y` 30, so it covers `y` 15 to 45, and the room starts at 45.
- Walls that meet at a corner both end in the same point. The card joins them.

That last point about the middle line matters for your own house: a room measured inside, from wall to wall, is smaller than the rectangle of its wall lines. A room of 670 cm between two walls of 30 cm has its wall lines 700 cm apart.

Build and draw:

![The plan of the ground floor: a rectangle of outer walls with one inner wall from back to front](tutorial/walls.png)

The card says that 3D needs a roof. That is the next step.

## 2. A roof, and 3D

3D needs one extra floor that is not a storey: the view of the whole house, with its roof. Add it to `house.json`:

```json
  "floors": ["ground", "whole"]
```

And write `my-house/floors/whole.json`:

```json
{
  "id": "whole",
  "name": "Whole house",
  "short": "Roof",
  "whole": true,
  "roof": {
    "base": 275,
    "pitch": { "eave": 0, "ridge": 240, "from": 30, "to": 530 },
    "sides": [15, 745],
    "overhang": 20,
    "thickness": 12
  }
}
```

- `base` is the height the roof starts at: the top of the highest storey. With one storey of 275 that is 275.
- `pitch` is the shape of the roof seen from the side of the house. It slopes up from `y` = `from` and from `y` = `to` to a ridge in the middle. `eave` is the height of its lower edges above `base`, `ridge` the height of the ridge above `base`.
- `sides` are the `x` of its left and right end: the outer faces of the side walls. The left wall has its middle at 30 and is 30 thick, so its outer face is at 15.
- `overhang` is how far the tiles stick out past `from` and `to`, and `thickness` how thick the roof is.

The card closes the two ends of the roof with a brick gable by itself.

The ridge always runs along `x`, from left to right on the sheet. Draw your house turned so that it does; `rotation` in `house.json` (90, 180 or 270) turns the 2D drawing back to how you like to look at it.

![The house in 3D from above: brick walls and a tiled roof](tutorial/roof.png)

In 3D the slider on the right cuts the house open per floor. The buttons below it lower the walls that stand in front, switch the light and open the doors.

## 3. Doors and windows

Doors and windows are `openings` of a floor. Add them to `floors/ground.json`, next to `walls`:

```json
  "openings": [
    { "id": "front-door", "type": "door", "x": 155, "y": 530, "length": 93, "angle": 0, "swing": { "hinge": 1, "side": -1 } },
    { "id": "hall-door", "type": "door", "x": 280, "y": 400, "length": 83, "angle": 90, "swing": { "hinge": 1, "side": -1 } },
    { "id": "front-window", "type": "window", "x": 505, "y": 530, "length": 200, "angle": 0, "sill": 0.32, "openingHeight": 140 },
    { "id": "garden-doors", "type": "window", "x": 505, "y": 30, "length": 240, "angle": 0, "sill": 0.04, "openingHeight": 215 }
  ]
```

- `x, y` is the **middle** of the opening, on the middle line of its wall. `length` is its width along the wall.
- `angle` is the direction of the wall: 0 for a wall that runs left to right, 90 for a wall that runs from back to front. An opening does not name its wall; it cuts whatever wall lies there.
- `type` is `door`, `window`, or `passage` for a gap without a door.

A window has two heights, and they are written differently:

- `sill` is the height of its lower edge as a **share of `wallHeight`**: 80 cm under a ceiling of 250 cm is 80 / 250 = 0.32.
- `openingHeight` is the height of the window itself, **in centimetres**.

A door is 210 cm high, and a window without `sill` and `openingHeight` runs from 35% to 85% of the wall, unless these keys say otherwise.

`swing` says how a door opens. Without it a door stays closed and cannot be tapped.

- `hinge` is the end of the opening with the hinges: `1` is the end with the higher `x` (or the higher `y`, for a wall with `angle` 90), `-1` the other end.
- `side` is the side it opens to. For `angle` 0, `1` is towards the street (higher `y`) and `-1` towards the back. For `angle` 90, `1` is towards the left (lower `x`) and `-1` towards the right.

If a door opens the wrong way in the picture, flip one of the two numbers and look again. That is quicker than working it out.

![The plan with two doors and two windows in the walls](tutorial/openings-2d.png)

![The ground floor in 3D, cut open, with the doors and windows in its walls](tutorial/openings-3d.png)

The floor is black because the house has no rooms yet.

Other doors: `"motion": "slide"` with `"slide": 90` makes a sliding door that moves 90 cm along the wall. `leaf` gives a door panels and glass. Both are in [format.md](format.md#openings).

## 4. Rooms

A room is an `area`: the corner points of its floor, inside the walls. Add to `floors/ground.json`:

```json
  "areas": [
    {
      "id": "hall",
      "name": "Hall",
      "points": [{ "x": 45, "y": 45 }, { "x": 275, "y": 45 }, { "x": 275, "y": 515 }, { "x": 45, "y": 515 }],
      "color": "#b8b2a7",
      "texture": "tiles"
    },
    {
      "id": "living",
      "name": "Living room",
      "points": [{ "x": 285, "y": 45 }, { "x": 715, "y": 45 }, { "x": 715, "y": 515 }, { "x": 285, "y": 515 }],
      "color": "#c9a877",
      "texture": "planks"
    }
  ]
```

- `points` go around the room, in either direction. A room with a corner cut out simply has more points.
- The points lie on the inner faces of the walls: the back wall covers `y` 15 to 45, so the room starts at 45. The hall wall has its middle at `x` 280 and is 10 thick, so the hall ends at 275 and the living room starts at 285.
- `color` is the colour of the floor, and `texture` its material: `planks`, `tiles`, `herringbone`, `concrete` and more, listed in [format.md](format.md#textures).
- `name` is written in the room. A tap on a room in 2D zooms in on it.

![The plan with a grey tiled hall and a wooden living room, each with its name](tutorial/rooms.png)

A wall can be painted too. Give the hall wall a green band of 120 cm high on the side of the living room:

```json
    { "id": "hall", "x1": 280, "y1": 30, "x2": 280, "y2": 530, "thickness": 10,
      "finishes": [{ "side": "left", "color": "#6f8f7a", "top": 120 }] }
```

`side` is `left` or `right` as you walk along the wall from its first point to its second, on the sheet. Leave `top` out to paint the wall to the ceiling.

## 5. Furniture

Furniture has two halves: a **model**, which says what a thing looks like, and a **piece**, which puts a model somewhere in a room. One model can be used many times.

### A model

A model is a file in `models/`, and the name of the file is the name of the model. This is a table, `my-house/models/table.json`:

```json
{
  "size": { "width": 160, "depth": 90, "height": 75 },
  "parts": [
    { "box": [160, 90, 4], "position": [0, 0, 71] },
    { "box": [6, 6, 71], "position": [4, 4, 0] },
    { "box": [6, 6, 71], "position": [150, 4, 0] },
    { "box": [6, 6, 71], "position": [4, 80, 0] },
    { "box": [6, 6, 71], "position": [150, 80, 0] }
  ]
}
```

- `size` is the box the model fits in.
- A model has its own corner: `x` from 0 to its width, `y` from 0 to its depth, height from 0 up. Its **front faces `+y`**.
- A `box` is `[width, depth, height]`, and `position` is the place of its lowest corner: `[x, y, height above the floor]`. So the table top is a slab of 4 cm that starts at a height of 71, and each leg is a box of 6 by 6 by 71.

The other shapes are a `cylinder` (`{ "radius": 14, "height": 26 }`, with `position` the middle of its foot), an `extrude` (a shape on the floor pulled up), and a `mesh` for free shapes. A part may have its own `color`; without one it takes the colour of the piece.

### A piece

Put the table in the living room, and use the same model again as a small black side table. Add to `floors/ground.json`:

```json
  "furniture": [
    { "id": "table", "type": "table", "x": 500, "y": 200, "w": 160, "h": 90, "height3d": 75, "color": "#a07a4f" },
    { "id": "side-table", "type": "table", "x": 685, "y": 300, "w": 50, "h": 50, "height3d": 45, "angle": 90, "color": "#2a2b2d" }
  ]
```

- `type` is the name of the model.
- `x, y` is the **middle** of the piece on the plan.
- `w`, `h` and `height3d` are its width, depth and height. The model is stretched to them, so one table model makes a dining table and a side table.
- `angle` turns the piece around its middle. With 0 its front faces the street, with 90 the left, with 180 the back, with 270 the right.
- `color` is its colour, and `texture` its material, as for a floor: `"texture": "wood"` or `"fabric"`.
- `"elevation": { "from": 90 }` lifts a piece 90 cm off the floor, for something that hangs on a wall or stands on a cupboard.

![The plan with a table in the living room and a small table at the right wall](tutorial/furniture-2d.png)

![The ground floor in 3D with a wooden table in the living room and a green band on the wall](tutorial/furniture-3d.png)

In 2D a piece is drawn as its outline from above. A model can bring its own 2D drawing with `symbol`; see [format.md](format.md#models).

## 6. Lamps

A lamp is a point that gives light in 3D. Add to `floors/ground.json`:

```json
  "lamps": [
    { "id": "table-left", "at": [460, 200, 245], "kelvin": 2700, "power": 1.5, "reach": 500, "switch": "living" },
    { "id": "table-right", "at": [540, 200, 245], "kelvin": 2700, "power": 1.5, "reach": 500, "switch": "living" },
    { "id": "corner", "at": [685, 485, 145], "kelvin": 2200, "power": 1.2, "reach": 350 },
    { "id": "hall-ceiling", "at": [160, 150, 245], "kelvin": 4000, "power": 1.5, "reach": 500 }
  ]
```

- `at` is `[x, y, height]`: the place of the bulb. 245 is just under a ceiling of 250.
- `kelvin` is the colour of the light: 2200 is candle-like, 2700 the warm white of a living room, 4000 the cool white of a kitchen. `color` (such as `"#ffd9a0"`) sets a colour directly.
- `power` is how strong the lamp is: 1 is a normal lamp, 1.5 a bright one.
- `reach` is how far its light gets, in centimetres.
- Lamps with the same `switch` go on and off together. The name is yours to choose.

A lamp without a device is on in the evening, from sunset to midnight. It shows a small bulb at its place, and a tap on that bulb switches it in the card you are looking at. Nothing is sent to Home Assistant.

A piece of furniture can be the lamp you see. This is a floor lamp, `my-house/models/floor-lamp.json`:

```json
{
  "size": { "width": 30, "depth": 30, "height": 160 },
  "parts": [
    { "cylinder": { "radius": 12, "height": 2 }, "position": [15, 15, 0], "color": "#333333" },
    { "cylinder": { "radius": 1.5, "height": 130 }, "position": [15, 15, 2], "color": "#333333" },
    { "cylinder": { "radius": 14, "height": 26 }, "position": [15, 15, 132], "taper": 0.7, "color": "#f3e9d2", "glow": true }
  ]
}
```

`taper` makes the top of the shade narrower than its foot, and `glow` marks the part that shines. Place it with `lamp`, the id of the light it belongs to:

```json
    { "id": "floor-lamp", "type": "floor-lamp", "x": 685, "y": 485, "w": 30, "h": 30, "height3d": 160, "lamp": "corner" }
```

Now the shade glows while the lamp `corner` is on, and a tap on the floor lamp switches it.

The sun is there too. It stands where it really stands at that moment, for the place set in Home Assistant, once the card knows which way the house faces. Add to `house.json`:

```json
  "lighting": { "front": 180 },
```

`front` is the compass direction the street side faces: 0 is north, 90 east, 180 south, 270 west. The compass of a phone, held with your back to the front door, gives it.

![The ground floor in 3D late in the evening: the lamps light the hall and the living room, and the shade of the floor lamp glows](tutorial/lamps.png)

The button with the date, at the lower left in 3D, picks another moment: a winter morning, or tonight.

## 7. A second floor and stairs

A second storey is a second floor file. Add it to `house.json`, between the ground floor and the whole house:

```json
  "floors": ["ground", "first", "whole"]
```

`my-house/floors/first.json` looks like the ground floor, 275 cm higher:

```json
{
  "id": "first",
  "name": "First floor",
  "short": "First",
  "base": 275,
  "storey": 275,
  "walls": [
    { "id": "back", "x1": 30, "y1": 30, "x2": 730, "y2": 30, "thickness": 30 },
    { "id": "right", "x1": 730, "y1": 30, "x2": 730, "y2": 530, "thickness": 30 },
    { "id": "front", "x1": 730, "y1": 530, "x2": 30, "y2": 530, "thickness": 30 },
    { "id": "left", "x1": 30, "y1": 530, "x2": 30, "y2": 30, "thickness": 30 },
    { "id": "landing", "x1": 280, "y1": 30, "x2": 280, "y2": 530, "thickness": 10 }
  ],
  "openings": [
    { "id": "bedroom-door", "type": "door", "x": 280, "y": 400, "length": 83, "angle": 90, "swing": { "hinge": 1, "side": -1 } },
    { "id": "bedroom-window", "type": "window", "x": 505, "y": 530, "length": 200, "angle": 0, "sill": 0.32, "openingHeight": 140 }
  ],
  "areas": [
    {
      "id": "landing",
      "name": "Landing",
      "points": [{ "x": 45, "y": 45 }, { "x": 275, "y": 45 }, { "x": 275, "y": 515 }, { "x": 45, "y": 515 }],
      "color": "#b8b2a7",
      "texture": "planks"
    },
    {
      "id": "bedroom",
      "name": "Bedroom",
      "points": [{ "x": 285, "y": 45 }, { "x": 715, "y": 45 }, { "x": 715, "y": 515 }, { "x": 285, "y": 515 }],
      "color": "#c9a877",
      "texture": "planks"
    }
  ],
  "lamps": [{ "id": "bedroom-ceiling", "at": [500, 280, 245], "kelvin": 2700, "power": 1.5, "reach": 500 }]
}
```

- `base` is 275: the `storey` of the floor below. A third floor would have `base` 550.
- Ids only have to be unique within their floor, so both floors may have a wall `back`.
- Heights on this floor count from this floor: the lamp at 245 hangs just under this ceiling.

The roof has to go up with the house. In `floors/whole.json`, change `"base": 275` to `"base": 550`.

### Stairs

Stairs are furniture. A model with `"stairs": true` is drawn in 2D as steps with an arrow that points upstairs. This one is fourteen treads, written once and repeated, `my-house/models/stairs.json`:

```json
{
  "size": { "width": 90, "depth": 280, "height": 275 },
  "stairs": true,
  "parts": [
    { "repeat": 14, "step": [0, 20, 19.5], "part": { "box": [90, 24, 4], "position": [0, 0, 17.5], "tread": true } }
  ]
}
```

`repeat` draws its `part` 14 times, each one moved by `step`: 20 cm further and 19.5 cm higher. `tread` marks the parts that are steps.

Place it in the hall, on the ground floor:

```json
    { "id": "stairs", "type": "stairs", "x": 90, "y": 260, "w": 90, "h": 280, "height3d": 275, "angle": 180, "color": "#d8d2c4" }
```

The model climbs towards its front. `angle` 180 turns it around, so here the first step is near the front door and the last one at the back of the house. Its `height3d` is the `storey` of the floor, so it reaches the floor above, and the card then draws it on that floor's plan too.

![The plan of the ground floor with stairs along the left wall of the hall and an arrow pointing up them](tutorial/floors-2d.png)

![The house in 3D cut open at the first floor: a landing and a bedroom above the ground floor](tutorial/floors-3d.png)

![The whole house in 3D with two storeys and its roof](tutorial/floors-roof.png)

## 8. Devices from Home Assistant

The house file holds no entity ids. What ties the house to Home Assistant goes in its own files, so the house can be shown or shared without them.

`my-house/devices.json` holds what belongs to no floor:

```json
{ "format": 1, "lighting": { "clouds": "weather.home" } }
```

`clouds` is a weather entity: its cloud cover dims the sun. Leave the file out if you do not want that.

`my-house/devices/ground.json` holds the devices of the floor `ground`:

```json
{
  "badges": [
    {
      "id": "thermostat",
      "entity": "climate.living_room",
      "x": 290,
      "y": 200,
      "elevation": { "from": 150 },
      "icon": "mdi:thermostat",
      "name": "Thermostat",
      "badgeContent": "value",
      "attribute": "current_temperature",
      "readings": [{ "attribute": "temperature" }]
    },
    {
      "id": "front-door",
      "entity": "binary_sensor.front_door",
      "x": 225,
      "y": 510,
      "elevation": { "from": 120 },
      "icon": "mdi:door",
      "name": "Front door",
      "showState": true,
      "stateColor": [{ "state": "on", "color": "#e53935", "icon": "mdi:door-open" }]
    }
  ],
  "furniture": {
    "floor-lamp": { "entity": "light.floor_lamp", "tap_action": { "action": "toggle" }, "hold_action": { "action": "more-info" } }
  },
  "openings": { "front-window": { "shutterEntity": "cover.living_room_shutter" } },
  "lamps": {
    "corner": { "entity": "light.floor_lamp" },
    "table-left": { "entity": "light.living_room" },
    "table-right": { "entity": "light.living_room" }
  }
}
```

Replace the entity ids by your own; these do not exist.

**Badges** are the round markers on the map.

- `x, y` is its place on the plan, and `elevation.from` its height above the floor, for 3D.
- `icon` is any icon of Home Assistant, and `name` what it is called.
- `showName` and `showState` put the name or the state in a label next to it. `readings` adds attributes to that label: the thermostat shows its target temperature.
- `"badgeContent": "value"` writes a value in the marker itself instead of the icon: the state, or the `attribute` you name. The thermostat shows the temperature of the room.
- `stateColor` colours the badge per state, and may swap the icon: the front door turns red with an open door while its sensor is `on`.
- Without `tap_action`, a tap toggles a light, switch or fan and opens the details of anything else.

**Furniture** with an `entity` can be tapped. The floor lamp toggles on a tap and opens its details on a hold. Actions are the ones of Home Assistant's own cards: `more-info`, `toggle`, `navigate`, `call-service`, `perform-action` and `none`.

**Openings** with a `shutterEntity` draw their roller shutter as far down as the cover is closed, and open its details on a tap. Give such a window a `shutterOffset` in the house, the distance from the middle of the wall to the shutter: `"shutterOffset": 17` hangs it on the outside of a wall of 30 cm.

**Lamps** with an `entity` follow that light: on when it is on. The two lamps above the table share one entity, as they share one wall switch.

To draw pictures with states, give the second command a file of them:

```
npm run shots -- --house ../my-house-built --out ../my-house-pictures --states ../states.json
```

```json
{
  "climate.living_room": { "state": "heat", "attributes": { "current_temperature": 20.5, "temperature": 21 } },
  "light.floor_lamp": { "state": "on", "attributes": {} }
}
```

![The plan with a badge showing 21 degrees on the wall of the living room and a door badge at the front door](tutorial/devices-2d.png)

![The ground floor in 3D in the evening with the same badges, the stairs and the lamps on](tutorial/devices-3d.png)

## 9. Onto Home Assistant

1. **Install the card.** In the Marketplace of Home Assistant (HACS), add `https://github.com/Cerbrus/house-card` as a custom repository of the type Dashboard, and download House Card.
2. **Build the house** once more. The build prints a `version`, such as `3f9a2c1e`.
3. **Copy the three built files** (`house.json`, `models.json`, `devices.json`, and the folders with images if you used any) to a folder under `www` in the configuration folder of Home Assistant, for example `www/house/`. Home Assistant serves `www` as `/local`.
4. **Add the card** to a dashboard, best in a view of the type panel, which gives it the whole screen:

```yaml
type: custom:house-card
house: /local/house/house.json
devices: /local/house/devices.json
version: 3f9a2c1e
```

After every change: build, copy the files, and then change `version` to the one the build printed. Home Assistant keeps files it has seen before, and a new `version` is what makes it fetch the new ones.

`floor: first` opens the card on another floor, and `view: 2d` opens it in 2D.

### Who can read these files

**Anything in `www` can be downloaded by anyone who can reach your Home Assistant, without logging in.** That is how Home Assistant works for that folder, and it includes the floor plan of your house, the names of its rooms and your entity ids. At home, behind your router, that is usually fine. If your Home Assistant can be reached from the internet, think about it first.

The other way is to give the card the content itself. `house` and `devices` accept the content of the built files in place of their address, and a dashboard is only readable after logging in:

```yaml
type: custom:house-card
house:
  format: 1
  name: Tutorial house
  width: 760
  ...
devices:
  format: 1
  floors: ...
```

Paste the content of the built `house.json` under `house:` and that of `devices.json` under `devices:`; JSON is valid YAML, so it can go in as it is. One thing has to change in the pasted house: it names its models as `"models": ["models.json"]`, a file next to the house file, and a house in the card has no file to be next to. Write the whole address there, `"models": ["/local/house/models.json"]`, and keep that one file in `www`. It holds the shapes of your furniture, not your floor plan or your entities. Images on furniture are looked up next to the house file in the same way, so a house with images is better kept as files.

Keeping only `devices` in the card is a useful middle way: the floor plan is then in `www`, and the entity ids are not.

## When something is wrong

- **The build lists problems and writes nothing.** Each line names the file and the place: `floors/ground.json: walls/2/thickness must be number`. Fix all of them; the numbers count from 0, so `walls/2` is the third wall.
- **"has an unknown key".** A typing error, or a key in the wrong place: `swing` belongs on an opening, not on a wall.
- **"3D needs a floor with whole".** Step 2.
- **A door or window is not in its wall.** Its `x, y` is not on the middle line of the wall, or its `angle` does not match the direction of the wall.
- **A window is a thin slit.** `openingHeight` is in centimetres, not a share: 140, not 0.56.
- **A piece stands half in a wall.** `x, y` is its middle, not its corner.
- **The house is dark in 3D.** It is night, and no lamp is on. Pick another moment with the date button, or switch Lighting off.
- **The card keeps showing the old house.** `version` was not changed, or it was changed before the files were copied. Copy first, then change it.
- **The card shows the problems itself** when it cannot read a file, in the same words as the build.

## Where to go next

- [format.md](format.md) describes every key: sliding doors and doors with glass, sloping walls under a roof, free shapes, pictures on furniture, solar panels, badges in every detail.
- [`examples/house/`](../examples/house/) is a second made-up house, with models written as Python scripts and pictures on furniture.
- [`examples/starter/`](../examples/starter/) is the folder to copy for your own house, with an AI agent to write it: the preferred way, as the note on top of this page says.
- The [live showcase](https://cerbrus.github.io/house-card/) shows how far this goes.
