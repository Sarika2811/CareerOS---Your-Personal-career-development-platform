# CareerOS Plain-English Explainer & Viva Prep

## What CareerOS Does (Plain English)

CareerOS is one connected notebook for a college student's career. Most career apps fail because a quiz lives on one site, a roadmap lives in a PDF, projects sit on GitHub, and a resume is edited manually in Word—nothing talks to anything else.

In CareerOS, every single action records a **Proof** in your **Proof Ledger** (stored locally in your browser's IndexedDB). Code then reads those proofs to calculate your skill levels (L0 to L4), your **Proof Coverage** for your target job, and your **One Next Move**.

---

## What Each Module Does

1. **Discover (`/start`, `/discover`, `/discover/report`)**: Runs a 4-step intake and short hands-on "Taste Tests" (like spotting a bug in 15 lines of code or reading a funnel table), then scores your top 3 matching careers with honest reasons why a role might *not* fit, plus a Pivot Cost calculator.
2. **Roadmap (`/roadmap`)**: Builds a realistic week-by-week trail using 80% of your free weekly hours, orders prerequisites first, puts a Proof Gate at the end of every 4-week leg, warns you with a **Reality Check** if your deadline is impossible, and blocks marking a milestone done without proof.
3. **Learn & Upskill (`/learn`, `/learn/skill/[skillId]`)**: Shows an elevation-profile gap map, curated free resources (plus honest YouTube/Google search links), a 20+ word learning log (L1), and a 5-question checkpoint (L2).
4. **Build & Showcase (`/build`, `/build/[projectId]`)**: Proposes MVP/Standard/Stretch project briefs for your missing skills, provides a checklist + journal workspace, inspects real public GitHub repos via the GitHub REST API (L3), and exports Markdown case studies.
5. **Opportunities (`/opportunities`)**: Ranks 25 curated hackathons, open-source programs, and competitions using a 40/25/20/15 deterministic formula, lets you add your own, converts them into roadmap milestones, and logs participation outcomes as proofs.
6. **Professional Identity (`/identity`)**: Drafts ATS-safe single-column resumes and LinkedIn text strictly from selected proofs. **Claim Guard** refuses to list unproven (L0) skills as mastered and offers "Move to Learning" or "Earn the proof".
7. **Internships & Jobs (`/jobs`)**: Includes **JD X-ray** (paste any job description to get `Ready` / `Stretch` / `Not Yet` + a minimal bridge plan), a 6-stage Application Tracker with post-rejection **Debriefs**, a Remotive live remote feed + Indian job board deep links, and **Defend Your Proof** (8-question mock interview grounded in your own projects).
8. **AI Career Agent (`/agent` + Navigator Dock)**: Present on every screen. Reads a compact `< 6 KB` **Context Pack** built from your ledger, answers with `because[]` proof/skill chips, and proposes **Action Cards** that only modify your data after you press **Apply**.

---

## How Data Flows Between Modules

1. You complete Intake in **Discover** -> saves `profile` and L0 `claims` in Dexie.
2. You pick a goal -> **Scheduler** generates `roadmapLegs` and `milestones` in Dexie.
3. You pass a Checkpoint in **Learn** -> creates a `checkpoint` **Proof** (`L2`) -> `computeSkillLevels()` updates your skill level -> `computeProofCoverage()` raises your goal percentage -> `computeNextMove()` recalculates **Today** -> **Resume Studio** unlocks that skill under Verified Skills.
4. You paste a JD in **Jobs** -> **JD X-ray** checks your proofs -> missing skills can be added directly into **Roadmap**.
5. Every module writes `{ ts, module, kind, payload }` to the **events** table so the **AI Career Agent** sees your full timeline.

---

## 12 Likely Hackathon Viva Questions & Short Answers

1. **Why is this an "Operating System" and not just 8 separate pages?**  
   Because all 8 modules read from and write to the same IndexedDB Proof Ledger and event log; passing a checkpoint in Learn immediately updates Coverage in Today, milestones in Roadmap, verified skills in Identity, and fit in Jobs.

2. **Why not let Gemini AI calculate skill levels and readiness scores?**  
   AI models are non-deterministic and can hallucinate numbers. In CareerOS, deterministic TypeScript functions (`lib/engines/*`) compute all scores and rankings so results are consistent, unit-tested, and explainable ("AI explains; code decides numbers").

3. **How do you stop students from lying on their resume?**  
   Through **Claim Guard** and **L0–L4 Evidence Levels**. Marking a skill at intake keeps it at L0 Claimed (0% coverage). Claim Guard blocks unproven skills from the verified skills section and lets the student move them to "Currently learning" or add a roadmap milestone to earn proof.

4. **Why store data in IndexedDB (Dexie) instead of a cloud database?**  
   A student's career journal and rejections are private; local-first storage eliminates sign-up friction, works offline for all deterministic features, and avoids exposing student data on a hackathon backend. We disclose the no-sync trade-off and provide Zod-validated JSON Export/Import.

5. **What happens if the Gemini API key is missing or hits a rate limit?**  
   Every route validates keys safely (`AI_UNAVAILABLE` typed error) and every core screen has a working deterministic/manual fallback (manual lesson logs, deterministic JD extraction, local checkpoint fallback, manual tracker), so the app never crashes or shows blank screens.

6. **How do you prevent prompt injection from pasted Job Descriptions or GitHub READMEs?**  
   All untrusted user or external text is wrapped inside `<<<UNTRUSTED_INPUT>>>` delimiters, system prompts instruct Gemini to treat it strictly as data, responses are forced through strict Zod schemas with a repair retry, and any invented URLs not in our curated datasets or user input are stripped.

7. **How do you verify a student's GitHub repository without letting users abuse your server (SSRF)?**  
   `/api/github/repo` validates the URL with a strict regex (`^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?$`), extracts `owner` and `repo`, and rebuilds `https://api.github.com/repos/...` server-side. Arbitrary URLs are rejected with HTTP 400.

8. **What is a Taste Test and how is it different from a personality quiz?**  
   Instead of asking "do you like teamwork?", a Taste Test gives an 8-minute realistic mini-task (like spotting SQL injection in a wallet handler or reading a broken funnel table) graded against an explicit rubric, saved as an exploration signal rather than a skill level.

9. **What is the Reality Check in Roadmap?**  
   If total required hours exceed `weeksAvailable * hoursPerWeek * 0.8`, the scheduler flags the plan as infeasible and offers three one-click fixes: extend target date, reduce scope to core skills, or increase weekly hours.

10. **How does the AI Career Agent avoid modifying data unexpectedly?**  
    When the Navigator proposes adding a milestone, drafting a proof, or replanning, it renders a reviewable **Action Card**. Nothing writes to IndexedDB until the student clicks **Apply**.

11. **What does Proof Coverage actually mean? Does 80% mean 80% chance of getting hired?**  
    No—the UI explicitly states that Proof Coverage measures recorded evidence against a role blueprint, not hiring probability.

12. **How do you make sure sample data isn't mistaken for real student achievements?**  
    Clicking "Try with a sample student" flags every seeded record with `isSample: true`, displays a persistent `SAMPLE DATA` ribbon with a one-click reset, and excludes sample proofs from real exports and resumes unless explicitly toggled on.
