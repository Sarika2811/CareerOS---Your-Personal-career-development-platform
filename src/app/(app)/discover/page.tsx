"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Compass, FlaskConical, Sparkles } from "lucide-react";
import { BLUEPRINTS, PRIMARY_P0_ROLE_IDS, SKILLS } from "@/lib/data/catalog";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { callAiTask } from "@/lib/ai/client";
import { buildContextPack } from "@/lib/context/buildContextPack";
import { replaceRoadmap, setCareerGoals } from "@/lib/db/repositories/careerosRepo";
import { generateRoadmap } from "@/lib/engines/scheduler";
import type { RoleBlueprint } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function DiscoverPage() {
  const router = useRouter();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { pushToast } = useToast();

  const [customRole, setCustomRole] = useState("");
  const [generatingCustom, setGeneratingCustom] = useState(false);

  if (!state.hydrated) return <PageSkeleton title="Loading Discover" />;

  const completedTasteIds = new Set(
    state.proofs.filter((p) => p.type === "taste_test").map((p) => p.artifactText.split(":")[0]?.trim())
  );

  const tasteRoles = BLUEPRINTS.filter((b) => Boolean(b.tasteTest));

  const handleCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customRole.trim()) return;
    setGeneratingCustom(true);

    const ctx = buildContextPack({
      currentScreen: "/discover",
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

    const res = await callAiTask<RoleBlueprint>(
      "custom_blueprint",
      {
        customRoleName: customRole.trim(),
        validSkillIds: SKILLS.map((s) => s.id),
      },
      ctx
    );

    setGeneratingCustom(false);
    if (!res.ok) {
      pushToast({
        tone: "error",
        title: "Custom role generation unavailable",
        detail: `${res.error.message} Pick one of the 10 verified blueprints instead.`,
      });
      return;
    }

    const customBp: RoleBlueprint = { ...res.data, isAiGenerated: true };
    const targetDate =
      state.profile?.constraints.targetDate ??
      new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10);

    await setCareerGoals(customBp.id, undefined, targetDate, customBp);
    const gen = generateRoadmap(customBp, state.skillStates, {
      hoursPerWeek: state.profile?.constraints.hoursPerWeek ?? 10,
      targetDate,
    });
    await replaceRoadmap(gen.legs, gen.milestones);
    pushToast({
      tone: "info",
      title: "Custom AI-generated blueprint saved",
      detail: "AI-generated, verify before relying on it.",
    });
    router.push("/roadmap");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 01 · Discover</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">Where should I start?</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            Test roles by doing short 8-minute realistic tasks instead of personality quizzes, then lock your primary and backup directions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/start">
            <SecondaryButton className="min-h-[40px] text-xs">
              {state.profile ? "Edit Intake Answers" : "Start 4-Step Intake"}
            </SecondaryButton>
          </Link>
          <Link href="/discover/report">
            <PrimaryButton className="min-h-[40px] text-xs">
              <Compass className="h-4 w-4" /> View Direction Report
            </PrimaryButton>
          </Link>
        </div>
      </div>

      {!state.profile && (
        <FieldPanel className="p-5" deep>
          <p className="text-sm font-semibold">You haven&apos;t completed the 4-step intake yet.</p>
          <p className="mt-1 text-xs text-ink-soft">
            Run Intake first so your background, scenario preferences, and weekly hours shape your Direction Report.
          </p>
          <Link href="/start" className="mt-3 inline-block">
            <PrimaryButton className="min-h-[38px] text-xs">Start Intake Wizard</PrimaryButton>
          </Link>
        </FieldPanel>
      )}

      {/* Taste Tests Catalog */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <MonoLabel>Taste Tests (Discovery by Doing)</MonoLabel>
          <span className="font-mono text-xs text-ink-soft">
            Signals exploration only — never fakes skill levels
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tasteRoles.map((bp) => {
            const isCoreP0 = (PRIMARY_P0_ROLE_IDS as readonly string[]).includes(bp.id);
            const done = completedTasteIds.has(bp.id);
            return (
              <FieldPanel key={bp.id} className="flex flex-col justify-between p-4" deep={isCoreP0}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="border border-ink bg-paper px-1.5 py-0.5 font-mono text-[10px] uppercase">
                      {isCoreP0 ? "Core Role" : "Extended Role"}
                    </span>
                    <span className="font-mono text-xs text-ink-soft">
                      ~{bp.tasteTest?.durationMinutes} min
                    </span>
                  </div>
                  <h2 className="mt-2.5 font-display text-lg font-bold">{bp.name}</h2>
                  <p className="mt-1 text-xs font-semibold text-ink-soft">
                    {bp.tasteTest?.title}
                  </p>
                  <p className="mt-1.5 text-xs text-ink-soft">{bp.summary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone/40 pt-3">
                  {done ? (
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-moss">
                      <CheckCircle2 className="h-4 w-4" /> Completed
                    </span>
                  ) : (
                    <span className="font-mono text-xs text-ink-soft">Not tried yet</span>
                  )}
                  <Link href={`/discover/taste/${bp.id}`}>
                    <SecondaryButton className="min-h-[36px] px-3 py-1 text-xs">
                      <FlaskConical className="h-3.5 w-3.5 text-vermilion" />
                      {done ? "Retake" : "Try Task"}
                    </SecondaryButton>
                  </Link>
                </div>
              </FieldPanel>
            );
          })}
        </div>
      </section>

      {/* Custom role fallback */}
      <FieldPanel className="p-5">
        <MonoLabel>Custom Role Fallback</MonoLabel>
        <h2 className="mt-1 font-display text-lg font-bold">
          Looking for a role outside the 10 built-in blueprints?
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          If Gemini is available, it can generate a blueprint mapped to our verified skill taxonomy (badged &ldquo;AI-generated, verify before relying on it&rdquo;).
        </p>
        <form onSubmit={handleCustomRole} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            value={customRole}
            onChange={(e) => setCustomRole(e.target.value)}
            placeholder="e.g., Embedded Systems Engineer"
            className="min-h-[44px] flex-1 border border-ink bg-paper px-3 text-sm"
          />
          <SecondaryButton
            type="submit"
            disabled={generatingCustom || !customRole.trim() || !health?.aiConfigured}
          >
            <Sparkles className="h-4 w-4 text-vermilion" />
            {generatingCustom ? "Generating..." : "Generate Custom Blueprint"}
          </SecondaryButton>
        </form>
        {!health?.aiConfigured && (
          <p className="mt-2 font-mono text-[11px] text-ochre-text">
            Custom blueprint generation requires GEMINI_API_KEY. Use the 10 curated blueprints below anytime.
          </p>
        )}
      </FieldPanel>

      <div className="flex justify-end">
        <Link href="/discover/report">
          <PrimaryButton>
            Proceed to Direction Report <ArrowRight className="h-4 w-4" />
          </PrimaryButton>
        </Link>
      </div>
    </div>
  );
}
