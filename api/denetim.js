/* Günün kombini görselinin denetimi (23 Aralık 2026). Görsel ancak bütün parçaları gerçek ürüne uyunca gösterilir ve paylaşılır.
   1) Her ürünün mağaza fotoğrafı görme modeline tarif ettirilir (renk, desen, yaka, boy, kapama…). Bu tarif üretimin istemine de yazılır.
   2) Üretilen görseldeki aynı parça ayrı bir istekle tarif ettirilir. İki resim aynı istekte sorulmaz: model birinin özelliğini ötekine yazıyor.
   3) Kararı bu dosya verir (kiyas); "aynı mı" diye sorulunca model çoğu zaman evet diyor. Okunamayan tarif uymuyor sayılır.
   Tarif başına ≈ $0,0001. Ölçüm: tools/manken-testi/olcum.mjs. */
export const MODEL_DENETIM = "@cf/google/gemma-4-26b-a4b-it";
const RENK = ["black", "dark grey", "light grey", "white", "cream", "beige", "camel", "brown", "navy", "blue", "light blue", "green", "red", "burgundy", "pink", "purple", "yellow", "orange", "multicolor"];
const YAKA = { collar: ["notched lapel", "shawl collar", "shirt collar", "stand collar", "hood", "no collar", "fur collar", "biker collar"], length: ["waist", "hip", "mid-thigh", "knee", "below knee"], closure: ["single-breasted buttons", "double-breasted buttons", "zip", "asymmetric zip", "tie belt", "hooks", "not visible"] };
const OZ = { dis: YAKA, ceket: YAKA,
  ust: { neck: ["crew neck", "v-neck", "turtleneck", "shirt collar", "henley neck with buttons", "hood", "half zip", "off-shoulder", "cardigan"], sleeve: ["long", "short", "sleeveless"] },
  alt: { kind: ["jeans", "tailored trousers", "casual trousers", "skirt", "shorts"], cut: ["slim", "straight", "wide"], ripped: ["no", "yes"] },
  etek: { shape: ["pencil", "a-line", "pleated"], length: ["mini", "knee", "midi", "maxi"] },
  tek: { length: ["mini", "knee", "midi", "maxi"], sleeve: ["long", "short", "sleeveless"] },
  ayak: { kind: ["ankle boot", "tall boot", "sneaker", "loafer", "heeled shoe", "sandal", "flat shoe"], laces: ["no", "yes"], heel: ["flat", "block", "high thin"] },
  canta: { kind: ["shoulder bag", "handbag", "backpack", "clutch"], material: ["leather", "fabric"] } };
const DESEN = ["plain", "checked", "striped", "animal print", "floral", "fair isle or argyle", "other print"];
const AD = { mont: "coat or jacket", ceket: "jacket", triko: "sweater", gomlek: "shirt", bluz: "blouse", tisort: "t-shirt", sweat: "sweatshirt", elbise: "dress", pantolon: "trousers", bot: "boots", ayakkabi: "shoes", canta: "bag", takim: "suit" };
const alan = u => u.k === "elbise" && u.rol === "alt" ? OZ.etek : OZ[u.rol] || {};
const ad = u => u.k === "elbise" && u.rol === "alt" ? "skirt" : AD[u.k] || "item";
const ISINIF = { dis: "outermost coat or jacket", ceket: "jacket", ust: "top worn under the jacket or coat (or the only top)" };
/* u: { ad, k, rol } · resim: data adresi · urun: mağaza fotoğrafı mı (yoksa üretilen manken görseli) */
export function tarifIstek(u, resim, urun) {
  const a = ad(u), o = Object.assign({ color: RENK, pattern: DESEN }, alan(u)), s = Object.entries(o).map(([k, v]) => "\"" + k + "\": one of [" + v.join(", ") + "]").join(", ");
  const t = urun ? "This is a shop photo of one product: " + a + ", named " + JSON.stringify(String(u.ad || "").slice(0, 120)) + ". Other clothes in the photo are not the product. Describe only the " + a + "."
    : "This is a full-body picture of a person. Look only at the " + (ISINIF[u.rol] || a) + ". Describe it exactly as drawn.";
  return { max_tokens: 160, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text: t + " Look carefully at every detail. Answer only with one JSON object: {" + s + "}" }, { type: "image_url", image_url: { url: resim } }] }] };
}
// Modelin cevabı → tarif; istenen alanlardan biri eksikse ya da listede yoksa null (okunamadı)
export function tarifCoz(u, yanit) {
  let j = yanit; if (typeof j === "string") { const a = j.indexOf("{"), b = j.lastIndexOf("}"); try { j = JSON.parse(j.slice(a, b + 1)); } catch (e) { return null; } }
  if (!j || typeof j !== "object") return null; const c = {};
  for (const [k, v] of Object.entries(Object.assign({ color: RENK, pattern: DESEN }, alan(u)))) { const d = String(j[k] === undefined ? "" : j[k]).toLowerCase().trim(); if (!v.includes(d)) return null; c[k] = d; }
  return c;
}
// Üretimin istemine yazılan cümle: fotoğraftan okunan kesim (yalnız boy, yaka, kapama gibi biçim ve renk)
export function cumle(u, t) {
  if (!t) return ""; const a = u.rol === "dis" ? "coat" : ad(u), p = t.pattern === "plain" ? "" : t.pattern + " ";
  if (u.rol === "dis" || u.rol === "ceket") return "The " + a + " is " + t.color + " " + p + "and ends at the " + (t.length === "knee" ? "knee" : t.length === "below knee" ? "calf" : t.length) + (/waist|hip/.test(t.length) ? ", it is short and does not reach the thighs" : t.length === "mid-thigh" ? ", well above the knees" : "") + "; it has a " + t.collar.replace("no collar", "collarless neckline") + (t.closure === "not visible" ? "" : " and " + t.closure) + (t.closure === "double-breasted buttons" ? " in two vertical rows" : "") + ". ";
  if (u.rol === "ust") return "The " + a + " is " + t.color + " " + p + "with a " + t.neck + " and " + (t.sleeve === "sleeveless" ? "no" : t.sleeve) + " sleeves. ";
  if (u.rol === "ayak") return "The " + a + " are " + t.color + " " + t.kind + "s" + (t.laces === "yes" ? " with laces" : "") + ". ";
  if (u.rol === "alt" && t.kind) return "The trousers are " + t.color + " " + p + t.cut + "-cut " + t.kind + (t.ripped === "yes" ? " with ripped knees" : "") + ". ";
  return "";
}
/* Dış giyimin istemdeki adı: ürün adındaki "kaban" istemde "coat" olunca model dize inen kaban çiziyordu; kısa olan kısa diye yazılır. */
export const turu = (u, t) => t && u.rol === "dis" && u.tur === "coat" ? (/waist|hip/.test(t.length) ? "short wool jacket" : t.length === "mid-thigh" ? "short coat" : "") : "";
// Işık ve gölgenin karıştırdığı komşu renkler aynı sayılır
const YAKIN = [["black", "dark grey"], ["black", "navy"], ["dark grey", "light grey"], ["white", "cream"], ["cream", "beige"], ["beige", "camel"], ["camel", "brown"], ["navy", "blue"], ["blue", "light blue"], ["burgundy", "red"], ["burgundy", "purple"]];
const ayni = (l, a, b) => a === b || l.some(p => p.includes(a) && p.includes(b));
/* a: görseldeki, b: üründeki tarif → farklı alanların adları ([] = uyuyor). pantolon: altta pantolon var, botun boyu görünmez */
export function kiyas(u, a, b, pantolon) {
  if (!a || !b) return ["okunamadı"]; const f = [], F = alan(u), uzak = k => Math.abs(F[k].indexOf(a[k]) - F[k].indexOf(b[k]));
  if (!ayni(YAKIN, a.color, b.color) && !((a.color === "multicolor" || b.color === "multicolor") && a.pattern === b.pattern && a.pattern !== "plain")) f.push("renk");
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
  if (F.heel && uzak("heel") > 1) f.push("topuk");
  if (F.material && a.material !== b.material) f.push("malzeme");
  return f;
}
