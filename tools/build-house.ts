import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readSource } from "./lib/source.ts";

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error("usage: node tools/build-house.ts <source folder> <result folder>");
  process.exit(2);
}

const { house, models, devices, problems } = readSource(from);
if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} problem${problems.length === 1 ? "" : "s"}, nothing written`);
  process.exit(1);
}

mkdirSync(to, { recursive: true });
const hash = createHash("sha256");
const written = Object.entries({ "house.json": house, "models.json": models, "devices.json": devices }).map(([name, content]) => {
  const text = JSON.stringify(content);
  hash.update(text);
  writeFileSync(join(to, name), text);
  return `${name} ${(text.length / 1024).toFixed(1)} kB`;
});
const pieces = house.floors.reduce((sum, floor) => sum + (floor.furniture?.length ?? 0), 0);
console.log(`version: ${hash.digest("hex").slice(0, 8)}`);
console.log(`${house.floors.length} floors, ${pieces} pieces of furniture, ${Object.keys(models.models).length} models: ${written.join(", ")}`);
