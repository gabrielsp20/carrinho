// Câmera dentro do app. Abrir a câmera do Android tira o Carrinho da tela e, em celular com pouca memória,
// o sistema pode fechar o app e jogar a foto fora. Aqui o app nunca sai da frente.
import { ICON } from './ui.js';
import { abrirCamera } from './leitor.js';
import { abrirCamada } from './nav.js';

const VIDEO = { width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 24 } };

// Resolve com a foto (Blob JPEG) ou null se você desistir
export function tirarFoto(dica = 'Mostre a frente da embalagem') {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'leitor camera';
    ov.innerHTML = `
      <div class="leitor-cam"><video playsinline muted></video><canvas class="congelado" hidden></canvas></div>
      <header><button class="ib claro" data-x aria-label="Fechar câmera">${ICON.fechar}</button>
        <button class="ib claro" data-luz aria-label="Lanterna" aria-pressed="false" hidden>${ICON.lanterna}</button></header>
      <div class="leitor-pe"><p class="leitor-msg" role="status">${dica}</p>
        <button class="disparo" data-foto aria-label="Tirar foto" disabled><i></i></button>
        <label class="btn creme" data-outra hidden>Usar a câmera do celular<input type="file" accept="image/*" capture="environment" hidden></label></div>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(s), video = $('video'), botao = $('[data-foto]');
    let stream = null, acabou = false;
    const parar = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; };
    const fim = foto => { if (acabou) return; acabou = true; parar(); ov.remove(); soltar(); resolve(foto || null); };
    const soltar = abrirCamada(() => fim(null));
    $('[data-x]').onclick = () => fim(null);
    $('input').onchange = e => { if (e.target.files[0]) fim(e.target.files[0]); };
    const semCamera = txt => { ov.classList.add('sem-cam'); $('.leitor-msg').textContent = txt; botao.hidden = true; $('[data-outra]').hidden = false; };

    botao.onclick = () => {
      if (botao.disabled || !video.videoWidth) return;
      botao.disabled = true;
      // Fica só com o que aparecia na tela (o vídeo é cortado para preencher o quadro)
      const W = video.videoWidth, H = video.videoHeight, a = video.getBoundingClientRect(), e = Math.max(a.width / W, a.height / H);
      const sw = Math.min(W, a.width / e), sh = Math.min(H, a.height / e), cv = $('.congelado');
      cv.width = Math.round(sw); cv.height = Math.round(sh);
      cv.getContext('2d').drawImage(video, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
      cv.hidden = false; ov.classList.add('clique'); navigator.vibrate?.(30); parar();
      cv.toBlob(b => setTimeout(() => { fim(b); cv.width = cv.height = 0; }, 180), 'image/jpeg', .88);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { semCamera('Este navegador não abre a câmera aqui dentro.'); return; }
      try { stream = await abrirCamera(VIDEO); }
      catch (e) { if (!acabou) semCamera(e?.name === 'NotAllowedError' ? 'A câmera está bloqueada para o Carrinho. Libere nas permissões do navegador.' : 'Não consegui abrir a câmera aqui dentro.'); return; }
      if (acabou) { parar(); return; }
      video.srcObject = stream; await video.play().catch(() => { });
      if (acabou) return;
      botao.disabled = false;
      const track = stream.getVideoTracks()[0], caps = track.getCapabilities?.() || {}, por = c => track.applyConstraints({ advanced: [c] }).catch(() => { });
      if (caps.focusMode?.includes('continuous')) por({ focusMode: 'continuous' });
      if (caps.torch) { const b = $('[data-luz]'); let luz = false; b.hidden = false; b.onclick = () => { luz = !luz; b.setAttribute('aria-pressed', luz); por({ torch: luz }); }; }
    })();
  });
}
