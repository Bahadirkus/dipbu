/* Plus ve jeton fiyatlarını mağazaya yazma ve mağazadan geri okuma. Tutarı mağaza belirler; bu dosya defterdeki kaydı (api/hak.js) onunla aynı tutar.
     gönder: yönetimde son onaydan sonra. Önce mağazanın şimdiki fiyatı okunur (ekranda onaylanan "eski" ile aynı olmalı), fiyat mağazanın kabul ettiği
             basamaklarda aranır, yazılır, geri okunur. Yalnızca geri okunan fiyat aynıysa "uygulandı" sayılır; değilse cron okumayı sürdürür.
     izle:   saatte bir ve Fiyatlar sekmesi açılınca okunur. Fiyat doğrudan mağazada değiştirildiyse defter ona uyar ve yönetim bunu gösterir.
   Cevabı belirsiz kalan gönderim (zaman aşımı) körlemesine yinelenmez: sonucu okuma belirler.
   Her mağaza aynı üç işi verir: oku() → { urun: { fiyat, sonraki, … } }, nokta(kayıt, fiyat) → yazılacak değer (kabul edilmeyen fiyatta hata), yaz(kayıt, nokta, koru).
   Tek onay iki mağazaya gider. Önce fiyatı ikisinin de kabul ettiğine bakılır, sonra yazılır; biri almazsa öteki yürür, kayıt açık kalır ve eksik mağaza ekranda yazar.

   Apple: App Store Connect API. Gizli değişkenler APPLE_FIYAT_KEY (Team Key'in .p8 içeriği; fiyat değiştirebilen en dar rol App Manager) ve APPLE_FIYAT_KEY_ID.
   Google Play: satın alma doğrulamasının servis hesabı (GOOGLE_PLAY_SA); Play Console'da bu uygulama için ayrıca "Manage store presence" izni ister. Yalnızca
   satıştaki ürüne ve yalnızca Türkiye satırına yazılır. Google'da şimdiki aboneler eski fiyatta kalır (başka fiyata geçirmek ayrı bir işlemdir, yapılmaz).
   Issuer ID ekibe aittir, satın alma anahtarındakiyle aynıdır (APPLE_IAP_ISSUER); farklıysa APPLE_FIYAT_ISSUER. Anahtar girilmeden fiyat eskisi gibi elle onaylanır. */
import { jwtImzala, googleErisim } from "./hak.js";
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
    async nokta(u, fiyat) {
      const h = await hepsi((u.abone ? "/v1/subscriptions/" : "/v2/inAppPurchases/") + u.id + "/pricePoints" + TR + "&include=territory&limit=200");
      const l = h.data.map(x => ({ id: x.id, fiyat: +(x.attributes || {}).customerPrice })).filter(x => x.fiyat > 0).sort((a, b) => a.fiyat - b.fiyat), n = l.find(x => Math.abs(x.fiyat - fiyat) < .001); if (n) return n.id;
      const yakin = [l.filter(x => x.fiyat < fiyat).pop(), l.find(x => x.fiyat > fiyat)].filter(Boolean).map(x => tl(x.fiyat)); throw hata("Apple " + tl(fiyat) + " kabul etmiyor." + (yakin.length ? " En yakını: " + yakin.join(" ya da ") + "." : ""));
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

const PLAY = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/", PLAY_EN_AZ = .59, PLAY_EN_COK = 11000;   // Google'ın TRY aralığı
export const googleHazir = env => !!env.GOOGLE_PLAY_SA;
async function google(env) {
  let bel; try { bel = await googleErisim(env); } catch (e) { throw hata("Google Play servis hesabıyla giriş yapılamadı."); }
  const iste = async (yol, yontem, govde) => {
    let r, j; try { r = await fetch(PLAY + encodeURIComponent(env.GOOGLE_PLAY_PAKET || "app.dipbu") + yol, { method: yontem || "GET", headers: Object.assign({ authorization: "Bearer " + bel }, govde ? { "content-type": "application/json" } : {}), body: govde ? JSON.stringify(govde) : undefined, signal: AbortSignal.timeout(15000) }); j = await r.json().catch(() => null); }
    catch (e) { throw hata("Google Play'e ulaşılamadı.", { belirsiz: true }); }
    if (r.ok && j) return j;
    if (r.status === 404 && !yontem) return null;
    if (r.status === 401 || r.status === 403) throw hata("Google Play servis hesabının fiyat izni yok (Manage store presence).");
    throw hata("Google Play " + r.status + (j && j.error && j.error.message ? ": " + String(j.error.message).slice(0, 160) : ""), { belirsiz: r.ok || r.status >= 500 });
  };
  const abone = p => p.startsWith("plus_"), yol = (p, yaz) => (abone(p) ? "/subscriptions/" : yaz ? "/onetimeproducts/" : "/oneTimeProducts/") + p;   // Google tek seferlik üründe okuma ve yazma adresini farklı harflerle ister
  // Satıştaki tek plan ya da satın alma seçeneğinin Türkiye satırı; satışta değilse null
  const satir = (p, x) => {
    const l = (abone(p) ? (x.basePlans || []).filter(b => b.autoRenewingBasePlanType) : (x.purchaseOptions || []).filter(o => o.buyOption)).filter(o => o.state === "ACTIVE"); if (!l.length) return null;
    if (l.length > 1) throw hata("Google Play'de " + p + " için birden çok satış seçeneği açık; hangisinin değişeceği belli değil.");
    return ((abone(p) ? l[0].regionalConfigs : l[0].regionalPricingAndAvailabilityConfigs) || []).find(c => c.regionCode === "TR" && (abone(p) ? c.newSubscriberAvailability : c.availability === "AVAILABLE")) || null;
  };
  const oku1 = async p => { const x = await iste(yol(p)), c = x && satir(p, x); if (!c) return null; const m = c.price || {}, n = Math.round((+(m.units || 0) + (m.nanos || 0) / 1e9) * 100) / 100; if (m.currencyCode !== PARA || !(n > 0)) throw hata("Google Play'in Türkiye fiyatı okunamadı."); return { x, c, fiyat: n }; };
  return {
    async oku(urunler) { const o = {}; await Promise.all(urunler.map(async p => { const k = await oku1(p); if (k) o[p] = { id: p, fiyat: k.fiyat, sonraki: null }; })); return o; },
    async nokta(u, fiyat) { if (fiyat < PLAY_EN_AZ || fiyat > PLAY_EN_COK) throw hata("Google Play en az " + tl(PLAY_EN_AZ) + ", en çok " + tl(PLAY_EN_COK) + " kabul ediyor."); return fiyat; },
    async yaz(u, fiyat) {
      const k = await oku1(u.id); if (!k) throw hata("Ürün Google Play'de satışta değil."); if (k.fiyat !== u.fiyat) throw hata("Google Play'deki fiyat bu arada değişti.");
      const kurus = Math.round(fiyat * 100); k.c.price = { currencyCode: PARA, units: String(Math.floor(kurus / 100)), nanos: kurus % 100 * 1e7 };   // ürün okunduğu gibi geri verilir, yalnızca bu satır değişir
      const s = (k.x.regionsVersion || {}).version || ((await iste("/pricing:convertRegionPrices", "POST", { price: { currencyCode: "USD", units: "1" } })).regionVersion || {}).version; if (!s) throw hata("Google Play bölge sürümü okunamadı.");
      return iste(yol(u.id, true) + "?updateMask=" + (abone(u.id) ? "basePlans" : "purchaseOptions") + "&regionsVersion.version=" + encodeURIComponent(s), "PATCH", k.x);
    }
  };
}
const MAGAZA = { apple: { hazir: fiyatHazir, kur: apple }, google: { hazir: googleHazir, kur: google } };

// Mağazayı okuyup deftere işler → { M, o }; okunamazsa nedenini yazar ve hatayı yukarı verir
async function esitle(env, D, ad, urunler) {
  const t = Date.now(); try { const M = await MAGAZA[ad].kur(env), o = await M.oku(urunler); await D.fiyatOkundu(ad, o, t); return { M, o }; } catch (e) { await D.fiyatOkunamadi(ad, e.message); throw e; }
}
export async function fiyatIstek(env, D, g) {
  const is = g && g.islem; if (!fiyatHazir(env)) return is === "gonder" || is === "yenile" ? { hata: "Apple fiyat anahtarı girilmemiş." } : D.fiyatYaz({ urun: g.urun, islem: is, normal: g.normal, fiyat: g.fiyat, bitis: g.bitis });
  if (is === "vazgec") return D.fiyatYaz({ urun: g.urun, islem: is });
  const urunler = await D.fiyatUrunleri(), urun = String(g.urun || ""); if (is !== "yenile" && !urunler.includes(urun)) return { hata: "Bilinmeyen ürün." };
  // Google okunamazsa App Store yine çalışır; nedeni ekranda yazar
  const [a, p] = await Promise.all([esitle(env, D, "apple", urunler).catch(e => ({ hata: e.message })), googleHazir(env) ? esitle(env, D, "google", urunler).catch(() => null) : null]);
  if (a.hata) return is === "uygula" || is === "basla" ? D.fiyatYaz({ urun, islem: is }) : { hata: a.hata };
  if (is === "yenile") return { ok: true };
  const u = a.o[urun]; if (!u) return { hata: "Bu ürün App Store Connect'te görünmüyor." };
  if (is === "uygula" || is === "basla") return is === "uygula" && !await D.fiyatBekliyor(urun) ? { ok: true } : D.fiyatYaz({ urun, islem: is, magaza: u.fiyat });
  const L = { apple: [a.M, u] }; if (p && p.o[urun]) L.google = [p.M, p.o[urun]];
  const noktalar = async (fiyat, l) => Object.fromEntries(await Promise.all(l.map(async ad => [ad, await L[ad][0].nokta(L[ad][1], fiyat)])));
  // Mağazaların satmadığı fiyat kaydedilmez
  if (is === "kaydet") { try { if (typeof g.fiyat === "number" && g.fiyat >= 1) await noktalar(g.fiyat, Object.keys(L)); } catch (e) { return { hata: e.message }; } return D.fiyatYaz({ urun, islem: is, normal: g.normal, fiyat: g.fiyat, bitis: g.bitis, magaza: u.fiyat }); }
  if (is !== "gonder") return { hata: "Bilinmeyen işlem." };
  if (g.esle) await D.fiyatEsle(urun);
  const eski = { apple: g.eski, google: g.eskiGoogle }, b = await D.fiyatGonderBasla({ urun, fiyat: g.fiyat, M: Object.fromEntries(Object.entries(L).map(([ad, [, k]]) => [ad, { eski: eski[ad], fiyat: k.fiyat, sonraki: !!k.sonraki }])) }); if (b.hata || b.uygulandi) return b;
  let N; try { N = await noktalar(g.fiyat, b.git); } catch (e) { for (const ad of b.git) await D.fiyatGonderHata(urun, ad, e.message); return { hata: e.message }; }
  const kotu = (await Promise.all(b.git.map(async ad => { const [M, k] = L[ad]; try { await M.yaz(k, N[ad], !!k.abone && k.fiyat !== null && g.fiyat > k.fiyat && g.koru !== false); } catch (e) { if (!e.belirsiz) { await D.fiyatGonderHata(urun, ad, e.message); return e.message; } } }))).filter(Boolean);
  if (b.git.length && kotu.length === b.git.length) return { hata: kotu.join(" ") };
  await Promise.all(Object.keys(L).map(ad => esitle(env, D, ad, urunler).catch(() => {})));   // okunamazsa cron okur
  return { ok: true, uygulandi: !(await D.fiyatBekliyor(urun)) };
}
// Cron: saatte bir; gönderilmiş fiyat doğrulanmadıysa ya da son okuma başarısızsa her uyanışta
export async function fiyatTik(env, D, saatlik) {
  if (fiyatHazir(env)) for (const ad of Object.keys(MAGAZA)) if (MAGAZA[ad].hazir(env) && (saatlik || await D.fiyatBakilsin(ad))) await esitle(env, D, ad, await D.fiyatUrunleri()).catch(() => {});
}
export async function fiyatAnahtar(env, D, ad = "apple") {
  const m = D && MAGAZA[ad].hazir(env) ? await D.fiyatMagazaDurum(ad) : {}, o = { gecerli: !!(m.t && !m.hata), t: m.t || 0, hata: m.hata || "", urun: Object.keys(m.urun || {}).length, farkli: m.t ? await D.fiyatFarkli(ad) : {} };
  return Object.assign(ad === "apple" ? { anahtar: !!env.APPLE_FIYAT_KEY, no: !!env.APPLE_FIYAT_KEY_ID } : { anahtar: googleHazir(env) }, o);
}
