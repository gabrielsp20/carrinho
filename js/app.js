// Início do app: abertura, login, rotas e redesenho automático quando os dados mudam.
import { S, onChange, temNuvem, info, abrirLocal, iniciarNuvem, observarLogin, entrarGoogle, conectarUsuario, dadosLocais, limparLocal, putMany, garantirCategorias, COLS, pedirArmazenamentoPersistente, put, aoFalhar } from './db.js';
import { $, esc, comprimirImagem } from './util.js';
import { sheetAberto, abrirSheet, fecharSheet, toast, thumb } from './ui.js';
import { corDe } from './capa.js';
import { buscarProdutos, maisComprados, prod } from './logic.js';
import { viewLista, viewAdicionar } from './views-lista.js';
import { viewCatalogo, viewProduto, viewProdutoForm } from './views-produto.js';
import { viewNovaCompra, viewCompra, viewFinalizar, viewCompraDetalhe } from './views-compra.js';
import { viewPrecos, viewCompras, viewMais } from './views-outros.js';
import { carrinho } from './arte.js';
import { ilustracaoDe } from './ilustracoes.js';
import { direcao, telaAnterior, animarTela, animarMudanca } from './anim.js';
import { deslizarMenu } from './motion.js';
import { go, trocar, voltarPara } from './nav.js';
import { retomarRascunho } from './rascunho.js';

const app = $('#app');
const AO_VIVO = new Set(['lista', 'catalogo', 'precos', 'compras', 'mais', 'compra', 'produto', 'nova-compra']);
let rotaAtual = '', faltaRedesenhar = false;

function rota() {
  const h = location.hash.replace(/^#\/?/, '') || 'lista';
  const [caminho, query = ''] = h.split('?');
  const partes = caminho.split('/');
  return { nome: partes[0], arg: partes[1] ? decodeURIComponent(partes[1]) : null, qs: new URLSearchParams(query) };
}

// A barra de status do celular acompanha a cor da seção
function corDaBarra(nome) {
  $('meta[name=theme-color]').content = (nome === 'produto' && getComputedStyle(app).getPropertyValue('--tom').trim()) || '#0B4D2E';
}

// Onde cada tela estava rolada quando você saiu dela: ao voltar, ela abre no mesmo ponto
const posicao = new Map();
try { history.scrollRestoration = 'manual'; } catch { }

function desenhar(manterRolagem = false, dir = null) {
  const r = rota();
  const mesma = manterRolagem && location.hash === rotaAtual;
  const d = mesma ? null : direcao(location.hash, r.nome);
  const sc = manterRolagem ? window.scrollY : d === 'tras' ? posicao.get(location.hash) : 0;
  app.className = 'app tela-' + (r.nome === 'compra' && r.arg ? 'detalhe' : r.nome === 'mercados' ? 'mais' : r.nome);
  app.style.removeProperty('--tom');
  try { montar(r); }
  catch (e) {
    // Um dado estranho não pode deixar a tela em branco
    console.error('tela', r.nome, e);
    app.innerHTML = '<div class="vazio"><h2>Esta tela não abriu</h2><p>Seus dados continuam salvos.</p><a class="btn claro-c" href="#/lista">Ir para a lista</a></div>';
  }
  corDaBarra(r.nome === 'compra' && r.arg ? '' : r.nome);
  window.scrollTo(0, sc || 0);
  if (mesma) animarMudanca(app); else animarTela(app, dir || d);
  deslizarMenu(app);
  rotaAtual = location.hash; faltaRedesenhar = false;
}

function montar(r) {
  switch (r.nome) {
    case 'lista': viewLista(app); break;
    case 'adicionar': viewAdicionar(app, r.arg || 'lista'); break;
    case 'nova-compra': viewNovaCompra(app); break;
    case 'compra': r.arg ? viewCompraDetalhe(app, r.arg) : viewCompra(app, r.qs); break;
    case 'finalizar': viewFinalizar(app); break;
    case 'catalogo': viewCatalogo(app); break;
    case 'produto': viewProduto(app, r.arg); break;
    case 'produto-form': viewProdutoForm(app, r.arg || 'novo', r.qs); break;
    case 'precos': viewPrecos(app); break;
    case 'compras': viewCompras(app); break;
    case 'mais': case 'mercados': viewMais(app); break;
    case 'compartilhado': receberCompartilhado(); break;
    default: trocar('#/lista');
  }
}

// Ao abrir um produto, a capa tocada cresce até virar a capa grande da tela
let capaTocada = null;
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/produto/"]'); capaTocada = a && app.contains(a) ? a.querySelector('img') : null; }, true);
window.addEventListener('hashchange', () => {
  if (sheetAberto()) fecharSheet();
  if (rotaAtual) posicao.set(rotaAtual, window.scrollY);
  const c = capaTocada; capaTocada = null;
  const r = rota(), transita = document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saiu = /^#\/produto\/([^?]+)/.exec(rotaAtual || '');
  // Voltando de um produto: a imagem grande encolhe até o bloco dele, que está no mesmo lugar de antes
  if (transita && saiu && r.nome !== 'produto' && r.nome !== 'produto-form' && telaAnterior() === location.hash) {
    let img = null;
    const t = document.startViewTransition(() => {
      desenhar(false, 'capa');
      img = app.querySelector(`a[href="#/produto/${CSS.escape(saiu[1])}"] img`);
      const q = img?.getBoundingClientRect();
      if (q && q.bottom > 0 && q.top < innerHeight) img.style.viewTransitionName = 'capa'; else img = null;
    });
    t.finished.catch(() => { }).then(() => { if (img) img.style.viewTransitionName = ''; });
    return;
  }
  if (c && c.isConnected && r.nome === 'produto' && transita) {
    app.querySelectorAll('.gimg').forEach(x => { x.style.viewTransitionName = 'none'; });
    c.style.viewTransitionName = 'capa';
    document.startViewTransition(() => desenhar(false, 'capa'));
  } else desenhar();
});

// Seta de voltar: leva à tela de onde você veio, não a um lugar fixo
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-voltar]'), antes = telaAnterior(); if (!a || !antes) return;
  e.preventDefault(); voltarPara(antes);
});

// Redesenha a tela atual quando os dados mudam (sem atrapalhar quem está digitando)
// Se não der agora (folha aberta ou digitando), redesenha assim que ela fechar ou você sair do campo
function redesenhar() {
  const r = rota();
  if (!AO_VIVO.has(r.nome) || location.hash !== rotaAtual) return;
  const a = document.activeElement;
  if (sheetAberto() || (a && app.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) { faltaRedesenhar = true; return; }
  desenhar(true);
}
onChange(redesenhar);
const retomar = () => setTimeout(() => { if (faltaRedesenhar) redesenhar(); }, 30);
window.addEventListener('folha-fechou', retomar);
app.addEventListener('focusout', retomar);

let ultimoAviso = 0;
aoFalhar(() => { if (Date.now() - ultimoAviso < 15000) return; ultimoAviso = Date.now(); toast('Não consegui salvar na nuvem. Verifique a internet.'); });


// ---------- Foto recebida pelo "Compartilhar" do Android
async function receberCompartilhado() {
  app.innerHTML = '<div class="carregando">Recebendo foto…</div>';
  let foto = null;
  try {
    const cache = await caches.open('carrinho-share');
    const res = await cache.match('shared-image');
    if (res) { foto = await comprimirImagem(await res.blob()); await cache.delete('shared-image'); }
  } catch { }
  if (!foto) { toast('Não recebi nenhuma imagem'); trocar('#/catalogo'); return; }
  let rasc = null;
  try { rasc = JSON.parse(localStorage.getItem('rascunhoWeb') || 'null'); } catch { }
  localStorage.removeItem('rascunhoWeb');
  if (rasc && Date.now() - rasc.quando < 30 * 60000) {
    if (rasc.id && rasc.id !== 'novo' && prod(rasc.id)) {
      sessionStorage.setItem('rascunhoProduto', JSON.stringify({ ...rasc.campos, fotoShare: foto }));
      toast('Foto recebida. Toque em Salvar para guardar.'); trocar(`#/produto-form/${rasc.id}?r=1`); return;
    }
    sessionStorage.setItem('rascunhoProduto', JSON.stringify({ ...rasc.campos, fotoShare: foto }));
    trocar(`#/produto-form/novo?r=1&ctx=${rasc.ctx || ''}${rasc.campos?.item ? '&item=' + encodeURIComponent(rasc.campos.item) : ''}`); return;
  }
  trocar('#/catalogo');
  setTimeout(() => escolherProdutoParaFoto(foto), 300);
}

function escolherProdutoParaFoto(foto) {
  abrirSheet(`<div class="sh-cab"><span class="th"><img src="${esc(foto)}" alt=""></span><div><h2>Usar esta foto em…</h2></div></div>
    <label class="busca">${'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'}<input id="q" placeholder="Buscar produto" aria-label="Buscar produto"></label>
    <div id="res"></div><button class="btn verde big" id="novo">Novo produto com esta foto</button>`, {
    alto: true,
    onMount(sh) {
      const res = sh.querySelector('#res'), q = sh.querySelector('#q');
      const d = () => { const l = q.value.trim() ? buscarProdutos(q.value) : maisComprados(8); res.innerHTML = l.map(p => `<button class="row" data-p="${esc(p.id)}">${thumb(p)}<span class="row-txt"><b>${esc(p.nome)}</b></span></button>`).join(''); };
      q.oninput = d; d();
      res.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; put('produtos', { ...prod(b.dataset.p), foto }); toast('Foto salva'); go('#/produto/' + b.dataset.p); };
      sh.querySelector('#novo').onclick = () => { sessionStorage.setItem('rascunhoProduto', JSON.stringify({ fotoShare: foto })); go('#/produto-form/novo?r=1'); };
    }
  });
}

// ---------- Tela de login
function telaLogin(temLocal) {
  app.className = 'app tela-login'; corDaBarra('login');
  app.innerHTML = `<div class="login">
    <div class="login-marca">${carrinho(DE_CAPA.map(n => ilustracaoDe(n)))}<h1>Carrinho</h1></div>
    <div class="login-acao"><button class="btn claro-c big" id="entrar"><svg viewBox="-3 -3 30 30" width="28" height="28" aria-hidden="true"><circle cx="12" cy="12" r="15" fill="#fff"/><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.4 1.1-3.9 1.1-3 0-5.5-2-6.4-4.8H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.1a6.9 6.9 0 0 1 0-4.3v-3H1.8a11.5 11.5 0 0 0 0 10.3z"/><path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 6.9 9 4.6 12 4.6z"/></svg> Entrar com Google</button>
    <p>${temLocal ? 'Os dados que já estão neste aparelho vão para a sua conta.' : 'Seus dados ficam salvos na sua conta e aparecem em qualquer celular.'}</p></div>
  </div>`;
  $('#entrar').onclick = async () => {
    try { await entrarGoogle(); } catch (e) { toast('Não foi possível entrar: ' + (e.code || e.message)); }
  };
}

// Sem internet e sem a parte da conta guardada no aparelho (só acontece logo depois de instalar)
function telaSemConexao() {
  app.className = 'app';
  app.innerHTML = `<div class="vazio">${carrinho([])}<h2>Sem internet agora</h2><p>Seus dados estão seguros na conta. O app abre sozinho quando a conexão voltar.</p><button class="btn claro-c" id="denovo">Tentar de novo</button></div>`;
  $('#denovo').onclick = () => location.reload();
  window.addEventListener('online', () => location.reload(), { once: true });
}

export const DE_CAPA = ['Café', 'Tomate', 'Arroz', 'Banana', 'Leite', 'Alface', 'Pão', 'Laranja', 'Refrigerante', 'Macarrão', 'Detergente'];

// ---------- Início
function tirarAbertura() {
  const s = $('#abertura'); if (!s) return;
  s.classList.add('sai'); setTimeout(() => s.remove(), 420);
}

// Versão nova: procura ao abrir e ao voltar para o app, e recarrega sozinho quando não atrapalha
function manterAtualizado() {
  if (!('serviceWorker' in navigator) || !/^(https:|http:\/\/localhost)/.test(location.origin)) return;
  const sw = navigator.serviceWorker, tinha = !!sw.controller;
  let pendente = false, visto = Date.now();
  const ocupado = () => sheetAberto() || document.querySelector('.leitor, .dlg-wrap, .voa') || rota().nome === 'produto-form' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  const recarregar = () => { if (pendente && !ocupado()) { pendente = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (tinha) { pendente = true; recarregar(); } });
  window.addEventListener('hashchange', () => setTimeout(recarregar, 50));
  sw.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      recarregar();
      if (Date.now() - visto > 60000) { visto = Date.now(); reg.update().catch(() => { }); }
    });
  }).catch(() => { });
}

async function iniciar() {
  const t0 = Date.now();
  if (!location.hash || location.hash === '#/inicio') history.replaceState(null, '', '#/lista');
  // O Android fechou o app no meio de um cadastro: reabre no mesmo ponto, com o que já estava preenchido
  const parado = location.hash === '#/compartilhado' ? null : retomarRascunho();
  if (parado) { history.replaceState(null, '', '#/catalogo'); history.pushState(null, '', parado); }
  const minimo = matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1750;
  const esperarAbertura = () => new Promise(r => setTimeout(r, Math.max(0, minimo - (Date.now() - t0))));
  pedirArmazenamentoPersistente();

  manterAtualizado();

  if (!temNuvem()) {
    await abrirLocal();
    garantirCategorias();
    await esperarAbertura(); tirarAbertura();
    desenhar();
    return;
  }

  let local = null;
  try { await iniciarNuvem(); }
  catch (e) {
    console.error(e);
    // Quem já tem conta não pode cair num app vazio: o que fosse anotado ali não iria para a nuvem
    if (localStorage.getItem('temConta')) { await esperarAbertura(); tirarAbertura(); telaSemConexao(); return; }
    await abrirLocal(); garantirCategorias(); await esperarAbertura(); tirarAbertura(); desenhar();
    toast('Sem conexão com a conta agora. Usando os dados deste aparelho.');
    return;
  }
  let primeira = true;
  observarLogin(async user => {
    if (!user) { local = await dadosLocais(); await esperarAbertura(); tirarAbertura(); telaLogin(COLS.some(c => local[c].length)); return; }
    try { localStorage.setItem('temConta', '1'); } catch { }
    const { doServidor } = await conectarUsuario(user);
    if (doServidor) {
      local = local || await dadosLocais();
      const nuvemVazia = COLS.every(c => !S[c].length);
      const temLocal = COLS.some(c => local[c].length);
      if (nuvemVazia && temLocal) {
        for (const c of COLS) if (local[c].length) await putMany(c, local[c]);
        await limparLocal();
        toast('Dados deste aparelho enviados para a sua conta');
      } else if (temLocal && !localStorage.getItem('localIgnorado')) {
        localStorage.setItem('localIgnorado', '1');
      }
      garantirCategorias();
    }
    if (primeira) { primeira = false; await esperarAbertura(); tirarAbertura(); }
    desenhar();
  });
}

iniciar();
