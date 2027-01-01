import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DeviceFile } from "../src/format.ts";

const [house, card, to] = process.argv.slice(2);
if (!house || !card || !to) {
  console.error("usage: node tools/showcase.ts <built house folder> <card file> <result folder>");
  process.exit(2);
}

const DEVICES = "devices.json";
const LIT = ["light", "switch"];
const GLOW = "#ffd54f";

const real: DeviceFile = JSON.parse(readFileSync(join(house, DEVICES), "utf8"));
const invented = new Map<string, string>();
const lampOf = (entity: string) => invented.get(entity) ?? invented.set(entity, `light.lamp_${invented.size + 1}`).get(entity)!;
const isLit = (entity: string | undefined): entity is string => entity !== undefined && LIT.includes(entity.split(".")[0] ?? "");

const floors: DeviceFile["floors"] = {};
for (const [id, floor] of Object.entries(real.floors ?? {})) {
  const furniture = Object.fromEntries(
    Object.entries(floor.furniture ?? {}).flatMap(([piece, { entity, activeColor }]) => (isLit(entity) ? [[piece, { entity: lampOf(entity), activeColor: activeColor ?? GLOW, tap_action: { action: "toggle" as const } }]] : [])),
  );
  const lamps = Object.fromEntries(Object.entries(floor.lamps ?? {}).flatMap(([lamp, { entity }]) => (entity === undefined ? [] : [[lamp, { entity: lampOf(entity) }]])));
  const kept = { ...(Object.keys(furniture).length && { furniture }), ...(Object.keys(lamps).length && { lamps }) };
  if (Object.keys(kept).length) floors[id] = kept;
}

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(house, join(to, "house"), { recursive: true, filter: (file) => !file.endsWith(DEVICES) });
writeFileSync(join(to, "house", DEVICES), JSON.stringify({ format: real.format, floors }));
copyFileSync(card, join(to, "house-card.js"));
copyFileSync(new URL("../showcase/index.html", import.meta.url), join(to, "index.html"));
console.log(`${invented.size} lamps under invented names, no badges, shutters, weather or actions of the house`);
