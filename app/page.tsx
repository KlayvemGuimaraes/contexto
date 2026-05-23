"use client";

import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AnalysisInput, AnalysisResult, SourceLabel } from "@/src/lib/analysis";
import type {
  CertificationInput,
  CertificationResult,
  ProjectIdeasInput,
  ProjectIdeasResult,
  PublicProfileInput,
  PublicProfileKind,
  PublicProfileResult,
} from "@/src/lib/career-tools";
import {
  applicationStatuses,
  createApplicationId,
  createEmptyJobApplicationDraft,
  createMockJobApplications,
  getApplicationStatusMeta,
  migrateLegacyMockJobApplications,
  normalizeJobApplications,
  sortApplicationsByUpdatedAt,
  type ApplicationStatus,
  type JobApplication,
  type JobApplicationDraft,
} from "@/src/lib/job-applications";
import {
  emptyOnboardingProfile,
  getCertificationProfileMissingFields,
  getOnboardingSectionStatus,
  getProjectProfileMissingFields,
  isOnboardingProfileReady,
  normalizeOnboardingProfile,
  onboardingSections,
  profileToAnalysisInput,
  profileToCertificationInput,
  profileToGithubInput,
  profileToLinkedinInput,
  profileToProjectIdeasInput,
  type OnboardingProfile,
  type OnboardingSectionId,
} from "@/src/lib/onboarding-profile";

type Step =
  | "home"
  | "onboarding"
  | "upload"
  | "context"
  | "publicProfiles"
  | "certifications"
  | "projects"
  | "applications"
  | "job"
  | "processing"
  | "result";
type UploadStatus = "idle" | "dragging" | "uploading" | "done" | "error";
type ToolStatus = "idle" | "loading" | "done" | "error";

type AnalyzeResponse = {
  mode: "live" | "demo";
  analysis: AnalysisResult;
  error?: string;
};

type ToolResponse<T> = {
  mode: "live" | "demo";
  result: T;
  error?: string;
};

type UploadResponse = {
  text: string;
  fileName: string;
  charCount: number;
  error?: string;
};

const profileStorageKey = "context-cv:onboarding-profile";
const applicationsStorageKey = "context:job-applications";

const emptyAnalysisInput: AnalysisInput = {
  resume: "",
  linkedinUrl: "",
  linkedinContext: "",
  githubUrl: "",
  githubContext: "",
  portfolioUrl: "",
  portfolioContext: "",
  jobDescription: "",
};

const sourceAbbreviations: Record<SourceLabel, string> = {
  CV: "CV",
  LinkedIn: "LI",
  GitHub: "GH",
  Portfolio: "PF",
  Vaga: "JD",
};

const jobTemplates = [
  {
    label: "◇ AI ENGINEER",
    text: "AI Engineer Pleno\n\nRequisitos:\n- Experiencia com Python, TypeScript e construcao de APIs para produtos de IA\n- Experiencia com LLMs, RAG, embeddings, bancos vetoriais e avaliacao de respostas\n- Conhecimento em agentes, function calling, prompt engineering e guardrails\n- Familiaridade com cloud, Docker, CI/CD, observabilidade e boas praticas de seguranca\n- Capacidade de transformar problemas de negocio em solucoes de IA confiaveis\n\nResponsabilidades:\n- Desenvolver features de IA generativa integradas ao produto\n- Construir pipelines de recuperacao, avaliacao e monitoramento de modelos\n- Criar APIs e ferramentas internas para automatizar fluxos operacionais\n- Medir qualidade, latencia, custo e impacto das solucoes de IA\n- Colaborar com produto, engenharia e operacoes para levar prototipos para producao",
  },
  {
    label: "{ } DEV NODE.JS",
    text: "Desenvolvedor Full Stack Senior\n\nRequisitos:\n- 5+ anos de experiencia com React e Node.js\n- Experiencia com TypeScript e testes automatizados\n- Conhecimento em arquitetura de microsservicos\n- Experiencia com AWS ou GCP\n\nResponsabilidades:\n- Desenvolver e manter aplicacoes web\n- Colaborar com equipes de design e produto\n- Garantir qualidade de codigo e performance",
  },
  {
    label: "◆ DESIGNER UI/UX",
    text: "Designer UI/UX Pleno\n\nRequisitos:\n- Portfolio com cases de produto digital\n- Experiencia com Figma, design system e pesquisa\n- Boa comunicacao com times de produto e engenharia\n\nResponsabilidades:\n- Criar fluxos, prototipos e interfaces\n- Mapear jornadas e oportunidades de melhoria\n- Validar solucoes com usuarios",
  },
  {
    label: "♟ GESTOR DE TRAFEGO",
    text: "Gestor de Trafego Pago\n\nRequisitos:\n- Experiencia com Meta Ads e Google Ads\n- Capacidade analitica e gestao de budget\n- Otimizacao de campanhas por CPA e ROAS\n\nResponsabilidades:\n- Criar campanhas e experimentos\n- Analisar metricas e propor melhorias\n- Reportar aprendizados semanalmente",
  },
  {
    label: "≡ ANALISTA DE RH",
    text: "Analista de RH\n\nRequisitos:\n- Experiencia com recrutamento e selecao\n- Boa comunicacao e organizacao de processos\n- Familiaridade com indicadores de pessoas\n\nResponsabilidades:\n- Conduzir entrevistas e triagens\n- Melhorar experiencia de candidatos\n- Apoiar liderancas em decisoes de contratacao",
  },
];

const processingLogs = [
  "PRISMA EXTRAINDO DADOS DO CURRICULO",
  "NEXUS CRUZANDO LINKEDIN COM TRAJETORIA",
  "FORJA LENDO GITHUB, PORTFOLIO E PROVAS PUBLICAS",
  "MAPEANDO KEYWORDS DA VAGA",
  "CALCULANDO PROBABILIDADE DE ENTREVISTA",
  "SINTETIZADOR COMPILANDO DIAGNOSTICO",
];

const transcript = [
  ["0:00", "3 agentes especialistas trabalhando em paralelo no seu curriculo."],
  ["0:10", "Prisma: ATS, palavras-chave e estrutura do CV."],
  ["0:22", "Nexus: coerencia de carreira e posicionamento publico."],
  ["0:36", "Forja: GitHub, portfolio e estrategia contra concorrentes."],
  ["0:52", "Sintetizador: transforma tudo em uma avaliacao unica."],
];

export default function Home() {
  const [step, setStep] = useState<Step>("onboarding");
  const [profile, setProfile] = useState<OnboardingProfile>(emptyOnboardingProfile);
  const [analysisDraft, setAnalysisDraft] = useState<AnalysisInput>(emptyAnalysisInput);
  const [profileHydrated, setProfileHydrated] = useState(false);
  const [activeOnboardingSection, setActiveOnboardingSection] =
    useState<OnboardingSectionId>("profile");
  const [manualResume, setManualResume] = useState("");
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [uploadedFile, setUploadedFile] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [linkedinResult, setLinkedinResult] = useState<ToolResponse<PublicProfileResult> | null>(null);
  const [githubResult, setGithubResult] = useState<ToolResponse<PublicProfileResult> | null>(null);
  const [certificationResult, setCertificationResult] =
    useState<ToolResponse<CertificationResult> | null>(null);
  const [projectResult, setProjectResult] = useState<ToolResponse<ProjectIdeasResult> | null>(null);
  const [linkedinStatus, setLinkedinStatus] = useState<ToolStatus>("idle");
  const [githubStatus, setGithubStatus] = useState<ToolStatus>("idle");
  const [certificationStatus, setCertificationStatus] = useState<ToolStatus>("idle");
  const [projectStatus, setProjectStatus] = useState<ToolStatus>("idle");
  const [linkedinError, setLinkedinError] = useState("");
  const [githubError, setGithubError] = useState("");
  const [certificationError, setCertificationError] = useState("");
  const [projectError, setProjectError] = useState("");
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [applicationsHydrated, setApplicationsHydrated] = useState(false);
  const [applicationDraft, setApplicationDraft] = useState<JobApplicationDraft>(
    createEmptyJobApplicationDraft,
  );
  const [applicationFilter, setApplicationFilter] = useState<ApplicationStatus | "all">("all");
  const [isAddingApplication, setIsAddingApplication] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const form = useMemo(
    () => ({
      ...profileToAnalysisInput(profile),
      resume: analysisDraft.resume,
      jobDescription: analysisDraft.jobDescription,
    }),
    [analysisDraft.jobDescription, analysisDraft.resume, profile],
  );
  const linkedinForm = useMemo(() => profileToLinkedinInput(profile), [profile]);
  const githubForm = useMemo(() => profileToGithubInput(profile), [profile]);
  const certificationForm = useMemo(() => profileToCertificationInput(profile), [profile]);
  const projectForm = useMemo(() => profileToProjectIdeasInput(profile), [profile]);

  const contextCompletion = useMemo(() => {
    const sources = [
      [form.linkedinUrl, form.linkedinContext],
      [form.githubUrl, form.githubContext],
      [form.portfolioUrl, form.portfolioContext],
    ];
    return sources.filter((source) => source.some((value) => value.trim())).length;
  }, [
    form.githubContext,
    form.githubUrl,
    form.linkedinContext,
    form.linkedinUrl,
    form.portfolioContext,
    form.portfolioUrl,
  ]);

  const canContinueResume = form.resume.trim().length >= 30 || manualResume.trim().length >= 30;
  const canAnalyze = form.resume.trim().length >= 20 && form.jobDescription.trim().length >= 20;
  const canAnalyzeLinkedin =
    linkedinForm.context.trim().length >= 20 && linkedinForm.targetRole.trim().length >= 3;
  const canAnalyzeGithub =
    githubForm.context.trim().length >= 20 && githubForm.targetRole.trim().length >= 3;
  const canRecommendCertification =
    certificationForm.seniority.trim().length >= 2 &&
    certificationForm.targetArea.trim().length >= 3 &&
    certificationForm.careerGoal.trim().length >= 5;
  const canRecommendProjects =
    projectForm.targetRole.trim().length >= 3 && projectForm.stack.trim().length >= 3;
  const profileReady = useMemo(() => isOnboardingProfileReady(profile), [profile]);
  const certificationMissingFields = useMemo(
    () => getCertificationProfileMissingFields(profile),
    [profile],
  );
  const projectMissingFields = useMemo(() => getProjectProfileMissingFields(profile), [profile]);

  useEffect(() => {
    const savedProfile = window.localStorage.getItem(profileStorageKey);
    if (savedProfile) {
      try {
        const nextProfile = normalizeOnboardingProfile(JSON.parse(savedProfile));
        setProfile(nextProfile);
        if (isOnboardingProfileReady(nextProfile)) {
          setStep("home");
        }
      } catch {
        window.localStorage.removeItem(profileStorageKey);
      }
    }
    setProfileHydrated(true);
  }, []);

  useEffect(() => {
    if (!profileHydrated) {
      return;
    }

    window.localStorage.setItem(profileStorageKey, JSON.stringify(profile));
  }, [profile, profileHydrated]);

  useEffect(() => {
    const savedApplications = window.localStorage.getItem(applicationsStorageKey);

    if (savedApplications) {
      try {
        setApplications(
          sortApplicationsByUpdatedAt(
            migrateLegacyMockJobApplications(normalizeJobApplications(JSON.parse(savedApplications))),
          ),
        );
      } catch {
        window.localStorage.removeItem(applicationsStorageKey);
        setApplications(createMockJobApplications());
      }
    } else {
      setApplications(createMockJobApplications());
    }

    setApplicationsHydrated(true);
  }, []);

  useEffect(() => {
    if (!applicationsHydrated) {
      return;
    }

    window.localStorage.setItem(applicationsStorageKey, JSON.stringify(applications));
  }, [applications, applicationsHydrated]);

  useEffect(() => {
    if (step !== "processing") {
      return;
    }

    setProcessingProgress(5);
    const timer = window.setInterval(() => {
      setProcessingProgress((current) => Math.min(current + 7, result ? 100 : 92));
    }, 260);

    return () => window.clearInterval(timer);
  }, [result, step]);

  function updateProfileField(field: keyof OnboardingProfile, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  function updateField(field: keyof AnalysisInput, value: string) {
    if (field === "resume" || field === "jobDescription") {
      setAnalysisDraft((current) => ({ ...current, [field]: value }));
      return;
    }

    updateProfileField(field, value);
  }

  function updateLinkedinField(field: keyof PublicProfileInput, value: string) {
    const fieldMap: Record<keyof PublicProfileInput, keyof OnboardingProfile> = {
      url: "linkedinUrl",
      context: "linkedinContext",
      targetRole: "targetRole",
    };
    updateProfileField(fieldMap[field], value);
  }

  function updateGithubField(field: keyof PublicProfileInput, value: string) {
    const fieldMap: Record<keyof PublicProfileInput, keyof OnboardingProfile> = {
      url: "githubUrl",
      context: "githubContext",
      targetRole: "targetRole",
    };
    updateProfileField(fieldMap[field], value);
  }

  function updateApplicationDraft(field: keyof JobApplicationDraft, value: string) {
    setApplicationDraft((current) => {
      if (field === "status") {
        return { ...current, status: value as ApplicationStatus };
      }

      return { ...current, [field]: value };
    });
  }

  function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const now = new Date().toISOString();
    const normalized = normalizeJobApplications([
      {
        ...applicationDraft,
        id: createApplicationId(),
        createdAt: now,
        updatedAt: now,
      },
    ])[0];

    if (!normalized) {
      return;
    }

    setApplications((current) => sortApplicationsByUpdatedAt([normalized, ...current]));
    setApplicationDraft(createEmptyJobApplicationDraft());
    setIsAddingApplication(false);
    setApplicationFilter("all");
  }

  function updateApplicationStatus(id: string, status: ApplicationStatus) {
    const now = new Date().toISOString();
    setApplications((current) =>
      sortApplicationsByUpdatedAt(
        current.map((application) =>
          application.id === id ? { ...application, status, updatedAt: now } : application,
        ),
      ),
    );
  }

  function resetFlow() {
    setStep("home");
    setAnalysisDraft(emptyAnalysisInput);
    setActiveOnboardingSection("profile");
    setManualResume("");
    setUploadStatus("idle");
    setUploadedFile("");
    setUploadError("");
    setAnalysisError("");
    setResult(null);
    setProcessingProgress(0);
  }

  async function submitPublicProfile(kind: PublicProfileKind, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isLinkedin = kind === "linkedin";
    const input = isLinkedin ? linkedinForm : githubForm;
    const canSubmit = isLinkedin ? canAnalyzeLinkedin : canAnalyzeGithub;
    const setStatus = isLinkedin ? setLinkedinStatus : setGithubStatus;
    const setError = isLinkedin ? setLinkedinError : setGithubError;

    if (!canSubmit) {
      return;
    }

    setStatus("loading");
    setError("");

    try {
      const response = await fetch(`/api/analyze-${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, forceDemo: false }),
      });
      const payload = (await response.json()) as ToolResponse<PublicProfileResult> & {
        error?: string;
      };

      if (!response.ok || !payload.result) {
        throw new Error(payload.error ?? "Falha ao analisar perfil.");
      }

      if (isLinkedin) {
        setLinkedinResult(payload);
      } else {
        setGithubResult(payload);
      }
      setStatus("done");
    } catch (error) {
      setStatus("error");
      setError(error instanceof Error ? error.message : "Falha inesperada.");
    }
  }

  async function submitCertification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRecommendCertification) {
      return;
    }

    setCertificationStatus("loading");
    setCertificationError("");

    try {
      const response = await fetch("/api/recommend-certifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...certificationForm, forceDemo: false }),
      });
      const payload = (await response.json()) as ToolResponse<CertificationResult> & {
        error?: string;
      };

      if (!response.ok || !payload.result) {
        throw new Error(payload.error ?? "Falha ao recomendar certificações.");
      }

      setCertificationResult(payload);
      setCertificationStatus("done");
    } catch (error) {
      setCertificationStatus("error");
      setCertificationError(error instanceof Error ? error.message : "Falha inesperada.");
    }
  }

  async function submitProjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRecommendProjects) {
      return;
    }

    setProjectStatus("loading");
    setProjectError("");

    try {
      const response = await fetch("/api/recommend-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...projectForm, forceDemo: false }),
      });
      const payload = (await response.json()) as ToolResponse<ProjectIdeasResult> & {
        error?: string;
      };

      if (!response.ok || !payload.result) {
        throw new Error(payload.error ?? "Falha ao recomendar projetos.");
      }

      setProjectResult(payload);
      setProjectStatus("done");
    } catch (error) {
      setProjectStatus("error");
      setProjectError(error instanceof Error ? error.message : "Falha inesperada.");
    }
  }

  async function handleFile(file: File) {
    setUploadStatus("uploading");
    setUploadError("");

    try {
      const body = new FormData();
      body.append("resume", file);

      const response = await fetch("/api/extract-resume", {
        method: "POST",
        body,
      });
      const payload = (await response.json()) as UploadResponse;

      if (!response.ok) {
        throw new Error(payload.error ?? "Falha ao ler arquivo.");
      }

      setAnalysisDraft((current) => ({ ...current, resume: payload.text }));
      setUploadedFile(`${payload.fileName} · ${payload.charCount.toLocaleString("pt-BR")} caracteres`);
      setUploadStatus("done");
      window.localStorage.setItem("context-cv:last-resume", payload.text);
      window.setTimeout(() => {
        if (step === "onboarding") {
          setActiveOnboardingSection("linkedin");
          return;
        }

        setStep("job");
      }, 420);
    } catch (error) {
      setUploadStatus("error");
      setUploadError(
        error instanceof Error
          ? error.message
          : "Falha ao processar arquivo. Tente outro PDF/DOCX ou cole o texto.",
      );
    }
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    setUploadStatus("idle");
    if (file) {
      void handleFile(file);
    }
  }

  function continueWithManualResume() {
    if (!canContinueResume) {
      return;
    }

    const resume = manualResume.trim() || form.resume.trim();
    setAnalysisDraft((current) => ({ ...current, resume }));
    setUploadedFile("texto colado manualmente");
    if (step === "onboarding") {
      setActiveOnboardingSection("linkedin");
      return;
    }

    setStep("job");
  }

  async function runAnalysis() {
    if (!canAnalyze) {
      return;
    }

    setStep("processing");
    setResult(null);
    setAnalysisError("");
    setProcessingProgress(5);

    const startedAt = Date.now();
    const analysisInput = form;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...analysisInput, forceDemo: false }),
      });
      const payload = (await response.json()) as AnalyzeResponse & { error?: string };

      if (!response.ok || !payload.analysis) {
        throw new Error(payload.error ?? "Falha ao analisar candidatura.");
      }

      const remainingDelay = Math.max(2400 - (Date.now() - startedAt), 0);
      setResult(payload);
      window.localStorage.setItem("context-cv:last-result", JSON.stringify(payload));
      window.localStorage.setItem("context-cv:last-input", JSON.stringify(analysisInput));
      window.setTimeout(() => {
        setProcessingProgress(100);
        setStep("result");
      }, remainingDelay);
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Falha inesperada.");
      setStep("job");
    }
  }

  async function startAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAnalysis();
  }

  return (
    <main className={`app app--${step}`}>
      {step === "home" ? (
        <HomeScreen
          onPublicProfiles={() => setStep("publicProfiles")}
          onCertifications={() => setStep("certifications")}
          onProjects={() => setStep("projects")}
          onApplications={() => setStep("applications")}
          onOnboarding={() => {
            setActiveOnboardingSection("profile");
            setStep("onboarding");
          }}
          onStart={() => {
            setStep("upload");
          }}
        />
      ) : null}
      {step === "onboarding" ? (
        <OnboardingScreen
          activeSection={activeOnboardingSection}
          githubReady={canAnalyzeGithub}
          linkedinReady={canAnalyzeLinkedin}
          onBack={() => setStep("home")}
          onSectionChange={setActiveOnboardingSection}
          onUpdate={updateProfileField}
          profile={profile}
          profileReady={profileReady}
          projectReady={canRecommendProjects}
          certificationReady={canRecommendCertification}
        />
      ) : null}
      {step === "publicProfiles" ? (
        <PublicProfilesScreen
          github={{
            canSubmit: canAnalyzeGithub,
            error: githubError,
            form: githubForm,
            onSubmit: (event) => void submitPublicProfile("github", event),
            onUpdate: updateGithubField,
            result: githubResult,
            status: githubStatus,
          }}
          linkedin={{
            canSubmit: canAnalyzeLinkedin,
            error: linkedinError,
            form: linkedinForm,
            onSubmit: (event) => void submitPublicProfile("linkedin", event),
            onUpdate: updateLinkedinField,
            result: linkedinResult,
            status: linkedinStatus,
          }}
          onBack={() => setStep("home")}
        />
      ) : null}
      {step === "certifications" ? (
        <CertificationScreen
          canSubmit={canRecommendCertification}
          error={certificationError}
          form={certificationForm}
          missingFields={certificationMissingFields}
          onBack={() => setStep("home")}
          onCompleteProfile={() => {
            setActiveOnboardingSection("profile");
            setStep("onboarding");
          }}
          onSubmit={(event) => void submitCertification(event)}
          result={certificationResult}
          status={certificationStatus}
        />
      ) : null}
      {step === "projects" ? (
        <ProjectIdeasScreen
          canSubmit={canRecommendProjects}
          error={projectError}
          form={projectForm}
          missingFields={projectMissingFields}
          onBack={() => setStep("home")}
          onCompleteProfile={() => {
            setActiveOnboardingSection("profile");
            setStep("onboarding");
          }}
          onSubmit={(event) => void submitProjects(event)}
          result={projectResult}
          status={projectStatus}
        />
      ) : null}
      {step === "applications" ? (
        <ApplicationsScreen
          applications={applications}
          draft={applicationDraft}
          filter={applicationFilter}
          isAdding={isAddingApplication}
          onBack={() => setStep("home")}
          onCancelAdd={() => {
            setApplicationDraft(createEmptyJobApplicationDraft());
            setIsAddingApplication(false);
          }}
          onDraftChange={updateApplicationDraft}
          onFilterChange={setApplicationFilter}
          onStartAdd={() => setIsAddingApplication(true)}
          onStatusChange={updateApplicationStatus}
          onSubmit={submitApplication}
        />
      ) : null}
      {step === "upload" ? (
        <UploadScreen
          canContinueResume={canContinueResume}
          manualResume={manualResume}
          onBack={resetFlow}
          onDrop={handleDrop}
          onFileInput={handleFileInput}
          onManualResumeChange={setManualResume}
          onSelectFile={() => fileInputRef.current?.click()}
          onSubmitManual={continueWithManualResume}
          onUploadDragLeave={() => setUploadStatus("idle")}
          onUploadDragOver={(event) => {
            event.preventDefault();
            setUploadStatus("dragging");
          }}
          status={uploadStatus}
          uploadError={uploadError}
          uploadedFile={uploadedFile}
        />
      ) : null}
      {step === "context" ? (
        <ContextScreen
          contextCompletion={contextCompletion}
          form={form}
          onBack={() => setStep("home")}
          onContinue={() => setStep("home")}
          onStartResume={() => setStep("upload")}
          onUpdate={updateField}
        />
      ) : null}
      {step === "job" ? (
        <JobScreen
          analysisError={analysisError}
          canAnalyze={canAnalyze}
          form={form}
          onBack={() => setStep("upload")}
          onSubmit={startAnalysis}
          onTemplate={(value) => updateField("jobDescription", value)}
          onUpdate={updateField}
        />
      ) : null}
      {step === "processing" ? <ProcessingScreen progress={processingProgress} /> : null}
      {step === "result" && result ? (
        <ResultScreen
          response={result}
          onRestart={resetFlow}
          onBackToJob={() => setStep("job")}
        />
      ) : null}

      <input
        ref={fileInputRef}
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        onChange={handleFileInput}
        type="file"
      />
    </main>
  );
}

function OnboardingScreen({
  activeSection,
  certificationReady,
  githubReady,
  linkedinReady,
  onBack,
  onSectionChange,
  onUpdate,
  profile,
  profileReady,
  projectReady,
}: {
  activeSection: OnboardingSectionId;
  certificationReady: boolean;
  githubReady: boolean;
  linkedinReady: boolean;
  onBack: () => void;
  onSectionChange: (section: OnboardingSectionId) => void;
  onUpdate: (field: keyof OnboardingProfile, value: string) => void;
  profile: OnboardingProfile;
  profileReady: boolean;
  projectReady: boolean;
}) {
  const activeIndex = onboardingSections.findIndex((section) => section.id === activeSection);
  const nextSection = onboardingSections[Math.min(activeIndex + 1, onboardingSections.length - 1)]?.id;
  const profileCompleteCount = onboardingSections.filter(
    (section) => getOnboardingSectionStatus(profile, section.id) === "complete",
  ).length;

  function goNext() {
    if (nextSection) {
      onSectionChange(nextSection);
    }
  }

  return (
    <TerminalFrame icon="CONTEXT" action="[←] HUB" onAction={onBack}>
      <section className="onboarding-shell">
        <aside className="onboarding-sidebar" aria-label="Etapas do onboarding">
          <div className="onboarding-sidebar__brand">
            <span>CONTEXT</span>
            <strong>{profileCompleteCount}/{onboardingSections.length}</strong>
          </div>
          <nav>
            {onboardingSections.map((section, index) => {
              const statusLabel = getOnboardingSectionStatus(profile, section.id);
              return (
                <button
                  className={section.id === activeSection ? "active" : ""}
                  key={section.id}
                  onClick={() => onSectionChange(section.id)}
                  type="button"
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <b>{section.label}</b>
                  <small>{statusLabel === "complete" ? "Completo" : statusLabel === "progress" ? "Em progresso" : section.eyebrow}</small>
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="onboarding-panel">
          {activeSection === "profile" ? (
            <OnboardingPanel
              eyebrow="Perfil base"
              title="Crie a base de contexto profissional"
              description="Esses dados viram o perfil salvo que alimenta as análises depois."
            >
              <div className="tool-grid">
                <ToolField
                  label="SENIORIDADE"
                  onChange={(value) => onUpdate("seniority", value)}
                  placeholder="Junior, pleno, transição..."
                  value={profile.seniority}
                />
                <ToolField
                  label="CARGO ALVO"
                  onChange={(value) => onUpdate("targetRole", value)}
                  placeholder="Frontend React Developer"
                  value={profile.targetRole}
                />
              </div>
              <ToolField
                label="AREA TECH"
                onChange={(value) => onUpdate("targetArea", value)}
                placeholder="Frontend, dados, cloud, IA..."
                value={profile.targetArea}
              />
              <StepActions
                canContinue={Boolean(profile.targetRole && profile.targetArea && profile.seniority)}
                onNext={goNext}
              />
            </OnboardingPanel>
          ) : null}

          {activeSection === "linkedin" ? (
            <OnboardingPanel
              eyebrow="LinkedIn"
              title="Conecte narrativa e posicionamento"
              description="Headline, About e experiências entram no mesmo perfil usado pelo módulo de LinkedIn."
            >
              <ToolField
                label="URL LINKEDIN"
                onChange={(value) => onUpdate("linkedinUrl", value)}
                placeholder="https://linkedin.com/in/seu-perfil"
                value={profile.linkedinUrl}
              />
              <ToolField
                label="CONTEXTO DO LINKEDIN"
                multiline
                onChange={(value) => onUpdate("linkedinContext", value)}
                placeholder="Cole headline, About, experiências e destaques..."
                value={profile.linkedinContext}
              />
              <StepActions canContinue={linkedinReady} onNext={goNext} />
            </OnboardingPanel>
          ) : null}

          {activeSection === "github" ? (
            <OnboardingPanel
              eyebrow="GitHub"
              title="Registre suas provas técnicas"
              description="Repos, READMEs e decisões técnicas passam a compor a base do perfil."
            >
              <ToolField
                label="URL GITHUB"
                onChange={(value) => onUpdate("githubUrl", value)}
                placeholder="https://github.com/seu-user"
                value={profile.githubUrl}
              />
              <ToolField
                label="CONTEXTO DO GITHUB"
                multiline
                onChange={(value) => onUpdate("githubContext", value)}
                placeholder="Cole repos fixados, READMEs, stacks, testes e observações..."
                value={profile.githubContext}
              />
              <StepActions canContinue={githubReady} onNext={goNext} />
            </OnboardingPanel>
          ) : null}

          {activeSection === "portfolio" ? (
            <OnboardingPanel
              eyebrow="Portfólio"
              title="Salve cases, demos e evidências"
              description="Essa etapa evita repetir contexto quando o app recomendar projetos e ajustes."
            >
              <ToolField
                label="URL PORTFOLIO"
                onChange={(value) => onUpdate("portfolioUrl", value)}
                placeholder="https://seusite.com"
                value={profile.portfolioUrl}
              />
              <ToolField
                label="CONTEXTO DO PORTFOLIO"
                multiline
                onChange={(value) => onUpdate("portfolioContext", value)}
                placeholder="Cole cases, links, papel nos projetos, resultados e screenshots descritos..."
                value={profile.portfolioContext}
              />
              <StepActions canContinue={Boolean(profile.portfolioContext || profile.portfolioUrl)} onNext={goNext} />
            </OnboardingPanel>
          ) : null}

          {activeSection === "career" ? (
            <OnboardingPanel
              eyebrow="Carreira"
              title="Defina sua direção profissional"
              description="Essas respostas serão usadas para recomendar certificações, projetos e ajustes de posicionamento."
            >
              <ToolField
                label="STACK ATUAL"
                onChange={(value) => onUpdate("currentStack", value)}
                placeholder="React, TypeScript, Node.js..."
                value={profile.currentStack}
              />
              <ToolField
                label="OBJETIVO DE CARREIRA"
                multiline
                onChange={(value) => onUpdate("careerGoal", value)}
                placeholder="Exemplo: conseguir primeira vaga internacional em frontend..."
                value={profile.careerGoal}
              />
              <StepActions canContinue={Boolean(profile.currentStack && profile.careerGoal)} onNext={goNext} />
            </OnboardingPanel>
          ) : null}

          {activeSection === "preferences" ? (
            <OnboardingPanel
              eyebrow="Preferências"
              title="Informe tempo, orçamento e foco de portfólio"
              description="Esses dados evitam novas perguntas nos módulos de certificações e projetos."
            >
              <div className="tool-grid">
                <ToolField
                  label="TEMPO SEMANAL"
                  onChange={(value) => onUpdate("weeklyHours", value)}
                  placeholder="8 horas"
                  value={profile.weeklyHours}
                />
                <ToolField
                  label="ORCAMENTO"
                  onChange={(value) => onUpdate("budget", value)}
                  placeholder="até 500 reais"
                  value={profile.budget}
                />
              </div>
              <ToolField
                label="OBJETIVO DO PORTFOLIO"
                onChange={(value) => onUpdate("portfolioGoal", value)}
                placeholder="provar UI, produto, backend..."
                value={profile.portfolioGoal}
              />
              <StepActions canContinue={Boolean(profile.weeklyHours && profile.portfolioGoal)} onNext={goNext} />
            </OnboardingPanel>
          ) : null}

          {activeSection === "finish" ? (
            <OnboardingPanel
              eyebrow="Perfil salvo"
              title="Onboarding pronto para alimentar os módulos"
              description="Agora LinkedIn, GitHub, certificações e projetos reutilizam esse perfil sem repetir perguntas."
            >
              <div className="onboarding-readiness">
                <ReadinessCard label="LinkedIn" ready={linkedinReady} />
                <ReadinessCard label="GitHub" ready={githubReady} />
                <ReadinessCard label="Certificações" ready={certificationReady} />
                <ReadinessCard label="Projetos" ready={projectReady} />
              </div>
              <button className="job-submit" disabled={!profileReady} onClick={onBack} type="button">
                VOLTAR PARA O HUB →
              </button>
            </OnboardingPanel>
          ) : null}
        </section>
      </section>
    </TerminalFrame>
  );
}

function OnboardingPanel({
  children,
  description,
  eyebrow,
  title,
}: {
  children: React.ReactNode;
  description: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="onboarding-panel__inner">
      <p className="kicker">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
      <div className="onboarding-panel__content">{children}</div>
    </div>
  );
}

function StepActions({
  canContinue,
  onNext,
  onSave,
}: {
  canContinue: boolean;
  onNext: () => void;
  onSave?: () => void;
}) {
  return (
    <div className="step-actions">
      {onSave ? (
        <button disabled={!canContinue} onClick={onSave} type="button">
          SALVAR ETAPA
        </button>
      ) : null}
      <button disabled={!canContinue} onClick={onNext} type="button">
        CONTINUAR →
      </button>
    </div>
  );
}

function ReadinessCard({ label, ready }: { label: string; ready: boolean }) {
  return (
    <article className={ready ? "readiness-card readiness-card--ready" : "readiness-card"}>
      <span>{ready ? "OK" : "--"}</span>
      <strong>{label}</strong>
    </article>
  );
}

function HomeScreen({
  onApplications,
  onCertifications,
  onOnboarding,
  onProjects,
  onPublicProfiles,
  onStart,
}: {
  onApplications: () => void;
  onCertifications: () => void;
  onOnboarding: () => void;
  onProjects: () => void;
  onPublicProfiles: () => void;
  onStart: () => void;
}) {
  return (
    <section className="home-screen">
      <header className="nav">
        <a className="logo" href="#">
          CONTEXT
          <small>[BETA]</small>
        </a>
        <nav className="nav__links" aria-label="Navegacao principal">
          <button type="button" onClick={onStart}>
            ANALISAR
          </button>
          <button type="button" onClick={onPublicProfiles}>
            LINKEDIN + GITHUB
          </button>
          <button type="button" onClick={onCertifications}>
            CERTIFICACOES
          </button>
          <button type="button" onClick={onProjects}>
            PROJETOS
          </button>
          <button type="button" onClick={onApplications}>
            VAGAS
          </button>
        </nav>
        <button className="login-btn" onClick={onOnboarding} type="button">
          PERFIL
        </button>
      </header>

      <div className="hero">
        <div className="hero__preview" aria-label="Preview da analise">
          <div className="preview__header">
            <span>CONTEXT SIGNAL OS</span>
            <span>◆ RADAR ATIVO</span>
          </div>
          <div className="preview__grid">
            <div className="resume-card">
              <div className="resume-card__name">PERFIL EM ANALISE</div>
              <div className="resume-card__meta">CV · LINKEDIN · GITHUB · PORTFOLIO · VAGA</div>
              <ResumeBars title="ADERENCIA ATS" values={[94, 82]} />
              <ResumeBars title="NARRATIVA PUBLICA" values={[73, 68]} />
              <ResumeBars title="PROVAS DE ENTREGA" values={[88, 76]} muted />
            </div>
            <div className="agent-card">
              <div className="agent-card__icons">◇ ▦ ⟡</div>
              <h2>TRIADE</h2>
              <p>OS AGENTES LEEM SINAIS DIFERENTES ANTES DE DAR O VEREDITO.</p>
              <div className="agent-card__list">
                <span>PRISMA / ATS + CV</span>
                <span>NEXUS / LINKEDIN + CARREIRA</span>
                <span>FORJA / GITHUB + PORTFOLIO</span>
              </div>
              <strong>▸ SINAIS EM SINCRONIA...</strong>
            </div>
          </div>
          <div className="preview__score">
            <span>RADAR DE ENTREVISTA</span>
            <strong>75</strong>
            <span>/100</span>
          </div>
        </div>

        <div className="hero__copy">
          <p className="hero__eyebrow">CONTEXT · CANDIDATE INTELLIGENCE</p>
          <h1>
            Você está a poucos ajustes <span>da vaga dos seus sonhos.</span>
          </h1>
          <p>
            CRUZE CURRICULO, LINKEDIN, GITHUB, PORTFOLIO E VAGA EM UM RADAR DE
            CANDIDATURA FEITO PARA MOSTRAR O QUE AINDA BLOQUEIA SUA ENTREVISTA.
          </p>
          <button className="hero-cta" onClick={onStart} type="button">
            &gt; ABRIR RADAR COM 3 AGENTES
          </button>
          <button className="sub-cta" onClick={onStart} type="button">
            NAO TEM CV? COLE SEU TEXTO EM 1 MIN →
          </button>
          <button className="sub-cta sub-cta--inline" onClick={onOnboarding} type="button">
            COMPLETAR ONBOARDING DO PERFIL →
          </button>
        </div>

        <div className="hero__full">
          <div className="module-tabs" aria-label="Modulos do hub">
            <button onClick={onStart} type="button">
              <b>01</b>
              <strong>Curriculo</strong>
              <span>Upload + vaga + diagnostico</span>
            </button>
            <button onClick={onPublicProfiles} type="button">
              <b>02</b>
              <strong>LinkedIn + GitHub</strong>
              <span>Duas analises na mesma pagina</span>
            </button>
            <button onClick={onCertifications} type="button">
              <b>03</b>
              <strong>Certificacoes</strong>
              <span>Proxima credencial ideal</span>
            </button>
            <button onClick={onProjects} type="button">
              <b>04</b>
              <strong>Projetos</strong>
              <span>Ideias para portfolio e CV</span>
            </button>
            <button onClick={onApplications} type="button">
              <b>05</b>
              <strong>Vagas</strong>
              <span>Base e status das aplicacoes</span>
            </button>
          </div>
          <div className="agent-roster">
            <span>
              <b>PRISMA</b>
              ATS + palavras-chave
            </span>
            <span>
              <b>NEXUS</b>
              LinkedIn + narrativa
            </span>
            <span>
              <b>FORJA</b>
              GitHub + portfolio
            </span>
          </div>
          <div className="hero__stats">
            <span>
              <strong>3</strong> AGENTES ESPECIALISTAS
            </span>
            <span>
              <strong>+52</strong> PONTOS POTENCIAIS NO CV
            </span>
            <span>
              <strong>5</strong> SINAIS DE CANDIDATURA
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function UploadScreen({
  canContinueResume,
  manualResume,
  onBack,
  onDrop,
  onFileInput,
  onManualResumeChange,
  onSelectFile,
  onSubmitManual,
  onUploadDragLeave,
  onUploadDragOver,
  status,
  uploadError,
  uploadedFile,
}: {
  canContinueResume: boolean;
  manualResume: string;
  onBack: () => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  onFileInput: (event: ChangeEvent<HTMLInputElement>) => void;
  onManualResumeChange: (value: string) => void;
  onSelectFile: () => void;
  onSubmitManual: () => void;
  onUploadDragLeave: () => void;
  onUploadDragOver: (event: DragEvent<HTMLDivElement>) => void;
  status: UploadStatus;
  uploadError: string;
  uploadedFile: string;
}) {
  return (
    <TerminalFrame icon=":P" action="[X] CLOSE" onAction={onBack}>
      <section
        className={`upload-zone upload-zone--${status}`}
        onClick={onSelectFile}
        onDragLeave={onUploadDragLeave}
        onDragOver={onUploadDragOver}
        onDrop={onDrop}
        role="button"
        tabIndex={0}
      >
        <h1>&gt; ARRASTE SEU ARQUIVO AQUI<span className="cursor" /></h1>
        <div className="file-icons" aria-hidden="true">
          <pre>{`┌──────┐\n│ .PDF │\n│      │\n│ ░░░░ │\n│ ░░░░ │\n│ ░░░░ │\n└──────┘`}</pre>
          <pre>{`┌──────┐\n│.DOCX │\n│      │\n│ ════ │\n│ ════ │\n│ ══   │\n└──────┘`}</pre>
        </div>
        <p>PDF · DOCX</p>
        <span>OU CLIQUE PARA SELECIONAR</span>
        <small>
          AO ENVIAR, CONCORDO COM A <b>POLITICA DE PRIVACIDADE</b> E AUTORIZO O
          PROCESSAMENTO DO MEU CURRICULO POR IA
        </small>
        {status === "uploading" ? <strong className="upload-status">LENDO ARQUIVO...</strong> : null}
        {status === "done" ? <strong className="upload-status">CURRICULO RECEBIDO: {uploadedFile}</strong> : null}
        {uploadError ? <strong className="upload-error">{uploadError}</strong> : null}
      </section>

      <section className="manual-resume" onClick={(event) => event.stopPropagation()}>
        <div>
          <p>OU COLE O TEXTO DO CURRICULO</p>
          <span>{manualResume.length.toLocaleString("pt-BR")} / 50.000 CARACTERES</span>
        </div>
        <textarea
          onChange={(event) => onManualResumeChange(event.target.value)}
          placeholder="Cole aqui o texto do curriculo se o PDF/DOCX nao puder ser lido..."
          value={manualResume}
        />
        <button disabled={!canContinueResume} onClick={onSubmitManual} type="button">
          &gt; CONTINUAR COM TEXTO
        </button>
      </section>
    </TerminalFrame>
  );
}

function ContextScreen({
  contextCompletion,
  form,
  onBack,
  onContinue,
  onStartResume,
  onUpdate,
}: {
  contextCompletion: number;
  form: AnalysisInput;
  onBack: () => void;
  onContinue: () => void;
  onStartResume: () => void;
  onUpdate: (field: keyof AnalysisInput, value: string) => void;
}) {
  return (
    <TerminalFrame icon=":C" action="[←] HOME" onAction={onBack}>
      <section className="context-step">
        <div className="context-step__left">
          <p className="kicker">FUNCIONALIDADE EXTRA · BASE CONTEXTUAL</p>
          <h1>Melhore LinkedIn, GitHub e portfolio fora do fluxo do currículo</h1>
          <p>
            Esta area serve para preparar seus sinais publicos. O fluxo principal de
            importar curriculo vai direto para a vaga, como no Curricu.lol.
          </p>
          <div className="context-meter">
            <span>FONTES CONECTADAS</span>
            <strong>{contextCompletion}/3</strong>
          </div>
          <button className="hero-cta hero-cta--compact" onClick={onContinue} type="button">
            &gt; SALVAR BASE CONTEXTUAL
          </button>
          <button className="sub-cta" onClick={onStartResume} type="button">
            IMPORTAR CURRICULO AGORA →
          </button>
        </div>
        <div className="context-fields">
          <ContextSourceCard
            label="LINKEDIN"
            badge="NARRATIVA"
            complete={Boolean(form.linkedinUrl.trim() || form.linkedinContext.trim())}
            description="Headline, About, trajetoria e aderencia publica ao cargo."
            urlPlaceholder="https://linkedin.com/in/seu-perfil"
            urlValue={form.linkedinUrl}
            contextPlaceholder="Cole headline, About, experiencias principais ou observacoes do perfil..."
            contextValue={form.linkedinContext}
            onUrlChange={(value) => onUpdate("linkedinUrl", value)}
            onContextChange={(value) => onUpdate("linkedinContext", value)}
          />
          <ContextSourceCard
            label="GITHUB"
            badge="PROVA TECNICA"
            complete={Boolean(form.githubUrl.trim() || form.githubContext.trim())}
            description="Repos, README, commits, stack, testes e maturidade tecnica."
            urlPlaceholder="https://github.com/seu-user"
            urlValue={form.githubUrl}
            contextPlaceholder="Cole repos fixados, projetos relevantes, stacks, READMEs ou pontos fortes..."
            contextValue={form.githubContext}
            onUrlChange={(value) => onUpdate("githubUrl", value)}
            onContextChange={(value) => onUpdate("githubContext", value)}
          />
          <ContextSourceCard
            label="PORTFOLIO"
            badge="CASES"
            complete={Boolean(form.portfolioUrl.trim() || form.portfolioContext.trim())}
            description="Cases, demos, screenshots, produto, storytelling e impacto."
            urlPlaceholder="https://seusite.com"
            urlValue={form.portfolioUrl}
            contextPlaceholder="Cole cases, links de demo, resultados, screenshots descritos ou papel nos projetos..."
            contextValue={form.portfolioContext}
            onUrlChange={(value) => onUpdate("portfolioUrl", value)}
            onContextChange={(value) => onUpdate("portfolioContext", value)}
          />
        </div>
      </section>
    </TerminalFrame>
  );
}

type PublicProfileBoxProps = {
  canSubmit: boolean;
  error: string;
  form: PublicProfileInput;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onUpdate: (field: keyof PublicProfileInput, value: string) => void;
  result: ToolResponse<PublicProfileResult> | null;
  status: ToolStatus;
};

function PublicProfilesScreen({
  github,
  linkedin,
  onBack,
}: {
  github: PublicProfileBoxProps;
  linkedin: PublicProfileBoxProps;
  onBack: () => void;
}) {
  return (
    <TerminalFrame icon="LI+GH" action="[←] HUB" onAction={onBack}>
      <section className="public-profiles-screen">
        <header className="public-profiles-header">
          <p className="kicker">ANALISE DE LINKEDIN E GITHUB</p>
          <h1>Fortaleça seus sinais públicos em uma página</h1>
          <p>
            Rode as duas leituras separadas sem sair do contexto: narrativa profissional
            no LinkedIn e prova técnica no GitHub.
          </p>
        </header>

        <div className="public-profile-grid">
          <PublicProfileBox kind="linkedin" {...linkedin} />
          <PublicProfileBox kind="github" {...github} />
        </div>
      </section>
    </TerminalFrame>
  );
}

function PublicProfileBox({
  canSubmit,
  error,
  form,
  kind,
  onSubmit,
  onUpdate,
  result,
  status,
}: PublicProfileBoxProps & {
  kind: PublicProfileKind;
}) {
  const isLinkedin = kind === "linkedin";
  const title = isLinkedin ? "Analise seu LinkedIn" : "Analise seu GitHub";
  const description = isLinkedin
    ? "A analise usa o conteudo de LinkedIn salvo no onboarding."
    : "A analise usa o conteudo de GitHub salvo no onboarding.";
  const savedContextLength = form.context.trim().length;

  return (
    <form className="public-profile-card" onSubmit={onSubmit}>
      <div className="public-profile-card__form">
        <div className="public-profile-card__head">
          <span>{isLinkedin ? "LI" : "GH"}</span>
          <div>
            <p className="kicker">{isLinkedin ? "NARRATIVA PUBLICA" : "PROVA TECNICA"}</p>
            <h2>{title}</h2>
          </div>
        </div>
        <p>{description}</p>
        <ToolField
          label="URL"
          onChange={(value) => onUpdate("url", value)}
          placeholder={isLinkedin ? "https://linkedin.com/in/seu-perfil" : "https://github.com/seu-user"}
          value={form.url}
        />
        <ToolField
          label="CARGO OU OBJETIVO ALVO"
          onChange={(value) => onUpdate("targetRole", value)}
          placeholder="Exemplo: AI Engineer"
          value={form.targetRole}
        />
        <div className="public-profile-source">
          <span>CONTEUDO DO ONBOARDING</span>
          <strong>
            {savedContextLength > 0
              ? `${savedContextLength.toLocaleString("pt-BR")} caracteres salvos`
              : "Conteudo nao informado"}
          </strong>
          <p>
            {savedContextLength > 0
              ? "Este modulo nao pede texto extra: ele roda com a base salva no perfil."
              : "Complete o onboarding para liberar esta analise."}
          </p>
        </div>
        <button className="job-submit" disabled={!canSubmit || status === "loading"} type="submit">
          {status === "loading" ? "ANALISANDO..." : "GERAR ANALISE →"}
        </button>
        {error ? <p className="upload-error">{error}</p> : null}
      </div>

      <aside className="public-profile-card__result">
        <ToolModeBadge mode={result?.mode} status={status} />
        {result ? <PublicProfileResultPanel result={result.result} /> : <EmptyToolState />}
      </aside>
    </form>
  );
}

function CertificationScreen({
  canSubmit,
  error,
  form,
  missingFields,
  onBack,
  onCompleteProfile,
  onSubmit,
  result,
  status,
}: {
  canSubmit: boolean;
  error: string;
  form: CertificationInput;
  missingFields: string[];
  onBack: () => void;
  onCompleteProfile: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  result: ToolResponse<CertificationResult> | null;
  status: ToolStatus;
}) {
  return (
    <TerminalFrame icon="CT" action="[←] HUB" onAction={onBack}>
      <section className="tool-screen">
        <form className="tool-form" onSubmit={onSubmit}>
          <p className="kicker">MODULO 04 · CERTIFICACOES</p>
          <h1>Descubra a certificacao certa para seu momento</h1>
          <p>
            A recomendacao usa automaticamente o perfil salvo no onboarding. Revise a
            base abaixo e rode a analise sem responder outro formulario.
          </p>

          <ProfileRunSummary
            items={[
              ["Senioridade", form.seniority],
              ["Area tech", form.targetArea],
              ["Stack", form.currentStack],
              ["Objetivo", form.careerGoal],
              ["Tempo semanal", form.weeklyHours],
              ["Orcamento", form.budget],
            ]}
            missingFields={missingFields}
            onCompleteProfile={onCompleteProfile}
          />

          <button className="job-submit" disabled={!canSubmit || status === "loading"} type="submit">
            {status === "loading" ? "CALCULANDO..." : "RECOMENDAR CERTIFICACAO →"}
          </button>
          {error ? <p className="upload-error">{error}</p> : null}
        </form>

        <aside className="tool-result">
          <ToolModeBadge mode={result?.mode} status={status} />
          {result ? <CertificationResultPanel result={result.result} /> : <EmptyToolState />}
        </aside>
      </section>
    </TerminalFrame>
  );
}

function ProjectIdeasScreen({
  canSubmit,
  error,
  form,
  missingFields,
  onBack,
  onCompleteProfile,
  onSubmit,
  result,
  status,
}: {
  canSubmit: boolean;
  error: string;
  form: ProjectIdeasInput;
  missingFields: string[];
  onBack: () => void;
  onCompleteProfile: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  result: ToolResponse<ProjectIdeasResult> | null;
  status: ToolStatus;
}) {
  return (
    <TerminalFrame icon="PJ" action="[←] HUB" onAction={onBack}>
      <section className="tool-screen">
        <form className="tool-form" onSubmit={onSubmit}>
          <p className="kicker">MODULO 05 · PROJETOS</p>
          <h1>Gere projetos que fortalecem curriculo e GitHub</h1>
          <p>
            As ideias usam o perfil salvo no onboarding: cargo alvo, stack, tempo e
            objetivo de portfolio. Rode direto quando a base estiver completa.
          </p>

          <ProfileRunSummary
            items={[
              ["Senioridade", form.seniority],
              ["Cargo alvo", form.targetRole],
              ["Stack", form.stack],
              ["Tempo semanal", form.weeklyHours],
              ["Objetivo do portfolio", form.portfolioGoal],
            ]}
            missingFields={missingFields}
            onCompleteProfile={onCompleteProfile}
          />

          <button className="job-submit" disabled={!canSubmit || status === "loading"} type="submit">
            {status === "loading" ? "GERANDO..." : "GERAR IDEIAS DE PROJETOS →"}
          </button>
          {error ? <p className="upload-error">{error}</p> : null}
        </form>

        <aside className="tool-result">
          <ToolModeBadge mode={result?.mode} status={status} />
          {result ? <ProjectIdeasResultPanel result={result.result} /> : <EmptyToolState />}
        </aside>
      </section>
    </TerminalFrame>
  );
}

function ProfileRunSummary({
  items,
  missingFields,
  onCompleteProfile,
}: {
  items: Array<[string, string]>;
  missingFields: string[];
  onCompleteProfile: () => void;
}) {
  return (
    <section className="profile-run-summary">
      <div className="profile-run-summary__head">
        <span>BASE DO ONBOARDING</span>
        <strong>{missingFields.length === 0 ? "PRONTA" : "INCOMPLETA"}</strong>
      </div>
      <div className="profile-run-grid">
        {items.map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value || "Nao informado"}</strong>
          </article>
        ))}
      </div>
      {missingFields.length > 0 ? (
        <div className="profile-run-missing">
          <strong>Complete o onboarding antes de rodar</strong>
          <p>Faltam: {missingFields.join(", ")}.</p>
          <button onClick={onCompleteProfile} type="button">
            COMPLETAR PERFIL →
          </button>
        </div>
      ) : null}
    </section>
  );
}

function ApplicationsScreen({
  applications,
  draft,
  filter,
  isAdding,
  onBack,
  onCancelAdd,
  onDraftChange,
  onFilterChange,
  onStartAdd,
  onStatusChange,
  onSubmit,
}: {
  applications: JobApplication[];
  draft: JobApplicationDraft;
  filter: ApplicationStatus | "all";
  isAdding: boolean;
  onBack: () => void;
  onCancelAdd: () => void;
  onDraftChange: (field: keyof JobApplicationDraft, value: string) => void;
  onFilterChange: (status: ApplicationStatus | "all") => void;
  onStartAdd: () => void;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const statusCounts = useMemo(
    () =>
      applicationStatuses.reduce<Record<ApplicationStatus, number>>(
        (counts, status) => ({
          ...counts,
          [status]: applications.filter((application) => application.status === status).length,
        }),
        {
          saved: 0,
          applied: 0,
          screening: 0,
          interview: 0,
          technical: 0,
          offer: 0,
          rejected: 0,
        },
      ),
    [applications],
  );
  const visibleApplications = useMemo(
    () =>
      filter === "all"
        ? applications
        : applications.filter((application) => application.status === filter),
    [applications, filter],
  );
  const activeApplications = applications.filter(
    (application) => !(["offer", "rejected"] as ApplicationStatus[]).includes(application.status),
  ).length;
  const canSave = draft.company.trim().length >= 2 && draft.role.trim().length >= 2;

  return (
    <TerminalFrame icon="VG" action="[←] HUB" onAction={onBack}>
      <section className="applications-screen">
        <aside className="applications-sidebar">
          <p className="kicker">MODULO 06 · VAGAS APLICADAS</p>
          <h1>Pipeline de vagas</h1>
          <p>
            Acompanhe cada candidatura em uma base unica, com status, origem e
            proximas acoes.
          </p>

          <div className="applications-kpis">
            <article>
              <span>Total</span>
              <strong>{applications.length}</strong>
            </article>
            <article>
              <span>Ativas</span>
              <strong>{activeApplications}</strong>
            </article>
            <article>
              <span>Entrevistas</span>
              <strong>{statusCounts.interview + statusCounts.technical}</strong>
            </article>
          </div>

          <div className="application-filters" aria-label="Filtrar candidaturas por status">
            <button
              className={filter === "all" ? "active" : ""}
              onClick={() => onFilterChange("all")}
              type="button"
            >
              <span>Todas</span>
              <strong>{applications.length}</strong>
            </button>
            {applicationStatuses.map((status) => {
              const meta = getApplicationStatusMeta(status);
              return (
                <button
                  className={filter === status ? "active" : ""}
                  key={status}
                  onClick={() => onFilterChange(status)}
                  type="button"
                >
                  <span>{meta.label}</span>
                  <strong>{statusCounts[status]}</strong>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="applications-main">
          <div className="applications-toolbar">
            <div>
              <span>PIPELINE LOCAL</span>
              <strong>{visibleApplications.length} vagas no recorte</strong>
            </div>
            <button onClick={onStartAdd} type="button">
              + ADICIONAR VAGA
            </button>
          </div>

          {isAdding ? (
            <form className="application-form" onSubmit={onSubmit}>
              <div className="tool-grid">
                <ToolField
                  label="EMPRESA"
                  onChange={(value) => onDraftChange("company", value)}
                  placeholder="Vercel"
                  value={draft.company}
                />
                <ToolField
                  label="CARGO"
                  onChange={(value) => onDraftChange("role", value)}
                  placeholder="Frontend Engineer"
                  value={draft.role}
                />
              </div>
              <div className="tool-grid">
                <ToolField
                  label="LINK DA VAGA"
                  onChange={(value) => onDraftChange("link", value)}
                  placeholder="https://empresa.com/careers/vaga"
                  value={draft.link}
                />
                <ToolField
                  label="FONTE"
                  onChange={(value) => onDraftChange("source", value)}
                  placeholder="LinkedIn, indicacao, site..."
                  value={draft.source}
                />
              </div>
              <div className="application-form__row">
                <label className="tool-field">
                  <span>STATUS</span>
                  <select
                    onChange={(event) => onDraftChange("status", event.target.value)}
                    value={draft.status}
                  >
                    {applicationStatuses.map((status) => (
                      <option key={status} value={status}>
                        {getApplicationStatusMeta(status).label}
                      </option>
                    ))}
                  </select>
                </label>
                <ToolField
                  label="DATA DA APLICACAO"
                  onChange={(value) => onDraftChange("appliedAt", value)}
                  placeholder="2026-05-23"
                  value={draft.appliedAt}
                />
              </div>
              <div className="tool-grid">
                <ToolField
                  label="LOCAL"
                  onChange={(value) => onDraftChange("location", value)}
                  placeholder="Remoto, Sao Paulo..."
                  value={draft.location}
                />
                <ToolField
                  label="FAIXA"
                  onChange={(value) => onDraftChange("salaryRange", value)}
                  placeholder="R$ 8k - 12k"
                  value={draft.salaryRange}
                />
              </div>
              <ToolField
                label="NOTAS"
                multiline
                onChange={(value) => onDraftChange("notes", value)}
                placeholder="O que precisa preparar, contato, etapa atual, observacoes..."
                value={draft.notes}
              />
              <div className="application-form__actions">
                <button disabled={!canSave} type="submit">
                  SALVAR VAGA →
                </button>
                <button onClick={onCancelAdd} type="button">
                  CANCELAR
                </button>
              </div>
            </form>
          ) : null}

          <div className="applications-list">
            {visibleApplications.length > 0 ? (
              visibleApplications.map((application) => (
                <ApplicationCard
                  application={application}
                  key={application.id}
                  onStatusChange={onStatusChange}
                />
              ))
            ) : (
              <div className="applications-empty">
                <span>Ø</span>
                <strong>Nenhuma vaga nesse status</strong>
                <p>Troque o filtro ou adicione uma candidatura para alimentar a base.</p>
                {filter !== "all" ? (
                  <button onClick={() => onFilterChange("all")} type="button">
                    VER TODAS →
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </section>
      </section>
    </TerminalFrame>
  );
}

function ApplicationCard({
  application,
  onStatusChange,
}: {
  application: JobApplication;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
}) {
  const meta = getApplicationStatusMeta(application.status);

  return (
    <article className="application-card">
      <div className="application-card__status">
        <span className={`application-status application-status--${meta.tone}`}>{meta.label}</span>
        <select
          aria-label={`Alterar status de ${application.company}`}
          onChange={(event) => onStatusChange(application.id, event.target.value as ApplicationStatus)}
          value={application.status}
        >
          {applicationStatuses.map((status) => (
            <option key={status} value={status}>
              {getApplicationStatusMeta(status).label}
            </option>
          ))}
        </select>
      </div>

      <div className="application-card__body">
        <div>
          <h2>{application.role}</h2>
          <p>{application.company}</p>
        </div>
        <div className="application-card__meta">
          <span>{application.appliedAt || "Sem data"}</span>
          <span>{application.location || "Local nao informado"}</span>
          <span>{application.salaryRange || "Faixa nao informada"}</span>
          <span>{application.source || "Fonte nao informada"}</span>
        </div>
        {application.notes ? <p className="application-card__notes">{application.notes}</p> : null}
      </div>

      <div className="application-card__footer">
        {application.link ? (
          <a href={application.link} rel="noreferrer" target="_blank">
            ABRIR VAGA ↗
          </a>
        ) : (
          <span>SEM LINK</span>
        )}
        <small>Atualizada em {formatApplicationDate(application.updatedAt)}</small>
      </div>
    </article>
  );
}

function formatApplicationDate(value: string): string {
  if (!value) {
    return "data desconhecida";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function JobScreen({
  analysisError,
  canAnalyze,
  form,
  onBack,
  onSubmit,
  onTemplate,
  onUpdate,
}: {
  analysisError: string;
  canAnalyze: boolean;
  form: AnalysisInput;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onTemplate: (value: string) => void;
  onUpdate: (field: keyof AnalysisInput, value: string) => void;
}) {
  return (
    <TerminalFrame icon=";)" action="[←] VOLTAR" onAction={onBack}>
      <form className="job-step" onSubmit={onSubmit}>
        <section className="job-main">
          <h1>Cole a descricao da vaga</h1>
          <div className="why-box">
            <strong>[-] POR QUE COLAR A DESCRICAO DA VAGA?</strong>
            <p>
              A melhor forma de <span>garantir sua contratacao</span> e fazer com que
              voce seja o candidato ideal, <span>um match perfeito</span>. Para isso,
              precisamos entender o que a empresa esta buscando.
            </p>
          </div>
          <textarea
            className="job-textarea"
            onChange={(event) => onUpdate("jobDescription", event.target.value)}
            placeholder="Exemplo: Desenvolvedor Full Stack Senior&#10;&#10;Requisitos:&#10;- 5+ anos de experiencia com React e Node.js&#10;- Experiencia com TypeScript e testes automatizados&#10;- Conhecimento em arquitetura de microsservicos&#10;&#10;Responsabilidades:&#10;- Desenvolver e manter aplicacoes web&#10;- Colaborar com equipes de design e produto"
            value={form.jobDescription}
          />
          <div className="char-row">
            <span>{form.jobDescription.length.toLocaleString("pt-BR")} / 10.000</span>
          </div>
          <button className="job-submit" disabled={!canAnalyze} type="submit">
            INICIAR DIAGNOSTICO COMPLETO →
          </button>
          {analysisError ? <p className="upload-error">{analysisError}</p> : null}
        </section>
        <aside className="templates">
          <p>OU ESCOLHA UM TEMPLATE</p>
          {jobTemplates.map((template) => (
            <button key={template.label} onClick={() => onTemplate(template.text)} type="button">
              {template.label}
            </button>
          ))}
        </aside>
      </form>
    </TerminalFrame>
  );
}

function ProcessingScreen({ progress }: { progress: number }) {
  const activeIndex = Math.min(Math.floor((progress / 100) * processingLogs.length), processingLogs.length - 1);

  return (
    <section className="processing-screen">
      <button className="processing-close" type="button">
        ×
      </button>
      <div className="processing-left">
        <p className="brand-small">CONTEXT</p>
        <h1>ANALISANDO SEU CURRICULO</h1>
        <h2>3 AGENTES ESTAO CRUZANDO CV, VAGA E SINAIS PUBLICOS</h2>
        <div className="main-progress">
          <span style={{ width: `${progress}%` }} />
        </div>
        <strong>{Math.round(progress)}%</strong>
        <div className="processing-steps">
          {processingLogs.map((log, index) => (
            <div className={index <= activeIndex ? "processing-step active" : "processing-step"} key={log}>
              <span>{index < activeIndex ? "✓" : index === activeIndex ? "○" : "·"}</span>
              <div>
                <p>{log}</p>
                <code>[ {"░".repeat(index <= activeIndex ? 8 : 3).padEnd(8, " ")} ]</code>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="processing-right">
        <p className="game-hint">
          <span>!</span> APERTE [SPACE] PARA JOGAR ENQUANTO ESPERA
        </p>
        <div className="video-box">
          <div className="avatar-box">CV</div>
          <strong>EQUIPE CONTEXT</strong>
          <p>{transcript[Math.min(activeIndex, transcript.length - 1)]?.[1]}</p>
          <div className="video-controls">
            <span>0:{String(Math.min(activeIndex * 10, 59)).padStart(2, "0")}</span>
            <div>
              <span style={{ width: `${progress}%` }} />
            </div>
            <span>1:30</span>
            <b>AUTO-PLAY</b>
          </div>
        </div>
        <div className="transcript">
          <h3>TRANSCRICAO</h3>
          {transcript.map(([time, text], index) => (
            <p className={index <= activeIndex ? "active" : ""} key={time}>
              <span>{time}</span> {text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

function ResultScreen({
  response,
  onBackToJob,
  onRestart,
}: {
  response: AnalyzeResponse;
  onBackToJob: () => void;
  onRestart: () => void;
}) {
  const { analysis } = response;
  const priorityActions = [
    ...analysis.gaps.map((gap) => gap.action),
    ...analysis.linkedinReview.actions,
    ...analysis.githubReview.actions,
    ...analysis.portfolioReview.actions,
  ].slice(0, 3);

  return (
    <TerminalFrame icon=":)" action="[↻] NOVA ANALISE" onAction={onRestart}>
      <section className="result-screen result-screen--friendly">
        <header className="result-overview">
          <div className="result-score-card">
            <span>{response.mode === "live" ? "OPENAI LIVE" : "DEMO FALLBACK"}</span>
            <strong>{analysis.contextScore}</strong>
            <small>/100</small>
            <p>Radar de candidatura</p>
          </div>

          <div className="result-summary-card">
            <p className="kicker">DIAGNOSTICO DO CURRICULO</p>
            <h1>O que esta bloqueando sua entrevista</h1>
            <p>{analysis.summary}</p>
            {response.error ? <strong className="quota-warning">Fallback ativado: {response.error}</strong> : null}
            <button className="hero-cta hero-cta--compact" onClick={onBackToJob} type="button">
              AJUSTAR VAGA →
            </button>
          </div>

          <div className="result-priority-card">
            <span>PROXIMAS ACOES</span>
            {priorityActions.map((action, index) => (
              <p key={action}>
                <b>{String(index + 1).padStart(2, "0")}</b>
                {action}
              </p>
            ))}
          </div>
        </header>

        <section className="result-signal-strip" aria-label="Sinais medidos">
          {analysis.sourceScores.map((source) => (
            <article key={source.label}>
              <span>{sourceAbbreviations[source.label]}</span>
              <div>
                <strong>{source.label}</strong>
                <div>
                  <i style={{ width: `${source.score}%` }} />
                </div>
              </div>
              <b>{source.score}</b>
            </article>
          ))}
        </section>

        <div className="result-grid">
          <Panel title="LACUNAS CRITICAS">
            {analysis.gaps.map((gap) => (
              <article className={`gap gap--${gap.severity}`} key={gap.title}>
                <span>{gap.severity}</span>
                <h3>{gap.title}</h3>
                <p>{gap.evidence}</p>
                <strong>{gap.action}</strong>
              </article>
            ))}
          </Panel>

          <Panel title="PLANO DE 7 DIAS">
            <ol className="plan-list">
              {analysis.sevenDayPlan.map((item, index) => (
                <li key={item}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {item}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="SNIPPETS PRONTOS">
            <div className="snippet-list">
              {analysis.snippets.map((snippet) => (
                <article className="snippet" key={snippet.label}>
                  <h3>{snippet.label}</h3>
                  <p>{snippet.text}</p>
                </article>
              ))}
            </div>
          </Panel>
        </div>
      </section>
    </TerminalFrame>
  );
}

function TerminalFrame({
  action,
  children,
  icon,
  onAction,
}: {
  action: string;
  children: React.ReactNode;
  icon: string;
  onAction: () => void;
}) {
  return (
    <section className="terminal-frame">
      <header className="terminal-frame__header">
        <button className="terminal-frame__back" onClick={onAction} type="button">
          {action}
        </button>
        <span className="terminal-frame__brand">{icon}</span>
      </header>
      {children}
    </section>
  );
}

function ContextSourceCard({
  badge,
  complete,
  contextPlaceholder,
  contextValue,
  description,
  label,
  onContextChange,
  onUrlChange,
  urlPlaceholder,
  urlValue,
}: {
  badge: string;
  complete: boolean;
  contextPlaceholder: string;
  contextValue: string;
  description: string;
  label: string;
  onContextChange: (value: string) => void;
  onUrlChange: (value: string) => void;
  urlPlaceholder: string;
  urlValue: string;
}) {
  return (
    <section className={complete ? "context-source context-source--complete" : "context-source"}>
      <div className="context-source__head">
        <span>{label}</span>
        <strong>{complete ? "ONLINE" : badge}</strong>
      </div>
      <p>{description}</p>
      <label>
        URL
        <input
          onChange={(event) => onUrlChange(event.target.value)}
          placeholder={urlPlaceholder}
          type="url"
          value={urlValue}
        />
      </label>
      <label>
        CONTEXTO COLADO
        <textarea
          onChange={(event) => onContextChange(event.target.value)}
          placeholder={contextPlaceholder}
          value={contextValue}
        />
      </label>
    </section>
  );
}

function ToolField({
  label,
  multiline = false,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  multiline?: boolean;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <label className="tool-field">
      <span>{label}</span>
      {multiline ? (
        <textarea
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          value={value}
        />
      ) : (
        <input
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          type="text"
          value={value}
        />
      )}
    </label>
  );
}

function ToolModeBadge({
  mode,
  status,
}: {
  mode?: "live" | "demo";
  status: ToolStatus;
}) {
  const statusLabel: Record<ToolStatus, string> = {
    idle: "AGUARDANDO INPUT",
    loading: "AGENTES EM EXECUCAO",
    done: "ANALISE PRONTA",
    error: "FALHA NA ANALISE",
  };

  return (
    <div className="tool-mode">
      <span>{statusLabel[status]}</span>
      <strong>{mode === "live" ? "OPENAI LIVE" : mode === "demo" ? "DEMO FALLBACK" : "SEM RESULTADO"}</strong>
    </div>
  );
}

function EmptyToolState() {
  return (
    <div className="empty-tool">
      <span>◇</span>
      <h2>Resultado aparece aqui</h2>
      <p>
        Cole contexto real e execute o modulo. A resposta usa apenas o que voce
        fornecer, sem scraping automatico.
      </p>
    </div>
  );
}

function ActionList({ title, values }: { title: string; values: string[] }) {
  return (
    <div className="mini-list">
      <strong>{title}</strong>
      {values.slice(0, 2).map((value) => (
        <p key={value}>▸ {value}</p>
      ))}
    </div>
  );
}

function PublicProfileResultPanel({ result }: { result: PublicProfileResult }) {
  return (
    <div className="tool-result-panel">
      <div className="tool-score">
        <strong>{result.score}</strong>
        <span>/100</span>
      </div>
      <p>{result.summary}</p>
      <ActionList title="FORCAS" values={result.strengths} />
      <ActionList title="LACUNAS" values={result.gaps} />
      <ActionList title="ACOES" values={result.actions} />
      <div className="tool-snippet">
        <strong>VERSAO SUGERIDA</strong>
        <blockquote>{result.rewrittenProfile}</blockquote>
      </div>
    </div>
  );
}

function CertificationResultPanel({ result }: { result: CertificationResult }) {
  return (
    <div className="tool-result-panel">
      <div className="tool-score">
        <strong>{result.fitScore}</strong>
        <span>/100 FIT</span>
      </div>
      <h2>{result.recommendedCertification}</h2>
      <p>{result.reason}</p>
      <ActionList title="ALTERNATIVAS" values={result.alternatives} />
      <ActionList title="NAO VALE SE" values={result.notWorthItIf} />
      <div className="tool-snippet">
        <strong>PLANO DE ESTUDO</strong>
        <ol className="tool-ordered">
          {result.studyPlan.slice(0, 5).map((item, index) => (
            <li key={item}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              {item}
            </li>
          ))}
        </ol>
      </div>
      <div className="tool-snippet">
        <strong>SNIPPET PARA CV</strong>
        <blockquote>{result.resumeSnippet}</blockquote>
      </div>
      <div className="tool-snippet">
        <strong>SNIPPET PARA LINKEDIN</strong>
        <blockquote>{result.linkedinSnippet}</blockquote>
      </div>
    </div>
  );
}

function ProjectIdeasResultPanel({ result }: { result: ProjectIdeasResult }) {
  return (
    <div className="tool-result-panel">
      <p>{result.summary}</p>
      <div className="project-ideas">
        {result.ideas.map((idea, index) => (
          <article className="project-idea" key={idea.title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <h2>{idea.title}</h2>
            <p>{idea.objective}</p>
            <ActionList title="FEATURES" values={idea.features} />
            <ActionList title="STACK" values={idea.stack} />
            <div className="tool-snippet">
              <strong>README</strong>
              <blockquote>{idea.readmeAngle}</blockquote>
            </div>
            <div className="tool-snippet">
              <strong>APRESENTACAO</strong>
              <blockquote>{idea.presentation}</blockquote>
            </div>
          </article>
        ))}
      </div>
      <div className="tool-snippet tool-snippet--next">
        <strong>PROXIMA ACAO</strong>
        <blockquote>{result.nextAction}</blockquote>
      </div>
    </div>
  );
}

function Panel({
  children,
  title,
  wide = false,
}: {
  children: React.ReactNode;
  title: string;
  wide?: boolean;
}) {
  return (
    <section className={wide ? "result-panel result-panel--wide" : "result-panel"}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function ResumeBars({ muted = false, title, values }: { muted?: boolean; title: string; values: number[] }) {
  return (
    <div className={muted ? "resume-bars resume-bars--muted" : "resume-bars"}>
      <span>▸ {title}</span>
      {values.map((value) => (
        <i key={value} style={{ width: `${value}%` }} />
      ))}
    </div>
  );
}
