// Ilustrações genéricas para produtos sem foto, escolhidas pelo nome (ou pela categoria).
// Desenhos simples no estilo do app, em SVG, para não depender de internet.
import { norm } from './util.js';

const G = '#0B4D2E', O = '#D5511F', A = '#E69033', C = '#FFFBD6', K = '#D3C287', R = '#AE1A22', L = '#7FB069', M = '#6B3E22', B = '#4E7FA6';
const s = (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${d}</svg>`;
const saco = (corpo, faixa, extra = '') => `<path d="M24 22h48l4 62H20z" fill="${corpo}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><path d="M24 22l4-8h40l4 8" fill="${faixa}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/>${extra}`;
const frasco = (corpo, tampa, rot = C) => `<rect x="38" y="10" width="20" height="12" rx="3" fill="${tampa}"/><path d="M34 22h28l4 10v50a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4V32z" fill="${corpo}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><rect x="34" y="46" width="28" height="20" rx="3" fill="${rot}"/>`;
const caixa = (corpo, faixa) => `<path d="M22 26h52v58H22z" fill="${corpo}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><path d="M22 26l8-10h36l8 10" fill="${faixa}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><rect x="30" y="44" width="36" height="22" rx="4" fill="${C}"/>`;
const lata = (corpo, faixa) => `<ellipse cx="48" cy="22" rx="22" ry="7" fill="${K}" stroke="${G}" stroke-width="3"/><path d="M26 22v54c0 4 10 8 22 8s22-4 22-8V22" fill="${corpo}" stroke="${G}" stroke-width="3"/><rect x="26" y="42" width="44" height="18" fill="${faixa}"/>`;
const bandeja = (carne) => `<path d="M10 58h76l-6 18H16z" fill="${K}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/>${carne}`;

const ART = {
  acucar: saco('#FFFFFF', B, `<rect x="30" y="44" width="36" height="20" rx="3" fill="${B}"/><rect x="40" y="49" width="7" height="7" fill="#fff"/><rect x="49" y="49" width="7" height="7" fill="#fff"/>`),
  arroz: saco(C, K, `<rect x="28" y="44" width="40" height="22" rx="4" fill="${G}"/><ellipse cx="40" cy="55" rx="3" ry="2" fill="${C}"/><ellipse cx="48" cy="52" rx="3" ry="2" fill="${C}"/><ellipse cx="56" cy="57" rx="3" ry="2" fill="${C}"/>`),
  feijao: saco('#F3E3C2', O, `<ellipse cx="40" cy="56" rx="6" ry="4" fill="#9A5B34"/><ellipse cx="54" cy="50" rx="6" ry="4" fill="#9A5B34"/><ellipse cx="52" cy="62" rx="6" ry="4" fill="#9A5B34"/>`),
  farinha: saco('#FFFFFF', A, `<path d="M36 64c4-12 20-12 24 0z" fill="${K}"/>`),
  cuscuz: saco('#F7D774', A, `<circle cx="40" cy="54" r="3" fill="${A}"/><circle cx="50" cy="58" r="3" fill="${A}"/><circle cx="56" cy="50" r="3" fill="${A}"/>`),
  milho: `<path d="M48 12c12 0 18 18 18 38s-8 34-18 34-18-14-18-34 6-38 18-38z" fill="#F2C230" stroke="#8A6A1C" stroke-width="3"/><path d="M38 30h20M36 42h24M36 54h24M38 66h20M48 14v68" stroke="#C99A1E" stroke-width="2.5"/><path d="M30 60c-10 6-12 18-8 26 8-2 16-10 20-18M66 60c10 6 12 18 8 26-8-2-16-10-20-18" fill="${L}" stroke="${G}" stroke-width="2.5"/>`,
  cafe: `<path d="M28 16h40l6 68H22z" fill="#3B2418" stroke="#1E120C" stroke-width="3" stroke-linejoin="round"/><rect x="26" y="40" width="44" height="16" fill="${A}"/><path d="M40 68c0-6 8-6 8-12m4 12c0-6 8-6 8-12" stroke="${C}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  macarrao: `<path d="M26 14h44l4 70H22z" fill="#F7D774" stroke="#8A6A1C" stroke-width="3" stroke-linejoin="round"/><path d="M34 26v50M42 26v50M50 26v50M58 26v50" stroke="#E2B13C" stroke-width="4"/><rect x="22" y="44" width="52" height="16" fill="${O}"/>`,
  molho: lata(R, C).replace('</svg>', '') + `<circle cx="48" cy="51" r="6" fill="${R}"/><path d="M48 45l-3-3m3 3l3-3" stroke="${L}" stroke-width="2"/>`,
  oleo: `<path d="M42 10h12v10H42z" fill="${A}"/><path d="M38 20h20l6 14v48a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4V34z" fill="#F7D774" stroke="#8A6A1C" stroke-width="3" stroke-linejoin="round"/><rect x="34" y="50" width="28" height="16" fill="${G}"/>`,
  sal: caixa('#FFFFFF', B),
  biscoito: `<rect x="16" y="30" width="64" height="40" rx="8" fill="${A}" stroke="#8A4E14" stroke-width="3"/><circle cx="30" cy="42" r="2.5" fill="#8A4E14"/><circle cx="48" cy="42" r="2.5" fill="#8A4E14"/><circle cx="66" cy="42" r="2.5" fill="#8A4E14"/><circle cx="39" cy="58" r="2.5" fill="#8A4E14"/><circle cx="57" cy="58" r="2.5" fill="#8A4E14"/>`,
  cereal: lata('#F3E3C2', A),
  leite: `<path d="M30 30h36v56H30z" fill="#fff" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><path d="M30 30l8-14h20l8 14z" fill="${G}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><rect x="40" y="10" width="16" height="6" fill="${A}"/><path d="M30 58c10-6 26 6 36 0v28H30z" fill="#DCEAF2"/>`,
  manteiga: `<rect x="14" y="40" width="68" height="34" rx="6" fill="#F7D774" stroke="#8A6A1C" stroke-width="3"/><path d="M14 52h68" stroke="#E2B13C" stroke-width="3"/><rect x="28" y="28" width="40" height="14" rx="4" fill="#FFF1B0" stroke="#8A6A1C" stroke-width="3"/>`,
  queijo: `<path d="M14 66l62-30 8 6v28H14z" fill="#F7D774" stroke="#8A6A1C" stroke-width="3" stroke-linejoin="round"/><circle cx="40" cy="62" r="5" fill="#E2B13C"/><circle cx="62" cy="56" r="4" fill="#E2B13C"/><circle cx="72" cy="66" r="3" fill="#E2B13C"/>`,
  iogurte: `<path d="M28 30h40l-4 50H32z" fill="#fff" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><rect x="24" y="22" width="48" height="10" rx="3" fill="#C2577E"/><circle cx="48" cy="56" r="8" fill="#F2B8C9"/>`,
  ovo: `<rect x="14" y="50" width="68" height="26" rx="6" fill="${K}" stroke="#7A6A30" stroke-width="3"/><ellipse cx="32" cy="46" rx="10" ry="13" fill="#F6E6CF" stroke="#7A6A30" stroke-width="2"/><ellipse cx="50" cy="44" rx="10" ry="13" fill="#fff" stroke="#7A6A30" stroke-width="2"/><ellipse cx="66" cy="47" rx="9" ry="12" fill="#F6E6CF" stroke="#7A6A30" stroke-width="2"/>`,
  carne: bandeja(`<path d="M22 54c0-14 16-22 30-20s22 10 20 20-12 10-26 10-24 2-24-10z" fill="#C44A3A" stroke="#7A1E14" stroke-width="3"/><path d="M34 46c8-4 20-4 28 2" stroke="#F3C9C0" stroke-width="3" fill="none"/>`),
  frango: `<path d="M58 22c14 0 22 14 16 26-4 8-14 10-20 8l-8 4c-6-6-8-18-2-28 4-6 8-10 14-10z" fill="#E2A15A" stroke="#8A4E14" stroke-width="3" stroke-linejoin="round"/><path d="M46 60L32 74" stroke="#17130C" stroke-width="15" stroke-linecap="round"/><path d="M46 60L32 74" stroke="#F3E3C2" stroke-width="8" stroke-linecap="round"/><circle cx="28" cy="74" r="6" fill="#F3E3C2"/><circle cx="32" cy="80" r="6" fill="#F3E3C2"/>`,
  linguica: bandeja(`<path d="M18 52c6-14 22-14 30-6s24 8 30-6" stroke="#9E3B2A" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M18 52c6-14 22-14 30-6s24 8 30-6" stroke="#C85A44" stroke-width="6" fill="none" stroke-linecap="round"/>`),
  peixe: `<path d="M14 48c14-18 44-18 58 0-14 18-44 18-58 0z" fill="#8FB3C9" stroke="${G}" stroke-width="3"/><path d="M72 48l14-12v24z" fill="#8FB3C9" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><circle cx="28" cy="44" r="3" fill="${G}"/>`,
  pao: `<ellipse cx="48" cy="54" rx="32" ry="20" fill="${A}" stroke="#8A4E14" stroke-width="3"/><path d="M30 50l8-8m4 14l10-12m6 14l8-10" stroke="#8A4E14" stroke-width="3" stroke-linecap="round"/>`,
  batata: `<path d="M24 34h48l-6 50H30z" fill="${R}" stroke="#6A0E12" stroke-width="3" stroke-linejoin="round"/><path d="M30 34l-2-22M38 34l-1-26M46 34V10M54 34l1-24M62 34l2-20M68 34l3-14" stroke="#F2C230" stroke-width="5" stroke-linecap="round"/><path d="M24 34h48" stroke="#6A0E12" stroke-width="3"/>`,
  banana: `<path d="M20 30c8 34 36 48 62 34-24 4-44-10-52-36z" fill="#F2C230" stroke="#8A6A1C" stroke-width="3" stroke-linejoin="round"/><path d="M18 26l6 4" stroke="#5B4A1A" stroke-width="5" stroke-linecap="round"/>`,
  tomate: `<circle cx="48" cy="54" r="28" fill="${R}"/><ellipse cx="38" cy="44" rx="7" ry="4" fill="#fff" opacity=".35"/><path d="M48 28l-10-6 6 10-12 2 12 4-4 10 8-8 8 8-4-10 12-4-12-2 6-10z" fill="${L}" stroke="${G}" stroke-width="2" stroke-linejoin="round"/>`,
  cebola: `<path d="M48 18c-4 8-26 20-26 40a26 26 0 0 0 52 0c0-20-22-32-26-40z" fill="#C98A4B" stroke="#7A4A1C" stroke-width="3"/><path d="M48 30v46M38 40c-4 10-4 24 2 34M58 40c4 10 4 24-2 34" stroke="#7A4A1C" stroke-width="2" fill="none"/>`,
  alho: `<path d="M48 16c-6 10-28 22-24 42 4 18 44 18 48 0 4-20-18-32-24-42z" fill="#F6EEDC" stroke="#8A7A5A" stroke-width="3"/><path d="M48 24v50M36 38c-4 10-2 26 4 34M60 38c4 10 2 26-4 34" stroke="#C9BC98" stroke-width="2" fill="none"/>`,
  fruta: `<circle cx="48" cy="54" r="26" fill="${O}"/><path d="M48 28c0-8 4-12 10-14" stroke="${M}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M52 24c8-6 16-4 20 2-8 4-16 4-20-2z" fill="${L}"/>`,
  verdura: `<path d="M48 84c-20 0-30-16-26-34 4-14 14-18 26-30 12 12 22 16 26 30 4 18-6 34-26 34z" fill="${L}" stroke="${G}" stroke-width="3"/><path d="M48 84V30M48 52l-12-10M48 64l14-12" stroke="${G}" stroke-width="2.5"/>`,
  refrigerante: `<rect x="40" y="8" width="16" height="8" rx="2" fill="${R}"/><path d="M38 16h20c0 8 8 10 8 20v44a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V36c0-10 8-12 8-20z" fill="#5A2A1A" stroke="${G}" stroke-width="3"/><rect x="30" y="44" width="36" height="18" fill="${R}"/>`,
  agua: `<rect x="40" y="8" width="16" height="8" rx="2" fill="${B}"/><path d="M38 16h20c0 8 8 10 8 20v44a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V36c0-10 8-12 8-20z" fill="#DCEAF2" stroke="${G}" stroke-width="3"/><rect x="30" y="46" width="36" height="14" fill="${B}"/>`,
  cerveja: lata('#F2C230', G),
  suco: caixa(A, L),
  detergente: `<path d="M40 12h16v12H40z" fill="${O}"/><path d="M34 24h28l4 10v48a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4V34z" fill="#9BD3A8" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><rect x="34" y="48" width="28" height="18" rx="3" fill="${C}"/><circle cx="48" cy="57" r="4" fill="${G}"/>`,
  sabaopo: caixa('#5B83A6', '#C2DFF0'),
  amaciante: frasco('#B9A3D6', '#8C6BA8'),
  sanitaria: frasco('#FFFFFF', B, '#DCEAF2'),
  limpador: frasco('#9BD3A8', A),
  esponja: `<rect x="16" y="34" width="64" height="20" rx="4" fill="#F2C230" stroke="#8A6A1C" stroke-width="3"/><rect x="16" y="54" width="64" height="14" rx="4" fill="${L}" stroke="${G}" stroke-width="3"/><circle cx="30" cy="44" r="2" fill="#C99A1E"/><circle cx="46" cy="42" r="2" fill="#C99A1E"/><circle cx="62" cy="46" r="2" fill="#C99A1E"/>`,
  lixo: `<path d="M22 30h52l-6 54H28z" fill="#2E2E2E" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M34 30c0-12 8-18 14-18s14 6 14 18" stroke="#2E2E2E" stroke-width="6" fill="none"/><path d="M36 44v30M48 44v30M60 44v30" stroke="#555" stroke-width="2"/>`,
  papel: `<rect x="18" y="30" width="28" height="44" rx="4" fill="#fff" stroke="${G}" stroke-width="3"/><rect x="50" y="30" width="28" height="44" rx="4" fill="#fff" stroke="${G}" stroke-width="3"/><ellipse cx="32" cy="30" rx="14" ry="5" fill="#EDE7D3" stroke="${G}" stroke-width="3"/><ellipse cx="64" cy="30" rx="14" ry="5" fill="#EDE7D3" stroke="${G}" stroke-width="3"/><circle cx="32" cy="30" r="3" fill="${K}"/><circle cx="64" cy="30" r="3" fill="${K}"/>`,
  shampoo: `<path d="M36 14h24v10H36z" fill="#C2577E"/><path d="M32 24h32v54a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6z" fill="#F2B8C9" stroke="${G}" stroke-width="3"/><rect x="32" y="42" width="32" height="20" fill="#fff"/>`,
  sabonete: `<rect x="16" y="38" width="64" height="34" rx="16" fill="#F2B8C9" stroke="#C2577E" stroke-width="3"/><circle cx="66" cy="30" r="6" fill="#DCEAF2" stroke="${B}" stroke-width="2"/><circle cx="76" cy="22" r="4" fill="#DCEAF2" stroke="${B}" stroke-width="2"/>`,
  pasta: `<path d="M14 40h56l12 8-12 8H14z" fill="#fff" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><rect x="14" y="40" width="20" height="16" fill="${B}"/><rect x="82" y="44" width="6" height="8" fill="${R}"/>`,
  desodorante: `<rect x="36" y="10" width="24" height="12" rx="4" fill="#DCEAF2" stroke="${G}" stroke-width="3"/><rect x="32" y="22" width="32" height="62" rx="8" fill="${B}" stroke="${G}" stroke-width="3"/><rect x="32" y="44" width="32" height="16" fill="#fff"/>`,
  racao: `<path d="M20 20h56l-4 66H24z" fill="${O}" stroke="#7A2A10" stroke-width="3" stroke-linejoin="round"/><circle cx="48" cy="58" r="8" fill="${C}"/><circle cx="38" cy="44" r="4" fill="${C}"/><circle cx="46" cy="40" r="4" fill="${C}"/><circle cx="54" cy="40" r="4" fill="${C}"/><circle cx="60" cy="46" r="4" fill="${C}"/>`,
  granado: `<rect x="22" y="30" width="52" height="40" rx="10" fill="#F6EEDC" stroke="${G}" stroke-width="3"/><rect x="30" y="40" width="36" height="20" rx="4" fill="${G}"/>`,
  // ícones de categoria (quando o nome não bate com nada)
  _hortifruti: '', _mercearia: '', _frios: '', _padaria: '', _acougue: '', _bebidas: '', _limpeza: '', _higiene: '', _pets: '', _outros: ''
};
ART._hortifruti = ART.verdura; ART._mercearia = ART.arroz; ART._frios = ART.queijo; ART._padaria = ART.pao; ART._acougue = ART.carne;
ART._bebidas = ART.agua; ART._limpeza = ART.limpador; ART._higiene = ART.sabonete; ART._pets = ART.racao;
ART._outros = `<path d="M24 30h48l-4 52H28z" fill="${K}" stroke="${G}" stroke-width="3" stroke-linejoin="round"/><path d="M36 30c0-10 4-16 12-16s12 6 12 16" stroke="${G}" stroke-width="4" fill="none"/>`;

// Palavras-chave em ordem de prioridade (a primeira que aparecer no nome vence)
const CHAVES = [
  ['racao', 'racao petisco sache pet'], ['granado', 'granado talco'],
  ['sanitaria', 'sanitaria cloro alvejante qboa'], ['amaciante', 'amaciante'], ['sabaopo', 'sabao omo'],
  ['esponja', 'esponja bombril palha de aco'], ['detergente', 'detergente ype lava louca'], ['lixo', 'saco de lixo lixo'],
  ['limpador', 'desinfetante limpador multiuso refil lustra veja pinho'], ['papel', 'papel higienico guardanapo papel toalha lenco'],
  ['shampoo', 'shampoo xampu condicionador creme de cabelo'], ['sabonete', 'sabonete'], ['pasta', 'pasta de dente creme dental escova'],
  ['desodorante', 'desodorante antitranspirante'],
  ['acucar', 'acucar adocante'], ['arroz', 'arroz'], ['feijao', 'feijao lentilha grao-de-bico ervilha'], ['cuscuz', 'cuscuz flocao fuba flocos de milho'],
  ['milho', 'milho pipoca'], ['farinha', 'farinha amido trigo polvilho tapioca'], ['cafe', 'cafe capsula'],
  ['macarrao', 'macarrao espaguete massa lasanha miojo instantaneo'], ['molho', 'extrato molho pelado catchup ketchup maionese mostarda'],
  ['oleo', 'oleo azeite vinagre'], ['linguica', 'linguica salsicha calabresa bacon'], ['sal', 'sal tempero caldo'], ['biscoito', 'biscoito bolacha wafer cookie torrada'],
  ['cereal', 'mucilon cereal aveia neston achocolatado nescau granola'], ['leite', 'leite'],
  ['manteiga', 'manteiga margarina'], ['queijo', 'queijo requeijao presunto mortadela'], ['iogurte', 'iogurte danone bebida lactea'],
  ['ovo', 'ovo'], ['frango', 'frango coxa sobrecoxa peito asa galinha'],
  ['peixe', 'peixe sardinha atum tilapia camarao'], ['carne', 'carne patinho acem alcatra picanha costela musculo moida bife figado'],
  ['pao', 'pao bisnaguinha bolo rosca'], ['batata', 'batata chips salgadinho'], ['banana', 'banana'], ['tomate', 'tomate'],
  ['cebola', 'cebola'], ['alho', 'alho'], ['verdura', 'alface couve cheiro verde coentro cebolinha repolho brocolis verdura'],
  ['fruta', 'laranja maca mamao manga uva limao melancia abacaxi fruta pera goiaba'],
  ['refrigerante', 'refrigerante coca guarana'], ['cerveja', 'cerveja'], ['suco', 'suco nectar'], ['agua', 'agua mineral']
].map(([k, ws]) => [k, ws.split(' ').length > 1 ? ws.match(/[^ ]+( de [^ ]+)?/g) : [ws]]);

const CAT = { 'hortifruti': '_hortifruti', 'mercearia': '_mercearia', 'frios e laticinios': '_frios', 'padaria': '_padaria', 'acougue': '_acougue', 'bebidas': '_bebidas', 'limpeza': '_limpeza', 'higiene': '_higiene', 'pets': '_pets' };

// Contorno preto de quadrinho em todos os desenhos, mais um brilho no canto
const CONTORNO = /stroke="#(0B4D2E|8A6A1C|7A2A10|8A4E14|7A6A30|1E120C|6A0E12|7A1E14|7A4A1C|8A7A5A|111|C2577E|4E7FA6|6B3E22)" stroke-width="3"/g;
function nanquim(svg) {
  return svg.replace(/<svg /g, (m, i) => i ? m : '<svg stroke-linejoin="round" ')
    .replace(CONTORNO, 'stroke="#17130C" stroke-width="4"')
    .replace(/<(circle|path|ellipse|rect)([^>]*?)r="(2[4-9]|3\d)"([^>]*?)fill="([^"]+)"\/>/g, '<$1$2r="$3"$4fill="$5" stroke="#17130C" stroke-width="4"/>');
}

const cache = new Map();
export function ilustracaoDe(nome, categoriaNome) {
  const n = ' ' + norm(nome).replace(/[^a-z0-9 ]/g, ' ') + ' ';
  let chave = null;
  for (const [k, palavras] of CHAVES) if (palavras.some(w => [' ', 's ', 'es '].some(f => n.includes(' ' + w + f)))) { chave = k; break; }
  if (!chave) chave = CAT[norm(categoriaNome)] || '_outros';
  if (!cache.has(chave)) cache.set(chave, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(nanquim(s(ART[chave]))));
  return cache.get(chave);
}
