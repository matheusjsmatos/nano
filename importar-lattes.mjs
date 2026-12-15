#!/usr/bin/env node
/**
 * importar-lattes.mjs — importador do scriptLattes para o site do NANO
 *
 *   cd site-novo
 *   node importar-lattes.mjs
 *
 *   node importar-lattes.mjs --lattes=/caminho/da/saida/do/scriptLattes
 *
 * Lê a pasta json/ gerada pelo scriptLattes da nova Plataforma Lattes (um
 * arquivo por docente) e regenera src/data/publications.json.
 *
 * Cada artigo já vem dentro do arquivo do docente, então a autoria é direta.
 * Artigos em coautoria entre docentes são unidos pelo DOI; título+ano é o
 * reserva. Qualis e título corrigido são herdados do publications.json
 * anterior quando o DOI coincide (o JSON novo não traz Qualis, e alguns
 * títulos vêm do Lattes com caracteres trocados por "¿").
 *
 * Sem dependências. Node 18+.
 */

import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.cwd();
const DATA = path.join(RAIZ, 'src', 'data');
const LATTES = process.argv.find((a) => a.startsWith('--lattes='))?.slice(9)
            ?? path.join(RAIZ, '..', 'teste-01');
const F = (n) => path.join(LATTES, n);
const existe = (p) => fs.existsSync(p);

if (!existe(LATTES)) { console.error('Pasta nao encontrada: ' + LATTES); process.exit(1); }

// ---------------------------------------------------------------- utilidades

const norm = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

const lerTxt = (p) => {
  const b = fs.readFileSync(p);
  let s = b.toString('utf8');
  if (s.includes('\uFFFD')) s = new TextDecoder('latin1').decode(b);
  return s;
};
const lerJson = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

const TIPOS = {
  artigoEmPeriodico:                { label: 'Artigo em periódico',            grupo: 'artigo' },
  artigoAceito:                     { label: 'Artigo aceito para publicação',  grupo: 'artigo' },
  livro:                            { label: 'Livro',                          grupo: 'livro' },
  capituloDeLivro:                  { label: 'Capítulo de livro',              grupo: 'livro' },
  trabalhoCompletoEmCongresso:      { label: 'Trabalho completo em congresso', grupo: 'congresso' },
  resumoExpandidoEmCongresso:       { label: 'Resumo expandido',               grupo: 'congresso' },
  resumoEmCongresso:                { label: 'Resumo em congresso',            grupo: 'congresso' },
  apresentacaoDeTrabalho:           { label: 'Apresentação de trabalho',       grupo: 'congresso' },
  textoEmJornalOuRevista:           { label: 'Texto em jornal ou revista',     grupo: 'divulgacao' },
  outroTipoDeProducaoBibliografica: { label: 'Outra produção bibliográfica',   grupo: 'outro' },
};
const rotulo = (t) => TIPOS[t]?.label ?? t;
const grupoDe = (t) => TIPOS[t]?.grupo ?? 'outro';
const ARTIGO = new Set(['artigoEmPeriodico', 'artigoAceito']);

// --------------------------------------------------------- docentes do grupo

const MAPA = {
  '2373454332205980': 'oliveira-alan',
  '4012812193989993': 'barboza-ana-paula',
  '8756368667136851': 'almeida-ive',
  '1641624738512086': 'soares-jaqueline',
  '0559001373784925': 'brant-juliana',
  '6221953730638193': 'matos-matheus',
  '6547688274068001': 'prado-mariana',
  '4374918656241879': 'batista-ronaldo',
  '9945942332231660': 'manhabosco-taise',
};

// contagem de ARTIGOS (periódico + aceito) no Lattes, json do scriptLattes de 14/12/2026
const CONFERENCIA = {
  'matos-matheus': 59, 'oliveira-alan': 58, 'barboza-ana-paula': 54,
  'soares-jaqueline': 34, 'almeida-ive': 13, 'brant-juliana': 16,
  'prado-mariana': 15, 'batista-ronaldo': 66, 'manhabosco-taise': 49,
};

// ------------------------------------------------------------------ discentes

let discentes = [];
const push = (nome, situacao) => { if (nome) discentes.push({ nome, situacao }); };
try {
  const a = lerJson('students-active.json');
  for (const k of ['postdocs','phd','msc','ic']) for (const s of a[k] ?? []) push(s.name, 'ativo');
} catch {}
for (const f of ['former-students.json','former-students-msc.json','former-students-ic.json']) {
  try {
    const d = lerJson(f);
    for (const k of ['former','msc','ic','outras_areas']) for (const s of d[k] ?? []) push(s.name, 'egresso');
  } catch {}
}
discentes = [...new Map(discentes.map((d) => [norm(d.nome), d])).values()]
  .map((d) => { const t = norm(d.nome).split(' ').filter((x) => x.length > 2);
                return { ...d, sobrenome: t[t.length-1], primeiro: t[0] }; })
  .filter((d) => d.sobrenome && d.primeiro);

const tax = lerJson('taxonomy.json');

// ------------------------------------------------------------------ JSON

const limpaDoi = (u) => u ? u.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim().toLowerCase() || null : null;

// chave do JSON -> tipo usado no site, e o campo que traz o veículo
const SECOES = {
  artigos_periodicos:             ['artigoEmPeriodico',           'revista'],
  artigos_aceitos:                ['artigoAceito',                'revista'],
  trabalhos_completos_congressos: ['trabalhoCompletoEmCongresso', 'evento'],
  resumos_expandidos:             ['resumoExpandidoEmCongresso',  'evento'],
};

const PASTA_JSON = existe(path.join(LATTES, 'json')) ? path.join(LATTES, 'json') : LATTES;
const arquivos = fs.readdirSync(PASTA_JSON).filter((f) => f.endsWith('.json'));
if (!arquivos.length) { console.error('Nenhum .json em ' + PASTA_JSON); process.exit(1); }

const porMembro = [];
const membrosDesconhecidos = new Set();
const atualizacao = {};
for (const f of arquivos) {
  const d = JSON.parse(fs.readFileSync(path.join(PASTA_JSON, f), 'utf8'));
  const info = d.informacoes_pessoais ?? {};
  const id = MAPA[String(info.id_lattes ?? '').trim()];
  if (!id) { membrosDesconhecidos.add(info.nome_completo ?? f); continue; }
  atualizacao[id] = info.atualizacao_cv ?? null;
  for (const [secao, [tipo, campo]] of Object.entries(SECOES)) {
    for (const x of d.producao_bibliografica?.[secao] ?? []) {
      const titulo = (x.titulo ?? '').trim();
      const ano = parseInt(x.ano, 10) || null;
      if (!titulo || !ano) continue;
      porMembro.push({
        tipo, membro: id, ano, titulo,
        doi: limpaDoi(x.doi),
        veiculo: (x[campo] ?? '').trim() || null,
        autores: (x.autores ?? '').trim(),
        qualis: (x.qualis ?? '').trim() || null,
      });
    }
  }
}
const faltando = Object.values(MAPA).filter((id) => !(id in atualizacao));
if (faltando.length) console.warn('  ATENCAO: sem arquivo json para ' + faltando.join(', '));

// herança do publications.json anterior: Qualis e título sem "¿"
// (só artigos: no CSV antigo a coluna Qualis dos congressos trazia o nome do evento)
const anterior = new Map();
const kAnt = (titulo, ano) => 't:' + ano + '|' + norm(titulo).slice(0, 70);
try {
  for (const p of lerJson('publications.json').publications ?? []) {
    if (!ARTIGO.has(p.type)) continue;
    if (p.doi) anterior.set('d:' + p.doi, p);
    anterior.set(kAnt(p.title, p.year), p);
  }
} catch {}
let herdouQualis = 0, herdouTitulo = 0;
for (const r of porMembro) {
  if (!ARTIGO.has(r.tipo)) continue;
  const old = (r.doi && anterior.get('d:' + r.doi)) || anterior.get(kAnt(r.titulo, r.ano));
  if (!old) continue;
  if (!r.qualis && old.qualis) { r.qualis = old.qualis; herdouQualis++; }
  if (/[\u00BF\uFFFD]/.test(r.titulo) && !/[\u00BF\uFFFD]/.test(old.title)) { r.titulo = old.title; herdouTitulo++; }
}

const doGrupo = porMembro;

// chaves: DOI primeiro, título+ano como reserva
const kDoi = (r) => (r.doi ? 'd:' + r.doi : null);
const kTit = (r) => 't:' + r.ano + '|' + norm(r.titulo).slice(0, 70);

const autoria = new Map();
const add = (k, id) => { if (!k) return; if (!autoria.has(k)) autoria.set(k, new Set()); autoria.get(k).add(id); };
for (const r of porMembro) { add(kDoi(r), r.membro); add(kTit(r), r.membro); }

// quantos artigos cada membro tem no próprio Lattes (verdade de referência)
const noCsvPorMembro = {};
for (const r of porMembro) {
  if (!ARTIGO.has(r.tipo)) continue;
  noCsvPorMembro[r.membro] = (noCsvPorMembro[r.membro] ?? 0) + 1;
}

// ------------------------------------------------------------- montagem

const pubs = doGrupo.map((r) => {
  const autores = r.autores.split(';').map((a) => a.trim().replace(/\.$/, '')).filter(Boolean);
  const faculty = [...new Set([
    ...(autoria.get(kDoi(r)) ?? []),
    ...(autoria.get(kTit(r)) ?? []),
  ])];

  const students = [];
  for (const a of autores) {
    const na = norm(a);
    for (const s of discentes) {
      if (students.some((x) => x.name === s.nome)) continue;
      if (na.includes(s.sobrenome) && na.includes(s.primeiro)) students.push({ name: s.nome, status: s.situacao });
    }
  }

  const alvo = ' ' + norm(r.titulo) + ' ';
  const terms = tax.terms.filter((t) => [t.pt, t.en, ...(t.syn ?? [])]
    .some((c) => { const n = norm(c); return n.length > 2 && alvo.includes(' ' + n + ' '); })).map((t) => t.id);

  return {
    id: r.doi ? 'doi-' + slugify(r.doi) : slugify(r.titulo) + '-' + r.ano,
    type: r.tipo, type_label: rotulo(r.tipo), group: grupoDe(r.tipo),
    title: r.titulo, authors: autores, year: r.ano,
    venue: r.veiculo, doi: r.doi, url: r.doi ? 'https://doi.org/' + r.doi : null,
    qualis: r.qualis && !/nao identificado/i.test(r.qualis) ? r.qualis : null,
    faculty, students, terms,
  };
});

const mapa = new Map();
for (const p of pubs) {
  const k = p.doi ? 'd:' + p.doi : 't:' + norm(p.title).slice(0, 70) + '|' + p.year;
  if (!mapa.has(k)) { mapa.set(k, p); continue; }
  const a = mapa.get(k);
  a.faculty = [...new Set([...a.faculty, ...p.faculty])];
  a.terms = [...new Set([...a.terms, ...p.terms])];
  for (const s of p.students) if (!a.students.some((x) => x.name === s.name)) a.students.push(s);
  if (!a.qualis && p.qualis) a.qualis = p.qualis;
}
const finais = [...mapa.values()].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
const artigos = finais.filter((x) => ARTIGO.has(x.type));

// ----------------------------------------------------------- estatística

const porDocenteArtigos = {};
for (const id of Object.values(MAPA)) porDocenteArtigos[id] = artigos.filter((p) => p.faculty.includes(id)).length;
const porTipo = {}; for (const p of finais) porTipo[p.type_label] = (porTipo[p.type_label] ?? 0) + 1;
const porAno = {};  for (const p of artigos) porAno[p.year] = (porAno[p.year] ?? 0) + 1;
const porTermo = {}; for (const p of artigos) for (const t of p.terms) porTermo[t] = (porTermo[t] ?? 0) + 1;
const anos = finais.map((p) => p.year);
const semDocente = finais.filter((p) => p.faculty.length === 0);

fs.writeFileSync(path.join(DATA, 'publications.json'), JSON.stringify({
  _doc: 'Gerado por importar-lattes.mjs. NAO editar a mao.',
  _gerado_em: new Date().toISOString().slice(0, 10),
  _fonte: 'scriptLattes (nova Plataforma Lattes): json/ por docente, unidos por DOI',
  _cv_atualizado_em: atualizacao,
  _total: finais.length,
  _artigos: artigos.length,
  _periodo: [Math.min(...anos), Math.max(...anos)],
  _com_doi: finais.filter((p) => p.doi).length,
  _com_discente: artigos.filter((p) => p.students.length > 0).length,
  _sem_docente: semDocente.length,
  _artigos_por_docente: porDocenteArtigos,
  _por_tipo: porTipo, _por_ano: porAno, _por_termo: porTermo,
  publications: finais,
}, null, 2), 'utf8');

// -------------------------------------------------------------- relatório

const p4 = (n) => String(n).padStart(4);
console.log('');
console.log('  total (todos os tipos) ..... ' + finais.length);
console.log('  ARTIGOS em periodico ....... ' + artigos.length);
console.log('  periodo .................... ' + Math.min(...anos) + '-' + Math.max(...anos));
console.log('  com DOI .................... ' + finais.filter((p) => p.doi).length);
console.log('  artigos com aluno do grupo . ' + artigos.filter((p) => p.students.length > 0).length);
console.log('  sem docente identificado ... ' + semDocente.length);
console.log('');
console.log('  ARTIGOS por docente        aqui  esperado  no Lattes');
let ok = true;
for (const [id, n] of Object.entries(porDocenteArtigos).sort((a, b) => b[1] - a[1])) {
  const esp = CONFERENCIA[id], csv = noCsvPorMembro[id] ?? 0;
  const bate = esp === undefined || esp === n;
  if (!bate) ok = false;
  console.log('   ' + id.padEnd(22) + p4(n) + p4(esp ?? '-') + p4(csv) + (bate ? '' : '   <-- DIVERGE'));
}
console.log('');
console.log(ok ? '  Todas as contagens conferem.' : '  Ha divergencias. A coluna "no Lattes" mostra quantos');
if (!ok) console.log('  artigos o scriptLattes atribui ao docente; se ela bate com');
if (!ok) console.log('  o esperado, o problema e o cruzamento, nao a fonte.');
console.log('');
console.log('  por tipo:');
for (const [t, n] of Object.entries(porTipo).sort((a, b) => b[1] - a[1])) console.log('   ' + p4(n) + '  ' + t);
console.log('');
if (semDocente.length) {
  console.log('  sem docente (primeiros 5):');
  for (const p of semDocente.slice(0, 5)) console.log('    ' + p.year + '  ' + p.title.slice(0, 62));
  console.log('');
}
if (membrosDesconhecidos.size) {
  console.log('  arquivos json sem id no MAPA: ' + [...membrosDesconhecidos].join(', '));
  console.log('');
}
console.log('  Qualis herdado do arquivo anterior: ' + herdouQualis);
console.log('  titulos corrigidos ("¿"): ' + herdouTitulo);
console.log('');
