import { describe, expect, it } from "vitest";
import {
  buildCertificationPrompt,
  buildProjectIdeasPrompt,
  buildPublicProfilePrompt,
  createDemoCertificationRecommendation,
  createDemoProjectIdeas,
  createDemoPublicProfileAnalysis,
  normalizeCertificationResult,
  normalizeProjectIdeasResult,
  normalizePublicProfileResult,
  validateCertificationInput,
  validateProjectIdeasInput,
  validatePublicProfileInput,
  type CertificationInput,
  type ProjectIdeasInput,
  type PublicProfileInput,
} from "./career-tools";

const publicProfileInput: PublicProfileInput = {
  url: "https://linkedin.com/in/demo",
  context: "Headline: Desenvolvedor Frontend. About menciona React, produto e APIs.",
  targetRole: "Frontend React com TypeScript",
};

const certificationInput: CertificationInput = {
  seniority: "junior",
  targetArea: "frontend e produto",
  currentStack: "React, TypeScript, Node.js",
  careerGoal: "conseguir primeira vaga internacional",
  weeklyHours: "6 horas",
  budget: "ate 500 reais",
};

const projectIdeasInput: ProjectIdeasInput = {
  seniority: "junior",
  targetRole: "frontend React",
  stack: "React, TypeScript, APIs REST",
  weeklyHours: "8 horas",
  portfolioGoal: "provar habilidade com produto e UI",
};

describe("career tools", () => {
  it("builds public profile prompts for LinkedIn and GitHub", () => {
    const linkedinPrompt = buildPublicProfilePrompt("linkedin", publicProfileInput);
    const githubPrompt = buildPublicProfilePrompt("github", {
      ...publicProfileInput,
      url: "https://github.com/demo",
    });

    expect(linkedinPrompt).toContain("LinkedIn");
    expect(linkedinPrompt).toContain(publicProfileInput.targetRole);
    expect(linkedinPrompt).toContain("rewrittenProfile");
    expect(githubPrompt).toContain("GitHub");
    expect(githubPrompt).toContain("README");
  });

  it("normalizes public profile output into a safe review", () => {
    const normalized = normalizePublicProfileResult({ score: 130, strengths: ["boa base"] }, "linkedin");

    expect(normalized.score).toBe(100);
    expect(normalized.summary).toContain("LinkedIn");
    expect(normalized.strengths).toEqual(["boa base"]);
    expect(normalized.gaps.length).toBeGreaterThan(0);
    expect(normalized.actions.length).toBeGreaterThan(0);
    expect(normalized.rewrittenProfile.length).toBeGreaterThan(0);
  });

  it("creates certification recommendations tied to career moment", () => {
    const prompt = buildCertificationPrompt(certificationInput);
    const demo = createDemoCertificationRecommendation(certificationInput);
    const normalized = normalizeCertificationResult({ fitScore: -20 });

    expect(prompt).toContain(certificationInput.seniority);
    expect(prompt).toContain("recommendedCertification");
    expect(demo.recommendedCertification.length).toBeGreaterThan(0);
    expect(demo.reason).toContain("frontend");
    expect(demo.studyPlan.length).toBeGreaterThanOrEqual(5);
    expect(normalized.fitScore).toBe(0);
    expect(normalized.alternatives.length).toBeGreaterThan(0);
  });

  it("creates project ideas with implementation details", () => {
    const prompt = buildProjectIdeasPrompt(projectIdeasInput);
    const demo = createDemoProjectIdeas(projectIdeasInput);
    const normalized = normalizeProjectIdeasResult({ ideas: [{ title: "Dashboard ATS" }] });

    expect(prompt).toContain(projectIdeasInput.targetRole);
    expect(prompt).toContain("ideas");
    expect(demo.ideas).toHaveLength(3);
    expect(demo.ideas[0].features.length).toBeGreaterThan(0);
    expect(normalized.ideas[0]).toMatchObject({
      title: "Dashboard ATS",
      objective: expect.any(String),
      features: expect.any(Array),
      stack: expect.any(Array),
      readmeAngle: expect.any(String),
      presentation: expect.any(String),
    });
  });

  it("validates the minimum useful inputs for each tool", () => {
    expect(validatePublicProfileInput(publicProfileInput)).toEqual({
      ok: true,
      input: publicProfileInput,
    });
    expect(validatePublicProfileInput({ ...publicProfileInput, context: "" })).toMatchObject({
      ok: false,
      message: expect.stringContaining("contexto"),
    });

    expect(validateCertificationInput(certificationInput)).toEqual({
      ok: true,
      input: certificationInput,
    });
    expect(validateCertificationInput({ ...certificationInput, careerGoal: "" })).toMatchObject({
      ok: false,
      message: expect.stringContaining("objetivo"),
    });

    expect(validateProjectIdeasInput(projectIdeasInput)).toEqual({
      ok: true,
      input: projectIdeasInput,
    });
    expect(validateProjectIdeasInput({ ...projectIdeasInput, stack: "" })).toMatchObject({
      ok: false,
      message: expect.stringContaining("stack"),
    });
  });
});
