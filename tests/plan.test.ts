import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Furniture, Model, Opening, Wall } from "../src/format.ts";
import { mix, rgb } from "../src/plan/colour.ts";
import { centroid, cutsOf, inside } from "../src/plan/geometry.ts";
import { outlinesOf, stepsOf, surfaceOf } from "../src/plan/pieces.ts";
import { planOf, running } from "../src/plan/scene.ts";
import { readSource } from "../tools/lib/source.ts";

const example = readSource(fileURLToPath(new URL("../examples/house", import.meta.url)));
const theme = { paper: rgb("#1c1c1c"), ink: rgb("#e1e1e1") };
const rounded = (points: number[][]) => points.map((point) => point.map((value) => Math.round(value * 10) / 10));

describe("colours", () => {
  it("reads hex and rgb, and mixes", () => {
    expect(rgb("#fff")).toEqual([255, 255, 255]);
    expect(rgb("#102030")).toEqual([16, 32, 48]);
    expect(rgb("rgb(1, 2, 3)")).toEqual([1, 2, 3]);
    expect(rgb("nonsense", [9, 9, 9])).toEqual([9, 9, 9]);
    expect(mix([200, 100, 0], [0, 100, 200], 0.25)).toEqual([50, 100, 150]);
  });
});

describe("walls", () => {
  const wall: Wall = { id: "w", x1: 0, y1: 0, x2: 400, y2: 0, thickness: 30 };
  const window: Opening = { id: "window", type: "window", x: 100, y: 0, length: 80, angle: 0 };
  const door: Opening = { id: "door", type: "door", x: 300, y: 4, length: 90, angle: 0 };
  const elsewhere: Opening = { id: "elsewhere", type: "door", x: 300, y: 80, length: 90, angle: 0 };
  const across: Opening = { id: "across", type: "door", x: 200, y: 0, length: 90, angle: 90 };

  it("are cut at their own openings, at true thickness", () => {
    const { rings, holes } = cutsOf(wall, [door, window, elsewhere, across]);
    expect(holes.map(({ opening }) => opening.id)).toEqual(["window", "door"]);
    expect(rings.slice(0, 3).map(rounded)).toEqual([
      [[-15, -15], [60, -15], [60, 15], [-15, 15]],
      [[140, -15], [255, -15], [255, 15], [140, 15]],
      [[345, -15], [415, -15], [415, 15], [345, 15]],
    ]);
    expect(rings.slice(3).map(rounded)).toEqual([
      [[60, -15], [140, -15], [140, -13.5], [60, -13.5]],
      [[60, 13.5], [140, 13.5], [140, 15], [60, 15]],
    ]);
  });

  it("know what lies inside a room", () => {
    const room: [number, number][] = [[0, 0], [100, 0], [100, 50], [0, 50]];
    expect(inside(room, 50, 25)).toBe(true);
    expect(inside(room, 150, 25)).toBe(false);
    expect(centroid(room)).toEqual([50, 25]);
  });
});

describe("furniture", () => {
  const table: Model = { size: { width: 100, depth: 60, height: 75 }, parts: [{ box: [100, 60, 4], position: [0, 0, 71] }, { repeat: 2, step: [90, 0, 0], part: { box: [5, 50, 71], position: [2, 5, 0] } }] };
  const chair: Model = { size: { width: 45, depth: 45, height: 90 }, parts: [{ box: [45, 45, 4], position: [0, 0, 43] }, { box: [45, 4, 45], position: [0, 0, 45] }] };
  const piece = (extra: Partial<Furniture> = {}): Furniture => ({ id: "p", type: "t", x: 200, y: 100, w: 100, h: 60, ...extra });

  it("lies as high as its largest surface, so a chair goes under the table", () => {
    expect(surfaceOf(piece(), table)).toBe(75);
    expect(surfaceOf(piece(), chair)).toBe(47);
    expect(surfaceOf(piece({ height3d: 150, elevation: { from: 10 } }), table)).toBe(160);
    expect(surfaceOf(piece({ height3d: 40 }), undefined)).toBe(40);
  });

  it("is a rectangle of its size, turned and placed, unless it has a symbol or is round", () => {
    expect(rounded(outlinesOf(piece(), table)[0]!.points)).toEqual([[150, 70], [250, 70], [250, 130], [150, 130]]);
    expect(rounded(outlinesOf(piece({ angle: 90 }), table)[0]!.points)).toEqual([[230, 50], [230, 150], [170, 150], [170, 50]]);
    const symbol = outlinesOf(piece(), { ...table, symbol: [{ rect: [0, 0, 100, 50] }, { line: [0, 50, 100, 50] }] });
    expect(symbol.map(({ closed, filled }) => [closed, filled])).toEqual([[true, true], [false, false]]);
    expect(rounded(symbol[1]!.points)).toEqual([[150, 100], [250, 100]]);
    const round: Model = { size: { width: 40, depth: 40, height: 50 }, parts: [{ cylinder: { radius: 20, height: 50 }, position: [20, 20, 0] }] };
    expect(outlinesOf(piece({ w: 40, h: 40 }), round)[0]!.points.length).toBeGreaterThan(20);
  });

  it("takes only the treads as steps: what lies under a tread, and thin parts, are left out", () => {
    const tread = (at: number) => ({ extrude: { polygon: [[0, at * 30], [90, at * 30], [90, at * 30 + 30], [0, at * 30 + 30]] as [[number, number], [number, number], [number, number], [number, number]], height: 4 }, position: [0, 0, 18 * (at + 1) - 4] as [number, number, number] });
    const under = (at: number) => ({ ...tread(at), position: [0, 0, 18 * at] as [number, number, number], color: "#999999" });
    const riser = (at: number) => ({ box: [90, 2, 16] as [number, number, number], position: [0, at * 30, 18 * at] as [number, number, number], color: "#444444" });
    const winding: Model = { size: { width: 90, depth: 120, height: 72 }, stairs: true, parts: [0, 1, 2, 3].flatMap((at) => [tread(at), under(at), riser(at)]) };
    const piece: Furniture = { id: "s", type: "winding", x: 45, y: 60, w: 90, h: 120 };
    expect(stepsOf(piece, winding)).toHaveLength(4);
    expect(stepsOf(piece, winding).every(({ color }) => color === undefined)).toBe(true);
    const chosen: Model = { ...winding, parts: [...winding.parts, { box: [90, 120, 1], position: [0, 0, 0] }, { ...tread(1), tread: true }, { ...tread(2), tread: true }] };
    expect(stepsOf(piece, chosen)).toHaveLength(2);
  });

  it("shows what rises above its largest surface, such as the back and arms of a sofa", () => {
    const sofa = example.models.models.sofa!;
    const plain = { ...sofa };
    delete plain.symbol;
    const outlines = outlinesOf(piece({ w: 200, h: 90 }), plain);
    expect(outlines.map(({ filled }) => filled)).toEqual([true, false, false, false, false, false]);
    expect(outlinesOf(piece(), table)).toHaveLength(1);
    const chair: Model = { size: { width: 45, depth: 45, height: 90 }, parts: [{ box: [45, 45, 4], position: [0, 0, 43] }, { box: [45, 4.2, 45], position: [0, 0, 45] }, { box: [45, 2, 45], position: [0, 40, 45] }] };
    expect(outlinesOf(piece({ w: 45, h: 45 }), chair)).toHaveLength(2);
  });

  it("gives the steps of stairs from the lowest to the highest", () => {
    const steps = stepsOf(example.house.floors[0]!.furniture![0]!, example.models.models.stairs!);
    expect(steps).toHaveLength(14);
    expect(steps[0]!.points[0]![1]).toBeGreaterThan(steps[13]!.points[0]![1]);
    expect(steps[0]!.color).toBe("#b98a54");
  });
});

describe("the plan of a floor", () => {
  const loaded = { house: example.house, models: example.models.models, devices: example.devices };

  it("fades the stairs upwards on their own floor and downwards on the floor above", () => {
    const steps = (floor: string) => planOf(loaded, floor, {}, theme).shapes.slice(0, 14).map(({ alpha }) => Math.round(alpha * 100) / 100);
    const { arrows } = planOf(loaded, "ground", {}, theme);
    expect(arrows).toHaveLength(1);
    expect(arrows[0]!.line.length).toBeGreaterThan(14);
    const [stairs] = example.house.floors[0]!.furniture!;
    const middles = stepsOf(stairs!, example.models.models.stairs!).map(({ points }) => centroid(points));
    expect(arrows[0]!.line[0]).toEqual(middles[0]);
    expect(arrows[0]!.head[0]!.map(Math.round)).toEqual(middles[13]!.map(Math.round));
    const [tip] = arrows[0]!.head;
    const reach = arrows[0]!.line.map(([x, y]) => Math.hypot(tip![0] - x, tip![1] - y));
    expect(Math.min(...reach)).toBeCloseTo(16, 5);
    expect(reach.at(-1)).toBeCloseTo(16, 5);
    expect(arrows[0]!.head[0]![1]).toBeLessThan(arrows[0]!.line[0]![1]);
    expect(planOf(loaded, "first", {}, theme).arrows[0]!.head).toEqual(arrows[0]!.head);
    expect(steps("ground")[0]).toBe(1);
    expect(steps("ground")[13]).toBe(0.08);
    expect(steps("first")[0]).toBe(0.08);
    expect(steps("first")[13]).toBe(1);
    expect(planOf(loaded, "first", {}, theme).shapes).toHaveLength(16);
    const lower = structuredClone(example.house);
    lower.floors[0]!.furniture![0]!.height3d = 245;
    expect(planOf({ ...loaded, house: lower }, "first", {}, theme).shapes).toHaveLength(16);
    lower.floors[0]!.furniture![0]!.height3d = 120;
    expect(planOf({ ...loaded, house: lower }, "first", {}, theme).shapes).toHaveLength(2);
  });

  it("draws low furniture first, and leaves out what hangs on the outside", () => {
    const house = structuredClone(example.house);
    house.floors[0]!.furniture!.push({ id: "tap", type: "bookcase", x: 20, y: 20, outside: true });
    const plan = planOf({ ...loaded, house }, "ground", {}, theme);
    expect(plan.shapes).toHaveLength(14 + 5 + 1 + 2 + 2);
    expect(plan.rooms.map(({ name }) => name)).toEqual(["Hall", "Living room"]);
  });

  it("draws a model of meshes as the outline of its points", () => {
    const plan = planOf(loaded, "ground", {}, theme);
    const vase = example.house.floors[0]!.furniture!.find(({ id }) => id === "vase")!;
    const round = plan.shapes.filter(({ points }) => points.length === 20 && points.every(([x, y]) => Math.abs(Math.hypot(x - vase.x, y - vase.y) - 13.8) < 0.5));
    expect(round).toHaveLength(1);
  });

  it("colours a piece that is on, and closes a shutter as far as it is", () => {
    const off = planOf(loaded, "ground", { "light.example_corner": { state: "off", attributes: {} } }, theme);
    const on = planOf(loaded, "ground", { "light.example_corner": { state: "on", attributes: {} }, "cover.example_front": { state: "open", attributes: { current_position: 25 } } }, theme);
    const strokes = (plan: typeof off) => plan.shapes.map(({ stroke }) => stroke.join());
    expect(strokes(off)).toContain(rgb("#333333").join());
    expect(strokes(off)).not.toContain(rgb("#ffd54a").join());
    expect(strokes(on)).toContain(rgb("#ffd54a").join());
    expect(off.shutters).toEqual([]);
    expect(on.shutters[0]!.closed).toBe(0.75);
    expect(on.shutters[0]!.slats).toHaveLength(2);
    expect(on.shutters[0]!.line.map(([, y]) => y)).toEqual([647, 647]);
    const row = structuredClone(example.house);
    const [, window] = row.floors[0]!.openings!;
    row.floors[0]!.openings!.push({ ...window!, id: "next", x: window!.x - 185 }, { ...window!, id: "apart", x: window!.x + 260 });
    const bound = structuredClone(example.devices);
    Object.assign(bound.floors!.ground!.openings!, { next: { shutterEntity: "cover.example_front" }, apart: { shutterEntity: "cover.example_front" } });
    const joinedUp = planOf({ ...loaded, house: row, devices: bound }, "ground", { "cover.example_front": { state: "closed", attributes: {} } }, theme).shutters;
    expect(joinedUp.map(({ line }) => Math.round(Math.abs(line[1][0] - line[0][0]))).sort()).toEqual([180, 365]);
    expect(joinedUp.map(({ slats }) => slats.length)).toEqual([2, 2]);
  });

  it("fills wood mostly in its own colour, and a piece in a wall in the colour of the room it touches", () => {
    const house = structuredClone(example.house);
    house.floors[0]!.furniture!.push({ id: "board", type: "bookcase", x: 200, y: 300, w: 60, h: 20, color: "#c79f6b", texture: "wood" }, { id: "sill", type: "bookcase", x: 580, y: 632, w: 60, h: 40, color: "#c79f6b" });
    const plan = planOf({ ...loaded, house }, "ground", {}, theme);
    const fillOf = (id: string) => plan.shapes.find((shape) => shape.id === id)!.fill!;
    const [hall, living] = plan.rooms.map(({ fill }) => fill);
    expect(fillOf("board")).toEqual(mix(rgb("#c79f6b"), hall!, 0.8));
    expect(fillOf("sill")).toEqual(mix(rgb("#c79f6b"), living!, 0.12));
  });

  it("hangs a sliding door at its offset from the wall, and moves it along the wall when it opens", () => {
    const house = structuredClone(example.house);
    const door = house.floors[0]!.openings![2]!;
    delete door.swing;
    Object.assign(door, { slide: 90, offset: -17.5 });
    const closed = planOf({ ...loaded, house }, "ground", {}, theme);
    const open = planOf({ ...loaded, house }, "ground", {}, theme, new Set(["hall-door"]));
    expect(closed.sliders[0]!.map(([x]) => Math.round(x * 10) / 10)).toEqual([347.5, 347.5]);
    expect(open.sliders[0]!.map(([x]) => Math.round(x * 10) / 10)).toEqual([347.5, 347.5]);
    expect(Math.abs(open.sliders[0]![0]![1] - closed.sliders[0]![0]![1])).toBeCloseTo(90, 5);
    expect(closed.swung.map(({ id }) => id)).toEqual(["hall-door"]);
  });

  it("counts heating as on by what it does", () => {
    expect(running({ state: "heat", attributes: { hvac_action: "idle" } })).toBe(false);
    expect(running({ state: "heat", attributes: { hvac_action: "heating" } })).toBe(true);
    expect(running(undefined)).toBe(false);
  });

  it("has every door once, drawn closed, and open with an arc when asked", () => {
    const plan = planOf(loaded, "ground", {}, theme);
    const open = planOf(loaded, "ground", {}, theme, new Set(["hall-door"]));
    expect(plan.doors).toEqual(["front-door", "hall-door"]);
    expect(plan.arcs).toEqual([]);
    expect(open.arcs).toHaveLength(1);
    const [pivot, tip] = open.leaves.find((leaf) => !plan.leaves.some((closed) => JSON.stringify(closed) === JSON.stringify(leaf)))!;
    expect(Math.round(Math.hypot(tip[0] - pivot[0], tip[1] - pivot[1]))).toBe(83);
    expect(Math.round(Math.abs(tip[0] - pivot[0]))).toBe(83);
    expect(plan.leaves).toHaveLength(2);
    expect(plan.panes).toHaveLength(2);
  });
});
