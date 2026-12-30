import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cardConfig } from "../src/config.ts";
import { type Reader, Unreadable, beside, load, versioned } from "../src/load.ts";
import { readSource } from "../tools/lib/source.ts";

const example = readSource(fileURLToPath(new URL("../examples/house", import.meta.url)));
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

const shelf = (files: Record<string, unknown>): Reader => async (address) => {
  if (!(address in files)) throw new Error("answered 404");
  return files[address];
};

const files = () => ({ "/data/house.json": copy(example.house), "/data/models.json": copy(example.models), "/data/devices.json": copy(example.devices) });

const problemsOf = (attempt: Promise<unknown>) => attempt.then(() => [], (error: Unreadable) => error.problems);

describe("load", () => {
  it("reads the house, the models it names and the devices", async () => {
    const loaded = await load({ house: "/data/house.json", devices: "/data/devices.json" }, shelf(files()));
    expect(loaded.house.floors.map(({ id }) => id)).toEqual(["ground", "first", "whole"]);
    expect(Object.keys(loaded.models).sort()).toEqual(["bookcase", "crate", "floor-lamp", "sofa", "stairs", "vase"]);
    expect(loaded.devices?.floors?.ground?.badges).toHaveLength(4);
  });

  it("takes the content itself in place of an address", async () => {
    const loaded = await load({ house: { ...copy(example.house), models: ["/data/models.json"] }, devices: copy(example.devices) }, shelf(files()));
    expect(Object.keys(loaded.models)).toHaveLength(6);
    expect(loaded.devices?.lighting?.clouds).toBe("weather.example");
  });

  it("names every file that cannot be read", async () => {
    const { "/data/models.json": gone, ...rest } = files();
    expect(await problemsOf(load({ house: "/data/house.json", devices: "/data/none.json" }, shelf(rest)))).toEqual([
      "/data/models.json: cannot be read (answered 404)",
      "/data/none.json: cannot be read (answered 404)",
    ]);
  });

  it("refuses a file made for a newer card", async () => {
    const newer = { ...files(), "/data/house.json": { ...copy(example.house), format: 2 } };
    expect(await problemsOf(load({ house: "/data/house.json" }, shelf(newer)))).toEqual(["/data/house.json: is format 2, this card reads up to format 1. Update the card"]);
  });

  it("refuses a file without a format, or that is no object", async () => {
    const { format, ...unversioned } = copy(example.house);
    expect(await problemsOf(load({ house: unversioned }, shelf({})))).toEqual(['the house in the card: has no "format" number']);
    expect(await problemsOf(load({ house: "/list.json" }, shelf({ "/list.json": [] })))).toEqual(["/list.json: is not a JSON object"]);
  });

  it("says where a file breaks the schema", async () => {
    const house = copy(example.house);
    Object.assign(house.floors[0]!.walls![1]!, { thicknes: 30 });
    delete (house.floors[1]!.openings![0] as { length?: number }).length;
    const { floors, ...floorless } = copy(example.house);
    expect(await problemsOf(load({ house: "/data/house.json" }, shelf({ ...files(), "/data/house.json": house })))).toEqual(['/data/house.json: floors/0/walls/1 has an unknown key "thicknes"', '/data/house.json: floors/1/openings/0 misses "length"']);
    expect(await problemsOf(load({ house: floorless }, shelf({})))).toEqual(['the house in the card: the file misses "floors"']);
  });

  it("reports a model that two lists define", async () => {
    const twice = { ...files(), "/data/house.json": { ...copy(example.house), models: ["models.json", "more/models.json"] }, "/data/more/models.json": copy(example.models) };
    expect((await problemsOf(load({ house: "/data/house.json" }, shelf(twice))))[0]).toBe('/data/more/models.json: model "crate" exists already');
  });

  it("reports what points nowhere", async () => {
    const house = copy(example.house);
    house.floors[0]!.furniture![1]!.type = "couch";
    const devices = copy(example.devices);
    devices.floors!.ground!.lamps!.attic = { entity: "light.example_attic" };
    expect(await problemsOf(load({ house: "/data/house.json", devices: "/data/devices.json" }, shelf({ ...files(), "/data/house.json": house, "/data/devices.json": devices })))).toEqual([
      'floor "ground": furniture "sofa" is a "couch", and no model has that name',
      'devices of floor "ground": lamp "attic" does not exist on that floor',
    ]);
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

describe("a version", () => {
  it("is added to every address the card fetches, so a changed file gets a new address", async () => {
    const asked: string[] = [];
    const reader: Reader = async (address) => {
      asked.push(address);
      return shelf(files())(address.replace(/\?v=.*$/, ""));
    };
    await load({ house: "/data/house.json", devices: "/data/devices.json", version: "a1 b" }, reader);
    expect(asked.sort()).toEqual(["/data/devices.json?v=a1%20b", "/data/house.json?v=a1%20b", "/data/models.json?v=a1%20b"]);
    expect(versioned("/a.json?x=1", "2")).toBe("/a.json?x=1&v=2");
    expect(versioned("/a.json", undefined)).toBe("/a.json");
    expect(cardConfig({ house: "/a.json", version: 7 }).version).toBe("7");
    expect(() => cardConfig({ house: "/a.json", version: {} })).toThrow(/"version"/);
  });
});

describe("the view the card opens with", () => {
  it("is 2d or 3d", () => {
    expect(cardConfig({ house: "/a.json", view: "2d" }).view).toBe("2d");
    expect(cardConfig({ house: "/a.json" }).view).toBeUndefined();
    expect(() => cardConfig({ house: "/a.json", view: "4d" })).toThrow(/"view"/);
  });
});
