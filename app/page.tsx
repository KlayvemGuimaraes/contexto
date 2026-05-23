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
import type { AnalysisInput, AnalysisResult, SourceLabel, SourceReview } from "@/src/lib/analysis";

type Step = "home" | "upload" | "context" | "job" | "processing" | "result";
type UploadStatus = "idle" | "dragging" | "uploading" | "done" | "error";

type AnalyzeResponse = {
  mode: "live" | "demo";
  analysis: AnalysisResult;
  error?: string;
};

type UploadResponse = {
  text: string;
  fileName: string;
  charCount: number;
  error?: string;
};

const emptyInput: AnalysisInput = {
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
  const [step, setStep] = useState<Step>("home");
  const [form, setForm] = useState<AnalysisInput>(emptyInput);
  const [manualResume, setManualResume] = useState("");
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [uploadedFile, setUploadedFile] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [processingProgress, setProcessingProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  function updateField(field: keyof AnalysisInput, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function resetFlow() {
    setStep("home");
    setForm(emptyInput);
    setManualResume("");
    setUploadStatus("idle");
    setUploadedFile("");
    setUploadError("");
    setAnalysisError("");
    setResult(null);
    setProcessingProgress(0);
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

      setForm((current) => ({ ...current, resume: payload.text }));
      setUploadedFile(`${payload.fileName} · ${payload.charCount.toLocaleString("pt-BR")} caracteres`);
      setUploadStatus("done");
      window.localStorage.setItem("context-cv:last-resume", payload.text);
      window.setTimeout(() => setStep("job"), 420);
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
    setForm((current) => ({ ...current, resume }));
    setUploadedFile("texto colado manualmente");
    setStep("job");
  }

  async function startAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAnalyze) {
      return;
    }

    setStep("processing");
    setResult(null);
    setAnalysisError("");
    setProcessingProgress(5);

    const startedAt = Date.now();

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, forceDemo: false }),
      });
      const payload = (await response.json()) as AnalyzeResponse & { error?: string };

      if (!response.ok || !payload.analysis) {
        throw new Error(payload.error ?? "Falha ao analisar candidatura.");
      }

      const remainingDelay = Math.max(2400 - (Date.now() - startedAt), 0);
      setResult(payload);
      window.localStorage.setItem("context-cv:last-result", JSON.stringify(payload));
      window.localStorage.setItem("context-cv:last-input", JSON.stringify(form));
      window.setTimeout(() => {
        setProcessingProgress(100);
        setStep("result");
      }, remainingDelay);
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Falha inesperada.");
      setStep("job");
    }
  }

  return (
    <main className={`app app--${step}`}>
      {step === "home" ? (
        <HomeScreen
          onContext={() => setStep("context")}
          onStart={() => setStep("upload")}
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

function HomeScreen({
  onContext,
  onStart,
}: {
  onContext: () => void;
  onStart: () => void;
}) {
  return (
    <section className="home-screen">
      <header className="nav">
        <a className="logo" href="#">
          CONTEXT<span>.CV</span>
          <small>[BETA]</small>
        </a>
        <nav className="nav__links" aria-label="Navegacao principal">
          <button type="button" onClick={onStart}>
            ANALISAR
          </button>
          <button type="button" onClick={onStart}>
            IMPORTAR CV
          </button>
          <button type="button" onClick={onContext}>
            BASE CONTEXTUAL
          </button>
        </nav>
        <button className="login-btn" type="button">
          ENTRAR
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
            <strong>45</strong>
            <span>/100</span>
          </div>
        </div>

        <div className="hero__copy">
          <p className="hero__eyebrow">CONTEXT.CV · CANDIDATE INTELLIGENCE</p>
          <h1>
            SEU PERFIL NAO E UM PDF. <span>E UM SISTEMA DE SINAIS.</span>
          </h1>
          <p>
            CRUZE CURRICULO, LINKEDIN, GITHUB, PORTFOLIO E VAGA EM UM RADAR DE
            CANDIDATURA FEITO PARA MOSTRAR O QUE AINDA BLOQUEIA SUA ENTREVISTA.
          </p>
          <button className="hero-cta" onClick={onStart} type="button">
            &gt; ABRIR RADAR COM 3 AGENTES (GRATIS)
          </button>
          <button className="sub-cta" onClick={onStart} type="button">
            NAO TEM CV? COLE SEU TEXTO EM 1 MIN →
          </button>
          <button className="sub-cta sub-cta--inline" onClick={onContext} type="button">
            OU MELHORE LINKEDIN, GITHUB E PORTFOLIO SEPARADAMENTE →
          </button>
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
              <strong>+8.240</strong> ANALISES
            </span>
            <span>
              <strong>+52</strong> PONTOS NO SCORE
            </span>
            <span>
              <strong>3</strong> AGENTES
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
        <p className="brand-small">CONTEXT.CV</p>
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
          <strong>EQUIPE CONTEXT.CV</strong>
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
  const reviews = [
    { label: "LINKEDIN", code: "LI", review: analysis.linkedinReview },
    { label: "GITHUB", code: "GH", review: analysis.githubReview },
    { label: "PORTFOLIO", code: "PF", review: analysis.portfolioReview },
  ];
  const priorityActions = [
    ...analysis.gaps.map((gap) => gap.action),
    ...analysis.linkedinReview.actions,
    ...analysis.githubReview.actions,
    ...analysis.portfolioReview.actions,
  ].slice(0, 3);

  return (
    <TerminalFrame icon=":)" action="[↻] NOVA ANALISE" onAction={onRestart}>
      <section className="result-screen">
        <div className="radar-board">
          <div className="result-score">
            <p>{response.mode === "live" ? "OPENAI LIVE" : "DEMO FALLBACK"}</p>
            <h1>{analysis.contextScore}</h1>
            <span>/100</span>
            <h2>RADAR DE CANDIDATURA</h2>
            <p>{analysis.summary}</p>
            {response.error ? <strong className="quota-warning">Fallback ativado: {response.error}</strong> : null}
            <button className="sub-cta" onClick={onBackToJob} type="button">
              AJUSTAR VAGA →
            </button>
          </div>

          <div className="radar-sources">
            <h2>SINAIS MEDIDOS</h2>
            {analysis.sourceScores.map((source) => (
              <div className="radar-source" key={source.label}>
                <span>{sourceAbbreviations[source.label]}</span>
                <strong>{source.label}</strong>
                <div>
                  <i style={{ width: `${source.score}%` }} />
                </div>
                <b>{source.score}</b>
              </div>
            ))}
          </div>

          <div className="radar-priority">
            <h2>BLOQUEIOS E ACOES</h2>
            <div>
              <strong>TOP BLOQUEIOS</strong>
              {analysis.gaps.slice(0, 3).map((gap) => (
                <p key={gap.title}>▸ {gap.title}</p>
              ))}
            </div>
            <div>
              <strong>ACOES DE IMPACTO</strong>
              {priorityActions.map((action) => (
                <p key={action}>▸ {action}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="result-grid">
          <Panel title="3 AGENTES ESPECIALISTAS">
            <div className="agent-insight-list">
              {analysis.agentInsights.map((agent) => (
                <article className="agent-insight" key={agent.name}>
                  <span>{agent.name.slice(0, 2).toUpperCase()}</span>
                  <div>
                    <h3>{agent.name}</h3>
                    <strong>{agent.role}</strong>
                    <p>{agent.finding}</p>
                    <b>{agent.recommendation}</b>
                  </div>
                </article>
              ))}
            </div>
          </Panel>

          <Panel title="AVALIACOES INDIVIDUAIS" wide>
            <div className="review-list">
              {reviews.map((item) => (
                <SourceReviewCard
                  code={item.code}
                  key={item.label}
                  label={item.label}
                  review={item.review}
                />
              ))}
            </div>
          </Panel>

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
        <button onClick={onAction} type="button">
          {icon}
        </button>
        <button onClick={onAction} type="button">
          {action}
        </button>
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

function SourceReviewCard({
  code,
  label,
  review,
}: {
  code: string;
  label: string;
  review: SourceReview;
}) {
  return (
    <article className="source-review">
      <div className="source-review__head">
        <span>{code}</span>
        <div>
          <h3>{label}</h3>
          <strong>{review.score}/100</strong>
        </div>
      </div>
      <p>{review.diagnosis}</p>
      <ActionList title="FORCAS" values={review.strengths} />
      <ActionList title="LACUNAS" values={review.gaps} />
      <ActionList title="ACOES" values={review.actions} />
      <blockquote>{review.suggestedRewrite}</blockquote>
    </article>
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
