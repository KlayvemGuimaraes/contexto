import { describe, expect, it } from "vitest";
import {
  emptyOnboardingProfile,
  getCertificationProfileMissingFields,
  getOnboardingSectionStatus,
  getProjectProfileMissingFields,
  isOnboardingProfileReady,
  normalizeOnboardingProfile,
  onboardingSections,
  profileToAnalysisInput,
  profileToCertificationInput,
  profileToGithubInput,
  profileToLinkedinInput,
  profileToProjectIdeasInput,
  type OnboardingProfile,
} from "./onboarding-profile";

const completeProfile: OnboardingProfile = {
  ...emptyOnboardingProfile,
  resume: "Frontend developer with React, TypeScript, APIs and product work.",
  linkedinUrl: " https://linkedin.com/in/demo ",
  linkedinContext: " LinkedIn headline, About, career story and featured achievements. ",
  githubUrl: "https://github.com/demo",
  githubContext: "Pinned repos, README, tests, stack and technical decisions.",
  portfolioUrl: "https://portfolio.dev",
  portfolioContext: "Case studies with problem, role, stack, result and screenshots.",
  seniority: "Junior",
  targetRole: "Frontend React Developer",
  targetArea: "Frontend",
  currentStack: "React, TypeScript, Node.js",
  careerGoal: "Conseguir uma vaga frontend com produto e boas práticas.",
  weeklyHours: "8 horas",
  budget: "ate 500 reais",
  portfolioGoal: "Provar UI, produto e consumo de APIs.",
  jobDescription: "React developer role requiring TypeScript, APIs, tests and product sense.",
};

describe("onboarding profile", () => {
  it("normalizes a saved profile before reuse", () => {
    const normalized = normalizeOnboardingProfile(completeProfile);

    expect(normalized.linkedinUrl).toBe("https://linkedin.com/in/demo");
    expect(normalized.linkedinContext).toBe(
      "LinkedIn headline, About, career story and featured achievements.",
    );
  });

  it("maps one onboarding profile into every product module input", () => {
    const profile = normalizeOnboardingProfile(completeProfile);

    expect(profileToAnalysisInput(profile)).toEqual({
      resume: profile.resume,
      linkedinUrl: profile.linkedinUrl,
      linkedinContext: profile.linkedinContext,
      githubUrl: profile.githubUrl,
      githubContext: profile.githubContext,
      portfolioUrl: profile.portfolioUrl,
      portfolioContext: profile.portfolioContext,
      jobDescription: profile.jobDescription,
    });
    expect(profileToLinkedinInput(profile)).toEqual({
      url: profile.linkedinUrl,
      context: profile.linkedinContext,
      targetRole: profile.targetRole,
    });
    expect(profileToGithubInput(profile)).toEqual({
      url: profile.githubUrl,
      context: profile.githubContext,
      targetRole: profile.targetRole,
    });
    expect(profileToCertificationInput(profile)).toEqual({
      seniority: profile.seniority,
      targetArea: profile.targetArea,
      currentStack: profile.currentStack,
      careerGoal: profile.careerGoal,
      weeklyHours: profile.weeklyHours,
      budget: profile.budget,
    });
    expect(profileToProjectIdeasInput(profile)).toEqual({
      seniority: profile.seniority,
      targetRole: profile.targetRole,
      stack: profile.currentStack,
      weeklyHours: profile.weeklyHours,
      portfolioGoal: profile.portfolioGoal,
    });
  });

  it("reports onboarding section completion from the same profile", () => {
    expect(getOnboardingSectionStatus(emptyOnboardingProfile, "linkedin")).toBe("empty");
    expect(
      getOnboardingSectionStatus(
        { ...emptyOnboardingProfile, linkedinUrl: "https://linkedin.com/in/demo" },
        "linkedin",
      ),
    ).toBe("progress");
    expect(getOnboardingSectionStatus(completeProfile, "linkedin")).toBe("complete");
    expect(getOnboardingSectionStatus(completeProfile, "career")).toBe("complete");
    expect(getOnboardingSectionStatus(completeProfile, "finish")).toBe("complete");
  });

  it("keeps CV analysis steps out of the profile onboarding", () => {
    expect(onboardingSections.map((section) => section.id)).toEqual([
      "profile",
      "linkedin",
      "github",
      "portfolio",
      "career",
      "preferences",
      "finish",
    ]);
  });

  it("identifies when the startup onboarding profile is ready", () => {
    expect(isOnboardingProfileReady(emptyOnboardingProfile)).toBe(false);
    expect(isOnboardingProfileReady({ ...completeProfile, weeklyHours: "" })).toBe(false);
    expect(isOnboardingProfileReady(completeProfile)).toBe(true);
  });

  it("reports missing profile fields for recommendation modules", () => {
    expect(getCertificationProfileMissingFields(emptyOnboardingProfile)).toEqual([
      "senioridade",
      "area tech",
      "objetivo de carreira",
    ]);
    expect(getProjectProfileMissingFields(emptyOnboardingProfile)).toEqual([
      "cargo alvo",
      "stack atual",
    ]);
    expect(getCertificationProfileMissingFields(completeProfile)).toEqual([]);
    expect(getProjectProfileMissingFields(completeProfile)).toEqual([]);
  });
});
