"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Flag,
  MessageSquareText,
  ScanSearch,
  Search,
  Sparkles,
} from "lucide-react";
import { SKILLS, getBlueprint, getSkillName } from "@/lib/data/catalog";
import { computeJdFit, extractJdDeterministic } from "@/lib/engines/jdFit";
import { useCareerOSState, useHealthStatus } from "@/lib/hooks/useAppState";
import { useCancellableAi } from "@/lib/hooks/useContextPack";
import {
  addProof,
  addSingleMilestone,
  saveApplication,
  saveInterviewSession,
} from "@/lib/db/repositories/careerosRepo";
import type {
  ApplicationRecord,
  ApplicationStage,
  InterviewQuestionItem,
  InterviewSession,
  JdXrayResult,
} from "@/lib/types/domain";
import type { NormalizedJob } from "@/app/api/jobs/search/route";
import {
  ErrorBanner,
  FieldPanel,
  MonoLabel,
  PageSkeleton,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

const STAGES: ApplicationStage[] = [
  "Saved",
  "Applied",
  "Online Assessment",
  "Interview",
  "Offer",
  "Closed",
];

export default function JobsPage() {
  const state = useCareerOSState();
  const health = useHealthStatus();
  const { run: runAi, cancel: cancelAi } = useCancellableAi("/jobs");
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"xray" | "find" | "tracker" | "interview">("xray");
  const [trackerView, setTrackerView] = useState<"kanban" | "list">("kanban");

  // Find tab
  const [jobQuery, setJobQuery] = useState("");
  const [searchingJobs, setSearchingJobs] = useState(false);
  const [jobsFeed, setJobsFeed] = useState<NormalizedJob[]>([]);
  const [jobsNotice, setJobsNotice] = useState("");
  const [jobsError, setJobsError] = useState("");

  // JD X-ray tab
  const [jdText, setJdText] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [analyzingJd, setAnalyzingJd] = useState(false);
  const [xrayResult, setXrayResult] = useState<JdXrayResult | null>(null);

  // Tracker + Debrief
  const [debriefApp, setDebriefApp] = useState<ApplicationRecord | null>(null);
  const [debriefQ1, setDebriefQ1] = useState("");
  const [debriefQ2, setDebriefQ2] = useState("");
  const [debriefQ3, setDebriefQ3] = useState("");
  const [submittingDebrief, setSubmittingDebrief] = useState(false);

  // Defend Your Proof (Mock Interview)
  const [activeInterview, setActiveInterview] = useState<InterviewSession | null>(null);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [interviewAnswer, setInterviewAnswer] = useState("");
  const [startingInterview, setStartingInterview] = useState(false);
  const [scoringAnswer, setScoringAnswer] = useState(false);

  const blueprint = state.activeBlueprint ?? getBlueprint("backend-developer")!;
  const effectiveSearchTerm = jobQuery.trim() || blueprint.searchKeywords[0] || "developer";

  const deepLinks = useMemo(() => {
    const q = encodeURIComponent(`${effectiveSearchTerm} intern`);
    const loc = encodeURIComponent(state.profile?.constraints.location || "India");
    return [
      { name: "Internshala", url: `https://internshala.com/internships/keywords-${q}/` },
      { name: "LinkedIn Jobs", url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}` },
      { name: "Naukri", url: `https://www.naukri.com/${q}-jobs` },
      { name: "Wellfound", url: `https://wellfound.com/jobs?query=${q}` },
    ];
  }, [effectiveSearchTerm, state.profile?.constraints.location]);

  if (!state.hydrated) return <PageSkeleton title="Loading Internships & Jobs" />;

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

  const handleRunXray = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jdText.trim().length < 20) {
      pushToast({ tone: "error", title: "Paste at least 20 characters of a job description." });
      return;
    }
    if (jdText.length > 12_000) {
      pushToast({ tone: "error", title: "JD exceeds 12,000 character limit." });
      return;
    }

    setAnalyzingJd(true);
    const validSkillIds = SKILLS.map((s) => s.id);
    let extracted = extractJdDeterministic(jdText, validSkillIds);

    if (health?.aiConfigured) {
      const res = await runAi<typeof extracted>(
        "jd_xray",
        { jdText: jdText.trim(), validSkillIds }
      );
      if (res.ok) extracted = res.data;
    }

    const fit = computeJdFit(extracted, state.skillStates, blueprint);
    setXrayResult(fit);
    setAnalyzingJd(false);
  };

  const handleAddBridgeToRoadmap = async () => {
    if (!xrayResult || xrayResult.bridgePlan.length === 0) return;
    const legId = state.roadmapLegs[0]?.id || "leg-bridge";
    for (const step of xrayResult.bridgePlan) {
      await addSingleMilestone({
        id: `ms-jd-${step.skillId}-${Date.now()}`,
        legId,
        title: `Bridge Gap (${xrayResult.title}): ${getSkillName(step.skillId)}`,
        description: step.reason,
        skillIds: [step.skillId],
        requiredProofType: "checkpoint",
        acceptanceCriteria: `Reach L${step.targetLevel} on ${getSkillName(step.skillId)} for ${xrayResult.title}.`,
        estHours: step.estHours,
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        status: "in_progress",
      });
    }
    pushToast({
      tone: "success",
      title: `Added ${xrayResult.bridgePlan.length} bridge milestone(s) to Roadmap`,
    });
  };

  const handleSaveJdToTracker = async () => {
    if (!xrayResult) return;
    await saveApplication({
      id: `app-${Date.now()}`,
      company: companyName.trim() || "Target Company",
      roleTitle: xrayResult.title,
      stage: "Saved",
      updatedAt: new Date().toISOString(),
      followUpDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      jdText: jdText.trim(),
      xrayJson: xrayResult,
      stageHistory: [{ stage: "Saved", ts: new Date().toISOString() }],
    });
    setTab("tracker");
    pushToast({ tone: "success", title: "Saved application to Tracker" });
  };

  const handleMoveStage = async (app: ApplicationRecord, nextStage: ApplicationStage) => {
    await saveApplication({
      ...app,
      stage: nextStage,
      updatedAt: new Date().toISOString(),
      followUpDate:
        nextStage === "Closed" || nextStage === "Offer"
          ? undefined
          : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      stageHistory: [...app.stageHistory, { stage: nextStage, ts: new Date().toISOString() }],
    });
    pushToast({ tone: "info", title: `${app.company} moved to ${nextStage}` });
  };

  const handleSubmitDebrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debriefApp) return;
    setSubmittingDebrief(true);

    let lessons = [
      "Turned interview/outcome experience into concrete skill targets.",
    ];
    let proposedActions = [
      {
        title: `Practice weak area from ${debriefApp.company}`,
        skillIds: debriefApp.xrayJson?.missingSkillIds.slice(0, 2) || [blueprint.skills[0].skillId],
        estHours: 6,
      },
    ];

    if (health?.aiConfigured) {
      const res = await runAi<{
        lessons: string[];
        proposedActions: Array<{ title: string; skillIds: string[]; estHours: number }>;
      }>(
        "debrief",
        {
          company: debriefApp.company,
          roleTitle: debriefApp.roleTitle,
          whatHappened: debriefQ1,
          hardestPart: debriefQ2,
          feedbackReceived: debriefQ3,
          validSkillIds: SKILLS.map((s) => s.id),
        }
      );
      if (res.ok) {
        lessons = res.data.lessons;
        proposedActions = res.data.proposedActions;
      }
    }

    const updated: ApplicationRecord = {
      ...debriefApp,
      debriefJson: {
        whatHappened: debriefQ1,
        hardestPart: debriefQ2,
        feedbackReceived: debriefQ3,
        lessons,
        proposedActions,
      },
    };
    await saveApplication(updated);
    await addProof({
      id: `proof-outcome-${Date.now()}`,
      type: "application_outcome",
      title: `Debrief: ${debriefApp.company} (${debriefApp.roleTitle})`,
      description: lessons[0] || "Recorded application debrief.",
      skillIds: proposedActions[0]?.skillIds ?? [],
      evidenceLinks: [],
      artifactText: `${debriefQ1} | Hardest: ${debriefQ2}`,
      verification: health?.aiConfigured ? "ai_checked" : "self",
      sourceModule: "jobs",
      createdAt: new Date().toISOString(),
    });
    setDebriefApp(updated);
    setSubmittingDebrief(false);
    pushToast({ tone: "success", title: "Debrief saved — review proposed roadmap actions below" });
  };

  const handleStartInterview = async () => {
    setStartingInterview(true);
    let questions: InterviewQuestionItem[] = [];

    if (health?.aiConfigured) {
      const res = await runAi<{ questions: InterviewQuestionItem[] }>(
        "interview_next",
        {
          roleName: blueprint.name,
          interviewTopics: blueprint.interviewTopics,
          proofs: state.proofs.slice(0, 8).map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            skillIds: p.skillIds,
          })),
        }
      );
      if (res.ok) questions = res.data.questions;
    }

    if (questions.length === 0) {
      const projectProofs = state.proofs.filter((p) => p.type === "project" || p.type === "checkpoint");
      questions = [
        {
          id: "iq1",
          source: "project",
          question: projectProofs[0]
            ? `Walk me through "${projectProofs[0].title}": what problem did it solve and what edge case broke first?`
            : `Describe a small project or assignment you built for ${blueprint.name} and one bug you fixed.`,
          targetSkillId: projectProofs[0]?.skillIds[0] ?? blueprint.skills[0].skillId,
        },
        {
          id: "iq2",
          source: "project",
          question: projectProofs[1]
            ? `In "${projectProofs[1].title}", how would you test or scale it if traffic or data size grew 10x?`
            : `If someone cloned your latest code repo today, how would they verify it works?`,
          targetSkillId: projectProofs[1]?.skillIds[0] ?? blueprint.skills[1]?.skillId,
        },
        {
          id: "iq3",
          source: "project",
          question: `Which design trade-off did you make recently that you would revisit with more time?`,
          targetSkillId: blueprint.skills[0].skillId,
        },
        ...blueprint.interviewTopics.slice(0, 3).map((topic, idx) => ({
          id: `iq-f-${idx}`,
          source: "fundamental" as const,
          question: `Role fundamental: Explain ${topic} with a concrete example.`,
          targetSkillId: blueprint.skills[idx]?.skillId,
        })),
        {
          id: "iq-b1",
          source: "behavioural",
          question: "Tell me about a time you got stuck debugging something for hours. How did you isolate the cause?",
        },
        {
          id: "iq-b2",
          source: "behavioural",
          question: "With limited college hours each week, how do you decide what to finish vs cut in a project?",
        },
      ];
    }

    const session: InterviewSession = {
      id: `int-${Date.now()}`,
      roleId: blueprint.id,
      questions,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    await saveInterviewSession(session);
    setActiveInterview(session);
    setCurrentQIdx(0);
    setInterviewAnswer("");
    setStartingInterview(false);
  };

  const handleSubmitInterviewAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInterview || interviewAnswer.trim().length < 10) return;

    const q = activeInterview.questions[currentQIdx];
    setScoringAnswer(true);

    let scores = { clarity: 7, depth: 7, correctness: 7, evidence: 7 };
    let feedback = "Recorded answer. Cite specific files, functions, or metrics for stronger evidence.";

    if (health?.aiConfigured) {
      const res = await runAi<{
        clarity: number;
        depth: number;
        correctness: number;
        evidence: number;
        feedback: string;
      }>(
        "interview_score",
        { question: q.question, answer: interviewAnswer.trim(), targetSkillId: q.targetSkillId }
      );
      if (res.ok) {
        scores = {
          clarity: res.data.clarity,
          depth: res.data.depth,
          correctness: res.data.correctness,
          evidence: res.data.evidence,
        };
        feedback = res.data.feedback;
      }
    }

    const updatedQs = activeInterview.questions.map((item, idx) =>
      idx === currentQIdx
        ? { ...item, answer: interviewAnswer.trim(), scores, feedback }
        : item
    );

    const isLast = currentQIdx + 1 >= updatedQs.length;
    let overallScore: number | undefined;
    let proofId: string | undefined;

    if (isLast) {
      const avg =
        updatedQs.reduce(
          (sum, item) =>
            sum +
            ((item.scores?.clarity ?? 0) +
              (item.scores?.depth ?? 0) +
              (item.scores?.correctness ?? 0) +
              (item.scores?.evidence ?? 0)) /
              4,
          0
        ) / updatedQs.length;
      overallScore = Math.round(avg * 10);
      proofId = `proof-int-${Date.now()}`;
      const testedSkills = Array.from(
        new Set(updatedQs.map((x) => x.targetSkillId).filter(Boolean) as string[])
      );

      await addProof({
        id: proofId,
        type: "interview_practice",
        title: `Defend Your Proof: ${blueprint.name} (${overallScore}%)`,
        description: `Completed ${updatedQs.length}-question mock interview grounded in proofs & role fundamentals.`,
        skillIds: testedSkills.length > 0 ? testedSkills : [blueprint.skills[0].skillId],
        evidenceLinks: [],
        artifactText: updatedQs.map((x) => `${x.question} -> ${x.answer}`).join(" | "),
        verification: health?.aiConfigured ? "ai_checked" : "self",
        score: overallScore,
        sourceModule: "jobs",
        createdAt: new Date().toISOString(),
      });
    }

    const updatedSession: InterviewSession = {
      ...activeInterview,
      questions: updatedQs,
      status: isLast ? "completed" : "active",
      overallScore,
      proofId,
    };
    await saveInterviewSession(updatedSession);
    setActiveInterview(updatedSession);
    setInterviewAnswer("");
    setScoringAnswer(false);
    if (!isLast) {
      setCurrentQIdx((i) => i + 1);
    } else {
      pushToast({
        tone: "success",
        title: `Mock Interview Complete (${overallScore}%)`,
        detail: "Saved interview_practice proof to your Proof Ledger.",
      });
    }
  };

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
              className={`min-h-[40px] px-3 text-xs font-semibold ${
                tab === t.id ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-paper-deep"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: JD X-RAY */}
      {tab === "xray" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <FieldPanel className="p-5 lg:col-span-6">
            <MonoLabel>Primary Path · JD X-ray</MonoLabel>
            <h2 className="mt-1 font-display text-xl font-bold">Paste any Job Description</h2>
            <form onSubmit={handleRunXray} className="mt-3 space-y-3">
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company name (optional, for tracker)"
                className="min-h-[40px] w-full border border-ink bg-paper px-3 text-sm"
              />
              <textarea
                rows={8}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                maxLength={12_000}
                placeholder="Paste the full internship or job description here (requirements, eligibility, stipend/experience)..."
                className="w-full border border-ink bg-paper p-3 text-sm"
              />
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>{jdText.length}/12,000 chars</span>
                <div className="flex gap-2">
                  {analyzingJd && (
                    <SecondaryButton onClick={cancelAi} className="min-h-[40px] text-xs">
                      Cancel
                    </SecondaryButton>
                  )}
                  <PrimaryButton type="submit" disabled={analyzingJd}>
                    <ScanSearch className="h-4 w-4" />
                    {analyzingJd ? "Scanning..." : "Run JD X-ray"}
                  </PrimaryButton>
                </div>
              </div>
            </form>
          </FieldPanel>

          <FieldPanel className="p-5 lg:col-span-6" deep>
            <MonoLabel>Ledger Fit Classification</MonoLabel>
            {!xrayResult ? (
              <p className="mt-3 text-sm text-ink-soft">
                Paste a JD on the left to extract must-have skills, flag unrealistic requirements, classify <strong>Ready / Stretch / Not Yet</strong> against your Proof Ledger, and build a minimal bridge plan.
              </p>
            ) : (
              <div className="mt-3 space-y-4 text-sm">
                <div className="flex items-start justify-between gap-2 border-b border-stone/40 pb-3">
                  <div>
                    <h3 className="font-display text-xl font-bold">{xrayResult.title}</h3>
                    <p className="font-mono text-xs text-ink-soft">
                      {xrayResult.seniority} · {xrayResult.eligibility}
                    </p>
                  </div>
                  <span
                    className={`border-2 px-3 py-1 font-mono text-xs font-bold uppercase ${
                      xrayResult.fitLabel === "Ready"
                        ? "border-moss bg-paper text-moss"
                        : xrayResult.fitLabel === "Stretch"
                          ? "border-ochre bg-paper text-ochre-text"
                          : "border-vermilion bg-paper text-vermilion"
                    }`}
                  >
                    {xrayResult.fitLabel}
                  </span>
                </div>

                {xrayResult.redFlags.length > 0 && (
                  <div className="border border-vermilion bg-paper p-2.5 text-xs text-vermilion">
                    <strong>Red Flags:</strong> {xrayResult.redFlags.join(" · ")}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <MonoLabel className="text-moss">Matched Proofs ({xrayResult.matchedSkillIds.length})</MonoLabel>
                    <p className="mt-1">
                      {xrayResult.matchedSkillIds.map(getSkillName).join(", ") || "None at L2+ yet"}
                    </p>
                  </div>
                  <div>
                    <MonoLabel className="text-vermilion">Missing / Below L2 ({xrayResult.missingSkillIds.length})</MonoLabel>
                    <p className="mt-1">
                      {xrayResult.missingSkillIds.map(getSkillName).join(", ") || "None!"}
                    </p>
                  </div>
                </div>

                {xrayResult.bridgePlan.length > 0 && (
                  <div className="border border-ink bg-paper p-3 text-xs">
                    <MonoLabel>Smallest Bridge Plan to Reach Ready</MonoLabel>
                    <ul className="mt-1.5 space-y-1">
                      {xrayResult.bridgePlan.map((b) => (
                        <li key={b.skillId}>
                          <strong>{getSkillName(b.skillId)}</strong> (~{b.estHours}h) — {b.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {xrayResult.bridgePlan.length > 0 && (
                    <PrimaryButton onClick={handleAddBridgeToRoadmap} className="min-h-[38px] text-xs">
                      <Flag className="h-3.5 w-3.5" /> Add Bridge Plan to Roadmap
                    </PrimaryButton>
                  )}
                  <SecondaryButton onClick={handleSaveJdToTracker} className="min-h-[38px] text-xs">
                    Save to Tracker
                  </SecondaryButton>
                </div>
              </div>
            )}
          </FieldPanel>
        </div>
      )}

      {/* TAB 2: FIND */}
      {tab === "find" && (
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

            {jobsError && <div className="mt-3"><ErrorBanner title="Job Feed Unavailable" message={jobsError} /></div>}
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
      )}

      {/* TAB 3: APPLICATION TRACKER + DEBRIEF */}
      {tab === "tracker" && (
        <div className="space-y-5">
          {state.applications.length === 0 ? (
            <FieldPanel className="p-6" deep>
              <Briefcase className="h-6 w-6 text-vermilion" />
              <p className="mt-2 font-semibold">No tracked applications yet.</p>
              <p className="mt-1 text-xs text-ink-soft">
                Run JD X-ray on a role or save a listing from Find to track stages and debrief outcomes.
              </p>
            </FieldPanel>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <MonoLabel>Application Pipeline ({state.applications.length})</MonoLabel>
                <div className="flex border border-ink">
                  <button
                    type="button"
                    onClick={() => setTrackerView("kanban")}
                    className={`min-h-[34px] px-2.5 text-xs font-semibold ${
                      trackerView === "kanban" ? "bg-ink text-paper" : "bg-paper text-ink"
                    }`}
                  >
                    Kanban (6 Stages)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrackerView("list")}
                    className={`min-h-[34px] border-l border-ink px-2.5 text-xs font-semibold ${
                      trackerView === "list" ? "bg-ink text-paper" : "bg-paper text-ink"
                    }`}
                  >
                    List
                  </button>
                </div>
              </div>

              {trackerView === "kanban" ? (
                <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-6">
                  {STAGES.map((stageCol) => {
                    const colApps = state.applications.filter((a) => a.stage === stageCol);
                    return (
                      <div key={stageCol} className="min-w-[200px] border border-ink bg-paper-deep/60 p-2.5">
                        <div className="flex items-center justify-between border-b border-ink pb-1.5">
                          <span className="font-mono text-[11px] font-bold uppercase text-ink">
                            {stageCol}
                          </span>
                          <span className="font-mono text-[11px] text-ink-soft">{colApps.length}</span>
                        </div>
                        <div className="mt-2 space-y-2">
                          {colApps.length === 0 ? (
                            <p className="py-3 text-center font-mono text-[10px] text-ink-soft">Empty</p>
                          ) : (
                            colApps.map((app) => (
                              <div key={app.id} className="border border-ink bg-paper p-2.5 text-xs">
                                <p className="font-mono text-[10px] uppercase text-ink-soft">{app.company}</p>
                                <p className="font-semibold text-ink">{app.roleTitle}</p>
                                {app.followUpDate && (
                                  <p className="mt-0.5 font-mono text-[10px] text-lake">
                                    Follow-up: {app.followUpDate}
                                  </p>
                                )}
                                <select
                                  aria-label={`Stage for ${app.roleTitle}`}
                                  value={app.stage}
                                  onChange={(e) => handleMoveStage(app, e.target.value as ApplicationStage)}
                                  className="mt-2 min-h-[32px] w-full border border-ink bg-paper-deep px-1.5 font-mono text-[11px]"
                                >
                                  {STAGES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                                {(app.stage === "Interview" || app.stage === "Closed") && (
                                  <button
                                    type="button"
                                    onClick={() => setDebriefApp(app)}
                                    className="mt-1.5 font-mono text-[11px] font-semibold text-vermilion underline"
                                  >
                                    {app.debriefJson ? "View Debrief" : "Debrief Outcome"}
                                  </button>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {state.applications.map((app) => (
                    <FieldPanel key={app.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <MonoLabel>{app.company}</MonoLabel>
                          <h3 className="font-display text-lg font-bold">{app.roleTitle}</h3>
                          {app.followUpDate && (
                            <p className="font-mono text-[11px] text-lake">
                              Follow-up due: {app.followUpDate}
                            </p>
                          )}
                        </div>
                        <select
                          aria-label={`Stage for ${app.roleTitle}`}
                          value={app.stage}
                          onChange={(e) => handleMoveStage(app, e.target.value as ApplicationStage)}
                          className="min-h-[36px] border border-ink bg-paper-deep px-2 font-mono text-xs"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone/40 pt-2.5 text-xs">
                        <span className="font-mono text-ink-soft">
                          Updated {app.updatedAt.slice(0, 10)} · {app.stageHistory.length} stage(s)
                        </span>
                        {(app.stage === "Interview" || app.stage === "Closed") && (
                          <SecondaryButton
                            onClick={() => setDebriefApp(app)}
                            className="min-h-[34px] px-2.5 py-1 text-xs"
                          >
                            <MessageSquareText className="h-3.5 w-3.5 text-vermilion" />
                            {app.debriefJson ? "View Debrief" : "Debrief Outcome"}
                          </SecondaryButton>
                        )}
                      </div>
                    </FieldPanel>
                  ))}
                </div>
              )}
            </div>
          )}

          {debriefApp && (
            <FieldPanel className="p-5" deep>
              <MonoLabel>Rejection Becomes Data · Debrief ({debriefApp.company})</MonoLabel>
              {debriefApp.debriefJson ? (
                <div className="mt-3 space-y-3 text-sm">
                  <p><strong>Lessons:</strong> {debriefApp.debriefJson.lessons.join(" · ")}</p>
                  <div className="space-y-2">
                    {debriefApp.debriefJson.proposedActions.map((act, idx) => (
                      <div key={idx} className="flex items-center justify-between border border-ink bg-paper p-2.5 text-xs">
                        <span>{act.title} (~{act.estHours}h)</span>
                        <PrimaryButton
                          onClick={async () => {
                            await addSingleMilestone({
                              id: `ms-debrief-${Date.now()}`,
                              legId: state.roadmapLegs[0]?.id || "leg-debrief",
                              title: act.title,
                              description: `From debrief on ${debriefApp.company}`,
                              skillIds: act.skillIds,
                              requiredProofType: "checkpoint",
                              acceptanceCriteria: "Complete practice checkpoint or project fix.",
                              estHours: act.estHours,
                              dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                              status: "in_progress",
                            });
                            pushToast({ tone: "success", title: "Added debrief action to Roadmap" });
                          }}
                          className="min-h-[32px] px-2.5 py-1 text-[11px]"
                        >
                          Add to Roadmap
                        </PrimaryButton>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitDebrief} className="mt-3 space-y-3 text-xs">
                  <label className="block">
                    <span className="font-semibold">1. Where did the process stop?</span>
                    <input
                      required
                      type="text"
                      value={debriefQ1}
                      onChange={(e) => setDebriefQ1(e.target.value)}
                      placeholder="e.g., Rejected after technical round 1"
                      className="mt-1 min-h-[38px] w-full border border-ink bg-paper px-2.5"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">2. What question or task felt hardest?</span>
                    <input
                      required
                      type="text"
                      value={debriefQ2}
                      onChange={(e) => setDebriefQ2(e.target.value)}
                      placeholder="e.g., SQL query optimization and explaining auth flow"
                      className="mt-1 min-h-[38px] w-full border border-ink bg-paper px-2.5"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">3. Any feedback received?</span>
                    <input
                      type="text"
                      value={debriefQ3}
                      onChange={(e) => setDebriefQ3(e.target.value)}
                      placeholder="Optional"
                      className="mt-1 min-h-[38px] w-full border border-ink bg-paper px-2.5"
                    />
                  </label>
                  <div className="flex gap-2">
                    <PrimaryButton type="submit" disabled={submittingDebrief}>
                      {submittingDebrief ? "Analyzing..." : "Save Debrief & Propose Actions"}
                    </PrimaryButton>
                    <SecondaryButton onClick={() => setDebriefApp(null)}>Cancel</SecondaryButton>
                  </div>
                </form>
              )}
            </FieldPanel>
          )}
        </div>
      )}

      {/* TAB 4: DEFEND YOUR PROOF (MOCK INTERVIEW) */}
      {tab === "interview" && (
        <FieldPanel className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone/40 pb-3">
            <div>
              <MonoLabel>Defend Your Proof · {blueprint.name}</MonoLabel>
              <h2 className="font-display text-2xl font-bold">8-Question Grounded Mock Interview</h2>
              <p className="mt-1 text-xs text-ink-soft">
                3 questions from your own proofs/projects + 3 role fundamentals + 2 behavioural. Scoring 75%+ alongside an L3 proof elevates skills to L4 Demonstrated.
              </p>
            </div>
            {!activeInterview && (
              <PrimaryButton onClick={handleStartInterview} disabled={startingInterview}>
                <Sparkles className="h-4 w-4" />
                {startingInterview ? "Generating Questions..." : "Start Mock Interview"}
              </PrimaryButton>
            )}
          </div>

          {activeInterview && activeInterview.status === "active" && (
            <form onSubmit={handleSubmitInterviewAnswer} className="space-y-3">
              <div className="flex items-center justify-between font-mono text-xs text-ink-soft">
                <span>
                  Question {currentQIdx + 1} of {activeInterview.questions.length} ·{" "}
                  {activeInterview.questions[currentQIdx].source.toUpperCase()}
                </span>
              </div>
              <div className="border border-ink bg-paper-deep p-4">
                <p className="font-display text-lg font-bold">
                  {activeInterview.questions[currentQIdx].question}
                </p>
              </div>
              <textarea
                rows={5}
                value={interviewAnswer}
                onChange={(e) => setInterviewAnswer(e.target.value)}
                placeholder="Explain clearly, referencing real code, decisions, or outcomes..."
                className="w-full border border-ink bg-paper p-3 text-sm"
              />
              <div className="flex justify-end">
                <PrimaryButton type="submit" disabled={scoringAnswer || interviewAnswer.trim().length < 10}>
                  {scoringAnswer ? "Scoring..." : "Submit Answer & Next"}
                </PrimaryButton>
              </div>
            </form>
          )}

          {activeInterview && activeInterview.status === "completed" && (
            <div className="space-y-3">
              <div className="border-2 border-moss bg-paper-deep p-4">
                <p className="font-mono text-xs uppercase text-moss">
                  <CheckCircle2 className="mr-1 inline h-4 w-4" /> Interview Practice Proof Recorded
                </p>
                <p className="mt-1 font-display text-2xl font-bold">
                  Overall Score: {activeInterview.overallScore}%
                </p>
              </div>
              {activeInterview.questions.map((q, i) => (
                <div key={q.id} className="border border-ink bg-paper p-3 text-xs">
                  <p className="font-semibold">
                    Q{i + 1} ({q.source}): {q.question}
                  </p>
                  <p className="mt-1 text-ink-soft">{q.feedback}</p>
                </div>
              ))}
              <SecondaryButton onClick={() => setActiveInterview(null)}>
                Start Another Session
              </SecondaryButton>
            </div>
          )}
        </FieldPanel>
      )}
    </div>
  );
}
