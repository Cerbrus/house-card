import type { Loaded } from "../load.ts";
import { rgb } from "./colour.ts";
import { type PlanStyle, drawPlan } from "./draw.ts";
import { type Point, boundsOf, distanceTo, inside } from "./geometry.ts";
import type { Control } from "../devices/actions.ts";
import { type Plan, type States, type Theme, planOf } from "./scene.ts";

interface Camera {
  x: number;
  y: number;
  zoom: number;
}

const ZOOM_RANGE: [number, number] = [1, 10];
const ZOOM_STEP = 1.5;
const GLIDE_MS = 400;
const HOLD_MS = 500;
const LEAF_REACH = { plan: 6, screen: 9 };
const DOUBLE_MS = 250;
const THRESHOLD = 6;
const MARGIN = { left: 8, top: 8, right: 76, bottom: 60 };
const NARROW_MARGIN = { left: 8, top: 60, right: 8, bottom: 104 };
const SHORT_MARGIN = { left: 8, top: 8, right: 8, bottom: 60 };
const SHORT = 460;
const NARROW = 600;
const SHEET: Theme = { paper: [255, 255, 255], ink: [33, 37, 41] };
const ROOM_MARGIN = 30;
const PHONE = "(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 500px)";

const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const DOORS_KEY = () => `house-card-doors:${location.pathname}`;
const storedDoors = (): string[] => {
  try {
    const doors: unknown = JSON.parse(localStorage.getItem(DOORS_KEY()) ?? "[]");
    return Array.isArray(doors) ? doors.filter((door) => typeof door === "string") : [];
  } catch {
    return [];
  }
};
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const PLAN_STYLE = `
.plan { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; outline: none; }
.plan canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.plan.zoomed { cursor: grab; }
.plan[target] { cursor: pointer; }
.plan.dragging { cursor: grabbing; }
.plan .names { position: absolute; inset: 0; pointer-events: none; }
.plan.outline { --plan-paper: #fff; --plan-ink: #212529; background: #fff; }
.plan .name { --ls: 15; position: absolute; left: 0; top: 0; white-space: nowrap; font-weight: 600; font-size: calc(var(--ls) * var(--name-unit, 1) * 1px); line-height: 1; letter-spacing: 0.02em; text-transform: uppercase; color: var(--plan-ink); opacity: 0.7; text-shadow: 0 1px 2px var(--plan-paper), 0 -1px 2px var(--plan-paper); will-change: translate; }`;

export class PlanView {
  readonly el = Object.assign(document.createElement("div"), { className: "plan", tabIndex: 0 });
  floor: string;
  style: PlanStyle = "normal";
  room: string | undefined;
  resolve: (pick: { kind: "furniture" | "opening"; ref: { id: string } }, floor: string) => Control | undefined = () => undefined;
  onDraw: () => void = () => {};
  doors: Set<string>;
  private turns = 0;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private canvas = document.createElement("canvas");
  private names = Object.assign(document.createElement("div"), { className: "names" });
  private labels = new Map<string, HTMLElement>();
  private plan!: Plan;
  private states: States = {};
  private theme: Theme = { paper: [255, 255, 255], ink: [40, 52, 62] };
  private camera: Camera = { x: 0, y: 0, zoom: 1 };
  private before: Camera | undefined;
  private gliding: { to: Camera; frame?: number } | undefined;
  private frame = 0;
  private size: [number, number] = [0, 0];
  private pointers = new Map<number, Point>();
  private drag: { id: number; x: number; y: number; active: boolean; began: number } | undefined;
  private pinching = false;
  private resize = new ResizeObserver(() => this.measure());
  private readonly loaded: Loaded;
  private readonly changed: () => void;

  constructor(loaded: Loaded, floor: string | undefined, changed: () => void) {
    this.loaded = loaded;
    this.changed = changed;
    const storeys = this.storeys;
    this.floor = (storeys.find(({ id }) => id === floor) ?? storeys[0] ?? loaded.house.floors[0]!).id;
    this.doors = new Set(storedDoors());
    this.el.append(this.canvas, this.names);
    this.camera = this.home();
    this.el.addEventListener("pointerdown", (ev) => this.pointerdown(ev));
    this.el.addEventListener("pointermove", (ev) => this.pointermove(ev));
    for (const type of ["pointerup", "pointercancel"] as const) this.el.addEventListener(type, (ev) => this.pointerup(ev));
    this.el.addEventListener("wheel", (ev) => this.wheel(ev), { passive: false });
    this.el.addEventListener("keydown", (ev) => this.keydown(ev));
    this.resize.observe(this.el);
    this.build();
  }

  get storeys() {
    return this.loaded.house.floors.filter(({ whole }) => !whole);
  }

  get zoom() {
    return this.goal.zoom;
  }

  get unit() {
    return this.fit;
  }

  get scale() {
    return this.fit * this.camera.zoom;
  }

  rotate(step: number) {
    this.turns = (this.turns + step + 4) % 4;
    this.halt();
    this.room = undefined;
    this.before = undefined;
    this.camera = this.home();
    this.schedule();
    this.changed();
  }

  private get upright() {
    return this.size[0] > 0 && this.size[0] <= NARROW;
  }

  private get quarter() {
    const start = this.upright ? 0 : Math.round((this.loaded.house.rotation ?? 0) / 90);
    return ((((start + this.turns) % 4) + 4) % 4);
  }

  private get extent(): Point {
    const { width, height } = this.loaded.house;
    return this.quarter % 2 ? [height, width] : [width, height];
  }

  private get goal(): Camera {
    return this.gliding?.to ?? this.camera;
  }

  private get fit() {
    const [w, h] = this.size;
    const [wide, tall] = this.extent;
    const { left, top, right, bottom } = this.margin;
    return Math.max(0.01, Math.min((w - left - right) / wide, (h - top - bottom) / tall));
  }

  private get margin() {
    if (this.size[0] <= NARROW) return NARROW_MARGIN;
    return this.size[1] <= SHORT ? SHORT_MARGIN : MARGIN;
  }

  private get middle(): Point {
    const [w, h] = this.size;
    const { left, top, right, bottom } = this.margin;
    return [(left + w - right) / 2, (top + h - bottom) / 2];
  }

  private get colours(): Theme {
    return this.style === "outline" ? SHEET : this.theme;
  }

  private home(): Camera {
    const [wide, tall] = this.extent;
    return { x: wide / 2, y: tall / 2, zoom: 1 };
  }

  private turned([x, y]: Point): Point {
    const { width, height } = this.loaded.house;
    return [[x, y], [height - y, x], [width - x, height - y], [y, width - x]][this.quarter] as Point;
  }

  private unturned([x, y]: Point): Point {
    const { width, height } = this.loaded.house;
    return [[x, y], [y, height - x], [width - x, height - y], [width - y, x]][this.quarter] as Point;
  }

  project(point: Point, camera = this.camera): Point {
    const [x, y] = this.turned(point);
    const scale = this.fit * camera.zoom;
    return [this.middle[0] + (x - camera.x) * scale, this.middle[1] + (y - camera.y) * scale];
  }

  private unproject([left, top]: Point): Point {
    const scale = this.fit * this.camera.zoom;
    return this.unturned([this.camera.x + (left - this.middle[0]) / scale, this.camera.y + (top - this.middle[1]) / scale]);
  }

  setStates(states: States) {
    this.states = states;
    this.build();
  }

  setStyle(style: PlanStyle) {
    this.style = style;
    this.el.classList.toggle("outline", style === "outline");
    this.build();
    this.changed();
  }

  setFloor(id: string) {
    if (id === this.floor || !this.storeys.some((floor) => floor.id === id)) return;
    this.floor = id;
    this.room = undefined;
    this.before = undefined;
    this.build();
    this.glide(this.home());
    this.changed();
  }

  get allDoors() {
    return this.loaded.house.floors.flatMap(({ openings = [] }) => openings).filter(({ type, swing, slide }) => type === "door" && (swing || slide !== undefined)).map(({ id }) => id);
  }

  openDoors(doors: Iterable<string>) {
    this.doors = new Set(doors);
    localStorage.setItem(DOORS_KEY(), JSON.stringify([...this.doors]));
    this.build();
    this.changed();
  }

  zoomBy(steps: number) {
    this.glide({ ...this.goal, zoom: within(this.goal.zoom * ZOOM_STEP ** steps, ...ZOOM_RANGE) });
  }

  reset() {
    this.room = undefined;
    this.before = undefined;
    this.turns = 0;
    if (this.doors.size) this.openDoors([]);
    this.glide(this.home());
    this.changed();
  }

  private build() {
    this.plan = planOf(this.loaded, this.floor, this.states, this.colours, this.doors);
    const sizes = new Map(this.storeys.flatMap(({ areas = [] }) => areas).map(({ id, labelSize }) => [id, labelSize]));
    const wanted = new Map(this.plan.rooms.map((room) => [room.id, room.name]));
    for (const [id, label] of this.labels) {
      if (wanted.get(id) === label.textContent) continue;
      label.remove();
      this.labels.delete(id);
    }
    for (const [id, name] of wanted) {
      if (this.labels.has(id)) continue;
      const label = Object.assign(document.createElement("div"), { className: "name", textContent: name });
      if (sizes.get(id) !== undefined) label.style.setProperty("--ls", String(sizes.get(id)));
      this.labels.set(id, label);
      this.names.append(label);
    }
    this.schedule();
  }

  private measure() {
    const { width, height } = this.el.getBoundingClientRect();
    const was = this.upright;
    this.size = [width, height];
    if (was !== this.upright) {
      this.halt();
      this.room = undefined;
      this.before = undefined;
      this.camera = this.home();
    }
    const look = getComputedStyle(this.el);
    const paper = look.getPropertyValue("--plan-paper").trim();
    const ink = look.getPropertyValue("--plan-ink").trim();
    const theme: Theme = { paper: rgb(paper, [255, 255, 255]), ink: rgb(ink, [40, 52, 62]) };
    const recoloured = theme.paper.join() !== this.theme.paper.join() || theme.ink.join() !== this.theme.ink.join();
    this.theme = theme;
    if (recoloured) this.build();
    this.schedule();
  }

  redraw() {
    this.draw();
  }

  private schedule() {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  private draw() {
    const [w, h] = this.size;
    if (!w || !h) return;
    const ratio = window.devicePixelRatio || 1;
    const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (this.canvas.width !== pw || this.canvas.height !== ph) Object.assign(this.canvas, { width: pw, height: ph });
    const ctx = this.canvas.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    const [ox, oy] = this.project([0, 0]).map((v) => v * ratio) as Point;
    const [ax, ay] = this.project([1, 0]).map((v) => v * ratio) as Point;
    const [bx, by] = this.project([0, 1]).map((v) => v * ratio) as Point;
    ctx.setTransform(ax - ox, ay - oy, bx - ox, by - oy, ox, oy);
    drawPlan(ctx, this.plan, this.style, this.colours);
    this.el.style.setProperty("--name-unit", (this.unit * (matchMedia(PHONE).matches ? 2 : 1)).toFixed(4));
    for (const room of this.plan.rooms) {
      const label = this.labels.get(room.id);
      if (!label) continue;
      const [left, top] = this.project(room.centre);
      label.style.translate = `calc(${left.toFixed(1)}px - 50%) calc(${top.toFixed(1)}px - 50%)`;
    }
    this.el.classList.toggle("zoomed", this.camera.zoom > 1.001);
    this.onDraw();
  }

  private glide(to: Camera) {
    cancelAnimationFrame(this.gliding?.frame ?? 0);
    const from = { ...this.camera };
    const time = still() ? 0 : GLIDE_MS;
    const began = performance.now();
    const glide: { to: Camera; frame?: number } = { to };
    this.gliding = glide;
    const step = () => {
      const t = time ? Math.min(1, (performance.now() - began) / time) : 1;
      const ease = 1 - (1 - t) ** 3;
      this.camera = { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease, zoom: from.zoom * (to.zoom / from.zoom) ** ease };
      this.draw();
      if (t < 1) glide.frame = requestAnimationFrame(step);
      else this.gliding = undefined;
    };
    step();
  }

  private halt() {
    cancelAnimationFrame(this.gliding?.frame ?? 0);
    this.gliding = undefined;
  }

  private clamp(camera: Camera): Camera {
    const [wide, tall] = this.extent;
    return { x: within(camera.x, 0, wide), y: within(camera.y, 0, tall), zoom: within(camera.zoom, ...ZOOM_RANGE) };
  }

  private local(ev: PointerEvent | WheelEvent): Point {
    const box = this.el.getBoundingClientRect();
    return [ev.clientX - box.left, ev.clientY - box.top];
  }

  private scaleAt([left, top]: Point, factor: number) {
    const zoom = within(this.camera.zoom * factor, ...ZOOM_RANGE);
    const before = this.fit * this.camera.zoom;
    const after = this.fit * zoom;
    const [dx, dy] = [left - this.middle[0], top - this.middle[1]];
    this.camera = this.clamp({ x: this.camera.x + dx / before - dx / after, y: this.camera.y + dy / before - dy / after, zoom });
    if (zoom <= 1.001) this.camera = this.home();
  }

  roomAt(point: Point) {
    const [x, y] = this.unproject(point);
    return this.plan.rooms.find(({ points }) => inside(points, x, y));
  }

  private controlAt(point: Point): Control | undefined {
    const [x, y] = this.unproject(point);
    for (const shape of [...this.plan.shapes].reverse()) {
      if (shape.id === undefined || !shape.closed || !inside(shape.points, x, y)) continue;
      const control = this.resolve({ kind: "furniture", ref: { id: shape.id } }, this.floor);
      if (control) return control;
    }
    const toggle = (id: string): Control => ({ run: () => this.openDoors(this.doors.has(id) ? [...this.doors].filter((open) => open !== id) : [...this.doors, id]) });
    const reach = Math.max(LEAF_REACH.plan, LEAF_REACH.screen / (this.fit * this.camera.zoom));
    for (const { id, leaf } of this.plan.swung) {
      if (distanceTo([x, y], leaf) <= reach) return toggle(id);
    }
    for (const { id, ring } of this.plan.openings) {
      if (!inside(ring, x, y)) continue;
      return this.resolve({ kind: "opening", ref: { id } }, this.floor) ?? (this.plan.doors.includes(id) ? toggle(id) : undefined);
    }
    return undefined;
  }

  private tap(point: Point, held: boolean) {
    const control = this.controlAt(point);
    if (control) {
      clearTimeout(this.waiting);
      if (held && control.hold) control.run("hold");
      else if (!control.twice) control.run("tap");
      else if (this.waiting !== undefined) {
        this.waiting = undefined;
        control.run("double_tap");
      } else {
        this.waiting = setTimeout(() => {
          this.waiting = undefined;
          control.run("tap");
        }, DOUBLE_MS);
      }
      return;
    }
    const room = this.roomAt(point);
    if (!room || room.id === this.room) {
      if (this.room === undefined && !room) return;
      this.room = undefined;
      this.glide(this.before ?? this.home());
      this.before = undefined;
    } else {
      this.before ??= { ...this.goal };
      this.room = room.id;
      const [x0, y0, x1, y1] = boundsOf(room.points.map((corner) => this.turned(corner)));
      const zoom = within(Math.min(this.size[0] / (x1 - x0 + 2 * ROOM_MARGIN), this.size[1] / (y1 - y0 + 2 * ROOM_MARGIN)) / this.fit, ...ZOOM_RANGE);
      this.glide({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom });
    }
    this.changed();
  }

  private pointerdown(ev: PointerEvent) {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    this.pointers.set(ev.pointerId, this.local(ev));
    this.el.setPointerCapture(ev.pointerId);
    if (this.pointers.size === 2) {
      this.halt();
      this.pinching = true;
      this.drag = undefined;
      return;
    }
    if (this.pointers.size === 1) this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, active: false, began: performance.now() };
  }

  private pointermove(ev: PointerEvent) {
    if (!this.pointers.has(ev.pointerId)) {
      if (ev.pointerType === "mouse") this.el.toggleAttribute("target", this.controlAt(this.local(ev)) !== undefined);
      return;
    }
    if (this.pinching) {
      const spread = () => {
        const [a, b] = [...this.pointers.values()] as [Point, Point];
        return { middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point, size: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
      };
      const was = spread();
      this.pointers.set(ev.pointerId, this.local(ev));
      const now = spread();
      this.pan(now.middle[0] - was.middle[0], now.middle[1] - was.middle[1]);
      this.scaleAt(now.middle, now.size / was.size);
      this.schedule();
      return;
    }
    const { drag } = this;
    if (!drag || drag.id !== ev.pointerId) return;
    const [dx, dy] = [ev.clientX - drag.x, ev.clientY - drag.y];
    if (!drag.active) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      drag.active = true;
      this.halt();
      this.el.classList.add("dragging");
    }
    Object.assign(drag, { x: ev.clientX, y: ev.clientY });
    if (this.camera.zoom > 1.001) {
      this.pan(dx, dy);
      this.schedule();
    }
  }

  private pan(dx: number, dy: number) {
    const scale = this.fit * this.camera.zoom;
    this.camera = this.clamp({ ...this.camera, x: this.camera.x - dx / scale, y: this.camera.y - dy / scale });
  }

  private pointerup(ev: PointerEvent) {
    const at = this.pointers.get(ev.pointerId);
    this.pointers.delete(ev.pointerId);
    if (this.pinching) {
      if (!this.pointers.size) this.pinching = false;
      return;
    }
    const { drag } = this;
    this.drag = undefined;
    this.el.classList.remove("dragging");
    if (drag && !drag.active && ev.type === "pointerup" && at) this.tap(at, performance.now() - drag.began >= HOLD_MS);
  }

  private wheel(ev: WheelEvent) {
    if (!ev.ctrlKey) return;
    ev.preventDefault();
    this.halt();
    const lines = ev.deltaMode === 1 ? 16 : 1;
    this.scaleAt(this.local(ev), Math.exp(-ev.deltaY * lines * 0.01));
    this.schedule();
  }

  private keydown(ev: KeyboardEvent) {
    if (ev.key === "Escape") this.reset();
    else if (ev.key === "+" || ev.key === "=") this.zoomBy(1);
    else if (ev.key === "-") this.zoomBy(-1);
  }

  disconnect() {
    this.resize.disconnect();
    this.halt();
    cancelAnimationFrame(this.frame);
  }
}
