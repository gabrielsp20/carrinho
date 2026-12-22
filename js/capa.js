// Capas: cada produto tem uma cor própria, escolhida para o desenho não sumir no fundo.
import { esc, corOk } from './util.js';
import { cat } from './logic.js';
import { ilustracaoDe } from './ilustracoes.js';

const CORES = ['#B31C25', '#D98324', '#1F7F50', '#D5511F', '#A88F3C', '#2F7F86', '#8A4E7A'];
const rgb = h => { h = corOk(h).slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const dist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const memo = new Map();

function corDoDesenho(src, nome) {
  const k = src.length + '|' + nome;
  if (memo.has(k)) return memo.get(k);
  const fortes = [...new Set((decodeURIComponent(src).match(/fill="#[0-9a-fA-F]{6}"/g) || []).map(x => x.slice(6, 13)))].slice(0, 3);
  let h = 0; for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const boas = CORES.map(c => ({ c, d: Math.min(...fortes.map(f => dist(c, f)), 999) })).sort((a, b) => b.d - a.d).slice(0, 4);
  const cor = boas[h % boas.length].c;
  memo.set(k, cor); return cor;
}

const nomeDe = p => (p.grupo || p.nome || '') + ' ' + (p.nome || '');
export const desenhoDe = p => ilustracaoDe(nomeDe(p), cat(p.categoriaId)?.nome);
export const corDe = p => p ? corDoDesenho(desenhoDe(p), p.nome || '') : '#17804A';

// Quadro colorido com o produto dentro (foto preenche; sem foto, o desenho)
export function capa(p, cls = '', selo = '') {
  p = p || { nome: '' };
  return `<span class="capa ${cls} ${p.foto ? 'foto' : ''}" style="--c:${corDe(p)}"><img src="${p.foto ? esc(p.foto) : desenhoDe(p)}" alt="" loading="lazy">${selo ? `<b>${esc(selo)}</b>` : ''}</span>`;
}
// O produto solto, grande, para o destaque e a tela da compra
export const figura = p => `<img class="${p.foto ? 'fig-foto' : ''}" src="${p.foto ? esc(p.foto) : desenhoDe(p)}" alt="">`;

// Escurece até o texto branco ler bem em cima
export function fundo(cor) {
  let c = rgb(cor);
  const lum = v => { const l = v.map(x => x / 255).map(x => x <= .04 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
  while (1.05 / (lum(c) + .05) < 4.2) c = c.map(x => x * .94);
  return '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
}
export const selo = v => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(0) + '%';
