import test from "node:test";
import assert from "node:assert/strict";
import * as cv from "../site/cv.js";
import * as ch from "../site/chart.js";
import { runPerson, makePeople } from "../eval/lib.mjs";

const lab = h => cv.rgbToLab(cv.hexToRgb(h));
const D = cv.cvdMatrix("deutan", 1), N = cv.cvdMatrix("normal", 0);

test("audit edge cases: 0, 1 and identical colours", () => {
  const a0 = cv.auditColours([], N); assert.equal(a0.n, 0); assert.equal(a0.score, 100); assert.equal(a0.worst, Infinity);
  const a1 = cv.auditColours([lab("#1F77B4")], N); assert.equal(a1.n, 0);
  const same = cv.auditColours([lab("#1F77B4"), lab("#1F77B4")], N);
  assert.equal(same.pairs[0].level, cv.LEVEL.same);
});

test("red/green clash for a full deutan, not for typical vision", () => {
  const cols = [lab("#D62728"), lab("#2CA02C")];
  assert.notEqual(cv.auditColours(cols, D).pairs[0].level, cv.LEVEL.clear);
  assert.equal(cv.auditColours(cols, N).pairs[0].level, cv.LEVEL.clear);
});

test("thin elements use the stricter threshold", () => {
  const cols = [lab("#1F77B4"), lab("#4E79A7")];
  const big = cv.auditColours(cols, N, [false, false]), thin = cv.auditColours(cols, N, [true, false]);
  assert.equal(big.pairs[0].th, cv.RISK); assert.equal(thin.pairs[0].th, cv.RISK_SMALL);
});

test("repair separates identical colours and leaves a clear palette alone", () => {
  const rep = cv.repairPalette([lab("#1F77B4"), lab("#1F77B4")], D);
  assert.ok(cv.dE00(cv.simLab(rep[0], D), cv.simLab(rep[1], D)) >= cv.RISK.hard);
  const clear = [lab("#1F77B4"), lab("#FF7F0E")];
  const kept = cv.repairPalette(clear, N);
  kept.forEach((c, i) => assert.equal(cv.rgbToHex(cv.labToRgb(c)), cv.rgbToHex(cv.labToRgb(clear[i]))));
});

test("palette generator is deterministic and separates colours", () => {
  const a = cv.generatePalette(5, D, lab("#FFFFFF")), b = cv.generatePalette(5, D, lab("#FFFFFF"));
  assert.deepEqual(a.colours, b.colours);
  assert.equal(a.colours.length, 5);
  assert.ok(a.worstYou >= cv.RISK.hard && a.worstTypical >= cv.RISK.hard);
});

test("exports: CSS, matplotlib and Excel snippets; Excel limited to 6 accents", () => {
  const hex = ["#1F77B4", "#FF7F0E", "#2CA02C", "#D62728", "#9467BD", "#8C564B", "#E377C2"];
  const ex = cv.exportPalette(hex);
  assert.match(ex.css, /--clashlens-7: #E377C2;/);
  assert.match(ex.matplotlib, /cycler\(color=CLASHLENS\)/);
  assert.match(ex.excel, /<a:accent6><a:srgbClr val="8C564B"\/><\/a:accent6>/);
  assert.doesNotMatch(ex.excel, /accent7/);
  assert.ok(ex.excelNote.length > 0);
});

function bars(colours, bg = "#FFFFFF") {
  const W = 120 * colours.length, H = 200, px = ch.makeImage(W, H, bg);
  colours.forEach((c, i) => ch.fillRect(px, W, 10 + i * 120, 20, 100, 160, c));
  return { px, W, H };
}

test("chart: bars give exactly their colours", () => {
  const { px, W, H } = bars(["#D62728", "#2CA02C", "#FF7F0E", "#1F77B4"]);
  const A = ch.analyseChart(px, W, H, D);
  assert.equal(A.data.length, 4);
  assert.ok(!A.continuous);
  assert.ok(A.small.every(s => !s));
});

test("chart: single colour and greys-only images fail clearly", () => {
  const one = ch.makeImage(50, 50, "#336699");
  assert.equal(ch.analyseChart(one, 50, 50, D).error, "single");
  const g = ch.makeImage(100, 100, "#FFFFFF"); ch.fillRect(g, 100, 10, 10, 40, 40, "#333333");
  assert.equal(ch.analyseChart(g, 100, 100, D).error, "nocolour");
});

test("chart: gradients are detected and never recoloured", () => {
  const W = 300, H = 120, px = ch.makeImage(W, H, "#FFFFFF");
  ch.gradient(px, W, 10, 10, 280, 100, ["#440154", "#21918C", "#FDE725"]);
  const A = ch.analyseChart(px, W, H, D);
  assert.ok(A.continuous);
  assert.equal(A.repaired, null);
  assert.deepEqual(ch.renderFix(px, W, H, A), px);
});

test("chart: thin lines are flagged as small; neutral pixels are never recoloured", () => {
  const W = 400, H = 200, px = ch.makeImage(W, H, "#FFFFFF");
  ch.line(px, W, H, 10, 50, 390, 60, 3, "#D62728");
  ch.line(px, W, H, 10, 120, 390, 130, 3, "#2CA02C");
  ch.fillRect(px, W, 10, 180, 100, 8, "#333333");          // grey "text"
  const A = ch.analyseChart(px, W, H, D);
  assert.equal(A.data.length, 2);
  assert.ok(A.small.every(Boolean));
  const out = ch.renderFix(px, W, H, A);
  const p = 183 * W + 50;
  assert.deepEqual([...out.slice(4 * p, 4 * p + 4)], [...px.slice(4 * p, 4 * p + 4)]);
});

test("chart: transparent pixels are composited onto white", () => {
  const W = 200, H = 100, px = new Uint8ClampedArray(W * H * 4);   // all transparent
  ch.fillRect(px, W, 10, 10, 80, 80, "#D62728");
  ch.fillRect(px, W, 110, 10, 80, 80, "#1F77B4");
  const A = ch.analyseChart(px, W, H, N);
  assert.ok(A.bg[0] > 99);
  assert.equal(A.data.length, 2);
});

test("simulation runs are reproducible with fixed seeds", () => {
  const people = makePeople(8, 2026);
  const run = () => people.map(p => runPerson(p, { R: cv.rng(4242 + p.id), trials: 10 }).est);
  const a = run(), b = run();
  assert.deepEqual(a.map(e => [e.type, e.sev, e.confidence]), b.map(e => [e.type, e.sev, e.confidence]));
});

test("WCAG contrast ratio: black/white is 21, same colour is 1", () => {
  assert.equal(Math.round(cv.contrast([0, 0, 0], [1, 1, 1])), 21);
  assert.equal(cv.contrast([0.5, 0.2, 0.9], [0.5, 0.2, 0.9]), 1);
});
