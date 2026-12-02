"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, FileText, GitBranch, Sparkles } from "lucide-react";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { addProof, saveProject } from "@/lib/db/repositories/careerosRepo";
import { callAiTask } from "@/lib/ai/client";
import { buildContextPack } from "@/lib/context/buildContextPack";
import { getSkillName } from "@/lib/data/catalog";
import { GitHubRepoUrlRegex } from "@/lib/types/schemas";
import type { Proof } from "@/lib/types/domain";
import {
  ErrorBanner,
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

interface RepoInspectResult {
  repo: { fullName: string; description: string; stars: number; htmlUrl: string };
  languages: string[];
  rootFiles: string[];
  readmeSnippet: string;
  recentCommitDates: string[];
}

interface RepoReviewAiResult {
  overallScore: number;
  summary: string;
  supportedSkillIds: string[];
  criteria: Array<{
    criterion: string;
    score: number;
    maxScore: number;
    evidenceQuote: string;
    improvement: string;
  }>;
}

export default function ProjectWorkspacePage() {
  const params = useParams<{ projectId: string }>();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { pushToast } = useToast();

  const project = state.projects.find((p) => p.id === params.projectId);

  const [repoUrlInput, setRepoUrlInput] = useState("");
  const [liveUrlInput, setLiveUrlInput] = useState("");
  const [journalNote, setJournalNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [repoMeta, setRepoMeta] = useState<RepoInspectResult | null>(null);
  const [reviewResult, setReviewResult] = useState<RepoReviewAiResult | null>(null);

  if (!state.hydrated) return <PageSkeleton title="Loading Project Workspace" />;

  if (!project) {
    return (
      <FieldPanel className="p-6">
        <p className="font-semibold">Project workspace not found.</p>
        <Link href="/build" className="mt-3 inline-block">
          <SecondaryButton>Back to Build &amp; Showcase</SecondaryButton>
        </Link>
      </FieldPanel>
    );
  }

  const effectiveRepoUrl = repoUrlInput || project.repoUrl;
  const effectiveLiveUrl = liveUrlInput || project.liveUrl;

  const toggleStep = async (stepId: string) => {
    const nextChecklist = project.checklist.map((c) =>
      c.id === stepId ? { ...c, done: !c.done } : c
    );
    await saveProject({ ...project, checklist: nextChecklist });
  };

  const handleAddJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalNote.trim()) return;
    await saveProject({
      ...project,
      journal: [
        ...project.journal,
        {
          id: `j-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          note: journalNote.trim(),
        },
      ],
    });
    setJournalNote("");
    pushToast({ tone: "success", title: "Journal entry saved" });
  };

  const handleSaveLinks = async () => {
    await saveProject({
      ...project,
      repoUrl: effectiveRepoUrl.trim(),
      liveUrl: effectiveLiveUrl.trim(),
    });
    pushToast({ tone: "success", title: "Project links saved" });
  };

  const handleRepoReview = async () => {
    setReviewError("");
    const targetUrl = effectiveRepoUrl.trim();
    if (!GitHubRepoUrlRegex.test(targetUrl)) {
      setReviewError("Enter a valid public GitHub URL: https://github.com/owner/repo");
      return;
    }

    setReviewing(true);
    try {
      const ghRes = await fetch(`/api/github/repo?url=${encodeURIComponent(targetUrl)}`);
      const ghJson = await ghRes.json();
      if (!ghRes.ok || !ghJson.ok) {
        setReviewError(ghJson.message || "Could not inspect GitHub repository.");
        setReviewing(false);
        return;
      }
      setRepoMeta(ghJson);

      let finalReview: RepoReviewAiResult;
      let verification: Proof["verification"] = "link_present";

      if (health?.aiConfigured) {
        const ctx = buildContextPack({
          currentScreen: `/build/${project.id}`,
          profile: state.profile,
          goals: state.goals,
          skillStates: state.skillStates,
          proofs: state.proofs,
          milestones: state.milestones,
          projects: state.projects,
          opportunities: state.opportunities,
          applications: state.applications,
          events: state.events,
        });
        const aiRes = await callAiTask<RepoReviewAiResult>(
          "repo_review",
          {
            repoMeta: ghJson.repo,
            languages: ghJson.languages,
            rootFiles: ghJson.rootFiles,
            readmeSnippet: ghJson.readmeSnippet.slice(0, 10_000),
            recentCommitDates: ghJson.recentCommitDates,
            allowedSkillIds: project.skillIds,
          },
          ctx
        );
        if (aiRes.ok) {
          finalReview = aiRes.data;
          verification = "ai_checked";
        } else {
          finalReview = buildMetadataFallbackReview(ghJson, project.skillIds);
        }
      } else {
        finalReview = buildMetadataFallbackReview(ghJson, project.skillIds);
      }

      setReviewResult(finalReview);

      const supported = finalReview.supportedSkillIds.filter((s) => project.skillIds.includes(s));
      const taggedSkills = supported.length > 0 ? supported : project.skillIds.slice(0, 2);

      const proofId = `proof-proj-${Date.now()}`;
      await addProof({
        id: proofId,
        type: "project",
        title: project.title,
        description: finalReview.summary,
        skillIds: taggedSkills,
        evidenceLinks: [targetUrl, ...(effectiveLiveUrl ? [effectiveLiveUrl] : [])],
        artifactText: `Repo: ${ghJson.repo.fullName} | Languages: ${ghJson.languages.join(", ")} | Commits: ${ghJson.recentCommitDates.length}`,
        verification,
        score: finalReview.overallScore,
        aiReview: {
          summary: finalReview.summary,
          score: finalReview.overallScore,
          criteria: finalReview.criteria,
          checkedAt: new Date().toISOString(),
        },
        sourceModule: "build",
        createdAt: new Date().toISOString(),
      });

      await saveProject({
        ...project,
        repoUrl: targetUrl,
        liveUrl: effectiveLiveUrl.trim(),
        status: "reviewed",
        reviewIds: [...project.reviewIds, proofId],
      });

      pushToast({
        tone: "success",
        title: "Repo reviewed & L3 Applied proof created!",
        detail: `Tagged ${taggedSkills.map(getSkillName).join(", ")}.`,
      });
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Repo review failed.");
    } finally {
      setReviewing(false);
    }
  };

  const handleGenerateCaseStudy = async () => {
    const md = [
      `# ${project.title}`,
      ``,
      `**Scope:** ${project.scope} | **Skills:** ${project.skillIds.map(getSkillName).join(", ")}`,
      project.repoUrl ? `**Repository:** ${project.repoUrl}` : "",
      project.liveUrl ? `**Live Demo:** ${project.liveUrl}` : "",
      ``,
      `## Problem`,
      project.summary,
      ``,
      `## Approach & Build Log`,
      ...project.journal.map((j) => `- **${j.date}:** ${j.note}`),
      ``,
      `## Outcome & Review`,
      reviewResult?.summary ??
        `Completed ${project.checklist.filter((c) => c.done).length} of ${project.checklist.length} checklist steps.`,
      ``,
      `## Key Learnings`,
      `- Practiced verifiable evidence-first delivery and repository documentation.`,
    ]
      .filter(Boolean)
      .join("\n");

    await saveProject({ ...project, caseStudyMarkdown: md });
    pushToast({ tone: "success", title: "Case Study generated in workspace" });
  };

  const downloadCaseStudy = () => {
    if (!project.caseStudyMarkdown) return;
    const blob = new Blob([project.caseStudyMarkdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-case-study.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Link
        href="/build"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-soft hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Build &amp; Showcase
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink pb-4">
        <div>
          <MonoLabel>Project Workspace · {project.scope} · {project.status}</MonoLabel>
          <h1 className="mt-1 font-display text-3xl font-bold">{project.title}</h1>
          <p className="mt-1 text-sm text-ink-soft">{project.summary}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {project.skillIds.map((sid) => (
            <span key={sid} className="border border-moss bg-paper-deep px-2 py-0.5 font-mono text-xs text-moss">
              {getSkillName(sid)}
            </span>
          ))}
        </div>
      </div>

      {/* Links + Repo Review */}
      <FieldPanel className="space-y-4 p-5" deep>
        <MonoLabel>Repository &amp; Live Inspection (Creates L3 Applied Proof)</MonoLabel>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs">
            <span className="font-semibold">Public GitHub Repo URL</span>
            <input
              type="url"
              value={effectiveRepoUrl}
              onChange={(e) => setRepoUrlInput(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold">Live Deployment URL (optional)</span>
            <input
              type="url"
              value={effectiveLiveUrl}
              onChange={(e) => setLiveUrlInput(e.target.value)}
              placeholder="https://your-app.vercel.app"
              className="mt-1 min-h-[42px] w-full border border-ink bg-paper px-3 text-sm"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <SecondaryButton onClick={handleSaveLinks} className="min-h-[38px] text-xs">
            Save URLs
          </SecondaryButton>
          <PrimaryButton onClick={handleRepoReview} disabled={reviewing} className="min-h-[38px] text-xs">
            <GitBranch className="h-4 w-4" />
            {reviewing ? "Inspecting GitHub Repo..." : "Run Repo Review"}
          </PrimaryButton>
        </div>

        {reviewError && <ErrorBanner title="Repo Review Error" message={reviewError} />}

        {repoMeta && reviewResult && (
          <div className="border border-moss bg-paper p-4 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone/40 pb-2">
              <span className="font-semibold text-ink">
                <CheckCircle2 className="mr-1 inline h-4 w-4 text-moss" />
                {repoMeta.repo.fullName} · {repoMeta.languages.join(", ") || "No languages detected"} ·{" "}
                {repoMeta.recentCommitDates.length} recent commit(s)
              </span>
              <span className="font-mono font-bold text-moss">
                Score: {reviewResult.overallScore}/100 (AI-checked / Rubric)
              </span>
            </div>
            <p className="text-sm text-ink">{reviewResult.summary}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {reviewResult.criteria.map((c) => (
                <div key={c.criterion} className="border border-stone/50 bg-paper-deep p-2.5">
                  <div className="flex justify-between font-semibold">
                    <span>{c.criterion}</span>
                    <span className="font-mono">{c.score}/{c.maxScore}</span>
                  </div>
                  <p className="mt-1 text-ink-soft">{c.evidenceQuote}</p>
                  <p className="mt-1 text-ink">Fix: {c.improvement}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </FieldPanel>

      {/* Checklist + Journal */}
      <div className="grid gap-5 md:grid-cols-2">
        <FieldPanel className="p-5">
          <MonoLabel>Build Checklist</MonoLabel>
          <ul className="mt-3 space-y-2">
            {project.checklist.map((item) => (
              <li key={item.id}>
                <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 border border-stone/50 bg-paper-deep/50 p-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => toggleStep(item.id)}
                    className="mt-1 h-4 w-4 accent-moss"
                  />
                  <span className={item.done ? "line-through text-ink-soft" : "text-ink"}>
                    {item.label}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </FieldPanel>

        <FieldPanel className="p-5">
          <MonoLabel>Dated Progress Journal</MonoLabel>
          <form onSubmit={handleAddJournal} className="mt-3 flex gap-2">
            <input
              type="text"
              value={journalNote}
              onChange={(e) => setJournalNote(e.target.value)}
              placeholder="What did you build or debug today?"
              className="min-h-[40px] flex-1 border border-ink bg-paper px-3 text-sm"
            />
            <SecondaryButton type="submit" className="min-h-[40px] px-3 text-xs">
              Log
            </SecondaryButton>
          </form>
          <ul className="mt-3 space-y-2 text-xs">
            {[...project.journal].reverse().map((j) => (
              <li key={j.id} className="border-b border-stone/40 pb-2">
                <span className="font-mono text-ink-soft">{j.date}: </span>
                <span className="text-ink">{j.note}</span>
              </li>
            ))}
          </ul>
        </FieldPanel>
      </div>

      {/* Case Study Builder (P1) */}
      <FieldPanel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <MonoLabel>Case Study Builder</MonoLabel>
            <h2 className="font-display text-xl font-bold">Problem / Approach / Outcome / Learnings</h2>
          </div>
          <div className="flex gap-2">
            <SecondaryButton onClick={handleGenerateCaseStudy} className="min-h-[38px] text-xs">
              <Sparkles className="h-3.5 w-3.5 text-vermilion" /> Generate Case Study
            </SecondaryButton>
            {project.caseStudyMarkdown && (
              <SecondaryButton onClick={downloadCaseStudy} className="min-h-[38px] text-xs">
                <FileText className="h-3.5 w-3.5" /> Export .md
              </SecondaryButton>
            )}
          </div>
        </div>
        {project.caseStudyMarkdown && (
          <pre className="mt-3 overflow-x-auto border border-ink bg-paper-deep p-3 font-mono text-xs leading-relaxed">
            {project.caseStudyMarkdown}
          </pre>
        )}
      </FieldPanel>
    </div>
  );
}

function buildMetadataFallbackReview(
  gh: RepoInspectResult,
  projectSkills: string[]
): RepoReviewAiResult {
  const hasReadme = gh.readmeSnippet.trim().length > 100;
  const hasTests = gh.rootFiles.some((f) => /test|spec|vitest|pytest|jest/i.test(f));
  const commits = gh.recentCommitDates.length;
  const score = (hasReadme ? 30 : 12) + (hasTests ? 25 : 10) + (commits >= 3 ? 25 : 12) + 15;

  return {
    overallScore: Math.min(95, score),
    summary: `Inspected ${gh.repo.fullName} via GitHub REST API (${gh.languages.join(", ") || "mixed files"}, ${commits} recent commits). ${
      hasReadme ? "README present." : "README is missing or very short."
    }`,
    supportedSkillIds: projectSkills.slice(0, 3),
    criteria: [
      {
        criterion: "README clarity",
        score: hasReadme ? 8 : 3,
        maxScore: 10,
        evidenceQuote: hasReadme ? gh.readmeSnippet.slice(0, 80) : "No README found",
        improvement: hasReadme ? "Add screenshots and local curl/test commands." : "Add a README explaining setup and purpose.",
      },
      {
        criterion: "Tests & structure",
        score: hasTests ? 8 : 4,
        maxScore: 10,
        evidenceQuote: gh.rootFiles.slice(0, 8).join(", "),
        improvement: hasTests ? "Keep tests passing in CI." : "Add at least 3 unit or smoke tests.",
      },
      {
        criterion: "Commit history",
        score: commits >= 5 ? 8 : 5,
        maxScore: 10,
        evidenceQuote: `${commits} commit(s) fetched`,
        improvement: "Commit small incremental milestones with descriptive messages.",
      },
    ],
  };
}
