// Cadastro em andamento, guardado no aparelho enquanto você está no formulário.
// Só sobra algo aqui se o app foi fechado no meio (falta de memória, bateria): aí ele reabre no mesmo ponto.
const CHAVE = 'cadastroAberto', VALE = 30 * 60000;
const noForm = () => location.hash.startsWith('#/produto-form/');
let t = null;

export function guardarRascunho(campos) {
  clearTimeout(t);
  t = setTimeout(() => {
    if (!noForm() || !(campos.nome || campos.codigo || campos.fotoShare)) return;
    try { localStorage.setItem(CHAVE, JSON.stringify({ quando: Date.now(), hash: location.hash.replace(/([?&])r=1&?/, '$1').replace(/[?&]$/, ''), campos })); } catch { }
  }, 150);
}
export function esquecerRascunho() { clearTimeout(t); localStorage.removeItem(CHAVE); }
window.addEventListener('hashchange', () => { if (!noForm()) esquecerRascunho(); });

// Ao abrir o app: devolve a tela onde o cadastro parou, ou null
export function retomarRascunho() {
  let r = null; try { r = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { }
  localStorage.removeItem(CHAVE);
  if (!r || Date.now() - r.quando > VALE || !/^#\/produto-form\//.test(r.hash)) return null;
  sessionStorage.setItem('rascunhoProduto', JSON.stringify(r.campos));
  return r.hash + (r.hash.includes('?') ? '&' : '?') + 'r=1';
}
