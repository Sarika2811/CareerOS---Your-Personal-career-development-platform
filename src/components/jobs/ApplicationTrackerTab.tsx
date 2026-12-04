"use client";

import React, { useEffect, useState } from "react";
import { Briefcase, MessageSquareText } from "lucide-react";
import { SKILLS } from "@/lib/data/catalog";
import {
  addProof,
  addSingleMilestone,
  saveApplication,
} from "@/lib/db/repositories/careerosRepo";
import type {
  ApplicationRecord,
  ApplicationStage,
  RoadmapLeg,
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

const STAGES: ApplicationStage[] = [
  "Saved",
  "Applied",
  "Online Assessment",
  "Interview",
  "Offer",
  "Closed",
];

interface ApplicationTrackerTabProps {
  applications: ApplicationRecord[];
  roadmapLegs: RoadmapLeg[];
  blueprint: RoleBlueprint;
  aiConfigured: boolean;
  runAi: <T>(task: "debrief", input: unknown) => Promise<AiClientResponse<T>>;
}

export function ApplicationTrackerTab({
  applications,
  roadmapLegs,
  blueprint,
  aiConfigured,
  runAi,
}: ApplicationTrackerTabProps) {
  const { pushToast } = useToast();
  const [trackerView, setTrackerView] = useState<"kanban" | "list">("kanban");
  const [debriefApp, setDebriefApp] = useState<ApplicationRecord | null>(null);
  const [debriefQ1, setDebriefQ1] = useState("");
  const [debriefQ2, setDebriefQ2] = useState("");
  const [debriefQ3, setDebriefQ3] = useState("");
  const [submittingDebrief, setSubmittingDebrief] = useState(false);

  useEffect(() => {
    if (!debriefApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDebriefApp(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [debriefApp]);

  const handleMoveStage = async (app: ApplicationRecord, nextStage: ApplicationStage) => {
    await saveApplication({
      ...app,
      stage: nextStage,
      updatedAt: new Date().toISOString(),
      followUpDate:
        nextStage === "Closed" || nextStage === "Offer"
          ? undefined
          : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      stageHistory: [...app.stageHistory, { stage: nextStage, ts: new Date().toISOString() }],
    });
    pushToast({ tone: "info", title: `${app.company} moved to ${nextStage}` });
  };

  const handleSubmitDebrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debriefApp) return;
    setSubmittingDebrief(true);

    let lessons = ["Turned interview/outcome experience into concrete skill targets."];
    let proposedActions = [
      {
        title: `Practice weak area from ${debriefApp.company}`,
        skillIds: debriefApp.xrayJson?.missingSkillIds.slice(0, 2) || [blueprint.skills[0].skillId],
        estHours: 6,
      },
    ];

    if (aiConfigured) {
      const res = await runAi<{
        lessons: string[];
        proposedActions: Array<{ title: string; skillIds: string[]; estHours: number }>;
      }>("debrief", {
        company: debriefApp.company,
        roleTitle: debriefApp.roleTitle,
        whatHappened: debriefQ1,
        hardestPart: debriefQ2,
        feedbackReceived: debriefQ3,
        validSkillIds: SKILLS.map((s) => s.id),
      });
      if (res.ok) {
        lessons = res.data.lessons;
        proposedActions = res.data.proposedActions;
      }
    }

    const updated: ApplicationRecord = {
      ...debriefApp,
      debriefJson: {
        whatHappened: debriefQ1,
        hardestPart: debriefQ2,
        feedbackReceived: debriefQ3,
        lessons,
        proposedActions,
      },
    };
    await saveApplication(updated);
    await addProof({
      id: `proof-outcome-${Date.now()}`,
      type: "application_outcome",
      title: `Debrief: ${debriefApp.company} (${debriefApp.roleTitle})`,
      description: lessons[0] || "Recorded application debrief.",
      skillIds: proposedActions[0]?.skillIds ?? [],
      evidenceLinks: [],
      artifactText: `${debriefQ1} | Hardest: ${debriefQ2}`,
      verification: aiConfigured ? "ai_checked" : "self",
      sourceModule: "jobs",
      createdAt: new Date().toISOString(),
    });
    setDebriefApp(updated);
    setSubmittingDebrief(false);
    pushToast({ tone: "success", title: "Debrief saved — review proposed roadmap actions below" });
  };

  if (applications.length === 0) {
    return (
      <FieldPanel className="p-6" deep>
        <Briefcase className="h-6 w-6 text-vermilion" />
        <p className="mt-2 font-semibold">No tracked applications yet.</p>
        <p className="mt-1 text-xs text-ink-soft">
          Run JD X-ray on a role or save a listing from Find to track stages and debrief outcomes.
        </p>
      </FieldPanel>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <MonoLabel>Application Pipeline ({applications.length})</MonoLabel>
          <div className="flex border border-ink">
            <button
              type="button"
              onClick={() => setTrackerView("kanban")}
              aria-pressed={trackerView === "kanban"}
              className={`min-h-[34px] px-2.5 text-xs font-semibold ${
                trackerView === "kanban" ? "bg-ink text-paper" : "bg-paper text-ink"
              }`}
            >
              Kanban (6 Stages)
            </button>
            <button
              type="button"
              onClick={() => setTrackerView("list")}
              aria-pressed={trackerView === "list"}
              className={`min-h-[34px] border-l border-ink px-2.5 text-xs font-semibold ${
                trackerView === "list" ? "bg-ink text-paper" : "bg-paper text-ink"
              }`}
            >
              List
            </button>
          </div>
        </div>

        {trackerView === "kanban" ? (
          <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-6">
            {STAGES.map((stageCol) => {
              const colApps = applications.filter((a) => a.stage === stageCol);
              return (
                <div key={stageCol} className="min-w-[200px] border border-ink bg-paper-deep/60 p-2.5">
                  <div className="flex items-center justify-between border-b border-ink pb-1.5">
                    <span className="font-mono text-[11px] font-bold uppercase text-ink">
                      {stageCol}
                    </span>
                    <span className="font-mono text-[11px] text-ink-soft">{colApps.length}</span>
                  </div>
                  <div className="mt-2 space-y-2">
                    {colApps.length === 0 ? (
                      <p className="py-3 text-center font-mono text-[10px] text-ink-soft">Empty</p>
                    ) : (
                      colApps.map((app) => (
                        <div key={app.id} className="border border-ink bg-paper p-2.5 text-xs">
                          <p className="font-mono text-[10px] uppercase text-ink-soft">{app.company}</p>
                          <p className="font-semibold text-ink">{app.roleTitle}</p>
                          {app.followUpDate && (
                            <p className="mt-0.5 font-mono text-[10px] text-lake">
                              Follow-up: {app.followUpDate}
                            </p>
                          )}
                          <select
                            aria-label={`Stage for ${app.roleTitle}`}
                            value={app.stage}
                            onChange={(e) => handleMoveStage(app, e.target.value as ApplicationStage)}
                            className="mt-2 min-h-[32px] w-full border border-ink bg-paper-deep px-1.5 font-mono text-[11px]"
                          >
                            {STAGES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          {(app.stage === "Interview" || app.stage === "Closed") && (
                            <button
                              type="button"
                              onClick={() => setDebriefApp(app)}
                              className="mt-1.5 font-mono text-[11px] font-semibold text-vermilion underline"
                            >
                              {app.debriefJson ? "View Debrief" : "Debrief Outcome"}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {applications.map((app) => (
              <FieldPanel key={app.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <MonoLabel>{app.company}</MonoLabel>
                    <h3 className="font-display text-lg font-bold">{app.roleTitle}</h3>
                    {app.followUpDate && (
                      <p className="font-mono text-[11px] text-lake">
                        Follow-up due: {app.followUpDate}
                      </p>
                    )}
                  </div>
                  <select
                    aria-label={`Stage for ${app.roleTitle}`}
                    value={app.stage}
                    onChange={(e) => handleMoveStage(app, e.target.value as ApplicationStage)}
                    className="min-h-[36px] border border-ink bg-paper-deep px-2 font-mono text-xs"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone/40 pt-2.5 text-xs">
                  <span className="font-mono text-ink-soft">
                    Updated {app.updatedAt.slice(0, 10)} · {app.stageHistory.length} stage(s)
                  </span>
                  {(app.stage === "Interview" || app.stage === "Closed") && (
                    <SecondaryButton
                      onClick={() => setDebriefApp(app)}
                      className="min-h-[34px] px-2.5 py-1 text-xs"
                    >
                      <MessageSquareText className="h-3.5 w-3.5 text-vermilion" />
                      {app.debriefJson ? "View Debrief" : "Debrief Outcome"}
                    </SecondaryButton>
                  )}
                </div>
              </FieldPanel>
            ))}
          </div>
        )}
      </div>

      {debriefApp && (
        <FieldPanel className="p-5" deep>
          <MonoLabel>Rejection Becomes Data · Debrief ({debriefApp.company})</MonoLabel>
          {debriefApp.debriefJson ? (
            <div className="mt-3 space-y-3 text-sm">
              <p>
                <strong>Lessons:</strong> {debriefApp.debriefJson.lessons.join(" · ")}
              </p>
              <div className="space-y-2">
                {debriefApp.debriefJson.proposedActions.map((act, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between border border-ink bg-paper p-2.5 text-xs"
                  >
                    <span>
                      {act.title} (~{act.estHours}h)
                    </span>
                    <PrimaryButton
                      onClick={async () => {
                        await addSingleMilestone({
                          id: `ms-debrief-${Date.now()}`,
                          legId: roadmapLegs[0]?.id || "leg-debrief",
                          title: act.title,
                          description: `From debrief on ${debriefApp.company}`,
                          skillIds: act.skillIds,
                          requiredProofType: "checkpoint",
                          acceptanceCriteria: "Complete practice checkpoint or project fix.",
                          estHours: act.estHours,
                          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                          status: "in_progress",
                        });
                        pushToast({ tone: "success", title: "Added debrief action to Roadmap" });
                      }}
                      className="min-h-[32px] px-2.5 py-1 text-[11px]"
                    >
                      Add to Roadmap
                    </PrimaryButton>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitDebrief} className="mt-3 space-y-3 text-xs">
              <label className="block">
                <span className="font-semibold">1. Where did the process stop?</span>
                <input
                  required
                  type="text"
                  value={debriefQ1}
                  onChange={(e) => setDebriefQ1(e.target.value)}
                  placeholder="e.g., Rejected after technical round 1"
                  className="mt-1 min-h-[38px] w-full border border-ink bg-paper px-2.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold">2. What question or task felt hardest?</span>
                <input
                  required
                  type="text"
                  value={debriefQ2}
                  onChange={(e) => setDebriefQ2(e.target.value)}
                  placeholder="e.g., SQL query optimization and explaining auth flow"
                  className="mt-1 min-h-[38px] w-full border border-ink bg-paper px-2.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold">3. Any feedback received?</span>
                <input
                  type="text"
                  value={debriefQ3}
                  onChange={(e) => setDebriefQ3(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 min-h-[38px] w-full border border-ink bg-paper px-2.5"
                />
              </label>
              <div className="flex gap-2">
                <PrimaryButton type="submit" disabled={submittingDebrief}>
                  {submittingDebrief ? "Analyzing..." : "Save Debrief & Propose Actions"}
                </PrimaryButton>
                <SecondaryButton onClick={() => setDebriefApp(null)}>Cancel</SecondaryButton>
              </div>
            </form>
          )}
        </FieldPanel>
      )}
    </div>
  );
}
