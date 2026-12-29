import type { Action } from "../format.ts";
import type { EntityState, States } from "../plan/scene.ts";

export type Gesture = "tap" | "hold" | "double_tap";

export interface Hass {
  states?: States;
  config?: { latitude?: number; longitude?: number };
  callService?: (domain: string, service: string, data?: object, target?: object) => unknown;
  formatEntityState?: (entity: EntityState) => string;
  formatEntityAttributeValue?: (entity: EntityState, attribute: string) => string;
}

export interface Actions {
  tap_action?: Action;
  hold_action?: Action;
  double_tap_action?: Action;
}

export interface Control {
  hold?: boolean;
  twice?: boolean;
  run: (gesture: Gesture) => void;
}

type Detailed = Action & {
  entity?: string;
  navigation_path?: string;
  service?: string;
  perform_action?: string;
  service_data?: object;
  data?: object;
  target?: object;
};

const TOGGLED = new Set(["light", "switch", "fan", "input_boolean"]);
const shaped = (action: Action | undefined) => action !== undefined && action.action !== "none";

export function perform(host: HTMLElement, hass: Hass | undefined, action: Detailed, entity: string | undefined) {
  const id = action.entity ?? entity;
  if (action.action === "more-info") {
    if (id) host.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
  } else if (action.action === "toggle") {
    if (id) void hass?.callService?.("homeassistant", "toggle", { entity_id: id });
  } else if (action.action === "navigate") {
    if (!action.navigation_path) return;
    history.pushState(null, "", action.navigation_path);
    window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true, detail: { replace: false } }));
  } else if (action.action === "call-service" || action.action === "perform-action") {
    const [domain, service] = (action.perform_action ?? action.service ?? "").split(".");
    if (domain && service) void hass?.callService?.(domain, service, action.data ?? action.service_data, action.target);
  }
}

export function controlOf(host: HTMLElement, hass: () => Hass | undefined, actions: Actions | undefined, entity: string | undefined, fallback?: Action): Control | undefined {
  const chosen: Record<Gesture, Action | undefined> = { tap: actions?.tap_action ?? fallback, hold: actions?.hold_action, double_tap: actions?.double_tap_action };
  if (!Object.values(chosen).some(shaped)) return undefined;
  return {
    hold: shaped(chosen.hold),
    twice: shaped(chosen.double_tap),
    run: (gesture) => {
      const action = chosen[gesture];
      if (action && shaped(action)) perform(host, hass(), action, entity);
    },
  };
}

export const defaultTap = (entity: string | undefined): Action | undefined => (entity ? { action: TOGGLED.has(entity.split(".")[0]!) ? "toggle" : "more-info" } : undefined);
