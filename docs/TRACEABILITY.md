# CareerOS — Requirement Traceability Matrix

| Requirement / Acceptance Criterion | Implemented Feature | Route(s) | Automated Test / Script |
|---|---|---|---|
| **AC1:** New student completes intake & gets 3 matches with reasons & reasons-not-to-fit | 4-step Intake Wizard + Taste Tests + Direction Report | `/start`, `/discover`, `/discover/report` | `tests/unit/engines.test.ts` (Direction scoring), `tests/e2e/journeys.spec.ts` (J1) |
| **AC2:** Choosing a goal generates a roadmap with proof gates; infeasible plan triggers Reality Check | Topological Scheduler (`scheduler.ts`) + Reality Check banner with 3 options | `/roadmap` | `tests/unit/engines.test.ts` (generateRoadmap), `tests/e2e/journeys.spec.ts` (J1) |
| **AC3:** Passing checkpoint creates proof, raises skill level, updates Proof Coverage & Next Move | 5-question Checkpoint Runner + `computeSkillLevels` + `computeProofCoverage` + `computeNextMove` | `/learn/skill/[skillId]`, `/today` | `tests/unit/engines.test.ts`, `tests/e2e/journeys.spec.ts` (J2) |
| **AC4:** Milestone cannot be marked done without a proof | Milestone Proof Drawer blocks completion unless proof attached/recorded | `/roadmap` | `tests/e2e/journeys.spec.ts` (J2 / AC4 check) |
| **AC5:** Repo Review inspects real public GitHub repo & rejects malformed URLs | Strict regex validation + GitHub REST API proxy (`/api/github/repo`) + rubric review | `/build/[projectId]` | `tests/e2e/journeys.spec.ts` (J3) |
| **AC6:** Resume uses only proofs; Claim Guard blocks unproven skills with 2 remedies | Resume Studio + Claim Guard (`claimGuard.ts`) with Move to Learning / Earn the proof | `/identity` | `tests/unit/engines.test.ts` (Claim Guard), `tests/e2e/journeys.spec.ts` (J3) |
| **AC7:** JD X-ray classifies Ready/Stretch/Not Yet and builds bridge plan | JD X-ray (`jdFit.ts` + `/api/ai/jd_xray`) + Add Bridge Plan to Roadmap | `/jobs` | `tests/unit/engines.test.ts` (JD Fit), `tests/e2e/journeys.spec.ts` (J5) |
| **AC8:** Tracker stages persist; Debrief produces action cards updating roadmap | 6-stage Tracker + 3-question Debrief + Add to Roadmap | `/jobs` | `tests/e2e/journeys.spec.ts` (J5) |
| **AC9:** Defend Your Proof asks project/fundamental/behavioural questions & logs `interview_practice` proof | 8-question one-at-a-time mock interview | `/jobs` (Interview tab) | `tests/unit/engines.test.ts` (L4 interview elevation) |
| **AC10:** Navigator dock on every page, `because[]` chips, action cards apply only on click | `NavigatorDock` + `NavigatorPanel` + `filterValidBecauseIds` | All `(app)` routes & `/agent` | `tests/unit/ai-contract.test.ts`, `tests/e2e/journeys.spec.ts` (J6) |
| **AC11:** Opportunities rank with visible factors; Add to roadmap; Log outcome creates proof | Ranked Radar (`opportunities.ts`) + Watchlist + Outcome logger | `/opportunities` | `tests/unit/engines.test.ts`, `tests/e2e/journeys.spec.ts` (J4) |
| **AC12:** Try with sample student populates `SAMPLE DATA` state; Clear leaves clean app | `loadSampleStudent()` + `SampleRibbon` + `deleteAllData()` | `/`, `/today`, all routes | `tests/unit/engines.test.ts`, `tests/e2e/journeys.spec.ts` (J7) |
| **AC13:** Export/import round-trip; delete-all wipes DB | Zod-validated JSON Export/Import + Delete All Data | `/settings` | `tests/unit/engines.test.ts` (ExportBundleSchema) |
| **AC14–AC17:** No-key fallback, valid datasets, 8 nav modules, 390/768/1280px responsive + axe | `/api/health`, `validate-data.ts`, `check-links.mjs`, Playwright 3 viewports + axe | All routes | `scripts/validate-data.ts`, `tests/e2e/journeys.spec.ts` |
