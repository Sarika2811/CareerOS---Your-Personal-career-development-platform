# CareerOS — Local Verification Report

**Date:** 2026-12-03  
**Status:** Competition-optimized, built cleanly (`21/21` routes), verified across all 5 workflows + Proof Ledger + 56 curated URLs; held prior to remote GitHub push / Vercel deployment per user instruction.

---

## 1. Verified Locally (Observed Output)

| Check | Command / Target | Observed Result |
|---|---|---|
| ESLint check | `npm run lint` (`eslint .`) | Passed (`0` errors, `0` warnings) |
| TypeScript strict check | `npm run typecheck` (`tsc --noEmit`) | Passed (`0` errors) |
| Unit & AI contract tests | `npm run test` (`tsx --test`) | Passed (`17/17` tests across `5` suites, including Certificate L2 & Work Experience L3 URL validation) |
| Dataset schema & DAG acyclicity | `npm run validate:data` | Passed: `32` skills, `10` blueprints, `31` resources, `25` opportunities |
| Curated link checker | `npm run check:links` | Passed: `56/56` dataset URLs verified cleanly (after fixing `opp-swoc` to `https://www.swoc.in/`) |
| Production Next.js build | `npm run build` | Passed (`21/21` routes compiled; shared JS `103 kB`) |
| Playwright E2E + Full WCAG 2.1 AA Axe | `npm run test:e2e` | Passed (`12/12` in `5.5m` across `1280×800`, `768×1024`, `390×844`): covers `J7+J2+J3+J4+J5+J6`, `J1` intake + live taste-test + dispute persistence, `Workflow C + Proof Ledger Certificates/Work -> Identity L2 unlock + Workflow E Agent live & simulated 503 fallback`, and full `color-contrast` axe sweep across `13` routes (`0` serious/critical violations) |
| Live Gemini AI tasks | `npm run test:live-ai` + independent probe + Playwright E2E | `16/17` passed in sequential batch (`taste_test_grade` hit one upstream Google `503 UNAVAILABLE` high-demand spike), then `POST /api/ai/taste_test_grade` passed (`HTTP 200`, `ok: true`, `gemini-3.5-flash-lite`) independently and in all `3` `J1` browser runs; `agent_chat` also verified live across all `3` `Workflow E` browser runs |
| Headless Chromium route timings | Navigation Timing API on `http://127.0.0.1:3000` | `/` TTFB `6ms` Load `329ms`; `/today` `3ms`/`84ms`; `/discover` `24ms`/`92ms`; `/roadmap` `4ms`/`56ms`; `/jobs` `16ms`/`66ms`; `/agent` `15ms`/`77ms` |
| API & SSRF endpoints | Live probes on `http://127.0.0.1:3000` | `/api/health` (`200`, `aiConfigured: true`), `GET /api/github/repo` (valid GitHub repo `200`; `evil.example.com` rejected `400`), `GET /api/jobs/search?search=backend&limit=3` (`200`, live Remotive items returned) |
| Production dependency audit | `npm audit --omit=dev` | `5` advisories (`1` moderate, `4` high) requiring semver-major upgrades (`next@16.5.0` via nested `postcss`, `zod@4.6.7`, `@playwright/test@1.65.2`) |
| Secret hygiene | `git status --short` | `.env.local` gitignored (`GEMINI_API_KEY` never logged or committed to client bundles) |

## 2. Not Yet Verified / Known Limitations

- **Lighthouse CLI Audit**: Lighthouse CLI was not run directly; Next.js bundle sizes (`103 kB` shared) and Chromium Navigation Timing metrics were measured instead.
- **External Optional Credentials**: `GITHUB_TOKEN` (`githubTokenPresent: false`), `ADZUNA_APP_ID`/`ADZUNA_APP_KEY` (`adzunaConfigured: false`), and `ENABLE_GROUNDED_SCAN=false` are unconfigured locally.
- **Local-First Architecture**: Student state is stored in browser IndexedDB (`careeros_db`) with `/settings` JSON Backup/Restore instead of multi-device cloud accounts; API rate limits and Remotive feed caching are process-in-memory.
- **CSP Inline Scripts**: `next.config.ts` retains `'unsafe-inline' 'unsafe-eval'` for Next.js static hydration scripts to preserve fast static prerendering (`21/21` routes).
- **Remote Deployment**: Intentionally held prior to your personal review at `http://localhost:3000`.
