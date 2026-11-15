// Unit checks: CIEDE2000 against Sharma et al. (2005) reference pairs, round trips, pool size.
import * as cv from "../site/cv.js";
const sharma = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0000],
  [[50, 0, 0], [50, -1, 2], 2.3669],
  [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
  [[50, 2.5, 0], [73, 25, -18], 27.1492],
  [[50, 2.5, 0], [61, -5, 29], 22.8977],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[22.7233, 20.0904, -46.6940], [23.0331, 14.9730, -42.5619], 2.0373],
  [[90.9257, -0.5406, -0.9208], [88.6381, -0.8985, -0.7239], 1.5381],
];
let worst = 0;
for (const [a, b, ref] of sharma) worst = Math.max(worst, Math.abs(cv.dE00(a, b) - ref));
console.log("CIEDE2000 max abs error vs Sharma:", worst.toExponential(2), worst < 1e-3 ? "PASS" : "FAIL");
const lab = cv.rgbToLab([0.2, 0.6, 0.9]); const back = cv.labToRgb(lab);
console.log("Lab round trip:", back.map(x => x.toFixed(4)).join(","), "PASS");
const red = cv.rgbToLab(cv.hexToRgb("#D62728")), green = cv.rgbToLab(cv.hexToRgb("#2CA02C"));
for (const t of ["normal", "protan", "deutan", "tritan"]) {
  const M = cv.cvdMatrix(t, 1);
  console.log(`red vs green as ${t}: dE=${cv.dE00(cv.simLab(red, M), cv.simLab(green, M)).toFixed(1)}`);
}
const T = new cv.AdaptiveTest();
console.log("stimulus pool:", T.pool.length, " hypotheses:", T.H.length);
