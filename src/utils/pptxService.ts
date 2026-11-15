import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  PPTXPresentation,
  PPTXSlide,
  PPTXSlideBackground,
  PPTXVisualElement,
  PPTXTextParagraph,
  PPTXTextRun,
  PPTXTableCell,
  PPTXChartData,
  PPTXChartSeries
} from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const STORAGE_KEY = 'qudrat_pptx_presentations_v3';

// Standard PowerPoint 16:9 slide in exact points (13.333in x 7.5in @ 72pt/in = 960 x 540 pt)
// 1 PowerPoint point = 12,700 EMU, so on a pt-sized stage, 1pt === 1px!
const DEFAULT_SLIDE_W = 960;
const DEFAULT_SLIDE_H = 540;
const EMU_PER_PT = 12700;

// ============================================================================
// COLOR & THEME UTILITIES (OOXML DrawingML + HSL/RGB Modifiers)
// ============================================================================

type ThemeColors = Record<string, string>;

interface ThemeFonts {
  majorLatin?: string;
  majorCs?: string;
  majorEa?: string;
  minorLatin?: string;
  minorCs?: string;
  minorEa?: string;
}

interface ThemeInfo {
  colors: ThemeColors;
  fonts: ThemeFonts;
  fillStyleNodes: Element[];
  bgFillStyleNodes: Element[];
  lnStyleNodes: Element[];
}

const DEFAULT_THEME_COLORS: ThemeColors = {
  dk1: '#000000',
  lt1: '#ffffff',
  dk2: '#1f497d',
  lt2: '#eeece1',
  tx1: '#000000',
  bg1: '#ffffff',
  tx2: '#1f497d',
  bg2: '#eeece1',
  accent1: '#4472c4',
  accent2: '#ed7d31',
  accent3: '#a5a5a5',
  accent4: '#ffc000',
  accent5: '#5b9bd5',
  accent6: '#70ad47',
  hlink: '#0563c1',
  folHlink: '#954f72'
};

const PRESET_COLOR_MAP: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  silver: '#c0c0c0',
  gray: '#808080',
  grey: '#808080',
  maroon: '#800000',
  olive: '#808000',
  purple: '#800080',
  teal: '#008080',
  navy: '#000080',
  orange: '#ffa500',
  dkGray: '#a9a9a9',
  ltGray: '#d3d3d3',
  darkGray: '#a9a9a9',
  lightGray: '#d3d3d3'
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map(c => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map(v => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hc = ((h % 1) + 1) % 1;
  const sc = Math.max(0, Math.min(1, s));
  const lc = Math.max(0, Math.min(1, l));

  if (sc === 0) {
    const v = Math.round(lc * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = lc < 0.5 ? lc * (1 + sc) : lc + sc - lc * sc;
  const p = 2 * lc - q;
  return {
    r: Math.round(hue2rgb(p, q, hc + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hc) * 255),
    b: Math.round(hue2rgb(p, q, hc - 1 / 3) * 255)
  };
}

function isColorDark(colorStr?: string): boolean {
  if (!colorStr) return false;
  if (colorStr.startsWith('#')) {
    const { r, g, b } = hexToRgb(colorStr);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma < 140;
  }
  const m = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) {
    const luma = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
    return luma < 140;
  }
  return false;
}

function applyColorModifiers(baseHex: string, colorNode: Element): string {
  // Strip any existing rgba wrapper if baseHex came from phClrOverride with alpha
  let workHex = baseHex;
  let alpha = 1;
  const rgbaMatch = baseHex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
  if (rgbaMatch) {
    workHex = rgbToHex(Number(rgbaMatch[1]), Number(rgbaMatch[2]), Number(rgbaMatch[3]));
    if (rgbaMatch[4] !== undefined) alpha = Number(rgbaMatch[4]);
  } else if (!workHex.startsWith('#')) {
    workHex = PRESET_COLOR_MAP[workHex] || '#000000';
  }

  let { r, g, b } = hexToRgb(workHex);

  for (let i = 0; i < colorNode.children.length; i++) {
    const mod = colorNode.children[i];
    const name = mod.localName || mod.tagName.split(':').pop() || '';
    const valStr = mod.getAttribute('val');
    const val = valStr ? parseInt(valStr, 10) / 100000 : 0;

    if (name === 'tint') {
      r = r * val + 255 * (1 - val);
      g = g * val + 255 * (1 - val);
      b = b * val + 255 * (1 - val);
    } else if (name === 'shade') {
      r = r * val;
      g = g * val;
      b = b * val;
    } else if (name === 'lumMod' || name === 'lumOff' || name === 'satMod' || name === 'satOff' || name === 'hueMod') {
      const hsl = rgbToHsl(r, g, b);
      if (name === 'lumMod') hsl.l = Math.max(0, Math.min(1, hsl.l * val));
      if (name === 'lumOff') hsl.l = Math.max(0, Math.min(1, hsl.l + val));
      if (name === 'satMod') hsl.s = Math.max(0, Math.min(1, hsl.s * val));
      if (name === 'satOff') hsl.s = Math.max(0, Math.min(1, hsl.s + val));
      if (name === 'hueMod') hsl.h = (hsl.h * val) % 1;
      const converted = hslToRgb(hsl.h, hsl.s, hsl.l);
      r = converted.r;
      g = converted.g;
      b = converted.b;
    } else if (name === 'alpha') {
      alpha = Math.max(0, Math.min(1, val));
    } else if (name === 'inv') {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }
  }

  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  if (alpha < 0.999) {
    return `rgba(${clamp(r)}, ${clamp(g)}, ${clamp(b)}, ${alpha.toFixed(2)})`;
  }
  return rgbToHex(r, g, b);
}

function parseColorFromNode(
  node: Element | null,
  theme: ThemeColors,
  phClrOverride?: string
): string | undefined {
  if (!node) return undefined;

  const srgb = findFirstDescendant(node, 'srgbClr');
  if (srgb) {
    const val = srgb.getAttribute('val');
    if (val) return applyColorModifiers('#' + val, srgb);
  }

  const scheme = findFirstDescendant(node, 'schemeClr');
  if (scheme) {
    const val = scheme.getAttribute('val') || '';
    const mapped =
      val === 'phClr'
        ? phClrOverride || theme.accent1 || '#4472c4'
        : theme[val] || DEFAULT_THEME_COLORS[val];
    if (mapped) return applyColorModifiers(mapped, scheme);
  }

  const sysClr = findFirstDescendant(node, 'sysClr');
  if (sysClr) {
    const lastClr = sysClr.getAttribute('lastClr');
    if (lastClr) return applyColorModifiers('#' + lastClr, sysClr);
  }

  const prstClr = findFirstDescendant(node, 'prstClr');
  if (prstClr) {
    const val = prstClr.getAttribute('val') || '';
    const mapped = PRESET_COLOR_MAP[val] || val;
    if (mapped) return applyColorModifiers(mapped, prstClr);
  }

  return undefined;
}

// ============================================================================
// XML HELPERS (Namespace-agnostic + mc:AlternateContent Aware)
// ============================================================================

function getLocalName(el: Element): string {
  return el.localName || el.tagName.split(':').pop() || '';
}

function findDirectChild(parent: Element | null, localName: string): Element | null {
  if (!parent) return null;
  for (let i = 0; i < parent.children.length; i++) {
    const ch = parent.children[i];
    if (getLocalName(ch) === localName) return ch;
  }
  return null;
}

function findDirectChildren(parent: Element | null, localName: string): Element[] {
  if (!parent) return [];
  const res: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const ch = parent.children[i];
    if (getLocalName(ch) === localName) res.push(ch);
  }
  return res;
}

function findFirstDescendant(parent: Element | null, localName: string): Element | null {
  if (!parent) return null;
  for (let i = 0; i < parent.children.length; i++) {
    const ch = parent.children[i];
    if (getLocalName(ch) === localName) return ch;
    const deep = findFirstDescendant(ch, localName);
    if (deep) return deep;
  }
  return null;
}

function findAllDescendants(parent: Element | null, localName: string): Element[] {
  if (!parent) return [];
  const res: Element[] = [];
  const walk = (el: Element) => {
    for (let i = 0; i < el.children.length; i++) {
      const ch = el.children[i];
      if (getLocalName(ch) === localName) res.push(ch);
      walk(ch);
    }
  };
  walk(parent);
  return res;
}

function isArabicText(str: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
}

// ============================================================================
// PPTX RELATIONSHIPS & MEDIA RESOLVER
// ============================================================================

function resolveRelPath(basePath: string, target: string): string {
  if (!target) return '';
  if (target.startsWith('/')) return target.slice(1);
  const baseParts = basePath.split('/');
  baseParts.pop();
  const targetParts = target.split('/');
  for (const part of targetParts) {
    if (part === '..') {
      baseParts.pop();
    } else if (part !== '.' && part !== '') {
      baseParts.push(part);
    }
  }
  return baseParts.join('/');
}

async function parseRels(
  zip: JSZip,
  xmlPath: string
): Promise<Map<string, { type: string; target: string }>> {
  const parts = xmlPath.split('/');
  const fileName = parts.pop() || '';
  const relsPath = [...parts, '_rels', `${fileName}.rels`].join('/');
  const relsStr = await zip.file(relsPath)?.async('string');
  const map = new Map<string, { type: string; target: string }>();
  if (!relsStr) return map;

  const doc = new DOMParser().parseFromString(relsStr, 'application/xml');
  const rels = doc.getElementsByTagName('Relationship');
  for (let i = 0; i < rels.length; i++) {
    const id = rels[i].getAttribute('Id') || '';
    const type = rels[i].getAttribute('Type') || '';
    const target = rels[i].getAttribute('Target') || '';
    const targetMode = rels[i].getAttribute('TargetMode') || '';
    if (id && target && targetMode !== 'External') {
      map.set(id, { type, target: resolveRelPath(xmlPath, target) });
    }
  }
  return map;
}

const mediaCache = new Map<string, string>();

async function loadImageAsDataUrl(zip: JSZip, path: string): Promise<string | undefined> {
  if (!path) return undefined;
  if (mediaCache.has(path)) return mediaCache.get(path);
  const file = zip.file(path);
  if (!file) return undefined;

  const lower = path.toLowerCase();
  if (lower.endsWith('.emf') || lower.endsWith('.wmf')) {
    return undefined;
  }

  const mime = lower.endsWith('.jpg') || lower.endsWith('.jpeg')
    ? 'image/jpeg'
    : lower.endsWith('.svg')
    ? 'image/svg+xml'
    : lower.endsWith('.gif')
    ? 'image/gif'
    : lower.endsWith('.webp')
    ? 'image/webp'
    : lower.endsWith('.bmp')
    ? 'image/bmp'
    : 'image/png';

  const base64 = await file.async('base64');
  const dataUrl = `data:${mime};base64,${base64}`;
  mediaCache.set(path, dataUrl);
  return dataUrl;
}

function getAttrAnyNs(el: Element | null, names: string[]): string | null {
  if (!el) return null;
  for (const n of names) {
    const val = el.getAttribute(n);
    if (val) return val;
  }
  return null;
}

async function resolveBlipFillImage(
  blipFill: Element | null,
  rels: Map<string, { type: string; target: string }>,
  zip: JSZip
): Promise<{
  imageSrc?: string;
  imageCrop?: { l: number; t: number; r: number; b: number };
  imageOpacity?: number;
}> {
  if (!blipFill) return {};

  // Check SVG extension first (<a:svgBlip r:embed="..."/>) for ultra-crisp PowerPoint icons
  const svgBlip = findFirstDescendant(blipFill, 'svgBlip');
  const svgEmbed = getAttrAnyNs(svgBlip, ['r:embed', 'embed']);
  let imageSrc: string | undefined;
  if (svgEmbed && rels.has(svgEmbed)) {
    imageSrc = await loadImageAsDataUrl(zip, rels.get(svgEmbed)!.target);
  }

  const blip = findDirectChild(blipFill, 'blip') || findFirstDescendant(blipFill, 'blip');
  if (!imageSrc && blip) {
    const embedId = getAttrAnyNs(blip, ['r:embed', 'embed', 'r:link', 'link']);
    if (embedId && rels.has(embedId)) {
      imageSrc = await loadImageAsDataUrl(zip, rels.get(embedId)!.target);
    }
  }

  if (!imageSrc) return {};

  // Alpha opacity (<a:alphaModFix amt="50000"/>)
  let imageOpacity: number | undefined;
  if (blip) {
    const alphaModFix = findDirectChild(blip, 'alphaModFix');
    const amt = alphaModFix?.getAttribute('amt');
    if (amt) {
      imageOpacity = Math.max(0, Math.min(1, parseInt(amt, 10) / 100000));
    }
  }

  // Crop rectangle (<a:srcRect l="10000" t="0" r="10000" b="0"/>) in 1/1000ths of a percent
  let imageCrop: { l: number; t: number; r: number; b: number } | undefined;
  const srcRect = findDirectChild(blipFill, 'srcRect');
  if (srcRect) {
    const l = Math.max(0, parseInt(srcRect.getAttribute('l') || '0', 10) / 1000);
    const t = Math.max(0, parseInt(srcRect.getAttribute('t') || '0', 10) / 1000);
    const r = Math.max(0, parseInt(srcRect.getAttribute('r') || '0', 10) / 1000);
    const b = Math.max(0, parseInt(srcRect.getAttribute('b') || '0', 10) / 1000);
    if (l + r < 98 && t + b < 98 && (l > 0 || t > 0 || r > 0 || b > 0)) {
      imageCrop = { l, t, r, b };
    }
  }

  return { imageSrc, imageCrop, imageOpacity };
}

// ============================================================================
// FILL, GRADIENT, STROKE & TRANSFORM PARSERS
// ============================================================================

interface ParsedFillResult {
  explicitNoFill?: boolean;
  fillColor?: string;
  fillGradient?: string;
  fillGradientStops?: { color: string; offsetPct: number }[];
  fillGradientAngle?: number;
  fillGradientType?: 'linear' | 'radial';
}

function parseFillFromContainer(
  container: Element | null,
  theme: ThemeColors,
  phClrOverride?: string
): ParsedFillResult {
  if (!container) return {};
  if (findDirectChild(container, 'noFill')) return { explicitNoFill: true };

  const solid = findDirectChild(container, 'solidFill');
  if (solid) {
    const color = parseColorFromNode(solid, theme, phClrOverride);
    return { fillColor: color };
  }

  const grad = findDirectChild(container, 'gradFill');
  if (grad) {
    const gsLst = findDirectChild(grad, 'gsLst');
    const gsNodes = findDirectChildren(gsLst, 'gs');
    const parsedStops: { color: string; offsetPct: number }[] = [];
    for (const gs of gsNodes) {
      const pos = Math.max(0, Math.min(100, parseInt(gs.getAttribute('pos') || '0', 10) / 1000));
      const clr = parseColorFromNode(gs, theme, phClrOverride);
      if (clr) parsedStops.push({ color: clr, offsetPct: pos });
    }
    parsedStops.sort((a, b) => a.offsetPct - b.offsetPct);

    if (parsedStops.length >= 2) {
      const pathNode = findDirectChild(grad, 'path');
      const stopStrings = parsedStops.map(s => `${s.color} ${s.offsetPct.toFixed(1)}%`);
      if (pathNode) {
        return {
          fillColor: parsedStops[0].color,
          fillGradient: `radial-gradient(circle at center, ${stopStrings.join(', ')})`,
          fillGradientStops: parsedStops,
          fillGradientType: 'radial'
        };
      }
      const lin = findDirectChild(grad, 'lin');
      const angRaw = lin ? parseInt(lin.getAttribute('ang') || '0', 10) / 60000 : 90;
      const cssDeg = Math.round((angRaw + 90) % 360);
      return {
        fillColor: parsedStops[0].color,
        fillGradient: `linear-gradient(${cssDeg}deg, ${stopStrings.join(', ')})`,
        fillGradientStops: parsedStops,
        fillGradientAngle: cssDeg,
        fillGradientType: 'linear'
      };
    } else if (parsedStops.length === 1) {
      return { fillColor: parsedStops[0].color };
    }
  }

  return {};
}

function parseDirectFillNode(
  fillNode: Element,
  theme: ThemeColors,
  phClrOverride?: string
): ParsedFillResult {
  const tag = getLocalName(fillNode);
  if (tag === 'noFill') return { explicitNoFill: true };
  if (tag === 'solidFill') {
    return { fillColor: parseColorFromNode(fillNode, theme, phClrOverride) };
  }
  if (tag === 'gradFill') {
    const gsLst = findDirectChild(fillNode, 'gsLst');
    const gsNodes = findDirectChildren(gsLst, 'gs');
    const parsedStops: { color: string; offsetPct: number }[] = [];
    for (const gs of gsNodes) {
      const pos = Math.max(0, Math.min(100, parseInt(gs.getAttribute('pos') || '0', 10) / 1000));
      const clr = parseColorFromNode(gs, theme, phClrOverride);
      if (clr) parsedStops.push({ color: clr, offsetPct: pos });
    }
    parsedStops.sort((a, b) => a.offsetPct - b.offsetPct);
    if (parsedStops.length >= 2) {
      const pathNode = findDirectChild(fillNode, 'path');
      const stopStrings = parsedStops.map(s => `${s.color} ${s.offsetPct.toFixed(1)}%`);
      if (pathNode) {
        return {
          fillColor: parsedStops[0].color,
          fillGradient: `radial-gradient(circle at center, ${stopStrings.join(', ')})`,
          fillGradientStops: parsedStops,
          fillGradientType: 'radial'
        };
      }
      const lin = findDirectChild(fillNode, 'lin');
      const angRaw = lin ? parseInt(lin.getAttribute('ang') || '0', 10) / 60000 : 90;
      const cssDeg = Math.round((angRaw + 90) % 360);
      return {
        fillColor: parsedStops[0].color,
        fillGradient: `linear-gradient(${cssDeg}deg, ${stopStrings.join(', ')})`,
        fillGradientStops: parsedStops,
        fillGradientAngle: cssDeg,
        fillGradientType: 'linear'
      };
    } else if (parsedStops.length === 1) {
      return { fillColor: parsedStops[0].color };
    }
  }
  return {};
}

interface ParsedStrokeResult {
  explicitNoStroke?: boolean;
  strokeColor?: string;
  strokeWidthPx?: number;
  strokeDash?: string;
}

function parseStrokeFromLn(
  ln: Element | null,
  theme: ThemeColors,
  phClrOverride?: string
): ParsedStrokeResult {
  if (!ln) return {};
  if (findDirectChild(ln, 'noFill')) return { explicitNoStroke: true };

  const solid = findDirectChild(ln, 'solidFill');
  const grad = findDirectChild(ln, 'gradFill');
  let strokeColor = solid ? parseColorFromNode(solid, theme, phClrOverride) : undefined;
  if (!strokeColor && grad) {
    const firstGs = findFirstDescendant(grad, 'gs');
    strokeColor = parseColorFromNode(firstGs, theme, phClrOverride);
  }
  if (!strokeColor && phClrOverride) {
    strokeColor = phClrOverride;
  }

  const wAttr = ln.getAttribute('w');
  const strokeWidthPx = wAttr ? Math.max(0.75, Number((parseInt(wAttr, 10) / EMU_PER_PT).toFixed(2))) : 1;

  const prstDash = findDirectChild(ln, 'prstDash');
  const dashVal = prstDash?.getAttribute('val');
  const strokeDash =
    dashVal && (dashVal.includes('dash') || dashVal.includes('Dash'))
      ? 'dashed'
      : dashVal && (dashVal.includes('dot') || dashVal.includes('Dot'))
      ? 'dotted'
      : undefined;

  return { strokeColor, strokeWidthPx, strokeDash };
}

function parseStroke(spPr: Element | null, theme: ThemeColors): ParsedStrokeResult {
  if (!spPr) return {};
  const ln = findDirectChild(spPr, 'ln');
  return parseStrokeFromLn(ln, theme);
}

interface ParsedStyleNodeResult {
  fill: ParsedFillResult;
  stroke: ParsedStrokeResult;
  fontColor?: string;
  fontIdx?: 'major' | 'minor';
  shadow?: boolean;
}

function parseShapeStyleNode(styleNode: Element | null, themeInfo: ThemeInfo): ParsedStyleNodeResult {
  const empty: ParsedStyleNodeResult = { fill: {}, stroke: {} };
  if (!styleNode) return empty;
  const { colors, fillStyleNodes, bgFillStyleNodes, lnStyleNodes } = themeInfo;

  // 1. fillRef
  let fill: ParsedFillResult = {};
  const fillRef = findDirectChild(styleNode, 'fillRef');
  if (fillRef) {
    const idx = parseInt(fillRef.getAttribute('idx') || '0', 10);
    const refColor = parseColorFromNode(fillRef, colors);
    if (idx === 0) {
      fill = { explicitNoFill: true };
    } else if (idx >= 1001 && bgFillStyleNodes[idx - 1001]) {
      fill = parseDirectFillNode(bgFillStyleNodes[idx - 1001], colors, refColor);
    } else if (idx >= 1 && fillStyleNodes[idx - 1]) {
      fill = parseDirectFillNode(fillStyleNodes[idx - 1], colors, refColor);
      if (!fill.fillColor && !fill.fillGradient && refColor) {
        fill = { fillColor: refColor };
      }
    } else if (refColor) {
      fill = { fillColor: refColor };
    }
  }

  // 2. lnRef
  let stroke: ParsedStrokeResult = {};
  const lnRef = findDirectChild(styleNode, 'lnRef');
  if (lnRef) {
    const idx = parseInt(lnRef.getAttribute('idx') || '0', 10);
    const refColor = parseColorFromNode(lnRef, colors);
    if (idx === 0) {
      stroke = { explicitNoStroke: true };
    } else if (idx >= 1 && lnStyleNodes[idx - 1]) {
      stroke = parseStrokeFromLn(lnStyleNodes[idx - 1], colors, refColor);
    } else if (refColor) {
      stroke = { strokeColor: refColor, strokeWidthPx: 1 };
    }
  }

  // 3. fontRef
  const fontRef = findDirectChild(styleNode, 'fontRef');
  const fontColor = fontRef ? parseColorFromNode(fontRef, colors) : undefined;
  const fontIdxAttr = fontRef?.getAttribute('idx');
  const fontIdx = fontIdxAttr === 'major' ? 'major' : fontIdxAttr === 'minor' ? 'minor' : undefined;

  // 4. effectRef
  const effectRef = findDirectChild(styleNode, 'effectRef');
  const effectIdx = effectRef ? parseInt(effectRef.getAttribute('idx') || '0', 10) : 0;
  const shadow = effectIdx > 0;

  return { fill, stroke, fontColor, fontIdx, shadow };
}

interface BoxRect {
  xEmu: number;
  yEmu: number;
  wEmu: number;
  hEmu: number;
  rotDeg: number;
  flipH: boolean;
  flipV: boolean;
}

function parseXfrm(spPr: Element | null): BoxRect | null {
  if (!spPr) return null;
  const xfrm = findDirectChild(spPr, 'xfrm');
  if (!xfrm) return null;
  const off = findDirectChild(xfrm, 'off');
  const ext = findDirectChild(xfrm, 'ext');
  if (!off || !ext) return null;

  const xEmu = parseInt(off.getAttribute('x') || '0', 10);
  const yEmu = parseInt(off.getAttribute('y') || '0', 10);
  const wEmu = parseInt(ext.getAttribute('cx') || '0', 10);
  const hEmu = parseInt(ext.getAttribute('cy') || '0', 10);
  const rotRaw = xfrm.getAttribute('rot');
  const rotDeg = rotRaw ? parseInt(rotRaw, 10) / 60000 : 0;
  const flipH = xfrm.getAttribute('flipH') === '1';
  const flipV = xfrm.getAttribute('flipV') === '1';

  return { xEmu, yEmu, wEmu, hEmu, rotDeg, flipH, flipV };
}

// ============================================================================
// TEXT STYLES CASCADE (slideMaster txStyles + layout lstStyle + pPr + rPr)
// ============================================================================

interface LevelTextStyle {
  align?: PPTXTextParagraph['align'];
  rtl?: boolean;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  fontFamily?: string;
  bulletMode?: 'none' | 'char' | 'autoNum';
  bulletChar?: string;
  bulletColor?: string;
  bulletSizePct?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  lineHeight?: number;
  marginLeftPx?: number;
  indentPx?: number;
}

type LevelStyleMap = Map<number, LevelTextStyle>; // -1 = defPPr, 0..8 = lvl1..lvl9

function resolveTypeface(raw: string | null | undefined, fonts: ThemeFonts): string | undefined {
  if (!raw) return undefined;
  if (raw === '+mj-lt') return fonts.majorLatin;
  if (raw === '+mj-cs') return fonts.majorCs || fonts.majorLatin;
  if (raw === '+mj-ea') return fonts.majorEa || fonts.majorLatin;
  if (raw === '+mn-lt') return fonts.minorLatin;
  if (raw === '+mn-cs') return fonts.minorCs || fonts.minorLatin;
  if (raw === '+mn-ea') return fonts.minorEa || fonts.minorLatin;
  return raw;
}

function parseCustomGeometry(spPr: Element | null): { pathD: string; viewBox: string } | null {
  if (!spPr) return null;
  const custGeom = findDirectChild(spPr, 'custGeom');
  if (!custGeom) return null;
  const pathLst = findDirectChild(custGeom, 'pathLst');
  if (!pathLst) return null;

  const pathNodes = findDirectChildren(pathLst, 'path');
  if (pathNodes.length === 0) return null;

  let pathW = 0;
  let pathH = 0;
  let maxCoordX = 0;
  let maxCoordY = 0;
  const segments: string[] = [];

  for (const pNode of pathNodes) {
    const pw = parseInt(pNode.getAttribute('w') || '0', 10);
    const ph = parseInt(pNode.getAttribute('h') || '0', 10);
    if (pw > pathW) pathW = pw;
    if (ph > pathH) pathH = ph;

    let curX = 0;
    let curY = 0;

    for (let i = 0; i < pNode.children.length; i++) {
      const cmd = pNode.children[i];
      const cmdName = getLocalName(cmd);

      if (cmdName === 'moveTo') {
        const pt = findDirectChild(cmd, 'pt');
        if (pt) {
          curX = parseInt(pt.getAttribute('x') || '0', 10);
          curY = parseInt(pt.getAttribute('y') || '0', 10);
          maxCoordX = Math.max(maxCoordX, curX);
          maxCoordY = Math.max(maxCoordY, curY);
          segments.push(`M ${curX} ${curY}`);
        }
      } else if (cmdName === 'lnTo') {
        const pt = findDirectChild(cmd, 'pt');
        if (pt) {
          curX = parseInt(pt.getAttribute('x') || '0', 10);
          curY = parseInt(pt.getAttribute('y') || '0', 10);
          maxCoordX = Math.max(maxCoordX, curX);
          maxCoordY = Math.max(maxCoordY, curY);
          segments.push(`L ${curX} ${curY}`);
        }
      } else if (cmdName === 'cubicBezTo') {
        const pts = findDirectChildren(cmd, 'pt');
        if (pts.length >= 3) {
          const coords = pts.slice(0, 3).map(pt => {
            const x = parseInt(pt.getAttribute('x') || '0', 10);
            const y = parseInt(pt.getAttribute('y') || '0', 10);
            maxCoordX = Math.max(maxCoordX, x);
            maxCoordY = Math.max(maxCoordY, y);
            return `${x} ${y}`;
          });
          curX = parseInt(pts[2].getAttribute('x') || '0', 10);
          curY = parseInt(pts[2].getAttribute('y') || '0', 10);
          segments.push(`C ${coords.join(' ')}`);
        }
      } else if (cmdName === 'quadBezTo') {
        const pts = findDirectChildren(cmd, 'pt');
        if (pts.length >= 2) {
          const coords = pts.slice(0, 2).map(pt => {
            const x = parseInt(pt.getAttribute('x') || '0', 10);
            const y = parseInt(pt.getAttribute('y') || '0', 10);
            maxCoordX = Math.max(maxCoordX, x);
            maxCoordY = Math.max(maxCoordY, y);
            return `${x} ${y}`;
          });
          curX = parseInt(pts[1].getAttribute('x') || '0', 10);
          curY = parseInt(pts[1].getAttribute('y') || '0', 10);
          segments.push(`Q ${coords.join(' ')}`);
        }
      } else if (cmdName === 'arcTo') {
        const wR = Math.max(1, parseInt(cmd.getAttribute('wR') || '0', 10));
        const hR = Math.max(1, parseInt(cmd.getAttribute('hR') || '0', 10));
        const stAng = (parseInt(cmd.getAttribute('stAng') || '0', 10) / 60000) * (Math.PI / 180);
        const swAng = (parseInt(cmd.getAttribute('swAng') || '0', 10) / 60000) * (Math.PI / 180);
        const endAng = stAng + swAng;
        const cx = curX - wR * Math.cos(stAng);
        const cy = curY - hR * Math.sin(stAng);
        const endX = Math.round(cx + wR * Math.cos(endAng));
        const endY = Math.round(cy + hR * Math.sin(endAng));
        const largeArc = Math.abs(swAng) > Math.PI ? 1 : 0;
        const sweep = swAng >= 0 ? 1 : 0;
        maxCoordX = Math.max(maxCoordX, endX);
        maxCoordY = Math.max(maxCoordY, endY);
        curX = endX;
        curY = endY;
        segments.push(`A ${wR} ${hR} 0 ${largeArc} ${sweep} ${endX} ${endY}`);
      } else if (cmdName === 'close') {
        segments.push('Z');
      }
    }
  }

  if (segments.length === 0) return null;
  const vbW = pathW > 0 ? pathW : Math.max(100, maxCoordX);
  const vbH = pathH > 0 ? pathH : Math.max(100, maxCoordY);
  return {
    pathD: segments.join(' '),
    viewBox: `0 0 ${vbW} ${vbH}`
  };
}

function extractOfficeMathText(node: Element): string {
  const tag = getLocalName(node);
  if (tag === 't') return node.textContent || '';
  if (tag === 'f') {
    const num = findDirectChild(node, 'num');
    const den = findDirectChild(node, 'den');
    const numTxt = num ? extractOfficeMathText(num).trim() : '';
    const denTxt = den ? extractOfficeMathText(den).trim() : '';
    return `(${numTxt})/(${denTxt})`;
  }
  if (tag === 'rad') {
    const deg = findDirectChild(node, 'deg');
    const e = findDirectChild(node, 'e');
    const degTxt = deg ? extractOfficeMathText(deg).trim() : '';
    const eTxt = e ? extractOfficeMathText(e).trim() : '';
    return degTxt ? `${degTxt}√(${eTxt})` : `√(${eTxt})`;
  }
  if (tag === 'sSup') {
    const e = findDirectChild(node, 'e');
    const sup = findDirectChild(node, 'sup');
    return `${e ? extractOfficeMathText(e) : ''}^(${sup ? extractOfficeMathText(sup) : ''})`;
  }
  if (tag === 'sSub') {
    const e = findDirectChild(node, 'e');
    const sub = findDirectChild(node, 'sub');
    return `${e ? extractOfficeMathText(e) : ''}_${sub ? extractOfficeMathText(sub) : ''}`;
  }
  if (tag === 'd') {
    const dPr = findDirectChild(node, 'dPr');
    const begChr = findDirectChild(dPr, 'begChr')?.getAttribute('val') || '(';
    const endChr = findDirectChild(dPr, 'endChr')?.getAttribute('val') || ')';
    const parts = findDirectChildren(node, 'e').map(el => extractOfficeMathText(el));
    return `${begChr}${parts.join(', ')}${endChr}`;
  }
  let out = '';
  for (let i = 0; i < node.children.length; i++) {
    out += extractOfficeMathText(node.children[i]);
  }
  return out;
}

function parseSpacingNode(node: Element | null, refFontSizePt = 14): number | undefined {
  if (!node) return undefined;
  const spcPts = findDirectChild(node, 'spcPts');
  if (spcPts?.getAttribute('val')) {
    return parseInt(spcPts.getAttribute('val')!, 10) / 100;
  }
  const spcPct = findDirectChild(node, 'spcPct');
  if (spcPct?.getAttribute('val')) {
    const pct = parseInt(spcPct.getAttribute('val')!, 10) / 100000;
    return Number((refFontSizePt * pct * 0.35).toFixed(1));
  }
  return undefined;
}

function parseLineSpacingNode(node: Element | null): number | undefined {
  if (!node) return undefined;
  const spcPct = findDirectChild(node, 'spcPct');
  if (spcPct?.getAttribute('val')) {
    return Math.max(0.85, parseInt(spcPct.getAttribute('val')!, 10) / 100000);
  }
  return undefined;
}

function parsePPrStyle(pPr: Element | null, themeInfo: ThemeInfo): LevelTextStyle {
  if (!pPr) return {};
  const { colors, fonts } = themeInfo;
  const res: LevelTextStyle = {};

  const algnAttr = pPr.getAttribute('algn');
  if (algnAttr === 'ctr') res.align = 'center';
  else if (algnAttr === 'r') res.align = 'right';
  else if (algnAttr === 'l') res.align = 'left';
  else if (algnAttr === 'just' || algnAttr === 'justLow') res.align = 'justify';

  const rtlAttr = pPr.getAttribute('rtl');
  if (rtlAttr === '1' || rtlAttr === 'true') res.rtl = true;
  else if (rtlAttr === '0' || rtlAttr === 'false') res.rtl = false;

  const marLAttr = pPr.getAttribute('marL');
  if (marLAttr !== null) res.marginLeftPx = Math.max(0, Math.round(parseInt(marLAttr, 10) / EMU_PER_PT));
  const indentAttr = pPr.getAttribute('indent');
  if (indentAttr !== null) res.indentPx = Math.round(parseInt(indentAttr, 10) / EMU_PER_PT);

  if (findDirectChild(pPr, 'buNone')) {
    res.bulletMode = 'none';
  } else {
    const buChar = findDirectChild(pPr, 'buChar');
    const buAutoNum = findDirectChild(pPr, 'buAutoNum');
    if (buAutoNum) {
      res.bulletMode = 'autoNum';
    } else if (buChar) {
      res.bulletMode = 'char';
      res.bulletChar = buChar.getAttribute('char') || '•';
    }
  }

  const buClr = findDirectChild(pPr, 'buClr');
  if (buClr) res.bulletColor = parseColorFromNode(buClr, colors);

  const buSzPct = findDirectChild(pPr, 'buSzPct');
  if (buSzPct?.getAttribute('val')) {
    res.bulletSizePct = parseInt(buSzPct.getAttribute('val')!, 10) / 1000;
  }

  const defRPr = findDirectChild(pPr, 'defRPr');
  if (defRPr) {
    const sz = defRPr.getAttribute('sz');
    if (sz) res.fontSizePt = parseInt(sz, 10) / 100;
    const bAttr = defRPr.getAttribute('b');
    if (bAttr === '1' || bAttr === 'true') res.bold = true;
    else if (bAttr === '0' || bAttr === 'false') res.bold = false;
    const iAttr = defRPr.getAttribute('i');
    if (iAttr === '1' || iAttr === 'true') res.italic = true;
    else if (iAttr === '0' || iAttr === 'false') res.italic = false;

    const clr = parseColorFromNode(findDirectChild(defRPr, 'solidFill'), colors);
    if (clr) res.color = clr;

    const cs = findDirectChild(defRPr, 'cs');
    const latin = findDirectChild(defRPr, 'latin');
    const ff = resolveTypeface(cs?.getAttribute('typeface') || latin?.getAttribute('typeface'), fonts);
    if (ff) res.fontFamily = ff;
  }

  const spcBef = parseSpacingNode(findDirectChild(pPr, 'spcBef'), res.fontSizePt || 14);
  if (spcBef !== undefined) res.spaceBeforePt = spcBef;
  const spcAft = parseSpacingNode(findDirectChild(pPr, 'spcAft'), res.fontSizePt || 14);
  if (spcAft !== undefined) res.spaceAfterPt = spcAft;
  const lnSpc = parseLineSpacingNode(findDirectChild(pPr, 'lnSpc'));
  if (lnSpc !== undefined) res.lineHeight = lnSpc;

  return res;
}

function parseLevelStyleMap(listContainer: Element | null, themeInfo: ThemeInfo): LevelStyleMap {
  const map: LevelStyleMap = new Map();
  if (!listContainer) return map;

  const defPPr = findDirectChild(listContainer, 'defPPr');
  if (defPPr) map.set(-1, parsePPrStyle(defPPr, themeInfo));

  for (let lvl = 1; lvl <= 9; lvl++) {
    const node = findDirectChild(listContainer, `lvl${lvl}pPr`);
    if (node) {
      map.set(lvl - 1, parsePPrStyle(node, themeInfo));
    }
  }
  return map;
}

function mergeLevelStyles(...styles: (LevelTextStyle | undefined)[]): LevelTextStyle {
  const out: LevelTextStyle = {};
  for (const st of styles) {
    if (!st) continue;
    if (st.align !== undefined) out.align = st.align;
    if (st.rtl !== undefined) out.rtl = st.rtl;
    if (st.fontSizePt !== undefined) out.fontSizePt = st.fontSizePt;
    if (st.bold !== undefined) out.bold = st.bold;
    if (st.italic !== undefined) out.italic = st.italic;
    if (st.color !== undefined) out.color = st.color;
    if (st.fontFamily !== undefined) out.fontFamily = st.fontFamily;
    if (st.bulletMode !== undefined) out.bulletMode = st.bulletMode;
    if (st.bulletChar !== undefined) out.bulletChar = st.bulletChar;
    if (st.bulletColor !== undefined) out.bulletColor = st.bulletColor;
    if (st.bulletSizePct !== undefined) out.bulletSizePct = st.bulletSizePct;
    if (st.spaceBeforePt !== undefined) out.spaceBeforePt = st.spaceBeforePt;
    if (st.spaceAfterPt !== undefined) out.spaceAfterPt = st.spaceAfterPt;
    if (st.lineHeight !== undefined) out.lineHeight = st.lineHeight;
    if (st.marginLeftPx !== undefined) out.marginLeftPx = st.marginLeftPx;
    if (st.indentPx !== undefined) out.indentPx = st.indentPx;
  }
  return out;
}

interface TextBodyDefaults {
  fallbackFontSizePt: number;
  fallbackColor: string;
  fallbackAlign?: PPTXTextParagraph['align'];
  fallbackBold?: boolean;
  fallbackFontFamily?: string;
  fallbackVerticalAlign?: 'top' | 'middle' | 'bottom';
  fallbackPaddingPx?: { top: number; right: number; bottom: number; left: number };
  masterStyleMap?: LevelStyleMap;
  masterPhStyleMap?: LevelStyleMap;
  layoutPhStyleMap?: LevelStyleMap;
}

function parseTextBody(
  txBody: Element | null,
  themeInfo: ThemeInfo,
  defaults: TextBodyDefaults
): {
  paragraphs: PPTXTextParagraph[];
  verticalAlign: 'top' | 'middle' | 'bottom';
  paddingPx: { top: number; right: number; bottom: number; left: number };
  wordWrap: boolean;
} {
  const defaultPad = defaults.fallbackPaddingPx || { top: 4, right: 7, bottom: 4, left: 7 };
  const empty = {
    paragraphs: [],
    verticalAlign: defaults.fallbackVerticalAlign || ('top' as const),
    paddingPx: defaultPad,
    wordWrap: true
  };
  if (!txBody) return empty;

  const { colors, fonts } = themeInfo;
  const bodyPr = findDirectChild(txBody, 'bodyPr');

  const anchorAttr = bodyPr?.getAttribute('anchor');
  const verticalAlign: 'top' | 'middle' | 'bottom' =
    anchorAttr === 'ctr'
      ? 'middle'
      : anchorAttr === 'b'
      ? 'bottom'
      : anchorAttr === 't'
      ? 'top'
      : defaults.fallbackVerticalAlign || 'top';

  const pxFromEmuAttr = (attr: string | null, fallback: number) =>
    attr !== null ? Math.max(0, Math.round(parseInt(attr, 10) / EMU_PER_PT)) : fallback;

  const paddingPx = {
    top: pxFromEmuAttr(bodyPr?.getAttribute('tIns') ?? null, defaultPad.top),
    right: pxFromEmuAttr(bodyPr?.getAttribute('rIns') ?? null, defaultPad.right),
    bottom: pxFromEmuAttr(bodyPr?.getAttribute('bIns') ?? null, defaultPad.bottom),
    left: pxFromEmuAttr(bodyPr?.getAttribute('lIns') ?? null, defaultPad.left)
  };

  const wordWrap = bodyPr?.getAttribute('wrap') !== 'none';

  // PowerPoint Auto-fit shrink scaling (<a:normAutofit fontScale="80000" lnSpcReduction="10000"/>)
  const normAutofit = bodyPr ? findDirectChild(bodyPr, 'normAutofit') : null;
  const fontScale = normAutofit?.getAttribute('fontScale')
    ? parseInt(normAutofit.getAttribute('fontScale')!, 10) / 100000
    : 1;
  const lnSpcReduction = normAutofit?.getAttribute('lnSpcReduction')
    ? parseInt(normAutofit.getAttribute('lnSpcReduction')!, 10) / 100000
    : 0;

  const shapeLstStyleMap = parseLevelStyleMap(findDirectChild(txBody, 'lstStyle'), themeInfo);
  const pNodes = findDirectChildren(txBody, 'p');
  const paragraphs: PPTXTextParagraph[] = [];

  for (const pNode of pNodes) {
    const pPr = findDirectChild(pNode, 'pPr');
    const level = pPr?.getAttribute('lvl') ? Math.max(0, Math.min(8, parseInt(pPr.getAttribute('lvl')!, 10))) : 0;

    // Cascade: Master txStyles -> Master ph lstStyle -> Layout ph lstStyle -> Shape lstStyle -> Paragraph pPr
    const pOwnStyle = parsePPrStyle(pPr, themeInfo);
    const mergedLvlStyle = mergeLevelStyles(
      defaults.masterStyleMap?.get(-1),
      defaults.masterStyleMap?.get(level),
      defaults.masterPhStyleMap?.get(-1),
      defaults.masterPhStyleMap?.get(level),
      defaults.layoutPhStyleMap?.get(-1),
      defaults.layoutPhStyleMap?.get(level),
      shapeLstStyleMap.get(-1),
      shapeLstStyleMap.get(level),
      pOwnStyle
    );

    const pFontSizePt = (mergedLvlStyle.fontSizePt || defaults.fallbackFontSizePt) * fontScale;
    const pBold = mergedLvlStyle.bold ?? defaults.fallbackBold ?? false;
    const pItalic = mergedLvlStyle.italic ?? false;
    const pColor = mergedLvlStyle.color || defaults.fallbackColor;
    const pFontFamily = mergedLvlStyle.fontFamily || defaults.fallbackFontFamily;

    const runs: PPTXTextRun[] = [];
    for (let c = 0; c < pNode.children.length; c++) {
      const ch = pNode.children[c];
      const tag = getLocalName(ch);

      if (tag === 'r' || tag === 'fld') {
        const rPr = findDirectChild(ch, 'rPr');
        const tNode = findDirectChild(ch, 't');
        const text = tNode?.textContent ?? '';
        if (text === '') continue;

        const szAttr = rPr?.getAttribute('sz');
        const runFontSizePt = (szAttr ? parseInt(szAttr, 10) / 100 : pFontSizePt) * (szAttr ? fontScale : 1);

        const bAttr = rPr?.getAttribute('b');
        const bold = bAttr !== null ? bAttr === '1' || bAttr === 'true' : pBold;
        const iAttr = rPr?.getAttribute('i');
        const italic = iAttr !== null ? iAttr === '1' || iAttr === 'true' : pItalic;
        const uAttr = rPr?.getAttribute('u');
        const underline = Boolean(uAttr && uAttr !== 'none');
        const strikeAttr = rPr?.getAttribute('strike');
        const strike = Boolean(strikeAttr && strikeAttr !== 'noStrike');

        const rColor = parseColorFromNode(findDirectChild(rPr, 'solidFill'), colors) || pColor;
        const highlightColor = parseColorFromNode(findDirectChild(rPr, 'highlight'), colors);

        const cs = findDirectChild(rPr, 'cs');
        const latin = findDirectChild(rPr, 'latin');
        const ea = findDirectChild(rPr, 'ea');
        const fontFamily =
          resolveTypeface(
            cs?.getAttribute('typeface') || latin?.getAttribute('typeface') || ea?.getAttribute('typeface'),
            fonts
          ) || pFontFamily;

        runs.push({
          text,
          bold,
          italic,
          underline,
          strike,
          fontSizePt: runFontSizePt,
          color: rColor,
          highlightColor,
          fontFamily
        });
      } else if (tag === 'br') {
        runs.push({ text: '\n', fontSizePt: pFontSizePt });
      } else if (tag === 'AlternateContent' || tag === 'm' || tag === 'oMathPara' || tag === 'oMath') {
        const mathRoot =
          tag === 'oMathPara' || tag === 'oMath'
            ? ch
            : findFirstDescendant(ch, 'oMathPara') || findFirstDescendant(ch, 'oMath');
        if (mathRoot) {
          const mathTxt = extractOfficeMathText(mathRoot).trim();
          if (mathTxt) {
            runs.push({
              text: mathTxt,
              bold: pBold,
              fontSizePt: pFontSizePt,
              color: pColor,
              fontFamily: pFontFamily
            });
          }
        }
      }
    }

    const endParaRPr = findDirectChild(pNode, 'endParaRPr');
    const endParaSz = endParaRPr?.getAttribute('sz')
      ? (parseInt(endParaRPr.getAttribute('sz')!, 10) / 100) * fontScale
      : pFontSizePt;

    const combinedText = runs.map(r => r.text).join('');
    const detectedRtl =
      mergedLvlStyle.rtl !== undefined
        ? mergedLvlStyle.rtl
        : isArabicText(combinedText) || bodyPr?.getAttribute('rtlCol') === '1';

    const align =
      mergedLvlStyle.align ||
      defaults.fallbackAlign ||
      (detectedRtl ? 'right' : 'left');

    const baseLineHeight = mergedLvlStyle.lineHeight ?? 1.15;
    const effectiveLineHeight = Math.max(0.9, baseLineHeight - lnSpcReduction);

    if (runs.length === 0) {
      paragraphs.push({
        runs: [],
        align,
        rtl: detectedRtl,
        isEmptySpacer: true,
        spacerHeightPt: Math.max(6, Math.round(endParaSz * effectiveLineHeight)),
        spaceBeforePt: mergedLvlStyle.spaceBeforePt,
        spaceAfterPt: mergedLvlStyle.spaceAfterPt
      });
      continue;
    }

    const isBullet = mergedLvlStyle.bulletMode === 'char' || mergedLvlStyle.bulletMode === 'autoNum';
    const bulletAutoNum = mergedLvlStyle.bulletMode === 'autoNum';
    const bulletChar = mergedLvlStyle.bulletChar || '•';

    paragraphs.push({
      runs,
      align,
      rtl: detectedRtl,
      isBullet,
      bulletChar,
      bulletAutoNum,
      bulletColor: mergedLvlStyle.bulletColor,
      bulletSizePct: mergedLvlStyle.bulletSizePct,
      level,
      spaceBeforePt: mergedLvlStyle.spaceBeforePt,
      spaceAfterPt: mergedLvlStyle.spaceAfterPt,
      lineHeight: effectiveLineHeight,
      marginLeftPx: mergedLvlStyle.marginLeftPx,
      indentPx: mergedLvlStyle.indentPx
    });
  }

  // Trim trailing empty spacer paragraphs so vertical alignment (ctr/b) isn't pushed up by trailing blank <a:p/>
  while (paragraphs.length > 0 && paragraphs[paragraphs.length - 1].isEmptySpacer) {
    paragraphs.pop();
  }

  return { paragraphs, verticalAlign, paddingPx, wordWrap };
}

// ============================================================================
// BACKGROUND PARSER (bgPr + bgRef with theme bgFillStyleLst)
// ============================================================================

async function parseBackground(
  rootDoc: Document,
  rels: Map<string, { type: string; target: string }>,
  zip: JSZip,
  themeInfo: ThemeInfo
): Promise<PPTXSlideBackground | undefined> {
  const cSld = findFirstDescendant(rootDoc.documentElement, 'cSld');
  const bg = findDirectChild(cSld, 'bg');
  if (!bg) return undefined;

  const bgPr = findDirectChild(bg, 'bgPr');
  if (bgPr) {
    const blipFill = findDirectChild(bgPr, 'blipFill');
    if (blipFill) {
      const { imageSrc } = await resolveBlipFillImage(blipFill, rels, zip);
      if (imageSrc) return { imageSrc };
    }

    const fill = parseFillFromContainer(bgPr, themeInfo.colors);
    if (fill.fillGradient) return { gradient: fill.fillGradient, color: fill.fillColor };
    if (fill.fillColor) return { color: fill.fillColor };
  }

  const bgRef = findDirectChild(bg, 'bgRef');
  if (bgRef) {
    const idx = parseInt(bgRef.getAttribute('idx') || '0', 10);
    const phClr = parseColorFromNode(bgRef, themeInfo.colors);
    let fill: ParsedFillResult = {};

    if (idx >= 1001 && themeInfo.bgFillStyleNodes[idx - 1001]) {
      const styleEl = themeInfo.bgFillStyleNodes[idx - 1001];
      if (getLocalName(styleEl) === 'blipFill') {
        const { imageSrc } = await resolveBlipFillImage(styleEl, rels, zip);
        if (imageSrc) return { imageSrc };
      }
      fill = parseDirectFillNode(styleEl, themeInfo.colors, phClr);
    } else if (idx >= 1 && themeInfo.fillStyleNodes[idx - 1]) {
      fill = parseDirectFillNode(themeInfo.fillStyleNodes[idx - 1], themeInfo.colors, phClr);
    }

    if (fill.fillGradient) return { gradient: fill.fillGradient, color: fill.fillColor || phClr };
    if (fill.fillColor) return { color: fill.fillColor };
    if (phClr) return { color: phClr };
  }

  return undefined;
}

// ============================================================================
// TABLE STYLES PARSER (ppt/tableStyles.xml)
// ============================================================================

interface TablePartStyle {
  fillColor?: string;
  textColor?: string;
  bold?: boolean;
  borderTop?: string;
  borderRight?: string;
  borderBottom?: string;
  borderLeft?: string;
}

interface ParsedTableStyle {
  wholeTbl?: TablePartStyle;
  band1H?: TablePartStyle;
  band2H?: TablePartStyle;
  firstRow?: TablePartStyle;
  lastRow?: TablePartStyle;
  firstCol?: TablePartStyle;
  lastCol?: TablePartStyle;
}

function parseTableBorderSide(sideNode: Element | null, theme: ThemeColors): string | undefined {
  if (!sideNode) return undefined;
  const ln = findDirectChild(sideNode, 'ln');
  if (!ln) return undefined;
  if (findDirectChild(ln, 'noFill')) return 'none';
  const color = parseColorFromNode(findDirectChild(ln, 'solidFill'), theme);
  if (!color) return undefined;
  const wAttr = ln.getAttribute('w');
  const px = wAttr ? Math.max(1, Math.round(parseInt(wAttr, 10) / EMU_PER_PT)) : 1;
  return `${px}px solid ${color}`;
}

function parseTablePartStyle(partNode: Element | null, theme: ThemeColors): TablePartStyle | undefined {
  if (!partNode) return undefined;
  const res: TablePartStyle = {};

  const tcTxStyle = findDirectChild(partNode, 'tcTxStyle');
  if (tcTxStyle) {
    if (tcTxStyle.getAttribute('b') === 'on') res.bold = true;
    const clr = parseColorFromNode(tcTxStyle, theme);
    if (clr) res.textColor = clr;
  }

  const tcStyle = findDirectChild(partNode, 'tcStyle');
  if (tcStyle) {
    const fillNode = findDirectChild(tcStyle, 'fill');
    if (fillNode) {
      const parsedFill = parseFillFromContainer(fillNode, theme);
      if (parsedFill.fillColor) res.fillColor = parsedFill.fillColor;
    }
    const tcBdr = findDirectChild(tcStyle, 'tcBdr');
    if (tcBdr) {
      res.borderTop = parseTableBorderSide(findDirectChild(tcBdr, 'top'), theme);
      res.borderBottom = parseTableBorderSide(findDirectChild(tcBdr, 'bottom'), theme);
      res.borderLeft = parseTableBorderSide(findDirectChild(tcBdr, 'left'), theme);
      res.borderRight = parseTableBorderSide(findDirectChild(tcBdr, 'right'), theme);
      const insideH = parseTableBorderSide(findDirectChild(tcBdr, 'insideH'), theme);
      const insideV = parseTableBorderSide(findDirectChild(tcBdr, 'insideV'), theme);
      if (!res.borderTop && insideH) res.borderTop = insideH;
      if (!res.borderBottom && insideH) res.borderBottom = insideH;
      if (!res.borderLeft && insideV) res.borderLeft = insideV;
      if (!res.borderRight && insideV) res.borderRight = insideV;
    }
  }

  return res;
}

async function parseTableStylesXml(zip: JSZip, theme: ThemeColors): Promise<Map<string, ParsedTableStyle>> {
  const map = new Map<string, ParsedTableStyle>();
  const str = await zip.file('ppt/tableStyles.xml')?.async('string');
  if (!str) return map;

  const doc = new DOMParser().parseFromString(str, 'application/xml');
  const styles = findDirectChildren(doc.documentElement, 'tblStyle');
  for (const st of styles) {
    const styleId = st.getAttribute('styleId');
    if (!styleId) continue;
    map.set(styleId, {
      wholeTbl: parseTablePartStyle(findDirectChild(st, 'wholeTbl'), theme),
      band1H: parseTablePartStyle(findDirectChild(st, 'band1H'), theme),
      band2H: parseTablePartStyle(findDirectChild(st, 'band2H'), theme),
      firstRow: parseTablePartStyle(findDirectChild(st, 'firstRow'), theme),
      lastRow: parseTablePartStyle(findDirectChild(st, 'lastRow'), theme),
      firstCol: parseTablePartStyle(findDirectChild(st, 'firstCol'), theme),
      lastCol: parseTablePartStyle(findDirectChild(st, 'lastCol'), theme)
    });
  }
  return map;
}

// ============================================================================
// CHART XML PARSER (ppt/charts/chart*.xml -> SVG ChartData)
// ============================================================================

function parseChartXml(xmlStr: string, theme: ThemeColors): PPTXChartData | null {
  const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
  const root = doc.documentElement;
  const chartNode = findDirectChild(root, 'chart');
  if (!chartNode) return null;

  // Chart Title
  let title = '';
  const titleNode = findDirectChild(chartNode, 'title');
  if (titleNode) {
    const tNodes = findAllDescendants(titleNode, 't');
    title = tNodes.map(t => t.textContent || '').join('').trim();
  }

  const plotArea = findDirectChild(chartNode, 'plotArea');
  if (!plotArea) return null;

  let chartEl: Element | null = null;
  let chartType: PPTXChartData['chartType'] = 'column';

  const barChart = findDirectChild(plotArea, 'barChart') || findDirectChild(plotArea, 'bar3DChart');
  const lineChart = findDirectChild(plotArea, 'lineChart') || findDirectChild(plotArea, 'areaChart');
  const pieChart = findDirectChild(plotArea, 'pieChart') || findDirectChild(plotArea, 'pie3DChart');
  const doughnutChart = findDirectChild(plotArea, 'doughnutChart');

  if (barChart) {
    chartEl = barChart;
    const barDir = findDirectChild(barChart, 'barDir')?.getAttribute('val');
    chartType = barDir === 'bar' ? 'bar' : 'column';
  } else if (pieChart) {
    chartEl = pieChart;
    chartType = 'pie';
  } else if (doughnutChart) {
    chartEl = doughnutChart;
    chartType = 'doughnut';
  } else if (lineChart) {
    chartEl = lineChart;
    chartType = 'line';
  }

  if (!chartEl) return null;

  const serNodes = findDirectChildren(chartEl, 'ser');
  if (serNodes.length === 0) return null;

  let categories: string[] = [];
  const palette = [
    theme.accent1 || '#4472c4',
    theme.accent2 || '#ed7d31',
    theme.accent3 || '#a5a5a5',
    theme.accent4 || '#ffc000',
    theme.accent5 || '#5b9bd5',
    theme.accent6 || '#70ad47'
  ];

  const series: PPTXChartSeries[] = [];

  for (let sIdx = 0; sIdx < serNodes.length; sIdx++) {
    const ser = serNodes[sIdx];
    const tx = findDirectChild(ser, 'tx');
    const serName = findFirstDescendant(tx, 'v')?.textContent?.trim() || `سلسلة ${sIdx + 1}`;

    if (categories.length === 0) {
      const cat = findDirectChild(ser, 'cat');
      if (cat) {
        const pts = findAllDescendants(cat, 'pt');
        categories = pts.map(p => findFirstDescendant(p, 'v')?.textContent?.trim() || '');
      }
    }

    const valNode = findDirectChild(ser, 'val');
    const valPts = valNode ? findAllDescendants(valNode, 'pt') : [];
    const values = valPts.map(p => {
      const n = parseFloat(findFirstDescendant(p, 'v')?.textContent || '0');
      return Number.isFinite(n) ? n : 0;
    });

    const spPr = findDirectChild(ser, 'spPr');
    const fill = parseFillFromContainer(spPr, theme);
    const color = fill.fillColor || palette[sIdx % palette.length];

    if (values.length > 0) {
      series.push({ name: serName, color, values });
    }
  }

  if (series.length === 0) return null;
  if (categories.length === 0) {
    categories = series[0].values.map((_, idx) => `${idx + 1}`);
  }

  return { chartType, title: title || undefined, categories, series };
}

// ============================================================================
// SHAPE TREE PARSER (sp, pic, cxnSp, graphicFrame, grpSp, mc:AlternateContent)
// ============================================================================

interface LayoutPlaceholderInfo {
  rect: BoxRect | null;
  spPr?: Element | null;
  style?: Element | null;
  verticalAlign?: 'top' | 'middle' | 'bottom';
  paddingPx?: { top: number; right: number; bottom: number; left: number };
  lstStyleMap: LevelStyleMap;
}

interface MasterTxStyles {
  titleStyle: LevelStyleMap;
  bodyStyle: LevelStyleMap;
  otherStyle: LevelStyleMap;
}

interface ParseShapeTreeContext {
  rels: Map<string, { type: string; target: string }>;
  zip: JSZip;
  themeInfo: ThemeInfo;
  slideWEmu: number;
  slideHEmu: number;
  slideWidthPt: number;
  slideHeightPt: number;
  placeholderMap: Map<string, LayoutPlaceholderInfo>;
  masterPhMap: Map<string, LayoutPlaceholderInfo>;
  masterTxStyles?: MasterTxStyles;
  tableStyles: Map<string, ParsedTableStyle>;
  onlyNonPlaceholders?: boolean;
  diagramCounter?: { index: number; paths: string[] };
  slideNumberValue?: number;
}

async function parseShapeTree(
  spTree: Element | null,
  ctx: ParseShapeTreeContext,
  groupOffset?: {
    xOffsetEmu: number;
    yOffsetEmu: number;
    scaleX: number;
    scaleY: number;
  },
  customCoordBounds?: { minX: number; minY: number; maxX: number; maxY: number; targetRect: BoxRect }
): Promise<PPTXVisualElement[]> {
  if (!spTree) return [];
  const elements: PPTXVisualElement[] = [];
  const { themeInfo, slideWEmu, slideHEmu, slideWidthPt, slideHeightPt } = ctx;
  const theme = themeInfo.colors;

  const toPctBox = (rect: BoxRect) => {
    let x = rect.xEmu;
    let y = rect.yEmu;
    let w = rect.wEmu;
    let h = rect.hEmu;

    if (groupOffset) {
      x = groupOffset.xOffsetEmu + x * groupOffset.scaleX;
      y = groupOffset.yOffsetEmu + y * groupOffset.scaleY;
      w = w * groupOffset.scaleX;
      h = h * groupOffset.scaleY;
    }

    if (customCoordBounds) {
      const bw = Math.max(1, customCoordBounds.maxX - customCoordBounds.minX);
      const bh = Math.max(1, customCoordBounds.maxY - customCoordBounds.minY);
      x = customCoordBounds.targetRect.xEmu + ((x - customCoordBounds.minX) / bw) * customCoordBounds.targetRect.wEmu;
      y = customCoordBounds.targetRect.yEmu + ((y - customCoordBounds.minY) / bh) * customCoordBounds.targetRect.hEmu;
      w = (w / bw) * customCoordBounds.targetRect.wEmu;
      h = (h / bh) * customCoordBounds.targetRect.hEmu;
    }

    return {
      x: (x / slideWEmu) * 100,
      y: (y / slideHEmu) * 100,
      w: (w / slideWEmu) * 100,
      h: (h / slideHEmu) * 100
    };
  };

  for (let i = 0; i < spTree.children.length; i++) {
    const node = spTree.children[i];
    const tag = getLocalName(node);

    // 0. <mc:AlternateContent> (Choice -> Fallback)
    if (tag === 'AlternateContent') {
      const choice = findDirectChild(node, 'Choice');
      const fallback = findDirectChild(node, 'Fallback');
      let parsedFromChoice: PPTXVisualElement[] = [];
      if (choice) {
        parsedFromChoice = await parseShapeTree(choice, ctx, groupOffset, customCoordBounds);
      }
      if (parsedFromChoice.length > 0) {
        elements.push(...parsedFromChoice);
      } else if (fallback) {
        const parsedFallback = await parseShapeTree(fallback, ctx, groupOffset, customCoordBounds);
        elements.push(...parsedFallback);
      }
      continue;
    }

    // 1. SHAPE / TEXTBOX (p:sp or dsp:sp)
    if (tag === 'sp') {
      const nvSpPr = findDirectChild(node, 'nvSpPr');
      const nvPr = findDirectChild(nvSpPr, 'nvPr');
      const ph = findDirectChild(nvPr, 'ph');
      const phType = ph?.getAttribute('type') || '';
      const phIdx = ph?.getAttribute('idx') || '';
      const isPlaceholder = Boolean(ph);

      if (ctx.onlyNonPlaceholders && isPlaceholder) continue;

      const spPr = findDirectChild(node, 'spPr');
      let rect = parseXfrm(spPr);

      const layoutPh: LayoutPlaceholderInfo | undefined =
        (phType ? ctx.placeholderMap.get(phType) : undefined) ||
        (phIdx ? ctx.placeholderMap.get(`idx_${phIdx}`) : undefined);
      const masterPh: LayoutPlaceholderInfo | undefined =
        (phType ? ctx.masterPhMap.get(phType) : undefined) ||
        (phIdx ? ctx.masterPhMap.get(`idx_${phIdx}`) : undefined);

      if (!rect) rect = layoutPh?.rect || masterPh?.rect || null;
      if (!rect || rect.wEmu <= 0 || rect.hEmu <= 0) continue;

      const box = toPctBox(rect);
      const customGeom =
        parseCustomGeometry(spPr) ||
        parseCustomGeometry(layoutPh?.spPr ?? null) ||
        parseCustomGeometry(masterPh?.spPr ?? null);
      const prstGeom =
        findDirectChild(spPr, 'prstGeom') ||
        findDirectChild(layoutPh?.spPr ?? null, 'prstGeom') ||
        findDirectChild(masterPh?.spPr ?? null, 'prstGeom');
      const shapeType = customGeom ? 'custom' : prstGeom?.getAttribute('prst') || 'rect';

      let cornerRadiusPx: number | undefined;
      let cornerRadiusPct: number | undefined;
      if (shapeType === 'roundRect' || shapeType === 'round1Rect' || shapeType === 'round2SameRect') {
        const avLst = findDirectChild(prstGeom, 'avLst');
        const gd = findDirectChild(avLst, 'gd');
        const fmla = gd?.getAttribute('fmla') || '';
        const match = fmla.match(/val\s+(\d+)/);
        const adj = match ? parseInt(match[1], 10) : 16667;
        const boxWPx = (box.w / 100) * slideWidthPt;
        const boxHPx = (box.h / 100) * slideHeightPt;
        const minSide = Math.min(boxWPx, boxHPx);
        cornerRadiusPx = Math.max(0, Math.round((adj / 100000) * minSide));
        cornerRadiusPct = Math.min(50, Math.round((adj / 50000) * 50));
      }

      // Check image fill inside shape (<p:spPr><a:blipFill>...)
      const shapeBlipFill = findDirectChild(spPr, 'blipFill') || findDirectChild(layoutPh?.spPr ?? null, 'blipFill');
      const { imageSrc, imageCrop, imageOpacity } = await resolveBlipFillImage(shapeBlipFill, ctx.rels, ctx.zip);

      // Fill cascade: spPr -> layoutPh.spPr -> masterPh.spPr -> p:style fillRef
      const styleNode = findDirectChild(node, 'style') || layoutPh?.style || masterPh?.style || null;
      const parsedStyle = parseShapeStyleNode(styleNode, themeInfo);

      const spPrFill = parseFillFromContainer(spPr, theme);
      const layoutFill = !spPrFill.explicitNoFill && !spPrFill.fillColor && !spPrFill.fillGradient
        ? parseFillFromContainer(layoutPh?.spPr ?? null, theme)
        : {};
      const masterFill =
        !spPrFill.explicitNoFill &&
        !spPrFill.fillColor &&
        !spPrFill.fillGradient &&
        !layoutFill.explicitNoFill &&
        !layoutFill.fillColor &&
        !layoutFill.fillGradient
          ? parseFillFromContainer(masterPh?.spPr ?? null, theme)
          : {};

      const resolvedFill = spPrFill.explicitNoFill
        ? {}
        : spPrFill.fillColor || spPrFill.fillGradient
        ? spPrFill
        : layoutFill.explicitNoFill
        ? {}
        : layoutFill.fillColor || layoutFill.fillGradient
        ? layoutFill
        : masterFill.explicitNoFill
        ? {}
        : masterFill.fillColor || masterFill.fillGradient
        ? masterFill
        : parsedStyle.fill.explicitNoFill
        ? {}
        : parsedStyle.fill;

      // Stroke cascade: spPr -> layoutPh.spPr -> p:style lnRef
      const spPrStroke = parseStroke(spPr, theme);
      const layoutStroke =
        !spPrStroke.explicitNoStroke && !spPrStroke.strokeColor
          ? parseStroke(layoutPh?.spPr ?? null, theme)
          : {};
      const resolvedStroke = spPrStroke.explicitNoStroke
        ? {}
        : spPrStroke.strokeColor
        ? spPrStroke
        : layoutStroke.explicitNoStroke
        ? {}
        : layoutStroke.strokeColor
        ? layoutStroke
        : parsedStyle.stroke.explicitNoStroke
        ? {}
        : parsedStyle.stroke;

      // Typography & Master txStyles cascade
      const isTitlePh = phType === 'title' || phType === 'ctrTitle';
      const isBodyPh = phType === 'body' || phType === 'subTitle' || phType === 'obj';
      const masterStyleMap = isTitlePh
        ? ctx.masterTxStyles?.titleStyle
        : isBodyPh
        ? ctx.masterTxStyles?.bodyStyle
        : !isPlaceholder
        ? ctx.masterTxStyles?.otherStyle
        : ctx.masterTxStyles?.bodyStyle;

      const defaultSz = isTitlePh ? 32 : phType === 'subTitle' ? 20 : 18;
      // If shape has a dark solid fill & fontRef color is provided, fontRef color wins over generic dark fallback!
      const effectiveFillBg = resolvedFill.fillColor || resolvedFill.fillGradientStops?.[0]?.color;
      const smartContrastColor =
        parsedStyle.fontColor ||
        (effectiveFillBg && isColorDark(effectiveFillBg) ? '#ffffff' : theme.tx1 || '#1e293b');

      const txBody = findDirectChild(node, 'txBody');
      const { paragraphs, verticalAlign, paddingPx, wordWrap } = parseTextBody(txBody, themeInfo, {
        fallbackFontSizePt: defaultSz,
        fallbackColor: smartContrastColor,
        fallbackAlign: phType === 'ctrTitle' || phType === 'subTitle' ? 'center' : undefined,
        fallbackBold: isTitlePh ? true : undefined,
        fallbackFontFamily:
          parsedStyle.fontIdx === 'major'
            ? themeInfo.fonts.majorCs || themeInfo.fonts.majorLatin
            : themeInfo.fonts.minorCs || themeInfo.fonts.minorLatin,
        fallbackVerticalAlign: layoutPh?.verticalAlign || masterPh?.verticalAlign,
        fallbackPaddingPx: layoutPh?.paddingPx || masterPh?.paddingPx,
        masterStyleMap,
        masterPhStyleMap: masterPh?.lstStyleMap,
        layoutPhStyleMap: layoutPh?.lstStyleMap
      });

      // Replace auto slide number field placeholder if empty / placeholder text
      if (phType === 'sldNum' && ctx.slideNumberValue && paragraphs.length === 0) {
        continue;
      }
      if ((phType === 'dt' || phType === 'ftr') && paragraphs.length === 0) {
        continue;
      }

      const hasVisual = Boolean(
        resolvedFill.fillColor ||
          resolvedFill.fillGradient ||
          resolvedStroke.strokeColor ||
          imageSrc ||
          paragraphs.some(p => !p.isEmptySpacer)
      );
      if (!hasVisual) continue;

      elements.push({
        id: `sp_${i}_${Math.random().toString(36).slice(2, 7)}`,
        kind: 'shape',
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        rotation: rect.rotDeg,
        flipH: rect.flipH,
        flipV: rect.flipV,
        shapeType,
        customPathD: customGeom?.pathD,
        customPathViewBox: customGeom?.viewBox,
        cornerRadiusPx,
        cornerRadiusPct,
        fillColor: resolvedFill.fillColor,
        fillGradient: resolvedFill.fillGradient,
        fillGradientStops: resolvedFill.fillGradientStops,
        fillGradientAngle: resolvedFill.fillGradientAngle,
        fillGradientType: resolvedFill.fillGradientType,
        strokeColor: resolvedStroke.strokeColor,
        strokeWidthPx: resolvedStroke.strokeWidthPx,
        strokeDash: resolvedStroke.strokeDash,
        shadow: parsedStyle.shadow || Boolean(findDirectChild(findDirectChild(spPr, 'effectLst'), 'outerShdw')),
        imageSrc,
        imageCrop,
        imageOpacity,
        paragraphs,
        verticalAlign,
        paddingPx,
        wordWrap
      });
    }

    // 2. PICTURE (p:pic or dsp:pic)
    else if (tag === 'pic') {
      const nvPicPr = findDirectChild(node, 'nvPicPr');
      const nvPr = findDirectChild(nvPicPr, 'nvPr');
      const ph = findDirectChild(nvPr, 'ph');
      if (ctx.onlyNonPlaceholders && ph) continue;

      const spPr = findDirectChild(node, 'spPr');
      let rect = parseXfrm(spPr);
      if (!rect && ph) {
        const phType = ph.getAttribute('type') || '';
        const phIdx = ph.getAttribute('idx') || '';
        rect =
          (phType ? ctx.placeholderMap.get(phType)?.rect : null) ||
          (phIdx ? ctx.placeholderMap.get(`idx_${phIdx}`)?.rect : null) ||
          null;
      }
      if (!rect || rect.wEmu <= 0 || rect.hEmu <= 0) continue;

      const blipFill = findDirectChild(node, 'blipFill');
      const { imageSrc, imageCrop, imageOpacity } = await resolveBlipFillImage(blipFill, ctx.rels, ctx.zip);
      if (!imageSrc) continue;

      const box = toPctBox(rect);
      const prstGeom = findDirectChild(spPr, 'prstGeom');
      const shapeType = prstGeom?.getAttribute('prst') || 'rect';
      const { strokeColor, strokeWidthPx } = parseStroke(spPr, theme);

      elements.push({
        id: `pic_${i}_${Math.random().toString(36).slice(2, 7)}`,
        kind: 'image',
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        rotation: rect.rotDeg,
        flipH: rect.flipH,
        flipV: rect.flipV,
        shapeType,
        imageSrc,
        imageCrop,
        imageOpacity,
        strokeColor,
        strokeWidthPx
      });
    }

    // 3. CONNECTOR / LINE (p:cxnSp)
    else if (tag === 'cxnSp') {
      const nvCxnSpPr = findDirectChild(node, 'nvCxnSpPr');
      const nvPr = findDirectChild(nvCxnSpPr, 'nvPr');
      const ph = findDirectChild(nvPr, 'ph');
      if (ctx.onlyNonPlaceholders && ph) continue;
      const spPr = findDirectChild(node, 'spPr');
      const rect = parseXfrm(spPr);
      if (!rect) continue;

      const box = toPctBox(rect);
      const styleNode = findDirectChild(node, 'style');
      const parsedStyle = parseShapeStyleNode(styleNode, themeInfo);
      const spPrStroke = parseStroke(spPr, theme);
      const strokeColor = spPrStroke.explicitNoStroke
        ? undefined
        : spPrStroke.strokeColor || parsedStyle.stroke.strokeColor || '#334155';
      const strokeWidthPx = spPrStroke.strokeWidthPx || parsedStyle.stroke.strokeWidthPx || 1.5;
      const strokeDash = spPrStroke.strokeDash || parsedStyle.stroke.strokeDash;

      const ln = findDirectChild(spPr, 'ln');
      const headEnd = findDirectChild(ln, 'headEnd');
      const tailEnd = findDirectChild(ln, 'tailEnd');

      const isHoriz = rect.hEmu <= EMU_PER_PT * 2 && rect.wEmu > EMU_PER_PT * 2;
      const isVert = rect.wEmu <= EMU_PER_PT * 2 && rect.hEmu > EMU_PER_PT * 2;
      let connectorPath: PPTXVisualElement['connectorPath'] = 'diag_tl_br';
      if (isHoriz) connectorPath = 'h';
      else if (isVert) connectorPath = 'v';
      else if (rect.flipH !== rect.flipV) connectorPath = 'diag_bl_tr';

      elements.push({
        id: `cxn_${i}_${Math.random().toString(36).slice(2, 7)}`,
        kind: 'connector',
        x: box.x,
        y: box.y,
        w: Math.max(0.6, box.w),
        h: Math.max(0.6, box.h),
        rotation: rect.rotDeg,
        flipH: isHoriz || isVert ? rect.flipH : false,
        flipV: isHoriz || isVert ? rect.flipV : false,
        connectorPath,
        strokeColor,
        strokeWidthPx,
        strokeDash,
        headEnd: Boolean(headEnd && headEnd.getAttribute('type') && headEnd.getAttribute('type') !== 'none'),
        tailEnd: Boolean(tailEnd && tailEnd.getAttribute('type') && tailEnd.getAttribute('type') !== 'none')
      });
    }

    // 4. GRAPHIC FRAME: TABLES, SMARTART DIAGRAMS, & CHARTS (p:graphicFrame)
    else if (tag === 'graphicFrame') {
      if (ctx.onlyNonPlaceholders) continue;
      const xfrm = findDirectChild(node, 'xfrm');
      let rect: BoxRect | null = null;
      if (xfrm) {
        const off = findDirectChild(xfrm, 'off');
        const ext = findDirectChild(xfrm, 'ext');
        if (off && ext) {
          rect = {
            xEmu: parseInt(off.getAttribute('x') || '0', 10),
            yEmu: parseInt(off.getAttribute('y') || '0', 10),
            wEmu: parseInt(ext.getAttribute('cx') || '0', 10),
            hEmu: parseInt(ext.getAttribute('cy') || '0', 10),
            rotDeg: xfrm.getAttribute('rot') ? parseInt(xfrm.getAttribute('rot')!, 10) / 60000 : 0,
            flipH: xfrm.getAttribute('flipH') === '1',
            flipV: xfrm.getAttribute('flipV') === '1'
          };
        }
      }
      if (!rect || rect.wEmu <= 0 || rect.hEmu <= 0) continue;
      const box = toPctBox(rect);

      // 4A. TABLE (<a:tbl>)
      const tblNode = findFirstDescendant(node, 'tbl');
      if (tblNode) {
        const tblPr = findDirectChild(tblNode, 'tblPr');
        const styleId = findDirectChild(tblPr, 'tableStyleId')?.textContent?.trim() || '';
        const tblStyle = styleId ? ctx.tableStyles.get(styleId) : undefined;
        const useFirstRow = tblPr?.getAttribute('firstRow') === '1';
        const useLastRow = tblPr?.getAttribute('lastRow') === '1';
        const useFirstCol = tblPr?.getAttribute('firstCol') === '1';
        const useLastCol = tblPr?.getAttribute('lastCol') === '1';
        const useBandRow = tblPr?.getAttribute('bandRow') === '1';

        const tblGrid = findDirectChild(tblNode, 'tblGrid');
        const gridCols = findDirectChildren(tblGrid, 'gridCol');
        const rawColWs = gridCols.map(c => Math.max(1, parseInt(c.getAttribute('w') || '100000', 10)));
        const totalColW = rawColWs.reduce((a, b) => a + b, 0) || 1;
        const tableColWidthsPct = rawColWs.map(w => (w / totalColW) * 100);

        const trNodes = findDirectChildren(tblNode, 'tr');
        const totalRowH = trNodes.reduce((sum, tr) => sum + Math.max(1, parseInt(tr.getAttribute('h') || '370840', 10)), 0) || 1;
        const tableRowHeightsPct = trNodes.map(
          tr => (Math.max(1, parseInt(tr.getAttribute('h') || '370840', 10)) / totalRowH) * 100
        );

        const tableRows: PPTXTableCell[][] = [];
        for (let rIdx = 0; rIdx < trNodes.length; rIdx++) {
          const tcNodes = findDirectChildren(trNodes[rIdx], 'tc');
          const rowCells: PPTXTableCell[] = [];
          const isFirstRow = useFirstRow && rIdx === 0;
          const isLastRow = useLastRow && rIdx === trNodes.length - 1;

          for (let cIdx = 0; cIdx < tcNodes.length; cIdx++) {
            const tc = tcNodes[cIdx];
            if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') {
              continue;
            }
            const isFirstCol = useFirstCol && cIdx === 0;
            const isLastCol = useLastCol && cIdx === tcNodes.length - 1;

            // Band selection
            const bandIdx = useFirstRow ? rIdx - 1 : rIdx;
            const bandPart =
              useBandRow && bandIdx >= 0
                ? bandIdx % 2 === 0
                  ? tblStyle?.band1H
                  : tblStyle?.band2H
                : undefined;

            const styleParts = [
              tblStyle?.wholeTbl,
              bandPart,
              isFirstCol ? tblStyle?.firstCol : undefined,
              isLastCol ? tblStyle?.lastCol : undefined,
              isLastRow ? tblStyle?.lastRow : undefined,
              isFirstRow ? tblStyle?.firstRow : undefined
            ].filter(Boolean) as TablePartStyle[];

            let inheritedFill: string | undefined;
            let inheritedTextClr: string | undefined;
            let inheritedBold: boolean | undefined;
            let inheritedBorders = { top: undefined as string | undefined, right: undefined as string | undefined, bottom: undefined as string | undefined, left: undefined as string | undefined };

            for (const part of styleParts) {
              if (part.fillColor) inheritedFill = part.fillColor;
              if (part.textColor) inheritedTextClr = part.textColor;
              if (part.bold !== undefined) inheritedBold = part.bold;
              if (part.borderTop) inheritedBorders.top = part.borderTop;
              if (part.borderRight) inheritedBorders.right = part.borderRight;
              if (part.borderBottom) inheritedBorders.bottom = part.borderBottom;
              if (part.borderLeft) inheritedBorders.left = part.borderLeft;
            }

            const tcPr = findDirectChild(tc, 'tcPr');
            const explicitFill = parseFillFromContainer(tcPr, theme);
            const cellFill = explicitFill.explicitNoFill
              ? undefined
              : explicitFill.fillColor ||
                inheritedFill ||
                (isFirstRow ? theme.accent1 || '#1777c5' : undefined);

            const defaultTextClr =
              inheritedTextClr ||
              (cellFill && isColorDark(cellFill) ? '#ffffff' : '#1e293b');

            const cellPad = {
              top: tcPr?.getAttribute('marT') ? Math.round(parseInt(tcPr.getAttribute('marT')!, 10) / EMU_PER_PT) : 4,
              right: tcPr?.getAttribute('marR') ? Math.round(parseInt(tcPr.getAttribute('marR')!, 10) / EMU_PER_PT) : 6,
              bottom: tcPr?.getAttribute('marB') ? Math.round(parseInt(tcPr.getAttribute('marB')!, 10) / EMU_PER_PT) : 4,
              left: tcPr?.getAttribute('marL') ? Math.round(parseInt(tcPr.getAttribute('marL')!, 10) / EMU_PER_PT) : 6
            };

            const cellAnchor = tcPr?.getAttribute('anchor');
            const tcVerticalAlign: 'top' | 'middle' | 'bottom' =
              cellAnchor === 't' ? 'top' : cellAnchor === 'b' ? 'bottom' : 'middle';

            // Explicit cell borders
            const lnT = parseStrokeFromLn(findDirectChild(tcPr, 'lnT'), theme);
            const lnR = parseStrokeFromLn(findDirectChild(tcPr, 'lnR'), theme);
            const lnB = parseStrokeFromLn(findDirectChild(tcPr, 'lnB'), theme);
            const lnL = parseStrokeFromLn(findDirectChild(tcPr, 'lnL'), theme);
            const fmtBdr = (s: ParsedStrokeResult, fallback?: string) =>
              s.explicitNoStroke ? 'none' : s.strokeColor ? `${s.strokeWidthPx || 1}px solid ${s.strokeColor}` : fallback;

            const txBody = findDirectChild(tc, 'txBody');
            const { paragraphs } = parseTextBody(txBody, themeInfo, {
              fallbackFontSizePt: 13,
              fallbackColor: defaultTextClr,
              fallbackBold: inheritedBold ?? isFirstRow,
              fallbackPaddingPx: cellPad,
              fallbackVerticalAlign: tcVerticalAlign
            });

            const colSpan = tc.getAttribute('gridSpan') ? parseInt(tc.getAttribute('gridSpan')!, 10) : undefined;
            const rowSpan = tc.getAttribute('rowSpan') ? parseInt(tc.getAttribute('rowSpan')!, 10) : undefined;

            rowCells.push({
              paragraphs,
              fillColor: cellFill,
              borderTop: fmtBdr(lnT, inheritedBorders.top),
              borderRight: fmtBdr(lnR, inheritedBorders.right),
              borderBottom: fmtBdr(lnB, inheritedBorders.bottom),
              borderLeft: fmtBdr(lnL, inheritedBorders.left),
              verticalAlign: tcVerticalAlign,
              colSpan,
              rowSpan,
              paddingPx: cellPad
            });
          }
          if (rowCells.length > 0) tableRows.push(rowCells);
        }

        if (tableRows.length > 0) {
          const tblRtlAttr = tblPr?.getAttribute('rtl');
          const hasArabicCells = tableRows.some(r =>
            r.some(c => c.paragraphs.some(p => p.rtl || isArabicText(p.runs.map(rn => rn.text).join(''))))
          );
          const tableRtl = tblRtlAttr === '1' ? true : tblRtlAttr === '0' ? false : hasArabicCells;

          elements.push({
            id: `tbl_${i}_${Math.random().toString(36).slice(2, 7)}`,
            kind: 'table',
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            tableRows,
            tableColWidthsPct,
            tableRowHeightsPct,
            tableRtl
          });
        }
        continue;
      }

      // 4B. SMARTART DIAGRAM (<dgm:relIds> -> ppt/diagrams/drawing*.xml)
      const dgmRelIds = findFirstDescendant(node, 'relIds');
      if (dgmRelIds && ctx.diagramCounter && ctx.diagramCounter.index < ctx.diagramCounter.paths.length) {
        const drawingPath = ctx.diagramCounter.paths[ctx.diagramCounter.index++];
        const drawingXmlStr = await ctx.zip.file(drawingPath)?.async('string');
        if (drawingXmlStr) {
          const drawingDoc = new DOMParser().parseFromString(drawingXmlStr, 'application/xml');
          const drawingRels = await parseRels(ctx.zip, drawingPath);
          const dspTree = findFirstDescendant(drawingDoc.documentElement, 'spTree');

          if (dspTree) {
            // Inspect bounding box of shapes inside drawing*.xml to map relative vs slide coords
            const xfrms = findAllDescendants(dspTree, 'xfrm');
            let minX = Infinity,
              minY = Infinity,
              maxX = -Infinity,
              maxY = -Infinity;
            for (const xfrmItem of xfrms) {
              const offItem = findDirectChild(xfrmItem, 'off');
              const extItem = findDirectChild(xfrmItem, 'ext');
              if (offItem && extItem) {
                const x1 = parseInt(offItem.getAttribute('x') || '0', 10);
                const y1 = parseInt(offItem.getAttribute('y') || '0', 10);
                const x2 = x1 + parseInt(extItem.getAttribute('cx') || '0', 10);
                const y2 = y1 + parseInt(extItem.getAttribute('cy') || '0', 10);
                if (x1 < minX) minX = x1;
                if (y1 < minY) minY = y1;
                if (x2 > maxX) maxX = x2;
                if (y2 > maxY) maxY = y2;
              }
            }

            // Detect whether drawing*.xml uses frame-local coordinates starting near (0,0) vs slide coordinates
            const isLocal =
              Number.isFinite(minX) &&
              (minX < rect.xEmu - 100000 || minY < rect.yEmu - 100000);
            const customBounds =
              isLocal && Number.isFinite(minX) && maxX > minX && maxY > minY
                ? { minX, minY, maxX, maxY, targetRect: rect }
                : undefined;

            const diagramCtx: ParseShapeTreeContext = {
              ...ctx,
              rels: drawingRels.size > 0 ? drawingRels : ctx.rels,
              onlyNonPlaceholders: false
            };
            const dgmElements = await parseShapeTree(dspTree, diagramCtx, undefined, customBounds);
            elements.push(...dgmElements);
          }
        }
        continue;
      }

      // 4C. CHART (<c:chart r:id="..."/> -> ppt/charts/chart*.xml)
      const chartRef = findFirstDescendant(node, 'chart');
      const chartRid = getAttrAnyNs(chartRef, ['r:id', 'id']);
      if (chartRid && ctx.rels.has(chartRid)) {
        const chartPath = ctx.rels.get(chartRid)!.target;
        const chartXmlStr = await ctx.zip.file(chartPath)?.async('string');
        if (chartXmlStr) {
          const chartData = parseChartXml(chartXmlStr, theme);
          if (chartData) {
            elements.push({
              id: `chart_${i}_${Math.random().toString(36).slice(2, 7)}`,
              kind: 'chart',
              x: box.x,
              y: box.y,
              w: box.w,
              h: box.h,
              chartData
            });
          }
        }
      }
    }

    // 5. GROUPED SHAPES (p:grpSp)
    else if (tag === 'grpSp') {
      const grpSpPr = findDirectChild(node, 'grpSpPr');
      const xfrm = findDirectChild(grpSpPr, 'xfrm');
      if (xfrm) {
        const off = findDirectChild(xfrm, 'off');
        const ext = findDirectChild(xfrm, 'ext');
        const chOff = findDirectChild(xfrm, 'chOff');
        const chExt = findDirectChild(xfrm, 'chExt');

        if (off && ext && chOff && chExt) {
          const gx = parseInt(off.getAttribute('x') || '0', 10);
          const gy = parseInt(off.getAttribute('y') || '0', 10);
          const gw = parseInt(ext.getAttribute('cx') || '1', 10);
          const gh = parseInt(ext.getAttribute('cy') || '1', 10);
          const cx = parseInt(chOff.getAttribute('x') || '0', 10);
          const cy = parseInt(chOff.getAttribute('y') || '0', 10);
          const cw = Math.max(1, parseInt(chExt.getAttribute('cx') || '1', 10));
          const ch = Math.max(1, parseInt(chExt.getAttribute('cy') || '1', 10));

          const scaleX = (gw / cw) * (groupOffset?.scaleX ?? 1);
          const scaleY = (gh / ch) * (groupOffset?.scaleY ?? 1);
          const xOffsetEmu =
            (groupOffset ? groupOffset.xOffsetEmu : 0) +
            (gx - cx * (gw / cw)) * (groupOffset?.scaleX ?? 1);
          const yOffsetEmu =
            (groupOffset ? groupOffset.yOffsetEmu : 0) +
            (gy - cy * (gh / ch)) * (groupOffset?.scaleY ?? 1);

          const groupChildren = await parseShapeTree(node, ctx, {
            xOffsetEmu,
            yOffsetEmu,
            scaleX,
            scaleY
          }, customCoordBounds);
          elements.push(...groupChildren);
        }
      }
    }
  }

  return elements;
}

function collectPlaceholderMap(
  doc: Document | null,
  themeInfo: ThemeInfo,
  targetMap: Map<string, LayoutPlaceholderInfo>
) {
  if (!doc) return;
  const spTree = findFirstDescendant(doc.documentElement, 'spTree');
  if (!spTree) return;

  const processNode = (node: Element) => {
    const tag = getLocalName(node);
    if (tag === 'AlternateContent') {
      const choice = findDirectChild(node, 'Choice');
      if (choice) {
        for (let j = 0; j < choice.children.length; j++) processNode(choice.children[j]);
      }
      const fallback = findDirectChild(node, 'Fallback');
      if (fallback) {
        for (let j = 0; j < fallback.children.length; j++) processNode(fallback.children[j]);
      }
      return;
    }

    if (tag !== 'sp' && tag !== 'pic') return;

    const nvPrParent = tag === 'sp' ? findDirectChild(node, 'nvSpPr') : findDirectChild(node, 'nvPicPr');
    const nvPr = findDirectChild(nvPrParent, 'nvPr');
    const ph = findDirectChild(nvPr, 'ph');
    if (!ph) return;

    const phType = ph.getAttribute('type') || '';
    const phIdx = ph.getAttribute('idx') || '';
    const spPr = findDirectChild(node, 'spPr');
    const style = findDirectChild(node, 'style');
    const rect = parseXfrm(spPr);

    const txBody = findDirectChild(node, 'txBody');
    const bodyPr = txBody ? findDirectChild(txBody, 'bodyPr') : null;
    const anchorAttr = bodyPr?.getAttribute('anchor');
    const verticalAlign: 'top' | 'middle' | 'bottom' | undefined =
      anchorAttr === 'ctr' ? 'middle' : anchorAttr === 'b' ? 'bottom' : anchorAttr === 't' ? 'top' : undefined;

    const pxFromEmuAttr = (attr: string | null) =>
      attr !== null ? Math.max(0, Math.round(parseInt(attr, 10) / EMU_PER_PT)) : undefined;
    const tIns = pxFromEmuAttr(bodyPr?.getAttribute('tIns') ?? null);
    const rIns = pxFromEmuAttr(bodyPr?.getAttribute('rIns') ?? null);
    const bIns = pxFromEmuAttr(bodyPr?.getAttribute('bIns') ?? null);
    const lIns = pxFromEmuAttr(bodyPr?.getAttribute('lIns') ?? null);
    const paddingPx =
      tIns !== undefined || rIns !== undefined || bIns !== undefined || lIns !== undefined
        ? { top: tIns ?? 4, right: rIns ?? 7, bottom: bIns ?? 4, left: lIns ?? 7 }
        : undefined;

    const lstStyle = txBody ? findDirectChild(txBody, 'lstStyle') : null;
    const lstStyleMap = parseLevelStyleMap(lstStyle, themeInfo);

    const info: LayoutPlaceholderInfo = {
      rect,
      spPr,
      style,
      verticalAlign,
      paddingPx,
      lstStyleMap
    };

    if (phType && !targetMap.has(phType)) targetMap.set(phType, info);
    if (phIdx && !targetMap.has(`idx_${phIdx}`)) targetMap.set(`idx_${phIdx}`, info);
  };

  for (let i = 0; i < spTree.children.length; i++) {
    processNode(spTree.children[i]);
  }
}

async function parseThemeXml(zip: JSZip, themePath: string): Promise<ThemeInfo> {
  const colors: ThemeColors = { ...DEFAULT_THEME_COLORS };
  const fonts: ThemeFonts = {};
  let fillStyleNodes: Element[] = [];
  let bgFillStyleNodes: Element[] = [];
  let lnStyleNodes: Element[] = [];

  const str = await zip.file(themePath)?.async('string');
  if (str) {
    const doc = new DOMParser().parseFromString(str, 'application/xml');
    const clrScheme = findFirstDescendant(doc.documentElement, 'clrScheme');
    if (clrScheme) {
      for (let i = 0; i < clrScheme.children.length; i++) {
        const ch = clrScheme.children[i];
        const key = getLocalName(ch);
        const srgb = findDirectChild(ch, 'srgbClr');
        const sysClr = findDirectChild(ch, 'sysClr');
        const hex = srgb?.getAttribute('val') || sysClr?.getAttribute('lastClr');
        if (key && hex) colors[key] = '#' + hex;
      }
      colors.tx1 = colors.dk1;
      colors.bg1 = colors.lt1;
      colors.tx2 = colors.dk2;
      colors.bg2 = colors.lt2;
    }

    const fontScheme = findFirstDescendant(doc.documentElement, 'fontScheme');
    if (fontScheme) {
      const majorFont = findDirectChild(fontScheme, 'majorFont');
      const minorFont = findDirectChild(fontScheme, 'minorFont');
      if (majorFont) {
        fonts.majorLatin = findDirectChild(majorFont, 'latin')?.getAttribute('typeface') || undefined;
        fonts.majorEa = findDirectChild(majorFont, 'ea')?.getAttribute('typeface') || undefined;
        fonts.majorCs = findDirectChild(majorFont, 'cs')?.getAttribute('typeface') || undefined;
      }
      if (minorFont) {
        fonts.minorLatin = findDirectChild(minorFont, 'latin')?.getAttribute('typeface') || undefined;
        fonts.minorEa = findDirectChild(minorFont, 'ea')?.getAttribute('typeface') || undefined;
        fonts.minorCs = findDirectChild(minorFont, 'cs')?.getAttribute('typeface') || undefined;
      }
    }

    const fmtScheme = findFirstDescendant(doc.documentElement, 'fmtScheme');
    if (fmtScheme) {
      const fillStyleLst = findDirectChild(fmtScheme, 'fillStyleLst');
      if (fillStyleLst) fillStyleNodes = Array.from(fillStyleLst.children);

      const bgFillStyleLst = findDirectChild(fmtScheme, 'bgFillStyleLst');
      if (bgFillStyleLst) bgFillStyleNodes = Array.from(bgFillStyleLst.children);

      const lnStyleLst = findDirectChild(fmtScheme, 'lnStyleLst');
      if (lnStyleLst) lnStyleNodes = findDirectChildren(lnStyleLst, 'ln');
    }
  }

  return { colors, fonts, fillStyleNodes, bgFillStyleNodes, lnStyleNodes };
}

function applyClrMapOverride(baseColors: ThemeColors, clrMapEl: Element | null): ThemeColors {
  if (!clrMapEl) return baseColors;
  const mapped: ThemeColors = { ...baseColors };
  const keys = ['bg1', 'tx1', 'bg2', 'tx2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
  for (const k of keys) {
    const target = clrMapEl.getAttribute(k);
    if (target && baseColors[target]) {
      mapped[k] = baseColors[target];
    }
  }
  return mapped;
}

// ============================================================================
// MAIN PPTX FILE PARSER
// ============================================================================

export async function parsePPTXArrayBuffer(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  existingId?: string
): Promise<PPTXPresentation> {
  mediaCache.clear();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const parser = new DOMParser();

  let slideWEmu = 12192000; // 16:9 standard (960pt)
  let slideHEmu = 6858000; // 7.5 in (540pt)
  const orderedSlidePaths: string[] = [];

  const presXmlStr = await zip.file('ppt/presentation.xml')?.async('string');
  const presRels = await parseRels(zip, 'ppt/presentation.xml');
  let defaultPresTextStyleEl: Element | null = null;

  if (presXmlStr) {
    const presDoc = parser.parseFromString(presXmlStr, 'application/xml');
    const sldSz = findFirstDescendant(presDoc.documentElement, 'sldSz');
    if (sldSz) {
      const cx = parseInt(sldSz.getAttribute('cx') || '0', 10);
      const cy = parseInt(sldSz.getAttribute('cy') || '0', 10);
      if (cx > 0 && cy > 0) {
        slideWEmu = cx;
        slideHEmu = cy;
      }
    }

    defaultPresTextStyleEl = findDirectChild(presDoc.documentElement, 'defaultTextStyle');

    const sldIdLst = findFirstDescendant(presDoc.documentElement, 'sldIdLst');
    const sldIds = findDirectChildren(sldIdLst, 'sldId');
    for (const sldId of sldIds) {
      const rId = getAttrAnyNs(sldId, ['r:id', 'id']) || '';
      const rel = presRels.get(rId);
      if (rel && rel.target) orderedSlidePaths.push(rel.target);
    }
  }

  if (orderedSlidePaths.length === 0) {
    zip.forEach(relativePath => {
      if (relativePath.match(/^ppt\/slides\/slide[0-9]+\.xml$/i)) {
        orderedSlidePaths.push(relativePath);
      }
    });
    orderedSlidePaths.sort((a, b) => {
      const numA = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0;
      return numA - numB;
    });
  }

  if (orderedSlidePaths.length === 0) {
    throw new Error('لم يتم العثور على شرائح في ملف العرض التقديمي (PPTX). تأكد من صحة الملف.');
  }

  // Exact point-based logical canvas so 1pt === 1px matches PowerPoint 1:1
  const slideWidth = Math.max(400, Math.round(slideWEmu / EMU_PER_PT));
  const slideHeight = Math.max(300, Math.round(slideHEmu / EMU_PER_PT));

  // Default fallback theme (theme1.xml)
  const defaultThemeInfo = await parseThemeXml(zip, 'ppt/theme/theme1.xml');
  const tableStyles = await parseTableStylesXml(zip, defaultThemeInfo.colors);
  const presOtherStyleMap = parseLevelStyleMap(defaultPresTextStyleEl, defaultThemeInfo);

  const themeCache = new Map<string, ThemeInfo>();
  themeCache.set('ppt/theme/theme1.xml', defaultThemeInfo);

  const layoutCache = new Map<
    string,
    {
      doc: Document;
      rels: Map<string, { type: string; target: string }>;
      masterPath?: string;
    }
  >();

  const masterCache = new Map<
    string,
    {
      doc: Document;
      rels: Map<string, { type: string; target: string }>;
      themeInfo: ThemeInfo;
      txStyles: MasterTxStyles;
      masterPhMap: Map<string, LayoutPlaceholderInfo>;
    }
  >();

  async function getLayoutInfo(layoutPath: string) {
    if (layoutCache.has(layoutPath)) return layoutCache.get(layoutPath)!;
    const str = await zip.file(layoutPath)?.async('string');
    if (!str) return null;
    const doc = parser.parseFromString(str, 'application/xml');
    const rels = await parseRels(zip, layoutPath);
    let masterPath: string | undefined;
    rels.forEach(val => {
      if (val.type.includes('slideMaster')) masterPath = val.target;
    });
    const entry = { doc, rels, masterPath };
    layoutCache.set(layoutPath, entry);
    return entry;
  }

  async function getMasterInfo(masterPath: string) {
    if (masterCache.has(masterPath)) return masterCache.get(masterPath)!;
    const str = await zip.file(masterPath)?.async('string');
    if (!str) return null;
    const doc = parser.parseFromString(str, 'application/xml');
    const rels = await parseRels(zip, masterPath);

    let themePath = 'ppt/theme/theme1.xml';
    rels.forEach(val => {
      if (val.type.includes('theme')) themePath = val.target;
    });

    let baseTheme = themeCache.get(themePath);
    if (!baseTheme) {
      baseTheme = await parseThemeXml(zip, themePath);
      themeCache.set(themePath, baseTheme);
    }

    const clrMap = findDirectChild(doc.documentElement, 'clrMap');
    const mappedColors = applyClrMapOverride(baseTheme.colors, clrMap);
    const localThemeInfo: ThemeInfo = { ...baseTheme, colors: mappedColors };

    const txStylesEl = findDirectChild(doc.documentElement, 'txStyles');
    const txStyles: MasterTxStyles = {
      titleStyle: parseLevelStyleMap(findDirectChild(txStylesEl, 'titleStyle'), localThemeInfo),
      bodyStyle: parseLevelStyleMap(findDirectChild(txStylesEl, 'bodyStyle'), localThemeInfo),
      otherStyle:
        parseLevelStyleMap(findDirectChild(txStylesEl, 'otherStyle'), localThemeInfo).size > 0
          ? parseLevelStyleMap(findDirectChild(txStylesEl, 'otherStyle'), localThemeInfo)
          : presOtherStyleMap
    };

    const masterPhMap = new Map<string, LayoutPlaceholderInfo>();
    collectPlaceholderMap(doc, localThemeInfo, masterPhMap);

    const entry = { doc, rels, themeInfo: localThemeInfo, txStyles, masterPhMap };
    masterCache.set(masterPath, entry);
    return entry;
  }

  const slides: PPTXSlide[] = [];

  for (let i = 0; i < orderedSlidePaths.length; i++) {
    const slidePath = orderedSlidePaths[i];
    const slideIndex = i + 1;
    const slideXmlStr = await zip.file(slidePath)?.async('string');
    if (!slideXmlStr) continue;

    const slideDoc = parser.parseFromString(slideXmlStr, 'application/xml');
    const slideRels = await parseRels(zip, slidePath);

    let layoutPath: string | undefined;
    const diagramDrawingPaths: string[] = [];
    slideRels.forEach(val => {
      if (val.type.includes('slideLayout')) layoutPath = val.target;
      if (val.type.includes('diagramDrawing')) diagramDrawingPaths.push(val.target);
    });

    const layoutInfo = layoutPath ? await getLayoutInfo(layoutPath) : null;
    const masterInfo = layoutInfo?.masterPath ? await getMasterInfo(layoutInfo.masterPath) : null;

    let effectiveThemeInfo: ThemeInfo = masterInfo?.themeInfo || defaultThemeInfo;
    const slideClrMapOvr = findDirectChild(slideDoc.documentElement, 'clrMapOvr');
    const overrideClrMapping = findDirectChild(slideClrMapOvr, 'overrideClrMapping');
    if (overrideClrMapping) {
      effectiveThemeInfo = {
        ...effectiveThemeInfo,
        colors: applyClrMapOverride(effectiveThemeInfo.colors, overrideClrMapping)
      };
    }

    const masterPhMap = masterInfo?.masterPhMap || new Map<string, LayoutPlaceholderInfo>();
    const placeholderMap = new Map<string, LayoutPlaceholderInfo>();
    if (layoutInfo) collectPlaceholderMap(layoutInfo.doc, effectiveThemeInfo, placeholderMap);

    // Background cascade: slide -> layout -> master
    const background =
      (await parseBackground(slideDoc, slideRels, zip, effectiveThemeInfo)) ||
      (layoutInfo ? await parseBackground(layoutInfo.doc, layoutInfo.rels, zip, effectiveThemeInfo) : undefined) ||
      (masterInfo ? await parseBackground(masterInfo.doc, masterInfo.rels, zip, effectiveThemeInfo) : undefined) ||
      { color: '#ffffff' };

    const layoutShowMasterSp = layoutInfo?.doc.documentElement.getAttribute('showMasterSp') !== '0';
    const slideShowMasterSp = slideDoc.documentElement.getAttribute('showMasterSp') !== '0';

    const visualElements: PPTXVisualElement[] = [];

    const baseCtx: ParseShapeTreeContext = {
      rels: slideRels,
      zip,
      themeInfo: effectiveThemeInfo,
      slideWEmu,
      slideHEmu,
      slideWidthPt: slideWidth,
      slideHeightPt: slideHeight,
      placeholderMap,
      masterPhMap,
      masterTxStyles: masterInfo?.txStyles,
      tableStyles,
      slideNumberValue: slideIndex,
      diagramCounter: { index: 0, paths: diagramDrawingPaths }
    };

    // 1. Master non-placeholder decorative elements
    if (slideShowMasterSp && layoutShowMasterSp && masterInfo) {
      const mTree = findFirstDescendant(masterInfo.doc.documentElement, 'spTree');
      const mEls = await parseShapeTree(mTree, {
        ...baseCtx,
        rels: masterInfo.rels,
        onlyNonPlaceholders: true,
        diagramCounter: undefined
      });
      visualElements.push(...mEls);
    }

    // 2. Layout non-placeholder decorative elements
    if (slideShowMasterSp && layoutInfo) {
      const lTree = findFirstDescendant(layoutInfo.doc.documentElement, 'spTree');
      const lEls = await parseShapeTree(lTree, {
        ...baseCtx,
        rels: layoutInfo.rels,
        onlyNonPlaceholders: true,
        diagramCounter: undefined
      });
      visualElements.push(...lEls);
    }

    // 3. Slide elements
    const sTree = findFirstDescendant(slideDoc.documentElement, 'spTree');
    const sEls = await parseShapeTree(sTree, {
      ...baseCtx,
      onlyNonPlaceholders: false
    });
    visualElements.push(...sEls);

    // Plain text summary for Quick Slide Index drawer
    let slideTitle = '';
    const paragraphsList: string[] = [];
    for (const el of sEls) {
      if (el.paragraphs && el.paragraphs.length > 0) {
        const text = el.paragraphs
          .map(p => p.runs.map(r => r.text).join(''))
          .join(' ')
          .trim();
        if (!text) continue;
        if (!slideTitle) {
          slideTitle = text.slice(0, 90);
        } else {
          paragraphsList.push(text);
        }
      }
    }

    if (!slideTitle) {
      slideTitle = `الشريحة ${slideIndex}`;
    }

    slides.push({
      id: `uploaded_slide_${slideIndex}_${Date.now()}`,
      slideNumber: slideIndex,
      title: slideTitle,
      contentParagraphs: paragraphsList,
      background,
      elements: visualElements,
      accentColor: effectiveThemeInfo.colors.accent1 || '#1777c5'
    });
  }

  const presentationName = fileName.replace(/\.(pptx|ppsx)$/i, '').replace(/_/g, ' ');
  const presentationId =
    existingId || `pres_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  rawPptxBufferCache.set(presentationId, arrayBuffer);
  if (!existingId) {
    await savePPTXBinary(presentationId, arrayBuffer);
  }

  const presentation: PPTXPresentation = {
    id: presentationId,
    title: presentationName || 'عرض تقديمي مخصص (PowerPoint)',
    fileName,
    slideCount: slides.length,
    slides,
    slideWidth,
    slideHeight,
    sourceType: 'pptx',
    hasRawBinary: true,
    uploadedAt: new Date().toISOString()
  };

  if (!existingId) {
    saveUploadedPresentation(presentation);
  }
  return presentation;
}

export async function parsePPTXFile(file: File): Promise<PPTXPresentation> {
  const arrayBuffer = await file.arrayBuffer();
  return parsePPTXArrayBuffer(arrayBuffer, file.name);
}

// ============================================================================
// PIXEL-PERFECT PDF PRESENTATION PARSER (Exported from PowerPoint / Keynote)
// ============================================================================

export async function parsePDFPresentation(file: File): Promise<PPTXPresentation> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
  const pdf = await loadingTask.promise;

  if (!pdf || pdf.numPages <= 0) {
    throw new Error('لم يتم العثور على صفحات صالحة داخل ملف الـ PDF.');
  }

  let slideWidth = DEFAULT_SLIDE_W;
  let slideHeight = DEFAULT_SLIDE_H;
  try {
    const firstPage = await pdf.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    if (vp.width > 0 && vp.height > 0) {
      slideWidth = Math.round(vp.width);
      slideHeight = Math.round(vp.height);
    }
  } catch {}

  const slides: PPTXSlide[] = [];
  for (let pNum = 1; pNum <= pdf.numPages; pNum++) {
    let slideTitle = `الشريحة ${pNum}`;
    const contentParagraphs: string[] = [];
    try {
      const page = await pdf.getPage(pNum);
      const tc = await page.getTextContent();
      const rawStrings = tc.items
        .map(it => ('str' in it ? String(it.str || '').trim() : ''))
        .filter(Boolean);
      if (rawStrings.length > 0) {
        slideTitle = rawStrings.slice(0, 4).join(' ').slice(0, 90);
        if (rawStrings.length > 4) {
          contentParagraphs.push(rawStrings.slice(4, 16).join(' '));
        }
      }
    } catch {}

    slides.push({
      id: `pdf_slide_${pNum}_${Date.now()}`,
      slideNumber: pNum,
      title: slideTitle,
      contentParagraphs,
      accentColor: '#1777c5'
    });
  }

  try {
    await pdf.cleanup();
    await loadingTask.destroy();
  } catch {}

  const presentationName = file.name.replace(/\.pdf$/i, '').replace(/_/g, ' ');
  const presentationId = `pdf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  rawPptxBufferCache.set(presentationId, arrayBuffer);
  await savePPTXBinary(presentationId, arrayBuffer);

  const presentation: PPTXPresentation = {
    id: presentationId,
    title: presentationName || 'عرض PowerPoint (PDF مطابق 100%)',
    fileName: file.name,
    slideCount: slides.length,
    slides,
    slideWidth,
    slideHeight,
    sourceType: 'pdf',
    hasRawBinary: true,
    uploadedAt: new Date().toISOString()
  };

  saveUploadedPresentation(presentation);
  return presentation;
}

// ============================================================================
// SLIDE IMAGES / ZIP OF IMAGES PARSER (Exported PNG/JPG Slides from PowerPoint)
// ============================================================================

function fileToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.readAsDataURL(blob);
  });
}

function measureImageDimensions(src: string): Promise<{ w: number; h: number }> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      resolve({
        w: img.naturalWidth > 0 ? img.naturalWidth : DEFAULT_SLIDE_W,
        h: img.naturalHeight > 0 ? img.naturalHeight : DEFAULT_SLIDE_H
      });
    };
    img.onerror = () => resolve({ w: DEFAULT_SLIDE_W, h: DEFAULT_SLIDE_H });
    img.src = src;
  });
}

export async function parseImageSlidesPresentation(files: File[]): Promise<PPTXPresentation> {
  const slideEntries: { name: string; dataUrl: string }[] = [];

  for (const f of files) {
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const imgPaths: string[] = [];
      zip.forEach((relPath, entry) => {
        if (!entry.dir && /\.(png|jpe?g|webp|svg)$/i.test(relPath) && !relPath.includes('__MACOSX')) {
          imgPaths.push(relPath);
        }
      });
      imgPaths.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
      for (const p of imgPaths) {
        const entry = zip.file(p);
        if (!entry) continue;
        const ext = p.toLowerCase().split('.').pop() || 'png';
        const mime =
          ext === 'jpg' || ext === 'jpeg'
            ? 'image/jpeg'
            : ext === 'webp'
            ? 'image/webp'
            : ext === 'svg'
            ? 'image/svg+xml'
            : 'image/png';
        const base64 = await entry.async('base64');
        slideEntries.push({ name: p, dataUrl: `data:${mime};base64,${base64}` });
      }
    } else if (/\.(png|jpe?g|webp|svg)$/i.test(lower) || f.type.startsWith('image/')) {
      const dataUrl = await fileToDataUrl(f);
      slideEntries.push({ name: f.name, dataUrl });
    }
  }

  if (slideEntries.length === 0) {
    throw new Error('لم يتم العثور على صور شرائح صالحة.');
  }

  if (files.length > 1) {
    slideEntries.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );
  }

  const firstDims = await measureImageDimensions(slideEntries[0].dataUrl);
  // Normalize logical stage width to ~1280px keeping exact aspect ratio
  const slideWidth = 1280;
  const slideHeight = Math.max(400, Math.round((firstDims.h / Math.max(1, firstDims.w)) * 1280));

  const slides: PPTXSlide[] = slideEntries.map((item, idx) => ({
    id: `img_slide_${idx + 1}_${Date.now()}`,
    slideNumber: idx + 1,
    title: `الشريحة ${idx + 1}`,
    contentParagraphs: [],
    background: { imageSrc: item.dataUrl },
    elements: [],
    accentColor: '#1777c5'
  }));

  const firstName = files[0]?.name.replace(/\.(zip|png|jpe?g|webp|svg)$/i, '').replace(/_/g, ' ');
  const presentationId = `imgdeck_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    const encoded = new TextEncoder().encode(JSON.stringify(slides));
    await savePPTXBinary(presentationId, encoded.buffer);
  } catch {}

  const presentation: PPTXPresentation = {
    id: presentationId,
    title: files.length > 1 ? `عرض شرائح (${slides.length} شريحة)` : firstName || 'عرض شرائح مصور',
    fileName: files[0]?.name || 'slides',
    slideCount: slides.length,
    slides,
    slideWidth,
    slideHeight,
    sourceType: 'images',
    hasRawBinary: true,
    uploadedAt: new Date().toISOString()
  };

  saveUploadedPresentation(presentation);
  return presentation;
}

export function rehydrateImageSlidesBuffer(buffer: ArrayBuffer): PPTXSlide[] | null {
  try {
    const jsonStr = new TextDecoder().decode(buffer);
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? (parsed as PPTXSlide[]) : null;
  } catch {
    return null;
  }
}

export async function parsePresentationFiles(fileList: FileList | File[]): Promise<PPTXPresentation> {
  const files = Array.from(fileList);
  if (files.length === 0) {
    throw new Error('لم يتم اختيار أي ملف.');
  }

  if (files.length === 1) {
    const file = files[0];
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      return parsePDFPresentation(file);
    }
    if (lower.endsWith('.pptx') || lower.endsWith('.ppsx')) {
      return parsePPTXFile(file);
    }
    return parseImageSlidesPresentation([file]);
  }

  return parseImageSlidesPresentation(files);
}

// ============================================================================
// BUILT-IN PRESENTATIONS (Authentic 16:9 960x540 pt PowerPoint Slides)
// ============================================================================

function makeTitleSlide(
  id: string,
  slideNumber: number,
  deckTitle: string,
  subtitle: string,
  badge: string,
  primaryHex: string,
  accentHex: string
): PPTXSlide {
  return {
    id,
    slideNumber,
    title: deckTitle,
    subTitle: subtitle,
    contentParagraphs: [subtitle],
    accentColor: accentHex,
    background: {
      gradient: `linear-gradient(135deg, ${primaryHex} 0%, #0f172a 100%)`
    },
    elements: [
      {
        id: `${id}_bar`,
        kind: 'shape',
        x: 96.5,
        y: 0,
        w: 3.5,
        h: 100,
        shapeType: 'rect',
        fillColor: accentHex
      },
      {
        id: `${id}_deco`,
        kind: 'shape',
        x: -6,
        y: 66,
        w: 24,
        h: 42,
        shapeType: 'ellipse',
        fillColor: 'rgba(255,255,255,0.06)'
      },
      {
        id: `${id}_badge`,
        kind: 'shape',
        x: 56,
        y: 18,
        w: 35,
        h: 8,
        shapeType: 'roundRect',
        cornerRadiusPx: 14,
        cornerRadiusPct: 22,
        fillColor: accentHex,
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'center',
            rtl: true,
            runs: [{ text: badge, bold: true, fontSizePt: 15, color: '#0f172a' }]
          }
        ]
      },
      {
        id: `${id}_title`,
        kind: 'shape',
        x: 9,
        y: 31,
        w: 82,
        h: 24,
        shapeType: 'rect',
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            lineHeight: 1.25,
            runs: [{ text: deckTitle, bold: true, fontSizePt: 36, color: '#ffffff' }]
          }
        ]
      },
      {
        id: `${id}_sub`,
        kind: 'shape',
        x: 11,
        y: 58,
        w: 80,
        h: 15,
        shapeType: 'rect',
        verticalAlign: 'top',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            lineHeight: 1.35,
            runs: [{ text: subtitle, bold: false, fontSizePt: 19, color: '#cbd5e1' }]
          }
        ]
      },
      {
        id: `${id}_footer`,
        kind: 'shape',
        x: 8,
        y: 86,
        w: 83,
        h: 6,
        shapeType: 'rect',
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            runs: [
              {
                text: 'استخدم أدوات السبورة السفلية للكتابة والتظليل مباشرة فوق الشريحة',
                bold: false,
                fontSizePt: 13,
                color: '#94a3b8'
              }
            ]
          }
        ]
      }
    ]
  };
}

function makeContentSlide(
  id: string,
  slideNumber: number,
  headerTitle: string,
  subtitle: string,
  bullets: string[],
  accentHex: string,
  totalSlides: number
): PPTXSlide {
  return {
    id,
    slideNumber,
    title: headerTitle,
    subTitle: subtitle,
    contentParagraphs: [subtitle],
    bulletPoints: bullets,
    accentColor: accentHex,
    background: { color: '#ffffff' },
    elements: [
      {
        id: `${id}_hdr`,
        kind: 'shape',
        x: 0,
        y: 0,
        w: 100,
        h: 19,
        shapeType: 'rect',
        fillColor: '#f8fafc'
      },
      {
        id: `${id}_strip`,
        kind: 'shape',
        x: 0,
        y: 0,
        w: 100,
        h: 1.4,
        shapeType: 'rect',
        fillColor: accentHex
      },
      {
        id: `${id}_hmark`,
        kind: 'shape',
        x: 95.5,
        y: 4,
        w: 1,
        h: 11,
        shapeType: 'roundRect',
        cornerRadiusPx: 5,
        cornerRadiusPct: 50,
        fillColor: accentHex
      },
      {
        id: `${id}_title`,
        kind: 'shape',
        x: 6,
        y: 3.5,
        w: 88,
        h: 8,
        shapeType: 'rect',
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            runs: [{ text: headerTitle, bold: true, fontSizePt: 25, color: '#0f172a' }]
          }
        ]
      },
      {
        id: `${id}_sub`,
        kind: 'shape',
        x: 6,
        y: 11.5,
        w: 88,
        h: 6,
        shapeType: 'rect',
        verticalAlign: 'top',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            runs: [{ text: subtitle, bold: false, fontSizePt: 15, color: '#64748b' }]
          }
        ]
      },
      {
        id: `${id}_body`,
        kind: 'shape',
        x: 6,
        y: 23,
        w: 88,
        h: 66,
        shapeType: 'roundRect',
        cornerRadiusPx: 14,
        cornerRadiusPct: 6,
        fillColor: '#f8fafc',
        strokeColor: '#e2e8f0',
        strokeWidthPx: 1,
        verticalAlign: 'top',
        paddingPx: { top: 18, right: 24, bottom: 18, left: 24 },
        paragraphs: bullets.map(b => ({
          align: 'right' as const,
          rtl: true,
          isBullet: true,
          bulletChar: '◆',
          bulletColor: accentHex,
          spaceAfterPt: 12,
          lineHeight: 1.35,
          runs: [{ text: b, bold: false, fontSizePt: 17.5, color: '#1e293b' }]
        }))
      },
      {
        id: `${id}_ftr`,
        kind: 'shape',
        x: 6,
        y: 92,
        w: 88,
        h: 5,
        shapeType: 'rect',
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'left',
            rtl: false,
            runs: [
              {
                text: `${slideNumber} / ${totalSlides}`,
                bold: true,
                fontSizePt: 12,
                color: '#94a3b8'
              }
            ]
          }
        ]
      }
    ]
  };
}

function makeTableSlide(
  id: string,
  slideNumber: number,
  headerTitle: string,
  subtitle: string,
  tableData: string[][],
  note: string,
  accentHex: string,
  totalSlides: number
): PPTXSlide {
  const tableRows: PPTXTableCell[][] = tableData.map((row, rIdx) =>
    row.map(cell => ({
      fillColor: rIdx === 0 ? accentHex : rIdx % 2 === 1 ? '#ffffff' : '#f8fafc',
      verticalAlign: 'middle',
      paragraphs: [
        {
          align: 'right',
          rtl: true,
          runs: [
            {
              text: cell,
              bold: rIdx === 0 || cell.includes('('),
              fontSizePt: rIdx === 0 ? 15 : 14,
              color: rIdx === 0 ? '#ffffff' : '#1e293b'
            }
          ]
        }
      ]
    }))
  );

  return {
    id,
    slideNumber,
    title: headerTitle,
    subTitle: subtitle,
    contentParagraphs: [subtitle],
    tables: [tableData],
    accentColor: accentHex,
    background: { color: '#ffffff' },
    elements: [
      {
        id: `${id}_hdr`,
        kind: 'shape',
        x: 0,
        y: 0,
        w: 100,
        h: 18,
        shapeType: 'rect',
        fillColor: '#f8fafc'
      },
      {
        id: `${id}_strip`,
        kind: 'shape',
        x: 0,
        y: 0,
        w: 100,
        h: 1.4,
        shapeType: 'rect',
        fillColor: accentHex
      },
      {
        id: `${id}_title`,
        kind: 'shape',
        x: 6,
        y: 3.5,
        w: 88,
        h: 8,
        shapeType: 'rect',
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            runs: [{ text: headerTitle, bold: true, fontSizePt: 24, color: '#0f172a' }]
          }
        ]
      },
      {
        id: `${id}_sub`,
        kind: 'shape',
        x: 6,
        y: 11,
        w: 88,
        h: 5.5,
        shapeType: 'rect',
        verticalAlign: 'top',
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            runs: [{ text: subtitle, bold: false, fontSizePt: 14.5, color: '#64748b' }]
          }
        ]
      },
      {
        id: `${id}_tbl`,
        kind: 'table',
        x: 6,
        y: 22,
        w: 88,
        h: 56,
        tableRows
      },
      {
        id: `${id}_note`,
        kind: 'shape',
        x: 6,
        y: 81,
        w: 88,
        h: 9,
        shapeType: 'roundRect',
        cornerRadiusPx: 10,
        cornerRadiusPct: 12,
        fillColor: '#fef3c7',
        strokeColor: '#f59e0b',
        strokeWidthPx: 1,
        verticalAlign: 'middle',
        paddingPx: { top: 8, right: 16, bottom: 8, left: 16 },
        paragraphs: [
          {
            align: 'right',
            rtl: true,
            runs: [{ text: note, bold: true, fontSizePt: 14, color: '#78350f' }]
          }
        ]
      },
      {
        id: `${id}_ftr`,
        kind: 'shape',
        x: 6,
        y: 92,
        w: 88,
        h: 5,
        shapeType: 'rect',
        verticalAlign: 'middle',
        paragraphs: [
          {
            align: 'left',
            rtl: false,
            runs: [{ text: `${slideNumber} / ${totalSlides}`, bold: true, fontSizePt: 12, color: '#94a3b8' }]
          }
        ]
      }
    ]
  };
}

export const BUILT_IN_PRESENTATIONS: PPTXPresentation[] = [
  {
    id: 'qudrat_strategies_mastery',
    title: 'استراتيجيات التميز والتكتيكات الذهبية في اختبار القدرات (+95%)',
    fileName: 'استراتيجيات_القدرات_2026.pptx',
    slideCount: 6,
    slideWidth: DEFAULT_SLIDE_W,
    slideHeight: DEFAULT_SLIDE_H,
    uploadedAt: new Date().toISOString(),
    slides: [
      makeTitleSlide(
        'strat_s1',
        1,
        'استراتيجيات التميز والتكتيكات الذهبية في اختبار القدرات',
        'دليل المعلم والشرح التفاعلي لاقتناص الدرجة الكاملة (+95%)',
        'عرض تقديمي تفاعلي • PowerPoint',
        '#1e3a8a',
        '#f59e0b'
      ),
      makeContentSlide(
        'strat_s2',
        2,
        'تكتيك الاستبعاد الذكي (Smart Elimination)',
        'كيف ترفع نسبة صحة الإجابة من 25% إلى 100% خلال 10 ثوانٍ؟',
        [
          'استبعاد الخيارات المتطرفة: إذا كانت الأرقام (12، 14، 16، 180) فالرقم 180 مستبعد غالباً.',
          'استبعاد الترادف في الخيارات: إذا كان هناك خياران متطابقان في المعنى فكلاهما خاطئ.',
          'خيار "المعطيات غير كافية": اختره فقط عند تحقق نتيجتين مختلفتين للمسألة.',
          'ظلّل الكلمة المحورية في رأس السؤال بقلم التظليل قبل النظر للخيارات.'
        ],
        '#1777c5',
        6
      ),
      makeTableSlide(
        'strat_s3',
        3,
        'القسم اللفظي: العلاقات الأكثر تكراراً في التناظر',
        'تحديد نوع العلاقة واتجاهها هو مفتاح الحل المضمون',
        [
          ['نوع العلاقة', 'مثال قياس', 'الجملة الرابطة التوضيحية'],
          ['كل إلى جزء', 'يوم : ساعة', 'اليوم يتكون من ساعات'],
          ['مكانية', 'محراب : مسجد', 'المحراب يقع داخل المسجد'],
          ['زمانية', 'نوم : ليل', 'النوم وقته في الليل'],
          ['سببية ونتيجة', 'فيروس : مرض', 'الفيروس يسبب المرض'],
          ['أداة ووظيفتها', 'مشرط : جراح', 'المشرط أداة يستخدمها الجراح']
        ],
        'تنبيه مهم: انتبه لاتجاه العلاقة في الخيارات؛ فالعلاقة (جراح : مشرط) عكس (مشرط : جراح).',
        '#059669',
        6
      ),
      makeContentSlide(
        'strat_s4',
        4,
        'استيعاب المقروء: تقنية القراءة الانتقائية الفائقة',
        'لا تضيع وقتك في قراءة النص كاملاً قبل معرفة المطلوب',
        [
          'الخطوة 1: اقرأ رأس السؤال أولاً وحدد الكلمة المفتاحية (مثل: رقم الفقرة، عام، سبب).',
          'الخطوة 2: انتقل مباشرة للفقرة المحددة وامسح النص بحثاً عن الكلمة المفتاحية.',
          'الخطوة 3: اقرأ الجملة السابقة واللاحقة للكلمة المفتاحية لاقتناص الإجابة الدقيقة.',
          'الخطوة 4: أجّل سؤال "أنسب عنوان للنص" حتى تنهي بقية أسئلة القطعة.'
        ],
        '#7c3aed',
        6
      ),
      makeContentSlide(
        'strat_s5',
        5,
        'القسم الكمي: القوانين الذهبية السريعة',
        'قوانين تحل المسائل في ثوانٍ دون معادلات طويلة',
        [
          'قانون المصافحات / المباريات: ن × (ن - 1) ÷ 2.',
          'مجموع الأعداد المتتالية من 1 إلى ن: ن × (ن + 1) ÷ 2.',
          'قانون الصف والموقع: (الترتيب من الأمام + الترتيب من الخلف) - 1.',
          'السرعة المتوسطة ذهاباً وإياباً بنفس المسافة: (2 × س × ص) ÷ (س + ص).',
          'زمن العمل المشترك: حاصل ضرب الزمنين ÷ حاصل جمعهما.'
        ],
        '#ea580c',
        6
      ),
      makeContentSlide(
        'strat_s6',
        6,
        'الهندسة: المثلثات المشهورة في اختبار قياس',
        'احفظ هذه النسب لتجيب على 90% من مسائل الهندسة ذهنياً',
        [
          'مثلث فيثاغورس الشهير 1: (3 ، 4 ، 5) ومضاعفاته (6 ، 8 ، 10) و (9 ، 12 ، 15).',
          'مثلث فيثاغورس الشهير 2: (5 ، 12 ، 13) ومضاعفاته (10 ، 24 ، 26).',
          'المثلث الثلاثيني الستيني: الضلع المقابل للزاوية 30° يساوي نصف الوتر.',
          'المثلث القائم المتطابق الضلعين (45°): الوتر = طول الضلع × جذر 2.',
          'مساحة الدائرة = ط نق²  |  محيط الدائرة = 2 ط نق.'
        ],
        '#d97706',
        6
      )
    ]
  },
  {
    id: 'quantitative_formulas_bank',
    title: 'بنك قوانين ومسائل القسم الكمي (الجبر والهندسة)',
    fileName: 'قوانين_الكمي_والهندسة.pptx',
    slideCount: 4,
    slideWidth: DEFAULT_SLIDE_W,
    slideHeight: DEFAULT_SLIDE_H,
    uploadedAt: new Date().toISOString(),
    slides: [
      makeTitleSlide(
        'quant_s1',
        1,
        'بنك القوانين السريعة للقسم الكمي في قياس',
        'ملخص شامل للأسس والجذور والسرعات والمقارنات الكمية',
        'القسم الكمي • PowerPoint',
        '#0f766e',
        '#fbbf24'
      ),
      makeContentSlide(
        'quant_s2',
        2,
        'قوانين الأسس والجذور الذهبية',
        'في الضرب نجمع الأسس إذا تشابهت الأساسات، وفي القسمة نطرحها',
        [
          'س^أ × س^ب = س^(أ + ب)',
          'س^أ ÷ س^ب = س^(أ - ب)',
          '(س^أ)^ب = س^(أ × ب)',
          'أي عدد غير صفري أسه صفر يساوي 1.',
          'س^-أ = 1 ÷ س^أ  (الأس السالب يقلب الكسر).',
          'تنبيه هام: جذر(أ + ب) لا يساوي جذر(أ) + جذر(ب)!'
        ],
        '#059669',
        4
      ),
      makeContentSlide(
        'quant_s3',
        3,
        'قوانين السرعة والحركة والمسافة',
        'المثلث الحركي الأساسي وزمن الالتقاء واللحاق',
        [
          'المسافة = السرعة × الزمن  |  السرعة = المسافة ÷ الزمن.',
          'اتجاهان متعاكسان (يقتربان): السرعة النسبية = ع1 + ع2.',
          'نفس الاتجاه (ملاحقة): السرعة النسبية = ع1 - ع2.',
          'زمن الالتقاء = المسافة بينهما ÷ السرعة النسبية.',
          'التحويل من كم/س إلى م/ث: × (5 ÷ 18)  والعكس × (18 ÷ 5).'
        ],
        '#0284c7',
        4
      ),
      makeTableSlide(
        'quant_s4',
        4,
        'مسائل المقارنات الكمية: أسلوب الحل السريع',
        '(أ) الأولى أكبر • (ب) الثانية أكبر • (ج) متساويتان • (د) المعطيات غير كافية',
        [
          ['القيمة الأولى', 'القيمة الثانية', 'طريقة الحل السريع', 'الخيار'],
          ['(0.2)³', '(0.2)²', 'في الكسور بين 0 و 1 كلما زاد الأس صغرت القيمة', 'ب'],
          ['جذر(64 + 36)', 'جذر 64 + جذر 36', 'الأولى = جذر 100 = 10 | الثانية = 8 + 6 = 14', 'ب'],
          ['س²', 'س³ (س غير معرّفة)', 'لـ س = 2 الثانية أكبر، ولـ س = -2 الأولى أكبر', 'د'],
          ['مساحة مربع محيطه 20', 'مساحة مستطيل 4 × 6', 'ضلع المربع 5 فمساحته 25 | المستطيل 24', 'أ']
        ],
        'قاعدة ذهبية: جرّب دائماً أعداداً موجبة وسالبة وكسوراً وصفر عند وجود مجاهيل.',
        '#4f46e5',
        4
      )
    ]
  }
];

// ============================================================================
// RAW PPTX BINARY CACHE + INDEXEDDB PERSISTENCE (For pptx-preview Engine)
// ============================================================================

const rawPptxBufferCache = new Map<string, ArrayBuffer>();
const IDB_NAME = 'qudrat_pptx_blobs_db';
const IDB_STORE = 'pptx_files';

function openPPTXBlobDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function savePPTXBinary(id: string, buffer: ArrayBuffer): Promise<void> {
  rawPptxBufferCache.set(id, buffer);
  try {
    const db = await openPPTXBlobDB();
    if (!db) return;
    await new Promise<void>(resolve => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(buffer, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Keep in-memory cache even if IndexedDB is unavailable
  }
}

export async function getPPTXBinary(id: string): Promise<ArrayBuffer | null> {
  if (!id) return null;
  if (rawPptxBufferCache.has(id)) {
    return rawPptxBufferCache.get(id)!;
  }
  try {
    const db = await openPPTXBlobDB();
    if (!db) return null;
    const found = await new Promise<ArrayBuffer | null>(resolve => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as ArrayBuffer) || null);
      req.onerror = () => resolve(null);
    });
    if (found) {
      rawPptxBufferCache.set(id, found);
    }
    return found;
  } catch {
    return null;
  }
}

export function saveUploadedPresentation(presentation: PPTXPresentation): void {
  try {
    // Strip bulky base64 visual payloads in localStorage when raw binary is stored in IndexedDB
    const compactPresentation: PPTXPresentation = presentation.hasRawBinary
      ? {
          ...presentation,
          slides: presentation.slides.map(s => ({
            id: s.id,
            slideNumber: s.slideNumber,
            title: s.title,
            subTitle: s.subTitle,
            contentParagraphs: s.contentParagraphs,
            accentColor: s.accentColor
          }))
        }
      : presentation;

    const existing = getAllSavedPresentations();
    const updated = [
      compactPresentation,
      ...existing.filter(p => p.id !== compactPresentation.id)
    ].slice(0, 8);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Failed to save presentation metadata to localStorage:', err);
  }
}

export function getAllSavedPresentations(): PPTXPresentation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function getAllAvailablePresentations(): PPTXPresentation[] {
  const uploaded = getAllSavedPresentations();
  return [...uploaded, ...BUILT_IN_PRESENTATIONS];
}
