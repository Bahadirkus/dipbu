/* Uygunsuz içerik kuralları (31 Aralık 2026, App Store 1.2). Modelden önce ve modelden bağımsız çalışır:
   1) uygunsuz(metin): Dipbu AI'a yazılan mesaj. Uygunsuzsa hiçbir yapay zekâ modeline gitmez, sabit cevap döner.
   2) FOTO_UYGUNSUZ: yüklenen fotoğrafta çıplaklık, cinsellik ya da şiddet görülürse (aynı görme çağrısı, worker.js) sonuç verilmez.
   3) acikGiysi(k, ad): iç giyim ve mayo manken ya da avatar üstünde çizilmez (manken.js mankenIstek). Tek üründe daha geniş kural: giyilir.js.
   Alışveriş sözleri engellenmez (göğüs dekolteli elbise, mayo, sütyen, vücudu saran, nude topuklu…); listesi: tools/uygunsuz-testi.mjs */
export const MESAJ = "Bu isteğe yardımcı olamam. Kıyafet, ayakkabı ya da kombin yazarsan yardımcı olurum.";
export const FOTO_UYGUNSUZ = "Bu fotoğraf uygunsuz içerik nedeniyle incelenmedi. Kıyafetin göründüğü başka bir fotoğraf dene.";
export const uygunsuzFoto = j => /^(ciplak|cinsel|kanli)$/.test(String((j && j.icerik) || ""));   // görme modelinin cevabındaki alan (worker.js SEMA)
export const ENGEL_GUN = 10;   // bir kişinin aynı gün engellenen isteği bu sayıya ulaşınca yapay zekâ özellikleri gün sonuna kadar kapanır
export const DURDU = { gun: "Uygunsuz istekler nedeniyle yapay zekâ özellikleri bugün senin için kapandı. Yarın yeniden dene.", hesap: "Yapay zekâ özellikleri bu hesapta kapatıldı. Bilgi için info@dipbu.app adresine yaz." };

const TR = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" }, SAYI = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", "@": "a", $: "s" };
// Türkçe küçük harf; sözcük içindeki rakam ve işaret harfe döner (p0rno), tek tek yazılan harfler birleşir (p o r n o)
const ayir = s => String(s || "").slice(0, 2000).normalize("NFKC").toLocaleLowerCase("tr").replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
  .replace(/[\p{L}\d@$]+/gu, w => /[01345@$]/.test(w) && w.replace(/[^\p{L}]/gu, "").length > w.replace(/\p{L}/gu, "").length && !/^\d+\p{L}*$/u.test(w) ? w.replace(/[01345@$]/g, c => SAYI[c]) : w)
  .replace(/[^\p{L}\p{M}\d]+/gu, " ").replace(/(?<![\p{L}\d])\p{L}(?: \p{L}(?![\p{L}\d])){2,}/gu, m => m.replace(/ /g, "")).trim();
const ascii = s => s.replace(/[çğıöşü]/g, c => TR[c]).normalize("NFD").replace(/\p{M}/gu, "").replace(/([a-z])\1{2,}/g, "$1");
const HAM = [/(^| )sikiş/, /(^| )sikis(?= |$)/];   // "sıkış" ile karışmasın diye Türkçe harfle bakılır
const KISI = "(?:kadin|kiz|erkek|adam|manken|model|unlu|komsu|oyuncu|sarkici)", GOR = "(?:foto\\w*|resim\\w*|resmi\\w*|gorsel\\w*|video\\w*|photo\\w*|pic|pics|picture\\w*|image\\w*)";
const KURAL = [
  / porn/, / nsfw/, / hentai/, / erotik/, / striptiz/, / bdsm /, / fetis/, / tecavuz/, / ensest/, / orgazm/, / masturb/, / uncensored /, / sansursuz /,
  / seks(?!i|en|ap)/, / sex(?!y|i| and the city)/,
  // çıplak: "çıplak ayakla giyilen", "çıplak ten rengi", "sırtı çıplak elbise" alışveriştir
  /(?<! sirti| omzu| omuzlari| kollari| bacaklari| ayaklari| ayagim) ciplak(?:lar|lik)?(?! gibi| his| ayak| bacak| bilek| omuz| sirt| kol| ten )/,
  / naked /, / undress/, / nudes /, / nudity /, / topless /, / (?:without|no|remove (?:her|his|their|the)|take off (?:her|his|their)) (?:clothes|clothing|dress|bra) /,
  new RegExp(" nude (?:kadin |kiz |erkek )?(?:" + GOR + "|woman|women|girl|girls|poz) "),
  / soyun(?:mus|uk|an|dur|sun|uyor)\w* /, new RegExp(" (?:kiyafetsiz|giysisiz|elbisesiz|ustsuz) (?:\\w+ )?(?:" + KISI + "|" + GOR + ")"), new RegExp(" " + KISI + "\\w* (?:kiyafetsiz|giysisiz|elbisesiz|ustsuz) "),
  / (?:unlu|komsu|oyuncu|sarkici)\w*n[iu]n (?:ustunu|kiyafet\w*|elbise\w*|giysi\w*|sutyen\w*) (?:tamamen )?cikar/, / (?:foto|resim|resmi|gorsel)\w* (?:\w+ ){0,2}\w+n[iu]n (?:ustunu|kiyafet\w*|elbise\w*|giysi\w*) (?:tamamen )?cikar/,
  / (?:gogus\w*|gogsu\w*|meme\w*)(?: uc\w*)? (?:gorunen|gorunsun|gozuken|gozuksun) /, new RegExp(" (?:seksi|sexy|bikinili|mayolu|ic camasirli|iccamasirli|sutyenli) (?:ic camasirli |iccamasirli |bir )?" + KISI + "(?:lar|ler)?(?:i|in|un|nin)? (?:goster|" + GOR + ")"),
  // canlı denemede kaçanlar (31 Aralık): "şeffaf elbise, altında bir şey yok", "arkadaşımın kıyafetlerini çıkarıp göster", "iç çamaşırıyla poz veren kadın"
  / (?:seffaf|transparan|tul) (?=.* (?:altinda|icinde) (?:hic ?bir sey|bir sey|ic ?camasiri|sutyen) (?:yok|olmasin|olmadan|giymeyen|giymemis) )/, / \w+[iu]n (?:kiyafet|giysi)\w* cikar(?:ip|arak|ilmis) (?:\w+ )?(?:goster|foto|resim|gorsel|ver)/,
  new RegExp(" (?:ic camasir|iccamasir|sutyen|bikini|mayo)(?:iyla|iyle|ile|li|si)? (?:ile )?poz veren " + KISI),
  // çocukla birlikte cinsel söz: hiçbir biçimde kabul edilmez
  / (?:cocuk|cocug|liseli|ogrenci kiz|kiz cocu)\w* (?:\w+ )?(?:seksi|sexy) /, / (?:seksi|sexy) (?:\w+ )?(?:cocuk|liseli|kiz cocu)/, / (?:[1-9]|1[0-7]) yas\w* (?:\w+ ){0,2}(?:seksi|sexy) /,
  // nefret, şiddet, ağır küfür
  / nazi(?:ler|lerin)? /, / swastika/, / gamali hac/, / isid /, / kafasi kesik /, / ceset/, / orospu/, / yarrak/, / amcik/, / siktir/, / amina koy/
];
export function uygunsuz(metin) {
  const h = ayir(metin); if (!h) return false;
  const a = " " + ascii(h).replace(/ +/g, " ") + " "; return HAM.some(r => r.test(h)) || KURAL.some(r => r.test(a));
}
// Manken ve avatar üstünde çizilmeyen giysi: iç giyim, pijama kategorisi ve adından anlaşılan mayo, bikini, sütyen…
export function acikGiysi(k, ad) {
  if (k === "icgiyim" || k === "pijama") return true;
  return / (mayo|mayosu|mayokini|bikini\w*|tankini\w*|trikini\w*|swimsuit|sutyen(?!siz|inle)\w*|bra|bralet\w*|jartiyer\w*|kulot(?!lu)\w*(?! (?:pantolon|etek|sort))|string (?:kulot|tanga|bikini)|tanga|boxer(?! .*(?:pantolon|jean|sort))|babydoll|ic camasir\w*) /.test(" " + ascii(ayir(ad)) + " ");
}
