// Navegação: ir, trocar e voltar sem deixar o botão "voltar" do Android preso ou em círculo.
// Folhas, avisos e leitor são "camadas": o voltar fecha a camada de cima e fica na mesma tela.
import { esquecerTela, recuarPilha } from './anim.js';

let voltando = false, relogio = null;
const fila = [], camadas = [];
// history.back() só acontece depois; o que vier em seguida espera a volta terminar
const quandoPuder = fn => { if (voltando) fila.push(fn); else fn(); };
function liberar() { if (!voltando) return; clearTimeout(relogio); voltando = false; while (fila.length && !voltando) fila.shift()(); }
function recuar(n = 1) { voltando = true; relogio = setTimeout(liberar, 600); history.go(-n); }

window.addEventListener('popstate', () => {
  if (voltando) { setTimeout(liberar, 0); return; }
  const c = camadas.pop(); if (c) { c.viva = false; c.fechar(); }
});

// Abre uma camada; devolve a função que a encerra quando ela fecha por um botão
export function abrirCamada(fechar) {
  const c = { fechar, viva: true, posta: false };
  camadas.push(c);
  quandoPuder(() => { if (c.viva) { history.pushState({ camada: true }, ''); c.posta = true; } });
  return () => {
    if (!c.viva) return;
    c.viva = false; const i = camadas.indexOf(c); if (i >= 0) camadas.splice(i, 1);
    if (c.posta) quandoPuder(() => { if (history.state?.camada) recuar(); });
  };
}
const fecharCamadas = () => { let posta = false; while (camadas.length) { const c = camadas.pop(); c.viva = false; posta ||= c.posta; c.fechar(); } return posta; };

// Vai para outra tela. Se havia uma camada aberta, a tela nova ocupa o lugar dela no histórico
export const go = h => quandoPuder(() => { if (fecharCamadas()) location.replace(h); else location.hash = h; });
// Troca a tela atual por outra: o voltar não passa mais por ela (formulário já salvo, compra já fechada)
export const trocar = h => quandoPuder(() => { fecharCamadas(); esquecerTela(); location.replace(h); });
// Volta até uma tela por onde você já passou; se não passou por ela, troca
export const voltarPara = h => quandoPuder(() => {
  fecharCamadas();
  const nav = window.navigation, es = nav?.currentEntry ? nav.entries() : [];
  let i = es.length ? nav.currentEntry.index - 1 : -1;
  while (i >= 0 && new URL(es[i].url).hash !== h) i--;
  if (i < 0) { esquecerTela(); location.replace(h); return; }
  recuarPilha(h); recuar(nav.currentEntry.index - i);
});

// Links dentro de uma folha seguem a mesma regra
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#/"]'); if (!a || !camadas.length || a.dataset.voltar != null) return;
  e.preventDefault(); go(a.getAttribute('href'));
});

// Pedido que vale uma vez: abrir o preço deste item ao chegar na compra
let pedido = null;
export const pedirPreco = id => { pedido = id; };
export const tomarPedido = () => { const p = pedido; pedido = null; return p; };

// Impede que dois toques rápidos executem a mesma ação duas vezes
export const umaVez = fn => { let feito = false; return (...a) => { if (feito) return; if (fn(...a) !== false) feito = true; }; };
