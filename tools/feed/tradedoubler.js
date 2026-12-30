/* Tradedoubler ürün feed'i (Pull&Bear, Stradivarius; stores.json "ag": "td", "feed": feed numarası). 29 Aralık 2026.
   Mağazanın dosyası ReklamStore feed'inin satır biçimine (<item>…) çevrilir; sonrası bütün mağazalarda aynı hattır (run.js).
     - Anahtar kişiye özeldir: GitHub'da TRADEDOUBLER_TOKEN gizli değişkeni, günlüğe ve depoya yazılmaz.
     - Dosya günde bir kez yenilenir (29 Aralık'ta TR 02:21). Bir sürüm 24 saatte en çok 3 kez indirilebilir: önce feed'in güncelleme saati sorulur,
       elimizdeki kopya (sakli.js) aynı sürümse yeniden indirilmez. "sakli" çalışmasında da sorulur; gece sayfa okumasından sonraki kurulum böylece yeni fiyatı alır.
     - Her satır stoktaki bir bedendir; tükenen beden dosyada hiç yoktur. Fiyat o anki satış fiyatı, "PreviousPrice" indirimden önceki fiyattır.
     - Ortaklık bağlantısı (pdt.tradedoubler.com) hiç değiştirilmez. Ürünün kimliği mağazadaki adresi ve renk numarasıdır (?cS=251): her renk kendi sayfasına gider.
   Mağazaların siteleri otomatik okumaya kapalı (robots.txt dahil 403): sayfaları okunmaz. Test: td-test.js */
"use strict";
const { Readable } = require("stream"), fs = require("fs"), path = require("path"), API = "https://api.tradedoubler.com/1.0/";
const bekle = ms => new Promise(r => setTimeout(r, process.env.FEED_BEKLE ? +process.env.FEED_BEKLE : ms));
async function sor(yol) {
  const T = String(process.env.TRADEDOUBLER_TOKEN || "").trim(); if (!T) throw new Error("HTTP 401 TRADEDOUBLER_TOKEN tanımlı değil");
  let r; try { r = await fetch(API + yol + "?token=" + T, { headers: { "User-Agent": "Dipbu feed okuyucu (dipbu.app)" }, signal: AbortSignal.timeout(300000) }); } catch (e) { throw new Error("Tradedoubler'a ulaşılamadı"); }   // hata metni adresi (anahtarı) taşımaz
  if (!r.ok) throw new Error("HTTP " + r.status); return r.json();
}
/* Mağazanın İspanyolca ürün grubu → Türkçe tür. Kategori önce ürünün Türkçe adından çıkar (sinif.js), bu ad yetmeyince kullanılır */
const TUR = { "camisetas": "Tişört", "jeans": "Jean", "zapatos": "Ayakkabı", "sudaderas": "Sweatshirt", "pantalones": "Pantolon", "cazadoras": "Mont", "jogger": "Eşofman Altı", "jerseis / cardigan": "Kazak", "camisas": "Gömlek", "tops": "Bluz",
  "bermudas": "Şort", "shorts": "Şort", "vestidos": "Elbise", "faldas": "Etek", "bikini": "Bikini", "polos": "Polo Tişört", "bolsos": "Çanta", "bodies": "Body", "abrigos": "Kaban", "bañador": "Mayo", "blazers": "Blazer Ceket", "perfumes": "Parfüm",
  "gabardinas": "Trençkot", "peto": "Tulum", "accesorios": "Aksesuar", "blusas": "Bluz" };
// Google ürün sınıfının son adımları (grup yazmayan satırda)
const GOOGLE = [[/Shoes/, "Ayakkabı"], [/Perfume/, "Parfüm"], [/Cosmetics(?! &| Bags)/, "Kozmetik"], [/Wallets & Money/, "Cüzdan"], [/Handbags$|Totes|Backpacks|Fanny Packs|Toiletry Bags|Pouches|Briefcases/, "Çanta"], [/Swimwear/, "Mayo"], [/Dresses/, "Elbise"], [/Skirts/, "Etek"],
  [/Shorts/, "Şort"], [/Pants/, "Pantolon"], [/Coats & Jackets|Outerwear$/, "Mont"], [/Vests/, "Yelek"], [/Jumpsuits|Overalls/, "Tulum"], [/Leotards/, "Body"], [/Bras$|Lingerie|Underwear Slips|Shapewear/, "İç Giyim"], [/Sleepwear/, "Pijama"], [/Jewelry/, "Takı"],
  [/Clothing Accessories/, "Aksesuar"], [/Shirts & Tops/, "Üst"]];
const kac = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u001f]/g, " ");
const tutar = v => { const n = parseFloat(v); return n > 0 ? n : 0; };
function urunAdres(ham) {   // mağazadaki ürün sayfası + renk numarası; bedene ve güne göre değişen "pelement" kimliğe girmez
  let a; try { a = new URL(ham); } catch (e) { return ""; } if (a.protocol !== "https:") return "";
  const k = a.searchParams.has("colorId") ? "colorId" : "cS", c = a.searchParams.get(k); return a.origin + a.pathname + (/^\w{1,8}$/.test(c || "") ? "?" + k + "=" + c : "");   // Pull&Bear cS, Stradivarius colorId
}
/* Stradivarius'un dosyası aynı ağda başka düzende (30 Aralık 2026): beden satırın kendi "size" alanında, eski fiyat "PreviousPRICE" (indirim yokken satış fiyatının aynısı),
   ürün adı "Stradivarius <ad> <renk> <beden>", ürün grubu kategori yolunda. Model ve renk numarası ürün sayfasının adresindedir. Fotoğrafı 750 piksellik geliyor, ürün başına bir tane. */
const KAT = [[/Jeans/, "Jean"], [/T-Shirt/i, "Tişört"], [/Şort/, "Şort"], [/Tayt/, "Tayt"], [/Pantolon/, "Pantolon"], [/Triko/, "Kazak"], [/Blazer/, "Blazer Ceket"], [/Ceket/, "Ceket"], [/Kaban/, "Kaban"], [/Gömlek/, "Gömlek"], [/Etek/, "Etek"], [/Elbise/, "Elbise"], [/Sweatshirt/, "Sweatshirt"],
  [/Çizme Ve Bot/, "Bot"], [/Sandalet/, "Sandalet"], [/Spor Ayakkabi/, "Spor Ayakkabı"], [/Topuklu Ayakkabi/, "Topuklu Ayakkabı"], [/Ayakkabi|Dolgu Topuk/, "Ayakkabı"], [/Çanta/, "Çanta"], [/Cüzdan/, "Cüzdan"], [/Kemer/, "Kemer"], [/Şapka/, "Şapka"], [/Saç Banti/, "Saç Aksesuarı"], [/Bijuteri/, "Takı"], [/Gözlü/, "Güneş Gözlüğü"], [/Parfüm/, "Parfüm"], [/Atkı|Fular|Aksesuar/, "Aksesuar"]];
const kat = s => String(s || "").normalize("NFC").toLocaleLowerCase("tr").replace(/\u0307/g, "").replace(/ı/g, "i");   // dosya "Mavi̇", "Açik", "Kirmizi" yazıyor: harf sayısı değişmez, i ile ı aynı sayılır
function sade(ad, marka, sonlar) {   // addan başta marka, sonda beden ve renk çıkar; biri beklenen yerde değilse orası olduğu gibi kalır
  let a = String(ad || "").normalize("NFC").replace(/\u0307/g, "").replace(/\s+/g, " ").trim(); if (marka && kat(a).startsWith(kat(marka) + " ")) a = a.slice(marka.length + 1);
  for (const s of sonlar) { const k = kat(s).replace(/\s+/g, " ").trim(); if (k && kat(a).endsWith(" " + k)) a = a.slice(0, -k.length - 1).trim(); } return a;
}
function renkYaz(r) { r = String(r || "").normalize("NFC").replace(/<.*$/, "").trim(); if (!/\p{L}{2}/u.test(r)) return "";   // renk adı yerine numara ("0-653") ya da dosya artığı ("TAUP</output_data>")
  if (r !== r.toLocaleUpperCase("tr") && !/GRI$/.test(r)) return r; r = r.replace(/GRI\b/g, "GRİ").toLocaleLowerCase("tr"); return r.charAt(0).toLocaleUpperCase("tr") + r.slice(1); }
function duzen(x, f) {   // → { ad, tur }; alanlar Pull&Bear'daki adlarıyla tamamlanır
  if (!x.size || f.size) return { ad: x.name, tur: "" }; let a = null; try { a = new URL(((x.offers || [])[0] || {}).sourceProductUrl); } catch (e) { return { ad: "", tur: "" }; }
  const m = /-l(\d{6,10})$/.exec(a.pathname), c = a.searchParams.get("colorId") || ""; if (!m || !/^\d{3}$/.test(c)) return { ad: "", tur: "" };   // modeli ya da rengi belli olmayan satır alınmaz
  const ad = sade(x.name, x.brand, [x.size, f.color]), k = ((x.categories || [])[0] || {}).name || "";
  Object.assign(f, { size: x.size, PreviousPrice: f.PreviousPRICE, color: renkYaz(f.color), item_group_id: m[1], MOCACO: m[1] + c }); return { ad, tur: (KAT.find(([re]) => re.test(k)) || [])[1] || "" };
}
// Mağazanın fotoğrafı 3 katı büyük (ör. 618 KB): sunucusunun verdiği 750 piksellik boy istenir (79 KB; 29 Aralık'ta denendi). Ayakkabı fotoğrafları başka sunucuda, küçük boyu yok
const foto = v => (/^https:\/\/static\.pullandbear\.net\/[^?]+\?ts=\d+$/.test(v || "") ? v + "&w=750" : v);
/* Bir ürün satırı → <item>. Fiyatı tutarsız, TL olmayan, bedensiz adresi ya da bağlantısı eksik satır "" döner (alınmaz) */
function satir(x) {
  const f = {}; (x.fields || []).forEach(a => { f[String(a.name).replace(/^g:/, "")] = a.value; });
  const o = (x.offers || [])[0], d = duzen(x, f); if (!o || !d.ad) return "";
  const h = (o.priceHistory || []).slice().sort((a, b) => (b.date || 0) - (a.date || 0))[0], p = h && h.price; if (!p || p.currency !== "TRY") return "";
  const now = tutar(p.value), sale = tutar(f.SalePrice), once = tutar(f.PreviousPrice); if (!now || (sale && Math.abs(sale - now) > 0.01)) return "";
  if (!/^https:\/\/[a-z]+\.tradedoubler\.com\/click\?[^\s<>"]+$/.test(o.productUrl || "")) return ""; const u = urunAdres(o.sourceProductUrl); if (!u) return "";
  const g = f.google_product_category || "", tur = d.tur || TUR[String(f.custom_label_2 || "").trim().toLowerCase()] || (GOOGLE.find(([re]) => re.test(g)) || [])[1] || "";
  const cins = { female: "Kadın", male: "Erkek", unisex: "Unisex" }[f.gender] || "", yol = (/^Health & Beauty/.test(g) || tur === "Parfüm" ? ["Kozmetik", tur] : [cins, "Giyim", tur]).filter(Boolean).join(" > ");
  const ek = Object.keys(f).filter(k => /^additional_image_link_\d+$/.test(k)).sort((a, b) => a.match(/\d+$/)[0] - b.match(/\d+$/)[0]).map(k => f[k]);
  const t = (ad, v) => "<g:" + ad + ">" + kac(v) + "</g:" + ad + ">";
  return "<item>" + t("id", o.sourceProductId) + t("title", d.ad) + t("description", x.description) + t("link", o.productUrl) + t("urun_adresi", u) + t("image_link", foto((x.productImage || {}).url)) + ek.map(v => t("additional_image_link", foto(v))).join("") +
    t("price", (once > now ? once : now).toFixed(2) + " TRY") + t("sale_price", now.toFixed(2) + " TRY") + t("availability", o.availability) + t("brand", x.brand) + t("item_group_id", f.item_group_id) + t("mpn", f.MOCACO) + t("product_type", yol) + t("color", f.color) + t("size", /^Kozmetik/.test(yol) && /^(01|OS)$/.test(f.size) ? "ONESIZE" : f.size) + t("gender", f.gender) + "</item>\n";
}
async function indir(cfg, sayi) {
  let j = null; for (let i = 0; i < 12; i++) { if (i) await bekle(20000); j = await sor("productsUnlimited.json;fid=" + cfg.feed + ";sourceproducturl=true"); if (Array.isArray(j.products)) break; }   // yeni sürümün dosyası ilk istekte hazırlanır
  const P = j && j.products; if (!Array.isArray(P)) throw new Error("Tradedoubler dosyası hazır olmadı");
  if (!P.length || P.length < sayi * 0.9) throw new Error("Tradedoubler dosyası eksik: " + P.length + " / " + sayi); return P;
}
async function guncel(cfg) {   // { tag, lm, sayi }: feed'in şu anki sürümü
  const j = await sor("productFeeds.json"), f = (j.feeds || []).find(x => x.feedId === cfg.feed); if (!f || !f.active) throw new Error("HTTP 403 feed " + cfg.feed + " bu hesaba bağlı değil");
  if (f.currencyISOCode !== "TRY") throw new Error("HTTP 406 feed para birimi " + f.currencyISOCode); const t = Date.parse(f.lastModifiedTime); if (isNaN(t)) throw new Error("feed tarihi okunamadı");
  return { tag: '"td' + cfg.feed + "-" + t + '"', lm: new Date(t).toUTCString(), sayi: f.numberOfProducts || 0 };
}
/* run.js eachItem için yanıt. kopya: { oku(): Response, meta } (sakli.js). "yeni": dosya şimdi indirildi, kopyası yazılmalı */
async function getir(cfg, kopya) {
  const g = await guncel(cfg); if (kopya && kopya.meta && kopya.meta.etag === g.tag.slice(0, 24)) return { r: await kopya.oku(), yeni: false };
  const P = await indir(cfg, g.sayi), F = new Map(); let atla = 0;
  // Aynı sayfa ve renkte iki ayrı fiyat varsa sayfadakinin hangisi olduğu bilinemez: o ürün alınmaz (29 Aralık: 3.347 sayfadan 2'si)
  const fiyat = x => { const o = (x.offers || [])[0] || {}; return [urunAdres(o.sourceProductUrl), ((o.priceHistory || [])[0] || {}).price]; };
  for (const x of P) { const [u, p] = fiyat(x); if (u && p) F.set(u, F.has(u) && F.get(u) !== +p.value ? NaN : +p.value); }
  const govde = function* () { for (const x of P) { const s = isNaN(F.get(fiyat(x)[0])) ? "" : satir(x); if (s) yield Buffer.from(s); else atla++; } if (atla) console.log("     " + cfg.store + ": fiyatı ya da bağlantısı tutarsız " + atla + " satır alınmadı"); };
  return { r: { ok: true, status: 200, headers: new Headers({ "last-modified": g.lm, etag: g.tag }), body: Readable.toWeb(Readable.from(govde())) }, yeni: true };
}
module.exports = { satir, urunAdres, guncel, getir, TUR, sade, renkYaz };
