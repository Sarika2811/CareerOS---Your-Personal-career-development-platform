import type { OpportunityRecord, RoleBlueprint } from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";

export interface OpportunityFitResult {
  score: number; // 0..100
  factors: Array<{ label: string; score: number; max: number; detail: string }>;
}

/**
 * Deterministic Opportunity Fit:
 * - 40% skill relevance to current top gaps (or goal skills)
 * - 25% readiness fit (average proof level on matched skills)
 * - 20% effort vs available weekly hours
 * - 15% deadline proximity / window availability
 */
export function computeOpportunityFit(
  opp: Pick<OpportunityRecord, "skillIds" | "estHours" | "deadline" | "cost">,
  skillStates: Record<string, SkillLevelState>,
  blueprint: RoleBlueprint | undefined,
  hoursPerWeek: number,
  nowDate = new Date()
): OpportunityFitResult {
  const goalSkillIds = new Set(blueprint?.skills.map((s) => s.skillId) ?? []);
  const topGapSkillIds = new Set(
    (blueprint?.skills ?? [])
      .filter((s) => (skillStates[s.skillId]?.level ?? 0) < s.requiredLevel)
      .map((s) => s.skillId)
  );

  // 1. Skill relevance (40 pts)
  const relevantToGaps = opp.skillIds.filter((id) => topGapSkillIds.has(id)).length;
  const relevantToGoal = opp.skillIds.filter((id) => goalSkillIds.has(id)).length;
  const relevanceRatio =
    opp.skillIds.length > 0
      ? Math.min(1, (relevantToGaps * 1.0 + Math.max(0, relevantToGoal - relevantToGaps) * 0.5) / Math.min(3, opp.skillIds.length))
      : 0.3;
  const relevancePts = Math.round(relevanceRatio * 40);

  // 2. Readiness fit (25 pts)
  const avgLevel =
    opp.skillIds.length > 0
      ? opp.skillIds.reduce((sum, id) => sum + (skillStates[id]?.level ?? 0), 0) / opp.skillIds.length
      : 0;
  // Ideal readiness for student growth: at least L1-L2 on relevant skills
  const readinessRatio = Math.min(1, 0.35 + avgLevel / 3);
  const readinessPts = Math.round(readinessRatio * 25);

  // 3. Effort vs available hours (20 pts)
  const monthCapacity = Math.max(4, hoursPerWeek * 4 * 0.8);
  const effortRatio = opp.estHours <= monthCapacity ? 1 : Math.max(0.2, monthCapacity / opp.estHours);
  const effortPts = Math.round(effortRatio * 20);

  // 4. Deadline proximity (15 pts)
  let deadlinePts = 10; // default rolling/annual window
  let deadlineDetail = "Recurring annual/rolling window";
  if (opp.deadline) {
    const days = Math.ceil((new Date(opp.deadline).getTime() - nowDate.getTime()) / 86400000);
    if (days < 0) {
      deadlinePts = 0;
      deadlineDetail = "Deadline passed";
    } else if (days <= 14) {
      deadlinePts = 15;
      deadlineDetail = `Due in ${days} day(s)`;
    } else if (days <= 45) {
      deadlinePts = 12;
      deadlineDetail = `Due in ${days} day(s)`;
    } else {
      deadlinePts = 8;
      deadlineDetail = `Due in ${days} day(s)`;
    }
  }

  const score = Math.min(100, relevancePts + readinessPts + effortPts + deadlinePts);

  return {
    score,
    factors: [
      {
        label: "Gap relevance",
        score: relevancePts,
        max: 40,
        detail: `${relevantToGaps} gap skill(s) matched`,
      },
      {
        label: "Readiness",
        score: readinessPts,
        max: 25,
        detail: `Avg level L${avgLevel.toFixed(1)}`,
      },
      {
        label: "Effort fit",
        score: effortPts,
        max: 20,
        detail: `${opp.estHours}h est. vs ${Math.round(monthCapacity)}h/mo`,
      },
      {
        label: "Timing",
        score: deadlinePts,
        max: 15,
        detail: deadlineDetail,
      },
    ],
  };
}
