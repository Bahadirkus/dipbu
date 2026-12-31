/* Yayın kapısının iki kararı (22 Aralık 2026):
   1) veriMi: son başarılı yayından bu yana ana dalda YALNIZ kendiliğinden yazılan ürün verisi mi değişti? (testler.yml, "hazirla")
      Bütün gönderimler dipbu-bot'tan olmalı VE değişen her dosya üretilen dosya olmalı. Kanıtlanamazsa hayır: bütün testler zorunlu.
   2) uyariMi: yalnız veri yayınında kalan bir test yayını durdurmadan uyarı olabilir mi?
      Kod aynı olduğundan bu test canlıdaki siteyle de kalırdı; eski fiyatı canlıda tutmak daha kötüdür. Yalnız aşağıdaki başlıklar;
      adında ürün, fiyat, stok, beden, sepet, JS hatası geçen test her zaman durdurur. Yeni eklenen test de kendiliğinden durdurur. */
const BOT = "dipbu-bot@users.noreply.github.com";
const URETILEN = /^(?:data\/(?!uygulama\.js|stores)[\w./-]+|tools\/feed\/last-run\.json|sitemap\.xml|(?:[\w-]+\/)*[\w-]+\.html)$/;
const veriMi = (yazar, dosya) => yazar.length > 0 && dosya.length > 0 && yazar.every(y => y === BOT) && dosya.every(d => URETILEN.test(d));
const ILGISIZ = /^(?:AI senaryo|AI kalite|AI geçmiş|AI eşitleme|AI sınırı|AI kombin|AI|günün kombini|kombin çeşitliliği|kombin paylaş|kombin|fotoğraftan kombin|mağazadan kombin|foto|mankende gör|Kendinde gör|üyelik|jeton ekranı|haklar|profil|kişi formu|bildirim|uygulama bildirimi)(?: \([^)]*\))?:/;
const KRITIK = /fiyat|stok|tüken|sepet|beden|numara|ürün|mağaza|indirim|bağlant|JS hatası|çizim|yanlış|\bTL\b/i;
// Kampanya duyurusunun gün ve saat yazısı uydurma kampanyalarla denenir; ürün fiyatına dokunmaz
const KAMPANYA = /^kampanya: (?:mağaza sayfasında yalnız geçerli olanlar|gün içinde bitenin saati yazar)/;
// Ürün sayfasındaki "Kendinde gör" düğmesinin denemeleri: ürün, fiyat, stok ve sepet göstermez. 31 Aralık'ta biri yüzünden fiyatlar sabaha kadar canlıya çıkmadı.
// "Uygun olmayan üründe hiç yok" burada değildir: yeni gelen iç giyimde düğme çıkarsa yayın durmalı
const KENDINDE = /^ürün sayfası(?: Kendinde gör| \(uygulama\))?: (?:Kendinde gör düğmesi|kalan jeton|dokununca yalnızca o ürün|görsel iki parmakla|Slazenger ürününde düğme|jeton sayacı|ürüne uyan avatar|avatarı olmayan|girişsiz|girişli ama)/;
const uyariMi = ad => KAMPANYA.test(ad) || KENDINDE.test(ad) || ILGISIZ.test(ad) && !KRITIK.test(ad.replace(/^[^:]*:/, ""));
module.exports = { veriMi, uyariMi };

if (require.main === module) {   // node tools/yayin-kapisi.js <çıplak git klasörü> <canlıdaki commit> <yeni commit>  → 1 / 0
  const [, , g, a, b] = process.argv; let r = false;
  try {
    const git = (...k) => require("child_process").execFileSync("git", ["-c", "core.quotepath=off", "-C", g, ...k], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\n").filter(Boolean);
    if (/^[0-9a-f]{40}$/.test(a) && /^[0-9a-f]{40}$/.test(b)) {
      git("merge-base", "--is-ancestor", a, b);
      const y = git("log", "--format=%ae", a + ".." + b), d = git("diff", "--name-only", "--no-renames", a, b); r = veriMi(y, d);
      console.error(y.length + " gönderim, " + d.length + " dosya; üretilmeyen: " + (d.filter(x => !URETILEN.test(x)).slice(0, 5).join(", ") || "yok"));
    }
  } catch (e) { console.error("karşılaştırılamadı: " + e.message.split("\n")[0]); }
  console.log(r ? 1 : 0);
}
