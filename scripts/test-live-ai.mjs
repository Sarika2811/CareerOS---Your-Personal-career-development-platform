// Live AI smoke test against running local or production server
const baseUrl = process.env.CAREEROS_URL || "http://127.0.0.1:3000";

async function main() {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  const health = await healthRes.json();
  console.log("Health:", health);
  if (!health.aiConfigured) {
    console.log("GEMINI_API_KEY is not configured. Skipping live AI calls cleanly.");
    process.exit(0);
  }

  const tests = [
    {
      task: "next_move_explain",
      input: { candidate: { title: "Pass SQL Checkpoint", effortHours: 2, priority: 4.5 } },
    },
    {
      task: "jd_xray",
      input: {
        jdText: "Backend Intern needed: Node.js, REST APIs, SQL, Git. Stipend 15k/month.",
        validSkillIds: ["nodejs", "http-apis", "sql", "git", "python"],
      },
    },
    {
      task: "agent_chat",
      input: { message: "What should I do this week?", history: [] },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    const res = await fetch(`${baseUrl}/api/ai/${t.task}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: t.input, contextPack: { currentScreen: "/today" } }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      console.log(`PASS [${t.task}] (model: ${json.modelUsed})`);
      passed += 1;
    } else {
      console.error(`FAIL [${t.task}]:`, json);
    }
  }
  if (passed !== tests.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
