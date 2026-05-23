# Context.cv

MVP de hackathon inspirado no Curriculol: uma UI terminal premium que começa pelo upload do curriculo e transforma o perfil profissional em um hub de melhoria de candidatura.

## Rodar localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

## Fluxo

1. Home estilo Curricu.lol com CTA de analise.
2. Upload de curriculo em PDF/DOCX ou texto colado manualmente.
3. Descricao da vaga com templates laterais.
4. Loading teatral com 3 agentes.
5. Resultado com score, lacunas, fontes e snippets.
6. Modulos separados para LinkedIn, GitHub, certificacoes e ideias de projetos.

## Modulos

- Analise de curriculo: fluxo principal com upload, vaga e diagnostico.
- Analise de LinkedIn: headline, About, narrativa e acoes de melhoria.
- Analise de GitHub: repos, README, stack, provas tecnicas e lacunas.
- Recomendacao de certificacoes: senioridade, area, stack, objetivo, tempo e orcamento.
- Recomendacao de projetos: ideias para fortalecer curriculo, GitHub e portfolio.

## Rotas de API

- `POST /api/analyze`
- `POST /api/analyze-linkedin`
- `POST /api/analyze-github`
- `POST /api/recommend-certifications`
- `POST /api/recommend-projects`
- `POST /api/extract-resume`

## IA

Para usar OpenAI de verdade:

```bash
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4.1-mini
```

`OPENAI_MODEL` e opcional. O app tambem aceita `OPEN_API_KEY` e `OPEN_API_MODEL`.
Sem API key, sem quota, ou se a chamada falhar, a rota usa fallback demo.

## Scripts

```bash
npm test
npm run build
```
