import type { DeviceFile, HouseFile, Model } from "./format.ts";

const doubles = (ids: string[]) => [...new Set(ids.filter((id, at) => ids.indexOf(id) !== at))];

export function referenceProblems(house: HouseFile, models: Record<string, Model>, devices?: DeviceFile): string[] {
  const problems: string[] = [];
  const floorIds = house.floors.map(({ id }) => id);
  for (const id of doubles(floorIds)) problems.push(`floor "${id}" exists twice`);
  if (house.floor !== undefined && !floorIds.includes(house.floor)) problems.push(`the house opens on floor "${house.floor}", which does not exist`);
  const doors = new Set(house.floors.flatMap((floor) => [...(floor.openings ?? []).map(({ id }) => id), ...(floor.furniture ?? []).filter(({ swing }) => swing).map(({ door }) => door)]));
  const lamps = new Set(house.floors.flatMap((floor) => (floor.lamps ?? []).map(({ id }) => id)));
  for (const floor of house.floors) {
    const on = `floor "${floor.id}"`;
    const kinds = { wall: floor.walls, opening: floor.openings, room: floor.areas, furniture: floor.furniture, lamp: floor.lamps };
    for (const [kind, list] of Object.entries(kinds)) {
      for (const id of doubles((list ?? []).map(({ id }) => id))) problems.push(`${on}: ${kind} "${id}" exists twice`);
    }
    const walls = new Set((floor.walls ?? []).map(({ id }) => id));
    for (const wall of floor.walls ?? []) {
      const others = [...(wall.lowersWith ?? []), ...Object.entries(wall.slopeWith ?? {}).flat()];
      for (const other of others) if (!walls.has(other)) problems.push(`${on}: wall "${wall.id}" names wall "${other}", which does not exist`);
    }
    for (const piece of floor.furniture ?? []) {
      if (!(piece.type in models)) problems.push(`${on}: furniture "${piece.id}" is a "${piece.type}", and no model has that name`);
      if (piece.lamp !== undefined && !lamps.has(piece.lamp)) problems.push(`${on}: furniture "${piece.id}" belongs to lamp "${piece.lamp}", which does not exist`);
      if (piece.door !== undefined && !doors.has(piece.door)) problems.push(`${on}: furniture "${piece.id}" moves with door "${piece.door}", which does not exist`);
    }
  }
  for (const [floorId, own] of Object.entries(devices?.floors ?? {})) {
    const floor = house.floors.find(({ id }) => id === floorId);
    if (!floor) {
      problems.push(`the devices name floor "${floorId}", which does not exist`);
      continue;
    }
    const on = `devices of floor "${floorId}"`;
    for (const id of doubles((own.badges ?? []).map(({ id }) => id))) problems.push(`${on}: badge "${id}" exists twice`);
    const targets = { furniture: [own.furniture, floor.furniture], opening: [own.openings, floor.openings], lamp: [own.lamps, floor.lamps] } as const;
    for (const [kind, [bound, present]] of Object.entries(targets)) {
      const ids = new Set((present ?? []).map(({ id }) => id));
      for (const id of Object.keys(bound ?? {})) if (!ids.has(id)) problems.push(`${on}: ${kind} "${id}" does not exist on that floor`);
    }
  }
  return problems;
}
