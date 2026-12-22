// Movimentos maiores, cada um num momento certo: preço que mudou, compra completa, menu que desliza e campos preenchidos pela IA.
// Regras: curtos, nunca bloqueiam o toque e somem com "Remover animações" ligado no Android.
export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fim = a => a.finished.catch(() => { });

// ---------- O produto pula do bloco para o carrinho. Se o preço mudou, para no meio da tela e leva um carimbo.
export function voar(img, alvo, mudou) {
  if (!img || !alvo || calmo()) return false;
  const o = img.getBoundingClientRect(), a = alvo.getBoundingClientRect(), cx = document.createElement('div');
  cx.className = 'voa'; cx.setAttribute('aria-hidden', 'true'); cx.style.cssText = `left:${o.left}px;top:${o.top}px;width:${o.width}px;height:${o.height}px`;
  const v = img.cloneNode(); v.removeAttribute('style'); cx.append(v); document.body.append(cx);
  const meio = [o.left + o.width / 2, o.top + o.height / 2], dx = a.left + a.width * .42 - meio[0], dy = Math.max(a.top, -60) + a.height * .3 - meio[1];
  const cair = `translate(${dx}px,${dy}px) scale(.5) rotate(-40deg)`, some = { transform: `translate(${dx}px,${dy}px) scale(.38) rotate(-40deg)`, opacity: 0 };
  if (!mudou) {
    navigator.vibrate?.(25);
    fim(cx.animate([{ transform: 'none' }, { transform: 'scale(1.5) rotate(-8deg)', offset: .28, easing: 'cubic-bezier(.5,0,.8,.7)' }, { transform: cair, opacity: 1, offset: .95 }, some], { duration: 620, easing: 'ease-out' })).then(() => cx.remove());
    return true;
  }
  const mx = innerWidth / 2 - meio[0], my = innerHeight * .4 - meio[1], centro = `translate(${mx}px,${my}px) scale(2)`;
  const c = document.createElement('div'); c.className = 'carimbo ' + (mudou.v > 0 ? 'subiu' : 'caiu'); c.style.top = innerHeight * .4 + 80 + 'px';
  c.innerHTML = `<b>${mudou.texto}</b><span>${mudou.era}</span>`; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  // 0 a 300 ms: vem ao centro. 300: carimbo bate. Até 1100: dá tempo de ler. Depois cai no carrinho.
  c.animate([{ transform: 'translate(-50%,-50%) scale(2.6) rotate(-16deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.9) rotate(-7deg)', opacity: 1, offset: .62 }, { transform: 'translate(-50%,-50%) rotate(-7deg)', opacity: 1 }], { duration: 230, delay: 270, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'both' });
  setTimeout(() => navigator.vibrate?.(mudou.v > 0 ? [18, 40, 18] : 25), 420);
  fim(c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, delay: 1120, fill: 'forwards' })).then(() => c.remove());
  fim(cx.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.9,.3,1)' }, { transform: centro, offset: .17 }, { transform: centro, offset: .25 }, { transform: `translate(${mx}px,${my + 8}px) scale(2.120,1.8)`, offset: .27 }, { transform: centro, offset: .33 }, { transform: centro, offset: .69 }, { transform: `translate(${mx}px,${my - 14}px) scale(1.95,2.1)`, offset: .75, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: cair, opacity: 1, offset: .97 }, some], { duration: 1620 })).then(() => cx.remove());
  return true;
}

// ---------- Compra completa: o carrinho cheio balança e solta papel picado
let festaEm = 0;
const FESTA = 1100;
// Se a tela for redesenhada no meio, a animação continua de onde estava
export function continuarFesta(svg) { const d = Date.now() - festaEm; if (svg && d < FESTA) { svg.style.setProperty('--quando', -d + 'ms'); svg.classList.add('festa'); } }
export function festejar(sel, espera = 0) {
  if (calmo()) return;
  setTimeout(() => {
    const s = document.querySelector(sel); if (!s) return;
    festaEm = Date.now(); continuarFesta(s); navigator.vibrate?.([20, 60, 20, 60, 30]);
    const r = s.getBoundingClientRect(); if (r.bottom < 0) return;
    const cores = ['#E69033', '#FFFBD6', '#D5511F', '#35A565', '#D3C287'];
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i'); p.className = 'papelzinho'; p.style.cssText = `left:${r.left + r.width * .45}px;top:${r.top + r.height * .35}px;background:${cores[i % 5]}`; document.body.append(p);
      const g = (i / 15 - .5) * 2, x = g * r.width * .95, y = -70 - (i * 37 % 60);
      fim(p.animate([{ transform: 'scale(.4)', easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: `translate(${x * .7}px,${y}px) rotate(${g * 200}deg)`, opacity: 1, offset: .35, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${x}px,${150 + i * 23 % 70}px) rotate(${g * 620}deg)`, opacity: 0 }], { duration: 1000 + i * 23 % 260, delay: 130, fill: 'both' })).then(() => p.remove());
    }
  }, espera);
}
// Ao fechar a compra, o carrinho pega impulso e sai rolando
export async function sairRolando(svg) {
  const r = svg?.getBoundingClientRect(); if (!r || calmo() || r.bottom < 40) return;
  svg.classList.remove('festa'); svg.querySelectorAll('.roda').forEach(x => x.animate([{ transform: 'none' }, { transform: 'rotate(-50deg)', offset: .3 }, { transform: 'rotate(720deg)' }], { duration: 470, fill: 'forwards' }));
  svg.querySelector('.cc').animate([{ transform: 'none' }, { transform: 'skewX(7deg)', offset: .3 }, { transform: 'skewX(-13deg)', offset: .6 }, { transform: 'skewX(-13deg)' }], { duration: 470, fill: 'forwards' });
  await fim(svg.animate([{ transform: 'none', easing: 'ease-out' }, { transform: 'translateX(-16px)', offset: .3, easing: 'cubic-bezier(.6,0,.9,.6)' }, { transform: `translateX(${innerWidth - r.left + 30}px)` }], { duration: 470, fill: 'forwards' }));
}

// ---------- Menu: a pílula laranja estica até a aba tocada e os ícones abrem espaço
let menu = null;
export function deslizarMenu(app) {
  const nav = app.querySelector('.nav > div'); if (!nav || nav.querySelector('.pilula')) return;
  const as = [...nav.children], on = as.findIndex(a => a.classList.contains('on')); if (on < 0) return;
  const agora = { on, w: nav.offsetWidth, r: as.map(a => [a.offsetLeft, a.offsetWidth]) }, antes = menu; menu = agora;
  if (!antes || antes.on === on || antes.w !== agora.w || calmo()) return;
  const [x0, w0] = antes.r[antes.on], [x1, w1] = agora.r[on], pil = document.createElement('i');
  pil.className = 'pilula'; nav.prepend(pil); nav.classList.add('desliza');
  const t = { duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)' }, e = Math.min(x0, x1), d = Math.max(x0 + w0, x1 + w1), larg = d - e;
  const a = pil.animate([{ left: x0 + 'px', width: w0 + 'px' }, { left: (x1 > x0 ? d - larg * .82 : e) + 'px', width: larg * .82 + 'px', offset: .42 }, { left: x1 + 'px', width: w1 + 'px' }], t);
  as.forEach((el, i) => { const c0 = antes.r[i][0] + antes.r[i][1] / 2, c1 = agora.r[i][0] + agora.r[i][1] / 2; if (i !== on && Math.abs(c0 - c1) > 1) el.animate([{ transform: `translateX(${c0 - c1}px)` }, { transform: 'none' }], t); });
  as[on].querySelector('span')?.animate([{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 0, offset: .35 }, { opacity: 1, transform: 'none' }], t);
  fim(a).then(() => { pil.remove(); nav.classList.remove('desliza'); });
}

// ---------- Campos que a IA preencheu acendem um a um
export function acenderCampos(campos) {
  const l = campos.filter(Boolean); if (!l.length) return;
  if (scrollY < 120 && !/INPUT|SELECT/.test(document.activeElement?.tagName || '')) l[0].closest('.fld')?.scrollIntoView({ block: 'center', behavior: calmo() ? 'auto' : 'smooth' });
  if (calmo()) return;
  l.forEach((c, i) => { c.style.setProperty('--i', i); c.classList.remove('preencheu'); void c.offsetWidth; c.classList.add('preencheu'); });
  setTimeout(() => l.forEach(c => c.classList.remove('preencheu')), 900 + l.length * 170);
}
