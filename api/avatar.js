/* Dipbu "Kendinde gör" (20 Aralık 2026): kullanıcının kendi yüzünden avatar ve kombinin o avatarda gösterilmesi.

   Kurallar:
   - Yalnızca giriş yapmış Dipbu Plus üyesi (ya da ekibin deneme hesabı). Avatar yalnızca uygulamadan oluşturulur (yüz tarama
     uygulamada; istemci web'de bu bölümü göstermez). Oluşmuş avatar web'de de kullanılır.
   - Yüz fotoğrafları (önden, sağa, sola dönük üç kare) yalnızca avatar üretilirken bellekte kullanılır; hiçbir yere yazılmaz.
     Saklanan tek şey üretilen avatar görselidir. Kişi istediği zaman siler; hesap silinince hepsi silinir (worker.js UYE_KANCA).
   - Avatar kişi profiline bağlıdır (Kişilerim: "Ben", "Eşim" …), çocuk profilinde yoktur, kadın/erkek dışı cins kabul edilmez.
   - Kendinde gör: 2 jeton (hak.js al(..., { adet: 2, plus: true })). Aynı avatar + aynı ürünler ikinci kez istenirse
     önbellekten ücretsiz gelir (yalnızca o kişinin anahtarıyla; başkasıyla paylaşılmaz).

   Model ve maliyet: Mankende gör'le aynı (Workers AI FLUX.2 [klein] 4B, 768x1024). Avatar: 3 yüz karesi girdi, 2 aday
   → ≈ $0.003. Kendinde gör: avatar sabit mankenin yerine geçer, girdi sayısı ve boyutu aynı → görsel başına ≈ $0.0014.

   Uç noktalar (JSON; kimlik Authorization: Bearer <oturum>):
     POST /avatar      { kisi, cins, boy, kilo, kareler: [önden, sağa, sola, (baş+omuz)] (data:image/jpeg;base64) } → { adaylar, (deneme: etiketler) }
     POST /avatar/sec  { kisi, aday: 0|1|2 }                     → { av: { t, at, cins }, resim }
     POST /avatar/sil  { kisi }                                → { ok: true }
     GET  /avatar/<t>.jpg                                      → görsel (adres tahmin edilemez: 32 haneli rastgele)
   Kendinde gör isteği /manken'e gider ({ ..., avatar: kisi }); manken.js bu dosyadaki kendindeUcu'ya devreder. */
import { DurableObject } from "cloudflare:workers";
import { kimlikBul, defter, hakAl, hakTamam, hakGeri, hakTuket, incelemeHesabi } from "./hak.js";
import { mankenIstek, panolar, aksIzin } from "./manken.js";

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";      // A adayı (eski tarif, karşılaştırma)
const MODEL_AVATAR = "@cf/black-forest-labs/flux-2-klein-9b"; // avatar oluşturma (21 Aralık 2026 kararı); Mankende/Kendinde gör 4B'de kalır
/* Cloudflare belgesi (FLUX.2 klein 4B ve 9B): en çok 4 girdi (input_image_0..3), her girdi 512x512'den KÜÇÜK, adım sayısı 4'e
   sabit, çıktı 256–1920. Girdiler bu yüzden yüz kareleri 504x504, geniş kare 378x504. Fiyat (Aralık 2026):
   9B: ilk çıktı MP $0.015, sonraki MP başına $0.002, girdi MP başına $0.002. 4B: girdi 512 karesi $0.000059, çıktı 512 karesi $0.000287. */
const MALIYET = {
  [MODEL_AVATAR]: (cikMP, girMP) => 0.015 + Math.max(0, Math.ceil(cikMP) - 1) * 0.002 + girMP * 0.002,
  [MODEL]: (cikMP, girMP, cikKare, girKare) => cikKare * 0.000287 + girKare * 0.000059
};
const kare512 = (w, h) => Math.ceil(w / 512) * Math.ceil(h / 512);
export const AVATAR_AY = 10;           // hesap başına ayda en çok avatar oluşturma (her biri 2 aday ≈ $0.003); deneme hesabında sınır yok
export const KENDINDE_JETON = 2;
// Kendinde gör'de mankenin istemine eklenir: image 0 gerçek bir kişi (21 Aralık 2026: yüz kayması, yaşlı/kilolu gösterme)
const KENDINDE_EK = "Image 0 is a photo of a real person, not a generic model: the face in the result must be identical to image 0 — same facial features, same apparent age, same skin tone, same body shape and weight. Do not make the person older, heavier or slimmer, and do not beautify the face.";
const ADAY_SAKLA = 2 * 3600e3;         // seçilmeyen aday 2 saat sonra silinir
const KARE_EN_BUYUK = 600e3;           // istemciden gelen tek yüz karesi (bayt)
const KISI_RE = /^[A-Za-z0-9_-]{2,40}$/;

const b64 = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
const bayt = async r => new Uint8Array(await r.arrayBuffer());
const akis = u => new Response(u).body;
const tampon = u => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
const rastgele = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("");
const ozet = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, "0")).join("");
const ayAnahtari = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 7);
const kayit = o => { try { console.log(JSON.stringify(Object.assign({ olay: "avatar" }, o))); } catch (e) {} };

/* A adayı için eski (v171) tarif ve vücut tarifi — yalnızca deneme ekranında karşılaştırma için */
function yapiTarifiEski(cins, boy, kilo) {
  const bmi = kilo / Math.pow(boy / 100, 2);
  const yapi = bmi < 20 ? "a slim build" : bmi < 24.5 ? "a fit, average build" : bmi < 28 ? "a normal build with only a slight softness at the waist" : bmi < 32 ? "a somewhat heavier build" : "a plus-size build";
  const uzun = cins === "kadin" ? [158, 174] : [168, 186];
  return { yapi, boyT: boy < uzun[0] ? "rather short" : boy > uzun[1] ? "tall" : "of average height" };
}
export function avatarIstemEski(cins, boy, kilo) {
  const kim = cins === "kadin" ? "woman" : "man", o = cins === "kadin" ? "She" : "He", ust = cins === "kadin" ? "long-sleeve top" : "t-shirt", Y = yapiTarifiEski(cins, boy, kilo);
  return "Full-body studio photograph of the same real person whose head is shown close up in images 0, 1 and 2 (image 0 faces the camera and is the main reference for the face; images 1 and 2 show the head turned to each side). " +
    "Keep this person's identity exactly: the same face, face shape, jawline, eyes, eyebrows, nose, lips, ears, skin tone, hair colour, hairstyle and hair length, and the same beard or moustache if any. " +
    "Keep the person's apparent age exactly as in the photos: do not make the person look older, do not add wrinkles, sagging skin, eye bags, grey or thinning hair that are not in the photos. " +
    "If the person wears glasses or a headscarf in the photos, keep the same glasses or headscarf. Do not beautify, slim, widen or otherwise change the face; the face is not puffy. " +
    "The " + kim + " is " + Y.boyT + " with " + Y.yapi + ". Do not make the body heavier, wider or rounder than described; realistic, natural body proportions with a natural neck and shoulders. " +
    o + " stands straight and relaxed facing the camera, arms hanging naturally slightly away from the body, feet slightly apart. The whole body is visible from the top of the head to the shoes with a little space above and below. " +
    o + " wears a plain fitted heather grey crew-neck " + ust + ", plain grey straight trousers and plain white low sneakers; no logos, no jewellery, no accessories. " +
    "Plain light grey seamless studio background, soft even daylight. A real photograph taken with a full-frame camera and an 85mm lens at eye level: natural colours, natural skin with visible pores, no smoothing or airbrushing, no CGI, 3D render or illustration look.";
}

/* Yeni varsayılan (21 Aralık 2026, 9B): yalnızca olumlu tarif. Olumsuz kalıplar ("daha kilolu yapma", "yaşlı gösterme",
   "puffy değil") modelde tam tersi kavramı çağırıyordu; hepsi çıktı. Eşikler bir kademe ince; baş-vücut oranı açıkça yazılı.
   Boy ve kilo sayı olarak yazılmaz (model "kg" görünce gövdeyi büyütüyordu). */
export function yapiTarifi(cins, boy, kilo) {
  const bmi = kilo / Math.pow(boy / 100, 2);
  const yapi = bmi < 21 ? "a slim build" : bmi < 26 ? "a lean, average build" : bmi < 30 ? "an average build with a slightly fuller midsection" : "a heavier, solid build";
  const uzun = cins === "kadin" ? [158, 174] : [168, 186];
  const boyT = boy < uzun[0] ? "rather short" : boy > uzun[1] ? "tall" : "of average height";
  return { yapi, boyT, bmi: Math.round(bmi * 10) / 10 };
}
// genis: dördüncü girdi (image 3) baş ve omuzları önden gösteren geniş kare — C adayı
export function avatarIstem(cins, boy, kilo, genis) {
  const kim = cins === "kadin" ? "woman" : "man", o = cins === "kadin" ? "She" : "He", onun = cins === "kadin" ? "her" : "his", ust = cins === "kadin" ? "long-sleeve top" : "t-shirt", Y = yapiTarifi(cins, boy, kilo);
  return "Full-body studio photograph of the same real person whose head is shown close up in images 0, 1 and 2. Image 0 faces the camera and is the main reference for the face; images 1 and 2 show the head turned to each side. " +
    (genis ? "Image 3 shows the same person from the front with head, neck and shoulders: take the width of the shoulders, the neck and the upper body directly from image 3. " : "") +
    "The face is exactly the face in image 0: the same face shape, jawline, eyes, eyebrows, nose, lips, ears, skin tone and skin texture, hair colour, hairstyle and hair length, and the same beard or moustache if any. " +
    "The person looks exactly the same age as in the photos, with the same skin and the same hair as in the photos. If the person wears glasses or a headscarf in the photos, the same glasses or headscarf are worn. " +
    "The " + kim + " is " + Y.boyT + " with " + Y.yapi + ". Natural adult proportions: the head is about one eighth of the total body height, long legs, a natural neck and natural shoulder width" + (genis ? " matching image 3" : "") + ". " +
    o + " stands straight and relaxed facing the camera, arms hanging naturally slightly away from the body, feet slightly apart. The whole body is visible from the top of " + onun + " head to the shoes with a little space above and below. " +
    o + " wears a plain fitted heather grey crew-neck " + ust + ", plain grey straight trousers and plain white low sneakers. " +
    "Plain light grey seamless studio background, soft even daylight. A real photograph taken with a full-frame camera and an 85mm lens at eye level, with natural colours and natural skin with visible pores.";
}

// say (isteğe bağlı): { n } üretilen çıktı sayısı, işaretlenip atılanlar dahil (maliyet sayacı için)
async function flux(env, prompt, girdiler, tohum, model, say) {
  let son;
  for (let d = 0; d < 3; d++) {
    const form = new FormData();
    form.append("prompt", prompt);
    girdiler.forEach((b, i) => form.append("input_image_" + i, new Blob([b], { type: "image/jpeg" }), "g" + i + ".jpg"));
    form.append("width", "768"); form.append("height", "1024");
    form.append("seed", String(d === 0 && tohum !== undefined ? tohum : Math.floor(Math.random() * 2147483647)));
    const fr = new Response(form);
    try {
      const cik = await env.AI.run(model || env.MODEL_MANKEN || MODEL, { multipart: { body: fr.body, contentType: fr.headers.get("content-type") } });
      const s = cik && (cik.image || (cik.result && cik.result.image));
      if (!s) throw new Error("bos cikti");
      if (say) say.n++;
      return b64(String(s).replace(/^data:[^,]+,/, ""));
    } catch (e) { son = e; if (!/3030|flagged/i.test(String((e && e.message) || e))) throw e; if (say) say.n++; }
  }
  throw son;
}
const jpeg = async (env, veri, kutu, q) => bayt((await env.IMAGES.input(akis(veri)).transform(kutu || {}).output({ format: "image/jpeg", quality: q || 86 })).response());

/* Durable Object (AVATAR):
   "h|<kim>": hesabın avatar dizini → "k:<kisi>" { t, at, cins }, "a:<kisi>" adaylar { l: [t, t], cins, at }, "ay:<YYYY-MM>" sayı
   "t|<t>"  : tek görsel (avatar ya da aday); adayda alarm silme zamanı */
export class Avatar extends DurableObject {
  // --- görsel ---
  async gorselYaz(veri, gecici) { await this.ctx.storage.put("img", tampon(veri)); if (gecici) await this.ctx.storage.setAlarm(Date.now() + ADAY_SAKLA); else await this.ctx.storage.deleteAlarm(); return true; }
  async kalici() { await this.ctx.storage.deleteAlarm(); return !!(await this.ctx.storage.get("img")); }
  async gorsel() { const v = await this.ctx.storage.get("img"); return v ? new Uint8Array(v) : null; }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async sil() { await this.ctx.storage.deleteAll(); return true; }
  // --- dizin ---
  // Sayaç anahtarı "ay2:" (21 Aralık 2026: sınır 5 → 10; deneme sırasında dolan eski "ay:" sayaçları sayılmaz)
  async ayBak(ay, sinir) { return ((await this.ctx.storage.get("ay2:" + ay)) || 0) < sinir; }
  async aySay(ay) { const n = (await this.ctx.storage.get("ay2:" + ay)) || 0; await this.ctx.storage.put("ay2:" + ay, n + 1); return n + 1; }
  async oku(kisi) { return (await this.ctx.storage.get("k:" + kisi)) || null; }
  async adayYaz(kisi, l, cins) { const eski = await this.ctx.storage.get("a:" + kisi); await this.ctx.storage.put("a:" + kisi, { l, cins, at: Date.now() }); return eski ? eski.l : []; }
  async sec(kisi, i) {
    const a = await this.ctx.storage.get("a:" + kisi); if (!a || !a.l[i] || Date.now() - a.at > ADAY_SAKLA) return null;
    const eski = await this.ctx.storage.get("k:" + kisi), av = { t: a.l[i], at: Date.now(), cins: a.cins };
    await this.ctx.storage.put("k:" + kisi, av); await this.ctx.storage.delete("a:" + kisi);
    return { av, sil: a.l.filter((t, j) => j !== i).concat(eski ? [eski.t] : []) };
  }
  async kaldir(kisi) {
    const l = [], av = await this.ctx.storage.get("k:" + kisi), a = await this.ctx.storage.get("a:" + kisi);
    if (av) l.push(av.t); if (a) l.push(...a.l);
    await this.ctx.storage.delete(["k:" + kisi, "a:" + kisi]); return l;
  }
  async hepsi() { const l = []; for (const [k, v] of await this.ctx.storage.list()) { if (k.startsWith("k:")) l.push(v.t); else if (k.startsWith("a:")) l.push(...v.l); } await this.ctx.storage.deleteAll(); return l; }
}
const dizin = (env, kim) => env.AVATAR.get(env.AVATAR.idFromName("h|" + kim));
const tek = (env, t) => env.AVATAR.get(env.AVATAR.idFromName("t|" + t));
const silTumu = async (env, l) => { await Promise.all((l || []).map(t => tek(env, t).sil().catch(() => {}))); };
// Hesap silinince (worker.js UYE_KANCA.sil): bütün avatarlar ve adaylar
export async function avatarHesapSil(env, kim) { if (!env.AVATAR) return; try { await silTumu(env, await dizin(env, kim).hepsi()); } catch (e) {} }

// Giriş yapmış Plus üyesi mi (deneme hesabı da olur): { K } ya da hata cevabı
async function plusUye(req, env, govde) {
  const K = await kimlikBul(req, env, govde);
  if (!K.uye) return { hata: "Avatar için giriş yapmalısın.", giris: true, durum: 401 };
  const D = defter(env); if (!D) return { hata: "Şu an kullanılamıyor. Biraz sonra yeniden dene.", durum: 503 };
  const d = await D.durum(K.kim, "");
  if (!d.plus && !d.sinirsiz) return { hata: "Kendinde gör Dipbu Plus üyelerine açık.", plusGerek: true, durum: 403 };
  return { K, sinirsiz: !!d.sinirsiz };
}

export async function avatarUcu(req, env, url, cevap, izinli) {
  if (!env.AVATAR || !env.IMAGES || !env.AI) return cevap({ hata: "Avatar şu an kapalı." }, 503, izinli);
  const g1 = url.pathname.match(/^\/avatar\/([0-9a-f]{32})\.jpg$/);
  if (g1 && req.method === "GET") {
    const v = await tek(env, g1[1]).gorsel();
    return v ? new Response(v, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=2592000, immutable", "access-control-allow-origin": "*" } }) : new Response("yok", { status: 404 });
  }
  if (req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
  const kisi = String((g && g.kisi) || "");
  if (!KISI_RE.test(kisi)) return cevap({ hata: "Kişi bulunamadı." }, 400, izinli);
  const P = await plusUye(req, env, g); if (P.hata) return cevap({ hata: P.hata, plusGerek: P.plusGerek, giris: P.giris }, P.durum, izinli);
  const A = dizin(env, P.K.kim), adres = t => url.origin + "/avatar/" + t + ".jpg";

  if (url.pathname === "/avatar/sil") { await silTumu(env, await A.kaldir(kisi)); kayit({ sil: 1 }); return cevap({ ok: true }, 200, izinli); }
  if (url.pathname === "/avatar/sec") {
    const r = await A.sec(kisi, Math.max(0, Math.min(2, +g.aday || 0)));   // deneme ekranında 3 aday (A/B/C)
    if (!r) return cevap({ hata: "Adayların süresi doldu. Avatarı yeniden oluştur." }, 410, izinli);
    await tek(env, r.av.t).kalici(); await silTumu(env, r.sil);
    return cevap({ av: r.av, resim: adres(r.av.t) }, 200, izinli);
  }
  if (url.pathname !== "/avatar") return cevap({ hata: "yok" }, 404, izinli);

  // --- Avatar oluşturma ---
  const cins = g.cins, boy = Math.round(+g.boy), kilo = Math.round(+g.kilo);
  if (cins !== "kadin" && cins !== "erkek") return cevap({ hata: "Avatar yalnızca kadın ve erkek profillerinde var." }, 400, izinli);
  if (!(boy >= 120 && boy <= 220) || !(kilo >= 30 && kilo <= 220)) return cevap({ hata: "Boyunu (cm) ve kilonu (kg) gir." }, 400, izinli);
  // Kareler: [önden, sağa, sola] yüz yakın planları + (yeni uygulamada) [3] baş ve omuzlar önden geniş kare. Eski uygulama 3 kare gönderir.
  const kareler = Array.isArray(g.kareler) ? g.kareler.slice(0, 4) : [];
  if (kareler.length < 3 || kareler.some(k => typeof k !== "string" || !/^data:image\/jpeg;base64,/.test(k) || k.length > KARE_EN_BUYUK * 1.37)) return cevap({ hata: "Yüz taraması eksik. Yeniden tara." }, 400, izinli);
  const ay = ayAnahtari();
  if (!P.sinirsiz && !(await A.ayBak(ay, AVATAR_AY))) return cevap({ hata: "Bu ay en çok " + AVATAR_AY + " kez avatar oluşturabilirsin." }, 429, izinli);
  if (env.RL) { const { success } = await env.RL.limit({ key: "av|" + P.K.kim }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
  // Deneme ekranı: ekibin deneme hesapları (sınırsız kod) ve mağaza inceleme hesabı (test@dipbu.app) aynı taramadan A/B/C görür
  const deneme = P.sinirsiz || await incelemeHesabi(req, env, g);
  const t0 = Date.now(); let harcanan = () => 0;   // üretilen çıktıların toplam maliyeti (yarıda kalırsa da)
  try {
    // Kareler yalnızca bu istekte, bellekte kullanılır, saklanmaz. Belge: girdi 512x512'den küçük → yüz 504x504, geniş 378x504.
    const cevir = (k, kutu) => jpeg(env, b64(k.slice(k.indexOf(",") + 1)), Object.assign({ fit: "scale-down" }, kutu), 92);
    const yuz = await Promise.all(kareler.slice(0, 3).map(k => cevir(k, { width: 504, height: 504 })));
    const genis = kareler[3] ? await cevir(kareler[3], { width: 378, height: 504 }) : null;
    const YUZ = [504, 504], GENIS = [378, 504], CIK = [768, 1024];
    const B = { e: "B · yeni tarif, 9B", m: MODEL_AVATAR, ist: avatarIstem(cins, boy, kilo, false), gir: yuz, boy: [YUZ, YUZ, YUZ] };
    const plan = deneme
      ? [{ e: "A · eski tarif, 4B", m: MODEL, ist: avatarIstemEski(cins, boy, kilo), gir: yuz, boy: [YUZ, YUZ, YUZ] }, B]
        .concat(genis ? [{ e: "C · B + omuz karesi, 9B", m: MODEL_AVATAR, ist: avatarIstem(cins, boy, kilo, true), gir: yuz.concat([genis]), boy: [YUZ, YUZ, YUZ, GENIS] }] : [])
      : [B, B];
    const tohum = Math.floor(Math.random() * 2147483647);   // denemede A/B/C aynı tohum: adil karşılaştırma
    const maliyet = plan.map(a => {
      const girMP = a.boy.reduce((t, [w, h]) => t + w * h / 1e6, 0), girKare = a.boy.reduce((t, [w, h]) => t + kare512(w, h), 0);
      return Math.round(MALIYET[a.m](CIK[0] * CIK[1] / 1e6, girMP, kare512(CIK[0], CIK[1]), girKare) * 1e5) / 1e5;
    });
    const say = plan.map(() => ({ n: 0 })); harcanan = () => maliyet.reduce((t, x, i) => t + x * say[i].n, 0);
    const cik = await Promise.all(plan.map((a, i) => flux(env, a.ist, a.gir, deneme ? tohum : undefined, a.m, say[i]).then(v => jpeg(env, v))));
    const l = cik.map(() => rastgele());
    await Promise.all(cik.map((v, i) => tek(env, l[i]).gorselYaz(v, true)));
    await silTumu(env, await A.adayYaz(kisi, l, cins));   // önceki seçilmemiş adaylar
    await A.aySay(ay);
    await hakTuket(env, P.K.kim, { tur: "avatar", adet: 1, gorsel: cik.length, usd: harcanan() }); harcanan = () => 0;   // yalnızca sayı ve maliyet
    // Kayıt: aday başına model ve hesaplanan maliyet (fiyat listesine göre; gerçek tutar Cloudflare kullanım ekranından doğrulanır)
    kayit({ ok: true, cins, deneme, genis: !!genis, sn: (Date.now() - t0) / 1000, adaylar: plan.map((a, i) => ({ e: a.e, model: a.m.split("/").pop(), girdi: a.gir.length, usd: maliyet[i] })), toplamUsd: Math.round(maliyet.reduce((t, x) => t + x, 0) * 1e5) / 1e5 });
    return cevap(Object.assign({ adaylar: l.map(adres) }, deneme ? { etiketler: plan.map(a => a.e) } : {}), 200, izinli);
  } catch (e) {
    const m = String((e && e.message) || e); kayit({ ok: false, hata: m.slice(0, 160), sn: (Date.now() - t0) / 1000 });
    if (harcanan()) await hakTuket(env, P.K.kim, { tur: "avatar", usd: harcanan() });
    return cevap({ hata: /3030|flagged/i.test(m) ? "Avatar oluşturulamadı. Işığı iyi bir yerde yeniden tara." : "Avatar oluşturulamadı. Biraz sonra yeniden dene." }, 503, izinli);
  }
}

/* Kendinde gör (POST /manken { cins, urunler, avatar: kisi }): Mankende gör'ün aynısı, sabit manken yerine kişinin avatarı.
   Görsel Manken nesnesinde saklanır; anahtar avatarın rastgele kimliğini içerdiği için tahmin edilemez ve yalnızca o avatarın. */
export async function kendindeUcu(req, env, url, cevap, izinli, ctx, g) {
  if (!env.AVATAR) return cevap({ hata: "Kendinde gör şu an kapalı." }, 503, izinli);
  const kisi = String(g.avatar || "");
  if (!KISI_RE.test(kisi)) return cevap({ hata: "Kişi bulunamadı." }, 400, izinli);
  const P = await plusUye(req, env, g);
  if (P.hata) return cevap(P.plusGerek ? { limit: true, plusGerek: true, hata: P.hata } : { hata: P.hata, giris: P.giris }, P.plusGerek ? 429 : P.durum, izinli);
  const av = await dizin(env, P.K.kim).oku(kisi);
  if (!av) return cevap({ hata: "Bu kişinin avatarı yok. Kişilerim'den avatar oluştur.", avatarYok: true }, 404, izinli);
  const ist = mankenIstek(g, aksIzin(env, false), env.MANKEN_AKS_EN_COK);
  if (typeof ist === "string") return cevap({ hata: ist }, 400, izinli);
  if (ist.cins !== av.cins) return cevap({ hata: "Bu kombin " + (ist.cins === "kadin" ? "kadın" : "erkek") + " için; seçtiğin kişinin avatarı " + (av.cins === "kadin" ? "kadın" : "erkek") + "." }, 400, izinli);
  const anahtar = (await ozet("kendinde|2|" + av.t + "|" + panolar(ist.urunler).flat().map(u => u.img).sort().join("|"))).slice(0, 32);
  const adres = url.origin + "/manken/" + anahtar + ".jpg", nes = env.MANKEN.get(env.MANKEN.idFromName("k|" + anahtar));
  if (await nes.var_()) return cevap({ resim: adres, yeni: false, kullanilan: await nes.kullanilan() }, 200, izinli);
  if (env.RL) { const { success } = await env.RL.limit({ key: "m|" + (req.headers.get("cf-connecting-ip") || "x") }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
  const gun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const is = (async () => {
    const hak = await hakAl(req, env, "manken", g, { adet: KENDINDE_JETON, plus: true });
    if (!hak) return { s: { ok: false, durum: 503, hata: "Şu an kullanılamıyor. Biraz sonra yeniden dene." } };   // defter yoksa ücretli özellik açılmaz
    if (!hak.izin) return { limit: hak.limit };
    const taban = await tek(env, av.t).gorsel();
    if (!taban) { await hakGeri(env, hak); return { s: { ok: false, durum: 404, hata: "Avatar bulunamadı. Kişilerim'den yeniden oluştur." } }; }
    // Aynı avatar her kombinde aynı tohumla: yüz ve beden kombinden kombine tutarlı kalır
    const s = await nes.olustur(Object.assign({}, ist, { taban, tohum: parseInt(av.t.slice(0, 7), 16), ekIstem: KENDINDE_EK }), 1e9, gun);
    if (!s.ok) { await hakGeri(env, hak); if (s.usd) await hakTuket(env, hak.k, { tur: "kendinde", usd: s.usd }); return { s }; }
    let kalan = null; if (s.yeni) kalan = await hakTamam(env, hak, { tur: "kendinde", gorsel: 1, usd: s.usd }); else await hakGeri(env, hak);
    return { s, kalan };
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(is.catch(() => {}));
  const { limit, s, kalan } = await is;
  if (limit) return cevap(limit, 429, izinli);
  if (!s.ok) return cevap(Object.assign({ hata: s.hata, ayrinti: s.ayrinti }, s.img ? { img: s.img } : {}), s.durum || 503, izinli);
  return cevap(Object.assign({ resim: adres, yeni: !!s.yeni, kullanilan: s.kullanilan || null, jeton: KENDINDE_JETON }, kalan ? { hak: kalan } : {}), 200, izinli);
}
