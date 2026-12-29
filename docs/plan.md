# Plan

Written on 2026-12-29 and reviewed by the owner the same day: the answers are in [section 5](#5-decisions-and-what-is-still-open) and in [docs/adr/](adr/). No code exists yet; nothing here is built until the owner says go.

Sources: [handoff.md](handoff.md); in the HomeAssistant repo `docs/house-map.md`, `docs/dashboards.md`, ADR-0053 to 0061 and the code in `tools/house-map/`; answers of the HomeAssistant agent; the source and docs of [Easy Floorplan](https://github.com/irori-org/easy-floorplan) 3.5.0; and the three comparable cards in [section 2](#how-comparable-cards-load-their-data).

Contents:

1. [What the map does today](#1-what-the-map-does-today): the checklist the new card is held against
2. [The file format](#2-the-file-format)
3. [Taken over, rewritten, dropped](#3-taken-over-rewritten-dropped)
4. [Steps](#4-steps)
5. [Decisions and what is still open](#5-decisions-and-what-is-still-open)

## 1. What the map does today

Every line is something the new card does as well, unless it is marked **drop** or **ask**. "The card" is Easy Floorplan, "the renderer" is our own 3D code.

### Pointer and touch in 3D

- [ ] Drag turns and tilts. A full width of the map is 220 degrees, a full height 130 degrees; tilt stays between 0 (from the side) and 90 (straight down). A move under 6 px is a tap, not a drag.
- [ ] Before turning, the centre of rotation moves along the line of sight to the height of the floor that is shown.
- [ ] Drag with the middle button, with Shift, or with two fingers moves the view. The centre stays inside the box around the house.
- [ ] Wheel zooms towards the pointer; with Ctrl (a pinch on a touchpad) it zooms faster. Two fingers pinch and move at once. Zoom stays between 0.3 and 10.
- [ ] The view is drawn on fewer pixels while it moves and sharp again 0.2 s later.
- [ ] The cursor is a hand, a closed hand while dragging, and a pointer over something that reacts.
- [ ] A click right after a drag or a pinch does nothing.
- [ ] Tap on a room zooms to it; a tap on the room again, or Escape, goes back to the view from before. Escape without a zoomed room returns to the start view of the floor.
- [ ] Tap on a piece of furniture with an entity runs its action. A piece without an entity lets the tap through to the room it stands in, measured at the place of the piece, not of the pointer.
- [ ] A detail on an outer wall without an entity lets the tap through to what is behind it.
- [ ] Tap on a window with a shutter opens the details of the shutter, also from the other side of the house, and not through a part that the slider has cut away.
- [ ] Only things of the floor that is shown react.
- [ ] Hold (500 ms) runs the hold action. Double tap (within 250 ms) runs the double tap action; a single tap waits for those 250 ms only when a double tap is configured. Neither is armed when nothing is configured for it.
- [ ] A door opens and closes with a tap on its handle, which turns green under the pointer. Doors without a handle (sliding door, cabinet door, a cupboard door seen from inside) react as a whole. A handle that is hidden behind something does not react. On a touch screen the handle is easier to hit.

### Pointer and touch in 2D

- [ ] Tap on a room zooms to it in 0.4 s, a second tap or the zoom-out button goes back. Escape goes back.
- [ ] While zoomed: drag moves the drawing, Ctrl with the wheel and a pinch zoom about the pointer. A plain wheel and one finger on the whole plan scroll the page.
- [ ] Tap and hold on badges, on furniture with an entity and on windows with a shutter, as in 3D.
- [ ] Zooming must be smooth in Firefox beside the sidebar of Home Assistant. Today that takes a picture of the drawing that is moved frame by frame (ADR-0061). The new card reaches it by drawing on a canvas; the measurement is in [step 3](#4-steps).

### Controls

All controls float over the map; the icons are Material Design Icons from Home Assistant. Names stay as they are.

- [ ] **2D, 3D** and the styles, bottom left. In 3D: **Solid** (the start), **Transparent**, **Outline**, **Wireframe**. In 2D: **Normal**, **Outline**.
- [ ] **Zoom in, Zoom out** in steps of 1.5, and **Reset view**, on the right.
- [ ] **Rotate left, Rotate right**: to the next quarter turn.
- [ ] **View cube**, only in 3D: turns with the house. A click on a side looks at that side, Top looks straight down, an upper edge at 45 degrees, an upper corner diagonally at 35 degrees, an upright edge at two sides at eye level. Bottom edges and corners count as the part above them. Dragging the cube turns and tilts. Left and Right are as seen from the street.
- [ ] **Slider**, only in 3D: cuts off the top of the house and picks the floor at once. It follows the pointer without stops. A label (Roof and one per floor) glides in 0.45 s to that floor's fixed height and centres it. The floor that is cut open has the lit label, shows its badges and room names, and reacts to taps. After the view was moved by hand, dragging leaves the view where it is; a label centres it again. Changing floors keeps the angle.
- [ ] **Floor names** in 2D, without Roof. From Roof, 2D opens the top floor and 3D returns to Roof.
- [ ] **Lower walls**, only in Solid, not on Roof: lowers the outer walls between viewer and rooms to half height.
- [ ] **Lighting**, only in Solid and Transparent: sun and lamps on or off.
- [ ] **Time button** above the styles, only with Lighting on: shows "Now" or the chosen moment with a sun or moon, and opens sliders for the time (steps of 5 minutes) and the day, plus "Back to now".
- [ ] **Open doors**, in every 3D style: opens all doors, or closes them when at least one is open.
- [ ] **Reset view**: start view of the floor that is shown, Solid, walls lowered, doors closed, time back to now, the nearest whole turn.
- [ ] A spinner in the middle of the map while Firefox compiles the textures.

### Keyboard and screen readers

- [ ] Every control is a button with a name; switches say on or off, style buttons say which is pressed, the floor labels say which is current, the time button says whether its panel is open.
- [ ] The slider knob is a slider: arrow keys 2%, Page Up and Down 10%, Home and End to the ends. It reads "34% hidden, First floor".
- [ ] In 3D every thing that reacts on the floor that is shown has an invisible button at its place, with its name, that follows it on screen. Tab reaches it, Enter or Space is a tap, the focus ring shows where it is.
- [ ] In 2D badges, rooms with an action, windows with a shutter and furniture with an entity are buttons with a name; Enter or Space is a tap. `+`, `-` and Escape zoom.
- [ ] Hold and double tap need a pointer.
- [ ] The view cube is hidden from screen readers; the rotate buttons do its work.
- [ ] The spinner announces "Loading the textures".
- [ ] With "reduce motion" on: the camera, the slider and the doors jump instead of glide, and the spinner stands still.

### Badges, labels and actions

- [ ] A badge is round with an icon; its label sits on the right, in one size and colour, and shows a name, a value, or both. Values are formatted by Home Assistant.
- [ ] Colour by state: a list of state and colour whose last entry is the fallback, and an entry may change the icon. A simpler on-colour for lights and fans, a fixed colour for plain sensors.
- [ ] Extra readings from attributes behind the state (shutter position, set temperature).
- [ ] A badge that shows a value instead of an icon (the thermostat).
- [ ] State text that hides for certain states (the 3D printer when unavailable). An unavailable entity is dimmed.
- [ ] A badge without an entity shows icon and name and does nothing.
- [ ] A badge on an outer wall only shows from the side that wall faces.
- [ ] In 3D a label hides while it would cover another badge or label; values go before names, and a name also gives way to a room name. Badges and labels are HTML moved with `translate`.
- [ ] Room names in one size, hanging at a set height above the floor in 3D, adjustable per room.
- [ ] On a phone badges and room names are twice as large.
- [ ] Actions: `more-info`, `toggle`, `navigate`, `call-service`, on tap, hold and double tap. Double tap is not configured anywhere today.
- [ ] Two badges pulse on the test page of today, none was seen doing so on the live map. **Ask** in step 6, once the rule of the current card is found.
- [ ] In 2D badges and labels overlap in crowded corners. **Changes**: as many labels as possible stay readable, by turning crowded ones to an angle; variants are shown in step 6.

### What the house shows

- [ ] The four 3D styles as they look now: closed walls with brick outside and wall colour inside, cut tops that show what a wall is made of, the gap in outer walls, hollow chimneys; see-through walls merged into one shape; lines only, with a line on every seam; every edge of every triangle.
- [ ] Lowered walls with inner walls that slope down to them, and everything that hangs on a wall lowered or hidden with it.
- [ ] The cut of the slider: everything above it pressed flat onto it, slanted parts ending where they are at that height, hanging lamps kept.
- [ ] Things that turn see-through while the viewer looks straight at what is behind them.
- [ ] Shutters closed as far as they really are. Furniture with an entity in its on-colour while it runs; for heating the activity counts, not only the state.
- [ ] Lighting: the sun where it stands, from the location in Home Assistant and the compass direction of the front; weaker under clouds; only through the windows of a floor that is cut open; kept out by a closed shutter. Lamps with an entity follow it, others are on from sunset to midnight. A readable night. Shadows of sun and lamps, moving with doors and shutters.
- [ ] Textures as formulas, fading in over half a second once compiled; plain colours until then.
- [ ] Glass that bends what is behind it, privacy foil, a mirror that reflects the room.
- [ ] Doors that swing or slide, with the light through the opening moving along.
- [ ] The 2D style of today: solid fills in the card's tint mixed with the floor colour under them, coloured outlines, walls as one shape at their true thickness, windows as two thin lines, furniture drawn from low to high by its largest surface, shutter position in the window in blue with slats, door swings drawn still. Details on outer walls never show in 2D.
- [ ] **Changes**: a staircase shows all its steps in 2D on both floors it connects, each step a little more see-through than the one before, until the step farthest from that floor is almost invisible. Today the upper floor shows an empty hole.
- [ ] Colours follow the theme of Home Assistant: background and ink of Outline come from the page.
- [ ] The map fills the height of the page under the header.

### Phone and small maps

- [ ] Up to 600 px wide: styles in the top left corner, larger buttons, and the house keeps clear of the slider.
- [ ] Under 450 px wide: "Wireframe" is shortened to "Wire".
- [ ] A touch screen up to 600 px wide or 500 px high: badges and names twice as large. Lamp shadows are smaller on a touch screen.

### Loading and failing

- [ ] The first picture has the floors up to the one the map opens with; the rest is made in idle moments, or at once when it is needed.
- [ ] A change of a shutter or of an entity of a piece rebuilds only what changed.
- [ ] Without WebGL the map shows 2D only.
- [ ] When 3D fails while drawing, the map falls back to 2D and writes the reason to the console. Today the fallback is the card's own 3D; that one is **dropped**.
- [ ] After the graphics card was lost and returned, the map draws again.

### Remembered between visits

Per dashboard path, in the browser:

- [ ] the style, Lower walls, Lighting, which doors are open
- [ ] the view of each floor: turn, tilt, zoom and centre

Not remembered, as today: the floor (the map opens on its start floor), 2D or 3D, and a chosen time.

### Dropped

Not used by the owner's map: the editor, history replay, room scan and room tour, info panels, texts, skins, background images, the card's own 3D view, light glow and sunlight in 2D, floor summaries, position trackers, SVG download, `url` and `fire-dom-event` actions, confirmation prompts.

## 2. The file format

### How comparable cards load their data

| Card | Where the house lives | Models | Lesson |
| --- | --- | --- | --- |
| [homescape](https://github.com/muratozturkdev/homescape) | Home Assistant's storage per user, JSON, in metres | About 250 kinds made in code | A `version` in the file and refusing a newer file is worth copying. Storage per user means every user has an own plan |
| [houseplan-card](https://github.com/Matysh/houseplan-card) | An own integration with storage and a websocket API | A downloadable catalogue of annotated SVG | Fingerprinted addresses for everything fetched. An integration and several version numbers are heavy for one house |
| [ha-diorama](https://github.com/CarlesRojas/ha-diorama) | Inline in the card's configuration | Primitives in code, or glTF reduced to geometry inside the configuration | A model defined once and placed many times. A dashboard is saved in one message of at most 4 MB, so it needs size limits |

None of them loads a house file from `/local`, none has a 2D view next to 3D outside an editor, and none has configurable tap, hold and double tap. So there is no example to follow for our route; the reasons for it are below and in [ADR-0003](adr/0003-load-the-house-from-files-behind-the-login.md).

### Principles

- **JSON, in centimetres**, `x` to the right, `y` towards the street, height upwards: as today, so the conversion moves numbers without recalculating them.
- **Today's data without the card's keys.** Keys that are ours keep their name and meaning (`reveal`, `finishes`, `swing`, `lamps` and the rest of the table in `house-map.md`). Keys that only Easy Floorplan read are dropped. Nothing is renamed for its own sake: every rename is a chance to break the 3D view while porting it.
- **Three kinds of files**, because they change for different reasons:
  - the **house**: floors, walls, openings, rooms, pieces of furniture, lamps, roof, materials. No entity ids
  - the **models**: one or more files, each a list of named models
  - the **devices**: badges, and which entity and actions belong to which piece, opening or lamp
- **Loaded by the card at runtime**, so new furniture needs no new version of the card. The files sit behind the login of Home Assistant: in a media folder, which only hands out files to logged-in users and works from outside the home network too ([ADR-0003](adr/0003-load-the-house-from-files-behind-the-login.md)). Step 1 tests on a real Home Assistant whether JSON is served that way and how a changed file shows without raising a number by hand. The card also takes a plain address and the content itself, so the made-up house and the tests need no Home Assistant.
- **A source folder, combined by a build** ([ADR-0002](adr/0002-json-source-folder-combined-by-a-build.md)): the card reads three result files, people and agents edit many small ones. See [The source folder](#the-source-folder).
- **`format: 1` in every file.** The card refuses a higher number with a clear message on the card, and converts lower ones once there is a 2.
- **A JSON Schema per kind of file** in `schema/`, as the single description of the format. The build turns the schemas into small checking functions that ship in the card. A file that fails shows what is wrong and where, on the card, instead of a half-drawn house. References that point nowhere (a device for a piece that does not exist) are reported the same way.
- **The 2D shape of a piece follows from its model**: the outline of its parts seen from above, sorted by the height of its largest surface. A model may carry a `symbol` of its own where that looks better.
- **What fits only one house becomes data.** The build-up of walls (bricks, wool, studs), the colours of bricks, roof tiles and shutters, the height of door handles and the heights where the slider stops move from constants in the renderer to `materials` and the floors in the house file, with today's values as defaults.

### Card configuration

```yaml
type: custom:house-card
house: media-source://media_source/house/house.json
devices: media-source://media_source/house/devices.json
floor: ground
```

The model file is named in the house file. The exact form of the address follows from the test in step 1.

### The source folder

The house is edited as JSON, one small file per thing, in the repo that owns the house:

```
house/
  house.json              name, size, materials, the list of floors
  floors/ground.json      walls, openings, rooms, furniture and lamps of one floor
  floors/first.json
  devices/ground.json     badges and entities of one floor
  models/seating/sofa.json        one model per file, grouped by theme
  models/stairs/stairs.py         a script, for a model with much repetition
```

A build tool from this repo combines them into the three result files, runs the scripts, checks everything against the schemas and names the source file of every mistake. What a script writes is never edited by hand. The made-up house in `examples/` has the same layout.

### Sketch, with a made-up house

The house, shortened:

```json
{
  "format": 1,
  "name": "Example house",
  "size": [800, 600],
  "wallHeight": 250,
  "front": 180,
  "models": ["models/furniture.json"],
  "materials": {
    "brick": { "color": "#a4553a", "course": 6.5 },
    "outerWall": { "layers": ["brick", "gap", "blocks"] }
  },
  "floors": [
    {
      "id": "ground",
      "name": "Ground floor",
      "short": "Ground",
      "base": 0,
      "storey": 275,
      "walls": [
        { "id": "front", "x1": 0, "y1": 600, "x2": 800, "y2": 600, "thickness": 30 },
        { "id": "hall", "x1": 300, "y1": 0, "x2": 300, "y2": 600, "thickness": 10 }
      ],
      "openings": [
        { "id": "front-window", "type": "window", "x": 550, "y": 600, "length": 180, "angle": 0, "sill": 0.32, "openingHeight": 0.56, "shutter": true },
        { "id": "hall-door", "type": "door", "x": 300, "y": 200, "length": 83, "angle": 90, "swing": { "hinge": 1, "side": -1 } }
      ],
      "areas": [
        { "id": "living", "name": "Living room", "points": [[305, 15], [785, 15], [785, 585], [305, 585]], "color": "#c9a877", "texture": "planks" }
      ],
      "furniture": [
        { "id": "sofa", "type": "sofa", "x": 700, "y": 300, "angle": 270, "color": "#5b6c7d" },
        { "id": "floor-lamp", "type": "floor-lamp", "x": 760, "y": 560, "lamp": "corner" }
      ],
      "lamps": [
        { "id": "corner", "at": [760, 560, 150], "color": "#ffd9a0", "power": 1, "reach": 350 }
      ]
    }
  ],
  "roof": { "type": "gable", "ridge": "x", "pitch": 40 }
}
```

A model file:

```json
{
  "format": 1,
  "models": {
    "floor-lamp": {
      "size": { "width": 30, "depth": 30, "height": 160 },
      "parts": [
        { "cylinder": { "radius": 12, "height": 2 }, "color": "#333333" },
        { "cylinder": { "radius": 1.5, "height": 130 }, "position": [0, 0, 2], "color": "#333333" },
        { "cylinder": { "radius": 14, "height": 26 }, "position": [0, 0, 132], "taper": 0.7, "glow": true }
      ],
      "symbol": [{ "circle": [0, 0, 14] }]
    }
  }
}
```

The devices:

```json
{
  "format": 1,
  "lighting": { "clouds": "weather.example" },
  "badges": [
    {
      "id": "thermostat",
      "floor": "ground",
      "at": [310, 400, 150],
      "entity": "climate.example",
      "icon": "mdi:thermostat",
      "content": "value",
      "attribute": "current_temperature",
      "readings": [{ "attribute": "temperature" }],
      "tap_action": { "action": "more-info" }
    }
  ],
  "furniture": {
    "floor-lamp": { "entity": "light.example_corner", "activeColor": "#ffd54a", "tap_action": { "action": "toggle" }, "hold_action": { "action": "more-info" } }
  },
  "openings": {
    "front-window": { "shutter": "cover.example_front", "tap_action": { "action": "more-info" } }
  },
  "lamps": {
    "corner": { "entity": "light.example_corner" }
  }
}
```

Actions have the names and shape Home Assistant uses on its own cards (`tap_action`, `hold_action`, `double_tap_action`).

The made-up house gets two floors and a roof, an inner and an outer door, a window with a shutter, a staircase, a lamp with and one without an entity, and one piece of each kind of model part, so the tests touch everything the format can say. The sketch above fixes the direction; the exact keys are settled in step 2, in the schema.

### Importing

- **From today's map**: a converter in this repo reads the current `config.json` and `models.json` and writes a source folder, once. The HomeAssistant agent runs it on the real house; this repo only tests it on a made-up house in the old format. It reports every key it does not know instead of dropping it, and a check compares old and new number by number, without rounding.
- **glTF**: not in version 1. Outline and the cut walls need our own shapes. The format leaves room for a model with a `gltf` address later.
- **XML**: not planned; nothing reads it more easily than JSON.

## 3. Taken over, rewritten, dropped

Files of the HomeAssistant repo, under `tools/house-map/`. "Taken over" means copied into this repo, converted to TypeScript ([ADR-0004](adr/0004-typescript-for-all-code.md)) and otherwise changed only where the input or the surroundings differ; the original stays where it is until the new card is approved. The picture comparison of step 4 guards the conversion.

| File | Lines | What happens | Why |
| --- | --- | --- | --- |
| `src/view.js` | 1,078 | Taken over | Scene, shaders, cropping, hit testing: the result of ADR-0055 and 0058, and independent of the card already |
| `src/light.js`, `src/sun.js` | 296 | Taken over | Same |
| `src/swing.js` | 81 | Taken over | Same |
| `src/sketch.js` | 417 | Taken over | Same |
| `src/section.js` | 153 | Taken over, constants become data | The build-up of walls and the stud positions fit one house |
| `src/house.js` | 1,222 | Taken over, input changed | Reads the new format; the models come from the loaded files instead of the bundle; colours and sizes of this house become data. `cutsOf` and `surfaceOf` also feed 2D |
| `src/cube.js` | 92 | Taken over | Independent already |
| `src/orbit.js` | 1,132 | Rewritten | A third of it hooks into the card. The camera, gestures, slider, time, doors, memory and label hiding are taken over into a card of our own; the hooks, the overrides and the stylesheet against the card's class names go |
| `src/plan.js` | 212 | Dropped | It corrects the card's SVG and swaps in a picture of it. A canvas drawing of our own needs neither |
| Easy Floorplan 3.5.0 | bundle | Dropped, rebuilt in small | Badges, labels, actions, 2D drawing, 2D zoom, floor and style buttons. Its 2D look is matched. Its symbols for `chair` and `sofa` are not taken over: they follow from our own models like every other piece, unless the owner prefers the card's in the side-by-side of step 3 |
| `house.py`, `models/*.py`, `ground-floor.json` | 3,300 | Stay in the HomeAssistant repo | They are the house. After the one-time conversion the JSON source folder replaces them, and Python stays only for models with much repetition |
| `build/config.json`, `build/models.json` | generated | Input of the converter | See Importing |
| `check.mjs`, `check.txt` | 296 | Approach and list kept, script rewritten | A text file of what the map does, compared as a diff, catches what pictures miss. It reads internals of the card and of `orbit.js`; the new card gets a small test interface instead. The two "hook is gone" tests go; "without WebGL it shows 2D" comes |
| `perf.mjs` | 89 | Taken over | Time to first picture, blocks, time per frame per floor and style. Extended with the 2D zoom |
| `stage.mjs` | 63 | Rewritten | The test page gets the shape of Home Assistant: a sidebar, a clipped `ha-card`, icons as SVG, fake entities of the made-up house |
| `render.mjs` | 23 | Taken over | Pictures from any angle, used for the comparison |
| `demo/` | | Stays, for later | It films the current map. Moving it to the new card comes after approval |

New in this repo: the card itself (configuration, loading, errors), the 2D drawing on a canvas, badges and labels, actions, the schemas, the build tool for a source folder, the converter, the made-up house, and the comparison tools.

## 4. Steps

Each step ends with something the owner can look at, and nothing goes to Home Assistant before step 8. Pictures and files of the real house are made by the HomeAssistant agent and stay outside this repo; the tools here take paths as arguments.

**How the result is compared with the current map**

- **Pictures**: the same list of views (floor, style, angle, time) is rendered by the current map and by the new card, and the two are compared pixel by pixel into a page with old, new and difference side by side. For 3D the aim is no difference; for 2D the aim is the owner's eye, since the drawing is new.
- **Behaviour**: the text check runs the same list of taps, badges, slider stops and cube clicks on both, and the two outputs are compared.
- **Data**: the converter's number-by-number check.
- **Speed**: `perf` on both, on the owner's laptop; and for the 2D zoom the installed Firefox with an empty profile, beside a sidebar, counting the frames that reach the screen.

| Step | What is made | To look at |
| --- | --- | --- |
| 1. Skeleton | Build, tests, the card registering itself, loading files, showing errors on the card, the Home Assistant-shaped test page. A test file behind the login on the real Home Assistant, placed by the HomeAssistant agent after a go | The test page with the card saying which house it loaded, and what a broken file looks like; the answer whether files behind the login work |
| 2. Format | Schemas, the build tool, the made-up house as a source folder, the converter with its check | The made-up house as files; the converter's report on the real house, run by the HomeAssistant agent |
| 3. 2D | The canvas drawing in the style of today, zoom to a room, drag, pinch, floors, Normal and Outline, the fading stairs | Side by side with today's 2D per floor; the frame count of the zoom in the owner's Firefox |
| 4. 3D picture | The renderer taken over and reading the new format, all four styles, lighting, textures | The picture comparison per floor and style |
| 5. 3D controls | Camera, slider, cube, lower walls, time, doors, reset, memory | The test page to try by hand; the behaviour check |
| 6. Devices | Badges, labels, label hiding in 3D and angled labels in 2D, actions with tap, hold and double tap, live state of shutters, furniture and lamps | The test page with fake entities that can be switched; variants of the crowded 2D corners |
| 7. Everything else | Keyboard and screen reader, phone layout, without WebGL, reduce motion, lost graphics card | Phone-sized pictures; a walk through the list of section 1, every line ticked or explained |
| 8. Trial | After a go: the HomeAssistant agent puts the card on a second dashboard next to the live one | The real house on the real Home Assistant, on laptop and phone |
| 9. Switch | After approval: the House dashboard moves to the new card, Easy Floorplan and the old renderer are removed by the HomeAssistant agent | |

2D comes before 3D because it is new work, it is where the lag was, and it shows early whether the format carries a whole house. Steps 4 and 5 are moving and converting code that works.

## 5. Decisions and what is still open

Decided by the owner on 2026-12-29:

| Subject | Decision | Where |
| --- | --- | --- |
| Who does what | This session builds the card. The HomeAssistant agent keeps the house data, runs the converter and the build on the real house, and publishes to Home Assistant | [ADR-0001](adr/0001-card-here-house-data-with-the-homeassistant-agent.md) |
| Source of the house | JSON in a source folder with one file per model, Python only for repetition, combined by a build | [ADR-0002](adr/0002-json-source-folder-combined-by-a-build.md) |
| Where the files live | Behind the login of Home Assistant, tested in step 1 | [ADR-0003](adr/0003-load-the-house-from-files-behind-the-login.md) |
| Language | All TypeScript, the taken-over renderer included | [ADR-0004](adr/0004-typescript-for-all-code.md) |
| Angled walls, other roofs | Not in version 1; a house file with them is refused with a clear message | [ADR-0005](adr/0005-straight-walls-and-a-gable-roof-in-version-1.md) |
| Stairs in 2D | All steps on both floors, fading step by step towards the far end | Section 1, step 3 |
| Symbols of chair and sofa | From our own models | Section 3, step 3 |
| Crowded labels in 2D | Keep as many as possible, turned to an angle where they collide | Section 1, step 6 |

Not asked, the recommendation is followed; say so when one should be different:

- **Limits of the shaders** (26 lamps, 16 doors, 4 ramps) stay; a house that exceeds them is reported.
- **Hold and double tap from the keyboard** stay impossible, as today. Every hold action in use is "details".
- **Remembering the floor and 2D or 3D** between visits: not remembered, as today.
- **Language of the controls**: English only.
- **Publishing**: nothing is made public, released or put on the Marketplace without a separate question. A licence is chosen at that moment.

Still open, each asked at its step with something to look at:

1. **Files behind the login** (step 1): if Home Assistant does not serve JSON from a media folder to the card, the owner chooses again between the routes in ADR-0003.
2. **The fading stairs** (step 3): how fast the steps fade, and whether the reading of the owner's wish is right: on the lower floor the top step is the faint one, on the upper floor the bottom step.
3. **Chair and sofa** (step 3): our own shape or the card's, side by side.
4. **Angled labels** (step 6): the angle, and what happens to a label that still collides.
5. **The pulsing badges** (step 6): keep or drop, once the rule of the current card is known.
