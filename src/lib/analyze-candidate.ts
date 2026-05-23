import {
  buildAnalyzePrompt,
  createDemoAnalysis,
  normalizeAnalysis,
  shouldUseDemoAnalysis,
  type AnalysisInput,
  type AnalysisResult,
} from "./analysis";

type Fetcher = typeof fetch;

type AnalyzeCandidateOptions = {
  input: AnalysisInput;
  apiKey?: string;
  baseUrl?: string;
  forceDemo?: boolean;
  fetcher?: Fetcher;
  model?: string;
};

export type AnalyzeCandidateResult = {
  mode: "live" | "demo";
  analysis: AnalysisResult;
  error?: string;
};

export function getOpenAIConfig() {
  return {
    apiKey: firstPresent(process.env.OPENAI_API_KEY, process.env.OPEN_API_KEY),
    baseUrl:
      firstPresent(process.env.OPENAI_BASE_URL, process.env.OPEN_API_BASE_URL) ??
      "https://api.openai.com/v1",
    model: firstPresent(process.env.OPENAI_MODEL, process.env.OPEN_API_MODEL) ?? "gpt-4.1-mini",
  };
}

export async function analyzeCandidate({
  input,
  apiKey,
  baseUrl = getOpenAIConfig().baseUrl,
  forceDemo = false,
  fetcher = fetch,
  model = getOpenAIConfig().model,
}: AnalyzeCandidateOptions): Promise<AnalyzeCandidateResult> {
  if (shouldUseDemoAnalysis(apiKey, forceDemo)) {
    return {
      mode: "demo",
      analysis: createDemoAnalysis(input),
    };
  }

  try {
    const response = await fetcher(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.25,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Você gera análises de candidatura em JSON válido para uma UI de dashboard. Nunca retorne markdown.",
          },
          {
            role: "user",
            content: buildAnalyzePrompt(input),
          },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await safeReadText(response);
      throw new Error(`OpenAI request failed (${response.status}): ${detail}`);
    }

    const payload = await response.json();
    const content = extractMessageContent(payload);

    return {
      mode: "live",
      analysis: normalizeAnalysis(parseModelJson(content)),
    };
  } catch (error) {
    return {
      mode: "demo",
      analysis: createDemoAnalysis(input),
      error: error instanceof Error ? error.message : "OpenAI request failed",
    };
  }
}

export function parseModelJson(content: string): unknown {
  const withoutFence = content
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  const jsonStart = withoutFence.indexOf("{");
  const jsonEnd = withoutFence.lastIndexOf("}");

  if (jsonStart === -1 || jsonEnd === -1 || jsonEnd < jsonStart) {
    throw new Error("Model response did not contain a JSON object");
  }

  return JSON.parse(withoutFence.slice(jsonStart, jsonEnd + 1));
}

function extractMessageContent(payload: unknown): string {
  if (!isRecord(payload)) {
    throw new Error("OpenAI response was not an object");
  }

  const choices = payload.choices;
  if (!Array.isArray(choices)) {
    throw new Error("OpenAI response did not include choices");
  }

  const firstChoice = choices[0];
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    throw new Error("OpenAI response did not include a message");
  }

  const content = firstChoice.message.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("OpenAI message content was empty");
  }

  return content;
}

async function safeReadText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 500);
  } catch {
    return "no response body";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstPresent(...values: Array<string | undefined>): string | undefined {
  return values.find((value) => value?.trim())?.trim();
}
