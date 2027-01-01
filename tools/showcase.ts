import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as drawn from "@mdi/js";
import type { Action, Badge, DeviceFile, HouseFile } from "../src/format.ts";

const [house, card, to] = process.argv.slice(2);
if (!house || !card || !to) {
  console.error("usage: node tools/showcase.ts <built house folder> <card file> <result folder>");
  process.exit(2);
}

interface Shown {
  name?: string;
  state?: string;
  attributes?: Record<string, unknown>;
}

interface Choice {
  badges?: Record<string, Shown>;
  rooms?: Record<string, string>;
}

interface Made {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

const HOUSE = "house.json";
const DEVICES = "devices.json";
const CHOICE = "showcase.json";
const HIDDEN = ["alarm_control_panel", "camera", "device_tracker", "image", "lock", "person"];
const TAPPED = ["cover", "fan", "input_boolean", "light", "media_player", "switch"];
const CARD_ICONS = ["mdi:plus", "mdi:minus", "mdi:home-outline", "mdi:restore", "mdi:reload", "mdi:white-balance-sunny", "mdi:weather-night"];
const WEATHER = "weather.demo";
const KINDS: Record<string, string> = { climate: "Thermostat", cover: "Shutter", light: "Lamp", media_player: "Media player", sensor: "Sensor", switch: "Switch" };
const STARTS: Record<string, Shown> = {
  climate: { state: "heat", attributes: { temperature: 21, current_temperature: 20.5, hvac_action: "heating" } },
  cover: { state: "open", attributes: { current_position: 100 } },
  media_player: { state: "playing" },
  sensor: { state: "idle" },
};
const READINGS: Record<string, Shown> = {
  "mdi:solar-power": { state: "1250", attributes: { unit_of_measurement: "W" } },
  "mdi:meter-electric": { state: "320", attributes: { unit_of_measurement: "W" } },
  "mdi:water-boiler": { state: "58", attributes: { unit_of_measurement: "°C" } },
  "mdi:thermometer": { state: "20.5", attributes: { unit_of_measurement: "°C" } },
  "mdi:water-percent": { state: "45", attributes: { unit_of_measurement: "%" } },
};

const read = <T>(name: string): T => JSON.parse(readFileSync(join(house, name), "utf8"));
const real = read<DeviceFile>(DEVICES);
const choice = existsSync(join(house, CHOICE)) ? read<Choice>(CHOICE) : undefined;

const domainOf = (entity: string) => entity.split(".")[0] ?? "";
const isShown = (entity: string | undefined): entity is string => entity !== undefined && !HIDDEN.includes(domainOf(entity));
const tapOf = (entity: string): { tap_action: Action } => ({ tap_action: { action: TAPPED.includes(domainOf(entity)) ? "toggle" : "more-info" } });

const invented = new Map<string, string>();
const states: Record<string, Made> = {};
const made = (entity: string, shown: Shown = {}, icon?: string) => {
  const domain = domainOf(entity);
  const id = invented.get(entity) ?? `${domain}.demo_${[...invented.values()].filter((other) => domainOf(other) === domain).length + 1}`;
  invented.set(entity, id);
  const start = { ...STARTS[domain], ...(domain === "sensor" && icon ? READINGS[icon] : {}) };
  const before = states[id];
  states[id] = {
    entity_id: id,
    state: shown.state ?? before?.state ?? start.state ?? "on",
    attributes: { friendly_name: KINDS[domain] ?? "Device", ...start.attributes, ...before?.attributes, ...(shown.name !== undefined && { friendly_name: shown.name }), ...shown.attributes },
  };
  return id;
};

const badgeOf = ({ id, entity, x, y, elevation, icon, name, showName, showState, stateColor, activeColor, color, badgeContent, attribute, readings, hideStateMatch, facing, size, labelSize }: Badge): Badge[] => {
  const shown = choice ? choice.badges?.[id] : {};
  if (!shown || !isShown(entity)) return [];
  const label = shown.name ?? name;
  const kept = { id, x, y, elevation, icon, name: label, showName, showState, stateColor, activeColor, color, badgeContent, attribute, readings, hideStateMatch, facing, size, labelSize };
  return [{ ...kept, entity: made(entity, { ...shown, name: label }, icon), ...tapOf(entity) }];
};

const floors: DeviceFile["floors"] = {};
for (const [id, floor] of Object.entries(real.floors ?? {})) {
  floors[id] = {
    badges: (floor.badges ?? []).flatMap(badgeOf),
    furniture: Object.fromEntries(Object.entries(floor.furniture ?? {}).flatMap(([piece, { entity, activeColor }]) => (isShown(entity) ? [[piece, { entity: made(entity), activeColor, ...tapOf(entity) }]] : []))),
    openings: Object.fromEntries(Object.entries(floor.openings ?? {}).flatMap(([opening, { shutterEntity }]) => (isShown(shutterEntity) ? [[opening, { shutterEntity: made(shutterEntity), ...tapOf(shutterEntity) }]] : []))),
    lamps: Object.fromEntries(Object.entries(floor.lamps ?? {}).flatMap(([lamp, { entity }]) => (isShown(entity) ? [[lamp, { entity: made(entity) }]] : []))),
  };
}
states[WEATHER] = { entity_id: WEATHER, state: "partlycloudy", attributes: { friendly_name: "Weather", cloud_coverage: 20 } };

const plan = read<HouseFile>(HOUSE);
const renamed = { ...plan, floors: plan.floors.map((floor) => ({ ...floor, ...(floor.areas && { areas: floor.areas.map((area) => ({ ...area, name: choice?.rooms?.[area.name] ?? area.name })) }) })) };
const unknown = Object.keys(choice?.rooms ?? {}).filter((name) => !plan.floors.some(({ areas = [] }) => areas.some((area) => area.name === name)));
if (unknown.length) {
  console.error(`${CHOICE}: no room is called ${unknown.map((name) => `"${name}"`).join(", ")}`);
  process.exit(1);
}

const badges = Object.values(floors).flatMap((floor) => floor.badges ?? []);
const icons = [...new Set([...CARD_ICONS, ...badges.flatMap(({ icon, stateColor = [] }) => [icon, ...stateColor.flatMap((rule) => rule.icon ?? [])])])];
const pathOf = (icon: string) => (drawn as Record<string, string>)[icon.replace(/^mdi:/, "mdi-").replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())];

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(house, join(to, "house"), { recursive: true, filter: (file) => ![HOUSE, DEVICES, CHOICE].some((name) => file.endsWith(name)) });
writeFileSync(join(to, "house", HOUSE), JSON.stringify(renamed));
writeFileSync(join(to, "house", DEVICES), JSON.stringify({ format: real.format, lighting: { clouds: WEATHER }, floors }));
writeFileSync(join(to, "states.json"), JSON.stringify(states));
writeFileSync(join(to, "icons.json"), JSON.stringify(Object.fromEntries(icons.flatMap((icon) => (pathOf(icon) ? [[icon, pathOf(icon)]] : [])))));
copyFileSync(card, join(to, "house-card.js"));
copyFileSync(new URL("../showcase/index.html", import.meta.url), join(to, "index.html"));
console.log(`${Object.keys(choice?.rooms ?? {}).length} rooms renamed, ${badges.length} badges${choice ? " from the list of the house" : ""}, ${invented.size} devices under invented names, ${icons.length} icons`);
