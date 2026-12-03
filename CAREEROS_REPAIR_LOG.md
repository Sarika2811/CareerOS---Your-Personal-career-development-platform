# CareerOS Repair & Optimization Log

**Started:** 2026-12-03  
**Completed:** 2026-12-03  
**Baseline Audit Score:** 76.9 / 100

## Prioritized Repair Checklist (R1–R11 Complete)

| ID | Severity | Issue | Target File(s) | Status | Verified Result |
|---|---|---|---|---|---|
| R1 | High | Dispute notes on Taste Tests & Checkpoints only toasted; not saved to Dexie | `careerosRepo.ts`, `taste/[roleId]/page.tsx`, `learn/skill/[skillId]/page.tsx` | Done | Persisted via `saveProofDisputeNote`; verified on reload in Playwright `J1` |
| R2 | High | Axe `color-contrast` rule disabled in E2E; contrast unverified across routes | `tests/e2e/journeys.spec.ts`, `src/app/globals.css` | Done | Contrast tokens darkened; full `color-contrast` axe sweep passes (`0` violations across 13 routes × 3 viewports) |
| R3 | Medium | `buildContextPack` duplicated across 9 files; long AI calls lack Cancel | `src/lib/hooks/useContextPack.ts`, all 9 AI module pages | Done | Shared `useContextPack` + `useCancellableAi` with Cancel & unmount toast |
| R4 | Medium | Roadmap `roadmap_enrich` unused & Trail Map lacks SVG winding connector | `src/app/(app)/roadmap/page.tsx`, `careerosRepo.ts` | Done | SVG winding trail path + `Clarify Wording` AI action persisted via `updateMilestonesWording` |
| R5 | Medium | Jobs Tracker lacks 6-column Kanban + List toggle; Adzuna env flag unused | `src/app/(app)/jobs/page.tsx`, `api/jobs/search/route.ts` | Done | 6-col `Kanban (6 Stages) \| List` toggle + optional Adzuna integration when env keys set |
| R6 | Medium | `agent_chat` client SSE, slash determinism & `custom_blueprint` enum prompt | `NavigatorDock.tsx`, `src/lib/ai/tasks.ts`, `src/lib/ai/pipeline.ts` | Done | 10-turn history, SSE + JSON fallback, deterministic slash commands, `custom_blueprint` enum fixed |
| R7 | Medium | Unused packages (`framer-motion`, `react-hook-form`, `@hookform/resolvers`, `vitest`) | `package.json`, `package-lock.json`, `vitest.config.ts` | Done | Removed 38 unused packages + `vitest.config.ts` |
| R8 | Low | `(marketing)` lacks `error.tsx`; Checkpoint lacks regeneration; Today lacks session chips | `(marketing)/error.tsx`, `learn/skill/[skillId]/page.tsx`, `today/page.tsx` | Done | Error boundary, `"New Questions"` bypass button, `Session 1..N` chips implemented |
| R9 | High | Proof Ledger missing Certificate (`certificate`) / URL verification rules & external logging form | `src/lib/engines/skillLevels.ts`, `src/app/(app)/ledger/page.tsx`, `about/page.tsx`, `tests/unit/engines.test.ts` | Done | Enforced `https?://` link check for Certificates (L2) and Work/Projects/Contribs/Comps (L3); added Integrity Summary + `"Log External Evidence"` form |
| R10 | High | Dead URL in `opportunities.json` (`opp-swoc`) + missing Workflow C/E browser coverage | `data/opportunities.json`, `tests/e2e/journeys.spec.ts` | Done | Updated `opp-swoc` to `https://www.swoc.in/` (`56/56` links verified); expanded Playwright suite (`12/12` passing) |
| R11 | High | Security/Perf verification & documentation | `tests/`, `docs/VERIFICATION.md` | Done | `17/17` unit tests, `12/12` E2E/axe tests, `56/56` link checks, Chromium timings, `npm audit`, and `next build` verified |
