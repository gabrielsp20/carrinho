// Telas: Catálogo, Produto (histórico e gráfico), Cadastro/edição de produto, registro manual de preço.
import { pulsar } from './anim.js';
import { loja, preco, preco as etq, placa } from './arte.js';
import { S, put, del, delMany } from './db.js';
import { esc, brl, num, fmtD, fmtDL, today, parseNum, norm, rotuloTam, UNIDADES, comprimirImagem, corOk, unidadeBase, daysBetween, MESES } from './util.js';
import { prod, merc, cat, catsOrdenadas, mercadosOrdenados, precosDe, ultimosPorMercado, unitario, compraAberta, produtoPorCodigo, grupoDe, variacao , trocasDe, trocasPara, MOTIVOS_TROCA } from './logic.js';
import { ICON, thumb, navBar, abrirSheet, fecharSheet, toast, confirmar, topoSimples, ponto, chipPct, vazio, teclado } from './ui.js';
import { lerCodigo, buscarProdutoOnline, baixarImagem, buscarImagemPorNome } from './scan.js';
import { capa, corDe, desenhoDe, fundo } from './capa.js';
import { identificarProduto, aquecer } from './ia.js';

const go = h => { location.hash = h; };

// ---------- Catálogo
let filtroCat = 'todos', buscaCat = '';
export function viewCatalogo(el) {
  const cats = catsOrdenadas().filter(c => S.produtos.some(p => p.categoriaId === c.id));
  el.innerHTML = `
  <header class="band">
    <div class="band-l1"><h1>Catálogo</h1><span class="band-data">${S.produtos.length} ${S.produtos.length === 1 ? 'produto' : 'produtos'}</span></div>
    <div class="busca-linha sem-pad"><label class="busca clara">${ICON.busca}<span class="sr">Buscar no catálogo</span><input id="q" placeholder="Buscar no catálogo" value="${esc(buscaCat)}" autocomplete="off"></label>
    <button class="ib creme" id="scan" aria-label="Buscar pelo código de barras">${ICON.codigo}</button></div>
  </header>
  <div class="chips rolar" id="cats" hidden>
    <button class="chip ${filtroCat === 'todos' ? 'on' : ''}" data-c="todos">Todos</button>
    ${cats.map(c => `<button class="chip ${filtroCat === c.id ? 'on' : ''}" data-c="${esc(c.id)}">${esc(c.nome)}</button>`).join('')}
  </div>
  <div class="conteudo com-nav" id="grade"></div>
  <a class="fab" href="#/produto-form/novo" aria-label="Cadastrar produto">${ICON.mais1}</a>
  ${navBar('catalogo')}`;
  const grade = el.querySelector('#grade');
  const desenhar = () => {
    const q = norm(buscaCat);
    const lista = S.produtos.filter(p => (filtroCat === 'todos' || p.categoriaId === filtroCat) && (!q || norm([p.nome, p.marca, p.grupo, p.codigo].join(' ')).includes(q)))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (!S.produtos.length) { grade.innerHTML = vazio('Nenhum produto ainda', 'Cadastre os produtos que você costuma comprar.', `<a class="btn verde" href="#/produto-form/novo">${ICON.mais1} Cadastrar produto</a>`); return; }
    if (!lista.length) { grade.innerHTML = `<p class="centro">Nenhum produto com esse nome.</p>`; return; }
    const cel = p => { const m = ultimosPorMercado(p.id)[0];
      return `<a class="prod" href="#/produto/${esc(p.id)}">${capa(p)}<strong>${esc(p.nome)}</strong><small>${m ? brl(m.rec.preco) : 'sem preço'}</small></a>`; };
    const bloco = (c, ps) => `<section>${placa(c, ps.length)}<div class="grade">${ps.map(cel).join('')}</div></section>`;
    const inicio = !q && filtroCat === 'todos';
    el.querySelector('#cats').hidden = inicio;
    const sem = lista.filter(p => !cat(p.categoriaId));
    // Entrada: um bloco por corredor. Com busca ou corredor escolhido, só as capas.
    const blocos = !inicio || cats.length < 2 ? '' : `<div class="blocos">${cats.map((c, i) => { const ps = lista.filter(p => p.categoriaId === c.id), cara = ps.find(p => !p.foto) || ps[0];
      return `<button class="bloco" style="--c:${fundo(c.cor)}" data-corredor="${esc(c.id)}"><span>${esc(c.nome)}</span><img src="${desenhoDe(cara)}" alt=""></button>`; }).join('')}</div>`;
    grade.innerHTML = blocos + cats.map(c => [c, lista.filter(p => p.categoriaId === c.id)]).filter(([, ps]) => ps.length).map(([c, ps]) => bloco(c, ps)).join('') + (sem.length ? bloco({ nome: 'Sem categoria' }, sem) : '');
    grade.querySelectorAll('[data-corredor]').forEach(b => b.onclick = () => escolher(b.dataset.corredor));
  };
  el.querySelector('#q').oninput = e => { buscaCat = e.target.value; desenhar(); };
  const escolher = id => { filtroCat = id; el.querySelectorAll('#cats .chip').forEach(x => { x.classList.toggle('on', x.dataset.c === id); if (x.dataset.c === id) setTimeout(() => x.scrollIntoView({ inline: 'center', block: 'nearest' }), 0); }); desenhar(); scrollTo(0, 0); };
  el.querySelector('#cats').onclick = e => { const b = e.target.closest('[data-c]'); if (b) escolher(b.dataset.c); };
  el.querySelector('#scan').onclick = async () => { const c = await lerCodigo(); if (c) tratarCodigo(c, 'catalogo'); };
  desenhar();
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
  const info = await buscarProdutoOnline(cod);
  sessionStorage.setItem('rascunhoProduto', JSON.stringify({ codigo: cod, ...(info || {}) }));
  if (!info) toast('Não achei esse código nas bases abertas. Preencha os dados.');
  go(`#/produto-form/novo?ctx=${ctx}&r=1`);
}

// ---------- Produto
let modoUnit = false, periodo = 180;
export function viewProduto(el, id) {
  const p = prod(id);
  if (!p) { el.innerHTML = topoSimples('Produto', '#/catalogo') + `<p class="mudo centro">Produto não encontrado.</p>`; return; }
  const c = cat(p.categoriaId);
  const regs = precosDe(id);
  const porM = ultimosPorMercado(id);
  const tams = [...new Set(regs.map(r => r.tam ?? p.tam))];
  const mudou = !p.granel && tams.length > 1 ? `${num(tams[0], 3)} ${p.un} → ${num(tams[tams.length - 1], 3)} ${p.un}` : '';
  const naLista = S.lista.some(i => i.produtoId === id);
  const ub = unidadeBase(p.granel ? 'kg' : p.un);
  const vizinhos = S.produtos.filter(o => o.id !== id && o.categoriaId === p.categoriaId).slice(0, 10);
  el.style.setProperty('--tom', corDe(p));
  el.innerHTML = `
  <div class="pagina com-nav">
    <div class="volta"><a class="bola" href="#/catalogo" data-voltar aria-label="Voltar">${ICON.voltar}</a><a class="bola" href="#/produto-form/${esc(id)}" aria-label="Editar produto">${ICON.editar}</a></div>
    ${capa(p, 'gcapa')}
    <div class="pad col">
      <div class="col-p">
        <div class="pp"><h1 class="titulo">${esc(p.nome)}</h1>${porM.length ? `<strong>${brl(porM[0].rec.preco)}</strong>` : ''}</div>
        <div class="pp-sub"><span>${esc([p.marca, rotuloTam(p)].filter(Boolean).join(', ') || c?.nome || '')}</span>${porM.length ? `<span>${esc(porM[0].mercado.nome)}</span>` : ''}</div>
        ${mudou ? `<span class="alerta-emb">Embalagem mudou: ${esc(mudou)}</span>` : ''}
        ${p.alvo ? `<span class="mini">${ICON.sino} Preço-alvo: ${brl(p.alvo)}</span>` : ''}
      </div>
      <div class="dois">
        <button class="btn pri" id="lista" ${naLista ? 'disabled' : ''}>${naLista ? 'Já está na lista' : 'Pôr na lista'}</button>
        <button class="btn vidro" id="reg">Registrar preço</button>
      </div>
      ${porM.length ? `<section><h2 class="sec-t">Onde está mais barato</h2>
        ${porM.map((x, i) => `<div class="mcard ${i === 0 && porM.length > 1 ? 'melhor' : ''}">${loja(x.mercado.cor, 36)}
          <span class="row-txt"><b>${esc(x.mercado.nome)}</b>
          <small>${fmtDL(x.rec.data)}${p.granel || p.un === 'un' && (p.tam || 1) == 1 ? '' : ', ' + brl(x.unit) + '/' + ub}${x.rec.promo ? ', promoção' : ''}</small></span>
          <span class="row-dir">${preco(x.rec.preco, p.granel ? '/kg' : '')}${chipPct(x.variacao)}</span></div>`).join('')}
      </section>` : `<p class="mudo">Nenhum preço registrado ainda.</p>`}
      ${blocoTrocas(p)}
      ${regs.length > 1 ? `<section class="cartao">
        <div class="cab-graf"><h2>Histórico</h2>
          ${!p.granel && !(p.un === 'un' && (p.tam || 1) == 1) ? `<div class="seg mini-seg"><button data-u="0" class="${!modoUnit ? 'on' : ''}">Pacote</button><button data-u="1" class="${modoUnit ? 'on' : ''}">Por ${ub}</button></div>` : ''}
        </div>
        <div class="seg periodos">${[[90, '3 meses'], [180, '6 meses'], [365, '1 ano'], [99999, 'Tudo']].map(([d, t]) => `<button data-per="${d}" class="${periodo === d ? 'on' : ''}">${t}</button>`).join('')}</div>
        <svg class="graf" id="graf" role="img" aria-label="Gráfico do preço de ${esc(p.nome)} por mercado"></svg>
        <div class="legenda" id="leg"></div>
        <p class="insight" id="ins"></p>
      </section>` : ''}
      ${regs.length ? `<section><h2 class="sec-t">Registros</h2>${regs.slice().reverse().map(r => `<div class="reg">${loja(merc(r.mercadoId)?.cor, 26)}<span>${fmtDL(r.data)}, ${esc(merc(r.mercadoId)?.nome || 'Mercado apagado')}${r.promo ? ', <em class="tag">promoção</em>' : ''}${!p.granel && r.tam && r.tam !== p.tam ? ', ' + num(r.tam, 3) + ' ' + p.un : ''}</span>${preco(r.preco)}<button class="ib peq" data-rm="${esc(r.id)}" aria-label="Apagar registro">${ICON.lixo}</button></div>`).join('')}</section>` : ''}
    </div>
    ${vizinhos.length ? `<section class="faixa"><h2>Do mesmo corredor</h2><div class="trilho">${vizinhos.map(o => `<a class="disco" href="#/produto/${esc(o.id)}">${capa(o)}<strong>${esc(o.nome)}</strong></a>`).join('')}</div></section>` : ''}
  </div>
  ${navBar('catalogo')}`;

  el.querySelector('#lista').onclick = e => { put('lista', { produtoId: id, qtd: 1, ts: Date.now() }); toast(p.nome + ' na lista'); pulsar(e.currentTarget); };
  el.querySelector('#reg').onclick = () => sheetRegistrarPreco(id);
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (await confirmar({ titulo: 'Apagar este registro de preço?', ok: 'Apagar', perigo: true })) del('precos', b.dataset.rm); });
  el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { modoUnit = b.dataset.u === '1'; viewProduto(el, id); });
  el.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { periodo = Number(b.dataset.per); viewProduto(el, id); });
  const svg = el.querySelector('#graf');
  if (svg) { const ro = new ResizeObserver(() => desenharGrafico(svg, el, p, regs)); ro.observe(svg); }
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
        const data = sh.querySelector('#dt').value || today();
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
  if (!novo && !p.id) { go('#/catalogo'); return; }
  if (novo && qs.get('r')) {
    try {
      const r = JSON.parse(sessionStorage.getItem('rascunhoProduto') || '{}');
      Object.assign(p, { codigo: r.codigo || '', nome: r.nome || p.nome, marca: r.marca || '', tam: r.tam || p.tam, un: r.un || p.un, grupo: r.grupo || '', categoriaId: r.categoriaId || null, granel: !!r.granel, alvo: r.alvo || null });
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
    <div class="dois"><label class="btn ia" style="grid-column: 1 / -1">${ICON.camera} Identificar pela foto<input type="file" accept="image/*" capture="environment" hidden data-ia></label></div>
    <label class="link-btn" style="align-self:center;margin-top:-10px">ou usar uma foto da galeria<input type="file" accept="image/*" hidden data-ia></label>
    <div class="foto-area" id="fa">${p.foto ? `<img src="${esc(p.foto)}" alt="Foto do produto">` : '<span>Foto do produto</span>'}</div>
    <div class="dois">
      <label class="btn verde">${ICON.camera} Tirar foto<input type="file" accept="image/*" capture="environment" hidden data-foto></label>
      <label class="btn contorno">${ICON.imagem} Galeria<input type="file" accept="image/*" hidden data-foto></label>
      <button type="button" class="btn claro" id="fcod">${ICON.codigo} Pelo código</button>
      <button type="button" class="btn claro" id="fweb">${ICON.web} Na web</button>
    </div>
    ${p.foto ? `<button type="button" class="link-btn" id="semfoto">Tirar a foto</button>` : ''}
    <label class="fld">Nome<input name="nome" required value="${esc(p.nome)}" placeholder="Ex.: Café torrado e moído"></label>
    <label class="fld">Marca<input name="marca" value="${esc(p.marca || '')}" placeholder="Opcional"></label>
    <label class="fld">Nome na lista (qualquer marca)<input name="grupo" value="${esc(p.grupo || '')}" placeholder="Ex.: Café"><small>Agrupa marcas diferentes do mesmo item.</small></label>
    <div class="fld"><span>Categoria</span><div class="chips wrap" id="cats">${cats.map(c => `<button type="button" class="chip ${c.id === p.categoriaId ? 'on' : ''}" data-c="${esc(c.id)}">${ponto(c.cor, 'qd')}${esc(c.nome)}</button>`).join('')}</div></div>
    <div class="fld"><span>Embalagem</span>
      <div class="emb" id="emb" ${p.granel ? 'hidden' : ''}><input name="tam" inputmode="decimal" value="${esc(num(p.tam, 3))}" aria-label="Tamanho da embalagem">
        <div class="seg">${UNIDADES.map(u => `<button type="button" data-un="${u}" class="${u === p.un ? 'on' : ''}">${u}</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" name="granel" ${p.granel ? 'checked' : ''}> <span>Vendido a granel (preço por kg)</span></label>
    </div>
    <label class="fld">Código de barras<span class="com-btn"><input name="codigo" inputmode="numeric" value="${esc(p.codigo || '')}" placeholder="Opcional"><button type="button" class="ib verde" id="lcod" aria-label="Ler código">${ICON.codigo}</button></span></label>
    <label class="fld">Preço-alvo<span class="com-btn"><span class="pre">R$</span><input name="alvo" inputmode="decimal" value="${p.alvo ? esc(num(p.alvo, 2)) : ''}" placeholder="Opcional: avisa quando estiver abaixo"></span></label>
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
  aquecer();
  el.querySelectorAll('[data-ia]').forEach(i => i.onchange = async () => {
    const file = i.files[0]; if (!file) return; i.value = '';
    let grande;
    try { grande = await comprimirImagem(file, 640, 0.75); p.foto = p._minha = await comprimirImagem(file); }
    catch { toast('Não consegui abrir essa foto'); return; }
    fa.innerHTML = `<img src="${esc(p.foto)}" alt=""><span class="status-ia">Identificando o produto…</span>`;
    const t0 = Date.now(), seg = () => Math.round((Date.now() - t0) / 1000);
    const relogio = setInterval(() => { const st = fa.querySelector('.status-ia'); if (st && st.dataset.fase !== 'foto') st.textContent = `Identificando o produto… ${seg()}s`; }, 1000);
    try {
      const r = await identificarProduto(grande, cats.map(c => c.nome));
      clearInterval(relogio);
      if (r.confianca === 'baixa') toast('Não tive certeza do que é. Confira os campos.');
      if (r.nome) f.nome.value = r.nome.replace(/^./, c => c.toUpperCase());
      if (r.marca) f.marca.value = r.marca;
      if (r.nomeGenerico && !f.grupo.value) f.grupo.value = r.nomeGenerico;
      const c = cats.find(x => x.nome === r.categoria); if (c) { p.categoriaId = c.id; marcarCat(c.id); }
      if (r.granel) { f.granel.checked = true; el.querySelector('#emb').hidden = true; }
      else if (r.tamanho) { f.granel.checked = false; el.querySelector('#emb').hidden = false; f.tam.value = num(r.tamanho, 3); if (UNIDADES.includes(r.unidade)) { p.un = r.unidade; marcarUn(r.unidade); } }
      const cod = String(r.codigoBarras || '').replace(/\D/g, '');
      if (cod.length >= 8 && !f.codigo.value) f.codigo.value = cod;
      const ex = cod && produtoPorCodigo(cod);
      if (ex && ex.id !== p.id) toast('Atenção: esse código já é do produto ' + ex.nome);
      const st = fa.querySelector('.status-ia'); if (st) { st.dataset.fase = 'foto'; st.textContent = 'Pronto. Procurando uma foto melhor…'; }
      // Código e nome em paralelo, e no máximo 7 s: os campos já estão preenchidos e você pode seguir
      const limite = (pr, ms) => Promise.race([pr.catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
      const porCod = f.codigo.value ? buscarProdutoOnline(f.codigo.value).then(i => i && i.imagem) : Promise.resolve(null);
      const porNome = buscarImagemPorNome(f.nome.value, f.marca.value);
      const url = await limite(porCod.then(u => u || porNome), 7000);
      const blob = url && await limite(baixarImagem(url), 5000);
      if (blob) { p.foto = await comprimirImagem(blob); toast('Produto identificado, com foto da internet'); }
      else toast('Produto identificado. Fiquei com a sua foto.');
      mostrarFoto();
    } catch (e) { clearInterval(relogio); mostrarFoto(); toast(e.message || 'Não consegui identificar'); }
  });
  el.querySelectorAll('[data-foto]').forEach(i => i.onchange = async () => {
    const file = i.files[0]; if (!file) return;
    fa.innerHTML = '<span>Preparando foto…</span>';
    try { p.foto = await comprimirImagem(file); } catch { toast('Não consegui abrir essa imagem'); }
    mostrarFoto();
  });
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
    const un = el.querySelector('[data-un].on')?.dataset.un || p.un;
    localStorage.setItem('rascunhoWeb', JSON.stringify({ quando: Date.now(), id, ctx, campos: { nome: f.nome.value, marca: f.marca.value, grupo: f.grupo.value, categoriaId: p.categoriaId, tam: parseNum(f.tam.value) || 1, un, granel: f.granel.checked, codigo: f.codigo.value, alvo: parseNum(f.alvo.value) } }));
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
    del('produtos', id); toast('Produto apagado'); go('#/catalogo');
  });

  el.querySelector('#salvar').onclick = () => {
    const nome = f.nome.value.trim();
    if (!nome) { toast('Dê um nome ao produto'); f.nome.focus(); return; }
    const granel = f.granel.checked;
    const cod = f.codigo.value.replace(/\D/g, '');
    const ex = cod && produtoPorCodigo(cod);
    if (ex && ex.id !== p.id) { toast('Esse código já é do produto ' + ex.nome); return; }
    const obj = {
      ...(novo ? {} : prod(id)), nome, marca: f.marca.value.trim(), grupo: f.grupo.value.trim(),
      categoriaId: p.categoriaId || cats.find(c => c.nome === 'Outros')?.id || null,
      un: granel ? 'kg' : p.un, tam: granel ? 1 : (parseNum(f.tam.value) || 1), granel, codigo: cod, foto: p.foto || null,
      alvo: parseNum(f.alvo.value) || null, criado: novo ? Date.now() : (prod(id)?.criado || Date.now())
    };
    delete obj._imagemUrl; delete obj._minha;
    const salvo = put('produtos', obj);
    if (mostrarPreco) {
      const pr = parseNum(f.preco?.value);
      if (pr) put('precos', { produtoId: salvo.id, mercadoId: midPreco, preco: pr, data: today(), tam: salvo.tam, un: salvo.un, promo: !!f.promo?.checked, ts: Date.now() });
    }
    if (ctx === 'lista') { put('lista', { produtoId: salvo.id, qtd: 1, ts: Date.now() }); toast(nome + ' na lista'); go('#/lista'); return; }
    if (ctx === 'compra') {
      const c = compraAberta();
      const itemId = qs.get('item') || sessionStorage.getItem('itemCompra');
      sessionStorage.removeItem('itemCompra');
      if (c) {
        let item = itemId && c.itens.find(i => i.id === itemId);
        if (item) { item.produtoId = salvo.id; item.nome = null; }
        else { item = { id: Math.random().toString(36).slice(2, 10), produtoId: salvo.id, nome: null, qtd: 1, preco: null, pego: false, promo: false }; c.itens.push(item); }
        put('compras', c); go('#/compra?preco=' + item.id); return;
      }
    }
    toast('Produto salvo'); go('#/produto/' + salvo.id);
  };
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
