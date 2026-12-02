import { z } from "zod";

export const SkillCategorySchema = z.enum(["core", "supporting", "bonus"]);

export const ProofTypeSchema = z.enum([
  "lesson",
  "checkpoint",
  "project",
  "contribution",
  "competition",
  "certificate",
  "interview_practice",
  "application_outcome",
  "taste_test",
  "work",
]);

export const VerificationStatusSchema = z.enum(["self", "ai_checked", "link_present"]);

export const TaxonomySkillSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  family: z.string().min(1),
  description: z.string().min(1),
});

export const BlueprintSkillSchema = z.object({
  skillId: z.string().min(1),
  name: z.string().min(1),
  category: SkillCategorySchema,
  weight: z.number().int().min(1).max(5),
  requiredLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  prerequisites: z.array(z.string()),
  estHoursToRequired: z.number().min(1).max(200),
  resources: z.array(z.string()),
});

export const TasteTestSpecSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  durationMinutes: z.number().min(3).max(30),
  instructions: z.string().min(10),
  artifactPrompt: z.string().min(10),
  contextSnippet: z.string().min(10),
  rubric: z
    .array(
      z.object({
        criterion: z.string().min(1),
        maxScore: z.number().min(1).max(10),
        description: z.string().min(1),
      })
    )
    .min(2),
});

export const RoleBlueprintSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  family: z.enum([
    "frontend",
    "backend",
    "data",
    "ml",
    "security",
    "cloud",
    "mobile",
    "design",
    "qa",
    "fullstack",
  ]),
  summary: z.string().min(20),
  dayInTheLife: z.array(z.string()).min(3),
  typicalTitles: z.array(z.string()).min(2),
  searchKeywords: z.array(z.string()).min(2),
  skills: z.array(BlueprintSkillSchema).min(10).max(24),
  projectIdeas: z
    .array(
      z.object({
        title: z.string().min(1),
        summary: z.string().min(10),
        skillIds: z.array(z.string()).min(1),
        estHours: z.number().min(2).max(100),
      })
    )
    .min(3),
  tasteTest: TasteTestSpecSchema.optional(),
  interviewTopics: z.array(z.string()).min(8),
  isAiGenerated: z.boolean().optional(),
});

export const ResourceItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  provider: z.string().min(1),
  url: z.string().url(),
  type: z.enum(["docs", "course", "interactive", "video", "article"]),
  cost: z.enum(["free", "low", "paid"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  hours: z.number().min(0.5).max(120),
  skillIds: z.array(z.string()).min(1),
});

export const CuratedOpportunitySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  organizer: z.string().min(1),
  category: z.enum(["hackathon", "competition", "opensource", "scholarship", "workshop"]),
  url: z.string().url(),
  typicalWindow: z.string().min(3),
  eligibility: z.string().min(3),
  skillIds: z.array(z.string()).min(1),
  estHours: z.number().min(1).max(200),
  cost: z.enum(["free", "low", "paid"]),
  lastReviewed: z.string().min(4),
  summary: z.string().min(10),
});

export const ExportBundleSchema = z.object({
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string().min(1),
  app: z.literal("CareerOS"),
  data: z.object({
    profile: z.array(z.record(z.unknown())),
    goals: z.array(z.record(z.unknown())),
    claims: z.array(z.record(z.unknown())),
    proofs: z.array(z.record(z.unknown())),
    roadmapLegs: z.array(z.record(z.unknown())),
    milestones: z.array(z.record(z.unknown())),
    projects: z.array(z.record(z.unknown())),
    opportunities: z.array(z.record(z.unknown())),
    applications: z.array(z.record(z.unknown())),
    interviewSessions: z.array(z.record(z.unknown())),
    chatThreads: z.array(z.record(z.unknown())),
    weeklyReviews: z.array(z.record(z.unknown())),
    events: z.array(z.record(z.unknown())),
    settings: z.array(z.record(z.unknown())),
  }),
});

export const GitHubRepoUrlRegex = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/;
