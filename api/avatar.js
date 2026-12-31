/* Dipbu "Kendinde gör" (20 Aralık 2026): kullanıcının kendi yüzünden avatar ve kombinin o avatarda gösterilmesi.

   Kurallar:
   - Giriş yapmış herkes (Bahadir, 27 Aralık 2026; önce yalnız Dipbu Plus). Plus olmayan toplam 1 avatar oluşturur (hak.js avatarAl), Plus ayda
     AVATAR_AY. Avatar yalnızca uygulamadan oluşturulur (yüz tarama uygulamada). Oluşmuş avatar web'de de kullanılır.
   - Yüz fotoğrafları (önden, sağa, sola dönük üç kare) yalnızca avatar üretilirken bellekte kullanılır; hiçbir yere yazılmaz.
     Saklanan tek şey üretilen avatar görselidir. Kişi istediği zaman siler; hesap silinince hepsi silinir (worker.js UYE_KANCA).
   - Avatar kişi profiline bağlıdır (Kişilerim: "Ben", "Eşim" …), çocuk profilinde yoktur, kadın/erkek dışı cins kabul edilmez.
   - Kendinde gör: 2 jeton, haftalık ücretsiz jetonla da (hak.js al(..., { adet: 2 })). Aynı avatar + aynı ürünler ikinci kez istenirse
     önbellekten ücretsiz gelir (yalnızca o kişinin anahtarıyla; başkasıyla paylaşılmaz).

   Model ve maliyet: avatar Workers AI FLUX.2 [klein] 9B, 768x1344, 4 girdi, 2 aday → aday başına ≈ $0.0165. Kendinde gör Mankende gör'le
   aynı (4B, 768x1024): avatar sabit mankenin yerine geçer, girdi sayısı ve boyutu aynı → görsel başına ≈ $0.0014.
   Ölçüm (yüz benzerliği, vücut oranı): tools/avatar-olcum.

   Uç noktalar (JSON; kimlik Authorization: Bearer <oturum>):
     POST /avatar      { kisi, cins, boy, kilo, kareler: [önden, sağa, sola, (baş+omuz)] (data:image/jpeg;base64) } → { adaylar }
     POST /avatar/sec  { kisi, aday: 0|1|2 }                     → { av: { t, at, cins }, resim }
     POST /avatar/sil  { kisi }                                → { ok: true } (Kendinde gör görselleri de silinir)
     GET  /avatar/<t>.jpg                                      → görsel (adres tahmin edilemez: 32 haneli rastgele)
   Kendinde gör isteği /manken'e gider ({ ..., avatar: kisi }); manken.js bu dosyadaki kendindeUcu'ya devreder. */
import { DurableObject } from "cloudflare:workers";
import { kimlikBul, dakikaAnahtari, defter, hakAl, hakTamam, hakGeri, hakTuket, ucretliHak, frenSiniri, avatarFreni } from "./hak.js";
import { mankenIstek, panolar, aksIzin, tekTur, aiIsaret, MODEL_KONTROL } from "./manken.js";
import { yapay, yanit } from "./yapay.js"; import { metinUsd } from "./maliyet.js";
import { giyilirRol, katalogUrun } from "./giyilir.js";
import { izsiz } from "./avatar-iz.js";
import { galeriYaz, galeriSatirSil } from "./galeri.js";

export const MODEL_AVATAR = "@cf/black-forest-labs/flux-2-klein-9b"; // avatar oluşturma (21 Aralık 2026 kararı); Mankende/Kendinde gör 4B'de kalır (manken.js)
/* Cloudflare belgesi (FLUX.2 klein 4B ve 9B): en çok 4 girdi (input_image_0..3), her girdi 512x512'den KÜÇÜK, adım sayısı 4'e
   sabit, çıktı 256–1920. Fiyat (Aralık 2026): ilk çıktı MP $0.015, sonraki MP başına $0.002, girdi MP başına $0.002. */
const MALIYET = (cikMP, girMP) => 0.015 + Math.max(0, Math.ceil(cikMP) - 1) * 0.002 + girMP * 0.002;
export const AVATAR_AY = 10;           // Plus üyesi başına ayda en çok avatar oluşturma (her biri 2 aday ≈ $0.033); deneme hesabında sınır yok
export const KENDINDE_JETON = 2;
/* Kendinde gör'de mankenin istemine eklenir (22 Aralık 2026). Avatarın tamamı 378x504 gidince yüz ~50 piksel kalıyor, model başka bir yüz
   uyduruyordu: çıktıdaki yüzün kişiye benzerliği 0,11. Avatarın yüzü yakından, var olan bir ürün panosunun boş yerine de konur
   (manken.js yuzYeri): 0,49. Girdi sayısı, boyutu ve maliyet aynı. {yer}: panonun ve yüzün yeri, manken.js yazar. */
export const KENDINDE_EK = "{yer} is a close-up of the face of the person in image 0. The result has exactly this face: the same facial features, face shape, age and skin tone. The body keeps the same shape and width as in image 0.";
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

/* Avatar tarifi (22 Aralık 2026, tools/avatar-olcum ile ölçüldü; 6 kişi, kamu malı fotoğraflar, yüz benzerliği ArcFace):
   önceki tarif 0,51 → 0,64 (aynı kişinin iki ayrı fotoğrafı arasında bile 0,69). Değişenler:
   - Yüz karesinin ortası (YUZ_ORTA) gider: yüz modele daha büyük girer. 
   - Kısa tarif, görseller 1'den sayılır. "Gözlük ya da başörtüsü varsa" demek olmayan gözlüğü ve başörtüsünü ekletiyordu; yerine "ne
     takılıysa aynen kalır, başka bir şey eklenmez".
   - Çıktı 768x1344 (UZUN; önce 864x1152): ilk megapikselin içinde, ücreti aynı; yüz ~%16 daha büyük. 36 eşli karşılaştırmada benzerlik ortalama +0,03.
   Boy ve kilo sayı olarak yazılmaz (model "kg" görünce gövdeyi büyütüyordu).
   İnce gövde (aynı gün, Bahadır'ın denemesinden sonra; tur 6-7): yakından çekilen omuz karesi gövdeyi kutu gibi genişletiyordu (omuz mankenden %7,
   bel %10 geniş). Geniş karenin yalnızca başı gider (BAS_ORTA), oran cümlesi eklendi: omuz %5, bel %6 inceldi, yüz benzerliği aynı (0,63 → 0,64).
   Ölçülüp bırakılan: mankeni gövde örneği olarak vermek (yüz mankene kayıyor, 0,40). */
export function yapiTarifi(cins, boy, kilo) {
  const bmi = kilo / Math.pow(boy / 100, 2);
  const yapi = bmi < 20 ? "a very slim, slender body" : bmi < 24 ? "a slim body with a narrow waist" : bmi < 28 ? "a lean, slim body with a flat stomach and a narrow waist"
    : bmi < 31 ? "an average body with a flat stomach" : bmi < 34 ? "an average body with a slightly soft stomach" : "a heavier body with a soft, rounded stomach";
  return { yapi, bmi: Math.round(bmi * 10) / 10 };
}
// genis: dördüncü girdi başın tamamı, saçla (eski uygulama geniş kareyi göndermezse yok)
export function avatarIstem(cins, boy, kilo, genis) {
  const k = cins === "kadin", o = k ? "She" : "He";
  return "Full-body studio photograph of the " + (k ? "woman" : "man") + " from image 1, standing straight and relaxed, facing the camera, arms slightly away from the body. " +
    "Keep " + (k ? "her" : "his") + " face from image 1 unchanged: the same facial features, face shape, age, skin tone, hairstyle and facial hair. " +
    "Everything worn on the head and face in image 1 stays exactly as it is, and nothing else is added. Images 2 and 3 show the same head from the sides. " +
    (genis ? "Image 4 shows the same whole head with the hair. " : "") +
    o + " has " + yapiTarifi(cins, boy, kilo).yapi + ". Natural adult proportions: the head is small compared to the body, the whole figure is seven and a half heads tall, with a clearly visible neck and long legs. " +
    o + " wears a plain fitted heather grey crew-neck " + (k ? "long-sleeve top" : "t-shirt") + ", plain grey straight trousers and plain white low sneakers. " +
    "The whole body is in the frame from the top of the head to the shoes. Plain light grey seamless background, soft daylight, 85mm lens, natural skin texture.";
}
/* Yaş (Bahadir, 31 Aralık 2026): açıkça çocuk görünen kişinin avatarı oluşturulmaz. Önden çekilen kare, üretimden önce görme modeline tek soruyla gider;
   sınırda kalan ve genç görünen yetişkin geçer. Sonuç ne saklanır ne kayda yazılır. Cevap alınamazsa (iki deneme) avatar oluşturulmaz, hak düşmez, yeniden denenir.
   Döner: { cocuk: true | false | null (okunamadı), usd } · yaklaşık 0,0001 $ */
export const YAS_ISTEM = "Selfie of one person. Is this person clearly a child, obviously too young to be an adult? Young-looking adults and people whose age is uncertain are not children: answer no for them. Answer only with JSON: {\"child\": \"yes\"} or {\"child\": \"no\"}";
export const COCUK = "Avatar yalnızca yetişkinler için. Yetişkinsen aydınlık bir yerde, yüzün tam görünecek şekilde yeniden tara.";
export const yasIstek = resim => ({ max_tokens: 40, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text: YAS_ISTEM }, { type: "image_url", image_url: { url: resim } }] }] });
export const yasCevap = y => { const m = /"child"\s*:\s*"?(yes|no|true|false)/i.exec(typeof y === "string" ? y : JSON.stringify(y || "")); return m ? /yes|true/i.test(m[1]) : null; };
async function cocukMu(env, resim) {
  let usd = 0; const ilk = env.MODEL_KONTROL || MODEL_KONTROL;
  for (let d = 0; d < 2; d++) try {
    const { r, model } = await Promise.race([yapay(env, "foto", ilk, yasIstek(resim), defter(env)), new Promise((_, h) => setTimeout(() => h(new Error("gecikti")), 15e3))]);
    usd += metinUsd(model, r) || 0; const c = yasCevap(yanit(r)); if (c !== null) return { cocuk: c, usd };
  } catch (e) {}
  return { cocuk: null, usd };
}
const YUZ_ORTA = 0.763;   // uygulamanın yüz karesinin (yüzün 1,9 katı) ortası: yüzün 1,45 katı
const BAS_ORTA = 0.667;   // geniş karenin (yüzün 3,6 katı) ortası: baş ve saç, omuzsuz (yüzün 2,4 katı)

// say (isteğe bağlı): { n } üretilen çıktı sayısı, işaretlenip atılanlar dahil (maliyet sayacı için)
async function flux(env, prompt, girdiler, tohum, [en, boy], say) {
  let son;
  for (let d = 0; d < 3; d++) {
    const form = new FormData();
    form.append("prompt", prompt);
    girdiler.forEach((b, i) => form.append("input_image_" + i, new Blob([b], { type: "image/jpeg" }), "g" + i + ".jpg"));
    form.append("width", String(en)); form.append("height", String(boy));
    form.append("seed", String(d === 0 && tohum !== undefined ? tohum : Math.floor(Math.random() * 2147483647)));
    const fr = new Response(form);
    try {
      const cik = await env.AI.run(MODEL_AVATAR, { multipart: { body: fr.body, contentType: fr.headers.get("content-type") } });
      const s = cik && (cik.image || (cik.result && cik.result.image));
      if (!s) throw new Error("bos cikti");
      if (say) say.n++;
      return b64(String(s).replace(/^data:[^,]+,/, ""));
    } catch (e) { son = e; const m = String((e && e.message) || e); if (!/3030|flagged|bos cikti/i.test(m)) throw e; if (say) say.n++; }   // işaretlenen ya da boş dönen çıktı: yeni tohumla yeniden
  }
  throw son;
}
const jpeg = async (env, veri, kutu, q) => bayt((await env.IMAGES.input(akis(veri)).transform(kutu || {}).output({ format: "image/jpeg", quality: q || 86 })).response());

/* Uzun çıktı (768x1344, ilk megapikselin içinde: ücreti 864x1152 ile aynı) yüzü %17 büyütür. Uygulama ve Kendinde gör 3:4 bekler: iki yana, fotoğrafın
   kendi kenarının aynadaki görüntüsü eklenir (düz stüdyo zemini; ek yeri görünmez) → 1008x1344. Eklenemezse çıktı olduğu gibi kalır. */
const UZUN = [768, 1344], YAN = 120;
async function yanEkle(env, v) {
  try {
    const b = await env.IMAGES.info(akis(v)); if (b.width !== UZUN[0] || b.height !== UZUN[1]) return jpeg(env, v);
    const serit = t => env.IMAGES.input(akis(v)).transform({ trim: t, flip: "h" }), genis = UZUN[0] - YAN;
    return bayt((await env.IMAGES.input(akis(v)).transform({ width: UZUN[0] + 2 * YAN, height: UZUN[1], fit: "pad", background: "#d9d9d9" })
      .draw(serit({ top: 0, bottom: 0, left: 0, right: genis }), { left: 0, top: 0 }).draw(serit({ top: 0, bottom: 0, left: genis, right: 0 }), { left: UZUN[0] + YAN, top: 0 })
      .output({ format: "image/jpeg", quality: 90 })).response());
  } catch (e) { return jpeg(env, v); }
}

/* Durable Object (AVATAR):
   "h|<kim>": hesabın avatar dizini → "k:<kisi>" { t, at, cins }, "a:<kisi>" adaylar { l: [t, t], cins, at }, "ay:<YYYY-MM>" sayı
   "t|<t>"  : tek görsel (avatar ya da aday); adayda alarm silme zamanı */
export class Avatar extends DurableObject {
  // --- görsel ---
  async gorselYaz(veri, gecici) { await this.ctx.storage.delete("duz"); await this.ctx.storage.put("img", tampon(veri)); if (gecici) await this.ctx.storage.setAlarm(Date.now() + ADAY_SAKLA); else await this.ctx.storage.deleteAlarm(); return true; }
  async kalici() { await this.ctx.storage.deleteAlarm(); return !!(await this.ctx.storage.get("img")); }
  // Tişörtteki dikey iz ilk okumada bir kez silinir (avatar-iz.js; ücretsiz), sonucu "duz"da kalır (0: iz yok). Önceden oluşturulmuş avatarlar da böyle düzelir;
  // asıl görsel "img"de durur.
  async gorsel() {
    const v = await this.ctx.storage.get("img"); if (!v) return null;
    let d = await this.ctx.storage.get("duz");
    if (d === undefined) { const a = new Uint8Array(v), y = izsiz(a); d = y === a ? 0 : tampon(y); if (await this.ctx.storage.get("img")) await this.ctx.storage.put("duz", d); }   // bu sırada silindiyse geri yazılmaz
    return new Uint8Array(d || v);
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async sil() { await this.ctx.storage.deleteAll(); return true; }
  // --- dizin ---
  // Sayaç anahtarı "ay2:" (21 Aralık 2026: sınır 5 → 10; deneme sırasında dolan eski "ay:" sayaçları sayılmaz)
  async ayBak(ay, sinir) { return ((await this.ctx.storage.get("ay2:" + ay)) || 0) < sinir; }
  async aySay(ay) { const n = (await this.ctx.storage.get("ay2:" + ay)) || 0; await this.ctx.storage.put("ay2:" + ay, n + 1); return n + 1; }
  // Ücretsiz tek avatar kuralından önce oluşturulmuş avatar (Plus'ı bitenler): kayıtlı avatar ya da eski aylık sayaç varsa hak kullanılmıştır
  async vardi() { return (await this.ctx.storage.list({ prefix: "k:", limit: 1 })).size > 0 || (await this.ctx.storage.list({ prefix: "ay", limit: 1 })).size > 0; }
  async oku(kisi) { return (await this.ctx.storage.get("k:" + kisi)) || null; }
  async adayYaz(kisi, l, cins) { const eski = await this.ctx.storage.get("a:" + kisi); await this.ctx.storage.put("a:" + kisi, { l, cins, at: Date.now() }); return eski ? eski.l : []; }
  async sec(kisi, i) {
    const a = await this.ctx.storage.get("a:" + kisi); if (!a || !a.l[i] || Date.now() - a.at > ADAY_SAKLA) return null;
    const eski = await this.ctx.storage.get("k:" + kisi), av = { t: a.l[i], at: Date.now(), cins: a.cins };
    await this.ctx.storage.put("k:" + kisi, av); await this.ctx.storage.delete("a:" + kisi);
    return { av, sil: a.l.filter((t, j) => j !== i).concat(eski ? [eski.t] : []) };   // eski görseller Görsellerim'de kalır; avatar silinince silinir
  }
  async kaldir(kisi) {
    const l = [], av = await this.ctx.storage.get("k:" + kisi), a = await this.ctx.storage.get("a:" + kisi);
    if (av) l.push(av.t); if (a) l.push(...a.l);
    await this.ctx.storage.delete(["k:" + kisi, "a:" + kisi]); return { l, gorsel: await this.gorselAyir(kisi) };
  }
  // "g:<anahtar>" → kişi: o kişinin avatarıyla üretilen Kendinde gör görselleri (yüzü görünür); avatar silinince onlar da silinir
  async gorselEkle(kisi, anahtar) { await this.ctx.storage.put("g:" + anahtar, kisi); return true; }
  async gorselDus(l) { for (let i = 0; i < l.length; i += 100) await this.ctx.storage.delete(l.slice(i, i + 100).map(x => "g:" + x)); return true; }   // Görsellerim'den silinen
  async gorselAyir(kisi) {
    const l = []; for (const [k, v] of await this.ctx.storage.list({ prefix: "g:" })) if (v === kisi) l.push(k.slice(2));
    for (let i = 0; i < l.length; i += 100) await this.ctx.storage.delete(l.slice(i, i + 100).map(x => "g:" + x)); return l;
  }
  // Açık rızanın kaydı: hangi metin sürümüne, ne zaman (ispat yükü veri sorumlusunda). Avatar silinse de kalır, hesapla birlikte silinir
  async rizaYaz(kisi, v) { await this.ctx.storage.put("r:" + kisi, { v, at: Date.now() }); return true; }
  async hepsi() { const l = [], gorsel = []; for (const [k, v] of await this.ctx.storage.list()) { if (k.startsWith("k:")) l.push(v.t); else if (k.startsWith("a:")) l.push(...v.l); else if (k.startsWith("g:")) gorsel.push(k.slice(2)); } await this.ctx.storage.deleteAll(); return { l, gorsel }; }
}
const dizin = (env, kim) => env.AVATAR.get(env.AVATAR.idFromName("h|" + kim));
const tek = (env, t) => env.AVATAR.get(env.AVATAR.idFromName("t|" + t));
const silTumu = async (env, l) => { await Promise.all((l || []).map(t => tek(env, t).sil().catch(() => {}))); };
const kGorsel = (env, a) => env.MANKEN.get(env.MANKEN.idFromName("k|" + a));
const gorselSil = async (env, l) => { if (env.MANKEN) await Promise.all((l || []).map(a => kGorsel(env, a).sil().catch(() => {}))); };
// Hesap silinince (worker.js UYE_KANCA.sil): bütün avatarlar, adaylar ve Kendinde gör görselleri
export async function avatarHesapSil(env, kim) { if (!env.AVATAR) return; try { const h = await dizin(env, kim).hepsi(); await silTumu(env, h.l); await gorselSil(env, h.gorsel); } catch (e) {} }

const AVATAR_DOLU = "Ücretsiz üyelikte 1 avatar oluşturabilirsin. Daha fazlası Dipbu Plus'ta.";
// Giriş yapmış üye mi: { K, D, plus, sinirsiz } ya da hata cevabı. plus: Dipbu Plus ya da deneme hesabı
async function uyeBak(req, env, govde) {
  const K = await kimlikBul(req, env, govde);
  if (!K.uye) return { hata: "Avatar için giriş yapmalısın.", giris: true, durum: 401 };
  const D = defter(env); if (!D) return { hata: "Şu an kullanılamıyor. Biraz sonra yeniden dene.", durum: 503 };
  const dur = await D.durdu(K.kim); if (dur) return { hata: dur, durum: 403 };
  const d = await D.durum(K.kim, "");
  return { K, D, plus: !!(d.plus || d.sinirsiz), sinirsiz: !!d.sinirsiz };
}

export async function avatarUcu(req, env, url, cevap, izinli) {
  if (!env.AVATAR || !env.IMAGES || !env.AI) return cevap({ hata: "Avatar şu an kapalı." }, 503, izinli);
  const g1 = url.pathname.match(/^\/avatar\/([0-9a-f]{32})\.jpg$/);
  if (g1 && req.method === "GET") {
    const v = await tek(env, g1[1]).gorsel();
    return v ? new Response(aiIsaret(v), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=2592000, immutable", "access-control-allow-origin": "*" } }) : new Response("yok", { status: 404 });
  }
  if (req.method !== "POST") return cevap({ hata: "yok" }, 404, izinli);
  if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
  let g; try { g = await req.json(); } catch (e) { return cevap({ hata: "Geçersiz istek." }, 400, izinli); }
  const kisi = String((g && g.kisi) || "");
  if (!KISI_RE.test(kisi)) return cevap({ hata: "Kişi bulunamadı." }, 400, izinli);
  if (url.pathname === "/avatar/sil") {
    const K = await kimlikBul(req, env, g); if (!K.uye) return cevap({ hata: "Avatar için giriş yapmalısın.", giris: true }, 401, izinli);
    const s = await dizin(env, K.kim).kaldir(kisi); await silTumu(env, s.l); await gorselSil(env, s.gorsel); await galeriSatirSil(env, K.kim, s.gorsel); kayit({ sil: 1, gorsel: s.gorsel.length }); return cevap({ ok: true }, 200, izinli);
  }
  const P = await uyeBak(req, env, g); if (P.hata) return cevap({ hata: P.hata, giris: P.giris }, P.durum, izinli);
  const A = dizin(env, P.K.kim), adres = t => (url.kok || url.origin) + "/avatar/" + t + ".jpg";

  if (url.pathname === "/avatar/sec") {
    if (!(await P.D.avatarSec(P.K.kim))) return cevap({ hata: AVATAR_DOLU, plusGerek: true }, 403, izinli);
    const r = await A.sec(kisi, Math.max(0, Math.min(2, +g.aday || 0)));   // en çok 3 aday
    if (!r) await P.D.avatarSecGeri(P.K.kim);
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
  if (!P.plus && await A.vardi()) return cevap({ hata: AVATAR_DOLU, plusGerek: true }, 403, izinli);
  if (P.plus && !P.sinirsiz && !(await A.ayBak(ay, AVATAR_AY))) return cevap({ hata: "Bu ay en çok " + AVATAR_AY + " kez avatar oluşturabilirsin." }, 429, izinli);
  if (env.RL) { const { success } = await env.RL.limit({ key: "av|" + P.K.kim }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
  const yas = await cocukMu(env, kareler[0]); if (yas.usd) await hakTuket(env, P.K.kim, { tur: "avatar", adet: 0, usd: yas.usd });
  if (yas.cocuk !== false) return cevap({ hata: yas.cocuk ? COCUK : "Avatar oluşturulamadı. Biraz sonra yeniden dene." }, yas.cocuk ? 400 : 503, izinli);
  if (/^[0-9a-z-]{4,20}$/.test(String(g.riza || ""))) await A.rizaYaz(kisi, String(g.riza));   // eski uygulama göndermez
  const H = await P.D.avatarAl(P.K.kim, avatarFreni(env));   // üretimden önce ayrılır: aynı anda gelen istekler sınırı aşamaz
  if (!H.izin) return H.neden === "dolu" ? cevap({ hata: AVATAR_DOLU, plusGerek: true }, 403, izinli)
    : cevap({ hata: H.neden === "gun" ? "Avatar oluşturma bugünlük doldu. Yarın yeniden dene." : "Bu ay çok kez denendi. Gelecek ay yeniden dene." }, 429, izinli);
  const t0 = Date.now(); let harcanan = () => 0;   // üretilen çıktıların toplam maliyeti (yarıda kalırsa da)
  try {
    // Kareler yalnızca bu istekte, bellekte kullanılır, saklanmaz. Belge: girdi 512x512'den küçük.
    const veri = kareler.map(k => b64(k.slice(k.indexOf(",") + 1)));
    const cevir = (v, kutu) => jpeg(env, v, Object.assign({ fit: "scale-down" }, kutu), 92);
    // Karenin ortası; ölçüsü okunamazsa karenin tamamı
    const orta = async (v, o, en, boy_) => {
      let t = {}; try { const b = await env.IMAGES.info(akis(v)), x = Math.round(b.width * (1 - o) / 2), y = Math.round(b.height * (1 - o) / 2); if (b.width >= 360 && b.height >= 400 && Math.abs(b.width / b.height - en / boy_) < 0.02) t = { trim: { top: y, bottom: y, left: x, right: x } }; } catch (e) {}
      return cevir(v, Object.assign(t, { width: en, height: boy_ }));
    };
    const [yuz, bas] = await Promise.all([Promise.all(veri.slice(0, 3).map((v, i) => orta(v, YUZ_ORTA, i ? 378 : 504, i ? 378 : 504))), veri[3] ? orta(veri[3], BAS_ORTA, 378, 504) : null]);
    // İki aday, aynı ayar, ayrı tohum: benzerlik tohumdan tohuma değiştiği için kullanıcı iki sonuçtan benzeyeni seçer (22 Aralık 2026'ya kadar deneme hesabı A/B ayar karşılaştırması görüyordu)
    const Y = { ist: avatarIstem(cins, boy, kilo, !!bas), gir: bas ? yuz.concat([bas]) : yuz, girMP: (504 * 504 + 2 * 378 * 378 + (bas ? 378 * 504 : 0)) / 1e6, cik: UZUN }, plan = [Y, Y];
    const maliyet = plan.map(a => Math.round(MALIYET(a.cik[0] * a.cik[1] / 1048576, a.girMP) * 1e5) / 1e5);
    const say = plan.map(() => ({ n: 0 })); harcanan = () => maliyet.reduce((t, x, i) => t + x * say[i].n, 0);
    const cik = await Promise.all(plan.map((a, i) => flux(env, a.ist, a.gir, undefined, a.cik, say[i]).then(v => yanEkle(env, v))));
    const l = cik.map(() => rastgele());
    await Promise.all(cik.map((v, i) => tek(env, l[i]).gorselYaz(v, true)));
    await silTumu(env, await A.adayYaz(kisi, l, cins));   // önceki seçilmemiş adaylar
    if (P.plus) await A.aySay(ay);
    await hakTuket(env, P.K.kim, { tur: "avatar", adet: 1, gorsel: cik.length, usd: harcanan() }); harcanan = () => 0;   // yalnızca sayı ve maliyet
    // Kayıt: aday başına model ve hesaplanan maliyet (fiyat listesine göre; gerçek tutar Cloudflare kullanım ekranından doğrulanır)
    kayit({ ok: true, cins, genis: !!bas, sn: (Date.now() - t0) / 1000, adaylar: plan.map((a, i) => ({ girdi: a.gir.length, usd: maliyet[i] })), toplamUsd: Math.round(maliyet.reduce((t, x) => t + x, 0) * 1e5) / 1e5 });
    return cevap(Object.assign({ adaylar: l.map(adres) }, H.plus ? {} : { kalan: H.kalan }), 200, izinli);   // kalan: ücretsiz üyenin yeniden deneme sayısı
  } catch (e) {
    const m = String((e && e.message) || e); kayit({ ok: false, hata: m.slice(0, 160), sn: (Date.now() - t0) / 1000 });
    await P.D.avatarGeri(H, harcanan() > 0);
    if (harcanan()) await hakTuket(env, P.K.kim, { tur: "avatar", usd: harcanan() });
    return cevap({ hata: /3030|flagged/i.test(m) ? "Avatar oluşturulamadı. Işığı iyi bir yerde yeniden tara." : "Avatar oluşturulamadı. Biraz sonra yeniden dene." }, 503, izinli);
  }
}

/* Ürün sayfasındaki Kendinde gör ({ avatar: kisi, tek: { s, p, u } }): yalnızca o ürün. Ürünün ne olduğu katalogdan okunur; açık giysi, çocuk
   ürünü ve giyilmeyen ürün burada da reddedilir (giyilir.js), üretim ve jeton düşümü başlamaz. */
export async function tekIstek(t, cins, cek) {
  const s = String((t && t.s) || ""), p = String((t && t.p) || ""), u = String((t && t.u) || ""), x = await katalogUrun(s, p, u, cek);
  if (x === undefined) return "Şu an kullanılamıyor. Biraz sonra yeniden dene.";
  const rol = x && giyilirRol(p, x.n, x.g);
  if (!rol || !x.img) return "Bu ürün Kendinde gör'de gösterilemiyor.";
  if (!x.g.includes(cins)) return "Bu ürün " + (x.g.includes("kadin") ? "kadın" : "erkek") + " için; seçtiğin kişinin avatarı " + (cins === "kadin" ? "kadın" : "erkek") + ".";
  const ist = mankenIstek({ cins, urunler: [{ img: x.img, ad: x.n, m: x.m, k: p, rol, o: new URL(u).origin }] }, [], 0, 1);
  if (typeof ist === "string") return "Bu ürün Kendinde gör'de gösterilemiyor.";
  const tur = tekTur(rol, p, x.n); if (tur) ist.urunler[0].tur = tur;
  return Object.assign(ist, { tek: 1 });
}
/* Kendinde gör (POST /manken { cins, urunler, avatar: kisi }): Mankende gör'ün aynısı, sabit manken yerine kişinin avatarı.
   Görsel Manken nesnesinde saklanır; anahtar avatarın rastgele kimliğini içerdiği için tahmin edilemez ve yalnızca o avatarın. */
export async function kendindeUcu(req, env, url, cevap, izinli, ctx, g) {
  if (!env.AVATAR) return cevap({ hata: "Kendinde gör şu an kapalı." }, 503, izinli);
  const kisi = String(g.avatar || "");
  if (!KISI_RE.test(kisi)) return cevap({ hata: "Kişi bulunamadı." }, 400, izinli);
  const P = await uyeBak(req, env, g); if (P.hata) return cevap({ hata: P.hata, giris: P.giris }, P.durum, izinli);
  const av = await dizin(env, P.K.kim).oku(kisi);
  if (!av) return cevap({ hata: "Bu kişinin avatarı yok. Kişilerim'den avatar oluştur.", avatarYok: true }, 404, izinli);
  const ist = g.tek ? await tekIstek(g.tek, av.cins) : mankenIstek(g, aksIzin(env, false), env.MANKEN_AKS_EN_COK);
  if (typeof ist === "string") return cevap({ hata: ist }, 400, izinli);
  if (ist.cins !== av.cins) return cevap({ hata: "Bu kombin " + (ist.cins === "kadin" ? "kadın" : "erkek") + " için; seçtiğin kişinin avatarı " + (av.cins === "kadin" ? "kadın" : "erkek") + "." }, 400, izinli);
  const anahtar = (await ozet("kendinde|" + (ist.tek ? "tek4" : "7") + "|" + av.t + "|" + panolar(ist.urunler).flat().map(u => u.img).sort().join("|"))).slice(0, 32);
  const adres = (url.kok || url.origin) + "/manken/" + anahtar + ".jpg", nes = kGorsel(env, anahtar);
  await dizin(env, P.K.kim).gorselEkle(kisi, anahtar);   // üretimden önce: yarıda kalsa da silinebilsin
  if (await nes.var_()) { await galeriYaz(env, P.K, anahtar, "kendinde", g.gal, null, kisi); return cevap({ resim: adres, yeni: false, kullanilan: await nes.kullanilan() }, 200, izinli); }
  if (env.RL) { const { success } = await env.RL.limit({ key: await dakikaAnahtari(req, env, g) }); if (!success) return cevap({ hata: "Çok sık deneme yapıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
  const gun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const is = (async () => {
    const hak = await hakAl(req, env, "manken", g, { adet: KENDINDE_JETON });
    if (!hak) return { s: { ok: false, durum: 503, hata: "Şu an kullanılamıyor. Biraz sonra yeniden dene." } };   // defter yoksa ücretli özellik açılmaz
    if (!hak.izin) return { limit: hak.limit };
    const taban = await tek(env, av.t).gorsel();
    if (!taban) { await hakGeri(env, hak); return { s: { ok: false, durum: 404, hata: "Avatar bulunamadı. Kişilerim'den yeniden oluştur." } }; }
    // Aynı avatar her kombinde aynı tohumla: yüz ve beden kombinden kombine tutarlı kalır
    const s = await nes.olustur(Object.assign({}, ist, { taban, yuzEkle: true, tohum: parseInt(av.t.slice(0, 7), 16), ekIstem: KENDINDE_EK }), ucretliHak(hak) ? 0 : frenSiniri(env), gun);   // Mankende gör'le ortak fren
    const son = s.ok && await dizin(env, P.K.kim).oku(kisi);
    if (s.ok && (!son || son.t !== av.t)) { await nes.sil(); s.ok = false; s.durum = 410; s.hata = "Avatar değişti. Yeniden dene."; }   // üretim sürerken avatar silindi ya da yenilendi
    if (!s.ok) { await hakGeri(env, hak); if (s.usd) await hakTuket(env, hak.k, { tur: "kendinde", usd: s.usd }); return { s }; }
    let kalan = null; if (s.yeni) kalan = await hakTamam(env, hak, { tur: "kendinde", gorsel: 1, usd: s.usd }); else await hakGeri(env, hak);
    await galeriYaz(env, P.K, anahtar, "kendinde", g.gal, null, kisi);   // kişi beklemeden çıksa da galerisinde bulur
    return { s, kalan };
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(is.catch(() => {}));
  const { limit, s, kalan } = await is;
  if (limit) return cevap(limit, 429, izinli);
  if (!s.ok) return cevap(Object.assign({ hata: s.hata, ayrinti: s.ayrinti }, s.img ? { img: s.img } : {}), s.durum || 503, izinli);
  return cevap(Object.assign({ resim: adres, yeni: !!s.yeni, kullanilan: s.kullanilan || null, jeton: KENDINDE_JETON }, kalan ? { hak: kalan } : {}), 200, izinli);
}
