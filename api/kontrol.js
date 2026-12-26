/* Mankende gör / Kendinde gör görselinin kontrolü (26 Aralık 2026, Bahadir: "görsel üretim sonrası kesinlikle kontrol olsun, olmamışsa tekrar
   oluşturmalı"). ŞU AN YALNIZ ÖLÇÜM: tools/manken-testi/olcum.mjs KONTROL=1; canlıya bağlı değil.
   Modele tek resim gider: solda ürün (modele çizdirilen, maskeli fotoğraf), sağda üretilen görselde o parçanın yeri. Baş bölgesi hiç gönderilmez. */
const AD = { mont: "coat or jacket", ceket: "jacket", triko: "knitwear", gomlek: "shirt", bluz: "blouse", tisort: "t-shirt", sweat: "sweatshirt", elbise: "dress", pantolon: "trousers", spor: "sportswear", ayakkabi: "shoes", bot: "boots", canta: "bag", takim: "two-piece set" };
const AD_ROL = { atki: "scarf", kemer: "belt" };
export const parcaAdi = u => u.tur || (u.k === "elbise" && u.rol === "alt" ? "skirt" : AD_ROL[u.rol] || AD[u.k] || "item");
// Görselde bakılacak yer (üst, alt, yan oranı). Üst sınır hiçbir rolde yüzün altından yukarı çıkmaz
export const YER = { dis: [0.17, 0.2, 0.16], ceket: [0.17, 0.35, 0.16], ust: [0.17, 0.36, 0.16], alt: [0.42, 0.04, 0.2], tek: [0.17, 0.08, 0.16], takim: [0.17, 0.04, 0.16], ayak: [0.8, 0, 0.22], canta: [0.17, 0.15, 0.08], atki: [0.15, 0.35, 0.18], kemer: [0.35, 0.4, 0.2] };
export const yer = rol => YER[rol] || [0.17, 0.02, 0.1];
const ALAN = { type: ["same", "different"], main_color: ["same", "slightly different", "different"], color_parts: ["same", "different", "no parts"], pattern_or_print: ["same", "slightly different", "different", "none"], neck_or_collar: ["same", "different", "not visible"], sleeves: ["same", "different", "not visible"], front_closure: ["same", "different", "not visible"], length: ["same", "slightly different", "different", "not visible"] };
export function istek(u, resim) {
  const a = parcaAdi(u), s = Object.entries(ALAN).map(([k, v]) => "\"" + k + "\": one of [" + v.join(", ") + "]").join(", ");
  return { max_tokens: 260, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text: "Two pictures side by side. LEFT: the real " + a + " sold in a shop. RIGHT: a drawing of a person who should be wearing exactly that " + a + "; other clothes on the right do not matter. You are a strict quality inspector looking for drawing mistakes. " +
    "First write \"left\": what the " + a + " on the left looks like (colors and where each color is, pattern, collar, sleeves, closure), at most 25 words. Then \"right\": what the " + a + " on the right looks like, at most 25 words. Then compare. color_parts is about collar, cuffs, sleeves, panels or trims that have another color than the body: the same parts must have the same colors on both sides. " +
    "Ignore light, pose, wrinkles, crop and small text. Answer only with one JSON object: {\"left\": text, \"right\": text, " + s + "}" }, { type: "image_url", image_url: { url: resim } }] }] };
}
export function coz(yanit) {
  let j = yanit; if (typeof j === "string") { try { j = JSON.parse(j.slice(j.indexOf("{"), j.lastIndexOf("}") + 1)); } catch (e) { return null; } }
  if (!j || typeof j !== "object") return null; const c = { left: String(j.left || "").slice(0, 200), right: String(j.right || "").slice(0, 200) };
  for (const [k, v] of Object.entries(ALAN)) { const d = String(j[k] || "").toLowerCase().trim(); if (!v.includes(d)) return null; c[k] = d; }
  return c;
}
