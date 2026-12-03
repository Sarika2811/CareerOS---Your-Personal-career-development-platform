"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, HelpCircle, Sparkles, Compass } from "lucide-react";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import { loadSampleStudent } from "@/lib/db/repositories/careerosRepo";
import { getSkillName } from "@/lib/data/catalog";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  ProofStamp,
  SecondaryButton,
  TopoBackground,
} from "@/components/ui/FieldAtlas";

export default function TodayPage() {
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { run: runAi, cancel: cancelAi } = useCancellableAi("/today");
  const [showWhy, setShowWhy] = useState(false);
  const [aiRationale, setAiRationale] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  if (!state.hydrated) {
    return <PageSkeleton title="Loading Today command center" />;
  }

  if (!state.profile) {
    return (
      <FieldPanel className="relative overflow-hidden p-8" deep>
        <TopoBackground />
        <div className="relative max-w-xl space-y-4">
          <MonoLabel>Today · Empty Ledger</MonoLabel>
          <h1 className="font-display text-3xl font-bold">Your field journal is blank</h1>
          <p className="text-sm text-ink-soft">
            Complete the 3-minute intake wizard to map your starting skills and constraints, or load the sample student (&ldquo;Aarav, SAMPLE&rdquo;) to inspect a connected career system right away.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/start">
              <PrimaryButton>
                Start Intake <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
            </Link>
            <SecondaryButton onClick={() => loadSampleStudent()}>
              <Sparkles className="h-4 w-4 text-vermilion" /> Try with a sample student
            </SecondaryButton>
          </div>
        </div>
      </FieldPanel>
    );
  }

  const nm = state.nextMove.top;
  const openMilestones = state.milestones.filter((m) => m.status !== "done").slice(0, 4);
  const recentProofs = [...state.proofs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const pct = state.coverage?.percentage ?? 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const handleExplainAi = async () => {
    if (!nm) return;
    setLoadingAi(true);
    const res = await runAi<{ rationale: string }>("next_move_explain", { candidate: nm });
    setLoadingAi(false);
    if (res.ok) setAiRationale(res.data.rationale);
    else setAiRationale(`AI unavailable: ${res.error.message}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Today · {state.profile.name}</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">
            {state.activeBlueprint
              ? `${state.activeBlueprint.name} Expedition`
              : "Choose your primary goal"}
          </h1>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-ink-soft">
          <span>{state.profile.constraints.hoursPerWeek}h/wk pace</span>
          <span>·</span>
          <span>Target {state.profile.constraints.targetDate}</span>
        </div>
      </div>

      {/* Asymmetrical Map Sheet: Dominant Next Move + Proof Coverage Ring */}
      <div className="grid gap-5 lg:grid-cols-12">
        <FieldPanel className="relative overflow-hidden p-6 lg:col-span-8">
          <TopoBackground />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <MonoLabel className="text-vermilion">One Next Move (Deterministic)</MonoLabel>
              {nm && (
                <span className="border border-ink bg-paper-deep px-2 py-0.5 font-mono text-[11px]">
                  Priority {nm.priority} · ~{nm.effortHours}h
                  {nm.splitIntoSessions ? " (split into sessions)" : ""}
                </span>
              )}
            </div>

            {nm ? (
              <div className="mt-3 space-y-4">
                <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                  {nm.title}
                </h2>
                <p className="max-w-[65ch] text-sm text-ink-soft">{nm.summary}</p>
                {nm.splitIntoSessions && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-mono text-[11px] uppercase text-lake">
                      Suggested split:
                    </span>
                    {Array.from({ length: Math.min(4, Math.max(2, Math.ceil(nm.effortHours / 2))) }).map(
                      (_, idx) => (
                        <span
                          key={idx}
                          className="border border-lake/50 bg-paper-deep px-2 py-0.5 font-mono text-[11px]"
                        >
                          Session {idx + 1} (~{Math.max(1, Math.round(nm.effortHours / Math.min(4, Math.max(2, Math.ceil(nm.effortHours / 2)))))}h)
                        </span>
                      )
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <Link href={nm.actionHref}>
                    <PrimaryButton>
                      {nm.actionLabel} <ArrowRight className="h-4 w-4" />
                    </PrimaryButton>
                  </Link>
                  <SecondaryButton
                    onClick={() => setShowWhy((v) => !v)}
                    aria-expanded={showWhy}
                    className="min-h-[44px]"
                  >
                    <HelpCircle className="h-4 w-4 text-lake" />
                    Why this?
                  </SecondaryButton>
                </div>

                {showWhy && (
                  <div className="border border-ink bg-paper-deep p-4 text-xs">
                    <MonoLabel>Factor Breakdown</MonoLabel>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <div className="border border-stone/50 bg-paper p-2">
                        <div className="text-ink-soft">Weight</div>
                        <div className="font-mono text-sm font-bold">{nm.factors.skillWeight}</div>
                      </div>
                      <div className="border border-stone/50 bg-paper p-2">
                        <div className="text-ink-soft">Unlocks</div>
                        <div className="font-mono text-sm font-bold">+{nm.factors.unlocks}</div>
                      </div>
                      <div className="border border-stone/50 bg-paper p-2">
                        <div className="text-ink-soft">Gap</div>
                        <div className="font-mono text-sm font-bold">
                          {Math.round(nm.factors.gapFraction * 100)}%
                        </div>
                      </div>
                      <div className="border border-stone/50 bg-paper p-2">
                        <div className="text-ink-soft">Urgency</div>
                        <div className="font-mono text-sm font-bold">{nm.factors.urgency}x</div>
                      </div>
                      <div className="border border-stone/50 bg-paper p-2">
                        <div className="text-ink-soft">Effort</div>
                        <div className="font-mono text-sm font-bold">{nm.factors.effort}h</div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] uppercase text-ink-soft">
                        Because:
                      </span>
                      {nm.becauseIds.map((id) => (
                        <span
                          key={id}
                          className="border border-lake/50 bg-paper px-1.5 py-0.5 font-mono text-[10px] text-lake"
                        >
                          {getSkillName(id)}
                        </span>
                      ))}
                    </div>

                    {health?.aiConfigured && (
                      <div className="mt-3 border-t border-stone/40 pt-2.5">
                        {aiRationale ? (
                          <p className="text-ink">{aiRationale}</p>
                        ) : (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={handleExplainAi}
                              disabled={loadingAi}
                              className="font-mono text-[11px] font-semibold text-vermilion underline"
                            >
                              {loadingAi ? "Generating summary..." : "Ask Gemini for a 2-sentence plain rationale"}
                            </button>
                            {loadingAi && (
                              <button
                                type="button"
                                onClick={cancelAi}
                                className="font-mono text-[11px] text-ink-soft underline"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-ink-soft">
                  Pick a target role in Discover to compute your personalized Next Move and Roadmap.
                </p>
                <Link href="/discover/report">
                  <PrimaryButton>
                    <Compass className="h-4 w-4" /> View Direction Report
                  </PrimaryButton>
                </Link>
              </div>
            )}
          </div>
        </FieldPanel>

        {/* Proof Coverage Ring */}
        <FieldPanel className="flex flex-col justify-between p-6 lg:col-span-4" deep>
          <div>
            <MonoLabel>Proof Coverage</MonoLabel>
            <div className="mt-3 flex items-center gap-5">
              <svg width="124" height="124" viewBox="0 0 124 124" aria-label={`Proof coverage ${pct}%`}>
                <circle
                  cx="62"
                  cy="62"
                  r={radius}
                  fill="none"
                  stroke="#D6CCB8"
                  strokeWidth="10"
                />
                <circle
                  cx="62"
                  cy="62"
                  r={radius}
                  fill="none"
                  stroke="var(--moss)"
                  strokeWidth="10"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 62 62)"
                />
                <text
                  x="62"
                  y="66"
                  textAnchor="middle"
                  className="fill-ink font-display text-2xl font-bold"
                >
                  {pct}%
                </text>
              </svg>
              <div className="text-xs">
                <p className="font-semibold text-ink">
                  {state.activeBlueprint?.name ?? "No goal selected"}
                </p>
                <p className="mt-1 text-ink-soft">
                  {state.proofs.length} total proof(s) in ledger.
                </p>
                {state.coverage && state.coverage.weakestSkills[0] && (
                  <p className="mt-1 font-mono text-[11px] text-vermilion">
                    Top gap: {state.coverage.weakestSkills[0].name}
                  </p>
                )}
              </div>
            </div>
          </div>

          <p className="mt-4 border-t border-stone/40 pt-3 text-[11px] text-ink-soft">
            Proof Coverage measures verified evidence against this role blueprint—not hiring probability.
          </p>
        </FieldPanel>
      </div>

      {/* Trail Snapshot & Recent Proofs */}
      <div className="grid gap-5 md:grid-cols-2">
        <FieldPanel className="p-5">
          <div className="flex items-center justify-between border-b border-stone/40 pb-2.5">
            <MonoLabel>Trail Snapshot (Open Milestones)</MonoLabel>
            <Link href="/roadmap" className="font-mono text-xs font-semibold text-vermilion underline">
              Full Trail Map
            </Link>
          </div>
          {openMilestones.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">
              No open milestones yet. Generate or replan your trail in <Link href="/roadmap" className="underline">Roadmap</Link>.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-stone/40">
              {openMilestones.map((ms) => (
                <li key={ms.id} className="flex items-start justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-ink">{ms.title}</p>
                    <p className="text-xs text-ink-soft">
                      Needs {ms.requiredProofType} proof · {ms.estHours}h
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-ink-soft">{ms.dueDate}</span>
                </li>
              ))}
            </ul>
          )}
        </FieldPanel>

        <FieldPanel className="p-5">
          <div className="flex items-center justify-between border-b border-stone/40 pb-2.5">
            <MonoLabel>Last 5 Proofs Recorded</MonoLabel>
            <Link href="/ledger" className="font-mono text-xs font-semibold text-vermilion underline">
              View All ({state.proofs.length})
            </Link>
          </div>
          {recentProofs.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">
              No proofs yet. Log what you learned or take a checkpoint in <Link href="/learn" className="underline">Learn &amp; Upskill</Link>.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-stone/40">
              {recentProofs.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{p.title}</p>
                    <p className="font-mono text-[11px] text-ink-soft">
                      {p.type} · {p.skillIds.map(getSkillName).join(", ")}
                    </p>
                  </div>
                  <ProofStamp
                    level={
                      p.type === "project" || p.type === "contribution" || p.type === "competition"
                        ? 3
                        : p.type === "checkpoint"
                          ? 2
                          : 1
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </FieldPanel>
      </div>

      {/* Weekly Review Banner */}
      <FieldPanel className="flex flex-wrap items-center justify-between gap-4 p-4" deep>
        <div className="flex items-center gap-3">
          <CalendarCheck2 className="h-5 w-5 text-moss" />
          <div>
            <p className="text-sm font-semibold text-ink">5-Minute Weekly Review</p>
            <p className="text-xs text-ink-soft">
              Summarize shipped proofs, log unrecorded effort or blockers, and rebalance next week.
            </p>
          </div>
        </div>
        <Link href="/agent?tab=review">
          <SecondaryButton className="min-h-[38px] text-xs">Open Weekly Review</SecondaryButton>
        </Link>
      </FieldPanel>
    </div>
  );
}
