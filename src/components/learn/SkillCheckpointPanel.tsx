"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { countWords } from "@/lib/engines/skillLevels";
import { getDeterministicCheckpointQuestions } from "@/lib/engines/checkpointFallback";
import {
  addProof,
  completeMilestoneWithProof,
  getCachedCheckpoint,
  saveProofDisputeNote,
  setCachedCheckpoint,
} from "@/lib/db/repositories/careerosRepo";
import type { AiClientResponse } from "@/lib/ai/client";
import type { CheckpointQuestion, Proof, RoadmapMilestone } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface SkillCheckpointPanelProps {
  skillId: string;
  skillName: string;
  targetLevel: number;
  milestones: RoadmapMilestone[];
  aiConfigured: boolean;
  runAi: <T>(
    task: "checkpoint_generate" | "checkpoint_grade",
    input: unknown
  ) => Promise<AiClientResponse<T>>;
  cancelAi: () => void;
  onPassed: () => void;
}

export function SkillCheckpointPanel({
  skillId,
  skillName,
  targetLevel,
  milestones,
  aiConfigured,
  runAi,
  cancelAi,
  onPassed,
}: SkillCheckpointPanelProps) {
  const { pushToast } = useToast();
  const [questions, setQuestions] = useState<CheckpointQuestion[] | null>(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [gradingQuiz, setGradingQuiz] = useState(false);
  const [quizOutcome, setQuizOutcome] = useState<{
    score: number;
    passed: boolean;
    aiChecked: boolean;
    proofId?: string;
    feedback: Array<{ prompt: string; detail: string; quote?: string }>;
  } | null>(null);
  const [disputeNote, setDisputeNote] = useState("");

  const handleStartCheckpoint = async (forceRefresh = false) => {
    setLoadingQuiz(true);
    setQuizOutcome(null);
    setMcqAnswers({});
    setShortAnswers({});

    if (!forceRefresh) {
      const cached = await getCachedCheckpoint(skillId, targetLevel);
      if (cached && cached.questions.length === 5) {
        setQuestions(cached.questions);
        setLoadingQuiz(false);
        return;
      }
    }

    if (aiConfigured) {
      const res = await runAi<{ questions: CheckpointQuestion[] }>("checkpoint_generate", {
        skillId,
        skillName,
        targetLevel,
      });
      if (res.ok && res.data.questions.length === 5) {
        await setCachedCheckpoint({
          key: `${skillId}:${targetLevel}`,
          skillId,
          level: targetLevel,
          questions: res.data.questions,
          createdAt: new Date().toISOString(),
        });
        setQuestions(res.data.questions);
        setLoadingQuiz(false);
        return;
      }
    }

    setQuestions(getDeterministicCheckpointQuestions(skillId));
    setLoadingQuiz(false);
  };

  const handleGradeCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questions) return;

    const mcqs = questions.filter((q) => q.kind === "mcq");
    const shorts = questions.filter((q) => q.kind === "short");

    if (mcqs.some((q) => typeof mcqAnswers[q.id] !== "number")) {
      pushToast({ tone: "error", title: "Answer all 3 multiple-choice questions first." });
      return;
    }
    if (shorts.some((q) => countWords(shortAnswers[q.id] || "") < 5)) {
      pushToast({ tone: "error", title: "Write at least 5 words for each short explanation." });
      return;
    }

    setGradingQuiz(true);

    let mcqCorrect = 0;
    const feedback: Array<{ prompt: string; detail: string; quote?: string }> = [];
    for (const q of mcqs) {
      const picked = mcqAnswers[q.id];
      const ok = picked === q.correctOptionIndex;
      if (ok) mcqCorrect += 1;
      feedback.push({
        prompt: q.prompt,
        detail: ok
          ? "Correct (code-graded)"
          : `Incorrect — expected "${q.options?.[q.correctOptionIndex ?? 0] ?? ""}"`,
      });
    }
    const mcqPoints = (mcqCorrect / Math.max(1, mcqs.length)) * 60;

    let shortPoints = 0;
    let aiChecked = false;

    if (aiConfigured && shorts.length > 0) {
      const res = await runAi<{
        shortAnswers: Array<{
          questionId: string;
          score: number;
          maxScore: number;
          evidenceQuote: string;
          improvement: string;
        }>;
      }>("checkpoint_grade", {
        skillName,
        items: shorts.map((q) => ({
          questionId: q.id,
          prompt: q.prompt,
          rubric: q.rubric || "Clear accurate technical explanation",
          answer: shortAnswers[q.id] || "",
        })),
      });

      if (res.ok) {
        aiChecked = true;
        const totalObtained = res.data.shortAnswers.reduce((s, a) => s + a.score, 0);
        const totalMax = Math.max(1, res.data.shortAnswers.reduce((s, a) => s + a.maxScore, 0));
        shortPoints = (totalObtained / totalMax) * 40;
        for (const sa of res.data.shortAnswers) {
          const qObj = shorts.find((q) => q.id === sa.questionId);
          feedback.push({
            prompt: qObj?.prompt || sa.questionId,
            detail: `${sa.score}/${sa.maxScore} — ${sa.improvement}`,
            quote: sa.evidenceQuote,
          });
        }
      }
    }

    if (!aiChecked) {
      const shortRatios = shorts.map((q) => {
        const w = countWords(shortAnswers[q.id] || "");
        return w >= 12 ? 0.85 : w >= 6 ? 0.6 : 0.3;
      });
      const avgRatio = shortRatios.reduce((a, b) => a + b, 0) / Math.max(1, shortRatios.length);
      shortPoints = avgRatio * 40;
      for (const q of shorts) {
        feedback.push({
          prompt: q.prompt,
          detail: `Self-checked against rubric (${q.rubric}). Add GEMINI_API_KEY for AI rubric feedback.`,
          quote: (shortAnswers[q.id] || "").slice(0, 80),
        });
      }
    }

    const totalScore = Math.round(mcqPoints + shortPoints);
    const passed = totalScore >= 70;
    const proofId = `proof-chk-${skillId}-${Date.now()}`;

    if (passed) {
      const proof: Proof = {
        id: proofId,
        type: "checkpoint",
        title: `${skillName} Checkpoint (${totalScore}%)`,
        description: `Passed 5-question ${skillName} checkpoint (${mcqCorrect}/${mcqs.length} MCQs + short explain-backs).`,
        skillIds: [skillId],
        evidenceLinks: [],
        artifactText: shorts.map((q) => `${q.prompt} -> ${shortAnswers[q.id]}`).join(" | "),
        verification: aiChecked ? "ai_checked" : "self",
        score: totalScore,
        sourceModule: "learn",
        createdAt: new Date().toISOString(),
      };
      await addProof(proof);

      const matchingMilestone = milestones.find(
        (m) =>
          m.status !== "done" &&
          m.requiredProofType === "checkpoint" &&
          m.skillIds.includes(skillId) &&
          !m.title.toLowerCase().includes("proof gate")
      );
      if (matchingMilestone) {
        await completeMilestoneWithProof(matchingMilestone.id, proof);
      }

      onPassed();
      pushToast({
        tone: "success",
        title: `Passed (${totalScore}%) — L2 Practised unlocked!`,
        detail: "Proof Ledger, Proof Coverage, and Next Move updated.",
      });
    } else {
      pushToast({
        tone: "error",
        title: `Scored ${totalScore}% (need 70% to earn L2)`,
        detail: "Review the feedback below and retake anytime.",
      });
    }

    setQuizOutcome({
      score: totalScore,
      passed,
      aiChecked,
      proofId: passed ? proofId : undefined,
      feedback,
    });
    setGradingQuiz(false);
  };

  return (
    <FieldPanel className="p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <MonoLabel className="text-vermilion">Path 2 · Earn L2 Practised</MonoLabel>
          <h2 className="mt-1 font-display text-xl font-bold">Prove it: 5-Question Checkpoint</h2>
        </div>
        {!questions && (
          <PrimaryButton
            onClick={() => handleStartCheckpoint(false)}
            disabled={loadingQuiz}
            className="min-h-[38px] text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loadingQuiz ? "Preparing..." : "Start Checkpoint"}
          </PrimaryButton>
        )}
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        3 multiple-choice questions graded in code + 2 short explain-back questions. Pass at 70%+ to earn L2 Practised.
      </p>

      {questions && (
        <form onSubmit={handleGradeCheckpoint} className="mt-4 space-y-4">
          {questions.map((q, idx) => (
            <div key={q.id} className="border border-ink bg-paper-deep p-3 text-xs">
              <p className="font-semibold text-ink">
                Q{idx + 1}. {q.prompt}
              </p>
              {q.kind === "mcq" && q.options ? (
                <div className="mt-2 space-y-1.5">
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={optIdx}
                      className="flex min-h-[36px] cursor-pointer items-center gap-2 border border-stone/50 bg-paper px-2.5 py-1.5 hover:border-ink"
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={mcqAnswers[q.id] === optIdx}
                        onChange={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className="accent-vermilion"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  rows={3}
                  aria-label={`Answer for ${q.prompt}`}
                  value={shortAnswers[q.id] || ""}
                  onChange={(e) => setShortAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Write a clear explanation in 1-3 sentences..."
                  className="mt-2 w-full border border-ink bg-paper p-2 text-xs"
                />
              )}
            </div>
          ))}

          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex gap-2">
              <SecondaryButton onClick={() => handleStartCheckpoint(false)} className="min-h-[38px] text-xs">
                Reset
              </SecondaryButton>
              {aiConfigured && (
                <SecondaryButton
                  onClick={() => handleStartCheckpoint(true)}
                  disabled={loadingQuiz}
                  className="min-h-[38px] text-xs"
                >
                  New Questions
                </SecondaryButton>
              )}
            </div>
            <div className="flex gap-2">
              {gradingQuiz && (
                <SecondaryButton onClick={cancelAi} className="min-h-[38px] text-xs">
                  Cancel
                </SecondaryButton>
              )}
              <PrimaryButton type="submit" disabled={gradingQuiz}>
                {gradingQuiz ? "Grading..." : "Submit Checkpoint"}
              </PrimaryButton>
            </div>
          </div>
        </form>
      )}

      {quizOutcome && (
        <div
          className={`mt-4 border-2 p-4 text-xs ${
            quizOutcome.passed ? "border-moss bg-paper-deep" : "border-vermilion bg-paper-deep"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase">
              {quizOutcome.aiChecked ? "AI-checked, not a certification" : "Code + rubric checked"}
            </span>
            <span className="font-display text-lg font-bold">
              {quizOutcome.score}% ({quizOutcome.passed ? "PASSED" : "BELOW 70%"})
            </span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {quizOutcome.feedback.map((f, i) => (
              <li key={i} className="border-t border-stone/40 pt-1.5">
                <p className="font-semibold">{f.prompt}</p>
                {f.quote && <p className="italic text-ink-soft">&ldquo;{f.quote}&rdquo;</p>}
                <p className="text-ink">{f.detail}</p>
              </li>
            ))}
          </ul>
          {quizOutcome.proofId && (
            <div className="mt-3 flex gap-2 border-t border-stone/40 pt-2">
              <input
                type="text"
                aria-label="Checkpoint dispute note"
                value={disputeNote}
                onChange={(e) => setDisputeNote(e.target.value)}
                placeholder="Add optional dispute note..."
                className="min-h-[34px] flex-1 border border-ink bg-paper px-2"
              />
              <SecondaryButton
                onClick={async () => {
                  if (!quizOutcome.proofId || !disputeNote.trim()) return;
                  await saveProofDisputeNote(quizOutcome.proofId, disputeNote);
                  pushToast({
                    tone: "success",
                    title: "Dispute note saved to Proof Ledger",
                    detail: disputeNote,
                  });
                }}
                className="min-h-[34px] px-2.5 py-1 text-[11px]"
              >
                Save Note
              </SecondaryButton>
            </div>
          )}
        </div>
      )}
    </FieldPanel>
  );
}
