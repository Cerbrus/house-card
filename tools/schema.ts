import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { compile } from "json-schema-to-typescript";

const KINDS = ["house", "models", "devices"];
const folder = new URL("../src/generated/", import.meta.url);
const schemas = KINDS.map((kind) => JSON.parse(readFileSync(new URL(`../schema/${kind}.schema.json`, import.meta.url), "utf8")));

const types = await Promise.all(schemas.map((schema) => compile(schema, schema.title, { bannerComment: "", additionalProperties: false, declareExternallyReferenced: true, format: false })));
const seen = new Set<string>();
const blocks = types.join("\n").split(/\n(?=export )/).filter((block) => {
  const name = /^export (?:interface|type) (\w+)/.exec(block)?.[1];
  if (!name) return block.trim() !== "";
  if (seen.has(name)) return false;
  seen.add(name);
  return true;
});
mkdirSync(folder, { recursive: true });
writeFileSync(new URL("format.ts", folder), `${blocks.map((block) => block.trim()).join("\n\n")}\n`);
console.log(`generated ${seen.size} types`);
