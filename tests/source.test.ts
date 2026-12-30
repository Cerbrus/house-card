import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { pretty } from "../tools/lib/pretty.ts";
import { readSource } from "../tools/lib/source.ts";

const EXAMPLE = fileURLToPath(new URL("../examples/house", import.meta.url));
const made: string[] = [];

function changed(change: (folder: string) => void) {
  const folder = mkdtempSync(join(tmpdir(), "house-card-"));
  made.push(folder);
  cpSync(EXAMPLE, folder, { recursive: true });
  change(folder);
  return readSource(folder);
}

const edit = (path: string, change: (content: any) => void) => {
  const content = JSON.parse(readFileSync(path, "utf8"));
  change(content);
  writeFileSync(path, JSON.stringify(content));
};

afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe("a source folder", () => {
  it("combines the example into a house, its models and its devices", () => {
    const { house, models, devices, problems } = readSource(EXAMPLE);
    expect(problems).toEqual([]);
    expect(house.floors.map(({ id }) => id)).toEqual(["ground", "first", "whole"]);
    expect(house.models).toEqual(["models.json"]);
    expect(Object.keys(models.models).sort()).toEqual(["bookcase", "crate", "floor-lamp", "sofa", "stairs", "vase"]);
    expect(models.models.stairs?.parts).toHaveLength(15);
    expect(Object.keys(devices.floors ?? {})).toEqual(["ground"]);
  });

  it("names the source file of a mistake", () => {
    const { problems } = changed((folder) => {
      edit(join(folder, "floors/first.json"), (floor) => (floor.walls[2].thickness = "30"));
      edit(join(folder, "models/seating/sofa.json"), (model) => (model.parts[0].colour = "#fff"));
      edit(join(folder, "devices/ground.json"), (devices) => delete devices.badges[1].icon);
      edit(join(folder, "house.json"), (house) => (house.wallHeigth = 250));
    });
    expect(problems).toEqual([
      "floors/first.json: walls/2/thickness must be number",
      'house.json: the file has an unknown key "wallHeigth"',
      'models/seating/sofa.json: parts/0 has an unknown key "colour"',
      'devices/ground.json: badges/1 misses "icon"',
    ]);
  });

  it("reports a floor without a file, a file with another id, and invalid JSON", () => {
    expect(changed((folder) => rmSync(join(folder, "floors/first.json"))).problems).toEqual(["floors/first.json: cannot be read (does not exist)"]);
    expect(changed((folder) => edit(join(folder, "floors/first.json"), (floor) => (floor.id = "second"))).problems).toEqual(['floors/first.json: its "id" must be "first"']);
    expect(changed((folder) => writeFileSync(join(folder, "devices.json"), "{ not json")).problems).toEqual(["devices.json: cannot be read (is not valid JSON)"]);
  });

  it("reports a model that exists twice, and a script that fails", () => {
    expect(changed((folder) => cpSync(join(folder, "models/seating/sofa.json"), join(folder, "models/storage/sofa.json"))).problems).toEqual(['models/storage/sofa.json: model "sofa" exists already in models/seating/sofa.json']);
    const { problems } = changed((folder) => writeFileSync(join(folder, "models/stairs/stairs.py"), "raise SystemExit('no steps')"));
    expect(problems[0]).toMatch(/^models\/stairs\/stairs\.py: failed \(/);
  });

  it("takes a floor and its devices from a folder of files, and leaves notes out", () => {
    const { house, devices, problems } = changed((folder) => {
      const { walls, furniture, ...rest } = JSON.parse(readFileSync(join(folder, "floors/ground.json"), "utf8"));
      rmSync(join(folder, "floors/ground.json"));
      mkdirSync(join(folder, "floors/ground/furniture"), { recursive: true });
      writeFileSync(join(folder, "floors/ground/floor.json"), JSON.stringify({ ...rest, note: "measured in March" }));
      writeFileSync(join(folder, "floors/ground/walls.json"), JSON.stringify({ walls: walls.map((wall: object) => ({ ...wall, note: "from the drawing" })) }));
      writeFileSync(join(folder, "floors/ground/furniture/hall.json"), JSON.stringify({ furniture: furniture.slice(0, 1) }));
      writeFileSync(join(folder, "floors/ground/furniture/living.json"), JSON.stringify({ furniture: furniture.slice(1) }));
      edit(join(folder, "models/seating/sofa.json"), (model) => (model.parts[0].note = "seat"));
    });
    expect(problems).toEqual([]);
    expect(house.floors[0]).toEqual(readSource(EXAMPLE).house.floors[0]);
    expect(devices).toEqual(readSource(EXAMPLE).devices);
    expect(JSON.stringify(house)).not.toContain("note");
  });

  it("names the folder of a mistake, and a key that two files of a floor set", () => {
    const { problems } = changed((folder) => {
      const floor = JSON.parse(readFileSync(join(folder, "floors/first.json"), "utf8"));
      rmSync(join(folder, "floors/first.json"));
      mkdirSync(join(folder, "floors/first"));
      writeFileSync(join(folder, "floors/first/a.json"), JSON.stringify({ ...floor, base: "275" }));
      writeFileSync(join(folder, "floors/first/b.json"), JSON.stringify({ name: "Upstairs" }));
    });
    expect(problems).toEqual(['floors/first/b.json: "name" is set in another file of floors/first already']);
  });

  it("reports what points nowhere", () => {
    const { problems } = changed((folder) => edit(join(folder, "floors/ground.json"), (floor) => (floor.furniture[3].lamp = "ceiling")));
    expect(problems).toEqual(['floor "ground": furniture "floor-lamp" belongs to lamp "ceiling", which does not exist']);
  });
});

describe("pretty", () => {
  it("keeps short things on one line and reads back the same", () => {
    const value = { id: "a", at: [1, 2.5, -3], text: 'a "quoted", colon: text', nested: { empty: {}, list: [] }, long: Array.from({ length: 60 }, (_, at) => [at, at * 1.5]) };
    const text = pretty(value);
    expect(JSON.parse(text)).toEqual(value);
    expect(text).toContain('"at": [1, 2.5, -3]');
    expect(text.split("\n").length).toBeLessThan(20);
    expect(Math.max(...text.split("\n").map((line) => line.length))).toBeLessThanOrEqual(110);
  });
});
