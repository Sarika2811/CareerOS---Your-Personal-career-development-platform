"use client";

import React, { useMemo, useState } from "react";
import { Bookmark, CheckCircle2, ExternalLink, Flag, Plus, Radar, X } from "lucide-react";
import { CURATED_OPPORTUNITIES, getSkillName } from "@/lib/data/catalog";
import { computeOpportunityFit } from "@/lib/engines/opportunities";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import {
  addProof,
  addSingleMilestone,
  saveOpportunity,
} from "@/lib/db/repositories/careerosRepo";
import type { OpportunityRecord } from "@/lib/types/domain";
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

  // Outcome logger
  const [outcomeNote, setOutcomeNote] = useState("");
  const [outcomeLink, setOutcomeLink] = useState("");

  // Add user opportunity form
  const [newTitle, setNewTitle] = useState("");
  const [newOrganizer, setNewOrganizer] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [newCategory, setNewCategory] = useState<OpportunityRecord["category"]>("hackathon");
  const [newEstHours, setNewEstHours] = useState(24);
  const [newSkillsText, setNewSkillsText] = useState("git, react");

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

  const handleLogOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOpp || !outcomeNote.trim()) return;

    const proofId = `proof-opp-${Date.now()}`;
    await addProof({
      id: proofId,
      type: selectedOpp.category === "opensource" ? "contribution" : "competition",
      title: `${selectedOpp.title} Outcome`,
      description: outcomeNote.trim(),
      skillIds: selectedOpp.skillIds.slice(0, 3),
      evidenceLinks: outcomeLink.trim() ? [outcomeLink.trim()] : [selectedOpp.url],
      artifactText: outcomeNote.trim(),
      verification: outcomeLink.trim() ? "link_present" : "self",
      sourceModule: "opportunities",
      createdAt: new Date().toISOString(),
    });
    await saveOpportunity({
      ...selectedOpp,
      status: "completed",
      outcomeNote: outcomeNote.trim(),
      proofId,
    });
    setOutcomeNote("");
    setOutcomeLink("");
    setSelectedOpp(null);
    pushToast({
      tone: "success",
      title: "Outcome logged as Proof!",
      detail: "Now visible in Ledger and Resume Studio.",
    });
  };

  const handleCreateUserOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    const skillIds = newSkillsText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const record: OpportunityRecord = {
      id: `opp-user-${Date.now()}`,
      source: "user",
      title: newTitle.trim(),
      organizer: newOrganizer.trim() || "Self-added",
      category: newCategory,
      url: newUrl.trim(),
      typicalWindow: newDeadline ? `Deadline ${newDeadline}` : "User-tracked",
      deadline: newDeadline || undefined,
      eligibility: "Verify on official page",
      skillIds: skillIds.length > 0 ? skillIds : ["git"],
      estHours: newEstHours,
      cost: "free",
      status: "watchlist",
    };
    await saveOpportunity(record);
    setNewTitle("");
    setNewOrganizer("");
    setNewUrl("");
    setNewDeadline("");
    setTab("watchlist");
    pushToast({ tone: "success", title: "Opportunity added to Watchlist" });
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
        <FieldPanel className="max-w-2xl p-5">
          <MonoLabel>Add Custom Opportunity</MonoLabel>
          <form onSubmit={handleCreateUserOpportunity} className="mt-3 space-y-3 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold">Title *</span>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Campus DevFest Hackathon"
                  className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold">Organizer</span>
                <input
                  type="text"
                  value={newOrganizer}
                  onChange={(e) => setNewOrganizer(e.target.value)}
                  placeholder="GDG / IEEE / Company"
                  className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold">Official URL *</span>
                <input
                  type="url"
                  required
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold">Deadline (optional)</span>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold">Category</span>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as OpportunityRecord["category"])}
                  className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
                >
                  <option value="hackathon">Hackathon</option>
                  <option value="competition">Competition</option>
                  <option value="opensource">Open Source</option>
                  <option value="scholarship">Scholarship</option>
                  <option value="workshop">Workshop</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold">Estimated Hours</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={newEstHours}
                  onChange={(e) => setNewEstHours(Number(e.target.value))}
                  className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-semibold">Related skill IDs (comma-separated)</span>
              <input
                type="text"
                value={newSkillsText}
                onChange={(e) => setNewSkillsText(e.target.value)}
                className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3"
              />
            </label>
            <PrimaryButton type="submit">
              <Plus className="h-4 w-4" /> Save to Watchlist
            </PrimaryButton>
          </form>
        </FieldPanel>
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Opportunity Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
        >
          <FieldPanel className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 shadow-hard">
            <div className="flex items-start justify-between gap-2 border-b border-ink pb-3">
              <div>
                <MonoLabel>{selectedOpp.organizer} · {selectedOpp.category}</MonoLabel>
                <h2 className="font-display text-xl font-bold">{selectedOpp.title}</h2>
              </div>
              <button type="button" onClick={() => setSelectedOpp(null)} aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 space-y-2 text-xs text-ink-soft">
              <p><strong>Window:</strong> {selectedOpp.typicalWindow}</p>
              <p><strong>Eligibility:</strong> {selectedOpp.eligibility}</p>
              <p><strong>Estimated Effort:</strong> ~{selectedOpp.estHours}h ({selectedOpp.cost})</p>
              <a
                href={selectedOpp.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono font-semibold text-vermilion underline"
              >
                Open Official Page <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {selectedOpp.status === "completed" ? (
              <div className="mt-4 border border-moss bg-paper-deep p-3 text-xs text-moss">
                <CheckCircle2 className="mr-1 inline h-4 w-4" />
                Outcome logged: {selectedOpp.outcomeNote}
              </div>
            ) : (
              <form onSubmit={handleLogOutcome} className="mt-4 space-y-3 border-t border-stone/40 pt-3">
                <MonoLabel>After Participation · Log Outcome as Proof</MonoLabel>
                <label className="block text-xs">
                  <span className="font-semibold">What did you build, submit, or contribute? *</span>
                  <textarea
                    required
                    rows={3}
                    value={outcomeNote}
                    onChange={(e) => setOutcomeNote(e.target.value)}
                    placeholder="e.g., Built a campus transit tracker prototype in 36h; merged 2 docs PRs..."
                    className="mt-1 w-full border border-ink bg-paper p-2.5"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold">Submission / PR / Certificate Link (optional)</span>
                  <input
                    type="url"
                    value={outcomeLink}
                    onChange={(e) => setOutcomeLink(e.target.value)}
                    placeholder="https://github.com/..."
                    className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <SecondaryButton onClick={() => setSelectedOpp(null)}>Close</SecondaryButton>
                  <PrimaryButton type="submit">Log Outcome Proof</PrimaryButton>
                </div>
              </form>
            )}
          </FieldPanel>
        </div>
      )}
    </div>
  );
}
