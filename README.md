# ClashLens: personal colour vision screening and chart colour check

**Live:** https://clashlens-beta.vercel.app

ClashLens is a browser-only **screening and design aid**, not a medical diagnosis. It has four parts:

1. **Adaptive colour vision screening.** 20 questions plus 2 check questions. It uses a Bayesian posterior over 128 hypotheses (type × strength × threshold, including monochromacy), and picks each next pair by expected information gain. Each square's lightness is jittered by ±3 L*.
2. **Chart audit.** Uses k-means in CIELAB, with k chosen by silhouette score. It detects gradients, thin marks, dark backgrounds and low contrast; checks every colour pair for the user's profile; repairs the chart or suggests a second cue; and shows typical, protan, deutan and tritan views.
3. **Palette audit**, with exports as hex, CSS variables, matplotlib and Excel theme XML.
4. **Safe palette generator** for the user's profile and typical vision.

Everything runs in the browser. There is no server, no analytics and no external fonts or scripts. Vanta.js, three.js and Animate.css (all MIT) are vendored in `site/vendor/`.

| File | Role |
|---|---|
| `site/cv.js` | Engine: colour maths, CIEDE2000, Machado and Viénot CVD models, observer model, adaptive test, audit, repair, generator, exports |
| `site/chart.js` | Chart analysis on raw pixels (no DOM) |
| `site/app.js` | UI |
| `site/i18n.js` | All UI strings (English; ready for more languages) |
| `eval/run_all.mjs`, `eval/lib.mjs` | Simulations; write `site/eval.json` and `docs/simulation-results.md` |
| `tests/*.test.mjs` | `node:test` unit tests |
| `docs/` | Reproducibility, comparison plan, user-study protocol, simulation results |

```bash
npm test             # 25 unit tests
npm run simulate     # all simulations, about 50 s, deterministic
npm run serve        # http://localhost:8611
git push origin main   # Vercel deploys site/ automatically
```

See `CHANGELOG.md` for the v1.1.0 changes and `docs/REPRODUCIBILITY.md` for the seeds.
