// Shared simulation helpers. Every random stream has a fixed, named seed so all
// numbers on the page can be regenerated exactly (see docs/REPRODUCIBILITY.md).
import * as cv from "../site/cv.js";

export const SEEDS = { pool: cv.POOL_SEED, people: 2026, responses: 4242, retestA: 777, retestB: 778, careless: 99, random: 31 };

// "Truth" response model of simulated people. Deliberately NOT the inference
// model (cv.MODEL = guess 0.1, lapse 0.03, beta 2): more guessing, steeper slope.
export const TRUTH = { guess: 0.15, lapse: 0.02, beta: 2.5 };

const tableCache = new Map();
export function tables({ chromatic = true, model = cv.MODEL } = {}) {
  const key = JSON.stringify({ chromatic, model });
  if (!tableCache.has(key)) tableCache.set(key, new cv.AdaptiveTest({ chromatic, model }).tables());
  return tableCache.get(key);
}

// People: equal numbers of typical, protan, deutan, tritan; strength U(0.15, 1);
// threshold U(1.2, 6.5) dE00. Optional monochromats as a separate small group.
export function makePeople(n, seed, { mono = 0 } = {}) {
  const R = cv.rng(seed), out = [];
  for (let k = 0; k < n; k++) {
    const type = ["normal", "protan", "deutan", "tritan"][k % 4];
    out.push({ id: k, type, sev: type === "normal" ? 0 : 0.15 + 0.85 * R(), theta: 1.2 + 5.3 * R() });
  }
  for (let k = 0; k < mono; k++) out.push({ id: n + k, type: "mono", sev: 1, theta: 1.2 + 5.3 * R() });
  return out;
}

// family: "machado" (same simulation as inference) or "vienot" (different model)
export const observerMatrix = (p, family) => (family === "vienot" ? cv.vienotMatrix(p.type, p.sev) : cv.cvdMatrix(p.type, p.sev));

// One answer. With lightness jitter the person can only use the chromatic part.
export function respond(p, Mtrue, stim, chromatic, R) {
  const d = (chromatic ? cv.dE00chroma : cv.dE00)(cv.simLab(stim.ref, Mtrue), cv.simLab(stim.test, Mtrue));
  return R() < cv.pCorrect(d, p.theta, TRUTH);
}
// Catch question: L* 45 vs 75 at the same hue -> dE00 about 25 for every vision type.
export function respondCatch(p, R) { return R() < cv.pCorrect(25, p.theta, TRUTH); }

export const band = p => (p.type === "normal" ? "typical" : p.type === "mono" ? "mono" : p.sev < 0.4 ? "mild (<0.4)" : p.sev < 0.7 ? "moderate" : "strong (>=0.7)");

// Run the test for one person. Returns the estimate after `trials` questions and
// at each checkpoint in `checks`, plus whether the two catch questions passed.
export function runPerson(p, { family = "machado", chromatic = true, model = cv.MODEL, adaptive = true, trials = 20, checks = [], R, Rsel = null, answer = null }) {
  const t = new cv.AdaptiveTest({ tables: tables({ chromatic, model }) });
  const Mtrue = observerMatrix(p, family);
  const at = {};
  for (let q = 1; q <= trials; q++) {
    const i = adaptive ? t.nextStimulus() : t.nextStimulus(Rsel);
    const ok = answer ? answer(R) : respond(p, Mtrue, t.pool[i], chromatic, R);
    t.answer(i, ok);
    if (checks.includes(q)) at[q] = t.estimate();
  }
  const catches = [0, 1].map(() => (answer ? answer(R) : respondCatch(p, R)));
  return { est: t.estimate(), at, catchPassed: catches.every(Boolean) };
}

// Colour pairs from common chart palettes, for the "does it flag the right
// pairs?" task. Risky = dE00 < 12 under the given vision.
export const PALS = {
  tableau10: ["#4E79A7", "#F28E2B", "#E15759", "#76B7B2", "#59A14F", "#EDC948", "#B07AA1", "#FF9DA7", "#9C755F", "#BAB0AC"],
  matplotlib: ["#1F77B4", "#FF7F0E", "#2CA02C", "#D62728", "#9467BD", "#8C564B", "#E377C2", "#7F7F7F", "#BCBD22", "#17BECF"],
  excel: ["#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47", "#264478", "#9E480E", "#636363", "#997300"],
  trafficLight: ["#D7191C", "#FDAE61", "#FFFFBF", "#A6D96A", "#1A9641"],
};
export const PAIRS = [];
for (const p of Object.values(PALS)) { const L = p.map(h => cv.rgbToLab(cv.hexToRgb(h))); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) PAIRS.push([L[i], L[j]]); }
export const risky = (M, th = cv.RISK.hard) => PAIRS.map(([a, b]) => cv.dE00(cv.simLab(a, M), cv.simLab(b, M)) < th);
export function pairScore(truthM, estM, acc) {
  const a = risky(truthM), b = risky(estM);
  a.forEach((x, q) => { if (x && b[q]) acc.tp++; if (!x && b[q]) acc.fp++; if (x && !b[q]) acc.fn++; });
}
export const pct = x => Math.round(1000 * x) / 10;
