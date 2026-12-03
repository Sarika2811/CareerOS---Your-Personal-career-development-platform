"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, Search, Sparkles } from "lucide-react";
import {
  SKILL_MAP,
  buildHonestSearchLinks,
  getResourcesForSkill,
  getSkillName,
} from "@/lib/data/catalog";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import { countWords } from "@/lib/engines/skillLevels";
import { getDeterministicCheckpointQuestions } from "@/lib/engines/checkpointFallback";
import {
  addProof,
  completeMilestoneWithProof,
  getCachedCheckpoint,
  saveProofDisputeNote,
  setCachedCheckpoint,
} from "@/lib/db/repositories/careerosRepo";
import type { CheckpointQuestion, Proof } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  ProofStamp,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function SkillDockPage() {
  const params = useParams<{ skillId: string }>();
  const skillId = params.skillId;
  const skill = SKILL_MAP.get(skillId);

  const state = useCareerOSState();
  const health = useHealthStatus();
  const { run: runAi, cancel: cancelAi } = useCancellableAi(`/learn/skill/${skillId}`);
  const { pushToast } = useToast();

  // Log Learning (L1)
  const [lessonTitle, setLessonTitle] = useState(
    skill ? `${skill.name} study notes` : "Study notes"
  );
  const [lessonNotes, setLessonNotes] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);

  // Checkpoint (L2)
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
  const [justStamped, setJustStamped] = useState(false);

  if (!state.hydrated) return <PageSkeleton title="Loading Skill Dock" />;

  if (!skill) {
    return (
      <FieldPanel className="p-6">
        <p className="font-semibold">Skill not found in taxonomy.</p>
        <Link href="/learn" className="mt-3 inline-block">
          <SecondaryButton>Back to Learn &amp; Upskill</SecondaryButton>
        </Link>
      </FieldPanel>
    );
  }

  const skillState = state.skillStates[skill.id];
  const currentLevel = skillState?.level ?? 0;
  const bpSkill = state.activeBlueprint?.skills.find((s) => s.skillId === skill.id);
  const budget = state.profile?.constraints.budget ?? "flexible";
  const curatedResources = getResourcesForSkill(skill.id, budget);
  const searchLinks = buildHonestSearchLinks(skill.name);
  const lessonWords = countWords(lessonNotes);

  const handleLogLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lessonWords < 20) {
      pushToast({
        tone: "error",
        title: "Need at least 20 words",
        detail: `Explain what you actually learned in 20+ words (currently ${lessonWords}).`,
      });
      return;
    }

    setSavingLesson(true);
    try {
      await addProof({
        id: `proof-lesson-${skill.id}-${Date.now()}`,
        type: "lesson",
        title: lessonTitle.trim() || `${skill.name} notes`,
        description: `Logged L1 learning reflection for ${skill.name}.`,
        skillIds: [skill.id],
        evidenceLinks: [],
        artifactText: lessonNotes.trim(),
        verification: "self",
        sourceModule: "learn",
        createdAt: new Date().toISOString(),
      });
      setLessonNotes("");
      setJustStamped(true);
      pushToast({
        tone: "success",
        title: "L1 Lesson Proof recorded",
        detail: `${skill.name} proof added to your ledger.`,
      });
    } finally {
      setSavingLesson(false);
    }
  };

  const handleStartCheckpoint = async (forceRefresh = false) => {
    setLoadingQuiz(true);
    setQuizOutcome(null);
    setMcqAnswers({});
    setShortAnswers({});

    const targetLevel = bpSkill?.requiredLevel ?? 2;
    if (!forceRefresh) {
      const cached = await getCachedCheckpoint(skill.id, targetLevel);
      if (cached && cached.questions.length === 5) {
        setQuestions(cached.questions);
        setLoadingQuiz(false);
        return;
      }
    }

    if (health?.aiConfigured) {
      const res = await runAi<{ questions: CheckpointQuestion[] }>(
        "checkpoint_generate",
        { skillId: skill.id, skillName: skill.name, targetLevel }
      );
      if (res.ok && res.data.questions.length === 5) {
        await setCachedCheckpoint({
          key: `${skill.id}:${targetLevel}`,
          skillId: skill.id,
          level: targetLevel,
          questions: res.data.questions,
          createdAt: new Date().toISOString(),
        });
        setQuestions(res.data.questions);
        setLoadingQuiz(false);
        return;
      }
    }

    setQuestions(getDeterministicCheckpointQuestions(skill.id));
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

    // Grade 3 MCQs strictly in deterministic code (each worth 20 pts -> 60 pts total)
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

    // Grade 2 short answers via Gemini when available (worth 40 pts total), or rubric length check fallback
    let shortPoints = 0;
    let aiChecked = false;

    if (health?.aiConfigured && shorts.length > 0) {
      const res = await runAi<{
        shortAnswers: Array<{
          questionId: string;
          score: number;
          maxScore: number;
          evidenceQuote: string;
          improvement: string;
        }>;
      }>(
        "checkpoint_grade",
        {
          skillName: skill.name,
          items: shorts.map((q) => ({
            questionId: q.id,
            prompt: q.prompt,
            rubric: q.rubric || "Clear accurate technical explanation",
            answer: shortAnswers[q.id] || "",
          })),
        }
      );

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
      // Honest offline/no-key rubric evaluation based on explanation depth (only reaches 70%+ if MCQs are strong + thoughtful explanation)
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
    const proofId = `proof-chk-${skill.id}-${Date.now()}`;

    if (passed) {
      const proof: Proof = {
        id: proofId,
        type: "checkpoint",
        title: `${skill.name} Checkpoint (${totalScore}%)`,
        description: `Passed 5-question ${skill.name} checkpoint (${mcqCorrect}/${mcqs.length} MCQs + short explain-backs).`,
        skillIds: [skill.id],
        evidenceLinks: [],
        artifactText: shorts.map((q) => `${q.prompt} -> ${shortAnswers[q.id]}`).join(" | "),
        verification: aiChecked ? "ai_checked" : "self",
        score: totalScore,
        sourceModule: "learn",
        createdAt: new Date().toISOString(),
      };
      await addProof(proof);

      // Auto-satisfy open checkpoint milestone for this skill if one exists
      const matchingMilestone = state.milestones.find(
        (m) =>
          m.status !== "done" &&
          m.requiredProofType === "checkpoint" &&
          m.skillIds.includes(skill.id) &&
          !m.title.toLowerCase().includes("proof gate")
      );
      if (matchingMilestone) {
        await completeMilestoneWithProof(matchingMilestone.id, proof);
      }

      setJustStamped(true);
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
    <div className="space-y-6">
      <Link
        href="/learn"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-soft hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Skill Gap Map
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink pb-4">
        <div>
          <MonoLabel>Skill Dock · {skill.family}</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">{skill.name}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">{skill.description}</p>
          {bpSkill && (
            <p className="mt-2 font-mono text-xs text-lake">
              For {state.activeBlueprint?.name}: {bpSkill.category.toUpperCase()} · Weight {bpSkill.weight} · Target L{bpSkill.requiredLevel}
              {bpSkill.prerequisites.length > 0
                ? ` · Prerequisites: ${bpSkill.prerequisites.map(getSkillName).join(", ")}`
                : ""}
            </p>
          )}
        </div>
        <div className="pt-1">
          <ProofStamp level={currentLevel} animate={justStamped} />
        </div>
      </div>

      {/* Curated Resources + Honest Search Links */}
      <FieldPanel className="p-5" deep>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-2.5">
          <MonoLabel>Curated Resources (Budget filter: {budget})</MonoLabel>
          <span className="font-mono text-[11px] text-ink-soft">Verified official &amp; free links only</span>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {curatedResources.map((r) => (
            <a
              key={r.id}
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 border border-ink bg-paper p-3 text-sm hover:bg-paper-deep"
            >
              <div>
                <p className="font-semibold text-ink">{r.title}</p>
                <p className="font-mono text-[11px] text-ink-soft">
                  {r.provider} · {r.type} · {r.cost} · ~{r.hours}h
                </p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-vermilion" />
            </a>
          ))}

          {searchLinks.map((sl) => (
            <a
              key={sl.url}
              href={sl.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 border border-dashed border-ink bg-paper p-3 text-sm hover:bg-paper-deep"
            >
              <div>
                <span className="font-mono text-[10px] uppercase text-lake">{sl.kind}</span>
                <p className="font-semibold text-ink">{sl.label}</p>
              </div>
              <Search className="h-4 w-4 shrink-0 text-lake" />
            </a>
          ))}
        </div>
      </FieldPanel>

      {/* Two Paths: Log Learning (L1) & Prove It Checkpoint (L2) */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* L1 Log Learning */}
        <FieldPanel className="p-5">
          <MonoLabel>Path 1 · Earn L1 Learned</MonoLabel>
          <h2 className="mt-1 font-display text-xl font-bold">Log what you learned (20+ words)</h2>
          <p className="mt-1 text-xs text-ink-soft">
            Writing a concrete 20+ word explanation of what you studied creates an L1 lesson proof.
          </p>

          <form onSubmit={handleLogLesson} className="mt-4 space-y-3">
            <label className="block text-xs">
              <span className="font-semibold">Topic title</span>
              <input
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-3"
              />
            </label>
            <label className="block text-xs">
              <div className="flex justify-between">
                <span className="font-semibold">Explanation in your own words</span>
                <span className={`font-mono ${lessonWords >= 20 ? "text-moss" : "text-ink-soft"}`}>
                  {lessonWords}/20 words
                </span>
              </div>
              <textarea
                rows={4}
                value={lessonNotes}
                onChange={(e) => setLessonNotes(e.target.value)}
                placeholder={`Explain what ${skill.name} solves, a key syntax/pattern, or a mistake you fixed...`}
                className="mt-1 w-full border border-ink bg-paper p-2.5 text-sm"
              />
            </label>
            <SecondaryButton type="submit" disabled={savingLesson} className="w-full">
              {savingLesson ? "Saving..." : "Record L1 Lesson Proof"}
            </SecondaryButton>
          </form>
        </FieldPanel>

        {/* L2 Prove It Checkpoint */}
        <FieldPanel className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <MonoLabel className="text-vermilion">Path 2 · Earn L2 Practised</MonoLabel>
              <h2 className="mt-1 font-display text-xl font-bold">Prove it: 5-Question Checkpoint</h2>
            </div>
            {!questions && (
              <PrimaryButton onClick={() => handleStartCheckpoint(false)} disabled={loadingQuiz} className="min-h-[38px] text-xs">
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
                      value={shortAnswers[q.id] || ""}
                      onChange={(e) =>
                        setShortAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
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
                  {health?.aiConfigured && (
                    <SecondaryButton onClick={() => handleStartCheckpoint(true)} disabled={loadingQuiz} className="min-h-[38px] text-xs">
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
                    value={disputeNote}
                    onChange={(e) => setDisputeNote(e.target.value)}
                    placeholder="Add optional dispute note..."
                    className="min-h-[34px] flex-1 border border-ink bg-paper px-2"
                  />
                  <SecondaryButton
                    onClick={async () => {
                      if (!quizOutcome.proofId || !disputeNote.trim()) return;
                      await saveProofDisputeNote(quizOutcome.proofId, disputeNote);
                      pushToast({ tone: "success", title: "Dispute note saved to Proof Ledger", detail: disputeNote });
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
      </div>

      {/* Existing Proofs for this skill */}
      {skillState && skillState.proofIds.length > 0 && (
        <FieldPanel className="p-4">
          <MonoLabel>Recorded Evidence for {skill.name}</MonoLabel>
          <ul className="mt-2 space-y-1.5 text-xs">
            {state.proofs
              .filter((p) => p.skillIds.includes(skill.id))
              .map((p) => (
                <li key={p.id} className="flex items-center justify-between border-b border-stone/30 py-1.5">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 text-moss" /> [{p.type}] {p.title}
                  </span>
                  <span className="font-mono text-ink-soft">{p.createdAt.slice(0, 10)}</span>
                </li>
              ))}
          </ul>
        </FieldPanel>
      )}
    </div>
  );
}
