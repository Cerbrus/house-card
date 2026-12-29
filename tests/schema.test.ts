import { describe, expect, it } from "vitest";
import { ANNOTATIONS, KEYWORDS, SCHEMAS, type Schema, errorsOf } from "../src/schema.ts";

const SUBSCHEMAS = ["items", "additionalProperties"];

function unknownKeywords(schema: Schema, path: string): string[] {
  const own = Object.keys(schema).filter((key) => !KEYWORDS.includes(key) && !ANNOTATIONS.includes(key)).map((key) => `${path}: ${key}`);
  const inner = [
    ...Object.entries(schema.properties ?? {}).map(([key, value]) => [`${path}/${key}`, value] as const),
    ...Object.entries(schema.$defs ?? {}).map(([key, value]) => [`${path}/$defs/${key}`, value] as const),
    ...SUBSCHEMAS.filter((key) => typeof schema[key] === "object").map((key) => [`${path}/${key}`, schema[key] as Schema] as const),
  ];
  return [...own, ...inner.flatMap(([at, value]) => unknownKeywords(value, at))];
}

describe("the schemas", () => {
  it("use only what the checker understands", () => {
    for (const [kind, schema] of Object.entries(SCHEMAS)) expect(unknownKeywords(schema, kind)).toEqual([]);
  });

  it("point only at definitions that exist", () => {
    for (const schema of Object.values(SCHEMAS)) {
      const refs = [...JSON.stringify(schema).matchAll(/"\$ref":"#\/\$defs\/(\w+)"/g)].map(([, name]) => name!);
      expect(refs.filter((name) => !schema.$defs?.[name])).toEqual([]);
    }
  });
});

describe("errorsOf", () => {
  const schema: Schema = {
    type: "object",
    additionalProperties: false,
    required: ["id", "at"],
    properties: { id: { type: "string" }, at: { $ref: "#/$defs/pair" }, side: { enum: ["left", "right"] }, count: { type: "integer" }, named: { type: "object", additionalProperties: { type: "number" } } },
    $defs: { pair: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 } },
  };
  const found = (value: unknown) => errorsOf(schema, value).map(({ instancePath, keyword }) => `${instancePath} ${keyword}`);

  it("accepts what fits", () => {
    expect(found({ id: "a", at: [1, 2.5], side: "left", count: 3, named: { one: 1 } })).toEqual([]);
  });

  it("finds every mistake, with its place", () => {
    expect(found({ at: [1, "2", 3], side: "top", count: 1.5, named: { one: "1" }, extra: true })).toEqual([
      " required",
      "/at maxItems",
      "/at/1 type",
      "/side enum",
      "/count type",
      "/named/one type",
      " additionalProperties",
    ]);
    expect(found([])).toEqual([" type"]);
    expect(found({ id: null, at: [1] })).toEqual(["/id type", "/at minItems"]);
  });
});
