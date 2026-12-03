import { z } from "zod";
import { BlueprintSkillSchema, RoleBlueprintSchema } from "@/lib/types/schemas";

export type TypedErrorCode =
  | "VALIDATION"
  | "RATE_LIMITED"
  | "AI_UNAVAILABLE"
  | "AI_BAD_OUTPUT"
  | "UPSTREAM_FAILED"
  | "NOT_FOUND"
  | "STORAGE_FAILED"
  | "OFFLINE";

export const INPUT_LIMITS = {
  jdText: 12_000,
  chatMessage: 2_000,
  answerText: 4_000,
  contextPackBytes: 24 * 1024,
} as const;

export const AiTaskIdSchema = z.enum([
  "taste_test_grade",
  "direction_narrative",
  "custom_blueprint",
  "roadmap_enrich",
  "checkpoint_generate",
  "checkpoint_grade",
  "project_briefs",
  "repo_review",
  "resume_compose",
  "linkedin_kit",
  "jd_xray",
  "interview_next",
  "interview_score",
  "debrief",
  "next_move_explain",
  "weekly_review_summary",
  "agent_chat",
]);

export type AiTaskId = z.infer<typeof AiTaskIdSchema>;

export const TasteTestGradeOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  summary: z.string().min(10),
  criteria: z
    .array(
      z.object({
        criterion: z.string(),
        score: z.number().min(0).max(10),
        maxScore: z.number().min(1).max(10),
        evidenceQuote: z.string(),
        improvement: z.string(),
      })
    )
    .min(1),
  because: z.array(z.string()).default([]),
});

export const DirectionNarrativeOutputSchema = z.object({
  summary: z.string().min(10),
  roleInsights: z
    .array(
      z.object({
        roleId: z.string(),
        personalizedNote: z.string(),
      })
    )
    .min(1),
  because: z.array(z.string()).default([]),
});

export const CustomBlueprintOutputSchema = RoleBlueprintSchema.extend({
  skills: z.array(BlueprintSkillSchema).min(5).max(24),
  interviewTopics: z.array(z.string()).min(4),
});

export const RoadmapEnrichOutputSchema = z.object({
  milestones: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        acceptanceCriteria: z.string(),
      })
    )
    .min(1),
  because: z.array(z.string()).default([]),
});

export const CheckpointGenerateOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(["mcq", "short"]),
        prompt: z.string(),
        options: z.array(z.string()).optional(),
        correctOptionIndex: z.number().int().min(0).max(3).optional(),
        rubric: z.string().optional(),
      })
    )
    .length(5),
});

export const CheckpointGradeOutputSchema = z.object({
  shortAnswers: z
    .array(
      z.object({
        questionId: z.string(),
        score: z.number().min(0).max(10),
        maxScore: z.number().min(1).max(10),
        evidenceQuote: z.string(),
        improvement: z.string(),
      })
    )
    .min(1),
});

export const ProjectBriefsOutputSchema = z.object({
  briefs: z
    .array(
      z.object({
        title: z.string(),
        summary: z.string(),
        skillIds: z.array(z.string()).min(1),
        mvpScope: z.string(),
        standardScope: z.string(),
        stretchScope: z.string(),
        steps: z.array(z.object({ label: z.string(), acceptance: z.string() })).min(3),
      })
    )
    .length(3),
  because: z.array(z.string()).default([]),
});

export const RepoReviewOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  summary: z.string(),
  supportedSkillIds: z.array(z.string()),
  criteria: z
    .array(
      z.object({
        criterion: z.string(),
        score: z.number().min(0).max(100),
        maxScore: z.number().min(1).max(100),
        evidenceQuote: z.string(),
        improvement: z.string(),
      })
    )
    .min(3),
  because: z.array(z.string()).default([]),
});

export const ResumeComposeOutputSchema = z.object({
  headline: z.string(),
  bullets: z
    .array(
      z.object({
        proofId: z.string(),
        title: z.string(),
        bullet: z.string(),
        missingMetricQuestion: z.string().optional(),
      })
    )
    .min(1),
  because: z.array(z.string()).default([]),
});

export const LinkedinKitOutputSchema = z.object({
  headlines: z.array(z.string()).length(3),
  about: z.string().min(40),
  projectBullets: z.array(z.object({ title: z.string(), bullet: z.string() })),
  featuredSuggestions: z.array(z.string()).min(1),
  because: z.array(z.string()).default([]),
});

export const JdXrayOutputSchema = z.object({
  title: z.string(),
  seniority: z.string(),
  mustHaveSkills: z.array(z.string()),
  niceToHaveSkills: z.array(z.string()),
  eligibility: z.string(),
  redFlags: z.array(z.string()),
});

export const InterviewNextOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string(),
        source: z.enum(["project", "fundamental", "behavioural"]),
        question: z.string(),
        targetSkillId: z.string().optional(),
      })
    )
    .min(3)
    .max(8),
  because: z.array(z.string()).default([]),
});

export const InterviewScoreOutputSchema = z.object({
  clarity: z.number().min(0).max(10),
  depth: z.number().min(0).max(10),
  correctness: z.number().min(0).max(10),
  evidence: z.number().min(0).max(10),
  evidenceQuote: z.string(),
  feedback: z.string(),
  weakSkillId: z.string().optional(),
});

export const DebriefOutputSchema = z.object({
  lessons: z.array(z.string()).min(1),
  proposedActions: z
    .array(
      z.object({
        title: z.string(),
        skillIds: z.array(z.string()),
        estHours: z.number().min(1).max(40),
      })
    )
    .min(1),
  because: z.array(z.string()).default([]),
});

export const NextMoveExplainOutputSchema = z.object({
  rationale: z.string().min(10),
  because: z.array(z.string()).default([]),
});

export const WeeklyReviewSummaryOutputSchema = z.object({
  summary: z.string().min(15),
  nextWeekFocus: z.string(),
  because: z.array(z.string()).default([]),
});

export const AgentActionProposalSchema = z.object({
  id: z.string(),
  type: z.enum(["add_milestone", "draft_proof", "add_opportunity", "create_application", "replan"]),
  title: z.string(),
  rationale: z.string(),
  because: z.array(z.string()).default([]),
  payload: z.record(z.unknown()),
});

export const AgentChatOutputSchema = z.object({
  reply: z.string().min(1),
  because: z.array(z.string()).default([]),
  actions: z.array(AgentActionProposalSchema).default([]),
});
