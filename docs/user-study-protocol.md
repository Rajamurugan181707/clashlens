# User-study protocol (draft for ethics review)

**Status: not started. No participants have been tested, and all results sections are TODO.**

## 1. Aims

1. How well does the ClashLens screening agree with established tests on CVD type, and does its strength estimate correlate with them?
2. Does a chart recoloured for a person's own profile improve their task accuracy compared with the original chart, and with a chart fixed for a generic "deutan" preset?
3. Calibrate the heuristic ΔE00 thresholds (6 / 12, and 9 / 18 for thin marks) against what participants actually confuse.

## 2. Participants

- **Number.** 10 to 20 adults (18+) with a **known, previously diagnosed** colour vision deficiency (protan, deutan, tritan; anomalous or dichromatic), plus 5 to 10 adults with typical colour vision as controls.
- **Recruitment.** University mailing lists, CVD community groups, and optometry clinic notices (with clinic permission).
- **Exclusion.** Under 18. Acquired eye disease affecting colour vision (for example optic neuritis or active retinal disease), unless studied as a separate group. Unable to give consent.
- **Diagnosis evidence.** A clinician's report or a prior anomaloscope result, if available. Otherwise the diagnosis is confirmed in-session with the reference tests below and recorded as "self-reported + confirmed".

## 3. Setting and equipment

- **Room.** A quiet room with controlled lighting (no direct sunlight). Record the illuminance at the screen with a lux meter, if available.
- **Display.** One fixed laptop or monitor, set to sRGB mode. Night-mode, True Tone and blue-light filters off. Brightness fixed and recorded. If possible, measure white luminance (cd/m²) with a colorimeter and report it.
- **Viewing distance.** About 50 cm, recorded.
- **Reference tests.** Ishihara (printed, under a daylight lamp), Farnsworth D-15. An anomaloscope or the Cambridge Colour Test if a partner clinic can provide one.

## 4. Procedure (about 45 minutes)

1. Information sheet, questions, and written consent (see section 7).
2. Demographics: age band, diagnosis as known, glasses or lenses worn. **No names stored with data.** Use a random participant ID.
3. Reference tests: Ishihara, then D-15 (and the anomaloscope or CCT if available).
4. The ClashLens test, run twice with a 5-minute break between. This gives test-retest data; record the attempt number.
5. A chart task with 30 charts (see `comparison-plan.md`). Each chart is shown as the original, as repaired for the participant's own profile, and as repaired for a generic preset, in counterbalanced order. For each chart:
   - (a) "Which series pairs can't you tell apart?"
   - (b) One factual question (for example "Which series is highest in March?"), timed.
6. A short questionnaire: usefulness, trust, and whether any wording was confusing.

The order of reference tests vs ClashLens is counterbalanced across participants.

## 5. Measures

- **Agreement.** Type agreement with the reference tests (Cohen's κ). Sensitivity and specificity for "has CVD".
- **Strength.** Spearman correlation of ClashLens strength with the D-15 confusion index and, if available, with the anomaloscope matching range or the CCT vector length.
- **Test-retest.** Same-type rate and strength difference between the two attempts.
- **Chart.** Pair-level precision and recall of ClashLens warnings against reported confusions; task accuracy and response time (original vs personal repair vs preset repair).
- **Thresholds.** The ΔE00 at which reported confusions fall to 50% (a fitted psychometric curve), separately for thin and large marks.

## 6. Analysis plan

- **Pre-registration.** Pre-register the hypotheses and thresholds before data collection.
- **Paired comparisons.** Chart conditions are compared within participants: a mixed-effects logistic regression for accuracy, and a mixed model for log response time, with random effects for participant and chart.
- **Small sample.** With n ≤ 20, report estimates with 95% CIs and avoid overclaiming. This is a pilot.

## 7. Ethics and consent

- **Approval.** Approval is needed from the institution's ethics committee or IRB **before** recruiting. This study collects health-related information (a CVD diagnosis), which is sensitive personal data in many jurisdictions (for example under GDPR Art. 9 or India's DPDP Act).
- **Consent form must state:**
  - purpose
  - procedure and duration
  - that participation is voluntary, with the right to withdraw at any time without giving a reason
  - what data is stored, where, for how long, and who can access it
  - that ClashLens is **not a medical device** and gives no diagnosis
  - a contact for questions and complaints
- **Incidental findings.** If a control participant's reference tests suggest an undiagnosed CVD, give them neutral written information and advise seeing an optometrist. Researchers do not diagnose.
- **Data.**
  - Pseudonymised IDs. The key linking IDs to names (if any) is stored separately and encrypted.
  - ClashLens runs offline in the browser. Save results by downloading the profile JSON into the study folder.
  - Delete raw data after the retention period set by the committee.
- **Compensation.** If any, it must be fixed in advance and must not depend on results.
- **Accessibility.** Materials are readable by people with CVD: high-contrast text, and no colour-only instructions.

## 8. Results

TODO. Fill in only from collected data.

## 9. Deviations from protocol

TODO. Record any deviation, with the date and the reason.
