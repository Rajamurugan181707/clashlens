// Colour-vision engine: colour science, CVD simulation, Bayesian observer model,
// chart colour extraction and palette repair. Runs in the browser and in Node.
// Screening and design aid only -- not a medical diagnosis.

export const VERSION = "1.1.0";
export const POOL_SEED = 7;

// ---------------------------------------------------------------- colour maths
export const toLin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const toGam = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);

export function hexToRgb(h) {
  h = h.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}
export const rgbToHex = rgb =>
  "#" + rgb.map(v => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();

export function linToLab([r, g, b]) {
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
  const Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
  const f = t => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function labToLin([L, a, b]) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = t => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  const X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ];
}
export const rgbToLab = rgb => linToLab(rgb.map(toLin));
// WCAG 2.x contrast ratio between two sRGB colours (1 to 21).
export function contrast(a, b) {
  const Y = c => { const [r, g, bl] = c.map(toLin); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [hi, lo] = [Y(a), Y(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
export const labToRgb = lab => labToLin(lab).map(v => toGam(clamp01(v)));
export const inGamut = lab => labToLin(lab).every(v => v >= -1e-4 && v <= 1 + 1e-4);

// CIEDE2000 (Sharma, Wu & Dalal 2005)
export function dE00([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (b, a) => { if (a === 0 && b === 0) return 0; const t = Math.atan2(b, a) * deg; return t < 0 ? t + 360 : t; };
  const h1p = h(b1, a1p), h2p = h(b2, a2p);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbp /= 2;
    else hbp = h1p + h2p < 360 ? (hbp + 360) / 2 : (hbp - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad)
    + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.20 * Math.cos((4 * hbp - 63) * rad);
  const dTh = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(2 * dTh * rad) * RC;
  return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
}

// ---------------------------------------------------------------- CVD simulation
// Machado, Oliveira & Fernandes (2009), severity 1.0 matrices, linear RGB.
// Partial severities: linear blend between the identity and the severity-1.0
// matrix. NOTE: Machado et al. publish matrices at 0.1 severity steps and
// interpolate between neighbouring tables; our identity-to-full blend is a
// simplification of that (TODO: replace with the published 0.1-step tables,
// copied from the paper's supplementary data, not from memory).
export const TYPES = ["protan", "deutan", "tritan"];
export const TYPE_LABEL = { normal: "Typical colour vision", protan: "Protan (red-weak)", deutan: "Deutan (green-weak)",
  tritan: "Tritan (blue-weak)", mono: "Possible monochromacy" };
const MACHADO = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// Monochromacy (achromatopsia): every colour collapses to its luminance (Rec.709 Y).
const MONO = [0, 1, 2].map(() => [0.2126729, 0.7151522, 0.0721750]);
export function cvdMatrix(type, sev) {
  if (type === "normal" || sev <= 0) return I3.map(r => [...r]);
  if (type === "mono") return MONO.map(r => [...r]);
  const M = MACHADO[type];
  return M.map((row, i) => row.map((v, j) => sev * v + (1 - sev) * (i === j ? 1 : 0)));
}

// Screening label: strength >= 0.9 behaves like dichromacy (-opia), lower like
// anomalous trichromacy (-omaly). A screening estimate only; an anomaloscope is
// needed to tell the two apart clinically.
export function cvdClass(type, sev) {
  if (type === "normal") return "typical";
  if (type === "mono") return "monochromacy (not confirmable here)";
  const opia = { protan: "protanopia", deutan: "deuteranopia", tritan: "tritanopia" }[type];
  const omaly = { protan: "protanomaly", deutan: "deuteranomaly", tritan: "tritanomaly" }[type];
  return sev >= 0.9 ? `${opia}-like (dichromacy range)` : `${omaly}-like (anomalous trichromacy range)`;
}

// Second, independent dichromacy model used ONLY to validate the test under
// model mismatch: the single-plane LMS projection of Vienot, Brettel & Mollon
// (1999). RGB->LMS uses the matrix given in that paper. The projection plane for
// protan/deutan passes through black, the display white and the blue primary (as
// in the paper); the paper does not cover tritanopia, so for tritan we use the
// plane through black, white and the red primary (our extension, unvalidated).
const RGB2LMS = [[17.8824, 43.5161, 4.11935], [3.45565, 27.1554, 3.86714], [0.0299566, 0.184309, 1.46709]];
export function inv3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
          [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
          [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
export const matMul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
export function vienotMatrix(type, sev = 1) {
  if (type === "normal" || sev <= 0) return I3.map(r => [...r]);
  if (type === "mono") return MONO.map(r => [...r]);
  const lms = v => RGB2LMS.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  const W = lms([1, 1, 1]), A = lms(type === "tritan" ? [1, 0, 0] : [0, 0, 1]);
  const lost = { protan: 0, deutan: 1, tritan: 2 }[type];
  const keep = [0, 1, 2].filter(k => k !== lost);
  // solve lost = x*keep0 + y*keep1 through W and A
  const det = W[keep[0]] * A[keep[1]] - W[keep[1]] * A[keep[0]];
  const x = (W[lost] * A[keep[1]] - W[keep[1]] * A[lost]) / det;
  const y = (W[keep[0]] * A[lost] - W[lost] * A[keep[0]]) / det;
  const P = I3.map(r => [...r]);
  P[lost] = [0, 0, 0]; P[lost][keep[0]] = x; P[lost][keep[1]] = y;
  const full = matMul(inv3(RGB2LMS), matMul(P, RGB2LMS));
  return full.map((row, i) => row.map((v, j) => sev * v + (1 - sev) * (i === j ? 1 : 0)));
}
export const mul = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export const simLin = (lin, M) => mul(M, lin).map(clamp01);
export const simLab = (lab, M) => linToLab(simLin(labToLin(lab).map(clamp01), M));

// "Invisible" direction for a full dichromat: (near) null space of its matrix.
export function confusionDir(type) {
  const M = MACHADO[type];
  const [a, b] = [M[0], M[1]];
  const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const n = Math.hypot(...v);
  return v.map(x => x / n);
}

// ---------------------------------------------------------------- observer model
// Hypothesis = (type, severity, threshold). Probability of picking the odd patch:
//   P = g + (1 - g - lapse) * (1 - exp(-(dE/theta)^beta))
// With lightness jitter on, squares differ randomly in L*, so only the chromatic
// part of the difference (dE00 with L* equalised) is informative.
export const SEVS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
export const THETAS = [1.5, 2.5, 4, 6];
export const MODEL = { guess: 0.1, lapse: 0.03, beta: 2 };
export const JITTER_L = 3;                    // +/- L* units per square

export const dE00chroma = (a, b) => dE00([50, a[1], a[2]], [50, b[1], b[2]]);

export function visionStates() {
  const s = [{ type: "normal", sev: 0 }];
  for (const t of TYPES) for (const v of SEVS) s.push({ type: t, sev: v });
  s.push({ type: "mono", sev: 1 });
  return s.map(x => ({ ...x, M: cvdMatrix(x.type, x.sev) }));
}
export function hypotheses(states) {
  const H = [];
  states.forEach((st, si) => THETAS.forEach(th => H.push({ si, theta: th })));
  return H;
}
export const pCorrect = (dE, theta, m = MODEL) =>
  m.guess + (1 - m.guess - m.lapse) * (1 - Math.exp(-Math.pow(dE / theta, m.beta)));

// Pseudo-random generator so the stimulus pool is identical for everyone.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Stimulus pool: pairs along each type's confusion line at several sizes,
// plus random-direction pairs that pin down the general threshold.
export function stimulusPool(seed = 7) {
  const R = rng(seed), pool = [];
  const targets = [3, 5, 8, 12, 17, 24, 32];
  const tryPair = (ref, dir) => {
    for (const target of targets) {
      for (const sign of [1, -1]) {
        let lo = 0, hi = 0.8, best = null;
        for (let it = 0; it < 30; it++) {
          const t = (lo + hi) / 2;
          const lin = ref.map((v, i) => v + sign * t * dir[i]);
          if (lin.some(v => v < 0 || v > 1)) { hi = t; continue; }
          const d = dE00(linToLab(ref), linToLab(lin));
          best = { lin, d };
          if (d < target) lo = t; else hi = t;
        }
        if (best && Math.abs(best.d - target) < 0.6) {
          pool.push({ ref: linToLab(ref), test: linToLab(best.lin), dENormal: best.d });
          break;
        }
      }
    }
  };
  for (const type of TYPES) {
    const dir = confusionDir(type);
    for (let k = 0; k < 14; k++) {
      const L = 45 + R() * 30;
      let ref; for (let g = 0; g < 50; g++) { const lab = [L, (R() - 0.5) * 60, (R() - 0.5) * 60]; if (inGamut(lab)) { ref = labToLin(lab).map(clamp01); break; } }
      if (ref) tryPair(ref, dir);
    }
  }
  for (let k = 0; k < 40; k++) {
    const lab = [40 + R() * 40, (R() - 0.5) * 50, (R() - 0.5) * 50];
    if (!inGamut(lab)) continue;
    const ang = R() * 2 * Math.PI, el = (R() - 0.5) * 0.6, d = 1 + R() * 4;
    const t = [lab[0] + d * Math.sin(el) * 0.8, lab[1] + d * Math.cos(ang), lab[2] + d * Math.sin(ang)];
    if (inGamut(t)) pool.push({ ref: lab, test: t, dENormal: dE00(lab, t) });
  }
  return pool;
}

// Precompute P(correct) for every stimulus x hypothesis.
export function likelihoodTable(pool, states, H, { chromatic = false, model = MODEL } = {}) {
  const d = chromatic ? dE00chroma : dE00;
  return pool.map(st => {
    const dEs = states.map(s => d(simLab(st.ref, s.M), simLab(st.test, s.M)));
    return Float64Array.from(H.map(h => pCorrect(dEs[h.si], h.theta, model)));
  });
}

// Prior: half the mass on typical vision (most people who take a check have it),
// monochromacy very rare, the rest spread over the CVD states.
export function prior(states, H) {
  const pState = states.map(s => (s.type === "normal" ? 0.5 : s.type === "mono" ? 0.002 : 0.498 / (states.length - 2)));
  return Float64Array.from(H.map(h => pState[h.si] / THETAS.length));
}

export class AdaptiveTest {
  // opts: { seed, chromatic (lightness jitter on), model (guess/lapse/beta), tables }
  constructor(opts = {}) {
    if (typeof opts === "number") opts = { seed: opts };
    const { seed = POOL_SEED, chromatic = true, model = MODEL, tables = null } = opts;
    this.opts = { seed, chromatic, model };
    if (tables) Object.assign(this, tables);
    else {
      this.states = visionStates();
      this.H = hypotheses(this.states);
      this.pool = stimulusPool(seed);
      this.P = likelihoodTable(this.pool, this.states, this.H, { chromatic, model });
    }
    this.post = prior(this.states, this.H);
    this.used = new Set();
    this.history = [];
  }
  tables() { return { states: this.states, H: this.H, pool: this.pool, P: this.P }; }
  stateMarginal(post = this.post) {
    const m = new Float64Array(this.states.length);
    this.H.forEach((h, i) => (m[h.si] += post[i]));
    return m;
  }
  static entropy(p) { let e = 0; for (const x of p) if (x > 1e-12) e -= x * Math.log2(x); return e; }
  // Expected information gain about the (type, severity) state.
  nextStimulus(random = null) {
    const cand = this.pool.map((_, i) => i).filter(i => !this.used.has(i));
    if (random) return cand[Math.floor(random() * cand.length)];
    const H0 = AdaptiveTest.entropy(this.stateMarginal());
    let best = -1, bestGain = -Infinity;
    for (const i of cand) {
      const L = this.P[i];
      let pc = 0; for (let j = 0; j < L.length; j++) pc += this.post[j] * L[j];
      const postC = new Float64Array(L.length), postW = new Float64Array(L.length);
      for (let j = 0; j < L.length; j++) { postC[j] = this.post[j] * L[j] / pc; postW[j] = this.post[j] * (1 - L[j]) / (1 - pc); }
      const gain = H0 - (pc * AdaptiveTest.entropy(this.stateMarginal(postC)) + (1 - pc) * AdaptiveTest.entropy(this.stateMarginal(postW)));
      if (gain > bestGain) { bestGain = gain; best = i; }
    }
    return best;
  }
  answer(i, correct) {
    this.used.add(i);
    this.history.push({ i, correct });
    const L = this.P[i];
    let z = 0;
    for (let j = 0; j < L.length; j++) { this.post[j] *= correct ? L[j] : 1 - L[j]; z += this.post[j]; }
    for (let j = 0; j < L.length; j++) this.post[j] /= z;
  }
  // Top type, posterior-mean strength, 80 % credible strength range, type probabilities.
  estimate() {
    const m = this.stateMarginal();
    const typeP = { normal: 0, protan: 0, deutan: 0, tritan: 0, mono: 0 };
    this.states.forEach((s, i) => (typeP[s.type] += m[i]));
    const type = Object.keys(typeP).reduce((a, b) => (typeP[a] >= typeP[b] ? a : b));
    let sev = 0, sevLo = 0, sevHi = 0;
    if (type === "mono") { sev = sevLo = sevHi = 1; }
    else if (type !== "normal") {
      const idx = this.states.map((s, i) => i).filter(i => this.states[i].type === type);
      const z = idx.reduce((a, i) => a + m[i], 0);
      sev = idx.reduce((a, i) => a + m[i] * this.states[i].sev, 0) / z;
      let c = 0; sevLo = null;
      for (const i of idx) { c += m[i] / z; if (sevLo === null && c >= 0.1) sevLo = this.states[i].sev; if (c >= 0.9) { sevHi = this.states[i].sev; break; } }
      if (!sevHi) sevHi = 1;
      // the reported range always contains the point estimate
      sevLo = Math.min(sevLo, sev); sevHi = Math.max(sevHi, sev);
    }
    // chance that the person has any CVD at all (used for "can't be excluded" wording)
    const pAnyCvd = 1 - typeP.normal;
    return { type, sev, sevLo, sevHi, typeP, confidence: typeP[type], pAnyCvd, cls: cvdClass(type, sev) };
  }
}

// ---------------------------------------------------------------- chart audit
export function kmeansLab(pixels, k, iters = 18, seed = 3) {
  // pixels: array of Lab triples. k-means++ init, deterministic.
  const R = rng(seed), n = pixels.length;
  const C = [pixels[Math.floor(R() * n)]];
  const d2 = new Float64Array(n).fill(Infinity);
  while (C.length < k) {
    let sum = 0;
    for (let i = 0; i < n; i++) { const c = C[C.length - 1]; const d = (pixels[i][0] - c[0]) ** 2 + (pixels[i][1] - c[1]) ** 2 + (pixels[i][2] - c[2]) ** 2; if (d < d2[i]) d2[i] = d; sum += d2[i]; }
    let r = R() * sum, i = 0; for (; i < n - 1 && r > d2[i]; i++) r -= d2[i];
    C.push(pixels[i]);
  }
  const lab = new Int32Array(n);
  for (let it = 0; it < iters; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      let b = 0, bd = Infinity;
      for (let c = 0; c < C.length; c++) { const d = (pixels[i][0] - C[c][0]) ** 2 + (pixels[i][1] - C[c][1]) ** 2 + (pixels[i][2] - C[c][2]) ** 2; if (d < bd) { bd = d; b = c; } }
      lab[i] = b; const s = S[b]; s[0] += pixels[i][0]; s[1] += pixels[i][1]; s[2] += pixels[i][2]; s[3]++;
    }
    for (let c = 0; c < C.length; c++) if (S[c][3]) C[c] = [S[c][0] / S[c][3], S[c][1] / S[c][3], S[c][2] / S[c][3]];
  }
  const share = C.map((_, c) => 0); for (let i = 0; i < n; i++) share[lab[i]]++;
  return C.map((c, i) => ({ lab: c, share: share[i] / n }));
}

// Merge clusters that are near-identical for typical vision (anti-aliasing splits).
export function mergeClusters(cl, tol = 6) {
  const out = [];
  for (const c of [...cl].sort((a, b) => b.share - a.share)) {
    const m = out.find(o => dE00(o.lab, c.lab) < tol);
    if (m) m.share += c.share; else out.push({ ...c });
  }
  return out;
}

export const chroma = lab => Math.hypot(lab[1], lab[2]);

// Pairwise readability of data colours for a viewer matrix M.
// Thresholds are HEURISTICS, not standards: CIEDE2000 is built so that about 1
// unit is a just-noticeable difference for large side-by-side patches; chart
// series must be told apart at a glance, often as thin lines, so we use 6 ("look
// the same") and 12 ("hard to tell apart"). Small elements (thin lines, small
// markers, legend swatches) need larger differences (Stone, Szafir & Setlur 2014,
// "An engineering model for color difference as a function of size"); we apply a
// heuristic 1.5x multiplier for them. TODO: calibrate both in the user study.
export const RISK = { same: 6, hard: 12 };
export const RISK_SMALL = { same: 9, hard: 18 };
export const LEVEL = { same: "look the same", hard: "hard to tell apart", clear: "clear" };
export function pairThreshold(smallA, smallB) { return smallA || smallB ? RISK_SMALL : RISK; }
export function auditColours(colours, M, small = []) {
  const sim = colours.map(c => simLab(c, M));
  const pairs = [];
  for (let i = 0; i < colours.length; i++) for (let j = i + 1; j < colours.length; j++) {
    const d = dE00(sim[i], sim[j]);
    const th = pairThreshold(small[i], small[j]);
    pairs.push({ i, j, dE: d, th, small: !!(small[i] || small[j]),
                 level: d < th.same ? LEVEL.same : d < th.hard ? LEVEL.hard : LEVEL.clear });
  }
  const worst = pairs.length ? Math.min(...pairs.map(p => p.dE)) : Infinity;
  const ok = pairs.filter(p => p.level === LEVEL.clear).length;
  const score = pairs.length ? Math.round(100 * pairs.reduce((s, p) => s + Math.min(1, p.dE / (p.th.hard * 5 / 3)), 0) / pairs.length) : 100;
  return { pairs, worst, score, ok, n: pairs.length, sim, risky: pairs.length - ok };
}

// Candidate colours spread across the sRGB gamut.
let _cand = null;
export function candidates() {
  if (_cand) return _cand;
  _cand = [];
  for (let L = 30; L <= 90; L += 7.5) for (let a = -90; a <= 90; a += 12) for (let b = -90; b <= 90; b += 12) {
    const lab = [L, a, b];
    if (inGamut(lab) && chroma(lab) > 20) _cand.push(lab);
  }
  return _cand;
}

// Greedy repair: keep colours that are already clear, re-pick the others to
// maximise the smallest difference as seen by BOTH the viewer and typical vision,
// staying close to the original where possible and away from fixed colours
// (background, greys). Both the viewer's and typical-vision differences include
// lightness, so lightness contrast is used as a cue (and kept for typical vision).
export function repairPalette(colours, M, fixed = [], small = []) {
  const cand = candidates();
  const simC = cand.map(c => simLab(c, M));
  const chosen = [], chosenSim = [], chosenSmall = [];
  const fixedSim = fixed.map(f => simLab(f, M));
  const out = new Array(colours.length);
  colours.forEach((orig, ci) => {
    const origSim = simLab(orig, M);
    let origOk = true;
    for (let q = 0; q < chosen.length; q++) {
      const th = pairThreshold(small[ci], chosenSmall[q]);
      if (dE00(origSim, chosenSim[q]) < th.hard || dE00(orig, chosen[q]) < th.hard) origOk = false;
    }
    for (let q = 0; q < fixed.length; q++) if (dE00(origSim, fixedSim[q]) < RISK.hard) origOk = false;
    if (origOk) { out[ci] = orig; chosen.push(orig); chosenSim.push(origSim); chosenSmall.push(!!small[ci]); return; }
    let best = 0, bestS = -Infinity;
    cand.forEach((c, j) => {
      let minD = 50;
      for (let q = 0; q < chosen.length; q++) minD = Math.min(minD, dE00(simC[j], chosenSim[q]), dE00(c, chosen[q]));
      for (let q = 0; q < fixed.length; q++) minD = Math.min(minD, dE00(simC[j], fixedSim[q]), dE00(c, fixed[q]));
      const s = Math.min(minD, 45) - 0.25 * dE00(c, orig);
      if (s > bestS) { bestS = s; best = j; }
    });
    out[ci] = cand[best]; chosen.push(cand[best]); chosenSim.push(simC[best]); chosenSmall.push(!!small[ci]);
  });
  return out;
}

// Generate N colours that stay apart for the viewer AND typical vision, and stand
// out from the background. Greedy max-min over the candidate grid; deterministic.
export function generatePalette(n, M, background = [12, 0, -2], { small = true } = {}) {
  const cand = candidates();
  const simC = cand.map(c => simLab(c, M));
  const bgSim = simLab(background, M);
  const picked = [];
  const score = j => {
    let m = Math.min(dE00(simC[j], bgSim), dE00(cand[j], background));
    for (const p of picked) m = Math.min(m, dE00(simC[j], simC[p]), dE00(cand[j], cand[p]));
    return m;
  };
  // start from the candidate farthest from the background for the viewer
  for (let k = 0; k < n; k++) {
    let best = -1, bestS = -Infinity;
    for (let j = 0; j < cand.length; j++) { if (picked.includes(j)) continue; const s = score(j); if (s > bestS) { bestS = s; best = j; } }
    if (best < 0) break;
    picked.push(best);
  }
  const colours = picked.map(j => cand[j]);
  const audit = auditColours(colours, M, colours.map(() => small));
  const typical = auditColours(colours, I3, colours.map(() => small));
  return { colours, worstYou: audit.worst, worstTypical: typical.worst, audit };
}

// ---------------------------------------------------------------- exports
export function exportPalette(hexes, name = "clashlens") {
  const list = hexes.map(h => h.toUpperCase());
  const css = ":root {\n" + list.map((h, i) => `  --${name}-${i + 1}: ${h};`).join("\n") + "\n}";
  const mpl = "from cycler import cycler\nimport matplotlib.pyplot as plt\n\n" +
    `${name.toUpperCase()} = [${list.map(h => `"${h}"`).join(", ")}]\n` +
    `plt.rcParams["axes.prop_cycle"] = cycler(color=${name.toUpperCase()})`;
  // Excel/Office theme colour scheme: accent1..accent6 only (Office limit).
  const acc = list.slice(0, 6);
  while (acc.length < 6) acc.push(list[acc.length % list.length] || "#808080");
  const excel = `<a:clrScheme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ClashLens">\n` +
    `  <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>\n  <a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>\n` +
    `  <a:dk2><a:srgbClr val="44546A"/></a:dk2>\n  <a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>\n` +
    acc.map((h, i) => `  <a:accent${i + 1}><a:srgbClr val="${h.slice(1)}"/></a:accent${i + 1}>`).join("\n") +
    `\n  <a:hlink><a:srgbClr val="0563C1"/></a:hlink>\n  <a:folHlink><a:srgbClr val="954F72"/></a:folHlink>\n</a:clrScheme>`;
  return { hex: list.join(" "), css, matplotlib: mpl, excel, excelNote: list.length > 6 ? "Office themes hold 6 accent colours; only the first 6 are included." : "" };
}
