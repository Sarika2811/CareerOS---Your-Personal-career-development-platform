"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getBlueprint } from "@/lib/data/catalog";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import { ApplicationTrackerTab } from "@/components/jobs/ApplicationTrackerTab";
import { JdXrayTab } from "@/components/jobs/JdXrayTab";
import { JobFindTab } from "@/components/jobs/JobFindTab";
import { MockInterviewTab } from "@/components/jobs/MockInterviewTab";
import { MonoLabel, PageSkeleton } from "@/components/ui/FieldAtlas";

type JobsTabId = "xray" | "find" | "tracker" | "interview";

function JobsWorkspace() {
  const searchParams = useSearchParams();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { run: runAi, cancel: cancelAi } = useCancellableAi("/jobs");

  const [tab, setTab] = useState<JobsTabId>("xray");

  useEffect(() => {
    const param = searchParams.get("tab");
    if (param === "xray" || param === "find" || param === "tracker" || param === "interview") {
      setTab(param);
    }
  }, [searchParams]);

  if (!state.hydrated) return <PageSkeleton title="Loading Internships & Jobs" />;

  const blueprint = state.activeBlueprint ?? getBlueprint("backend-developer")!;
  const aiConfigured = Boolean(health?.aiConfigured);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Module 07 · Internships &amp; Jobs</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">How do I get selected?</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Measure any job description against your Proof Ledger, track real applications, turn rejections into milestones, and defend your projects out loud.
          </p>
        </div>

        <div className="flex flex-wrap border border-ink">
          {[
            { id: "xray" as const, label: "JD X-ray" },
            { id: "find" as const, label: "Find" },
            { id: "tracker" as const, label: `Tracker (${state.applications.length})` },
            { id: "interview" as const, label: "Defend Your Proof" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`min-h-[40px] px-3 text-xs font-semibold ${
                tab === t.id ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-paper-deep"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "xray" && (
        <JdXrayTab
          blueprint={blueprint}
          skillStates={state.skillStates}
          roadmapLegs={state.roadmapLegs}
          aiConfigured={aiConfigured}
          runAi={(task, input) => runAi(task, input)}
          cancelAi={cancelAi}
          onSavedToTracker={() => setTab("tracker")}
        />
      )}

      {tab === "find" && (
        <JobFindTab blueprint={blueprint} location={state.profile?.constraints.location} />
      )}

      {tab === "tracker" && (
        <ApplicationTrackerTab
          applications={state.applications}
          roadmapLegs={state.roadmapLegs}
          blueprint={blueprint}
          aiConfigured={aiConfigured}
          runAi={(task, input) => runAi(task, input)}
        />
      )}

      {tab === "interview" && (
        <MockInterviewTab
          blueprint={blueprint}
          proofs={state.proofs}
          aiConfigured={aiConfigured}
          runAi={(task, input) => runAi(task, input)}
        />
      )}
    </div>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={<PageSkeleton title="Loading Internships & Jobs" />}>
      <JobsWorkspace />
    </Suspense>
  );
}
