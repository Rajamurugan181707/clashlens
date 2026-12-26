import * as cv from "./cv.js";
import * as ch from "./chart.js";
import { t, setLang, applyStatic, isReviewed, LANGS } from "./i18n.js";

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
setLang(params.get("lang") || "en");
applyStatic(document);
if (!isReviewed()) $("main").insertAdjacentHTML("afterbegin", `<p class="warn">This translation has not been reviewed by a native speaker.</p>`);
$("#ver").textContent = "v" + cv.VERSION;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const N_TRIALS = 20;
const JITTER = params.get("jitter") !== "0";          // lightness jitter on by default
const KEY = "clashlens.profile";
const TYPES_ALL = ["normal", "protan", "deutan", "tritan", "mono"];

// ------------------------------------------------------------ profile
function validProfile(p) {
  return p && TYPES_ALL.includes(p.type) && typeof p.sev === "number" && p.sev >= 0 && p.sev <= 1;
}
let profile = { type: "normal", sev: 0, source: "default" };
try { const p = JSON.parse(localStorage.getItem(KEY) || "null"); if (validProfile(p)) profile = p; } catch (e) {}
const M = () => cv.cvdMatrix(profile.type, profile.sev);
const typeName = type => (type === "normal" ? t("res.typical") : cv.TYPE_LABEL[type]);
const profName = p => (p.type === "normal" ? cv.TYPE_LABEL.normal : p.type === "mono" ? cv.TYPE_LABEL.mono : `${cv.TYPE_LABEL[p.type]}, strength ${(p.sev * 10).toFixed(1)}/10`);
function saveProfile(p, { persist = true } = {}) {
  profile = p;
  if (persist) try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
  $("#cProfile").textContent = t("chart.profile", { p: profName(p) });
  $("#gProfile").textContent = t("chart.profile", { p: profName(p) });
  $("#simCap").textContent = t("chart.you", { p: profName(p) });
  if (lastImage) runChart(lastImage);
  runPalette();
  if ($("#gOut").innerHTML) runGenerator();
}
function downloadText(name, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadProfile() {
  downloadText("clashlens-profile.json", JSON.stringify({ app: "ClashLens", version: cv.VERSION, ...profile }, null, 2), "application/json");
}
$("#loadProf").addEventListener("change", e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => {
    let p = null; try { p = JSON.parse(txt); } catch (err) {}
    if (!validProfile(p)) { $("#tNote").textContent = t("res.loadBad"); return; }
    p.source = "file"; saveProfile(p); showResult(p);
  });
  e.target.value = "";
});
$("#loadLbl").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#loadProf").click(); } });
$("#forget").onclick = () => {
  try { localStorage.removeItem(KEY); } catch (e) {}
  saveProfile({ type: "normal", sev: 0, source: "default" }, { persist: false });
  $("#tResult").classList.add("hidden"); $("#tNote").textContent = t("test.noteDefault");
  $("#forget").textContent = "Forgotten";
};

// ------------------------------------------------------------ test
const CATCH_AT = new Set([6, 14]);
const TOTAL = N_TRIALS + CATCH_AT.size;
let test = null, step = 0, cur = null, catchMissed = 0;
const pre = [...document.querySelectorAll(".pre")];
const updateStart = () => { const ok = pre.every(c => c.checked); $("#tStart").disabled = !ok; $("#tStartHint").classList.toggle("hidden", ok); };
pre.forEach(c => c.addEventListener("change", updateStart));
updateStart();
$("#tCount").textContent = t("test.count", { n: TOTAL });
$("#tProg").setAttribute("aria-valuemax", TOTAL);

function startTest() {
  test = new cv.AdaptiveTest({ chromatic: JITTER });
  step = 0; catchMissed = 0;
  $("#tIntro").classList.add("hidden"); $("#tResult").classList.add("hidden"); $("#tRun").classList.remove("hidden");
  $("#tRun").setAttribute("tabindex", "-1"); $("#tRun").focus();
  next();
}
function catchStimulus() {
  for (let g = 0; g < 100; g++) {
    const h = Math.random() * 2 * Math.PI, c = 15 + Math.random() * 15;
    const ref = [45, c * Math.cos(h), c * Math.sin(h)], tst = [75, c * Math.cos(h), c * Math.sin(h)];
    if (cv.inGamut(ref) && cv.inGamut(tst)) return { ref, test: tst };
  }
  return { ref: [45, 0, 0], test: [75, 0, 0] };
}
// Shift a square's L* by up to +/-J while staying inside the sRGB gamut.
function jitter(lab) {
  if (!JITTER) return lab;
  for (let g = 0; g < 20; g++) { const j = [lab[0] + (Math.random() * 2 - 1) * cv.JITTER_L, lab[1], lab[2]]; if (cv.inGamut(j)) return j; }
  return lab;
}
function next() {
  if (step >= TOTAL) return finish();
  const isCatch = CATCH_AT.has(step);
  const i = isCatch ? -1 : test.nextStimulus();
  const st = isCatch ? catchStimulus() : test.pool[i];
  const odd = Math.floor(Math.random() * 3);
  const swap = Math.random() < 0.5;
  const base = swap ? st.test : st.ref, diff = swap ? st.ref : st.test;
  const hexes = [0, 1, 2].map(k => cv.rgbToHex(cv.labToRgb(isCatch ? (k === odd ? diff : base) : jitter(k === odd ? diff : base))));
  cur = { i, odd, isCatch };
  $("#patches").innerHTML = hexes.map((h, k) =>
    `<button class="patch" data-k="${k}" aria-label="${esc(t("test.square", { k: k + 1 }))}" style="background:${h}"></button>`).join("");
  $("#tBar").style.width = (100 * step / TOTAL) + "%";
  $("#tProg").setAttribute("aria-valuenow", step);
  $("#tCount").textContent = t("test.question", { i: step + 1, n: TOTAL });
}
function respond(k) {
  if (!cur) return;
  if (cur.isCatch) { if (k !== cur.odd) catchMissed++; }
  else test.answer(cur.i, k === cur.odd);
  cur = null; step++;
  next();
}
function finish() {
  $("#tRun").classList.add("hidden"); $("#tIntro").classList.remove("hidden");
  $("#tCount").textContent = t("test.count", { n: TOTAL });
  const r = $("#tResult"); r.classList.remove("hidden");
  if (catchMissed > 0) {
    r.innerHTML = `<div class="honest" style="margin-top:0" role="alert"><b>${esc(t("test.failTitle"))}</b> ${esc(t("test.failBody", { m: catchMissed, n: CATCH_AT.size }))}</div>
      <div class="row" style="margin-top:14px"><button class="btn" id="tAgain">${esc(t("test.again"))}</button></div>`;
    $("#tAgain").onclick = startTest;
    $("#tNote").textContent = t("test.noteNotSaved");
    return;
  }
  const e = test.estimate();
  const round = x => Math.round(x * 100) / 100;
  const p = { type: e.type, sev: round(e.sev), sevLo: round(e.sevLo), sevHi: round(e.sevHi), source: "test", confidence: round(e.confidence),
              typeP: Object.fromEntries(Object.entries(e.typeP).map(([k, v]) => [k, round(v)])), pAnyCvd: round(e.pAnyCvd),
              jitter: JITTER, version: cv.VERSION, date: new Date().toISOString().slice(0, 10) };
  saveProfile(p);
  showResult(p);
  r.focus && r.setAttribute("tabindex", "-1"); r.focus();
}
function showResult(p) {
  const r = $("#tResult"); r.classList.remove("hidden");
  const tp = p.typeP || { [p.type]: 1 };
  const src = p.source === "test" ? t("res.measured", { date: p.date || "" }) : p.source === "file" ? t("res.loaded") : t("res.preset");
  const isCvd = p.type !== "normal" && p.type !== "mono";
  const range = isCvd && p.sevLo != null ? t("res.strengthRange", { lo: (10 * p.sevLo).toFixed(0), hi: (10 * p.sevHi).toFixed(0) }) : t("res.strengthNote");
  const mild = p.type === "normal" || (isCvd && p.sev < 0.4);
  const notes = [];
  if (mild && p.source === "test") notes.push(t("res.mildNote", { p: Math.round(100 * (p.pAnyCvd ?? 0)) + "%" }));
  if (p.type === "mono") notes.push(t("res.monoNote"));
  notes.push(t("res.notMedical"));
  r.classList.add("animate__animated", "animate__slideInUp");
  r.innerHTML = `
    <div class="stats">
      <div class="stat hi"><div class="k">${esc(t("res.vision"))}</div><div class="v">${esc(typeName(p.type))}</div><div class="u">${esc(src)}</div></div>
      <div class="stat"><div class="k">${esc(t("res.strength"))}</div><div class="v">${isCvd ? (p.sev * 10).toFixed(1) + " / 10" : "–"}</div><div class="u">${esc(range)}</div></div>
      <div class="stat"><div class="k">${esc(t("res.sure"))}</div><div class="v">${p.confidence != null ? Math.round(100 * p.confidence) + "%" : "–"}</div><div class="u">${esc(t("res.sureNote"))}</div></div>
      <div class="stat"><div class="k">${esc(t("res.class"))}</div><div class="v" style="font-size:17px">${esc(cv.cvdClass(p.type, p.sev))}</div><div class="u">screening estimate</div></div>
    </div>
    ${p.typeP ? `<div class="bars" role="list">${TYPES_ALL.map(ty => `<span role="listitem">${esc(typeName(ty))}</span><div class="track" aria-hidden="true"><i style="width:${100 * (tp[ty] || 0)}%"></i></div><span>${Math.round(100 * (tp[ty] || 0))}%</span>`).join("")}</div>` : ""}
    ${notes.map(n => `<p class="warn">${esc(n)}</p>`).join("")}
    <h3 style="margin-top:18px">${esc(t("res.pairsTitle"))}</h3>
    <div class="scroll"><table><caption class="vh">${esc(t("res.pairsTitle"))}</caption><tr><th scope="col">${esc(t("res.pair"))}</th><th scope="col">${esc(t("res.forYou"))}</th><th scope="col">${esc(t("res.diff"))}</th></tr>${examplePairs(cv.cvdMatrix(p.type, p.sev))}</table></div>
    <div class="row" style="margin-top:14px"><button class="btn" id="tNext">${esc(t("test.next"))}</button><button class="btn ghost" id="tDown">${esc(t("res.download"))}</button><button class="btn ghost" id="tAgain">${esc(t("test.again"))}</button></div>`;
  $("#tAgain").onclick = () => { $("#tResult").classList.add("hidden"); $("#tIntro").classList.remove("hidden"); if (!$("#tStart").disabled) startTest(); else pre[0].focus(); };
  $("#tDown").onclick = downloadProfile;
  $("#tNext").onclick = () => { location.hash = "#chart"; $("#drop").focus(); };
  $("#tNote").textContent = p.source === "default" ? t("test.noteDefault") : t("test.noteSaved");
}
const levelCls = lv => (lv === cv.LEVEL.clear ? "ok" : lv === cv.LEVEL.hard ? "mid" : "bad");
const levelText = lv => (lv === cv.LEVEL.clear ? t("lvl.clear") : lv === cv.LEVEL.hard ? t("lvl.hard") : t("lvl.same"));
function examplePairs(Mx) {
  const pairs = [["#D62728", "#2CA02C", "red", "green"], ["#FF7F0E", "#2CA02C", "orange", "green"], ["#1F77B4", "#9467BD", "blue", "purple"],
    ["#8C564B", "#2CA02C", "brown", "green"], ["#D62728", "#8C564B", "red", "brown"], ["#FFC000", "#70AD47", "yellow", "green"], ["#E377C2", "#7F7F7F", "pink", "grey"]];
  return pairs.map(([a, b, na, nb]) => {
    const A = cv.rgbToLab(cv.hexToRgb(a)), B = cv.rgbToLab(cv.hexToRgb(b));
    const d = cv.dE00(cv.simLab(A, Mx), cv.simLab(B, Mx));
    const lv = d < cv.RISK.same ? cv.LEVEL.same : d < cv.RISK.hard ? cv.LEVEL.hard : cv.LEVEL.clear;
    return `<tr><td><i class="sw" style="background:${a}"></i>${na} vs <i class="sw" style="background:${b}"></i>${nb}</td><td><span class="lvl ${levelCls(lv)}">${esc(levelText(lv))}</span></td><td>${d.toFixed(1)}</td></tr>`;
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
  const [ty, s] = e.target.value.split("|");
  const p = { type: ty, sev: +s, source: "preset" };
  saveProfile(p); showResult(p);
};

// ------------------------------------------------------------ chart audit
let lastImage = null, fixedURL = null;
const msg = (html, warn = true) => ($("#cMsg").innerHTML = html ? `<p class="${warn ? "warn" : "mono"}" role="${warn ? "alert" : "status"}">${html}</p>` : "");

function loadFile(f) {
  if (!f) return;
  if (f.size > ch.LIMITS.maxBytes) return msg(esc(t("chart.err.size", { mb: (f.size / 1048576).toFixed(1) })));
  if (f.type && !f.type.startsWith("image/")) return msg(esc(t("chart.err.type", { t: f.type || "unknown" })));
  const img = new Image();
  const url = URL.createObjectURL(f);
  img.onload = () => {
    URL.revokeObjectURL(url);
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return msg(esc(t("chart.err.decode")));
    if (w > ch.LIMITS.maxSide || h > ch.LIMITS.maxSide) return msg(esc(t("chart.err.dims", { w, h })));
    lastImage = img; runChart(img);
  };
  img.onerror = () => { URL.revokeObjectURL(url); msg(esc(t("chart.err.decode"))); };
  img.src = url;
}
$("#file").onchange = e => { loadFile(e.target.files[0]); e.target.value = ""; };
const drop = $("#drop");
drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("on"); });
drop.addEventListener("dragleave", () => drop.classList.remove("on"));
drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("on"); loadFile(e.dataTransfer.files[0]); });
document.addEventListener("paste", e => {
  const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith("image/"));
  if (f) { e.preventDefault(); loadFile(f); $("#chart").scrollIntoView(); }
});
$("#sample").onclick = () => { const c = sampleChart(); lastImage = c; runChart(c); };

function sampleChart() {
  const W = 900, H = 480, px = ch.makeImage(W, H, "#10161D"), R = cv.rng(5);
  for (let y = 60; y <= 420; y += 60) ch.line(px, W, H, 60, y, 860, y, 1, "#2A3644");
  [["#D62728"], ["#2CA02C"], ["#FF7F0E"], ["#8C564B"], ["#1F77B4"]].forEach(([c], s) => {
    let y = 140 + s * 50, x0 = 60, y0 = y;
    for (let x = 100; x <= 860; x += 40) { y += (R() - 0.5) * 40; y = Math.max(70, Math.min(410, y)); ch.line(px, W, H, x0, y0, x, y, 4, c); x0 = x; y0 = y; }
    ch.fillRect(px, W, 80 + s * 150, 440, 18, 18, c);
  });
  const cnv = document.createElement("canvas"); cnv.width = W; cnv.height = H;
  cnv.getContext("2d").putImageData(new ImageData(px, W, H), 0, 0);
  return cnv;
}

function drawTo(canvas, rgba, W, H) { canvas.width = W; canvas.height = H; canvas.getContext("2d").putImageData(new ImageData(rgba, W, H), 0, 0); }

function runChart(img) {
  msg("");
  const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
  const scale = Math.min(1, ch.LIMITS.workWidth / W0);
  const W = Math.max(1, Math.round(W0 * scale)), H = Math.max(1, Math.round(H0 * scale));
  const co = $("#cvOrig"); co.width = W; co.height = H;
  const g = co.getContext("2d"); g.clearRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
  const rgba = g.getImageData(0, 0, W, H).data;
  const Mx = M();
  const A = ch.analyseChart(rgba, W, H, Mx);
  $("#imgs").classList.remove("hidden"); $("#viewsWrap").classList.remove("hidden");
  drawTo($("#cvSim"), ch.renderSim(rgba, W, H, Mx), W, H);
  const fixed = A.error ? new Uint8ClampedArray(rgba) : ch.renderFix(rgba, W, H, A);
  drawTo($("#cvFix"), fixed, W, H);
  $("#fixCap").textContent = !A.error && A.repaired && !A.continuous ? t("chart.fixed") : t("chart.notFixed");
  // four standard views on a smaller copy
  const s2 = Math.min(1, 480 / W), W2 = Math.max(1, Math.round(W * s2)), H2 = Math.max(1, Math.round(H * s2));
  const small = document.createElement("canvas"); small.width = W2; small.height = H2; small.getContext("2d").drawImage(co, 0, 0, W2, H2);
  const rgba2 = small.getContext("2d").getImageData(0, 0, W2, H2).data;
  [["#vNormal", "normal"], ["#vProtan", "protan"], ["#vDeutan", "deutan"], ["#vTritan", "tritan"], ["#vGrey", "mono"]].forEach(([id, ty]) =>
    drawTo($(id), ch.renderSim(rgba2, W2, H2, cv.cvdMatrix(ty, ty === "normal" ? 0 : 1)), W2, H2));
  if (fixedURL) { URL.revokeObjectURL(fixedURL); fixedURL = null; }
  $("#dl").classList.add("hidden");
  if (!A.error && A.repaired && !A.continuous) $("#cvFix").toBlob(b => { fixedURL = URL.createObjectURL(b); $("#dl").classList.remove("hidden"); });

  if (A.error) { $("#cOut").innerHTML = ""; return msg(esc(t(A.error === "single" ? "chart.err.single" : "chart.err.nocolour"))); }
  const hex = c => cv.rgbToHex(cv.labToRgb(c));
  const warns = [];
  if (A.warnings.includes("continuous")) warns.push(t("chart.warn.continuous"));
  if (A.warnings.includes("darkbg")) warns.push(t("chart.warn.darkbg"));
  if (A.warnings.includes("lowcontrast")) warns.push(t("chart.warn.lowcontrast", { n: A.lowContrast.length, list: A.lowContrast.map(b => hex(A.cols[b.i])).join(", ") }));
  if (A.warnings.includes("thin")) warns.push(t("chart.warn.thin"));
  if (A.warnings.includes("fewcolours")) warns.push(t("chart.warn.fewcolours"));
  warns.push(t("chart.warn.text"));
  let html = (A.continuous ? "" : `<p class="mono" style="margin-top:14px">${esc(t("chart.k", { k: A.data.length }))}</p>`) + warns.map(w => `<p class="warn">${esc(w)}</p>`).join("");
  if (A.data.length >= 2 && !A.continuous) html += reportHTML(A.cols, A.audit, A.repaired, A.after, A.data.map(c => c.imageShare), A.small);
  if (A.needRedundancy) html += `<p class="warn"><b>Add a second cue.</b> ${esc(t("chart.redundancy"))}</p>`;
  if (A.repaired) html += exportBlock(A.repaired.map(hex), "chartExp");
  $("#cOut").innerHTML = html;
  bindExport("chartExp", A.repaired ? A.repaired.map(hex) : []);
}
$("#dl").onclick = () => { if (!fixedURL) return; const a = document.createElement("a"); a.href = fixedURL; a.download = "chart-fixed-for-you.png"; a.click(); };

function reportHTML(cols, audit, repaired, after, shares, small = []) {
  const hex = c => cv.rgbToHex(cv.labToRgb(c));
  const rows = [...audit.pairs].sort((a, b) => a.dE - b.dE).map(p => {
    const dT = cv.dE00(cols[p.i], cols[p.j]);
    return `<tr><td><i class="sw" style="background:${hex(cols[p.i])}"></i>${hex(cols[p.i])}${small[p.i] ? " · " + t("rep.thin") : ""}</td><td><i class="sw" style="background:${hex(cols[p.j])}"></i>${hex(cols[p.j])}${small[p.j] ? " · " + t("rep.thin") : ""}</td><td><span class="lvl ${levelCls(p.level)}">${esc(levelText(p.level))}</span></td><td>${p.dE.toFixed(1)}</td><td>${dT.toFixed(1)}</td></tr>`;
  }).join("");
  const fixes = repaired ? cols.map((c, i) => `<tr><td><i class="sw" style="background:${hex(c)}"></i>${hex(c)}</td><td>${shares ? (100 * shares[i]).toFixed(1) + "%" : ""}</td><td><i class="sw" style="background:${hex(repaired[i])}"></i>${hex(repaired[i])}${hex(repaired[i]) === hex(c) ? " " + t("rep.kept") : ""}</td></tr>`).join("") : "";
  return `
  <div class="stats" style="margin-top:16px">
    <div class="stat hi"><div class="k">${esc(t("rep.read"))}</div><div class="v">${audit.score}${after ? " → " + after.score : ""}</div><div class="u">${esc(t("rep.readNote"))}</div></div>
    <div class="stat"><div class="k">${esc(t("rep.risky"))}</div><div class="v">${audit.risky} of ${audit.n}${after ? " → " + after.risky : ""}</div><div class="u">${esc(t("rep.riskyNote"))}</div></div>
    <div class="stat"><div class="k">${esc(t("rep.closest"))}</div><div class="v">${audit.worst.toFixed(1)}${after ? " → " + after.worst.toFixed(1) : ""}</div><div class="u">${esc(t("rep.closestNote"))}</div></div>
  </div>
  <h3 style="margin-top:18px">${esc(t("rep.every"))}</h3>
  <div class="scroll"><table><tr><th scope="col">${esc(t("rep.a"))}</th><th scope="col">${esc(t("rep.b"))}</th><th scope="col">${esc(t("res.forYou"))}</th><th scope="col">${esc(t("rep.you"))}</th><th scope="col">${esc(t("rep.typ"))}</th></tr>${rows}</table></div>
  ${repaired ? `<h3 style="margin-top:18px">${esc(t("rep.repl"))}</h3><div class="scroll"><table><tr><th scope="col">${esc(t("rep.orig"))}</th><th scope="col">${esc(t("rep.area"))}</th><th scope="col">${esc(t("rep.instead"))}</th></tr>${fixes}</table></div>` : ""}`;
}

// ------------------------------------------------------------ export block
function exportBlock(hexes, id) {
  if (!hexes.length) return "";
  return `<h3 style="margin-top:18px">${esc(t("exp.title"))}</h3>
  <div class="tabs" role="tablist" id="${id}-tabs">${["hex", "css", "matplotlib", "excel"].map((k, i) =>
    `<button class="btn ghost" role="tab" aria-selected="${i === 0}" data-k="${k}">${esc(t({ hex: "exp.hex", css: "exp.css", matplotlib: "exp.mpl", excel: "exp.excel" }[k]))}</button>`).join("")}</div>
  <pre class="code" id="${id}-pre" role="tabpanel" tabindex="0"></pre><p class="mono" id="${id}-note"></p>
  <div class="row"><button class="btn ghost" id="${id}-copy">${esc(t("exp.copy"))}</button><button class="btn ghost" id="${id}-dl">${esc(t("exp.download"))}</button></div>`;
}
function bindExport(id, hexes) {
  if (!hexes.length || !$(`#${id}-tabs`)) return;
  const ex = cv.exportPalette(hexes);
  let cur = "hex";
  const show = k => {
    cur = k;
    $(`#${id}-pre`).textContent = ex[k];
    $(`#${id}-note`).textContent = k === "excel" ? t("exp.excelHow") + (ex.excelNote ? " " + ex.excelNote : "") : "";
    document.querySelectorAll(`#${id}-tabs button`).forEach(b => b.setAttribute("aria-selected", b.dataset.k === k));
  };
  document.querySelectorAll(`#${id}-tabs button`).forEach(b => (b.onclick = () => show(b.dataset.k)));
  $(`#${id}-copy`).onclick = () => { navigator.clipboard?.writeText(ex[cur]).then(() => { $(`#${id}-copy`).textContent = t("exp.copied"); }).catch(() => {}); };
  $(`#${id}-dl`).onclick = () => downloadText(`clashlens-palette-${cur}.txt`, ex[cur]);
  show("hex");
}

// ------------------------------------------------------------ palette audit
function runPalette() {
  const items = $("#pal").value.split(/[\s,;]+/).filter(Boolean);
  const bad = items.filter(x => !cv.hexToRgb(x));
  const hexes = items.map(cv.hexToRgb).filter(Boolean);
  const badNote = bad.length ? `<p class="warn">${esc(t("pal.invalid", { n: bad.length, list: bad.slice(0, 5).join(", ") }))}</p>` : "";
  if (hexes.length < 2) { $("#palOut").innerHTML = badNote + `<p>${esc(t("pal.needTwo"))}</p>`; return; }
  const cols = hexes.map(cv.rgbToLab), Mx = M();
  const audit = cv.auditColours(cols, Mx);
  const repaired = cv.repairPalette(cols, Mx, [[12, 0, -2]]);
  const after = cv.auditColours(repaired, Mx);
  const newHex = repaired.map(c => cv.rgbToHex(cv.labToRgb(c)));
  $("#palOut").innerHTML = badNote + `<p class="mono">${esc(t("pal.checkedFor", { p: profName(profile) }))}</p>` + reportHTML(cols, audit, repaired, after, null) + contrastHTML(hexes) +
    (after.risky > 0 || cols.length > 8 ? `<p class="warn"><b>Add a second cue.</b> ${esc(t("chart.redundancy"))}</p>` : "") + exportBlock(newHex, "palExp");
  bindExport("palExp", newHex);
}
function contrastHTML(rgbs) {
  const cell = (c, bg) => { const n = cv.contrast(c, bg); return `<td>${n.toFixed(2)}:1 ${n >= 3 ? "pass" : "fail"}</td>`; };
  return `<h3 style="margin-top:18px">Contrast against the background (WCAG 1.4.11, needs 3:1)</h3><div class="scroll"><table><tr><th scope="col">Colour</th><th scope="col">On white</th><th scope="col">On black</th></tr>${
    rgbs.map(c => `<tr><td><i class="sw" style="background:${cv.rgbToHex(c)}"></i>${cv.rgbToHex(c)}</td>${cell(c, [1, 1, 1])}${cell(c, [0, 0, 0])}</tr>`).join("")}</table></div>`;
}
$("#share").onclick = () => {
  const hexes = $("#pal").value.split(/[\s,;]+/).map(cv.hexToRgb).filter(Boolean).map(c => cv.rgbToHex(c).slice(1));
  if (!hexes.length) return;
  history.replaceState(null, "", "#p=" + hexes.join("-"));
  navigator.clipboard?.writeText(location.href).catch(() => {}); // the address bar already holds the link
  $("#share").textContent = "Link is in the address bar";
};
const shared = /^#p=([0-9a-f]{6}(?:-[0-9a-f]{6}){0,31})$/i.exec(location.hash);
if (shared) $("#pal").value = shared[1].split("-").map(h => "#" + h).join(" ");
$("#palGo").onclick = runPalette;
document.querySelectorAll("[data-p]").forEach(b => (b.onclick = () => { $("#pal").value = b.dataset.p; runPalette(); }));

// ------------------------------------------------------------ generator
$("#gN").innerHTML = Array.from({ length: 11 }, (_, i) => i + 2).map(n => `<option${n === 6 ? " selected" : ""}>${n}</option>`).join("");
function runGenerator() {
  const n = +$("#gN").value, bgHex = $("#gBg").value === "dark" ? "#141C25" : "#FFFFFF";
  const g = cv.generatePalette(n, M(), cv.rgbToLab(cv.hexToRgb(bgHex)));
  const hexes = g.colours.map(c => cv.rgbToHex(cv.labToRgb(c)));
  const sw = hexes.map(h => `<span class="mono" style="display:inline-flex;align-items:center;margin:4px 12px 4px 0"><i class="sw" style="background:${h};width:28px;height:28px"></i>${h}</span>`).join("");
  $("#gOut").innerHTML = `<div style="background:${bgHex};padding:12px;border-radius:8px;border:1px solid var(--line2)">${hexes.map(h => `<i class="sw" style="background:${h};width:40px;height:40px;margin:4px"></i>`).join("")}</div>
    <div style="margin-top:8px">${sw}</div>
    <p class="mono">${esc(t("gen.result", { you: g.worstYou.toFixed(1), typ: g.worstTypical.toFixed(1) }))}</p>
    ${Math.min(g.worstYou, g.worstTypical) < cv.RISK_SMALL.hard ? `<p class="warn">${esc(t("gen.tooMany", { n }))}</p>` : ""}` + exportBlock(hexes, "genExp");
  bindExport("genExp", hexes);
}
$("#gGo").onclick = runGenerator;

// ------------------------------------------------------------ evidence
const P = x => (x == null ? "–" : Math.round(1000 * x) / 10 + "%");
fetch("eval.json").then(r => r.json()).then(E => {
  $("#evN").textContent = E.N; $("#evMono").textContent = E.nMono;
  $("#evMeta").textContent = `ClashLens v${E.version} · ${E.questions} questions + 2 checks · seeds ${Object.entries(E.seeds).map(([k, v]) => `${k}=${v}`).join(", ")} · regenerate: node eval/run_all.mjs`;
  const m = E.main, mm = E.mismatch;
  const tiles = [
    ["Clashes caught", P(m.riskRecall), `of the colour pairs a simulated person with CVD really confuses (${P(mm.riskRecall)} with the Viénot model)`, true],
    ["Warnings that are right", P(m.riskPrecision), `vs ${P(E.baseline.deutanFull.precision)} for an "assume full deuteranopia" check`],
    ["Strong CVD typed", P(m.byBand["strong (>=0.7)"]), `strength ≥ 7/10 (${P(mm.byBand["strong (>=0.7)"])} with the Viénot model)`],
    ["Same type on retest", P(E.retest.machado.typeAgreement), `strength within ±2/10: ${P(E.retest.machado.strengthWithin02)}`],
  ];
  $("#evStats").innerHTML = tiles.map(x => `<div class="stat${x[3] ? " hi" : ""}"><div class="k">${x[0]}</div><div class="v">${x[1]}</div><div class="u">${x[2]}</div></div>`).join("");
  // curve
  const W = 900, H = 300, L = 56, Rr = 14, T = 14, B = 40, xs = E.curves.adaptive.map(o => o.trials);
  const x = v => L + (W - L - Rr) * (v - xs[0]) / (xs[xs.length - 1] - xs[0]), y = v => T + (H - T - B) * (1 - v);
  let g = "";
  for (let v = 0; v <= 1.0001; v += 0.25) g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="#352D47"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-family="ui-monospace,Menlo,monospace" font-size="11">${Math.round(100 * v)}%</text>`;
  xs.forEach(q => (g += `<text x="${x(q)}" y="${H - B + 18}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="11">${q}</text>`));
  g += `<text x="${(L + W) / 2}" y="${H - 4}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="11">questions answered</text>`;
  const line = (arr, col, dash, mk) => {
    g += `<polyline fill="none" stroke="${col}" stroke-width="2.5" ${dash ? `stroke-dasharray="${dash}"` : ""} points="${arr.map(o => `${x(o.trials)},${y(o.typeAccuracy)}`).join(" ")}"/>`;
    arr.forEach(o => (g += mk === "c" ? `<circle cx="${x(o.trials)}" cy="${y(o.typeAccuracy)}" r="4" fill="${col}"><title>${o.trials} questions: ${P(o.typeAccuracy)}</title></circle>` : `<rect x="${x(o.trials) - 4}" y="${y(o.typeAccuracy) - 4}" width="8" height="8" fill="${col}"><title>${o.trials} questions: ${P(o.typeAccuracy)}</title></rect>`));
  };
  line(E.curves.adaptive, "#4EE6C1", null, "c"); line(E.curves.random, "#FFB454", "6 4", "s");
  $("#evChart").innerHTML = g;
  // bands
  const bands = ["typical", "mild (<0.4)", "moderate", "strong (>=0.7)", "mono"];
  $("#evBands").innerHTML = `<tr><th scope="col">Group</th><th scope="col">People simulated with Machado</th><th scope="col">People simulated with Viénot 1999</th></tr>` +
    bands.map(k => `<tr><td>${k === "mono" ? "monochromacy" : k}</td><td>${P(m.byBand[k])}</td><td>${P(mm.byBand[k])}</td></tr>`).join("");
  // ablation
  const ab = E.ablation;
  const row = (name, a) => `<tr><td>${name}</td><td>${P(a.matched.typeAccuracy)}</td><td>${P(a.mismatch.typeAccuracy)}</td><td>${P(a.matched.byBand["strong (>=0.7)"])}</td><td>${P(a.matched.riskRecall)}</td><td>${P(a.matched.riskPrecision)}</td><td>${(10 * a.matched.sevMAE).toFixed(1)}</td></tr>`;
  $("#evAbl").innerHTML = `<tr><th scope="col">Configuration</th><th scope="col">Type acc. (Machado)</th><th scope="col">Type acc. (Viénot)</th><th scope="col">Strong typed</th><th scope="col">Clashes caught</th><th scope="col">Warnings right</th><th scope="col">Strength error /10</th></tr>` +
    row("<b>Deployed</b> (adaptive, guess/lapse model, jitter)", ab.full) + row("Random questions", ab.randomQuestions) +
    row("No guess/lapse in the model", ab.noGuessLapseModel) + row("No lightness jitter", ab.noLightnessJitter);
  $("#evAblNote").textContent = `Adaptive questions add the most. Without lightness jitter, type accuracy is a few points higher in simulation, but warnings are less often right. ` +
    `In simulation, only ${P(E.lightnessCue.share)} of pairs that are invisible under the Machado model become visible by brightness under the Viénot model. Jitter guards against real screens, ` +
    `whose brightness differs from sRGB in ways no simulation captures. Leaving guess/lapse out of the model raises type accuracy but lowers warning precision and makes the test more fragile.`;
  const rt = E.retest, cq = E.ablation.catchQuestions;
  $("#evRetest").innerHTML = `<caption>Test-retest: the same simulated person tested twice, with different answer noise (${rt.machado.n} people)</caption><tr><th scope="col">People model</th><th scope="col">Same type both times</th><th scope="col">Strength within ±2/10</th><th scope="col">Mean strength difference /10</th></tr>` +
    ["machado", "vienot"].map(k => `<tr><td>${k === "machado" ? "Machado" : "Viénot 1999"}</td><td>${P(rt[k].typeAgreement)}</td><td>${P(rt[k].strengthWithin02)}</td><td>${(10 * rt[k].meanStrengthDiff).toFixed(1)}</td></tr>`).join("");
  $("#evCatch").innerHTML = `<caption>Check questions: careless answerers (${cq.alwaysCantTell.n} each) and genuine people</caption><tr><th scope="col">Answerer</th><th scope="col">Flagged, no result</th><th scope="col">Confident CVD result, with checks</th><th scope="col">… without checks</th></tr>` +
    `<tr><td>Always "Can't tell"</td><td>${P(cq.alwaysCantTell.flaggedWithCatch)}</td><td>${P(cq.alwaysCantTell.confidentCvdResultWithCatch)}</td><td>${P(cq.alwaysCantTell.confidentCvdResultWithoutCatch)}</td></tr>` +
    `<tr><td>Random clicking</td><td>${P(cq.randomClicking.flaggedWithCatch)}</td><td>${P(cq.randomClicking.confidentCvdResultWithCatch)}</td><td>${P(cq.randomClicking.confidentCvdResultWithoutCatch)}</td></tr>` +
    `<tr><td>Genuine people (falsely flagged)</td><td>${P(cq.genuinePeopleFalselyFlagged)}</td><td>–</td><td>–</td></tr>`;
}).catch(() => { $("#evMeta").textContent = "The accuracy data could not be loaded."; });

// ------------------------------------------------------------ boot
saveProfile(profile, { persist: false });
if (profile.source !== "default") showResult(profile);
else $("#tNote").textContent = t("test.noteDefault");
if (shared) $("#palette").scrollIntoView();
