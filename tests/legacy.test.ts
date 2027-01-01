import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { rendererConfig } from "../src/space/legacy.ts";
import { readSource } from "../tools/lib/source.ts";

const folder = (name: string) => fileURLToPath(new URL(`../examples/${name}`, import.meta.url));

describe("what the renderer gets", () => {
  it.each(["house", "tutorial", "starter"])("the example %s builds without problems", (name) => {
    expect(readSource(folder(name)).problems).toEqual([]);
  });

  it("fills in what a small house leaves out", () => {
    const { house, models: { models } } = readSource(folder("starter"));
    const [ground, whole] = house.floors;
    const config = rendererConfig({ house: { ...house, floors: [{ ...ground!, base: undefined, furniture: [{ id: "sideboard", type: "sideboard", x: 330, y: 70 }] }, whole!] }, models });
    expect(config.floors[0]).toMatchObject({ base: 0, furniture: [{ w: 160, h: 45 }] });
    expect(config.floors[1]).toMatchObject({ height: 275 + 220 + 12 + 6, roof: { overhang: 20, thickness: 12, courses: 10 } });
  });
});
