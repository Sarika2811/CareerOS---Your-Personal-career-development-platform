"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/dexie";
import { getBlueprint } from "@/lib/data/catalog";
import { computeSkillLevels } from "@/lib/engines/skillLevels";
import { computeProofCoverage } from "@/lib/engines/coverage";
import { computeNextMove } from "@/lib/engines/nextMove";

export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  return hydrated;
}

export function useHealthStatus() {
  const [health, setHealth] = useState<{
    aiConfigured: boolean;
    githubTokenPresent: boolean;
    adzunaConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.ok) {
          setHealth({
            aiConfigured: Boolean(data.aiConfigured),
            githubTokenPresent: Boolean(data.githubTokenPresent),
            adzunaConfigured: Boolean(data.adzunaConfigured),
          });
        }
      })
      .catch(() => {
        if (active) setHealth({ aiConfigured: false, githubTokenPresent: false, adzunaConfigured: false });
      });
    return () => {
      active = false;
    };
  }, []);

  return health;
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onUp = () => setOnline(true);
    const onDown = () => setOnline(false);
    window.addEventListener("online", onUp);
    window.addEventListener("offline", onDown);
    return () => {
      window.removeEventListener("online", onUp);
      window.removeEventListener("offline", onDown);
    };
  }, []);
  return online;
}

/**
 * Reactive central hook subscribing to the Dexie Proof Ledger & all modules,
 * then computing derived skill levels, Proof Coverage, and Next Move via pure engines.
 */
export function useCareerOSState() {
  const hydrated = useHydrated();

  const profile = useLiveQuery(() => db.profile.get("primary"), [], undefined);
  const goals = useLiveQuery(() => db.goals.toArray(), [], []);
  const claims = useLiveQuery(() => db.claims.toArray(), [], []);
  const proofs = useLiveQuery(() => db.proofs.toArray(), [], []);
  const roadmapLegs = useLiveQuery(() => db.roadmapLegs.orderBy("order").toArray(), [], []);
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);
  const projects = useLiveQuery(() => db.projects.toArray(), [], []);
  const opportunities = useLiveQuery(() => db.opportunities.toArray(), [], []);
  const applications = useLiveQuery(() => db.applications.toArray(), [], []);
  const interviewSessions = useLiveQuery(() => db.interviewSessions.toArray(), [], []);
  const chatThreads = useLiveQuery(() => db.chatThreads.toArray(), [], []);
  const weeklyReviews = useLiveQuery(() => db.weeklyReviews.orderBy("createdAt").reverse().toArray(), [], []);
  const events = useLiveQuery(() => db.events.orderBy("id").toArray(), [], []);
  const settings = useLiveQuery(() => db.settings.get("primary"), [], undefined);

  const primaryGoal = useMemo(
    () => goals.find((g) => g.isPrimary && g.status === "active"),
    [goals]
  );
  const backupGoal = useMemo(
    () => goals.find((g) => !g.isPrimary && g.status === "backup"),
    [goals]
  );

  const activeBlueprint = useMemo(
    () => (primaryGoal ? getBlueprint(primaryGoal.roleId, primaryGoal.customBlueprint) : undefined),
    [primaryGoal]
  );

  const skillStates = useMemo(() => computeSkillLevels(proofs, claims), [proofs, claims]);

  const coverage = useMemo(
    () => (activeBlueprint ? computeProofCoverage(skillStates, activeBlueprint) : null),
    [skillStates, activeBlueprint]
  );

  const nextMove = useMemo(
    () =>
      computeNextMove({
        milestones,
        skillStates,
        blueprint: activeBlueprint,
        opportunities,
        applications,
        weeklyReviews,
        hoursPerWeek: profile?.constraints.hoursPerWeek ?? 8,
      }),
    [milestones, skillStates, activeBlueprint, opportunities, applications, weeklyReviews, profile]
  );

  return {
    hydrated,
    profile,
    goals,
    primaryGoal,
    backupGoal,
    activeBlueprint,
    claims,
    proofs,
    skillStates,
    coverage,
    nextMove,
    roadmapLegs,
    milestones,
    projects,
    opportunities,
    applications,
    interviewSessions,
    chatThreads,
    weeklyReviews,
    events,
    settings,
  };
}
