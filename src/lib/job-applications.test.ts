import { describe, expect, it } from "vitest";
import {
  applicationStatuses,
  createEmptyJobApplicationDraft,
  createMockJobApplications,
  getApplicationStatusMeta,
  migrateLegacyMockJobApplications,
  normalizeJobApplication,
  normalizeJobApplications,
  sortApplicationsByUpdatedAt,
  type JobApplication,
} from "./job-applications";

describe("job applications", () => {
  it("normalizes saved applications and falls back to a valid status", () => {
    const normalized = normalizeJobApplication({
      id: "  abc-123  ",
      company: "  Vercel  ",
      role: " Frontend Engineer ",
      status: "unknown",
      appliedAt: " 2026-05-20 ",
      updatedAt: "2026-05-21T10:00:00.000Z",
    });

    expect(normalized).toMatchObject({
      id: "abc-123",
      company: "Vercel",
      role: "Frontend Engineer",
      status: "applied",
      appliedAt: "2026-05-20",
      updatedAt: "2026-05-21T10:00:00.000Z",
    });
  });

  it("filters invalid saved rows without dropping valid applications", () => {
    const valid: JobApplication = {
      ...createEmptyJobApplicationDraft(),
      id: "job-1",
      company: "Linear",
      role: "Product Engineer",
      status: "interview",
      createdAt: "2026-05-20T10:00:00.000Z",
      updatedAt: "2026-05-20T10:00:00.000Z",
    };

    expect(normalizeJobApplications([valid, null, { company: "", role: "" }])).toEqual([
      valid,
    ]);
  });

  it("ships useful mock applications for an empty local base", () => {
    const mockApplications = createMockJobApplications();

    expect(mockApplications).toHaveLength(4);
    expect(mockApplications.map((application) => application.status)).toEqual([
      "interview",
      "technical",
      "applied",
      "rejected",
    ]);
    expect(mockApplications.map((application) => application.role)).toEqual([
      "AI Engineer",
      "Applied AI Engineer",
      "Machine Learning Engineer",
      "LLM Application Engineer",
    ]);
  });

  it("sorts the pipeline by most recently updated applications first", () => {
    const applications = normalizeJobApplications([
      {
        id: "old",
        company: "Old Co",
        role: "Frontend",
        status: "applied",
        updatedAt: "2026-05-20T10:00:00.000Z",
      },
      {
        id: "new",
        company: "New Co",
        role: "Full Stack",
        status: "offer",
        updatedAt: "2026-05-22T10:00:00.000Z",
      },
    ]);

    expect(sortApplicationsByUpdatedAt(applications).map((application) => application.id)).toEqual([
      "new",
      "old",
    ]);
  });

  it("replaces old frontend mock applications without removing user applications", () => {
    const customApplication = normalizeJobApplication({
      id: "user-ai-startup",
      company: "AI Startup",
      role: "AI Platform Engineer",
      status: "saved",
    });

    const migrated = migrateLegacyMockJobApplications(
      normalizeJobApplications([
        {
          id: "mock-vercel-frontend",
          company: "Vercel",
          role: "Frontend Engineer",
          status: "interview",
        },
        customApplication,
      ]),
    );

    expect(migrated.some((application) => application.role === "Frontend Engineer")).toBe(false);
    expect(migrated.some((application) => application.role === "AI Engineer")).toBe(true);
    expect(migrated.some((application) => application.id === "user-ai-startup")).toBe(true);
  });

  it("exposes status metadata for the UI", () => {
    expect(applicationStatuses).toContain("technical");
    expect(getApplicationStatusMeta("technical")).toEqual({
      label: "Teste tecnico",
      tone: "amber",
    });
  });
});
