export type Source = string | object;

export interface CardConfig {
  house: Source;
  devices?: Source;
  floor?: string;
}

const isSource = (value: unknown): value is Source => (typeof value === "string" && value !== "") || (typeof value === "object" && value !== null && !Array.isArray(value));

export function cardConfig(raw: unknown): CardConfig {
  const { house, devices, floor } = (raw ?? {}) as Record<string, unknown>;
  if (!isSource(house)) throw new Error('house-card needs "house": the address of a house file, or the house itself');
  if (devices !== undefined && !isSource(devices)) throw new Error('"devices" must be the address of a devices file, or the devices themselves');
  if (floor !== undefined && typeof floor !== "string") throw new Error('"floor" must be the id of a floor');
  return { house, ...(devices !== undefined && { devices }), ...(floor !== undefined && { floor }) };
}
