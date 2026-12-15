# Rodar o site localmente

## 1. Montar o projeto

Descompacte este zip em `C:\Users\mateu\Dropbox\claude\nano\site-novo`.

Depois **copie por cima** os arquivos de dados que já estão no Dropbox em
`site-novo\src\data\` — eles são mais recentes que os do zip:

- `people.json`
- `taxonomy.json`
- `former-students.json`
- `former-students-msc.json`
- `former-students-ic.json`
- `students-active.json`

## 2. Instalar e rodar

```powershell
cd C:\Users\mateu\Dropbox\claude\nano\site-novo
npm install
npm run dev
```

Abre em **http://localhost:4321/nano/** — repare no `/nano/` no fim, que vem do
`base` configurado para o GitHub Pages. O servidor recarrega sozinho a cada
alteração nos arquivos de dados.

Para ver exatamente o que vai ao ar:

```powershell
npm run build
npm run preview
```

## 3. O que dá para navegar

- **Home** — hero com moiré animado, as cinco áreas, números do grupo
- **Pesquisa** — visão geral e uma página por área, cada uma com seu comprimento de onda
- **Pessoas** — docentes, e **Formação no NANO** com os cinco níveis agrupados por orientador
- **Temas** — 52 páginas de taxonomia, uma por termo científico
- **Projetos, Laboratórios, Prêmios, Notícias, Venha para o NANO, Sobre**

O botão **◐** no cabeçalho alterna claro e escuro.

## 4. Correções aplicadas nesta versão

- **"Supervisor" = supervisão de pós-doutorado.** Nos registros de pós-doc o
  supervisor passa a ser o orientador principal. Nos registros de mestrado e
  doutorado onde o scriptLattes escreveu "Supervisor", mantive como coorientação —
  ali não pode ser supervisão de pós-doc, já que o trabalho é uma tese ou
  dissertação. Vale conferir esses casos no Lattes.
- **Leonardo Villegas Lelovsky: pós-doc desde 2023.** O scriptLattes extraiu 2024.
- **Gustavo Henrique Silvestre: pós-doc desde 2025.** Confirmado.
- **Tudo que está no Lattes entra**, independente da área. Os dois TCCs de
  Engenharia Civil e as três ICs de pesquisa em ensino agora aparecem normalmente.

## 5. Antes de publicar no GitHub Pages

Em `astro.config.mjs`:

```js
site: 'https://SEU-USUARIO.github.io',
base: '/NOME-DO-REPOSITORIO',
```

Depois, no GitHub: **Settings → Pages → Source: GitHub Actions**. O push para
`main` publica sozinho.

Na migração para `nano.ufop.br`: `site: 'https://nano.ufop.br'` e `base: '/'`.

## 6. Atualizar publicações e projetos a partir do Lattes

Os importadores leem a pasta `json/` do scriptLattes da nova Plataforma Lattes
(`~/Documentos/softwares/scriptLattes-newLattes/scriptLattes`), no WSL:

```bash
cd ~/Documentos/softwares/scriptLattes-newLattes/scriptLattes
python3 -m scriptLattes.baixaLattes --lista exemplonano/teste-01.list --cache redemat/cache --atualizar
python3 scriptLattes.py exemplonano/teste-01.config

cd /mnt/c/Users/mateu/Dropbox/claude/nano/site-novo
L=~/Documentos/softwares/scriptLattes-newLattes/scriptLattes/exemplonano/teste-01
node importar-lattes.mjs   --lattes=$L    # src/data/publications.json
node importar-projetos.mjs --lattes=$L    # src/data/projects-lattes.json
```

- O `importar-lattes.mjs` compara os artigos de cada docente com a tabela
  `CONFERENCIA`. Se acusar divergência, confira no Lattes e atualize a tabela.
- O JSON novo não traz Qualis: ele é herdado do `publications.json` anterior
  (por DOI ou título+ano). Artigos novos entram sem Qualis.
- Marcos Pimenta é professor colaborador (`"collaborator": true` em
  `people.json`): não entra na contagem de docentes nem no scriptLattes.
