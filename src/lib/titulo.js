// Títulos de artigos vindos do Lattes às vezes perdem a formatação química:
// "MoS 2</sub>" (tag de abertura perdida) ou "MoS_{2}" (notação LaTeX).
// Devolve HTML seguro com <sub>/<sup> corretos, para usar com set:html.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function tituloHtml(t = '') {
  return esc(t)
    .replace(/\s?([0-9xyδ+\-.]+)&lt;\/sub&gt;/g, '<sub>$1</sub>')
    .replace(/&lt;\/?su[bp]&gt;/g, '')
    .replace(/_\{([^}]*)\}/g, '<sub>$1</sub>')
    .replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>');
}
