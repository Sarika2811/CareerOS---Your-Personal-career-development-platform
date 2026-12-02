"use client";

import React, { useState } from "react";
import { CalendarCheck2 } from "lucide-react";
import { NavigatorPanel } from "@/components/layout/NavigatorDock";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { buildContextPack } from "@/lib/context/buildContextPack";
import { callAiTask } from "@/lib/ai/client";
import { replaceRoadmap, saveWeeklyReview } from "@/lib/db/repositories/careerosRepo";
import { generateRoadmap, diffRoadmap } from "@/lib/engines/scheduler";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function AgentPage() {
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { pushToast } = useToast();

  const [unloggedWork, setUnloggedWork] = useState("");
  const [blockers, setBlockers] = useState("");
  const [hoursLogged, setHoursLogged] = useState(state.profile?.constraints.hoursPerWeek ?? 8);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewDiffMsg, setReviewDiffMsg] = useState("");

  if (!state.hydrated) return <PageSkeleton title="Loading AI Career Agent" />;

  const weekAgoIso = new Date(Date.now() - 7 * 86400000).toISOString();
  const recentShipped = state.proofs.filter((p) => p.createdAt >= weekAgoIso);

  const handleRunWeeklyReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);

    let summary = `Shipped ${recentShipped.length} proof(s) across ${hoursLogged}h this week.`;
    if (health?.aiConfigured) {
      const ctx = buildContextPack({
        currentScreen: "/agent",
        profile: state.profile,
        goals: state.goals,
        skillStates: state.skillStates,
        proofs: state.proofs,
        milestones: state.milestones,
        projects: state.projects,
        opportunities: state.opportunities,
        applications: state.applications,
        events: state.events,
      });
      const res = await callAiTask<{ summary: string; nextWeekFocus: string }>(
        "weekly_review_summary",
        {
          shippedTitles: recentShipped.map((p) => p.title),
          unloggedWork,
          blockers,
          hoursLogged,
        },
        ctx
      );
      if (res.ok) {
        summary = `${res.data.summary} Next week: ${res.data.nextWeekFocus}`;
      }
    }

    await saveWeeklyReview({
      id: `rev-${Date.now()}`,
      weekOf: new Date().toISOString().slice(0, 10),
      shippedProofIds: recentShipped.map((p) => p.id),
      unloggedWork,
      blockers,
      hoursLogged,
      summary,
      createdAt: new Date().toISOString(),
    });

    if (state.activeBlueprint && state.profile) {
      const gen = generateRoadmap(state.activeBlueprint, state.skillStates, {
        hoursPerWeek: state.profile.constraints.hoursPerWeek,
        targetDate: state.profile.constraints.targetDate,
      });
      const diff = diffRoadmap(state.milestones, gen.milestones);
      await replaceRoadmap(gen.legs, gen.milestones);
      setReviewDiffMsg(diff.summary);
    }

    setUnloggedWork("");
    setBlockers("");
    setSubmittingReview(false);
    pushToast({ tone: "success", title: "Weekly Review recorded & roadmap rebalanced" });
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-ink pb-4">
        <MonoLabel>Module 08 · AI Career Agent</MonoLabel>
        <h1 className="mt-1 font-display text-3xl font-bold">Make everything connected</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Reads your live Proof Ledger and event log, explains deterministic priorities, and proposes reviewable Action Cards.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <FieldPanel className="overflow-hidden lg:col-span-7">
          <NavigatorPanel fullPage />
        </FieldPanel>

        {/* Weekly Review (5 minutes) */}
        <FieldPanel className="space-y-4 p-5 lg:col-span-5" deep>
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-moss" />
            <div>
              <MonoLabel>5-Minute Rhythm</MonoLabel>
              <h2 className="font-display text-xl font-bold">Weekly Review</h2>
            </div>
          </div>

          <div className="border border-ink bg-paper p-3 text-xs">
            <p className="font-semibold">Auto-summary (last 7 days):</p>
            <p className="mt-1 text-ink-soft">
              {recentShipped.length} proof(s) shipped:{" "}
              {recentShipped.map((p) => p.title).join(", ") || "None yet this week."}
            </p>
          </div>

          <form onSubmit={handleRunWeeklyReview} className="space-y-3 text-xs">
            <label className="block">
              <span className="font-semibold">Hours invested this week</span>
              <input
                type="number"
                min={0}
                max={80}
                value={hoursLogged}
                onChange={(e) => setHoursLogged(Number(e.target.value))}
                className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-3"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Any unlogged study or project work?</span>
              <textarea
                rows={2}
                value={unloggedWork}
                onChange={(e) => setUnloggedWork(e.target.value)}
                className="mt-1 w-full border border-ink bg-paper p-2.5"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Blockers (exams, confusion, bugs)?</span>
              <textarea
                rows={2}
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                className="mt-1 w-full border border-ink bg-paper p-2.5"
              />
            </label>
            <PrimaryButton type="submit" disabled={submittingReview} className="w-full">
              {submittingReview ? "Rebalancing..." : "Save Weekly Review & Replan"}
            </PrimaryButton>
          </form>

          {reviewDiffMsg && (
            <div className="border border-moss bg-paper p-3 text-xs text-moss">
              <strong>Roadmap diff:</strong> {reviewDiffMsg}
            </div>
          )}

          {state.weeklyReviews.length > 0 && (
            <div className="border-t border-stone/40 pt-3 text-xs">
              <MonoLabel>Past Reviews ({state.weeklyReviews.length})</MonoLabel>
              <ul className="mt-2 space-y-2">
                {state.weeklyReviews.slice(0, 3).map((r) => (
                  <li key={r.id} className="border border-stone/40 bg-paper p-2">
                    <span className="font-mono text-ink-soft">{r.weekOf} ({r.hoursLogged}h): </span>
                    <span>{r.summary}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </FieldPanel>
      </div>
    </div>
  );
}
