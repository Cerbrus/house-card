import { describe, expect, it } from "vitest";
import type { HouseFile, Model } from "../src/format.ts";
import { referenceProblems } from "../src/references.ts";

const house: HouseFile = { format: 1, width: 100, height: 100, wallHeight: 250, floors: [{ id: "ground", name: "Ground" }] };
const pyramid = { points: [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0, 5, 5, 8], triangles: [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4], quads: [3, 2, 1, 0] };
const modelsOf = (parts: unknown[]) => ({ thing: { size: { width: 10, depth: 10, height: 8 }, parts } }) as Record<string, Model>;
const modelOf = (part: unknown) => modelsOf([part]);

describe("meshes and prints in a model", () => {
  it("accepts a closed mesh with a flat and a round print", () => {
    const prints = [{ image: "logo.svg", at: [0, 0, 0], across: [10, 0, 0], up: [0, 0, 8], area: [0, 0, 0.5, 1] }, { image: "band.png", at: [5, 5, 0], axis: [0, 0, 8] }];
    expect(referenceProblems(house, modelOf({ mesh: pyramid, prints }))).toEqual([]);
  });

  it("names a point that is missing, also inside a repeated part", () => {
    const broken = { ...pyramid, triangles: [0, 1, 9] };
    expect(referenceProblems(house, modelOf({ repeat: 2, step: [20, 0, 0], part: { mesh: broken } }))).toEqual(['model "thing", part 1: the mesh names a point that does not exist']);
  });

  it("wants whole points, whole faces and at least one face", () => {
    expect(referenceProblems(house, modelOf({ mesh: { points: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3], triangles: [0, 1] } }))).toEqual([
      'model "thing", part 1: the points of the mesh are not a list of x, y, z',
      'model "thing", part 1: the triangles of a mesh come in threes and its quads in fours',
    ]);
    expect(referenceProblems(house, modelOf({ mesh: { points: pyramid.points } }))).toEqual(['model "thing", part 1: the mesh has no triangles and no quads']);
  });

  it("refuses a print that is neither flat nor round, another kind of file and an area outside the image", () => {
    const prints = [{ image: "logo.gif", at: [0, 0, 0], across: [10, 0, 0], area: [0, 0, 1.5, 1] }];
    expect(referenceProblems(house, modelOf({ box: [10, 10, 8], prints }))).toEqual([
      'model "thing", part 1: the image "logo.gif" is not a PNG, WebP or SVG file in the folder of the house or a folder below it',
      'model "thing", part 1: a print has either "across" and "up", or "axis"',
      'model "thing", part 1: the area of a print is in shares of the image, from 0 to 1',
    ]);
  });

  it("takes an image in a folder below the house, and none outside it", () => {
    const printed = (image: string) => modelOf({ box: [10, 10, 8], prints: [{ image, at: [0, 0, 0], across: [10, 0, 0], up: [0, 0, 8] }] });
    expect(referenceProblems(house, printed("textures/label.svg"))).toEqual([]);
    for (const image of ["../label.svg", "/label.svg", "https://example.org/label.svg", "textures\\label.svg"]) expect(referenceProblems(house, printed(image))).toHaveLength(1);
  });

  it("counts the images of all models together", () => {
    const parts = Array.from({ length: 17 }, (_, at) => ({ box: [1, 1, 1], prints: [{ image: `${at}.png`, at: [0, 0, 0], axis: [0, 0, 1] }] }));
    expect(referenceProblems(house, modelsOf(parts))).toEqual(["the models use 17 images, and the card holds at most 16"]);
  });
});
