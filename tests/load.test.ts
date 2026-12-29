import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cardConfig } from "../src/config";
import { type Reader, Unreadable, beside, load } from "../src/load";

const example = (name: string) => JSON.parse(readFileSync(new URL(`../examples/house/${name}`, import.meta.url), "utf8"));

const shelf = (files: Record<string, unknown>): Reader => async (address) => {
  if (!(address in files)) throw new Error("answered 404");
  return files[address];
};

const files = () => ({ "/data/house.json": example("house.json"), "/data/models.json": example("models.json"), "/data/devices.json": example("devices.json") });

const problemsOf = (attempt: Promise<unknown>) => attempt.then(() => [], (error: Unreadable) => error.problems);

describe("load", () => {
  it("reads the house, the models it names and the devices", async () => {
    const loaded = await load({ house: "/data/house.json", devices: "/data/devices.json" }, shelf(files()));
    expect(loaded.house.floors.map(({ id }) => id)).toEqual(["ground", "first"]);
    expect(Object.keys(loaded.models)).toEqual(["floor-lamp"]);
    expect(loaded.devices?.badges).toHaveLength(1);
  });

  it("takes the content itself in place of an address", async () => {
    const loaded = await load({ house: { ...example("house.json"), models: [example("models.json")] } }, shelf({}));
    expect(Object.keys(loaded.models)).toEqual(["floor-lamp"]);
    expect(loaded.devices).toBeUndefined();
  });

  it("names every file that cannot be read", async () => {
    const { "/data/models.json": gone, ...rest } = files();
    expect(await problemsOf(load({ house: "/data/house.json", devices: "/data/none.json" }, shelf(rest)))).toEqual([
      "/data/models.json: cannot be read (answered 404)",
      "/data/none.json: cannot be read (answered 404)",
    ]);
  });

  it("refuses a file made for a newer card", async () => {
    const newer = { ...files(), "/data/house.json": { ...example("house.json"), format: 2 } };
    expect(await problemsOf(load({ house: "/data/house.json" }, shelf(newer)))).toEqual(["/data/house.json: is format 2, this card reads up to format 1. Update the card"]);
  });

  it("refuses a file without a format, without floors, or that is no object", async () => {
    const { format, ...unversioned } = example("house.json");
    expect(await problemsOf(load({ house: unversioned }, shelf({})))).toEqual(['the house in the card: has no "format" number']);
    expect(await problemsOf(load({ house: { format: 1, floors: [] } }, shelf({})))).toEqual(['the house in the card: has no "floors"']);
    expect(await problemsOf(load({ house: "/list.json" }, shelf({ "/list.json": [] })))).toEqual(["/list.json: is not a JSON object"]);
  });

  it("reports a model that two lists define", async () => {
    const twice = { ...files(), "/data/house.json": { ...example("house.json"), models: ["models.json", "more/models.json"] }, "/data/more/models.json": example("models.json") };
    expect(await problemsOf(load({ house: "/data/house.json" }, shelf(twice)))).toEqual(['/data/more/models.json: model "floor-lamp" exists already']);
  });
});

describe("beside", () => {
  it("finds a file next to another, and leaves full addresses alone", () => {
    expect(beside("/local/house/house.json", "models.json")).toBe("/local/house/models.json");
    expect(beside("https://example.test/a/house.json", "models/all.json")).toBe("https://example.test/a/models/all.json");
    expect(beside("/local/house/house.json", "/elsewhere/models.json")).toBe("/elsewhere/models.json");
    expect(beside("house.json", "models.json")).toBe("models.json");
  });
});

describe("cardConfig", () => {
  it("keeps what the card understands", () => {
    expect(cardConfig({ type: "custom:house-card", house: "/a.json", devices: { format: 1 }, floor: "ground" })).toEqual({ house: "/a.json", devices: { format: 1 }, floor: "ground" });
  });

  it("needs a house", () => {
    expect(() => cardConfig({ type: "custom:house-card" })).toThrow(/needs "house"/);
    expect(() => cardConfig({ house: "" })).toThrow(/needs "house"/);
    expect(() => cardConfig({ house: "/a.json", floor: 1 })).toThrow(/"floor"/);
  });
});
