import type {
  BlueprintSkill,
  ProofType,
  RoadmapLeg,
  RoadmapMilestone,
  RoleBlueprint,
} from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";

export interface RoadmapConstraints {
  hoursPerWeek: number;
  targetDate: string; // YYYY-MM-DD
  coreOnly?: boolean;
}

export interface RealityCheckReport {
  isFeasible: boolean;
  totalRequiredHours: number;
  availableHours: number;
  weeklyCapacity: number;
  weeksNeeded: number;
  weeksAvailable: number;
  recommendedTargetDate: string;
  recommendedHoursPerWeek: number;
  coreOnlyHours: number;
}

export interface GeneratedRoadmap {
  legs: RoadmapLeg[];
  milestones: RoadmapMilestone[];
  realityCheck: RealityCheckReport;
}

function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

/**
 * Topologically sorts gap skills so prerequisites come first, breaking ties by category & weight.
 */
function topoSortSkills(skills: BlueprintSkill[]): BlueprintSkill[] {
  const byId = new Map(skills.map((s) => [s.skillId, s]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const s of skills) {
    inDegree.set(s.skillId, 0);
    dependents.set(s.skillId, []);
  }

  for (const s of skills) {
    for (const pre of s.prerequisites) {
      if (byId.has(pre)) {
        inDegree.set(s.skillId, (inDegree.get(s.skillId) ?? 0) + 1);
        dependents.get(pre)!.push(s.skillId);
      }
    }
  }

  const catRank = (c: BlueprintSkill["category"]) => (c === "core" ? 0 : c === "supporting" ? 1 : 2);
  const scoreSort = (a: BlueprintSkill, b: BlueprintSkill) => {
    const catDiff = catRank(a.category) - catRank(b.category);
    if (catDiff !== 0) return catDiff;
    return b.weight - a.weight;
  };

  const ready = skills.filter((s) => (inDegree.get(s.skillId) ?? 0) === 0).sort(scoreSort);
  const result: BlueprintSkill[] = [];
  const visited = new Set<string>();

  while (ready.length > 0) {
    const next = ready.shift()!;
    if (visited.has(next.skillId)) continue;
    visited.add(next.skillId);
    result.push(next);

    for (const depId of dependents.get(next.skillId) ?? []) {
      const deg = (inDegree.get(depId) ?? 1) - 1;
      inDegree.set(depId, deg);
      if (deg <= 0 && !visited.has(depId)) {
        ready.push(byId.get(depId)!);
        ready.sort(scoreSort);
      }
    }
  }

  // Fallback for any cycle in malformed blueprints
  for (const s of [...skills].sort(scoreSort)) {
    if (!visited.has(s.skillId)) result.push(s);
  }
  return result;
}

/**
 * Deterministic Roadmap Scheduler:
 * - Capacity per week = hoursPerWeek * 0.8 (buffer for friction/revision).
 * - Groups milestones into 4-week legs; every leg ends with a proof gate (checkpoint or project).
 */
export function generateRoadmap(
  blueprint: RoleBlueprint,
  skillStates: Record<string, SkillLevelState>,
  constraints: RoadmapConstraints,
  nowDate = new Date()
): GeneratedRoadmap {
  const weeklyCapacity = Math.max(1, constraints.hoursPerWeek * 0.8);
  const filteredSkills = constraints.coreOnly
    ? blueprint.skills.filter((s) => s.category === "core")
    : blueprint.skills;

  const coreOnlyHours = blueprint.skills
    .filter((s) => s.category === "core")
    .reduce((acc, s) => {
      const cur = skillStates[s.skillId]?.level ?? 0;
      const gap = Math.max(0, s.requiredLevel - cur);
      return acc + (gap === 0 ? 0 : Math.max(1, Math.round((s.estHoursToRequired * gap) / s.requiredLevel)));
    }, 0);

  const gapSkills = filteredSkills.filter((s) => (skillStates[s.skillId]?.level ?? 0) < s.requiredLevel);
  const sortedSkills = topoSortSkills(gapSkills);

  // Build candidate skill milestones + compute hours
  const rawItems = sortedSkills.map((skill) => {
    const current = skillStates[skill.skillId]?.level ?? 0;
    const gap = Math.max(1, skill.requiredLevel - current);
    const estHours = Math.max(2, Math.round((skill.estHoursToRequired * gap) / skill.requiredLevel));
    const requiredProofType: ProofType = skill.requiredLevel >= 3 ? "project" : "checkpoint";
    return {
      skill,
      estHours,
      requiredProofType,
      title:
        requiredProofType === "project"
          ? `Apply ${skill.name} in a real build`
          : `Learn & pass ${skill.name} checkpoint`,
      description: `Raise ${skill.name} from L${current} to L${skill.requiredLevel} (${skill.category} skill).`,
      acceptanceCriteria:
        requiredProofType === "project"
          ? `Ship a linked artifact or reviewed project demonstrating ${skill.name} (L3).`
          : `Log a 20+ word learning note and pass the ${skill.name} checkpoint at 70%+ (L2).`,
    };
  });

  const legHoursCapacity = Math.max(4, weeklyCapacity * 4);
  const legs: RoadmapLeg[] = [];
  const milestones: RoadmapMilestone[] = [];

  let currentLegOrder = 1;
  let currentLegHours = 0;
  let currentLegMilestones: typeof rawItems = [];

  const flushLeg = (isFinal: boolean) => {
    if (currentLegMilestones.length === 0) return;
    const legId = `leg-${blueprint.id}-${currentLegOrder}`;
    const startDays = (currentLegOrder - 1) * 28;
    const endDays = currentLegOrder * 28;

    legs.push({
      id: legId,
      roleId: blueprint.id,
      order: currentLegOrder,
      title: `Leg ${currentLegOrder}: ${currentLegMilestones[0].skill.name}${
        currentLegMilestones.length > 1 ? ` + ${currentLegMilestones.length - 1} more` : ""
      }`,
      startDate: addDaysIso(nowDate, startDays),
      endDate: addDaysIso(nowDate, endDays),
      status: currentLegOrder === 1 ? "active" : "upcoming",
    });

    let runningHours = 0;
    const totalLegHours = Math.max(1, currentLegMilestones.reduce((a, m) => a + m.estHours, 0));

    currentLegMilestones.forEach((item, idx) => {
      runningHours += item.estHours;
      const offsetDays = startDays + Math.max(3, Math.round((runningHours / totalLegHours) * 24));
      milestones.push({
        id: `ms-${blueprint.id}-${currentLegOrder}-${idx + 1}`,
        legId,
        title: item.title,
        description: item.description,
        skillIds: [item.skill.skillId],
        requiredProofType: item.requiredProofType,
        acceptanceCriteria: item.acceptanceCriteria,
        estHours: item.estHours,
        dueDate: addDaysIso(nowDate, offsetDays),
        status: currentLegOrder === 1 && idx === 0 ? "in_progress" : "pending",
      });
    });

    // Guarantee every leg ends with a proof gate (project or checkpoint)
    const gateSkills = currentLegMilestones.map((m) => m.skill.skillId);
    const hasProjectGate = currentLegMilestones.some((m) => m.requiredProofType === "project");
    const gateType: ProofType = isFinal || hasProjectGate ? "project" : "checkpoint";
    milestones.push({
      id: `ms-${blueprint.id}-${currentLegOrder}-gate`,
      legId,
      title: `Leg ${currentLegOrder} Proof Gate: ${gateType === "project" ? "Mini-Build" : "Verification Checkpoint"}`,
      description: `Synthesize ${currentLegMilestones.map((m) => m.skill.name).join(", ")} into one verifiable proof before advancing.`,
      skillIds: gateSkills,
      requiredProofType: gateType,
      acceptanceCriteria:
        gateType === "project"
          ? "Attach a live repo or reviewed artifact proof covering this leg's skills."
          : "Pass a verification checkpoint (70%+) or attach a reviewed exercise proof.",
      estHours: 3,
      dueDate: addDaysIso(nowDate, endDays),
      status: "pending",
    });

    currentLegOrder += 1;
    currentLegHours = 0;
    currentLegMilestones = [];
  };

  for (const item of rawItems) {
    if (currentLegMilestones.length > 0 && currentLegHours + item.estHours > legHoursCapacity) {
      flushLeg(false);
    }
    currentLegMilestones.push(item);
    currentLegHours += item.estHours;
  }
  flushLeg(true);

  const totalRequiredHours = milestones.reduce((acc, m) => acc + m.estHours, 0);
  const targetMs = new Date(constraints.targetDate).getTime();
  const daysAvailable = Math.max(7, Math.ceil((targetMs - nowDate.getTime()) / 86400000));
  const weeksAvailable = Math.max(1, Math.round((daysAvailable / 7) * 10) / 10);
  const availableHours = Math.round(weeksAvailable * weeklyCapacity * 10) / 10;
  const weeksNeeded = Math.ceil(totalRequiredHours / weeklyCapacity);

  const isFeasible = totalRequiredHours <= availableHours;
  const recommendedTargetDate = addDaysIso(nowDate, Math.max(14, weeksNeeded * 7));
  const recommendedHoursPerWeek = Math.min(
    45,
    Math.max(
      constraints.hoursPerWeek + 1,
      Math.ceil(totalRequiredHours / Math.max(1, weeksAvailable) / 0.8)
    )
  );

  return {
    legs,
    milestones,
    realityCheck: {
      isFeasible,
      totalRequiredHours,
      availableHours,
      weeklyCapacity,
      weeksNeeded,
      weeksAvailable,
      recommendedTargetDate,
      recommendedHoursPerWeek,
      coreOnlyHours,
    },
  };
}

export interface RoadmapDiff {
  added: RoadmapMilestone[];
  removed: RoadmapMilestone[];
  moved: Array<{ milestone: RoadmapMilestone; previousDueDate: string }>;
  keptDoneCount: number;
  summary: string;
}

export function diffRoadmap(
  oldMilestones: RoadmapMilestone[],
  newMilestones: RoadmapMilestone[]
): RoadmapDiff {
  const oldByTitle = new Map(oldMilestones.map((m) => [m.title.toLowerCase(), m]));
  const newByTitle = new Map(newMilestones.map((m) => [m.title.toLowerCase(), m]));

  const added = newMilestones.filter((m) => !oldByTitle.has(m.title.toLowerCase()));
  const removed = oldMilestones.filter((m) => !newByTitle.has(m.title.toLowerCase()));
  const moved: Array<{ milestone: RoadmapMilestone; previousDueDate: string }> = [];

  for (const m of newMilestones) {
    const prev = oldByTitle.get(m.title.toLowerCase());
    if (prev && prev.dueDate !== m.dueDate) {
      moved.push({ milestone: m, previousDueDate: prev.dueDate });
    }
  }

  const keptDoneCount = oldMilestones.filter((m) => m.status === "done").length;
  const summary = `Added ${added.length}, removed ${removed.length}, rescheduled ${moved.length} milestone(s); preserved ${keptDoneCount} completed milestone(s).`;

  return { added, removed, moved, keptDoneCount, summary };
}
