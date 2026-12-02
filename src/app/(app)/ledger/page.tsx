"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, ScrollText } from "lucide-react";
import { getSkillName } from "@/lib/data/catalog";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  ProofStamp,
} from "@/components/ui/FieldAtlas";

export default function LedgerPage() {
  const state = useCareerOSState();
  const [typeFilter, setTypeFilter] = useState("all");

  const sortedProofs = useMemo(() => {
    return [...state.proofs]
      .filter((p) => typeFilter === "all" || p.type === typeFilter)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.proofs, typeFilter]);

  const skillRows = useMemo(() => {
    return Object.values(state.skillStates).sort((a, b) => b.level - a.level);
  }, [state.skillStates]);

  if (!state.hydrated) return <PageSkeleton title="Loading Proof Ledger" />;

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
        <Link href="/learn">
          <PrimaryButton className="min-h-[40px] text-xs">Earn New Proof</PrimaryButton>
        </Link>
      </div>

      {/* Skill Level Table */}
      <FieldPanel className="overflow-x-auto p-5" deep>
        <MonoLabel>Derived Skill-Level Table ({skillRows.length} tracked skills)</MonoLabel>
        {skillRows.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">
            No skills claimed or proven yet. Start in <Link href="/start" className="underline">Intake</Link> or <Link href="/learn" className="underline">Learn</Link>.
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
            <option value="project">Project (L3)</option>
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
            {sortedProofs.map((p) => (
              <FieldPanel key={p.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="border border-ink bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] uppercase">
                        {p.type} · {p.sourceModule}
                      </span>
                      <span className="font-mono text-[11px] text-ink-soft">
                        {p.createdAt.slice(0, 10)} · {p.verification}
                      </span>
                      {p.isSample && (
                        <span className="border border-ochre bg-ochre px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                          SAMPLE
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-bold">{p.title}</h2>
                    <p className="mt-0.5 text-xs text-ink-soft">{p.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.skillIds.map((sid) => (
                        <span key={sid} className="border border-moss/50 px-1.5 py-0.5 font-mono text-[10px] text-moss">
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
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
