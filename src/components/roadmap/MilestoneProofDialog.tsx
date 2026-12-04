"use client";

import React, { useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { completeMilestoneWithProof } from "@/lib/db/repositories/careerosRepo";
import { useDialogFocusTrap } from "@/lib/hooks/useDialogFocusTrap";
import type { Proof, ProofType, RoadmapMilestone } from "@/lib/types/domain";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface MilestoneProofDialogProps {
  milestone: RoadmapMilestone;
  proofs: Proof[];
  onClose: () => void;
}

export function MilestoneProofDialog({
  milestone,
  proofs,
  onClose,
}: MilestoneProofDialogProps) {
  const { pushToast } = useToast();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [proofTitle, setProofTitle] = useState(milestone.title);
  const [proofNotes, setProofNotes] = useState("");
  const [proofLink, setProofLink] = useState("");
  const [attachExistingId, setAttachExistingId] = useState("");

  useDialogFocusTrap(true, onClose, dialogRef);

  const handleMarkDone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (attachExistingId) {
      const existing = proofs.find((p) => p.id === attachExistingId);
      if (!existing) return;
      await completeMilestoneWithProof(milestone.id, existing);
      pushToast({ tone: "success", title: "Milestone completed with existing proof" });
      onClose();
      return;
    }

    const words = proofNotes.trim().split(/\s+/).filter(Boolean).length;
    if (!proofTitle.trim() || (words < 20 && !proofLink.trim())) {
      pushToast({
        tone: "error",
        title: "Proof required to complete milestone",
        detail: "Attach an existing proof OR provide a title plus a 20+ word reflection / evidence link.",
      });
      return;
    }

    const pType: ProofType = proofLink.trim() ? "project" : milestone.requiredProofType || "lesson";
    await completeMilestoneWithProof(milestone.id, {
      id: `proof-ms-${Date.now()}`,
      type: pType,
      title: proofTitle.trim(),
      description: `Completed milestone: ${milestone.title}`,
      skillIds: milestone.skillIds,
      evidenceLinks: proofLink.trim() ? [proofLink.trim()] : [],
      artifactText: proofNotes.trim(),
      verification: proofLink.trim() ? "link_present" : "self",
      sourceModule: "roadmap",
      createdAt: new Date().toISOString(),
    });

    pushToast({ tone: "success", title: "Milestone marked done & proof stamped" });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Milestone Proof Drawer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <div ref={dialogRef} className="w-full max-w-lg">
        <FieldPanel className="max-h-[90vh] w-full overflow-y-auto p-5 shadow-hard">
          <div className="flex items-start justify-between gap-2 border-b border-ink pb-3">
            <div>
              <MonoLabel>Milestone Gate</MonoLabel>
              <h2 className="font-display text-xl font-bold">{milestone.title}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close drawer">
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-3 text-sm text-ink-soft">{milestone.acceptanceCriteria}</p>

          {milestone.status === "done" ? (
            <div className="mt-4 border border-moss bg-paper-deep p-3 text-sm text-moss">
              <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
              Completed with proof ID: <span className="font-mono">{milestone.proofId}</span>
            </div>
          ) : (
            <form onSubmit={handleMarkDone} className="mt-4 space-y-3">
              <div className="border border-ochre bg-paper-deep p-2.5 text-xs text-ink">
                Hard rule: You cannot mark a milestone done without attaching an existing proof or recording new evidence below.
              </div>

              {proofs.length > 0 && (
                <label className="block text-xs">
                  <span className="font-semibold">Option A: Attach an existing proof from Ledger</span>
                  <select
                    value={attachExistingId}
                    onChange={(e) => setAttachExistingId(e.target.value)}
                    className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                  >
                    <option value="">-- Or record a new proof below --</option>
                    {proofs.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.type}] {p.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {!attachExistingId && (
                <>
                  <label className="block text-xs">
                    <span className="font-semibold">Option B: Record new proof title *</span>
                    <input
                      type="text"
                      value={proofTitle}
                      onChange={(e) => setProofTitle(e.target.value)}
                      className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold">
                      Evidence link (GitHub / live URL, optional if 20+ word note)
                    </span>
                    <input
                      type="url"
                      value={proofLink}
                      onChange={(e) => setProofLink(e.target.value)}
                      placeholder="https://github.com/..."
                      className="mt-1 min-h-[40px] w-full border border-ink bg-paper px-2.5"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold">What did you build or learn? (20+ words for L1)</span>
                    <textarea
                      rows={4}
                      value={proofNotes}
                      onChange={(e) => setProofNotes(e.target.value)}
                      className="mt-1 w-full border border-ink bg-paper p-2.5"
                    />
                  </label>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
                <PrimaryButton type="submit">Attach Proof &amp; Mark Done</PrimaryButton>
              </div>
            </form>
          )}
        </FieldPanel>
      </div>
    </div>
  );
}
