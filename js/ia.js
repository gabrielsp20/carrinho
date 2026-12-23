// Reconhecimento de produto pela foto, com Gemini via Firebase AI Logic.
import { appFirebase } from './db.js';

const FB = 'https://www.gstatic.com/firebasejs/12.6.0/';
// Os dois leves respondem em 3 a 5 s e acertam igual para ler embalagem (medido em dez/2026).
// O modelo grande gratuito chegava a ficar 60 s sem responder.
const MODELOS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const RESERVA = 7000, LIMITE = 20000;

let aiMod = null, aiInst = null;
async function preparar() {
  const app = appFirebase();
  if (!app) throw new Error('Entre com sua conta Google para usar o reconhecimento por foto.');
  if (!aiMod) aiMod = await import(FB + 'firebase-ai.js');
  if (!aiInst) aiInst = aiMod.getAI(app, { backend: new aiMod.GoogleAIBackend() });
  return aiMod;
}

// Carrega o SDK antes da foto ser tirada (chamado ao abrir o cadastro)
export function aquecer() { if (appFirebase()) preparar().catch(() => {}); }

// Recebe a foto (dataURL JPEG) e as categorias do app; devolve os dados do produto
export async function identificarProduto(dataUrl, categorias) {
  const ai = await preparar();
  const S = ai.Schema;
  const schema = S.object({
    properties: {
      nome: S.string(),
      marca: S.string(),
      nomeGenerico: S.string(),
      tamanho: S.number(),
      unidade: S.enumString({ enum: ['un', 'g', 'kg', 'ml', 'L'] }),
      granel: S.boolean(),
      categoria: S.enumString({ enum: categorias.length ? categorias : ['Outros'] }),
      codigoBarras: S.string(),
      confianca: S.enumString({ enum: ['alta', 'media', 'baixa'] })
    },
    optionalProperties: ['marca', 'tamanho', 'codigoBarras']
  });
  const prompt = `Foto de um produto de supermercado no Brasil. Responda em português do Brasil.
- nome: nome curto do produto sem a marca, com o tipo/sabor quando importar (ex.: "Café torrado e moído", "Sabão em pó", "Leite integral").
- marca: a marca impressa na embalagem.
- nomeGenerico: uma ou duas palavras para uma lista de compras (ex.: "Café", "Sabão em pó", "Leite").
- tamanho e unidade: o conteúdo da embalagem como está impresso (ex.: 500 e "g"; 1 e "L"; 12 e "un" para fardo de 12). Sem informação, use 1 e "un".
- granel: true só se for vendido por peso sem embalagem (frutas soltas, carne no balcão).
- categoria: escolha uma das opções.
- codigoBarras: só os dígitos do código de barras, se estiverem legíveis na foto.
- confianca: baixa se não der para saber o que é.`;
  const b64 = dataUrl.split(',')[1];
  const pedir = async m => {
    const model = ai.getGenerativeModel(aiInst, { model: m, generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2, maxOutputTokens: 1000 } }, { timeout: LIMITE });
    const r = await model.generateContent([prompt, { inlineData: { data: b64, mimeType: 'image/jpeg' } }]);
    return JSON.parse(r.response.text());
  };
  // Se o primeiro falhar ou passar de 7 s, o segundo entra junto. Vale a resposta que chegar antes
  let erro = null;
  try {
    return await new Promise((ok, falha) => {
      let abertos = 0, prox = 0, t = null;
      const chamar = () => {
        clearTimeout(t); if (prox >= MODELOS.length) return;
        abertos++; t = setTimeout(chamar, RESERVA);
        pedir(MODELOS[prox++]).then(r => { clearTimeout(t); ok(r); }, e => { erro = erro || e; abertos--; if (prox < MODELOS.length) chamar(); else if (!abertos) falha(e); });
      };
      chamar();
    });
  } catch { }
  const msg = String(erro && erro.message || erro);
  if (/app.?check|attestation|recaptcha/i.test(msg)) throw new Error('O reconhecimento ainda não foi liberado no Firebase (App Check).');
  if (/quota|429|exhausted/i.test(msg)) throw new Error('Limite gratuito da IA atingido. Tente de novo mais tarde.');
  // "Error fetching" aparece em qualquer erro da IA, então não serve para dizer que falta internet
  if (!navigator.onLine || /failed to fetch|networkerror/i.test(msg)) throw new Error('Sem internet agora. Cadastre na mão e tente depois.');
  console.error('IA', erro);
  throw new Error(/timeout|abort/i.test(msg) ? 'A IA demorou demais. Tente de novo ou preencha na mão.' : 'Não consegui identificar esse produto. Tente outra foto ou preencha na mão.');
}
