// Desenhos do app: o carrinho que enche com os seus produtos, a fachada dos mercados e o preço de etiqueta.
import { ilustracaoDe } from './ilustracoes.js';
import { corOk, esc } from './util.js';

export const TINTA = '#17130C';
const tubo = (d, cor, w = 8) => `<path d="${d}" stroke="${TINTA}" stroke-width="${w + 5}"/><path d="${d}" stroke="${cor}" stroke-width="${w}"/>`;
const VERDE = '#2E7D5B';

// Lugares dentro do carrinho: [x, y, tamanho, giro]. Primeiro o fundo do cesto, depois o que aparece por cima.
const LUGARES = [
  [66, 98, 88, -5], [176, 94, 88, 6], [122, 100, 84, 3], [40, 40, 88, -10],
  [168, 34, 90, 9], [102, 24, 96, -3], [214, 78, 72, 14], [208, 46, 74, 16],
  [66, -4, 76, -14], [164, -8, 78, 12], [116, -22, 80, 4], [22, 78, 68, -12]
];

export function carrinho(imgs = [], cls = '') {
  const pos = LUGARES.slice(0, Math.min(imgs.length, LUGARES.length)).map((l, i) => ({ l, i, src: imgs[i] }));
  const itens = pos.slice().reverse().map(({ l: [x, y, t, g], i, src }) =>
    `<g transform="translate(${x} ${y}) rotate(${g} ${t / 2} ${t / 2})"><image class="ci" style="--k:${i}" href="${src}" width="${t}" height="${t}"/></g>`).join('');
  let grade = '';
  for (let i = 1; i < 9; i++) { const a = 40 + i * 25.6, b = 62 + i * 20.6; grade += `M${a.toFixed(1)} 102L${b.toFixed(1)} 184`; }
  return `<svg class="carrinho ${cls}" viewBox="8 -24 336 284" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <ellipse class="chao" cx="172" cy="246" rx="138" ry="11"/>
    <g class="cc">${itens}
      <path d="${grade}M47 128H262M55 156H254" stroke="${TINTA}" stroke-width="3"/>
      ${tubo('M36 100L62 184H246L272 96', VERDE, 7)}
      ${tubo('M272 96L292 44Q296 32 308 32', VERDE, 8)}
      ${tubo('M246 184L258 210', VERDE, 7)}${tubo('M62 184L82 212H262', VERDE, 7)}
      ${tubo('M30 100L274 92', '#D5511F', 9)}${tubo('M306 33L334 28', '#D5511F', 11)}
      ${[[96, 230], [246, 230]].map(([x, y]) => `<g class="roda"><circle cx="${x}" cy="${y}" r="15" fill="#4A4A44" stroke="${TINTA}" stroke-width="5"/><circle cx="${x}" cy="${y}" r="5" fill="#FFFBD6"/><path d="M${x} ${y - 9}v3" stroke="#FFFBD6" stroke-width="3"/></g>`).join('')}
    </g></svg>`;
}
export const imagensDe = (itens, prod, cat) => itens.map(it => {
  const p = it.produtoId && prod(it.produtoId);
  return ilustracaoDe(p ? (p.grupo || p.nome) + ' ' + p.nome : it.nome, cat(p ? p.categoriaId : it.categoriaId)?.nome);
});

// Fachada pequena, no lugar da bolinha de cor do mercado
export const loja = (cor, t = 30) => { const c = corOk(cor); return `<svg class="loja" viewBox="0 0 32 30" width="${t}" height="${t * 30 / 32}" aria-hidden="true" stroke="${TINTA}" stroke-width="2" stroke-linejoin="round"><path d="M5 13h22v15H5z" fill="#FFFBD6"/><path d="M18 18h5v10h-5z" fill="${c}"/><path d="M8.500 18h6v5h-6z" fill="#BFE0D2"/><path d="M5 2h22l3 9a3.500 3.500 0 0 1-7 0 3.500 3.500 0 0 1-7 0 3.500 3.500 0 0 1-7 0 3.500 3.500 0 0 1-7 0z" fill="${c}"/><path d="M10.500 2L9 11a3.500 3.500 0 0 0 7 0V2zM21.500 2L23 11a3.500 3.500 0 0 0 7 0L27 2z" fill="#FFFBD6"/></svg>`; };
export const toldo = cor => `<span class="toldo" style="--m:${corOk(cor)}" aria-hidden="true"></span>`;

// Preço de etiqueta: R$ pequeno, reais grandes, centavos no alto
export function preco(v, sufixo = '') {
  if (v == null || isNaN(v)) return '<span class="pz vz">—</span>';
  const [r, c] = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(',');
  return `<span class="pz"><i>R$</i>${v < 0 ? '−' : ''}${r}<sup>,${c}</sup>${sufixo ? `<em>${esc(sufixo)}</em>` : ''}</span>`;
}
// Texto claro ou escuro, o que ler melhor em cima da cor
export function sobre(cor) {
  const h = corOk(cor).slice(1), l = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .04 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return .2126 * l[0] + .7152 * l[1] + .0722 * l[2] > .22 ? TINTA : '#FFFBD6';
}
export const placa = (c, n) => `<h2 class="placa" style="--m:${corOk(c.cor)};color:${sobre(c.cor)}">${esc(c.nome)}${n ? `<span>${n}</span>` : ''}</h2>`;
