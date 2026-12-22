// Caixa de feira: o que você sempre leva, em pé, para passar com o dedo.
import { esc } from './util.js';
import { figura, corDe } from './capa.js';
import { ICON } from './ui.js';

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let ultima = 0;

export function montarCaixa(el, X, { sub, tem, alternar }) {
  el.innerHTML = `<div class="cx" tabindex="0" role="group" aria-label="O que você sempre leva. Use as setas para passar"><div class="discos">${X.map(p => `<span class="disco" style="--c:${corDe(p)}">${figura(p)}</span>`).join('')}</div>
    <svg class="caixote" viewBox="0 0 300 74" preserveAspectRatio="none" aria-hidden="true"><path d="M6 4h288v18H6z" fill="#E3BE7A"/><path d="M6 28h288v18H6z" fill="#D7B06A"/><path d="M6 52h288v18H6z" fill="#CBA35C"/><rect x="8" y="0" width="16" height="74" rx="3" fill="#B98C45"/><rect x="276" y="0" width="16" height="74" rx="3" fill="#B98C45"/></svg></div>
    <div class="cx-i"><div><b id="cx-n"></b><small id="cx-s"></small></div><button type="button" class="redondo" id="cx-a"></button></div>`;
  const cx = el.querySelector('.cx'), D = el.querySelector('.discos'), nome = el.querySelector('#cx-n'), s = el.querySelector('#cx-s'), b = el.querySelector('#cx-a');
  const lim = v => Math.max(0, Math.min(X.length - 1, v));
  let pos = lim(ultima), alvo = pos, quadro = 0, atual = -1;
  const botao = () => { const p = X[atual], on = tem(p); b.classList.toggle('on', on); b.innerHTML = on ? ICON.check : ICON.mais1; b.setAttribute('aria-label', on ? `Tirar ${p.nome} da lista` : `Pôr ${p.nome} na lista`); };
  const pintar = () => {
    const w = D.offsetWidth;
    [...D.children].forEach((c, i) => {
      const d = i - pos;
      if (d < 0) { const k = Math.min(1, -d); c.style.transform = `translateY(${-w * .3 * (1 - k)}px) translateZ(${20 - d * 12}px) rotateX(${-k * 66}deg)`; c.style.opacity = Math.max(0, Math.min(1, 2 + d)); c.style.setProperty('--s', k * .3); }
      else { c.style.transform = `translateY(${-w * .3 - Math.min(d, 3) * w * .125}px) translateZ(${-d * w * .17}px)`; c.style.opacity = Math.max(0, Math.min(1, 4 - d)); c.style.setProperty('--s', Math.min(.5, d * .14)); }
      c.style.zIndex = 100 - i; c.style.visibility = d < -2 || d >= 4 ? 'hidden' : '';
    });
    const i = lim(Math.round(pos));
    if (i !== atual) { if (atual >= 0) navigator.vibrate?.(6); atual = ultima = i; nome.textContent = X[i].nome; s.innerHTML = sub(X[i]); botao(); }
  };
  const correr = () => { cancelAnimationFrame(quadro); if (calmo()) { pos = alvo; pintar(); return; } const f = () => { if (!cx.isConnected) return; pos += (alvo - pos) * .2; if (Math.abs(alvo - pos) < .003) { pos = alvo; pintar(); return; } pintar(); quadro = requestAnimationFrame(f); }; f(); };
  let x0 = null, p0 = 0, ult = 0, vel = 0, quando = 0;
  cx.onpointerdown = e => { x0 = ult = e.clientX; p0 = pos; vel = 0; cancelAnimationFrame(quadro); cx.setPointerCapture(e.pointerId); };
  cx.onpointermove = e => { if (x0 == null) return; vel = vel * .6 + (ult - e.clientX) * .4; ult = e.clientX; quando = Date.now(); pos = Math.max(-.3, Math.min(X.length - .7, p0 + (x0 - e.clientX) / (D.offsetWidth * .6))); pintar(); };
  cx.onpointerup = cx.onpointercancel = e => { if (x0 == null) return; const d = e.clientX - x0; x0 = null;
    if (Math.abs(d) < 6 && e.type === 'pointerup') { const r = cx.getBoundingClientRect(), f = (e.clientX - r.left) / r.width; alvo = lim(Math.round(pos) + (f > .66 ? 1 : f < .33 ? -1 : 0)); }
    else alvo = lim(Math.round(pos + (Date.now() - quando < 90 ? vel * .07 : 0))); correr(); };
  cx.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { alvo = lim(Math.round(pos) + d); correr(); } };
  b.onclick = () => { const p = X[atual], c = D.children[atual]; alternar(p); botao(); navigator.vibrate?.(20); if (tem(p) && !calmo()) c.animate([{ translate: '0 0' }, { translate: '0 -22px', easing: 'ease-in' }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.4,1)' }); };
  pintar(); requestAnimationFrame(pintar);
  return { atualizar: botao };
}
