// Telas da compra: Nova compra, Modo mercado, registro do preço do item, Fechar compra e Detalhe/edição.
import { carrinho, imagensDe, loja, preco as etq } from './arte.js';
import { bloco, blocoMais, selo } from './capa.js';
import { voar, festejar, continuarFesta, sairRolando } from './motion.js';
import { apagarComDesfazer } from './desfazer.js';
import { ordemCorredor, qtdTxt } from './views-lista.js';
import { S, put, del, delMany } from './db.js';
import { esc, brl, num, fmtD, fmtDL, today, ymd, parseNum, numCampo, dataValida, rotuloTam, uid, PALETA_MERCADOS, unidadeBase, precoUnit, daysBetween } from './util.js';
import { prod, merc, mercadosOrdenados, compraAberta, estimativaMercado, ultimoEm, unitario, produtosDoGrupo, melhorRecente, cat, custoNoMercado, abaixoDoAlvo, precosDe, DIAS_RECENTE, deSempre, MOTIVOS_TROCA, valorItem as valorIt, totalItens, tamDe, mudouTam } from './logic.js';
import { ICON, thumb, thumbItem, abrirSheet, fecharSheet, toast, confirmar, topoSimples, barraClara, chipPct, teclado } from './ui.js';
import { lerCodigo } from './scan.js';
import { tratarCodigo } from './views-produto.js';

import { go, trocar, voltarPara, tomarPedido, umaVez } from './nav.js';

const novoId = () => Math.random().toString(36).slice(2, 10);
const nomeIt = it => { const p = it.produtoId && prod(it.produtoId); return p ? p.nome : it.nome; };
const linhaQtd = (it, p) => (p && p.granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 3) + ' un') + (it.preco != null ? ' × ' + brl(it.preco) : ', sem preço') + (it.promo ? ', promoção' : '') + (it.troca ? ', troca: ' + (MOTIVOS_TROCA[it.troca.motivo] || '').toLowerCase() : '');

// ---------- Nova compra
let ncEstado = null;
// Cada visita começa do zero (data de hoje, lista atual)
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/nova-compra')) ncEstado = null; });
export function viewNovaCompra(el) {
  if (compraAberta()) { trocar('#/compra'); return; }
  const ms = mercadosOrdenados();
  const ultima = id => S.compras.filter(c => c.mercadoId === id && c.status !== 'aberta').map(c => c.data).sort().pop();
  if (!ncEstado) ncEstado = { mid: ms.slice().sort((a, b) => (ultima(b.id) || '').localeCompare(ultima(a.id) || ''))[0]?.id, data: today(), inicio: S.lista.length ? 'lista' : 'vazio', criando: !ms.length };
  const st = ncEstado;
  if (st.mid && !merc(st.mid)) st.mid = ms[0]?.id;
  const itens = S.lista;
  el.innerHTML = `
  ${topoSimples('Ir às compras', '#/lista')}
  <div class="conteudo col">
    <section class="col-p"><h2 class="tit">Em qual mercado?</h2>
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
    <label class="linha-campo"><span>Data da compra</span><input type="date" id="dt" class="campo-data" max="${today()}" value="${st.data}"></label>
    ${itens.length ? `<label class="linha-campo"><span>Levar minha lista<small>${itens.length} ${itens.length === 1 ? 'item' : 'itens'}</small></span><input type="checkbox" class="chave" id="comlista" ${st.inicio === 'lista' ? 'checked' : ''}></label>` : ''}
  </div>
  <div class="rodape"><button class="btn pri big" id="entrar" ${st.mid ? '' : 'disabled'}>${st.mid ? 'Entrar no ' + esc(merc(st.mid)?.nome || '') : 'Escolha o mercado'}</button></div>`;

  const re = () => viewNovaCompra(el);
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.mid = b.dataset.m; re(); });
  el.querySelector('#dt').onchange = e => { st.data = e.target.value = dataValida(e.target.value); };
  el.querySelector('#comlista')?.addEventListener('change', e => { st.inicio = e.target.checked ? 'lista' : 'vazio'; });
  el.querySelector('#criar')?.addEventListener('click', () => { st.criando = true; re(); setTimeout(() => el.querySelector('#nm')?.focus(), 50); });
  el.querySelector('#cores')?.addEventListener('click', e => { const b = e.target.closest('[data-cor]'); if (!b) return; el.querySelectorAll('.cor').forEach(x => x.classList.toggle('on', x === b)); });
  el.querySelector('#salvarM')?.addEventListener('click', () => {
    const nome = el.querySelector('#nm').value.trim(); if (!nome) { toast('Dê um nome ao mercado'); return; }
    const cor = el.querySelector('.cor.on')?.dataset.cor || PALETA_MERCADOS[0];
    const m = put('mercados', { nome, cor, criado: Date.now() });
    st.mid = m.id; st.criando = false; re();
  });
  el.querySelector('#entrar').onclick = () => {
    if (!st.mid || compraAberta()) return;
    const data = dataValida(el.querySelector('#dt').value || st.data);
    const itensC = st.inicio === 'lista' ? ordemCorredor(S.lista).map(i => ({ id: novoId(), listaId: i.id, produtoId: i.produtoId || null, nome: i.produtoId ? null : i.nome, categoriaId: i.categoriaId || null, qtd: i.qtd || 1, preco: null, pego: false, promo: false })) : [];
    put('compras', { mercadoId: st.mid, data, status: 'aberta', itens: itensC, ts: Date.now() });
    ncEstado = null;
    trocar('#/compra');
  };
}

// ---------- No mercado: uma vitrine só. Toca no produto, confere o preço, ele cai no carrinho.
export function viewCompra(el, qs) {
  const c = compraAberta();
  if (!c) { trocar('#/lista'); return; }
  const m = merc(c.mercadoId), falta = c.itens.filter(i => !i.pego), pegos = c.itens.filter(i => i.pego);
  const total = totalItens(pegos), n = c.itens.length;
  const verDe = it => (it.produtoId && prod(it.produtoId)) || { nome: it.nome, categoriaId: it.categoriaId };
  const faltaB = it => { const p = it.produtoId && prod(it.produtoId), u = p && ultimoEm(p.id, c.mercadoId); return bloco(verDe(it), { selo: qtdTxt(it.qtd, p), sub: u ? 'era ' + num2(u.preco) : p ? 'sem preço' : 'escolher marca', attrs: `data-it="${esc(it.id)}"` }); };
  const pegoB = it => bloco(verDe(it), { selo: ICON.check, cls: 'pego', sub: it.preco != null ? brl(valorIt(it)) : 'sem preço', attrs: `data-it="${esc(it.id)}"` });
  el.innerHTML = `
  <header class="cab"><a class="redondo" href="#/lista" aria-label="Voltar à lista">${ICON.voltar}</a><h1>${esc(m?.nome || 'Compra')}</h1><div><button class="redondo" id="scan" aria-label="Ler código de barras">${ICON.codigo}</button></div></header>
  <main class="miolo">
    <div class="cena" id="cesto">${carrinho(imagensDe(pegos, prod, cat))}</div>
    <div class="barra"><i style="width:${n ? Math.round(pegos.length / n * 100) : 0}%"></i></div>
    ${falta.length ? `<h2 class="tit">Falta pegar <span>${falta.length}</span></h2>` : n ? '<h2 class="tit">Tudo no carrinho</h2>' : '<h2 class="tit">Vá pegando</h2>'}
    <div class="grade">${falta.map(faltaB).join('')}${blocoMais('Outro item', '', '#/adicionar/compra', ICON.mais1)}</div>
    ${pegos.length ? `<h2 class="tit">No carrinho <span>${pegos.length}</span></h2><div class="grade">${pegos.slice().reverse().map(pegoB).join('')}</div>` : ''}
    <button class="link-btn" id="cancelar">Cancelar esta compra</button>
  </main>
  ${barraClara(`${pegos.length} de ${n} ${n === 1 ? 'item' : 'itens'}`, brl(total), pegos.length ? '<a class="btn pri" href="#/finalizar">Fechar compra</a>' : '<span class="btn pri" aria-disabled="true">Fechar compra</span>', true)}`;
  el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => abrirItem(b.dataset.it));
  el.querySelector('#scan').onclick = lerNaCompra;
  continuarFesta(el.querySelector('#cesto svg'));
  el.querySelector('.barra-c a[href="#/finalizar"]')?.addEventListener('click', async e => { e.preventDefault(); if (e.currentTarget.dataset.indo) return; e.currentTarget.dataset.indo = 1; await sairRolando(el.querySelector('#cesto svg')); go('#/finalizar'); });
  el.querySelector('#cancelar').onclick = async () => { if (await confirmar({ titulo: 'Cancelar a compra?', texto: 'Os preços digitados nela serão descartados. Sua lista continua igual.', ok: 'Cancelar compra', perigo: true })) { del('compras', c.id); voltarPara('#/lista'); } };
  const abrir = tomarPedido();
  if (abrir) setTimeout(() => abrirItem(abrir), 60);
}
const num2 = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
    ${ops.map(p => { const u = ultimoEm(p.id, c.mercadoId); return `<button class="row" data-p="${esc(p.id)}">${thumb(p)}<span class="row-txt"><b>${esc(p.nome)}${p.marca ? ' <span class="marca">' + esc(p.marca) + '</span>' : ''}</b><small>${esc([rotuloTam(p), u && 'era ' + brl(u.preco) + ' aqui em ' + fmtD(u.data)].filter(Boolean).join(', '))}</small></span></button>`; }).join('')}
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
        else tratarCodigo(cod, 'compra', { item: it.id });
      };
      sh.querySelector('#sem').onclick = () => { fecharSheet(); setTimeout(() => sheetPreco(c, it), 260); };
    }
  });
}

function tirarDaCompra(cid, it) {
  const ach = () => S.compras.find(x => x.id === cid), i = ach().itens.findIndex(x => x.id === it.id), sel = `[data-it="${CSS.escape(it.id)}"]`;
  apagarComDesfazer({ el: document.querySelector(sel), texto: nomeIt(it) + ' saiu da compra', seletor: sel,
    apagar: () => { const c = ach(); c.itens = c.itens.filter(x => x.id !== it.id); put('compras', c); },
    voltar: () => { const c = ach(); if (!c || c.status !== 'aberta') return; c.itens.splice(i, 0, it); put('compras', c); } });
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
      ${granel ? `<label class="campo-peq"><input id="peso" inputmode="decimal" value="${esc(numCampo(qtd))}" aria-label="Peso em kg"> kg</label>`
      : `<div class="stepper"><button class="ib" data-d="-1" aria-label="Diminuir">−</button><b id="qv">${num(qtd, 3)}</b><button class="ib" data-d="1" aria-label="Aumentar">+</button></div>`}
    </div>
    <div class="linha-opcoes">
      <label class="toggle"><input type="checkbox" id="promo" ${promo ? 'checked' : ''}> <span>Promoção</span></label>
      ${p && !granel ? `<button class="link-btn" id="emb">Embalagem diferente?</button>` : ''}
    </div>
    <label class="linha-campo" id="embCampo" hidden><span>Embalagem hoje</span><span class="campo-peq"><input id="tam" inputmode="decimal" value="${esc(numCampo(tam))}" aria-label="Tamanho"> ${esc(p ? p.un : '')}</span></label>
    <div class="teclado" id="tec"></div>
    <button class="btn pri big entre" id="ok"><span>${it.pego ? 'Salvar' : 'Pôr no carrinho'}</span><span id="tot"></span></button>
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
        tot.textContent = brl(valorIt({ preco: preco || 0, qtd }));
        if (!cmp) return;
        let h = '';
        if (ant) {
          const v = preco ? (precoUnit(preco, tam, p.un) - unitario(ant, p)) / unitario(ant, p) * 100 : null;
          h += `<div><span>Última vez aqui: <b>${brl(ant.preco)}</b> em ${fmtD(ant.data)}</span>${preco ? chipPct(promo ? null : v) : ''}</div>`;
          if (mostraUnit && preco) h += `<div><span>Por ${ub}: <b>${brl(precoUnit(preco, tam, p.un))}</b>, era ${brl(unitario(ant, p))}</span></div>`;
          if (mudouTam(ant, { tam, un: p.un }, p)) h += `<span class="alerta-emb">Embalagem mudou: ${esc(tamDe(ant, p))} → ${esc(tamDe({ tam, un: p.un }, p))}</span>`;
        } else h += `<div><span class="mudo">Primeira vez neste mercado</span></div>`;
        if (outroTxt) h += `<div><span>Mais barato: <b>${outroTxt}</b></span></div>`;
        if (abaixoDoAlvo(p.id, preco)) h += `<span class="alerta-ok">${ICON.sino} Abaixo do seu preço-alvo de ${brl(p.alvo)}</span>`;
        cmp.innerHTML = h;
      };
      teclado(sh.querySelector('#tec'), preco, v => { preco = v; atualizar(); });
      sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { qtd = Math.max(1, qtd + Number(b.dataset.d)); sh.querySelector('#qv').textContent = num(qtd, 3); atualizar(); });
      sh.querySelector('#peso')?.addEventListener('input', e => { const v = parseNum(e.target.value); if (v > 0) { qtd = v; atualizar(); } });
      sh.querySelector('#promo').onchange = e => { promo = e.target.checked; atualizar(); };
      sh.querySelector('#emb')?.addEventListener('click', () => { sh.querySelector('#embCampo').hidden = false; sh.querySelector('#tam').focus(); });
      sh.querySelector('#tam')?.addEventListener('input', e => { const v = parseNum(e.target.value); if (v > 0) { tam = v; atualizar(); } });
      const salvar = comPreco => {
        const eraPego = it.pego;
        // Compra aberta num dia e só usada em outro: vale o dia em que você pegou o primeiro item
        if (!c.itens.some(i => i.pego) && c.data === ymd(new Date(c.ts))) c.data = today();
        it.qtd = qtd; it.promo = promo; it.pego = true;
        it.preco = comPreco ? preco : null;
        if (p && tam && tam != p.tam) { it.tam = tam; put('produtos', { ...p, tam }); toast('Embalagem de ' + p.nome + ' atualizada'); }
        const sempre = !it.troca && deSempre(p);
        const v = comPreco && p && ant && !promo ? (precoUnit(preco, tam, p.un) - unitario(ant, p)) / unitario(ant, p) * 100 : 0, mudou = Math.abs(v) >= 1;
        fecharSheet();
        const voou = !eraPego && voar(document.querySelector(`[data-it="${CSS.escape(it.id)}"] img`), document.querySelector('#cesto svg'), mudou && { v, texto: selo(v), era: 'era ' + brl(ant.preco) });
        put('compras', c);
        const completa = !eraPego && c.itens.length > 1 && c.itens.every(i => i.pego);
        const avisar = (espera = voou && mudou ? 1550 : 600) => {
          if (completa) festejar('#cesto svg', espera);
          if (mudou && !voou) {
            toast(`${p.nome} ${v > 0 ? 'subiu' : 'caiu'} ${Math.abs(v).toFixed(0)}% desde ${fmtD(ant.data)}`, v > 0 ? 'subiu' : 'caiu');
          }
        };
        if (sempre) setTimeout(() => perguntarTroca(c, it, p, sempre, () => avisar(150)), voou && mudou ? 1500 : 300); else avisar();
      };
      sh.querySelector('#ok').onclick = () => { if (!preco) { toast('Digite o preço, ou use “Pegar sem preço”'); return; } salvar(true); };
      sh.querySelector('#sem').onclick = () => salvar(false);
      sh.querySelector('#volta')?.addEventListener('click', () => { it.pego = false; put('compras', c); fecharSheet(); });
      sh.querySelector('#rm').onclick = () => { fecharSheet(); setTimeout(() => tirarDaCompra(c.id, it), 180); };
      atualizar();
    }
  });
}

// ---------- Fechar compra
export function viewFinalizar(el) {
  const c = compraAberta();
  if (!c) { trocar('#/lista'); return; }
  const m = merc(c.mercadoId);
  const pegos = c.itens.filter(i => i.pego);
  const total = totalItens(pegos);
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
      if (!r || Math.abs(daysBetween(r.data, c.data)) > DIAS_RECENTE) continue;
      // Mesma quantidade de produto: se lá o pacote é maior, compara pelo preço do quilo, litro ou unidade
      const p = prod(it.produtoId), base = p && unitario({ preco: it.preco, tam: it.tam ?? p.tam, un: p.un }, p); if (!base) continue;
      aqui += valorIt(it); la += valorIt(it) * unitario(r, p) / base; n++;
    }
    const comPreco = pegos.filter(i => i.produtoId && i.preco != null).length;
    if (n >= 3 && n >= comPreco * 0.5 && (!comp || la - aqui < comp.dif)) comp = { m: mm, dif: la - aqui, n, aqui, la };
  }

  const muda = new Map(mud.map(x => [x.it.id, x.v]));
  el.innerHTML = `
  ${topoSimples('Fechar compra', '#/compra')}
  ${!pegos.length ? '<p class="centro">Nenhum item no carrinho ainda.</p>' : `<div class="maq" id="maq"><div class="saida" id="saida"><section class="cupom papel" id="papel">
      <div class="cupom-t" data-l><span class="band-m">${loja(m?.cor, 28)}${esc(m?.nome || '')}</span><span>${c.data === today() ? 'hoje' : fmtDL(c.data)}</span></div><hr>
      ${pegos.map(it => { const p = it.produtoId && prod(it.produtoId), v = muda.get(it.id); return `<div class="cupom-i" data-l><span>${esc(nomeIt(it) || 'Item')} <small>${p && p.granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 3)}${it.preco != null ? ' × ' + num2(it.preco) : ', sem preço'}</small>${v ? ` <em class="${v > 0 ? 'subiu' : 'caiu'}">${selo(v)}</em>` : ''}</span><span>${it.preco != null ? num2(valorIt(it)) : '—'}</span></div>`; }).join('')}
      <hr><div class="cupom-total" data-l><span>${pegos.length} ${pegos.length === 1 ? 'item' : 'itens'}${ficam ? `<br><small>${ficam} ${ficam === 1 ? 'fica' : 'ficam'} na lista</small>` : ''}</span><strong>${brl(total)}</strong></div>
      ${comp ? `<p class="cupom-n" data-l>No ${esc(comp.m.nome)}, ${comp.n} desses itens sairiam ${brl(Math.abs(comp.dif))} ${comp.dif >= 0 ? 'mais caros' : 'mais baratos'}</p>` : ''}
    </section></div><div class="boca" aria-hidden="true"><i></i></div></div>
  <div class="maq-pe"><p id="dica">Imprimindo…</p><button class="btn claro-c big" id="salvar">Salvar compra</button><button class="link-btn" id="conferir">${c.notaTotal ? `Nota: ${brl(c.notaTotal)}` : 'Conferir com o total da nota'}</button></div>`}`;
  if (!pegos.length) return;

  // ----- Impressora: o papel sobe linha por linha. Puxar para cima rasga e salva; para baixo, mostra o começo.
  const papel = el.querySelector('#papel'), saida = el.querySelector('#saida'), maq = el.querySelector('#maq'), dica = el.querySelector('#dica');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fase = 'imprime', desce = 0, y0 = null, base = 0, d = 0, salvando = false;
  const sobra = () => Math.max(0, papel.offsetHeight - saida.clientHeight + 6);
  const pronto = () => { fase = 'pronto'; maq.classList.remove('imp'); papel.getAnimations().forEach(a => a.cancel()); papel.style.transform = 'none'; dica.textContent = sobra() > 6 ? 'Puxe para cima e salve, ou desça para conferir' : 'Puxe o cupom para cima para salvar'; };
  (async () => {
    if (calmo) { pronto(); return; }
    await document.fonts.ready;
    const H = papel.offsetHeight, ls = [...papel.querySelectorAll('[data-l]')], passo = Math.max(45, Math.min(230, 2600 / ls.length));
    maq.classList.add('imp'); let y = H + 4;
    for (const l of ls) {
      const fim = l === ls.at(-1), alvo = fim ? 0 : H - l.offsetTop - l.offsetHeight;
      papel.animate([{ transform: `translateY(${y}px)` }, { transform: `translateY(${alvo}px)` }], { duration: fim ? 380 : passo * .65, easing: 'linear', fill: 'forwards' });
      y = alvo; if (ls.length < 14) navigator.vibrate?.(8);
      await new Promise(r => setTimeout(r, fim ? 400 : passo));
      if (fase !== 'imprime' || !papel.isConnected) return;
    }
    pronto();
  })();
  const rasgar = async (y = 0, r = 0) => {
    if (salvando) return; salvando = true;
    if (!calmo) { navigator.vibrate?.([12, 30, 20]); papel.getAnimations().forEach(a => a.cancel()); await papel.animate([{ transform: `translateY(${y}px) rotate(${r}deg)` }, { transform: `translateY(${y - 26}px) rotate(${r + 5}deg)`, offset: .25 }, { transform: `translateY(${-Math.max(innerHeight, papel.offsetHeight) * 1.1}px) rotate(14deg)` }], { duration: 560, easing: 'cubic-bezier(.4,0,.8,.5)', fill: 'forwards' }).finished.catch(() => { }); }
    salvar();
  };
  papel.onpointerdown = e => { if (fase === 'imprime') pronto(); y0 = e.clientY; base = desce; d = 0; papel.setPointerCapture(e.pointerId); };
  papel.onpointermove = e => {
    if (y0 == null) return;
    const v = base + e.clientY - y0;
    if (v >= 0) { desce = Math.min(v, sobra()); d = 0; papel.style.transform = `translateY(${desce}px)`; return; }
    desce = 0; d = -v; const dy = d < 90 ? d * .35 : 31 + d - 90, g = Math.min(4, d / 40);
    papel.style.transform = `translateY(${-dy}px) rotate(${g}deg)`;
    if (d > 130) { y0 = null; rasgar(-dy, g); }
  };
  papel.onpointerup = papel.onpointercancel = () => { if (y0 == null) return; y0 = null; if (d > 0) { papel.animate([{ transform: papel.style.transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.6,.5,1)' }); papel.style.transform = 'none'; } };

  el.querySelector('#conferir').onclick = () => abrirSheet(`<h2>Total da nota</h2>
    <label class="linha-campo"><span>No app deu ${brl(total)}</span><span class="campo-peq">R$ <input id="nota" inputmode="decimal" placeholder="${esc(num(total, 2))}" value="${c.notaTotal ? esc(numCampo(c.notaTotal, 2)) : ''}"></span></label>
    <span class="mini" id="notaMsg"></span><button class="btn pri big" id="okn">Pronto</button>`, { onMount(sh) {
    const nota = sh.querySelector('#nota'), msg = sh.querySelector('#notaMsg');
    const conf = () => { const v = parseNum(nota.value); if (v == null) { msg.textContent = ''; return; } const x = v - total; msg.className = 'mini ' + (Math.abs(x) < 0.01 ? 'ok' : 'aviso'); msg.textContent = Math.abs(x) < 0.01 ? 'Bate com o app' : `Diferença de ${brl(Math.abs(x))} ${x > 0 ? 'a mais na nota' : 'a menos na nota'}`; };
    nota.oninput = conf; conf(); setTimeout(() => nota.focus(), 250);
    sh.querySelector('#okn').onclick = () => { c.notaTotal = parseNum(nota.value) || null; put('compras', c); el.querySelector('#conferir').textContent = c.notaTotal ? 'Nota: ' + brl(c.notaTotal) : 'Conferir com o total da nota'; fecharSheet(); };
  } });
  el.querySelector('#salvar').onclick = () => { fase = 'pronto'; rasgar(-Math.max(0, -desce)); };
  function salvar() {
    const regs = [];
    for (const it of pegos) {
      const p = it.produtoId && prod(it.produtoId);
      if (!p || it.preco == null) continue;
      regs.push({ id: uid(), produtoId: p.id, mercadoId: c.mercadoId, preco: it.preco, data: c.data, tam: p.granel ? 1 : (it.tam ?? p.tam), un: p.granel ? 'kg' : p.un, promo: !!it.promo, compraId: c.id, ts: Date.now() });
    }
    regs.forEach(r => put('precos', r));
    const ids = new Set(pegos.map(i => i.listaId).filter(Boolean));
    const levou = new Set(pegos.map(i => i.produtoId).filter(Boolean));
    S.lista.filter(l => ids.has(l.id) || levou.has(l.produtoId)).forEach(l => del('lista', l.id));
    // Guarda o tamanho do dia: se a embalagem mudar depois, esta compra continua certa
    pegos.forEach(i => { const p = i.produtoId && prod(i.produtoId); if (p && !p.granel) { i.tam ??= p.tam; i.un = p.un; } });
    c.itens = pegos; // o que não foi pego continua na lista (não estava no carrinho)
    put('compras', { ...c, status: 'fechada', total, notaTotal: c.notaTotal || null, fechada: Date.now() });
    const alvos = pegos.filter(i => i.produtoId && abaixoDoAlvo(i.produtoId, i.preco));
    toast(alvos.length ? `Compra salva. ${alvos.length} ${alvos.length > 1 ? 'itens abaixo' : 'item abaixo'} do preço-alvo!` : 'Compra salva');
    trocar('#/compras');
  }
}

// ---------- Detalhe e edição de uma compra salva
export function viewCompraDetalhe(el, id) {
  const c = S.compras.find(x => x.id === id);
  if (!c) { trocar('#/compras'); return; }
  const m = merc(c.mercadoId); const ms = mercadosOrdenados();
  const total = totalItens(c.itens);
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
    const antigos = S.precos.filter(r => r.compraId === c.id);
    delMany('precos', antigos.map(r => r.id));
    c.itens.forEach(it => {
      const p = it.produtoId && prod(it.produtoId);
      if (!p || it.preco == null) return;
      // Mantém a embalagem registrada no dia da compra, mesmo que o produto tenha mudado depois
      const v = antigos.find(r => r.produtoId === p.id), un = v?.un ?? it.un ?? (p.granel ? 'kg' : p.un), tam = v?.tam ?? it.tam ?? (p.granel ? 1 : p.tam);
      put('precos', { produtoId: p.id, mercadoId: c.mercadoId, preco: it.preco, data: c.data, tam, un, promo: !!it.promo, compraId: c.id, ts: v?.ts || c.fechada || c.ts || Date.now() });
    });
    c.total = totalItens(c.itens);
    put('compras', c);
  };
  el.querySelector('#mk').onchange = e => { e.target.blur(); c.mercadoId = e.target.value; sincronizar(); toast('Mercado alterado'); };
  el.querySelector('#dt').onchange = e => { if (e.target.value) { c.data = dataValida(e.target.value); e.target.blur(); sincronizar(); toast('Data alterada'); } };
  el.querySelector('#apagar').onclick = async () => {
    if (!await confirmar({ titulo: 'Apagar esta compra?', texto: 'Os preços registrados nela também serão apagados.', ok: 'Apagar', perigo: true })) return;
    delMany('precos', S.precos.filter(r => r.compraId === c.id).map(r => r.id)); del('compras', c.id); toast('Compra apagada'); voltarPara('#/compras');
  };
  el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => {
    const it = c.itens.find(i => i.id === b.dataset.it); const p = it.produtoId && prod(it.produtoId);
    abrirSheet(`<div class="sh-cab">${thumbItem(it, p)}<div><h2>${esc(nomeIt(it) || 'Item')}</h2><small>${p ? esc(rotuloTam(p)) : ''}</small></div></div>
      <label class="linha-campo"><span>Preço${p && p.granel ? ' por kg' : ''}</span><span class="campo-peq">R$ <input id="pr" inputmode="decimal" value="${it.preco != null ? esc(numCampo(it.preco, 2)) : ''}"></span></label>
      <label class="linha-campo"><span>${p && p.granel ? 'Peso (kg)' : 'Quantidade'}</span><span class="campo-peq"><input id="qt" inputmode="decimal" value="${esc(numCampo(it.qtd))}"></span></label>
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
