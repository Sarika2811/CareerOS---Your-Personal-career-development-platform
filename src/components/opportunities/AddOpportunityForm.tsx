"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { saveOpportunity } from "@/lib/db/repositories/careerosRepo";
import type { OpportunityRecord } from "@/lib/types/domain";
import { FieldPanel, MonoLabel, PrimaryButton, useToast } from "@/components/ui/FieldAtlas";

export function AddOpportunityForm({ onAdded }: { onAdded: () => void }) {
  const { pushToast } = useToast();
  const [newTitle, setNewTitle] = useState("");
  const [newOrganizer, setNewOrganizer] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [newCategory, setNewCategory] = useState<OpportunityRecord["category"]>("hackathon");
  const [newEstHours, setNewEstHours] = useState(24);
  const [newSkillsText, setNewSkillsText] = useState("git, react");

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
    pushToast({ tone: "success", title: "Opportunity added to Watchlist" });
    onAdded();
  };

  return (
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
  );
}
