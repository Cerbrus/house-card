import type { Opening, Wall } from "../format.ts";

export type Point = [number, number];

const RAD = Math.PI / 180;
const DEFAULT_THICKNESS = 8;
const GRIP = 6;
const FACE = 1.5;

export const inside = (points: Point[], x: number, y: number) => points.reduce((odd, [px, py], at) => {
  const [qx, qy] = points[(at + points.length - 1) % points.length]!;
  return py > y !== qy > y && x < ((qx - px) * (y - py)) / (qy - py) + px ? !odd : odd;
}, false);

export function centroid(points: Point[]): Point {
  let [area, x, y] = [0, 0, 0];
  points.forEach(([px, py], at) => {
    const [qx, qy] = points[(at + 1) % points.length]!;
    const cross = px * qy - qx * py;
    area += cross;
    x += (px + qx) * cross;
    y += (py + qy) * cross;
  });
  return area ? [x / (3 * area), y / (3 * area)] : (points[0] ?? [0, 0]);
}

export function distanceTo([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]) {
  const [dx, dy] = [bx - ax, by - ay];
  const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * along, y - ay - dy * along);
}

export function boundsOf(points: Point[]): [number, number, number, number] {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export function trace(wall: Wall) {
  const long = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
  const u: Point = [(wall.x2 - wall.x1) / (long || 1), (wall.y2 - wall.y1) / (long || 1)];
  const half = (wall.thickness ?? DEFAULT_THICKNESS) / 2;
  const at = (along: number, across = 0): Point => [wall.x1 + u[0] * along - u[1] * across, wall.y1 + u[1] * along + u[0] * across];
  return { long, u, half, at };
}

export interface Hole {
  opening: Opening;
  from: number;
  to: number;
}

export function holesIn(wall: Wall, openings: Opening[]): Hole[] {
  const { long, u, half } = trace(wall);
  return openings
    .map((opening) => {
      const along = (opening.x - wall.x1) * u[0] + (opening.y - wall.y1) * u[1];
      const off = Math.abs((opening.x - wall.x1) * u[1] - (opening.y - wall.y1) * u[0]);
      const parallel = Math.abs(Math.sin((opening.angle ?? 0) * RAD - Math.atan2(u[1], u[0]))) < 0.26;
      return { opening, from: along - opening.length / 2, to: along + opening.length / 2, hit: parallel && off < half + GRIP };
    })
    .filter((hole) => hole.hit && hole.to > 0 && hole.from < long)
    .sort((p, q) => p.from - q.from);
}

export interface WallCut {
  rings: Point[][];
  holes: (Hole & { ring: Point[]; ends: [Point, Point]; normal: Point; half: number })[];
}

export function cutsOf(wall: Wall, openings: Opening[]): WallCut {
  const { long, u, half, at } = trace(wall);
  const holes = holesIn(wall, openings);
  const strip = (from: number, to: number, low: number, high: number): Point[] => [at(from, low), at(to, low), at(to, high), at(from, high)];
  const ends = [-half, ...holes.flatMap(({ from, to }) => [from, to]), long + half];
  const solid = Array.from({ length: holes.length + 1 }, (_, at) => [ends[2 * at]!, ends[2 * at + 1]!] as const).filter(([from, to]) => to > from);
  const faces = holes.filter(({ opening }) => opening.type === "window").flatMap(({ from, to }) => [strip(from, to, -half, FACE - half), strip(from, to, half - FACE, half)]);
  return {
    rings: [...solid.map(([from, to]) => strip(from, to, -half, half)), ...faces],
    holes: holes.map((hole) => ({ ...hole, ring: strip(hole.from, hole.to, -half, half), ends: [at(hole.from), at(hole.to)], normal: [-u[1], u[0]], half })),
  };
}
