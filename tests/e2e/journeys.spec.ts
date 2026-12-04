import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("CareerOS Core Connected Journeys & Accessibility", () => {
  test("J7 + J2 + J3 + J4 + J5 + J6: Sample student connected loop across modules", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const consoleErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 500) failedResponses.push(`${res.status()} ${res.url()}`);
    });

    // 1. Landing -> Try with a sample student -> Today
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.getByRole("button", { name: /Try with a sample student/i }).click();
    await page.waitForURL("**/today");

    // Verify SAMPLE ribbon + Proof Coverage + Next Move Why this?
    await expect(page.getByText("SAMPLE DATA")).toBeVisible();
    await page.getByRole("button", { name: /Why this\?/i }).click();
    await expect(page.getByText("Factor Breakdown")).toBeVisible();

    // 2. Check Learn & Upskill -> open Skill Dock -> Log Learning proof & verify persistence across reload
    await page.goto("/learn/skill/nodejs");
    await page
      .getByPlaceholder(/Explain what/i)
      .fill(
        "I practiced building Express middleware routes, validating JSON payloads cleanly, and returning proper 400 status codes when required fields are missing."
      );
    await page.getByRole("button", { name: /Record L1 Lesson Proof/i }).click();
    await expect(page.getByText(/L1 Lesson Proof recorded/i)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Node\.js & Express study notes/i).first()).toBeVisible();

    // 3. Roadmap -> Trail Map + List View toggle
    await page.goto("/roadmap");
    await expect(page.getByRole("heading", { name: /What's next on the trail/i })).toBeVisible();
    await page.getByRole("button", { name: /List View/i }).click();
    await expect(page.locator("table")).toBeVisible();
    await page.getByRole("button", { name: /Trail Map/i }).click();

    // 4. Identity -> Claim Guard blocks unproven skills & offers both remedies
    await page.goto("/identity");
    await expect(page.getByText(/Claim Guard/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Move to Learning/i }).first()).toBeVisible();

    // 5. Jobs -> JD X-ray classifies fit + Tracker 6-column Kanban toggle
    await page.goto("/jobs");
    await page
      .getByPlaceholder(/Paste the full internship/i)
      .fill(
        "Backend Engineering Intern: requires SQL, Git, Node.js, HTTP REST APIs, and Docker containers."
      );
    await page.getByRole("button", { name: /Run JD X-ray/i }).click();
    await expect(page.getByText(/Matched Proofs/i)).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: /^Tracker \(/i }).click();
    await expect(page.getByText(/Kanban \(6 Stages\)/i)).toBeVisible();
    await expect(page.locator("span", { hasText: "Online Assessment" }).first()).toBeVisible();

    // 6. Opportunities -> ranked radar visible
    await page.goto("/opportunities");
    await expect(page.getByText(/Google Summer of Code/i).first()).toBeVisible();

    // 7. Agent -> ask /why
    await page.goto("/agent");
    await page.getByRole("button", { name: "/why" }).click();
    await expect(page.getByText(/Deterministic Next Move/i).first()).toBeVisible();

    // 8. Clear sample data cleanly
    await page.getByRole("button", { name: /Clear and start fresh/i }).click();
    await page.waitForURL("**/");

    expect(consoleErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });

  test("J1: Brand-new student Intake -> Direction Report -> Roadmap + Taste Test dispute persistence", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto("/start");
    await page.getByPlaceholder(/e\.g\., Ananya/i).fill("Ananya");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.getByRole("button", { name: "Python" }).click();
    await page.getByRole("button", { name: /Continue/i }).click();

    const optionButtons = page.locator("fieldset button");
    await optionButtons.nth(0).click();
    await optionButtons.nth(4).click();
    await optionButtons.nth(8).click();
    await optionButtons.nth(12).click();
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.getByRole("button", { name: /Save & Explore Directions/i }).click();
    await page.waitForURL("**/discover");

    // Take Taste Test & persist dispute note
    await page.goto("/discover/taste/backend-developer");
    await page
      .getByPlaceholder(/Write your findings clearly/i)
      .fill(
        "There is SQL injection via template string interpolation, no database transaction wrapping balance updates, and double res.json response sent after the conditional block."
      );
    await page.getByRole("button", { name: /Submit Taste Test/i }).click();
    await expect(page.getByText(/Signal Score:/i)).toBeVisible({ timeout: 35000 });
    await page.getByPlaceholder(/Disagree with a rubric score/i).fill("Also noticed missing auth middleware");
    await page.getByRole("button", { name: /Save Note/i }).click();
    await expect(page.getByText(/Dispute note persisted/i)).toBeVisible();

    await page.goto("/discover/report");
    await expect(page.getByText(/Top 3 Career Matches/i)).toBeVisible();
    await page.getByRole("button", { name: /Lock Goal & Build Roadmap/i }).click();
    await page.waitForURL("**/roadmap");
    await expect(page.getByText(/Proof Gate/i).first()).toBeVisible();
  });

  test("Workflow C + Proof Ledger Certificates/Work + Workflow E Agent fallback", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    // Initialize clean student via intake (Python claimed only -> L0)
    await page.goto("/start");
    await page.getByPlaceholder(/e\.g\., Ananya/i).fill("Vikram");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.getByRole("button", { name: "Python" }).click();
    await page.getByRole("button", { name: /Continue/i }).click();
    const optionButtons = page.locator("fieldset button");
    await optionButtons.nth(0).click();
    await optionButtons.nth(4).click();
    await optionButtons.nth(8).click();
    await optionButtons.nth(12).click();
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.getByRole("button", { name: /Save & Explore Directions/i }).click();
    await page.waitForURL("**/discover");

    // Workflow C: Create Build workspace -> verify persisted project card
    await page.goto("/build");
    await page.getByPlaceholder(/Project title/i).fill("Ledger Evidence API");
    await page.getByRole("button", { name: /Create Workspace/i }).click();
    await page.waitForURL("**/build/proj-*");
    await expect(page.getByRole("heading", { name: "Ledger Evidence API" })).toBeVisible();

    // Record link-backed Certificate in Proof Ledger -> elevates Python to L2 -> unlocks Identity Claim Guard
    await page.goto("/ledger");
    await page.getByRole("button", { name: /Log External Evidence/i }).click();
    await page.getByPlaceholder(/e\.g\., AWS Cloud/i).fill("Python Data Structures Credential");
    await page
      .getByPlaceholder(/https:\/\/github\.com/i)
      .fill("https://coursera.org/verify/PYTHON-CRED-01");
    await page
      .getByPlaceholder(/Describe what you built/i)
      .fill("Completed verified credential covering dictionaries, trees, graphs, and complexity analysis.");
    await page.getByRole("button", { name: /Save to Proof Ledger/i }).click();
    await expect(page.getByText("Python Data Structures Credential")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Link-Backed").first()).toBeVisible();
    await expect(page.getByText(/L2 Practised/i).first()).toBeVisible();

    await page.goto("/identity");
    await expect(page.getByText(/Python \(L2\)/i)).toBeVisible();
    await expect(page.getByText("Python Data Structures Credential").first()).toBeVisible();

    // Workflow E: Ask free-form question in AI Agent -> live response; then verify graceful 503 fallback
    await page.goto("/agent");
    await page
      .getByPlaceholder(/Ask Navigator or type/i)
      .fill("What evidence did I record in my Proof Ledger?");
    await page.getByRole("button", { name: /Send message/i }).click();
    await expect(page.getByText("Navigator", { exact: true }).first()).toBeVisible({ timeout: 25000 });

    await page.route("**/api/ai/agent_chat", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          code: "AI_UNAVAILABLE",
          message: "Simulated AI unavailable",
        }),
      })
    );
    await page
      .getByPlaceholder(/Ask Navigator or type/i)
      .fill("Should I prioritize SQL next?");
    await page.getByRole("button", { name: /Send message/i }).click();
    await expect(page.getByText(/Simulated AI unavailable/i)).toBeVisible({ timeout: 10000 });

    // Verify /interview slash command navigates directly to Defend Your Proof tab
    await page.getByRole("button", { name: "/interview" }).click();
    await page.waitForURL("**/jobs?tab=interview");
    await expect(page.getByText(/8-Question Grounded Mock Interview/i)).toBeVisible();

    // Verify Skip to main content keyboard accessibility & /settings JSON download
    await page.goto("/settings");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /Skip to main content/i })).toBeFocused();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Export Real Data JSON/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^careeros-backup-.*\.json$/);
  });

  test("Dexie v1 to v2 IndexedDB schema upgrade preserves legacy records cleanly", async ({
    page,
  }) => {
    await page.goto("/about");
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const delReq = indexedDB.deleteDatabase("careeros_db");
          delReq.onerror = () => reject(delReq.error);
          delReq.onsuccess = () => {
            const req = indexedDB.open("careeros_db", 1);
            req.onupgradeneeded = () => {
              const db = req.result;
              [
                "profile",
                "goals",
                "claims",
                "proofs",
                "roadmapLegs",
                "milestones",
                "projects",
                "opportunities",
                "applications",
                "interviewSessions",
                "chatThreads",
                "weeklyReviews",
                "checkpointCache",
                "settings",
              ].forEach((store) => db.createObjectStore(store, { keyPath: store === "claims" ? "skillId" : store === "checkpointCache" ? "key" : "id" }));
              db.createObjectStore("events", { keyPath: "id", autoIncrement: true });
            };
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction(["settings", "proofs"], "readwrite");
              tx.objectStore("settings").put({
                id: "primary",
                schemaVersion: 1,
                aiConsentAccepted: true,
              });
              tx.objectStore("proofs").put({
                id: "p-v1-legacy",
                type: "project",
                title: "Legacy V1 Proof",
                description: "Seeded inside IndexedDB v1 schema before Dexie v2 migration.",
                skillIds: ["python"],
                evidenceLinks: ["https://github.com/octocat/Hello-World"],
                artifactText: "Legacy artifact",
                verification: "link_present",
                sourceModule: "build",
                createdAt: "2026-10-01T10:00:00.000Z",
              });
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            };
            req.onerror = () => reject(req.error);
          };
        })
    );

    await page.goto("/ledger");
    await expect(page.getByText("Legacy V1 Proof")).toBeVisible();
    const upgradedVersion = await page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const req = indexedDB.open("careeros_db");
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("settings", "readonly");
            const getReq = tx.objectStore("settings").get("primary");
            getReq.onsuccess = () => {
              db.close();
              resolve(getReq.result?.schemaVersion ?? 0);
            };
            getReq.onerror = () => reject(getReq.error);
          };
          req.onerror = () => reject(req.error);
        })
    );
    expect(upgradedVersion).toBe(2);
  });

  test("Full WCAG 2.1 AA Accessibility axe check (including color-contrast) on all routes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    for (const route of [
      "/",
      "/about",
      "/today",
      "/discover",
      "/roadmap",
      "/learn",
      "/build",
      "/opportunities",
      "/identity",
      "/jobs",
      "/agent",
      "/ledger",
      "/settings",
    ]) {
      await page.goto(route);
      const results = await new AxeBuilder({ page: page as never }).analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(serious, `Axe serious/critical violations on ${route}`).toEqual([]);
    }
  });
});
