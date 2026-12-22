// Imagem 3D de cada produto sem foto, escolhida pelo nome (ou pela categoria).
// Imagens: Fluent Emoji, da Microsoft (licença MIT), guardadas em img/ para funcionar sem internet.
import { norm } from './util.js';

const CHAVES = [
  ['cachorro', 'racao petisco sache pet'], ['gato', 'gato areia'], ['granado', 'granado talco'],
  ['sanitaria', 'sanitaria cloro alvejante qboa'], ['amaciante', 'amaciante'], ['cesto', 'sabao omo'],
  ['esponja', 'esponja bombril palha de aco'], ['detergente', 'detergente ype lava louca'], ['lixo', 'saco de lixo lixo'],
  ['limpador', 'desinfetante limpador multiuso refil lustra veja pinho'], ['vassoura', 'vassoura rodo pano'], ['papel', 'papel higienico guardanapo papel toalha lenco'],
  ['shampoo', 'shampoo xampu condicionador creme de cabelo'], ['sabonete', 'sabonete'], ['pasta', 'pasta de dente creme dental escova'],
  ['desodorante', 'desodorante antitranspirante'],
  ['acucar', 'acucar adocante'], ['arroz', 'arroz'], ['feijao', 'feijao lentilha grao-de-bico ervilha'], ['cuscuz', 'cuscuz flocao fuba flocos de milho'],
  ['pipoca', 'pipoca'], ['milho', 'milho'], ['farinha', 'farinha amido trigo polvilho tapioca'], ['cafe', 'cafe capsula'],
  ['macarrao', 'macarrao espaguete massa lasanha miojo instantaneo'], ['extrato', 'extrato molho pelado catchup ketchup maionese mostarda'],
  ['oleo', 'oleo azeite vinagre'], ['bacon', 'bacon'], ['linguica', 'linguica salsicha calabresa'], ['sal', 'sal'], ['tempero', 'tempero caldo sazon oregano'], ['biscoito', 'biscoito bolacha wafer cookie torrada'],
  ['mucilon', 'mucilon mamadeira'], ['chocolate', 'chocolate bombom'], ['cereal', 'cereal aveia neston achocolatado nescau granola'], ['leite', 'leite'],
  ['manteiga', 'manteiga margarina'], ['queijo', 'queijo requeijao presunto mortadela'], ['iogurte', 'iogurte danone bebida lactea'],
  ['ovo', 'ovo'], ['frango', 'frango coxa sobrecoxa peito asa galinha'],
  ['camarao', 'camarao'], ['peixe', 'peixe sardinha atum tilapia'], ['carne', 'carne patinho acem alcatra picanha costela musculo moida bife figado'],
  ['bolo', 'bolo torta'], ['pao', 'pao bisnaguinha rosca'], ['batata', 'batata frita palha chips salgadinho'], ['batatainglesa', 'batata inhame macaxeira mandioca'], ['banana', 'banana'], ['tomate', 'tomate'],
  ['cebola', 'cebola'], ['alho', 'alho'], ['brocolis', 'brocolis couve-flor'], ['cenoura', 'cenoura beterraba'], ['pepino', 'pepino abobrinha chuchu'], ['pimenta', 'pimenta pimentao'], ['alface', 'alface couve coentro cebolinha repolho verdura salsa'],
  ['laranja', 'laranja tangerina mexerica'], ['limao', 'limao'], ['maca', 'maca fruta'], ['mamao', 'mamao melao'], ['manga', 'manga'], ['uva', 'uva'], ['melancia', 'melancia'], ['abacaxi', 'abacaxi'], ['morango', 'morango'], ['abacate', 'abacate'], ['pera', 'pera goiaba'], ['coco', 'coco'], ['amendoim', 'amendoim castanha'], ['mel', 'mel'], ['pizza', 'pizza'], ['bala', 'bala doce pirulito chiclete'], ['cha', 'cha'], ['vinho', 'vinho'], ['remedio', 'remedio vitamina'], ['lampada', 'lampada pilha'], ['vela', 'vela fosforo'],
  ['refrigerante', 'refrigerante coca guarana'], ['cerveja', 'cerveja'], ['suco', 'suco nectar'], ['agua', 'agua mineral']
].map(([k, ws]) => [k, ws.split(' ').length > 1 ? ws.match(/[^ ]+( de [^ ]+)?/g) : [ws]]);

const CAT = { 'hortifruti': 'cenoura', 'mercearia': 'sacola', 'frios e laticinios': 'queijo', 'padaria': 'baguete', 'acougue': 'carne', 'bebidas': 'refrigerante', 'limpeza': 'vassoura', 'higiene': 'shampoo', 'pets': 'osso' };

// Cor de fundo em que cada imagem aparece bem
const COR = {'abacate': '#B5222A', 'abacaxi': '#2F7F86', 'acucar': '#B5222A', 'agua': '#B5222A', 'alface': '#B5222A', 'alho': '#2F7F86', 'amaciante': '#1C7A4A', 'amendoim': '#2F7F86', 'arroz': '#1C7A4A', 'bacon': '#2F7F86', 'baguete': '#1C7A4A', 'bala': '#2F7F86', 'balde': '#D5511F', 'banana': '#2F7F86', 'batata': '#1C7A4A', 'batatainglesa': '#2F7F86', 'biscoito': '#1C7A4A', 'bolo': '#2F7F86', 'brocolis': '#D5511F', 'cachorro': '#2F7F86', 'cafe': '#E69033', 'caixa': '#2F7F86', 'camarao': '#1C7A4A', 'carne': '#1C7A4A', 'cebola': '#1C7A4A', 'cenoura': '#2F7F86', 'cereal': '#E69033', 'cerveja': '#2F7F86', 'cesto': '#1C7A4A', 'cha': '#D5511F', 'chocolate': '#2F7F86', 'coco': '#2F7F86', 'cuscuz': '#1C7A4A', 'desodorante': '#D5511F', 'detergente': '#1C7A4A', 'esponja': '#2F7F86', 'extrato': '#1C7A4A', 'farinha': '#D5511F', 'feijao': '#E69033', 'frango': '#2F7F86', 'gato': '#1C7A4A', 'granado': '#D5511F', 'iogurte': '#1C7A4A', 'lampada': '#2F7F86', 'laranja': '#1C7A4A', 'lata': '#2F7F86', 'leite': '#D5511F', 'limao': '#2F7F86', 'limpador': '#1C7A4A', 'linguica': '#2F7F86', 'lixo': '#B5222A', 'maca': '#2F7F86', 'macarrao': '#1C7A4A', 'mamao': '#1C7A4A', 'manga': '#1C7A4A', 'manteiga': '#2F7F86', 'mel': '#1C7A4A', 'melancia': '#2F7F86', 'milho': '#B5222A', 'morango': '#1C7A4A', 'mucilon': '#1C7A4A', 'oleo': '#B5222A', 'osso': '#B5222A', 'ovo': '#2F7F86', 'pao': '#1C7A4A', 'papel': '#B5222A', 'pasta': '#1C7A4A', 'pata': '#D5511F', 'peixe': '#D5511F', 'pepino': '#D5511F', 'pera': '#2F7F86', 'pimenta': '#2F7F86', 'pipoca': '#1C7A4A', 'pizza': '#2F7F86', 'queijo': '#1C7A4A', 'refrigerante': '#2F7F86', 'remedio': '#1C7A4A', 'sabonete': '#2F7F86', 'sacola': '#B5222A', 'sal': '#1C7A4A', 'sanitaria': '#B5222A', 'shampoo': '#2F7F86', 'suco': '#1C7A4A', 'tempero': '#1C7A4A', 'tomate': '#1C7A4A', 'uva': '#E69033', 'vassoura': '#1C7A4A', 'vela': '#2F7F86', 'vinho': '#1C7A4A'};

const cache = new Map();
export function chaveDe(nome, categoriaNome) {
  const k0 = nome + '|' + (categoriaNome || '');
  if (cache.has(k0)) return cache.get(k0);
  const n = ' ' + norm(nome).replace(/[^a-z0-9 -]/g, ' ') + ' ';
  let chave = null;
  for (const [k, palavras] of CHAVES) if (palavras.some(w => [' ', 's ', 'es '].some(f => n.includes(' ' + w + f)))) { chave = k; break; }
  if (!chave) chave = CAT[norm(categoriaNome)] || 'caixa';
  cache.set(k0, chave); return chave;
}
export const ilustracaoDe = (nome, categoriaNome) => `img/${chaveDe(nome, categoriaNome)}.webp`;
export const corDaImagem = (nome, categoriaNome) => COR[chaveDe(nome, categoriaNome)] || '#E69033';
