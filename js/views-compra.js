// Telas da compra: Nova compra, Modo mercado, registro do preço do item, Fechar compra e Detalhe/edição.
import { carrinho, imagensDe, loja, raios, preco as etq } from './arte.js';
import { figura, corDe } from './capa.js';
import { S, put, del, delMany } from './db.js';
import { esc, brl, num, fmtD, fmtDL, today, addDays, parseNum, rotuloTam, uid, PALETA_MERCADOS, unidadeBase, precoUnit, daysBetween } from './util.js';
import { prod, merc, mercadosOrdenados, compraAberta, estimativaMercado, ultimoEm, unitario, produtosDoGrupo, melhorRecente, cat, custoNoMercado, abaixoDoAlvo, precosDe, DIAS_RECENTE, deSempre, MOTIVOS_TROCA, catsOrdenadas, categoriaDoItem } from './logic.js';
import { ICON, thumb, thumbItem, abrirSheet, fecharSheet, toast, confirmar, topoSimples, ponto, chipPct, teclado, vazio } from './ui.js';
import { lerCodigo } from './scan.js';
import { tratarCodigo } from './views-produto.js';

const go = h => { location.hash = h; };
const novoId = () => Math.random().toString(36).slice(2, 10);
const nomeIt = it => { const p = it.produtoId && prod(it.produtoId); return p ? p.nome : it.nome; };
const linhaQtd = (it, p) => (p && p.granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 0) + ' un') + (it.preco != null ? ' × ' + brl(it.preco) : ', sem preço') + (it.promo ? ', promoção' : '') + (it.troca ? ', troca: ' + (MOTIVOS_TROCA[it.troca.motivo] || '').toLowerCase() : '');
const valorIt = it => it.preco != null ? it.preco * (Number(it.qtd) || 1) : 0;

// A compra segue a mesma ordem de corredores da lista
const naOrdemDosCorredores = itens => { const o = catsOrdenadas().map(c => c.id), pos = i => { const k = o.indexOf(categoriaDoItem(i)); return k < 0 ? 999 : k; }; return itens.slice().sort((a, b) => pos(a) - pos(b) || (a.ts || 0) - (b.ts || 0)); };

// ---------- Nova compra
let ncEstado = null;
export function viewNovaCompra(el, qs) {
  if (compraAberta()) { go('#/compra'); return; }
  const ms = mercadosOrdenados();
  const ultima = id => S.compras.filter(c => c.mercadoId === id && c.status !== 'aberta').map(c => c.data).sort().pop();
  if (!ncEstado) ncEstado = { mid: ms.slice().sort((a, b) => (ultima(b.id) || '').localeCompare(ultima(a.id) || ''))[0]?.id, dia: 'hoje', data: today(), inicio: S.lista.length ? 'lista' : 'vazio', criando: !ms.length };
  if (qs?.get('m')) ncEstado.mid = qs.get('m');
  if (qs?.get('novo')) { ncEstado.criando = true; setTimeout(() => el.querySelector('#nm')?.focus(), 60); }
  const st = ncEstado;
  const itens = S.lista;
  el.innerHTML = `
  ${topoSimples('Nova compra', '#/inicio')}
  <div class="conteudo col">
    <section class="col-p"><h2 class="sec-t forte">Em qual mercado?</h2>
      ${ms.map(m => {
        const e = itens.length ? estimativaMercado(m.id, itens) : null;
        const u = ultima(m.id);
        const sub = e && e.cobertos ? `sua lista ≈ ${brl(e.total)}${e.cobertos < e.n ? `, com preço de ${e.cobertos} dos ${e.n} itens` : ''}` : (u ? 'última ida ' + fmtDL(u) : 'ainda sem compras');
        return `<button class="opcao ${m.id === st.mid ? 'on' : ''}" data-m="${esc(m.id)}"><span class="opcao-c">${loja(m.cor, 46)}<span class="row-txt"><b>${esc(m.nome)}</b><small>${esc(sub)}</small></span><span class="radio">${ICON.check}</span></span></button>`;
      }).join('')}
      ${st.criando ? `<div class="cartao col borda">
        <label class="fld">Nome do mercado<input id="nm" placeholder="Ex.: Atacadão do bairro"></label>
        <div class="fld"><span>Cor</span><div class="cores" id="cores">${PALETA_MERCADOS.map((c, i) => `<button type="button" class="cor ${i === ms.length % PALETA_MERCADOS.length ? 'on' : ''}" data-cor="${c}" style="background:${c}" aria-label="Cor ${i + 1}"></button>`).join('')}</div></div>
        <button class="btn verde" id="salvarM">Salvar mercado</button></div>`
      : `<button class="row tracejado" id="criar">${ICON.mais1}<span class="row-txt"><b>Cadastrar mercado</b></span></button>`}
    </section>
    <section class="col-p"><h2 class="sec-t forte">Quando?</h2>
      <div class="tres">${[['hoje', 'Hoje', fmtD(today())], ['ontem', 'Ontem', fmtD(addDays(today(), -1))], ['outra', 'Outra', st.dia === 'outra' ? fmtDL(st.data) : 'escolher']].map(([k, a, b]) => `<button class="tile ${st.dia === k ? 'on' : ''}" data-dia="${k}"><b>${a}</b><small>${b}</small></button>`).join('')}</div>
      ${st.dia === 'outra' ? `<label class="linha-campo"><span>Data da compra</span><input type="date" id="dt" class="campo-data" max="${today()}" value="${st.data}"></label>` : ''}
    </section>
    <section class="col-p"><h2 class="sec-t forte">Começar com</h2>
      <div class="dois">${[['lista', 'Minha lista', itens.length + (itens.length === 1 ? ' item' : ' itens')], ['vazio', 'Carrinho vazio', 'vou pegando']].map(([k, a, b]) => `<button class="tile ${st.inicio === k ? 'on' : ''}" data-ini="${k}" ${k === 'lista' && !itens.length ? 'disabled' : ''}><b>${a}</b><small>${b}</small></button>`).join('')}</div>
    </section>
  </div>
  <div class="rodape"><button class="btn pri big" id="entrar" ${st.mid ? '' : 'disabled'}>${st.mid ? 'Entrar no ' + esc(merc(st.mid)?.nome || '') : 'Escolha o mercado'}</button></div>`;

  const re = () => viewNovaCompra(el);
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.mid = b.dataset.m; re(); });
  el.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => { st.dia = b.dataset.dia; st.data = st.dia === 'hoje' ? today() : st.dia === 'ontem' ? addDays(today(), -1) : st.data; re(); });
  el.querySelector('#dt')?.addEventListener('change', e => { st.data = e.target.value || today(); });
  el.querySelectorAll('[data-ini]').forEach(b => b.onclick = () => { st.inicio = b.dataset.ini; re(); });
  el.querySelector('#criar')?.addEventListener('click', () => { st.criando = true; re(); setTimeout(() => el.querySelector('#nm')?.focus(), 50); });
  el.querySelector('#cores')?.addEventListener('click', e => { const b = e.target.closest('[data-cor]'); if (!b) return; el.querySelectorAll('.cor').forEach(x => x.classList.toggle('on', x === b)); });
  el.querySelector('#salvarM')?.addEventListener('click', () => {
    const nome = el.querySelector('#nm').value.trim(); if (!nome) { toast('Dê um nome ao mercado'); return; }
    const cor = el.querySelector('.cor.on')?.dataset.cor || PALETA_MERCADOS[0];
    const m = put('mercados', { nome, cor, criado: Date.now() });
    st.mid = m.id; st.criando = false; re();
  });
  el.querySelector('#entrar').onclick = () => {
    if (!st.mid) return;
    const data = st.dia === 'outra' ? (el.querySelector('#dt')?.value || st.data) : st.data;
    const itensC = st.inicio === 'lista' ? naOrdemDosCorredores(S.lista).map(i => ({ id: novoId(), listaId: i.id, produtoId: i.produtoId || null, nome: i.produtoId ? null : i.nome, categoriaId: i.categoriaId || null, qtd: i.qtd || 1, preco: null, pego: false, promo: false })) : [];
    put('compras', { mercadoId: st.mid, data, status: 'aberta', itens: itensC, ts: Date.now() });
    ncEstado = null;
    go('#/compra');
  };
}

// ---------- Modo mercado
function listaDaCompra(el, qs) {
  const c = compraAberta();
  if (!c) { go('#/lista'); return; }
  const m = merc(c.mercadoId);
  const total = c.itens.filter(i => i.pego).reduce((s, i) => s + valorIt(i), 0);
  const falta = c.itens.filter(i => !i.pego), pegos = c.itens.filter(i => i.pego);
  const pct = c.itens.length ? Math.round(pegos.length / c.itens.length * 100) : 0;

  const linhaFalta = it => {
    const p = it.produtoId && prod(it.produtoId);
    const u = p && ultimoEm(p.id, c.mercadoId);
    const q = p && p.granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 0) + ' un';
    return `<button class="row" data-it="${esc(it.id)}"><span class="circ" aria-hidden="true"></span>${thumbItem(it, p)}
      <span class="row-txt"><b>${esc(nomeIt(it))}</b><small>${q}${u ? ', era ' + brl(u.preco) + (p.granel ? '/kg' : '') : (p ? '' : ', escolher marca')}</small></span></button>`;
  };
  const linhaPego = it => {
    const p = it.produtoId && prod(it.produtoId);
    const ant = p && anteriorAqui(p.id, c);
    const v = ant && it.preco != null && !it.promo ? (precoUnit(it.preco, it.tam ?? p.tam, p.un) - unitario(ant, p)) / unitario(ant, p) * 100 : null;
    const q = p && p.granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 0) + ' un';
    return `<button class="row pego" data-it="${esc(it.id)}"><span class="circ on" aria-hidden="true">${ICON.check}</span>
      <span class="row-txt"><b>${esc(nomeIt(it))}</b><small>${it.preco != null ? q + ' × ' + brl(it.preco) + (p && p.granel ? '/kg' : '') : 'sem preço'}${it.promo ? ', promoção' : ''}</small></span>
      <span class="row-dir">${etq(it.preco != null ? valorIt(it) : null)}${chipPct(v)}</span></button>`;
  };

  el.innerHTML = `
  <header class="band">
    <div class="band-l1"><button class="pill" id="sair">Sair</button><span class="band-m">${loja(m?.cor)}${esc(m?.nome || '')}</span><button class="pill" id="umaum">Um a um</button></div>
    <div class="no-carro"><div><strong class="kpi">${etq(total)}</strong><span class="band-sub2">${pegos.length} de ${c.itens.length} no carrinho</span></div>${carrinho(imagensDe(pegos, prod, cat))}</div>
    <div class="barra"><i style="width:${pct}%"></i></div>
  </header>
  <div class="conteudo">
    <div class="dois"><a class="btn contorno" href="#/adicionar/compra">${ICON.busca} Buscar item</a><button class="btn verde" id="scan">${ICON.codigo} Ler código</button></div>
    ${!c.itens.length ? vazio('Vá pegando', 'Leia o código ou busque pelo nome.', '', false) : ''}
    ${falta.length ? `<h2 class="sec-t">Falta pegar <span class="n">${falta.length}</span></h2>${falta.map(linhaFalta).join('')}` : ''}
    ${pegos.length ? `<h2 class="sec-t">No carrinho <span class="n">${pegos.length}</span></h2>${pegos.slice().reverse().map(linhaPego).join('')}` : ''}
  </div>
  <div class="rodape"><a class="btn pri big entre" href="#/finalizar"><span>Finalizar compra</span><span>${brl(total)}</span></a></div>`;

  el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => abrirItem(b.dataset.it));
  el.querySelector('#scan').onclick = lerNaCompra;
  el.querySelector('#umaum').onclick = () => { modoCompra('um'); viewCompra(el, new URLSearchParams()); };
  el.querySelector('#sair').onclick = () => abrirSheet(`<h2>Sair da compra</h2>
    <button class="btn verde big" data-a="depois">Continuar depois</button>
    <button class="btn perigo-txt" data-a="cancelar">${ICON.lixo} Cancelar esta compra</button>`, {
    onMount(sh) {
      sh.querySelector('[data-a=depois]').onclick = () => { fecharSheet(); setTimeout(() => go('#/inicio'), 50); };
      sh.querySelector('[data-a=cancelar]').onclick = async () => {
        fecharSheet();
        if (await confirmar({ titulo: 'Cancelar a compra?', texto: 'Os preços digitados nela serão descartados. Sua lista continua igual.', ok: 'Cancelar compra', perigo: true })) { del('compras', c.id); go('#/lista'); }
      };
    }
  });
}

async function lerNaCompra() {
  const cod = await lerCodigo(); if (!cod) return;
  tratarCodigo(cod, 'compra', { adicionarNaCompra: (pid, nome) => {
    const cc = compraAberta();
    const ex = pid && cc.itens.find(i => i.produtoId === pid && !i.pego);
    if (ex) { abrirItem(ex.id); return; }
    const it = { id: novoId(), produtoId: pid, nome, qtd: 1, preco: null, pego: false, promo: false };
    cc.itens.push(it); put('compras', cc); abrirItem(it.id);
  } });
}

// ---------- Compra em tela cheia: um item por vez, ou a lista toda
let itemAtual = null, ultimoMostrado = null, voando = false;
function modoCompra(v) { try { if (v) localStorage.setItem('modoCompra', v); return localStorage.getItem('modoCompra') || 'um'; } catch { return v || 'um'; } }
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function viewCompra(el, qs) {
  const c = compraAberta();
  if (!c) { go('#/inicio'); return; }
  const lista = modoCompra() === 'lista';
  el.classList.toggle('um-a-um', !lista);
  if (lista) listaDaCompra(el, qs); else umAUm(el, c);
  const abrir = qs.get('preco');
  if (abrir) { itemAtual = abrir; history.replaceState(null, '', '#/compra'); setTimeout(() => abrirItem(abrir), 60); }
}

function umAUm(el, c) {
  const m = merc(c.mercadoId), pegos = c.itens.filter(i => i.pego), falta = c.itens.filter(i => !i.pego);
  // Mantém o item que estava na tela; se ele já foi pego, passa ao seguinte da lista
  let it = falta.find(i => i.id === itemAtual);
  if (!it && falta.length) { const de = c.itens.findIndex(i => i.id === itemAtual); it = c.itens.slice(de + 1).find(i => !i.pego) || falta[0]; }
  itemAtual = it ? it.id : null;
  const p = it && it.produtoId && prod(it.produtoId), ver = p || (it && { nome: it.nome, categoriaId: it.categoriaId });
  const ant = p && anteriorAqui(p.id, c), valor = it && (it.preco ?? ant?.preco ?? null);
  const total = pegos.reduce((s, i) => s + valorIt(i), 0), n = c.itens.length;
  const qtd = it && (p && p.granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 0));
  const tudo = n > 0 && !it;
  el.style.setProperty('--tom', it ? corDe(ver) : '#17804A');
  el.innerHTML = `<div class="tocar">
    <header class="tt"><a class="bola" href="#/inicio" aria-label="Minimizar a compra">${ICON.baixar}</a><span class="band-m">${loja(m?.cor)}<b>${esc(m?.nome || '')}</b></span><button class="bola" id="verlista" aria-label="Ver a lista toda">${ICON.lista}</button></header>
    <div class="palco" id="palco">${raios}<div class="obj ${it ? '' : 'cesto'}" id="fig">${it ? figura(ver) : carrinho(imagensDe(pegos, prod, cat))}</div></div>
    <div class="td"><div><h1>${it ? esc(nomeIt(it)) : tudo ? 'Tudo no carrinho' : 'Vá pegando'}</h1><p>${it ? 'Levar ' + qtd + (p ? (p.marca ? ', ' + esc(p.marca) : '') : ', qualquer marca') : tudo ? 'Confira o total e feche a compra' : 'Leia o código ou busque pelo nome'}</p></div>
      ${it ? `<button class="td-p" id="preco" aria-label="Digitar preço e quantidade">${valor != null ? `<b>${brl(valor)}</b><small>${ant ? 'de ' + fmtD(ant.data) : 'mudar'}</small>` : '<b>Digitar</b><small>o preço</small>'}</button>` : ''}</div>
    <div class="pr"><div class="barra"><i style="width:${n ? Math.round(pegos.length / n * 100) : 0}%"></i></div><div><span>${pegos.length} de ${n}</span><span>${falta.length ? (falta.length === 1 ? 'falta 1' : 'faltam ' + falta.length) : ''}</span></div></div>
    <div class="ct">${it ? `<button class="bola" id="ant" aria-label="Item anterior" ${falta.length > 1 ? '' : 'disabled'}><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M19 5v14l-11-7zM5 5h2.500v14H5z"/></svg></button>
      <button class="pega" id="pega" aria-label="Pôr no carrinho">${ICON.check}</button>
      <button class="bola" id="prox" aria-label="Próximo item" ${falta.length > 1 ? '' : 'disabled'}><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M5 5v14l11-7zM16.500 5H19v14h-2.500z"/></svg></button>`
      : tudo ? '<a class="btn pri big" href="#/finalizar">Fechar compra</a>' : ''}</div>
    <div class="fundo"><span id="cesto">${carrinho(imagensDe(pegos, prod, cat))}</span><div><span>no carrinho</span><strong class="kpi">${etq(total)}</strong></div></div>
    <div class="tres tocar-a"><button class="btn vidro" id="scan">${ICON.codigo}Ler código</button><a class="btn vidro" href="#/adicionar/compra">${ICON.busca}Buscar</a><a class="btn vidro" href="#/finalizar">${ICON.compras}Fechar</a></div>
  </div>`;

  const fig = el.querySelector('#fig');
  if (it && it.id !== ultimoMostrado && ultimoMostrado && !calmo()) fig.classList.add('vem');
  ultimoMostrado = itemAtual;
  el.querySelector('#scan').onclick = lerNaCompra;
  el.querySelector('#verlista').onclick = () => { modoCompra('lista'); scrollTo(0, 0); viewCompra(el, new URLSearchParams()); };
  if (!it) return;
  const passar = d => { if (falta.length < 2 || voando) return; const i = falta.indexOf(it); itemAtual = falta[(i + d + falta.length) % falta.length].id; umAUm(el, c); };
  el.querySelector('#ant').onclick = () => passar(-1);
  el.querySelector('#prox').onclick = () => passar(1);
  el.querySelector('#preco').onclick = () => abrirItem(it.id);
  let x0 = null; const palco = el.querySelector('#palco');
  palco.onpointerdown = e => { x0 = e.clientX; palco.setPointerCapture(e.pointerId); };
  palco.onpointerup = e => { const d = e.clientX - x0; if (x0 != null && Math.abs(d) > 50) passar(d < 0 ? 1 : -1); x0 = null; };
  palco.onpointercancel = () => { x0 = null; };
  el.querySelector('#pega').onclick = async () => {
    if (voando) return;
    // Sem preço conhecido, marca a escolher ou marca trocada: passa pela folha de preço
    if (!p || valor == null || (!it.troca && deSempre(p))) { abrirItem(it.id); return; }
    voando = true;
    try { await voar(el, fig); } finally { voando = false; }
    it.preco = valor; it.pego = true;
    put('compras', c);
  };
}

// O produto salta para dentro do carrinho
async function voar(el, fig) {
  navigator.vibrate?.(25);
  const img = fig.querySelector('img'), alvo = el.querySelector('#cesto');
  if (calmo() || !img || !alvo) return;
  const o = img.getBoundingClientRect(), a = alvo.getBoundingClientRect(), v = img.cloneNode();
  v.className += ' voa'; v.style.cssText = `left:${o.left}px;top:${o.top}px;width:${o.width}px`;
  document.body.append(v); fig.innerHTML = '';
  const dx = a.left + a.width * .42 - (o.left + o.width / 2), dy = a.top + a.height * .3 - (o.top + o.height / 2);
  await v.animate([{ transform: 'none' }, { transform: `translate(${dx * .25}px,${-o.height * .22}px) scale(.92) rotate(-10deg)`, offset: .32, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${dx}px,${dy}px) scale(.16) rotate(-60deg)` }], { duration: 560, easing: 'ease-out' }).finished.catch(() => { });
  v.remove();
}

// Registro mais recente daquele produto naquele mercado antes desta compra
function anteriorAqui(pid, c) {
  const a = precosDe(pid).filter(r => r.mercadoId === c.mercadoId && !r.promo && r.compraId !== c.id && r.data <= c.data);
  return a[a.length - 1] || null;
}

function abrirItem(itemId) {
  const c = compraAberta(); if (!c) return;
  const it = c.itens.find(i => i.id === itemId); if (!it) return;
  if (!it.produtoId) return escolherProduto(c, it);
  sheetPreco(c, it);
}

function escolherProduto(c, it) {
  const ops = produtosDoGrupo(it.nome);
  abrirSheet(`<h2>Qual ${esc(it.nome.toLowerCase())} você pegou?</h2>
    ${ops.map(p => { const u = ultimoEm(p.id, c.mercadoId); return `<button class="row" data-p="${esc(p.id)}">${thumb(p)}<span class="row-txt"><b>${esc(p.nome)}${p.marca ? ' <span class="marca">' + esc(p.marca) + '</span>' : ''}</b><small>${esc([rotuloTam(p), u && 'era ' + brl(u.preco) + ' aqui'].filter(Boolean).join(', '))}</small></span></button>`; }).join('')}
    <a class="row tracejado" href="#/produto-form/novo?ctx=compra&item=${esc(it.id)}&nome=${encodeURIComponent(it.nome)}">${ICON.mais1}<span class="row-txt"><b>Cadastrar outro</b><small>marca ou tamanho novo</small></span></a>
    <button class="row" id="ler">${ICON.codigo}<span class="row-txt"><b>Ler o código do produto</b></span></button>
    <button class="btn contorno" id="sem">Pegar sem escolher (só soma no total)</button>`, {
    onMount(sh) {
      sh.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { it.produtoId = b.dataset.p; it.nome = null; put('compras', c); fecharSheet(); setTimeout(() => sheetPreco(c, it), 260); });
      sh.querySelector('#ler').onclick = async () => {
        fecharSheet(); const cod = await lerCodigo(); if (!cod) return;
        const { produtoPorCodigo } = await import('./logic.js');
        const p = produtoPorCodigo(cod);
        if (p) { it.produtoId = p.id; it.nome = null; put('compras', c); sheetPreco(c, it); }
        else { sessionStorage.setItem('itemCompra', it.id); tratarCodigo(cod, 'compra'); }
      };
      sh.querySelector('#sem').onclick = () => { fecharSheet(); setTimeout(() => sheetPreco(c, it), 260); };
    }
  });
}

function sheetPreco(c, it) {
  const p = it.produtoId && prod(it.produtoId);
  const granel = p && p.granel;
  const ant = p && anteriorAqui(p.id, c);
  let preco = it.preco ?? (ant ? ant.preco : null);
  let qtd = Number(it.qtd) || 1, promo = !!it.promo, tam = it.tam ?? (p ? p.tam : 1);
  const ub = p ? unidadeBase(granel ? 'kg' : p.un) : 'un';
  const mostraUnit = p && !granel && !(p.un === 'un' && (tam || 1) == 1);
  const outro = p && melhorRecente(p.id);
  const outroTxt = outro && outro.mercado.id !== c.mercadoId && !outro.antigo ? `${brl(outro.rec.preco)} no ${esc(outro.mercado.nome)}</b>, ${fmtD(outro.rec.data)}<b>` : '';

  abrirSheet(`
    <div class="sh-cab">${thumbItem(it, p)}<div><h2>${esc(nomeIt(it))}</h2><small>${esc([p ? rotuloTam(p) : 'sem produto definido', merc(c.mercadoId)?.nome].filter(Boolean).join(', '))}</small></div></div>
    <div class="visor"><span>Preço${granel ? ' por kg' : ''}</span><strong id="vz">${etq(preco || 0)}</strong></div>
    ${p ? `<div class="compara" id="cmp"></div>` : ''}
    <div class="linha-campo"><span>${granel ? 'Peso (kg)' : 'Quantidade'}</span>
      ${granel ? `<label class="campo-peq"><input id="peso" inputmode="decimal" value="${esc(num(qtd, 3))}" aria-label="Peso em kg"> kg</label>`
      : `<div class="stepper"><button class="ib" data-d="-1" aria-label="Diminuir">−</button><b id="qv">${qtd}</b><button class="ib" data-d="1" aria-label="Aumentar">+</button></div>`}
    </div>
    <div class="linha-opcoes">
      <label class="toggle"><input type="checkbox" id="promo" ${promo ? 'checked' : ''}> <span>Promoção</span></label>
      ${p && !granel ? `<button class="link-btn" id="emb">Embalagem diferente?</button>` : ''}
    </div>
    <label class="linha-campo" id="embCampo" hidden><span>Embalagem hoje</span><span class="campo-peq"><input id="tam" inputmode="decimal" value="${esc(num(tam, 3))}" aria-label="Tamanho"> ${esc(p ? p.un : '')}</span></label>
    <div class="teclado" id="tec"></div>
    <button class="btn pri big entre" id="ok"><span>Pôr no carrinho</span><span id="tot"></span></button>
    <div class="linha-opcoes centro">
      <button class="link-btn" id="sem">Pegar sem preço</button>
      ${it.pego ? `<button class="link-btn" id="volta">Tirar do carrinho</button>` : ''}
      <button class="link-btn perigo" id="rm">Tirar da compra</button>
    </div>`, {
    alto: true,
    onMount(sh) {
      const vz = sh.querySelector('#vz'), tot = sh.querySelector('#tot'), cmp = sh.querySelector('#cmp');
      const atualizar = () => {
        vz.innerHTML = etq(preco || 0);
        tot.textContent = brl((preco || 0) * qtd);
        if (!cmp) return;
        let h = '';
        if (ant) {
          const v = preco ? (precoUnit(preco, tam, p.un) - unitario(ant, p)) / unitario(ant, p) * 100 : null;
          h += `<div><span>Última vez aqui: <b>${brl(ant.preco)}</b> em ${fmtD(ant.data)}</span>${preco ? chipPct(promo ? null : v) : ''}</div>`;
          const tamAnt = ant.tam ?? p.tam;
          if (mostraUnit && preco) h += `<div><span>Por ${ub}: <b>${brl(precoUnit(preco, tam, p.un))}</b>, era ${brl(unitario(ant, p))}</span></div>`;
          if (tamAnt && tam && tamAnt != tam) h += `<span class="alerta-emb">Embalagem mudou: ${num(tamAnt, 3)} → ${num(tam, 3)} ${esc(p.un)}</span>`;
        } else h += `<div><span class="mudo">Primeira vez neste mercado</span></div>`;
        if (outroTxt) h += `<div><span>Mais barato: <b>${outroTxt}</b></span></div>`;
        if (abaixoDoAlvo(p.id, preco)) h += `<span class="alerta-ok">${ICON.sino} Abaixo do seu preço-alvo de ${brl(p.alvo)}</span>`;
        cmp.innerHTML = h;
      };
      teclado(sh.querySelector('#tec'), preco, v => { preco = v; atualizar(); });
      sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { qtd = Math.max(1, qtd + Number(b.dataset.d)); sh.querySelector('#qv').textContent = qtd; atualizar(); });
      sh.querySelector('#peso')?.addEventListener('input', e => { const v = parseNum(e.target.value); if (v > 0) { qtd = v; atualizar(); } });
      sh.querySelector('#promo').onchange = e => { promo = e.target.checked; atualizar(); };
      sh.querySelector('#emb')?.addEventListener('click', () => { sh.querySelector('#embCampo').hidden = false; sh.querySelector('#tam').focus(); });
      sh.querySelector('#tam')?.addEventListener('input', e => { const v = parseNum(e.target.value); if (v > 0) { tam = v; atualizar(); } });
      const salvar = comPreco => {
        it.qtd = qtd; it.promo = promo; it.pego = true;
        it.preco = comPreco ? preco : null;
        if (p && tam && tam != p.tam) { it.tam = tam; put('produtos', { ...p, tam }); toast('Embalagem de ' + p.nome + ' atualizada'); }
        const sempre = !it.troca && deSempre(p);
        put('compras', c); fecharSheet();
        const avisar = () => {
          if (comPreco && p && ant && !promo) {
            const v = (precoUnit(preco, tam, p.un) - unitario(ant, p)) / unitario(ant, p) * 100;
            if (Math.abs(v) >= 1) toast(`${p.nome} ${v > 0 ? 'subiu' : 'caiu'} ${Math.abs(v).toFixed(0)}% desde ${fmtD(ant.data)}`, v > 0 ? 'subiu' : 'caiu');
          }
        };
        if (sempre) setTimeout(() => perguntarTroca(c, it, p, sempre, avisar), 300); else avisar();
      };
      sh.querySelector('#ok').onclick = () => { if (!preco) { toast('Digite o preço, ou use “Pegar sem preço”'); return; } salvar(true); };
      sh.querySelector('#sem').onclick = () => salvar(false);
      sh.querySelector('#volta')?.addEventListener('click', () => { it.pego = false; put('compras', c); fecharSheet(); });
      sh.querySelector('#rm').onclick = () => { c.itens = c.itens.filter(i => i !== it); put('compras', c); fecharSheet(); };
      atualizar();
    }
  });
}

// ---------- Fechar compra
export function viewFinalizar(el) {
  const c = compraAberta();
  if (!c) { go('#/lista'); return; }
  const m = merc(c.mercadoId);
  const pegos = c.itens.filter(i => i.pego);
  const total = pegos.reduce((s, i) => s + valorIt(i), 0);
  const semPreco = pegos.filter(i => i.preco == null).length;
  const ficam = c.itens.filter(i => !i.pego).length;
  // Mudanças de preço
  const mud = [];
  for (const it of pegos) {
    const p = it.produtoId && prod(it.produtoId); if (!p || it.preco == null || it.promo) continue;
    const ant = anteriorAqui(p.id, c); if (!ant) continue;
    const v = (precoUnit(it.preco, it.tam ?? p.tam, p.un) - unitario(ant, p)) / unitario(ant, p) * 100;
    if (Math.abs(v) >= 0.5) mud.push({ p, it, ant, v });
  }
  mud.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  // Comparação com outros mercados nos mesmos itens
  let comp = null;
  for (const mm of S.mercados) {
    if (mm.id === c.mercadoId) continue;
    let aqui = 0, la = 0, n = 0;
    for (const it of pegos) {
      if (!it.produtoId || it.preco == null) continue;
      const r = ultimoEm(it.produtoId, mm.id, true);
      if (!r || daysBetween(r.data, c.data) > DIAS_RECENTE) continue;
      aqui += valorIt(it); la += r.preco * (Number(it.qtd) || 1); n++;
    }
    const comPreco = pegos.filter(i => i.produtoId && i.preco != null).length;
    if (n >= 3 && n >= comPreco * 0.5 && (!comp || la - aqui < comp.dif)) comp = { m: mm, dif: la - aqui, n, aqui, la };
  }

  el.innerHTML = `
  ${topoSimples('Fechar compra', '#/compra')}
  <div class="conteudo col">
    <section class="cupom">
      <div class="cupom-t"><span class="band-m">${loja(m?.cor)}${esc(m?.nome || '')}</span><span>${c.data === today() ? 'hoje' : fmtDL(c.data)}</span></div>
      <hr>
      ${pegos.map(it => { const p = it.produtoId && prod(it.produtoId); return `<div class="cupom-i"><span>${esc(nomeIt(it) || 'Item')}<small>${linhaQtd(it, p)}</small></span><span>${it.preco != null ? brl(valorIt(it)) : '—'}</span></div>`; }).join('')}
      ${pegos.length ? '<hr>' : ''}
      <div class="cupom-total"><span>${pegos.length} ${pegos.length === 1 ? 'item' : 'itens'}</span><strong class="kpi">${etq(total)}</strong></div>
      ${ficam ? `<p class="cupom-n">${ficam} ${ficam === 1 ? 'item fica' : 'itens ficam'} na lista</p>` : ''}
      ${comp ? `<p class="cupom-n">No ${esc(comp.m.nome)}, ${comp.n} desses itens sairiam ${brl(Math.abs(comp.dif))} ${comp.dif >= 0 ? 'mais caros' : 'mais baratos'}</p>` : ''}
    </section>
    <label class="linha-campo cartao"><span>Total da nota</span><span class="campo-peq">R$ <input id="nota" inputmode="decimal" placeholder="${esc(num(total, 2))}" value="${c.notaTotal ? esc(num(c.notaTotal, 2)) : ''}"></span></label>
    <span class="mini" id="notaMsg"></span>
    ${mud.length ? `<section><h2 class="sec-t">O que mudou de preço</h2>${mud.map(x => `<div class="row">${thumb(x.p)}<span class="row-txt"><b>${esc(x.p.nome)}</b><small>era ${brl(x.ant.preco)} em ${fmtD(x.ant.data)}</small></span>${chipPct(x.v)}</div>`).join('')}</section>` : ''}
    ${!pegos.length ? `<p class="mudo">Nenhum item no carrinho ainda.</p>` : ''}
  </div>
  <div class="rodape col-p"><button class="btn pri big" id="salvar" ${pegos.length ? '' : 'disabled'}>Salvar compra</button><a class="btn ghost" href="#/compra">Continuar comprando</a></div>`;

  const nota = el.querySelector('#nota'), msg = el.querySelector('#notaMsg');
  const conf = () => { const v = parseNum(nota.value); if (v == null) { msg.textContent = ''; return; } const d = v - total; msg.className = 'mini ' + (Math.abs(d) < 0.01 ? 'ok' : 'aviso'); msg.textContent = Math.abs(d) < 0.01 ? 'Bate com o app' : `Diferença de ${brl(Math.abs(d))} ${d > 0 ? 'a mais na nota' : 'a menos na nota'}`; };
  nota.oninput = conf; conf();
  el.querySelector('#salvar').onclick = () => {
    const notaTotal = parseNum(nota.value);
    const regs = [];
    for (const it of pegos) {
      const p = it.produtoId && prod(it.produtoId);
      if (!p || it.preco == null) continue;
      regs.push({ id: uid(), produtoId: p.id, mercadoId: c.mercadoId, preco: it.preco, data: c.data, tam: p.granel ? 1 : (it.tam ?? p.tam), un: p.granel ? 'kg' : p.un, promo: !!it.promo, compraId: c.id, ts: Date.now() });
    }
    regs.forEach(r => put('precos', r));
    const ids = new Set(pegos.map(i => i.listaId).filter(Boolean));
    S.lista.filter(l => ids.has(l.id)).forEach(l => del('lista', l.id));
    c.itens = pegos; // o que não foi pego continua na lista (não estava no carrinho)
    put('compras', { ...c, status: 'fechada', total, notaTotal: notaTotal || null, fechada: Date.now() });
    const alvos = pegos.filter(i => i.produtoId && abaixoDoAlvo(i.produtoId, i.preco));
    toast(alvos.length ? `Compra salva. ${alvos.length} ${alvos.length > 1 ? 'itens abaixo' : 'item abaixo'} do preço-alvo!` : 'Compra salva');
    go('#/compras');
  };
}

// ---------- Detalhe e edição de uma compra salva
export function viewCompraDetalhe(el, id) {
  const c = S.compras.find(x => x.id === id);
  if (!c) { go('#/compras'); return; }
  const m = merc(c.mercadoId); const ms = mercadosOrdenados();
  const total = c.itens.reduce((s, i) => s + valorIt(i), 0);
  el.innerHTML = `
  ${topoSimples('Compra', '#/compras')}
  <div class="conteudo col">
    <section class="cupom">
      <div class="cupom-t"><span class="band-m">${loja(m?.cor)}${esc(m?.nome || 'Mercado apagado')}</span><span>${fmtDL(c.data)}</span></div>
      <hr>
      ${c.itens.map(it => { const p = it.produtoId && prod(it.produtoId); return `<button class="cupom-i" data-it="${esc(it.id)}"><span>${esc(nomeIt(it) || 'Item')}<small>${linhaQtd(it, p)}</small></span><span>${it.preco != null ? brl(valorIt(it)) : '—'}</span></button>`; }).join('')}
      <div class="cupom-total"><span>${c.itens.length} ${c.itens.length === 1 ? 'item' : 'itens'}</span><strong class="kpi">${etq(total)}</strong></div>
      ${c.notaTotal ? `<p class="cupom-n">Total da nota: ${brl(c.notaTotal)}</p>` : ''}
    </section>
    <div class="dois"><label class="fld">Mercado<select id="mk">${ms.map(x => `<option value="${esc(x.id)}" ${x.id === c.mercadoId ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
    <label class="fld">Data<input type="date" id="dt" value="${c.data}" max="${today()}"></label></div>
    <button class="btn perigo-txt" id="apagar">${ICON.lixo} Apagar compra</button>
  </div>`;

  const sincronizar = () => {
    // Refaz os registros de preço desta compra a partir dos itens
    const antigos = S.precos.filter(r => r.compraId === c.id).map(r => r.id);
    delMany('precos', antigos);
    c.itens.forEach(it => {
      const p = it.produtoId && prod(it.produtoId);
      if (p && it.preco != null) put('precos', { produtoId: p.id, mercadoId: c.mercadoId, preco: it.preco, data: c.data, tam: p.granel ? 1 : (it.tam ?? p.tam), un: p.granel ? 'kg' : p.un, promo: !!it.promo, compraId: c.id, ts: Date.now() });
    });
    c.total = c.itens.reduce((s, i) => s + valorIt(i), 0);
    put('compras', c);
  };
  el.querySelector('#mk').onchange = e => { c.mercadoId = e.target.value; sincronizar(); toast('Mercado alterado'); };
  el.querySelector('#dt').onchange = e => { if (e.target.value) { c.data = e.target.value; sincronizar(); toast('Data alterada'); } };
  el.querySelector('#apagar').onclick = async () => {
    if (!await confirmar({ titulo: 'Apagar esta compra?', texto: 'Os preços registrados nela também serão apagados.', ok: 'Apagar', perigo: true })) return;
    delMany('precos', S.precos.filter(r => r.compraId === c.id).map(r => r.id)); del('compras', c.id); toast('Compra apagada'); go('#/compras');
  };
  el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => {
    const it = c.itens.find(i => i.id === b.dataset.it); const p = it.produtoId && prod(it.produtoId);
    abrirSheet(`<div class="sh-cab">${thumbItem(it, p)}<div><h2>${esc(nomeIt(it) || 'Item')}</h2><small>${p ? esc(rotuloTam(p)) : ''}</small></div></div>
      <label class="linha-campo"><span>Preço${p && p.granel ? ' por kg' : ''}</span><span class="campo-peq">R$ <input id="pr" inputmode="decimal" value="${it.preco != null ? esc(num(it.preco, 2)) : ''}"></span></label>
      <label class="linha-campo"><span>${p && p.granel ? 'Peso (kg)' : 'Quantidade'}</span><span class="campo-peq"><input id="qt" inputmode="decimal" value="${esc(num(it.qtd, 3))}"></span></label>
      <label class="toggle"><input type="checkbox" id="pm" ${it.promo ? 'checked' : ''}> <span>Promoção</span></label>
      <button class="btn verde big" id="ok">Salvar</button><button class="btn perigo-txt" id="rm">${ICON.lixo} Tirar item da compra</button>`, {
      onMount(sh) {
        sh.querySelector('#ok').onclick = () => { it.preco = parseNum(sh.querySelector('#pr').value); it.qtd = parseNum(sh.querySelector('#qt').value) || 1; it.promo = sh.querySelector('#pm').checked; sincronizar(); fecharSheet(); };
        sh.querySelector('#rm').onclick = () => { c.itens = c.itens.filter(i => i !== it); sincronizar(); fecharSheet(); };
      }
    });
  });
}

// ---------- Pergunta rápida quando a marca não é a de sempre
function perguntarTroca(c, it, p, sempre, depois) {
  let respondeu = false;
  abrirSheet(`
    <div class="sh-cab">${thumb(sempre)}<div><h2>Trocou de marca?</h2><small>Você costuma levar <b>${esc(sempre.nome)}</b>${sempre.marca ? ' (' + esc(sempre.marca) + ')' : ''}</small></div></div>
    <div class="tres">${Object.entries(MOTIVOS_TROCA).map(([k, t]) => `<button class="tile" data-mot="${k}"><b>${t}</b><small>${k === 'preco' ? 'estava caro' : k === 'faltou' ? 'não achei' : 'quis essa'}</small></button>`).join('')}</div>
    <button class="btn ghost" data-fechar>Pular</button>`, {
    onMount(sh) {
      sh.querySelectorAll('[data-mot]').forEach(b => b.onclick = () => {
        respondeu = true;
        it.troca = { de: sempre.id, motivo: b.dataset.mot };
        put('compras', c); fecharSheet(); setTimeout(depois, 250);
      });
    },
    onClose() { if (!respondeu) setTimeout(depois, 250); }
  });
}
