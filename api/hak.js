/* Dipbu hakları: ücretsiz kotalar, Dipbu Plus, jeton, davet kodları, ölçüm olayları, satın almalar ve özet.

   Uygulama ücretsizdir; para yalnızca Mankende gör'den alınır (görsel başına yapay zekâ maliyeti). Fotoğraftan kombin ücretsizdir.
   Alışverişe götüren her şey (ürünler, favori, bildirim, sepet, kendi algoritmamızla kombin) burada sayılmaz.

   Kotalar (hesap başına; giriş yoksa cihaz başına, o da yoksa adresin özeti): Mankende gör üyeye haftada 3 (yönetimden
   değişir, _hafta; hafta Pazartesi 00:00 TR başlar; Dipbu Plus: ayda 100). Fotoğraf özellikleri (görselden ürün + fotoğraftan kombin) herkese ücretsiz; yalnızca
   kötüye kullanıma karşı görünmeyen günlük sınır var (FOTO_GUN, gece 00:00 TR yenilenir).
   Sıra: haftalık/aylık hak → davet hediyesi (artık verilmiyor; eski hesaplarda kalan) → jeton (satın alınan, süresi dolmaz). Önbellekten gelen
   (daha önce üretilmiş) manken görseli hak harcamaz. İstemciye güvenilmez: sayılar burada tutulur.

   Tek bir Durable Object ("defter", SQLite): hesap, kullanim, cihaz (giriş yapılan cihaz hesaba bağlanır; çıkış yapsa da
   aynı hak), kod (davet kodları), olay (ölçüm), aktif (gün gün gelen kullanıcı), satin (doğrulanmış satın almalar), ayar.

   Uç noktalar (JSON; kimlik: Authorization: Bearer <oturum> ya da x-dipbu-cihaz):
     GET  /hak/durum                       → kalan haklar, Plus, jeton, ödeme anahtarı
     GET  /hak/hafta                       → { simdi, sonra }: üyeye bu hafta ve gelecek Pazartesi verilen jeton (kimlik istemez)
     POST /hak/olay   { ad, deger?, magaza? }       → istemci olayı (aktif, magaza_git, odeme_ekrani, davet_tik)
     POST /hak/davet  { kod }              → kupon / davet kodu (giriş gerekir; yeni ve eski her hesapta, bir kez; hesabı koda bağlar)
                                             ya da mağaza inceleme kodu (girişsiz de olur: bu cihaza ya da hesaba 30 gün Dipbu Plus;
                                             kodun yalnızca özeti gizli değişkende: INCELEME_KOD_OZETI; en çok 200 cihaz/hesap)
     POST /hak/satin  { platform, urun, islem? , belirtec? }   → mağazadan doğrulanır, hak verilir. Girişsiz de olur: hak o cihaza
                                                                 yazılır, giriş yapınca hesaba geçer (App Store kuralı: satın alma
                                                                 için hesap zorunlu tutulmaz)
     POST /hak/geriyukle { islemler: [{ platform, urun, islem, belirtec }], sor? }   → satın alımları geri yükle; abonelik başka Dipbu hesabındaysa buraya taşınır (sor: taşınmaz, { baska, hesap } döner)
     POST /hak/bildirim/apple, /hak/bildirim/google            → mağaza bildirimleri (yenileme, iade)
     GET  /hak/yonetim/genel (toplamlar ve üye başına gelir/tüketim/maliyet), POST /hak/yonetim/genelayar { kur?, apple?, google?, kdv? }
     GET  /hak/yonetim/ozet, GET /hak/yonetim/uyeler, POST /hak/yonetim/kod, POST /hak/yonetim/ayar { odeme? , pazartesi? }   (x-dipbu-yonetim: yönetim parolası)
     POST /hak/yonetim/uye { no }, uyejeton { no, adet, neden? }, uyeplus { no, gun }, koddurum { kod, kapali }, fiyat { urun, islem, … }   (yonetim.html; no: üyenin geri çevrilemeyen numarası) */
import { fiyatIstek, fiyatAnahtar } from "./magaza-fiyat.js";
import { geriIstek, geriDeneOku } from "./geri.js";
import { bildirimUye } from "./bildirim.js";
import { DurableObject } from "cloudflare:workers";
import { oturumOku } from "./uye.js";
import { yonetimRet } from "./yonetim.js";
import { kombinVideoListe, kombinVideoIzle, kombinVideoDur, kombinVideoKime } from "./kombin-video.js";
import { guncellemeOku } from "./guncelleme.js";
import { izlemeOzet } from "./izleme.js";
import { faturaOku } from "./fatura.js";
import { gkYonetim } from "./manken.js";
import { DURDU, ENGEL_GUN } from "./uygunsuz.js";
import { magazaListe, magazaIstek } from "./magaza.js";
import { GECMIS_USD } from "./maliyet.js";
import { ozelKod, COK_SIK } from "./ozet.js";
import { googleIade, googleUye, googleSatisOku } from "./google-satis.js";
import { metinDenet } from "./metin.js";

// manken.hafta yalnız başlangıç değeridir: yönetimden girilen sayı "hafta_hediye" ayarında (Defter _hafta)
export const KOTA = { manken: { hafta: 3, plusAy: 100 }, foto: { hafta: 3, plusAy: 100 } };
export const HAFTA_EN_COK = 50;   // yönetimden girilebilecek en büyük Pazartesi hediyesi
export const FOTO_GUN = 25;   // fotoğraf: ücretsiz, herkese günde en çok 25 (adil kullanım)
export const AVATAR_DENEME = 3;   // ücretsiz üye ayda en çok kaç kez avatar ürettirir (birini seçene kadar; avatarAl)
export const ASISTAN_GUN = { cihaz: 120, ip: 1000 };   // Dipbu AI: üye olmayana günde en çok (asistanSay); bir mesaj iki istek olabilir (mesajı okuma + kombin seçimi); hepsinin toplamı wrangler.toml ASISTAN_GUNLUK
/* Dipbu AI: üye (Plus dahil) günde en çok bu kadar mesaj yazar (Bahadır, 31 Aralık 2026); fatura tavanı, gün Türkiye saatiyle döner. Bir mesaj üç
   isteğe kadar açabilir (anlama, kombin seçimi, anlaşılmayan mesajın sorusu): her biri ayrı sayılır ki 100 mesaj gerçekten 100 olsun. Deneme hesabında yok */
export const UYE_MESAJ_GUN = 100, MESAJ_DOLU = "Bugünkü " + UYE_MESAJ_GUN + " mesajını kullandın. Yarın yeniden yazabilirsin; öneriler ve arama açık.";
/* Kuponlar (19 Aralık 2026):
   1) influencer kuponu (kod.tur = "davet"): hesap başına bir tane, ilk girilen influencer'a yazılır (bütün ölçüm ve pay); yeni hesap
      şartı yok (Bahadır, 27 Aralık 2026), hesaba bir kez DAVET_HEDIYE jeton (env.DAVET_HEDIYE ile değişir).
   2) hediye kodu (kod.tur = "hediye"): yönetimden üretilir, tek kullanımlık (yalnızca bir kişi), içindeki kadar jeton verir.
   3) deneme kodu: yalnızca özeti gizli değişkende (TEST_KOD_OZETI); giren hesap/cihaz sınırsız jeton alır (en çok TEST_EN_COK hesap).
      Acil durum freni (MANKEN_GUNLUK) yalnızca ücretsiz haftalık hakkı durdurur; deneme hesabına, Plus'a ve jetona dokunmaz. */
const APPLE_ILK = Date.UTC(2026, 11, 27, 21);   // uygulama App Store'da satışta değilken yapılan her Apple alımı testtir
export const KOMISYON = 20;   // influencer komisyonu (%): yüzdesi yazılmadan açılmış eski kuponlarda
export const DAVET_HEDIYE = 20, TEST_EN_COK = 10, SINIRSIZ = 9999;
export const INCELEME_GUN = 30, INCELEME_EN_COK = 200;   // App Store / Google Play inceleme ekibi için Plus açan kod
export const INCELEME_ESIK_GUN = 3;   // inceleme hesabı girişte: Plus'ın bu kadar günden az süresi kaldıysa (ya da bittiyse) uzatılır
/* Fiyatlar (yonetim.html, Fiyatlar). Buradaki fiyat yalnızca başlangıç değeridir; yönetimden girilen "fiyat" tablosundadır. Çekilen tutarı App Store /
   Google Play belirler: girilen fiyat önce bekler, mağazada değiştirildiği onaylanınca yürürlüğe girer. Üstü çizili fiyat elle yazılamaz: indirimin
   başlangıcından önceki INDIRIM_ESAS günde gerçekten uygulanan en düşük fiyattır (Ticari Reklam Yönetmeliği, 1 Ağustos 2026). */
export const INDIRIM_ESAS = 10, INDIRIM_EN_COK = 30;
export const URUN = {
  plus_aylik: { tur: "plus", fiyat: 99.99, ad: "Dipbu Plus aylık", plan: "aylik" },
  plus_yillik: { tur: "plus", fiyat: 699.99, ad: "Dipbu Plus yıllık", plan: "yillik" },
  jeton_20: { tur: "jeton", adet: 20, fiyat: 49.99, ad: "20 jeton" },
  jeton_40: { tur: "jeton", adet: 40, fiyat: 89.99, ad: "40 jeton" },
  jeton_60: { tur: "jeton", adet: 60, fiyat: 119.99, ad: "60 jeton" }
};
/* Genel özetin elle girilen ayarları (yonetim.html): [varsayılan, en az, en çok]. kur: 1 USD kaç TL (0: girilmedi). apple / google: mağaza payı %.
   Apple %15, Small Business Program onaylanınca geçerlidir; onaya kadar %30. kdv: satış fiyatının içindeki KDV %. dhv: dijital hizmet vergisi %;
   Apple geliştirici payını hesaplamadan önce düşer (developer.apple.com/news, 29 Ocak 2026: Türkiye'de %7,5 → %5). */
const GENEL_AYAR = { kur: [0, 0, 1000], apple: [30, 0, 50], google: [15, 0, 50], kdv: [20, 0, 50], dhv: [5, 0, 50], anlik: [3000, 100, 20000] };   // anlik: mağaza başına günde en çok canlı okuma (api/anlik.js)
const KESINTI = ["apple", "google", "kdv", "dhv"];   // değişince yalnız sonraki satışlara uygulanır (kesinti tablosu)
const MAGAZA_AD = { apple: "App Store", google: "Google Play" };
const tlYaz = n => n.toLocaleString("tr-TR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " TL";
const BILDIR_YER = new Set(["mankende", "kendinde", "ai"]), BILDIR_NEDEN = new Set(["uygunsuz", "yanlis", "diger"]);
const OLAY_ISTEMCI = new Set(["aktif", "magaza_git", "odeme_ekrani", "davet_tik", "uyg_pencere", "uyg_indir"]);
const GUN = 864e5;
// Türkiye saati (UTC+3) ile gün, hafta (Pazartesi) ve ay
const tr = t => new Date((t || Date.now()) + 3 * 3600e3);
export const gunAnahtari = t => tr(t).toISOString().slice(0, 10);
export const haftaAnahtari = t => { const d = tr(t), g = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - g)).toISOString().slice(0, 10); };
export const ayAnahtari = t => tr(t).toISOString().slice(0, 7);
// Plus dönem sonu: bitişten (aynı gün ve saat) takvim ayı geriye; şimdiden sonraki ilk sınır
export const plusDonemSonu = (bitis, t) => {
  const b = new Date(bitis); let son = bitis;
  for (let k = 1; k <= 24; k++) {   // k ay önce: aynı gün (ay kısaysa ayın son günü), aynı saat
    const y = b.getUTCFullYear(), m = b.getUTCMonth() - k, sonGun = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const once = Date.UTC(y, m, Math.min(b.getUTCDate(), sonGun), b.getUTCHours(), b.getUTCMinutes(), b.getUTCSeconds());
    if (once <= t) return son; son = once;
  }
  return son;
};
export const sonrakiGun = t => Date.parse(gunAnahtari(t) + "T00:00:00Z") + GUN - 3 * 3600e3;
export const sonrakiPazartesi = t => Date.parse(haftaAnahtari(t) + "T00:00:00Z") + 7 * GUN - 3 * 3600e3;
export const sonrakiAy = t => { const d = tr(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 3 * 3600e3; };
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const AY_EK = ["'ta", "'ta", "'ta", "'da", "'ta", "'da", "'da", "'ta", "'de", "'de", "'da", "'ta"];
const gunAyEkli = t => { const d = tr(t); return d.getUTCDate() + " " + AYLAR[d.getUTCMonth()] + AY_EK[d.getUTCMonth()]; };

export class Defter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const q = s => ctx.storage.sql.exec(s);
    q("CREATE TABLE IF NOT EXISTS hesap (kim TEXT PRIMARY KEY, olusturma INTEGER NOT NULL, son INTEGER, kod TEXT, kod_at INTEGER, plus_bitis INTEGER NOT NULL DEFAULT 0, plus_urun TEXT, jeton INTEGER NOT NULL DEFAULT 0, hediye INTEGER NOT NULL DEFAULT 0, uye INTEGER NOT NULL DEFAULT 0)");
    q("CREATE TABLE IF NOT EXISTS kullanim (kim TEXT NOT NULL, tur TEXT NOT NULL, donem TEXT NOT NULL, sayi INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (kim, tur, donem))");
    q("CREATE TABLE IF NOT EXISTS cihaz (cihaz TEXT PRIMARY KEY, kim TEXT NOT NULL, t INTEGER)");
    q("CREATE TABLE IF NOT EXISTS kod (kod TEXT PRIMARY KEY, ad TEXT, olusturma INTEGER)");
    q("CREATE TABLE IF NOT EXISTS olay (t INTEGER NOT NULL, gun TEXT NOT NULL, kim TEXT, ad TEXT NOT NULL, kod TEXT, deger REAL)");
    q("CREATE INDEX IF NOT EXISTS olay_gun ON olay (gun, ad)");
    q("CREATE TABLE IF NOT EXISTS aktif (kim TEXT NOT NULL, gun TEXT NOT NULL, PRIMARY KEY (kim, gun))");
    q("CREATE TABLE IF NOT EXISTS satin (id TEXT PRIMARY KEY, kim TEXT NOT NULL, urun TEXT NOT NULL, platform TEXT, asil TEXT, tutar REAL, para TEXT, t INTEGER, bitis INTEGER)");
    q("CREATE TABLE IF NOT EXISTS davet_iz (cihaz TEXT NOT NULL, kod TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (cihaz, kod))");   // girişsiz cihaz influencer bağlantısını ilk ne zaman açtı; üye olunca hesap.kod_bas olur ve silinir
    q("CREATE TABLE IF NOT EXISTS google_bak (asil TEXT PRIMARY KEY, sonra INTEGER NOT NULL)");   // Google aboneliği bir daha ne zaman sorulacak (api/google-satis.js)
    q("CREATE TABLE IF NOT EXISTS kod_oran (kod TEXT NOT NULL, t INTEGER NOT NULL, oran REAL NOT NULL)");   // influencer komisyonu: t anından sonraki harcamalara uygulanan yüzde
    q("CREATE TABLE IF NOT EXISTS metin (n INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, no TEXT NOT NULL, yer TEXT NOT NULL, izin TEXT NOT NULL, eski TEXT NOT NULL, yeni TEXT NOT NULL, yeniden INTEGER NOT NULL DEFAULT 0)");   // yasal metinlerin geçmişi (api/metin.js): satır silinmez, değişmez
    q("CREATE TABLE IF NOT EXISTS ayar (ad TEXT PRIMARY KEY, deger TEXT)");
    /* Genel özet (21 Aralık 2026): gün + üye + tür başına toplam (tek tek istek kaydı değil). kim: üye ("u:…") ya da "" (üye olmayan, silinen
       hesap, sistem). tur: mankende, kendinde, avatar, foto, asistan, sistem (günün kombini). olcusuz: maliyeti ölçülemeyen istek sayısı.
       satin_ek: satın almanın test mi canlı mı olduğu, iade ve ücretsiz bilgisi; satin tablosuna dokunulmaz. */
    q("CREATE TABLE IF NOT EXISTS tuketim (gun TEXT NOT NULL, kim TEXT NOT NULL, tur TEXT NOT NULL, adet INTEGER NOT NULL DEFAULT 0, gorsel INTEGER NOT NULL DEFAULT 0, jeton INTEGER NOT NULL DEFAULT 0, usd REAL NOT NULL DEFAULT 0, olcusuz INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gun, kim, tur))");
    q("CREATE TABLE IF NOT EXISTS satin_ek (id TEXT PRIMARY KEY, ortam TEXT, ucretsiz INTEGER NOT NULL DEFAULT 0, iade INTEGER NOT NULL DEFAULT 0)");
    /* Yönetim (22 Aralık 2026). magaza_tik: hangi mağazaya kaç kez gidildi, yalnızca gün + mağaza toplamı (kimlik yazılmaz).
       islem: yönetim sayfasından yapılan değişiklikler; üyenin e-postası değil numarası yazılır (hesap silinince kime ait olduğu bulunamaz). */
    q("CREATE TABLE IF NOT EXISTS magaza_tik (gun TEXT NOT NULL, magaza TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gun, magaza))");
    q("CREATE TABLE IF NOT EXISTS anlik (u TEXT PRIMARY KEY, t INTEGER NOT NULL, deger TEXT NOT NULL)");   // api/anlik.js: ürün sayfasından son okuma (1 gün saklanır, kişi bilgisi yok)
    q("CREATE TABLE IF NOT EXISTS islem (t INTEGER NOT NULL, tur TEXT NOT NULL, no TEXT, ayrinti TEXT)");
    // Vergi ve mağaza payı oranlarının geçmişi (30 Aralık 2026): satışa o gün geçerli satır uygulanır; boşsa ayardaki oranlar hep geçerliydi
    q("CREATE TABLE IF NOT EXISTS kesinti (t INTEGER NOT NULL, apple REAL NOT NULL, google REAL NOT NULL, kdv REAL NOT NULL, dhv REAL NOT NULL)");
    // Mağazada uygulanmış fiyatlar (22 Aralık 2026): normal > fiyat ise bitis'e kadar indirim
    q("CREATE TABLE IF NOT EXISTS fiyat (urun TEXT NOT NULL, normal REAL NOT NULL, fiyat REAL NOT NULL, bas INTEGER NOT NULL, bitis INTEGER NOT NULL DEFAULT 0)");
    // Üye kaydını geri yükleme (api/geri.js): hesap_gun, jeton ya da Plus'ı değişen üyenin günlük hâli (30 gün); geri, yapılan geri yüklemeler
    q("CREATE TABLE IF NOT EXISTS hesap_gun (kim TEXT NOT NULL, gun TEXT NOT NULL, t INTEGER NOT NULL, jeton INTEGER NOT NULL, hediye INTEGER NOT NULL, plus_bitis INTEGER NOT NULL, plus_urun TEXT, PRIMARY KEY (kim, gun))");
    q("CREATE TABLE IF NOT EXISTS geri (id TEXT PRIMARY KEY, t INTEGER NOT NULL, kim TEXT NOT NULL, no TEXT NOT NULL, gun TEXT NOT NULL, ne TEXT NOT NULL, once TEXT, sonra TEXT, yer TEXT, alindi INTEGER NOT NULL DEFAULT 0)");
    // Yapay zekâ sonucu bildirimleri: kimin gönderdiği, görsel ve yazılan istek yazılmaz (180 gün)
    q("CREATE TABLE IF NOT EXISTS yz_bildir (t INTEGER NOT NULL, yer TEXT NOT NULL, neden TEXT NOT NULL, urunler TEXT NOT NULL)");
    ctx.storage.sql.exec("INSERT OR IGNORE INTO ayar (ad, deger) VALUES ('magaza_bas', ?)", String(Date.now()));
    ctx.storage.sql.exec("INSERT OR IGNORE INTO ayar (ad, deger) VALUES ('tuketim_bas', ?)", String(Date.now()));   // sayacın başladığı an
    // Sonradan eklenen alanlar (tablo varsa sütun eklenir; varsa hata yutulur)
    for (const a of ["ALTER TABLE kod ADD COLUMN tur TEXT NOT NULL DEFAULT 'davet'", "ALTER TABLE kod ADD COLUMN jeton INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE kod ADD COLUMN kullanan TEXT", "ALTER TABLE kod ADD COLUMN kullanim_at INTEGER", "ALTER TABLE hesap ADD COLUMN sinirsiz INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE hesap ADD COLUMN kod_bas INTEGER", "ALTER TABLE hesap ADD COLUMN inceleme_hesap INTEGER NOT NULL DEFAULT 0", "ALTER TABLE kod ADD COLUMN kapali INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE hesap ADD COLUMN eposta TEXT", "ALTER TABLE hesap ADD COLUMN ad TEXT", "ALTER TABLE hesap ADD COLUMN saglayici TEXT",
      "ALTER TABLE satin_ek ADD COLUMN bildirim INTEGER NOT NULL DEFAULT 0", "ALTER TABLE kod ADD COLUMN takip TEXT",
      "ALTER TABLE satin_ek ADD COLUMN net REAL", "ALTER TABLE satin_ek ADD COLUMN net_sonra INTEGER NOT NULL DEFAULT 0", "ALTER TABLE hesap ADD COLUMN yz_kapali INTEGER NOT NULL DEFAULT 0"]) { try { q(a); } catch (e) {} }
    /* Bir kez: 19 Aralık 10:00-sonrası (kupon hediyesinin geçici olarak 0 olduğu saatler) influencer kuponu girip jeton alamayan
       hesaplara 20 jeton (davet hediyesi). Bayrak ayar tablosunda; ikinci kez çalışmaz. */
    try {
      const b = ctx.storage.sql.exec("SELECT deger FROM ayar WHERE ad = 'kupon20'").toArray()[0];
      if (!b) { ctx.storage.sql.exec("UPDATE hesap SET hediye = hediye + 20 WHERE kod IS NOT NULL AND kod_at >= ?", Date.UTC(2026, 11, 19, 7, 0)); ctx.storage.sql.exec("INSERT OR REPLACE INTO ayar (ad, deger) VALUES ('kupon20', '1')"); }
    } catch (e) {}
  }
  _bir(s, ...b) { return this.ctx.storage.sql.exec(s, ...b).toArray()[0] || null; }
  _q(s, ...b) { return this.ctx.storage.sql.exec(s, ...b).toArray(); }
  // Girişsiz (cihaz) haftalık hak: GIRISSIZ_HAFTA (wrangler.toml); 0 ise haklar yalnızca üyeye ("Üye ol, her hafta 3 hak hediye")
  _misafir(hafta) { const v = parseInt(String(this.env.GIRISSIZ_HAFTA ?? ""), 10); return isNaN(v) ? hafta : Math.max(0, Math.min(v, hafta)); }
  /* Üyeye her Pazartesi verilen jeton (yonetim.html, Ayarlar). Yeni sayı gelecek Pazartesi 00:00'da başlar: hafta ortasında kimsenin
     jetonu eksilmez ya da artmaz. simdi: bu haftanın sayısı, sonra: gelecek Pazartesi verilecek ("Pazartesi 5 jeton yenilenecek"). */
  _hafta(t) {
    const k = this._json("hafta_hediye"), ilk = KOTA.manken.hafta; if (!k.bas) return { simdi: ilk, sonra: ilk };
    return { simdi: haftaAnahtari(t) >= k.bas ? k.yeni : k.once, sonra: k.yeni };
  }
  hafta() { return this._hafta(Date.now()); }
  haftaYaz(n) {
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > HAFTA_EN_COK) return { hata: "Jeton 0 ile " + HAFTA_EN_COK + " arasında tam sayı olmalı." };
    const t = Date.now(), h = this._hafta(t); if (n === h.sonra) return h;
    this.ayarYaz("hafta_hediye", JSON.stringify({ once: h.simdi, yeni: n, bas: haftaAnahtari(t + 7 * GUN) }));
    this._islem("jeton", "Pazartesi hediyesi " + h.sonra + " → " + n); return this._hafta(t);
  }
  _ayar(ad) { const r = this._bir("SELECT deger FROM ayar WHERE ad = ?", ad); return r ? r.deger : ""; }
  // Satır yoksa varsayılan (okurken satır açılmaz; ilk kullanımda açılır)
  // (satırı olmayan üye bu özellikten önce açılmış hesaptır: oluşturma zamanı bilinmez, davet kodu açılmaz)
  _h(kim) { return this._bir("SELECT * FROM hesap WHERE kim = ?", kim) || { kim, olusturma: kim.startsWith("u:") ? 0 : Date.now(), plus_bitis: 0, jeton: 0, hediye: 0, kod: "", uye: kim.startsWith("u:") ? 1 : 0 }; }
  _hesap(kim, t, olusturma) {
    let h = this._bir("SELECT * FROM hesap WHERE kim = ?", kim);
    if (!h) { this._q("INSERT INTO hesap (kim, olusturma, son, uye) VALUES (?, ?, ?, ?)", kim, olusturma || t, t, kim.startsWith("u:") ? 1 : 0); h = this._bir("SELECT * FROM hesap WHERE kim = ?", kim); }
    return h;
  }
  // Giriş yapılmış bir hesaba bağlı cihaz: çıkış yapsa da o hesabın hakları (çıkış-giriş ile hak çoğalmaz)
  _coz(kim) { if (kim && kim.startsWith("c:")) { const c = this._bir("SELECT kim FROM cihaz WHERE cihaz = ?", kim); if (c) return c.kim; } return kim; }
  _bagla(cihaz, uye, t) {
    if (!cihaz || !cihaz.startsWith("c:") || !uye || !uye.startsWith("u:")) return;
    const eski = this._bir("SELECT kim FROM cihaz WHERE cihaz = ?", cihaz);
    if (eski && eski.kim === uye) { this._cihazdanAl(cihaz, uye, t); return; }
    this._q("INSERT OR REPLACE INTO cihaz (cihaz, kim, t) VALUES (?, ?, ?)", cihaz, uye, t);
    if (!eski) {   // ilk bağlanışta: bu haftanın cihaz kullanımı hesaba eklenir (giriş yapınca hak sıfırlanmaz), girişsiz alınanlar hesaba geçer
      this._hesap(uye, t);
      for (const r of this._q("SELECT tur, donem, sayi FROM kullanim WHERE kim = ? AND donem = ?", cihaz, "h:" + haftaAnahtari(t)))
        this._q("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, ?, ?, ?) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = sayi + excluded.sayi", uye, r.tur, r.donem, r.sayi);
      this._cihazdanAl(cihaz, uye, t);
      this._q("UPDATE hesap SET sinirsiz = 1 WHERE kim = ? AND EXISTS (SELECT 1 FROM hesap WHERE kim = ? AND sinirsiz = 1)", uye, cihaz);
    }
  }
  // Cihaza yazılmış satın almalar hesaba geçer (girişsiz alınanlar; çıkış yapılmışken alınıp cihaz kaydında kalanlar). Cihazın bitmiş paketi üyenin paket adını değiştirmez
  _cihazdanAl(cihaz, uye, t) {
    const c = this._bir("SELECT jeton, plus_bitis, plus_urun FROM hesap WHERE kim = ?", cihaz); if (!c) return;
    if (c.jeton > 0 || c.plus_bitis > t) {
      this._hesap(uye, t);
      this._q("UPDATE hesap SET jeton = jeton + ?, plus_urun = CASE WHEN ? > plus_bitis THEN COALESCE(?, plus_urun) ELSE plus_urun END, plus_bitis = MAX(plus_bitis, ?) WHERE kim = ?", c.jeton, c.plus_bitis, c.plus_urun, c.plus_bitis, uye);
      this._q("UPDATE hesap SET jeton = 0, plus_bitis = 0 WHERE kim = ?", cihaz);
    }
    this._q("UPDATE satin SET kim = ? WHERE kim = ?", uye, cihaz);
  }
  _durum(kim, t) {
    const h = this._h(kim), plus = h.plus_bitis > t, o = { plus, plusBitis: h.plus_bitis || 0, jeton: h.jeton, hediye: h.hediye, kod: h.kod || "", uye: !!h.uye, sinirsiz: !!h.sinirsiz, hafta: this._hafta(t), tur: {} };
    // Ödenen paket ve alındığı mağaza (jeton ekranında "Mevcut paket"); hediye ve inceleme Plus'ında boş
    if (plus && URUN[h.plus_urun]) { const y = this._bir("SELECT platform FROM satin WHERE kim = ? AND urun = ? ORDER BY bitis DESC LIMIT 1", kim, h.plus_urun); if (y) { o.plusUrun = h.plus_urun; o.plusYer = y.platform || ""; } }
    for (const tur of Object.keys(KOTA)) {
      const gunluk = tur === "foto";   // fotoğraf ücretsiz: üyelik ve Plus fark etmez, günlük adil kullanım sınırı
      /* Plus'ın 100 jetonu abonelik gününe bağlı: her ay aboneliğin başladığı gün 100'e tamamlanır (yıllıkta da her ay); üstüne
         eklenmez. Dönem sonu, abonelik bitişinden takvim ayı ayı geriye sayılarak bulunur; abonelik yenilenince yeni dönem başlar. */
      const pSon = plus ? plusDonemSonu(h.plus_bitis, t) : 0;
      const donem = gunluk ? "g:" + gunAnahtari(t) : plus ? "p:" + pSon : "h:" + haftaAnahtari(t);
      const sinir = gunluk ? FOTO_GUN : plus ? KOTA[tur].plusAy : h.uye ? o.hafta.simdi : this._misafir(o.hafta.simdi);
      const k = this._bir("SELECT sayi FROM kullanim WHERE kim = ? AND tur = ? AND donem = ?", kim, tur, donem), kul = k ? k.sayi : 0, ek = tur === "manken" ? h.hediye + h.jeton : 0;
      o.tur[tur] = { sinir, kullanilan: kul, kalan: Math.max(0, sinir - kul) + ek, ek, yenilenme: gunluk ? sonrakiGun(t) : plus ? pSon : sonrakiPazartesi(t), donem, ucretsiz: gunluk };
      if (h.sinirsiz && tur === "manken") Object.assign(o.tur[tur], { sinir: SINIRSIZ, kalan: SINIRSIZ });   // deneme hesabı
    }
    o.avatarDolu = !h.sinirsiz && !plus && this._sayi(kim, "avatar", "omur") > 0;   // Plus olmayanın tek avatar hakkı kullanıldı (avatarAl)
    o.odeme = this._ayar("odeme") === "1"; o.fiyat = o.odeme ? this._fiyatlar(t) : null;
    o.davetAcik = !!h.uye && !h.kod;   // influencer kuponu her hesapta bir kez
    return o;
  }
  _olay(kim, ad, t, deger, kod) {
    const h = kod === undefined && kim ? this._bir("SELECT kod FROM hesap WHERE kim = ?", kim) : null;
    this._q("INSERT INTO olay (t, gun, kim, ad, kod, deger) VALUES (?, ?, ?, ?, ?, ?)", t, gunAnahtari(t), kim || null, ad, kod !== undefined ? kod : (h && h.kod) || null, deger == null || isNaN(+deger) ? null : +deger);
  }
  _aktif(kim, t) { this._q("INSERT OR IGNORE INTO aktif (kim, gun) VALUES (?, ?)", kim, gunAnahtari(t)); this._q("UPDATE hesap SET son = ? WHERE kim = ?", t, kim); }

  // --- Haklar ---
  durum(kim, cihaz) { const t = Date.now(); if (cihaz) this._bagla(cihaz, kim, t); return durumKisa(this._durum(this._coz(kim), t)); }
  /* Hak ayır (üretimden önce; aynı anda gelen istekler hakkı aşamaz): önce haftalık/aylık hak, sonra davet hediyesi,
     sonra jeton (yalnızca Mankende gör). Hak yoksa limite takılma kaydedilir. */
  /* o (Kendinde gör): { adet: 2 } → iki jeton birlikte ayrılır, biri yetmezse hiçbiri; Plus gerekmez (27 Aralık 2026). Her birim
     aşağıdaki sırayla tek tek düşer; geri verirken aynı kaynaklara döner. */
  // Yapay zekâ özellikleri bu kişiye kapalı mı: yönetimden kapatılmış hesap ya da bugün çok kez engellenen istek (api/uygunsuz.js). Açıksa ""
  _durdu(k, t) { return this._h(k).yz_kapali ? DURDU.hesap : this._sayi(k, "engel", "g:" + gunAnahtari(t)) >= ENGEL_GUN ? DURDU.gun : ""; }
  engelSay(kim) { this._say(this._coz(kim), "engel", "g:" + gunAnahtari(Date.now()), 1); return true; }   // yalnız sayı; yazı ve fotoğraf saklanmaz, ertesi gün silinir
  durdu(kim) { return this._durdu(this._coz(kim), Date.now()); }
  al(kim, tur, o) {
    const dur = this._durdu(this._coz(kim), Date.now()); if (dur) return { izin: false, limit: { hata: dur, durdu: true } };
    const adet = Math.max(1, Math.min(5, (o && +o.adet) || 1));
    if (adet > 1) {
      const k = this._coz(kim), t = Date.now(), d = this._durum(k, t), x = d.tur[tur];
      if (!d.sinirsiz && x.kalan < adet) { this._olay(k, "limit_" + tur, t); return { izin: false, limit: Object.assign(limitCevabi(tur, d), { gerek: adet, hata: x.kalan > 0 ? "Bunun için " + adet + " jeton gerekli; " + x.kalan + " jetonun var." : limitCevabi(tur, d).hata }) }; }
      const l = [];
      for (let i = 0; i < adet; i++) { const r = this.al(kim, tur); if (!r.izin) { l.forEach(y => this.geriVer(y)); return r; } l.push(r); if (r.kaynak === "sinirsiz") break; }
      return { izin: true, k: l[0].k, tur, kaynak: l.length === 1 ? l[0].kaynak : "coklu", parcalar: l.length > 1 ? l : undefined };
    }
    const k = this._coz(kim), t = Date.now(), d = this._durum(k, t), x = d.tur[tur];
    if (x.kalan <= 0) { this._olay(k, "limit_" + tur, t); return { izin: false, limit: limitCevabi(tur, d) }; }
    this._hesap(k, t);
    if (d.sinirsiz && tur === "manken") return { izin: true, k, tur, kaynak: "sinirsiz" };   // deneme hesabı: jeton düşmez
    let kaynak;
    if (x.kullanilan < x.sinir) { this._q("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, ?, ?, 1) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = sayi + 1", k, tur, x.donem); kaynak = "d:" + x.donem; }
    else if (tur === "manken" && d.hediye > 0) { this._q("UPDATE hesap SET hediye = hediye - 1 WHERE kim = ?", k); kaynak = "hediye"; }
    else { this._q("UPDATE hesap SET jeton = jeton - 1 WHERE kim = ?", k); kaynak = "jeton"; }
    return { izin: true, k, tur, kaynak };
  }
  /* Ücretsiz üyenin avatarı (Bahadir, 27 Aralık 2026): Plus olmayan toplam 1 avatar oluşturur; silince yeni hak gelmez. Kayıt "kullanim" tablosunda durur
     (tur "avatar"), hesap silinip yeniden açılınca da geri bağlanır. Hak, adaylardan biri SEÇİLİNCE biter; seçmeden bırakılan ya da hata veren deneme
     sayılmaz, ama ayda en çok AVATAR_DENEME üretim olur. fren: bütün ücretsiz avatarların günlük üst sınırı (fatura tavanı). */
  _say(kim, tur, donem, n) { this._q("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, ?, ?, ?) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = MAX(0, sayi + ?)", kim, tur, donem, Math.max(0, n), n); }
  _sayi(kim, tur, donem) { const x = this._bir("SELECT sayi FROM kullanim WHERE kim = ? AND tur = ? AND donem = ?", kim, tur, donem); return x ? x.sayi : 0; }
  avatarAl(kim, fren) {
    const k = this._coz(kim), t = Date.now(), d = this._durum(k, t), ay = "a:" + gunAnahtari(t).slice(0, 7), gun = "g:" + gunAnahtari(t);
    if (d.plus || d.sinirsiz) return { izin: true, plus: true };
    if (this._sayi(k, "avatar", "omur") > 0) return { izin: false, neden: "dolu" };
    if (this._sayi(k, "avatar", ay) >= AVATAR_DENEME) return { izin: false, neden: "deneme" };
    if (this._sayi("i:avatar", "avatar", gun) >= fren) return { izin: false, neden: "gun" };
    this._hesap(k, t); this._say(k, "avatar", ay, 1); this._say("i:avatar", "avatar", gun, 1);
    return { izin: true, k, ay, gun, kalan: AVATAR_DENEME - this._sayi(k, "avatar", ay) };
  }
  // Avatar çıkmadı: deneme sayılmaz; masrafı olduysa günlük frende kalır
  avatarGeri(r, masraf) { if (r && r.izin && !r.plus) { this._say(r.k, "avatar", r.ay, -1); if (!masraf) this._say("i:avatar", "avatar", r.gun, -1); } return true; }
  // Aday seçiliyor: hak burada biter (aynı anda iki kişi için seçim yapılsa da biri geçer). Plus'ta sayılır, engellemez: Plus bitince yeni avatar açılmaz
  avatarSec(kim) {
    const k = this._coz(kim), t = Date.now(), d = this._durum(k, t);
    if (!d.plus && !d.sinirsiz && this._sayi(k, "avatar", "omur") > 0) return false;
    this._hesap(k, t); this._say(k, "avatar", "omur", 1); return true;
  }
  avatarSecGeri(kim) { this._say(this._coz(kim), "avatar", "omur", -1); return true; }
  // Üretim başarılı: kullanım olayı; kalan haklar istemciye
  // m (isteğe bağlı): { tur, gorsel, usd } → genel özetin tüketim sayacı; jeton, ayrılan haktan bulunur
  tamam(r, m) {
    const t = Date.now(); this._olay(r.k, r.tur, t); this._aktif(r.k, t);
    if (m) this._tuket(r.k, Object.assign({ adet: 1, jeton: r.tur !== "manken" || r.kaynak === "sinirsiz" ? 0 : r.parcalar ? r.parcalar.length : 1 }, m), t);
    return durumKisa(this._durum(r.k, t)); }
  // Tüketim sayacı: hatası özelliği bozmaz. usd null/tanımsız: maliyet ölçülemedi
  _tuket(kim, m, t) {
    try {
      this._q(`INSERT INTO tuketim (gun, kim, tur, adet, gorsel, jeton, usd, olcusuz) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (gun, kim, tur) DO UPDATE SET
        adet = adet + excluded.adet, gorsel = gorsel + excluded.gorsel, jeton = jeton + excluded.jeton, usd = usd + excluded.usd, olcusuz = olcusuz + excluded.olcusuz`,
        gunAnahtari(t), String(kim || "").startsWith("u:") ? kim : "", m.tur, m.adet || 0, m.gorsel || 0, m.jeton || 0, m.usd > 0 ? +m.usd : 0, m.usd == null ? 1 : 0);
    } catch (e) { hakHata(e); }
  }
  /* Dipbu AI: üye olmayanın günlük sınırı (yalnızca kötüye kullanıma karşı; sıradan kullanım yaklaşmaz). Üyenin sınırı UYE_MESAJ_GUN; ne: "mesaj" | "kur" | "soru".
     cihaz: bu cihaz, ip: aynı adres (mobil şebekede binlerce kişide ortak, bu yüzden yüksek), genel: bütün üye olmayanlar (fatura tavanı) */
  asistanSay(kim, ip, genel, ne) {
    const t = Date.now(), k = this._coz(kim), h = this._h(k), dur = this._durdu(k, t); if (dur) return { durdu: dur };
    if (k.startsWith("u:") && !h.sinirsiz) { const tur = "asistan_" + (ne || "soru"), g = "g:" + gunAnahtari(t); if (this._sayi(k, tur, g) >= UYE_MESAJ_GUN) return { dolu: MESAJ_DOLU }; this._say(k, tur, g, 1); return true; }
    if (k.startsWith("u:") || h.plus_bitis > t || h.jeton > 0 || h.sinirsiz) return true;
    const donem = "g:" + gunAnahtari(t), l = [["i:ai:" + ip, ASISTAN_GUN.ip], ["i:ai", genel]]; if (k.startsWith("c:")) l.push([k, ASISTAN_GUN.cihaz]);
    for (const [a, sinir] of l) { const x = this._bir("SELECT sayi FROM kullanim WHERE kim = ? AND tur = 'asistan' AND donem = ?", a, donem); if (x && x.sayi >= sinir) return false; }
    for (const [a] of l) this._q("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'asistan', ?, 1) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = sayi + 1", a, donem);
    return true;
  }
  // Hak harcamayan tüketim (avatar, asistan, sistem görseli) ve görsel çıkmadan harcanan maliyet
  tuket(kim, m) { this._tuket(this._coz(kim), m, Date.now()); return true; }
  // Üretim olmadı (hata ya da başkası aynı anda üretti): ayrılan hak geri
  geriVer(r) {
    if (!r || !r.izin || r.kaynak === "sinirsiz") return false;
    if (r.kaynak === "coklu") { (r.parcalar || []).forEach(y => this.geriVer(y)); return true; }
    if (r.kaynak.startsWith("d:")) this._q("UPDATE kullanim SET sayi = MAX(0, sayi - 1) WHERE kim = ? AND tur = ? AND donem = ?", r.k, r.tur, r.kaynak.slice(2));
    else this._q("UPDATE hesap SET " + (r.kaynak === "hediye" ? "hediye = hediye + 1" : "jeton = jeton + 1") + " WHERE kim = ?", r.k);
    return true;
  }
  olay(kim, ad, deger, kod) {
    const k = this._coz(kim), t = Date.now();
    if (ad === "aktif") { this._aktif(k, t); return true; }
    this._olay(k, ad, t, deger, kod); return true;
  }
  magazaTik(m) { this._q("INSERT INTO magaza_tik (gun, magaza, n) VALUES (?, ?, 1) ON CONFLICT (gun, magaza) DO UPDATE SET n = n + 1", gunAnahtari(Date.now()), m); return true; }

  // --- Kayıt ve davet ---
  // Giriş: hesap (silinmiş hesabın izi varsa geri bağlanır), cihaz bağlantısı, "kayit" olayı (yeni hesapta), davet kodu
  async kayit(uye, cihaz, kod, yeni, olusturma) {
    const t = Date.now(), iz = "x:" + (await sha256(uye)).slice(0, 40);
    let eski = this._bir("SELECT kim FROM hesap WHERE kim = ?", uye), geri = false;
    if (!eski && this._bir("SELECT kim FROM hesap WHERE kim = ?", iz)) { for (const tb of ["hesap", "satin", "kullanim"]) this._q("UPDATE " + tb + " SET kim = ? WHERE kim = ?", uye, iz); eski = { kim: uye }; geri = true; }
    const h = this._hesap(uye, t, olusturma); if (olusturma && olusturma < h.olusturma) this._q("UPDATE hesap SET olusturma = ? WHERE kim = ?", olusturma, uye);
    if (cihaz) this._bagla(cihaz, uye, t);
    if (yeni && !geri) this._olay(uye, "kayit", t);
    this._aktif(uye, t);
    const d = kod ? this._davet(uye, kod, t, cihaz) : null;
    return { hediye: d && d.ok ? d.hediye : 0, davet: d && !d.ok ? d.hata : "", durum: durumKisa(this._durum(uye, t)) };
  }
  // Influencer kuponunun jetonu: yönetimde yazılan sayı; sayısı yazılmadan açılmış eski kuponda DAVET_HEDIYE
  _kuponJeton(row) { return (row && row.jeton) || Math.max(0, parseInt(String(this.env.DAVET_HEDIYE ?? DAVET_HEDIYE), 10) || 0); }
  // Girişsiz cihaz: bağlantıya dokunduğu ya da kodu yazdığı ilk an (yalnız var olan influencer kuponu)
  davetIz(cihaz, kod) { kod = String(kod || "").trim().toUpperCase(); if (cihaz && this._bir("SELECT 1 x FROM kod WHERE kod = ? AND tur = 'davet'", kod)) this._q("INSERT OR IGNORE INTO davet_iz (cihaz, kod, t) VALUES (?, ?, ?)", cihaz, kod, Date.now()); }
  _davet(kim, kod, t, cihaz) {
    kod = String(kod || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,24}$/.test(kod)) return { hata: "Kupon geçersiz." };
    const row = this._bir("SELECT * FROM kod WHERE kod = ?", kod);
    if (!row) return { hata: "Bu kupon bulunamadı." };
    if (row.kapali) return { hata: "Bu kupon artık geçerli değil." };   // yönetimden durduruldu; daha önce kullananların hakkı durur
    if (row.tur === "hediye") return this._hediyeKod(kim, row, t);
    const h = this._hesap(kim, t);
    if (h.kod) return { hata: h.kod === kod ? "Bu kuponu zaten kullandın." : "Hesabında zaten bir influencer kuponu var (" + h.kod + "). Hediye kodu girebilirsin." };
    const hd = this._kuponJeton(row);
    const iz = cihaz && this._bir("SELECT t FROM davet_iz WHERE cihaz = ? AND kod = ?", cihaz, kod);   // komisyon: bağlantıyla geldiği an, yoksa kodu girdiği an
    this._q("UPDATE hesap SET kod = ?, kod_at = ?, kod_bas = ?, hediye = hediye + ? WHERE kim = ?", kod, t, iz ? Math.min(iz.t, t) : t, hd, kim);
    if (cihaz) this._q("DELETE FROM davet_iz WHERE cihaz = ?", cihaz);
    this._olay(kim, "davet", t, null, kod);
    return { ok: true, hediye: hd, kod };
  }
  // Hediye kodu: tek kullanımlık; kullanılınca kodun içindeki jeton hesaba eklenir (süresi dolmaz)
  _hediyeKod(kim, row, t) {
    if (row.kullanan) return { hata: row.kullanan === kim ? "Bu hediye kodunu zaten kullandın." : "Bu hediye kodu kullanılmış." };
    this._hesap(kim, t);
    const n = this._q("UPDATE kod SET kullanan = ?, kullanim_at = ? WHERE kod = ? AND kullanan IS NULL RETURNING kod", kim, t, row.kod);
    if (!n.length) return { hata: "Bu hediye kodu kullanılmış." };
    this._q("UPDATE hesap SET jeton = jeton + ? WHERE kim = ?", row.jeton || 0, kim);
    this._olay(kim, "hediye_kod", t, row.jeton || 0, null);
    return { ok: true, hediyeKod: true, jeton: row.jeton || 0, kod: row.kod };
  }
  davet(kim, kod, cihaz) { const t = Date.now(), r = this._davet(kim, kod, t, cihaz); return Object.assign(r, { durum: durumKisa(this._durum(kim, t)) }); }
  // Deneme kodu: sınırsız jeton (en çok TEST_EN_COK hesap/cihaz)
  sinirsizAc(kim) {
    const t = Date.now(); kim = this._coz(kim);
    const h = this._bir("SELECT sinirsiz FROM hesap WHERE kim = ?", kim);
    if (!(h && h.sinirsiz) && this._bir("SELECT COUNT(*) n FROM hesap WHERE sinirsiz = 1").n >= TEST_EN_COK) return { hata: "Bu kodun kullanım sınırı doldu." };
    this._hesap(kim, t); this._q("UPDATE hesap SET sinirsiz = 1 WHERE kim = ?", kim); this._olay(kim, "deneme_kod", t);
    return { ok: true, durum: durumKisa(this._durum(kim, t)) };
  }
  /* İnceleme kodu: 30 gün Dipbu Plus (farklı cihaz/hesap sayısı sınırlı). Girişteki kuralla aynı: Plus'ın INCELEME_ESIK_GUN'den
     çok süresi varsa dokunulmaz (gun: 0). Eskiden her kod girişinde bitiş "şimdi + 30 gün"e kayıyor, Plus'ın aylık dönemi
     (plusDonemSonu) değişip 100 jeton baştan başlıyordu (test@dipbu.app). Süresi bitmiş ya da 3 günden az kalmışsa yenilenir. */
  inceleme(kim, hesap) {
    const t = Date.now(); kim = this._coz(kim);
    if (this._h(kim).plus_bitis - t >= INCELEME_ESIK_GUN * GUN) return { ok: true, gun: 0, durum: durumKisa(this._durum(kim, t)) };
    const once = this._bir("SELECT 1 x FROM olay WHERE ad = 'inceleme' AND kim = ? LIMIT 1", kim);
    if (!once && !hesap && this._bir("SELECT COUNT(DISTINCT kim) n FROM olay WHERE ad = 'inceleme'").n >= INCELEME_EN_COK) return { hata: "Bu kodun kullanım sınırı doldu." };
    this._hesap(kim, t);
    this._q("UPDATE hesap SET plus_bitis = MAX(plus_bitis, ?), plus_urun = COALESCE(plus_urun, 'inceleme') WHERE kim = ?", t + INCELEME_GUN * GUN, kim);
    if (!once) this._olay(kim, "inceleme", t, null, null);
    return { ok: true, gun: INCELEME_GUN, durum: durumKisa(this._durum(kim, t)) };
  }
  /* Mağaza inceleme hesabının (INCELEME_EPOSTA) girişi: Plus yalnızca süresi bittiyse ya da INCELEME_ESIK_GUN'den az
     kaldıysa "şimdi + 30 gün"e çekilir, yoksa dokunulmaz (eşik inceleme() içinde; kodla girişte de aynı kural). */
  incelemeGiris(kim) {
    const r = this.inceleme(kim, true);
    // Hesap işaretlenir (v163): Mankende gör'de aksesuar değerlendirmesi yalnızca bu hesapta açık (manken.js aksIzin)
    try { const k = this._coz(kim); this._hesap(k, Date.now()); this._q("UPDATE hesap SET inceleme_hesap = 1 WHERE kim = ?", k); } catch (e) {}
    return r;
  }
  incelemeMi(kim) { const h = this._bir("SELECT inceleme_hesap FROM hesap WHERE kim = ?", this._coz(kim)); return !!(h && h.inceleme_hesap); }
  /* Hesap silinince: kimlik yerine özeti kalır (satın almalar, kalan jeton ve davet hakkı aynı Apple/Google hesabıyla
     yeniden girişte geri gelir; silip yeniden açarak davet hediyesi çoğaltılamaz). Cihaz bağı ve günlük izler silinir. */
  async hesapSil(uye) {
    const iz = "x:" + (await sha256(uye)).slice(0, 40);
    this._q("DELETE FROM hesap WHERE kim = ?", iz);
    this._q("UPDATE hesap SET eposta = NULL, ad = NULL, saglayici = NULL WHERE kim = ?", uye);   // silinen hesabın e-postası tutulmaz
    for (const tb of ["hesap", "satin", "kullanim"]) this._q("UPDATE " + tb + " SET kim = ? WHERE kim = ?", iz, uye);
    this._q("DELETE FROM cihaz WHERE kim = ?", uye); this._q("DELETE FROM aktif WHERE kim = ?", uye); this._q("UPDATE olay SET kim = NULL WHERE kim = ?", uye);
    this._tuketimAyir("kim = ?", uye);
    this._q("DELETE FROM hesap_gun WHERE kim = ?", uye); this._q("DELETE FROM geri WHERE kim = ?", uye);   // silinen hesap geri yüklenmez
    return true;
  }

  // --- Yönetim: üye kaydını geri yükleme (akış ve gerekçe: api/geri.js) ---
  // Günde bir (temizle): son yazılan hâlinden farklı olan üyeler yazılır; her üyenin 30 günden eski tek hâli başlangıç olarak kalır
  _yedekle(t) {
    this._q(`INSERT OR IGNORE INTO hesap_gun (kim, gun, t, jeton, hediye, plus_bitis, plus_urun) SELECT h.kim, ?, ?, h.jeton, h.hediye, h.plus_bitis, h.plus_urun FROM hesap h
      LEFT JOIN hesap_gun g ON g.kim = h.kim AND g.gun = (SELECT MAX(gun) FROM hesap_gun WHERE kim = h.kim)
      WHERE h.kim LIKE 'u:%' AND (g.kim IS NULL OR g.jeton <> h.jeton OR g.hediye <> h.hediye OR g.plus_bitis <> h.plus_bitis OR g.plus_urun IS NOT h.plus_urun)`, gunAnahtari(t), t);
    const sinir = gunAnahtari(t - 30 * GUN);
    this._q("DELETE FROM hesap_gun WHERE gun < ? AND EXISTS (SELECT 1 FROM hesap_gun y WHERE y.kim = hesap_gun.kim AND y.gun > hesap_gun.gun AND y.gun <= ?)", sinir, sinir);
    this._q("DELETE FROM geri WHERE t < ?", t - 30 * GUN); if (!this._ayar("yedek_bas")) this.ayarYaz("yedek_bas", gunAnahtari(t));
  }
  _hakHal(kim) { const h = this._h(kim); return { jeton: h.jeton, hediye: h.hediye, plus: h.plus_bitis || 0, urun: h.plus_urun || null }; }
  // Seçilen günün başındaki hâl + o andan sonra parası ödenen ve geri alınanlar. Satın alınan jeton geri yüklemeyle kaybolmaz, iade edilen geri gelmez
  _geriHedef(kim, gun) {
    const r = this._bir("SELECT * FROM hesap_gun WHERE kim = ? AND gun <= ? ORDER BY gun DESC LIMIT 1", kim, gun); if (!r) return null;
    const h = this._h(kim), s = this._q("SELECT s.urun, s.t, s.bitis, e.iade FROM satin s LEFT JOIN satin_ek e ON e.id = s.id WHERE s.kim = ?", kim), o = { jeton: r.jeton, hediye: r.hediye, plus: r.plus_bitis, urun: r.plus_urun || null }; let alim = 0, iade = 0;
    for (const x of s) {
      const u = URUN[x.urun]; if (!u) continue; const yeni = x.t > r.t, geri = !!x.iade || (u.tur === "jeton" && x.bitis > 0);
      if (geri) { if (!yeni && x.bitis > r.t) { iade++; if (u.tur === "jeton") o.jeton -= u.adet; else { o.plus = Math.min(o.plus, h.plus_bitis || 0); o.urun = h.plus_urun || null; } } continue; }
      if (!yeni) continue; alim++;
      if (u.tur === "jeton") o.jeton += u.adet; else if (x.bitis > o.plus) { o.plus = x.bitis; o.urun = x.urun; }
    }
    for (const k of this._q("SELECT jeton FROM kod WHERE kullanan = ? AND kullanim_at > ?", kim, r.t)) o.jeton += k.jeton || 0;
    if (h.kod && h.kod_at > r.t) o.hediye += this._kuponJeton(this._bir("SELECT jeton FROM kod WHERE kod = ?", h.kod));
    o.jeton = Math.max(0, o.jeton); return { o, alim, iade, kayit: r.gun };
  }
  async geriBak(no, gun, ne, sayim) {
    const kim = await this._numaradan(no); if (!kim) return { hata: "Üye bulunamadı; hesabını silmiş olabilir. Silinen hesap geri yüklenmez." };
    const t = Date.now(), h = this._h(kim); if (h.olusturma && h.olusturma > Date.parse(gun + "T00:00:00+03:00")) return { hata: "Üye bu tarihte henüz kayıtlı değildi." };
    const c = { onay: hex(crypto.getRandomValues(new Uint8Array(16))), ne, gun }, k = { onay: c.onay, t, kim, no, gun, ne };
    if (ne === "hak") {
      const x = this._geriHedef(kim, gun); if (!x) return { hata: "Bu tarihe ait jeton kaydı yok." + (this._ayar("yedek_bas") ? " Kayıtlar " + this._ayar("yedek_bas") + " gününde başladı." : " Kayıtlar yarın başlar.") };
      k.once = this._hakHal(kim); k.sonra = x.o; if (JSON.stringify(k.once) === JSON.stringify(x.o)) return { hata: "Üyenin jetonu ve Plus'ı o günkü ile aynı." };
      Object.assign(c, { simdi: k.once, olacak: x.o, alim: x.alim, iade: x.iade });
    } else { const s = await sayim(kim); if (!s) return { hata: "Üyenin favori kaydı yok." }; c.simdi = s; }
    this.ayarYaz("geri_onay", JSON.stringify(k)); return c;
  }
  // İkinci adım. Onay bir kez geçer; bakılan hâl o arada değiştiyse uygulanmaz
  geriOnay(onay) {
    let k = null; try { k = JSON.parse(this._ayar("geri_onay")); } catch (e) {} this.ayarYaz("geri_onay", "");
    if (!k || k.onay !== onay || Date.now() - k.t > 10 * 60e3) return { hata: "Onayın süresi doldu. Yeniden bak." };
    if (!this._bir("SELECT 1 x FROM hesap WHERE kim = ?", k.kim)) return { hata: "Üye hesabını silmiş." };
    if (k.ne === "veri") return k;
    if (JSON.stringify(this._hakHal(k.kim)) !== JSON.stringify(k.once)) return { hata: "Üyenin jetonu bu arada değişti. Yeniden bak." };
    this._hakYaz(k.kim, k.sonra); this.geriYaz(k, ""); return { ok: true, ne: "hak" };
  }
  _hakYaz(kim, o) { this._q("UPDATE hesap SET jeton = ?, hediye = ?, plus_bitis = ?, plus_urun = ? WHERE kim = ?", o.jeton, o.hediye, o.plus, o.urun, kim); }
  geriYaz(k, yer) {
    this._q("INSERT INTO geri (id, t, kim, no, gun, ne, once, sonra, yer) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", k.onay, Date.now(), k.kim, k.no, k.gun, k.ne, JSON.stringify(k.once || null), JSON.stringify(k.sonra || null), yer || "");
    this._islem("geri", (k.ne === "hak" ? "Jeton ve Plus" : "Favori, kombin ve sohbetler") + " " + k.gun + " başına döndü", k.no);
  }
  geriKayit(id) { const r = this._bir("SELECT * FROM geri WHERE id = ? AND alindi = 0", String(id)); return r || { hata: "Bu geri yükleme bulunamadı ya da zaten geri alındı." }; }
  geriAlHak(id) {
    const r = this.geriKayit(id); if (r.hata) return r;
    if (JSON.stringify(this._hakHal(r.kim)) !== r.sonra) return { hata: "Üyenin jetonu ya da Plus'ı o zamandan beri değişti. Jetonu Destek bölümünden düzelt." };
    this._hakYaz(r.kim, JSON.parse(r.once)); return this.geriBitti(r.id, r.no, "Geri yükleme geri alındı");
  }
  geriBitti(id, no, yazi) { this._q("UPDATE geri SET alindi = 1 WHERE id = ?", id); this._islem("geri", yazi, no); return { ok: true }; }

  // Tüketim satırlarını kişiden ayırır: gün ve tür toplamına (kim = "") eklenir, kişinin satırı silinir
  _tuketimAyir(sart, ...b) {
    this._q(`INSERT INTO tuketim (gun, kim, tur, adet, gorsel, jeton, usd, olcusuz) SELECT gun, '', tur, SUM(adet), SUM(gorsel), SUM(jeton), SUM(usd), SUM(olcusuz) FROM tuketim WHERE kim <> '' AND ${sart} GROUP BY gun, tur
      ON CONFLICT (gun, kim, tur) DO UPDATE SET adet = adet + excluded.adet, gorsel = gorsel + excluded.gorsel, jeton = jeton + excluded.jeton, usd = usd + excluded.usd, olcusuz = olcusuz + excluded.olcusuz`, ...b);
    this._q("DELETE FROM tuketim WHERE kim <> '' AND " + sart, ...b);
  }

  // --- Yönetim: üye listesi (e-posta, ad ve giriş yolu Uye nesnesinden kopyalanır: girişte, eksikse yönetim listesi açılınca) ---
  epostaKim(eposta) { const e = String(eposta || "").trim().toLowerCase(); return e ? this._q("SELECT kim FROM hesap WHERE uye = 1 AND kim LIKE 'u:%' AND lower(eposta) = ?", e).map(r => r.kim) : []; }   // aynı adresle Google ve Apple ayrı hesap olabilir
  bilgiYaz(kim, eposta, ad, saglayici) {
    this._q("UPDATE hesap SET eposta = ?, ad = ?, saglayici = ? WHERE kim = ?", String(eposta || "").slice(0, 120), String(ad || "").slice(0, 60), String(saglayici || "").slice(0, 10), kim);
    return true;
  }
  uyeListe() {
    const t = Date.now();
    return this._q("SELECT kim, eposta, ad, saglayici, olusturma, son, kod, plus_bitis, jeton, hediye, sinirsiz, inceleme_hesap FROM hesap WHERE uye = 1 AND kim LIKE 'u:%' ORDER BY olusturma DESC")
      .map(r => Object.assign(r, { plus: r.plus_bitis > t }));
  }

  // --- Satın alma (mağazada doğrulandıktan sonra; aynı işlem iki kez sayılmaz) ---
  _satinEk(s) {
    try { this._q("INSERT INTO satin_ek (id, ortam, ucretsiz, iade) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET ortam = COALESCE(excluded.ortam, ortam), ucretsiz = MAX(ucretsiz, excluded.ucretsiz), iade = excluded.iade", s.id, s.ortam || null, s.ucretsiz ? 1 : 0, s.iade ? 1 : 0); } catch (e) { hakHata(e); }
  }
  /* Bir abonelik aynı anda tek Dipbu hesabında açıktır; mağazadaki asıl kimliğiyle (satin.asil) izlenir. Aynı Apple/Google hesabıyla başka
     bir Dipbu hesabına geçen üye takılıp kalmasın diye abonelik iki yolla yeni hesaba taşınır, eskisinde kapanır:
       "geri"  üye "Satın alımları geri yükle"ye dokundu. sor: önce sorulur (baska), taşınmaz.
       "satin" yeni bir satın alma. Mağaza bildirimi uygulamadan önce gelip aboneliğin eski hesabına yazmış olabilir (satin_ek.bildirim).
     Kendiliğinden gelen yenileme aboneliği taşımaz, bağlı olduğu hesaba yazılır. "bildirim": mağazadan gelen haber. */
  satinUygula(kim, s, o) {
    kim = this._coz(kim);   // çıkış yapmış cihaz hesaba bağlı kalır: alım o hesaba yazılır (uygulama "hesabına yazıldı, giriş yap" der)
    const t = Date.now(), u = URUN[s.urun], yol = (o && o.yol) || "satin"; if (!u) return { hata: "Bilinmeyen ürün." };
    let var_ = this._bir("SELECT s.kim, e.bildirim FROM satin s LEFT JOIN satin_ek e ON e.id = s.id WHERE s.id = ?", s.id);
    const sahip = var_ ? var_.kim : u.tur === "plus" ? this.satinHesabi(s.asil || s.id, s.onceki) : "";
    if (sahip && sahip !== kim) {
      const cihazda = sahip.startsWith("c:"), surer = u.tur === "plus" && !s.iade && s.bitis > t, yeniAlim = yol === "satin" && s.yeniAlim && (!var_ || var_.bildirim);
      if (u.tur === "plus" && yol === "geri" && !cihazda && !surer) return { hata: "Aboneliğinin süresi bitmiş. Yeniden Plus'a geçebilirsin.", bitti: true };
      if (u.tur !== "plus" || (!cihazda && !surer)) return { hata: cihazda ? "Bu satın alma başka bir cihaza bağlı." : "Bu satın alma başka bir Dipbu hesabına bağlı; o hesapla giriş yap." };
      // Girişsiz alınmış abonelik (cihaza bağlı) aynı mağaza hesabıyla geri yüklenince yeni cihaza ya da hesaba kendiliğinden geçer
      if (!cihazda && !yeniAlim) {
        if (!var_) this.satinUygula(sahip, s, { yol: "bildirim" });
        if (!kim.startsWith("u:") || (o && o.girissiz)) return { hata: "Aboneliğin bir Dipbu hesabına bağlı. Giriş yapıp yeniden dene." };
        if (yol !== "geri" || (o && o.sor)) return { hata: "Dipbu Plus başka bir Dipbu hesabında açık. Bu hesaba taşımak için “Satın alımları geri yükle”ye dokun.", baska: true, hesap: this._gizliEposta(sahip) };
      }
      this._plusTasi(s.asil || s.id, s.onceki || s.id, kim, t);
      if (var_) var_ = { kim };
    }
    if (s.iade) {   // iade ya da iptal: Plus biter, jeton geri alınır
      /* Mağaza aynı iadeyi birden çok kez bildirebilir, geri yükleme de onu yeniden getirir: bir kez işlenir. Yoksa her tekrarda jeton yeniden
         düşer, eski bir aboneliğin iadesi sonradan alınan Plus'ı da bitirirdi. Jetonda satin.bitis yalnızca iadede dolar (eski kayıtlar için de geçerli). */
      const once = var_ && this._bir("SELECT s.bitis, e.iade FROM satin s LEFT JOIN satin_ek e ON e.id = s.id WHERE s.id = ?", s.id);
      if (once && (u.tur === "jeton" ? once.bitis > 0 : once.iade)) this._satinEk(s);
      else if (var_) { this._satinEk(s); this._q("UPDATE satin SET bitis = ? WHERE id = ?", t, s.id); if (u.tur === "plus") this._plusKalan(kim, t); else this._q("UPDATE hesap SET jeton = MAX(0, jeton - ?) WHERE kim = ?", u.adet, kim); this._olay(kim, "iade", t, s.tutar || this._satisFiyati(s)); }
      return { ok: true, durum: durumKisa(this._durum(kim, t)) };
    }
    if (var_ && s.platform === "android") {
      const k = this._bir("SELECT s.bitis, e.iade FROM satin s LEFT JOIN satin_ek e ON e.id = s.id WHERE s.id = ?", s.id);
      if (k && k.iade) return { ok: true, durum: durumKisa(this._durum(kim, t)) };   // Google, iade edilmiş siparişi abonelik sorgusunda iade diye yazmaz: işlenmiş iade geri açılmaz
      // Ödeme beklerken Google bitişi uzatır (aynı sipariş): bu dönemde harcanan jeton uzayan döneme geçer, yeniden 100 jeton açılmaz
      if (u.tur === "plus" && s.bitis > k.bitis) { const h = this._h(kim); if (h.plus_bitis && s.bitis > h.plus_bitis) this._kullanimTasi(kim, h.plus_bitis, kim, s.bitis, t); this._q("UPDATE satin SET bitis = ? WHERE id = ?", s.bitis, s.id); }
    }
    this._hesap(kim, t);
    if (!var_) {
      this._q("INSERT INTO satin (id, kim, urun, platform, asil, tutar, para, t, bitis) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", s.id, kim, s.urun, s.platform || "", s.asil || s.id, s.tutar || this._satisFiyati(s), s.para || "TRY", t, s.bitis || 0);
      if (u.tur === "jeton") this._q("UPDATE hesap SET jeton = jeton + ? WHERE kim = ?", u.adet, kim);
      else if (s.onceki) {   // Google'da paket değişti: eski paket burada biter; bu dönemde harcanan jeton yeni döneme geçer (paket değiştirdikçe 100 jeton açılmasın)
        const h = this._h(kim); if (h.plus_bitis > t && s.bitis > t) this._kullanimTasi(kim, h.plus_bitis, kim, s.bitis, t);
        this._q("UPDATE satin SET bitis = MIN(bitis, ?) WHERE asil = ?", t, s.onceki); this._plusKalan(kim, t);
      }
      this._olay(kim, "satin_alma", t, s.tutar || this._satisFiyati(s));
    }
    this._satinEk(s);
    // Bildirimle yazılan yeni alım, uygulama da bildirene kadar kesin sahipli sayılmaz
    if (yol !== "bildirim") this._q("UPDATE satin_ek SET bildirim = 0 WHERE id = ?", s.id); else if (!var_ && s.yeniAlim) this._q("UPDATE satin_ek SET bildirim = 1 WHERE id = ?", s.id);
    // Eski dönemin yeniden bildirilmesi paket adını geri çevirmez (aylıktan yıllığa geçmiş üye)
    if (u.tur === "plus" && s.bitis > t) this._q("UPDATE hesap SET plus_urun = CASE WHEN ? OR ? >= plus_bitis THEN ? ELSE plus_urun END, plus_bitis = MAX(plus_bitis, ?) WHERE kim = ?", var_ ? 0 : 1, s.bitis, s.urun, s.bitis, kim);
    return { ok: true, yeni: !var_, durum: durumKisa(this._durum(kim, t)) };
  }
  /* Aboneliği başka hesaba taşı: kayıtları geçer, eski hesapta Plus biter. Bu dönemde harcanan aylık jeton da geçer; yoksa hesap değiştirdikçe
     100 jeton yeniden açılırdı. Eski hesabın hediye/inceleme Plus'ına ve satın aldığı jetona dokunulmaz. */
  _plusTasi(asil, onceki, yeni, t) {
    const eskiler = this._q("SELECT DISTINCT kim FROM satin WHERE (asil IN (?, ?) OR id IN (?, ?)) AND kim <> ?", asil, onceki, asil, onceki, yeni).map(r => r.kim);
    this._hesap(yeni, t);
    this._q("UPDATE satin SET kim = ? WHERE asil IN (?, ?) OR id IN (?, ?)", yeni, asil, onceki, asil, onceki);
    for (const eski of eskiler) {
      const h = this._h(eski); if (h.plus_bitis > t) this._kullanimTasi(eski, h.plus_bitis, yeni, h.plus_bitis, t);
      if (!URUN[h.plus_urun]) continue;
      const bitis = this._plusKalan(eski, 0);
      this._q("UPDATE hesap_gun SET plus_bitis = MIN(plus_bitis, ?) WHERE kim = ? AND plus_urun LIKE 'plus%'", bitis, eski);   // günlük yedekten geri yüklenince de açılmaz
    }
    if (eskiler.some(k => !k.startsWith("c:"))) this._islem("plus", "Abonelik, üyenin isteğiyle başka Dipbu hesabına taşındı");
  }
  _kullanimTasi(eski, eskiBitis, yeni, yeniBitis, t) {
    for (const r of this._q("SELECT tur, sayi FROM kullanim WHERE kim = ? AND donem = ?", eski, "p:" + plusDonemSonu(eskiBitis, t)))
      this._q("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, ?, ?, ?) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = MAX(sayi, excluded.sayi)", yeni, r.tur, "p:" + plusDonemSonu(yeniBitis, t), r.sayi);
  }
  /* Biten ya da taşınan abonelikten sonra hesabın Plus'ı: iade edilmemiş öteki alımlarının en geç biteni (yoksa bos). Hediye ve inceleme Plus'ına dokunulmaz. */
  _plusKalan(kim, bos) {
    const h = this._h(kim); if (!URUN[h.plus_urun]) return h.plus_bitis;
    const k = this._bir("SELECT s.bitis b, s.urun FROM satin s LEFT JOIN satin_ek e ON e.id = s.id WHERE s.kim = ? AND s.urun LIKE 'plus%' AND COALESCE(e.iade, 0) = 0 ORDER BY s.bitis DESC LIMIT 1", kim);
    const bitis = Math.min(h.plus_bitis, Math.max(bos, (k && k.b) || 0));
    this._q("UPDATE hesap SET plus_bitis = ?, plus_urun = ? WHERE kim = ?", bitis, k && k.b > bos ? k.urun : h.plus_urun, kim); return bitis;
  }
  // "bahadir@ornek.com" → "b•••@ornek.com": üye kendi eski hesabını tanısın, adresin tamamı görünmesin
  _gizliEposta(kim) { const e = String(this._h(kim).eposta || ""), i = e.indexOf("@"); return i > 0 ? e[0] + "•••" + e.slice(i) : ""; }
  // Mağaza bildirimi: işlemin asıl kimliğinden hesabı bul
  // onceki: Google paket değişince yeni belirteç verir, eskisini linkedPurchaseToken ile bildirir
  // Google'a sorulacak abonelikler: bitişi gelen ve sırası gelenler (kim verilirse yalnız onunkiler)
  googleSorulacak(t, kim) {
    return this._q(`SELECT s.asil, s.urun, MAX(s.bitis) bitis FROM satin s LEFT JOIN google_bak g ON g.asil = s.asil WHERE s.platform = 'android' AND s.urun LIKE 'plus%' ${kim ? "AND s.kim = ?" : ""}
      GROUP BY s.asil HAVING MAX(s.bitis) > ? AND MAX(s.bitis) <= ? AND COALESCE(MAX(g.sonra), 0) <= ? ORDER BY MAX(s.bitis) DESC LIMIT 40`, ...(kim ? [this._coz(kim)] : []), t - 100 * GUN, t, t).map(r => ({ asil: r.asil, urun: r.urun, bitis: r.bitis }));
  }
  googleSoruldu(asil, sonra) { this._q("INSERT OR REPLACE INTO google_bak (asil, sonra) VALUES (?, ?)", asil, sonra); }
  // Google'ın iade listesindeki siparişlerden bizde olup iadesi işlenmemişler; işlenen sayısı
  googleIadeYaz(liste) {
    const no = JSON.stringify(liste), l = this._q("SELECT s.id, s.kim, s.urun, s.asil FROM satin s LEFT JOIN satin_ek e ON e.id = s.id WHERE s.platform = 'android' AND COALESCE(e.iade, 0) = 0 AND s.id IN (SELECT value FROM json_each(?))", no);
    for (const r of l) this.satinUygula(r.kim, { id: r.id, asil: r.asil, urun: r.urun, platform: "android", iade: true }, { yol: "bildirim" }); return l.length;
  }
  // Google'ın siparişte bildirdiği net tutar (api/google-satis.js googleNet): son 30 günün gerçek, TL, iadesiz satışlarından henüz okunmayanlar
  googleNetSorulacak(t) {
    return this._q("SELECT s.id, s.tutar FROM satin s JOIN satin_ek e ON e.id = s.id WHERE s.platform = 'android' AND s.id LIKE 'GPA.%' AND s.para = 'TRY' AND s.tutar > 0 AND s.t > ? AND e.ortam = 'canli' AND e.iade = 0 AND e.ucretsiz = 0 AND e.net IS NULL AND e.net_sonra <= ? ORDER BY e.net_sonra, s.t LIMIT 20", t - 30 * GUN, t);
  }
  googleNetYaz(id, net, sonra) { if (net > 0) this._q("UPDATE satin_ek SET net = ? WHERE id = ?", net, id); else this._q("UPDATE satin_ek SET net_sonra = ? WHERE id = ?", sonra, id); }
  satinHesabi(asil, onceki) { const r = this._bir("SELECT kim FROM satin WHERE asil = ? OR id = ? ORDER BY t DESC LIMIT 1", asil, asil); return r ? r.kim : onceki ? this.satinHesabi(onceki) : ""; }

  // --- Yönetim ---
  _islem(tur, ayrinti, no) { this._q("INSERT INTO islem (t, tur, no, ayrinti) VALUES (?, ?, ?, ?)", Date.now(), tur, no || null, String(ayrinti || "").slice(0, 160)); }
  // --- Plus ve jeton fiyatları ---
  _fiyatSimdi(urun) { return this._bir("SELECT normal, fiyat, bas, bitis FROM fiyat WHERE urun = ? ORDER BY bas DESC, rowid DESC LIMIT 1", urun) || (f => ({ normal: f, fiyat: f, bas: 0, bitis: 0 }))(this._json("fiyat_ilk")[urun] || URUN[urun].fiyat); }
  // Mağaza tutarı bildirmediyse (Google tek seferlik ürün): o mağazada son okunan fiyat, yoksa yürürlükteki
  _satisFiyati(s) { return (s.platform !== "ios" && this._fiyatlarda(s.urun).google) || this._fiyatSimdi(s.urun).fiyat; }
  _json(ad) { try { return JSON.parse(this._ayar(ad) || "{}") || {}; } catch (e) { return {}; } }
  // Uygulamaya giden: fiyat; süren indirimde eski fiyat ve tarihleri
  _fiyatlar(t) {
    const o = {};
    for (const u of Object.keys(URUN)) { const f = this._fiyatSimdi(u); o[u] = f.normal > f.fiyat && f.bitis > t ? { fiyat: f.fiyat, eski: f.normal, bas: f.bas, bitis: f.bitis } : { fiyat: f.fiyat }; }
    return o;
  }
  // İndirimde esas alınacak fiyat: son INDIRIM_ESAS günde uygulanan en düşük. Kayıt o kadar eskiye gitmiyorsa indirim yapılamaz (hazir: ne zaman yapılabilir)
  _fiyatEsas(urun, t) {
    const l = this._q("SELECT fiyat, bas FROM fiyat WHERE urun = ? ORDER BY bas, rowid", urun), sinir = t - INDIRIM_ESAS * GUN;
    if (!l.length) return { dusuk: null, hazir: 0 };
    return { dusuk: Math.min(...l.filter((r, i) => i === l.length - 1 || l[i + 1].bas > sinir).map(r => r.fiyat)), hazir: l[0].bas + INDIRIM_ESAS * GUN };
  }
  _bekleyen() { return this._json("fiyat_bekleyen"); }
  // Yürürlüğe giren fiyat. Satış başlamadan değişen fiyat kimseye uygulanmamıştır: 10 gün sayımını başlatmaz, yalnızca başlangıç fiyatı olur
  _fiyatEkle(urun, y, t) {
    if (this._fiyatSimdi(urun).bas) this._q("INSERT INTO fiyat (urun, normal, fiyat, bas, bitis) VALUES (?, ?, ?, ?, ?)", urun, y.normal, y.fiyat, t, y.bitis || 0);
    else this.ayarYaz("fiyat_ilk", JSON.stringify(Object.assign(this._json("fiyat_ilk"), { [urun]: y.fiyat })));
  }
  // --- Mağazadan okunan fiyat (api/magaza-fiyat.js) ---
  fiyatUrunleri() { return Object.keys(URUN); }
  fiyatMagazaDurum(ad) { return this._json(ad === "google" ? "fiyat_google" : "fiyat_magaza"); }
  fiyatBekliyor(urun) { return !!this._bekleyen()[urun]; }
  _fiyatMagazaYaz(ad, m) { this.ayarYaz(ad === "google" ? "fiyat_google" : "fiyat_magaza", JSON.stringify(m)); }
  fiyatBakilsin(ad) { const m = this.fiyatMagazaDurum(ad); return !m.t || !!m.hata || Object.values(m.urun || {}).some(u => u.aday) || Object.values(this._bekleyen()).some(b => ((b.gonder || {})[ad] || {}).durum === "gitti"); }
  fiyatOkunamadi(ad, neden) { this._fiyatMagazaYaz(ad, Object.assign(this.fiyatMagazaDurum(ad), { hata: String(neden).slice(0, 200), hataAt: Date.now() })); }
  // Fiyatı defterdekinden farklı ürünler: { urun: mağazadaki fiyat }
  fiyatFarkli(ad) { return Object.fromEntries(Object.entries(this.fiyatMagazaDurum(ad).urun || {}).filter(([u, x]) => URUN[u] && x.fiyat !== this._fiyatSimdi(u).fiyat).map(([u, x]) => [u, x.fiyat])); }
  /* o: { urun: { fiyat, sonraki } }. Defter App Store'u izler: bekleyen fiyat orada görününce yürürlüğe girer, kayıt ürünün satıldığı bütün mağazalarda
     görününce kapanır. Google Play'in farklı fiyatı deftere geçmez, yönetimde fark olarak görünür. App Store'da bizden habersiz değişen fiyat, en az 10 dakika arayla
     iki okumada aynıysa deftere geçer: tek bir eski ya da hatalı cevap kaydı bozmaz. */
  fiyatOkundu(ad, o, bas) {
    const t = Date.now(), m = this.fiyatMagazaDurum(ad), b = this._bekleyen(), U = {}; if (m.t && bas < m.t) return;
    for (const urun of Object.keys(URUN)) {
      const x = o[urun], e = (m.urun || {})[urun] || {}; if (!x) continue;
      const k = U[urun] = { fiyat: x.fiyat, sonraki: x.sonraki || null, dis: e.dis && t - e.dis.t < 7 * GUN ? e.dis : null }; if (!(x.fiyat > 0)) continue;
      const f = this._fiyatSimdi(urun), y = b[urun];
      if (y && y.fiyat === x.fiyat && y.gonder) delete y.gonder[ad];
      if (ad !== "apple") continue;
      if (y && y.fiyat === x.fiyat) { if (!y.uygulandi) { this._fiyatUygula(urun, y, t); y.uygulandi = true; } continue; }
      if (x.fiyat === f.fiyat) continue;
      k.aday = e.aday && e.aday.fiyat === x.fiyat ? e.aday : { fiyat: x.fiyat, t }; if (t - k.aday.t < 6e5) continue;
      delete k.aday; k.dis = { eski: f.fiyat, yeni: x.fiyat, t }; this._fiyatEkle(urun, { normal: x.fiyat, fiyat: x.fiyat }, t);
      this._islem("fiyat", URUN[urun].ad + ": " + tlYaz(f.fiyat) + " → " + tlYaz(x.fiyat) + " (App Store Connect'te değiştirilmiş)");
    }
    this._fiyatMagazaYaz(ad, { t: bas, urun: U, hata: "" });
    for (const urun in b) if (b[urun].uygulandi && Object.values(this._fiyatlarda(urun)).every(n => n === b[urun].fiyat)) delete b[urun];
    this.ayarYaz("fiyat_bekleyen", JSON.stringify(b));
  }
  // Ürünün satıldığı mağazalarda son okunan fiyat: { apple, google }
  _fiyatlarda(urun) { const o = {}; for (const ad of ["apple", "google"]) { const x = (this.fiyatMagazaDurum(ad).urun || {})[urun]; if (x && x.fiyat > 0) o[ad] = x.fiyat; } return o; }
  _fiyatUygula(urun, y, t) {
    const f = this._fiyatSimdi(urun), z = this._fiyatDenetle(urun, y, t) ? { normal: y.fiyat, fiyat: y.fiyat, bitis: 0 } : y;   // bu arada kuralı bozulan indirim, indirim olarak yazılmaz
    this._fiyatEkle(urun, z, t); this._islem("fiyat", URUN[urun].ad + ": " + tlYaz(f.fiyat) + " → " + this._fiyatYazi(z));
  }
  _fiyatYazi(y) { return tlYaz(y.fiyat) + (y.normal > y.fiyat ? " (" + tlYaz(y.normal) + " yerine, " + gunAnahtari(y.bitis) + " sonuna kadar)" : ""); }
  // Sonucu belli olmayan gönderim varken yenisi yapılmaz; bir saatte mağazada görünmediyse yeniden denenebilir
  _fiyatYolda(y, t) { return Object.values((y && y.gonder) || {}).some(g => g.durum === "gitti" && t - g.t < 36e5); }
  // Son onay: ekranda görülen eski ve yeni fiyat hâlâ geçerliyse gönderim kilitlenir
  // M: { apple: { eski, fiyat, sonraki }, google: … } (eski: ekranda görülen, fiyat: az önce okunan). Döner: hangi mağazalara yazılacağı
  fiyatGonderBasla({ urun, fiyat, M }) {
    const t = Date.now(), b = this._bekleyen(), y = b[urun]; if (!y) return M.apple && M.apple.fiyat === fiyat && this._fiyatSimdi(urun).fiyat === fiyat ? { ok: true, uygulandi: true } : { hata: "Bekleyen fiyat yok." };
    if (this._fiyatYolda(y, t)) return { hata: "Bu fiyat gönderildi, mağazada görünmesi bekleniyor." };
    const git = Object.keys(M).filter(ad => M[ad].fiyat !== fiyat);
    if (y.fiyat !== fiyat || git.some(ad => M[ad].fiyat !== (M[ad].eski === undefined ? null : M[ad].eski))) return { hata: "Fiyat bu arada değişti. Sayfayı yenile, yeni değerlere bakıp yeniden onayla." };
    if (git.some(ad => M[ad].sonraki)) return { hata: "App Store'da ileri tarihli bir fiyat değişikliği var. Önce onu App Store Connect'te kaldır." };
    const h = y.uygulandi ? (y.normal > y.fiyat && y.bitis <= t ? "İndirimin süresi doldu. Vazgeçip yeni fiyat kaydet." : "") : this._fiyatDenetle(urun, y, t) || this._fiyatAyni(urun, y); if (h) return { hata: h };
    y.gonder = {}; for (const ad of git) y.gonder[ad] = { durum: "gitti", t }; this.ayarYaz("fiyat_bekleyen", JSON.stringify(b));
    if (git.length) this._islem("fiyat", URUN[urun].ad + ": " + this._fiyatYazi(y) + " gönderildi (" + git.map(ad => MAGAZA_AD[ad]).join(", ") + ")"); return { ok: true, git };
  }
  fiyatGonderHata(urun, ad, neden) { const b = this._bekleyen(), y = b[urun]; if (!y) return; (y.gonder = y.gonder || {})[ad] = { durum: "hata", t: Date.now(), neden: String(neden).slice(0, 200) }; this.ayarYaz("fiyat_bekleyen", JSON.stringify(b)); this._islem("fiyat", URUN[urun].ad + ": " + MAGAZA_AD[ad] + " " + tlYaz(y.fiyat) + " fiyatını almadı"); }
  // Yürürlükteki fiyatı, farklı kalan mağazaya da göndermek için kayıt açar
  fiyatEsle(urun) {
    const b = this._bekleyen(), f = this._fiyatSimdi(urun), l = this._fiyatlarda(urun); if (b[urun] || l.apple !== f.fiyat || Object.values(l).every(n => n === f.fiyat)) return;
    b[urun] = { normal: f.bitis > Date.now() ? f.normal : f.fiyat, fiyat: f.fiyat, bitis: f.bitis > Date.now() ? f.bitis : 0, t: Date.now(), uygulandi: true }; this.ayarYaz("fiyat_bekleyen", JSON.stringify(b));
  }
  // İndirim, mağazadaki gerçek fiyat defterdekiyle aynıyken yapılabilir
  _fiyatAyni(urun, y) {
    if (!(y.normal > y.fiyat)) return ""; const f = this._fiyatSimdi(urun).fiyat, l = this._fiyatlarda(urun);
    if (l.apple && l.apple !== f) return "App Store'daki fiyat " + tlYaz(l.apple) + ". Buraya işlenince (en geç bir saat) indirim yapılabilir.";
    return l.google && l.google !== f ? "Google Play'deki fiyat " + tlYaz(l.google) + ". İndirimden önce iki mağazada fiyat aynı olmalı." : "";
  }
  _fiyatDenetle(urun, y, t) {
    if (!(y.normal > y.fiyat)) return "";
    const e = this._fiyatEsas(urun, t);
    if (!e.hazir) return "İndirim için önce bu ürünün satışa çıktığını kaydet; fiyat en az " + INDIRIM_ESAS + " gün uygulanmış olmalı.";
    if (e.hazir > t) return "İndirim için fiyat en az " + INDIRIM_ESAS + " gün uygulanmış olmalı.";
    if (y.normal !== e.dusuk) return "Gerçek fiyat " + tlYaz(e.dusuk) + " olmalı: son " + INDIRIM_ESAS + " günde uygulanan en düşük fiyat bu.";
    if (!(y.bitis > t)) return "İndirimin bitiş günü bugünden önce olamaz.";
    if (y.bitis > t + (INDIRIM_EN_COK + 1) * GUN) return "İndirim en çok " + INDIRIM_EN_COK + " gün sürebilir.";
    return "";
  }
  /* islem: basla (şimdiki fiyat bugün satışta) · kaydet { normal, fiyat, bitis: "YYYY-AA-GG" } · uygula (mağazada değiştirildi) · vazgec
     magaza: mağazadan az önce okunan fiyat (anahtar varsa api/magaza-fiyat.js verir) */
  fiyatYaz(g) {
    const urun = String((g && g.urun) || ""), t = Date.now(); if (!Object.hasOwn(URUN, urun)) return { hata: "Bilinmeyen ürün." };
    const ad = URUN[urun].ad, b = this._bekleyen(), f = this._fiyatSimdi(urun), sakla = () => this.ayarYaz("fiyat_bekleyen", JSON.stringify(b));
    if (g.islem === "basla") { if (f.bas) return { hata: "Satış başlangıcı zaten kayıtlı." }; if (g.magaza > 0) f.normal = f.fiyat = g.magaza;
      this._q("INSERT INTO fiyat (urun, normal, fiyat, bas, bitis) VALUES (?, ?, ?, ?, 0)", urun, f.normal, f.fiyat, t); this._islem("fiyat", ad + ": " + tlYaz(f.fiyat) + " ile satışta"); return { ok: true }; }
    if (g.islem === "kaydet") {
      const uygun = n => typeof n === "number" && n >= 1 && n <= 50000 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
      if (!uygun(g.normal) || !uygun(g.fiyat)) return { hata: "Fiyat 1 ile 50.000 TL arasında, en çok iki kuruş haneli olmalı." };
      if (g.fiyat > g.normal) return { hata: "Son fiyat gerçek fiyattan yüksek olamaz." };
      const y = { normal: g.normal, fiyat: g.fiyat, bitis: 0, t };
      if (y.normal > y.fiyat) y.bitis = /^\d{4}-\d{2}-\d{2}$/.test(g.bitis || "") ? Date.parse(g.bitis + "T23:59:59+03:00") || 0 : 0;
      if (y.normal > y.fiyat && !y.bitis) return { hata: "İndirimin biteceği günü seç." };
      if (this._fiyatYolda(b[urun], t)) return { hata: "Gönderilen fiyat App Store'da doğrulanıyor. Bitince yenisi kaydedilebilir." };
      const h = this._fiyatDenetle(urun, y, t) || (g.magaza !== undefined ? this._fiyatAyni(urun, y) : ""); if (h) return { hata: h };
      if (y.fiyat === f.fiyat && y.normal === f.normal) return { hata: "Fiyat zaten bu." };
      b[urun] = y; sakla(); this._islem("fiyat", ad + ": " + this._fiyatYazi(y) + " kaydedildi, mağaza bekleniyor"); return { ok: true };
    }
    const y = b[urun]; if (!y) return { hata: "Bekleyen fiyat yok." };
    if (g.islem === "vazgec") { if (this._fiyatYolda(y, t)) return { hata: "Fiyat App Store'a gönderildi, vazgeçilemez." }; delete b[urun]; sakla(); this._islem("fiyat", ad + ": " + tlYaz(y.fiyat) + " kaydından vazgeçildi"); return { ok: true }; }
    if (g.islem !== "uygula") return { hata: "Bilinmeyen işlem." };
    if (y.uygulandi) return { hata: "Google Play'de henüz görünmüyor." };
    if (g.magaza !== undefined) return { hata: "App Store'da fiyat hâlâ " + (g.magaza > 0 ? tlYaz(g.magaza) : "yok") + "." };   // aynı olsaydı okuma uygulamıştı
    const h = this._fiyatDenetle(urun, y, t); if (h) return { hata: h };
    this._fiyatUygula(urun, y, t); delete b[urun]; sakla(); return { ok: true };
  }
  _fiyatOzet(satis, t) {
    const b = this._bekleyen(), m = this.fiyatMagazaDurum("apple").urun || {}, go = this.fiyatMagazaDurum("google").urun || {};
    return Object.entries(URUN).map(([urun, u]) => {
      const s = satis.filter(x => x.urun === urun && x.ios && x.para === "TRY" && x.tutar && !x.ucretsiz).sort((x, y) => y.t - x.t)[0];
      return Object.assign({ urun, ad: u.ad, plus: u.tur === "plus" }, this._fiyatSimdi(urun), { esas: this._fiyatEsas(urun, t), bekleyen: b[urun] || null, magaza: m[urun] || null, google: go[urun] || null, apple: s ? { tutar: s.tutar, t: s.t, test: s.test } : null });
    });
  }
  // Ödeme ekranı anahtarı (yönetimden)
  odemeYaz(acik) { const v = this.ayarYaz("odeme", acik ? "1" : "0") === "1"; this._islem("odeme", v ? "Açıldı" : "Kapatıldı"); return v; }
  // Telefon uygulaması siteden güncellensin mi (mobile/acilis.js okur). Kapalıyken bütün telefonlar sonraki açılışta paketteki koda döner
  uygulamaYaz(acik) { const k = this.ayarYaz("uygKapali", acik ? "0" : "1") === "1"; this._islem("uygulama", k ? "Siteden güncelleme kapatıldı" : "Siteden güncelleme açıldı"); return !k; }
  /* Üye numarası: hesap kimliğinin (Apple/Google numarası) geri çevrilemeyen özeti. Sayfaya kimlik yerine bu verilir. */
  async numaraVer(liste) { for (const r of liste) r.no = (await sha256("yonetim|" + r.kim)).slice(0, 20); return liste; }
  async _numaradan(no) {
    if (!/^[0-9a-f]{20}$/.test(String(no || ""))) return null;
    for (const r of this._q("SELECT kim FROM hesap WHERE uye = 1 AND kim LIKE 'u:%'")) if ((await sha256("yonetim|" + r.kim)).slice(0, 20) === no) return r.kim;
    return null;
  }
  // Tek üyenin dökümü (destek için): kalan jeton, son 30 günde kaç gün geldiği, tür tür tüketim, satın almalar. İstek içeriği ve görsel yoktur.
  async uyeBak(no) {
    const kim = await this._numaradan(no); if (!kim) return { hata: "Üye bulunamadı; hesabını silmiş olabilir." };
    const t = Date.now(), h = this._h(kim), d = this._durum(kim, t);
    return { no, yzKapali: !!h.yz_kapali, engel: this._sayi(kim, "engel", "g:" + gunAnahtari(t)), kalan: d.sinirsiz ? null : d.tur.manken.kalan, jeton: h.jeton, hediye: h.hediye, sinirsiz: !!h.sinirsiz, plus: d.plus, plusBitis: h.plus_bitis || 0, plusHediye: d.plus && h.plus_urun === "hediye", kupon: h.kod || "", kuponAt: h.kod_at || 0,
      gun30: this._bir("SELECT COUNT(*) n FROM aktif WHERE kim = ? AND gun >= ?", kim, gunAnahtari(t - 29 * GUN)).n,
      tuketim: this._q("SELECT tur, SUM(adet) adet, SUM(gorsel) gorsel, SUM(jeton) jeton, SUM(usd) usd, MAX(gun) son FROM tuketim WHERE kim = ? GROUP BY tur", kim),
      satin: this._satislar().filter(s => s.kim === kim).sort((a, b) => b.t - a.t).slice(0, 50).map(s => ({ t: s.t, ad: (URUN[s.urun] || {}).ad || s.urun, yer: s.yer, isaret: s.isaret, tutar: s.tutar, para: s.para, test: s.test, belirsiz: s.belirsiz, iade: s.iade, gelir: s.gelir })),
      islemler: this._q("SELECT t, tur, ayrinti FROM islem WHERE no = ? ORDER BY t DESC LIMIT 20", no),
      geri: this._q("SELECT id, t, gun, ne FROM geri WHERE kim = ? AND alindi = 0 ORDER BY t DESC LIMIT 1", kim) };
  }
  // Destek: üyeye jeton ekle (eksi sayı geri alır; bakiye sıfırın altına inmez)
  async uyeJeton(no, adet, neden) {
    if (!Number.isInteger(adet) || !adet || Math.abs(adet) > 200) return { hata: "Jeton -200 ile 200 arasında, sıfırdan farklı bir tam sayı olmalı." };
    const kim = await this._numaradan(no); if (!kim) return { hata: "Üye bulunamadı; hesabını silmiş olabilir." };
    const once = this._h(kim).jeton; this._hesap(kim, Date.now()); this._q("UPDATE hesap SET jeton = MAX(0, jeton + ?) WHERE kim = ?", adet, kim);
    const fark = this._h(kim).jeton - once; if (!fark) return { hata: "Üyenin geri alınacak jetonu yok." };
    this._islem("jeton", (fark > 0 ? "+" : "") + fark + " jeton" + (neden ? " · " + String(neden).slice(0, 80) : ""), no); return { ok: true, fark };
  }
  // Kötüye kullanan üyenin yapay zekâ özelliklerini kapat / aç (Dipbu AI, fotoğrafla arama, Mankende gör, Kendinde gör, avatar). Alışveriş ve kayıtları kalır
  async uyeYz(no, kapali) {
    const kim = await this._numaradan(no); if (!kim) return { hata: "Üye bulunamadı; hesabını silmiş olabilir." };
    this._hesap(kim, Date.now()); this._q("UPDATE hesap SET yz_kapali = ? WHERE kim = ?", kapali ? 1 : 0, kim); if (!kapali) this._q("DELETE FROM kullanim WHERE kim = ? AND tur = 'engel'", kim);
    this._islem("hesap", kapali ? "Yapay zekâ özellikleri kapatıldı" : "Yapay zekâ özellikleri açıldı", no); return { ok: true, kapali: !!kapali };
  }
  /* Destek: Plus'ı olmayan üyeye süreli Plus (gun: 0 hediyeyi bitirir). Aboneliği süren üyeye verilmez: bitiş günü kayarsa
     aylık 100 jeton dönemi (plusDonemSonu) baştan başlardı. */
  async uyePlus(no, gun) {
    if (!Number.isInteger(gun) || gun < 0 || gun > 365) return { hata: "Süre 1-365 gün olmalı." };
    const kim = await this._numaradan(no); if (!kim) return { hata: "Üye bulunamadı; hesabını silmiş olabilir." };
    const t = Date.now(), h = this._h(kim), acik = h.plus_bitis > t;
    if (gun === 0) { if (!acik || h.plus_urun !== "hediye") return { hata: "Bu üyede hediye Plus yok." }; this._q("UPDATE hesap SET plus_bitis = ? WHERE kim = ?", t, kim); this._islem("plus", "Hediye Plus bitirildi", no); return { ok: true }; }
    if (acik) return { hata: "Üyenin Plus'ı zaten açık." };
    this._hesap(kim, t); this._q("UPDATE hesap SET plus_bitis = ?, plus_urun = 'hediye' WHERE kim = ?", t + gun * GUN, kim); this._islem("plus", gun + " gün Plus", no); return { ok: true };
  }
  // Kuponu ya da kullanılmamış hediye kodunu durdur / yeniden aç
  kodDurum(kod, kapali) {
    kod = String(kod || "").trim().toUpperCase(); const r = this._bir("SELECT tur, kullanan FROM kod WHERE kod = ?", kod); if (!r) return { hata: "Kod bulunamadı." };
    if (r.kullanan) return { hata: "Bu hediye kodu zaten kullanılmış." };
    this._q("UPDATE kod SET kapali = ? WHERE kod = ?", kapali ? 1 : 0, kod); this._islem("kod", kod + (kapali ? " durduruldu" : " yeniden açıldı")); return { ok: true };
  }
  /* Influencer'ın takip bağlantısı (takip.html): kod.takip, tahmin edilemeyen 128 bit anahtar. NULL: henüz üretilmedi (ozet üretir), boş: kapatıldı.
     Yeniden açılınca yeni anahtar üretilir, eski bağlantı bir daha açılmaz. Kuponu durdurmak bağlantıyı kapatmaz. */
  _takipYeni() { const a = new Uint8Array(16); crypto.getRandomValues(a); return hex(a); }
  kodTakip(kod, kapali) {
    kod = String(kod || "").trim().toUpperCase(); if (!this._bir("SELECT kod FROM kod WHERE kod = ? AND tur = 'davet'", kod)) return { hata: "Kupon bulunamadı." };
    this._q("UPDATE kod SET takip = ? WHERE kod = ?", kapali ? "" : this._takipYeni(), kod); this._islem("kod", kod + (kapali ? " takip bağlantısı kapatıldı" : " takip bağlantısı yenilendi")); return { ok: true };
  }
  // Bağlantıyı açan yalnız bu kuponun toplamlarını görür; üye bilgisi ve başka kupon dönmez. Kapalı ve yanlış bağlantı aynı cevabı alır.
  takip(a) {
    const r = /^[0-9a-f]{32}$/.test(a) ? this._bir("SELECT kod FROM kod WHERE takip = ? AND tur = 'davet'", a) : null; if (!r) return null;
    const x = this._kodGelir()(r.kod); return { kod: r.kod, kisi: this._bir("SELECT COUNT(*) n FROM hesap WHERE kod = ?", r.kod).n, alan: x.alan, harcama: x.harcama, gelir: x.gelir, oran: x.oran, degisti: x.degisti };
  }
  // Komisyon yüzdesi: virgüllü yazılabilir, 0-100, en çok bir ondalık; geçersizse NaN
  _oranOku(v) { const m = String(v ?? "").trim().replace(",", "."); return /^\d{1,3}(\.\d)?$/.test(m) && +m <= 100 ? +m : NaN; }
  kodOran(kod, oran) {
    kod = String(kod || "").trim().toUpperCase(); const n = this._oranOku(oran), r = this._bir("SELECT olusturma FROM kod WHERE kod = ? AND tur = 'davet'", kod); if (!r) return { hata: "Kupon bulunamadı." };
    if (isNaN(n)) return { hata: "Komisyon 0-100 olmalı." };
    const son = this._bir("SELECT oran FROM kod_oran WHERE kod = ? ORDER BY t DESC, rowid DESC LIMIT 1", kod), once = son ? son.oran : KOMISYON; if (once === n) return { ok: true, oran: n };
    if (!son) this._q("INSERT INTO kod_oran (kod, t, oran) VALUES (?, 0, ?)", kod, KOMISYON);   // eski kuponun o güne kadarki harcaması eski yüzdeyle kalır
    this._q("INSERT INTO kod_oran (kod, t, oran) VALUES (?, ?, ?)", kod, Date.now(), n); this._islem("kod", kod + " komisyonu %" + String(once).replace(".", ",") + " → %" + String(n).replace(".", ",")); return { ok: true, oran: n };
  }
  /* Influencer geliri (Bahadır, 27 Aralık 2026): komisyon, kodla gelen herkesin uygulama içindeki bütün satın almalarından (Plus, yenilemeler,
     jeton) hesaplanır; Plus şartı ve süre sınırı yok. Bağlantıyla gelmeden ya da kodu girmeden önceki satın alma sayılmaz (kod_bas; 27 Aralık 2026 öncesinde bağlananlarda boş: hepsi sayılır). Tutar, KDV ve mağaza kesintisi düşüldükten sonra kalandır (Bahadır, 30 Aralık 2026; _netHesap). Yalnızca gerçek gelir: test, iade, ücretsiz
     dönem ve TL dışı satış girmez. Her harcamaya o gün geçerli yüzde uygulanır; yüzde değişince eski kazanç değişmez. */
  _kodGelir() {
    const o = {}, kodu = {}, kisi = {}, oranlar = {}, dene = {}, dok = {}; for (const h of this._q("SELECT kim, kod, kod_bas FROM hesap WHERE kod IS NOT NULL")) kodu[h.kim] = h;
    for (const x of this._q("SELECT kod, t, oran FROM kod_oran ORDER BY t, rowid")) (oranlar[x.kod] = oranlar[x.kod] || []).push(x);
    for (const s of this._satislar()) {
      if (!kodu[s.kim] || s.t < (kodu[s.kim].kod_bas || 0)) continue;
      (dok[kodu[s.kim].kod] = dok[kodu[s.kim].kod] || []).push({ t: s.t, ad: (URUN[s.urun] || {}).ad || s.urun, tutar: s.tutar, para: s.para, yer: s.yer, isaret: s.isaret, test: s.test, belirsiz: s.belirsiz, iade: s.iade, gelir: s.gelir, net: s.gelir ? s.net : null });
      if (s.test && !s.iade) { const y = dene[kodu[s.kim].kod] = dene[kodu[s.kim].kod] || { n: 0, tutar: 0 }; y.n++; if (s.para === "TRY") y.tutar += s.tutar; }   // yalnız yönetimde görünür; komisyona ve influencer sayfasına girmez
      if (s.gelir && s.para === "TRY") (kisi[s.kim] = kisi[s.kim] || []).push(s);
    }
    for (const [kim, l] of Object.entries(kisi)) {
      const k = kodu[kim].kod, x = o[k] || (o[k] = { alan: 0, harcama: 0, gelir: 0 }), O = oranlar[k] || []; x.alan++;
      for (const s of l) { const g = O.filter(y => y.t <= s.t).pop() || O[0]; x.harcama += s.net; x.gelir += s.net * (g ? g.oran : KOMISYON) / 100; }
    }
    const y2 = n => Math.round(n * 100) / 100;
    return kod => { const x = o[kod] || { alan: 0, harcama: 0, gelir: 0 }, O = oranlar[kod] || [], oran = O.length ? O[O.length - 1].oran : KOMISYON; return { alan: x.alan, harcama: y2(x.harcama), gelir: y2(x.gelir), oran, degisti: O.length > 1, test: dene[kod] ? { n: dene[kod].n, tutar: y2(dene[kod].tutar) } : null, satin: (dok[kod] || []).sort((a, b) => b.t - a.t).slice(0, 50) }; };
  }
  /* Yasal metinler: her değişiklik yeni satırdır; bir paragrafın geçerli hâli son satırıdır, yeni boşsa koddaki metin geçerlidir */
  metinler() {
    const o = { n: 0, kutu: 0, foto: 0, m: {} }; for (const r of this._q("SELECT n, no, izin, yeni, yeniden FROM metin ORDER BY n")) { o.n = r.n; if (r.yeni) o.m[r.no] = r.yeni; else delete o.m[r.no]; if (r.yeniden && (r.izin === "kutu" || r.izin === "foto")) o[r.izin] = r.n; } return o; }
  metinGecmis() { return this._q("SELECT n, t, no, yer, izin, eski, yeni, yeniden FROM metin ORDER BY n DESC LIMIT 500"); }
  metinYaz(x) {
    const s = this._q("SELECT yeni FROM metin WHERE no = ? ORDER BY n DESC LIMIT 1", x.no)[0]; if ((s ? s.yeni : "") === x.yeni) return { hata: "Metin zaten böyle." };
    this._q("INSERT INTO metin (t, no, yer, izin, eski, yeni, yeniden) VALUES (?, ?, ?, ?, ?, ?, ?)", Date.now(), x.no, x.yer, x.izin, x.eski, x.yeni, x.yeniden ? 1 : 0);
    this._islem("metin", x.yer + (x.yeni ? " değişti" : " ilk hâline döndü") + (x.yeniden ? " · yeniden izin istenir" : "")); return { ok: true }; }
  ayarYaz(ad, deger) { this._q("INSERT OR REPLACE INTO ayar (ad, deger) VALUES (?, ?)", ad, String(deger)); return this._ayar(ad); }
  ayarOku(ad) { return this._ayar(ad); }
  /* Anlık fiyat (api/anlik.js): taze okuma varsa o; yoksa mağazaya istek hakkı (engel, günlük sınır, saniyede bir). Hak verilince sayılır. */
  anlikAl(u, m, t, taze, gunluk) {
    gunluk = this.genelAyar().anlik || gunluk;
    const e = this._bir("SELECT t, deger FROM anlik WHERE u = ?", u); if (e && t - e.t < taze) return { veri: JSON.parse(e.deger) };
    const M = this._anlikM(m), g = gunAnahtari(t); if (M.gun !== g) { M.gun = g; M.n = 0; M.bos = 0; }
    if (M.dur > t) return { bos: "engel" }; if (M.n >= gunluk) return { bos: "sınır" }; if (t - (M.son || 0) < 1000) return { bos: "yoğun" };
    M.n++; M.son = t; this.ayarYaz("anlik:" + m, JSON.stringify(M));
    return { robots: t - (M.rt || 0) < GUN ? this._ayar("anlikR:" + m) || "" : null };
  }
  // Son okumasında tükendiği ya da kalktığı görülen ürünler: [[adres, an], ...]
  anlikTuk(t) { return this._q("SELECT u, t FROM anlik WHERE t > ? AND (deger LIKE '%\"stok\":false%' OR deger LIKE '%\"yok\":1%') ORDER BY t DESC LIMIT 2000", t).map(r => [r.u, r.t]); }
  /* Son okumalar [adres, ödenecek tutar (0: tükenmiş ya da kalkmış)]: saatlik yoklama önce bunlara bakar (api/guncelleme.js yoklaTik) */
  anlikSon(t) { return this._q("SELECT u, deger FROM anlik WHERE t > ? ORDER BY t DESC LIMIT 400", t).map(r => { let v = {}; try { v = JSON.parse(r.deger); } catch (e) {} return [r.u, v.yok || v.stok === false ? 0 : v.bp > 0 && v.bp < v.now ? v.bp : v.now]; }).filter(x => x[1] >= 0 && x[0].length <= 200).slice(0, 200); }
  _anlikHepsi() { return this._q("SELECT ad FROM ayar WHERE ad LIKE 'anlik:%'").map(r => { const m = r.ad.slice(6); return Object.assign({ m }, this._anlikM(m)); }); }
  // Bugün sınırın %80'ine gelen ve henüz haber verilmeyen mağazalar; verilince işaretlenir
  anlikSinir(t) {
    const g = gunAnahtari(t), sinir = this.genelAyar().anlik, l = this._anlikHepsi().filter(M => M.gun === g && M.n >= sinir * .8 && M.haber !== g);
    return l.map(M => { const m = M.m; delete M.m; M.haber = g; this.ayarYaz("anlik:" + m, JSON.stringify(M)); return { m, n: M.n, sinir }; });
  }
  anlikDurum(t) { const g = gunAnahtari(t); return this._anlikHepsi().map(M => ({ m: M.m, n: M.gun === g ? M.n || 0 : 0, bos: M.gun === g ? M.bos || 0 : 0, neden: M.neden || "", kod: M.kod || "", dur: M.dur > t ? M.dur : 0 })).sort((a, b) => b.n - a.n); }
  _anlikM(m) { try { return JSON.parse(this._ayar("anlik:" + m)) || {}; } catch (e) { return {}; } }
  anlikRobots(m, metin, t) { const M = this._anlikM(m); M.rt = t; this.ayarYaz("anlikR:" + m, metin); this.ayarYaz("anlik:" + m, JSON.stringify(M)); }
  anlikYaz(u, m, t, v, ek) {
    this._q("INSERT OR REPLACE INTO anlik (u, t, deger) VALUES (?, ?, ?)", u, t, JSON.stringify(v));
    if (v.bos) { const M = this._anlikM(m); M.bos = (M.bos || 0) + 1; M.neden = v.bos; M.kod = v.kod || ""; if (ek && ek.dur) M.dur = t + GUN; this.ayarYaz("anlik:" + m, JSON.stringify(M)); }
  }
  // Influencer kuponu: ad, jeton ve komisyon yüzdesi yazılır, kod addan üretilir (Ayşe Yılmaz: AYSEYILMAZ; varsa AYSEYILMAZ2).
  // Yalnız rakamdan oluşan kod olmaz: dipbu.app/k/12 sosyal medya gönderilerinin adresidir.
  kodEkle(ad, jeton, oran) {
    ad = String(ad || "").trim().slice(0, 60); const n = Number(String(jeton ?? "").trim());
    const kok = ad.replace(/[ıİ]/g, "I").normalize("NFD").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    if (kok.length < 2 || !/[A-Z]/.test(kok)) return { hata: "Ad en az 2 karakter olmalı ve harf içermeli." };
    if (!Number.isInteger(n) || n < 1 || n > 500) return { hata: "Jeton sayısı 1-500 olmalı." };
    const o = this._oranOku(oran); if (isNaN(o)) return { hata: "Komisyon yüzdesini yaz (0-100)." };
    let kod = kok; for (let i = 2; this._bir("SELECT kod FROM kod WHERE kod = ?", kod); i++) kod = kok + i;
    this._q("INSERT INTO kod (kod, ad, olusturma, tur, jeton) VALUES (?, ?, ?, 'davet', ?)", kod, ad, Date.now(), n); this._q("INSERT INTO kod_oran (kod, t, oran) VALUES (?, 0, ?)", kod, o);
    this._islem("kod", kod + " eklendi, " + n + " jeton, komisyon %" + String(o).replace(".", ",")); return { ok: true, kod, jeton: n, oran: o };
  }
  // Tek kullanımlık hediye kodları üret: adet kadar, her biri jeton kadar
  hediyeUret(adet, jeton, ad) {
    adet = Math.max(1, Math.min(50, parseInt(adet, 10) || 1)); jeton = Math.max(1, Math.min(500, parseInt(jeton, 10) || 0));
    if (!jeton) return { hata: "Jeton sayısı 1-500 olmalı." };
    const H = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", out = [], t = Date.now();
    while (out.length < adet) {
      const a = new Uint8Array(8); crypto.getRandomValues(a); const kod = "HEDIYE-" + Array.from(a, b => H[b % H.length]).join("");
      if (this._bir("SELECT kod FROM kod WHERE kod = ?", kod)) continue;
      this._q("INSERT INTO kod (kod, ad, olusturma, tur, jeton) VALUES (?, ?, ?, 'hediye', ?)", kod, String(ad || "").slice(0, 60), t, jeton); out.push(kod);
    }
    this._islem("hediye", adet + " kod, her biri " + jeton + " jeton" + (ad ? " · " + String(ad).slice(0, 60) : ""));
    return { ok: true, kodlar: out, jeton };
  }
  // Saklama süresi (gizlilik politikası): 400 günden eski ölçüm olayları ve gün kayıtları silinir; zamanlanmış işten günde bir kez
  temizle() {
    const t = Date.now(), bugun = gunAnahtari(t); if (this._ayar("temizlik") === bugun) return false;
    this._yedekle(t);
    this._q("DELETE FROM olay WHERE gun < ?", gunAnahtari(t - 400 * GUN)); this._q("DELETE FROM aktif WHERE gun < ?", gunAnahtari(t - 400 * GUN));
    this._q("DELETE FROM magaza_tik WHERE gun < ?", gunAnahtari(t - 400 * GUN)); this._q("DELETE FROM islem WHERE t < ?", t - 400 * GUN);
    this._q("DELETE FROM anlik WHERE t < ?", t - GUN); this._q("DELETE FROM kullanim WHERE tur IN ('asistan', 'asistan_mesaj', 'asistan_kur', 'asistan_soru', 'bildir', 'engel') AND donem <> ?", "g:" + bugun); this._q("DELETE FROM kullanim WHERE kim = 'i:avatar' AND donem <> ?", "g:" + bugun);
    this._q("DELETE FROM yz_bildir WHERE t < ?", t - 180 * GUN); this._q("DELETE FROM davet_iz WHERE t < ?", t - 400 * GUN);
    this._tuketimAyir("gun < ?", gunAnahtari(t - 400 * GUN));   // 400 günden eski tüketim kişiden ayrılır, toplamda kalır
    this.ayarYaz("temizlik", bugun); return true;
  }

  // --- Genel özet (yonetim.html): gelir, tüketim ve maliyet; yalnızca okur ---
  genelAyar() {
    let k = {}; try { k = JSON.parse(this._ayar("genel") || "{}") || {}; } catch (e) {}
    const o = { kurAt: +k.kurAt || 0, kurElle: !!k.kurElle, kurResmi: +k.kurResmi || 0, kurTarih: k.kurTarih || "" }; for (const [a, [v]] of Object.entries(GENEL_AYAR)) o[a] = typeof k[a] === "number" ? k[a] : v;
    return o;
  }
  // Yapay zekâ gideri gün gün (api/fatura.js tahmini); bas: sayacın başladığı an
  aiGunler(g1) { return { bas: +this._ayar("tuketim_bas") || 0, l: this._q("SELECT gun, SUM(usd) usd FROM tuketim WHERE gun >= ? GROUP BY gun", g1) }; }
  // Günlük resmî kur (TCMB, api/izleme.js): elle kur girildiyse yalnızca saklanır, kullanılmaz
  kurResmi(kur, tarih) {
    if (!(kur > 5 && kur < 1000)) return null;
    const o = this.genelAyar(); o.kurResmi = kur; o.kurTarih = String(tarih || ""); if (!o.kurElle) { o.kur = kur; o.kurAt = Date.now(); }
    this.ayarYaz("genel", JSON.stringify(o)); return o;
  }
  genelAyarYaz(g) {
    const o = this.genelAyar(), once = Object.assign({}, o); let n = 0;
    // "Resmî kura dön": elle girilen kur bırakılır, son resmî kur kullanılır (henüz yoksa ilk okumada gelir)
    if (g && g.kurOto === true) { o.kurElle = false; if (o.kurResmi) { o.kur = o.kurResmi; o.kurAt = Date.now(); } g = Object.assign({}, g, { kur: undefined }); n++; }
    for (const [a, [, en, cok]] of Object.entries(GENEL_AYAR)) {
      if (!g || g[a] === undefined) continue;
      if (typeof g[a] !== "number" || !(g[a] >= en && g[a] <= cok) || (a === "anlik" && g[a] % 1)) return { hata: { kur: "Kur 0 ile 1000 arasında bir sayı olmalı.", kdv: "KDV % 0-50 arasında olmalı.", dhv: "Apple dijital vergi % 0-50 arasında olmalı.", anlik: "Canlı okuma sınırı 100 ile 20.000 arasında tam sayı olmalı." }[a] || "Mağaza payı % 0-50 arasında olmalı." };
      if (a === "kur" && g.kur !== o.kur) { o.kurAt = Date.now(); o.kurElle = g.kur > 0; }   // 0: elle kur bırakılır
      o[a] = g[a]; n++;
    }
    if (!n) return { hata: "Ayar yok." };
    const fark = Object.keys(GENEL_AYAR).filter(a => o[a] !== once[a]).map(a => ({ kur: "Kur", apple: "Apple payı", google: "Google payı", kdv: "KDV", dhv: "Apple dijital vergisi", anlik: "Canlı okuma sınırı" }[a]) + " " + String(once[a]).replace(".", ",") + " → " + String(o[a]).replace(".", ","));
    if (fark.length) this._islem("hesap", fark.join(", "));
    if (KESINTI.some(a => o[a] !== once[a])) {   // önceki satışlar eski oranla kalır
      const yaz = (t, A) => this._q("INSERT INTO kesinti (t, apple, google, kdv, dhv) VALUES (?, ?, ?, ?, ?)", t, A.apple, A.google, A.kdv, A.dhv);
      if (!this._bir("SELECT t FROM kesinti LIMIT 1")) yaz(0, once); yaz(Date.now(), o);
    }
    this.ayarYaz("genel", JSON.stringify(o)); return o;
  }
  /* Satıştan Dipbu'ya kalan, kuruşa yuvarlanır. Google'ın siparişte bildirdiği net varsa odur; yoksa satış günündeki oranlarla: üyenin ödediği
     ÷ (1 + KDV), Apple'da dijital hizmet vergisi düşülür, sonra mağaza payı. Apple işlem kaydında net tutar vermez. TL dışında hesaplanmaz. */
  _netHesap() {
    const l = this._q("SELECT * FROM kesinti ORDER BY t, rowid"), A = this.genelAyar();
    return s => {
      if ((s.para || "TRY") !== "TRY") return null; if (s.net > 0) return s.net;
      const k = l.filter(x => x.t <= s.t).pop() || l[0] || A, x = (s.tutar || 0) / (1 + k.kdv / 100);
      return Math.round((s.platform === "ios" ? x * (1 - k.dhv / 100) * (1 - k.apple / 100) : x * (1 - k.google / 100)) * 100) / 100;
    };
  }
  _satislar() {
    /* Satışlar. Gelire girmez: test (sandbox) satın alması, iade, mağazanın ücretsiz verdiği dönem. Ortamı bilinmeyen kayıt (22 Aralık 2026
       öncesi) "belirsiz"dir: gerçek olduğu doğrulanmadığından gelire ve komisyona girmez. Apple'ın sandbox işlem numarası 2000000 ile başlar.
       İade: satin.bitis iade anına çekilir, aynı anda "iade" olayı yazılır (satinUygula). */
    const ilk = +(this.env.APPLE_ILK ?? APPLE_ILK), iadeAn = new Set(this._q("SELECT t FROM olay WHERE ad = 'iade'").map(r => r.t)), net = this._netHesap();
    return this._q("SELECT s.id, s.kim, s.urun, s.platform, s.tutar, s.para, s.t, s.bitis, e.id ek, e.ortam, e.ucretsiz, e.iade, e.net FROM satin s LEFT JOIN satin_ek e ON e.id = s.id").map(s => {
      const test = s.ortam === "test" || (s.platform === "ios" && (s.t < ilk || /^2000000\d{6,}$/.test(s.id))), belirsiz = !test && s.ortam !== "canli", iade = s.ek ? !!s.iade : s.bitis > 0 && iadeAn.has(s.bitis);
      return { kim: s.kim, t: s.t, urun: s.urun, plus: s.urun.startsWith("plus"), ios: s.platform === "ios", tutar: s.tutar || 0, net: net(s), para: s.para || "TRY", gun: gunAnahtari(s.t), test, iade: !test && iade, belirsiz, ucretsiz: !!s.ucretsiz, gelir: !test && !belirsiz && !iade && !s.ucretsiz,
        yer: s.platform === "ios" ? "App Store" : s.platform === "android" ? "Google Play" : "mağaza yazılmamış", isaret: (s.ortam === "test" ? "mağaza: test" : s.ortam === "canli" ? "mağaza: gerçek" : "mağaza işareti yok") + ", " + (/^2000000\d{6,}$/.test(s.id) ? "Apple test numarası" : /^GPA\./.test(s.id) ? "Google sipariş numarası" : /^\d+$/.test(s.id) ? "Apple numarası" : "başka numara") };
    });
  }
  /* Yapay zekâ sonucu bildirimi (uygulamadaki "Bildir"). Günde kişi başına en çok 20; fazlası sessizce sayılmaz ki aynı kişi listeyi dolduramasın. */
  bildirYaz(kim, g) {
    const yer = String(g.yer || ""), neden = String(g.neden || ""), t = Date.now(), donem = "g:" + gunAnahtari(t);
    if (!BILDIR_YER.has(yer) || !BILDIR_NEDEN.has(neden)) return { hata: "Bildirim gönderilemedi." };
    const r = this._bir("INSERT INTO kullanim (kim, tur, donem, sayi) VALUES (?, 'bildir', ?, 1) ON CONFLICT (kim, tur, donem) DO UPDATE SET sayi = sayi + 1 RETURNING sayi", kim, donem);
    const u = (Array.isArray(g.urunler) ? g.urunler : []).filter(x => typeof x === "string").slice(0, 10).map(x => x.replace(/\s+/g, " ").trim().slice(0, 120)).filter(Boolean);
    if (r.sayi <= 20) this._q("INSERT INTO yz_bildir (t, yer, neden, urunler) VALUES (?, ?, ?, ?)", t, yer, neden, JSON.stringify(u));
    return { ok: true };
  }
  _bildirOzet(t) {
    return { hafta: this._bir("SELECT COUNT(*) n FROM yz_bildir WHERE t >= ?", t - 7 * GUN).n, l: this._q("SELECT t, yer, neden, urunler FROM yz_bildir ORDER BY t DESC LIMIT 100").map(r => Object.assign(r, { urunler: JSON.parse(r.urunler) })) };
  }
  async genel() {
    const t = Date.now(), g = n => gunAnahtari(t - n * GUN), A = this.genelAyar(), BAS = +this._ayar("tuketim_bas") || t, r2 = x => Math.round(x * 100) / 100, r6 = x => Math.round(x * 1e6) / 1e6;
    const satis = this._satislar();
    const gelir = l => {
      const o = { brut: 0, net: 0, apple: 0, google: 0, satis: 0, alan: new Set(l.filter(s => s.gelir).map(s => s.kim)).size, test: 0, iade: 0, belirsiz: 0, diger: {} };
      for (const s of l) { if (s.test) o.test++; if (s.iade) o.iade++; if (s.belirsiz && !s.iade) o.belirsiz++; if (!s.gelir) continue; o.satis++;
        if (s.para !== "TRY") o.diger[s.para] = r2((o.diger[s.para] || 0) + s.tutar); else { o[s.ios ? "apple" : "google"] += s.tutar; o.net += s.net; } }
      o.net = r2(o.net); o.brut = r2(o.apple + o.google); o.apple = r2(o.apple); o.google = r2(o.google); return o;
    };
    const donem = g1 => {
      const T = {}; for (const r of this._q("SELECT tur, SUM(adet) adet, SUM(gorsel) gorsel, SUM(jeton) jeton, SUM(usd) usd, SUM(olcusuz) olcusuz FROM tuketim WHERE gun >= ? GROUP BY tur", g1)) T[r.tur] = r;
      const v = (tur, a) => (T[tur] && T[tur][a]) || 0, top = a => Object.values(T).reduce((x, r) => x + r[a], 0);
      // Sayaçtan önceki görseller olay kaydından: Kendinde gör ayrı yazılmıyordu (Mankende gör'de sayılır), görsel başına 1 jeton; sınırsız deneme hesabı jeton harcamaz
      const e = this._bir("SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN h.sinirsiz = 1 THEN 0 ELSE 1 END), 0) j FROM olay o LEFT JOIN hesap h ON h.kim = o.kim WHERE o.ad = 'manken' AND o.t < ? AND o.gun >= ?", BAS, g1);
      const foto = this._bir("SELECT COUNT(*) n FROM olay WHERE ad = 'foto' AND t < ? AND gun >= ?", BAS, g1).n;
      const G = gelir(satis.filter(s => s.gun >= g1)), usd = r6(top("usd") + e.n * GECMIS_USD), aiTL = A.kur > 0 ? r2(usd * A.kur) : null;
      const usdTur = {}; for (const k of Object.keys(T)) usdTur[k] = r6(T[k].usd);
      return Object.assign(G, { yeniUye: this._bir("SELECT COUNT(*) n FROM hesap WHERE uye = 1 AND kim LIKE 'u:%' AND olusturma > 0 AND date(olusturma / 1000, 'unixepoch', '+3 hours') >= ?", g1 || "0").n,
        jeton: top("jeton") + e.j, mankende: v("mankende", "gorsel") + e.n, kendinde: v("kendinde", "gorsel"), avatar: v("avatar", "gorsel"), avatarAdet: v("avatar", "adet"), sistem: v("sistem", "gorsel"),
        usd, usdTur, aiTL, fark: aiTL === null ? null : r2(G.net - aiTL), gecmis: { gorsel: e.n, usd: r6(e.n * GECMIS_USD), foto }, olcusuz: top("olcusuz") });
    };
    const K = {}, kisi = k => K[k] || (K[k] = { jeton: 0, mankende: 0, kendinde: 0, avatar: 0, usd: 0, satis: [] });
    for (const r of this._q("SELECT kim, tur, SUM(gorsel) gorsel, SUM(jeton) jeton, SUM(usd) usd FROM tuketim WHERE kim <> '' GROUP BY kim, tur")) { const k = kisi(r.kim); if (r.tur in k) k[r.tur] += r.gorsel; k.jeton += r.jeton; k.usd += r.usd; }
    for (const r of this._q("SELECT o.kim, COUNT(*) n, MAX(COALESCE(h.sinirsiz, 0)) s FROM olay o LEFT JOIN hesap h ON h.kim = o.kim WHERE o.ad = 'manken' AND o.t < ? AND o.kim LIKE 'u:%' GROUP BY o.kim", BAS)) { const k = kisi(r.kim); k.mankende += r.n; k.usd += r.n * GECMIS_USD; if (!r.s) k.jeton += r.n; }
    for (const s of satis) if (s.kim.startsWith("u:")) kisi(s.kim).satis.push(s);
    const uyeler = (await this.numaraVer(this.uyeListe())).map(r => { const k = kisi(r.kim), G = gelir(k.satis);
      return Object.assign(r, { odenen: G.brut, diger: G.diger, test: G.test, testTL: Math.round(k.satis.reduce((a, s) => a + (s.test && s.para === "TRY" ? s.tutar : 0), 0) * 100) / 100, tuketilen: k.jeton, mankende: k.mankende, kendinde: k.kendinde, avatar: k.avatar, usd: r6(k.usd), bedelsiz: !!r.plus && !k.satis.some(s => s.gelir && s.plus) }); });
    return { at: t, bas: BAS, bildir: this._bildirOzet(t), ayar: A, anlik: this.anlikDurum(t), fiyatlar: this._fiyatOzet(satis, t), uye: uyeler.length, plus: uyeler.filter(u => u.plus).length, plusBedelsiz: uyeler.filter(u => u.bedelsiz).length,
      donem: { bugun: donem(g(0)), hafta: donem(g(6)), ay: donem(g(29)), tumu: donem("") }, uyeler };
  }
  ozet() {
    const t = Date.now(), g = n => gunAnahtari(t - n * GUN);
    this._q("DELETE FROM olay WHERE gun < ?", g(400)); this._q("DELETE FROM aktif WHERE gun < ?", g(400));
    const ADLAR = ["kayit", "manken", "manken_onbellek", "foto", "limit_manken", "limit_foto", "magaza_git", "odeme_ekrani", "satin_alma", "iade", "davet", "davet_tik", "uyg_pencere", "uyg_indir", "inceleme"];
    const blok = (g1, g2) => {
      const o = {}; for (const r of this._q("SELECT ad, COUNT(*) n, COUNT(DISTINCT kim) k, COALESCE(SUM(deger), 0) s FROM olay WHERE gun BETWEEN ? AND ? GROUP BY ad", g1, g2)) { o[r.ad] = r.n; o[r.ad + "_kisi"] = r.k; if (r.ad === "satin_alma") o.satin_tutar = r.s; }
      ADLAR.forEach(a => { o[a] = o[a] || 0; o[a + "_kisi"] = o[a + "_kisi"] || 0; }); o.satin_tutar = o.satin_tutar || 0;
      o.aktif = this._bir("SELECT COUNT(DISTINCT kim) n FROM aktif WHERE gun BETWEEN ? AND ?", g1, g2).n;
      o.aktif_uye = this._bir("SELECT COUNT(DISTINCT kim) n FROM aktif WHERE gun BETWEEN ? AND ? AND kim LIKE 'u:%'", g1, g2).n;
      return o;
    };
    // 7. gün geri dönüş: kayıttan en az 7 gün sonra yeniden gelen üyeler (kayıt olalı 7 günü geçenlerden)
    const d7 = (sart, ...b) => this._bir("SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM aktif a WHERE a.kim = h.kim AND a.gun >= date(h.olusturma / 1000, 'unixepoch', '+3 hours', '+7 day')) THEN 1 ELSE 0 END), 0) d FROM hesap h WHERE h.uye = 1 AND h.olusturma <= ? " + sart, t - 7 * GUN, ...b);
    for (const r of this._q("SELECT kod FROM kod WHERE tur = 'davet' AND takip IS NULL")) this._q("UPDATE kod SET takip = ? WHERE kod = ?", this._takipYeni(), r.kod);
    const kodGelir = this._kodGelir();
    const kodlar = this._q(`SELECT k.kod, k.ad, k.olusturma,
        (SELECT COUNT(*) FROM hesap h WHERE h.kod = k.kod) kayit,
        (SELECT COUNT(*) FROM hesap h WHERE h.kod = k.kod AND h.kod_at <= ?) kayit7,
        (SELECT COUNT(*) FROM hesap h WHERE h.kod = k.kod AND EXISTS (SELECT 1 FROM aktif a WHERE a.kim = h.kim AND a.gun >= date(h.kod_at / 1000, 'unixepoch', '+3 hours', '+7 day'))) d7,
        (SELECT COUNT(*) FROM olay o WHERE o.ad = 'davet_tik' AND o.kod = k.kod) tik,
        k.kapali, k.jeton, k.takip
      FROM kod k WHERE k.tur = 'davet' ORDER BY k.olusturma DESC, k.kod`, t - 7 * GUN).map(r => Object.assign(r, { jeton: this._kuponJeton(r) }, kodGelir(r.kod)));
    const hafta = this._q("SELECT gun, ad, COUNT(*) n FROM olay WHERE gun >= ? GROUP BY gun, ad", g(29)).reduce((o, r) => { (o[r.gun] = o[r.gun] || {})[r.ad] = r.n; return o; }, {});
    const aktifGun = this._q("SELECT gun, COUNT(*) n FROM aktif WHERE gun >= ? GROUP BY gun", g(29)).reduce((o, r) => { o[r.gun] = r.n; return o; }, {});
    /* Haftalık geri dönüş: o hafta (Pazartesi-Pazar) kaydolan üyelerden kaçı kayıttan 1, 2, 3, 4 hafta sonraki 7 günde yeniden geldi.
       Süresi herkes için dolmamış hücre null (yarım sayı gösterilmez). */
    const haftaBas = n => haftaAnahtari(t - n * 7 * GUN), gunEk = (g0, n) => new Date(Date.parse(g0 + "T00:00:00Z") + n * GUN).toISOString().slice(0, 10), bugunG = g(0);
    const kohort = Array.from({ length: 8 }, (_, i) => haftaBas(i)).map(h0 => {
      const b = Date.parse(h0 + "T00:00:00Z") - 3 * 3600e3, u = [b, b + 7 * GUN];
      return { hafta: h0, uye: this._bir("SELECT COUNT(*) n FROM hesap WHERE uye = 1 AND kim LIKE 'u:%' AND olusturma >= ? AND olusturma < ?", ...u).n,
        donen: [1, 2, 3, 4].map(k => gunEk(h0, 6 + k * 7 + 6) >= bugunG ? null : this._bir(`SELECT COUNT(*) n FROM hesap h WHERE h.uye = 1 AND h.kim LIKE 'u:%' AND h.olusturma >= ? AND h.olusturma < ? AND EXISTS (SELECT 1 FROM aktif a WHERE a.kim = h.kim
          AND a.gun BETWEEN date(h.olusturma / 1000, 'unixepoch', '+3 hours', '+${k * 7} day') AND date(h.olusturma / 1000, 'unixepoch', '+3 hours', '+${k * 7 + 6} day'))`, ...u).n) };
    }).filter(k => k.uye);
    const magaza = g1 => this._q("SELECT magaza, SUM(n) n FROM magaza_tik WHERE gun >= ? GROUP BY magaza ORDER BY n DESC, magaza", g1);
    return {
      kohort, magazaBas: +this._ayar("magaza_bas") || t, magaza: { bugun: magaza(g(0)), hafta: magaza(g(6)), ay: magaza(g(29)) },
      islemler: this._q("SELECT t, tur, no, ayrinti FROM islem ORDER BY t DESC LIMIT 100"),
      at: t, odeme: this._ayar("odeme") === "1", uygulama: this._ayar("uygKapali") !== "1", pazartesi: Object.assign(this._hafta(t), { bas: sonrakiPazartesi(t), enCok: HAFTA_EN_COK }),
      bugun: blok(g(0), g(0)), dun: blok(g(1), g(1)), hafta: blok(g(6), g(0)), gecenHafta: blok(g(13), g(7)), ay: blok(g(29), g(0)), gecenAy: blok(g(59), g(30)),
      gunler: Array.from({ length: 30 }, (_, i) => g(29 - i)).map(d => Object.assign({ gun: d, aktif: aktifGun[d] || 0 }, hafta[d] || {})),
      d7: { tum: d7(""), son: d7("AND h.olusturma > ?", t - 14 * GUN) },
      toplam: { uye: this._bir("SELECT COUNT(*) n FROM hesap WHERE uye = 1").n, cihaz: this._bir("SELECT COUNT(*) n FROM hesap WHERE uye = 0").n, plus: this._bir("SELECT COUNT(*) n FROM hesap WHERE plus_bitis > ?", t).n },
      kodlar,
      hediyeler: this._q("SELECT kod, ad, jeton, olusturma, kullanim_at, CASE WHEN kullanan IS NULL THEN 0 ELSE 1 END kullanildi, kapali FROM kod WHERE tur = 'hediye' ORDER BY olusturma DESC, kod LIMIT 300")
    };
  }
}

/* ---------- Kimlik ---------- */
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s))));
export const defter = env => env.DEFTER ? env.DEFTER.get(env.DEFTER.idFromName("defter")) : null;
// Kim: giriş yapan üye (u:), yoksa uygulamanın cihaz kimliği (c:), o da yoksa adresin özeti (i:)
export async function kimlikBul(req, env, govde) {
  let o = null; try { o = await oturumOku(env, req); } catch (e) {}
  const c = String(req.headers.get("x-dipbu-cihaz") || (govde && govde.cihaz) || "");
  const cihaz = /^[A-Za-z0-9_-]{16,64}$/.test(c) ? "c:" + c : "";
  if (o) return { kim: "u:" + o.k, uye: o.k, cihaz };
  if (cihaz) return { kim: cihaz, cihaz };
  return { kim: "i:" + (await sha256("dipbu|" + (req.headers.get("cf-connecting-ip") || "x"))).slice(0, 24), cihaz: "" };
}
/* Dakikalık sınırın anahtarı: üyede hesap, girişsizde adres. Adres mobil şebekede binlerce kişide ortak; üye başkasının denemesi yüzünden beklemez. */
export async function dakikaAnahtari(req, env, govde) {
  let K = null; try { K = await kimlikBul(req, env, govde); } catch (e) {}
  return "m|" + (K && K.uye ? K.kim : req.headers.get("cf-connecting-ip") || "x");
}
// Acil durum freni (wrangler.toml MANKEN_GUNLUK): günde en çok bu kadar ücretsiz çıktı
export const frenSiniri = env => Math.max(1, +(env.MANKEN_GUNLUK || 5000) || 5000);
// Ücretsiz haftalık hak ("d:h:…") dışındaki her hak frenden muaf: Plus ("d:p:…"), jeton, hediye, deneme hesabı. Hak okunamadıysa (null) ücretsiz sayılır
// Birden çok jetonla yapılan işte (Kendinde gör) biri bile ücretsizse ücretsiz sayılır
export const ucretliHak = hak => !!(hak && hak.izin && (hak.parcalar || [hak]).every(p => !/^d:h:/.test(p.kaynak)));
// Ücretsiz avatarın günlük freni (wrangler.toml AVATAR_GUNLUK): günde en çok bu kadar üretim
export const avatarFreni = env => Math.max(1, +(env.AVATAR_GUNLUK || 300) || 300);
// Limit cevabı: ödeme anahtarı kapalıyken yalnızca ne zaman yenileneceği; açıkken Plus ve (Mankende gör'de) jeton
export function limitCevabi(tur, d) {
  const x = d.tur[tur], ad = tur === "manken" ? "Mankende gör" : "fotoğraf";
  if (x.ucretsiz) return { limit: true, tur, hata: "Bugün çok fotoğraf denendi. Yarın yeniden dene.", uyeOl: false, yenilenme: x.yenilenme, plus: d.plus, odeme: d.odeme, teklif: null };
  const uyeOl = !d.plus && !d.uye && x.sinir < d.hafta.simdi;   // girişsiz: üye olunca haftalık hak
  // Arayüzde Mankende gör'ün birimi jeton (1 jeton = 1 görsel): üyeye her Pazartesi d.hafta, Plus'a ayda 100, ek paketler satın alınır
  const ne = uyeOl ? "Üye ol, ücretsiz jetonunu al."
    : d.plus ? "Jetonun bitti. " + x.sinir + " jeton " + gunAyEkli(x.yenilenme) + " yenilenecek."
    : "Jetonun bitti." + (d.uye && d.hafta.sonra ? " Pazartesi " + d.hafta.sonra + " jeton yenilenecek." : "");
  const fy = u => tlYaz(((d.fiyat || {})[u] || URUN[u]).fiyat);
  return { limit: true, tur, hata: ne, uyeOl, yenilenme: x.yenilenme, plus: d.plus, odeme: d.odeme,
    teklif: d.odeme ? { plus: d.plus ? null : [{ urun: "plus_aylik", fiyat: fy("plus_aylik") + " / ay" }, { urun: "plus_yillik", fiyat: fy("plus_yillik") + " / yıl" }],
      jeton: tur === "manken" ? ["jeton_20", "jeton_40", "jeton_60"].map(u => ({ urun: u, fiyat: fy(u), adet: URUN[u].adet })) : null } : null };
}
// İstemciye giden kısa durum (kalan haklar)
export const durumKisa = d => ({ plus: d.plus, plusBitis: d.plusBitis, plusUrun: d.plusUrun || "", plusYer: d.plusYer || "", odeme: d.odeme, jeton: d.jeton, hediye: d.hediye, kod: d.kod, davet: !!d.davetAcik, uye: !!d.uye, sinirsiz: !!d.sinirsiz, avatarDolu: d.avatarDolu ? true : undefined, hafta: d.hafta, fiyat: d.fiyat || undefined,
  manken: { kalan: d.tur.manken.kalan, sinir: d.tur.manken.sinir, ek: d.tur.manken.ek, yenilenme: d.tur.manken.yenilenme },
  foto: { kalan: d.tur.foto.kalan, sinir: d.tur.foto.sinir, yenilenme: d.tur.foto.yenilenme } });

/* Özelliklerin kullandığı yardımcılar (worker.js /kombin, manken.js /manken). Defter yoksa ya da cevap vermezse özellik
   açık kalır (kotalar bozulsa da arama ve manken çalışır); kötüye kullanıma karşı yine adres başına dakikalık sınır (RL)
   ve mankende acil durum freni var. */
const hakHata = e => { try { console.log(JSON.stringify({ olay: "hak", hata: String((e && e.message) || e).slice(0, 160) })); } catch (x) {} return null; };
export async function hakAl(req, env, tur, govde, o) {
  const D = defter(env); if (!D) return null;
  try { const K = await kimlikBul(req, env, govde); return await (o ? D.al(K.kim, tur, o) : D.al(K.kim, tur)); } catch (e) { return hakHata(e); }
}
export async function hakTamam(env, hak, m) { if (!hak || !hak.izin) return null; try { return await defter(env).tamam(hak, m); } catch (e) { return hakHata(e); } }
// Genel özetin sayacı: hak harcamayan üretim ve görsel çıkmadan harcanan maliyet. Hatası özelliği bozmaz
export async function hakTuket(env, kim, m) { const D = defter(env); if (!D) return; try { await D.tuket(kim, m); } catch (e) { hakHata(e); } }
// Dipbu AI sorusu yapay zekâya gidebilir mi (asistanSay). Sayaç okunamazsa özellik durmaz. Adres yalnızca o güne özel özetiyle tutulur, ertesi gün silinir
export async function engelSay(env, kim) { const D = defter(env); if (!D) return; try { await D.engelSay(kim); } catch (e) { hakHata(e); } }
export async function asistanIzin(req, env, kim, ne) {
  const D = defter(env); if (!D) return true;
  try { return await D.asistanSay(kim, (await sha256("dipbu-ai|" + gunAnahtari(Date.now()) + "|" + (req.headers.get("cf-connecting-ip") || "x"))).slice(0, 24), Math.max(1, +(env.ASISTAN_GUNLUK || 20000) || 20000), ne); } catch (e) { hakHata(e); return true; }
}
export async function hakGeri(env, hak) { if (!hak || !hak.izin) return; try { await defter(env).geriVer(hak); } catch (e) { hakHata(e); } }
// İstek mağaza inceleme hesabından mı (INCELEME_EPOSTA ile giriş yapmış üye): Mankende gör aksesuar değerlendirmesi
export async function incelemeHesabi(req, env, govde) { const D = defter(env); if (!D) return false; try { const K = await kimlikBul(req, env, govde); return !!K.uye && !!(await D.incelemeMi(K.kim)); } catch (e) { return false; } }
export async function hakOlay(req, env, ad, govde) { const D = defter(env); if (!D) return; try { const K = await kimlikBul(req, env, govde); await D.olay(K.kim, ad); } catch (e) { hakHata(e); } }

/* ---------- Mağaza doğrulaması ---------- */
const b64u = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uMetin = s => b64u(new TextEncoder().encode(s));
const pemDer = pem => { const t = atob(String(pem).replace(/-----[^-]+-----/g, "").replace(/\\n/g, "").replace(/\s+/g, "")); const a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
const jwsIc = jws => { try { const p = String(jws).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); return JSON.parse(decodeURIComponent(escape(atob(p + "===".slice((p.length + 3) % 4))))); } catch (e) { return null; } };
export async function jwtImzala(alg, anahtarPem, bas, ic) {
  const giris = b64uMetin(JSON.stringify(bas)) + "." + b64uMetin(JSON.stringify(ic));
  const key = await crypto.subtle.importKey("pkcs8", pemDer(anahtarPem), alg === "ES256" ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const imza = await crypto.subtle.sign(alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(giris));
  return giris + "." + b64u(imza);
}
// Apple: App Store Server API (işlem kimliğiyle; önce canlı, bulunamazsa deneme ortamı)
export async function appleIslem(env, islemId) {
  if (!env.APPLE_IAP_KEY || !env.APPLE_IAP_KEY_ID || !env.APPLE_IAP_ISSUER) { const e = new Error("Apple satın alma doğrulaması yapılandırılmadı."); e.kod = 503; throw e; }
  const simdi = Math.floor(Date.now() / 1000), bid = env.APPLE_BUNDLE || "app.dipbu";
  const jwt = await jwtImzala("ES256", env.APPLE_IAP_KEY, { alg: "ES256", kid: env.APPLE_IAP_KEY_ID, typ: "JWT" }, { iss: env.APPLE_IAP_ISSUER, iat: simdi, exp: simdi + 1200, aud: "appstoreconnect-v1", bid });
  for (const kok of ["https://api.storekit.itunes.apple.com", "https://api.storekit-sandbox.itunes.apple.com"]) {
    const r = await fetch(kok + "/inApps/v1/transactions/" + encodeURIComponent(islemId), { headers: { authorization: "Bearer " + jwt } });
    if (r.status === 404) continue;
    /* Canlı sunucu, uygulama App Store'da yayında değilken (inceleme öncesi) aynı anahtara 401 veriyor; test (sandbox) sunucusu
       kabul ediyor (21 Aralık 2026 ölçümü). Canlıdaki 401'de test sunucusu da denenir; işlem orada da yoksa null döner. */
    if (r.status === 401 && !kok.includes("sandbox")) continue;
    if (!r.ok) { const e = new Error("Apple doğrulaması " + r.status); e.kod = 502; throw e; }
    const ic = jwsIc((await r.json()).signedTransactionInfo);
    if (!ic || ic.bundleId !== bid) return null;
    return { id: String(ic.transactionId), asil: String(ic.originalTransactionId || ic.transactionId), urun: ic.productId, platform: "ios", bitis: ic.expiresDate || 0,
      tutar: ic.price ? ic.price / 1000 : 0, para: ic.currency || "TRY", iade: !!ic.revocationDate, yeniAlim: ic.transactionReason === "PURCHASE", ortam: kok.includes("sandbox") || (ic.environment && ic.environment !== "Production") ? "test" : ic.environment ? "canli" : "", ucretsiz: ic.price === 0 };
  }
  return null;
}
// Google: Play Developer API (servis hesabıyla); abonelik ve tek seferlik ürün ayrı
let GTOKEN = null;
export async function googleErisim(env) {
  if (GTOKEN && GTOKEN.bitis > Date.now() + 60e3) return GTOKEN.t;
  let sa; try { sa = JSON.parse(env.GOOGLE_PLAY_SA || ""); } catch (e) { sa = null; }
  if (!sa || !sa.client_email || !sa.private_key) { const e = new Error("Google Play doğrulaması yapılandırılmadı."); e.kod = 503; throw e; }
  const simdi = Math.floor(Date.now() / 1000);
  const jwt = await jwtImzala("RS256", sa.private_key, { alg: "RS256", typ: "JWT" }, { iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: simdi, exp: simdi + 3600 });
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + jwt });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) { const e = new Error("Google erişimi alınamadı"); e.kod = 502; throw e; }
  GTOKEN = { t: j.access_token, bitis: Date.now() + (j.expires_in || 3600) * 1000 }; return GTOKEN.t;
}
export async function googleIslem(env, urun, belirtec) {
  const tok = await googleErisim(env), paket = env.GOOGLE_PLAY_PAKET || "app.dipbu", u = URUN[urun]; if (!u) return null;
  const kok = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" + encodeURIComponent(paket) + "/purchases/";
  const al = async yol => { const r = await fetch(kok + yol, { headers: { authorization: "Bearer " + tok } }); if (r.status === 404 || r.status === 410) return null; if (!r.ok) { const e = new Error("Google doğrulaması " + r.status); e.kod = 502; throw e; } return r.json(); };
  const onayla = async yol => { try { await fetch(kok + yol + ":acknowledge", { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: "{}" }); } catch (e) {} };
  if (u.tur === "plus") {
    const j = await al("subscriptionsv2/tokens/" + encodeURIComponent(belirtec)); if (!j) return null;
    const li = (j.lineItems || []).find(l => l.productId === urun); if (!li) return null;
    const rp = (li.autoRenewingPlan || {}).recurringPrice;   // Google bildirmezse defterdeki yürürlükteki fiyat yazılır (satinUygula)
    if (/PENDING/.test(j.subscriptionState || "")) return null;   // ödeme henüz alınmadı
    // CANCELED: yenileme kapatılmış, ödenen süre sürüyor (bitişi expiryTime)
    const aktif = /^SUBSCRIPTION_STATE_(ACTIVE|IN_GRACE_PERIOD|CANCELED)$/.test(j.subscriptionState || "");
    if (aktif && j.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED") await onayla("subscriptions/" + encodeURIComponent(urun) + "/tokens/" + encodeURIComponent(belirtec));
    return { id: String(li.latestSuccessfulOrderId || j.latestOrderId || belirtec), asil: belirtec, onceki: j.linkedPurchaseToken || "", urun, platform: "android", bitis: aktif ? Date.parse(li.expiryTime) || 0 : 0, tutar: rp ? (+rp.units || 0) + (rp.nanos || 0) / 1e9 : 0, para: (rp && rp.currencyCode) || "TRY", iade: /REVOKED/.test(j.subscriptionState || ""), ortam: j.testPurchase ? "test" : "canli" };
  }
  const j = await al("products/" + encodeURIComponent(urun) + "/tokens/" + encodeURIComponent(belirtec)); if (!j || j.purchaseState !== 0) return j && j.purchaseState === 1 ? { id: String(j.orderId || belirtec), asil: belirtec, urun, platform: "android", iade: true } : null;
  if (j.acknowledgementState !== 1) await onayla("products/" + encodeURIComponent(urun) + "/tokens/" + encodeURIComponent(belirtec));
  return { id: String(j.orderId || belirtec), asil: belirtec, urun, platform: "android", tutar: 0, para: "TRY", ortam: j.purchaseType === 0 ? "test" : "canli" };
}

/* ---------- Uç noktalar ---------- */
// Bugün: yeni görsel (n), ücretsiz çıktı (ucretsiz) / acil durum freni (sinir), küçültme kotası doldu mu (manken.js "sayac|<gün>"); okunamazsa null
async function gunlukGorsel(env) {
  try { return { ...(await env.MANKEN.get(env.MANKEN.idFromName("sayac|" + gunAnahtari(Date.now()))).kac()), sinir: frenSiniri(env) }; } catch (e) { return null; }
}
async function epostaTamamla(D, env, liste) {
  // E-postası deftere henüz yazılmamış üyeler (bu özellikten önce girenler): Uye nesnesinden okunur, deftere yazılır
  const eksik = env.UYE ? liste.filter(r => r.eposta == null).slice(0, 300) : [];
  for (let i = 0; i < eksik.length; i += 25) await Promise.all(eksik.slice(i, i + 25).map(async r => {
    let p = null; try { p = await env.UYE.get(env.UYE.idFromName(r.kim.slice(2))).profilOku(); } catch (e) { return; }
    r.eposta = (p && p.eposta) || ""; r.ad = (p && p.ad) || ""; r.saglayici = (p && p.saglayici) || r.kim.slice(2).split(":")[0];
    await D.bilgiYaz(r.kim, r.eposta, r.ad, r.saglayici);
  }));
}
export async function hakIstek(req, env, url, cevap, izinli) {
  const D = defter(env); if (!D) return cevap({ hata: "Haklar şu an kapalı." }, 503, izinli);
  const yol = url.pathname;
  try {
    // Mağaza bildirimleri (Apple App Store Server Notifications V2, Google RTDN): içerik değil, mağazadan yeniden okunan işlem esas
    if (yol === "/hak/bildirim/apple" && req.method === "POST") {
      const j = await req.json().catch(() => ({})), p = jwsIc(j.signedPayload), ti = p && p.data && jwsIc(p.data.signedTransactionInfo);
      if (!ti || !ti.transactionId) return cevap({ ok: true }, 200, "");
      const s = await appleIslem(env, ti.transactionId).catch(() => null); if (!s) return cevap({ ok: true }, 200, "");
      const kim = await D.satinHesabi(s.asil, s.onceki); if (kim) await D.satinUygula(kim, s, { yol: "bildirim" });
      return cevap({ ok: true }, 200, "");
    }
    if (yol === "/hak/bildirim/google" && req.method === "POST") {
      if (env.GOOGLE_RTDN_ANAHTAR && url.searchParams.get("a") !== env.GOOGLE_RTDN_ANAHTAR) return cevap({ hata: "izin yok" }, 403, "");
      const j = await req.json().catch(() => ({})); let m = null; try { m = JSON.parse(atob((j.message && j.message.data) || "")); } catch (e) {}
      const n = m && (m.subscriptionNotification || m.oneTimeProductNotification), urun = n && (n.subscriptionId || n.sku), tok = n && n.purchaseToken;
      if (m && m.voidedPurchaseNotification) await googleIade(env, D).catch(() => 0);   // iade: liste Google'dan okunur (api/google-satis.js)
      if (!urun || !tok) return cevap({ ok: true }, 200, "");
      const s = await googleIslem(env, urun, tok).catch(() => null); if (!s) return cevap({ ok: true }, 200, "");
      const kim = await D.satinHesabi(s.asil, s.onceki); if (kim) await D.satinUygula(kim, s, { yol: "bildirim" });
      return cevap({ ok: true }, 200, "");
    }
    if (!izinli) return cevap({ hata: "izin yok" }, 403, "");
    // Yönetim: parolanın tuzlu özeti Worker'ın gizli değişkeninde (YONETIM_PAROLA_OZETI); boşsa kapalı
    if (yol.startsWith("/hak/yonetim/")) {
      const ret = await yonetimRet(req, env); if (ret) return cevap({ hata: ret }, 403, izinli);   // api/yonetim.js
      if (yol === "/hak/yonetim/ozet" && req.method === "GET") return cevap(await D.ozet(), 200, izinli);
      // Genel özet: sayfaya hesap kimliği, avatar ya da görsel adresi verilmez
      if (yol === "/hak/yonetim/genel" && req.method === "GET") {
        const o = await D.genel(); await epostaTamamla(D, env, o.uyeler);
        o.kapasite = await gunlukGorsel(env); o.geri = await geriDeneOku(D);
        { const y = await guncellemeOku(D); o.guncelleme = { anahtar: !!env.GITHUB_ANAHTAR, bitis: y.bitis || 0, hata: y.hata || "", donem: y.donem || 0, n: y.n || 0, ilk: y.ilk || 0 }; }   // api/guncelleme.js
        o.fiyatMagaza = await fiyatAnahtar(env, D); o.fiyatGoogle = await fiyatAnahtar(env, D, "google"); o.googleSatis = await googleSatisOku(env, D);   // api/magaza-fiyat.js
        o.izleme = await izlemeOzet(D);   // api/izleme.js
        o.fatura = await faturaOku(env, D).catch(() => null);   // api/fatura.js
        return cevap(Object.assign(o, { uyeler: o.uyeler.map(r => ({ no: r.no, saglayici: r.saglayici || r.kim.slice(2).split(":")[0], kupon: r.kod || "", bakiye: (r.jeton || 0) + (r.hediye || 0), eposta: r.eposta || "", ad: r.ad || "", olusturma: r.olusturma || 0, son: r.son || 0, plus: !!r.plus, plusBitis: r.plus_bitis || 0, bedelsiz: r.bedelsiz, inceleme: !!r.inceleme_hesap, sinirsiz: !!r.sinirsiz,
          odenen: r.odenen, diger: r.diger, test: r.test, testTL: r.testTL, jeton: r.tuketilen, mankende: r.mankende, kendinde: r.kendinde, avatar: r.avatar, usd: r.usd })) }), 200, izinli);
      }
      if (yol === "/hak/yonetim/uyeler" && req.method === "GET") {
        const liste = await D.uyeListe();
        await epostaTamamla(D, env, liste);
        return cevap({ at: Date.now(), uyeler: liste.map(r => ({ eposta: r.eposta || "", ad: r.ad || "", saglayici: r.saglayici || r.kim.slice(2).split(":")[0], olusturma: r.olusturma || 0, son: r.son || 0,
          kupon: r.kod || "", plus: !!r.plus, plusBitis: r.plus_bitis || 0, jeton: (r.jeton || 0) + (r.hediye || 0), sinirsiz: !!r.sinirsiz, inceleme: !!r.inceleme_hesap })) }, 200, izinli);
      }
      if (yol === "/hak/yonetim/magazalar" && req.method === "GET") return cevap(await magazaListe(env), 200, izinli);   // api/magaza.js
      { const v = /^\/hak\/yonetim\/kombinvideo\/(kadin|erkek)\.mp4$/.exec(yol); if (v && req.method === "GET") { const b = await kombinVideoIzle(env, v[1]); if (!b) return cevap({ hata: "Video okunamadı." }, 404, izinli);
        return new Response(b, { headers: { "content-type": "video/mp4", "cache-control": "no-store", "access-control-allow-origin": izinli, vary: "Origin" } }); } }
      if (yol === "/hak/yonetim/kombinvideo" && req.method === "GET") return cevap(await kombinVideoListe(env, D), 200, izinli);   // günün kombin videoları (api/kombin-video.js)
      const g = await req.json().catch(() => ({}));
      if (yol === "/hak/yonetim/kombinvideo" && req.method === "POST") { const r = g.eposta !== undefined ? await kombinVideoKime(env, D, g.eposta, env.BILDIRIM ? env.BILDIRIM.get(env.BILDIRIM.idFromName("merkez")) : null) : await kombinVideoDur(env, D, g); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/gk" && req.method === "GET") return cevap(await gkYonetim(env), 200, izinli);   // günün kombinleri ve görsel denetimi (api/manken.js)
      if (yol === "/hak/yonetim/gkred" && req.method === "POST") { const r = await gkYonetim(env, g); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/magaza" && req.method === "POST") { const r = await magazaIstek(env, D, g); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/kod" && req.method === "POST") { const r = await D.kodEkle(g.ad, g.jeton, g.oran); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/genelayar" && req.method === "POST") { const r = await D.genelAyarYaz(g); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/hediye" && req.method === "POST") { const r = await D.hediyeUret(g.adet, g.jeton, g.ad); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/fiyat" && req.method === "POST") { const r = await fiyatIstek(env, D, g); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/ayar" && req.method === "POST") { if (g.uygulama !== undefined) return cevap({ uygulama: await D.uygulamaYaz(!!g.uygulama) }, 200, izinli); if (g.pazartesi !== undefined) { const r = await D.haftaYaz(g.pazartesi); return cevap(r, r.hata ? 400 : 200, izinli); } if (g.odeme === undefined) return cevap({ hata: "Ayar yok." }, 400, izinli); return cevap({ odeme: await D.odemeYaz(!!g.odeme) }, 200, izinli); }
      if (yol === "/hak/yonetim/metin" && req.method === "GET") return cevap({ gecmis: await D.metinGecmis() }, 200, izinli);
      if (yol === "/hak/yonetim/metin" && req.method === "POST") { const m = metinDenet(g), r = m.hata ? m : await D.metinYaz(m); return cevap(r, r.hata ? 400 : 200, izinli); }   // api/metin.js
      if (yol === "/hak/yonetim/uye" && req.method === "POST") { const r = await D.uyeBak(g.no); return cevap(r, r.hata ? 404 : 200, izinli); }
      if (yol === "/hak/yonetim/uyejeton" && req.method === "POST") { const r = await D.uyeJeton(g.no, g.adet, g.neden); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/uyeyz" && req.method === "POST") { const r = await D.uyeYz(g.no, g.kapali === true); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/uyeplus" && req.method === "POST") { const r = await D.uyePlus(g.no, g.gun); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/uyegeri" && req.method === "POST") { const r = await geriIstek(env, D, g, bildirimUye); return cevap(r, r.hata ? 400 : 200, izinli); }   // api/geri.js
      if (yol === "/hak/yonetim/koddurum" && req.method === "POST") { const r = await D.kodDurum(g.kod, g.kapali === true); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/kodtakip" && req.method === "POST") { const r = await D.kodTakip(g.kod, g.kapali === true); return cevap(r, r.hata ? 400 : 200, izinli); }
      if (yol === "/hak/yonetim/kodoran" && req.method === "POST") { const r = await D.kodOran(g.kod, g.oran); return cevap(r, r.hata ? 400 : 200, izinli); }
      return cevap({ hata: "yok" }, 404, izinli);
    }
    const g = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    // Influencer'ın takip sayfası (takip.html): anahtar adrese değil gövdeye yazılır, kayıtlara düşmez
    if (yol === "/hak/takip" && req.method === "POST") {
      if (env.RL) { const { success } = await env.RL.limit({ key: "takip|" + (req.headers.get("cf-connecting-ip") || "x") }); if (!success) return cevap({ hata: "Çok sık açıldı. Bir dakika sonra yeniden dene." }, 429, izinli); }
      const r = await D.takip(String(g.a || "")); return cevap(r || { hata: "Bu bağlantı geçerli değil." }, r ? 200 : 404, izinli);
    }
    if (yol === "/hak/hafta" && req.method === "GET") return cevap(await D.hafta(), 200, izinli);
    const K = await kimlikBul(req, env, g);
    if (yol === "/hak/durum" && req.method === "GET") {
      const d = await D.durum(K.kim, K.uye ? K.cihaz : ""); if (d.plus || !(await googleUye(env, D, K.kim).catch(() => false))) return cevap(d, 200, izinli);
      return cevap(await D.durum(K.kim, ""), 200, izinli);   // Google'da yenilenmiş olabilir
    }
    if (yol === "/hak/bildir" && req.method === "POST") { const r = await D.bildirYaz(K.kim, g); return cevap(r, r.hata ? 400 : 200, izinli); }
    if (yol === "/hak/olay" && req.method === "POST") {
      const ad = String(g.ad || ""); if (!OLAY_ISTEMCI.has(ad)) return cevap({ hata: "Bilinmeyen olay." }, 400, izinli);
      const kod = ad === "davet_tik" ? String(g.kod || "").trim().toUpperCase() : "";
      if (ad === "davet_tik" && !/^[A-Z0-9_-]{2,24}$/.test(kod)) return cevap({ hata: "Kupon geçersiz." }, 400, izinli);
      await D.olay(ad === "davet_tik" ? null : K.kim, ad, g.deger, kod || undefined); if (kod && !K.uye && K.cihaz) await D.davetIz(K.cihaz, kod);
      if (ad === "magaza_git" && /^[a-z0-9_-]{2,40}$/.test(g.magaza || "")) await D.magazaTik(g.magaza);   // hangi mağaza: kimliksiz günlük toplam
      return cevap({ ok: true }, 200, izinli);   // davet tıklamasının sayacı kimliksizdir
    }
    if (yol === "/hak/davet" && req.method === "POST") {
      const ik = String(g.kod || "").trim().toUpperCase();
      // Mağaza inceleme kodu ve deneme kodu: tuzlu özetleri gizli değişkende (api/ozet.js); tanımlı değilse bu kodlar çalışmaz
      const ozel = await ozelKod(req, env, ik); if (ozel === "sinir") return cevap({ hata: COK_SIK }, 429, izinli);
      if (ozel === "test") {
        if (!K.uye && !K.cihaz) return cevap({ hata: "Kod bu cihazda kullanılamadı. Uygulamayı güncelleyip yeniden dene." }, 400, izinli);
        const r = await D.sinirsizAc(K.kim); return cevap(r.ok ? { ok: true, sinirsiz: true, durum: r.durum } : { hata: r.hata }, r.ok ? 200 : 400, izinli);
      }
      if (ozel === "inceleme") {
        if (!K.uye && !K.cihaz) return cevap({ hata: "Kod bu cihazda kullanılamadı. Uygulamayı güncelleyip yeniden dene." }, 400, izinli);
        const r = await D.inceleme(K.kim); return cevap(r.ok ? { ok: true, plus: true, gun: r.gun, durum: r.durum } : { hata: r.hata }, r.ok ? 200 : 400, izinli);
      }
      if (!K.uye) { if (K.cihaz) await D.davetIz(K.cihaz, g.kod); return cevap({ hata: "Kupon için üye olmalısın.", giris: true }, 401, izinli); } const r = await D.davet(K.kim, g.kod, K.cihaz); return cevap(r.ok ? { ok: true, hediye: r.hediye || 0, hediyeKod: !!r.hediyeKod, jeton: r.jeton || 0, durum: r.durum } : { hata: r.hata }, r.ok ? 200 : 400, izinli); }
    if ((yol === "/hak/satin" || yol === "/hak/geriyukle") && req.method === "POST") {
      // Satın alma girişsiz de olur (bu cihaza yazılır; giriş yapınca hesaba geçer). Cihaz kimliği olmayan istek kabul edilmez.
      if (!K.uye && !K.cihaz) return cevap({ hata: "Satın alma doğrulanamadı. Uygulamayı güncelleyip yeniden dene." }, 400, izinli);
      const liste = yol === "/hak/satin" ? [g] : (Array.isArray(g.islemler) ? g.islemler.slice(0, 20) : []);
      let son = null, sayi = 0, baska = null, bitti = null; const hatalar = [], o = yol === "/hak/satin" ? { yol: "satin", girissiz: !K.uye } : { yol: "geri", sor: g.sor === true, girissiz: !K.uye };
      for (const x of liste) {
        const platform = x.platform || g.platform, urun = String(x.urun || ""); if (!URUN[urun]) { hatalar.push("Bilinmeyen ürün."); continue; }
        const s = platform === "ios" ? await appleIslem(env, String(x.islem || "")) : platform === "android" ? await googleIslem(env, urun, String(x.belirtec || "")) : null;
        if (!s || s.urun !== urun) { hatalar.push("Satın alma doğrulanamadı."); continue; }
        const r = await D.satinUygula(K.kim, s, o); if (r.hata) { hatalar.push(r.hata); if (r.baska) baska = { baska: true, hesap: r.hesap }; if (r.bitti) bitti = { bitti: true }; continue; }
        son = r.durum; sayi++;
      }
      if (!son) return cevap({ hata: hatalar[0] || "Geri yüklenecek satın alma bulunamadı.", ...(baska || bitti) }, 400, izinli);
      return cevap({ ok: true, sayi, durum: son }, 200, izinli);
    }
    return cevap({ hata: "yok" }, 404, izinli);
  } catch (e) {
    return cevap({ hata: e.kod === 503 ? e.message : "Şu an bağlanılamadı. Biraz sonra yeniden dene.", ayrinti: String((e && e.message) || e).slice(0, 160) }, e.kod || 500, izinli);
  }
}
