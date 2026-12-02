# CareerOS — Implementation Plan

## 1. Architecture Overview

CareerOS is a local-first, evidence-driven career operating system built on **Next.js (App Router)**, **TypeScript (strict)**, **Tailwind CSS**, **Dexie (IndexedDB)**, and stateless **Next.js Route Handlers** for Gemini AI, GitHub Repo inspection, and Remotive Jobs proxy.

### Three-Layer Architecture

1. **Evidence Layer (`lib/db/`)**:
   - Local-first IndexedDB database via Dexie (`careeros_db`), encapsulated behind `lib/db/repositories/*`.
   - Core entity: **Proof** (`lesson`, `checkpoint`, `project`, `contribution`, `competition`, `certificate`, `interview_practice`, `application_outcome`, `taste_test`, `work`).
   - Every meaningful action appends an **Event** (`{ ts, module, kind, payload }`) to the shared event log.
2. **Decision Layer (`lib/engines/` — Pure Deterministic TypeScript, Unit-Tested)**:
   - `computeSkillLevels(proofs)` — derives L0..L4 purely from evidence.
   - `computeProofCoverage(skillLevels, blueprint)` — weighted coverage score against a role blueprint.
   - `computeDirectionRecommendations(...)` & `computePivotCost(...)` — weighted multi-signal role matching & skill transfer analysis.
   - `generateRoadmap(...)` & `diffRoadmap(...)` — topological sort by prerequisites, 0.8x weekly capacity legs ending in proof gates, Reality Check, and replan diffing.
   - `computeNextMove(...)` — explainable priority scoring (`impact * urgency / max(effort, 1)`) across milestones, skill gaps, opportunities, applications, and weekly reviews.
   - `computeOpportunityFit(...)` — deterministic 40/25/20/15 fit scoring.
   - `computeJdFit(...)` — Ready / Stretch / Not Yet classification + minimal bridge plan.
   - `evaluateClaimGuard(...)` — enforces proof-backed claims in resumes/profiles.
3. **Intelligence Layer (`lib/ai/` & `app/api/ai/[task]/route.ts`)**:
   - Compact **Context Pack** (`lib/context/buildContextPack.ts`, < 6 KB) assembled client-side from IndexedDB state.
   - Server-side stateless Gemini route handler using `@google/genai`, strict Zod input/output schemas, prompt-injection delimiters, automatic JSON repair retry, rate limiting (20 req/min per IP), and graceful `AI_UNAVAILABLE` fallback when no key is configured.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    SHARED PROOF LEDGER & EVENT LOG (Dexie)              │
│  profile · goals · claims · proofs · legs · milestones · projects       │
│  opportunities · applications · interviews · chats · reviews · events   │
└───────┬───────────────────────────┬───────────────────────────┬─────────┘
        │                           │                           │
        ▼                           ▼                           ▼
┌───────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐
│ Deterministic     │    │ 8 Connected Modules │    │ Stateless API       │
│ Engines           │◄──►│ + Today + Ledger    │◄──►│ /api/ai/[task]      │
│ (lib/engines/*)   │    │ + Navigator Dock    │    │ /api/jobs/search    │
│ Pure, unit-tested │    │ (Field Atlas UI)    │    │ /api/github/repo    │
└───────────────────┘    └─────────────────────┘    └─────────────────────┘
```

## 2. Folder Structure

```text
careeros/
├── .env.example
├── .gitignore
├── LICENSE (MIT)
├── next.config.ts
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── data/
│   ├── skills.json
│   ├── resources.json
│   ├── opportunities.json
│   └── blueprints/
│       ├── frontend-developer.json
│       ├── backend-developer.json
│       ├── data-analyst.json
│       ├── full-stack-developer.json
│       ├── ml-engineer.json
│       ├── cloud-devops-engineer.json
│       ├── cybersecurity-analyst.json
│       ├── mobile-app-developer.json
│       ├── ui-ux-designer.json
│       └── qa-test-engineer.json
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── not-found.tsx
│   │   ├── (marketing)/
│   │   │   ├── page.tsx                 # Landing page (/)
│   │   │   └── about/page.tsx           # Scoring, limitations, sources (/about)
│   │   ├── (app)/
│   │   │   ├── layout.tsx               # Field Atlas shell + Nav + Navigator Dock
│   │   │   ├── error.tsx
│   │   │   ├── start/page.tsx           # 4-step intake wizard
│   │   │   ├── today/page.tsx           # Command center (/today)
│   │   │   ├── discover/page.tsx        # Module 1: Discover
│   │   │   ├── discover/taste/[roleId]/page.tsx
│   │   │   ├── discover/report/page.tsx
│   │   │   ├── roadmap/page.tsx         # Module 2: Roadmap (Trail Map + List)
│   │   │   ├── learn/page.tsx           # Module 3: Learn & Upskill (Gap Map)
│   │   │   ├── learn/skill/[skillId]/page.tsx
│   │   │   ├── build/page.tsx           # Module 4: Build & Showcase
│   │   │   ├── build/[projectId]/page.tsx
│   │   │   ├── opportunities/page.tsx   # Module 5: Opportunities
│   │   │   ├── identity/page.tsx        # Module 6: Professional Identity
│   │   │   ├── jobs/page.tsx            # Module 7: Internships & Jobs
│   │   │   ├── agent/page.tsx           # Module 8: AI Career Agent (Full page)
│   │   │   ├── ledger/page.tsx          # Proof Ledger timeline & skill table
│   │   │   └── settings/page.tsx        # Privacy Center (Export/Import/Delete)
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── ai/[task]/route.ts
│   │       ├── jobs/search/route.ts
│   │       └── github/repo/route.ts
│   ├── components/
│   │   ├── ui/                          # Field Atlas primitives (Button, Stamp, Panel, Toast, etc.)
│   │   ├── layout/                      # AppShell, TopBar, LeftRail, MobileTabBar, SampleRibbon, NavigatorDock
│   │   └── modules/                     # Module-specific client components
│   └── lib/
│       ├── types/                       # Shared domain types & Zod schemas
│       ├── data/                        # Typed loaders for data/*.json
│       ├── db/                          # Dexie schema, migrations, repositories, sample seeder
│       ├── engines/                     # Pure deterministic engines
│       ├── context/                     # buildContextPack()
│       ├── ai/                          # config.ts, tasks.ts, client.ts, schemas.ts, rateLimit.ts
│       └── hooks/                       # useHydrated, useAppState, useOnlineStatus
├── scripts/
│   ├── validate-data.ts
│   ├── check-links.mjs
│   └── test-live-ai.mjs
├── tests/
│   ├── unit/                            # Vitest unit & AI contract tests
│   └── e2e/                             # Playwright E2E + axe accessibility tests
└── docs/
    ├── PLAN.md
    ├── ASSUMPTIONS.md
    ├── EXPLAINER.md
    ├── TRACEABILITY.md
    ├── DEPLOY_STEPS.md
    └── VERIFICATION.md
```

## 3. Database Schema (Dexie `careeros_db`)

- `profile`: `id` (`"primary"`), education, interestsVector, scenarioAnswers, constraints, createdAt
- `goals`: `id`, roleId, isPrimary, targetDate, status, createdAt
- `claims`: `skillId` (PK), source, createdAt
- `proofs`: `id`, type, title, description, `*skillIds` (multi-entry), evidenceLinks, artifactText, verification, aiReview, sourceModule, createdAt, isSample
- `roadmapLegs`: `id`, roleId, order, title, startDate, endDate, status
- `milestones`: `id`, legId, title, description, `*skillIds`, requiredProofType, acceptanceCriteria, estHours, dueDate, status, proofId
- `projects`: `id`, title, scope, status, repoUrl, liveUrl, briefJson, checklist, journal, reviewIds, skillIds, createdAt, isSample
- `opportunities`: `id`, source, title, url, status (`radar` | `watchlist` | `completed`), deadline, fitCache, skillIds, metadata, isSample
- `applications`: `id`, company, roleTitle, stage, updatedAt, jdText, xrayJson, stageHistory, debriefJson, followUpDate, isSample
- `interviewSessions`: `id`, roleId, questions, answers, overallScore, createdAt, isSample
- `chatThreads`: `id`, title, messages, createdAt
- `weeklyReviews`: `id`, weekOf, summary, blockers, hoursLogged, createdAt
- `events`: `++id`, ts, module, kind, payload (capped at 2,000 rows)
- `checkpointCache`: `key` (`"${skillId}:${level}"`), questions, createdAt
- `settings`: `id` (`"primary"`), aiConsentAccepted, sampleModeActive, schemaVersion

## 4. Pinned Dependencies Plan

- Core: `next`, `react`, `react-dom`, `typescript`
- Styling & Motion: `tailwindcss`, `postcss`, `autoprefixer`, `lucide-react`, `framer-motion`
- Data & Validation: `dexie`, `dexie-react-hooks`, `zod`, `react-hook-form`, `@hookform/resolvers`, `react-markdown`
- AI: `@google/genai`
- Testing: `vitest`, `@playwright/test`, `@axe-core/playwright`, `tsx`

## 5. Development Sequence (Ordered by Priority)

- **P0 Core**: Design tokens & Field Atlas shell, Dexie schema + repositories + sample data, all 8 pure deterministic engines + unit tests, 10 role blueprints + taxonomy + resources + opportunities datasets, API routes (`/api/health`, `/api/ai/[task]`, `/api/jobs/search`, `/api/github/repo`), Landing + Intake + Discover (with Taste Tests & Report) + Today + Roadmap (Trail Map, List, Reality Check, Replan) + Learn & Upskill (Gap Map, Skill Dock, Checkpoint, Log Learning) + Build & Showcase (Project Forge, Workspace, Repo Review) + Opportunities (Radar, Watchlist, Add, Outcome) + Professional Identity (Resume Studio, Claim Guard, LinkedIn Kit) + Internships & Jobs (Find, JD X-ray, Tracker, Debrief, Defend Your Proof) + AI Career Agent (Navigator Dock + `/agent` + Action Cards) + Ledger + Settings (Export/Import/Delete) + About.
- **P1 Extras**: Pivot Cost comparison view in Discover, Case Study Builder & Portfolio HTML export in Build/Identity, Weekly Review modal/flow in Today/Agent.
- **P2 (Deferred unless needed)**: Grounded search scan (hidden behind `ENABLE_GROUNDED_SCAN=false`), Adzuna optional merge (hidden unless keys set).

## 6. Key Risks & Mitigations

- **Gemini API key absent or rate-limited**: Every AI-powered action has deterministic local fallback or clear `AI_UNAVAILABLE` UI with manual entry path; forms preserve input.
- **Large scope across 8 modules**: Build clean shared Field Atlas primitives and data hooks first so each module stays modular, concise, and bug-free.
- **Hydration mismatch with IndexedDB**: Guard all client state reads with `useHydrated()` and render Field Atlas skeletons until hydrated.
- **Verification before deploy**: Run lint, typecheck, Vitest unit/contract tests, Next.js production build, and Playwright local browser verification before handing off to the user for inspection.
