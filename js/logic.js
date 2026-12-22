// Regras de negócio: preços, variações, estimativas e comparações entre mercados.
import { S, get, onChange } from './db.js';
import { precoUnit, daysBetween, today, norm, num, unidadeBase } from './util.js';

export const DIAS_RECENTE = 60;

export const prod = id => get('produtos', id);
export const merc = id => get('mercados', id);
export const cat = id => get('categorias', id);

export const catsOrdenadas = () => [...S.categorias].sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome));
export const mercadosOrdenados = () => [...S.mercados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const grupoDe = p => (p && p.grupo && p.grupo.trim()) || (p && p.nome) || '';
// Valor de um item, arredondado em centavos como na nota do mercado
export const valorItem = it => it.preco != null ? Math.round(it.preco * (Number(it.qtd) || 1) * 100 + 1e-6) / 100 : 0;
export const totalItens = itens => Math.round(itens.reduce((s, i) => s + valorItem(i), 0) * 100) / 100;
export const compraAberta = () => S.compras.find(c => c.status === 'aberta');
export const comprasFechadas = () => S.compras.filter(c => c.status !== 'aberta').sort((a, b) => b.data.localeCompare(a.data) || (b.ts || 0) - (a.ts || 0));

// Índice de preços por produto, refeito quando os dados mudam
let indice = null;
onChange(() => { indice = null; });
const ordemReg = (a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : (a.ts || 0) - (b.ts || 0);
function idx() {
  if (indice) return indice;
  indice = new Map();
  for (const r of S.precos) {
    if (!indice.has(r.produtoId)) indice.set(r.produtoId, []);
    indice.get(r.produtoId).push(r);
  }
  for (const a of indice.values()) a.sort(ordemReg);
  return indice;
}
export const precosDe = pid => idx().get(pid) || [];
export const vezesComprado = pid => precosDe(pid).length;

// Preço por unidade-base (kg, L ou un), usando a embalagem gravada no registro
export function unitario(r, p) {
  p = p || prod(r.produtoId) || {};
  if (p.granel && unidadeBase(r.un) !== 'kg') return r.preco;
  return precoUnit(r.preco, r.tam ?? p.tam ?? 1, r.un ?? p.un ?? 'un');
}

// Embalagem do registro em texto ("500 g") e se dois registros têm tamanhos diferentes de verdade (1 L e 1000 ml são iguais)
export const tamDe = (r, p) => num(r.tam ?? p.tam ?? 1, 3) + ' ' + (r.un ?? p.un);
const conteudo = (r, p) => 1 / precoUnit(1, r.tam ?? p.tam ?? 1, r.un ?? p.un ?? 'un');
export const mudouTam = (a, b, p) => !p.granel && (unidadeBase(a.un ?? p.un) !== unidadeBase(b.un ?? p.un) || Math.abs(conteudo(a, p) - conteudo(b, p)) > 1e-6);
// Só dá para comparar preço por unidade quando a unidade é a mesma (kg com kg, L com L)
const comparavel = (a, b, p) => p.granel || unidadeBase(a.un ?? p.un) === unidadeBase(b.un ?? p.un);
export const recente = (r, dias = DIAS_RECENTE) => daysBetween(r.data, today()) <= dias;

export function ultimoEm(pid, mid, semPromo = false) {
  const a = precosDe(pid);
  for (let i = a.length - 1; i >= 0; i--) if (a[i].mercadoId === mid && (!semPromo || !a[i].promo)) return a[i];
  return null;
}

// Último registro de cada mercado, do mais barato (por unidade) ao mais caro
export function ultimosPorMercado(pid) {
  const p = prod(pid); const m = new Map();
  for (const r of precosDe(pid)) m.set(r.mercadoId, r);
  return [...m.values()].filter(r => merc(r.mercadoId)).map(r => ({ rec: r, mercado: merc(r.mercadoId), unit: unitario(r, p), variacao: variacaoNoMercado(pid, r) }))
    .sort((a, b) => a.unit - b.unit);
}

function variacaoNoMercado(pid, r) {
  const p = prod(pid); const a = precosDe(pid).filter(x => x.mercadoId === r.mercadoId && !x.promo);
  const i = a.indexOf(r); const ref = i > 0 ? a[i - 1] : (r.promo && a.length ? a[a.length - 1] : null);
  if (!ref || ref === r) return null;
  const u1 = unitario(ref, p), u2 = unitario(r, p);
  return u1 ? (u2 - u1) / u1 * 100 : null;
}

// Variação do registro mais recente (sem promoção) contra o anterior no mesmo mercado
export function variacao(pid) {
  const p = prod(pid); const a = precosDe(pid).filter(r => !r.promo);
  if (!a.length) return null;
  const last = a[a.length - 1];
  let prev = null;
  for (let i = a.length - 2; i >= 0; i--) if (a[i].mercadoId === last.mercadoId) { prev = a[i]; break; }
  if (!prev || !comparavel(prev, last, p)) return { last, prev: null, pct: null };
  const u1 = unitario(prev, p), u2 = unitario(last, p);
  return { last, prev, pct: u1 ? (u2 - u1) / u1 * 100 : null, tamMudou: mudouTam(prev, last, p) };
}

// Menor preço recente (por unidade) entre os mercados
export function melhorRecente(pid, dias = DIAS_RECENTE) {
  const p = prod(pid);
  let best = null, maisNovo = null;
  for (const { rec, mercado } of ultimosPorMercado(pid)) {
    if (!maisNovo || rec.data > maisNovo.rec.data) maisNovo = { rec, mercado };
    // Se a última foi promoção, vale o último preço normal daquele mercado
    const r = rec.promo ? ultimoEm(pid, mercado.id, true) : rec;
    if (!r || !recente(r, dias)) continue;
    const u = unitario(r, p);
    if (!best || u < best.unit) best = { rec: r, mercado, unit: u };
  }
  return best || (maisNovo ? { ...maisNovo, antigo: true } : null);
}

export const produtosDoGrupo = nome => { const n = norm(nome); return S.produtos.filter(p => norm(grupoDe(p)) === n || norm(p.nome) === n); };

// Para um item da lista (produto exato ou genérico): melhor preço conhecido
export function melhorDoItem(item) {
  if (item.produtoId) { const b = melhorRecente(item.produtoId); return b ? { ...b, produto: prod(item.produtoId) } : null; }
  let best = null;
  for (const p of produtosDoGrupo(item.nome)) {
    const b = melhorRecente(p.id);
    if (b && !b.antigo && (!best || b.unit < best.unit)) best = { ...b, produto: p };
  }
  return best;
}

export function categoriaDoItem(item) {
  const p = item.produtoId && prod(item.produtoId);
  return (p && p.categoriaId) || item.categoriaId || null;
}

// Quanto o item custaria num mercado, com preços recentes
export function custoNoMercado(item, mid) {
  const hoje = today();
  const candidatos = item.produtoId ? [prod(item.produtoId)].filter(Boolean) : produtosDoGrupo(item.nome);
  let melhor = null;
  for (const p of candidatos) {
    const r = ultimoEm(p.id, mid, true);
    if (!r || daysBetween(r.data, hoje) > DIAS_RECENTE) continue;
    const v = r.preco * (Number(item.qtd) || 1);
    if (melhor == null || v < melhor) melhor = v;
  }
  return melhor;
}

export function estimativaMercado(mid, itens) {
  let total = 0, cobertos = 0;
  for (const it of itens) { const c = custoNoMercado(it, mid); if (c != null) { total += c; cobertos++; } }
  return { total, cobertos, n: itens.length };
}

// Comparação entre mercados: quanto cada um cobra a mais que o mais barato, nos produtos em comum
export function indiceMercados(dias = DIAS_RECENTE) {
  const soma = new Map(); let comuns = 0;
  for (const p of S.produtos) {
    const recentes = ultimosPorMercado(p.id).map(x => ({ mercado: x.mercado, rec: ultimoEm(p.id, x.mercado.id, true) })).filter(x => x.rec && recente(x.rec, dias) && comparavel(x.rec, { un: p.un }, p)).map(x => ({ ...x, unit: unitario(x.rec, p) }));
    if (recentes.length < 2) continue;
    comuns++;
    const min = Math.min(...recentes.map(x => x.unit));
    for (const x of recentes) {
      const s = soma.get(x.mercado.id) || { mercado: x.mercado, tot: 0, n: 0 };
      s.tot += x.unit / min; s.n++; soma.set(x.mercado.id, s);
    }
  }
  const lista = [...soma.values()].filter(s => s.n >= 2).map(s => ({ mercado: s.mercado, pct: (s.tot / s.n - 1) * 100, n: s.n }));
  if (lista.length) { const base = Math.min(...lista.map(x => x.pct)); lista.forEach(x => x.pct -= base); }
  return { lista: lista.sort((a, b) => a.pct - b.pct), comuns };
}

export function buscarProdutos(q) {
  const n = norm(q);
  if (!n) return [];
  const palavras = n.split(/\s+/);
  return S.produtos.filter(p => {
    const alvo = norm([p.nome, p.marca, p.grupo, p.codigo].join(' '));
    return palavras.every(w => alvo.includes(w));
  }).sort((a, b) => vezesComprado(b.id) - vezesComprado(a.id));
}

export const maisComprados = (n = 12) => [...S.produtos].sort((a, b) => vezesComprado(b.id) - vezesComprado(a.id) || a.nome.localeCompare(b.nome)).slice(0, n);

// UPC de 12 dígitos e EAN-13 com zero na frente são o mesmo código
const semZeros = c => String(c || '').replace(/\D/g, '').replace(/^0+/, '');
export const produtoPorCodigo = codigo => { const c = semZeros(codigo); return c ? S.produtos.find(p => p.codigo && semZeros(p.codigo) === c) : undefined; };

export function abaixoDoAlvo(pid, preco) {
  const p = prod(pid);
  return p && p.alvo && preco != null && preco <= p.alvo;
}

// ---------- Troca de marca
export const MOTIVOS_TROCA = { preco: 'Preço', faltou: 'Não tinha', preferencia: 'Preferência' };
// A marca "de sempre" do grupo: a mais comprada no último ano (empate: a comprada por último)
export function deSempre(p) {
  if (!p) return null;
  const todos = produtosDoGrupo(grupoDe(p));
  if (todos.length < 2) return null;
  const desde = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const vezes = x => precosDe(x.id).filter(r => r.data >= desde).length;
  const ultima = x => precosDe(x.id).at(-1)?.data || '';
  const best = todos.slice().sort((a, b) => vezes(b) - vezes(a) || ultima(b).localeCompare(ultima(a)))[0];
  return best && best.id !== p.id && vezes(best) > 0 ? best : null;
}
// Vezes em que a marca foi trocada por outra (e por qual motivo)
export function trocasDe(pid) {
  const out = [];
  for (const c of S.compras) for (const it of c.itens || []) if (it.troca && it.troca.de === pid) out.push({ compra: c, item: it, motivo: it.troca.motivo });
  return out.sort((a, b) => b.compra.data.localeCompare(a.compra.data));
}
export function trocasPara(pid) {
  const out = [];
  for (const c of S.compras) for (const it of c.itens || []) if (it.troca && it.produtoId === pid) out.push({ compra: c, item: it, motivo: it.troca.motivo });
  return out;
}
