/* Alt türler (kategori sayfasındaki tür çipleri: Sırt çantası, Şort, Saat…). tools/build-suzgec.js her yayında bütün katalogla
   hesaplar; günlük ürün yenilemesinden sonraki yayın da aynı işi yapar, yani liste kendiliğinden güncellenir.
   Kurallar:
   - Tür yalnızca ürünün KENDİ ADINDA açıkça yazıyorsa verilir; ad belirsizse ürün türsüz kalır ve yalnızca "Hepsi"nde görünür.
   - Eşleşme kelime sınırıyla yapılır (ad küçük harfe ve Türkçe harfler sadeleştirilip harf/rakam dışı her şey boşluk yapılır,
     sonra \b...\b): "kot" "kotlin"de, "bot" "botanik"te, "sal" "salopet"te tutmaz. Türkçe ek alan sözcükler (çantası, kolyesi)
     desende açıkça yazılır.
   - Sözcük ürünün kendisini değil bir ayrıntısını anlatıyorsa tür sayılmaz: "Ceket Gömlek Yaka", "Peluş Yaka Mont", "Kemer Detaylı Eldiven",
     "Babet Görünümlü Spor Ayakkabı" (27 Aralık 2026 taraması).
   - Bir ürün en çok bir türe girer: liste sırasıyla ilk uyan tür ("Jean Şort" → Şort, "Şişme Yelek" → Yelek).
   - Bir tür ancak o kategoride en az ALT_EN_AZ ürünü varsa çip olur; kategori başına en çok ALT_EN_COK çip. Elenen türün
     ürünleri kalan türlere yeniden dağıtılır (sabit noktaya kadar). En az 2 tür çıkmayan kategoride çip satırı hiç yoktur.
   - Çiplerin sırası: sabit:true olan kategoride (taki, ayakkabi, pantolon; v165'teki görünüm) listedeki sıra, diğerlerinde
     ürün sayısına göre (çok olan önce).
   Kod (ilk alan) adreste ?t= olarak yazılır: /^[a-z0-9-]{1,24}$/. Kod Dipbu AI'ın tarif daraltmasında da kullanılır
   (app.js yuvaBul: tarifte "\b"+kod geçiyorsa o türe daralır), bu yüzden kod tarifte başka anlama gelmeyecek bir sözcük olmalı. */
const ALT_EN_AZ = 20, ALT_EN_COK = 8;
const duz = s2 => String(s2).toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ");
const ALT = {
  // v165'te var olan üç kategori (sabit: sıra ve desenler değişmedi)
  taki: { sabit: true, l: [["saat", "Saat", { test: t => /\bkol saati\b/.test(t) || (/\bsaat(i)?\b/.test(t) && !/\b(kordon|kayis)/.test(t)) ||
    (/\b[2-5]\d ?mm\b/.test(t) && !/\b(kordon|kayis|strap|yuzuk|ring|kolye|kupe|bileklik|bilezik|bracelet|zincir|charm|taki)/.test(t)) }], ["kolye", "Kolye", /\bkolye\b/], ["kupe", "Küpe", /\bkupe\b/], ["bileklik", "Bileklik", /\b(bileklik|bilezik)\b/], ["yuzuk", "Yüzük", /\byuzuk\b/]] },
  ayakkabi: { sabit: true, l: [["krampon", "Krampon & halı saha", /\b(krampon|hali saha)\b/], ["terlik", "Terlik & sandalet", /\b(terlik|terligi|terlikler|sandalet|sandaleti|sandaletler|sabo|parmak arasi)\b/], ["topuklu", "Topuklu", /\b(topuklu|stiletto)\b/],
    ["babet", "Babet", /\b(babet|babeti|babetler)\b(?! gorunumlu)/], ["loafer", "Loafer & klasik", /\b(loafer|makosen|oxford|klasik ayakkabi)/], ["outdoor", "Outdoor", /\b(outdoor|trekking)\b/],
    ["sneaker", "Sneaker & spor", /\b(sneaker|spor ayakkabi|kosu ayakkabi|yuruyus ayakkabi|basketbol ayakkabi|tenis ayakkabi)/]] },
  pantolon: { sabit: true, l: [["sort", "Şort", /\b(sort|bermuda)\b/], ["jean", "Jean", /\b(jean|kot|denim)\b(?! gorunumlu)/], ["esofman", "Eşofman altı", /\besofman\b/], ["tayt", "Tayt", /\btayt\b/], ["kargo", "Kargo", /\bkargo\b/], ["chino", "Chino", /\bchino\b/]] },
  // v166: diğer kategoriler
  canta: { l: [
    ["valiz", "Valiz", /\b(valiz|valizi|bavul|kabin boy)\b/],
    ["laptop", "Laptop & evrak", /\b(laptop|evrak|notebook cantasi)\b/],
    ["beslenme", "Beslenme & kalemlik", /\b(beslenme|kalemlik|kalem cantasi|kalem kutusu)\b/],
    ["bel", "Bel çantası", /\b(bel cantasi|bel cantalari|bum bag|waist bag)\b/],
    ["sirt", "Sırt çantası", /\b(sirt cantasi|sirt cantalari|sirt canta|backpack)\b/],
    ["spor", "Spor çantası", /\b(spor cantasi|duffel|gym bag|antrenman cantasi)\b/],
    ["portfoy", "Portföy & clutch", /\b(portfoy|clutch|abiye canta|abiye cantasi)\b/],
    ["tote", "Tote & alışveriş", /\b(tote|shopper|alisveris cantasi|plaj cantasi)\b/],
    ["capraz", "Çapraz çanta", /\b(capraz|crossbody)\b/],
    ["omuz", "Omuz çantası", /\b(omuz cantasi|omuz canta|el cantasi|kol cantasi)\b/]] },
  aksesuar: { l: [
    ["gozluk", "Gözlük", /\b(gunes gozlugu|gozlugu|gozluk)\b/],
    ["kravat", "Kravat & papyon", /\b(kravat|kravati|papyon|kol dugmesi)\b/],
    ["cuzdan", "Cüzdan & kartlık", /\b(cuzdan|cuzdani|kartlik|kartligi)\b/],
    ["kemer", "Kemer", /\b(kemer|kemeri)\b(?! detayli)/],
    ["eldiven", "Eldiven", /\b(eldiven|eldiveni)\b/],
    ["bere", "Bere", /\b(bere|beresi)\b/],
    ["sapka", "Şapka", /\b(sapka|sapkasi|kep|kepi|bucket|fotr)\b/],
    ["atki", "Atkı & şal", /\b(atki|atkisi|sal|sali|fular|bandana|boyunluk)\b/],
    ["mendil", "Cep mendili", /\b(mendil|mendili)\b/]] },
  bot: { l: [
    ["yagmur", "Yağmur & kar botu", /\b(yagmur|kar botu|kar cizmesi|snow boot)\b/],
    ["cizme", "Çizme", /\b(cizme|cizmesi|cizmeler|cizmeleri|diz ustu)\b/],
    ["chelsea", "Chelsea", /\bchelsea\b/],
    ["outdoor", "Outdoor", /\b(outdoor|trekking|waterproof|goretex|gore tex)\b/],
    ["postal", "Postal", /\b(postal|combat)\b/],
    ["topuklu", "Topuklu bot", /\b(topuklu|stiletto)\b/]] },
  corap: { l: [
    ["kulotlu", "Külotlu çorap", /\b(kulotlu|tayt corap)\b/],
    ["patik", "Patik & babet", /\b(patik|babet|gorunmez|no show)\b/],
    ["soket", "Soket", /\b(soket|ankle|quarter|low cut)\b/],
    ["diz", "Dizaltı & dizüstü", /\b(diz alti|dizalti|diz ustu|dizustu|uzun konc)\b/],
    ["paket", "Çoklu paket", /\b(\d+ ?l[iu]|ikili|uclu|besli|paket|pack|seti)\b/]] },
  mont: { l: [
    ["yelek", "Yelek", /\b(yelek|yelegi)\b/],
    ["trenckot", "Trençkot", /\b(trenckot|trench)\b/],
    ["yagmurluk", "Yağmurluk", /\b(yagmurluk|ruzgarlik|windbreaker)\b/],
    ["kaban", "Kaban & palto", /\b(kaban|kabani|palto|paltosu)\b/],
    ["parka", "Parka", /\bparka\b/],
    ["sisme", "Şişme mont", /\b(sisme|puffer|down|tuy|tuyu|padded|kapitone|dolgulu)\b/],
    ["kurk", "Kürk & peluş", /\b(kurk|pelus|sherpa|teddy)\b(?! (yaka|yakali|detayli|astarli))/],
    ["deri", "Deri mont", /\b(deri|suet)\b/]] },
  triko: { l: [
    ["hirka", "Hırka", /\b(hirka|hirkasi)\b/],
    ["yelek", "Triko yelek", /\b(yelek|yelegi|kazak yelek)\b/],
    ["balikci", "Balıkçı yaka", /\b(balikci|bogazli)\b/],
    ["polo", "Polo yaka", /\bpolo\b/],
    ["yarimfermuar", "Yarım fermuarlı", /\b(yarim fermuar|yarim fermuarli|half zip)\b/],
    ["kazak", "Kazak", /\b(kazak|kazagi|suveter|pullover)\b/]] },
  sweat: { l: [
    ["kapusonlu", "Kapüşonlu", /\b(kapusonlu|kapsonlu|kapuson|hoodie)\b/],
    ["yarimfermuar", "Yarım fermuarlı", /\b(yarim fermuar|yarim fermuarli|half zip|yarim zip)\b/],
    ["fermuarli", "Fermuarlı", /\b(fermuarli|full zip|tam fermuarli)\b/],
    ["polar", "Polar & fleece", /\b(polar|fleece|sherpa)\b/],
    ["bisiklet", "Bisiklet yaka", /\b(bisiklet yaka|crew neck|crewneck)\b/]] },
  tisort: { l: [
    ["polo", "Polo", /\bpolo\b/],
    ["atlet", "Atlet & kolsuz", /\b(atlet|kolsuz|tank)\b(?! (gorunumlu|detayli))/],
    ["crop", "Crop", /\bcrop\b/],
    ["uzun", "Uzun kollu", /\buzun kol(lu)?\b/],
    ["oversize", "Oversize", /\b(oversize|oversized)\b/],
    ["baskili", "Baskılı", /\b(baskili|grafik|graphic)\b/]] },
  gomlek: { l: [
    ["denim", "Denim", /\b(denim|jean|kot)\b/],
    ["oduncu", "Oduncu & ekose", /\b(oduncu|ekose|ekoseli|kareli|flannel|flanel)\b/],
    ["keten", "Keten", /\bketen\b/],
    ["saten", "Saten", /\bsaten\b/],
    ["oxford", "Oxford", /\boxford\b/],
    ["kisa", "Kısa kollu", /\bkisa kol(lu)?\b/],
    ["oversize", "Oversize", /\b(oversize|oversized)\b/],
    ["klasik", "Klasik", /\bklasik\b(?! yaka)/]] },
  bluz: { l: [
    ["body", "Body", /\b(body|bodysuit)\b/],
    ["korse", "Korse & büstiyer", /\b(korse|bustiyer)\b/],
    ["crop", "Crop", /\bcrop\b/],
    ["askili", "Askılı & straplez", /\b(askili|halter|straplez|strapless)\b/],
    ["kolsuz", "Kolsuz", /\bkolsuz\b/],
    ["peplum", "Peplum", /\bpeplum\b/],
    ["dantel", "Dantel", /\b(dantel|dantelli)\b/],
    ["saten", "Saten", /\bsaten\b/]] },
  elbise: { l: [
    ["tulum", "Tulum & salopet", /\b(tulum|salopet)\b/],
    ["etek", "Etek", /\b(etek|etegi)\b(?! (detayli|uc))/],
    ["abiye", "Abiye", /\b(abiye|payetli)\b/],
    ["gomlek", "Gömlek elbise", /\bgomlek elbise\b/],
    ["mini", "Mini elbise", /\bmini\b(?! (desenli|astarli))/],
    ["midi", "Midi elbise", /\bmidi\b/],
    ["maxi", "Uzun elbise", /\b(maxi|maksi|uzun elbise)\b/]] },
  ceket: { l: [
    ["yelek", "Yelek", /\b(yelek|yelegi)\b/],
    ["gomlek", "Gömlek ceket", /\b(gomlek ceket|ceket gomlek|overshirt)\b(?! yaka)/],
    ["denim", "Denim ceket", /\b(denim|jean|kot)\b(?! astarli)/],
    ["deri", "Deri & süet", /\b(deri|suet)\b(?! (yaka|yakali|detayli))/],
    ["bomber", "Bomber", /\bbomber\b(?! yaka)/],
    ["blazer", "Blazer", /\b(blazer|klasik ceket)\b/],
    ["polar", "Polar & peluş", /\b(polar|fleece|sherpa|pelus)\b(?! (yaka|yakali|detayli|astarli))/],
    ["kapusonlu", "Kapüşonlu", /\b(kapusonlu|kapsonlu)\b/]] },
  icgiyim: { l: [
    ["bikini", "Bikini", /\bbikini\b(?! kulot)/],
    ["mayo", "Mayo", /\b(mayo|mayosu)\b(?! sort)/],
    ["deniz", "Deniz şortu", /\b(deniz sortu|yuzme sortu|swim short|mayo ?sort(u|lari)?)\b/],
    ["sutyen", "Sütyen & bralet", /\b(sutyen|sutyeni|bralet|bustiyer)\b/],
    ["boxer", "Boxer", /\b(boxer|trunk)\b/],
    ["kulot", "Külot", /\b(kulot|kulotu|brief|hipster|string|tanga|slip)\b/],
    ["atlet", "Atlet", /\b(atlet|atleti)\b/],
    ["korse", "Body & korse", /\b(body(?! (soft|invisibles))|korse|toparlayici)\b/]] },
  pijama: { l: [
    ["terlik", "Ev terliği & panduf", /\b(terlik|terligi|panduf|pandufu)\b/],
    ["sabahlik", "Sabahlık", /\b(sabahlik|sabahligi|bornoz)\b/],
    ["gecelik", "Gecelik", /\b(gecelik|geceligi)\b/],
    ["alt", "Pijama altı", /\bpijama (alti|sort|sortu|pantolon|pantolonu)\b(?! (set|seti|takim|takimi)\b)/],
    ["ust", "Pijama üstü", /\bpijama ustu\b/],
    ["takim", "Pijama takımı", /\b(takim|takimi|pijama( sort| pantolon)? seti)\b/]] },
  spor: { l: [
    ["forma", "Forma", /\b(forma|formasi)\b/],
    ["tayt", "Tayt", /\b(tayt|biker)\b/],
    ["takim", "Eşofman takımı", /\b(esofman takimi|takim|takimi)\b/],
    ["sort", "Şort", /\b(sort|sortu)\b/],
    ["ust", "Eşofman üstü", /\b(esofman ustu|track top|ceket)\b/],
    ["alt", "Eşofman altı", /\b(esofman alti|jogger|alti)\b/]] },
  malzeme: { l: [
    ["eldiven", "Kaleci eldiveni", /\b(eldiven|eldiveni)\b/],
    ["matara", "Matara & termos", /\b(matara|matarasi|suluk|bottle|termos|mug)\b/],
    ["bone", "Bone", /(?<!heel )\b(bone|bonesi)\b/],
    ["dizlik", "Dizlik & tekmelik", /\b(dizlik|tekmelik)\b/],
    ["top", "Top", /\b(top|topu)\b(?! (pompasi|agi|seti))/]] },
  takim: { l: [
    ["smokin", "Smokin", /\bsmokin\b/],
    ["damatlik", "Damatlık", /\bdamatlik\b/]] },
  kozmetik: { l: [
    ["parfum", "Parfüm", /\b(parfum|parfumu|edp|edt|eau de)\b/],
    ["vucut", "Vücut bakımı", /\b(vucut|losyon|losyonu|krem|kremi|nemlendirici|deodorant|deostick)\b/]] },
  evyatak: { l: [
    ["nevresim", "Nevresim takımı", /\b(nevresim|nevresimi)\b/],
    ["ortu", "Yatak örtüsü", /\b(yatak ortusu|ortusu)\b/],
    ["pike", "Pike", /\b(pike|pikesi)\b/],
    ["battaniye", "Battaniye", /\b(battaniye|battaniyesi)\b/],
    ["yorgan", "Yorgan", /\b(yorgan|yorgani)\b/],
    ["alez", "Alez", /\b(alez|alezi)\b/],
    ["yastik", "Yastık", /\b(yastik|yastigi)\b/],
    ["carsaf", "Çarşaf", /\b(carsaf|carsafi)\b/]] },
  evbanyo: { l: [
    ["bornoz", "Bornoz", /\b(bornoz|bornozu|kimono)\b/],
    ["paspas", "Paspas", /\b(paspas|paspasi)\b/],
    ["plaj", "Plaj havlusu & peştamal", /\b(plaj|pestemal)\b/],
    ["havlu", "Havlu", /\b(havlu|havlusu)\b/]] },
  evsofra: { l: [
    ["ortu", "Masa örtüsü & runner", /\b(masa ortusu|runner|amerikan servis|supla)\b/],
    ["catal", "Çatal bıçak", /\b(catal|bicak|kasik)\b/],
    ["yemek", "Yemek takımı", /\byemek takimi\b/],
    ["kahvalti", "Kahvaltı takımı", /\bkahvalti\b/],
    ["kahve", "Kahve & çay", /\b(fincan|fincani|kupa|bardak|bardagi|cay)\b/],
    ["servis", "Servis & tepsi", /\b(tepsi|sunum|servis)\b/],
    ["tabak", "Tabak & kase", /\b(tabak|tabagi|kase|kasesi)\b/]] },
  evmutfak: { l: [
    ["havlu", "Havlu & kurulama bezi", /\b(havlu|havlusu|kurulama|bezi)\b/],
    ["ortu", "Masa örtüsü", /\bortusu\b/],
    ["tencere", "Tencere & tava", /\b(tencere|tenceresi|tava|duduklu)\b/],
    ["saklama", "Saklama & kavanoz", /\b(kavanoz|kavanozu|saklama|kabi)\b/]] },
  evtekstil: { l: [
    ["perde", "Perde", /\b(perde|perdesi|tul|fon|guneslik|stor)\b/],
    ["kirlent", "Kırlent", /\b(kirlent|kirlenti)\b/],
    ["hali", "Halı & kilim", /\b(hali|halisi|kilim|post|paspas)\b/]] },
  evdekor: { l: [
    ["vazo", "Vazo", /\b(vazo|vazosu)\b/],
    ["biblo", "Biblo", /\bbiblo\b/],
    ["koku", "Oda kokusu", /\b(oda kokusu|ortam kokusu|oda parfumu|oda spreyi|koku kesesi|arac kokusu|cubuklu|buhurdanlik|difuzor|difuzoru|diffuser|ucucu|koku yagi)\b/],
    ["mum", "Mum & mumluk", /\b(mum|mumluk|tealight|candle)\b/]] }
};
// Ürün adından tür sırası (0: türsüz). kullan: bu kategoride hâlâ geçerli türlerin kodları (Set); verilmezse hepsi.
function altBul(p, ad, kullan) {
  const k = ALT[p]; if (!k) return 0; const t = duz(ad);
  for (let i = 0; i < k.l.length; i++) if ((!kullan || kullan.has(k.l[i][0])) && k.l[i][2].test(t)) return i + 1;
  return 0;
}
/* adlar: ürün adları ya da [ad, model anahtarı] (aynı modelin renkleri listede tek kart olduğu için bir kez sayılır; uygulamadaki
   sayımla, app.js cntM, aynı). Bir kategorinin ürün adlarından geçerli tür listesini seçer: en az ALT_EN_AZ, en çok ALT_EN_COK; elenen türün ürünleri
   kalanlara yeniden dağıtılır (her turda sayılar baştan). Dönüş: { liste: [[kod, ad, adet]], ata: ad → kod } (liste boşsa
   kategori çipsizdir). */
function altSec(p, adlar) {
  const k = ALT[p]; if (!k) return { liste: [], kodu: () => "" };
  let kullan = new Set(k.l.map(e => e[0])), say;
  for (let tur = 0; tur < 20; tur++) {
    say = {}; const gor = new Set();
    adlar.forEach(e => { const ad = Array.isArray(e) ? e[0] : e, mk = Array.isArray(e) ? e[1] : "", i = altBul(p, ad, kullan); if (!i) return;
      const c = k.l[i - 1][0]; if (mk) { if (gor.has(c + "\u0001" + mk)) return; gor.add(c + "\u0001" + mk); } say[c] = (say[c] || 0) + 1; });
    let yeni = [...kullan].filter(c => (say[c] || 0) >= ALT_EN_AZ);
    if (yeni.length > ALT_EN_COK) yeni = yeni.sort((a, b) => say[b] - say[a] || k.l.findIndex(e => e[0] === a) - k.l.findIndex(e => e[0] === b)).slice(0, ALT_EN_COK);
    const ayni = yeni.length === kullan.size;
    kullan = new Set(yeni);
    if (ayni) break;
  }
  if (kullan.size < 2) return { liste: [], kodu: () => "" };
  let liste = k.l.filter(e => kullan.has(e[0])).map(e => [e[0], e[1], say[e[0]] || 0]);
  if (!k.sabit) liste.sort((a, b) => b[2] - a[2]);
  const kodu = ad => { const i = altBul(p, ad, kullan); return i ? k.l[i - 1][0] : ""; };
  return { liste, kodu };
}
module.exports = { ALT, ALT_EN_AZ, ALT_EN_COK, duz, altBul, altSec };
