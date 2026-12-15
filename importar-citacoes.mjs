#!/usr/bin/env node
/**
 * importar-citacoes.mjs — citações, área e periódico de cada artigo (OpenAlex)
 *
 *   cd site-novo
 *   node importar-citacoes.mjs            # usa o cache quando existe
 *   node importar-citacoes.mjs --refazer  # consulta o OpenAlex de novo (atualiza citações)
 *
 * Para cada DOI de src/data/publications.json consulta o OpenAlex (dados abertos)
 * e guarda: número de citações, área (campo e subcampo do tópico principal) e
 * o periódico (editora e citações médias em 2 anos, um indicador aberto
 * parecido com o fator de impacto, mas NÃO é o JCR).
 *
 * Gera src/data/publications-metrics.json. Cache bruto em ../cache/openalex-cit/.
 * Sem dependências. Node 18+.
 */

import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.cwd();
const DATA = path.join(RAIZ, 'src', 'data');
const CACHE = path.join(RAIZ, '..', 'cache', 'openalex-cit');
const REFAZER = process.argv.includes('--refazer');
const LOTE = 40;
const UA = { 'User-Agent': 'nano-site-importer/1.0' };

fs.mkdirSync(CACHE, { recursive: true });
const pubs = JSON.parse(fs.readFileSync(path.join(DATA, 'publications.json'), 'utf8')).publications;
const dois = [...new Set(pubs.filter((p) => p.group === 'artigo' && p.doi).map((p) => p.doi.toLowerCase()))];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function pegar(url, arq) {
  if (!REFAZER && fs.existsSync(arq)) return JSON.parse(fs.readFileSync(arq, 'utf8'));
  for (let t = 0; t < 4; t++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) { const j = await r.json(); fs.writeFileSync(arq, JSON.stringify(j.results)); await espera(250); return j.results; }
    console.warn(`  HTTP ${r.status}, tentando de novo`);
    await espera(1500 * (t + 1));
  }
  throw new Error('falhou: ' + url);
}

// 1. artigos
const works = [];
for (let i = 0; i * LOTE < dois.length; i++) {
  const lista = dois.slice(i * LOTE, (i + 1) * LOTE);
  const filtro = 'doi:' + lista.map((d) => 'https://doi.org/' + d).join('|');
  const url = `https://api.openalex.org/works?filter=${encodeURIComponent(filtro)}&per-page=${LOTE}`
    + '&select=doi,cited_by_count,primary_topic,primary_location';
  works.push(...await pegar(url, path.join(CACHE, `works-${String(i).padStart(3, '0')}.json`)));
}

// 2. periódicos (fontes) citados pelos artigos
const fontesIds = [...new Set(works.map((w) => w.primary_location?.source?.id).filter(Boolean)
  .map((id) => id.split('/').pop()))];
const fontes = new Map();
for (let i = 0; i * LOTE < fontesIds.length; i++) {
  const lista = fontesIds.slice(i * LOTE, (i + 1) * LOTE);
  const url = `https://api.openalex.org/sources?filter=openalex:${lista.join('|')}&per-page=${LOTE}`
    + '&select=id,display_name,host_organization_name,summary_stats,type';
  for (const s of await pegar(url, path.join(CACHE, `sources-${String(i).padStart(3, '0')}.json`))) {
    fontes.set(s.id.split('/').pop(), {
      name: s.display_name,
      publisher: s.host_organization_name ?? null,
      mean_2yr: s.summary_stats?.['2yr_mean_citedness'] != null ? Math.round(s.summary_stats['2yr_mean_citedness'] * 10) / 10 : null,
      h_index: s.summary_stats?.h_index ?? null,
    });
  }
}

// 3. saída enxuta, por DOI
const artigos = {};
for (const w of works) {
  if (!w.doi) continue;
  const doi = w.doi.replace(/^https?:\/\/doi\.org\//, '').toLowerCase();
  const t = w.primary_topic;
  artigos[doi] = {
    cited_by: w.cited_by_count ?? 0,
    field: t?.field?.display_name ?? null,
    subfield: t?.subfield?.display_name ?? null,
    source: w.primary_location?.source?.id?.split('/').pop() ?? null,
  };
}

const saida = {
  _doc: 'Gerado por importar-citacoes.mjs a partir do OpenAlex (openalex.org). Citações mudam com o tempo: rode de novo com --refazer para atualizar. mean_2yr = citações médias em 2 anos do periódico (indicador aberto do OpenAlex; não é o fator de impacto JCR).',
  _gerado_em: new Date().toISOString().slice(0, 10),
  _total_dois: dois.length,
  _encontrados: Object.keys(artigos).length,
  artigos,
  fontes: Object.fromEntries(fontes),
};
fs.writeFileSync(path.join(DATA, 'publications-metrics.json'), JSON.stringify(saida, null, 1) + '\n');
console.log(`${saida._encontrados} de ${dois.length} DOIs encontrados; ${fontes.size} periódicos.`);
