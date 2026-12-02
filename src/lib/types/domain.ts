export type SkillCategory = "core" | "supporting" | "bonus";

export type ProofType =
  | "lesson"
  | "checkpoint"
  | "project"
  | "contribution"
  | "competition"
  | "certificate"
  | "interview_practice"
  | "application_outcome"
  | "taste_test"
  | "work";

export type VerificationStatus = "self" | "ai_checked" | "link_present";

export type SkillLevel = 0 | 1 | 2 | 3 | 4;

export type ModuleName =
  | "discover"
  | "roadmap"
  | "learn"
  | "build"
  | "opportunities"
  | "identity"
  | "jobs"
  | "agent"
  | "today"
  | "ledger"
  | "settings";

export interface TaxonomySkill {
  id: string;
  name: string;
  family: string;
  description: string;
}

export interface BlueprintSkill {
  skillId: string;
  name: string;
  category: SkillCategory;
  weight: number; // 1 to 5
  requiredLevel: 1 | 2 | 3 | 4;
  prerequisites: string[];
  estHoursToRequired: number;
  resources: string[]; // resource IDs
}

export interface TasteTestRubricItem {
  criterion: string;
  maxScore: number;
  description: string;
}

export interface TasteTestSpec {
  id: string;
  title: string;
  durationMinutes: number;
  instructions: string;
  artifactPrompt: string;
  contextSnippet: string;
  rubric: TasteTestRubricItem[];
}

export interface BlueprintProjectIdea {
  title: string;
  summary: string;
  skillIds: string[];
  estHours: number;
}

export interface RoleBlueprint {
  id: string;
  name: string;
  family: "frontend" | "backend" | "data" | "ml" | "security" | "cloud" | "mobile" | "design" | "qa" | "fullstack";
  summary: string;
  dayInTheLife: string[];
  typicalTitles: string[];
  searchKeywords: string[];
  skills: BlueprintSkill[];
  projectIdeas: BlueprintProjectIdea[];
  tasteTest?: TasteTestSpec;
  interviewTopics: string[];
  isAiGenerated?: boolean;
}

export interface ResourceItem {
  id: string;
  title: string;
  provider: string;
  url: string;
  type: "docs" | "course" | "interactive" | "video" | "article";
  cost: "free" | "low" | "paid";
  level: "beginner" | "intermediate" | "advanced";
  hours: number;
  skillIds: string[];
}

export interface CuratedOpportunity {
  id: string;
  title: string;
  organizer: string;
  category: "hackathon" | "competition" | "opensource" | "scholarship" | "workshop";
  url: string;
  typicalWindow: string;
  eligibility: string;
  skillIds: string[];
  estHours: number;
  cost: "free" | "low" | "paid";
  lastReviewed: string;
  summary: string;
}

export interface StudentProfile {
  id: "primary";
  name: string;
  degree: string;
  year: string;
  institution?: string;
  subjectsEnjoyed: string[];
  interestsVector: Record<string, number>;
  scenarioAnswers: Record<string, string>;
  constraints: {
    hoursPerWeek: number;
    budget: "free" | "low" | "flexible";
    location: string;
    openToRelocation: boolean;
    targetDate: string; // YYYY-MM-DD
  };
  createdAt: string;
  isSample?: boolean;
}

export interface CareerGoal {
  id: string;
  roleId: string;
  isPrimary: boolean;
  targetDate: string;
  status: "active" | "backup" | "archived";
  customBlueprint?: RoleBlueprint;
  createdAt: string;
  isSample?: boolean;
}

export interface SkillClaim {
  skillId: string;
  source: string;
  createdAt: string;
  isSample?: boolean;
}

export interface ProofAiReview {
  summary: string;
  score?: number;
  criteria?: Array<{ criterion: string; score: number; maxScore: number; evidenceQuote?: string; improvement: string }>;
  disputeNote?: string;
  checkedAt: string;
}

export interface Proof {
  id: string;
  type: ProofType;
  title: string;
  description: string;
  skillIds: string[];
  evidenceLinks: string[];
  artifactText: string;
  verification: VerificationStatus;
  score?: number;
  aiReview?: ProofAiReview;
  sourceModule: ModuleName;
  createdAt: string;
  isSample?: boolean;
}

export interface RoadmapLeg {
  id: string;
  roleId: string;
  order: number;
  title: string;
  startDate: string;
  endDate: string;
  status: "upcoming" | "active" | "completed";
  isSample?: boolean;
}

export interface RoadmapMilestone {
  id: string;
  legId: string;
  title: string;
  description: string;
  skillIds: string[];
  requiredProofType: ProofType;
  acceptanceCriteria: string;
  estHours: number;
  dueDate: string;
  status: "pending" | "in_progress" | "done";
  proofId?: string;
  isSample?: boolean;
}

export interface ProjectChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ProjectJournalEntry {
  id: string;
  date: string;
  note: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  summary: string;
  scope: "MVP" | "Standard" | "Stretch";
  status: "planning" | "building" | "reviewed" | "completed";
  skillIds: string[];
  checklist: ProjectChecklistItem[];
  journal: ProjectJournalEntry[];
  repoUrl: string;
  liveUrl: string;
  reviewIds: string[];
  caseStudyMarkdown?: string;
  createdAt: string;
  isSample?: boolean;
}

export interface OpportunityRecord {
  id: string;
  source: "curated" | "user" | "live";
  title: string;
  organizer: string;
  category: "hackathon" | "competition" | "opensource" | "scholarship" | "workshop";
  url: string;
  typicalWindow: string;
  deadline?: string;
  eligibility: string;
  skillIds: string[];
  estHours: number;
  cost: "free" | "low" | "paid";
  status: "radar" | "watchlist" | "completed";
  outcomeNote?: string;
  proofId?: string;
  isSample?: boolean;
}

export type ApplicationStage =
  | "Saved"
  | "Applied"
  | "Online Assessment"
  | "Interview"
  | "Offer"
  | "Closed";

export interface JdXrayResult {
  title: string;
  seniority: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  eligibility: string;
  redFlags: string[];
  fitLabel: "Ready" | "Stretch" | "Not Yet";
  matchedSkillIds: string[];
  missingSkillIds: string[];
  bridgePlan: Array<{ skillId: string; targetLevel: number; estHours: number; reason: string }>;
}

export interface ApplicationRecord {
  id: string;
  company: string;
  roleTitle: string;
  url?: string;
  stage: ApplicationStage;
  updatedAt: string;
  followUpDate?: string;
  jdText: string;
  xrayJson?: JdXrayResult;
  stageHistory: Array<{ stage: ApplicationStage; ts: string; note?: string }>;
  debriefJson?: {
    whatHappened: string;
    hardestPart: string;
    feedbackReceived: string;
    lessons: string[];
    proposedActions: Array<{ title: string; skillIds: string[]; estHours: number }>;
  };
  isSample?: boolean;
}

export interface InterviewQuestionItem {
  id: string;
  source: "project" | "fundamental" | "behavioural";
  question: string;
  targetSkillId?: string;
  answer?: string;
  scores?: { clarity: number; depth: number; correctness: number; evidence: number };
  feedback?: string;
}

export interface InterviewSession {
  id: string;
  roleId: string;
  questions: InterviewQuestionItem[];
  overallScore?: number;
  status: "active" | "completed";
  proofId?: string;
  createdAt: string;
  isSample?: boolean;
}

export interface AgentActionProposal {
  id: string;
  type: "add_milestone" | "draft_proof" | "add_opportunity" | "create_application" | "replan";
  title: string;
  rationale: string;
  because: string[];
  payload: Record<string, unknown>;
  applied?: boolean;
  dismissed?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  because?: string[];
  actions?: AgentActionProposal[];
  ts: string;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  isSample?: boolean;
}

export interface WeeklyReview {
  id: string;
  weekOf: string;
  shippedProofIds: string[];
  unloggedWork: string;
  blockers: string;
  hoursLogged: number;
  summary: string;
  createdAt: string;
}

export interface AppEvent {
  id?: number;
  ts: string;
  module: ModuleName;
  kind: string;
  payload: Record<string, unknown>;
}

export interface CheckpointQuestion {
  id: string;
  kind: "mcq" | "short";
  prompt: string;
  options?: string[];
  correctOptionIndex?: number;
  rubric?: string;
}

export interface CheckpointCacheItem {
  key: string; // `${skillId}:${level}`
  skillId: string;
  level: number;
  questions: CheckpointQuestion[];
  createdAt: string;
}

export interface AppSettings {
  id: "primary";
  aiConsentAccepted: boolean;
  sampleModeActive: boolean;
  schemaVersion: number;
  resumeSelectedProofIds?: string[];
  resumeCustomMetrics?: Record<string, string>;
}
