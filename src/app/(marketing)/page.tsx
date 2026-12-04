"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { loadSampleStudent } from "@/lib/db/repositories/careerosRepo";
import { computeSkillLevels } from "@/lib/engines/skillLevels";
import { computeProofCoverage } from "@/lib/engines/coverage";
import { getBlueprint } from "@/lib/data/catalog";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  ProofStamp,
  SecondaryButton,
  TopoBackground,
} from "@/components/ui/FieldAtlas";
import { NAV_MODULES } from "@/components/layout/AppShell";
import type { Proof, SkillClaim } from "@/lib/types/domain";

const MINI_CLAIMS: SkillClaim[] = [
  { skillId: "sql", source: "demo", createdAt: "2026-11-01" },
  { skillId: "nodejs", source: "demo", createdAt: "2026-11-01" },
];

const MINI_PROOFS: Proof[] = [
  {
    id: "mini-1",
    type: "checkpoint",
    title: "SQL Joins Checkpoint (80%)",
    description: "Passed SQL query & join checkpoint",
    skillIds: ["sql"],
    evidenceLinks: [],
    artifactText: "Explained INNER vs LEFT JOIN cleanly.",
    verification: "ai_checked",
    score: 80,
    sourceModule: "learn",
    createdAt: "2026-11-05T10:00:00Z",
  },
  {
    id: "mini-2",
    type: "project",
    title: "Notes REST API",
    description: "Express API with Zod validation",
    skillIds: ["nodejs", "http-apis"],
    evidenceLinks: ["https://github.com/octocat/Hello-World"],
    artifactText: "Shipped REST API repo.",
    verification: "link_present",
    sourceModule: "build",
    createdAt: "2026-11-08T10:00:00Z",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [loadingSample, setLoadingSample] = useState(false);
  const [miniStep, setMiniStep] = useState<0 | 1 | 2>(1);

  // Live miniature of the Proof Ledger computed from real engine code
  const miniPreview = useMemo(() => {
    const bp = getBlueprint("backend-developer")!;
    const activeProofs = MINI_PROOFS.slice(0, miniStep);
    const states = computeSkillLevels(activeProofs, MINI_CLAIMS);
    const cov = computeProofCoverage(states, bp);
    return { states, cov };
  }, [miniStep]);

  const handleTrySample = async () => {
    setLoadingSample(true);
    try {
      await loadSampleStudent();
      router.push("/today");
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#marketing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:border-2 focus:border-ink focus:bg-paper focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-ink"
      >
        Skip to main content
      </a>
      {/* Top Bar */}
      <header className="border-b border-ink bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 md:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display text-2xl font-bold tracking-tight">CareerOS</span>
            <span className="border border-ink bg-paper-deep px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">
              Field Atlas
            </span>
          </div>
          <nav aria-label="Marketing navigation" className="flex items-center gap-4 text-sm">
            <Link href="/about" className="font-medium text-ink-soft hover:text-ink">
              How scoring works
            </Link>
            <Link href="/today" className="font-semibold text-vermilion underline">
              Open App
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero with procedural topographic background */}
      <main id="marketing-main">
      <section className="relative overflow-hidden border-b border-ink">
        <TopoBackground />
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-12 md:px-8 md:py-16">
          <div className="md:col-span-7">
            <MonoLabel className="text-vermilion">Your career, with receipts</MonoLabel>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink md:text-6xl">
              Turn career confusion into verified momentum.
            </h1>
            <p className="mt-4 max-w-[65ch] text-base text-ink-soft md:text-lg">
              CareerOS connects discovery, roadmaps, learning checkpoints, project builds, opportunities, resumes, job X-rays, and an AI Career Navigator to one shared Proof Ledger—where skill levels come from evidence, not sliders.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/start">
                <PrimaryButton>
                  Start my journey <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
              </Link>
              <SecondaryButton onClick={handleTrySample} disabled={loadingSample}>
                <Sparkles className="h-4 w-4 text-vermilion" />
                {loadingSample ? "Loading Aarav (SAMPLE)..." : "Try with a sample student"}
              </SecondaryButton>
            </div>

            <div className="mt-6 flex flex-wrap gap-4 font-mono text-xs text-ink-soft">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-moss" /> Local-first IndexedDB privacy
              </span>
              <span className="flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-lake" /> Deterministic scoring, AI explains
              </span>
            </div>
          </div>

          {/* Live Proof Ledger Miniature rendered by real engines */}
          <div className="md:col-span-5">
            <FieldPanel className="p-5" deep>
              <div className="flex items-center justify-between border-b border-ink/30 pb-3">
                <div>
                  <MonoLabel>Live Ledger Simulation</MonoLabel>
                  <p className="font-display text-lg font-bold">Backend Proof Coverage</p>
                </div>
                <span className="font-display text-3xl font-bold text-moss">
                  {miniPreview.cov.percentage}%
                </span>
              </div>

              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span>SQL</span>
                  <ProofStamp level={miniPreview.states.sql?.level ?? 0} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Node.js &amp; Express</span>
                  <ProofStamp level={miniPreview.states.nodejs?.level ?? 0} />
                </div>
              </div>

              <div className="mt-4 border-t border-stone/40 pt-3">
                <MonoLabel className="block">Toggle real engine inputs:</MonoLabel>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {[
                    { step: 0 as const, label: "Claims only" },
                    { step: 1 as const, label: "+ SQL Quiz" },
                    { step: 2 as const, label: "+ API Repo" },
                  ].map((btn) => (
                    <button
                      key={btn.step}
                      type="button"
                      onClick={() => setMiniStep(btn.step)}
                      aria-pressed={miniStep === btn.step}
                      className={`min-h-[36px] border px-2 py-1 font-mono text-[11px] ${
                        miniStep === btn.step
                          ? "border-ink bg-vermilion font-semibold text-paper"
                          : "border-ink bg-paper text-ink hover:bg-paper-deep"
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-ink-soft">
                  Notice: claimed skills stay at L0 (0%) until you record a real proof.
                </p>
              </div>
            </FieldPanel>
          </div>
        </div>
      </section>

      {/* Eight Modules, One Loop */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
          <div>
            <MonoLabel>Connected Architecture</MonoLabel>
            <h2 className="mt-1 font-display text-3xl font-bold">The eight modules, one loop</h2>
          </div>
          <p className="max-w-md text-sm text-ink-soft">
            Every action writes to the same Proof Ledger and event log—so passing a checkpoint immediately updates your Roadmap, Next Move, Resume, and Job X-ray.
          </p>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {NAV_MODULES.filter((m) => m.href !== "/today" && m.href !== "/ledger").map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.href} href={mod.href} className="group block">
                <FieldPanel className="h-full p-4 transition-colors group-hover:bg-paper-deep">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-ink-soft">0{idx + 1}</span>
                    <Icon className="h-4 w-4 text-vermilion" />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-ink">{mod.label}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{mod.subtitle}</p>
                </FieldPanel>
              </Link>
            );
          })}
        </div>

        <FieldPanel className="mt-8 flex flex-wrap items-center justify-between gap-4 p-5" deep>
          <div className="flex items-center gap-3">
            <Layers className="h-5 w-5 text-moss" />
            <div>
              <p className="font-semibold text-ink">Inspect the underlying Proof Ledger &amp; Privacy model</p>
              <p className="text-xs text-ink-soft">
                Zero accounts, zero tracking, full JSON export/import, and open scoring formulas.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/ledger">
              <SecondaryButton className="min-h-[38px] text-xs">Open Ledger</SecondaryButton>
            </Link>
            <Link href="/about">
              <SecondaryButton className="min-h-[38px] text-xs">How Scoring Works</SecondaryButton>
            </Link>
          </div>
        </FieldPanel>
      </section>
      </main>
    </div>
  );
}
