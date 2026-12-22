// Camada de dados: estado em memória + armazenamento local (IndexedDB) ou na nuvem (Firestore).
// Todas as telas leem de S e gravam com put/del; a sincronização fica aqui dentro.
import { CATEGORIAS_PADRAO, uid } from './util.js';
import { FIREBASE_CONFIG, RECAPTCHA_SITE_KEY } from './firebase-config.js';

export const COLS = ['mercados', 'categorias', 'produtos', 'precos', 'lista', 'compras'];
export const S = Object.fromEntries(COLS.map(c => [c, []]));

const subs = new Set();
export const onChange = fn => { subs.add(fn); return () => subs.delete(fn); };
let notifyT = null;
function notify() { clearTimeout(notifyT); notifyT = setTimeout(() => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }), 10); }

export const temNuvem = () => !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
export const info = { modo: 'local', usuario: null, erro: false, pendentes: new Set() };
// Quem mostra o aviso quando a nuvem recusa uma gravação (definido pelo app)
let avisar = () => { };
export const aoFalhar = fn => { avisar = fn; };
const falhou = e => { console.error('nuvem', e); info.erro = true; avisar(e); };

// ---------- Local (IndexedDB)
const Local = {
  db: null,
  open() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('carrinho', 1);
        r.onupgradeneeded = () => COLS.forEach(c => { if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' }); });
        r.onsuccess = () => { this.db = r.result; res(true); };
        r.onerror = () => res(false);
      } catch { res(false); }
    });
  },
  all(col) {
    return new Promise(res => {
      if (!this.db) return res([]);
      try { const q = this.db.transaction(col).objectStore(col).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }
      catch { res([]); }
    });
  },
  write(col, fn) {
    return new Promise(res => {
      if (!this.db) return res();
      try { const t = this.db.transaction(col, 'readwrite'); fn(t.objectStore(col)); t.oncomplete = res; t.onerror = res; }
      catch { res(); }
    });
  },
  put(col, obj) { return this.write(col, s => s.put(obj)); },
  putMany(col, arr) { return this.write(col, s => arr.forEach(o => s.put(o))); },
  del(col, id) { return this.write(col, s => s.delete(id)); },
  clear(col) { return this.write(col, s => s.clear()); }
};

// ---------- Nuvem (Firebase)
const FB = 'https://www.gstatic.com/firebasejs/12.6.0/';
const Nuvem = { app: null, auth: null, db: null, fs: null, au: null, unsubs: [] };

export async function iniciarNuvem() {
  const [appM, authM, fsM] = await Promise.all([
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')
  ]);
  Nuvem.au = authM; Nuvem.fs = fsM;
  Nuvem.app = appM.initializeApp(FIREBASE_CONFIG);
  if (RECAPTCHA_SITE_KEY) {
    try {
      const ac = await import(FB + 'firebase-app-check.js');
      ac.initializeAppCheck(Nuvem.app, { provider: new ac.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn('App Check', e); }
  }
  Nuvem.auth = authM.getAuth(Nuvem.app);
  try { await authM.setPersistence(Nuvem.auth, authM.browserLocalPersistence); } catch { }
  Nuvem.db = fsM.initializeFirestore(Nuvem.app, {
    localCache: fsM.persistentLocalCache({ tabManager: fsM.persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true
  });
  try { await authM.getRedirectResult(Nuvem.auth); } catch (e) { console.warn(e); }
}

export const appFirebase = () => Nuvem.app;

export function observarLogin(fn) { return Nuvem.au.onAuthStateChanged(Nuvem.auth, fn); }

export async function entrarGoogle() {
  const p = new Nuvem.au.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await Nuvem.au.signInWithPopup(Nuvem.auth, p); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await Nuvem.au.signInWithRedirect(Nuvem.auth, p);
    else throw e;
  }
}
export async function sair() { await Nuvem.au.signOut(Nuvem.auth); }

// Liga as coleções do usuário em tempo real; resolve quando todas chegaram do servidor (ou do cache, se offline)
export function conectarUsuario(user) {
  Nuvem.unsubs.forEach(u => u()); Nuvem.unsubs = [];
  info.modo = 'nuvem'; info.usuario = { uid: user.uid, nome: user.displayName, email: user.email, foto: user.photoURL };
  const { collection, onSnapshot } = Nuvem.fs;
  return new Promise(resolve => {
    const chegou = new Set(); const doServidor = new Set();
    COLS.forEach(col => {
      const u = onSnapshot(collection(Nuvem.db, 'users', user.uid, col), { includeMetadataChanges: true }, snap => {
        S[col] = snap.docs.map(d => d.data());
        chegou.add(col);
        if (!snap.metadata.fromCache) doServidor.add(col);
        if (snap.metadata.hasPendingWrites) info.pendentes.add(col); else info.pendentes.delete(col);
        notify();
        if (chegou.size === COLS.length) resolve({ doServidor: doServidor.size === COLS.length });
      }, err => { console.error(col, err); chegou.add(col); if (chegou.size === COLS.length) resolve({ doServidor: false }); });
      Nuvem.unsubs.push(u);
    });
    setTimeout(() => resolve({ doServidor: false }), 8000);
  });
}

// ---------- API comum
const ref = (col, id) => Nuvem.fs.doc(Nuvem.db, 'users', info.usuario.uid, col, id);
const limpar = o => JSON.parse(JSON.stringify(o));

export function get(col, id) { return S[col].find(x => x.id === id); }

export function put(col, obj) {
  if (!obj.id) obj.id = uid();
  obj.atualizado = Date.now();
  const a = S[col], i = a.findIndex(x => x.id === obj.id);
  if (i >= 0) a[i] = obj; else a.push(obj);
  notify();
  if (info.modo === 'nuvem') Nuvem.fs.setDoc(ref(col, obj.id), limpar(obj)).then(() => { info.erro = false; }, falhou);
  else Local.put(col, obj);
  return obj;
}

// Na nuvem, a gravação vale na hora neste aparelho e segue sozinha para o servidor.
// Não dá para esperar a resposta: sem internet ela só chega quando a conexão voltar.
export async function putMany(col, arr) {
  if (!arr.length) return;
  arr.forEach(o => { if (!o.id) o.id = uid(); o.atualizado = o.atualizado || Date.now(); });
  const map = new Map(S[col].map(x => [x.id, x]));
  arr.forEach(o => map.set(o.id, o));
  S[col] = [...map.values()];
  notify();
  if (info.modo === 'nuvem') {
    const { writeBatch } = Nuvem.fs;
    for (let i = 0; i < arr.length; i += 400) {
      const b = writeBatch(Nuvem.db);
      arr.slice(i, i + 400).forEach(o => b.set(ref(col, o.id), limpar(o)));
      b.commit().catch(falhou);
    }
  } else await Local.putMany(col, arr);
}

export function del(col, id) {
  S[col] = S[col].filter(x => x.id !== id);
  notify();
  if (info.modo === 'nuvem') Nuvem.fs.deleteDoc(ref(col, id)).catch(falhou);
  else Local.del(col, id);
}

export async function delMany(col, ids) {
  if (!ids.length) return;
  const set = new Set(ids);
  S[col] = S[col].filter(x => !set.has(x.id));
  notify();
  if (info.modo === 'nuvem') {
    const { writeBatch } = Nuvem.fs;
    for (let i = 0; i < ids.length; i += 400) {
      const b = writeBatch(Nuvem.db);
      ids.slice(i, i + 400).forEach(id => b.delete(ref(col, id)));
      b.commit().catch(falhou);
    }
  } else await Local.write(col, s => ids.forEach(id => s.delete(id)));
}

// ---------- Início
export async function abrirLocal() {
  await Local.open();
  for (const c of COLS) S[c] = await Local.all(c);
  info.modo = 'local';
  notify();
}

export async function dadosLocais() {
  if (!Local.db) await Local.open();
  const out = {};
  for (const c of COLS) out[c] = await Local.all(c);
  return out;
}
export async function limparLocal() { for (const c of COLS) await Local.clear(c); }

export function garantirCategorias() {
  if (S.categorias.length) return;
  putMany('categorias', CATEGORIAS_PADRAO.map(([nome, cor], i) => ({ id: uid(), nome, cor, ordem: i })));
}

export function exportarTudo() {
  return { app: 'carrinho', versao: 1, exportado: new Date().toISOString(), dados: Object.fromEntries(COLS.map(c => [c, S[c]])) };
}

export async function importarTudo(obj, substituir) {
  const d = obj && obj.dados;
  const serve = o => o && typeof o === 'object' && typeof o.id === 'string';
  if (!d || !COLS.some(c => Array.isArray(d[c]) && d[c].length)) throw new Error('não é um backup do Carrinho');
  if (COLS.some(c => d[c] != null && (!Array.isArray(d[c]) || !d[c].every(serve))) || (d.compras || []).some(c => !Array.isArray(c.itens) || !c.data)) throw new Error('o backup está incompleto');
  for (const c of COLS) {
    if (substituir) await delMany(c, S[c].map(x => x.id));
    if (Array.isArray(d[c]) && d[c].length) await putMany(c, d[c]);
  }
}

export async function apagarTudo() { for (const c of COLS) await delMany(c, S[c].map(x => x.id)); garantirCategorias(); }

// Pede ao navegador para não apagar os dados locais sozinho
export function pedirArmazenamentoPersistente() { try { navigator.storage?.persist?.(); } catch { } }
