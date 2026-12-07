# CareerOS

An intelligent career development platform.

🚀 **Live Website:** https://careeros-bay.vercel.app/# CareerOS — Your career, with receipts

CareerOS is an AI-powered, local-first career operating system for undergraduate students. Instead of eight disconnected tools or fake skill sliders, all eight official modules read from and write to one shared **Proof Ledger**—so every learning reflection, checkpoint, project, opportunity outcome, and mock interview compounds into measurable Proof Coverage and explainable Next Moves.

## The Proof Ledger Idea (In Plain Language)

Saying "I know Python" on a form proves nothing. In CareerOS:
- **L0 Claimed**: You marked a skill during intake. Counts **0%** toward readiness.
- **L1 Learned**: You logged a 20+ word explanation of what you studied.
- **L2 Practised**: You passed a 5-question checkpoint (70%+).
- **L3 Applied**: You shipped a project, competition, or contribution with a real link or AI repo review.
- **L4 Demonstrated**: You recorded 2 independent L3 proofs OR 1 L3 proof + a 75%+ mock interview defense.

**Principle:** Deterministic TypeScript code calculates all numbers and rankings; Gemini AI only explains, grades against rubrics, and drafts from your actual evidence.

## Eight-Module Map

| # | Official Module | Core Question | Route |
|---|---|---|---|
| 1 | **Discover** | Where should I start? | `/start`, `/discover`, `/discover/report` |
| 2 | **Roadmap** | What's next? | `/roadmap` |
| 3 | **Learn & Upskill** | What should I learn? | `/learn`, `/learn/skill/[skillId]` |
| 4 | **Build & Showcase** | What can I create? | `/build`, `/build/[projectId]` |
| 5 | **Opportunities** | Where can I participate? | `/opportunities` |
| 6 | **Professional Identity** | How do I present myself? | `/identity` |
| 7 | **Internships & Jobs** | How do I get selected? | `/jobs` |
| 8 | **AI Career Agent** | Make everything connected | `/agent` + Navigator Dock |
| — | **Today & Ledger** | Daily command & receipts | `/today`, `/ledger`, `/settings`, `/about` |

## Architecture

```mermaid
flowchart LR
  U["Student Browser (IndexedDB / Dexie)"] --> L["Proof Ledger + Event Log"]
  L --> E["Deterministic Engines (lib/engines/*)"]
  L --> C["Compact Context Pack (< 6 KB)"]
  E --> UI["8 Connected Modules + Today"]
  C --> API["Stateless Route Handler (/api/ai/[task])"]
  API --> G["Google Gemini (@google/genai)"]
  UI --> GH["/api/github/repo (Public REST API)"]
  UI --> JB["/api/jobs/search (Remotive Proxy)"]
```

## Technology Stack & Gemini Models

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS (Field Atlas design system), Lucide React, React Markdown
- **Local Storage:** IndexedDB via Dexie + `dexie-react-hooks`
- **Validation & AI:** Zod, `@google/genai` (server-side only; configured in `src/lib/ai/config.ts` with `GEMINI_MODEL=gemini-3.5-flash-lite` and `GEMINI_FALLBACK_MODEL=gemini-3.8-flash`)
- **Testing:** Node built-in test runner via `tsx --test` (unit + AI contracts), Playwright + `@axe-core/playwright` (E2E & accessibility)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Get a free Gemini API key from Google AI Studio: [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) and paste it into `.env.local` as `GEMINI_API_KEY=...`. *(Optional: CareerOS still loads and all deterministic engines work without a key.)*
4. Run locally:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Optional (needed for live AI) | Google AI Studio key used only on server routes |
| `GEMINI_MODEL` | Optional (default `gemini-3.5-flash-lite`) | Primary Flash-class Gemini model |
| `GEMINI_FALLBACK_MODEL` | Optional (default `gemini-3.8-flash`) | Fallback model on 429/503 retries |
| `GITHUB_TOKEN` | Optional | Increases GitHub public REST API rate limit in Repo Review |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` | Optional (P2) | Optional Adzuna merge; hidden when unset |
| `ENABLE_GROUNDED_SCAN` | Optional (`false` by default) | P2 grounded search toggle (off on free tier) |

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Production Next.js build
- `npm run start` — Start production build locally
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm run lint` — ESLint check
- `npm run test` — Unit & AI contract tests
- `npm run validate:data` — Verify all 10 blueprints, skills, resources, and opportunities schemas & DAG acyclicity
- `npm run check:links` — Verify dataset URLs in `data/*.json`
- `npm run test:e2e` — Run Playwright E2E + axe accessibility suite
- `npm run test:live-ai` — Run live smoke calls against `/api/ai/*`

## Privacy Model & Data Sources

- **Local-first storage:** All student profiles, proofs, roadmaps, and applications live in the student's browser IndexedDB. No login or server database is used.
- **Trade-off:** Data does not automatically sync across devices; use **Privacy Center (`/settings`)** to Export/Import validated JSON backups or Delete All Data.
- **Data sources:** Role blueprints (`data/blueprints/*.json`), resources (`data/resources.json`), and recurring opportunities (`data/opportunities.json`) are curated locally. Remote job listings use Remotive's public API with 15-minute caching and attribution links.

## What Is Real vs Sample

- **Real:** All deterministic calculations (`computeSkillLevels`, `computeProofCoverage`, `generateRoadmap`, `computeNextMove`, `computeOpportunityFit`, `computeJdFit`, `evaluateClaimGuard`), IndexedDB persistence, GitHub public repository inspection (`/api/github/repo`), Remotive remote job search (`/api/jobs/search`), and Gemini AI tasks (`/api/ai/[task]`).
- **Sample:** Clicking **Try with a sample student** loads a clearly badged fictional student (`Aarav (SAMPLE)`) with `isSample: true` records and a persistent `SAMPLE DATA` ribbon with a one-click reset (`Clear and start fresh`). Sample records are excluded from real resume/JSON exports unless explicitly chosen.
