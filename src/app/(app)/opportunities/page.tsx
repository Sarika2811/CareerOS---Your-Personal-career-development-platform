"use client";

import React, { useMemo, useState } from "react";
import { Bookmark, Flag, Radar } from "lucide-react";
import { CURATED_OPPORTUNITIES, getSkillName } from "@/lib/data/catalog";
import { computeOpportunityFit } from "@/lib/engines/opportunities";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import {
  addSingleMilestone,
  saveOpportunity,
} from "@/lib/db/repositories/careerosRepo";
import type { OpportunityRecord } from "@/lib/types/domain";
import { OpportunityDetailDialog } from "@/components/opportunities/OpportunityDetailDialog";
import { AddOpportunityForm } from "@/components/opportunities/AddOpportunityForm";
import {
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function OpportunitiesPage() {
  const state = useCareerOSState();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"radar" | "watchlist" | "add">("radar");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedOpp, setSelectedOpp] = useState<OpportunityRecord | null>(null);

  const mergedAndRanked = useMemo(() => {
    const dbById = new Map(state.opportunities.map((o) => [o.id, o]));
    const curatedAsRecords: OpportunityRecord[] = CURATED_OPPORTUNITIES.map((c) => {
      const saved = dbById.get(c.id);
      if (saved) return saved;
      return {
        id: c.id,
        source: "curated",
        title: c.title,
        organizer: c.organizer,
        category: c.category,
        url: c.url,
        typicalWindow: c.typicalWindow,
        eligibility: c.eligibility,
        skillIds: c.skillIds,
        estHours: c.estHours,
        cost: c.cost,
        status: "radar",
      };
    });

    const userOnly = state.opportunities.filter(
      (o) => !CURATED_OPPORTUNITIES.some((c) => c.id === o.id)
    );

    const all = [...userOnly, ...curatedAsRecords];
    const hoursPerWeek = state.profile?.constraints.hoursPerWeek ?? 8;

    return all
      .map((opp) => ({
        opp,
        fit: computeOpportunityFit(
          opp,
          state.skillStates,
          state.activeBlueprint,
          hoursPerWeek
        ),
      }))
      .sort((a, b) => b.fit.score - a.fit.score);
  }, [state.opportunities, state.skillStates, state.activeBlueprint, state.profile]);

  if (!state.hydrated) return <PageSkeleton title="Loading Opportunities Radar" />;

  const filtered = mergedAndRanked.filter(({ opp }) => {
    if (tab === "watchlist" && opp.status !== "watchlist" && opp.status !== "completed") {
      return false;
    }
    if (categoryFilter !== "all" && opp.category !== categoryFilter) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !opp.title.toLowerCase().includes(q) &&
      !opp.organizer.toLowerCase().includes(q) &&
      !opp.skillIds.some((s) => s.includes(q))
    ) {
      return false;
    }
    return true;
  });

  const handleToggleWatchlist = async (opp: OpportunityRecord) => {
    const nextStatus = opp.status === "watchlist" ? "radar" : "watchlist";
    await saveOpportunity({ ...opp, status: nextStatus });
    pushToast({
      tone: "success",
      title: nextStatus === "watchlist" ? "Added to Watchlist" : "Removed from Watchlist",
      detail: opp.title,
    });
  };

  const handleAddToRoadmap = async (opp: OpportunityRecord) => {
    const legId = state.roadmapLegs[0]?.id || "leg-opp";
    await addSingleMilestone({
      id: `ms-opp-${opp.id}-${Date.now()}`,
      legId,
      title: `Participate: ${opp.title}`,
      description: `${opp.organizer} · ${opp.typicalWindow}`,
      skillIds: opp.skillIds.slice(0, 3),
      requiredProofType: opp.category === "opensource" ? "contribution" : "competition",
      acceptanceCriteria: `Submit entry or PR for ${opp.title} and log your outcome proof.`,
      estHours: Math.min(20, opp.estHours),
      dueDate: opp.deadline || new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
      status: "in_progress",
    });
    if (opp.status === "radar") {
      await saveOpportunity({ ...opp, status: "watchlist" });
    }
    pushToast({ tone: "success", title: "Added to Roadmap & Watchlist", detail: opp.title });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 05 · Opportunities</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">Where can I participate?</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Ranked deterministically by gap relevance (40%), readiness (25%), effort fit (20%), and timing (15%).
          </p>
        </div>
        <div className="flex border border-ink">
          {[
            { id: "radar" as const, label: "Radar" },
            { id: "watchlist" as const, label: `Watchlist (${state.opportunities.filter((o) => o.status !== "radar").length})` },
            { id: "add" as const, label: "+ Add Custom" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] px-3 text-xs font-semibold ${
                tab === t.id ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-paper-deep"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Persistent date disclaimer */}
      <div className="border border-ochre bg-paper-deep px-3.5 py-2 text-xs text-ink">
        <strong>Notice:</strong> Dates change every year. Confirm deadlines and eligibility on the official page before applying.
      </div>

      {tab === "add" ? (
        <AddOpportunityForm onAdded={() => setTab("watchlist")} />
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search programs, skills, organizers..."
              aria-label="Search opportunities"
              className="min-h-[40px] flex-1 border border-ink bg-paper px-3 text-sm sm:max-w-xs"
            />
            {["all", "hackathon", "opensource", "competition", "scholarship", "workshop"].map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[38px] border px-2.5 font-mono text-xs uppercase ${
                    categoryFilter === cat
                      ? "border-ink bg-vermilion text-paper"
                      : "border-ink bg-paper hover:bg-paper-deep"
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          {/* Ranked list with visible fit factors */}
          {filtered.length === 0 ? (
            <FieldPanel className="p-6" deep>
              <p className="text-sm font-semibold">No opportunities match this filter.</p>
              <p className="mt-1 text-xs text-ink-soft">
                Try switching back to Radar or clearing your search box.
              </p>
            </FieldPanel>
          ) : (
            <div className="space-y-3">
              {filtered.map(({ opp, fit }) => (
                <FieldPanel key={opp.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="border border-ink bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] uppercase">
                          {opp.source === "curated" ? "Curated Recurring" : "User-Added"} · {opp.category}
                        </span>
                        {opp.isSample && (
                          <span className="border border-ochre bg-ochre px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                            SAMPLE
                          </span>
                        )}
                        <span className="font-mono text-xs text-ink-soft">{opp.organizer}</span>
                      </div>

                      <h2 className="mt-1.5 font-display text-xl font-bold">{opp.title}</h2>
                      <p className="mt-1 text-xs text-ink-soft">
                        <strong>Typical Window:</strong> {opp.typicalWindow} ·{" "}
                        <strong>Eligibility:</strong> {opp.eligibility}
                      </p>

                      {/* Fit Factor Chips */}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {fit.factors.map((f) => (
                          <span
                            key={f.label}
                            title={f.detail}
                            className="border border-stone/60 bg-paper-deep px-2 py-0.5 font-mono text-[11px] text-ink"
                          >
                            {f.label}: {f.score}/{f.max}
                          </span>
                        ))}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {opp.skillIds.map((sid) => (
                          <span
                            key={sid}
                            className="border border-moss/40 px-1.5 py-0.5 font-mono text-[10px] text-moss"
                          >
                            {getSkillName(sid)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <div className="text-right">
                        <span className="font-display text-2xl font-bold text-vermilion">
                          {fit.score}
                        </span>
                        <span className="block font-mono text-[10px] uppercase text-ink-soft">
                          Fit / 100
                        </span>
                      </div>

                      <div className="flex flex-wrap justify-end gap-1.5">
                        <SecondaryButton
                          onClick={() => handleToggleWatchlist(opp)}
                          className="min-h-[36px] px-2.5 py-1 text-xs"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          {opp.status === "watchlist" ? "Watchlisted" : "Watchlist"}
                        </SecondaryButton>
                        <SecondaryButton
                          onClick={() => handleAddToRoadmap(opp)}
                          className="min-h-[36px] px-2.5 py-1 text-xs"
                        >
                          <Flag className="h-3.5 w-3.5 text-vermilion" /> Add to Roadmap
                        </SecondaryButton>
                        <PrimaryButton
                          onClick={() => setSelectedOpp(opp)}
                          className="min-h-[36px] px-2.5 py-1 text-xs"
                        >
                          <Radar className="h-3.5 w-3.5" /> Details / Log Outcome
                        </PrimaryButton>
                      </div>
                    </div>
                  </div>
                </FieldPanel>
              ))}
            </div>
          )}
        </>
      )}

      {/* Detail + Log Outcome Drawer */}
      {selectedOpp && (
        <OpportunityDetailDialog
          opportunity={selectedOpp}
          onClose={() => setSelectedOpp(null)}
        />
      )}
    </div>
  );
}
