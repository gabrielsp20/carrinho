// Telas: Lista (o que falta em casa) e Adicionar (busca, sugestões, genéricos).
import { pulsar } from './anim.js';
import { carrinho, imagensDe } from './arte.js';
import { S, put, del } from './db.js';
import { esc, brl, num, numCampo, norm, parseNum, rotuloTam } from './util.js';
import { prod, cat, catsOrdenadas, compraAberta, comprasFechadas, melhorDoItem, categoriaDoItem, buscarProdutos, maisComprados, produtosDoGrupo, grupoDe, merc, mercadosOrdenados, estimativaMercado, precosDe, totalItens } from './logic.js';
import { ICON, thumbItem, navBar, cabecalho, barraClara, abrirSheet, fecharSheet, toast, topoSimples, ponto } from './ui.js';
import { bloco, blocoMais } from './capa.js';
import { apagarComDesfazer } from './desfazer.js';
import { montarCaixa } from './caixa.js';
import { lerCodigo } from './scan.js';
import { tratarCodigo } from './views-produto.js';

import { go, trocar, voltarPara, pedirPreco } from './nav.js';

function nomeItem(it) { const p = it.produtoId && prod(it.produtoId); return p ? p.nome : it.nome; }

// Mesma ordem dos corredores em todas as telas
export function ordemCorredor(itens) {
  const o = catsOrdenadas().map(c => c.id), pos = i => { const k = o.indexOf(categoriaDoItem(i)); return k < 0 ? 999 : k; };
  return itens.slice().sort((a, b) => pos(a) - pos(b) || (a.ts || 0) - (b.ts || 0));
}
export const qtdTxt = (q, p) => p && p.granel ? num(q, 3) + ' kg' : num(q, 3);

// Quanto a lista deve custar: no mercado que cobre mais itens e, no empate, no mais barato
function estimativa(itens) {
  const e = mercadosOrdenados().map(m => ({ m, ...estimativaMercado(m.id, itens) })).filter(x => x.cobertos);
  return e.sort((a, b) => b.cobertos - a.cobertos || a.total - b.total)[0] || null;
}

export function viewLista(el) {
  const aberta = compraAberta(), itens = ordemCorredor(S.lista);
  const blocoItem = it => {
    const p = it.produtoId && prod(it.produtoId), b = melhorDoItem(it);
    return bloco(p || { nome: it.nome, categoriaId: it.categoriaId }, { selo: qtdTxt(it.qtd, p), sub: b ? brl(b.rec.preco) + (b.produto?.granel ? '/kg' : '') : p ? 'sem preço' : 'qualquer marca', attrs: `data-item="${esc(it.id)}"` });
  };
  let barra;
  if (aberta) {
    const pg = aberta.itens.filter(i => i.pego), tot = totalItens(pg);
    barra = barraClara(`No ${esc(merc(aberta.mercadoId)?.nome || 'mercado')}, ${pg.length} de ${aberta.itens.length}`, brl(tot), `<a class="btn pri" href="#/compra">Continuar</a>`);
  } else {
    const e = itens.length ? estimativa(itens) : null;
    barra = barraClara(e ? e.cobertos < e.n ? `${esc(e.m.nome)}, ${e.cobertos} de ${e.n}` : 'No ' + esc(e.m.nome) : itens.length ? 'Sua lista' : comprasFechadas().length ? 'Sem lista hoje?' : 'Já no mercado?',
      e ? brl(e.total) : itens.length ? itens.length + (itens.length === 1 ? ' item' : ' itens') : 'Vá pegando', `<a class="btn pri" href="#/nova-compra">Ir às compras</a>`);
  }
  el.innerHTML = `
  ${cabecalho('Minha lista', `<button class="redondo" id="scan" aria-label="Pôr na lista pelo código de barras">${ICON.codigo}</button>`)}
  <main class="miolo">
    ${itens.length ? `<div class="grade">${itens.map(blocoItem).join('')}${blocoMais('Adicionar', 'id="mais"', '#/adicionar/lista', ICON.mais1)}</div>`
      : `<div class="vazio">${carrinho([])}<h2>O que está faltando em casa?</h2><a class="btn claro-c" href="#/adicionar/lista">${ICON.mais1} Adicionar à lista</a></div>`}
  </main>
  ${barra}
  ${navBar('lista')}`;
  el.querySelectorAll('[data-item]').forEach(b => b.onclick = () => sheetItemLista(b.dataset.item));
  el.querySelector('#scan').onclick = async () => { const c = await lerCodigo(); if (c) tratarCodigo(c, 'lista'); };
}

export function tirarDaLista(id) {
  const it = S.lista.find(x => x.id === id); if (!it) return;
  const copia = { ...it }, sel = `[data-item="${CSS.escape(id)}"]`;
  apagarComDesfazer({ el: document.querySelector(sel), texto: nomeItem(it) + ' saiu da lista', apagar: () => del('lista', id), voltar: () => put('lista', copia), seletor: sel });
}

function sheetItemLista(id) {
  const it = S.lista.find(x => x.id === id); if (!it) return;
  const p = it.produtoId && prod(it.produtoId);
  const granel = p && p.granel;
  const alternativas = !p ? produtosDoGrupo(it.nome) : [];
  abrirSheet(`
    <div class="sh-cab">${thumbItem(it, p)}<div><h2>${esc(nomeItem(it))}</h2><small>${p ? esc(rotuloTam(p)) : 'qualquer marca'}</small></div></div>
    <div class="linha-campo"><span>Quantidade</span>
      ${granel ? `<label class="campo-peq"><input id="q" inputmode="decimal" value="${esc(numCampo(it.qtd))}" aria-label="Peso em kg"> kg</label>`
      : `<div class="stepper"><button class="ib" data-d="-1" aria-label="Diminuir">−</button><b id="qv">${num(it.qtd, 3)}</b><button class="ib" data-d="1" aria-label="Aumentar">+</button></div>`}
    </div>
    ${alternativas.length ? `<p class="mini">Você já comprou ${alternativas.length > 1 ? 'estes' : 'este'}: ${alternativas.slice(0, 3).map(a => esc(a.nome + (a.marca ? ' ' + a.marca : ''))).join(', ')}</p>` : ''}
    <div class="acoes">
      ${p ? `<a class="btn contorno" href="#/produto/${esc(p.id)}">Ver produto</a>` : ''}
      <button class="btn perigo-txt" id="rm">${ICON.lixo} Tirar da lista</button>
    </div>
    <button class="btn pri big" data-fechar>Pronto</button>`, {
    onMount(sh) {
      let q = Number(it.qtd) || 1;
      sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { q = Math.max(1, q + Number(b.dataset.d)); sh.querySelector('#qv').textContent = q; put('lista', { ...it, qtd: q }); });
      const inp = sh.querySelector('#q'); if (inp) inp.onchange = () => { const v = parseNum(inp.value); if (v > 0) put('lista', { ...it, qtd: v }); };
      sh.querySelector('#rm').onclick = () => { fecharSheet(); setTimeout(() => tirarDaLista(it.id), 180); };
    }
  });
}

// ---------- Adicionar (contexto: lista ou compra)
let ultimaBusca = '';
export function viewAdicionar(el, ctx) {
  const naCompra = ctx === 'compra';
  if (naCompra && !compraAberta()) { trocar('#/lista'); return; }
  const volta = naCompra ? '#/compra' : '#/lista';
  el.innerHTML = `
  ${topoSimples(naCompra ? 'O que você pegou?' : 'Adicionar à lista', volta, `<button class="redondo" id="scan" aria-label="Ler código de barras">${ICON.codigo}</button>`)}
  <div class="busca-linha"><label class="busca">${ICON.busca}<span class="sr">Buscar produto</span><input id="q" type="search" placeholder="Buscar ou escrever um item" autocomplete="off" enterkeyhint="done" value="${esc(ultimaBusca)}"></label></div>
  <main class="miolo"><div id="caixa"></div><div id="res"></div></main>
  <div id="pe"></div>`;
  const inp = el.querySelector('#q'), res = el.querySelector('#res'), cxEl = el.querySelector('#caixa');
  const tem = p => naCompra ? compraAberta()?.itens.some(i => i.produtoId === p.id) : S.lista.some(i => i.produtoId === p.id);
  const ultimo = p => { const u = precosDe(p.id).at(-1); return u ? brl(u.preco) + (p.granel ? '/kg' : '') : 'sem preço'; };
  const alternar = p => {
    if (naCompra) { adicionarNaCompra(p.id, null); return; }
    const ex = S.lista.find(i => i.produtoId === p.id);
    if (ex) del('lista', ex.id); else put('lista', { produtoId: p.id, qtd: 1, ts: Date.now() });
    pe();
  };
  const pe = () => { const n = S.lista.length; el.querySelector('#pe').innerHTML = naCompra ? '' : barraClara('Na lista', n + (n === 1 ? ' item' : ' itens'), `<a class="btn pri" href="${volta}" id="pronto">Pronto</a>`, true); };

  const sempre = naCompra ? [] : maisComprados(10).filter(p => precosDe(p.id).length);
  const comCaixa = sempre.length >= 4 && S.produtos.length > 7; let caixa = null;
  const blocoP = p => bloco(p, { sub: ultimo(p), selo: tem(p) ? ICON.check : '', cls: tem(p) ? 'on' : '', attrs: `data-p="${esc(p.id)}" aria-pressed="${!!tem(p)}"` });

  const desenhar = () => {
    const q = inp.value.trim(); ultimaBusca = q;
    if (comCaixa) { cxEl.hidden = !!q; if (!q && !caixa) { cxEl.innerHTML = '<h2 class="tit">Você sempre leva</h2><div class="caixa"></div>'; caixa = montarCaixa(cxEl.querySelector('.caixa'), sempre, { sub: ultimo, tem, alternar: p => { alternar(p); marcar(p.id); } }); } }
    const achados = q ? buscarProdutos(q) : maisComprados(200).filter(p => !comCaixa || !sempre.includes(p));
    const grupos = new Map();
    if (q && !naCompra) for (const p of S.produtos) if (norm(grupoDe(p)).includes(norm(q))) grupos.set(norm(grupoDe(p)), grupoDe(p));
    const genericos = [...grupos.values()].filter(g => produtosDoGrupo(g).length > 1);
    const exato = q && S.produtos.some(p => norm(p.nome) === norm(q) || norm(grupoDe(p)) === norm(q));
    res.innerHTML = `
      ${q && !exato ? `<button class="linha-c" data-novo="${esc(q)}">${ICON.mais1}<span class="row-txt"><b>${naCompra ? 'Pegar' : 'Anotar'} “${esc(q)}”</b><small>sem cadastrar o produto agora</small></span></button>` : ''}
      ${!q && achados.length ? `<h2 class="tit">${comCaixa ? 'Do catálogo' : 'Seus produtos'}</h2>` : ''}
      <div class="grade">${genericos.map(g => bloco({ nome: g, categoriaId: produtosDoGrupo(g)[0]?.categoriaId }, { sub: 'qualquer marca', attrs: `data-gen="${esc(g)}"` })).join('')}${achados.map(blocoP).join('')}
      ${blocoMais('Novo produto', '', `#/produto-form/novo?ctx=${naCompra ? 'compra' : 'lista'}&nome=${encodeURIComponent(q)}`, ICON.mais1)}</div>`;
    res.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = prod(b.dataset.p); if (!p) return; alternar(p); if (!naCompra) marcar(p.id); });
    res.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => {
      const g = b.dataset.gen;
      if (S.lista.some(i => !i.produtoId && norm(i.nome) === norm(g))) { toast(g + ' já está na lista'); return; }
      put('lista', { nome: g, categoriaId: produtosDoGrupo(g)[0]?.categoriaId || null, qtd: 1, ts: Date.now() }); toast(g + ' na lista');
      inp.value = ''; pe(); desenhar(); inp.focus();
    });
    res.querySelectorAll('[data-novo]').forEach(b => b.onclick = () => {
      const nome = b.dataset.novo.replace(/^./, c => c.toUpperCase());
      if (naCompra) { adicionarNaCompra(null, nome); return; }
      if (S.lista.some(i => !i.produtoId && norm(i.nome) === norm(nome))) { toast(nome + ' já está na lista'); return; }
      escolherCategoria(nome, catId => { put('lista', { nome, categoriaId: catId, qtd: 1, ts: Date.now() }); toast(nome + ' na lista'); inp.value = ''; pe(); desenhar(); });
    });
  };
  // Troca só o bloco tocado, sem redesenhar a grade
  const marcar = id => { const b = res.querySelector(`[data-p="${CSS.escape(id)}"]`), p = prod(id); if (b) { const t = document.createElement('template'); t.innerHTML = blocoP(p); const n = t.content.firstElementChild; n.onclick = b.onclick; b.replaceWith(n); pulsar(n); n.onclick = () => { alternar(p); marcar(id); }; } caixa?.atualizar(); };

  let indo = false;
  function adicionarNaCompra(pid, nome) {
    const c = compraAberta(); if (!c || indo) return;
    indo = true;
    const ex = pid && c.itens.find(i => i.produtoId === pid && !i.pego);
    const item = ex || { id: Math.random().toString(36).slice(2, 10), produtoId: pid, nome: pid ? null : nome, qtd: 1, preco: null, pego: false, promo: false };
    if (!ex) { c.itens.push(item); put('compras', c); }
    ultimaBusca = '';
    pedirPreco(item.id); voltarPara('#/compra');
  }
  inp.oninput = desenhar;
  el.querySelector('#scan').onclick = async () => { const cod = await lerCodigo(); if (cod) tratarCodigo(cod, naCompra ? 'compra' : 'lista', { adicionarNaCompra }); };
  pe(); desenhar();
}

export function escolherCategoria(nome, cb) {
  const cats = catsOrdenadas();
  abrirSheet(`<h2>Categoria de “${esc(nome)}”</h2><div class="chips wrap">${cats.map(c => `<button class="chip" data-c="${esc(c.id)}">${ponto(c.cor, 'qd')}${esc(c.nome)}</button>`).join('')}</div>`, {
    onMount(sh) { sh.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { fecharSheet(); cb(b.dataset.c); }); }
  });
}
