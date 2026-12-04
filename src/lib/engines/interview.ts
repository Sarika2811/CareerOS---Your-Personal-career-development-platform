import type { InterviewQuestionItem, Proof, RoleBlueprint } from "@/lib/types/domain";

/**
 * Generates an honest 8-question Defend Your Proof mock interview from recorded proofs
 * and role fundamentals when AI is unavailable or offline.
 */
export function buildFallbackInterviewQuestions(
  blueprint: RoleBlueprint,
  proofs: Proof[]
): InterviewQuestionItem[] {
  const projectProofs = proofs.filter((p) => p.type === "project" || p.type === "checkpoint");

  return [
    {
      id: "iq1",
      source: "project",
      question: projectProofs[0]
        ? `Walk me through "${projectProofs[0].title}": what problem did it solve and what edge case broke first?`
        : `Describe a small project or assignment you built for ${blueprint.name} and one bug you fixed.`,
      targetSkillId: projectProofs[0]?.skillIds[0] ?? blueprint.skills[0].skillId,
    },
    {
      id: "iq2",
      source: "project",
      question: projectProofs[1]
        ? `In "${projectProofs[1].title}", how would you test or scale it if traffic or data size grew 10x?`
        : "If someone cloned your latest code repo today, how would they verify it works?",
      targetSkillId: projectProofs[1]?.skillIds[0] ?? blueprint.skills[1]?.skillId,
    },
    {
      id: "iq3",
      source: "project",
      question: "Which design trade-off did you make recently that you would revisit with more time?",
      targetSkillId: blueprint.skills[0].skillId,
    },
    ...blueprint.interviewTopics.slice(0, 3).map((topic, idx) => ({
      id: `iq-f-${idx}`,
      source: "fundamental" as const,
      question: `Role fundamental: Explain ${topic} with a concrete example.`,
      targetSkillId: blueprint.skills[idx]?.skillId,
    })),
    {
      id: "iq-b1",
      source: "behavioural",
      question:
        "Tell me about a time you got stuck debugging something for hours. How did you isolate the cause?",
    },
    {
      id: "iq-b2",
      source: "behavioural",
      question:
        "With limited college hours each week, how do you decide what to finish vs cut in a project?",
    },
  ];
}

/** Computes overall 0-100 score across answered mock interview items. */
export function computeInterviewOverallScore(questions: InterviewQuestionItem[]): number {
  if (questions.length === 0) return 0;
  const avgOutOfTen =
    questions.reduce(
      (sum, item) =>
        sum +
        ((item.scores?.clarity ?? 0) +
          (item.scores?.depth ?? 0) +
          (item.scores?.correctness ?? 0) +
          (item.scores?.evidence ?? 0)) /
          4,
      0
    ) / questions.length;
  return Math.round(avgOutOfTen * 10);
}
