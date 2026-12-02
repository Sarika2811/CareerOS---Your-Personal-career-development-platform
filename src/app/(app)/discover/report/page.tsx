"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Shuffle } from "lucide-react";
import { BLUEPRINTS, getBlueprint } from "@/lib/data/catalog";
import { computeDirectionRecommendations, computePivotCost } from "@/lib/engines/direction";
import { generateRoadmap } from "@/lib/engines/scheduler";
import { replaceRoadmap, setCareerGoals } from "@/lib/db/repositories/careerosRepo";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function DirectionReportPage() {
  const router = useRouter();
  const state = useCareerOSState();
  const { pushToast } = useToast();

  const [selectedPrimary, setSelectedPrimary] = useState<string>("");
  const [selectedBackup, setSelectedBackup] = useState<string>("");
  const [pivotTargetId, setPivotTargetId] = useState<string>("full-stack-developer");
  const [savingGoal, setSavingGoal] = useState(false);

  const matches = useMemo(() => {
    if (!state.profile) return [];
    const tasteProofs = state.proofs.filter((p) => p.type === "taste_test");
    return computeDirectionRecommendations(
      state.profile,
      state.claims.map((c) => c.skillId),
      tasteProofs,
      BLUEPRINTS,
      state.skillStates
    );
  }, [state.profile, state.claims, state.proofs, state.skillStates]);

  const top3 = matches.slice(0, 3);
  const effectivePrimary = selectedPrimary || state.primaryGoal?.roleId || top3[0]?.roleId || "";
  const effectiveBackup = selectedBackup || state.backupGoal?.roleId || top3[1]?.roleId || "";

  const pivotReport = useMemo(() => {
    if (!effectivePrimary || !pivotTargetId) return null;
    return computePivotCost(effectivePrimary, pivotTargetId, state.skillStates, BLUEPRINTS);
  }, [effectivePrimary, pivotTargetId, state.skillStates]);

  if (!state.hydrated) return <PageSkeleton title="Loading Direction Report" />;

  if (!state.profile) {
    return (
      <FieldPanel className="p-6" deep>
        <MonoLabel>Direction Report</MonoLabel>
        <h1 className="mt-1 font-display text-2xl font-bold">Complete Intake first</h1>
        <p className="mt-1 text-sm text-ink-soft">
          We need your background, scenario answers, and weekly hours to score directions deterministically.
        </p>
        <Link href="/start" className="mt-4 inline-block">
          <PrimaryButton>Start 4-Step Intake</PrimaryButton>
        </Link>
      </FieldPanel>
    );
  }

  const handleCommitGoal = async () => {
    if (!effectivePrimary) return;
    const bp = getBlueprint(effectivePrimary);
    if (!bp) return;

    setSavingGoal(true);
    try {
      const targetDate = state.profile!.constraints.targetDate;
      await setCareerGoals(effectivePrimary, effectiveBackup || undefined, targetDate);
      const gen = generateRoadmap(bp, state.skillStates, {
        hoursPerWeek: state.profile!.constraints.hoursPerWeek,
        targetDate,
      });
      await replaceRoadmap(gen.legs, gen.milestones);
      pushToast({
        tone: "success",
        title: `Goal locked: ${bp.name}`,
        detail: `Generated ${gen.legs.length} trail leg(s) and ${gen.milestones.length} milestone(s).`,
      });
      router.push("/roadmap");
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 01 · Direction Report</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">Top 3 Career Matches</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Ranked deterministically: 35% scenarios + 35% Taste Test signal (redistributed if not taken yet) + 15% skill overlap + 15% time-budget fit.
          </p>
        </div>
        <Link href="/discover">
          <SecondaryButton className="min-h-[38px] text-xs">Take More Taste Tests</SecondaryButton>
        </Link>
      </div>

      {/* Top 3 Matches */}
      <div className="space-y-4">
        {top3.map((m, idx) => {
          const isPrimary = effectivePrimary === m.roleId;
          const isBackup = effectiveBackup === m.roleId;
          return (
            <FieldPanel key={m.roleId} className="p-5" deep={idx === 0}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone/40 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="border border-ink bg-paper px-2 py-0.5 font-mono text-xs font-bold">
                      #{idx + 1} MATCH
                    </span>
                    <span className="border border-stone px-2 py-0.5 font-mono text-[11px] uppercase text-ink-soft">
                      Confidence: {m.confidence}
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-bold">{m.roleName}</h2>
                </div>

                <div className="text-right">
                  <div className="font-display text-3xl font-bold text-vermilion">{m.score}</div>
                  <MonoLabel>Fit Score / 100</MonoLabel>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
                <div>
                  <MonoLabel className="text-moss">Why it fits your signals</MonoLabel>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink">
                    {m.whyMatches.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <MonoLabel>What a normal week looks like</MonoLabel>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-soft">
                    {m.normalWeek.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <MonoLabel className="text-ochre-text">Reasons this might not fit</MonoLabel>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink">
                    {m.reasonsNotToFit.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone/40 pt-3">
                <div className="font-mono text-[11px] text-ink-soft">
                  Breakdown: Scenarios {m.scoreBreakdown.interestPoints} · Taste{" "}
                  {m.scoreBreakdown.tastePoints} · Skills {m.scoreBreakdown.skillPoints} · Fit{" "}
                  {m.scoreBreakdown.constraintPoints}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPrimary(m.roleId)}
                    className={`inline-flex min-h-[38px] items-center gap-1 border px-3 text-xs font-semibold ${
                      isPrimary
                        ? "border-ink bg-vermilion text-paper"
                        : "border-ink bg-paper hover:bg-paper-deep"
                    }`}
                  >
                    {isPrimary && <Check className="h-3.5 w-3.5" />} Primary Goal
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBackup(m.roleId)}
                    className={`inline-flex min-h-[38px] items-center gap-1 border px-3 text-xs font-semibold ${
                      isBackup
                        ? "border-ink bg-ink text-paper"
                        : "border-ink bg-paper hover:bg-paper-deep"
                    }`}
                  >
                    {isBackup && <Check className="h-3.5 w-3.5" />} Backup
                  </button>
                </div>
              </div>
            </FieldPanel>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border border-ink bg-paper-deep p-4">
        <div className="text-sm">
          <span className="font-semibold">Selected:</span>{" "}
          {getBlueprint(effectivePrimary)?.name ?? effectivePrimary}{" "}
          {effectiveBackup ? `(Backup: ${getBlueprint(effectiveBackup)?.name ?? effectiveBackup})` : ""}
        </div>
        <PrimaryButton onClick={handleCommitGoal} disabled={savingGoal || !effectivePrimary}>
          {savingGoal ? "Building Roadmap..." : "Lock Goal & Build Roadmap"}
          <ArrowRight className="h-4 w-4" />
        </PrimaryButton>
      </div>

      {/* Pivot Cost Calculator (P1) */}
      <FieldPanel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone/40 pb-3">
          <div>
            <MonoLabel>Pivot Cost Calculator</MonoLabel>
            <h2 className="mt-1 font-display text-xl font-bold">
              Switching directions never erases your receipts
            </h2>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <Shuffle className="h-4 w-4 text-lake" />
            <span>Compare pivot to:</span>
            <select
              value={pivotTargetId}
              onChange={(e) => setPivotTargetId(e.target.value)}
              className="min-h-[38px] border border-ink bg-paper px-2.5"
            >
              {BLUEPRINTS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {pivotReport && (
          <div className="mt-4 grid gap-4 sm:grid-cols-3 text-xs">
            <div className="border border-ink bg-paper-deep p-3">
              <MonoLabel>Proof Transfer</MonoLabel>
              <p className="mt-1 font-display text-3xl font-bold text-moss">
                {pivotReport.transferPercentage}%
              </p>
              <p className="mt-1 text-ink-soft">
                {pivotReport.transferredSkills.length} proven skill(s) carry directly into {pivotReport.toRoleName}.
              </p>
            </div>
            <div className="border border-ink bg-paper p-3">
              <MonoLabel>Carries Over</MonoLabel>
              {pivotReport.transferredSkills.length === 0 ? (
                <p className="mt-1.5 text-ink-soft">Earn L1+ proofs to see transferable skills.</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {pivotReport.transferredSkills.map((s) => (
                    <li key={s.skillId} className="font-mono">
                      ✓ {s.name} (L{s.currentLevel})
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border border-ink bg-paper p-3">
              <MonoLabel>New Effort Needed</MonoLabel>
              <p className="mt-1 font-mono text-lg font-bold">~{pivotReport.estimatedNewHours}h</p>
              <p className="mt-1 text-ink-soft">
                Across {pivotReport.newSkillsNeeded.length} missing or partial blueprint skill(s).
              </p>
            </div>
          </div>
        )}
      </FieldPanel>
    </div>
  );
}
