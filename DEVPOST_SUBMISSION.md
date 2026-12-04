# CardioWave DSP Devpost Submission

## Elevator pitch

CardioWave DSP is a zero-dependency browser workbench that turns signal-processing theory into an interactive, measurable 12-lead ECG laboratory. It synthesizes deterministic physiological waveforms, detects QRS complexes with a lead-voting ensemble, quantifies HRV and rhythm behaviour, and exports reproducible educational records without a server or patient data.

## Links

- Live demo: [https://aariv.xyz/cardiowave-dsp/](https://aariv.xyz/cardiowave-dsp/)
- Repository: [https://github.com/draarivpatel-ui/cardiowave-dsp](https://github.com/draarivpatel-ui/cardiowave-dsp)

## 60-second judge demo script

**0 to 15 seconds:** Open the live demo. Point out the educational-use disclaimer, then press **Run 30s Judge Demo** in the first viewport. The one-click flow generates a seeded 30-second 12-lead record, compares single-lead Pan-Tompkins with the voting ensemble, and scores ten annotated rhythm strips. Highlight the measured F1 comparison, false and missed beats, rhythm matches, rate error, and the "synthetic fixtures only" caveat, then press **Inspect full results**.

**15 to 25 seconds:** In **Evaluation**, point to the underlying detector table, the nine deterministic benchmark cases, the ten per-strip rows and per-class metrics, the filter PASS/FAIL table, the vote-count sweep, and the written failure modes.

**25 to 35 seconds:** Return to **Workbench**. Show the seeded controls, **Lead II with detected R peaks**, the live Poincare plot with its SD1/SD2 ellipse, and the rhythm-classification card with artefact flags.

**35 to 42 seconds:** Open **Signal & leads**. Show the 12-lead matrix, the Butterworth magnitude response, and the three Pan-Tompkins stages: filtered signal, squared derivative, and integration envelope.

**42 to 52 seconds:** Return to **Workbench**, choose **Heavy artefact stress test**, and press **Generate and analyse**. Show how mains hum, baseline wander, false positives, sensitivity, precision, and the artefact flags change instead of hiding the stress case.

**52 to 60 seconds:** Open **WFDB-inspired export**. Press **Build files** to preview the educational `.hea`, `.csv`, and `.qrs` text outputs, then **Build clinical files** for the filtered CSV, fingerprinted JSON report, printable pink-grid SVG strip, and **Print strip** control. Close on the fact that all state is synthetic, deterministic, local, and shareable through the URL hash.

## Inspiration

Cardiac signal processing is often taught as a chain of equations, plots, and opaque toolbox calls. The project was inspired by the gap between those classroom abstractions and the practical questions engineers ask: where do false peaks come from, when does multi-lead voting help, how sensitive is HRV to short records, and what breaks under mains hum or baseline wander?

## What it does

- Generates seeded synthetic 12-lead ECG records with adjustable duration, sampling rate, heart rate, beat jitter, respiration, RSA, Mayer-wave amplitude, mains hum, baseline wander, and EMG noise.
- Implements Butterworth filtering, Pan-Tompkins QRS detection, multi-lead clustering and voting, detection scoring, HRV time and frequency metrics, Poincare geometry, Welch spectra, rhythm classification, and artefact meters.
- Compares a single lead II detector against a 12-lead voting ensemble on every run, then expands that comparison into a nine-case benchmark suite and a ten-strip rhythm-classifier benchmark.
- Produces WFDB-inspired educational text/CSV artifacts, a filtered-trace CSV, a canonical JSON report with a SHA-256 fingerprint, and a printable 25 mm/s, 10 mm/mV SVG strip.
- Runs entirely in the browser with no build step, runtime dependency, network request, server, real patient data, or clinical-use claim.

## How we built it

The core engine is plain JavaScript. `src/cardio.js` integrates a McSharry-style dynamical model and projects it into twelve leads. `src/filters.js` designs Butterworth second-order sections and applies causal or zero-phase filtering. `src/analysis.js` implements QRS detection, voting, scoring, HRV metrics, spline interpolation, and Welch estimation. `src/rhythm.js` adds transparent rhythm rules and artefact metering, while `src/report.js` builds deterministic exports and a pure JavaScript SHA-256 fingerprint.

The browser layer uses direct DOM wiring and Canvas rendering in `app.js`, with UMD wrappers so the same numerical modules load in the browser and under Node. The interface includes six keyboard-accessible tabs, labelled controls, live output values, table alternatives to plots, reduced-motion support, automatic light and dark colour schemes, and a restrictive Content Security Policy.

## Challenges

The hardest problem was making the ensemble comparison honest rather than decorative. Multi-lead voting can reject T-wave false positives, but strict voting can also erase true beats under noise. The vote sweep, stress preset, baseline comparison, and explicit failure-mode list were added so judges can see both the improvement and the cost.

A second challenge was reproducibility. Seeded generation, deterministic benchmarks, canonical JSON, stable export formatting, and URL-hash state were needed to make every plot and table repeatable. Accessibility also required care because every canvas needs a labelled purpose and every quantitative visual result needs a text or table counterpart.

## Accomplishments

- Built a complete zero-dependency signal-processing workbench that runs from a static HTML file.
- Implemented the numerical pipeline directly, including filter design, QRS detection, HRV analysis, rhythm rules, artefact meters, report fingerprinting, and SVG strip layout.
- Included quantitative evaluation in the product itself rather than only in a write-up: baseline versus ensemble scoring, nine benchmark cases, ten rhythm strips, filter PASS/FAIL checks, and a vote-count sweep.
- Documented limitations plainly, including synthetic ground truth, short-record spectral instability, noise saturation, vote sensitivity, T-wave confusion, model mismatch, and non-medical status.
- Kept the project dependency-free, offline-capable, keyboard-accessible, responsive at narrow widths, and covered by the repository's deterministic Node test suite.

## What we learned

A credible engineering demo needs negative evidence as much as a polished happy path. Building the stress preset and benchmark tables changed the project from a visual demo into a measurement tool. We also learned that small reproducibility details, such as seed handling, matching tolerances, canonical serialization, and clamped user input, decide whether a demo can be trusted.

## What's next

Next steps are richer arrhythmia synthesis, independent import of public research-format sample data, more detector benchmarks, worker-based computation for long records, expanded print layouts, and additional accessibility audits in real assistive technology. Any future clinical-facing use would require a completely separate validation, regulatory, privacy, and safety program.

## Verification

Exact repository test command:

```sh
npm test
```

Equivalent direct command:

```sh
node --test test/*.test.js test/*.test.mjs
```

Node 18.1 or newer is required for `node --test`. The app itself can be opened directly from `index.html` with no install step.

## Assistance disclosure

Machine-assisted pair-programming tools helped draft documentation, review edge cases, and polish presentation structure. The maintainer reviewed the implementation and claims, checked the repository verification evidence, and remains responsible for the submitted work.

## Safety note

CardioWave DSP is for education and research only. It uses synthetic signals, is not a medical device, is not clinically validated, and must not be used for diagnosis, treatment, monitoring, triage, or any clinical decision.
