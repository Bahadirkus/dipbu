/* Yazılan mesajı anlama (27 Aralık 2026, Bahadır'ın kararı): sohbete yazılan her mesajı önce yapay zekâ okur (/asistan/anla). Model önceki mesajları
   ve panodaki kombini görür, yalnızca NE istendiğini alanlara ayırır; ürün, fiyat ya da stok yazmaz. İsteği uygulamanın kuralları uygular ve denetler
   (assets/app.js niyetUygula). Cevap gelmez ya da bozuk gelirse uygulama mesajı kendi kurallarıyla okur. Yazı saklanmaz. */
import { cagir, yapay, yanit } from "./yapay.js";
import { metinUsd } from "./maliyet.js";
import { HIZMET_ISTEM, hizmetCevap } from "./hizmet.js";
export const MODEL_ANLA = "@cf/deepseek-ai/deepseek-v4.1-flash-1214", anlaModeli = env => (env && env.MODEL_ANLA) || MODEL_ANLA;
const RENK = ["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej", "krem", "kirmizi", "bordo", "pembe", "mor", "sari", "turuncu"];
const IS = ["yeni", "degistir", "urun", "diger"], KISI = ["kadin", "erkek", "kiz", "oglan", "cocuk", "belirsiz"], ISLEM = ["degistir", "ekle", "cikar", "kalsin"];
const duz = (s, n) => String(s === undefined || s === null ? "" : s).replace(/[\s|{}<>]+/g, " ").trim().slice(0, n);
export const ANLA_ISTEM = `Dipbu bir giyim alışverişi uygulamasıdır. Kullanıcı sohbete günlük dille, yazım hatasıyla, noktalamasız yazar. Son mesajında NE istediğini alanlara ayır. Ürün, fiyat, marka uydurma; mesajda olmayan isteği ekleme, yazılan hiçbir isteği atlama. Önceki mesajlar ve paneldeki kombin yalnızca son mesajı anlamak içindir.

is:
- yeni: baştan bir kombin istiyor (kombin yap, ne giysem, bir yere/güne/kişiye giyim). Panelde kombin varken başka kişi, başka yer ya da "kombin bul/yap" diyorsa da yeni.
- degistir: paneldeki kombini değiştiriyor (parça, renk, fiyat, beden, stil) ya da beğenmedi.
- urun: kombin değil, tek bir ürün türüne bakmak istiyor ("3000 tl altı siyah bot", "siyah topuklu bakıyorum"). Panelde kombin varken "ayakkabı siyah olsun" urun değil degistir'dir.
- diger: kombin ya da ürün istemiyor: selam, sohbet ya da soru (iade, kargo ücreti, sipariş, ödeme, üyelik, Dipbu Plus, jeton). "Kargo pantolon" üründür.
kisi: kıyafeti giyecek kişi. Son mesajda yazıyorsa: kadin, erkek, kiz (kız çocuk), oglan (erkek çocuk), cocuk (cinsiyeti yazılmamış). 16 yaş ve üstü çocuk yetişkindir. Yazmıyorsa belirsiz. "Sevgilimle, arkadaşlarla gidiyorum" diyen kendisi giyer: belirsiz. "Eşime/eşim için": paneldeki kişinin karşı cinsi.
yer, butce, beden, yas, magaza, mevsim: YALNIZ son mesajda yazıyorsa doldur; panelde ya da önceki mesajlarda olanı tekrarlama.
yer: kombinin yeri ya da günü, en yakın olan: iş görüşmesi, toplantı, ofis, düğün, nişan, kına, mezuniyet, cenaze, akşam yemeği, randevu, doğum günü, bayram, konser, parti, yılbaşı, okul, günlük, hafta sonu, seyahat, tatil, plaj, spor, koşu, yoga, maç, kamp, kayak, evde rahat, hediye (yalnız hediye alacaksa). Yazmıyorsa boş. Mevlit, taziye: cenaze. Sinema, buluşma: randevu. Gezi: seyahat. Yalnız şehir, ülke, ada, bölge adı yazdıysa ("Roma kombini", "erkek Bali kombini yap"; Bali bir adadır): tatil; kayak merkezi: kayak.
gidilen: son mesajda gidilecek ya da bulunulacak yerin adı (şehir, ülke, ada, bölge, kayak merkezi: Roma, Kars, Ege), yoksa boş. Mağaza ve marka adı yer değildir.
derece: gidilen doluysa o yerde o tarihteki olağan gündüz sıcaklığı (°C tam sayı): ay ya da mevsim yazdıysa o zaman ("kışın": ocak, "yazın": temmuz), yazmadıysa bugünün ayı. Güney yarımkürede mevsim terstir, tropiklerde yıl boyu sıcaktır, yüksek yerler soğuktur. gidilen boşsa 0.
stil: istenen genel hava: sade, rahat, şık, spor, klasik, sokak, genç. Yalnız bütün kombin için söylendiyse.
mevsim: kis, ilkbahar, yaz, sonbahar; yazdıysa ya da belliyse (soğuk, üşürüm: kis), yoksa boş. Gidilen yerin mevsimini buraya yazma.
renkli: renkli, canlı istiyorsa true. renk: bütün kombin için istenen renk ("siyah ağırlıklı": siyah).
ucuz: daha uygun fiyat, ucuz, "param az" diyorsa true. butce: yazılan toplam tutar (TL), yoksa 0. "5 bin" 5000.
beden: yazılan bedenler ("L", "42", ayakkabı için "39 numara"). yas: çocuğun yaşı, yoksa 0. magaza: yazılan mağaza ya da marka (ek almadan: koton, flo).
istemez: bütün kombinde istenmeyen parça, renk ya da özellik ("takım elbise", "siyah", "topuklu", "payetli").
hepsi: true: kombini beğenmedi, başkasını istiyor ("beğenmedim", "farklı yap", "gerisini değiştir").
parcalar: yalnız son mesajda değişmesi, kalması, eklenmesi ya da çıkması istenen parçalar (yalnız bedeni yazılan parça girmez). Her biri:
- parca: paneldeki parçanın adı ya da türü: üst, alt, elbise, ayakkabı, çanta, mont, ceket, küpe, atkı, şapka... "Üstü, üstteki" üst; "altı" alt.
- islem: degistir (rengi, türü, özelliği değişsin ya da başkası gelsin) | ekle (panelde yok, eklensin) | cikar (kombinden çıksın: "çanta olmasın", "çantayı çıkar") | kalsin (aynen dursun: "kalsın", "beğendim").
- tur: istenen belli tür (sneaker, babet, bot, etek, gömlek, jean, kumaş pantolon, sweatshirt); "pantolon yerine etek": parca pantolon, tur etek. Yoksa boş.
- renk: istenen renk. "Siyah kalsın": islem kalsin, renk siyah. "Ayakkabıyla aynı renk": o parçanın paneldeki rengi.
- ton: acik ya da koyu ("biraz daha açık renk": acik). Rengi yazdıysa ("açık mavi") boş bırak, renk mavi.
- ozellik: istenen özellikler: büyük, küçük, dar, bol, kalın, ince, uzun, kısa, sade, desenli, spor, klasik, rahat, ucuz, topuksuz...
- istenmeyen: o parçada istenmeyen özellik, renk ya da tür: "çok büyük olmasın": büyük; "siyah olmasın": siyah; "jean olmasın": jean; "çok kalın olmuş": kalın; "çok pahalı": pahalı.
Özellik ya da renk istenmiyorsa islem cikar DEĞİL degistir'dir. "X istemem Y olsun": parca X, islem degistir, tur Y.
arama: is urun ise kısa arama ("siyah bot 3000 TL altı").
${HIZMET_ISTEM}

Örnek. Panel: Kadın; üst: siyah kazak; ayakkabı: topuklu; çanta. Mesaj: "topuklu giyemem cantada cok büyük birde renkli olsun ayakkabı 39 numra"
{"is":"degistir","kisi":"belirsiz","yer":"","gidilen":"","derece":0,"stil":[],"mevsim":"","renkli":true,"renk":"","ucuz":false,"butce":0,"beden":["39 numara"],"yas":0,"magaza":"","istemez":["topuklu"],"hepsi":false,"parcalar":[{"parca":"çanta","islem":"degistir","tur":"","renk":"","ton":"","ozellik":[],"istenmeyen":["büyük"]}],"arama":"","cevap":""}
Yalnızca JSON döndür.`;
const YAZI = { type: "string" }, DIZI = n => ({ type: "array", maxItems: n, items: YAZI });
export const ANLA_SEMA = { type: "object", properties: { is: { type: "string", enum: IS }, kisi: { type: "string", enum: KISI }, yer: YAZI, gidilen: YAZI, derece: { type: "integer" }, stil: DIZI(3), mevsim: YAZI, renkli: { type: "boolean" }, renk: YAZI, ucuz: { type: "boolean" },
  butce: { type: "integer" }, beden: DIZI(4), yas: { type: "integer" }, magaza: YAZI, istemez: DIZI(5), hepsi: { type: "boolean" },
  parcalar: { type: "array", maxItems: 7, items: { type: "object", properties: { parca: YAZI, islem: { type: "string", enum: ISLEM }, tur: YAZI, renk: YAZI, ton: YAZI, ozellik: DIZI(3), istenmeyen: DIZI(3) }, required: ["parca", "islem", "tur", "renk", "ton", "ozellik", "istenmeyen"] } },
  arama: YAZI, cevap: YAZI }, required: ["is", "kisi", "yer", "gidilen", "derece", "stil", "mevsim", "renkli", "renk", "ucuz", "butce", "beden", "yas", "magaza", "istemez", "hepsi", "parcalar", "arama", "cevap"] };

const KIM = { kadin: "Kadın", erkek: "Erkek", kiz: "Kız çocuk", oglan: "Erkek çocuk" };
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const bugunAy = () => new Date(Date.now() + 3 * 3600e3).getUTCMonth();
/* Gidilen yer mevsimin önüne geçer ("bali kombini" aralıkta yazlıktır): modelin yazdığı sıcaklık mevsime burada çevrilir. Kişi havayı ya da
   giysiyi kendisi yazdıysa ("soğuk olur", "yazlık", "plaj") o geçerlidir. "Kışın Bali" zamandır: Bali kışın da sıcaktır. */
const sadeYazi = s => " " + String(s || "").toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" })[c]).replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ") + " ";
export const havaYazdi = metin => /\s(yazlik\w*|plaj\w*|deniz|denize|denizde|havuz\w*|sicak\w*|kislik\w*|kayak\w*|kar|karda|karli|soguk\w*|ayaz\w*|usur\w*|usume\w*|usuyo\w*)\s/.test(sadeYazi(metin));
export const dereceMevsim = (d, ay) => d >= 21 ? "yaz" : d < 13 ? "kis" : ay >= 1 && ay <= 5 ? "ilkbahar" : "sonbahar";
// Mesajda yerden ve kişiden başka istek yok mu ("erkek bali kombini yap"): model yine de parti ya da şık yazabiliyor, uydurduğu alınmaz
const DOLGU = /^(kombin\w*|kiyafet\w*|yap\w*|bul\w*|oner\w*|hazirla\w*|kur|lazim|istiyorum|ister\w*|icin|bir|bi|bana|ne|nasil|neler|giysem|giyeyim|giyilir|giyinsem|gid\w*|erkek\w*|kadin\w*|kiz\w*|oglum\w*|oglan\w*|cocu\w*|yas\w*|\d+|ya|ye|a|e|da|de)$/;
const yalnizYer = (metin, gid) => { const Y = sadeYazi(gid).trim().split(" "); return sadeYazi(metin).trim().split(" ").every(k => DOLGU.test(k) || Y.some(y => y.length > 1 && k.startsWith(y.slice(0, 4)))); };
// İstek → modele giden yazı; mesaj yoksa ""
export function anlaYazi(g) {
  const metin = duz(g && g.metin, 500); if (!metin) return "";
  const gec = (Array.isArray(g.gecmis) ? g.gecmis : []).slice(-6).map(m => [m && m.rol === "asistan" ? "Dipbu" : "Kullanıcı", duz(m && m.metin, 220)]).filter(x => x[1]);
  const k = g.kombin && Array.isArray(g.kombin.parcalar) && g.kombin.parcalar.length ? g.kombin : null;
  return (gec.length ? "Önceki mesajlar:\n" + gec.map(x => x[0] + ": " + x[1]).join("\n") + "\n\n" : "") +
    (k ? "Panel: " + [KIM[k.kisi] || "", duz(k.baslik, 60), +k.butce > 0 ? "bütçe " + Math.round(+k.butce) + " TL" : ""].filter(Boolean).join(" · ") + "\n" +
      k.parcalar.slice(0, 9).map(p => "- " + duz(p && p.yer, 20) + ": " + duz(p && p.ad, 90) + " (" + (duz(p && p.renk, 12) || "rengi yazmıyor") + (+p.f > 0 ? ", " + Math.round(+p.f) + " TL" : "") + ")").join("\n") + "\n\n" : "Panelde kombin yok.\n\n") +
    "Bugünün ayı: " + (AYLAR[g.ay] || AYLAR[bugunAy()]) + "\nSon mesaj: " + metin;
}
// Modelin cevabı → bilinen alanlar; anlaşılmazsa null (uygulama kendi kurallarıyla okur)
export function anlaCevap(y, metin, ay) {
  let j = y; if (typeof y === "string") { try { j = JSON.parse(y.slice(y.indexOf("{"), y.lastIndexOf("}") + 1)); } catch (e) { return null; } }
  if (!j || !IS.includes(j.is)) return null;
  const l = (a, n, m) => (Array.isArray(a) ? a : []).map(x => duz(x, m || 24)).filter(Boolean).slice(0, n), sade = s => duz(s, 20).toLocaleLowerCase("tr").replace(/[çğıöşü]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c]);
  const renk = s => { const r = sade(s).replace(/^kahve.*/, "kahve"); return RENK.includes(r) ? r : ""; };
  const sayi = (n, en) => { const v = Math.round(+n || 0); return v > 0 && v <= en ? v : 0; };
  // Yer adı gerçekten mesajda yazıyorsa (ilk 4 harfi) sıcaklığına bakılır; ürün araması ve sohbet dışı mesajda yer aranmaz
  const gid = duz(j.gidilen, 30), yazili = gid && /^(yeni|degistir)$/.test(j.is) && sadeYazi(gid).trim().split(" ").some(k => k.length > 1 && sadeYazi(metin).includes(" " + k.slice(0, 4))), d = Math.round(+j.derece), sicak = yazili && Number.isFinite(d) && d >= -50 && d <= 55;
  const yazan = ["kis", "ilkbahar", "yaz", "sonbahar"].includes(sade(j.mevsim)) ? sade(j.mevsim) : "", mevsim = sicak && !(yazan && havaYazdi(metin)) ? dereceMevsim(d, AYLAR[ay] ? ay : bugunAy()) : yazan;
  const yalin = sicak && yalnizYer(metin, gid), yer = yalin && !/^kayak/.test(sadeYazi(j.yer).trim()) ? "tatil" : duz(j.yer, 30) || (sicak ? "tatil" : "");
  return { is: j.is, kisi: KISI.includes(j.kisi) ? j.kisi : "belirsiz", yer, gidilen: yazili ? gid : "", derece: sicak ? d : null, stil: yalin ? [] : l(j.stil, 3), mevsim, renkli: j.renkli === true, renk: renk(j.renk),
    ucuz: j.ucuz === true, butce: sayi(j.butce, 500000), beden: l(j.beden, 4, 12), yas: sayi(j.yas, 99), magaza: duz(j.magaza, 30), istemez: l(j.istemez, 5), hepsi: j.hepsi === true,
    parcalar: (Array.isArray(j.parcalar) ? j.parcalar : []).slice(0, 7).map(p => ({ parca: duz(p && p.parca, 30), islem: ISLEM.includes(p && p.islem) ? p.islem : "degistir", tur: duz(p && p.tur, 30), renk: renk(p && p.renk), ton: /^(acik|koyu)$/.test(sade(p && p.ton)) ? sade(p.ton) : "", ozellik: l(p && p.ozellik, 3), istenmeyen: l(p && p.istenmeyen, 3) })).filter(p => p.parca),
    arama: duz(j.arama, 80), cevap: duz(j.cevap, 200) };
}
export const anlaGovde = yazi => ({ messages: [{ role: "system", content: ANLA_ISTEM }, { role: "user", content: yazi }], max_tokens: 600, temperature: 0.1, response_format: { type: "json_schema", json_schema: ANLA_SEMA } });
export async function anlaSor(env, g, D, olcu, sinav) {
  const o = anlaGovde(anlaYazi(g)), { r, model } = sinav ? { r: await cagir(env, sinav, o), model: sinav } : await yapay(env, "anla", anlaModeli(env), o, D);
  if (olcu) olcu.usd = metinUsd(model, r);
  const j = anlaCevap(yanit(r), g.metin, g.ay); if (j && j.is === "diger") j.cevap = await hizmetCevap(D, j, g.metin);   // işleyiş sorusunda modelin cümlesi değil, doğrulanmış metin
  return j;
}
// Sınav (api/izleme.js): açık kadın kombini varken kız çocuk için renkli ve ucuz kombin isteği (iPhone'da yanlış anlaşılan mesaj)
export async function anlaSina(env, m) {
  const j = await anlaSor(env, { metin: "Çocuk için kombin bul renkli oslun ucuz olsun. Kız için", kombin: { kisi: "kadin", baslik: "Sade ve şık kombin", parcalar: [{ yer: "üst", ad: "bluz", renk: "beyaz" }, { yer: "alt", ad: "kumaş pantolon", renk: "kahve" }, { yer: "ayakkabı", ad: "topuklu ayakkabı", renk: "siyah" }] } }, null, null, m);
  return !!j && j.is === "yeni" && j.kisi === "kiz" && j.renkli && j.ucuz;
}
