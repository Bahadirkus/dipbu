/* Günün kombini görselinin denetimi (23 Aralık 2026). Görsel ancak bütün parçaları gerçek ürüne uyunca gösterilir ve paylaşılır.
   1) Her ürünün mağaza fotoğrafı görme modeline tarif ettirilir (renk, desen, yaka, boy, kapama…). Bu tarif üretimin istemine de yazılır.
   2) Üretilen görseldeki aynı parça ayrı bir istekle tarif ettirilir. İki resim aynı istekte sorulmaz: model birinin özelliğini ötekine yazıyor.
   3) Kararı bu dosya verir (kiyas); "aynı mı" diye sorulunca model çoğu zaman evet diyor. Okunamayan tarif uymuyor sayılır.
   Tarif başına ≈ $0,0001. Ölçüm: tools/manken-testi/olcum.mjs. */
export const MODEL_DENETIM = "@cf/google/gemma-4-26b-a4b-it";
const RENK = ["black", "dark grey", "light grey", "white", "cream", "beige", "camel", "brown", "navy", "royal blue", "blue", "light blue", "green", "red", "burgundy", "pink", "purple", "yellow", "orange"], RENK2 = ["none", ...RENK];   // color2: desenli parçada zeminden sonraki en belirgin renk
const YAKA = { collar: ["notched lapel", "shawl collar", "shirt collar", "stand collar", "hood", "no collar", "fur collar", "biker collar"], length: ["waist", "hip", "mid-thigh", "knee", "below knee"], closure: ["single-breasted buttons", "double-breasted buttons", "zip", "asymmetric zip", "tie belt", "hooks", "not visible"], sleeve: ["long", "three-quarter", "short", "sleeveless"] };
const OZ = { dis: YAKA, ceket: YAKA,
  ust: { neck: ["crew neck", "v-neck", "turtleneck", "shirt collar", "henley neck with buttons", "hood", "half zip", "off-shoulder", "cardigan"], sleeve: ["long", "short", "sleeveless"] },
  alt: { kind: ["jeans", "tailored trousers", "casual trousers", "skirt", "shorts"], cut: ["slim", "straight", "wide"], ripped: ["no", "yes"] },
  etek: { shape: ["pencil", "a-line", "pleated"], length: ["mini", "knee", "midi", "maxi"] },
  tek: { length: ["mini", "knee", "midi", "maxi"], sleeve: ["long", "short", "sleeveless"] },
  ayak: { kind: ["ankle boot", "tall boot", "sneaker", "loafer", "heeled shoe", "sandal", "flat shoe"], laces: ["no", "yes"], heel: ["flat", "block", "high thin"], material: ["smooth leather", "suede", "shiny patent", "glitter or sequins", "knit or fabric"] },
  canta: { kind: ["shoulder bag", "handbag", "backpack", "clutch"], material: ["leather", "fabric"] } };
const DESEN = ["plain", "checked", "striped", "animal print", "floral", "fair isle or argyle", "other print"];
const AD = { mont: "coat or jacket", ceket: "jacket", triko: "sweater", gomlek: "shirt", bluz: "blouse", tisort: "t-shirt", sweat: "sweatshirt", elbise: "dress", pantolon: "trousers", bot: "boots", ayakkabi: "shoes", canta: "bag", takim: "suit" }, AD_ROL = { atki: "scarf", kemer: "belt" };
const alan = u => u.k === "elbise" && u.rol === "alt" ? OZ.etek : OZ[u.rol] || {};
const ad = u => u.k === "elbise" && u.rol === "alt" ? "skirt" : AD_ROL[u.rol] || AD[u.k] || "item";
const ISINIF = { dis: "outermost coat or jacket", ceket: "jacket", ust: "top worn under the jacket or coat (or the only top)" };
/* Görsel modelinin birebir tekrarlayamadığı ayrıntı: ürün fotoğrafında varsa kombinin görseli hiç çizilmez (adında yazan tools/moda/kur.js CIZILMEZ ile seçimde elenir) */
const AYRINTI = ["none", "rips or holes", "embroidery", "large print or text", "stones or sequins", "lace or mesh", "patchwork or color blocks", "asymmetric cut", "fringe or ruffles"];
const METAL = ["metal chain or link", "metal buckle", "bow or tassel"];   // yalnız ayakkabıda sorulur (30 Aralık 2026: zincirli loafer mankende düz bantlı çizildi, adında zincir yazmıyordu)
const AYRINTI_SORU = "The detail is the most noticeable special decoration of the item; a small logo, normal seams, buttons, zips, pockets, laces, ribbed cuffs, knit texture and faded denim count as none. ", METAL_SORU = "A chain, link, horsebit, buckle, bow or tassel on the shoe is a detail even if it is black; a plain leather strap is none. ";
/* u: { ad, k, rol } · resim: data adresi · urun: mağaza fotoğrafı mı (yoksa üretilen manken görseli) */
export function tarifIstek(u, resim, urun) {   // u.rol "ek": görselin tamamında kombinde olmayan aksesuar aranır
  if (u.rol === "ek") return sor("This is a full-body picture of one person. For each item, is it visible on the person? Look at the shoulders, neck, wrists, hands and waist. {" + EK.map(k => "\"" + k + "\": one of [no, yes]").join(", ") + ", \"bags\": the exact number of separate bags in the picture, one of [0, 1, 2, 3]}. Count every bag: one may hang from the shoulder while another is held in the hand. Answer only with that JSON object.", resim, 120);
  const a = ad(u), o = Object.assign({ color: RENK, color2: RENK2, pattern: DESEN }, alan(u)), s = Object.entries(o).map(([k, v]) => "\"" + k + "\": one of [" + v.join(", ") + "]").join(", ");
  const t = urun ? "This is a shop photo of one product: " + a + ", named " + JSON.stringify(String(u.ad || "").slice(0, 120)) + ". Other clothes in the photo are not the product. Describe only the " + a + "."
    : "This is a full-body picture of a person. Look only at the " + (ISINIF[u.rol] || a) + ". Describe it exactly as drawn.";
  return sor(t + " The color is the largest (background) color of the item; color2 is the second most visible color of its pattern, or none if it is plain. Look carefully at every detail. " + (urun ? AYRINTI_SORU + (u.rol === "ayak" ? METAL_SORU : "") : "") + "Answer only with one JSON object: {" + s + (urun ? ", \"detail\": one of [" + AYRINTI.concat(u.rol === "ayak" ? METAL : []).join(", ") + "]" : "") + "}", resim, 180);
}
const sor = (text, url, max_tokens) => ({ max_tokens, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text }, { type: "image_url", image_url: { url } }] }] });
const EK = ["bag or bag strap", "scarf", "hat", "gloves", "wristband or watch", "sunglasses", "necklace"], EK_ROL = { "bag or bag strap": "canta", scarf: "atki", hat: "sapka", "wristband or watch": "saat", necklace: "kolye" };
/* Üretilen görselde bakılacak yer (oranla: üst, alt, yan): model küçük görür, yaka ve bağcık yakından sorulur. Kadraj hep aynı (manken sabit).
   Dış giyimde boy bütün görselden, kalanı yakından okunur (görselTarif). */
export const BOLGE = { dis: [0.1, 0.38, 0.2], ceket: [0.1, 0.38, 0.2], ust: [0.1, 0.42, 0.22], ayak: [0.78, 0, 0.25] };
/* sorgu(istek) → modelin cevabı · yakin(rol) → o bölgenin data adresi · tam: görselin data adresi. Döner: tarif ya da null */
export async function gorselTarif(u, tam, yakin, sorgu) {
  const al = async r => { for (let d = 0; d < 2; d++) { const t = tarifCoz(u, await sorgu(tarifIstek(u, r, false))); if (t) return t; } return null; };
  if (!BOLGE[u.rol]) return al(tam);
  if (u.rol !== "dis" && u.rol !== "ceket") return al(await yakin(u.rol));
  const [a, b] = await Promise.all([yakin(u.rol).then(al), al(tam)]); return a && b ? Object.assign(a, { length: b.length }) : null;
}
// Kombinde olmayan aksesuarlar ([] = yok, null = okunamadı)
export function ekCoz(yanit, roller) {
  let j = yanit; if (typeof j === "string") { try { j = JSON.parse(j.slice(j.indexOf("{"), j.lastIndexOf("}") + 1)); } catch (e) { return null; } }
  if (!j || EK.some(k => !/^(yes|no)$/i.test(String(j[k])))) return null;
  if (!/^[0-3]$/.test(String(j.bags))) return null;
  return EK.filter(k => /yes/i.test(j[k]) && !roller.includes(EK_ROL[k])).concat(+j.bags > 1 ? ["ikinci çanta"] : []);
}
/* Ürünün adı fotoğraftan okunanı düzeltir: mağaza "Dik Yaka", "Kruvaze", "V Yaka" yazdıysa doğrusu odur (tarif hem isteme yazılır hem ölçüt olur). */
export function adDuzelt(u, t) {
  if (!t) return t; const a = " " + String(u.ad || "").toLocaleLowerCase("tr-TR") + " ", v = Object.assign({}, t), k = (r, alan, d) => { if (r.test(a) && alan in v) v[alan] = d; };
  if (u.rol === "dis" || u.rol === "ceket") { k(/ kruvaze /, "closure", "double-breasted buttons"); k(/ şal yaka/, "collar", "shawl collar"); k(/ (dik|hakim) yaka/, "collar", "stand collar"); k(/ gömlek yaka/, "collar", "shirt collar"); k(/ (kruvaze|mono) yaka/, "collar", "notched lapel"); k(/ (crop|crop\-top) /, "length", "waist"); k(/ uzun kollu/, "sleeve", "long");
    if (/ kısa (?!kol)/.test(a) && !/waist|hip/.test(v.length)) v.length = "hip"; k(/ (kapüşonlu|kapşonlu) /, "collar", "hood"); }
  if (u.rol === "ust") { k(/ (v|v-) ?yaka/, "neck", "v-neck"); k(/ (balıkçı|boğazlı)/, "neck", "turtleneck"); k(/ bisiklet yaka/, "neck", "crew neck"); k(/ henley/, "neck", "henley neck with buttons"); k(/ (kapüşonlu|kapşonlu) /, "neck", "hood"); }
  k(/ (saks|kobalt)/, "color", "royal blue"); if (v.pattern === "plain") k(/ bordo /, "color", "burgundy");   // canlı mavi istemde yalnız "blue" yazınca soluk çiziliyordu
  if (u.rol === "alt") { k(/ (yırtık|yırtıklı) /, "ripped", "yes"); }
  return v;
}
// Modelin cevabı → tarif; istenen alanlardan biri eksikse ya da listede yoksa null (okunamadı)
export function tarifCoz(u, yanit) {
  let j = yanit; if (typeof j === "string") { const a = j.indexOf("{"), b = j.lastIndexOf("}"); try { j = JSON.parse(j.slice(a, b + 1)); } catch (e) { return null; } }
  if (!j || typeof j !== "object") return null; const c = {};
  for (const [k, v] of Object.entries(Object.assign({ color: RENK, color2: RENK2, pattern: DESEN }, alan(u)))) { const d = String(j[k] === undefined ? "" : j[k]).toLowerCase().trim(); if (!v.includes(d)) return null; c[k] = d; }
  const y = String(j.detail === undefined ? "" : j.detail).toLowerCase().trim(); if (AYRINTI.concat(u.rol === "ayak" ? METAL : []).includes(y) && y !== "none") c.detail = y;
  return c;
}
// Üretimin istemine yazılan cümle: fotoğraftan okunan kesim (yalnız boy, yaka, kapama gibi biçim ve renk)
export function cumle(u, t) {
  if (!t) return ""; const a = u.rol === "dis" ? "coat" : ad(u), p = t.pattern === "plain" ? "" : (t.color2 === "none" ? "" : "and " + t.color2 + " ") + t.pattern + " ";
  if (u.rol === "dis" || u.rol === "ceket") return "The " + a + " is " + t.color + " " + p + "and ends at the " + (t.length === "knee" ? "knee" : t.length === "below knee" ? "calf" : t.length) + (/waist|hip/.test(t.length) ? ", it is short and does not reach the thighs" : t.length === "mid-thigh" ? ", well above the knees" : "") + "; it has a " + t.collar.replace("no collar", "collarless neckline") + (t.closure === "not visible" ? "" : " and " + t.closure) + (t.closure === "double-breasted buttons" ? " in two vertical rows" : "") + ". ";
  if (u.rol === "ust") return "The " + a + " is " + t.color + " " + p + "with a " + t.neck + " and " + (t.sleeve === "sleeveless" ? "no" : t.sleeve) + " sleeves. ";
  if (u.rol === "ayak") return "The " + a + " are " + t.color + " " + t.kind + "s" + (t.laces === "yes" ? " with laces" : "") + ". ";
  if (u.rol === "alt" && t.kind) return "The trousers are " + t.color + " " + p + t.cut + "-cut " + t.kind + (t.ripped === "yes" ? " with ripped knees" : "") + ". ";
  return "";
}
/* Dış giyimin istemdeki adı: ürün adındaki "kaban" istemde "coat" olunca model dize inen kaban çiziyordu; kısa olan kısa diye yazılır. */
export const turu = (u, t) => t && u.rol === "dis" && u.tur === "coat" ? (/waist|hip/.test(t.length) ? "short wool jacket" : t.length === "mid-thigh" ? "short coat" : "") : "";
// Işık ve gölgenin karıştırdığı komşu renkler aynı sayılır
const YAKIN = [["black", "dark grey"], ["black", "navy"], ["dark grey", "light grey"], ["white", "cream"], ["cream", "beige"], ["beige", "camel"], ["camel", "brown"], ["navy", "blue"], ["royal blue", "blue"], ["blue", "light blue"], ["burgundy", "red"], ["burgundy", "purple"]];
const ayni = (l, a, b) => a === b || l.some(p => p.includes(a) && p.includes(b));
/* a: görseldeki, b: üründeki tarif → farklı alanların adları ([] = uyuyor). pantolon: altta pantolon var, botun boyu görünmez */
export function kiyas(u, a, b, pantolon) {
  if (!a || !b) return ["okunamadı"]; const f = [], F = alan(u), uzak = k => Math.abs(F[k].indexOf(a[k]) - F[k].indexOf(b[k]));
  const r = (x, y) => ayni(YAKIN, x, y), desenli = a.pattern !== "plain" && b.pattern !== "plain" && a.color2 !== "none" && b.color2 !== "none";   // desende zemin ile ikinci renk yer değiştirebilir
  if (desenli ? !(r(a.color, b.color) && r(a.color2, b.color2)) && !(r(a.color, b.color2) && r(a.color2, b.color)) : !r(a.color, b.color)) f.push("renk");
  if (a.pattern !== b.pattern) f.push("desen");
  if (F.collar && a.collar !== b.collar) f.push("yaka");
  if (F.length && uzak("length") > 1) f.push("boy");
  if (F.closure && a.closure !== b.closure && a.closure !== "not visible" && b.closure !== "not visible") f.push("kapama");
  if (F.neck && a.neck !== b.neck) f.push("yaka");
  if (F.sleeve && a.sleeve !== b.sleeve) f.push("kol");
  if (F.kind && !ayni([["tailored trousers", "casual trousers"], ["shoulder bag", "handbag"]].concat(pantolon ? [["ankle boot", "tall boot"]] : []), a.kind, b.kind)) f.push("tür");
  if (F.cut && uzak("cut") > 1) f.push("kesim");
  if (F.shape && a.shape !== b.shape && (a.shape === "pencil" || b.shape === "pencil")) f.push("kesim");
  if (F.ripped && a.ripped !== b.ripped) f.push("yırtık");
  if (F.laces && a.laces !== b.laces) f.push("bağcık");
  if (F.heel && a.heel !== b.heel && (a.heel === "high thin" || b.heel === "high thin")) f.push("topuk");
  if (F.material && !ayni([["smooth leather", "shiny patent"]], a.material, b.material)) f.push("malzeme");
  return f;
}
/* Kombinde olmayan gömlek yakası: üst parçanın boynu yakından ayrı sorulur (27 Aralık 2026: canlı kadın mankende kazağın altında gömlek vardı; pazarlama projesinin 9 görsellik
   ölçümünde sorulan 8'i de doğru). Gömlekte sorulmaz: içindeki tişört gömleğin yakası sanılabiliyor. Döner: istek ya da null (sorulacak üst yok) */
export function katmanIstek(u, resim) {
  if (!u || u.rol !== "ust" || u.k === "gomlek") return null;
  return sor("This is a close-up of a person. Look only at the neckline of the " + ad(u) + ". Is the collar of another garment, such as a shirt collar, visible around the neck above the " + ad(u) + "? The collar of the open coat or jacket worn over it does not count. {\"shirt_collar\": one of [no, yes]}. Answer only with that JSON object.", resim, 60);
}
export function katmanCoz(yanit) { let j = yanit; if (typeof j === "string") { try { j = JSON.parse(j.slice(j.indexOf("{"), j.lastIndexOf("}") + 1)); } catch (e) { return null; } } const c = String((j || {}).shirt_collar); return /^yes$/i.test(c) ? 1 : /^no$/i.test(c) ? 0 : null; }
/* Denetimin sürümü: kural sıkılaşınca eski onaylardan hangilerinin yeniden bakılacağı. 2: çift çanta sayılır (yalnız çantalı kombinler yeniden denetlenir).
   3: küçük fark da kabul edilmez; ayakkabının malzemesi, ince topuğu, kazaktan çıkan gömlek yakası ve görüntüden ölçülen renk de tutmalı (Bahadir, 27 Aralık 2026: "kesin benzediğine emin ol"). Eskiler geçersizdir.
   4: yırtık, nakış, büyük baskı, taş, dantel gibi birebir çizilemeyen ayrıntısı olan ürün kombine alınmaz (27 Aralık 2026: jean'de tek dizde küçük yırtık vardı, mankende iki dizde de
   çizildi; "yırtık var mı" sorusu bunu ayıramıyor). */
export const SURUM = 4, gecerli = s => (s || 1) >= 4;
export const cizilmez = t => !t ? "" : t.ripped === "yes" ? "yırtık" : t.detail ? "zor ayrıntı" : "";
// Adı renkli, fotoğrafı siyah görünen ürün: rengi taşıyan kombinde siyah durur (28 Aralık 2026: "Kahve tonları"nın çok koyu kahve kazağı mankende siyah çıktı)
export const koyu = (t, renk) => t && t.color === "black" && renk && !/^(siyah|lacivert|gri)$/.test(renk) ? "siyah görünüyor" : "";
/* Üretilen görselin bütün denetimi. En çok hatanın çıktığı parça (dış giyim) önce; önemli hata çıkınca kalanı sorulmaz. T: ürün tarifleri (Map).
   Döner: [] uyuyor · [{ rol, img, ne: [...] }] uymuyor · null: model cevap vermedi (karar yok) */
export async function denetle(parcalar, T, tam, yakin, sorgu, renk) {
  // Renk önce görüntüden ölçülür (api/renk.js, ücretsiz): tonu kaymış görsel için modele hiç sorulmaz
  if (renk) { const k = parcalar.filter(u => renk(u)); if (k.length) return k.map(u => ({ rol: u.rol, img: u.img, ne: ["renk"] })); }
  const pantolon = parcalar.some(u => u.k === "pantolon"), S = r => r === "dis" || r === "ceket" ? 0 : 1;
  const bir = async u => { const a = await gorselTarif(u, tam, yakin, sorgu); return a ? kiyas(u, a, T.get(u)) : null; };
  for (const l of [parcalar.filter(u => !S(u.rol)), parcalar.filter(u => S(u.rol))]) {
    const r = await Promise.all(l.map(bir)); if (r.includes(null)) return null;
    const f = l.map((u, i) => ({ rol: u.rol, img: u.img, ne: r[i] })).filter(x => x.ne.length); if (f.length) return f;
  }
  const ust = parcalar.find(u => u.rol === "ust" && u.k !== "gomlek" && (T.get(u) || {}).neck !== "shirt collar");   // üstün kendisi yakalıysa sorulmaz
  const [ek, yaka] = await Promise.all([sorgu(tarifIstek({ rol: "ek" }, tam)).then(y => ekCoz(y, parcalar.map(u => u.rol))), ust ? yakin("ust").then(r => sorgu(katmanIstek(ust, r))).then(katmanCoz) : 0]);
  if (ek === null || yaka === null) return null; if (yaka) ek.push("fazla yaka");
  return ek.length ? [{ rol: "ek", ne: ek }] : [];
}
/* yakin: bugünün ya da yarının kombini; güne yayma beklenmez, yalnız toplam sınır geçerlidir.
   Harcama ayarı (api/wrangler.toml): GK_DENETIM_USD toplam sınır, GK_DENETIM_BAS ve GK_DENETIM_BIT günler. Harcama güne yayılır: ay sonuna kalmadan
   bitmesin. Dönem ya da sınır dolunca yeni görsel üretilmez, denetlenmemiş görsel hiç gösterilmez. */
export function butce(env, usd, bugun, yakin) {
  const S = +(env.GK_DENETIM_USD || 0), a = Date.parse(env.GK_DENETIM_BAS || ""), b = Date.parse(env.GK_DENETIM_BIT || ""), t = Date.parse(bugun);
  if (!(S > 0) || !(a <= t) || !(t < b)) return 0;
  return Math.max(0, (yakin ? S : Math.min(S, S * ((t - a) / 864e5 + 5) / ((b - a) / 864e5))) - usd);
}
