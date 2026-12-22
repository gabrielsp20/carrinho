// Apagar com desfazer: o bloco é picotado em tiras e, por 6 segundos, dá para trazer de volta.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = 12;

function tiras(el) {
  const r = el.getBoundingClientRect(), cx = document.createElement('div');
  cx.className = 'picote' + (el.closest('.folha, .sheet') ? ' claro' : ''); cx.setAttribute('aria-hidden', 'true');
  cx.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  const lista = [];
  for (let k = 0; k < N; k++) {
    const t = el.cloneNode(true); t.removeAttribute('data-item'); t.removeAttribute('data-it');
    t.style.cssText = `position:absolute;inset:0;width:100%;height:100%;margin:0;visibility:visible;animation:none;clip-path:inset(0 ${r.width - (k + 1) * r.width / N}px 0 ${k * r.width / N}px);transform-origin:${(k + .5) * r.width / N}px 50%`;
    cx.append(t);
    const g = (k * 37 % 11 - 5) * 7, q = 150 + (k * 53 % 9) * 14;
    lista.push([t, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(14px)', opacity: 1, offset: .25 }, { transform: `translate(${g / 2}px,${q}px) rotate(${g}deg)`, opacity: 0 }], k * 13]);
  }
  document.body.append(cx);
  return { cx, lista };
}
function picotar(el) {
  if (!el || calmo()) return;
  navigator.vibrate?.([10, 20, 10, 20, 10]);
  const { cx, lista } = tiras(el); el.style.visibility = 'hidden';
  Promise.all(lista.map(([t, q, d]) => t.animate(q, { duration: 700, delay: d, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'both' }).finished.catch(() => { }))).then(() => cx.remove());
}
function remontar(seletor) {
  if (calmo()) return;
  setTimeout(() => {
    const el = document.querySelector(seletor); if (!el) return;
    el.classList.remove('entrou'); el.style.animation = 'none';
    const { cx, lista } = tiras(el); el.style.visibility = 'hidden'; navigator.vibrate?.(20);
    Promise.all(lista.map(([t, q, d]) => t.animate(q.slice().reverse().map(({ offset, ...x }) => x), { duration: 420, delay: d, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }).finished.catch(() => { }))).then(() => { cx.remove(); const e = document.querySelector(seletor); if (e) e.style.visibility = ''; });
  }, 60);
}

let barra = null, relogio = null, volta = null;
function fechar() { clearTimeout(relogio); volta = null; barra?.classList.remove('on'); }
export function apagarComDesfazer({ el, texto, apagar, voltar, seletor }) {
  picotar(el); apagar();
  if (!barra) {
    barra = document.createElement('div'); barra.id = 'desfazer'; barra.setAttribute('role', 'status');
    barra.innerHTML = '<span></span><button type="button">Desfazer</button><i></i>'; document.body.append(barra);
    barra.querySelector('button').onclick = () => { const f = volta; fechar(); f && f(); };
  }
  barra.querySelector('span').textContent = texto;
  volta = () => { voltar(); if (seletor) remontar(seletor); };
  requestAnimationFrame(() => barra.classList.add('on'));
  const i = barra.querySelector('i'); i.getAnimations().forEach(a => a.cancel());
  i.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 6000, fill: 'forwards' });
  clearTimeout(relogio); relogio = setTimeout(fechar, 6000);
}
