// Utilitários gerais do app Carrinho

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const brl = v => (v == null || isNaN(v)) ? '—' : BRL.format(v);
export const num = (v, d = 2) => (v == null || isNaN(v)) ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });

// Para preencher campos: sem ponto de milhar, senão 1500 viraria "1.500" e seria lido como 1,5
export const numCampo = (v, d = 3) => (v == null || isNaN(v)) ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d, useGrouping: false });

export function parseNum(s) {
  if (s == null) return null;
  s = String(s).trim().replace(/\s|R\$/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

// Datas sempre como 'YYYY-MM-DD' no fuso local
export function ymd(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export const today = () => ymd();
export function parseYmd(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function addDays(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
export function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
// Dia e mês; com o ano quando já faz tempo, para não parecer recente
export function fmtD(s) { if (!s) return ''; if (Math.abs(daysBetween(s, today())) > 300) return fmtDL(s); const [, m, d] = s.split('-'); return d + '/' + m; }
// Data de um campo: nunca vazia nem no futuro
export const dataValida = s => { const h = today(); return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && s >= '2000-01-01' && s <= h ? s : h; };
export function fmtDL(s) { if (!s) return ''; const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y.slice(2); }
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES_LONGO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export function fmtDia(s) {
  const t = today();
  if (s === t) return 'hoje';
  if (s === addDays(t, -1)) return 'ontem';
  return fmtD(s);
}
export function fmtDataLonga(s) {
  const d = parseYmd(s);
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
}

export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Unidades: tudo é convertido para a unidade-base (kg, L ou un)
export const UNIDADES = ['un', 'g', 'kg', 'ml', 'L'];
const FATOR = { g: 0.001, kg: 1, ml: 0.001, L: 1, un: 1 };
export const unidadeBase = un => (un === 'g' || un === 'kg') ? 'kg' : (un === 'ml' || un === 'L') ? 'L' : 'un';
export function precoUnit(preco, tam, un) {
  const q = (Number(tam) || 1) * (FATOR[un] ?? 1);
  return q > 0 ? preco / q : preco;
}
export function rotuloTam(p) {
  if (!p) return '';
  if (p.granel) return 'por kg';
  if (!p.tam || (p.un === 'un' && Number(p.tam) === 1)) return '';
  return num(p.tam, 3) + ' ' + p.un;
}
export function rotuloQtd(qtd, p) {
  if (p && p.granel) return num(qtd, 3) + ' kg';
  return num(qtd, 3) + ' un';
}

export function fmtPct(v) {
  if (v == null || isNaN(v)) return '';
  if (Math.abs(v) < 0.05) return '= 0%';
  return (v > 0 ? '↑ +' : '↓ −') + Math.abs(v).toFixed(1).replace('.', ',') + '%';
}
export const classePct = v => v == null ? '' : Math.abs(v) < 0.05 ? 'igual' : v > 0 ? 'subiu' : 'caiu';

export function iniciais(nome) {
  const p = String(nome || '?').trim().split(/\s+/).filter(w => w.length > 2 || /^\d/.test(w));
  return ((p[0] || nome || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
}

export const corOk = c => /^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : '#8C8C7A';

// Comprime imagem (File/Blob) para dataURL JPEG pequeno, para caber no banco
export async function comprimirImagem(blob, max = 480, q = 0.78) {
  let bmp;
  try { bmp = await createImageBitmap(blob); }
  catch {
    bmp = await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img); img.onerror = rej;
      img.src = URL.createObjectURL(blob);
    });
  }
  const w = bmp.width, h = bmp.height, s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close(); else URL.revokeObjectURL(bmp.src);
  const url = c.toDataURL('image/jpeg', q);
  c.width = c.height = 0; // devolve a memória na hora
  return url;
}

export function baixarArquivo(nome, conteudo, tipo = 'text/plain') {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

export const PALETA_MERCADOS = ['#3F8F5F', '#D5511F', '#E0A63A', '#5B83A6', '#8C6BA8', '#B5523B', '#4E7A8A', '#8A6A4A', '#C2577E', '#6B8E23'];

export const CATEGORIAS_PADRAO = [
  ['Hortifrúti', '#5E8C3A'], ['Mercearia', '#D5511F'], ['Frios e laticínios', '#B8962E'], ['Padaria', '#E69033'],
  ['Açougue', '#B5523B'], ['Bebidas', '#4E7A8A'], ['Limpeza', '#4E7FA6'], ['Higiene', '#8C6BA8'], ['Pets', '#8A6A4A'], ['Outros', '#8C8C7A']
];
