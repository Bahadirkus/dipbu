/* Plus ve jeton fiyatlarını mağazaya yazma ve mağazadan geri okuma. Tutarı mağaza belirler; bu dosya defterdeki kaydı (api/hak.js) onunla aynı tutar.
     gönder: yönetimde son onaydan sonra. Önce mağazanın şimdiki fiyatı okunur (ekranda onaylanan "eski" ile aynı olmalı), fiyat mağazanın kabul ettiği
             basamaklarda aranır, yazılır, geri okunur. Yalnızca geri okunan fiyat aynıysa "uygulandı" sayılır; değilse cron okumayı sürdürür.
     izle:   saatte bir ve Fiyatlar sekmesi açılınca okunur. Fiyat doğrudan mağazada değiştirildiyse defter ona uyar ve yönetim bunu gösterir.
   Cevabı belirsiz kalan gönderim (zaman aşımı) körlemesine yinelenmez: sonucu okuma belirler.
   Her mağaza aynı üç işi verir: oku() → { urun: { fiyat, sonraki, … } }, basamaklar(kayıt), yaz(kayıt, basamak, koru). Google Play ürünleri açılınca buraya eklenir.

   Apple: App Store Connect API. Gizli değişkenler APPLE_FIYAT_KEY (Team Key'in .p8 içeriği; fiyat değiştirebilen en dar rol App Manager) ve APPLE_FIYAT_KEY_ID.
   Issuer ID ekibe aittir, satın alma anahtarındakiyle aynıdır (APPLE_IAP_ISSUER); farklıysa APPLE_FIYAT_ISSUER. Anahtar girilmeden fiyat eskisi gibi elle onaylanır. */
import { jwtImzala } from "./hak.js";
const KOK = "https://api.appstoreconnect.apple.com", ULKE = "TUR", PARA = "TRY", SAAT = 36e5;
const hata = (m, ek) => Object.assign(new Error(m), ek), gunTR = t => new Date(t + 3 * SAAT).toISOString().slice(0, 10), tl = n => n.toFixed(2).replace(/\.00$/, "").replace(".", ",") + " TL";
export const fiyatHazir = env => !!(env.APPLE_FIYAT_KEY && env.APPLE_FIYAT_KEY_ID && (env.APPLE_FIYAT_ISSUER || env.APPLE_IAP_ISSUER));

async function apple(env) {
  const t = Math.floor(Date.now() / 1000); let jwt;
  try { jwt = await jwtImzala("ES256", env.APPLE_FIYAT_KEY, { alg: "ES256", kid: String(env.APPLE_FIYAT_KEY_ID).trim(), typ: "JWT" }, { iss: String(env.APPLE_FIYAT_ISSUER || env.APPLE_IAP_ISSUER).trim(), iat: t, exp: t + 600, aud: "appstoreconnect-v1" }); }
  catch (e) { throw hata("Apple fiyat anahtarı okunamadı; .p8 dosyasının içeriği eksik yapıştırılmış olabilir."); }
  const iste = async (yol, govde) => {
    let r, j; try { r = await fetch(KOK + yol, { method: govde ? "POST" : "GET", headers: Object.assign({ authorization: "Bearer " + jwt }, govde ? { "content-type": "application/json" } : {}), body: govde ? JSON.stringify(govde) : undefined, signal: AbortSignal.timeout(15000) }); j = await r.json().catch(() => null); }
    catch (e) { throw hata("App Store Connect'e ulaşılamadı.", { belirsiz: true }); }
    if (r.ok && j) return j;
    const h = ((j && j.errors) || [])[0] || {};
    if (r.status === 401) throw hata("Apple fiyat anahtarını tanımadı.");
    if (r.status === 403) throw hata(/AGREEMENT/i.test(h.code || "") ? "App Store Connect'te onaylanması gereken bir sözleşme var." : "Apple fiyat anahtarının yetkisi yetmiyor (App Manager olmalı).");
    throw hata("Apple " + r.status + (h.detail || h.title ? ": " + String(h.detail || h.title).slice(0, 160) : ""), { belirsiz: r.ok || r.status >= 500 });
  };
  // Bütün sayfalar; data ve included birleşik
  const hepsi = async yol => {
    const o = { data: [], ek: {} };
    for (let i = 0; yol; i++) {
      if (i > 24) throw hata("Apple'ın fiyat listesi beklenenden uzun.");
      const j = await iste(yol), s = (j.links || {}).next || ""; if (!Array.isArray(j.data)) throw hata("Apple'ın cevabı okunamadı.");
      o.data.push(...j.data); for (const x of j.included || []) o.ek[x.type + "|" + x.id] = x;
      if (s && !s.startsWith(KOK + "/")) throw hata("Apple'ın cevabı okunamadı."); yol = s.slice(KOK.length);
    }
    return o;
  };
  const bag = (x, ad) => ((x.relationships || {})[ad] || {}).data || {};
  // Bir fiyat kaydı → { fiyat, ulke, bas, son, basamak }
  const kayit = (l, x, nokta) => {
    const u = bag(x, "territory").id, b = bag(x, nokta), n = +((l.ek[b.type + "|" + b.id] || {}).attributes || {}).customerPrice, p = ((l.ek["territories|" + u] || {}).attributes || {}).currency, a = x.attributes || {};
    if (!u || !b.id) throw hata("Apple'ın fiyat cevabı okunamadı.");
    if (u === ULKE && (!(n > 0) || p !== PARA)) throw hata("Apple'ın Türkiye fiyatı okunamadı.");
    return { fiyat: n, ulke: u, bas: a.startDate || "", son: a.endDate || "", basamak: b.id, korunan: !!a.preserved };
  };
  const simdiki = (l, bugun) => l.filter(x => x.bas <= bugun && (!x.son || x.son > bugun)).sort((a, b) => a.bas < b.bas ? 1 : -1)[0] || null;
  const ozet = (l, bugun) => { const s = simdiki(l, bugun), g = l.filter(x => x.bas > bugun).sort((a, b) => a.bas < b.bas ? -1 : 1)[0]; return { fiyat: s ? s.fiyat : null, sonraki: g ? { fiyat: g.fiyat, gun: g.bas } : null }; };
  const EK = "&include=inAppPurchasePricePoint,territory&limit=200", TR = "?filter[territory]=" + ULKE;

  async function abonelik(id, bugun) {
    // preserved: eski abonelere korunan fiyat; yeni alıcının ödediği değildir
    const l = await hepsi("/v1/subscriptions/" + id + "/prices" + TR + "&include=subscriptionPricePoint,territory&limit=200");
    return Object.assign({ id, abone: true }, ozet(l.data.map(x => kayit(l, x, "subscriptionPricePoint")).filter(x => !x.korunan), bugun));
  }
  async function jeton(id, bugun) {
    const s = await iste("/v2/inAppPurchases/" + id + "/iapPriceSchedule?include=baseTerritory").catch(e => { if (/^Apple 404/.test(e.message)) return null; throw e; });
    if (!s || !s.data) return { id, fiyat: null, sonraki: null };
    const y = "/v1/inAppPurchasePriceSchedules/" + s.data.id, oku = async ad => { const l = await hepsi(y + ad + TR + EK); return l.data.map(x => kayit(l, x, "inAppPurchasePricePoint")); };
    let l = await oku("/manualPrices"); const elle = l.length; if (!simdiki(l, bugun)) l = l.concat(await oku("/automaticPrices"));
    return Object.assign({ id, cizelge: s.data.id, temel: bag(s.data, "baseTerritory").id || "", elle: !!elle }, ozet(l, bugun));
  }
  return {
    async oku(urunler) {
      const bid = env.APPLE_BUNDLE || "app.dipbu", bugun = gunTR(Date.now()), app = (await iste("/v1/apps?filter[bundleId]=" + bid + "&limit=200")).data.find(x => (x.attributes || {}).bundleId === bid);
      if (!app) throw hata("App Store Connect'te " + bid + " uygulaması görünmüyor.");
      const [g, i] = await Promise.all([hepsi("/v1/apps/" + app.id + "/subscriptionGroups?include=subscriptions&limit=200"), hepsi("/v1/apps/" + app.id + "/inAppPurchasesV2?limit=200")]), o = {};
      const bul = [...Object.values(g.ek).filter(x => x.type === "subscriptions").map(x => [x, abonelik]), ...i.data.map(x => [x, jeton])].filter(([x]) => urunler.includes((x.attributes || {}).productId));
      await Promise.all(bul.map(async ([x, f]) => { o[x.attributes.productId] = await f(x.id, bugun); }));
      return o;
    },
    async basamaklar(u) {
      const l = await hepsi((u.abone ? "/v1/subscriptions/" : "/v2/inAppPurchases/") + u.id + "/pricePoints" + TR + "&include=territory&limit=200");
      return l.data.map(x => ({ id: x.id, fiyat: +(x.attributes || {}).customerPrice })).filter(x => x.fiyat > 0).sort((a, b) => a.fiyat - b.fiyat);
    },
    async yaz(u, basamak, koru) {
      const bugun = gunTR(Date.now());
      if (u.abone) return iste("/v1/subscriptionPrices", { data: { type: "subscriptionPrices", attributes: Object.assign({ startDate: null, planType: "UPFRONT" }, koru ? { preserveCurrentPrice: true } : {}),
        relationships: { subscription: { data: { type: "subscriptions", id: u.id } }, subscriptionPricePoint: { data: { type: "subscriptionPricePoints", id: basamak } } } } });
      // Çizelge bütün olarak yazılır: öteki ülkelerin elle girilmiş ve ileri tarihli fiyatları aynen geri verilir, yalnızca Türkiye değişir
      let l = []; if (u.cizelge) { const h = await hepsi("/v1/inAppPurchasePriceSchedules/" + u.cizelge + "/manualPrices?" + EK.slice(1)); l = h.data.map(x => kayit(h, x, "inAppPurchasePricePoint")).filter(x => x.ulke !== ULKE && (!x.son || x.son > bugun)); }
      if (u.cizelge && !u.temel) throw hata("Apple'daki temel ülke okunamadı.");
      const p = [{ basamak, bas: "", son: "" }, ...l.map(x => ({ basamak: x.basamak, bas: x.bas > bugun ? x.bas : "", son: x.son }))];
      return iste("/v1/inAppPurchasePriceSchedules", { data: { type: "inAppPurchasePriceSchedules", relationships: { inAppPurchase: { data: { type: "inAppPurchases", id: u.id } }, baseTerritory: { data: { type: "territories", id: u.temel || ULKE } }, manualPrices: { data: p.map((x, i) => ({ type: "inAppPurchasePrices", id: "${fiyat" + i + "}" })) } } },
        included: p.map((x, i) => ({ type: "inAppPurchasePrices", id: "${fiyat" + i + "}", attributes: { startDate: x.bas || null, endDate: x.son || null }, relationships: { inAppPurchaseV2: { data: { type: "inAppPurchases", id: u.id } }, inAppPurchasePricePoint: { data: { type: "inAppPurchasePricePoints", id: x.basamak } } } })) });
    }
  };
}

// Mağazayı okuyup deftere işler; okunamazsa nedenini yazar ve hatayı yukarı verir
async function esitle(D, M, urunler) {
  const t = Date.now(); let o; try { o = await M.oku(urunler); } catch (e) { await D.fiyatOkunamadi(e.message); throw e; }
  await D.fiyatOkundu(o, t); return o;
}
export async function fiyatIstek(env, D, g) {
  const is = g && g.islem; if (!fiyatHazir(env)) return is === "gonder" || is === "yenile" ? { hata: "Apple fiyat anahtarı girilmemiş." } : D.fiyatYaz(g);
  if (is === "vazgec") return D.fiyatYaz(g);
  const urunler = await D.fiyatUrunleri(), urun = String(g.urun || ""); if (is !== "yenile" && !urunler.includes(urun)) return { hata: "Bilinmeyen ürün." };
  let M, o; try { M = await apple(env); o = await esitle(D, M, urunler); } catch (e) { if (!M) await D.fiyatOkunamadi(e.message); return is === "kaydet" || is === "gonder" || is === "yenile" ? { hata: e.message } : D.fiyatYaz(g); }
  if (is === "yenile") return { ok: true };
  const u = o[urun]; if (!u) return { hata: "Bu ürün App Store Connect'te görünmüyor." };
  if (is === "uygula" || is === "basla") return D.fiyatYaz({ urun, islem: is, magaza: u.fiyat });
  // Mağazanın satmadığı fiyat kaydedilmez
  const nokta = async fiyat => { const l = await M.basamaklar(u), n = l.find(x => Math.abs(x.fiyat - fiyat) < .001); if (n) return n;
    const yakin = [l.filter(x => x.fiyat < fiyat).pop(), l.find(x => x.fiyat > fiyat)].filter(Boolean).map(x => tl(x.fiyat)); throw hata("Apple " + tl(fiyat) + " kabul etmiyor." + (yakin.length ? " En yakını: " + yakin.join(" ya da ") + "." : "")); };
  if (is === "kaydet") { try { if (typeof g.fiyat === "number" && g.fiyat >= 1) await nokta(g.fiyat); } catch (e) { return { hata: e.message }; } return D.fiyatYaz({ urun, islem: is, normal: g.normal, fiyat: g.fiyat, bitis: g.bitis, magaza: u.fiyat }); }
  if (is !== "gonder") return { hata: "Bilinmeyen işlem." };
  const b = await D.fiyatGonderBasla({ urun, fiyat: g.fiyat, eski: g.eski, magaza: u.fiyat, sonraki: !!u.sonraki }); if (b.hata || b.uygulandi) return b;
  let yazildi = false;
  try { const n = await nokta(g.fiyat); yazildi = true; await M.yaz(u, n.id, u.abone && u.fiyat !== null && g.fiyat > u.fiyat && g.koru !== false); }
  catch (e) { if (!yazildi || !e.belirsiz) { await D.fiyatGonderHata(urun, e.message); return { hata: e.message }; } }
  try { await esitle(D, M, urunler); } catch (e) {}   // okunamazsa cron okur
  return { ok: true, uygulandi: !(await D.fiyatBekliyor(urun)) };
}
// Cron: saatte bir; gönderilmiş fiyat doğrulanmadıysa ya da son okuma başarısızsa her uyanışta
export async function fiyatTik(env, D, saatlik) {
  if (!fiyatHazir(env) || !(saatlik || await D.fiyatBakilsin())) return;
  try { await esitle(D, await apple(env), await D.fiyatUrunleri()); } catch (e) { await D.fiyatOkunamadi(e.message); }
}
export async function fiyatAnahtar(env, D) { const m = D && fiyatHazir(env) ? await D.fiyatMagazaDurum() : {}; return { anahtar: !!env.APPLE_FIYAT_KEY, no: !!env.APPLE_FIYAT_KEY_ID, gecerli: !!(m.t && !m.hata), t: m.t || 0, hata: m.hata || "" }; }
