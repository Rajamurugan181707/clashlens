// Runs every simulation behind the "How accurate is it?" section and writes
// site/eval.json and docs/simulation-results.md. Deterministic: fixed seeds.
//   node eval/run_all.mjs            (about a minute)
import { writeFileSync, mkdirSync } from "fs";
import * as cv from "../site/cv.js";
import { SEEDS, TRUTH, makePeople, runPerson, band, observerMatrix, pairScore, risky, pct } from "./lib.mjs";

const N = 400, N_MONO = 40, Q = 20, CURVE = [8, 12, 16, 20, 25, 30];
const t0 = Date.now();
const people = makePeople(N, SEEDS.people, { mono: N_MONO });
const cvdPeople = people.filter(p => p.type !== "normal" && p.type !== "mono");

// generic evaluation of one configuration at Q questions
function evaluate(cfg, pop = people, seed = SEEDS.responses) {
  const R = cv.rng(seed), Rsel = cv.rng(SEEDS.random);
  const byBand = {}, conf = {}, sevErr = [], pair = { tp: 0, fp: 0, fn: 0 };
  let correct = 0, n = 0, flagged = 0;
  for (const p of pop) {
    const r = runPerson(p, { ...cfg, R, Rsel, trials: Q });
    if (!r.catchPassed) flagged++;
    const e = r.est, b = band(p);
    byBand[b] = byBand[b] || [0, 0]; byBand[b][1]++; if (e.type === p.type) byBand[b][0]++;
    conf[`${p.type}>${e.type}`] = (conf[`${p.type}>${e.type}`] || 0) + 1;
    if (p.type !== "mono") { n++; if (e.type === p.type) correct++; }
    if (p.type !== "normal" && p.type !== "mono" && e.type === p.type) sevErr.push(Math.abs(e.sev - p.sev));
    if (p.type !== "normal" && p.type !== "mono") pairScore(observerMatrix(p, cfg.family || "machado"), cv.cvdMatrix(e.type, e.sev), pair);
  }
  return {
    typeAccuracy: correct / n,
    byBand: Object.fromEntries(Object.entries(byBand).map(([k, v]) => [k, v[0] / v[1]])),
    sevMAE: sevErr.reduce((a, b) => a + b, 0) / Math.max(1, sevErr.length),
    riskRecall: pair.tp / Math.max(1, pair.tp + pair.fn), riskPrecision: pair.tp / Math.max(1, pair.tp + pair.fp),
    falseFlagRate: flagged / pop.length, confusion: conf,
  };
}

// ---- A main: deployed configuration, matched (Machado) people, curve adaptive vs random
const deployed = { family: "machado", chromatic: true, adaptive: true };
const main = evaluate(deployed);
function curve(adaptive) {
  const R = cv.rng(SEEDS.responses), Rsel = cv.rng(SEEDS.random), acc = Object.fromEntries(CURVE.map(c => [c, [0, 0]]));
  for (const p of people.filter(p => p.type !== "mono")) {
    const r = runPerson(p, { ...deployed, adaptive, R, Rsel, trials: Math.max(...CURVE), checks: CURVE });
    for (const c of CURVE) { acc[c][1]++; if (r.at[c].type === p.type) acc[c][0]++; }
  }
  return CURVE.map(c => ({ trials: c, typeAccuracy: acc[c][0] / acc[c][1] }));
}
const curves = { adaptive: curve(true), random: curve(false) };
console.log(`main done ${(Date.now() - t0) / 1000}s`);

// ---- A1 mismatch: people simulated with the Vienot (1999) model
const mismatch = evaluate({ ...deployed, family: "vienot" });
// ---- B7 lightness jitter on/off, under both people models
const noJitterMatched = evaluate({ ...deployed, chromatic: false });
const noJitterMismatch = evaluate({ ...deployed, family: "vienot", chromatic: false });
console.log(`mismatch done ${(Date.now() - t0) / 1000}s`);

// ---- A2 test-retest: same people, two independent answer streams
function retest(family) {
  const pop = people.filter(p => p.type !== "mono").slice(0, 200);
  const RA = cv.rng(SEEDS.retestA), RB = cv.rng(SEEDS.retestB);
  let typeAgree = 0, sevAgree = 0, sevPairs = 0, sevDiff = [];
  for (const p of pop) {
    const a = runPerson(p, { ...deployed, family, R: RA }).est, b = runPerson(p, { ...deployed, family, R: RB }).est;
    if (a.type === b.type) {
      typeAgree++;
      if (a.type !== "normal") { sevPairs++; const d = Math.abs(a.sev - b.sev); sevDiff.push(d); if (d <= 0.2) sevAgree++; }
    }
  }
  return { n: pop.length, typeAgreement: typeAgree / pop.length, strengthWithin02: sevAgree / Math.max(1, sevPairs),
           meanStrengthDiff: sevDiff.reduce((x, y) => x + y, 0) / Math.max(1, sevDiff.length), strengthPairs: sevPairs };
}
const retestRes = { machado: retest("machado"), vienot: retest("vienot") };
console.log(`retest done ${(Date.now() - t0) / 1000}s`);

// ---- A3 ablation
const noGuessModel = { guess: 0.001, lapse: 0.001, beta: 2 };
const ablation = {
  full: { matched: main, mismatch },
  randomQuestions: { matched: evaluate({ ...deployed, adaptive: false }), mismatch: evaluate({ ...deployed, family: "vienot", adaptive: false }) },
  noGuessLapseModel: { matched: evaluate({ ...deployed, model: noGuessModel }), mismatch: evaluate({ ...deployed, family: "vienot", model: noGuessModel }) },
  noLightnessJitter: { matched: noJitterMatched, mismatch: noJitterMismatch },
};
// catch questions: careless answerers vs genuine people
function careless(kind) {
  const R = cv.rng(SEEDS.careless), pop = makePeople(200, SEEDS.careless);
  const answer = kind === "cantTell" ? () => false : r => r() < 1 / 3;
  let flagged = 0, confidentWrongCvd = 0;
  for (const p of pop) {
    const r = runPerson(p, { ...deployed, R, answer });
    if (!r.catchPassed) flagged++;
    else if (r.est.type !== "normal" && r.est.confidence >= 0.8) confidentWrongCvd++;
  }
  // without catch questions every run would end in a saved result
  let noCatchConfident = 0;
  const R2 = cv.rng(SEEDS.careless);
  for (const p of pop) { const r = runPerson(p, { ...deployed, R: R2, answer }); if (r.est.type !== "normal" && r.est.confidence >= 0.8) noCatchConfident++; }
  return { n: pop.length, flaggedWithCatch: flagged / pop.length, confidentCvdResultWithCatch: confidentWrongCvd / pop.length,
           confidentCvdResultWithoutCatch: noCatchConfident / pop.length };
}
ablation.catchQuestions = { alwaysCantTell: careless("cantTell"), randomClicking: careless("random"),
                            genuinePeopleFalselyFlagged: main.falseFlagRate };
console.log(`ablation done ${(Date.now() - t0) / 1000}s`);

// ---- B7 how big is the lightness shortcut? For each pool pair aimed at a full
// dichromat, compare the L* difference predicted by Vienot vs Machado.
const tb = new cv.AdaptiveTest({ chromatic: false });
let cue = 0, cueN = 0;
for (const st of tb.pool) for (const type of cv.TYPES) {
  const Mm = cv.cvdMatrix(type, 1), Mv = cv.vienotMatrix(type, 1);
  const dm = cv.dE00(cv.simLab(st.ref, Mm), cv.simLab(st.test, Mm));
  if (dm > 2) continue;                       // only pairs Machado calls invisible
  cueN++;
  const a = cv.simLab(st.ref, Mv), b = cv.simLab(st.test, Mv);
  if (Math.abs(a[0] - b[0]) >= 2) cue++;
}
const lightnessCue = { pairsInvisibleUnderMachado: cueN, withLstarDiff2UnderVienot: cue, share: cue / Math.max(1, cueN), jitterL: cv.JITTER_L };

// ---- baseline for the pair task: "assume everyone is a full deuteranope"
const base = { tp: 0, fp: 0, fn: 0 };
for (const p of cvdPeople) pairScore(cv.cvdMatrix(p.type, p.sev), cv.cvdMatrix("deutan", 1), base);
const baseline = { deutanFull: { recall: base.tp / (base.tp + base.fn), precision: base.tp / (base.tp + base.fp) } };

const out = { version: cv.VERSION, seeds: SEEDS, N, nMono: N_MONO, questions: Q, truthModel: TRUTH, inferenceModel: cv.MODEL,
  deployed: { lightnessJitter: true, jitterL: cv.JITTER_L, catchQuestions: 2 },
  main, curves, mismatch, retest: retestRes, ablation, lightnessCue, baseline, nPairs: risky(cv.cvdMatrix("normal", 0)).length };
writeFileSync("site/eval.json", JSON.stringify(out));

// human-readable summary
const row = (name, m) => `| ${name} | ${pct(m.typeAccuracy)}% | ${pct(m.byBand["strong (>=0.7)"])}% | ${pct(m.byBand["mild (<0.4)"])}% | ${pct(m.byBand.typical)}% | ${(10 * m.sevMAE).toFixed(2)} | ${pct(m.riskRecall)}% | ${pct(m.riskPrecision)}% |`;
const md = `# Simulation results (generated by eval/run_all.mjs, ClashLens ${cv.VERSION})

All numbers come from **simulated people**, not real participants. Seeds: ${JSON.stringify(SEEDS)}.
${N} people (100 typical, 100 protan, 100 deutan, 100 tritan; strength U(0.15,1); threshold U(1.2,6.5) dE00) plus ${N_MONO} monochromats.
Truth answer model: guess ${TRUTH.guess}, lapse ${TRUTH.lapse}, slope ${TRUTH.beta} (inference assumes ${cv.MODEL.guess}/${cv.MODEL.lapse}/${cv.MODEL.beta}).
${Q} adaptive questions + 2 catch questions. Type accuracy excludes monochromats (reported separately).
Pair recall/precision: colour pairs from 4 common palettes, people with CVD only.

| Configuration | Type accuracy | Strong (>=0.7) | Mild (<0.4) | Typical | Strength MAE (/10) | Pair recall | Pair precision |
|---|---|---|---|---|---|---|---|
${row("Deployed, people = Machado (same model)", main)}
${row("Deployed, people = Vienot 1999 (mismatch)", mismatch)}
${row("Random questions, Machado", ablation.randomQuestions.matched)}
${row("Random questions, Vienot", ablation.randomQuestions.mismatch)}
${row("No guess/lapse model, Machado", ablation.noGuessLapseModel.matched)}
${row("No guess/lapse model, Vienot", ablation.noGuessLapseModel.mismatch)}
${row("No lightness jitter, Machado", ablation.noLightnessJitter.matched)}
${row("No lightness jitter, Vienot", ablation.noLightnessJitter.mismatch)}

Monochromats identified: Machado ${pct(main.byBand.mono)}%, Vienot ${pct(mismatch.byBand.mono)}%.
Baseline "assume full deuteranopia" for the pair task: recall ${pct(baseline.deutanFull.recall)}%, precision ${pct(baseline.deutanFull.precision)}%.

## Test-retest (same simulated person, two independent answer streams)
| People model | Same type both times | Strength within +/-2 of 10 (same CVD type) | Mean strength difference (/10) |
|---|---|---|---|
| Machado | ${pct(retestRes.machado.typeAgreement)}% | ${pct(retestRes.machado.strengthWithin02)}% | ${(10 * retestRes.machado.meanStrengthDiff).toFixed(2)} |
| Vienot | ${pct(retestRes.vienot.typeAgreement)}% | ${pct(retestRes.vienot.strengthWithin02)}% | ${(10 * retestRes.vienot.meanStrengthDiff).toFixed(2)} |

## Catch questions
| Answerer | Flagged (no result saved) | Confident (>=80%) CVD result WITH catch | ... WITHOUT catch |
|---|---|---|---|
| Always "Can't tell" | ${pct(ablation.catchQuestions.alwaysCantTell.flaggedWithCatch)}% | ${pct(ablation.catchQuestions.alwaysCantTell.confidentCvdResultWithCatch)}% | ${pct(ablation.catchQuestions.alwaysCantTell.confidentCvdResultWithoutCatch)}% |
| Random clicking | ${pct(ablation.catchQuestions.randomClicking.flaggedWithCatch)}% | ${pct(ablation.catchQuestions.randomClicking.confidentCvdResultWithCatch)}% | ${pct(ablation.catchQuestions.randomClicking.confidentCvdResultWithoutCatch)}% |
Genuine people falsely flagged by the catch questions: ${pct(main.falseFlagRate)}%.

## Lightness shortcut
Of ${lightnessCue.pairsInvisibleUnderMachado} (pair, type) combinations that the Machado model says a full dichromat cannot see (dE00 <= 2),
${pct(lightnessCue.share)}% show an L* difference of 2 or more under the Vienot model, i.e. a real dichromat might answer them from brightness alone.
The deployed test therefore jitters each square by +/-${cv.JITTER_L} L* and scores only chromatic differences.
`;
mkdirSync("docs", { recursive: true });
writeFileSync("docs/simulation-results.md", md);
console.log(md);
console.log(`total ${(Date.now() - t0) / 1000}s`);
