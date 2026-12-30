/* Mankende gör ve Kendinde gör'ün kapalı olduğu türler (stores.json "giydirYok"; 30 Aralık 2026, Stradivarius).
   Mağaza ürün başına tek fotoğraf veriyor; elbisenin ya da üstün önünü ceket kapatıyorsa ürün mankende yanlış çizilir. Bu türlerin
   fotoğraf adresi "HTTPS://" diye yazılır: tarayıcı ve telefon aynı fotoğrafı açar; site ile uygulama (assets/app.js tekVar,
   mankenUrunleri, gkMankenUrunleri) giydirilecek fotoğrafı "https://" ile aradığı için düğmeyi göstermez, sunucu (api/manken.js
   mankenIstek) da bu ürünü çizmez. Böylece telefondaki sürümlere yeni kod gerekmez.
   Ürünün önü açık olan fotoğrafta düğme açılır: maske.yml her yeni fotoğrafa bakar (tools/maske/temiz.py), sonucu "urun-maske" dalındaki
   temiz.json'a yazar, feed.yml TEMIZ_FILE ile buraya verir. Listede olmayan ya da liste okunamayan her fotoğraf kapalı kalır. */
"use strict";
const YOK = {}; for (const x of require("./feed/stores.json")) if (x.store && Array.isArray(x.giydirYok)) YOK[x.store] = new Set(x.giydirYok);
let TEMIZ = {}; try { TEMIZ = JSON.parse(require("fs").readFileSync(process.env.TEMIZ_FILE || "", "utf8")).a || {}; } catch (e) { /* liste yok: hepsi kapalı */ }
const temiz = img => TEMIZ[require("crypto").createHash("sha1").update(new URL(img).toString()).digest("hex").slice(0, 20)] === 1;   // ad: api/maske.js ile aynı
const giydirFoto = (s, p, img) => img && YOK[s] && YOK[s].has(p) && !temiz(img) ? img.replace(/^https:/, "HTTPS:") : img;
const asilHali = img => String(img || "").replace(/^HTTPS:/, "https:");
module.exports = { giydirFoto, asilHali, YOK };
