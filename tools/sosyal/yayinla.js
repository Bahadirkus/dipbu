/* Üretilen gönderiyi Buffer üzerinden Instagram ve TikTok'a zamanlar: node tools/sosyal/yayinla.js <klasör>
   Neden Buffer: TikTok, yalnızca kendi hesabına gönderi yükleyen uygulamaya herkese açık paylaşım izni vermiyor
   (developers.tiktok.com/docs/en/content-sharing-guidelines); Buffer iki ağı tek anahtarla, kendiliğinden yayınlar.
   BUFFER_KEY: Buffer kişisel anahtarı (posts, account ve assets izinleri). DURUM=<durum.json>: paylaşılanların kaydı, burada güncellenir.
   KONTROL=1: yalnızca anahtarı ve kanalları denetler, hiçbir şey göndermez. Aynı gün aynı kanala ikinci kez gönderilmez. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar");
const KLASOR = process.argv[2], KEY = process.env.BUFFER_KEY || "", API = process.env.BUFFER_API || "https://api.buffer.com", YUKLE = process.env.BUFFER_YUKLE || "https://uploads.buffer.com/uploads";
const bekle = ms => new Promise(r => setTimeout(r, ms)), HIZ = +(process.env.BEKLE_MS || 5000);

async function gql(query, variables) {
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + KEY }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(60e3) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("Buffer anahtarı geçersiz ya da süresi dolmuş (BUFFER_KEY yenilenmeli)");
  if (!r.ok || j.errors) throw new Error("Buffer " + r.status + ": " + JSON.stringify(j.errors || j).slice(0, 400));
  return j.data;
}
async function kanallar() {
  const org = (await gql("query { account { organizations { id name } } }")).account.organizations, l = [];
  for (const o of org) for (const c of (await gql("query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id service name type isDisconnected isLocked } }", { o: o.id })).channels) l.push({ ...c, org: o.id });
  return l.filter(c => AYAR.kanallar.includes(c.service));
}
async function yukle(dosya, org) {
  const veri = fs.readFileSync(dosya), b64 = s => Buffer.from(s).toString("base64");
  const r = await fetch(YUKLE, { method: "POST", headers: { authorization: "Bearer " + KEY, "tus-resumable": "1.0.0", "content-type": "application/offset+octet-stream", "upload-length": String(veri.length),
    "upload-metadata": `filename ${b64(path.basename(dosya))},organizationId ${b64(org)}` }, body: veri, signal: AbortSignal.timeout(180e3) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.id) throw new Error("yükleme " + r.status + ": " + JSON.stringify(j).slice(0, 300));
  for (let i = 0, d = j.status; d !== "ready"; i++) {
    if (d === "failed" || i > 6) throw new Error("Buffer dosyayı işleyemedi: " + path.basename(dosya));
    await bekle(HIZ * Math.min(12, 2 ** i));
    const e = (await gql("query($i: AssetsInput!) { assets(input: $i) { edges { node { id status } } } }", { i: { organizationId: org, ids: [j.id] } })).assets.edges.find(e => e.node.id === j.id);
    d = e ? e.node.status : d;
  }
  return j.id;
}
// İstanbul saati → UTC. Saat geçtiyse gönderilmez: eski fiyat paylaşmaktansa o gün boş geçer
function zaman(gun, saat, simdi) { const t = Date.parse(gun + "T" + saat + ":00+03:00"); return t - simdi >= 5 * 60e3 ? new Date(t).toISOString() : null; }

function girdi(G, kanal, assetler, dueAt) {
  const video = G.bicim === "video";
  return { channelId: kanal.id, text: G.yazi, schedulingType: "automatic", mode: "customScheduled", dueAt, needsApproval: false,
    assets: assetler.map(id => video ? { video: { id, metadata: { thumbnailOffset: (G.kapakSn || 0) * 1000 } } } : { image: { id } }),
    metadata: kanal.service === "instagram" ? { instagram: { type: video ? "reel" : "post", shouldShareToFeed: true, isAiGenerated: !!G.yapayZeka } }
      // isBrandOrganic: TikTok'un "tanıtım içeriği" etiketi (kendi markamız)
      : { tiktok: { isAiGenerated: !!G.yapayZeka, isBrandOrganic: true, ...(video ? {} : { title: G.baslik.slice(0, 90) }) } } };
}
async function calis(simdi = Date.now()) {
  if (!KEY) throw new Error("BUFFER_KEY yok");
  const K = await kanallar();
  for (const s of AYAR.kanallar) { const c = K.filter(k => k.service === s); console.log(s + ": " + (c.length ? c.map(k => k.name + (k.isDisconnected ? " (BAĞLANTISI KOPUK)" : "") + (k.service === "instagram" && k.type === "profile" ? " (kişisel hesap olabilir: otomatik yayın için profesyonel hesap gerekir)" : "")).join(", ") : "Buffer'a bağlı değil")); if (c.length > 1) throw new Error(s + " için birden çok kanal bağlı; hangisine gönderileceği belli değil"); }
  if (process.env.KONTROL) { if (!K.length) throw new Error("Bağlı kanal yok"); return; }
  const DF = process.env.DURUM, durum = DF && fs.existsSync(DF) ? JSON.parse(fs.readFileSync(DF, "utf8")) : {};
  for (const a of ["gonderi", "urun", "kombin"]) durum[a] = durum[a] || {};
  const yaz = () => { if (DF) fs.writeFileSync(DF, JSON.stringify(durum, null, 1)); };
  let hata = 0;
  // Önceki gönderilerin sonucu: Buffer yayınlayamadıysa iş kırmızı biter, sebep görünür (bir kez bildirilir)
  for (const g of Object.values(durum.gonderi)) for (const s of Object.keys(g)) { const p = g[s]; if (p.sonuc || Date.parse(p.dueAt) > simdi) continue;
    try { const d = (await gql("query($i: PostInput!) { post(input: $i) { status error { message } } }", { i: { id: p.id } })).post; if (d.status === "sent" || d.status === "error") p.sonuc = d.status; if (d.status === "error") { hata++; console.log("::error::" + s + " " + p.dueAt + " yayınlanamadı: " + ((d.error || {}).message || "")); } } catch (e) { console.log("durum okunamadı: " + e.message); } }
  yaz();
  for (const G of JSON.parse(fs.readFileSync(path.join(KLASOR, "gonderiler.json"), "utf8"))) {
    const dueAt = zaman(G.gun, G.saat, simdi), D = durum.gonderi[G.gun] = durum.gonderi[G.gun] || {};
    if (!dueAt) { console.log("::warning::" + G.gun + " " + G.saat + " geçti, paylaşılmadı"); continue; }
    const assets = {};
    for (const kanal of K) {
      if (D[kanal.service]) { console.log(kanal.service + ": bugün zaten zamanlandı"); continue; }
      if (kanal.isDisconnected || kanal.isLocked) { hata++; console.log("::error::" + kanal.service + " bağlantısı Buffer'da kopuk ya da kilitli"); continue; }
      try {
        if (!assets[kanal.org]) { const l = []; for (const d of G.dosyalar) l.push(await yukle(path.join(KLASOR, d), kanal.org)); assets[kanal.org] = l; }
        const r = (await gql("mutation($i: CreatePostInput!) { createPost(input: $i) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { i: girdi(G, kanal, assets[kanal.org], dueAt) })).createPost;
        if (!r.post) throw new Error(r.message || r.__typename);
        D[kanal.service] = { id: r.post.id, tur: G.tur, dueAt };
        (G.urunAdres || []).forEach(u => { durum.urun[u] = G.gun; }); if (G.taki) durum.taki = G.gun; if (G.kombin) durum.kombin[G.kombin] = G.gun;
        // Kalıcı sayfanın kaydı (dipbu.app/k/<no>): "sosyal" dalında durur, silinmez; site yayını sayfayı buradan yazar (sayfa.js)
        if (G.sayfa) { const no = G.sayfa.no; durum.sayfa = { [G.gun]: { no, a: G.sayfa.parcalar.map(p => p.u).join(" ") } }; durum.no = Math.max(durum.no || 0, no);
          if (DF) { const s = path.join(path.dirname(DF), "sayfa"); fs.mkdirSync(s, { recursive: true }); fs.writeFileSync(path.join(s, no + ".json"), JSON.stringify(G.sayfa)); } }
        yaz(); console.log(kanal.service + ": " + G.tur + " zamanlandı · " + dueAt);
      } catch (e) { hata++; console.log("::error::" + kanal.service + ": " + e.message); }
    }
    if (!Object.keys(D).length) delete durum.gonderi[G.gun];
  }
  // 60 günden eski kayıt tutulmaz
  const sinir = new Date(simdi - 60 * 864e5).toISOString().slice(0, 10);
  for (const g of Object.keys(durum.gonderi)) if (g < sinir) delete durum.gonderi[g];
  for (const a of ["urun", "kombin"]) for (const u of Object.keys(durum[a])) if (durum[a][u] < sinir) delete durum[a][u];
  yaz(); if (hata) throw new Error(hata + " hata");
}
module.exports = { calis, girdi, zaman };
if (require.main === module) calis().catch(e => { console.error("HATA: " + e.message); process.exit(1); });
