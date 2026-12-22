// Service worker: deixa o app abrir sem internet e recebe fotos do "Compartilhar" do Android.
const VERSAO = 'carrinho-v11';
const BASE = ['./', './index.html', './css/app.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png',
  './js/app.js', './js/db.js', './js/logic.js', './js/ui.js', './js/util.js', './js/scan.js', './js/leitor.js', './js/arte.js', './fontes/figtree.woff2', './vendor/zxing-reader.js', './vendor/zxing_reader.wasm', './js/firebase-config.js',
  './js/capa.js', './js/views-inicio.js', './js/views-lista.js', './js/ia.js', './js/anim.js', './js/ilustracoes.js', './js/views-produto.js', './js/views-compra.js', './js/views-outros.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== 'carrinho-share').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);

  // Foto compartilhada de outro app (Web Share Target)
  if (req.method === 'POST' && url.pathname.endsWith('/compartilhar')) {
    e.respondWith((async () => {
      try {
        const form = await req.formData();
        const f = form.get('imagem');
        if (f) { const c = await caches.open('carrinho-share'); await c.put('shared-image', new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } })); }
      } catch { }
      return Response.redirect('./#/compartilhado', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  // Firebase e bases de produtos: sempre pela rede (o Firestore tem cache próprio)
  if (/googleapis\.com$|firebaseio|openfoodfacts|identitytoolkit|securetoken/.test(url.hostname) && !url.hostname.startsWith('fonts.')) return;

  // Arquivos do app: usa o cache e atualiza em segundo plano
  const mesmo = url.origin === location.origin;
  const cacheavel = mesmo || /fonts\.(googleapis|gstatic)\.com$|www\.gstatic\.com$/.test(url.hostname);
  if (!cacheavel) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSAO);
    const hit = await c.match(req, { ignoreSearch: mesmo });
    const rede = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(rede); return hit; }
    const r = await rede;
    if (r) return r;
    if (req.mode === 'navigate') return (await c.match('./index.html')) || Response.error();
    return Response.error();
  })());
});
