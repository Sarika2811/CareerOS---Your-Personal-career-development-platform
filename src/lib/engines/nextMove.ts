import type {
  ApplicationRecord,
  OpportunityRecord,
  RoadmapMilestone,
  RoleBlueprint,
  WeeklyReview,
} from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";

export interface NextMoveCandidate {
  id: string;
  kind: "milestone" | "skill_gap" | "opportunity" | "application" | "weekly_review";
  title: string;
  actionHref: string;
  actionLabel: string;
  effortHours: number;
  splitIntoSessions: boolean;
  producesL3: boolean;
  priority: number;
  factors: {
    skillWeight: number;
    unlocks: number;
    gapFraction: number;
    urgency: number;
    effort: number;
  };
  becauseIds: string[];
  summary: string;
}

export interface NextMoveInput {
  milestones: RoadmapMilestone[];
  skillStates: Record<string, SkillLevelState>;
  blueprint?: RoleBlueprint;
  opportunities: OpportunityRecord[];
  applications: ApplicationRecord[];
  weeklyReviews: WeeklyReview[];
  hoursPerWeek: number;
  nowDate?: Date;
}

/**
 * Deterministic Next Move formula:
 * priority = impact * urgency / max(effort, 1)
 * impact = skillWeight * (1 + 0.25 * unlocks) * gapFraction
 * urgency = 1 + (1.0 if deadline <= 7 days, 0.5 if <= 21 days)
 * Tie-breaks prefer L3-producing actions.
 */
export function computeNextMove(input: NextMoveInput): {
  top: NextMoveCandidate | null;
  alternatives: NextMoveCandidate[];
} {
  const now = input.nowDate ?? new Date();
  const candidates: NextMoveCandidate[] = [];
  const bpSkills = new Map((input.blueprint?.skills ?? []).map((s) => [s.skillId, s]));

  // Count how many skills each skillId unlocks as a prerequisite
  const unlockCounts = new Map<string, number>();
  for (const s of input.blueprint?.skills ?? []) {
    for (const pre of s.prerequisites) {
      unlockCounts.set(pre, (unlockCounts.get(pre) ?? 0) + 1);
    }
  }

  const remainingWeeklyHours = Math.max(1, input.hoursPerWeek * 0.8);

  const daysUntil = (dateStr?: string): number => {
    if (!dateStr) return 90;
    const ms = new Date(dateStr).getTime() - now.getTime();
    return Math.ceil(ms / 86400000);
  };

  // 1. Open milestones
  for (const ms of input.milestones.filter((m) => m.status !== "done")) {
    const primarySkill = ms.skillIds[0];
    const bpSkill = primarySkill ? bpSkills.get(primarySkill) : undefined;
    const skillWeight = bpSkill?.weight ?? 3;
    const unlocks = primarySkill ? unlockCounts.get(primarySkill) ?? 0 : 0;
    const curLevel = primarySkill ? input.skillStates[primarySkill]?.level ?? 0 : 0;
    const reqLevel = bpSkill?.requiredLevel ?? 2;
    const gapFraction = Math.max(0.2, (reqLevel - Math.min(curLevel, reqLevel)) / reqLevel);

    const d = daysUntil(ms.dueDate);
    const urgency = 1 + (d <= 7 ? 1.0 : d <= 21 ? 0.5 : 0);
    const effort = Math.max(1, ms.estHours);
    const impact = skillWeight * (1 + 0.25 * unlocks) * gapFraction;
    const priority = Math.round(((impact * urgency) / Math.max(effort, 1)) * 100) / 100;
    const producesL3 = ms.requiredProofType === "project" || ms.requiredProofType === "contribution";

    candidates.push({
      id: `nm-ms-${ms.id}`,
      kind: "milestone",
      title: ms.title,
      actionHref: producesL3
        ? "/build"
        : primarySkill
          ? `/learn/skill/${primarySkill}`
          : "/roadmap",
      actionLabel: producesL3 ? "Open Build Workspace" : "Open Skill Dock",
      effortHours: effort,
      splitIntoSessions: effort > remainingWeeklyHours * 0.6,
      producesL3,
      priority,
      factors: { skillWeight, unlocks, gapFraction: Math.round(gapFraction * 100) / 100, urgency, effort },
      becauseIds: [ms.id, ...ms.skillIds],
      summary: `Milestone due ${ms.dueDate} (${effort}h est.) closing ${ms.skillIds.join(", ")}.`,
    });
  }

  // 2. Top skill gaps (even if roadmap not yet generated or stale)
  if (input.blueprint) {
    for (const sk of input.blueprint.skills) {
      const cur = input.skillStates[sk.skillId]?.level ?? 0;
      if (cur >= sk.requiredLevel) continue;
      const gapFraction = (sk.requiredLevel - cur) / sk.requiredLevel;
      const unlocks = unlockCounts.get(sk.skillId) ?? 0;
      const effort = Math.max(2, Math.round((sk.estHoursToRequired * (sk.requiredLevel - cur)) / sk.requiredLevel));
      const impact = sk.weight * (1 + 0.25 * unlocks) * gapFraction;
      const urgency = 1;
      const priority = Math.round(((impact * urgency) / Math.max(effort, 1)) * 100) / 100;
      const producesL3 = sk.requiredLevel >= 3 && cur >= 2;

      candidates.push({
        id: `nm-gap-${sk.skillId}`,
        kind: "skill_gap",
        title: producesL3 ? `Build a project proving ${sk.name}` : `Prove ${sk.name} (L${cur} → L${sk.requiredLevel})`,
        actionHref: producesL3 ? "/build" : `/learn/skill/${sk.skillId}`,
        actionLabel: producesL3 ? "Start Project" : "Practice & Prove",
        effortHours: effort,
        splitIntoSessions: effort > remainingWeeklyHours * 0.6,
        producesL3,
        priority,
        factors: { skillWeight: sk.weight, unlocks, gapFraction: Math.round(gapFraction * 100) / 100, urgency, effort },
        becauseIds: [sk.skillId],
        summary: `${sk.category.toUpperCase()} skill (weight ${sk.weight}) is at L${cur} vs required L${sk.requiredLevel}.`,
      });
    }
  }

  // 3. Expiring watchlist opportunities
  for (const opp of input.opportunities.filter((o) => o.status === "watchlist" && o.deadline)) {
    const d = daysUntil(opp.deadline);
    if (d < 0 || d > 21) continue;
    const urgency = 1 + (d <= 7 ? 1.0 : 0.5);
    const effort = Math.max(2, Math.min(12, opp.estHours));
    const impact = 3.5;
    const priority = Math.round(((impact * urgency) / Math.max(effort, 1)) * 100) / 100;

    candidates.push({
      id: `nm-opp-${opp.id}`,
      kind: "opportunity",
      title: `Prepare & submit: ${opp.title}`,
      actionHref: "/opportunities",
      actionLabel: "View Opportunity",
      effortHours: effort,
      splitIntoSessions: effort > remainingWeeklyHours * 0.6,
      producesL3: true,
      priority,
      factors: { skillWeight: 3.5, unlocks: 0, gapFraction: 1, urgency, effort },
      becauseIds: [opp.id, ...opp.skillIds.slice(0, 2)],
      summary: `Watchlisted opportunity deadline in ${d} day(s).`,
    });
  }

  // 4. Stale applications (7+ days in Applied/OA/Interview)
  for (const app of input.applications) {
    if (app.stage === "Saved" || app.stage === "Closed" || app.stage === "Offer") continue;
    const daysSinceUpdate = Math.floor((now.getTime() - new Date(app.updatedAt).getTime()) / 86400000);
    if (daysSinceUpdate < 7) continue;
    const priority = 1.8;
    candidates.push({
      id: `nm-app-${app.id}`,
      kind: "application",
      title: `Follow up on ${app.company} (${app.roleTitle})`,
      actionHref: "/jobs",
      actionLabel: "Open Tracker",
      effortHours: 1,
      splitIntoSessions: false,
      producesL3: false,
      priority,
      factors: { skillWeight: 2, unlocks: 0, gapFraction: 0.9, urgency: 1, effort: 1 },
      becauseIds: [app.id],
      summary: `No tracker movement for ${daysSinceUpdate} days in ${app.stage} stage.`,
    });
  }

  // 5. Weekly review check
  const latestReview = input.weeklyReviews[0];
  const daysSinceReview = latestReview
    ? Math.floor((now.getTime() - new Date(latestReview.createdAt).getTime()) / 86400000)
    : 8;
  if (daysSinceReview >= 7) {
    candidates.push({
      id: "nm-weekly-review",
      kind: "weekly_review",
      title: "Run your 5-minute Weekly Review",
      actionHref: "/agent",
      actionLabel: "Start Review",
      effortHours: 1,
      splitIntoSessions: false,
      producesL3: false,
      priority: 0.65,
      factors: { skillWeight: 2, unlocks: 0, gapFraction: 0.7, urgency: 1, effort: 1 },
      becauseIds: ["weekly-review"],
      summary: "Summarize shipped proofs, log blockers, and rebalance next week's milestones.",
    });
  }

  // Sort: highest priority first; ties prefer producesL3 === true
  const sorted = candidates.sort((a, b) => {
    if (Math.abs(b.priority - a.priority) > 0.001) return b.priority - a.priority;
    if (a.producesL3 !== b.producesL3) return a.producesL3 ? -1 : 1;
    return a.effortHours - b.effortHours;
  });

  return {
    top: sorted[0] ?? null,
    alternatives: sorted.slice(1, 4),
  };
}
