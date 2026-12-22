// Início: destaques em tela cheia, mercados e fileiras de capas, tudo tirado dos seus dados.
import { S, put } from './db.js';
import { esc, brl, fmtDL, num } from './util.js';
import { prod, merc, cat, compraAberta, comprasFechadas, variacao, maisComprados, mercadosOrdenados, abaixoDoAlvo, precosDe } from './logic.js';
import { ICON, navBar, toast } from './ui.js';
import { capa, figura, corDe, selo, fundo } from './capa.js';
import { carrinho, raios, loja, imagensDe } from './arte.js';
import { ilustracaoDe } from './ilustracoes.js';
import { pulsar } from './anim.js';

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const valor = i => (i.preco || 0) * (Number(i.qtd) || 1);
let timer = null, ultimo = 0;

// Escolhe o que vale destaque hoje, do mais útil para o menos
function destaques(varia, ultima) {
  const out = [], usados = new Set();
  const por = (p, t, s) => { if (p && !usados.has(p.id) && out.length < 4) { usados.add(p.id); out.push({ p, t, s }); } };
  const alvo = S.produtos.map(p => ({ p, r: precosDe(p.id).at(-1) })).find(x => x.r && abaixoDoAlvo(x.p.id, x.r.preco));
  if (alvo) por(alvo.p, alvo.p.nome + ' no preço', `${brl(alvo.r.preco)} no ${merc(alvo.r.mercadoId)?.nome || 'mercado'}, dentro do seu alvo`);
  const sobe = varia.filter(x => x.pct >= 1).sort((a, b) => b.pct - a.pct)[0], cai = varia.filter(x => x.pct <= -1).sort((a, b) => a.pct - b.pct)[0];
  for (const x of [sobe, cai]) if (x) por(x.p, `${x.p.nome} ${x.pct > 0 ? 'subiu' : 'caiu'} ${Math.abs(x.pct).toFixed(0)}%`, `De ${num2(x.prev.preco)} para ${num2(x.last.preco)} no ${merc(x.last.mercadoId)?.nome || 'mercado'}`);
  if (ultima) {
    const its = ultima.itens.filter(i => i.produtoId && prod(i.produtoId) && i.preco != null), [caro, caro2] = its.slice().sort((a, b) => valor(b) - valor(a));
    if (caro) por(prod(caro.produtoId), `${prod(caro.produtoId).nome} pesou mais`, `${brl(valor(caro))} na compra de ${fmtDL(ultima.data)}`);
    const muito = its.filter(i => !prod(i.produtoId).granel).sort((a, b) => b.qtd - a.qtd)[0];
    if (muito && muito.qtd > 2) por(prod(muito.produtoId), `${num(muito.qtd, 0)} de ${prod(muito.produtoId).nome.toLowerCase()}`, `Foi o que você mais levou, ${brl(muito.preco)} cada`);
    if (caro2 && out.length < 3) por(prod(caro2.produtoId), `${prod(caro2.produtoId).nome} veio logo atrás`, `${brl(valor(caro2))} na mesma compra`);
  }
  if (!out.length) for (const p of maisComprados(3)) por(p, p.nome, [p.marca, cat(p.categoriaId)?.nome].filter(Boolean).join(', '));
  return out;
}
const num2 = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function viewInicio(el) {
  clearInterval(timer);
  const ultima = comprasFechadas()[0], ms = mercadosOrdenados();
  const varia = S.produtos.map(p => { const v = variacao(p.id); return v && v.prev ? { p, ...v } : null; }).filter(Boolean);
  const D = destaques(varia, ultima);
  const vizinhos = p => S.produtos.filter(o => o.id !== p.id && !o.foto && !D.some(d => d.p.id === o.id));
  const naLista = id => S.lista.some(i => i.produtoId === id);
  const disco = (p, s, sub) => `<a class="disco" href="#/produto/${esc(p.id)}">${capa(p, '', s)}<strong>${esc(p.nome)}</strong><small>${sub}</small></a>`;
  const preco = p => { const r = precosDe(p.id).at(-1); return r ? brl(r.preco) : 'sem preço'; };
  const fileira = (t, itens) => itens.length ? `<section class="faixa"><h2>${t}</h2><div class="trilho">${itens.join('')}</div></section>` : '';
  const caiu = varia.filter(x => x.pct < -.5).sort((a, b) => a.pct - b.pct), subiu = varia.filter(x => x.pct > .5).sort((a, b) => b.pct - a.pct);
  const pesou = ultima ? ultima.itens.filter(i => i.produtoId && prod(i.produtoId) && i.preco != null).sort((a, b) => valor(b) - valor(a)).slice(0, 10) : [];
  const qtdUltima = new Map(); S.compras.forEach(c => c.itens.forEach(i => i.produtoId && qtdUltima.set(i.produtoId, (qtdUltima.get(i.produtoId) || 0) + (Number(i.qtd) || 1))));
  const sempre = S.produtos.slice().sort((a, b) => precosDe(b.id).length - precosDe(a.id).length || (qtdUltima.get(b.id) || 0) - (qtdUltima.get(a.id) || 0)).filter(p => precosDe(p.id).length).slice(0, 12);

  const heroi = ({ p, t, s }, i) => {
    const v = vizinhos(p), a = v[(i * 7 + 2) % (v.length || 1)], b = v[(i * 11 + 5) % (v.length || 1)];
    return `<article class="heroi" style="--c:${corDe(p)}">${raios}
      ${a ? `<div class="obj sat s1" data-f=".55">${figura(a)}</div>` : ''}${b && b !== a ? `<div class="obj sat s2" data-f="1.500">${figura(b)}</div>` : ''}
      <div class="obj" data-f="1">${figura(p)}</div>
      <div class="heroi-t"><h1 class="${t.length > 19 ? 'longo' : ''}">${esc(t)}</h1><p>${esc(s)}</p><div class="acoes"><a class="btn pri" href="#/produto/${esc(p.id)}">Ver preços</a><button class="bola ${naLista(p.id) ? 'on' : ''}" data-add="${esc(p.id)}" aria-label="Pôr ${esc(p.nome)} na lista" aria-pressed="${naLista(p.id)}">${naLista(p.id) ? ICON.check : ICON.mais1}</button></div></div></article>`;
  };
  const vazio = `<article class="heroi" style="--c:#17804A">${raios}<div class="obj cesto">${carrinho(['Café', 'Tomate', 'Arroz', 'Banana', 'Leite', 'Alface', 'Pão'].map(n => ilustracaoDe(n)))}</div>
    <div class="heroi-t"><h1>Vamos encher o carrinho</h1><p>Monte sua lista ou lance a primeira compra.</p><div class="acoes"><a class="btn pri" href="#/adicionar/lista">Montar lista</a><a class="btn vidro" href="#/nova-compra">Começar compra</a></div></div></article>`;

  el.innerHTML = `
  <div class="ini-topo"><span>Carrinho</span><a class="bola" href="#/mais" aria-label="Ajustes, mercados e conta">${ICON.ajustes}</a></div>
  <div class="herois" id="herois" tabindex="0" role="group" aria-label="Destaques">${D.length ? D.map(heroi).join('') : vazio}</div>
  ${D.length > 1 ? `<div class="marcas" aria-hidden="true">${D.map(() => '<i></i>').join('')}</div>` : ''}
  <div class="com-nav ini">
    ${S.lista.length && !compraAberta() ? `<a class="ini-lista" href="#/lista"><span class="row-txt"><b>Sua lista</b><small>${S.lista.length} ${S.lista.length === 1 ? 'item' : 'itens'} para comprar</small></span>${carrinho(imagensDe(S.lista, prod, cat))}</a>` : ''}
    <section class="faixa"><h2>${compraAberta() ? 'Seus mercados' : 'Começar uma compra em'}</h2><div class="trilho">${ms.map(m => `<a class="merc" style="--c:${fundo(m.cor)}" href="${compraAberta() ? '#/compra' : '#/nova-compra?m=' + esc(m.id)}">${loja(m.cor, 54)}<span>${esc(m.nome)}</span></a>`).join('')}
      <a class="merc novo" href="${compraAberta() ? '#/mais' : '#/nova-compra?novo=1'}">${ICON.mais1}<span>Outro mercado</span></a></div></section>
    ${fileira('Ficaram mais baratos', caiu.slice(0, 10).map(x => disco(x.p, selo(x.pct), brl(x.last.preco))))}
    ${fileira('Você sempre leva', sempre.map(p => disco(p, '', preco(p))))}
    ${fileira('Subiram desde a última', subiu.slice(0, 10).map(x => disco(x.p, selo(x.pct), brl(x.last.preco))))}
    ${fileira('O que mais pesou na última compra', pesou.map(i => disco(prod(i.produtoId), '', brl(valor(i)))))}
  </div>
  ${navBar('inicio')}`;

  el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const p = prod(b.dataset.add); if (!p) return;
    if (naLista(p.id)) { toast(p.nome + ' já está na lista'); return; }
    put('lista', { produtoId: p.id, qtd: 1, ts: Date.now() });
    b.innerHTML = ICON.check; b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); pulsar(b); toast(p.nome + ' na lista');
  });

  const H = el.querySelector('#herois'), marcas = el.querySelectorAll('.marcas i'); let atual = -1, mexeu = 0;
  const mover = () => {
    const w = H.clientWidth || 1, x = H.scrollLeft / w, i = Math.round(x);
    if (!calmo()) [...H.children].forEach((s, k) => { const d = k - x; if (Math.abs(d) < 1.2) s.querySelectorAll('.obj').forEach(o => { o.style.transform = `translateX(${d * 170 * o.dataset.f}px) rotate(${d * 22}deg)`; }); });
    if (i === atual) return;
    atual = ultimo = i; el.style.setProperty('--tom', D[i] ? corDe(D[i].p) : '#17804A');
    marcas.forEach((m, k) => m.classList.toggle('on', k === i));
  };
  if (ultimo && ultimo < D.length) H.scrollLeft = ultimo * H.clientWidth;
  H.addEventListener('scroll', () => requestAnimationFrame(mover), { passive: true });
  H.addEventListener('pointerdown', () => { mexeu = Date.now(); });
  H.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { mexeu = Date.now(); H.scrollTo({ left: (atual + d) * H.clientWidth, behavior: 'smooth' }); } });
  mover();
  if (D.length > 1 && !calmo()) timer = setInterval(() => {
    if (!H.isConnected) { clearInterval(timer); return; }
    if (document.hidden || Date.now() - mexeu < 9000 || scrollY > 200) return;
    H.scrollTo({ left: ((atual + 1) % D.length) * H.clientWidth, behavior: 'smooth' });
  }, 5500);
}
