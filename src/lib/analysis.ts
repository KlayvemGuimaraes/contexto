export type AnalysisInput = {
  resume: string;
  linkedinUrl: string;
  linkedinContext: string;
  githubUrl: string;
  githubContext: string;
  portfolioUrl: string;
  portfolioContext: string;
  jobDescription: string;
};

export type SourceLabel = "CV" | "LinkedIn" | "GitHub" | "Portfolio" | "Vaga";

export type SourceScore = {
  label: SourceLabel;
  score: number;
  signal: string;
};

export type Gap = {
  title: string;
  severity: "high" | "medium" | "low";
  evidence: string;
  action: string;
};

export type Evidence = {
  source: SourceLabel;
  title: string;
  detail: string;
};

export type Snippet = {
  label: string;
  text: string;
};

export type AgentInsight = {
  name: "Prisma" | "Nexus" | "Forja";
  role: string;
  focus: string;
  finding: string;
  recommendation: string;
};

export type SourceReview = {
  score: number;
  diagnosis: string;
  strengths: string[];
  gaps: string[];
  actions: string[];
  suggestedRewrite: string;
};

export type AnalysisResult = {
  contextScore: number;
  summary: string;
  agentInsights: AgentInsight[];
  sourceScores: SourceScore[];
  linkedinReview: SourceReview;
  githubReview: SourceReview;
  portfolioReview: SourceReview;
  gaps: Gap[];
  evidence: Evidence[];
  sevenDayPlan: string[];
  snippets: Snippet[];
};

export type ValidationResult =
  | { ok: true; input: AnalysisInput }
  | { ok: false; message: string };

const sourceLabels: SourceLabel[] = ["CV", "LinkedIn", "GitHub", "Portfolio", "Vaga"];

const defaultSignals: Record<SourceLabel, string> = {
  CV: "Estrutura analisada; priorize impacto, métricas e palavras-chave da vaga.",
  LinkedIn: "Perfil usado como prova de posicionamento público e narrativa profissional.",
  GitHub: "Projetos públicos usados para validar stack, consistência e profundidade técnica.",
  Portfolio: "Portfólio usado para avaliar clareza de cases, produto e prova visual.",
  Vaga: "Descrição usada como alvo para mapear aderência e lacunas.",
};

export function buildAnalyzePrompt(input: AnalysisInput): string {
  return [
    "Você é um estrategista de carreira para candidatos tech early-career.",
    "Analise as evidências abaixo e gere SOMENTE JSON válido, sem markdown.",
    "O produto chama Context.cv e precisa de recomendações específicas, acionáveis e em pt-BR.",
    "",
    "Schema obrigatório:",
    "{",
    '  "contextScore": number,',
    '  "summary": string,',
    '  "agentInsights": [{"name":"Prisma|Nexus|Forja","role":string,"focus":string,"finding":string,"recommendation":string}],',
    '  "sourceScores": [{"label":"CV|LinkedIn|GitHub|Portfolio|Vaga","score":number,"signal":string}],',
    '  "linkedinReview": {"score":number,"diagnosis":string,"strengths":[string],"gaps":[string],"actions":[string],"suggestedRewrite":string},',
    '  "githubReview": {"score":number,"diagnosis":string,"strengths":[string],"gaps":[string],"actions":[string],"suggestedRewrite":string},',
    '  "portfolioReview": {"score":number,"diagnosis":string,"strengths":[string],"gaps":[string],"actions":[string],"suggestedRewrite":string},',
    '  "gaps": [{"title":string,"severity":"high|medium|low","evidence":string,"action":string}],',
    '  "evidence": [{"source":"CV|LinkedIn|GitHub|Portfolio|Vaga","title":string,"detail":string}],',
    '  "sevenDayPlan": [string,string,string,string,string,string,string],',
    '  "snippets": [{"label":string,"text":string}]',
    "}",
    "",
    "Critérios:",
    "- contextScore deve ir de 0 a 100.",
    "- Inclua exatamente 3 agentInsights: Prisma, Nexus e Forja.",
    "- Prisma avalia ATS, estrutura do currículo e palavras-chave.",
    "- Nexus avalia coerência de carreira, LinkedIn e narrativa profissional.",
    "- Forja avalia GitHub, portfólio, diferenciais públicos e estratégia competitiva.",
    "- Inclua exatamente cinco sourceScores, um por fonte.",
    "- Inclua avaliações dedicadas de LinkedIn, GitHub e Portfolio com ações aplicáveis.",
    "- Priorize lacunas que impedem entrevista para a vaga-alvo.",
    "- Snippets devem poder ser colados no LinkedIn, CV ou portfólio.",
    "- Não invente dados externos: use apenas URL e contexto colados pelo usuário.",
    "",
    `CV:\n${input.resume}`,
    "",
    `LinkedIn URL:\n${input.linkedinUrl || "não informado"}`,
    "",
    `LinkedIn contexto colado:\n${input.linkedinContext || "não informado"}`,
    "",
    `GitHub URL:\n${input.githubUrl || "não informado"}`,
    "",
    `GitHub contexto colado:\n${input.githubContext || "não informado"}`,
    "",
    `Portfolio URL:\n${input.portfolioUrl || "não informado"}`,
    "",
    `Portfolio contexto colado:\n${input.portfolioContext || "não informado"}`,
    "",
    `Vaga-alvo:\n${input.jobDescription}`,
  ].join("\n");
}

export function normalizeAnalysis(raw: unknown): AnalysisResult {
  const record = isRecord(raw) ? raw : {};
  const sourceScores = normalizeSourceScores(record.sourceScores);
  const agentInsights = normalizeAgentInsights(record.agentInsights);
  const linkedinReview = normalizeSourceReview(record.linkedinReview, {
    source: "LinkedIn",
    score: scoreForSource(sourceScores, "LinkedIn"),
    diagnosis:
      "LinkedIn analisado como vitrine de posicionamento, headline e coerência pública com a vaga.",
    strengths: ["Há material para transformar a trajetória em uma narrativa mais direcionada."],
    gaps: ["O posicionamento público ainda pode ficar mais específico para a vaga-alvo."],
    actions: ["Ajuste headline, About e destaques para repetir os requisitos principais da vaga."],
    suggestedRewrite:
      "Headline: Desenvolvedor focado em produto, interfaces claras e entregas conectadas a requisitos de negócio.",
  });
  const githubReview = normalizeSourceReview(record.githubReview, {
    source: "GitHub",
    score: scoreForSource(sourceScores, "GitHub"),
    diagnosis:
      "GitHub analisado como prova técnica de stack, consistência, documentação e maturidade de entrega.",
    strengths: ["Projetos públicos podem sustentar a candidatura com evidências concretas."],
    gaps: ["READMEs e projetos precisam mostrar problema, decisão técnica e resultado."],
    actions: ["Fixe repositórios relevantes e documente stack, trade-offs, screenshots e próximos passos."],
    suggestedRewrite:
      "README: problema resolvido, stack usada, decisões técnicas, como rodar, screenshots e próximos passos.",
  });
  const portfolioReview = normalizeSourceReview(record.portfolioReview, {
    source: "portfolio",
    score: scoreForSource(sourceScores, "Portfolio"),
    diagnosis:
      "portfolio analisado como prova de produto, clareza de cases e capacidade de apresentar impacto.",
    strengths: ["Cases podem conectar estética, decisão técnica e resultado em uma narrativa de contratação."],
    gaps: ["Os cases precisam deixar claro contexto, papel, solução e evidência visual."],
    actions: ["Reescreva os cases com problema, sua contribuição, stack, resultado e link para prova pública."],
    suggestedRewrite:
      "Case: contexto do problema, papel no projeto, stack, decisões principais, resultado e link do produto.",
  });
  const gaps = normalizeGaps(record.gaps);
  const evidence = normalizeEvidence(record.evidence);
  const snippets = normalizeSnippets(record.snippets);
  const sevenDayPlan = normalizeSevenDayPlan(record.sevenDayPlan);

  return {
    contextScore: clampScore(record.contextScore),
    summary:
      asNonEmptyString(record.summary) ??
      "Seu contexto foi analisado contra a vaga-alvo. Use as prioridades abaixo para transformar evidências soltas em uma candidatura mais forte.",
    agentInsights,
    sourceScores,
    linkedinReview,
    githubReview,
    portfolioReview,
    gaps,
    evidence,
    sevenDayPlan,
    snippets,
  };
}

export function createDemoAnalysis(input: AnalysisInput): AnalysisResult {
  const role = firstLine(input.jobDescription) || "vaga-alvo";

  return normalizeAnalysis({
    contextScore: 82,
    summary: `Seu perfil tem boa base para ${role}, mas precisa traduzir melhor GitHub, portfólio e currículo em sinais claros de produto, TypeScript, APIs e entrega.`,
    agentInsights: [
      {
        name: "Prisma",
        role: "Especialista ATS e estrutura de currículo",
        focus: "Palavras-chave, hierarquia do CV, legibilidade por sistemas ATS e aderência direta à vaga.",
        finding: "O currículo mostra stack compatível, mas precisa trazer React, TypeScript, APIs e métricas para os blocos mais altos.",
        recommendation:
          "Reordene o topo do CV para função-alvo, stack principal e 3 bullets com impacto mensurável.",
      },
      {
        name: "Nexus",
        role: "Estrategista de carreira e LinkedIn",
        focus: "Coerência da trajetória, headline, resumo público e sinal de crescimento profissional.",
        finding: "O LinkedIn ainda posiciona o candidato de forma ampla e não reforça suficientemente produto e colaboração.",
        recommendation:
          "Use uma headline direcionada e um About que conecte experiências a problemas reais de produto.",
      },
      {
        name: "Forja",
        role: "Analista de GitHub, portfólio e diferenciais",
        focus: "Provas públicas, projetos, READMEs, portfólio e estratégia para se destacar dos concorrentes.",
        finding: "GitHub e portfólio podem virar prova forte se os projetos forem apresentados como cases de decisão técnica.",
        recommendation:
          "Fixe dois projetos relevantes e documente problema, stack, decisões, screenshots e resultado esperado.",
      },
    ],
    sourceScores: [
      {
        label: "CV",
        score: 76,
        signal: "Mostra stack relevante, mas ainda falta quantificar impacto e usar termos da vaga.",
      },
      {
        label: "LinkedIn",
        score: 68,
        signal: "Headline genérica; o resumo deve vender foco em frontend, produto e colaboração.",
      },
      {
        label: "GitHub",
        score: 86,
        signal: "Projetos públicos ajudam, especialmente se README e testes forem destacados.",
      },
      {
        label: "Portfolio",
        score: 79,
        signal: "Cases existem, mas precisam conectar problema, decisão técnica e resultado.",
      },
      {
        label: "Vaga",
        score: 84,
        signal: "A vaga pede React, TypeScript, APIs e senso de produto; há evidências suficientes para reposicionar.",
      },
    ],
    linkedinReview: {
      score: 72,
      diagnosis:
        "LinkedIn tem base útil, mas ainda precisa posicionar o candidato com mais clareza para a vaga.",
      strengths: [
        "Há stack e direção profissional suficientes para uma headline mais objetiva.",
        "O perfil pode conectar experiências a problemas reais de produto.",
      ],
      gaps: [
        "Headline ainda ampla para filtros de recrutadores.",
        "Resumo precisa repetir requisitos críticos da vaga com naturalidade.",
      ],
      actions: [
        "Troque a headline para função-alvo + stack + tipo de problema resolvido.",
        "Reescreva o About em 3 blocos: foco, provas e objetivo.",
      ],
      suggestedRewrite:
        "Desenvolvedor Frontend focado em React, TypeScript e produtos web com integração de APIs e atenção a experiência do usuário.",
    },
    githubReview: {
      score: 86,
      diagnosis:
        "GitHub tem potencial forte como prova técnica, especialmente se os projetos virarem cases de decisão.",
      strengths: [
        "Projetos com stack compatível podem sustentar a candidatura.",
        "Repositórios públicos ajudam a reduzir incerteza técnica para recrutadores.",
      ],
      gaps: [
        "READMEs precisam explicar problema, arquitetura e execução.",
        "Projetos fixados devem conversar diretamente com a vaga.",
      ],
      actions: [
        "Fixe dois repositórios mais alinhados à vaga.",
        "Inclua screenshots, comandos de execução, decisões técnicas e próximos passos.",
      ],
      suggestedRewrite:
        "Projeto React + TypeScript consumindo API REST, com foco em fluxo de usuário, estado, responsividade e documentação para avaliação técnica.",
    },
    portfolioReview: {
      score: 78,
      diagnosis:
        "O portfolio pode diferenciar a candidatura se apresentar cada projeto como prova de produto e impacto.",
      strengths: [
        "Cases visuais ajudam a comunicar qualidade e clareza.",
        "Há espaço para conectar produto, engenharia e resultado.",
      ],
      gaps: [
        "Cases precisam explicitar seu papel e decisões técnicas.",
        "Falta uma narrativa curta para recrutador entender valor em poucos segundos.",
      ],
      actions: [
        "Transforme os principais projetos em cards com problema, solução, stack e resultado.",
        "Adicione links diretos para demo, código e screenshot relevante.",
      ],
      suggestedRewrite:
        "Case de produto: problema do usuário, solução desenhada, stack usada, decisões tomadas e evidência visual do resultado.",
    },
    gaps: [
      {
        title: "Métricas de impacto estão fracas",
        severity: "high",
        evidence: "O CV cita tecnologias, mas não mostra resultado mensurável.",
        action: "Reescreva 3 bullets com escala, tempo economizado, conversão, performance ou adoção.",
      },
      {
        title: "GitHub precisa virar prova de contratação",
        severity: "medium",
        evidence: "Projetos aparecem como lista, não como evidência de decisões técnicas.",
        action: "Fixe 2 repositórios com README contendo contexto, stack, trade-offs e screenshots.",
      },
      {
        title: "LinkedIn não posiciona para a vaga",
        severity: "medium",
        evidence: "A headline atual é ampla e não conversa com React, APIs e produto.",
        action: "Use uma headline orientada a função, stack e tipo de problema que você resolve.",
      },
    ],
    evidence: [
      {
        source: "GitHub",
        title: "Projetos com React e APIs",
        detail: "Use os repositórios como prova de domínio de integração, estado e consumo de dados.",
      },
      {
        source: "Portfolio",
        title: "Cases visuais já publicados",
        detail: "Aponte cada case para problema, solução, decisão técnica e resultado.",
      },
      {
        source: "CV",
        title: "Stack compatível com a vaga",
        detail: "React e TypeScript aparecem no contexto e devem subir para o topo do currículo.",
      },
    ],
    sevenDayPlan: [
      "Dia 1: alinhe o título do currículo à vaga e traga React, TypeScript e APIs para o primeiro bloco.",
      "Dia 2: reescreva 3 bullets com impacto mensurável e verbos de entrega.",
      "Dia 3: atualize a headline e o About do LinkedIn para posicionamento frontend/produto.",
      "Dia 4: fixe 2 repositórios e melhore READMEs com screenshots, stack e decisões.",
      "Dia 5: ajuste o portfólio com uma seção curta de cases relevantes para a vaga.",
      "Dia 6: gere uma carta curta conectando evidências públicas aos requisitos da vaga.",
      "Dia 7: faça uma candidatura direcionada e envie follow-up com link para o melhor case.",
    ],
    snippets: [
      {
        label: "Headline LinkedIn",
        text: "Desenvolvedor Frontend focado em React, TypeScript e produtos web com integração de APIs.",
      },
      {
        label: "Bullet CV",
        text: "Construí interfaces em React e TypeScript integradas a APIs REST, melhorando clareza do fluxo e reduzindo retrabalho de navegação.",
      },
      {
        label: "Resumo de projeto",
        text: "Projeto SaaS com dashboard responsivo, autenticação simulada e consumo de API, documentado com decisões técnicas e próximos passos.",
      },
    ],
  });
}

export function shouldUseDemoAnalysis(apiKey: string | undefined, forceDemo: boolean): boolean {
  return forceDemo || !apiKey?.trim();
}

export function validateAnalysisInput(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return { ok: false, message: "Envie os dados da candidatura em JSON." };
  }

  const input: AnalysisInput = {
    resume: normalizeInputField(value.resume),
    linkedinUrl: normalizeInputField(value.linkedinUrl),
    linkedinContext: normalizeInputField(value.linkedinContext ?? value.linkedin),
    githubUrl: normalizeInputField(value.githubUrl),
    githubContext: normalizeInputField(value.githubContext ?? value.github),
    portfolioUrl: normalizeInputField(value.portfolioUrl),
    portfolioContext: normalizeInputField(value.portfolioContext ?? value.portfolio),
    jobDescription: normalizeInputField(value.jobDescription),
  };

  if (input.resume.length < 20) {
    return {
      ok: false,
      message: "Cole um curriculo com contexto suficiente para a analise.",
    };
  }

  if (input.jobDescription.length < 20) {
    return {
      ok: false,
      message: "Cole uma vaga-alvo com requisitos suficientes para comparar.",
    };
  }

  return { ok: true, input };
}

function normalizeAgentInsights(raw: unknown): AgentInsight[] {
  const values = Array.isArray(raw) ? raw.filter(isRecord) : [];
  const defaults: AgentInsight[] = [
    {
      name: "Prisma",
      role: "Especialista ATS e estrutura de currículo",
      focus: "ATS, palavras-chave, estrutura do CV e compatibilidade com a vaga.",
      finding: "O currículo precisa explicitar melhor os requisitos mais importantes da vaga.",
      recommendation: "Reescreva o topo do CV com cargo-alvo, stack e impacto mensurável.",
    },
    {
      name: "Nexus",
      role: "Estrategista de carreira e LinkedIn",
      focus: "Narrativa profissional, coerência de trajetória e sinais públicos no LinkedIn.",
      finding: "O posicionamento público ainda pode ficar mais específico para a oportunidade.",
      recommendation: "Ajuste headline e resumo para reforçar senioridade, domínio e objetivo.",
    },
    {
      name: "Forja",
      role: "Analista de GitHub, portfólio e estratégia competitiva",
      focus: "GitHub, portfólio, provas públicas e diferenciais contra outros candidatos.",
      finding: "Os projetos públicos precisam ser usados como evidência de contratação.",
      recommendation: "Transforme projetos em cases com problema, decisão técnica e resultado.",
    },
  ];

  return defaults.map((fallback) => {
    const existing = values.find((item) => item.name === fallback.name);

    return {
      name: fallback.name,
      role: asNonEmptyString(existing?.role) ?? fallback.role,
      focus: asNonEmptyString(existing?.focus) ?? fallback.focus,
      finding: asNonEmptyString(existing?.finding) ?? fallback.finding,
      recommendation: asNonEmptyString(existing?.recommendation) ?? fallback.recommendation,
    };
  });
}

function normalizeSourceScores(raw: unknown): SourceScore[] {
  const values = Array.isArray(raw) ? raw : [];

  return sourceLabels.map((label) => {
    const existing = values.find((item) => isRecord(item) && item.label === label);
    return {
      label,
      score: clampScore(isRecord(existing) ? existing.score : 64),
      signal: asNonEmptyString(isRecord(existing) ? existing.signal : undefined) ?? defaultSignals[label],
    };
  });
}

function normalizeSourceReview(
  raw: unknown,
  fallback: SourceReview & { source: string },
): SourceReview {
  const record = isRecord(raw) ? raw : {};

  return {
    score: clampScore(record.score ?? fallback.score),
    diagnosis:
      asNonEmptyString(record.diagnosis) ??
      `${fallback.source} analisado: ${fallback.diagnosis}`,
    strengths: normalizeStringList(record.strengths, fallback.strengths),
    gaps: normalizeStringList(record.gaps, fallback.gaps),
    actions: normalizeStringList(record.actions, fallback.actions),
    suggestedRewrite:
      asNonEmptyString(record.suggestedRewrite) ?? fallback.suggestedRewrite,
  };
}

function scoreForSource(sourceScores: SourceScore[], label: SourceLabel): number {
  return sourceScores.find((source) => source.label === label)?.score ?? 64;
}

function normalizeGaps(raw: unknown): Gap[] {
  const values = Array.isArray(raw) ? raw : [];
  const normalized = values
    .filter(isRecord)
    .map((item) => ({
      title: asNonEmptyString(item.title) ?? "Lacuna de posicionamento",
      severity: normalizeSeverity(item.severity),
      evidence:
        asNonEmptyString(item.evidence) ??
        "A evidência enviada ainda não mostra esse requisito com clareza.",
      action:
        asNonEmptyString(item.action) ??
        "Transforme a experiência em um exemplo concreto conectado à vaga.",
    }));

  return normalized.length > 0
    ? normalized
    : [
        {
          title: "Conexão com a vaga ainda genérica",
          severity: "high",
          evidence: "As fontes não deixam explícito por que este candidato combina com a oportunidade.",
          action: "Reorganize CV, LinkedIn e portfólio em torno dos requisitos mais repetidos na vaga.",
        },
      ];
}

function normalizeEvidence(raw: unknown): Evidence[] {
  const values = Array.isArray(raw) ? raw : [];
  const normalized = values
    .filter(isRecord)
    .map((item) => ({
      source: normalizeSource(item.source),
      title: asNonEmptyString(item.title) ?? "Evidência aproveitável",
      detail:
        asNonEmptyString(item.detail) ??
        "Use esta prova de experiência com mais destaque na candidatura.",
    }));

  return normalized.length > 0
    ? normalized
    : [
        {
          source: "CV",
          title: "Base profissional encontrada",
          detail: "O currículo oferece material suficiente para criar uma narrativa mais objetiva.",
        },
      ];
}

function normalizeSevenDayPlan(raw: unknown): string[] {
  const values = Array.isArray(raw) ? raw.map(asNonEmptyString).filter(isString) : [];
  const defaults = [
    "Dia 1: destaque os requisitos mais importantes da vaga.",
    "Dia 2: reescreva o resumo profissional para a função-alvo.",
    "Dia 3: ajuste bullets do CV com impacto e palavras-chave.",
    "Dia 4: atualize LinkedIn com headline e About direcionados.",
    "Dia 5: melhore GitHub ou portfólio com provas públicas.",
    "Dia 6: prepare mensagem curta de candidatura.",
    "Dia 7: revise tudo e aplique com follow-up contextual.",
  ];

  return [...values, ...defaults].slice(0, 7);
}

function normalizeSnippets(raw: unknown): Snippet[] {
  const values = Array.isArray(raw) ? raw : [];
  const normalized = values
    .filter(isRecord)
    .map((item) => ({
      label: asNonEmptyString(item.label) ?? "Snippet",
      text:
        asNonEmptyString(item.text) ??
        "Adapte este trecho para conectar sua experiência diretamente aos requisitos da vaga.",
    }));

  return normalized.length > 0
    ? normalized
    : [
        {
          label: "Resumo LinkedIn",
          text: "Desenvolvedor focado em transformar requisitos de produto em interfaces claras, responsivas e integradas a APIs.",
        },
      ];
}

function normalizeStringList(raw: unknown, fallback: string[]): string[] {
  const values = Array.isArray(raw) ? raw.map(asNonEmptyString).filter(isString) : [];
  return values.length > 0 ? values : fallback;
}

function normalizeSource(value: unknown): SourceLabel {
  return sourceLabels.includes(value as SourceLabel) ? (value as SourceLabel) : "CV";
}

function normalizeSeverity(value: unknown): Gap["severity"] {
  return value === "high" || value === "medium" || value === "low" ? value : "medium";
}

function clampScore(value: unknown): number {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : 64;
  return Math.max(0, Math.min(100, Math.round(numeric)));
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isString(value: string | undefined): value is string {
  return typeof value === "string";
}

function normalizeInputField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function firstLine(value: string): string {
  return value.split(/\r?\n/)[0]?.trim() ?? "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
