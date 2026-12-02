"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { SKILLS } from "@/lib/data/catalog";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import {
  ElevationBar,
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  ProofStamp,
} from "@/components/ui/FieldAtlas";

export default function LearnPage() {
  const state = useCareerOSState();
  const [search, setSearch] = useState("");

  const grouped = useMemo(() => {
    if (!state.coverage) return null;
    const rows = state.coverage.breakdown;
    const sortByGapImpact = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      b.weight * (1 - b.contributionRatio) - a.weight * (1 - a.contributionRatio);

    return {
      core: rows.filter((r) => r.category === "core").sort(sortByGapImpact),
      supporting: rows.filter((r) => r.category === "supporting").sort(sortByGapImpact),
      bonus: rows.filter((r) => r.category === "bonus").sort(sortByGapImpact),
    };
  }, [state.coverage]);

  const filteredTaxonomy = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SKILLS.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.family.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
    );
  }, [search]);

  if (!state.hydrated) return <PageSkeleton title="Loading Skill Gap Map" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 03 · Learn &amp; Upskill</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">What should I learn?</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Elevation bars compare your proven skill level against your target role. Open any skill dock to read free resources, log learning (L1), or pass a checkpoint (L2).
          </p>
        </div>
        {state.coverage && (
          <div className="border border-ink bg-paper-deep px-3 py-2 text-right">
            <MonoLabel>Goal Coverage</MonoLabel>
            <p className="font-display text-2xl font-bold text-moss">
              {state.coverage.percentage}%
            </p>
          </div>
        )}
      </div>

      {/* Goal Skill Gap Map */}
      {grouped ? (
        <div className="space-y-5">
          {(["core", "supporting", "bonus"] as const).map((cat) => {
            const list = grouped[cat];
            if (list.length === 0) return null;
            return (
              <FieldPanel key={cat} className="p-5">
                <MonoLabel className="text-vermilion">{cat} skills ({list.length})</MonoLabel>
                <div className="mt-2 divide-y divide-stone/40">
                  {list.map((row) => (
                    <div key={row.skillId} className="py-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <ElevationBar
                            label={row.name}
                            currentLevel={row.currentLevel}
                            requiredLevel={row.requiredLevel}
                            category={`W${row.weight}`}
                            hoursRemaining={row.estHoursRemaining}
                            claimedOnly={row.claimedOnly}
                          />
                        </div>
                        <Link
                          href={`/learn/skill/${row.skillId}`}
                          className="mt-3 inline-flex min-h-[38px] shrink-0 items-center gap-1 border border-ink bg-paper-deep px-3 py-1.5 font-mono text-xs font-semibold hover:bg-ink hover:text-paper"
                        >
                          Skill Dock <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </FieldPanel>
            );
          })}
        </div>
      ) : (
        <FieldPanel className="p-5" deep>
          <p className="font-semibold">No primary goal selected yet.</p>
          <p className="mt-1 text-sm text-ink-soft">
            Select a career goal in Discover to see your role-specific Skill Gap Map, or browse any skill below.
          </p>
          <Link href="/discover/report" className="mt-3 inline-block">
            <PrimaryButton className="min-h-[38px] text-xs">Choose Goal</PrimaryButton>
          </Link>
        </FieldPanel>
      )}

      {/* Full Taxonomy Explorer */}
      <FieldPanel className="p-5" deep>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone/40 pb-3">
          <div>
            <MonoLabel>Global Skill Taxonomy ({SKILLS.length} skills)</MonoLabel>
            <h2 className="font-display text-xl font-bold">Browse All Skills</h2>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter skills (e.g., sql, python, react)..."
            aria-label="Filter skills"
            className="min-h-[40px] w-full border border-ink bg-paper px-3 text-sm sm:w-64"
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTaxonomy.map((sk) => {
            const level = state.skillStates[sk.id]?.level ?? 0;
            return (
              <Link
                key={sk.id}
                href={`/learn/skill/${sk.id}`}
                className="flex flex-col justify-between border border-ink bg-paper p-3.5 hover:bg-paper-deep"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-ink-soft">{sk.family}</span>
                    <ProofStamp level={level} />
                  </div>
                  <p className="mt-2 font-semibold text-ink">{sk.name}</p>
                  <p className="mt-1 text-xs text-ink-soft">{sk.description}</p>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 font-mono text-xs text-vermilion">
                  <BookOpen className="h-3.5 w-3.5" /> Open Skill Dock
                </div>
              </Link>
            );
          })}
        </div>
      </FieldPanel>
    </div>
  );
}
