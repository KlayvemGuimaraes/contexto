import { NextResponse } from "next/server";
import { analyzePublicProfile } from "@/src/lib/career-tool-runner";
import { validatePublicProfileInput } from "@/src/lib/career-tools";

export async function POST(request: Request) {
  return handlePublicProfileRequest(request, "linkedin");
}

async function handlePublicProfileRequest(request: Request, kind: "linkedin") {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido." }, { status: 400 });
  }

  const payload = isRecord(body) ? body : {};
  const validation = validatePublicProfileInput(payload);

  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  const result = await analyzePublicProfile({
    kind,
    input: validation.input,
    forceDemo: payload.forceDemo === true,
  });

  return NextResponse.json(result);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
