import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeSkillLevels } from "../../src/lib/engines/skillLevels";
import { computeProofCoverage } from "../../src/lib/engines/coverage";
import { computeDirectionRecommendations, computePivotCost } from "../../src/lib/engines/direction";
import { generateRoadmap, diffRoadmap } from "../../src/lib/engines/scheduler";
import { computeNextMove } from "../../src/lib/engines/nextMove";
import { computeOpportunityFit } from "../../src/lib/engines/opportunities";
import { computeJdFit } from "../../src/lib/engines/jdFit";
import { evaluateClaimGuard } from "../../src/lib/engines/claimGuard";
import { BLUEPRINTS, CURATED_OPPORTUNITIES, getBlueprint, RESOURCES } from "../../src/lib/data/catalog";
import { ExportBundleSchema } from "../../src/lib/types/schemas";
import { buildSampleStudentSeed } from "../../src/lib/db/sampleStudent";
import type { Proof, SkillClaim } from "../../src/lib/types/domain";

const makeProof = (overrides: Partial<Proof>): Proof => ({
  id: "p1",
  type: "lesson",
  title: "Test Proof",
  description: "Description",
  skillIds: ["python"],
  evidenceLinks: [],
  artifactText:
    "This is a detailed learning explanation with well over twenty words describing how Python functions, loops, and dictionaries work in practice.",
  verification: "self",
  sourceModule: "learn",
  createdAt: "2026-11-01T10:00:00.000Z",
  ...overrides,
});

describe("computeSkillLevels", () => {
  it("keeps L0 claimed skills at level 0 and counts nothing", () => {
    const claims: SkillClaim[] = [{ skillId: "python", source: "intake", createdAt: "2026-11-01T00:00:00Z" }];
    const state = computeSkillLevels([], claims);
    assert.equal(state.python.level, 0);
    assert.equal(state.python.claimedOnly, true);
  });

  it("requires 20+ words for L1 lesson proof", () => {
    const shortLesson = makeProof({ id: "short", artifactText: "Too short." });
    const longLesson = makeProof({ id: "long" });
    assert.equal(computeSkillLevels([shortLesson]).python.level, 0);
    assert.equal(computeSkillLevels([longLesson]).python.level, 1);
  });

  it("grants L2 on checkpoint >= 70% and blocks < 70%", () => {
    const fail = makeProof({ id: "c1", type: "checkpoint", score: 65, artifactText: "" });
    const pass = makeProof({ id: "c2", type: "checkpoint", score: 70, artifactText: "" });
    assert.equal(computeSkillLevels([fail]).python.level, 0);
    assert.equal(computeSkillLevels([pass]).python.level, 2);
  });

  it("grants L3 on project proof with link/AI review, and L4 only on 2 independent L3 or L3 + interview >= 75%", () => {
    const proj1 = makeProof({
      id: "pr1",
      type: "project",
      title: "Project Alpha",
      evidenceLinks: ["https://github.com/a/b"],
      createdAt: "2026-11-01T10:00:00Z",
    });
    assert.equal(computeSkillLevels([proj1]).python.level, 3);

    const dupProj = makeProof({ ...proj1, id: "pr1-dup" });
    assert.equal(computeSkillLevels([proj1, dupProj]).python.level, 3);

    const proj2 = makeProof({
      id: "pr2",
      type: "contribution",
      title: "Open Source PR",
      verification: "ai_checked",
      evidenceLinks: [],
      createdAt: "2026-11-05T10:00:00Z",
    });
    assert.equal(computeSkillLevels([proj1, proj2]).python.level, 4);

    const interview = makeProof({
      id: "int1",
      type: "interview_practice",
      score: 75,
      artifactText: "Explained project",
    });
    assert.equal(computeSkillLevels([proj1, interview]).python.level, 4);
  });

  it("handles certificates cleanly (L2 only with http/https link) and requires valid URL for practical work experience", () => {
    const unlinkedCert = makeProof({
      id: "cert-self",
      type: "certificate",
      skillIds: ["sql"],
      evidenceLinks: [],
      artifactText: "Self-claimed SQL cert",
    });
    assert.equal(computeSkillLevels([unlinkedCert]).sql.level, 0);

    const linkedCert = makeProof({
      id: "cert-url",
      type: "certificate",
      skillIds: ["sql"],
      evidenceLinks: ["https://coursera.org/verify/ABC123"],
      verification: "link_present",
      artifactText: "Verified SQL cert",
    });
    assert.equal(computeSkillLevels([linkedCert]).sql.level, 2);

    const invalidWork = makeProof({
      id: "work-invalid",
      type: "work",
      skillIds: ["docker"],
      evidenceLinks: ["not-a-url"],
      verification: "self",
    });
    assert.equal(computeSkillLevels([invalidWork]).docker.level, 0);

    const validWork = makeProof({
      id: "work-valid",
      type: "work",
      skillIds: ["docker"],
      evidenceLinks: ["https://github.com/acme/backend-intern"],
      verification: "link_present",
    });
    assert.equal(computeSkillLevels([validWork]).docker.level, 3);
  });
});

describe("computeProofCoverage", () => {
  it("caps skill contribution at requiredLevel and ignores L0 claims", () => {
    const bp = getBlueprint("backend-developer")!;
    const proofs = [
      makeProof({
        id: "p-py-1",
        type: "project",
        title: "Py1",
        skillIds: ["python"],
        evidenceLinks: ["https://github.com/a/b"],
        createdAt: "2026-11-01T00:00:00Z",
      }),
      makeProof({
        id: "p-py-2",
        type: "project",
        title: "Py2",
        skillIds: ["python"],
        evidenceLinks: ["https://github.com/a/c"],
        createdAt: "2026-11-02T00:00:00Z",
      }),
    ];
    const states = computeSkillLevels(proofs, [{ skillId: "sql", source: "intake", createdAt: "2026-11-01" }]);
    const report = computeProofCoverage(states, bp);
    assert.equal(states.python.level, 4);
    const pyRow = report.breakdown.find((r) => r.skillId === "python")!;
    assert.equal(pyRow.contributionRatio, 1);
    const sqlRow = report.breakdown.find((r) => r.skillId === "sql")!;
    assert.equal(sqlRow.contributionRatio, 0);
    assert.ok(report.percentage > 0 && report.percentage < 100);
  });
});

describe("generateRoadmap & Reality Check", () => {
  it("orders prerequisites before dependents, ends legs in proof gates, and flags infeasible plans", () => {
    const bp = getBlueprint("frontend-developer")!;
    const roadmap = generateRoadmap(
      bp,
      {},
      { hoursPerWeek: 5, targetDate: "2026-12-20" },
      new Date("2026-12-02T00:00:00Z")
    );
    assert.ok(roadmap.legs.length > 0);
    for (const leg of roadmap.legs) {
      const legMs = roadmap.milestones.filter((m) => m.legId === leg.id);
      const last = legMs[legMs.length - 1];
      assert.ok(last.title.toLowerCase().includes("proof gate"));
    }
    const htmlIdx = roadmap.milestones.findIndex((m) => m.skillIds.includes("html-css"));
    const reactIdx = roadmap.milestones.findIndex((m) => m.skillIds.includes("react"));
    assert.ok(htmlIdx < reactIdx);
    assert.equal(roadmap.realityCheck.isFeasible, false);
    assert.ok(roadmap.realityCheck.recommendedHoursPerWeek > 5);
  });

  it("computes clean diff on replan", () => {
    const bp = getBlueprint("data-analyst")!;
    const oldMap = generateRoadmap(bp, {}, { hoursPerWeek: 10, targetDate: "2027-04-01" }, new Date("2026-12-02"));
    const newMap = generateRoadmap(bp, {}, { hoursPerWeek: 15, targetDate: "2027-04-01", coreOnly: true }, new Date("2026-12-02"));
    const diff = diffRoadmap(oldMap.milestones, newMap.milestones);
    assert.ok(diff.removed.length > 0);
  });
});

describe("Direction, Next Move, Opportunity Fit, JD Fit, Claim Guard & Pivot Cost", () => {
  it("redistributes taste weight cleanly when no taste test is taken", () => {
    const matches = computeDirectionRecommendations(
      {
        scenarioAnswers: { s1: "b", s2: "b", s3: "b", s4: "b" },
        interestsVector: {},
        constraints: { hoursPerWeek: 10, budget: "free", location: "Pune", openToRelocation: true, targetDate: "2027-04-01" },
        subjectsEnjoyed: ["DBMS"],
      },
      ["sql"],
      [],
      BLUEPRINTS,
      {}
    );
    assert.equal(matches[0].scoreBreakdown.tasteRedistributed, true);
    assert.equal(matches[0].scoreBreakdown.tastePoints, 0);
    assert.ok(matches[0].score > 0);
  });

  it("computes Next Move urgency boost and effort split", () => {
    const bp = getBlueprint("backend-developer")!;
    const nm = computeNextMove({
      milestones: [
        {
          id: "m1",
          legId: "l1",
          title: "Urgent Build",
          description: "Desc",
          skillIds: ["nodejs"],
          requiredProofType: "project",
          acceptanceCriteria: "Ship it",
          estHours: 12,
          dueDate: "2026-12-05",
          status: "in_progress",
        },
      ],
      skillStates: {},
      blueprint: bp,
      opportunities: [],
      applications: [],
      weeklyReviews: [],
      hoursPerWeek: 10,
      nowDate: new Date("2026-12-02T00:00:00Z"),
    });
    assert.ok(nm.top !== null);
    assert.equal(nm.top!.factors.urgency, 2);
    assert.equal(nm.top!.splitIntoSessions, true);
  });

  it("evaluates opportunity fit, JD fit, Claim Guard, and Pivot Cost", () => {
    const bp = getBlueprint("backend-developer")!;
    const seed = buildSampleStudentSeed();
    const states = computeSkillLevels(seed.proofs, seed.claims);

    const oppFit = computeOpportunityFit(
      { skillIds: ["nodejs", "sql"], estHours: 20, cost: "free" },
      states,
      bp,
      10
    );
    assert.ok(oppFit.score > 0);
    assert.equal(oppFit.factors.length, 4);

    const readyJd = computeJdFit(
      {
        title: "SQL + Git Intern",
        seniority: "Intern",
        mustHaveSkills: ["sql", "git", "nodejs"],
        niceToHaveSkills: [],
        eligibility: "Any",
        redFlags: [],
      },
      states,
      bp
    );
    assert.equal(readyJd.fitLabel, "Ready");

    const notYetJd = computeJdFit(
      {
        title: "Security Engineer",
        seniority: "Junior",
        mustHaveSkills: ["networking", "security-ops", "auth-security", "docker"],
        niceToHaveSkills: [],
        eligibility: "Any",
        redFlags: [],
      },
      states,
      bp
    );
    assert.equal(notYetJd.fitLabel, "Not Yet");
    assert.ok(notYetJd.bridgePlan.length > 0);

    const guard = evaluateClaimGuard(["python", "docker"], seed.claims, states);
    assert.equal(guard.unprovenClaims.some((u) => u.skillId === "docker"), true);
    assert.equal(guard.verifiedSkills.some((v) => v.skillId === "sql"), true);

    const pivot = computePivotCost("backend-developer", "full-stack-developer", states, BLUEPRINTS);
    assert.ok(pivot !== null && pivot.transferPercentage > 0);
  });

  it("validates sample student export bundle schema and datasets", () => {
    const seed = buildSampleStudentSeed();
    const bundle = {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      app: "CareerOS" as const,
      data: {
        profile: [seed.profile],
        goals: seed.goals,
        claims: seed.claims,
        proofs: seed.proofs,
        roadmapLegs: seed.roadmapLegs,
        milestones: seed.milestones,
        projects: seed.projects,
        opportunities: seed.opportunities,
        applications: seed.applications,
        interviewSessions: [],
        chatThreads: [],
        weeklyReviews: seed.weeklyReviews,
        events: seed.events,
        settings: [seed.settings],
      },
    };
    const parsed = ExportBundleSchema.safeParse(bundle);
    assert.equal(parsed.success, true);
    assert.equal(BLUEPRINTS.length, 10);
    assert.ok(RESOURCES.length >= 25);
    assert.ok(CURATED_OPPORTUNITIES.length >= 25);
  });
});
