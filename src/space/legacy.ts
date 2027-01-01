import type { Roof } from "../generated/format.ts";
import type { Loaded } from "../load.ts";

const DEFAULT_WALL_OPACITY = 0.35;
const DEFAULT_ROOF_THICKNESS = 12;
const TILE_COURSE = 28;
const RIDGE_CAP = 6;

function roofed(roof: Roof, height: number | undefined) {
  const { overhang = 0, thickness = DEFAULT_ROOF_THICKNESS, pitch } = roof;
  const run = (pitch.to - pitch.from) / 2 + overhang;
  return {
    roof: { ...roof, overhang, thickness, courses: roof.courses ?? Math.max(1, Math.round(run / TILE_COURSE)) },
    height: height ?? roof.base + pitch.ridge + thickness + RIDGE_CAP,
  };
}

export function rendererConfig({ house, devices, models }: Loaded) {
  return {
    width: house.width,
    height: house.height,
    wallHeight: house.wallHeight,
    wallOpacity: house.wallOpacity ?? DEFAULT_WALL_OPACITY,
    rotation: house.rotation ?? 0,
    materials: house.materials,
    lighting: house.lighting && { ...house.lighting, clouds: devices?.lighting?.clouds },
    floors: house.floors.map((floor) => {
      const bound = devices?.floors?.[floor.id];
      return {
        ...floor,
        base: floor.base ?? 0,
        ...(floor.roof && roofed(floor.roof, floor.height)),
        walls: floor.walls ?? [],
        areas: floor.areas ?? [],
        items: [],
        openings: (floor.openings ?? []).map((opening) => ({ ...opening, ...bound?.openings?.[opening.id] })),
        furniture: (floor.furniture ?? []).map((piece) => ({ ...piece, w: piece.w ?? models[piece.type]?.size.width, h: piece.h ?? models[piece.type]?.size.depth, ...bound?.furniture?.[piece.id] })),
        lamps: (floor.lamps ?? []).map((lamp) => ({ ...lamp, ...bound?.lamps?.[lamp.id] })),
      };
    }),
  };
}

export type RendererConfig = ReturnType<typeof rendererConfig>;
