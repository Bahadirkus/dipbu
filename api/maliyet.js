/* Yapay zekâ maliyeti: Cloudflare Workers AI liste fiyatları (21 Aralık 2026, developers.cloudflare.com/workers-ai/platform/pricing).
   Yönetimdeki genel özet (yonetim.html) için hesaplanır; hiçbir hakkı, sınırı ya da kullanıcıya görünen bir şeyi etkilemez.
   Tutarlar liste fiyatıdır: Cloudflare'in günlük 10.000 ücretsiz nöronu (≈ $0.11) ve aylık sabit Workers ücreti hesaba katılmaz.
   Fiyat değişirse yalnızca bu dosya güncellenir; eski günlerin yazılmış maliyeti değişmez. */
// FLUX.2 [klein] 4B: 512x512 kare başına
const KLEIN4 = { girdi: 0.000059, cikti: 0.000287 };
// Mankende / Kendinde gör: 768x1024 çıktı (4 kare) + her biri tek kare olan girdiler (manken ya da avatar + ürün panoları)
export const mankenUsd = girdi => 4 * KLEIN4.cikti + girdi * KLEIN4.girdi;
// FLUX.2 [klein] 9B: ilk çıktı MP 0,015 $, girdi MP 0,002 $ (yalnız kontrolden iki kez dönen görselin son denemesi)
export const manken9Usd = girdi => 0.015 + girdi * 504 * 504 / 1048576 * 0.002;
// Sayaç başlamadan önceki görseller için tahmin: en çok girdiyle (4) tek deneme
export const GECMIS_USD = mankenUsd(4);
// Yazı ve görme modelleri: milyon belirteç başına [girdi, çıktı]
const METIN = { "@cf/meta/llama-4-scout-17b-16e-instruct": [0.27, 0.85], "@cf/mistralai/mistral-small-3.1-24b-instruct": [0.351, 0.555],
  "@cf/google/gemma-4-26b-a4b-it": [0.10, 0.30], "@cf/openai/gpt-oss-120b": [0.35, 0.75], "@cf/deepseek-ai/deepseek-v4.1-flash-1214": [0.30, 1.20] };   // fotoğrafta asıl, yazıda yedek (api/yapay.js)
// Modelin bildirdiği kullanımdan tutar; model kullanım bildirmediyse ya da fiyatı bilinmiyorsa null (tahmin yazılmaz, "ölçülemedi" sayılır)
export function metinUsd(model, r) {
  const f = METIN[model], u = r && r.usage, g = u && +u.prompt_tokens, c = u && +u.completion_tokens;
  return f && g >= 0 && c >= 0 ? (g * f[0] + c * f[1]) / 1e6 : null;
}
