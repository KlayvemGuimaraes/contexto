import { NextResponse } from "next/server";
import { analyzeCandidate, getOpenAIConfig } from "@/src/lib/analyze-candidate";
import { validateAnalysisInput } from "@/src/lib/analysis";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido." }, { status: 400 });
  }

  const payload = isRecord(body) ? body : {};
  const validation = validateAnalysisInput(payload);

  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  const forceDemo = payload.forceDemo === true;
  const openAIConfig = getOpenAIConfig();
  const result = await analyzeCandidate({
    input: validation.input,
    forceDemo,
    apiKey: openAIConfig.apiKey,
    baseUrl: openAIConfig.baseUrl,
    model: openAIConfig.model,
  });

  return NextResponse.json(result);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
