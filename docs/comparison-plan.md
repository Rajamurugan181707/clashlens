# Baseline comparison plan

This plan says what to compare ClashLens against, and how. **No comparison has been run yet. All results are TODO.**

ClashLens does two different jobs, so the comparisons fall into two groups:

- **A.** Screening: estimating a person's CVD type and strength.
- **B.** Design auditing: finding and fixing confusable chart colours.

## A. Screening (the person)

| Comparator | What it measures | How to compare | Notes |
|---|---|---|---|
| **Ishihara plates** (printed edition, correct lighting) | Red-green screening: pass or fail, protan vs deutan on the diagnostic plates | Agreement (Cohen's κ) on "has red-green CVD" and on protan vs deutan | Ishihara does not grade strength well and does not screen for tritan |
| **Farnsworth D-15** (dichotomous) | Type, by the axis of crossings; pass/fail for moderate-to-strong CVD | Agreement on type for people who fail the D-15; Spearman correlation of the D-15 confusion index with ClashLens strength | Mild anomalous trichromats often pass the D-15 |
| **Anomaloscope** (reference standard, if available) | Dichromacy vs anomalous trichromacy, and the matching range | Agreement on type and on the -opia/-omaly label; correlation of ClashLens strength with matching range | The best reference; may need an optometry partner |
| **Cambridge Colour Test** (if available) | Thresholds along protan, deutan and tritan confusion lines | Correlation of ClashLens strength with the vector length on the matching axis | Closest in design (also adaptive) |

Procedure for A:
- Test the same participants in counterbalanced order on the same day.
- Use a fixed display for ClashLens, recording model, brightness and filter settings.
- Report sensitivity, specificity, κ and correlations, each with 95% confidence intervals.
- Pre-register the thresholds: "CVD" = ClashLens type is not typical with posterior ≥ 0.6.

## B. Design auditing (the chart)

| Comparator | What it does | How to compare |
|---|---|---|
| **Coblis** (Color Blindness Simulator, web) | Simulates a chosen CVD type on an uploaded image | Same chart set; ask participants with CVD which series pairs they confuse in the original, then compare each tool's flagged pairs (precision and recall) |
| **Color Oracle** (desktop, full-screen simulation) | Simulates deutan, protan and tritan on screen | As for Coblis. Color Oracle shows a simulation but does not flag pairs, so two designers rate the confusable pairs from its view |
| **Viz Palette** (web) | Shows palette colour differences and CVD simulations, and flags close pairs | Same palettes; compare flagged pairs with participants' reported confusions |
| **ClashLens (population mode)** | ClashLens with a fixed preset (for example "Deutan, strong") instead of the person's own profile | Isolates the value of personalisation: personal profile vs preset, on the same people and charts |

Materials for B:

- About 30 charts in total:
  - 10 line charts with thin lines
  - 10 bar or area charts
  - 5 scatter plots with small markers
  - 5 heatmaps or continuous scales (which ClashLens should *not* recolour)
- Source them from common default palettes (matplotlib, Excel, Tableau) and from real dashboards (with permission).

Measures for B:

1. Pair-level precision and recall against each participant's own reported confusions.
2. After repair: task accuracy and time on "which series is highest at x?" questions, comparing original vs repaired charts.
3. A preference rating.

## Results

TODO. To be filled in only from collected data. Do not estimate or extrapolate.
