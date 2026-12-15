// @ts-check
import { defineConfig } from 'astro/config';

// IMPORTANTE — GitHub Pages
// Se o repositório for  https://github.com/<usuario>/nano
//   site: 'https://<usuario>.github.io',  base: '/nano'
// Se for o repositório de usuário  <usuario>.github.io
//   site: 'https://<usuario>.github.io',  base: '/'
// Na migração para nano.ufop.br:  site: 'https://nano.ufop.br',  base: '/'
export default defineConfig({
  site: 'https://matheusjsmatos.github.io',
  base: '/nano',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
