/* Kaydırmalı fotoğraf gönderisini Buffer üzerinden paylaşır: node tools/sosyal/gonderi.js <klasör>
   Klasörde 1.jpg, 2.jpg … (sırayla kareler) ve yazi.txt (açıklama) durur. AGLAR: virgülle ağlar (boşsa ayar.js kanallar). SAAT: ISO zaman; boşsa 5 dakika sonrası.
   Klasör verilmezse hiçbir şey göndermez: hesapları denetler ve Buffer'ın fotoğraf alanlarını yazar. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar"), { gql, hesaplar, yukle } = require("./yayinla");
function girdi(kanal, yazi, kareler, dueAt) {
  return { channelId: kanal.id, text: yazi, schedulingType: "automatic", mode: "customScheduled", dueAt, needsApproval: false, assets: kareler.map(id => ({ image: { id } })),
    metadata: kanal.service === "instagram" ? { instagram: { type: "post", shouldShareToFeed: true, isAiGenerated: true } } : { tiktok: { isAiGenerated: true, isBrandOrganic: true } } };
}
async function denetle() {
  await hesaplar();
  for (const ad of ["AssetInput", "ImageAssetInput", "ImageMetadataInput", "InstagramPostMetadataInput", "TikTokPostMetadataInput"]) {
    const T = (await gql("query($n: String!) { __type(name: $n) { inputFields { name type { name kind ofType { name kind } } } } }", { n: ad })).__type;
    console.log(ad + ": " + (T ? T.inputFields.map(f => f.name + ":" + (f.type.name || f.type.ofType.name)).join(", ") : "yok"));
  }
  const T = (await gql("query { __type(name: \"PostType\") { enumValues { name } } }")).__type; console.log("PostType: " + (T && T.enumValues ? T.enumValues.map(e => e.name).join(", ") : "yok"));
}
async function paylas(klasor) {
  const kareler = fs.readdirSync(klasor).filter(d => /^\d+\.jpg$/.test(d)).sort((a, b) => parseInt(a) - parseInt(b)), yazi = fs.readFileSync(path.join(klasor, "yazi.txt"), "utf8").trim();
  const aglar = (process.env.AGLAR || AYAR.kanallar.join()).split(",").map(s => s.trim()), H = await hesaplar(), dueAt = new Date(process.env.SAAT || Date.now() + 5 * 60e3).toISOString();
  if (kareler.length < 2 || kareler.length > 10 || !yazi) throw new Error("2-10 kare ve yazi.txt gerekir");
  for (const s of aglar) if (!H[s] || H[s].sorun) throw new Error(s + ": " + (H[s] ? H[s].sorun : "hesap yok"));   // biri hazır değilse hiçbirine gönderilmez
  const id = []; for (const k of kareler) id.push(await yukle(path.join(klasor, k), H[aglar[0]].org));
  let hata = 0;
  for (const s of aglar) {
    const r = (await gql("mutation($i: CreatePostInput!) { createPost(input: $i) { __typename ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { i: girdi(H[s], yazi, id, dueAt) })).createPost;
    if (r.post) console.log(s + ": " + dueAt + " için zamanlandı, " + r.post.id); else { hata++; console.log("::error::" + s + ": " + (r.message || r.__typename)); }
  }
  if (hata) throw new Error(hata + " ağ gönderilemedi");
}
module.exports = { girdi };
// Zamanlanan gönderilerin sonucu (yalnız okur): SONUC=id,id
async function sonuc(l) { for (const id of l.split(",")) console.log("sonuç " + id + ": " + JSON.stringify((await gql("query($i: PostInput!) { post(input: $i) { status dueAt error { message } } }", { i: { id } })).post)); }
// Zamanlanan gönderiyi Buffer'da taslağa çevirir, silmez (taslak kendiliğinden yayınlanmaz): SAAT=id,id
async function durdur(l) {
  let hata = 0; const M = "mutation($i: EditPostInput!) { editPost(input: $i) { __typename ... on MutationError { message } } }";
  for (const id of l.split(",").filter(Boolean)) {
    let r; try { r = (await gql(M, { i: { id, saveToDraft: true } })).editPost; } catch (e) { r = { message: e.message }; }
    const p = (await gql("query($i: PostInput!) { post(input: $i) { status text dueAt assets { __typename } } }", { i: { id } })).post;
    console.log("durdu mu " + id + ": " + p.status + ", metin " + (p.text || "").length + ", kare " + (p.assets || []).length + ", " + p.dueAt + " " + JSON.stringify(r)); if (p.status !== "draft") hata++;
  }
  if (hata) throw new Error(hata + " gönderi durdurulamadı");
}
// Planda bekleyen bütün gönderiler (yalnız okur)
async function plan() {
  const H = await hesaplar(), org = Object.values(H).find(h => h.org).org;
  const r = (await gql("query($i: PostsInput!) { posts(input: $i, first: 50) { edges { node { id status dueAt text } } } }", { i: { organizationId: org, filter: { status: ["scheduled", "sending", "needs_approval"] } } })).posts.edges;
  console.log("sonuç plan: bekleyen " + r.length + " gönderi"); for (const { node: n } of r) console.log("sonuç plan " + n.id + " " + n.status + " " + n.dueAt + " " + n.text.slice(0, 40).replace(/\n/g, " "));
}
const IS = { sonuc, durdur, plan };
if (require.main === module) { const k = (process.argv[2] || "").replace("tools/sosyal/gonderi/", ""); (IS[k] ? IS[k](process.env.SAAT || "") : process.argv[2] ? paylas(process.argv[2]) : denetle()).catch(e => { console.error("HATA: " + e.message); process.exit(1); }); }
