import { type CardConfig, cardConfig } from "./config.ts";
import { type Loaded, Unreadable, load } from "./load.ts";

type State = { kind: "loading" } | { kind: "ready"; loaded: Loaded } | { kind: "failed"; problems: string[] };

const TAG = "house-card";
const STYLE = `
:host { display: block; }
ha-card { padding: 16px; color: var(--primary-text-color); }
h2 { margin: 0 0 8px; font: 500 18px sans-serif; }
p, li { font: 14px/1.5 sans-serif; margin: 0; }
ul { margin: 0; padding-left: 20px; }
.failed h2 { color: var(--error-color, #db4437); }
.failed li { overflow-wrap: anywhere; }`;

const make = <K extends keyof HTMLElementTagNameMap>(name: K, text?: string) => Object.assign(document.createElement(name), text === undefined ? {} : { textContent: text });

const count = (amount: number, one: string, many = `${one}s`) => `${amount} ${amount === 1 ? one : many}`;

class HouseCard extends HTMLElement {
  private config?: CardConfig;
  private state: State = { kind: "loading" };
  private attempt = 0;
  private card = document.createElement("ha-card");
  hass?: unknown;

  constructor() {
    super();
    this.attachShadow({ mode: "open" }).append(make("style", STYLE), this.card);
  }

  setConfig(raw: unknown) {
    this.config = cardConfig(raw);
    void this.read(this.config);
  }

  getCardSize() {
    return 8;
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
    this.card.className = state.kind;
    this.card.replaceChildren(...this.content());
  }

  private content(): HTMLElement[] {
    const { state } = this;
    if (state.kind === "loading") return [make("p", "Loading the house")];
    if (state.kind === "failed") {
      const list = make("ul");
      list.append(...state.problems.map((problem) => make("li", problem)));
      this.card.setAttribute("role", "alert");
      return [make("h2", "The house cannot be shown"), list];
    }
    this.card.removeAttribute("role");
    const { house, models, devices } = state.loaded;
    const floors = make("ul");
    floors.append(...house.floors.map((floor) => make("li", `${floor.name}: ${count(floor.walls?.length ?? 0, "wall")}, ${count(floor.areas?.length ?? 0, "room")}, ${count(floor.furniture?.length ?? 0, "piece")} of furniture`)));
    const wanted = this.config?.floor ?? house.floor;
    const start = house.floors.find(({ id }) => id === wanted) ?? house.floors[0];
    const badges = Object.values(devices?.floors ?? {}).reduce((sum, floor) => sum + (floor.badges?.length ?? 0), 0);
    return [
      make("h2", house.name ?? "House"),
      floors,
      make("p", `${count(Object.keys(models).length, "model")}, ${count(badges, "badge")}. Opens on ${start?.name}.`),
    ];
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, HouseCard);

const cards = ((window as unknown as { customCards?: object[] }).customCards ??= []);
cards.push({ type: TAG, name: "House Card", description: "A house in 3D and 2D, with its devices on it" });
