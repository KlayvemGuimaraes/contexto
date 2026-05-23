export type ResumeFileKind = "pdf" | "docx";

export type ResumeUpload = {
  name: string;
  type: string;
  buffer: Buffer;
};

type PdfParser = (buffer: Buffer) => Promise<{ text?: string }>;
type DocxParser = (input: { buffer: Buffer }) => Promise<{ value?: string }>;

export type ResumeExtractDeps = {
  pdfParser: PdfParser;
  docxParser: DocxParser;
};

export class ResumeExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeExtractionError";
  }
}

const pdfMimeTypes = new Set(["application/pdf"]);
const docxMimeTypes = new Set([
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function detectResumeFileKind(upload: ResumeUpload): ResumeFileKind {
  const name = upload.name.toLowerCase();
  const type = upload.type.toLowerCase();

  if (pdfMimeTypes.has(type) || name.endsWith(".pdf")) {
    return "pdf";
  }

  if (docxMimeTypes.has(type) || name.endsWith(".docx")) {
    return "docx";
  }

  throw new ResumeExtractionError("Envie um arquivo PDF ou DOCX valido.");
}

export async function extractResumeText(
  upload: ResumeUpload,
  deps: ResumeExtractDeps,
): Promise<string> {
  const kind = detectResumeFileKind(upload);
  const text =
    kind === "pdf"
      ? normalizeExtractedText((await deps.pdfParser(upload.buffer)).text)
      : normalizeExtractedText((await deps.docxParser({ buffer: upload.buffer })).value);

  if (text.length < 30) {
    throw new ResumeExtractionError(
      "Nao foi possivel extrair texto suficiente do curriculo. Tente outro PDF/DOCX ou cole o conteudo manualmente.",
    );
  }

  return text;
}

function normalizeExtractedText(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/\s+([\u0300-\u036f])/g, "$1")
        .normalize("NFC")
        .replace(/\s+/g, " ")
        .trim()
    : "";
}
