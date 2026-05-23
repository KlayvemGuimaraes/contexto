import { NextResponse } from "next/server";
import { recommendCertification } from "@/src/lib/career-tool-runner";
import { validateCertificationInput } from "@/src/lib/career-tools";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido." }, { status: 400 });
  }

  const payload = isRecord(body) ? body : {};
  const validation = validateCertificationInput(payload);

  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  const result = await recommendCertification({
    input: validation.input,
    forceDemo: payload.forceDemo === true,
  });

  return NextResponse.json(result);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
