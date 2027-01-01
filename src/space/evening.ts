import { sunAt } from "../render/sun.ts";

export interface Place {
  latitude?: number;
  longitude?: number;
}

export function isEvening(moment: Date, { latitude, longitude }: Place) {
  if (typeof latitude !== "number" || typeof longitude !== "number") return false;
  return sunAt(moment, latitude, longitude).elevation < 0 && moment.getHours() >= 12;
}
