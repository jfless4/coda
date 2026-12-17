// Cor de cada capa: a mesma conta do Coda da TV (CoverColors.analyzeFull, teste24), portada para JS.
// Entra uma miniatura quadrada (64 px, pedida ao Plex); sai a chave de cor e a família da paleta do manual.
import { TOM, PROFUNDO } from './marca.js';

const NEUTRO = 4000;
const HUE_ORIGIN = 5.0;
const OK_MIN_CHROMA = 0.045, MIN_L = 0.12, MAX_L = 0.97, WINDOW = 9;
const WHITE_L = 0.62, GRAY_L = 0.28;
const W_CENTER = 0.4, W_EDGE = 1.2, BORDER_R = 0.875, GROUND_SHARE = 0.4, GROUND_BONUS = 1.25;
const NEUTRAL_IMPACT = [1.15, 1.0, 0.9];
const COLOR_OVER_WHITE = 0.18, VIVID_C = 0.12, TINT_MIN = 0.02, BORDER_PULL = 0.6;
const PINK_CHROMA = 0.14, PINK_L = 0.66;

export const F_BRANCO = 12, F_CINZA = 13, F_PRETO = 14;

function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function gam(c) {
  c = Math.max(0, Math.min(1, c));
  c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(c * 255);
}

export function oklab(R, G, B) {
  const r = lin(R / 255), g = lin(G / 255), b = lin(B / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

function fromOklab(L, a, b) {
  let l = L + 0.3963377774 * a + 0.2158037573 * b;
  let m = L - 0.1055613458 * a - 0.0638541728 * b;
  let s = L - 0.0894841775 * a - 1.2914855480 * b;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return [
    gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gam(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}

function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

// Matiz de cada cor do manual e onde termina cada família (o meio do caminho até a seguinte).
const BRAND_HUE = TOM.map(h => {
  const [, a, b] = oklab(...hex2rgb(h));
  const d = Math.atan2(b, a) * 180 / Math.PI;
  return d < 0 ? d + 360 : d;
});
const FAMILY_END = BRAND_HUE.map((a, i) => {
  if (i === 11) return 3600;
  let b = BRAND_HUE[(i + 1) % 12];
  if (b < a) b += 360;
  const mid = ((a + b) / 2 - HUE_ORIGIN + 720) % 360;
  return Math.round(mid * 10);
});

function pinkRed(hue, L, C) {
  if (hue < HUE_ORIGIN || hue >= 42) return false;
  if (C >= PINK_CHROMA) return L > PINK_L && hue < 26;
  return hue < 20 || L >= PINK_L;
}

/** px: RGBA de uma imagem quadrada W×W. Devolve {key, rgb}. */
export function analisar(px, W) {
  const N = 72;
  const area = new Float64Array(N), light = new Float64Array(N), cosW = new Float64Array(N), sinW = new Float64Array(N);
  const aSum = new Float64Array(N), bSum = new Float64Array(N), border = new Float64Array(N);
  const rawArea = new Float64Array(N), rawVivid = new Float64Array(N), vivArea = new Float64Array(N);
  const nArea = [0, 0, 0], nLight = [0, 0, 0], nBorder = [0, 0, 0];
  let tot = 0, borderTot = 0, tint = 0, rawTot = 0;
  const half = W / 2;
  for (let i = 0, n = W * W; i < n; i++) {
    const o = i * 4;
    if (px[o + 3] < 128) continue;
    const cx = (i % W) + 0.5 - half, cy = Math.floor(i / W) + 0.5 - half;
    const rr = Math.max(Math.abs(cx), Math.abs(cy)) / half;
    const wt = W_CENTER + W_EDGE * rr * rr;
    const edge = rr >= BORDER_R;
    if (edge) borderTot++;
    const [L, a, b] = oklab(px[o], px[o + 1], px[o + 2]);
    const C = Math.sqrt(a * a + b * b);
    tot += wt; rawTot++;
    if (C < OK_MIN_CHROMA || L < MIN_L || L > MAX_L) {
      const k = L >= WHITE_L ? 0 : L >= GRAY_L ? 1 : 2;
      if (k === 1 && C >= TINT_MIN && C < OK_MIN_CHROMA && L >= MIN_L && L <= MAX_L) {
        const f = (C - TINT_MIN) / (OK_MIN_CHROMA - TINT_MIN);
        tint += wt * f;
        nArea[k] += wt * (1 - f);
      } else nArea[k] += wt;
      nLight[k] += L * wt;
      if (edge) nBorder[k]++;
      continue;
    }
    let hue = Math.atan2(b, a) * 180 / Math.PI;
    if (hue < 0) hue += 360;
    const bin = Math.floor(hue / 5) % N;
    const rad = hue * Math.PI / 180;
    area[bin] += wt; light[bin] += L * wt; aSum[bin] += a * wt; bSum[bin] += b * wt;
    cosW[bin] += C * wt * Math.cos(rad); sinW[bin] += C * wt * Math.sin(rad);
    if (edge) border[bin]++;
    rawArea[bin]++;
    const v = Math.min(1, C / VIVID_C);
    rawVivid[bin] += v; vivArea[bin] += wt * v;
  }
  if (tot === 0) return { key: NEUTRO + 500, rgb: [128, 128, 128] };
  const hw = WINDOW >> 1;
  let best = -1, bestB = 0, bestS = 0;
  for (let i = 0; i < N; i++) {
    let B = 0, VA = 0, VR = 0;
    for (let d = -hw; d <= hw; d++) {
      const k = (i + d + N) % N;
      B += border[k]; VA += vivArea[k]; VR += rawVivid[k];
    }
    const share = (VA / tot) * 0.5 + (rawTot > 0 ? VR / rawTot : 0) * 0.5;
    const S = share * (1 + BORDER_PULL * (borderTot > 0 ? B / borderTot : 0));
    if (S > bestS) { bestS = S; bestB = B; best = i; }
  }
  const share = [0, 0, 0, 0];
  for (let k = 0; k < 3; k++) share[k] = borderTot > 0 ? nBorder[k] / borderTot : 0;
  share[3] = borderTot > 0 && best >= 0 ? bestB / borderTot : 0;
  let ground = -1;
  for (let k = 0; k < 4; k++) if (share[k] >= GROUND_SHARE && (ground < 0 || share[k] > share[ground])) ground = k;
  const score = [0, 0, 0, 0];
  for (let k = 0; k < 3; k++) score[k] = nArea[k] * NEUTRAL_IMPACT[k] * (ground === k ? GROUND_BONUS : 1);
  let colorAll = tint;
  for (let i = 0; i < N; i++) colorAll += area[i];
  score[3] = best < 0 ? 0 : colorAll * (ground === 3 ? GROUND_BONUS : 1);
  let win = 3;
  for (let k = 0; k < 3; k++) if (score[k] >= score[win]) win = k;
  let colorVivid = 0;
  if (best >= 0 && rawTot > 0) {
    for (let d = -hw; d <= hw; d++) colorVivid += rawVivid[(best + d + N) % N];
    colorVivid /= rawTot;
  }
  if (win === 0 && colorVivid >= COLOR_OVER_WHITE) win = 3;
  if (win < 3) {
    const la = nArea[win] > 0 ? nLight[win] / nArea[win] : 0.5;
    return { key: NEUTRO + Math.round((1 - Math.max(0, Math.min(1, la))) * 1000), rgb: fromOklab(la, 0, 0) };
  }
  let cx = 0, sy = 0, sl = 0, sa = 0, ma = 0, mb = 0;
  for (let d = -hw; d <= hw; d++) {
    const k = (best + d + N) % N;
    cx += cosW[k]; sy += sinW[k]; sl += light[k]; sa += area[k]; ma += aSum[k]; mb += bSum[k];
  }
  const rgb = sa > 0 ? fromOklab(sl / sa, ma / sa, mb / sa) : [128, 128, 128];
  let hue = Math.atan2(sy, cx) * 180 / Math.PI;
  if (hue < 0) hue += 360;
  const L = sa > 0 ? sl / sa : 0.5;
  const Cm = sa > 0 ? Math.hypot(ma / sa, mb / sa) : 0;
  let key;
  if (pinkRed(hue, L, Cm)) key = 3590 + Math.round(Math.max(0, Math.min(42, hue)) * 9 / 42);
  else key = Math.round(((hue - HUE_ORIGIN + 360) % 360) * 10);
  return { key: Math.min(3599, key), rgb };
}

/** Família da chave: 0–11 as cores do manual; 12 brancos, 13 cinzas, 14 pretos; -1 sem cor calculada. */
export function familia(key) {
  if (key == null || key < 0) return -1;
  if (key >= NEUTRO) {
    const l = 1 - (key - NEUTRO) / 1000;
    return l >= WHITE_L ? F_BRANCO : l >= GRAY_L ? F_CINZA : F_PRETO;
  }
  if (key >= 3600) return 2;
  for (let f = 0; f < 12; f++) if (key < FAMILY_END[f]) return f;
  return 11;
}

/** Tom da marca da capa (null = capa sem cor) e o tom profundo que o acompanha. */
export function tom(key) { const f = familia(key); return f >= 0 && f < 12 ? TOM[f] : null; }
export function profundo(key) { const f = familia(key); return f >= 0 && f < 12 ? PROFUNDO[f] : null; }
