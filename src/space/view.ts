import type { Control } from "../devices/actions.ts";
import type { Loaded } from "../load.ts";
import { type Point, centroid, inside } from "../plan/geometry.ts";
import type { States } from "../plan/scene.ts";
import { ViewCube, towards } from "../render/cube.ts";
import { buildHouse, middleOf, prepare, running, storeysOf, useModels, wholeOf } from "../render/house.ts";
import { useMaterials } from "../render/section.ts";
import { sunAt } from "../render/sun.ts";
import { type Place, isEvening } from "./evening.ts";
import { View } from "../render/view.ts";
import { type RendererConfig, rendererConfig } from "./legacy.ts";

export type SpaceStyle = "solid" | "normal" | "line-art" | "wireframe";

export interface Pose {
  turn: number;
  tilt: number;
  zoom: number;
  target: [number, number, number];
}

export interface Pick {
  kind: "opening" | "furniture" | "area";
  ref: { id: string; outside?: boolean | "always"; x?: number; y?: number };
}


type RenderFloor = RendererConfig["floors"][number];
type Vector = [number, number, number];

const RAD = Math.PI / 180;
const THRESHOLD = 6;
const TURN_PER_WIDTH = 220;
const TILT_PER_HEIGHT = 130;
const START_TILT = 35;
const START_STYLE: SpaceStyle = "solid";
const ZOOM_STEP = 1.5;
const ZOOM_RANGE: [number, number] = [0.3, 10];
const HOLD_MS = 500;
const DOUBLE_MS = 250;
const GLIDE_MS = 400;
const SLICE_MS = 450;
const SLICE_KEYS: Record<string, number> = { ArrowUp: -0.02, ArrowDown: 0.02, PageUp: -0.1, PageDown: 0.1, Home: -1, End: 1 };
const MOST_HIDDEN = 0.99;
const NARROW = 600;
const SLICE_ROOM = 46;
const ATTIC_CUT = 64;
const STOREY_CUT = 24;
const TOP_CUT = 48;
const MINUTE_MS = 60000;
const SEGMENTS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"].map((lit) => [...lit].reduce((sum, name) => sum + (1 << "abcdefg".indexOf(name)), 0));
const ROOM_MARGIN = 30;
const STYLES: SpaceStyle[] = ["solid", "normal", "line-art", "wireframe"];
const HOUR: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };

const ICON = (name: string, icon: string, label: string) => `<button type="button" class="orbit-icon ${name}" aria-label="${label}" title="${label}"><ha-icon icon="mdi:${icon}"></ha-icon></button>`;
const TOOLS = `
<div class="orbit-slice"><div class="scale"><i class="rail"></i><i class="kept"></i><span class="marks"></span><i class="knob" role="slider" tabindex="0" aria-label="Hide the top of the house" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="99"></i></div></div>
<button type="button" class="orbit-switch orbit-walls" role="switch">Lower walls<i></i></button>
<button type="button" class="orbit-switch orbit-light" role="switch">Lighting<i></i></button>
<button type="button" class="orbit-switch orbit-doors" role="switch">Open doors<i></i></button>
<div class="orbit-steps">${ICON("in", "plus", "Zoom in")}${ICON("out", "minus", "Zoom out")}${ICON("home", "home-outline", "Reset view")}</div>
${ICON("bare left", "restore", "Rotate left")}${ICON("bare right", "reload", "Rotate right")}
<div class="orbit-time">
<div class="panel" hidden>
<label>Time<output class="hour"></output><input class="minutes" type="range" min="0" max="1435" step="5"></label>
<label>Day<output class="date"></output><input class="day" type="range" min="1" max="365"></label>
<button type="button" class="now">Back to now</button>
</div>
<button type="button" class="chip" aria-expanded="false" title="Light at another time"><ha-icon></ha-icon><span></span></button>
</div>`;

const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const written = (moment: Date, parts: Intl.DateTimeFormatOptions) => moment.toLocaleString("en-GB", parts);
const dayOf = (moment: Date) => Math.round((new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime() - new Date(moment.getFullYear(), 0, 1).getTime()) / 86400000) + 1;

const stored = <T>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};

export const SPACE_STYLE = `
.space { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; outline: none; }
.space[target] { cursor: pointer; }
.space[dragging] { cursor: grabbing; }
.space canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }`;

export class Roofless extends Error {
  constructor() {
    super('3D needs a floor with "whole": true and a "roof" in the house; 2D is shown');
  }
}

export class SpaceView {
  readonly el = Object.assign(document.createElement("div"), { className: "space", tabIndex: 0 });
  readonly tools = Object.assign(document.createElement("div"), { className: "orbit-tools", innerHTML: TOOLS });
  style: SpaceStyle;
  lower: boolean;
  bright: boolean;
  doors: Set<string>;
  preview: Date | undefined;
  room: string | undefined;
  hidden = 0;
  camera: Pose = { turn: 0, tilt: START_TILT, zoom: 1, target: [0, 0, 0] };
  resolve: (pick: Pick, floor: string) => Control | undefined = () => undefined;
  onDraw: () => void = () => {};
  onFail: (reason: unknown) => void = () => {};
  onNotice: (lines: string[]) => void = () => {};
  private canvas = document.createElement("canvas");
  private busy = Object.assign(document.createElement("div"), { className: "orbit-busy", role: "status", ariaLabel: "Loading the textures" });
  private view: any;
  private scene: any;
  private cube: any;
  private config: RendererConfig;
  private current: RenderFloor;
  private states: States = {};
  private switched: ReadonlyMap<string, boolean> = new Map();
  private place: Place = {};
  private key = "";
  private unfinished: { highest: number; enclosed: boolean; cancel: () => void } | undefined;
  private size: [number, number] = [0, 0];
  private frame = 0;
  private gliding: { to: Pose; frame?: number } | undefined;
  private sliding = 0;
  private before: { zoom: number; target: Vector } | undefined;
  private pointers = new Map<number, Point>();
  private drag: { id: number; x: number; y: number; pan: boolean; type: string; active?: boolean; held?: boolean; turn?: number; tilt?: number; press?: Control } | undefined;
  private pinching = false;
  private holding: ReturnType<typeof setTimeout> | undefined;
  private waiting: { timer: ReturnType<typeof setTimeout> } | undefined;
  private settling: ReturnType<typeof setTimeout> | undefined;
  private ticking: ReturnType<typeof setTimeout> | undefined;
  private resize = new ResizeObserver(() => this.measure());
  private readonly changed: () => void;
  private readonly slicer: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly scale: HTMLElement;
  private readonly time: Record<"panel" | "chip" | "hour" | "date" | "minutes" | "day" | "now", any>;

  constructor(loaded: Loaded, floor: string | undefined, changed: () => void) {
    this.changed = changed;
    if (!loaded.house.floors.some(({ whole, roof }) => whole && roof)) throw new Roofless();
    this.config = rendererConfig(loaded);
    useModels(loaded.models);
    useMaterials(loaded.house.materials);
    this.current = this.config.floors.find(({ id }) => id === floor) ?? this.config.floors[0]!;
    this.style = STYLES.find((style) => style === localStorage.getItem(this.keyOf("style"))) ?? START_STYLE;
    this.lower = localStorage.getItem(this.keyOf("walls")) !== "off";
    this.bright = localStorage.getItem(this.keyOf("light")) !== "off";
    this.doors = new Set(stored<string[]>(this.keyOf("doors"), []));
    this.view = new View(this.canvas, () => this.schedule());
    this.view.pictures = { addressOf: loaded.picture ?? ((name: string) => name), report: (lines: string[]) => this.onNotice(lines) };
    this.busy.toggleAttribute("done", true);
    this.el.append(this.canvas, this.busy);

    const tool = <T extends HTMLElement = HTMLElement>(selector: string) => this.tools.querySelector<T>(selector)!;
    const press = (selector: string, action: () => void) => tool(selector).addEventListener("click", action);
    press(".in", () => this.zoomTo(this.goal.zoom * ZOOM_STEP));
    press(".out", () => this.zoomTo(this.goal.zoom / ZOOM_STEP));
    press(".home", () => this.reset());
    press(".left", () => this.rotate(-1));
    press(".right", () => this.rotate(1));
    press(".orbit-walls", () => this.lowerWalls(!this.lower));
    press(".orbit-light", () => this.lightUp(!this.bright));
    press(".orbit-doors", () => this.openDoors(this.doors.size ? [] : this.scene.doors.map(({ id }: { id: string }) => id)));
    press(".now", () => this.travel(undefined));
    this.time = Object.fromEntries(["panel", "chip", "hour", "date", "minutes", "day", "now"].map((name) => [name, tool(`.orbit-time .${name}`)])) as SpaceView["time"];
    press(".chip", () => {
      this.time.panel.hidden = !this.time.panel.hidden;
      this.time.chip.setAttribute("aria-expanded", String(!this.time.panel.hidden));
      this.showTime();
    });
    for (const input of [this.time.minutes, this.time.day]) {
      input.addEventListener("input", () => this.travel(new Date(new Date().getFullYear(), 0, input === this.time.day ? Number(input.value) : dayOf(this.moment), 0, Number(this.time.minutes.value))));
    }
    this.cube = new ViewCube({
      look: (x: number, y: number, z: number) => this.face(x, y, z),
      spin: (turn: number, tilt: number) => {
        this.halt();
        this.camera.turn += turn;
        this.camera.tilt = within(this.camera.tilt + tilt, 0, 90);
        this.schedule();
      },
      settle: () => this.remember(),
    });
    this.tools.append(this.cube.el);
    this.slicer = tool(".orbit-slice");
    this.knob = tool(".knob");
    this.scale = tool(".scale");
    this.slicer.addEventListener("click", ({ target }) => {
      const { share } = (target as HTMLElement).dataset;
      if (share) this.slideTo(Number(share));
    });
    this.slicer.addEventListener("pointerdown", (ev) => {
      if ((ev.target as HTMLElement).dataset.share) return;
      this.slicer.setPointerCapture(ev.pointerId);
      this.slicer.toggleAttribute("held", true);
      this.sliceAt(ev);
    });
    this.slicer.addEventListener("pointermove", (ev) => this.slicer.hasAttribute("held") && this.sliceAt(ev));
    for (const type of ["pointerup", "pointercancel"]) this.slicer.addEventListener(type, () => this.slicer.removeAttribute("held"));
    this.knob.addEventListener("keydown", (ev) => {
      const step = SLICE_KEYS[ev.key];
      if (!step) return;
      ev.preventDefault();
      this.slideTo(this.hidden + step, 0);
    });

    this.canvas.addEventListener("webglcontextrestored", () => this.schedule());
    this.el.addEventListener("mousedown", (ev) => ev.button === 1 && ev.preventDefault());
    this.el.addEventListener("pointerdown", (ev) => this.pointerdown(ev));
    this.el.addEventListener("pointermove", (ev) => this.pointermove(ev));
    for (const type of ["pointerup", "pointercancel"] as const) this.el.addEventListener(type, (ev) => this.pointerup(ev));
    this.el.addEventListener("pointerleave", () => this.view.swinging.hover() && this.schedule());
    this.el.addEventListener("wheel", (ev) => this.wheel(ev), { passive: false });
    this.el.addEventListener("keydown", (ev) => this.keydown(ev));

    const at = storeysOf(this.config).findIndex(({ id }: RenderFloor) => id === this.current.id);
    this.unfinished = { highest: at < 0 ? Infinity : at, enclosed: this.style !== "solid", cancel: prepare(this.config, this.states, () => this.complete()) };
    this.build();
    this.markSlice();
    this.hidden = this.stopOf(this.current);
    this.showSlice();
    this.camera = this.recall();
    this.showSwitches();
    this.resize.observe(this.el);
  }

  get floor() {
    return this.current.id;
  }

  get ready(): boolean {
    return this.view.look.dressing.value === 1 && !this.unfinished;
  }

  get knobText() {
    return this.knob.getAttribute("aria-valuetext");
  }

  private keyOf(name: string) {
    return `house-card-${name}:${location.pathname}`;
  }

  private get moment() {
    return this.preview ?? new Date();
  }

  private get goal(): Pose {
    return { ...this.camera, ...this.gliding?.to };
  }

  private get base() {
    return this.current.base ?? 0;
  }

  private get top() {
    return (1 - this.stopOf(this.current)) * this.scene.tall;
  }

  private get cut() {
    return this.hidden ? (1 - this.hidden) * this.scene.tall : 1e6;
  }

  private get inset() {
    return this.size[0] <= NARROW ? SLICE_ROOM : 0;
  }

  private get fit() {
    const { radius } = this.scene;
    const [w, h] = this.size;
    return Math.min((w - this.inset) / (2 * radius), h / (2 * (radius * Math.sin(START_TILT * RAD) + (this.top / 2) * Math.cos(START_TILT * RAD) + 6)));
  }

  private get centred() {
    const { zoom, target } = this.goal;
    const home = this.home();
    return Math.abs(zoom - home.zoom) < 0.01 && target.every((value, at) => Math.abs(value - home.target[at]!) < 1);
  }

  private get depths(): [number, number] {
    return [-this.scene.tall, 2 * this.scene.tall];
  }

  private stopOf(floor: RenderFloor) {
    if (floor.whole) return 0;
    const above = this.config.floors.find(({ base }) => (base ?? 0) > (floor.base ?? 0));
    const top = (floor.base ?? 0) + (floor.pitch || floor.storey === undefined ? ATTIC_CUT : floor.storey - TOP_CUT);
    return 1 - (above ? (above.base ?? 0) - STOREY_CUT : top) / this.scene.tall;
  }

  private standing(share: number): RenderFloor {
    if (!share) return wholeOf(this.config);
    return storeysOf(this.config).findLast(({ base }: RenderFloor) => (base ?? 0) < (1 - share) * this.scene.tall);
  }

  private home(): { zoom: number; target: Vector } {
    return { zoom: 1, target: [...(middleOf(this.config, this.current) as [number, number]), (this.base + this.top) / 2] };
  }

  private axes({ turn, tilt }: { turn: number; tilt: number } = this.camera) {
    const angle = (this.config.rotation + 45 + turn) * RAD;
    const [c, s, up, flat] = [Math.cos(angle), Math.sin(angle), Math.sin(tilt * RAD), Math.cos(tilt * RAD)];
    return { right: [c, -s, 0] as Vector, down: [s * up, c * up, -flat] as Vector, ray: [s * flat, c * flat, up] as Vector };
  }

  get evening() {
    return isEvening(this.moment, this.place);
  }

  setSwitched(switched: ReadonlyMap<string, boolean>) {
    this.switched = switched;
    this.schedule();
  }

  setStates(states: States, place: Place = this.place) {
    this.states = states;
    this.place = place;
    if (this.watchKey() !== this.key) this.build();
    else this.schedule();
  }

  setStyle(style: SpaceStyle) {
    this.style = style;
    localStorage.setItem(this.keyOf("style"), style);
    if (style !== "solid" && this.unfinished?.enclosed === false) this.complete();
    this.showSwitches();
    this.schedule();
    this.changed();
  }

  setFloor(id: string) {
    const floor = this.config.floors.find((one) => one.id === id);
    if (floor) this.slideTo(this.stopOf(floor));
  }

  lowerWalls(lower: boolean) {
    this.lower = lower;
    localStorage.setItem(this.keyOf("walls"), lower ? "on" : "off");
    this.showSwitches();
    this.schedule();
  }

  lightUp(bright: boolean) {
    this.bright = bright;
    localStorage.setItem(this.keyOf("light"), bright ? "on" : "off");
    this.showSwitches();
    this.schedule();
  }

  openDoors(doors: Iterable<string>) {
    this.doors = new Set(doors);
    localStorage.setItem(this.keyOf("doors"), JSON.stringify([...this.doors]));
    this.view.swinging.wanted = this.doors;
    this.showSwitches();
    this.schedule();
  }

  travel(moment: Date | undefined) {
    this.preview = moment;
    this.schedule();
  }

  pose(pose: Partial<Pose>) {
    this.halt();
    this.camera = { ...this.camera, ...pose };
    this.schedule();
  }

  zoomBy(steps: number) {
    this.zoomTo(this.goal.zoom * ZOOM_STEP ** steps);
  }

  rotate(step: number) {
    const { turn } = this.goal;
    this.glide({ turn: (step > 0 ? Math.floor(turn / 90 + 1e-6) + 1 : Math.ceil(turn / 90 - 1e-6) - 1) * 90 });
    this.remember();
  }

  reset() {
    this.setStyle(START_STYLE);
    this.lowerWalls(true);
    this.openDoors([]);
    this.travel(undefined);
    this.slideTo(this.stopOf(this.current));
    this.room = undefined;
    this.before = undefined;
    this.glide({ ...this.home(), turn: Math.round(this.camera.turn / 360) * 360, tilt: START_TILT });
    this.remember();
    this.changed();
  }

  redraw() {
    this.draw();
  }

  spot([x, y, z]: Vector): Point {
    return this.view.project([x, y, Math.min(z, this.cut)]);
  }

  seen(floor: string, facing?: [number, number]) {
    const { ray } = this.view;
    return floor === this.current.id && this.standing(this.hidden).id === this.current.id && (!facing || facing[0] * ray[0] + facing[1] * ray[1] > 0);
  }

  private watchKey() {
    const watched = this.config.floors.flatMap((floor) => [...floor.furniture.map((piece) => (piece as { entity?: string }).entity), ...floor.openings.map((opening) => (opening as { shutterEntity?: string }).shutterEntity)]).filter((id) => typeof id === "string");
    return JSON.stringify([...new Set(watched)].map((id) => [id, this.states[id]?.attributes.hvac_action ?? this.states[id]?.state, this.states[id]?.attributes.current_position]));
  }

  private build() {
    const { states } = this;
    this.key = this.watchKey();
    const shutters = this.config.floors.flatMap(({ openings }) => openings).map((opening) => {
      const entity = states[(opening as { shutterEntity?: string }).shutterEntity ?? ""];
      return [entity?.state, entity?.attributes.current_position];
    });
    this.scene = { ...buildHouse(this.config, states, this.unfinished), partial: this.unfinished !== undefined, shape: JSON.stringify([0, shutters, this.unfinished === undefined]) };
    this.view.swinging.wanted = this.doors;
    this.view.load(this.scene);
    this.schedule();
  }

  private complete() {
    if (!this.unfinished) return;
    this.unfinished.cancel();
    this.unfinished = undefined;
    this.build();
  }

  private get light() {
    const { lighting } = this.config;
    const { latitude, longitude } = this.place;
    if (!this.bright || !lighting || typeof latitude !== "number" || typeof longitude !== "number") return undefined;
    const { moment } = this;
    const sun = sunAt(moment, latitude, longitude);
    const { evening } = this;
    const lamps: { id: string; switch?: string; entity?: string }[] = this.scene.lamps;
    const lit = new Set([...lamps.keys()].filter((at) => (lamps[at]!.entity ? running(this.states[lamps[at]!.entity!]) : (this.switched.get(lamps[at]!.switch ?? lamps[at]!.id) ?? evening))));
    const cover = this.states[lighting.clouds ?? ""]?.attributes.cloud_coverage;
    return { sun, lit, front: lighting.front, clouds: this.preview || typeof cover !== "number" ? 0 : cover / 100 };
  }

  private showSwitches() {
    const set = (selector: string, on: boolean) => this.tools.querySelector(selector)!.setAttribute("aria-checked", String(on));
    set(".orbit-walls", this.lower);
    set(".orbit-light", this.bright);
    set(".orbit-doors", this.doors.size !== 0);
    this.tools.toggleAttribute("bright", this.bright);
    this.tools.toggleAttribute("solid", this.style === "solid");
    this.tools.toggleAttribute("shaded", this.style === "solid" || this.style === "normal");
    (this.tools.querySelector(".orbit-walls") as HTMLButtonElement).disabled = this.current.whole === true;
    for (const mark of this.slicer.querySelectorAll<HTMLElement>(".mark")) mark.setAttribute("aria-current", String(mark.dataset.floor === this.current.id));
  }

  private showTime(sun?: { elevation: number }) {
    const { moment, preview, time } = this;
    const [hour, date] = [HOUR, DATE].map((parts) => written(moment, parts));
    time.chip.querySelector("span").textContent = preview ? `${date}, ${hour}` : "Now";
    if (sun) time.chip.querySelector("ha-icon").icon = `mdi:${sun.elevation > 0 ? "white-balance-sunny" : "weather-night"}`;
    if (time.panel.hidden) return;
    time.now.disabled = !preview;
    time.hour.textContent = hour;
    time.date.textContent = date;
    time.minutes.value = String(moment.getHours() * 60 + moment.getMinutes());
    time.day.value = String(dayOf(moment));
  }

  private markSlice() {
    this.slicer.querySelector(".marks")!.replaceChildren(...this.config.floors.map((floor) => {
      const share = this.stopOf(floor);
      const mark = Object.assign(document.createElement("button"), { type: "button", className: "mark", textContent: floor.short ?? floor.name });
      Object.assign(mark.dataset, { share, floor: floor.id });
      mark.style.top = `${share * 100}%`;
      return mark;
    }));
  }

  private showSlice() {
    const percent = Math.round(this.hidden * 100);
    this.slicer.style.setProperty("--cut", `${this.hidden * 100}%`);
    this.knob.setAttribute("aria-valuenow", String(percent));
    this.knob.setAttribute("aria-valuetext", `${percent}% hidden, ${this.standing(this.hidden).name}`);
  }

  private sliceAt(ev: PointerEvent) {
    const { top, height } = this.scale.getBoundingClientRect();
    this.slideTo((ev.clientY - top) / height, 0);
  }

  private slideTo(wanted: number, time = SLICE_MS) {
    cancelAnimationFrame(this.sliding);
    const share = within(wanted, 0, MOST_HIDDEN);
    const from = this.hidden;
    const floor = this.standing(share);
    if (floor.id !== this.current.id) this.enter(floor, time || this.centred);
    else if (time) this.glide(this.home());
    const began = performance.now();
    const step = () => {
      const t = time && !still() ? Math.min(1, (performance.now() - began) / time) : 1;
      this.hidden = from + (share - from) * (1 - (1 - t) ** 3);
      this.showSlice();
      this.schedule();
      if (t < 1) this.sliding = requestAnimationFrame(step);
    };
    step();
  }

  private enter(floor: RenderFloor, centring: number | boolean) {
    this.complete();
    const fit = this.fit;
    const { turn, tilt, zoom, target } = { ...this.goal, ...this.before };
    this.current = floor;
    this.room = undefined;
    this.before = undefined;
    this.halt();
    this.camera = { turn, tilt, zoom: (zoom * fit) / this.fit, target };
    if (centring) this.glide({ zoom, target: this.home().target });
    this.showSwitches();
    this.changed();
  }

  private face(x: number, y: number, z: number) {
    const { heading, tilt } = towards(x, y, z);
    const offset = this.config.rotation + 45;
    const now = this.camera.turn;
    const wanted = heading === undefined ? Math.round((now + offset) / 90) * 90 - offset : heading - offset;
    this.halt();
    this.pivot();
    this.glide({ turn: now + ((((wanted - now + 180) % 360) + 360) % 360) - 180, tilt, target: this.camera.target });
    this.remember();
  }

  private get memory() {
    return `${this.keyOf("view")}:${this.current.id}`;
  }

  private remember() {
    const { turn, tilt, zoom, target: [x, y, z] } = { ...this.goal, ...this.before };
    localStorage.setItem(this.memory, JSON.stringify({ turn: turn % 360, tilt, zoom, target: [x, y, z - this.base] }));
  }

  private recall(): Pose {
    const saved = stored<Partial<Pose>>(this.memory, {});
    const { zoom, target } = this.home();
    const number = (value: unknown, fallback: number, low: number, high: number) => within(typeof value === "number" && Number.isFinite(value) ? value : fallback, low, high);
    const [x0, x1, y0, y1] = this.scene.box as [number, number, number, number];
    const limits: [number, number][] = [[x0, x1], [y0, y1], this.depths];
    const lift = [0, 0, this.base];
    return {
      turn: number(saved.turn, 0, -360, 360),
      tilt: number(saved.tilt, START_TILT, 0, 90),
      zoom: number(saved.zoom, zoom, ...ZOOM_RANGE),
      target: limits.map((limit, at) => number(typeof saved.target?.[at] === "number" ? saved.target[at]! + lift[at]! : undefined, target[at]!, ...limit)) as Vector,
    };
  }

  private measure() {
    const { width, height } = this.el.getBoundingClientRect();
    this.size = [width, height];
    this.schedule();
  }

  private schedule() {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  private aim() {
    this.view.aim(this.axes(), this.camera.target, this.fit * this.camera.zoom, this.size, this.inset);
  }

  private draw() {
    try {
      this.paint();
    } catch (error) {
      cancelAnimationFrame(this.gliding?.frame ?? 0);
      this.onFail(error);
    }
  }

  private paint() {
    const { view } = this;
    if (!this.size.every((side) => side)) return;
    const look = getComputedStyle(this.el);
    const paper = look.getPropertyValue("--plan-paper").trim() || "#fff";
    const ink = look.getPropertyValue("--plan-ink").trim() || "#28343e";
    this.aim();
    view.stand({ cut: this.cut, storey: storeysOf(this.config).indexOf(this.standing(this.hidden)), lower: this.lower });
    this.cube.draw(this.axes());
    const { light } = this;
    if (light) this.showTime(light.sun);
    view.look.clock.value = [this.moment.getHours(), this.moment.getMinutes()].flatMap((part) => [SEGMENTS[Math.floor(part / 10)], SEGMENTS[part % 10]]);
    view.sightings.clear();
    if (view.draw({ style: this.style, paper, ink, light })) this.schedule();
    clearTimeout(this.ticking);
    if (!this.preview) this.ticking = setTimeout(() => this.el.isConnected && this.schedule(), MINUTE_MS - (Date.now() % MINUTE_MS));
    this.busy.toggleAttribute("done", !view.stalling);
    this.onDraw();
  }

  private halt() {
    cancelAnimationFrame(this.gliding?.frame ?? 0);
    this.gliding = undefined;
  }

  private glide(to: Partial<Pose>) {
    const goal = { ...this.goal, ...to };
    this.halt();
    const from = { ...this.camera };
    const began = performance.now();
    const time = still() ? 0 : GLIDE_MS;
    const glide: { to: Pose; frame?: number } = { to: goal };
    this.gliding = glide;
    const step = () => {
      const t = time ? Math.min(1, (performance.now() - began) / time) : 1;
      const ease = 1 - (1 - t) ** 3;
      const mix = (a: number, b: number) => a + (b - a) * ease;
      this.camera = { turn: mix(from.turn, goal.turn), tilt: mix(from.tilt, goal.tilt), zoom: from.zoom * (goal.zoom / from.zoom) ** ease, target: from.target.map((value, at) => mix(value, goal.target[at]!)) as Vector };
      this.draw();
      if (t < 1) glide.frame = requestAnimationFrame(step);
      else this.gliding = undefined;
    };
    step();
  }

  private zoomTo(zoom: number) {
    this.glide({ zoom: within(zoom, ...ZOOM_RANGE) });
    this.remember();
  }

  private local(ev: PointerEvent | WheelEvent): Point {
    const box = this.canvas.getBoundingClientRect();
    return [ev.clientX - box.left - (box.width - this.inset) / 2, ev.clientY - box.top - box.height / 2];
  }

  private shift(dx: number, dy: number) {
    const { right, down } = this.axes();
    const scale = this.fit * this.camera.zoom;
    const [x0, x1, y0, y1] = this.scene.box as [number, number, number, number];
    const limits: [number, number][] = [[x0, x1], [y0, y1], this.depths];
    this.camera.target = this.camera.target.map((value, at) => within(value - (right[at]! * dx + down[at]! * dy) / scale, Math.min(value, limits[at]![0]), Math.max(value, limits[at]![1]))) as Vector;
  }

  private scaleAt([x, y]: Point, factor: number) {
    const zoom = within(this.camera.zoom * factor, ...ZOOM_RANGE);
    const real = zoom / this.camera.zoom;
    this.camera.zoom = zoom;
    this.shift(x * (1 - real), y * (1 - real));
  }

  private pivot() {
    const { ray } = this.axes();
    if (ray[2] < 0.2) return;
    const lift = (this.home().target[2] - this.camera.target[2]) / ray[2];
    this.camera.target = this.camera.target.map((value, at) => value + ray[at]! * lift) as Vector;
  }

  private roomControl(id: string, points: Point[]): Control {
    return {
      run: () => {
        if (this.room === id) {
          this.room = undefined;
          if (this.before) this.glide(this.before);
          this.before = undefined;
        } else {
          this.before ??= { zoom: this.goal.zoom, target: this.goal.target };
          const centre = centroid(points);
          const radius = Math.max(...points.map(([x, y]) => Math.hypot(x - centre[0], y - centre[1]))) + ROOM_MARGIN;
          this.room = id;
          this.glide({ zoom: within(Math.min(...this.size) / (2 * radius) / this.fit, ...ZOOM_RANGE), target: [...centre, this.base + this.config.wallHeight / 4] });
        }
        this.changed();
      },
    };
  }

  private find(ev: PointerEvent): { control: Control; exact?: boolean; door?: object } | undefined {
    this.aim();
    const door = this.view.doorAt(this.local(ev), ev.pointerType === "touch");
    if (door) return { control: { run: () => this.openDoors(this.doors.has(door.id) ? [...this.doors].filter((open) => open !== door.id) : [...this.doors, door.id]) }, exact: true, door };
    let blocker: Pick["ref"] | undefined;
    for (const pick of this.view.under(this.local(ev)) as Pick[]) {
      const control = this.resolve(pick, this.current.id);
      if (control) return { control, exact: true };
      if (pick.kind !== "furniture" || pick.ref.outside === true) continue;
      blocker = pick.ref;
      break;
    }
    const spot: Point | false | null = blocker ? [blocker.x ?? 0, blocker.y ?? 0] : this.view.ray[2] > 0.02 && this.view.ground(this.base);
    if (!spot) return undefined;
    for (const area of this.current.areas) {
      const points = area.points.map(({ x, y }): Point => [x, y]);
      if (inside(points, spot[0], spot[1])) return { control: this.resolve({ kind: "area", ref: area }, this.current.id) ?? this.roomControl(area.id, points) };
    }
    return undefined;
  }

  private pointerdown(ev: PointerEvent) {
    if (ev.isPrimary) this.pointers.clear();
    this.pointers.set(ev.pointerId, this.local(ev));
    this.el.setPointerCapture(ev.pointerId);
    if (this.pointers.size === 2) {
      this.release();
      this.halt();
      this.pinching = true;
      this.el.toggleAttribute("dragging", true);
      return;
    }
    if (this.pointers.size > 2 || (ev.pointerType === "mouse" && ev.button > 1)) return;
    const middle = ev.pointerType === "mouse" && ev.button === 1;
    this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, pan: middle || ev.shiftKey, type: ev.pointerType };
    if (middle) return;
    const press = this.find(ev);
    if (!press) return;
    this.drag.press = press.control;
    if (press.control.hold) {
      this.holding = setTimeout(() => {
        if (this.drag && !this.drag.active) this.drag.held = true;
      }, HOLD_MS);
    }
  }

  private pointermove(ev: PointerEvent) {
    const { drag } = this;
    if (this.pinching && this.pointers.has(ev.pointerId)) {
      const spread = () => {
        const [a, b] = [...this.pointers.values()] as [Point, Point];
        return { middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point, size: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
      };
      const was = spread();
      this.pointers.set(ev.pointerId, this.local(ev));
      const now = spread();
      this.shift(now.middle[0] - was.middle[0], now.middle[1] - was.middle[1]);
      this.scaleAt(now.middle, now.size / was.size);
      this.schedule();
      return;
    }
    if (!drag) {
      if (ev.pointerType === "mouse") this.hover(ev);
      return;
    }
    if (ev.pointerId !== drag.id) return;
    if (drag.type === "mouse" && ev.buttons === 0) {
      this.release();
      return;
    }
    const [dx, dy] = [ev.clientX - drag.x, ev.clientY - drag.y];
    if (!drag.active) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      this.halt();
      if (!drag.pan) this.pivot();
      Object.assign(drag, { active: true, x: ev.clientX, y: ev.clientY, turn: this.camera.turn, tilt: this.camera.tilt });
      this.el.toggleAttribute("dragging", true);
      return;
    }
    if (drag.pan) {
      this.shift(dx, dy);
      Object.assign(drag, { x: ev.clientX, y: ev.clientY });
    } else {
      this.camera.turn = drag.turn! - (dx / this.size[0]) * TURN_PER_WIDTH;
      this.camera.tilt = within(drag.tilt! + (dy / this.size[1]) * TILT_PER_HEIGHT, 0, 90);
    }
    this.schedule();
  }

  private hover(ev: PointerEvent) {
    const found = this.find(ev);
    this.el.toggleAttribute("target", found?.exact === true);
    if (this.view.swinging.hover(found?.door)) this.schedule();
  }

  private pointerup(ev: PointerEvent) {
    this.pointers.delete(ev.pointerId);
    if (this.pinching) {
      if (this.pointers.size) return;
      this.pinching = false;
      this.el.removeAttribute("dragging");
      this.remember();
      return;
    }
    const { drag } = this;
    if (drag?.id !== ev.pointerId) return;
    if (ev.type === "pointerup" && !drag.active && drag.press) this.press(drag.press, drag.held === true);
    this.release();
  }

  private press(control: Control, held: boolean) {
    clearTimeout(this.waiting?.timer);
    if (held) control.run("hold");
    else if (!control.twice) control.run("tap");
    else if (this.waiting) {
      this.waiting = undefined;
      control.run("double_tap");
    } else {
      this.waiting = {
        timer: setTimeout(() => {
          this.waiting = undefined;
          control.run("tap");
        }, DOUBLE_MS),
      };
    }
  }

  private release() {
    clearTimeout(this.holding);
    if (this.drag?.active) this.remember();
    this.drag = undefined;
    this.el.removeAttribute("dragging");
  }

  private wheel(ev: WheelEvent) {
    ev.preventDefault();
    this.halt();
    const lines = ev.deltaMode === 1 ? 16 : 1;
    this.scaleAt(this.local(ev), Math.exp(-ev.deltaY * lines * (ev.ctrlKey ? 0.01 : 0.0015)));
    this.schedule();
    clearTimeout(this.settling);
    this.settling = setTimeout(() => this.remember(), 300);
  }

  private keydown(ev: KeyboardEvent) {
    if (ev.key !== "Escape") return;
    if (this.room !== undefined) {
      this.room = undefined;
      if (this.before) this.glide(this.before);
      this.before = undefined;
      this.changed();
    } else {
      this.glide(this.home());
      this.remember();
    }
  }

  disconnect() {
    this.resize.disconnect();
    this.unfinished?.cancel();
    this.halt();
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.sliding);
    for (const timer of [this.ticking, this.holding, this.settling, this.waiting?.timer]) clearTimeout(timer);
    this.view.renderer?.dispose?.();
  }
}
