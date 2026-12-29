import { FORMAT } from "./format.ts";
import { described } from "./problems.ts";
import { type Kind, SCHEMAS, errorsOf } from "./schema.ts";

export function formatProblem(value: unknown, where: string): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return `${where}: is not a JSON object`;
  const { format } = value as { format?: unknown };
  if (typeof format !== "number" || !Number.isInteger(format) || format < 1) return `${where}: has no "format" number`;
  if (format > FORMAT) return `${where}: is format ${format}, this card reads up to format ${FORMAT}. Update the card`;
  return undefined;
}

const checker = (kind: Kind) => (value: unknown, where: string): string[] => {
  const problem = formatProblem(value, where);
  return problem ? [problem] : described(errorsOf(SCHEMAS[kind], value), where);
};

export const houseProblems = checker("house");
export const modelProblems = checker("models");
export const deviceProblems = checker("devices");
