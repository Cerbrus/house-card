import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { formatProblem } from "../../src/check.ts";
import { FORMAT } from "../../src/format.ts";
import type { DeviceFile, HouseFile, ModelFile } from "../../src/format.ts";
import { described } from "../../src/problems.ts";
import { referenceProblems } from "../../src/references.ts";
import { type Kind, SCHEMAS, type SchemaError, errorsOf } from "../../src/schema.ts";

export interface Source {
  house: HouseFile;
  models: ModelFile;
  devices: DeviceFile;
  problems: string[];
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

const slashed = (path: string) => path.replaceAll("\\", "/");

const NOTE = "note";

function unnoted<T>(value: T): T {
  if (Array.isArray(value)) return value.map(unnoted) as T;
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== NOTE).map(([key, inner]) => [key, unnoted(inner)])) as T;
}

function filesUnder(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => (entry.isDirectory() ? (entry.name.startsWith("_") ? [] : filesUnder(join(folder, entry.name))) : [join(folder, entry.name)]));
}

export function readSource(folder: string): Source {
  const problems: string[] = [];
  const named = (path: string) => slashed(relative(folder, path));
  const read = (path: string): Json | undefined => {
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      problems.push(`${named(path)}: cannot be read (${existsSync(path) ? "is not valid JSON" : "does not exist"})`);
      return undefined;
    }
    if (isObject(value)) return unnoted(value);
    problems.push(`${named(path)}: is not a JSON object`);
    return undefined;
  };
  const labelled = (kind: string, id: string) => (existsSync(join(folder, kind, id)) ? `${kind}/${id}` : `${kind}/${id}.json`);
  const parted = (kind: string, id: string): Json | undefined => {
    const whole = join(folder, kind, `${id}.json`);
    const parts = filesUnder(join(folder, kind, id)).filter((path) => extname(path) === ".json");
    if (!parts.length) return read(whole);
    if (existsSync(whole)) problems.push(`${kind}/${id}.json: exists next to the folder ${kind}/${id}, keep one of them`);
    const merged: Json = {};
    for (const path of parts) {
      for (const [key, value] of Object.entries(read(path) ?? {})) {
        const had = merged[key];
        if (had === undefined) merged[key] = value;
        else if (Array.isArray(had) && Array.isArray(value)) merged[key] = [...had, ...value];
        else if (isObject(had) && isObject(value)) merged[key] = { ...had, ...value };
        else problems.push(`${named(path)}: "${key}" is set in another file of ${kind}/${id} already`);
      }
    }
    return merged;
  };
  const run = (path: string): Json | undefined => {
    try {
      const value: unknown = JSON.parse(execFileSync(process.env.PYTHON ?? "python", [path], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
      if (isObject(value)) return unnoted(value);
      problems.push(`${named(path)}: must print a JSON object of models by name`);
    } catch (error) {
      problems.push(`${named(path)}: failed (${String(error instanceof Error ? error.message : error).split("\n").find((line) => line.trim() && !line.startsWith("Command failed")) ?? "no output"})`);
    }
    return undefined;
  };

  const top = read(join(folder, "house.json")) ?? {};
  const versioned = formatProblem(top, "house.json");
  if (versioned && !problems.some((problem) => problem.startsWith("house.json"))) problems.push(versioned);
  const floorIds = Array.isArray(top.floors) ? top.floors.filter((id): id is string => typeof id === "string") : [];
  if (!floorIds.length && !problems.length) problems.push('house.json: "floors" must list the ids of the floors, in order');
  const floors = floorIds.flatMap((id) => {
    const floor = parted("floors", id);
    if (floor && floor.id !== id) problems.push(`${labelled("floors", id)}: its "id" must be "${id}"`);
    return floor ? [{ id, floor }] : [];
  });

  const models: Json = {};
  const origin = new Map<string, string>();
  const add = (name: string, model: unknown, path: string) => {
    if (origin.has(name)) problems.push(`${named(path)}: model "${name}" exists already in ${origin.get(name)}`);
    else {
      origin.set(name, named(path));
      models[name] = model;
    }
  };
  for (const path of filesUnder(join(folder, "models"))) {
    const name = basename(path, extname(path));
    if (name.startsWith("_")) continue;
    if (extname(path) === ".json") {
      const model = read(path);
      if (model) add(name, model, path);
    } else if (extname(path) === ".py") {
      for (const [made, model] of Object.entries(run(path) ?? {})) add(made, model, path);
    }
  }

  const general = existsSync(join(folder, "devices.json")) ? (read(join(folder, "devices.json")) ?? {}) : { format: FORMAT };
  const bound: Json = {};
  const deviceFolder = join(folder, "devices");
  const boundIds = existsSync(deviceFolder) ? [...new Set(readdirSync(deviceFolder).filter((name) => !name.startsWith("_")).map((name) => basename(name, ".json")))] : [];
  for (const id of boundIds.sort()) {
    const own = parted("devices", id);
    if (own) bound[id] = own;
  }

  const house = { ...top, floors: floors.map(({ floor }) => floor), models: ["models.json"] } as unknown as HouseFile;
  const modelFile = { format: FORMAT, models } as unknown as ModelFile;
  const devices = { ...general, ...(Object.keys(bound).length && { floors: bound }) } as unknown as DeviceFile;
  if (problems.length) return { house, models: modelFile, devices, problems };

  const placed = (kind: Kind, value: unknown, fileOf: (parts: string[]) => [string, number]) => {
    const groups = new Map<string, SchemaError[]>();
    for (const error of errorsOf(SCHEMAS[kind], value)) {
      const parts = error.instancePath.split("/").slice(1);
      const [file, used] = fileOf(parts);
      groups.set(file, [...(groups.get(file) ?? []), { ...error, instancePath: `/${parts.slice(used).join("/")}`.replace(/\/$/, "") }]);
    }
    for (const [file, errors] of groups) problems.push(...described(errors, file));
  };
  placed("house", house, (parts) => (parts[0] === "floors" && parts[1] !== undefined && floors[Number(parts[1])] ? [labelled("floors", floors[Number(parts[1])]!.id), 2] : ["house.json", 0]));
  placed("models", modelFile, (parts) => (parts[0] === "models" && parts[1] !== undefined && origin.has(parts[1]) ? [origin.get(parts[1])!, 2] : ["models", 0]));
  placed("devices", devices, (parts) => (parts[0] === "floors" && parts[1] !== undefined ? [labelled("devices", parts[1]), 2] : ["devices.json", 0]));
  if (!problems.length) problems.push(...referenceProblems(house, modelFile.models, devices));
  return { house, models: modelFile, devices, problems };
}
