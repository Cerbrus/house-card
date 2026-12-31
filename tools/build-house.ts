import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Part } from "../src/format.ts";
import { readSource } from "./lib/source.ts";

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error("usage: node tools/build-house.ts <source folder> <result folder>");
  process.exit(2);
}

const { house, models, devices, problems } = readSource(from);
const imagesOf = (parts: Part[]): string[] => parts.flatMap((part) => [...(part.prints ?? []).map(({ image }) => image), ...(part.part ? imagesOf([part.part]) : [])]);
const images = [...new Set(Object.values(models.models).flatMap(({ parts }) => imagesOf(parts)))];
problems.push(...images.filter((image) => !existsSync(join(from, image))).map((image) => `${image}: a print names this image, but the file is not there`));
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
for (const image of images) {
  mkdirSync(dirname(join(to, image)), { recursive: true });
  copyFileSync(join(from, image), join(to, image));
}
const pieces = house.floors.reduce((sum, floor) => sum + (floor.furniture?.length ?? 0), 0);
console.log(`version: ${hash.digest("hex").slice(0, 8)}`);
console.log(`${house.floors.length} floors, ${pieces} pieces of furniture, ${Object.keys(models.models).length} models${images.length ? `, ${images.length} images` : ""}: ${written.join(", ")}`);
