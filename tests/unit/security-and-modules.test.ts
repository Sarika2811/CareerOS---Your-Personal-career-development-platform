import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildDeterministicLinkedinKit,
  buildPortfolioHtml,
  buildResumeMarkdown,
  escapeHtml,
} from "../../src/lib/engines/identityExport";
import {
  buildDeterministicAgentReply,
  isDeterministicSlashCommand,
} from "../../src/lib/engines/agentActions";
import {
  buildFallbackInterviewQuestions,
  computeInterviewOverallScore,
} from "../../src/lib/engines/interview";
import { checkRateLimit } from "../../src/lib/ai/rateLimit";
import { GitHubRepoUrlRegex } from "../../src/lib/types/schemas";
import { getBlueprint } from "../../src/lib/data/catalog";
import type { Proof, RoleBlueprint } from "../../src/lib/types/domain";

const sampleBp: RoleBlueprint = getBlueprint("backend-developer")!;

const sampleProof: Proof = {
  id: "p-sec-1",
  type: "project",
  title: "Auth Gateway <script>alert(1)</script>",
  description: "Built rate-limited REST gateway with 14 integration tests passing.",
  skillIds: ["nodejs", "http-apis"],
  evidenceLinks: ["https://github.com/octocat/Hello-World"],
  artifactText: "Implemented JWT middleware and 14 tests.",
  verification: "link_present",
  sourceModule: "build",
  createdAt: "2026-12-01T10:00:00.000Z",
};

describe("identityExport XSS & Markdown integrity", () => {
  it("escapes HTML special characters cleanly in portfolio HTML exports", () => {
    const escaped = escapeHtml(`<img src=x onerror="alert(1)"> & 'test'`);
    assert.ok(!escaped.includes("<img"));
    assert.ok(escaped.includes("&lt;img"));
    assert.ok(escaped.includes("&amp;"));
    assert.ok(escaped.includes("&#39;test&#39;"));

    const html = buildPortfolioHtml({
      profile: {
        id: "primary",
        name: `Aarav <script>evil()</script>`,
        degree: "B.Tech CS",
        year: "3rd Year",
        subjectsEnjoyed: ["Algorithms"],
        interestsVector: { backend: 1 },
        scenarioAnswers: {},
        constraints: { hoursPerWeek: 10, targetDate: "2027-06-01", budget: "free", location: "India", openToRelocation: true },
        createdAt: "2026-12-01T00:00:00Z",
      },
      blueprintName: "Backend Developer",
      coveragePercent: 52,
      claimGuard: {
        verifiedSkills: [{ skillId: "nodejs", name: "Node.js & Express", level: 3, proofCount: 1 }],
        unprovenClaims: [],
      },
      eligibleProofs: [sampleProof],
    });

    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("&lt;script&gt;evil()&lt;/script&gt;"));
    assert.ok(html.includes("Node.js &amp; Express (L3)"));
  });

  it("formats ATS markdown resume and deterministic LinkedIn kit from verified proofs only", () => {
    const md = buildResumeMarkdown({
      profile: undefined,
      blueprintName: "Backend Developer",
      resumeDraft: {
        headline: "Backend Candidate",
        bullets: [{ proofId: "p-sec-1", title: "API Gateway", bullet: "14 integration tests passing" }],
      },
      claimGuard: {
        verifiedSkills: [{ skillId: "sql", name: "SQL", level: 2, proofCount: 1 }],
        unprovenClaims: [{ skillId: "docker", name: "Docker", level: 0, reason: "Unproven" }],
      },
      currentlyLearningIds: ["docker"],
      resolveSkillName: (id) => id.toUpperCase(),
    });

    assert.ok(md.includes("SQL (L2)"));
    assert.ok(!md.includes("Docker (L"));
    assert.ok(md.includes("## Currently Learning\nDOCKER"));

    const kit = buildDeterministicLinkedinKit(
      sampleBp,
      undefined,
      [sampleProof],
      {
        verifiedSkills: [{ skillId: "nodejs", name: "Node.js", level: 3, proofCount: 1 }],
        unprovenClaims: [],
      }
    );
    assert.equal(kit.headlines.length, 3);
    assert.equal(kit.projectBullets.length, 1);
  });
});

describe("agentActions deterministic slash replies", () => {
  it("recognizes explicit deterministic slash commands cleanly", () => {
    assert.equal(isDeterministicSlashCommand("/why"), true);
    assert.equal(isDeterministicSlashCommand("/replan"), true);
    assert.equal(isDeterministicSlashCommand("/pivot"), true);
    assert.equal(isDeterministicSlashCommand("/review-week"), true);
    assert.equal(isDeterministicSlashCommand("What project should I build?"), false);
  });

  it("produces grounded /why and /replan responses with valid because IDs", () => {
    const reply = buildDeterministicAgentReply("/why", {
      nextMoveTop: {
        id: "nm-1",
        kind: "milestone",
        title: "Pass SQL Checkpoint",
        summary: "Closes high-weight core gap.",
        actionHref: "/learn/skill/sql",
        actionLabel: "Start Checkpoint",
        priority: 4.5,
        effortHours: 2,
        splitIntoSessions: false,
        producesL3: false,
        becauseIds: ["sql", "hallucinated-id"],
        factors: { skillWeight: 5, unlocks: 2, gapFraction: 1, urgency: 1.5, effort: 2 },
      },
      proofs: [sampleProof],
      milestones: [
        {
          id: "ms-1",
          legId: "leg-1",
          title: "Learn SQL",
          description: "Basics",
          skillIds: ["sql"],
          requiredProofType: "checkpoint",
          acceptanceCriteria: "70%+",
          estHours: 6,
          dueDate: "2026-12-20",
          status: "in_progress",
        },
      ],
      profile: {
        id: "primary",
        name: "Test",
        degree: "B.Tech",
        year: "2nd",
        subjectsEnjoyed: ["Systems"],
        interestsVector: { backend: 1 },
        scenarioAnswers: {},
        constraints: { hoursPerWeek: 3, targetDate: "2027-05-01", budget: "free", location: "India", openToRelocation: true },
        createdAt: "2026-12-01T00:00:00Z",
      },
      activeBlueprint: sampleBp,
      backupGoal: null,
      coveragePercentage: 40,
      skillStates: {},
      validIds: new Set(["sql", "ms-1", "p-sec-1"]),
      getBlueprintName: () => "Frontend Developer",
    });

    assert.ok(reply.content.includes("Deterministic Next Move"));
    assert.deepEqual(reply.because, ["sql"]);
    assert.equal(reply.actions?.[0]?.type, "add_milestone");

    const replanReply = buildDeterministicAgentReply("/replan", {
      nextMoveTop: null,
      proofs: [sampleProof],
      milestones: [
        {
          id: "ms-1",
          legId: "leg-1",
          title: "Learn SQL",
          description: "Basics",
          skillIds: ["sql"],
          requiredProofType: "checkpoint",
          acceptanceCriteria: "70%+",
          estHours: 6,
          dueDate: "2026-12-20",
          status: "in_progress",
        },
      ],
      profile: {
        id: "primary",
        name: "Test",
        degree: "B.Tech",
        year: "2nd",
        subjectsEnjoyed: ["Systems"],
        interestsVector: { backend: 1 },
        scenarioAnswers: {},
        constraints: { hoursPerWeek: 3, targetDate: "2027-05-01", budget: "free", location: "India", openToRelocation: true },
        createdAt: "2026-12-01T00:00:00Z",
      },
      activeBlueprint: sampleBp,
      backupGoal: null,
      coveragePercentage: 40,
      skillStates: {},
      validIds: new Set(["sql", "ms-1"]),
      getBlueprintName: () => undefined,
    });
    assert.ok(replanReply.content.includes("0/1"));
    assert.ok(replanReply.content.includes("6h"));
    assert.ok(replanReply.content.includes("2 week(s)"));
  });
});

describe("interview fallback & API security boundaries", () => {
  it("generates 8 grounded fallback interview questions and averages scores cleanly", () => {
    const qs = buildFallbackInterviewQuestions(sampleBp, [sampleProof]);
    assert.equal(qs.length, 8);
    assert.equal(qs.filter((q) => q.source === "project").length, 3);
    assert.equal(qs.filter((q) => q.source === "fundamental").length, 3);
    assert.equal(qs.filter((q) => q.source === "behavioural").length, 2);

    const scored = qs.map((q) => ({
      ...q,
      scores: { clarity: 8, depth: 8, correctness: 8, evidence: 8 },
    }));
    assert.equal(computeInterviewOverallScore(scored), 80);
  });

  it("blocks non-GitHub SSRF URLs and enforces sliding rate limits", () => {
    assert.equal(GitHubRepoUrlRegex.test("https://github.com/octocat/Hello-World"), true);
    assert.equal(GitHubRepoUrlRegex.test("https://github.com/Sarika2811/CareerOS.git"), true);
    assert.equal(GitHubRepoUrlRegex.test("http://127.0.0.1/owner/repo"), false);
    assert.equal(GitHubRepoUrlRegex.test("https://evil.example.com/owner/repo"), false);
    assert.equal(GitHubRepoUrlRegex.test("https://github.com/only-owner"), false);

    const key = `test-rl-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    const blocked = checkRateLimit(key, 2, 60_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);
  });
});
