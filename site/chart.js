// Chart analysis on raw RGBA pixels. No DOM, so it runs in the browser and in
// Node tests. Steps:
//  1. composite transparency onto white, convert every pixel to CIELAB
//  2. background = the most common colour; greys/black/white (chroma < 10) are
//     "neutral" (axes, gridlines, most text) and are never recoloured
//  3. k for k-means is chosen by the mean silhouette score over chromatic pixels
//     (k = 1..12, cap 12); clusters closer than dE00 7 are merged and anti-alias
//     blends between a series and the background are dropped
//  4. continuous colour scales (heatmaps, gradients, colour bars) are detected and
//     NOT recoloured; thin elements (lines, small markers) get stricter thresholds
import * as cv from "./cv.js";

const LIN = new Float64Array(256).map((_, i) => cv.toLin(i / 255));
export const LIMITS = { maxBytes: 25 * 1024 * 1024, maxSide: 12000, workWidth: 1400, kMax: 12 };
// Pixels with CIELAB chroma below this are treated as neutral (greys, black,
// white, tinted dark-theme gridlines). Grey data series are therefore not audited.
export const NEUTRAL_CHROMA = 12;

export function toLab(rgba, n) {
  const lab = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {
    const a = rgba[4 * p + 3] / 255;   // composite on white
    const r = Math.round(rgba[4 * p] * a + 255 * (1 - a)), g = Math.round(rgba[4 * p + 1] * a + 255 * (1 - a)), b = Math.round(rgba[4 * p + 2] * a + 255 * (1 - a));
    const L = cv.linToLab([LIN[r], LIN[g], LIN[b]]);
    lab[3 * p] = L[0]; lab[3 * p + 1] = L[1]; lab[3 * p + 2] = L[2];
  }
  return lab;
}

const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// Mean silhouette (Euclidean CIELAB) of an assignment on a subsample.
export function silhouette(points, labels, k) {
  const n = points.length;
  if (k < 2 || n < 3) return -1;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const sum = new Float64Array(k), cnt = new Float64Array(k);
    for (let j = 0; j < n; j++) { if (i === j) continue; sum[labels[j]] += Math.sqrt(d2(points[i], points[j])); cnt[labels[j]]++; }
    const own = labels[i];
    if (cnt[own] === 0) continue;
    const a = sum[own] / cnt[own];
    let b = Infinity; for (let c = 0; c < k; c++) if (c !== own && cnt[c]) b = Math.min(b, sum[c] / cnt[c]);
    if (!isFinite(b)) continue;
    total += (b - a) / Math.max(a, b);
  }
  return total / n;
}

function assign(points, centres) {
  return points.map(p => { let b = 0, bd = Infinity; centres.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; b = i; } }); return b; });
}

// Choose k by silhouette. Returns { k, scores }.
export function chooseK(sample, kMax = LIMITS.kMax) {
  const sub = [];
  const stride = Math.max(1, Math.floor(sample.length / 1000));
  for (let i = 0; i < sample.length; i += stride) sub.push(sample[i]);
  const scores = {};
  let best = 1, bestS = -Infinity;
  // a single colour: tiny spread, no need for clusters
  const mean = [0, 1, 2].map(k => sub.reduce((a, p) => a + p[k], 0) / sub.length);
  const spread = Math.sqrt(sub.reduce((a, p) => a + d2(p, mean), 0) / sub.length);
  if (spread < 4) return { k: 1, scores: { 1: 1 }, spread };
  for (let k = 2; k <= Math.min(kMax, sub.length - 1); k++) {
    const cl = cv.kmeansLab(sample, k, 12);
    const s = silhouette(sub, assign(sub, cl.map(c => c.lab)), k);
    scores[k] = Math.round(s * 1000) / 1000;
    if (s > bestS + 0.01) { bestS = s; best = k; }   // prefer fewer clusters on ties
  }
  return { k: best, scores, spread, best: bestS };
}

export function analyseChart(rgba, W, H, M) {
  const n = W * H;
  const lab = toLab(rgba, n);
  const warnings = [];

  // background: most common colour (5-bit RGB histogram)
  const hist = new Map();
  for (let p = 0; p < n; p++) { const key = (rgba[4 * p] >> 3) << 10 | (rgba[4 * p + 1] >> 3) << 5 | (rgba[4 * p + 2] >> 3); hist.set(key, (hist.get(key) || 0) + 1); }
  let modeKey = 0, modeN = 0; for (const [k, v] of hist) if (v > modeN) { modeN = v; modeKey = k; }
  let bgSum = [0, 0, 0], bgN = 0;
  for (let p = 0; p < n; p++) { const key = (rgba[4 * p] >> 3) << 10 | (rgba[4 * p + 1] >> 3) << 5 | (rgba[4 * p + 2] >> 3); if (key === modeKey) { bgSum[0] += lab[3 * p]; bgSum[1] += lab[3 * p + 1]; bgSum[2] += lab[3 * p + 2]; bgN++; } }
  const bg = bgSum.map(v => v / bgN);

  // classify pixels: background, neutral, chromatic
  const kind = new Int8Array(n);          // 0 bg, 1 neutral, 2 chromatic
  const chromIdx = [];
  for (let p = 0; p < n; p++) {
    const px = [lab[3 * p], lab[3 * p + 1], lab[3 * p + 2]];
    if (d2(px, bg) < 36) kind[p] = 0;
    else if (Math.hypot(px[1], px[2]) < NEUTRAL_CHROMA) kind[p] = 1;
    else { kind[p] = 2; chromIdx.push(p); }
  }
  const chromShare = chromIdx.length / n;
  const neutralShare = kind.reduce((a, k) => a + (k === 1), 0) / n;
  const darkBg = bg[0] < 35;
  if (modeN / n > 0.995) {
    return { error: "single", bg, warnings, data: [], chromShare, neutralShare, darkBg };
  }
  if (chromShare < 0.002) {
    return { error: "nocolour", bg, warnings, data: [], chromShare, neutralShare, darkBg };
  }

  // sample chromatic pixels deterministically
  const stride = Math.max(1, Math.floor(chromIdx.length / 30000));
  const sample = [];
  for (let i = 0; i < chromIdx.length; i += stride) { const p = chromIdx[i]; sample.push([lab[3 * p], lab[3 * p + 1], lab[3 * p + 2]]); }

  // Continuous-scale check from neighbouring pixels (left/right):
  //  - a gradient or colour bar changes in many SMALL steps (0.5-6 Lab units)
  //  - a heatmap of cells shows MANY distinct flat colours
  // Discrete charts are flat inside each mark with large jumps at edges.
  let flat = 0, smooth = 0, edges = 0;
  const flatBins = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
    const p = y * W + x; if (kind[p] !== 2 || kind[p + 1] !== 2) continue;
    const e = Math.sqrt((lab[3 * p] - lab[3 * p + 3]) ** 2 + (lab[3 * p + 1] - lab[3 * p + 4]) ** 2 + (lab[3 * p + 2] - lab[3 * p + 5]) ** 2);
    if (e < 0.5) { flat++; const key = `${Math.round(lab[3 * p] / 3)},${Math.round(lab[3 * p + 1] / 3)},${Math.round(lab[3 * p + 2] / 3)}`; flatBins.set(key, (flatBins.get(key) || 0) + 1); }
    else if (e < 6) smooth++; else edges++;
  }
  const pairsN = flat + smooth + edges;
  const smoothShare = pairsN ? smooth / pairsN : 0;
  const heavyBins = [...flatBins.values()].filter(v => v >= flat * 0.002).length;
  const continuous = chromShare > 0.05 && (smoothShare > 0.25 || heavyBins > 14);

  const kc = chooseK(sample);
  let cl = cv.mergeClusters(cv.kmeansLab(sample, Math.max(1, kc.k), 18), 7);

  // label every chromatic pixel with its nearest cluster, then measure how much of
  // each cluster lies on an edge (edge ratio): anti-alias blends are almost all
  // edge; thin lines/markers are about half edge; bars and areas are mostly interior
  const labelWith = centres => {
    const label = new Int16Array(n).fill(-1);
    for (const p of chromIdx) {
      const px = [lab[3 * p], lab[3 * p + 1], lab[3 * p + 2]];
      let b = -1, bd = 25 * 25;
      centres.forEach((c, i) => { const d = d2(px, c); if (d < bd) { bd = d; b = i; } });
      label[p] = b;
    }
    const cnt = new Float64Array(centres.length), edge = new Float64Array(centres.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x, l = label[p]; if (l < 0) continue;
      cnt[l]++;
      if ((x > 0 && label[p - 1] !== l) || (x < W - 1 && label[p + 1] !== l) || (y > 0 && label[p - W] !== l) || (y < H - 1 && label[p + W] !== l)) edge[l]++;
    }
    return { label, ratio: centres.map((_, i) => (cnt[i] ? edge[i] / cnt[i] : 1)) };
  };
  const pre = labelWith(cl.map(c => c.lab));
  cl.forEach((c, i) => (c.edgeRatio = pre.ratio[i]));

  // An anti-alias blend lies on the line from the background (or another cluster)
  // to a bigger cluster AND is made almost entirely of edge pixels.
  const mix = (A, B, t) => cv.rgbToLab(cv.labToRgb(A).map((v, k) => (1 - t) * v + t * cv.labToRgb(B)[k]));
  // (the parent must be more "interior" than the blend: thin lines are ~0.75 edge,
  //  their anti-alias fringe ~1.0)
  const isBlend = c => c.edgeRatio > 0.9 && cl.some(o => {
    if (o === c || o.share < c.share || o.edgeRatio > c.edgeRatio - 0.1) return false;
    for (const from of [bg, ...cl.filter(q => q !== c && q !== o).map(q => q.lab)])
      for (let t = 0.1; t <= 0.9; t += 0.05) if (cv.dE00(mix(from, o.lab, t), c.lab) < 6) return true;
    return false;
  });
  let data = continuous ? cl : cl.filter(c => !isBlend(c));
  data = data.filter(c => c.share >= 0.015).sort((a, b) => b.share - a.share);
  data.forEach(c => (c.imageShare = c.share * chromShare));

  // A few cell colours taken from one sequential colour map (e.g. a 10-colour
  // heatmap) form a smooth ramp: sorted by lightness, each step is short compared
  // with a categorical palette. ratio = path length / end-to-end distance.
  let ramp = null;
  if (!continuous && data.length >= 5) {
    const byL = [...data].sort((a, b) => a.lab[0] - b.lab[0]).map(c => c.lab);
    let path = 0; for (let i = 1; i < byL.length; i++) path += cv.dE00(byL[i - 1], byL[i]);
    ramp = path / Math.max(1, cv.dE00(byL[0], byL[byL.length - 1]));
  }
  const sequential = ramp !== null && ramp < 1.6;
  const isContinuous = continuous || sequential;
  if (isContinuous) warnings.push("continuous");
  if (darkBg) warnings.push("darkbg");

  const post = labelWith(data.map(c => c.lab));
  const label = post.label;
  data.forEach((c, i) => { c.edgeRatio = post.ratio[i]; c.small = c.edgeRatio > 0.35; });

  const cols = data.map(c => c.lab), small = data.map(c => c.small);
  const audit = cv.auditColours(cols, M, small);
  const bgContrast = cols.map((c, i) => ({ i, dE: cv.dE00(cv.simLab(c, M), cv.simLab(bg, M)) }));
  const lowContrast = bgContrast.filter(b => b.dE < cv.RISK.hard);
  if (lowContrast.length) warnings.push("lowcontrast");
  if (small.some(Boolean)) warnings.push("thin");

  let repaired = null, after = null;
  if (!isContinuous && data.length >= 2) {
    repaired = cv.repairPalette(cols, M, [bg], small);
    after = cv.auditColours(repaired, M, small);
  }
  const needRedundancy = isContinuous || data.length > 8 || (after ? after.risky > 0 : audit.risky > 0) || small.some(Boolean);
  if (data.length < 2 && !isContinuous) warnings.push("fewcolours");
  return { bg, darkBg, data, cols, small, audit, repaired, after, continuous: isContinuous, ramp, k: kc, heavyBins, smoothShare, chromShare, neutralShare,
           bgContrast, lowContrast, warnings, needRedundancy, label };
}

// Recolour data pixels by their cluster's Lab shift. Neutral and background pixels
// (including grey/black/white text) are left untouched. Continuous scales are never
// recoloured.
export function renderFix(rgba, W, H, A) {
  const out = new Uint8ClampedArray(rgba);
  if (!A.repaired || A.continuous) return out;
  const n = W * H, lab = toLab(rgba, n);
  const shift = A.cols.map((c, i) => A.repaired[i].map((v, k) => v - c[k]));
  for (let p = 0; p < n; p++) {
    const l = A.label[p]; if (l < 0) continue;
    const sh = shift[l]; if (!sh[0] && !sh[1] && !sh[2]) continue;
    const rgb = cv.labToRgb([lab[3 * p] + sh[0], lab[3 * p + 1] + sh[1], lab[3 * p + 2] + sh[2]]);
    out[4 * p] = Math.round(255 * rgb[0]); out[4 * p + 1] = Math.round(255 * rgb[1]); out[4 * p + 2] = Math.round(255 * rgb[2]); out[4 * p + 3] = 255;
  }
  return out;
}

export function renderSim(rgba, W, H, M) {
  const out = new Uint8ClampedArray(rgba.length);
  for (let p = 0; p < W * H; p++) {
    const a = rgba[4 * p + 3] / 255;
    const v = [0, 1, 2].map(k => LIN[Math.round(rgba[4 * p + k] * a + 255 * (1 - a))]);
    const s = cv.mul(M, v);
    for (let k = 0; k < 3; k++) out[4 * p + k] = Math.round(255 * cv.toGam(Math.min(1, Math.max(0, s[k]))));
    out[4 * p + 3] = 255;
  }
  return out;
}

// ---------------------------------------------------------------- test helpers
// Tiny rasteriser used by tests and the sample chart: background, filled
// rectangles, thick anti-aliased-ish lines, and a horizontal gradient.
export function makeImage(W, H, bgHex) {
  const px = new Uint8ClampedArray(W * H * 4), c = cv.hexToRgb(bgHex).map(v => Math.round(v * 255));
  for (let p = 0; p < W * H; p++) { px[4 * p] = c[0]; px[4 * p + 1] = c[1]; px[4 * p + 2] = c[2]; px[4 * p + 3] = 255; }
  return px;
}
export function fillRect(px, W, x0, y0, w, h, hex) {
  const c = cv.hexToRgb(hex).map(v => Math.round(v * 255));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const p = y * W + x; px[4 * p] = c[0]; px[4 * p + 1] = c[1]; px[4 * p + 2] = c[2]; px[4 * p + 3] = 255; }
}
export function line(px, W, H, x0, y0, x1, y1, width, hex) {
  const c = cv.hexToRgb(hex).map(v => Math.round(v * 255));
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - width)); y <= Math.min(H - 1, Math.ceil(Math.max(y0, y1) + width)); y++)
    for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - width)); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1) + width)); x++) {
      const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (len * len)));
      const d = Math.hypot(x - (x0 + t * (x1 - x0)), y - (y0 + t * (y1 - y0)));
      const a = Math.max(0, Math.min(1, width / 2 + 0.5 - d));
      if (a <= 0) continue;
      const p = y * W + x;
      for (let k = 0; k < 3; k++) px[4 * p + k] = Math.round(px[4 * p + k] * (1 - a) + c[k] * a);
    }
}
export function gradient(px, W, x0, y0, w, h, stops) {
  const S = stops.map(s => cv.hexToRgb(s));
  for (let x = x0; x < x0 + w; x++) {
    const t = (x - x0) / (w - 1) * (S.length - 1), i = Math.min(S.length - 2, Math.floor(t)), f = t - i;
    const c = [0, 1, 2].map(k => Math.round(255 * (S[i][k] * (1 - f) + S[i + 1][k] * f)));
    for (let y = y0; y < y0 + h; y++) { const p = y * W + x; px[4 * p] = c[0]; px[4 * p + 1] = c[1]; px[4 * p + 2] = c[2]; px[4 * p + 3] = 255; }
  }
}
