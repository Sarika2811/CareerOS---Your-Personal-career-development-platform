import type { CheckpointQuestion } from "@/lib/types/domain";
import { getSkillName } from "@/lib/data/catalog";

const BANK: Record<string, CheckpointQuestion[]> = {
  sql: [
    {
      id: "q1",
      kind: "mcq",
      prompt: "Which JOIN preserves every row from the left table even when no matching row exists in the right table?",
      options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "NATURAL INNER JOIN"],
      correctOptionIndex: 1,
    },
    {
      id: "q2",
      kind: "mcq",
      prompt: "Which SQL clause filters grouped rows AFTER GROUP BY aggregation runs?",
      options: ["WHERE", "ORDER BY", "HAVING", "DISTINCT"],
      correctOptionIndex: 2,
    },
    {
      id: "q3",
      kind: "mcq",
      prompt: "Why should application SQL queries use parameterized placeholders instead of string concatenation?",
      options: [
        "To sort results faster",
        "To prevent SQL injection attacks",
        "To bypass primary key checks",
        "To skip database indexes",
      ],
      correctOptionIndex: 1,
    },
    {
      id: "q4",
      kind: "short",
      prompt: "Explain in 1-2 sentences the difference between WHERE and HAVING.",
      rubric: "Mentions WHERE filters individual rows before grouping while HAVING filters aggregated groups after GROUP BY.",
    },
    {
      id: "q5",
      kind: "short",
      prompt: "When would you add an index on a SQL table column, and what trade-off does it add?",
      rubric: "Mentions faster SELECT/WHERE lookups at the cost of slower INSERT/UPDATE writes and extra storage.",
    },
  ],
  "html-css": [
    {
      id: "q1",
      kind: "mcq",
      prompt: "Which HTML element should trigger an in-page modal or form reset action?",
      options: ["<div onClick>", "<span>", "<button type='button'>", "<a href='#'>"],
      correctOptionIndex: 2,
    },
    {
      id: "q2",
      kind: "mcq",
      prompt: "Which CSS layout module is specifically designed for two-dimensional rows AND columns together?",
      options: ["CSS Grid", "Flexbox", "Float", "Inline-block"],
      correctOptionIndex: 0,
    },
    {
      id: "q3",
      kind: "mcq",
      prompt: "Why should every <input> have an associated <label> or accessible aria-label?",
      options: [
        "To enable CSS Grid",
        "So screen readers announce the field and clicking the label focuses it",
        "To speed up JavaScript execution",
        "To hide validation messages",
      ],
      correctOptionIndex: 1,
    },
    {
      id: "q4",
      kind: "short",
      prompt: "Explain why semantic tags like <main>, <nav>, and <button> matter more than styled <div> elements.",
      rubric: "Mentions built-in keyboard navigation, focus handling, and screen reader landmarks.",
    },
    {
      id: "q5",
      kind: "short",
      prompt: "How do you make a 3-column desktop card layout collapse cleanly to 1 column on a 390px phone?",
      rubric: "Mentions mobile-first CSS / media query or responsive grid-template-columns.",
    },
  ],
};

export function getDeterministicCheckpointQuestions(skillId: string): CheckpointQuestion[] {
  if (BANK[skillId]) return BANK[skillId];
  const name = getSkillName(skillId);
  return [
    {
      id: "q1",
      kind: "mcq",
      prompt: `When applying ${name} in a real student project, what is the strongest evidence that you actually understand it?`,
      options: [
        "Watching a 2-hour tutorial video at 2x speed",
        "Building a working artifact, testing edge cases, and explaining trade-offs",
        "Adding the skill keyword to a resume header",
        "Copying starter code without running it",
      ],
      correctOptionIndex: 1,
    },
    {
      id: "q2",
      kind: "mcq",
      prompt: `Before building with ${name} on a team, which habit prevents silent failures?`,
      options: [
        "Skipping error handling so logs stay clean",
        "Validating inputs, handling failure states, and committing small verifiable changes",
        "Hardcoding secrets in client files",
        "Never testing edge cases",
      ],
      correctOptionIndex: 1,
    },
    {
      id: "q3",
      kind: "mcq",
      prompt: `What happens if you only claim ${name} without any recorded checkpoint or project proof?`,
      options: [
        "It counts as L4 Demonstrated",
        "It stays at L0 Claimed and contributes 0% to Proof Coverage",
        "It automatically passes technical interviews",
        "It unlocks all roadmap milestones",
      ],
      correctOptionIndex: 1,
    },
    {
      id: "q4",
      kind: "short",
      prompt: `In your own words, describe one core concept in ${name} and where a beginner commonly gets stuck.`,
      rubric: `Clearly explains a concrete ${name} concept and a realistic pitfall.`,
    },
    {
      id: "q5",
      kind: "short",
      prompt: `Describe a small, testable deliverable you could build in 3 hours using ${name}.`,
      rubric: `Specifies inputs, outputs, and how you would verify it works.`,
    },
  ];
}
