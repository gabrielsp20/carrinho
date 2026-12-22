// Peças de interface reutilizáveis: ícones, miniaturas, folhas (sheets), avisos e teclado de preço.
import { esc, iniciais, corOk, brl } from './util.js';
import { cat, compraAberta, prod, merc } from './logic.js';
import { capa, corDe } from './capa.js';
import { cascataSheet } from './anim.js';
import { carrinho, loja } from './arte.js';

const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICON = {
  inicio: sv('<path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z"/>'),
  play: '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M7 4.500v15a1 1 0 0 0 1.500.86l12-7.500a1 1 0 0 0 0-1.720l-12-7.500A1 1 0 0 0 7 4.500z" fill="currentColor"/></svg>',
  baixar: sv('<path d="M5 9l7 7 7-7"/>', 'stroke-width="2.6"'),
  ajustes: sv('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.800"/><circle cx="8" cy="17" r="2.800"/>'),
  lista: sv('<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17"/>'),
  catalogo: sv('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  precos: sv('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  compras: sv('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  mais: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`,
  voltar: sv('<path d="M15 5l-7 7 7 7"/>', 'stroke-width="2.4"'),
  fechar: sv('<path d="M6 6l12 12M18 6L6 18"/>', 'stroke-width="2.4"'),
  mais1: sv('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.6"'),
  busca: sv('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  codigo: sv('<path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3"/><path d="M7 8v8M10 8v8M13 8v8M17 8v8"/>'),
  carrinho: sv('<path d="M3 4h2l2.4 11h10.2L20 8H7"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>'),
  check: sv('<path d="M5 12l5 5 9-10"/>', 'stroke-width="3"'),
  editar: sv('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  lixo: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  camera: sv('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  imagem: sv('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'),
  web: sv('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  seta: sv('<path d="M9 5l7 7-7 7"/>'),
  apagar: sv('<path d="M9 6h11v12H9l-6-6z"/><path d="M13 10l4 4M17 10l-4 4"/>'),
  lanterna: sv('<path d="M8 3h8l-1 6H9z"/><path d="M9 9h6v12H9z"/>'),
  nuvem: sv('<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>'),
  sino: sv('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'),
  etiqueta: sv('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>')
};

// Miniatura do produto: a capa pequena
export const thumb = (p, cls = 'th') => capa(p, cls);
export const thumbItem = (item, p) => capa(p || { nome: item.nome, categoriaId: item.categoriaId }, 'th');
export const ponto = (cor, cls = 'dot') => `<span class="${cls}" style="background:${corOk(cor)}"></span>`;

export function chipPct(v, cls = '') {
  if (v == null || isNaN(v)) return '';
  const k = Math.abs(v) < 0.05 ? 'igual' : v > 0 ? 'subiu' : 'caiu';
  if (k === 'igual') return `<span class="pct igual ${cls}">igual</span>`;
  return `<span class="pct ${k} ${cls}"><span class="sr">${k}</span><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="${v > 0 ? 'M5 1l4.500 8h-9z' : 'M5 9L.5 1h9z'}" fill="currentColor"/></svg>${Math.abs(v).toFixed(1).replace('.', ',')}%</span>`;
}

// ---------- Folha inferior (sheet)
let sheetAtual = null;
export function abrirSheet(html, { onMount, onClose, alto = false } = {}) {
  fecharSheet(true);
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-bg" data-fechar></div><section class="sheet ${alto ? 'alto' : ''}" role="dialog" aria-modal="true"><span class="grip" aria-hidden="true"></span>${html}</section>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('on'));
  const el = wrap.querySelector('.sheet');
  wrap.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) fecharSheet(); });
  sheetAtual = { wrap, onClose };
  history.pushState({ sheet: true }, '');
  onMount && onMount(el);
  cascataSheet(el);
  return el;
}
export function fecharSheet(semHistorico) {
  if (!sheetAtual) return;
  const { wrap, onClose } = sheetAtual; sheetAtual = null;
  wrap.classList.remove('on');
  setTimeout(() => wrap.remove(), 220);
  onClose && onClose();
  if (!semHistorico && history.state && history.state.sheet) history.back();
}
window.addEventListener('popstate', () => { if (sheetAtual) fecharSheet(true); });
export const sheetAberto = () => !!sheetAtual;

// ---------- Aviso rápido
let toastT;
export function toast(msg, tipo = '') {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.className = 'toast on ' + tipo; t.textContent = msg;
  clearTimeout(toastT); toastT = setTimeout(() => t.className = 'toast', 2800);
}

// ---------- Confirmação
export function confirmar({ titulo, texto = '', ok = 'Confirmar', perigo = false }) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'dlg-wrap on';
    d.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}<div class="dlg-acoes"><button class="btn contorno" data-r="0">Cancelar</button><button class="btn ${perigo ? 'perigo' : 'verde'}" data-r="1">${esc(ok)}</button></div></div>`;
    document.body.appendChild(d);
    d.querySelector('[data-r="1"]').focus();
    d.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b && e.target !== d) return; d.remove(); res(b ? b.dataset.r === '1' : false); });
  });
}

// ---------- Teclado de preço (digita centavos: 2-6-9-0 = 26,90)
export function teclado(el, inicial, onChange) {
  let d = inicial != null ? String(Math.round(inicial * 100)) : '';
  const valor = () => (parseInt(d || '0', 10) || 0) / 100;
  el.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map(k => `<button type="button" class="tecla" data-k="${k}" aria-label="${k === '⌫' ? 'Apagar' : k}">${k === '⌫' ? ICON.apagar : k}</button>`).join('');
  let primeiro = true;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === '⌫') d = d.slice(0, -1);
    else { if (primeiro) d = ''; d = (d + k).replace(/^0+/, '').slice(0, 7); }
    primeiro = false;
    onChange(valor());
  });
  return { valor, set(v) { d = String(Math.round(v * 100)); primeiro = true; onChange(valor()); } };
}

// Compra em andamento, sempre à mão acima do menu
function miniCompra() {
  const c = compraAberta(); if (!c) return '';
  const pegos = c.itens.filter(i => i.pego), prox = c.itens.find(i => !i.pego), it = prox || pegos.at(-1);
  const p = it && ((it.produtoId && prod(it.produtoId)) || { nome: it.nome, categoriaId: it.categoriaId });
  const total = pegos.reduce((s, i) => s + (i.preco || 0) * (Number(i.qtd) || 1), 0);
  return `<a class="mini-c" href="#/compra" style="--c:${corDe(p)};--p:${c.itens.length ? pegos.length / c.itens.length * 100 : 0}%">${p ? capa(p, 'th') : ''}
    <span class="row-txt"><b>${prox ? 'Pegar ' + esc(p.nome.toLowerCase()) : c.itens.length ? 'Tudo no carrinho' : 'Carrinho vazio'}</b><small>${pegos.length} de ${c.itens.length}, ${brl(total)}</small></span>${loja(merc(c.mercadoId)?.cor, 38)}<i></i></a>`;
}
export function navBar(ativo) {
  const it = [['inicio', 'Início'], ['lista', 'Lista'], ['catalogo', 'Catálogo'], ['precos', 'Preços'], ['compras', 'Compras']];
  return `${miniCompra()}<nav class="nav" aria-label="Seções">${it.map(([k, t]) => `<a href="#/${k}" class="${k === ativo ? 'on' : ''}" ${k === ativo ? 'aria-current="page"' : ''}><span>${ICON[k]}</span>${t}</a>`).join('')}</nav>`;
}

export const topoSimples = (titulo, voltar = '#/lista', extra = '') => `<header class="topo"><a class="ib" href="${voltar}" data-voltar aria-label="Voltar">${ICON.voltar}</a><h1>${esc(titulo)}</h1>${extra}</header>`;

export const vazio = (titulo, texto = '', acao = '', desenho = true) => `<div class="vazio">${desenho ? carrinho([], 'cart-vazio') : ''}<h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${acao}</div>`;

export const precoTxt = (r, p) => r ? brl(r.preco) + (p && p.granel ? '/kg' : '') : '—';
