import * as opentype from 'opentype.js';

/* ============================================================ */
/* Types                                                       */
/* ============================================================ */

export type PathCmd =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'Z' };

export interface GlyphRecord {
  key: string;
  name: string;
  unicodes: number[];
  advanceWidth: number;
  commands: PathCmd[];
  derived?: boolean;
}

export interface FontMeta {
  familyName: string;
  styleName: string;
  fullName: string;
  postScriptName: string;
  designer: string;
  manufacturer: string;
  version: string;
  license: string;
  description: string;
}

export interface FontProject {
  meta: FontMeta;
  unitsPerEm: number;
  ascender: number;
  descender: number;
  glyphs: GlyphRecord[];
}

export interface Bounds { x1: number; y1: number; x2: number; y2: number }

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const cloneCommands = (cmds: PathCmd[]): PathCmd[] =>
  cmds.map((c) => ({ ...c }));

export const hex = (n: number) =>
  'U+' + n.toString(16).toUpperCase().padStart(4, '0');

export const charOf = (g: GlyphRecord): string => {
  if (!g.unicodes.length) return '';
  try { return String.fromCodePoint(g.unicodes[0]); } catch { return ''; }
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

/* ============================================================ */
/* Bounds + transforms                                          */
/* ============================================================ */

export function getBounds(cmds: PathCmd[]): Bounds | null {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const eat = (x: number, y: number) => {
    if (x < x1) x1 = x; if (y < y1) y1 = y;
    if (x > x2) x2 = x; if (y > y2) y2 = y;
  };
  for (const c of cmds) {
    if (c.type === 'M' || c.type === 'L') eat(c.x, c.y);
    else if (c.type === 'Q') { eat(c.x1, c.y1); eat(c.x, c.y); }
    else if (c.type === 'C') { eat(c.x1, c.y1); eat(c.x2, c.y2); eat(c.x, c.y); }
  }
  if (x1 === Infinity) return null;
  return { x1, y1, x2, y2 };
}

export function translateCommands(cmds: PathCmd[], dx: number, dy: number): PathCmd[] {
  return cmds.map((c) => {
    if (c.type === 'M' || c.type === 'L') return { ...c, x: round2(c.x + dx), y: round2(c.y + dy) };
    if (c.type === 'Q') return { ...c, x1: round2(c.x1 + dx), y1: round2(c.y1 + dy), x: round2(c.x + dx), y: round2(c.y + dy) };
    if (c.type === 'C') return { ...c, x1: round2(c.x1 + dx), y1: round2(c.y1 + dy), x2: round2(c.x2 + dx), y2: round2(c.y2 + dy), x: round2(c.x + dx), y: round2(c.y + dy) };
    return { ...c };
  });
}

export function scaleCommands(cmds: PathCmd[], sx: number, sy: number, cx = 0, cy = 0): PathCmd[] {
  const f = (x: number, y: number) => ({ x: round2(cx + (x - cx) * sx), y: round2(cy + (y - cy) * sy) });
  return cmds.map((c) => {
    if (c.type === 'M' || c.type === 'L') { const p = f(c.x, c.y); return { ...c, ...p }; }
    if (c.type === 'Q') { const a = f(c.x1, c.y1); const b = f(c.x, c.y); return { ...c, x1: a.x, y1: a.y, x: b.x, y: b.y }; }
    if (c.type === 'C') { const a = f(c.x1, c.y1); const b = f(c.x2, c.y2); const d = f(c.x, c.y); return { ...c, x1: a.x, y1: a.y, x2: b.x, y2: b.y, x: d.x, y: d.y }; }
    return { ...c };
  });
}

export function flipHCommands(cmds: PathCmd[], axisX: number): PathCmd[] {
  return scaleCommands(cmds, -1, 1, axisX, 0);
}

export function expandCommands(cmds: PathCmd[], amount: number): PathCmd[] {
  const b = getBounds(cmds);
  if (!b) return cloneCommands(cmds);
  const cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2;
  const w = Math.max(1, b.x2 - b.x1), h = Math.max(1, b.y2 - b.y1);
  const fx = (x: number) => x + ((x - cx) / w) * amount * 2;
  const fy = (y: number) => y + ((y - cy) / h) * amount * 2;
  return cmds.map((c) => {
    if (c.type === 'M' || c.type === 'L') return { ...c, x: round2(fx(c.x)), y: round2(fy(c.y)) };
    if (c.type === 'Q') return { ...c, x1: round2(fx(c.x1)), y1: round2(fy(c.y1)), x: round2(fx(c.x)), y: round2(fy(c.y)) };
    if (c.type === 'C') return { ...c, x1: round2(fx(c.x1)), y1: round2(fy(c.y1)), x2: round2(fx(c.x2)), y2: round2(fy(c.y2)), x: round2(fx(c.x)), y: round2(fy(c.y)) };
    return { ...c };
  });
}

export function roundAllCommands(cmds: PathCmd[]): PathCmd[] {
  return cmds.map((c) => {
    if (c.type === 'M' || c.type === 'L') return { ...c, x: Math.round(c.x), y: Math.round(c.y) };
    if (c.type === 'Q') return { ...c, x1: Math.round(c.x1), y1: Math.round(c.y1), x: Math.round(c.x), y: Math.round(c.y) };
    if (c.type === 'C') return { ...c, x1: Math.round(c.x1), y1: Math.round(c.y1), x2: Math.round(c.x2), y2: Math.round(c.y2), x: Math.round(c.x), y: Math.round(c.y) };
    return { ...c };
  });
}

export function commandsToFontPathData(cmds: PathCmd[]): string {
  let d = '';
  for (const c of cmds) {
    if (c.type === 'M') d += `M${r(c.x)} ${r(c.y)}`;
    else if (c.type === 'L') d += `L${r(c.x)} ${r(c.y)}`;
    else if (c.type === 'Q') d += `Q${r(c.x1)} ${r(c.y1)} ${r(c.x)} ${r(c.y)}`;
    else if (c.type === 'C') d += `C${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} ${r(c.x)} ${r(c.y)}`;
    else d += 'Z';
  }
  return d;
}
const r = (n: number) => round2(n);

export function projectCommandsToPathData(
  cmds: PathCmd[], px: (x: number, y: number) => { X: number; Y: number }
): string {
  let d = '';
  for (const c of cmds) {
    if (c.type === 'M') { const p = px(c.x, c.y); d += `M${p.X.toFixed(1)} ${p.Y.toFixed(1)}`; }
    else if (c.type === 'L') { const p = px(c.x, c.y); d += `L${p.X.toFixed(1)} ${p.Y.toFixed(1)}`; }
    else if (c.type === 'Q') { const a = px(c.x1, c.y1); const b = px(c.x, c.y); d += `Q${a.X.toFixed(1)} ${a.Y.toFixed(1)} ${b.X.toFixed(1)} ${b.Y.toFixed(1)}`; }
    else if (c.type === 'C') { const a = px(c.x1, c.y1); const b = px(c.x2, c.y2); const e = px(c.x, c.y); d += `C${a.X.toFixed(1)} ${a.Y.toFixed(1)} ${b.X.toFixed(1)} ${b.Y.toFixed(1)} ${e.X.toFixed(1)} ${e.Y.toFixed(1)}`; }
    else d += 'Z';
  }
  return d;
}

/* ============================================================ */
/* SVG path data parser (M L H V C S Q T A Z)                    */
/* ============================================================ */

function tokenizePath(d: string): string[] {
  const re = /[AaCcHhLlMmQqSsTtVvZz]|[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g;
  return d.match(re) || [];
}

function sampleArc(
  x0: number, y0: number, rx: number, ry: number, rot: number,
  largeArc: number, sweep: number, x1: number, y1: number
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (rx === 0 || ry === 0) { out.push([x1, y1]); return out; }
  const phi = (rot * Math.PI) / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x0 - x1) / 2, dy = (y0 - y1) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let f = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
  if (largeArc === sweep) f = -f;
  const cxp = (f * rx * y1p) / ry, cyp = (-f * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x0 + x1) / 2;
  const cy = sin * cxp + cos * cyp + (y0 + y1) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    let a = Math.acos(Math.min(1, Math.max(-1, dot / (len || 1))));
    if (ux * vy - uy * vx < 0) a = -a;
    return a;
  };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (sweep === 0 && dt > 0) dt -= 2 * Math.PI;
  if (sweep === 1 && dt < 0) dt += 2 * Math.PI;
  const segs = Math.max(2, Math.min(24, Math.ceil(Math.abs(dt) / (Math.PI / 8))));
  for (let i = 1; i <= segs; i++) {
    const t = t1 + (dt * i) / segs;
    const px2 = cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin;
    const py2 = cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos;
    out.push([round2(px2), round2(py2)]);
  }
  return out;
}

export function parseSvgPathData(d: string): PathCmd[] {
  const toks = tokenizePath(d);
  const cmds: PathCmd[] = [];
  let i = 0;
  let cx = 0, cy = 0, sx = 0, sy = 0;
  let prevCubic: [number, number] | null = null;
  let prevQuad: [number, number] | null = null;
  let cmd = '';
  const num = () => parseFloat(toks[i++]);
  const isCmd = (t: string) => /^[AaCcHhLlMmQqSsTtVvZz]$/.test(t);
  while (i < toks.length) {
    if (isCmd(toks[i])) cmd = toks[i++];
    if (!cmd) { i++; continue; }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const P = (x: number, y: number): [number, number] => rel ? [cx + x, cy + y] : [x, y];
    if (C === 'Z') {
      cmds.push({ type: 'Z' }); cx = sx; cy = sy;
      prevCubic = prevQuad = null;
    } else if (C === 'M') {
      const [nx, ny] = P(num(), num());
      cmds.push({ type: 'M', x: round2(nx), y: round2(ny) });
      cx = sx = nx; cy = sy = ny;
      prevCubic = prevQuad = null;
      while (i < toks.length && !isCmd(toks[i])) {
        const [lx, ly] = P(num(), num());
        cmds.push({ type: 'L', x: round2(lx), y: round2(ly) });
        cx = lx; cy = ly;
      }
    } else if (C === 'L') {
      while (i < toks.length && !isCmd(toks[i])) {
        const [nx, ny] = P(num(), num());
        cmds.push({ type: 'L', x: round2(nx), y: round2(ny) }); cx = nx; cy = ny;
      }
      prevCubic = prevQuad = null;
    } else if (C === 'H') {
      while (i < toks.length && !isCmd(toks[i])) {
        const v = num(); const nx = rel ? cx + v : v;
        cmds.push({ type: 'L', x: round2(nx), y: round2(cy) }); cx = nx;
      }
      prevCubic = prevQuad = null;
    } else if (C === 'V') {
      while (i < toks.length && !isCmd(toks[i])) {
        const v = num(); const ny = rel ? cy + v : v;
        cmds.push({ type: 'L', x: round2(cx), y: round2(ny) }); cy = ny;
      }
      prevCubic = prevQuad = null;
    } else if (C === 'C') {
      while (i < toks.length && !isCmd(toks[i])) {
        if (i + 5 >= toks.length) break;
        const a = num(), b = num(), c2 = num(), d2 = num(), e = num(), f2 = num();
        if ([a, b, c2, d2, e, f2].some((v) => !Number.isFinite(v))) break;
        const [x1, y1] = P(a, b); const [x2, y2] = P(c2, d2); const [x, y] = P(e, f2);
        cmds.push({ type: 'C', x1: round2(x1), y1: round2(y1), x2: round2(x2), y2: round2(y2), x: round2(x), y: round2(y) });
        prevCubic = [x2, y2]; prevQuad = null; cx = x; cy = y;
      }
    } else if (C === 'S') {
      while (i < toks.length && !isCmd(toks[i])) {
        if (i + 3 >= toks.length) break;
        const c2 = num(), d2 = num(), e = num(), f2 = num();
        if ([c2, d2, e, f2].some((v) => !Number.isFinite(v))) break;
        let x1 = cx, y1 = cy;
        if (prevCubic) { x1 = 2 * cx - prevCubic[0]; y1 = 2 * cy - prevCubic[1]; }
        const [x2, y2] = P(c2, d2); const [x, y] = P(e, f2);
        cmds.push({ type: 'C', x1: round2(x1), y1: round2(y1), x2: round2(x2), y2: round2(y2), x: round2(x), y: round2(y) });
        prevCubic = [x2, y2]; prevQuad = null; cx = x; cy = y;
      }
    } else if (C === 'Q') {
      while (i < toks.length && !isCmd(toks[i])) {
        if (i + 3 >= toks.length) break;
        const a = num(), b = num(), e = num(), f2 = num();
        if ([a, b, e, f2].some((v) => !Number.isFinite(v))) break;
        const [x1, y1] = P(a, b); const [x, y] = P(e, f2);
        cmds.push({ type: 'Q', x1: round2(x1), y1: round2(y1), x: round2(x), y: round2(y) });
        prevQuad = [x1, y1]; prevCubic = null; cx = x; cy = y;
      }
    } else if (C === 'T') {
      while (i < toks.length && !isCmd(toks[i])) {
        if (i + 1 >= toks.length) break;
        const e = num(), f2 = num();
        if (!Number.isFinite(e) || !Number.isFinite(f2)) break;
        let x1 = cx, y1 = cy;
        if (prevQuad) { x1 = 2 * cx - prevQuad[0]; y1 = 2 * cy - prevQuad[1]; }
        const [x, y] = P(e, f2);
        cmds.push({ type: 'Q', x1: round2(x1), y1: round2(y1), x: round2(x), y: round2(y) });
        prevQuad = [x1, y1]; prevCubic = null; cx = x; cy = y;
      }
    } else if (C === 'A') {
      while (i < toks.length && !isCmd(toks[i])) {
        if (i + 6 >= toks.length) break;
        const rx = num(), ry = num(), rot = num(), laf = num(), sf = num(), x = num(), y = num();
        if ([rx, ry, rot, laf, sf, x, y].some((v) => !Number.isFinite(v))) break;
        const [ex, ey] = P(x, y);
        const pts = sampleArc(cx, cy, Math.abs(rx), Math.abs(ry), rot, laf, sf, ex, ey);
        for (const [ax, ay] of pts) cmds.push({ type: 'L', x: ax, y: ay });
        cx = ex; cy = ey;
      }
      prevCubic = prevQuad = null;
    } else { i++; }
  }
  return cmds;
}

export function extractPathDataFromSvg(svgText: string): string[] {
  const out: string[] = [];
  const re = /<path[^>]*?\sd\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svgText))) out.push(m[1]);
  const trimmed = svgText.trim();
  if (out.length === 0 && /^[MmZzLlHhVvCcSsQqTtAa\d\s.,\-+]/.test(trimmed) && trimmed.length < 20000 && trimmed.length > 0) {
    out.push(trimmed);
  }
  return out;
}

export function normalizeImportedArtwork(
  cmds: PathCmd[],
  opts: { targetHeight: number; lsb: number; extraAdvance: number }
): { commands: PathCmd[]; advanceWidth: number } {
  if (!cmds.length) return { commands: [], advanceWidth: 500 };
  let flipped: PathCmd[] = cmds.map((c) => {
    if (c.type === 'M' || c.type === 'L') return { ...c, y: -c.y };
    if (c.type === 'Q') return { ...c, y1: -c.y1, y: -c.y };
    if (c.type === 'C') return { ...c, y1: -c.y1, y2: -c.y2, y: -c.y };
    return { ...c };
  });
  const b = getBounds(flipped);
  if (!b) return { commands: [], advanceWidth: 500 };
  const h = Math.max(1, b.y2 - b.y1);
  const s = opts.targetHeight / h;
  flipped = scaleCommands(flipped, s, s, 0, 0);
  const b2 = getBounds(flipped)!;
  flipped = translateCommands(flipped, opts.lsb - b2.x1, -b2.y1);
  const b3 = getBounds(flipped)!;
  const advanceWidth = Math.round(b3.x2 + opts.lsb + opts.extraAdvance);
  return { commands: roundAllCommands(flipped), advanceWidth };
}

/* ============================================================ */
/* Kurdish + Arabic data                                        */
/* ============================================================ */

export type MarkKind = 'smallV' | 'threeDots' | 'slantBar' | 'ringAbove' | 'circumflex';

export interface KurdishLetter {
  ch: string;
  uni: number;
  name: string;
  base?: string;
  baseUni?: number;
  mark?: MarkKind;
  note: string;
}

const K = (ch: string, name: string, base: string | undefined, mark: MarkKind | undefined, note: string): KurdishLetter => ({
  ch, uni: ch.codePointAt(0)!, name, base, baseUni: base ? base.codePointAt(0)! : undefined, mark, note,
});

export const KURDISH_LETTERS: KurdishLetter[] = [
  K('ئ', 'ئەلفی ھەمزەدار', undefined, undefined, 'پێویستی بە دەستکاری نییە'),
  K('ا', 'ئەلف', undefined, undefined, 'بنەڕەتی'),
  K('ب', 'بێ', undefined, undefined, 'بنەڕەتی'),
  K('پ', 'پێ', 'ب', 'threeDots', 'لە ب + سێ خاڵ'),
  K('ت', 'تێ', undefined, undefined, 'بنەڕەتی'),
  K('ج', 'جیم', undefined, undefined, 'بنەڕەتی'),
  K('چ', 'چێ', 'ج', 'threeDots', 'لە ج + سێ خاڵ'),
  K('ح', 'حێ', undefined, undefined, 'بنەڕەتی'),
  K('خ', 'خێ', undefined, undefined, 'بنەڕەتی'),
  K('د', 'داڵ', undefined, undefined, 'بنەڕەتی'),
  K('ر', 'ڕێی باریک', undefined, undefined, 'بنەڕەتی'),
  K('ڕ', 'ڕێی قەڵەو', 'ر', 'smallV', 'لە ر + نیشانەی V'),
  K('ز', 'زێ', undefined, undefined, 'بنەڕەتی'),
  K('ژ', 'ژێ', 'ز', 'threeDots', 'لە ز + سێ خاڵ'),
  K('س', 'سین', undefined, undefined, 'بنەڕەتی'),
  K('ش', 'شین', undefined, undefined, 'بنەڕەتی'),
  K('ع', 'عەین', undefined, undefined, 'بنەڕەتی'),
  K('غ', 'غەین', undefined, undefined, 'بنەڕەتی'),
  K('ف', 'فێ', undefined, undefined, 'بنەڕەتی'),
  K('ڤ', 'ڤێ', 'ف', 'threeDots', 'لە ف + سێ خاڵ'),
  K('ق', 'قاف', undefined, undefined, 'بنەڕەتی'),
  K('ک', 'کافی عەرەبی', undefined, undefined, 'بنەڕەتی'),
  K('گ', 'گاف', 'ک', 'slantBar', 'لە ک + ھێڵی لار'),
  K('ل', 'لامی باریک', undefined, undefined, 'بنەڕەتی'),
  K('ڵ', 'ڵامی قەڵەو', 'ل', 'smallV', 'لە ل + نیشانەی V'),
  K('م', 'میم', undefined, undefined, 'بنەڕەتی'),
  K('ن', 'نوون', undefined, undefined, 'بنەڕەتی'),
  K('ھ', 'ھێ', undefined, undefined, 'بنەڕەتی'),
  K('ە', 'ئە', 'ھ', 'ringAbove', 'لە ھ + بازنە'),
  K('و', 'واو', undefined, undefined, 'بنەڕەتی'),
  K('ۆ', 'ۆ', 'و', 'smallV', 'لە و + نیشانەی V'),
  K('ی', 'یێ', undefined, undefined, 'بنەڕەتی'),
  K('ێ', 'ێ', 'ی', 'circumflex', 'لە ی + نیشانەی ^'),
];

export const KURDISH_TEST_TEXTS = [
  { title: 'ڕستەی تاقیکردنەوە', text: 'ئەم فۆنتە بۆ زمانی کوردی دروست کراوە و ھەموو پیتەکانی وەک گ چ پ ژ ڕ ڵ ە ۆ ێ ڤ تێیدا تاقی دەکرێنەوە.' },
  { title: 'پەند', text: 'زمان ناسنامەی نەتەوەیە؛ با فۆنتی کوردی جوان و تەواو بێت.' },
  { title: 'ئەلفبێ', text: 'ئ ا ب پ ت ج چ ح خ د ر ڕ ز ژ س ش ع غ ف ڤ ق ک گ ل ڵ م ن ھ ە و ۆ ی ێ' },
  { title: 'ژمارەکان', text: '٠١٢٣٤٥٦٧٨٩ 0123456789' },
];

export function appendMark(cmds: PathCmd[], kind: MarkKind): PathCmd[] {
  const b = getBounds(cmds);
  const out = cloneCommands(cmds);
  const top = b ? b.y2 : 500;
  const cx = b ? (b.x1 + b.x2) / 2 : 250;
  const y = top + 110;
  if (kind === 'smallV') {
    const s = 46;
    out.push({ type: 'M', x: round2(cx - s), y: round2(y + 52) });
    out.push({ type: 'L', x: round2(cx), y: round2(y) });
    out.push({ type: 'L', x: round2(cx + s), y: round2(y + 52) });
    out.push({ type: 'L', x: round2(cx + s - 14), y: round2(y + 52) });
    out.push({ type: 'L', x: round2(cx), y: round2(y + 18) });
    out.push({ type: 'L', x: round2(cx - s + 14), y: round2(y + 52) });
    out.push({ type: 'Z' });
  } else if (kind === 'threeDots') {
    const d = 30;
    const dots: Array<[number, number]> = [[cx - 52, y + 10], [cx + 52, y + 10], [cx, y + 74]];
    for (const [dx, dy] of dots) {
      out.push({ type: 'M', x: round2(dx), y: round2(dy + d) });
      out.push({ type: 'L', x: round2(dx + d), y: round2(dy) });
      out.push({ type: 'L', x: round2(dx), y: round2(dy - d) });
      out.push({ type: 'L', x: round2(dx - d), y: round2(dy) });
      out.push({ type: 'Z' });
    }
  } else if (kind === 'slantBar') {
    const w = b ? b.x2 - b.x1 : 500;
    const bx = b ? b.x1 + w * 0.28 : 150;
    out.push({ type: 'M', x: round2(bx), y: round2(top + 150) });
    out.push({ type: 'L', x: round2(bx + 26), y: round2(top + 150) });
    out.push({ type: 'L', x: round2(bx - 74), y: round2(top - 40) });
    out.push({ type: 'L', x: round2(bx - 100), y: round2(top - 40) });
    out.push({ type: 'Z' });
  } else if (kind === 'ringAbove') {
    const rad = 52;
    out.push({ type: 'M', x: round2(cx - rad), y: round2(y) });
    out.push({ type: 'C', x1: round2(cx - rad), y1: round2(y + 62), x2: round2(cx + rad), y2: round2(y + 62), x: round2(cx + rad), y: round2(y) });
    out.push({ type: 'C', x1: round2(cx + rad), y1: round2(y - 62), x2: round2(cx - rad), y2: round2(y - 62), x: round2(cx - rad), y: round2(y) });
    out.push({ type: 'Z' });
  } else if (kind === 'circumflex') {
    const s = 60;
    out.push({ type: 'M', x: round2(cx - s), y: round2(y) });
    out.push({ type: 'L', x: round2(cx), y: round2(y + 62) });
    out.push({ type: 'L', x: round2(cx + s), y: round2(y) });
    out.push({ type: 'L', x: round2(cx + s - 16), y: round2(y) });
    out.push({ type: 'L', x: round2(cx), y: round2(y + 34) });
    out.push({ type: 'L', x: round2(cx - s + 16), y: round2(y) });
    out.push({ type: 'Z' });
  }
  return out;
}

export function deriveKurdishGlyph(base: GlyphRecord, letter: KurdishLetter, nameFallback: string): GlyphRecord {
  let cmds = cloneCommands(base.commands);
  if (letter.mark) cmds = appendMark(cmds, letter.mark);
  return {
    key: uid(),
    name: nameFallback || `uni${letter.uni.toString(16).toUpperCase()}`,
    unicodes: [letter.uni],
    advanceWidth: base.advanceWidth,
    commands: cmds,
    derived: true,
  };
}

/* ============================================================ */
/* opentype.js bridge                                            */
/* ============================================================ */

const getEn = (o: unknown): string => {
  if (!o || typeof o !== 'object') return '';
  const rec = o as Record<string, string>;
  return rec.en || rec['en-US'] || Object.values(rec)[0] || '';
};

export function parseFontBuffer(buf: ArrayBuffer): FontProject {
  const font = opentype.parse(buf);
  const names = font.names as unknown as Record<string, unknown>;
  const meta: FontMeta = {
    familyName: getEn(names.fontFamily) || 'ناونیشان',
    styleName: getEn(names.fontSubfamily) || 'Regular',
    fullName: getEn(names.fullName) || getEn(names.fontFamily) || 'Kurdish Font',
    postScriptName: (getEn(names.postScriptName) || 'KurdishFont-Regular').replace(/\s+/g, ''),
    designer: getEn(names.designer) || '',
    manufacturer: getEn(names.manufacturer) || '',
    version: getEn(names.version) || 'Version 1.0',
    license: getEn(names.license) || '',
    description: getEn(names.description) || '',
  };
  const glyphs: GlyphRecord[] = [];
  const n = font.numGlyphs || 0;
  for (let i = 0; i < n; i++) {
    try {
      const g = font.glyphs.get(i);
      const cmds: PathCmd[] = [];
      const raw = (g.path ? (g.path.commands as unknown[]) : []) || [];
      for (const c of raw) {
        const cc = c as Record<string, number | string>;
        if (cc.type === 'M' || cc.type === 'L') cmds.push({ type: cc.type, x: round2(Number(cc.x)), y: round2(Number(cc.y)) });
        else if (cc.type === 'Q') cmds.push({ type: 'Q', x1: round2(Number(cc.x1)), y1: round2(Number(cc.y1)), x: round2(Number(cc.x)), y: round2(Number(cc.y)) });
        else if (cc.type === 'C') cmds.push({ type: 'C', x1: round2(Number(cc.x1)), y1: round2(Number(cc.y1)), x2: round2(Number(cc.x2)), y2: round2(Number(cc.y2)), x: round2(Number(cc.x)), y: round2(Number(cc.y)) });
        else if (cc.type === 'Z') cmds.push({ type: 'Z' });
      }
      const unicodes: number[] = Array.isArray(g.unicodes) ? [...g.unicodes] : [];
      if (typeof g.unicode === 'number' && !unicodes.includes(g.unicode)) unicodes.unshift(g.unicode);
      glyphs.push({
        key: uid(),
        name: typeof g.name === 'string' && g.name ? g.name : `glyph${i}`,
        unicodes,
        advanceWidth: Math.round(g.advanceWidth || 500),
        commands: cmds,
      });
    } catch {
      glyphs.push({ key: uid(), name: `glyph${i}`, unicodes: [], advanceWidth: 500, commands: [] });
    }
  }
  return {
    meta,
    unitsPerEm: font.unitsPerEm || 1000,
    ascender: font.ascender || 800,
    descender: font.descender || -200,
    glyphs,
  };
}

function toOpentypePath(cmds: PathCmd[]): opentype.Path {
  const p = new opentype.Path();
  for (const c of cmds) {
    if (c.type === 'M') p.moveTo(c.x, c.y);
    else if (c.type === 'L') p.lineTo(c.x, c.y);
    else if (c.type === 'Q') p.quadraticCurveTo(c.x1, c.y1, c.x, c.y);
    else if (c.type === 'C') p.bezierCurveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
    else p.closePath();
  }
  return p;
}

export function buildOpentypeFont(project: FontProject): opentype.Font {
  const glyphs = project.glyphs.map((g, idx) => {
    const glyph = new opentype.Glyph({
      name: g.name || `glyph${idx}`,
      advanceWidth: Math.max(0, Math.round(g.advanceWidth)),
      path: toOpentypePath(g.commands),
    });
    if (g.unicodes.length) {
      glyph.unicodes = [...g.unicodes];
      glyph.unicode = g.unicodes[0];
    }
    glyph.index = idx;
    return glyph;
  });
  if (!glyphs.length || glyphs[0].name !== '.notdef') {
    const nd = new opentype.Glyph({ name: '.notdef', advanceWidth: 500, path: new opentype.Path() });
    nd.index = 0;
    glyphs.unshift(nd);
    glyphs.forEach((g, i) => { g.index = i; });
  }
  const m = project.meta;
  return new opentype.Font({
    familyName: m.familyName || 'Kurdish Font',
    styleName: m.styleName || 'Regular',
    fullName: m.fullName || `${m.familyName} ${m.styleName}`,
    postScriptName: (m.postScriptName || 'KurdishFont-Regular').replace(/\s+/g, ''),
    designer: m.designer,
    manufacturer: m.manufacturer,
    version: m.version,
    license: m.license,
    description: m.description,
    unitsPerEm: project.unitsPerEm,
    ascender: project.ascender,
    descender: project.descender,
    glyphs,
  } as unknown as ConstructorParameters<typeof opentype.Font>[0]);
}

export function projectToArrayBuffer(project: FontProject): ArrayBuffer {
  return buildOpentypeFont(project).toArrayBuffer() as ArrayBuffer;
}

let previewFace: FontFace | null = null;

export async function refreshPreviewFont(project: FontProject): Promise<boolean> {
  try {
    const ab = projectToArrayBuffer(project);
    const face = new FontFace('KurdPreviewFont', ab);
    await face.load();
    if (previewFace) { try { document.fonts.delete(previewFace); } catch { /* noop */ } }
    document.fonts.add(face);
    previewFace = face;
    return true;
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadTtf(project: FontProject) {
  const ab = projectToArrayBuffer(project);
  const name = (project.meta.postScriptName || 'kurdish-font').replace(/\s+/g, '');
  downloadBlob(new Blob([ab], { type: 'font/ttf' }), `${name}.ttf`);
}

export function glyphToSvgFile(g: GlyphRecord, upm: number): string {
  const flipped = scaleCommands(g.commands, 1, -1, 0, 0);
  const b = getBounds(g.commands);
  const w = Math.max(g.advanceWidth, b ? b.x2 - b.x1 + 100 : 600);
  const top = upm * 0.9, bottom = -upm * 0.3;
  const d = commandsToFontPathData(flipped);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 ${-(top)} ${w + 100} ${top - bottom}">\n  <path d="${d}" fill="black"/>\n</svg>`;
}

export function moveGlyphInList(list: GlyphRecord[], from: number, to: number): GlyphRecord[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/* ============================================================ */
/* Demo project                                                  */
/* ============================================================ */

function hashStr(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function demoShape(ch: string, aw: number): PathCmd[] {
  const h = hashStr(ch);
  const L = 60, R = aw - 60;
  const tall = h % 3 === 0;
  const top = tall ? 720 : 520;
  const arch = h % 4 === 0;
  const notch = h % 5 === 0;
  const cmds: PathCmd[] = [];
  const w = R - L, cx = (L + R) / 2;
  cmds.push({ type: 'M', x: L, y: 0 });
  cmds.push({ type: 'L', x: R, y: 0 });
  if (arch) {
    cmds.push({ type: 'L', x: R, y: top - 160 });
    cmds.push({ type: 'Q', x1: R, y1: top, x: cx, y: top });
    cmds.push({ type: 'Q', x1: L, y1: top, x: L, y: top - 160 });
  } else {
    cmds.push({ type: 'L', x: R, y: top });
    if (notch) {
      cmds.push({ type: 'L', x: cx + w * 0.2, y: top });
      cmds.push({ type: 'L', x: cx, y: top - 140 });
      cmds.push({ type: 'L', x: cx - w * 0.2, y: top });
      cmds.push({ type: 'L', x: L, y: top });
    } else {
      cmds.push({ type: 'L', x: L, y: top });
    }
  }
  cmds.push({ type: 'Z' });
  const dots = h % 3;
  for (let k = 0; k < dots; k++) {
    const dx = cx + (k - (dots - 1) / 2) * 130;
    const dy = top + 130;
    const s = 34;
    cmds.push({ type: 'M', x: round2(dx), y: round2(dy + s) });
    cmds.push({ type: 'L', x: round2(dx + s), y: round2(dy) });
    cmds.push({ type: 'L', x: round2(dx), y: round2(dy - s) });
    cmds.push({ type: 'L', x: round2(dx - s), y: round2(dy) });
    cmds.push({ type: 'Z' });
  }
  return cmds;
}

export function makeDemoProject(): FontProject {
  const chars: string[] = [
    ' ',
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split(''),
    ...KURDISH_LETTERS.map((l) => l.ch),
    ...['،', '؛', '؟', '.', ',', '!', '-', '(', ')'],
  ];
  const seen = new Set<number>();
  const glyphs: GlyphRecord[] = [{
    key: uid(), name: '.notdef', unicodes: [], advanceWidth: 550,
    commands: [
      { type: 'M', x: 60, y: 0 }, { type: 'L', x: 490, y: 0 },
      { type: 'L', x: 490, y: 700 }, { type: 'L', x: 60, y: 700 }, { type: 'Z' },
    ],
  }];
  for (const ch of chars) {
    const uni = ch.codePointAt(0)!;
    if (seen.has(uni)) continue;
    seen.add(uni);
    if (ch === ' ') {
      glyphs.push({ key: uid(), name: 'space', unicodes: [32], advanceWidth: 480, commands: [] });
      continue;
    }
    const aw = 480 + (hashStr(ch) % 220);
    glyphs.push({
      key: uid(),
      name: `uni${uni.toString(16).toUpperCase()}`,
      unicodes: [uni],
      advanceWidth: aw,
      commands: demoShape(ch, aw),
    });
  }
  return {
    meta: {
      familyName: 'فۆنتی کوردی',
      styleName: 'Regular',
      fullName: 'فۆنتی کوردی Regular',
      postScriptName: 'KurdishFont-Regular',
      designer: 'فۆنت ستودیۆ',
      manufacturer: '',
      version: 'Version 1.0',
      license: '',
      description: 'فۆنتی نموونەیی بۆ دەستکاری و بەکوردیکردن',
    },
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    glyphs,
  };
}

export const AMIRI_TTF_URL =
  'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/amiri/Amiri-Regular.ttf';
