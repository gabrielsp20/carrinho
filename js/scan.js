// Leitor de código de barras: câmera ao vivo (BarcodeDetector do Chrome/Android),
// foto do código como alternativa, e digitação manual.
import { ICON } from './ui.js';

const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];

async function detector() {
  if (!('BarcodeDetector' in window)) return null;
  try {
    const sup = await window.BarcodeDetector.getSupportedFormats();
    const f = FORMATOS.filter(x => sup.includes(x));
    return new window.BarcodeDetector({ formats: f.length ? f : undefined });
  } catch { return null; }
}

export function lerCodigo() {
  return new Promise(async resolve => {
    const det = await detector();
    const ov = document.createElement('div');
    ov.className = 'leitor';
    ov.innerHTML = `
      <header><button class="ib claro" data-x aria-label="Fechar leitor">${ICON.fechar}</button><h2>Ler código de barras</h2><button class="ib claro" data-luz aria-label="Lanterna" hidden>${ICON.lanterna}</button></header>
      <div class="leitor-cam"><video playsinline muted></video><div class="mira"><i></i><i></i><i></i><i></i><span class="linha"></span></div></div>
      <p class="leitor-msg">Aponte para o código de barras</p>
      <div class="leitor-acoes">
        <label class="btn contorno">${ICON.camera} Foto do código<input type="file" accept="image/*" capture="environment" hidden></label>
        <button class="btn contorno" data-dig>Digitar número</button>
      </div>
      <form class="leitor-dig" hidden><input inputmode="numeric" pattern="[0-9]*" placeholder="7890000000000" aria-label="Número do código de barras"><button class="btn pri">OK</button></form>`;
    document.body.appendChild(ov);
    const video = ov.querySelector('video'), msg = ov.querySelector('.leitor-msg');
    let stream = null, vivo = true, track = null, luz = false;

    const fim = cod => {
      vivo = false;
      if (stream) stream.getTracks().forEach(t => t.stop());
      ov.remove();
      if (cod && navigator.vibrate) navigator.vibrate(60);
      resolve(cod || null);
    };
    ov.querySelector('[data-x]').onclick = () => fim(null);
    ov.querySelector('[data-dig]').onclick = () => { const f = ov.querySelector('.leitor-dig'); f.hidden = false; f.querySelector('input').focus(); };
    ov.querySelector('.leitor-dig').onsubmit = e => { e.preventDefault(); const v = e.target.querySelector('input').value.replace(/\D/g, ''); if (v.length >= 6) fim(v); };

    ov.querySelector('input[type=file]').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      if (!det) { msg.textContent = 'Este navegador não lê código pela foto. Digite o número.'; return; }
      try {
        const bmp = await createImageBitmap(f);
        const r = await det.detect(bmp);
        if (r[0]) fim(r[0].rawValue); else msg.textContent = 'Não achei o código na foto. Tente mais perto ou digite.';
      } catch { msg.textContent = 'Não deu para ler a foto. Digite o número.'; }
    };

    if (!det || !navigator.mediaDevices?.getUserMedia) {
      msg.textContent = 'Câmera ao vivo indisponível aqui. Use a foto do código ou digite o número.';
      ov.classList.add('sem-cam');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = stream; await video.play();
      track = stream.getVideoTracks()[0];
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      if (caps.torch) {
        const b = ov.querySelector('[data-luz]'); b.hidden = false;
        b.onclick = () => { luz = !luz; track.applyConstraints({ advanced: [{ torch: luz }] }).catch(() => { }); };
      }
      const loop = async () => {
        if (!vivo) return;
        try {
          if (video.readyState >= 2) {
            const r = await det.detect(video);
            const ok = r.find(x => /^\d{8,14}$/.test(x.rawValue)) || r[0];
            if (ok) { fim(ok.rawValue); return; }
          }
        } catch { }
        setTimeout(loop, 180);
      };
      loop();
    } catch (e) {
      msg.textContent = 'Sem acesso à câmera. Permita a câmera para este site, ou use a foto / digite.';
      ov.classList.add('sem-cam');
    }
  });
}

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
