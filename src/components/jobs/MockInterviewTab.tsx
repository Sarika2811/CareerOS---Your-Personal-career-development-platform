"use client";

import React, { useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import {
  buildFallbackInterviewQuestions,
  computeInterviewOverallScore,
} from "@/lib/engines/interview";
import { addProof, saveInterviewSession } from "@/lib/db/repositories/careerosRepo";
import type {
  InterviewQuestionItem,
  InterviewSession,
  Proof,
  RoleBlueprint,
} from "@/lib/types/domain";
import type { AiClientResponse } from "@/lib/ai/client";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface MockInterviewTabProps {
  blueprint: RoleBlueprint;
  proofs: Proof[];
  aiConfigured: boolean;
  runAi: <T>(task: "interview_next" | "interview_score", input: unknown) => Promise<AiClientResponse<T>>;
}

export function MockInterviewTab({
  blueprint,
  proofs,
  aiConfigured,
  runAi,
}: MockInterviewTabProps) {
  const { pushToast } = useToast();
  const [activeInterview, setActiveInterview] = useState<InterviewSession | null>(null);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [interviewAnswer, setInterviewAnswer] = useState("");
  const [startingInterview, setStartingInterview] = useState(false);
  const [scoringAnswer, setScoringAnswer] = useState(false);

  const handleStartInterview = async () => {
    setStartingInterview(true);
    let questions: InterviewQuestionItem[] = [];

    if (aiConfigured) {
      const res = await runAi<{ questions: InterviewQuestionItem[] }>("interview_next", {
        roleName: blueprint.name,
        interviewTopics: blueprint.interviewTopics,
        proofs: proofs.slice(0, 8).map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          skillIds: p.skillIds,
        })),
      });
      if (res.ok) questions = res.data.questions;
    }

    if (questions.length === 0) {
      questions = buildFallbackInterviewQuestions(blueprint, proofs);
    }

    const session: InterviewSession = {
      id: `int-${Date.now()}`,
      roleId: blueprint.id,
      questions,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    await saveInterviewSession(session);
    setActiveInterview(session);
    setCurrentQIdx(0);
    setInterviewAnswer("");
    setStartingInterview(false);
  };

  const handleSubmitInterviewAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInterview || interviewAnswer.trim().length < 10) return;

    const q = activeInterview.questions[currentQIdx];
    setScoringAnswer(true);

    let scores = { clarity: 7, depth: 7, correctness: 7, evidence: 7 };
    let feedback = "Recorded answer. Cite specific files, functions, or metrics for stronger evidence.";

    if (aiConfigured) {
      const res = await runAi<{
        clarity: number;
        depth: number;
        correctness: number;
        evidence: number;
        feedback: string;
      }>("interview_score", {
        question: q.question,
        answer: interviewAnswer.trim(),
        targetSkillId: q.targetSkillId,
      });
      if (res.ok) {
        scores = {
          clarity: res.data.clarity,
          depth: res.data.depth,
          correctness: res.data.correctness,
          evidence: res.data.evidence,
        };
        feedback = res.data.feedback;
      }
    }

    const updatedQs = activeInterview.questions.map((item, idx) =>
      idx === currentQIdx
        ? { ...item, answer: interviewAnswer.trim(), scores, feedback }
        : item
    );

    const isLast = currentQIdx + 1 >= updatedQs.length;
    let overallScore: number | undefined;
    let proofId: string | undefined;

    if (isLast) {
      overallScore = computeInterviewOverallScore(updatedQs);
      proofId = `proof-int-${Date.now()}`;
      const testedSkills = Array.from(
        new Set(updatedQs.map((x) => x.targetSkillId).filter(Boolean) as string[])
      );

      await addProof({
        id: proofId,
        type: "interview_practice",
        title: `Defend Your Proof: ${blueprint.name} (${overallScore}%)`,
        description: `Completed ${updatedQs.length}-question mock interview grounded in proofs & role fundamentals.`,
        skillIds: testedSkills.length > 0 ? testedSkills : [blueprint.skills[0].skillId],
        evidenceLinks: [],
        artifactText: updatedQs.map((x) => `${x.question} -> ${x.answer}`).join(" | "),
        verification: aiConfigured ? "ai_checked" : "self",
        score: overallScore,
        sourceModule: "jobs",
        createdAt: new Date().toISOString(),
      });
    }

    const updatedSession: InterviewSession = {
      ...activeInterview,
      questions: updatedQs,
      status: isLast ? "completed" : "active",
      overallScore,
      proofId,
    };
    await saveInterviewSession(updatedSession);
    setActiveInterview(updatedSession);
    setInterviewAnswer("");
    setScoringAnswer(false);
    if (!isLast) {
      setCurrentQIdx((i) => i + 1);
    } else {
      pushToast({
        tone: "success",
        title: `Mock Interview Complete (${overallScore}%)`,
        detail: "Saved interview_practice proof to your Proof Ledger.",
      });
    }
  };

  return (
    <FieldPanel className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone/40 pb-3">
        <div>
          <MonoLabel>Defend Your Proof · {blueprint.name}</MonoLabel>
          <h2 className="font-display text-2xl font-bold">8-Question Grounded Mock Interview</h2>
          <p className="mt-1 text-xs text-ink-soft">
            3 questions from your own proofs/projects + 3 role fundamentals + 2 behavioural. Scoring 75%+ alongside an L3 proof elevates skills to L4 Demonstrated.
          </p>
        </div>
        {!activeInterview && (
          <PrimaryButton onClick={handleStartInterview} disabled={startingInterview}>
            <Sparkles className="h-4 w-4" />
            {startingInterview ? "Generating Questions..." : "Start Mock Interview"}
          </PrimaryButton>
        )}
      </div>

      {activeInterview && activeInterview.status === "active" && (
        <form onSubmit={handleSubmitInterviewAnswer} className="space-y-3">
          <div className="flex items-center justify-between font-mono text-xs text-ink-soft">
            <span>
              Question {currentQIdx + 1} of {activeInterview.questions.length} ·{" "}
              {activeInterview.questions[currentQIdx].source.toUpperCase()}
            </span>
          </div>
          <div className="border border-ink bg-paper-deep p-4">
            <p className="font-display text-lg font-bold">
              {activeInterview.questions[currentQIdx].question}
            </p>
          </div>
          <textarea
            rows={5}
            aria-label="Mock interview answer"
            value={interviewAnswer}
            onChange={(e) => setInterviewAnswer(e.target.value)}
            placeholder="Explain clearly, referencing real code, decisions, or outcomes..."
            className="w-full border border-ink bg-paper p-3 text-sm"
          />
          <div className="flex justify-end">
            <PrimaryButton type="submit" disabled={scoringAnswer || interviewAnswer.trim().length < 10}>
              {scoringAnswer ? "Scoring..." : "Submit Answer & Next"}
            </PrimaryButton>
          </div>
        </form>
      )}

      {activeInterview && activeInterview.status === "completed" && (
        <div className="space-y-3">
          <div className="border-2 border-moss bg-paper-deep p-4">
            <p className="font-mono text-xs uppercase text-moss">
              <CheckCircle2 className="mr-1 inline h-4 w-4" /> Interview Practice Proof Recorded
            </p>
            <p className="mt-1 font-display text-2xl font-bold">
              Overall Score: {activeInterview.overallScore}%
            </p>
          </div>
          {activeInterview.questions.map((q, i) => (
            <div key={q.id} className="border border-ink bg-paper p-3 text-xs">
              <p className="font-semibold">
                Q{i + 1} ({q.source}): {q.question}
              </p>
              <p className="mt-1 text-ink-soft">{q.feedback}</p>
            </div>
          ))}
          <SecondaryButton onClick={() => setActiveInterview(null)}>
            Start Another Session
          </SecondaryButton>
        </div>
      )}
    </FieldPanel>
  );
}
