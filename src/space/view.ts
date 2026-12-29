import type { Loaded } from "../load.ts";
import type { States } from "../plan/scene.ts";
import { buildHouse, middleOf, running, storeysOf, useModels, wholeOf } from "../render/house.ts";
import { sunAt } from "../render/sun.ts";
import { View } from "../render/view.ts";
import { type RendererConfig, rendererConfig } from "./legacy.ts";

export type SpaceStyle = "solid" | "normal" | "line-art" | "wireframe";

export interface Pose {
  turn: number;
  tilt: number;
  zoom: number;
  target: [number, number, number];
}

interface Place {
  latitude?: number;
  longitude?: number;
}

type RenderFloor = RendererConfig["floors"][number];

const RAD = Math.PI / 180;
const START_TILT = 35;
const ZOOM_RANGE: [number, number] = [0.3, 10];
const TURN_PER_WIDTH = 220;
const TILT_PER_HEIGHT = 130;
const THRESHOLD = 6;
const ATTIC_CUT = 64;
const STOREY_CUT = 24;
const NARROW = 600;
const SLICE_ROOM = 46;
const TICK_MS = 60000;

const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export const SPACE_STYLE = `
.space { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; }
.space.dragging { cursor: grabbing; }
.space canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }`;

export class SpaceView {
  readonly el = Object.assign(document.createElement("div"), { className: "space" });
  floor: string;
  style: SpaceStyle = "solid";
  lower = true;
  bright = true;
  moment: Date | undefined;
  camera: Pose = { turn: 0, tilt: START_TILT, zoom: 1, target: [0, 0, 0] };
  private canvas = document.createElement("canvas");
  private view: any;
  private scene: any;
  private config: RendererConfig;
  private states: States = {};
  private place: Place = {};
  private key = "";
  private revision = 0;
  private size: [number, number] = [0, 0];
  private frame = 0;
  private ticking: ReturnType<typeof setTimeout> | undefined;
  private drag: { id: number; x: number; y: number; turn: number; tilt: number; active: boolean } | undefined;
  private resize = new ResizeObserver(() => this.measure());
  private readonly changed: () => void;

  constructor(loaded: Loaded, floor: string | undefined, changed: () => void) {
    this.changed = changed;
    this.config = rendererConfig(loaded);
    useModels(loaded.models);
    this.floor = (this.config.floors.find(({ id }) => id === floor) ?? this.config.floors[0]!).id;
    this.el.append(this.canvas);
    this.view = new View(this.canvas, () => this.schedule());
    this.canvas.addEventListener("webglcontextrestored", () => this.schedule());
    this.el.addEventListener("pointerdown", (ev) => this.pointerdown(ev));
    this.el.addEventListener("pointermove", (ev) => this.pointermove(ev));
    for (const type of ["pointerup", "pointercancel"] as const) this.el.addEventListener(type, () => this.release());
    this.el.addEventListener("wheel", (ev) => this.wheel(ev), { passive: false });
    this.build();
    this.camera = this.home();
    this.resize.observe(this.el);
  }

  get floors() {
    return this.config.floors;
  }

  get ready(): boolean {
    return this.view.look.dressing.value === 1;
  }

  private get current(): RenderFloor {
    return this.config.floors.find(({ id }) => id === this.floor)!;
  }

  private get base() {
    return this.current.base ?? 0;
  }

  private stopOf(floor: RenderFloor) {
    if (floor.whole) return 0;
    const above = this.config.floors.find(({ base }) => (base ?? 0) > (floor.base ?? 0));
    return 1 - (above ? (above.base ?? 0) - STOREY_CUT : (floor.base ?? 0) + ATTIC_CUT) / this.scene.tall;
  }

  private get hidden() {
    return this.stopOf(this.current);
  }

  private get top() {
    return (1 - this.hidden) * this.scene.tall;
  }

  private get cut() {
    return this.hidden ? (1 - this.hidden) * this.scene.tall : 1e6;
  }

  private standing(share: number) {
    if (!share) return wholeOf(this.config);
    return storeysOf(this.config).findLast(({ base }: RenderFloor) => (base ?? 0) < (1 - share) * this.scene.tall);
  }

  home(): Pose {
    return { turn: 0, tilt: START_TILT, zoom: 1, target: [...(middleOf(this.config, this.current) as [number, number]), (this.base + this.top) / 2] };
  }

  private get inset() {
    return this.size[0] <= NARROW ? SLICE_ROOM : 0;
  }

  private get fit() {
    const { radius } = this.scene;
    const [w, h] = this.size;
    return Math.min((w - this.inset) / (2 * radius), h / (2 * (radius * Math.sin(START_TILT * RAD) + (this.top / 2) * Math.cos(START_TILT * RAD) + 6)));
  }

  private axes({ turn, tilt } = this.camera) {
    const angle = (this.config.rotation + 45 + turn) * RAD;
    const [c, s, up, flat] = [Math.cos(angle), Math.sin(angle), Math.sin(tilt * RAD), Math.cos(tilt * RAD)];
    return { right: [c, -s, 0], down: [s * up, c * up, -flat], ray: [s * flat, c * flat, up] };
  }

  setStates(states: States, place: Place = this.place) {
    this.states = states;
    this.place = place;
    const watched = this.config.floors.flatMap((floor) => [...floor.furniture.map((piece) => (piece as { entity?: string }).entity), ...floor.openings.map((opening) => (opening as { shutterEntity?: string }).shutterEntity)]).filter((id): id is string => Boolean(id));
    const key = JSON.stringify([...new Set(watched)].map((id) => [id, states[id]?.attributes.hvac_action ?? states[id]?.state, states[id]?.attributes.current_position]));
    if (key !== this.key) this.build();
    else this.schedule();
  }

  setStyle(style: SpaceStyle) {
    this.style = style;
    this.schedule();
    this.changed();
  }

  setFloor(id: string) {
    if (!this.config.floors.some((floor) => floor.id === id)) return;
    const { turn, tilt } = this.camera;
    this.floor = id;
    this.camera = { ...this.home(), turn, tilt };
    this.schedule();
    this.changed();
  }

  pose(pose: Partial<Pose>) {
    this.camera = { ...this.camera, ...pose };
    this.schedule();
  }

  reset() {
    this.camera = this.home();
    this.style = "solid";
    this.lower = true;
    this.moment = undefined;
    this.schedule();
    this.changed();
  }

  zoomBy(steps: number) {
    this.camera.zoom = within(this.camera.zoom * 1.5 ** steps, ...ZOOM_RANGE);
    this.schedule();
  }

  redraw() {
    this.draw();
  }

  private build() {
    const { states } = this;
    const watched = this.config.floors.flatMap((floor) => [...floor.furniture.map((piece) => (piece as { entity?: string }).entity), ...floor.openings.map((opening) => (opening as { shutterEntity?: string }).shutterEntity)]).filter((id): id is string => Boolean(id));
    this.key = JSON.stringify([...new Set(watched)].map((id) => [id, states[id]?.attributes.hvac_action ?? states[id]?.state, states[id]?.attributes.current_position]));
    const shutters = this.config.floors.flatMap(({ openings }) => openings).map((opening) => {
      const entity = states[(opening as { shutterEntity?: string }).shutterEntity ?? ""];
      return [entity?.state, entity?.attributes.current_position];
    });
    this.scene = { ...buildHouse(this.config, states), partial: false, shape: JSON.stringify([this.revision, shutters, true]) };
    this.view.swinging.wanted = new Set();
    this.view.load(this.scene);
    this.schedule();
  }

  private get light() {
    const { lighting } = this.config;
    const { latitude, longitude } = this.place;
    if (!this.bright || !lighting || typeof latitude !== "number" || typeof longitude !== "number") return undefined;
    const moment = this.moment ?? new Date();
    const sun = sunAt(moment, latitude, longitude);
    const evening = sun.elevation < 0 && moment.getHours() >= 12;
    const lamps: { entity?: string }[] = this.scene.lamps;
    const lit = new Set([...lamps.keys()].filter((at) => (lamps[at]!.entity ? running(this.states[lamps[at]!.entity!]) : evening)));
    const cover = this.states[lighting.clouds ?? ""]?.attributes.cloud_coverage;
    return { sun, lit, front: lighting.front, clouds: this.moment || typeof cover !== "number" ? 0 : cover / 100 };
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

  private draw() {
    const { view } = this;
    if (!this.size.every(Boolean)) return;
    const look = getComputedStyle(this.el);
    const paper = look.getPropertyValue("--plan-paper").trim() || "#fff";
    const ink = look.getPropertyValue("--plan-ink").trim() || "#28343e";
    view.aim(this.axes(), this.camera.target, this.fit * this.camera.zoom, this.size, this.inset);
    view.stand({ cut: this.cut, storey: storeysOf(this.config).indexOf(this.standing(this.hidden)), lower: this.lower });
    const { light } = this;
    view.sightings.clear();
    if (view.draw({ style: this.style, paper, ink, light })) this.schedule();
    clearTimeout(this.ticking);
    if (light && !this.moment) this.ticking = setTimeout(() => this.el.isConnected && this.schedule(), TICK_MS);
  }

  private pointerdown(ev: PointerEvent) {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    this.el.setPointerCapture(ev.pointerId);
    this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, turn: this.camera.turn, tilt: this.camera.tilt, active: false };
  }

  private pointermove(ev: PointerEvent) {
    const { drag } = this;
    if (!drag || drag.id !== ev.pointerId) return;
    const [dx, dy] = [ev.clientX - drag.x, ev.clientY - drag.y];
    if (!drag.active) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      Object.assign(drag, { active: true, x: ev.clientX, y: ev.clientY });
      this.el.classList.add("dragging");
      return;
    }
    this.camera.turn = drag.turn - (dx / this.size[0]) * TURN_PER_WIDTH;
    this.camera.tilt = within(drag.tilt + (dy / this.size[1]) * TILT_PER_HEIGHT, 0, 90);
    this.schedule();
  }

  private release() {
    this.drag = undefined;
    this.el.classList.remove("dragging");
  }

  private wheel(ev: WheelEvent) {
    ev.preventDefault();
    const lines = ev.deltaMode === 1 ? 16 : 1;
    this.camera.zoom = within(this.camera.zoom * Math.exp(-ev.deltaY * lines * (ev.ctrlKey ? 0.01 : 0.0015)), ...ZOOM_RANGE);
    this.schedule();
  }

  disconnect() {
    this.resize.disconnect();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.ticking);
    this.view.renderer?.dispose?.();
  }
}
