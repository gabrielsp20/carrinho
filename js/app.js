// Início do app: abertura, login, rotas e redesenho automático quando os dados mudam.
import { S, onChange, temNuvem, info, abrirLocal, iniciarNuvem, observarLogin, entrarGoogle, conectarUsuario, dadosLocais, limparLocal, putMany, garantirCategorias, COLS, pedirArmazenamentoPersistente, put } from './db.js';
import { $, esc, comprimirImagem } from './util.js';
import { sheetAberto, abrirSheet, fecharSheet, toast, thumb } from './ui.js';
import { buscarProdutos, maisComprados, prod } from './logic.js';
import { viewLista, viewAdicionar } from './views-lista.js';
import { viewCatalogo, viewProduto, viewProdutoForm } from './views-produto.js';
import { viewNovaCompra, viewCompra, viewFinalizar, viewCompraDetalhe } from './views-compra.js';
import { viewPrecos, viewCompras, viewMais } from './views-outros.js';
import { direcao, animarTela, animarMudanca } from './anim.js';

const app = $('#app');
const AO_VIVO = new Set(['lista', 'catalogo', 'precos', 'compras', 'mais', 'compra', 'produto', 'nova-compra']);
let rotaAtual = '';

function rota() {
  const h = location.hash.replace(/^#\/?/, '') || 'lista';
  const [caminho, query = ''] = h.split('?');
  const partes = caminho.split('/');
  return { nome: partes[0], arg: partes[1] ? decodeURIComponent(partes[1]) : null, qs: new URLSearchParams(query) };
}

function desenhar(manterRolagem = false) {
  const r = rota();
  const sc = manterRolagem ? window.scrollY : null;
  app.className = 'app tela-' + r.nome;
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
    default: location.hash = '#/lista'; return;
  }
  window.scrollTo(0, sc || 0);
  if (manterRolagem && location.hash === rotaAtual) animarMudanca(app);
  else animarTela(app, direcao(location.hash, r.nome));
  rotaAtual = location.hash;
}

window.addEventListener('hashchange', () => { if (sheetAberto()) fecharSheet(true); desenhar(); });

// Redesenha a tela atual quando os dados mudam (sem atrapalhar quem está digitando)
onChange(() => {
  const r = rota();
  if (!AO_VIVO.has(r.nome) || sheetAberto()) return;
  const a = document.activeElement;
  if (a && app.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  if (r.nome === 'compra' && r.arg) return;
  desenhar(true);
});


// ---------- Foto recebida pelo "Compartilhar" do Android
async function receberCompartilhado() {
  app.innerHTML = '<div class="carregando">Recebendo foto…</div>';
  let foto = null;
  try {
    const cache = await caches.open('carrinho-share');
    const res = await cache.match('shared-image');
    if (res) { foto = await comprimirImagem(await res.blob()); await cache.delete('shared-image'); }
  } catch { }
  if (!foto) { toast('Não recebi nenhuma imagem'); location.hash = '#/catalogo'; return; }
  let rasc = null;
  try { rasc = JSON.parse(localStorage.getItem('rascunhoWeb') || 'null'); } catch { }
  localStorage.removeItem('rascunhoWeb');
  if (rasc && Date.now() - rasc.quando < 30 * 60000) {
    if (rasc.id && rasc.id !== 'novo' && prod(rasc.id)) { put('produtos', { ...prod(rasc.id), foto }); toast('Foto salva no produto'); location.hash = '#/produto/' + rasc.id; return; }
    sessionStorage.setItem('rascunhoProduto', JSON.stringify({ ...rasc.campos, fotoShare: foto }));
    location.hash = `#/produto-form/novo?r=1&ctx=${rasc.ctx || ''}`; return;
  }
  location.hash = '#/catalogo';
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
      res.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; put('produtos', { ...prod(b.dataset.p), foto }); fecharSheet(); toast('Foto salva'); location.hash = '#/produto/' + b.dataset.p; };
      sh.querySelector('#novo').onclick = () => { sessionStorage.setItem('rascunhoProduto', JSON.stringify({ fotoShare: foto })); fecharSheet(); location.hash = '#/produto-form/novo?r=1'; };
    }
  });
}

// ---------- Tela de login
function telaLogin(temLocal) {
  app.className = 'app tela-login';
  app.innerHTML = `<div class="login">
    <div class="login-marca"><svg viewBox="0 0 240 200" width="200" height="166" aria-hidden="true">${CARRINHO_SVG}</svg><h1>Carrinho</h1><p>lista e preços</p></div>
    <div class="login-acao"><button class="btn creme big" id="entrar"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.4 1.1-3.9 1.1-3 0-5.5-2-6.4-4.8H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.1a6.9 6.9 0 0 1 0-4.3v-3H1.8a11.5 11.5 0 0 0 0 10.3z"/><path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 6.9 9 4.6 12 4.6z"/></svg> Entrar com Google</button>
    <p>${temLocal ? 'Os dados que já estão neste aparelho vão para a sua conta.' : 'Seus dados ficam salvos na sua conta e aparecem em qualquer celular.'}</p></div>
  </div>`;
  $('#entrar').onclick = async () => {
    try { await entrarGoogle(); } catch (e) { toast('Não foi possível entrar: ' + (e.code || e.message)); }
  };
}

const CARRINHO_SVG = `<g stroke-linecap="round" stroke-linejoin="round"><g class="i1"><path d="M104 70 C100 46 90 34 78 28 M104 70 C106 46 114 32 126 24 M104 70 C104 50 104 36 104 20" stroke="#7FB069" stroke-width="7" fill="none"/></g><g class="i2"><circle cx="74" cy="60" r="20" fill="#E69033"/></g><g class="i3"><circle cx="132" cy="58" r="18" fill="#AE1A22"/></g><g class="i4"><rect x="152" y="26" width="32" height="44" rx="4" fill="#FFFBD6"/><rect x="157" y="40" width="22" height="10" rx="2" fill="#D5511F"/></g><polygon points="34,72 204,72 188,142 54,142" fill="#0B4D2E" stroke="#FFFBD6" stroke-width="6"/><path d="M78 72 L83 142 M120 72 L121 142 M162 72 L157 142 M44 106 L196 106" stroke="#FFFBD6" stroke-width="4"/><path d="M28 72 L210 72" stroke="#D5511F" stroke-width="10"/><path d="M204 72 L216 40 L236 40" stroke="#FFFBD6" stroke-width="6" fill="none"/><path d="M54 142 L62 162 L192 162" stroke="#FFFBD6" stroke-width="6" fill="none"/><circle cx="82" cy="178" r="12" fill="#FFFBD6"/><circle cx="174" cy="178" r="12" fill="#FFFBD6"/></g>`;

// ---------- Início
function tirarAbertura() {
  const s = $('#abertura'); if (!s) return;
  s.classList.add('sai'); setTimeout(() => s.remove(), 450);
}

async function iniciar() {
  const t0 = Date.now();
  const minimo = matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1500;
  const esperarAbertura = () => new Promise(r => setTimeout(r, Math.max(0, minimo - (Date.now() - t0))));
  pedirArmazenamentoPersistente();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => { });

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
    await abrirLocal(); garantirCategorias(); await esperarAbertura(); tirarAbertura(); desenhar();
    toast('Sem conexão com a conta agora. Usando os dados deste aparelho.');
    return;
  }
  let primeira = true;
  observarLogin(async user => {
    if (!user) { local = await dadosLocais(); await esperarAbertura(); tirarAbertura(); telaLogin(COLS.some(c => local[c].length)); return; }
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
