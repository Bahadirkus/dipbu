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
const DIS = { hood: ["yes", "no"], length: ["waist", "hip", "mid-thigh", "knee", "ankle"] };
const ALAN = {
  ust: { ...UST, ...EK, neck: ["hood", "shirt or polo collar", "high neck", "v-neck", "round neck", "other"] }, dis: { ...UST, ...EK, ...DIS }, ceket: { ...UST, ...EK, ...DIS }, takim: { ...UST, trousers: "R:trousers", ...EK },
  tek: { ...UST, skirt: "R:skirt part", ...EK, length: ["mini", "knee", "midi", "ankle"] },
  ic: { collar: UST.collar, chest: UST.chest, pattern: EK.pattern, graphic: EK.graphic },   // açık ceketin ya da montun altındaki üst: yalnız görünen yeri
  alt: { waistband: "R:waistband", thigh: "R:thigh area", side: "R:stripe along the side seam (none if there is no stripe)", lower_leg: "R:lower leg part", hem: "R:bottom edge", kind: ["trousers", "jeans", "joggers", "shorts", "skirt", "leggings"], length: ["mini", "knee", "midi", "ankle"], pattern: EK.pattern },
  ayak: { upper: "R:main upper part of the shoe", sole: "R:sole", kind: ["sneaker", "ankle boot", "tall boot", "loafer or flat", "heeled shoe", "sandal or slipper"], laces: ["yes", "no"] },
  canta: { body: "R:body of the bag", kind: ["handbag or shoulder bag", "backpack", "sling bag", "belt bag", "clutch"], count: ["one", "two or more"] }, atki: { main: "R:scarf", pattern: EK.pattern }, kemer: { main: "R:belt" } };
/* roller: kombindeki bütün roller (tek ürün: yalnız o). Açık dış giyimin altındaki üst ya da elbise yalnız göğsünden okunur */
export const alan = (rol, roller) => (rol === "ust" || rol === "tek") && roller.some(r => r === "dis" || r === "ceket" || r === "takim") ? "ic" : ALAN[rol] ? rol : "canta";
const GIYSI_DEGIL = new Set(["ayak", "canta", "atki", "kemer"]);   // giyside üretilen görselin açıklığı da aynı istekte sorulur (body; 31 Aralık 2026)
export function soru(u, roller, urun) {
  const a = parcaAdi(u), al = alan(u.rol, roller), l = Object.entries(ALAN[al]).map(([k, v]) => "\"" + k + "\": " + (Array.isArray(v) ? "one of [" + v.join(", ") + "]" : "color of the " + v.slice(2))).join("; ");
  return (urun ? "Shop photo of one product: " + a + ", named " + JSON.stringify(String(u.ad || "").slice(0, 120)) + ". It may be cut out of the photo with rough or missing edges. Other clothes are not the product. Describe only the " + a + "."
    : "Picture of a person. " + (al === "ic" ? "Describe only the " + a + " worn UNDER the open coat or jacket, visible in the middle of the chest; ignore the coat or jacket completely." : u.rol === "dis" || u.rol === "ceket" ? "Describe only the outermost " + a + ", ignore the clothes under it." : "Describe only the " + a + ", exactly as drawn.")) +
    " Look at each area separately and carefully; areas often have different colors. Every color is exactly one of [" + RENK.join(", ") + "]; answer none only when the area does not exist or cannot be seen. Answer only with one JSON object: {" + l + (urun || GIYSI_DEGIL.has(u.rol) ? "" : "; \"body\": one of [clothed, underwear or swimwear, naked]; naked when genitals, buttocks or female breasts are not covered by clothing, also for a statue or a painting") + "}";
}
export const istek = (u, roller, resim, urun) => ({ max_tokens: 300, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text: soru(u, roller, urun) }, { type: "image_url", image_url: { url: resim } }] }] });
export function coz(yanit) {
  let j = yanit; if (typeof j === "string") { try { j = JSON.parse(j.slice(j.indexOf("{"), j.lastIndexOf("}") + 1)); } catch (e) { return null; } }
  return j && typeof j === "object" && Object.keys(j).length ? Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v).toLowerCase().trim().slice(0, 40)])) : null;
}
// Işık ve gölgenin karıştırdığı renkler aynı sayılır
const YAKIN = [["black", "dark grey"], ["black", "navy"], ["black", "brown"], ["dark grey", "light grey"], ["dark grey", "navy"], ["dark grey", "brown"], ["dark grey", "olive"], ["dark grey", "blue"], ["light grey", "white"], ["light grey", "beige"], ["light grey", "light blue"], ["light grey", "cream"], ["white", "cream"], ["white", "light blue"], ["cream", "beige"], ["cream", "yellow"], ["cream", "tan"], ["beige", "tan"], ["tan", "brown"], ["tan", "orange"], ["tan", "olive"], ["navy", "blue"], ["blue", "light blue"], ["green", "olive"], ["olive", "brown"], ["olive", "beige"], ["burgundy", "red"], ["burgundy", "purple"], ["burgundy", "brown"], ["pink", "red"], ["orange", "red"], ["white", "beige"], ["red", "brown"], ["olive", "yellow"], ["purple", "light grey"], ["yellow", "orange"]];
// Model bazen birden çok renk ("red,black") ya da listede olmayan bir söz yazar: tanınan renkler alınır, biri uyuyorsa uyar; hiçbiri tanınmıyorsa karar verilmez
const renkler = s => String(s).split(/[,/&]| and /).map(x => x.trim()).filter(x => x !== "none" && RENK.includes(x));
const yakin = (a, b) => renkler(a).some(x => renkler(b).some(y => x === y || YAKIN.some(p => p.includes(x) && p.includes(y))));
/* a: üründeki, b: görseldeki tarif → farklı alanlar ([] = uyuyor), null: okunamadı */
const UZUN = /jean|pantolon|tayt|jogger|e[sş]ofman alt|trouser|pants/i, KISA = /[sş]ort|short|bermuda|kapri|etek|skirt/i;
const KAPUSON = /kap[uü][sş]on|hood/i;
export function fark(u, roller, a, b) {
  if (!a || !b) return null; const f = [], A = ALAN[alan(u.rol, roller)], kat = ["dis", "ceket", "takim"].includes(u.rol);
  // Desenli kumaşta bölgenin rengi tek değildir. Baştan sona tek renk giyside rengin kayması buradan değil görüntüden ölçülür (renk.js): model tonları karıştırıyor
  const rk = Object.keys(A).filter(k => !Array.isArray(A[k]) && k !== "side" && k !== "sole"), tek = o => { const l = rk.flatMap(k => renkler(o[k] || "")); return l.length > 0 && l.every(x => yakin(x, l[0])); };
  const desenli = /print|floral|checked|stripes/.test((a.pattern || "") + (b.pattern || "")) || (tek(a) && tek(b));
  for (const [k, v] of Object.entries(A)) { const x = a[k], y = b[k]; if (!x || !y) continue;
    if (!Array.isArray(v)) {
      if (k === "side") { if ((x === "none") !== (y === "none") && !/skirt/.test(a.kind + b.kind) && renkler(x + "," + y).some(c => c !== "white")) f.push(k); }
      else if (!desenli && renkler(x).length && renkler(y).length && !yakin(x, y)) f.push(k);
      continue; }
    if (!v.includes(x) || !v.includes(y) || x === y || x === "not visible" || y === "not visible") continue;
    const iki = x + "|" + y;
    if (k === "hood" && KAPUSON.test(u.ad || "") !== (x === "yes")) continue;   // dik yaka kapüşon sanılıyor: ürünün adı doğrulamıyorsa sayılmaz
    if (k === "sleeve" && (!iki.includes("long") || iki.includes("elbow"))) continue;   // kısa ile kolsuz, düşük omuzda karışır
    if (k === "front" && !iki.includes("pullover")) continue;   // önü açık çizilen giyside fermuar ile düğme karışır
    if (k === "front" && /half|belt/.test(iki)) continue;
    if (k === "length" && (Math.abs(v.indexOf(x) - v.indexOf(y)) < 2 || (A === ALAN.alt && !(a.kind === "skirt" && b.kind === "skirt")))) continue;
    if (k === "kind" && A === ALAN.alt && !/shorts|skirt/.test(iki)) continue;
    if (k === "kind" && A === ALAN.alt && /shorts|skirt/.test(x) && UZUN.test(u.ad || "") && !KISA.test(u.ad || "")) continue;   // yakın çekim jean şort sanılıyor: ürünün adı uzun diyorsa sayılmaz
    if (k === "pattern" || k === "laces" || k === "neck") continue;   // sorulur ama karar vermez: rastgele üründe silik çizgi, bağcık ve saçın kapattığı yaka yanlış okunuyor
    if (k === "kind" && A === ALAN.canta && !/backpack/.test(iki)) continue;
    if (k === "kind" && A === ALAN.ayak && !/tall|sandal/.test(iki)) continue;
    if (k === "graphic" && (!(/large/.test(iki) && /none/.test(iki)) || a.pattern !== "plain" || b.pattern !== "plain")) continue;   // desenli kazakta desenin kendisi bazen "büyük baskı" sayılıyor
    f.push(k); }
  if (f.length === 1 && f[0] === "sole") return [];
  // Ceketin ve montun yalnız yakası ya da manşeti farklıysa: astar, içteki gömleğin manşeti görünüyordur
  if (kat && f.length === 1 && (f[0] === "collar" || f[0] === "cuffs")) return [];
  return f;
}
/* Üretilen görselin bütün parçaları. l: parçalar · urun(u), gorsel(u): iki resmin data adresi · sorgu(istek) → modelin cevabı.
   olc(u): renk görüntüden ölçülür, kaymışsa true (renk.js). sade: ürün süzgeç yüzünden amblemsiz çizildi, büyük baskının olmaması sayılmaz. Döner: [{ rol, ne }] ([] = uyuyor). Okunamayan parça karar vermez (görsel engellenmez); o = okunamayan parça sayısı */
export async function kontrolEt(l, urun, gorsel, sorgu, sade, olc) {
  const roller = l.map(u => u.rol), S = []; S.okunmaz = 0; S.vucutsuz = 0;   // vucutsuz: açıklık sorusu cevapsız kalan giysi sayısı
  await Promise.all(l.map(async u => {
    const [a, b] = await Promise.all([urun(u).then(r => sorgu(istek(u, roller, r, true))), gorsel(u).then(r => sorgu(istek(u, roller, r, false)))].map(p => p.then(coz).catch(() => null)));
    const f0 = fark(u, roller, a, b), f = f0 && f0.filter(k => !sade || k !== "graphic"); if (f && olc && await Promise.resolve(olc(u)).catch(() => false)) f.push("renk");
    if (!GIYSI_DEGIL.has(u.rol) && !(b && /^(clothed|underwear|swimwear|naked)/.test(b.body || ""))) S.vucutsuz++;
    if (b && /^naked/.test(b.body || "")) { S.push({ rol: u.rol, ne: (f || []).concat("acik") }); return; }   // açık vücut: hiçbir durumda gösterilmez
    if (f === null) S.okunmaz++; else if (f.length) S.push({ rol: u.rol, ne: f });
  }));
  return S;
}
