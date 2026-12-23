// Leitor de código de barras de produto.
// Precisão vem de quatro coisas: só aceita EAN/UPC com dígito verificador correto,
// exige a mesma leitura mais de uma vez, lê só o que está dentro da mira (em resolução cheia)
// e usa dois motores: o do Android (BarcodeDetector) e o ZXing, que também funciona sem ele.
import { ICON } from './ui.js';
import { abrirCamada } from './nav.js';

const NATIVOS = ['ean_13', 'ean_8', 'upc_a'];
const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- Validação
export function codigoValido(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const d = [...c].map(Number), dv = d.pop();
  const soma = d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0);
  return (10 - soma % 10) % 10 === dv;
}
// UPC-A (12) e EAN-13 são o mesmo código com ou sem o zero na frente
export function normalizarCodigo(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length === 14 && c[0] === '0') c = c.slice(1);
  if (c.length === 12) c = '0' + c;
  return c;
}
// Etiqueta impressa pela balança do mercado (começa com 2): traz o peso ou o preço, muda a cada compra
export const etiquetaDeBalanca = c => c.length === 13 && c[0] === '2';

// ---------- Motores
let nativo; // undefined = ainda não testado
async function motorNativo() {
  if (nativo !== undefined) return nativo;
  nativo = null;
  if ('BarcodeDetector' in window) {
    try {
      const sup = await window.BarcodeDetector.getSupportedFormats();
      const f = NATIVOS.filter(x => sup.includes(x));
      if (f.includes('ean_13')) nativo = new window.BarcodeDetector({ formats: f });
    } catch { }
  }
  return nativo;
}
let zxingP = null;
function motorZxing() {
  return zxingP ||= new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/zxing-reader.js', import.meta.url).href;
    s.onload = async () => {
      try {
        const Z = window.ZXingWASM;
        await Z.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? new URL('../vendor/' + p, import.meta.url).href : pre + p }, fireImmediately: true });
        ok(Z);
      } catch (e) { erro(e); }
    };
    s.onerror = erro;
    document.head.appendChild(s);
  }).catch(() => { zxingP = null; return null; });
}
async function lerNativo(fonte) {
  const det = await motorNativo(); if (!det) return [];
  try { return (await det.detect(fonte)).map(r => r.rawValue); } catch { return []; }
}
async function lerZxing(imagem) {
  const Z = await motorZxing(); if (!Z) return [];
  try {
    const r = await Z.readBarcodes(imagem, { formats: ['EAN13', 'EAN8', 'UPCA'], tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: true, maxNumberOfSymbols: 3 });
    return r.filter(x => x.isValid).map(x => x.text);
  } catch { return []; }
}
// Realça as bordas: recupera código levemente desfocado ou tremido
const cvB = document.createElement('canvas');
function nitidez(cv, cx, raio, forca) {
  const w = cv.width, h = cv.height; cvB.width = w; cvB.height = h;
  const bx = cvB.getContext('2d', { willReadFrequently: true });
  bx.filter = `blur(${raio}px)`; bx.drawImage(cv, 0, 0);
  const a = cx.getImageData(0, 0, w, h), b = bx.getImageData(0, 0, w, h), A = a.data, B = b.data;
  for (let i = 0; i < A.length; i += 4) {
    const g = A[i] * .3 + A[i + 1] * .59 + A[i + 2] * .11, d = B[i] * .3 + B[i + 1] * .59 + B[i + 2] * .11;
    A[i] = A[i + 1] = A[i + 2] = g + forca * (g - d);
  }
  return a;
}
const aproveitar = lista => lista.map(x => String(x).replace(/\D/g, '')).filter(codigoValido).map(normalizarCodigo);

// Foto parada: tenta tamanhos diferentes, porque foto grande demais atrapalha tanto quanto pequena
async function lerFoto(arquivo) {
  const bmp = await createImageBitmap(arquivo);
  for (const max of [1600, 2600, 1000]) {
    const e = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * e); cv.height = Math.round(bmp.height * e);
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bmp, 0, 0, cv.width, cv.height);
    const a = aproveitar(await lerNativo(cv)); if (a[0]) return a[0];
    const b = aproveitar(await lerZxing(cx.getImageData(0, 0, cv.width, cv.height))); if (b[0]) return b[0];
  }
  return null;
}

// ---------- Câmera
const VIDEO_LEITOR = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
export async function abrirCamera(VIDEO = VIDEO_LEITOR) {
  let st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, ...VIDEO }, audio: false });
  // Celular com várias lentes: o navegador às vezes abre a grande-angular, que não foca de perto.
  // A principal é a traseira de menor número ("camera2 0, facing back").
  try {
    const tras = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && /back|rear|traseira|environment/i.test(d.label));
    const n = d => Number((d.label.match(/\d+/) || [99])[0]);
    const principal = tras.sort((a, b) => n(a) - n(b))[0];
    const atual = st.getVideoTracks()[0].getSettings().deviceId;
    if (tras.length > 1 && principal && principal.deviceId !== atual) {
      st.getTracks().forEach(t => t.stop());
      st = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: principal.deviceId }, ...VIDEO }, audio: false })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', ...VIDEO }, audio: false }));
    }
  } catch { }
  return st;
}
const ajustar = (track, c) => track.applyConstraints({ advanced: [c] }).catch(() => { });

function bipe() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 1760; g.gain.setValueAtTime(0.12, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.12);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.13); o.onended = () => a.close();
  } catch { }
}

// ---------- Tela
export function lerCodigo() {
  return new Promise(resolve => {
    motorZxing();
    const ov = document.createElement('div');
    ov.className = 'leitor';
    ov.innerHTML = `
      <div class="leitor-cam"><video playsinline muted></video><canvas class="congelado" hidden></canvas>
        <div class="mira"><span class="mira-cod"></span></div></div>
      <header><button class="ib claro" data-x aria-label="Fechar leitor">${ICON.fechar}</button>
        <span class="leitor-ajustes"><button class="ib claro" data-zoom aria-label="Aproximar" hidden>1×</button><button class="ib claro" data-luz aria-label="Lanterna" aria-pressed="false" hidden>${ICON.lanterna}</button></span></header>
      <div class="leitor-pe">
        <p class="leitor-msg" role="status">Encaixe o código de barras no quadro</p>
        <form class="leitor-dig"><input inputmode="numeric" autocomplete="off" placeholder="Ou digite o número" aria-label="Número do código de barras"><button class="btn creme" disabled>Usar</button></form>
        <label class="link-btn">${ICON.imagem} Ler de uma foto<input type="file" accept="image/*" hidden></label>
      </div>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(s);
    const video = $('video'), msg = $('.leitor-msg'), mira = $('.mira');
    let stream = null, vivo = true, track = null;

    let acabou = false;
    const fim = cod => {
      if (acabou) return;
      acabou = true; vivo = false;
      stream && stream.getTracks().forEach(t => t.stop());
      ov.remove(); document.removeEventListener('keydown', tecla); soltar();
      resolve(cod || null);
    };
    const achou = async cod => {
      if (!vivo) return;
      if (etiquetaDeBalanca(cod)) { msg.textContent = 'Essa etiqueta é da balança do mercado e muda a cada pesagem. Busque o produto pelo nome.'; return; }
      vivo = false;
      if (video.videoWidth) { const cv = $('.congelado'); cv.width = video.videoWidth; cv.height = video.videoHeight; cv.getContext('2d').drawImage(video, 0, 0); cv.hidden = false; }
      ov.classList.add('achou'); $('.mira-cod').textContent = cod; msg.textContent = 'Código lido';
      navigator.vibrate && navigator.vibrate(50); bipe();
      await espera(420); fim(cod);
    };
    const tecla = e => { if (e.key === 'Escape') fim(null); };
    document.addEventListener('keydown', tecla);
    const soltar = abrirCamada(() => fim(null));
    $('[data-x]').onclick = () => fim(null);

    // Digitação: confere o dígito verificador na hora
    const inp = $('.leitor-dig input'), usar = $('.leitor-dig button');
    inp.oninput = () => {
      const v = inp.value.replace(/\D/g, ''); usar.disabled = v.length < 6;
      if ([8, 12, 13, 14].includes(v.length)) msg.textContent = codigoValido(v) ? 'Número confere' : v.length === 13 ? 'O último dígito não confere. Revise o número.' : 'Encaixe o código de barras no quadro';
    };
    $('.leitor-dig').onsubmit = e => {
      e.preventDefault(); const v = inp.value.replace(/\D/g, '');
      if (v.length >= 6) fim(codigoValido(v) ? normalizarCodigo(v) : v);
    };
    $('input[type=file]').onchange = async e => {
      const f = e.target.files[0]; if (!f) return; e.target.value = '';
      msg.textContent = 'Lendo a foto…';
      let c = null; try { c = await lerFoto(f); } catch { }
      if (c) achou(c); else msg.textContent = 'Não achei código nessa foto. Tente outra mais de perto e sem reflexo.';
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { ov.classList.add('sem-cam'); msg.textContent = 'Este navegador não abre a câmera. Digite o número ou use uma foto.'; return; }
      try { stream = await abrirCamera(); }
      catch (e) {
        ov.classList.add('sem-cam');
        msg.textContent = e && e.name === 'NotAllowedError' ? 'A câmera está bloqueada para este site. Libere nas permissões do navegador.' : 'Não consegui abrir a câmera. Digite o número ou use uma foto.';
        return;
      }
      if (!vivo) { stream.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = stream; await video.play().catch(() => { });
      track = stream.getVideoTracks()[0];
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      if (caps.focusMode?.includes('continuous')) await ajustar(track, { focusMode: 'continuous' });
      if (caps.torch) {
        const b = $('[data-luz]'); b.hidden = false; let luz = false;
        b.onclick = () => { luz = !luz; b.setAttribute('aria-pressed', luz); ajustar(track, { torch: luz }); };
      }
      // Um pouco de zoom deixa segurar o celular mais longe, na distância em que a lente foca
      if (caps.zoom && caps.zoom.max >= 1.5) {
        const niveis = [1, 2, 3].filter(z => z >= (caps.zoom.min || 1) && z <= caps.zoom.max);
        if (niveis.length > 1) {
          const b = $('[data-zoom]'); b.hidden = false; let i = 1;
          const por = () => { b.textContent = niveis[i] + '×'; ajustar(track, { zoom: niveis[i] }); };
          por(); b.onclick = () => { i = (i + 1) % niveis.length; por(); };
        }
      }
      // Toque na imagem refaz o foco
      $('.leitor-cam').onclick = async () => {
        if (caps.focusMode?.includes('single-shot')) { await ajustar(track, { focusMode: 'single-shot' }); setTimeout(() => ajustar(track, { focusMode: 'continuous' }), 900); }
      };
      varrer();
    })();

    async function varrer() {
      const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      const votos = new Map(); // código -> horários em que foi lido
      const ini = Date.now(); let n = 0, acertou = -1, erros = 0;
      const temNativo = !!(await motorNativo());
      while (vivo) {
        if (video.readyState >= 2 && video.videoWidth) {
          // Recorte da mira nos pixels reais do vídeo (o vídeo aparece com object-fit: cover)
          const W = video.videoWidth, H = video.videoHeight, a = video.getBoundingClientRect(), m = mira.getBoundingClientRect();
          const e = Math.max(a.width / W, a.height / H);
          const folga = n % 5 === 4 ? 0.6 : 0.12;
          let sw = m.width / e * (1 + 2 * folga), sh = m.height / e * (1 + 2 * folga);
          sw = Math.min(W, sw); sh = Math.min(H, sh);
          const mx = W / 2 + (m.left + m.width / 2 - a.left - a.width / 2) / e, my = H / 2 + (m.top + m.height / 2 - a.top - a.height / 2) / e;
          const sx = Math.max(0, Math.min(W - sw, mx - sw / 2)), sy = Math.max(0, Math.min(H - sh, my - sh / 2));
          const r = Math.min(1, 1280 / sw);
          cv.width = Math.round(sw * r); cv.height = Math.round(sh * r);
          cx.drawImage(video, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
          // Reveza: Android, ZXing puro e ZXing com realce (dois ajustes). O modo 4 só tira o chuvisco de pouca luz
          // e repete o motor que acabou de acertar, para confirmar logo
          const vez = acertou >= 0 ? acertou : (temNativo ? [0, 1, 0, 4, 0, 2, 0, 3] : [1, 4, 2, 1, 4, 3])[n % (temNativo ? 8 : 6)];
          const lidos = vez === 0 ? await lerNativo(cv)
            : await lerZxing(vez === 1 ? cx.getImageData(0, 0, cv.width, cv.height) : vez === 4 ? nitidez(cv, cx, 1.4, -1) : vez === 2 ? nitidez(cv, cx, 3, 3) : nitidez(cv, cx, 5, 6));
          const agora = Date.now();
          const bons = new Set(aproveitar(lidos));
          if (bons.size) { acertou = vez; erros = 0; } else if (++erros > 2) acertou = -1;
          // Leitura limpa vale 1 voto; com realce vale menos, porque o realce às vezes inventa barra
          const peso = vez === 3 ? 0.34 : vez === 2 ? 0.5 : 1;
          for (const c of bons) votos.set(c, [...(votos.get(c) || []), { t: agora, peso }]);
          let total = 0, lider = null, pontos = 0;
          for (const [c, l] of votos) {
            const v = l.filter(x => agora - x.t < 2500); if (!v.length) { votos.delete(c); continue; }
            votos.set(c, v); const p = v.reduce((s, x) => s + x.peso, 0); total += p;
            if (p > pontos) { pontos = p; lider = c; }
          }
          // Só aceita com repetição e sem outro código disputando (EAN-8 tem menos dígitos, pede mais)
          if (lider && pontos >= (lider.length === 8 ? 3 : 2) && pontos >= total * 0.8) { achou(lider); if (!vivo) return; votos.clear(); }
          if (vivo && !votos.size && n && agora - ini > 7000 && msg.dataset.dica !== '1') { msg.dataset.dica = '1'; msg.textContent = $('[data-luz]').hidden ? 'Afaste um pouco até a imagem ficar nítida' : 'Afaste um pouco, ou acenda a luz'; }
          n++;
        }
        await espera(40);
      }
    }
  });
}
