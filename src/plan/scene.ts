import type { Floor, Furniture, Model } from "../format.ts";
import type { Loaded } from "../load.ts";
import { type Rgb, mix, rgb } from "./colour.ts";
import { type Point, centroid, cutsOf, inside } from "./geometry.ts";
import { outlinesOf, stepsOf, surfaceOf } from "./pieces.ts";

export interface EntityState {
  state: string;
  attributes: Record<string, unknown>;
}
export type States = Record<string, EntityState | undefined>;

export interface Theme {
  paper: Rgb;
  ink: Rgb;
}

export interface Shape {
  id?: string;
  points: Point[];
  closed: boolean;
  fill?: Rgb;
  stroke: Rgb;
  alpha: number;
}

export interface Room {
  id: string;
  name: string;
  points: Point[];
  centre: Point;
  fill: Rgb;
}

export interface Shutter {
  line: [Point, Point];
  slats: [Point, Point][];
  closed: number;
}

export interface Plan {
  id: string;
  rooms: Room[];
  shapes: Shape[];
  arrows: { line: Point[]; head: Point[] }[];
  walls: Point[][];
  leaves: [Point, Point][];
  sliders: [Point, Point][];
  swung: { id: string; leaf: [Point, Point] }[];
  arcs: Point[][];
  doors: string[];
  panes: [Point, Point][];
  shutters: Shutter[];
  openings: { id: string; ring: Point[] }[];
}

const IDLE = new Set(["off", "unavailable", "unknown", "idle", "closed", "not_home"]);
const FILL_SHARE = 0.12;
const WOOD_SHARE = 0.8;
const WOODEN = new Set(["wood", "birch", "planks", "herringbone"]);
const FAINTEST = 0.08;
const STEP_EDGE = 0.65;
const ARROW_HEAD = { long: 16, wide: 7 };
const SMOOTHINGS = 6;
const ROUNDINGS = 3;
const SLATS = 2;
const SAME_LINE = 2;
const SHUTTER_GAP = 15;
const REACHES = 0.75;
const ARC_STEPS = 12;
const RAD = Math.PI / 180;

const activity = (entity: EntityState | undefined) => (entity?.attributes.hvac_action as string | undefined) ?? entity?.state;
export const running = (entity: EntityState | undefined) => entity !== undefined && !IDLE.has(activity(entity) ?? "off");

function curved(points: Point[]): Point[] {
  let line = points;
  for (let round = 0; round < SMOOTHINGS; round++) {
    line = line.map(([x, y], at): Point => {
      const [before, after] = [line[at - 1], line[at + 1]];
      return before && after ? [(before[0] + 2 * x + after[0]) / 4, (before[1] + 2 * y + after[1]) / 4] : [x, y];
    });
  }
  for (let round = 0; round < ROUNDINGS && line.length > 2; round++) {
    const cut: Point[] = [line[0]!];
    for (let at = 0; at < line.length - 1; at++) {
      const [[ax, ay], [bx, by]] = [line[at]!, line[at + 1]!];
      cut.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    cut.push(line.at(-1)!);
    line = cut;
  }
  return line;
}

const storeysOf = (floors: Floor[]) => floors.filter(({ whole }) => !whole);

interface Curtain {
  entity: string;
  from: Point;
  to: Point;
  closed: number;
}

function joined(curtains: Curtain[]): Curtain[] {
  const merged: Curtain[] = [];
  for (const curtain of curtains) {
    const [dx, dy] = [curtain.to[0] - curtain.from[0], curtain.to[1] - curtain.from[1]];
    const long = Math.hypot(dx, dy) || 1;
    const along = ([x, y]: Point) => ((x - curtain.from[0]) * dx + (y - curtain.from[1]) * dy) / long;
    const beside = ([x, y]: Point) => Math.abs((x - curtain.from[0]) * dy - (y - curtain.from[1]) * dx) / long;
    const neighbour = merged.find((other) => other.entity === curtain.entity && beside(other.from) < SAME_LINE && beside(other.to) < SAME_LINE && Math.min(along(other.from), along(other.to)) <= long + SHUTTER_GAP && Math.max(along(other.from), along(other.to)) >= -SHUTTER_GAP);
    if (!neighbour) {
      merged.push({ ...curtain });
      continue;
    }
    const ends = [neighbour.from, neighbour.to, curtain.from, curtain.to].sort((p, q) => along(p) - along(q));
    Object.assign(neighbour, { from: ends[0]!, to: ends[3]! });
  }
  return merged;
}

function shutterOf({ from, to, closed }: Curtain): Shutter {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const normal: Point = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
  const slats = Array.from({ length: SLATS }, (_, at): [Point, Point] => {
    const share = (at + 1) / (SLATS + 1);
    const [x, y] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    return [[x - normal[0] * 3, y - normal[1] * 3], [x + normal[0] * 3, y + normal[1] * 3]];
  });
  return { line: [from, to], slats, closed };
}

export function planOf({ house, models, devices }: Loaded, floorId: string, states: States, { paper }: Theme, open: ReadonlySet<string> = new Set()): Plan {
  const storeys = storeysOf(house.floors);
  const at = Math.max(0, storeys.findIndex(({ id }) => id === floorId));
  const floor = storeys[at] ?? house.floors[0]!;
  const bound = devices?.floors?.[floor.id];

  const rooms: Room[] = (floor.areas ?? []).map((area) => {
    const points = area.points.map(({ x, y }): Point => [x, y]);
    return { id: area.id, name: area.name, points, centre: centroid(points), fill: mix(rgb(area.color), paper, area.opacity ?? 1) };
  });
  const roomAt = (x: number, y: number) => rooms.find(({ points }) => inside(points, x, y));
  const groundAt = (x: number, y: number) => roomAt(x, y)?.fill ?? paper;
  const groundUnder = (x: number, y: number, outline: Point[]) => {
    const touched = roomAt(x, y) ?? outline.map(([px, py]) => roomAt(px, py)).find((room) => room);
    const nearest = [...rooms].sort((a, b) => Math.hypot(a.centre[0] - x, a.centre[1] - y) - Math.hypot(b.centre[0] - x, b.centre[1] - y))[0];
    return (touched ?? nearest)?.fill ?? paper;
  };

  const shapes: (Shape & { level: number })[] = [];
  const arrows: Plan["arrows"] = [];
  const tinted = (piece: Furniture, own = floor.id) => {
    const entity = devices?.floors?.[own]?.furniture?.[piece.id];
    return rgb((entity && running(states[entity.entity]) && entity.activeColor) || piece.color || "#9e9e9e");
  };
  const stepped = (piece: Furniture, model: Model, own: string, upwards: boolean) => {
    const steps = stepsOf(piece, model);
    const tint = tinted(piece, own);
    steps.forEach(({ points, color }, step) => {
      const share = steps.length > 1 ? step / (steps.length - 1) : 0;
      const material = color === undefined ? tint : rgb(color);
      shapes.push({ points, closed: true, fill: material, stroke: mix(material, [0, 0, 0], STEP_EDGE), alpha: 1 - (1 - FAINTEST) * (upwards ? share : 1 - share), level: -1 + share * 0.5 });
    });
    const walked = steps.map(({ points }) => centroid(points));
    const line = curved(walked);
    const tip = line.at(-1);
    if (!tip || line.length < 2) return;
    const away = ([x, y]: Point) => Math.hypot(tip[0] - x, tip[1] - y);
    const last = line.findLastIndex((point) => away(point) >= ARROW_HEAD.long);
    const [outside, within] = [line[Math.max(0, last)]!, line[Math.max(0, last) + 1]!];
    const share = last < 0 ? 0 : (away(outside) - ARROW_HEAD.long) / (away(outside) - away(within) || 1);
    const base: Point = [outside[0] + (within[0] - outside[0]) * share, outside[1] + (within[1] - outside[1]) * share];
    const long = away(base) || 1;
    const [ux, uy] = [(tip[0] - base[0]) / long, (tip[1] - base[1]) / long];
    arrows.push({ line: [...line.slice(0, Math.max(0, last) + 1), base], head: [tip, [base[0] - uy * ARROW_HEAD.wide, base[1] + ux * ARROW_HEAD.wide], [base[0] + uy * ARROW_HEAD.wide, base[1] - ux * ARROW_HEAD.wide]] });
  };
  for (const piece of floor.furniture ?? []) {
    const model = models[piece.type];
    if (!model || piece.outside) continue;
    if (model.stairs) {
      stepped(piece, model, floor.id, true);
      continue;
    }
    const stroke = tinted(piece);
    const outlines = outlinesOf(piece, model);
    const fill = mix(stroke, groundUnder(piece.x, piece.y, outlines[0]?.points ?? []), piece.texture !== undefined && WOODEN.has(piece.texture) ? WOOD_SHARE : FILL_SHARE);
    const level = surfaceOf(piece, model);
    for (const outline of outlines) shapes.push({ id: piece.id, points: outline.points, closed: outline.closed, ...(outline.filled && { fill }), stroke, alpha: 1, level });
  }
  const below = storeys[at - 1];
  for (const piece of below?.furniture ?? []) {
    const model = models[piece.type];
    const top = (piece.elevation?.from ?? 0) + (piece.height3d ?? model?.size.height ?? 0);
    if (model?.stairs && !piece.outside && top >= (below?.storey ?? Infinity) * REACHES) stepped(piece, model, below!.id, false);
  }
  shapes.sort((a, b) => a.level - b.level);

  const cuts = (floor.walls ?? []).map((wall) => cutsOf(wall, floor.openings ?? []));
  const leaves: [Point, Point][] = [];
  const panes: [Point, Point][] = [];
  const curtains: Curtain[] = [];
  const arcs: Point[][] = [];
  const swung: Plan["swung"] = [];
  const sliders: [Point, Point][] = [];
  const doors: string[] = [];
  const openings: Plan["openings"] = [];
  const seen = new Set<string>();
  for (const { holes } of cuts) {
    for (const { opening, ends, normal, ring } of holes) {
      if (seen.has(opening.id)) continue;
      seen.add(opening.id);
      openings.push({ id: opening.id, ring });
      if (opening.type === "window") {
        panes.push(ends);
        const entity = bound?.openings?.[opening.id]?.shutterEntity;
        const state = entity ? states[entity] : undefined;
        if (state) {
          const position = state.attributes.current_position;
          const closed = typeof position === "number" ? 1 - position / 100 : state.state === "closed" ? 1 : 0;
          const turn = (opening.angle ?? 0) * RAD;
          const across = opening.shutterOffset ?? 0;
          const shift = ([x, y]: Point): Point => [x - Math.sin(turn) * across, y + Math.cos(turn) * across];
          curtains.push({ entity: entity!, from: shift(ends[0]), to: shift(ends[1]), closed: Math.min(1, Math.max(0, closed)) });
        }
      } else if (opening.type === "door" && opening.swing) {
        doors.push(opening.id);
        if (!open.has(opening.id)) {
          leaves.push(ends);
          continue;
        }
        const { hinge, side, turn = 90 } = opening.swing;
        const [pivot, free] = hinge > 0 ? [ends[1], ends[0]] : [ends[0], ends[1]];
        const start = Math.atan2(free[1] - pivot[1], free[0] - pivot[0]);
        const sweep = turn * RAD * (Math.sign((free[0] - pivot[0]) * normal[1] * side - (free[1] - pivot[1]) * normal[0] * side) || 1);
        const arc = Array.from({ length: ARC_STEPS + 1 }, (_, step): Point => {
          const angle = start + (sweep * step) / ARC_STEPS;
          return [pivot[0] + Math.cos(angle) * opening.length, pivot[1] + Math.sin(angle) * opening.length];
        });
        arcs.push(arc);
        leaves.push([pivot, arc.at(-1)!]);
        swung.push({ id: opening.id, leaf: [pivot, arc.at(-1)!] });
      } else if (opening.type === "door" && opening.slide !== undefined) {
        doors.push(opening.id);
        const long = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]) || 1;
        const shift = open.has(opening.id) ? opening.slide / long : 0;
        const turn = (opening.angle ?? 0) * RAD;
        const across = opening.offset ?? 0;
        const moved = ([x, y]: Point): Point => [x + (ends[1][0] - ends[0][0]) * shift - Math.sin(turn) * across, y + (ends[1][1] - ends[0][1]) * shift + Math.cos(turn) * across];
        const leaf: [Point, Point] = [moved(ends[0]), moved(ends[1])];
        sliders.push(leaf);
        if (shift || across) swung.push({ id: opening.id, leaf });
      } else if (opening.type === "door") leaves.push(ends);
    }
  }
  return { id: floor.id, rooms, shapes, arrows, walls: cuts.flatMap(({ rings }) => rings), leaves, sliders, swung, arcs, doors, panes, shutters: joined(curtains).map(shutterOf), openings };
}
