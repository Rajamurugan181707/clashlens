# Changelog

## 1.1.0 (2026-11-15)

All accuracy figures are from **simulated** people. See `docs/simulation-results.md`.

### A. Validation
- **Second CVD model.** Added `vienotMatrix`, the Viénot, Brettel & Mollon (1999) single-plane LMS projection. It is used only to simulate people under model mismatch.
  - Protan and deutan follow the paper (projection plane through black, white and the blue primary).
  - Tritan uses black, white and the red primary. The paper doesn't cover tritan, so this is our own unvalidated extension.
- **Mismatch result** (20 questions). Type accuracy is 63.3% with Viénot people vs 63.8% with Machado people. Strong CVD is typed 88.2% vs 92.7%.
- **Test-retest** (200 people, two independent answer streams). The same type comes out 69% (Machado) and 70% (Viénot) of the time. When the type matches, strength agrees within ±2/10 in 93.5% and 91.7% of cases.
- **Ablation:** random questions; no guess/lapse model; no lightness jitter; no check questions (always-"Can't tell" and random-clicking answerers).
- **Fixed seeds** throughout: pool 7, people 2026, responses 4242, retest 777/778, careless 99, random 31. The seeds and the version (`VERSION = 1.1.0`) are shown on the page and in `eval.json`. Two runs give byte-identical `eval.json`.
- **Fairness fix.** Clash recall and precision are now computed on people with CVD only, matching the "assume full deuteranopia" baseline. Previously typical-vision people were included.
- **Legacy script.** The v1.0 script was renamed to `eval/legacy_simulate_observers.mjs` and no longer overwrites `site/eval.json`.

### B. Test design
- **Viewing conditions** (sRGB/D65/gamma, uncalibrated luminance, square size and visual angle, surround, no time limit) are documented on the page.
- **Lightness shortcut analysis.**
  - Of 402 (pair, type) combinations that the Machado model calls invisible, 0% gain an L* difference of 2 or more under the Viénot model. In simulation, then, brightness is not a shortcut.
  - Jitter of ±3 L* is still added, and only chromatic differences are scored. This protects against real screens' brightness errors, which no simulation models. The cost and benefit are reported (see "Decisions").
- **Repair step.** Lightness differences are part of the score for both the viewer and typical vision, so repair uses and keeps lightness contrast. This is now documented.
- **Monochromacy** is added as a hypothesis (128 hypotheses in all). 97.5% of simulated monochromats are identified, and the result says it cannot be confirmed here.
- **Screening label.** Strength ≥ 9/10 is labelled "-opia-like (dichromacy range)", lower strengths "-omaly-like (anomalous trichromacy range)". The page states that only an anomaloscope can tell these apart clinically.

### C. Result uncertainty
- **Result display:** posterior probability of each type, an 80% credible strength range (always containing the point estimate), and a screening label.
- **Mild results.** Typical or mild results show "a mild CVD cannot be excluded", with the model's P(any CVD).
- **Pre-test checklist** with five ticks: filters off, brightness fixed, system colour filters off, same device, time. Start is disabled until all five are ticked.
- **Profile files.** Download the profile as JSON, load it back (validated), or forget it. localStorage is kept.

### D. Chart audit
- **Adaptive k.** k is chosen by mean silhouette score over chromatic pixels (k = 1 to 12, cap 12, ties go to fewer clusters). It's documented on the page.
- **Detection:**
  - continuous scales: gradients from neighbouring-pixel steps; heatmaps from many flat colours or a smooth lightness ramp
  - dark backgrounds
  - low contrast against the background
  - thin marks (edge ratio)
  - anti-alias blends (now edge-aware: they no longer swallow light series such as Tableau's pink)
- **No blind recolouring.** Continuous scales are never recoloured. Grey, black and white pixels, including most text, are never recoloured, and the page notes that coloured text moves with its series.
- **Size-aware thresholds.** Thin marks use ΔE00 9 / 18 instead of 6 / 12, a heuristic 1.5× based on Stone, Szafir & Setlur (2014).
- **Redundancy advice** (markers, line styles, patterns, direct labels) appears when repair can't reach separation, for continuous scales, for more than 8 colours, or when thin marks are present.
- **Clear errors** for files over 25 MB, non-image types, undecodable files (HEIC, TIFF, corrupt files), images over 12,000 px, single-colour images and greys-only images.

### E. New features
- **Four standard views** of every chart: typical, protan, deutan and tritan at full strength.
- **"Make me a safe palette"** generator: 2 to 12 colours, light or dark background, reporting the smallest ΔE00 for you and for typical vision, with a warning when it falls below the thin-mark target.
- **Exports** for every palette (repaired chart, audited palette, generated palette): hex list, CSS variables, matplotlib `cycler`, and Excel/Office theme `clrScheme` XML (6 accents, with a note when there are more colours). Each has Copy and Download buttons.

### F. Content
- **Terminology.** "Colour vision deficiency (CVD)" is used throughout.
- **Claim softened** to: "many simulators let you pick a type but don't learn how strong *your* deficiency is".
- **Fixed sentence.** The "chart-pair numbers above" sentence now names the tiles it refers to.
- **Thresholds.** 6/12 (and 9/18) are labelled as heuristics, with the reasoning, and marked TODO for calibration in the user study.
- **Limitation rewritten.** Machado et al. interpolate between published 0.1-step tables, and our identity-to-full blend is a simplification. The tritan model is the least validated: tests show its "invisible" direction keeps about 23% of the difference.
- **New Privacy & ethics section:** not a medical device; nothing stored remotely; how to check this in the browser's Network tab; a forget button.

### G. Docs
- `docs/comparison-plan.md`: what to compare and how, against Ishihara, D-15, the anomaloscope, the CCT, Coblis, Color Oracle, Viz Palette, and ClashLens's own preset mode. Results are TODO.
- `docs/user-study-protocol.md`: 10–20 people with diagnosed CVD plus controls; procedure, measures, analysis, consent and ethics. Results are TODO.
- `docs/REPRODUCIBILITY.md`: seeds, commands and a byte-identical check.
- `docs/simulation-results.md`: generated by `eval/run_all.mjs`.

### H. Quality
- **Accessibility:**
  - skip link, landmarks, one h1 and no skipped heading levels
  - aria-live regions, progressbar, labelled inputs (including focusable, visually hidden file inputs), table headers
  - visible 3 px focus ring
  - risk levels shown in words and border styles, not colour alone
  - all text white on dark, with dark text only on bright buttons
- **Mobile:** checked at 375 px with no horizontal scroll, all sections filled.
- **Tests:** 24 `node:test` tests (`npm test`). Writing them found and fixed two bugs: the strength range could exclude the estimate, and the anti-alias fringes of thin lines were counted as series.
- **i18n:** test instructions, checklist, results, warnings, errors, generator and export strings live in `site/i18n.js`. A language with `_reviewed: false` shows a notice. Only English ships, and nothing was machine-translated.
