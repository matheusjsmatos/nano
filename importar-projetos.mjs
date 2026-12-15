#!/usr/bin/env node
/**
 * importar-projetos.mjs — projetos de pesquisa do scriptLattes
 *
 *   cd site-novo
 *   node importar-projetos.mjs --lattes=/caminho/da/saida/do/scriptLattes
 *
 * Lê a pasta json/ gerada pelo scriptLattes da nova Plataforma Lattes (um
 * arquivo por docente, campo projetos_pesquisa) e gera
 * src/data/projects-lattes.json. Cada projeto traz nome (às vezes com o
 * número do processo na frente), anos, descricao (texto com "Descrição:",
 * "Situação:", "Natureza:"), integrantes [{nome, papel}] e, quando houver,
 * financiadores [{nome, tipo_apoio}]. O mesmo projeto aparece no arquivo de
 * cada docente que participa; a deduplicação junta as cópias.
 *
 * Sem dependencias. Node 18+.
 */

import fs from 'node:fs';
import path from 'node:path';

const RAIZ = process.cwd();
const DATA = path.join(RAIZ, 'src', 'data');
const LATTES = process.argv.find((a) => a.startsWith('--lattes='))?.slice(9)
            ?? path.join(RAIZ, '..', 'teste-01');
const PASTA_JSON = fs.existsSync(path.join(LATTES, 'json')) ? path.join(LATTES, 'json') : LATTES;
const SAIDA = path.join(DATA, 'projects-lattes.json');

if (!fs.existsSync(PASTA_JSON)) { console.error('Nao encontrei ' + PASTA_JSON); process.exit(1); }
const arquivos = fs.readdirSync(PASTA_JSON).filter((f) => f.endsWith('.json'));
if (!arquivos.length) { console.error('Nenhum .json em ' + PASTA_JSON); process.exit(1); }

// ------------------------------------------------------------- utilidades

const ENT = { aacute:'á',agrave:'à',atilde:'ã',acirc:'â',ccedil:'ç',eacute:'é',ecirc:'ê',
  iacute:'í',oacute:'ó',otilde:'õ',ocirc:'ô',uacute:'ú',uuml:'ü',ntilde:'ñ',
  Aacute:'Á',Atilde:'Ã',Ccedil:'Ç',Eacute:'É',Iacute:'Í',Oacute:'Ó',Otilde:'Õ',Uacute:'Ú',
  amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',hellip:'…',deg:'°' };
const deEnt = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] ?? m);

const norm = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

// ------------------------------------------------------- pessoas do NANO

const lerJson = (f) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); }
                         catch { return null; } };
const people = lerJson('people.json');

const docentes = (people?.faculty ?? []).map((f) => {
  const full = norm(f.name_full ?? f.name);
  const toks = full.split(' ').filter((x) => x.length > 2);
  return { id: f.id, name: f.name, full, sobrenome: toks[toks.length - 1], primeiro: toks[0] };
});

let discentes = [];
const a = lerJson('students-active.json');
if (a) for (const k of ['postdocs','phd','msc','ic'])
  for (const s of a[k] ?? []) discentes.push({ name: s.name, status: 'ativo', level: k });
for (const f of ['former-students.json','former-students-msc.json','former-students-ic.json']) {
  const d = lerJson(f);
  if (d) for (const k of ['former','msc','ic','outras_areas'])
    for (const s of d[k] ?? []) discentes.push({ name: s.name, status: 'egresso' });
}
discentes = [...new Map(discentes.map((d) => [norm(d.name), d])).values()].map((d) => {
  const t = norm(d.name).split(' ').filter((x) => x.length > 2);
  return { ...d, sobrenome: t[t.length - 1], primeiro: t[0] };
}).filter((d) => d.sobrenome && d.primeiro);

// O Lattes grafa integrante de varias formas: "Matheus Josue de Souza Matos",
// "Mazzoni, M S C", "DOS SANTOS BARBOSA, MATHEUS", "Ronaldo Batista".
const achaDocente = (nome) => {
  const n = norm(nome);
  return docentes.find((d) => d.full === n)
      ?? docentes.find((d) => n.includes(d.sobrenome) && n.includes(d.primeiro));
};
const achaDiscente = (nome) => {
  const n = norm(nome);
  return discentes.find((d) => norm(d.name) === n)
      ?? discentes.find((d) => n.includes(d.sobrenome) && n.includes(d.primeiro));
};

// ------------------------------------------------------------ leitura

const PROC = /^\s*((?:[A-Z]{2,4}[-\s]?\d{3,6}[-/]\d{2,4}(?:[-/]\d)?)|(?:\d{6}\/\d{4}-\d))\s*[-–:]\s*/;
const PROC_FIM = /\s*[-–]\s*((?:[A-Z]{2,4}[-\s]?\d{3,6}[-/]\d{2,4}(?:[-/]\d)?)|(?:\d{6}\/\d{4}-\d))\s*$/;
const ano = (x) => { const n = parseInt(x, 10); return Number.isFinite(n) && n > 1900 ? n : null; };

const projetos = [];
for (const f of arquivos) {
  const d = JSON.parse(fs.readFileSync(path.join(PASTA_JSON, f), 'utf8'));
  const dono = d.informacoes_pessoais?.nome_completo ?? f;
  for (const x of d.projetos_pesquisa ?? []) {
    let titulo = String(x.nome ?? '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
    if (titulo.length < 8) continue;
    const inicio = ano(x.ano_inicio);
    if (!inicio) continue;
    const fim = /atual/i.test(String(x.ano_conclusao ?? '')) ? null : ano(x.ano_conclusao);

    // número do processo no começo ("APQ-06083-25 - Título") ou no fim ("Chamada ... - 309740/2020-7")
    let grant = null;
    let g = titulo.match(PROC);
    if (g) { grant = g[1].replace(/\s+/g, '-').trim(); titulo = titulo.slice(g[0].length).trim(); }
    else if ((g = titulo.match(PROC_FIM))) { grant = g[1].replace(/\s+/g, '-').trim(); titulo = titulo.slice(0, g.index).trim(); }

    const corpo = deEnt((Array.isArray(x.descricao) ? x.descricao : [x.descricao ?? '']).join(' ')).replace(/\s+/g, ' ');
    const pega = (re) => { const m = corpo.match(re); return m ? m[1].trim() : null; };
    let descricao = pega(/Descri(?:ção|cao)\s*:\s*([\s\S]*?)(?=\s*Situa(?:ção|cao)\s*:|\s*Integrantes\s*:|\s*Financiador|$)/i);
    if (descricao) descricao = descricao.replace(/\.\.$/, '.').trim();
    const situacao = pega(/Situa(?:ção|cao)\s*:\s*([^;.]+)/i);
    const natureza = pega(/Natureza\s*:\s*([^;.]+)/i);
    const valor = pega(/R\$\s*([\d.]+,\d{2})/);

    const equipe = (x.integrantes ?? []).map((m) => {
      const nome = String(m.nome ?? '').replace(/[.;]+$/, '').trim();
      const role = /coorden/i.test(m.papel ?? '') ? 'coordenador' : 'integrante';
      const doc = achaDocente(nome);
      const dis = doc ? null : achaDiscente(nome);
      return {
        name: nome, role,
        nano: !!(doc || dis),
        faculty_id: doc?.id ?? null,
        student: dis ? { name: dis.name, status: dis.status } : null,
      };
    }).filter((m) => m.name.length > 3);

    const financiadores = (x.financiadores ?? []).map((m) => ({
      name: String(m.nome ?? '').trim(), modalidade: (m.tipo_apoio ?? '').trim() || null,
    })).filter((m) => m.name);

    projetos.push({
      id: (grant ? slugify(grant) : slugify(titulo)) + '-' + inicio,
      grant, title_pt: titulo,
      summary_pt: descricao && descricao.length > 25 ? descricao : null,
      start_year: inicio, end_year: fim,
      period: inicio + ' – ' + (fim ?? 'atual'),
      status: /em andamento/i.test(situacao ?? '') || fim === null ? 'active' : 'completed',
      nature: natureza, value_brl_raw: valor,
      team: equipe, funders: financiadores,
      from_members: [dono],
    });
  }
}
if (!projetos.length) { console.error('Nenhum projeto encontrado nos json.'); process.exit(1); }

// ------------------------------------------------------- deduplicação

const chave = (p) => p.grant ? 'g:' + norm(p.grant) : 't:' + norm(p.title_pt).slice(0, 70);
const mapa = new Map();
for (const p of projetos) {
  const k = chave(p);
  if (!mapa.has(k)) { mapa.set(k, JSON.parse(JSON.stringify(p))); continue; }
  const a = mapa.get(k);
  for (const m of p.team) if (!a.team.some((x) => norm(x.name) === norm(m.name))) a.team.push(m);
  for (const f of p.funders) if (!a.funders.some((x) => norm(x.name) === norm(f.name))) a.funders.push(f);
  for (const m of p.from_members) if (!a.from_members.some((x) => norm(x) === norm(m))) a.from_members.push(m);
  if (!a.summary_pt && p.summary_pt) a.summary_pt = p.summary_pt;
  if (!a.grant && p.grant) a.grant = p.grant;
  if (!a.value_brl_raw && p.value_brl_raw) a.value_brl_raw = p.value_brl_raw;
  if (p.start_year < a.start_year) a.start_year = p.start_year;
  if (a.end_year !== null && (p.end_year === null || p.end_year > a.end_year)) a.end_year = p.end_year;
  a.period = a.start_year + ' – ' + (a.end_year ?? 'atual');
  if (p.status === 'active') a.status = 'active';
}

const finais = [...mapa.values()].map((p) => {
  const coord = p.team.find((m) => m.role === 'coordenador');
  return {
    ...p,
    pi: coord?.faculty_id ?? null,
    pi_name: coord?.name ?? null,
    pi_externo: !!(coord && !coord.faculty_id),
    nano_faculty: [...new Set(p.team.filter((m) => m.faculty_id).map((m) => m.faculty_id))],
    nano_students: p.team.filter((m) => m.student).map((m) => m.student.name),
    team_size: p.team.length,
  };
}).sort((x, y) => (y.end_year ?? 9999) - (x.end_year ?? 9999) || y.start_year - x.start_year);

fs.writeFileSync(SAIDA, JSON.stringify({
  _doc: 'Gerado por importar-projetos.mjs a partir do json/ do scriptLattes.',
  _gerado_em: new Date().toISOString().slice(0, 10),
  _total: finais.length,
  _em_andamento: finais.filter((p) => p.status === 'active').length,
  _com_processo: finais.filter((p) => p.grant).length,
  _com_equipe: finais.filter((p) => p.team.length > 0).length,
  _pessoas_distintas: new Set(finais.flatMap((p) => p.team.map((m) => norm(m.name)))).size,
  _nota: 'team[] traz TODOS os integrantes registrados no Lattes, inclusive de fora do NANO. faculty_id e student marcam quem e do grupo.',
  projects: finais,
}, null, 2), 'utf8');

// -------------------------------------------------------- relatório

const p3 = (n) => String(n).padStart(3);
const pessoas = new Set(finais.flatMap((p) => p.team.map((m) => norm(m.name))));
const semEquipe = finais.filter((p) => p.team.length === 0);

console.log('');
console.log('  projetos unicos ............ ' + finais.length);
console.log('  em andamento ............... ' + finais.filter((p) => p.status === 'active').length);
console.log('  com numero de processo ..... ' + finais.filter((p) => p.grant).length);
console.log('  com descricao .............. ' + finais.filter((p) => p.summary_pt).length);
console.log('  com equipe nominal ......... ' + finais.filter((p) => p.team.length > 0).length);
console.log('  com financiador ............ ' + finais.filter((p) => p.funders.length > 0).length);
console.log('  PESSOAS DISTINTAS .......... ' + pessoas.size);
console.log('  maior equipe ............... ' + Math.max(...finais.map((p) => p.team_size)) + ' integrantes');
console.log('');
console.log('  coordenados por docente do NANO:');
for (const d of docentes) {
  const c = finais.filter((p) => p.pi === d.id).length;
  const n = finais.filter((p) => p.nano_faculty.includes(d.id)).length;
  if (n) console.log('   ' + p3(c) + ' coord. de ' + p3(n) + '   ' + d.name);
}
console.log('');
const alunos = new Set(finais.flatMap((p) => p.nano_students));
console.log('  estudantes do NANO em projetos: ' + alunos.size);
if (alunos.size) console.log('    ' + [...alunos].slice(0, 8).join(', ') + (alunos.size > 8 ? ', ...' : ''));
console.log('');
if (semEquipe.length) {
  console.log('  sem equipe (primeiros 4):');
  for (const p of semEquipe.slice(0, 4)) console.log('    ' + p.period.padEnd(15) + p.title_pt.slice(0, 55));
  console.log('');
}
console.log('  gravado em ' + SAIDA);
console.log('');
