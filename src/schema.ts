import devices from "../schema/devices.schema.json" with { type: "json" };
import house from "../schema/house.schema.json" with { type: "json" };
import models from "../schema/models.schema.json" with { type: "json" };

export interface Schema {
  $ref?: string;
  $defs?: Record<string, Schema>;
  type?: string;
  enum?: unknown[];
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  [annotation: string]: unknown;
}

export interface SchemaError {
  instancePath: string;
  keyword: string;
  message?: string;
  params: Record<string, unknown>;
}

export const KEYWORDS = ["$ref", "type", "enum", "properties", "required", "additionalProperties", "items", "minItems", "maxItems"];
export const ANNOTATIONS = ["$schema", "$id", "$defs", "title"];
export const SCHEMAS = { house, models, devices } as unknown as Record<"house" | "models" | "devices", Schema>;
export type Kind = keyof typeof SCHEMAS;

const typeOf = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value === "number" && Number.isInteger(value) ? "integer" : typeof value);

const matches = (type: string, value: unknown) => typeOf(value) === type || (type === "number" && typeOf(value) === "integer");

export function errorsOf(root: Schema, value: unknown): SchemaError[] {
  const errors: SchemaError[] = [];
  const visit = (schema: Schema, at: unknown, instancePath: string) => {
    if (schema.$ref) return visit(root.$defs?.[schema.$ref.replace("#/$defs/", "")] ?? {}, at, instancePath);
    const fail = (keyword: string, message: string, params: Record<string, unknown> = {}) => errors.push({ instancePath, keyword, message, params });
    if (schema.enum && !schema.enum.includes(at)) return fail("enum", "must be one of the allowed values", { allowedValues: schema.enum });
    if (schema.type && !matches(schema.type, at)) return fail("type", `must be ${schema.type}`);
    if (Array.isArray(at)) {
      if (schema.minItems !== undefined && at.length < schema.minItems) fail("minItems", `must have at least ${schema.minItems} items`);
      if (schema.maxItems !== undefined && at.length > schema.maxItems) fail("maxItems", `must have at most ${schema.maxItems} items`);
      if (schema.items) at.forEach((item, index) => visit(schema.items as Schema, item, `${instancePath}/${index}`));
    } else if (typeof at === "object" && at !== null) {
      for (const missingProperty of schema.required ?? []) if (!(missingProperty in at)) fail("required", "misses a key", { missingProperty });
      for (const [key, inner] of Object.entries(at)) {
        const known = schema.properties?.[key];
        if (known) visit(known, inner, `${instancePath}/${key}`);
        else if (schema.additionalProperties === false) fail("additionalProperties", "has an unknown key", { additionalProperty: key });
        else if (typeof schema.additionalProperties === "object") visit(schema.additionalProperties, inner, `${instancePath}/${key}`);
      }
    }
  };
  visit(root, value, "");
  return errors;
}
