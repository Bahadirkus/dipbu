/* Karma kombin (26 Aralık 2026): uygulamanın kuralları kişiye uygun ve stoktaki aday ürünleri seçer, yapay zekâ yalnızca bu listeden kombini kurar (/asistan/kur).
   Model ürün uyduramaz: numaradan başka cevap kabul edilmez, seçimi uygulama ayrıca denetler (assets/app.js yzUygula). Cevap gelmezse uygulama
   kuralların kombinini gösterir. Ölçüm (60 istek, yolu gizlenmiş üç puanlama): iyi kombin kurallar 26/33/38, yalnız model 21/34/30, karma 40/44/50.
   Kombin başına ≈ 0,0007 $, ortanca 2,4 sn. Yazı saklanmaz. */
import { cagir, yapay, yanit } from "./yapay.js";
import { metinUsd } from "./maliyet.js";
export const MODEL_KUR = "@cf/openai/gpt-oss-120b", kurModeli = env => (env && env.MODEL_KUR) || MODEL_KUR;
const ROL = ["takim", "tek", "ust", "alt", "ceket", "dis", "ayak", "canta", "aks", "taki"], EN_COK = 120;
const MEV = { kis: "kis", ilkbahar: "ilkbahar", yaz: "yaz", sonbahar: "sonbahar" }, KIM = { kadin: "yetişkin kadın", erkek: "yetişkin erkek" };
const duz = (s, n) => String(s === undefined || s === null ? "" : s).replace(/[\s|]+/g, " ").trim().slice(0, n);
const ISTEM = `Sen deneyimli bir stilistsin. Müşterinin mesajı ve mağazalarda şu an stokta olan ürünler verilir. Yalnızca bu listedeki ürünlerden müşteri için EN İYİ TEK kombini kur.
Kombinin iskeleti: (ust + alt) ya da tek ya da (takim + ust; takimda gömlek ya da kazak şart), ve mutlaka bir ayak. dis, ceket, canta, aks isteğe bağlıdır: kombini güzelleştiriyorsa koy, zorlamayla koyma. Her gruptan en çok bir ürün; tek seçersen alt seçme.
Seçerken sırayla:
1. Mesajdaki yer, durum ve istek (ör. cenazede sade ve koyu; konserde rahat; kayakta kayak giysisi). İstenmeyen parça ya da renk asla gelmez; istenen parça ve renk gelir.
2. Mevsim: kışın keten, kolsuz, kısa kollu, sandalet olmaz; yazın kalın triko, bot, mont olmaz. Dışarıda üşünecekse dis koy.
3. Renk ve stil bütünlüğü: birbirine uyan 2-3 renk, en çok bir canlı ya da desenli parça; kemer ve çanta ayakkabıyla uyumlu; spor parçayla klasik parça karışmaz.
4. Fiyat dengesi: tek parça ötekilerden çok pahalı olmasın; bütçe yazıldıysa toplam onu geçmesin; "param yok", "ucuz" denirse uygun fiyatlıları seç.
Yalnızca JSON döndür: neden (kombinin neden uyduğu, en çok 15 kelime), urunler (seçilen ürün numaraları).`;
const SEMA = { type: "object", properties: { neden: { type: "string" }, urunler: { type: "array", maxItems: 7, items: { type: "integer" } } }, required: ["neden", "urunler"] };

// İstek → { metin, kim, mevsim, butce, l: [{ no, r, ad, rk, f }] }; eksik ya da bozuksa null. no: listedeki sırası (1'den)
export function kurIstek(g) {
  const metin = duz(g && g.metin, 500), l = Array.isArray(g && g.urunler) ? g.urunler : [];
  if (!metin || l.length < 2 || l.length > EN_COK) return null;
  const u = l.map((x, i) => ({ no: i + 1, r: x && ROL.includes(x.r) ? x.r : "", ad: duz(x && x.ad, 110), rk: duz(x && x.rk, 40), f: Math.round(+(x && x.f) || 0) }));
  if (u.some(x => !x.r || !x.ad || !(x.f > 0))) return null;
  const kim = KIM[g.cinsiyet] || (g.cinsiyet === "cocuk" ? (g.cocuk === "kiz" ? "kız çocuk" : g.cocuk === "erkek" ? "erkek çocuk" : "çocuk") : ""); if (!kim) return null;
  return { metin, kim, mevsim: MEV[g.mevsim] || "", butce: Math.max(0, Math.round(+g.butce || 0)), l: u };
}
const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export function kurYazi(k, simdi = Date.now()) {
  const d = new Date(simdi + 3 * 36e5);   // Türkiye saati
  return "Mesaj: " + k.metin + "\nKişi: " + k.kim + (k.mevsim ? " · Mevsim: " + k.mevsim : "") + " (bugün " + d.getUTCDate() + " " + AY[d.getUTCMonth()] + ", İstanbul)" + (k.butce ? " · Bütçe: " + k.butce + " TL" : "") +
    "\nÜrünler:\n" + ROL.filter(r => k.l.some(x => x.r === r)).map(r => r + ":\n" + k.l.filter(x => x.r === r).map(x => x.no + " | " + x.ad + " | " + (x.rk || "renk yazmıyor") + " | " + x.f + " TL").join("\n")).join("\n");
}
// Modelin cevabı → listede olan numaralar, yinelemesiz; hiçbiri yoksa null. Listede olmayan tek numara bile varsa cevap geçersizdir (uydurma ürün)
export function kurCevap(y, n) {
  let j = y; if (typeof y === "string") { try { j = JSON.parse(y.slice(y.indexOf("{"), y.lastIndexOf("}") + 1)); } catch (e) { return null; } }
  const u = j && Array.isArray(j.urunler) ? [...new Set(j.urunler.map(Number))] : [];
  return u.length >= 2 && u.length <= 7 && u.every(x => Number.isInteger(x) && x >= 1 && x <= n) ? u : null;
}
export async function kurSor(env, k, D, olcu, sinav) {
  const o = { messages: [{ role: "system", content: ISTEM }, { role: "user", content: kurYazi(k) }], max_tokens: 300, temperature: 0.2, response_format: { type: "json_schema", json_schema: SEMA } };
  const { r, model } = sinav ? { r: await cagir(env, sinav, o), model: sinav } : await yapay(env, "kur", kurModeli(env), o, D);
  if (olcu) olcu.usd = metinUsd(model, r);
  return kurCevap(yanit(r), k.l.length);
}
// Sınav (api/izleme.js): kışın taziyeye takım, gömlek ve ayakkabı kurmalı; şort, sandalet ve kırmızı sweatshirt seçmemeli
export async function kurSina(env, m) {
  const k = kurIstek({ metin: "cenazeye gideceğim ne giyeyim", cinsiyet: "erkek", mevsim: "kis", urunler: [["takim", "siyah yünlü takım elbise", "siyah", 3000], ["ust", "beyaz klasik gömlek", "beyaz", 700], ["ust", "kırmızı baskılı sweatshirt", "kirmizi", 600],
    ["alt", "hawaii desenli şort", "cok", 500], ["ayak", "siyah klasik deri ayakkabı", "siyah", 1200], ["ayak", "plaj sandaleti", "mavi", 400]].map(([r, ad, rk, f]) => ({ r, ad, rk, f })) });
  const u = await kurSor(env, k, null, null, m); return !!u && [1, 2, 5].every(x => u.includes(x)) && ![3, 4, 6].some(x => u.includes(x));
}
