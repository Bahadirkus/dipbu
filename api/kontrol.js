/* Mankende gör / Kendinde gör görselinin kontrolü (26 Aralık 2026, Bahadir: "görsel üretim sonrası kesinlikle kontrol olsun, olmamışsa tekrar
   oluşturmalı"). Ayar: wrangler.toml KONTROL (boş: kapalı, "olc": yalnız kayda yazar, "1": açık). Ölçüm: tools/manken-testi/kontrol.mjs.
   Ürün fotoğrafı ve üretilen görseldeki aynı parça AYRI iki istekle, bölge bölge tarif ettirilir (omuz, kol, manşet, etek ucu… hangi renk); kararı bu
   dosya verir (fark). "Aynı mı" diye sorulan görme modeli farkı görmüyor: Koton sweatshirt'te 8 yanlışın 2'sini gördü, bölge bölge 8'ini.
   Ürünün tarifi ürün başına bir kez yapılır, saklanabilir. Baş bölgesi (yüz) hiçbir istekte gönderilmez (YER). */
const RENK = ["black", "dark grey", "light grey", "white", "cream", "beige", "tan", "brown", "navy", "blue", "light blue", "green", "olive", "red", "burgundy", "pink", "purple", "yellow", "orange", "none"];
const AD = { mont: "coat or jacket", ceket: "jacket", triko: "knitwear top", gomlek: "shirt", bluz: "blouse", tisort: "t-shirt", sweat: "sweatshirt", elbise: "dress", pantolon: "trousers or shorts", spor: "sportswear", ayakkabi: "shoes", bot: "boots", canta: "bag", takim: "two-piece set (jacket or top, and trousers)" }, AD_ROL = { atki: "scarf", kemer: "belt" };
export const parcaAdi = u => u.k === "elbise" && u.rol === "alt" ? "skirt" : u.k === "spor" ? { alt: "sports bottoms", takim: "two-piece tracksuit" }[u.rol] || "sports top" : AD_ROL[u.rol] || AD[u.k] || "item";
// Görselde bakılacak yer (üst, alt, yan oranı). Üst sınır hiçbir rolde çenenin üstüne çıkmaz
const YER = { dis: [0.17, 0.2, 0.16], ceket: [0.17, 0.35, 0.16], ust: [0.17, 0.36, 0.16], alt: [0.42, 0.04, 0.2], tek: [0.17, 0.08, 0.16], takim: [0.17, 0.04, 0.16], ayak: [0.8, 0, 0.22], canta: [0.17, 0.15, 0.08], atki: [0.17, 0.35, 0.18], kemer: [0.35, 0.4, 0.2] };
export const yer = rol => YER[rol] || [0.17, 0.02, 0.1];
const UST = { collar: "R:collar, neckline band or hood edge", shoulder_top: "R:shoulder area between the neck and the arm", upper_arm: "R:upper sleeve", forearm: "R:lower sleeve", cuffs: "R:cuffs", chest: "R:chest", belly: "R:belly area", hem: "R:bottom edge of the garment" };
const EK = { sleeve: ["long", "elbow", "short", "sleeveless", "not visible"], front: ["closed pullover", "full zip", "half zip", "buttons", "belt or wrap", "not visible"], pattern: ["plain", "color blocks", "horizontal stripes", "vertical stripes", "checked", "animal print", "floral", "other all-over print"], graphic: ["none", "small logo", "large graphic"] };
const ALAN = {
  ust: { ...UST, ...EK }, dis: { ...UST, ...EK }, ceket: { ...UST, ...EK }, takim: { ...UST, trousers: "R:trousers", ...EK },
  tek: { ...UST, skirt: "R:skirt part", ...EK, length: ["mini", "knee", "midi", "ankle"] },
  ic: { collar: UST.collar, chest: UST.chest, pattern: EK.pattern, graphic: EK.graphic },   // açık ceketin ya da montun altındaki üst: yalnız görünen yeri
  alt: { waistband: "R:waistband", thigh: "R:thigh area", side: "R:stripe along the side seam (none if there is no stripe)", lower_leg: "R:lower leg part", hem: "R:bottom edge", kind: ["trousers", "jeans", "joggers", "shorts", "skirt", "leggings"], length: ["mini", "knee", "midi", "ankle"], pattern: EK.pattern },
  ayak: { upper: "R:main upper part of the shoe", sole: "R:sole", kind: ["sneaker", "ankle boot", "tall boot", "loafer or flat", "heeled shoe", "sandal or slipper"], laces: ["yes", "no"] },
  canta: { body: "R:body of the bag", kind: ["handbag or shoulder bag", "backpack", "clutch"] }, atki: { main: "R:scarf", pattern: EK.pattern }, kemer: { main: "R:belt" } };
/* roller: kombindeki bütün roller (tek ürün: yalnız o). Açık dış giyimin altındaki üst ya da elbise yalnız göğsünden okunur */
export const alan = (rol, roller) => (rol === "ust" || rol === "tek") && roller.some(r => r === "dis" || r === "ceket" || r === "takim") ? "ic" : ALAN[rol] ? rol : "canta";
export function soru(u, roller, urun) {
  const a = parcaAdi(u), al = alan(u.rol, roller), l = Object.entries(ALAN[al]).map(([k, v]) => "\"" + k + "\": " + (Array.isArray(v) ? "one of [" + v.join(", ") + "]" : "color of the " + v.slice(2))).join("; ");
  return (urun ? "Shop photo of one product: " + a + ", named " + JSON.stringify(String(u.ad || "").slice(0, 120)) + ". It may be cut out of the photo with rough or missing edges. Other clothes are not the product. Describe only the " + a + "."
    : "Picture of a person. " + (al === "ic" ? "Describe only the " + a + " worn UNDER the open coat or jacket, visible in the middle of the chest; ignore the coat or jacket completely." : u.rol === "dis" || u.rol === "ceket" ? "Describe only the outermost " + a + ", ignore the clothes under it." : "Describe only the " + a + ", exactly as drawn.")) +
    " Look at each area separately and carefully; areas often have different colors. Every color is exactly one of [" + RENK.join(", ") + "]; answer none only when the area does not exist or cannot be seen. Answer only with one JSON object: {" + l + "}";
}
export const istek = (u, roller, resim, urun) => ({ max_tokens: 300, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text: soru(u, roller, urun) }, { type: "image_url", image_url: { url: resim } }] }] });
export function coz(yanit) {
  let j = yanit; if (typeof j === "string") { try { j = JSON.parse(j.slice(j.indexOf("{"), j.lastIndexOf("}") + 1)); } catch (e) { return null; } }
  return j && typeof j === "object" && Object.keys(j).length ? Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v).toLowerCase().trim().slice(0, 40)])) : null;
}
// Işık ve gölgenin karıştırdığı renkler aynı sayılır
const YAKIN = [["black", "dark grey"], ["black", "navy"], ["black", "brown"], ["dark grey", "light grey"], ["dark grey", "navy"], ["dark grey", "brown"], ["dark grey", "olive"], ["dark grey", "blue"], ["light grey", "white"], ["light grey", "beige"], ["light grey", "light blue"], ["light grey", "cream"], ["white", "cream"], ["white", "light blue"], ["cream", "beige"], ["cream", "yellow"], ["cream", "tan"], ["beige", "tan"], ["tan", "brown"], ["tan", "orange"], ["tan", "olive"], ["navy", "blue"], ["blue", "light blue"], ["green", "olive"], ["olive", "brown"], ["olive", "beige"], ["burgundy", "red"], ["burgundy", "purple"], ["burgundy", "brown"], ["pink", "red"], ["orange", "red"]];
const yakin = (a, b) => a === b || YAKIN.some(p => p.includes(a) && p.includes(b));
const DES = { "color blocks": "p", "horizontal stripes": "c", "vertical stripes": "c" };
/* a: üründeki, b: görseldeki tarif → farklı alanlar ([] = uyuyor), null: okunamadı */
export function fark(u, roller, a, b) {
  if (!a || !b) return null; const f = [], A = ALAN[alan(u.rol, roller)];
  for (const [k, v] of Object.entries(A)) { const x = a[k], y = b[k]; if (!x || !y) continue;
    if (!Array.isArray(v)) { if (x !== "none" && y !== "none" && !yakin(x, y)) f.push(k); else if (k === "side" && (x === "none") !== (y === "none")) f.push(k); continue; }
    if (!v.includes(x) || !v.includes(y) || x === y || x === "not visible" || y === "not visible") continue;
    if (k === "sleeve" && [x, y].includes("elbow") && !(x + y).includes("sleeveless")) continue;
    if (k === "front" && (x + y).includes("zip") && x.includes("zip") && y.includes("zip")) continue;
    if (k === "front" && (x + y).includes("belt")) continue;
    if (k === "length" && Math.abs(v.indexOf(x) - v.indexOf(y)) < 2) continue;
    if (k === "kind" && A === ALAN.alt && !/shorts|skirt/.test(x + y)) continue;
    if (k === "kind" && A === ALAN.canta && !(x + y).includes("backpack")) continue;
    if (k === "pattern" && ((DES[x] || x) === "p" || (DES[y] || y) === "p" || (DES[x] && DES[x] === DES[y]))) continue;
    if (k === "graphic" && !(x + y).includes("large")) continue;
    f.push(k); }
  return f;
}
/* Üretilen görselin bütün parçaları. l: parçalar · urun(u), gorsel(u): iki resmin data adresi · sorgu(istek) → modelin cevabı.
   Döner: [{ rol, ne }] ([] = uyuyor). Okunamayan parça karar vermez (görsel engellenmez); o = okunamayan parça sayısı */
export async function kontrolEt(l, urun, gorsel, sorgu) {
  const roller = l.map(u => u.rol), S = []; S.okunmaz = 0;
  await Promise.all(l.map(async u => {
    const [a, b] = await Promise.all([urun(u).then(r => sorgu(istek(u, roller, r, true))), gorsel(u).then(r => sorgu(istek(u, roller, r, false)))].map(p => p.then(coz).catch(() => null)));
    const f = fark(u, roller, a, b); if (f === null) S.okunmaz++; else if (f.length) S.push({ rol: u.rol, ne: f });
  }));
  return S;
}
