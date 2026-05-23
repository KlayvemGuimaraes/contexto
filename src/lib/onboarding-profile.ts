import type { AnalysisInput } from "./analysis";
import type { CertificationInput, ProjectIdeasInput, PublicProfileInput } from "./career-tools";

export type OnboardingSectionId =
  | "profile"
  | "linkedin"
  | "github"
  | "portfolio"
  | "career"
  | "preferences"
  | "finish";

export type OnboardingSectionStatus = "empty" | "progress" | "complete";

export type OnboardingProfile = AnalysisInput & {
  seniority: string;
  targetRole: string;
  targetArea: string;
  currentStack: string;
  careerGoal: string;
  weeklyHours: string;
  budget: string;
  portfolioGoal: string;
};

export const emptyOnboardingProfile: OnboardingProfile = {
  resume: "",
  linkedinUrl: "",
  linkedinContext: "",
  githubUrl: "",
  githubContext: "",
  portfolioUrl: "",
  portfolioContext: "",
  jobDescription: "",
  seniority: "",
  targetRole: "",
  targetArea: "",
  currentStack: "",
  careerGoal: "",
  weeklyHours: "",
  budget: "",
  portfolioGoal: "",
};

export const onboardingSections: Array<{
  id: OnboardingSectionId;
  label: string;
  eyebrow: string;
}> = [
  { id: "profile", label: "Perfil", eyebrow: "Base" },
  { id: "linkedin", label: "LinkedIn", eyebrow: "Narrativa" },
  { id: "github", label: "GitHub", eyebrow: "Prova" },
  { id: "portfolio", label: "Portfolio", eyebrow: "Cases" },
  { id: "career", label: "Carreira", eyebrow: "Rumo" },
  { id: "preferences", label: "Preferencias", eyebrow: "Plano" },
  { id: "finish", label: "Finalizar", eyebrow: "Perfil" },
];

export function normalizeOnboardingProfile(value: unknown): OnboardingProfile {
  if (!isRecord(value)) {
    return emptyOnboardingProfile;
  }

  return {
    resume: normalizeInputField(value.resume),
    linkedinUrl: normalizeInputField(value.linkedinUrl),
    linkedinContext: normalizeInputField(value.linkedinContext ?? value.linkedin),
    githubUrl: normalizeInputField(value.githubUrl),
    githubContext: normalizeInputField(value.githubContext ?? value.github),
    portfolioUrl: normalizeInputField(value.portfolioUrl),
    portfolioContext: normalizeInputField(value.portfolioContext ?? value.portfolio),
    jobDescription: normalizeInputField(value.jobDescription),
    seniority: normalizeInputField(value.seniority),
    targetRole: normalizeInputField(value.targetRole),
    targetArea: normalizeInputField(value.targetArea),
    currentStack: normalizeInputField(value.currentStack),
    careerGoal: normalizeInputField(value.careerGoal),
    weeklyHours: normalizeInputField(value.weeklyHours),
    budget: normalizeInputField(value.budget),
    portfolioGoal: normalizeInputField(value.portfolioGoal),
  };
}

export function profileToAnalysisInput(profile: OnboardingProfile): AnalysisInput {
  return {
    resume: profile.resume,
    linkedinUrl: profile.linkedinUrl,
    linkedinContext: profile.linkedinContext,
    githubUrl: profile.githubUrl,
    githubContext: profile.githubContext,
    portfolioUrl: profile.portfolioUrl,
    portfolioContext: profile.portfolioContext,
    jobDescription: profile.jobDescription,
  };
}

export function profileToLinkedinInput(profile: OnboardingProfile): PublicProfileInput {
  return {
    url: profile.linkedinUrl,
    context: profile.linkedinContext,
    targetRole: profile.targetRole,
  };
}

export function profileToGithubInput(profile: OnboardingProfile): PublicProfileInput {
  return {
    url: profile.githubUrl,
    context: profile.githubContext,
    targetRole: profile.targetRole,
  };
}

export function profileToCertificationInput(profile: OnboardingProfile): CertificationInput {
  return {
    seniority: profile.seniority,
    targetArea: profile.targetArea,
    currentStack: profile.currentStack,
    careerGoal: profile.careerGoal,
    weeklyHours: profile.weeklyHours,
    budget: profile.budget,
  };
}

export function profileToProjectIdeasInput(profile: OnboardingProfile): ProjectIdeasInput {
  return {
    seniority: profile.seniority,
    targetRole: profile.targetRole,
    stack: profile.currentStack,
    weeklyHours: profile.weeklyHours,
    portfolioGoal: profile.portfolioGoal,
  };
}

export function getOnboardingSectionStatus(
  profile: OnboardingProfile,
  section: OnboardingSectionId,
): OnboardingSectionStatus {
  const checks: Record<OnboardingSectionId, string[]> = {
    profile: [profile.targetRole, profile.targetArea, profile.seniority],
    linkedin: [profile.linkedinUrl, profile.linkedinContext],
    github: [profile.githubUrl, profile.githubContext],
    portfolio: [profile.portfolioUrl, profile.portfolioContext],
    career: [profile.currentStack, profile.careerGoal],
    preferences: [profile.weeklyHours, profile.budget, profile.portfolioGoal],
    finish: [profile.targetRole, profile.targetArea, profile.seniority, profile.currentStack],
  };

  const values = checks[section].map((value) => value.trim());
  const filled = values.filter(Boolean).length;

  if (filled === 0) {
    return "empty";
  }

  return filled === values.length ? "complete" : "progress";
}

export function isOnboardingProfileReady(profile: OnboardingProfile): boolean {
  return onboardingSections
    .filter((section) => section.id !== "finish")
    .every((section) => getOnboardingSectionStatus(profile, section.id) === "complete");
}

export function getCertificationProfileMissingFields(profile: OnboardingProfile): string[] {
  return missingFields([
    ["senioridade", profile.seniority],
    ["area tech", profile.targetArea],
    ["objetivo de carreira", profile.careerGoal],
  ]);
}

export function getProjectProfileMissingFields(profile: OnboardingProfile): string[] {
  return missingFields([
    ["cargo alvo", profile.targetRole],
    ["stack atual", profile.currentStack],
  ]);
}

function missingFields(fields: Array<[string, string]>): string[] {
  return fields.filter(([, value]) => !value.trim()).map(([label]) => label);
}

function normalizeInputField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
