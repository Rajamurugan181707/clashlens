# Reproducing every number in ClashLens

ClashLens has no build step and no dependencies. You need **Node.js 18 or newer** (tested with 22.x) and,
to view the page locally, any static file server (Python 3 is used below).

## 1. Unit tests

```bash
cd colour-vision-auditor
npm test            # same as: node --test tests/
```

There are 24 tests. They cover:

- CIEDE2000 against 20 Sharma, Wu & Dalal (2005) reference pairs
- colour conversions
- CVD matrix sanity checks: identity at strength 0, white preserved at 1, linear blend
- the Viénot projection invariants
- fixed-seed reproducibility
- palette, generator and export edge cases
- chart analysis edge cases: bars, a single colour, greys only, gradients, thin lines, transparency

## 2. Simulations behind the "How accurate is it?" section

```bash
npm run simulate    # same as: node eval/run_all.mjs   (about 50 s)
```

This writes:

- `site/eval.json`, which the page reads
- `docs/simulation-results.md`, a human-readable table of every configuration

The run is deterministic. All random streams use named, fixed seeds, defined in `eval/lib.mjs` and shown on the page:

| Seed | Value | Used for |
|---|---|---|
| `pool` | 7 | colour pairs offered by the test (`cv.POOL_SEED`) |
| `people` | 2026 | simulated people: type, strength, threshold |
| `responses` | 4242 | answer noise in the main runs |
| `retestA`, `retestB` | 777, 778 | the two answer streams in test-retest |
| `careless` | 99 | careless answerers for the check-question ablation |
| `random` | 31 | question order in the "random questions" ablation |

To check reproducibility, run the simulation twice and compare:

```bash
cp site/eval.json /tmp/eval_a.json && npm run simulate >/dev/null && cmp site/eval.json /tmp/eval_a.json && echo identical
```

What is simulated, and how:

- **People.** 400 people (100 each of typical, protan, deutan and tritan), with strength U(0.15, 1) and threshold U(1.2, 6.5) ΔE00, plus 40 monochromats.
- **Answers.** Simulated people answer with guess 0.15, lapse 0.02 and slope 2.5. The test's model assumes 0.1, 0.03 and 2, so the mismatch is deliberate.
- **People models.** People are simulated either with the same Machado model the test uses, or with the Viénot, Brettel & Mollon (1999) projection (`cv.vienotMatrix`).
- **Lightness jitter.** With jitter on, people (and the model) use only the chromatic part of each difference.
- **Ablations.** Random question order; no guess/lapse model; no lightness jitter; no check questions (careless answerers).
- **Test-retest.** The same 200 people, each answering twice with independent noise streams.

**Nothing in these results comes from real people.**

## 3. Viewing the page locally

```bash
npm run serve       # python3 -m http.server 8611 --directory site
# open http://localhost:8611
```

Useful URL options:

- `?jitter=0` turns off the lightness jitter (for research comparisons only).
- `?lang=xx` selects a translation, once one exists.

## 4. Versions

The engine version is `VERSION` in `site/cv.js`. It's shown in the page footer, in the evidence section and in downloaded profiles.
Change it whenever the model, the question pool or the thresholds change, then rerun step 2.
