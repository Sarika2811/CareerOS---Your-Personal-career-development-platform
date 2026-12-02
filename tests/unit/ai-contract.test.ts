import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseAndRepairTaskOutput, sanitizeAiUrls } from "../../src/lib/ai/pipeline";
import { filterValidBecauseIds } from "../../src/lib/ai/client";

describe("AI Contract & Safety Pipeline", () => {
  it("parses valid fixture JSON wrapped in markdown fences", async () => {
    const raw =
      '```json\n{"rationale":"Complete SQL checkpoint next because it unlocks PostgreSQL.","because":["sql","ms-1"]}\n```';
    const res = await parseAndRepairTaskOutput("next_move_explain", raw, new Set());
    assert.equal(res.ok, true);
  });

  it("runs repair retry on malformed output and succeeds when repaired", async () => {
    const bad = '{"rationale": "Hi"}';
    const res = await parseAndRepairTaskOutput("next_move_explain", bad, new Set(), async () =>
      JSON.stringify({
        rationale: "Focus on your SQL checkpoint today since it has highest gap weight.",
        because: ["sql"],
      })
    );
    assert.equal(res.ok, true);
  });

  it("returns AI_BAD_OUTPUT if repair also fails", async () => {
    const res = await parseAndRepairTaskOutput(
      "next_move_explain",
      "not json",
      new Set(),
      async () => "still bad"
    );
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, "AI_BAD_OUTPUT");
  });

  it("strips unverified invented URLs while preserving curated or input URLs", () => {
    const cleaned = sanitizeAiUrls(
      {
        text: "Check https://fake-bootcamp.example.com/buy and https://sqlbolt.com/ and https://github.com/me/repo",
      },
      new Set(["https://github.com/me/repo"])
    );
    assert.ok(cleaned.text.includes("[unverified-url-removed]"));
    assert.ok(cleaned.text.includes("https://sqlbolt.com/"));
    assert.ok(cleaned.text.includes("https://github.com/me/repo"));
  });

  it("drops hallucinated because[] IDs not present in local state", () => {
    const filtered = filterValidBecauseIds(
      ["sql", "invented-id-999", "proof-1"],
      new Set(["sql", "proof-1"])
    );
    assert.deepEqual(filtered, ["sql", "proof-1"]);
  });
});
