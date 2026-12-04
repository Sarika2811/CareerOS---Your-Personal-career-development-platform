"use client";

import React from "react";
import { Download, Sparkles } from "lucide-react";
import type { LinkedinKitDraft } from "@/lib/engines/identityExport";
import type { Proof } from "@/lib/types/domain";
import { FieldPanel, MonoLabel, PrimaryButton, SecondaryButton } from "@/components/ui/FieldAtlas";

export function LinkedinKitTab({
  linkedinDraft,
  generating,
  onGenerate,
  onCancel,
}: {
  linkedinDraft: LinkedinKitDraft | null;
  generating: boolean;
  onGenerate: () => void;
  onCancel: () => void;
}) {
  return (
    <FieldPanel className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-3">
        <div>
          <MonoLabel>LinkedIn Kit (Manual Copy · No LinkedIn Integration)</MonoLabel>
          <h2 className="font-display text-xl font-bold">Profile Text from Verified Proofs</h2>
        </div>
        <div className="flex gap-2">
          <PrimaryButton onClick={onGenerate} disabled={generating}>
            <Sparkles className="h-4 w-4" />
            {generating ? "Drafting..." : "Draft LinkedIn Kit"}
          </PrimaryButton>
          {generating && (
            <SecondaryButton onClick={onCancel} className="text-xs">
              Cancel
            </SecondaryButton>
          )}
        </div>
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
  );
}

export function PortfolioExportTab({
  eligibleProofs,
  onExportHtml,
}: {
  eligibleProofs: Proof[];
  onExportHtml: () => void;
}) {
  return (
    <FieldPanel className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-3">
        <div>
          <MonoLabel>Proof Page Portfolio (P1)</MonoLabel>
          <h2 className="font-display text-xl font-bold">Standalone Proof Portfolio</h2>
        </div>
        <PrimaryButton onClick={onExportHtml}>
          <Download className="h-4 w-4" /> Export Standalone HTML
        </PrimaryButton>
      </div>
      <p className="text-xs text-ink-soft">
        Exports a self-contained, escaped single-file HTML portfolio containing your verified skills and selected project proofs.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {eligibleProofs.map((p) => (
          <div key={p.id} className="border border-ink bg-paper-deep p-3.5 text-sm">
            <MonoLabel>
              {p.type} · {p.createdAt.slice(0, 10)}
            </MonoLabel>
            <p className="mt-1 font-bold">{p.title}</p>
            <p className="mt-1 text-xs text-ink-soft">{p.description}</p>
          </div>
        ))}
      </div>
    </FieldPanel>
  );
}
