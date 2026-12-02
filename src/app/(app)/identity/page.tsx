"use client";

import React, { useMemo, useState } from "react";
import { Download, Printer, ShieldAlert, Sparkles } from "lucide-react";
import { BLUEPRINTS, getBlueprint, getSkillName } from "@/lib/data/catalog";
import { evaluateClaimGuard } from "@/lib/engines/claimGuard";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import {
  addSingleMilestone,
  getOrUpdateSettings,
} from "@/lib/db/repositories/careerosRepo";
import { callAiTask } from "@/lib/ai/client";
import { buildContextPack } from "@/lib/context/buildContextPack";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  ProofStamp,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface ResumeComposeResult {
  headline: string;
  bullets: Array<{
    proofId: string;
    title: string;
    bullet: string;
    missingMetricQuestion?: string;
  }>;
}

interface LinkedinKitResult {
  headlines: string[];
  about: string;
  projectBullets: Array<{ title: string; bullet: string }>;
  featuredSuggestions: string[];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function IdentityPage() {
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"resume" | "linkedin" | "portfolio">("resume");
  const [targetRoleId, setTargetRoleId] = useState<string>("");
  const [template, setTemplate] = useState<"classic" | "compact">("classic");
  const [includeSampleProofs, setIncludeSampleProofs] = useState(false);
  const [currentlyLearningIds, setCurrentlyLearningIds] = useState<string[]>([]);
  const [selectedProofIds, setSelectedProofIds] = useState<string[] | null>(null);
  const [customMetrics, setCustomMetrics] = useState<Record<string, string>>({});
  const [resumeDraft, setResumeDraft] = useState<ResumeComposeResult | null>(null);
  const [composing, setComposing] = useState(false);

  const [linkedinDraft, setLinkedinDraft] = useState<LinkedinKitResult | null>(null);
  const [generatingLinkedin, setGeneratingLinkedin] = useState(false);

  const activeRoleId = targetRoleId || state.primaryGoal?.roleId || "backend-developer";
  const blueprint = getBlueprint(activeRoleId, state.primaryGoal?.customBlueprint) ?? BLUEPRINTS[0];

  const eligibleProofs = useMemo(() => {
    return state.proofs.filter((p) => {
      if (!includeSampleProofs && p.isSample) return false;
      return p.type !== "taste_test";
    });
  }, [state.proofs, includeSampleProofs]);

  const effectiveSelectedProofIds =
    selectedProofIds ?? eligibleProofs.slice(0, 6).map((p) => p.id);

  const selectedProofs = useMemo(
    () => eligibleProofs.filter((p) => effectiveSelectedProofIds.includes(p.id)),
    [eligibleProofs, effectiveSelectedProofIds]
  );

  // Claim Guard checks all skills requested/claimed against actual L1+ proofs
  const claimGuard = useMemo(() => {
    const requested = [
      ...blueprint.skills.slice(0, 8).map((s) => s.skillId),
      ...state.claims.map((c) => c.skillId),
    ];
    return evaluateClaimGuard(requested, state.claims, state.skillStates);
  }, [blueprint.skills, state.claims, state.skillStates]);

  if (!state.hydrated) return <PageSkeleton title="Loading Professional Identity" />;

  const handleMoveToLearning = (skillId: string) => {
    setCurrentlyLearningIds((prev) => Array.from(new Set([...prev, skillId])));
    pushToast({
      tone: "info",
      title: `Moved ${getSkillName(skillId)} to 'Currently learning'`,
      detail: "It will appear honestly under Learning, never as a demonstrated skill.",
    });
  };

  const handleEarnProof = async (skillId: string) => {
    const legId = state.roadmapLegs[0]?.id || "leg-identity";
    await addSingleMilestone({
      id: `ms-guard-${skillId}-${Date.now()}`,
      legId,
      title: `Earn proof for ${getSkillName(skillId)} (Claim Guard)`,
      description: `Added from Professional Identity Claim Guard so you can prove ${getSkillName(skillId)}.`,
      skillIds: [skillId],
      requiredProofType: "checkpoint",
      acceptanceCriteria: `Log a 20+ word lesson or pass the ${getSkillName(skillId)} checkpoint (70%+).`,
      estHours: 4,
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      status: "in_progress",
    });
    pushToast({
      tone: "success",
      title: `Added ${getSkillName(skillId)} milestone to Roadmap`,
    });
  };

  const handleComposeResume = async () => {
    if (selectedProofs.length === 0) {
      pushToast({
        tone: "error",
        title: "No proofs selected",
        detail: "Record a proof in Learn or Build first (or toggle Include sample proofs if testing sample mode).",
      });
      return;
    }

    setComposing(true);
    if (health?.aiConfigured) {
      const ctx = buildContextPack({
        currentScreen: "/identity",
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
      const res = await callAiTask<ResumeComposeResult>(
        "resume_compose",
        {
          targetRole: blueprint.name,
          proofs: selectedProofs.map((p) => ({
            id: p.id,
            type: p.type,
            title: p.title,
            description: p.description,
            artifactText: p.artifactText.slice(0, 600),
            skillIds: p.skillIds,
          })),
          customMetrics,
        },
        ctx
      );
      if (res.ok) {
        setResumeDraft(res.data);
        setComposing(false);
        pushToast({ tone: "success", title: "Resume bullets drafted strictly from your proofs" });
        return;
      }
    }

    // Deterministic honest fallback using only recorded proof facts
    setResumeDraft({
      headline: `${blueprint.name} Candidate · ${state.profile?.degree ?? "Undergraduate"}`,
      bullets: selectedProofs.map((p) => {
        const metric = customMetrics[p.id];
        const hasNum = /\d+/.test(p.description + p.artifactText) || Boolean(metric);
        return {
          proofId: p.id,
          title: p.title,
          bullet: `${p.description || p.title} (${p.skillIds.map(getSkillName).join(", ")})${
            metric ? ` — ${metric}` : ""
          }`,
          missingMetricQuestion: hasNum
            ? undefined
            : "What measurable outcome, latency, score, or test count did you observe?",
        };
      }),
    });
    setComposing(false);
    await getOrUpdateSettings({ resumeSelectedProofIds: selectedProofs.map((p) => p.id) });
  };

  const handleDownloadResumeMd = () => {
    const lines = [
      `# ${state.profile?.name ?? "Student Name"}`,
      `${resumeDraft?.headline ?? blueprint.name}`,
      `${state.profile?.degree ?? ""} · ${state.profile?.year ?? ""} · ${state.profile?.constraints.location ?? ""}`,
      ``,
      `## Verified Skills (Evidence-Backed)`,
      claimGuard.verifiedSkills.map((v) => `${v.name} (L${v.level})`).join(" · ") || "None verified yet",
      ``,
      ...(currentlyLearningIds.length > 0
        ? [`## Currently Learning`, currentlyLearningIds.map(getSkillName).join(" · "), ``]
        : []),
      `## Evidence & Projects`,
      ...(resumeDraft?.bullets ?? []).map((b) => `- **${b.title}:** ${b.bullet}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "careeros-resume.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateLinkedin = async () => {
    setGeneratingLinkedin(true);
    if (health?.aiConfigured && eligibleProofs.length > 0) {
      const ctx = buildContextPack({
        currentScreen: "/identity",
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
      const res = await callAiTask<LinkedinKitResult>(
        "linkedin_kit",
        {
          targetRole: blueprint.name,
          proofs: eligibleProofs.slice(0, 8).map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            skillIds: p.skillIds,
          })),
        },
        ctx
      );
      if (res.ok) {
        setLinkedinDraft(res.data);
        setGeneratingLinkedin(false);
        return;
      }
    }

    const topSkills = claimGuard.verifiedSkills.slice(0, 4).map((s) => s.name).join(" · ");
    setLinkedinDraft({
      headlines: [
        `${state.profile?.year ?? "CS"} Student | Building toward ${blueprint.name}${topSkills ? ` | ${topSkills}` : ""}`,
        `Aspiring ${blueprint.name} | ${eligibleProofs.length} Verified Project & Checkpoint Proofs`,
        `${state.profile?.degree ?? "Undergraduate"} | Hands-on ${topSkills || blueprint.name}`,
      ],
      about: `I am a ${state.profile?.year ?? "undergraduate"} ${state.profile?.degree ?? "CS"} student preparing for ${blueprint.name} roles. Instead of listing unverified buzzwords, I document my progress through checkpoints and shipped projects (${eligibleProofs.map((p) => p.title).slice(0, 3).join(", ") || "building initial proofs"}).`,
      projectBullets: eligibleProofs
        .filter((p) => p.type === "project" || p.type === "competition")
        .map((p) => ({ title: p.title, bullet: p.description })),
      featuredSuggestions: eligibleProofs.slice(0, 3).map((p) => `Pin proof: ${p.title}`),
    });
    setGeneratingLinkedin(false);
  };

  const handleExportPortfolioHtml = () => {
    const safeName = escapeHtml(state.profile?.name ?? "Student Proof Page");
    const safeRole = escapeHtml(blueprint.name);
    const skillBadges = claimGuard.verifiedSkills
      .map((s) => `<span class="badge">${escapeHtml(s.name)} (L${s.level})</span>`)
      .join(" ");
    const projCards = eligibleProofs
      .map(
        (p) => `<article class="card">
          <h3>${escapeHtml(p.title)}</h3>
          <p class="meta">${escapeHtml(p.type)} · ${escapeHtml(p.createdAt.slice(0, 10))}</p>
          <p>${escapeHtml(p.description)}</p>
          ${p.evidenceLinks[0] ? `<p><a href="${escapeHtml(p.evidenceLinks[0])}">Evidence link</a></p>` : ""}
        </article>`
      )
      .join("\n");

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeName} — Proof Portfolio</title>
<style>
  body { font-family: system-ui, sans-serif; background: #F3EDE0; color: #1D1B16; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.6; }
  .badge { display: inline-block; border: 1px solid #1D1B16; padding: 3px 8px; margin: 3px; font-size: 12px; background: #E8DFCB; }
  .card { border: 1px solid #1D1B16; padding: 16px; margin-bottom: 14px; background: #FFFFFF; }
  .meta { font-size: 12px; color: #4A463C; text-transform: uppercase; }
</style>
</head>
<body>
  <h1>${safeName}</h1>
  <p>Target Direction: <strong>${safeRole}</strong> · Proof Coverage: ${state.coverage?.percentage ?? 0}%</p>
  <h2>Verified Skills</h2>
  <div>${skillBadges || "No verified skills exported."}</div>
  <h2>Proof Receipts</h2>
  ${projCards || "<p>No non-sample proofs recorded yet.</p>"}
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "careeros-portfolio.html";
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ tone: "success", title: "Exported standalone HTML portfolio" });
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 06 · Professional Identity</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">How do I present myself?</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Every resume bullet and skill claim is guarded by your Proof Ledger—unproven claims are blocked until you earn evidence or mark them &ldquo;Currently learning&rdquo;.
          </p>
        </div>
        <div className="flex border border-ink">
          {(["resume", "linkedin", "portfolio"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-[40px] px-3 text-xs font-semibold capitalize ${
                tab === t ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-paper-deep"
              }`}
            >
              {t === "linkedin" ? "LinkedIn Kit" : t}
            </button>
          ))}
        </div>
      </div>

      {/* Claim Guard Panel — ALWAYS visible */}
      <FieldPanel className="no-print border-2 border-ochre p-5" deep>
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-vermilion" />
          <div className="flex-1">
            <MonoLabel className="text-vermilion">Claim Guard (Active on every export)</MonoLabel>
            <h2 className="font-display text-xl font-bold">
              {claimGuard.unprovenClaims.length} Unproven Claim(s) Blocked from Resume Skills
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              You marked these skills or they belong to your target role, but they sit at L0 (no proof yet). Choose how to handle each honestly:
            </p>

            {claimGuard.unprovenClaims.length === 0 ? (
              <p className="mt-2 font-mono text-xs text-moss">
                All evaluated skills have L1+ proof backing!
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {claimGuard.unprovenClaims.slice(0, 6).map((u) => {
                  const moved = currentlyLearningIds.includes(u.skillId);
                  return (
                    <div key={u.skillId} className="border border-ink bg-paper p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink">{u.name}</span>
                        <ProofStamp level={0} />
                      </div>
                      <p className="mt-1 text-ink-soft">{u.reason}</p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <SecondaryButton
                          onClick={() => handleMoveToLearning(u.skillId)}
                          disabled={moved}
                          className="min-h-[32px] px-2.5 py-1 text-[11px]"
                        >
                          {moved ? "In 'Currently learning'" : "Move to Learning"}
                        </SecondaryButton>
                        <PrimaryButton
                          onClick={() => handleEarnProof(u.skillId)}
                          className="min-h-[32px] px-2.5 py-1 text-[11px]"
                        >
                          Earn the proof
                        </PrimaryButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </FieldPanel>

      {/* TAB 1: Resume Studio */}
      {tab === "resume" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <FieldPanel className="no-print space-y-4 p-5 lg:col-span-5">
            <MonoLabel>Resume Controls</MonoLabel>
            <label className="block text-xs">
              <span className="font-semibold">Target Role</span>
              <select
                value={activeRoleId}
                onChange={(e) => setTargetRoleId(e.target.value)}
                className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
              >
                {BLUEPRINTS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold">ATS Single-Column Template</span>
              <select
                value={template}
                onChange={(e) => setTemplate(e.target.value as "classic" | "compact")}
                className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
              >
                <option value="classic">Classic Editorial (Single Column)</option>
                <option value="compact">Compact Technical (Single Column)</option>
              </select>
            </label>

            {state.proofs.some((p) => p.isSample) && (
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={includeSampleProofs}
                  onChange={(e) => setIncludeSampleProofs(e.target.checked)}
                  className="h-4 w-4 accent-vermilion"
                />
                <span>Include SAMPLE proofs (for demo preview only)</span>
              </label>
            )}

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold">
                Select Proofs to Compose ({selectedProofs.length} chosen)
              </span>
              {eligibleProofs.length === 0 ? (
                <p className="text-xs text-ink-soft">
                  No non-sample proofs yet. Toggle &ldquo;Include SAMPLE proofs&rdquo; above if testing sample mode, or earn a proof in Learn/Build.
                </p>
              ) : (
                <div className="max-h-56 space-y-1.5 overflow-y-auto border border-stone/50 p-2">
                  {eligibleProofs.map((p) => {
                    const checked = effectiveSelectedProofIds.includes(p.id);
                    return (
                      <label key={p.id} className="flex cursor-pointer items-start gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedProofIds((prev) => {
                              const base = prev ?? effectiveSelectedProofIds;
                              return base.includes(p.id)
                                ? base.filter((x) => x !== p.id)
                                : [...base, p.id];
                            })
                          }
                          className="mt-0.5 accent-vermilion"
                        />
                        <span>
                          <strong>[{p.type}]</strong> {p.title}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <PrimaryButton onClick={handleComposeResume} disabled={composing} className="w-full">
              <Sparkles className="h-4 w-4" />
              {composing ? "Composing from proofs..." : "Generate Proof-Backed Resume"}
            </PrimaryButton>

            <div className="flex gap-2">
              <SecondaryButton onClick={() => window.print()} className="flex-1 text-xs">
                <Printer className="h-3.5 w-3.5" /> Save as PDF
              </SecondaryButton>
              <SecondaryButton onClick={handleDownloadResumeMd} className="flex-1 text-xs">
                <Download className="h-3.5 w-3.5" /> Export .md
              </SecondaryButton>
            </div>
          </FieldPanel>

          {/* ATS Single-Column Print Sheet */}
          <FieldPanel className="print-sheet p-6 lg:col-span-7" deep={false}>
            <div className="border-b-2 border-ink pb-3">
              <h2 className="font-display text-2xl font-bold">
                {state.profile?.name ?? "Student Name"}
              </h2>
              <p className="text-sm font-medium text-ink-soft">
                {resumeDraft?.headline ?? `${blueprint.name} Candidate`}
              </p>
              <p className="font-mono text-xs text-ink-soft">
                {state.profile?.degree ?? "BTech CS"} · {state.profile?.year ?? "Undergraduate"} ·{" "}
                {state.profile?.constraints.location ?? "India"}
              </p>
            </div>

            <div className={template === "compact" ? "mt-3 space-y-3 text-xs" : "mt-4 space-y-4 text-sm"}>
              <section>
                <h3 className="border-b border-stone pb-1 font-mono text-xs font-bold uppercase tracking-wider">
                  Verified Skills (Backed by Proof Ledger)
                </h3>
                <p className="mt-1.5">
                  {claimGuard.verifiedSkills.length > 0
                    ? claimGuard.verifiedSkills.map((s) => `${s.name} (L${s.level})`).join(" · ")
                    : "Earn at least one L1+ proof to display verified skills here."}
                </p>
              </section>

              {currentlyLearningIds.length > 0 && (
                <section>
                  <h3 className="border-b border-stone pb-1 font-mono text-xs font-bold uppercase tracking-wider">
                    Currently Learning
                  </h3>
                  <p className="mt-1.5">{currentlyLearningIds.map(getSkillName).join(" · ")}</p>
                </section>
              )}

              <section>
                <h3 className="border-b border-stone pb-1 font-mono text-xs font-bold uppercase tracking-wider">
                  Verified Projects &amp; Evidence
                </h3>
                <ul className="mt-2 space-y-2.5">
                  {(resumeDraft?.bullets ??
                    selectedProofs.map((p) => ({
                      proofId: p.id,
                      title: p.title,
                      bullet: p.description,
                      missingMetricQuestion: undefined as string | undefined,
                    }))
                  ).map((b) => (
                    <li key={b.proofId}>
                      <p className="font-semibold text-ink">{b.title}</p>
                      <p className="text-ink-soft">• {b.bullet}</p>
                      {b.missingMetricQuestion && (
                        <div className="no-print mt-1.5 border border-ochre bg-paper-deep p-2 text-xs">
                          <p className="font-semibold text-ochre-text">
                            No invented metrics: {b.missingMetricQuestion}
                          </p>
                          <div className="mt-1 flex gap-2">
                            <input
                              type="text"
                              value={customMetrics[b.proofId] || ""}
                              onChange={(e) =>
                                setCustomMetrics((prev) => ({
                                  ...prev,
                                  [b.proofId]: e.target.value,
                                }))
                              }
                              placeholder="Enter a real measured number (e.g., 12 tests passing)..."
                              className="min-h-[32px] flex-1 border border-ink bg-paper px-2"
                            />
                            <SecondaryButton
                              onClick={handleComposeResume}
                              className="min-h-[32px] px-2 py-0.5 text-[11px]"
                            >
                              Update
                            </SecondaryButton>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </FieldPanel>
        </div>
      )}

      {/* TAB 2: LinkedIn Kit */}
      {tab === "linkedin" && (
        <FieldPanel className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-3">
            <div>
              <MonoLabel>LinkedIn Kit (Manual Copy · No LinkedIn Integration)</MonoLabel>
              <h2 className="font-display text-xl font-bold">Profile Text from Verified Proofs</h2>
            </div>
            <PrimaryButton onClick={handleGenerateLinkedin} disabled={generatingLinkedin}>
              <Sparkles className="h-4 w-4" />
              {generatingLinkedin ? "Drafting..." : "Draft LinkedIn Kit"}
            </PrimaryButton>
          </div>

          {linkedinDraft && (
            <div className="space-y-4 text-sm">
              <div>
                <MonoLabel>3 Honest Headline Options</MonoLabel>
                <ul className="mt-2 space-y-1.5">
                  {linkedinDraft.headlines.map((h, i) => (
                    <li key={i} className="border border-ink bg-paper-deep p-2.5">
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <MonoLabel>About Section</MonoLabel>
                <p className="mt-1.5 border border-ink bg-paper p-3 leading-relaxed">
                  {linkedinDraft.about}
                </p>
              </div>
              <div>
                <MonoLabel>Deterministic Profile Checklist</MonoLabel>
                <ul className="mt-1.5 list-disc pl-5 text-xs text-ink-soft">
                  <li>Headline mentions target role without inflated titles.</li>
                  <li>Featured section links to at least 1 public GitHub repo or live artifact.</li>
                  <li>Skills section lists only L1+ verified skills first.</li>
                </ul>
              </div>
            </div>
          )}
        </FieldPanel>
      )}

      {/* TAB 3: Portfolio */}
      {tab === "portfolio" && (
        <FieldPanel className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-3">
            <div>
              <MonoLabel>Proof Page Portfolio (P1)</MonoLabel>
              <h2 className="font-display text-xl font-bold">Standalone Proof Portfolio</h2>
            </div>
            <PrimaryButton onClick={handleExportPortfolioHtml}>
              <Download className="h-4 w-4" /> Export Standalone HTML
            </PrimaryButton>
          </div>
          <p className="text-xs text-ink-soft">
            Exports a self-contained, escaped single-file HTML portfolio containing your verified skills and selected project proofs.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {eligibleProofs.map((p) => (
              <div key={p.id} className="border border-ink bg-paper-deep p-3.5 text-sm">
                <MonoLabel>{p.type} · {p.createdAt.slice(0, 10)}</MonoLabel>
                <p className="mt-1 font-bold">{p.title}</p>
                <p className="mt-1 text-xs text-ink-soft">{p.description}</p>
              </div>
            ))}
          </div>
        </FieldPanel>
      )}
    </div>
  );
}
