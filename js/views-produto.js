// Telas: Catálogo, Produto (histórico e gráfico), Cadastro/edição de produto, registro manual de preço.
import { pulsar } from './anim.js';
import { loja, preco, preco as etq } from './arte.js';
import { S, put, putMany, del, delMany } from './db.js';
import { esc, brl, num, fmtD, fmtDL, today, parseNum, numCampo, dataValida, norm, rotuloTam, UNIDADES, comprimirImagem, corOk, unidadeBase, daysBetween, MESES } from './util.js';
import { prod, merc, cat, catsOrdenadas, mercadosOrdenados, precosDe, ultimosPorMercado, unitario, compraAberta, produtoPorCodigo, grupoDe, variacao, trocasDe, trocasPara, MOTIVOS_TROCA, melhorRecente, recente, tamDe, mudouTam, buscarProdutos } from './logic.js';
import { ICON, thumb, navBar, cabecalho, abrirSheet, fecharSheet, toast, confirmar, topoSimples, ponto, chipPct, vazio, teclado } from './ui.js';
import { lerCodigo, buscarProdutoOnline, baixarImagem, buscarImagemPorNome } from './scan.js';
import { figura, corDe, bloco, blocoMais, selo } from './capa.js';
import { acenderCampos } from './motion.js';
import { apagarComDesfazer } from './desfazer.js';
import { identificarProduto, aquecer } from './ia.js';
import { tirarFoto } from './camera.js';
import { guardarRascunho, esquecerRascunho } from './rascunho.js';

import { go, trocar, voltarPara, pedirPreco, umaVez } from './nav.js';

// ---------- Catálogo
let filtroCat = 'todos', buscaCat = '';
export function viewCatalogo(el) {
  const cats = catsOrdenadas().filter(c => S.produtos.some(p => p.categoriaId === c.id));
  if (filtroCat !== 'todos' && !cats.some(c => c.id === filtroCat)) filtroCat = 'todos';
  el.innerHTML = `
  ${cabecalho('Catálogo', `<button class="redondo" id="scan" aria-label="Buscar pelo código de barras">${ICON.codigo}</button><a class="redondo" href="#/produto-form/novo" aria-label="Cadastrar produto">${ICON.mais1}</a>`)}
  <div class="busca-linha"><label class="busca">${ICON.busca}<span class="sr">Buscar no catálogo</span><input id="q" type="search" placeholder="Buscar produto" value="${esc(buscaCat)}" autocomplete="off"></label></div>
  ${cats.length > 1 ? `<div class="chips rolar" id="cats">
    <button class="chip ${filtroCat === 'todos' ? 'on' : ''}" data-c="todos">Todos</button>
    ${cats.map(c => `<button class="chip ${filtroCat === c.id ? 'on' : ''}" data-c="${esc(c.id)}">${esc(c.nome)}</button>`).join('')}
  </div>` : ''}
  <main class="miolo" id="grade"></main>
  ${navBar('catalogo')}`;
  const grade = el.querySelector('#grade');
  const desenhar = () => {
    const q = norm(buscaCat), achou = q && new Set(buscarProdutos(q)), ordem = new Map(cats.map((c, i) => [c.id, i]));
    const lista = S.produtos.filter(p => (filtroCat === 'todos' || p.categoriaId === filtroCat) && (!q || achou.has(p)))
      .sort((a, b) => (ordem.get(a.categoriaId) ?? 99) - (ordem.get(b.categoriaId) ?? 99) || a.nome.localeCompare(b.nome, 'pt-BR'));
    grade.innerHTML = (!lista.length && S.produtos.length ? '<p class="centro">Nenhum produto com esse nome.</p>' : '') + `<div class="grade">${lista.map(p => { const m = melhorRecente(p.id); return bloco(p, { href: '#/produto/' + esc(p.id), sub: m ? brl(m.rec.preco) + (p.granel ? '/kg' : '') : 'sem preço' }); }).join('')}${blocoMais('Novo produto', '', '#/produto-form/novo', ICON.mais1)}</div>`;
  };
  el.querySelector('#q').oninput = e => { buscaCat = e.target.value; desenhar(); };
  el.querySelector('#cats')?.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; filtroCat = b.dataset.c; el.querySelectorAll('#cats .chip').forEach(x => x.classList.toggle('on', x === b)); desenhar(); });
  el.querySelector('#scan').onclick = async () => { const c = await lerCodigo(); if (c) tratarCodigo(c, 'catalogo'); };
  desenhar();
  const chips = el.querySelector('#cats'), ligado = chips?.querySelector('.on'); if (ligado) chips.scrollLeft = ligado.offsetLeft - (chips.clientWidth - ligado.offsetWidth) / 2;
}

// ---------- Código lido: acha o produto ou começa um cadastro
export async function tratarCodigo(cod, ctx, extra = {}) {
  const p = produtoPorCodigo(cod);
  if (p) {
    if (ctx === 'lista') {
      if (!S.lista.some(i => i.produtoId === p.id)) put('lista', { produtoId: p.id, qtd: 1, ts: Date.now() });
      toast(p.nome + ' na lista');
    } else if (ctx === 'compra' && extra.adicionarNaCompra) extra.adicionarNaCompra(p.id, null);
    else go('#/produto/' + p.id);
    return;
  }
  toast('Produto novo. Buscando dados pelo código…');
  const onde = location.hash, info = await buscarProdutoOnline(cod);
  if (location.hash !== onde) return; // você já foi para outra tela
  sessionStorage.setItem('rascunhoProduto', JSON.stringify({ codigo: cod, ...(info || {}) }));
  if (!info) toast('Não achei esse código nas bases abertas. Preencha os dados.');
  go(`#/produto-form/novo?ctx=${ctx}&r=1${extra.item ? '&item=' + encodeURIComponent(extra.item) : ''}`);
}

// ---------- Produto
let modoUnit = false, periodo = 99999, detalheAberto = false, ultimoVisto = null;
export function viewProduto(el, id) {
  const p = prod(id);
  if (!p) { el.innerHTML = topoSimples('Produto', '#/catalogo') + `<p class="mudo centro">Produto não encontrado.</p>`; return; }
  const c = cat(p.categoriaId);
  const regs = precosDe(id);
  // Preços recentes primeiro (do menor ao maior); os antigos vão para o fim, porque já não servem de comparação
  const porM = ultimosPorMercado(id).map(x => ({ ...x, velho: !recente(x.rec) })).sort((a, b) => a.velho - b.velho || (a.velho ? b.rec.data.localeCompare(a.rec.data) : a.unit - b.unit));
  const ult = regs.at(-1), outroTam = ult && regs.slice().reverse().find(r => mudouTam(r, ult, p));
  const mudou = outroTam ? `${tamDe(outroTam, p)} → ${tamDe(ult, p)}` : '';
  const naLista = S.lista.some(i => i.produtoId === id);
  const ub = unidadeBase(p.granel ? 'kg' : p.un), v = variacao(id), melhor = porM[0], onde = porM.length > 1 && v?.last ? ' no ' + esc(merc(v.last.mercadoId)?.nome || 'mercado') : '';
  if (ultimoVisto !== id) { detalheAberto = false; ultimoVisto = id; }
  // Linha simples: o mercado onde você mais comprou este produto
  const porMerc = new Map(); regs.filter(r => !r.promo).forEach(r => porMerc.set(r.mercadoId, [...(porMerc.get(r.mercadoId) || []), r]));
  const serie = [...porMerc.values()].sort((a, b) => b.length - a.length)[0] || [];
  const mudancaTxt = v && v.pct != null && v.prev ? (Math.abs(v.pct) < .5 ? `<span>mesmo preço${onde} desde ${fmtD(v.prev.data)}</span>` : `<span class="${v.pct > 0 ? 'subiu' : 'caiu'}">${v.pct > 0 ? 'subiu' : 'caiu'} ${Math.abs(v.pct).toFixed(0)}%${onde} desde ${fmtD(v.prev.data)}</span>`) : melhor ? `<span>${esc(melhor.mercado.nome)}, ${fmtD(melhor.rec.data)}</span>` : '';
  el.style.setProperty('--tom', corDe(p));
  el.innerHTML = `
  <header class="prod-topo"><a class="redondo creme" href="#/catalogo" data-voltar aria-label="Voltar">${ICON.voltar}</a><a class="redondo creme" href="#/produto-form/${esc(id)}" aria-label="Editar produto">${ICON.editar}</a>${figura(p, 'gimg')}</header>
  <main class="folha prod-folha">
    <div class="pp"><div><h1>${esc(p.nome)}</h1><span>${esc([p.marca, rotuloTam(p)].filter(Boolean).join(', ') || c?.nome || '')}</span></div>
      <div>${melhor ? `<strong>${brl(melhor.rec.preco)}${p.granel ? '<small>/kg</small>' : ''}</strong>` : '<strong class="mudo">sem preço</strong>'}${mudancaTxt}</div></div>
    ${mudou ? `<span class="alerta-emb">Embalagem mudou: ${esc(mudou)}</span>` : ''}
    ${p.alvo ? `<span class="mini">${ICON.sino} Avisar abaixo de ${brl(p.alvo)}</span>` : ''}
    ${serie.length > 1 ? linhaSimples(serie, corDe(p)) : ''}
    ${porM.length > 1 ? `<div class="mercs">${porM.map((x, i) => `<div class="mc ${i || x.velho ? '' : 'on'}"><span>${esc(x.mercado.nome)}</span><b>${x.rec.preco.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b><small>${x.velho ? 'antigo' : i ? selo((x.unit / melhor.unit - 1) * 100) : 'menor preço'}${x.rec.promo ? ', promoção' : ''}</small><small>${fmtD(x.rec.data)}${mudouTam(x.rec, { tam: p.tam, un: p.un }, p) ? ', ' + esc(tamDe(x.rec, p)) : ''}</small></div>`).join('')}</div>` : ''}
    ${regs.length ? `<details id="det" ${detalheAberto ? 'open' : ''}><summary>Histórico completo ${ICON.seta}</summary><div class="col">
      ${regs.length > 1 ? `<div>${!p.granel && !(p.un === 'un' && (p.tam || 1) == 1) ? `<div class="seg"><button data-u="0" class="${!modoUnit ? 'on' : ''}">Pacote</button><button data-u="1" class="${modoUnit ? 'on' : ''}">Por ${ub}</button></div>` : ''}
        <svg class="graf" id="graf" role="img" aria-label="Gráfico do preço de ${esc(p.nome)} por mercado"></svg><div class="legenda" id="leg"></div><p class="insight" id="ins"></p></div>` : ''}
      <div>${regs.slice().reverse().map(r => `<div class="reg" data-reg="${esc(r.id)}"><span>${fmtDL(r.data)}, ${esc(merc(r.mercadoId)?.nome || 'Mercado apagado')}${r.promo ? ', promoção' : ''}${mudouTam(r, { tam: p.tam, un: p.un }, p) ? ', ' + esc(tamDe(r, p)) : ''}</span>${preco(r.preco)}<button class="ib peq" data-rm="${esc(r.id)}" aria-label="Apagar registro">${ICON.lixo}</button></div>`).join('')}</div>
      ${blocoTrocas(p)}</div></details>` : ''}
    <div class="prod-pe"><button class="btn pri" id="lista" ${naLista ? 'disabled' : ''}>${naLista ? 'Já está na lista' : 'Pôr na lista'}</button><button class="btn sec" id="reg">Anotar preço</button></div>
  </main>`;

  el.querySelector('#det')?.addEventListener('toggle', e => { detalheAberto = e.target.open; });
  el.querySelector('#lista').onclick = e => { put('lista', { produtoId: id, qtd: 1, ts: Date.now() }); toast(p.nome + ' na lista'); pulsar(e.currentTarget); };
  el.querySelector('#reg').onclick = () => sheetRegistrarPreco(id);
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
    const r = S.precos.find(x => x.id === b.dataset.rm); if (!r) return; const copia = { ...r }, sel = `[data-reg="${CSS.escape(r.id)}"]`;
    apagarComDesfazer({ el: el.querySelector(sel), texto: 'Preço apagado', apagar: () => del('precos', copia.id), voltar: () => put('precos', copia), seletor: sel });
  });
  el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { modoUnit = b.dataset.u === '1'; viewProduto(el, id); });
  const svg = el.querySelector('#graf');
  if (svg) { const ro = new ResizeObserver(() => desenharGrafico(svg, el, p, regs)); ro.observe(svg); }
}

// Curva suave do preço, do primeiro ao último registro
function linhaSimples(a, cor) {
  const W = 350, y0 = Math.min(...a.map(r => r.preco)), y1 = Math.max(...a.map(r => r.preco)), t = r => new Date(r.data).getTime(), t0 = t(a[0]), t1 = t(a.at(-1));
  const X = (r, i) => 8 + (t1 > t0 ? (t(r) - t0) / (t1 - t0) : i / (a.length - 1)) * (W - 20), Y = r => y1 > y0 ? 62 - (r.preco - y0) / (y1 - y0) * 48 : 38;
  const pt = a.map((r, i) => [X(r, i), Y(r)]); let d = `M${pt[0].map(n => n.toFixed(1)).join(' ')}`;
  for (let i = 1; i < pt.length; i++) { const m = (pt[i - 1][0] + pt[i][0]) / 2; d += `C${m.toFixed(1)} ${pt[i - 1][1].toFixed(1)} ${m.toFixed(1)} ${pt[i][1].toFixed(1)} ${pt[i][0].toFixed(1)} ${pt[i][1].toFixed(1)}`; }
  const u = pt.at(-1), n2 = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `<svg class="linha-s" viewBox="0 0 ${W} 92" role="img" aria-label="De ${brl(a[0].preco)} em ${fmtDL(a[0].data)} para ${brl(a.at(-1).preco)} em ${fmtDL(a.at(-1).data)}"><path d="${d}V72H${pt[0][0].toFixed(1)}Z" fill="${cor}" opacity=".18"/><path class="risco" pathLength="1" d="${d}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round"/><circle cx="${u[0].toFixed(1)}" cy="${u[1].toFixed(1)}" r="7" fill="#1B1406" stroke="#fff" stroke-width="3"/><g font-size="14" fill="#645C42"><text x="6" y="90">${fmtD(a[0].data)}, ${n2(a[0].preco)}</text><text x="344" y="90" text-anchor="end">${fmtD(a.at(-1).data)}, ${n2(a.at(-1).preco)}</text></g></svg>`;
}

function desenharGrafico(svg, el, p, regs) {
  if (!svg.isConnected || !el.querySelector('#leg')) return;
  const W = svg.clientWidth || 320, H = 190, pl = 52, pr = 14, pt = 14, pb = 26;
  const hoje = today();
  const dados = regs.filter(r => daysBetween(r.data, hoje) <= periodo);
  const usar = dados.length >= 2 ? dados : regs;
  const val = r => modoUnit ? unitario(r, p) : r.preco;
  const t = r => new Date(r.data + 'T12:00:00').getTime();
  const xs = usar.map(t), ys = usar.map(val);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 === x0) { x0 -= 86400000 * 15; x1 += 86400000 * 15; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.15 || y1 * 0.1 || 1; y0 = Math.max(0, y0 - pad); y1 += pad;
  const X = v => pl + (v - x0) / (x1 - x0) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const primeira = !svg.dataset.ok; svg.dataset.ok = '1';
  const anim = primeira ? ' class="traca" pathLength="1"' : '';
  let np = 0; const pt2 = () => primeira ? ` class="pt" style="--i:${np++}"` : '';
  const porM = new Map();
  usar.forEach(r => { if (!porM.has(r.mercadoId)) porM.set(r.mercadoId, []); porM.get(r.mercadoId).push(r); });
  let s = `<g class="eixo">`;
  for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3; s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${brl(v).replace(/,\d\d$/, m => v < 20 ? m : '')}</text>`; }
  const d0 = new Date(x0), d1 = new Date(x1);
  s += `<text x="${pl}" y="${H - 6}">${d0.getDate()} ${MESES[d0.getMonth()]}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${d1.getDate()} ${MESES[d1.getMonth()]}</text></g>`;
  for (const [mid, a] of porM) {
    const cor = corOk(merc(mid)?.cor);
    const nao = a.filter(r => !r.promo);
    if (nao.length > 1) s += `<polyline${anim} fill="none" stroke="${cor}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round" points="${nao.map(r => X(t(r)).toFixed(1) + ',' + Y(val(r)).toFixed(1)).join(' ')}"/>`;
    a.forEach(r => { s += r.promo ? `<circle${pt2()} cx="${X(t(r))}" cy="${Y(val(r))}" r="6" fill="var(--card)" stroke="${cor}" stroke-width="2.5"/>` : `<circle${pt2()} cx="${X(t(r))}" cy="${Y(val(r))}" r="5" fill="${cor}"/>`; });
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
  svg.innerHTML = s;
  el.querySelector('#leg').innerHTML = [...porM.keys()].map(mid => `<span>${ponto(merc(mid)?.cor, 'traco')}${esc(merc(mid)?.nome || '?')}</span>`).join('') + (usar.some(r => r.promo) ? '<span><span class="traco oco"></span>promoção</span>' : '');
  // Frase de resumo: variação do mercado com mais registros, do primeiro ao último
  let melhor = null; for (const [mid, a] of porM) { const n = a.filter(r => !r.promo); if (n.length > 1 && (!melhor || n.length > melhor.a.length)) melhor = { mid, a: n }; }
  const ins = el.querySelector('#ins');
  if (melhor) {
    const a = melhor.a[0], b = melhor.a[melhor.a.length - 1];
    const v = (val(b) - val(a)) / val(a) * 100;
    ins.className = 'insight ' + (v > 0.5 ? 'subiu' : v < -0.5 ? 'caiu' : '');
    ins.textContent = `${modoUnit ? 'Por ' + unidadeBase(p.un) : 'Por pacote'}, ${Math.abs(v) < 0.5 ? 'ficou estável' : (v > 0 ? 'subiu ' : 'caiu ') + Math.abs(v).toFixed(0) + '%'} no ${merc(melhor.mid)?.nome || ''} desde ${fmtDL(a.data)}.`;
  } else ins.textContent = '';
}

// ---------- Registrar preço manual (fora de uma compra)
export function sheetRegistrarPreco(pid, inicial = {}) {
  const p = prod(pid); const ms = mercadosOrdenados();
  if (!ms.length) { toast('Cadastre um mercado primeiro'); go('#/mercados'); return; }
  let mid = inicial.mercadoId || ms[0].id, valor = inicial.preco ?? null, promo = false;
  abrirSheet(`
    <div class="sh-cab">${thumb(p)}<div><h2>${esc(p.nome)}</h2><small>${esc(rotuloTam(p))}</small></div></div>
    <div class="chips rolar" id="ms">${ms.map(m => `<button class="chip ${m.id === mid ? 'on' : ''}" data-m="${esc(m.id)}">${loja(m.cor, 24)}${esc(m.nome)}</button>`).join('')}</div>
    <div class="linha-campo"><span>Data</span><input type="date" id="dt" value="${today()}" max="${today()}" class="campo-data"></div>
    <div class="visor"><span>Preço${p.granel ? ' por kg' : ''}</span><strong id="vz">${etq(valor || 0)}</strong></div>
    <label class="toggle"><input type="checkbox" id="promo"> <span>Era promoção</span></label>
    <div class="teclado" id="tec"></div>
    <button class="btn pri big" id="ok">Salvar preço</button>`, {
    alto: true,
    onMount(sh) {
      const vz = sh.querySelector('#vz');
      const tc = teclado(sh.querySelector('#tec'), valor, v => { valor = v; vz.innerHTML = etq(v); });
      sh.querySelector('#ms').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mid = b.dataset.m; sh.querySelectorAll('#ms .chip').forEach(x => x.classList.toggle('on', x === b)); };
      sh.querySelector('#promo').onchange = e => promo = e.target.checked;
      sh.querySelector('#ok').onclick = () => {
        if (!valor) { toast('Digite o preço'); return; }
        const data = dataValida(sh.querySelector('#dt').value);
        put('precos', { produtoId: pid, mercadoId: mid, preco: valor, data, tam: p.granel ? 1 : p.tam, un: p.granel ? 'kg' : p.un, promo, ts: Date.now() });
        fecharSheet(); toast('Preço salvo');
      };
    }
  });
}

// ---------- Cadastro / edição de produto
export function viewProdutoForm(el, id, qs) {
  const novo = id === 'novo';
  const ctx = qs.get('ctx') || '';
  let p = novo ? { nome: qs.get('nome') || '', marca: '', grupo: '', categoriaId: null, un: 'un', tam: 1, granel: false, codigo: '', foto: null, alvo: null } : { ...prod(id) };
  if (!novo && !p.id) { trocar('#/catalogo'); return; }
  if (!novo && qs.get('r')) {
    // Voltando da busca de foto na web: o que já estava digitado continua, com a foto nova
    try { const { fotoShare, ...r } = JSON.parse(sessionStorage.getItem('rascunhoProduto') || '{}'); Object.assign(p, r); if (fotoShare) p.foto = fotoShare; } catch { }
    sessionStorage.removeItem('rascunhoProduto');
  }
  if (novo && qs.get('r')) {
    try {
      const r = JSON.parse(sessionStorage.getItem('rascunhoProduto') || '{}');
      Object.assign(p, { codigo: r.codigo || '', nome: r.nome || p.nome, marca: r.marca || '', tam: r.tam || p.tam, un: r.un || p.un, grupo: r.grupo || '', categoriaId: r.categoriaId || null, granel: !!r.granel, alvo: r.alvo || null, precoTxt: r.precoTxt, mid: r.mid });
      p._imagemUrl = r.imagem || null;
      if (r.fotoShare) p.foto = r.fotoShare;
    } catch { }
    sessionStorage.removeItem('rascunhoProduto');
  }
  if (novo && p.nome) p.nome = p.nome.replace(/^./, c => c.toUpperCase());
  const cats = catsOrdenadas(), ms = mercadosOrdenados();
  const aberta = compraAberta();
  const mostrarPreco = novo && ctx !== 'compra' && ms.length;
  let midPreco = ms[0]?.id;
  const voltar = ctx === 'compra' ? '#/compra' : ctx === 'lista' ? '#/adicionar/lista' : novo ? '#/catalogo' : '#/produto/' + id;

  el.innerHTML = `
  ${topoSimples(novo ? 'Novo produto' : 'Editar produto', voltar)}
  <form class="conteudo form" id="f" autocomplete="off">
    <div class="dois"><button type="button" class="btn ia" id="iacam" style="grid-column: 1 / -1">${ICON.camera} Identificar pela foto</button></div>
    <label class="link-btn" style="align-self:center;margin-top:-10px">ou usar uma foto da galeria<input type="file" accept="image/*" hidden data-ia></label>
    <div class="foto-area" id="fa">${p.foto ? `<img src="${esc(p.foto)}" alt="Foto do produto">` : '<span>Foto do produto</span>'}</div>
    <div class="dois">
      <button type="button" class="btn verde" id="fcam">${ICON.camera} Tirar foto</button>
      <label class="btn contorno">${ICON.imagem} Galeria<input type="file" accept="image/*" hidden data-foto></label>
      <button type="button" class="btn claro" id="fcod">${ICON.codigo} Pelo código</button>
      <button type="button" class="btn claro" id="fweb">${ICON.web} Na web</button>
    </div>
    ${p.foto ? `<button type="button" class="link-btn" id="semfoto">Remover a foto</button>` : ''}
    <label class="fld">Nome<input name="nome" required value="${esc(p.nome)}" placeholder="Ex.: Café torrado e moído"></label>
    <label class="fld">Marca<input name="marca" value="${esc(p.marca || '')}" placeholder="Opcional"></label>
    <label class="fld">Nome na lista (qualquer marca)<input name="grupo" value="${esc(p.grupo || '')}" placeholder="Ex.: Café"><small>Agrupa marcas diferentes do mesmo item.</small></label>
    <div class="fld"><span>Categoria</span><div class="chips wrap" id="cats">${cats.map(c => `<button type="button" class="chip ${c.id === p.categoriaId ? 'on' : ''}" data-c="${esc(c.id)}">${ponto(c.cor, 'qd')}${esc(c.nome)}</button>`).join('')}</div></div>
    <div class="fld"><span>Embalagem</span>
      <div class="emb" id="emb" ${p.granel ? 'hidden' : ''}><input name="tam" inputmode="decimal" value="${esc(numCampo(p.tam))}" aria-label="Tamanho da embalagem">
        <div class="seg">${UNIDADES.map(u => `<button type="button" data-un="${u}" class="${u === p.un ? 'on' : ''}">${u}</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" name="granel" ${p.granel ? 'checked' : ''}> <span>Vendido a granel (preço por kg)</span></label>
    </div>
    <label class="fld">Código de barras<span class="com-btn"><input name="codigo" inputmode="numeric" value="${esc(p.codigo || '')}" placeholder="Opcional"><button type="button" class="ib verde" id="lcod" aria-label="Ler código">${ICON.codigo}</button></span></label>
    <label class="fld">Preço-alvo<span class="com-btn"><span class="pre">R$</span><input name="alvo" inputmode="decimal" value="${p.alvo ? esc(numCampo(p.alvo, 2)) : ''}" placeholder="Opcional: avisa quando estiver abaixo"></span></label>
    ${mostrarPreco ? `<div class="cartao col"><span class="fld-t">Preço agora <small>opcional</small></span>
      <div class="chips rolar" id="pm">${ms.map(m => `<button type="button" class="chip ${m.id === midPreco ? 'on' : ''}" data-m="${esc(m.id)}">${loja(m.cor, 24)}${esc(m.nome)}</button>`).join('')}</div>
      <span class="com-btn"><span class="pre">R$</span><input name="preco" inputmode="decimal" placeholder="0,00"></span>
      <label class="toggle"><input type="checkbox" name="promo"> <span>Era promoção</span></label></div>` : ''}
    ${!novo ? `<button type="button" class="btn perigo-txt" id="apagar">${ICON.lixo} Apagar produto</button>` : ''}
  </form>
  <div class="rodape"><button class="btn pri big" id="salvar">${ctx === 'compra' ? 'Salvar e pôr no carrinho' : 'Salvar produto'}</button></div>`;

  const f = el.querySelector('#f'), fa = el.querySelector('#fa');
  const mostrarFoto = () => {
    fa.innerHTML = (p.foto ? `<img src="${esc(p.foto)}" alt="Foto do produto">` : '<span>Foto do produto</span>')
      + (p._minha && p.foto && p.foto !== p._minha ? `<button type="button" class="status-ia" id="minha">Foto da internet · usar a minha</button>` : '');
    fa.querySelector('#minha')?.addEventListener('click', () => { p.foto = p._minha; mostrarFoto(); });
  };
  const marcarCat = id => el.querySelectorAll('#cats .chip').forEach(x => x.classList.toggle('on', x.dataset.c === id));
  const marcarUn = un => el.querySelectorAll('[data-un]').forEach(x => x.classList.toggle('on', x.dataset.un === un));
  if (p.precoTxt && f.preco) { f.preco.value = p.precoTxt; if (merc(p.mid)) { midPreco = p.mid; el.querySelectorAll('#pm .chip').forEach(x => x.classList.toggle('on', x.dataset.m === midPreco)); } }
  aquecer();
  // O cadastro em andamento fica anotado no aparelho: se o Android fechar o app, ele volta daqui
  const campos = () => ({ nome: f.nome.value, marca: f.marca.value, grupo: f.grupo.value, categoriaId: p.categoriaId, tam: parseNum(f.tam.value) || 1, un: el.querySelector('[data-un].on')?.dataset.un || p.un, item: qs.get('item') || '', granel: f.granel.checked, codigo: f.codigo.value, alvo: parseNum(f.alvo.value), precoTxt: f.preco?.value || '', mid: midPreco });
  const anotar = () => { if (f.isConnected) guardarRascunho({ ...campos(), fotoShare: p.foto }); };
  f.addEventListener('input', anotar); f.addEventListener('click', () => setTimeout(anotar, 0));
  el.querySelector('#iacam').onclick = async () => { const b = await tirarFoto(); if (b && f.isConnected) identificar(b); };
  el.querySelector('[data-ia]').onchange = e => { const b = e.target.files[0]; e.target.value = ''; if (b) identificar(b); };
  async function identificar(file) {
    let grande;
    // Uma leitura só da foto original: a miniatura sai da versão já reduzida
    try { grande = await comprimirImagem(file, 800, 0.8); p.foto = p._minha = await comprimirImagem(await (await fetch(grande)).blob()); anotar(); }
    catch { toast('Não consegui abrir essa foto'); return; }
    fa.innerHTML = `<img src="${esc(p.foto)}" alt=""><i class="luz" aria-hidden="true"></i><span class="status-ia">Identificando o produto…</span>`;
    const t0 = Date.now(), seg = () => Math.round((Date.now() - t0) / 1000);
    const relogio = setInterval(() => { const st = fa.querySelector('.status-ia'); if (st && st.dataset.fase !== 'foto') st.textContent = `Identificando o produto… ${seg()}s`; }, 1000);
    try {
      const r = await identificarProduto(grande, cats.map(c => c.nome));
      clearInterval(relogio);
      if (!f.isConnected) return; // você saiu do cadastro antes de terminar
      if (r.confianca === 'baixa') toast('Não tive certeza do que é. Confira os campos.');
      if (r.nome) f.nome.value = r.nome.replace(/^./, c => c.toUpperCase());
      if (r.marca) f.marca.value = r.marca;
      if (r.nomeGenerico && !f.grupo.value) f.grupo.value = r.nomeGenerico;
      const c = cats.find(x => x.nome === r.categoria); if (c) { p.categoriaId = c.id; marcarCat(c.id); }
      if (r.granel) { f.granel.checked = true; el.querySelector('#emb').hidden = true; }
      else if (r.tamanho) { f.granel.checked = false; el.querySelector('#emb').hidden = false; f.tam.value = numCampo(r.tamanho); if (UNIDADES.includes(r.unidade)) { p.un = r.unidade; marcarUn(r.unidade); } }
      const cod = String(r.codigoBarras || '').replace(/\D/g, '');
      if (cod.length >= 8 && !f.codigo.value) f.codigo.value = cod;
      const ex = cod && produtoPorCodigo(cod);
      if (ex && ex.id !== p.id) toast('Atenção: esse código já é do produto ' + ex.nome);
      const st = fa.querySelector('.status-ia'); if (st) { st.dataset.fase = 'foto'; st.textContent = 'Pronto. Procurando uma foto melhor…'; }
      fa.querySelector('.luz')?.classList.add('achou');
      acenderCampos([r.nome && f.nome, r.marca && f.marca, r.nomeGenerico && f.grupo, el.querySelector('#cats .on'), !r.granel && r.tamanho && f.tam, cod.length >= 8 && f.codigo]);
      // Código e nome em paralelo, e no máximo 7 s: os campos já estão preenchidos e você pode seguir
      const limite = (pr, ms) => Promise.race([pr.catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
      const porCod = f.codigo.value ? buscarProdutoOnline(f.codigo.value).then(i => i && i.imagem) : Promise.resolve(null);
      const porNome = buscarImagemPorNome(f.nome.value, f.marca.value);
      const url = await limite(porCod.then(u => u || porNome), 7000);
      const blob = url && await limite(baixarImagem(url), 5000);
      if (!f.isConnected) return;
      if (blob) { p.foto = await comprimirImagem(blob); toast('Produto identificado, com foto da internet'); }
      else toast('Produto identificado. Fiquei com a sua foto.');
      mostrarFoto();
    } catch (e) { clearInterval(relogio); if (!f.isConnected) return; mostrarFoto(); toast(e.message || 'Não consegui identificar'); }
    anotar();
  }
  el.querySelector('#fcam').onclick = async () => { const b = await tirarFoto(); if (b && f.isConnected) usarFoto(b); };
  el.querySelector('[data-foto]').onchange = e => { const b = e.target.files[0]; e.target.value = ''; if (b) usarFoto(b); };
  async function usarFoto(file) {
    fa.innerHTML = '<span>Preparando foto…</span>';
    try { p.foto = await comprimirImagem(file); } catch { toast('Não consegui abrir essa imagem'); }
    mostrarFoto(); anotar();
  }
  el.querySelector('#fcod').onclick = async () => {
    const cod = f.codigo.value.trim();
    if (!cod) { toast('Leia ou digite o código de barras primeiro'); return; }
    fa.innerHTML = '<span>Buscando foto…</span>';
    let url = p._imagemUrl;
    if (!url) { const info = await buscarProdutoOnline(cod); url = info && info.imagem; if (info && !f.nome.value) f.nome.value = info.nome; if (info && !f.marca.value) f.marca.value = info.marca; }
    const blob = url && await baixarImagem(url);
    if (blob) { p.foto = await comprimirImagem(blob); toast('Foto encontrada'); } else toast('Esse código não tem foto nas bases abertas');
    mostrarFoto();
  };
  el.querySelector('#fweb').onclick = () => {
    const q = [f.nome.value, f.marca.value, !f.granel.checked && f.tam.value ? f.tam.value + (el.querySelector('[data-un].on')?.dataset.un || '') : ''].filter(Boolean).join(' ');
    localStorage.setItem('rascunhoWeb', JSON.stringify({ quando: Date.now(), id, ctx, campos: campos() }));
    window.open('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q || 'produto'), '_blank');
    toast('Na imagem: segure › Compartilhar › Carrinho. Ou salve e use Galeria.');
  };
  el.querySelector('#semfoto')?.addEventListener('click', () => { p.foto = null; mostrarFoto(); });
  el.querySelector('#cats').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; p.categoriaId = b.dataset.c; el.querySelectorAll('#cats .chip').forEach(x => x.classList.toggle('on', x === b)); };
  el.querySelectorAll('[data-un]').forEach(b => b.onclick = () => { p.un = b.dataset.un; el.querySelectorAll('[data-un]').forEach(x => x.classList.toggle('on', x === b)); });
  f.granel.onchange = () => { el.querySelector('#emb').hidden = f.granel.checked; };
  el.querySelector('#lcod').onclick = async () => { const c = await lerCodigo(); if (c) { f.codigo.value = c; const ex = produtoPorCodigo(c); if (ex && ex.id !== p.id) toast('Esse código já é do produto ' + ex.nome); } };
  el.querySelector('#pm')?.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; midPreco = b.dataset.m; el.querySelectorAll('#pm .chip').forEach(x => x.classList.toggle('on', x === b)); });
  el.querySelector('#apagar')?.addEventListener('click', async () => {
    const n = precosDe(id).length;
    if (!await confirmar({ titulo: 'Apagar ' + p.nome + '?', texto: n ? `Os ${n} preços registrados dele também serão apagados.` : '', ok: 'Apagar', perigo: true })) return;
    delMany('precos', precosDe(id).map(r => r.id));
    S.lista.filter(i => i.produtoId === id).forEach(i => del('lista', i.id));
    // As compras antigas continuam mostrando o nome do que você levou
    const velho = prod(id);
    S.compras.filter(c => c.itens.some(i => i.produtoId === id)).forEach(c => put('compras', { ...c, itens: c.itens.map(i => i.produtoId === id ? { ...i, produtoId: null, nome: velho.nome, categoriaId: velho.categoriaId || null } : i) }));
    del('produtos', id); toast('Produto apagado'); voltarPara('#/catalogo');
  });

  el.querySelector('#salvar').onclick = umaVez(() => {
    const nome = f.nome.value.trim();
    if (!nome) { toast('Dê um nome ao produto'); f.nome.focus(); return false; }
    const granel = f.granel.checked;
    const cod = f.codigo.value.replace(/\D/g, '');
    const ex = cod && produtoPorCodigo(cod);
    if (ex && ex.id !== p.id) { toast('Esse código já é do produto ' + ex.nome); return false; }
    const obj = {
      ...(novo ? {} : prod(id)), nome, marca: f.marca.value.trim(), grupo: f.grupo.value.trim(),
      categoriaId: p.categoriaId || cats.find(c => c.nome === 'Outros')?.id || null,
      un: granel ? 'kg' : p.un, tam: granel ? 1 : (parseNum(f.tam.value) || 1), granel, codigo: cod, foto: p.foto || null,
      alvo: parseNum(f.alvo.value) || null, criado: novo ? Date.now() : (prod(id)?.criado || Date.now())
    };
    delete obj._imagemUrl; delete obj._minha;
    const velho = novo ? null : prod(id), eraPadrao = velho && !velho.granel && !granel && (velho.tam || 1) == 1 && (velho.un || 'un') === 'un';
    esquecerRascunho();
    const salvo = put('produtos', obj);
    // O tamanho real chegou depois do preço: os registros antigos, guardados como "1 un", passam a valer para ele
    if (eraPadrao && (salvo.tam !== 1 || salvo.un !== 'un')) {
      const regs = S.precos.filter(r => r.produtoId === salvo.id && (r.tam ?? 1) == 1 && (r.un || 'un') === 'un');
      if (regs.length) putMany('precos', regs.map(r => ({ ...r, tam: salvo.tam, un: salvo.un })));
    }
    if (mostrarPreco) {
      const pr = parseNum(f.preco?.value);
      if (pr) put('precos', { produtoId: salvo.id, mercadoId: midPreco, preco: pr, data: today(), tam: salvo.tam, un: salvo.un, promo: !!f.promo?.checked, ts: Date.now() });
    }
    if (ctx === 'lista') { put('lista', { produtoId: salvo.id, qtd: 1, ts: Date.now() }); toast(nome + ' na lista'); voltarPara('#/lista'); return; }
    if (ctx === 'compra') {
      const c = compraAberta();
      const itemId = qs.get('item');
      if (c) {
        let item = itemId && c.itens.find(i => i.id === itemId);
        if (item) { item.produtoId = salvo.id; item.nome = null; }
        else { item = { id: Math.random().toString(36).slice(2, 10), produtoId: salvo.id, nome: null, qtd: 1, preco: null, pego: false, promo: false }; c.itens.push(item); }
        put('compras', c); pedirPreco(item.id); voltarPara('#/compra'); return;
      }
    }
    const pronto = () => { toast('Produto salvo'); (novo ? trocar : voltarPara)('#/produto/' + salvo.id); };
    // Tamanho alterado aqui: era erro de cadastro ou a embalagem mudou de verdade? Só você sabe
    const antes = velho && !eraPadrao && !velho.granel && !granel && mudouTam(velho, salvo, salvo) ? precosDe(salvo.id).filter(r => !mudouTam(r, { tam: velho.tam, un: velho.un }, velho)) : [];
    if (!antes.length) { pronto(); return; }
    confirmar({ titulo: 'O tamanho antigo estava errado?', texto: `Os preços já guardados estão com ${num(velho.tam, 3)} ${velho.un}. Se era erro, corrijo todos para ${num(salvo.tam, 3)} ${salvo.un}. Se a embalagem mudou agora, eles ficam como estão.`, ok: 'Estava errado', nao: 'Mudou agora' }).then(sim => {
      if (sim) putMany('precos', antes.map(r => ({ ...r, tam: salvo.tam, un: salvo.un })));
      pronto();
    });
  });
}

// Quantas vezes você deixou esta marca (ou escolheu ela no lugar de outra) e por quê
function blocoTrocas(p) {
  const saiu = trocasDe(p.id), entrou = trocasPara(p.id);
  if (!saiu.length && !entrou.length) return '';
  const contar = l => Object.keys(MOTIVOS_TROCA).map(k => [k, l.filter(x => x.motivo === k).length]).filter(([, n]) => n);
  const vez = n => n + (n === 1 ? ' vez' : ' vezes');
  const linhas = (l, titulo) => !l.length ? '' : `<div class="trocas-l"><b>${titulo}</b><span class="chips wrap">${contar(l).map(([k, n]) => `<span class="chip claro">${MOTIVOS_TROCA[k]} ${n}</span>`).join('')}</span>
    <small class="mudo">${l.slice(0, 3).map(x => { return esc(fmtDL(x.compra.data)) + ', ' + esc((l === saiu ? prod(x.item.produtoId)?.nome : prod(x.item.troca.de)?.nome) || '?'); }).join('<br>')}</small></div>`;
  return `<section class="cartao col-p"><h2 class="sec-t forte" style="margin:0">Trocas de marca</h2>
    ${linhas(saiu, 'Você levou outra no lugar desta: ' + vez(saiu.length))}
    ${linhas(entrou, 'Você levou esta no lugar da de sempre: ' + vez(entrou.length))}</section>`;
}
