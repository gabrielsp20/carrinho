// Peças de interface reutilizáveis: ícones, miniaturas, folhas (sheets), avisos e teclado de preço.
import { esc, iniciais, corOk, brl } from './util.js';
import { cat } from './logic.js';
import { ilustracaoDe } from './ilustracoes.js';
import { cascataSheet } from './anim.js';

const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICON = {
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

const TINTA = c => `color-mix(in srgb, ${corOk(c)} 20%, var(--card))`;

export function thumb(p, cls = 'th') {
  const c = (p && cat(p.categoriaId)) || null;
  const cor = c?.cor || '#D3C287';
  if (p && p.foto) return `<span class="${cls}" style="background:${TINTA(cor)}"><img src="${esc(p.foto)}" alt="" loading="lazy"></span>`;
  return `<span class="${cls} ilu" style="background:${TINTA(cor)}"><img src="${ilustracaoDe(p ? (p.grupo || p.nome) + ' ' + p.nome : '', c?.nome)}" alt=""></span>`;
}
export function thumbItem(item, p) {
  if (p) return thumb(p);
  const c = cat(item.categoriaId);
  return `<span class="th ilu" style="background:${TINTA(c?.cor || '#D3C287')}"><img src="${ilustracaoDe(item.nome, c?.nome)}" alt=""></span>`;
}
export const ponto = (cor, cls = 'dot') => `<span class="${cls}" style="background:${corOk(cor)}"></span>`;

export function chipPct(v, cls = '') {
  if (v == null || isNaN(v)) return '';
  const k = Math.abs(v) < 0.05 ? 'igual' : v > 0 ? 'subiu' : 'caiu';
  const t = Math.abs(v) < 0.05 ? '= 0%' : (v > 0 ? '↑ +' : '↓ −') + Math.abs(v).toFixed(1).replace('.', ',') + '%';
  return `<span class="pct ${k} ${cls}">${t}</span>`;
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

export function navBar(ativo) {
  const it = [['lista', 'Lista'], ['catalogo', 'Catálogo'], ['precos', 'Preços'], ['compras', 'Compras'], ['mais', 'Mais']];
  return `<nav class="nav" aria-label="Seções">${it.map(([k, t]) => `<a href="#/${k}" class="${k === ativo ? 'on' : ''}" ${k === ativo ? 'aria-current="page"' : ''}><span>${ICON[k]}</span>${t}</a>`).join('')}</nav>`;
}

export const topoSimples = (titulo, voltar = '#/lista', extra = '') => `<header class="topo"><a class="ib" href="${voltar}" data-voltar aria-label="Voltar">${ICON.voltar}</a><h1>${esc(titulo)}</h1>${extra}</header>`;

export const vazio = (titulo, texto = '', acao = '') => `<div class="vazio"><svg viewBox="0 0 240 200" width="150" height="125" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round"><polygon points="34,72 204,72 188,142 54,142" fill="none" stroke="currentColor" stroke-width="6"/><path d="M78 72 L83 142 M120 72 L121 142 M162 72 L157 142 M44 106 L196 106" stroke="currentColor" stroke-width="4"/><path d="M28 72 L210 72" stroke="var(--laranja)" stroke-width="10"/><path d="M204 72 L216 40 L236 40" stroke="currentColor" stroke-width="6" fill="none"/><path d="M54 142 L62 162 L192 162" stroke="currentColor" stroke-width="6" fill="none"/><circle cx="82" cy="178" r="11" fill="currentColor"/><circle cx="174" cy="178" r="11" fill="currentColor"/></g></svg><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${acao}</div>`;

export const precoTxt = (r, p) => r ? brl(r.preco) + (p && p.granel ? '/kg' : '') : '—';
