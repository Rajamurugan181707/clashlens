// LEGACY (v1.0): kept for reference only. Superseded by eval/run_all.mjs, which
// uses fixed seeds, a mismatched observer model, retest and ablations.
// How well does the adaptive test recover a person's colour vision?
// Simulated people deliberately differ from the model: off-grid severity and
// threshold, steeper psychometric slope, more guessing.
import * as cv from "../site/cv.js";
import { writeFileSync } from "fs";

const N = 400, CHECK = [8, 12, 16, 20, 25, 30];
const R = cv.rng(2026);
const base = new cv.AdaptiveTest();          // reuse the precomputed tables
function freshTest() {
  const t = Object.create(cv.AdaptiveTest.prototype);
  Object.assign(t, { states: base.states, H: base.H, pool: base.pool, P: base.P });
  const nS = t.states.length;
  t.post = Float64Array.from(t.H.map(h => (h.si === 0 ? 0.5 : 0.5 / (nS - 1)) / cv.THETAS.length));
  t.used = new Set(); t.history = [];
  return t;
}
const truthModel = { guess: 0.15, lapse: 0.02, beta: 2.5 };

function person(k) {
  const type = ["normal", "protan", "deutan", "tritan"][k % 4];
  const sev = type === "normal" ? 0 : 0.15 + 0.85 * R();
  return { type, sev, theta: 1.2 + 5.3 * R(), M: cv.cvdMatrix(type, sev) };
}
function respond(p, stim) {
  const d = cv.dE00(cv.simLab(stim.ref, p.M), cv.simLab(stim.test, p.M));
  return R() < cv.pCorrect(d, p.theta, truthModel);
}
const res = { adaptive: {}, random: {} };
for (const mode of ["adaptive", "random"]) for (const c of CHECK) res[mode][c] = { correct: 0, n: 0, sevErr: [], conf: {}, band: {}, agree: 0, agreeN: 0, tp: 0, fp: 0, fn: 0 };
// Downstream task: colour pairs from common chart palettes. Does the estimated
// profile flag the same pairs as risky ("< 12 dE00") as the person's true vision?
const PALS = {
  tableau10: ["#4E79A7","#F28E2B","#E15759","#76B7B2","#59A14F","#EDC948","#B07AA1","#FF9DA7","#9C755F","#BAB0AC"],
  matplotlib: ["#1F77B4","#FF7F0E","#2CA02C","#D62728","#9467BD","#8C564B","#E377C2","#7F7F7F","#BCBD22","#17BECF"],
  excel: ["#4472C4","#ED7D31","#A5A5A5","#FFC000","#5B9BD5","#70AD47","#264478","#9E480E","#636363","#997300"],
  trafficLight: ["#D7191C","#FDAE61","#FFFFBF","#A6D96A","#1A9641"],
};
const PAIRS = [];
for (const p of Object.values(PALS)) { const L = p.map(h => cv.rgbToLab(cv.hexToRgb(h))); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) PAIRS.push([L[i], L[j]]); }
const risky = (M, th = 12) => PAIRS.map(([a, b]) => cv.dE00(cv.simLab(a, M), cv.simLab(b, M)) < th);
const people = Array.from({ length: N }, (_, k) => person(k));
for (const mode of ["adaptive", "random"]) {
  for (const p of people) {
    const t = freshTest();
    for (let trial = 1; trial <= Math.max(...CHECK); trial++) {
      const i = mode === "adaptive" ? t.nextStimulus() : t.nextStimulus(R);
      t.answer(i, respond(p, t.pool[i]));
      if (CHECK.includes(trial)) {
        const e = t.estimate(), r = res[mode][trial];
        r.n++; if (e.type === p.type) r.correct++;
        const key = p.type + ">" + e.type; r.conf[key] = (r.conf[key] || 0) + 1;
        if (p.type !== "normal" && e.type === p.type) r.sevErr.push(Math.abs(e.sev - p.sev));
        const band = p.type === "normal" ? "typical" : p.sev < 0.4 ? "mild (<0.4)" : p.sev < 0.7 ? "moderate" : "strong (>=0.7)";
        r.band[band] = r.band[band] || [0, 0]; r.band[band][1]++; if (e.type === p.type) r.band[band][0]++;
        if (trial === 20 || trial === 30 || trial === 12) {
          const a = risky(p.M), b = risky(cv.cvdMatrix(e.type, e.sev));
          a.forEach((x, q) => { r.agreeN++; if (x === b[q]) r.agree++; if (x && b[q]) r.tp++; if (!x && b[q]) r.fp++; if (x && !b[q]) r.fn++; });
        }
      }
    }
  }
}
const out = {};
for (const mode of ["adaptive", "random"]) {
  out[mode] = CHECK.map(c => {
    const r = res[mode][c];
    return { trials: c, typeAccuracy: r.correct / r.n,
             sevMAE: r.sevErr.reduce((a, b) => a + b, 0) / Math.max(1, r.sevErr.length), confusion: r.conf,
             byBand: Object.fromEntries(Object.entries(r.band).map(([k, v]) => [k, v[0] / v[1]])),
             pairAgreement: r.agreeN ? r.agree / r.agreeN : null,
             riskRecall: r.agreeN ? r.tp / Math.max(1, r.tp + r.fn) : null,
             riskPrecision: r.agreeN ? r.tp / Math.max(1, r.tp + r.fp) : null };
  });
  console.log(mode); for (const o of out[mode]) console.log(`  ${o.trials} trials  type acc ${(100 * o.typeAccuracy).toFixed(1)}%  severity MAE ${o.sevMAE.toFixed(3)}  recall ${o.riskRecall ? (100*o.riskRecall).toFixed(1)+"%" : "-"} precision ${o.riskPrecision ? (100*o.riskPrecision).toFixed(1)+"%" : "-"}  bands ${JSON.stringify(Object.fromEntries(Object.entries(o.byBand).map(([k,v])=>[k,Math.round(100*v)])))}`);
}
console.log("adaptive @20 confusion:", out.adaptive.find(o => o.trials === 20).confusion);
// baseline for the pair task: assume everyone is a full deuteranope (common advice)
function baseline(Mb) { let tp = 0, fp = 0, fn = 0;
  for (const p of people) { if (p.type === "normal") continue; const a = risky(p.M), b = risky(Mb);
    a.forEach((x, q) => { if (x && b[q]) tp++; if (!x && b[q]) fp++; if (x && !b[q]) fn++; }); }
  return { recall: tp / (tp + fn), precision: tp / (tp + fp) }; }
const bD = baseline(cv.cvdMatrix("deutan", 1)), bT = baseline(cv.cvdMatrix("normal", 0));
let atp = 0, afp = 0, afn = 0;   // adaptive @20 restricted to people with CVD, for a fair comparison
console.log(`baseline (CVD people only) assume full deutan: recall ${(100*bD.recall).toFixed(1)}% precision ${(100*bD.precision).toFixed(1)}%`);
console.log(`baseline assume typical vision: recall ${(100*bT.recall).toFixed(1)}%`);
const agD = 0, agN = 1, agT = 0;
writeFileSync("eval/legacy_eval.json", JSON.stringify({ N, truthModel, nPairs: PAIRS.length, baseline: { deutanFull: bD, typical: bT }, ...out }));
