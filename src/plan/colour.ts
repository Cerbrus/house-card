export type Rgb = [number, number, number];

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const FUNCTION = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i;

export function rgb(css: string, fallback: Rgb = [158, 158, 158]): Rgb {
  const text = css.trim();
  const hex = HEX.exec(text)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
    return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16)) as Rgb;
  }
  const parts = FUNCTION.exec(text);
  return parts ? (parts.slice(1, 4).map(Number) as Rgb) : fallback;
}

export const mix = (colour: Rgb, under: Rgb, share: number): Rgb => colour.map((value, at) => value * share + under[at]! * (1 - share)) as Rgb;

export const css = ([red, green, blue]: Rgb, alpha = 1) => `rgba(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)}, ${alpha})`;
