/** CSS Color 4 parsing to sRGB, alpha compositing and the WCAG 2.x contrast ratio. Only literal values are measured. */
import { NAMED_COLORS } from './named-colors.js';

export interface Rgb {
  r: number;
  g: number;
  b: number;
  /** Alpha below 1; left out for opaque colours. */
  a?: number;
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/;
const clamp = (v: number, max = 1): number => Math.min(max, Math.max(0, v));

/** A number, or a percentage scaled so that 100% equals `full`. "none" is zero. */
function num(raw: string, full: number): number {
  if (raw === 'none') return 0;
  const m = NUMBER.exec(raw);
  if (!m) return NaN;
  const rest = raw.slice(m[0].length);
  return rest === '' ? Number(m[0]) : rest === '%' ? (Number(m[0]) / 100) * full : NaN;
}

function hue(raw: string): number {
  const m = /^(.*?)(deg|grad|rad|turn)?$/.exec(raw);
  const unit = { deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 }[m?.[2] ?? 'deg'] as number;
  return (((num(m?.[1] ?? '', 360) * unit) % 360) + 360) % 360;
}

function hslToRgb(h: number, s: number, l: number): number[] {
  const f = (n: number): number => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

const gamma = (c: number): number => (Math.abs(c) <= 0.0031308 ? 12.92 * c : Math.sign(c) * (1.055 * Math.abs(c) ** (1 / 2.4) - 0.055));
const matrix = (m: number[][], v: number[]): number[] => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
const XYZ_TO_LINEAR = [[3.2409699419, -1.5373831776, -0.4986107603], [-0.9692436363, 1.8759675015, 0.0415550574], [0.0556300797, -0.2039769589, 1.0569715142]];
const D50_TO_D65 = [[0.9554734527, -0.0230985368, 0.0632593087], [-0.0283697, 1.0099954581, 0.021041399], [0.0123140016, -0.0205076964, 1.3303659366]];

function oklabToSrgb(L: number, a: number, b: number): number[] {
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  return matrix([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]], [l, m, s]).map(gamma);
}

/** CIE Lab with the D50 white point, as CSS defines it. */
function labToSrgb(L: number, a: number, b: number): number[] {
  const e = 216 / 24389;
  const k = 24389 / 27;
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  const x = fx ** 3 > e ? fx ** 3 : (116 * fx - 16) / k;
  const y = L > k * e ? fy ** 3 : L / k;
  const z = fz ** 3 > e ? fz ** 3 : (116 * fz - 16) / k;
  return matrix(XYZ_TO_LINEAR, matrix(D50_TO_D65, [x * 0.9642956764, y, z * 0.8251046025])).map(gamma);
}

/** 0-1 sRGB channels of a colour function, or null when the function or a value is not understood. */
function channels(fn: string, v: string[]): number[] | null {
  const polar = (c: number, h: number): [number, number] => [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  switch (fn) {
    case 'rgb': case 'rgba': return v.map((x) => num(x, 255) / 255);
    case 'hsl': case 'hsla': return hslToRgb(hue(v[0]), clamp(num(v[1], 100) / 100), clamp(num(v[2], 100) / 100));
    case 'hwb': {
      const w = clamp(num(v[1], 100) / 100);
      const k = clamp(num(v[2], 100) / 100);
      if (w + k >= 1) return [w / (w + k), w / (w + k), w / (w + k)];
      return hslToRgb(hue(v[0]), 1, 0.5).map((c) => c * (1 - w - k) + w);
    }
    case 'lab': return labToSrgb(num(v[0], 100), num(v[1], 125), num(v[2], 125));
    case 'lch': return labToSrgb(num(v[0], 100), ...polar(num(v[1], 150), hue(v[2])));
    case 'oklab': return oklabToSrgb(num(v[0], 1), num(v[1], 0.4), num(v[2], 0.4));
    case 'oklch': return oklabToSrgb(num(v[0], 1), ...polar(num(v[1], 0.4), hue(v[2])));
    default: return null;
  }
}

/**
 * A literal CSS colour as 0-255 sRGB, or null (keywords such as inherit, var(), color-mix(), relative colours
 * and wide-gamut color() spaces). Out-of-gamut values are clipped.
 */
export function parseColor(input: string): Rgb | null {
  let v = input.trim().toLowerCase();
  if (v.length > 200) return null;
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (Object.hasOwn(NAMED_COLORS, v)) v = `#${NAMED_COLORS[v]}`;
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(v);
  let rgb: number[] | null;
  let alpha = 1;
  if (hex) {
    let h = hex[1];
    if (h.length < 6) h = h.split('').map((c) => c + c).join('');
    rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    if (h.length === 8) alpha = parseInt(h.slice(6), 16) / 255;
  } else {
    const call = /^([a-z]+)\(([^()]*)\)$/.exec(v);
    if (!call) return null;
    const parts = call[2].split(/[\s,/]+/).filter(Boolean);
    let fn = call[1];
    if (fn === 'color') {
      const space = parts.shift();
      if (space !== 'srgb' && space !== 'srgb-linear') return null;
      fn = space;
    }
    if (parts.length !== 3 && parts.length !== 4) return null;
    if (parts.length === 4) alpha = clamp(num(parts[3], 1));
    const three = parts.slice(0, 3);
    rgb = fn === 'srgb' ? three.map((x) => num(x, 1)) : fn === 'srgb-linear' ? three.map((x) => gamma(num(x, 1))) : channels(fn, three);
  }
  if (!rgb || [...rgb, alpha].some((c) => !Number.isFinite(c))) return null;
  const [r, g, b] = rgb.map((c) => Math.round(clamp(c) * 255));
  return alpha < 1 ? { r, g, b, a: alpha } : { r, g, b };
}

/** A see-through colour painted over an opaque one. */
export function composite(top: Rgb, under: Rgb): Rgb {
  const a = top.a ?? 1;
  const mix = (x: number, y: number): number => Math.round(x * a + y * (1 - a));
  return { r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b) };
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(c: Rgb): number {
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
