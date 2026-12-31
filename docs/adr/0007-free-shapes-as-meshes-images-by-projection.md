# ADR-0007: Free shapes are meshes, images are laid on by projection

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

A part of a model could only be a box, cylinder, disc, extrusion, profile or cushion, with one colour or one calculated texture. Round things such as a helmet came out faceted, and lettering, buttons and pictures could only be built from many small raised boxes. The owner asked for free shapes and images, on the condition that a house without them looks and loads exactly as before.

The renderer draws the whole house from a few large buffers with one material, and builds shadows, the cut of the slider, moving doors and the outline styles from the same buffers.

## Decision

- **A `mesh` part**: points and faces in the model file. The card works out smooth normals itself, with a crease angle, and writes the faces into the same buffers as every other part. Outline gets the silhouette, sharp and open edges of a mesh; Wireframe shows all its triangles, like any other part (changed on 2026-12-31 at the owner's request: Wireframe first showed only those edges too).
- **`prints` on a part**: an image is not mapped with a coordinate per corner but projected: flat from a rectangle, or around an axis. Each placed print is one column of numbers in a small data texture; the texture code of the face points at it. All images live in one texture array with mipmaps.
- The shader that reads prints is only compiled for a house that has prints.

## Alternatives considered

- **A coordinate per corner (UV)**: the usual way, and needed for a picture that wraps freely around an irregular shape. It needs two more numbers on every corner of the whole house, or a second set of buffers and materials through walls, storeys, shadows and styles. The generator would have to unwrap every shape. The round print covers what was asked for: figures around a helmet, stripes around sleeves and boot shafts.
- **A separate material and buffers for meshes**: keeps the main shader untouched for every house, at the price of doing shadows, the slider, doors and the four styles twice.
- **One atlas image**: one sampler too, but neighbours bleed into each other in small mipmaps. Layers of a texture array do not.
- **glTF or another model format**: a second loader and material model beside the house format, for shapes that a script writes anyway.

## Consequences

- A house without meshes and prints compiles the same shaders and draws the same pictures as before: 44 views of a full house, drawn before and after, are equal to the pixel, except the minute of a clock.
- A mesh costs what its triangles cost; it is not instanced, like all furniture.
- Images take video memory: layers times size squared times 4 bytes, plus a third for mipmaps; four images of 1024 px are 22 MB. The array is as large as the largest image and has one layer per image.
- A print cannot follow a shape that folds back on itself within one projection. If that is ever needed, a list of coordinates per corner can be added to `mesh` without changing what exists.
- The format stays `1`: the new keys are optional. An older card refuses a file that has them, as with every new key.
