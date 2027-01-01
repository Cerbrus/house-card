# Changelog

What changed for the person who looks at the map, newest first. A release takes its notes from its section here.

## 0.2.9

- A roof that stands straight on the top floor, without an attic, is closed at both ends with a brick gable; it was open there.

## 0.2.8

- The top floor of a house without an attic is cut open near its ceiling and no longer at knee height, so a table there keeps its top.
- A house with one storey shows its roof: choosing the roof on the slider no longer fails, and such a house can open on it.
- A roof is drawn when the house leaves out its number of tile rows or its own height; the card works them out.
- A floor without `base` and a piece of furniture without `w` and `h` are drawn: the ground level and the size of the model are taken.
- A house with nothing to tap no longer writes an error to the log of the browser.
- New: a tutorial that builds a first house step by step, and a description of every key of the house files.

## 0.2.7

- Nothing changes on the map. The page of the card has a button that opens it in the Marketplace.

## 0.2.6

- A lamp goes on and off at once, and no longer fades in and out.

## 0.2.5

- A lamp can give its colour as a colour temperature (`kelvin`, such as 2700 or 4000) instead of a colour.
- After a look at Outline the stairs no longer keep their lines in the other appearances.
- Every lamp can be switched. A lamp without an entity shows a small marker: a tap on it, or on its fixture, turns it on or off in the card you are looking at, until the page is loaded again. Until then it is on in the evening, as before. Lamps on one wall switch (`switch` in the house file) go together.
- The icon of a playing media player no longer pulses and the icon of a running fan no longer spins: its colour shows that it is on.

## 0.2.4

- A steep `profile` part that ends in one highest point, such as a triangle, is no longer drawn inside out.

## 0.2.3

- Wireframe shows the triangles of a free shape, as it does for every other part, and no longer only its outline.
- A floor without walls, areas and furniture no longer stops the card.

## 0.2.2

- An image of a print can lie in a folder below the house file, such as `textures/label.svg`. A source folder keeps it at that same path; the fixed folder `images/` is gone.
- A print can be mirrored with `mirror`, so a left and a right thing share one drawing.

## 0.2.1

- Round parts (`cylinder` and `disc`) are shaded smooth around their side, without visible facets.

## 0.2.0

- A model can have a free shape: a `mesh` of points and faces, shaded smooth, for round and organic things.
- A part can carry images (`prints`): flat, as on the front of a box, or around an axis, as a band around a vase. PNG, WebP and SVG.
- A model can have a readable `name`.
- An image that cannot be read leaves the part in its own colour and shows a notice on the card.
- A house without a whole-house floor and roof opens in 2D with a notice, instead of failing in 3D.

## 0.1.13

- In 2D a label that has no room to the right or left of its badge goes below or above it, so it no longer lies under a neighbouring badge.

## 0.1.12

- No change to the card. The page of the card in the Marketplace has a picture and says what the card does and how to install it.

## 0.1.11

- On a phone held upright, 2D opens with the street side at the bottom instead of turned a quarter, so a deep house is drawn more than twice as large.
- A label that would run past the right edge of the card moves to the left of its badge, and a badge stays inside the card.
- A phone on its side: the buttons sit in one row at the bottom, so every floor can be tapped in 2D and the slider keeps its height in 3D.
- On a very narrow phone the style buttons stay on one row, so the Roof label no longer lies over them.

## 0.1.10

- New layout on a phone: the buttons sit in two rows at the bottom instead of a column on the right, so the map is larger. In 2D the plan uses the full width again.

## 0.1.9

- Dragging the floor slider no longer selects the names of the floors.

## 0.1.8

- Six new textures in 3D: `stone`, `quartz`, `slate`, `ash` (black wood), `doormat` and `wide-tiles` (wall tiles in rows of 30 cm).
- A clock in a model can show the time: parts with the texture `digit` are its segments. It follows the time slider, and the map redraws at every full minute.

## 0.1.7

- Furniture with a wood texture is filled mostly in its own colour in 2D, so a board on grey tiles looks like wood.
- A piece whose middle lies in a wall, such as a window sill, takes the floor colour of the room it touches instead of the background.
- A sliding door is drawn on its rail, beside the wall, and moves along it when opened; a tap on the door itself opens and closes it.

## 0.1.6

- A label that would cover another badge or label moves to the left of its own badge when there is room, and keeps its side while that side is free.
- Badges that would lie on each other are set above each other in the order of their height, at least a whole badge apart.
- Raised parts of furniture show from 3 cm thick, so a chair gets its back.

## 0.1.5

- In 2D only badges that would lie on another badge move up by their height; all others stay where their device is.
- The badge or label under the pointer comes to the front.
- Labels are level again instead of slanted.
- Furniture without its own symbol shows the outline of what rises above its largest surface: a sofa gets its back, arms and cushions.
- Rotate left and Rotate right in 2D.
- The icon of a running fan spins, the icon of a playing media player pulses.
- The house file takes `materials`: where the studs of its walls stand. The converter adds them with `--extra`.

## 0.1.4

- Shutters in 2D are drawn on the outside of their window, where they hang.
- Windows in one line that share a shutter are drawn as one shutter with two marks.
- New `version` in the card's configuration: it renews the address of the house files, so a changed house shows at the first load. The build of a house prints the value.

## 0.1.3

- The line on the stairs ends at the base of its arrowhead, and both are opaque.

## 0.1.2

- The line on the stairs is one rounded curve from the first step to the last, with the arrow pointing upstairs.
- Labels and values in badges use the font of Home Assistant.
- Shutters in 2D have two marks.

## 0.1.1

- Badges, icons, labels and room names look as they did in the old map: every badge has its own size again and scales with the map, the border has the colour of the badge, icons are dark on a colour.
- A badge is yellow while its entity is active and has no colour of its own; heating counts as active by its mode. `color` no longer paints a badge.
- Stairs in 2D are filled in the colour of their steps, fade towards the far end, and have an arrow that points upstairs.
- An opened door in 2D closes by a tap on its leaf, and the pointer turns into a hand over what reacts.
- The time button in 3D lines up with the view buttons, and the card fills a panel view to its bottom.
- The converter keeps `size` and `labelSize`.

## 0.1.0

First release.

- A house in 2D on a canvas: rooms, walls at true thickness, windows, doors, shutters, furniture, stairs that show on both floors they connect. Tap a room to zoom, drag, pinch, floors, Normal and Outline.
- The same house in 3D: Solid, Transparent, Outline and Wireframe, sun and lamps, the slider that cuts the house and picks the floor, view cube, Lower walls, Lighting with a time panel, doors that open, Reset view. Style, switches and views are remembered.
- Devices as badges with labels; badges, furniture and shuttered windows act on tap, hold and double tap.
- Doors open and close by a tap in 2D as well.
- Everything in reach of the keyboard, a phone layout, and 2D when WebGL is missing.
- The house is a folder of JSON files, checked against schemas, with a converter from the map of Easy Floorplan and the old renderer.
