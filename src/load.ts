import type { CardConfig, Source } from "./config";
import { type DeviceFile, type HouseFile, type Model, type ModelFile, deviceProblems, houseProblems, modelProblems } from "./format";

export type Reader = (address: string) => Promise<unknown>;

export interface Loaded {
  house: HouseFile;
  models: Record<string, Model>;
  devices?: DeviceFile;
}

export class Unreadable extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(problems.join("\n"));
    this.problems = problems;
  }
}

const ABSOLUTE = /^([a-z][a-z0-9+.-]*:|\/)/i;

export const beside = (address: string, name: string) => (ABSOLUTE.test(name) ? name : address.slice(0, address.lastIndexOf("/") + 1) + name);

export const readJson: Reader = async (address) => {
  const response = await fetch(address, { cache: "no-cache" });
  if (!response.ok) throw new Error(`answered ${response.status}`);
  return response.json().catch(() => {
    throw new Error("is not valid JSON");
  });
};

interface Taken {
  where: string;
  value?: unknown;
  problems: string[];
}

async function take(source: Source, inline: string, read: Reader): Promise<Taken> {
  if (typeof source !== "string") return { where: inline, value: source, problems: [] };
  try {
    return { where: source, value: await read(source), problems: [] };
  } catch (error) {
    return { where: source, problems: [`${source}: cannot be read (${error instanceof Error ? error.message : error})`] };
  }
}

async function checked<T>(source: Source, inline: string, read: Reader, problemsOf: (value: unknown, where: string) => string[]): Promise<{ where: string; value?: T; problems: string[] }> {
  const taken = await take(source, inline, read);
  if (taken.problems.length) return taken as { where: string; problems: string[] };
  const problems = problemsOf(taken.value, taken.where);
  return problems.length ? { where: taken.where, problems } : { where: taken.where, value: taken.value as T, problems };
}

export async function load(config: CardConfig, read: Reader = readJson): Promise<Loaded> {
  const [house, devices] = await Promise.all([
    checked<HouseFile>(config.house, "the house in the card", read, houseProblems),
    config.devices === undefined ? undefined : checked<DeviceFile>(config.devices, "the devices in the card", read, deviceProblems),
  ]);
  const base = typeof config.house === "string" ? config.house : "";
  const files = await Promise.all((house.value?.models ?? []).map((source, at) => checked<ModelFile>(typeof source === "string" ? beside(base, source) : source, `model list ${at + 1} in the house`, read, modelProblems)));
  const models: Record<string, Model> = {};
  const doubles: string[] = [];
  for (const file of files) {
    for (const [name, model] of Object.entries(file.value?.models ?? {})) {
      if (name in models) doubles.push(`${file.where}: model "${name}" exists already`);
      else models[name] = model;
    }
  }
  const problems = [...house.problems, ...files.flatMap((file) => file.problems), ...doubles, ...(devices?.problems ?? [])];
  if (problems.length || !house.value) throw new Unreadable(problems);
  return { house: house.value, models, ...(devices?.value && { devices: devices.value }) };
}
