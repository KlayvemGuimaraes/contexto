import { getOpenAIConfig, parseModelJson } from "./analyze-candidate";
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
  type CertificationInput,
  type CertificationResult,
  type ProjectIdeasInput,
  type ProjectIdeasResult,
  type PublicProfileInput,
  type PublicProfileKind,
  type PublicProfileResult,
} from "./career-tools";

type Fetcher = typeof fetch;

export type CareerToolResponse<T> = {
  mode: "live" | "demo";
  result: T;
  error?: string;
};

type RunOptions<TInput, TResult> = {
  input: TInput;
  apiKey?: string;
  baseUrl?: string;
  forceDemo?: boolean;
  fetcher?: Fetcher;
  model?: string;
  prompt: string;
  demo: (input: TInput) => TResult;
  normalize: (raw: unknown) => TResult;
};

export async function analyzePublicProfile({
  kind,
  input,
  apiKey = getOpenAIConfig().apiKey,
  baseUrl = getOpenAIConfig().baseUrl,
  forceDemo = false,
  fetcher = fetch,
  model = getOpenAIConfig().model,
}: {
  kind: PublicProfileKind;
  input: PublicProfileInput;
  apiKey?: string;
  baseUrl?: string;
  forceDemo?: boolean;
  fetcher?: Fetcher;
  model?: string;
}): Promise<CareerToolResponse<PublicProfileResult>> {
  return runCareerTool({
    input,
    apiKey,
    baseUrl,
    forceDemo,
    fetcher,
    model,
    prompt: buildPublicProfilePrompt(kind, input),
    demo: () => createDemoPublicProfileAnalysis(kind, input),
    normalize: (raw) => normalizePublicProfileResult(raw, kind),
  });
}

export async function recommendCertification({
  input,
  apiKey = getOpenAIConfig().apiKey,
  baseUrl = getOpenAIConfig().baseUrl,
  forceDemo = false,
  fetcher = fetch,
  model = getOpenAIConfig().model,
}: {
  input: CertificationInput;
  apiKey?: string;
  baseUrl?: string;
  forceDemo?: boolean;
  fetcher?: Fetcher;
  model?: string;
}): Promise<CareerToolResponse<CertificationResult>> {
  return runCareerTool({
    input,
    apiKey,
    baseUrl,
    forceDemo,
    fetcher,
    model,
    prompt: buildCertificationPrompt(input),
    demo: createDemoCertificationRecommendation,
    normalize: normalizeCertificationResult,
  });
}

export async function recommendProjects({
  input,
  apiKey = getOpenAIConfig().apiKey,
  baseUrl = getOpenAIConfig().baseUrl,
  forceDemo = false,
  fetcher = fetch,
  model = getOpenAIConfig().model,
}: {
  input: ProjectIdeasInput;
  apiKey?: string;
  baseUrl?: string;
  forceDemo?: boolean;
  fetcher?: Fetcher;
  model?: string;
}): Promise<CareerToolResponse<ProjectIdeasResult>> {
  return runCareerTool({
    input,
    apiKey,
    baseUrl,
    forceDemo,
    fetcher,
    model,
    prompt: buildProjectIdeasPrompt(input),
    demo: createDemoProjectIdeas,
    normalize: normalizeProjectIdeasResult,
  });
}

async function runCareerTool<TInput, TResult>({
  input,
  apiKey,
  baseUrl = getOpenAIConfig().baseUrl,
  forceDemo = false,
  fetcher = fetch,
  model = getOpenAIConfig().model,
  prompt,
  demo,
  normalize,
}: RunOptions<TInput, TResult>): Promise<CareerToolResponse<TResult>> {
  if (forceDemo || !apiKey?.trim()) {
    return { mode: "demo", result: demo(input) };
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
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Você gera recomendações de carreira em JSON válido para uma UI de produto. Nunca retorne markdown.",
          },
          {
            role: "user",
            content: prompt,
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
      result: normalize(parseModelJson(content)),
    };
  } catch (error) {
    return {
      mode: "demo",
      result: demo(input),
      error: error instanceof Error ? error.message : "OpenAI request failed",
    };
  }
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
