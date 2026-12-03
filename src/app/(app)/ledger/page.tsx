"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Plus, ScrollText, ShieldCheck } from "lucide-react";
import { SKILLS, getSkillName } from "@/lib/data/catalog";
import { addProof } from "@/lib/db/repositories/careerosRepo";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import type { ProofType } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  ProofStamp,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

const VERIFICATION_LABELS = {
  ai_checked: { label: "AI-Checked (Rubric)", cls: "border-moss/70 text-moss" },
  link_present: { label: "Link-Backed", cls: "border-lake/70 text-lake" },
  self: { label: "Self-Reported", cls: "border-ochre/70 text-ochre-text" },
} as const;

export default function LedgerPage() {
  const state = useCareerOSState();
  const { pushToast } = useToast();
  const [typeFilter, setTypeFilter] = useState("all");
  const [showLogForm, setShowLogForm] = useState(false);

  // External evidence form state
  const [evType, setEvType] = useState<"certificate" | "work" | "competition" | "contribution">(
    "certificate"
  );
  const [evTitle, setEvTitle] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [evUrl, setEvUrl] = useState("");
  const [evSkills, setEvSkills] = useState<string[]>(["python"]);
  const [evSaving, setEvSaving] = useState(false);
  const [evError, setEvError] = useState("");

  const sortedProofs = useMemo(() => {
    return [...state.proofs]
      .filter((p) => typeFilter === "all" || p.type === typeFilter)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.proofs, typeFilter]);

  const skillRows = useMemo(() => {
    return Object.values(state.skillStates).sort((a, b) => b.level - a.level);
  }, [state.skillStates]);

  const integrityStats = useMemo(() => {
    const aiChecked = state.proofs.filter((p) => p.verification === "ai_checked").length;
    const linkBacked = state.proofs.filter((p) => p.verification === "link_present").length;
    const selfReported = state.proofs.filter((p) => p.verification === "self").length;
    const claimedOnly = skillRows.filter((s) => s.level === 0).length;
    return { aiChecked, linkBacked, selfReported, claimedOnly };
  }, [state.proofs, skillRows]);

  if (!state.hydrated) return <PageSkeleton title="Loading Proof Ledger" />;

  const toggleSkill = (skillId: string) => {
    setEvSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId].slice(0, 5)
    );
  };

  const handleLogExternalEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvError("");

    const trimmedTitle = evTitle.trim();
    const trimmedDesc = evDesc.trim();
    const trimmedUrl = evUrl.trim();

    if (trimmedTitle.length < 4) {
      setEvError("Enter a clear title (at least 4 characters).");
      return;
    }
    if (trimmedDesc.length < 15) {
      setEvError("Describe what was built, learned, or accomplished (at least 15 characters).");
      return;
    }
    if (evSkills.length === 0) {
      setEvError("Select at least one taxonomy skill.");
      return;
    }
    if (trimmedUrl && !/^https?:\/\/\S+/i.test(trimmedUrl)) {
      setEvError("Evidence URL must start with http:// or https://");
      return;
    }

    setEvSaving(true);
    try {
      const proofType: ProofType = evType;
      const hasUrl = Boolean(trimmedUrl);
      await addProof({
        id: `proof-ext-${Date.now()}`,
        type: proofType,
        title: trimmedTitle,
        description: trimmedDesc,
        skillIds: evSkills,
        evidenceLinks: hasUrl ? [trimmedUrl] : [],
        artifactText: trimmedDesc,
        verification: hasUrl ? "link_present" : "self",
        sourceModule: "ledger",
        isSample: false,
        createdAt: new Date().toISOString(),
      });

      setEvTitle("");
      setEvDesc("");
      setEvUrl("");
      setShowLogForm(false);
      pushToast({
        tone: "success",
        title: hasUrl ? "Link-backed proof recorded" : "Self-reported record logged",
        detail: hasUrl
          ? "Skill levels, Proof Coverage, and Resume Studio updated immediately."
          : "Recorded as self-reported (no verification URL, so L2/L3 skill levels were not boosted).",
      });
    } finally {
      setEvSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Backbone · Proof Ledger</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">Your Evidence &amp; Receipts</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Every skill level across all eight modules is derived deterministically from the proofs listed here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            onClick={() => setShowLogForm((v) => !v)}
            className="min-h-[40px] text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            {showLogForm ? "Close Form" : "Log External Evidence"}
          </SecondaryButton>
          <Link href="/learn">
            <PrimaryButton className="min-h-[40px] text-xs">Earn New Proof</PrimaryButton>
          </Link>
        </div>
      </div>

      {/* Verification Integrity Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <FieldPanel className="p-3.5" deep>
          <MonoLabel>AI-Checked</MonoLabel>
          <p className="mt-1 font-display text-2xl font-bold text-moss">{integrityStats.aiChecked}</p>
          <p className="text-[11px] text-ink-soft">Rubric-graded checks</p>
        </FieldPanel>
        <FieldPanel className="p-3.5" deep>
          <MonoLabel>Link-Backed</MonoLabel>
          <p className="mt-1 font-display text-2xl font-bold text-lake">{integrityStats.linkBacked}</p>
          <p className="text-[11px] text-ink-soft">Public repo / credential URL</p>
        </FieldPanel>
        <FieldPanel className="p-3.5" deep>
          <MonoLabel>Self-Reported</MonoLabel>
          <p className="mt-1 font-display text-2xl font-bold text-ochre-text">
            {integrityStats.selfReported}
          </p>
          <p className="text-[11px] text-ink-soft">Study logs / unlinked notes</p>
        </FieldPanel>
        <FieldPanel className="p-3.5" deep>
          <MonoLabel>Incomplete (L0)</MonoLabel>
          <p className="mt-1 font-display text-2xl font-bold text-vermilion">
            {integrityStats.claimedOnly}
          </p>
          <p className="text-[11px] text-ink-soft">Claimed skills awaiting proof</p>
        </FieldPanel>
      </div>

      {/* Log External Evidence (Certificates, Work, Competitions, Contributions) */}
      {showLogForm && (
        <FieldPanel className="p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-moss" />
            <MonoLabel>Record External Certificate, Practical Experience, or Achievement</MonoLabel>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Honesty rule: certificates with an official verification URL raise skills to <strong>L2 Practised</strong>; practical experience, competitions, or contributions with an evidence URL raise skills to <strong>L3 Applied</strong>. Unlinked claims stay <strong>Self-Reported (L0)</strong>.
          </p>
          <form onSubmit={handleLogExternalEvidence} className="mt-4 space-y-3 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="font-mono text-[11px] uppercase text-ink-soft">Evidence Category</span>
                <select
                  value={evType}
                  onChange={(e) =>
                    setEvType(e.target.value as "certificate" | "work" | "competition" | "contribution")
                  }
                  className="mt-1 w-full border border-ink bg-paper px-3 py-2 text-sm"
                >
                  <option value="certificate">Certificate / Course Credential (L2 w/ URL)</option>
                  <option value="work">Practical Experience / Internship (L3 w/ URL)</option>
                  <option value="competition">Competition / Hackathon Achievement (L3 w/ URL)</option>
                  <option value="contribution">Open-Source Contribution (L3 w/ URL)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-mono text-[11px] uppercase text-ink-soft">Title</span>
                <input
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="e.g., AWS Cloud Practitioner or Backend Intern at Acme"
                  className="mt-1 w-full border border-ink bg-paper px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="font-mono text-[11px] uppercase text-ink-soft">
                Verification / Evidence URL (recommended)
              </span>
              <input
                type="url"
                value={evUrl}
                onChange={(e) => setEvUrl(e.target.value)}
                placeholder="https://github.com/... or https://coursera.org/verify/..."
                className="mt-1 w-full border border-ink bg-paper px-3 py-2 font-mono text-xs"
              />
            </label>

            <label className="block">
              <span className="font-mono text-[11px] uppercase text-ink-soft">
                Outcomes &amp; Concrete Responsibilities
              </span>
              <textarea
                rows={3}
                value={evDesc}
                onChange={(e) => setEvDesc(e.target.value)}
                placeholder="Describe what you built, delivered, or verified..."
                className="mt-1 w-full border border-ink bg-paper p-2.5 text-sm"
              />
            </label>

            <div>
              <span className="block font-mono text-[11px] uppercase text-ink-soft">
                Demonstrated Skills (up to 5)
              </span>
              <div className="mt-1.5 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto border border-stone/50 bg-paper-deep p-2">
                {SKILLS.map((s) => {
                  const selected = evSkills.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleSkill(s.id)}
                      className={`border px-2 py-1 font-mono text-[11px] ${
                        selected
                          ? "border-ink bg-ink font-semibold text-paper"
                          : "border-stone/60 bg-paper text-ink hover:border-ink"
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {evError && (
              <p className="border border-vermilion bg-vermilion/10 px-3 py-2 text-xs text-vermilion">
                {evError}
              </p>
            )}

            <PrimaryButton type="submit" disabled={evSaving} className="min-h-[42px] text-xs">
              {evSaving ? "Saving Proof..." : "Save to Proof Ledger"}
            </PrimaryButton>
          </form>
        </FieldPanel>
      )}

      {/* Skill Level Table */}
      <FieldPanel className="overflow-x-auto p-5" deep>
        <MonoLabel>Derived Skill-Level Table ({skillRows.length} tracked skills)</MonoLabel>
        {skillRows.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">
            No skills claimed or proven yet. Start in{" "}
            <Link href="/start" className="underline">
              Intake
            </Link>{" "}
            or{" "}
            <Link href="/learn" className="underline">
              Learn
            </Link>
            .
          </p>
        ) : (
          <table className="mt-3 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink font-mono uppercase text-ink-soft">
                <th className="py-2 pr-3">Skill</th>
                <th className="py-2 pr-3">Level</th>
                <th className="py-2 pr-3">Proofs</th>
                <th className="py-2">Evidence Basis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone/40">
              {skillRows.map((row) => (
                <tr key={row.skillId}>
                  <td className="py-2.5 pr-3 font-semibold text-ink">
                    <Link href={`/learn/skill/${row.skillId}`} className="underline hover:text-vermilion">
                      {getSkillName(row.skillId)}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3">
                    <ProofStamp level={row.level} />
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{row.proofIds.length}</td>
                  <td className="py-2.5 text-ink-soft">{row.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </FieldPanel>

      {/* Filterable Timeline of Proofs */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MonoLabel>Proof Timeline ({sortedProofs.length})</MonoLabel>
          <select
            aria-label="Filter proofs by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="min-h-[38px] border border-ink bg-paper px-2.5 text-xs"
          >
            <option value="all">All proof types</option>
            <option value="lesson">Lesson (L1)</option>
            <option value="checkpoint">Checkpoint (L2)</option>
            <option value="certificate">Certificate (L2 w/ URL)</option>
            <option value="project">Project (L3)</option>
            <option value="work">Practical Experience / Internship (L3)</option>
            <option value="contribution">Contribution (L3)</option>
            <option value="competition">Competition (L3)</option>
            <option value="interview_practice">Interview Practice (L4 bridge)</option>
            <option value="taste_test">Taste Test (Signal)</option>
            <option value="application_outcome">Application Outcome</option>
          </select>
        </div>

        {sortedProofs.length === 0 ? (
          <FieldPanel className="p-6">
            <ScrollText className="h-6 w-6 text-stone" />
            <p className="mt-2 text-sm text-ink-soft">No proofs match this filter.</p>
          </FieldPanel>
        ) : (
          <div className="space-y-2.5">
            {sortedProofs.map((p) => {
              const badge = VERIFICATION_LABELS[p.verification] ?? VERIFICATION_LABELS.self;
              return (
                <FieldPanel key={p.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="border border-ink bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] uppercase">
                          {p.type} · {p.sourceModule}
                        </span>
                        <span
                          className={`border bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] uppercase ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-[11px] text-ink-soft">
                          {p.createdAt.slice(0, 10)}
                        </span>
                        {p.isSample && (
                          <span className="border border-ochre bg-ochre px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                            SAMPLE
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 font-display text-lg font-bold">{p.title}</h2>
                      <p className="mt-0.5 text-xs text-ink-soft">{p.description}</p>
                      {p.aiReview?.disputeNote && (
                        <p className="mt-1.5 border-l-2 border-ochre pl-2 font-mono text-[11px] text-ochre-text">
                          Dispute note: {p.aiReview.disputeNote}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {p.skillIds.map((sid) => (
                          <span
                            key={sid}
                            className="border border-moss/50 px-1.5 py-0.5 font-mono text-[10px] text-moss"
                          >
                            {getSkillName(sid)}
                          </span>
                        ))}
                      </div>
                    </div>
                    {p.evidenceLinks[0] && (
                      <a
                        href={p.evidenceLinks[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-vermilion underline"
                      >
                        Evidence <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </FieldPanel>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
