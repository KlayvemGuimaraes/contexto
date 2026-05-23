import { describe, expect, it, vi } from "vitest";
import {
  detectResumeFileKind,
  extractResumeText,
  ResumeExtractionError,
  type ResumeUpload,
} from "./resume-extract";

const pdfUpload: ResumeUpload = {
  name: "perfil.pdf",
  type: "application/pdf",
  buffer: Buffer.from("%PDF fake"),
};

const docxUpload: ResumeUpload = {
  name: "perfil.docx",
  type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  buffer: Buffer.from("docx fake"),
};

describe("resume extraction", () => {
  it("detects supported resume formats by mime type or extension", () => {
    expect(detectResumeFileKind(pdfUpload)).toBe("pdf");
    expect(detectResumeFileKind(docxUpload)).toBe("docx");
    expect(detectResumeFileKind({ ...pdfUpload, type: "", name: "curriculo.PDF" })).toBe("pdf");
    expect(detectResumeFileKind({ ...docxUpload, type: "", name: "curriculo.DOCX" })).toBe("docx");
  });

  it("rejects unsupported files", () => {
    expect(() =>
      detectResumeFileKind({
        name: "perfil.png",
        type: "image/png",
        buffer: Buffer.from("not a resume"),
      }),
    ).toThrow(ResumeExtractionError);
  });

  it("extracts text from PDF using the provided parser", async () => {
    const pdfParser = vi.fn().mockResolvedValue({
      text: "  Curriculo com experie ̂ncia em React, TypeScript e APIs REST.  ",
    });

    const text = await extractResumeText(pdfUpload, {
      pdfParser,
      docxParser: vi.fn(),
    });

    expect(pdfParser).toHaveBeenCalledWith(pdfUpload.buffer);
    expect(text).toBe("Curriculo com experiência em React, TypeScript e APIs REST.");
  });

  it("extracts text from DOCX using the provided parser", async () => {
    const docxParser = vi.fn().mockResolvedValue({
      value: "  Curriculo com produto, metricas, LinkedIn e GitHub.  ",
    });

    const text = await extractResumeText(docxUpload, {
      pdfParser: vi.fn(),
      docxParser,
    });

    expect(docxParser).toHaveBeenCalledWith({ buffer: docxUpload.buffer });
    expect(text).toBe("Curriculo com produto, metricas, LinkedIn e GitHub.");
  });

  it("rejects files with too little extracted text", async () => {
    await expect(
      extractResumeText(pdfUpload, {
        pdfParser: vi.fn().mockResolvedValue({ text: "curto" }),
        docxParser: vi.fn(),
      }),
    ).rejects.toThrow("texto suficiente");
  });
});
