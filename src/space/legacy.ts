import type { Loaded } from "../load.ts";

const DEFAULT_WALL_OPACITY = 0.35;

export function rendererConfig({ house, devices }: Loaded) {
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
        walls: floor.walls ?? [],
        areas: floor.areas ?? [],
        items: [],
        openings: (floor.openings ?? []).map((opening) => ({ ...opening, ...bound?.openings?.[opening.id] })),
        furniture: (floor.furniture ?? []).map((piece) => ({ ...piece, ...bound?.furniture?.[piece.id] })),
        lamps: (floor.lamps ?? []).map((lamp) => ({ ...lamp, ...bound?.lamps?.[lamp.id] })),
      };
    }),
  };
}

export type RendererConfig = ReturnType<typeof rendererConfig>;
