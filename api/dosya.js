/* Bağlantıyı bilenin açabildiği tek video (mağaza incelemesi için): https://dipbu.app/api/dosya/<32 haneli rastgele adres>.mp4
     GET / HEAD → video; parça parça okunur (Range), Safari bunu ister. Girişsiz ve süresizdir, arama motorları dizine almaz.
     PUT + x-dipbu-dosya → videoyu yazar ya da değiştirir (en çok 30 MB); 0 baytlık PUT siler.
   Depo herkese açık: burada ve wrangler.toml'da yalnız adresin ve yazma anahtarının SHA-256 özeti durur (DOSYA_ADRES, DOSYA_YAZ), kendileri yazılmaz.
   Özetler boşsa uç kapalıdır. Video "dosya" adlı Manken nesnesinde 1 MB'lık parçalarla saklanır; o nesnede alarm kurulmaz, süresi dolmaz. */
export const PARCA = 1 << 20, EN_COK = 30 << 20;
const ozet = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const yok = (st = 404) => new Response(null, { status: st, headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
// "bytes=a-b", "bytes=a-", "bytes=-n" → [ilk, son]; başlık yok ya da anlaşılmıyorsa null (hepsi), boyu aşıyorsa false (416)
export function aralik(h, boy) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(h || "").trim()); if (!m || (!m[1] && !m[2])) return null;
  const a = m[1] ? +m[1] : Math.max(0, boy - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], boy - 1) : boy - 1;
  return a > b || a >= boy ? false : [a, b];
}
export async function dosyaUcu(req, env, url) {
  const m = /^\/dosya\/([0-9a-f]{32})\.mp4$/.exec(url.pathname); if (!m || !env.DOSYA_ADRES || !env.MANKEN || await ozet(m[1]) !== env.DOSYA_ADRES) return yok();
  const N = env.MANKEN.get(env.MANKEN.idFromName("dosya"));
  if (req.method === "PUT") {
    if (!env.DOSYA_YAZ || await ozet(req.headers.get("x-dipbu-dosya") || "") !== env.DOSYA_YAZ) return yok();
    const v = await req.arrayBuffer(); if (v.byteLength > EN_COK) return yok(413);
    // Önce yeni parçalar yazılır, sonra boy değişir: yarım kalan yükleme eskisini bozmaz
    const s = crypto.randomUUID(); for (let i = 0; i * PARCA < v.byteLength; i++) await N.dosyaYaz(s, i, v.slice(i * PARCA, (i + 1) * PARCA));
    await N.dosyaBitir(s, v.byteLength); return new Response(null, { status: 204 });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return yok(405);
  const b = await N.dosyaBilgi(); if (!b) return yok();
  const r = aralik(req.headers.get("range"), b.boy), h = { "content-type": "video/mp4", "accept-ranges": "bytes", "content-disposition": "inline; filename=\"dipbu.mp4\"", "cache-control": "private, max-age=3600", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer", etag: "\"" + b.s + "\"" };
  if (r === false) return new Response(null, { status: 416, headers: { ...h, "content-range": "bytes */" + b.boy } });
  const [ilk, son] = r || [0, b.boy - 1]; h["content-length"] = String(son - ilk + 1); if (r) h["content-range"] = "bytes " + ilk + "-" + son + "/" + b.boy;
  if (req.method === "HEAD") return new Response(null, { status: r ? 206 : 200, headers: h });
  let i = Math.floor(ilk / PARCA); const d = new FixedLengthStream(son - ilk + 1), w = d.writable.getWriter();
  (async () => { try {
    for (; i * PARCA <= son; i++) { const p = await N.dosyaOku(b.s, i); if (!p) throw new Error("parça yok"); await w.write(new Uint8Array(p).subarray(Math.max(0, ilk - i * PARCA), Math.min(PARCA, son - i * PARCA + 1))); }
    await w.close(); } catch (e) { await w.abort(e).catch(() => {}); } })();
  return new Response(d.readable, { status: r ? 206 : 200, headers: h });
}
