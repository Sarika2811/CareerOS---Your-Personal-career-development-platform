"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Flag, List, Map as MapIcon, RefreshCw, Sparkles, X } from "lucide-react";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import { generateRoadmap, diffRoadmap, type RoadmapDiff } from "@/lib/engines/scheduler";
import {
  completeMilestoneWithProof,
  replaceRoadmap,
  saveProfileAndClaims,
  updateMilestonesWording,
} from "@/lib/db/repositories/careerosRepo";
import { getSkillName } from "@/lib/data/catalog";
import type { ProofType, RoadmapMilestone } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  TopoBackground,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function RoadmapPage() {
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { run: runAi, cancel: cancelAi } = useCancellableAi("/roadmap");
  const { pushToast } = useToast();

  const [viewMode, setViewMode] = useState<"trail" | "list">("trail");
  const [selectedMs, setSelectedMs] = useState<RoadmapMilestone | null>(null);
  const [replanDiff, setReplanDiff] = useState<RoadmapDiff | null>(null);
  const [enriching, setEnriching] = useState(false);

  useEffect(() => {
    if (!selectedMs) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedMs(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedMs]);

  // Proof attachment form inside Milestone Drawer
  const [proofTitle, setProofTitle] = useState("");
  const [proofNotes, setProofNotes] = useState("");
  const [proofLink, setProofLink] = useState("");
  const [attachExistingId, setAttachExistingId] = useState("");

  const blueprint = state.activeBlueprint;
  const constraints = state.profile?.constraints;

  const realityCheck = useMemo(() => {
    if (!blueprint || !constraints) return null;
    return generateRoadmap(blueprint, state.skillStates, {
      hoursPerWeek: constraints.hoursPerWeek,
      targetDate: constraints.targetDate,
    }).realityCheck;
  }, [blueprint, constraints, state.skillStates]);

  if (!state.hydrated) return <PageSkeleton title="Loading Roadmap" />;

  if (!state.profile || !blueprint) {
    return (
      <FieldPanel className="p-6" deep>
        <MonoLabel>Module 02 · Roadmap</MonoLabel>
        <h1 className="mt-1 font-display text-2xl font-bold">No career trail charted yet</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Choose a primary role in Discover to generate your prerequisite-ordered trail with proof gates.
        </p>
        <div className="mt-4 flex gap-3">
          <Link href="/discover/report">
            <PrimaryButton>Choose Goal in Discover</PrimaryButton>
          </Link>
          <Link href="/start">
            <SecondaryButton>Run Intake</SecondaryButton>
          </Link>
        </div>
      </FieldPanel>
    );
  }

  const runReplan = async (opts?: { hoursPerWeek?: number; targetDate?: string; coreOnly?: boolean }) => {
    const nextHours = opts?.hoursPerWeek ?? constraints!.hoursPerWeek;
    const nextDate = opts?.targetDate ?? constraints!.targetDate;

    if (opts?.hoursPerWeek || opts?.targetDate) {
      await saveProfileAndClaims(
        {
          ...state.profile!,
          constraints: { ...state.profile!.constraints, hoursPerWeek: nextHours, targetDate: nextDate },
        },
        state.claims.map((c) => c.skillId)
      );
    }

    const gen = generateRoadmap(blueprint, state.skillStates, {
      hoursPerWeek: nextHours,
      targetDate: nextDate,
      coreOnly: opts?.coreOnly,
    });
    const diff = diffRoadmap(state.milestones, gen.milestones);
    await replaceRoadmap(gen.legs, gen.milestones);
    setReplanDiff(diff);
    pushToast({ tone: "success", title: "Roadmap replanned", detail: diff.summary });
  };

  const handleMarkDone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMs) return;

    if (attachExistingId) {
      const existing = state.proofs.find((p) => p.id === attachExistingId);
      if (!existing) return;
      await completeMilestoneWithProof(selectedMs.id, existing);
      setSelectedMs(null);
      setAttachExistingId("");
      pushToast({ tone: "success", title: "Milestone completed with existing proof" });
      return;
    }

    const words = proofNotes.trim().split(/\s+/).filter(Boolean).length;
    if (!proofTitle.trim() || (words < 20 && !proofLink.trim())) {
      pushToast({
        tone: "error",
        title: "Proof required to complete milestone",
        detail: "Attach an existing proof OR provide a title plus a 20+ word reflection / evidence link.",
      });
      return;
    }

    const pType: ProofType = proofLink.trim() ? "project" : selectedMs.requiredProofType || "lesson";
    await completeMilestoneWithProof(selectedMs.id, {
      id: `proof-ms-${Date.now()}`,
      type: pType,
      title: proofTitle.trim(),
      description: `Completed milestone: ${selectedMs.title}`,
      skillIds: selectedMs.skillIds,
      evidenceLinks: proofLink.trim() ? [proofLink.trim()] : [],
      artifactText: proofNotes.trim(),
      verification: proofLink.trim() ? "link_present" : "self",
      sourceModule: "roadmap",
      createdAt: new Date().toISOString(),
    });

    setProofTitle("");
    setProofNotes("");
    setProofLink("");
    setSelectedMs(null);
    pushToast({ tone: "success", title: "Milestone marked done & proof stamped" });
  };

  const handleEnrichWording = async () => {
    const open = state.milestones.filter((m) => m.status !== "done").slice(0, 12);
    if (open.length === 0) return;
    setEnriching(true);
    const res = await runAi<{
      milestones: Array<{ id: string; title: string; acceptanceCriteria: string }>;
    }>("roadmap_enrich", {
      roleName: blueprint.name,
      milestones: open.map((m) => ({
        id: m.id,
        title: m.title,
        acceptanceCriteria: m.acceptanceCriteria,
        skillIds: m.skillIds,
      })),
    });
    setEnriching(false);
    if (!res.ok) {
      pushToast({ tone: "error", title: "Could not enrich wording", detail: res.error.message });
      return;
    }
    const validIds = new Set(open.map((m) => m.id));
    const safeUpdates = res.data.milestones.filter((u) => validIds.has(u.id));
    await updateMilestonesWording(safeUpdates);
    pushToast({ tone: "success", title: `Clarified ${safeUpdates.length} milestone(s)` });
  };

  const firstOpenId = state.milestones.find((m) => m.status !== "done")?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 02 · Roadmap · {blueprint.name}</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">What&apos;s next on the trail?</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Capacity: {Math.round(constraints!.hoursPerWeek * 0.8)}h/week effective (80% of {constraints!.hoursPerWeek}h). Every 4-week leg ends with a Proof Gate.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="flex border border-ink">
            <button
              type="button"
              onClick={() => setViewMode("trail")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-semibold ${
                viewMode === "trail" ? "bg-ink text-paper" : "bg-paper text-ink"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" /> Trail Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 border-l border-ink px-3 text-xs font-semibold ${
                viewMode === "list" ? "bg-ink text-paper" : "bg-paper text-ink"
              }`}
            >
              <List className="h-3.5 w-3.5" /> List View
            </button>
          </div>
          <SecondaryButton onClick={() => runReplan()} className="min-h-[40px] text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Replan
          </SecondaryButton>
          {health?.aiConfigured && (
            <SecondaryButton onClick={handleEnrichWording} disabled={enriching} className="min-h-[40px] text-xs">
              <Sparkles className="h-3.5 w-3.5 text-vermilion" />
              {enriching ? "Clarifying..." : "Clarify Wording"}
            </SecondaryButton>
          )}
          {enriching && (
            <SecondaryButton onClick={cancelAi} className="min-h-[40px] text-xs">
              Cancel
            </SecondaryButton>
          )}
        </div>
      </div>

      {/* Reality Check Banner */}
      {realityCheck && !realityCheck.isFeasible && (
        <div role="region" aria-label="Reality Check" className="border-2 border-ochre bg-paper-deep p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-ochre-text" />
            <div className="flex-1">
              <p className="font-semibold text-ink">
                Reality Check: This plan needs {realityCheck.totalRequiredHours}h, but your schedule provides ~{realityCheck.availableHours}h before {constraints!.targetDate}.
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Pick one honest adjustment so your roadmap stays realistic:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <SecondaryButton
                  onClick={() => runReplan({ targetDate: realityCheck.recommendedTargetDate })}
                  className="min-h-[36px] text-xs"
                >
                  Extend date to {realityCheck.recommendedTargetDate}
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => runReplan({ coreOnly: true })}
                  className="min-h-[36px] text-xs"
                >
                  Reduce to core skills ({realityCheck.coreOnlyHours}h)
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => runReplan({ hoursPerWeek: realityCheck.recommendedHoursPerWeek })}
                  className="min-h-[36px] text-xs"
                >
                  Raise pace to {realityCheck.recommendedHoursPerWeek}h/week
                </SecondaryButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Replan Diff Dialog */}
      {replanDiff && (
        <FieldPanel className="p-4" deep>
          <div className="flex items-start justify-between gap-2">
            <div>
              <MonoLabel className="text-lake">Replan Summary</MonoLabel>
              <p className="mt-1 text-sm font-semibold">{replanDiff.summary}</p>
            </div>
            <button type="button" onClick={() => setReplanDiff(null)} aria-label="Close diff">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
            <div>
              <span className="font-semibold text-moss">Added ({replanDiff.added.length})</span>
              <ul className="mt-1 list-disc pl-4">
                {replanDiff.added.slice(0, 4).map((m) => (
                  <li key={m.id}>{m.title}</li>
                ))}
              </ul>
            </div>
            <div>
              <span className="font-semibold text-vermilion">Removed ({replanDiff.removed.length})</span>
              <ul className="mt-1 list-disc pl-4">
                {replanDiff.removed.slice(0, 4).map((m) => (
                  <li key={m.id}>{m.title}</li>
                ))}
              </ul>
            </div>
            <div>
              <span className="font-semibold text-lake">Rescheduled ({replanDiff.moved.length})</span>
              <ul className="mt-1 list-disc pl-4">
                {replanDiff.moved.slice(0, 4).map((mv) => (
                  <li key={mv.milestone.id}>
                    {mv.milestone.title} ({mv.previousDueDate} → {mv.milestone.dueDate})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </FieldPanel>
      )}

      {/* Trail Map OR Accessible List View */}
      {viewMode === "trail" ? (
        <div className="space-y-6">
          {state.roadmapLegs.map((leg) => {
            const legMilestones = state.milestones.filter((m) => m.legId === leg.id);
            return (
              <FieldPanel key={leg.id} className="relative overflow-hidden p-5">
                <TopoBackground />
                <div className="relative">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/30 pb-3">
                    <div>
                      <MonoLabel>
                        {leg.startDate} → {leg.endDate}
                      </MonoLabel>
                      <h2 className="font-display text-xl font-bold">{leg.title}</h2>
                    </div>
                    <span className="border border-ink bg-paper-deep px-2 py-0.5 font-mono text-xs uppercase">
                      {legMilestones.filter((m) => m.status === "done").length}/{legMilestones.length} done
                    </span>
                  </div>

                  {/* Winding SVG Trail Waypoints */}
                  <div className="relative mt-4 pl-6">
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-4 left-0 top-4 w-5 text-ink/40"
                      viewBox="0 0 20 100"
                      preserveAspectRatio="none"
                      fill="none"
                    >
                      <path
                        d="M 10 0 Q 18 25, 10 50 Q 2 75, 10 100"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    </svg>
                    <div className="flex flex-col gap-3">
                    {legMilestones.map((ms, idx) => {
                      const isGate = ms.title.toLowerCase().includes("proof gate");
                      const isCurrent = ms.id === firstOpenId;
                      return (
                        <div
                          key={ms.id}
                          className={`flex flex-wrap items-center justify-between gap-3 border p-3.5 transition-colors ${
                            ms.status === "done"
                              ? "border-moss bg-paper-deep/70"
                              : isCurrent
                                ? "border-2 border-vermilion bg-paper shadow-hard-sm"
                                : "border-ink bg-paper"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border border-ink font-mono text-xs font-bold ${
                                ms.status === "done"
                                  ? "bg-moss text-paper"
                                  : isCurrent
                                    ? "trail-pulse-once bg-vermilion text-paper"
                                    : "bg-paper-deep text-ink"
                              }`}
                            >
                              {ms.status === "done" ? "✓" : isGate ? "★" : idx + 1}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-ink">{ms.title}</span>
                                {isGate && (
                                  <span className="inline-flex items-center gap-1 border border-vermilion px-1.5 py-0.5 font-mono text-[10px] uppercase text-vermilion">
                                    <Flag className="h-3 w-3" /> Proof Gate
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-ink-soft">{ms.acceptanceCriteria}</p>
                              <p className="mt-1 font-mono text-[11px] text-ink-soft">
                                {ms.skillIds.map(getSkillName).join(", ")} · {ms.estHours}h · Due {ms.dueDate}
                              </p>
                            </div>
                          </div>

                          <SecondaryButton
                            onClick={() => {
                              setSelectedMs(ms);
                              setProofTitle(ms.title);
                            }}
                            className="min-h-[38px] px-3 py-1 text-xs"
                          >
                            {ms.status === "done" ? "View Proof" : "Attach Proof / Complete"}
                          </SecondaryButton>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                </div>
              </FieldPanel>
            );
          })}
        </div>
      ) : (
        <FieldPanel className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-ink bg-paper-deep font-mono text-xs uppercase">
                <th className="p-3">Milestone</th>
                <th className="p-3">Skills</th>
                <th className="p-3">Proof Type</th>
                <th className="p-3">Hours</th>
                <th className="p-3">Due</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone/40">
              {state.milestones.map((ms) => (
                <tr key={ms.id}>
                  <td className="p-3 font-semibold">{ms.title}</td>
                  <td className="p-3 text-xs">{ms.skillIds.map(getSkillName).join(", ")}</td>
                  <td className="p-3 font-mono text-xs">{ms.requiredProofType}</td>
                  <td className="p-3 font-mono text-xs">{ms.estHours}h</td>
                  <td className="p-3 font-mono text-xs">{ms.dueDate}</td>
                  <td className="p-3 font-mono text-xs uppercase">{ms.status}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMs(ms);
                        setProofTitle(ms.title);
                      }}
                      className="font-mono text-xs font-semibold text-vermilion underline"
                    >
                      {ms.status === "done" ? "Inspect" : "Complete"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </FieldPanel>
      )}

      {/* Milestone Completion & Proof Drawer */}
      {selectedMs && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Milestone Proof Drawer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
        >
          <FieldPanel className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 shadow-hard">
            <div className="flex items-start justify-between gap-2 border-b border-ink pb-3">
              <div>
                <MonoLabel>Milestone Gate</MonoLabel>
                <h2 className="font-display text-xl font-bold">{selectedMs.title}</h2>
              </div>
              <button type="button" onClick={() => setSelectedMs(null)} aria-label="Close drawer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-sm text-ink-soft">{selectedMs.acceptanceCriteria}</p>

            {selectedMs.status === "done" ? (
              <div className="mt-4 border border-moss bg-paper-deep p-3 text-sm text-moss">
                <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
                Completed with proof ID: <span className="font-mono">{selectedMs.proofId}</span>
              </div>
            ) : (
              <form onSubmit={handleMarkDone} className="mt-4 space-y-3">
                <div className="border border-ochre bg-paper-deep p-2.5 text-xs text-ink">
                  Hard rule: You cannot mark a milestone done without attaching an existing proof or recording new evidence below.
                </div>

                {state.proofs.length > 0 && (
                  <label className="block text-xs">
                    <span className="font-semibold">Option A: Attach an existing proof from Ledger</span>
                    <select
                      value={attachExistingId}
                      onChange={(e) => setAttachExistingId(e.target.value)}
                      className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                    >
                      <option value="">-- Or record a new proof below --</option>
                      {state.proofs.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.type}] {p.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {!attachExistingId && (
                  <>
                    <label className="block text-xs">
                      <span className="font-semibold">Option B: Record new proof title *</span>
                      <input
                        type="text"
                        value={proofTitle}
                        onChange={(e) => setProofTitle(e.target.value)}
                        className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold">Evidence link (GitHub / live URL, optional if 20+ word note)</span>
                      <input
                        type="url"
                        value={proofLink}
                        onChange={(e) => setProofLink(e.target.value)}
                        placeholder="https://github.com/..."
                        className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold">What did you build or learn? (20+ words for L1)</span>
                      <textarea
                        rows={4}
                        value={proofNotes}
                        onChange={(e) => setProofNotes(e.target.value)}
                        className="mt-1 w-full border border-ink bg-paper p-2.5"
                      />
                    </label>
                  </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <SecondaryButton onClick={() => setSelectedMs(null)}>Cancel</SecondaryButton>
                  <PrimaryButton type="submit">Attach Proof &amp; Mark Done</PrimaryButton>
                </div>
              </form>
            )}
          </FieldPanel>
        </div>
      )}
    </div>
  );
}
