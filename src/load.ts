import { deviceProblems, houseProblems, modelProblems } from "./check.ts";
import type { CardConfig, Source } from "./config.ts";
import type { DeviceFile, HouseFile, Model, ModelFile } from "./format.ts";
import { trimmed } from "./problems.ts";
import { referenceProblems } from "./references.ts";

export type Reader = (address: string) => Promise<unknown>;

export interface Loaded {
  house: HouseFile;
  models: Record<string, Model>;
  devices?: DeviceFile;
  picture?: (name: string) => string;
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

export const versioned = (address: string, version: string | undefined) => (version === undefined ? address : `${address}${address.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`);

export const readJson: Reader = async (address) => {
  const response = await fetch(address, { cache: "no-cache" });
  if (!response.ok) throw new Error(`answered ${response.status}`);
  return response.json().catch(() => {
    throw new Error("is not valid JSON");
  });
};

interface Checked<T> {
  where: string;
  value?: T;
  problems: string[];
}

async function checked<T>(source: Source, inline: string, read: Reader, problemsOf: (value: unknown, where: string) => string[]): Promise<Checked<T>> {
  const where = typeof source === "string" ? source : inline;
  let value: unknown = source;
  if (typeof source === "string") {
    try {
      value = await read(source);
    } catch (error) {
      return { where, problems: [`${where}: cannot be read (${error instanceof Error ? error.message : error})`] };
    }
  }
  const problems = problemsOf(value, where);
  return problems.length ? { where, problems } : { where, value: value as T, problems };
}

export async function load(config: CardConfig, given: Reader = readJson): Promise<Loaded> {
  const read: Reader = (address) => given(versioned(address, config.version));
  const [house, devices] = await Promise.all([
    checked<HouseFile>(config.house, "the house in the card", read, houseProblems),
    config.devices === undefined ? undefined : checked<DeviceFile>(config.devices, "the devices in the card", read, deviceProblems),
  ]);
  const base = typeof config.house === "string" ? config.house : "";
  const files = await Promise.all((house.value?.models ?? []).map((name) => checked<ModelFile>(beside(base, name), "", read, modelProblems)));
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
  const dangling = referenceProblems(house.value, models, devices?.value);
  if (dangling.length) throw new Unreadable(trimmed(dangling));
  return { house: house.value, models, ...(devices?.value && { devices: devices.value }), picture: (name) => versioned(beside(base, name), config.version) };
}
