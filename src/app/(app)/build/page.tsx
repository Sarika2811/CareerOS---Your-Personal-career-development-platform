"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Hammer, Plus, Sparkles } from "lucide-react";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { callAiTask } from "@/lib/ai/client";
import { buildContextPack } from "@/lib/context/buildContextPack";
import { saveProject } from "@/lib/db/repositories/careerosRepo";
import { getSkillName } from "@/lib/data/catalog";
import type { ProjectRecord } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface ForgedBrief {
  title: string;
  summary: string;
  skillIds: string[];
  mvpScope: string;
  standardScope: string;
  stretchScope: string;
  steps: Array<{ label: string; acceptance: string }>;
}

export default function BuildPage() {
  const router = useRouter();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { pushToast } = useToast();

  const [forgedBriefs, setForgedBriefs] = useState<ForgedBrief[] | null>(null);
  const [forging, setForging] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customSummary, setCustomSummary] = useState("");
  const [customSkills, setCustomSkills] = useState<string[]>([]);

  if (!state.hydrated) return <PageSkeleton title="Loading Build & Showcase" />;

  const blueprint = state.activeBlueprint;
  const blueprintIdeas: ForgedBrief[] = (blueprint?.projectIdeas ?? []).map((idea) => ({
    title: idea.title,
    summary: idea.summary,
    skillIds: idea.skillIds,
    mvpScope: "Core working slice with clean README and local setup instructions.",
    standardScope: "Add validation, error states, and automated tests.",
    stretchScope: "Deploy live URL and document architectural trade-offs.",
    steps: [
      { label: "Initialize Git repository and README", acceptance: "Clear problem statement and setup steps" },
      { label: "Implement MVP feature path", acceptance: "Core flow works end-to-end" },
      { label: "Add tests or verification script", acceptance: "Edge cases handled cleanly" },
    ],
  }));

  const displayedBriefs = forgedBriefs ?? blueprintIdeas;

  const handleForgeAiBriefs = async () => {
    if (!blueprint) return;
    setForging(true);
    const gapSkillIds = (state.coverage?.weakestSkills ?? []).slice(0, 5).map((s) => s.skillId);
    const ctx = buildContextPack({
      currentScreen: "/build",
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
    const res = await callAiTask<{ briefs: ForgedBrief[] }>(
      "project_briefs",
      {
        roleName: blueprint.name,
        gapSkillIds: gapSkillIds.length > 0 ? gapSkillIds : blueprint.skills.slice(0, 3).map((s) => s.skillId),
      },
      ctx
    );
    setForging(false);
    if (res.ok) {
      setForgedBriefs(res.data.briefs);
      pushToast({ tone: "success", title: "Forged 3 tailored project briefs" });
    } else {
      pushToast({ tone: "error", title: "Could not forge AI briefs", detail: res.error.message });
    }
  };

  const handleStartWorkspace = async (
    brief: ForgedBrief,
    scope: ProjectRecord["scope"]
  ) => {
    const id = `proj-${Date.now()}`;
    const project: ProjectRecord = {
      id,
      title: brief.title,
      summary: `${brief.summary} (${scope}: ${
        scope === "MVP"
          ? brief.mvpScope
          : scope === "Standard"
            ? brief.standardScope
            : brief.stretchScope
      })`,
      scope,
      status: "building",
      skillIds: brief.skillIds,
      checklist: brief.steps.map((s, idx) => ({
        id: `chk-${idx}`,
        label: `${s.label} — ${s.acceptance}`,
        done: false,
      })),
      journal: [{ id: "j-init", date: new Date().toISOString().slice(0, 10), note: `Started ${scope} workspace.` }],
      repoUrl: "",
      liveUrl: "",
      reviewIds: [],
      createdAt: new Date().toISOString(),
    };
    await saveProject(project);
    pushToast({ tone: "success", title: "Project workspace created" });
    router.push(`/build/${id}`);
  };

  const handleCreateCustomProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const skillsToUse =
      customSkills.length > 0
        ? customSkills
        : blueprint?.skills.slice(0, 3).map((s) => s.skillId) ?? ["git"];
    await handleStartWorkspace(
      {
        title: customTitle.trim(),
        summary: customSummary.trim() || "Student-designed project targeting blueprint gaps.",
        skillIds: skillsToUse,
        mvpScope: "Core functional build with README.",
        standardScope: "Error handling and automated checks.",
        stretchScope: "Live deployment and case study.",
        steps: [
          { label: "Create repo and README", acceptance: "Public GitHub repo initialized" },
          { label: "Build core deliverable", acceptance: "Working demo verified" },
          { label: "Run Repo Review", acceptance: "Create L3 Applied proof" },
        ],
      },
      "MVP"
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 04 · Build &amp; Showcase</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">What can I create?</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Tutorials stop at L1/L2. Shipping a reviewed project with a public GitHub repo lifts your skills to <strong>L3 Applied</strong>.
          </p>
        </div>
        {blueprint && health?.aiConfigured && (
          <PrimaryButton onClick={handleForgeAiBriefs} disabled={forging} className="min-h-[40px] text-xs">
            <Sparkles className="h-4 w-4" />
            {forging ? "Forging Briefs..." : "Forge Briefs for My Gaps"}
          </PrimaryButton>
        )}
      </div>

      {/* Existing Workspaces */}
      {state.projects.length > 0 && (
        <section className="space-y-3">
          <MonoLabel>Active &amp; Completed Workspaces ({state.projects.length})</MonoLabel>
          <div className="grid gap-3 md:grid-cols-2">
            {state.projects.map((p) => {
              const doneSteps = p.checklist.filter((c) => c.done).length;
              return (
                <FieldPanel key={p.id} className="flex flex-col justify-between p-4" deep>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="border border-ink bg-paper px-1.5 py-0.5 font-mono text-[10px] uppercase">
                        {p.scope} · {p.status}
                      </span>
                      <span className="font-mono text-xs text-ink-soft">
                        {doneSteps}/{p.checklist.length} steps
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-xl font-bold">{p.title}</h2>
                    <p className="mt-1 text-xs text-ink-soft">{p.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.skillIds.map((sid) => (
                        <span key={sid} className="border border-stone/60 bg-paper px-1.5 py-0.5 font-mono text-[10px]">
                          {getSkillName(sid)}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end border-t border-stone/40 pt-3">
                    <Link href={`/build/${p.id}`}>
                      <PrimaryButton className="min-h-[36px] px-3 py-1 text-xs">
                        Open Workspace <ArrowRight className="h-3.5 w-3.5" />
                      </PrimaryButton>
                    </Link>
                  </div>
                </FieldPanel>
              );
            })}
          </div>
        </section>
      )}

      {/* Project Forge Briefs */}
      <section className="space-y-3">
        <MonoLabel>
          Project Forge {blueprint ? `(${blueprint.name} briefs)` : "(Pick a goal in Discover for tailored briefs)"}
        </MonoLabel>
        {displayedBriefs.length === 0 ? (
          <FieldPanel className="p-5">
            <p className="text-sm text-ink-soft">
              Choose a target career in Discover to unlock tailored briefs, or start your own custom project below.
            </p>
          </FieldPanel>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {displayedBriefs.map((brief, idx) => (
              <FieldPanel key={idx} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-vermilion">
                    <Hammer className="h-3.5 w-3.5" /> BRIEF 0{idx + 1}
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold">{brief.title}</h3>
                  <p className="mt-1 text-xs text-ink-soft">{brief.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {brief.skillIds.map((sid) => (
                      <span key={sid} className="border border-moss/60 bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] text-moss">
                        {getSkillName(sid)}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 space-y-1 border-t border-stone/40 pt-2 text-[11px] text-ink-soft">
                    <p><strong>MVP:</strong> {brief.mvpScope}</p>
                    <p><strong>Standard:</strong> {brief.standardScope}</p>
                    <p><strong>Stretch:</strong> {brief.stretchScope}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-stone/40 pt-3">
                  {(["MVP", "Standard", "Stretch"] as const).map((sc) => (
                    <SecondaryButton
                      key={sc}
                      onClick={() => handleStartWorkspace(brief, sc)}
                      className="min-h-[34px] flex-1 px-2 py-1 text-xs"
                    >
                      Start {sc}
                    </SecondaryButton>
                  ))}
                </div>
              </FieldPanel>
            ))}
          </div>
        )}
      </section>

      {/* Custom Project Form */}
      <FieldPanel className="p-5">
        <MonoLabel>Or Start a Custom Build</MonoLabel>
        <form onSubmit={handleCreateCustomProject} className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Project title (e.g., Hostel Mess Tracker)"
              className="min-h-[42px] border border-ink bg-paper px-3 text-sm"
            />
            <input
              type="text"
              value={customSummary}
              onChange={(e) => setCustomSummary(e.target.value)}
              placeholder="One-line problem & outcome..."
              className="min-h-[42px] border border-ink bg-paper px-3 text-sm"
            />
          </div>
          {blueprint && (
            <div className="flex flex-wrap gap-1.5">
              {blueprint.skills.slice(0, 8).map((s) => {
                const on = customSkills.includes(s.skillId);
                return (
                  <button
                    key={s.skillId}
                    type="button"
                    onClick={() =>
                      setCustomSkills((prev) =>
                        prev.includes(s.skillId)
                          ? prev.filter((x) => x !== s.skillId)
                          : [...prev, s.skillId]
                      )
                    }
                    className={`border px-2 py-1 font-mono text-[11px] ${
                      on ? "border-ink bg-ink text-paper" : "border-stone bg-paper-deep text-ink"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}
          <SecondaryButton type="submit" disabled={!customTitle.trim()} className="min-h-[38px] text-xs">
            <Plus className="h-3.5 w-3.5" /> Create Workspace
          </SecondaryButton>
        </form>
      </FieldPanel>
    </div>
  );
}
