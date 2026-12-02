# CareerOS — Implementation Assumptions & Conflict Resolutions

1. **Primary Authority (`BRIEF.md` vs Original 25-page PDF)**:
   - Where `BRIEF.md` and `CareerOS_Original_Specification.pdf` differ (e.g., `BRIEF.md` mandates 3 fully implemented career blueprints initially with extensible architecture, while the PDF lists 10), `BRIEF.md` is treated as primary.
   - To satisfy both cleanly, all 10 role blueprints are shipped in `data/blueprints/*.json` validated by Zod, with deep Taste Tests for Frontend Developer, Backend Developer, and Data Analyst (plus additional Taste Tests for Full-Stack Developer, ML Engineer, and Cybersecurity Analyst).

2. **Local Deployment Hold**:
   - Per user instruction ("build this application and Don't deploy it until I check it personally"), Phase 8/9 remote GitHub push and Vercel deployment are prepared (`README.md`, `.env.example`, `docs/DEPLOY_STEPS.md`, local git commits) but NOT pushed or deployed until the user reviews the local build.

3. **Gemini Model Configuration**:
   - Model identifiers are isolated in `src/lib/ai/config.ts` and read from `GEMINI_MODEL` (defaulting to a Flash-class model) and `GEMINI_FALLBACK_MODEL`. Never hardcoded elsewhere.

4. **Deterministic-First & No-Key Operation**:
   - All scoring, skill levels, Proof Coverage, roadmap scheduling, Next Move ranking, opportunity fit, JD readiness classification, and Claim Guard checks run 100% deterministically in TypeScript (`src/lib/engines/`).
   - When `GEMINI_API_KEY` is not set, deterministic features and manual logging paths work completely, while AI features display an honest `AI unavailable` banner with manual alternatives.

5. **WCAG AA Contrast Adjustment on Field Atlas Palette**:
   - Base tokens use the Field Atlas specification (`--paper: #F3EDE0`, `--paper-deep: #E8DFCB`, `--ink: #1D1B16`, `--ink-soft: #4A463C`, `--vermilion: #C23B22`, `--moss: #3E6B52`, `--lake: #2F6F7E`, `--stone: #8B8576`).
   - For ochre text on warm paper (`#F3EDE0`), `--ochre` (`#B7791F`) is used for borders/bars/badges with dark ink text, while `--ochre-text` uses `#85530C` to guarantee WCAG AA >= 4.5:1 text contrast.

6. **Data Privacy & Storage**:
   - All student records stay in browser IndexedDB via Dexie. No user account or cloud sync exists; this trade-off is disclosed in `/settings`, `/about`, and `README.md`, alongside full JSON Export/Import and Delete All Data.
