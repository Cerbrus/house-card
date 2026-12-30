import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { convert, differences } from "./lib/convert.ts";
import { pretty } from "./lib/pretty.ts";
import { readSource } from "./lib/source.ts";

const args = process.argv.slice(2);
const at = args.indexOf("--themes");
const themesPath = at < 0 ? undefined : args.splice(at, 2)[1];
const extraAt = args.indexOf("--extra");
const extraPath = extraAt < 0 ? undefined : args.splice(extraAt, 2)[1];
const [configPath, modelsPath, to] = args;
if (!configPath || !modelsPath || !to) {
  console.error("usage: node tools/convert.ts <config.json> <models.json> <new source folder> [--themes <themes.json>] [--extra <house keys.json>]");
  process.exit(2);
}
if (existsSync(to) && readdirSync(to).length) {
  console.error(`${to} is not empty; the converter only writes into a new or empty folder`);
  process.exit(2);
}

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const [config, models] = [json(configPath), json(modelsPath)];
const extra = extraPath ? json(extraPath) : {};
const { files, report } = convert(config, models, themesPath ? json(themesPath) : {}, extra);
for (const [path, content] of Object.entries(files)) {
  mkdirSync(dirname(join(to, path)), { recursive: true });
  writeFileSync(join(to, path), `${pretty(content)}\n`);
}
console.log(report.join("\n"));
console.log(`${Object.keys(files).length} files written to ${to}`);

const source = readSource(to);
const differing = differences(config, models, source, extra);
console.log(differing.length ? `\n${differing.length} differences between the old map and the new files:\n${differing.join("\n")}` : "\nevery value of the old map is in the new files, unchanged");
console.log(source.problems.length ? `\n${source.problems.length} problems the build will refuse:\n${source.problems.join("\n")}` : "the new files pass the schemas and the reference check");
if (differing.length || source.problems.length) process.exitCode = 1;
