"use client";

import React, { useRef, useState } from "react";
import { CheckCircle2, ExternalLink, X } from "lucide-react";
import { addProof, saveOpportunity } from "@/lib/db/repositories/careerosRepo";
import { useDialogFocusTrap } from "@/lib/hooks/useDialogFocusTrap";
import type { OpportunityRecord } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface OpportunityDetailDialogProps {
  opportunity: OpportunityRecord;
  onClose: () => void;
}

export function OpportunityDetailDialog({
  opportunity,
  onClose,
}: OpportunityDetailDialogProps) {
  const { pushToast } = useToast();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [outcomeNote, setOutcomeNote] = useState("");
  const [outcomeLink, setOutcomeLink] = useState("");

  useDialogFocusTrap(true, onClose, dialogRef);

  const handleLogOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeNote.trim()) return;

    const proofId = `proof-opp-${Date.now()}`;
    await addProof({
      id: proofId,
      type: opportunity.category === "opensource" ? "contribution" : "competition",
      title: `${opportunity.title} Outcome`,
      description: outcomeNote.trim(),
      skillIds: opportunity.skillIds.slice(0, 3),
      evidenceLinks: outcomeLink.trim() ? [outcomeLink.trim()] : [opportunity.url],
      artifactText: outcomeNote.trim(),
      verification: outcomeLink.trim() ? "link_present" : "self",
      sourceModule: "opportunities",
      createdAt: new Date().toISOString(),
    });
    await saveOpportunity({
      ...opportunity,
      status: "completed",
      outcomeNote: outcomeNote.trim(),
      proofId,
    });
    pushToast({
      tone: "success",
      title: "Outcome logged as Proof!",
      detail: "Now visible in Ledger and Resume Studio.",
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Opportunity Details"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <div ref={dialogRef} className="w-full max-w-lg">
        <FieldPanel className="max-h-[90vh] w-full overflow-y-auto p-5 shadow-hard">
          <div className="flex items-start justify-between gap-2 border-b border-ink pb-3">
            <div>
              <MonoLabel>
                {opportunity.organizer} · {opportunity.category}
              </MonoLabel>
              <h2 className="font-display text-xl font-bold">{opportunity.title}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 space-y-2 text-xs text-ink-soft">
            <p>
              <strong>Window:</strong> {opportunity.typicalWindow}
            </p>
            <p>
              <strong>Eligibility:</strong> {opportunity.eligibility}
            </p>
            <p>
              <strong>Estimated Effort:</strong> ~{opportunity.estHours}h ({opportunity.cost})
            </p>
            <a
              href={opportunity.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono font-semibold text-vermilion underline"
            >
              Open Official Page <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {opportunity.status === "completed" ? (
            <div className="mt-4 border border-moss bg-paper-deep p-3 text-xs text-moss">
              <CheckCircle2 className="mr-1 inline h-4 w-4" />
              Outcome logged: {opportunity.outcomeNote}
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
                <SecondaryButton onClick={onClose}>Close</SecondaryButton>
                <PrimaryButton type="submit">Log Outcome Proof</PrimaryButton>
              </div>
            </form>
          )}
        </FieldPanel>
      </div>
    </div>
  );
}
