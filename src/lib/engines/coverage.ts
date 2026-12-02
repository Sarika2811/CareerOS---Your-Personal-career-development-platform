import type { RoleBlueprint, SkillCategory, SkillLevel } from "@/lib/types/domain";
import type { SkillLevelState } from "@/lib/engines/skillLevels";

export interface SkillCoverageRow {
  skillId: string;
  name: string;
  category: SkillCategory;
  weight: number;
  currentLevel: SkillLevel;
  requiredLevel: number;
  contributionRatio: number; // 0..1
  gapLevels: number;
  estHoursRemaining: number;
  claimedOnly: boolean;
}

export interface ProofCoverageReport {
  roleId: string;
  roleName: string;
  percentage: number; // 0..100 rounded to 1 decimal
  earnedWeight: number;
  totalWeight: number;
  breakdown: SkillCoverageRow[];
  missingEvidenceSkills: SkillCoverageRow[];
  weakestSkills: SkillCoverageRow[];
  disclaimer: string;
}

/**
 * Pure Proof Coverage formula:
 * sum(weight * min(currentLevel, requiredLevel) / requiredLevel) / sum(weight) * 100
 */
export function computeProofCoverage(
  skillStates: Record<string, SkillLevelState>,
  blueprint: RoleBlueprint
): ProofCoverageReport {
  let totalWeight = 0;
  let earnedWeight = 0;
  const breakdown: SkillCoverageRow[] = [];

  for (const skill of blueprint.skills) {
    const state = skillStates[skill.skillId];
    const currentLevel: SkillLevel = state?.level ?? 0;
    const capped = Math.min(currentLevel, skill.requiredLevel);
    const ratio = skill.requiredLevel > 0 ? capped / skill.requiredLevel : 0;

    totalWeight += skill.weight;
    earnedWeight += skill.weight * ratio;

    const gapLevels = Math.max(0, skill.requiredLevel - currentLevel);
    const estHoursRemaining =
      gapLevels === 0
        ? 0
        : Math.max(1, Math.round((skill.estHoursToRequired * gapLevels) / skill.requiredLevel));

    breakdown.push({
      skillId: skill.skillId,
      name: skill.name,
      category: skill.category,
      weight: skill.weight,
      currentLevel,
      requiredLevel: skill.requiredLevel,
      contributionRatio: ratio,
      gapLevels,
      estHoursRemaining,
      claimedOnly: Boolean(state?.claimedOnly && currentLevel === 0),
    });
  }

  const percentage = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 1000) / 10 : 0;

  const missingEvidenceSkills = breakdown.filter((r) => r.currentLevel === 0);
  const weakestSkills = [...breakdown]
    .filter((r) => r.gapLevels > 0)
    .sort((a, b) => b.weight * (1 - b.contributionRatio) - a.weight * (1 - a.contributionRatio));

  return {
    roleId: blueprint.id,
    roleName: blueprint.name,
    percentage,
    earnedWeight: Math.round(earnedWeight * 100) / 100,
    totalWeight,
    breakdown,
    missingEvidenceSkills,
    weakestSkills,
    disclaimer:
      "Proof Coverage measures verified evidence against this role blueprint, not hiring probability.",
  };
}
