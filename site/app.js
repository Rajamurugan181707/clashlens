import * as cv from "./cv.js";

const $ = s => document.querySelector(s);
const N_TRIALS = 20;
const KEY = "clashlens.profile";

// ------------------------------------------------------------ profile
let profile = { type: "normal", sev: 0, source: "default" };
try { const p = JSON.parse(localStorage.getItem(KEY) || "null"); if (p && p.type) profile = p; } catch (e) {}
const M = () => cv.cvdMatrix(profile.type, profile.sev);
const profName = p => p.type === "normal" ? "Typical vision" : `${cv.TYPE_LABEL[p.type]}, strength ${(p.sev * 10).toFixed(1)}/10`;
function saveProfile(p) {
  profile = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
  $("#cProfile").textContent = "profile: " + profName(p);
  $("#simCap").textContent = "As " + (p.source === "test" ? "you see it" : "this profile sees it") + " (" + profName(p) + ")";
  if (lastImage) runChart(lastImage);
  runPalette();
}

// ------------------------------------------------------------ test
// 20 adaptive questions + 2 catch questions (a brightness difference every type of
// vision can see). Missing a catch question means the answers are not reliable.
const CATCH_AT = new Set([6, 14]);
const TOTAL = N_TRIALS + CATCH_AT.size;
let test = null, step = 0, cur = null, catchMissed = 0;
function startTest() {
  test = new cv.AdaptiveTest(7);
  step = 0; catchMissed = 0;
  $("#tIntro").classList.add("hidden"); $("#tResult").classList.add("hidden"); $("#tRun").classList.remove("hidden");
  next();
}
function catchStimulus() {
  for (let g = 0; g < 100; g++) {
    const h = Math.random() * 2 * Math.PI, c = 15 + Math.random() * 15;
    const ref = [45, c * Math.cos(h), c * Math.sin(h)], test = [75, c * Math.cos(h), c * Math.sin(h)];
    if (cv.inGamut(ref) && cv.inGamut(test)) return { ref, test };
  }
  return { ref: [45, 0, 0], test: [75, 0, 0] };
}
function next() {
  if (step >= TOTAL) return finish();
  const isCatch = CATCH_AT.has(step);
  const i = isCatch ? -1 : test.nextStimulus();
  const st = isCatch ? catchStimulus() : test.pool[i];
  const odd = Math.floor(Math.random() * 3);
  const swap = Math.random() < 0.5;
  const base = cv.rgbToHex(cv.labToRgb(swap ? st.test : st.ref));
  const diff = cv.rgbToHex(cv.labToRgb(swap ? st.ref : st.test));
  cur = { i, odd, isCatch };
  $("#patches").innerHTML = [0, 1, 2].map(k =>
    `<button class="patch" data-k="${k}" aria-label="square ${k + 1}" style="background:${k === odd ? diff : base}"></button>`).join("");
  $("#tBar").style.width = (100 * step / TOTAL) + "%";
  $("#tCount").textContent = `question ${step + 1} of ${TOTAL}`;
}
function respond(k) {
  if (!cur) return;
  if (cur.isCatch) { if (k !== cur.odd) catchMissed++; }
  else test.answer(cur.i, k === cur.odd);
  cur = null; step++;
  next();
}
function finish() {
  $("#tRun").classList.add("hidden");
  if (catchMissed > 0) {
    const r = $("#tResult"); r.classList.remove("hidden");
    r.innerHTML = `<div class="honest" style="margin-top:0"><b>We could not measure your colour vision this time.</b>
      You missed ${catchMissed} of ${CATCH_AT.size} check questions. Those squares differed in brightness, which every type of colour vision can see.
      This usually means a screen filter (Night Shift, True Tone, a blue-light filter) or very low brightness, or the questions were answered too quickly.
      Your previous profile was kept.</div>
      <div class="row" style="margin-top:14px"><button class="btn" id="tAgain">Take the test again</button></div>`;
    $("#tAgain").onclick = startTest;
    $("#tNote").textContent = "No result was saved from this attempt.";
    return;
  }
  const e = test.estimate();
  const p = { type: e.type, sev: Math.round(e.sev * 100) / 100, source: "test", confidence: e.confidence, typeP: e.typeP, date: new Date().toISOString().slice(0, 10) };
  saveProfile(p);
  showResult(p);
}
function showResult(p) {
  const r = $("#tResult"); r.classList.remove("hidden");
  const tp = p.typeP || { [p.type]: 1 };
  const order = ["normal", "protan", "deutan", "tritan"];
  const clash = examplePairs(cv.cvdMatrix(p.type, p.sev));
  r.innerHTML = `
    <div class="stats">
      <div class="stat hi"><div class="k">Your colour vision</div><div class="v">${p.type === "normal" ? "Typical" : cv.TYPE_LABEL[p.type]}</div><div class="u">${p.source === "test" ? "measured " + p.date : "chosen preset"}</div></div>
      <div class="stat"><div class="k">Strength</div><div class="v">${p.type === "normal" ? "–" : (p.sev * 10).toFixed(1) + " / 10"}</div><div class="u">10 = full dichromacy</div></div>
      <div class="stat"><div class="k">How sure</div><div class="v">${p.confidence ? Math.round(100 * p.confidence) + "%" : "–"}</div><div class="u">posterior probability of this type</div></div>
    </div>
    <div class="bars">${order.map(t => `<span>${t === "normal" ? "Typical" : cv.TYPE_LABEL[t]}</span><div class="track"><i style="width:${100 * (tp[t] || 0)}%"></i></div><span>${Math.round(100 * (tp[t] || 0))}%</span>`).join("")}</div>
    <h3 style="margin-top:18px">Common colour pairs for you</h3>
    <div class="scroll"><table><tr><th>Pair</th><th>For you</th><th>Difference you see</th></tr>${clash}</table></div>
    <div class="row" style="margin-top:14px"><button class="btn" onclick="location.hash='#chart'">Check a chart next</button><button class="btn ghost" id="tAgain">Take the test again</button></div>`;
  $("#tAgain").onclick = startTest;
  $("#tNote").textContent = "Saved in this browser only. Sections 2 and 3 now use this profile.";
}
function examplePairs(Mx) {
  const pairs = [["#D62728", "#2CA02C", "red", "green"], ["#FF7F0E", "#2CA02C", "orange", "green"], ["#1F77B4", "#9467BD", "blue", "purple"],
    ["#8C564B", "#2CA02C", "brown", "green"], ["#D62728", "#8C564B", "red", "brown"], ["#FFC000", "#70AD47", "yellow", "green"], ["#E377C2", "#7F7F7F", "pink", "grey"]];
  return pairs.map(([a, b, na, nb]) => {
    const A = cv.rgbToLab(cv.hexToRgb(a)), B = cv.rgbToLab(cv.hexToRgb(b));
    const d = cv.dE00(cv.simLab(A, Mx), cv.simLab(B, Mx));
    const lv = d < cv.RISK.same ? ["bad", "look the same"] : d < cv.RISK.hard ? ["mid", "hard to tell apart"] : ["ok", "clear"];
    return `<tr><td><i class="sw" style="background:${a}"></i>${na} vs <i class="sw" style="background:${b}"></i>${nb}</td><td><span class="lvl ${lv[0]}">${lv[1]}</span></td><td>${d.toFixed(1)}</td></tr>`;
  }).join("");
}
$("#tStart").onclick = startTest;
$("#patches").addEventListener("click", e => { const b = e.target.closest(".patch"); if (b) respond(+b.dataset.k); });
$("#tCant").onclick = () => respond(-1);
document.addEventListener("keydown", e => {
  if ($("#tRun").classList.contains("hidden")) return;
  if (["1", "2", "3"].includes(e.key)) respond(+e.key - 1);
  if (e.key === "0") respond(-1);
});
$("#preset").onchange = e => {
  if (!e.target.value) return;
  const [t, s] = e.target.value.split("|");
  const p = { type: t, sev: +s, source: "preset" };
  saveProfile(p); showResult(p);
};

// ------------------------------------------------------------ chart audit
const LIN = new Float64Array(256).map((_, i) => cv.toLin(i / 255));
let lastImage = null, fixedURL = null;

function loadFile(f) {
  if (!f || !f.type.startsWith("image/")) return;
  const img = new Image();
  img.onload = () => { lastImage = img; runChart(img); };
  img.src = URL.createObjectURL(f);
}
$("#file").onchange = e => loadFile(e.target.files[0]);
const drop = $("#drop");
drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("on"); });
drop.addEventListener("dragleave", () => drop.classList.remove("on"));
drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("on"); loadFile(e.dataTransfer.files[0]); });
$("#sample").onclick = () => { const c = sampleChart(); lastImage = c; runChart(c); };

function sampleChart() {
  const c = document.createElement("canvas"); c.width = 900; c.height = 480;
  const g = c.getContext("2d");
  g.fillStyle = "#10161D"; g.fillRect(0, 0, 900, 480);
  g.strokeStyle = "#2A3644"; g.lineWidth = 1;
  for (let y = 60; y <= 420; y += 60) { g.beginPath(); g.moveTo(60, y); g.lineTo(860, y); g.stroke(); }
  const series = [["#D62728", "Sales"], ["#2CA02C", "Target"], ["#FF7F0E", "Forecast"], ["#8C564B", "Last year"], ["#1F77B4", "Budget"]];
  const R = cv.rng(5);
  series.forEach(([col], s) => {
    g.strokeStyle = col; g.lineWidth = 4; g.beginPath();
    let y = 140 + s * 50;
    for (let x = 60; x <= 860; x += 40) { y += (R() - 0.5) * 40; y = Math.max(70, Math.min(410, y)); x === 60 ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
  });
  g.font = "16px Menlo, monospace";
  series.forEach(([col, name], s) => { g.fillStyle = col; g.fillRect(80 + s * 150, 440, 18, 18); g.fillStyle = "#FFFFFF"; g.fillText(name, 104 + s * 150, 455); });
  return c;
}

function runChart(img) {
  const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
  const scale = Math.min(1, 1400 / W0);
  const W = Math.round(W0 * scale), H = Math.round(H0 * scale);
  const co = $("#cvOrig"), cs = $("#cvSim"), cf = $("#cvFix");
  [co, cs, cf].forEach(c => { c.width = W; c.height = H; });
  const go = co.getContext("2d"); go.drawImage(img, 0, 0, W, H);
  const src = go.getImageData(0, 0, W, H), d = src.data, n = W * H;

  // Lab for every pixel
  const lab = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {
    const L = cv.linToLab([LIN[d[4 * p]], LIN[d[4 * p + 1]], LIN[d[4 * p + 2]]]);
    lab[3 * p] = L[0]; lab[3 * p + 1] = L[1]; lab[3 * p + 2] = L[2];
  }
  // cluster a sample
  const step = Math.max(1, Math.floor(n / 40000)), sample = [];
  for (let p = 0; p < n; p += step) sample.push([lab[3 * p], lab[3 * p + 1], lab[3 * p + 2]]);
  let cl = cv.mergeClusters(cv.kmeansLab(sample, 12), 7).filter(c => c.share > 0.0015);
  cl.sort((a, b) => b.share - a.share);
  const bg = cl[0];
  let data = cl.filter(c => c !== bg && cv.chroma(c.lab) > 15 && c.share >= 0.002);
  // Anti-aliased edges create in-between colours on the line from the background
  // to a real series colour. Drop any cluster that is such a blend.
  const isBlend = c => data.some(o => {
    if (o === c || o.share < c.share) return false;
    let bt = 0, bd = Infinity;
    for (let t = 0.1; t <= 0.9; t += 0.05) {
      const m = cv.rgbToLab(cv.labToRgb(bg.lab).map((v, k) => (1 - t) * v + t * cv.labToRgb(o.lab)[k]));
      const dd = cv.dE00(m, c.lab); if (dd < bd) { bd = dd; bt = t; }
    }
    return bd < 5;
  });
  data = data.filter(c => !isBlend(c));
  const fixed = cl.filter(c => !data.includes(c));
  const Mx = M();
  const audit = cv.auditColours(data.map(c => c.lab), Mx);
  const repaired = cv.repairPalette(data.map(c => c.lab), Mx, fixed.filter(c => c.share > 0.01).map(c => c.lab));
  const shift = data.map((c, i) => repaired[i].map((v, k) => v - c.lab[k]));
  const centers = cl.map(c => c.lab);
  const dataIdx = cl.map(c => data.indexOf(c));

  // simulated + fixed images
  const sim = go.createImageData(W, H), fix = go.createImageData(W, H);
  for (let p = 0; p < n; p++) {
    const r = LIN[d[4 * p]], g = LIN[d[4 * p + 1]], b = LIN[d[4 * p + 2]];
    const s = cv.mul(Mx, [r, g, b]);
    for (let k = 0; k < 3; k++) sim.data[4 * p + k] = Math.round(255 * cv.toGam(Math.min(1, Math.max(0, s[k]))));
    sim.data[4 * p + 3] = 255;
    const L = lab[3 * p], A = lab[3 * p + 1], B = lab[3 * p + 2];
    let best = 0, bd = Infinity;
    for (let c = 0; c < centers.length; c++) { const q = centers[c]; const dd = (L - q[0]) ** 2 + (A - q[1]) ** 2 + (B - q[2]) ** 2; if (dd < bd) { bd = dd; best = c; } }
    const di = dataIdx[best];
    if (di >= 0 && bd < 35 * 35) {
      const sh = shift[di];
      const rgb = cv.labToRgb([L + sh[0], A + sh[1], B + sh[2]]);
      for (let k = 0; k < 3; k++) fix.data[4 * p + k] = Math.round(255 * rgb[k]);
    } else for (let k = 0; k < 3; k++) fix.data[4 * p + k] = d[4 * p + k];
    fix.data[4 * p + 3] = 255;
  }
  cs.getContext("2d").putImageData(sim, 0, 0);
  cf.getContext("2d").putImageData(fix, 0, 0);
  $("#imgs").classList.remove("hidden");
  cf.toBlob(b => { if (fixedURL) URL.revokeObjectURL(fixedURL); fixedURL = URL.createObjectURL(b); $("#dl").classList.remove("hidden"); });

  const after = cv.auditColours(repaired, Mx);
  $("#cOut").innerHTML = data.length < 2
    ? `<p style="margin-top:14px">Found fewer than two data colours. Try a chart with several coloured series.</p>`
    : reportHTML(data.map(c => c.lab), audit, repaired, after, data.map(c => c.share));
}
$("#dl").onclick = () => { if (!fixedURL) return; const a = document.createElement("a"); a.href = fixedURL; a.download = "chart-fixed-for-you.png"; a.click(); };

function reportHTML(cols, audit, repaired, after, shares) {
  const hex = c => cv.rgbToHex(cv.labToRgb(c));
  const typical = cv.cvdMatrix("normal", 0);
  const rows = [...audit.pairs].sort((a, b) => a.dE - b.dE).map(p => {
    const cls = p.level === "clear" ? "ok" : p.level === "hard to tell apart" ? "mid" : "bad";
    const dT = cv.dE00(cols[p.i], cols[p.j]);
    return `<tr><td><i class="sw" style="background:${hex(cols[p.i])}"></i>${hex(cols[p.i])}</td><td><i class="sw" style="background:${hex(cols[p.j])}"></i>${hex(cols[p.j])}</td><td><span class="lvl ${cls}">${p.level}</span></td><td>${p.dE.toFixed(1)}</td><td>${dT.toFixed(1)}</td></tr>`;
  }).join("");
  const bad = audit.pairs.filter(p => p.level !== "clear").length;
  const fixes = cols.map((c, i) => `<tr><td><i class="sw" style="background:${hex(c)}"></i>${hex(c)}</td><td>${shares ? (100 * shares[i]).toFixed(1) + "%" : ""}</td><td><i class="sw" style="background:${hex(repaired[i])}"></i>${hex(repaired[i])}${hex(repaired[i]) === hex(c) ? " (kept)" : ""}</td></tr>`).join("");
  return `
  <div class="stats" style="margin-top:16px">
    <div class="stat hi"><div class="k">Readability for you</div><div class="v">${audit.score} → ${after.score}</div><div class="u">out of 100, before → after the fix</div></div>
    <div class="stat"><div class="k">Risky colour pairs</div><div class="v">${bad} of ${audit.n}</div><div class="u">look the same or hard to tell apart</div></div>
    <div class="stat"><div class="k">Closest pair you see</div><div class="v">${audit.worst.toFixed(1)} → ${after.worst.toFixed(1)}</div><div class="u">ΔE00 · under 6 = same, 6–12 = hard</div></div>
  </div>
  <h3 style="margin-top:18px">Every pair of data colours</h3>
  <div class="scroll"><table><tr><th>Colour A</th><th>Colour B</th><th>For you</th><th>ΔE you see</th><th>ΔE typical vision</th></tr>${rows}</table></div>
  <h3 style="margin-top:18px">Suggested replacements</h3>
  <div class="scroll"><table><tr><th>Original</th><th>Area</th><th>Use instead</th></tr>${fixes}</table></div>`;
}

// ------------------------------------------------------------ palette audit
function runPalette() {
  const hexes = $("#pal").value.split(/[\s,;]+/).map(cv.hexToRgb).filter(Boolean);
  if (hexes.length < 2) { $("#palOut").innerHTML = `<p>Enter at least two colours, such as #D62728 #2CA02C.</p>`; return; }
  const cols = hexes.map(cv.rgbToLab);
  const Mx = M();
  const audit = cv.auditColours(cols, Mx);
  const repaired = cv.repairPalette(cols, Mx, [[12, 0, -2]]);
  const after = cv.auditColours(repaired, Mx);
  const newHex = repaired.map(c => cv.rgbToHex(cv.labToRgb(c))).join(" ");
  $("#palOut").innerHTML = `<p class="mono">Checked for: ${profName(profile)}</p>` + reportHTML(cols, audit, repaired, after, null) +
    `<div class="row" style="margin-top:12px"><code class="mono" id="newPal">${newHex}</code><button class="btn ghost" id="copyPal">Copy new palette</button></div>`;
  $("#copyPal").onclick = () => { navigator.clipboard && navigator.clipboard.writeText(newHex); $("#copyPal").textContent = "Copied"; };
}
$("#palGo").onclick = runPalette;
document.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { $("#pal").value = b.dataset.p; runPalette(); });

// ------------------------------------------------------------ evidence
fetch("eval.json").then(r => r.json()).then(E => {
  $("#evN").textContent = E.N;
  const a20 = E.adaptive.find(o => o.trials === 20), r20 = E.random.find(o => o.trials === 20);
  const tiles = [
    ["Clashes caught (recall)", Math.round(100 * a20.riskRecall) + "%", "of the colour pairs a person really confuses, after 20 questions", true],
    ["Warnings that are right", Math.round(100 * a20.riskPrecision) + "%", "vs " + Math.round(100 * E.baseline.deutanFull.precision) + "% for the usual \"assume deuteranopia\" check"],
    ["Strong colour blindness typed", Math.round(100 * a20.byBand["strong (>=0.7)"]) + "%", "strength ≥ 7/10, after 20 questions"],
    ["Strength error", "±" + (10 * a20.sevMAE).toFixed(1) + " / 10", "mean error when the type is right"],
  ];
  $("#evStats").innerHTML = tiles.map(t => `<div class="stat${t[3] ? " hi" : ""}"><div class="k">${t[0]}</div><div class="v">${t[1]}</div><div class="u">${t[2]}</div></div>`).join("");
  // line chart
  const W = 900, H = 300, L = 56, Rr = 14, T = 14, B = 40, xs = E.adaptive.map(o => o.trials);
  const x = v => L + (W - L - Rr) * (v - xs[0]) / (xs[xs.length - 1] - xs[0]), y = v => T + (H - T - B) * (1 - v);
  let g = "";
  for (let v = 0; v <= 1.0001; v += 0.25) g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="#25323F"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-family="ui-monospace,Menlo,monospace" font-size="11">${Math.round(100 * v)}%</text>`;
  xs.forEach(t => g += `<text x="${x(t)}" y="${H - B + 18}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="11">${t}</text>`);
  g += `<text x="${(L + W) / 2}" y="${H - 4}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="11">questions answered</text>`;
  const line = (arr, col, dash, mk) => {
    g += `<polyline fill="none" stroke="${col}" stroke-width="2.5" ${dash ? `stroke-dasharray="${dash}"` : ""} points="${arr.map(o => `${x(o.trials)},${y(o.typeAccuracy)}`).join(" ")}"/>`;
    arr.forEach(o => g += mk === "c" ? `<circle cx="${x(o.trials)}" cy="${y(o.typeAccuracy)}" r="4" fill="${col}"/>` : `<rect x="${x(o.trials) - 4}" y="${y(o.typeAccuracy) - 4}" width="8" height="8" fill="${col}"/>`);
  };
  line(E.adaptive, "#3FA7FF", null, "c"); line(E.random, "#FF9F35", "6 4", "s");
  $("#evChart").innerHTML = g;
  const order = ["typical", "mild (<0.4)", "moderate", "strong (>=0.7)"];
  $("#evBands").innerHTML = order.map(k => `<span>${k}</span><div class="track"><i style="width:${100 * a20.byBand[k]}%"></i></div><span>${Math.round(100 * a20.byBand[k])}%</span>`).join("") +
    `<span>random questions, strong</span><div class="track"><i class="alt" style="width:${100 * r20.byBand["strong (>=0.7)"]}%"></i></div><span>${Math.round(100 * r20.byBand["strong (>=0.7)"])}%</span>`;
});

// ------------------------------------------------------------ boot
saveProfile(profile);
if (profile.source !== "default") showResult(profile);
