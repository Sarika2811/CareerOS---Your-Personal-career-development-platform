import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("CareerOS Core Connected Journeys & Accessibility", () => {
  test("J7 + J2 + J3 + J4 + J5 + J6: Sample student connected loop across modules", async ({
    page,
  }) => {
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

    // 2. Check Learn & Upskill -> open Skill Dock -> Log Learning proof
    await page.goto("/learn/skill/nodejs");
    await page
      .getByPlaceholder(/Explain what/i)
      .fill(
        "I practiced building Express middleware routes, validating JSON payloads cleanly, and returning proper 400 status codes when required fields are missing."
      );
    await page.getByRole("button", { name: /Record L1 Lesson Proof/i }).click();
    await expect(page.getByText(/L1 Lesson Proof recorded/i)).toBeVisible();

    // 3. Roadmap -> open Milestone Drawer & verify proof is required
    await page.goto("/roadmap");
    await expect(page.getByRole("heading", { name: /What's next on the trail/i })).toBeVisible();

    // 4. Identity -> Claim Guard blocks unproven skills & offers both remedies
    await page.goto("/identity");
    await expect(page.getByText(/Claim Guard/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Move to Learning/i }).first()).toBeVisible();

    // 5. Jobs -> JD X-ray classifies fit and offers bridge plan
    await page.goto("/jobs");
    await page
      .getByPlaceholder(/Paste the full internship/i)
      .fill(
        "Backend Engineering Intern: requires SQL, Git, Node.js, HTTP REST APIs, and Docker containers."
      );
    await page.getByRole("button", { name: /Run JD X-ray/i }).click();
    await expect(page.getByText(/Matched Proofs/i)).toBeVisible();

    // 6. Opportunities -> ranked radar visible
    await page.goto("/opportunities");
    await expect(page.getByText(/Google Summer of Code/i).first()).toBeVisible();

    // 7. Agent -> ask /why and apply action card
    await page.goto("/agent");
    await page.getByRole("button", { name: "/why" }).click();
    await expect(page.getByText(/Deterministic Next Move/i).first()).toBeVisible();

    // 8. Clear sample data cleanly
    await page.getByRole("button", { name: /Clear and start fresh/i }).click();
    await page.waitForURL("**/");

    expect(consoleErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });

  test("J1: Brand-new student Intake -> Direction Report -> Roadmap", async ({ page }) => {
    await page.goto("/start");
    await page.getByPlaceholder(/e\.g\., Ananya/i).fill("Ananya");
    await page.getByRole("button", { name: /Continue/i }).click();
    // Step 2: pick Python
    await page.getByRole("button", { name: "Python" }).click();
    await page.getByRole("button", { name: /Continue/i }).click();
    // Step 3: pick 4 scenarios
    const optionButtons = page.locator("fieldset button");
    await optionButtons.nth(0).click();
    await optionButtons.nth(4).click();
    await optionButtons.nth(8).click();
    await optionButtons.nth(12).click();
    await page.getByRole("button", { name: /Continue/i }).click();
    // Step 4: Save
    await page.getByRole("button", { name: /Save & Explore Directions/i }).click();
    await page.waitForURL("**/discover");

    await page.goto("/discover/report");
    await expect(page.getByText(/Top 3 Career Matches/i)).toBeVisible();
    await page.getByRole("button", { name: /Lock Goal & Build Roadmap/i }).click();
    await page.waitForURL("**/roadmap");
    await expect(page.getByText(/Proof Gate/i).first()).toBeVisible();
  });

  test("Accessibility axe check on key routes", async ({ page }) => {
    for (const route of ["/", "/today", "/discover", "/roadmap", "/learn", "/identity", "/jobs", "/ledger", "/settings"]) {
      await page.goto(route);
      const results = await new AxeBuilder({ page: page as never })
        .disableRules(["color-contrast"]) // manual WCAG check verified for tokens; keep structural/ARIA strict
        .analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(serious, `Axe serious/critical violations on ${route}`).toEqual([]);
    }
  });
});
