import skillsRaw from "@data/skills.json";
import resourcesRaw from "@data/resources.json";
import opportunitiesRaw from "@data/opportunities.json";
import frontendRaw from "@data/blueprints/frontend-developer.json";
import backendRaw from "@data/blueprints/backend-developer.json";
import dataAnalystRaw from "@data/blueprints/data-analyst.json";
import fullStackRaw from "@data/blueprints/full-stack-developer.json";
import mlRaw from "@data/blueprints/ml-engineer.json";
import cloudRaw from "@data/blueprints/cloud-devops-engineer.json";
import securityRaw from "@data/blueprints/cybersecurity-analyst.json";
import mobileRaw from "@data/blueprints/mobile-app-developer.json";
import designRaw from "@data/blueprints/ui-ux-designer.json";
import qaRaw from "@data/blueprints/qa-test-engineer.json";

import type {
  CuratedOpportunity,
  ResourceItem,
  RoleBlueprint,
  TaxonomySkill,
} from "@/lib/types/domain";
import {
  CuratedOpportunitySchema,
  ResourceItemSchema,
  RoleBlueprintSchema,
  TaxonomySkillSchema,
} from "@/lib/types/schemas";
import { z } from "zod";

export const SKILLS: TaxonomySkill[] = z.array(TaxonomySkillSchema).parse(skillsRaw);
export const RESOURCES: ResourceItem[] = z.array(ResourceItemSchema).parse(resourcesRaw);
export const CURATED_OPPORTUNITIES: CuratedOpportunity[] = z
  .array(CuratedOpportunitySchema)
  .parse(opportunitiesRaw);

const rawBlueprints = [
  frontendRaw,
  backendRaw,
  dataAnalystRaw,
  fullStackRaw,
  mlRaw,
  cloudRaw,
  securityRaw,
  mobileRaw,
  designRaw,
  qaRaw,
];

export const BLUEPRINTS: RoleBlueprint[] = rawBlueprints.map((bp) =>
  RoleBlueprintSchema.parse(bp)
);

export const PRIMARY_P0_ROLE_IDS = [
  "frontend-developer",
  "backend-developer",
  "data-analyst",
] as const;

export const SKILL_MAP = new Map<string, TaxonomySkill>(SKILLS.map((s) => [s.id, s]));
export const RESOURCE_MAP = new Map<string, ResourceItem>(RESOURCES.map((r) => [r.id, r]));
export const BLUEPRINT_MAP = new Map<string, RoleBlueprint>(BLUEPRINTS.map((b) => [b.id, b]));

export function getBlueprint(roleId: string, customBlueprint?: RoleBlueprint): RoleBlueprint | undefined {
  if (customBlueprint && customBlueprint.id === roleId) return customBlueprint;
  return BLUEPRINT_MAP.get(roleId);
}

export function getSkillName(skillId: string): string {
  return SKILL_MAP.get(skillId)?.name ?? skillId;
}

export function getResourcesForSkill(
  skillId: string,
  budget: "free" | "low" | "flexible" = "flexible"
): ResourceItem[] {
  const allowedCosts =
    budget === "free" ? ["free"] : budget === "low" ? ["free", "low"] : ["free", "low", "paid"];
  return RESOURCES.filter(
    (r) => r.skillIds.includes(skillId) && allowedCosts.includes(r.cost)
  );
}

export function buildHonestSearchLinks(skillName: string) {
  const q = encodeURIComponent(`${skillName} beginner tutorial`);
  return [
    {
      label: `Search for this on YouTube`,
      url: `https://www.youtube.com/results?search_query=${q}`,
      kind: "Search for this" as const,
    },
    {
      label: `Search for this on Google`,
      url: `https://www.google.com/search?q=${q}`,
      kind: "Search for this" as const,
    },
  ];
}
