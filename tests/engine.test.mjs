// node --test tests/      (no dependencies; Node 18+)
import test from "node:test";
import assert from "node:assert/strict";
import * as cv from "../site/cv.js";

// Sharma, Wu & Dalal (2005), CIEDE2000 test data (selected pairs).
const SHARMA = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
  [[50, 2.8361, -74.0200], [50, 0, -82.7485], 3.4412],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0000],
  [[50, -1.1848, -84.8006], [50, 0, -82.7485], 1.0000],
  [[50, -0.9009, -85.5211], [50, 0, -82.7485], 1.0000],
  [[50, 0, 0], [50, -1, 2], 2.3669],
  [[50, -1, 2], [50, 0, 0], 2.3669],
  [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
  [[50, 2.5, 0], [73, 25, -18], 27.1492],
  [[50, 2.5, 0], [61, -5, 29], 22.8977],
  [[50, 2.5, 0], [56, -27, -3], 31.9030],
  [[50, 2.5, 0], [58, 24, 15], 19.4535],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[63.0109, -31.0961, -5.8663], [62.8187, -29.7946, -4.0864], 1.2630],
  [[22.7233, 20.0904, -46.6940], [23.0331, 14.9730, -42.5619], 2.0373],
  [[90.8027, -2.0831, 1.4410], [91.1528, -1.6435, 0.0447], 1.4441],
  [[90.9257, -0.5406, -0.9208], [88.6381, -0.8985, -0.7239], 1.5381],
  [[6.7747, -0.2908, -2.4247], [5.8714, -0.0985, -2.2286], 0.6377],
  [[2.0776, 0.0795, -1.1350], [0.9033, -0.0636, -0.5514], 0.9082],
];

test("CIEDE2000 matches Sharma et al. (2005) reference pairs to 1e-4", () => {
  for (const [a, b, ref] of SHARMA) assert.ok(Math.abs(cv.dE00(a, b) - ref) < 1e-4, `${a} vs ${b}: ${cv.dE00(a, b)} != ${ref}`);
});

test("CIEDE2000 is symmetric and zero for identical colours", () => {
  assert.equal(cv.dE00([40, 10, -20], [40, 10, -20]), 0);
  assert.ok(Math.abs(cv.dE00([40, 10, -20], [55, -5, 3]) - cv.dE00([55, -5, 3], [40, 10, -20])) < 1e-9);
});

test("sRGB <-> CIELAB round trip", () => {
  for (const rgb of [[0, 0, 0], [1, 1, 1], [0.2, 0.6, 0.9], [1, 0, 0], [0.5, 0.5, 0.5]]) {
    const back = cv.labToRgb(cv.rgbToLab(rgb));
    rgb.forEach((v, i) => assert.ok(Math.abs(v - back[i]) < 1e-5));   // published inverse matrix is rounded
  }
  const white = cv.rgbToLab([1, 1, 1]);
  assert.ok(Math.abs(white[0] - 100) < 1e-3 && Math.abs(white[1]) < 1e-3 && Math.abs(white[2]) < 1e-3);
});

test("hex parsing rejects junk and accepts short form", () => {
  assert.equal(cv.hexToRgb("banana"), null);
  assert.equal(cv.hexToRgb("#12"), null);
  assert.deepEqual(cv.hexToRgb("#fff"), [1, 1, 1]);
  assert.equal(cv.rgbToHex(cv.hexToRgb("#1f77b4")), "#1F77B4");
});

const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const close = (A, B, tol = 1e-9) => A.every((r, i) => r.every((v, j) => Math.abs(v - B[i][j]) < tol));

test("CVD matrices: identity at strength 0, Machado table at strength 1", () => {
  for (const t of cv.TYPES) assert.ok(close(cv.cvdMatrix(t, 0), I));
  assert.ok(close(cv.cvdMatrix("normal", 1), I));
  // Machado severity-1.0 rows each sum to ~1, so white stays white
  for (const t of cv.TYPES) cv.mul(cv.cvdMatrix(t, 1), [1, 1, 1]).forEach(v => assert.ok(Math.abs(v - 1) < 1e-5));
  // half strength is halfway between identity and full
  const half = cv.cvdMatrix("protan", 0.5), full = cv.cvdMatrix("protan", 1);
  assert.ok(close(half, full.map((r, i) => r.map((v, j) => 0.5 * v + 0.5 * I[i][j]))));
});

test("full dichromat cannot see its own confusion direction", () => {
  const ref = [0.4, 0.4, 0.4];
  for (const t of cv.TYPES) {
    const dir = cv.confusionDir(t), M = cv.cvdMatrix(t, 1);
    const tst = ref.map((v, i) => v + 0.15 * dir[i]);
    const dFull = cv.dE00(cv.simLab(cv.linToLab(ref), M), cv.simLab(cv.linToLab(tst), M));
    const dTyp = cv.dE00(cv.linToLab(ref), cv.linToLab(tst));
    // Machado's protan/deutan matrices are (near) rank 2, so the direction is invisible.
    // The tritan matrix is not: about a quarter of the difference survives. This is a
    // known weakness of the tritan model and is documented on the page.
    const limit = t === "tritan" ? 0.3 : 0.02;
    assert.ok(dFull < limit * dTyp, `${t}: ${dFull} vs ${dTyp}`);
  }
});

test("monochromacy maps every colour to a grey", () => {
  const M = cv.cvdMatrix("mono", 1);
  for (const hex of ["#D62728", "#2CA02C", "#1F77B4"]) {
    const lab = cv.simLab(cv.rgbToLab(cv.hexToRgb(hex)), M);
    assert.ok(Math.hypot(lab[1], lab[2]) < 1e-3);
  }
});

test("Vienot model keeps white and its anchor primary unchanged", () => {
  for (const [t, anchor] of [["protan", [0, 0, 1]], ["deutan", [0, 0, 1]], ["tritan", [1, 0, 0]]]) {
    const V = cv.vienotMatrix(t, 1);
    cv.mul(V, [1, 1, 1]).forEach(v => assert.ok(Math.abs(v - 1) < 1e-9));
    cv.mul(V, anchor).forEach((v, i) => assert.ok(Math.abs(v - anchor[i]) < 1e-9));
  }
  // and agrees with Machado that red and green are confusable for a full deutan
  const red = cv.rgbToLab(cv.hexToRgb("#D62728")), green = cv.rgbToLab(cv.hexToRgb("#2CA02C"));
  for (const M of [cv.cvdMatrix("deutan", 1), cv.vienotMatrix("deutan", 1)])
    assert.ok(cv.dE00(cv.simLab(red, M), cv.simLab(green, M)) < 12);
});

test("screening labels separate dichromacy-like and anomalous-like strengths", () => {
  assert.match(cv.cvdClass("deutan", 1), /deuteranopia/);
  assert.match(cv.cvdClass("deutan", 0.5), /deuteranomaly/);
  assert.equal(cv.cvdClass("normal", 0), "typical");
});

test("random generator and stimulus pool are reproducible", () => {
  const a = cv.rng(42), b = cv.rng(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
  const p1 = cv.stimulusPool(7), p2 = cv.stimulusPool(7);
  assert.equal(p1.length, p2.length);
  assert.deepEqual(p1[17], p2[17]);
});

test("adaptive test identifies a noiseless full deuteranope and typical viewer", () => {
  for (const [type, sev] of [["deutan", 1], ["normal", 0], ["tritan", 1]]) {
    const T = new cv.AdaptiveTest({ chromatic: true }), M = cv.cvdMatrix(type, sev);
    for (let q = 0; q < 20; q++) {
      const i = T.nextStimulus(), st = T.pool[i];
      T.answer(i, cv.dE00chroma(cv.simLab(st.ref, M), cv.simLab(st.test, M)) > 2.5);
    }
    const e = T.estimate();
    assert.equal(e.type, type);
    assert.ok(e.sevLo <= e.sev + 1e-9 && e.sev <= e.sevHi + 1e-9);
  }
});

test("posterior stays a probability distribution", () => {
  const T = new cv.AdaptiveTest();
  for (let q = 0; q < 5; q++) T.answer(T.nextStimulus(), q % 2 === 0);
  const s = T.post.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(s - 1) < 1e-9);
  const e = T.estimate();
  assert.ok(Math.abs(Object.values(e.typeP).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
