/* Üretilen videoları Buffer üzerinden Instagram ve TikTok'a zamanlar: DURUM=<durum.json> node tools/sosyal/yayinla.js <uret.js çıktısı>
   Neden Buffer: TikTok, yalnızca kendi hesabına gönderi yükleyen uygulamaya herkese açık paylaşım izni vermiyor
   (developers.tiktok.com/docs/en/content-sharing-guidelines); Buffer iki ağı tek anahtarla, kendiliğinden yayınlar.
   BUFFER_KEY: Buffer kişisel anahtarı (posts, account ve assets okuma/yazma). KONTROL=1: yalnızca anahtarı ve hesapları denetler, göndermez.
   DURUM: paylaşılanların kaydı ("sosyal" dalı): aynı gün, aynı kombin, aynı ağa ikinci kez gönderilmez. iptal.json (uret.js): kombini değişen, geri çekilecek yuvalar. Yanında sayfa/<no>.json (dipbu.app/k/<no>) durur. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar");
const ortam = () => ({ KEY: process.env.BUFFER_KEY || "", API: process.env.BUFFER_API || "https://api.buffer.com", YUKLE: process.env.BUFFER_YUKLE || "https://uploads.buffer.com/uploads", HIZ: +(process.env.BEKLE_MS || 5000) });
const bekle = ms => new Promise(r => setTimeout(r, ms)), hataYaz = m => console.log("::error::" + m);

async function gql(query, variables) {
  const { API, KEY } = ortam(), r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + KEY }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(60e3) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("Buffer anahtarı geçersiz ya da süresi dolmuş (BUFFER_KEY yenilenmeli)");
  if (!r.ok || j.errors) throw new Error("Buffer " + r.status + ": " + JSON.stringify(j.errors || j).slice(0, 400));
  return j.data;
}
// Ağ → hesap. Kullanılamayan hesap "sorun" ile döner
async function hesaplar() {
  const org = (await gql("query { account { organizations { id name } } }")).account.organizations, l = [], H = {};
  for (const o of org) for (const c of (await gql("query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id service name type isDisconnected isLocked isQueuePaused } }", { o: o.id })).channels) l.push({ ...c, org: o.id });
  for (const s of AYAR.kanallar) { const c = l.filter(k => k.service === s), k = c[0];
    H[s] = !k ? { sorun: "Buffer'a bağlı değil" } : c.length > 1 ? { sorun: "Buffer'da birden çok hesap bağlı, hangisine gönderileceği belli değil" } : { ...k, sorun: k.isDisconnected ? "bağlantısı kopmuş, Buffer'da yeniden bağlanmalı" : k.isLocked ? "Buffer'da kilitli" : k.isQueuePaused ? "Buffer'da sırası durdurulmuş" : s === "instagram" && k.type === "profile" ? "kişisel hesap: kendiliğinden paylaşım için profesyonel hesap gerekir" : "" };
    console.log(s + ": " + (k && k.name || "") + " " + (H[s].sorun || "hazır")); }
  return H;
}
async function yukle(dosya, org) {
  const { YUKLE, KEY, HIZ } = ortam(), veri = fs.readFileSync(dosya), b64 = s => Buffer.from(s).toString("base64");
  const r = await fetch(YUKLE, { method: "POST", headers: { authorization: "Bearer " + KEY, "tus-resumable": "1.0.0", "content-type": "application/offset+octet-stream", "upload-length": String(veri.length),
    "upload-metadata": `filename ${b64(path.basename(dosya))},organizationId ${b64(org)}` }, body: veri, signal: AbortSignal.timeout(180e3) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.id) throw new Error("yükleme " + r.status + ": " + JSON.stringify(j).slice(0, 300));
  for (let i = 0, d = j.status; d !== "ready"; i++) {
    if (d === "failed" || i > 6) throw new Error("Buffer videoyu işleyemedi: " + path.basename(dosya));
    await bekle(HIZ * Math.min(12, 2 ** i));
    const e = (await gql("query($i: AssetsInput!) { assets(input: $i) { edges { node { id status } } } }", { i: { organizationId: org, ids: [j.id] } })).assets.edges.find(e => e.node.id === j.id);
    d = e ? e.node.status : d;
  }
  return j.id;
}
/* Ağların kendi yapay zekâ etiketi (isAiGenerated) açılır: açılıştaki manken yapay zekâyla üretilir. isBrandOrganic: TikTok'un "tanıtım içeriği" etiketi (kendi markamız). */
function girdi(G, kanal, video, dueAt) {
  return { channelId: kanal.id, text: G.yazi, schedulingType: "automatic", mode: "customScheduled", dueAt, needsApproval: false,
    assets: [{ video: { id: video, metadata: { thumbnailOffset: Math.round(G.kapakSn * 1000) } } }],
    metadata: kanal.service === "instagram" ? { instagram: { type: "reel", shouldShareToFeed: true, isAiGenerated: !!G.yapayZeka } } : { tiktok: { isAiGenerated: !!G.yapayZeka, isBrandOrganic: true } } };
}
/* Buffer'ın kullandığımız alanları hâlâ var mı (şema okunur, bir şey göndermez) */
const SEMA = { CreatePostInput: ["channelId", "text", "schedulingType", "mode", "dueAt", "needsApproval", "assets", "metadata"], VideoAssetInput: ["id", "metadata"], VideoMetadataInput: ["thumbnailOffset"], InstagramPostMetadataInput: ["type", "shouldShareToFeed", "isAiGenerated"], TikTokPostMetadataInput: ["isAiGenerated", "isBrandOrganic"], DeletePostInput: ["id"], PostInput: ["id"] };
async function sema() {
  for (const [ad, l] of Object.entries(SEMA)) { const T = (await gql("query($n: String!) { __type(name: $n) { inputFields { name } } }", { n: ad })).__type, v = T ? T.inputFields.map(f => f.name) : [], yok = l.filter(f => !v.includes(f)); console.log("şema " + ad + ": " + (yok.length ? "EKSİK " + yok.join(", ") + " · var: " + v.join(", ") : "uygun")); }
}
// Zamanlanmış gönderiyi geri çeker; silindiğini Buffer'dan okuyarak doğrular
async function sil(id) {
  const r = (await gql("mutation($i: DeletePostInput!) { deletePost(input: $i) { __typename ... on MutationError { message } } }", { i: { id } })).deletePost; if (r.__typename === "DeletePostSuccess") return;
  throw new Error("zamanlanan gönderi geri çekilemedi, Buffer'dan elle silinmeli: " + (r.message || r.__typename));
}
async function calis(klasor, simdi = Date.now) {
  if (!ortam().KEY) throw new Error("BUFFER_KEY yok");
  const H = await hesaplar(); if (process.env.KONTROL) { if (AYAR.kanallar.some(s => H[s].sorun)) throw new Error("hesaplar hazır değil"); await sema().catch(e => console.log("şema okunamadı: " + e.message)); return; }
  const DF = process.env.DURUM, durum = fs.existsSync(DF) ? JSON.parse(fs.readFileSync(DF, "utf8")) : {}, P = durum.paket = durum.paket || {}, D = path.dirname(DF); let hata = 0;
  const yaz = () => { fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(DF, JSON.stringify(durum, null, 1)); };
  // Öncekilerin sonucu: Buffer yayınlayamadıysa iş kırmızı biter, sebebi görünür (bir kez)
  for (const [k, p] of Object.entries(P)) for (const [s, g] of Object.entries(p.ag || {})) { if (g.sonuc || Date.parse(g.dueAt) > simdi()) continue;
    try { const d = (await gql("query($i: PostInput!) { post(input: $i) { status error { message } } }", { i: { id: g.id } })).post; if (d.status === "sent" || d.status === "error") g.sonuc = d.status; if (d.status === "error") { hata++; hataYaz(`${k} ${s} yayınlanamadı: ` + ((d.error || {}).message || "")); } } catch (e) { console.log("sonuç okunamadı: " + e.message); } }
  const IP = path.join(klasor, "iptal.json");
  for (const k of fs.existsSync(IP) ? JSON.parse(fs.readFileSync(IP, "utf8")) : []) for (const [s, g] of Object.entries((P[k] || {}).ag || {})) {
    if (Date.parse(g.dueAt) <= simdi()) continue;
    try { await sil(g.id); delete P[k].ag[s]; yaz(); console.log(k + " " + s + ": kombin değişti, zamanlanan video geri çekildi"); } catch (e) { hata++; hataYaz(k + " " + s + ": " + e.message); } }
  for (const G of JSON.parse(fs.readFileSync(path.join(klasor, "gonderiler.json"), "utf8"))) {
    const k = G.gun + "|" + G.yuva, an = Date.parse(G.gun + "T" + G.saat + ":00+03:00"), E = P[k] && P[k].no === G.no ? P[k] : { no: G.no, tur: G.tur, u: G.u, ag: {} }, vardi = { ...((P[k] || {}).ag) }; E.ag = E.ag || {}; E.toplam = G.toplam; let video = "";
    for (const s of AYAR.kanallar) {
      if (vardi[s] || E.ag[s]) { console.log(k + " " + s + ": zaten zamanlandı"); continue; }
      try {
        if (H[s].sorun) throw new Error(H[s].sorun);
        if (!video) video = await yukle(path.join(klasor, G.dosya), H[s].org);
        if (an - simdi() < 3 * 60e3) throw new Error("paylaşım saati geçti, eski fiyat paylaşılmaz");
        const r = (await gql("mutation($i: CreatePostInput!) { createPost(input: $i) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { i: girdi(G, H[s], video, new Date(an).toISOString()) })).createPost;
        if (!r.post) throw new Error(r.message || r.__typename);
        E.ag[s] = { id: r.post.id, dueAt: new Date(an).toISOString() }; P[k] = { ...E, ag: { ...vardi, ...E.ag } }; durum.no = Math.max(durum.no || 0, G.no);
        fs.mkdirSync(path.join(D, "sayfa"), { recursive: true }); fs.writeFileSync(path.join(D, "sayfa", G.no + ".json"), JSON.stringify(G.sayfa)); yaz();
        console.log(k + " " + s + ": " + G.saat + " için zamanlandı");
      } catch (e) { hata++; hataYaz(k + " " + s + ": " + e.message); }
    }
  }
  // Kayıt 60 gün tutulur; sayfa kayıtları silinmez. Eski düzenin hazır dosyaları kalmaz
  const sinir = new Date(simdi() - 60 * 864e5).toISOString().slice(0, 10); for (const k of Object.keys(P)) if (k.slice(0, 10) < sinir) delete P[k];
  delete durum.urun; delete durum.kombin; delete durum.taki; fs.rmSync(path.join(D, "paket"), { recursive: true, force: true });
  yaz(); if (hata) throw new Error(hata + " hata");
}
module.exports = { calis, girdi, gql, hesaplar, yukle };
if (require.main === module) calis(process.argv[2]).catch(e => { console.error("HATA: " + e.message); process.exit(1); });
