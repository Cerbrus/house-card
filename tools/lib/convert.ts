import type { Source } from "./source.ts";

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const listOf = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isObject) : []);

const CARD_DROPPED = ["type", "view", "furniture3d", "furnitureSeparateSection", "furnitureSectionHeight", "overlayScale", "showViewControls", "zoomControls", "freeRotation", "floorSwitcher", "card_mod"];
const ACTIONS = ["tap_action", "hold_action", "double_tap_action"];
const RULES = {
  walls: { dropped: [], moved: [] },
  openings: { dropped: ["showShutterIcon"], moved: ["shutterEntity", ...ACTIONS] },
  areas: { dropped: [], moved: [] },
  furniture: { dropped: [], moved: ["entity", "activeColor", ...ACTIONS] },
  lamps: { dropped: [], moved: ["entity"] },
  items: { dropped: ["kind", "labelPosition", "disableLabelColor", "enableHideStateByEntity"], moved: [] },
} as const;
type ListName = keyof typeof RULES;
const LISTS = Object.keys(RULES) as ListName[];
const DEVICE_LIST = { openings: "openings", furniture: "furniture", lamps: "lamps" } as const;

export interface Conversion {
  files: Record<string, unknown>;
  report: string[];
}

export function cardOf(config: unknown): Json {
  if (isObject(config) && Array.isArray(config.floors)) return config;
  for (const inner of isObject(config) ? Object.values(config) : Array.isArray(config) ? config : []) {
    try {
      return cardOf(inner);
    } catch {}
  }
  throw new Error("no card with floors in this configuration");
}

const without = (value: Json, keys: readonly string[]) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
const only = (value: Json, keys: readonly string[]) => Object.fromEntries(Object.entries(value).filter(([key]) => keys.includes(key)));

const droppedFrom = (list: ListName, element: Json): string[] => {
  const always: readonly string[] = RULES[list].dropped;
  return list === "items" && element.enableHideStateByEntity !== true ? [...always, "hideStateMatch"] : [...always];
};

const movedFrom = (list: ListName, element: Json): readonly string[] => (list === "furniture" && element.entity === undefined ? [] : RULES[list].moved);

const plainRectangle = (parts: unknown) => Array.isArray(parts) && parts.length === 1 && isObject(parts[0]) && Array.isArray(parts[0].rect);

export function convert(config: unknown, oldModels: unknown, themes: Record<string, string> = {}, extra: Json = {}): Conversion {
  const card = cardOf(config);
  const files: Record<string, unknown> = {};
  const counts = new Map<string, number>();
  const count = (what: string) => counts.set(what, (counts.get(what) ?? 0) + 1);
  const report: string[] = [];

  for (const key of CARD_DROPPED) if (key in card) count(`card.${key}`);
  const lighting = isObject(card.lighting) ? card.lighting : {};
  const floors = listOf(card.floors);
  files["house.json"] = {
    format: 1,
    ...without(card, [...CARD_DROPPED, "floors", "symbols", "lighting", "defaultFloor"]),
    ...(lighting.front !== undefined && { lighting: without(lighting, ["clouds"]) }),
    ...(card.defaultFloor !== undefined && { floor: card.defaultFloor }),
    ...extra,
    floors: floors.map(({ id }) => id),
  };
  if (lighting.clouds !== undefined) files["devices.json"] = { format: 1, lighting: { clouds: lighting.clouds } };

  for (const floor of floors) {
    const kept: Json = without(floor, [...LISTS, "texts"]);
    const bound: Json = {};
    if (Array.isArray(floor.texts) && floor.texts.length) report.push(`floor "${floor.id}": ${floor.texts.length} texts are not converted, the card has no texts`);
    for (const list of LISTS) {
      if (!(list in floor)) continue;
      const elements = listOf(floor[list]);
      const converted = elements.map((element) => {
        for (const key of droppedFrom(list, element)) if (key in element) count(`${list}.${key}`);
        return without(element, [...droppedFrom(list, element), ...movedFrom(list, element)]);
      });
      if (list === "items") {
        if (converted.length) bound.badges = converted;
        continue;
      }
      kept[list] = converted;
      if (!(list in DEVICE_LIST)) continue;
      const moved = elements.map((element) => [element.id, only(element, movedFrom(list, element))] as const).filter(([, part]) => Object.keys(part).length);
      if (moved.length) bound[DEVICE_LIST[list as keyof typeof DEVICE_LIST]] = Object.fromEntries(moved);
    }
    files[`floors/${floor.id}.json`] = kept;
    if (Object.keys(bound).length) files[`devices/${floor.id}.json`] = bound;
  }

  const symbols = isObject(card.symbols) ? card.symbols : {};
  const models = isObject(oldModels) ? oldModels : {};
  const pathOf = (name: string) => `models/${themes[name] ? `${themes[name]}/` : ""}${name}.json`;
  let shaped = 0;
  for (const [name, model] of Object.entries(models)) {
    const symbol = isObject(symbols[name]) ? symbols[name].parts : undefined;
    const own = symbol !== undefined && !plainRectangle(symbol);
    if (own) shaped += 1;
    files[pathOf(name)] = { ...(model as Json), ...(own && { symbol }) };
  }
  const used = new Set(floors.flatMap((floor) => listOf(floor.furniture).map(({ type }) => type)));
  const borrowed = Object.entries(symbols).filter(([name, symbol]) => !(name in models) && isObject(symbol) && isObject(symbol.model3d));
  for (const [name, symbol] of borrowed) {
    if (!used.has(name)) continue;
    files[pathOf(name)] = without((symbol as Json).model3d as Json, ["version", "units"]);
    report.push(`model "${name}" comes from the old card's own symbol: its 3D shape is kept, its 2D symbol is not`);
  }

  report.unshift(
    `${floors.length} floors, ${Object.keys(files).filter((path) => path.startsWith("models/")).length} models, ${shaped} of them with a 2D symbol of their own`,
    ...[...counts].sort().map(([what, times]) => `dropped ${what} (${times}x)`),
  );
  return { files, report };
}

function tokens(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return value.length ? value.flatMap((item, at) => tokens(item, `${path}[${at}]`)) : [`${path}=[]`];
  if (isObject(value)) return Object.entries(value).flatMap(([key, item]) => tokens(item, path ? `${path}.${key}` : key));
  return [`${path}=${JSON.stringify(value)}`];
}

const order = (list: Json[]) => list.map(({ id }) => id).join(" ");

function difference(was: unknown, now: unknown): string | undefined {
  const [before, after] = [tokens(was).sort(), tokens(now).sort()];
  const left = [...after];
  const lost = before.filter((token) => {
    const at = left.indexOf(token);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
  if (!lost.length && !left.length) return undefined;
  const some = (list: string[]) => `${list.slice(0, 4).join(", ")}${list.length > 4 ? ` and ${list.length - 4} more` : ""}`;
  return [lost.length && `lost ${some(lost)}`, left.length && `gained ${some(left)}`].filter(Boolean).join("; ");
}

export function differences(config: unknown, oldModels: unknown, { house, models, devices }: Source, extra: Json = {}): string[] {
  const card = cardOf(config);
  const found: string[] = [];
  const compare = (what: string, was: unknown, now: unknown) => {
    const differs = difference(was, now);
    if (differs) found.push(`${what}: ${differs}`);
  };
  const { defaultFloor, ...top } = without(card, [...CARD_DROPPED, "floors", "symbols"]);
  const general = without(devices as unknown as Json, ["format", "floors"]);
  const kept = without(house as unknown as Json, ["format", "floors", "models", ...Object.keys(extra)]);
  compare("the house", { ...top, ...(defaultFloor !== undefined && { floor: defaultFloor }) }, { ...kept, ...general, lighting: { ...(kept.lighting as Json), ...(general.lighting as Json) } });
  if (order(listOf(card.floors)) !== order(house.floors as unknown as Json[])) found.push("the house: the floors are in another order");

  const oldFloors = listOf(card.floors);
  if (oldFloors.length !== house.floors.length) found.push(`the house: ${oldFloors.length} floors became ${house.floors.length}`);
  for (const floor of oldFloors) {
    const now = house.floors.find(({ id }) => id === floor.id) as unknown as Json | undefined;
    const on = `floor "${floor.id}"`;
    if (!now) {
      found.push(`${on}: is gone`);
      continue;
    }
    const bound = (devices.floors?.[String(floor.id)] ?? {}) as unknown as Json;
    compare(on, without(floor, [...LISTS, "texts"]), without(now, LISTS));
    for (const list of LISTS) {
      const before = listOf(floor[list]);
      const after = listOf(list === "items" ? bound.badges : now[list]);
      if (before.length !== after.length) found.push(`${on}: ${before.length} ${list} became ${after.length}`);
      else if (order(before) !== order(after)) found.push(`${on}: the ${list} are in another order`);
      for (const element of before) {
        const same = after.find(({ id }) => id === element.id);
        const extra = list in DEVICE_LIST && isObject(bound[list]) ? (bound[list] as Json)[String(element.id)] : undefined;
        if (!same) found.push(`${on}: ${list} "${element.id}" is gone`);
        else compare(`${on}: ${list} "${element.id}"`, without(element, droppedFrom(list, element)), { ...same, ...(extra as Json | undefined) });
      }
    }
  }

  const symbols = isObject(card.symbols) ? card.symbols : {};
  for (const [name, model] of Object.entries(isObject(oldModels) ? oldModels : {})) {
    const now = models.models[name] as unknown as Json | undefined;
    if (!now) {
      found.push(`model "${name}": is gone`);
      continue;
    }
    compare(`model "${name}"`, model, without(now, ["symbol"]));
    const symbol = isObject(symbols[name]) ? symbols[name].parts : undefined;
    if (symbol !== undefined && !plainRectangle(symbol)) compare(`symbol of model "${name}"`, symbol, now.symbol);
  }
  return found;
}
