/* Dipbu AI sohbet eşitlemesinin sunucu testi (api/uye.js Uye.sohbet): gerçek Worker kodu, sahte Google girişi, ağa çıkmaz.
       npm i --no-save miniflare@4 && node tools/sohbet-testi.mjs      (miniflare yoksa atlanır) */
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), API = path.join(path.dirname(fileURLToPath(import.meta.url)), "../api");
let MF; try { MF = require("miniflare"); } catch (e) { console.log("ATLANDI: miniflare kurulu değil (" + e.code + ")"); process.exit(0); }
const sonuc = []; const bak = (ad, ok, ay) => { sonuc.push(!!ok); console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
// Gidilen yerin mevsimi (api/anla.js): modelin okuduğu sıcaklık mevsime çevrilir; kişinin yazdığı hava geçerlidir, mesajda yazmayan yer sayılmaz
{ const { anlaCevap, anlaYazi } = await import(path.join(API, "anla.js")), m = (q, ay, gidilen, derece, mevsim, is) => { const j = anlaCevap({ is: is || "yeni", kisi: "kadin", yer: "", gidilen, derece, mevsim: mevsim || "", parcalar: [] }, q, ay); return j.mevsim + "|" + j.yer; };
  const L = [["bali kombini yap", 11, "Bali", 30, "kis", "yaz|tatil"], ["kışın bali'ye gidiyorum", 11, "Bali", 30, "kis", "yaz|tatil"], ["Sidney kombini", 6, "Sidney", 16, "", "sonbahar|tatil"], ["Erzurum kombini", 11, "Erzurum", -4, "", "kis|tatil"], ["paris kombini", 3, "Paris", 16, "", "ilkbahar|tatil"],
    ["prag soğuk olur mu", 6, "Prag", 24, "kis", "kis|tatil"], ["günlük kombin", 11, "", 0, "", "|"], ["günlük kombin", 11, "Bali", 30, "", "|"], ["bali kombini", 11, "Bali", 900, "", "|"]].map(([q, ay, g, d, v, b]) => [q, m(q, ay, g, d, v), b]).filter(x => x[1] !== x[2]);
  const Y = [["erkek bali kombini yap", "tatil|0"], ["7 yaş erkek çocuk bali'ye ne giysem", "tatil|0"], ["erkek bali parti kombini", "parti|1"]].map(([q, b]) => { const j = anlaCevap({ is: "yeni", kisi: "erkek", yer: "parti", stil: ["şık"], gidilen: "Bali", derece: 30, parcalar: [] }, q, 11); return [q, j.yer + "|" + j.stil.length, b]; }).filter(x => x[1] !== x[2]);
  bak("yalnız yer yazılınca modelin uydurduğu parti ve şık alınmaz", !Y.length, Y); bak("gidilen yerin sıcaklığı mevsime çevrilir (9 örnek)", !L.length, L); bak("modele bugünün ayı gider", /Bugünün ayı: Aralık/.test(anlaYazi({ metin: "bali", ay: 11 })) && /Bugünün ayı: [A-ZŞ]/.test(anlaYazi({ metin: "bali" }))); }
// Hizmet soruları (api/hizmet.js): cevabı model yazmaz, etiketi doğrulanmış metne çevrilir; kargo tutarı günlük okunan kayıttan
{ const { HIZMET, HIZMET_ISTEM, hizmetCevap, konuBul, kargoYaz } = await import(path.join(API, "hizmet.js")), D = n => ({ hafta: async () => ({ simdi: n, sonra: n }) }), T0 = Date.parse("2026-12-29T12:00:00Z");
  const dosya = 'window.DEALS=[];\n' + "x".repeat(20000) + '\nwindow.KARGO_OKU = {"koton":{"fee":79.99,"free":3000,"at":"2026-12-29"},"puma":{"all":1,"at":"2026-12-29"},"ms":{"fee":99.99,"free":3500,"at":"2026-12-29"},"gap":{"yok":1,"at":"2026-12-29"},"dagi":{"fee":49.99,"free":1500,"at":"2026-12-01"}};\n';
  const sor = (q, c, o = {}) => hizmetCevap(D(o.n === undefined ? 3 : o.n), { cevap: c, magaza: o.m || "" }, q, T0, async () => o.ag ? new Response("", { status: 503 }) : new Response(dosya));
  const agsiz = await sor("koton kargo ücreti", "#kargo", { ag: 1 }), L = [["koton kargo ücreti ne kadar", "#kargo", /79,99 TL, 3\.000 TL ve üzeri/], ["peki kargosu", "#kargo", /3\.500 TL üzeri/, "marks spencer"], ["puma kargo", "#kargo", /her siparişte ücretsiz/], ["gap kargo", "#kargo", /kesin bilmiyorum/], ["dagi kargo kaç para", "#kargo", /kesin bilmiyorum/], ["kargo ne kadar", "#kargo", /mağaza belirler/],
    ["iade nasıl yapılır", "#iade", /iade talebi açılmaz/], ["iade nasıl yapılır", "Siparişlerim bölümünden iade talebi oluşturabilirsin.", /iade talebi açılmaz/], ["garanti var mı", "#garanti", /^Bunu bilmiyorum/], ["mağaza kaçta açılıyor", "Mağaza 10.00'da açılır.", /^Bunu bilmiyorum/], ["plus iadesi olur mu", "Olur.", /App Store ya da Google Play/], ["abonelik parası çekilmiş iade istiyorum", "#plusiptal", /App Store ya da Google Play alır/], ["avatarımı nasıl silerim", "#hesapsil", /^Bunu bilmiyorum/], ["merhaba", "Merhaba! Ne arıyorsun?", /^Merhaba/]];
  const K = []; for (const [q, c, r, m] of L) { const y = await sor(q, c, { m }); if (!r.test(y) || y.length > 200) K.push([q, y]); }
  bak("hizmet sorusu: uydurma cümle gösterilmez, bilinmeyen yönlendirilir (" + L.length + " örnek)", !K.length, K); bak("kargo: dosya okunamazsa, cümle değiştiyse ya da kayıt eskiyse tutar yazılmaz", /kesin bilmiyorum/.test(agsiz) && !/79/.test(agsiz), agsiz);
  bak("jeton: haftalık sayı yönetimdeki ayardan, 0 ise yazılmaz", /haftada 5 jeton/.test(await sor("jeton ne", "#jeton", { n: 5 })) && !/hafta/.test(await sor("jeton ne", "#jeton", { n: 0 })));
  const oku = f => fs.readFileSync(path.join(API, f), "utf8"), app = oku("../assets/app.js"), ham = oku("hizmet.js"), et = [...HIZMET_ISTEM.matchAll(/#([a-z]+)/g)].map(m => m[1]);
  bak("hizmet: istemdeki her etiketin metni var, metinler 200 harfi geçmez ve uygulamanın sakladığı sözleri taşımaz", et.sort().join() === Object.keys(HIZMET).sort().join() && Object.values(HIZMET).every(x => x.length <= 200 && !/asistan|kullanıcı/i.test(x)), et);
  bak("hizmet: yazılan ekran adları ve jeton sayısı uygulamadakiyle aynı", ["Satın alımları geri yükle", "Hesabımı sil", "Adreslerim"].every(x => app.includes(x) && ham.includes(x)) && ham.match(/KENDINDE_JETON = (\d+)/)[1] === oku("avatar.js").match(/KENDINDE_JETON = (\d+)/)[1]);
  bak("hizmet: kargosu okunan mağazalar tanınır", Object.keys(require("./feed/kargo.js").KURAL).every(s => { try { return /kesin/i.test(kargoYaz(s, null, T0)); } catch (e) { return false; } }) && konuBul("#Teslimat", "") === "teslimat"); }
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const mf = new MF.Miniflare({ modules: fs.readdirSync(API).filter(f => f.endsWith(".js")).sort(a => a === "worker.js" ? -1 : 1).map(f => ({ type: "ESModule", path: path.join(API, f), contents: fs.readFileSync(path.join(API, f), "utf8") })),
  modulesRoot: API, compatibilityDate: "2026-08-01", port: +(process.env.PORT || 0),
  outboundService: async req => /oauth2\/v3\/certs/.test(req.url) ? Response.json({ keys: [Object.assign(rsa.publicKey.export({ format: "jwk" }), { kid: "k1", alg: "RS256" })] }) : new Response("{}", { status: 599 }),
  durableObjects: Object.fromEntries([["UYE", "Uye"], ["MANKEN", "Manken"], ["DEFTER", "Defter"], ["AVATAR", "Avatar"], ["BILDIRIM", "Bildirim"]].map(([a, c]) => [a, { className: c, useSQLite: true }])),
  bindings: { GOOGLE_AUD: "gaud", APPLE_AUD: "", GIRISSIZ_HAFTA: "0", MANKEN_GUNLUK: "150" } });
const U = String(await mf.ready).replace(/\/$/, "");
const api = async (yol, g, o, y) => { const r = await fetch(U + yol, { method: y || "POST", headers: Object.assign({ origin: "https://dipbu.app", "content-type": "application/json" }, o ? { authorization: "Bearer " + o } : {}), body: g ? JSON.stringify(g) : undefined }); return { st: r.status, j: await r.json().catch(() => ({})) }; };
const giris = async ad => { const s = Date.now() / 1000 | 0, g = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ iss: "https://accounts.google.com", aud: "gaud", sub: ad, email: ad + "@ornek.com", email_verified: true, name: ad, iat: s, exp: s + 3000 });
  return (await api("/uye/giris", { saglayici: "google", token: g + "." + crypto.createSign("RSA-SHA256").update(g).sign(rsa.privateKey, "base64url") })).j.oturum; };
if (process.env.SUNUCU) { console.log(JSON.stringify({ url: U, a: await giris("ayse"), b: await giris("bora") })); await new Promise(() => {}); }
const S = (id, at, t, g) => ({ id: "sohbet-" + id, t: t || "Soru " + id, at, g: g || at, m: [{ r: "k", t: t || "Soru " + id }], bil: {}, kb: null, ist: "" });
const es = async (o, g) => (await api("/uye/sohbet", Object.assign({ surum: 0, yaz: [], sil: [], hepsi: 0 }, g), o)).j, no = l => (l || []).map(s => s.id.replace("sohbet-", "")).sort().join();
try {
  const A = await giris("ayse"), B = await giris("bora");
  bak("oturumsuz istek 401", (await api("/uye/sohbet", { surum: 0 })).st === 401);
  const r1 = await es(A, { yaz: [S("a", 100), S("b", 200)] });
  bak("yazılan sohbet geri gönderilmez, sürüm artar", r1.surum === 2 && !r1.yaz.length && !r1.sil.length, r1);
  const r2 = await es(A); bak("ikinci cihaz hepsini alır", no(r2.yaz) === "a,b" && r2.yaz[0].m[0].r === "k", r2);
  bak("değişiklik yoksa boş döner", !(await es(A, { surum: 2 })).yaz.length);
  bak("başka hesap görmez", !(await es(B)).yaz.length);
  const r3 = await es(A, { surum: 2, yaz: [S("a", 300, "Yeni hâl")] }); const r3b = await es(A, { surum: 2 });
  bak("değişen sohbet yalnız kendisi iner", r3.surum === 3 && no(r3b.yaz) === "a" && r3b.yaz[0].t === "Yeni hâl", r3b);
  await es(A, { surum: 3, yaz: [S("a", 150, "Eski hâl")] }); bak("eski değişiklik yenisini ezmez", (await es(A)).yaz.find(s => s.id === "sohbet-a").t === "Yeni hâl");
  const r4 = await es(A, { surum: 3, sil: ["sohbet-a"] }), r5 = await es(A, { surum: 3, yaz: [S("a", 999)] });
  bak("silinen öteki cihaza bildirilir ve geri yazılamaz", r4.surum === 4 && r5.sil.join() === "sohbet-a" && no((await es(A)).yaz) === "b", r5);
  await es(A, { yaz: Array.from({ length: 30 }, (_, i) => S("n" + String(i).padStart(2, "0"), 1000 + i)) }); const r6 = await es(A);
  bak("en çok 30 sohbet; en eskisi düşer", r6.yaz.length === 30 && !no(r6.yaz).split(",").includes("b"), r6.yaz.length);
  await es(A, { hepsi: 5000, yaz: [S("yeni", 6000)] }); const r7 = await es(A);
  bak("Tümünü temizle: bu cihazın görmediği eskiler de silinir, sonraki kalır", no(r7.yaz) === "yeni" && r7.sil.length === 31, [no(r7.yaz), r7.sil.length]);
  const r8 = await es(A, { surum: r7.surum, yaz: [{ id: "x" }, null, S("kötü id!", 1), Object.assign(S("buyuk", 1), { m: [{ r: "k", t: "x".repeat(70000) }] })], sil: [5, null, "'; DROP TABLE sohbet"] });
  bak("bozuk ve aşırı büyük kayıt alınmaz", r8.surum === r7.surum && no((await es(A)).yaz) === "yeni", r8);
  { const C = await giris("cem"), al = async () => (await api("/uye/veri", null, C, "GET")).j.veri.alarm, X = [{ id: "a_koton_g-M_k", s: "koton", b: "g:M", k: "kadin", t: 1 }];
    await api("/uye/veri", { veri: { like: [], alarm: X }, taban: 0 }, C, "PUT"); await api("/uye/veri", { veri: { like: ["u1"] }, taban: 1 }, C, "PUT"); bak("özel alarm hesapta durur; alanı bilmeyen eski sürüm yazınca silinmez", JSON.stringify(await al()) === JSON.stringify(X), await al());
    await api("/uye/veri", { veri: { like: ["u1"], alarm: [] }, taban: 2 }, C, "PUT"); bak("son özel alarm silinince hesaptan da silinir", JSON.stringify(await al()) === "[]", await al()); }
  { const C = await giris("deniz"), oku = async t => (await api("/uye/veri", null, t || C, "GET")).j.veri, X = [{ id: "u1|M", u: "u1", sz: "M" }, { id: "u1|S", u: "u1", sz: "S" }, { id: "u2|", u: "u2" }];
    const p = await api("/uye/veri", { veri: { like: [], sepet: X }, taban: 0 }, C, "PUT"); bak("sepetin yazıldığı uygulamaya bildirilir", p.j.sepet === 1, p.j); bak("sepet hesapta aynı sırayla durur", JSON.stringify((await oku()).sepet) === JSON.stringify(X), await oku());
    await api("/uye/veri", { veri: { like: ["u9"] }, taban: 1 }, C, "PUT"); bak("sepet: alanı bilmeyen eski sürüm yazınca silinmez", JSON.stringify((await oku()).sepet) === JSON.stringify(X), await oku());
    bak("sepet: başka hesap görmez", !(await oku(await giris("ece"))).sepet);
    await api("/uye/veri", { veri: { like: ["u9"], sepet: [] }, taban: 2 }, C, "PUT"); bak("sepet boşalınca hesapta da boşalır", JSON.stringify((await oku()).sepet) === "[]");
    await api("/uye/veri", { veri: { sepet: X }, taban: 3 }, C, "PUT"); await api("/uye/sil", {}, C); bak("hesap silinince sepet de silinir", !(await oku(await giris("deniz"))).sepet); }
  { const C = await giris("derya"), oku = async t => (await api("/uye/veri", null, t || C, "GET")).j.veri, X = [{ id: "s2", s: "gap", no: "", t: 2, l: [{ u: "u2", sz: "M" }] }, { id: "s1", s: "koton", no: "77", t: 1, l: [{ u: "u1" }] }];
    const p = await api("/uye/veri", { veri: { like: [], siparis: X }, taban: 0 }, C, "PUT"); bak("geçmiş siparişler hesapta durur, yazıldığı uygulamaya bildirilir", p.j.siparis === 1 && JSON.stringify((await oku()).siparis) === JSON.stringify(X), p.j);
    await api("/uye/veri", { veri: { like: ["u9"], sepet: [] }, taban: 1 }, C, "PUT"); bak("geçmiş siparişler: alanı bilmeyen eski sürüm yazınca silinmez", JSON.stringify((await oku()).siparis) === JSON.stringify(X), await oku());
    await api("/uye/veri", { veri: { siparis: Array.from({ length: 250 }, (_, i) => ({ id: "s" + i })) }, taban: 2 }, C, "PUT"); bak("geçmiş siparişler: en çok 200", (await oku()).siparis.length === 200);
    await api("/uye/sil", {}, C); bak("hesap silinince geçmiş siparişler de silinir", !(await oku(await giris("derya"))).siparis); }
  // Favoriye eklendiği andaki fiyat: eski sürüm yazınca durur, favoriden çıkanınki gider
  { const pidOf = new Function("return " + /function pidOf[\s\S]*?\n}/.exec(fs.readFileSync(path.join(API, "bildirim.js"), "utf8"))[0])(), C = await giris("fiyat"), oku = async t => (await api("/uye/veri", null, t || C, "GET")).j.veri, X = ["u1", "u2"].map(u => ({ id: pidOf(u), p: 100 })), yaz = (veri, taban) => api("/uye/veri", { veri, taban }, C, "PUT");
    await yaz({ like: ["u1", "u2"], likep: X }, 0); bak("favori fiyatı hesapta durur", JSON.stringify((await oku()).likep) === JSON.stringify(X)); await yaz({ like: ["u1", "u3"] }, 1); bak("favori fiyatı: bilmeyen sürüm yazınca kalan favorinin fiyatı durur, çıkanınki gider", JSON.stringify((await oku()).likep) === JSON.stringify([X[0]]), await oku());
    await yaz({ like: ["u1"], cins: [{ id: "k", k: "erkek", c: "" }], bil: [{ id: "b", f: 1, k: 0 }] }, 2); await yaz({ like: ["u1"] }, 3); { const v = await oku(); bak("bildirim tercihi ve Kadın/Erkek seçimi hesapta durur, bilmeyen sürüm ya da site yazınca silinmez", v.bil && v.bil[0].f === 1 && v.cins && v.cins[0].k === "erkek", v); }
    bak("favori fiyatı: başka hesap görmez", !(await oku(await giris("gamze"))).likep); }
  // Teslimat adresleri: şifreli, ayrı kayıtta; yalnızca isteyene (?adres=1) verilir; T.C. kimlik no gelse de yazılmaz
  { const C = await giris("aslan"), D = await giris("ceren"), oku = async (t, y) => (await api("/uye/veri" + (y === "" ? "" : "?adres=1"), null, t || C, "GET")).j, yaz = async (veri, taban, t) => api("/uye/veri", { veri, taban }, t || C, "PUT");
    const X = [{ id: "a1", ad: "Aslan", soyad: "Gizlisoy", eposta: "a@ornek.com", tel: "5551112233", il: "İzmir", ilce: "Konak", mahalle: "Alsancak", adres: "Gizli Sokak No 7", pk: "35000", izin: 1, ilk: "35", onay: 1 }, { id: "e:a@ornek.com" }, { id: "_", v: "a1", on: 1, os: "2026-12-29" }], J = JSON.stringify;
    const p = await yaz({ like: [], adres: [Object.assign({ tc: "10000000146", tckn: "10000000146", kart: "4111" }, X[0]), X[1], X[2]] }, 0); bak("adres hesaba yazılır, yazıldığı uygulamaya bildirilir", p.j.adres === 1, p.j);
    bak("adres aynen geri gelir; T.C. kimlik no ve bilinmeyen alan yazılmaz", J((await oku()).veri.adres) === J(X), (await oku()).veri.adres);
    const N = await mf.getDurableObjectNamespace("UYE"), ham = async ad => N.get(N.idFromName("google:" + ad)).oku(1), h = await ham("aslan"); bak("adres sunucuda şifreli durur: kayıtta okunur hiçbir parçası yok", /^1\.[\w-]+\.[\w-]{80,}$/.test(h.adres) && !/Gizli|İzmir|555111|ornek/.test(J(h.veri) + h.adres), h);
    const s = await oku(null, ""); bak("adres istemeyene (site, eski sürüm) verilmez", !s.veri.adres && !/Gizli/.test(J(s)) && !("adres" in s), s);
    await yaz({ like: ["u9"], sepet: [] }, 1); bak("adres: alanı bilmeyen sürüm yazınca silinmez", J((await oku()).veri.adres) === J(X));
    bak("adres: başka hesap görmez", !(await oku(D)).veri.adres && !/Gizli/.test(J(await oku(D))));
    const c1 = await yaz({ like: [], adres: [] }, 0), c2 = await yaz({ like: [] }, 0); bak("adres: iki telefon aynı anda yazınca güncel hâl döner, adres göndermeyene dönmez", c1.st === 409 && J(c1.j.veri.adres) === J(X) && c2.st === 409 && !/Gizli/.test(J(c2.j)) && !("adres" in c2.j), c2.j);
    const kop = await (async () => { const st = N.get(N.idFromName("google:ceren")); await st.yaz(1, { like: [] }, 0, h.adres); return (await oku(D)).veri.adres; })(); bak("adres: bir hesabın kaydı başka hesapta açılmaz", kop === undefined, kop);
    bak("adres: bildirim ve yönetim kayıtlarında yoktur", !/Gizli|1\./.test(J([await N.get(N.idFromName("google:aslan")).bildirimVeri(), await N.get(N.idFromName("google:aslan")).profilOku()]).replace(/@ornek\.com/g, "")));
    await yaz({ like: [], adres: [] }, 2); const bs = await oku(); bak("son adres silinince hesapta da kalmaz (hiç yok değil, boş)", J(bs.veri.adres) === "[]", bs.veri);
    await yaz({ like: [], adres: X }, 3); await api("/uye/sil", {}, C); const y = await giris("aslan"); bak("hesap silinince adres de silinir", !(await oku(y)).veri.adres && !(await ham("aslan")).adres); }
  await api("/uye/veri", { veri: { like: ["u1"] }, taban: 0 }, A, "PUT"); bak("favori eşitlemesi etkilenmez", (await api("/uye/veri", null, A, "GET")).j.veri.like.join() === "u1" && no((await es(A)).yaz) === "yeni");
  bak("hesap silinince sohbetler de silinir", (await api("/uye/sil", {}, A)).st === 200 && (await api("/uye/sohbet", { surum: 0 }, A)).st === 401);
  const A2 = await giris("ayse"), r9 = await es(A2, { surum: 99 }); bak("yeniden açılan hesap boş başlar", r9.surum === 0 && !r9.yaz.length && !r9.sil.length, r9);
} finally { await mf.dispose(); }
console.log(sonuc.filter(Boolean).length + "/" + sonuc.length + " geçti"); process.exit(sonuc.every(Boolean) ? 0 : 1);
