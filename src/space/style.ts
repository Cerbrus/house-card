import { CUBE_STYLE } from "../render/cube.ts";

export const TOOLS_STYLE = `
.orbit-busy { position: absolute; z-index: 1; left: 50%; top: 50%; width: 44px; height: 44px; margin: -22px; box-sizing: border-box; display: none; pointer-events: none; border-radius: 50%; border: 4px solid color-mix(in srgb, var(--orbit-ink, #28343e) 25%, transparent); border-top-color: var(--primary-color, #03a9f4); filter: drop-shadow(0 0 3px var(--orbit-paper, #fff)); animation: orbit-busy 0.9s linear infinite; transition: opacity 0.2s, visibility 0s; }
.orbit-busy { display: block; }
.orbit-busy[done] { opacity: 0; visibility: hidden; animation-play-state: paused; transition: opacity 0.2s, visibility 0s 0.2s; }
@keyframes orbit-busy { to { rotate: 1turn; } }
@media (prefers-reduced-motion: reduce) { .orbit-busy { animation: none; } }
.orbit-tools { position: absolute; z-index: 2; inset: 8px; display: none; pointer-events: none; flex-direction: column; justify-content: flex-end; align-items: flex-end; gap: 14px; color: var(--primary-text-color); --halo: 0 0 3px var(--card-background-color, #fff), 0 0 3px var(--card-background-color, #fff), 0 0 5px var(--card-background-color, #fff); }
.orbit-tools { display: flex; }
.orbit-tools button { pointer-events: auto; cursor: pointer; touch-action: manipulation; color: inherit; }
.orbit-steps { display: flex; flex-direction: column; gap: 4px; }
.orbit-icon { width: var(--step); height: var(--step); display: grid; place-items: center; padding: 0; border: 1px solid var(--divider-color, #ccc); border-radius: 8px; background: var(--card-background-color, #fff); --mdc-icon-size: 20px; }
.orbit-icon.bare { position: absolute; bottom: 0; right: calc(var(--step) + 4px); border: 0; background: none; filter: drop-shadow(0 0 2px var(--card-background-color, #fff)) drop-shadow(0 0 2px var(--card-background-color, #fff)); }
.orbit-icon.bare.left { right: calc(2 * var(--step) + 8px); }
.orbit-icon.bare { bottom: calc(2 * var(--step) + 8px); right: calc(var(--step) / 2 + 35px); }
.orbit-icon.bare.left { right: calc(var(--step) / 2 + 109px); }
.orbit-tools button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.orbit-switch { height: 20px; display: flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; font: 500 var(--name) sans-serif; text-shadow: var(--halo); }
.orbit-switch i { position: relative; width: 34px; height: 20px; border-radius: 10px; background: var(--disabled-text-color, #777); transition: background 0.15s; }
.orbit-switch i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: translate 0.15s; }
.orbit-switch[aria-checked="true"] i { background: color-mix(in srgb, var(--primary-color, #03a9f4) 80%, #000); }
.orbit-switch[aria-checked="true"] i::after { translate: 14px; }
.orbit-switch:disabled { opacity: 0.4; cursor: default; }
.orbit-tools:not([solid]) .orbit-walls, .orbit-tools:not([shaded]) :is(.orbit-light, .orbit-time), .orbit-tools:not([bright]) .orbit-time { display: none; }
.orbit-time { position: absolute; left: 0; bottom: 58px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; font: 500 var(--name) sans-serif; }
.orbit-time :is(.chip, .panel) { border: 1px solid var(--divider-color, #ccc); border-radius: 8px; background: var(--card-background-color, #fff); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3); }
.orbit-time .chip { height: var(--step); display: flex; align-items: center; gap: 6px; padding: 0 12px 0 8px; font: inherit; --mdc-icon-size: 20px; }
.orbit-time .chip[aria-expanded="true"] { border-color: var(--primary-color, #03a9f4); }
.orbit-time .panel { width: 250px; box-sizing: border-box; padding: 10px 12px; display: grid; gap: 8px; pointer-events: auto; cursor: default; }
.orbit-time .panel[hidden] { display: none; }
.orbit-time label { display: grid; grid-template-columns: 1fr auto; gap: 2px; }
.orbit-time output { font-weight: 700; }
.orbit-time input { grid-column: 1 / -1; width: 100%; height: 24px; margin: 0; accent-color: var(--primary-color, #03a9f4); cursor: pointer; }
.orbit-time .now { justify-self: end; min-height: 28px; padding: 0 4px; border: 0; background: none; font: inherit; color: var(--primary-color, #03a9f4); }
.orbit-time .now:disabled { opacity: 0.4; cursor: default; }
.orbit-slice { position: relative; flex: 0 1 364px; min-height: 0; width: var(--step); pointer-events: auto; cursor: ns-resize; touch-action: none; }
.orbit-slice .scale { position: absolute; inset: 12px 0; }
.orbit-slice :is(.rail, .kept) { position: absolute; left: calc(50% - 3px); bottom: 0; width: 6px; border-radius: 3px; }
.orbit-slice .rail { top: 0; box-sizing: border-box; background: var(--card-background-color, #fff); border: 1px solid var(--divider-color, #ccc); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); }
.orbit-slice .kept { top: var(--cut); background: var(--primary-color, #03a9f4); }
.orbit-slice .knob { position: absolute; top: var(--cut); left: 50%; width: 22px; height: 22px; margin: -11px; box-sizing: border-box; border-radius: 50%; background: var(--primary-color, #03a9f4); border: 3px solid var(--card-background-color, #fff); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5); }
.orbit-slice .mark { position: absolute; right: calc(50% - 9px); height: 26px; padding: 0 0 0 12px; border: 0; background: none; transform: translateY(-50%); display: flex; align-items: center; gap: 6px; font: 500 var(--name) sans-serif; white-space: nowrap; text-shadow: var(--halo); opacity: 0.8; }
.orbit-slice .mark::after { content: ""; width: 18px; height: 2px; border-radius: 1px; background: var(--primary-text-color); }
.orbit-slice .mark:is(:hover, :focus-visible, [aria-current="true"]) { opacity: 1; color: var(--primary-color, #03a9f4); }
.orbit-slice .mark[aria-current="true"] { font-weight: 700; }
@container card (max-width: 600px) {
  .stage .tools > .orbit-tools { inset: 56px 0 0; padding-bottom: calc(2 * var(--step) + 172px); box-sizing: border-box; }
  .orbit-tools .orbit-time { bottom: 0; }
  .orbit-time .panel { width: 210px; }
  .orbit-tools .orbit-steps { position: absolute; right: 0; bottom: 0; flex-direction: row; }
  .orbit-tools .orbit-switch { position: absolute; bottom: calc(var(--step) + 12px); }
  .orbit-tools .orbit-walls { left: 0; }
  .orbit-tools .orbit-light { left: 50%; translate: -50%; }
  .orbit-tools .orbit-doors { right: 0; }
  .tools .orbit-tools .view-cube { inset: auto 14px calc(var(--step) + 46px) auto; }
  .orbit-tools .orbit-icon.bare { bottom: calc(var(--step) + 130px); right: -5px; }
  .orbit-tools .orbit-icon.bare.left { right: 87px; }
}
${CUBE_STYLE}
@container card (min-width: 601px) and (max-height: 460px) {
  .tools > .orbit-tools { padding-bottom: calc(var(--step) + 14px); box-sizing: border-box; }
  .orbit-tools .orbit-steps { position: absolute; right: 0; bottom: 0; flex-direction: row; }
  .orbit-tools .orbit-switch { position: absolute; left: 0; flex-direction: row-reverse; }
  .orbit-tools .orbit-doors { bottom: calc(2 * var(--step) + 22px); }
  .orbit-tools .orbit-light { bottom: calc(2 * var(--step) + 50px); }
  .orbit-tools .orbit-walls { bottom: calc(2 * var(--step) + 78px); }
  .tools .orbit-tools .view-cube { inset: auto calc(var(--step) + 76px) calc(var(--step) + 14px) auto; }
  .orbit-tools .orbit-icon.bare { bottom: calc(3 * var(--step) + 22px); right: calc(var(--step) / 2 + 85px); }
  .orbit-tools .orbit-icon.bare.left { right: calc(var(--step) / 2 + 159px); }
}
.tools > .orbit-tools { inset: 0; }
.orbit-time { bottom: 44px; }`;
