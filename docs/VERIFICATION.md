# CareerOS — Local Verification Report

**Date:** 2026-12-03  
**Status:** Built, configured with live Gemini AI locally (`gemini-3.5-flash-lite` primary / `gemini-3.8-flash` fallback), and verified end-to-end; held prior to remote GitHub push / Vercel deployment per user instruction.

---

## 1. Verified Locally (With Observed Evidence)

| Check | Command | Observed Result |
|---|---|---|
| Dataset schema & DAG acyclicity | `npm run validate:data` | Passed: 32 skills, 10 blueprints, 31 resources, 25 opportunities |
| TypeScript strict check | `npm run typecheck` | Passed (`tsc --noEmit`, 0 errors) |
| ESLint check | `npm run lint` | Passed (`eslint .`, 0 errors, 0 warnings) |
| Unit & AI contract tests | `npm run test` | Passed (`16/16` tests across 5 suites via `tsx --test`) |
| Production Next.js build | `npm run build` | Passed (`21/21` static & dynamic routes compiled cleanly) |
| Playwright E2E + Axe Accessibility | `npm run test:e2e` | Passed (`9/9` tests across `1280×800`, `768×1024`, `390×844` — 0 console errors, 0 HTTP 5xx, 0 critical/serious axe violations) |
| Live Gemini AI tasks (`test:live-ai`) | `npm run test:live-ai` + `taste_test_grade` probe | `16/17` passed in batch (`taste_test_grade` hit transient 503 during batch, then passed independently via `POST /api/ai/taste_test_grade` on `gemini-3.5-flash-lite` — all 17 tasks verified working) |
| Health, GitHub SSRF & Remotive proxy | Live probes on `http://127.0.0.1:3000` | `/api/health` (`aiConfigured: true`), `/api/github/repo` (valid repo 200, non-GitHub rejected 400), `/api/jobs/search` (Remotive 200) |
| Secret hygiene | `git status --short` + `Select-String` | `.env.local` gitignored; 0 exposed keys or forbidden placeholders in `src/` |

## 2. Not Yet Verified / Held Until User Sign-Off

- **Remote GitHub Push & Vercel Production Deployment**: Intentionally held so you can inspect the live app locally at `http://localhost:3000` first. See `docs/DEPLOY_STEPS.md` when ready.

## 3. Known Limitations

- **Local-first storage:** Student data lives in browser IndexedDB (`careeros_db`) and does not sync across devices; use `/settings` JSON Export/Import to transfer backups.
- **Jobs Feed:** Live feed uses Remotive's public API (remote-focused), supplemented with deep search links for Internshala, LinkedIn, Naukri, and Wellfound.
- **Curated Dates:** Opportunity windows in `data/opportunities.json` are typical recurring windows; confirm exact dates on official program pages.
- **No LinkedIn OAuth / Paid Grounding:** LinkedIn Kit provides manual copy-ready sections; P2 Google Search grounding is disabled (`ENABLE_GROUNDED_SCAN=false`).
