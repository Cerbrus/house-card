export const FORMAT = 1;

export interface Floor {
  id: string;
  name: string;
  short?: string;
  walls?: unknown[];
  openings?: unknown[];
  areas?: unknown[];
  furniture?: unknown[];
  lamps?: unknown[];
}

export interface Model {
  size: { width: number; depth: number; height: number };
  parts: unknown[];
}

export interface ModelFile {
  format: number;
  models: Record<string, Model>;
}

export interface HouseFile {
  format: number;
  name?: string;
  models?: (string | ModelFile)[];
  floors: Floor[];
}

export interface DeviceFile {
  format: number;
  badges?: unknown[];
  furniture?: Record<string, unknown>;
  openings?: Record<string, unknown>;
  lamps?: Record<string, unknown>;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function formatProblem(value: unknown, where: string): string | undefined {
  if (!isRecord(value)) return `${where}: is not a JSON object`;
  const { format } = value;
  if (!Number.isInteger(format) || (format as number) < 1) return `${where}: has no "format" number`;
  if ((format as number) > FORMAT) return `${where}: is format ${format}, this card reads up to format ${FORMAT}. Update the card`;
  return undefined;
}

export function houseProblems(value: unknown, where: string): string[] {
  const problem = formatProblem(value, where);
  if (problem) return [problem];
  const { floors } = value as Record<string, unknown>;
  if (!Array.isArray(floors) || !floors.length) return [`${where}: has no "floors"`];
  return floors.flatMap((floor, at) => (isRecord(floor) && typeof floor.id === "string" && typeof floor.name === "string" ? [] : [`${where}: floor ${at + 1} needs an "id" and a "name"`]));
}

export function modelProblems(value: unknown, where: string): string[] {
  const problem = formatProblem(value, where);
  if (problem) return [problem];
  return isRecord((value as Record<string, unknown>).models) ? [] : [`${where}: has no "models"`];
}

export function deviceProblems(value: unknown, where: string): string[] {
  const problem = formatProblem(value, where);
  return problem ? [problem] : [];
}
