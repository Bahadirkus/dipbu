/* Mağaza fotoğrafı denemesi (yalnız "wrangler dev --remote" ile, yayınlanmaz): canlıdaki gorselCek Cloudflare'in kendi ağından çalışır ve fotoğraf
   canlıdaki küçültmeden (IMAGES) geçirilir. GitHub'dan ya da bilgisayardan istemek yetmez: bazı mağazalar yalnız Worker'ı reddeder. */
import { gorselCek, depodan } from "../../../api/manken.js";
export default { async fetch(req, env) {
  const { img, o } = await req.json(), y = {}; let g;
  // Canlıdaki sıra: önce fotoğraf deposu, yoksa mağaza
  try { g = await depodan(img); y.yer = g ? "depo" : "mağaza"; g = g || await gorselCek(img, o); Object.assign(y, { al: "ok", tip: g.tip, kb: Math.round(g.veri.length / 1024), durum: g.durum }); } catch (e) { return Response.json({ yer: y.yer, al: String((e && e.message) || e).slice(0, 160) }); }
  try { const r = (await env.IMAGES.input(new Response(g.veri).body).transform({ width: 504, height: 504, fit: "pad", background: "#ffffff" }).output({ format: "image/jpeg", quality: 88 })).response(); y.kucult = (await r.arrayBuffer()).byteLength > 1000 ? "ok" : "boş"; }
  catch (e) { y.kucult = String((e && e.message) || e).slice(0, 160); }
  try { const b = await env.IMAGES.info(new Response(g.veri).body); y.boyut = b.width + "x" + b.height; } catch (e) { y.boyut = String((e && e.message) || e).slice(0, 80); }
  return Response.json(y);
} };
export { Manken } from "../../../api/manken.js";
