"use client";

import React, { useState } from "react";
import { Download, ShieldCheck, Trash2, Upload } from "lucide-react";
import {
  deleteAllData,
  exportAllData,
  importAllData,
} from "@/lib/db/repositories/careerosRepo";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import {
  ErrorBanner,
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

export default function SettingsPrivacyPage() {
  const state = useCareerOSState();
  const { pushToast } = useToast();
  const [importError, setImportError] = useState("");
  const [confirmWipe, setConfirmWipe] = useState(false);

  if (!state.hydrated) return <PageSkeleton title="Loading Privacy Center" />;

  const handleExport = async (includeSample: boolean) => {
    const bundle = await exportAllData(undefined, includeSample);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `careeros-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ tone: "success", title: "Exported CareerOS JSON backup" });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError("");
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await importAllData(json);
      if (!res.ok) {
        setImportError(res.error);
        return;
      }
      pushToast({ tone: "success", title: "Backup imported cleanly" });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Malformed JSON file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleDeleteAll = async () => {
    await deleteAllData();
    setConfirmWipe(false);
    pushToast({ tone: "info", title: "All local CareerOS data deleted" });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-ink pb-4">
        <MonoLabel>Privacy Center · Local-First Storage</MonoLabel>
        <h1 className="mt-1 font-display text-3xl font-bold">Your Data &amp; AI Disclosure</h1>
        <p className="mt-1 text-sm text-ink-soft">
          All student data stays in browser IndexedDB on your device. Because CareerOS has no cloud login or automatic cross-device sync, use Export/Import JSON below to back up or move devices.
        </p>
      </div>

      {/* Export / Import */}
      <FieldPanel className="space-y-4 p-5" deep>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-moss" />
          <h2 className="font-display text-xl font-bold">Export &amp; Import Ledger (Zod-Validated)</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <PrimaryButton onClick={() => handleExport(false)} className="text-xs">
            <Download className="h-4 w-4" /> Export Real Data JSON
          </PrimaryButton>
          <SecondaryButton onClick={() => handleExport(true)} className="text-xs">
            <Download className="h-4 w-4" /> Export All (Including Sample)
          </SecondaryButton>
        </div>

        <div className="border-t border-stone/40 pt-3">
          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-ink bg-paper px-3 py-2 text-xs font-semibold hover:bg-paper-deep">
            <Upload className="h-4 w-4 text-vermilion" />
            <span>Import CareerOS JSON Backup</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="sr-only"
            />
          </label>
          <p className="mt-1 text-xs text-ink-soft">
            Malformed files are rejected with an error before touching your existing database.
          </p>
        </div>

        {importError && <ErrorBanner title="Import Rejected" message={importError} />}
      </FieldPanel>

      {/* AI Transparency Table */}
      <FieldPanel className="p-5">
        <MonoLabel>Exact AI Data Disclosure</MonoLabel>
        <h2 className="mt-1 font-display text-xl font-bold">What is sent to Gemini per feature</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Our stateless Next.js API routes do not store or log request bodies. Only the compact Context Pack (&lt; 6 KB) plus the specific task input are sent when you trigger an AI action:
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-ink-soft">
          <li><strong>Taste Tests / Checkpoints:</strong> Your submitted text answer + role/skill rubric.</li>
          <li><strong>Repo Review:</strong> Public GitHub repo metadata, languages, root filenames, and README snippet (&le; 20 KB).</li>
          <li><strong>Resume Studio / LinkedIn Kit:</strong> Selected proof titles, descriptions, and target role name.</li>
          <li><strong>JD X-ray / Debrief:</strong> Pasted job description text (&le; 12,000 chars) or 3-question debrief.</li>
          <li><strong>AI Career Navigator:</strong> Your chat message (&le; 2,000 chars) + compact Context Pack.</li>
        </ul>
      </FieldPanel>

      {/* Delete All Data */}
      <FieldPanel className="border-vermilion p-5">
        <MonoLabel className="text-vermilion">Danger Zone</MonoLabel>
        <h2 className="mt-1 font-display text-xl font-bold">Delete all local data</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Wipes every table in IndexedDB (profile, goals, proofs, milestones, projects, opportunities, applications, and event log).
        </p>
        {!confirmWipe ? (
          <SecondaryButton
            onClick={() => setConfirmWipe(true)}
            className="mt-3 border-vermilion text-vermilion"
          >
            <Trash2 className="h-4 w-4" /> Delete all my data
          </SecondaryButton>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <PrimaryButton onClick={handleDeleteAll}>Confirm Permanent Delete</PrimaryButton>
            <SecondaryButton onClick={() => setConfirmWipe(false)}>Cancel</SecondaryButton>
          </div>
        )}
      </FieldPanel>
    </div>
  );
}
