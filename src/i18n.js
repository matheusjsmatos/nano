// Internacionalização do site. Português na raiz, inglês em /en/.
//
//   import { useLang } from '../i18n.js';
//   const { t, L, href, lang } = useLang(Astro.props.lang);
//   t('nav.people')            -> texto da interface
//   L(area, 'name')            -> area.name_en (em inglês) ou area.name_pt (fallback)
//   href('people/')            -> /nano/people/  ou  /nano/en/people/
//   asset('media/x.png')       -> /nano/media/x.png (independe do idioma)

export const LANGS = ['pt', 'en'];

export const UI = {
  pt: {
    'site.desc': 'Grupo de pesquisa em física da matéria condensada e nanociência da Universidade Federal de Ouro Preto.',
    'skip': 'Pular para o conteúdo',
    'nav.research': 'Pesquisa', 'nav.people': 'Pessoas', 'nav.publications': 'Publicações',
    'nav.projects': 'Projetos', 'nav.facilities': 'Laboratórios', 'nav.international': 'Internacional',
    'nav.outreach': 'Divulgação', 'nav.awards': 'Prêmios', 'nav.news': 'Notícias', 'nav.about': 'Sobre',
    'theme': 'Alternar modo claro e escuro', 'menu': 'Menu', 'close': 'Fechar',
    'menu.open.aria': 'Abrir menu de navegação', 'menu.close.aria': 'Fechar menu de navegação',
    'nav.aria': 'Principal', 'skip.footer': 'Pular para o rodapé', 'skip.nav': 'Pular para o menu',
    'a11y.btn': 'Acessibilidade', 'a11y.title': 'Opções de acessibilidade',
    'a11y.font': 'Tamanho do texto', 'a11y.dec': 'Diminuir texto', 'a11y.inc': 'Aumentar texto', 'a11y.reset': 'Tamanho padrão',
    'a11y.contrast': 'Alto contraste', 'a11y.close': 'Fechar opções de acessibilidade',
    'a11y.dyslexia': 'Leitura para dislexia', 'a11y.ruler': 'Régua de leitura',
    'a11y.spacing': 'Espaçar texto', 'a11y.motion': 'Pausar animações', 'a11y.page': 'Acessibilidade neste site',
    'skips.aria': 'Barra de acessibilidade', 'sitemap': 'Mapa do site', 'crumbs': 'Você está aqui', 'home': 'Início', 'skip.short': 'Conteúdo', 'skip.nav.short': 'Menu', 'skip.footer.short': 'Rodapé', 'prefs': 'Preferências', 'theme.short': 'Claro/escuro',
    'lang.switch': 'English', 'lang.switch.aria': 'Read this page in English',
    'ftr.dept': 'Departamento de Física — ICEB', 'ftr.univ': 'Universidade Federal de Ouro Preto',
    'ftr.research': 'Pesquisa', 'ftr.areas': 'Áreas', 'ftr.topics': 'Temas',
    'ftr.group': 'Grupo', 'ftr.training': 'Formação no NANO', 'ftr.intl': 'Cooperação internacional', 'ftr.outreach': 'Divulgação científica',
    'ftr.contact': 'Contato', 'ftr.join': 'Venha para o NANO', 'ftr.dgp': 'Diretório de Grupos CNPq',
    'funding': 'Financiamento',
    'pt.only': 'Conteúdo disponível apenas em português.',
  },
  en: {
    'site.desc': 'Condensed matter physics and nanoscience research group at the Federal University of Ouro Preto, Brazil.',
    'skip': 'Skip to content',
    'nav.research': 'Research', 'nav.people': 'People', 'nav.publications': 'Publications',
    'nav.projects': 'Projects', 'nav.facilities': 'Facilities', 'nav.international': 'International',
    'nav.outreach': 'Outreach', 'nav.awards': 'Awards', 'nav.news': 'News', 'nav.about': 'About',
    'theme': 'Toggle light and dark mode', 'menu': 'Menu', 'close': 'Close',
    'menu.open.aria': 'Open navigation menu', 'menu.close.aria': 'Close navigation menu',
    'nav.aria': 'Main', 'skip.footer': 'Skip to footer', 'skip.nav': 'Skip to menu',
    'a11y.btn': 'Accessibility', 'a11y.title': 'Accessibility options',
    'a11y.font': 'Text size', 'a11y.dec': 'Decrease text size', 'a11y.inc': 'Increase text size', 'a11y.reset': 'Default text size',
    'a11y.contrast': 'High contrast', 'a11y.close': 'Close accessibility options',
    'a11y.dyslexia': 'Dyslexia-friendly reading', 'a11y.ruler': 'Reading ruler',
    'a11y.spacing': 'Wider text spacing', 'a11y.motion': 'Pause animations', 'a11y.page': 'Accessibility on this site',
    'skips.aria': 'Accessibility bar', 'sitemap': 'Site map', 'crumbs': 'You are here', 'home': 'Home', 'skip.short': 'Content', 'skip.nav.short': 'Menu', 'skip.footer.short': 'Footer', 'prefs': 'Preferences', 'theme.short': 'Light/dark',
    'lang.switch': 'Português', 'lang.switch.aria': 'Ler esta página em português',
    'ftr.dept': 'Department of Physics — ICEB', 'ftr.univ': 'Federal University of Ouro Preto',
    'ftr.research': 'Research', 'ftr.areas': 'Areas', 'ftr.topics': 'Topics',
    'ftr.group': 'Group', 'ftr.training': 'Training at NANO', 'ftr.intl': 'International cooperation', 'ftr.outreach': 'Science outreach',
    'ftr.contact': 'Contact', 'ftr.join': 'Join NANO', 'ftr.dgp': 'CNPq Research Groups Directory',
    'funding': 'Funding',
    'pt.only': 'This content is available in Portuguese only.',
  },
};

const BASE = import.meta.env.BASE_URL;
export const asset = (s) => (BASE + '/' + s).replace(/\/{2,}/g, '/');

export function useLang(lang = 'pt') {
  const dict = UI[lang] ?? UI.pt;
  return {
    lang,
    t: (k, vars) => {
      let s = dict[k] ?? UI.pt[k] ?? k;
      if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, b);
      return s;
    },
    // campo bilíngue: obj.<campo>_en em inglês, com retorno ao _pt; aceita também {pt,en}
    L: (obj, field) => {
      if (!obj) return null;
      if (lang === 'en') return obj[`${field}_en`] ?? obj[`${field}_pt`] ?? obj[field] ?? null;
      return obj[`${field}_pt`] ?? obj[field] ?? null;
    },
    href: (s = '') => asset((lang === 'en' ? 'en/' : '') + s),
    asset,
    // número e data no formato do idioma
    num: (n) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR').format(n),
    country: (cc) => new Intl.DisplayNames([lang === 'en' ? 'en' : 'pt-BR'], { type: 'region' }).of(cc),
  };
}

// caminho equivalente no outro idioma (para o botão PT/EN)
export function altPath(pathname) {
  const b = BASE.replace(/\/$/, '');
  const rest = pathname.startsWith(b) ? pathname.slice(b.length) : pathname;
  if (rest === '/en' || rest.startsWith('/en/')) return { lang: 'pt', path: b + (rest.slice(3) || '/') };
  return { lang: 'en', path: b + '/en' + (rest || '/') };
}
