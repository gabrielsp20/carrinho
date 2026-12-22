// Produto na vitrine: a imagem (foto sua ou 3D), a cor dele e o bloco usado em todas as telas.
import { esc } from './util.js';
import { cat } from './logic.js';
import { ilustracaoDe, corDaImagem } from './ilustracoes.js';

const nomeDe = p => (p.grupo ? p.grupo + ' ' : '') + (p.nome || '');
export const desenhoDe = p => ilustracaoDe(nomeDe(p), cat(p.categoriaId)?.nome);
export const corDe = p => p ? corDaImagem(nomeDe(p), cat(p.categoriaId)?.nome) : '#E69033';
export const figura = (p, cls = '') => `<img class="${cls} ${p.foto ? 'fig-foto' : ''}" src="${p.foto ? esc(p.foto) : desenhoDe(p)}" alt="" draggable="false">`;
export const selo = v => (v > 0 ? '+' : '−') + (Math.abs(v) < 9.95 && Math.abs(v) % 1 >= .05 ? Math.abs(v).toFixed(1).replace('.', ',') : Math.abs(v).toFixed(0)) + '%';

// Bloco: imagem, nome, uma linha e um selo no canto
export function bloco(p, { sub = '', selo = '', attrs = '', cls = '', href = '' } = {}) {
  const t = href ? 'a' : 'button';
  return `<${t} class="tl ${cls}" ${href ? `href="${href}"` : 'type="button"'} ${attrs}>${figura(p)}<b>${esc(p.nome)}</b>${sub ? `<small>${sub}</small>` : ''}${selo ? `<span class="tl-q">${selo}</span>` : ''}</${t}>`;
}
export const blocoMais = (texto, attrs, href, icone) => `<a class="tl mais" href="${href}" ${attrs || ''}>${icone}<b>${texto}</b></a>`;
