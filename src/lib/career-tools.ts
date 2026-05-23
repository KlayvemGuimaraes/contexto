export type PublicProfileKind = "linkedin" | "github";

export type PublicProfileInput = {
  url: string;
  context: string;
  targetRole: string;
};

export type PublicProfileResult = {
  score: number;
  summary: string;
  strengths: string[];
  gaps: string[];
  actions: string[];
  rewrittenProfile: string;
};

export type CertificationInput = {
  seniority: string;
  targetArea: string;
  currentStack: string;
  careerGoal: string;
  weeklyHours: string;
  budget: string;
};

export type CertificationResult = {
  recommendedCertification: string;
  fitScore: number;
  reason: string;
  alternatives: string[];
  notWorthItIf: string[];
  studyPlan: string[];
  resumeSnippet: string;
  linkedinSnippet: string;
};

export type ProjectIdeasInput = {
  seniority: string;
  targetRole: string;
  stack: string;
  weeklyHours: string;
  portfolioGoal: string;
};

export type ProjectIdea = {
  title: string;
  objective: string;
  features: string[];
  stack: string[];
  readmeAngle: string;
  presentation: string;
};

export type ProjectIdeasResult = {
  summary: string;
  ideas: ProjectIdea[];
  nextAction: string;
};

export type ValidationResult<T> =
  | { ok: true; input: T }
  | { ok: false; message: string };

const profileLabels: Record<PublicProfileKind, string> = {
  linkedin: "LinkedIn",
  github: "GitHub",
};

export function buildPublicProfilePrompt(kind: PublicProfileKind, input: PublicProfileInput): string {
  const label = profileLabels[kind];
  const githubInstruction =
    kind === "github"
      ? "Para GitHub, avalie README, projetos fixados, consistência, stack, testes e clareza técnica."
      : "Para LinkedIn, avalie headline, About, trajetória, palavras-chave e posicionamento público.";

  return [
    `Você é um especialista em melhoria de ${label} para candidatos de tecnologia.`,
    "Gere SOMENTE JSON válido, sem markdown, em pt-BR.",
    githubInstruction,
    "",
    "Schema obrigatório:",
    "{",
    '  "score": number,',
    '  "summary": string,',
    '  "strengths": [string],',
    '  "gaps": [string],',
    '  "actions": [string],',
    '  "rewrittenProfile": string',
    "}",
    "",
    `URL:\n${input.url || "não informado"}`,
    "",
    `Contexto colado:\n${input.context}`,
    "",
    `Cargo/objetivo alvo:\n${input.targetRole}`,
  ].join("\n");
}

export function buildCertificationPrompt(input: CertificationInput): string {
  return [
    "Você é um mentor de carreira tech que recomenda certificações com pragmatismo.",
    "Gere SOMENTE JSON válido, sem markdown, em pt-BR.",
    "",
    "Schema obrigatório:",
    "{",
    '  "recommendedCertification": string,',
    '  "fitScore": number,',
    '  "reason": string,',
    '  "alternatives": [string],',
    '  "notWorthItIf": [string],',
    '  "studyPlan": [string],',
    '  "resumeSnippet": string,',
    '  "linkedinSnippet": string',
    "}",
    "",
    "Critérios:",
    "- Recomende pelo momento de carreira, não por hype.",
    "- Explique quando certificação não é prioridade.",
    "- Priorize certificações que aumentem empregabilidade no curto prazo.",
    "",
    `Senioridade:\n${input.seniority}`,
    `Área alvo:\n${input.targetArea}`,
    `Stack atual:\n${input.currentStack}`,
    `Objetivo de carreira:\n${input.careerGoal}`,
    `Tempo semanal:\n${input.weeklyHours || "não informado"}`,
    `Orçamento:\n${input.budget || "não informado"}`,
  ].join("\n");
}

export function buildProjectIdeasPrompt(input: ProjectIdeasInput): string {
  return [
    "Você é um mentor de portfólio tech que cria ideias de projetos contratáveis.",
    "Gere SOMENTE JSON válido, sem markdown, em pt-BR.",
    "",
    "Schema obrigatório:",
    "{",
    '  "summary": string,',
    '  "ideas": [{"title":string,"objective":string,"features":[string],"stack":[string],"readmeAngle":string,"presentation":string}],',
    '  "nextAction": string',
    "}",
    "",
    "Critérios:",
    "- Crie exatamente 3 ideias de projetos.",
    "- Cada projeto deve fortalecer currículo, GitHub e portfólio.",
    "- Evite ideias genéricas sem prova técnica.",
    "",
    `Senioridade:\n${input.seniority}`,
    `Cargo alvo:\n${input.targetRole}`,
    `Stack:\n${input.stack}`,
    `Tempo semanal:\n${input.weeklyHours || "não informado"}`,
    `Objetivo do portfólio:\n${input.portfolioGoal || "não informado"}`,
  ].join("\n");
}

export function normalizePublicProfileResult(
  raw: unknown,
  kind: PublicProfileKind,
): PublicProfileResult {
  const record = isRecord(raw) ? raw : {};
  const label = profileLabels[kind];

  return {
    score: clampScore(record.score),
    summary:
      asNonEmptyString(record.summary) ??
      `${label} analisado como ativo de candidatura. Ajuste narrativa, provas e palavras-chave para reduzir atrito com recrutadores.`,
    strengths: normalizeStringList(record.strengths, [
      "Há sinais aproveitáveis para posicionar melhor o perfil.",
    ]),
    gaps: normalizeStringList(record.gaps, [
      `${label} ainda precisa conectar evidências públicas ao objetivo de carreira.`,
    ]),
    actions: normalizeStringList(record.actions, [
      "Reescreva o topo do perfil com cargo alvo, stack principal e prova concreta.",
    ]),
    rewrittenProfile:
      asNonEmptyString(record.rewrittenProfile) ??
      `${label}: profissional de tecnologia focado em resolver problemas reais com entregas claras, documentação e evolução contínua.`,
  };
}

export function normalizeCertificationResult(raw: unknown): CertificationResult {
  const record = isRecord(raw) ? raw : {};

  return {
    recommendedCertification:
      asNonEmptyString(record.recommendedCertification) ?? "AWS Certified Cloud Practitioner",
    fitScore: clampScore(record.fitScore),
    reason:
      asNonEmptyString(record.reason) ??
      "É uma certificação de entrada com boa leitura de mercado e baixo risco para validar fundamentos.",
    alternatives: normalizeStringList(record.alternatives, [
      "Microsoft Azure Fundamentals AZ-900",
      "Google Cloud Digital Leader",
    ]),
    notWorthItIf: normalizeStringList(record.notWorthItIf, [
      "Você ainda não tem projetos mínimos para demonstrar aplicação prática.",
      "A certificação consumiria tempo que deveria ir para portfólio e candidaturas.",
    ]),
    studyPlan: normalizeStringList(record.studyPlan, [
      "Dia 1: mapear tópicos do exame e escolher um simulado base.",
      "Dia 2-4: estudar fundamentos e fazer anotações aplicadas ao seu contexto.",
      "Dia 5-8: praticar simulados e revisar erros recorrentes.",
      "Dia 9-12: criar um mini projeto ou case conectando a certificação à sua stack.",
      "Dia 13-14: revisar, ajustar LinkedIn/CV e decidir data de prova.",
    ]),
    resumeSnippet:
      asNonEmptyString(record.resumeSnippet) ??
      "Certificação em fundamentos cloud aplicada a projetos web com foco em deploy, APIs e arquitetura básica.",
    linkedinSnippet:
      asNonEmptyString(record.linkedinSnippet) ??
      "Estudando fundamentos cloud para conectar desenvolvimento web, APIs e decisões de arquitetura com mais clareza.",
  };
}

export function normalizeProjectIdeasResult(raw: unknown): ProjectIdeasResult {
  const record = isRecord(raw) ? raw : {};
  const rawIdeas = Array.isArray(record.ideas) ? record.ideas : [];
  const ideas = rawIdeas.filter(isRecord).map(normalizeProjectIdea);
  const defaults = defaultProjectIdeas();

  return {
    summary:
      asNonEmptyString(record.summary) ??
      "Projetos recomendados para transformar stack e objetivo profissional em provas públicas de contratação.",
    ideas: [...ideas, ...defaults].slice(0, 3),
    nextAction:
      asNonEmptyString(record.nextAction) ??
      "Escolha uma ideia e escreva primeiro o README com problema, escopo e critérios de entrega.",
  };
}

export function createDemoPublicProfileAnalysis(
  kind: PublicProfileKind,
  input: PublicProfileInput,
): PublicProfileResult {
  const label = profileLabels[kind];
  const isGithub = kind === "github";

  return normalizePublicProfileResult(
    {
      score: isGithub ? 78 : 74,
      summary: `${label} tem base útil para ${input.targetRole}, mas precisa transformar sinais soltos em narrativa de contratação.`,
      strengths: isGithub
        ? ["Projetos públicos podem provar stack e autonomia.", "Há espaço para READMEs mais orientados a recrutadores."]
        : ["A trajetória pode ser posicionada para o cargo alvo.", "Headline e About podem reforçar stack e produto."],
      gaps: isGithub
        ? ["Projetos fixados precisam mostrar problema, stack e resultado.", "README deve ser lido como case técnico."]
        : ["Headline ainda precisa ser mais específica.", "About deve conectar experiências a impacto e objetivo."],
      actions: isGithub
        ? ["Fixe 2 repositórios alinhados ao cargo alvo.", "Inclua screenshots, decisões técnicas e como rodar."]
        : ["Reescreva headline com cargo, stack e tipo de problema.", "Atualize About em 3 blocos: foco, prova e objetivo."],
      rewrittenProfile: isGithub
        ? "README sugerido: problema resolvido, stack usada, decisões técnicas, como rodar, screenshots e próximos passos."
        : "Headline sugerida: Desenvolvedor focado em produtos web, React, TypeScript e integração de APIs.",
    },
    kind,
  );
}

export function createDemoCertificationRecommendation(
  input: CertificationInput,
): CertificationResult {
  const lowerArea = `${input.targetArea} ${input.currentStack}`.toLowerCase();
  const cloudCert = lowerArea.includes("aws")
    ? "AWS Certified Cloud Practitioner"
    : "Microsoft Azure Fundamentals AZ-900";

  return normalizeCertificationResult({
    recommendedCertification: lowerArea.includes("dados")
      ? "Google Data Analytics Professional Certificate"
      : cloudCert,
    fitScore: 82,
    reason: `Para ${input.targetArea}, esta certificação combina com seu momento ${input.seniority} porque valida fundamentos sem tirar o foco de projetos e candidaturas.`,
    alternatives: [
      "Google Cloud Digital Leader",
      "Scrum Foundation Professional Certificate",
    ],
    notWorthItIf: [
      "Você ainda não tem um projeto público usando a stack atual.",
      "A vaga alvo exige mais portfólio prático do que credencial.",
    ],
    studyPlan: [
      "Semana 1: revisar trilha oficial e mapear tópicos fracos.",
      "Semana 1: fazer 2 simulados e registrar erros por tema.",
      "Semana 2: estudar os 3 temas com pior desempenho.",
      "Semana 2: criar um mini case conectando certificação à sua stack.",
      "Semana 2: atualizar CV e LinkedIn com aprendizado aplicado.",
    ],
    resumeSnippet:
      "Certificação em fundamentos cloud em andamento, aplicada a projetos React/TypeScript com APIs e deploy.",
    linkedinSnippet:
      "Estudando fundamentos cloud para fortalecer decisões de arquitetura em produtos web com React e TypeScript.",
  });
}

export function createDemoProjectIdeas(input: ProjectIdeasInput): ProjectIdeasResult {
  return normalizeProjectIdeasResult({
    summary: `Projetos pensados para ${input.targetRole}, usando ${input.stack}, com foco em prova pública e narrativa de contratação.`,
    ideas: [
      {
        title: "Radar de Candidaturas",
        objective: "Mostrar capacidade de transformar dados de vaga em recomendações acionáveis.",
        features: ["Parser de descrição da vaga", "Score por requisito", "Plano de melhoria"],
        stack: splitStack(input.stack),
        readmeAngle: "Explique como requisitos viram critérios de score e decisões de UI.",
        presentation: "No currículo, descreva como produto de análise de carreira orientado por dados.",
      },
      {
        title: "Dashboard de Portfólio Vivo",
        objective: "Provar domínio de dashboard, estado, filtros e storytelling de projetos.",
        features: ["Cards de projetos", "Filtros por stack", "Métricas e links de prova"],
        stack: splitStack(input.stack),
        readmeAngle: "Mostre arquitetura, componentes e decisões de apresentação dos cases.",
        presentation: "No GitHub, fixe como vitrine principal para recrutadores.",
      },
      {
        title: "Simulador de Fit Técnico",
        objective: "Comparar stack do candidato com requisitos e sugerir estudos.",
        features: ["Checklist técnico", "Gaps por prioridade", "Plano de 7 dias"],
        stack: splitStack(input.stack),
        readmeAngle: "Documente regras de priorização e exemplos de entrada/saída.",
        presentation: "No LinkedIn, publique como projeto que une produto, carreira e engenharia.",
      },
    ],
    nextAction: "Escolha o projeto com maior aderência à vaga alvo e publique um README antes de codar tudo.",
  });
}

export function validatePublicProfileInput(value: unknown): ValidationResult<PublicProfileInput> {
  if (!isRecord(value)) {
    return { ok: false, message: "Envie os dados do perfil em JSON." };
  }

  const input: PublicProfileInput = {
    url: normalizeInputField(value.url),
    context: normalizeInputField(value.context),
    targetRole: normalizeInputField(value.targetRole),
  };

  if (input.context.length < 20) {
    return { ok: false, message: "Cole contexto suficiente do perfil para a análise." };
  }

  if (input.targetRole.length < 3) {
    return { ok: false, message: "Informe o cargo ou objetivo alvo." };
  }

  return { ok: true, input };
}

export function validateCertificationInput(value: unknown): ValidationResult<CertificationInput> {
  if (!isRecord(value)) {
    return { ok: false, message: "Envie os dados de carreira em JSON." };
  }

  const input: CertificationInput = {
    seniority: normalizeInputField(value.seniority),
    targetArea: normalizeInputField(value.targetArea),
    currentStack: normalizeInputField(value.currentStack),
    careerGoal: normalizeInputField(value.careerGoal),
    weeklyHours: normalizeInputField(value.weeklyHours),
    budget: normalizeInputField(value.budget),
  };

  if (input.seniority.length < 2) {
    return { ok: false, message: "Informe sua senioridade atual." };
  }

  if (input.targetArea.length < 3) {
    return { ok: false, message: "Informe a área de interesse." };
  }

  if (input.careerGoal.length < 5) {
    return { ok: false, message: "Informe seu objetivo de carreira." };
  }

  return { ok: true, input };
}

export function validateProjectIdeasInput(value: unknown): ValidationResult<ProjectIdeasInput> {
  if (!isRecord(value)) {
    return { ok: false, message: "Envie os dados do projeto em JSON." };
  }

  const input: ProjectIdeasInput = {
    seniority: normalizeInputField(value.seniority),
    targetRole: normalizeInputField(value.targetRole),
    stack: normalizeInputField(value.stack),
    weeklyHours: normalizeInputField(value.weeklyHours),
    portfolioGoal: normalizeInputField(value.portfolioGoal),
  };

  if (input.targetRole.length < 3) {
    return { ok: false, message: "Informe o cargo alvo." };
  }

  if (input.stack.length < 3) {
    return { ok: false, message: "Informe sua stack principal." };
  }

  return { ok: true, input };
}

function normalizeProjectIdea(raw: Record<string, unknown>): ProjectIdea {
  return {
    title: asNonEmptyString(raw.title) ?? "Projeto de portfólio direcionado",
    objective:
      asNonEmptyString(raw.objective) ??
      "Criar uma prova pública alinhada ao cargo alvo.",
    features: normalizeStringList(raw.features, [
      "Fluxo principal completo",
      "README com problema e decisões",
      "Deploy ou screenshots",
    ]),
    stack: normalizeStringList(raw.stack, ["React", "TypeScript"]),
    readmeAngle:
      asNonEmptyString(raw.readmeAngle) ??
      "Explique problema, solução, stack, decisões e próximos passos.",
    presentation:
      asNonEmptyString(raw.presentation) ??
      "Apresente como case curto no currículo, GitHub e LinkedIn.",
  };
}

function defaultProjectIdeas(): ProjectIdea[] {
  return [
    normalizeProjectIdea({
      title: "Painel de evolução profissional",
      objective: "Mostrar organização, produto e leitura de métricas.",
    }),
    normalizeProjectIdea({
      title: "Gerador de README para projetos",
      objective: "Demonstrar automação útil para outros desenvolvedores.",
    }),
    normalizeProjectIdea({
      title: "Checklist ATS para currículos",
      objective: "Conectar carreira, produto e engenharia em uma ferramenta simples.",
    }),
  ];
}

function splitStack(value: string): string[] {
  const stack = value
    .split(/[,;/]/)
    .map((item) => item.trim())
    .filter(Boolean);

  return stack.length > 0 ? stack.slice(0, 5) : ["React", "TypeScript"];
}

function normalizeStringList(raw: unknown, fallback: string[]): string[] {
  const values = Array.isArray(raw)
    ? raw.map(asNonEmptyString).filter(isString)
    : [];
  return values.length > 0 ? values : fallback;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
