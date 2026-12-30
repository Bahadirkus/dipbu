/* Mankende gör ve Kendinde gör'ün kapalı olduğu türler (stores.json "giydirYok"; 30 Aralık 2026, Stradivarius).
   Mağaza ürün başına tek fotoğraf veriyor; elbisenin ya da üstün önünü ceket kapatıyorsa ürün mankende yanlış çizilir. Bu türlerin
   fotoğraf adresi "HTTPS://" diye yazılır: tarayıcı ve telefon aynı fotoğrafı açar; site ile uygulama (assets/app.js tekVar,
   mankenUrunleri, gkMankenUrunleri) giydirilecek fotoğrafı "https://" ile aradığı için düğmeyi göstermez, sunucu (api/manken.js
   mankenIstek) da bu ürünü çizmez. Böylece telefondaki sürümlere yeni kod gerekmez. Açmak için türü stores.json'dan çıkar. */
"use strict";
const YOK = {}; for (const x of require("./feed/stores.json")) if (x.store && Array.isArray(x.giydirYok)) YOK[x.store] = new Set(x.giydirYok);
const giydirFoto = (s, p, img) => img && YOK[s] && YOK[s].has(p) ? img.replace(/^https:/, "HTTPS:") : img;
const asilHali = img => String(img || "").replace(/^HTTPS:/, "https:");
module.exports = { giydirFoto, asilHali, YOK };
