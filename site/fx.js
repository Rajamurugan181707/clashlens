// Decorative motion only. Off for reduced-motion users and while the colour test runs,
// because a moving coloured surround would bias the answers.
const host = document.querySelector("header.top");
const run = document.querySelector("#tRun");
const btn = document.querySelector("#motion");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let fx = null, paused = false;

function sync() {
  const testing = !run.classList.contains("hidden");
  document.body.classList.toggle("still", testing || paused);
  const on = !testing && !paused && !reduced.matches;
  if (on && !fx && window.VANTA) {
    try {
      fx = window.VANTA.NET({ el: host, color: 0x4ee6c1, backgroundColor: 0x17121f, points: 9, maxDistance: 21, spacing: 18, mouseControls: true, touchControls: false });
    } catch (e) { fx = null; } // no WebGL: the flat header stays
  } else if (!on && fx) { fx.destroy(); fx = null; }
}
// highlight the section being read in the sticky nav
const links = [...document.querySelectorAll("nav.dock a")];
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.setAttribute("aria-current", a.hash === "#" + e.target.id));
}), { rootMargin: "-40% 0px -55% 0px" });
document.querySelectorAll("main > section").forEach(s => spy.observe(s));

btn.hidden = reduced.matches;
btn.onclick = () => { paused = !paused; btn.textContent = paused ? "Play motion" : "Pause motion"; btn.setAttribute("aria-pressed", paused); sync(); };
new MutationObserver(sync).observe(run, { attributes: true, attributeFilter: ["class"] });
reduced.addEventListener("change", sync);
sync();
