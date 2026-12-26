// UI strings. English ships; other languages are added as new objects with the
// same keys. A language that was machine-translated or not yet checked by a
// native speaker MUST set `_reviewed: false`; the page then shows a notice.
// Placeholders look like {name}.
export const LANGS = {
  en: {
    _name: "English", _reviewed: true,

    // test
    "test.title": "1 · Test my colour vision",
    "test.intro": "You'll see three squares. Two have the same colour and one has a slightly different colour. The squares may also differ a little in brightness: ignore brightness and look for the different colour. Click the odd one out, or press Can't tell. Each question is chosen to teach the model the most about your eyes. Two of the 22 are easy check questions.",
    "test.cardTitle": "Which square is a different colour?",
    "test.count": "{n} questions",
    "test.question": "question {i} of {n}",
    "test.checklistTitle": "Before you start (tick all five)",
    "test.check1": "Night-mode and blue-light filters are off (Night Shift, True Tone, Night Light, f.lux).",
    "test.check2": "Screen brightness is fixed and not too low (auto-brightness off if you can).",
    "test.check3": "Any system colour filter or inverted/grey mode is off.",
    "test.check4": "I'm on the device I'll use for charts (results depend on the screen; sRGB is assumed).",
    "test.check5": "I'll take my time: about 2 minutes.",
    "test.start": "Start the test",
    "test.startNeedsChecks": "Tick all five checks to start.",
    "test.orPreset": "or skip and pick a profile:",
    "test.presetChoose": "choose…",
    "test.cantTell": "Can't tell",
    "test.keys": "Keys: 1 · 2 · 3 · 0 = can't tell",
    "test.square": "square {k}",
    "test.noteDefault": "Your result is stored only in this browser.",
    "test.noteSaved": "Saved in this browser only. Sections 2 to 4 now use this profile.",
    "test.noteNotSaved": "No result was saved from this attempt.",
    "test.failTitle": "We could not measure your colour vision this time.",
    "test.failBody": "You missed {m} of {n} check questions. Those squares differed in brightness, which every type of colour vision can see. This usually means a screen filter, very low brightness, or answering too quickly. Your previous profile was kept.",
    "test.again": "Take the test again",
    "test.next": "Check a chart next",

    // result
    "res.vision": "Your colour vision",
    "res.typical": "Typical",
    "res.measured": "measured {date}",
    "res.preset": "chosen preset",
    "res.loaded": "loaded from file",
    "res.strength": "Strength",
    "res.strengthRange": "likely range {lo}–{hi}",
    "res.strengthNote": "10 = full dichromacy",
    "res.sure": "How sure",
    "res.sureNote": "posterior probability of this type",
    "res.class": "Screening label",
    "res.mildNote": "A typical or mild result cannot rule out a mild colour vision deficiency (CVD): this short test is least reliable for mild cases (see the accuracy section). The model's chance that you have some CVD: {p}.",
    "res.monoNote": "Your answers fit monochromacy (seeing only brightness). This is very rare, and this tool cannot confirm it. Please see an eye specialist.",
    "res.notMedical": "Screening and design aid only. This is not a medical diagnosis.",
    "res.pairsTitle": "Common colour pairs for you",
    "res.pair": "Pair",
    "res.forYou": "For you",
    "res.diff": "Difference you see",
    "res.download": "Download my profile (.json)",
    "res.load": "Load a profile (.json)",
    "res.loadBad": "That file is not a ClashLens profile.",

    // levels
    "lvl.same": "look the same",
    "lvl.hard": "hard to tell apart",
    "lvl.clear": "clear",

    // chart
    "chart.drop": "Drop or paste a chart image here, or press Enter / click to choose a file",
    "chart.sample": "Try a sample chart",
    "chart.download": "Download fixed chart",
    "chart.profile": "profile: {p}",
    "chart.orig": "Original",
    "chart.you": "As your profile sees it ({p})",
    "chart.fixed": "Fixed for you",
    "chart.notFixed": "Not recoloured (see warnings)",
    "chart.views": "Standard views (colour types at strength 10/10, plus greyscale)",
    "chart.err.size": "This file is {mb} MB. The limit is 25 MB. Please use a smaller screenshot.",
    "chart.err.type": "This file type ({t}) is not an image the browser can read. Use PNG, JPEG, WebP or GIF.",
    "chart.err.decode": "The browser could not read this image. It may be damaged or in a format such as HEIC or TIFF. Save it as PNG or JPEG and try again.",
    "chart.err.dims": "This image is {w} × {h} pixels. The limit is 12,000 pixels per side.",
    "chart.err.single": "This image is a single colour, so there is nothing to compare.",
    "chart.err.nocolour": "No coloured marks were found. The image is only greys, black and white, so there are no colour clashes to check.",
    "chart.warn.continuous": "This looks like a gradient, heatmap or continuous colour bar. ClashLens does not recolour continuous scales, because that would change what the colours mean. Check that the scale also changes in brightness, and consider a colour-vision-friendly map such as cividis or viridis.",
    "chart.warn.darkbg": "Dark background detected. Each series is also checked against the background.",
    "chart.warn.lowcontrast": "{n} colour(s) are hard to see against the background for your profile: {list}.",
    "chart.warn.thin": "Thin lines or small markers detected (marked “thin”). Small marks need bigger colour differences, so stricter thresholds are used for them (ΔE00 9 / 18 instead of 6 / 12).",
    "chart.warn.fewcolours": "Only one data colour was found, so there are no colour pairs to compare.",
    "chart.warn.text": "Grey, black and white pixels (axes, gridlines, most text) are never recoloured. Coloured text is recoloured together with its series.",
    "chart.redundancy": "Colour alone may not be enough here. Add a second cue: different markers (●, ■, ▲), line styles (solid, dashed, dotted), fill patterns, or label each series directly at the end of its line instead of using a legend.",
    "chart.k": "{k} data colours found (k-means, k chosen by silhouette score, cap 12).",

    // report
    "rep.read": "Readability for you",
    "rep.readNote": "out of 100, before → after the fix",
    "rep.risky": "Risky colour pairs",
    "rep.riskyNote": "look the same or hard to tell apart",
    "rep.closest": "Closest pair you see",
    "rep.closestNote": "ΔE00 · heuristic thresholds 6 / 12 (9 / 18 for thin marks)",
    "rep.every": "Every pair of data colours",
    "rep.a": "Colour A", "rep.b": "Colour B", "rep.you": "ΔE you see", "rep.typ": "ΔE typical vision",
    "rep.repl": "Suggested replacements",
    "rep.orig": "Original", "rep.area": "Area", "rep.instead": "Use instead", "rep.kept": "(kept)", "rep.thin": "thin",

    // palette + generator + export
    "pal.checkedFor": "Checked for: {p}",
    "pal.needTwo": "Enter at least two colours, such as #D62728 #2CA02C.",
    "pal.invalid": "Ignored {n} item(s) that are not hex colours: {list}",
    "gen.title": "4 · Make me a safe palette",
    "gen.intro": "ClashLens picks colours that stay apart for your profile and for typical vision, and that stand out from your background.",
    "gen.n": "Number of colours",
    "gen.bg": "Chart background",
    "gen.light": "Light", "gen.dark": "Dark",
    "gen.go": "Make palette",
    "gen.result": "Smallest difference: {you} for you, {typ} for typical vision (ΔE00). Thin-mark target: 18 or more.",
    "gen.tooMany": "With {n} colours the smallest difference is below 18 for thin marks. Use fewer colours or add markers / line styles.",
    "exp.title": "Export this palette",
    "exp.hex": "Hex list", "exp.css": "CSS variables", "exp.mpl": "matplotlib", "exp.excel": "Excel / Office theme colours",
    "exp.copy": "Copy", "exp.copied": "Copied", "exp.download": "Download .txt",
    "exp.excelHow": "In Excel: Page Layout → Colours → Customise Colours, and type the six accent values. Or paste this XML into a theme file's theme1.xml.",

    // views
    "view.typical": "Typical vision", "view.protan": "Protan (protanopia)", "view.deutan": "Deutan (deuteranopia)", "view.tritan": "Tritan (tritanopia)",
  },
};

let current = "en";
export function setLang(l) { if (LANGS[l]) current = l; return current; }
export function getLang() { return current; }
export function t(key, vars = {}) {
  const s = (LANGS[current] && LANGS[current][key]) ?? LANGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}
// Fill elements marked data-i18n (text) and data-i18n-aria (aria-label).
export function applyStatic(root) {
  root.querySelectorAll("[data-i18n]").forEach(el => (el.textContent = t(el.dataset.i18n)));
  root.querySelectorAll("[data-i18n-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
}
export const isReviewed = () => LANGS[current]._reviewed !== false;
