// Telas: Preços (subiu/caiu, mercado mais barato), Compras (histórico), Mais (mercados, categorias, conta, dados).
import { loja, preco } from './arte.js';
import { corDe, figura, selo, fundo } from './capa.js';
import { S, put, del, delMany, putMany, info, temNuvem, exportarTudo, importarTudo, apagarTudo, sair } from './db.js';
import { esc, brl, num, fmtD, fmtDL, today, norm, parseNum, uid, corOk, PALETA_MERCADOS, MESES, MESES_LONGO, baixarArquivo, rotuloTam, ymd, parseYmd } from './util.js';
import { prod, merc, cat, catsOrdenadas, mercadosOrdenados, compraAberta, comprasFechadas, indiceMercados, variacao, precosDe, unitario, abaixoDoAlvo } from './logic.js';
import { ICON, thumb, navBar, abrirSheet, fecharSheet, toast, confirmar, ponto, chipPct, vazio, topoSimples } from './ui.js';

const go = h => { location.hash = h; };

// ---------- Preços
let abaPrecos = 'todos';
export function viewPrecos(el) {
  const ind = indiceMercados();
  const linhas = [];
  for (const p of S.produtos) {
    const v = variacao(p.id); if (!v || !v.last) continue;
    const serie = precosDe(p.id).filter(r => r.mercadoId === v.last.mercadoId && !r.promo).slice(-6).map(r => unitario(r, p));
    linhas.push({ p, v, serie });
  }
  linhas.sort((a, b) => (b.v.last.data.localeCompare(a.v.last.data)) || Math.abs(b.v.pct || 0) - Math.abs(a.v.pct || 0));
  const sub = linhas.filter(l => l.v.pct > 0.05), cai = linhas.filter(l => l.v.pct < -0.05);
  const alvo = linhas.filter(l => abaixoDoAlvo(l.p.id, l.v.last.preco));
  const abas = [['todos', 'Todos', linhas.length], ['sub', 'Subiram', sub.length], ['cai', 'Caíram', cai.length]];
  if (alvo.length) abas.push(['alvo', 'No alvo', alvo.length]);
  const mostrar = abaPrecos === 'sub' ? sub.slice().sort((a, b) => b.v.pct - a.v.pct) : abaPrecos === 'cai' ? cai.slice().sort((a, b) => a.v.pct - b.v.pct) : abaPrecos === 'alvo' ? alvo : linhas;
  const spark = s => { if (s.length < 2) return ''; const lo = Math.min(...s), hi = Math.max(...s), r = hi - lo || 1; return s.map((v, i) => (2 + i * (50 / (s.length - 1))).toFixed(1) + ',' + (23 - (v - lo) / r * 20).toFixed(1)).join(' '); };

  const mexeram = linhas.filter(l => Math.abs(l.v.pct || 0) >= 1).sort((a, b) => Math.abs(b.v.pct) - Math.abs(a.v.pct));
  const topo = abaPrecos === 'alvo' ? null : abaPrecos === 'todos' ? mexeram[0] : mostrar[0];
  el.style.setProperty('--tom', abaPrecos === 'cai' ? '#14764A' : '#AE1A22');
  el.innerHTML = `
  <header class="band">
    <div class="band-l1"><h1>Preços</h1></div>
    ${linhas.length ? `<div class="seg abas">${abas.map(([k, t, n]) => `<button data-aba="${k}" class="${abaPrecos === k ? 'on' : ''}" ${n ? '' : 'disabled'}>${t}</button>`).join('')}</div>` : ''}
  </header>
  <div class="conteudo com-nav">
    ${linhas.length ? `${topo ? `<a class="top1" style="--c:${fundo(corDe(topo.p))}" href="#/produto/${esc(topo.p.id)}">${figura(topo.p)}<b>${selo(topo.v.pct)}</b><strong>${esc(topo.p.nome)}</strong><small>${brl(topo.v.last.preco)}, era ${num(topo.v.prev.preco, 2)}</small></a>` : ''}
      ${ind.lista.length >= 2 && abaPrecos === 'todos' ? `<section class="ranking"><h2 class="sec-t">Mercado mais barato</h2>${ind.lista.map((x, i) => `<div class="lj">${loja(x.mercado.cor, 42)}<span>${esc(x.mercado.nome)}</span><b>${i ? '+' + x.pct.toFixed(1).replace('.', ',') + '%' : 'menor preço'}</b></div>`).join('')}</section><h2 class="sec-t">Todos os preços</h2>` : ''}
      ${ind.lista.length < 2 && abaPrecos === 'todos' ? '<p class="band-nota">Compre o mesmo produto em dois mercados para ver qual sai mais barato.</p>' : ''}
      ${mostrar.filter(l => l !== topo).map(({ p, v, serie }) => `<a class="row" href="#/produto/${esc(p.id)}">${thumb(p)}<span class="row-txt"><b>${esc(p.nome)}</b><small>${esc(merc(v.last.mercadoId)?.nome || '')}, ${fmtD(v.last.data)}</small></span>
        ${serie.length > 1 ? `<svg class="spark" viewBox="-3 -3 60 32" aria-hidden="true"><polyline pathLength="1" points="${spark(serie)}" class="${v.pct > 0.05 ? 'subiu' : v.pct < -0.05 ? 'caiu' : 'igual'}"/></svg>` : ''}
        <span class="row-dir">${preco(v.last.preco)}${v.pct != null ? chipPct(v.pct) : '<span class="pct novo">novo</span>'}</span></a>`).join('')}`
      : vazio('Sem histórico ainda', 'Depois de registrar o mesmo produto duas vezes no mesmo mercado, a variação aparece aqui.')}
  </div>
  ${navBar('precos')}`;
  el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { abaPrecos = b.dataset.aba; viewPrecos(el); });
}

// ---------- Compras
export function viewCompras(el) {
  const fechadas = comprasFechadas();
  const totalDe = c => c.total ?? c.itens.reduce((s, i) => s + (i.preco || 0) * (Number(i.qtd) || 1), 0);
  const porMes = new Map();
  for (const c of fechadas) { const k = c.data.slice(0, 7); if (!porMes.has(k)) porMes.set(k, []); porMes.get(k).push(c); }
  const hoje = parseYmd(today());
  const meses = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1); const k = ymd(d).slice(0, 7); meses.push({ k, nome: MESES[d.getMonth()], v: (porMes.get(k) || []).reduce((s, c) => s + totalDe(c), 0) }); }
  const max = Math.max(1, ...meses.map(m => m.v));
  // Em destaque, o mês mais recente que tem compra
  const foco = [...porMes.keys()][0], doMes = foco ? porMes.get(foco) : [], totMes = doMes.reduce((s, c) => s + totalDe(c), 0);
  const antes = meses[meses.findIndex(m => m.k === foco) - 1];
  const gasto = new Map(), setor = new Map();
  for (const c of doMes) for (const i of c.itens) { const p = i.produtoId && prod(i.produtoId); if (!p || !i.preco) continue; const v = i.preco * (Number(i.qtd) || 1); gasto.set(p, (gasto.get(p) || 0) + v); const k = cat(p.categoriaId); if (k) setor.set(k, (setor.get(k) || 0) + v); }
  const top = [...gasto.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), maior = [...setor.entries()].sort((a, b) => b[1] - a[1])[0];
  const nomeMes = k => MESES_LONGO[Number(k.slice(5)) - 1].toLowerCase();
  const PODIO = ['#B31C25', '#D98324', '#1F7F50', '#A88F3C', '#2F7F86'];
  el.innerHTML = `
  <header class="band">
    <div class="band-l1"><h1>${foco ? `${doMes.length === 1 ? 'Sua compra' : 'Suas ' + doMes.length + ' compras'} de ${nomeMes(foco)}` : 'Compras'}</h1></div>
    ${foco ? `<div><strong class="kpi">${preco(totMes)}</strong>${antes?.v ? `<span class="band-sub">${brl(Math.abs(totMes - antes.v))} ${totMes <= antes.v ? 'a menos' : 'a mais'} que ${nomeMes(antes.k)}</span>` : ''}</div>` : ''}
    ${top.length > 2 ? `<div class="podio">${top.map(([p, v], i) => `<a href="#/produto/${esc(p.id)}" style="--c:${fundo(PODIO[i])};--i:${top.length - i};height:${Math.round(92 + v / top[0][1] * 130)}px">${figura(p)}<span>${esc(p.nome)}</span><b>${Math.round(v)}</b></a>`).join('')}</div>` : ''}
    ${maior && totMes ? `<p class="frase">De cada R$&nbsp;100, R$&nbsp;${Math.round(maior[1] / totMes * 100)} foram em ${esc(maior[0].nome.toLowerCase())}.</p>` : ''}
    ${meses.filter(m => m.v).length > 1 ? `<div class="colunas">${meses.map(m => `<div class="coluna"><small>${m.v ? Math.round(m.v) : ''}</small><i style="height:${26 + Math.round(m.v / max * 92)}px" class="${m.k === foco ? 'atual' : ''}"><b>${m.nome}</b></i></div>`).join('')}</div>` : ''}
  </header>
  <div class="conteudo com-nav">
    ${fechadas.length ? [...porMes.entries()].map(([k, cs]) => { const [y, mm] = k.split('-'); return `<h2 class="sec-t entre"><span>${MESES_LONGO[Number(mm) - 1]} ${y}</span><span>${brl(cs.reduce((s, c) => s + totalDe(c), 0))}</span></h2>
      ${cs.map(c => { const m = merc(c.mercadoId); const [, , d] = c.data.split('-'); return `<a class="row" href="#/compra/${esc(c.id)}"><span class="dia"><b>${d}</b><small>${MESES[Number(mm) - 1]}</small></span><span class="row-txt"><b>${esc(m?.nome || 'Mercado apagado')}</b><small>${c.itens.length} ${c.itens.length === 1 ? 'item' : 'itens'}</small></span><span class="valor">${preco(totalDe(c))}</span></a>`; }).join('')}`; }).join('')
      : vazio('Nenhuma compra salva', 'Para lançar compras antigas, use Começar compra e escolha “Outra” data, ou importe uma planilha em Mais.')}
  </div>
  ${navBar('compras')}`;
}

// ---------- Mais
export function viewMais(el) {
  const ms = mercadosOrdenados(), cs = catsOrdenadas();
  const qtdCompras = id => S.compras.filter(c => c.mercadoId === id && c.status !== 'aberta').length;
  const nuvem = info.modo === 'nuvem';
  el.innerHTML = `
  ${topoSimples('Ajustes', '#/inicio')}
  <div class="pagina com-nav"><div class="pad col">
    <section><h2 class="sec-t">Mercados</h2><div class="lista-card">
      ${ms.map(m => `<button class="lc-row" data-m="${esc(m.id)}">${loja(m.cor, 40)}<span class="row-txt"><b>${esc(m.nome)}</b><small>${qtdCompras(m.id)} ${qtdCompras(m.id) === 1 ? 'compra' : 'compras'}</small></span>${ICON.seta}</button>`).join('')}
      <button class="lc-row acao" data-m="novo">${ICON.mais1}<b>Adicionar mercado</b></button></div></section>
    <section><h2 class="sec-t">Categorias</h2><div class="chips wrap">
      ${cs.map(c => `<button class="chip claro" data-c="${esc(c.id)}">${ponto(c.cor, 'qd')}${esc(c.nome)}</button>`).join('')}
      <button class="chip tracejado" data-c="novo">+ Nova</button></div></section>
    <section><h2 class="sec-t">Conta</h2><div class="col-p">
      ${nuvem ? `<div class="conta">${info.usuario?.foto ? `<img src="${esc(info.usuario.foto)}" alt="" referrerpolicy="no-referrer">` : `<span class="av">${esc((info.usuario?.nome || 'G')[0])}</span>`}<span class="row-txt"><b>${esc(info.usuario?.nome || 'Conta Google')}</b><small>${esc(info.usuario?.email || '')}</small></span></div>
        <div class="status ok">${ICON.nuvem} <span>Salvo na nuvem</span></div>
        <button class="btn contorno" id="sair">Sair da conta</button>`
      : `<div class="status aviso">${ICON.nuvem} <span>${temNuvem() ? 'Entre com Google para salvar na nuvem.' : 'Modo local: os dados ficam só neste aparelho até a conta online ser ligada.'}</span></div>`}
    </div></section>
    <section><h2 class="sec-t">Dados</h2><div class="lista-card">
      <button class="lc-row" id="imp">${ICON.compras}<span class="row-txt"><b>Importar compras antigas</b><small>planilha (CSV) de outro app</small></span>${ICON.seta}</button>
      <button class="lc-row" id="csv">${ICON.precos}<span class="row-txt"><b>Exportar planilha</b><small>todos os preços, para Excel ou Sheets</small></span>${ICON.seta}</button>
      <button class="lc-row" id="bkp">${ICON.nuvem}<span class="row-txt"><b>Backup completo</b><small>salvar ou restaurar um arquivo</small></span>${ICON.seta}</button>
    </div></section>
    <button class="btn perigo-txt" id="apagar">Apagar todos os dados</button>
    <p class="mini centro">Carrinho, versão 3.0</p>
  </div></div>
  ${navBar('inicio')}`;
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => sheetMercado(b.dataset.m === 'novo' ? null : b.dataset.m, () => viewMais(el)));
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => sheetCategoria(b.dataset.c === 'novo' ? null : b.dataset.c));
  el.querySelector('#sair')?.addEventListener('click', async () => { if (await confirmar({ titulo: 'Sair da conta?', texto: 'Seus dados continuam salvos na nuvem.', ok: 'Sair' })) { await sair(); location.reload(); } });
  el.querySelector('#csv').onclick = exportarCSV;
  el.querySelector('#bkp').onclick = sheetBackup;
  el.querySelector('#imp').onclick = sheetImportar;
  el.querySelector('#apagar').onclick = async () => {
    if (!await confirmar({ titulo: 'Apagar todos os dados?', texto: 'Mercados, produtos, preços, lista e compras serão apagados' + (nuvem ? ' da nuvem também' : '') + '. Isso não tem volta.', ok: 'Apagar tudo', perigo: true })) return;
    if (!await confirmar({ titulo: 'Tem certeza mesmo?', texto: 'Faça um backup antes se tiver dúvida.', ok: 'Sim, apagar', perigo: true })) return;
    await apagarTudo(); toast('Dados apagados'); go('#/lista');
  };
}
export const viewMercados = el => viewMais(el);

export function sheetMercado(id, depois) {
  const m = id ? merc(id) : { nome: '', cor: PALETA_MERCADOS[S.mercados.length % PALETA_MERCADOS.length] };
  let cor = m.cor;
  abrirSheet(`<h2>${id ? 'Editar mercado' : 'Novo mercado'}</h2>
    <label class="fld">Nome<input id="nm" value="${esc(m.nome)}" placeholder="Ex.: Atacadão do bairro"></label>
    <div class="fld"><span>Cor</span><div class="cores">${PALETA_MERCADOS.map(c => `<button type="button" class="cor ${c === cor ? 'on' : ''}" data-cor="${c}" style="background:${c}" aria-label="Cor"></button>`).join('')}</div></div>
    <button class="btn verde big" id="ok">Salvar</button>
    ${id ? `<button class="btn perigo-txt" id="rm">${ICON.lixo} Apagar mercado</button>` : ''}`, {
    onMount(sh) {
      sh.querySelector('.cores').onclick = e => { const b = e.target.closest('[data-cor]'); if (!b) return; cor = b.dataset.cor; sh.querySelectorAll('.cor').forEach(x => x.classList.toggle('on', x === b)); };
      sh.querySelector('#ok').onclick = () => { const nome = sh.querySelector('#nm').value.trim(); if (!nome) return toast('Dê um nome'); put('mercados', { ...(id ? merc(id) : { criado: Date.now() }), nome, cor }); fecharSheet(); depois && depois(); };
      sh.querySelector('#rm')?.addEventListener('click', async () => {
        const nPrec = S.precos.filter(r => r.mercadoId === id).length, nComp = S.compras.filter(c => c.mercadoId === id).length;
        fecharSheet();
        if (!await confirmar({ titulo: 'Apagar ' + m.nome + '?', texto: nPrec || nComp ? `Também serão apagados ${nComp} compras e ${nPrec} preços registrados nele.` : '', ok: 'Apagar', perigo: true })) return;
        await delMany('precos', S.precos.filter(r => r.mercadoId === id).map(r => r.id));
        await delMany('compras', S.compras.filter(c => c.mercadoId === id).map(c => c.id));
        del('mercados', id); toast('Mercado apagado'); depois && depois();
      });
      if (!id) setTimeout(() => sh.querySelector('#nm').focus(), 200);
    }
  });
}

function sheetCategoria(id) {
  const c = id ? cat(id) : { nome: '', cor: '#8C8C7A' };
  let cor = c.cor;
  const cores = ['#5E8C3A', '#D5511F', '#B8962E', '#E69033', '#B5523B', '#4E7A8A', '#4E7FA6', '#8C6BA8', '#8A6A4A', '#C2577E', '#8C8C7A'];
  abrirSheet(`<h2>${id ? 'Editar categoria' : 'Nova categoria'}</h2>
    <label class="fld">Nome<input id="nm" value="${esc(c.nome)}"></label>
    <div class="fld"><span>Cor</span><div class="cores">${cores.map(x => `<button type="button" class="cor ${x === cor ? 'on' : ''}" data-cor="${x}" style="background:${x}" aria-label="Cor"></button>`).join('')}</div></div>
    <button class="btn verde big" id="ok">Salvar</button>
    ${id ? `<button class="btn perigo-txt" id="rm">${ICON.lixo} Apagar categoria</button>` : ''}`, {
    onMount(sh) {
      sh.querySelector('.cores').onclick = e => { const b = e.target.closest('[data-cor]'); if (!b) return; cor = b.dataset.cor; sh.querySelectorAll('.cor').forEach(x => x.classList.toggle('on', x === b)); };
      sh.querySelector('#ok').onclick = () => { const nome = sh.querySelector('#nm').value.trim(); if (!nome) return toast('Dê um nome'); put('categorias', { ...(id ? cat(id) : { ordem: S.categorias.length }), nome, cor }); fecharSheet(); };
      sh.querySelector('#rm')?.addEventListener('click', async () => {
        const n = S.produtos.filter(p => p.categoriaId === id).length;
        fecharSheet();
        if (!await confirmar({ titulo: 'Apagar ' + c.nome + '?', texto: n ? `${n} produtos ficarão sem categoria.` : '', ok: 'Apagar', perigo: true })) return;
        S.produtos.filter(p => p.categoriaId === id).forEach(p => put('produtos', { ...p, categoriaId: null }));
        del('categorias', id);
      });
    }
  });
}

// ---------- Planilha e backup
function exportarCSV() {
  const linhas = [['data', 'mercado', 'produto', 'marca', 'embalagem', 'categoria', 'preco', 'preco_por_unidade', 'promocao']];
  const regs = S.precos.slice().sort((a, b) => a.data.localeCompare(b.data));
  for (const r of regs) {
    const p = prod(r.produtoId); if (!p) continue;
    linhas.push([fmtDL(r.data).replace(/(\d\d)\/(\d\d)\/(\d\d)/, '$1/$2/20$3'), merc(r.mercadoId)?.nome || '', p.nome, p.marca || '', p.granel ? 'granel (kg)' : num(r.tam ?? p.tam, 3) + ' ' + p.un, cat(p.categoriaId)?.nome || '', num(r.preco, 2), num(unitario(r, p), 2), r.promo ? 'sim' : '']);
  }
  const csv = '\ufeff' + linhas.map(l => l.map(v => /[;"\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(';')).join('\r\n');
  baixarArquivo(`carrinho-precos-${today()}.csv`, csv, 'text/csv;charset=utf-8');
  toast('Planilha gerada');
}

function sheetBackup() {
  abrirSheet(`<h2>Backup completo</h2><p class="mini">Um arquivo com tudo: mercados, produtos com fotos, preços, lista e compras.</p>
    <button class="btn verde big" id="exp">Salvar backup</button>
    <label class="btn contorno">Restaurar de um arquivo<input type="file" accept="application/json,.json" hidden id="arq"></label>`, {
    onMount(sh) {
      sh.querySelector('#exp').onclick = () => { baixarArquivo(`carrinho-backup-${today()}.json`, JSON.stringify(exportarTudo()), 'application/json'); toast('Backup salvo'); };
      sh.querySelector('#arq').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const obj = JSON.parse(await f.text());
          fecharSheet();
          const sub = await confirmar({ titulo: 'Restaurar backup?', texto: 'Substituir: apaga o que está no app e coloca o backup. Cancelar: não muda nada.', ok: 'Substituir' });
          if (!sub) return;
          await importarTudo(obj, true); toast('Backup restaurado');
        } catch (err) { toast('Arquivo inválido: ' + err.message); }
      };
    }
  });
}

// Importa CSV de outro app: data; mercado; produto; preço; quantidade; marca; embalagem; categoria
const COLS_IMP = { data: ['data', 'date', 'dia'], mercado: ['mercado', 'loja', 'store', 'supermercado', 'local'], produto: ['produto', 'item', 'nome', 'descricao', 'product'], preco: ['preco', 'valor', 'price', 'preco unitario', 'valor unitario'], qtd: ['quantidade', 'qtd', 'qtde', 'quant', 'qty'], marca: ['marca', 'brand'], emb: ['embalagem', 'tamanho', 'peso', 'volume'], categoria: ['categoria', 'category', 'secao'], total: ['total', 'valor total', 'subtotal'] };

export function lerCSV(texto) {
  texto = texto.replace(/^\ufeff/, '');
  const prim = texto.split(/\r?\n/)[0] || '';
  const sep = (prim.match(/;/g) || []).length >= (prim.match(/,/g) || []).length ? ';' : (prim.includes('\t') ? '\t' : ',');
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) { if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (ch === '"') aspas = false; else campo += ch; }
    else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texto[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else campo += ch;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter(l => l.some(c => c.trim()));
}

function dataCSV(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return null;
}

export function prepararImportacao(linhas) {
  const cab = linhas[0].map(h => norm(h).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim());
  const col = {};
  for (const [k, nomes] of Object.entries(COLS_IMP)) { const i = cab.findIndex(h => nomes.includes(h)); if (i < 0) { const j = cab.findIndex(h => nomes.some(n => h.startsWith(n))); if (j >= 0) col[k] = j; } else col[k] = i; }
  const faltam = ['data', 'mercado', 'produto'].filter(k => col[k] == null);
  if (col.preco == null && col.total == null) faltam.push('preco');
  const regs = [];
  for (const l of linhas.slice(1)) {
    const data = dataCSV(l[col.data]); const mercado = (l[col.mercado] || '').trim(); const produto = (l[col.produto] || '').trim();
    const qtd = parseNum(l[col.qtd]) || 1;
    let preco = col.preco != null ? parseNum(l[col.preco]) : null;
    if (preco == null && col.total != null) { const t = parseNum(l[col.total]); if (t != null) preco = t / qtd; }
    if (!data || !mercado || !produto || preco == null) continue;
    regs.push({ data, mercado, produto, preco, qtd, marca: (l[col.marca] || '').trim(), emb: (l[col.emb] || '').trim(), categoria: (l[col.categoria] || '').trim() });
  }
  return { col, faltam, regs };
}

export async function aplicarImportacao(regs) {
  const mapaM = new Map(S.mercados.map(m => [norm(m.nome), m]));
  const mapaC = new Map(S.categorias.map(c => [norm(c.nome), c]));
  const chaveP = (nome, marca, tam, un) => norm(nome) + '|' + norm(marca) + '|' + (tam || '') + (un || '');
  const mapaP = new Map(S.produtos.map(p => [chaveP(p.nome, p.marca, p.tam, p.un), p]));
  const novosM = [], novosP = [], precos = [], compras = new Map();
  for (const r of regs) {
    let m = mapaM.get(norm(r.mercado));
    if (!m) { m = { id: uid(), nome: r.mercado, cor: PALETA_MERCADOS[(S.mercados.length + novosM.length) % PALETA_MERCADOS.length], criado: Date.now() }; mapaM.set(norm(r.mercado), m); novosM.push(m); }
    let tam = 1, un = 'un', granel = false;
    const em = norm(r.emb).replace(',', '.').match(/([\d.]+)\s*(kg|g|ml|l|un)\b/);
    if (em) { tam = parseFloat(em[1]); un = em[2] === 'l' ? 'L' : em[2]; } else if (/granel|kg$/.test(norm(r.emb))) { granel = true; un = 'kg'; }
    const k = chaveP(r.produto, r.marca, tam, un);
    let p = mapaP.get(k);
    if (!p) {
      const c = r.categoria && mapaC.get(norm(r.categoria));
      p = { id: uid(), nome: r.produto, marca: r.marca, grupo: '', categoriaId: c ? c.id : (S.categorias.find(x => x.nome === 'Outros')?.id || null), un, tam, granel, codigo: '', foto: null, alvo: null, criado: Date.now() };
      mapaP.set(k, p); novosP.push(p);
    }
    const ck = r.data + '|' + m.id;
    if (!compras.has(ck)) compras.set(ck, { id: uid(), mercadoId: m.id, data: r.data, status: 'fechada', itens: [], importada: true, ts: Date.now() });
    const comp = compras.get(ck);
    comp.itens.push({ id: uid().slice(-8), produtoId: p.id, nome: null, qtd: r.qtd, preco: r.preco, pego: true, promo: false });
    precos.push({ id: uid(), produtoId: p.id, mercadoId: m.id, preco: r.preco, data: r.data, tam: p.granel ? 1 : p.tam, un: p.un, promo: false, compraId: comp.id, ts: Date.now() + precos.length });
  }
  const cs = [...compras.values()]; cs.forEach(c => c.total = c.itens.reduce((s, i) => s + i.preco * i.qtd, 0));
  if (novosM.length) await putMany('mercados', novosM);
  if (novosP.length) await putMany('produtos', novosP);
  await putMany('compras', cs);
  await putMany('precos', precos);
  return { mercados: novosM.length, produtos: novosP.length, compras: cs.length, precos: precos.length };
}

function sheetImportar() {
  abrirSheet(`<h2>Importar compras antigas</h2>
    <p class="mini">Exporte do outro app uma planilha (CSV) com as colunas <b>data</b>, <b>mercado</b>, <b>produto</b> e <b>preço</b>. Quantidade, marca, embalagem e categoria são opcionais. Cada data + mercado vira uma compra.</p>
    <pre class="exemplo">data;mercado;produto;preco;quantidade;embalagem
05/10/2026;Bom Preço;Arroz tipo 1;27,90;1;5 kg
05/10/2026;Bom Preço;Leite integral;5,39;6;1 L</pre>
    <label class="btn verde big">Escolher arquivo CSV<input type="file" accept=".csv,text/csv,text/plain" hidden id="arq"></label>
    <div id="prev"></div>`, {
    alto: true,
    onMount(sh) {
      sh.querySelector('#arq').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        const { faltam, regs } = prepararImportacao(lerCSV(await f.text()));
        const prev = sh.querySelector('#prev');
        if (faltam.length) { prev.innerHTML = `<p class="aviso-txt">Não achei as colunas: ${faltam.join(', ')}. Renomeie o cabeçalho da planilha e tente de novo.</p>`; return; }
        if (!regs.length) { prev.innerHTML = `<p class="aviso-txt">Nenhuma linha válida encontrada.</p>`; return; }
        const datas = regs.map(r => r.data).sort();
        prev.innerHTML = `<div class="cartao col-p"><b>${regs.length} preços encontrados</b><small>de ${fmtDL(datas[0])} a ${fmtDL(datas[datas.length - 1])} · ${new Set(regs.map(r => r.mercado)).size} mercados · ${new Set(regs.map(r => norm(r.produto))).size} produtos</small></div>
          <button class="btn pri big" id="ok">Importar</button>`;
        sh.querySelector('#ok').onclick = async () => {
          sh.querySelector('#ok').disabled = true; sh.querySelector('#ok').textContent = 'Importando…';
          const r = await aplicarImportacao(regs);
          fecharSheet(); toast(`Importado: ${r.compras} compras, ${r.precos} preços, ${r.produtos} produtos novos`);
        };
      };
    }
  });
}
