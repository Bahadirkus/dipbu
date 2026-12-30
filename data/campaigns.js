/*
  Dipbu — kampanya verisi
  Mağaza kampanyaları (window.CAMPAIGNS) elle yazılmaz: günde iki kez, ürün güncellemesinde mağazanın kendi sayfasından okunur
  (tools/kampanya). Bitiş tarihi ya da koşulu okunamayan kampanya alınmaz; biten ya da 36 saattir doğrulanamayan kendiliğinden çıkar.

  Kampanya alanları:
    brand   : BRANDS anahtarı
    title   : kampanya açıklaması
    badge   : kartta büyük gösterilen indirim
    pct     : sıralama için en yüksek yüzde (yoksa 0)
    type    : indirim | kupon | kart | taksit | sezon
    perk    : kişiye özel grup (PERK_GROUPS) — varsa sadece o gruptaki kullanıcıya genel listelerde görünür
    src/checked : kampanyaya özel kaynak (yoksa markanınki)
    gen     : ["kadin","erkek","cocuk"] — kimin için
    prod    : ürün grupları (PRODUCTS anahtarları) — mağaza geneli ise ["genel"]
    channel : online | magaza | her_ikisi | uygulama | belirsiz
    start   : başlangıç (sadece yakında başlayacaklar)
    end     : son gün (gün sonuna kadar geçerli)
    son     : gün içinde bitiyorsa gerçek bitiş anı (end o zaman bir önceki gündür)
    gor     : mağazanın sayfasında en son görüldüğü an
    code    : kupon kodu (varsa)

  Marka alanı "kind": giyim | ayakkabi | icgiyim | tesettur | taki | spor | kozmetik | coklu
  (mağaza geneli kampanyaların hangi ürün sayfalarında görüneceğini belirler)
  Marka alanı "aff": satış ortaklığı (affiliate) linki — doluysa "Mağazaya git" bunu açar.
*/

window.DATA_UPDATED = "2026-12-30";

window.SITE = {
  name: "Dipbu",
  email: "info@dipbu.app", // iletişim e-postası — doldurulunca İletişim ve "Hata bildir" görünür
  rizaForm: ["gap", "ms", "sportive", "madamecoco"],   // misafir formunda açık rıza kutusu olan mağazalar: form atlanmaz, kutuyu kullanıcı görür (app.js INJ_CHECKOUT). Listeden çıkan mağazada giriş form açılmadan yapılır
  satici: { ad: "Bahadır Kuş", adres: "Yayla Mahallesi, Yozgat Blv. Bellis Kule No: 21, 06280 Keçiören/Ankara", tel: "+90 545 733 6508" }, // yasal kimlik (vergi, mersis, kep de olabilir): İletişim, Gizlilik ve Koşullar'da yazar; boş alan görünmez. T.C. kimlik no yazılmaz
  uye: { google: "411241411761-p13g795b7bdhds3fh10bj71mmassusso.apps.googleusercontent.com", apple: "app.dipbu.web" }, // Giriş: Google web istemcisi (Google Cloud dipbu-42176) ve Apple Services ID; dönüşler dipbu-api /uye/donus/*
  ga4: "G-DDTZQGWCMH", // Google Analytics 4 ölçüm kimliği ("Dipbu web" akışı, dipbu.app@gmail.com hesabı). Yalnızca web sitesinde ve kullanıcı izin verirse yüklenir; uygulamada yüklenmez
  updateEveryDays: 1, // kampanyalar kaç günde bir yenileniyor (1–7). Otomatik güncelleme sıklığıyla aynı tutulmalı; "eski veri" uyarısı buna göre çıkar
  // Ürün sayfasında "3D gör". acik: "" kapalı · "site" yalnız dipbu.app · "hepsi" uygulamada da. Açılınca node tools/build-pages.js gizlilik.html paragrafını yazar (ürün güncellemesinde kendiliğinden)
  ucBoyut: { acik: "", kok: "https://dipbu-caddesi.web.app/urun3d/" },
  logos: true       // mağaza logoları (mağazanın kendi site simgesi); false yapılırsa harf kutuları kalır
};

window.PRODUCT_GROUPS = [
  { k:"giyim",    name:"Giyim" },
  { k:"ayakkabi", name:"Ayakkabı & çanta" },
  { k:"icgiyim",  name:"İç giyim & ev" },
  { k:"spor",     name:"Spor" },
  { k:"taki",     name:"Takı & aksesuar" },
  { k:"guzellik", name:"Güzellik" },
  { k:"ev",       name:"Dipbu Home" }
];

window.PRODUCTS = [
  { k:"mont",     name:"Mont & kaban",       icon:"🧥", g:"giyim" },
  { k:"triko",    name:"Triko & kazak",      icon:"🧶", g:"giyim" },
  { k:"sweat",    name:"Sweatshirt",         icon:"🎽", g:"giyim" },
  { k:"tisort",   name:"Tişört & polo",      icon:"👕", g:"giyim" },
  { k:"gomlek",   name:"Gömlek",             icon:"👔", g:"giyim" },
  { k:"bluz",     name:"Bluz",               icon:"👚", g:"giyim" },
  { k:"pantolon", name:"Pantolon & jean",    icon:"👖", g:"giyim" },
  { k:"elbise",   name:"Elbise & etek",      icon:"👗", g:"giyim" },
  { k:"ceket",    name:"Ceket & deri ceket", icon:"🥼", g:"giyim" },
  { k:"takim",    name:"Takım elbise",       icon:"🤵", g:"giyim" },
  { k:"altust",   name:"Alt üst takım",      icon:"👕", g:"giyim" },
  { k:"tesettur", name:"Tesettür",           icon:"🧕", g:"giyim" },
  { k:"ayakkabi", name:"Ayakkabı",           icon:"👟", g:"ayakkabi" },
  { k:"bot",      name:"Bot & çizme",        icon:"🥾", g:"ayakkabi" },
  { k:"canta",    name:"Çanta",              icon:"👜", g:"ayakkabi" },
  { k:"icgiyim",  name:"İç giyim",           icon:"🩲", g:"icgiyim" },
  { k:"corap",    name:"Çorap",              icon:"🧦", g:"icgiyim" },
  { k:"pijama",   name:"Pijama & ev",        icon:"🛌", g:"icgiyim" },
  { k:"spor",     name:"Spor & eşofman",     icon:"🏃", g:"spor" },
  { k:"malzeme",  name:"Spor malzemesi",     icon:"⚽", g:"spor" },
  { k:"taki",     name:"Takı & saat",        icon:"💍", g:"taki" },
  { k:"aksesuar", name:"Aksesuar & kemer",   icon:"🕶️", g:"taki" },
  { k:"kozmetik", name:"Kozmetik & parfüm",  icon:"💄", g:"guzellik" },
  /* Dipbu Home (g:"ev"): ev ürünleri kendi bölümünde listelenir, giyim listelerine karışmaz */
  { k:"evyatak",   name:"Nevresim & yatak",   icon:"🛏️", g:"ev" },
  { k:"evbanyo",   name:"Havlu & banyo",      icon:"🛁", g:"ev" },
  { k:"evsofra",   name:"Sofra & porselen",   icon:"🍽️", g:"ev" },
  { k:"evmutfak",  name:"Mutfak",             icon:"🍳", g:"ev" },
  { k:"evtekstil", name:"Halı, perde & kırlent", icon:"🛋️", g:"ev" },
  { k:"evdekor",   name:"Dekorasyon",         icon:"🕯️", g:"ev" }
];

/* Kişiye özel avantaj grupları ("Sana özel" sekmesi).
   Kampanyada perk:["turkcell"] varsa, o kampanya genel listelerde sadece bu grubu seçen kullanıcıya görünür. */
window.PERK_GROUPS = [
  { k:"banka",  name:"Banka kartım", items:[
    { k:"bonus",      name:"Bonus",       sub:"Garanti BBVA, TEB, ING" },
    { k:"world",      name:"World",       sub:"Yapı Kredi, VakıfBank" },
    { k:"axess",      name:"Axess",       sub:"Akbank" },
    { k:"maximum",    name:"Maximum",     sub:"İş Bankası, DenizBank" },  // DenizBank 6 Aralık 2026'da Bonus'tan Maximum'a geçti
    { k:"paraf",      name:"Paraf",       sub:"Halkbank" },
    { k:"bankkart",   name:"Bankkart",    sub:"Ziraat Bankası" },
    { k:"qnb",        name:"QNB",         sub:"QNB kartları" },
    { k:"mastercard", name:"Masterpass",  sub:"Mastercard" } ] },
  { k:"operator", name:"Operatörüm", items:[
    { k:"turkcell",   name:"Turkcell" },
    { k:"turktelekom",name:"Türk Telekom" },
    { k:"vodafone",   name:"Vodafone" } ] },
  { k:"uyelik", name:"Üyeliklerim", items:[
    { k:"hopi",       name:"Hopi",        sub:"Paracık" },
    { k:"zubizu",     name:"Zubizu" } ] },
  { k:"durum", name:"Öğrenci / meslek", items:[
    { k:"ogrenci",    name:"Öğrenci" },
    { k:"ogretmen",   name:"Öğretmen" } ] }
];

/* BRANDS.sale: mağazanın KENDİ sitesindeki indirimli ürünler sayfası (13 Aralık 2026'da mağaza ana sayfasındaki bağlantıdan doğrulandı).
   Metin ya da { kadin, erkek, cocuk } olabilir. Sezonluk adresler (yıl sonu, sezon indirimi) bozulabilir; güncellemede kontrol edilmeli. */
/* Kart ödülleri: mağazaya değil sektöre verilen banka kampanyaları.
   Seçili kartı olan kullanıcıya "Sana özel"de, o kartın bölümünün en üstünde gösterilir; end tarihinden sonra otomatik gizlenir. */
window.CARD_DEALS = [
  { perk:"bankkart", title:"Yeni yıl alışverişine 3.000 TL'ye varan Jest Lira",
    rule:"Giyim, ayakkabı, kozmetik (ve oyuncak, ev tekstili) mağazalarında tek seferde 5.000 TL ve üzeri her alışverişe 500 TL Jest Lira; kişi başı en fazla 3.000 TL.",
    where:"Bankkart anlaşmalı mağazalar, online dahil", join:"Alışverişten önce Bankkart Mobil'den katıl",
    note:"Sadece bireysel Bankkart kredi kartı (Başak, Business, Jest Ücretsiz hariç). Aynı mağazada günde ilk işlem sayılır. Diğer kampanyalarla birleşmez.",
    start:"2026-12-01", end:"2026-12-31",
    src:"https://www.bankkart.com.tr/kampanyalar/diger-kampanyalar/yeni-yil-alisverislerinize-toplam-3000-tl-jest-lira", checked:"2026-12-13" },
  { perk:"paraf", title:"Giyim, optik ve saat alışverişine 2.000 TL'ye varan ParafPara",
    rule:"Tek seferde 3.000 TL ve üzeri her giyim, optik veya saat alışverişine 200 TL ParafPara; toplam 2.000 TL'ye kadar. Mobil/QR ödemede ek ParafPara var.",
    where:"Yurt içi giyim, optik, saat mağazaları; pazaryeri siteleri hariç", join:"Katılım şartını Paraf Mobil'den kontrol et",
    note:"Paraf, Parafly, ek ve sanal kartlar dahil; Paraf Gençİz, banka kartları, ticari kartlar ve ParafPara ile ödeme hariç. Kişi başı bir kez.",
    start:"2026-12-01", end:"2026-12-31",
    src:"https://haberdijital.com.tr/halkbank-3000-tl-ve-uzeri-alisveris-kampanyasi-2026/", checked:"2026-12-13" }
];

const SRC = "https://indirimkodu.indirim.in/";
const TURKCELL_SRC = "https://www.turkcell.com.tr/kampanyalar/marka-kampanyalari";
const NEWS = "https://www.yeniizmir.com/asil-indirim-simdi-basliyor-unlu-giyim-markalarinin-indirim-takvimi-belli-oldu";

window.BRANDS = {
  lcw:        { name:"LC Waikiki",           kind:"giyim",    url:"https://www.lcw.com",                  color:"#1d4ed8", src:SRC+"lc-waikiki-indirim-kodu",   checked:"2026-12-12", sale:{ kadin:"https://www.lcw.com/kampanyalar/kadin-indirimli-urunler-lcw" } },
  koton:      { name:"Koton",                kind:"giyim",    url:"https://www.koton.com",                color:"#111827", src:SRC+"koton-indirim-kodu",        checked:"2026-12-12", sale:"https://www.koton.com/indirim-anasayfa" },
  defacto:    { name:"DeFacto",              kind:"giyim",    url:"https://www.defacto.com.tr",           color:"#0f766e", src:SRC+"defacto-indirim-kodu",      checked:"2026-12-12" },
  mavi:       { name:"Mavi",                 kind:"giyim",    url:"https://www.mavi.com",                 color:"#1e3a8a", src:SRC+"mavi-indirim-kodu",         checked:"2026-12-12" },
  avva:       { name:"AVVA",                 kind:"giyim",    url:"https://www.avva.com.tr",              color:"#7c2d12", src:SRC+"avva-indirim-kodu",         checked:"2026-12-12", sale:"https://www.avva.com.tr/outlet" },
  ramsey:     { name:"Ramsey",               kind:"giyim",    url:"https://www.ramsey.com.tr",            color:"#0c4a6e", src:SRC+"ramsey-indirim-kodu",       checked:"2026-12-13" },
  damattween: { name:"Damat Tween",          kind:"giyim",    url:"https://www.damattween.com",           color:"#312e81", src:SRC+"damat-tween-indirim-kodu",  checked:"2026-12-12", sale:"https://www.damattween.com/dt-online-sale/" },
  tudors:     { name:"Tudors",               kind:"giyim",    url:"https://www.tudors.com",               color:"#14532d", src:SRC+"tudors-indirim-kodu",       checked:"2026-12-12", sale:"https://www.tudors.com/outlet" },
  suvari:     { name:"Süvari",               kind:"giyim",    url:"https://www.suvari.com.tr",            color:"#78350f", src:SRC+"suvari-indirim-kodu",       checked:"2026-12-12" },
  kip:        { name:"Kip",                  kind:"giyim",    url:"https://www.kip.com.tr",               color:"#334155", src:SRC+"kip-indirim-kodu",          checked:"2026-12-11", sale:"https://www.kip.com.tr/collections/indirim" },
  altinyildiz:{ name:"Altınyıldız Classics", kind:"giyim",    url:"https://www.altinyildizclassics.com",  color:"#1f2937", src:SRC+"altinyildiz-indirim-kodu",  checked:"2026-12-12", sale:"https://www.altinyildizclassics.com/outlet-c" },
  pierre:     { name:"Pierre Cardin",        kind:"giyim",    url:"https://www.pierrecardin.com.tr",      color:"#0e7490", src:SRC+"pierre-cardin-indirim-kodu", checked:"2026-12-12" },
  lacoste:    { name:"Lacoste",              kind:"giyim",    url:"https://www.lacoste.com.tr",           color:"#166534", src:SRC+"lacoste-indirim-kodu",      checked:"2026-12-12" },
  nautica:    { name:"Nautica",              kind:"giyim",    url:"https://www.nautica.com.tr",           color:"#1e40af", src:SRC+"nautica-indirim-kodu",      checked:"2026-12-12" },
  gap:        { name:"GAP",                  kind:"giyim",    url:"https://www.gap.com.tr",               color:"#1e3a8a", src:SRC+"gap-indirim-kodu",          checked:"2026-12-13", sale:"https://gap.com.tr/midseason/" },
  ltb:        { name:"LTB",                  kind:"giyim",    url:"https://www.ltbjeans.com",             color:"#0f172a", src:SRC+"ltb-jeans-indirim-kodu",    checked:"2026-12-12" },
  lufian:     { name:"Lufian",               kind:"giyim",    url:"https://www.lufian.com",               color:"#3f3f46", src:SRC+"lufian-indirim-kodu",       checked:"2026-12-12" },
  colins:     { name:"Colin's",              kind:"giyim",    url:"https://www.colins.com.tr",            color:"#b91c1c", src:SRC+"colins-indirim-kodu",       checked:"2026-12-12", sale:"https://www.colins.com.tr/c/indirimdekiler-1284" },
  network:    { name:"Network",              kind:"giyim",    url:"https://www.network.com.tr",           color:"#374151", src:SRC+"network-indirim-kodu",      checked:"2026-12-12", sale:"https://www.network.com.tr/network-outlet-930" },
  ipekyol:    { name:"İpekyol",              kind:"giyim",    url:"https://www.ipekyol.com.tr",           color:"#57534e", src:SRC+"ipekyol-indirim-kodu",      checked:"2026-12-12", sale:"https://www.ipekyol.com.tr/indirim-50" },
  twist:      { name:"Twist",                kind:"giyim",    url:"https://www.twist.com.tr",             color:"#9d174d", src:SRC+"twist-indirim-kodu",        checked:"2026-12-12", sale:"https://www.twist.com.tr/indirim-50" },
  mudo:       { name:"Mudo",                 kind:"giyim",    url:"https://www.mudo.com.tr",              color:"#44403c", src:SRC+"mudo-indirim-kodu",         checked:"2026-12-11", sale:"https://www.mudo.com.tr/outlet-tum-urunler" },
  milla:      { name:"Trendyol Milla",       kind:"giyim",    url:"https://www.trendyol.com/sr?q=trendyol%20milla",             color:"#f97316", src:SRC+"trendyol-milla-indirim-kodu", checked:"2026-12-12" },
  mango:      { name:"Mango",                kind:"giyim",    url:"https://shop.mango.com/tr",            color:"#3f3f46", src:SRC+"mango-indirim-kodu",        checked:"2026-12-12" },
  hm:         { name:"H&M",                  kind:"giyim",    url:"https://www2.hm.com/tr_tr/index.html", color:"#dc2626", src:SRC+"hm-indirim-kodu",           checked:"2026-12-12" },
  beymen:     { name:"Beymen",               kind:"coklu",    url:"https://www.beymen.com",               color:"#0b0b0b", src:SRC+"beymen-indirim-kodu",       checked:"2026-12-12" },
  boyner:     { name:"Boyner",               kind:"coklu",    url:"https://www.boyner.com.tr",            color:"#be123c", src:SRC+"boyner-indirim-kodu",       checked:"2026-12-13", sale:"https://www.boyner.com.tr/outlet-x-c3357225" },
  flo:        { name:"FLO",                  kind:"ayakkabi", url:"https://www.flo.com.tr",               color:"#ea580c", checked:"2026-12-22" },
  ayakkabidunyasi:{ name:"Ayakkabı Dünyası", kind:"ayakkabi", url:"https://www.ayakkabidunyasi.com.tr",   color:"#b45309", src:SRC+"ayakkabi-dunyasi-indirim-kodu", checked:"2026-12-12" },
  hotic:      { name:"Hotiç",                kind:"ayakkabi", url:"https://www.hotic.com.tr",             color:"#991b1b", src:SRC+"hotic-indirim-kodu",        checked:"2026-12-12" },
  derimod:    { name:"Derimod",              kind:"ayakkabi", url:"https://www.derimod.com.tr",           color:"#713f12", src:SRC+"derimod-indirim-kodu",      checked:"2026-12-13" },
  desa:       { name:"Desa",                 kind:"ayakkabi", url:"https://www.desa.com.tr",              color:"#7f1d1d", src:SRC+"desa-indirim-kodu",         checked:"2026-12-12", sale:"https://www.desa.com.tr/outlet?kategori=2" },
  dsdamat:    { name:"D'S Damat",            kind:"giyim",    url:"https://www.dsdamat.com",              color:"#1e293b", src:TURKCELL_SRC, checked:"2026-12-12", sale:"https://www.dsdamat.com/ds-online-sale/" },
  intersport: { name:"Intersport",           kind:"spor",     url:"https://www.intersport.com.tr",        color:"#1d4ed8", src:SRC+"intersport-indirim-kodu", checked:"2026-12-13", sale:"https://www.intersport.com.tr/indirimli-urunler/" },
  superstep:  { name:"Superstep",            kind:"spor",     url:"https://www.superstep.com.tr",         color:"#111827", src:SRC+"superstep-indirim-kodu", checked:"2026-12-11", sale:"https://www.superstep.com.tr/yil-sonu-indirimi/" },
  penti:      { name:"Penti",                kind:"icgiyim",  url:"https://www.penti.com",                color:"#db2777", src:SRC+"penti-indirim-kodu",        checked:"2026-12-10", sale:"https://www.penti.com/tr/c/indirimdekiler" },
  modanisa:   { name:"Modanisa",             kind:"tesettur", url:"https://www.modanisa.com",             color:"#a21caf", src:SRC+"modanisa-indirim-kodu",     checked:"2026-12-13", sale:"https://www.modanisa.com/outlet-12.list" },
  zara:       { name:"Zara",                 kind:"giyim",    url:"https://www.zara.com/tr/",             color:"#18181b", src:NEWS, checked:"2026-12-07" },
  pullbear:   { rehber:1, liste:1, name:"Pull&Bear", kind:"giyim",    url:"https://www.pullandbear.com",          color:"#4b5563", checked:"2026-12-29" },
  bershka:    { name:"Bershka",              kind:"giyim",    url:"https://www.bershka.com/tr/",          color:"#525252", src:NEWS, checked:"2026-12-07" },
  stradivarius:{ rehber:1, name:"Stradivarius", kind:"giyim", url:"https://www.stradivarius.com",         color:"#78716c", checked:"2026-12-30" },
  massimo:    { name:"Massimo Dutti",        kind:"giyim",    url:"https://www.massimodutti.com/tr/",     color:"#44403c", src:NEWS, checked:"2026-12-07" },
  oysho:      { name:"Oysho",                kind:"icgiyim",  url:"https://www.oysho.com/tr/",            color:"#9f1239", src:NEWS, checked:"2026-12-07" },
  vs:         { name:"Victoria's Secret",    kind:"icgiyim",  url:"https://www.victoriassecret.com.tr",   color:"#be185d", src:NEWS, checked:"2026-12-07" },
  yargici:    { name:"Yargıcı",              kind:"giyim",    url:"https://www.yargici.com",              color:"#6b4f3a", src:SRC+"yargici-indirim-kodu",      checked:"2026-12-12", sale:"https://www.yargici.com/outlet" },
  oxxo:       { name:"OXXO",                 kind:"giyim",    url:"https://www.oxxo.com.tr",              color:"#1f1f1f", src:SRC+"oxxo-indirim-kodu",         checked:"2026-12-12", sale:"https://www.oxxo.com.tr/tr/super-fiyatlar/" },
  kemaltanca: { name:"Kemal Tanca",          kind:"ayakkabi", url:"https://www.kemaltanca.com.tr",        color:"#8b1d2c", src:SRC+"kemal-tanca-indirim-kodu",  checked:"2026-12-13" },
  converse:   { name:"Converse",             kind:"ayakkabi", url:"https://www.converse.com.tr",          color:"#18181b", src:SRC+"converse-indirim-kodu",     checked:"2026-12-13", sale:"https://www.converse.com.tr/sezon-indirimi/" },
  /* Spor */
  uspolo:     { name:"U.S. Polo Assn.",      kind:"giyim",    url:"https://tr.uspoloassn.com",            color:"#0b2545", src:SRC+"us-polo-assn-indirim-kodu", checked:"2026-12-13", logo:"uspoloassn.com", sale:"https://tr.uspoloassn.com/indirim-festivali/" },
  columbia:   { name:"Columbia",             kind:"spor",     url:"https://www.columbia.com.tr",          color:"#1e40af", checked:"2026-12-14" },
  sporthink:  { name:"Sporthink",            kind:"spor",     url:"https://www.sporthink.com.tr",         color:"#111827", checked:"2026-12-14" },
  hatemoglu:  { name:"Hatemoğlu",            kind:"giyim",    url:"https://www.hatemoglu.com",            color:"#1f2937", checked:"2026-12-14" },
  dagi:       { name:"DAGİ",                 kind:"icgiyim",  url:"https://www.dagi.com.tr",              color:"#be185d", checked:"2026-12-14" },
  jeanslab:   { name:"JeansLab",             kind:"giyim",    url:"https://www.jeanslab.com",             color:"#1e3a8a", checked:"2026-12-14" },
  ms:         { name:"Marks & Spencer",      kind:"giyim",    url:"https://www.marksandspencer.com.tr",   color:"#14532d", checked:"2026-12-14" },
  saatsaat:   { name:"Saat&Saat",            kind:"taki",     url:"https://www.saatvesaat.com.tr",        color:"#78350f", checked:"2026-12-14" },
  konyalisaat:{ name:"Konyalı Saat",         kind:"taki",     url:"https://www.konyalisaat.com.tr",       color:"#7c2d12", checked:"2026-12-16" },
  fitmoda:    { name:"Fitmoda",              kind:"spor",     url:"https://www.fitmoda.com",              color:"#111827", checked:"2026-12-17" },
  /* Dipbu Home: ev & yaşam mağazaları */
  slazenger:  { name:"Slazenger",            kind:"spor",     url:"https://www.slazenger.com.tr",         color:"#b91c1c", checked:"2026-12-22" },
  tac:        { name:"Taç",                  kind:"ev",       url:"https://www.tac.com.tr",               color:"#c8102e", checked:"2026-12-17" },
  linens:     { name:"Linens",               kind:"ev",       url:"https://www.linens.com.tr",            color:"#1f2937", checked:"2026-12-17" },
  madamecoco: { name:"Madame Coco",          kind:"ev",       url:"https://www.madamecoco.com",           color:"#111111", checked:"2026-12-17" },
  kutahyaporselen:{ name:"Kütahya Porselen", kind:"ev",       url:"https://www.kutahyaporselen.com",      color:"#1e3a8a", checked:"2026-12-17" },
  sportive:   { name:"Sportive",             kind:"spor",     url:"https://www.sportive.com.tr",          color:"#e4002b", src:SRC+"sportive-indirim-kodu",     checked:"2026-12-13" },
  nike:       { name:"Nike",                 kind:"spor",     url:"https://www.nike.com/tr/",             color:"#111111", src:SRC+"nike-indirim-kodu",         checked:"2026-12-12" },
  adidas:     { name:"adidas",               kind:"spor",     url:"https://www.adidas.com.tr",            color:"#27272a", src:SRC+"adidas-indirim-kodu",       checked:"2026-12-13", sale:{ kadin:"https://www.adidas.com.tr/tr/kadin-sezon_sonu_indirimi", erkek:"https://www.adidas.com.tr/tr/erkek-sezon_sonu_indirimi", cocuk:"https://www.adidas.com.tr/tr/cocuk-sezon_sonu_indirimi" } },
  puma:       { name:"Puma",                 kind:"spor",     url:"https://tr.puma.com",                  color:"#b91c1c", src:SRC+"puma-indirim-kodu",         checked:"2026-12-09", sale:"https://tr.puma.com/outlet.html" },
  decathlon:  { name:"Decathlon",            kind:"spor",     url:"https://www.decathlon.com.tr",         color:"#0369a1", src:SRC+"decathlon-indirim-kodu",    checked:"2026-12-13" },
  /* Takı */
  atasay:     { name:"Atasay",               kind:"taki",     url:"https://www.atasay.com",               color:"#8a6d1f", src:SRC+"atasay-indirim-kodu",       checked:"2026-12-13" },
  altinbas:   { name:"Altınbaş",             kind:"taki",     url:"https://www.altinbas.com",             color:"#a16207", src:SRC+"altinbas-indirim-kodu",     checked:"2026-12-13", sale:"https://www.altinbas.com/indirimli-urunler" },
  pandora:    { name:"Pandora",              kind:"taki",     url:"https://tr.pandora.net",               color:"#9d4b6a", src:"https://tr.pandora.net/",       checked:"2026-12-12" },
  /* Tesettür */
  armine:     { name:"Armine",               kind:"tesettur", url:"https://www.armine.com",               color:"#7c3a52", src:SRC+"armine-indirim-kodu",       checked:"2026-12-13", sale:"https://www.armine.com/indirim-firsatlari" },
  aker:       { name:"Aker",                 kind:"tesettur", url:"https://www.aker.com.tr",              color:"#0f5e5a", src:SRC+"aker-indirim-kodu",         checked:"2026-12-11", sale:"https://www.aker.com.tr/indirimli-urunler" },
  /* İç giyim */
  suwen:      { name:"Suwen",                kind:"icgiyim",  url:"https://www.suwen.com.tr",             color:"#b4536a", src:SRC+"suwen-indirim-kodu",        checked:"2026-12-12", sale:"https://www.suwen.com.tr/c/outlet-indirimleri" },
  /* Güzellik */
  rossmann:   { name:"Rossmann",             kind:"kozmetik", url:"https://www.rossmann.com.tr",          color:"#c8102e", src:SRC+"rossmann-indirim-kodu",     checked:"2026-12-12" },
  gratis:     { name:"Gratis",               kind:"kozmetik", url:"https://www.gratis.com",               color:"#c026d3", src:SRC+"gratis-indirim-kodu",       checked:"2026-12-12" },
  flormar:    { name:"Flormar",              kind:"kozmetik", url:"https://www.flormar.com.tr",           color:"#be185d", src:SRC+"flormar-indirim-kodu",      checked:"2026-12-12", sale:"https://www.flormar.com.tr/firsat-urunleri/" },
  calvinklein:{ name:"Calvin Klein",          kind:"giyim",    url:"https://tr.calvinklein.com",          color:"#1d1d1b", checked:"2026-12-14", sale:"https://tr.calvinklein.com/secili-urunlerde-sezon-sonu-indirimi" },
  vakko:{       name:"Vakko",                 kind:"giyim",    url:"https://www.vakko.com",               color:"#000000", checked:"2026-12-14", sale:"https://www.vakko.com/outlet-c-312" },
};

const K = ["kadin"], E = ["erkek"], C = ["cocuk"], KE = ["kadin","erkek"], ALL = ["kadin","erkek","cocuk"];

/* KAMPANYA-BAŞ (tools/kampanya/yaz.js yazar, elle değiştirilmez) */
window.CAMPAIGNS = [
  {"brand":"hatemoglu","title":"Seçili ürünlerde ilk ürüne %20, sonrakilere %50 indirim","badge":"%20 + %50","pct":50,"type":"indirim","gen":["erkek"],"prod":["Seçili ürünler"],"channel":"belirsiz","src":"https://www.hatemoglu.com/secili-urun-kampanyalari","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"hatemoglu","title":"Seçili ürünlerde sepette ilk ürüne %10, sonrakilere %15 indirim","badge":"%10 + %15","pct":15,"type":"indirim","gen":["erkek"],"prod":["Seçili ürünler"],"channel":"belirsiz","src":"https://www.hatemoglu.com/yeni-sezon-kampanyasi","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"hatemoglu","title":"Seçili ürünlerde 2 gömlek alana 555 TL indirim","badge":"555 TL","pct":0,"type":"indirim","gen":["erkek"],"prod":["gomlek"],"channel":"belirsiz","src":"https://www.hatemoglu.com/gomlek-kampanyasi","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"hatemoglu","title":"Seçili ürünlerde 2 kazak alana 555 TL indirim","badge":"555 TL","pct":0,"type":"indirim","gen":["erkek"],"prod":["triko"],"channel":"belirsiz","src":"https://www.hatemoglu.com/kazak-kampanyasi","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"hatemoglu","title":"Seçili ürünlerde 2 pantolon alana 555 TL indirim","badge":"555 TL","pct":0,"type":"indirim","gen":["erkek"],"prod":["pantolon"],"channel":"belirsiz","src":"https://www.hatemoglu.com/pantolon-firsatlari-kampanyasi","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"hatemoglu","title":"Seçili ürünlerde 2 takım elbise alana 2.000 TL indirim","badge":"2.000 TL","pct":0,"type":"indirim","gen":["erkek"],"prod":["takim"],"channel":"belirsiz","src":"https://www.hatemoglu.com/takim-elbise-kampanyasi","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"koton","title":"Axess kartlara 6 aya varan taksit","badge":"6 taksit","pct":0,"type":"taksit","perk":["axess"],"gen":["kadin","erkek","cocuk"],"prod":["Kampanyaya dahil ürünler"],"channel":"her_ikisi","src":"https://www.koton.com/kampanyalarimiz","start":"2026-07-01","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"koton","title":"QNB kartlara peşin fiyatına 6 taksit","badge":"6 taksit","pct":0,"type":"taksit","perk":["qnb"],"gen":["kadin","erkek","cocuk"],"prod":["Kampanyaya dahil ürünler"],"channel":"her_ikisi","src":"https://www.koton.com/kampanyalarimiz","start":"2026-07-01","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"saatsaat","title":"Seçili online özel ürünlerde 1.000 TL ve üzeri alışverişe tutara göre 100 TL ile 1.000 TL arası indirim","badge":"1.000 TL'ye varan","pct":0,"type":"indirim","gen":["kadin","erkek"],"prod":["Seçili ürünler"],"channel":"online","src":"https://www.saatvesaat.com.tr/kampanyalar-bilgilendirme","end":"2027-01-03","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"},
  {"brand":"saatsaat","title":"World kartla 15.000 TL ve üzeri alışverişe 3.035 TL puan (karta ait uygulamadan katılım gerekir)","badge":"3.035 TL puan","pct":0,"type":"kart","perk":["world"],"gen":["kadin","erkek"],"prod":["Kampanyaya dahil ürünler"],"channel":"her_ikisi","src":"https://www.saatvesaat.com.tr/kampanyalar-bilgilendirme","start":"2026-12-01","end":"2026-12-31","checked":"2026-12-30","gor":"2026-12-30T16:45:10.107Z"}
];
/* KAMPANYA-SON */

/* ===================== HAFTANIN AKILLI ALIŞVERİŞLERİ =====================
   Kural: Sadece kaynakta birlikte geçerli olduğu AÇIKÇA yazan kampanyalar birleştirilir
   ("ek indirim", "tüm indirimlere ek", "indirimli/promosyonlu ürünlerde ek", tek kampanyada "%X + Y TL").
   steps[].b + steps[].t → CAMPAIGNS içindeki marka + başlık (birebir). Biri biterse taktik otomatik gizlenir.
   calc: base etiket fiyatı → pct sırayla uygulanır → tl.off, sepet tl.min ve üzerindeyse düşülür;
         back: fiyattan düşmeyen geri kazanım (Paracık vb.), ayrı satırda gösterilir.
   perk: varsa taktik sadece o kartı/üyeliği seçen kullanıcıya gösterilir (Sana özel seçimleri). */
window.TACTICS = [
  // KURAL: Buraya yalnızca, birlikte kullanılabildiği mağazanın ya da kart/operatörün KENDİ sayfasında açıkça yazan
  // birleşimler girer ve her birinde proof (adres, o sayfadaki ifade, kontrol tarihi) bulunur. Kupon sitelerindeki
  // bilgiyle ya da tahminle birleşim yazılmaz. "Varan" oranlar birbiriyle çarpılıp toplam oran gösterilmez.
];

/* ===== Görsel izni ve gizlenen markalar =====
   IMG_OK: ürün fotoğrafını göstermek için mağazanın İZNİ olan markalar (affiliate ürün feed'i ya da yazılı izin).
           Listede olmayan markanın ürünleri fotoğrafsız gösterilir (ad, fiyat, beden, mağaza bağlantısı kalır)
           ve ürün okuması fotoğraf adresi yazmaz. İzin geldikçe buraya  anahtar:true  eklenir.
   HIDDEN_BRANDS: affiliate programı onaylanana kadar sitede HİÇ görünmeyen markalar
           (kampanya, ürün, mağaza sayfası, arama). Onay gelince listeden çıkarılır.
   Bu blok dosyanın sonunda durur: aşağıdaki süzme, veriyi kullanan her yerde (site, uygulama, sayfa üretici) aynı sonucu verir. */
/* TEK_INDIRIM: sepet indirimini yalnız bir ürüne yapan mağaza (ürün sayfasındaki "Sepette" tutarı tek ürün alınınca doğrudur). Sepette böyle birden çok ürün olunca toplam etiket fiyatıyla
   yazılır (app.js tekIndirim: sepet ve kombinler). 1: bütün "Sepette" ürünleri; sayı: yalnız indirimi bu yüzde olanlar.
   Hatemoğlu: 29 Aralık 2026'da iki sepette %10 tek ürüne düştü, üstüne 250 TL. Taç: "Tekli Alımda %25", ikinci üründe kampanya "2. ürüne %50" oluyor. */
window.TEK_INDIRIM = { hatemoglu: 1, tac: 25 };

// ReklamStore ortaklık (affiliate) bağlantıları: mağazaya giden her bağlantı bu takip linkinden geçer, satıştan komisyon alınır.
// Bu linkler herkese açık takip linkleridir (feed anahtarı değildir). offer_id: ReklamStore kampanya numarası.
window.AFF_OFFERS = { colins: 3678, sportive: 1603, columbia: 2487, puma: 56351, sporthink: 60536, hatemoglu: 62033, hotic: 60315,
  koton: 5533, ayakkabidunyasi: 61684, dagi: 61267, jeanslab: 62074, gap: 55899, ms: 56329, saatsaat: 4363, konyalisaat: 61790,
  modanisa: 580, fitmoda: 61275, slazenger: 61650, flo: 62376, tac: 56601, linens: 5951, madamecoco: 61826, kutahyaporselen: 62144, pullbear: 328076, stradivarius: 392595 };
/* Tradedoubler mağazaları (tools/feed/tradedoubler.js): numara Tradedoubler program numarasıdır, bağlantı o ağın biçimindedir.
   sale: 289 ve önceki uygulamalar bağlantıyı yalnız mağazaların url, aff ve sale alanlarındaki alan adlarına açar (app.js DIS_ALAN); ağın alan adı onlara böyle ulaşır.
   Ekranda kullanılmaz (saleUrl yalnız ortaklığı olmayan mağazada). O sürümler kalmayınca silinir. */
window.TD_MAGAZA = ["pullbear", "stradivarius"];
Object.entries(window.AFF_OFFERS).forEach(([k, id]) => { const b = window.BRANDS[k]; if (!b) return;
  if (window.TD_MAGAZA.includes(k)) { b.aff = "https://clk.tradedoubler.com/click?p=" + id + "&a=3513599&url=" + encodeURIComponent(b.url + "/tr/"); b.sale = "https://tradedoubler.com"; }
  else b.aff = "https://ad.reklm.com/aff_c?offer_id=" + id + "&aff_id=44037"; });

// ReklamStore feed'i ürün görsellerini yayıncıların kullanması için veriyor: feed mağazalarının görselleri gösterilir
window.IMG_OK = Object.fromEntries(Object.keys(window.AFF_OFFERS).map(k => [k, true]));
// Dipbu'da yalnızca ortaklık anlaşması olan (komisyon alınan, verisi feed'den yasal olarak gelen) mağazalar yer alır.
// Diğer mağazalar, onların kampanyaları ve taktikleri listeden çıkarılır.
window.HIDDEN_BRANDS = Object.keys(window.BRANDS).filter(k => !window.AFF_OFFERS[k]);
(function () {
  const W = typeof window !== "undefined" ? window : globalThis, H = new Set(W.HIDDEN_BRANDS || []);
  H.forEach(k => { delete W.BRANDS[k]; });
  W.CAMPAIGNS = (W.CAMPAIGNS || []).filter(c => !H.has(c.brand));
  W.TACTICS = (W.TACTICS || []).filter(t => !H.has(t.brand) && !(t.steps || []).some(s => H.has(s.b)));
})();

/* Mağazaya geçişin siteden gelen düzeltmesi (29 Aralık 2026). Bu dosya uygulamada her açılışta dipbu.app'ten okunur ve app.js'ten önce çalışır; paketteki
   hızlı sepet betiğine (GAP, Koton, M&S, Sportive, Madame Coco) yeni sürüm beklemeden ekleme yapar.
   Neden: Koton kotlarda bel ve boy iki ayrı seçenek ("31" ve "32"), Dipbu'da tek beden ("31/32"). Betik "31/32"yi bulamıyor, kot sepete girmeden ödemeye geçiliyordu.
   Kopan istek de yeniden denenir.
   Ürün bilgisindeki iki seçenek tek "beden" seçeneğine çevrilir: her beden, mağazanın o bel ve boy için yazdığı üründür (aynı renk). Eklenemeyen ürünler
   sürücüye bırakılır (dipbuEksik), ödeme ekranında yazılır. app.js siteden gelmeye başlayınca bu parça oraya taşınır. */
(function () {
  const W = typeof window !== "undefined" ? window : globalThis, C = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.StoreCart;
  const birlestir = async function (j, al) {
    var V = j.variants || [], b = V.filter(function (v) { return /(^|_)size(_id)?$/.test(v.attribute_key) && !/secondary/.test(v.attribute_key); })[0], l = V.filter(function (v) { return /secondary_size/.test(v.attribute_key); })[0], r = V.filter(function (v) { return /colou?r/.test(v.attribute_key); })[0], p = j.product;
    var iki = function (v) { return v && v.options && v.options.length && v.options.every(function (o) { return /^\d{2}$/.test(String(o.label).trim()); }); };
    if (!p || !iki(b) || !iki(l)) return null;
    var B = b.attribute_key, L = l.attribute_key, R = r && r.attribute_key, O = {}, git = [];
    var ekle = function (x) {
      (x.variants || []).forEach(function (v) { (v.options || []).forEach(function (o) {
        var q = o.product, a = q && q.attributes; if (!a || a[B] == null || a[L] == null || R && a[R] !== p.attributes[R]) return;
        var ad = a[B] + "/" + a[L], var_ = q.in_stock !== false && !(typeof q.stock === "number" && q.stock <= 0);
        if (!O[ad]) O[ad] = { label: ad, product: q, is_selectable: var_ }; else if (O[ad].product.pk !== q.pk) O[ad].cift = 1;
      }); });
    };
    ekle(j);
    l.options.forEach(function (o) { if (o.product && o.product.pk !== p.pk && o.product.absolute_url) git.push(o.product.absolute_url); });
    (await Promise.all(git.slice(0, 5).map(function (u) { return al(u).catch(function () { return null; }); }))).forEach(function (x) { if (x && x.product) ekle(x); });
    return Object.assign({}, j, { variants: [{ attribute_key: "beden", options: Object.keys(O).map(function (k) { return O[k]; }).filter(function (o) { return !o.cift; }) }] });
  };
  /* Mağazanın bedeni başka yazışı (Sportive, 29 Aralık): "14-15 Yaş" mağazada "14-15"; "XS" mağazada boy ekiyle "XS7". Birebir ad yoksa ve tek seçenek
     uyuyorsa o seçenek istenen adla gösterilir; betik onu ekler. Birden çok seçenek uyarsa dokunulmaz. Dönen: mağazanın yazdığı beden (yalnız boy ekliyse yazılır) */
  const esle = function (j, sz) {
    var N = function (v) { return String(v == null ? "" : v).toLocaleUpperCase("tr").replace(/\s+/g, "").replace(/(^|[\/-])([2-6])X(?=[SL])/g, function (m, b, n) { return b + Array(+n + 1).join("X"); }); };
    var v = ((j && j.variants) || []).filter(function (q) { return /beden|numara|size|boy$|ebat/i.test(q.attribute_key || ""); })[0], w = N(sz), l = (v && v.options) || [];
    if (!w || !l.length || l.some(function (o) { return N(o.label) === w; })) return null;
    var yas = (w.match(/^(\d{1,2}(?:-\d{1,2})?)YAŞ$/) || [])[1], harf = /^(X{0,4}[SL]|M)$/.test(w);
    if (yas && l.some(function (o) { return !/^\d{1,2}(-\d{1,2})?$/.test(N(o.label)); })) return null;      // yanında "9-12 Ay" yazan listede çıplak sayı yaş sayılmaz
    var u = l.filter(function (o) { var t = N(o.label); return yas ? t === yas : harf && t.replace(/\d{1,2}$/, "") === w && t !== w; });
    if (u.length !== 1) return null; var ad = String(u[0].label).trim(); u[0].label = sz; return yas ? "" : ad;
  };
  /* Betik çalışırken mağaza isteklerine süre sınırı ve yeniden deneme (betikte yok: tek kopan istek o ürünü eksik bırakıyordu). Okuma en çok 3 kez denenir.
     Ekleme yanıtı gelmediyse önce sepet okunur; ürün oradaysa eklenmiş sayılır, yoksa bir kez daha eklenir: adet artmaz */
  const kur = function (birlestir, esle, istenen) {
    if (window.__dipbuF) return; var F = window.__dipbuF = window.fetch, H = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
    var uyu = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var iste = function (u, o, ms) {
      var c = window.AbortController ? new AbortController() : null, t, sinir = new Promise(function (ok, no) { t = setTimeout(function () { if (c) c.abort(); no(new Error("zaman")); }, ms); });
      var is = F.call(window, u, Object.assign({}, o, c ? { signal: c.signal } : {})).then(function (r) { return r.text().then(function (m) { var j = null; try { j = JSON.parse(m); } catch (e) {} return { s: r.status, m: m, j: j }; }); });
      return Promise.race([is, sinir]).then(function (x) { clearTimeout(t); return x; }, function (e) { clearTimeout(t); throw e; });
    };
    var gecici = function (x) { return !x || x.s >= 500 || x.s === 429 || x.s === 408; };
    var oku = async function (u, o) { for (var k = 0, x, h; k < 3; k++) { if (k) await uyu(600 * k); x = h = null; try { x = await iste(u, o, 10000); } catch (e) { h = e; } if (!gecici(x)) return x; } if (h) throw h; return x; };
    var yanit = function (x) { return new Response(x.m, { status: x.s, headers: { "Content-Type": "application/json" } }); };
    var al = function (u) { return oku(String(u).split("?")[0] + "?format=json", { credentials: "same-origin", headers: H }).then(function (x) { return x.j; }); };
    // Dipbu'da bedeni yazmayan ürünün mağazadaki tek seçeneği: gerçek bir bedense ("L", "43-46") ödeme ekranında yazılır
    var tekBeden = function (u, j) {
      var v = ((j && j.variants) || []).filter(function (q) { return /beden|numara|size|boy$|ebat/i.test(q.attribute_key || ""); })[0], l = v ? (v.options || []).filter(function (o) { return o.product && o.is_selectable !== false && o.in_stock !== false; }) : [];
      if (l.length === 1 && /^((\d?X{0,4}[SL]|M)(\/(\d?X{0,4}[SL]|M))?|\d{2}([.,]5)?|\d{2}[-\/X]\d{2}|\d{1,2}(-\d{1,2})? ?(Y(AŞ)?|M|AY))$/i.test(String(l[0].label).trim())) (window.__dipbuTekB = window.__dipbuTekB || {})[u.split("?")[0]] = String(l[0].label).trim();
    };
    window.fetch = async function (u, o) {
      if (typeof u !== "string") return F.apply(window, arguments);
      if (/\?format=json$/.test(u)) { var x = await oku(u, o); try { tekBeden(u, x.j); } catch (e) {} try { var j = x.j && await birlestir(x.j, al) || x.j, yol = u.split("?")[0], sz = istenen.filter(function (i) { return i.u === yol && i.sz; });
        sz.forEach(function (i) { var ad = esle(j, i.sz); if (ad) (window.__dipbuTekB = window.__dipbuTekB || {})[yol + "|" + i.sz] = ad; }); if (j) x.m = JSON.stringify(j); } catch (e) {} return yanit(x); }
      if (!/\/baskets\/basket\//.test(u)) return F.apply(window, arguments);
      if (!o || (o.method || "GET") !== "POST") return yanit(await oku(u, o));
      var pk = null, r = null, n = 0; try { pk = JSON.parse(o.body).product; } catch (e) {}
      for (;;) {
        try { r = await iste(u, o, 12000); } catch (e) { r = null; }
        if (r && r.s >= 200 && r.s < 300 && r.j && r.j.basket) return yanit(r);
        var b = null; try { b = await oku(u.split("?")[0], { credentials: "same-origin", headers: H }); } catch (e) {}
        var l = b && b.j && b.j.basket && b.j.basket.basketitem_set; if (l && l.some(function (i) { return i.product && i.product.pk === pk; })) return yanit(b);
        if (!l || n++ || !gecici(r)) { if (r) return yanit(r); throw new Error("ekleme yanitsiz"); }
      }
    };
  };
  // Betiğin kendi ürün listesi (adres ve beden); okunamazsa beden eşleme yapılmaz
  const istek = cart => { const m = cart.match(/\)\((\[\{"u":.*?\}\])\); try \{ var __j = /); try { return JSON.stringify(JSON.parse(m[1]).map(x => ({ u: x.u, sz: x.sz }))); } catch (e) { return "[]"; } };
  const sarma = cart => "try { ['dipbuEksik', 'dipbuTek', 'dipbuFark'].forEach(function (k) { sessionStorage.removeItem(k); }); (" + kur + ")(" + birlestir + ", " + esle + ", " + istek(cart) + "); } catch (e) {} var __k = await (async function () { " + cart + "\n})(); try { if (window.__dipbuF) { window.fetch = window.__dipbuF; window.__dipbuF = null; } } catch (e) {} " +
    "try { var __j2 = JSON.parse(__k), __t = window.__dipbuTekB || {}, __b = __j2.items.filter(function (x) { return x.ok && (x.sz ? __t[x.u + '|' + x.sz] : __t[x.u]); }).map(function (x) { return String(x.n || 'Ürün').slice(0, 46) + ': ' + (x.sz ? __t[x.u + '|' + x.sz] : __t[x.u]); }); if (__b.length) sessionStorage.setItem('dipbuTek', 'Mağazadaki beden\\n' + __b.join('\\n')); if (__j2.fark) sessionStorage.setItem('dipbuFark', __j2.fark); } catch (e) {} " +
    "try { var __l = JSON.parse(__k).items, __y = __l.filter(function (x) { return !x.ok; }); if (__y.length && __y.length < __l.length) sessionStorage.setItem('dipbuEksik', JSON.stringify(__y.map(function (x) { return { n: x.n || '', sz: x.sz || '', err: x.err || '' }; }))); } catch (e) {} return __k;";
  if (C && typeof C.open === "function") try {
    const ac = C.__dipbuAsil || C.open; C.__dipbuAsil = ac;      // yeniden çalışırsa öncekinin yerine geçer
    C.open = function (o) { try { if (o && typeof o.cart === "string" && o.cart.indexOf("?format=json") > 0) o = Object.assign({}, o, { cart: sarma(o.cart) }); } catch (e) {} return ac.call(C, o); };
  } catch (e) {}
  W.DIPBU_YAMA = { birlestir, sarma, esle };
})();
