# Carrinho – lista e preços

PWA de lista de mercado com histórico de preços por mercado.

## Rodar
É um site estático: sirva a pasta (GitHub Pages, Firebase Hosting, Vercel) por HTTPS.
Para testar no computador: `python3 -m http.server` e abra http://localhost:8000.

## Banco online
Preencha `js/firebase-config.js` com a configuração do projeto Firebase
(Authentication > Google ativado; Firestore criado). Regras do Firestore:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
Sem configuração, o app funciona em modo local (dados só no aparelho).
No primeiro login, os dados locais são enviados para a conta.

## Importar compras antigas
Mais > Importar compras antigas: CSV com as colunas data; mercado; produto; preco
(opcionais: quantidade; embalagem; marca; categoria). Cada data + mercado vira uma compra.

## Imagens

As imagens 3D em `img/` são do Fluent Emoji, da Microsoft (licença MIT).
