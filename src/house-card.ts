import { type CardConfig, cardConfig } from "./config.ts";
import { type Loaded, Unreadable, load } from "./load.ts";
import type { States } from "./plan/scene.ts";
import { PLAN_STYLE, PlanView } from "./plan/view.ts";
import { type Hass, controlOf } from "./devices/actions.ts";
import { DEVICES_STYLE, DeviceLayer } from "./devices/layer.ts";
import { TOOLS_STYLE } from "./space/style.ts";
import { isEvening } from "./space/evening.ts";
import { Roofless, SPACE_STYLE, type Pose, SpaceView } from "./space/view.ts";

type State = { kind: "loading" } | { kind: "ready"; loaded: Loaded } | { kind: "failed"; problems: string[] };

type Mode = "2d" | "3d";

const TAG = "house-card";
const SPACE_BOX = { wide: 0.8935, tall: 0.7497 };
const HEIGHT_SHIFT = 0.6;
const PLAN_STYLES: [string, string, string?][] = [["normal", "Normal"], ["outline", "Outline"]];
const SPACE_STYLES: [string, string, string?][] = [["solid", "Solid"], ["normal", "Transparent"], ["line-art", "Outline"], ["wireframe", "Wire", "frame"]];
const STYLE = `
:host { display: block; }
ha-card { position: relative; overflow: hidden; color: var(--primary-text-color); height: var(--house-card-height, calc(100dvh - var(--header-height, 56px) - var(--safe-area-inset-top, 0px) - var(--safe-area-inset-bottom, 0px))); min-height: 240px; --step: 34px; --name: 12px; }
ha-card.loading, ha-card.failed { height: auto; min-height: 0; padding: 16px; }
h2 { margin: 0 0 8px; font: 500 18px sans-serif; }
p, li { font: 14px/1.5 sans-serif; margin: 0; }
ul { margin: 0; padding-left: 20px; }
.failed h2 { color: var(--error-color, #db4437); }
.failed li { overflow-wrap: anywhere; }
.tools { position: absolute; inset: 8px; pointer-events: none; user-select: none; -webkit-user-select: none; display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; }
.tools button { pointer-events: auto; cursor: pointer; touch-action: manipulation; color: inherit; font: 500 var(--name) sans-serif; }
.tools button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.segments { display: flex; flex-wrap: wrap; gap: 8px; }
.segment { display: flex; padding: 3px; gap: 2px; border: 1px solid var(--divider-color, #ccc); border-radius: 10px; background: var(--card-background-color, #fff); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3); }
.segment button { min-height: calc(var(--step) - 8px); padding: 0 12px; border: 0; border-radius: 7px; background: none; opacity: 0.75; }
.segment button[aria-pressed="true"] { background: color-mix(in srgb, var(--primary-text-color) 14%, transparent); font-weight: 700; opacity: 1; }
.segment button:disabled { opacity: 0.35; cursor: default; }
.segment small { font: inherit; }
@container card (max-width: 449px) { .segment small { display: none; } .segment button { padding: 0 9px; } }
.side { display: flex; flex-direction: column; align-items: flex-end; gap: 14px; --halo: 0 0 3px var(--card-background-color, #fff), 0 0 3px var(--card-background-color, #fff), 0 0 5px var(--card-background-color, #fff); }
.floors { display: flex; flex-direction: column-reverse; }
.floors button { min-height: 30px; padding: 0 4px; border: 0; background: none; text-align: right; font: 500 14px sans-serif; opacity: 0.8; text-shadow: 0 0 3px var(--card-background-color, #fff), 0 0 3px var(--card-background-color, #fff); }
.floors button[aria-current="true"] { opacity: 1; font-weight: 700; color: var(--primary-color, #03a9f4); }
.steps { display: flex; flex-direction: column; gap: 4px; }
.turns { display: flex; gap: 4px; }
.turns button { width: var(--step); height: var(--step); display: grid; place-items: center; padding: 0; border: 0; background: none; --mdc-icon-size: 20px; filter: drop-shadow(0 0 2px var(--card-background-color, #fff)) drop-shadow(0 0 2px var(--card-background-color, #fff)); }
.steps button { width: var(--step); height: var(--step); display: grid; place-items: center; padding: 0; border: 1px solid var(--divider-color, #ccc); border-radius: 8px; background: var(--card-background-color, #fff); --mdc-icon-size: 20px; }
@container card (max-width: 600px) {
  ha-card { --step: 38px; --name: 13px; }
  .tools { flex-direction: column; align-items: stretch; }
  .segments { align-self: flex-start; }
  .side { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "doors turns" "floors steps"; align-items: center; gap: 10px 8px; }
  .side .floors { grid-area: floors; flex-direction: row; gap: 14px; }
  .side .orbit-switch { grid-area: doors; justify-self: start; }
  .side .turns { grid-area: turns; justify-self: end; }
  .side .steps { grid-area: steps; flex-direction: row; }
}
@container card (max-width: 380px) {
  .segments { gap: 4px; flex-wrap: nowrap; }
  .segment button { padding: 0 6px; }
}
@container card (min-width: 601px) and (max-height: 460px) {
  .side { flex-direction: row; align-items: center; gap: 12px; }
  .side .floors { flex-direction: row; gap: 12px; }
  .side .steps { flex-direction: row; }
}
.notice { position: absolute; inset: 8px auto auto 8px; max-width: 70%; padding: 6px 10px; border-radius: 8px; background: var(--warning-color, #b26a00); color: #fff; font-size: 12px; line-height: 1.3; pointer-events: none; }
.notice:empty { display: none; }
.notice p { margin: 0; }
.stage { position: absolute; inset: 0; container: card / size; --plan-paper: var(--card-background-color, #fff); --plan-ink: var(--primary-text-color, #28343e); }
.holder { position: absolute; inset: 0; }
${PLAN_STYLE}
${SPACE_STYLE}
${TOOLS_STYLE}
${DEVICES_STYLE}`;

const make = <K extends keyof HTMLElementTagNameMap>(name: K, properties: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(name), properties);

const icon = (name: string, label: string) => {
  const button = make("button", { type: "button", title: label, ariaLabel: label });
  button.append(Object.assign(document.createElement("ha-icon"), { icon: `mdi:${name}` }));
  return button;
};

class HouseCard extends HTMLElement {
  private config?: CardConfig;
  private state: State = { kind: "loading" };
  private attempt = 0;
  private card = document.createElement("ha-card");
  private view?: PlanView | SpaceView;
  private flatOnly = false;
  private layer?: DeviceLayer;
  private refresh = () => {};
  private known?: Hass;

  constructor() {
    super();
    this.attachShadow({ mode: "open" }).append(make("style", { textContent: STYLE }), this.card);
  }

  setConfig(raw: unknown) {
    this.config = cardConfig(raw);
    void this.read(this.config);
  }

  set hass(hass: Hass | undefined) {
    const changed = hass?.states !== this.known?.states;
    this.known = hass;
    if (!changed) return;
    this.layer?.update();
    if (this.view instanceof SpaceView) this.view.setStates(hass?.states ?? {}, hass?.config ?? {});
    else this.view?.setStates(hass?.states ?? {});
  }

  get hass() {
    return this.known;
  }

  getCardSize() {
    return 12;
  }

  probe() {
    const { view, state } = this;
    if (!view) return { state: state.kind };
    const badges = this.layer?.probe() ?? [];
    const stops = this.layer?.stopNames() ?? [];
    if (view instanceof SpaceView) {
      const camera = [view.camera.turn, view.camera.tilt, view.camera.zoom, ...view.camera.target].map((value) => Math.round(value * 10) / 10);
      return { state: state.kind, view: "3d", floor: view.floor, style: view.style, ready: view.ready, camera, slider: view.knobText, lower: view.lower, lighting: view.bright, doors: [...view.doors], room: view.room ?? null, badges, stops };
    }
    return {
      state: state.kind,
      view: "2d",
      floor: view.floor,
      style: view.style,
      room: view.room ?? null,
      doors: [...view.doors],
      zoom: Math.round(view.zoom * 100) / 100,
      names: [...this.card.querySelectorAll(".name")].map((name) => name.textContent),
      badges,
      stops,
    };
  }

  redraw() {
    this.view?.redraw();
  }

  picture() {
    this.view?.redraw();
    return this.card.querySelector("canvas")?.toDataURL("image/png") ?? "";
  }

  locate(x: number, y: number): [number, number] {
    const { view } = this;
    if (!(view instanceof PlanView)) return [0, 0];
    const box = view.el.getBoundingClientRect();
    const [left, top] = view.project([x, y]);
    return [box.left + left, box.top + top];
  }

  pose(pose: Partial<Pose> & { time?: string | null; lighting?: boolean; lower?: boolean }) {
    const { view } = this;
    if (!(view instanceof SpaceView)) return;
    const { time, lighting, lower, ...camera } = pose;
    if (time !== undefined) view.travel(time === null ? undefined : new Date(time));
    if (lighting !== undefined) view.lightUp(lighting);
    if (lower !== undefined) view.lowerWalls(lower);
    view.pose(camera);
  }

  private async read(config: CardConfig) {
    const attempt = ++this.attempt;
    this.show({ kind: "loading" });
    const state = await load(config).then(
      (loaded): State => ({ kind: "ready", loaded }),
      (error): State => ({ kind: "failed", problems: error instanceof Unreadable ? error.problems : [String(error)] }),
    );
    if (attempt === this.attempt) this.show(state);
  }

  private show(state: State) {
    this.state = state;
    this.view?.disconnect();
    this.view = undefined;
    this.card.className = state.kind;
    this.card.toggleAttribute("role", false);
    if (state.kind === "loading") this.card.replaceChildren(make("p", { textContent: "Loading the house" }));
    else if (state.kind === "failed") {
      const list = make("ul");
      list.append(...state.problems.map((problem) => make("li", { textContent: problem })));
      this.card.setAttribute("role", "alert");
      this.card.replaceChildren(make("h2", { textContent: "The house cannot be shown" }), list);
    } else this.mount(state.loaded);
  }

  private mount(loaded: Loaded) {
    const stage = make("div", { className: "stage" });
    const tools = make("div", { className: "tools" });
    const holder = make("div", { className: "holder" });
    const switched = new Map<string, boolean>();
    const evening = () => (this.view instanceof SpaceView ? this.view.evening : isEvening(new Date(), this.known?.config ?? {}));
    const switches = {
      lit: (name: string) => switched.get(name) ?? evening(),
      toggle: (name: string) => {
        switched.set(name, !switches.lit(name));
        if (this.view instanceof SpaceView) this.view.setSwitched(switched);
        this.layer?.update();
      },
    };
    const switchOf = (piece: string, floor: string) => {
      const storey = loaded.house.floors.find(({ id }) => id === floor);
      const lamp = storey?.furniture?.find(({ id }) => id === piece)?.lamp;
      const found = loaded.house.floors.flatMap(({ id, lamps = [] }) => lamps.map((one) => ({ ...one, floor: id }))).find(({ id }) => id === lamp);
      return found && loaded.devices?.floors?.[found.floor]?.lamps?.[found.id]?.entity === undefined ? (found.switch ?? found.id) : undefined;
    };
    const resolve = (pick: { kind: string; ref: { id: string } }, floor: string) => {
      const bound = loaded.devices?.floors?.[floor];
      if (pick.kind === "furniture") {
        const device = bound?.furniture?.[pick.ref.id];
        if (device) return controlOf(this, () => this.known, device, device.entity);
        const name = switchOf(pick.ref.id, floor);
        return name === undefined ? undefined : { run: () => switches.toggle(name) };
      }
      if (pick.kind === "opening") {
        const device = bound?.openings?.[pick.ref.id];
        return device && controlOf(this, () => this.known, device, device.shutterEntity, device.shutterEntity ? { action: "more-info" } : undefined);
      }
      return undefined;
    };
    const layer = new DeviceLayer(loaded.house, loaded.devices, () => this.known, resolve, loaded.house.wallHeight, switches);
    this.layer = layer;
    const notice = make("div", { className: "notice" });
    notice.setAttribute("role", "status");
    stage.append(holder, layer.el, tools, notice);
    const pressed = (button: HTMLButtonElement, on: boolean) => button.setAttribute("aria-pressed", String(on));
    const states = () => this.known?.states ?? {};
    const place = () => this.known?.config ?? {};

    const open = (mode: Mode, floor: string | undefined) => {
      this.view?.disconnect();
      const refresh = () => this.refresh();
      let view: PlanView | SpaceView;
      let reason: string | undefined;
      if (mode === "3d") {
        try {
          view = new SpaceView(loaded, floor, refresh);
        } catch (error) {
          console.warn(`House card: 3D is switched off, 2D is shown. ${error instanceof Error ? (error.stack ?? error.message) : error}`);
          this.flatOnly = true;
          if (error instanceof Roofless) reason = error.message;
          view = new PlanView(loaded, floor, refresh);
        }
      } else view = new PlanView(loaded, floor, refresh);
      this.view = view;
      if (view instanceof SpaceView) {
        view.setSwitched(switched);
        view.setStates(states(), place());
      } else view.setStates(states());
      holder.replaceChildren(view.el);
      view.resolve = resolve;
      notice.replaceChildren(...(reason === undefined ? [] : [make("p", { textContent: reason })]));
      if (view instanceof SpaceView) {
        view.onNotice = (lines) => notice.replaceChildren(...lines.map((line) => make("p", { textContent: line })));
        view.onFail = (reason) => {
          console.warn(`House card: 3D is switched off, 2D is shown. ${reason instanceof Error ? (reason.stack ?? reason.message) : reason}`);
          this.flatOnly = true;
          const storeys = loaded.house.floors.filter(({ whole }) => !whole);
          open("2d", loaded.house.floors.find(({ id }) => id === view.floor)?.whole ? storeys.at(-1)?.id : view.floor);
        };
      }
      const bases = new Map(loaded.house.floors.map(({ id, base }) => [id, base ?? 0]));
      const span = (loaded.house.width + loaded.house.height) * SPACE_BOX.wide;
      let dusk = evening();
      view.onDraw = () => {
        if (dusk !== evening()) {
          dusk = evening();
          layer.update();
        }
        layer.resize(view instanceof PlanView ? view.unit : Math.min(stage.clientWidth / span, stage.clientHeight / (span * SPACE_BOX.tall)));
        if (view instanceof SpaceView) layer.place({ mode: "3d", project: (at) => view.spot(at), seen: (floor, facing) => view.seen(floor, facing) });
        else {
          layer.place({
            mode: "2d",
            seen: (floor) => floor === view.floor,
            project: ([x, y]) => view.project([x, y]),
            lift: ([, , z], floor) => (z - (bases.get(floor) ?? 0)) * HEIGHT_SHIFT * view.scale,
          });
        }
      };

      const views = make("div", { className: "segment", role: "group", ariaLabel: "View" });
      const modes = (["2d", "3d"] as const).map((name) => {
        const button = make("button", { type: "button", textContent: name.toUpperCase(), disabled: name === "3d" && this.flatOnly });
        pressed(button, (view instanceof SpaceView) === (name === "3d"));
        button.addEventListener("click", () => {
          if ((view instanceof SpaceView) === (name === "3d")) return;
          const storeys = loaded.house.floors.filter(({ whole }) => !whole);
          const whole = loaded.house.floors.find(({ id }) => id === view.floor)?.whole;
          open(name, whole ? storeys.at(-1)?.id : view.floor);
        });
        return button;
      });
      views.append(...modes);
      const looks = make("div", { className: "segment", role: "group", ariaLabel: "Appearance" });
      const lookButtons = (view instanceof SpaceView ? SPACE_STYLES : PLAN_STYLES).map(([style, name, rest = ""]) => {
        const button = make("button", { type: "button", ariaLabel: name + rest });
        button.append(name, make("small", { textContent: rest }));
        button.addEventListener("click", () => (view as { setStyle(style: string): void }).setStyle(style));
        return [style, button] as const;
      });
      looks.append(...lookButtons.map(([, button]) => button));
      const segments = make("div", { className: "segments" });
      segments.append(views, looks);

      const floors = make("div", { className: "floors", role: "group", ariaLabel: "Select floor" });
      const shown = view instanceof SpaceView ? [] : loaded.house.floors.filter(({ whole }) => !whole);
      const floorButtons = shown.map((floor) => {
        const button = make("button", { type: "button", textContent: floor.short ?? floor.name });
        button.addEventListener("click", () => view.setFloor(floor.id));
        return [floor.id, button] as const;
      });
      floors.append(...floorButtons.map(([, button]) => button));
      const steps = make("div", { className: "steps" });
      const [closer, further, home] = [icon("plus", "Zoom in"), icon("minus", "Zoom out"), icon("home-outline", "Reset view")];
      closer.addEventListener("click", () => view.zoomBy(1));
      further.addEventListener("click", () => view.zoomBy(-1));
      home.addEventListener("click", () => view.reset());
      steps.append(closer, further, home);
      const doors = make("button", { type: "button", className: "orbit-switch", role: "switch", textContent: "Open doors" });
      doors.append(make("i"));
      doors.addEventListener("click", () => view instanceof PlanView && view.openDoors(view.doors.size ? [] : view.allDoors));
      const turns = make("div", { className: "turns" });
      const [left, right] = [icon("restore", "Rotate left"), icon("reload", "Rotate right")];
      left.addEventListener("click", () => view instanceof PlanView && view.rotate(-1));
      right.addEventListener("click", () => view instanceof PlanView && view.rotate(1));
      turns.append(left, right);
      const side = make("div", { className: "side" });
      side.append(floors, doors, turns, steps);
      tools.replaceChildren(segments, view instanceof SpaceView ? view.tools : side);

      this.refresh = () => {
        doors.setAttribute("aria-checked", String(view.doors.size !== 0));
        for (const [style, button] of lookButtons) pressed(button, style === view.style);
        for (const [id, button] of floorButtons) button.setAttribute("aria-current", String(id === view.floor));
      };
      this.refresh();
    };
    open(this.config?.view ?? "3d", this.config?.floor ?? loaded.house.floor);
    this.card.replaceChildren(stage);
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, HouseCard);

const cards = ((window as unknown as { customCards?: object[] }).customCards ??= []);
cards.push({ type: TAG, name: "House Card", description: "A house in 3D and 2D, with its devices on it" });
