# CareerOS — Local Verification Report

**Date:** 2026-12-02  
**Status:** Built and verified locally; held prior to remote GitHub push / Vercel deployment per user instruction ("Don't deploy it until I check it personally").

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
| Secret & placeholder scan | `Select-String` on `src/` | 0 matches for `TODO`, `lorem`, `coming soon`, or exposed API keys |

## 2. Not Yet Verified / Held Until User Inspection

- **Live Gemini API calls (`GEMINI_API_KEY`)**: No `.env.local` key was supplied during local build; live calls to Gemini (`npm run test:live-ai`) will be verified once you add `GEMINI_API_KEY` to `.env.local` or Vercel Environment Variables. All deterministic fallbacks and `AI unavailable` / `Deterministic Mode` states were verified in local testing.
- **External Dataset Link Re-check after Final Edit**: 54 of 55 URLs in `data/resources.json` and `data/opportunities.json` were checked prior to the final URL replacement on `res-sheets-support` (`https://support.google.com/docs/`); 2 external sites (`picoctf.org` and `fossunited.org`) timed out/refused scripted fetch from the test environment.
- **Remote GitHub Push & Vercel Production Deployment**: Intentionally held so you can inspect the app locally at `http://localhost:3000` first. See `docs/DEPLOY_STEPS.md` when ready.

## 3. Known Limitations

- **Local-first storage:** Student data lives in browser IndexedDB (`careeros_db`) and does not sync across devices; use `/settings` JSON Export/Import to transfer backups.
- **Jobs Feed:** Live feed uses Remotive's public API (remote-focused), supplemented with deep search links for Internshala, LinkedIn, Naukri, and Wellfound.
- **Curated Dates:** Opportunity windows in `data/opportunities.json` are typical recurring windows; confirm exact dates on official program pages.
- **No LinkedIn OAuth / Paid Grounding:** LinkedIn Kit provides manual copy-ready sections; P2 Google Search grounding is disabled (`ENABLE_GROUNDED_SCAN=false`).
