"use client";

import React, { useState } from "react";
import { Flag, ScanSearch } from "lucide-react";
import { SKILLS, getSkillName } from "@/lib/data/catalog";
import { computeJdFit, extractJdDeterministic } from "@/lib/engines/jdFit";
import type { SkillLevelState } from "@/lib/engines/skillLevels";
import { addSingleMilestone, saveApplication } from "@/lib/db/repositories/careerosRepo";
import type { JdXrayResult, RoadmapLeg, RoleBlueprint } from "@/lib/types/domain";
import type { AiClientResponse } from "@/lib/ai/client";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface JdXrayTabProps {
  blueprint: RoleBlueprint;
  skillStates: Record<string, SkillLevelState>;
  roadmapLegs: RoadmapLeg[];
  aiConfigured: boolean;
  runAi: <T>(task: "jd_xray", input: unknown) => Promise<AiClientResponse<T>>;
  cancelAi: () => void;
  onSavedToTracker: () => void;
}

export function JdXrayTab({
  blueprint,
  skillStates,
  roadmapLegs,
  aiConfigured,
  runAi,
  cancelAi,
  onSavedToTracker,
}: JdXrayTabProps) {
  const { pushToast } = useToast();
  const [jdText, setJdText] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [analyzingJd, setAnalyzingJd] = useState(false);
  const [xrayResult, setXrayResult] = useState<JdXrayResult | null>(null);

  const handleRunXray = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jdText.trim().length < 20) {
      pushToast({ tone: "error", title: "Paste at least 20 characters of a job description." });
      return;
    }
    if (jdText.length > 12_000) {
      pushToast({ tone: "error", title: "JD exceeds 12,000 character limit." });
      return;
    }

    setAnalyzingJd(true);
    const validSkillIds = SKILLS.map((s) => s.id);
    let extracted = extractJdDeterministic(jdText, validSkillIds);

    if (aiConfigured) {
      const res = await runAi<typeof extracted>("jd_xray", {
        jdText: jdText.trim(),
        validSkillIds,
      });
      if (res.ok) extracted = res.data;
    }

    setXrayResult(computeJdFit(extracted, skillStates, blueprint));
    setAnalyzingJd(false);
  };

  const handleAddBridgeToRoadmap = async () => {
    if (!xrayResult || xrayResult.bridgePlan.length === 0) return;
    const legId = roadmapLegs[0]?.id || "leg-bridge";
    for (const step of xrayResult.bridgePlan) {
      await addSingleMilestone({
        id: `ms-jd-${step.skillId}-${Date.now()}`,
        legId,
        title: `Bridge Gap (${xrayResult.title}): ${getSkillName(step.skillId)}`,
        description: step.reason,
        skillIds: [step.skillId],
        requiredProofType: "checkpoint",
        acceptanceCriteria: `Reach L${step.targetLevel} on ${getSkillName(step.skillId)} for ${xrayResult.title}.`,
        estHours: step.estHours,
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        status: "in_progress",
      });
    }
    pushToast({
      tone: "success",
      title: `Added ${xrayResult.bridgePlan.length} bridge milestone(s) to Roadmap`,
    });
  };

  const handleSaveJdToTracker = async () => {
    if (!xrayResult) return;
    await saveApplication({
      id: `app-${Date.now()}`,
      company: companyName.trim() || "Target Company",
      roleTitle: xrayResult.title,
      stage: "Saved",
      updatedAt: new Date().toISOString(),
      followUpDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      jdText: jdText.trim(),
      xrayJson: xrayResult,
      stageHistory: [{ stage: "Saved", ts: new Date().toISOString() }],
    });
    onSavedToTracker();
    pushToast({ tone: "success", title: "Saved application to Tracker" });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <FieldPanel className="p-5 lg:col-span-6">
        <MonoLabel>Primary Path · JD X-ray</MonoLabel>
        <h2 className="mt-1 font-display text-xl font-bold">Paste any Job Description</h2>
        <form onSubmit={handleRunXray} className="mt-3 space-y-3">
          <input
            type="text"
            aria-label="Company name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company name (optional, for tracker)"
            className="min-h-[40px] w-full border border-ink bg-paper px-3 text-sm"
          />
          <textarea
            rows={8}
            aria-label="Job description text"
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            maxLength={12_000}
            placeholder="Paste the full internship or job description here (requirements, eligibility, stipend/experience)..."
            className="w-full border border-ink bg-paper p-3 text-sm"
          />
          <div className="flex items-center justify-between text-xs text-ink-soft">
            <span>{jdText.length}/12,000 chars</span>
            <div className="flex gap-2">
              {analyzingJd && (
                <SecondaryButton onClick={cancelAi} className="min-h-[40px] text-xs">
                  Cancel
                </SecondaryButton>
              )}
              <PrimaryButton type="submit" disabled={analyzingJd}>
                <ScanSearch className="h-4 w-4" />
                {analyzingJd ? "Scanning..." : "Run JD X-ray"}
              </PrimaryButton>
            </div>
          </div>
        </form>
      </FieldPanel>

      <FieldPanel className="p-5 lg:col-span-6" deep>
        <MonoLabel>Ledger Fit Classification</MonoLabel>
        {!xrayResult ? (
          <p className="mt-3 text-sm text-ink-soft">
            Paste a JD on the left to extract must-have skills, flag unrealistic requirements, classify{" "}
            <strong>Ready / Stretch / Not Yet</strong> against your Proof Ledger, and build a minimal bridge plan.
          </p>
        ) : (
          <div className="mt-3 space-y-4 text-sm">
            <div className="flex items-start justify-between gap-2 border-b border-stone/40 pb-3">
              <div>
                <h3 className="font-display text-xl font-bold">{xrayResult.title}</h3>
                <p className="font-mono text-xs text-ink-soft">
                  {xrayResult.seniority} · {xrayResult.eligibility}
                </p>
              </div>
              <span
                className={`border-2 px-3 py-1 font-mono text-xs font-bold uppercase ${
                  xrayResult.fitLabel === "Ready"
                    ? "border-moss bg-paper text-moss"
                    : xrayResult.fitLabel === "Stretch"
                      ? "border-ochre bg-paper text-ochre-text"
                      : "border-vermilion bg-paper text-vermilion"
                }`}
              >
                {xrayResult.fitLabel}
              </span>
            </div>

            {xrayResult.redFlags.length > 0 && (
              <div className="border border-vermilion bg-paper p-2.5 text-xs text-vermilion">
                <strong>Red Flags:</strong> {xrayResult.redFlags.join(" · ")}
              </div>
            )}

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <MonoLabel className="text-moss">Matched Proofs ({xrayResult.matchedSkillIds.length})</MonoLabel>
                <p className="mt-1">
                  {xrayResult.matchedSkillIds.map(getSkillName).join(", ") || "None at L2+ yet"}
                </p>
              </div>
              <div>
                <MonoLabel className="text-vermilion">
                  Missing / Below L2 ({xrayResult.missingSkillIds.length})
                </MonoLabel>
                <p className="mt-1">
                  {xrayResult.missingSkillIds.map(getSkillName).join(", ") || "None!"}
                </p>
              </div>
            </div>

            {xrayResult.bridgePlan.length > 0 && (
              <div className="border border-ink bg-paper p-3 text-xs">
                <MonoLabel>Smallest Bridge Plan to Reach Ready</MonoLabel>
                <ul className="mt-1.5 space-y-1">
                  {xrayResult.bridgePlan.map((b) => (
                    <li key={b.skillId}>
                      <strong>{getSkillName(b.skillId)}</strong> (~{b.estHours}h) — {b.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {xrayResult.bridgePlan.length > 0 && (
                <PrimaryButton onClick={handleAddBridgeToRoadmap} className="min-h-[38px] text-xs">
                  <Flag className="h-3.5 w-3.5" /> Add Bridge Plan to Roadmap
                </PrimaryButton>
              )}
              <SecondaryButton onClick={handleSaveJdToTracker} className="min-h-[38px] text-xs">
                Save to Tracker
              </SecondaryButton>
            </div>
          </div>
        )}
      </FieldPanel>
    </div>
  );
}
