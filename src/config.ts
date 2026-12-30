export type Source = string | object;

export interface CardConfig {
  house: Source;
  devices?: Source;
  floor?: string;
  view?: "2d" | "3d";
  version?: string;
}

const isSource = (value: unknown): value is Source => (typeof value === "string" && value !== "") || (typeof value === "object" && value !== null && !Array.isArray(value));

export function cardConfig(raw: unknown): CardConfig {
  const { house, devices, floor, view, version } = (raw ?? {}) as Record<string, unknown>;
  if (!isSource(house)) throw new Error('house-card needs "house": the address of a house file, or the house itself');
  if (devices !== undefined && !isSource(devices)) throw new Error('"devices" must be the address of a devices file, or the devices themselves');
  if (floor !== undefined && typeof floor !== "string") throw new Error('"floor" must be the id of a floor');
  if (view !== undefined && view !== "2d" && view !== "3d") throw new Error('"view" must be "2d" or "3d"');
  if (version !== undefined && typeof version !== "string" && typeof version !== "number") throw new Error('"version" must be a text or a number');
  return { house, ...(devices !== undefined && { devices }), ...(floor !== undefined && { floor }), ...(view !== undefined && { view }), ...(version !== undefined && { version: String(version) }) };
}
