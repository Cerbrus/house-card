import { type Rgb, css } from "./colour.ts";
import type { Point } from "./geometry.ts";
import type { Plan, Theme } from "./scene.ts";

export type PlanStyle = "normal" | "outline";

const SHUTTER: Rgb = [79, 195, 247];
const PIECE_LINE = 2;
const LEAF_LINE = 2.5;
const SLIDER_LINE = 4;
const PANE_LINE = 1.5;
const ARROW_LINE = 2;

function trace(ctx: CanvasRenderingContext2D, points: Point[], closed: boolean) {
  ctx.beginPath();
  points.forEach(([x, y], at) => (at ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (closed) ctx.closePath();
}

export function drawPlan(ctx: CanvasRenderingContext2D, plan: Plan, style: PlanStyle, { paper, ink }: Theme) {
  const outline = style === "outline";
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  for (const room of plan.rooms) {
    trace(ctx, room.points, true);
    if (outline) {
      ctx.strokeStyle = css(ink, 0.25);
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.fillStyle = css(room.fill);
      ctx.fill();
    }
  }
  ctx.lineWidth = PIECE_LINE;
  for (const shape of plan.shapes) {
    ctx.globalAlpha = shape.alpha;
    trace(ctx, shape.points, shape.closed);
    if (shape.fill) {
      ctx.fillStyle = css(outline ? paper : shape.fill);
      ctx.fill();
    }
    ctx.strokeStyle = css(outline ? ink : shape.stroke);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = ARROW_LINE;
  ctx.strokeStyle = css(ink);
  ctx.fillStyle = css(ink);
  for (const arrow of plan.arrows) {
    trace(ctx, arrow.line, false);
    ctx.stroke();
    trace(ctx, arrow.head, true);
    ctx.fill();
  }
  ctx.beginPath();
  for (const ring of plan.walls) {
    ring.forEach(([x, y], at) => (at ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
  ctx.fillStyle = css(ink);
  ctx.fill();
  ctx.strokeStyle = css(ink);
  ctx.lineWidth = PANE_LINE;
  for (const pane of plan.panes) {
    trace(ctx, pane, false);
    ctx.stroke();
  }
  ctx.lineWidth = SLIDER_LINE;
  for (const leaf of plan.sliders) {
    trace(ctx, leaf, false);
    ctx.stroke();
  }
  ctx.lineWidth = LEAF_LINE;
  for (const leaf of plan.leaves) {
    trace(ctx, leaf, false);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = css(ink, 0.45);
  for (const arc of plan.arcs) {
    trace(ctx, arc, false);
    ctx.stroke();
  }
  for (const shutter of plan.shutters) {
    ctx.strokeStyle = css(outline ? ink : SHUTTER);
    ctx.lineWidth = 4;
    trace(ctx, shutter.line, false);
    ctx.stroke();
    ctx.strokeStyle = css(outline ? paper : [255, 255, 255]);
    ctx.lineWidth = 1.5;
    for (const slat of shutter.slats) {
      trace(ctx, slat, false);
      ctx.stroke();
    }
  }
}
