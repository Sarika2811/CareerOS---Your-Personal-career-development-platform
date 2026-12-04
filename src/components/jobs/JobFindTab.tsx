"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { saveApplication } from "@/lib/db/repositories/careerosRepo";
import type { RoleBlueprint } from "@/lib/types/domain";
import type { NormalizedJob } from "@/app/api/jobs/search/route";
import {
  ErrorBanner,
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface JobFindTabProps {
  blueprint: RoleBlueprint;
  location?: string;
}

export function JobFindTab({ blueprint, location }: JobFindTabProps) {
  const { pushToast } = useToast();
  const [jobQuery, setJobQuery] = useState("");
  const [searchingJobs, setSearchingJobs] = useState(false);
  const [jobsFeed, setJobsFeed] = useState<NormalizedJob[]>([]);
  const [jobsNotice, setJobsNotice] = useState("");
  const [jobsError, setJobsError] = useState("");

  const effectiveSearchTerm = jobQuery.trim() || blueprint.searchKeywords[0] || "developer";

  const deepLinks = useMemo(() => {
    const q = encodeURIComponent(`${effectiveSearchTerm} intern`);
    const loc = encodeURIComponent(location || "India");
    return [
      { name: "Internshala", url: `https://internshala.com/internships/keywords-${q}/` },
      { name: "LinkedIn Jobs", url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}` },
      { name: "Naukri", url: `https://www.naukri.com/${q}-jobs` },
      { name: "Wellfound", url: `https://wellfound.com/jobs?query=${q}` },
    ];
  }, [effectiveSearchTerm, location]);

  const handleSearchJobs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchingJobs(true);
    setJobsError("");
    try {
      const res = await fetch(
        `/api/jobs/search?search=${encodeURIComponent(effectiveSearchTerm)}&limit=10`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setJobsError(json.message || "Could not load live remote feed.");
      } else {
        setJobsFeed(json.items || []);
        setJobsNotice(json.notice || "");
      }
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSearchingJobs(false);
    }
  };

  return (
    <div className="space-y-5">
      <FieldPanel className="p-5" deep>
        <MonoLabel>Deep Links for Indian Internships &amp; Campus Roles</MonoLabel>
        <div className="mt-2 flex flex-wrap gap-2">
          {deepLinks.map((dl) => (
            <a
              key={dl.name}
              href={dl.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-ink bg-paper px-3 py-1.5 text-xs font-semibold hover:bg-paper-deep"
            >
              Search on {dl.name} <ExternalLink className="h-3.5 w-3.5 text-vermilion" />
            </a>
          ))}
        </div>
      </FieldPanel>

      <FieldPanel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <MonoLabel>Live Remote Feed (Remotive Public API · Cached 15 min)</MonoLabel>
            <p className="text-xs text-ink-soft">
              Note: this live feed is remote-focused. Use the deep links above for on-site Indian internships.
            </p>
          </div>
          <form onSubmit={handleSearchJobs} className="flex gap-2">
            <input
              type="text"
              aria-label="Job search keyword"
              value={jobQuery}
              onChange={(e) => setJobQuery(e.target.value)}
              placeholder={effectiveSearchTerm}
              className="min-h-[40px] border border-ink bg-paper px-3 text-sm"
            />
            <PrimaryButton type="submit" disabled={searchingJobs} className="min-h-[40px] text-xs">
              <Search className="h-3.5 w-3.5" />
              {searchingJobs ? "Fetching..." : "Fetch Remote Roles"}
            </PrimaryButton>
          </form>
        </div>

        {jobsError && (
          <div className="mt-3">
            <ErrorBanner title="Job Feed Unavailable" message={jobsError} />
          </div>
        )}
        {jobsNotice && <p className="mt-2 font-mono text-[11px] text-lake">{jobsNotice}</p>}

        {jobsFeed.length > 0 && (
          <div className="mt-4 divide-y divide-stone/40">
            {jobsFeed.map((j) => (
              <div key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink">{j.title}</p>
                  <p className="text-xs text-ink-soft">
                    {j.company} · {j.location} · {j.category}
                  </p>
                  <a
                    href={j.attributionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] text-vermilion underline"
                  >
                    {j.attributionText}
                  </a>
                </div>
                <SecondaryButton
                  onClick={async () => {
                    await saveApplication({
                      id: `app-${Date.now()}`,
                      company: j.company,
                      roleTitle: j.title,
                      url: j.sourceUrl,
                      stage: "Saved",
                      updatedAt: new Date().toISOString(),
                      jdText: `${j.title} at ${j.company} (${j.location})`,
                      stageHistory: [{ stage: "Saved", ts: new Date().toISOString() }],
                    });
                    pushToast({ tone: "success", title: "Saved to Tracker" });
                  }}
                  className="min-h-[36px] text-xs"
                >
                  Save to Tracker
                </SecondaryButton>
              </div>
            ))}
          </div>
        )}
      </FieldPanel>
    </div>
  );
}
