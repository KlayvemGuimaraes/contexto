export const applicationStatuses = [
  "saved",
  "applied",
  "screening",
  "interview",
  "technical",
  "offer",
  "rejected",
] as const;

export type ApplicationStatus = (typeof applicationStatuses)[number];

export type ApplicationStatusTone = "muted" | "blue" | "green" | "amber" | "purple" | "red";

export type JobApplication = {
  id: string;
  company: string;
  role: string;
  link: string;
  source: string;
  status: ApplicationStatus;
  appliedAt: string;
  location: string;
  salaryRange: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type JobApplicationDraft = Omit<JobApplication, "id" | "createdAt" | "updatedAt"> & {
  id?: string;
  createdAt?: string;
  updatedAt?: string;
};

const statusMeta: Record<ApplicationStatus, { label: string; tone: ApplicationStatusTone }> = {
  saved: { label: "Salva", tone: "muted" },
  applied: { label: "Aplicada", tone: "blue" },
  screening: { label: "Em analise", tone: "purple" },
  interview: { label: "Entrevista", tone: "green" },
  technical: { label: "Teste tecnico", tone: "amber" },
  offer: { label: "Oferta", tone: "green" },
  rejected: { label: "Recusada", tone: "red" },
};

const legacyMockApplicationIds = new Set([
  "mock-vercel-frontend",
  "mock-linear-product",
  "mock-nubank-react",
  "mock-remote-ui",
]);

export function getApplicationStatusMeta(status: ApplicationStatus) {
  return statusMeta[status];
}

export function createEmptyJobApplicationDraft(): JobApplicationDraft {
  return {
    company: "",
    role: "",
    link: "",
    source: "",
    status: "applied",
    appliedAt: "",
    location: "",
    salaryRange: "",
    notes: "",
  };
}

export function normalizeJobApplication(value: unknown): JobApplication | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Partial<Record<keyof JobApplication, unknown>>;
  const company = normalizeText(record.company);
  const role = normalizeText(record.role);

  if (!company || !role) {
    return null;
  }

  const now = new Date().toISOString();
  const status = normalizeStatus(record.status);

  return {
    id: normalizeText(record.id) || createApplicationId(),
    company,
    role,
    link: normalizeText(record.link),
    source: normalizeText(record.source),
    status,
    appliedAt: normalizeText(record.appliedAt),
    location: normalizeText(record.location),
    salaryRange: normalizeText(record.salaryRange),
    notes: normalizeText(record.notes),
    createdAt: normalizeText(record.createdAt) || now,
    updatedAt: normalizeText(record.updatedAt) || now,
  };
}

export function normalizeJobApplications(value: unknown): JobApplication[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((application) => {
    const normalized = normalizeJobApplication(application);
    return normalized ? [normalized] : [];
  });
}

export function sortApplicationsByUpdatedAt(applications: JobApplication[]): JobApplication[] {
  return [...applications].sort(
    (first, second) =>
      new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime(),
  );
}

export function migrateLegacyMockJobApplications(applications: JobApplication[]): JobApplication[] {
  if (!applications.some((application) => legacyMockApplicationIds.has(application.id))) {
    return applications;
  }

  const userApplications = applications.filter(
    (application) => !legacyMockApplicationIds.has(application.id),
  );

  return sortApplicationsByUpdatedAt([...createMockJobApplications(), ...userApplications]);
}

export function createMockJobApplications(): JobApplication[] {
  return [
    {
      id: "mock-openai-ai-engineer",
      company: "OpenAI",
      role: "AI Engineer",
      link: "https://openai.com/careers",
      source: "LinkedIn",
      status: "interview",
      appliedAt: "2026-05-19",
      location: "Remoto",
      salaryRange: "USD 8k - 12k",
      notes: "Preparar cases de LLM apps, RAG, avaliacao de modelos e sistemas em producao.",
      createdAt: "2026-05-19T09:00:00.000Z",
      updatedAt: "2026-05-22T16:20:00.000Z",
    },
    {
      id: "mock-anthropic-applied-ai",
      company: "Anthropic",
      role: "Applied AI Engineer",
      link: "https://www.anthropic.com/careers",
      source: "Site da empresa",
      status: "technical",
      appliedAt: "2026-05-16",
      location: "Remoto",
      salaryRange: "A combinar",
      notes: "Preparar demo com agentes, guardrails, avaliacao e explicacao clara de trade-offs.",
      createdAt: "2026-05-16T12:00:00.000Z",
      updatedAt: "2026-05-21T12:30:00.000Z",
    },
    {
      id: "mock-nubank-ml-engineer",
      company: "Nubank",
      role: "Machine Learning Engineer",
      link: "https://nubank.com.br/carreiras",
      source: "Indicacao",
      status: "applied",
      appliedAt: "2026-05-20",
      location: "Sao Paulo / Hibrido",
      salaryRange: "R$ 16k - 22k",
      notes: "Aguardar retorno. CV enviado com foco em Python, MLOps, experimentos e impacto em negocio.",
      createdAt: "2026-05-20T10:00:00.000Z",
      updatedAt: "2026-05-20T10:00:00.000Z",
    },
    {
      id: "mock-remote-llm-application",
      company: "Hugging Face",
      role: "LLM Application Engineer",
      link: "https://huggingface.co/jobs",
      source: "Wellfound",
      status: "rejected",
      appliedAt: "2026-05-12",
      location: "Remoto",
      salaryRange: "USD 6k - 9k",
      notes: "Recusa por falta de projeto open-source em AI. Usar como sinal para fortalecer GitHub.",
      createdAt: "2026-05-12T10:00:00.000Z",
      updatedAt: "2026-05-18T14:15:00.000Z",
    },
  ];
}

export function createApplicationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `job-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeStatus(value: unknown): ApplicationStatus {
  if (typeof value === "string" && applicationStatuses.includes(value as ApplicationStatus)) {
    return value as ApplicationStatus;
  }

  return "applied";
}
