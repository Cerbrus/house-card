import type { Badge, DeviceFile, HouseFile } from "../format.ts";
import { type Point, centroid } from "../plan/geometry.ts";
import type { EntityState } from "../plan/scene.ts";
import { type Control, type Hass, controlOf, defaultTap } from "./actions.ts";

type Box = [number, number, number, number];

export interface Placement {
  project: (at: [number, number, number], floor: string) => Point;
  seen: (floor: string, facing?: [number, number]) => boolean;
  lift?: (at: [number, number, number], floor: string) => number;
  mode: "2d" | "3d";
}

interface Marker {
  badge: Badge;
  floor: string;
  el: HTMLButtonElement;
  icon: HTMLElement & { icon?: string };
  value: HTMLElement;
  label: HTMLElement;
  at: [number, number, number];
  control?: Control;
  lamp?: string;
}

interface Name {
  el: HTMLElement;
  floor: string;
  at: [number, number, number];
}

interface Stop extends Name {
  entity?: string;
  fallback: string;
}

export interface Switches {
  lit: (name: string) => boolean;
  toggle: (name: string) => void;
}

export type Resolver = (pick: { kind: "furniture" | "opening"; ref: { id: string } }, floor: string) => Control | undefined;

const HOLD_MS = 500;
const DOUBLE_MS = 250;
const ROOM_NAME_HEIGHT = 200;
const UNAVAILABLE = new Set(["unavailable", "unknown"]);
const ACTIVE = new Set(["on", "open", "home", "playing"]);
const ACTIVE_BY_DOMAIN: Record<string, Set<string>> = {
  climate: new Set(["auto", "cool", "dry", "fan_only", "heat", "heat_cool"]),
  media_player: new Set(["on", "idle", "playing", "paused", "buffering"]),
};
const ACTIVE_TONE = "var(--state-light-active-color, var(--state-active-color, #fdd835))";
const PHONE = "(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 500px)";
const PHONE_FACTOR = 2;
const BADGE_GAP = 2;
const LABEL_GAP = 6;
const SIDES = ["right", "left", "below", "above"] as const;
type Side = (typeof SIDES)[number];
const EDGE = 2;

export const DEVICES_STYLE = `
.devices { position: absolute; inset: 0; pointer-events: none; overflow: hidden; --u: 1; }
.badge { --s: 34; --ls: 14; --d: calc(var(--s) * var(--u) * 1px); position: absolute; left: 0; top: 0; box-sizing: content-box; width: var(--d); height: var(--d); margin: calc(var(--d) / -2 - 1.5px); padding: 0; border: 1.5px solid var(--tone, var(--divider-color, #444)); border-radius: 50%; display: grid; place-items: center; background: var(--tone, var(--card-background-color, #fff)); color: var(--primary-text-color); font-family: inherit; font-weight: 600; font-size: calc(var(--d) * 0.41); line-height: 1; letter-spacing: -0.02em; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); pointer-events: auto; cursor: pointer; touch-action: manipulation; will-change: translate; --mdc-icon-size: calc(var(--is, 22) * var(--u) * 1px); transition: scale 0.1s; }
.badge[toned] { color: #212121; }
.badge[idle] { pointer-events: none; }
.badge.lamp { border-color: transparent; background: none; box-shadow: none; }
.badge.lamp ha-icon { filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.9)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.6)); }
.badge.lamp[aria-pressed="true"] { color: ${ACTIVE_TONE}; }
.badge.lamp:hover, .badge.lamp:focus-visible { border-color: var(--divider-color, #444); background: var(--card-background-color, #fff); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); }
.badge:active { scale: 0.92; }
.badge:focus-visible { outline: 3px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
.badge[dim] { opacity: 0.45; }
.badge .label { position: absolute; left: calc(100% + 1.5px + 0.33em); top: 50%; translate: 0 -50%; transform-origin: calc(var(--d) / -2 - 0.33em) 50%; padding: 0.08em 0.33em; border-radius: 0.33em; white-space: nowrap; font-weight: 400; font-size: calc(var(--ls) * var(--u) * 1px); line-height: 1; letter-spacing: normal; color: var(--primary-text-color); background: color-mix(in srgb, var(--card-background-color, #fff) 82%, transparent); transition: opacity 0.15s; pointer-events: auto; }
.badge:hover, .badge:focus-visible { z-index: 2; }
.badge[idle] .label { pointer-events: none; }
.badge .label:empty { display: none; }
.badge .label[crowded] { opacity: 0; }
.badge .label[data-side="left"] { left: auto; right: calc(100% + 1.5px + 0.33em); transform-origin: calc(100% + var(--d) / 2 + 0.33em) 50%; }
.badge .label[data-side="below"] { left: 50%; top: calc(100% + 1.5px + 3px); translate: -50% 0; transform-origin: 50% calc(var(--d) / -2 - 3px); }
.badge .label[data-side="above"] { left: 50%; top: auto; bottom: calc(100% + 1.5px + 3px); translate: -50% 0; transform-origin: 50% calc(100% + var(--d) / 2 + 3px); }
.stop { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 8px; background: none; pointer-events: none; }
.stop:focus-visible { outline: 3px solid var(--primary-color, #03a9f4); }
.room { --ls: 15; position: absolute; left: 0; top: 0; white-space: nowrap; font-weight: 600; font-size: calc(var(--ls) * var(--u) * 1px); line-height: 1; letter-spacing: 0.02em; text-transform: uppercase; color: var(--primary-text-color); opacity: 0.7; text-shadow: 0 1px 2px var(--card-background-color, #fff), 0 -1px 2px var(--card-background-color, #fff); will-change: translate; }`;

const overlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

const DEFAULT_SIZE = 34;
const LAMP_SIZE = 20;
const LAMP_ICON = "mdi:lightbulb";

export function iconSize(size: number) {
  const icon = Math.round(size * 0.62);
  return (icon + size) % 2 ? icon + 1 : icon;
}

export const isActive = (id: string | undefined, entity: EntityState | undefined) => entity !== undefined && (ACTIVE_BY_DOMAIN[id?.split(".")[0] ?? ""] ?? ACTIVE).has(entity.state);

export function toneOf(badge: Badge, entity: EntityState | undefined): { color?: string; icon: string } {
  const rule = badge.stateColor?.find(({ state }) => state !== undefined && state === entity?.state) ?? badge.stateColor?.find(({ state }) => state === undefined);
  if (rule) return { color: rule.color, icon: rule.icon ?? badge.icon };
  if (isActive(badge.entity, entity)) return { color: badge.activeColor ?? ACTIVE_TONE, icon: badge.icon };
  return { icon: badge.icon };
}

export function valueOf(badge: Badge, entity: EntityState | undefined): string {
  if (badge.badgeContent !== "value" || !entity) return "";
  const raw = badge.attribute ? entity.attributes[badge.attribute] : entity.state;
  const number = typeof raw === "number" ? raw : Number.parseFloat(String(raw));
  if (!Number.isFinite(number)) return String(raw ?? "");
  const degrees = /temperature/.test(badge.attribute ?? "") || String(entity.attributes.unit_of_measurement ?? "").startsWith("°");
  return `${Math.round(number)}${degrees ? "°" : ""}`;
}

export function labelOf(badge: Badge, entity: EntityState | undefined, hass: Hass | undefined): string {
  const parts: string[] = [];
  if (badge.showName) parts.push(badge.name);
  if (entity) {
    const hidden = badge.hideStateMatch !== undefined && entity.state === badge.hideStateMatch;
    if (badge.showState && !hidden) parts.push(hass?.formatEntityState?.(entity) ?? [entity.state, entity.attributes.unit_of_measurement].filter((part) => part !== undefined).join(" "));
    for (const { attribute } of badge.readings ?? []) {
      if (entity.attributes[attribute] !== undefined) parts.push(hass?.formatEntityAttributeValue?.(entity, attribute) ?? String(entity.attributes[attribute]));
    }
  }
  return parts.join(" · ");
}

export class DeviceLayer {
  readonly el = Object.assign(document.createElement("div"), { className: "devices" });
  private markers: Marker[] = [];
  private names: Name[] = [];
  private stops: Stop[] = [];
  private readonly hass: () => Hass | undefined;
  private readonly switches: Switches;

  constructor(house: HouseFile, devices: DeviceFile | undefined, hass: () => Hass | undefined, resolve: Resolver, wallHeight: number, switches: Switches) {
    this.hass = hass;
    this.switches = switches;
    for (const floor of house.floors) {
      const base = floor.base ?? 0;
      for (const area of floor.areas ?? []) {
        const el = Object.assign(document.createElement("div"), { className: "room", textContent: area.name });
        if (area.labelSize !== undefined) el.style.setProperty("--ls", String(area.labelSize));
        this.names.push({ el, floor: floor.id, at: [...centroid(area.points.map(({ x, y }): Point => [x, y])), base + (area.nameHeight ?? ROOM_NAME_HEIGHT)] });
      }
      const bound = devices?.floors?.[floor.id];
      const stop = (kind: "furniture" | "opening", id: string, at: [number, number, number], entity: string | undefined) => {
        const control = resolve({ kind, ref: { id } }, floor.id);
        if (!control) return;
        const el = Object.assign(document.createElement("button"), { type: "button", className: "stop" });
        el.addEventListener("click", () => control.run("tap"));
        this.stops.push({ el, floor: floor.id, at, fallback: id, ...(entity !== undefined && { entity }) });
      };
      for (const piece of floor.furniture ?? []) stop("furniture", piece.id, [piece.x, piece.y, base + (piece.elevation?.from ?? 0) + (piece.height3d ?? 0) / 2], bound?.furniture?.[piece.id]?.entity);
      for (const opening of floor.openings ?? []) stop("opening", opening.id, [opening.x, opening.y, base + wallHeight / 2], bound?.openings?.[opening.id]?.shutterEntity);
      const loose = (floor.lamps ?? []).filter(({ id }) => bound?.lamps?.[id]?.entity === undefined);
      const handles = loose.map((lamp): { lamp: string; badge: Badge } => ({ lamp: lamp.switch ?? lamp.id, badge: { id: `lamp-${lamp.id}`, x: lamp.at[0], y: lamp.at[1], elevation: { from: lamp.at[2] }, icon: LAMP_ICON, name: `Lamp ${lamp.id.replaceAll("-", " ")}`, size: LAMP_SIZE } }));
      for (const { badge, lamp } of [...(bound?.badges ?? []).map((badge) => ({ badge, lamp: undefined })), ...handles]) {
        const el = Object.assign(document.createElement("button"), { type: "button", className: lamp === undefined ? "badge" : "badge lamp" });
        const icon = document.createElement("ha-icon") as Marker["icon"];
        const value = document.createElement("span");
        const label = Object.assign(document.createElement("span"), { className: "label" });
        el.append(icon, value, label);
        el.dataset.id = badge.id;
        const size = badge.size ?? DEFAULT_SIZE;
        el.style.setProperty("--s", String(size));
        el.style.setProperty("--is", String(iconSize(size)));
        if (badge.labelSize !== undefined) el.style.setProperty("--ls", String(badge.labelSize));
        const control = lamp === undefined ? controlOf(el, hass, badge, badge.entity, defaultTap(badge.entity)) : { run: () => switches.toggle(lamp) };
        el.toggleAttribute("idle", !control);
        if (!control) el.tabIndex = -1;
        const marker: Marker = { badge, floor: floor.id, el, icon, value, label, at: [badge.x, badge.y, base + (badge.elevation?.from ?? 0)], ...(control && { control }), ...(lamp !== undefined && { lamp }) };
        this.listen(marker);
        this.markers.push(marker);
      }
    }
    this.el.append(...this.names.map(({ el }) => el), ...this.stops.map(({ el }) => el), ...this.markers.map(({ el }) => el));
    this.update();
  }

  private listen({ el, control }: Marker) {
    if (!control) return;
    let held = false;
    let holding: ReturnType<typeof setTimeout> | undefined;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    el.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      held = false;
      clearTimeout(holding);
      if (control.hold) holding = setTimeout(() => (held = true), HOLD_MS);
    });
    for (const type of ["pointerleave", "pointercancel"]) el.addEventListener(type, () => clearTimeout(holding));
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      clearTimeout(holding);
      if (held) control.run("hold");
      else if (!control.twice) control.run("tap");
      else if (waiting) {
        clearTimeout(waiting);
        waiting = undefined;
        control.run("double_tap");
      } else {
        waiting = setTimeout(() => {
          waiting = undefined;
          control.run("tap");
        }, DOUBLE_MS);
      }
      held = false;
    });
  }

  update() {
    const hass = this.hass();
    for (const { el, entity, fallback } of this.stops) el.setAttribute("aria-label", String((entity && hass?.states?.[entity]?.attributes.friendly_name) ?? entity ?? fallback));
    for (const { badge, el, icon, value, label, lamp } of this.markers) {
      const entity = badge.entity ? hass?.states?.[badge.entity] : undefined;
      const lit = lamp !== undefined && this.switches.lit(lamp);
      const tone = toneOf(badge, entity);
      const shown = valueOf(badge, entity);
      el.style.setProperty("--tone", tone.color ?? "");
      if (!tone.color) el.style.removeProperty("--tone");
      el.toggleAttribute("toned", tone.color !== undefined);
      el.toggleAttribute("active", lit || isActive(badge.entity, entity));
      if (lamp !== undefined) el.setAttribute("aria-pressed", String(lit));
      el.toggleAttribute("dim", badge.entity !== undefined && (!entity || UNAVAILABLE.has(entity.state)));
      if (icon.icon !== tone.icon) icon.icon = tone.icon;
      icon.style.display = shown ? "none" : "";
      if (value.textContent !== shown) value.textContent = shown;
      const text = labelOf(badge, entity, hass);
      if (label.textContent !== text) label.textContent = text;
      el.setAttribute("aria-label", [badge.name, text !== badge.name ? text : ""].filter((part) => part).join(", "));
    }
  }

  resize(unit: number) {
    const scaled = (unit * (matchMedia(PHONE).matches ? PHONE_FACTOR : 1)).toFixed(4);
    if (this.el.style.getPropertyValue("--u") !== scaled) this.el.style.setProperty("--u", scaled);
  }

  place({ project, seen, lift, mode }: Placement) {
    const taken: Box[] = [];
    const rooms: Box[] = [];
    const shown: { marker: Marker; spot: Point }[] = [];
    for (const name of this.names) {
      const visible = mode === "3d" && seen(name.floor);
      name.el.style.visibility = visible ? "" : "hidden";
      if (!visible) continue;
      const [left, top] = project(name.at, name.floor);
      name.el.style.translate = `calc(${left.toFixed(1)}px - 50%) calc(${top.toFixed(1)}px - 50%)`;
      const [wide, tall] = [name.el.offsetWidth / 2, name.el.offsetHeight / 2];
      rooms.push([left - wide, top - tall, left + wide, top + tall]);
    }
    for (const stop of this.stops) {
      const visible = seen(stop.floor);
      stop.el.style.visibility = visible ? "" : "hidden";
      if (!visible) continue;
      const [left, top] = project(stop.at, stop.floor);
      stop.el.style.translate = `${left.toFixed(1)}px ${top.toFixed(1)}px`;
    }
    for (const marker of this.markers) {
      const visible = seen(marker.floor, marker.badge.facing as [number, number] | undefined);
      marker.el.style.visibility = visible ? "" : "hidden";
      if (!visible) continue;
      shown.push({ marker, spot: project(marker.at, marker.floor) });
    }
    const halves = shown.map(({ marker }) => marker.el.offsetWidth / 2);
    const plain = shown.map(({ spot }) => spot);
    const touching = (a: number, b: number) => Math.hypot(plain[a]![0] - plain[b]![0], plain[a]![1] - plain[b]![1]) < halves[a]! + halves[b]!;
    const group = shown.map((_, at) => at);
    const rootOf = (at: number): number => (group[at] === at ? at : rootOf(group[at]!));
    if (lift) {
      shown.forEach((_, a) => shown.forEach((__, b) => {
        if (a < b && touching(a, b)) group[rootOf(b)] = rootOf(a);
      }));
    }
    const piles = new Map<number, number[]>();
    shown.forEach((_, at) => piles.set(rootOf(at), [...(piles.get(rootOf(at)) ?? []), at]));
    for (const pile of piles.values()) {
      if (pile.length < 2 || !lift) continue;
      const raised = pile.map((at) => ({ at, up: lift(shown[at]!.marker.at, shown[at]!.marker.floor) })).sort((a, b) => a.up - b.up);
      let below: { top: number; half: number } | undefined;
      for (const { at, up } of raised) {
        const wanted = plain[at]![1] - (up - raised[0]!.up);
        const top = below ? Math.min(wanted, below.top - below.half - halves[at]! - BADGE_GAP) : wanted;
        shown[at]!.spot = [plain[at]![0], top];
        below = { top, half: halves[at]! };
      }
    }
    const inside = this.el.clientWidth;
    shown.forEach((one, at) => {
      if (mode === "2d" && inside > 2 * halves[at]!) one.spot = [Math.max(halves[at]! + EDGE, Math.min(inside - halves[at]! - EDGE, one.spot[0])), one.spot[1]];
      one.marker.el.toggleAttribute("lifted", one.spot[1] !== plain[at]![1]);
      one.marker.el.style.translate = `${one.spot[0].toFixed(1)}px ${one.spot[1].toFixed(1)}px`;
      taken.push([one.spot[0] - halves[at]!, one.spot[1] - halves[at]!, one.spot[0] + halves[at]!, one.spot[1] + halves[at]!]);
    });
    const named = ({ badge }: Marker) => badge.showName === true && !badge.showState && !badge.readings?.length;
    const [wide, high] = [this.el.clientWidth, this.el.clientHeight];
    shown.forEach((one, at) => Object.assign(one, { half: halves[at]! }));
    for (const { marker, spot, half } of (shown as { marker: Marker; spot: Point; half: number }[]).filter(({ marker }) => marker.label.textContent).sort((a, b) => Number(named(a.marker)) - Number(named(b.marker)))) {
      const [long, tall] = [marker.label.offsetWidth, marker.label.offsetHeight / 2];
      const own = taken.find((other) => other[0] === spot[0] - half && other[1] === spot[1] - half);
      const others = [...taken, ...(named(marker) ? rooms : [])].filter((other) => other !== own);
      const boxes: Record<Side, Box> = {
        right: [spot[0] + half + LABEL_GAP, spot[1] - tall, spot[0] + half + LABEL_GAP + long, spot[1] + tall],
        left: [spot[0] - half - LABEL_GAP - long, spot[1] - tall, spot[0] - half - LABEL_GAP, spot[1] + tall],
        below: [spot[0] - long / 2, spot[1] + half + LABEL_GAP / 2, spot[0] + long / 2, spot[1] + half + LABEL_GAP / 2 + 2 * tall],
        above: [spot[0] - long / 2, spot[1] - half - LABEL_GAP / 2 - 2 * tall, spot[0] + long / 2, spot[1] - half - LABEL_GAP / 2],
      };
      const free = (box: Box) => !others.some((other) => overlap(box, other));
      const within = ([x0, y0, x1, y1]: Box) => x0 >= 0 && x1 <= wide && y0 >= 0 && y1 <= high;
      const now = (marker.label.dataset.side as Side | undefined) ?? "right";
      const order = mode === "2d" ? [now, ...SIDES.filter((side) => side !== now)] : (["right"] as Side[]);
      const covered = (box: Box) => others.reduce((sum, other) => sum + Math.max(0, Math.min(box[2], other[2]) - Math.max(box[0], other[0])) * Math.max(0, Math.min(box[3], other[3]) - Math.max(box[1], other[1])), 0);
      const inside = order.filter((one) => within(boxes[one]));
      const side = inside.find((one) => free(boxes[one])) ?? [...inside].sort((a, b) => covered(boxes[a]) - covered(boxes[b]))[0] ?? "right";
      const fits = free(boxes[side]);
      if (side === "right") delete marker.label.dataset.side;
      else marker.label.dataset.side = side;
      marker.label.toggleAttribute("crowded", mode === "3d" && !fits);
      if (fits) taken.push(boxes[side]);
    }
  }

  stopNames() {
    return this.stops.filter(({ el }) => el.style.visibility !== "hidden").map(({ el }) => el.getAttribute("aria-label"));
  }

  probe() {
    return this.markers.filter(({ el }) => el.style.visibility !== "hidden").map(({ badge, el, label, value }) => `${badge.id}${value.textContent ? `[${value.textContent}]` : ""}${label.textContent ? ` "${label.textContent}"` : ""}${label.hasAttribute("crowded") ? " (label hidden)" : ""}${label.dataset.side ? ` (label ${label.dataset.side})` : ""}${el.hasAttribute("lifted") ? " (lifted)" : ""}${el.getAttribute("aria-pressed") === "true" ? " (on)" : ""}${el.hasAttribute("dim") ? " (dim)" : ""}${el.style.getPropertyValue("--tone") ? ` ${el.style.getPropertyValue("--tone")}` : ""}`);
  }
}
