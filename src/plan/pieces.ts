import type { Furniture, Model, Part, SymbolPart } from "../format.ts";
import { type Point, centroid, inside } from "./geometry.ts";

const RAD = Math.PI / 180;
const ROUND = 28;
const THIN = 6;
const RAISED = 8;
const THINNEST_RAISED = 3;
const PART_OF_BODY = 0.7;
const SYMBOL_SIZE = 100;

export interface Outline {
  points: Point[];
  closed: boolean;
  filled: boolean;
}

interface Footprint {
  points: Point[];
  top: number;
  flat: boolean;
  color?: string;
  tread?: boolean;
}

const circle = (cx: number, cy: number, rx: number, ry = rx): Point[] => Array.from({ length: ROUND }, (_, at) => [cx + rx * Math.cos((at / ROUND) * 2 * Math.PI), cy + ry * Math.sin((at / ROUND) * 2 * Math.PI)]);

const rectangle = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => list.reduce<Point[]>((chain, point) => {
    while (chain.length > 1 && turn(chain.at(-2)!, chain.at(-1)!, point) <= 0) chain.pop();
    return [...chain, point];
  }, []);
  return [...half(sorted).slice(0, -1), ...half(sorted.reverse()).slice(0, -1)];
}

function footprints(model: Model): Footprint[] {
  const found: Footprint[] = [];
  const add = (part: Part, [ox, oy, oz]: [number, number, number]) => {
    if (part.repeat && part.part && part.step) {
      for (let at = 0; at < part.repeat; at++) add(part.part, [ox + at * part.step[0], oy + at * part.step[1], oz + at * part.step[2]]);
      return;
    }
    const [px, py, pz] = part.position ?? [0, 0, 0];
    const [x, y, z] = [px + ox, py + oy, pz + oz];
    const upright = part.profile ?? (part.disc !== undefined ? [[-part.disc, 0], [part.disc, 0], [part.disc, 2 * part.disc], [-part.disc, 2 * part.disc]] as Point[] : undefined);
    if (part.mesh) {
      const corners = Array.from({ length: Math.floor(part.mesh.points.length / 3) }, (_, at) => part.mesh!.points.slice(3 * at, 3 * at + 3));
      found.push({ points: hull(corners.map(([u, v]) => [u! + x, v! + y])), top: z + Math.max(...corners.map(([, , w]) => w!)), flat: false, ...(part.color !== undefined && { color: part.color }) });
    } else if (upright) {
      const [from, to] = part.y ?? [0, 0];
      const xs = upright.map(([u]) => u + x);
      found.push({ points: rectangle(Math.min(...xs), from, Math.max(...xs) - Math.min(...xs), to - from), top: Math.max(...upright.map(([, v]) => v + z)), flat: false });
    } else if (part.box ?? part.soft) {
      const [w, d, h] = (part.box ?? part.soft)!;
      found.push({ points: rectangle(x, y, w, d), top: z + h, flat: true, ...(part.color !== undefined && { color: part.color }) });
    } else if (part.cylinder) found.push({ points: circle(x, y, part.cylinder.radius), top: z + part.cylinder.height, flat: true, ...(part.color !== undefined && { color: part.color }) });
    else if (part.extrude) found.push({ points: part.extrude.polygon.map(([u, v]) => [u + x, v + y]), top: z + part.extrude.height, flat: true, ...(part.color !== undefined && { color: part.color }) });
  };
  const marked = (part: Part, from: number) => {
    for (const footprint of found.slice(from)) if (part.tread) footprint.tread = true;
  };
  for (const part of model.parts) {
    const from = found.length;
    add(part, [0, 0, 0]);
    marked(part.repeat && part.part ? part.part : part, from);
  }
  return found;
}

const isThin = (points: Point[], thinnest = THIN) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < thinnest;
};

const spreadOf = (points: Point[]) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return Math.round((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)));
};

const levels = new WeakMap<Model, number>();

export function surfaceOf(piece: Furniture, model: Model | undefined): number {
  const low = piece.elevation?.from ?? 0;
  const tall = piece.height3d ?? model?.size.height ?? 0;
  if (!model) return low + tall;
  if (!levels.has(model)) {
    const [largest] = footprints(model).map(({ points, top }) => ({ spread: spreadOf(points), top })).sort((a, b) => b.spread - a.spread || b.top - a.top);
    levels.set(model, largest?.top ?? model.size.height);
  }
  return low + (levels.get(model)! * tall) / model.size.height;
}

export function placer(piece: Furniture, width: number, depth: number) {
  const [c, s] = [Math.cos((piece.angle ?? 0) * RAD), Math.sin((piece.angle ?? 0) * RAD)];
  const [w, h] = [piece.w ?? width, piece.h ?? depth];
  return ([x, y]: Point): Point => {
    const dx = (x / width - 0.5) * w;
    const dy = (y / depth - 0.5) * h;
    return [piece.x + dx * c - dy * s, piece.y + dx * s + dy * c];
  };
}

function symbolOutlines(symbol: SymbolPart[]): Outline[] {
  return symbol.flatMap((part): Outline[] => {
    const filled = part.role !== "line";
    if (part.rect) return [{ points: rectangle(...part.rect), closed: true, filled }];
    if (part.circle) return [{ points: circle(...part.circle), closed: true, filled }];
    if (part.polygon) return [{ points: part.polygon, closed: true, filled }];
    if (part.line) return [{ points: [[part.line[0], part.line[1]], [part.line[2], part.line[3]]], closed: false, filled: false }];
    if (part.polyline) return [{ points: part.polyline, closed: false, filled: false }];
    return [];
  });
}

const isRound = (model: Model) => model.parts.length > 0 && model.parts.every((part) => part.cylinder && Math.abs(part.cylinder.radius * 2 - model.size.width) < model.size.width * 0.35 && !part.repeat);

export function outlinesOf(piece: Furniture, model: Model): Outline[] {
  if (model.symbol) {
    const place = placer(piece, SYMBOL_SIZE, SYMBOL_SIZE);
    return symbolOutlines(model.symbol).map((outline) => ({ ...outline, points: outline.points.map(place) }));
  }
  const place = placer(piece, model.size.width, model.size.depth);
  const { width, depth } = model.size;
  const shaped = model.parts.length && model.parts.every((part) => (part.part ?? part).mesh);
  const body = shaped ? hull(footprints(model).flatMap(({ points }) => points)) : isRound(model) ? circle(width / 2, depth / 2, width / 2, depth / 2) : rectangle(0, 0, width, depth);
  const flat = footprints(model).filter(({ flat, points }) => flat && !isThin(points, THINNEST_RAISED));
  const [largest] = flat.map(({ points, top }) => ({ spread: spreadOf(points), top })).sort((a, b) => b.spread - a.spread || b.top - a.top);
  const seen = new Set<string>();
  const raised = flat.filter(({ points, top }) => {
    const key = JSON.stringify(points.map(([x, y]) => [Math.round(x), Math.round(y)]));
    if (!largest || top < largest.top + RAISED || spreadOf(points) > width * depth * PART_OF_BODY || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [{ points: body.map(place), closed: true, filled: true }, ...raised.map(({ points }) => ({ points: points.map(place), closed: true, filled: false }))];
}

export function stepsOf(piece: Furniture, model: Model): { points: Point[]; color?: string }[] {
  const place = placer(piece, model.size.width, model.size.depth);
  const flat = footprints(model).filter(({ flat, points }) => flat && !isThin(points));
  const chosen = flat.filter(({ tread }) => tread);
  const covered = (part: Footprint) => {
    const [x, y] = centroid(part.points);
    return flat.some((other) => other !== part && other.top > part.top && inside(other.points, x, y));
  };
  const steps = chosen.length ? chosen : flat.filter((part) => !covered(part));
  return steps.sort((a, b) => a.top - b.top).map(({ points, color }) => ({ points: points.map(place), ...(color !== undefined && { color }) }));
}
