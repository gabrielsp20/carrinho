// Configuração do projeto Firebase "Carrinho" (Configurações do projeto > Seus apps > Carrinho PWA).
// Estes valores não são segredo: a proteção dos dados é feita pelas regras do Firestore,
// que só deixam cada pessoa logada ler e gravar os próprios dados (users/{uid}).
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBPwXvFBAZDZHo4gxjuALPihggElMkixik',
  authDomain: 'carrinho-fe912.firebaseapp.com',
  projectId: 'carrinho-fe912',
  storageBucket: 'carrinho-fe912.firebasestorage.app',
  messagingSenderId: '260286607641',
  appId: '1:260286607641:web:d80659b4279be582409588'
};

// Chave pública do reCAPTCHA v3 usada pelo App Check (protege a IA que reconhece produtos pela foto).
export const RECAPTCHA_SITE_KEY = '6LdV7ksuAAAAAKTh5UREjHqDsyl7LpYbcMrgeRRQ';
