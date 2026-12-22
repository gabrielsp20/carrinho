// Busca dados e fotos de produtos em bases abertas. O leitor de câmera fica em leitor.js.
export { lerCodigo } from './leitor.js';

// Busca dados do produto em bases abertas (Open Food Facts) pelo código
export async function buscarProdutoOnline(codigo) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 7000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigo)}.json?fields=product_name_pt,product_name,brands,quantity,image_front_url,image_front_small_url,categories_tags`, { signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    if (j.status !== 1 || !j.product) return null;
    const p = j.product;
    const nome = (p.product_name_pt || p.product_name || '').trim();
    let tam = null, un = 'un';
    const m = String(p.quantity || '').toLowerCase().replace(',', '.').match(/([\d.]+)\s*(kg|g|ml|l|un)\b/);
    if (m) { tam = parseFloat(m[1]); un = m[2] === 'l' ? 'L' : m[2]; }
    return { nome, marca: (p.brands || '').split(',')[0].trim(), tam, un, imagem: p.image_front_url || p.image_front_small_url || null };
  } catch { return null; }
  finally { clearTimeout(t); }
}

export async function baixarImagem(url) {
  try { const r = await fetch(url); if (!r.ok) return null; return await r.blob(); } catch { return null; }
}

// Procura uma foto de embalagem pelo nome/marca nas bases abertas (prefere produtos do Brasil)
export async function buscarImagemPorNome(nome, marca) {
  const q = [nome, marca].filter(Boolean).join(' ').trim();
  if (!q) return null;
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12&fields=product_name,brands,image_front_url,countries_tags`, { signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    const ps = (j.products || []).filter(p => p.image_front_url);
    const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const m = norm(marca);
    const pontua = p => (String(p.countries_tags || '').includes('brazil') ? 2 : 0) + (m && norm(p.brands).includes(m) ? 3 : 0);
    ps.sort((a, b) => pontua(b) - pontua(a));
    if (!ps.length || (m && pontua(ps[0]) < 3)) return null;
    return ps[0].image_front_url;
  } catch { return null; }
  finally { clearTimeout(t); }
}
