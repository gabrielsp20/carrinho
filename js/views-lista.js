// Telas: Lista (o que falta em casa) e Adicionar (busca, sugestões, genéricos).
import { pulsar } from './anim.js';
import { S, put, del } from './db.js';
import { esc, brl, num, fmtD, fmtDataLonga, today, norm, parseNum, rotuloTam } from './util.js';
import { prod, cat, catsOrdenadas, compraAberta, melhorDoItem, categoriaDoItem, buscarProdutos, maisComprados, produtosDoGrupo, grupoDe, merc, ultimoEm, precosDe } from './logic.js';
import { ICON, thumb, thumbItem, navBar, abrirSheet, fecharSheet, toast, vazio, topoSimples, ponto } from './ui.js';
import { lerCodigo } from './scan.js';
import { tratarCodigo } from './views-produto.js';

export const go = h => { location.hash = h; };

function nomeItem(it) { const p = it.produtoId && prod(it.produtoId); return p ? p.nome : it.nome; }

export function viewLista(el) {
  const aberta = compraAberta();
  const itens = S.lista.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const grupos = [];
  const ordem = catsOrdenadas();
  const porCat = new Map();
  for (const it of itens) {
    const c = categoriaDoItem(it) || '_';
    if (!porCat.has(c)) porCat.set(c, []);
    porCat.get(c).push(it);
  }
  for (const c of ordem) if (porCat.has(c.id)) grupos.push({ c, itens: porCat.get(c.id) });
  for (const [k, v] of porCat) if (!ordem.find(c => c.id === k)) grupos.push({ c: { nome: 'Sem categoria', cor: '#8C8C7A' }, itens: v });

  const linha = it => {
    const p = it.produtoId && prod(it.produtoId);
    const b = melhorDoItem(it);
    const granel = p ? p.granel : false;
    const qtd = granel ? num(it.qtd, 3) + ' kg' : num(it.qtd, 0) + (it.qtd == 1 ? ' unidade' : ' unidades');
    const sub = p ? [rotuloTam(p), qtd].filter(Boolean).join(' · ') : qtd;
    return `<button class="row" data-item="${esc(it.id)}">
      ${thumbItem(it, p)}
      <span class="row-txt"><b>${esc(nomeItem(it))}</b><small>${esc(sub)}${!p ? ' · <em class="tag">qualquer marca</em>' : ''}</small></span>
      <span class="row-dir">${b ? `<b>${brl(b.rec.preco)}${b.produto?.granel ? '/kg' : ''}</b><small>${esc(b.mercado.nome.split(' ')[0] === 'Mercado' ? b.mercado.nome.replace('Mercado ', '') : b.mercado.nome)} · ${fmtD(b.rec.data)}</small>` : `<small class="mudo">sem preço</small>`}</span>
    </button>`;
  };

  el.innerHTML = `
  <header class="band">
    <div class="band-l1"><h1>Minha lista</h1><span class="band-data">${esc(fmtDataLonga(today()))}</span></div>
    <span class="band-sub">${itens.length ? itens.length + (itens.length > 1 ? ' itens para comprar' : ' item para comprar') : 'Nada na lista ainda'}</span>
    ${aberta ? `<a class="btn pri big" href="#/compra">${ICON.carrinho} Continuar compra · ${esc(merc(aberta.mercadoId)?.nome || '')}</a>`
      : `<a class="btn pri big" href="#/nova-compra">${ICON.carrinho} Começar compra</a>`}
  </header>
  <div class="conteudo com-nav">
    ${itens.length ? grupos.map(g => `<section class="grupo"><h2 class="grupo-t">${ponto(g.c.cor, 'qd')}${esc(g.c.nome)} <span>${g.itens.length}</span></h2>${g.itens.map(linha).join('')}</section>`).join('')
      : vazio('Lista vazia', 'Anote aqui o que está faltando em casa.', `<a class="btn verde" href="#/adicionar/lista">${ICON.mais1} Adicionar item</a>`)}
  </div>
  <a class="fab" href="#/adicionar/lista" aria-label="Adicionar item">${ICON.mais1}</a>
  ${navBar('lista')}`;

  el.querySelectorAll('[data-item]').forEach(b => b.onclick = () => sheetItemLista(b.dataset.item));
}

function sheetItemLista(id) {
  const it = S.lista.find(x => x.id === id); if (!it) return;
  const p = it.produtoId && prod(it.produtoId);
  const granel = p && p.granel;
  const alternativas = !p ? produtosDoGrupo(it.nome) : [];
  abrirSheet(`
    <div class="sh-cab">${thumbItem(it, p)}<div><h2>${esc(nomeItem(it))}</h2><small>${p ? esc(rotuloTam(p)) : 'qualquer marca'}</small></div></div>
    <div class="linha-campo"><span>Quantidade</span>
      ${granel ? `<label class="campo-peq"><input id="q" inputmode="decimal" value="${esc(num(it.qtd, 3))}" aria-label="Peso em kg"> kg</label>`
      : `<div class="stepper"><button class="ib" data-d="-1" aria-label="Diminuir">−</button><b id="qv">${num(it.qtd, 0)}</b><button class="ib" data-d="1" aria-label="Aumentar">+</button></div>`}
    </div>
    ${alternativas.length ? `<p class="mini">Você já comprou ${alternativas.length > 1 ? 'estes' : 'este'}: ${alternativas.slice(0, 3).map(a => esc(a.nome + (a.marca ? ' ' + a.marca : ''))).join(', ')}</p>` : ''}
    <div class="acoes">
      ${p ? `<a class="btn contorno" href="#/produto/${esc(p.id)}">Ver produto</a>` : ''}
      <button class="btn perigo-txt" id="rm">${ICON.lixo} Tirar da lista</button>
    </div>
    <button class="btn verde big" data-fechar>Pronto</button>`, {
    onMount(sh) {
      let q = Number(it.qtd) || 1;
      sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { q = Math.max(1, q + Number(b.dataset.d)); sh.querySelector('#qv').textContent = q; put('lista', { ...it, qtd: q }); });
      const inp = sh.querySelector('#q'); if (inp) inp.onchange = () => { const v = parseNum(inp.value); if (v > 0) put('lista', { ...it, qtd: v }); };
      sh.querySelector('#rm').onclick = () => { del('lista', it.id); fecharSheet(); toast('Tirado da lista'); };
    }
  });
}

// ---------- Adicionar (contexto: lista ou compra)
let ultimaBusca = '';
export function viewAdicionar(el, ctx) {
  const naCompra = ctx === 'compra';
  const compra = naCompra && compraAberta();
  if (naCompra && !compra) { go('#/lista'); return; }
  el.innerHTML = `
  ${topoSimples(naCompra ? 'Pegar no mercado' : 'Adicionar à lista', naCompra ? '#/compra' : '#/lista')}
  <div class="busca-linha">
    <label class="busca">${ICON.busca}<span class="sr">Buscar produto</span><input id="q" placeholder="Buscar ou escrever item…" autocomplete="off" enterkeyhint="done" value="${esc(ultimaBusca)}"></label>
    <button class="ib verde" id="scan" aria-label="Ler código de barras">${ICON.codigo}</button>
  </div>
  <div class="conteudo" id="res"></div>
  <div class="rodape"><a class="btn pri big" href="${naCompra ? '#/compra' : '#/lista'}" id="pronto">Pronto</a></div>`;

  const inp = el.querySelector('#q'), res = el.querySelector('#res');
  const jaTem = p => naCompra ? compra.itens.some(i => i.produtoId === p.id) : S.lista.some(i => i.produtoId === p.id);

  const desenhar = () => {
    const q = inp.value.trim(); ultimaBusca = q;
    const achados = q ? buscarProdutos(q) : maisComprados(14);
    const grupos = new Map();
    for (const p of (q ? S.produtos.filter(p => norm(grupoDe(p)).includes(norm(q))) : [])) grupos.set(norm(grupoDe(p)), grupoDe(p));
    const genericos = [...grupos.values()].filter(g => produtosDoGrupo(g).length > 1);
    const exato = q && S.produtos.some(p => norm(p.nome) === norm(q) || norm(grupoDe(p)) === norm(q));
    res.innerHTML = `
      ${genericos.length && !naCompra ? `<h2 class="sec-t">Qualquer marca</h2>${genericos.map(g => `<div class="row"><span class="th ph">${esc(g.slice(0, 2).toUpperCase())}</span><span class="row-txt"><b>${esc(g)}</b><small>${produtosDoGrupo(g).length} produtos · você escolhe no mercado</small></span><button class="add" data-gen="${esc(g)}" aria-label="Pôr ${esc(g)} na lista">+</button></div>`).join('')}` : ''}
      <h2 class="sec-t">${q ? 'Do seu catálogo' : (achados.length ? 'Mais comprados' : '')}</h2>
      ${achados.map(p => {
        const u = precosDe(p.id).at(-1);
        const tem = jaTem(p);
        return `<div class="row"><a class="row-link" href="#/produto/${esc(p.id)}">${thumb(p)}<span class="row-txt"><b>${esc(p.nome)}${p.marca ? ' <span class="marca">' + esc(p.marca) + '</span>' : ''}</b><small>${esc(rotuloTam(p))}${u ? ' · últ. ' + brl(u.preco) + ' · ' + esc(merc(u.mercadoId)?.nome || '') : ''}</small></span></a>
        <button class="add ${tem ? 'on' : ''}" data-p="${esc(p.id)}" aria-label="${tem ? 'Já adicionado' : 'Adicionar ' + esc(p.nome)}">${tem ? (naCompra ? 'No carrinho' : 'Na lista') : '+'}</button></div>`;
      }).join('')}
      ${q && !exato ? `<button class="row novo-gen" data-novo="${esc(q)}">${ICON.mais1}<span class="row-txt"><b>${naCompra ? 'Pegar' : 'Anotar'} “${esc(q)}”</b><small>${naCompra ? 'sem cadastrar produto agora' : 'qualquer marca, você define no mercado'}</small></span></button>` : ''}
      <a class="row tracejado" href="#/produto-form/novo?ctx=${naCompra ? 'compra' : 'lista'}&nome=${encodeURIComponent(q)}">${ICON.mais1}<span class="row-txt"><b>Cadastrar produto${q ? ' “' + esc(q) + '”' : ''}</b><small>com foto, embalagem e código de barras</small></span></a>`;

    res.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      const p = prod(b.dataset.p); if (!p) return;
      if (naCompra) { adicionarNaCompra(p.id, null); return; }
      const ex = S.lista.find(i => i.produtoId === p.id);
      if (ex) { del('lista', ex.id); toast('Tirado da lista'); }
      else { put('lista', { produtoId: p.id, qtd: 1, ts: Date.now() }); toast(p.nome + ' na lista'); }
      desenhar();
      pulsar(res.querySelector(`[data-p="${CSS.escape(p.id)}"]`));
    });
    res.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => {
      const g = b.dataset.gen; const p0 = produtosDoGrupo(g)[0];
      put('lista', { nome: g, categoriaId: p0?.categoriaId || null, qtd: 1, ts: Date.now() }); toast(g + ' na lista');
      inp.value = ''; desenhar(); inp.focus();
    });
    res.querySelectorAll('[data-novo]').forEach(b => b.onclick = () => {
      const nome = b.dataset.novo.replace(/^./, c => c.toUpperCase());
      if (naCompra) { adicionarNaCompra(null, nome); return; }
      escolherCategoria(nome, catId => { put('lista', { nome, categoriaId: catId, qtd: 1, ts: Date.now() }); toast(nome + ' na lista'); inp.value = ''; desenhar(); inp.focus(); });
    });
  };

  function adicionarNaCompra(pid, nome) {
    const c = compraAberta(); if (!c) return;
    const item = { id: Math.random().toString(36).slice(2, 10), produtoId: pid, nome: pid ? null : nome, qtd: 1, preco: null, pego: false, promo: false };
    c.itens.push(item); put('compras', c);
    ultimaBusca = '';
    go('#/compra?preco=' + item.id);
  }

  inp.oninput = desenhar;
  el.querySelector('#scan').onclick = async () => {
    const cod = await lerCodigo(); if (!cod) return;
    tratarCodigo(cod, naCompra ? 'compra' : 'lista', { adicionarNaCompra });
  };
  desenhar();
  if (!ultimaBusca) setTimeout(() => inp.focus(), 250);
}


export function escolherCategoria(nome, cb) {
  const cats = catsOrdenadas();
  abrirSheet(`<h2>Categoria de “${esc(nome)}”</h2><div class="chips wrap">${cats.map(c => `<button class="chip" data-c="${esc(c.id)}">${ponto(c.cor, 'qd')}${esc(c.nome)}</button>`).join('')}</div>`, {
    onMount(sh) { sh.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { fecharSheet(); cb(b.dataset.c); }); }
  });
}
