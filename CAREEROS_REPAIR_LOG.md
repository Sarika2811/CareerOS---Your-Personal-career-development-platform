# CareerOS Repair & Optimization Log

**Started:** 2026-12-03  
**Completed:** 2026-12-03  
**Baseline Audit Score:** 76.9 / 100

## Prioritized Repair Checklist (All R1–R9 Complete)

| ID | Severity | Issue | Target File(s) | Status | Verified Result |
|---|---|---|---|---|---|
| R1 | High | Dispute notes on Taste Tests & Checkpoints only toasted; not saved to Dexie | `src/lib/db/repositories/careerosRepo.ts`, `src/app/(app)/discover/taste/[roleId]/page.tsx`, `src/app/(app)/learn/skill/[skillId]/page.tsx` | Done | `saveProofDisputeNote` persists to `proof.disputeNote` + logs event; verified on reload via Playwright `J1` across all 3 viewports |
| R2 | High | Axe `color-contrast` rule disabled in E2E; contrast unverified across routes | `tests/e2e/journeys.spec.ts`, `src/app/globals.css` | Done | Tokens darkened (`--vermilion: #b03019`, `--moss: #365f48`, `--ochre-text: #7d4d0a`, `--lake: #275f6d`); full `color-contrast` axe rule re-enabled and passing across 13 routes × 3 viewports |
| R3 | Medium | `buildContextPack` duplicated across 9 files; long AI calls lack Cancel | `src/lib/hooks/useContextPack.ts`, all 9 AI-calling module pages | Done | Shared `useContextPack` + `useCancellableAi` with `AbortController`, visible Cancel button, and unmount toast notification |
| R4 | Medium | Roadmap `roadmap_enrich` unused & Trail Map lacks SVG winding connector | `src/app/(app)/roadmap/page.tsx`, `src/lib/db/repositories/careerosRepo.ts` | Done | Added SVG winding trail connector (`M 10 0 Q 18 25, 10 50 Q 2 75, 10 100`) and `Clarify Wording` AI button persisted via `updateMilestonesWording` |
| R5 | Medium | Jobs Tracker lacks 6-column Kanban + List toggle; Adzuna env flag unused | `src/app/(app)/jobs/page.tsx`, `src/app/api/jobs/search/route.ts` | Done | Added 6-column `Kanban (6 Stages) \| List` toggle + stage selector; Adzuna integration wired when `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` are configured |
| R6 | Medium | `agent_chat` client didn't consume SSE stream; slash command precision | `src/components/layout/NavigatorDock.tsx`, `src/lib/ai/tasks.ts`, `src/lib/ai/pipeline.ts` | Done | Sends 10-turn history, consumes `Accept: text/event-stream` SSE + JSON fallback, executes `/why`, `/replan`, `/pivot`, `/review-week` deterministically from Ledger math, fixed `custom_blueprint` enum prompt constraint |
| R7 | Medium | Unused packages in `package.json` (`framer-motion`, `react-hook-form`, `@hookform/resolvers`, `vitest`) | `package.json`, `package-lock.json`, `vitest.config.ts` | Done | Removed 38 unused packages + `vitest.config.ts` |
| R8 | Low | `(marketing)` lacks `error.tsx`; Checkpoint lacks "New Questions"; `splitIntoSessions` lacks breakdown | `src/app/(marketing)/error.tsx`, `src/app/(app)/learn/skill/[skillId]/page.tsx`, `src/app/(app)/today/page.tsx` | Done | Error boundary, cache-bypass `"New Questions"` button, and concrete `Session 1..N` breakdown chips added |
| R9 | High | Security/Perf audit & full post-repair regression | `tests/`, `docs/VERIFICATION.md` | Done | `lint` (0/0), `typecheck` (0), `test` (16/16), `validate:data`, `build` (21/21), `test:e2e` (9/9), Chromium route perf, `npm audit`, and `17/17` AI tasks verified |
