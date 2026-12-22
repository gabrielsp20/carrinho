import { preco } from './arte.js';
// Animações do app: entrada das telas, listas em cascata, números que contam,
// barras que crescem e destaque do que acabou de mudar. Tudo curto e discreto.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Ordem das telas para saber se o movimento é "para frente" ou "voltando"
const ABAS = new Set(['lista', 'catalogo', 'precos', 'compras', 'mais']);
let pilha = [];

// Tela de onde você veio (sem o pedido de abrir um preço, que só vale uma vez)
const limpo = h => h.replace(/\?preco=.*/, '');
export const telaAnterior = () => pilha.at(-2) || null;

// A tela atual foi trocada por outra, ou voltamos várias de uma vez
export const esquecerTela = () => { pilha.pop(); };
export const recuarPilha = h => { const i = pilha.lastIndexOf(h); pilha = i >= 0 ? pilha.slice(0, i + 1) : []; };

export function direcao(hash, nome) {
  hash = limpo(hash);
  const i = pilha.lastIndexOf(hash);
  let d;
  if (i >= 0 && i === pilha.length - 1) d = 'tras';
  else if (i >= 0 && i === pilha.length - 2) { pilha.pop(); d = 'tras'; }
  else if (ABAS.has(nome)) { pilha = [hash]; d = 'aba'; }
  else { pilha.push(hash); d = 'frente'; }
  if (pilha.length > 30) pilha = pilha.slice(-30);
  return d;
}

const CASCATA = '.tl, .pc, .compra-c, .cartao-c, .linha-c, .row, .opcao, .lc-row, .mc, .tit, .caixa';

// Chamada depois de desenhar uma tela nova (navegação)
let tChegou;
export function animarTela(app, d) {
  memoria.clear();
  lembrar(app);
  if (calmo()) return;
  clearTimeout(tChegou);
  app.classList.add('chegou', 'd-' + d);
  if (d !== 'tras' && d !== 'capa') {
    let i = 0;
    app.querySelectorAll(CASCATA).forEach(el => {
      if (el.closest('.nav, .sheet') || i > 20) return;
      if (el.getBoundingClientRect().top > innerHeight + 40) return;
      el.style.setProperty('--i', i++);
      el.classList.add('surge');
    });
  }
  app.querySelectorAll('.kpi').forEach(k => contar(k, 0));
  tChegou = setTimeout(() => {
    app.classList.remove('chegou', 'd-' + d);
    app.querySelectorAll('.surge').forEach(el => el.classList.remove('surge'));
  }, 1100);
}

// Chamada quando a mesma tela é redesenhada porque os dados mudaram
export function animarMudanca(app) {
  if (!calmo()) {
    // Totais contam do valor anterior até o novo
    app.querySelectorAll('.kpi').forEach((k, i) => { const a = memoria.get('kpi' + i); if (a != null) contar(k, a); });
    // Barra de progresso desliza da largura anterior
    app.querySelectorAll('.barra i').forEach((b, i) => {
      const a = memoria.get('barra' + i); if (a == null || a === b.style.width) return;
      const novo = b.style.width; b.style.transition = 'none'; b.style.width = a;
      requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transition = ''; b.style.width = novo; }));
    });
    // Itens que acabaram de entrar ou de ser pegos
    const antes = memoria.get('ids') || new Set(), pegosAntes = memoria.get('pegos') || new Set();
    app.querySelectorAll('[data-item], [data-it]').forEach(el => {
      const id = el.dataset.item || el.dataset.it;
      if (el.classList.contains('pego') && !pegosAntes.has(id)) el.classList.add('pegou');
      else if (!antes.has(id) && antes.size) el.classList.add('entrou');
    });
  }
  const ci = app.querySelectorAll('.carrinho .ci'), antesCi = memoria.get('ci') || 0;
  if (!calmo()) ci.forEach(el => { if (Number(el.style.getPropertyValue('--k')) >= antesCi) el.classList.add('cai'); });
  lembrar(app);
}

const memoria = new Map();
function lembrar(app) {
  memoria.clear();
  app.querySelectorAll('.kpi').forEach((k, i) => memoria.set('kpi' + i, lerValor(k.dataset.fim ?? k.textContent)));
  app.querySelectorAll('.barra i').forEach((b, i) => memoria.set('barra' + i, b.style.width));
  memoria.set('ci', app.querySelectorAll('.carrinho .ci').length);
  memoria.set('ids', new Set([...app.querySelectorAll('[data-item], [data-it]')].map(el => el.dataset.item || el.dataset.it)));
  memoria.set('pegos', new Set([...app.querySelectorAll('.pego[data-it]')].map(el => el.dataset.it)));
}

// ---------- Números que contam (R$ 1.234,56)
const lerValor = t => { const m = String(t).match(/-?[\d.]+,\d{2}/); return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : null; };

function contar(el, de) {
  const texto = el.innerHTML, fim = lerValor(el.textContent);
  if (fim == null || de == null || Math.abs(fim - de) < 0.005) return;
  el.dataset.fim = fim.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ini = performance.now(), dur = Math.min(700, 320 + Math.abs(fim - de) / 4);
  const passo = agora => {
    if (!el.isConnected) return;
    const t = Math.min(1, (agora - ini) / dur), e = 1 - Math.pow(1 - t, 3);
    el.innerHTML = t < 1 ? preco(de + (fim - de) * e) : texto;
    if (t < 1) requestAnimationFrame(passo); else delete el.dataset.fim;
  };
  requestAnimationFrame(passo);
}

// ---------- Conteúdo de folhas (sheets) entrando em cascata
export function cascataSheet(sh) {
  if (calmo()) return;
  [...sh.children].slice(0, 12).forEach((el, i) => { el.style.setProperty('--i', i); el.classList.add('surge-s'); });
  setTimeout(() => sh.querySelectorAll('.surge-s').forEach(el => el.classList.remove('surge-s')), 900);
}

// ---------- Pulso rápido num elemento (ex.: botão que adicionou algo)
export function pulsar(el, cls = 'pulso') {
  if (!el || calmo()) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 800);
}

// ---------- Vida: de tempos em tempos, um produto da vitrine dá um pulinho
setInterval(() => {
  if (document.hidden || calmo() || document.querySelector('.sheet-wrap, .leitor, .dlg-wrap, .voa, .picote')) return;
  const vis = [...document.querySelectorAll('.tl:not(.mais) > img, .pc > img')].filter(i => { const r = i.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 90; });
  pulsar(vis[Math.floor(Math.random() * vis.length)], 'pula');
}, 2600);
