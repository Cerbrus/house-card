import { describe, expect, it } from "vitest";
import { defaultTap } from "../src/devices/actions.ts";
import { iconSize, isActive, labelOf, toneOf, valueOf } from "../src/devices/layer.ts";
import type { Badge } from "../src/format.ts";

const badge = (extra: Partial<Badge> = {}): Badge => ({ id: "b", x: 0, y: 0, icon: "mdi:lamp", name: "Lamp", ...extra });
const entity = (state: string, attributes: Record<string, unknown> = {}) => ({ state, attributes });

describe("a badge", () => {
  it("takes its colour from the state rules, then the on-colour while active, and is plain otherwise", () => {
    const rules = badge({ stateColor: [{ state: "on", color: "#0f0" }, { state: "closed", color: "#00f", icon: "mdi:window-shutter" }, { color: "#f00" }], activeColor: "#ff0", color: "#888" });
    expect(toneOf(rules, entity("on"))).toEqual({ color: "#0f0", icon: "mdi:lamp" });
    expect(toneOf(rules, entity("closed"))).toEqual({ color: "#00f", icon: "mdi:window-shutter" });
    expect(toneOf(rules, entity("off"))).toEqual({ color: "#f00", icon: "mdi:lamp" });
    expect(toneOf(badge({ entity: "light.a", activeColor: "#ff0", color: "#888" }), entity("on")).color).toBe("#ff0");
    expect(toneOf(badge({ entity: "light.a", activeColor: "#ff0", color: "#888" }), entity("off")).color).toBeUndefined();
    expect(toneOf(badge({ entity: "media_player.tv" }), entity("idle")).color).toContain("#fdd835");
    expect(toneOf(badge({ entity: "sensor.boiler", color: "#ff8a50" }), entity("35.0")).color).toBeUndefined();
    expect(toneOf(badge({ activeColor: "#ff0" }), undefined).color).toBeUndefined();
  });

  it("counts heating as active by its mode, and sizes its icon as the old card did", () => {
    expect(isActive("climate.a", entity("heat", { hvac_action: "idle" }))).toBe(true);
    expect(isActive("climate.a", entity("off"))).toBe(false);
    expect(isActive("cover.a", entity("open"))).toBe(true);
    expect(isActive("light.a", entity("unavailable"))).toBe(false);
    expect([20, 24, 28].map(iconSize)).toEqual([12, 16, 18]);
  });

  it("shows a value in place of its icon when asked", () => {
    const value = badge({ badgeContent: "value", attribute: "current_temperature" });
    expect(valueOf(value, entity("heat", { current_temperature: 20.5 }))).toBe("21°");
    expect(valueOf(badge({ badgeContent: "value" }), entity("42.4", { unit_of_measurement: "W" }))).toBe("42");
    expect(valueOf(badge({ badgeContent: "value" }), entity("armed"))).toBe("armed");
    expect(valueOf(badge(), entity("on"))).toBe("");
    expect(valueOf(value, undefined)).toBe("");
  });

  it("labels itself with its name, its state and its readings", () => {
    const hass = { formatEntityState: ({ state }: { state: string }) => `is ${state}`, formatEntityAttributeValue: ({ attributes }: { attributes: Record<string, unknown> }, name: string) => `${attributes[name]} °C` };
    expect(labelOf(badge({ showName: true }), entity("on"), hass)).toBe("Lamp");
    expect(labelOf(badge({ showName: true, showState: true }), entity("on"), hass)).toBe("Lamp · is on");
    expect(labelOf(badge({ name: "Set to", showName: true, readings: [{ attribute: "temperature" }, { attribute: "missing" }] }), entity("heat", { temperature: 21 }), hass)).toBe("Set to · 21 °C");
    expect(labelOf(badge({ showState: true }), entity("0.2", { unit_of_measurement: "kW" }), undefined)).toBe("0.2 kW");
    expect(labelOf(badge({ showName: true, showState: true, hideStateMatch: "unavailable" }), entity("unavailable"), hass)).toBe("Lamp");
    expect(labelOf(badge({ showName: true, showState: true }), undefined, hass)).toBe("Lamp");
    expect(labelOf(badge(), entity("on"), hass)).toBe("");
  });

  it("toggles what can be switched and opens the details of the rest", () => {
    expect(defaultTap("light.a")).toEqual({ action: "toggle" });
    expect(defaultTap("input_boolean.a")).toEqual({ action: "toggle" });
    expect(defaultTap("cover.a")).toEqual({ action: "more-info" });
    expect(defaultTap(undefined)).toBeUndefined();
  });
});
