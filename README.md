# NANO — The Nanoscale Physics Group

Site do Grupo NANO (DEFIS/ICEB — UFOP). Astro, estático, sem servidor.

## Rodar

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # gera dist/
```

## ANTES DO PRIMEIRO DEPLOY

Abra `astro.config.mjs` e corrija duas linhas:

```js
site: 'https://SEU-USUARIO.github.io',
base: '/NOME-DO-REPOSITORIO',
```

Se errar isso, o CSS e os links quebram no GitHub Pages. Na migração para
`nano.ufop.br`, troque para `site: 'https://nano.ufop.br'` e `base: '/'`.

Depois, no GitHub: **Settings → Pages → Source: GitHub Actions**. O push para
`main` publica sozinho.

## Onde mexer

Todo o conteúdo vive em `src/data/`. Nenhum componente precisa ser editado
para adicionar uma pessoa, um artigo ou um projeto.

| Arquivo | O quê |
|---|---|
| `taxonomy.json` | 52 termos científicos em 5 facetas. É o que liga tudo. |
| `areas.json` | As 5 áreas, responsáveis e colaboradores |
| `people.json` | Docentes (preenchido) · estudantes e ex-alunos (a importar) |
| `publications.json` | Publicações |
| `projects.json` | Projetos e financiamento |
| `facilities.json` | Laboratórios e equipamentos |
| `awards.json` | Prêmios |
| `news.json` | Mural |
| `funders.json` | Agências e programas de pós |

## O que falta importar

1. **scriptLattes** → `people.json`: `students[]` e `former[]`.
   Cada entrada: `name, slug, level (IC|TCC|MSC|PHD|POSDOC), advisor, program,
   start_year, end_year, thesis_title, terms[], current_position`.
   Quem concluiu dois níveis no grupo entra duas vezes, uma por nível.
2. **Prêmios** → `awards.json`, da seção "Prêmios e títulos" dos currículos.
3. **Publicações** → `publications.json`, de `backup-site-antigo/publications/`,
   deduplicando por DOI. Depois fechar 2025–2026 via Crossref/OpenAlex.
4. **Notícias** → `news.json`, das 7 páginas de `backup-site-antigo/news/`.
5. **Imagens** → `public/media/`. Logos em `funders/` e `programs/`.

## Sistema visual

Acentos = linhas de laser Raman: 405, 488, 532, 633, 785 nm, uma por área.
Tipografia IBM Plex (Sans/Serif/Mono). Modo escuro incluso.
Estrutura em estratos, imitando corte de heteroestrutura.
