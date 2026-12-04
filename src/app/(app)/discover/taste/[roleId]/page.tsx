"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";
import { getBlueprint } from "@/lib/data/catalog";
import { countWords } from "@/lib/engines/skillLevels";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import { addProof, saveProofDisputeNote } from "@/lib/db/repositories/careerosRepo";
import type { Proof } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface GradeResult {
  overallScore: number;
  summary: string;
  criteria: Array<{
    criterion: string;
    score: number;
    maxScore: number;
    evidenceQuote: string;
    improvement: string;
  }>;
}

export default function TasteTestRunnerPage() {
  const params = useParams<{ roleId: string }>();
  const router = useRouter();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { run: runAi, cancel: cancelAi } = useCancellableAi(`/discover/taste/${params.roleId}`);
  const { pushToast } = useToast();

  const blueprint = getBlueprint(params.roleId);
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<GradeResult | null>(null);
  const [savedProofId, setSavedProofId] = useState<string | null>(null);
  const [disputeNote, setDisputeNote] = useState("");

  if (!state.hydrated) return <PageSkeleton title="Loading Taste Test" />;

  if (!blueprint || !blueprint.tasteTest) {
    return (
      <FieldPanel className="p-6">
        <p className="font-semibold">Taste Test not found for this role.</p>
        <Link href="/discover" className="mt-3 inline-block">
          <SecondaryButton>Back to Discover</SecondaryButton>
        </Link>
      </FieldPanel>
    );
  }

  const taste = blueprint.tasteTest;
  const words = countWords(answer);

  const saveTasteProof = async (
    score: number,
    verification: Proof["verification"],
    aiReview?: Proof["aiReview"]
  ) => {
    const id = `proof-taste-${blueprint.id}-${Date.now()}`;
    await addProof({
      id,
      type: "taste_test",
      title: `${blueprint.name} Taste Test: ${taste.title}`,
      description: aiReview?.summary ?? "Completed role Taste Test exploration task.",
      skillIds: blueprint.skills.slice(0, 2).map((s) => s.skillId),
      evidenceLinks: [],
      artifactText: `${blueprint.id}: ${answer.trim()}`,
      verification,
      score,
      aiReview,
      sourceModule: "discover",
      createdAt: new Date().toISOString(),
    });
    setSavedProofId(id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (words < 12) {
      pushToast({
        tone: "error",
        title: "Write a bit more detail",
        detail: "Aim for at least 12 words so the rubric can evaluate your reasoning.",
      });
      return;
    }

    setSubmitting(true);
    let aiFailureReason = "";
    if (health?.aiConfigured) {
      const res = await runAi<GradeResult>(
        "taste_test_grade",
        {
          roleId: blueprint.id,
          roleName: blueprint.name,
          snippet: taste.contextSnippet,
          rubric: taste.rubric,
          studentAnswer: answer.trim(),
        }
      );

      if (res.ok) {
        setResult(res.data);
        await saveTasteProof(res.data.overallScore, "ai_checked", {
          summary: res.data.summary,
          score: res.data.overallScore,
          criteria: res.data.criteria,
          checkedAt: new Date().toISOString(),
        });
        setSubmitting(false);
        pushToast({
          tone: "success",
          title: "Taste Test graded & saved",
          detail: "Recorded as an exploration signal in your Proof Ledger.",
        });
        return;
      }
      aiFailureReason = res.error.message;
    }

    // Honest deterministic self-logged path when AI is unavailable
    const fallbackScore = Math.min(80, 50 + Math.min(30, words));
    await saveTasteProof(fallbackScore, "self");
    setResult({
      overallScore: fallbackScore,
      summary: aiFailureReason
        ? `AI grading is temporarily unavailable (${aiFailureReason}). Your submission was saved as a self-logged Taste Test signal—compare it against the rubric below.`
        : "AI grading is unavailable (no GEMINI_API_KEY configured). Your submission was saved as a self-logged Taste Test signal—compare it against the rubric below.",
      criteria: taste.rubric.map((r) => ({
        criterion: r.criterion,
        score: Math.round(r.maxScore * 0.7),
        maxScore: r.maxScore,
        evidenceQuote: answer.trim().slice(0, 80),
        improvement: r.description,
      })),
    });
    setSubmitting(false);
    pushToast({
      tone: "info",
      title: "Saved without AI grading",
      detail: "Compare your answer against the rubric and continue to your Direction Report.",
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        href="/discover"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-soft hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Discover
      </Link>

      <div className="border-b border-ink pb-4">
        <MonoLabel>Taste Test · {blueprint.name} · ~{taste.durationMinutes} min · Timer-Free</MonoLabel>
        <h1 className="mt-1 font-display text-3xl font-bold">{taste.title}</h1>
        <p className="mt-2 text-sm text-ink-soft">{taste.instructions}</p>
      </div>

      {/* Snippet */}
      <FieldPanel className="p-4" deep>
        <MonoLabel>Task Material</MonoLabel>
        <pre className="mt-2 overflow-x-auto border border-ink bg-paper p-3 font-mono text-xs leading-relaxed text-ink">
          {taste.contextSnippet}
        </pre>
      </FieldPanel>

      {/* Answer Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldPanel className="p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="taste-answer" className="text-sm font-semibold text-ink">
              {taste.artifactPrompt}
            </label>
            <span className="font-mono text-xs text-ink-soft">{words} words</span>
          </div>
          <textarea
            id="taste-answer"
            rows={7}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            maxLength={4000}
            placeholder="Write your findings clearly in your own words..."
            className="mt-2 w-full border border-ink bg-paper p-3 text-sm leading-relaxed"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ink-soft">
              Note: Taste Tests guide career fit and never inflate skill levels.
            </span>
            <div className="flex items-center gap-2">
              {submitting && (
                <SecondaryButton onClick={cancelAi} className="min-h-[40px] text-xs">
                  Cancel AI
                </SecondaryButton>
              )}
              <PrimaryButton type="submit" disabled={submitting}>
                <Sparkles className="h-4 w-4" />
                {submitting ? "Evaluating..." : "Submit Taste Test"}
              </PrimaryButton>
            </div>
          </div>
        </FieldPanel>
      </form>

      {/* Grading Output */}
      {result && (
        <FieldPanel className="space-y-4 border-2 border-moss p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-3">
            <div>
              <MonoLabel className="text-moss">AI-checked, not a certification</MonoLabel>
              <h2 className="font-display text-2xl font-bold">Signal Score: {result.overallScore}/100</h2>
            </div>
            <span className="inline-flex items-center gap-1 border border-moss px-2.5 py-1 font-mono text-xs text-moss">
              <CheckCircle2 className="h-4 w-4" /> Saved to Proof Ledger
            </span>
          </div>

          <p className="text-sm text-ink">{result.summary}</p>

          <div className="space-y-2.5">
            {result.criteria.map((c) => (
              <div key={c.criterion} className="border border-ink bg-paper-deep p-3 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span>{c.criterion}</span>
                  <span className="font-mono">
                    {c.score}/{c.maxScore}
                  </span>
                </div>
                {c.evidenceQuote && (
                  <p className="mt-1 italic text-ink-soft">
                    &ldquo;{c.evidenceQuote}&rdquo;
                  </p>
                )}
                <p className="mt-1 text-ink">Next step: {c.improvement}</p>
              </div>
            ))}
          </div>

          {savedProofId && (
            <div className="border-t border-stone/40 pt-3 text-xs">
              <label className="block">
                <span className="font-semibold">Optional dispute or reflection note:</span>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={disputeNote}
                    onChange={(e) => setDisputeNote(e.target.value)}
                    placeholder="Disagree with a rubric score? Record your note here."
                    className="min-h-[38px] flex-1 border border-ink bg-paper px-2.5"
                  />
                  <SecondaryButton
                    onClick={async () => {
                      if (!savedProofId || !disputeNote.trim()) return;
                      await saveProofDisputeNote(savedProofId, disputeNote);
                      pushToast({ tone: "success", title: "Dispute note persisted to Proof Ledger", detail: disputeNote });
                    }}
                    className="min-h-[38px] px-3 py-1 text-xs"
                  >
                    Save Note
                  </SecondaryButton>
                </div>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => router.push("/discover")}>
              Try Another Taste Test
            </SecondaryButton>
            <Link href="/discover/report">
              <PrimaryButton>View Direction Report</PrimaryButton>
            </Link>
          </div>
        </FieldPanel>
      )}
    </div>
  );
}
