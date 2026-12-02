import { CURATED_OPPORTUNITIES, getBlueprint } from "@/lib/data/catalog";
import { computeSkillLevels } from "@/lib/engines/skillLevels";
import { generateRoadmap } from "@/lib/engines/scheduler";
import type {
  AppEvent,
  ApplicationRecord,
  AppSettings,
  CareerGoal,
  OpportunityRecord,
  ProjectRecord,
  Proof,
  SkillClaim,
  StudentProfile,
  WeeklyReview,
} from "@/lib/types/domain";

export function buildSampleStudentSeed(now = new Date()) {
  const isoDaysAgo = (days: number) =>
    new Date(now.getTime() - days * 86400000).toISOString();
  const targetDate = new Date(now.getTime() + 95 * 86400000).toISOString().slice(0, 10);

  const profile: StudentProfile = {
    id: "primary",
    name: "Aarav (SAMPLE)",
    degree: "BTech Computer Science",
    year: "Year 2",
    institution: "State Engineering College (SAMPLE)",
    subjectsEnjoyed: ["Programming in C/Python", "Web Technologies", "DBMS"],
    interestsVector: { backend: 0.9, fullstack: 0.78, frontend: 0.65, data: 0.5 },
    scenarioAnswers: {
      s1: "b",
      s2: "b",
      s3: "b",
      s4: "b",
      s5: "b",
      s6: "b",
      s7: "b",
      s8: "b",
    },
    constraints: {
      hoursPerWeek: 10,
      budget: "free",
      location: "Pune / Remote",
      openToRelocation: true,
      targetDate,
    },
    createdAt: isoDaysAgo(14),
    isSample: true,
  };

  const goals: CareerGoal[] = [
    {
      id: "goal-sample-primary",
      roleId: "backend-developer",
      isPrimary: true,
      targetDate,
      status: "active",
      createdAt: isoDaysAgo(14),
      isSample: true,
    },
    {
      id: "goal-sample-backup",
      roleId: "full-stack-developer",
      isPrimary: false,
      targetDate,
      status: "backup",
      createdAt: isoDaysAgo(14),
      isSample: true,
    },
  ];

  // Include both verified and unproven (L0) claimed skills so Claim Guard can be demonstrated immediately!
  const claims: SkillClaim[] = [
    { skillId: "python", source: "intake", createdAt: isoDaysAgo(14), isSample: true },
    { skillId: "javascript", source: "intake", createdAt: isoDaysAgo(14), isSample: true },
    { skillId: "sql", source: "intake", createdAt: isoDaysAgo(14), isSample: true },
    { skillId: "docker", source: "intake", createdAt: isoDaysAgo(14), isSample: true }, // Unproven L0 for Claim Guard demo!
    { skillId: "system-design", source: "intake", createdAt: isoDaysAgo(14), isSample: true }, // Unproven L0 for Claim Guard demo!
  ];

  const proofs: Proof[] = [
    {
      id: "proof-sample-taste",
      type: "taste_test",
      title: "Backend Developer Taste Test: Wallet Transfer Flaws (SAMPLE)",
      description: "Spotted SQL injection string interpolation and missing transaction atomicity.",
      skillIds: ["http-apis", "sql"],
      evidenceLinks: [],
      artifactText: "backend-developer: Identified SQLi in query string and race condition without BEGIN/COMMIT transaction.",
      verification: "ai_checked",
      score: 80,
      sourceModule: "discover",
      createdAt: isoDaysAgo(13),
      isSample: true,
    },
    {
      id: "proof-sample-lesson-py",
      type: "lesson",
      title: "Python Functions, Context Managers & Virtualenvs (SAMPLE)",
      description: "Notes on isolating dependencies with venv and handling file descriptors safely.",
      skillIds: ["python"],
      evidenceLinks: [],
      artifactText:
        "I practiced creating isolated virtual environments using python -m venv and learned why with open() context managers guarantee file handles close even when exceptions happen inside helper functions.",
      verification: "self",
      sourceModule: "learn",
      createdAt: isoDaysAgo(11),
      isSample: true,
    },
    {
      id: "proof-sample-chk-sql",
      type: "checkpoint",
      title: "SQL Joins & Aggregations Checkpoint (SAMPLE)",
      description: "Passed 5-question SQL checkpoint on INNER/LEFT JOIN and GROUP BY.",
      skillIds: ["sql"],
      evidenceLinks: [],
      artifactText: "Scored 4/5 (80%) explaining why LEFT JOIN preserves unmatched rows and HAVING filters groups.",
      verification: "ai_checked",
      score: 80,
      sourceModule: "learn",
      createdAt: isoDaysAgo(9),
      isSample: true,
    },
    {
      id: "proof-sample-chk-git",
      type: "checkpoint",
      title: "Git Branching & PR Workflow Checkpoint (SAMPLE)",
      description: "Passed Git branching, rebase vs merge, and commit hygiene checkpoint.",
      skillIds: ["git"],
      evidenceLinks: [],
      artifactText: "Scored 80% on Git workflow scenarios and merge conflict resolution explanation.",
      verification: "ai_checked",
      score: 80,
      sourceModule: "learn",
      createdAt: isoDaysAgo(7),
      isSample: true,
    },
    {
      id: "proof-sample-proj-api",
      type: "project",
      title: "Campus Notes REST API (SAMPLE)",
      description: "Built an Express + PostgreSQL CRUD API with Zod validation and health route.",
      skillIds: ["nodejs", "http-apis", "javascript", "git"],
      evidenceLinks: ["https://github.com/octocat/Hello-World"],
      artifactText: "Implemented GET/POST/DELETE /notes routes with Zod payload validation and structured 400 errors.",
      verification: "link_present",
      sourceModule: "build",
      createdAt: isoDaysAgo(4),
      isSample: true,
    },
  ];

  const skillStates = computeSkillLevels(proofs, claims);
  const blueprint = getBlueprint("backend-developer")!;
  const generated = generateRoadmap(
    blueprint,
    skillStates,
    { hoursPerWeek: 10, targetDate },
    now
  );

  const projects: ProjectRecord[] = [
    {
      id: "proj-sample-notes-api",
      title: "Campus Notes REST API (SAMPLE)",
      summary: "Express + SQLite/Postgres REST API for organizing semester notes with Zod validation.",
      scope: "MVP",
      status: "completed",
      skillIds: ["nodejs", "http-apis", "javascript", "git"],
      checklist: [
        { id: "c1", label: "Initialize repo and /health endpoint", done: true },
        { id: "c2", label: "Add Zod request validation", done: true },
        { id: "c3", label: "Write README with curl examples", done: true },
      ],
      journal: [
        { id: "j1", date: isoDaysAgo(6).slice(0, 10), note: "Set up Express server and structured error helper." },
        { id: "j2", date: isoDaysAgo(4).slice(0, 10), note: "Added Zod validation and pushed initial README." },
      ],
      repoUrl: "https://github.com/octocat/Hello-World",
      liveUrl: "",
      reviewIds: [],
      createdAt: isoDaysAgo(6),
      isSample: true,
    },
  ];

  const opportunities: OpportunityRecord[] = CURATED_OPPORTUNITIES.slice(0, 2).map((c, idx) => ({
    id: c.id,
    source: "curated",
    title: `${c.title} (SAMPLE Watchlist)`,
    organizer: c.organizer,
    category: c.category,
    url: c.url,
    typicalWindow: c.typicalWindow,
    deadline: idx === 0 ? new Date(now.getTime() + 12 * 86400000).toISOString().slice(0, 10) : undefined,
    eligibility: c.eligibility,
    skillIds: c.skillIds,
    estHours: c.estHours,
    cost: c.cost,
    status: "watchlist",
    isSample: true,
  }));

  const applications: ApplicationRecord[] = [
    {
      id: "app-sample-1",
      company: "Acme Cloud Labs (SAMPLE)",
      roleTitle: "Backend Engineering Intern (SAMPLE)",
      stage: "Applied",
      updatedAt: isoDaysAgo(8),
      followUpDate: new Date(now.getTime() + 2 * 86400000).toISOString().slice(0, 10),
      jdText:
        "Looking for a Backend Intern familiar with Node.js, REST APIs, SQL/PostgreSQL, Git, and basic authentication.",
      xrayJson: {
        title: "Backend Engineering Intern",
        seniority: "Intern",
        mustHaveSkills: ["nodejs", "http-apis", "sql", "git", "auth-security"],
        niceToHaveSkills: ["docker", "testing"],
        eligibility: "BTech Year 2/3 students",
        redFlags: [],
        fitLabel: "Stretch",
        matchedSkillIds: ["nodejs", "http-apis", "sql", "git"],
        missingSkillIds: ["auth-security"],
        bridgePlan: [
          {
            skillId: "auth-security",
            targetLevel: 2,
            estHours: 10,
            reason: "Required by JD (Auth & Web Security is currently L0; earn L2 checkpoint).",
          },
        ],
      },
      stageHistory: [
        { stage: "Saved", ts: isoDaysAgo(10) },
        { stage: "Applied", ts: isoDaysAgo(8), note: "Submitted with Campus Notes API link" },
      ],
      isSample: true,
    },
  ];

  const weeklyReviews: WeeklyReview[] = [
    {
      id: "rev-sample-1",
      weekOf: isoDaysAgo(9).slice(0, 10),
      shippedProofIds: ["proof-sample-chk-sql"],
      unloggedWork: "Read PostgreSQL indexing guide",
      blockers: "College mid-semester lab exams took 4 hours",
      hoursLogged: 8,
      summary: "Completed SQL checkpoint and started REST API project.",
      createdAt: isoDaysAgo(9),
    },
  ];

  const events: AppEvent[] = [
    { ts: isoDaysAgo(14), module: "discover", kind: "intake_completed", payload: { roleId: "backend-developer" } },
    { ts: isoDaysAgo(13), module: "discover", kind: "taste_test_logged", payload: { proofId: "proof-sample-taste", score: 80 } },
    { ts: isoDaysAgo(9), module: "learn", kind: "checkpoint_passed", payload: { skillId: "sql", score: 80 } },
    { ts: isoDaysAgo(4), module: "build", kind: "project_proof_added", payload: { proofId: "proof-sample-proj-api" } },
  ];

  const settings: AppSettings = {
    id: "primary",
    aiConsentAccepted: true,
    sampleModeActive: true,
    schemaVersion: 2,
    resumeSelectedProofIds: ["proof-sample-proj-api", "proof-sample-chk-sql"],
    resumeCustomMetrics: {},
  };

  return {
    profile,
    goals,
    claims,
    proofs,
    roadmapLegs: generated.legs.map((l) => ({ ...l, isSample: true })),
    milestones: generated.milestones.map((m) => ({ ...m, isSample: true })),
    projects,
    opportunities,
    applications,
    weeklyReviews,
    events,
    settings,
  };
}
