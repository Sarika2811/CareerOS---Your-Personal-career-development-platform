// Live AI smoke test against running local or production server (covers all 17 tasks)
const baseUrl = process.env.CAREEROS_URL || "http://127.0.0.1:3000";

async function main() {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  const health = await healthRes.json();
  console.log("Health:", health);
  if (!health.aiConfigured) {
    console.log("GEMINI_API_KEY is not configured. Add it to .env.local and restart the server.");
    process.exit(0);
  }

  const tests = [
    {
      task: "taste_test_grade",
      input: {
        roleId: "backend-developer",
        roleName: "Backend Developer",
        snippet: "db.query(`SELECT * FROM users WHERE id = ${fromId}`)",
        rubric: [{ criterion: "SQLi", maxScore: 5, description: "Spot string interpolation" }],
        studentAnswer: "String interpolation allows SQL injection and there is no transaction wrapping both updates.",
      },
    },
    {
      task: "direction_narrative",
      input: {
        matches: [
          {
            roleId: "backend-developer",
            roleName: "Backend Developer",
            score: 82,
            whyMatches: ["Picked API scenario"],
            reasonsNotToFit: ["Needs SQL proof"],
          },
        ],
      },
    },
    {
      task: "custom_blueprint",
      input: {
        customRoleName: "Embedded Systems Engineer",
        validSkillIds: ["python", "linux-cli", "git", "testing", "networking", "data-structures", "docker", "http-apis"],
      },
    },
    {
      task: "roadmap_enrich",
      input: {
        roleName: "Backend Developer",
        milestones: [
          { id: "m1", title: "Learn SQL", acceptanceCriteria: "Pass SQL checkpoint", skillIds: ["sql"] },
        ],
      },
    },
    {
      task: "checkpoint_generate",
      input: { skillId: "sql", skillName: "SQL", targetLevel: 2 },
    },
    {
      task: "checkpoint_grade",
      input: {
        skillName: "SQL",
        items: [
          {
            questionId: "q4",
            prompt: "Difference between WHERE and HAVING?",
            rubric: "WHERE filters rows before grouping; HAVING filters groups after GROUP BY.",
            answer: "WHERE filters rows before GROUP BY runs, while HAVING filters grouped results afterwards.",
          },
        ],
      },
    },
    {
      task: "project_briefs",
      input: { roleName: "Backend Developer", gapSkillIds: ["sql", "http-apis", "nodejs"] },
    },
    {
      task: "repo_review",
      input: {
        repoMeta: { fullName: "octocat/Hello-World", stars: 4000 },
        languages: ["JavaScript"],
        rootFiles: ["README", "package.json"],
        readmeSnippet: "Hello World sample repository with setup instructions.",
        recentCommitDates: ["2026-11-01"],
        allowedSkillIds: ["git", "javascript"],
      },
    },
    {
      task: "resume_compose",
      input: {
        targetRole: "Backend Developer",
        proofs: [
          {
            id: "p1",
            type: "project",
            title: "Notes REST API",
            description: "Built Express API with Zod validation",
            artifactText: "Implemented GET/POST /notes routes.",
            skillIds: ["nodejs", "http-apis"],
          },
        ],
      },
    },
    {
      task: "linkedin_kit",
      input: {
        targetRole: "Backend Developer",
        proofs: [{ id: "p1", title: "Notes REST API", description: "Express CRUD API", skillIds: ["nodejs"] }],
      },
    },
    {
      task: "jd_xray",
      input: {
        jdText: "Backend Intern needed: Node.js, REST APIs, SQL, Git. Stipend 15k/month.",
        validSkillIds: ["nodejs", "http-apis", "sql", "git", "python"],
      },
    },
    {
      task: "interview_next",
      input: {
        roleName: "Backend Developer",
        interviewTopics: ["RESTful API design", "SQL injection", "Database transactions"],
        proofs: [{ id: "p1", title: "Notes REST API", description: "Express CRUD API", skillIds: ["nodejs"] }],
      },
    },
    {
      task: "interview_score",
      input: {
        question: "Why use parameterized SQL queries?",
        answer: "Parameterized queries separate SQL structure from user input so injected quotes cannot alter the query.",
      },
    },
    {
      task: "debrief",
      input: {
        company: "Acme Labs",
        roleTitle: "Backend Intern",
        whatHappened: "Rejected after technical round",
        hardestPart: "SQL indexing question",
        feedbackReceived: "Need stronger query optimization",
        validSkillIds: ["sql", "postgresql", "http-apis"],
      },
    },
    {
      task: "next_move_explain",
      input: { candidate: { title: "Pass SQL Checkpoint", effortHours: 2, priority: 4.5 } },
    },
    {
      task: "weekly_review_summary",
      input: {
        shippedTitles: ["SQL Checkpoint"],
        unloggedWork: "Read Postgres docs",
        blockers: "Lab exams",
        hoursLogged: 8,
      },
    },
    {
      task: "agent_chat",
      input: { message: "What should I do this week?", history: [] },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    try {
      const res = await fetch(`${baseUrl}/api/ai/${t.task}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: t.input, contextPack: { currentScreen: "/today" } }),
        signal: AbortSignal.timeout(45000),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        console.log(`PASS [${t.task}] (model: ${json.modelUsed})`);
        passed += 1;
      } else {
        console.error(`FAIL [${t.task}]:`, json);
      }
    } catch (err) {
      console.error(`ERR [${t.task}]:`, err.message);
    }
    // Space calls slightly under the 20 req/min per-IP rate limit
    await new Promise((r) => setTimeout(r, 3200));
  }
  console.log(`\nLive AI summary: ${passed}/${tests.length} tasks passed.`);
  if (passed !== tests.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
