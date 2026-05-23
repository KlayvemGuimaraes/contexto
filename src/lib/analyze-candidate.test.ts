import { describe, expect, it, vi } from "vitest";
import { analyzeCandidate, getOpenAIConfig, parseModelJson } from "./analyze-candidate";
import type { AnalysisInput } from "./analysis";

const input: AnalysisInput = {
  resume: "React, TypeScript, dashboards.",
  linkedinUrl: "https://linkedin.com/in/demo",
  linkedinContext: "Frontend developer.",
  githubUrl: "https://github.com/demo",
  githubContext: "Project with API clients and tests.",
  portfolioUrl: "https://demo.dev",
  portfolioContext: "Portfolio with product case study.",
  jobDescription: "React developer role requiring TypeScript and APIs.",
};

describe("analyzeCandidate", () => {
  it("accepts OPEN_API env aliases used by the local .env file", () => {
    const originalKey = process.env.OPEN_API_KEY;
    const originalModel = process.env.OPEN_API_MODEL;
    const originalBaseUrl = process.env.OPEN_API_BASE_URL;
    const originalOpenAIKey = process.env.OPENAI_API_KEY;
    const originalOpenAIModel = process.env.OPENAI_MODEL;
    const originalOpenAIBaseUrl = process.env.OPENAI_BASE_URL;

    process.env.OPENAI_API_KEY = "";
    process.env.OPENAI_MODEL = "";
    process.env.OPENAI_BASE_URL = "";
    process.env.OPEN_API_KEY = "sk-alias";
    process.env.OPEN_API_MODEL = "gpt-alias";
    process.env.OPEN_API_BASE_URL = "https://example.test/v1";

    expect(getOpenAIConfig()).toEqual({
      apiKey: "sk-alias",
      model: "gpt-alias",
      baseUrl: "https://example.test/v1",
    });

    process.env.OPEN_API_KEY = originalKey;
    process.env.OPEN_API_MODEL = originalModel;
    process.env.OPEN_API_BASE_URL = originalBaseUrl;
    process.env.OPENAI_API_KEY = originalOpenAIKey;
    process.env.OPENAI_MODEL = originalOpenAIModel;
    process.env.OPENAI_BASE_URL = originalOpenAIBaseUrl;
  });

  it("returns demo analysis without calling the model when fallback is required", async () => {
    const fetcher = vi.fn();

    const result = await analyzeCandidate({
      input,
      apiKey: "",
      forceDemo: false,
      fetcher,
    });

    expect(fetcher).not.toHaveBeenCalled();
    expect(result.mode).toBe("demo");
    expect(result.analysis.summary).toContain("React developer role");
  });

  it("extracts JSON even when the model wraps it in markdown", () => {
    expect(parseModelJson('```json\n{"contextScore":88,"summary":"ok"}\n```')).toMatchObject({
      contextScore: 88,
      summary: "ok",
    });
  });

  it("calls the configured chat completions API and normalizes the model output", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                contextScore: 91,
                summary: "Strong match",
                sourceScores: [{ label: "GitHub", score: 93, signal: "Strong projects" }],
                sevenDayPlan: ["Dia 1: ajustar CV"],
                snippets: [{ label: "Headline", text: "Frontend React + TypeScript" }],
              }),
            },
          },
        ],
      }),
    });

    const result = await analyzeCandidate({
      input,
      apiKey: "sk-test",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      forceDemo: false,
      fetcher,
    });

    expect(fetcher).toHaveBeenCalledWith(
      "https://integrate.api.nvidia.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer sk-test",
        }),
      }),
    );
    expect(result.mode).toBe("live");
    expect(result.analysis.contextScore).toBe(91);
    expect(result.analysis.sourceScores).toHaveLength(5);
    expect(result.analysis.linkedinReview.actions.length).toBeGreaterThan(0);
    expect(result.analysis.githubReview.actions.length).toBeGreaterThan(0);
    expect(result.analysis.portfolioReview.actions.length).toBeGreaterThan(0);
  });

  it("falls back to demo when the model request fails", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => "server error",
    });

    const result = await analyzeCandidate({
      input,
      apiKey: "sk-test",
      forceDemo: false,
      fetcher,
    });

    expect(result.mode).toBe("demo");
    expect(result.error).toContain("OpenAI request failed");
  });
});
