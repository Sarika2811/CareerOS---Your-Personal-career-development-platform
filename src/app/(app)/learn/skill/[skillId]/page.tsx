"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, Search } from "lucide-react";
import {
  SKILL_MAP,
  buildHonestSearchLinks,
  getResourcesForSkill,
  getSkillName,
} from "@/lib/data/catalog";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import { countWords } from "@/lib/engines/skillLevels";
import { addProof } from "@/lib/db/repositories/careerosRepo";
import { SkillCheckpointPanel } from "@/components/learn/SkillCheckpointPanel";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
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
        <SkillCheckpointPanel
          skillId={skill.id}
          skillName={skill.name}
          targetLevel={bpSkill?.requiredLevel ?? 2}
          milestones={state.milestones}
          aiConfigured={Boolean(health?.aiConfigured)}
          runAi={(task, input) => runAi(task, input)}
          cancelAi={cancelAi}
          onPassed={() => setJustStamped(true)}
        />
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
