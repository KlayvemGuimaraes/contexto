import { NextResponse } from "next/server";
import { createRequire } from "node:module";
import { extractResumeText, ResumeExtractionError, type ResumeExtractDeps } from "@/src/lib/resume-extract";

export const runtime = "nodejs";

const maxUploadBytes = 8 * 1024 * 1024;
const nodeRequire = createRequire(import.meta.url);

export async function POST(request: Request) {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Envie o arquivo como multipart/form-data." }, { status: 400 });
  }

  const file = formData.get("resume");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Arquivo de curriculo nao encontrado." }, { status: 400 });
  }

  if (file.size > maxUploadBytes) {
    return NextResponse.json({ error: "Arquivo muito grande. Envie um PDF/DOCX de ate 8MB." }, { status: 413 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractResumeText(
      {
        name: file.name,
        type: file.type,
        buffer,
      },
      parserDeps,
    );

    return NextResponse.json({
      text,
      fileName: file.name,
      charCount: text.length,
    });
  } catch (error) {
    if (error instanceof ResumeExtractionError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("[extract-resume] parser failure", error);

    return NextResponse.json(
      { error: "Falha ao ler o curriculo. Tente outro arquivo ou cole o texto manualmente." },
      { status: 500 },
    );
  }
}

const parserDeps: ResumeExtractDeps = {
  pdfParser: async (buffer) => {
    const parsePdf = nodeRequire("pdf-parse/lib/pdf-parse.js") as (
      data: Buffer,
    ) => Promise<{ text?: string }>;
    return parsePdf(buffer);
  },
  docxParser: async ({ buffer }) => {
    const mammoth = await import("mammoth");
    return mammoth.extractRawText({ buffer });
  },
};
