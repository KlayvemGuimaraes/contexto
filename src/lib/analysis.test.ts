import { describe, expect, it } from "vitest";
import {
  buildAnalyzePrompt,
  createDemoAnalysis,
  normalizeAnalysis,
  shouldUseDemoAnalysis,
  validateAnalysisInput,
  type AnalysisInput,
} from "./analysis";

const input: AnalysisInput = {
  resume: "Frontend developer with React, TypeScript and API projects.",
  linkedinUrl: "https://linkedin.com/in/user",
  linkedinContext: "LinkedIn headline: Desenvolvedor Frontend Junior.",
  githubUrl: "https://github.com/user",
  githubContext: "Projects: dashboard, REST API client, tests.",
  portfolioUrl: "https://portfolio.dev",
  portfolioContext: "SaaS landing page and case studies.",
  jobDescription: "React developer role requiring TypeScript, APIs, testing and product sense.",
};

describe("analysis contract", () => {
  it("builds a structured prompt with every candidate evidence source", () => {
    const prompt = buildAnalyzePrompt(input);

    expect(prompt).toContain("CV");
    expect(prompt).toContain(input.resume);
    expect(prompt).toContain("LinkedIn");
    expect(prompt).toContain(input.linkedinUrl);
    expect(prompt).toContain(input.linkedinContext);
    expect(prompt).toContain("GitHub");
    expect(prompt).toContain(input.githubUrl);
    expect(prompt).toContain(input.githubContext);
    expect(prompt).toContain("Portfolio");
    expect(prompt).toContain(input.portfolioUrl);
    expect(prompt).toContain(input.portfolioContext);
    expect(prompt).toContain("Vaga-alvo");
    expect(prompt).toContain(input.jobDescription);
    expect(prompt).toContain("contextScore");
    expect(prompt).toContain("sevenDayPlan");
    expect(prompt).toContain("linkedinReview");
    expect(prompt).toContain("githubReview");
    expect(prompt).toContain("portfolioReview");
  });

  it("normalizes incomplete model output into a dashboard-safe analysis", () => {
    const normalized = normalizeAnalysis({
      contextScore: 140,
      summary: "",
      sourceScores: [{ label: "GitHub", score: -10, signal: "" }],
      gaps: [{ title: "Métricas", severity: "high" }],
      snippets: [],
    });

    expect(normalized.contextScore).toBe(100);
    expect(normalized.summary.length).toBeGreaterThan(0);
    expect(normalized.sourceScores).toHaveLength(5);
    expect(normalized.linkedinReview).toMatchObject({
      score: expect.any(Number),
      diagnosis: expect.any(String),
      strengths: expect.any(Array),
      gaps: expect.any(Array),
      actions: expect.any(Array),
      suggestedRewrite: expect.any(String),
    });
    expect(normalized.githubReview).toMatchObject({
      score: expect.any(Number),
      diagnosis: expect.any(String),
      strengths: expect.any(Array),
      gaps: expect.any(Array),
      actions: expect.any(Array),
      suggestedRewrite: expect.any(String),
    });
    expect(normalized.portfolioReview).toMatchObject({
      score: expect.any(Number),
      diagnosis: expect.any(String),
      strengths: expect.any(Array),
      gaps: expect.any(Array),
      actions: expect.any(Array),
      suggestedRewrite: expect.any(String),
    });
    expect(normalized.sourceScores[0]).toMatchObject({
      label: "CV",
      score: expect.any(Number),
      signal: expect.any(String),
    });
    expect(normalized.gaps[0]).toMatchObject({
      severity: "high",
      evidence: expect.any(String),
      action: expect.any(String),
    });
    expect(normalized.agentInsights).toHaveLength(3);
    expect(normalized.agentInsights.map((agent) => agent.name)).toEqual([
      "Prisma",
      "Nexus",
      "Forja",
    ]);
    expect(normalized.sevenDayPlan).toHaveLength(7);
    expect(normalized.snippets.length).toBeGreaterThan(0);
  });

  it("creates a deterministic demo analysis tied to the target role", () => {
    const demo = createDemoAnalysis(input);

    expect(demo.summary).toContain("React developer role");
    expect(demo.contextScore).toBeGreaterThanOrEqual(70);
    expect(demo.contextScore).toBeLessThanOrEqual(90);
    expect(demo.evidence.some((item) => item.source === "GitHub")).toBe(true);
    expect(demo.linkedinReview.diagnosis).toContain("LinkedIn");
    expect(demo.githubReview.diagnosis).toContain("GitHub");
    expect(demo.portfolioReview.diagnosis).toContain("portfolio");
    expect(demo.agentInsights).toEqual(
        expect.arrayContaining([
        expect.objectContaining({ name: "Prisma", role: expect.stringContaining("ATS") }),
        expect.objectContaining({ name: "Nexus" }),
        expect.objectContaining({ name: "Forja" }),
      ]),
    );
    expect(demo.sevenDayPlan).toHaveLength(7);
  });

  it("uses demo fallback when no API key exists or when explicitly requested", () => {
    expect(shouldUseDemoAnalysis(undefined, false)).toBe(true);
    expect(shouldUseDemoAnalysis("   ", false)).toBe(true);
    expect(shouldUseDemoAnalysis("sk-test", true)).toBe(true);
    expect(shouldUseDemoAnalysis("sk-test", false)).toBe(false);
  });

  it("validates the minimum fields required for a useful analysis", () => {
    expect(validateAnalysisInput(input)).toEqual({ ok: true, input });
    expect(validateAnalysisInput({ ...input, resume: "" })).toMatchObject({
      ok: false,
      message: expect.stringContaining("curriculo"),
    });
    expect(validateAnalysisInput({ ...input, jobDescription: "curta" })).toMatchObject({
      ok: false,
      message: expect.stringContaining("vaga"),
    });
  });

  it("normalizes legacy source fields into contextual source fields", () => {
    expect(
      validateAnalysisInput({
        resume: input.resume,
        linkedin: "legacy linkedin text",
        github: "legacy github text",
        portfolio: "legacy portfolio text",
        jobDescription: input.jobDescription,
      }),
    ).toEqual({
      ok: true,
      input: {
        ...input,
        linkedinUrl: "",
        linkedinContext: "legacy linkedin text",
        githubUrl: "",
        githubContext: "legacy github text",
        portfolioUrl: "",
        portfolioContext: "legacy portfolio text",
      },
    });
  });
});
