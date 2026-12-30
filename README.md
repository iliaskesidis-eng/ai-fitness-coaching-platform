# Performance Intelligence System

A modular, browser-based assessment, classification, and coaching decision engine for fitness professionals working with any population — from rehabilitation clients through to athletes returning to full performance.

No frameworks. No build step. No server. Pure HTML / CSS / vanilla JavaScript with localStorage persistence.

## What it does

Given a client's profile, performance metrics, movement quality findings, and optional diagnostic device data, the system produces a professional coaching report in nine sections:

1. **Pathway Classification** — one of seven pathways with the current rehab/training phase, plus a plain-language rationale
2. **Primary Limiters** — a ranked, priority-coded list (CRITICAL → LOW) of what's holding the client back
3. **Diagnostic Summary** — flagged items, findings, and programming implications from device data
4. **Movement & Tissue Considerations** — only the fields the clinician actually filled in; pain row highlighted
5. **Programming Priorities** — pathway-aware, limiter-driven, cascading in diagnostic HIGH flags
6. **Structured 2-Phase Plan** — phase name, duration, objective, weekly structure, intensity/load guidance, exercise emphasis, conditioning emphasis, key cautions
7. **Targets & KPIs** — bodyweight-ratio strength targets, VO₂ max progression, symmetry benchmarks for athletes
8. **Stated Goals** — verbatim, with occupation/sport context
9. **Injury & Limitation Summary** — history, current pain, clinician-sign-off note

Each report is printable to PDF via the browser print flow.

## Supported pathways

**General Population**
- Return to ADLs
- Return to Work / Occupation
- Return to Light Recreational Activity
- Return to Fitness

**Athlete**
- Return to Participation
- Return to Sport
- Return to Performance

**Shared rehab / performance phases**
- Initial / Clinical Rehab
- Functional Reconditioning
- Strength / Capacity Development
- Performance Reintegration

## Supported diagnostic devices

- **ForceDecks** — CMJ height, peak power, bilateral asymmetry %, braking RFD, braking impulse
- **NordBord** — left/right hamstring force, imbalance % (auto-computed from L/R when not supplied)
- **ForceFrame** — hip adduction/abduction, shoulder IR/ER, overall asymmetry; ER:IR and ADD:ABD ratios computed and flagged
- **SmartSpeed** — 10 m, 20 m, change of direction; 10–20 m split auto-computed
- **DynaMo** — ROM and isolated strength notes
- **GymAware / VBT** — mean velocity (zone-labelled), intra-set velocity loss %, free-text force–velocity notes

All fields are optional. If no diagnostics are entered, the Diagnostic Summary section shows a note listing the recommended tests for the assigned pathway.

## Clinical thresholds used

| Finding | Flag severity |
|---|---|
| L/R asymmetry > 15% (any device) | HIGH |
| L/R asymmetry 10–15% | MEDIUM |
| Braking RFD < 5000 N/s | MEDIUM — deceleration deficit |
| Shoulder ER:IR ratio < 60% | MEDIUM — posterior shoulder weakness |
| Hip ADD:ABD ratio < 75% | MEDIUM — adductor weakness |
| Intra-set velocity loss > 25% | MEDIUM — excess neuromuscular fatigue |
| Active pain reported | CRITICAL — routes to Initial / Clinical Rehab |

Every HIGH severity flag is automatically mirrored in the Programming Priorities section as a ranked entry.

## Run locally

No installation. No build. No dependencies. Pick one:

```bash
# Option A — Python (built into macOS and most Linux distros)
python3 -m http.server 8080

# Option B — Node
npx serve .

# Option C — Any static file server
# e.g. VS Code "Live Server" extension: right-click index.html → Open with Live Server
```

Then open **http://localhost:8080** in any modern browser (Chrome, Firefox, Safari, Edge).

> ⚠️ Do **not** open `index.html` directly via `file://` — browsers block the `<script>` loads from the local filesystem for security reasons. A static server is required.

## How to use

1. **Client Profile** tab — enter name, age, weight, body comp, client type, goals, injury history. Full name, client type, and goals are required.
2. **Performance Metrics** tab — enter 1RM values and VO₂ max / mile time. Relative strength ratios and conditioning bands update live as you type.
3. **Movement Quality** tab — document mobility restrictions, stability deficits, movement literacy, pain, balance. Be specific — vague entries produce vague reports.
4. **Diagnostics** tab — enter any of the six device fields where data exists. Missing fields are simply ignored.
5. Click **Generate Report** — the system classifies, processes diagnostics, builds the plan, and renders the full 9-section report.
6. Click **Save** to persist the client to localStorage (indexed by auto-assigned id, keyed on the browser).
7. Click **Load** to reopen any previously saved client; use the delete button there to remove one.
8. On the Report tab, click **Export PDF** → browser print dialog → **Save as PDF** destination. The print stylesheet strips the app chrome and formats for A4.

## File structure

```
├── index.html                 # 5-tab UI shell with all form fields and diagnostic cards
├── styles.css                 # Professional styling + print stylesheet
├── app.js                     # App controller — tabs, save/load, generate orchestration
└── modules/
    ├── storage.js             # localStorage CRUD + client index
    ├── client.js              # Client data model + fromForm / toForm / validate
    ├── classification.js      # Pathway, phase, strength/conditioning bands, limiters
    ├── diagnostics.js         # Per-device processors with clinical thresholds
    ├── planning.js            # Phase-aware 2-phase plan templates
    └── report.js              # 9-section report generator + HTML renderer
```

## Architecture

All modules are plain JavaScript objects loaded via `<script>` tags — no ES modules, no bundler, no build step. `app.js` orchestrates them in sequence on Generate Report:

```
Client.fromForm()
  → Classification.classify(client)      → { pathway, phase, limiters, strength, conditioning, rationale }
  → Diagnostics.process(client)          → { flags[], findings[], recommendations[] }
  → Planning.generate(client, cls)       → { phase1, phase2, keyConstraints[], progressionCriteria[] }
  → Report.generate(client, cls, diag, plan)
  → Report.render(reportData, '#report-output')
```

Each module is self-contained. To swap localStorage for a REST backend, replace `modules/storage.js` and nothing else changes. To add a new diagnostic device, add a processor method to `modules/diagnostics.js` and a card to the Diagnostics tab.

## Classification logic (summary)

Pathway assignment is driven by:
- **Client type** — general population, youth, rehabilitation, occupational, or athlete sub-type (primary signal for athletes)
- **Goals text** — keyword matching for work/occupation, ADLs, recreational, fitness
- **Pain status** — any active pain forces Initial / Clinical Rehab phase regardless of pathway
- **Relative strength** — squat/bench/deadlift multiples of bodyweight, averaged across lifts (5 bands from `very_low` → `elite`)
- **Conditioning** — VO₂ max bands (poor → excellent), with mile-time fallback parsing
- **Movement quality** — mobility and stability deficit length triggers reconditioning phase
- **Diagnostic asymmetries** — >15% asymmetry limiters feed into both the Primary Limiters list and the Programming Priorities section

## Data privacy

All data stays in your browser's `localStorage` under the `pis_` key prefix. Nothing is transmitted to any server. Clearing site data removes all saved clients. The system is suitable for offline use — once the page is loaded, no network requests are made.

## Browser support

Any modern browser that supports:
- ES2017 (async/await, spread, destructuring — no transpilation needed)
- `localStorage`
- CSS Grid and Flexbox
- `window.print()` with `@media print`

Tested on Chrome, Firefox, and Safari.

## Roadmap

- Multi-client comparison view (side-by-side classification across a roster)
- Historical tracking per client (re-test deltas between sessions)
- Optional cloud sync via pluggable storage backend
- Session logging — log actual training session data against the Phase 1/2 plan
- Programme export to CSV / structured training-plan formats (TrainingPeaks, Google Sheets)

## License

See [LICENSE](LICENSE).
