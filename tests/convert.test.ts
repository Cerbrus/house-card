import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { convert, differences } from "../tools/lib/convert.ts";
import { pretty } from "../tools/lib/pretty.ts";
import { readSource } from "../tools/lib/source.ts";

const old = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/old/${name}`, import.meta.url), "utf8"));
const made: string[] = [];

function written(files: Record<string, unknown>) {
  const folder = mkdtempSync(join(tmpdir(), "house-card-"));
  made.push(folder);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), pretty(content));
  }
  return readSource(folder);
}

afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe("convert", () => {
  it("writes a source folder that the build accepts and that holds every value", () => {
    const { files, report } = convert(old("config.json"), old("models.json"), { table: "tables" });
    expect(Object.keys(files).sort()).toEqual(["devices.json", "devices/only.json", "floors/only.json", "house.json", "models/chair.json", "models/lamp.json", "models/tables/table.json"]);
    const source = written(files);
    expect(source.problems).toEqual([]);
    expect(differences(old("config.json"), old("models.json"), source)).toEqual([]);
    expect(report).toContain("dropped items.kind (2x)");
    expect(report).toContain('model "chair" comes from the old card\'s own symbol: its 3D shape is kept, its 2D symbol is not');
  });

  it("moves entities and actions to the devices, and keeps the rest in place", () => {
    const { files } = convert(old("config.json"), old("models.json"));
    expect(files["house.json"]).toEqual({ format: 1, width: 400, height: 300, wallHeight: 250, wallOpacity: 0.35, rotation: 270, lighting: { front: 90 }, floor: "only", floors: ["only"] });
    expect(files["devices.json"]).toEqual({ format: 1, lighting: { clouds: "weather.old_example" } });
    const floor = files["floors/only.json"] as any;
    expect(floor.openings[0]).toEqual({ id: "o1", type: "window", x: 200, y: 0, length: 120.75, angle: 0, motion: "fixed", sill: 0.32, openingHeight: 0.56, shutterOffset: 14 });
    expect(floor.furniture[1]).toEqual({ id: "f2", type: "lamp", x: 350.5, y: 250, w: 30, h: 30, height3d: 160, color: "#333333", elevation: { from: 0 }, lamp: "l1" });
    expect(floor.areas[0].labelSize).toBe(14);
    const devices = files["devices/only.json"] as any;
    expect(devices.furniture).toEqual({ f2: { entity: "light.old_example", activeColor: "#ffd54a", tap_action: { action: "toggle" }, hold_action: { action: "more-info" } } });
    expect(devices.openings).toEqual({ o1: { shutterEntity: "cover.old_example", tap_action: { action: "more-info" } } });
    expect(devices.lamps).toEqual({ l1: { entity: "light.old_example" } });
    expect(devices.badges[0].hideStateMatch).toBe("unavailable");
    expect(devices.badges[1]).toEqual({ id: "i2", x: 50, y: 50, elevation: { from: 100 }, icon: "mdi:hub", name: "Hub", size: 34, showState: false, labelSize: 12 });
  });

  it("adds extra keys to the house, such as the materials the old renderer had in its code", () => {
    const extra = { name: "Old house", materials: { studs: { from: 4, second: 24, every: 33.3 }, pipeStuds: [0, 21, 49] } };
    const { files } = convert(old("config.json"), old("models.json"), {}, extra);
    expect((files["house.json"] as any).materials).toEqual(extra.materials);
    const source = written(files);
    expect(source.problems).toEqual([]);
    expect(differences(old("config.json"), old("models.json"), source, extra)).toEqual([]);
    expect(differences(old("config.json"), old("models.json"), source)).toHaveLength(1);
  });

  it("carries a 2D symbol only when it is more than a rectangle", () => {
    const { files } = convert(old("config.json"), old("models.json"));
    expect((files["models/lamp.json"] as any).symbol).toEqual([{ circle: [15, 15, 14], role: "body" }]);
    expect((files["models/table.json"] as any).symbol).toBeUndefined();
    expect(files["models/unused.json"]).toBeUndefined();
  });

  it("notices values that swapped places or changed order", () => {
    const { files } = convert(old("config.json"), old("models.json"));
    const floor = files["floors/only.json"] as any;
    [floor.walls[0].x2, floor.walls[0].y2] = [floor.walls[0].y2, floor.walls[0].x2];
    floor.furniture.reverse();
    floor.areas[0].points.reverse();
    expect(differences(old("config.json"), old("models.json"), written(files))).toEqual([
      'floor "only": walls "w1": lost x2=400, y2=0; gained x2=0, y2=400',
      'floor "only": areas "a1": lost points[0].y=15, points[1].y=15, points[2].y=285, points[3].y=285; gained points[0].y=285, points[1].y=285, points[2].y=15, points[3].y=15',
      'floor "only": the furniture are in another order',
    ]);
  });

  it("notices a value that changed on the way", () => {
    const { files } = convert(old("config.json"), old("models.json"));
    (files["floors/only.json"] as any).walls[0].thickness = 30;
    (files["models/lamp.json"] as any).parts[0].cylinder.height = 130;
    delete (files["devices/only.json"] as any).lamps;
    expect(differences(old("config.json"), old("models.json"), written(files))).toEqual([
      'floor "only": walls "w1": lost thickness=30.5; gained thickness=30',
      'floor "only": lamps "l1": lost entity="light.old_example"',
      'model "lamp": lost parts[0].cylinder.height=130.5; gained parts[0].cylinder.height=130',
    ]);
  });
});
