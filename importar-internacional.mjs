#!/usr/bin/env node
/**
 * importar-internacional.mjs — colaborações internacionais a partir dos artigos
 *
 *   cd site-novo
 *   node importar-internacional.mjs            # usa o cache quando existe
 *   node importar-internacional.mjs --refazer  # consulta o OpenAlex de novo
 *
 * Método (o mesmo do portal REDEMAT):
 *   1. pega os DOIs de src/data/publications.json (artigos do scriptLattes);
 *   2. consulta o OpenAlex (api.openalex.org, dados abertos) pelas afiliações
 *      de todos os autores de cada artigo;
 *   3. conta, por instituição ESTRANGEIRA (country_code != BR), em quantos
 *      artigos distintos ela aparece, em que anos e com quais docentes do NANO.
 *
 * Gera src/data/international-auto.json. Coautoria não é acordo formal: a
 * página apresenta isso como "colaborações por coautoria". Parcerias formais
 * (projetos, convênios) continuam manuais em src/data/international.json.
 *
 * Cache bruto em ../cache/openalex/ (um arquivo por lote de DOIs).
 * Sem dependências. Node 18+.
 */

import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.cwd();
const DATA = path.join(RAIZ, 'src', 'data');
const CACHE = path.join(RAIZ, '..', 'cache', 'openalex');
const REFAZER = process.argv.includes('--refazer');
const LOTE = 40;

fs.mkdirSync(CACHE, { recursive: true });
const pubs = JSON.parse(fs.readFileSync(path.join(DATA, 'publications.json'), 'utf8')).publications;
const artigos = pubs.filter((p) => p.group === 'artigo' && p.doi);
const porDoi = new Map(artigos.map((p) => [p.doi.toLowerCase(), p]));
const dois = [...porDoi.keys()];

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function buscarLote(lista, i) {
  const arq = path.join(CACHE, `lote-${String(i).padStart(3, '0')}.json`);
  if (!REFAZER && fs.existsSync(arq)) return JSON.parse(fs.readFileSync(arq, 'utf8'));
  const filtro = 'doi:' + lista.map((d) => 'https://doi.org/' + d).join('|');
  const url = `https://api.openalex.org/works?filter=${encodeURIComponent(filtro)}`
            + `&per-page=${LOTE}&select=doi,publication_year,authorships`;
  for (let t = 0; t < 4; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'nano-site-importer/1.0' } });
    if (r.ok) {
      const j = await r.json();
      fs.writeFileSync(arq, JSON.stringify(j.results));
      await espera(250);
      return j.results;
    }
    console.warn(`  lote ${i}: HTTP ${r.status}, tentando de novo`);
    await espera(1500 * (t + 1));
  }
  throw new Error(`lote ${i} falhou`);
}

const resultados = [];
for (let i = 0; i * LOTE < dois.length; i++) {
  resultados.push(...await buscarLote(dois.slice(i * LOTE, (i + 1) * LOTE), i));
  process.stdout.write(`\r  OpenAlex: ${Math.min((i + 1) * LOTE, dois.length)}/${dois.length} DOIs`);
}
console.log();

// -------------------------------------------------------------- agregação
const inst = new Map();     // id OpenAlex -> registro
// todas as instituições estrangeiras do conjunto, para dobrar institutos na mãe
const todos = new Set(resultados.flatMap((w) => (w.authorships ?? [])
  .flatMap((a) => a.institutions ?? []).filter((i) => i.country_code && i.country_code !== 'BR').map((i) => i.id)));
const paises = new Map();   // código -> { artigos:Set }
let resolvidos = 0, comExterior = 0;

for (const w of resultados) {
  const doi = (w.doi ?? '').replace('https://doi.org/', '').toLowerCase();
  const p = porDoi.get(doi);
  if (!p) continue;
  resolvidos++;
  const vistos = new Map();
  for (const a of w.authorships ?? [])
    for (const ins of a.institutions ?? [])
      if (ins.country_code && ins.country_code !== 'BR' && ins.id) vistos.set(ins.id, ins);
  if (vistos.size) comExterior++;
  // instituto dentro de outra instituição também presente no artigo → conta só a mãe
  for (const [id, ins] of [...vistos]) {
    const maes = (ins.lineage ?? []).filter((l) => l !== id);
    if (maes.some((m) => vistos.has(m) || todos.has(m))) vistos.delete(id);
  }
  for (const [id, ins] of vistos) {
    if (!inst.has(id)) inst.set(id, {
      id: id.replace('https://openalex.org/', ''), name: ins.display_name,
      country_code: ins.country_code, ror: ins.ror ?? null, type: ins.type ?? null,
      artigos: new Set(), anos: new Set(), docentes: new Set(),
    });
    const r = inst.get(id);
    r.artigos.add(doi); r.anos.add(p.year); p.faculty.forEach((f) => r.docentes.add(f));
    if (!paises.has(ins.country_code)) paises.set(ins.country_code, new Set());
    paises.get(ins.country_code).add(doi);
  }
}

const institutions = [...inst.values()]
  .map((r) => ({
    id: r.id, name: r.name, country_code: r.country_code, ror: r.ror, type: r.type,
    papers: r.artigos.size,
    first_year: Math.min(...r.anos), last_year: Math.max(...r.anos),
    faculty: [...r.docentes].sort(),
    dois: [...r.artigos].sort(),
  }))
  .sort((a, b) => b.papers - a.papers || b.last_year - a.last_year || a.name.localeCompare(b.name));

const countries = [...paises.entries()]
  .map(([cc, s]) => ({ country_code: cc, papers: s.size,
    institutions: institutions.filter((i) => i.country_code === cc).length }))
  .sort((a, b) => b.papers - a.papers);

const saida = {
  _doc: 'GERADO por importar-internacional.mjs — não editar à mão. Instituições estrangeiras que aparecem nas afiliações dos coautores dos artigos do grupo, segundo o OpenAlex. Coautoria, não acordo formal.',
  _gerado_em: new Date().toISOString().slice(0, 10),
  _fonte: 'publications.json (scriptLattes) + OpenAlex (api.openalex.org)',
  articles_with_doi: dois.length,
  articles_resolved: resolvidos,
  articles_international: comExterior,
  countries,
  institutions,
};
fs.writeFileSync(path.join(DATA, 'international-auto.json'), JSON.stringify(saida, null, 1));
console.log(`  resolvidos ${resolvidos}/${dois.length}; com coautor estrangeiro: ${comExterior}`);
console.log(`  ${institutions.length} instituições, ${countries.length} países`);
console.log('  top 15:');
institutions.slice(0, 15).forEach((i) => console.log(`   ${i.papers}  ${i.country_code}  ${i.name}  [${i.faculty.join(', ')}]`));
