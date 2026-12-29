import type { SchemaError } from "./schema.ts";

const MOST = 12;

function line({ instancePath, keyword, message, params }: SchemaError): string {
  const at = instancePath.slice(1) || "the file";
  if (keyword === "additionalProperties") return `${at} has an unknown key "${params.additionalProperty}"`;
  if (keyword === "required") return `${at} misses "${params.missingProperty}"`;
  if (keyword === "enum") return `${at} must be one of ${(params.allowedValues as unknown[]).map((value) => JSON.stringify(value)).join(", ")}`;
  return `${at} ${message}`;
}

export const trimmed = (lines: string[]) => (lines.length > MOST ? [...lines.slice(0, MOST), `and ${lines.length - MOST} more`] : lines);

export const described = (errors: SchemaError[], where: string) => trimmed([...new Set(errors.map(line))]).map((problem) => `${where}: ${problem}`);
