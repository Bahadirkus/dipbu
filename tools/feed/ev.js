/* Dipbu Home: ev ürünlerinin kategorisi ve ölçüsü (tools/feed/run.js, stores.json "bolum": "ev" olan mağazalar).
   Kural moda tarafıyla aynı: kategori adından AÇIKÇA anlaşılmayan ürün alınmaz, hiçbir şey tahmin edilmez.
   Türkçe ürün adında ürünün ne olduğu en sonda yazar ("Kırlent Kılıfı", "Yatak Örtülü Nevresim Seti"):
   adda en SONDA biten ürün sözcüğünün kategorisi alınır. Mağaza kendi kategori yolunu veriyorsa
   (Madame Coco "Banyo > Havlu > Yüz Havluları", Kütahya Porselen "SOFRA > YEMEK TAKIMLARI") önce o okunur. */
"use strict";
const kucuk = s => String(s || "").toLocaleLowerCase("tr-TR").replace(/[\u2010-\u2015]/g, "-");
// Sıra önemli değil: en sonda biten sözcük kazanır, aynı yerde bitiyorsa uzun olan ("yastık kılıfı" "yastık"ı geçer)
const KAT = [
  ["evyatak", /(nevresim|çarşaf|yorgan|(?<![a-zçğıöşü])yastı(k|ğı)(?![a-zçğıöşü])|yastık seti|yastık alezi|(?<![a-zçğıöşü])alez|battaniye|(?<![a-zçğıöşü])pike(?![a-zçğıöşü])|yatak örtüsü|yatak seti|uyku seti|complete se?t|kış seti|throw(?![a-z])|yastık kılıfı|lastikli çarşaf|uyku tulumu)/],
  ["evbanyo", /(havlu(?!luk)|bornoz|banyo paspas|banyo seti|banyo halısı|klozet|sabunluk|diş fırçalı|duş perdesi|sıvı sabunluk|banyo aksesuar|el havlusu|yüz havlusu|plaj havlusu|omuz bezi|müslin|(?<![a-zçğıöşü])paspas)/],
  ["evsofra", /(tabak|tabağı|yemek takım|kahvaltı takım|kahve takım|çay takım|fincan|(?<![a-zçğıöşü])kupa(?![a-zçğıöşü])|(?<![a-zçğıöşü])mug(?![a-z])|bardak|bardağı|kadeh|(?<![a-zçğıöşü])kase|servis(?! arabası)|sunum|pasta seti|kek seti|kayık seti|sürahi|çatal|kaşık|bıçak takım|masa örtü|(?<![a-zçğıöşü])runner|amerikan servis|peçete|tuzluk|yağdanlık|şekerlik|çaydanlık takım|tepsi|kayık)/],
  ["evmutfak", /(tencere|(?<![a-zçğıöşü])tava(?![a-zçğıöşü])|saklama kab|kavanoz|kurulama bezi|mutfak önlü|(?<![a-zçğıöşü])önlük|kesme tahtası|rende|çaydanlık|demlik|cezve|moka|termos|baharatlık|kek kalıbı|fırın kabı|(?<![a-zçğıöşü])makas(?![a-zçğıöşü])|süzgeç|spatula|kepçe|(?<![a-zçğıöşü])tuzluk|ekmek kutusu|ekmek sepeti|kağıt havluluk|kagıt havluluk|mutfak gereç|çırpıcı|bulaşık)/],
  ["evdekor", /(vazo|(?<![a-zçğıöşü])mum(?![a-zçğıöşü])|mumluk|çerçeve|(?<![a-zçğıöşü])ayna(?![a-zçğıöşü])|biblo|yapay çiçek|saksı|(?<![a-zçğıöşü])tablo(?![a-zçğıöşü])|sepet|(?<![a-zçğıöşü])kutu(su)?(?![a-zçğıöşü])|duvar saati|oda kokusu|difüzör|dekoratif|kitap tutucu|abajur|lamba|aydınlatma|(?<![a-zçğıöşü])hurç|düzenleyici|çamaşır sepeti|figür|heykel|şamdan|fener|gece lambası|kar küresi|yılbaşı süsü|ağaç süsü)/],
  ["evtekstil", /((?<![a-zçğıöşü])halı(?![a-zçğıöşü])|halısı|(?<![a-zçğıöşü])kilim|perde|güneşlik|(?<![a-zçğıöşü])tül(?![a-zçğıöşü])|stor perde|kırlent|koltuk örtü|koltuk şalı|kapı önü paspas|(?<![a-zçğıöşü])puf(?![a-zçğıöşü])|yer minderi|(?<![a-zçğıöşü])minder)/]
];
/* Yukarıdakiler hiçbir şey bulamayınca bakılan sözcükler: türü bilinen ürünün yeri değişmez (24 Aralık 2026, tanınmayan 238 ev ürünü) */
const EK = [
  ["evbanyo", /((?<![a-zçğıöşü])(aile|hamam) seti|peştamal|çöp kovası|tuval[ea]t fırça|havluluk|diş fır[cç]alık|bornoz)/],
  ["evmutfak", /(tutacak|mutfak eldiveni|değirmen|doğrayıcı|blender|mikser|(?<![a-zçğıöşü])tost(?![a-zçğıöşü])|çay makinesi|kahve(si)? makinesi|bıçak seti|sahan|yumurtalık|hammurix)/],
  ["evsofra", /(su takımı|pasta takımı|(ikram|meze|yemek|mama|espresso) seti|çerezlik|supla)/],
  ["evyatak", /(battniye|çeyiz seti|sleeper set|çok amaçlı örtü|kaz tüyü)/],
  ["evdekor", /((?<![a-zçğıöşü])dekor(?![a-zçğıöşü])|koku kesesi|oda parfümü|(oda|ortam) spreyi|araç kokusu|organizer|(?<![a-zçğıöşü])tabure(?![a-zçğıöşü]))/]
];
/* Ev mağazasının ev ürünü olmayan ürünü (Madame Coco valizi, makyaj çantası, kolonyası): kendi kategorisinde listelenir. Bedenli olanlar (terlik,
   sabahlık, çorap) alınmaz; bu mağazaların bedeni doğrulanmıyor. Dönüş: [kategori, kimin için] */
function evDisi(ad) {
  const n = kucuk(ad);
  if (/bavul içi/.test(n)) return null;
  if (/(?<![a-zçğıöşü])(valiz|bavul)(?![a-zçğıöşü])/.test(n)) return ["canta", "unisex"];
  if (/makyaj çantası/.test(n)) return ["canta", "kadın"];
  if (/(kolonya|vücut spreyi|masaj sabunu)(?![a-zçğıöşü])/.test(n)) return ["kozmetik", "unisex"];
  return null;
}
/* Mağazanın kendi kategori yolu (yalnızca stores.json "tipKategori": true olan mağazalarda: Madame Coco, Kütahya Porselen).
   Yalnızca yolun ilk basamağı okunur; kampanya adı yazan yollar ("Sepette %15 Az Öde") hiçbir şeye uymaz. */
const SON = "(?![a-zçğıöşü])";   // \b Türkçe harflerde çalışmaz
const YOL = [
  ["evyatak", "^(yatak odası|odası)"], ["evbanyo", "^banyo"], ["evsofra", "^(sofra|çay ?& ?kahve|yemek takımları|kahvaltı takımları|çatal kaşık bıçak)"],
  ["evmutfak", "^mutfak"], ["evdekor", "^(dekorasyon|aydınlatma)"], ["evtekstil", "^(halı ?& ?kilim|halı|kilim|perde|kırlent)"]
].map(([k, re]) => [k, new RegExp(re + SON)]);
// Ev bölümünde olmayan şeyler: giyim, kozmetik, gıda, kitap (Madame Coco'da terlik ve valiz, Linens'te omuz bezi değil)
const DISARI = /((?<!bornoz\/)terli[kğ]|valiz|bavul|(?<![a-zçğıöşü])çanta|pijama|(?<![a-zçğıöşü])çorap|parfüm|losyon|şampuan|el kremi|vücut|kolonya|(?<![a-zçğıöşü])sabun(?![a-zçğıöşü]|luk)|gift card|hediye kartı)/;

function evKat(ad, yol, tipKategori) {
  const n = kucuk(ad);
  if (DISARI.test(n)) return null;
  if (tipKategori && yol) {
    const ilk = kucuk(String(yol).split(/\s*>\s*/).filter(Boolean)[0] || "").trim();
    for (const [k, re] of YOL) if (re.test(ilk)) return k;
  }
  let best = null, end = -1, len = 0;
  for (const [k, re] of KAT) {
    const g = new RegExp(re.source, "g"); let m;
    while ((m = g.exec(n))) {
      if (m.index === g.lastIndex) g.lastIndex++;
      const e = m.index + m[0].length;
      if (e > end || (e === end && m[0].length > len)) { end = e; len = m[0].length; best = k; }
    }
  }
  if (!best) for (const [k, re] of EK) if (re.test(n)) return k;
  return best;
}

/* Ölçü (süzgeçte "Ölçü"): yatak ürünlerinde kişilik (Tek kişilik, Çift kişilik, King, Queen, Bebek), halı, havlu,
   perde ve örtülerde en × boy. Feed'in beden alanı ya da ürün adı okunur; anlaşılmazsa boş kalır (uydurulmaz).
   Sofra, mutfak ve dekorasyonda ölçü süzgeci anlamsız: boş bırakılır. */
function evOlcu(beden, ad, kat) {
  if (!/^ev(yatak|banyo|tekstil)$/.test(kat || "")) return "";
  const t = kucuk(beden + " | " + ad);
  if (kat === "evyatak") {
    if (/tek kişilik/.test(t)) return "Tek kişilik";
    if (/çift kişilik/.test(t)) return "Çift kişilik";
    if (/(süper|super) king/.test(t)) return "Süper king";
    if (/(?<![a-zçğıöşü])king(?![a-zçğıöşü])/.test(t)) return "King size";
    if (/(?<![a-zçğıöşü])queen(?![a-zçğıöşü])/.test(t)) return "Queen size";
    if (/(?<![a-zçğıöşü])bebek(?![a-zçğıöşü])/.test(t)) return "Bebek";
  }
  // önce beden alanı, sonra ad: "195X 215", "160*200", "120x180 cm"
  for (const s of [kucuk(beden), kucuk(ad)]) {
    const m = s.match(/(?<![\d,.x*×])(\d{2,3})\s*[x*×]\s*(\d{2,3})(?![\d,.]|\s*[x*×]\s*\d)/);
    if (m && +m[1] >= 20 && +m[2] >= 20) return m[1] + "x" + m[2] + " cm";
  }
  return "";
}

/* Ölçüye dikilen perde (28 Aralık 2026: Taç "Güneşlik Karartma Krem": sayfa "sana özel dikileceği" yazıyor; ölçü, pile, kanat ve astar seçtiriyor). Listedeki tutar ödenecek tutar
   olmayabilir; ölçüsü yazmayan perde ve güneşlik gösterilmez. Addaki "Max Yükseklik : 280 cm" kumaşın sınırıdır, ölçü sayılmaz (evOlcu en × boy arar). Ölçüsü yazan ya da adı
   "hazır" diyen perde kalır; feed ölçüyü yazmaya başlarsa ürün kendiliğinden döner. */
const olcuyeDikilen = r => r.p === "evtekstil" && !(r.sz || []).some(Boolean) && /(?<![a-zçğıöşü])(perde(?!lik)|güneşli[kğ]|jaluzi)/.test(kucuk(r.n)) && !/(?<![a-zçğıöşü])hazır(?![a-zçğıöşü])|perde (askı|halka|toka|kanca|ray|püskül|mandal|bağ)|duş perde/.test(kucuk(r.n));

module.exports = { evKat, evDisi, evOlcu, olcuyeDikilen };
