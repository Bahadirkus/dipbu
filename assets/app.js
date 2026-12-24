/* Dipbu — mobil uygulama
   Ekranlar: Karşılama (2 adım) · Keşfet · Kategoriler · Kategori · Mağazalar · Mağaza · Sana özel ·
             Favoriler · Arama · Tüm kampanyalar · Kampanya detayı · İndirim takvimi · Profil ·
             Hakkımızda · Gizlilik · Kullanım koşulları
   Geri getiren özellikler: ürün takibi, "son ziyaretten beri yeni", takvim + telefon takvimine hatırlatma */
(function () {
  "use strict";

  /* ================= Veri ================= */
  const SITE = Object.assign({ name: "Dipbu", email: "", ga4: "", logos: true, updateEveryDays: 1 }, window.SITE || {});
  const EVERY = Math.min(7, Math.max(1, parseInt(SITE.updateEveryDays, 10) || 1));
  const BRANDS = window.BRANDS || {};
  const IMG_OK = window.IMG_OK || {};   // ürün fotoğrafı izni olan mağazalar (data/campaigns.js sonu)
  const RAW = (window.CAMPAIGNS || []).filter(c => !c.gor || Date.now() - Date.parse(c.gor) < 1728e5);   // 48 saattir mağazada doğrulanmayan kampanya gösterilmez (tools/kampanya)
  const PRODUCTS = window.PRODUCTS || [];
  const PGROUPS = window.PRODUCT_GROUPS || [];
  const PMAP = Object.fromEntries(PRODUCTS.map(p => [p.k, p]));
  /* Dipbu Home: ev kategorileri (PRODUCTS g:"ev"). Ev ürünleri kendi bölümünde (#/ev) listelenir; ana sayfa, kategori
     akışları, "Sırayla keşfet" ve aramalar moda ürünleriyle karışmaz. Mağaza ve marka sayfası kendi ürünlerinin hepsini gösterir. */
  const EVK = new Set(PRODUCTS.filter(p => p.g === "ev").map(p => p.k));
  const evMi = x => !!x && EVK.has(x.p);
  const bAdX = x => evMi(x) ? "Ölçü" : "Beden";   // ev ürününde beden yerine ölçü (tek kişilik, 50x90 cm…)
  const EV_OLCU = ["Bebek", "Tek kişilik", "Çift kişilik", "Queen size", "King size", "Süper king"];
  const EV_IZLEME = "17 Aralık 2026'dan";   // ev mağazalarının fiyat ölçümü bu gün başladı (Taç, Linens, Madame Coco, Kütahya Porselen)
  const PERK_GROUPS = window.PERK_GROUPS || [];
  const PERKS = Object.fromEntries(PERK_GROUPS.flatMap(g => g.items.map(i => [i.k, i])));
  const CARD_DEALS = window.CARD_DEALS || [];
  const DAY = 86400000;
  const MONTHS = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
  const MON_S = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
  const WD = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
  const GENDERS = [["all","Hepsi","👨‍👩‍👧"],["kadin","Kadın","👩"],["erkek","Erkek","👨"],["cocuk","Çocuk","🧒"]];
  const GENDER_LABEL = { all:"Herkes", kadin:"Kadın", erkek:"Erkek", cocuk:"Çocuk" };
  const CH = { online:"Online", magaza:"Mağazada", her_ikisi:"Online ve mağazada", uygulama:"Sadece uygulamada", belirsiz:"Belirtilmemiş" };
  const TYPE = { indirim:"İndirim", kupon:"Kupon kodu", kart:"Kart / üyelik avantajı", taksit:"Taksit (indirim değil)", sezon:"Sezon indirimi" };
  const MONO = { lcw:"LCW", uspolo:"USP", hm:"H&M", colins:"C's", vs:"VS", pullbear:"P&B", altinyildiz:"AY", pierre:"PC", ipekyol:"İY", massimo:"MD", damattween:"DT",
    ayakkabidunyasi:"AD", milla:"TM", ltb:"LTB", gap:"GAP", flo:"FLO", kip:"KİP", dsdamat:"DS", adidas:"adi", nike:"NK", puma:"PU", decathlon:"DEC",
    altinbas:"AB", atasay:"AT", pandora:"PA", gratis:"GR", flormar:"FM", yargici:"YG" };
  const HOME_TILES = ["mont","ayakkabi","bot","triko","pantolon","taki","kozmetik"];
  const POPULAR = ["Mont","Jean","Ayakkabı","Tişört","Elbise","Takı","Sneaker","Kazak","Bot"];
  const NON_APPAREL = ["tesettur","taki","kozmetik","malzeme"];   // giyim değil: beden süzgeci ve giyim listeleri dışında kalır
  const KIND_LABEL = { giyim:"Giyim", ayakkabi:"Ayakkabı", spor:"Spor", icgiyim:"İç giyim", tesettur:"Tesettür", taki:"Takı", kozmetik:"Kozmetik", ev:"Ev & yaşam", coklu:"Çok markalı" };
  const KIND_PRODS = {
    coklu: null,
    giyim: PRODUCTS.filter(p => p.g !== "ev").map(p => p.k).filter(k => !NON_APPAREL.includes(k)),
    ev: [...EVK],
    ayakkabi: ["ayakkabi","bot","canta","aksesuar"],
    icgiyim: ["icgiyim","corap","pijama","spor"],
    tesettur: ["tesettur","elbise","bluz","pantolon","mont","triko"],
    spor: ["spor","malzeme","ayakkabi","mont","tisort","sweat","pantolon","corap","canta"],
    taki: ["taki"],
    kozmetik: ["kozmetik"]
  };
  const SYN = {
    mont:"mont kaban parka dış giyim kışlık", triko:"triko kazak hırka kaşmir yün yelek süveter süeter", ayakkabi:"ayakkabı sneaker spor ayakkabı topuklu",
    bot:"bot çizme", icgiyim:"iç giyim sütyen külot boxer", tisort:"tişört t-shirt tshirt polo atlet", sweat:"sweatshirt sweat hoodie",
    pijama:"pijama ev giyim", spor:"spor eşofman koşu fitness outdoor",
    malzeme:"spor malzemesi top futbol topu raket kaleci eldiveni dambıl yoga mat antrenman ekipman", gomlek:"gömlek", canta:"çanta valiz", ceket:"ceket blazer deri ceket",
    takim:"takım elbise smokin damatlık", altust:"alt üst takım bebek takımı çocuk takımı ikili takım", elbise:"elbise etek abiye", bluz:"bluz", pantolon:"pantolon jean kot denim", corap:"çorap",
    aksesuar:"aksesuar kemer gözlük kravat şal eşarp", tesettur:"tesettür modest şal eşarp ferace tunik",
    taki:"takı mücevher pırlanta altın gümüş kolye küpe yüzük bileklik bilezik saat kol saati",
    kozmetik:"kozmetik makyaj ruj fondöten maskara cilt bakım krem deodorant duş jeli parfüm koku saç bakım",
    evyatak:"nevresim nevresim takımı çarşaf yorgan yastık battaniye pike alez uyku seti yatak örtüsü",
    evbanyo:"havlu bornoz banyo paspası banyo seti", evsofra:"sofra porselen tabak bardak fincan kupa kase yemek takımı kahvaltı takımı çatal kaşık bıçak masa örtüsü runner servis",
    evmutfak:"mutfak tencere tava saklama kabı kavanoz termos çaydanlık demlik", evtekstil:"halı kilim perde kırlent tül güneşlik koltuk örtüsü",
    evdekor:"dekorasyon vazo mum mumluk çerçeve ayna biblo saksı tablo sepet oda kokusu"
  };

  /* ================= Kalıcı tercihler (sadece bu cihazda) ================= */
  // Uygulama (iOS/Android) içinde mi çalışıyoruz? Sitede bu değer false olur, davranış değişmez.
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const NP = NATIVE ? (window.Capacitor.Plugins || {}) : {};
  /* Adresler: sitede her sayfanın gerçek adresi var (dipbu.app/kuponlar). Uygulamada ve dosyadan açılınca # kullanılır.
     İçeride rota her iki durumda da "#/kuponlar?x=1" biçiminde tutulur; routeNow / urlOf çevirir. */
  const PATHS = !NATIVE && /^https?:$/.test(location.protocol);
  const STATIC_PAGES = /^\/(gizlilik|destek)(\.html)?$/;   // kendi HTML dosyası olan sayfalar: tam sayfa açılır
  const routeNow = () => {
    if (!PATHS) return location.hash || "#/";
    let p = location.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    if (p.length > 1) p = p.replace(/\/+$/, "");
    return "#" + (p || "/") + location.search;
  };
  const urlOf = h => PATHS ? (h.slice(1) || "/") : h;
  // Paylaşılan bağlantılar: sitede ve uygulamada gerçek adres
  const pageUrl = h => NATIVE ? "https://dipbu.app" + (h.slice(1) || "/") : PATHS ? location.origin + (h.slice(1) || "/") : location.href.split("#")[0] + h;
  // Eski "#/..." bağlantıları gerçek adrese taşınır
  if (PATHS && /^#\//.test(location.hash)) { try { history.replaceState(null, "", location.hash.slice(1) || "/"); } catch (e) {} }
  if (!PATHS && !location.hash) { try { history.replaceState(history.state, "", "#/"); } catch (e) {} }      // uygulama "#" olmadan açılır: ana sayfada logoya dokununca aynı sayfa geçmişe ikinci kez ekleniyordu
  if (PATHS && "scrollRestoration" in history) history.scrollRestoration = "manual";
  // "Bu cihazdaki tüm bilgilerimi sil": Dipbu'nun bu cihaza yazdığı HER kayıt silinir (tek tek ad yazılan listede yeni kayıtlar unutuluyordu).
  // Yalnızca ir-cihaz kalır: satın alınan jeton bu rastgele kimliğe bağlıdır
  const lsSil = () => [["localStorage", ["ir-cihaz"]], ["sessionStorage", []]].forEach(([d, kalir]) => { try { const S = window[d]; Object.keys(S).filter(k => k.indexOf("ir-") === 0 && !kalir.includes(k)).forEach(k => S.removeItem(k)); } catch (e) {} });
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  let esKanca = null;   // üyelik: eşitlenen bir kayıt değişince hesaba yazmayı zamanlar (aşağıda Üyelik bölümünde kurulur)
  let bilKanca = null;  // bildirimler: favori, kombin ya da hesap değişince cihaz kaydını zamanlar (Bildirimler bölümünde kurulur)
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} if (esKanca) esKanca(k); if (bilKanca) bilKanca(k); };
  let favs = new Set(load("ir-fav", []));          // favori mağazalar
  let saved = new Set(load("ir-saved", []));       // kaydedilen kampanyalar
  let watch = new Set(load("ir-watch", []));       // takip edilen ürünler
  let gender = load("ir-gender", "all");
  let userPerks = new Set(load("ir-perks", []));
  let onboarded = load("ir-onb", false);
  let recent = load("ir-recent", []);
  let seen = load("ir-seen", null);                // kampanya anahtarı → ilk görüldüğü an (ms); 0 = kurulumda vardı
  let cart = load("ir-cart", []);                  // Dipbu sepeti: [{ u: ürün adresi, sz: beden }] (yalnızca bu cihazda)
  let likes = new Set(load("ir-like", []));       // favori ürünler (ürün adresi)
  let likeP = load("ir-likep", {});               // favoriye eklendiği andaki fiyat (fiyat düşünce haber vermek için)
  let seenP = load("ir-seenp", []);               // son bakılan ürünler (adres), en yeni başta
  /* Zevk: kullanıcıya soru sorulmaz; baktığı, beğendiği, sepete attığı ürünlerden öğrenilir (kategori, marka, fiyat bandı, beden).
     Yalnızca bu cihazda durur, hiçbir yere gönderilmez. Zamanla söner: eski ilgi yenisinin önüne geçmesin. */
  let taste = load("ir-taste", { c: {}, b: {}, z: {}, f: [], t: 0 });
  (function () { const gun = taste.t ? (Date.now() - taste.t) / 864e5 : 0; if (gun >= 1) { const k = Math.pow(0.97, Math.min(gun, 120)); ["c", "b"].forEach(a => Object.keys(taste[a]).forEach(x => { taste[a][x] *= k; if (Math.abs(taste[a][x]) < 0.05) delete taste[a][x]; })); } })();
  function tasteAdd(x, w) {
    if (!x || !x.p) return;
    taste.c[x.p] = (taste.c[x.p] || 0) + w; taste.b[x.b] = (taste.b[x.b] || 0) + w;
    if (w >= 3 && x.eff > 0) { taste.f.push(Math.round(x.eff)); if (taste.f.length > 40) taste.f.shift(); }
    taste.t = Date.now(); save("ir-taste", taste);
  }
  function tasteSize(tok) { if (!tok) return; taste.z[tok] = (taste.z[tok] || 0) + 1; taste.t = Date.now(); save("ir-taste", taste); }
  const tasteSizes = () => { const o = {}; Object.keys(taste.z).filter(t => taste.z[t] >= 2).sort((a, b) => taste.z[b] - taste.z[a]).forEach(t => { const g = t.slice(0, 1); (o[g] = o[g] || []).length < 2 && o[g].push(t); }); return [].concat(o.g || [], o.a || [], o.c || []); };
  function tasteScorer() {   // ürüne zevk puanı (0..~30) veren işlev; yeterli işaret yoksa hep 0
    const cs = Object.values(taste.c).filter(v => v > 0), mc = Math.max(1, ...cs), mb = Math.max(1, ...Object.values(taste.b).filter(v => v > 0));
    if (cs.reduce((a, v) => a + v, 0) < 6) return () => 0;
    const f = taste.f.slice().sort((a, b) => a - b), med = f.length >= 4 ? f[Math.floor(f.length / 2)] : 0, mine = tasteSizes();
    return x => {
      let p = 14 * Math.max(-0.5, (taste.c[x.p] || 0) / mc) + 10 * Math.max(-0.5, (taste.b[x.b] || 0) / mb);
      if (med && x.eff >= med * 0.5 && x.eff <= med * 1.8) p += 4;
      if (mine.length && x.szt && x.szt.length) { const g = x.szt[0].slice(0, 2), benim = mine.filter(t => t.slice(0, 2) === g); if (benim.length) p += benim.some(t => x.szt.includes(t)) ? 5 : -6; }
      return p;
    };
  }
  let swiped = new Set(load("ir-swiped", []));    // "Sırayla keşfet"te bakılan ürünler (ürün kimliği)
  // Teslimat adresi (yalnızca uygulamada, Profil'den eklenir): bu cihazda saklanır; sunucuya yalnızca e-posta, doğrulama kodu için gider (saklanmaz)
  /* Adreslerim (22 Aralık): { s: 2, l: [adres], v: varsayılanın kimliği, ep: [doğrulanmış e-postalar] }. addr: ödemede kullanılacak adres (sepette
     seçilen, yoksa varsayılan). E-posta doğrulamasından önceki tek adresli kayıt bir kez bütünüyle silinir (Bahadır); yeni kayda dokunulmaz. */
  let ADR = load("ir-addr", null), adrSecili = "";
  if (!ADR || ADR.s !== 2 || !Array.isArray(ADR.l)) { if (ADR) try { localStorage.removeItem("ir-addr"); } catch (e) {} ADR = null; }
  const adrBul = id => (ADR && ADR.l.find(a => a.id === id)) || null;
  let addr = null;
  const adrSec = () => { addr = adrBul(adrSecili) || adrBul(ADR && ADR.v) || (ADR && ADR.l[0]) || null; };
  adrSec();
  function adrKaydet(sil) {      // sil: adres silindi, başka adreste geçmeyen doğrulanmış e-posta da kalmaz. Düzenlemede kalır: önceki e-postaya dönülünce yeniden kod istenmez
    if (ADR && !ADR.l.length) ADR = null;
    if (ADR) { if (!adrBul(ADR.v)) ADR.v = ADR.l[0].id; ADR.ep = (ADR.ep || []).filter(e => !sil || ADR.l.some(a => a.eposta === e)); save("ir-addr", ADR); }
    else try { localStorage.removeItem("ir-addr"); } catch (e) {}
    adrSec();
  }
  let tmpPerks = null;
  let welcomeStep = 1;   // karşılama adımları aynı adreste; geri tuşu tanıtıma dönmesin

  /* ================= Tarih ================= */
  const parseDay = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today0 = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const dDiff = (a, b) => Math.round((b - a) / DAY);
  const fDay = d => d.getDate() + " " + MONTHS[d.getMonth()];
  const fLong = d => d.getDate() + " " + MONTHS[d.getMonth()] + " " + WD[d.getDay()];
  const isoDay = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  function statusOf(c, now, t0) {
    if (c.start) {
      const s = parseDay(c.start);
      if (s > t0) return { kind: "soon", startIn: dDiff(t0, s), startDate: s };
      if (!c.end) return { kind: "open", started: s };           // sezon indirimi başladı, bitişi açıklanmadı
    }
    if (!c.end) return { kind: "open" };
    // son: gün içinde biten kampanyanın bitiş anı (tools/kampanya); yoksa son günün sonuna kadar
    const an = c.son ? new Date(c.son) : null, e = an ? new Date(an.getFullYear(), an.getMonth(), an.getDate()) : parseDay(c.end), eod = an || new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59);
    if (eod < now) return { kind: "expired" };
    return { kind: "active", daysLeft: dDiff(t0, e), endDate: e, msLeft: eod - now };
  }
  function keyOf(c) {
    let h = 0; const s = c.brand + "|" + c.title;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return c.brand + "-" + (h >>> 0).toString(36);
  }

  let ALL = [], ITEMS = [], BYKEY = {}, CTX = {};
  function refresh() {
    const now = new Date(), t0 = today0();
    CTX = { now, t0 };
    // Kupon kodu paylaşılmaz (19 Aralık 2026): kodlu ve "kupon" türündeki kampanyalar hiçbir yerde gösterilmez
    ALL = RAW.filter(c => !c.code && c.type !== "kupon").map(c => Object.assign({}, c, { key: keyOf(c), b: BRANDS[c.brand] || { name: c.brand, color: "#444", kind: "giyim", url: "#" }, st: statusOf(c, now, t0) }));
    BYKEY = Object.fromEntries(ALL.map(c => [c.key, c]));
    ITEMS = ALL.filter(c => c.st.kind !== "expired");
  }

  // "Yeni" takibi: ilk açılışta her şey görülmüş sayılır; sonraki açılışlarda listeye yeni girenler 3 gün "Yeni" etiketi alır
  function trackSeen() {
    const now = Date.now();
    let changed = false;
    if (!seen || typeof seen !== "object") { seen = {}; ALL.forEach(c => { seen[c.key] = 0; }); changed = true; }
    else {
      ALL.forEach(c => { if (!(c.key in seen)) { seen[c.key] = now; changed = true; } });
      Object.keys(seen).forEach(k => { if (!BYKEY[k]) { delete seen[k]; changed = true; } });
    }
    if (changed) save("ir-seen", seen);
  }
  const isNew = c => !!seen && seen[c.key] > 0 && Date.now() - seen[c.key] < 3 * DAY;

  /* ================= Yardımcılar ================= */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
  const TRMAP = { "ı":"i","ş":"s","ğ":"g","ü":"u","ö":"o","ç":"c","â":"a","î":"i","û":"u" };
  const norm = s => String(s).toLocaleLowerCase("tr-TR").replace(/[ışğüöçâîû]/g, ch => TRMAP[ch]).replace(/['’`]/g, "");
  /* Mağaza logosu: mağazanın kendi site simgesi (Google simge hizmeti). Yüklenemez ya da çok küçükse renkli harf kutusu kalır. */
  const logoState = {};   // alan adı → "ok" | "bad"
  const logoDomain = k => { const b = BRANDS[k]; if (!b) return ""; if (b.logo) return b.logo; try { return new URL(b.url).hostname.replace(/^(www2?|shop|tr)\./, ""); } catch (e) { return ""; } };
  function logoOpen(k, cls) {
    const b = BRANDS[k] || { color: "#444" }, d = SITE.logos ? logoDomain(k) : "", st = logoState[d];
    const img = d && st !== "bad" ? '<img class="lg-img" src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(d) + '&amp;sz=128" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-d="' + esc(d) + '">' : "";
    return '<span class="logo' + (cls || "") + (st === "ok" ? " has-img" : "") + '" style="background:' + b.color + '">' + esc(mono(k)) + img;
  }
  document.addEventListener("load", e => {
    const t = e.target; if (!t.classList || !t.classList.contains("lg-img")) return;
    if (t.naturalWidth < 32) { logoState[t.dataset.d] = "bad"; t.remove(); } else { logoState[t.dataset.d] = "ok"; t.parentNode.classList.add("has-img"); }
  }, true);
  document.addEventListener("error", e => { const t = e.target; if (t.classList && t.classList.contains("lg-img")) { logoState[t.dataset.d] = "bad"; t.remove(); } }, true);
  const mono = k => MONO[k] || (() => { const n = (BRANDS[k] || {}).name || k; const p = n.split(/\s+/); return (p.length > 1 ? p[0][0] + p[1][0] : n.slice(0, 2)).toLocaleUpperCase("tr-TR"); })();
  const genOK = c => gender === "all" || (c.gen || []).includes(gender);
  const perkOK = c => !c.perk || c.perk.some(p => userPerks.has(p));
  const vis = c => genOK(c) && perkOK(c);                 // genel listelerde görünür mü
  const isLive = c => c.st.kind === "active" || c.st.kind === "open";
  const rank = c => c.st.kind === "active" ? c.st.msLeft : c.st.kind === "open" ? 9e12 : 1e13 + c.st.startIn * DAY;
  const byEnd = (a, b) => rank(a) - rank(b);
  const byPct = (a, b) => (b.pct - a.pct) || byEnd(a, b);
  const brandsOf = l => [...new Set(l.map(c => c.brand))];
  const liveFor = k => ITEMS.filter(c => c.brand === k && isLive(c) && vis(c));
  const specificFor = p => ITEMS.filter(c => isLive(c) && vis(c) && (c.prod || []).includes(p));
  function generalFor(p) {
    return ITEMS.filter(c => {
      if (!isLive(c) || !vis(c)) return false;
      const pr = c.prod || [];
      if (!pr.includes("genel") || pr.includes(p)) return false;
      const allowed = KIND_PRODS[c.b.kind];
      return allowed == null || allowed.includes(p);
    });
  }
  const inTime = (c, t) => t === "today" ? c.st.kind === "active" && c.st.daysLeft === 0
    : t === "week" ? c.st.kind === "active" && c.st.daysLeft <= 7
    : t === "soon" ? c.st.kind === "soon"
    : t === "new" ? isNew(c)
    : true;
  const outUrl = c => (c && (c.aff || (c.b && c.b.aff) || (c.b && c.b.url))) || "#";
  const brandUrl = k => BRANDS[k].aff || BRANDS[k].url;
  const relOut = aff => aff ? "noopener sponsored" : "noopener";
  /* Mağaza bağlantıları gizli gider: düğmede ve kartta uzun ortaklık bağlantısı yerine dipbu.app/git?u=… görünür,
     git sayfası mağazaya (ortaklık bağlantısıyla) yönlendirir. Yalnızca mağazaların ve ortaklık ağının alan adları
     (git sayfası da aynı listeyi denetler; başka siteye yönlendirmez). Uygulamada bağlantı doğrudan açılır. */
  const DIS_ALAN = (() => { const a = new Set(["reklm.com"]); Object.values(BRANDS).forEach(b => [b.url, b.aff, b.sale].forEach(u => { try { if (u) a.add(new URL(u).hostname.replace(/^www\./, "")); } catch (e) {} })); return [...a]; })();
  const disMi = u => { if (!/^https:\/\//.test(u || "")) return false; try { const h = new URL(u).hostname; return DIS_ALAN.some(d => h === d || h.endsWith("." + d)); } catch (e) { return false; } };
  const gizli = u => disMi(u) ? "https://dipbu.app/git?u=" + btoa(unescape(encodeURIComponent(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : u;
  const acik = u => { const m = /^https:\/\/dipbu\.app\/git\?u=([A-Za-z0-9_-]+)/.exec(u || ""); if (!m) return u; try { return decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")))); } catch (e) { return u; } };
  const watchedLive = k => brandsOf(specificFor(k)).length;                     // doğrudan o üründe indirim yapan mağaza
  const catBrands = k => brandsOf(specificFor(k).concat(generalFor(k))).length;  // + tüm ürünlerinde indirim yapanlar
  const newIn = list => list.filter(isNew).length;

  /* ================= Haftanın akıllı alışverişleri ================= */
  const TACTICS_RAW = window.TACTICS || [];
  const NF0 = new Intl.NumberFormat("tr-TR"), NF2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = n => NF0.format(Math.round(n)) + " TL";
  // Ürün fiyatı mağazadaki gibi yazılır: kuruş varsa yuvarlanmaz (466,65 TL)
  const tlx = v => (Number.isInteger(+v) ? NF0 : NF2).format(Number(v)) + " TL";
  /* Yüzdenin yönelme eki: sayının okunuşundaki son sözcüğe göre (ses uyumu, ünlüyle biten sözcükte y): %82'ye, %40'a,
     %54'e, %70'e, %61'e, %100'e. Yüzde yazılan her yerde bu kullanılır. */
  const YONELME_BIR = ["a", "e", "ye", "e", "e", "e", "ya", "ye", "e", "a"];   // sıfır, bir, iki, üç, dört, beş, altı, yedi, sekiz, dokuz
  const YONELME_ON = ["", "a", "ye", "a", "a", "ye", "a", "e", "e", "a"];      // on, yirmi, otuz, kırk, elli, altmış, yetmiş, seksen, doksan
  const yonelmeEki = v => { const n = Math.abs(Math.round(+v || 0)); return n % 10 ? YONELME_BIR[n % 10] : !n ? "a" : n % 100 ? YONELME_ON[n % 100 / 10] : n % 1e6 ? "e" : "a"; };   // yüz, bin: e · milyon: a
  const yuzdeYe = v => "%" + v + "'" + yonelmeEki(v);
  if (window.DIPBU_TEST) window.DIPBU_TEST.yuzdeYe = yuzdeYe;
  function tacticsAll() {
    return TACTICS_RAW.map(t => {
      const steps = t.steps.map(x => Object.assign({}, x, { c: BYKEY[keyOf({ brand: x.b, title: x.t })] }));
      if (steps.some(x => !x.c || !isLive(x.c))) return null;            // biri bittiyse taktik yok
      // Kanıt şart: birlikte geçerli olduğu mağazanın/kartın kendi sayfasında son 7 günde doğrulanmamış birleşim gösterilmez
      if (!t.proof || !t.proof.url || !t.proof.checked || dDiff(parseDay(t.proof.checked), today0()) > 7) return null;
      if (gender !== "all" && !t.gen.includes(gender)) return null;
      if (t.perk && !t.perk.some(p => userPerks.has(p))) return null;    // kart/üyelik taktiği yalnız sahibine
      const k = t.calc; let price = k.base; const lines = [{ l: k.baseLabel || "Etiket fiyatı", v: price }];
      k.pct.forEach((pc, i) => { price *= 1 - pc / 100; lines.push({ l: (i ? "Sepette ek %" : "İndirim %") + pc + (i ? "" : " (en fazla)"), v: price }); });
      if (k.tl && price >= k.tl.min) { price -= k.tl.off; lines.push({ l: "Ek " + tl(k.tl.off) + " indirim", v: price }); }
      const back = k.back ? price * k.back.pct / 100 : 0;
      if (back) lines.push({ l: k.back.label + " +%" + String(k.back.pct).replace(".", ","), v: back, back: true });
      const pctOnly = 1 - k.pct.reduce((m, pc) => m * (1 - pc / 100), 1);
      const ends = steps.filter(x => x.c.st.kind === "active").map(x => x.c.st);
      const soonest = ends.sort((a, b2) => a.msLeft - b2.msLeft)[0] || null;
      return Object.assign({}, t, { steps, lines, price, back, total: 1 - (price - back) / k.base, pctOnly, soonest, code: (steps.find(x => x.c.code) || {}).c ? steps.find(x => x.c.code).c.code : "", b: BRANDS[t.brand], first: steps[0].c });
    }).filter(Boolean).sort((a, b2) => (b2.total - a.total) || (b2.pctOnly - a.pctOnly));
  }
  // En iyi 3: önce her mağazadan bir öneri; 3'e tamamlanmazsa aynı mağazanın ikinci önerisi de girer
  function topTactics() {
    const all = tacticsAll(), seenB = new Set(), out = all.filter(t => seenB.has(t.brand) ? false : seenB.add(t.brand)).slice(0, 3);
    all.forEach(t => { if (out.length < 3 && !out.includes(t)) out.push(t); });
    return out.sort((a, b2) => b2.total - a.total);
  }
  const flat = t => !t.calc.pct.length && t.calc.tl;   // oran yok, sabit tutar: yüzde ve örnek sepet uydurulmaz
  const pctTxt = t => flat(t) ? "Ek " + t.calc.tl.off.toLocaleString("tr-TR") + " TL" : "En fazla %" + Math.round(t.total * 100);
  const exTxt = (t, v) => flat(t) ? "" : "<s>" + tl(t.calc.base) + "</s> <b>" + tl(v) + "</b>";
  const perkTag = t => t.perk ? '<span class="tag mine">' + I.check + esc(t.perk.map(p => PERKS[p] ? PERKS[p].name : p).join(", ")) + "</span>" : "";
  function tacticRow(t, i) {   // sıralı liste: 1 en iyisi; üç öneri de kaydırmadan görünür
    const w = tacticWhen(t);
    return '<a class="trow' + (i === 0 ? " best" : "") + '" href="#/taktik/' + t.id + '"><span class="rank">' + (i + 1) + '</span><span class="tr-main"><span class="tr-top"><span class="nm">' + esc(t.b.name) + "</span>" +
      (i === 0 ? '<span class="tag best">Günün en iyisi</span>' : "") + perkTag(t) + (t.code ? '<span class="tag code">Kod</span>' : "") + '</span><span class="tr-tt">' + esc(t.short) + "</span>" +
      '<span class="tr-ex">' + exTxt(t, t.price - t.back) + '</span><span class="d-when ' + w.cls + '">' + w.t + '</span></span><span class="tr-side"><span class="tr-pct fig">' + fig(pctTxt(t)) + "</span>" + I.chev + "</span></a>";
  }
  // Günün 1. önerisi: sayfadaki tek büyük kırmızı alan
  function tacticHero(t, label) {
    const e = t.soonest, st = !e ? "" : e.daysLeft === 0 ? "Bugün bitiyor" : e.daysLeft === 1 ? "Yarın bitiyor" : "Son gün " + fDay(e.endDate);
    return '<a class="hero" href="#/taktik/' + t.id + '"><span class="hero-k">' + (label || "Günün en akıllı alışverişi") + "</span>" +
      '<span class="hero-top"><span class="hero-fig fig">' + fig(pctTxt(t)) + '</span><span class="hero-x">' + exTxt(t, t.price - t.back).replace("</s> <b>", "</s><b>") + "</span></span>" +
      '<span class="hero-b">' + logoOpen(t.brand, " sm") + "</span><b>" + esc(t.b.name) + "</b>" + perkTag(t) + (t.code ? '<span class="tag code">Kod</span>' : "") + "</span>" +
      '<span class="hero-t">' + esc(t.short) + "</span>" + (st ? '<span class="sticker">' + st + "</span>" : "") + "</a>";
  }
  function tacticWhen(t) {
    const s = t.soonest; if (!s) return { t: "Bitiş tarihi açıklanmamış", cls: "" };
    if (s.daysLeft === 0) return { t: "Bugün bitiyor", cls: "hot" };
    if (s.daysLeft === 1) return { t: "Yarın bitiyor", cls: "hot" };
    return { t: s.daysLeft + " gün geçerli, son gün " + fDay(s.endDate), cls: s.daysLeft <= 3 ? "soon" : "" };
  }
  function tacticCard(t) {
    const w = tacticWhen(t);
    return '<a class="dcard tcard" href="#/taktik/' + t.id + '"><span class="top">' + logoOpen(t.brand, " sm") + '</span><span class="nm">' + esc(t.b.name) + "</span>" +
      (t.code ? '<span class="tag code">Kod</span>' : "") + '</span><span class="bd fig">' + fig(pctTxt(t)) + '</span><span class="tt">' + esc(t.short) + "</span>" +
      '<span class="t-ex">' + exTxt(t, t.price) + '</span><span class="d-when ' + w.cls + '">' + w.t + "</span></a>";
  }

  /* ================= Ölçüm (Google Analytics yalnızca izinle) ================= */
  function track(name, params) { try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) {} }
  /* Kullanım ölçümü YALNIZCA web sitesinde ve yalnızca kullanıcı izin verirse çalışır. iPhone/Android uygulamasında
     hiç yüklenmez: App Store'daki "veri toplanmıyor" beyanı doğru kalsın. */
  const OLCUM = !!SITE.ga4 && !NATIVE;
  function loadAnalytics() {
    if (!OLCUM || window.gtag) return;
    const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(SITE.ga4);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date()); window.gtag("config", SITE.ga4, { anonymize_ip: true });
  }
  function consentBar() {
    if (!OLCUM) return;
    const c = load("ir-consent", null);
    if (c === "yes") { loadAnalytics(); return; }
    if (c === "no") return;
    const el = document.createElement("div");
    el.className = "consent"; el.id = "consent";
    el.innerHTML = '<p>Google Analytics çerezleriyle kullanım istatistiği toplayabilir miyiz? <a href="#/gizlilik">Ayrıntılar</a></p><div class="consent-b"><button class="btn line" data-consent="no">Reddet</button><button class="btn line" data-consent="yes">İzin ver</button></div>';   // iki düğme eşit ağırlıkta: izin yönlendirilmez
    document.body.appendChild(el);
  }
  /* Verilen izinler verildiği kadar kolay geri alınır (Profil > İzinlerim). Kapatınca Google betiği durur, çerezleri silinir. */
  const IZINLER = () => [["foto", "Fotoğraf çözümleme", "Seçtiğin fotoğrafın yapay zekâyla incelenmesi", !!load("ir-foto-izin", 0)]].concat(OLCUM ? [["olcum", "Kullanım istatistiği", "Google Analytics çerezleri", load("ir-consent", null) === "yes"]] : []);
  const izinBolum = () => '<section class="section izin-bolum"><div class="p-card pr-grup">' + IZINLER().map(x => '<button class="fsr tog' + (x[3] ? " on" : "") + '" data-izin="' + x[0] + '" role="switch" aria-checked="' + x[3] + '"><span class="fsr-l">' + x[1] + "<small>" + x[2] + '</small></span><i class="sw" aria-hidden="true"></i></button>').join("") + "</div></section>";
  function izinDegis(b) {
    const ac = b.getAttribute("aria-checked") !== "true";
    if (b.dataset.izin === "foto") save("ir-foto-izin", ac ? 1 : 0);
    else {
      save("ir-consent", ac ? "yes" : "no"); const el = document.getElementById("consent"); if (el) el.remove();
      window["ga-disable-" + SITE.ga4] = !ac;
      if (ac) loadAnalytics();
      else document.cookie.split(";").map(c => c.split("=")[0].trim()).filter(c => /^_ga/.test(c)).forEach(c => ["", "; domain=" + location.hostname, "; domain=." + location.hostname].forEach(d => { document.cookie = c + "=; path=/; max-age=0" + d; }));
    }
    b.setAttribute("aria-checked", String(ac)); b.classList.toggle("on", ac);
  }
  /* Aydınlatma (KVKK m.10, Aydınlatma Tebliği m.5): verinin alındığı yerde, rızadan ayrı. Veri sorumlusunun kimliği SITE.satici'dan gelir
     (data/campaigns.js, siteden canlı okunur); alan boşsa yazılmaz. */
  const RIZA_SURUM = "2026-12-24";
  const saticiSatir = () => { const x = SITE.satici || {}; return [x.ad || SITE.name, x.adres, x.tel, x.vergi && "Vergi no: " + x.vergi, x.mersis && "MERSİS: " + x.mersis, x.kep && "KEP: " + x.kep, SITE.email].filter(Boolean); };
  const saticiHtml = () => saticiSatir().map(esc).join("<br>");
  const YURTDISI = "Cloudflare'in sunucuları Türkiye dışında olabilir; oradaki koruma Türkiye'dekinden farklı olabilir ve haklarını orada aramak zorlaşabilir.";
  const AYDINLATMA = {
    avatar: ["Yüz fotoğrafların kamerayla, boyun ve kilon formdan alınır.", "Amaç yalnızca avatarını ve Kendinde gör görsellerini üretmek. Hukuki dayanak açık rızandır (KVKK m.5/1, m.6/3-a, m.9/6-a).", "Fotoğraflar, boy ve kilo Cloudflare'in yapay zekâ hizmetine gönderilir. " + YURTDISI, "Fotoğraflar saklanmaz. Avatar ve görseller sen silene kadar hesabında durur (görsellerin en çok son 300'ü); avatarı silince ikisi de silinir ve rızan geri alınmış olur."],
    foto: ["Fotoğraf senin seçiminle alınır.", "Amaç yalnızca içindeki kıyafetleri bulmak. Hukuki dayanak açık rızandır (KVKK m.5/1, m.9/6-a).", "Cloudflare'in yapay zekâ hizmetine gönderilir, saklanmaz. " + YURTDISI, "İznini Profil > İzinlerim'den geri alabilirsin."],
    adres: ["Bilgiler bu formdan alınır ve bu cihazda saklanır; telefonunun yedeği açıksa yedeğinde de bulunabilir.", "Amaç, sepetini hazırlattığın mağazanın ödeme formunu doldurmak. Hukuki dayanak istediğin hizmetin verilmesidir (KVKK m.5/2-c). Bilgiler yalnızca o mağazaya yazılır; orada mağazanın kendi aydınlatma metni geçerlidir.", "Kod istenirse e-postan, kodu göndermek için bir kez sunucumuza iletilir; adresin saklanmaz. " + YURTDISI, "Kart bilgisi istemiyoruz."]
  };
  const aydinlatma = k => '<details class="jt-kupon ayd"><summary>Aydınlatma metni</summary><p>Veri sorumlusu: ' + saticiSatir().map(esc).join(", ") + "</p>" + AYDINLATMA[k].map(x => "<p>" + esc(x) + "</p>").join("") + '<p>KVKK m.11\'deki haklarını kullanmak için bize yaz; en geç 30 günde yanıtlarız. <a href="#/gizlilik">Gizlilik</a></p></details>';

  /* ================= İkonlar ================= */
  // Çizgi ikonlar: Lucide (ISC lisansı), 24'lük ızgara
  const sv = (d, cls) => '<svg' + (cls ? ' class="' + cls + '"' : "") + ' viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>";
  const I = {
    back: sv('<path d="m15 18-6-6 6-6"/>'),
    user: sv('<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>'),
    search: sv('<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>'),
    cam: sv('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/>'),
    clock: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    spark: sv('<path d="M10 3.5 11.6 8a2 2 0 0 0 1.3 1.3l4.6 1.6-4.6 1.6a2 2 0 0 0-1.3 1.3L10 18.4l-1.6-4.6A2 2 0 0 0 7.1 12.5L2.5 10.9l4.6-1.6A2 2 0 0 0 8.4 8z"/><path d="M18.5 3v4M16.5 5h4M19 16v3M17.5 17.5h3"/>'),
    kilit: sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    karistir: sv('<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/>'),
    gonder: sv('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
    yeni: sv('<path d="M12 5v14M5 12h14"/>'),
    kaydet: sv('<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
    shop: sv('<path d="M3 9 4.5 4h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/><path d="M3 9h18"/>'),
    tag: sv('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    dmark: sv('<circle cx="9" cy="11" r="4.5"/><path d="M13.5 2.5v17"/><path d="m10 16.5 3.5 4 3.5-4"/>'),
    zoom: sv('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.34-4.34"/><path d="M11 8v6"/><path d="M8 11h6"/>'),
    share: sv('<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>'),
    heart: sv('<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>'),
    bell: sv('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'),
    cal: sv('<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/>'),
    chev: sv('<path d="m9 18 6-6-6-6"/>', "chev"),
    ok: sv('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
    ext: sv('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
    x: sv('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    check: sv('<path d="M20 6 9 17l-5-5"/>'),
    plus: sv('<path d="M5 12h14"/><path d="M12 5v14"/>'),
    bag: sv('<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>'),
    card: sv('<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/><path d="M6 14h2"/>'),
    bulb: sv('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>'),
    grid: sv('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>')
  };
  I.star = I.heart;   // favori mağaza da kalp: alt menüdeki Favoriler ile aynı işaret
  // İndirim rakamı: sayı büyük; "%", "TL" ve sözcükler küçük (mağaza etiketi yazısı gibi)
  function fig(v) {
    const parts = String(v).split(/(%?\d[\d.,–-]*)/), last = parts.length - 1;
    return parts.map((p, i) => {
      if (!p) return "";
      if (i % 2) return p[0] === "%" ? "<i>%</i>" + esc(p.slice(1)) : esc(p);
      if (i !== last || i === 0) return "<small>" + esc(p) + "</small>";
      const m = p.match(/^(\s*TL)?\s*(.*)$/);   // sayıdan sonraki birim yanında, açıklama ("'e varan", "bonus") ayrı
      return (m[1] ? "<small>" + esc(m[1]) + "</small>" : "") + (m[2] ? '<small class="sub">' + esc(m[2]) + "</small>" : "");
    }).join("");
  }


  /* ================= Bileşenler ================= */
  // Okunmamış bildirim varsa düğmede tek bir nokta (listeye Profil'in ilk satırından girilir)
  const profBtn = () => { const y = bilYeni(); return '<a class="icon-btn prof-btn' + (y ? " yeni" : "") + '" href="#/profil" aria-label="Profilim' + (y ? ", okunmamış bildirimin var" : "") + '">' + I.user + "</a>"; };
  /* Liste ekranlarının yapışkan çubuğu. Arama kutusu buradadır: sayfa kaydırılırken de erişilebilir kalır.
     Bu kutu YALNIZCA açık listeyi süzer; her şeyde arama alttaki "Ara" sekmesindedir. */
  /* Arama kutusunun yer tutucusu kutuya sığmıyorsa (dar ekranda "Ürün, mark…" diye kesiliyordu) yalnızca "Ara";
     tam metin kutunun ekran okuyucu etiketinde kalır. Her çizimde ve pencere boyu değişince ölçülür. */
  function araPh() {
    const q = document.getElementById("pq"); if (!q || !q.dataset.ph) return;
    const cs = getComputedStyle(q), ic = q.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (!(ic > 0)) return;   // ölçülemiyorsa (gizli, jsdom) dokunulmaz
    const s = document.createElement("span"); s.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:" + cs.font; s.textContent = q.dataset.ph;
    document.body.appendChild(s); const w = s.getBoundingClientRect().width; s.remove();
    q.placeholder = w > ic ? "Ara" : q.dataset.ph;
  }
  addEventListener("resize", () => { cancelAnimationFrame(araPh.r); araPh.r = requestAnimationFrame(araPh); });
  function appbarFind(ph, val, back) {
    return '<header class="appbar find"><div class="appbar-in">' +
      (back ? '<button class="icon-btn" data-back="' + esc(back) + '" aria-label="Geri">' + I.back + "</button>"
            : '<a class="brandmark sm" href="#/" aria-label="Dipbu ana sayfa"><img class="wm" src="/assets/logo.svg" alt="Dipbu" width="62" height="27"></a>') +
      '<label class="search-field sm">' + I.search + '<span class="sr">' + esc(ph) + '</span>' +
      '<input type="search" id="pq" value="' + esc(val || "") + '" placeholder="' + esc(ph) + '" data-ph="' + esc(ph) + '" autocomplete="off" spellcheck="false" enterkeyhint="search">' +
      '<button type="button" class="qcam" data-foto aria-label="Fotoğrafla kombin bul">' + I.cam + "</button></label>" +
      profBtn() + '</div><div class="qoner" id="qoner" role="listbox" aria-label="Arama önerileri" hidden></div></header>';
  }
  function appbarRoot(title, extra) {
    return '<header class="appbar"><div class="appbar-in">' +
      (title ? "<h1>" + esc(title) + "</h1>" : '<a class="brandmark" href="#/" aria-label="Dipbu ana sayfa"><img class="wm" src="/assets/logo.svg" alt="Dipbu" width="77" height="34"></a><span class="grow"></span>') +
      (extra || "") +
      (title ? '<a class="icon-btn" href="#/" aria-label="Dipbu\'da ara">' + I.search + "</a>" : "") + profBtn() + "</div></header>";
  }
  function appbarBack(title, parent, actions) {
    return '<header class="appbar"><div class="appbar-in">' +
      '<button class="icon-btn" data-back="' + esc(parent || "#/") + '" aria-label="Geri">' + I.back + "</button>" +
      "<h1>" + esc(title) + "</h1>" + (actions || "") + "</div></header>";
  }
  function secHead(title, sub, link, linkText) {
    return '<div class="sec-head"><div><h2>' + title + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" +
      (link ? '<a class="sec-link" href="' + link + '">' + (linkText || "Tümü") + "</a>" : "") + "</div>";
  }
  function whenText(c) {
    const s = c.st;
    if (s.kind === "soon") return { t: (s.startIn === 1 ? "Yarın başlıyor" : s.startIn + " gün sonra başlıyor") + ", " + fDay(s.startDate), cls: "start" };
    if (s.kind === "open") return s.started ? { t: "Başladı, " + fDay(s.started), cls: "start" } : { t: "Bitiş tarihi açıklanmamış", cls: "" };
    if (s.daysLeft === 0) { const h = Math.floor(s.msLeft / 3600000); return { t: "Bugün bitiyor" + (h > 0 ? ", " + h + " saat kaldı" : ", son dakikalar"), cls: "hot" }; }
    if (s.daysLeft === 1) return { t: "Yarın bitiyor", cls: "hot" };
    return { t: s.daysLeft + " gün kaldı, " + fDay(s.endDate), cls: s.daysLeft <= 3 ? "soon" : "" };
  }
  function tagFor(c) {
    if (c.perk && c.perk.length) {
      const mine = c.perk.some(p => userPerks.has(p));
      return '<span class="tag ' + (mine ? "mine" : "perk") + '">' + (mine ? I.check : "") + esc(c.perk.map(p => PERKS[p] ? PERKS[p].name : p).join(", ")) + "</span>";
    }
    if (c.st.kind === "active" && c.st.daysLeft === 0) return '<span class="tag last">Son gün</span>';
    if (c.st.kind === "soon") return '<span class="tag start">Yakında</span>';
    if (c.st.kind === "open" && c.st.started) return '<span class="tag start">Başladı</span>';
    if (isNew(c)) return '<span class="tag new">Yeni</span>';
    if (c.code) return '<span class="tag code">Kod</span>';
    return "";
  }
  function dealRow(c, opts) {
    const o = opts || {}, w = whenText(c);
    return '<a class="deal" href="#/kampanya/' + c.key + '">' +
      (o.noLogo ? "" : logoOpen(c.brand, "") + "</span>") +
      '<span class="d-main">' + (o.noLogo ? (tagFor(c) ? '<span class="d-brand">' + tagFor(c) + "</span>" : "") : '<span class="d-brand"><span class="nm">' + esc(c.b.name) + "</span>" + tagFor(c) + "</span>") +
      '<span class="d-title">' + esc(c.title) + "</span>" +
      '<span class="d-when ' + w.cls + '">' + w.t + (o.extra ? ", " + o.extra : "") + "</span></span>" +
      '<span class="d-side"><span class="d-badge fig">' + fig(c.badge) + "</span>" + I.chev + "</span></a>";
  }
  function dealCard(c) {
    const w = whenText(c);
    return '<a class="dcard" href="#/kampanya/' + c.key + '"><span class="top">' + logoOpen(c.brand, " sm") + '</span><span class="nm">' + esc(c.b.name) + "</span>" + tagFor(c) + "</span>" +
      '<span class="bd fig">' + fig(c.badge) + '</span><span class="tt">' + esc(c.title) + '</span><span class="d-when ' + w.cls + '">' + w.t + "</span></a>";
  }
  const list = (items, opts) => items.length ? '<div class="list">' + items.map(c => dealRow(c, opts)).join("") + "</div>" : "";
  function empty(icon, title, text, btnHref, btnText) {
    return '<div class="empty"><b>' + title + "</b>" + (text ? "<p>" + text + "</p>" : "") + (btnHref ? '<a class="btn" href="' + btnHref + '">' + btnText + "</a>" : "") + "</div>";
  }
  // İnternet yüzünden gelmeyen liste: "yok" denmez, yeniden denenir (data-yeniden)
  const yuklenemedi = baslik => '<div class="empty" role="status"><b>' + baslik + '</b><p>İnternetini denetleyip yeniden dene.</p><button class="btn" data-yeniden>Yeniden dene</button></div>';
  function timeChips(t, base, hrefFor) {
    const tabs = [["all","Tümü"],["today","Bugün biter"],["week","7 gün içinde"],["soon","Yakında"],["new","Yeni"]];
    return tabs.map(([k, l]) => {
      const n = base.filter(c => inTime(c, k)).length;
      if (k === "new" && !n && t !== "new") return "";
      return '<a class="chip' + (t === k ? " on" : "") + '" href="' + hrefFor(k) + '">' + l + ' <span class="n">' + n + "</span></a>";
    }).join("");
  }
  function genderSelect() {
    return '<label class="chip-select' + (gender !== "all" ? " on" : "") + '"><span class="sr">Kimin için</span><select data-gender-select>' +
      GENDERS.map(([k, l]) => '<option value="' + k + '"' + (gender === k ? " selected" : "") + ">" + (k === "all" ? "Herkes için" : l) + "</option>").join("") + "</select></label>";
  }
  function perkChips(selected, attr, withCount) {
    return PERK_GROUPS.map(g => '<div class="pgroup"><div class="pg-title">' + esc(g.name) + '</div><div class="pchips">' + g.items.map(i => {
      const n = withCount ? ITEMS.filter(c => isLive(c) && genOK(c) && (c.perk || []).includes(i.k)).length + dealsFor(i.k).length : null;
      return '<button class="pchip' + (selected.has(i.k) ? " on" : "") + '" ' + attr + '="' + i.k + '" aria-pressed="' + selected.has(i.k) + '"><span class="ck"></span><span class="pc-t"><span class="pc-n">' + esc(i.name) + "</span>" +
        (i.sub || n != null ? '<span class="pc-s">' + esc(i.sub || "") + (n != null ? '<span class="pc-k">' + (n ? "<b>" + n + " kampanya</b>" : "kampanya yok") + "</span>" : "") + "</span>" : "") + "</span></button>";
    }).join("") + "</div></div>").join("");
  }
  const perkCount = () => ITEMS.filter(c => isLive(c) && genOK(c) && c.perk && c.perk.some(p => userPerks.has(p))).length;
  function tile(p) {
    const n = catBrands(p.k);
    return '<a class="tile' + (watch.has(p.k) ? " watched" : "") + '" href="#/urun/' + p.k + '"><span class="nm">' + esc(p.name) + "</span>" +
      '<span class="ct">' + (n ? "<b>" + n + "</b> mağaza" : "şu an yok") + "</span>" + (watch.has(p.k) ? '<i class="w-dot" aria-label="Takipte"></i>' : "") + "</a>";
  }
  function watchRow(k) {
    const p = PMAP[k]; if (!p) return "";
    const spec = specificFor(k), n = catBrands(k), d = brandsOf(spec).length, nn = newIn(spec.concat(generalFor(k)));
    return '<div class="store"><a href="#/urun/' + k + '" style="display:contents"><span class="s-main"><span class="s-nm">' + esc(p.name) +
      (nn ? ' <span class="tag new">' + nn + " yeni</span>" : "") + '</span><br><span class="s-sub">' + (n ? "<b>" + n + "</b> mağazada indirim" + (d ? ", " + d + " doğrudan" : "") : "Şu an kampanya yok") + "</span></span></a>" +
      '<button class="star-btn bell on" data-watch="' + k + '" aria-pressed="true" aria-label="' + esc(p.name) + ' takibini bırak">' + I.bell + "</button></div>";
  }
  /* ===== Dipbu'da buldum: mağazaların indirim sayfalarından seçilmiş, en yüksek indirimli ürünler ===== */
  // Yalnızca yakın zamanda mağazada görülen ürünler gösterilir; eski tarihli fiyat yanıltmasın diye kendiliğinden gizlenir.
  let FINDS = null, FINDS_DAY = "", FBYID = {}, INDIRIMSIZ = {};
  // Ürün detay adresi için kısa kimlik: ürünün mağazadaki adresinden türetilir (aynı ürün her okumada aynı kimliği alır)
  function pidOf(u) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const szGroup = x => EVK.has(x.p) ? "e" : (x.p === "ayakkabi" || x.p === "bot") ? "a" : ((x.g || []).includes("cocuk") ? "c" : "g");
  /* Süzgeç belirteci: aynı bedeni mağazalar farklı yazıyor ("40.5" / "40,5"; "2XL" / "XXL"; "7/8 Yaş" / "7-8 YAŞ" / "7-8Y"; "31X32" /
     "31/32" / "3132"; M&S "8REG" / "MREG"). Süzgeçte, aramada ve kayıtlı profillerde hepsi tek bedendir. Ürün sayfası ve sepet
     mağazanın kendi yazımını kullanmaya devam eder (sepete eklerken mağazadaki seçenekle eşleşsin diye).
     Yalnız kesin eşdeğerler birleşir: kısa/uzun boy (SHT, LNG), kalıp ya da ayakkabı ülke numarası çevrilmez.
     Aynı kural tools/feed/sinif.js bedenYaz'da (özel alarm); tools/feed/sinif-test.js ikisini karşılaştırır. */
  const szYaz = (v, gr) => {
    const s = String(v == null ? "" : v).trim().replace(/\s+/g, " "); if (gr === "e") return s;
    const u = s.toUpperCase().replace(/ BEDEN$/, "").replace(/^(X{0,4}[SL]|M|\d{1,2}) ?REG$/, "$1"); let m;
    const harf = t => ({ "2XS": "XXS", "2XL": "XXL", XXXL: "3XL", XXXXL: "4XL" })[t] || (/^(XXS|XS|S|M|L|XL|XXL|[3-6]XL)$/.test(t) ? t : "");
    if (harf(u)) return harf(u);
    if ((m = u.match(/^([A-Z0-9]+) ?[-/] ?([A-Z0-9]+)$/)) && harf(m[1]) && harf(m[2])) return harf(m[1]) + "/" + harf(m[2]);
    if ((m = u.match(/^(\d{1,2})[.,]([05])0?$/))) return m[1] + (m[2] === "5" ? ",5" : "");
    if ((m = u.match(/^(\d{1,2})(?: ?[-/] ?(\d{1,2}))? ?(YAŞ|YAS|YRS?|Y|AYLIK|AY|M)$/))) return +m[1] + (m[2] ? "-" + +m[2] : "") + (/^[YA]Y|^M/.test(m[3]) ? " Ay" : " Yaş");
    if (gr === "c" && (m = u.match(/^(\d{1,2}) ?[-/] ?(\d{1,2})$/))) {
      const a = +m[1], b = +m[2];
      if (b <= 16 && b - a >= 1 && b - a <= 2) return a + "-" + b + " Yaş";
      if ((a === 12 && b === 18) || (a === 18 && b === 24) || (a === 24 && b === 36)) return a + "-" + b + " Ay";
    }
    if ((m = u.match(/^(\d{2}) ?[-/X] ?(\d{2})$/)) || (gr === "g" && (m = u.match(/^(2[3-9]|3\d|4[0-4])(2[6-9]|3[0-8])$/)))) return m[1] + "-" + m[2];
    return s === s.toUpperCase() || harf(u) ? u : s.replace(/ beden$/i, "");
  };
  // Kayıtlı belirteç ("g:2XL") bugünkü yazıma çevrilir: eski profil, süzgeç bağlantısı ve sık seçilen beden kaybolmaz
  const szBel = t => { const g = String(t).slice(0, 1); return g + ":" + szYaz(String(t).slice(2), g); };
  const szBeller = l => [...new Set((l || []).map(szBel))];
  const SZTOK = {};      // aynı beden binlerce üründe geçer: belirteç bir kez hesaplanır
  const szTok = x => { const gr = szGroup(x), m = SZTOK[gr] || (SZTOK[gr] = new Map()); return [...new Set(x.sz.map(v => { let t = m.get(v); if (!t) m.set(v, t = gr + ":" + szYaz(v, gr)); return t; }))]; };
  /* Beden yerine yazılan yer tutucular ("STD", "OSFA", "Standart", "Tek Beden"): mağaza feed'i ya beden listesi
     vermiyor (Ayakkabı Dünyası, Hotiç, Jeanslab, Columbia) ya da ürün tek ebat. Bunlar beden değildir: süzgeçte,
     beden seçiminde, sepette ve bildirimde gösterilmez. Ürün "bedeni mağazada seçilir" diye işaretlenir. */
  const YER_TUTUCU = /^(STD|STND|ST|STANDART|STANDARD|TEK ?EBAT|TEK ?BEDEN|OSFA|OSFM|OSFW|ONE ?SIZE|1 ?SIZE|U|NS)$/i;
  const yerTutucu = v => YER_TUTUCU.test(String(v || "").trim());
  const TEK_EBAT = /^(TEK ?EBAT|TEK ?BEDEN|OSFA|OSFM|OSFW|ONE ?SIZE|1 ?SIZE)$/i;
  const bedenAyikla = x => {
    if (EVK.has(x.p)) { x.szYok = 0; return x; }   // ev ürünü: beden değil ölçü; "bedeni mağazada seç" notu yazılmaz
    if (x.sz && x.sz.length && x.sz.some(yerTutucu)) {
      const tek = x.sz.every(v => TEK_EBAT.test(String(v).trim())); x.sz = x.sz.filter(v => !yerTutucu(v));
      // saat, çanta, takı, aksesuarda beden konusu açılmaz; giyim ve ayakkabıda "bedeni mağazada seç" ya da "tek ebat" yazılır
      if (!x.sz.length) x.szYok = /^(aksesuar|canta|taki|kozmetik|malzeme)$/.test(x.p || "") ? 0 : tek ? 2 : 1;
    } else if ((!x.sz || !x.sz.length) && x.szYok == null && x.p)   // feed hiç beden vermemiş (Hotiç, Jeanslab, Columbia…): aynı açıklama
      x.szYok = /^(aksesuar|canta|taki|kozmetik|malzeme)$/.test(x.p) ? 0 : 1;
    return x;
  };
  /* Stok bilgisi çabuk eskir: mağazası, en son okunan mağazadan 14 saatten fazla geride kalan ürün gösterilmez (günde 4
     okuma yapılır). Ölçüt "şimdi" değil son veri yenilemesidir: yenileme gecikirse ya da sürerken liste boşalmaz, son geçerli
     veri gösterilmeye devam eder; yalnızca okunamayan mağaza düşer. */
  const STALE_MS = 14 * 3600e3;
  /* Anlık fiyat ve stok: ürün açılınca, sepete eklenince ve sepete girilince mağazanın kendi sayfasından okunur (api/anlik.js; okumaya izin
     veren mağazalar). Okuma, mağazanın ürün listesinden yeniyse onun yerine geçer: fiyat, beden ve tükenmişlik her yerde aynı kaynaktan görünür.
     Okunamayan üründe hiçbir şey değişmez; "Son kontrol" satırı listenin saatini yazmayı sürdürür. */
  /* Sunucu sitenin kendi adresindedir (api/adres.js): bazı internet hatlarının aile filtresi workers.dev'i engelliyor. Eski sürümde kaydedilen
     görseller eski adresle durur; aynı görsel yeni adresten gösterilir, kayıt değişmez. */
  const API = "https://dipbu.app/api", API_ESKI = "https://dipbu-api.dipbu-app.workers.dev", apiGorsel = u => typeof u === "string" && u.startsWith(API_ESKI + "/") ? API + u.slice(API_ESKI.length) : u;
  const ANLIK_API = API + "/anlik", ANLIK_M = new Set("ms sportive puma hatemoglu koton gap saatsaat slazenger kutahyaporselen columbia hotic jeanslab tac linens".split(" "));
  const ANL = {}, ANLT = {}, OLCU = /^((1[6-9]|[2-5]\d)([.,]5)?|\d?x{0,4}[sl]|m)$/i;
  const anlOf = x => { const v = ANL[x.u], g = (window.PRODUCT_SEEN || {})[x.s]; return v && (!g || v.t > veriAn(g)) ? v : null; };
  function anlUygula(x) {
    const v = anlOf(x); if (!v) return x;
    if (v.yok || v.stok === false) { x.tuk = 1; x.sz = []; return x; }
    const od = x.bp > 0 && x.bp < x.now ? x.bp : x.now, ayni = p => Math.abs(v.now - p) <= Math.max(1, p * 0.002);
    if (v.bp > 0 && v.bp < v.now) {
      // Mağazanın listesi etiketi veriyorsa düşüş de etiketten ölçülür: yalnız sepette inen tutar "onaylı düşüş" sayılmaz
      if (Math.abs(od - v.bp) > 1 && !(x.r30 - v.now >= 5 || x.onc - v.now >= 5)) x.r30 = x.onc = 0;
      x.now = v.now; x.bp = v.bp; if (!(x.old > x.now)) x.old = x.now; }   // ödenecek tutar yalnızca sepette geçerli: "Sepette" diye yazılır
    else if (v.now > 0 && !ayni(od) && !ayni(x.now)) { x.now = v.now; delete x.bp; if (!(x.old > x.now)) x.old = x.now; }
    // Beden yalnızca iki taraf da aynı dille yazıyorsa (S, M, 38…) ya da listede hiç beden yoksa değişir; "Çift kişilik" ile "160X200" karşılaştırılmaz
    if (v.sz && v.sz.length && v.sz.every(b => OLCU.test(b)) && (x.sz || []).every(b => yerTutucu(b) || OLCU.test(b))) { x.sz = v.sz.slice(); x.szYok = null; }
    return x;
  }
  const etiketli = x => { if (x.et > x.now) { x.bp = x.now; x.now = x.et; x.old = Math.max(x.old || 0, x.et); } return x; };   // et: fiyat yalnızca sepette geçerli, etikette et yazıyor
  const anlTutar = x => { x.eff = x.bp > 0 && x.bp < x.now ? x.bp : x.now; x.ref = x.old; x.pct = x.old > x.eff ? Math.round((1 - x.eff / x.old) * 100) : 0; };
  function anlSor(x) {
    if (!x || !x.u || !window.fetch || !ANLIK_M.has(x.s) || Date.now() - (ANLT[x.u] || 0) < 12e5) return; ANLT[x.u] = Date.now();
    const u = x.u, e0 = x.eff, z0 = (x.sz || []).join("|");
    return fetch(ANLIK_API + "?m=" + x.s + "&u=" + encodeURIComponent(u)).then(r => r.ok ? r.json() : null).then(v => {
      if (!v || v.bos) { if (v && /^(engel|izin|kapalı)$/.test(v.bos)) ANLIK_M.delete(x.s); else if (v && v.bos === "yoğun") ANLT[u] = Date.now() - 119e4; return; }
      if (!(v.t > 0)) return;
      ANL[u] = v; FINDS = null;
      Object.keys(KBYID).forEach(k => { const y = KBYID[k]; if (y.u !== u) return; anlUygula(y); anlTutar(y); if (y.sz.length) y.szt = szTok(y); });
      const y = findsRaw().find(y => y.u === u) || INDIRIMSIZ[u] || Object.values(KBYID).find(y => y.u === u) || anlUygula(Object.assign({}, x)), tuk = !!y.tuk, fark = !tuk && Math.abs((y.eff || y.now) - e0) > 0.5;
      const r = parse(routeNow()), urunde = r.params.p === x.id, sepette = cart.some(c => c.u === u);
      if (urunde || sepette) { if (tuk) toast("Bu ürün mağazada tükendi"); else if (fark) toast("Mağazadaki fiyat değişti: " + tlx(y.eff || y.now)); }
      const ciz = () => { if (document.querySelector("#sheet.open, .sheet-open")) setTimeout(ciz, 1000); else soft(); };
      if (urunde || ((tuk || fark || y.sz.join("|") !== z0) && sepette)) ciz();
    }).catch(() => {});
  }
  /* Bir kişinin açtığı ürün mağazada tükenmiş çıktıysa herkeste listeden düşer: Worker son bir günde tükendiği görülenleri verir (GET /anlik?tuk=1).
     Açılışta ve açıkken 10 dakikada bir alınır; mağazanın listesi o okumadan yeniyse anlOf saymaz. */
  let TUKT = 0;
  function tukBak() {
    if (!window.fetch || document.visibilityState === "hidden" || Date.now() - TUKT < 6e5) return; TUKT = Date.now();
    fetch(ANLIK_API + "?tuk=1").then(r => r.ok ? r.json() : null).then(j => {
      const y = new Set(); ((j && j.l) || []).forEach(e => { if (!e || typeof e[0] !== "string" || !(e[1] > 0) || (ANL[e[0]] && ANL[e[0]].t >= e[1])) return; ANL[e[0]] = { t: e[1], stok: false }; y.add(e[0]); });
      if (!y.size) return; FINDS = null; Object.values(KBYID).forEach(x => { if (y.has(x.u)) anlUygula(x); });
      const ekranda = () => [...document.querySelectorAll("[data-pu]")].some(e => y.has(e.dataset.pu)) || cart.some(c => y.has(c.u));
      const ciz = () => { if (document.querySelector("#sheet.open, .sheet-open")) setTimeout(ciz, 1000); else if (ekranda()) soft(); }; ciz();
    }).catch(() => {});
  }
  setTimeout(tukBak, 2500); document.addEventListener("visibilitychange", tukBak); setInterval(tukBak, 60e3);
  const veriAn = v => new Date(v + ":00+03:00").getTime();
  function findsRaw() {       // güncel ve geçerli tüm ürünler (cinsiyet süzgeci yok); saatte bir yeniden hesaplanır
    const t0 = today0(), now = Date.now(), key = isoDay(t0) + "-" + new Date().getHours();
    if (FINDS && FINDS_DAY === key) return FINDS;
    FINDS_DAY = key;
    const seenAt = window.PRODUCT_SEEN || {};
    const anlar = Object.values(seenAt).map(veriAn).filter(t => t > 0), son = anlar.length ? Math.min(now, Math.max(...anlar)) : now;
    const sonGun = window.PRODUCTS_SEEN_AT ? parseDay(String(window.PRODUCTS_SEEN_AT).slice(0, 10)) : t0;
    const fresh = x => seenAt[x.s] ? son - veriAn(seenAt[x.s]) <= STALE_MS : dDiff(parseDay(x.seen), sonGun) <= EVERY + 1;
    INDIRIMSIZ = {};
    FINDS = (window.DEALS || []).filter(x => BRANDS[x.s] && PMAP[x.p] && x.u && fresh(x))
      .map(x => {
        // eff: ödenecek tutar. Mağaza ürün sayfasında sepet fiyatını kendisi hesaplayıp veriyorsa o, yoksa etiket fiyatı
        const o = anlUygula(etiketli(Object.assign({}, x))); x = o; o.eff = x.bp > 0 && x.bp < x.now ? x.bp : x.now;
        /* Kıyas fiyatı: mağazanın yazdığı "eski fiyat" şişirilmiş olabilir. Dipbu her ürünün fiyatını günde dört kez kendi ölçer;
           ölçüm varsa indirim, son 30 günde uygulanan en düşük fiyata göre hesaplanır (Fiyat Etiketi Yönetmeliği'nin ölçütü). */
        const olcRef = x.onc > o.eff ? x.onc : x.r30 > o.eff ? x.r30 : 0;   // kendi ölçümümüzden gelen kıyas fiyatı
        const dus = olcRef ? olcRef - o.eff : 0;
        const yeter = dus >= 5 && dus / olcRef >= 0.01;                     // eşiğin altı: gürültü, kıyas olarak kullanılmaz
        /* Dipbu onayı: fiyatın düştüğünü kendi ölçümümüzde gördük — ister son 30 günün en düşüğünün altına insin,
           ister gün içinde düşsün. Eşik: düşüş hem %1 hem 5 TL'yi geçmeli. Altındaki oynamalar mağazanın fiyat
           sisteminden gelen gürültüdür (kuruş yuvarlaması); kartta "%0" yazan ürüne onay vermek rozeti değersizleştirir. */
        o.ger = yeter && ((x.r30 > 0 && x.tk >= 1 && o.eff < x.r30) || (x.onc > o.eff && x.dd >= 0 && x.dd <= 30));
        o.ref = o.ger ? olcRef : x.old;                           // onaysız üründe kıyas mağazanın yazdığı eski fiyattır (30 günden eski düşüş kullanılmaz)
        o.pct = o.ref > o.eff ? Math.round((1 - o.eff / o.ref) * 100) : 0;
        // Dip fiyat: düşüşünü gördüğümüz ve ölçtüğümüz en düşük fiyattaki ürün. Fiyatı hiç değişmemiş ürün de "en düşüğünde" sayılırdı; onaysıza yazılmaz
        o.dipmi = o.ger && x.dip > 0 && x.tk >= 14 && o.eff <= x.dip;
        bedenAyikla(o);
        if (o.sz && o.sz.length) { o.szt = szTok(o); yasKoy(o); }
        o.id = pidOf(x.u);
        if (!IMG_OK[x.s]) delete o.img;   // görsel izni olmayan mağazanın fotoğrafı gösterilmez
        return o;
      })
      /* Mağaza eski fiyat yazmasa bile kendi ölçümümüzde düşüş gördüysek ürün listede kalır (Dipbu onaylı); görmediysek mağazanın
         yazdığı eski fiyat şart: ürün mağazanın yüzdesiyle, onaysız gösterilir. Eskiden 7 gün ölçülüp düşüşü görülmeyen ürün
         gizleniyordu; ölçüm 7. güne gelince JeansLab, Dagi, Columbia ve Puma neredeyse boşaldı (22 Aralık 2026, Bahadır'ın kararı).
         İndirimi olmayan ürün sepette duruyorsa satılmaya devam eder: INDIRIMSIZ'da, üstü çizili fiyatı ve yüzdesi olmadan tutulur. */
      .filter(o => !o.tuk && (o.ger || o.old > o.eff) || (o.ref = o.eff, o.pct = 0, INDIRIMSIZ[o.u] = o, false))
      .sort((a, b) => (b.pz || 0) - (a.pz || 0) || b.pct - a.pct || a.eff - b.eff);
    FBYID = {}; FINDS.forEach(x => { FBYID[x.id] = x; });
    return FINDS;
  }
  function finds(cat) { return tekle(findsRaw().filter(x => genOK({ gen: x.g }) && (!cat || x.p === cat))); }
  // Beden sırası: harf bedenler küçükten büyüğe, sonra sayılar, sonra diğerleri
  const SZ_ORDER = ["XXS","2XS","XS","S","S/M","M","M/L","L","L/XL","XL","XXL","2XL","XXXL","3XL","4XL","5XL","6XL"];
  // Bebek bedenleri ay cinsindendir ("12/18 Ay", "6-12M"): yaşa çevrilerek sıralanır, "3/4 Yaş"tan önce gelir
  const szRank = v => { const i = SZ_ORDER.indexOf(v); if (i >= 0) return [0, i]; const e = EV_OLCU.indexOf(v); if (e >= 0) return [0, 100 + e]; if (/^(NB|YD)$/i.test(v)) return [1, -1]; const t = String(v), n = parseFloat(t.replace(",", ".")); if (isNaN(n)) return [2, 0]; return [1, /(^|[^a-zçğıöşü])ay$|\d\s*m$|months?$/i.test(t.trim()) ? n / 12 : n]; };
  const sortSizes = a => a.slice().sort((x, y) => { const p = szRank(x), q = szRank(y); return p[0] - q[0] || p[1] - q[1] || String(x).localeCompare(String(y), "tr"); });
  // Çocuk ürününün yaş aralıkları bedeninden çıkar (yalnızca yaş ya da ay yazan bedenler)
  const YAS_ARA = [["0-2", 0, 2.99], ["3-6", 3, 6.99], ["7-10", 7, 10.99], ["11-14", 11, 14.99]], YASM = new Map();
  const yasOku = t => { let o = YASM.get(t); if (!o) { const m = t.match(/^[a-z]:(\d+)(?:-(\d+))? (Yaş|Ay)$/), b = m && m[3] === "Ay" ? 12 : 1; YASM.set(t, o = m ? YAS_ARA.filter(e => +m[1] / b <= e[2] && +(m[2] || m[1]) / b >= e[1]).map(e => e[0]) : []); } return o; };
  const yasKoy = x => { if ((x.g || []).includes("cocuk") && x.szt) { const o = new Set(); x.szt.forEach(t => yasOku(t).forEach(k => o.add(k))); if (o.size) x.age = YAS_ARA.map(e => e[0]).filter(k => o.has(k)); } };
  const AGES = [["0-2", "0-2 yaş"], ["3-6", "3-6 yaş"], ["7-10", "7-10 yaş"], ["11-14", "11-14 yaş"]];

  /* ===== Bedenlerim: kayıtlı kişi profilleri =====
     Kişi başına kimin için + bedenler saklanır; "Kimin için" seçicisinden seçilince liste o kişiye göre süzülür.
     Hesap yoktur, veriler yalnızca bu cihazda durur. */
  let KISILER = load("ir-kisiler", []);
  const kisiBel = () => KISILER.forEach(k => ["g", "a", "c"].forEach(a => { if (k && Array.isArray(k[a])) k[a] = szBeller(k[a]); }));
  kisiBel();
  const kisiBul = id => KISILER.find(k => k.id === id);
  const kisiKaydet = () => save("ir-kisiler", KISILER);
  const kisiBedenler = k => [].concat(k.g || [], k.a || [], k.c || []);
  const kisiOzet = k => {
    const p = [];
    const ad = WHO.find(w => w[0] === k.k); if (ad && k.k !== "all") p.push(ad[1]);
    if ((k.g || []).length) p.push("Beden " + k.g.map(t => t.slice(2)).join(", "));
    if ((k.a || []).length) p.push("Numara " + k.a.map(t => t.slice(2)).join(", "));
    if ((k.c || []).length) p.push("Çocuk bedeni " + k.c.map(t => t.slice(2)).join(", "));
    if (k.k !== "cocuk" && k.av && k.av.t) p.push("Avatar");
    if ((k.m || []).length) p.push((k.m.length > 1 ? "Markalar " : "Marka ") + k.m.slice(0, 3).join(", ") + (k.m.length > 3 ? " +" + (k.m.length - 3) : ""));
    return p.join(" · ") || "Henüz beden eklenmedi";
  };
  const WHO = [["all", "Hepsi"], ["kadin", "Kadın"], ["erkek", "Erkek"], ["cocuk", "Çocuk"]];
  function findsMixed(n) {   // ana sayfa için: önce her mağazadan en iyisi
    const all = finds(), seenS = new Set(), out = all.filter(x => seenS.has(x.s) ? false : seenS.add(x.s));
    all.forEach(x => { if (out.length < n && !out.includes(x)) out.push(x); });
    return out.slice(0, n);
  }
  /* Ürün bağlantısı. Katalog ürünü (Dipbu listesinde olmayan) için mağaza ve kategori de yazılır: bağlantı paylaşılınca
     açan kişide o katalog dosyası yoksa bile ürün bulunur (eskiden "Bu ürün artık listede yok" çıkıyordu). */
  const itemHref = x => "#/dipbu?p=" + x.id + (x.kat && x.s && x.p ? "&mz=" + x.s + "&kt=" + x.p : "");
  const findAttrs = x => 'href="' + itemHref(x) + '" data-pu="' + esc(x.u) + '"';          // Dipbu'daki ürün detayı
  const storeAttrs = x => 'href="' + esc(x.aff || x.u) + '" target="_blank" rel="' + relOut(x.aff) + '" data-out="' + x.s + '" data-ck="urun"';   // mağazadaki ürün sayfası
  const viaTxt = x => norm(x.b) === norm(BRANDS[x.s].name) ? "" : '<span class="via">' + esc(BRANDS[x.s].name) + "</span>";
  /* ===== Bildirimler =====
     Fiyat alarmları: favorideki ürünün ya da favori kombinin fiyatı düşünce. Ürün için uygulama ürünün "konu"suna abone olur
     (u_<ürün kimliği>): kimin hangi ürünü favorilediği tutulmaz. Kombinde ve kampanyada bildirim cihaza gider: bunun için
     bildirim adresi ve iki izin sunucuya yazılır (api/bildirim.js), ikisi de kapanınca silinir. İzin ilk açılışta
     (bilIlk) sorulur; "Şimdi değil" diyene ilk favoride ya da kombin kaydında bir kez daha hatırlatılır (pushAsk). İki anahtar Profil'dedir. iOS ve Android aynı kodu kullanır.
     Liste: gönderilen her bildirim son 30 gün Profil > Bildirimler'de; sitede yalnızca liste vardır, anlık bildirim yoktur. */
  const PUSH = NATIVE ? (NP.FirebaseMessaging || null) : null;
  const BIL_API = API + "/bildirim";
  // ok: fiyat alarmları açık · kam: kampanya izni · ilk: ilk açılış ekranı gösterildi · sor: izin favoride soruldu · t: abone olunan konular · g: sunucuya son yazılan kayıt (özet, an)
  let pushSt = Object.assign({ ok: 0, kam: 0, sor: 0, t: [] }, load("ir-push", {}));
  /* Favoriye ne zaman eklendi (üye olmayanda): listede yalnızca ondan sonraki düşüşler görünür. Bu kayıttan önceki
     favorilerde an bilinmez (0). Üyede bunu hesap tutar (api/uye.js). */
  let likeAn = load("ir-like-an", null);
  function likeAnGuncel() {
    const ilk = !likeAn, o = {}; let d = ilk;
    likes.forEach(u => { if (likeAn && likeAn[u] !== undefined) o[u] = likeAn[u]; else { o[u] = ilk ? 0 : Date.now(); d = true; } });
    if (likeAn && Object.keys(likeAn).length !== likes.size) d = true;
    likeAn = o; if (d) save("ir-like-an", likeAn);
  }
  async function pushSync() {
    likeAnGuncel();
    if (!PUSH || (!pushSt.ok && !pushSt.t.length)) return;
    const P = pushSt;   // beklerken çıkış yapılırsa eski hesabın konuları yeni kayda yazılmaz
    let ek = []; try { ek = HAK && HAK.plus ? ALARM.map(alarmKonu) : []; } catch (e) {}   // özel alarm (Dipbu Plus) konuları; açılışta henüz tanımlı olmayabilir
    const want = pushSt.ok ? [...likes].slice(-400).map(u => "u_" + pidOf(u)).concat(ek) : [], have = new Set(pushSt.t), w = new Set(want);
    try {
      for (const t of want) if (!have.has(t)) { await PUSH.subscribeToTopic({ topic: t }); if (pushSt !== P) { await PUSH.unsubscribeFromTopic({ topic: t }); return; } }
      for (const t of P.t) if (!w.has(t)) await PUSH.unsubscribeFromTopic({ topic: t });
      if (pushSt !== P) return;
      pushSt.t = want; save("ir-push", pushSt);
    } catch (e) {}
  }
  function pushAsk() {
    if (!PUSH || pushSt.ok || pushSt.sor) return;
    pushSt.sor = Date.now(); save("ir-push", pushSt);
    openSheet('<div class="fs-head"><h2 id="sheet-t">Fiyatı düşünce haber verelim mi?</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>" +
      '<div class="fs-body"><p class="push-p">Favori ürünlerin ve kombinlerin için. Profil\'den kapatabilirsin.</p></div>' +
      '<div class="fs-foot"><button class="btn accent block" data-push-ok>Haber ver</button><button class="btn block" data-close-sheet style="margin-top:8px">Şimdi değil</button></div>');
  }
  /* İlk açılış: önce neyin geleceğini anlatan kendi ekranımız, "Devam" deyince telefonun izin sorusu (iPhone onu yalnızca bir kez
     sorar; "Şimdi değil" o hakkı harcamaz). Kampanya anahtarı kapalı gelir: açık onay ister (App Store 4.5.4); açılınca onay metni
     görünür, düğme "Kabul ediyorum, aç" olur. Yalnızca ana sayfada, başka pencere ya da arama açık değilken çıkar. */
  let bilIlkSec = { fiyat: true, kampanya: false };
  const bilIlkBitti = () => !!(!PUSH || pushSt.ilk || pushSt.sor || pushSt.ok || pushSt.kam);
  function bilIlkUygun() {
    const e = document.activeElement;
    return !window.DIPBU_ILK && document.visibilityState !== "hidden" && parse(routeNow()).parts[0] === undefined && !document.getElementById("sheet") && !document.getElementById("consent") &&
      !(e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName));
  }
  function bilIlkGovde() {
    const S = bilIlkSec, sw = (tur, ad, alt) => '<button class="fsr tog' + (S[tur] ? " on" : "") + '" data-bil-ilk-sec="' + tur + '" role="switch" aria-checked="' + S[tur] + '"><span class="fsr-l">' + ad + "<small>" + alt + '</small></span><i class="sw" aria-hidden="true"></i></button>';
    return '<div class="fs-body bil-ilk"><p class="push-p">Profil\'den istediğin zaman değiştirirsin.</p>' +
      sw("fiyat", "Fiyat alarmları", "Favori ürünün ya da kombinin ucuzlayınca") + sw("kampanya", "Kampanya ve indirim bildirimleri", "Haftalık özet ve seçili kampanyalar") +
      (S.kampanya ? '<div class="bil-ilk-m">' + bilKampanyaMetin() + "</div>" : "") + "</div>" +
      '<div class="fs-foot"><button class="btn accent block" data-bil-ilk-ok' + (S.fiyat || S.kampanya ? "" : " disabled") + ">" + (S.kampanya ? "Kabul ediyorum, aç" : "Devam") + '</button><button class="btn block ghost" data-close-sheet style="margin-top:8px">Şimdi değil</button></div>';
  }
  function bilIlkPencere() {
    pushSt.ilk = Date.now(); save("ir-push", pushSt); bilIlkSec = { fiyat: true, kampanya: false };
    openSheet('<div class="fs-head"><h2 id="sheet-t">Fiyat düşünce haber verelim</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + '</button></div><div id="bil-ilk">' + bilIlkGovde() + "</div>");
    requestAnimationFrame(() => { const s = document.querySelector("#sheet .sheet"); if (s) { s.tabIndex = -1; s.focus(); } });   // kendiliğinden açıldı: ilk düğmede odak halkası görünmesin
  }
  function bilIlkSecim(tur) {
    bilIlkSec[tur] = !bilIlkSec[tur]; const k = document.getElementById("bil-ilk"); if (!k) return;
    k.innerHTML = bilIlkGovde(); const b = k.querySelector('[data-bil-ilk-sec="' + tur + '"]'); if (b) b.focus();
  }
  async function bilIlkTamam() {
    const S = bilIlkSec; if (!S.fiyat && !S.kampanya) return;
    closeSheet(true);
    const n = await pushIzin();
    if (n === "izin") { pushSt.sor = Date.now(); save("ir-push", pushSt); toast("Bildirim izni verilmedi"); return; }   // telefon bir daha sormaz: hatırlatma da çıkmaz
    if (n) { toast("Bildirim açılamadı"); return; }   // kurulamadı: ilk favoride yeniden sorulur
    if (S.fiyat) pushSt.ok = 1; if (S.kampanya) pushSt.kam = 1;
    save("ir-push", pushSt); bilProfilCiz(); toast("Bildirimler açıldı"); await pushSync(); await bilKayit();
  }
  async function bilIlk() {
    if (bilIlkBitti()) return;
    if (bilIlkUygun()) {
      let ret = false; try { ret = !!PUSH.checkPermissions && (await PUSH.checkPermissions()).receive === "denied"; } catch (e) {}
      if (ret) return;   // telefonda izin zaten kapalı: soru çıkmaz, Profil'deki anahtar ayarların yerini söyler
      if (!bilIlkBitti() && bilIlkUygun()) { bilIlkPencere(); return; }
    }
    setTimeout(bilIlk, 1500);
  }
  // Telefonun bildirim izni ve bildirim adresi; adres ancak şimdi, izin verilince oluşur. Döner: "" ya da neden olmadığı
  async function pushIzin() {
    try {
      const r = await PUSH.requestPermissions();
      if (!(r && r.receive === "granted")) { bilIzinYok = true; return "izin"; }
      bilIzinYok = false; await PUSH.getToken(); return "";
    } catch (e) { return "hata"; }
  }
  async function pushAllow() {
    closeSheet(true);
    const n = await pushIzin();
    if (n === "izin") { toast("Bildirim izni verilmedi"); return; }
    if (n) { pushSt.sor = 0; save("ir-push", pushSt); toast("Bildirim açılamadı"); return; }   // kurulamadı: sonraki favoride yeniden sorulur
    pushSt.ok = 1; save("ir-push", pushSt); await pushSync(); toast("Tamam, fiyat düşünce haber vereceğiz"); bilKayit(); bilProfilCiz();
  }
  /* Cihaz kaydı: bildirim adresi, iki izin; kampanya izni açıksa kimin için baktığı ve favori mağaza, marka, kategorileri
     (haftalık özet ve hedef için). Kombinler üyede hesaptan okunur, üye değilse buradan gider. Aynı kayıt günde bir yazılır. */
  let bilIzinYok = false, bilSaat = 0, bilYaz = Promise.resolve();
  const bilKayitZamanla = () => { if (!PUSH) return; clearTimeout(bilSaat); bilSaat = setTimeout(bilKayit, 4000); };
  function bilIlgi() {
    const mar = new Set(), kat = new Set([...watch].filter(k => PMAP[k])), byU = {};
    findsRaw().forEach(x => { byU[x.u] = x; });
    likes.forEach(u => { const x = byU[u] || katSnap[u]; if (!x) return; if (x.b) mar.add(x.b); if (PMAP[x.p]) kat.add(x.p); });
    return { mag: [...favs].filter(k => BRANDS[k]).slice(0, 60), mar: [...mar].slice(-40), kat: [...kat].slice(-30) };
  }
  async function bilCagir(yontem, yol, govde) {
    try { const r = await fetch(BIL_API + yol, { method: yontem, headers: apiBaslik(), body: JSON.stringify(govde) }), j = await r.json(); return r.ok ? j : null; } catch (e) { return null; }
  }
  function bilKayit() { clearTimeout(bilSaat); return bilYaz = bilYaz.then(bilKayitHam).catch(() => {}); }   // yazmalar sırayla
  async function bilKayitHam() {
    if (!PUSH) return;
    if (window.DIPBU_ILK) { bilKayitZamanla(); return; }   // ürünlerin tamamı inmeden kayıt eksik olurdu
    if (!pushSt.ok && !pushSt.kam) {   // iki izin de kapalı: sunucudaki kayıt ve telefonun bildirim adresi silinir
      if (!pushSt.g) return;
      const P = pushSt; if (!(await bilCagir("PUT", "/kayit", { fiyat: false, kampanya: false })) || pushSt !== P || P.ok || P.kam) return;
      delete pushSt.g; save("ir-push", pushSt); try { if (PUSH.deleteToken) await PUSH.deleteToken(); } catch (e) {}
      return;
    }
    let token = ""; try { token = ((await PUSH.getToken()) || {}).token || ""; } catch (e) {} if (!token) return;
    const o = { token, platform: PLATFORM, fiyat: !!pushSt.ok, kampanya: !!pushSt.kam };
    if (pushSt.kam) Object.assign(o, { cins: gender, ilgi: bilIlgi() });
    if (!UYE && pushSt.ok) o.kombinler = KOMBINLER.slice(0, 40).map(k => ({ id: k.id, t: k.t, at: k.at, slotlar: k.slotlar.map(s => ({ u: s.u || "", f: +s.f || 0 })) }));
    const ozet = pidOf(JSON.stringify(o) + (UYE ? UYE.oturum : ""));
    if (pushSt.g && pushSt.g[0] === ozet && Date.now() - pushSt.g[1] < 864e5) return;
    const P = pushSt, tamam = await bilCagir("PUT", "/kayit", o);
    if (pushSt !== P) { if (tamam) pushSt.g = pushSt.g || ["", 0]; return; }   // bu arada çıkış yapıldı: sıradaki yazma bu kaydı siler
    if (tamam) { pushSt.g = [ozet, Date.now()]; save("ir-push", pushSt); }
  }
  const BIL_ANAHTAR = { "ir-like": 1, "ir-fav": 1, "ir-watch": 1, "ir-kombinler": 1, "ir-gender": 1, "ir-uye": 1 };
  bilKanca = k => { if (BIL_ANAHTAR[k]) bilKayitZamanla(); };

  // --- Profil'deki iki anahtar ---
  const bilAcik = tur => !bilIzinYok && !!(tur === "fiyat" ? pushSt.ok : pushSt.kam);
  async function bilAnahtar(tur) {
    if (!PUSH) return;
    if (bilAcik(tur)) {
      if (tur === "fiyat") { pushSt.ok = 0; save("ir-push", pushSt); bilProfilCiz(); toast("Fiyat alarmları kapatıldı"); await pushSync(); }   // konulardan çıkılamazsa (internet yok) sonraki açılışta yeniden denenir
      else { pushSt.kam = 0; save("ir-push", pushSt); bilProfilCiz(); toast("Kampanya bildirimleri kapatıldı"); }
      await bilKayit(); return;
    }
    if (tur === "kampanya") { bilOnayPencere(); return; }
    const n = await pushIzin(); if (n) { bilProfilCiz(); toast(n === "izin" ? BIL_AYAR : "Bildirim açılamadı"); return; }
    pushSt.ok = 1; pushSt.sor = pushSt.sor || Date.now(); save("ir-push", pushSt); bilProfilCiz(); toast("Fiyat alarmları açıldı"); await pushSync(); await bilKayit();
  }
  const BIL_AYAR = "Bildirim izni kapalı. Telefonunun Ayarlar > Bildirimler > Dipbu bölümünden aç.";
  // Kampanya izni: ne geleceği açıkça yazılır, onay düğmesine basılmadan açılmaz (App Store 4.5.4). Sayılar api/bildirim-ayar.js ile aynı
  function bilKampanyaMetin() {
    return '<p class="push-p">Açarsan telefonuna tanıtım amaçlı şu bildirimler gelir:</p><ul class="bil-ul"><li>Haftada bir, favori marka ve kategorilerinde en düşük fiyatına inen ürünlerin özeti' + (UYE ? "" : " (üyelere)") + "</li><li>Dipbu'nun seçtiği kampanya ve indirim duyuruları</li></ul>" +
      '<p class="push-p">Sayı sınırı yok, aynı gün birden çok bildirim gelebilir. 22:00 ile 09:00 arasında göndermeyiz. Bunun için kimin için baktığın ile favori mağaza, marka ve kategorilerin Dipbu\'da tutulur; kapatınca silinir. Profil\'den, aynı anahtardan kapatırsın.</p>';
  }
  function bilOnayPencere() {
    openSheet('<div class="fs-head bil-onay"><h2 id="sheet-t">Kampanya ve indirim bildirimleri</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>" +
      '<div class="fs-body">' + bilKampanyaMetin() + "</div>" +
      '<div class="fs-foot"><button class="btn accent block" data-bil-onay>Kabul ediyorum, aç</button><button class="btn block ghost" data-close-sheet style="margin-top:8px">Vazgeç</button></div>');
  }
  async function bilOnay() {
    closeSheet(true);
    const n = await pushIzin(); if (n) { bilProfilCiz(); toast(n === "izin" ? BIL_AYAR : "Bildirim açılamadı"); return; }
    pushSt.kam = 1; save("ir-push", pushSt); bilProfilCiz(); toast("Kampanya bildirimleri açıldı"); await bilKayit();
  }
  function bilBolum() {
    const sw = (tur, ad, alt) => '<button class="fsr tog' + (bilAcik(tur) ? " on" : "") + '" data-bil-anahtar="' + tur + '" role="switch" aria-checked="' + bilAcik(tur) + '"><span class="fsr-l">' + ad + "<small>" + alt + '</small></span><i class="sw" aria-hidden="true"></i></button>', y = bilYeni();
    return '<section class="section bil-bolum" style="margin-top:14px"><div class="p-card">' +
      '<a class="p-row' + (y ? " yeni" : "") + '" href="#/bildirimler"' + (y ? ' aria-label="Bildirimler, okunmamış var"' : "") + ">" + I.bell + "<span>Bildirimler</span>" + I.chev + "</a>" +
      (PUSH ? sw("fiyat", "Fiyat alarmları", "Favori ürünün ya da kombinin ucuzlayınca") + sw("kampanya", "Kampanya ve indirim bildirimleri", "Haftalık özet ve seçili kampanyalar") : "") + "</div></section>";
  }
  function bilProfilCiz() { const el = document.querySelector(".bil-bolum"); if (el) el.outerHTML = bilBolum(); }

  // --- Liste ---
  let BIL = Object.assign({ at: 0, okundu: 0, ac: [], l: [] }, load("ir-bil", {})), bilSorgu = null, BIL_ZIYARET = null;
  const bilOkunmamis = (n, okundu, ac) => n.t > okundu && !ac.includes(n.id);
  function bilYeni() { return BIL.l.some(n => bilOkunmamis(n, BIL.okundu, BIL.ac)); }
  function bilIsaret() { const y = bilYeni(); document.querySelectorAll(".prof-btn").forEach(e => { e.classList.toggle("yeni", y); e.setAttribute("aria-label", "Profilim" + (y ? ", okunmamış bildirimin var" : "")); }); bilProfilCiz(); }
  function bilCek(zorla) {
    if (bilSorgu) return bilSorgu;
    let al = []; try { al = HAK && HAK.plus ? ALARM : []; } catch (e) {}
    if (!UYE && !likes.size && !al.length && !pushSt.ok && !pushSt.kam) return Promise.resolve(null);   // bildirimi olamaz: istek gitmez
    if (!zorla && Date.now() - BIL.at < 10 * 60e3) return Promise.resolve(true);
    likeAnGuncel();
    const konular = al.map(a => [alarmKonu(a), a.t || 0]).concat(UYE ? [] : [...likes].slice(-400).map(u => ["u_" + pidOf(u), likeAn[u] || 0]));
    const kim = UYE;
    return bilSorgu = bilCagir("POST", "/liste", { konular }).then(j => {
      bilSorgu = null; if (UYE !== kim) return false;   // beklerken çıkış yapıldı ya da başka hesaba girildi
      if (!j || !Array.isArray(j.l)) return false;
      BIL = { at: Date.now(), okundu: Math.max(BIL.okundu, j.okundu || 0), ac: BIL.ac.filter(i => j.l.some(n => n.id === i)), l: j.l }; save("ir-bil", BIL);
      if (routeNow().indexOf("#/bildirimler") === 0) soft(); else bilIsaret();
      return true;
    });
  }
  const bilHref = v => v.kb ? "#/favoriler?s=kombin" : v.yol && /^#\//.test(v.yol) ? v.yol : v.p ? "#/dipbu?p=" + encodeURIComponent(v.p) + (BRANDS[v.s] && PMAP[v.kt] ? "&mz=" + v.s + "&kt=" + v.kt : "") :
    v.s && v.b && BRANDS[v.s] ? "#/marka/" + v.s + "?b=" + encodeURIComponent(v.b) + (v.k === "kadin" || v.k === "erkek" ? "&k=" + v.k : "") : "#/";
  // Bildirime ya da listedeki satıra dokununca: o ürün, o kombin ya da kampanyanın sayfası
  function bilAc(v, id, disardan) {   // disardan: telefonun bildiriminden gelindi (listeden açılınca geri, listeye döner)
    if (id && !BIL.ac.includes(+id)) { BIL.ac.push(+id); save("ir-bil", BIL); }
    const k = v.kb && KOMBINLER.find(x => x.id === v.kb);
    if (k) kombinAc(k); else if (disardan && v.p && !v.kb && !v.yol) dusenAc(v); else go(bilHref(v));
  }
  /* Fiyatı düşen favori ürün (telefona gelen bildirim, ana sayfadaki yeşil kutu): ürünün sayfası açılır, altına Favoriler konur; geri orada kalır.
     Ürün tükendi ya da listeden kalktıysa doğrudan Favoriler. Dosyası henüz inmemiş üründe bu, sayfası yüklenince anlaşılır (scrItem). */
  let DUSEN = "";
  function dusenAc(v) {
    findsRaw(); const x = urunId(v.p);
    if (x && x.tuk) { go("#/favoriler"); return; }
    DUSEN = x ? "" : v.p; ustuneAc("#/favoriler", bilHref(v));
  }
  function dusenYok(id) {
    if (DUSEN !== id) return; DUSEN = "";
    setTimeout(() => { if (parse(routeNow()).params.p === id) { goBack("#/favoriler"); if (KS.index !== "bad" && KS.gizli !== "bad") toast("Bu ürün artık listede yok"); } }, 0);
  }
  function kombinAc(k) {
    if (AI.kb && AI.kb.kid === k.id) { AI.odak = true; aiAcGeri(); return; }   // zaten açık: yine panoya kayar
    kayitliKombinAc(k);   // açık olan sohbet geçmişte kalır
  }
  function bilZaman(t) {
    const d = new Date(t), g = Math.round((today0() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5), s = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    return g <= 0 ? "Bugün " + s : g === 1 ? "Dün " + s : d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  }
  function scrBildirimler() {
    if (!BIL_ZIYARET) { BIL_ZIYARET = { okundu: BIL.okundu, ac: BIL.ac.slice(), bek: 1, hata: 0 };
      const Y = BIL_ZIYARET; setTimeout(() => bilCek(true).then(ok => { Y.bek = 0; Y.hata = ok === false; if (BIL_ZIYARET === Y && !BIL.l.length) soft(); }), 0); }   // bu ziyarette yeni olanlar koyu kalır
    const Z = BIL_ZIYARET, l = BIL.l.filter(n => Date.now() - n.t < 30 * 864e5);
    return { tab: "", after: () => { const son = l.length ? l[0].t : 0; if (son > BIL.okundu) { BIL.okundu = son; save("ir-bil", BIL); bilCagir("POST", "/okundu", { t: son }); } },
      html: appbarBack("Bildirimler", "#/profil") + (l.length ? '<div class="bil-l">' + l.map(n => '<a class="bil-r' + (bilOkunmamis(n, Z.okundu, Z.ac) ? " yeni" : "") + '" href="' + esc(bilHref(n.v || {})) + '" data-bil="' + n.id + '"><b>' + esc(n.b) + "</b><span>" + esc(n.m) + "</span><small>" + bilZaman(n.t) + "</small></a>").join("") + "</div>"
        : Z.bek ? '<p class="count" style="padding-top:18px">Yükleniyor…</p>'
        : Z.hata ? yuklenemedi("Bildirimler yüklenemedi")
        : empty("", "Henüz bildirimin yok", "Favorin ucuzlayınca burada görünür.", "#/", "Ürünlere göz at")) };
  }
  // iPhone, uygulama açıkken gelen bildirimi de üstte gösterir; Android göstermez, burada gösterilir (dokununca: localNotificationActionPerformed)
  function bilSerit(n) {
    const LN = NP.LocalNotifications; if (!LN || !(n.title || n.body)) return;
    try { LN.schedule({ notifications: [{ id: Date.now() % 2000000000 + 1, title: n.title || "Dipbu", body: n.body || "", channelId: "dipbu", isExactNotification: false, extra: { bil: Object.assign({}, n.data) } }] }).catch(() => {}); } catch (e) {}
  }
  if (PUSH) {
    try {
      // Olay, betik yüklenirken gelebilir: hesap ve kombinler hazır olunca işlenir
      PUSH.addListener("notificationActionPerformed", ev => { const dd = (ev && ev.notification && ev.notification.data) || {}; setTimeout(() => bilAc(dd, dd.n, true), 0); });
      PUSH.addListener("notificationReceived", ev => { bilCek(true); if (PLATFORM === "android") bilSerit((ev && ev.notification) || {}); });
      PUSH.addListener("tokenReceived", () => { if (pushSt.g) bilKayitZamanla(); });   // bildirim adresi yenilendi
    } catch (e) {}
    setTimeout(bilKayitZamanla, 0);
    if (!/jsdom/i.test(navigator.userAgent || "") || window.DIPBU_TEST_BILILK) setTimeout(bilIlk, 1800);
  }
  pushSync();
  // Telefon ayarlarından izin kapatıldıysa anahtarlar açık görünmez; açılınca kendiliğinden döner
  const bilIzinBak = async () => { if (!PUSH || !PUSH.checkPermissions || (!pushSt.ok && !pushSt.kam)) return; try { const r = await PUSH.checkPermissions(), y = !!r && r.receive !== "granted"; if (y !== bilIzinYok) { bilIzinYok = y; bilProfilCiz(); } } catch (e) {} };
  if (!/jsdom/i.test(navigator.userAgent || "")) {
    setTimeout(() => { bilIzinBak(); bilCek(true); }, 2500);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { bilIzinBak(); bilCek(false); } });
  }

  /* ===== Mağaza kataloğu =====
     Dipbu sekmesi yalnızca ölçümle doğrulanmış dip fiyatları gösterir. Mağazanın stoktaki BÜTÜN ürünleri
     data/katalog/<mağaza>-<kategori>.js dosyalarındadır; bu dosyalar yalnızca gerektiğinde yüklenir
     (mağaza sayfasındaki "Tüm ürünler", kategori sayfası ve sepette eşiğe ulaşmak için ürün eklerken).
     Büyük kategoriler parçalara bölünmüştür (-2, -3 …) ve parçalar ucuzdan pahalıya sıralıdır: ilk parça
     o kategorinin en ucuz ürünleridir. Telefon yalnızca gösterilen kadarını indirir; "daha fazla göster",
     süzgeç ya da ucuzdan başka bir sıralama gerektiğinde kalan parçalar yüklenir. Hiçbir ürün listeden düşmez. */
  const KS = {}, KBYID = {};
  let katSnap = load("ir-katsnap", {});   // sepete eklenen katalog ürünlerinin küçük kopyası (dosya yüklü olmasa da sepet çalışsın)
  let KEK = "";                           // katalog tazelenince dosya adreslerine eklenir (önbellekteki eski kopya gelmesin)
  const katKey = () => (String(window.PRODUCTS_SEEN_AT || "").replace(/\D/g, "") || "1") + KEK;
  const ONDEN = {};   // önden indirilen dosyalar: hiçbir ekran beklemiyorsa inince sayfa yeniden çizilmez
  function katLoad(name, onden) {
    if (!onden) delete ONDEN[name];
    if (KS[name]) return KS[name] === "ok";
    if (onden) ONDEN[name] = 1;
    KS[name] = "load";
    const el = document.createElement("script");
    el.src = (NATIVE ? "https://dipbu.app/" : "/") + "data/katalog/" + name + ".js?v=" + katKey();
    const yenile = () => { if (ONDEN[name]) { delete ONDEN[name]; return; } clearTimeout(katLoad.t); katLoad.t = setTimeout(() => { if (!document.querySelector("#sheet.open, .sheet-open")) soft(); else { if (name === "suzgec" && FD && document.getElementById("fs-body")) fRefresh(); katLoad.t = setTimeout(pencereSonrasi, 400); } }, 180); };
    // Dosya, pencere açıkken indiyse liste pencere kapanınca çizilir (yoksa gri kutular öyle kalıyordu)
    const pencereSonrasi = () => { if (document.querySelector("#sheet.open, .sheet-open")) katLoad.t = setTimeout(pencereSonrasi, 400); else if (document.querySelector("#app .isk-k")) soft(); };
    el.onload = () => { KS[name] = "ok"; yenile(); };
    el.onerror = () => {
      // Dizin dosyaları bir kez yeniden denenir: anlık bağlantı kopması bütün oturumu yavaş yola düşürmesin
      if ((name === "index" || name === "suzgec") && !KTEKRAR[name]) { KTEKRAR[name] = 1; setTimeout(() => { KS[name] = ""; katLoad(name, !!ONDEN[name]); }, 700); return; }
      KS[name] = "bad"; yenile(); };
    document.body.appendChild(el);
    return false;
  }
  const KTEKRAR = {};
  /* Katalog, uygulama açıkken yenilendiyse elimizdeki dizin ile yeni inen ürün dosyaları birbirini tutmaz. Hepsi güncel
     hâliyle yeniden istenir (en çok 10 dakikada bir). Eskiden dizin o oturumda tamamen bırakılıyor, liste bütün mağazaların
     yüzlerce dosyasından parça parça kuruluyordu: uygulama donuyor, "En düşük fiyat" mağazanın birkaç ürününü sıralıyordu. */
  // İnmemiş dosyalar yeniden istenebilsin: "Yeniden dene" düğmesi ve internet geri gelince. Döner: böyle dosya var mıydı
  function katYeniden() {
    const l = Object.keys(KS).filter(n => KS[n] === "bad"); if (!l.length) return false;
    l.forEach(n => { delete KS[n]; delete KTEKRAR[n]; });
    SUZ = null; SUZ_T = -1; ADLAR = null; FMEMO.clear(); KCAT = { k: "", n: -1, rows: [] }; KTUM = { imza: "", rows: [], bekleyen: 0 }; KMAG = { k: "", n: -1, rows: [] };
    return true;
  }
  window.addEventListener("online", () => { if (katYeniden() && !document.querySelector("#sheet.open, .sheet-open")) soft(); });
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-yeniden]")) return;
    if (BIL_ZIYARET && BIL_ZIYARET.hata) BIL_ZIYARET = null;
    katYeniden(); soft();
  });
  // Açık listenin dosyaları inmedi mi (dizin ya da o mağazanın, o kategorinin dosyası): boş liste "ürün yok" demek değildir
  const katInmedi = () => KS.index === "bad" || Object.keys(KS).some(n => KS[n] === "bad" && ((FCTX.store && n.indexOf(FCTX.store + "-") === 0) || (FCTX.cat && n.split("-")[1] === FCTX.cat)));
  let KTAZE = 0;
  function katTazele() {
    if (KTAZE && Date.now() - KTAZE < 6e5) return false;
    KTAZE = Date.now(); KEK = "-" + KTAZE;
    Object.keys(KS).forEach(n => { if (!/^(ek|renk)-/.test(n)) { delete KS[n]; delete KTEKRAR[n]; } });
    window.KATALOG = {}; window.KATINDEX = window.KATSUZ = window.KATAD = window.KATGIZLI = undefined;
    SUZ = null; SUZ_T = -1; ADLAR = null; FMEMO.clear(); KCAT = { k: "", n: -1, rows: [] }; KTUM = { imza: "", rows: [], bekleyen: 0 }; KMAG = { k: "", n: -1, rows: [] };
    return true;
  }
  /* Tek mağazanın bütün ürünleri kendi dosyalarından: süzgeç dizini kullanılamazsa mağaza sayfası bununla çalışır.
     Dosyaların hepsi gelene kadar liste çizilmez (eksik listede sayı ve sıralama yanlış olurdu). null: yükleniyor. */
  let KMAG = { k: "", n: -1, rows: [] };
  function katMagRows(s2) {
    if (!window.KATINDEX) { katIndex(); return KS.index === "bad" ? [] : null; }
    const ks = Object.keys((katIndex().m || {})[s2] || {}).filter(k => PMAP[k]);
    let bekle = 0, hazir = 0; ks.forEach(k => { if (katNeed(s2, k, 0)) hazir++; else if (katYukleniyor(s2, k)) bekle++; });
    if (bekle) return null;
    if (KMAG.k === s2 && KMAG.n === hazir) return KMAG.rows;
    const dip = dipMap(), gor = new Set(), rows = [];
    ks.forEach(k => katRows(s2, k).forEach(x => { if (!gor.has(x.u)) { gor.add(x.u); rows.push(dip[x.u] || x); } }));
    KMAG = { k: s2, n: hazir, rows };
    return rows;
  }
  /* Aramanın ve kategori listesinin büyük dosyaları gerekmeden az önce istenir: arama kutusuna dokununca, Kategoriler açılınca
     ve daha önce arama yapmış kişide açılıştan biraz sonra. Veri tasarrufunda ve yavaş bağlantıda istenmez. */
  function ondenIndir(arama) {
    const c = navigator.connection || {}; if (c.saveData || /2g|3g/.test(c.effectiveType || "")) return;
    ["index", "suzgec"].concat(arama ? ["adlar"] : []).forEach(n => katLoad(n, true));
  }
  // Bir kategorinin bütün mağazalardaki ürünleri: dip fiyatlı olanlar Dipbu listesindeki kaydıyla (ölçümleriyle) gelir
  let KCAT = { k: "", n: -1, rows: [] };
  function katCatRows(k, hepsi) {
    const ms = Object.keys(katIndex().m || {}).filter(s2 => BRANDS[s2] && (katIndex().m[s2] || {})[k]);
    let hazir = 0; ms.forEach(s2 => { if (katNeed(s2, k, hepsi ? 0 : 1)) hazir++; });
    const anahtar = k + (hepsi ? "+" : "");
    if (KCAT.k === anahtar && KCAT.n === hazir) return KCAT.rows;
    const dip = {}; findsRaw().forEach(x => { if (x.p === k) dip[x.u] = x; });
    const rows = [], gor = new Set();
    ms.forEach(s2 => katRows(s2, k).forEach(x => { if (gor.has(x.u)) return; gor.add(x.u); rows.push(dip[x.u] || x); }));
    Object.keys(dip).forEach(u => { if (!gor.has(u)) rows.push(dip[u]); });
    KCAT = { k: anahtar, n: hazir, rows, bekleyen: ms.length - hazir - ms.filter(s2 => KS[s2 + "-" + k] === "bad").length };
    return rows;
  }
  /* "Tüm ürünler": kategori seçilmemişken bütün katalog (84 bin satır / 220 dosya).
     Kural: ekranda ne kadarı gerekiyorsa o kadarı indirilir. Dosyaların sırası dizinden (sunucuda
     hazırlanan sayımdan) belirlenir, yükleme sırasından DEĞİL; böylece liste parça geldikçe
     karışmaz, yalnızca sonundan uzar. Mağazalar sırayla dönüşümlü verir ki ilk sayfa tek mağazadan
     olmasın. Toplam ürün sayısı da dizinden okunur: sayı yüklendikçe değişmez. */
  let KTUM = { imza: "", rows: [], bekleyen: 0 };
  // Kategorideki model sayısı (aynı modelin renkleri bir sayılır); dizinde yoksa ürün sayısı
  const katTekil = (s2, k) => { const I2 = katIndex(), t = ((I2.t || {})[s2] || {})[k]; return t != null ? t : ((I2.m || {})[s2] || {})[k] || 0; };
  const katToplamTumu = () => {
    const m = katIndex().m || {}; let t = 0;
    Object.keys(m).forEach(s2 => { if (BRANDS[s2]) Object.keys(m[s2]).forEach(k => { if (PMAP[k]) t += katTekil(s2, k); }); });
    return t;
  };
  // Her mağazanın sabit dosya sırası: kategoriler ürün sayısına göre, sonra parça numarası
  /* "Tüm ürünler"in sırası oturum tohumuna (TOHUM) bağlı: her açılışta ve "yenile" çekilişinde mağazaların,
     kategorilerin ve her dosyadaki ürünlerin sırası değişir; oturum içinde sabit kalır (kaydırırken, geri
     dönünce ve sayfa yüklendikçe liste oynamaz). Hem süzgeçsiz liste hem süzgeç dizini aynı sırayı kullanır. */
  const tkar = t => { let h = (TOHUM ^ 0x9e3779b9) >>> 0; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
  const PERM = { t: -1, m: new Map() };
  function katSira(anahtar, n) {            // dosyadaki n ürünün bu oturumdaki sırası (asıl sıra numaraları)
    if (PERM.t !== TOHUM) { PERM.t = TOHUM; PERM.m.clear(); }
    const k = anahtar + "|" + n, h = PERM.m.get(k); if (h) return h;
    const tk = tkar(anahtar), sira = Array.from({ length: n }, (_, i) => i), anah = sira.map(i => (Math.imul(i + 1, 2654435761) ^ tk) >>> 0);
    sira.sort((a, b) => anah[a] - anah[b]);
    PERM.m.set(k, sira); return sira;
  }
  function katKaynakSirasi() {
    const m = katIndex().m || {}, out = {};
    Object.keys(m).sort((a, b) => tkar(a) - tkar(b)).forEach(s2 => {
      if (!BRANDS[s2]) return;
      const kats = Object.keys(m[s2]).filter(k => PMAP[k] && m[s2][k]).sort((a, b) => tkar(s2 + "|" + a) - tkar(s2 + "|" + b));
      const par = [];
      kats.forEach(k => { for (let i = 1; i <= katParca(s2, k); i++) par.push([k, i]); });
      out[s2] = par;
    });
    return out;
  }
  function katAllRows(gerek) {
    const kaynak = katKaynakSirasi(), magazalar = Object.keys(kaynak);
    if (!magazalar.length) { KTUM = { imza: "", rows: [], bekleyen: 1 }; return KTUM.rows; }
    // Her mağazanın yüklü satırları: İLK EKSİK DOSYAYA KADAR. Boşluktan sonrası alınmaz, yoksa
    // eksik dosya gelince satırlar listenin ortasına girer ve sıra oynar.
    const dizi = {}, siradaki = {};
    magazalar.forEach(s2 => {
      const h = []; let eksik = null;
      for (const pk of kaynak[s2]) {
        const ad = katAd(s2, pk[0], pk[1]);
        if (KS[ad] === "bad") continue;                 // bozuk dosya kalıcı olarak atlanır
        const d = katVar(s2, pk[0], pk[1]);
        if (!d) { eksik = ad; break; }
        const tam = katPart(s2, pk[0], d);
        h.push(katSira(s2 + "|" + pk[0] + "|" + pk[1], tam.length).map(i => tam[i]).filter(x => !x.tuk));
      }
      dizi[s2] = h.length === 1 ? h[0] : [].concat.apply([], h);
      siradaki[s2] = eksik;
    });
    const imza = magazalar.map(s2 => dizi[s2].length).join(",") + "|" + gerek + "|" + TOHUM;
    if (KTUM.imza === imza) return KTUM.rows;
    // Hiç satırı olmayan mağazaların ilk dosyaları birlikte istenir: liste baştan karışık gelsin
    const bos = magazalar.filter(s2 => !dizi[s2].length && siradaki[s2]);
    if (bos.length) {
      bos.forEach(s2 => katLoad(siradaki[s2]));
      KTUM = { imza, rows: [], bekleyen: bos.length };
      return KTUM.rows;
    }
    const dip = {}; findsRaw().forEach(x => { dip[x.u] = x; });
    const ptr = {}; magazalar.forEach(s2 => { ptr[s2] = 0; });
    const rows = [], gor = new Set();
    let dur = false, istek = 0, bekleyen = 0;
    while (!dur && rows.length < gerek) {
      let eklendi = 0;
      for (const s2 of magazalar) {
        if (ptr[s2] < dizi[s2].length) {
          const x = dizi[s2][ptr[s2]++];
          if (!gor.has(x.u)) { gor.add(x.u); rows.push(dip[x.u] || x); eklendi++; }
          continue;
        }
        if (siradaki[s2]) {           // bu mağazanın sıradaki dosyası yok: sıra bozulmasın diye burada durulur
          bekleyen++;
          if (istek < 3) { istek++; katLoad(siradaki[s2]); }
          dur = true; break;
        }
        // mağazanın bütün dosyaları geldi ve tükendi: atlanır
      }
      if (!eklendi && !dur) break;    // bütün mağazalar bitti
    }
    KTUM = { imza, rows, bekleyen };
    return rows;
  }
  /* ===== Süzgeç dizini =====
     Süzgeç ya da sıralama açıkken katalogun tamamı gerekir; 220 dosyayı indirmek yerine sunucuda hazırlanan
     tek dosyalık dizin (yalnızca fiyat, cinsiyet, beden, marka, kategori) kullanılır. Sayım ve sıra dizinden
     KESİN olarak çıkar; kartlar için yalnızca görünen sayfadaki ürünlerin dosyaları istenir. */
  let SUZ = null, SUZ_T = -1, DIPMAP = { f: null, m: {} };
  const dipMap = () => { const f = findsRaw(); if (DIPMAP.f !== f) { const m = {}; f.forEach(x => { m[x.u] = x; }); DIPMAP = { f, m }; } return DIPMAP.m; };
  function suzRows() {        // dizi: hazır · null: yükleniyor · false: dizin yok ya da güvenilmez (eski yola dönülür)
    if (SUZ === false && KTAZE) katTazele();   // önceki tazeleme tutmadıysa 10 dakika sonra yeniden denenir
    if (SUZ === false || KS.suzgec === "bad") return false;
    const Z = window.KATSUZ;
    if (!Z) { katLoad("suzgec"); return KS.suzgec === "bad" ? false : null; }
    if (SUZ && SUZ_T === TOHUM) return SUZ;
    if (!window.KATINDEX) { katLoad("index"); return KS.index === "bad" ? false : null; }   // sıra katalog dizininden okunur; o gelmeden kurulursa liste boş kalırdı
    try {
      const dip = dipMap(), D = window.DEALS || [];
      const dkOK = Z.dk === String(window.PRODUCTS_SEEN_AT || "") + "|" + D.length;   // dip sırası yalnızca aynı veriyle güvenilir
      /* Satırlar, süzgeçsiz "Tüm ürünler" listesiyle AYNI sırada dizilir: her mağazanın dosyaları
         katKaynakSirasi sırasıyla, mağazalar dönüşümlü. Böylece süzgeç yalnızca ürün eler, sırayı
         değiştirmez; ilk sayfanın ürünleri de çoğunlukla zaten inmiş dosyalardan çıkar. */
      const gO = {}, kaynak = katKaynakSirasi(), magazalar = Object.keys(kaynak), dizi = {}; let ord = 0;
      magazalar.forEach(s2 => {
        const o = Z.m[s2], h = dizi[s2] = []; if (!o) return;
        const yer = {}; let bas = 0; o.p.forEach(e => { yer[e[0] + "|" + e[1]] = [bas, e[2]]; bas += e[2]; });
        kaynak[s2].forEach(pk => {
          const p = pk[0], part = pk[1], y = yer[p + "|" + part]; ord++;
          if (!y) return;
          for (const i of katSira(s2 + "|" + p + "|" + part, y[1])) {
            const a = o.r[y[0] + i];
            if (dkOK && a[5] != null && a[5] >= 0) { const dx = D[a[5]] && dip[D[a[5]].u]; if (dx) { dx.at = a[6] || 0; if (!dx.rk && a[7]) dx.rk = a[7]; h.push(dx); continue; } }
            const gk = a[2] || "", g = gO[gk] || (gO[gk] = gk.split("").map(c => KATG[c]).filter(Boolean));
            const x = { s: s2, b: o.b[a[4]] || BRANDS[s2].name, p, now: a[9] || a[0], old: a[1] || a[0], g, sz: a[3] ? a[3].split("|") : [], kat: 1, hafif: 1, at: a[6] || 0, rk: a[7] || 0, md: a[8] || "", _k: s2, _p: part, _i: i, _n: ord, _r: y[0] + i };
            x.eff = x.now; x.ref = x.old; x.pct = x.old > x.now ? Math.round((1 - x.now / x.old) * 100) : 0;
            bedenAyikla(x);
            if (x.sz.length) { x.szt = szTok(x); yasKoy(x); }
            h.push(x);
          }
        });
      });
      const rows = [], ptr = {}; magazalar.forEach(s2 => { ptr[s2] = 0; });
      for (let eklendi = 1; eklendi;) { eklendi = 0; for (const s2 of magazalar) if (ptr[s2] < dizi[s2].length) { rows.push(dizi[s2][ptr[s2]++]); eklendi++; } }
      SUZ = rows; SUZ_T = TOHUM;
    } catch (e) { SUZ = false; return false; }
    return SUZ;
  }
  /* Arama metinleri (data/katalog/adlar.js): yazıyla aramada 222 katalog dosyası yerine tek dosya iner.
     Satırlar süzgeç dizininin satırlarıyla aynı sırada; imza (mağaza başına satır sayısı) tutmazsa kullanılmaz
     ve arama eski yoldan (bütün katalog) yapılır. Dönüş: true hazır · null yükleniyor · false kullanılamaz. */
  let ADLAR = null;
  function adlarDurum() {
    if (ADLAR !== null) return ADLAR;
    if (KS.adlar === "bad") return (ADLAR = false);
    const A = window.KATAD, Z = window.KATSUZ;
    if (!A || !Z) { katLoad("adlar"); return KS.adlar === "bad" ? (ADLAR = false) : null; }
    const imza = Object.keys(Z.m).sort().map(s2 => s2 + ":" + Z.m[s2].r.length).join(",");
    return (ADLAR = A.imza === imza);
  }
  /* Renk: ürünlerdeki rk alanı bir bit maskesidir (tools/renk.js; feed'in renk alanından, yoksa ürün adından).
     Palet veriyle birlikte gelir (products.js → RENKLER, süzgeç dizini → KATSUZ.rk); sıra veride ne ise odur. */
  const renkPalet = () => window.RENKLER || (window.KATSUZ && window.KATSUZ.rk) || [];
  const renkMaske = l => { const P = renkPalet(); let m = 0; (l || []).forEach(v => { const i = P.findIndex(e => e[0] === v); if (i >= 0) m |= 1 << i; }); return m; };
  /* Alt tür (Saat, Kolye, Sneaker, Şort…): yalnızca tek kategori seçiliyken ve dizin hazırken kullanılır.
     Türü dizin belirler (ürün adında açıkça yazıyorsa); istemci tahmin yürütmez. */
  const altListe = F => (F.u.length === 1 && window.KATSUZ && (window.KATSUZ.t || {})[F.u[0]]) || null;
  const altKod = F => { const l = F.t && altListe(F); if (!l) return 0; const i = l.findIndex(e => e[0] === F.t); return i < 0 ? 0 : i + 1; };
  /* Dizindeki hafif satırın tam kaydı (ad, adres, görsel). Dosyası yoksa istenir ve null döner;
     dosya bozuksa false döner (kart hiç gösterilmez). Dizin ile dosya uyuşmuyorsa dizin bırakılır:
     yanlış ürünü göstermektense eski (yavaş ama kesin) yola dönülür. */
  function katCoz(x) {
    if (!x || !x.hafif) return x && ANL[x.u] && (ANL[x.u].yok || ANL[x.u].stok === false) && anlOf(x) ? false : x;   // liste indikten sonra mağazada tükendiği görüldü
    const ad = katAd(x._k, x.p, x._p), d = katVar(x._k, x.p, x._p);
    if (!d) { if (KS[ad] === "bad") return false; katLoad(ad); return null; }
    const tam = katPart(x._k, x.p, d)[x._i];
    if (!tam || tam.kf !== x.now) {   // kf: katalogdaki fiyat; now, sepette geçerli fiyatta etiket ve mağazadan okunan yeni fiyatla değişir
      if (!katTazele()) SUZ = false; setTimeout(soft, 0); return null;
    }
    if (tam.tuk) return false;   // mağazada tükendi: kart gösterilmez
    return dipMap()[tam.u] || tam;
  }
  const ISK_KART = '<div class="isk-k" aria-hidden="true"><span class="isk-im"></span><span class="isk-s"></span><span class="isk-s kisa"></span></div>';
  /* Katalog listesinin kaynağı: ana liste ve kategori sayfası ortak kullanır.
     tekKat: dizin kullanılamazsa yalnızca o kategorinin dosyaları (tamamı) yüklenir. */
  function katKaynakKur(tekKat) {
    FCTX.katTum = true; FCTX.tekKat = tekKat || "";
    FCTX.src = () => {
      FCTX.yukleniyor = false;
      if (FCTX.sheetDizin) { const r = suzRows(); if (r) return r; }                                                        // Filtrele sayfası sayımı
      else if (FCTX.dizin) {
        const r = suzRows(), a = r && FCTX.metin ? adlarDurum() : true;
        if (r && a) return r;
        if (r === null || (r && a === null)) { FCTX.yukleniyor = true; return []; }
      }   // false: dizin ya da arama metinleri yok, eski yol
      if (FCTX.store) { const r = katMagRows(FCTX.store); if (!r) FCTX.yukleniyor = true; return r || []; }   // mağaza sayfası: yalnızca o mağazanın dosyaları
      return FCTX.tekKat ? katCatRows(FCTX.tekKat, true) : katAllRows(FCTX.gerek || 120);
    };
  }
  const katIndex = () => { if (!window.KATINDEX) katLoad("index"); return window.KATINDEX || { m: {}, k: {}, at: {} }; };
  // Kategori kaç parçaya bölünmüş. Dizinde hiç ürünü olmayan kategorinin dosyası yoktur (0): istenirse kayıtlı favori gizli.js'e bakılmadan "listede yok" oluyordu
  const katParca = (s2, p) => { const I = katIndex(); return ((I.k || {})[s2] || {})[p] || (window.KATINDEX && I.m && Object.keys(I.m).length && !((I.m[s2] || {})[p] > 0) ? 0 : 1); };
  const katAd = (s2, p, i) => s2 + "-" + p + (i > 1 ? "-" + i : "");               // dosya adı
  const katVar = (s2, p, i) => (window.KATALOG || {})[s2 + "|" + p + (i > 1 ? "|" + i : "")];
  /* Gereken parçaları sırayla yükler. n = en az kaç ürün gerektiği (0 = hepsi).
     Döner: istenen kadarı hazırsa true. Bir çağrıda yalnızca bir parça istenir; yüklenince sayfa kendini tazeler. */
  function katNeed(s2, p, n) {
    const toplam = katParca(s2, p);
    let kac = 0;
    for (let i = 1; i <= toplam; i++) {
      const d = katVar(s2, p, i);
      if (!d) return katLoad(katAd(s2, p, i)) ? katNeed(s2, p, n) : false;
      kac += d.r.length;
      if (n && kac >= n) return true;
    }
    return true;
  }
  // Bu kategorinin bütün parçaları yüklü mü (süzgeç ve sıralama tam listede doğru çalışsın diye)
  const katTam = (s2, p) => { for (let i = 1; i <= katParca(s2, p); i++) if (!katVar(s2, p, i)) return false; return true; };
  const katYukleniyor = (s2, p) => { for (let i = 1; i <= katParca(s2, p); i++) { const ad = katAd(s2, p, i); if (!katVar(s2, p, i)) return KS[ad] !== "bad"; } return false; };
  const katCats = s2 => Object.entries((katIndex().m || {})[s2] || {}).filter(x => PMAP[x[0]]).map(x => [x[0], katTekil(s2, x[0])]).sort((a, b) => b[1] - a[1]);
  const katTotal = s2 => katCats(s2).reduce((n, x) => n + x[1], 0);
  /* Kategoride ürün var mı. Ürünü kalmayan kategori (Tesettür) hiçbir yerde önerilmez, ürün gelince kendiliğinden döner.
     Dizin henüz inmediyse bilinmez: var sayılır. */
  const katDolu = p => { const m = Object.values(katIndex().m || {}); return !m.length || m.some(o => o[p] > 0) || findsRaw().some(x => x.p === p); };
  const KATG = { k: "kadin", e: "erkek", c: "cocuk" };
  // Yüklü parçaların ürünleri (ucuzdan pahalıya sıralı); eksik parçanın yerinde durulur, atlanmaz
  function katRows(s2, p) {
    const h = [];
    for (let i = 1; i <= katParca(s2, p); i++) { const d = katVar(s2, p, i); if (!d) break; h.push(katPart(s2, p, d)); }
    const l = h.length === 1 ? h[0] : [].concat.apply([], h);
    return l.some(x => x.tuk) ? l.filter(x => !x.tuk) : l;   // mağazada tükendiği görülen ürün listelenmez
  }
  function katPart(s2, p, d) {
    if (!d._x) d._x = d.r.map(a => {
      const u = d.ub + a[3];
      const x = { s: s2, b: a[7] || BRANDS[s2].name, n: a[0], now: a[1], kf: a[1], old: a[2] || a[1], p,
        g: String(a[5] || "").split("").map(c => KATG[c]).filter(Boolean), u, img: a[4] && IMG_OK[s2] ? d.ib + a[4] : "",
        sz: (a[6] || []).slice(), aff: a[8] ? d.ab + a[8] : "", seen: String(d.at || "").slice(0, 10), kat: 1, md: a[10] || "", rs: a[11] || 0, et: a[12] || 0 };
      anlUygula(etiketli(x)); anlTutar(x);
      x.id = pidOf(u);
      bedenAyikla(x);
      if (x.sz.length) { x.szt = szTok(x); yasKoy(x); }
      KBYID[x.id] = x;
      return x;
    });
    return d._x;
  }
  // Sepete eklenen katalog ürününün küçük kopyası saklanır: dosya yüklenmemişken de sepette görünsün
  function katNot(x, zorla) {
    if (!x || (!x.kat && !zorla)) return;
    katSnap[x.u] = { s: x.s, b: x.b, n: x.n, now: x.kat ? x.eff : x.now, old: x.old, p: x.p, g: x.g, img: x.img || "", sz: x.sz || [], aff: x.aff || "", seen: x.seen, kat: 1 };
    const ks = Object.keys(katSnap); if (ks.length > 120) delete katSnap[ks[0]];
    save("ir-katsnap", katSnap);
  }
  // Kopyası duran ürünün GÜNCEL hâli: katalog dosyası yüklenir, ürün hâlâ oradaysa canlı kayıt döner (kopyadaki fiyat gösterilmez)
  function katCanli(u) {
    const v = katSnap[u];
    if (v && v.p && BRANDS[v.s]) { if (!katNeed(v.s, v.p, 0)) return null; katRows(v.s, v.p); const x = KBYID[pidOf(u)]; if (x) return x.tuk ? null : x; }
    return gizliBul(u) || null;
  }
  const katBekliyor = u => { const v = katSnap[u]; return (!!v && !!v.p && katYukleniyor(v.s, v.p)) || gizliBul(u) === undefined; };
  /* Aynı ürünün daha ucuzu başka mağazadaysa ürün hiçbir listede görünmez (tools/feed/ayni.js). Favoride, sepette, kombinde ya da
     paylaşılan bağlantıda duruyorsa kendi mağazasının güncel fiyatı ve stoğuyla çalışmayı sürdürür: kaydı gizli.js'ten okunur.
     Dosya yalnızca bir ürün listelerde bulunamayınca iner. Döner: ürün, null (yok) ya da undefined (iniyor). */
  let GZM = { f: null, m: null };
  function gizliMap() {
    if (!window.KATINDEX) { katIndex(); return KS.index === "bad" ? null : undefined; }
    if (!window.KATINDEX.gz) return null;
    if (!window.KATGIZLI) { katLoad("gizli"); return KS.gizli === "bad" ? null : undefined; }
    if (GZM.f !== window.KATGIZLI) {
      const m = {}; Object.entries(window.KATGIZLI).forEach(([k, d]) => { const [s2, p] = k.split("|"); if (BRANDS[s2] && PMAP[p]) katPart(s2, p, d).forEach(x => { m[x.u] = x; }); });
      GZM = { f: window.KATGIZLI, m };
    }
    return GZM.m;
  }
  function gizliBul(u) { const m = gizliMap(); return m ? m[u] || null : m; }
  function gizliId(id) { const m = gizliMap(); return m ? KBYID[id] || null : m; }
  // Ürünün dosyası internet yüzünden inmediyse bilinmez: "listede yok" ya da "stokta yok" denmez, favoriden temizlenmez
  const katBilinmez = u => { const v = katSnap[u]; if (KS.index === "bad" || KS.gizli === "bad") return true; if (!v || !v.p) return false; for (let i = 1; i <= katParca(v.s, v.p); i++) if (KS[katAd(v.s, v.p, i)] === "bad") return true; return false; };
  const katSnapRow = u => { const v = katSnap[u]; if (!v) return null; const x = Object.assign({ u }, v); if (x.sz) x.sz = x.sz.slice(); anlUygula(x); anlTutar(x); x.id = pidOf(u); return bedenAyikla(x); };

  /* Fiyat takibi kutusu: yalnızca Dipbu'nun kendi ölçümleri yazılır, mağazanın iddiası değil. */
  function takipKutu(x) {
    if (!(x.tk >= 0)) return "";
    const r = [], gun = d => d === 0 ? "bugün" : d + " gün önce";
    // 1) İndirimin kaynağı: kendi ölçümümüz mü, mağazanın beyanı mı
    if (x.ger) {
      const once = x.onc > x.eff ? x.onc : x.r30;
      r.push('<li class="onayli">' + I.dmark + "<span><b>Fiyatı düştü</b>" +
        (once > x.eff ? ": " + tlx(once) + " → <b>" + tlx(x.eff) + "</b>" : "") +
        (x.dd >= 0 ? " · " + gun(x.dd) : "") + '<small>Dipbu kendi ölçümüyle doğruladı.</small></span></li>');
    } else if (x.old > x.eff) {
      r.push("<li><b>Mağaza indirimi.</b> Eski fiyat mağazanın beyanıdır, Dipbu doğrulamadı.</li>");
    }
    // 2) Takip süresi + en düşük fiyat tek satırda (en düşük = kayıtlar ve güncel fiyatın en küçüğü)
    if (x.tk >= 1) {
      const enAz = Math.min(x.eff, x.dip > 0 ? x.dip : Infinity, x.r30 > 0 ? x.r30 : Infinity);
      r.push("<li><b>" + x.tk + " gündür</b> takipte · " + (x.eff <= enAz + 0.005 ? "şu anki fiyat <b>en düşüğü</b>" : "en düşük: <b>" + tlx(enAz) + "</b>") + "</li>");
    }
    // 3) Onay satırında yazılmadıysa düşüş/sabitlik/artış
    if (!x.ger && x.dd >= 0 && x.onc > x.now) r.push("<li>" + (x.dd === 0 ? "Bugün" : x.dd + " gün önce") + " " + tlx(x.onc) + " → " + tlx(x.now) + " düştü.</li>");
    else if (x.sbt >= 7) r.push("<li>Fiyat " + x.sbt + " gündür aynı.</li>");
    if (x.zam) r.push("<li>Son 30 günde fiyat artışı oldu.</li>");
    return r.length ? '<div class="it-track"><h3>Fiyat takibi</h3><ul>' + r.join("") + "</ul></div>" : "";
  }
  /* Stok uyarısı. Mağaza feed'lerinde adet bilgisi YOK (stokta var/yok dışında veri gelmiyor), bu yüzden
     "son 2 adet" gibi bir sayı yazılamaz — uyduramayız. Yazabildiğimiz tek gerçek: stokta kaç beden kaldığı.
     x.q (adet) ileride bir mağaza adet verirse yine kullanılır. */
  /* "Son beden" rozeti KALDIRILDI (16 Ara 2026): feed bazı bedenleri hiç vermiyor (Koton 6SAK00197MM999: feed'de
     yalnızca 38 var, mağazada 36-38-40 stokta). Tek bedeni görmemiz "son beden" demek değil; doğrulayamadığımız şey yazılmaz. */
  function sonBeden(x) {
    if (x.q) return '<span class="plow">Son ' + x.q + " adet</span>";
    return "";
    if (!x.sz || x.sz.length !== 1 || !x.szt || szGroup(x) === "a" && x.sz[0] === "STD") return "";
    if (x.sz[0] === "STD" || x.sz[0] === "TEK EBAT") return "";
    return '<span class="plow">Son beden: ' + esc(x.sz[0]) + "</span>";
  }
  /* Fotoğrafın sol altındaki rozetler tek bir sütunda durur (onay üstte, stok altta): ayrı ayrı
     konumlandırıldıklarında aynı köşeye denk gelip üst üste biniyorlardı. */
  // Kullanıcının öğrenilmiş bedenlerinden bu üründe stokta olan ilki
  function benimBeden(x) {
    if (!x || !x.sz || !x.sz.length) return "";
    const gr = szGroup(x);
    const m = tasteSizes().filter(t => t.slice(0, 2) === gr + ":").map(t => szYaz(t.slice(2), gr));
    for (const t of m) { const v = x.sz.find(v => szYaz(v, gr) === t); if (v) return v; }   // en sık seçtiği önce; ürünün kendi yazımıyla döner
    return "";
  }
  function rozetler(x) {
    const a = verBadge(x), b = sonBeden(x);
    return a || b ? '<span class="pbadges">' + a + b + "</span>" : "";
  }
  // Doğrulama rozeti (tek kaynak): dip fiyat > Dipbu onaylı > yeni düştü
  function verBadge(x) {
    return x.dipmi ? '<span class="pver dip">Dip fiyat</span>'
      : x.ger ? '<span class="pver onay">' + I.dmark + "Dipbu onaylı</span>"
      : x.dd >= 0 && x.dd <= 3 ? '<span class="pver yeni">' + (x.dd === 0 ? "Bugün düştü" : "Yeni düştü") + "</span>" : "";
  }
  /* Bir mağazanın detay dosyası geldiğinde o mağazanın görünen kartlarına fotoğraf galerisi eklenir.
     Yalnızca ilgili kartın fotoğraf kutusu değişir; liste yeniden çizilmez, ekran titremez. */
  /* iPhone'da kart galerisi: kart bir bağlantı olduğu için yatay kaydırma dokunuşu bazen tıklama sayılıyor.
     Kaydırma olduysa o dokunuşun tıklaması yutulur, ürün yanlışlıkla açılmaz. */
  /* Galeri parmakla sürüklenir. Tarayıcının kendi yan kaydırmasına güvenilmiyor: iPhone uygulamasındaki
     görünümde (WKWebView) bağlantı içindeki yan kaydırıcı parmağa yanıt vermiyordu. Yatay hareket
     anlaşıldığı anda kaydırma elle yapılır, dikey hareketse sayfaya bırakılır. */
  /* Mobil tarayıcıda da aynı yol: iPhone'daki bütün tarayıcılar (Safari, Chrome) WebKit'tir ve bağlantı içindeki yan
     kaydırıcı orada da parmağa yanıt vermiyordu (17 Aralık 2026 bildirimi). Fare kullanan cihazda dokunuş olayı gelmez. */
  function galeriDokunus(gal, a) {
    let x0 = 0, y0 = 0, s0 = 0, yon = 0, kaydi = false;   // yon: 0 belirsiz, 1 yatay, 2 dikey
    let sx = 0, st = 0, hiz = 0;                         // son hareketin hızı (px/ms)
    /* cok: bu dokunuşa ikinci parmak karıştı (yakınlaştırma). Bütün parmaklar kalkana kadar sürükleme sayılmaz;
       eskiden parmaklardan biri önce kalkınca kalan parmak, ilk parmağın başlangıcına göre "sürükleme" sayılıp
       sonraki fotoğrafa geçiriyordu. */
    let cok = false;
    gal.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) { cok = true; return; }
      cok = false;
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; s0 = gal.scrollLeft; yon = 0; kaydi = false;
      if (NATIVE && NP.DipbuGeri && stack.length > 1 && x0 < 20) yon = 2;   // sol kenar: kenardan kaydırarak geri (aşağıda); galeri dokunuşu tutarsa hızlı fiske çalışmıyordu
      sx = t.clientX; st = performance.now(); hiz = 0;
    }, { passive: true });
    gal.addEventListener("touchmove", e => {
      if (cok || yon === 2 || e.touches.length !== 1) return;
      const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (!yon) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return; yon = Math.abs(dx) > Math.abs(dy) ? 1 : 2; }
      if (yon !== 1) return;
      e.preventDefault();                       // sayfa dikey kaymasın, kaydırmayı biz yapıyoruz
      kaydi = true;
      gal.style.scrollSnapType = "none";        // sürüklerken oturtma karışmasın, bırakınca biz oturtuyoruz
      const en = gal.scrollWidth - gal.clientWidth;
      gal.scrollLeft = Math.max(0, Math.min(en, s0 - dx));
      const simdi = performance.now(), gecen = simdi - st;
      if (gecen > 8) { hiz = (t.clientX - sx) / gecen; sx = t.clientX; st = simdi; }
    }, { passive: false });
    const son = e => {
      if (e && e.touches && e.touches.length) return;      // hâlâ ekranda parmak var: dokunuş bitmedi
      if (cok) { cok = false; if (yon === 1) kaydir(Math.round(s0 / Math.max(1, gal.clientWidth)) * Math.max(1, gal.clientWidth)); yon = 0; return; }   // yakınlaştırma: başladığı fotoğrafta kalır
      if (yon === 1) {
        /* Hassas geçiş: sonuna kadar itmeye gerek yok. Genişliğin %12'si kadar bir itiş ya da
           hızlıca bir fiske bir sonraki fotoğrafa geçirir. */
        const w = Math.max(1, gal.clientWidth), son2 = gal.children.length - 1;
        const bas = Math.round(s0 / w), ilerleme = gal.scrollLeft - s0;
        const esik = Math.min(38, w * 0.12), fiske = Math.abs(hiz) > 0.25;
        let n = bas;
        if (ilerleme > esik || (fiske && hiz < 0 && ilerleme > 4)) n = bas + 1;
        else if (ilerleme < -esik || (fiske && hiz > 0 && ilerleme < -4)) n = bas - 1;
        kaydir(Math.max(0, Math.min(son2, n)) * w);
      }
      yon = 0;
    };
    /* Oturtma elle canlandırılır: tarayıcının yumuşak kaydırması uygulama içi görünümde ya hiç
       çalışmıyor ya da takılıyordu. */
    let tween = 0;
    function kaydir(hedef) {
      cancelAnimationFrame(tween);
      const bas = gal.scrollLeft, fark = hedef - bas, t0 = performance.now(), sure = 220;
      if (!fark) { gal.style.scrollSnapType = ""; return; }
      const adim = t => {
        const o = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - o, 3);
        gal.scrollLeft = bas + fark * e;
        if (o < 1) tween = requestAnimationFrame(adim); else gal.style.scrollSnapType = "";
      };
      tween = requestAnimationFrame(adim);
    }
    gal.addEventListener("touchend", son, { passive: true });
    gal.addEventListener("touchcancel", son, { passive: true });
    if (a) a.addEventListener("click", e => { if (kaydi) { e.preventDefault(); e.stopPropagation(); kaydi = false; } }, true);
  }
  /* Listedeki hazır galerilere davranış bağlanır: nokta göstergesi, sürükleme, fotoğrafların dokununca inmesi.
     Hem tam çizimde hem listenin yerinde yenilendiği durumda ("Daha fazla göster", süzgeç) çağrılır;
     eskiden ikincisinde bağlanmıyor, yeni gelen kartların galerisi tepkisiz kalıyordu. */
  function galeriBagla(kok) {
    kok.querySelectorAll(".cgal").forEach(g => {
      if (g._b) return; g._b = 1;
      g.addEventListener("scroll", () => {
        const n = Math.round(g.scrollLeft / Math.max(1, g.clientWidth));
        g.parentNode.querySelectorAll(".cdots i").forEach((e, i) => e.classList.toggle("on", i === n));
      }, { passive: true });
      galeriDokunus(g, g.closest("a")); galeriTembel(g);
    });
  }
  // Galerinin bekleyen fotoğrafları ilk dokunuşta ya da fare üstüne gelince indirilir
  function galeriTembel(gal) {
    if (!gal.querySelector("img[data-src]")) return;
    const yukle = () => { gal.querySelectorAll("img[data-src]").forEach(im => { im.src = im.dataset.src; im.removeAttribute("data-src"); }); };
    gal.addEventListener("touchstart", yukle, { passive: true, once: true });
    gal.addEventListener("pointerenter", yukle, { once: true });
  }
  // Adresinden ürün: kimlik dizininden bulunur (bütün listeyi her kart için baştan taramak telefonu saniyelerce kilitliyordu)
  function urunU(u) {
    const id = pidOf(u), a = FBYID[id], b = KBYID[id];
    if (a && a.u === u) return a; if (b && b.u === u) return b;
    return a || b ? (FINDS || []).find(y => y.u === u) || Object.values(KBYID).find(y => y.u === u) || null : null;   // aynı kimliğe düşen iki adres
  }
  function kartGaleri(s) {
    document.querySelectorAll('#app .pcard[data-s="' + s.replace(/"/g, "") + '"]').forEach(a => {
      const kutu = a.querySelector(".pimg"); if (!kutu || kutu.classList.contains("gal")) return;
      const x = urunU(a.dataset.pu);
      if (!x || !IMG_OK[x.s]) return;                            // fotoğraf izni olmayan mağazada galeri de yok
      const D = detailOf(x); const ims = D && D.im && D.im.length > 1 ? D.im.slice(0, 5) : null; if (!ims) return;
      const eski = kutu.querySelector("img:not(.lg-img)");
      const gal = document.createElement("span"); gal.className = "cgal";
      /* Ekrandaki fotoğraf SİLİNMEZ, galerinin ilk karesine taşınır: silip yeniden oluşturmak
         kısa bir boşluk bırakıyor ve arkadaki mağaza logosu görünüyordu. */
      let kalan = ims;
      if (eski) { const su = eski.getAttribute("src"); gal.appendChild(eski); kalan = ims.filter(u => u !== su).slice(0, 4); }
      kalan.forEach(u => {
        const im = document.createElement("img");
        im.loading = "lazy"; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.alt = "";
        im.onerror = () => { const i = [...gal.children].indexOf(im); im.remove(); const d = nok.querySelectorAll("i"); if (d[i]) d[i].remove(); };
        im.dataset.src = kucukGorsel(u); gal.appendChild(im);
      });
      /* Galerinin diğer fotoğrafları kart ekrana gelince DEĞİL, kullanıcı o karta dokununca (ya da fareyle
         üstüne gelince) indirilir. Eskiden görünen her kart 5 fotoğraf indiriyordu (tarayıcı yandaki
         fotoğrafları "yakın" sayıyor); yavaş bağlantıda listenin ve verinin önünü kesen buydu. */
      galeriTembel(gal);
      const nok = document.createElement("span"); nok.className = "cdots";
      nok.innerHTML = gal.children.length > 1 ? [...gal.children].map((u, i) => "<i" + (i ? "" : ' class="on"') + "></i>").join("") : "";
      if (gal.children.length < 2) return;
      kutu.appendChild(gal); kutu.appendChild(nok); kutu.classList.add("gal");
      gal.addEventListener("scroll", () => {
        const n = Math.round(gal.scrollLeft / Math.max(1, gal.clientWidth));
        nok.querySelectorAll("i").forEach((e, i) => e.classList.toggle("on", i === n));
      }, { passive: true });
      galeriDokunus(gal, a); gal._b = 1;
    });
  }
  /* Liste görselleri küçük boy istenir: kartta 170 piksel yer kaplayan fotoğrafı 1080 piksel indirmek
     listeyi yavaşlatıyordu. Yalnızca gerçekten küçük boy verdiği denenmiş adresler dönüştürülür;
     diğerleri (akinon, hatemoglu) olduğu gibi kalır. Ürün sayfasında tam çözünürlük kullanılır. */
  const KUCUK_W = 400;
  function kucukGorsel(u) {
    if (!u) return u;
    try {
      const a = new URL(u);
      if (/\.mncdn\.com$/.test(a.host)) {
        const yol = a.pathname.replace(/^\/mnresize\/\d+\/\d+\//, "/");
        return a.origin + "/mnresize/" + KUCUK_W + "/" + Math.round(KUCUK_W * 1.3) + yol + a.search;
      }
      if (a.host === "cdn.shopify.com") { a.searchParams.set("width", String(KUCUK_W)); return a.toString(); }
      if (a.host === "images.puma.com") return u.replace(/\/w\/\d+\/h\/\d+\//, "/w/" + KUCUK_W + "/h/" + KUCUK_W + "/");
    } catch (e) {}
    return u;
  }
  function findCard(x, selSize) {   // görsel mağazanın kendi sunucusundan yüklenir; yüklenemezse mağaza logosu kalır
    const D = IMG_OK[x.s] ? detailOf(x) : null, ims = D && D.im && D.im.length > 1 ? D.im.slice(0, 5) : null;
    return '<a class="pcard" data-s="' + esc(x.s) + '" ' + findAttrs(x) + '><span class="pimg' + (ims ? " gal" : "") + '">' + logoOpen(x.s, " lg") + "</span>" +
      (ims
        ? '<span class="cgal">' + ims.map((u, i) => "<img " + (i ? "data-src" : "src") + '="' + esc(kucukGorsel(u)) + '" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">').join("") + "</span>" +   // diğer fotoğraflar dokununca iner (galeriTembel)
          '<span class="cdots">' + ims.map((u, i) => '<i' + (i ? "" : ' class="on"') + "></i>").join("") + "</span>"
        : x.img ? '<img src="' + esc(kucukGorsel(x.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
      (x.pct > 0 ? '<span class="pct fig">' + fig("%" + x.pct) + "</span>" : "") +
      '<button class="plike' + (likes.has(x.u) ? " on" : "") + '" data-like="' + esc(x.u) + '" aria-pressed="' + likes.has(x.u) + '" aria-label="' + (likes.has(x.u) ? "Favorilerden çıkar" : "Favorilere ekle") + '">' + I.heart + "</button></span>" + rozetler(x) + '<span class="pb"><span class="nm">' + esc(x.b) + "</span>" + viaTxt(x) + '</span><span class="pn">' + esc(x.n) + "</span>" + (x.rs > 1 ? '<span class="prs">' + x.rs + " renk</span>" : "") +
      (x.eff < x.now
        ? '<span class="p-price">' + ((x.ref || x.old) > x.now ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + '<span class="pl">' + tlx(x.now) + '</span></span><span class="pbk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></span>"
        : '<span class="p-price">' + ((x.ref || x.old) > x.eff ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + "<b>" + tlx(x.eff) + "</b></span>") + "</a>";
  }
  // Mağazada stokta görülen bedenler; seçili bedenler koyu ve önde gösterilir
  function szRow(x, sels, hepsi) {
    if (!x.sz || !x.sz.length) return "";
    const gr = szGroup(x), on = new Set((sels || []).filter(t => t.slice(0, 2) === gr + ":").map(t => szYaz(t.slice(2), gr)));
    if (!hepsi) {   // ızgara kartı: yalnızca kullanıcının bedeni varsa
      const biri = tasteSizes().filter(t => t.slice(0, 2) === gr + ":").map(t => szYaz(t.slice(2), gr)), benim = x.sz.filter(v => biri.includes(szYaz(v, gr)));
      if (!benim.length) return "";
      return '<span class="psz mine" aria-label="Senin bedenin stokta">' + benim.slice(0, 4).map(v => "<i class=\"on\">" + esc(v) + "</i>").join("") + "</span>";
    }
    let a = sortSizes(x.sz); const MAX = 6;
    if (on.size) a = a.filter(v => on.has(szYaz(v, gr))).concat(a.filter(v => !on.has(szYaz(v, gr))));
    const show = a.length > MAX ? a.slice(0, MAX - 1) : a;
    return '<span class="psz" aria-label="Stoktaki bedenler: ' + esc(sortSizes(x.sz).join(", ")) + '">' + show.map(v => "<i" + (on.has(szYaz(v, gr)) ? ' class="on"' : "") + ">" + esc(v) + "</i>").join("") + (a.length > show.length ? "<i class=\"more\">+" + (a.length - show.length) + "</i>" : "") + "</span>";
  }
  // Doğrulanmış birleşik öneri yoksa ana sayfadaki büyük alan günün en yüksek indirimli ürününü gösterir
  function findHero(x) {
    return '<a class="hero" ' + findAttrs(x) + '><span class="hero-k">Dipbu\'da buldum: günün fırsatı</span>' +
      '<span class="hero-top"><span class="hero-fig fig">' + fig("%" + x.pct) + '</span><span class="hero-x"><s>' + tlx(x.old) + "</s><b>" + tlx(x.eff) + "</b></span></span>" +
      '<span class="hero-b">' + logoOpen(x.s, " sm") + "</span><b>" + esc(x.b) + '</b></span><span class="hero-t">' + esc(x.n) + (x.eff < x.now ? " (sepette " + tlx(x.eff) + ", sitede " + tlx(x.now) + ")" : "") + "</span></a>";
  }
  /* Süzgeçler adreste tutulur: k kimin için, y yaş, u kategori, b beden, m marka (çoklu olanlar ~ ile ayrılır), i en az indirim, f en çok fiyat, s sıralama, q arama */
  const FSEP = "~", F_SORT = [["", "Önerilen", "En iyi indirimler önce"], ["yeni", "Son düşenler", "Dipbu onaylı düşüşler, en yenisi önce"], ["indirim", "En yüksek indirim"], ["ucuz", "En düşük fiyat"], ["pahali", "En yüksek fiyat"]];
  /* Önerilen sıra: her mağazanın en yüksek indirimlileri sırayla gelir, mağaza içinde de kategoriler dönüşümlüdür.
     Böylece indirim oranı en yüksek tek mağaza listenin başını doldurmaz; her turda her mağazanın o anki en iyisi görünür. */
  const turn = (items, key) => { const by = new Map(); items.forEach(x => { const k = key(x); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
    const qs = [...by.values()], out = []; for (let i = 0; out.length < items.length; i++) qs.forEach(q => { if (q[i]) out.push(q[i]); }); return out; };
  /* Oturum tohumu: her uygulama açılışında (ve "yenile" çekilişinde) değişir. Puanı yakın ürünler
     arasındaki sırayı değiştirir; aynı ürünler hep aynı yerde durmaz, sıralamanın mantığı bozulmaz. */
  let TOHUM = Math.floor(Math.random() * 1e9);
  const rastgele = x => {                   // ürüne ve oturuma bağlı, 0–1 arası sabit bir sayı
    let h = TOHUM;
    if (x.hafif) { h = (h ^ Math.imul(x._n * 4099 + x._i + 1, 2654435761)) >>> 0; return (h % 10007) / 10007; }   // dizin satırında adres yok
    const u = x.u || "";
    for (let i = 0; i < u.length; i++) { h = (h * 31 + u.charCodeAt(i)) >>> 0; }
    return (h % 10007) / 10007;
  };
  const KUSAK = 12;                         // bu kadar puanlık aralıklar aynı kalitede sayılır
  /* Önerilen sıranın saklı hâli. Anahtar: süzgeç + liste bağlamı + oturumun rastgelelik tohumu + liste boyu.
     Zevk puanı ve sepet oturum içinde değişse de sıra oynamaz (ürüne bakıp geri dönünce liste aynı kalmalı);
     yeni sıra "yenile" hareketinde ya da sonraki açılışta kurulur. */
  const RECO = new Map();
  let RECO_BAS = {};   // küçük listeyle açılan ana sayfada görülen sıra (cinsiyet → adresler): tam liste gelince kartlar yer değiştirmez
  function recoSakli(l, F) {
    const k = [TOHUM, FCTX.base, FCTX.store || "", FCTX.cat || "", FCTX.br || "", FCTX.src ? "k" : "d", F.k, F.y, F.u, F.t, F.b, F.m, F.r, F.i, F.f, F.d, F.z, F.q, l.length].join("|");
    const h = RECO.get(k);
    if (h && h.length === l.length) return h;
    let r = reco(l);
    if (akisMi(F)) {
      if (window.DIPBU_ILK) RECO_BAS[F.k] = r.map(x => x.u);
      else if (RECO_BAS[F.k]) { const m = new Map(l.map(x => [x.u, x])), bas = RECO_BAS[F.k].map(u => m.get(u)).filter(Boolean), v = new Set(bas); r = bas.concat(r.filter(x => !v.has(x))); }
    }
    if (RECO.size > 8) RECO.delete(RECO.keys().next().value);
    RECO.set(k, r);
    return r;
  }
  function reco(l) {
    const by = new Map(); l.forEach(x => { if (!by.has(x.s)) by.set(x.s, []); by.get(x.s).push(x); });
    /* Önce her ürüne puan: Dipbu puanı (gerçek düşüş) + zevk puanı (kullanıcının ilgisi). Mağaza içi sıra bu puana göredir;
       mağazalar yine dönüşümlü gelir ki tek mağaza ya da tek ilgi alanı listeyi kapatmasın (keşif payı kalır). */
    const zv = tasteScorer(), sm = cartStores(), puan = new Map(); l.forEach(x => puan.set(x, (x.pz || 0) + zv(x) + (sm.has(x.s) ? 8 : 0)));
    /* Sıra: önce puan kuşağı (kalite), kuşak içinde oturuma özel rastgele sıra. Böylece her açılışta
       ekranın tamamı değişir ama hep benzer kalitedeki ürünler üstte kalır. */
    /* Kuşak ve rastgele anahtar ÖNCEDEN hesaplanır. Eskiden ikisi de karşılaştırma işlevinin içinde
       duruyordu: 84 bin satırlık listede sıralama bunları milyonlarca kez yeniden hesaplıyor ve
       her çizimde bir saniyelik donma yapıyordu. */
    const kus = new Map(), rnd = new Map();
    l.forEach(x => { kus.set(x, Math.floor(puan.get(x) / KUSAK)); rnd.set(x, rastgele(x)); });
    const sirala = (a, b) => kus.get(b) - kus.get(a) || rnd.get(a) - rnd.get(b);
    const mixed = []; by.forEach(v => { v.sort(sirala); turn(v, x => x.p).forEach((x, i) => mixed.push([i, x])); });
    return mixed.sort((a, b) => a[0] - b[0] || sirala(a[1], b[1])).map(a => a[1]);
  }
  const fList = v => Array.isArray(v) ? v.slice() : (v ? String(v).split(FSEP).filter(Boolean) : []);
  // Ürün listesinin bağlamı: tüm ürünler (/dipbu), tek mağaza (/marka/x) ya da tek kategori (/urun/x). Süzgeçler hepsinde aynı çalışır.
  let FCTX = { base: "#/dipbu", store: "", cat: "", br: "", bolum: "" };
  /* Liste kapsamı Dipbu Home mu: ev kategorisinin sayfası, Dipbu Home sayfası (#/ev) ya da aranan şey bir ev ürünü
     ("nevresim", "yemek takımı"; kararı arama verir: qEtkin). Mağaza ve marka sayfası kapsam süzmez: o mağazanın bütün ürünleri. */
  function kapsamEv(F) {
    if (FCTX.cat) return EVK.has(FCTX.cat);
    if (F && F.q) { if (QSON.k === F.q + "|" + FCTX.base && QSON.ev !== null) return QSON.ev; const kat = qParse(F.q).kat; if (kat) return EVK.has(kat); }
    return FCTX.bolum === "ev";
  }
  // Ürün markasının adresteki adı (Nike → nike, Levi's → levis); tools/build-pages.js içindeki bslug ile aynı olmalı
  const bslug = s => norm(s).replace(/&/g, " ve ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const inCtx = x => (!FCTX.store || x.s === FCTX.store) && (!FCTX.cat || x.p === FCTX.cat) && (!FCTX.br || bslug(x.b) === FCTX.br);
  /* ===== Doğal dille arama: "500 tl altı siyah erkek mont L beden" yazılınca fiyat, cinsiyet, beden, indirim ve sıralama
     süzgece çevrilir; kalan kelimeler ürünün adında, markasında ve mağazanın ürün adresinde aranır. Sunucu yok: cihazda çalışır.
     Anlaşılan her şart listenin üstünde yazılır; anlaşılmayan hiçbir şey sessizce yok sayılmaz, kelime olarak aranır. ===== */
  const QC = {}, Q_STOP = new Set("tl lira fiyat fiyati fiyatli fiyata olan olsun olanlar icin ve ile bir bana goster bul ara ariyorum istiyorum lazim var mi mu en beden numara no renk renkli urun urunler urunleri model modeller modelleri daha oner onerir onerirsin onersen onerin onerisi oneri misin misiniz musun musunuz goster gosterir gosterin bulur bulabilir verir isterim alabilir lutfen".split(" "));
  const szN = v => { const t = norm(v).replace(/\s+/g, "").replace(",", "."); const m = t.match(/^([2345])xl$/); return m ? "x".repeat(+m[1]) + "l" : t; };
  // Kelime → kategori: önce kategori adındaki kelimeler, sonra eş anlamlılar; birden çok kategoriye uyan genel kelimeler sayılmaz
  const Q_GENEL = new Set("giyim bakim deri kol cilt sac dus jeli ev dis ic el seti takimi ortusu kabi kisilik parca".split(" "));
  const Q_KAT = (() => { const m = {}, ek = (src) => PRODUCTS.forEach(p2 => norm(src(p2)).split(/[^a-z0-9]+/).forEach(w => { if (w.length > 2 && !m[w] && !Q_GENEL.has(w)) m[w] = p2.k; })); ek(p2 => p2.name); ek(p2 => SYN[p2.k] || ""); return m; })();
  const Q_IFADE = [["takim elbise", "takim"], ["alt ust takim", "altust"], ["ic giyim", "icgiyim"], ["ic camasir", "icgiyim"], ["ev giyim", "pijama"], ["dis giyim", "mont"], ["spor ayakkabi", "ayakkabi"], ["kol saati", "taki"], ["deri ceket", "ceket"], ["t shirt", "tisort"],
    ["yemek takimi", "evsofra"], ["kahvalti takimi", "evsofra"], ["cay takimi", "evsofra"], ["kahve takimi", "evsofra"], ["masa ortusu", "evsofra"], ["nevresim takimi", "evyatak"],
    ["yatak ortusu", "evyatak"], ["uyku seti", "evyatak"], ["banyo paspasi", "evbanyo"], ["koltuk ortusu", "evtekstil"], ["esofman takimi", "spor"]];
  const qKatOf = ws => {   // Türkçede asıl kelime sonda durur: "spor ayakkabı" → ayakkabı
    const tam = " " + ws.join(" ") + " ", f = Q_IFADE.find(e => tam.includes(" " + e[0])); if (f) return f[1];
    for (let i = ws.length - 1; i >= 0; i--) { const w = ws[i], k = Q_KAT[w] || Q_KAT[w.replace(/(lari|leri|lar|ler)$/, "")] || (w.length > 4 ? Q_KAT[w.replace(/(si|su|i|u)$/, "")] : ""); if (k) return k; }
    return "";
  };
  function qParse(raw) {
    raw = String(raw || ""); if (QC[raw]) return QC[raw];
    const Q = { min: 0, max: 0, pct: 0, disc: 0, sort: "", g: "", cg: "", sz: [], words: [], et: [], kat: "" };
    let t = " " + norm(raw.replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2")).replace(/(\d+)\s*bin\b/g, (m, a) => String(a * 1000)).replace(/\bbin(?=\s*(?:tl|lira|₺))/g, "1000") + " ";
    t = t.replace(/\bt\s*-?\s*shirt\w*/g, " tisort ").replace(/\bsweat\s*-?\s*shirt/g, " sweatshirt ");   // t-shirt, t shirt → tişört
    const take = (re, fn) => { t = t.replace(re, function () { fn.apply(null, arguments); return " "; }); };
    const C = "(?:\\s*(?:tl|lira|₺)(?:nin|den|dan|ye|ya|yi|lik)?|den|dan|un|in|nin|e|a|ye|ya)?";
    take(new RegExp("(\\d+)" + C + "\\s*(?:-|–|ile|ila)\\s*(\\d+)" + C + "\\s*(?:arasi\\w*|araliginda)", "g"), (m, a, b) => { Q.min = Math.min(+a, +b); Q.max = Math.max(+a, +b); });
    take(/(\d+)\s*(?:-|–)\s*(\d+)\s*(?:tl|lira|₺)/g, (m, a, b) => { Q.min = Math.min(+a, +b); Q.max = Math.max(+a, +b); });
    take(/(?:en az\s*)?(?:%|yuzde)\s*(\d{1,2})(?:\s*(?:ve\s*)?(?:uzeri\w*|ustu\w*))?(?:\s*indirim\w*)?/g, (m, a) => { Q.pct = +a; });
    take(new RegExp("(\\d+)" + C + "\\s*(?:ve\\s*)?(?:daha\\s*)?(?:alti\\w*|asagi\\w*|kadar|ucuz\\w*|dusuk|gecmesin|gecmeyen)", "g"), (m, a) => { Q.max = +a; });
    take(/(?:en fazla|en cok|(?<!\bair )\bmax|maksimum|butcem|butce)\s*(\d+)(?:\s*(?:tl|lira|₺))?/g, (m, a) => { Q.max = +a; });
    take(new RegExp("(\\d+)" + C + "\\s*(?:ve\\s*)?(?:daha\\s*)?(?:ustu\\w*|uzeri\\w*|yukari\\w*|pahali|fazla)", "g"), (m, a) => { Q.min = +a; });
    take(/(?:en az|min|minimum)\s*(\d+)(?:\s*(?:tl|lira|₺))?/g, (m, a) => { Q.min = +a; });
    const szAdd = (v, ad) => { const k = szN(v); if (!Q.sz.some(x => x[0] === k)) Q.sz.push([k, ad]); };
    take(/(\d{1,2}\s*-\s*\d{1,2})\s*yas\b/g, (m, a) => szAdd(a + " yas", a.replace(/\s+/g, "") + " yaş"));
    take(/\b(\d{2}(?:[.,]5)?)\s*(?:numara|no)\b/g, (m, a) => szAdd(a, a + " numara"));
    take(/\b(?:numara|no)\s*(\d{2}(?:[.,]5)?)\b/g, (m, a) => szAdd(a, a + " numara"));
    take(/\b(xxs|xs|s|m|l|xl|xxl|xxxl|[2345]xl|\d{2,3})\s*beden\b/g, (m, a) => szAdd(a, a.toUpperCase() + " beden"));
    take(/\bbeden\s*(xxs|xs|s|m|l|xl|xxl|xxxl|[2345]xl|\d{2,3})\b/g, (m, a) => szAdd(a, a.toUpperCase() + " beden"));
    take(/\b(xxs|xs|xl|xxl|xxxl|[2345]xl)\b/g, (m, a) => szAdd(a, a.toUpperCase() + " beden"));
    // "8 yaş": o yaşı kapsayan bütün bedenler ("7-8 Yaş", "8 Yaş")
    take(/\b(\d{1,2})\s*yas(?:inda\w*|a|i|lik)?\b/g, (m, a) => { if (+a > 16) return; Q.g = Q.g || "cocuk"; Q.sz.push(["yas" + +a, +a + " yaş", +a]); });
    // Kız / erkek çocuk ve bebek: çocuk listesinin içinde, adı ya da adresi tersini söyleyen ürün elenir (cocukUyar)
    take(/\b(kiz|erkek)\s+(?:cocu\w*|bebe\w*)|\bcocu[kg]\w*|\bbebek\w*/g, (m, a) => { Q.g = "cocuk"; if (a) Q.cg = a; else if (/^bebek/.test(m) && !Q.cg) Q.cg = "bebek"; });
    take(/\bkadin\w*|\bbayan\w*/g, () => { Q.g = Q.g || "kadin"; });
    take(/\berkek\w*/g, () => { Q.g = Q.g || "erkek"; });
    take(/\ben (?:cok|yuksek|fazla|buyuk) indirim\w*/g, () => { Q.sort = "indirim"; });
    take(/\ben ucuz\w*|\bucuz\w*|\buygun fiyat\w*|\bhesapli\b/g, () => { Q.sort = Q.sort || "ucuz"; });
    take(/\ben pahali\w*/g, () => { Q.sort = Q.sort || "pahali"; });
    take(/\bindirim(?:li|de|deki|dekiler)?\b/g, () => { Q.disc = 1; });
    t.split(/\s+/).forEach(w => { w = w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""); if (!w || Q_STOP.has(w)) return; Q.words.push(w); });
    Q.kat = qKatOf(Q.words);
    if (Q.min && Q.max && Q.min > Q.max) { const a = Q.min; Q.min = Q.max; Q.max = a; }
    Q.et = qEtYaz(Q);
    return (QC[raw] = Q);
  }
  // Aranan metin: marka + ad + mağaza + kategori + mağazanın ürün adresi (renk çoğu mağazada yalnızca adreste yazar). Ürün başına bir kez hesaplanır.
  /* Arama metni: kelimeler yalnızca harf ve rakamdan oluşur, başında ve sonunda boşluk vardır. Aranan kelime bir
     kelimenin BAŞINDAN eşleşmeli ("bot" → "bot", "botlar", "botu"; ama "robot" değil). Eskiden kelimenin herhangi bir
     yerinde geçmesi yetiyordu: "bot" araması "Robot baskılı tişört"ü de getiriyordu. */
  const qTemiz = t => " " + t.replace(/[^a-z0-9]+/g, " ").trim() + " ";
  const qText = x => x._t || (x._t = qTemiz(x.hafif ? qTextHafif(x) : norm(x.b + " " + x.n + " " + BRANDS[x.s].name + " " + PMAP[x.p].name) + " " + norm(String(x.u).replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/[^A-Za-z0-9ığüşöçİĞÜŞÖÇ]+/g, " "))));
  // Yalnızca ürünün kendi adı (sıralamada adında geçen ürün öne alınır)
  const qAdHam = x => { if (!x.hafif) return x.n || ""; const t = String((((window.KATAD || {}).m || {})[x.s] || [])[x._r] || ""), i = t.indexOf("\u0001"); return i < 0 ? t : t.slice(0, i); };
  const qAd = x => x._ta || (x._ta = qTemiz(norm(qAdHam(x))));
  // Dizindeki hafif satırın arama metni: adı ve adresindeki kelimeler adlar.js'ten (tam kaydı inmeden)
  const qTextHafif = x => { const a = ((window.KATAD || {}).m || {})[x.s], t = a ? String(a[x._r] || "") : "", i = t.indexOf("\u0001");
    return norm(x.b + " " + (i < 0 ? t : t.slice(0, i)) + " " + BRANDS[x.s].name + " " + PMAP[x.p].name) + (i < 0 ? "" : " " + norm(t.slice(i + 1))); };
  /* ===== Arama eşleştirmesi =====
     Aranan her kelime bir gruptur; ürün her gruba uymalıdır. Bir gruba uymanın yolları:
       · kelime ürünün metninde bir kelimenin BAŞINDAN geçer ("bot" → botlar; "robot" değil). 3 harf ve kısası tam kelime
         olmalı, ekleriyle ("kar botu"ndaki "kar", "kargo"ya uymaz),
       · eş anlamlısı ya da yaygın yazımı geçer (tişört = t-shirt = tshirt; kot = jean = denim; kapüşonlu = hoodie),
       · kelime bir kategorinin kendisiyse ("mont", "bot", "elbise", "çanta") ürün o kategoridedir,
       · kelime bir renkse ürünün rengi odur (mağazanın renk bilgisinden; adında yazmasa da).
     Türkçe ekler atılır: "montu", "botları", "çantası", "gömleği" → gömlek. */
  const qKok = w => { if (w.length <= 4) return w; const k = w.replace(/(lari|leri|lar|ler|yi|yu|ya|ye|si|su|i|u)$/, ""); return k.length >= 3 ? k : w; };
  const qTokens = Q => Q._t || (Q._t = [].concat.apply([], Q.words.map(w => w.split(/[^a-z0-9]+/).filter(Boolean))));
  const qKelimeler = Q => Q._k || (Q._k = qTokens(Q).map(qKok));
  // Eş anlamlılar (normalize). Sonu "$" olan tam kelime aranır ("bag$" "baggy"ye uymaz). es: iki yönlü · tek: yalnızca soldaki kelime arandığında
  const Q_ES = (() => {
    const m = {}, es = (...l) => l.forEach(w => { m[w] = [...new Set((m[w] || [w]).concat(l))]; }), tek = (w, ...l) => { m[w] = [...new Set((m[w] || [w]).concat(l))]; };
    es("tisort", "tshirt", "t shirt", "tee$"); es("kot", "jean", "denim"); es("kapusonlu", "kapsonlu", "hoodie"); es("sneaker", "spor ayakkabi");
    es("esofman", "jogger", "tracksuit"); es("kaban", "palto"); es("trenckot", "trenc", "trench"); es("hirka", "cardigan"); es("tayt", "legging");
    es("pijama", "pyjama", "pajama"); es("sandalet", "sandal"); es("terlik", "slipper"); es("sort", "short"); es("bileklik", "bracelet");
    es("kolye", "necklace"); es("kupe", "earring"); es("cuzdan", "wallet"); es("atki", "scarf"); es("eldiven", "glove"); es("gozluk", "sunglass");
    es("parfum", "perfume", "edp$", "edt$"); es("kareli", "ekose", "potikare"); es("puantiyeli", "puantiye", "puanli"); es("nevresim", "duvet"); es("havlu", "towel"); es("battaniye", "blanket"); es("hali", "rug$", "carpet");
    tek("shirt", "gomlek"); tek("dress", "elbise"); tek("skirt", "etek"); tek("pants", "pantolon"); tek("trousers", "pantolon"); tek("jacket", "ceket", "mont");
    tek("bag", "canta"); tek("shoe", "ayakkabi"); tek("boot", "bot", "cizme"); tek("sweater", "kazak", "triko"); tek("watch", "saat"); tek("belt", "kemer");
    tek("canta", "bag$"); tek("kazak", "sweater"); tek("mayo", "bikini", "hasema"); tek("sweatshirt", "sweat");
    tek("us", "u s"); tek("uspolo", "u s polo"); tek("ck", "calvin klein"); tek("nb", "new balance"); tek("tnf", "north face"); tek("ua", "under armour");
    return m;
  })();
  // İki kelimelik ifadeler: ilk kelime bu karşılıklarla da aranır ("spor ayakkabı" = sneaker)
  const Q_IKILI = { "spor ayakkabi": ["sneaker", "kosu", "training"], "spor ayakkab": ["sneaker", "kosu", "training"] };
  // Kategorinin kendisi olan kelimeler: ürün o kategorideyse adında yazmasa da uyar ("kaban", "jean" gibi alt türler kategori sayılmaz)
  const Q_KATTAM = { mont: "mont", triko: "triko", sweat: "sweat", sweatshirt: "sweat", tisort: "tisort", gomlek: "gomlek", bluz: "bluz", pantolon: "pantolon", elbise: "elbise",
    ceket: "ceket", tesettur: "tesettur", ayakkabi: "ayakkabi", bot: "bot", canta: "canta", corap: "corap", pijama: "pijama", spor: "spor", taki: "taki", aksesuar: "aksesuar", kozmetik: "kozmetik" };
  const Q_KATIKILI = { "takim elbise": "takim", "ic giyim": "icgiyim", "ic camasir": "icgiyim", "spor malzeme": "malzeme", "alt ust": "altust" };
  const qRenkIdx = w => { const P = renkPalet(); for (let i = 0; i < P.length; i++) { const k = P[i][0]; if (k === "cok") continue; if (w === k || norm(P[i][1]) === w || (k === "kahve" && /^kahve/.test(w))) return i; } return -1; };
  const reKac = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const Q_EK = "(?:lar|ler|lari|leri|u|i|un|in|su|si|lu|li|luk|lik|da|de|dan|den|ta|te)?";
  function qGrupTest(g, genis) {   // genis: kısa kelime de kelime başından aranır (tam kelimeyle hiç sonuç yoksa)
    const alts = new Set([g.w].concat(g.alt || [], Q_ES[g.w] || [], Q_ES[g.ham] || []));
    if (/[aeiou]g$/.test(g.w)) alts.add(g.w.slice(0, -1) + "k");   // ğ → k: "gömleği" → gömlek
    const on = [], tam = [];
    alts.forEach(a => { if (!a) return; if (a.endsWith("$")) tam.push(a.slice(0, -1)); else if (a.length <= 3 && !genis) tam.push(a); else on.push(" " + a); });
    const re = tam.length ? new RegExp(" (?:" + tam.map(reKac).join("|") + ")" + Q_EK + " ") : null;
    const ri = qRenkIdx(g.w), bit = ri >= 0 ? 1 << ri : 0, kat = g.kat || "";
    const metin = tx => { for (const a of on) if (tx.includes(a)) return true; return !!re && re.test(tx); };
    return { ham: g.ham, w: g.w, kat, renk: ri, genis: !!genis, metin, test: (tx, x) => (!!kat && x.p === kat) || (!!bit && ((x.rk || 0) & bit) !== 0) || metin(tx) };
  }
  const QGK = new Map();
  function qGrupKur(tokens) {
    const key = tokens.join(" "), h = QGK.get(key); if (h) return h;
    const kok = tokens.map(qKok), gs = tokens.map((t, i) => ({ ham: t, w: kok[i], alt: [], kat: "", cift: 0 }));
    for (let i = 0; i + 1 < tokens.length; i++) {
      const a = kok[i] + " " + kok[i + 1], b = tokens[i] + " " + tokens[i + 1];
      const ka = Q_KATIKILI[a] || Q_KATIKILI[b]; if (ka) { gs[i].kat = gs[i + 1].kat = ka; gs[i].cift = gs[i + 1].cift = 1; }
      const es = Q_IKILI[a] || Q_IKILI[b]; if (es) { gs[i].alt = gs[i].alt.concat(es); gs[i].cift = 1; }
    }
    gs.forEach(g => { if (!g.kat && !g.cift) g.kat = Q_KATTAM[g.ham] || Q_KATTAM[g.w] || Q_KATTAM[g.ham.replace(/(lari|leri|lar|ler)$/, "")] || ""; });
    const out = { gs: gs.map(g => qGrupTest(g)), kat: qKatOf(tokens) };
    if (QGK.size > 300) QGK.clear(); QGK.set(key, out); return out;
  }
  const yasVar = (t, n) => { const m = t.match(/^[a-z]:(\d+)(?:-(\d+))? Yaş$/); return !!m && +m[1] <= n && n <= +(m[2] || m[1]); };
  // Aramada yazan kız / erkek çocuk ve bebek. Bilgi yalnızca üründen okunur: ikisi de yazmayan ürün kalır
  const cocukUyar = (x, cg) => { const t = qText(x);
    if (cg === "bebek") return (x.age || []).includes("0-2") || (!(x.age || []).length && / (bebek|yenidogan|baby)/.test(t));
    const kiz = / (kiz|girls?) /.test(t), erk = / (erkek|boys?) /.test(t); return cg === "kiz" ? kiz || !erk : erk || !kiz; };
  const qMetin = Q => Q.words.length > 0 || !!Q.cg;   // arama metni (adlar.js) gerekiyor mu
  /* Sayıyla aranan beden, mağazanın o bedeni içeren yazımında da bulunur: "32-34" bel ve boy (32), "28long" (28); çorap, ayakkabı ve çift
     bedende aralık ("39-42" → 40, "38/40" → 38 ve 40). Pantolonda ikinci sayı boydur, beden sayılmaz. */
  const szIcinde = (k, n, p) => { if (!/^\d{2}$/.test(n) || k.length < 4 || !k.startsWith(n) && !/^\d{2}[-/]\d{2}$/.test(k)) return false;
    if (new RegExp("^" + n + "(reg|long|lng|short|sht)$").test(k)) return true;
    const m = k.match(/^(\d{2})[-/](\d{2})$/); return !!m && (m[1] === n || (p !== "pantolon" && +m[1] <= +n && +n <= +m[2])); };
  // Aramadaki fiyat, indirim ve beden şartları
  const qSart = (Q, x) => (!Q.max || x.eff <= Q.max) && (!Q.min || x.eff >= Q.min) && (Q.pct ? x.pct >= Q.pct : !Q.disc || x.pct > 0) &&
    (!Q.sz.length || (x.szt || []).some(v => { const k = szN(v.slice(2)); return Q.sz.some(s => s[2] ? yasVar(v, s[2]) : s[0] === k || szIcinde(k, s[0], x.p)); }));
  /* Sonuç sırası (kullanıcı sıralama seçmediyse): aranan kelime ürünün ADINDA geçiyorsa öne, aranan şey bir kategoriyse o
     kategorideki ürünler öne; eşitlerde liste kendi sırasını korur (karışık öneri / oturum sırası). */
  function qSirala(l, Q) {
    const G = Q.gs || qGrupKur(qTokens(Q)).gs; if (!G.length && !Q.kat) return l;
    const puan = new Map();
    l.forEach(x => { const ad = qAd(x); let p = 0; G.forEach(g => { if (g.metin(ad)) p += 3; }); if (Q.kat && x.p === Q.kat) p += 4; puan.set(x, p); });
    return l.map((x, i) => [x, i]).sort((a, b) => puan.get(b[0]) - puan.get(a[0]) || a[1] - b[1]).map(a => a[0]);
  }
  function qApply(l, Q) {
    const G = Q.gs || qGrupKur(qTokens(Q)).gs, kz = Q.katZorla || "";
    return l.filter(x => {
      if (kz && x.p !== kz) return false;
      if (!qSart(Q, x)) return false;
      if (!G.length) return true;
      const tx = qText(x); for (const g of G) if (!g.test(tx, x)) return false; return true;
    });
  }
  function qEtYaz(Q) {
    const et = [];
    if (Q.g) et.push({ kiz: "Kız çocuk", erkek: "Erkek çocuk", bebek: "Bebek" }[Q.cg] || WHO.find(w => w[0] === Q.g)[1]);
    if (Q.min && Q.max) et.push(tl(Q.min) + " – " + tl(Q.max)); else if (Q.max) et.push(tl(Q.max) + " ve altı"); else if (Q.min) et.push(tl(Q.min) + " ve üzeri");
    Q.sz.forEach(x => et.push(x[1]));
    if (Q.pct) et.push("%" + Q.pct + " ve üzeri indirim"); else if (Q.disc) et.push("İndirimli");
    if (Q.sort) et.push(Q.sort === "ucuz" ? "Önce en ucuz" : Q.sort === "pahali" ? "Önce en pahalı" : "Önce en yüksek indirim");
    return et;
  }
  /* ===== Yazım hatası: katalogdaki kelimelerden en yakını (Damerau-Levenshtein; 4-6 harfte 1, daha uzunda 2 harf fark) ===== */
  function qMesafe(a, b, max) {
    const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
    let p2 = null, p = []; for (let j = 0; j <= m; j++) p.push(j);
    for (let i = 1; i <= n; i++) {
      const c = [i]; let enk = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < enk) enk = v;
      }
      if (enk > max) return max + 1;
      p2 = p; p = c;
    }
    return p[m];
  }
  let QSOZ = { k: "", m: null };
  function qSozluk(k, tx) {
    if (QSOZ.k === k) return QSOZ.m;
    const m = new Map();
    for (const t of tx) for (const w of t.split(" ")) if (w.length >= 4 && w.length <= 22 && !/\d/.test(w)) m.set(w, (m.get(w) || 0) + 1);
    Object.keys(Q_KAT).concat(Object.keys(Q_KATTAM), Object.keys(Q_ES)).forEach(w => { if (w.length >= 4 && !/\s/.test(w)) m.set(w, (m.get(w) || 0) + 1000); });
    QSOZ = { k, m }; return m;
  }
  function qDuzelt(w, soz) {
    const max = w.length >= 7 ? 2 : 1; let en = null;
    soz.forEach((sayi, v) => { if (v === w || Math.abs(v.length - w.length) > max) return; const d = qMesafe(w, v, max); if (d > max) return; if (!en || d < en.d || (d === en.d && sayi > en.n)) en = { v, d, n: sayi }; });
    return en ? en.v : "";
  }
  // Ekranda kelimenin Türkçe harfli hali: kullanıcının yazdığı ya da ürün adlarında geçtiği gibi
  function qGoster(w, ham, base) {
    const yaz = String(ham || "").toLocaleLowerCase("tr-TR").split(/[^a-zçğıöşüâîû0-9]+/).find(t => t && norm(t) === w); if (yaz) return yaz;
    for (let i = 0; i < base.length && i < 30000; i++) { const t = qAdHam(base[i]); if (!t || !norm(t).includes(w)) continue; const k = t.toLocaleLowerCase("tr-TR").split(/[^a-zçğıöşüâîû0-9]+/).find(s => norm(s) === w); if (k) return k; }
    return w;
  }
  /* ===== Az görülen yazım hatası =====
     "ayakabı" yazan bir mağaza yüzünden kelime "bulunuyor" ve yalnız o 1 ürün çıkıyordu. Kelime çok az üründe geçiyorsa (en çok 20) ve bir harf
     uzağında bir tür ya da renk kelimesi varsa ("ayakkabı"), yazım hatası sayılır. Güvence: kelimeyi yazan ürünlerin HEPSİ zaten o türde (o renkte)
     olmalı (rengi bilinmeyen de sayılır); "Elise" adlı nevresim elbiseye, "Trivo" adlı perde trikoya çevrilmez. Yazıldığı gibi geçen ürünler listede kalır. */
  let Q_TURS = null;
  function qYakin(g, uyan, sayi, maskeSay) {
    if (g.ham.length < 5 || /\d/.test(g.ham) || g.kat || g.renk >= 0 || Q_KAT[g.ham] || Q_KAT[g.w] || Q_ES[g.ham] || Q_ES[g.w]) return null;
    if (!Q_TURS) Q_TURS = [...new Set(Object.keys(Q_KAT).concat(Object.keys(Q_KATTAM), ...renkPalet().map(r => r[0] === "cok" ? [] : norm(r[1]).split(/[^a-z]+/))))].filter(w => w.length >= 5);
    let en = null;
    for (const v of Q_TURS) {
      if (Math.abs(v.length - g.ham.length) > 1 || qMesafe(g.ham, v, 1) !== 1) continue;
      const kat = Q_KAT[v] || Q_KATTAM[v] || "", h = qGrupKur([v]).gs[0]; if (!kat && h.renk < 0) continue;
      if (!uyan.every(x => kat ? x.p === kat : !x.rk || (x.rk >> h.renk) & 1)) continue;
      const n = maskeSay(h); if (n >= 50 * sayi && (!en || n > en.n)) en = { v, n };
    }
    return en && { v: en.v, g: qGrupTest({ ham: en.v, w: qKok(en.v), kat: Q_KATTAM[en.v] || "", alt: [g.ham] }) };
  }
  /* ===== Aramada "beden" demeden yazılan beden: "kırmızı elbise 38", "nike 42", "siyah gömlek m" =====
     Sayı ancak şunların hepsi tutarsa beden sayılır: aranan türde (tür yazmıyorsa aranan ürünlerde) o bedende ürün var; sayı ürün adlarında
     yanındaki kelimeyle birlikte bir model adı değil ("Pegasus 41", "Ultraboost 22"); ardından bir ölçü gelmiyor ("40 denye", "50 ml").
     Çocuk aramasında 16 ve altı yaştır. Tutmazsa eskisi gibi kelime olarak aranır. Döner: yeni arama ya da null. */
  const Q_BEDENLI = new Set("mont triko sweat tisort gomlek bluz pantolon elbise ceket takim altust tesettur ayakkabi bot icgiyim pijama spor corap".split(" "));
  const Q_OLCU = /^(denye|den|ml|cm|mm|gr|kg|lt|cc|adet|parca\w*|kisilik|cep|cepli|li|lu|inc|ay|aylik|saat\w*|gun|watt|jant|oz|litre|lik|luk)$/;
  function qBedenBul(Q, maske, dolas) {
    if (Q.sz.length) return null;
    // Tek haneli sayı ("Air Force 1", "3 iplik") yalnız çocukta yaştır; birden çok aday varsa sondaki önce denenir ("Air Force 1 42")
    const W = Q.words, uygun = i => (/^(\d{2}([.,]5)?|\d{2}[-/]\d{2}|[sml])$/.test(W[i]) || (Q.g === "cocuk" && /^\d$/.test(W[i]))) && !Q_OLCU.test(W[i + 1] || "");
    for (let i = W.length - 1; i >= 0; i--) { if (!uygun(i)) continue; const Y = qBedenDene(Q, W, i && /^\d{2}$/.test(W[i]) && /^\d{2}$/.test(W[i - 1]) ? i - 1 : i, maske, dolas); if (Y) return Y; }
    return null;
  }
  function qBedenDene(Q, W, i, maske, dolas) {
    let w = W[i], kac = 1; const kalan = () => W.filter((x, j) => j < i || j >= i + kac), kat = qKatOf(kalan());
    if (!kalan().length || (kat && !Q_BEDENLI.has(kat)) || (/^[sml]$/.test(w) && !kat)) return null;
    // İlgili ürünler: tür yazıyorsa o tür, yazmıyorsa öbür kelimelerin hepsine uyanlar
    const gs = qGrupKur([].concat(...kalan().map(x => x.split(/[^a-z0-9]+/).filter(Boolean)))).gs, iste = v => ({ min: 0, max: 0, pct: 0, disc: 0, sz: v });
    const yas = Q.g === "cocuk" && /^\d{1,2}$/.test(w) && +w <= 16, sayi = /^[a-z]$/.test(w) || yas ? 99 : parseFloat(w.replace(",", "."));
    if (sayi < 10) return null;
    let sz = yas ? ["yas" + +w, +w + " yaş", +w] : [szN(w), ""];
    // "jean 32 34": bel ve boy
    if (kat === "pantolon" && /^\d{2}$/.test(w) && /^\d{2}$/.test(W[i + 1] || "")) { const c = [w + "-" + W[i + 1], ""]; let n = 0; dolas(gs, kat, x => { if (qSart(iste([c]), x)) n++; }); if (n) { sz = c; kac = 2; w = c[0]; } }
    const on = i ? " " + W[i - 1] + " " + w + " " : "", son = W[i + kac] ? " " + w + " " + W[i + kac] + " " : ""; let bedenli = 0, model = 0;
    // "Pegasus 42" satılıyorsa "pegasus 41" de modeldir (yakın sayı); "Air Max 90" satılması "air max 42"yi model yapmaz
    const seri = i && /^\d{2}$/.test(w) && !qKatOf([W[i - 1]]) ? new RegExp(" " + reKac(W[i - 1]) + " (\\d{2}) ") : null;
    dolas(gs, kat, (x, uyar) => { if (qSart(iste([sz]), x)) bedenli++; if (uyar && (on || son)) { const ad = qAd(x); if ((on && ad.includes(on)) || (son && ad.includes(son))) model++; else if (seri) { const m = ad.match(seri); if (m && Math.abs(+m[1] - +w) <= 5) model += 1e3; } } });
    if (!bedenli || model > Math.max(1, bedenli * 0.02)) return null;
    if (!sz[1]) sz[1] = w.toUpperCase().replace(".", ",") + (kat === "ayakkabi" || kat === "bot" ? " numara" : " beden");
    const Y = Object.assign({}, Q, { sz: [sz], words: kalan(), kat, _t: null, _k: null, gs: null }); Y.et = qEtYaz(Y); return Y;
  }
  /* ===== Arama hiç boş kalmaz =====
     Önce yazılan kelimelerin hepsi aranır. Hiç ürün çıkmazsa sırayla:
       1) hiç geçmeyen kelime yazım hatası olabilir: katalogdaki en yakın kelimeyle aranır ("pantolın" → pantolon),
       2) yine hiç geçmeyen kelime bırakılır ("zara mont" → mont),
       3) kelimeler tek tek var ama hepsi birden yoksa en az önemlisi bırakılır (kategori ve marka kelimeleri korunur),
       4) aramadaki fiyat, indirim ya da beden şartı sonuç bırakmıyorsa o şart kalkar (önce fiyat; beden en son),
       5) yine yoksa aranan kategori, o da yoksa Dipbu'nun seçtikleri gösterilir.
     Kategorisiz aramada bulunduğun bölümde (moda ya da Dipbu Home) sonuç yoksa öbür bölümde aranır ("taç", "porselen").
     Yapılan her değişiklik listenin üstünde açıkça yazar. Karar bir kez verilir ve saklanır: sayılar ve süzgeçler tutarlı kalır. */
  const QETK = new Map(); let QSON = { k: "", ev: null }, QMW = { k: "", s: null };
  function qEtkin(F, src) {
    const Q = qParse(F.q);
    if (!F.q || !src || !src.length) return { Q, not: "", ev: null };
    const kapsamli = !FCTX.store && !FCTX.br && !FCTX.cat;
    const kb = [F.k, F.y.join(","), FCTX.store, FCTX.br, FCTX.cat, src.length, SUZ_T, (window.DEALS || []).length, src === SUZ ? 1 : 0].join("|");
    const key = F.q + "|" + (kapsamli ? FCTX.bolum || "" : "") + "|" + kb;
    let E = QETK.get(key);
    if (!E) { E = qGevset(F, Q, src, kapsamli, kb); if (QETK.size > 40) QETK.clear(); QETK.set(key, E); }
    QSON = { k: F.q + "|" + FCTX.base, ev: E.ev };
    return E;
  }
  function qGevset(F, Q0, src, kapsamli, kb) {
    let Q = Q0;
    const base = src.filter(x => (!FCTX.cat || x.p === FCTX.cat) && (EVK.has(x.p) || kimeUyar(x, F.k)) && (F.k !== "cocuk" || !F.y.length || (x.age || []).some(a => F.y.includes(a))));
    const n = base.length, tx = new Array(n); for (let i = 0; i < n; i++) tx[i] = qText(base[i]);
    // Bit kümeleri: her kelime, şart ve bölüm için hangi ürünlerin uyduğu (binlerce olasılık hızla sayılır)
    const W = (n + 31) >>> 5, kur = f => { const b = new Uint32Array(W); for (let i = 0; i < n; i++) if (f(i)) b[i >>> 5] |= 1 << (i & 31); return b; };
    const pop = v => { v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; };
    const say = l => { let c = 0; for (let w = 0; w < W; w++) { let v = 0xFFFFFFFF; for (let j = 0; j < l.length; j++) { v &= l[j][w]; if (!v) break; } if (v) c += pop(v); } return c; };
    const TUM = kur(() => true), EVB = kur(i => EVK.has(base[i].p)), MODB = kur(i => !EVK.has(base[i].p));
    const MK = new Map(), maske = g => { let m = MK.get(g); if (!m) { m = kur(i => g.test(tx[i], base[i])); MK.set(g, m); } return m; };
    const KZ = {}, katM = k => KZ[k] || (KZ[k] = kur(i => base[i].p === k));
    // Bedeni aranan türde (kat) ya da kelimelere uyanlarda dolaş; uyar: ürün bütün kelimelere de uyuyor mu
    const dolas = (gs, k, fn) => { const l = gs.map(maske); for (let i = 0; i < n; i++) { const b = 1 << (i & 31), u = l.every(m => m[i >>> 5] & b); if (k ? base[i].p === k || u : u) fn(base[i], u); } };
    Q = qBedenBul(Q, maske, dolas) || Q;
    // Aramadaki şartlar ayrı ayrı: fiyat, indirim, beden (gevşetilirken tek tek kalkabilsin)
    const SART = [];
    if (Q.min || Q.max) SART.push({ ad: "fiyat", w: 1.5, sil: { min: 0, max: 0 }, m: kur(i => (!Q.max || base[i].eff <= Q.max) && (!Q.min || base[i].eff >= Q.min)) });
    if (Q.pct || Q.disc) SART.push({ ad: "indirim", w: 1.5, sil: { pct: 0, disc: 0 }, m: kur(i => Q.pct ? base[i].pct >= Q.pct : base[i].pct > 0) });
    if (Q.sz.length) SART.push({ ad: "beden", w: 3, sil: { sz: [] }, m: kur(i => qSart({ min: 0, max: 0, pct: 0, disc: 0, sz: Q.sz }, base[i])) });
    // Bölüm: aranan kategorinin bölümü; kategorisiz aramada bulunduğun bölüm, orada yoksa öbürü
    const coz = (gs, kat, sartlar, kz) => {
      const l = [TUM].concat(gs.map(maske), sartlar.map(s => s.m), kz ? [katM(kz)] : []);
      if (!kapsamli) return { ev: null, c: say(l) };
      const p = kat ? EVK.has(kat) : FCTX.bolum === "ev", c = say(l.concat([p ? EVB : MODB]));
      if (c || kat) return { ev: p, c };
      const c2 = say(l.concat([p ? MODB : EVB])); return c2 ? { ev: !p, c: c2 } : { ev: p, c: 0 };
    };
    const K = qGrupKur(qTokens(Q)), duz = []; let gs = K.gs, kat = K.kat;
    // Az görülen yazım hatası: "ayakabı" 1 üründe geçiyor → "ayakkabı" (qYakin)
    const adet = m => { let c = 0; for (let w = 0; w < W; w++) if (m[w]) c += pop(m[w]); return c; };
    gs = gs.map(g => { const m = maske(g), c = adet(m); if (!c || c > 20) return g; const l = []; for (let i = 0; i < n; i++) if (m[i >>> 5] & (1 << (i & 31))) l.push(base[i]);
      const y = qYakin(g, l, c, h => adet(maske(h))); if (!y) return g; duz.push([g.ham, y.v]); return y.g; });
    if (duz.length) kat = qKatOf(gs.map(g => g.ham));
    let r = coz(gs, kat, SART);
    if (r.c && !duz.length) return { Q, ev: r.ev, not: "" };   // kelimesi kelimesine bulundu
    const tirnak = (w, ham) => "\u201c" + esc(qGoster(w, ham, base)) + "\u201d";
    const kimde = F.k !== "all" && !r.ev ? GENDER_LABEL[F.k].toLocaleLowerCase("tr-TR") + " ürünlerinde " : "";
    const bos = m => { for (let w = 0; w < W; w++) if (m[w]) return false; return true; };
    // 1-2) hiç geçmeyen kelime: kısa kelime kelime başından; değilse yazım düzeltmesi; o da olmazsa bırakılır
    const yok = [];
    gs = gs.map(g => {
      if (!bos(maske(g))) return g;
      if (g.w.length <= 3) { const g2 = qGrupTest({ ham: g.ham, w: g.w, kat: g.kat }, true); if (!bos(maske(g2))) return g2; }
      if (g.ham.length >= 4 && !/\d/.test(g.ham)) {
        const soz = qSozluk(kb, tx), d = qDuzelt(g.ham, soz) || (g.w !== g.ham ? qDuzelt(g.w, soz) : "");
        if (d) { const g3 = qGrupKur([d]).gs[0]; if (!bos(maske(g3))) { duz.push([g.ham, d]); return g3; } }
      }
      yok.push(g.ham); return null;
    }).filter(Boolean);
    kat = qKatOf(gs.map(g => g.ham));
    /* 3-4) Hepsi birden yoksa: kelimelerden ve şartlardan en az önemli olanlar bırakılır. Bütün olasılıklar sayılır, uyan
       ürünü olanlardan en çok şeyi koruyan seçilir. Ağırlık: ürünün kendisi (kategori) 10, marka 6, beden 3, diğer kelime 2,
       fiyat ve indirim 1,5, renk 1. Böylece "kırmızı deri ceket 100 TL altı" fiyat şartını bırakır, ceketi bırakmaz. */
    let birak = [], gevsek = [], kept = SART;
    r = gs.length ? coz(gs, kat, SART) : { ev: r.ev, c: 0 };
    if (!r.c && gs.length) {
      if (QMW.k !== kb) { const m = new Set(), bg = new Set(); base.forEach(x => { if (bg.has(x.b)) return; bg.add(x.b); norm(x.b).split(/[^a-z0-9]+/).forEach(w => { if (w.length > 1) m.add(w); }); }); Object.values(BRANDS).forEach(b => norm(b.name).split(/[^a-z0-9]+/).forEach(w => { if (w.length > 1) m.add(w); })); QMW = { k: kb, s: m }; }
      const mw = QMW.s;   // marka sözcükleri (kaynak değişmedikçe bir kez)
      const agir = g => g.kat || Q_KAT[g.w] || Q_KAT[g.ham] ? 10 : (mw.has(g.w) || mw.has(g.ham)) ? 6 : g.renk >= 0 ? 1 : 2;
      const G = gs.slice().sort((a, b) => agir(b) - agir(a)).slice(0, 7), N = G.length, S = SART.length; let en = null;
      for (let mg = (1 << N) - 1; mg > 0; mg--) {
        const alt = G.filter((g, i) => mg & (1 << i)), k2 = qKatOf(alt.map(g => g.ham)), pw = alt.reduce((t, g) => t + agir(g), 0);
        for (let ms = (1 << S) - 1; ms >= 0; ms--) {
          if (mg === (1 << N) - 1 && ms === (1 << S) - 1) continue;   // hepsi birden zaten yok
          const ss = SART.filter((s2, i) => ms & (1 << i)), puan = pw + ss.reduce((t, s2) => t + s2.w, 0);
          if (en && puan < en.puan) continue;
          const r2 = coz(alt, k2, ss); if (!r2.c) continue;
          if (!en || puan > en.puan || (puan === en.puan && r2.c > en.r.c)) en = { alt, ss, kat: k2, r: r2, puan };
        }
      }
      if (en) { birak = gs.filter(g => !en.alt.includes(g)); gevsek = SART.filter(s2 => !en.ss.includes(s2)).map(s2 => s2.ad); gs = gs.filter(g => en.alt.includes(g)); kat = en.kat; r = en.r; kept = en.ss; }
    }
    let Qf = Object.assign({}, Q); SART.filter(s2 => !kept.includes(s2)).forEach(s2 => Object.assign(Qf, s2.sil));
    if (Q.max && !Qf.max && !Q.sort) Qf.sort = "ucuz";
    // 5) son çare: aranan kategori, o da yoksa Dipbu'nun seçtikleri (aramadaki şartlar tutuyorsa korunur)
    let son = "", katZorla = "";
    if (!r.c) {
      const k0 = Q.kat || kat, adaylar = (k0 ? [[k0, SART], [k0, []]] : []).concat([["", SART], ["", []]]);
      for (const [k1, ss] of adaylar) { const r2 = coz([], k1, ss, k1); if (!r2.c) continue; katZorla = k1; r = r2; kept = ss; break; }
      Qf = Object.assign({}, Q); SART.filter(s2 => !kept.includes(s2)).forEach(s2 => Object.assign(Qf, s2.sil));
      son = "\u201c" + esc(F.q) + "\u201d için ürün bulamadık. " + (katZorla ? esc(PMAP[katZorla].name) + " ürünlerini" : "Dipbu'nun seçtiklerini") + " gösteriyoruz.";
      gs = []; kat = katZorla;
    }
    const notlar = son ? [son] : [];
    if (!son) {
      if (duz.length) notlar.push(duz.map(d => tirnak(d[0], F.q) + " yerine " + tirnak(d[1], "")).join(", ") + " aradık.");
      if (yok.length) notlar.push(yok.map(w => tirnak(w, F.q)).join(", ") + " " + kimde + "geçmiyor; onsuz aradık.");
      if (birak.length) notlar.push("Hepsi birden geçen ürün yok; " + birak.map(g => tirnak(g.ham, F.q)).join(", ") + " olmadan gösteriyoruz.");
      if (gevsek.length) notlar.push("Aradığın " + gevsek.map(a => a === "fiyat" ? "fiyat aralığında" : a === "indirim" ? "indirimde" : "bedende").join(" ve ") + " ürün yok; o şart olmadan gösteriyoruz" + (Qf.sort === "ucuz" && !Q.sort ? ", en ucuzlar önce" : "") + ".");
    }
    const Qe = Object.assign({}, Qf, { words: gs.map(g => g.ham), gs, kat: katZorla || kat, katZorla, _t: null, _k: null });
    Qe.et = qEtYaz(Qe);
    return { Q: Qe, ev: r.ev, not: notlar.join(" ") };
  }
  function fNorm(P) {
    const q = String(P.q || "").trim(), Q = qParse(q);   // aramada yazan cinsiyet seçili süzgecin önüne geçer; sıralama elle seçilmediyse aramadaki geçerlidir
    const tutar = v => { const n = Math.round(+String(v == null ? "" : v).replace(/[^\d]/g, "")); return n > 0 && n < 1e7 ? n : 0; };
    /* Cinsiyet adresten okunur (v167): liste ekranında adreste k yoksa "Hepsi"dir; hatırlanan cinsiyet yalnızca adrese yazılarak
       uygulanır (kEkle). Böylece adres ile ekran her zaman aynıdır; geri/ileri tuşu ve paylaşılan bağlantı aynı görünümü açar.
       Liste dışı ekranlarda (Dipbu AI araması) hatırlanan cinsiyet geçerli. */
    return { k: Q.g || (WHO.some(w => w[0] === P.k) ? P.k : listeRotaMi(routeNow()) ? "all" : gender), y: fList(P.y).filter(v => AGES.some(a => a[0] === v)), u: FCTX.cat ? [FCTX.cat] : fList(P.u).filter(k => PMAP[k]), b: [...new Set(fList(P.b).map(szBel))], m: fList(P.m), r: fList(P.r).filter(v => /^[a-z]{2,10}$/.test(v)),
      i: [1, 30, 50, 60, 70].includes(+P.i) ? +P.i : 0, f: tutar(P.f), fa: tutar(P.fa), d: P.d === "1" ? 1 : 0, z: ["g", "h", "a", "d"].includes(P.z) ? P.z : "",
      s: (F_SORT.some(x => x[0] === P.s) && P.s) || Q.sort || "", q: q, n: parseInt(P.n, 10) || 0, t: /^[a-z0-9-]{1,24}$/.test(P.t || "") ? P.t : "" };
  }
  const evBaglam = () => FCTX.base === "#/ev" || EVK.has(FCTX.cat) || (!!FCTX.store && (BRANDS[FCTX.store] || {}).kind === "ev");
  function findsLink(F, over) {
    const o = Object.assign({}, F, over), q = [], Q = qParse(o.q);
    // Cinsiyet her zaman adrese yazılır (Hepsi de: k=all), ev ürünlerinde ayrım yok. Aramadan çıkan cinsiyet ve sıralama yazılmaz: arama değişince onlar da değişir
    if (!Q.g && !evBaglam()) q.push("k=" + (WHO.some(w => w[0] === o.k) ? o.k : "all"));
    ["y", "u", "b", "m", "r"].forEach(k => { if (k === "u" && FCTX.cat) return; const v = fList(o[k]); if (v.length) q.push(k + "=" + encodeURIComponent(v.join(FSEP))); });
    if (o.i) q.push("i=" + o.i); if (o.fa) q.push("fa=" + o.fa); if (o.f) q.push("f=" + o.f); if (o.d) q.push("d=1"); if (o.z) q.push("z=" + o.z); if (o.s && o.s !== Q.sort) q.push("s=" + o.s);
    if (o.q) q.push("q=" + encodeURIComponent(o.q)); if (o.t && (FCTX.cat || fList(o.u).length === 1)) q.push("t=" + o.t); if (o.n) q.push("n=" + o.n);
    return FCTX.base + (q.length ? "?" + q.join("&") : "");
  }
  // skip: sayısı hesaplanan süzgecin kendisi uygulanmaz (seçenek sayıları diğer seçimlere göre gösterilir)
  /* Dizin yolunda (100 bin satır) aynı süzgeç bir çizimde birkaç kez, parça geldikçe de yeniden istenir:
     sonuç saklanır. Dönen dizi değiştirilmez (sıralayanlar kopyasını alır). */
  const FMEMO = new Map();
  function fApply(F, skip) {
    if (FCTX.dizin || FCTX.sheetDizin) {
      if (!FCTX.src) katKaynakKur(FCTX.cat || "");      // süzgeç penceresi açıkken arkadaki sayfa yeniden çizildi: kaynak yeniden kurulur
      const src = FCTX.src();
      if (src === SUZ && Array.isArray(SUZ)) {
        const key = [skip || "", FCTX.store || "", FCTX.br || "", FCTX.cat || "", FCTX.bolum || "", F.k, F.y, F.q, F.u, F.t, F.b, F.m, F.r, F.i, F.f, F.fa, F.d, F.z].join("|"), h = FMEMO.get(key);
        if (h && h.src === SUZ) { if (h.qe) FCTX.qe = h.qe; return h.l; }
        const l2 = fApplyHam(F, skip, src);
        if (FMEMO.size > 40) FMEMO.clear();
        FMEMO.set(key, { src: SUZ, l: l2, qe: F.q ? FCTX.qe : null });
        return l2;
      }
      return fApplyHam(F, skip, src);
    }
    return fApplyHam(F, skip, null);
  }
  // Kimin için: ürün o cinsiyete uyuyor mu (katalogda kimin için olduğu yazılmamış ürün kadın ve erkekte görünür; çocukta görünmez: yetişkin ayakkabısı çocuk listesine girmesin)
  const kimeUyar = (x, k) => k === "all" || (k !== "cocuk" && x.kat && !(x.g || []).length) || (x.g || []).includes(k);
  const discOK = (x, i) => i === 1 ? x.pct > 0 : x.pct >= i;
  /* Son 24 saat: Dipbu onaylı ve düşüşünü son 24 saatte gördüğümüz ürün. Feed günde dört kez okunur. Düşüşün görüldüğü
     an (dz) veride varsa ona bakılır; yoksa yalnızca bugün (Türkiye saatiyle) düştüğü kesin olanlar alınır.
     Kesin olmayan hiçbir ürün "son 24 saat" diye gösterilmez. */
  const trBugun = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const veriGunu = s => String(((window.PRODUCT_SEEN || {})[s]) || window.PRODUCTS_SEEN_AT || "").slice(0, 10);
  const son24 = x => !!x.ger && ((x.dz > 0 && Date.now() / 60000 - x.dz <= 1440) || (x.dd === 0 && veriGunu(x.s) === trBugun()));
  // Düşüşün zamanı (dakika): "Son düşenler" sıralaması. Yalnızca Dipbu onaylı düşüşler; diğerleri sona.
  const dusAn = x => !x.ger ? 0 : x.dz > 0 ? x.dz : x.dd >= 0 && veriGunu(x.s) ? Date.parse(veriGunu(x.s) + "T00:00:00+03:00") / 60000 - x.dd * 1440 : 1;
  function fApplyHam(F, skip, hazir) {
    let l = hazir ? hazir : FCTX.src ? FCTX.src() : FCTX.store || FCTX.br ? findsRaw().filter(x => (!FCTX.store || x.s === FCTX.store) && (!FCTX.br || bslug(x.b) === FCTX.br)) : findsRaw();
    if ((hazir || FCTX.src) && (FCTX.store || FCTX.br)) l = l.filter(x => (!FCTX.store || x.s === FCTX.store) && (!FCTX.br || bslug(x.b) === FCTX.br));   // mağaza ya da marka sayfası
    const cg = F.q ? qParse(F.q).cg : ""; if (cg) l = l.filter(x => EVK.has(x.p) || cocukUyar(x, cg));
    const E = F.q ? qEtkin(F, l) : null; if (E) FCTX.qe = E;   // arama: boş kalmasın diye gerekirse gevşetilmiş hali
    if (!FCTX.store && !FCTX.br && !FCTX.cat) { const ev = E && E.ev !== null ? E.ev : kapsamEv(F); l = l.filter(x => EVK.has(x.p) === ev); }   // Dipbu Home ile moda karışmaz
    if (skip !== "k" && F.k !== "all") l = l.filter(x => EVK.has(x.p) || kimeUyar(x, F.k));   // ev ürününde kadın/erkek ayrımı yok
    if (skip !== "y" && skip !== "k" && F.y.length && F.k === "cocuk") l = l.filter(x => (x.age || []).some(a => F.y.includes(a)));
    if (E) l = qApply(l, E.Q);
    if (skip !== "u" && F.u.length) l = l.filter(x => F.u.includes(x.p));
    if (skip !== "t" && F.t && hazir && hazir === SUZ) { const kod = altKod(F); if (kod) l = l.filter(x => x.at === kod); }   // alt tür yalnızca dizin satırlarında var
    if (skip !== "b" && F.b.length) l = l.filter(x => (x.szt || []).some(t => F.b.includes(t)));   // seçili bedenlerden biri stokta olmalı; beden bilgisi olmayan ürün gösterilmez
    if (skip !== "m" && F.m.length) l = l.filter(x => F.m.includes(x.b));
    if (skip !== "r" && F.r.length) { const mk = renkMaske(F.r); if (mk) l = l.filter(x => (x.rk || 0) & mk); }   // rengi bilinmeyen ürün renk süzgecinde görünmez
    if (skip !== "i" && F.i) l = l.filter(x => discOK(x, F.i));
    if (skip !== "f" && F.f) l = l.filter(x => x.eff <= F.f);
    if (skip !== "f" && F.fa) l = l.filter(x => x.eff >= F.fa);
    if (skip !== "d" && F.d) l = l.filter(x => x.ger);
    if (skip !== "z" && F.z) l = l.filter(x => F.z === "g" ? son24(x) : F.z === "d" ? x.dipmi : x.dd >= 0 && x.dd <= (F.z === "h" ? 7 : 30));
    return skip ? l : tekle(l);   // süzgeçten SONRA: "kırmızı" seçilince modelin kırmızısı kalır
  }
  /* Seçenek sayıları model başına: bir seçeneğin sayısı, o seçenek uygulanınca listede kalacak kart sayısıdır
     (modelin renklerinden biri uyuyorsa model bir kez sayılır). skip'li fApply bu yüzden tekillenmemiş döner. */
  function cntM(l, f) {
    const m = {}, gor = new Set();
    l.forEach(x => { const k = x.md ? x.s + "|" + x.md + "|" + x.p : ""; f(x).forEach(v => { if (k) { const kk = v + "\u0001" + k; if (gor.has(kk)) return; gor.add(kk); } m[v] = (m[v] || 0) + 1; }); });
    return m;
  }
  const sayM = (l, f) => tekle(l.filter(f)).length;
  /* Aynı modelin renkleri (tools/feed/model.js) listede tek kart. Modelin Dipbu'nun ölçtüğü bir rengi varsa kartta o
     renk durur (indirimi ölçülmüş olan); yoksa ilk gelen. Diğer renkler ürün sayfasında seçilir. Anahtara kategori de
     girer: sayılar kategori başına hazırlanan dizinle (KATINDEX.t) birebir tutsun. */
  function tekle(l) {
    if (!l.some(x => x.md)) return l;
    const dipK = new Set(); l.forEach(x => { if (x.md && !x.kat) dipK.add(x.s + "|" + x.md + "|" + x.p); });
    const g = new Set();
    return l.filter(x => { if (!x.md) return true; const k = x.s + "|" + x.md + "|" + x.p; if (x.kat && dipK.has(k)) return false; if (g.has(k)) return false; g.add(k); return true; });
  }
  /* ===== Liste =====
     Ana sayfa, kategori, marka, mağaza ve arama aynı listeyi kullanır: bütün mağazaların stoktaki bütün ürünleri;
     Dipbu'nun ölçtüğü ürünler kendi ölçümleriyle. Eskiden "Dip fiyatlar" ve "Tüm ürünler" iki ayrı listeydi, süzgeçler
     ikisinde farklı çalışıyordu. Şimdi tek düzen (büyük alışveriş uygulamalarının alışılmış düzeni):
       · üstte Sırala ve Filtrele, yanında tek dokunuşluk süzgeçler: Son 24 saat, Dipbu onaylı, Beden, Marka, Kategori…
       · her süzgeç kendi sayfasında; her seçeneğin yanında o seçimle kaç ürün kaldığı yazar,
       · uygulanan süzgeçler listenin üstünde tek tek kaldırılır.
     Ana sayfada hiçbir süzgeç yokken Dipbu'nun seçtiği indirimler gelir ve anında açılır; süzgeç ya da sıralama
     seçilince arama bütün katalogda yapılır, Dipbu'nun seçtikleri yine önce gelir. */
  const fCount = F => (F.k === "cocuk" ? F.y.length : 0) + (FCTX.cat ? 0 : F.u.length) + (F.t ? 1 : 0) + F.b.length + F.m.length + F.r.length + (F.i ? 1 : 0) + (F.f || F.fa ? 1 : 0) + (F.d ? 1 : 0) + (F.z ? 1 : 0);
  const szLabel = t => { const g = t.slice(0, 1), v = t.slice(2); return g === "e" ? v : g === "a" ? v + " numara" : /[a-zğüşöçı]/i.test(v) && v.length > 4 ? v : v + " beden"; };
  const I_FILTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 5h-7M10 5H3M21 12h-9M8 12H3M21 19h-5M12 19H3M14 3v4M8 10v4M16 17v4"/></svg>';
  const I_SORT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>';
  const I_DOWN = '<svg class="dn" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const F_FIYAT = [[0, 500], [500, 1000], [1000, 2500], [2500, 5000], [5000, 0]];
  const fiyatAd = (a, b) => a && b ? tl(a) + " – " + tl(b) : b ? tl(b) + " ve altı" : a ? tl(a) + " ve üzeri" : "";
  const indirimAd = v => v === 1 ? "İndirimli" : v ? "%" + v + " ve üzeri" : "";
  const zAd = z => z === "g" ? "Son 24 saatte düşen" : z === "h" ? "Bu hafta düşenler" : z === "a" ? "Bu ay düşenler" : z === "d" ? "Dip fiyat" : "";
  const altAd = F => { const l = altListe(FCTX.cat ? Object.assign({}, F, { u: [FCTX.cat] }) : F), e = l && l.find(x => x[0] === F.t); return e ? e[1] : F.t; };
  const renkAd = v => (renkPalet().find(e => e[0] === v) || [0, v])[1];
  // Ana sayfa akışı: süzgeç, sıralama ve arama yok (yalnızca cinsiyet). Dipbu'nun seçtikleri anında gelir.
  const akisMi = F => FCTX.base === "#/" && !FCTX.store && !FCTX.br && !FCTX.cat && !F.q && !F.s && !F.u.length && !F.t && !F.b.length && !F.m.length && !F.r.length && !F.i && !F.f && !F.fa && !F.d && !F.z && !F.y.length;
  // Yalnızca Dipbu'nun ölçtüğü ürünlerde anlamlı süzgeç: sonuç her zaman dip listesinin içindedir, katalog beklenmez
  const dipYeter = F => !!(F.d || F.z);
  /* Önerilen sıra (katalogda): Dipbu'nun seçtikleri ana sayfadaki sırasıyla önce, sonra indirimli ürünler, en son
     indirimsizler. Böylece ana sayfa akışından süzgeçli listeye geçince ilk ürünler yer değiştirmez. */
  function onerilen(l, F) {
    const dip = [], ind = [], tam = [];
    l.forEach(x => (!x.kat ? dip : x.pct > 0 ? ind : tam).push(x));
    return recoSakli(dip, F).concat(ind, tam);
  }
  function findsView(params) {
    const F = fNorm(params), gerek = Math.max(60, F.n || 60);
    const akis = akisMi(F);
    // Kaynak: dip listesi (anında; akışta ve yalnızca ölçüme dayalı süzgeçte) ya da bütün katalog (süzgeç dizini)
    FCTX.katTum = false; FCTX.src = null; FCTX.dizin = false; FCTX.metin = false; FCTX.yukleniyor = false; FCTX.qe = null;
    let l = akis || dipYeter(F) ? fApply(F) : null, dipBitti = false;
    if (!l || (akis && gerek > l.length)) {
      const dipL = l;
      katKaynakKur(FCTX.cat || "");
      FCTX.dizin = true; FCTX.metin = qMetin(qParse(F.q)); FCTX.gerek = Infinity;
      l = fApply(F);
      if (dipL && FCTX.yukleniyor) { l = dipL; FCTX.yukleniyor = false; dipBitti = true; }   // akışın sonu: katalog gelene kadar dip listesi kalır
    }
    /* Alt tür (v166): seçili tür artık listede yoksa (günlük yeniden hesaplamada elendi) ya da diğer süzgeçlerle (cinsiyet, beden…)
       hiç ürünü kalmadıysa çipi gizlenir ve seçim bırakılır: kategorinin o süzgeçlerdeki bütün ürünleri "Hepsi" ile görünür, adres de
       buna göre düzeltilir (geri tuşu ve paylaşılan bağlantı aynı görünümü açar). Dizin inmeden karar verilmez. */
    if (F.t && FCTX.dizin && Array.isArray(SUZ) && !FCTX.yukleniyor && (FCTX.cat || F.u.length === 1)) {
      const Fk = FCTX.cat ? Object.assign({}, F, { u: [FCTX.cat] }) : F;
      if (!altListe(Fk) || !altKod(Fk) || !l.length) {
        F.t = ""; l = fApply(F);
        const h = findsLink(F);
        if (parse(routeNow()).params.t !== undefined) { try { history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h; } catch (e) {} }
      }
    }
    const E = F.q ? FCTX.qe || { Q: qParse(F.q), not: "" } : null, Q = E ? E.Q : qParse("");
    const sir = F.s || (E && E.Q.sort) || "";   // arama gevşetilip fiyat şartı kalktıysa en ucuzlar önce
    if (!sir) l = FCTX.dizin && !dipBitti ? onerilen(l, F) : recoSakli(l, F);
    if (!sir && F.q) l = qSirala(l, Q);                    // aramada adında geçen ve aranan kategorideki ürün öne
    /* Aynı modelin renkleri tek karttır: önce sıralanır, sonra teke indirilir. Böylece "En düşük fiyat"ta kart modelin en ucuz
       rengini gösterir (eskiden rastgele bir rengi kalıyor, daha ucuz renk listede görünmüyordu). */
    const olcut = { ucuz: (a, b) => a.eff - b.eff || b.pct - a.pct, pahali: (a, b) => b.eff - a.eff || b.pct - a.pct, indirim: (a, b) => b.pct - a.pct || a.eff - b.eff }[sir];
    if (olcut) l = FCTX.yukleniyor ? l : tekle((FCTX.dizin && !dipBitti ? fApply(F, "sira") : l).slice().sort(olcut));
    if (sir === "yeni") l = l.slice().sort((a, b) => dusAn(b) - dusAn(a) || b.pct - a.pct);
    const qNot = E && E.not && !FCTX.yukleniyor ? '<p class="qnot" role="status">' + E.not + (/bulamadık|Hepsi birden/.test(E.not) ? ' <button class="qnot-ai" data-aigonder="' + esc(F.q) + '">' + I.spark + "Dipbu AI'a sor</button>" : "") + "</p>" : "";
    const qSaw = Q.et.length ? '<div class="qsaw"><span class="qsaw-l">Aramanı şöyle anladım</span>' + Q.et.filter(e => !(Q.sort && sir !== Q.sort && e.indexOf("Önce ") === 0)).map(e => '<span class="qsaw-c">' + esc(e) + "</span>").join("") +   // sıralama elle değiştirildiyse aramadaki yazılmaz
      (Q.words.length ? '<span class="qsaw-w">' + Q.words.map(w => "\u201c" + esc(qGoster(w, F.q, findsRaw())) + "\u201d").join(" ") + " araması</span>" : "") + "</div>" : "";
    // Aranan şey bir mağazanın adıysa mağaza sayfasına kısa yol
    const qMag = F.q && (FCTX.base === "#/" || FCTX.base === "#/ev") ? Object.keys(BRANDS).find(k => katTotal(k) > 0 && Q.words.length && norm(BRANDS[k].name).split(/[^a-z0-9]+/).filter(w => w.length > 2).every(w => Q.words.includes(w))) : "";
    const qKopru = qMag ? '<div class="more-row"><a class="btn line block" href="#/marka/' + qMag + '">' + esc(BRANDS[qMag].name) + " mağazasının sayfasına git" + I.chev + "</a></div>" : "";
    const sayi = l.length, shown = Math.min(sayi, gerek);
    const daha = akis && !FCTX.dizin ? true : sayi > shown;   // akışın sonunda katalog devam eder
    const html =
      listeAltTur(F) + listeCubuk(F) + listeUygulanan(F) + qNot + qSaw +
      (FCTX.yukleniyor ? '<p class="lsay">Ürünler yükleniyor…</p><div class="pgrid">' + ISK_KART.repeat(6) + "</div>" : sayi
        ? (akis ? '<p class="lsay">En iyi indirimler önce</p>' : '<p class="lsay"><b>' + sayi.toLocaleString("tr-TR") + "</b> ürün" + (F.b.length || Q.sz.length ? ", " + (Q.sz.length && !F.b.length ? "aradığın" : "seçtiğin") + " beden stokta" : "") + (F.d ? ", fiyatı son 30 günde düştü" : "") + "</p>") +
          '<div class="pgrid">' + l.slice(0, shown).map(x => { const t = katCoz(x); return t ? findCard(t, F.b) : t === null ? ISK_KART : ""; }).join("") + "</div>" +
          (l.slice(shown, shown + 24).forEach(x => { if (x.hafif) katCoz(x); }), "") +   // sonraki sayfanın dosyaları önden istenir
          (dipBitti ? '<p class="lsay">Diğer ürünler yükleniyor…</p>' : daha ? '<div class="more-row"><button class="btn line block" data-more="' + (shown + 60) + '">Daha fazla göster' + (akis && !FCTX.dizin ? "" : " (" + (sayi - shown).toLocaleString("tr-TR") + " ürün daha)") + "</button></div>" : "") +
          qKopru +
          '<p class="note">Fiyat ve stok mağazada değişebilir. <a href="#/hakkinda">İndirimi nasıl ölçüyoruz?</a></p>'
        : F.d && !FCTX.store && !FCTX.br && kapsamEv(F) && !F.q ? empty("", "Ev ürünlerinde henüz ölçülmüş düşüş yok", "Fiyatları " + EV_IZLEME + " beri ölçüyoruz.", findsLink(F, { d: 0, n: 0 }), "Bütün ev ürünleri") + qKopru
        : katInmedi() ? yuklenemedi("Ürünler yüklenemedi")
        : !F.q && !fCount(F) ? (F.k !== "all" && !kapsamEv(F) ? empty("", "Bu seçimde ürün yok", "", findsLink({ k: "all" }), "Hepsini göster")
          : empty("", "Şu an ürün yok", "", "#/kategoriler", "Kategorilere dön")) + qKopru
        : empty("", "Bu seçimlere uyan ürün yok", (F.z === "g" ? "Son 24 saatte ölçümümüzle doğrulanmış düşüş yok. " : F.b.length ? "Seçtiğin beden stokta görülen ürün kalmadı. " : "") + "Bir süzgeci kaldır ya da aramayı değiştir.", findsLink({ k: F.k }), "Süzgeçleri temizle") + qKopru);
    return { html, total: sayi, akis, q: F.q };
  }
  /* Üst çubuk: Sırala, Filtrele ve tek dokunuşluk süzgeçler. Seçili süzgeç dolu (siyah) görünür, üzerinde seçimi yazar.
     Son 24 saat ve Dipbu onaylı doğrudan açılıp kapanır (yanlarında o an kaç ürün olduğu yazar); diğerleri kendi seçenek
     sayfasını açar. Çubuk kaydırırken üstte kalır. */
  function listeCubuk(F) {
    const nF = fCount(F), sAd = (F_SORT.find(x => x[0] === F.s) || F_SORT[0])[1];
    const coklu = (ad, l, f) => l.length === 1 ? f(l[0]) : ad + " (" + l.length + ")";
    const dugme = (v, ad, on, deger) => '<button class="lb' + (on ? " on" : "") + '" data-fopen="' + v + '" aria-haspopup="dialog">' + esc(on ? deger : ad) + I_DOWN + "</button>";
    const tg = (k, v, ad, n, on, zorla) => n || on || zorla ? '<a class="lb tg' + (on ? " on" : "") + '" href="' + findsLink(F, on ? { [k]: k === "z" ? "" : 0, n: 0 } : Object.assign({ [k]: v, n: 0 }, k === "z" ? { d: 0 } : { z: "" })) + '" aria-pressed="' + on + '">' + ad + (n ? ' <span class="n">' + n.toLocaleString("tr-TR") + "</span>" : "") + "</a>" : "";
    /* Çipteki sayı, çipe dokununca açılacak listenin sayısıdır: "Son 24 saat" ile "Dipbu onaylı" birbirini kapatır (biri seçilince
       öteki kalkar), bu yüzden sayı öteki kapalıyken hesaplanır. Eskiden seçiliyken ve değilken farklı sayı görünüyordu. */
    const ILK = !!window.DIPBU_ILK;   // sayılar tam listeyle yazılır
    const n24 = FCTX.yukleniyor || ILK ? 0 : sayM(fApply(Object.assign({}, F, { d: 0 }), "z"), son24), nD = FCTX.yukleniyor || ILK ? 0 : sayM(fApply(Object.assign({}, F, { z: "" }), "d"), x => x.ger);
    const tekKat = FCTX.cat || (F.u.length === 1 ? F.u[0] : "");
    const tur = tekKat && altListe(Object.assign({}, F, { u: [tekKat] }));
    return '<div class="lbar" role="toolbar" aria-label="Sırala ve süz">' +
      '<button class="lb' + (F.s ? " on" : "") + '" data-fsrt aria-haspopup="dialog">' + I_SORT + esc(F.s ? sAd : "Sırala") + "</button>" +
      '<button class="lb' + (nF ? " on" : "") + '" data-fopen="" aria-haspopup="dialog">' + I_FILTER + "Filtrele" + (nF ? " <b>" + nF + "</b>" : "") + "</button>" +
      tg("z", "g", "Son 24 saatte düşen", n24, F.z === "g", ILK) + tg("d", 1, "Dipbu onaylı", nD, !!F.d, ILK || !FCTX.store && !FCTX.br && kapsamEv(F)) +
      dugme("b", bedenAd(F), F.b.length > 0, coklu(bedenAd(F), F.b, v => v.slice(2))) +
      dugme("m", "Marka", F.m.length > 0, coklu("Marka", F.m, v => v)) +
      (FCTX.cat ? (tur ? dugme("t", "Tür", !!F.t, altAd(F)) : "") : dugme("u", "Kategori", F.u.length > 0, coklu("Kategori", F.u, v => PMAP[v].name))) +
      dugme("f", "Fiyat", !!(F.f || F.fa), fiyatAd(F.fa, F.f)) +
      dugme("i", "İndirim", !!F.i, indirimAd(F.i)) +
      (renkPalet().length ? dugme("r", "Renk", F.r.length > 0, coklu("Renk", F.r, renkAd)) : "") +
      "</div>";
  }
  // Uygulanan süzgeçler: her biri tek dokunuşla kalkar
  function listeUygulanan(F) {
    const drop = (k, v) => findsLink(F, { [k]: Array.isArray(F[k]) ? F[k].filter(x => x !== v) : k === "z" ? "" : 0, n: 0 });
    const act = [].concat(
      FCTX.cat ? [] : F.u.map(v => [PMAP[v].name, findsLink(F, { u: F.u.filter(x => x !== v), t: "", n: 0 })]),
      F.t ? [[altAd(F), findsLink(F, { t: "", n: 0 })]] : [],
      F.k === "cocuk" ? F.y.map(v => [AGES.find(a => a[0] === v)[1], drop("y", v)]) : [],
      F.b.map(v => [szLabel(v), drop("b", v)]), F.m.map(v => [v, drop("m", v)]), F.r.map(v => [renkAd(v), drop("r", v)]),
      F.f || F.fa ? [[fiyatAd(F.fa, F.f), findsLink(F, { f: 0, fa: 0, n: 0 })]] : [],
      F.i ? [[indirimAd(F.i), drop("i")]] : [], F.d ? [["Dipbu onaylı", drop("d")]] : [], F.z ? [[zAd(F.z), drop("z")]] : []);
    if (!act.length) return "";
    return '<div class="lact">' + act.map(a => '<a class="lc" href="' + a[1] + '" aria-label="' + esc(a[0]) + ' süzgecini kaldır">' + esc(a[0]) + I.x + "</a>").join("") +
      (act.length > 1 ? '<a class="lc clr" href="' + findsLink({ k: F.k, q: F.q, s: F.s }) + '">Hepsini kaldır</a>' : "") + "</div>";
  }
  /* Mağazanın kategorileri: listenin üstünde tek dokunuşluk çipler. Sıra mağazadaki ürün sayısına göredir ve süzgeçle değişmez;
     yanındaki sayı diğer süzgeçlerle birlikte kesindir, ürünü kalmayan kategori gizlenir. Birden çok kategori Filtrele'den seçilir. */
  function magazaKat(F) {
    const l = katCats(FCTX.store).map(x => x[0]); if (l.length < 2) return "";
    katKaynakKur(""); FCTX.dizin = true; FCTX.metin = qMetin(qParse(F.q)); FCTX.gerek = Infinity;
    const r = fApply(F, "u"), bekle = FCTX.yukleniyor, c = bekle ? {} : cntM(r, x => [x.p]);
    const cip = l.filter(k => bekle || c[k] || F.u.includes(k)).map(k => { const on = F.u.includes(k);
      return '<a class="ac' + (on ? " on" : "") + '" href="' + findsLink(F, { u: on ? F.u.filter(x => x !== k) : [k], t: "", n: 0 }) + '"' + (on ? ' aria-current="true"' : "") + ">" + esc(PMAP[k].name) + (bekle ? "" : ' <span class="n">' + (c[k] || 0).toLocaleString("tr-TR") + "</span>") + "</a>"; }).join("");
    return cip ? '<nav class="falt mkat" aria-label="Mağazanın kategorileri"><a class="ac' + (F.u.length ? "" : " on") + '" href="' + findsLink(F, { u: [], t: "", n: 0 }) + '">Tümü</a>' + cip + "</nav>" : "";
  }
  // Alt türler (Sneaker, Topuklu, Saat, Küpe…): tek kategori seçiliyken, katalog dizini hazırsa. Sayılar diğer süzgeçlerle birlikte kesindir.
  function listeAltTur(F) {
    const tekKat = FCTX.cat || (F.u.length === 1 ? F.u[0] : "");
    const F2 = tekKat ? Object.assign({}, F, { u: [tekKat] }) : F;
    const al = tekKat && FCTX.dizin && Array.isArray(SUZ) ? altListe(F2) : null; if (!al) return "";
    const say = cntM(fApply(F2, "t"), x => x.at ? [x.at] : []);
    const cip = al.map((e, i) => say[i + 1] || F.t === e[0] ? '<a class="ac' + (F.t === e[0] ? " on" : "") + '" href="' + findsLink(F, { t: F.t === e[0] ? "" : e[0], n: 0 }) + '"' + (F.t === e[0] ? ' aria-current="true"' : "") + ">" + esc(e[1]) + ' <span class="n">' + (say[i + 1] || 0).toLocaleString("tr-TR") + "</span></a>" : "").join("");
    return cip ? '<div class="falt"><a class="ac' + (F.t ? "" : " on") + '" href="' + findsLink(F, { t: "", n: 0 }) + '">Hepsi</a>' + cip + "</div>" : "";
  }
  /* Kimin için + Home: liste ekranlarının en üstünde. Cinsiyet seçimi telefonda hatırlanır (bütün listeler ve kampanyalar ona göre
     gelir). Home, ev ürünlerinin bölümüdür (#/ev, Dipbu Home): orada cinsiyet sekmeleri moda listesine döner. */
  // Katalogda ev ürünü var mı (dizin inmeden mağaza listesine göre; inince kesin)
  const evVar = () => { const m = (window.KATINDEX || {}).m; return m ? Object.values(m).some(o => Object.keys(o).some(k => EVK.has(k))) : Object.values(BRANDS).some(b => b.kind === "ev"); };
  const kimSekme = F => {
    const ev = !FCTX.store && !FCTX.br && kapsamEv(F);
    return '<nav class="ltabs" aria-label="Bölüm">' + WHO.map(w => { const on = !ev && F.k === w[0];
      // Kategori sayfasında: kategori o cinsiyetin kategori satırında yoksa Dipbu sayfası o cinsiyetle açılır (v167)
      const yok = !ev && w[0] !== "all" && FCTX.cat && !EVK.has(FCTX.cat) && !kisayolKatlar(w[0]).keys.includes(FCTX.cat);
      return '<a class="lt' + (on ? " on" : "") + '" href="' + (ev ? "#/" + (w[0] !== gender ? "?k=" + w[0] : "") : yok ? "#/?k=" + w[0] : findsLink(F, { k: w[0], y: [], n: 0 })) + '" data-gtab="' + w[0] + '"' + (on ? ' aria-current="page"' : "") + ">" + w[1] + "</a>"; }).join("") +
      (ev || evVar() ? '<a class="lt lt-ev' + (ev ? " on" : "") + '" href="#/ev"' + (ev ? ' aria-current="page"' : "") + ">Home</a>" : "") + "</nav>";
  };
  // Ev ürünlerinde beden yerine ölçü yazılır; ev bölümünde "Kimin için" sorulmaz
  const olcuMu = F => { if (FCTX.cat) return EVK.has(FCTX.cat); if (FCTX.store) return (BRANDS[FCTX.store] || {}).kind === "ev"; if (FCTX.br) { const l = fApply(F, "b"); return l.length > 0 && l.every(evMi); } return kapsamEv(F); };
  const bedenAd = F => olcuMu(F) ? "Ölçü" : "Beden";
  /* ===== Filtrele ve Sırala sayfaları =====
     Filtrele iki katlıdır: önce süzgeç başlıkları (seçili olan sağda yazar), dokununca o süzgecin seçenekleri.
     Listedeki Beden, Marka… düğmeleri doğrudan o süzgecin seçeneklerini açar. Seçim taslakta (FD) durur, "N ürünü göster"
     ile uygulanır. Sayılar her zaman bütün katalogdan (süzgeç dizininden) hesaplanır: uygulanınca liste de oradan gelir. */
  const FOPEN = {};   // açılmış uzun listeler (tüm bedenler)
  let FD = null, FV = { v: "", tek: false };
  const F_BASLIK = { "": "Filtrele", k: "Kimin için", u: "Kategori", t: "Tür", b: "Beden", m: "Marka", f: "Fiyat", i: "İndirim", r: "Renk" };
  const sheetIcin = (F, fn) => { const e = FCTX.sheetDizin; FCTX.sheetDizin = !qMetin(qParse(F.q)) || (!!suzRows() && adlarDurum() === true); try { return fn(); } finally { FCTX.sheetDizin = e; } };
  const sheetBekliyor = F => suzRows() === null || (qMetin(qParse(F.q)) && !!suzRows() && adlarDurum() === null);
  function fSheetBody(F) {
    if (sheetBekliyor(F)) return '<p class="fs-wait">Seçenekler yükleniyor…</p>';
    return sheetIcin(F, () => fGovde(F));
  }
  const satirS = (v, ad, deger) => '<button class="fsr" data-fview="' + v + '"><span class="fsr-l">' + ad + '</span><span class="fsr-v' + (deger ? " on" : "") + '">' + esc(deger || "Tümü") + "</span>" + I.chev + "</button>";
  const anahtarS = (k, v, ad, alt, n, on) => '<button class="fsr tog' + (on ? " on" : "") + '" data-f="' + k + '" data-v="' + v + '" role="switch" aria-checked="' + on + '"' + (!n && !on ? " disabled" : "") + '><span class="fsr-l">' + ad + "<small>" + alt + '</small></span><span class="n">' + n.toLocaleString("tr-TR") + '</span><i class="sw" aria-hidden="true"></i></button>';
  const secS = (k, v, ad, n, on, tur) => '<button class="fo2 ' + (tur || "chk") + (on ? " on" : "") + '" data-f="' + k + '" data-v="' + esc(v) + '" role="' + (tur === "rad" ? "radio" : "checkbox") + '" aria-checked="' + on + '"' + (!n && !on ? " disabled" : "") + ">" +
    (tur === "rad" ? "" : '<i class="cb" aria-hidden="true"></i>') + '<span class="fo2-l">' + esc(ad) + "</span>" + (n != null ? '<span class="n">' + n.toLocaleString("tr-TR") + "</span>" : "") + (tur === "rad" ? '<i class="rb" aria-hidden="true"></i>' : "") + "</button>";
  // Bedenler: önce herkesin tanıdığı bedenler (XS–3XL, 34–56); mağazaya özgü kodlar "Diğer bedenler"de
  const anaBeden = v => SZ_ORDER.includes(v) || /^\d{1,2}(-\d{1,2})? (Yaş|Ay)$/.test(v) || /^\d{2}(\.5|,5)?$/.test(v) || /^\d{2}[-\/]\d{2}$/.test(v);
  function fGovde(F) {
    const v = FV.v;
    if (v === "k") {
      const l = fApply(F, "k"), cY = F.k === "cocuk" ? cntM(fApply(F, "y"), x => x.age || []) : {};
      // Kayıtlı profiller (Bedenlerim) burada: profil kişiyi, bedenlerini ve markalarını birlikte seçer
      const kisi = KISILER.length ? '<h3 class="fs-h">Kişilerim</h3><div class="fs-kisi">' + KISILER.map(k => '<button class="kisi-b" data-fkisi="' + esc(k.id) + '"><b>' + esc(k.ad) + "</b><span>" + esc(kisiOzet(k) || "beden yok") + "</span></button>").join("") + "</div>" : "";
      return kisi + (kisi ? '<h3 class="fs-h">Kimin için</h3>' : "") + '<div class="fs-list">' + WHO.map(w => secS("k", w[0], w[1], sayM(l, x => kimeUyar(x, w[0])), F.k === w[0], "rad")).join("") + "</div>" +
        (F.k === "cocuk" ? '<h3 class="fs-h">Yaş</h3><div class="fs-list">' + AGES.map(a => secS("y", a[0], a[1], cY[a[0]] || 0, F.y.includes(a[0]))).join("") + "</div>" : "");
    }
    if (v === "u") {
      const c = cntM(fApply(F, "u"), x => [x.p]), keys = Object.keys(c).concat(F.u.filter(k => !c[k])).sort((a, b) => (c[b] || 0) - (c[a] || 0));
      return '<div class="fs-list">' + keys.map(k => secS("u", k, PMAP[k].name, c[k] || 0, F.u.includes(k))).join("") + "</div>";
    }
    if (v === "t") {
      const tekKat = FCTX.cat || F.u[0], F2 = Object.assign({}, F, { u: [tekKat] }), al = altListe(F2) || [];
      const l = fApply(F2, "t"), c = cntM(l, x => x.at ? [x.at] : []);
      return '<div class="fs-list">' + secS("t", "", "Hepsi", tekle(l).length, !F.t, "rad") + al.map((e, i) => secS("t", e[0], e[1], c[i + 1] || 0, F.t === e[0], "rad")).join("") + "</div>";
    }
    if (v === "b") {
      const cB = cntM(fApply(F, "b"), x => x.szt || []);
      const secKat = FCTX.cat ? [FCTX.cat] : F.u, ayk = k2 => k2 === "ayakkabi" || k2 === "bot";
      const gosterA = !secKat.length || secKat.some(ayk), gosterG = F.k !== "cocuk" && (!secKat.length || secKat.some(k2 => !ayk(k2))), gosterC = F.k === "cocuk" || F.k === "all";
      const grup = (g, ad) => {
        const hepsi = sortSizes(Object.keys(cB).filter(t => t.slice(0, 2) === g + ":" && (cB[t] >= 2 || F.b.includes(t))).concat(F.b.filter(t => t.slice(0, 2) === g + ":" && !cB[t])).filter((x, i, a) => a.indexOf(x) === i).map(t => t.slice(2)));
        if (!hepsi.length) return "";
        const top = hepsi.reduce((n, x) => n + (cB[g + ":" + x] || 0), 0), esik = Math.max(5, top * 0.01);
        const ana = hepsi.filter(x => F.b.includes(g + ":" + x) || (anaBeden(x) && (cB[g + ":" + x] || 0) >= esik)), acik = FOPEN["b" + g] || ana.length < 4, liste = acik ? hepsi : ana;
        return (ad ? '<h3 class="fs-h">' + ad + "</h3>" : "") + '<div class="szg' + (g === "e" ? " olcu" : "") + '">' + liste.map(x => { const t = g + ":" + x, on = F.b.includes(t); return '<button class="szb' + (on ? " on" : "") + (cB[t] ? "" : " zero") + '" data-f="b" data-v="' + esc(t) + '" aria-pressed="' + on + '">' + esc(x) + "</button>"; }).join("") + "</div>" +
          (hepsi.length > ana.length && ana.length >= 4 ? '<button class="fmore" data-fmore="b' + g + '">' + (acik ? "Daha az göster" : "Diğer bedenler (" + (hepsi.length - ana.length) + ")") + "</button>" : "");
      };
      const ev = olcuMu(F);
      const govde = (ev ? "" : (gosterG ? grup("g", "Giyim bedeni") : "") + (gosterA ? grup("a", "Ayakkabı numarası") : "") + (gosterC ? grup("c", "Çocuk bedeni") : "")) + grup("e", ev ? "" : "Ölçü");   // ev bölümünde başlık zaten "Ölçü"
      if (ev) return (govde || '<p class="fs-wait">Bu seçimde ölçü bilgisi olan ürün yok.</p>');
      return (govde || '<p class="fs-wait">Bu seçimde beden bilgisi olan ürün yok.</p>') + (KISILER.length ? "" : '<p class="fs-not"><a href="#/kisi/yeni">Bedenlerini kaydet</a></p>');
    }
    if (v === "m") {
      const c = cntM(fApply(F, "m"), x => [x.b]), hepsi = Object.keys(c).concat(F.m.filter(k => !c[k]));
      const abc = hepsi.slice().sort((a, b) => a.localeCompare(b, "tr")), pop = hepsi.slice().sort((a, b) => (c[b] || 0) - (c[a] || 0)).slice(0, 8);
      const satir = k => secS("m", k, k, c[k] || 0, F.m.includes(k));
      return '<label class="search-field fq">' + I.search + '<span class="sr">Marka ara</span><input type="search" spellcheck="false" data-fq placeholder="Marka ara (' + hepsi.length + ' marka)" autocomplete="off"></label>' +
        (F.m.length ? '<div class="fs-list fq-sec"><h3 class="fs-h">Seçili</h3>' + F.m.map(satir).join("") + "</div>" : "") +
        (hepsi.length > 14 ? '<div class="fs-list fq-sec"><h3 class="fs-h">En çok ürünü olanlar</h3>' + pop.map(satir).join("") + "</div>" : "") +
        '<div class="fs-list fq-tum"><h3 class="fs-h">' + (hepsi.length > 14 ? "Bütün markalar (A–Z)" : "Markalar") + "</h3>" + abc.map(satir).join("") + '<p class="fs-wait fq-yok" hidden>Bu adla marka yok.</p></div>';
    }
    if (v === "f") {
      const l = fApply(F, "f");
      return '<div class="fs-list">' + F_FIYAT.map(([a, b]) => secS("fp", a + "-" + b, fiyatAd(a, b), sayM(l, x => (!a || x.eff >= a) && (!b || x.eff <= b)), (F.fa || 0) === a && (F.f || 0) === b, "rad")).join("") + "</div>" +
        '<h3 class="fs-h">Kendi aralığın</h3><div class="fs-aralik"><label><span>En az</span><input inputmode="numeric" pattern="[0-9]*" data-fprice="fa" value="' + (F.fa || "") + '" placeholder="0"></label><span class="tire">–</span>' +
        '<label><span>En çok</span><input inputmode="numeric" pattern="[0-9]*" data-fprice="f" value="' + (F.f || "") + '" placeholder="Sınır yok"></label><span class="tl">TL</span></div>' +
        '<p class="fs-not">Varsa sepet fiyatı esas alınır.</p>';
    }
    if (v === "i") {
      const l = fApply(F, "i");
      return '<div class="fs-list">' + [1, 30, 50, 70].map(i => secS("i", i, indirimAd(i), sayM(l, x => discOK(x, i)), F.i === i, "rad")).join("") + "</div>";
    }
    if (v === "r") {
      const P = renkPalet(), c0 = cntM(fApply(F, "r"), x => { const m2 = x.rk || 0, o = []; if (m2) for (let i = 0; i < P.length; i++) if (m2 & (1 << i)) o.push(i); return o; });
      return '<div class="rnk">' + P.map((e, i) => { const n = c0[i] || 0, on = F.r.includes(e[0]); return n || on ? '<button class="rnb' + (on ? " on" : "") + '" data-f="r" data-v="' + e[0] + '" aria-pressed="' + on + '"><i class="rd' + (e[2] ? "" : " cok") + '"' + (e[2] ? ' style="background:' + esc(e[2]) + '"' : "") + '></i><span>' + esc(e[1]) + '</span><span class="n">' + n.toLocaleString("tr-TR") + "</span></button>" : ""; }).join("") + "</div>";
    }
    // Ana sayfa: başlıklar ve iki tek dokunuşluk süzgeç
    const l24 = fApply(F, "z"), lD = fApply(F, "d");
    const tekKat = FCTX.cat || (F.u.length === 1 ? F.u[0] : ""), tur = tekKat && altListe(Object.assign({}, F, { u: [tekKat] }));
    return '<div class="fs-list">' +
      anahtarS("z", "g", "Son 24 saatte düşen", "Yalnızca Dipbu onaylı", sayM(l24, son24), F.z === "g") +
      anahtarS("d", 1, "Dipbu onaylı", "Fiyatı son 30 günde düşenler", sayM(lD, x => x.ger), !!F.d) +
      (olcuMu(F) ? "" : satirS("k", "Kimin için", F.k !== "all" ? GENDER_LABEL[F.k] + (F.k === "cocuk" && F.y.length ? ", " + F.y.map(y => AGES.find(a => a[0] === y)[1]).join(", ") : "") : "")) +
      (FCTX.cat ? (tur ? satirS("t", "Tür", F.t ? altAd(F) : "") : "") : satirS("u", "Kategori", F.u.map(k => PMAP[k].name).join(", "))) +
      (!FCTX.cat && tur ? satirS("t", "Tür", F.t ? altAd(F) : "") : "") +
      satirS("b", bedenAd(F), F.b.map(t => t.slice(2)).join(", ")) +
      satirS("m", "Marka", F.m.join(", ")) +
      satirS("f", "Fiyat", fiyatAd(F.fa, F.f)) +
      satirS("i", "İndirim", indirimAd(F.i)) +
      (renkPalet().length ? satirS("r", "Renk", F.r.map(renkAd).join(", ")) : "") + "</div>";
  }
  const fSayi = F => sheetBekliyor(F) ? -1 : sheetIcin(F, () => fApply(F).length);
  function fCta(F) { const n = fSayi(F); return n < 0 ? "Yükleniyor…" : n ? n.toLocaleString("tr-TR") + " ürünü göster" : "Uyan ürün yok"; }
  // Bu sayfadaki seçimi temizle: başlıklar sayfasında hepsi, bir süzgecin sayfasında yalnızca o süzgeç
  const fTemiz = (F, v) => v === "" ? Object.assign(fNorm({}), { k: F.k, q: F.q, s: F.s }) : Object.assign({}, F, v === "k" ? { k: "all", y: [] } : v === "f" ? { f: 0, fa: 0 } : v === "i" ? { i: 0 } : v === "u" ? { u: [], t: "" } : v === "t" ? { t: "" } : { [v]: [] });
  const fDolu = (F, v) => v === "" ? fCount(F) > 0 : v === "k" ? F.k !== "all" : v === "f" ? !!(F.f || F.fa) : v === "i" ? !!F.i : v === "t" ? !!F.t : (F[v] || []).length > 0;
  function fSheetHtml() {
    const v = FV.v, geri = v && !FV.tek;
    return '<div class="fs-head">' + (geri ? '<button class="icon-btn fs-back" data-fback aria-label="Süzgeçlere dön">' + I.back + "</button>" : "") +
      '<h2 id="sheet-t">' + (v === "b" ? bedenAd(FD) : F_BASLIK[v]) + "</h2>" + (fDolu(FD, v) ? '<button class="fs-clear" data-fclear>Temizle</button>' : "") +
      '<button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>" +
      '<div class="fs-body" id="fs-body">' + fSheetBody(FD) + '</div><div class="fs-foot"><button class="btn accent block" data-fapply id="fs-apply">' + fCta(FD) + "</button></div>";
  }
  function openFilters(v, tek) {
    katKaynakKur(FCTX.cat || "");   // sayılar bütün katalogdan: dizin henüz inmediyse istenir
    FD = fNorm(parse(routeNow()).params); FD.n = 0; FV = { v: v || "", tek: !!tek };
    openSheet('<div class="fs" id="fs">' + fSheetHtml() + "</div>");
    const el = document.getElementById("sheet"), sh = el.querySelector(".sheet"); sh.classList.add("filters"); if (tek) sh.classList.add("tek");
    el.ust = () => { if (!FV.v || FV.tek) return true; FV = { v: "", tek: false }; fRefresh(true); return true; };
    el.sakla = () => { const a = FD, b = FV; el.don = () => { FD = a; FV = b; fRefresh(); }; };      // içindeki bağlantıdan (yeni kişi) geri gelinince seçimler durur
  }
  function fRefresh(yeniSayfa) {
    const kap = document.getElementById("fs"); if (!kap) return;
    const b0 = document.getElementById("fs-body"), y = b0 && !yeniSayfa ? b0.scrollTop : 0;
    kap.innerHTML = fSheetHtml();
    const b = document.getElementById("fs-body"); if (b) b.scrollTop = y;
    const c = document.getElementById("fs-apply"), n = fSayi(FD); if (c) c.disabled = !n;
  }
  // Sırala: seçince hemen uygulanır
  function openSort() {
    const F = fNorm(parse(routeNow()).params);
    openSheet('<div class="fs-head"><h2 id="sheet-t">Sırala</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + '</button></div><div class="fs-body"><div class="fs-list">' +
      F_SORT.map(x => '<button class="fo2 rad' + (F.s === x[0] ? " on" : "") + '" data-fsort="' + x[0] + '" role="radio" aria-checked="' + (F.s === x[0]) + '"><span class="fo2-l">' + x[1] + (x[2] ? "<small>" + x[2] + "</small>" : "") + '</span><i class="rb" aria-hidden="true"></i></button>').join("") + '</div><p class="izin-g"><a href="#/hakkinda">Sıralama nasıl belirlenir?</a></p></div>');
    document.querySelector("#sheet .sheet").classList.add("filters", "tek");
  }
  /* ===== Ürün detayı: beden seçilir, Dipbu sepetine eklenir; mağazadaki sayfa isteyen için ikincil bağlantıdır ===== */
  const itemSz = {};   // ürün detayında seçilen beden (ürün kimliğine göre, oturum boyunca)
  /* Üründe seçili beden: ekran ve "Sepete ekle" aynı yerden okur. Yalnızca kullanıcının dokunduğu beden (ya da tek beden) seçilidir;
     tahmin edilen beden (benimBeden) seçili gösterilmez, başlığın yanında "Sık seçtiğin" diye yazar. */
  const seciliBeden = x => { const l = x.sz || [], s = l.length === 1 ? l[0] : itemSz[x.id] || ""; return l.includes(s) ? s : ""; };
  /* Detay verisi (fotoğraflar, açıklama, kumaş, stok adedi) mağaza başına ayrı dosyadadır (data/detay/<mağaza>.js); ürün açılınca yüklenir.
     Dosya ürün listesiyle aynı okumaya ait değilse (yayın sırasında) kullanılmaz: eski stok adedi gösterilmez. */
  const DSTATE = {}, galAt = {};
  function detailOf(x) {
    const P = (window.PDETAIL || {})[x.s], seen = (window.PRODUCT_SEEN || {})[x.s];
    if (!P || !P.items || (P.at && seen && P.at !== seen)) return null;
    const d = P.items[x.u]; if (!d) return null;
    return { im: IMG_OK[x.s] && Array.isArray(d.im) && d.im.length > 1 ? d.im.map(v => (P.base || "") + v) : null, d: d.d || "", f: d.f || "", o: d.o || "", st: d.st || null };
  }
  function loadDetail(s, bitince) {
    if (DSTATE[s]) { if (bitince && DSTATE[s] === "ok") bitince(); return; } DSTATE[s] = "load";
    const el = document.createElement("script"), key = String((window.PRODUCT_SEEN || {})[s] || "").replace(/\D/g, "");
    el.src = (NATIVE ? "https://dipbu.app/" : "/") + "data/detay/" + s + ".js?v=" + key;
    el.onload = () => { DSTATE[s] = "ok"; if (bitince) bitince(); const id = parse(routeNow()).params.p; if (id && FBYID[id] && FBYID[id].s === s) soft(); };
    el.onerror = () => { DSTATE[s] = "bad"; };
    document.body.appendChild(el);
  }
  /* Ek bilgi: kataloğun her ürünü için mağaza açıklamasından alıntı, kumaş bileşimi ve diğer fotoğraflar
     (data/katalog/ek-<mağaza>-<parça>.js, yalnızca ürün sayfası açılınca iner). Parça, ürün adresinin özetiyle bulunur
     (tools/build-catalog.js ile aynı hesap). Dosya yoksa ya da ürün içinde değilse hiçbir şey gösterilmez. */
  function ekBul(x) {
    const N = (katIndex().ek || {})[x.s]; if (!N || !x.u) return null;
    let h = 0; for (let i = 0; i < x.u.length; i++) h = (Math.imul(h, 31) + x.u.charCodeAt(i)) >>> 0;
    const ad = "ek-" + x.s + "-" + (h % N), R = (window.KATEK || {})[x.s + "|" + (h % N)];
    if (!R) { if (KS[ad] !== "bad") katLoad(ad); return null; }
    if (x.u.indexOf(R.ub) !== 0) return null;
    const e = R.m[x.u.slice(R.ub.length)]; if (!e) return null;
    const ims = IMG_OK[x.s] && x.img ? [x.img].concat((e[2] || []).map(v => /^https?:/.test(v) ? v : R.ib + v)) : [];
    return { d: e[0] || "", f: e[1] || "", im: ims.length > 1 ? ims : null };
  }
  /* Renk seçimi: aynı modelin diğer renkleri (data/katalog/renk-<mağaza>.js, yalnızca ürün sayfasında iner).
     Her renk mağazada ayrı üründür: kendi adresi, fiyatı, bedenleri ve fiyat geçmişi vardır; seçince o ürünün
     sayfası açılır. Dosya gelmediyse ya da bozuksa bölüm hiç çizilmez (tahmin yok). */
  const RN = {};
  function renkVaryant(x) {
    if (!x.md) return null;
    const N = (katIndex().rn || {})[x.s]; if (!N) return null;
    let h = 0; for (let i = 0; i < x.md.length; i++) h = (Math.imul(h, 31) + x.md.charCodeAt(i)) >>> 0;   // tools/build-catalog.js renkParca ile aynı
    const ad = "renk-" + x.s + "-" + (h % N), R = (window.KATRENK || {})[x.s + "|" + (h % N)];
    if (!R) { if (KS[ad] !== "bad") katLoad(ad); return null; }
    const l = R.m[x.md]; if (!l || l.length < 2) return null;
    const dip = dipMap();
    const v = l.map(a => {
      const u = R.ub + a[3], d = dip[u];
      const y = d || { s: x.s, b: a[7] || BRANDS[x.s].name, n: a[0], now: a[1], old: a[2] || a[1], p: a[10], g: String(a[5] || "").split("").map(c => KATG[c]).filter(Boolean),
        u, img: a[4] && IMG_OK[x.s] ? R.ib + a[4] : "", sz: (a[6] || []).slice(), aff: a[8] ? R.ab + a[8] : "", seen: x.seen || "", kat: 1 };
      if (!d) bedenAyikla(y);
      const id = pidOf(u); RN[id] = y;
      const ims = y.img ? [y.img].concat((a[11] || []).map(t => /^https?:/.test(t) ? t : R.ib + t)) : [];
      return { id, u, ad: String(a[9] || ""), img: y.img, ims, now: d ? d.eff : a[1] };
    });
    return v.some(e => e.u === x.u) ? v : null;   // bu ürün dosyada yoksa (eski/yeni veri karışık) bölüm çizilmez
  }
  const buyukHarf = t => t ? t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1) : t;
  function renkBolum(x) {
    const v = renkVaryant(x); if (!v) return "";
    const bu = v.find(e => e.u === x.u);
    return '<div class="it-rn"><h3>Renk <span>' + esc(buyukHarf(bu.ad)) + '</span></h3><div class="rn-l">' +
      v.map(e => '<a class="rn' + (e.u === x.u ? " on" : "") + '" href="' + "#/dipbu?p=" + e.id + '" data-rn="' + e.id + '" aria-label="' + esc(buyukHarf(e.ad)) + '"' + (e.u === x.u ? ' aria-current="true"' : "") + ">" +
        (e.img ? '<img src="' + esc(e.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
        '<span class="rn-ad">' + esc(buyukHarf(e.ad)) + "</span>" + (Math.abs(e.now - x.eff) > 0.005 ? '<span class="rn-f">' + tlx(e.now) + "</span>" : "") + "</a>").join("") +
      "</div>" + (x.u.includes("#renk-") ? "<small>Mağazada başka renk açılırsa rengi orada seç.</small>" : "") + "</div>";
  }
  // Renk seçilince o ürünün küçük kopyası saklanır: sayfası katalog dosyası gelmeden de açılabilsin
  // Renk değişimi geçmişe EKLENMEZ: geri tuşu bir önceki renge değil, ürüne gelinen sayfaya döner
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-rn]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation();
    if (RN[a.dataset.rn] && RN[a.dataset.rn].kat) katNot(RN[a.dataset.rn], true);
    if (!a.classList.contains("on")) { renkGecis = true; goReplace(a.getAttribute("href")); }
  }, true);
  // "Fiyat düştü" kutusu: adı yazan ürün açılır, geri Favoriler'e döner (ötekiler orada)
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-dusen]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation(); dusenAc({ p: a.dataset.dusen });
  }, true);
  // Kimliğinden ürün: Dipbu listesi, inmiş katalog, indirimi bitmiş ama satışta olan (sepetten açılan) ürün. Ürün sayfası ve düğmeleri ortak kullanır
  const indirimsizVar = u => { const x = INDIRIMSIZ[u]; return x && !x.tuk ? x : null; };   // indirimi biten ürün favoride durur, mağazada tükenen durmaz
  const urunId = id => FBYID[id] || KBYID[id] || Object.values(INDIRIMSIZ).find(y => y.id === id) || null;
  function scrItem(id, params) {
    findsRaw(); let x = urunId(id);
    // Paylaşılan katalog ürünü: mağazanın o kategorideki dosyaları istenir, gelince sayfa kendini tazeler
    if (!x && params && BRANDS[params.mz] && PMAP[params.kt]) {
      const bekle = { noTab: true, html: appbarBack("Ürün", "#/") + '<p class="count" style="padding-top:18px">Ürün yükleniyor…</p>' };
      if (!window.KATINDEX) { katIndex(); if (KS.index !== "bad") return bekle; }
      else if (katNeed(params.mz, params.kt, 0)) { katRows(params.mz, params.kt); x = KBYID[id] || null; }
      else if (katYukleniyor(params.mz, params.kt)) return bekle;
    }
    if (!x && RN[id] && RN[id].kat) katNot(RN[id], true);   // renk seçiminden (ya da geri/ileri ile) gelindi
    if (!x) { const su = Object.keys(katSnap).find(u => pidOf(u) === id); if (su) { x = katCanli(su); if (!x && katBekliyor(su)) return { noTab: true, html: appbarBack("Ürün", "#/") + '<p class="count" style="padding-top:18px">Ürün yükleniyor…</p>' }; } }
    if (!x) { x = gizliId(id); if (x === undefined) return { noTab: true, html: appbarBack("Ürün", "#/") + '<p class="count" style="padding-top:18px">Ürün yükleniyor…</p>' }; }
    if (x && seenP[0] !== x.u) { seenP = [x.u].concat(seenP.filter(u => u !== x.u)).slice(0, 24); save("ir-seenp", seenP); tasteAdd(x, 1); }
    if (!x) dusenYok(id); else if (DUSEN === id) DUSEN = "";
    if (!x) return { tab: "dipbu", html: appbarBack("Ürün", "#/dipbu") + empty("", "Bu ürün artık listede yok", "İndirimi bitmiş ya da stoğu tükenmiş olabilir.", "#/dipbu", "İndirimli ürünlere dön") };
    loadDetail(x.s); anlSor(x); const an = anlOf(x);
    const D = Object.assign({}, detailOf(x) || {}), st = D.st || {};
    // Katalog ürününün (dip listesinde olmayan) diğer fotoğrafları renk dosyasından gelir
    if (!D.im && IMG_OK[x.s]) { const rv = renkVaryant(x), bu = rv && rv.find(e => e.u === x.u); if (bu && bu.ims.length > 1) D.im = bu.ims; }
    // Açıklama, kumaş ve fotoğraflar kataloğun ek dosyasından (dip listesindeki ürünün kendi detayı yoksa)
    if (!D.d || !D.f || !D.im) { const E = ekBul(x); if (E) { if (!D.d && E.d) D.d = E.d; if (!D.f && E.f) D.f = E.f; if (!D.im && E.im) D.im = E.im; } }
    const b = BRANDS[x.s], sizes = x.sz && x.sz.length ? sortSizes(x.sz) : [];
    const sel = seciliBeden(x), sik = sizes.length > 1 && !sel ? benimBeden(x) : "";
    const inCart = cart.some(c => c.u === x.u && (c.sz || "") === sel), need = sizes.length && !sel;
    const seen = (window.PRODUCT_SEEN || {})[x.s], seenTxt = an ? new Date(an.t + 108e5).toISOString().slice(11, 16) + ", mağazanın sayfasından" : seen ? fDay(parseDay(seen.slice(0, 10))) + " " + seen.slice(11, 16) : fLong(parseDay(x.seen));
    const genTxt = (x.g || []).length >= 3 ? "Herkes" : (x.g || []).map(g => GENDER_LABEL[g]).join(", ");
    // Sepetteki mağazalarda aynı türden ürün varsa altta gösterilir (tek kargoda gelsin). "Ayrı kargoyla gönderilir" uyarısı kaldırıldı (22 Aralık 2026): kafa karıştırıyordu, sepet zaten mağaza mağaza ayrı.
    const sm = new Set(cartRows().filter(r => r.ok).map(r => r.x.s));   // yalnızca satın alınabilir sepet ürünlerinin mağazaları
    const simSepet = sm.size && !sm.has(x.s) ? findsRaw().filter(y => y !== x && sm.has(y.s) && y.p === x.p && (y.g || []).some(g => (x.g || []).includes(g))).slice(0, 10) : [];
    const sim = mixBy(findsRaw().filter(y => y !== x && y.u !== x.u && !(x.md && y.md === x.md && y.s === x.s) && y.p === x.p && (y.g || []).some(g => (x.g || []).includes(g))), 10);   // aynı modelin başka rengi "benzer" değildir
    const nSepet = sepetSay(), cartBtn = '<a class="icon-btn cart-btn" href="#/sepet" aria-label="Sepetim' + (nSepet ? ", " + nSepet + " ürün" : "") + '">' + I.bag + (nSepet ? '<i class="cart-n">' + nSepet + "</i>" : "") + "</a>";
    return { noTab: true, title: x.b + " " + x.n, html: appbarBack(b.name, "#/", '<button class="icon-btn' + (likes.has(x.u) ? " on" : "") + '" data-like="' + esc(x.u) + '" aria-pressed="' + likes.has(x.u) + '" aria-label="' + (likes.has(x.u) ? "Favorilerden çıkar" : "Favorilere ekle") + '">' + I.heart + "</button>" + cartBtn) +
      '<article class="it">' + (D.im
        ? '<div class="it-media"><div class="it-gal" id="it-gal" data-id="' + x.id + '" tabindex="0" aria-label="Ürün fotoğrafları, ' + D.im.length + ' adet">' +
            D.im.map((u, i) => '<img src="' + esc(u) + '" alt="' + esc(x.b + " " + x.n) + ", fotoğraf " + (i + 1) + '"' + (i ? ' loading="lazy"' : "") + ' decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">').join("") + "</div>" +
            (x.pct > 0 ? '<span class="pct fig">' + fig("%" + x.pct) + "</span>" : "") +
            '<span class="it-cnt" id="it-cnt" aria-hidden="true">1 / ' + D.im.length + "</span>" +
            '<div class="it-thumbs">' + D.im.map((u, i) => '<button data-gal="' + i + '" aria-label="Fotoğraf ' + (i + 1) + '"><img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></button>').join("") + "</div></div>"
        : '<div class="it-img">' + logoOpen(x.s, " lg") + "</span>" +
          (x.img ? '<img src="' + esc(x.img) + '" alt="' + esc(x.b + " " + x.n) + '" decoding="async" referrerpolicy="no-referrer" onload="this.parentNode.classList.add(\'ld\')" onerror="this.remove()">' : "") +
          (x.pct > 0 ? '<span class="pct fig">' + fig("%" + x.pct) + "</span>" : "") + "</div>") +
      '<div class="it-main">' + rozetler(x) + '<p class="it-brand"><a href="#/indirim/' + bslug(x.b) + '">' + esc(x.b) + "</a>" + viaTxt(x) + '</p><h2 class="it-name">' + esc(x.n) + "</h2>" +
        (x.eff < x.now
          ? '<p class="it-price">' + ((x.ref || x.old) > x.now ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + '<span class="pl">' + tlx(x.now) + '</span></p><p class="pbk it-bk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></p>"
          : '<p class="it-price">' + ((x.ref || x.old) > x.eff ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + "<b>" + tlx(x.eff) + "</b></p>") +
        renkBolum(x) + takipKutu(x) +
        (sizes.length
          ? '<div class="it-sz" id="it-sz"><h3>' + bAdX(x) + (sel ? ' <span>' + esc(sel) + "</span>" : sik ? " <span>Sık seçtiğin: " + esc(sik) + "</span>" : "") + '</h3><div class="fopts">' +
              sizes.map(v => '<button class="fo sq' + (v === sel ? " on" : "") + (st[v] > 0 && st[v] <= 3 ? " low" : "") + '" data-item-sz="' + esc(v) + '" data-id="' + x.id + '" aria-pressed="' + (v === sel) + '">' + esc(v) + (st[v] > 0 && st[v] <= 3 ? '<i>son ' + st[v] + "</i>" : "") + "</button>").join("") +
              "</div>" + (sel && st[sel] > 0 ? '<p class="it-stock' + (st[sel] <= 3 ? " low" : "") + '">' + (st[sel] <= 3 ? "Bu " + (evMi(x) ? "ölçüden" : "bedenden") + " son " + st[sel] + " adet" : "Bu " + (evMi(x) ? "ölçüden" : "bedenden") + " mağazada " + st[sel].toLocaleString("tr-TR") + " adet görüldü") + ".</p>" : "") +
              "<small>Mağazada başka " + (evMi(x) ? "ölçüler" : "bedenler") + " de olabilir.</small></div>"
          : (x.szYok === 1 ? '<div class="it-sz"><h3>Beden</h3><p class="it-szyok">Bedeni mağazanın sayfasında seçersin.</p></div>'
            : x.szYok === 2 ? '<div class="it-sz"><h3>Beden <span>Tek beden</span></h3></div>' : "") +
            (st[""] > 0 ? '<p class="it-stock' + (st[""] <= 3 ? " low" : "") + '">' + (st[""] <= 3 ? "Son " + st[""] + " adet" : "Mağazada " + st[""].toLocaleString("tr-TR") + " adet görüldü") + ".</p>" : "")) +
        (D.d ? '<div class="it-desc"><h3>Ürün açıklaması</h3><p>' + esc(D.d) + "</p><small>Tamamı mağazanın sayfasında.</small></div>" : "") +
        '<div class="info it-info">' +
          '<div class="info-row"><span class="k">Satıcı</span><span class="v"><a href="#/marka/' + x.s + '">' + esc(b.name) + "</a></span></div>" +
          '<div class="info-row"><span class="k">Kategori</span><span class="v">' + esc(PMAP[x.p].name) + (genTxt ? ", " + esc(genTxt) : "") + "</span></div>" +
          (D.f ? '<div class="info-row"><span class="k">Kumaş / materyal</span><span class="v">' + esc(D.f) + "</span></div>" : "") +
          (D.o ? '<div class="info-row"><span class="k">Üretim yeri</span><span class="v">' + esc(D.o) + "</span></div>" : "") +
          '<div class="info-row"><span class="k">Son kontrol</span><span class="v">' + seenTxt + "</span></div>" +
        "</div>" +
        '<button class="it-out it-share" data-item-share="' + x.id + '">' + I.share + "Paylaş</button>" +
        '<p class="note it-note">Ürünü mağaza satar ve gönderir. Fiyat ve stok değişebilir.</p>' +
      "</div></article>" +
      (simSepet.length ? '<section class="section" style="margin-top:28px">' + secHead("Sepetindeki mağazalarda benzerleri", "Aynı kargoda gelir", "", "") + '<div class="rail">' + simSepet.map(y => findCard(y)).join("") + "</div></section>" : "") +
      (sim.length ? '<section class="section" style="margin-top:28px">' + secHead("Benzer ürünler", PMAP[x.p].name + ", en yüksek indirim önce", "#/urun/" + x.p, "Tümü") + '<div class="rail">' + sim.map(y => findCard(y)).join("") + "</div></section>" : "") +
      /* Alt çubuk: fiyat ve Sepete ekle. Mağazaya yalnız sepetten gidilir (Bahadır, 24 Aralık): her sepet satırında mağazanın bağlantısı var. */
      '<div class="actionbar"><div class="actionbar-in it-bar' + (tekVar(x) ? " iki" : "") + '"><div class="it-barp"><small>' + (x.eff < x.now ? "Sepette" : x.pct > 0 ? "%" + x.pct + " indirimli" : "Fiyat") + "</small><b>" + tlx(x.eff) + "</b></div>" + (tekVar(x) ? tekDugme(x) : "") +
        (x.tuk ? '<button class="btn accent it-sep" disabled>Mağazada tükendi</button>' : inCart
          ? '<a class="btn accent it-sep" href="#/sepet">' + I.check + "Sepette</a>"
          : '<button class="btn accent it-sep" data-item-add="' + x.id + '">' + (need ? bAdX(x) + " seç" : "Sepete ekle") + "</button>") +
      "</div></div>",
      // fotoğraf önbellekten anında gelirse kutu hemen fotoğrafın kendi oranına geçer (yeniden çizimde sıçrama olmaz)
      after: () => {
        const im = document.querySelector(".it-img img"); if (im && im.complete && im.naturalWidth) im.parentNode.classList.add("ld");
        const g = document.getElementById("it-gal"); if (!g) return;
        /* Fotoğraf alanı HER ÜRÜNDE AYNI ORANDA (4/5). Eskiden ilk fotoğrafın kendi oranı alınıyordu:
           uzun fotoğrafı olan üründe alan ekranı kaplıyor, listeden ürüne geçerken boy zıplıyordu. */
        const cnt = document.getElementById("it-cnt"), n = g.children.length, mark = () => { const i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth)); galAt[id] = i; if (cnt) cnt.textContent = (i + 1) + " / " + n; document.querySelectorAll(".it-thumbs button").forEach((b, k) => b.classList.toggle("on", k === i)); };
        if (galAt[id]) g.scrollLeft = galAt[id] * g.clientWidth;
        g.addEventListener("scroll", mark, { passive: true }); mark();
      } };
  }
  function shareItem(x) {
    if (!x) return;
    track("share", { content_type: "product", item_id: x.id });
    share(x.b + " " + x.n, x.b + " " + x.n + ": " + tlx(x.eff) + (x.pct > 0 ? " (%" + x.pct + " indirim)" : "") + " · Dipbu'da buldum", pageUrl(itemHref(x)));
  }
  /* ===== Dipbu sepeti: ürünler mağazalarına göre gruplanır, ödeme her mağazanın kendi sitesinde yapılır ===== */
  const cartSave = () => save("ir-cart", cart);
  function cartRows() {      // sepetteki her satır güncel veriyle eşleştirilir; ürün ya da beden artık stokta görünmüyorsa ok=false
    const by = {}; findsRaw().forEach(x => { by[x.u] = x; });
    Object.keys(KBYID).forEach(id => { const x = KBYID[id]; if (!by[x.u]) by[x.u] = x; });
    return cart.map(c => {
      let x = by[c.u] || INDIRIMSIZ[c.u] || katCanli(c.u), yok = false;
      if (!x) { x = katSnapRow(c.u); yok = !!x && !katBekliyor(c.u); }   // katalog yüklendi ve ürün yoksa: stokta değil
      const csz = yerTutucu(c.sz) ? "" : c.sz;
      return { c, x, ok: !!x && !yok && !x.tuk && (csz ? (x.sz || []).includes(csz) : !(x.sz && x.sz.length)) };
    });
  }
  // Sepetteki satın alınabilir ürün sayısı (stokta olmayan ve listeden kalkan sayılmaz): bütün rozet ve başlıklar bunu gösterir
  const sepetSay = () => cart.length ? cartRows().filter(r => r.ok).length : 0;
  /* Kombinin tamamını sepete ekle (Dipbu AI panosu). Beden yalnızca kesin biliniyorsa kendiliğinden seçilir: kombinde seçilen ya da o cinsiyette
     tek kayıtlı kişinin bedeni, ürünün yazdığı ölçüyle birebir aynıysa. Bilinmeyen, stokta olmayan ya da iki anlama gelebilen beden (kadın jean'de
     34 bel mi beden mi, erkek gömlekte yaka numarası) tek pencerede sorulur. Mağazada tükenen eklenmez, sepetteki ikinci kez eklenmez. */
  let KSP = null, ksEkliyor = false;   // KSP: açık beden penceresinin işi
  const KS_URUN = new WeakMap();       // kombin → panoda o an görünen ürünler [{ x, ad }]
  function kombinBedeni(kb) {
    const bd = kb.beden || [], l = KISILER.filter(k => k && k.k === kb.cins), p = l.length === 1 ? kisiBedenler(l[0]) : [];
    return p.length && bd.every(t => p.includes(t)) ? p : bd;
  }
  function kesinBeden(x, bd) {         // { v: seçilecek beden } · { yok: bilinen ama stokta olmayan beden } · {} sorulur
    const l = x.sz || [], gr = szGroup(x); if (!l.length) return { v: "" };
    if (gr === "e") return l.length === 1 ? { v: l[0] } : {};
    if (/^(aksesuar|taki|canta)$/.test(x.p)) return {};      // kemer, yüzük, şapka ölçüsü giysi bedeni değildir
    const sayi = v => /^\d/.test(v), urun = l.map(v => [v, szYaz(v, gr)]), num = sayi(urun[0][1]);
    if (urun.some(e => sayi(e[1]) !== num)) return {};
    const b = bd.filter(t => t.slice(0, 2) === gr + ":").map(t => szYaz(t.slice(2), gr)).filter(t => sayi(t) === num); if (b.length !== 1) return {};
    if (gr === "g" && num) {
      const g = x.g || [], kadin = g.includes("kadin"), n = parseFloat(b[0]); if (kadin === g.includes("erkek")) return {};
      if (kadin ? x.p === "pantolon" && n >= 32 && n <= 36 : x.p !== "pantolon") return {};
    }
    const e = urun.filter(e => e[1] === b[0]);
    return e.length === 1 ? { v: e[0][0] } : !e.length && urun.every(e => OLCU.test(e[1])) ? { yok: b[0] } : {};
  }
  const ksSepette = u => cart.some(c => c.u === u);
  function kombinSepetDugme(kb, l) {
    KS_URUN.set(kb, l);
    if (l.every(o => ksSepette(o.x.u))) return '<a class="btn pano-sepet" href="#/sepet">' + I.check + "Sepette</a>";
    return '<button class="btn pano-sepet" data-kssepet' + (ksEkliyor ? ' aria-disabled="true"' : "") + ">" + I.bag + (ksEkliyor ? "Ekleniyor…" : l.length > 1 ? "Tümünü sepete ekle" : "Sepete ekle") + "</button>";
  }
  async function kombinSepete(kb) {
    const l = KS_URUN.get(kb); if (!l || ksEkliyor) return;
    const yeni = l.filter((o, i) => !ksSepette(o.x.u) && l.findIndex(y => y.x.u === o.x.u) === i); if (!yeni.length) return;
    // Stok mağazadan bir kez daha okunur; cevap 3 saniyede gelmezse listedeki bilgiyle devam edilir
    ksEkliyor = true; soft();
    await Promise.race([Promise.all(yeni.map(o => anlSor(o.x))), new Promise(r => setTimeout(r, 3000))]);
    ksEkliyor = false;
    const by = {}; Object.values(KBYID).forEach(x => { by[x.u] = x; }); Object.keys(INDIRIMSIZ).forEach(u => { by[u] = INDIRIMSIZ[u]; }); findsRaw().forEach(x => { by[x.u] = x; });
    const bd = kombinBedeni(kb), is = { kb, hazir: [], sor: [], tuk: [], sec: {} };
    yeni.forEach(o => { const x = by[o.x.u] || anlUygula(Object.assign({}, o.x));
      if (x.tuk) { is.tuk.push(o.ad); return; }
      const b = kesinBeden(x, bd); if (b.v !== undefined) is.hazir.push({ u: x.u, sz: b.v }); else is.sor.push({ x, ad: o.ad, yok: b.yok || "" }); });
    // Okuma listeyi yenilemiş olabilir: panodaki ürünler sırasından değil adresinden bulunur, seçim kaymaz
    kb.slotlar.forEach(s => { if (s.u) { s.uOk = 0; s.uX = null; s.uAra = 0; s.uBek = 0; } });
    if (is.sor.length && AI.kb === kb && document.querySelector(".pano") && !acikPencere()) { soft(); kombinBedenPencere(is); }
    else kombinSepetBitir(is);
  }
  const ksSayi = is => is.hazir.length + Object.keys(is.sec).length;
  function kombinBedenPencere(is) {
    KSP = is; const n = ksSayi(is);
    openSheet('<h2 id="sheet-t">' + (is.sor.every(o => evMi(o.x)) ? "Ölçü" : "Beden") + ' seç</h2><div class="ksb-l">' + is.sor.map((o, i) =>
      '<div class="ksb">' + (o.x.img ? '<img src="' + esc(o.x.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
        '<div class="ksb-b"><b>' + esc(o.ad) + "</b><span>" + esc(o.x.b + ", " + o.x.n) + "</span>" + (o.yok ? "<span>" + esc(o.yok) + " stokta görünmüyor</span>" : "") + "</div>" +
        '<div class="fopts" role="group" aria-label="' + esc(o.ad) + '">' + sortSizes(o.x.sz).map(v => '<button class="fo sq" data-ksbeden="' + i + '" data-sz="' + esc(v) + '" aria-pressed="false">' + esc(v) + "</button>").join("") + "</div></div>").join("") + "</div>" +
      '<div class="ksb-alt"><button class="btn accent block" data-ksbitir' + (n ? "" : " disabled") + ">" + ksbYazi(n) + "</button></div>");
  }
  const ksbYazi = n => n ? n + " ürünü sepete ekle" : "Sepete ekle";
  function kombinBedenSec(b) {
    if (!KSP) return; const i = b.dataset.ksbeden, v = b.dataset.sz; if (KSP.sec[i] === v) delete KSP.sec[i]; else KSP.sec[i] = v;
    b.parentNode.querySelectorAll("button").forEach(e => { const on = KSP.sec[i] === e.dataset.sz; e.classList.toggle("on", on); e.setAttribute("aria-pressed", on); });
    const d = document.querySelector("[data-ksbitir]"), n = ksSayi(KSP); if (d) { d.disabled = !n; d.textContent = ksbYazi(n); }
  }
  function kombinSepetBitir(is) {
    const l = is.hazir.concat(Object.keys(is.sec).map(i => ({ u: is.sor[i].x.u, sz: is.sec[i] }))), eksik = is.sor.filter((o, i) => !is.sec[i]).map(o => o.ad);
    const ve = a => { const t = a.map((s, i) => i ? s.charAt(0).toLocaleLowerCase("tr-TR") + s.slice(1) : s); return t.length > 1 ? t.slice(0, -1).join(", ") + " ve " + t[t.length - 1] : t[0]; };
    l.forEach(o => cartPut(o.u, o.sz)); KSP = null; closeSheet(true);
    toast([l.length ? l.length + " ürün sepete eklendi." : "", is.tuk.length ? ve(is.tuk) + " tükendi, eklenmedi." : "", eksik.length ? ve(eksik) + " eklenmedi, beden seçilmedi." : ""].filter(Boolean).join(" "));
    if (l.length) track("kombin_sepet", { parca: l.length }); soft();
  }
  const cartStores = () => { if (!cart.length) return new Set(); const by = {}; (FINDS || []).forEach(x => { by[x.u] = x; }); return new Set(cart.map(c => by[c.u] || Object.values(KBYID).find(x => x.u === c.u) || katSnap[c.u]).filter(Boolean).map(x => x.s)); };
  function cartPut(u, sz) {
    sz = sz || "";
    const k0 = KBYID[pidOf(u)], kx = k0 && k0.u !== u ? Object.values(KBYID).find(x => x.u === u) : k0; if (kx) katNot(kx);
    { const cx = kx || (FINDS || []).find(x => x.u === u); if (cx) { tasteAdd(cx, 5); if (sz) tasteSize(szGroup(cx) + ":" + szYaz(sz, szGroup(cx))); } }
    if (!cart.some(c => c.u === u && (c.sz || "") === sz)) {
      const e = sz ? { u, sz } : { u }, cx = kx || (FINDS || []).find(x => x.u === u) || INDIRIMSIZ[u];   // ad ve görsel: ürün listeden kalkınca sepette gösterilir
      if (cx && cx.n) e.n = cx.n; if (cx && cx.img) e.img = cx.img;
      cart.push(e); cartSave(); track("add_to_cart", { product: u }); anlSor(cx);
    }
  }
  function cartSheet(x, eski) {    // beden seçimi: yalnızca mağazada stokta görülen bedenler
    openSheet('<h2 id="sheet-t">' + bAdX(x) + ' seç</h2><p>' + esc(x.b) + ", " + esc(x.n) + '</p><div class="fopts">' +
      sortSizes(x.sz).map(v => '<button class="fo sq' + ((eski === undefined ? cart.some(c => c.u === x.u && c.sz === v) : v === eski) ? " on" : "") + '" data-cart-put="' + esc(x.u) + '" data-sz="' + esc(v) + '"' + (eski === undefined ? "" : ' data-eski="' + esc(eski) + '"') + ">" + esc(v) + "</button>").join("") +
      '</div><small>' + (benimBeden(x) ? "Sık seçtiğin: <b>" + esc(benimBeden(x)) + "</b>. " : "") +
      'Mağazada başka ' + (evMi(x) ? "ölçüler" : "bedenler") + ' de olabilir.</small><button class="btn block ghost" data-close-sheet>Vazgeç</button>');
  }
  // Mağazada otomatik sepet: bağlantıyla sepete eklemeye izin veren mağazada (Shopify) tek dokunuşla ödeme sayfası açılır
  function cartLink(s, rows) {
    const cfg = (window.PRODUCT_COLLECT || {})[s];
    if (!cfg || cfg.type !== "shopify") return "";
    const ids = rows.map(r => r.x.v && r.x.v[r.c.sz || ""]);
    if (!ids.length || ids.some(v => !v)) return "";
    return new URL(rows[0].x.u).origin + "/cart/" + ids.map(v => v + ":1").join(",");
  }
  /* Mağazaların kendi sayfalarından okunan kargo kuralları (her satırda okunduğu gün ve sayfa yazar).
     fee: standart teslimat ücreti (0 = mağaza yazmıyor), free: bu tutarda kargo alınmıyor (0 = eşik yok),
     ust: mağaza "X TL üzeri" diyor (tam X yetmez), all: mağaza her siparişte kargo almıyor,
     ind: mağazanın sepette yaptığı görülen, kuralı okunamayan en yüksek indirim (TL),
     not: mağazanın kendi koşulu, src: okunduğu sayfa.
     Mağaza sayfasında yazmayan alan boş bırakılır; tahmin yazılmaz. Kuralı sayfasında açık yazmayan mağaza tabloya girmez. */
  const KARGO = {
    gap:        { fee: 99.99, free: 3500, at: "24.12.2026", src: "gap.com.tr/teslimat-ucretleri" },
    columbia:   { all: 1, at: "24.12.2026", src: "columbia.com.tr/sss-teslimat" },
    puma:       { all: 1, at: "24.12.2026", src: "tr.puma.com/sikca-sorulan-sorular.html" },
    hotic:      { all: 1, at: "24.12.2026", src: "hotic.com.tr/sss" },
    koton:      { fee: 79.99, free: 3000, at: "24.12.2026", src: "koton.com/sss" },
    dagi:       { fee: 49.99, free: 1500, at: "24.12.2026", src: "dagi.com.tr/pages/teslimat-ve-kargo" },
    sporthink:  { fee: 99.99, free: 4999, ust: 1, at: "23.12.2026", src: "sporthink.com.tr/sikca-sorulan-sorular" },
    ms:         { fee: 99.99, free: 3500, ust: 1, at: "24.12.2026", src: "marksandspencer.com.tr/gonderi-yontemleri-ve-ucretleri" },
    hatemoglu:  { fee: 0, free: 1500, at: "24.12.2026", src: "hatemoglu.com" },
    saatsaat:   { fee: 0, free: 1000, ust: 1, ind: 750, at: "24.12.2026", src: "saatvesaat.com.tr/kargo-iade" },
    ayakkabidunyasi: { fee: 0, free: 2000, at: "24.12.2026", src: "ayakkabidunyasi.com.tr/t/sss",
      not: "Hepsijet veya Sendeo ile gönderimde geçerli; mağaza UPS ve Yurtiçi Kargo için 50 TL alıyor." }
  };
  /* Kargo kuralının bugün geçerli hâli: günlük güncellemede mağazanın sayfasından okunan değer (window.KARGO_OKU, tools/feed/kargo.js) tablonun yerine
     geçer. Mağaza cümleyi değiştirdiyse ya da son okuma 14 günden eskiyse eski: 1 döner; tutar da "bedava" da kesin gibi yazılmaz */
  function kargoKural(s) {
    const k = KARGO[s], o = (window.KARGO_OKU || {})[s]; if (!k) return null;
    const gun = v => { const m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(v || ""); return Date.parse(m ? m[3] + "-" + m[2] + "-" + m[1] : v || ""); }, tr = v => /-/.test(v) ? v.split("-").reverse().join(".") : v;
    const y = o && gun(o.at) >= gun(k.at) ? Object.assign({}, k, o.yok ? {} : o, { at: tr(o.at) }) : Object.assign({}, k);
    if ((o && o.yok && gun(o.at) >= gun(k.at)) || !(Date.now() - gun(y.at) < 15 * 864e5)) y.eski = 1;
    return y;
  }
  /* "Ürün ekle": mağazanın önerilen sırası açılır; sepettekilerin cinsiyeti ve eksik tutarı tek başına tamamlayan fiyat seçili gelir
     (ikisi de sayfada görünür, kaldırılabilir). O aralıkta az ürün varsa üst sınır, yine azsa fiyat konmaz. En düşük fiyat sıralamada seçenektir. */
  function kargoEkLink(s, sepettekiler, eksik) {
    const ev = (BRANDS[s] || {}).kind === "ev", g = ["kadin", "erkek", "cocuk"].filter(k => sepettekiler.every(x => (x.g || []).indexOf(k) >= 0)), k = !ev && g.length === 1 ? g[0] : "";
    const var_ = new Set(sepettekiler.map(x => x.u)), l = (window.DEALS || []).filter(x => x.s === s && !var_.has(x.u) && (!k || (x.g || []).indexOf(k) >= 0)), ust = Math.max(eksik * 2, eksik + 500);
    const say = b => l.filter(x => { const f = x.bp > 0 && x.bp < x.now ? x.bp : x.now; return f >= eksik && (!b || f <= b); }).length, q = [];
    if (!ev) q.push("k=" + (k || "all"));
    if (eksik && say(0) >= 8) { q.push("fa=" + eksik); if (say(ust) >= 8) q.push("f=" + ust); }
    return "#/marka/" + s + (q.length ? "?" + q.join("&") : "");
  }
  // Sepette mağaza başına kargo: yalnızca mağazanın kendi yazdığı bilgiyle
  // Döner: { kisa: kartta görünen kısa durum, ok: kargo bedava, kalan/oran: bedava kargoya kalan tutar ve doluluk,
  //          n: kargo tutarı (bilinmiyorsa null), kargo: ayrıntıdaki tutar, not: mağazanın koşulu, src: kaynak }
  // Mağaza eşiğe indirimden SONRAKİ tutarla bakar (22 Aralık, Koton: 3.429,98 TL'lik sepet 500 TL indirimle 2.929,98 oldu, kargo eklendi).
  // Bu yüzden "Kargo bedava" yalnızca tutar en çok inebileceği yere inse de eşiği geçiyorsa yazılır.
  // enAz: tutarın inebileceği en düşük değer (mağazanın sepetinde görülen tutarda tutarın kendisi)
  function shipInfo(s, sum, enAz) {
    const k = kargoKural(s), r2 = v => Math.round(v * 100) / 100, belirsiz = { kisa: "Kargo ödeme sayfasında", kargo: "Ödeme sayfasında", n: null, not: "", src: "" };
    if (!k || k.eski) return belirsiz;
    const ek = { not: k.not || "", src: "Kargo bilgisi: " + k.src + ", " + k.at + ". Kesin tutarı mağaza gösterir." };
    if (k.camp) return Object.assign(belirsiz, ek, { not: k.camp });
    const gecer = v => k.ust ? v > k.free : v >= k.free;
    if (!k.all && k.free && gecer(sum) && !gecer(enAz))
      return Object.assign(belirsiz, ek, { kisa: "Kargo " + tlx(k.free) + (k.ust ? " üzeri" : " ve üzeri") + " bedava", not: "Mağazanın sepet indirimi tutarı bu sınırın altına indirirse kargo " + (k.fee ? tlx(k.fee) + " olur." : "eklenir.") + (k.not ? " " + k.not : "") });
    if (k.all || (k.free && gecer(sum)))
      return Object.assign({ kisa: k.not ? "Kargo bedava (koşullu)" : "Kargo bedava", ok: 1, kargo: k.not ? "Ücretsiz (koşullu)" : "Ücretsiz", n: k.not ? null : 0 }, ek);
    const u = k.fee ? { kisa: "Kargo " + tlx(k.fee), kargo: tlx(k.fee), n: k.fee } : belirsiz;
    if (!k.free) return Object.assign(u, ek);
    const kalan = r2(k.free - sum);
    return Object.assign(u, ek, { kalan: kalan > 0 ? "Bedava kargoya " + (sepetInd(s, k.free) ? "en az " : "") + "<b>" + tlx(kalan) + "</b> kaldı" : "Biraz daha ekle, kargo bedava", eksik: Math.max(0, Math.ceil(kalan + (k.ust ? 0.01 : 0))), oran: Math.max(4, Math.min(100, Math.round(sum / k.free * 100))) });
  }
  /* Mağazanın sepette kendisi yaptığı tutar indirimi (ör. Koton 2.500 TL'ye 500 TL): günlük güncellemede mağazadan okunur
     (tools/feed/sepet-teklif.js). Hangi ürünlerin girdiği okunamadığı için toplamdan düşülmez, yazıyla söylenir; süresi geçince görünmez. */
  const teklifOku = s => { const o = (window.SEPET_TEKLIF || {})[s]; return o && Date.parse(o.son) > Date.now() ? o.t : []; };
  // Bu tutarda mağazanın yapabileceği en yüksek bilinen indirim (TL; 0: bilinen indirim yok)
  const sepetInd = (s, sum) => Math.max(teklifOku(s).reduce((m, b) => sum >= b[0] ? Math.max(m, b[1]) : m, 0), (KARGO[s] || {}).ind || 0);
  function sepetTeklif(s, sum) {
    const l = teklifOku(s), ad = esc(BRANDS[s].name); if (!l.length) return "";
    const b = l.filter(x => sum >= x[0]).pop();
    return b ? ad + " bu tutarda seçili ürünlere sepette <b>" + tlx(b[1]) + "</b> indirim yapıyor. Ürünlerin uygunsa mağazada düşer."
      : ad + " seçili ürünlerde sepette indirim yapıyor: " + l.map(x => tlx(x[0]) + " üzeri <b>" + tlx(x[1]) + "</b>").join(", ") + ".";
  }
  /* Mağazanın kendi sepetinde okunan tutar (uygulama, Akinon mağazaları): aynı ürün, beden ve fiyatlar için 6 saat boyunca
     mağaza toplamı olarak bu yazılır. Sepette bir şey değişince geçersiz olur. */
  const gorAnahtar = l => l.map(r => r.x.u + "|" + (r.c.sz || "") + "|" + r.x.eff).sort().join("\n");
  // Mağaza ekranı açıkken canlı fiyat geldiyse (ürün ve beden aynı) okunan tutar o anki fiyatlarla kaydedilir; yoksa kayıt hemen geçersiz kalırdı
  function gorTaze(s, anahtar) {
    const y = gorAnahtar(cartRows().filter(r => r.ok && r.x && r.x.s === s)), duz = k => k.split("\n").map(v => v.slice(0, v.lastIndexOf("|"))).sort().join("\n");
    return anahtar && duz(y) === duz(anahtar) ? y : anahtar;
  }
  function gorYaz(s, anahtar, j) {
    const n = anahtar ? anahtar.split("\n").length : 0, t = +(j && j.total);
    if (!s || !n || !(t > 0) || !j.items || j.items.length !== n || +j.count !== n || !j.items.every(i => i.ok)) return;
    const g = load("ir-mgt", {}); g[s] = { k: anahtar, t: t, z: Date.now() }; save("ir-mgt", g);
  }
  function gorOku(s, l) {
    const g = load("ir-mgt", {})[s], y = g ? Date.now() - g.z : -1;
    return g && y >= 0 && y < 216e5 && g.k === gorAnahtar(l) ? g : null;
  }
  if (window.DIPBU_TEST) window.DIPBU_TEST.sepetSatir = cartRows;
  if (window.DIPBU_TEST) window.DIPBU_TEST.kesinBeden = (x, bd) => kesinBeden(x, bd);
  // Sepet: her mağaza tek kart (ürünler, kargo durumu, küçük düğme); genel toplam ve asıl düğme altta sabit çubukta
  function scrCart() {
    const rows = cartRows(), groups = {}, r2 = v => Math.round(v * 100) / 100;
    rows.filter(r => r.ok).slice(0, 12).forEach((r, i) => setTimeout(() => anlSor(r.x), i * 1100));   // sepete girilince fiyat ve stok mağazadan (mağazaya saniyede en çok bir istek)
    rows.forEach(r => { const s = r.x ? r.x.s : "_"; (groups[s] = groups[s] || []).push(r); });
    const keys = Object.keys(groups).filter(k => k !== "_").sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const gone = groups._ || [];
    const head = '<header class="appbar"><div class="appbar-in"><h1>Sepetim</h1>' + profBtn() + "</div></header>";
    if (!cart.length) return { tab: "sepet", html: head + empty("", "Sepetin boş", "", "#/", "Ürünlere göz at") };
    const im = u => u ? '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
    const row = r => {
      const x = r.x, sz = r.c.sz && !yerTutucu(r.c.sz) ? r.c.sz : "", ref = x ? x.ref || x.old : 0;
      const beden = !x ? (sz ? "Beden " + esc(sz) : "") : x.sz && x.sz.length && (x.sz.length > 1 || !r.ok)
        ? '<button class="cbeden" data-cart-beden="' + esc(x.u) + '" data-sz="' + esc(r.c.sz || "") + '" aria-label="' + bAdX(x) + ' değiştir">' + (sz ? bAdX(x) + " " + esc(sz) : bAdX(x) + " seç") + I.chev + "</button>"
        : sz ? bAdX(x) + " " + esc(sz) : x.szYok === 1 ? "Bedeni mağazada seçersin" : x.szYok === 2 ? "Tek beden" : "";
      return '<div class="crow' + (r.ok ? "" : " off") + '">' +
        '<span class="cimg">' + im(x ? x.img : r.c.img) + "</span>" +
        '<span class="cbody"><b>' + (x ? '<a class="cad" href="' + itemHref(x) + '">' + esc(x.n) + "</a>" : esc(r.c.n || "Bu ürün artık listede yok")) + "</b>" +
        '<span class="cmeta">' + beden + (r.ok ? "" : "<em>" + (katBilinmez(r.c.u) ? "Şu an denetlenemedi" : x ? "Stokta görünmüyor" : "Artık listede yok") + "</em>") + "</span>" +
        (x ? '<span class="cprice">' + tlx(x.eff) + (r.ok && ref > x.eff ? " <s>" + tlx(ref) + "</s>" : "") + (x.eff < x.now ? "<i>Sepette</i>" : "") + "</span>" +
          '<a class="cgor" ' + storeAttrs(x) + ">" + esc(BRANDS[x.s].name) + " mağazasında gör" + I.ext + "</a>" : "") + "</span>" +
        '<button class="clear-btn" data-cart-del="' + esc(r.c.u) + '" data-sz="' + esc(r.c.sz || "") + '" aria-label="Sepetten çıkar">' + I.x + "</button></div>";
    };
    const sirada = siraMagazalar(), coklu = sirada.length > 1, odeme = sirada.filter(s => !SEPET_YALNIZ[s]).length, acik = keys.filter(s => groups[s].some(r => r.ok)), tek = acik.length === 1;
    const eylem = (s, ok, cls) => {      // mağazanın kendi düğmesi: tek mağazada alttaki çubukta, çoksa kartın içinde
      const link = cartLink(s, ok), ad = '" aria-label="' + esc(BRANDS[s].name) + ": ";
      if (link) return NATIVE && NP.StoreCart ? '<button class="' + cls + '" data-cart-shop="' + s + ad + 'ödemeye geç">Ödemeye geç</button>'
        : '<a class="' + cls + '" href="' + esc(link) + '" target="_blank" rel="noopener" data-out="' + s + '" data-ck="sepet' + ad + 'ödemeye geç">Ödemeye geç</a>';
      if (AUTO(s)) { const y = sepetYazi(s); return '<button class="' + cls + '" data-cart-auto="' + s + ad + y + '">' + y + "</button>"; }
      return '<button class="' + cls + '" data-cart-go="' + s + ad + (NATIVE ? 'mağazada tamamla">Mağazada tamamla' : sepetYazi(s) + '">' + sepetYazi(s)) + "</button>";
    };
    let toplam = 0, indirim = 0, kargo = 0, belirsiz = false, olasi = false, cubuk = "";
    const kartlar = keys.map(s => {
      const g = groups[s], ok = g.filter(r => r.ok), sm = r2(ok.reduce((t, r) => t + r.x.eff, 0)), ad = esc(BRANDS[s].name),
        gor = ok.length ? gorOku(s, ok) : null, tm = gor ? gor.t : sm, fark = r2(sm - tm), ind = gor ? 0 : sepetInd(s, sm),
        // Birden çok üründe mağazanın çoklu alım indirimi de olabilir (okunmuyor): tutar yarıya inse bile eşik geçiliyorsa kesin sayılır
        si = ok.length ? shipInfo(s, tm, gor ? tm : Math.min(sm - ind, ok.length > 1 ? sm / 2 : sm)) : null, tek_ = gor ? "" : ok.length ? sepetTeklif(s, sm) : "";
      toplam += tm; if (fark > 0) indirim += fark; if (tek_ && ind) olasi = true; ok.forEach(r => { const f = r.x.ref || r.x.old; if (f > r.x.eff) indirim += f - r.x.eff; });
      if (si) { if (si.n === null) belirsiz = true; else kargo += si.n; }
      if (tek && ok.length) cubuk = eylem(s, ok, "btn accent");
      return '<section class="cgroup"><h3><a class="cstore" href="#/marka/' + esc(s) + '">' + logoOpen(s, " sm") + "</span>" + ad + I.chev + "</a>" + (ok.length ? '<span class="n">' + tlx(tm) + "</span>" : "") + "</h3>" + g.map(row).join("") +
        (tek_ ? '<p class="cteklif">' + tek_ + "</p>" : "") +
        (gor && fark ? '<p class="cteklif">' + (fark > 0 ? ad + " sepette <b>" + tlx(fark) + "</b> indirim yaptı." : ad + " sepetinde tutar " + tlx(-fark) + " daha yüksek.") + "</p>" : "") +
        (si ? (si.kalan ? '<a class="cfree" href="' + esc(kargoEkLink(s, ok.map(r => r.x), si.eksik)) + '"><span>' + si.kalan + '</span><span class="cfree-b">Ürün ekle' + I.chev + '</span><i aria-hidden="true"><u style="width:' + si.oran + '%"></u></i></a>' : "") +
          '<div class="cfoot"><details><summary' + (si.ok ? ' class="ok"' : "") + ">" + si.kisa + I.chev + "</summary>" +
            '<div class="csum"><span>Ürünler</span><span>' + tlx(sm) + "</span></div>" + (fark ? '<div class="csum"><span>' + (fark > 0 ? "Sepet indirimi" : "Mağazadaki fark") + "</span><span>" + (fark > 0 ? "−" : "+") + tlx(Math.abs(fark)) + "</span></div>" : "") + '<div class="csum"><span>Kargo</span><span>' + si.kargo + '</span></div><div class="csum tot"><span>Mağaza toplamı</span><b>' + tlx(r2(tm + (si.n || 0))) + (si.n === null ? " + kargo" : "") + "</b></div>" +
            [si.not, gor ? "Tutar " + BRANDS[s].name + " sepetinde okundu, saat " + new Date(gor.z).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + "." : "", si.src, SEPET_YALNIZ[s] && AUTO(s) ? "Ödemeyi mağazada tamamlarsın: mağaza " + SEPET_YALNIZ[s] + "." : ""].filter(Boolean).map(v => '<p class="cship-src">' + esc(v) + "</p>").join("") + "</details>" +
            (tek ? "" : eylem(s, ok, "cbtn" + (coklu && sirada.indexOf(s) >= 0 ? "" : " koyu"))) + "</div>" : "") + "</section>";
    }).join("");
    const nOk = rows.filter(r => r.ok).length;
    return { tab: "sepet", html: head +
      (odeme ? '<button class="cadres" data-adr-liste><span>Teslimat adresi</span><b>' + (addr ? esc(adrAd(addr)) : "Ekle") + "</b>" + I.chev + "</button>" : "") +
      kartlar + (gone.length ? '<section class="cgroup"><h3>Artık listede olmayanlar</h3>' + gone.map(row).join("") + "</section>" : "") +
      '<p class="note cdip">Ürünü mağaza satar, ödemeyi mağazada yaparsın. Fiyat ve stok değişebilir.</p>' +
      (nOk ? '<div class="cbar"><div class="cbar-in"><div class="cbar-t"><b>' + tlx(r2(toplam + kargo)) + "</b><span>" + [belirsiz && !olasi ? "+ kargo" : "", olasi ? (belirsiz ? "kargo ve mağaza indirimi hariç" : "mağaza indirimi hariç") : indirim >= 1 ? "<em>" + tlx(Math.floor(r2(indirim))) + " indirim</em>" : belirsiz ? "" : nOk + " ürün"].filter(Boolean).join(" · ") + "</span></div>" +
        (coklu ? '<button class="btn accent cikili" data-sira-basla>' + (odeme ? "Sırayla öde" : "Sırayla sepete git") + " <small>" + (odeme && odeme < sirada.length ? odeme + " ödeme, " + (sirada.length - odeme) + " sepet" : sirada.length + " mağaza") + "</small></button>" : cubuk) + "</div></div>" : "") };
  }
  /* Uygulamada otomatik sepet (yalnızca iOS/Android uygulaması): mağazanın kendi sitesi uygulama içinde açılır,
     aşağıdaki iki işlev o sayfada çalışır. Sitede (tarayıcıda) bu yol yoktur; başka sitenin sepetine yazılamaz. */
  // Yalnızca gerçek mağazada sepete ekleme ve geri çıkarma denenmiş olanlar (14.12.2026). Flormar yok: ürünleri renk seçimi istiyor, renk bilgisini okumuyoruz.
  /* Uygulamada her mağazanın sepeti hazırlanır. İki yol var:
     1) Akinon altyapılı mağazalar: mağazanın kendi sepet servisine yazılır (hızlı ve kesin).
     2) Diğer hepsi ve (1) hiç ürün ekleyemezse: assets/sepet-surucu.js — ürün sayfasını açıp bedeni seçen, sepete ekleyip denetleyen,
        ödeme adımında adresi yazıp kart adımında duran genel sürücü. */
  const SEPET_AKINON = ["gap", "koton", "ms", "sportive", "madamecoco"];
  // Misafir alışverişte telefona/e-postaya onay kodu gönderen mağazalar: sürücü kimlik formundaki "Devam"a basmaz, kullanıcı basar
  const SEPET_KOD = ["tac", "linens", "fitmoda"];
  const SEPET_YOL = { dagi: "/cart", colins: "/cart", columbia: "/basket", puma: "/checkout/cart/", sporthink: "/sepet", hatemoglu: "/sepet", koton: "/baskets/basket/", gap: "/baskets/basket/", ms: "/baskets/basket/",
    sportive: "/baskets/basket/", ayakkabidunyasi: "/cart", jeanslab: "/sepetim", hotic: "/sepetim", saatsaat: "/checkout/cart/index/",
    madamecoco: "/baskets/basket/", tac: "/sepetim", linens: "/sepetim", fitmoda: "/cart", konyalisaat: "/cart", slazenger: "/sepet",
    flo: "https://checkout.flo.com.tr/basket" };      // sepeti ayrı alt alanda: tam adres yazılır, sürücü durumunu iki alan arasında taşır
  const SEPET_DENENMEDI = Object.keys(BRANDS).filter(s => BRANDS[s].yeni);   // yönetimden yeni eklenen mağaza (campaigns.js "yeni"): sepeti henüz gerçek mağazada denenmedi, ürünler mağazada açılır
  const AUTO = s => NATIVE && !!NP.StoreCart && !!BRANDS[s] && SEPET_DENENMEDI.indexOf(s) < 0;
  // Yalnızca sepeti doldurulan mağazalar: Kütahya'da üyeliksiz yol yok.
  // Taç, Linens, Fitmoda (kod) ve Konyalı Saat (güvenlik doğrulaması) ödemeye götürülür: form dolar, o adımı kullanıcı geçer, "Devam et" sürdürür.
  // Saat&Saat (telefona kod) ve Hatemoğlu da öyle (Bahadır, 23 Aralık): T.C. kimlik numarası Dipbu'da sorulmaz ve saklanmaz, mağaza isterse kullanıcı mağazanın kutusuna yazar
  const SEPET_YALNIZ = load("ir-kayit", 0) === 1 && load("ir-tam", 0) === 1 ? {} : { kutahyaporselen: "üyelik istiyor" };
  const sepetYazi = s => SEPET_YALNIZ[s] ? "Sepete git" : "Ödemeye geç";
  // Sürücü önce siteden okunur (mağaza sayfası değişince uygulama güncellemesi beklemeden düzeltilebilsin), olmazsa paketteki kopya kullanılır
  // Ölçüm kipi (tools/sepet-olcum.sh, yalnızca geliştirme derlemesinde kullanılır): paketteki sürücü denenir, adım kaydı açılır, ortaklık bağlantısına tıklanmaz
  const sepetOlcum = () => load("ir-kayit", 0) === 1;
  let DRV = "", drvP = null;
  function drvSrc() {
    if (DRV) return Promise.resolve(DRV);
    if (drvP) return drvP;
    const get = (u, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error("zaman")), ms); fetch(u, { cache: "no-store" }).then(r => r.ok ? r.text() : Promise.reject(new Error(r.status))).then(x => { clearTimeout(t); /DIPBU_DRV/.test(x) ? ok(x) : no(new Error("icerik")); }, e => { clearTimeout(t); no(e); }); });
    drvP = (sepetOlcum() ? get("/assets/sepet-surucu.js", 3500) : get("https://dipbu.app/assets/sepet-surucu.js", 3500).catch(() => get("/assets/sepet-surucu.js", 3500))).then(x => { DRV = x; drvP = null; return x; }, e => { drvP = null; throw e; });
    return drvP;
  }
  if (NATIVE && NP.StoreCart) setTimeout(() => drvSrc().catch(() => {}), 2500);
  // Mağaza sayfasında çalışır: her ürünün seçilen bedenini mağazanın kendi verisinden bulur, stoktaysa sepete ekler. Bulamadığını eklemez.
  // Akinon ödeme adımları mağazanın kendi servisiyle: üyeliksiz giriş, adres, kargo; kart sayfasında durur
  const INJ_CHECKOUT = async function (a) {
    const log = [], out = (done, stop) => JSON.stringify({ done: done, stop: stop || "", log: log });
    try {
      const ck = n => (document.cookie.split("; ").find(c => c.indexOf(n + "=") === 0) || "").split("=")[1] || "";
      const H = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
      const J = async (u, o) => { const r = await fetch(u, Object.assign({ credentials: "same-origin", headers: H }, o || {})); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j: j }; };
      let P = "", c = await J("/orders/checkout/");
      if (!(c.j && c.j.context_list)) { P = "/api/client"; c = await J(P + "/orders/checkout/"); }
      if (!(c.j && c.j.context_list)) return out(false, "read");
      const post = (path, fields, json) => {
        const hd = Object.assign({}, H), tk = ck("csrftoken"); if (tk) hd["X-CSRFToken"] = tk;
        let url = P + path, body;
        if (P) { hd["Content-Type"] = "application/json"; body = JSON.stringify(fields); url += (url.indexOf("?") >= 0 ? "&" : "?") + "options=" + encodeURIComponent(JSON.stringify(json ? { contentType: "application/json" } : { useFormData: true })); }
        else if (json) { hd["Content-Type"] = "application/json"; body = JSON.stringify(fields); }
        else { hd["Content-Type"] = "application/x-www-form-urlencoded"; body = new URLSearchParams(fields).toString(); }
        return J(url, { method: "POST", headers: hd, body: body });
      };
      const pages = r => ((r.j && r.j.context_list) || []).map(x => x.page_name);
      const ctx = (r, n) => { const x = ((r.j && r.j.context_list) || []).find(x => x.page_name === n); return (x && x.page_context) || null; };
      const bad = r => !(r.s >= 200 && r.s < 300) || !r.j || (r.j.errors && Object.keys(r.j.errors).length > 0);
      const note = (step, r) => { log.push(step + ":" + r.s + ":" + pages(r).join(",") + (r.j && r.j.errors ? ":" + JSON.stringify(r.j.errors).slice(0, 140) : (r.j && !r.j.context_list ? ":" + JSON.stringify(r.j).slice(0, 140) : ""))); };
      const fold = s => String(s || "").toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a").replace(/[^a-z0-9]+/g, " ").trim().replace(/ (mahallesi|mah|mh)$/, "");
      const d10 = String(a.tel || "").replace(/\D/g, "").replace(/^(90|0)/, ""); if (d10.length !== 10) return out(false, "tel");
      const tels = ["0" + d10, d10];
      note("start", c);
      for (let turn = 0; turn < 8; turn++) {
        const pg = pages(c);
        if (pg.indexOf("IndexPage") >= 0) {
          const x = ctx(c, "IndexPage");
          if (x && x.is_user_logged_in) { c = await J(P + "/orders/checkout/"); note("member", c); if (pages(c).indexOf("IndexPage") >= 0) return out(false, "read"); continue; }
          if (x && x.can_guest_purchase === false) return out(false, "noguest");
          if (a.onay === 0) return out(false, "onay");      // misafir formundaki zorunlu kutular kullanıcının: servis onları atlardı, sayfada sorulur
          let r = null, uye = false;      // "kayıtlı" yanıtı ilk denemede gelir; ikinci biçim yalnızca biçim hatası döndürür
          for (let i = 0; i < tels.length; i++) { r = await post("/orders/checkout/?page=IndexPage", { user_email: a.eposta, phone_number: tels[i], phone: tels[i] }); note("guest" + i, r); if (!bad(r)) break; if (/(telefon numarası|e-?posta adresi) sistemimizde kayıtlı/i.test(JSON.stringify((r.j && (r.j.errors || r.j)) || ""))) { uye = true; break; } }
          if (bad(r)) return out(false, uye ? "uye" : "guest");
          c = pages(r).length && pages(r).indexOf("IndexPage") < 0 ? r : await J(P + "/orders/checkout/"); note("afterguest", c);
          if (pages(c).indexOf("IndexPage") >= 0) return out(false, "guest");
          continue;
        }
        if (pg.indexOf("DeliveryOptionSelectionPage") >= 0 && pg.indexOf("AddressSelectionPage") < 0) {
          const x = ctx(c, "DeliveryOptionSelectionPage"), l = (x && x.delivery_options) || [];
          const d = l.find(o => o.delivery_option_type === "customer") || (l.length === 1 ? l[0] : null);
          if (!d) return out(false, "delivery");
          const r = await post("/orders/checkout/?page=DeliveryOptionSelectionPage", { delivery_option: d.pk }); note("delivery", r);
          if (bad(r)) return out(false, "delivery");
          c = pages(r).length ? r : await J(P + "/orders/checkout/"); continue;
        }
        if (pg.indexOf("AddressSelectionPage") >= 0) {
          const x = ctx(c, "AddressSelectionPage") || {}, have = x.addresses || [];
          let adr = have.find(o => fold(o.line) === fold(a.adres) && fold(o.first_name) === fold(a.ad) && fold(o.last_name) === fold(a.soyad)) || null;
          if (!adr) {
            const country = (x.country && x.country.pk) || 1;
            const list = async u => { const r = await J(P + u); return (r.j && (r.j.results || r.j)) || []; };
            const pick = (l, name) => { const w = fold(name), h = (Array.isArray(l) ? l : []).filter(o => fold(o.name) === w); return h.length === 1 ? h[0] : null; };
            const city = pick(await list("/address/city/?country=" + country + "&limit=9999"), a.il); if (!city) return out(false, "city");
            const town = pick(await list("/address/township/?city=" + city.pk + "&limit=9999"), a.ilce); if (!town) return out(false, "town");
            const dist = pick(await list("/address/district/?township=" + town.pk + "&limit=9999"), a.mahalle); if (!dist) return out(false, "dist");
            let r = null, baslik = "Adresim";
            for (let i = 0; i < tels.length; i++) {
              r = await post("/address/", { country: country, is_corporate: false, type: "customer", title: baslik, first_name: a.ad, last_name: a.soyad, phone_number: tels[i], city: city.pk, township: town.pk, district: dist.pk, line: a.adres, postcode: a.pk || "", company_name: "", tax_no: "", tax_office: "", e_bill_taxpayer: false }, true);
              log.push("addr" + i + ":" + r.s + ":" + (r.j && r.j.pk ? "pk" : JSON.stringify(r.j || "").slice(0, 160)));
              if (r.s >= 200 && r.s < 300 && r.j && r.j.pk) break;
              // GAP: aynı adres önceki siparişten kayıtlıysa reddedip listede de göstermiyor; adres başlığı değiştirilip bir kez daha denenir
              if (baslik === "Adresim" && (r.s === 406 || /zaten mevcut|hash_data/.test(JSON.stringify(r.j || "")))) { baslik = "Adresim " + String(Date.now()).slice(-5); i--; }
            }
            if (!(r.j && r.j.pk)) return out(false, "addr");
            adr = r.j;
          }
          const r2 = await post("/orders/checkout/?page=AddressSelectionPage", { shipping_address: adr.pk, billing_address: adr.pk }); note("addrsel", r2);
          if (bad(r2)) return out(false, "addrsel");
          c = pages(r2).length && pages(r2).indexOf("AddressSelectionPage") < 0 ? r2 : await J(P + "/orders/checkout/");
          if (pages(c).indexOf("AddressSelectionPage") >= 0 && !(c.j.pre_order && c.j.pre_order.shipping_address)) return out(false, "addrsel");
          if (pages(c).indexOf("AddressSelectionPage") >= 0) { const s0 = ctx(c, "ShippingOptionSelectionPage"); if (!s0) return out(true, ""); c = { s: 200, j: { context_list: c.j.context_list.filter(q => q.page_name !== "AddressSelectionPage" && q.page_name !== "DeliveryOptionSelectionPage"), pre_order: c.j.pre_order } }; }
          continue;
        }
        if (pg.indexOf("ShippingOptionSelectionPage") >= 0) {
          const x = ctx(c, "ShippingOptionSelectionPage"), l = (x && x.shipping_options) || [];
          if (!l.length) return out(false, "ship");
          // Listenin ilki "Ertesi Gün" olabiliyor (M&S, 24 Aralık: 149,99; standart 99,99): en ucuzu seçilir. Ücret okunamazsa mağazanın sırası
          const uc = o => { const v = parseFloat(String(o.shipping_amount == null ? o.price == null ? "" : o.price : o.shipping_amount)); return isFinite(v) && !/ma[ğg]aza/i.test(o.name || "") ? v : 1e9; };
          const en = l.reduce((m, o) => uc(o) < uc(m) ? o : m, l[0]);
          const r = await post("/orders/checkout/?page=ShippingOptionSelectionPage", { shipping_option: en.pk }); note("ship", r); log.push("shipopt:" + l.map(o => o.pk + "=" + uc(o)).join(",") + ">" + en.pk);
          if (bad(r)) return out(false, "ship");
          return out(true, "");
        }
        return out(pg.some(n => /Payment|Installment|CreditCard|Wallet|Masterpass|FundsTransfer|PayOnDelivery/.test(n)), pg.length ? "" : "read");
      }
      return out(false, "loop");
    } catch (e) { log.push("x:" + String(e).slice(0, 120)); return out(false, "err"); }
  };
  /* Mağazanın sepet tutarı Dipbu'dakinden farklıysa ödeme ekranının üstünde yazılır (mağaza sayfasında çalışır). Mağaza fiyatı gün içinde
     değiştirebiliyor (GAP 22 Aralık öğlen 608 üründe fiyatı %27 yükseltti; feed bunu sonradan verdi) ya da sepette indirim yapabiliyor. */
  const SEPET_FARK = function (magaza, dipbu, ind) {
    if (!(magaza > 0) || !(dipbu > 0) || Math.abs(magaza - dipbu) < Math.max(1, dipbu * 0.005)) return "";
    var y = function (v) { return v.toLocaleString("tr-TR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " TL"; };
    if (ind > 0 && Math.abs(dipbu - magaza - ind) < 1) return "Mağaza sepette " + y(ind) + " indirim yaptı";
    return "Mağaza tutarı " + y(magaza) + ", Dipbu'da " + y(dipbu);
  };
  const INJ_CART = async function (items) {
    const ck = n => (document.cookie.split("; ").find(c => c.indexOf(n + "=") === 0) || "").split("=")[1] || "";
    const H = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
    const J = async (u, o) => { const r = await fetch(u, Object.assign({ credentials: "same-origin", headers: H }, o || {})); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j }; };
    const norm = v => String(v == null ? "" : v).trim().toUpperCase().replace(",", ".").replace(/(^|[\/-])([2-6])X(?=[SL](?:$|[\/-]))/g, (m, b, n) => b + "X".repeat(+n));      // "2XL" = "XXL"
    const pks = r => ((r.j && r.j.basket && r.j.basket.basketitem_set) || []).map(i => i.product.pk);
    const out = [];
    let P = "", b = await J("/baskets/basket/");        // mağazanın sepet adresi iki türden biridir
    if (!(b.j && b.j.basket)) { P = "/api/client"; b = await J(P + "/baskets/basket/"); }
    if (!(b.j && b.j.basket)) return JSON.stringify({ items: items.map(it => ({ u: it.u, sz: it.sz || "", err: "Mağazanın sepeti okunamadı" })), count: null, total: null });
    const W = P + "/baskets/basket/" + (P ? "?options=" + encodeURIComponent(JSON.stringify({ contentType: "application/json" })) : "");
    const hd0 = () => { const h = Object.assign({ "Content-Type": "application/json" }, H), tk = ck("csrftoken"); if (tk) h["X-CSRFToken"] = tk; return h; };
    // Mağazanın sepeti önce boşaltılır: aynı ürüne birkaç kez girilince adet artmasın
    const old = pks(b);
    for (const pk of old) await J(W, { method: "PUT", headers: hd0(), body: JSON.stringify({ product: pk, quantity: 0, attributes: {} }) });
    if (old.length) { b = await J(P + "/baskets/basket/"); if (pks(b).length) return JSON.stringify({ items: items.map(it => ({ u: it.u, sz: it.sz || "", err: "Mağazanın sepeti boşaltılamadı" })), count: null, total: null }); }
    const have = new Set(pks(b));
    const oku = items.map(it => J(it.u + "?format=json").catch(() => null));      // ürün bilgileri birlikte okunur, sepete tek tek eklenir
    for (const [no, it] of items.entries()) {
      const res = { u: it.u, sz: it.sz || "", n: it.n || "" };      // n: eklenemezse mağaza ekranında yazar
      try {
        const d = await oku[no]; if (!d) throw 0;
        if (!d.j || !d.j.product) { res.err = "Ürün mağazada bulunamadı"; out.push(res); continue; }
        let pk = d.j.product.pk, ok = d.j.product.in_stock !== false;
        const v = (d.j.variants || []).find(x => /beden|numara|size|boy$|ebat/i.test(x.attribute_key || ""));
        if (it.sz || v) {
          const alt = l => { const m = String(l || "").trim().match(/^(.+?)\s*\(\s*(?:UK|EU|US|TR|EUR)?\s*([^)]+?)\s*\)$/i); return m ? [norm(m[1]), norm(m[2])] : []; };   // "37 (UK 4)" gibi iki adlı beden
          // Çocuk bedeni iki türlü yazılıyor: "9-10 Yaş" ile "9-10Y" (M&S), "6-9 Ay" ile "6-9A"/"6-9M". Birebir ad yoksa ve tek seçenek uyuyorsa o alınır
          const yas = l => { const m = norm(l).replace(/\s+/g, "").match(/^(\d{1,2}(?:-\d{1,2})?)(YAŞ|YAS|YIL|Y|AY|A|M)$/); return m ? m[1] + (/^Y/.test(m[2]) ? "Y" : "A") : ""; };
          let o = null;
          if (it.sz) o = v && (v.options.find(o => norm(o.label) === norm(it.sz)) || v.options.find(o => alt(o.label).includes(norm(it.sz))));
          else { const tek = (v.options || []).filter(o => o.product && o.is_selectable !== false && o.in_stock !== false); if (tek.length === 1) o = tek[0]; }   // tek ebatlı ürün: mağazadaki tek seçenek ("Tek Beden")
          if (it.sz && !o && v && yas(it.sz)) { const y = v.options.filter(o => yas(o.label) === yas(it.sz)); if (y.length === 1) o = y[0]; }
          // Ölçü seçenek değil, bu adresteki ürünün kendi özelliğiyse (Madame Coco "EbatBoyut": "50 x 70 cm") ürün zaten doğru ölçüdür
          const sade = x => norm(x).replace(/\s+/g, "").replace(/CM$/, ""), at = d.j.product.attributes || {};
          if (!v && it.sz && Object.keys(at).some(k => /ebat|boyut|beden|size/i.test(k) && sade(at[k]) === sade(it.sz))) o = { product: { pk: pk, in_stock: ok }, is_selectable: true };
          if (!o || !o.product) { res.err = it.sz ? "Beden mağazada bulunamadı" : "Bedeni mağazanın sayfasında seç"; out.push(res); continue; }
          pk = o.product.pk; ok = o.is_selectable !== false && o.product.in_stock !== false && !(typeof o.product.stock === "number" && o.product.stock <= 0);
        }
        if (!ok) { res.err = "Stokta kalmamış"; out.push(res); continue; }
        res.pk = pk;
        if (!have.has(pk)) {
          const a = await J(W, { method: "POST", headers: hd0(), body: JSON.stringify({ product: pk, quantity: 1, attributes: {} }) });
          if (a.s >= 200 && a.s < 300 && a.j && a.j.basket) have.add(pk); else { res.err = "Mağaza sepete eklemedi (" + a.s + ")"; delete res.pk; }
        }
      } catch (e) { res.err = "Bağlantı hatası"; delete res.pk; }
      out.push(res);
    }
    // Son denetim: yalnızca mağazanın sepetinde gerçekten görünen ürün "eklendi" sayılır
    b = await J(P + "/baskets/basket/"); const bk = b.j && b.j.basket, inb = new Set(pks(b));
    out.forEach(r => { if (r.pk != null) { if (inb.has(r.pk)) r.ok = true; else r.err = "Mağazanın sepetinde görünmüyor"; delete r.pk; } });
    return JSON.stringify({ api: P, items: out, count: bk ? bk.total_quantity : null, total: bk ? bk.total_amount : null });
  };
  // Mağazanın her sayfasında çalışır: çerez penceresinde "tümünü reddet / yalnızca zorunlu" seçeneğine basar (kabul etmez)
  // Bazı mağazalar (Hatemoğlu) reddedince sayfayı yeniler; bu, giriş sayfasında başlatılan sepete geçişi ya da servis isteğini yarıda kesiyordu.
  // O sayfada sepete geçilene kadar (en çok 15 sn; servis çalışırken 40 sn) basılmaz, pencere sonraki sayfada reddedilir
  const INJ_PREP = function (run, surucu) {
    if (window.__dipbuPrep) return; window.__dipbuPrep = 1;
    var bekSay = 0, SEPET = /(^|\/)(sepet(im)?|cart|basket|baskets\/basket|shopping-?cart|alisveris-?sepeti(m)?|bag|checkout\/cart)(\/index)?(\.html|\.aspx)?\/?$/i;
    var bekle = function () {
      try {
        if (window.__dipbuStop || sessionStorage.getItem("dipbuStop")) return false;
        if (window.__dipbuBek) return Date.now() - window.__dipbuBek < 40000;
        if (!run || SEPET.test(location.pathname) || ++bekSay > 30) return false;
        var S = JSON.parse(sessionStorage.getItem("dipbuDrv") || "null");
        return S && S.run === run ? S.step === "bos" : !!surucu;
      } catch (e) { return false; }
    };
    var RX = /^(tüm çerezleri reddet|tüm çerezlerin kullanımı(nı)? reddet|tümünü reddet|hepsini reddet|sadece zorunlu( çerezler(i kabul et)?)?|yalnızca (zorunlu|gerekli)( çerezler)?|zorunlu çerezler(le devam et)?|reject all( cookies)?)$/;
    // Yalnız "Reddet" yazan düğme çerez penceresinin içindeyse sayılır. Cookiebot'ta (Ayakkabı Dünyası) düğmenin ve sarmalayanlarının kendi
    // kimliğinde de "cookie" geçer: en yakın kutuda durulmaz, "çerez" yazan kutuya kadar çıkılır
    var cerezMi = function (e) {
      if (e.id === "CybotCookiebotDialogBodyButtonDecline") return true;
      for (var p = e.parentElement; p && p !== document.body; p = p.parentElement)
        if (/çerez/i.test((p.textContent || "").slice(0, 3000)) && (p === e.parentElement || p.matches("[role=dialog],[aria-modal=true],[class*=cookie i],[class*=cerez i],[id*=cookie i],[class*=modal i],form"))) return true;
      return false;
    };
    var n = 0, tm = setInterval(function () {
      if (bekle()) return;
      if (++n > 40) return clearInterval(tm);
      var roots = [document], hit = null;
      document.querySelectorAll("*").forEach(function (e) { if (e.shadowRoot) roots.push(e.shadowRoot); });
      for (var r = 0; r < roots.length && !hit; r++) {
        var c = roots[r].querySelectorAll("[data-name],button,a,[role=button]");
        for (var i = 0; i < c.length; i++) {
          var e = c[i], t = String(e.innerText || e.textContent || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("tr");
          if ((e.getAttribute("data-name") === "Tümünü Reddet" || RX.test(t) || (t === "reddet" && cerezMi(e))) && e.getClientRects().length) { hit = e; break; }
        }
      }
      if (hit) {
        clearInterval(tm);
        // Bazı mağazalar (Sporthink) reddedince sayfayı yeniler ve pencereyi yine açar: oturumda en çok 2 kez basılır, yoksa sayfa sonsuz yenilenir
        var k = 0; try { k = +sessionStorage.getItem("dipbuCerez") || 0; if (k < 2) sessionStorage.setItem("dipbuCerez", k + 1); } catch (e) {}
        if (k < 2) hit.click();
      }
    }, 500);
  };
  let autoRes = null, autoStore = "", autoKey = "";
  // Ortaklık bağlantısıyla açılan sayfa, mağaza takip bilgisini kaydetmeden değiştirilmez (sürücüdeki takipBekle ile aynı kural; sepeti servisle kuran mağazalar)
  const INJ_TAKIP = async function () {
    var id = new URLSearchParams(location.search).get("transaction_id"); if (!id) return;
    for (var t = 0, tam = 0; t < 6000; t += 200) {
      var y = document.cookie; try { for (var i = 0; i < localStorage.length; i++) y += " " + localStorage.getItem(localStorage.key(i)); } catch (e) {}
      if (y.indexOf(id) >= 0 || y.indexOf(encodeURIComponent(id)) >= 0 || document.readyState === "complete" && (tam += 200) > 3000) return;
      await new Promise(function (r) { setTimeout(r, 200); });
    }
  };
  // Kayıtlı adres yoksa mağazaya gidilmez: kullanıcı adresini girer ya da ürünleri yalnızca mağazanın sepetine ekletir
  function cartAuto(s, sadece) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s); if (!rows.length) return;
    if (SEPET_YALNIZ[s]) sadece = true;
    if (!sadece && !addrOk(addr)) {
      adresIste(false, '<button class="btn block ghost" data-cart-only="' + esc(s) + '">Yalnızca sepeti doldur</button>');
      return;
    }
    drvSrc().then(src => cartAutoGo(s, rows, src, !!sadece || !addrOk(addr)), () => toast("Sepet hazırlanamadı. İnternet bağlantını denetleyip yeniden dene."));
  }
  /* Sırayla öde: sepetteki mağazalar tek düğmeyle arka arkaya açılır. Biri kapanınca sonucu ve "Sıradaki" düğmesi gelir.
     Kart ekranına gidenler önce, yalnızca sepeti doldurulanlar sonra. Ödeme görülmediği için hiçbir mağaza "ödendi" sayılmaz. */
  let sira = null;
  function siraMagazalar() {
    const l = []; cartRows().forEach(r => { if (r.ok && AUTO(r.x.s) && l.indexOf(r.x.s) < 0) l.push(r.x.s); });
    return l.filter(s => !cartLink(s, cartRows().filter(r => r.ok && r.x.s === s)))
      .sort((a, b) => (SEPET_YALNIZ[a] ? 1 : 0) - (SEPET_YALNIZ[b] ? 1 : 0) || BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
  }
  function siraBasla(sadece) {
    const l = siraMagazalar(); if (!l.length) return;
    if (!sadece && !addrOk(addr) && l.some(s => !SEPET_YALNIZ[s])) {
      adresIste(true, '<button class="btn block ghost" data-sira-sepet>Yalnızca sepetleri doldur</button>');
      return;
    }
    sira = { l: l, i: 0, sadece: !!sadece }; cartAuto(l[0], sira.sadece);
  }
  function siraAlt() {       // mağaza ekranı kapanınca sonuç penceresinin altı
    const n = sira.l.length, son = sira.i + 1 >= n;
    return (son ? '<p class="cnote">Sepetindeki bütün mağazalar açıldı.</p>' : '<button class="btn accent block" data-sira-sonraki>Sıradaki: ' + esc(BRANDS[sira.l[sira.i + 1]].name) + " (" + (sira.i + 2) + "/" + n + ")</button>") +
      '<button class="btn block ghost" data-sira-yeniden>' + esc(BRANDS[sira.l[sira.i]].name) + " mağazasını yeniden aç</button>" +
      '<button class="btn block ghost" data-sira-bitir>' + (son ? "Kapat" : "Şimdilik bitir") + "</button>";
  }
  function siraGit(adim) {
    if (!sira) return;
    // Arada sepetten çıkarılan ya da stoktan düşen mağaza atlanır
    const var_ = siraMagazalar(); let i = sira.i + adim;
    while (i < sira.l.length && var_.indexOf(sira.l[i]) < 0) i++;
    closeSheet(true);
    if (i >= sira.l.length) { sira = null; toast("Sırada başka mağaza kalmadı"); return; }
    sira.i = i; cartAuto(sira.l[i], sira.sadece);
  }
  function cartAutoGo(s, rows, src, sadece) {
    const base = new URL(rows[0].x.u).origin, aki = SEPET_AKINON.indexOf(s) >= 0;
    const dm = Math.round(rows.reduce((t, r) => t + r.x.eff, 0) * 100) / 100;      // Dipbu'daki ürün tutarı
    const cfg = { run: "r" + Date.now(), dm, ind: sepetInd(s, dm), kayit: sepetOlcum() ? 1 : 0, store: s, cart: SEPET_YOL[s] || "", kod: SEPET_KOD.indexOf(s) >= 0 ? 1 : 0, sadeceSepet: sadece ? 1 : 0, dvm: !sadece && addrOk(addr) ? 1 : 0, onay: addr ? addr.onay : 0, items: rows.map(r => ({ u: r.x.u, sz: yerTutucu(r.c.sz) ? "" : r.c.sz || "", n: r.x.n })),
      addr: !sadece && addrOk(addr) ? { ad: addr.ad, soyad: addr.soyad, eposta: addr.eposta, tel: addr.tel, il: addr.il, ilce: addr.ilce, mahalle: addr.mahalle, adres: addr.adres, pk: addr.pk || "", onay: addr.onay } : null };
    const drv = src + ";window.DIPBU_DRV(" + JSON.stringify(cfg) + ");0";
    const prep = "(" + INJ_PREP.toString() + ")(" + JSON.stringify(cfg.run) + "," + (aki ? 0 : 1) + ");0", bos = "return JSON.stringify({ items: [{ ok: true }], count: 0, total: null, fallback: 1 });";
    const entry = (!sepetOlcum() || load("ir-ortak", 0) === 1) && rows[0].x.aff && /^https:/.test(rows[0].x.aff) ? rows[0].x.aff : "";      // mağazaya ortaklık bağlantısıyla girilir
    autoRes = null; autoStore = s; autoKey = gorAnahtar(rows);
    let o;
    if (aki) {
      const items = rows.map(r => ({ u: new URL(r.x.u).pathname, sz: yerTutucu(r.c.sz) ? "" : r.c.sz || "", n: r.x.n }));
      o = { url: base + "/", checkout: base + "/orders/checkout/", cover: 150,
        // Servis hiç ürün ekleyemezse sürücüye düşülür: aynı ekranda ürünler tek tek açılıp eklenir.
        // Mağaza "bu beden tükendi" dediyse düşülmez: sürücü sayfada başka bir bedeni ekleyebilir (GAP'te 30X32 yerine 28X30 eklendi)
        cart: "try { window.__dipbuBek = Date.now(); } catch (e) {} sessionStorage.removeItem('dipbuCo'); sessionStorage.removeItem('dipbuUye'); var __r = await (" + INJ_CART.toString() + ")(" + JSON.stringify(items) + "); try { var __j = JSON.parse(__r); if (!__j.items.some(function (x) { return x.ok || x.err === 'Stokta kalmamış'; })) { sessionStorage.setItem('dipbuUseDrv', '1'); " + bos + " } if (typeof __j.total !== 'undefined' && __j.items.every(function (x) { return x.ok; })) { var __f = (" + SEPET_FARK.toString() + ")(+__j.total, " + dm + ", " + sepetInd(s, dm) + "); if (__f) { __j.fark = __f; __r = JSON.stringify(__j); } } } catch (e) {} sessionStorage.removeItem('dipbuUseDrv'); return __r;",
        // Ödeme adımları önce mağazanın servisiyle; olmazsa sürücü ödeme sayfasındaki formu doldurur. Adres yoksa kullanıcı kendisi yazar.
        checkoutScript: "if (sessionStorage.getItem('dipbuUseDrv')) return JSON.stringify({ done: false, stop: 'drv' });" + (cfg.addr
          ? " var __c = await (" + INJ_CHECKOUT.toString() + ")(" + JSON.stringify(cfg.addr) + "); try { var __d = JSON.parse(__c); sessionStorage.setItem('dipbuCo', __d.done ? '1' : '0'); if (__d.stop === 'uye') sessionStorage.setItem('dipbuUye', '1'); } catch (e) {} return __c;"
          : " return JSON.stringify({ done: false, stop: 'self' });"),
        fill: "if (sessionStorage.getItem('dipbuUseDrv')) {" + drv + "} else " + (cfg.addr
          ? "{" + src + ";window.DIPBU_DRV(" + JSON.stringify(Object.assign({}, cfg, { run: cfg.run + "p", basla: "pay" })) + ");}0"
          : "{ try { window.webkit.messageHandlers.dipbu.postMessage('self'); } catch (e) {} }0") };
      // Yalnızca sepet: servis ürünleri ekler, mağazanın sepet sayfası açılır ve orada durulur
      if (sadece) { o.checkout = base + (SEPET_YOL[s] || "/baskets/basket/"); o.checkoutScript = "if (sessionStorage.getItem('dipbuUseDrv')) return JSON.stringify({ done: false, stop: 'drv' }); return JSON.stringify({ done: false, stop: 'cart' });";
        o.fill = "if (sessionStorage.getItem('dipbuUseDrv')) {" + drv + "} else { try { window.webkit.messageHandlers.dipbu.postMessage('cart'); } catch (e) {} }0"; }    } else {
      // Sürücünün ilk işi mağazanın sepetini boşaltmak: doğrudan sepet sayfası açılır, arada boşuna sayfa yüklenmez
      o = { url: base + (SEPET_YOL[s] || "/").replace(/^https:\/\/[^/]+/, ""), checkout: rows[0].x.u, yerinde: 1, cover: 150, cart: bos, checkoutScript: "", fill: drv };
    }
    // "Devam et" düğmesi (yeni uygulama): kullanıcı girişini, kodunu ya da beden seçimini bitirince sürücü kaldığı yerden sürer
    if (!sadece && cfg.addr) {
      const dv = c => "{" + src + ";window.DIPBU_DRV(" + JSON.stringify(Object.assign({}, c, { devam: "DEVAM_NO" })) + ");}";
      o.resume = aki ? "if (sessionStorage.getItem('dipbuUseDrv')) " + dv(cfg) + " else " + dv(Object.assign({}, cfg, { run: cfg.run + "p", basla: "pay" })) + "0" : dv(cfg) + "0";
    }
    // Servisle kurulan sepette bütün işler giriş sayfasında yapılır; oradan ayrılmadan önce takip kaydı beklenir (o ana dek çoğunlukla bitmiştir)
    if (aki && entry) o.checkoutScript = "try { await (" + INJ_TAKIP.toString() + ")(); } catch (e) {} " + o.checkoutScript;
    o.title = BRANDS[s].name; o.prep = prep; o.adim = sadece ? 2 : 4; if (entry) o.entry = entry;
    NP.StoreCart.open(o).catch(() => toast("Mağaza sayfası açılamadı"));
    track("begin_checkout", { store: s, items: rows.length }); hakOlay("magaza_git", { deger: rows.length, magaza: s });
  }
  // Bağlantıyla sepet kuran mağaza (Shopify): uygulamada ödeme sayfası yine uygulama içinde açılır
  function cartShop(s, link) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s);
    if (!rows.length || !NATIVE || !NP.StoreCart) return;
    autoRes = null; autoStore = "";     // sepete ekleme mağazanın bağlantısıyla olur; sonuç raporu yazmayız
    NP.StoreCart.open({ url: new URL(rows[0].x.u).origin + "/", checkout: link, title: BRANDS[s].name, ...(/^https:/.test(rows[0].x.aff || "") ? { entry: rows[0].x.aff } : {}),
      cart: "return JSON.stringify({ items: [{ ok: true }], count: " + rows.length + ", total: null });",
      prep: "(" + INJ_PREP.toString() + ")();0", fill: "" })
      .catch(() => toast("Mağaza sayfası açılamadı"));
    track("begin_checkout", { store: s, items: rows.length }); hakOlay("magaza_git", { deger: rows.length, magaza: s });
  }
  function autoDone() {      // mağaza ekranı kapanınca: neyin eklendiğini, neyin eklenemediğini olduğu gibi göster
    const s = autoStore, r = autoRes; autoStore = ""; const sirada = !!sira && sira.l[sira.i] === s;
    if (s && sirada && !(r && r.items)) {
      openSheet('<h2 id="sheet-t">' + esc(BRANDS[s].name) + "</h2><p>Sonuç okunamadı. Mağazanın sepetini kontrol et.</p>" + siraAlt()); return;
    }
    if (!s || !r || !r.items) return;
    if (r.total != null && routeNow().indexOf("#/sepet") === 0) render();      // mağazada okunan tutar sepete yazılır
    const kf = u => { try { return decodeURIComponent(new URL(u, "https://x").pathname).toLowerCase().replace(/\/+$/, ""); } catch (e) { return String(u); } };
    const by = {}; cartRows().forEach(c => { if (c.x && c.x.s === s) by[kf(c.x.u)] = c.x; });
    r.items.forEach(i => { i.u = kf(i.u); });
    const bad = r.items.filter(i => !i.ok), ok = r.items.length - bad.length;
    openSheet('<h2 id="sheet-t">' + esc(BRANDS[s].name) + "</h2><p>" + r.items.length + " üründen " + ok + " tanesi sepete eklendi." + (r.total != null && ok ? " Mağaza sepet tutarı: " + tlx(+r.total) + "." : "") + "</p>" +
      (bad.length ? '<ol class="steps">' + bad.map(i => '<li class="step"><div class="step-b"><p>' + esc(by[i.u] ? by[i.u].n : i.u) + (i.sz && !yerTutucu(i.sz) ? ", beden " + esc(i.sz) : "") + "</p><small>" + esc(i.err || "Eklenemedi") + "</small></div></li>").join("") + "</ol>" : "") +
      '<p class="cnote">Sipariş verdiysen ürünleri Dipbu sepetinden çıkarabilirsin.</p>' + (sirada ? siraAlt() : '<button class="btn block ghost" data-close-sheet>Kapat</button>'));
  }
  if (NATIVE && NP.StoreCart && NP.StoreCart.addListener) {
    // Sürücüye devredilen denemenin ilk (boş) sonucu rapor sayılmaz; sürücünün kendi raporu gelince o yazılır
    NP.StoreCart.addListener("cart", e => { let j = null; try { j = JSON.parse(e.json); } catch (er) {} if (j && j.fallback) return; autoRes = j; gorYaz(autoStore, gorTaze(autoStore, autoKey), j); });
    NP.StoreCart.addListener("closed", autoDone);
  }
  // Sitede (uygulama dışında) otomatik ekleyemediğimiz mağaza: ürünler sırayla açılır
  function cartGuide(s) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s);
    openSheet('<h2 id="sheet-t">' + esc(BRANDS[s].name) + '</h2><p>Ürünleri sırayla aç, bedenini seçip sepete ekle. Sonra mağazada öde.</p><ol class="steps">' +
      rows.map((r, i) => '<li class="step"><span class="step-n">' + (i + 1) + '</span><div class="step-b"><p>' + esc(r.x.n) + (r.c.sz && !yerTutucu(r.c.sz) ? ", beden " + esc(r.c.sz) : "") + '</p><a class="step-link" href="' + esc(r.x.aff || r.x.u) + '" target="_blank" rel="' + relOut(r.x.aff) + '" data-out="' + s + '" data-ck="sepet">Ürünü mağazada aç</a></div></li>').join("") +
      "</ol>" +
      '<button class="btn block ghost" data-close-sheet>Kapat</button>');
  }
  // Arama kutusu + süzgeçli ürün listesi (bağlam FCTX'te)
  function listing(params) {
    const v = findsView(params);
    return { v, html:
      '<div id="pres">' + v.html + "</div>" };
  }
  // Liste altındaki küçük kampanya bilgisi: kapalı gelir, dokununca açılır
  function campNote(title, items, opts, open) {
    if (!items.length) return "";
    return '<section class="section"><details class="camps"' + (open ? " open" : "") + "><summary><span>" + title + "</span><b>" + items.length + "</b>" + I.chev + "</summary>" + list(items, opts) +
      '<p class="note">Ödemeden önce koşullarını mağazada kontrol et.</p></details></section>';
  }
  const seenText = s => { const v = s ? (window.PRODUCT_SEEN || {})[s] : window.PRODUCTS_SEEN_AT; return v ? fDay(parseDay(v.slice(0, 10))) + " " + v.slice(11, 16) : ""; };
  function scrFinds(params) {
    /* Ana sayfa: bütün ürünlerin tek listesi. Süzgeç yokken Dipbu'nun seçtiği indirimler anında gelir, üstte kategori
       kısa yolları; süzgeç, sıralama ya da arama seçilince bütün katalogda aranır. (Eski "tum" adresi yok sayılır.) */
    FCTX = { base: "#/", store: "", cat: "", br: "" };
    const F = fNorm(params);
    const L = listing(params), akis = L.v.akis;
    const head = appbarFind("Ürün, marka ara", L.v.q, "");
    if (akis && !L.v.total && !FCTX.yukleniyor) return { tab: "dipbu", html: head + kimSekme(F) + empty("", "Bugün listelenecek ürün yok", "") + footerLinks() };
    // Favorilerde fiyatı düşenler: favoriye eklendiği andaki fiyata göre (kullanıcıyı geri getiren en güçlü neden)
    const byU = {}; if (!window.DIPBU_ILK) findsRaw().forEach(x => { byU[x.u] = x; });
    const dusen = [...likes].map(u => byU[u]).filter(x => x && likeP[x.u] > 0 && x.eff <= likeP[x.u] * 0.99);
    const favNot = dusen.length ? '<a class="favdrop" href="#/favoriler" data-dusen="' + dusen[0].id + '"><b>Favorilerindeki ' + dusen.length + " üründe fiyat düştü</b><span>" + esc(dusen[0].b + " " + dusen[0].n).slice(0, 60) + ": " + tlx(likeP[dusen[0].u]) + " → " + tlx(dusen[0].eff) + "</span>" + I.chev + "</a>" : "";
    let ekler = "";
    if (akis) {
      const sm = cartStores(), sepU = new Set(cart.map(c => c.u)), zv = tasteScorer();
      const sepB = sm.size && !window.DIPBU_ILK ? finds().filter(x => sm.has(x.s) && !sepU.has(x.u)).sort((a, b) => ((b.pz || 0) + zv(b)) - ((a.pz || 0) + zv(a))).slice(0, 12) : [];
      const sepRail = sepB.length >= 3 ? '<section class="section seenrail">' + secHead("Sepetindeki mağazalardan", "Aynı kargoda gelsin: " + esc([...sm].filter(k => BRANDS[k]).map(k => BRANDS[k].name).join(", ")), "#/sepet", "Sepet") + '<div class="rail">' + sepB.map(y => findCard(y)).join("") + "</div></section>" : "";
      const sonB = seenP.map(u => byU[u]).filter(Boolean).slice(0, 10);
      const sonRail = sonB.length >= 3 ? '<section class="section seenrail">' + secHead("Son baktıkların", "", "", "") + '<div class="rail">' + sonB.map(y => findCard(y)).join("") + "</div></section>" : "";
      const magK = Object.keys(BRANDS).filter(k => katTotal(k) > 0 || findsRaw().some(x => x.s === k));
      const magRail = magK.length >= 3 ? '<section class="section">' + secHead("Mağazalar", "", "#/magazalar", "Tümü") +
        '<div class="rail logorail">' + magK.map(k => '<a class="lgt" href="#/marka/' + k + '">' + logoOpen(k, " lg") + '</span><span>' + esc(BRANDS[k].name) + "</span></a>").join("") + "</div></section>" : "";
      ekler = magRail + sepRail + sonRail;
    }
    return { tab: "dipbu", html: head + favNot + kimSekme(F) + (akis ? katKisayol(F) + aiSerit() + gkBolum(F.k) : katSuzSatiri(F)) + L.html + ekler + footerLinks(),
      after: () => { if (params.ara) { const el = document.getElementById("pq"); if (el) try { el.focus(); } catch (e) {} } } };
  }
  // Ana sayfada Dipbu AI kısa yolu: yazıyla kombin ya da fotoğrafla arama (alt menüdeki AI sekmesinin aynısı)
  const aiSerit = () => '<div class="ai-serit"><a class="ai-s-yaz" href="#/ai"><span class="ai-ik">' + I.spark + "</span><span><b>Dipbu AI'a sor</b><small>Ör. sade bir mezuniyet kombini</small></span></a>" +
    '<button class="ai-s-foto" data-foto aria-label="Fotoğraftan kombin bul">' + I.cam + "<span>Fotoğraftan</span></button></div>";
  /* ===== Fotoğraftan kombin =====
     Fotoğraf cihazda küçültülür (uzun kenar 640 piksel) ve Dipbu API'ye gönderilir (api/worker.js): yapay zekâ modeli
     fotoğraftaki parçaları, renklerini ve kombinin tarzını yazar. Fotoğraf saklanmaz. Ürünler cihazda, Dipbu'nun kendi
     katalogunda bulunur: her parça için aynı kategori, aynı renk ve tarifteki kelimeler (ekose, deri…); cinsiyet fotoğraftan.
     Liste hiç boş kalmaz: renk ya da tarif tutmazsa aynı kategorinin en yakın ürünleri gelir. */
  /* Bu cihazın rastgele kimliği: Mankende gör ve fotoğraf haklarını hesap açmadan saymak için (api/hak.js). Kişisel bilgi
     taşımaz; "Bu cihazdaki tüm bilgilerimi sil" de silmez (silinse haftalık haklar baştan başlardı). */
  const CIHAZ = (() => {
    let c = load("ir-cihaz", "");
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(c)) {
      try { const a = new Uint8Array(16); crypto.getRandomValues(a); c = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
      catch (e) { c = (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, "").slice(0, 24); }
      save("ir-cihaz", c);
    }
    return c;
  })();
  // Dipbu API'sine giden isteklerin başlığı: cihaz kimliği ve (giriş yapıldıysa) oturum
  const apiBaslik = () => { const h = { "content-type": "application/json", "x-dipbu-cihaz": CIHAZ }; try { if (UYE && UYE.oturum) h.authorization = "Bearer " + UYE.oturum; } catch (e) {} return h; };
  const KOMBIN_API = API + "/kombin";
  let KOMBIN = null;   // { resim, durum: "yukleniyor" | "tamam" | "hata", sonuc, hata, t0 }
  function fotoKucult(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        try {
          const k = Math.min(1, 640 / Math.max(im.naturalWidth || 1, im.naturalHeight || 1)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.82));
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("okunamadı")); };
      im.src = url;
    });
  }
  /* Fotoğraf yapay zekâya gitmeden önce bir kez izin sorulur (App Store 5.1.2: kişisel veri üçüncü taraf yapay zekâya açık izinle gider).
     İzin verilmezse fotoğraf cihazdan çıkmaz. İzin cihazda (ir-foto-izin) durur, "Bu cihazdaki tüm bilgilerimi sil" onu da siler. */
  let FOTO_BEKLER = null;
  const fotoIzinPencere = r => { FOTO_BEKLER = r;
    openSheet('<h2 id="sheet-t">Fotoğrafın incelensin mi?</h2><p>Kıyafetleri bulmak için seçtiğin fotoğraf Cloudflare\'in yurt dışındaki yapay zekâ hizmetine gönderilir. Fotoğrafı saklamayız.</p>' + aydinlatma("foto") +
      '<button class="btn accent block" data-foto-izin>İzin ver</button><button class="btn block ghost" data-close-sheet>Vazgeç</button>'); };
  async function kombinBaslat(file) {
    if (!file) return;
    // Fotoğraf seçilir seçilmez cihazda okunur: Android, pencere açıkken bekletilen dosyayı sonradan okutmuyor
    let resim; try { resim = await fotoKucult(file); } catch (e) { toast("Bu fotoğraf açılamadı. Başka bir fotoğraf dene."); return; }
    if (load("ir-foto-izin", 0)) kombinGonder(resim); else fotoIzinPencere(resim);
  }
  function kombinGonder(resim) {
    KOMBIN = { resim, durum: "yukleniyor", t0: Date.now() };
    track("photo_search", {});
    suzRows(); adlarDurum();   // katalog dizini ve ürün adları bu arada insin
    if (routeNow().indexOf("#/kombin") === 0) soft(); else go("#/kombin");
    kombinSor(KOMBIN);
  }
  async function kombinSor(K) {
    let zt = 0;
    try {
      const ctrl = typeof AbortController === "function" ? new AbortController() : null; if (ctrl) zt = setTimeout(() => ctrl.abort(), 60000);
      const r = await fetch(KOMBIN_API, { method: "POST", headers: apiBaslik(), body: JSON.stringify({ resim: K.resim }), signal: ctrl ? ctrl.signal : undefined });
      const j = await r.json().catch(() => ({}));
      if (r.status === 429 && j && j.limit) { K.durum = "limit"; K.limit = j; hakLimitOldu(j); }   // günlük fotoğraf sınırı (adil kullanım)
      else if (!r.ok || !j || j.hata || !Array.isArray(j.parcalar)) { K.durum = "hata"; K.hata = (j && j.hata) || "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene."; }
      else { K.durum = "eslesiyor"; K.sonuc = j; if (j.hak) hakKaydet(j.hak); track("photo_search_done", { parca: j.parcalar.length }); }   // parçalar geldi: şimdi katalogda aranır
    } catch (e) { K.durum = "hata"; K.hata = navigator.onLine === false ? "İnternet bağlantısı yok. Bağlanınca yeniden dene." : "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene."; }
    clearTimeout(zt);
    if (KOMBIN === K && routeNow().indexOf("#/kombin") === 0) render({ scroll: 0 });
  }
  /* ===== Kombin motoru: bir parçanın Dipbu'daki karşılıkları =====
     Aynı kategori ve cinsiyet; tarifte alt tür geçiyorsa o tür (kot → jean), geçmiyorsa istenmeyen tür hiç gelmez
     (mavi pantolon ararken şort, ayakkabı ararken terlik ve krampon gelmez); tarifin son kelimesi (parçanın adı)
     ürünün adında geçenler önce, yeterince varsa yalnız onlar (elbise ararken etek, mont ararken yelek gelmez).
     Sıra: renk, tarifin diğer kelimeleri, Dipbu'nun ölçtüğü indirim. */
  /* ===== Ürün tanıma ve kombin eşleştirme =====
     Her ürünün türü (blazer, eşofman üstü, kumaş pantolon, koşu ayakkabısı…) ve stili adından (ve markasından) okunur.
     Stil: resmi · sik · gunluk · spor; "x" kombine hiç girmez (hamile, pijama, okul çantası, valiz…).
     Kombinin ortamı (resmi, sik, gunluk, spor) her parçada ürünü süzer: resmi kombine spor ürün, spor kombine şık ürün girmez.
     Kurallar yayın testinde 24 senaryo × kadın/erkek ile gerçek katalogda denetlenir. */
  const SPOR_MARKA = /\b(nike|adidas|puma|under armour|columbia|the north face|salomon|asics|new balance|reebok|hummel|kinetix|lotto|skechers|joma|jordan|fila|kappa|umbro|mizuno|brooks|saucony|hoka|merrell|jack wolfskin|slazenger|arena|speedo|champion|ellesse|diadora|lescon)\b/;
  const TUR_RE = {
    ceket: [["spor", /\b(track|esofman|antrenman|training|kosu|running|fleece|polar|ruzgarlik|windbreaker|softshell|dri|pumatech|teknik|outdoor|trek|trail|hiking|yagmurluk|anorak|sweat|full zip|zip up|kapusonlu|kapsonlu|essentials|varsity|kolej)\b/],
      ["kot", /\b(denim|kot|jean|trucker)\b/], ["deri", /\b(deri|suni deri|suet|biker)\b/], ["bomber", /\bbomber\b/], ["yelek", /\b(yelek|gilet)\b/], ["shacket", /\b(shacket|gomlek ceket|overshirt)\b/],
      ["blazer", /\b(blazer|kruvaze|mono yaka|sivri yaka|takim ceket|smokin|klasik ceket|tailored|napolyon yaka)\b/]],
    mont: [["spor", /\b(sisme|puffer|kaz tuyu|down|parka|outdoor|softshell|polar|fleece|yagmurluk|ruzgarlik|kar|ski|kayak|trek|hiking|teknik|anorak|omni)\b/], ["deri", /\b(deri|suni deri|suet|biker)\b/],
      ["kaban", /\b(kaban|palto|trenckot|trench|kase|caban|coat)\b/]],
    pantolon: [["hamile", /\b(hamile|maternity)\b/], ["ev", /\b(pijama|ev giyim|lounge|uyku)\b/], ["kayak", /\b(kayak|ski|snow)\b/], ["jean", /\b(jean|denim|kot)\b/], ["tayt", /\b(tayt|legging|leggings|tights)\b/], ["sort", /\b(sort|sortu|bermuda)\b/],
      ["esofman", /\b(esofman|jogger|track|training|antrenman|kosu|running|sweatpant|sweat|polar|fleece)\b/], ["kargo", /\b(kargo|cargo|parasut)\b/],
      ["chino", /\b(chino|gabardin)\b/], ["kumas", /\b(kumas|klasik|pileli|takim|smokin|yunlu|yun|krep|palazzo|dokuma|ispanyol|bol paca)\b/]],
    gomlek: [["ev", /\b(pijama|pyjama|ev giyim|lounge|uyku|gecelik|sabahlik)\b/], ["kot", /\b(denim|kot|jean)\b/], ["oduncu", /\b(oduncu|ekose|flanel|flannel|kareli|plaid)\b/], ["desenli", /\b(hawaii|baskili|cicekli|desenli|resort|tropikal|batik)\b/],
      ["overshirt", /\b(overshirt|shacket|gomlek ceket)\b/], ["keten", /\bketen\b/], ["klasik", /\b(klasik|slim fit|regular fit|non iron|italyan yaka|dugmeli yaka|oxford|poplin|saten|ipek)\b/]],
    tisort: [["ev", /\b(pijama|pyjama|ev giyim|lounge|uyku|gecelik|sabahlik)\b/], ["spor", /\b(training|antrenman|kosu|running|dri|performans|performance|teknik|sporcu|fitness|gym|aeroready|drycell|climalite|spor)\b/], ["polo", /\bpolo\b/], ["baskili", /\b(baskili|grafik|print|logo|logolu|slogan)\b/]],
    sweat: [["ev", /\b(pijama|pyjama|ev giyim|lounge|uyku|gecelik|sabahlik)\b/], ["spor", /\b(esofman|training|antrenman|track|fleece|polar|kosu|running)\b/], ["hoodie", /\b(kapusonlu|kapsonlu|hoodie)\b/]],
    bluz: [["ev", /\b(pijama|pyjama|ev giyim|lounge|uyku|gecelik|sabahlik)\b/]],
    triko: [["ev", /\b(pijama|pyjama|ev giyim|lounge|uyku|gecelik|sabahlik)\b/], ["hirka", /\b(hirka|cardigan)\b/], ["yelek", /\byelek\b/]],
    elbise: [["hamile", /\b(hamile|maternity|lohusa)\b/], ["ev", /\b(pijama|pyjama|ev giyim|lounge|uyku|gecelik|sabahlik|jupon|kombinezon|ic etek)\b/], ["spor", /\b(sweat|sweatshirt|tisort elbise|t shirt elbise|esofman|tenis|kapusonlu|hoodie|polo elbise|track|training|running|kosu|golf|fitness|sporcu)\b/],
      ["plaj", /\b(plaj|pareo|kaftan)\b/], ["etek", /\betek\b/], ["tulum", /\b(tulum|salopet)\b/], ["abiye", /\b(abiye|gece|saten|payet|payetli|tul(?! astar)|kokteyl|tafta|simli)\b/]],
    ayakkabi: [["krampon", /\b(krampon|hali saha|futsal)\b/], ["terlik", /\b(terlik|sandalet|parmak arasi|slide|plaj|deniz ayakkabisi|havuz|crocs)\b/], ["dolgu", /\bdolgu\b/], ["topuklu", /\b(topuklu|stiletto|abiye)\b/],
      ["outdoor", /\b(outdoor|trekking|trail|hiking|gore tex|goretex)\b/], ["spor", /\b(kosu|running|training|antrenman|basketbol|tenis|voleybol|fitness|yuruyus)\b/],
      ["sneaker", /\b(sneakers?|spor ayakkabi|spor|kalin taban)\b/], ["loafer", /\b(loafer|makosen|mokasen)\b/], ["babet", /\bbabet\b/],
      ["klasik", /\b(klasik|oxford|derby|kundura|bagcikli deri|deri (erkek |kadin )?ayakkabi|monk|brogue|smokin)\b/]],
    bot: [["ev", /\b(ev (botu|ayakkabisi|patigi)|panduf)\b/], ["outdoor", /\b(outdoor|trekking|kar botu|kar|gore tex|goretex|hiking|trail|su gecirmez)\b/], ["postal", /\b(postal|combat|worker)\b/], ["cizme", /\bcizme\b/], ["chelsea", /\b(chelsea|klasik)\b/]],
    canta: [["okul", /\b(kalem cantasi|kalem kutusu|beslenme|okul|kids|cocuk)\b/], ["evcil", /\b(kedi|kopek|evcil)\b/], ["valiz", /\b(valiz|bavul|kabin boy|trolley)\b/],
      ["cuzdan", /\b(cuzdan|kartlik|wallet)\b/], ["evrak", /\b(laptop|evrak|notebook)\b/], ["sirt", /\b(sirt cantasi|backpack)\b/],
      ["bel", /\b(bel cantasi|gogus cantasi|bum bag|waist)\b/], ["spor", /\b(spor cantasi|gym|duffel|duffle|seyahat cantasi)\b/],
      ["tote", /\b(tote|shopper|shopping|shooping|alisveris|plaj cantasi|hasir canta)\b/], ["abiye", /\b(abiye|clutch|portfoy|zarf canta|tasli|payetli|incili|simli)\b/],
      ["el", /\b(el cantasi|baget|kol cantasi)\b/], ["omuz", /\b(omuz|capraz|postaci|crossbody|messenger|hobo)\b/]],
    aksesuar: [["cuzdan", /\b(cuzdan|kartlik|wallet|kilif|kilifi|temizleyici)\b/], ["kravat", /\b(kravat|papyon)\b/], ["kemer", /\bkemer\b/], ["sapka", /\b(sapka|kasket|bere|cap|fotr)\b/], ["atki", /\b(atki|sal|esarp|fular|boyunluk)\b/],
      ["gozluk", /\b(gozluk|gozlugu)\b/], ["eldiven", /\beldiven\b/], ["corap", /\bcorap\b/]],
    taki: [["akilli", /\b(akilli saat|smart|fitness|aktivite)\b/], ["saat", /\b(saat|saati|kronograf|chronograph|otomatik)\b/], ["kolye", /\bkolye\b/], ["kupe", /\bkupe\b/],
      ["bileklik", /\b(bileklik|bilezik)\b/], ["yuzuk", /\byuzuk\b/]],
    spor: [["takim", /\b(takimi?|set|outfit|iki parca|two piece|tulum)\b/], ["tayt", /\b(tayt|legging|leggings|tights|biker)\b/], ["sort", /\b(sort|sortu|bermuda|short)\b/],
      ["esofman", /\b(esofman alti|alti|alt|jogger|pantolon|pantalon|pant|pants|etek)\b/], ["sutyen", /\b(sutyen|sutyeni|bustiyer|bra)\b/],
      ["ust", /\b(ustu|ust|forma|formasi|jersey|tisort|t shirt|tshirt|atlet|sweatshirt|sweat|hoodie|kapusonlu|ceket|crop|polo|tee|fermuarli|uzun kollu|kisa kollu)\b/],
      ["ayakkabi", /\b(ayakkabi|ayakkabisi|sneaker|krampon|kosu antrenman)\b/], ["malzeme", /\b(suluk|bottle|matara|shaker|mat|mati|dambil|bandaj|bandi|bileklik|havlu|corap|eldiven|canta|sapka|bere|spray|top|ball)\b/]],
    takim: [["takim", /.*/]] };
  const TUR_STIL = {
    ceket: { spor: "spor", kot: "gunluk", deri: "gunluk", bomber: "gunluk", yelek: "sik", shacket: "gunluk", blazer: "resmi", "": "sik" },
    mont: { spor: "spor", deri: "gunluk", kaban: "resmi", "": "gunluk" },
    pantolon: { hamile: "x", ev: "x", set: "x", kayak: "spor", tayt: "gunluk", sort: "gunluk", esofman: "spor", jean: "gunluk", kargo: "gunluk", chino: "sik", kumas: "resmi", "": "sik" },
    gomlek: { ev: "x", kot: "gunluk", oduncu: "gunluk", desenli: "gunluk", overshirt: "gunluk", keten: "sik", klasik: "resmi", "": "sik" },
    tisort: { ev: "x", spor: "spor", polo: "sik", baskili: "gunluk", "": "gunluk" }, sweat: { ev: "x", spor: "spor", hoodie: "gunluk", "": "gunluk" },
    triko: { ev: "x", "": "sik" }, bluz: { ev: "x", "": "sik" }, tesettur: { "": "sik" }, takim: { takim: "resmi", "": "resmi" }, malzeme: { "": "x" },
    spor: { takim: "spor", tayt: "spor", sort: "spor", esofman: "spor", sutyen: "spor", ust: "spor", ayakkabi: "x", malzeme: "x", "": "spor" },
    elbise: { hamile: "x", ev: "x", abiye: "resmi", spor: "gunluk", plaj: "gunluk", etek: "sik", tulum: "gunluk", "": "sik" },
    ayakkabi: { krampon: "spor", terlik: "gunluk", dolgu: "sik", topuklu: "resmi", outdoor: "spor", spor: "spor", sneaker: "gunluk", loafer: "sik", babet: "sik", klasik: "resmi", "": "sik" },
    bot: { ev: "x", outdoor: "spor", postal: "gunluk", cizme: "sik", chelsea: "sik", "": "sik" },
    canta: { okul: "x", evcil: "x", sirt: "gunluk", bel: "gunluk", valiz: "x", spor: "spor", evrak: "resmi", cuzdan: "x", tote: "gunluk", abiye: "resmi", el: "resmi", omuz: "sik", "": "sik" },
    aksesuar: { cuzdan: "x", kravat: "resmi", kemer: "sik", sapka: "gunluk", atki: "gunluk", gozluk: "gunluk", eldiven: "gunluk", corap: "gunluk", "": "gunluk" },
    taki: { akilli: "spor", saat: "sik", "": "sik" }, icgiyim: { "": "x" }, pijama: { "": "x" }, kozmetik: { "": "x" }, corap: { "": "gunluk" } };
  // İki parçalı takımlar (tişört-şort takım, outfit set): kombinde tek başına üst ya da alt değildir; takım elbise, takım ceketi ve milli takım hariç
  const SET_KAT = /^(pantolon|tisort|gomlek|sweat|triko|bluz|elbise|ceket|mont|aksesuar|canta)$/, SET_RE = /\b(outfit set|sweat set|sweatshirt set|iki parca|two piece|\d+ parcali|parcali|takimi?)\b/,
    SET_DEGIL = /\b(takim elbise|takim elbisesi|takim yelegi|takim pantolon|takim pantolonu|takim ceket|takim ceketi|milli takim)\b/;
  const SPOR_SOZ = /\b(spor|sport|training|antrenman|kosu|running|fitness|gym|yoga|pilates|tenis|futbol|basketbol|voleybol|taraftar|forma|kayak|ski|outdoor|trekking|termal)\b/;
  const HAMILE_AD = /\b(hamile|maternity|lohusa|emzirme)\b/, SPOR_ELBISE = /\b(tenis|golf|kosu|running|training|fitness|sporcu|kayak|ski|goodmove|mountain shell)\b/;
  function turStil(kat, ad, metin) {
    if (HAMILE_AD.test(ad)) return ["hamile", "x"];   // hangi kategoride olursa olsun (hamile tişörtü günlük kombinin ilk önerisiydi)
    if (kat === "taki" && /\b(kordon|kordonu|kayis|kayisi)\b/.test(ad)) return ["kordon", "x"];   // saat kordonu saat değildir: kombine saat diye girmez
    // "Mont & Kaban" bir mağaza kategorisi adıdır, ürünün kaban olduğunu göstermez (şişme mont "Kaban" yazılıp resmi kombine giriyordu)
    if (kat === "mont") ad = ad.replace(/\bmont (ve )?kaban\b/g, "mont");
    let tur = ""; for (const [k, re] of TUR_RE[kat] || []) if (re.test(ad)) { tur = k; break; }
    if (SET_KAT.test(kat) && SET_RE.test(ad) && !SET_DEGIL.test(ad)) return ["set", "x"];
    const S = TUR_STIL[kat] || {}; let stil = S[tur] !== undefined ? S[tur] : S[""] || "gunluk";
    // Ayrıntılar: kısa kollu klasik gömlek resmi değildir; kapüşonlu ya da şişme kaban günlüktür
    if (kat === "gomlek" && stil === "resmi" && /\bkisa kol/.test(ad)) stil = "sik";
    if (kat === "elbise" && tur !== "abiye" && SPOR_ELBISE.test(ad)) { if (tur !== "etek") tur = "spor"; stil = "spor"; }   // tenis elbisesi, kayak tulumu günlük elbise değildir
    if (kat === "mont" && tur === "kaban" && /\b(kapusonlu|sisme|suya dayanikli)\b/.test(ad)) stil = "gunluk";
    if (kat === "ayakkabi" && tur === "terlik" && /\babiye\b/.test(ad)) stil = "resmi";   // abiye sandalet yaz tatili kombinine önerilmez
    if (kat === "ceket" && tur === "blazer" && /\b(denim|kot|jean)\b/.test(ad)) { tur = "kot"; stil = "gunluk"; }
    // Moda taytı (ispanyol paça, jean, krep) günlüktür; adında spor geçen tayt ve şort spordur
    if (kat === "pantolon" && (tur === "tayt" || tur === "sort") && /\b(spor|training|antrenman|kosu|running|fitness|gym|yoga|pilates|dikissiz|toparlayici|biker|basketbol|futbol|tenis)\b/.test(ad)) stil = "spor";
    // Aksesuar ve çantada spor sözcüğü (antrenman atkısı, taraftar şapkası, spor sırt çantası) spordur
    if ((kat === "aksesuar" || kat === "canta") && stil !== "x" && SPOR_SOZ.test(ad) && tur !== "el" && tur !== "abiye" && tur !== "evrak") stil = "spor";
    if (metin && SPOR_MARKA.test(metin)) {
      // Spor markasının şıklık sözcüğü taşımayan giyimi spordur (Hummel "Klasik Yaka Ceket" bir eşofman üstüdür)
      if (/^(ceket|sweat|pantolon|tisort|mont)$/.test(kat) && !/^(kot|deri|kaban|jean|kumas|chino|blazer)$/.test(tur)) stil = "spor";
      // Spor markasının deri ayakkabısı (Puma Speedcat) sneaker'dır, klasik ayakkabı değildir
      if ((kat === "ayakkabi" || kat === "bot") && /^(klasik|loafer|babet|chelsea|cizme|)$/.test(tur)) { tur = kat === "bot" ? "postal" : "sneaker"; stil = "gunluk"; }
      // Spor markasının sırt, bel ve omuz çantası spordur
      if (kat === "canta" && /^(sirt|bel|omuz|tote|)$/.test(tur)) stil = "spor";
      if (kat === "aksesuar" && /^(sapka|atki|eldiven|corap|)$/.test(tur)) stil = "spor";
    }
    return [tur, stil];
  }
  const urunTS = x => x._ts || (x._ts = turStil(x.p, qAd(x), qText(x)));
  // Ortamda hangi stiller uygun: ilk liste tercih edilir; ürün azsa ikinci listeye genişlenir. Spor kombinine spor dışı, resmi kombine spor ürün asla girmez.
  const ORTAM_STIL = { resmi: [["resmi", "sik"], ["resmi", "sik"]], sik: [["sik", "resmi"], ["sik", "resmi", "gunluk"]], gunluk: [["gunluk", "sik"], ["gunluk", "sik", "spor"]], spor: [["spor"], ["spor"]] };
  const ORTAM_AD = { resmi: "resmi", sik: "şık", gunluk: "günlük", spor: "spor" };
  // Parçanın kombindeki rolü (aynı rolden iki parça olmaz; eksik rol şablondan tamamlanır)
  // Ceket (blazer, kot ceket) ile mont/kaban ayrı roldür: kışın blazerin üstüne kaban giyilir
  const KAT_ROL = { gomlek: "ust", tisort: "ust", bluz: "ust", triko: "ust", sweat: "ust", tesettur: "tek", pantolon: "alt", elbise: "tek", takim: "takim", spor: "takim",
    ceket: "ceket", mont: "dis", ayakkabi: "ayak", bot: "ayak", canta: "canta", aksesuar: "aks", taki: "taki" };
  // Spor kategorisinde eşofman takımı "takım"dır; eşofman altı ve tayt alt, forma ve sporcu sütyeni üst giyimdir
  const SPOR_ROL = { takim: "takim", tayt: "alt", esofman: "alt", sort: "alt", ust: "ust", sutyen: "ust" };
  // Etek elbise kategorisinde durur ama alt giyimdir (üstle giyilir)
  const rolBul = pc => pc.kategori === "spor" ? SPOR_ROL[turStil("spor", norm(pc.arama || ""), "")[0]] || "takim" : pc.kategori === "elbise" && /\b(etek|etegi)\b/.test(norm(pc.arama || "")) ? "alt" : KAT_ROL[pc.kategori] || "";
  // Aynı kombinde birbirinin yerini tutan roller: elbise varken üst/alt, takım varken ceket/alt olmaz
  const rolCakisir = (r, R) => !!r && r !== "aks" && r !== "taki" && (R.has(r) ||
    ((r === "ust" || r === "alt") && R.has("tek")) || (r === "tek" && (R.has("ust") || R.has("alt") || R.has("takim"))) ||
    ((r === "alt" || r === "ceket") && R.has("takim")) || (r === "takim" && (R.has("tek") || R.has("alt") || R.has("ceket"))));
  const giyimTamam = R => R.has("tek") || (R.has("takim") && R.has("ust")) || (R.has("ust") && R.has("alt"));
  /* Çanta türü ve okul/evcil ürünleri artık türden okunur (urunTS); eski adlar etiket ve testler için korunur */
  const CANTA_AD = { el: "El çantası", omuz: "Omuz çantası", sirt: "Sırt çantası", bel: "Bel çantası", valiz: "Valiz", spor: "Spor çantası", evrak: "Evrak çantası", cuzdan: "Cüzdan" };
  const cantaTuru = x => x.p === "canta" ? urunTS(x)[0] : "";
  const COCUK_URUN = /\b(kalem cantasi|kalem kutusu|beslenme|kedi|kopek|evcil|okul|lol surprise|paw patrol|cocuk|kids|junior|bebek)/;
  const KAT_TEKIL = { mont: "Mont", ceket: "Ceket", takim: "Takım elbise", triko: "Triko", sweat: "Sweatshirt", gomlek: "Gömlek", tisort: "Tişört",
    bluz: "Bluz", elbise: "Elbise", pantolon: "Pantolon", spor: "Spor giyim", icgiyim: "İç giyim", pijama: "Pijama", corap: "Çorap", ayakkabi: "Ayakkabı",
    bot: "Bot", canta: "Çanta", aksesuar: "Aksesuar", taki: "Takı", kozmetik: "Kozmetik", tesettur: "Tesettür" };
  const TUR_AD = { "ceket|blazer": "Blazer ceket", "ceket|deri": "Deri ceket", "ceket|kot": "Kot ceket", "ceket|bomber": "Bomber ceket", "ceket|yelek": "Yelek", "ceket|spor": "Spor ceket",
    "mont|kaban": "Kaban", "mont|spor": "Mont", "pantolon|kumas": "Kumaş pantolon", "pantolon|jean": "Jean", "pantolon|chino": "Chino pantolon", "pantolon|kargo": "Kargo pantolon",
    "pantolon|esofman": "Eşofman altı", "pantolon|tayt": "Tayt", "pantolon|sort": "Şort", "gomlek|keten": "Keten gömlek", "gomlek|kot": "Kot gömlek", "tisort|polo": "Polo tişört",
    "tisort|spor": "Spor tişört", "sweat|hoodie": "Kapüşonlu sweatshirt", "triko|hirka": "Hırka", "triko|yelek": "Triko yelek", "elbise|etek": "Etek", "elbise|tulum": "Tulum",
    "ayakkabi|sneaker": "Sneaker", "ayakkabi|spor": "Spor ayakkabı", "ayakkabi|loafer": "Loafer", "ayakkabi|klasik": "Klasik ayakkabı", "ayakkabi|topuklu": "Topuklu ayakkabı",
    "ayakkabi|babet": "Babet", "ayakkabi|terlik": "Sandalet", "ayakkabi|outdoor": "Outdoor ayakkabı", "bot|cizme": "Çizme", "bot|chelsea": "Chelsea bot", "bot|outdoor": "Outdoor bot",
    "aksesuar|kravat": "Kravat", "aksesuar|kemer": "Kemer", "aksesuar|sapka": "Şapka", "aksesuar|atki": "Atkı", "aksesuar|gozluk": "Güneş gözlüğü", "taki|saat": "Saat",
    "taki|kolye": "Kolye", "taki|kupe": "Küpe", "taki|bileklik": "Bileklik", "taki|yuzuk": "Yüzük",
    "aksesuar|eldiven": "Eldiven", "aksesuar|corap": "Çorap", "pantolon|kayak": "Kayak pantolonu",
    "spor|tayt": "Tayt", "spor|sort": "Şort", "spor|esofman": "Spor alt", "spor|sutyen": "Spor sütyeni", "spor|ust": "Spor üst", "spor|takim": "Spor takım" };
  // Türün içindeki daha dar ad: ürünün adında yazıyorsa o yazılır (kazak, terlik, bere, şal…)
  const OZ_AD = [["aksesuar|", /\beldiven/, "Eldiven"], ["triko|", /\b(kazak|kazagi)\b/, "Kazak"], ["ayakkabi|terlik", /\b(terlik|terligi)\b/, "Terlik"], ["aksesuar|sapka", /\b(bere|beresi)\b/, "Bere"], ["aksesuar|kravat", /\bpapyon\b/, "Papyon"],
    ["aksesuar|atki", /\bsal\b/, "Şal"], ["aksesuar|atki", /\besarp\b/, "Eşarp"], ["aksesuar|atki", /\bfular\b/, "Fular"], ["aksesuar|atki", /\bboyunluk\b/, "Boyunluk"]];
  // Kartın fotoğrafında hangi parçanın önerildiği: ürünün kendi türü (Blazer ceket, Kumaş pantolon…); bilinmiyorsa kategorinin tekil adı
  function parcaEtiketi(pc, row) {
    const kat = pc.kategori;
    if (row) { const [tur] = urunTS(row), ad = qAd(row);
      if (tur === "deri" && !/\bderi\b/.test(ad.replace(/\b(suni|vegan) deri\b/g, ""))) return KAT_TEKIL[kat];   // süet ya da suni deri: "Deri ceket" yazılmaz
      if (tur === "chelsea" && !/\bchelsea\b/.test(ad)) return "Bot";   // "klasik bot" da bu türde
      const oz = OZ_AD.find(e => e[0] === kat + "|" + tur && e[1].test(ad)); if (oz) return oz[2];
      if (kat === "canta" && CANTA_AD[tur]) return CANTA_AD[tur]; if (TUR_AD[kat + "|" + tur]) return TUR_AD[kat + "|" + tur]; }
    return KAT_TEKIL[kat] || (PMAP[kat] || {}).name || "";
  }
  // Etiket fotoğrafta parçanın olduğu hizada durur (mankenin üstü, belden aşağısı, ayakları); ürün tek başına çekilmişse ortada
  // Ayakkabı etiketi favori düğmesinin üstünde kalır (düğme fotoğrafın alt dörtte birinde)
  const ETIKET_YER = { ust: 30, ceket: 30, dis: 30, takim: 36, tek: 42, alt: 54, ayak: 64, canta: 48, aks: 46, taki: 44 };
  const kartEtiketli = (html, et, rol) => et ? html.replace(/(<span class="pimg[^"]*">)/, '$1<span class="ks-ne" style="top:' + (ETIKET_YER[rol] || 50) + '%"><i aria-hidden="true"></i><span>' + esc(et) + "</span></span>") : html;
  // Fotoğraftaki kombinin ortamı model özetinden: spor ve resmi kombinde uymayan ürün gösterilmez; günlükte süzülmez
  /* Fotoğraftaki kombinin ortamı özetin baş kısmından okunur ("Günlük şık bir kombin — … beyaz spor ayakkabı"): parça adındaki
     "spor ayakkabı" kombini spor yapmaz (yoksa polar mont, kayak pantolonu, koşu ayakkabısı geliyordu). */
  const fotoOrtam = S => { const oz = String((S && S.ozet) || ""), bas = oz.split(/\s[—–-]\s/)[0];
    const t = " " + norm(bas.length >= 4 ? bas : oz).replace(/\bspor (ayakkabi|ayakkabisi|ayakkabilar|canta|cantasi|corap|sneaker|cantasi)\b/g, " ") + " "; return /\b(spor|esofman|antrenman|kosu|fitness)\b/.test(t) ? "spor" : /\b(is |ofis|resmi|takim elbise|abiye|davet|blazer|smokin|toren)\b/.test(t) ? "resmi" : /\bsik\b/.test(t) ? "sik" : ""; };
  /* Fotoğrafta görülen parçanın türü kesindir: "şık" kombindeki jean ya da sandalet, kombinin ortamı günlük ürünü elediği için
     "0 ürün" çıkıyordu. Parçanın kendi türü ortama uymuyorsa ortam o parçaya uygulanmaz, tür ve renk kuralları aynen sürer. */
  const fotoParca = (pc, fo) => { const t = norm(pc.arama || ""), [tur, st] = turStil(pc.kategori, t, t);
    return fo && !(tur && st !== "x" && !ORTAM_STIL[fo][0].includes(st)) ? Object.assign({}, pc, { o: fo }) : pc; };
  /* Feed'in yanlış kategorisi: aksesuar ya da çanta diye gelen giysi ("Şort Kemer Detaylı Cepli…" bir şorttur).
     Ürünün asıl türü, adındaki "… detaylı/desenli/baskılı" kısmı çıkarılınca okunur; kategorinin kendi türü yoksa
     ve başka kategorinin giysisi geçiyorsa kombine girmez. */
  const DETAY_SOZ = /\b[a-z]+ (detayli|desenli|baskili|gorunumlu|islemeli|nakisli|aplikeli|figurlu|motifli|aksesuarli|kemerli|fiyonklu|tokali|zincirli|cepli)\b/g;
  const KENDI_AD = { aksesuar: /\b(cuzdan|cuzdani|kartlik|kemer|kemeri|sapka|sapkasi|bere|beresi|kasket|atki|atkisi|sal|sali|esarp|fular|boyunluk|gozluk|gozlugu|eldiven|eldiveni|kravat|kravati|papyon|aski|askisi|toka|tokasi|tac|bandana|bandi|corap|semsiye|anahtarlik|mendil|cap)\b/,
    canta: /\b(canta|cantasi|clutch|portfoy|tote|shopper|valiz|bavul|cuzdan|kartlik|backpack|bag|kese)\b/,
    taki: /\b(saat|saati|kolye|kolyesi|kupe|kupesi|bileklik|bilezik|yuzuk|yuzugu|halhal|bros|zincir|charm|set|seti)\b/ };
  const YABANCI_GIYIM = /\b(sort|sortu|etek|etegi|pantolon|pantolonu|elbise|elbisesi|tisort|t shirt|gomlek|bluz|ceket|mont|kaban|palto|parka|trenckot|yelek|tayt|tulum|takim|takimi|sweat|sweatshirt|hoodie|kazak|triko|hirka|cardigan|polar|jean|body|zibin|pijama|mayo|bikini|ayakkabi|bot|terlik|sandalet|sneaker|patik|varsity jersey)\b/;
  const kategoriUyar = x => { const K = KENDI_AD[x.p]; if (!K) return true; const a = qAd(x).replace(DETAY_SOZ, " "); return K.test(a) || !YABANCI_GIYIM.test(a); };
  // Çocuk ürünü: çocuk diye işaretli ya da adında yazan. Bebek ürünü yalnızca bebek için istenirse.
  const COCUK_AD = /\b(cocuk|kids|kid|junior|jr|genc|teen|yas)\b/, BEBEK_AD = /\b(bebek|baby|babygap|yenidogan|newborn|zibin|patik|\d+ (ay|aylik)|0 \d+ yas)\b/;
  const KADAY = new Map();
  // Mevsim dışı ürün geride kalır: kışın keten ve sandalet, yazın yün ve kaban
  const YAZLIK = /\b(keten|kisa kollu|kolsuz|askili|sort|bermuda|sandalet|terlik|parmak arasi|hasir|plaj|yazlik|file|fileli)\b/,
    KISLIK = /\b(yun|yunlu|kase|kasmir|kaban|palto|sisme|polar|fleece|kadife|kurk|kurklu|pelus|termal|cizme|balikci|kalin|astarli|kapitone|triko|kazak)\b/;
  // Kesin mevsim dışı: kışın kısa kol (gömlek, bluz) ve yazlık parçalar, yazın kalın dış giyim (kombinBul'da hiç gelmez)
  const KISA_KOL = /\b(kisa kol|kisa kollu|kisakol|kisakollu|kolsuz|askili|atlet)\b/, YAZ_SERT = /\b(keten|hasir|plaj|yazlik|fileli)\b/,
    YAZ_ALT = /\b(sort|sortu|bermuda|short|shorts)\b/, YAZ_AYAK = /\b(sandalet|terlik|parmak arasi|slide|espadril|espadrille)\b/,
    KIS_SERT = /\b(kaban|palto|sisme|kurk|kurklu|pelus|termal|polar|fleece|kase|kasmir)\b/;
  // Taziye ve iş görüşmesi için sade: parlak, payetli, dekolteli ya da çok desenli ürün olmaz (taziyede hiç, işte geride)
  const SADE_DEGIL = /\b(payet|payetli|pullu|simli|suslu|parlak|metalik|saten|transparan|tul|dantel|dantelli|askili|kolsuz|straple|dekolte|dekolteli|yirtmac|yirtmacli|mini|leopar|zebra|cicekli|desenli|baskili|neon|tasli|incili|fiyonk|fiyonklu|firfir|firfirli|volan|volanli|bride|gelin|cut out|crop|kurdele)\b/;
  // Taziyede koyu ve sade renkler: siyah, gri, lacivert, kahverengi (gömlekte beyaz da olur)
  const KOYU_MASKE = 1 | 4 | 8 | 64, KOYU_RENK = ["siyah", "gri", "lacivert", "kahve"];
  // Yılbaşı, cadılar bayramı, çizgi film temalı ürünler yalnızca istenirse öne çıkar
  const TEMALI = /\b(yilbasi|noel|christmas|xmas|halloween|cadilar|disney|marvel|pokemon|stitch|minnie|mickey|winnie|barbie|spiderman|spider man|lilo|captain america|avengers|cars spor|superman|hulk|batman|wicked|dexter|dexters|grinch|snoopy|harry potter|star wars)\b/;
  const RAHAT_KUMAS = /\b(modal|havlu|penye|interlok|ribana|sweat|sweatshirt|lounge|jogger|jogg|esofman|beli lastikli|lastikli bel|baglamali|orgulu pantolon|pijama)\b/;
  const GELIN = /\b(bride|gelin|gelinlik|nedime|damat|damatlik|kina)\b/;
  const KIZ_URUN = /\b(fiyonk|fiyonklu|firfir|firfirli|tutu|tul|prenses|unicorn|barbie|volan|volanli|elbise|etek|simli|pullu|payet|payetli|ispanyol|dantel|dantelli|lace|ruffle|floral|pointelle|babet|cicek|ponpon|kalp|tayt|minnie|frozen|lol|burumcuk|genis paca|bol paca|palazzo|kelebek|cicekli|unicorn|cupcake|balerin|prenses)\b/;
  const kbCins = kb => kb.cins === "cocuk" && kb.cc ? "cocuk-" + kb.cc : kb.cins;
  /* ===== Stile sadakat (20 Aralık 2026) =====
     Kullanıcı bir stil söylerse (sade/minimal, klasik, spor, sokak, şık; "Zara tarzı" gibi marka benzetmesi en yakın stile
     eşlenir) kombinin şablon parçaları o stilin kuralına uyan ürünlerden seçilir; kuralı sağlamayan aday hiç seçilmez, uygun ürün
     yoksa parça eklenmez (panoda tek satır). Kurallar: renk (izinli renkler; renk bilgisi olmayan ürün renk kuralı olan stilde
     seçilmez), desen ve kesim (adında yasak sözcük), kategori türü (ör. klasikte pantolon kumaş ya da chino) ve ürünün stili
     (urunTS: spor stilinde resmi, klasikte spor ürün yok). Kullanıcının kendisinin yazdığı parça stil süzgecinden geçmez.
     Marka adı yalnızca stili bulmak için okunur; cevapta geçmez (başlık stilin adıdır). */
  const STIL_TANIM = {
    sade: { ad: "Sade", renk: ["siyah", "beyaz", "gri", "lacivert", "mavi", "kahve", "bej"],
      desen: /\b(cicekli|desenli|baskili|kareli|ekose|cizgili|puantiyeli|leopar|zebra|kamuflaj|batik|etnik|geometrik|jakarli|motifli|logo|logolu|slogan|grafik|yazili|print|payet|payetli|pullu|simli|parlak|metalik|neon|tasli|incili)\b/,
      kesim: /\b(firfir|firfirli|volan|volanli|fiyonk|fiyonklu|tul|dantel|dantelli|zincirli|puskul|puskullu|tuylu|yirtik|cut out)\b/, stilYasak: ["spor"] },
    klasik: { ad: "Klasik", renk: ["siyah", "beyaz", "gri", "lacivert", "mavi", "kahve", "bej"],
      desen: /\b(cicekli|baskili|leopar|zebra|kamuflaj|batik|etnik|logo|logolu|slogan|grafik|yazili|print|payet|payetli|pullu|simli|neon|tropikal|hawaii)\b/,   // çizgili, kareli, ekose klasik desendir
      kesim: /\b(oversize|yirtik|kargo|jogger|crop|cut out|parasut|tayt)\b/, stilYasak: ["spor"],
      tur: { pantolon: ["kumas", "chino"], ayakkabi: ["loafer", "klasik", "babet"], bot: ["chelsea", "cizme"], tisort: ["polo"], gomlek: ["klasik", ""], ceket: ["blazer", "yelek", ""], canta: ["el", "omuz", "evrak", ""] } },
    sokak: { ad: "Sokak stili", renk: null,
      desen: /\b(payet|payetli|pullu|simli|saten|dantel|dantelli|tul|abiye)\b/,
      kesim: /\b(klasik|smokin|kumas|pileli|kalem|kruvaze|oxford)\b/, stilYasak: ["resmi"],
      tur: { tisort: ["baskili", "", "spor"], sweat: ["hoodie", "", "spor"], pantolon: ["kargo", "jean", "esofman"], ayakkabi: ["sneaker", "spor"], bot: ["postal"], ceket: ["bomber", "kot", "deri", "spor", "shacket"], mont: ["spor", "deri", ""], canta: ["bel", "sirt", "omuz", "spor"] } },
    spor: { ad: "Spor", renk: null, desen: /\b(payet|payetli|pullu|simli|saten|dantel|tul|abiye)\b/, kesim: /\b(topuklu|stiletto|klasik|kumas|smokin|blazer)\b/, stilYasak: ["resmi", "sik"] },
    sik: { ad: "Şık", renk: null, desen: /\b(baskili|grafik|logo|logolu|slogan|kamuflaj|yazili|print|neon)\b/,
      kesim: /\b(yirtik|kargo|jogger|esofman|oversize|parasut|tayt|sort|bermuda)\b/, stilYasak: ["spor"],
      tur: { pantolon: ["kumas", "chino", ""], ayakkabi: ["topuklu", "loafer", "klasik", "babet"], tisort: ["polo"], canta: ["el", "omuz", "abiye", ""] } } };
  // Stil sözcükleri ve marka benzetmesi ("… tarzı/gibi/havasında"); marka katalogda olmasa da yalnızca stili bulmak için okunur
  const STIL_SOZ = [["sokak", /\s(sokak|street|streetwear|urban|skate|hip hop|hiphop)\s/], ["sade", /\s(sade|minimal|minimalist|basic|yalin)\s/],
    ["klasik", /\s(klasik|klas|zamansiz|old money)\s(?!(ayakkabi|gomlek|pantolon|ceket|saat|takim|kesim)\w*)/], ["spor", /\s(sportif|athleisure|spor (bir|tarz|stil|kombin|giyim))/], ["sik", /\s(sik|zarif|elegant|elegan)\s/]];
  const STIL_MARKA = [["sade", /\s(zara|mango|cos|uniqlo|arket|h ?& ?m|hm)\s/], ["klasik", /\s(massimo dutti|massimo|ralph lauren|polo ralph lauren|lacoste|tommy hilfiger|tommy|gant|brooks brothers|hackett|beymen)\s/],
    ["sokak", /\s(bershka|pull ?(and|&) ?bear|stradivarius|supreme|stussy|carhartt|off white|vans|converse)\s/], ["spor", /\s(nike|adidas|puma|reebok|under armour|new balance)\s/],
    ["sik", /\s(prada|gucci|dior|chanel|ysl|saint laurent|armani|hugo boss|boss|vakko)\s/]];
  function stilBul(text) {
    const t = " " + norm(text || "").replace(/[^a-z0-9& ]+/g, " ") + " ";
    for (const [st, re] of STIL_SOZ) if (re.test(t)) return st;
    if (/\s(tarz\w*|gibi|stil\w*|havas\w*|esinli|kombin\w*)\s/.test(t)) for (const [st, re] of STIL_MARKA) if (re.test(t)) return st;
    return "";
  }
  const STIL_RM = {};
  // Ürün stilin kuralına uyar mı; ayrinti: her kuralın sonucu (yayın testi ve ölçüm tablosu için)
  function stilUyar(x, kat, st, ayrinti) {
    const T = STIL_TANIM[st]; if (!T) return ayrinti ? {} : true;
    const ad = qAd(x), [tur, stil] = urunTS(x), rk = x.rk || 0;
    const izin = T.renk ? (STIL_RM[st] = STIL_RM[st] || renkMaske(T.renk)) : 0;
    const r = { renk: !T.renk || (!!rk && !(rk & ~izin) && !(rk & (1 << 13))), desen: !T.desen || !T.desen.test(ad), kesim: !T.kesim || !T.kesim.test(ad),
      tur: !T.tur || !T.tur[kat] || T.tur[kat].includes(tur), stil: !(T.stilYasak || []).includes(stil) && stil !== "x" };
    return ayrinti ? Object.assign(r, { ok: r.renk && r.desen && r.kesim && r.tur && r.stil, turAd: tur, stilAd: stil }) : r.renk && r.desen && r.kesim && r.tur && r.stil;
  }
  const NITELIK = [[/\bsisme\b/, /\b(sisme|puffer|kaz tuyu|down|kapitone)\b/], [/\bsaten\b/, /\b(saten|satin)\b/], [/\bpayetli\b/, /\b(payet|payetli|sequin)\b/],
    [/\bkadife\b/, /\b(kadife|velvet|velur)\b/], [/\bketen\b/, /\b(keten|linen)\b/], [/\btriko elbise\b/, /\b(triko|orgu|orme|fitilli|yun|yunlu|merserize)\b/]];
  function kombinBul(pc, cins, rows) {
    const key = [pc.kategori, pc.arama, pc.renk, pc.yok || "", pc.o || "", pc.m || "", pc.sade || 0, pc.bebek || 0, pc.st || "", cins, rows.length, SUZ_T, rows === SUZ ? 1 : 0, rows.mg || ""].join("|"), h = KADAY.get(key); if (h) return h;
    const [c0, cc] = String(cins || "").split("-"); cins = c0;
    const kat = pc.kategori, t = norm(pc.arama || ""), AL = ((window.KATSUZ || {}).t || {})[kat] || [];
    const [qTur, qStil] = turStil(kat, t, t);
    // Ortam: parçanın kendi stili (model yazdıysa) ya da kombinin ortamı; ikisi de yoksa istenen türün stili
    const ortam = pc.o || (qTur ? (qStil === "x" ? "" : qStil) : "");
    let l = rows.filter(x => x.p === kat);
    // Eşofman altı ve taytın çoğu Spor kategorisinde: spor kombinindeki alt parça oradan da seçilir
    if (kat === "pantolon" && (ortam === "spor" || qTur === "esofman" || (qTur === "tayt" && qStil === "spor"))) l = l.concat(rows.filter(x => x.p === "spor" && SPOR_ROL[urunTS(x)[0]] === "alt"));
    if (cins === "kadin" || cins === "erkek" || cins === "cocuk") { const g = l.filter(x => kimeUyar(x, cins)); if (g.length) l = g; }
    // Adı karşı cinsi söyleyen ürün kombine girmez ("Erkek Kaban" kadın kombinine, feed'de cinsiyeti boşsa bile)
    if (cins === "kadin" || cins === "erkek") { const karsi = cins === "kadin" ? /\berkek\b/ : /\b(kadin|bayan)\b/, kendi = cins === "kadin" ? /\b(kadin|bayan|unisex)\b/ : /\b(erkek|unisex)\b/;
      const a = l.filter(x => !karsi.test(qAd(x)) || kendi.test(qAd(x))); if (a.length) l = a; }
    l = l.filter(kategoriUyar);
    /* Çocuk kombinine yalnızca çocuk ürünü: uygun ürün yoksa liste boş kalır, o parça gösterilmez (yetişkin çantası
       ya da cinsiyeti yazılmamış yetişkin botu yerine konmaz). Bebek ürünü (0-2 yaş, zıbın, patik) yalnızca bebek için. */
    if (cins === "cocuk") {
      l = l.filter(x => (x.g || []).includes("cocuk") || COCUK_AD.test(qAd(x)) || BEBEK_AD.test(qAd(x)));
      // Çanta, aksesuar ve takıda feed'in "çocuk" işareti yetmez (yetişkin tote çantası çocuk diye gelebiliyor): adında çocuk ürünü olduğu yazmalı
      if (/^(canta|aksesuar|taki)$/.test(kat)) l = l.filter(x => /\b(cocuk|kids|kid|junior|jr|kiz|erkek|yas|genc|okul)\b/.test(qAd(x)));
      if (pc.bebek) { const a = l.filter(x => BEBEK_AD.test(qText(x))); if (a.length) l = a; } else l = l.filter(x => !BEBEK_AD.test(qText(x)) && !/\bilk adim\b/.test(qAd(x)));
    }
    // Kız ya da erkek çocuk: karşı cinsin ürünü gelmez (ad "Erkek Çocuk" ya da "Kız Çocuk" diyorsa, fiyonklu etek erkek çocuğa önerilmez)
    /* Kız ya da erkek çocuk: karşı cinsin ürünü gelmez. Ad yetmez ("Bürümcük Kumaş Pantolon" kız ürünüdür, mağaza adresinde
       "kiz-cocuk" yazar): adres de okunur; erkek çocuğa yalnızca pembe/mor ürün ve fiyonk, tül gibi kız ürünü gelmez. Uygun yoksa parça gösterilmez. */
    if (cins === "cocuk" && cc) {
      const PEMBE_MOR = (1 << 9) | (1 << 10);
      l = l.filter(x => { const ad = qAd(x), tx = qText(x);
        return cc === "kiz" ? !/\berkek\b/.test(tx) : !/\bkiz\b/.test(tx) && !KIZ_URUN.test(ad) && !(x.rk & (1 << 9)) && !(x.rk && !(x.rk & ~PEMBE_MOR)); });
    }
    // Kombine girmeyenler: hamile, pijama, takım seti, okul çantası, valiz… (yalnızca açıkça istenirse); yetişkine çocuk ürünü yok
    // Uygun olmayan ürün hiç gösterilmez (yerine yakın ürün konmaz); hiç uygun ürün kalmazsa o parça kombinde gösterilmez
    if (qStil !== "x") l = l.filter(x => urunTS(x)[1] !== "x");
    if (cins !== "cocuk") l = l.filter(x => !COCUK_URUN.test(qAd(x)));
    if (!GELIN.test(t)) l = l.filter(x => !GELIN.test(qAd(x)));   // gelin, nedime, kına koleksiyonu yalnızca istenirse
    if (pc.sade === 2) {
      l = l.filter(x => !SADE_DEGIL.test(qAd(x)));
      if (kat !== "gomlek") l = l.filter(x => x.rk && !(x.rk & ~KOYU_MASKE));
    }
    if (ORTAM_STIL[ortam]) {
      const [dar, genis] = ORTAM_STIL[ortam];
      let a = l.filter(x => dar.includes(urunTS(x)[1]));
      if (a.length < 4) a = l.filter(x => genis.includes(urunTS(x)[1]));
      l = a;   // ortama uymayan ürün hiç gösterilmez
    }
    // Stil kuralı (kullanıcı stil söylediyse): kurala uymayan ürün hiç seçilmez; uygun ürün yoksa parça gösterilmez
    if (pc.st && STIL_TANIM[pc.st]) l = l.filter(x => stilUyar(x, kat, pc.st));
    /* Şık ve resmi kombinde ev ve rahat giyim kumaşı (modal, havlu, penye, beli lastikli) olmaz: "siyah bol paça basic modal pantolon"
       kumaş pantolon diye geliyordu. Temalı ürün (yılbaşı, çizgi film) yalnızca istenirse; işte parlak, tül, desenli ürün gelmez. */
    if ((ortam === "resmi" || ortam === "sik") && /^(pantolon|gomlek|bluz|triko|ceket|elbise)$/.test(kat) && !RAHAT_KUMAS.test(t)) { const a = l.filter(x => !RAHAT_KUMAS.test(qAd(x))); if (a.length) l = a; }
    if (!TEMALI.test(t)) { const a = l.filter(x => !TEMALI.test(qAd(x) + " " + norm(x.b || ""))); if (a.length || ortam === "resmi" || ortam === "sik") l = a; }
    if (!/\b(kayak|ski)\b/.test(t)) { const a = l.filter(x => !/\b(kayak|ski)\b/.test(qAd(x))); if (a.length) l = a; }   // kamp kombinine kayak pantolonu gelmez
    if (pc.sade === 1) { const a = l.filter(x => !SADE_DEGIL.test(qAd(x))); if (a.length) l = a; }
    // İstenen tür (blazer, kumaş pantolon, koşu ayakkabısı…): o türden yeterince ürün varsa yalnızca o tür.
    // Aksesuar, takı ve çantada tür ürünün kendisidir (şapka istenince kemer, kolye istenince saat gelmez): kesin.
    /* Yuvaya ürün (20 Aralık 2026): yuva bir tür istiyorsa (topuklu, abiye, kumaş pantolon…) yalnızca katalogdaki türü o olan
       ürün seçilir; eskiden o türden 3'ten az ürün varsa başka türe düşülüyordu ("saten abiye elbise"ye tül astarlı midi elbise). */
    // Çocukta katalog küçük: o türden hiç ürün yoksa (erkek çocukta klasik ayakkabı) kategorinin ortama uyan ürünleri kalır (eskisi gibi)
    // Spor üst ve dış giyimde tür çoğu markada adında yazmaz (Slazenger, Nike, Puma tişörtü): spor sayılan düz ürün de uyar
    if (qTur) { const sporSay = qTur === "spor" && /^(tisort|sweat|mont)$/.test(kat), a = l.filter(x => { const ts = urunTS(x); return ts[0] === qTur || (sporSay && !ts[0] && ts[1] === "spor"); }); l = a.length || cins !== "cocuk" ? a : l; }
    else if (kat === "triko" && /\b(kazak|kazagi|suveter|triko)\b/.test(t)) { const a = l.filter(x => !urunTS(x)[0]); if (a.length >= 3) l = a; }   // kazak istenince hırka, yelek gelmez
    else if (kat === "elbise" && /\belbise\b/.test(t)) { const a = l.filter(x => !/^(etek|tulum)$/.test(urunTS(x)[0])); if (a.length >= 3) l = a; }   // elbise istenince etek, tulum gelmez
    /* Mevsim ve ortam dışı ürün hiç gelmez (adında ya da mağaza adresinde yazıyorsa; istenirse gelir): kışın kısa kollu gömlek
       ve bluz, şort, sandalet, terlik, keten, hasır; resmi ve şık kombinde kısa kollu gömlek hiç; yazın kaban, şişme, kürk, polar. */
    { const yasak = [], tx = x => qText(x);
      if (pc.m === "kis" && /^(gomlek|bluz)$/.test(kat)) yasak.push(KISA_KOL);
      if ((ortam === "resmi" || ortam === "sik") && kat === "gomlek") yasak.push(KISA_KOL);
      if (pc.m === "kis") { yasak.push(YAZ_SERT); if (/^(pantolon|spor)$/.test(kat)) yasak.push(YAZ_ALT); if (kat === "ayakkabi") yasak.push(YAZ_AYAK); }
      if (pc.m === "yaz") yasak.push(KIS_SERT);
      const y = yasak.filter(r => !r.test(t));
      if (y.length) { const a = l.filter(x => !y.some(r => r.test(tx(x)))); if (a.length) l = a; }
      // Resmi kombinde spor ve outdoor markasının giysisi ve ayakkabısı, şık kombinde giysisi gelmez (düğünde Puma etek, akşam yemeğinde outdoor chino olmaz)
      if ((ortam === "resmi" && !/^(aksesuar|taki)$/.test(kat)) || (ortam === "sik" && !/^(aksesuar|taki|ayakkabi|bot|canta)$/.test(kat))) { const a = l.filter(x => !SPOR_MARKA.test(norm(x.b || "")) && !/\boutdoor\b/.test(qAd(x))); if (a.length) l = a; } }
    if (ortam === "resmi" && /^(tisort|sweat|spor|malzeme)$/.test(kat)) l = [];   // resmi kombinde tişört, sweatshirt, eşofman yok
    else if (!qTur && ortam === "resmi") {   // tür yazılmamış resmi parça: o kategorinin resmi türü önce
      const a = l.filter(x => urunTS(x)[1] === "resmi"); if (a.length >= 4) l = a;
    }
    // Dizindeki alt tür (sneaker, jean, saat…) adı da tarifte geçiyorsa ona göre daralt
    const istenen = AL.findIndex(e => new RegExp("\\b" + e[0]).test(t)) + 1;
    if (istenen) { const a = l.filter(x => x.at === istenen); if (a.length >= 4) l = a; }
    const G = qGrupKur(qTokens(qParse(pc.arama || ""))).gs.filter(g => g.renk < 0);
    const P = renkPalet(), ri = pc.renk && pc.renk !== "cok" ? P.findIndex(e => e[0] === pc.renk) : -1, bit = ri >= 0 ? 1 << ri : 0;
    /* Yuva bir renk istiyorsa yalnızca rengi doğrulanan ürün: katalog rengi (mağazanın seçili renk varyantı; feed'de renk yoksa
       adındaki renk sözcüğü) o rengi taşımalı. Rengi bilinmeyen ya da başka renkte ürün seçilmez. */
    if (bit) l = l.filter(x => (x.rk || 0) & bit);
    // Nitelik isteniyorsa (şişme, saten, payetli, kadife, keten) ürün de onu söylemeli: başka veri yok, ad kesin şart
    NITELIK.forEach(([soz, re]) => { if (soz.test(t)) l = l.filter(x => re.test(qAd(x))); });
    const yi = pc.yok ? P.findIndex(e => e[0] === pc.yok) : -1, yb = yi >= 0 ? 1 << yi : 0;   // ör. düğün davetlisine beyaz elbise gelmesin
    const NOTR = renkMaske(["siyah", "beyaz", "gri", "lacivert", "mavi", "yesil", "kahve", "bej"]);
    const puan = new Map();
    l.forEach(x => {
      const ad = qAd(x), [tr, st] = urunTS(x); let p = 0;
      if (bit && ((x.rk || 0) & bit)) p += 6; if (yb && ((x.rk || 0) & yb)) p -= 8;
      if (!bit && NOTR && x.rk && !(x.rk & NOTR)) p -= 3;   // renk istenmemişse nötr renk önce; yalnızca canlı renkli ürün (pembe jean) geride
      // Cinsiyeti yazılmamış katalog ürünü (Hatemoğlu'nun çoğu erkek ürünü) kadın/erkek kombinine ancak başka uygun ürün yoksa
      if ((cins === "kadin" || cins === "erkek") && x.kat && !(x.g || []).length && !/\bunisex\b/.test(ad)) p -= 8;
      if (qTur && tr === qTur) p += 5;
      if (ortam && ORTAM_STIL[ortam] && ORTAM_STIL[ortam][0][0] === st) p += 3;   // ortamın asıl stili önce (resmide resmi, spor kombinde spor)
      G.forEach(g => { if (g.metin(ad)) p += 3; else if (!g.kat && g.metin(qText(x))) p += 1; });
      if (pc.m && (pc.m === "kis" || pc.m === "sonbahar" ? YAZLIK : KISLIK).test(qText(x)) && !(pc.m === "kis" || pc.m === "sonbahar" ? YAZLIK : KISLIK).test(t)) p -= 4;
      // Kışın dış giyim kalın olsun: jean ceket, rüzgârlık, mevsimlik mont geride; şişme, kaban, parka, yünlü önde
      if (pc.m === "kis" && kat === "mont") { const mx = qText(x); if (/\b(jean|denim|kot|ruzgarlik|yagmurluk|mevsimlik|ince|trenckot|softshell)\b/.test(mx)) p -= 4; if (/\b(sisme|kaban|parka|palto|puffer|kapitone|yun|yunlu|kase|termal|kurk|kurklu)\b/.test(mx)) p += 2; }
      // Resmi gömlek düz olur (çizgili, kareli, desenli geride); kışın ve resmide uzun kollu yazanlar önce
      if (ortam === "resmi" && kat === "gomlek" && /\b(cizgili|kareli|ekose|desenli|baskili|cicekli|hawaii|oduncu|flanel|puantiyeli)\b/.test(qText(x))) p -= 3;
      if ((pc.m === "kis" || ortam === "resmi") && /^(gomlek|bluz)$/.test(kat) && /\buzun kol/.test(qText(x))) p += 1;
      if (pc.sade === 1 && SADE_DEGIL.test(ad)) p -= 5;
      if (TEMALI.test(ad) && !TEMALI.test(t)) p -= 4;
      if (!x.kat) p += 2; p += Math.min(x.pct || 0, 70) / 35; puan.set(x, p);
    });
    // Eşit puanda kararlı sıra: listenin satır sırası oturuma göre karışık (TOHUM); aynı istek her açılışta aynı sırayı vermeli
    const kis = (a, b) => a < b ? -1 : a > b ? 1 : 0;
    const sirali = tekle(l.slice().sort((a, b) => puan.get(b) - puan.get(a) || kis(a.s, b.s) || kis(String(a._p || ""), String(b._p || "")) || ((a._i || 0) - (b._i || 0)) || kis(qAd(a), qAd(b)))), out = sirali.slice(0, 40);
    out.ucuz = sirali.slice(40).sort((a, b) => (a.eff || 0) - (b.eff || 0)).slice(0, 24);   // bütçe için: ilk 40'ın gerisindeki en ucuz uygun ürünler (slotListe)
    out.puan = sirali.map(x => puan.get(x));   // tazeListe: yakın puanlı ürünler dönüşümlü gelsin
    out.tum = sirali;   // bütün uygun ürünler: tek mağaza seçiliyken o mağazanın ilk 40'a girmeyen ürünleri buradan (kbSuz)
    if (KADAY.size > 160) KADAY.clear(); KADAY.set(key, out); return out;
  }
  const KMB_ADIM = () => { const n = Object.values(katIndex().m || {}).reduce((s, o) => s + Object.values(o).reduce((a, b) => a + b, 0), 0);
    return ["Kıyafetleri tek tek ayırıyoruz", "Renk, desen ve kesimi not ediyoruz", (n > 1000 ? n.toLocaleString("tr-TR") + " ürün" : "Mağazalarımızın ürünleri") + " arasından en yakınlarını seçiyoruz"]; };
  /* Bekleme adımları gerçek sırayı izler: model fotoğrafı okurken ilk iki adım (süreye göre), cevap gelince üçüncü adım
     (katalogda seçim; dizin inene kadar sürer), sonra sonuçlar. */
  function kombinAdim() {
    clearInterval(kombinAdim.t);
    const K = KOMBIN;
    const tik = () => {
      const ol = document.getElementById("kmb-adim"); if (!ol || KOMBIN !== K || !K || (K.durum !== "yukleniyor" && K.durum !== "eslesiyor")) { clearInterval(kombinAdim.t); return; }
      const i = K.durum === "eslesiyor" ? 2 : (Date.now() - K.t0) / 1000 < 4 ? 0 : 1;
      ol.querySelectorAll("li").forEach((li, k) => { li.className = k < i ? "bitti" : k === i ? "simdi" : ""; });
      if (K.durum === "eslesiyor" && Date.now() - (K.t1 || (K.t1 = Date.now())) > 650 && Array.isArray(suzRows()) && adlarDurum() !== null) { clearInterval(kombinAdim.t); K.durum = "tamam"; render({ scroll: 0 }); }
      else if (K.durum === "eslesiyor" && suzRows() === false) { clearInterval(kombinAdim.t); K.durum = "tamam"; render({ scroll: 0 }); }
    };
    tik(); kombinAdim.t = setInterval(tik, 200);
  }
  // Parçanın kısa adı (çip ve işaret için): tarifin son kelimesi ("açık mavi kot pantolon" → Pantolon)
  const parcaAd = pc => { const w = String(pc.arama || "").trim().split(/\s+/).pop() || ""; return w.length > 2 ? w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1) : PMAP[pc.kategori].name; };
  // Fotoğrafta parçanın yeri: model yazdıysa o, yazmadıysa kategoriye göre (şapka üstte, ayakkabı altta); üst üste binenler kaydırılır
  const KMB_YER = { aksesuar: 14, taki: 30, mont: 40, ceket: 40, takim: 45, triko: 34, sweat: 34, gomlek: 32, tisort: 34, bluz: 34, elbise: 48, tesettur: 48, spor: 45, pantolon: 70, canta: 58, ayakkabi: 93, bot: 90, corap: 92, icgiyim: 50, pijama: 50 };
  function kombinYerler(P) {
    const yer = P.map(pc => [pc.x >= 0 ? pc.x : (pc.kategori === "canta" ? 28 : 50), pc.y >= 0 ? pc.y : (KMB_YER[pc.kategori] || 50)]);
    for (let i = 0; i < yer.length; i++) for (let j = 0; j < i; j++) if (Math.abs(yer[i][0] - yer[j][0]) < 9 && Math.abs(yer[i][1] - yer[j][1]) < 7) { yer[i][0] = Math.min(88, Math.max(12, yer[j][0] + (yer[j][0] < 50 ? 16 : -16))); }
    return yer.map(([x, y]) => [Math.min(92, Math.max(8, x)), Math.min(94, Math.max(6, y))]);
  }
  function scrKombin() {
    const head = '<header class="appbar"><div class="appbar-in"><button class="icon-btn" data-back="#/ai" aria-label="Geri">' + I.back + "</button><h1>Fotoğraftan kombin</h1></div></header>";
    const K = KOMBIN, sec = '<button class="btn line" data-foto>' + I.cam + "Başka fotoğraf</button>";
    if (!K) return { tab: "ai", html: head + '<div class="kmb-bos"><p>Fotoğraftaki parçaları mağazalarda bulalım. Fotoğraf saklanmaz.</p>' +
      '<button class="btn accent" data-foto>' + I.cam + "Fotoğraf seç</button></div>" };
    const foto = '<img class="kmb-foto" src="' + esc(K.resim) + '" alt="Seçtiğin fotoğraf">';
    if (K.durum === "yukleniyor" || K.durum === "eslesiyor") return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + '<ol class="kmb-adim" id="kmb-adim" aria-live="polite">' +
      KMB_ADIM().map(a => "<li><i aria-hidden=\"true\"></i>" + esc(a) + "</li>").join("") + "</ol></div>", after: kombinAdim };
    if (K.durum === "hata") return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + '<p class="kmb-hata" role="alert">' + esc(K.hata) + '</p><div class="kmb-dug"><button class="btn accent" data-kombin-yeniden>Yeniden dene</button>' + sec + "</div></div>" };
    if (K.durum === "limit") return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + hakLimitHtml(K.limit) + "</div>", after: () => hakTeklifGoruldu(K.limit) };
    const S = K.sonuc, P = S.parcalar || [], rows = suzRows(), adOK = adlarDurum();
    if (!P.length) return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + '<p class="kmb-hata">' + esc(S.ozet || "") + " Kıyafetin net göründüğü bir fotoğraf dene.</p><div class=\"kmb-dug\">" + sec + "</div></div>" };
    const yuk = rows === null || (Array.isArray(rows) && adOK === null), kaynak = Array.isArray(rows) ? rows : findsRaw();
    const cins = S.cinsiyet, cinsQ = cins === "kadin" || cins === "erkek" ? "&k=" + cins : "", yer = kombinYerler(P), fo = fotoOrtam(S);
    /* Bir seferde tek parça: fotoğraftaki noktadan ya da üstteki adından seçilir, ürünleri sitenin her yerindeki kartlarla gelir.
       Benzeri olmayan parça sekme olmaz, altta tek satırda yazar. Bölümlerin hepsi sayfadadır, seçili olmayanlar gizlidir. */
    const L = P.map(pc => yuk ? [] : kombinBul(fotoParca(pc, fo), cins, kaynak)), var_ = P.map((pc, i) => i).filter(i => yuk || L[i].length), yok = P.filter((pc, i) => !var_.includes(i));
    const sec_ = var_.includes(K.sec) ? K.sec : var_[0], bas = pc => { const b = String(pc.arama || PMAP[pc.kategori].name); return b.charAt(0).toLocaleUpperCase("tr-TR") + b.slice(1); };
    const stil = String(S.ozet || "").split(" \u2014 "), sonuc = var_.length + " parçanın benzerlerini bulduk";
    const isaret = var_.map(i => '<button class="kmb-no' + (i === sec_ ? " on" : "") + '" style="left:' + yer[i][0] + "%;top:" + yer[i][1] + '%" data-kmbgit="' + i + '" aria-pressed="' + (i === sec_) + '" aria-label="' + esc(bas(P[i])) + '"></button>').join("");
    const bolum = var_.map(i => { const pc = P[i], ad = bas(pc);
      const kartlar = yuk ? ISK_KART.repeat(4) : L[i].slice(0, 8).map(x => { const t = katCoz(x); return t ? findCard(t) : t === null ? ISK_KART : ""; }).join("");
      return '<section class="kmb-p" id="kmbp-' + i + '"' + (i === sec_ ? "" : " hidden") + '><div class="kmb-ph"><h2>' + esc(ad) + '</h2><a class="sec-link" href="#/?q=' + encodeURIComponent(ad) + cinsQ + '">Hepsini gör</a></div><div class="pgrid">' + kartlar + "</div></section>";
    }).join("");
    return { tab: "ai", html: head + '<div class="kmb"><div class="kmb-sol"><div class="kmb-res">' + foto + isaret + '</div><div class="kmb-bil"><h2>' + esc(stil.length > 1 ? stil[0] : "Fotoğraftaki kombin") + "</h2>" +
      (yuk ? "" : "<p>" + (var_.length ? sonuc : "Bu parçaların benzeri şu an yok") + "</p>") +
      (var_.length ? '<button class="btn kmb-kur" data-kmbkur>Kombini kur</button>' : "") + '<button class="btn line" data-foto>Başka fotoğraf</button></div></div>' +
      '<div class="kmb-sag">' + (var_.length ? '<div class="fbar kmb-cips">' + var_.map(i => '<button class="chip kmb-cip' + (i === sec_ ? " on" : "") + '" data-kmbgit="' + i + '" aria-pressed="' + (i === sec_) + '">' + esc(parcaAd(P[i])) + "</button>").join("") + "</div>" : "") + bolum +
      (yok.length ? '<p class="note">Şu an benzeri olmayan: ' + esc(yok.map(pc => bas(pc).toLocaleLowerCase("tr-TR")).join(", ")) + ".</p>" : "") +
      '<p class="note">Benzer ürünlerdir, aynısı olmayabilir. Fotoğraf saklanmaz.</p></div></div>' };
  }

  /* ===== Dipbu AI =====
     Yazıyla ya da fotoğrafla alışveriş (alt menüdeki AI sekmesi). Kullanıcı ne aradığını anlatır ("sade bir mezuniyet kombini");
     eksik bilgi varsa önce seçenekle sorulur (kimin için, bütçe). Sonra Dipbu API'nin yazı modeli isteği aranacak parçalara
     çevirir (api/worker.js /asistan). Ürünleri uygulama Dipbu katalogundan seçer: kombin motoru (kombinBul), mağazalar
     karışık, bütçe payı gözetilerek. Kombinin her parçası değiştirilir, kilitlenir, çıkarılır; saat, şapka gibi parça eklenir.
     Model ürün, marka, fiyat ya da stok yazmaz: ekrandaki her ürün ve fiyat mağazanın ürün listesinden gelir. */
  const AI_API = API + "/asistan";
  // Örnekler mevsime göre: kışın yılbaşı, kış düğünü, kayak; yazın tatil ve yaz düğünü
  const AI_ORNEK = (() => { const a = new Date(Date.now() + 3 * 3600e3).getUTCMonth(), kis = a <= 2 || a >= 9;
    return kis ? ["Sade bir mezuniyet kombini", "Yılbaşı gecesi için şık kombin", "Kış düğünü kombini", "İş görüşmesi kombini", "Kayak tatili kombini", "1.500 TL altı siyah bot", "Çift kişilik pamuklu nevresim"]
      : ["Sade bir mezuniyet kombini", "Yaz düğünü için şık kombin", "İş görüşmesi kombini", "Tatil için rahat kombin", "Hafta sonu için rahat kombin", "1.500 TL altı beyaz sneaker", "Çift kişilik pamuklu nevresim"]; })();
  const AI_EKLE = [["saat", "Saat", { kategori: "taki", arama: "kol saati", renk: "" }], ["sapka", "Şapka", { kategori: "aksesuar", arama: "şapka", renk: "" }], ["canta", "Çanta", { kategori: "canta", arama: "çanta", renk: "" }],
    ["kemer", "Kemer", { kategori: "aksesuar", arama: "kemer", renk: "" }], ["atki", "Atkı", { kategori: "aksesuar", arama: "atkı", renk: "" }], ["gozluk", "Gözlük", { kategori: "aksesuar", arama: "güneş gözlüğü", renk: "" }],
    ["kolye", "Kolye", { kategori: "taki", arama: "kolye", renk: "" }], ["kupe", "Küpe", { kategori: "taki", arama: "küpe", renk: "" }], ["bileklik", "Bileklik", { kategori: "taki", arama: "bileklik", renk: "" }],
    ["kravat", "Kravat", { kategori: "aksesuar", arama: "kravat", renk: "" }], ["bere", "Bere", { kategori: "aksesuar", arama: "bere", renk: "" }], ["eldiven", "Eldiven", { kategori: "aksesuar", arama: "eldiven", renk: "" }],
    // Dış giyim kendiliğinden eklenmez; buradan eklenir (kaban resmi ve şık kombinde, mont günlük ve sporda, ceket blazer: resmi ve şık)
    ["kaban", "Kaban", { kategori: "mont", arama: "kaban", renk: "" }], ["mont", "Mont", { kategori: "mont", arama: "mont", renk: "" }], ["ceket", "Ceket", { kategori: "ceket", arama: "blazer ceket", renk: "" }]];
  /* Kombine yakışan parçalar etkinliğe göre sıralanır (davette küpe ve kolye, işte saat ve kemer, kışın atkı ve bere…);
     yalnızca kombinin ortamına uyan, kombinde olmayan ve bu kişiye uygun ürünü bulunanlar gösterilir. */
  const EK_SIRA = { yilbasi: { kadin: "kupe kolye bileklik canta saat", erkek: "saat kemer bileklik", cocuk: "canta" }, kayak: "bere eldiven sapka gozluk canta", davet: { kadin: "kupe kolye canta saat bileklik", erkek: "kravat saat kemer", cocuk: "canta sapka saat" },
    mezuniyet: { kadin: "kupe kolye canta saat", erkek: "kravat saat kemer" }, is: { kadin: "saat kolye kupe canta kemer", erkek: "saat kemer kravat" },
    taziye: { kadin: "canta saat", erkek: "saat kemer" }, sik: { kadin: "kupe kolye saat canta bileklik kemer", erkek: "saat kemer bileklik" },
    spor: "sapka saat canta gozluk", futbol: "canta sapka", outdoor: "sapka bere eldiven canta gozluk saat", yaz: "gozluk sapka canta bileklik saat",
    kis: "atki bere eldiven saat canta kemer", gunluk: "saat gozluk sapka canta kemer bileklik" };
  const ekSira = kb => { const v = EK_SIRA[kb.k] || EK_SIRA[{ resmi: "davet", sik: "sik", spor: "spor" }[kb.ortam]] || EK_SIRA.gunluk, a = typeof v === "string" ? v : v[kb.cins] || v.kadin || "";
    // Dış giyim önce (kışın kaban ya da mont, resmi ve şıkta ceket): kendiliğinden eklenmediği için en başta önerilir
    const m = planMevsim(kb.k, kb.mevsim), kis = m === "kis" || m === "sonbahar", dis = (m === "kis" || m === "sonbahar" ? ["kaban", "mont"] : []).concat(/^(resmi|sik)$/.test(kb.ortam || "") ? ["ceket"] : []);
    return dis.concat(a.split(" "), kis ? ["atki", "bere", "eldiven"] : ["gozluk", "sapka"], AI_EKLE.map(e => e[0])).filter((x, i, l) => x && l.indexOf(x) === i); };
  const KAT_AGIR = { takim: 5, mont: 4, ceket: 3.5, bot: 3, ayakkabi: 2.5, elbise: 3, tesettur: 2.5, pantolon: 2, triko: 2, canta: 2, sweat: 1.5, gomlek: 1.5, bluz: 1.5, spor: 1.5, taki: 1.5, pijama: 1.5, tisort: 1, aksesuar: 1, kozmetik: 1, icgiyim: 1, corap: 0.3 };
  let AI = (() => { const a = load("ir-ai", null); return a && Array.isArray(a.m) ? a : { m: [], bil: {}, kb: null, ist: "" }; })();
  /* Kaydedilen kombinler (Favoriler → Kombinler): her kombin ayrı bir kayıttır; ürün favorilerine karışmaz.
     Kayıtta parçaların tarifi ve o an seçili ürünün adresi, adı, fotoğrafı ve fiyatı durur; açınca güncel fiyatla yeniden kurulur. */
  let KOMBINLER = (() => { const l = load("ir-kombinler", []); return Array.isArray(l) ? l.filter(k => k && k.id && Array.isArray(k.slotlar)) : []; })();
  const kombinlerKaydet = () => save("ir-kombinler", KOMBINLER.slice(0, 40));
  /* ===== Üyelik: Google ya da Apple ile giriş =====
     Şifre yok; kimliği Google ya da Apple doğrular. Giriş yapılınca favori ürünler, favori mağazalar, kaydedilen
     kampanyalar, kombinler ve beden profilleri hesaba yazılır; başka cihazda (telefon, bilgisayar) giriş yapınca gelir.
     Eşitleme üç yönlüdür: son eşitlenen hâl (taban) ile karşılaştırılır; bu cihazda eklenen ve silinen, hesaptakiyle
     birleştirilir. İki cihaz aynı anda yazarsa sunucu 409 verir, güncel hâlle yeniden birleştirilir. */
  const UYE_API = API;
  const UYE_AYAR = Object.assign({ google: "", googleIos: "", apple: "" }, SITE.uye || {});
  let UYE = load("ir-uye", null);   // { oturum, ad, eposta, saglayici, surum, taban, at }
  const uyeKaydet = () => { if (UYE) { save("ir-uye", UYE); epHesapYaz(); } else try { localStorage.removeItem("ir-uye"); } catch (e) {} };
  const IOS = NATIVE && window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === "ios";
  // Hangi giriş yolları açık: sitede Google (GIS) ve Apple (Apple JS); iOS uygulamasında uygulamanın kendi giriş ekranları
  /* Giriş yolları: iPhone'da Apple uygulamanın kendisinde; Google (her yerde) ve Apple (site, Android) tarayıcı penceresinde
     sunucu dönüşüyle (api/uye.js uyeDonus). Ayarlar: SITE.uye.google (web istemci kimliği), SITE.uye.apple (Services ID). */
  const girisYollari = () => {
    const y = [], pencere = !NATIVE || !!NP.Browser;
    if (IOS && NP.DipbuGiris) y.push("apple"); else if (pencere && UYE_AYAR.apple) y.push("apple");
    if (pencere && UYE_AYAR.google) y.push("google");
    return y;
  };
  const uyelikAcik = () => girisYollari().length > 0;
  // Eşitlenen alanlar: hesaptaki ad → bu cihazdaki değer
  const ES = {
    like: { tur: "kume", al: () => [...likes], ver: v => { likes = new Set(v); save("ir-like", [...likes]); } },
    fav: { tur: "kume", al: () => [...favs], ver: v => { favs = new Set(v); save("ir-fav", [...favs]); } },
    saved: { tur: "kume", al: () => [...saved], ver: v => { saved = new Set(v); save("ir-saved", [...saved]); } },
    kombinler: { tur: "nesne", al: () => KOMBINLER, ver: v => { KOMBINLER = v.filter(k => k && k.id && Array.isArray(k.slotlar)).sort((a, b) => (b.at || 0) - (a.at || 0)); kombinlerKaydet(); } },
    kisiler: { tur: "nesne", al: () => KISILER, ver: v => { KISILER = v.filter(k => k && k.id); kisiBel(); kisiKaydet(); } },
    // Özel alarm (Plus). Sıra sabit: iki cihazın farklı sırası boşuna yazma ve yenileme olmasın. yeni: hesapta bu alan hiç yoksa (eski sunucu, ilk yazış) silinmiş sayılmaz
    alarm: { tur: "nesne", yeni: 1, sira: (a, b) => (a.t || 0) - (b.t || 0) || (a.id < b.id ? -1 : 1), al: () => ALARM.concat(ALARM_DIS).map(a => ({ id: alarmKonu(a), s: a.s, b: a.b, k: a.k, t: a.t || 0 })).sort(ES.alarm.sira), ver: v => { alarmAyir(v); alarmKaydet(); } }
  };
  const ES_ANAHTAR = { "ir-like": 1, "ir-fav": 1, "ir-saved": 1, "ir-kombinler": 1, "ir-kisiler": 1, "ir-alarm": 1 };
  /* Üç yönlü birleştirme. Küme (favoriler): hesaptakiler − bu cihazda silinenler + bu cihazda eklenenler.
     Nesne (kombin, beden profili; kimliğiyle): bu cihazda değişen ya da yeni olan bu cihazdaki hâliyle, bu cihazda
     silinen silinmiş, öteki hesaptaki hâliyle kalır. */
  function birlestir(tur, taban, yerel, sunucu) {
    taban = Array.isArray(taban) ? taban : []; yerel = Array.isArray(yerel) ? yerel : []; sunucu = Array.isArray(sunucu) ? sunucu : [];
    if (tur === "kume") {
      const T = new Set(taban), Y = new Set(yerel), sil = new Set(taban.filter(x => !Y.has(x)));
      const out = sunucu.filter(x => !sil.has(x)), var_ = new Set(out);
      yerel.forEach(x => { if (!T.has(x) && !var_.has(x)) { out.push(x); var_.add(x); } });
      return out;
    }
    const js = o => JSON.stringify(o), T = new Map(taban.map(o => [o.id, js(o)])), Y = new Map(yerel.map(o => [o.id, o])), out = new Map();
    sunucu.forEach(o => { const t = T.get(o.id), y = Y.get(o.id);
      if (t !== undefined && !y) return;                       // bu cihazda silinmiş
      out.set(o.id, y && js(y) !== t ? y : o); });              // bu cihazda değişmişse bu cihazdaki
    yerel.forEach(y => { if (out.has(y.id)) return; const t = T.get(y.id);
      if (t === undefined || js(y) !== t) out.set(y.id, y); }); // bu cihazda yeni (ya da başka cihazda silinmişken burada değişmiş)
    return [...out.values()];
  }
  let esKilit = false, esTekrar = false, esSaat = 0, esUyguluyor = false;
  const esitleZamanla = (ms) => { if (!UYE) return; clearTimeout(esSaat); esSaat = setTimeout(() => esitle(false), ms || 2500); };
  async function uyeCagir(yontem, yol, govde) {
    let r; try {
      r = await fetch(UYE_API + yol, { method: yontem, headers: apiBaslik(), body: govde ? JSON.stringify(govde) : undefined });
    } catch (e) { return { hata: "Bağlantı kurulamadı. İnternetini denetleyip yeniden dene.", ag: true }; }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && j && j.oturum === false && UYE) { save("ir-sahip", sohbetHesap()); UYE = null; uyeKaydet(); hakSil(); bilHesapBitti(); toast("Oturumun kapandı. Yeniden giriş yapabilirsin."); soft(); return { hata: "oturum", oturum: false }; }
    if (r.status === 409 && j && j.cakisma) return j;
    if (!r.ok || !j) return { hata: (j && j.hata) || "Şu an bağlanılamadı. Biraz sonra yeniden dene." };
    return j;
  }
  // Oturum kendiliğinden düşünce (kişi çıkmak istemedi): eşitlenmemiş değişiklik kaybolmasın diye bilgiler durur, kimin olduğu ir-sahip'e yazılır;
  // başka bir hesapla girilirse önce onlar silinir (uyeGiris). Bildirim listesi bu cihazda kalmaz; telefon artık girişsiz cihaz olarak kaydedilir
  function bilHesapBitti() { BIL = { at: 0, okundu: 0, ac: [], l: [] }; try { localStorage.removeItem("ir-bil"); } catch (e) {} bilKayitZamanla(); }
  // Hesaptaki veriyi bu cihazla birleştirir ve hesaba yazar; çekmek: önce hesaptaki güncel hâli al (açılışta, uygulamaya dönünce)
  async function esitle(cekmek) {
    if (!UYE || !UYE.oturum) return false;
    if (esKilit) { esTekrar = true; return false; }
    esKilit = true; const kim = UYE;      // beklerken çıkış yapılır ya da başka hesaba girilirse sonuç yazılmaz
    try {
      let srv = !cekmek && typeof UYE.surum === "number" ? { veri: UYE.taban || {}, surum: UYE.surum } : null;
      for (let d = 0; d < 4; d++) {
        if (!srv) { const ot = UYE.oturum, r = await uyeCagir("GET", "/uye/veri"); if (r.hata || UYE !== kim) return false; srv = r;
          if (r.oturum && UYE.oturum === ot) { UYE.oturum = r.oturum; uyeKaydet(); }   // giriş süresi kullandıkça uzar
          if (r.uye) Object.assign(UYE, { ad: r.uye.ad || UYE.ad, eposta: r.uye.eposta || UYE.eposta }); }
        const taban = UYE.taban || {}, sv = srv.veri || {}, bir = {};
        Object.keys(ES).forEach(k => { bir[k] = birlestir(ES[k].tur, ES[k].yeni && !Array.isArray(sv[k]) ? [] : taban[k], ES[k].al(), sv[k]); if (ES[k].sira) bir[k].sort(ES[k].sira); });
        const ayni = Object.keys(ES).every(k => JSON.stringify(bir[k]) === JSON.stringify(sv[k] || []));
        let surum = srv.surum;
        if (!ayni) {
          const r = await uyeCagir("PUT", "/uye/veri", { veri: bir, taban: srv.surum }); if (UYE !== kim) return false;
          if (r.cakisma) { srv = { veri: r.veri, surum: r.surum }; continue; }
          if (r.hata) return false;
          surum = r.surum;
        }
        // Bu cihaza da uygula (başka cihazdan gelenler)
        esUyguluyor = true; let degisti = false;
        try { Object.keys(ES).forEach(k => { if (JSON.stringify(ES[k].al()) !== JSON.stringify(bir[k])) { ES[k].ver(bir[k]); degisti = true; } }); } finally { esUyguluyor = false; }
        UYE.surum = surum; UYE.taban = bir; UYE.at = Date.now(); uyeKaydet();
        if (degisti) { pushSync(); soft(); }   // başka cihazda eklenen favori: bu telefon da ürünün konusuna abone olur
        return true;
      }
      return false;
    } finally { esKilit = false; if (esTekrar) { esTekrar = false; esitleZamanla(800); } }
  }
  // Giriş: sağlayıcının kimlik belgesi Dipbu'ya gider, oturum alınır, bu cihazdaki favoriler hesaba eklenir
  async function uyeGiris(saglayici, token, ad, kod) {
    if (!token) return;
    toast("Giriş yapılıyor…");
    const davet = load("ir-davet", "");   // kupon (davet bağlantısından ya da elle girilen): hesabı koda bağlar, ek hak vermez
    const r = await uyeCagir("POST", "/uye/giris", Object.assign({ saglayici, token, ad: ad || "" }, kod ? { kod } : {}, davet ? { davet } : {}));
    if (r.hata) { toast(r.hata); return; }
    const iki = load("ir-davet2", ""), sahip = load("ir-sahip", "");
    const yeniUye = { oturum: r.oturum, ad: r.uye.ad || "", eposta: r.uye.eposta || "", saglayici: r.uye.saglayici, taban: {}, at: 0 };
    if (sahip && sahip !== sohbetHesap(yeniUye)) cihazTemizle();   // cihazdakiler başka hesabın: bu hesaba karışmaz
    try { localStorage.removeItem("ir-sahip"); } catch (e) {}
    UYE = yeniUye; uyeKaydet();
    track("login", { method: saglayici });
    if (r.hak) { hakKaydet(r.hak.durum); if (davet) { try { localStorage.removeItem("ir-davet"); } catch (e) {} } }
    else hakDurum(true);   // giriş cevabında hak yoksa önceki hesabın Plus'ı ve jetonu ekranda kalmasın
    if (document.querySelector("#sheet .uyeol-s")) closeSheet(true);
    await Promise.all([esitle(true), sohbetGiris()]);
    toast(davet && r.hak && r.hak.davet ? "Giriş yapıldı. Kupon eklenemedi: " + r.hak.davet : davet && r.hak ? "Giriş yapıldı. " + (r.hak.hediye ? "Kupon eklendi: " + r.hak.hediye + " jeton hediye." : "Kuponun hesabına eklendi.") :
      (UYE && UYE.ad ? UYE.ad.split(" ")[0] + ", hoş geldin. " : "Giriş yapıldı. ") + "Favorilerin ve kombinlerin hesabına kaydedildi.");
    soft(); satinBekleyenler(); bilCek(true);
    if (iki) { try { localStorage.removeItem("ir-davet2"); } catch (e) {} await davetUygula(iki); }
  }
  const betikYukle = (src) => new Promise((ok, no) => { if (document.querySelector('script[src="' + src + '"]')) { const t = setInterval(() => { if (window.google || window.AppleID) { clearInterval(t); ok(); } }, 100); setTimeout(() => { clearInterval(t); ok(); }, 8000); return; }
    const s = document.createElement("script"); s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error("yüklenemedi")); document.head.appendChild(s); });
  const GIS = "https://accounts.google.com/gsi/client", APPLE_JS = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/tr_TR/appleid.auth.js";
  let gisHazir = false;
  // Sitede Google düğmesi Google'ın kendi düğmesidir (Google Identity Services); profil sayfası her çizildiğinde yeniden konur
  async function googleDugme() {
    const el = document.getElementById("g-giris"); if (!el || NATIVE || !UYE_AYAR.google) return;
    if (!(window.google && google.accounts && google.accounts.id)) { try { await betikYukle(GIS); } catch (e) { el.textContent = "Google ile giriş şu an yüklenemedi."; return; } }
    if (!window.google || !google.accounts || !google.accounts.id) return;
    if (!gisHazir) { google.accounts.id.initialize({ client_id: UYE_AYAR.google, callback: c => uyeGiris("google", c && c.credential), ux_mode: "popup", auto_select: false, cancel_on_tap_outside: true }); gisHazir = true; }
    el.innerHTML = ""; google.accounts.id.renderButton(el, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "center", locale: "tr", width: Math.min(400, el.clientWidth || 320) });
  }
  async function appleGiris() {
    if (NATIVE) {
      try { const r = await NP.DipbuGiris.apple(); const ad = [r.givenName, r.familyName].filter(Boolean).join(" "); await uyeGiris("apple", r.identityToken, ad, r.authorizationCode); }
      catch (e) { const m = String((e && e.message) || e); if (!/iptal|cancel|1001/i.test(m)) toast("Apple ile giriş yapılamadı."); }
      return;
    }
    try {
      await betikYukle(APPLE_JS);
      AppleID.auth.init({ clientId: UYE_AYAR.apple, scope: "name email", redirectURI: "https://dipbu.app/profil", usePopup: true, state: Math.random().toString(36).slice(2) });
      const r = await AppleID.auth.signIn();
      const n = r && r.user && r.user.name, ad = n ? [n.firstName, n.lastName].filter(Boolean).join(" ") : "";
      await uyeGiris("apple", r && r.authorization && r.authorization.id_token, ad);
    } catch (e) { const m = String((e && e.error) || (e && e.message) || e); if (!/popup_closed|user_cancelled|user_trigger/i.test(m)) toast("Apple ile giriş yapılamadı."); }
  }
  const hakSil = () => { HAK = null; try { localStorage.removeItem("ir-hak"); } catch (e) {} };   // hesabın jetonu ve Plus'ı hesaptadır, cihazda kalmaz
  /* Cihazdaki bilgiler ilk açılıştaki hâline döner: "Çıkış yap", hesap silme, "Bu cihazdaki tüm bilgilerimi sil" ve başka hesapla girişte.
     Kayıtların hepsi (lsSil), bellekteki karşılıkları, kurulmuş hatırlatmalar, bildirim aboneliği ve mağaza penceresindeki mağaza girişleri
     silinir. Hesaptakilere dokunulmaz: UYE önce boşaltılır, hiçbir silme hesaba yazılmaz. Yeni bir kişisel kayıt eklenince burada da boşaltılmalı. */
  function cihazTemizle(cerezKalsin) {
    [esSaat, sbSaat, bilSaat, EP.say].forEach(clearTimeout); clearInterval(EP.say);
    const cerez = load("ir-consent", null), P = pushSt, sorulmustu = bilIlkBitti();
    UYE = null; lsSil(); if (cerezKalsin && cerez !== null) save("ir-consent", cerez);   // çerez kararı tarayıcınındır, hesabın değil
    if (AI_BEKLEYEN) { AI_BEKLEYEN.iptal = 1; AI_BEKLEYEN = null; }
    if (AVT) avTaraDur(AVT);
    KISILER = []; KOMBINLER = []; ALARM = []; ALARM_DIS = []; HAK = null; likeP = {}; likeAn = null; seenP = []; taste = { c: {}, b: {}, z: {}, f: [], t: 0 }; katSnap = {}; AITER = { mag: "", beden: {} };
    GORDU = null; TERCIH = null; TASLAK = null; KISI_ODAK = ""; alarmTaslak = null; tmpPerks = null; sira = null; autoRes = null; KSP = null; SECL = null;
    KOMBIN = null; FOTO_BEKLER = null; MANKEN_DURUM = null; AV_M = null; AV_KB = null; AV_DON = null; GIRIS_BEK = null; GIRIS_IS = null; JETON_SONRA = null; ABONE = null; davetUygula.calisti = 0;
    BIL = { at: 0, okundu: 0, ac: [], l: [] }; bilSorgu = null; BIL_ZIYARET = null;
    [itemSz, GK_MNK].forEach(o => Object.keys(o).forEach(k => { delete o[k]; }));
    [RECO, FMEMO].forEach(m => m.clear()); RECO_BAS = {}; DECK = { k: "", l: [] }; GAL = GAL_SEC = null; galSilSor.l = null; KAPAK_YOK.clear();
    favs = new Set(); saved = new Set(); watch = new Set(); likes = new Set(); swiped = new Set(); userPerks = new Set(); cart = []; recent = []; gender = "all"; onboarded = false; seen = null;
    ADR = null; adrSecili = ""; addr = null; ADRES.t = null; EP.e = ""; AI = aiBos(); trackSeen();
    // Bildirim: izinler kapanır, konulardan çıkılır, sunucudaki kayıt silinir. İnternet yoksa t ve g durur, sonraki açılışta tamamlanır
    pushSt = { ok: 0, kam: 0, sor: 0, t: P.t || [] }; if (P.g) pushSt.g = P.g;
    if (PUSH) {
      if (pushSt.g || pushSt.t.length) save("ir-push", pushSt);
      pushSync(); bilKayit();
      if (sorulmustu && !/jsdom/i.test(navigator.userAgent || "")) setTimeout(bilIlk, 3000);
    }
    const dene = is => { try { const s = is(); if (s && s.catch) s.catch(() => {}); } catch (e) {} };
    if (NP.LocalNotifications) dene(async () => { const LN = NP.LocalNotifications, l = ((await LN.getPending()) || {}).notifications || []; if (l.length) await LN.cancel({ notifications: l.map(n => ({ id: n.id })) }); await LN.removeAllDeliveredNotifications(); });
    if (PUSH) dene(() => PUSH.removeAllDeliveredNotifications());
    if (NP.StoreCart) dene(() => NP.StoreCart.temizle({ siteler: [...DIS_ALAN] }));   // eski pakette yok: sessizce geçilir
  }
  // Çıkıştan önce hesaba yazılmamış son değişiklikler yazılır. Döner: hepsi yazıldı mı (internet yoksa ya da 5 sn'de bitmezse false)
  async function sonKayit() {
    const kim = UYE, son = Date.now() + 5000, bosta = async mesgul => { while (mesgul() && Date.now() < son) await new Promise(r => setTimeout(r, 60)); };
    clearTimeout(esSaat);
    const veri = async () => { await bosta(() => esKilit); return UYE === kim && await esitle(false); };
    const sohbet = async () => { await bosta(() => sbKilit); const E = sohbetEs(); return UYE === kim && (!(sohbetler().some(s => s.y) || (E.sil || []).length || E.hepsi) || await sohbetEsitle()); };
    return Promise.race([Promise.all([veri(), sohbet()]).then(l => l.every(Boolean), () => false), new Promise(r => setTimeout(() => r(false), 5000))]);
  }
  /* Çıkış: ilk açılıştaki hâl. Hesaptakiler yeniden girince gelir; yalnızca bu cihazda duran (adres, sepet) ya da hesaba
     yazılamayan bir şey silinecekse önce söylenir. onay: pencerede kabul edilen ("1": cihazdakiler, "2": yazılamayanlar da). */
  let cikiyor = false;
  function cikisCiz() {   // açık pencere kapanır, sayfa baştan çizilir (pencerenin geçmiş kaydı geri alınınca tarayıcı eski kaydırma yerine dönüyordu)
    if (document.getElementById("sheet")) {
      const basa = () => { if (window.scrollY) window.scrollTo(0, 0); }, birak = () => { window.removeEventListener("scroll", basa); window.removeEventListener("touchstart", birak); };
      window.addEventListener("scroll", basa); window.addEventListener("touchstart", birak, { passive: true }); setTimeout(birak, 700); closeSheet(true);
    }
    render({ scroll: 0 });
  }
  async function uyeCikis(onay, dugme) {
    if (!UYE && onay !== "2" || cikiyor) return;   // "2": oturum sunucuda düşmüşse kayıt denemesi UYE'yi kapatır, onaylanan temizlik yine yapılır
    cikiyor = true; if (dugme) dugme.disabled = true;
    try {
      const yazildi = !!UYE && await sonKayit(), giden = [ADR && (ADR.l.length > 1 ? "adreslerin" : "adresin"), cart.length && "sepetin"].filter(Boolean);
      if (yazildi ? giden.length && !onay : onay !== "2") {
        const l = giden.join(", ").replace(/, ([^,]*)$/, " ve $1");
        openSheet('<div class="uyesil-s"><h2 id="sheet-t">Çıkış yapılsın mı?</h2><p>' + (yazildi ? "Hesabındakiler yeniden girince gelir. " : "Son değişikliklerin hesabına kaydedilemedi, çıkarsan silinir. ") +
          (l ? (yazildi ? "Yalnızca bu cihazda duran " + l : l[0].toLocaleUpperCase("tr-TR") + l.slice(1) + " de") + " silinir." : "") + "</p>" +
          '<button class="btn accent block" data-uye-cikis="' + (yazildi ? 1 : 2) + '">Çıkış yap</button><button class="btn line block" data-close-sheet>Vazgeç</button></div>');
        return;
      }
      track("logout", {}); cihazTemizle(true); cikisCiz(); toast("Çıkış yapıldı");
    } finally { cikiyor = false; if (dugme) dugme.disabled = false; }
  }
  // Aynı tarayıcının başka sekmesinde çıkış yapıldı: bu sekme eski hesabı göstermeye ve kayıtları geri yazmaya devam etmesin
  window.addEventListener("storage", e => { if (UYE && (e.key === "ir-uye" || e.key === "ir-sahip" || e.key === null) && !e.newValue && !load("ir-uye", null) && !load("ir-sahip", "")) { cihazTemizle(true); cikisCiz(); } });
  async function uyeSil() {
    const r = await uyeCagir("POST", "/uye/sil");
    if (r.hata && r.oturum !== false) { toast(r.hata); return; }
    track("account_delete", {}); cihazTemizle(true);
    toast("Hesabın ve hesaptaki bütün verilerin silindi."); soft(); hakDurum(true); return r.apple;
  }
  // Apple bağlantısı bizden iptal edilemediyse (eski giriş): Apple bunu kişinin kendi ayarlarından kaldırmasını ister
  function appleElle() {
    openSheet('<div class="uyesil-s"><h2 id="sheet-t">Hesabın silindi</h2><p>Apple hesabında Dipbu bağlantısı duruyor. İstersen Apple hesabı ayarlarındaki “Apple ile Giriş Yap” listesinden kaldırabilirsin.</p>' +
      '<a class="btn accent block" href="https://support.apple.com/tr-tr/102571" target="_blank" rel="noopener">Nasıl kaldırılır?</a><button class="btn line block" data-close-sheet>Tamam</button></div>');
  }
  /* Hesap silme onayı: alt pencerede hesaptaki favori, kombin ve beden profili sayıları (son eşitlenen hâl; sunucudaki
     güncel hâl gelince yenilenir). Pencere açıldıktan sonraki 0,7 sn içindeki dokunuş silmez: satıra çift dokunuş hesabı silmesin. */
  function uyeSilMetin(v) {
    v = v || {}; const n = k => Array.isArray(v[k]) ? v[k].length : 0;
    const fav = [[n("like"), "ürün"], [n("fav"), "mağaza"], [n("saved"), "kampanya"]].filter(e => e[0]);
    return "Hesaptaki <b>" + fav.reduce((t, e) => t + e[0], 0) + "</b> favori" + (fav.length ? " (" + fav.map(e => e[0] + " " + e[1]).join(", ") + ")" : "") +
      ", <b>" + n("kombinler") + "</b> kombin ve <b>" + n("kisiler") + "</b> kişi (avatarlarıyla), görsellerin ve Dipbu AI sohbetlerin kalıcı olarak silinir. Bu cihazdaki bilgilerin de silinir.";
  }
  function uyeSilPencere() {
    if (!UYE) return;
    uyeSilPencere.t = Date.now();
    openSheet('<div class="uyesil-s"><h2 id="sheet-t">Hesabın silinsin mi?</h2><p class="uyesil-say">' + uyeSilMetin(UYE.taban) + "</p>" +
      '<button class="btn accent block" data-uye-sil-onay>Hesabımı kalıcı olarak sil</button><button class="btn line block" data-close-sheet>Vazgeç</button></div>');
    requestAnimationFrame(() => { const v = document.querySelector("#sheet .uyesil-s [data-close-sheet]"); if (v) v.focus(); });   // klavyede ilk odak silme düğmesinde olmasın
    uyeCagir("GET", "/uye/veri").then(r => { const el = document.querySelector("#sheet .uyesil-say"); if (el && r && r.veri) el.innerHTML = uyeSilMetin(r.veri); });
  }
  const SAGLAYICI_AD = { google: "Google", apple: "Apple" };
  const appleLogo = '<svg viewBox="0 0 17 20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.4c-1.9 3.2-.5 8 1.3 10.6.9 1.3 2 2.7 3.4 2.6 1.3-.1 1.9-.9 3.5-.9s2.1.9 3.5.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.8-1.1-2.8-4.3zM11.5 2.9c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3-1.5z"/></svg>';
  const googleLogo = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  // Profil sayfasındaki hesap bölümü
  function uyeBolum() {
    if (!uyelikAcik() && !UYE) return NATIVE ? kodBolum() : "";
    if (UYE) {   // Profilin başı (Apple Ayarlar'daki hesap satırı gibi): ad, e-posta, jeton; eşitleme ve kupon "Hesap" grubunda (hesapBolum)
      const ad = UYE.ad || UYE.eposta || "Dipbu üyesi";
      return '<section class="section pr-ust" style="margin-top:14px"><div class="p-card pr-hesap uye-ben"><div class="pr-kimlik"><i class="pr-bas" aria-hidden="true">' + esc((ad.trim()[0] || "D").toLocaleUpperCase("tr-TR")) + '</i><div class="uye-ad"><b>' + esc(ad) + "</b><small>" + esc([UYE.ad ? UYE.eposta : "", SAGLAYICI_AD[UYE.saglayici] + " ile giriş"].filter(Boolean).join(" · ")) + "</small></div></div>" +
        jetonSatiri(true) + "</div></section>";
    }
    if (GIRIS_BEK && GIRIS_BEK.donus) return '<section class="section" style="margin-top:18px">' + secHead("Giriş yapılıyor…") + "</section>";   // aynı sekmede dönüş: giriş arkada sürüyor
    return '<section class="section" style="margin-top:18px">' + secHead("Giriş yap", "Üye ol: her pazartesi " + HAFTA_HAK + " ücretsiz jeton (1 jeton = 1 Mankende gör)") +
      girisDugmeleri() +
      '<p class="note">İlk girişte üye olursun. Yalnızca adını ve e-posta adresini alırız.</p>' +
      (load("ir-davet", "") ? '<p class="note davet-not">Kuponun: <b>' + esc([load("ir-davet", ""), load("ir-davet2", "")].filter(Boolean).join(", ")) + "</b>. Üye olunca hesabına eklenir.</p>" : "") + kuponForm() +
      (SATIN ? '<div class="p-card hak-kart"><button class="p-row" data-satin-geri><span>Satın alımları geri yükle</span></button></div>' : "") + "</section>";
  }
  const HAFTA_HAK = 3;
  // Profilde "Hesap" grubu (yalnızca girişliyken): kupon, eşitleme. Çıkış, silme satırlarının üstünde kendi kartında (scrProfile)
  function hesapBolum() {
    if (!UYE) return "";
    const son = UYE.at ? new Date(UYE.at).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
    return '<section class="section"><h2 class="pr-baslik">Hesap</h2><div class="p-card pr-kupon">' + kuponSatiri(HAK) + "</div>" +
      '<div class="p-card pr-grup"><button class="p-row" data-uye-esitle><span>Cihazlarımı şimdi eşitle' + (son ? "<br><small>Son eşitleme: " + esc(son) + "</small>" : "") + "</span></button>" +
      (SATIN ? '<button class="p-row" data-satin-geri><span>Satın alımları geri yükle</span></button>' : "") + "</div></section>";
  }
  const girisDugmeleri = () => { const y = girisYollari(); return '<div class="uye-giris">' +
    (y.includes("apple") ? '<button class="uye-btn uye-apple" data-uye-giris="apple">' + appleLogo + "<span>Apple ile devam et</span></button>" : "") +
    (y.includes("google") ? '<button class="uye-btn uye-google" data-uye-giris="google">' + googleLogo + "<span>Google ile devam et</span></button>" : "") + "</div>"; };
  /* Tarayıcı penceresinde giriş: rastgele istek → sağlayıcının sayfası → sunucu dönüşü → belge istekle bir kez alınır */
  let GIRIS_BEK = null;
  /* Girişi başlatan eylem (çıkışlıyken panoda "Mankende gör" → üye ol ekranı): girişten sonra kaldığı yerden sürer.
     Aynı sekmede giriş sayfadan çıkıp döndüğü için oturum deposunda da tutulur. Uygulamada (NATIVE) giriş akışı değişmez. */
  let GIRIS_IS = null;
  function mankenSurdur(n, is) {
    n = n || 0;
    if (!AI.kb) return;
    if (!/^#\/ai(\?|$)/.test(routeNow())) { go("#/ai"); setTimeout(() => mankenSurdur(n + 1, is), 300); return; }
    const p = document.querySelector(".pano");
    if (p && mankenUrunleri(AI.kb, kbKaynak()).length >= 2) {   // pano çizildi ve ürünleri indi: panoya kaydırılır, görsel istenir
      const ust = (document.querySelector(".appbar") || {}).offsetHeight || 0;
      window.scrollTo(0, Math.max(0, p.getBoundingClientRect().top + window.scrollY - ust - 8));
      if (is === "kendinde") kendindeBasla(AI.kb); else mankenGoster(AI.kb);   // hangi düğmeye basıldıysa o sürer
      return;
    }
    if (n < 50) setTimeout(() => mankenSurdur(n + 1, is), 300);
  }
  const istekUret = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"[b & 63]).join(""); };
  const girisAdresi = (sg, istek, kaynak) => UYE_API + "/uye/basla/" + sg + "?istek=" + istek + "&k=" + kaynak;   // sağlayıcının sayfasına sunucu gönderir (api/uye.js uyeBasla)
  async function girisPencere(sg) {
    const istek = istekUret(32);
    track("login_start", { method: sg });
    if (NATIVE) {
      GIRIS_BEK = { istek, t: Date.now() }; save("ir-giris-bek", GIRIS_BEK);   // giriş sayfası açıkken telefon uygulamayı bellekten atabilir: yeniden açılınca giriş sürer
      try { await NP.Browser.open({ url: girisAdresi(sg, istek, "a") }); } catch (e) { GIRIS_BEK = null; girisBekSil(); toast("Giriş sayfası açılamadı."); return; }
    } else {
      /* Telefonda (iPhone Safari, Android tarayıcı) giriş aynı sekmede yapılır: ayrı sekmede Apple girişi "Giriş tamam" deyip
         siteye dönmüyordu (arka plandaki sekme yeniden yüklenince bekleyen giriş kayboluyor). Dönüşte kaldığı sayfaya geri gelinir. */
      const is = document.querySelector("#sheet .uyeol-s") ? GIRIS_IS : null;   // giriş, eylemin açtığı üye ol ekranından başladıysa
      const w = TELEFON ? null : window.open(girisAdresi(sg, istek, "w"), "dipbu-giris", "width=500,height=680");
      if (!w) { try { sessionStorage.setItem("ir-giris", istek); sessionStorage.setItem("ir-giris-yol", routeNow()); if (is) sessionStorage.setItem("ir-giris-is", is); else sessionStorage.removeItem("ir-giris-is"); } catch (e) {} location.href = girisAdresi(sg, istek, "y"); return; }
      GIRIS_BEK = { istek, t: Date.now(), w, is };
    }
    girisBekle();
  }
  const girisBekSil = () => { try { localStorage.removeItem("ir-giris-bek"); } catch (e) {} };
  function girisBekle() { clearInterval(girisPencere.t); girisPencere.t = setInterval(() => { if (!GIRIS_BEK) clearInterval(girisPencere.t); else girisSor(); }, 2000); }
  async function girisSor() {
    const B = GIRIS_BEK; if (!B || B.sor) return;
    if (Date.now() - B.t > 10 * 60e3) { GIRIS_BEK = null; girisBekSil(); if (B.donus) soft(); return; }
    B.sor = 1; let r = null;
    try { const x = await fetch(UYE_API + "/uye/donus/sonuc?istek=" + encodeURIComponent(B.istek)); r = await x.json(); } catch (e) {}
    B.sor = 0; if (GIRIS_BEK !== B || !r || !r.token) return;
    GIRIS_BEK = null; girisBekSil();
    try { if (B.w) B.w.close(); } catch (e) {}
    if (NATIVE && NP.Browser && NP.Browser.close) NP.Browser.close().catch(() => {});
    await uyeGiris(r.saglayici, r.token, r.ad || "", r.kod);
    if (B.don && B.don !== routeNow() && /^#\//.test(B.don)) go(B.don);   // aynı sekmede girişten sonra kaldığı sayfa
    if (B.donus && !UYE) soft();   // giriş olmadı: "Giriş yapılıyor…" yerine yine giriş düğmeleri
    if (UYE && (B.is === "ai" || B.is === "kendinde") && !NATIVE) mankenSurdur(0, B.is);
    if (UYE && /^urun:/.test(B.is || "") && !NATIVE) tekSurdur(B.is.slice(5));
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && GIRIS_BEK) girisSor(); });
  window.addEventListener("message", e => { if ((e.origin === API_ESKI || e.origin === new URL(API).origin) && e.data === "dipbu-giris") girisSor(); });
  if (NATIVE && NP.Browser && NP.Browser.addListener) try { NP.Browser.addListener("browserFinished", () => setTimeout(girisSor, 300)); } catch (e) {}
  // Sitede açılır pencere engellenince aynı sekmede gidip gelinir: dönüş dipbu.app/profil?giris=<istek>
  (() => { let g = ""; try { g = new URLSearchParams(location.search).get("giris") || ""; } catch (e) {}
    let k = ""; try { k = sessionStorage.getItem("ir-giris") || ""; sessionStorage.removeItem("ir-giris"); } catch (e) {}
    let don = ""; try { don = sessionStorage.getItem("ir-giris-yol") || ""; sessionStorage.removeItem("ir-giris-yol"); } catch (e) {}
    let is = ""; try { is = sessionStorage.getItem("ir-giris-is") || ""; sessionStorage.removeItem("ir-giris-is"); } catch (e) {}
    if (!NATIVE && g && g === k) {
      /* Girişin başladığı sayfa hemen açılır (adres çubuğu da), giriş arkada sürer; profilde başladıysa profil "Giriş yapılıyor…" gösterir.
         İstek alınamazsa 2 sn'de bir yeniden sorulur (girisPencere'deki gibi, en çok 10 dk). */
      GIRIS_BEK = { istek: g, t: Date.now(), don, is, donus: 1 };
      try { history.replaceState(null, "", /^#\//.test(don) && PATHS ? urlOf(don) : location.pathname); } catch (e) {}
      setTimeout(girisSor, 300);
      clearInterval(girisPencere.t); girisPencere.t = setInterval(() => { if (!GIRIS_BEK) clearInterval(girisPencere.t); else girisSor(); }, 2000);
    } })();
  if (NATIVE) { const b = load("ir-giris-bek", null); if (b && b.istek && !UYE && Date.now() - b.t < 10 * 60e3) { GIRIS_BEK = { istek: b.istek, t: b.t }; setTimeout(girisSor, 300); girisBekle(); } else if (b) girisBekSil(); }
  // Düğme: iPhone'da Apple uygulamanın kendisinde, diğer her yerde tarayıcı penceresinde
  function girisBaslat(sg) {
    if (sg === "apple" && IOS && NP.DipbuGiris) { appleGiris(); return; }
    girisPencere(sg);
  }
  /* Üye ol ekranı: ücretsiz haftalık Mankende gör hakkı yalnızca üyeye (uygulamada ve sitede). Üye olmayan ürünlere,
     favorilere ve fotoğraftan kombine (ücretsiz) bakar; Mankende gör'e basınca bu ekran açılır (Plus'ı ya da jetonu olan doğrudan kullanır). */
  const uyeOlGerek = () => !UYE && uyelikAcik() && !(HAK && (HAK.plus || HAK.jeton > 0 || HAK.hediye > 0));
  function uyeOlPencere(is) {
    const plus = is === "kendinde" || is === "plus" || /^urun:/.test(is || "");   // Kendinde gör'den gelindi: ücretsiz jeton orada geçmez, söz edilmez
    GIRIS_IS = is || null;
    openSheet('<div class="uyg-s uyeol-s"><img class="uyg-ikon" src="/assets/favicon.svg" alt="" width="56" height="56"><h2 id="sheet-t">' + (plus ? "Giriş yap" : "Üye ol, ücretsiz jetonunu al") + "</h2>" +
      (plus ? "<p>Dipbu Plus üyesi olduğun hesapla gir.</p>" : "<p>Her pazartesi " + HAFTA_HAK + " ücretsiz jeton (1 jeton = 1 Mankende gör).</p>") + girisDugmeleri() +
      '<button class="btn block ghost" data-close-sheet>Şimdi değil</button></div>');
    requestAnimationFrame(() => { const sh = document.querySelector("#sheet .sheet"); if (sh) { sh.tabIndex = -1; sh.focus(); } });   // ilk düğmede odak halkası olmasın
    track("signup_prompt", {});
  }
  // Girişin olmadığı uygulamada (Android): kalan haklar ve kod alanı (mağaza inceleme kodu da burada girilir)
  function kodBolum() {
    return '<section class="section" style="margin-top:18px">' + secHead("Kupon", "Kupon ya da hediye kodu") +
      hakBolum() + kuponForm() + "</section>";
  }
  // Kupon alanı (influencer kuponu ve mağaza inceleme kodu): herkes görür; üye olmayan kullanınca üye ol ekranı açılır
  /* Kutu sitede, iPhone'da ve Android'de profilde hep durur (Bahadır, 24 Aralık 2026; App Store 3.1.1 riski biliniyor, inceleme notunda yazılı).
     Bağlantıyla (dipbu.app/k/KOD) gelen kupon da aynı hesaba yazılır; bir hesapta tek influencer kuponu olur, iki yoldan iki kez sayılmaz. */
  const kuponForm = () => '<details class="davet-d"><summary>Dipbu kuponun var mı?</summary><form class="davet-f" data-davet-form><label for="davet-k">Jeton ya da Plus kazandırır; mağazada geçmez.</label><div><input id="davet-k" name="kod" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Kupon"><button class="btn line">Kullan</button></div></form></details>';
  // Girişsiz kupon: inceleme kodu hemen Plus açar; influencer kuponu saklanır ve üye ol ekranı açılır (üye olunca hesaba eklenir)
  async function kodGirissiz(kod) {
    const r = await hakCagir("POST", "/davet", { kod });
    if (r && (r.plus || r.sinirsiz) && r.durum) { hakKaydet(r.durum); toast(kodSonuc(r)); soft(); return; }
    if (r && r.giris) {
      if (uyelikAcik()) { const v = load("ir-davet", ""); save(v && v !== kod ? "ir-davet2" : "ir-davet", kod); soft(); uyeOlPencere(); }   // bağlantıyla gelen influencer kuponu, sonra yazılan hediye koduyla silinmez
      else toast("Kupon için üye olmalısın.");
      return;
    }
    toast((r && r.hata) || "Kupon şu an denenemedi. Biraz sonra yeniden dene.");
  }
  // Açılışta ve uygulamaya/sekmeye dönünce hesaptaki güncel hâl alınır
  if (UYE && UYE.oturum) setTimeout(() => { esitle(true); sohbetEsitle(); }, 1500);
  document.addEventListener("visibilitychange", () => { if (!UYE) return;   // dönünce al; ayrılırken bekleyen değişiklik varsa hemen yaz
    if (document.visibilityState === "visible" ? Date.now() - sbSon > 20e3 : sohbetler().some(s => s.y) || (sohbetEs().sil || []).length) sohbetEsitle(); });
  window.addEventListener("online", () => sohbetZamanla(500));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && UYE && Date.now() - (UYE.at || 0) > 60e3) esitle(true); });
  esKanca = k => { if (k === "ir-sohbet" && !sbUyguluyor) sohbetZamanla(); if (UYE && ES_ANAHTAR[k] && !esUyguluyor) esitleZamanla(); };
  if (window.DIPBU_TEST) window.DIPBU_TEST.uyeGir = sg => girisBaslat(sg);
  if (window.DIPBU_TEST) window.DIPBU_TEST.bil = { cek: bilCek, kayit: bilKayit, durum: () => BIL, push: () => pushSt, pidOf, urun: id => urunId(id) };
  if (window.DIPBU_TEST) window.DIPBU_TEST.uye = { giris: uyeGiris, esitle, birlestir, durum: () => UYE };
  /* ===== Haklar: Mankende gör ve fotoğraf hakları, Dipbu Plus, jeton, davet kodu ve ölçüm (sunucu: api/hak.js) =====
     Uygulama ücretsiz; yalnızca görsel başına yapay zekâ maliyeti çıkaran Mankende gör sayılır (üyeye haftada 3). Fotoğraf
     özellikleri (görselden ürün + fotoğraftan kombin) ücretsiz; sunucuda görünmeyen günlük adil kullanım sınırı var. Sayılar sunucuda tutulur, burada son bilinen durum
     gösterilir. Ödeme ekranı uzaktan açılıp kapanır (yönetim sayfası); kapalıyken limitte yalnızca yenilenme günü yazar.
     Satın alma (Apple / Google Play) uygulamanın DipbuSatin eklentisiyle yapılır, sunucu mağazadan doğrular. */
  const HAK_API = API + "/hak";
  let HAK = load("ir-hak", null); if (HAK && HAK.uye && !UYE) HAK = null;   // çıkış yapılmış: hesabın jetonu gösterilmez. { plus, plusBitis, odeme, jeton, hediye, kod, davet, manken: { kalan, sinir, ek, yenilenme }, foto: {...}, at }
  /* Hesabın jetonu yalnızca girişliyken gösterilir: çıkış yapan cihaz sunucuda hesaba bağlı kalır (çıkış-giriş ile jeton
     çoğalmasın diye), ama arayüz girişsiz hâle döner. Girişsiz cihazın kendi satın aldığı jeton ya da Plus görünür. */
  const hakKaydet = d => { if (!d || !d.manken || !d.foto) return; if (!UYE && d.uye) { HAK = null; try { localStorage.removeItem("ir-hak"); } catch (e) {} aiHakYenile(); return; }
    HAK = Object.assign({}, d, { at: Date.now() }); save("ir-hak", HAK); aiHakYenile(); };
  /* Jeton: Mankende gör'ün tek birimi (1 jeton = 1 görsel). Bakiye = haftalık hediye (üyeye 3, Pazartesi yenilenir) ya da
     Plus'ın aylık 100'ü + eski davet hediyesi + satın alınan jeton. Arayüzde "hak" yazmaz; yalnızca jeton sayısı. */
  const jetonSay = H => H && H.manken && typeof H.manken.kalan === "number" ? Math.max(0, H.manken.kalan) : 0;
  const jetonYaz = H => H && H.sinirsiz ? "Sınırsız" : String(jetonSay(H));   // deneme hesabı
  const jetonYenileme = H => !H ? "" : H.sinirsiz ? "Deneme hesabı" : H.plus ? "Her ay " + ((H.manken && H.manken.sinir) || 100) + " jeton" : H.uye || UYE ? "Her pazartesi " + HAFTA_HAK + " ücretsiz jeton" : "";
  /* Jeton ekranındaki tek küçük kaynak satırı (başka yerde ayrım yok): "100 jeton 14 Ocak'ta yenilenir · 12 jeton kalıcı",
     Plus değilse "3 ücretsiz jeton pazartesi yenilenir · 12 jeton kalıcı". Kalıcı: satın alınan ve hediye jeton (süresi dolmaz). */
  const AY_EK = ["'ta", "'ta", "'ta", "'da", "'ta", "'da", "'da", "'ta", "'de", "'de", "'da", "'ta"];
  const tarihEkli = t => { const d = new Date(t); return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) + AY_EK[d.getMonth()]; };
  function jetonKaynak(H) {
    if (!H || !H.manken || H.sinirsiz) return "";
    const kal = Math.max(0, H.manken.ek || 0), ilk = H.plus ? ((H.manken.sinir || 100) + " jeton " + (H.manken.yenilenme ? tarihEkli(H.manken.yenilenme) + " " : "") + "yenilenir") : UYE || H.uye ? "Her pazartesi " + HAFTA_HAK + " ücretsiz jeton" : uyelikAcik() ? "Üye olunca her pazartesi " + HAFTA_HAK + " ücretsiz jeton" : "";
    return [ilk, kal ? kal + " jetonun süresi dolmaz" : ""].filter(Boolean).join(" · ");
  }
  // Sayfaların üstündeki jeton (profil düğmesinin yanında): üyeye ya da jetonu olana; dokununca jeton penceresi
  // Jeton sayacı (simge + sayı): Dipbu AI ekranının üstünde ve Mankende gör düğmesinin yanında; dokununca jeton ekranı
  const jetonPill = herkes => { const H = HAK && HAK.manken ? HAK : null;
    if (!H || (!UYE && !H.uye && !H.plus && !jetonSay(H))) return "";
    return '<button class="jt-pill" data-jeton aria-label="' + jetonYaz(H) + ' jeton">' + I.spark + "<b>" + (H.sinirsiz ? "∞" : jetonSay(H)) + "</b></button>"; };
  /* Dipbu AI sayfasının üstünde jeton satırı; üye değilse üye ol daveti. Fotoğraftan kombin ücretsiz olduğu için sayılmaz.
     Jeton değişince satır yerinde yenilenir (yazılan mesaj silinmez). */
  function aiHakHtml() {
    const H = HAK && HAK.manken ? HAK : null;
    if (UYE || (H && (H.uye || H.plus || jetonSay(H)))) return "";
    return uyelikAcik() ? '<button class="ai-hak" data-uye-ol>' + I.spark + "<span>Üye ol: haftada " + HAFTA_HAK + " kombini mankende ücretsiz gör</span></button>" : "";
  }

  /* ===== Jeton ekranı (alttan açılan tek sayfa; ayrı jeton sayfası yok) =====
     Yukarıdan aşağı: bakiye · Dipbu Plus (üyeyse durumu) · ek jeton · geri yükleme ve koşullar · kupon. Satın alma yalnızca
     uygulamada (App Store / Google Play) ve sunucudaki ödeme anahtarı açıkken; sitede "Uygulamadan satın al". Anahtar kapalıyken
     yalnızca bakiye ve yenilenme. Jeton bitince Mankende gör bu ekranı açar; satın alma bitince görsel kendiliğinden üretilir. */
  let JETON_SONRA = null, PLUS_SEC = "plus_yillik";
  /* Üyenin paketleri: sahip olduğu "Mevcut paket", altında öteki pakete geçiş. Geçiş ve bitiş günü mağazadan okunur (ABONE); okunamazsa yazılmaz.
     Hediye ya da kodla açılan Plus'ta paket yoktur. Mevcut paketin fiyatı yazılmaz: eski aboneler eski fiyattan ödüyor olabilir. */
  const PAKET_AD = { plus_aylik: "Aylık", plus_yillik: "Yıllık" };
  let ABONE = null;   // { urun, sonraki, yenilenir, bitis }: bu telefondaki mağaza hesabının aboneliği
  function paketHtml(H, degisir, yer) {
    const u = H.plusUrun; if (!PAKET_AD[u]) return "";
    const o = u === "plus_yillik" ? "plus_aylik" : "plus_yillik", A = degisir && ABONE && ABONE.urun === u ? ABONE : {}, gecis = A.sonraki === o && A.bitis > Date.now(), biter = A.yenilenir === false && A.bitis > Date.now();
    const satir = (ad, alt, sag, cls) => '<div class="jt-sec' + cls + '"><span><b>' + ad + "</b>" + (alt ? "<small>" + alt + "</small>" : "") + "</span>" + (sag ? "<b>" + sag + "</b>" : "") + "</div>";
    return '<div class="jt-secler">' + satir(PAKET_AD[u], "Mevcut paket" + (biter ? " · " + esc(tarihEkli(A.bitis)) + " bitiyor" : ""), "", " on") +
      (degisir ? satir(PAKET_AD[o], gecis ? esc(tarihEkli(A.bitis)) + " bu pakete geçeceksin" : [indirimNot(o), o === "plus_yillik" ? yillikNot() : ""].filter(Boolean).join(" · "), fiyatHtml(o), "") : "") + "</div>" +
      (degisir ? (gecis ? "" : '<button class="btn line block" data-plus-degis="' + o + '">' + PAKET_AD[o] + " pakete geç</button>")
        : SATIN && yer !== PLATFORM ? "<p>Paketini " + (yer === "android" ? "Google Play'den" : "App Store'dan") + " aldın, değişikliği oradan yapabilirsin.</p>" : "");
  }
  const aboneUrl = yer => (yer || PLATFORM) === "android" ? "https://play.google.com/store/account/subscriptions?package=app.dipbu" : "https://apps.apple.com/account/subscriptions";
  // Ön bilgilendirme (Mesafeli Sözleşmeler Yönetmeliği m.5 ve m.15/1-ğ): satın almadan önce, aynı ekranda
  const SATIS_NOT = "Fiyatlara vergiler dahildir. Ek jeton hesabına anında yüklenir, bu yüzden ek jetonda cayma hakkı yoktur. ";
  function jetonHtml(o) {
    o = o || {};
    const H = HAK && HAK.manken ? HAK : null, plus = !!(H && H.plus), acik = !!((H && H.odeme) || o.odeme), uyg = !!SATIN;
    const yakinda = acik && !NATIVE && magazaYok();   // sitede mağaza adresi yokken "Uygulamadan satın al" çıkmaz: fiyat listesi yerine tek satır
    const fy = fiyatHtml, not = (u, ...l) => [indirimNot(u), ...l].filter(Boolean).join(" · ");
    let h = '<div class="jt-s">' + (o.bitti ? '<p class="jt-bitti" role="status">' + esc(o.mesaj || (plus ? "Jetonun bitti." + (H.manken && H.manken.yenilenme ? " 100 jeton " + tarihEkli(H.manken.yenilenme) + " yenilenecek." : "") : "Jetonun bitti." + (UYE || (H && H.uye) ? " Pazartesi " + HAFTA_HAK + " jeton yenilenecek." : ""))) + "</p>" : "") +
      '<div class="jt-bak"><h2 id="sheet-t">' + I.spark + "<span>" + esc(jetonYaz(H)) + " jeton</span></h2>" +
      (H && H.sinirsiz ? "<p>Deneme hesabı: jeton düşmez.</p>" : jetonKaynak(H) ? '<p class="jt-kaynak">' + esc(jetonKaynak(H)) + "</p>" : "") + "</div>" +
      '<p class="jt-ne">1 jeton = 1 Mankende gör' + (plus ? ", Kendinde gör " + KENDINDE_JETON + " jeton" : "") + "</p>";
    if (plus) {
      const yer = H.plusYer === "ios" || H.plusYer === "android" ? H.plusYer : PLATFORM;
      h += '<div class="jt-plus uye"><b>Dipbu Plus üyesisin</b>' + paketHtml(H, uyg && acik && yer === PLATFORM, yer) +
        (uyg ? '<a class="jt-link" href="' + aboneUrl(yer) + '" target="_blank" rel="noopener">Aboneliği yönet</a>' : "") + "</div>";
    } else if (acik && !yakinda) {
      const sec = (u, ad, alt) => '<button class="jt-sec' + (PLUS_SEC === u ? " on" : "") + '" data-plus-sec="' + u + '" aria-pressed="' + (PLUS_SEC === u) + '"><span><b>' + ad + "</b>" + (alt ? "<small>" + alt + "</small>" : "") + "</span><b>" + fy(u) + "</b></button>";
      h += '<div class="jt-plus"><h3>Dipbu Plus</h3><p>Her ay 100 jeton, Kendinde gör (' + KENDINDE_JETON + ' jeton), marka ve beden fiyat alarmı</p>' +
        '<div class="jt-secler">' + sec("plus_yillik", "Yıllık", not("plus_yillik", yillikNot())) + sec("plus_aylik", "Aylık", not("plus_aylik")) + "</div>" +
        (uyg ? '<button class="btn accent block" data-plus-al>Plus\'a geç</button>' : '<button class="btn line block" data-uyg-al>Uygulamadan satın al</button>') + "</div>";
    }
    if (yakinda) h += '<p class="jt-not">Satın alma, uygulama yayınlanınca açılacak.</p>';   // kupon profilde (20 Aralık 2026)
    else if (acik) {
      const pk = (u, n, not) => uyg ? '<button class="jt-pk" data-satin="' + u + '"><span><b>' + n + " jeton</b>" + (not ? "<small>" + not + "</small>" : "") + "</span><b>" + fy(u) + "</b></button>"
        : '<div class="jt-pk"><span><b>' + n + " jeton</b>" + (not ? "<small>" + not + "</small>" : "") + "</span><b>" + fy(u) + "</b></div>";
      h += '<h3 class="jt-h">Ek jeton al</h3><div class="jt-pkler">' + pk("jeton_20", 20, not("jeton_20")) + pk("jeton_40", 40, not("jeton_40", jetonNot("jeton_40", 40))) +
        pk("jeton_60", 60, not("jeton_60", !plus && fiyatYazi("plus_aylik") ? "Plus ile " + esc(fiyatYazi("plus_aylik")) + "'ye 100 jeton" : jetonNot("jeton_60", 60))) + "</div>" +
        (uyg ? "" : '<button class="btn line block" data-uyg-al>Uygulamadan satın al</button>');
      if (uyg) h += '<button class="hak-geri" data-satin-geri>Satın alımları geri yükle</button>';
      h += '<p class="note">' + SATIS_NOT + (uyg ? "Dipbu Plus her dönemin sonunda kendiliğinden yenilenir; " + (PLATFORM === "android" ? "Google Play" : "App Store") + " hesap ayarlarından istediğin zaman iptal edebilirsin. Ücret, onayladığında " + (PLATFORM === "android" ? "Google Play" : "App Store") + " hesabından alınır. " : "Uygulamadan alınır, aynı hesapla sitede de geçerlidir. ") +
        '<a href="#/kosullar">Kullanım koşulları</a> · <a href="#/gizlilik">Gizlilik</a></p>';
    }
    return h + '<button class="btn block ghost" data-close-sheet>Kapat</button></div>';
  }
  // "Kupon gir" satırı (açılınca alan): influencer kuponu ve hediye kodları
  const kuponSatiri = H => UYE || (H && H.uye) ? '<details class="jt-kupon"' + (load("ir-davet", "") ? " open" : "") + '><summary>Dipbu kuponu gir' + (H && H.kod ? " <small>Kuponun: " + esc(H.kod) + "</small>" : "") + "</summary>" +
    '<form class="davet-f" data-davet-form><label for="davet-k" class="sr">Kupon ya da hediye kodu</label><div><input id="davet-k" name="kod" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Kupon ya da hediye kodu" value="' + esc(load("ir-davet", "")) + '"><button class="btn line">Kullan</button></div></form></details>' : "";
  function jetonPencere(o) {
    o = o || {};
    const H = HAK && HAK.manken ? HAK : null;
    if (!H && !UYE && uyelikAcik()) { uyeOlPencere(); return; }
    const acik = !!((H && H.odeme) || o.odeme);
    if (SATIN && acik) { satinFiyatlar(); if (H && H.plusUrun) aboneOku().then(jetonCiz); }
    JETON_SONRA = o.sonra || null; jetonPencere.o = o;
    openSheet(jetonHtml(o));
    if (!NATIVE && acik && !window.DIPBU_UYGULAMA) uygLinkler(jetonCiz);   // mağaza adresleri gelince satın alma bölümü yeniden çizilir
    requestAnimationFrame(() => { const sh = document.querySelector("#sheet .sheet"); if (sh) { sh.tabIndex = -1; sh.focus(); } });   // ilk düğmede odak halkası olmasın
    if (o.bitti && acik) hakTeklifGoruldu({ teklif: 1, tur: "manken" });
    track("jeton_pencere", { bitti: o.bitti ? 1 : 0 });
  }
  // Açık jeton ekranını yerinde yenile (fiyatlar mağazadan gelince, bakiye değişince)
  const jetonCiz = () => { const sh = document.querySelector("#sheet .sheet"); if (sh && sh.querySelector(".jt-s")) sh.innerHTML = '<div class="sheet-grab"></div>' + jetonHtml(jetonPencere.o); };
  function aiHakYenile() { const el = document.querySelector(".ai-hak"); if (el) el.outerHTML = aiHakHtml() || "<span hidden class=\"ai-hak\"></span>"; document.querySelectorAll(".jt-pill").forEach(p => { const y = jetonPill(!!p.closest(".pano-mnk")); if (y) p.outerHTML = y; else p.remove(); }); document.querySelectorAll("[data-av-kendinde]").forEach(b => { b.outerHTML = kendindeDugme(); }); document.querySelectorAll("[data-av-urun] .jt-1").forEach(b => { b.textContent = tekFiyat(); }); }
  async function hakCagir(yontem, yol, govde) {
    if (typeof fetch !== "function") return { hata: "Bağlantı kurulamadı.", ag: true };
    let r; try { r = await fetch(HAK_API + yol, { method: yontem, headers: apiBaslik(), body: govde ? JSON.stringify(govde) : undefined, keepalive: yol === "/olay" }); }
    catch (e) { return { hata: "Bağlantı kurulamadı. İnternetini denetleyip yeniden dene.", ag: true }; }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j) return Object.assign({ hata: (j && j.hata) || "Şu an bağlanılamadı. Biraz sonra yeniden dene." }, j && j.giris ? { giris: true } : {}, j && j.baska ? { baska: true, hesap: j.hesap } : {}, r.status >= 500 || !j ? { ag: true } : {});
    return j;
  }
  // Kalan hakları sunucudan al (profil açılınca, giriş ve çıkışta); son bir dakikada alındıysa yeniden sorulmaz
  let hakSorgu = null, hakKim = null;   // hakKim: sorgu kimin için gitti; o arada giriş, çıkış ya da hesap değişimi olduysa cevap başkasınındır, yazılmaz
  function hakDurum(zorla) {
    if (hakSorgu && hakKim === UYE) return hakSorgu;
    if (!zorla && HAK && Date.now() - (HAK.at || 0) < 60e3) return Promise.resolve(HAK);
    const once = JSON.stringify(Object.assign({}, HAK || {}, { at: 0 }));
    const kim = hakKim = UYE, s = hakSorgu = hakCagir("GET", "/durum").then(j => {
      if (hakSorgu === s) hakSorgu = null;
      if (UYE !== kim) return j;
      if (j && !j.hata) { hakKaydet(j); if (JSON.stringify(Object.assign({}, HAK, { at: 0 })) !== once) { pushSync(); if (routeNow().indexOf("#/profil") === 0 && !document.querySelector("#sheet.open")) soft(); } }
      return j;
    });
    return s;
  }
  // Ölçüm: Dipbu'nun kendi sayacı (reklam ya da üçüncü taraf yok). Sitede yalnızca kullanım istatistiğine izin verildiyse.
  const olcumIzin = () => NATIVE || load("ir-consent", null) === "yes";
  function hakOlay(ad, ek) { if (!olcumIzin()) return; hakCagir("POST", "/olay", Object.assign({ ad }, ek || {})).catch(() => {}); }
  const gunTR = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  // Günde bir "geldi" işareti: 7. gün geri dönüşü ölçmek için
  function hakAktif() { if (!olcumIzin() || load("ir-aktif", "") === gunTR()) return; save("ir-aktif", gunTR()); hakOlay("aktif"); }
  if (!/jsdom/i.test(navigator.userAgent || "")) {
    setTimeout(() => { hakAktif(); if (UYE || HAK) hakDurum(); satinBekleyenler(); }, 4000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") hakAktif(); });
  }
  // Limite takılınca: kalan sıfır yazılır (sunucu zaten kaydetti)
  function hakLimitOldu(L) { track("limit", { tur: L.tur }); if (HAK && HAK[L.tur]) { HAK[L.tur].kalan = 0; if (L.odeme !== undefined) HAK.odeme = !!L.odeme; save("ir-hak", HAK); } }
  // "Kalan jeton: 2." — görselin altında, sakin bir satır (fotoğraf ücretsiz: yazılmaz)
  function hakKalanHtml(tur) {
    const x = HAK && HAK[tur]; if (tur !== "manken" || !x || typeof x.kalan !== "number") return "";
    if (HAK.sinirsiz) return '<p class="note hak-kalan">Deneme hesabı: sınırsız jeton.</p>';
    const m = "Kalan jeton: " + x.kalan + "." + (!x.kalan && !HAK.plus && (UYE || HAK.uye) ? " Pazartesi " + HAFTA_HAK + " ücretsiz jeton gelir." : "");
    return '<p class="note hak-kalan">' + esc(m) + "</p>";
  }
  /* Limit ekranı. Ödeme anahtarı kapalıyken (teklif yok) yalnızca ne zaman yenileneceği; açıkken Dipbu Plus ve
     (Mankende gör'de) 20 jeton. Fiyatlar mağazadan (App Store / Google Play) okunur. */
  const SATIN = NATIVE ? (NP.DipbuSatin || null) : null;
  const PLATFORM = NATIVE && window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : "web";
  /* Android'de klavye açılınca sayfa kısalır, alttaki çubuklar klavyenin üstüne çıkıp yazılan kutuyu örterdi. iPhone'daki gibi klavye açıkken görünmezler
     (html.klavye, style.css). Ekran dönünce ölçü baştan alınır. */
  if (PLATFORM === "android") {
    let en = innerWidth, boy = innerHeight;
    addEventListener("resize", () => {
      if (innerWidth !== en) { en = innerWidth; boy = innerHeight; } else boy = Math.max(boy, innerHeight);
      const ac = innerHeight < boy - 150, kok = document.documentElement; if (ac === kok.classList.contains("klavye")) return;
      kok.classList.toggle("klavye", ac);
      if (ac) requestAnimationFrame(() => { const e = document.activeElement, k = e && e.closest && e.closest("label"); if (e && /^(INPUT|TEXTAREA)$/.test(e.tagName)) ((k && k.querySelector(".fld-err:not([hidden])")) || e).scrollIntoView({ block: "nearest" }); });      // hata yazısı varsa o da görünür
    });
  }
  /* iPhone'da klavye açılınca sayfa kısalmaz, görünen alan aşağı kayar: üstte duran başlık saatin altına giriyordu. Klavye açıkken o kadar aşağı alınır. */
  if (PLATFORM === "ios" && window.visualViewport) {
    const V = window.visualViewport, kok = document.documentElement; let son = 0, sira = 0;
    const bak = () => { sira = 0; const a = document.activeElement, y = a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && V.scale < 1.02 ? Math.max(0, Math.round(V.offsetTop)) : 0;
      if (y === son) return; son = y; kok.classList.toggle("kaymis", y > 0); kok.style.setProperty("--kay", y + "px"); };
    const iste = () => { if (!sira) sira = requestAnimationFrame(bak); };
    V.addEventListener("resize", iste); V.addEventListener("scroll", iste); addEventListener("scroll", iste, { passive: true });
    document.addEventListener("focusin", iste); document.addEventListener("focusout", () => setTimeout(iste, 50));
  }
  /* Fiyatlar. Uygulamada YALNIZCA mağazanın (App Store / Google Play) verdiği fiyat yazılır: çekilen tutar odur; gelene kadar "…" görünür.
     Sitede yönetimden girilip yürürlüğe giren fiyat (HAK.fiyat). İndirim (üstü çizili fiyat, yüzde, tarih) yalnızca sunucudaki indirimli
     fiyat ekrandaki fiyatla aynıysa gösterilir; yıllık ve jeton karşılaştırmaları ekrandaki fiyatlardan hesaplanır. */
  const FIYAT_ILK = { plus_aylik: 99.99, plus_yillik: 699.99, jeton_20: 49.99, jeton_40: 89.99, jeton_60: 119.99 }, FIYAT_MAGAZA = {};
  const tlYazi = n => n.toLocaleString("tr-TR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " TL";
  const fiyatKayit = u => (HAK && HAK.fiyat && HAK.fiyat[u]) || { fiyat: FIYAT_ILK[u] };
  const fiyatYazi = u => SATIN ? FIYAT_MAGAZA[u] || "" : tlYazi(fiyatKayit(u).fiyat);
  // "99,99 TL", "₺1.299", "TRY 1,299.00" → sayı; okunamazsa 0
  function fiyatSayi(m) {
    m = String(m || "").replace(/[^\d.,]/g, ""); const k = /^(.*?)[.,](\d{1,2})$/.exec(m), t = (k ? k[1] : m).replace(/[.,]/g, "");
    return t ? +(t + "." + (k ? k[2] : "0")) : 0;
  }
  const fiyatTL = u => /TL|₺|TRY/i.test(fiyatYazi(u));
  const indirimi = u => { const k = fiyatKayit(u); return k.eski > k.fiyat && k.bitis > Date.now() && fiyatTL(u) && Math.abs(fiyatSayi(fiyatYazi(u)) - k.fiyat) < .005 ? k : null; };
  const fiyatHtml = u => { const k = indirimi(u); return (k ? '<s aria-label="Önceki fiyat ' + tlYazi(k.eski) + '">' + tlYazi(k.eski) + "</s> " : "") + esc(fiyatYazi(u) || "…"); };
  const indirimNot = u => { const k = indirimi(u), g = t => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
    return k ? "%" + Math.floor((1 - k.fiyat / k.eski) * 100 + 1e-9) + " indirim, " + g(k.bas) + " – " + g(k.bitis) : ""; };
  const ucuzluk = (a, b) => a > 0 && b > 0 ? Math.floor((1 - a / b) * 100 + 1e-9) : 0;
  function yillikNot() {
    const y = fiyatSayi(fiyatYazi("plus_yillik")), a = fiyatSayi(fiyatYazi("plus_aylik")), n = ucuzluk(y, 12 * a);
    return y ? [fiyatTL("plus_yillik") ? "aylık " + tlYazi(Math.ceil(y / 12 * 100 - 1e-6) / 100) : "", n > 0 ? "%" + n + " daha ucuz" : ""].filter(Boolean).join(" · ") : "";
  }
  const jetonNot = (u, n) => { const x = ucuzluk(fiyatSayi(fiyatYazi(u)) / n, fiyatSayi(fiyatYazi("jeton_20")) / 20); return x > 0 ? "jetonu %" + x + " daha ucuz" : ""; };
  // Her ekran açılışında mağazaya yeniden sorulur: yönetimden değişen fiyat, uygulama kapatılıp açılmadan da görünsün (gelene kadar son bilinen fiyat durur)
  let fiyatSorgu = null;
  function satinFiyatlar() {
    if (!SATIN) return Promise.resolve();
    return fiyatSorgu || (fiyatSorgu = Promise.resolve().then(() => SATIN.urunler({ urunler: Object.keys(FIYAT_ILK) })).then(r => {
      const l = ((r && r.urunler) || []).filter(u => FIYAT_ILK[u.urun] && u.fiyat), yeni = l.filter(u => FIYAT_MAGAZA[u.urun] !== u.fiyat); yeni.forEach(u => { FIYAT_MAGAZA[u.urun] = u.fiyat; });
      fiyatSorgu = null;
      if (yeni.length) { jetonCiz(); document.querySelectorAll(".hak-limit [data-satin] b").forEach(b => { b.innerHTML = fiyatHtml(b.closest("[data-satin]").dataset.satin); }); }
    }).catch(() => { fiyatSorgu = null; }));
  }
  function hakLimitHtml(L, sayfa) {
    L = L || {}; const T = L.teklif, kapat = sayfa ? '<button class="btn block ghost" data-close-sheet>Kapat</button>' : '<div class="kmb-dug"><button class="btn line" data-back="#/ai">Geri dön</button></div>';
    let h = '<div class="hak-limit" role="status"><p class="hak-l-b">' + esc(L.hata || "Jetonun bitti. Pazartesi yenilenir.") + "</p>" +
      '<p class="hak-l-a">Arama ve kombin kurmak ücretsiz.</p>' + (L.uyeOl && !UYE && uyelikAcik() ? girisDugmeleri() : "");
    if (!T || (!T.plus && !T.jeton)) return h + "</div>" + kapat;
    if (SATIN) satinFiyatlar();
    const dug = (urun, ad, cls) => '<button class="btn ' + cls + '" data-satin="' + urun + '"><span>' + ad + "</span><b>" + fiyatHtml(urun) + "</b></button>";
    if (T.plus) h += '<div class="hak-plus"><h3>Dipbu Plus</h3><ul><li>Her ay 100 jeton</li><li>Kendinde gör: ürünü ya da kombini kendi avatarında gör (' + KENDINDE_JETON + ' jeton)</li><li>Özel alarm: seçtiğin markada bedenin dip fiyata inince haber</li></ul>' +
      (SATIN ? '<div class="hak-fiyat">' + dug("plus_aylik", "Aylık", "accent") + dug("plus_yillik", "Yıllık", "line") + "</div>" : "") + "</div>";
    if (T.jeton && SATIN) h += '<div class="hak-jeton"><div class="jt-pkler">' + (Array.isArray(T.jeton) ? T.jeton : [T.jeton]).map((p, i, a) => dug(p.urun, p.adet + " jeton", i === a.length - 1 ? "accent" : "line")).join("") + '</div><p class="note">1 jeton = 1 Mankende gör. Tek seferlik; süresi dolmaz.</p></div>';
    if (!SATIN) h += '<p class="note">Uygulamadan alınır, aynı hesapla sitede de geçerlidir.</p>';
    else h += '<button class="hak-geri" data-satin-geri>Satın alımları geri yükle</button>' +
      '<p class="note">' + SATIS_NOT + (!UYE && uyelikAcik() ? "Giriş yaparsan satın aldıkların bütün cihazlarında geçerli olur. " : "") +
      "Abonelik her dönemin sonunda kendiliğinden yenilenir; " + (PLATFORM === "android" ? "Google Play" : "App Store") + ' hesap ayarlarından istediğin zaman iptal edebilirsin. <a href="#/kosullar">Kullanım koşulları</a> · <a href="#/gizlilik">Gizlilik</a></p>';
    return h + "</div>" + kapat;
  }
  // Ödeme ekranı gösterildi (ölçüm; aynı ekran için bir kez)
  function hakTeklifGoruldu(L) { if (!L || !L.teklif || L.gorundu) return; L.gorundu = 1; hakOlay("odeme_ekrani", { deger: L.tur === "manken" ? 1 : 2 }); }
  let satinSuruyor = 0, satinKalan = false;   // satinKalan: ödemesi alındı ama sunucuya yazılamadı; internet gelince ve uygulamaya dönünce yeniden denenir
  async function satinAl(urun) {
    if (!SATIN) { toast("Satın alma Dipbu uygulamasında yapılır."); return; }
    if (Date.now() - satinSuruyor < 20e3) return; satinSuruyor = Date.now();   // çift dokunuş iki satın alma penceresi açmasın; mağaza yanıt vermezse 20 saniye sonra yine denenir
    try { await satinAlis(urun); } finally { satinSuruyor = 0; }
  }
  async function satinAlis(urun) {
    if (!FIYAT_MAGAZA[urun]) { await satinFiyatlar(); if (!FIYAT_MAGAZA[urun]) { toast("Fiyat mağazadan alınamadı. Biraz sonra yeniden dene."); return; } }   // fiyatı görünmeyen ürün satılmaz
    // Bu telefondaki mağaza hesabının zaten aboneliği varsa mağaza yeniden satmaz ("Bu öğeye abonesiniz"): var olan abonelik bu Dipbu hesabında açılır
    if (/^plus/.test(urun) && !(HAK && HAK.plus)) { const l = await sahipOku(); if (l && l.length) { await satinEsle(l, "Dipbu Plus açıldı."); return; } }
    // Dipbu'ya ulaşılamıyorsa (ağ süzgeci, kesinti) ödeme başlatılmaz: alınan para hesaba yazılamazdı
    const d = await Promise.race([hakCagir("GET", "/durum"), new Promise(r => setTimeout(r, 8000)).then(() => ({ ag: true }))]); if (d && d.ag) { toast("Şu an bağlanılamadı, ödeme alınmadı. Biraz sonra yeniden dene."); return; }
    let r; try { r = await SATIN.satinAl({ urun }); }
    catch (e) { const m = String((e && e.message) || e); toast(/iptal|cancel/i.test(m) ? "Satın alma yapılmadı." : "Satın alma tamamlanamadı. Biraz sonra yeniden dene."); return; }
    if (!r || !(r.islem || r.belirtec)) { if (r && r.bekliyor) toast("Satın alma onay bekliyor. Onaylanınca " + (/^plus/.test(urun) ? "Dipbu Plus açılacak." : "jetonun eklenecek.")); return; }
    await satinBildir(Object.assign({ urun }, r), true);
  }
  // Mağazanın verdiği işlem Dipbu'ya bildirilir; sunucu mağazadan doğrulayıp hakkı yazar, sonra işlem kapatılır
  const satinSurer = new Set();   // aynı işlem aynı anda iki yerden bildirilmez (açılış denetimi ve sonradan gelen onay)
  async function satinBildir(x, sesli) {
    const no = x.belirtec || x.islem; if (satinSurer.has(no)) return false;
    satinSurer.add(no); try { return await satinYaz(x, sesli); } finally { satinSurer.delete(no); }
  }
  async function satinYaz(x, sesli) {
    const s = await hakCagir("POST", "/satin", { platform: PLATFORM, urun: x.urun, islem: x.islem, belirtec: x.belirtec });
    if (s.hata) { if (s.ag) satinKalan = true; if (sesli) toast(s.ag ? "Ödemen alındı ama bağlantı koptu. İnternet gelince kendiliğinden eklenecek." : s.hata); return false; }
    try { await SATIN.bitir({ islem: x.islem, belirtec: x.belirtec, urun: x.urun }); } catch (e) {}
    hakKaydet(s.durum); pushSync();
    if (sesli && hesaptaKaldi(s.durum)) { JETON_SONRA = null; closeSheet(); return true; }
    if (sesli) { const sonra = JETON_SONRA; JETON_SONRA = null; closeSheet(); toast(satinOldu(x.urun)); soft();
      if (sonra) setTimeout(sonra, 400); }
    return true;
  }
  // Çıkış yapmış cihaz sunucuda hesaba bağlı kalır: alım hesaba yazılır, girişsiz ekranda görünmez. Nerede olduğu söylenir
  function hesaptaKaldi(d) { if (UYE || !d || !d.uye) return false; toast("Satın alımın Dipbu hesabına yazıldı. Görmek için giriş yap."); return true; }
  // Açılışta: ödemesi alınmış ama Dipbu'ya bildirilememiş satın almalar (uygulama kapandı, bağlantı koptu…)
  async function satinBekleyenler(haber) { if (!SATIN) return; try { const r = await SATIN.bekleyenler(); for (const x of (r && r.islemler) || []) if (await satinBildir(x, false) && haber && !hesaptaKaldi(HAK || { uye: 1 })) toast(satinOldu(x.urun)); } catch (e) {} }
  const satinOldu = u => /^plus/.test(u) ? "Dipbu Plus açıldı. Teşekkürler!" : ((String(u || "").match(/\d+/) || ["20"])[0] + " jeton eklendi.");
  function satinKalanDene() { if (!satinKalan || !SATIN) return; satinKalan = false; satinBekleyenler(true); }
  window.addEventListener("online", satinKalanDene);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") satinKalanDene(); });
  // Onayı sonradan gelen satın alma (aile onayı, bekleyen kart): uygulama açıkken de hemen yazılır
  if (SATIN && SATIN.addListener) try { SATIN.addListener("islem", async x => { if (x && x.urun && await satinBildir(x, false) && /^jeton/.test(x.urun)) toast((x.urun.match(/\d+/) || [""])[0] + " jeton eklendi."); }); } catch (e) {}
  async function satinGeriYukle() {
    if (!SATIN) return;
    toast("Satın alımların denetleniyor…");
    let r; try { r = await SATIN.geriYukle(); } catch (e) { toast(/iptal|cancel/i.test(String((e && e.message) || e)) ? "Geri yükleme yapılmadı." : "Geri yükleme yapılamadı. Biraz sonra yeniden dene."); return; }
    const l = (r && r.islemler) || []; if (!l.length) { toast("Geri yüklenecek satın alma bulunamadı."); return; }
    await satinEsle(l);
  }
  // Mağazadaki satın almaları bu Dipbu hesabına yaz. Abonelik başka Dipbu hesabındaysa önce sorulur; onaylanınca buraya taşınır, orada kapanır
  async function satinEsle(l, yazi, tasi) {
    const sonra = JETON_SONRA, s = await hakCagir("POST", "/geriyukle", { sor: !tasi, islemler: l.map(x => ({ platform: PLATFORM, urun: x.urun, islem: x.islem, belirtec: x.belirtec })) });
    if (s.baska && !UYE) { toast("Aboneliğin bir Dipbu hesabına bağlı. Giriş yapıp yeniden dene."); return; }   // çıkış yapılmış cihazda, ekranda görünmeyen eski hesaba taşınmaz
    if (s.baska && !tasi) {
      openSheet('<div class="jt-s"><div class="jt-bak"><h2 id="sheet-t">Dipbu Plus başka hesabında</h2></div><p class="jt-tasi">' + (PLATFORM === "android" ? "Google Play" : "App Store") + " aboneliğin " + (s.hesap ? "<b>" + esc(s.hesap) + "</b> ile açtığın" : "önceki") + " Dipbu hesabında. Bu hesaba taşırsan orada kapanır, yeniden ücret alınmaz.</p>" +
        '<button class="btn accent block" data-plus-tasi>Bu hesaba taşı</button><button class="btn block ghost" data-close-sheet>Vazgeç</button></div>');
      const b = document.querySelector("#sheet [data-plus-tasi]"); if (b) b.addEventListener("click", async () => { if (b.disabled) return; b.disabled = true; JETON_SONRA = sonra; await satinEsle(l, "Dipbu Plus bu hesaba taşındı.", true); b.disabled = false; });
      return;
    }
    if (s.hata) { toast(s.hata); return; }
    JETON_SONRA = null; hakKaydet(s.durum); pushSync(); closeSheet(); if (hesaptaKaldi(s.durum)) return;
    toast(s.durum.plus ? yazi || "Dipbu Plus geri yüklendi." : "Satın alımların geri yüklendi."); soft();
    if (sonra && yazi && s.durum.plus) setTimeout(sonra, 400);
  }
  // Bu telefondaki mağaza hesabının süren aboneliği (parola sorulmaz). null: okunamadı
  async function sahipOku() { try { const r = await (PLATFORM === "android" ? SATIN.geriYukle() : SATIN.sahip()); return ((r && r.islemler) || []).filter(x => /^plus/.test(x.urun)); } catch (e) { return null; } }
  async function aboneOku() { const l = SATIN ? await sahipOku() : null; ABONE = (l && l[0]) || null; return l; }
  /* Paket değiştirme (aylık ↔ yıllık). Mağaza kendi penceresinde onay ister. Apple aynı seviyedeki paketi dönem sonunda, Google hemen değiştirir:
     ne olduğu, satın almadan sonra mağazadan yeniden okunarak söylenir. */
  async function plusDegis(urun) {
    if (!SATIN || Date.now() - satinSuruyor < 20e3) return; satinSuruyor = Date.now();
    const mag = PLATFORM === "android" ? "Google Play" : "App Store";
    try {
      if (!FIYAT_MAGAZA[urun]) { toast("Fiyat mağazadan alınamadı. Biraz sonra yeniden dene."); return; }
      const l = await sahipOku(); if (!l) { toast(mag + " aboneliğin okunamadı. Biraz sonra yeniden dene."); return; }
      if (!l.length) { toast("Aboneliğin bu telefondaki " + mag + " hesabında değil. Aldığın hesaba geçip yeniden dene."); return; }   // yoksa ikinci abonelik başlardı
      let r; try { r = await SATIN.satinAl({ urun }); } catch (e) { toast("Paket değiştirilemedi. Biraz sonra yeniden dene."); return; }
      if (r && r.bekliyor) { toast("Paket değişikliği onay bekliyor."); return; }
      if (!r || !(r.islem || r.belirtec)) return;
      const yazildi = await satinBildir(Object.assign({ urun }, r), false); await aboneOku(); jetonCiz();
      if (HAK && HAK.plusUrun === urun) toast(PAKET_AD[urun] + " pakete geçtin.");
      else if (ABONE && ABONE.sonraki === urun && ABONE.bitis) toast(tarihEkli(ABONE.bitis) + " " + PAKET_AD[urun].toLocaleLowerCase("tr-TR") + " pakete geçeceksin.");
      else if (!yazildi) toast("Değişiklik " + mag + "'" + (PLATFORM === "android" ? "de" : "da") + " yapıldı, Dipbu'da birazdan görünecek.");
    } finally { satinSuruyor = 0; }
  }
  // Davet bağlantısı (dipbu.app/k/KOD): kupon bu cihazda saklanır; hesap açılınca hesaba bağlanır (ek hak yok)
  const davetKod = v => { const k = String(v || "").trim().toUpperCase(); return /^[A-Z0-9_-]{2,24}$/.test(k) ? k : ""; };
  function davetYakala(v) {
    const kod = davetKod(v); if (!kod) return;
    if (!load("ir-davet", "")) save("ir-davet", kod);
    hakCagir("POST", "/olay", { ad: "davet_tik", kod }).catch(() => {});   // tıklama kimliksiz sayılır
    if (UYE) davetUygula(kod, true);
  }
  // İnceleme kodu Plus'ı 3 günden çok süresi varken yenilemez (gun: 0): "açıldı" denmez, bitiş tarihi yazılır
  const kodSonuc = r => r.sinirsiz ? "Deneme kodu: sınırsız jeton açıldı." : r.plus && r.gun === 0 ? "Dipbu Plus zaten açık" + (r.durum && r.durum.plusBitis ? " (bitiş: " + new Date(r.durum.plusBitis).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) + ")." : ".") :r.plus ? "Dipbu Plus açıldı: " + (r.gun || 30) + " gün." :r.hediyeKod ? "Hediye kodu: " + r.jeton + " jeton eklendi." : r.hediye ? "Kupon eklendi: " + r.hediye + " jeton hediye." : "Kuponun hesabına eklendi.";
  async function davetUygula(kod, sessiz) {
    const r = await hakCagir("POST", "/davet", { kod });
    if (r.hata) { if (!r.ag) { try { localStorage.removeItem("ir-davet"); } catch (e) {} } if (!sessiz) toast(r.hata); return false; }
    try { localStorage.removeItem("ir-davet"); } catch (e) {}
    hakKaydet(r.durum); toast(kodSonuc(r)); try { const i = document.getElementById("davet-k"); if (i) i.value = ""; } catch (e) {} jetonCiz(); soft();
    return true;
  }
  // Profildeki "Hesabım" kartına: kalan haklar, Plus, davet kodu, geri yükleme ve özel alarm
  // Profilin en üstünde tek satır: "Jetonlarım: 12" (Plus ise küçük etiket); dokununca jeton ekranı
  function jetonSatiri(ic) {   // ic: hesap kartının içinde satır (girişliyken); değilse tek başına kart
    const H = HAK && HAK.manken ? HAK : null; if (!UYE && !(H && (H.uye || H.plus || jetonSay(H)))) return "";   // üye olmayanda jeton yoksa "0 jeton" satırı çıkmaz
    if (UYE && !ic) return "";
    const b = '<button class="' + (ic ? "p-row" : "p-card") + ' jt-satir" data-jeton>' + I.spark + "<span>Jetonlarım: <b>" + esc(H ? jetonYaz(H) : "…") + "</b>" +
      (H && H.plus ? ' <i class="jt-plus-et">Plus</i>' : "") + "</span>" + I.chev + "</button>";
    return ic ? b : '<section class="section" style="margin-top:14px">' + b + "</section>";
  }
  const hakSatirlari = () => "";
  function hakBolum() {
    const H = HAK, satir = [];
    // Kupon, geri yükleme ve abonelik jeton ekranında; profilde yalnızca Plus'ın özel alarmı
    if (H && H.plus && PUSH) satir.push('<button class="p-row" data-alarm><span>Özel alarm<br><small>' + esc(ALARM.length ? (pushSt.ok ? "" : "Durdu: Fiyat alarmları kapalı · ") + ALARM.map(alarmAd).join(" · ") : "Seçtiğin markada bedenin dip fiyata inince haber") + "</small></span>" + I.chev + "</button>");
    return satir.length ? '<div class="p-card hak-kart">' + satir.join("") + "</div>" : "";
  }
  /* ===== Uygulamayı indir (yalnızca web sitesi) =====
     Mankende gör ve fotoğraftan kombin sitede de çalışır. Bilgisayardan siteye gelince (günde bir kez, çerez sorusu
     yanıtlandıktan sonra) bu pencere açılır; telefonda pencere yerine üstte bant. Mağaza adresleri data/uygulama.js'te
     (dipbu.app/indir de aynı dosyayı okur); adres yokken pencere "çok yakında" der. Bilgisayarda karekod (dipbu.app/indir). */
  const UYG_NEDEN = { sepet: ["Ödemeye uygulamada geç", "Uygulama ürünlerini mağazanın sepetine ekler, adresini yazar. Ödemeyi sen yaparsın."] };
  function uygLinkler(cb) {
    if (window.DIPBU_UYGULAMA) { cb(window.DIPBU_UYGULAMA); return; }
    const el = document.createElement("script"); el.src = "/data/uygulama.js?v=" + gkGun();
    el.onload = () => cb(window.DIPBU_UYGULAMA || {}); el.onerror = () => cb({}); document.body.appendChild(el);
  }
  // Sayfayı uygulamada açar (app.dipbu://k/12). Uygulama yoksa sayfa önde kalır: mağaza penceresi açılır
  function uygulamadaAc(yol) {
    track("app_open", { yol }); location.href = "app.dipbu://" + yol;
    setTimeout(() => { if (!document.hidden) uygulamaPencere(""); }, 1600);
  }
  // Uygulamaya gelen bağlantı → içerideki sayfa. Yalnızca paylaşılan gönderi sayfaları; başka adres yok sayılır
  const uygYol = u => { const m = /^(?:app\.dipbu:\/\/|https:\/\/(?:www\.)?dipbu\.app\/)k(?:\/(\d{1,6}))?\/?(?:[?#].*)?$/.exec(String(u || "")); return m ? "#/k" + (m[1] ? "/" + m[1] : "") : ""; };
  // data/uygulama.js'te iki mağaza adresi de boş mu (dosya yüklenmediyse de boş sayılır)
  function magazaYok() { const L = window.DIPBU_UYGULAMA || {}; return !/^https:\/\//.test(L.ios || "") && !/^https:\/\//.test(L.android || ""); }
  // magaza: sepetteki "Ödemeye geç"ten gelindiyse o mağaza; ürünleri mağazanın sitesinde açma yolu pencerede kalır
  function uygulamaPencere(neden, kendi, magaza) {
    if (NATIVE) return;
    uygLinkler(L => {
      if (kendi && !uygUygun()) return;
      const ua = navigator.userAgent || "", ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document), android = /Android/i.test(ua);
      const n = (neden === "sepet" && SEPET_YALNIZ[magaza] ? ["Sepetini uygulamada hazırla", "Uygulama ürünlerini mağazanın sepetine ekler. Kalanını sen yaparsın."] : UYG_NEDEN[neden]) || ["Dipbu uygulamasını indir", "İndirimleri cebinde takip et."];
      const ios_ = /^https:\/\//.test(L.ios || "") ? L.ios : "", and_ = /^https:\/\//.test(L.android || "") ? L.android : "";
      const dug = (u, m, ad, cls) => '<a class="btn ' + cls + ' block" href="' + esc(u) + '" target="_blank" rel="noopener" data-uyg-indir="' + m + '">' + ad + "</a>";
      let alt;
      const ac = cls => '<button class="btn ' + cls + ' block" data-cart-ac="' + esc(magaza) + '">Ürünleri ' + esc(BRANDS[magaza].name) + " sitesinde aç</button>";
      if (!ios_ && !and_) alt = '<p class="uyg-yakin">Dipbu uygulaması çok yakında App Store ve Google Play\'de.</p>' + (magaza ? ac("accent") + '<button class="btn block ghost" data-close-sheet>Kapat</button>' : '<button class="btn accent block" data-close-sheet>Tamam</button>');
      else if (ios || android) alt = (ios && ios_ ? dug(ios_, "ios", "App Store'dan indir", "accent") : "") + (android && and_ ? dug(and_, "android", "Google Play'den indir", "accent") : "") +
        ((ios && !ios_) || (android && !and_) ? '<p class="uyg-yakin">' + (ios ? "iPhone" : "Android") + " uygulaması çok yakında.</p>" : "") + '<button class="btn block ghost" data-close-sheet>Şimdi değil</button>';
      else alt = '<div class="uyg-qr"><img src="/assets/indir-qr.svg" alt="dipbu.app/indir karekodu" width="148" height="148"><p>Telefonunun kamerasıyla okut</p></div>' +
        '<p class="uyg-mg">' + [ios_ ? '<a href="' + esc(ios_) + '" target="_blank" rel="noopener" data-uyg-indir="ios">App Store</a>' : "", and_ ? '<a href="' + esc(and_) + '" target="_blank" rel="noopener" data-uyg-indir="android">Google Play</a>' : ""].filter(Boolean).join(" · ") + "</p>" +
        '<button class="btn block ghost" data-close-sheet>Şimdi değil</button>';
      openSheet('<div class="uyg-s"><img class="uyg-ikon" src="/assets/favicon.svg" alt="" width="56" height="56"><h2 id="sheet-t">' + esc(n[0]) + "</h2><p>" + esc(n[1]) + "</p>" +
        (magaza ? "" : '<ul class="uyg-l"><li>Kombinini mankende gör</li><li>Fotoğraftan kombin ve ürün bul</li>' + (android ? "" : "<li>Fiyatı düşünce bildirim al</li>") + "</ul>") + alt + (magaza && (ios_ || and_) ? ac("ghost") : "") + "</div>");
      if (kendi) {   // kendiliğinden açıldı: odak pencerenin kendisinde (ilk düğmede odak halkası görünmesin)
        save("ir-uyg", Date.now());
        requestAnimationFrame(() => { const s = document.querySelector("#sheet .sheet"); if (s) { s.tabIndex = -1; s.focus(); } });
      }
      hakOlay("uyg_pencere", { deger: neden === "manken" ? 1 : neden === "foto" ? 2 : neden === "sepet" ? 3 : 0 }); track("app_prompt", { neden: neden || "acilis" });
    });
  }
  // Siteye gelince, günde bir kez (çerez sorusu bekliyorsa yanıtlanınca; yasal sayfalarda ve hoş geldin adımlarında değil)
  const TELEFON = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || "") || (/Macintosh/.test(navigator.userAgent || "") && "ontouchend" in document);
  function uygUygun() {
    if (NATIVE || (/jsdom/i.test(navigator.userAgent || "") && !window.DIPBU_TEST_UYG)) return false;
    if (/^#\/(hosgeldin|gizlilik|kosullar|destek|hakkinda|iletisim|izinler)/.test(routeNow())) return false;
    if (OLCUM && load("ir-consent", null) === null) return false;
    return Date.now() - (+load("ir-uyg", 0) || 0) >= 864e5 && !document.querySelector("#sheet.open");
  }
  function uygAcilis() { if (uygUygun() && !TELEFON) uygulamaPencere("", true); }   // telefonda pencere yok, üstte bant
  /* Telefondan siteye girene üstte kapatılabilir "Uygulamada devam et" bandı (oturum boyunca kapalı kalır) */
  function uygSerit() {
    if (NATIVE || !TELEFON || (/jsdom/i.test(navigator.userAgent || "") && !window.DIPBU_TEST_SERIT) || document.getElementById("uyg-serit")) return;
    try { if (sessionStorage.getItem("ir-serit")) return; } catch (e) {}
    uygLinkler(L => {
      // Bant yalnızca bu cihazın mağazasının adresi varsa: iPhone/iPad'de iOS, Android'de Android (dokununca doğrudan o mağaza)
      const u = /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent || "") ? L.ios : L.android;
      if (!/^https:\/\//.test(u || "") || document.getElementById("uyg-serit")) return;
      const el = document.createElement("div"); el.id = "uyg-serit"; el.className = "uyg-serit";
      el.innerHTML = '<img src="/assets/favicon.svg" alt="" width="32" height="32"><span><b>Dipbu</b><small>Fiyat alarmı</small></span>' +
        '<button class="btn accent" data-uyg-serit>Uygulamada devam et</button><button class="uyg-serit-x" data-uyg-serit-kapat aria-label="Bandı kapat">' + I.x + "</button>";
      document.body.insertBefore(el, document.body.firstChild);
    });
  }
  setTimeout(uygSerit, 600);
  setTimeout(uygAcilis, 1200);
  /* ===== Özel alarm (yalnızca Dipbu Plus): marka + beden seçilir, o markanın o bedendeki ürünü dip fiyata inince bildirim.
     Favori bildirimi gibi çalışır: uygulama "a_<mağaza>_<beden>_<k|e>" konusuna abone olur, Dipbu'da kişi listesi tutulmaz.
     Gönderen: tools/feed/bildir.js (konu adı alarmKonu ile AYNI kurulur). */
  let ALARM = [], ALARM_DIS = [];   // DIS: bu sürümün tanımadığı mağazanın alarmı; gösterilmez ama hesaptan da silinmez
  const alarmAyir = l => { l = (Array.isArray(l) ? l : []).filter(a => a && typeof a.s === "string" && /^[ga]:/.test(a.b || "")); ALARM = l.filter(a => BRANDS[a.s]); ALARM_DIS = l.filter(a => !BRANDS[a.s]); };
  const alarmKaydet = () => save("ir-alarm", ALARM.concat(ALARM_DIS));
  alarmAyir(load("ir-alarm", []));
  const alarmKonu = a => "a_" + a.s + "_" + encodeURIComponent(String(a.b).replace(":", "-")).replace(/[^A-Za-z0-9\-_.~%]/g, "") + "_" + (a.k === "erkek" ? "e" : "k");
  const alarmAd = a => BRANDS[a.s].name + " " + a.b.slice(2) + (a.k === "erkek" ? " (erkek)" : " (kadın)");
  const ALARM_BEDEN = { g: ["XS", "S", "M", "L", "XL", "XXL"], a: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] };
  let alarmTaslak = null;
  function alarmAc() {
    const d = alarmTaslak = alarmTaslak || { s: "", b: "", k: gender === "erkek" ? "erkek" : "kadin" };
    const magazalar = Object.keys(BRANDS).filter(k => katTotal(k) > 0 && /^(giyim|ayakkabi|spor|icgiyim|tesettur|coklu)$/.test(BRANDS[k].kind || "")).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    // Mağaza listesi katalog dizininden: inmediyse beklenir (pencere açıkken sayfa yenilenmez, marka bölümü boş kalıyordu)
    if (!window.KATINDEX) { clearTimeout(alarmAc.t); alarmAc.t = setTimeout(function bak() { if (!document.querySelector("#sheet .alarm-s")) return; if (window.KATINDEX || KS.index === "bad") alarmAc(); else alarmAc.t = setTimeout(bak, 200); }, 200); if (KS.index === "bad") clearTimeout(alarmAc.t); }
    const cip = (alan, v, ad, on) => '<button class="szb' + (on ? " on" : "") + '" data-alarm-sec="' + alan + "|" + esc(v) + '" aria-pressed="' + !!on + '">' + esc(ad) + "</button>";
    const html = ('<div class="fs-head alarm-s"><h2 id="sheet-t">Özel alarm</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>" +
      '<div class="fs-body"><p class="push-p">Bedenin, gördüğümüz en düşük fiyata inince haber veririz.</p>' +
      (ALARM.length ? '<h3 class="fs-h">Alarmların</h3><div class="alarm-l">' + ALARM.map((a, i) => '<span class="alarm-c">' + esc(alarmAd(a)) + '<button data-alarm-sil="' + i + '" aria-label="' + esc(alarmAd(a)) + ' alarmını sil">' + I.x + "</button></span>").join("") + "</div>" : "") +
      (ALARM.length < 10 ? '<h3 class="fs-h">Marka</h3><div class="alarm-m">' + (magazalar.length ? magazalar.map(k => cip("s", k, BRANDS[k].name, d.s === k)).join("") : '<p class="fs-not">' + (KS.index === "bad" ? "Markalar yüklenemedi. İnternetini denetleyip pencereyi yeniden aç." : "Markalar yükleniyor…") + "</p>") + "</div>" +
        '<h3 class="fs-h">Kimin için</h3><div class="szg">' + cip("k", "kadin", "Kadın", d.k === "kadin") + cip("k", "erkek", "Erkek", d.k === "erkek") + "</div>" +
        '<h3 class="fs-h">Beden</h3><div class="szg">' + ALARM_BEDEN.g.map(v => cip("b", "g:" + v, v, d.b === "g:" + v)).join("") + "</div>" +
        '<h3 class="fs-h">Ayakkabı numarası</h3><div class="szg">' + ALARM_BEDEN.a.map(v => cip("b", "a:" + v, v, d.b === "a:" + v)).join("") + "</div>" : "") +
      "</div>" + (ALARM.length < 10 ? '<div class="fs-foot"><button class="btn accent block" data-alarm-kur' + (d.s && d.b ? "" : " disabled") + ">Alarm kur</button></div>" : ""));
    const sh = document.querySelector("#sheet .sheet");
    if (sh && sh.querySelector(".alarm-s")) sh.innerHTML = '<div class="sheet-grab"></div>' + html; else openSheet(html);   // seçim değişince yerinde yenilenir
  }
  async function alarmKur() {
    const d = alarmTaslak; if (!d || !d.s || !d.b || !(HAK && HAK.plus)) return;
    if (!ALARM.some(a => alarmKonu(a) === alarmKonu(d))) ALARM.push({ s: d.s, b: d.b, k: d.k, t: Date.now() });
    alarmKaydet(); alarmTaslak = null;
    if (!pushSt.ok) { try { const r = await PUSH.requestPermissions(); if (!(r && r.receive === "granted")) { toast("Bildirim izni verilmedi; alarm kaydedildi ama bildirim gelmez."); closeSheet(); soft(); return; } await PUSH.getToken(); pushSt.ok = 1; save("ir-push", pushSt); bilIzinYok = false; bilKayitZamanla(); } catch (e) { toast("Bildirim açılamadı."); return; } }
    await pushSync(); closeSheet(); toast("Alarm kuruldu: " + alarmAd(ALARM[ALARM.length - 1])); soft();
  }
  if (window.DIPBU_TEST) window.DIPBU_TEST.hak = { uye: u => { UYE = u; }, jeton: o => jetonPencere(o), durum: () => HAK, kaydet: hakKaydet, limitHtml: hakLimitHtml, kalan: hakKalanHtml, davet: davetYakala, olay: hakOlay, aktif: hakAktif, cihaz: () => CIHAZ, alarmKonu, alarmlar: () => ALARM, alarmAc, bekleyenler: satinBekleyenler,
    foto: async resim => { KOMBIN = { resim, durum: "yukleniyor", t0: Date.now() }; go("#/kombin"); await kombinSor(KOMBIN); return KOMBIN; },
    manken: (kb, hazir) => mankenGoster(kb, hazir), uygulama: n => uygulamaPencere(n), acilis: () => uygAcilis() };   // fotoğraf küçültme (canvas) jsdom'da yok: çözümleme isteği doğrudan
  // Kombinin parçaları ve o an seçili ürünleri (kayıt ve Görsellerim)
  const kbSlotlar = (kb, src) => kb.slotlar.map(sl => {
      const l = slotListe(sl, kb, src), x = l[Math.min(sl.sec || 0, Math.max(0, l.length - 1))], t = x && katCoz(x);
      const bekl = sl.u && !sl.uOk && !(t && t.u === sl.u);   // seçili ürün daha inmedi: yerine geçici seçilen kaydedilmez
      return t && !bekl ? { pc: sl.pc, kilit: !!sl.kilit, u: t.u, s: t.s, img: t.img || "", n: t.n, b: t.b, f: t.eff } : l.length ? Object.assign({ pc: sl.pc, kilit: !!sl.kilit, u: sl.u || "" }, sl.s ? { s: sl.s } : {}) : null;
    }).filter(Boolean);   // uygun ürünü olmayan parça kaydedilmez
  function kombinKaydet(kb) {
    const rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw(), slotlar = kbSlotlar(kb, src);
    if (!slotlar.some(s => s.n)) { toast("Ürünler yüklenince kaydedebilirsin"); return false; }
    const eski = kb.kid && KOMBINLER.find(k => k.id === kb.kid);
    const kayit = { id: eski ? eski.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: kb.baslik || "Kombinim", cins: kb.cins || "", butce: kb.butce || 0, ortam: kb.ortam || "", k: kb.k || "", cc: kb.cc || "", at: Date.now(), slotlar };
    if (mnkHazir(kb, mankenUrunleri(kb, src))) kayit.mnk = kb.mnk;   // bu ürünlerle üretilmiş manken görseli kayıtla birlikte
    KOMBINLER = [kayit].concat(KOMBINLER.filter(k => k.id !== kayit.id));
    kb.kid = kayit.id; kombinlerKaydet(); aiKaydet();
    toast(eski ? "Kombin güncellendi" : "Kombin kaydedildi: Favoriler → Kombinler");
    track("ai_kombin_kaydet", { parca: slotlar.length, guncelleme: eski ? 1 : 0 });
    return true;
  }
  /* Kombin paylaşma: bağlantı kombinin tarifini ve seçili ürünleri taşır (dipbu.app/ai?kombin=…). Açan kişi aynı kombini
     panoda görür; ürünler güncel fiyat ve stokla yeniden kurulur, satıştan kalkan parçanın yerine benzeri gelir. */
  const b64uYaz = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const b64uOku = t => { try { return JSON.parse(decodeURIComponent(escape(atob(String(t).replace(/-/g, "+").replace(/_/g, "/"))))); } catch (e) { return null; } };
  function kombinPaylas(kb, satirlar) {
    // satirlar: [{ pc, u, n, b, f }] — paylaşılacak parçalar ve seçili ürünleri
    const l = satirlar.filter(x => x.pc && PMAP[x.pc.kategori]).slice(0, 8);
    if (!l.length) { toast("Ürünler yüklenince paylaşabilirsin"); return; }
    const pay = b64uYaz({ t: String(kb.baslik || kb.t || "Kombin").slice(0, 60), c: kb.cins || "", cc: kb.cc || "", o: kb.ortam || "", k: kb.k || "",
      s: l.map(x => [x.pc.kategori, String(x.pc.arama || "").slice(0, 60), x.pc.renk || "", x.u || "", x.pc.yok || "", x.pc.m || "", x.pc.sade || 0, x.pc.o === undefined ? null : x.pc.o]) });
    const top = l.reduce((t, x) => t + (+x.f || 0), 0);
    const text = (kb.baslik || kb.t || "Kombin") + ":\n" + l.map(x => "• " + (x.n ? (x.b ? x.b + " " : "") + x.n : pSlotAd(x)) + (x.f ? ": " + tlx(x.f) : "")).join("\n") + (top ? "\nToplam " + tlx(Math.round(top)) : "");
    track("share", { content_type: "kombin", item_id: String(l.length) });
    share("Dipbu · " + (kb.baslik || kb.t || "kombin"), text, pageUrl("#/ai?kombin=" + pay));
  }
  // Ürün adresinden mağaza (paylaşılan bağlantıda mağaza yazılı değil): ürün süzgeçlerin dışında kalsa da o mağazada aranıp korunur
  let MAG_HOST = null;
  const magazaAdresten = u => { if (!MAG_HOST) { MAG_HOST = {}; Object.keys(BRANDS).forEach(k => { try { MAG_HOST[new URL(BRANDS[k].url).hostname.replace(/^www\./, "")] = k; } catch (e) {} }); }
    try { return MAG_HOST[new URL(u).hostname.replace(/^www\./, "")] || ""; } catch (e) { return ""; } };
  // Paylaşılan bağlantı açılınca kombin panoya kurulur (bir kez; adres /ai'ye döner)
  function kombinPaylasildi(pay) {
    const o = b64uOku(pay); if (!o || !Array.isArray(o.s)) { toast("Paylaşılan kombin açılamadı"); return false; }
    // Parçanın tarifi aynen kurulur (ortam, mevsim, sadelik): açan kişide de aynı ürün listesi çıkar, seçili ürün bulunur
    const slotlar = o.s.filter(a => Array.isArray(a) && PMAP[a[0]]).slice(0, 8).map(a => {
      const pc = { kategori: a[0], arama: String(a[1] || "").slice(0, 60), renk: String(a[2] || "").slice(0, 12), ana: true, o: typeof a[7] === "string" && (a[7] === "" || ORTAM_STIL[a[7]]) ? a[7] : ORTAM_STIL[o.o] ? o.o : "" };
      if (a[4]) pc.yok = String(a[4]).slice(0, 12); if (/^(kis|ilkbahar|yaz|sonbahar)$/.test(a[5] || "")) pc.m = a[5]; if (a[6] === 1 || a[6] === 2) pc.sade = a[6];
      const u = /^https:\/\//.test(a[3] || "") ? a[3] : "", sm = u ? magazaAdresten(u) : "";
      return Object.assign({ pc, kilit: false, u }, sm ? { s: sm } : {}); });
    if (!slotlar.length) return false;
    yeniSohbet();
    const cins = ["kadin", "erkek", "cocuk"].includes(o.c) ? o.c : "";
    // Kendi ürünleriyle ve karışık modda açılır: açanın kayıtlı tercihi (tek mağaza, beden) uygulanmaz; ancak sonradan mod ya da
    // beden değiştirilirse uygulanır (yoksa tercih "Hepsi tek mağaza" iken başka mağazadan başka bir kombin kuruluyordu)
    AI.kb = { baslik: String(o.t || "Paylaşılan kombin").slice(0, 60), cins, cc: cins === "cocuk" && (o.cc === "kiz" || o.cc === "erkek") ? o.cc : "", butce: 0, sec: false, ortam: ORTAM_STIL[o.o] ? o.o : "", k: String(o.k || "").slice(0, 12), mag: "", magS: "", beden: [], slotlar };
    if (cins) AI.bil.cins = cins;
    AI.m.push({ r: "a", t: "Sana paylaşılan kombini açtım: " + AI.kb.baslik + ".", tur: "kombin" });
    if (sohbetler().length >= SOHBET_EN_COK) AI.gecici = 1;   // Geçmiş doluysa bakmak eski sohbeti silmez
    aiKaydet(); track("kombin_paylasim_acildi", { parca: slotlar.length });
    return true;
  }
  const KAPAK_YOK = new Set();   // sunucudan silinmiş kapak (avatar ya da Görsellerim'den): kart ürün fotoğraflarıyla çizilir
  function kombinKarti(k) {
    const tarih = new Date(k.at), gun = tarih.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
    const top = k.slotlar.reduce((t, s) => t + (+s.f || 0), 0);
    // Kapak: manken görseli varsa o (3:4, boydan), yoksa dört ürün fotoğrafı. Kartın tamamı kombini açar ("Kombini aç" kartı kaplar);
    // Paylaş ve Sil ayrı düğme, karta dokunmayı tetiklemez.
    const kapak = k.mnk && k.mnk.resim && !KAPAK_YOK.has(apiGorsel(k.mnk.resim)) ? '<div class="gk-mnk kk-mnk"><img src="' + esc(apiGorsel(k.mnk.resim)) + '" alt="' + esc(k.t) + ' mankende" loading="lazy" decoding="async"></div>'
      : '<div class="kk-fotolar">' + k.slotlar.slice(0, 4).map(s => '<span>' + (s.img ? '<img src="' + esc(kucukGorsel(s.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span>").join("") + "</div>";
    return '<article class="kk-kart kk-tik">' + kapak +
      '<div class="kk-bilgi"><h3>' + esc(k.t) + "</h3><p>" + [k.cins && CINS_AD[k.cins], k.slotlar.length + " parça", top ? "kaydettiğinde " + tl(Math.round(top)) : "", gun].filter(Boolean).map(esc).join(" · ") + "</p>" +
      '<div class="kk-dug"><button class="btn accent kk-ac" data-kmbac="' + esc(k.id) + '">Kombini aç</button><button class="btn line" data-kmbpaylas="' + esc(k.id) + '">' + I.share + "Paylaş</button>" + '<button class="btn line" data-kmbsil="' + esc(k.id) + '" aria-label="' + esc(k.t) + ' kombinini sil">Sil</button></div></div></article>';
  }
  AI.bekliyor = false;
  const aiVeri = () => ({ m: AI.m.slice(-30).map(m => Object.assign({}, m, { soru: m.soru && !m.cevaplandi ? m.soru : undefined })), bil: AI.bil, ist: AI.ist || "",
    kb: AI.kb ? { baslik: AI.kb.baslik, cins: AI.kb.cins, cc: AI.kb.cc || "", butce: AI.kb.butce, ortam: AI.kb.ortam || "", k: AI.kb.k || "", kid: AI.kb.kid || undefined, ucuz: AI.kb.ucuz || 0, renkli: AI.kb.renkli || 0,
      ortamOk: AI.kb.ortam ? 1 : AI.kb.ortamOk || 0, stil: AI.kb.stil || "", beden: AI.kb.beden || undefined, mag: AI.kb.mag || "", magS: AI.kb.magS || "", mnk: AI.kb.mnk || undefined,
      dis: AI.kb.dis || 0, olm: AI.kb.olm || undefined, olmRk: AI.kb.olmRk || undefined, marka: AI.kb.marka || undefined, yas: AI.kb.yas || undefined, tes: AI.kb.tes || undefined, nt: AI.kb.nt || undefined, stilAcik: AI.kb.stilAcik || 0, st: AI.kb.st || undefined, ist: AI.kb.ist || undefined, tz: AI.kb.tz || undefined, slotlar: AI.kb.slotlar.map(s => Object.assign({ pc: s.pc, kilit: !!s.kilit, u: s.u || "" }, s.s && s.u ? { s: s.s } : {}, s.elle ? { elle: 1 } : {})) } : null, stil: AI.stil });
  /* Kayıtlı kombin, günün kombini (AI.gecici) yalnızca açılıp bakıldıysa sohbet sayılmaz, Geçmiş'e yazılmaz: 30 sohbeti olanda her açılış en eski
     sohbeti haber vermeden (hesaptan da) siliyordu. Kişi yazınca ya da kombini değiştirince (aiDegisti) sohbet olur. yer: yerine geçeceği eski açılış */
  const aiKaydet = () => { const v = aiVeri(); if (AI.gecici && AI.m.some(m => m.r === "k")) aiDegisti(); if (!AI.gecici) sohbetYaz(v);
    save("ir-ai", Object.assign({ id: AI.id, t: AI.t }, AI.gecici ? { gecici: 1, yer: AI.yer } : {}, v)); };
  const aiDegisti = () => { if (!AI.gecici) return; if (!AI.id && AI.yer && sohbetler().some(s => s.id === AI.yer)) AI.id = AI.yer; delete AI.gecici; delete AI.yer; };
  /* ===== Sohbet geçmişi =====
     Soru sorulmadan saklanır: açık sohbet her değişiklikte "ir-sohbet" listesine de yazılır; AI sayfasına yeniden girilince boş
     sohbet açılır, önceki listede durur (Geçmiş). En çok 30 sohbet. Kayıt: { id, t: ilk soru, at: son mesaj, g: son değişiklik
     (cihazlar arasında yenisi geçerli), y: hesaba yazılmadı, h: ait olduğu hesap, m, bil, kb, ist, stil }. Liste bellekte tutulmaz,
     her seferinde depodan okunur: iki sekme birbirinin sohbetini ezmesin. */
  const SOHBET_EN_COK = 30, SOHBET_ALAN = ["m", "bil", "kb", "ist", "stil"];
  const sohbetler = () => { const l = load("ir-sohbet", []); return Array.isArray(l) ? l.filter(s => s && s.id && Array.isArray(s.m) && s.m.length) : []; };
  const sohbetListeYaz = l => save("ir-sohbet", l.sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, SOHBET_EN_COK));
  const sohbetIcerik = s => JSON.stringify(SOHBET_ALAN.map(k => s[k] === undefined ? null : s[k]));
  const sohbetHesap = (u = UYE) => u ? (u.saglayici || "") + "|" + (u.eposta || u.ad || "") : "";
  const sohbetEs = () => load("ir-sohbet-es", null) || {};   // { s: hesaptan alınan son sürüm, sil: [hesaba yazılacak silmeler], hepsi: "Tümünü temizle" anı }
  const SOHBET_SILINEN = new Set();   // cevabı beklenirken silinen sohbet, cevap gelince geri yazılmasın
  let AI_BEKLEYEN = null;             // cevabı beklenen sohbet (kişi bu arada başka sohbete geçmiş olabilir)
  function sohbetYaz(v) {
    if (!v.m.length || (AI.id && SOHBET_SILINEN.has(AI.id))) return;
    if (!AI.id) AI.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    if (!AI.t) { const k = v.m.find(m => m.r === "k"); AI.t = String((k && k.t) || (v.kb && v.kb.baslik) || "Sohbet").slice(0, 80); }
    const l = sohbetler(), eski = l.find(s => s.id === AI.id);
    if (eski && sohbetIcerik(eski) === sohbetIcerik(JSON.parse(JSON.stringify(v)))) return;   // yalnızca bakıldı: ne sıra değişir ne hesaba yazılır
    const n = Date.now(), yeniMesaj = !eski || JSON.stringify(eski.m.map(m => m.t)) !== JSON.stringify(v.m.map(m => m.t));
    sohbetListeYaz([Object.assign({ id: AI.id, t: AI.t, at: yeniMesaj ? n : eski.at, g: Math.max(n, ((eski && eski.g) || 0) + 1), y: 1 }, UYE ? { h: sohbetHesap() } : {}, v)].concat(l.filter(s => s.id !== AI.id)));
  }
  const aiBos = bil => ({ m: [], bil: bil || {}, kb: null, ist: "", bekliyor: false });
  // Yeni sohbet: açık olan geçmişte kalır
  function yeniSohbet(bil) { if (AI.m.length) aiKaydet(); AI = aiBos(bil); aiKaydet(); }
  // Kayıtlı ya da günün kombini AI'da açılınca: hiç yazışılmamış eski açılışının yerine geçer (aynı kombin listede çoğalmaz)
  function sohbetYerine(baslik, kid, cins) { const s = sohbetler().find(x => x.kb && !x.m.some(m => m.r === "k") && (kid ? x.kb.kid === kid : x.kb.baslik === baslik && x.kb.cins === cins)); AI.gecici = 1; if (s) AI.yer = s.id; }
  function sohbetAc(id) {
    const s = sohbetler().find(x => x.id === id); if (!s) { sohbetCiz(); return; }
    closeSheet(true);
    if (AI.id !== id) {
      if (AI.m.length) aiKaydet();
      if (AI_BEKLEYEN && AI_BEKLEYEN.id === id) AI = AI_BEKLEYEN;
      else { AI = aiBos(); SOHBET_ALAN.concat("id", "t").forEach(k => { if (s[k] !== undefined) AI[k] = s[k]; }); }
      aiKaydet(); track("ai_gecmis_ac", {});
    }
    AI.odak = !!AI.kb;
    if (routeNow().indexOf("#/ai") !== 0) go("#/ai"); else render({ scroll: 0 });
    if (!AI.kb) aiKaydir();
  }
  function sohbetSil(idler, hepsi) {
    const S = new Set(idler), E = sohbetEs(); idler.forEach(i => SOHBET_SILINEN.add(i));
    if (UYE) { E.sil = [...new Set((E.sil || []).concat(idler))]; if (hepsi) E.hepsi = Date.now(); save("ir-sohbet-es", E); }
    sohbetListeYaz(sohbetler().filter(s => !S.has(s.id)));
    if (AI.id && S.has(AI.id)) { AI = aiBos(); aiKaydet(); return true; }
    return false;
  }
  function sohbetTarih(at) {
    const d = new Date(at || 0), b = new Date(), gun = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), f = Math.round((gun(b) - gun(d)) / 864e5);
    const saat = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    return f <= 0 ? "Bugün " + saat : f === 1 ? "Dün " + saat : d.toLocaleDateString("tr-TR", Object.assign({ day: "numeric", month: "long" }, d.getFullYear() === b.getFullYear() ? {} : { year: "numeric" }));
  }
  const sohbetHtml = () => { const l = sohbetler();
    return pencereBas("Geçmiş") + (l.length ? '<div class="sg-l" data-sg>' + l.map(s => '<div class="sg"><button class="sg-sil" data-sohbet-sil="' + esc(s.id) + '" aria-label="' + esc(s.t || "Sohbet") + ' sohbetini sil">Sil</button>' +
        '<button class="sg-on" data-sohbet-ac="' + esc(s.id) + '"><b>' + esc(s.t || "Sohbet") + "</b><small>" + (s.id === AI.id ? "Şu an açık" : esc(sohbetTarih(s.at))) + "</small></button></div>").join("") + "</div>" +
        '<button class="btn block ghost sg-hepsi" data-sohbet-hepsi>Tümünü temizle</button>'
      : '<p data-sg>Henüz sohbet yok.</p>'); };
  const sohbetCiz = () => { const sh = document.querySelector("#sheet .sheet"); if (sh && sh.querySelector("[data-sg]")) sh.innerHTML = '<div class="sheet-grab"></div>' + sohbetHtml(); };
  /* Hesapla eşitleme (yalnızca girişliyken, düğmesiz): bu cihazda değişen sohbetler ve silmeler gider, başka cihazda değişenler
     aynı istekte gelir (api/uye.js Uye.sohbet). Aynı sohbette son değişiklik geçerlidir; silinen sohbet geri gelmez. */
  let sbKilit = false, sbTekrar = false, sbSaat = 0, sbSon = 0;
  const sohbetZamanla = ms => { if (!UYE) return; clearTimeout(sbSaat); sbSaat = setTimeout(sohbetEsitle, ms || 1500); };
  async function sohbetEsitle() {
    if (!UYE || !UYE.oturum) return false;
    if (sbKilit) { sbTekrar = true; return false; }
    sbKilit = true; clearTimeout(sbSaat); const hesap = sohbetHesap();
    try {
      const E = sohbetEs(), yaz = sohbetler().filter(s => s.y), sil = E.sil || [];
      const r = await uyeCagir("POST", "/uye/sohbet", { surum: E.s || 0, sil, hepsi: E.hepsi || 0, yaz: yaz.map(s => { const o = Object.assign({}, s); delete o.y; delete o.h; return o; }) });
      if (r.hata || !Array.isArray(r.yaz) || !Array.isArray(r.sil) || !UYE || sohbetHesap() !== hesap) return false;
      const giden = new Map(yaz.map(s => [s.id, s.g])), gitti = new Set(sil), E2 = sohbetEs(), bekleyenSil = (E2.sil || []).filter(i => !gitti.has(i)), yok = new Set(r.sil.concat(bekleyenSil));
      const l = new Map(sohbetler().filter(s => !yok.has(s.id)).map(s => { if (s.y && giden.get(s.id) === s.g) { delete s.y; s.h = hesap; } return [s.id, s]; }));
      let degisti = r.sil.some(i => i === AI.id);
      r.sil.forEach(i => SOHBET_SILINEN.add(i));
      r.yaz.forEach(s => { if (!s || !s.id || !Array.isArray(s.m) || yok.has(s.id)) return; const e = l.get(s.id);
        if (e && (e.g || 0) >= (s.g || 0)) return;
        l.set(s.id, Object.assign({}, s, { h: hesap }));
        if (s.id === AI.id && !AI.bekliyor) { SOHBET_ALAN.forEach(k => { AI[k] = s[k]; }); degisti = true; } });
      if (degisti && r.sil.includes(AI.id)) AI = aiBos();
      const iz = () => sohbetler().map(s => s.id + s.g).join(), onceIz = iz(), once = sohbetler().length;
      sbUyguluyor = true; try { sohbetListeYaz([...l.values()]); if (degisti) aiKaydet(); } finally { sbUyguluyor = false; }
      save("ir-sohbet-es", { s: r.surum, sil: bekleyenSil, hepsi: E2.hepsi === E.hepsi ? 0 : E2.hepsi });
      sbSon = Date.now();
      if (iz() !== onceIz) sohbetCiz();   // değişmediyse açık listeye dokunulmaz (kaydırılmış satır kapanmasın)
      if (degisti || !once !== !l.size) sohbetTazele();
      return true;
    } finally { sbKilit = false; if (sbTekrar) { sbTekrar = false; sohbetZamanla(600); } }
  }
  let sbUyguluyor = false, SOHBET_YENILE = false;
  // Açık AI sayfası yenilenir: kutuya yazılmakta olan metin kaybolmaz; üstünde pencere varsa pencere kapanınca
  function sohbetTazele() {
    if (routeNow().indexOf("#/ai") !== 0) return;
    if (document.getElementById("sheet")) { SOHBET_YENILE = true; return; }
    const q = document.getElementById("aiq"), v = q ? q.value : "", od = q && document.activeElement === q; soft();
    const y = document.getElementById("aiq"); if (y && v) y.value = v; if (y && od) y.focus({ preventScroll: true });
  }
  // Giriş: bu cihazdaki sohbetler hesaba taşınır; cihazda başka bir hesaptan kalan varsa bu hesaba karışmaz
  function sohbetGiris() {
    const h = sohbetHesap(), l = sohbetler(), k = l.filter(s => !s.h || s.h === h);
    save("ir-sohbet-es", {}); if (k.length !== l.length) { sohbetListeYaz(k); if (AI.id && !k.some(s => s.id === AI.id)) { AI = aiBos(); aiKaydet(); } }
    return sohbetEsitle();
  }
  /* Yeni sohbet kendiliğinden (önceki geçmişe düşer): uygulama ya da tarayıcı yeniden açılınca ve AI sayfasından yarım saatten uzun
     ayrı kalınınca. Kısa ara (mağazaya ya da Dipbu'nun başka sayfasına bakıp dönmek), sayfayı yenilemek ve aynı sekmede girişten
     dönmek sohbeti yerinde bırakır. AI sayfasının son görülme anı oturum deposunda; tarayıcı eski sekmeyi günler sonra geri açsa da
     süre geçmiş olur. */
  const AI_ARA = 30 * 60e3;
  const aiGorul = () => { try { sessionStorage.setItem("ir-ai-ot", String(Date.now())); } catch (e) {} };
  const aiAraUzun = () => { let t = 0; try { t = +sessionStorage.getItem("ir-ai-ot") || 0; } catch (e) {} return Date.now() - t > AI_ARA; };
  const aiAcik = () => routeNow().indexOf("#/ai") === 0;
  if (AI.m.length) { if (aiAraUzun()) yeniSohbet(); else aiKaydet(); }
  if (aiAcik()) aiGorul();
  window.addEventListener("pagehide", () => { if (aiAcik()) aiGorul(); });
  const aiDonus = () => {
    if (!aiAcik()) return;                      // başka sayfadayken süre işler; AI'a girince bakılır
    if (document.visibilityState !== "visible") { aiGorul(); return; }
    const uzun = aiAraUzun(); aiGorul();
    const q = document.getElementById("aiq");   // yarım yazı, beklenen cevap ya da açık pencere (giriş, Mankende gör) varsa dokunulmaz
    if (!uzun || !AI.m.length || AI.bekliyor || (q && q.value.trim()) || document.getElementById("sheet")) return;
    yeniSohbet(); render({ scroll: 0 });
  };
  document.addEventListener("visibilitychange", aiDonus);
  window.addEventListener("pageshow", e => { if (e.persisted) aiDonus(); });
  // Dipbu AI'a götüren bağlantılar (alt menü, ana sayfadaki kutu): kısa arada sohbet kaldığı yerde açılır, uzun aradan sonra yeni sohbet
  let AI_YERINDE = false;   // açılacak AI sayfası bıraktığın kaydırma konumunda açılsın (onRoute)
  document.addEventListener("click", e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href="#/ai"],a[href="/ai"]'); if (!a || routeNow().indexOf("#/ai") === 0) return;
    if (aiAraUzun() && !AI.bekliyor) yeniSohbet(); else AI_YERINDE = true;
    if (UYE && Date.now() - sbSon > 15e3) sohbetZamanla(100);
  }, true);
  // Geçmiş satırı sola kaydırılınca "Sil" açılır (dokunmatik); farede "Sil" satırın üstüne gelince görünür (CSS)
  (() => { const EN = 84; let on = null, x0 = 0, y0 = 0, b0 = 0, x = 0, kay = false, son = 0;
    const birak = el => { el.style.transition = ""; el.style.transform = ""; };
    document.addEventListener("pointerdown", e => { const el = e.pointerType !== "mouse" && e.target.closest && e.target.closest(".sg-on"); if (!el) return;
      document.querySelectorAll(".sg.acik").forEach(s => { if (s !== el.parentNode) s.classList.remove("acik"); });
      on = el; x0 = e.clientX; y0 = e.clientY; b0 = x = el.parentNode.classList.contains("acik") ? -EN : 0; kay = false; });
    document.addEventListener("pointermove", e => { if (!on) return; const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!kay) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; kay = true; on.style.transition = "none"; try { on.setPointerCapture(e.pointerId); } catch (er) {} }
      x = Math.min(0, b0 + dx); if (x < -EN) x = -EN + (x + EN) / 4; on.style.transform = "translateX(" + x + "px)"; });
    const bit = () => { if (!on) return; const el = on; on = null; if (!kay) return; son = Date.now(); el.parentNode.classList.toggle("acik", x < -EN / 2); birak(el); };
    document.addEventListener("pointerup", bit); document.addEventListener("pointercancel", bit);
    document.addEventListener("click", e => { const el = e.target.closest && e.target.closest(".sg-on"); if (!el) return;
      const s = el.parentNode, acik = s.classList.contains("acik"); if (Date.now() - son > 350 && !acik) return;
      e.preventDefault(); e.stopPropagation(); if (Date.now() - son > 350) s.classList.remove("acik"); }, true); })();
  if (window.DIPBU_TEST) window.DIPBU_TEST.sohbet = { liste: sohbetler, esitle: sohbetEsitle, ac: sohbetAc, yeni: yeniSohbet, es: sohbetEs };
  const CINS_AD = { kadin: "Kadın", erkek: "Erkek", cocuk: "Çocuk" };
  // Yazılandan cinsiyet, bütçe ve isteğin türü (kombin mi, ev ürünü mü) çıkarılır; eksikse soru sorulur
  function aiOku(text) {
    // "Halı saha" bir spor etkinliğidir, ev ürünü (halı) değil
    const Q = qParse(String(text || "").replace(/hal[ıi]\s*saha/gi, " ")), t = " " + norm(text) + " ";
    // "kız çocuğum için" çocuktur (kadın değil); kız ya da erkek olduğu da okunur
    const cocukMu = /\s(cocuk|bebek|kizim|kizima|kizimiz|oglum|ogluma|oglumuz|yegen|torun)/.test(t);
    /* Kişi: açık sözcük (kadın, bayan, erkek, bay) ya da "için"/yönelme ekiyle yazılan yakın ("annem için", "babama").
       "Annemle", "sevgilimle" kullanıcının kendi kombinidir; eş ve sevgili kadın da erkek de olabilir (kişi sorulur); "abiye", "bayram" kişi değildir. */
    const KADIN_KIM = /\s(bayan|bayanlar|hanim|hanimlar|hanimefendi|kadin|kadinlar)(a|e|in|icin)?\s|\s(annem|ablam|teyzem|halam|yengem|anneannem|babaannem|kayinvalidem|kiz arkadasim|kiz kardesim)(\s+icin|e|a|in|i)\s/;
    const ERKEK_KIM = /\s(bay|baylar|erkek|erkekler|beyefendi)(e|a|in|icin)?\s|\s(babam|abim|dayim|amcam|enistem|dedem|kayinpederim|erkek arkadasim|erkek kardesim)(\s+icin|e|a|in|i)\s/;
    const yakinK = KADIN_KIM.test(t) ? "kadin" : "", yakinE = ERKEK_KIM.test(t) ? "erkek" : "";
    const cins = cocukMu ? "cocuk" : Q.g && Q.g !== "all" ? Q.g : yakinK && !yakinE ? yakinK : yakinE && !yakinK ? yakinE : "";
    const cc = cocukMu ? (/\s(kiz|kizim|kizima|kizimiz)/.test(t) ? "kiz" : /\s(erkek|oglum|ogluma|oglumuz|oglan)/.test(t) ? "erkek" : "") : "";
    const ev = EVK.has(Q.kat) || /\s(nevresim|havlu|tabak|bardak|fincan|yemek takimi|perde|hali(?! saha)|kilim|kirlent|mutfak|dekor|ev icin|yatak|yastik|yorgan|battaniye|tencere|tava|vazo|mum)/.test(t);
    const kombin = /(kombin|ne giy|giyeyim|giysem|giyinsem|outfit|stil|tarz|mezuniyet|dugun|nisan|kina|is gorusme|toplanti|ofis|davet|parti|tatil|plaj|hafta sonu|dogum gunu|sevgililer|yilbasi|bayram|balo|konser|okul|universite|randevu|aksam yemegi|kamp|kayak|hediye|armagan|ne alsam|ne alayim|ne alabilirim)/.test(t) && !(/^(pijama|icgiyim)$/.test(Q.kat) && !/\s(giyeyim|giysem)/.test(t));   // "pijama kombini" pijama aramasıdır
    // "5.000 TL bütçeyle", "3 bin liralık bütçe": arama ayrıştırıcısının okumadığı bütçe kalıbı
    const tb = " " + norm(String(text || "").replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2")).replace(/(\d+)\s*bin\b/g, (m, a) => String(a * 1000)) + " ";
    // "3000 TL'ye", "1500 liraya", "10.000 TL davet kombini": kombin isteğinde yazılan tutar bütçedir ("üstü", "en az" yazıldıysa değil)
    const bm = tb.match(/\s(\d{3,6})\s*(?:tl|lira|₺)?\s*(?:lik|luk)?\s*butce/) || (kombin && !Q.min ? tb.match(/\s(\d{3,6})\s*(?:tl|lira|₺)/) : null);
    // Kombin sözcüğü yazıldıysa "ev için rahat kombin" ev eşyası değil kıyafettir
    return { cins, cc, butce: Q.max || (bm ? +bm[1] : 0), ev: ev && !(/\s(kombin|giy)/.test(t) && !EVK.has(Q.kat)), kombin };
  }
  /* ===== Kombin şablonları ve plan denetimi =====
     Etkinlik ve ortam metinden okunur. Her etkinliğin kadın, erkek, kız ve erkek çocuk için hazır parçaları vardır; iki iş görür:
     Dipbu AI'a ulaşılamazsa kombin bunlarla kurulur; model bir parçayı ortama uymayan seçerse (iş görüşmesine eşofman üstü,
     spor kombinine gömlek) o rolün parçası şablondan alınır. Parça: [kategori, tarif, renk, istenmeyen renk]. */
  let AY_DENEME = null;   // yayın testleri: bugünkü ay yerine (DIPBU_TEST.ai.ayAyarla)
  const BUGUN_AY = () => AY_DENEME !== null ? AY_DENEME : new Date(Date.now() + 3 * 3600e3).getUTCMonth();
  const AY_MEVSIM = a => a <= 1 || a === 11 ? "kis" : a <= 4 ? "ilkbahar" : a <= 7 ? "yaz" : "sonbahar";
  const MEVSIM = () => AY_MEVSIM(BUGUN_AY());
  /* Metindeki mevsim (v164; "tatil" artık kendiliğinden yaz değil). Sırayla:
     a) açık söz kazanır: yaz, yazlık, plaj, deniz, havuz, sıcak → yaz; kış, kayak, kar, soğuk → kış; mevsim adı (baharda,
        sonbaharda) o mevsim; ay adı (temmuzda, şubat tatili) o ay;
     b) yer adı varsa yer + ay (yazılan ay, yoksa bugünkü ay): kuzey yarımküre ılıman (New York, Paris, İstanbul, Bodrum, Antalya,
        Çeşme…) ayın mevsimi; yıl boyu sıcak (Dubai, Maldivler, Bali, Tayland, Mısır…) yaz; güney yarımküre (Avustralya, Güney Afrika,
        Arjantin…) altı ay kaydırılmış mevsim;
     c) "tatil" tek başına mevsim belirlemez: ipucu yoksa "" (çağıran bugünkü mevsimi kullanır).
     Döner { m, tatil, yer, ay }. */
  const AY_ADLARI = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
  const YER_SICAK = /\s(dubai|abu dabi|doha|katar|maldiv|bali|tayland|phuket|bangkok|pattaya|misir|hurghada|sarm|sharm|singapur|malezya|endonezya|lombok|sri lanka|zanzibar|karayip|kuba|dominik|cancun|meksika|miami|hawaii|filipin|vietnam|seysel|mauritius|kenya)/;
  const YER_GUNEY = /\s(avustralya|sydney|melbourne|brisbane|perth|yeni zelanda|guney afrika|cape town|johannesburg|arjantin|buenos aires|brezilya|rio de janeiro|sao paulo|sili|santiago|uruguay|patagonya)/;
  const YER_ILIMAN = /\s(new york|newyork|nyc|londra|london|paris|berlin|roma|amsterdam|istanbul|ankara|izmir|bursa|kapadokya|viyana|prag|budapeste|barselona|madrid|milano|venedik|floransa|munih|bruksel|kopenhag|stockholm|oslo|helsinki|moskova|tokyo|seul|pekin|toronto|chicago|boston|washington|los angeles|san francisco|lizbon|atina|dublin|edinburg|zurih|cenevre|bodrum|antalya|cesme|marmaris|fethiye|alanya|kusadasi|ayvalik|trabzon|avrupa|amerika|ingiltere|fransa|almanya|italya|ispanya|hollanda|japonya|kanada|isvicre|yunanistan)/;
  function mevsimMetin(text) {
    const ham = " " + String(text || "").toLocaleLowerCase("tr-TR") + " ", t = " " + norm(text || "").replace(/[.,;:!?()"]/g, " ") + " ";
    const tatil = /\s(tatil|seyahat|gezi\b|geziye|gezide|gezisi|balayi)/.test(t);
    const yazS = /\s(yaz|yazin|yazlik\w*|yaza|plaj\w*|deniz|denize|denizde|havuz\w*|sicak\w*)\s/.test(t), kisS = /\s(kis|kisin|kislik\w*|kayak\w*|kar|karda|karli|soguk\w*|ayaz)\s/.test(t);
    if (yazS !== kisS) return { m: yazS ? "yaz" : "kis", tatil, yer: false, ay: -1 };
    if (/\ssonbahar/.test(t)) return { m: "sonbahar", tatil, yer: false, ay: -1 };
    if (/\s(ilkbahar|baharda|baharin|bahar tatil|bahar kombin)/.test(t)) return { m: "ilkbahar", tatil, yer: false, ay: -1 };
    // Ay: "nisan" yalnızca ş'siz yazıldıysa ay (nişan değil); ek alabilir (temmuzda, şubat tatili, aralık ayında)
    let ay = AY_ADLARI.findIndex(a => new RegExp("\\s" + a + "(da|ta|de|te|ayi|ayinda|\\s)").test(t) && (a !== "nisan" || /nisan/.test(ham)));
    const yer = YER_SICAK.test(t) ? "sicak" : YER_GUNEY.test(t) ? "guney" : YER_ILIMAN.test(t) ? "iliman" : "";
    if (ay < 0 && !yer) return { m: "", tatil, yer: false, ay: -1 };
    const a = ay >= 0 ? ay : BUGUN_AY();
    return { m: yer === "sicak" ? "yaz" : yer === "guney" ? AY_MEVSIM((a + 6) % 12) : AY_MEVSIM(a), tatil, yer: !!yer, ay };
  }
  const MEVSIM_AD = { ilkbahar: "İlkbahar", yaz: "Yaz", sonbahar: "Sonbahar", kis: "Kış" };
  const ETKINLIK = [
    ["hediye", /\s(hediye|armagan|ne alsam|ne alayim|ne alabilirim|ne hediye)/, "gunluk", "Hediye fikirleri"],
    ["taziye", /\s(cenaze|taziye|mevlit|yas evi|bassagligi)/, "resmi", "Sade ve koyu kombin"],
    ["is", /\s(is gorusme|mulakat|toplanti|sunum|staj|is yeri|is icin|ise gid|ise giy|ise git|is (kombin|giyim|stil|elbise|gunu|seyahat|tarz)|is kiyafet|ofis|is yemegi|kurumsal|is hayati|patron)/, "resmi", "İş için şık kombin"],
    ["davet", /\s(dugun|nisan|kina|nikah|davet|soz |gala|balo|kokteyl|abiye|sunnet)/, "resmi", "Davet kombini"],
    ["mezuniyet", /\s(mezuniyet|kep |toren|resmi)/, "resmi", "Sade ve şık kombin"],
    ["kayak", /\s(kayak|ski |snowboard|uludag|palandoken|kartalkaya|erciyes|sarikamis)/, "spor", "Kayak kombini"],
    ["outdoor", /\s(kamp|doga|trekking|dag |dagda|dagcilik|hiking|orman|yuruyus parkuru|tirmanis)/, "spor", "Doğa kombini"],
    ["futbol", /\s(futbol|hali saha|halisaha|futsal|mac yap|maca gid|top oyna)/, "spor", "Halı saha kombini"],
    ["spor", /\s(spor |spora|sporda|spor salon|gym|fitness|antrenman|kosu|kosmak|kosuya|yoga|pilates|tenis|basketbol|voleybol|bisiklet|egzersiz|idman|maraton|crossfit|zumba|dans kursu)/, "spor", "Spor kombini"],
    ["yilbasi", /\s(yilbasi|yeni yil|new year)/, "sik", "Yılbaşı kombini"],
    ["sik", /\s(aksam yemegi|yemege|randevu|date|bulusma|dogum gunu|tiyatro|restoran|bayram|konser|opera|sergi|sik bir|sik kombin|parti|gece kulubu|eglence|sevgililer|yildonumu|brunch|yilbasi)(?<!\s(havuz|plaj|sahil) parti)/, "sik", "Şık kombin"],
    ["tatil", /\s(tatil|seyahat|gezi\b|geziye|gezide|gezisi|balayi)/, "gunluk", "Tatil kombini"],   // mevsimi metinden (mevsimMetin); etkinlikBul yaz/kış/günlük şablona çevirir
    ["yaz", /\s(plaj|deniz|havuz|yazlik|yaz |sicak)/, "gunluk", "Yaz kombini"],
    ["kis", /\s(kis |kislik|kar |soguk|ayaz|yagmur)/, "gunluk", "Kış kombini"],
    // Stil (etkinlik yazılmadıysa stilin kendi şablonu; etkinlikle birlikte yazıldıysa stil kuralı o etkinliğin parçalarını süzer: stilBul)
    ["sokak", /\s(sokak|street|streetwear|urban|skate|hip hop|hiphop)\s/, "gunluk", "Sokak stili kombin"],
    ["klasik", /\s(klasik|klas|zamansiz|old money)\s(?!(ayakkabi|gomlek|pantolon|ceket|saat|takim|kesim)\w*)/, "sik", "Klasik kombin"],
    ["sade", /\s(sade|minimal|minimalist|basic|yalin)\s/, "gunluk", "Sade kombin"],
    ["gunluk", /./, "gunluk", "Rahat günlük kombin"]];
  const COCUK_RESMI = [["gomlek", "beyaz gömlek", "beyaz"], ["pantolon", "lacivert kumaş pantolon", "lacivert"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"]];
  const KIZ_RESMI = [["elbise", "elbise", "", "siyah"], ["ayakkabi", "babet", ""]];
  const SABLON = {
    is: { erkek: [["ceket", "lacivert blazer ceket", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "gri kumaş pantolon", "gri"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"], ["aksesuar", "siyah deri kemer", "siyah"]],
      kadin: [["ceket", "siyah blazer ceket", "siyah"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "siyah kumaş pantolon", "siyah"], ["ayakkabi", "siyah loafer", "siyah"], ["canta", "siyah omuz çantası", "siyah"]], cocuk: COCUK_RESMI },
    davet: { erkek: [["takim", "lacivert takım elbise", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"], ["aksesuar", "lacivert kravat", "lacivert"]],
      kadin: [["elbise", "saten abiye elbise", "", "beyaz"], ["ayakkabi", "topuklu ayakkabı", ""], ["canta", "abiye el çantası", ""]], cocuk: COCUK_RESMI, cocuk_kiz: KIZ_RESMI },
    mezuniyet: { erkek: [["takim", "lacivert takım elbise", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"], ["aksesuar", "siyah deri kemer", "siyah"]],
      kadin: [["elbise", "midi elbise", ""], ["ayakkabi", "topuklu ayakkabı", "siyah"], ["canta", "el çantası", "siyah"]], cocuk: COCUK_RESMI, cocuk_kiz: KIZ_RESMI },
    taziye: { erkek: [["takim", "siyah takım elbise", "siyah"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"]],
      kadin: [["elbise", "siyah midi elbise", "siyah"], ["ayakkabi", "siyah babet", "siyah"], ["canta", "siyah omuz çantası", "siyah"]], cocuk: COCUK_RESMI,
      cocuk_kiz: [["elbise", "lacivert elbise", "lacivert"], ["ayakkabi", "siyah babet", "siyah"]] },
    sik: { erkek: [["gomlek", "açık mavi gömlek", "mavi"], ["pantolon", "bej chino pantolon", "bej"], ["ayakkabi", "kahverengi loafer", "kahve"], ["aksesuar", "kahverengi deri kemer", "kahve"]],
      kadin: [["bluz", "saten bluz", ""], ["pantolon", "siyah kumaş pantolon", "siyah"], ["ayakkabi", "topuklu ayakkabı", ""], ["canta", "omuz çantası", ""]],
      cocuk: [["gomlek", "gömlek", ""], ["pantolon", "chino pantolon", ""], ["ayakkabi", "sneaker", ""]], cocuk_kiz: [["elbise", "elbise", ""], ["ayakkabi", "babet", ""]] },
    spor: { erkek: [["tisort", "spor tişört", ""], ["pantolon", "siyah eşofman altı", "siyah"], ["ayakkabi", "koşu ayakkabısı", ""], ["canta", "spor çantası", ""]],
      kadin: [["tisort", "spor tişört", ""], ["spor", "siyah tayt", "siyah"], ["ayakkabi", "koşu ayakkabısı", ""], ["canta", "spor çantası", ""]],
      cocuk: [["tisort", "spor tişört", ""], ["pantolon", "eşofman altı", ""], ["ayakkabi", "spor ayakkabı", ""]] },
    futbol: { erkek: [["tisort", "spor tişört", ""], ["pantolon", "spor şort", ""], ["ayakkabi", "halı saha ayakkabısı", ""], ["canta", "spor çantası", ""]],
      kadin: [["tisort", "spor tişört", ""], ["pantolon", "spor şort", ""], ["ayakkabi", "halı saha ayakkabısı", ""], ["canta", "spor çantası", ""]],
      cocuk: [["tisort", "spor tişört", ""], ["pantolon", "spor şort", ""], ["ayakkabi", "halı saha ayakkabısı", ""]] },
    yilbasi: { kadin: [["elbise", "payetli elbise", "", "beyaz"], ["ayakkabi", "topuklu ayakkabı", "siyah"], ["canta", "abiye el çantası", ""], ["taki", "küpe", ""]],
      erkek: [["ceket", "kadife blazer ceket", ""], ["gomlek", "siyah gömlek", "siyah"], ["pantolon", "siyah kumaş pantolon", "siyah"], ["ayakkabi", "siyah loafer", "siyah"]],
      cocuk: [["gomlek", "gömlek", ""], ["pantolon", "kumaş pantolon", ""], ["ayakkabi", "klasik ayakkabı", ""]], cocuk_kiz: [["elbise", "tül elbise", ""], ["ayakkabi", "babet", ""]] },
    kayak: { erkek: [["mont", "kayak montu", ""], ["sweat", "polar sweatshirt", ""], ["pantolon", "kayak pantolonu", ""], ["bot", "kar botu", ""], ["aksesuar", "kayak eldiveni", ""]],
      kadin: [["mont", "kayak montu", ""], ["sweat", "polar sweatshirt", ""], ["pantolon", "kayak pantolonu", ""], ["bot", "kar botu", ""], ["aksesuar", "kayak eldiveni", ""]],
      cocuk: [["mont", "kayak montu", ""], ["sweat", "polar sweatshirt", ""], ["pantolon", "kayak pantolonu", ""], ["bot", "kar botu", ""], ["aksesuar", "kayak eldiveni", ""]] },
    outdoor: { erkek: [["mont", "outdoor mont", ""], ["tisort", "teknik tişört", ""], ["pantolon", "outdoor pantolon", ""], ["bot", "outdoor bot", ""], ["canta", "sırt çantası", ""]],
      kadin: [["mont", "outdoor mont", ""], ["tisort", "teknik tişört", ""], ["pantolon", "outdoor pantolon", ""], ["bot", "outdoor bot", ""], ["canta", "sırt çantası", ""]],
      cocuk: [["mont", "mont", ""], ["pantolon", "eşofman altı", ""], ["bot", "outdoor bot", ""]] },
    yaz: { erkek: [["gomlek", "keten gömlek", "beyaz"], ["pantolon", "bermuda şort", "bej"], ["ayakkabi", "beyaz sneaker", "beyaz"], ["aksesuar", "güneş gözlüğü", ""]],
      kadin: [["elbise", "yazlık elbise", ""], ["ayakkabi", "sandalet", ""], ["canta", "hasır çanta", ""], ["aksesuar", "güneş gözlüğü", ""]],
      cocuk: [["tisort", "tişört", ""], ["pantolon", "şort", ""], ["ayakkabi", "sandalet", ""]], cocuk_kiz: [["elbise", "elbise", ""], ["ayakkabi", "sandalet", ""]] },
    kis: { erkek: [["mont", "siyah mont", "siyah"], ["triko", "kazak", ""], ["pantolon", "mavi jean", "mavi"], ["bot", "kahverengi bot", "kahve"], ["aksesuar", "atkı", ""]],
      kadin: [["mont", "kaban", ""], ["triko", "kazak", ""], ["pantolon", "mavi jean", "mavi"], ["bot", "siyah çizme", "siyah"], ["aksesuar", "atkı", ""]],
      cocuk: [["mont", "mont", ""], ["sweat", "sweatshirt", ""], ["pantolon", "jean", "mavi"], ["bot", "bot", ""]] },
    hediye: { kadin: [["taki", "kolye", ""], ["canta", "omuz çantası", ""], ["aksesuar", "şal", ""], ["triko", "kazak", ""]],
      erkek: [["taki", "kol saati", ""], ["aksesuar", "deri kemer", ""], ["aksesuar", "deri cüzdan", ""], ["triko", "kazak", ""]],
      cocuk: [["sweat", "sweatshirt", ""], ["canta", "sırt çantası", ""], ["aksesuar", "şapka", ""]] },
    // Stil şablonları (işlev: mevsime göre; kışın kısa kollu yerine triko)
    sade: { kadin: m => [kisMi(m) ? ["triko", "bej triko kazak", "bej"] : ["tisort", "beyaz basic tişört", "beyaz"], ["pantolon", "siyah pantolon", "siyah"], kisMi(m) ? ["bot", "siyah bot", "siyah"] : ["ayakkabi", "beyaz sneaker", "beyaz"], ["canta", "siyah omuz çantası", "siyah"]],
      erkek: m => [kisMi(m) ? ["triko", "gri triko kazak", "gri"] : ["tisort", "beyaz basic tişört", "beyaz"], ["pantolon", "lacivert chino pantolon", "lacivert"], ["ayakkabi", "beyaz sneaker", "beyaz"]],
      cocuk: m => [kisMi(m) ? ["sweat", "sweatshirt", "gri"] : ["tisort", "tişört", "beyaz"], ["pantolon", "jean", "mavi"], ["ayakkabi", "sneaker", "beyaz"]] },
    klasik: { kadin: m => [kisMi(m) ? ["triko", "krem triko kazak", "beyaz"] : ["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "bej kumaş pantolon", "bej"], ["ayakkabi", "siyah loafer", "siyah"], ["canta", "kahverengi omuz çantası", "kahve"]],
      erkek: m => [kisMi(m) ? ["triko", "lacivert triko kazak", "lacivert"] : ["gomlek", "açık mavi oxford gömlek", "mavi"], ["pantolon", "gri kumaş pantolon", "gri"], ["ayakkabi", "kahverengi loafer", "kahve"], ["aksesuar", "kahverengi deri kemer", "kahve"]],
      cocuk: [["gomlek", "gömlek", "beyaz"], ["pantolon", "kumaş pantolon", "lacivert"], ["ayakkabi", "klasik ayakkabı", "siyah"]] },
    sokak: { kadin: [["sweat", "oversize sweatshirt", ""], ["pantolon", "kargo pantolon", ""], ["ayakkabi", "sneaker", ""], ["canta", "bel çantası", ""]],
      erkek: [["sweat", "kapüşonlu sweatshirt", ""], ["pantolon", "kargo pantolon", ""], ["ayakkabi", "sneaker", ""], ["canta", "bel çantası", ""]],
      cocuk: [["sweat", "sweatshirt", ""], ["pantolon", "jogger", ""], ["ayakkabi", "sneaker", ""]] },
    gunluk: { erkek: [["tisort", "beyaz tişört", "beyaz"], ["pantolon", "mavi jean", "mavi"], ["ayakkabi", "beyaz sneaker", "beyaz"]],
      kadin: [["tisort", "beyaz tişört", "beyaz"], ["pantolon", "mavi jean", "mavi"], ["ayakkabi", "beyaz sneaker", "beyaz"], ["canta", "omuz çantası", ""]],
      cocuk: [["tisort", "tişört", ""], ["pantolon", "jean", "mavi"], ["ayakkabi", "sneaker", ""]] } };
  /* Çekirdek ve isteğe bağlı parçalar (20 Aralık 2026). Çekirdek zorunludur: (üst + alt) ya da elbise ya da takım, artı ayakkabı.
     Dış giyim (kaban, mont, ceket) kendiliğinden eklenmez; kullanıcı yazdıysa, türü kendisi seçtiyse ya da istek dış mekân/soğuk
     içeriyorsa (kayak, kamp, "soğuk", "dışarıda"…) eklenir. "Kış" tek başına dış mekân sayılmaz (kış kombinine her seferinde kaban
     geliyordu). Bütçe varsa dış giyim ancak çekirdekten kalan bütçe yetiyorsa kalır (butceSigdir). Eklenmeyen dış giyim "Yakışır"
     satırında "+ Kaban / + Mont / + Ceket" olarak durur. Aksesuar (çanta, saat, takı, kemer, şapka, atkı): bütçe varsa kalan bütçeyi,
     yoksa kombindeki en pahalı giysinin fiyatını aşmaz (kombinSec); saat yalnızca kullanıcı isterse. */
  const DIS_ROL = /^(dis|ceket)$/, AKS_ROL = /^(canta|aks|taki)$/, GIYSI_ROL = /^(ust|alt|tek|takim|ceket|dis)$/;
  const DIS_BAGLAM = /\s(soguk|soguga|sogukta|soguktan|ayaz|ayazda|dondurucu|kar|karda|karli|karla|yagmur|yagmurda|yagmurlu|disari|disarida|disarda|acik hava|acik havada|dis mekan|dis mekanda|kamp|kampa|kampta|dag|daga|dagda|dagcilik|doga|dogada|dogaya|trekking|kayak|kayaga|kayakta|yuruyus|yuruyuse|yuruyuste)\s/;
  const disBaglam = (text, k) => k === "kayak" || k === "outdoor" || DIS_BAGLAM.test(" " + norm(text || "") + " ");
  const saatIstendi = text => /\s(saat|saati|saatle|kol saati)/.test(" " + norm(text || "") + " ");
  // Kışın dışarıda giyilen kombinde dış giyim (yalnızca istek dış mekân/soğuk içeriyorsa; davet ve törende mekâna gidip gelirken)
  const KIS_DIS = { davet: { erkek: ["mont", "siyah kaban", "siyah"], kadin: ["mont", "kaban", ""] }, mezuniyet: { erkek: ["mont", "lacivert kaban", "lacivert"], kadin: ["mont", "kaban", ""] },
    yilbasi: { erkek: ["mont", "kaban", ""], kadin: ["mont", "kaban", ""] }, is: { erkek: ["mont", "lacivert kaban", "lacivert"], kadin: ["mont", "kaban", ""] }, sik: { erkek: ["mont", "kaban", ""], kadin: ["mont", "kaban", ""], cocuk: ["mont", "mont", ""] },
    gunluk: { erkek: ["mont", "mont", ""], kadin: ["mont", "mont", ""], cocuk: ["mont", "mont", ""] } };
  /* Stil: resmi ve şık kombinde erkeğe takım elbise mi, ceket + pantolon mu, ceketsiz mi; kadına elbise mi, pantolon, etek ya da
     takım mı diye sorulur (her seferinde takım elbise ya da elbise gelmesin). "Fark etmez"de etkinliğe göre ağırlıklı seçilir. */
  const STIL_ETK = new Set(["is", "davet", "mezuniyet", "sik", "yilbasi"]);
  const STIL_SECENEK = { erkek: [["takim", "Takım elbise"], ["ceket", "Ceket + pantolon"], ["gomlek", "Ceketsiz"], ["fark", "Fark etmez"]],
    kadin: [["elbise", "Elbise"], ["pantolon", "Pantolon + üst"], ["etek", "Etek + üst"], ["takim", "Takım (ceket + pantolon)"], ["fark", "Fark etmez"]] };
  const STIL_AGIRLIK = { erkek: { is: { ceket: 6, takim: 4 }, davet: { takim: 6, ceket: 4 }, mezuniyet: { takim: 5, ceket: 5 }, sik: { gomlek: 5, ceket: 5 }, yilbasi: { ceket: 7, takim: 3 } },
    kadin: { is: { takim: 4, pantolon: 3, etek: 2, elbise: 1 }, davet: { elbise: 5, pantolon: 2, etek: 2, takim: 1 }, mezuniyet: { elbise: 4, pantolon: 2, etek: 2, takim: 2 },
      sik: { elbise: 4, pantolon: 3, etek: 3 }, yilbasi: { elbise: 5, pantolon: 3, etek: 2 } } };
  // Seçilen stil (fark etmezse etkinliğe göre ağırlıklı; testte ve günün kombininde verilen sayıyla)
  const stilSec = (cins, k, stil, rnd) => { if (stil && stil !== "fark") return stil; const w = (STIL_AGIRLIK[cins] || {})[k]; if (!w) return "";
    const top = Object.values(w).reduce((a, b) => a + b, 0); let r = (rnd != null ? rnd : window.DIPBU_TEST ? 0 : Math.random()) * top;
    for (const x in w) { r -= w[x]; if (r < 0) return x; } return Object.keys(w)[0]; };
  const SIYAH_KLASIK = ["ayakkabi", "siyah klasik ayakkabı", "siyah"], KEMER_S = ["aksesuar", "siyah deri kemer", "siyah"];
  const STIL_SABLON = {
    erkek: {
      takim: k => { const r = k === "yilbasi" ? "siyah" : "lacivert"; return [["takim", RENK_TR[r] + " takım elbise", r], ["gomlek", "beyaz klasik gömlek", "beyaz"], SIYAH_KLASIK, k === "davet" ? ["aksesuar", "lacivert kravat", "lacivert"] : KEMER_S]; },
      ceket: k => k === "yilbasi" ? SABLON.yilbasi.erkek
        : k === "sik" ? [["ceket", "lacivert blazer ceket", "lacivert"], ["gomlek", "açık mavi gömlek", "mavi"], ["pantolon", "bej chino pantolon", "bej"], ["ayakkabi", "kahverengi loafer", "kahve"], ["aksesuar", "kahverengi deri kemer", "kahve"]]
        : [["ceket", "lacivert blazer ceket", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "gri kumaş pantolon", "gri"], SIYAH_KLASIK, k === "davet" ? ["aksesuar", "lacivert kravat", "lacivert"] : KEMER_S],
      gomlek: k => k === "sik" ? SABLON.sik.erkek : k === "yilbasi" ? [["gomlek", "siyah gömlek", "siyah"], ["pantolon", "siyah kumaş pantolon", "siyah"], ["ayakkabi", "siyah loafer", "siyah"], KEMER_S]
        : [["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "lacivert kumaş pantolon", "lacivert"], SIYAH_KLASIK, KEMER_S] },
    kadin: {
      elbise: k => k === "davet" ? SABLON.davet.kadin : k === "yilbasi" ? SABLON.yilbasi.kadin
        : k === "is" ? [["elbise", "siyah midi elbise", "siyah"], ["ayakkabi", "siyah topuklu ayakkabı", "siyah"], ["canta", "siyah omuz çantası", "siyah"]]
        : [["elbise", "midi elbise", ""], ["ayakkabi", "topuklu ayakkabı", "siyah"], ["canta", k === "sik" ? "omuz çantası" : "el çantası", ""]],
      pantolon: k => k === "is" ? [["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "siyah kumaş pantolon", "siyah"], ["ayakkabi", "siyah loafer", "siyah"], ["canta", "siyah omuz çantası", "siyah"]]
        : [["bluz", "saten bluz", "", k === "davet" ? "beyaz" : ""], ["pantolon", "siyah kumaş pantolon", "siyah"], ["ayakkabi", "topuklu ayakkabı", "siyah"], ["canta", k === "davet" || k === "yilbasi" ? "abiye el çantası" : "omuz çantası", ""]],
      etek: k => k === "is" ? [["gomlek", "beyaz klasik gömlek", "beyaz"], ["elbise", "siyah midi etek", "siyah"], ["ayakkabi", "siyah topuklu ayakkabı", "siyah"], ["canta", "siyah omuz çantası", "siyah"]]
        : [["bluz", "saten bluz", "", k === "davet" ? "beyaz" : ""], ["elbise", k === "yilbasi" ? "payetli etek" : "midi etek", "", k === "davet" ? "beyaz" : ""], ["ayakkabi", "topuklu ayakkabı", "siyah"],
          ["canta", k === "davet" || k === "yilbasi" ? "abiye el çantası" : "omuz çantası", ""]],
      takim: k => { const r = k === "is" || k === "yilbasi" ? "siyah" : "bej";
        return [["ceket", RENK_TR[r] + " blazer ceket", r], ["pantolon", RENK_TR[r] + " kumaş pantolon", r], k === "is" ? ["gomlek", "beyaz klasik gömlek", "beyaz"] : ["bluz", "saten bluz", ""],
          ["ayakkabi", k === "is" ? "siyah loafer" : "topuklu ayakkabı", "siyah"], ["canta", k === "is" ? "siyah omuz çantası" : "el çantası", k === "is" ? "siyah" : ""]]; } } };
  /* Günlük, kış ve yaz kombininde de kadın elbise, pantolon ya da etek seçebilir (22 Aralık 2026). Yalnızca seçilince geçerli:
     seçmeyenin kombini eskisi gibi kurulur. m: mevsim. */
  const GUN_SABLON = { kadin: {
    elbise: (k, m) => k === "yaz" ? [["elbise", "beyaz yazlık elbise", "beyaz"], ["ayakkabi", "kahverengi sandalet", "kahve"], ["canta", "bej hasır çanta", "bej"]]
      : kisMi(m) ? [["elbise", "gri triko elbise", "gri"], ["bot", "siyah çizme", "siyah"], ["canta", "siyah omuz çantası", "siyah"]]
      : [["elbise", "midi elbise", ""], ["ayakkabi", "beyaz sneaker", "beyaz"], ["canta", "omuz çantası", ""]],
    pantolon: (k, m) => k === "yaz" ? [["gomlek", "beyaz keten gömlek", "beyaz"], ["pantolon", "bej keten pantolon", "bej"], ["ayakkabi", "kahverengi sandalet", "kahve"], ["canta", "bej hasır çanta", "bej"]]
      : kisMi(m) ? [["triko", "bej triko kazak", "bej"], ["pantolon", "siyah jean", "siyah"], ["bot", "siyah bot", "siyah"], ["canta", "siyah omuz çantası", "siyah"]]
      : [["tisort", "beyaz basic tişört", "beyaz"], ["pantolon", "mavi jean", "mavi"], ["ayakkabi", "beyaz sneaker", "beyaz"], ["canta", "siyah omuz çantası", "siyah"]],
    etek: (k, m) => k === "yaz" ? [["bluz", "beyaz bluz", "beyaz"], ["elbise", "bej midi etek", "bej"], ["ayakkabi", "kahverengi sandalet", "kahve"], ["canta", "bej hasır çanta", "bej"]]
      : kisMi(m) ? [["triko", "siyah triko kazak", "siyah"], ["elbise", "midi etek", ""], ["bot", "siyah çizme", "siyah"], ["canta", "siyah omuz çantası", "siyah"]]
      : [["tisort", "beyaz basic tişört", "beyaz"], ["elbise", "midi etek", ""], ["ayakkabi", "beyaz sneaker", "beyaz"], ["canta", "siyah omuz çantası", "siyah"]] } };
  const GUN_ETK = /^(gunluk|kis|yaz)$/;
  const turSablon = (c, k, stil, m) => !stil ? null : STIL_ETK.has(k) ? (STIL_SABLON[c] && STIL_SABLON[c][stil] ? STIL_SABLON[c][stil](k) : null)
    : GUN_ETK.test(k) && GUN_SABLON[c] && GUN_SABLON[c][stil] ? GUN_SABLON[c][stil](k, m) : null;
  /* Şablon çeşitleri (21 Aralık 2026): her etkinlik ve türün tek şablonu vardı, "günlük kombin" hep beyaz tişört + mavi jean'di.
     Temel şablon da çeşitlerden biridir; hangisi olduğu isteğin sayısından (rnd) çıkar: aynı istekte soru, mağaza listesi ve kombin
     aynı çeşidi kullanır. Anahtar: cins|etkinlik ya da cins|etkinlik|tür. m: yalnız bu mevsimlerde (k: kış ve sonbahar, y: yaz ve
     ilkbahar). Parça: kategori:renk:arama (arama renk adıyla birlikte yazılır). Günün kombini temel şablonla kalır. */
  const CESIT = {
    "kadin|gunluk": ["y pantolon:siyah:jean tisort:gri:basic tişört ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "tisort:siyah:basic tişört pantolon:bej:pantolon ayakkabi:beyaz:sneaker canta:siyah:omuz çantası",
      "y gomlek:mavi:gömlek pantolon:beyaz:jean ayakkabi:beyaz:sneaker canta:bej:omuz çantası", "y tisort:beyaz:tişört elbise:mavi:jean etek ayakkabi:beyaz:sneaker canta:siyah:omuz çantası",
      "k sweat:gri:sweatshirt pantolon:mavi:jean ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "k triko:bej:triko kazak pantolon:siyah:jean ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "k triko:lacivert:triko kazak pantolon:mavi:jean ayakkabi:siyah:loafer canta:siyah:omuz çantası"],
    "kadin|gunluk|elbise": ["y elbise:siyah:midi elbise ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "y elbise:mavi:elbise ayakkabi:beyaz:sneaker canta:bej:omuz çantası"],
    "kadin|gunluk|pantolon": ["y tisort:siyah:basic tişört pantolon:bej:pantolon ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "y gomlek:mavi:gömlek pantolon:beyaz:jean ayakkabi:beyaz:sneaker canta:bej:omuz çantası"],
    "kadin|gunluk|etek": ["y tisort:beyaz:tişört elbise:mavi:jean etek ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "y tisort:siyah:basic tişört elbise:bej:midi etek ayakkabi:beyaz:sneaker canta:siyah:omuz çantası"],
    "kadin|kis|elbise": ["elbise:siyah:triko elbise bot:siyah:bot canta:siyah:omuz çantası", "elbise:siyah:triko elbise bot:siyah:çizme canta:siyah:omuz çantası"],
    "kadin|kis|pantolon": ["triko:siyah:triko kazak pantolon:mavi:jean bot:siyah:bot canta:siyah:omuz çantası", "triko:beyaz:triko kazak pantolon:kahve:pantolon bot:kahve:bot canta:kahve:omuz çantası", "sweat:gri:sweatshirt pantolon:mavi:jean ayakkabi:beyaz:sneaker canta:siyah:omuz çantası"],
    "kadin|kis|etek": ["triko:bej:triko kazak elbise:siyah:midi etek bot:siyah:çizme canta:siyah:omuz çantası", "triko:siyah:triko kazak elbise:gri:midi etek bot:siyah:bot canta:siyah:omuz çantası"],
    "kadin|yaz|elbise": ["elbise:mavi:yazlık elbise ayakkabi:beyaz:sandalet canta:bej:hasır çanta"],
    "kadin|yaz|pantolon": ["tisort:beyaz:tişört pantolon:mavi:jean ayakkabi:kahve:sandalet canta:bej:hasır çanta"],
    "erkek|gunluk": ["tisort:siyah:basic tişört pantolon:bej:chino pantolon ayakkabi:beyaz:sneaker", "tisort:lacivert:tişört pantolon:mavi:jean ayakkabi:beyaz:sneaker", "tisort:beyaz:tişört pantolon:siyah:jean ayakkabi:siyah:sneaker",
      "y gomlek:mavi:gömlek pantolon:bej:chino pantolon ayakkabi:beyaz:sneaker", "y tisort:beyaz:polo tişört pantolon:lacivert:chino pantolon ayakkabi:beyaz:sneaker",
      "k sweat:gri:sweatshirt pantolon:siyah:jean ayakkabi:beyaz:sneaker", "k triko:lacivert:triko kazak pantolon:mavi:jean ayakkabi:beyaz:sneaker", "k gomlek:mavi:jean gömlek pantolon:bej:chino pantolon ayakkabi:beyaz:sneaker"],
    "kadin|kis": ["triko:bej:triko kazak pantolon:siyah:jean bot:siyah:bot aksesuar:gri:atkı", "elbise:gri:triko elbise bot:siyah:çizme canta:siyah:omuz çantası", "elbise:siyah:triko elbise bot:siyah:bot canta:siyah:omuz çantası",
      "sweat:gri:sweatshirt pantolon:mavi:jean ayakkabi:beyaz:sneaker aksesuar:siyah:atkı", "triko:siyah:triko kazak pantolon:mavi:jean bot:siyah:bot canta:siyah:omuz çantası",
      "triko:beyaz:triko kazak pantolon:kahve:pantolon bot:kahve:bot canta:kahve:omuz çantası", "triko:lacivert:triko kazak pantolon:gri:pantolon ayakkabi:siyah:loafer canta:siyah:omuz çantası"],
    "erkek|kis": ["sweat:gri:sweatshirt pantolon:siyah:jean bot:siyah:bot aksesuar:siyah:atkı", "triko:lacivert:triko kazak pantolon:siyah:jean ayakkabi:beyaz:sneaker aksesuar:gri:atkı", "triko:bej:triko kazak pantolon:lacivert:chino pantolon bot:kahve:bot",
      "triko:siyah:triko kazak pantolon:gri:chino pantolon bot:siyah:bot", "gomlek:kahve:oduncu gömlek pantolon:mavi:jean bot:kahve:bot", "triko:gri:triko kazak pantolon:mavi:jean ayakkabi:siyah:sneaker aksesuar:lacivert:atkı"],
    "kadin|yaz": ["gomlek:beyaz:keten gömlek pantolon:bej:keten pantolon ayakkabi:kahve:sandalet canta:bej:hasır çanta", "tisort:beyaz:tişört pantolon:mavi:jean şort ayakkabi:kahve:sandalet canta:bej:hasır çanta", "bluz:beyaz:bluz elbise:bej:midi etek ayakkabi:kahve:sandalet canta:bej:hasır çanta",
      "elbise:beyaz:yazlık elbise ayakkabi:kahve:sandalet canta:bej:hasır çanta", "elbise:mavi:yazlık elbise ayakkabi:beyaz:sandalet canta:bej:hasır çanta"],
    "erkek|yaz": ["tisort:beyaz:tişört pantolon:lacivert:bermuda şort ayakkabi:beyaz:sneaker aksesuar::güneş gözlüğü", "gomlek:mavi:gömlek pantolon:bej:bermuda şort ayakkabi:beyaz:sneaker aksesuar::güneş gözlüğü", "tisort:lacivert:polo tişört pantolon:beyaz:bermuda şort ayakkabi:beyaz:sneaker aksesuar::güneş gözlüğü",
      "gomlek:beyaz:keten gömlek pantolon:bej:keten pantolon ayakkabi:kahve:loafer aksesuar::güneş gözlüğü"],
    "kadin|spor": ["tisort:siyah:spor tişört spor:siyah:tayt ayakkabi:beyaz:koşu ayakkabısı canta:siyah:spor çantası", "tisort:beyaz:spor tişört spor:lacivert:tayt ayakkabi:beyaz:koşu ayakkabısı canta:siyah:spor çantası", "tisort:pembe:spor tişört spor:siyah:tayt ayakkabi:siyah:koşu ayakkabısı canta:siyah:spor çantası"],
    "erkek|spor": ["tisort:beyaz:spor tişört pantolon:gri:eşofman altı ayakkabi:beyaz:koşu ayakkabısı canta:siyah:spor çantası", "tisort:lacivert:spor tişört pantolon:siyah:eşofman altı ayakkabi:siyah:koşu ayakkabısı canta:siyah:spor çantası", "y tisort:siyah:spor tişört pantolon:siyah:spor şort ayakkabi::koşu ayakkabısı canta:siyah:spor çantası"],
    "kadin|is|takim": ["ceket:lacivert:blazer ceket pantolon:lacivert:kumaş pantolon gomlek:beyaz:klasik gömlek ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "ceket:siyah:blazer ceket pantolon:gri:kumaş pantolon gomlek:mavi:klasik gömlek ayakkabi:siyah:loafer canta:siyah:omuz çantası"],
    "kadin|is|pantolon": ["gomlek:mavi:klasik gömlek pantolon:lacivert:kumaş pantolon ayakkabi:siyah:loafer canta:siyah:omuz çantası", "gomlek:beyaz:klasik gömlek pantolon:gri:kumaş pantolon ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası",
      "k triko:bej:triko kazak pantolon:siyah:kumaş pantolon ayakkabi:siyah:loafer canta:siyah:omuz çantası", "bluz:siyah:bluz pantolon:bej:kumaş pantolon ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası"],
    "kadin|is|etek": ["gomlek:mavi:klasik gömlek elbise:lacivert:midi etek ayakkabi:siyah:loafer canta:siyah:omuz çantası", "k triko:siyah:triko kazak elbise:gri:midi etek ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "bluz:beyaz:bluz elbise:lacivert:midi etek ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası"],
    "kadin|is|elbise": ["elbise:lacivert:midi elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "elbise:gri:midi elbise ayakkabi:siyah:loafer canta:siyah:omuz çantası"],
    "erkek|is|ceket": ["ceket:gri:blazer ceket gomlek:mavi:klasik gömlek pantolon:lacivert:kumaş pantolon ayakkabi:kahve:klasik ayakkabı aksesuar:kahve:deri kemer", "ceket:siyah:blazer ceket gomlek:beyaz:klasik gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer",
      "ceket:lacivert:blazer ceket gomlek:mavi:klasik gömlek pantolon:gri:kumaş pantolon ayakkabi:kahve:klasik ayakkabı aksesuar:kahve:deri kemer", "ceket:lacivert:blazer ceket gomlek:beyaz:klasik gömlek pantolon:bej:kumaş pantolon ayakkabi:kahve:loafer aksesuar:kahve:deri kemer"],
    "erkek|is|takim": ["takim:gri:takım elbise gomlek:mavi:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer", "takim:siyah:takım elbise gomlek:beyaz:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer", "takim:lacivert:takım elbise gomlek:mavi:klasik gömlek ayakkabi:kahve:klasik ayakkabı aksesuar:kahve:deri kemer"],
    "erkek|davet|takim": ["takim:gri:takım elbise gomlek:beyaz:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:lacivert:kravat", "takim:siyah:takım elbise gomlek:beyaz:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:kravat", "takim:lacivert:takım elbise gomlek:mavi:klasik gömlek ayakkabi:kahve:klasik ayakkabı aksesuar:kahve:deri kemer"],
    "erkek|davet|ceket": ["ceket:siyah:blazer ceket gomlek:beyaz:klasik gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:kravat", "ceket:gri:blazer ceket gomlek:beyaz:klasik gömlek pantolon:lacivert:kumaş pantolon ayakkabi:kahve:klasik ayakkabı aksesuar:lacivert:kravat"],
    "erkek|mezuniyet|takim": ["takim:gri:takım elbise gomlek:beyaz:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer", "takim:siyah:takım elbise gomlek:beyaz:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer"],
    "erkek|mezuniyet|ceket": ["ceket:lacivert:blazer ceket gomlek:mavi:klasik gömlek pantolon:bej:kumaş pantolon ayakkabi:kahve:loafer aksesuar:kahve:deri kemer", "ceket:siyah:blazer ceket gomlek:beyaz:klasik gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer"],
    "erkek|sik|gomlek": ["gomlek:beyaz:gömlek pantolon:lacivert:chino pantolon ayakkabi:kahve:loafer aksesuar:kahve:deri kemer", "gomlek:siyah:gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:loafer aksesuar:siyah:deri kemer", "gomlek:beyaz:gömlek pantolon:gri:kumaş pantolon ayakkabi:siyah:loafer aksesuar:siyah:deri kemer",
      "k triko:lacivert:triko kazak pantolon:gri:kumaş pantolon ayakkabi:kahve:loafer aksesuar:kahve:deri kemer", "k triko:siyah:triko kazak pantolon:gri:kumaş pantolon ayakkabi:siyah:loafer aksesuar:siyah:deri kemer"],
    "erkek|sik|ceket": ["ceket:lacivert:blazer ceket gomlek:beyaz:gömlek pantolon:gri:kumaş pantolon ayakkabi:kahve:loafer aksesuar:kahve:deri kemer", "ceket:siyah:blazer ceket gomlek:beyaz:gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:loafer aksesuar:siyah:deri kemer", "ceket:gri:blazer ceket gomlek:siyah:gömlek pantolon:siyah:chino pantolon ayakkabi:siyah:loafer aksesuar:siyah:deri kemer"],
    "erkek|yilbasi|ceket": ["ceket:siyah:blazer ceket gomlek:beyaz:gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:klasik ayakkabı", "ceket:lacivert:blazer ceket gomlek:siyah:gömlek pantolon:siyah:kumaş pantolon ayakkabi:siyah:loafer", "ceket:siyah:blazer ceket triko:siyah:triko kazak pantolon:gri:kumaş pantolon ayakkabi:siyah:loafer"],
    "erkek|yilbasi|takim": ["takim:lacivert:takım elbise gomlek:beyaz:klasik gömlek ayakkabi:siyah:klasik ayakkabı aksesuar:siyah:deri kemer"],
    "kadin|davet|elbise": ["elbise:siyah:abiye elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:abiye el çantası", "elbise:lacivert:elbise ayakkabi:siyah:topuklu ayakkabı canta:gri:abiye el çantası", "elbise:yesil:abiye elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:abiye el çantası",
      "elbise:kirmizi:abiye elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:abiye el çantası", "elbise:pembe:elbise ayakkabi:bej:topuklu ayakkabı canta:bej:abiye el çantası"],
    "kadin|mezuniyet|elbise": ["elbise:siyah:midi elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:el çantası", "elbise:lacivert:elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:el çantası", "elbise:pembe:elbise ayakkabi:bej:topuklu ayakkabı canta:bej:el çantası", "elbise:mavi:elbise ayakkabi:beyaz:topuklu ayakkabı canta:beyaz:el çantası"],
    "kadin|sik|elbise": ["elbise:siyah:midi elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "elbise:kirmizi:midi elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "elbise:yesil:midi elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "k elbise:siyah:triko elbise bot:siyah:çizme canta:siyah:omuz çantası",
      "elbise:lacivert:midi elbise ayakkabi:siyah:topuklu ayakkabı canta:gri:omuz çantası"],
    "kadin|sik|pantolon": ["bluz:beyaz:bluz pantolon:siyah:kumaş pantolon ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "bluz:siyah:saten bluz pantolon:bej:kumaş pantolon ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "k triko:beyaz:triko kazak pantolon:bej:kumaş pantolon ayakkabi:siyah:loafer canta:kahve:omuz çantası",
      "bluz:yesil:saten bluz pantolon:siyah:kumaş pantolon ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "gomlek:beyaz:gömlek pantolon:gri:kumaş pantolon ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası"],
    "kadin|sik|etek": ["bluz:siyah:saten bluz elbise:bej:midi etek ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "bluz:beyaz:bluz elbise:siyah:midi etek ayakkabi:siyah:topuklu ayakkabı canta:siyah:omuz çantası", "k triko:bej:triko kazak elbise:siyah:midi etek bot:siyah:çizme canta:siyah:omuz çantası", "k triko:siyah:triko kazak elbise:kahve:midi etek bot:siyah:çizme canta:siyah:omuz çantası"],
    "kadin|yilbasi|elbise": ["elbise:siyah:payetli elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:abiye el çantası taki::küpe", "elbise:siyah:kadife elbise ayakkabi:siyah:topuklu ayakkabı canta:gri:abiye el çantası taki::küpe", "elbise:kirmizi:elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:abiye el çantası taki::küpe", "elbise:yesil:elbise ayakkabi:siyah:topuklu ayakkabı canta:siyah:abiye el çantası taki::küpe"],
    "kadin|sade": ["y tisort:siyah:basic tişört pantolon:bej:pantolon ayakkabi:beyaz:sneaker canta:siyah:omuz çantası", "k triko:gri:triko kazak pantolon:siyah:pantolon bot:siyah:bot canta:siyah:omuz çantası", "k triko:siyah:triko kazak pantolon:bej:pantolon bot:siyah:bot canta:siyah:omuz çantası"],
    "erkek|sade": ["y tisort:siyah:basic tişört pantolon:bej:chino pantolon ayakkabi:beyaz:sneaker", "k triko:siyah:triko kazak pantolon:gri:chino pantolon ayakkabi:beyaz:sneaker", "k triko:lacivert:triko kazak pantolon:bej:chino pantolon ayakkabi:beyaz:sneaker"],
    "kadin|klasik": ["gomlek:mavi:klasik gömlek pantolon:lacivert:kumaş pantolon ayakkabi:siyah:loafer canta:siyah:omuz çantası", "k triko:bej:triko kazak pantolon:siyah:kumaş pantolon ayakkabi:siyah:loafer canta:siyah:omuz çantası"],
    "erkek|klasik": ["gomlek:beyaz:klasik gömlek pantolon:lacivert:kumaş pantolon ayakkabi:kahve:loafer aksesuar:kahve:deri kemer", "k triko:gri:triko kazak pantolon:lacivert:kumaş pantolon ayakkabi:siyah:loafer aksesuar:siyah:deri kemer"],
    "kadin|sokak": ["sweat:siyah:oversize sweatshirt pantolon:bej:kargo pantolon ayakkabi:beyaz:sneaker canta:siyah:bel çantası", "sweat:gri:kapüşonlu sweatshirt pantolon:siyah:kargo pantolon ayakkabi:beyaz:sneaker canta:siyah:bel çantası"],
    "erkek|sokak": ["sweat:siyah:kapüşonlu sweatshirt pantolon:bej:kargo pantolon ayakkabi:beyaz:sneaker canta::bel çantası", "sweat:gri:kapüşonlu sweatshirt pantolon:siyah:kargo pantolon ayakkabi:siyah:sneaker canta::bel çantası"] };
  const CESIT_COZ = new Map();
  /* Çeşit satırı parçalara: "kategori:renk:arama kategori:…". Arama birden çok sözcük olabilir; yeni parça "kategori:" ile başlar. */
  function cesitCoz(t) {
    let r = CESIT_COZ.get(t); if (r) return r;
    const m = /^[ky] /.test(t) ? t[0] : ""; r = { m, l: t.slice(m ? 2 : 0).split(/ (?=[a-z]+:)/).map(p => { const [k, rk, a] = p.split(":"); return [k, (rk ? RENK_TR[rk] + " " : "") + a, rk]; }) };
    CESIT_COZ.set(t, r); return r;
  }
  // Etkinliğin çeşitlerinden biri (0: temel şablon → null). Sayı, tür seçimiyle aynı rnd'nin alt haneleri: ikisi birbirine bağlı çıkmaz
  function cesitSec(k, cins, stil, m, rnd) {
    if (!rnd) return null;
    const l = (CESIT[cins + "|" + k + "|" + stil] || (stil ? [] : CESIT[cins + "|" + k]) || []).map(cesitCoz).filter(x => !x.m || (x.m === "k") === kisMi(m)), i = Math.floor((rnd * 9973 % 1) * (l.length + 1));
    return i ? l[i - 1].l : null;
  }
  // Stil sorulur mu: kadın ya da erkek, resmi ya da şık etkinlik ve giysi yazılmamış ("takım elbiseyle", "kırmızı elbiseyle" yazdıysa sorulmaz)
  const stilSorulur = (text, cins) => (cins === "kadin" || cins === "erkek") && STIL_ETK.has(etkinlikBul(text).k) && !parcalarBul(text).some(p => !/^(aksesuar|taki|canta)$/.test(p.kategori));
  // Plan mevsimi: yaz tatili kombini aralıkta da yazlık, kış kombini temmuzda da kışlık
  const planMevsim = (k, mv) => mv || (k === "yaz" ? "yaz" : k === "kis" ? "kis" : MEVSIM());   // mv: kombinin mevsimi (kb.mevsim; v164)
  const TATIL_BASLIK = { yaz: "Yaz tatili kombini", kis: "Kış tatili kombini", ilkbahar: "İlkbahar tatili kombini", sonbahar: "Sonbahar tatili kombini" };
  const kisMi = m => m === "kis" || m === "sonbahar";
  const sablonParca = a => ({ kategori: a[0], arama: a[1], renk: a[2] || "", yok: a[3] || "", ana: true, sab: 1 });
  function etkinlikBul(text, ortamIpucu, mevZorla) {
    const t = " " + norm(text || "") + " ";
    let e = ETKINLIK.find(e => e[0] !== "gunluk" && e[1].test(t)), bulundu = !!e;
    if (!e && ORTAM_STIL[ortamIpucu]) e = ETKINLIK.find(e => e[2] === ortamIpucu && e[0] !== "kis" && e[0] !== "yaz" && e[0] !== "outdoor" && e[0] !== "tatil") || null;
    if (!e) e = ETKINLIK[ETKINLIK.length - 1];
    let k = e[0];
    // Mevsim: seçilen (Mevsim çipi), metinden (mevsimMetin) ya da bugünkü
    const mv = mevZorla || mevsimMetin(text).m, sm = mv || MEVSIM();
    // Tatil: mevsime göre yaz, kış ya da günlük şablon; başlık mevsimle ("Kış tatili kombini")
    if (k === "tatil") return { k: sm === "yaz" ? "yaz" : sm === "kis" ? "kis" : "gunluk", ortam: e[2], baslik: TATIL_BASLIK[sm], bulundu, tatil: 1, mevsim: sm };
    if (k === "gunluk" && sm === "kis") k = "kis";   // kış mevsiminde günlük kombin kışlık
    return { k, ortam: e[2], baslik: (ETKINLIK.find(x => x[0] === k) || e)[3], bulundu, mevsim: mv || "" };
  }
  /* dis: istek dış mekân/soğuk içeriyor (disBaglam): şablonun dış giyimi kalır, kışın kaban eklenir. Yoksa dış giyim çıkar;
     yalnızca kullanıcının kendi seçtiği türün ceketi kalır (stilAcik: "Ceket + pantolon", "Takım (ceket + pantolon)"). */
  function sablonKur(k, cins, cc, stil, mevsim, dis, stilAcik, rnd) {
    const c = cins === "kadin" || cins === "erkek" || cins === "cocuk" ? cins : "kadin", S = SABLON[k] || SABLON.gunluk;
    const m = mevsim || planMevsim(k), st = turSablon(c, k, stil, m), sade = k === "taziye" ? 2 : k === "is" ? 1 : 0;
    const temel = st || (c === "cocuk" && cc === "kiz" && S.cocuk_kiz) || S[c] || SABLON.gunluk[c];
    const tl_ = typeof temel === "function" ? temel(m) : temel, cs = cesitSec(k, c, st ? stil : "", m, rnd);
    let l = (cs ? tl_.filter(a => a[0] === "mont").concat(cs) : tl_).map(sablonParca);   // kış şablonunun montu çeşitte de kalır (dış mekân isteğinde)
    if (!dis) l = l.filter(p => !DIS_ROL.test(rolBul(p)) || (st && stilAcik && rolBul(p) === "ceket"));
    const kd = dis && (m === "kis" || m === "sonbahar") ? (KIS_DIS[k] || {})[c] : null;
    if (kd && !l.some(p => rolBul(p) === "dis")) l.push(Object.assign(sablonParca(kd), { ana: false }));
    return l.filter(p => PMAP[p.kategori]).map(p => Object.assign(p, { m }, sade ? { sade } : {}));
  }
  /* Modelin planını denetler: ortama uymayan parça (stili izin verilenlerden değilse) aynı rolün şablon parçasıyla değişir;
     aynı rolden ikinci parça alınmaz (iki gömlek, iki ayakkabı olmaz); giyim kombininde üst+alt ya da tek parça ve ayakkabı bulunur.
     Kullanıcının kendisi yazdıysa (ör. "takım elbiseyle sneaker") o parça kalır ve ortam süzgecinden geçmez. */
  function kombinDenetle(parcalar, ortam, cins, k, cc, istek) {
    const izin = ORTAM_STIL[ortam] ? ORTAM_STIL[ortam][1] : null, roller = new Set(), out = [], ti = " " + norm(istek || "") + " ";
    const m = planMevsim(k), sade = k === "taziye" ? 2 : k === "is" ? 1 : 0;
    // Dış giyim yalnızca kullanıcı yazdıysa ya da istek dış mekân/soğuk içeriyorsa; saat yalnızca istenirse (modelin kendi eklediği düşer)
    const dis = disBaglam(istek, k), yazilanRol = parcalarBul(istek).map(p => rolBul({ kategori: p.kategori, arama: p.ad }));
    // Rolün yedeği: önce bu etkinliğin şablonu, yoksa aynı ortamdaki öteki etkinliklerin şablonları (mezuniyette pantolon iş şablonundan)
    const sablonlar = [k || "gunluk"].concat(ETKINLIK.filter(e => e[2] === ortam && e[0] !== k).map(e => e[0])).map(kk => sablonKur(kk, cins, cc, "", null, dis || yazilanRol.some(r => DIS_ROL.test(r)))), sab0 = sablonlar[0];
    const yedek = r => { for (const sb of sablonlar) { const y = sb.find(s => rolBul(s) === r); if (y) return y; } return null; };
    // Uymayan üst ya da altın yerine: önce aynı rol; davette tişört+jean yerine elbise, takım elbise şablonunda jean yerine takım
    const yerine = r => {
      const kendi = sab0.find(s => rolBul(s) === r && !rolCakisir(r, roller)); if (kendi) return kendi;
      if (r === "alt" || r === "ust" || r === "ceket") {
        const tek = !roller.has("ust") && !roller.has("alt") && !roller.has("takim") && sab0.find(s => rolBul(s) === "tek"); if (tek) return tek;
        const tk = r !== "ust" && !roller.has("alt") && !roller.has("ceket") && !roller.has("tek") && sab0.find(s => rolBul(s) === "takim"); if (tk) return tk;
      }
      return rolCakisir(r, roller) ? null : yedek(r);
    };
    const bebek = cins === "cocuk" && /\sbebe(k|gim|gime)|\syenidogan/.test(ti);
    const ekle = (p, serbest) => { const r = rolBul(p); if (rolCakisir(r, roller)) return;
      const q = Object.assign({}, p, { o: serbest ? "" : ortam || p.o || "", m }); if (sade && !serbest) q.sade = sade; else delete q.sade; if (bebek) q.bebek = 1;
      // Taziyede renk koyu olur: modelin yazdığı kırmızı, pembe… siyaha döner, tarifteki parlak sözcükler düşer
      if (k === "taziye" && !serbest && !(q.kategori === "gomlek" && q.renk === "beyaz") && !KOYU_RENK.includes(q.renk)) {
        const P = renkPalet(), sozc = norm(q.arama || "").split(" ").filter(w => w && qRenkIdx(w) < 0 && !SADE_DEGIL.test(w));
        q.renk = "siyah"; q.yok = ""; q.arama = ["siyah"].concat(sozc).join(" ");
      }
      out.push(q); if (r) roller.add(r); };
    (parcalar || []).forEach(pc => {
      if (!pc || !PMAP[pc.kategori] || out.length >= 6) return;
      const rol = rolBul(pc), ta = norm(pc.arama || ""), [tur, st] = turStil(pc.kategori, ta, ta);
      if (rolCakisir(rol, roller)) return;
      if (DIS_ROL.test(rol) && !dis && !yazilanRol.includes(rol)) return;
      if (pc.kategori === "taki" && tur === "saat" && !saatIstendi(istek) && k !== "hediye") return;   // hediyede saat olağan fikir
      const re = tur && (TUR_RE[pc.kategori] || []).find(e => e[0] === tur), istendi = !!(re && st !== "x" && re[1].test(ti));
      if (!istendi && (st === "x" || (izin && !pc.sab && !izin.includes(st)))) { const y = rol ? yerine(rol) : null; if (y) ekle(y); return; }
      ekle(pc, istendi);
    });
    if (izin && out.some(p => { const r = rolBul(p); return r && r !== "aks" && r !== "taki" && r !== "canta"; })) {
      const tamamla = r => { if (!rolCakisir(r, roller)) { const y = yerine(r); if (y) ekle(y); } };
      if (!giyimTamam(roller)) {
        if (!roller.has("ust") && !roller.has("alt") && !roller.has("takim")) { const t = sab0.find(s => rolBul(s) === "tek"); if (t) ekle(t); }
        if (!giyimTamam(roller)) { tamamla("ust"); if (!roller.has("takim")) tamamla("alt"); }
      }
      tamamla("ayak");
      // Blazer ve kaban kendiliğinden eklenmez ("+ Ceket", "+ Kaban"); kışın dışarıda (dış mekân/soğuk istekte) kaban ya da mont
      if (dis && (m === "kis" || m === "sonbahar") && (KIS_DIS[k] || k === "kis") && !roller.has("dis")) tamamla("dis");
    }
    // En çok 6 parça: fazlası varsa önce takı, aksesuar ve çanta düşer
    while (out.length > 6) { let i = -1; for (const r of ["taki", "aks", "canta"]) { i = out.map(rolBul).lastIndexOf(r); if (i >= 0) break; } out.splice(i >= 0 ? i : out.length - 1, 1); }
    return out;
  }
  /* "Daha şık olsun" / "daha rahat olsun": kombinin ortamı bir basamak kayar (günlük → şık → resmi). Yeni ortamın
     şablonu kurulur, kilitli parçalar kalır. Model çalışırken de ortam böyle kayar; model yalnızca parçaları seçer. */
  const ORTAM_SIRA = ["gunluk", "sik", "resmi"];
  function ortamKaydir(text, ortam) {
    const t = " " + norm(text || "") + " ", yukari = /\s(daha (sik|resmi|klas|zarif|ozenli|abiye)|sik olsun|resmi olsun|klas olsun)/.test(t), asagi = /\s(daha (rahat|gunluk|spor|salas|sportif)|rahat olsun|gunluk olsun)/.test(t);
    if (!yukari && !asagi) return null;
    const i = ORTAM_SIRA.indexOf(ortam === "spor" ? "gunluk" : ortam || "gunluk"), j = Math.max(0, Math.min(2, i + (yukari ? 1 : -1)));
    if (i === j && ortam !== "spor") return { ortam: ORTAM_SIRA[j], k: null, ayni: true };
    const o = ORTAM_SIRA[j], k = o === "resmi" ? "mezuniyet" : o === "sik" ? "sik" : MEVSIM() === "kis" ? "kis" : "gunluk";
    return { ortam: o, k, baslik: (ETKINLIK.find(e => e[0] === k) || [])[3] || "Kombin" };
  }
  // Dipbu AI'a ulaşılamazken kombindeki değişiklik istekleri kendi kurallarımızla yapılır
  const DEG_ONERI = o => [o !== "resmi" ? "Daha şık olsun" : "", o !== "gunluk" && o !== "spor" ? "Daha rahat olsun" : "", "Renkli olsun", "Daha ucuz olsun"].filter(Boolean);
  function yerelDegisiklik(kb, text) {
    if (kb.slotlar.length && kb.slotlar.every(s => EVK.has(s.pc.kategori))) return "";   // ev kombininde ortam yok
    const t = " " + norm(text || "") + " ", kay = ortamKaydir(text, kb.ortam);
    if (kay && !kay.ayni) {
      const kilitli = kb.slotlar.filter(s => s.kilit), roller = new Set(kilitli.map(s => rolBul(s.pc)));
      const yeni = sablonKur(kay.k, kb.cins, kb.cc, kb.stil, null, !!kb.dis, !!kb.stilAcik).map(p => STIL_TANIM[kb.st] && p.sab ? Object.assign(p, { st: kb.st }) : p).filter(p => !roller.has(rolBul(p)) && !kilitli.some(s => rolCakisir(rolBul(p), new Set([rolBul(s.pc)])))).map(p => Object.assign(p, { o: kay.ortam }));
      kb.slotlar = kilitli.map(s => Object.assign(s, { pc: Object.assign({}, s.pc, { o: kay.ortam }) })).concat(yeni.map(pc => ({ pc, kilit: false, u: "" })));
      Object.assign(kb, { ortam: kay.ortam, k: kay.k, baslik: kay.baslik, sec: false }); delete kb.kid;
      return (kay.ortam === "resmi" ? "Kombini daha şık yaptım" : kay.ortam === "sik" ? (/rahat|gunluk/.test(t) ? "Kombini biraz daha rahat yaptım" : "Kombini daha şık yaptım") : "Kombini daha rahat yaptım") + (kilitli.length ? "; kilitli parçalar yerinde." : ".");
    }
    if (kay && kay.ayni) return kay.ortam === "resmi" ? "Kombin zaten resmi; parçaları “Değiştir” ile tek tek seçebilirsin." : "Kombin zaten rahat; istersen parçaları “Değiştir” ile seçebilirsin.";
    if (/\s(ucuz|ucuzlat|uygun fiyat|butceye uygun|daha az)/.test(t)) { kb.ucuz = 1; kb.renkli = 0; kb.sec = false; kb.slotlar.forEach(s => { if (!s.kilit) s.u = ""; }); return "Her parçada en uygun fiyatlıyı seçtim."; }
    if (/\s(renkli|canli|renk kat|renk ekle)/.test(t)) { kb.renkli = 1; kb.ucuz = 0; kb.sec = false; kb.slotlar.forEach(s => { delete s.renkliOldu; if (!s.kilit) s.u = ""; }); return "Ana parçaya canlı bir renk getirdim; diğerleri nötr kaldı."; }
    if (/\s(baska|farkli|yeni) (kombin|bir|parca|secenek)|\skaristir/.test(t)) { kombinKaristir(kb, (r => Array.isArray(r) ? r : findsRaw())(suzRows())); return "Kilitli olmayan parçaları değiştirdim."; }
    return "";
  }
  /* ===== Yerel anlama: isteği dil modeline (Dipbu AI) göndermeden kendi kurallarımızla anlamak =====
     Kombin kurma, kombinde değişiklik (renk, tür, ekle, çıkar, yerine) ve ürün araması kurallarla yapılır: anında ve
     ücretsiz. Model yalnızca bu kuralların anlamadığı istek için çağrılır. Ölçüm (18 Aralık 2026): bir model mesajı
     ≈ 2.400 tokenlık istem + 350 tokenlık cevap ≈ 100 neuron, yani bir manken görseli kadar; kombinin ürünlerini zaten
     katalogdan bu uygulama seçiyordu, model yalnızca parça listesini yazıyordu. */
  // [kök (norm, çok kelimeli olabilir), kategori, tarifte kullanılan ad]; uzun ifade önce denenir
  const PARCA_KOK = [["polo tisort", "tisort", "polo tişört"], ["polo yaka tisort", "tisort", "polo tişört"], ["takim elbise", "takim", "takım elbise"], ["esofman takimi", "spor", "eşofman takımı"], ["esofman alti", "pantolon", "eşofman altı"], ["kot pantolon", "pantolon", "kot pantolon"],
    ["kot ceket", "ceket", "kot ceket"], ["deri ceket", "ceket", "deri ceket"], ["spor ayakkabi", "ayakkabi", "spor ayakkabı"], ["kosu ayakkabisi", "ayakkabi", "koşu ayakkabısı"], ["klasik ayakkabi", "ayakkabi", "klasik ayakkabı"],
    ["el cantasi", "canta", "el çantası"], ["omuz cantasi", "canta", "omuz çantası"], ["sirt cantasi", "canta", "sırt çantası"], ["capraz canta", "canta", "çapraz çanta"], ["kol saati", "taki", "kol saati"], ["gunes gozlugu", "aksesuar", "güneş gözlüğü"],
    ["takim", "takim", "takım elbise"], ["blazer", "ceket", "blazer ceket"], ["ceket", "ceket", "ceket"], ["yelek", "ceket", "yelek"],
    ["mont", "mont", "mont"], ["kaban", "mont", "kaban"], ["palto", "mont", "palto"], ["parka", "mont", "parka"], ["trenckot", "mont", "trençkot"],
    ["pardosu", "mont", "pardösü"], ["pardesu", "mont", "pardösü"], ["yagmurluk", "mont", "yağmurluk"],
    ["gomlek", "gomlek", "gömlek"], ["tisort", "tisort", "tişört"], ["polo", "tisort", "polo tişört"], ["bluz", "bluz", "bluz"], ["tunik", "bluz", "tunik"], ["kazak", "triko", "kazak"], ["triko", "triko", "triko"],
    ["suveter", "triko", "süveter"], ["hirka", "triko", "hırka"], ["kardigan", "triko", "hırka"], ["cardigan", "triko", "hırka"],
    ["sweatshirt", "sweat", "sweatshirt"], ["hoodie", "sweat", "kapüşonlu sweatshirt"],
    ["pantolon", "pantolon", "pantolon"], ["jean", "pantolon", "jean"], ["jogger", "pantolon", "jogger pantolon"], ["chino", "pantolon", "chino pantolon"], ["sort", "pantolon", "şort"], ["bermuda", "pantolon", "bermuda şort"], ["tayt", "spor", "tayt"], ["kot", "pantolon", "kot pantolon"],
    ["elbise", "elbise", "elbise"], ["etek", "elbise", "etek"], ["tulum", "elbise", "tulum"],
    ["sneaker", "ayakkabi", "sneaker"], ["loafer", "ayakkabi", "loafer"], ["topuklu", "ayakkabi", "topuklu ayakkabı"], ["stiletto", "ayakkabi", "stiletto"], ["babet", "ayakkabi", "babet"], ["sandalet", "ayakkabi", "sandalet"], ["terlik", "ayakkabi", "terlik"], ["ayakkabi", "ayakkabi", "ayakkabı"],
    ["cizme", "bot", "çizme"], ["bot", "bot", "bot"],
    ["canta", "canta", "çanta"], ["cuzdan", "aksesuar", "cüzdan"], ["kartlik", "aksesuar", "kartlık"],
    ["kemer", "aksesuar", "kemer"], ["sapka", "aksesuar", "şapka"], ["kasket", "aksesuar", "kasket"], ["bere", "aksesuar", "bere"], ["atki", "aksesuar", "atkı"], ["sal", "aksesuar", "şal"], ["esarp", "aksesuar", "eşarp"],
    ["fular", "aksesuar", "fular"], ["boyunluk", "aksesuar", "boyunluk"], ["kravat", "aksesuar", "kravat"], ["papyon", "aksesuar", "papyon"], ["gozluk", "aksesuar", "güneş gözlüğü"], ["eldiven", "aksesuar", "eldiven"],
    ["saat", "taki", "kol saati"], ["kolye", "taki", "kolye"], ["kupe", "taki", "küpe"], ["bileklik", "taki", "bileklik"], ["yuzuk", "taki", "yüzük"]]
    .map(([kok, kategori, ad]) => ({ k: kok.split(" "), kategori, ad, kok }));
  const PARCA_EK = new Set(["", "i", "u", "a", "e", "yi", "yu", "ya", "ye", "ni", "nu", "nin", "nun", "in", "un", "si", "su", "la", "le", "yla", "yle", "li", "lu", "lar", "ler", "lari", "leri", "larla", "lerle", "lik", "luk", "da", "de", "ta", "te", "dan", "den", "imi", "umu", "ini", "unu", "im", "um"]);
  const RENK_ES = { siyah: "siyah", kara: "siyah", beyaz: "beyaz", ekru: "beyaz", krem: "beyaz", gri: "gri", fume: "gri", antrasit: "gri", lacivert: "lacivert", mavi: "mavi", indigo: "mavi",
    yesil: "yesil", haki: "yesil", kahve: "kahve", kahverengi: "kahve", taba: "kahve", camel: "kahve", bej: "bej", ten: "bej", vizon: "bej", kirmizi: "kirmizi", bordo: "kirmizi",
    pembe: "pembe", pudra: "pembe", fusya: "pembe", mor: "mor", lila: "mor", sari: "sari", hardal: "sari", altin: "sari", turuncu: "turuncu" };
  const PARCA_NITELIK = new Set(["deri", "keten", "kadife", "saten", "suet", "yun", "pamuklu", "payetli", "desenli", "cizgili", "ekose", "kareli", "puantiyeli", "cicekli", "kapusonlu", "oversize", "slim",
    "midi", "mini", "maxi", "uzun", "kisa", "klasik", "abiye", "kumas", "dugmeli", "fermuarli", "kolsuz", "askili", "denim", "outdoor", "kislik", "yazlik", "simli", "dantelli", "tul", "sifon", "polar", "sisme", "keten", "basic", "duz"]);
  // Kelimenin kökü verilen kök mü (ek almış olabilir: ceketi, çantayı, kazağı → kazak, gömleğe → gömlek)
  const kokEsit = (w, kok) => { if (w === kok) return true; const kk = /k$/.test(kok) ? [kok, kok.slice(0, -1) + "g"] : [kok]; return kk.some(k => w.startsWith(k) && PARCA_EK.has(w.slice(k.length))); };
  // Renk sözcüğünün Türkçe yazılışı (tarifte kullanıcının yazdığı renk korunur: bordo kazak, ekru çanta)
  const RENK_SOZ = { siyah: "siyah", kara: "siyah", beyaz: "beyaz", ekru: "ekru", krem: "krem", gri: "gri", fume: "füme", antrasit: "antrasit", lacivert: "lacivert", mavi: "mavi", indigo: "indigo",
    yesil: "yeşil", haki: "haki", kahve: "kahverengi", kahverengi: "kahverengi", taba: "taba", camel: "camel", bej: "bej", ten: "ten rengi", vizon: "vizon", kirmizi: "kırmızı", bordo: "bordo",
    pembe: "pembe", pudra: "pudra", fusya: "fuşya", mor: "mor", lila: "lila", sari: "sarı", hardal: "hardal", altin: "altın", turuncu: "turuncu" };
  // Renk sözcüğünün kökü (RENK_ES anahtarı): "kahverengiyi" → kahverengi, "bordoyu" → bordo
  const renkKok = w => { if (RENK_ES[w]) return w; let en = ""; for (const k in RENK_ES) if (w.startsWith(k) && k.length > en.length) en = k; return en; };
  const renkKelime = w => { if (!w) return ""; if (RENK_ES[w]) return RENK_ES[w]; if (/^kahve/.test(w)) return "kahve"; for (const k in RENK_ES) if (w.length > k.length && w.startsWith(k) && PARCA_EK.has(w.slice(k.length).replace(/^y/, ""))) return RENK_ES[k]; return ""; };
  // Metinde geçen parçalar: kategori, ad, rengi (hemen önünde ya da tek parçaysa metnin herhangi bir yerinde) ve nitelikleri (deri, keten…)
  function parcalarBul(text) {
    const w = norm(text || "").split(/[^a-z0-9]+/).filter(Boolean), out = [];
    for (let i = 0; i < w.length; i++) {
      const p = PARCA_KOK.find(p => p.k.every((k, j) => i + j < w.length && (j < p.k.length - 1 ? w[i + j] === k : kokEsit(w[i + j], k))));
      if (!p || (p.kok === "sal" && /^sali$/.test(w[i]) && /^(gunu|gun|aksami|sabahi|ogleden|gecesi|icin)$/.test(w[i + 1] || ""))) continue;   // "salı günü" şal değildir
      let renk = "", renkAd = ""; const nit = [];
      for (let j = i - 1; j >= Math.max(0, i - 3); j--) { const r = renkKelime(w[j]); if (r && !renk) { renk = r; renkAd = renkKok(w[j]); } else if (PARCA_NITELIK.has(w[j]) && !p.k.includes(w[j])) nit.unshift(w[j]); else if (!r) break; }
      out.push({ kategori: p.kategori, ad: p.ad, kok: p.kok, renk, renkAd, nit, i });
      i += p.k.length - 1;
    }
    return out;
  }
  const RENK_TR = { siyah: "siyah", beyaz: "beyaz", gri: "gri", lacivert: "lacivert", mavi: "mavi", yesil: "yeşil", kahve: "kahverengi", bej: "bej", kirmizi: "kırmızı", pembe: "pembe", mor: "mor", sari: "sarı", turuncu: "turuncu" };
  const NIT_TR = { kumas: "kumaş", deri: "deri", keten: "keten", kadife: "kadife", saten: "saten", suet: "süet", yun: "yün", pamuklu: "pamuklu", payetli: "payetli", desenli: "desenli", cizgili: "çizgili", ekose: "ekose", kareli: "kareli",
    puantiyeli: "puantiyeli", cicekli: "çiçekli", kapusonlu: "kapüşonlu", kisa: "kısa", uzun: "uzun", klasik: "klasik", dugmeli: "düğmeli", fermuarli: "fermuarlı", kolsuz: "kolsuz", askili: "askılı", kislik: "kışlık", yazlik: "yazlık", sisme: "şişme", duz: "düz" };
  // Tarif: kullanıcının renk sözcüğü (bordo, ekru, haki) korunur; yoksa paletin adı
  const renkYaz = p => p.renkAd && RENK_ES[p.renkAd] === p.renk ? RENK_SOZ[p.renkAd] : RENK_TR[p.renk];
  const parcaTarif = p => [p.renk ? renkYaz(p) : ""].concat((p.nit || []).map(n => NIT_TR[n] || n), p.ad).filter(Boolean).join(" ").replace(/(^|\s)(\S+) \2(?=\s|$)/g, "$1$2");
  // Metinde verilen sıradan (parcalarBul'un kelime sırası) sonraki ilk renk sözcüğünün kökü: "kazağı bordo yap" → bordo
  const renkSozcuk = (text, bas) => { const n = norm(text || "").split(/[^a-z0-9]+/).filter(Boolean); for (let j = bas; j < n.length; j++) if (renkKelime(n[j])) return renkKok(n[j]); return ""; };
  // Kullanıcının açıkça istediği tür ortama uymuyorsa (takım elbiseyle sneaker) parça ortam süzgecinden geçmez
  const istenenOrtam = (pc, ortam) => { const izin = ORTAM_STIL[ortam] ? ORTAM_STIL[ortam][1] : null, ta = norm(pc.arama || ""), st = turStil(pc.kategori, ta, ta)[1]; return izin && st && st !== "x" && (!izin.includes(st) || (st === "spor" && ortam !== "spor")) ? "" : ortam || ""; };
  const renksiz = a => String(a || "").split(" ").filter(x => x && !renkKelime(norm(x)) && norm(x) !== "rengi").join(" ");
  // Kombinde bu parçanın yeri: aynı kategori (aksesuar ve takıda aynı tür), yoksa aynı rol; takım elbisede ceket ve pantolon takımın kendisi
  function slotBul(kb, p) {
    const ozel = /^(aksesuar|taki)$/.test(p.kategori) || (p.kategori === "canta" && p.kok !== "canta");
    let i = kb.slotlar.findIndex(s => s.pc.kategori === p.kategori && (!ozel || norm(s.pc.arama || "").includes(p.kok.split(" ").pop().replace(/i$/, ""))));
    if (i < 0 && !/^(aksesuar|taki|canta)$/.test(p.kategori)) { const r = rolBul({ kategori: p.kategori, arama: p.ad }); i = r ? kb.slotlar.findIndex(s => rolBul(s.pc) === r) : -1; }
    if (i < 0 && (p.kategori === "ceket" || p.kategori === "pantolon")) i = kb.slotlar.findIndex(s => s.pc.kategori === "takim");
    return i;
  }
  const kbKaynak = () => { const rows = suzRows(); return Array.isArray(rows) ? rows : findsRaw(); };
  // Seçilen ürün istenen renkte mi (renk ürün verisinde yazıyorsa)
  const renkTuttu = (pc, kb) => { if (!pc.renk) return true; const l = kombinBul(pc, kbCins(kb), kbKaynak()); if (!l.length) return false; const i = renkPalet().findIndex(e => e[0] === pc.renk); return i < 0 || !!((l[0].rk || 0) & (1 << i)); };
  const BUYUK = s => s ? s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1) : s;
  const DEG_FIIL = /\s(yap|yapar misin|olsun|sec|degistir|getir|koy|ver|olarak|istiyorum|isterim)(\s|$)/;
  /* Kombinde değişiklik: "ceketi kahverengi yap", "ayakkabıyı sneaker yap", "pantolon yerine şort", "çantayı çıkar", "mont ekle".
     Döner: kullanıcıya yazılacak cümle; anlaşılmazsa boş. */
  function yerelParcaDegis(kb, text) {
    if (!kb || !kb.slotlar) return "";
    const t = " " + norm(text || "") + " ", P = parcalarBul(text);
    if (!P.length) return "";
    const cins = kbCins(kb), src = kbKaynak(), m = planMevsim(kb.k, kb.mevsim);
    const yeniPc = (p, eski) => { const pc = { kategori: p.kategori, arama: parcaTarif(p), renk: p.renk || "", yok: "", ana: eski ? eski.ana !== false : !/^(aksesuar|taki)$/.test(p.kategori), m };
      pc.o = istenenOrtam(pc, kb.ortam); if (eski && eski.sade && pc.o) pc.sade = eski.sade; return pc; };
    const yaz = (i, pc) => { const s = kb.slotlar[i]; Object.assign(s, { pc, u: "", sec: 0, kilit: false }); delete s.uOk; delete s.renkliOldu; kb.sec = false; };
    // X yerine Y
    const yer = t.indexOf(" yerine ");
    if (yer >= 0 && P.length >= 2) {
      const w = norm(text).slice(0, yer + 1).split(/[^a-z0-9]+/).filter(Boolean).length;
      const a = P.find(p => p.i < w), b = P.find(p => p.i >= w);
      if (a && b) {
        const i = slotBul(kb, a); if (i < 0) return "Kombinde " + a.ad + " yok; istersen “" + BUYUK(b.ad) + " ekle” yaz.";
        const pc = yeniPc(b, kb.slotlar[i].pc), R = new Set(kb.slotlar.filter((s, j) => j !== i).map(s => rolBul(s.pc)));
        if (rolCakisir(rolBul(pc), R)) return BUYUK(b.ad) + " bu kombindeki başka bir parçayla çakışıyor.";
        if (!kombinBul(pc, cins, src).length) return "Bu kombine uygun " + b.ad + " bulamadım.";
        yaz(i, pc); if (/^(takim|ceket|tek|ust|alt)$/.test(rolBul(pc))) kb.stil = ""; return BUYUK(a.ad) + " yerine " + parcaTarif(b) + " koydum.";
      }
    }
    // Çıkar
    if (/\s(cikar|cikart|kaldir|sil|istemiyorum|olmasin|gerek yok)/.test(t)) {
      const bul = P.map(p => [p, slotBul(kb, p)]).filter(x => x[1] >= 0), sil = bul.map(x => x[1]);
      if (!sil.length) return "Kombinde " + P[0].ad + " yok.";
      kb.slotlar = kb.slotlar.filter((s, i) => !sil.includes(i)); kb.sec = false;
      if (bul.some(x => /^(takim|ceket|tek|ust|alt)$/.test(rolBul({ kategori: x[0].kategori, arama: x[0].ad })))) kb.stil = "";   // giysi çıkınca seçilen stil bağlamaz
      return BUYUK([...new Set(bul.map(x => x[0].ad))].join(", ")) + " kombinden çıktı.";
    }
    // Ekle
    if (/\s(ekle|ilave|de olsun|da olsun|olsun da|ile tamamla)/.test(t)) {
      const p = P[0], ozel = /^(aksesuar|taki)$/.test(p.kategori);
      const var_ = ozel ? slotBul(kb, p) >= 0 : kb.slotlar.some(s => s.pc.kategori === p.kategori);
      if (var_) return "Kombinde zaten " + p.ad + " var; değiştirmek için “Değiştir”e dokun.";
      const pc = yeniPc(p, null), R = new Set(kb.slotlar.map(s => rolBul(s.pc)));
      if (rolCakisir(rolBul(pc), R)) return BUYUK(p.ad) + " bu kombindeki başka bir parçayla çakışıyor.";
      if (!kombinBul(pc, cins, src).length) return "Bu kombine uygun " + p.ad + " bulamadım.";
      kb.slotlar.push({ pc, kilit: false, u: "", sec: 0, elle: 1 }); kb.sec = false;
      return "Kombine " + parcaTarif(p) + " ekledim.";
    }
    // Renk ya da tür değişikliği: "ceketi kahverengi yap", "ayakkabıyı sneaker yap", "pantolon siyah olsun"
    if (!DEG_FIIL.test(t) && P.length < 2) return "";
    const hedef = P[0], i = slotBul(kb, hedef);
    if (i < 0) { const rk = renkSozcuk(text, hedef.i + 1); return DEG_FIIL.test(t) ? "Kombinde " + hedef.ad + " yok; eklemek için “" + BUYUK([rk ? RENK_SOZ[rk] : "", hedef.ad].filter(Boolean).join(" ")) + " ekle” yaz." : ""; }
    const eski = kb.slotlar[i].pc, ikinci = P.find((p, j) => j > 0 && rolBul({ kategori: p.kategori, arama: p.ad }) === rolBul({ kategori: hedef.kategori, arama: hedef.ad }));
    const rkAd = hedef.renk ? "" : renkSozcuk(text, hedef.i + 1), renkSonra = rkAd ? RENK_ES[rkAd] : "";
    const yeniRenk = (ikinci && ikinci.renk) || renkSonra || hedef.renk || "";
    const nit = (ikinci ? ikinci.nit : []).concat(norm(text).split(/[^a-z0-9]+/).slice(hedef.i + 1).filter(x => PARCA_NITELIK.has(x)));
    if (!ikinci && !yeniRenk && !nit.length) return "";
    const p = ikinci ? Object.assign({}, ikinci, { renk: yeniRenk, renkAd: ikinci.renkAd || (renkSonra ? rkAd : ""), nit: [...new Set(nit)] })
      : { kategori: eski.kategori, ad: renksiz(eski.arama) || hedef.ad, kok: hedef.kok, renk: yeniRenk || eski.renk || "", renkAd: renkSonra ? rkAd : hedef.renkAd || "", nit: [...new Set(nit)].filter(n => !norm(eski.arama || "").includes(n)) };
    const pc = yeniPc(p, eski);
    if (!ikinci) { pc.o = eski.o !== undefined ? eski.o : pc.o; if (eski.sade) pc.sade = eski.sade; }
    if (!kombinBul(pc, cins, src).length) return "Bu kombine uygun " + parcaTarif(p) + " bulamadım.";
    yaz(i, pc);
    return BUYUK(parcaTarif(p)) + " seçtim." + (pc.renk && !renkTuttu(pc, kb) ? " Bu renkte uygun ürün azdı; en yakınını koydum." : "");
  }
  /* Yeni kombin: etkinlik şablonu + yazılan parçalar ("siyah deri ceketle günlük kombin" → ceket siyah deri).
     Yazılan parça şablondaki aynı rolün yerine geçer, çakışan parçalar düşer (elbise istenince üst ve alt). */
  function aiYerelPlan(text, cins, cc, stil, rnd, mevZorla, temel) {   // temel: şablon çeşidi seçilmez (günün kombini)
    if (rnd === undefined) rnd = window.DIPBU_TEST ? 0 : Math.random();
    const c = cins === "kadin" || cins === "erkek" || cins === "cocuk" ? cins : "";
    if (!c) return null;
    let e = etkinlikBul(text, undefined, mevZorla);
    const bebek = c === "cocuk" && /\s(bebek|bebegim|bebegime|yenidogan)/.test(" " + norm(text) + " "), yazilan = parcalarBul(text);
    // Etkinlik yazılmadıysa ortam yazılan parçadan: "takım elbiseyle kombin" resmi, "tayt ve spor ayakkabıyla kombin" spor
    if (!e.bulundu && yazilan.length) {
      const st = yazilan.map(p => { const a = norm(parcaTarif(p)); return turStil(p.kategori, a, a)[1]; });
      const kk = st.includes("resmi") ? "mezuniyet" : st.filter(x => x === "spor").length >= 2 || (st.includes("spor") && yazilan.length === 1) ? "spor" : "";
      if (kk) e = { k: kk, ortam: kk === "mezuniyet" ? "resmi" : "spor", baslik: kk === "mezuniyet" ? "Şık kombin" : "Spor kombin", bulundu: false };
    }
    if (e.k === "hediye") e.ortam = "";   // hediye fikirleri kıyafet değil: ortam süzgeci yok (cüzdan, saat, şal)
    // Stil (sade, klasik, spor, sokak, şık; marka benzetmesi de): etkinlik yazılmadıysa stilin kendi şablonu, yazıldıysa o etkinliğin
    // şablonu stilin kuralıyla süzülür. Hediye fikirlerinde stil süzgeci yok.
    const stK = e.k === "hediye" ? "" : stilBul(text) || (STIL_TANIM[e.k] ? e.k : "");
    if (stK && !e.bulundu && SABLON[stK]) { const x = ETKINLIK.find(y => y[0] === stK); e = { k: stK, ortam: x ? x[2] : e.ortam, baslik: x ? x[3] : e.baslik, bulundu: true }; }
    const stilS = yazilan.some(p => !/^(aksesuar|taki|canta)$/.test(p.kategori)) ? "" : stilSec(c, e.k, stil, rnd);
    // Mevsim (v164): seçilen, metinden (açık söz, ay, yer + ay) ya da etkinliğin/bugünün; kışın tatilde dış giyim kalır
    const m = mevZorla || e.mevsim || mevsimMetin(text).m || planMevsim(e.k);
    const stilAcik = !!stil && stil !== "fark" && stilS === stil, dis = disBaglam(text, e.k) || (!!e.tatil && kisMi(m));   // türü kullanıcı mı seçti; dış giyim izni
    let parcalar = sablonKur(e.k, c, cc, stilS, m, dis, stilAcik, temel || (stK && stK !== e.k) ? 0 : rnd).map(p => Object.assign(p, { o: c === "cocuk" && e.ortam === "sik" && p.arama === "sneaker" ? "gunluk" : e.ortam }, bebek ? { bebek: 1 } : {}));
    if (bebek) parcalar = parcalar.map(p => p.kategori === "bot" ? Object.assign({}, p, { kategori: "ayakkabi", arama: "ayakkabı", renk: "" }) : p);   // bebekte bot yok denecek kadar az (çoğu ev botu)
    const sade = e.k === "taziye" ? 2 : e.k === "is" ? 1 : 0;
    yazilan.filter(p => !(c === "cocuk" && p.kategori === "takim")).forEach(p => {
      const pc = { kategori: p.kategori, arama: parcaTarif(p), renk: p.renk || "", yok: "", ana: !/^(aksesuar|taki)$/.test(p.kategori), m }, r = rolBul(pc);
      pc.o = istenenOrtam(pc, e.ortam); if (sade && pc.o) pc.sade = sade; if (bebek) pc.bebek = 1;
      const ozel = /^(aksesuar|taki|canta)$/.test(p.kategori);
      let i = parcalar.findIndex(q => q.kategori === p.kategori && (!ozel || p.kok === "canta" || norm(q.arama).includes(p.kok)));
      if (i < 0 && r && !ozel) i = parcalar.findIndex(q => rolBul(q) === r);
      if (i < 0 && (r === "ceket" || r === "dis")) i = parcalar.findIndex(q => /^(ceket|dis)$/.test(rolBul(q)));   // deri ceket istenince şablonun montu düşer
      if (i >= 0) {
        // Renk yazılmadıysa şablondaki aynı türün rengi kalır: "jean ile kombin" → mavi jean (pembe jean değil)
        const q = parcalar[i], ta = norm(renksiz(q.arama)), tb = norm(renksiz(pc.arama));
        if (!pc.renk && q.renk && q.kategori === pc.kategori && turStil(q.kategori, ta, ta)[0] === turStil(pc.kategori, tb, tb)[0]) { pc.renk = q.renk; pc.arama = RENK_TR[q.renk] + " " + renksiz(pc.arama); }
        parcalar[i] = pc; return;
      }
      parcalar = parcalar.filter(q => !rolCakisir(rolBul(q), new Set([r])) && !rolCakisir(r, new Set([rolBul(q)])));
      parcalar.push(pc);
    });
    /* Yalnızca renk yazıldıysa: siyah, beyaz, gri, lacivert, bej, kahverengi kombin baştan ayağa o renk (giysiler ve dış giyim);
       canlı renk ("kırmızı bir kombin") tek vurgu olarak üst parçaya ya da elbiseye, diğerleri nötr kalır. */
    if (!yazilan.length) {
      // "Kahve buluşması", "kahveye giderken" içecektir, kahverengi değil (kombin baştan ayağa kahverengi oluyordu)
      const rk = norm(text).replace(/\bkahve(ye|de|den|ci|cide|ciye)?\b(?=\s*(bulus|ic|mola|sohbet|keyf|randevu|date|gider|gitmek|cikar)|$)|\bkahve(ye|de|den|ci|cide|ciye|lik)\b/g, " ").split(/[^a-z0-9]+/).map(renkKelime).find(Boolean);
      const boya = q => { q.renk = rk; q.yok = ""; q.arama = RENK_TR[rk] + " " + renksiz(q.arama); q.renkIstek = 1; };   // kullanıcının rengi: bütçe için bırakılmaz
      if (rk && /^(siyah|beyaz|gri|lacivert|bej|kahve)$/.test(rk)) parcalar.filter(q => q.ana !== false && (rk === "siyah" ? /^(ust|alt|tek|takim|dis|ceket|ayak)$/ : /^(ust|alt|tek|takim|dis|ceket)$/).test(rolBul(q))).forEach(boya);
      else if (rk) { const ana = parcalar.find(q => /^(tek|ust)$/.test(rolBul(q))) || parcalar.find(q => q.ana !== false); if (ana) boya(ana); }
    }
    // Yazılan parça elbiseli çeşitle çakıştı ("bordo kazak" + triko elbise: altsız kalırdı): temel şablonla kurulur
    if (rnd && !temel && yazilan.length && e.k !== "hediye" && !giyimTamam(new Set(parcalar.map(rolBul)))) return aiYerelPlan(text, cins, cc, stil, rnd, mevZorla, true);
    // Stilin kuralı şablon parçalarına yazılır (kombinBul süzer); kullanıcının yazdığı parça süzülmez
    if (stK) parcalar.forEach(p => { if (p.sab && !(c === "cocuk" && rolBul(p) === "ayak")) p.st = stK; });   // çocuğun ayakkabısı stil süzgecine girmez (erkek çocukta şık ayakkabı yok; kız babeti geliyordu)
    const stAd = stK ? STIL_TANIM[stK].ad : "", baslik = stK && !norm(e.baslik).includes(norm(stAd)) ? e.baslik + " · " + stAd.toLocaleLowerCase("tr-TR") : e.baslik;
    return { baslik, parcalar: parcalar.slice(0, 6), ortam: e.ortam, k: e.k, stil: stilS, stilAcik, dis, st: stK, mevsim: m };
  }
  /* ===== İstekteki seçimler (22 Aralık 2026) =====
     Yazılan her seçim uygulanır, uygulanamayan açıkça yazılır: istenmeyen parça ve renk ("topuklu olmasın", "ceketsiz"), mağaza ve
     marka ("Koton'dan", "adidas ayakkabı ile"), çocuğun yaşı, "ucuz", "renkli". Döner: temiz (istenmeyen parça çıkarılmış metin),
     olm, olmRk, magS, marka, parcaMar [kategori, kök, marka], yas, not (uygulanamayanlar). */
  const OLMASIN = /^(olmasin|olmadan|istemiyorum|istemem|istemiyoruz|istemez|giymem|giymiyorum|giymez|sevmem|sevmiyorum|sevmiyor|haric|disinda|degil)$/;
  const YOK_MAGAZA = [["zara", "Zara"], ["mango", "Mango"], ["h m", "H&M"], ["bershka", "Bershka"], ["stradivarius", "Stradivarius"], ["pull bear", "Pull&Bear"], ["massimo dutti", "Massimo Dutti"], ["lc waikiki", "LC Waikiki"], ["lcw", "LC Waikiki"],
    ["defacto", "DeFacto"], ["trendyol", "Trendyol"], ["ipekyol", "İpekyol"], ["beymen", "Beymen"], ["boyner", "Boyner"], ["vakko", "Vakko"], ["mudo", "Mudo"], ["penti", "Penti"], ["ltb", "LTB"], ["uniqlo", "Uniqlo"], ["primark", "Primark"], ["kigili", "Kiğılı"],
    ["altinyildiz", "Altınyıldız"], ["ramsey", "Ramsey"], ["derimod", "Derimod"], ["deichmann", "Deichmann"], ["decathlon", "Decathlon"], ["shein", "Shein"], ["oxxo", "Oxxo"], ["oysho", "Oysho"], ["beymen", "Beymen"]];
  const TARZ_YOK = /\s(y2k|vintage|retro|gotik|bohem|boho|cottagecore|grunge|preppy|dark academia|punk|western|kovboy)\s/;
  const MARKA_SOZ = new Set(["inci", "only", "mavi", "essence", "arena", "html", "parfum", "downtown", "quantum", "gs", "lip", "eclipse", "frozen", "carrera", "rider", "dynamic", "mango"]);
  let MARKALAR = null;   // [normal ad, görünen ad, mağaza kimliği]; uzun ad önce
  function markaListe(src) {
    if (MARKALAR && MARKALAR.src === src) return MARKALAR.l;
    const n = new Map(), l = Object.keys(BRANDS).map(s => [qTemiz(norm(BRANDS[s].name)).trim(), BRANDS[s].name, s]).filter(e => e[0].length > 2);
    l.push(["marks spencer", "Marks & Spencer", "ms"], ["marks and spencer", "Marks & Spencer", "ms"], ["colins", "Colin's", "colins"], ["us polo", "U.S. Polo Assn.", ""]);
    src.forEach(x => { if (!EVK.has(x.p) && x.b) n.set(x.b, (n.get(x.b) || 0) + 1); });
    n.forEach((k, b) => { const a = qTemiz(norm(b)).trim(); if (k >= 20 && a.length > 2 && !MARKA_SOZ.has(a) && !renkKelime(a) && !l.some(e => e[0] === a)) l.push([a, b, ""]); });
    l.sort((a, b) => b[0].length - a[0].length); if (Array.isArray(src)) MARKALAR = { src, l }; return l;
  }
  const markaUyar = (x, m) => m[2] ? x.s === m[2] : (" " + qTemiz(norm(x.b || "")).trim() + " ").includes(" " + m[0] + " ");
  function istekOku(text, src) {
    const w = qTemiz(norm(text || "")).trim().split(" ").filter(Boolean), t = " " + w.join(" ") + " ", at = new Set(), olm = [], out = { temiz: String(text || ""), olm, olmRk: 0, magS: "", marka: null, parcaMar: [], yas: 0, not: [], ucuz: 0, renkli: 0, tes: 0 };
    const ekle = (a, i, j) => { const p = parcalarBul(a)[0]; if (!p) return false; olm.push({ kategori: p.kategori, kok: p.kok }); for (let k = i; k <= j; k++) at.add(k); return true; };
    w.forEach((s, i) => {
      if (/^topuksuz/.test(s)) { ekle("topuklu", i, i); return; }
      const siz = s.match(/^([a-z]{3,})(siz|suz)$/); if (siz && ekle(siz[1], i, i)) return;
      if (!OLMASIN.test(s)) return;
      let j = i - 1; if (/^(giymek|giyinmek|olarak)$/.test(w[j] || "")) j--;
      let bas = -1;
      for (; j >= 0; j--) {
        const iki = j ? w[j - 1] + " " + w[j] : "", P2 = iki ? parcalarBul(iki) : [];
        if (P2.length === 1 && P2[0].kok.includes(" ") && ekle(iki, j - 1, j)) { bas = --j; continue; }
        if (ekle(w[j], j, j)) { bas = j; continue; }
        const r = renkKelime(w[j]); if (r) { out.olmRk |= renkBit(r); at.add(j); bas = j; continue; }
        if (/^(ve|veya|ya|da|de|hic|bir|renk|renkli)$/.test(w[j])) continue;
        break;
      }
      if (bas >= 0) at.add(i);
    });
    if (at.size) out.temiz = w.filter((_, i) => !at.has(i)).join(" ");
    // Mağaza ve marka: hemen ardından parça geliyorsa ("adidas ayakkabı") yalnız o parça, yoksa bütün kombin
    let k = t;
    markaListe(src).forEach(m => { const re = new RegExp(" " + m[0] + "(?:n?[dt][ae]n?|n[iu]n|[iu]n)? (?:(?:dan|den|tan|ten|ndan|nden|da|de|nda|nde|nin|nun|marka|magazasi|magazasindan|magazasinda) )*", ""), e = re.exec(k); if (!e) return;
      const son = k.slice(e.index + e[0].length), P = parcalarBul(son.split(" ").slice(0, 3).join(" "))[0], dan = /(dan|den|tan|ten|magazasi\w*|nda|nde) $/.test(e[0]);
      k = k.slice(0, e.index) + " | " + son;
      if (P && P.i <= 1 && !dan) out.parcaMar.push({ kategori: P.kategori, kok: P.kok, m }); else if (m[2]) out.magS = out.magS || m[2]; else out.marka = out.marka || m; });
    const yok = YOK_MAGAZA.filter(m => new RegExp(" " + m[0] + "(?:dan|den|nin|da|de)? (?!tarz|stil|gibi|hava|esin)").test(k))   // "Zara tarzı" mağaza değil tarz isteğidir (stilBul)
      .map(m => m[1]);
    if (yok.length) out.not.push(yok[0] + " Dipbu’da yok; kombini buradaki mağazalardan kurdum.");
    const ys = t.match(/ (\d{1,2}) yas/); if (ys && +ys[1] >= 1 && +ys[1] <= 15) out.yas = +ys[1];
    if (/\s(ucuz|ucuza|en ucuz|uygun fiyat\w*|hesapli|ekonomik)\s/.test(t)) out.ucuz = 1; else if (/\s(renkli|rengarenk|canli renk\w*)\s/.test(t)) out.renkli = 1;
    if (/\s(tesettur\w*|kapali giyim)\s/.test(t)) { out.tes = 1; out.not.push("Uzun kollu ve uzun boy ürünleri adlarına bakarak seçtim; almadan önce ürün sayfasından kontrol et."); }
    if (/\s(hamile\w*|gebe\w*)\s/.test(t)) out.not.push("Hamile giyim ürünü yeterli değil; bu kombin hamile giyimi değildir.");
    if (/\sbuyuk beden/.test(t)) out.not.push("Büyük beden için bedenini yaz (örneğin 48 ya da 3XL); o bedeni olan ürünlerden kurayım.");
    const tz = t.match(TARZ_YOK); if (tz) out.not.push("“" + BUYUK(tz[1]) + "” tarzını henüz ayırt edemiyorum; kombini bu tarza göre seçmedim.");
    return out;
  }
  // İstenmeyen parça: plandaki parça ve katalogdaki ürün
  const OLM_GENEL = { canta: "canta", mont: "mont", takim: "takim", "takim elbise": "takim" };
  const olmPc = (o, pc) => { const a = " " + norm(pc.arama || "") + " "; return OLM_GENEL[o.kok] ? pc.kategori === OLM_GENEL[o.kok] : o.kok === "ceket" ? /^(ceket|takim)$/.test(pc.kategori) : o.kok === "elbise" ? rolBul(pc) === "tek" : o.kok === "pantolon" ? /^(pantolon|spor)$/.test(pc.kategori) && !/ (etek|sort) /.test(a) :
    /^(jean|kot|kot pantolon)$/.test(o.kok) ? / (jean|kot|denim) /.test(a) : /^(topuklu|stiletto)$/.test(o.kok) ? / (topuklu|stiletto) /.test(a) : a.includes(" " + o.kok); };
  const olmUrun = (o, x) => { const a = qAd(x); if (OLM_GENEL[o.kok] || /^(elbise|pantolon|ceket)$/.test(o.kok)) return false; const tur = urunTS(x)[0];
    return /^(topuklu|stiletto)$/.test(o.kok) ? tur === "topuklu" || /\b(topuklu|stiletto)\b/.test(a) : /^(jean|kot|kot pantolon)$/.test(o.kok) ? tur === "jean" || /\b(jean|kot|denim)\b/.test(a) : new RegExp("\\b" + o.kok).test(a); };
  const OLM_YEDEK = { topuklu: ["ayakkabi", "babet"], stiletto: ["ayakkabi", "babet"], cizme: ["bot", "bot"], bot: ["ayakkabi", "sneaker"], sneaker: ["ayakkabi", "loafer"], "spor ayakkabi": ["ayakkabi", "loafer"], loafer: ["ayakkabi", "ayakkabı"], babet: ["ayakkabi", "loafer"],
    jean: ["pantolon", "chino pantolon"], kot: ["pantolon", "chino pantolon"], "kot pantolon": ["pantolon", "chino pantolon"], kazak: ["sweat", "sweatshirt"], triko: ["sweat", "sweatshirt"], sweatshirt: ["triko", "kazak"], gomlek: ["triko", "kazak"], tisort: ["gomlek", "gömlek"], bluz: ["gomlek", "gömlek"], tayt: ["pantolon", "eşofman altı"] };
  // aiYerelPlan + istekteki seçimler (I: istekOku). Kural: önce aynı planda karşılığı, olmazsa istenmeyen parçasız başka tür; isteğe bağlı parça düşer.
  function istekPlan(I, cins, cc, stil, rnd, mevZorla, temel) {
    const evde = /\sev(de|imde)?\s(icin|giy|kombin|rahat|otur)/.test(" " + norm(I.temiz) + " ") && !parcalarBul(I.temiz).length, t = I.temiz + (evde ? " sweatshirt eşofman altı terlik" : "");
    // Yazlık parça yazıldıysa (şort, sandalet) kombin de yazlık: kışın şortla bot gelmez
    if (!mevZorla && !mevsimMetin(t).m) { const K = parcalarBul(t).map(p => p.kok); if (K.some(k => /^(sort|bermuda|sandalet)$/.test(k))) mevZorla = "yaz"; else if (K.some(k => /^polo/.test(k))) mevZorla = "ilkbahar"; }
    const kur = (st, r, tm) => { const p = aiYerelPlan(t, cins, cc, st, r, mevZorla, tm); if (!p) return null;
      p.parcalar = p.parcalar.map(q => { const o = I.olm.find(o => olmPc(o, q)), y = o && OLM_YEDEK[o.kok]; if (!y || I.olm.some(o2 => olmPc(o2, { kategori: y[0], arama: y[1] }))) return q;
        const rk = q.renk && !(I.olmRk & renkBit(q.renk)) ? q.renk : ""; return Object.assign({}, q, { kategori: y[0], renk: rk, arama: (rk ? RENK_TR[rk] + " " : "") + y[1] }); })
        .filter(q => !(I.olm.some(o => olmPc(o, q)) && /^(ceket|dis|canta|aks|taki)$/.test(rolBul(q))));
      if (evde) p.parcalar = p.parcalar.filter(q => rolBul(q) !== "aks");
      if (I.olmRk) p.parcalar = p.parcalar.map(q => q.renk && (I.olmRk & renkBit(q.renk)) ? Object.assign({}, q, { renk: "", arama: renksiz(q.arama) }) : q);
      p.ihlal = p.parcalar.filter(q => I.olm.some(o => olmPc(o, q))).length + (giyimTamam(new Set(p.parcalar.map(rolBul))) || p.k === "hediye" ? 0 : 1); return p; };
    let p = kur(I.tes && cins === "kadin" ? "pantolon" : stil, rnd, temel); if (!p) return null;
    if (p.ihlal && I.olm.length) for (const st of Object.keys(TUR_AD_KISA[cins] || {}).concat(["fark"])) { let b = null; for (const r of [0, .15, .3, .45, .6, .75, .9]) { const q = kur(st, r); if (q && !q.ihlal) { b = q; break; } } if (b) { p = b; break; } }
    I.parcaMar.forEach(m => { const q = p.parcalar.find(q => q.kategori === m.kategori && norm(q.arama).includes(m.kok)) || p.parcalar.find(q => q.kategori === m.kategori); if (q) q.mar = m.m; });
    return p;
  }
  // Çocuk bedeni yaşa uyar mı: true, false ya da null (bedeni yaş olarak yazmıyor)
  const yasUyar = (x, yas) => { let v = null; for (const s of x.szt || []) { if (s[0] !== "c") continue; const a = norm(s.slice(2)), n = (a.match(/\d+/g) || []).map(Number); if (!n.length || /[a-z]/.test(a.replace(/yas|yrs?|ay|y|m/g, ""))) continue;
      const k = /ay|m$/.test(a) ? 12 : 1, lo = n[0] / k, hi = n[n.length - 1] / k; if (hi > 17) continue; if (yas >= lo && yas <= hi) return true; v = false; } return v; };
  // Tesettür: açık kol, açık omuz, kısa boy olmaz; elbise ve etek adında uzun boy yazmalı
  const TES_ACIK = /\b(kolsuz|askili|straplez|mini|kisa|crop|dekolte\w*|yirtmac\w*|sort|kapri|bermuda|transparan|seffaf|tul|omuz\w*|halter|bustiyer|body|atlet|sirt\w*|file|dantel\w*|bodycon|tayt|slip|v yaka)\b/;
  const tesUyar = (x, rol) => { const a = qAd(x); if (/^(ust|alt|tek|takim)$/.test(rol) && TES_ACIK.test(a)) return false; const uzunKol = /\buzun kol/.test(a), uzunBoy = /\b(uzun(?! kol)|maxi|maksi)\b/.test(a);
    return rol === "tek" ? uzunKol && uzunBoy : rol === "ust" ? uzunKol || x.p === "triko" || x.p === "sweat" : rol === "alt" && x.p === "elbise" ? uzunBoy : true; };
  // Panodaki dürüstlük satırları: uygulanamayan istek, bedeni/markası/yaşı tutmayan parça (gösterilen ürünün kendi verisinden)
  function istekNotu(kb, secilen) {
    const ve = l => l.length > 1 ? l.slice(0, -1).join(", ") + " ve " + l[l.length - 1] : l[0] || "", ad = o => pSlotAd(o.s).toLocaleLowerCase("tr-TR"), out = (kb.nt || []).slice(), bd = kb.beden || [], P = secilen.filter(o => !o.s.kilit && o.x);
    const yok = P.filter(o => bedenUyar(o.x, bd) === false);
    if (yok.length) { const rakam = l => l.some(v => /^g:\d+$/.test(v)), harf = l => l.some(v => /^g:\d?x*[sml]$/i.test(v)), ba = bedenAdi(bd);
      const sis = yok.filter(o => szGroup(o.x) === "g" && ((rakam(bd) && !harf(bd) && harf(o.x.szt) && !rakam(o.x.szt)) || (harf(bd) && !rakam(bd) && rakam(o.x.szt) && !harf(o.x.szt)))), kal = yok.filter(o => !sis.includes(o));
      if (sis.length) out.push(BUYUK(ve(sis.map(ad))) + (rakam(bd) ? " S, M, L gibi harf bedenle satılıyor; " : " 38, 40 gibi rakam bedenle satılıyor; ") + "karşılığını ürün sayfasındaki beden tablosundan seç.");
      if (kal.length) out.push(BUYUK(ve(kal.map(ad))) + " için seçtiğin beden (" + ba + ") stokta görünmüyor; “Değiştir”le başka model seçebilirsin."); }
    const m = P.filter(o => { const k = o.s.pc.mar || kb.marka; return k && !markaUyar(o.x, k); });
    if (m.length) { const g = {}; m.forEach(o => { const a = (o.s.pc.mar || kb.marka)[1]; (g[a] = g[a] || []).push(ad(o)); }); for (const a in g) out.push(BUYUK(a) + " markasında bu kombine uygun " + ve(g[a]) + " bulamadım; başka markadan seçtim."); }
    const y = kb.yas ? P.filter(o => yasUyar(o.x, kb.yas) === false) : []; if (y.length) out.push(BUYUK(ve(y.map(ad))) + " için " + kb.yas + " yaş bedeni stokta görünmüyor.");
    return out;
  }
  /* Kurulmuş kombine sonradan yazılan seçim (22 Aralık 2026): "koton'dan olsun", "M beden", "3000 TL'yi geçmesin", "topuklu olmasın",
     "siyah olsun", "elbise istiyorum", "erkek için yap". Eskiden çoğu ya hiç uygulanmıyor ya ürün aramasına gidiyordu; istenmeyen parça
     yerine yenisi konmadan çıkarılıyordu (altsız, ayakkabısız kombin). Değişmeyen parçaların ürünü yerinde kalır. Döner: cevap ya da "". */
  function yerelSecim(kb, text) {
    if (!kb.slotlar.length || kb.slotlar.every(s => EVK.has(s.pc.kategori)) || kb.k === "hediye") return "";
    const src = kbKaynak(), I = istekOku(text, src), e = aiOku(text), Q = qParse(text), t = " " + norm(text) + " ", P = parcalarBul(I.temiz), ist = kb.ist || kb.baslik || "", ad = [];
    if (e.kombin) return "";
    const plan = (I2, stil) => { const p = istekPlan(Object.assign({ temiz: ist, olm: kb.olm || [], olmRk: kb.olmRk || 0, parcaMar: [], tes: kb.tes || 0 }, I2), kb.cins, kb.cc, stil || (kb.stilAcik ? kb.stil : "fark"), window.DIPBU_TEST ? 0 : Math.random(), kb.mevsim || undefined); if (!p || !p.parcalar.length) return false;
      const kilitli = kb.slotlar.filter(s => s.kilit), R = new Set(kilitli.map(s => rolBul(s.pc)));
      kb.slotlar = kilitli.concat(p.parcalar.filter(q => !R.has(rolBul(q)) && !rolCakisir(rolBul(q), R)).map(q => kb.slotlar.find(s => !s.kilit && s.pc.kategori === q.kategori && s.pc.arama === q.arama) || { pc: q, kilit: false, u: "" }));
      Object.assign(kb, { sec: false, stil: p.stil || kb.stil }); return true; };
    if (I.olm.length || I.olmRk) {
      kb.olm = (kb.olm || []).concat(I.olm); if (I.olmRk) kb.olmRk = (kb.olmRk || 0) | I.olmRk;
      const bozuk = s => !s.kilit && (kb.olm.some(o => olmPc(o, s.pc) || (s._x && olmUrun(o, s._x))) || (kb.olmRk && ((s._x && (s._x.rk || 0) & kb.olmRk) || (s.pc.renk && renkBit(s.pc.renk) & kb.olmRk))));
      const once = kb.slotlar.filter(bozuk).map(s => pSlotAd(s).toLocaleLowerCase("tr-TR"));
      if (!once.length) return I.olm.some(o => /^(topuklu|stiletto)$/.test(o.kok)) ? "Bu ürünlerin bilgisinde topuklu yazmıyor; yeni seçimlerde de topuklu önermem." : "Kombinde zaten yok; yeni seçimlerde de önermem.";
      if (kb.slotlar.some(s => !s.kilit && (kb.olm.some(o => olmPc(o, s.pc)) || (s.pc.renk && renkBit(s.pc.renk) & kb.olmRk)))) plan({});
      kb.slotlar.forEach(s => { if (bozuk(s)) Object.assign(s, { u: "", s: "", uOk: 0, uX: null, sec: 0 }); }); kb.sec = false;
      return "Tamam, " + (once.length > 1 ? once.slice(0, -1).join(", ") + " ve " + once[once.length - 1] : once[0]) + " yerine isteğine uyanı seçtim.";
    }
    if (P.length === 1 && /\s(olsun|istiyorum|isterim|giymek|giyeyim|yap)\s/.test(t) && !/\s(yerine|ekle|cikar|kaldir)/.test(t) && !/^(aksesuar|taki|canta)$/.test(P[0].kategori)) {
      const tur = { elbise: "elbise", etek: "etek", pantolon: "pantolon", takim: "takim", "takim elbise": "takim", ceket: "ceket" }[P[0].kok], turVar = tur && !P[0].renk && !P[0].nit.length && (turSecenek(kb) || []).some(x => x[0] === tur), mar = I.parcaMar[0];
      const i = kb.slotlar.findIndex(s => s.pc.kategori === P[0].kategori && norm(s.pc.arama).includes(P[0].kok));
      if (i >= 0 && mar && !kb.slotlar[i].kilit) { const s = kb.slotlar[i]; s.pc = Object.assign({}, s.pc, { mar: mar.m }); Object.assign(s, { u: "", s: "", uOk: 0, uX: null, sec: 0 }); kb.sec = false; return BUYUK(P[0].ad) + " için " + mar.m[1] + " ürünlerine baktım."; }
      const rkVar = norm(text).split(/[^a-z0-9]+/).some(renkKelime);
      if (i >= 0 && !rkVar && !P[0].nit.length && !/\syap\s/.test(t)) return "Kombinde zaten " + P[0].ad + " var; başka model için “Değiştir”e dokun.";
      if (i < 0 && slotBul(kb, P[0]) >= 0 && (rkVar || /\syap\s/.test(t))) return "";   // "ceketi kahverengi yap": takımın rengi (yerelParcaDegis)
      if (i < 0 && kb.slotlar.some(s => s.kilit && (rolBul(s.pc) === rolBul({ kategori: P[0].kategori, arama: P[0].ad })))) return "";
      if (i < 0 && (turVar ? plan({}, tur) : plan({ temiz: ist + " " + parcaTarif(P[0]), parcaMar: I.parcaMar }))) { if (turVar) kb.stilAcik = 1; return "Kombini " + (turVar ? TUR_AD_KISA[kb.cins][tur].toLocaleLowerCase("tr-TR") : parcaTarif(P[0])) + " ile yeniden kurdum."; }
      return "";
    }
    if (P.length || (Q.kat && !I.marka && !I.magS)) return "";   // "3000 TL altı siyah bot" ürün aramasıdır
    if (e.cins && (e.cins !== kb.cins || (e.cc && e.cc !== kb.cc)) && /\s(icin|yap|olsun|giyecek|kombin)/.test(t)) {
      if (e.cins === "cocuk" && !e.cc) return "";
      const eski = Object.assign({}, kb); Object.assign(kb, { cins: e.cins, cc: e.cc || "", mevsim: "", stilAcik: 0 }); AI.bil.beden = undefined; if (!plan({})) { Object.assign(kb, eski); return ""; }
      Object.assign(kb, { beden: undefined, mag: undefined, yas: I.yas || 0, mnk: undefined }); kbYenidenSec(kb); return "Kombini " + (e.cins === "cocuk" ? (e.cc === "kiz" ? "kız çocuk" : "erkek çocuk") : CINS_AD[e.cins].toLocaleLowerCase("tr-TR")) + " için yeniden kurdum.";
    }
    const bd = kb.cins === "cocuk" ? [] : bedenOku(text);
    if (bd.length) { const tr = new Set(bd.map(b => b[0])); kb.beden = (kb.beden || []).filter(b => !tr.has(b[0])).concat(bd); ad.push(bedenAdi(kb.beden) + (kb.beden.some(b => b[0] === "g") ? " beden" : "")); }
    const but = Q.max || e.butce || +((" " + norm(String(text).replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2")) + " ").match(/\s(\d{3,6})\s*(?:tl|lira|₺)/) || [])[1] || 0;
    if (but && !Q.min) { kb.butce = AI.bil.butce = but; ad.push(tl(but) + " bütçe"); }
    if (I.magS) { AI.bil.magS = kb.magS = I.magS; AI.bil.mag = ""; kb.mag = undefined; kb.marka = null; ad.push(BRANDS[I.magS].name + " mağazası"); }
    else if (I.marka) { kb.marka = I.marka; ad.push(I.marka[1] + " markası"); }
    if (I.yas && kb.cins === "cocuk") { kb.yas = I.yas; ad.push(I.yas + " yaş"); }
    if (ad.length) { kbYenidenSec(kb); if (kb.mag === "" && kb.butce) butcePlani(kb, src); return "Kombini " + ad.join(", ") + " için yeniden seçtim."; }
    if (I.not.length && /dan|den|olsun/.test(t)) return I.not[0].replace("; kombini buradaki mağazalardan kurdum", "; kombin değişmedi");
    const rk = norm(text).split(/[^a-z0-9]+/).map(renkKelime).filter(Boolean);
    if (rk.length === 1 && DEG_FIIL.test(t) && plan({ temiz: ist.split(/\s+/).filter(w => !renkKelime(norm(w))).join(" ") + " " + RENK_TR[rk[0]] })) return "Kombini " + RENK_TR[rk[0]] + " ağırlıklı yeniden kurdum.";
    return "";
  }
  const istekUygula = (kb, I) => { if (I.olm.length) kb.olm = I.olm; if (I.olmRk) kb.olmRk = I.olmRk; if (I.marka) kb.marka = I.marka; if (I.yas && kb.cins === "cocuk") kb.yas = I.yas; if (I.tes && kb.cins === "kadin") kb.tes = 1;
    if (I.ucuz) kb.ucuz = 1; if (I.renkli) kb.renkli = 1; const nt = I.not.filter(n => kb.cins === "kadin" || !/^(Uzun kollu|Hamile)/.test(n)); if (nt.length) kb.nt = nt; };
  const yerelPlanCevap = (plan) => { const l = plan.parcalar.filter(p => p.ana !== false).map(p => p.arama.toLocaleLowerCase("tr-TR")), ek = plan.parcalar.filter(p => p.ana === false).map(p => p.arama.toLocaleLowerCase("tr-TR"));
    const liste = l.length > 1 ? l.slice(0, -1).join(", ") + " ve " + l[l.length - 1] : l.join("");
    return plan.baslik + ": " + liste + (ek.length ? "; yanına " + ek.join(", ") : "") + " seçtim."; };
  // Ürün araması anlaşıldı mı: kategori, ev ürünü, parça adı, renk ya da mağaza/marka adı geçiyorsa arama motoru cevaplar
  const markaAdlari = (() => { let c = null; return () => c || (c = new Set(Object.values(BRANDS).map(b => norm(b.name)).filter(n => n.length > 2))); })();
  const aramaAnlasildi = (text, e) => { const Q = qParse(text), t = " " + norm(text) + " ";
    return !!(Q.kat || e.ev || parcalarBul(text).length || Q.max || Q.min || [...markaAdlari()].some(n => t.includes(" " + n + " ")) || norm(text).split(/[^a-z0-9]+/).some(renkKelime)); };
  // Merhaba, teşekkürler gibi mesajlar: modele gitmeden kısa cevap
  const SELAM = /^\s*(merhaba|selam|selamlar|slm|mrb|hey|hi|hello|iyi gunler|gunaydin|iyi aksamlar|nasilsin|tesekkur\w*|tesekkurler|sagol|sag ol|eyvallah|tamam|ok|peki|super|harika|guzel)\b[\s!.?]*$/;
  function aiSoru(alan) {
    // Kayıtlı beden profilleri de seçenek: seçilince kimin için olduğu ve bedenleri birlikte gelir
    const profiller = KISILER.filter(k => k && k.id && /^(kadin|erkek|cocuk)$/.test(k.k || "")).map(k => ["kisi-" + k.id, k.ad]);
    const sor = alan === "cins"
      ? { alan, metin: "Kimin için bakalım?", secenek: profiller.concat([["kadin", "Kadın"], ["erkek", "Erkek"], ["cocuk-kiz", "Kız çocuk"], ["cocuk-erkek", "Erkek çocuk"]].sort((a, b) => (b[0] === gender) - (a[0] === gender))) }
      : alan === "beden" ? { alan, metin: "Hangi bedende bakalım?", secenek: KISILER.filter(k => k && k.id && (k.k === AI.bil.cins || !k.k || k.k === "all") && kisiBedenler(k).length).map(k => ["kisi-" + k.id, k.ad + " (" + bedenAdi(kisiBedenler(k)) + ")"])
          .concat(AI.bil.cins === "cocuk" ? [] : HIZLI_BEDEN.map(b => ["g:" + b, b])).concat([["karisik", "Karışık (beden fark etmez)"]]) }
      : alan === "cc" ? { alan: "cins", metin: "Kız mı, erkek mi?", secenek: [["cocuk-kiz", "Kız"], ["cocuk-erkek", "Erkek"]] }
      : alan === "stil" ? { alan, metin: AI.bil.cins === "erkek" ? "Nasıl bir kombin olsun?" : "Ne giymek istersin?", secenek: STIL_SECENEK[AI.bil.cins] || STIL_SECENEK.kadin }
      : { alan, metin: "Bütçen ne kadar?", secenek: [["2000", "2.000 TL'ye kadar"], ["5000", "5.000 TL'ye kadar"], ["10000", "10.000 TL'ye kadar"], ["0", "Fark etmez"]] };
    AI.m.push({ r: "a", t: sor.metin, soru: sor });
  }
  /* ===== Tek adım soru (20 Aralık 2026): kombin isteğinden sonra tek mesaj, iki seçim satırı ve "Kombini kur" =====
     "Kimin için": kayıtlı beden profilleri ve kadın/erkek/kız çocuk/erkek çocuk; yazıda kişi geçiyorsa, bu sohbette ya da daha önce
     seçildiyse ya da beden profili varsa seçili gelir. "Mağaza": Karışık (seçili) / Tek mağaza; tek mağazada bu kombini kurabilen
     mağazalar listelenir (kurabilenMagazalar), biri seçilir. Bütçe, beden ve tür sorulmaz: yazıda bütçe varsa o, yoksa bütçe yok;
     beden profilden ya da cihazdaki seçimden, yoksa karışık; tür algoritmanın seçimi. Üçü panonun üstünden değiştirilir. */
  const KIM_SECENEK = [["kadin", "Kadın"], ["erkek", "Erkek"], ["cocuk-kiz", "Kız çocuk"], ["cocuk-erkek", "Erkek çocuk"]];
  function kurSoru(e, metin) {
    const profiller = KISILER.filter(k => k && k.id && /^(kadin|erkek|cocuk)$/.test(k.k || ""));
    const yazidan = e.cins ? (e.cins === "cocuk" ? (e.cc ? "cocuk-" + e.cc : "") : e.cins) : "";
    const onceki = AI.bil.kim || (AI.bil.cins ? (AI.bil.cins === "cocuk" ? (AI.bil.cc ? "cocuk-" + AI.bil.cc : "") : AI.bil.cins) : "");
    const kayitli = AITER.kim && (/^kisi-/.test(AITER.kim) ? profiller.some(k => "kisi-" + k.id === AITER.kim) : KIM_SECENEK.some(x => x[0] === AITER.kim)) ? AITER.kim : "";
    const kim = e.cins === "cocuk" && !e.cc ? "" : yazidan || onceki || kayitli || (profiller[0] ? "kisi-" + profiller[0].id : "");
    // rnd: algoritmanın tür seçimi soruda ve kurulumda aynı olsun (mağaza listesi o planla hesaplanır)
    const yazM = istekOku(metin || AI.ist || "", kbKaynak()).magS; if (yazM) AI.bil.magS = yazM;   // "Koton'dan günlük kombin": yazılan mağaza seçili gelir
    AI.m.push({ r: "a", t: "Kombini kuralım. Kimin için ve hangi mağazadan?", soru: { alan: "kur", kim, mag: AI.bil.magS ? "s" : "", magS: AI.bil.magS || "", sayfa: AI.bil.magS || "", metin: metin || AI.ist || "",
      butce: e.butce || 0, rnd: window.DIPBU_TEST ? 0 : Math.random() } });
  }
  // Seçilen kişinin cinsiyeti, çocuk türü ve bedeni (kayıtlı profil, cihazdaki seçim ya da karışık)
  function kurKisi(kim) {
    if (/^kisi-/.test(kim)) { const k = kisiBul(kim.slice(5)); return k ? { cins: k.k, cc: "", beden: kisiBedenler(k), kisi: k.id } : null; }
    const [c, cc] = String(kim || "").split("-"); if (!/^(kadin|erkek|cocuk)$/.test(c)) return null;
    const t = AITER.beden[cinsAnahtar(c, cc || "")]; return { cins: c, cc: cc || "", beden: (t && t.t) || [], kisi: "" };
  }
  // Soru için geçici kombin (mağaza listesi bu planla, kurulacak kombinle aynı parçalardan hesaplanır)
  function kurPlan(S) {
    const K = kurKisi(S.kim); if (!K) return null;
    const plan = istekPlan(istekOku(S.metin, kbKaynak()), K.cins, K.cc, "fark", S.rnd, undefined, !!S.mag);   // tek mağazada temel şablon: renkli çeşidi kurabilen mağaza daha az
    if (!plan) return null;
    return { cins: K.cins, cc: K.cc, beden: K.beden, butce: S.butce || 0, ortam: plan.ortam, k: plan.k, slotlar: plan.parcalar.map(pc => ({ pc, kilit: false, u: "" })) };
  }
  function kurSoruHtml(S) {
    const profiller = KISILER.filter(k => k && k.id && /^(kadin|erkek|cocuk)$/.test(k.k || "")).map(k => ["kisi-" + k.id, k.ad]);
    const kimler = profiller.concat(KIM_SECENEK.slice().sort((a, b) => (b[0] === gender) - (a[0] === gender)));
    const cip = (attr, v, ad, on, ek) => '<button type="button" class="ai-cip ince' + (on ? " on" : "") + '" ' + attr + '="' + esc(v) + '" aria-pressed="' + !!on + '"' + (ek || "") + ">" + esc(ad) + "</button>";
    let liste = "", hazir = !!S.kim;
    if (S.mag === "tek") {
      const rows = suzRows();
      if (!S.kim) { liste = '<p class="kur-not">Önce kimin için olduğunu seç.</p>'; hazir = false; }
      else if (rows === null || adlarDurum() === null) { liste = '<p class="kur-not">Mağazalar yükleniyor…</p>'; hazir = false; }
      else {
        const kb = kurPlan(S), l = kb ? kurabilenMagazalar(kb, Array.isArray(rows) ? rows : findsRaw(), "tek") : [];
        if (!l.length) { liste = '<p class="kur-not" role="status">' + esc(magNeden(kb || {}, "tek")) + "</p>"; hazir = false; }
        else { if (!l.some(o => o.s === S.magS)) S.magS = l[0].s; hazir = true;   // ilk (en uygun) mağaza seçili gelir; kullanıcı değiştirir
          liste = '<div class="kur-s kur-ml"><span>Mağaza seç</span><div class="kur-c kur-mlc">' + l.map(o => cip("data-kurmags", o.s, BRANDS[o.s].name, o.s === S.magS)).join("") + "</div></div>"; }
      }
    }
    // Mağaza sayfasından gelindiyse ikinci seçenek o mağaza (kombin o mağazadan; bütün parçaları kuramıyorsa giysileri)
    const magCip = S.sayfa && BRANDS[S.sayfa] ? cip("data-kurmag", "s", BRANDS[S.sayfa].name, S.mag === "s") : cip("data-kurmag", "tek", "Tek mağaza", S.mag === "tek");
    return '<div class="kur" role="group" aria-label="Kombin tercihleri">' +
      '<div class="kur-s"><span>Kimin için</span><div class="kur-c">' + kimler.map(k => cip("data-kurkim", k[0], k[1], k[0] === S.kim)).join("") + "</div></div>" +
      '<div class="kur-s"><span>Mağaza</span><div class="kur-c">' + cip("data-kurmag", "", "Karışık", !S.mag) + magCip + "</div></div>" + liste +
      '<button type="button" class="btn accent block kur-kur" data-kurkur' + (hazir ? "" : ' aria-disabled="true"') + ">Kombini kur</button></div>";
  }
  // "Kombini kur": seçimler uygulanır, kombin kendi kurallarımızla kurulur (modele gitmez); kullanıcının seçimi sohbette bir satır
  function kurUygula(m) {
    const S = m.soru, K = kurKisi(S.kim); if (!K) return false;
    if (S.mag === "tek" && !S.magS) return false;
    AI.bil.cins = K.cins; AI.bil.cc = K.cc; AI.bil.beden = K.beden; AI.bil.kim = S.kim; AI.bil.butce = S.butce || 0;
    AI.bil.mag = S.mag === "tek" ? "tek" : ""; AI.bil.magS = S.mag === "tek" || S.mag === "s" ? S.magS : "";
    AITER.kim = S.kim; if (K.kisi) AITER.beden[cinsAnahtar(K.cins, "")] = { t: K.beden, kisi: K.kisi }; aiTerKaydet();
    AI.stil = "fark"; AI.stilRnd = S.rnd;
    m.cevaplandi = true; AI.m.forEach(x => { if (x.soru) x.cevaplandi = true; });
    const kimAd = (/^kisi-/.test(S.kim) ? (kisiBul(S.kim.slice(5)) || {}).ad : (KIM_SECENEK.find(x => x[0] === S.kim) || [])[1]) || "";
    AI.m.push({ r: "k", t: kimAd + " · " + (AI.bil.magS && BRANDS[AI.bil.magS] ? (S.mag === "tek" ? "Tek mağaza: " : "") + BRANDS[AI.bil.magS].name : "Karışık") });
    track("ai_kur", { kim: /^kisi-/.test(S.kim) ? "profil" : S.kim, mag: AI.bil.mag || (AI.bil.magS ? "s" : "karisik") });
    AI.ist = S.metin; aiCagir(S.metin); return true;
  }
  // Beden cevabı: yeni kombinde akış sürer; panodan sorulduysa mevcut kombin bu bedenle yeniden seçilir
  function bedenCevap(deger) {
    let t = [], kisi = "";
    if (/^kisi-/.test(deger)) { const k = kisiBul(deger.slice(5)); if (k) { t = kisiBedenler(k); kisi = k.id; } } else if (deger !== "karisik") t = [deger];
    AI.bil.beden = t; AITER.beden[cinsAnahtar(AI.bil.cins || (AI.kb && AI.kb.cins), AI.bil.cc || (AI.kb && AI.kb.cc))] = { t, kisi }; aiTerKaydet();
    track("ai_beden", { tur: kisi ? "profil" : t.length ? "hizli" : "karisik" });
    if (AI.kb && AI.kbBedenSor) {
      AI.kbBedenSor = false; AI.kb.beden = t; kbYenidenSec(AI.kb);
      AI.m.push({ r: "a", t: t.length ? "Kombini " + bedenAdi(t) + " bedende stokta görünen ürünlerden yeniden seçtim." : "Kombini beden ayırmadan yeniden seçtim.", tur: "kombin", oneriler: DEG_ONERI(AI.kb.ortam) });
      aiKaydet(); render({ keepChips: true }); aiKaydir(); return;
    }
    aiKaydet(); aiDevam();
  }
  function aiDevam() {
    if (SELAM.test(norm(AI.ist || ""))) { aiCagir(AI.ist); return; }   // selama soru sorulmaz
    const e = aiOku(AI.ist || "");
    if (e.cins) { AI.bil.cins = e.cins; AI.bil.cc = e.cc || (e.cins === "cocuk" ? AI.bil.cc || "" : ""); } if (e.butce) AI.bil.butce = e.butce;
    if (!AI.kb) {
      /* Kombin isteği: tek soru (kimin için + mağaza) ve "Kombini kur" (kurSoru); bütçe, beden ve tür sorulmaz. Ürün aramasında
         yalnızca "Kimin için". Kurallarımızın anlamadığı istek sorulmadan Dipbu AI'a gider; model kombin derse soru o zaman gelir. */
      if (e.kombin && !e.ev) { kurSoru(e); aiKaydet(); render({ keepChips: true }); aiKaydir(); return; }
      if (!AI.bil.cins && !e.ev && aramaAnlasildi(AI.ist || "", e)) { aiSoru("cins"); aiKaydet(); render({ keepChips: true }); aiKaydir(); return; }
    }
    aiCagir(AI.ist);
  }
  function aiGonder(text) {
    text = String(text || "").trim().slice(0, 500); if (!text || AI.bekliyor) return;
    if (routeNow().indexOf("#/ai") !== 0 && AI.m.length) yeniSohbet(AI.kb ? {} : AI.bil);   // başka sayfadan sorulan yeni sohbettir
    AI.m.forEach(m => { if (m.soru) m.cevaplandi = true; });
    AI.m.push({ r: "k", t: text }); AI.ist = text; AI.stil = undefined; AI.stilRnd = undefined; track("ai_mesaj", {});
    if (routeNow().indexOf("#/ai") !== 0) { go("#/ai"); setTimeout(aiDevam, 0); } else aiDevam();
  }
  /* Anlaşılan istek kendi kurallarımızla, anında cevaplanır (model çağrılmaz). Döner: cevaplandıysa true. */
  const ARAMA_CEVAP = "Mağazalardan bunları buldum.";
  /* Anlaşılmayan mesaj: sabit metin ve altında örnek çipler. Modelin "anlamadım" cümlesi gösterilmez; modelin cevabı
     üçüncü kişiyle ya da iç not gibi yazılmışsa ("Kullanıcıya … söyledim") o da gösterilmez, sabit metin kullanılır. */
  const ANLASILMADI = () => ({ r: "a", t: "Bunu tam anlayamadım. Ne aradığını bir cümleyle yazar mısın?", hata: 1, oneriler: AI.kb ? DEG_ONERI(AI.kb.ortam) : AI_ORNEK.slice(0, 4) });
  const icNot = t => /(^|[^a-z])(kullanici|asistan)/.test(norm(t || ""));
  function aiYerel(text) {
    const e = aiOku(text), tn = " " + norm(text) + " ";
    if (SELAM.test(norm(text))) { AI.m.push({ r: "a", t: "Merhaba! Ne arıyorsun? “Sade bir mezuniyet kombini” ya da “1.500 TL altı siyah bot” gibi yazabilirsin." }); return true; }
    const vardi = !!AI.kb;
    if (AI.kb) {
      const degS = yerelSecim(AI.kb, text);
      if (degS) { AI.m.push({ r: "a", t: degS, tur: "kombin", oneriler: DEG_ONERI(AI.kb.ortam) }); AI.odak = true; track("ai_degisiklik", { yerel: 1 }); return true; }
      const degP = yerelParcaDegis(AI.kb, text);
      if (degP) { AI.m.push({ r: "a", t: degP, tur: "kombin", oneriler: DEG_ONERI(AI.kb.ortam) }); AI.odak = true; track("ai_degisiklik", { yerel: 1 }); return true; }
      const degM = yerelDegisiklik(AI.kb, text);
      if (degM) { AI.m.push({ r: "a", t: degM, tur: "kombin", oneriler: DEG_ONERI(AI.kb.ortam) }); AI.odak = true; track("ai_degisiklik", { yerel: 1 }); return true; }
      // Kombinde değişiklik isteği ama hangi parça olduğu anlaşılmadı ("siyah olsun"): model anlasın
      if (!e.kombin && DEG_FIIL.test(tn) && !parcalarBul(text).length) return false;
    }
    if (e.kombin && !e.ev) {
      const I_ = istekOku(text, kbKaynak()); if (vardi && I_.magS) AI.bil.magS = I_.magS;   // ilk kurulumda mağaza soruda seçilir (kurSoru)
      const plan = istekPlan(I_, AI.bil.cins, AI.bil.cc, AI.stil, AI.stilRnd, undefined, !!(AI.bil.mag || AI.bil.magS)); if (!plan || !plan.parcalar.length) return false;
      AI.kb = { baslik: plan.baslik, cins: AI.bil.cins, cc: AI.bil.cins === "cocuk" ? AI.bil.cc || "" : "", butce: +AI.bil.butce || 0, sec: false, ortam: plan.ortam, k: plan.k, ortamOk: 1, stil: plan.stil || "",
        dis: plan.dis ? 1 : 0, stilAcik: plan.stilAcik ? 1 : 0, st: plan.st || "", ist: I_.temiz.slice(0, 200), mevsim: plan.mevsim || "", slotlar: plan.parcalar.map(pc => ({ pc, kilit: false, u: "" })) };
      istekUygula(AI.kb, I_); cumleBeden(AI.kb, text);
      AI.m.push({ r: "a", t: yerelPlanCevap(plan), ozet: 1, tur: "kombin", oneriler: DEG_ONERI(plan.ortam) });   // ozet: metin panoda gösterilen parçalardan yazılır
      AI.odak = true;   // ilk kurulumda da sayfa panoya kayar (v163; eskiden son mesaja kayıyor, pano 372 px aşağıda kalıyordu)
      track("ai_kombin", { parca: AI.kb.slotlar.length, yerel: 1 });
      return true;
    }
    if (aramaAnlasildi(text, e)) {
      AI.m.push({ r: "a", t: ARAMA_CEVAP, tur: "urun", arama: text, cins: e.ev ? "" : AI.bil.cins || "", butce: +AI.bil.butce || 0 });
      track("ai_urun", { yerel: 1 });
      return true;
    }
    return false;
  }
  async function aiCagir(text) {
    // Önce kendi kurallarımız (anında, ücretsiz); yalnızca anlaşılmayan istek Dipbu AI'a (dil modeline) gider
    if (!(window.DIPBU_TEST && window.DIPBU_TEST.modelZorla) && aiYerel(text)) {
      AI.ist = ""; aiKaydet();
      if (routeNow().indexOf("#/ai") === 0) { const odak = AI.odak; render({ keepChips: true }); if (!odak) aiKaydir(); }   // değişiklikte panoya, yeni mesajda mesaja
      return;
    }
    const S = AI; AI.bekliyor = true; aiKaydet(); AI_BEKLEYEN = S; render({ keepChips: true }); aiKaydir();
    const kb = AI.kb, gecmis = AI.m.slice(-8, -1).filter(m => m.t && !m.soru).map(m => ({ rol: m.r === "k" ? "kullanici" : "asistan", metin: m.t }));
    let j = null, hata = "", sonraki = "";
    try {
      const ctrl = typeof AbortController === "function" ? new AbortController() : null, zt = ctrl ? setTimeout(() => ctrl.abort(), 60000) : 0;
      const r = await fetch(AI_API, { method: "POST", headers: apiBaslik(), signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({ metin: text, gecmis, bilinen: { cinsiyet: AI.bil.cins || "belirsiz", cocuk: AI.bil.cins === "cocuk" ? AI.bil.cc || "" : "", butce: +AI.bil.butce || 0, mevsim: MEVSIM() }, kombin: kb ? kb.slotlar.map(s => s.pc) : undefined }) });
      clearTimeout(zt); j = await r.json().catch(() => null);
      if (!r.ok || !j || j.hata) { hata = (j && j.hata) || "Şu an cevap veremedim. Biraz sonra yeniden dene."; j = null; }
    } catch (e) { hata = navigator.onLine === false ? "İnternet bağlantısı yok. Bağlanınca yeniden dene." : "Şu an cevap veremedim. Biraz sonra yeniden dene."; }
    /* Cevap, sorulduğu sohbete yazılır: kişi bu arada başka sohbete geçtiyse o sohbet yalnızca geçmişte güncellenir */
    if (S.iptal) return;   // bu arada çıkış yapıldı: cevap hiçbir yere yazılmaz
    const acik = AI; AI = S; S.bekliyor = false; if (AI_BEKLEYEN === S) AI_BEKLEYEN = null;
    try {
    if (!j) {
      const e = aiOku(text), tn = " " + norm(text) + " ", plan = e.kombin && !e.ev ? aiYerelPlan(text, AI.bil.cins, AI.bil.cc) : null;
      const kisa = hata.replace(/;[^.]*\.?$/, ".");   // "…; bu arada aramayı kullanabilirsin." kısmı burada gereksiz
      const ekP = AI.kb && !plan && /\sekle/.test(tn) ? AI_EKLE.find(x => tn.includes(" " + norm(x[1]))) : null;   // "saat ekle" gibi
      const degM = AI.kb && !plan && !ekP ? yerelDegisiklik(AI.kb, text) : "";
      if (ekP) {
        const pc = Object.assign({ ana: false, o: AI.kb.ortam || "", m: planMevsim(AI.kb.k, AI.kb.mevsim) }, ekP[2]), rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
        if (Array.isArray(rows) && !kombinBul(pc, kbCins(AI.kb), src).length) AI.m.push({ r: "a", t: kisa + " Bu kombine uygun " + ekP[1].toLocaleLowerCase("tr-TR") + " bulamadım.", tur: "kombin", hata: 1 });
        else { AI.kb.slotlar.push({ pc, kilit: false, u: "", sec: 0, elle: 1 }); AI.m.push({ r: "a", t: kisa + " Kombine ekledim: " + ekP[1] + ".", tur: "kombin", hata: 1 }); }
      } else if (degM) {
        AI.m.push({ r: "a", t: kisa + " " + degM, tur: "kombin", hata: 1, oneriler: DEG_ONERI(AI.kb.ortam) });
      } else if (plan && plan.parcalar.length) {
        AI.kb = { baslik: plan.baslik, cins: AI.bil.cins, cc: AI.bil.cins === "cocuk" ? AI.bil.cc || "" : "", butce: +AI.bil.butce || 0, sec: false, ortam: plan.ortam, k: plan.k, dis: plan.dis ? 1 : 0, stilAcik: plan.stilAcik ? 1 : 0, ist: String(text).slice(0, 200), mevsim: plan.mevsim || "", slotlar: plan.parcalar.map(pc => ({ pc, kilit: false, u: "" })) };
        cumleBeden(AI.kb, text);
        AI.m.push({ r: "a", t: kisa + " Kombini şimdilik kendi kurallarımızla kurdum; parçaları değiştirebilirsin.", tur: "kombin", hata: 1, oneriler: DEG_ONERI(plan.ortam) }); AI.odak = true;
        track("ai_kombin", { parca: AI.kb.slotlar.length, yerel: 1 });
      } else if (AI.kb && /\s(yap|olsun|degistir|ekle|cikar|kaldir|daha|yerine|koy)\s/.test(tn)) AI.m.push({ r: "a", t: "Bunu tam anlayamadım. Kombinde değişiklik için “ceketi siyah yap”, “çanta ekle” ya da “jean yerine kumaş pantolon” gibi yazabilirsin.", hata: 1 });   // kombin yerinde kalır
      else if (aramaAnlasildi(text, e)) AI.m.push({ r: "a", t: kisa + " Aramanı şimdilik kendi arama motorumuzla yaptım.", tur: "urun", arama: text, cins: e.ev ? "" : AI.bil.cins || "", butce: +AI.bil.butce || 0, hata: 1 });
      else AI.m.push(ANLASILMADI());
    } else {
      // Metinde açıkça yazan kişi (kız çocuğum, eşim) modelin tahmininden önce gelir
      if (j.cinsiyet && j.cinsiyet !== "belirsiz" && !aiOku(text).ev && !aiOku(text).cins) { if (j.cinsiyet !== AI.bil.cins) AI.bil.cc = ""; AI.bil.cins = j.cinsiyet; }
      if (j.butce) AI.bil.butce = j.butce;
      if (j.niyet === "kombin" && j.parcalar.length && (AI.bil.cins || j.parcalar.every(p => EVK.has(p.kategori)))) {
        const eski = AI.kb, ayni = (a, b) => a.kategori === b.kategori && norm(a.arama) === norm(b.arama) && a.renk === b.renk;
        /* Ortam: modelin söylediği (resmi, sik, gunluk, spor); yoksa istekten. Değişiklik isteğinde ("ceketi kahverengi yap")
           kombinin ortamı korunur. Plan denetlenir: ortama uymayan parça şablondaki aynı rol parçasıyla değişir. */
        const evMi_ = j.parcalar.every(p => EVK.has(p.kategori)), degisiklik = !!(eski && eski.slotlar.length && !aiOku(text).kombin);
        /* Ortam önceliği: kullanıcının yazdığı etkinlik (iş görüşmesi → resmi) > değişiklikte kombinin eski ortamı > modelin ortamı.
           "Daha spor olsun" gibi bir değişiklik etkinlik sözcüğü taşıdığı için ortamı değiştirir. */
        const eT = etkinlikBul(text), e = eT.bulundu || degisiklik ? eT : etkinlikBul(text + " " + (j.baslik || ""), j.ortam);
        const kay = degisiklik && !eT.bulundu ? ortamKaydir(text, eski.ortam) : null;
        const ortam = evMi_ ? "" : eT.bulundu ? eT.ortam : kay ? kay.ortam : degisiklik && eski.ortam ? eski.ortam : ORTAM_STIL[j.ortam] ? j.ortam : e.ortam;
        const k = eT.bulundu ? eT.k : kay && kay.k ? kay.k : degisiklik && eski.k ? eski.k : e.k;
        const parcalar = evMi_ ? j.parcalar : kombinDenetle(j.parcalar, ortam, AI.bil.cins, k, AI.bil.cc, text);
        // Kayıtlı kombinde yapılan değişiklik (parçaların yarısı aynı kaldıysa) aynı kaydı günceller; yeni bir kombin yeni kayıttır
        const ortak = eski ? parcalar.filter(pc => eski.slotlar.some(sl => ayni(sl.pc, pc))).length : 0, kid = eski && eski.kid && ortak >= Math.ceil(parcalar.length / 2) ? eski.kid : undefined;
        AI.kb = { baslik: j.baslik || "Kombinin", cins: AI.bil.cins || "", cc: AI.bil.cins === "cocuk" ? AI.bil.cc || "" : "", butce: +AI.bil.butce || 0, sec: false, kid, ortam, k, dis: degisiklik && eski ? eski.dis || 0 : disBaglam(text, k) ? 1 : 0,
          mevsim: degisiklik && eski ? eski.mevsim || "" : eT.mevsim || "", ist: degisiklik && eski ? eski.ist : String(text).slice(0, 200),
          slotlar: parcalar.filter(p => PMAP[p.kategori]).map(pc => { const e = eski && eski.slotlar.find(s => ayni(s.pc, pc)); return e ? { pc: Object.assign({}, e.pc, { o: pc.o, m: pc.m, sade: pc.sade }), kilit: e.kilit, u: e.u } : { pc, kilit: false, u: "" }; }) };
        if (eski) eski.slotlar.filter(s => s.kilit && !AI.kb.slotlar.some(n => ayni(n.pc, s.pc))).forEach(s => AI.kb.slotlar.push({ pc: s.pc, kilit: true, u: s.u }));   // kilitli parça kalır
        if (degisiklik && eski && eski.beden) AI.kb.beden = eski.beden; else cumleBeden(AI.kb, text);
        AI.m.push({ r: "a", t: (!icNot(j.cevap) && j.cevap) || "Kombini hazırladım.", ozet: 1, oneriler: j.oneriler, tur: "kombin" }); AI.odak = true;   // yeni kombinde de panoya; metin panodaki parçalardan (v164)
        track("ai_kombin", { parca: AI.kb.slotlar.length });
      } else if (j.niyet === "kombin") {
        /* Kombin istendi ama kişi bilinmiyor: önce "Kimin için" sorulur. Cevaptan sonra kombin, modelin anladığı başlıkla
           ("Sade mezuniyet kombini") kendi kurallarımızla kurulur; aynı istek modele ikinci kez gitmez. */
        const b = String(j.baslik || "").trim() || text; sonraki = aiOku(b).kombin ? b : b + " kombini"; kurSoru(aiOku(text), sonraki);
      }
      else if (j.niyet === "urun") AI.m.push({ r: "a", t: (!icNot(j.cevap) && j.cevap) || "Bunları buldum.", oneriler: j.oneriler, tur: "urun", arama: j.arama || text, cins: (j.cinsiyet !== "belirsiz" ? j.cinsiyet : "") || (aiOku(text).ev ? "" : AI.bil.cins || ""), butce: j.butce || 0 });
      else AI.m.push(ANLASILMADI());   // anlaşılmadı ya da alışverişle ilgisiz: modelin cümlesi değil, sabit metin
    }
    AI.ist = sonraki;
    if (acik !== S) sohbetYaz(aiVeri());
    } finally { AI = acik; }
    if (acik !== S) return;
    aiKaydet();
    if (routeNow().indexOf("#/ai") === 0) { const odak = AI.odak; render({ keepChips: true }); if (!odak) aiKaydir(); }
  }
  const aiKaydir = () => requestAnimationFrame(() => { const el = document.querySelector(".aim:last-of-type, .ai-yazar"); if (el && el.scrollIntoView) el.scrollIntoView({ block: "start", behavior: "smooth" }); });
  /* Panoya odak (20 Aralık 2026): kombini değiştiren eylemden sonra (Karıştır, öneri çipi, yazarak değiştirme, mod/mağaza/bütçe/
     beden/tür, "Bütçeye uydur", kayıtlı kombini açma) sayfa, pano başlığı (kombin adı ve Toplam) üstteki sabit başlığın hemen
     altına (8 px) gelecek şekilde kayar; eskiden ekran sayfanın altında kalıyor, değişiklik görünmüyordu. Hareket azaltma açıksa
     anında, değilse kısa ve yumuşak (tarayıcının kendi yumuşak kaydırması uygulama içinde çalışmıyor: elle). Sayfanın altı
     yetmezse akışın altına boşluk eklenir. AI.odak: çizimden sonra (scrAI after) bir kez. */
  const PANO_BOSLUK = 8;
  let KAYDIR_ANIM = 0;
  function kaydirYumusak(hedef, aninda) {
    cancelAnimationFrame(KAYDIR_ANIM);
    const bas = window.scrollY, fark = hedef - bas; if (Math.abs(fark) < 1) return;
    if (aninda || document.hidden) { window.scrollTo(0, hedef); return; }
    const t0 = performance.now(), sure = Math.min(420, 160 + Math.abs(fark) / 6);
    const adim = t => { const k = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - k, 3); window.scrollTo(0, Math.round(bas + fark * e)); if (k < 1) KAYDIR_ANIM = requestAnimationFrame(adim); };
    KAYDIR_ANIM = requestAnimationFrame(adim);
    setTimeout(() => { if (Math.abs(window.scrollY - hedef) > 1 && Math.abs(window.scrollY - bas - fark) > 1) { cancelAnimationFrame(KAYDIR_ANIM); window.scrollTo(0, hedef); } }, sure + 160);
  }
  // Kişi kaydırır ya da dokunursa iskelet sonrası yeniden odak (AI.odakTekrar) bırakılır
  let odakDinle = false;
  function odakBirak() { if (odakDinle) return; odakDinle = true; ["wheel", "touchstart", "keydown", "pointerdown"].forEach(e => window.addEventListener(e, () => { AI.odakTekrar = false; }, { capture: true, passive: true })); }
  function panoOdak() {
    const kos = () => {
      const bas = document.querySelector(".pano .pano-bas"); if (!bas) return;
      const ust = document.querySelector("#app .appbar"), alt = ust ? Math.max(0, ust.getBoundingClientRect().bottom) : 0;
      const hedef = Math.max(0, Math.round(window.scrollY + bas.getBoundingClientRect().top - alt - PANO_BOSLUK));
      const akis = document.querySelector(".ai-akis"), enCok = document.documentElement.scrollHeight - window.innerHeight;
      if (akis && hedef > enCok) akis.style.paddingBottom = Math.ceil((parseFloat(getComputedStyle(akis).paddingBottom) || 0) + hedef - enCok) + "px";
      kaydirYumusak(hedef, !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches));
    };
    requestAnimationFrame(() => requestAnimationFrame(kos));   // çizim ve çizimin kendi kaydırması bittikten sonra
  }
  // Kombinin ilk seçimi: her parçada en iyi adaylardan, bütçe payına sığan ve mağazası farklı olan
  /* Renk uyumu: bir kombinde en çok bir canlı renk (kırmızı, pembe, yeşil, sarı…); ikinci farklı canlı renk geride kalır.
     Ayakkabı, çanta ve aksesuar kombinde zaten olan nötr bir renkteyse (siyah elbiseye siyah çanta) öne geçer. Renk planda yazılıysa dokunulmaz. */
  const CANLI = (1 << 5) | (1 << 8) | (1 << 9) | (1 << 10) | (1 << 11) | (1 << 12) | (1 << 13);
  /* Parçanın aday listesi. Kayıtlı ya da günün kombinindeki ürün (mağazası biliniyorsa) listede yoksa (aday listesi en
     çok 40 ürün; sırası ürün dosyaları indikçe değişir) başa sabitlenir: kombin açılınca aynı ürünler görünür. Sabitlenen
     ürün listede hep başta kalır (› ile gezinirken sıra kaymaz). Satıştan kalkmışsa panoda "Stokta kalmadı" yazar (kombinPano);
     mağazası bilinmeyen ürün (paylaşılan bağlantı) bulunamazsa benzeri gelir. */
  /* ===== Kombin tercihleri: beden (kayıtlı profil, hızlı seçim ya da karışık) ve mağaza (karışık / üst-alt aynı mağaza /
     hepsi tek mağaza). Seçim cihazda saklanır, bir sonraki kombinde yeniden sorulmaz (pano üstünden değiştirilir).
     Kargo için: ayakkabı ve aksesuar her mağazadan gelebilir, önemli olan giysilerin aynı mağazadan olması. */
  let AITER = load("ir-ai-tercih", { mag: "", beden: {} });
  if (!AITER || typeof AITER !== "object") AITER = { mag: "", beden: {} };
  if (!AITER.beden) AITER.beden = {};
  const aiTerKaydet = () => save("ir-ai-tercih", AITER);
  const cinsAnahtar = (c, cc) => c === "cocuk" ? "cocuk-" + (cc || "") : c || "";
  const MAG_ROL = /^(ust|alt|tek|takim|ceket|dis)$/;   // "üst ve alt aynı mağazadan": giysiler
  const MAG_AD = { "": "Karışık", altust: "Giysiler tek mağazadan", tek: "Hepsi tek mağazadan" };
  const HIZLI_BEDEN = ["XS", "S", "M", "L", "XL", "XXL"];
  /* Cümlede yazılan beden ve ayakkabı numarası (v164): "M beden", "bedenim L", "38 beden" → giysi; "42 numara", "numaram 42",
     "ayakkabı numarası 40,5" → ayakkabı. Yalnızca o kombine uygulanır (kalıcı tercihe yazılmaz). Döner ["g:M", "a:42"]. */
  function bedenOku(text) {
    const t = " " + String(text || "").toLocaleLowerCase("tr-TR").replace(/[;!?()"]/g, " ").replace(/\s+/g, " ") + " ", out = [];
    const G = "(xxs|xs|s|m|l|xl|xxl|xxxl|2xl|3xl|4xl)";
    const g = t.match(new RegExp("\\s" + G + "\\s+beden")) || t.match(new RegExp("\\sbeden(?:im|i)?\\s+" + G + "[\\s,.]")) || t.match(new RegExp("\\s" + G + "\\s+giyiyorum"));
    if (g) out.push("g:" + szN(g[1]).toUpperCase());
    else { const gn = t.match(/\s(3\d|4\d|5[0-6])\s+beden/); if (gn) out.push("g:" + gn[1]); }
    const a = t.match(/\s(\d{2}(?:[.,]5)?)\s*(?:numara|no\b)/) || t.match(/numara(?:m|sı|si)?(?:\s+de)?\s+(\d{2}(?:[.,]5)?)[\s,.]/);
    if (a) { const n = a[1].replace(".", ","), v = +n.replace(",", "."); if (v >= 34 && v <= 48) out.push("a:" + n); }
    return out;
  }
  const bedenAdi = l => { const g = (l || []).filter(t => /^g:/.test(t)).map(t => t.slice(2)), a = (l || []).filter(t => /^a:/.test(t)).map(t => t.slice(2)), c = (l || []).filter(t => /^c:/.test(t)).map(t => t.slice(2));
    return [g.length ? g.join(", ") : "", a.length ? (g.length ? "" : "numara ") + a.join(", ") : "", c.length ? c.join(", ") : ""].filter(Boolean).join(" · "); };   // "M · 42" (v164)
  // Bedene uyar mı: true (stokta o beden var) · false (beden bilgisi var, o beden yok) · null (bilinmiyor ya da o tür beden seçilmedi)
  const bedenUyar = (x, bd) => { const t = x.szt || []; if (!t.length) return null; const g = t[0].split(":")[0]; if (!bd.some(v => v.split(":")[0] === g)) return null; return t.some(v => bd.includes(v)); };
  /* Bedeni bilinmeyen ürün (mağaza beden vermiyor: Ayakkabı Dünyası, Fitmoda; "bedeni mağazada seçersin") beden seçilmiş
     kombine girmez (21 Aralık): kişi o tür bedenini (giyim ya da ayakkabı numarası) yazdıysa ya da profilden geldiyse.
     Tek beden (szYok 2) ve o tür bedeni seçilmemişse (yalnızca giyim bedeni verilmiş ayakkabı) eskisi gibi girer. */
  const bedenYok = (x, bd) => x.szYok === 1 && !(x.szt || []).length && bd.some(v => v.split(":")[0] === szGroup(x));
  function kbSuz(kb, sl, l, src, kati) {   // kati: ek liste (ucuz adaylar); koşula uymayan eklenmez
    let r = l;
    const bd = kb.beden || [], rol_ = rolBul(sl.pc);
    // İstekteki seçimler: ilk 40'ta azsa parçanın bütün uygun ürünlerine bakılır; hiç yoksa (istenmeyen parça ve renk hariç) koşul bırakılır, panoda yazılır (istekNotu)
    if (!sl.kilit) { let kos = null; const ara = f => { const a = l.filter(f); if (a.length >= 3 || !l.tum) return a; const v = new Set(a); return a.concat(l.tum.filter(x => !v.has(x) && f(x)).slice(0, 40)); };
      const uy = (f, sert) => { const g = kos ? (k => x => k(x) && f(x))(kos) : f, a = ara(g); if (a.length || sert || kati) { kos = g; r = a; } };
      if (kb.olm && kb.olm.length) uy(x => !kb.olm.some(o => olmUrun(o, x)), 1);
      if (kb.olmRk) uy(x => !((x.rk || 0) & kb.olmRk), 1);
      if (kb.tes) uy(x => tesUyar(x, rol_), 0);
      if (kb.yas) uy(x => yasUyar(x, kb.yas) === true);
      if (bd.length) { const say = ara(x => (!kos || kos(x)) && bedenUyar(x, bd) === true); if (say.length) uy(x => bedenUyar(x, bd) === true || (say.length < 3 && bedenUyar(x, bd) === null && !bedenYok(x, bd))); }
      const mr = sl.pc.mar || kb.marka; if (mr) uy(x => markaUyar(x, mr)); }
    const bedenSec = m => { const tut = m.filter(x => bedenUyar(x, bd) === true), bil = m.filter(x => bedenUyar(x, bd) === null && !bedenYok(x, bd)); return tut.length >= 3 ? tut : tut.concat(bil); };
    if (bd.length) { const a = bedenSec(r); r = a.length || kati ? a : r.filter(x => !bedenYok(x, bd)); }   // bedeninde ürün önce; hiç yoksa parça yine gösterilir (bedeni bilinmeyen hariç)
    const S = sl.kilit ? "" : kbMagaza(kb, sl, src);   // kilitli parça mağaza tercihinde de kalır
    if (S) {
      let a = r.filter(x => x.s === S);
      // İlk 40 adayda o mağazanın ürünü yoksa mağazanın öteki uygun ürünleri (parça boşuna başka mağazaya düşmesin)
      if (!a.length && l.tum) { const m = l.tum.filter(x => x.s === S); a = (bd.length ? bedenSec(m) : m).slice(0, 40); }
      // Tek mağaza seçiliyken parça başka mağazadan gelmez: o mağazada yoksa parça gösterilmez (çekirdek zaten o mağazada:
      // mağaza yalnızca kurabiliyorsa seçilir, kurabilenMagazalar). Kilitli parça mağaza tercihinde de kalır.
      r = a;
    }
    return r;
  }
  // Parçanın mağazası: mağaza sayfasından açılan kombinde o mağaza; "tek"te bütün parçalar, "altust"ta yalnızca giysiler
  function kbMagaza(kb, sl, src) {
    if (!kb.mag && !kb.magS) return "";
    const kendi = kb.mag === "altust" && !!kb.magS && kb.magS === AI.bil.magS;   // kişinin seçtiği mağaza: ayakkabı ve aksesuar da varsa oradan
    if (kb.mag === "altust" && !kendi && !MAG_ROL.test(rolBul(sl.pc))) return "";
    if (kb.mag === "once" || (kendi && !MAG_ROL.test(rolBul(sl.pc)))) { const b = yuvaBul(sl.pc, kbCins(kb), src), bd = kb.beden || []; return (b.tum || b).some(x => x.s === kb.magS && (!bd.length || (bedenUyar(x, bd) !== false && !bedenYok(x, bd)))) ? kb.magS : ""; }
    if (kb.magS) return kb.magS;
    if (kb.mS === undefined) kb.mS = kombinMagazaSec(kb, src);
    return kb.mS;
  }
  /* Tek mağaza: bu kombini kurabilen mağazalar (A2, A3). Zorunlu parçaların (çekirdek: üst + alt ya da elbise ya da takım, artı
     ayakkabı) hepsi o mağazada, seçili kişi ve beden için bulunmalı (bedeninde stok yoksa ya da beden bilgisi yoksa sayılmaz);
     bütçe varsa çekirdeğin o mağazadaki en ucuz toplamı (kilitli parçaların fiyatıyla) bütçeyi aşmamalı. mod "altust" (giysiler
     tek mağaza): yalnızca giysiler mağazadan, ayakkabı herhangi bir mağazadan (en ucuzu sayılır). Kurulamayan mağaza listelenmez.
     Sıra: kombinin daha çok parçasını kapsayan, sonra kişinin sevdiği mağaza, sonra çekirdeği ucuz olan. */
  const CEKIRDEK_ROL = /^(ust|alt|tek|takim|ayak)$/, KURAN = new Map();
  function kurabilenMagazalar(kb, src, mod) {
    if (!kb.slotlar || !Array.isArray(src)) return [];
    const bd = kb.beden || [], cins = kbCins(kb), anahtar = [mod, cins, bd.join(","), +kb.butce || 0, src.length, SUZ_T, src === SUZ ? 1 : 0, kb.slotlar.map(sl => [sl.pc.kategori, sl.pc.arama, sl.pc.renk, sl.pc.o, sl.kilit ? sl.u : ""].join("~")).join("|")].join("#");
    if (KURAN.has(anahtar)) return KURAN.get(anahtar);
    const magaza = sl => mod !== "altust" || MAG_ROL.test(rolBul(sl.pc));   // bu parça seçilen mağazadan mı gelmeli
    // Renk: kullanıcının yazdığı renk kesin (butceUydur da bırakmaz); şablonun rengi bütçe için bırakılabilir (butceSigdir son çare).
    // Şablon rengiyle de bütçeye sığan mağaza önce gelir (siyah ayakkabı isteyen kombine kahverengi düşmesin).
    const aday = (sl, kesin) => { const b = yuvaBul(sl.pc, cins, src); let l = b.tum || b; if (bd.length) l = l.filter(x => bedenUyar(x, bd) !== false && !bedenYok(x, bd));
      const ri = sl.pc.renk && sl.pc.renk !== "cok" && (kesin || !(sl.pc.sab && !sl.pc.renkIstek)) ? renkPalet().findIndex(e => e[0] === sl.pc.renk) : -1;
      return ri >= 0 ? l.filter(x => !x.rk || (x.rk & (1 << ri))) : l; };
    const enUcuzlar = (sl, kesin) => { const m = new Map(); aday(sl, kesin).forEach(x => { const f = +x.eff || 0; if (!m.has(x.s) || f < m.get(x.s)) m.set(x.s, f); }); return m; };
    const cekirdek = kb.slotlar.filter(sl => CEKIRDEK_ROL.test(rolBul(sl.pc)) && !sl.kilit), gevsek = new Map(), kesin = new Map();
    cekirdek.forEach(sl => { gevsek.set(sl, enUcuzlar(sl, false)); kesin.set(sl, enUcuzlar(sl, true)); });
    const kilitli = kb.slotlar.filter(sl => sl.kilit && CEKIRDEK_ROL.test(rolBul(sl.pc))).reduce((t, sl) => t + slotFiyat(kb, sl, src), 0);
    const serbest = M => cekirdek.filter(sl => !magaza(sl)).reduce((t, sl) => { const v = [...M.get(sl).values()]; return t + (v.length ? Math.min(...v) : 0); }, kilitli);
    const sG = serbest(gevsek), sK = serbest(kesin);
    const toplam = (M, s, bas) => { let top = bas; for (const sl of cekirdek) { if (!magaza(sl)) continue; const f = M.get(sl).get(s); if (f === undefined) return Infinity; top += f; } return top; };
    const magazalar = new Set(); cekirdek.filter(magaza).forEach(sl => gevsek.get(sl).forEach((f, s) => magazalar.add(s)));
    const sev = tercihProfil().mag, B = +kb.butce || 0, out = [];
    magazalar.forEach(s => {
      if (!BRANDS[s]) return;
      const top = toplam(gevsek, s, sG); if (top === Infinity || (B > 0 && top > B)) return;
      const tk = toplam(kesin, s, sK), renkli = tk !== Infinity && !(B > 0 && tk > B);
      const kapsam = kb.slotlar.filter(sl => magaza(sl) && aday(sl, false).some(x => x.s === s)).length;
      out.push({ s, top: Math.round(renkli ? tk : top), kapsam, renkli });
    });
    out.sort((a, b) => (b.renkli - a.renkli) || b.kapsam - a.kapsam || (sev[b.s] || 0) - (sev[a.s] || 0) || a.top - b.top);
    if (KURAN.size > 60) KURAN.clear(); KURAN.set(anahtar, out);
    return out;
  }
  // Mağaza seçilmediyse (mod yeni seçildi): kombini kurabilen mağazaların ilki; hiçbiri kuramıyorsa boş (mağaza sınırı yok)
  function kombinMagazaSec(kb, src) {
    const l = kurabilenMagazalar(kb, src, kb.mag === "altust" ? "altust" : "tek");
    return l.length ? l[0].s : "";
  }
  /* Kişinin tarzı (cihazda, sunucuya gitmez): beğendiği ve sepete attığı ürünlerin mağazaları ve renkleri, kayıtlı
     kombinlerinin mağazaları, favori mağazaları. Kombin seçiminde küçük bir artı puan olur (günün kombininde kullanılmaz). */
  let TERCIH = null;
  function tercihProfil() {
    if (TERCIH && TERCIH.t === FINDS_DAY && TERCIH.n === likes.size + KOMBINLER.length) return TERCIH;
    const mag = {}, renk = {}, ekle = (s, w) => { if (s) mag[s] = (mag[s] || 0) + w; };
    try {
      const byU = new Map(); (findsRaw() || []).forEach(x => byU.set(x.u, x));
      [...likes].slice(-200).forEach(u => { const x = byU.get(u); if (!x) return; ekle(x.s, 1); for (let i = 0; i < 13; i++) if ((x.rk || 0) & (1 << i)) renk[i] = (renk[i] || 0) + 1; });
      KOMBINLER.forEach(k => (k.slotlar || []).forEach(sl => ekle(sl.s, 1)));
      favs.forEach(s => ekle(s, 2));
    } catch (e) {}
    const mx = Math.max(1, ...Object.values(mag)); Object.keys(mag).forEach(k => { mag[k] = 3 * mag[k] / mx; });
    const rmx = Math.max(1, ...Object.values(renk)); let rb = 0; Object.keys(renk).forEach(i => { if (renk[i] >= Math.max(2, rmx * 0.5)) rb |= 1 << i; });
    TERCIH = { t: FINDS_DAY, n: likes.size + KOMBINLER.length, mag, renk: rb };
    return TERCIH;
  }
  /* Doğrulanan ürün yoksa yuva sırayla gevşer (v163): önce nitelik (şişme, saten, payetli, kadife, keten; o sözcükten gelen tür
     de), sonra renk. Ürün türü (mont, ayakkabı…) gevşemez: o türde hiç ürün yoksa yuva gösterilmez. Etiket seçilen ürüne göre
     yazılır (slotEtiket). */
  const gevsek = (b, gev) => { const c = b.slice(); c.ucuz = b.ucuz; c.tum = b.tum; c.puan = b.puan; c.gev = gev; return c; };   // önbellekteki liste değişmez
  function yuvaBul(pc, cins, src) {
    let b = kombinBul(pc, cins, src); if (b.length) return b;
    const t = norm(pc.arama || ""), nitler = NITELIK.filter(([soz]) => soz.test(t));
    let p2 = pc;
    if (nitler.length) { p2 = Object.assign({}, pc, { arama: String(pc.arama || "").split(" ").filter(w => !nitler.some(([soz]) => soz.test(norm(w)))).join(" ") });
      b = kombinBul(p2, cins, src); if (b.length) return gevsek(b, { nitelik: 1 }); }
    if (pc.renk && pc.renk !== "cok") { const p3 = Object.assign({}, p2, { renk: "", arama: renksiz(p2.arama) || PMAP[pc.kategori].name.toLocaleLowerCase("tr-TR") });
      b = kombinBul(p3, cins, src); if (b.length) return gevsek(b, { nitelik: nitler.length ? 1 : 0, renk: 1 }); }
    return b;
  }
  /* ===== Çeşitlilik (21 Aralık 2026) =====
     Eskiden aynı istek her zaman aynı ürünleri veriyordu (1.140 kombinin %93'ü daha önce çıkmış kombinin aynısıydı). Her yeni kombin
     bir tohum alır (kb.tz): parçanın adayları, en iyi puana yakın ürünler arasından o tohumla karılır; bütün kurallar (tür, renk,
     mevsim, ortam) aynen geçerlidir, çünkü yalnızca kurallardan geçmiş ürünler (b.tum) karılır. Tohum kombinle saklanır: sayfa
     yenilenince aynı liste gelir. Tohumsuz kombin (kayıtlı, paylaşılan, yayın testi) eskisi gibi kesin sıralıdır.
     Bu cihazda son gösterilen ürünler (ir-ai-gor) sonraki kombinde geride kalır. */
  const kombinTaze = () => window.DIPBU_TEST ? 0 : 1 + Math.floor(Math.random() * 2147483646);
  const urunKod = x => x.u || [x._k, x.p, x._p, x._i].join("|"), TAZE = new Map();
  function tazeListe(b, kb, sl) {
    const T = b.tum, P = b.puan; if (!T || !P || T.length < 3) return b;
    const an = [kb.tz, sl.pc.kategori, sl.pc.arama].join("|"), h = TAZE.get(an); if (h && h.b === b) return h.l;
    let n = 0; const esik = f => { n = 0; while (n < T.length && P[n] >= P[0] - f) n++; return n; }; if (esik(3.5) < 12) esik(6);
    n = Math.max(n, Math.min(3, T.length));
    const kar = T.slice(0, n).map((x, i) => [P[i] + (gkTohum(kb.tz + "|" + sl.pc.kategori + "|" + urunKod(x)) % 1000) / 200, x]).sort((p, q) => q[0] - p[0]);
    // Tek mağaza listeyi doldurmasın: önce mağaza başına en çok 10
    const say = {}, l = [], sonra = []; kar.forEach(([, x]) => { say[x.s] = (say[x.s] || 0) + 1; (say[x.s] <= 10 ? l : sonra).push(x); });
    const out = l.concat(sonra, T.slice(n)).slice(0, 40), var_ = new Set(out);
    out.tum = T; out.puan = P; out.gev = b.gev; out.ucuz = T.filter(x => !var_.has(x)).sort((p, q) => (p.eff || 0) - (q.eff || 0)).slice(0, 24);
    if (TAZE.size > 80) TAZE.clear(); TAZE.set(an, { b, l: out }); return out;
  }
  let GORDU = null;   // [[ürün, tohum], …] en yenisi sonda
  const gordum = () => GORDU || (GORDU = (l => Array.isArray(l) ? l.filter(e => Array.isArray(e)) : [])(load("ir-ai-gor", [])));
  function kombinGordu(kb, src) {
    if (!kb.tz) return;
    const l = gordum(), yeni = kb.slotlar.map(s => { const a = slotListe(s, kb, src), x = s.sec >= 0 && a[Math.min(s.sec || 0, a.length - 1)]; return x ? urunKod(x) : ""; }).filter(Boolean);
    GORDU = l.filter(e => !yeni.includes(e[0])).concat(yeni.map(u => [u, kb.tz])).slice(-90); save("ir-ai-gor", GORDU);
  }
  function slotListe(sl, kb, src) {
    let b = yuvaBul(sl.pc, kbCins(kb), src);
    if (kb.tz) b = tazeListe(b, kb, sl);
    sl.gev = b.gev || null;
    let l = kbSuz(kb, sl, b, src);
    // Bütçe verildiyse sıralamada ilk 40'ın gerisinde kalan en ucuz uygun ürünler de listenin sonuna eklenir (bütçeye sığdırmak için)
    if (kb.butce > 0 && b.ucuz && b.ucuz.length) {
      // Tek mağaza seçiliyken ve parça o mağazadan geliyorsa ucuz adaylar da yalnızca o mağazanın en ucuzları (bütçe tek mağazayı bozmaz)
      const S = sl.kilit ? "" : kbMagaza(kb, sl, src), tekS = S && l.length && l.every(x => x.s === S);
      const havuz = tekS ? (b.tum || []).filter(x => x.s === S && !l.includes(x)).sort((p, q) => (p.eff || 0) - (q.eff || 0)).slice(0, 24) : b.ucuz;
      const ek = kbSuz(kb, sl, havuz, src, 1).filter(x => !l.includes(x) && (!tekS || x.s === S)).slice(0, 8); if (ek.length) l = l.concat(ek);
    }
    sl.uIn = 0;   // 1: seçili ürünün mağaza dosyası daha iniyor (pano bekler, yerine başka ürün koymaz)
    if (sl.uX) return [sl.uX].concat(l.filter(x => x !== sl.uX));
    if (!sl.u || !sl.s || sl.uAra) return l;
    for (const x of l) { const t = katCoz(x); if (t === null) return l; if (t && t.u === sl.u) return l; }   // listede (ya da adaylar daha iniyor)
    const kat = sl.pc.kategori;
    for (const x of src) { if (x.s !== sl.s || !(x.p === kat || (kat === "pantolon" && x.p === "spor"))) continue;
      const t = katCoz(x); if (t === null) { sl.uIn = 1; return l; } if (t && t.u === sl.u) { sl.uX = x; return [x].concat(l.filter(y => y !== x)); } }
    { const g = gizliBul(sl.u); if (g === undefined) { sl.uIn = 1; return l; } if (g) { sl.uX = g; return [g].concat(l); } }   // daha ucuzu başka mağazada: listelerde yok ama kombindeki ürün değişmez
    sl.uAra = 1; return l;
  }
  /* Aksesuar (çanta, takı, kemer, şapka, atkı, saat) giysilerden sonra seçilir: bütçe yoksa fiyatı kombindeki en pahalı giysiyi
     aşmaz (bütçe varsa sınırı butceSigdir tutar: toplam bütçeyi aşmaz). Tavanın altında ürünü olmayan kendiliğinden parça düşer
     (s.dus; dusenleriAt), kullanıcının eklediği (s.elle) en ucuzunu alır. */
  const aksTavan = (kb, s, enPahaliGiysi) => AKS_ROL.test(rolBul(s.pc)) && !(kb.butce > 0) && enPahaliGiysi > 0 && kb.k !== "hediye" ? enPahaliGiysi : Infinity;   // hediye fikirleri kombin değil: giysiye göre tavan yok
  const renkBit = r => { const i = r ? renkPalet().findIndex(e => e[0] === r) : -1; return i >= 0 ? 1 << i : 0; };
  // o: kombindeki öteki parçaların toplamı (canlı renkler, bütün renkler, desen var mı, ayakkabının rengi) ve bu parçanın sınırları
  function uyumCeza(x, kb, s, o) {
    const rk = x.rk || 0, c = rk & CANLI, ds = DESENLI.test(qAd(x)); let p = 0;
    if (ds && o.desen) p += 45;
    if (o.yokBit && (rk & o.yokBit)) p += 35;
    if (!s.pc.renk && !kb.renkli && c && ((o.canli && !(c & o.canli)) || (o.desen && !(c & o.renkler)))) p += 40;
    if (ds && o.canli && !(c & o.canli)) p += 30;
    if (o.kemer && o.ayakRk && rk && !(rk & o.ayakRk)) p += 30;
    if (x.eff > 5000 && x.eff > o.orta * 2.2) p += 25;
    return p;
  }
  function kombinSec(kb, src, tohum, kilitliSabit) {   // kilitliSabit: kilitli parça slotListe'nin başında (kombinKaristir)
    const TP = tohum ? null : tercihProfil();
    const tw = kb.slotlar.reduce((s, x) => s + (KAT_AGIR[x.pc.kategori] || 1.5), 0), mag = {};
    let canli = 0, renkler = 0, enPahaliGiysi = 0, desen = 0, ayakRk = 0;
    const eski = kb.tz && !tohum ? new Set(gordum().filter(e => e[1] !== kb.tz).map(e => e[0])) : null, uyum = kb.ortam !== "spor" && kb.k !== "hediye";
    const sira = kb.slotlar.map((s, si) => ({ s, si, aks: AKS_ROL.test(rolBul(s.pc)) ? 1 : 0 })).sort((a, b) => a.aks - b.aks || a.si - b.si);
    sira.forEach(({ s, si }) => {
      s.dus = 0;
      const l = slotListe(s, kb, src); if (!l.length) { s.sec = 0; return; }
      const rol = rolBul(s.pc), giysi = GIYSI_ROL.test(rol), fiyat = i => +(l[i] && l[i].eff) || 0;
      const sec = i => { s.sec = i; mag[l[i].s] = (mag[l[i].s] || 0) + 1; canli |= (l[i].rk || 0) & CANLI; renkler |= l[i].rk || 0; if (DESENLI.test(qAd(l[i]))) desen = 1; if (rol === "ayak") ayakRk = l[i].rk || 0; if (giysi) enPahaliGiysi = Math.max(enPahaliGiysi, fiyat(i)); };
      if (kilitliSabit && s.kilit && s.uX) { sec(0); return; }
      if (s.u) { const i = l.findIndex(x => { const t = katCoz(x); return t && t.u === s.u; }); if (i >= 0) { sec(i); return; } }
      const cap = kb.butce > 0 ? kb.butce * (KAT_AGIR[s.pc.kategori] || 1.5) / tw : Infinity, tavan = aksTavan(kb, s, enPahaliGiysi);
      let en = -1, ep = -1e9; const tamamlayici = /^(ayak|canta|aks|taki)$/.test(rol);
      const ri = s.pc.renk && s.pc.renk !== "cok" && !(s.gev && s.gev.renk) ? renkPalet().findIndex(e => e[0] === s.pc.renk) : -1, rbit = ri >= 0 ? 1 << ri : 0;
      // "Renkli olsun": ana parçalardan ilki canlı renkte; "Daha ucuz": ilk 20 uygun ürünün en ucuzu
      const renkliBu = kb.renkli && !s.pc.renk && /^(ust|tek|takim)$/.test(rol) && !kb.slotlar.some(o => o !== s && o.renkliOldu);
      const say = kb.ucuz ? 20 : kb.tz ? 40 : 12, yokBit = renkBit(s.pc.yok), kemer = /\bkemer\b/.test(norm(s.pc.arama || "")), orta = l.map(x => +x.eff || 0).sort((a, b) => a - b)[l.length >> 1] || 0;
      l.slice(0, say).forEach((x, i) => {
        const rk = x.rk || 0, c = rk & CANLI;
        let p = kb.ucuz ? -x.eff / 100 : (12 - i) - 3 * (mag[x.s] || 0);
        if (kb.tz && !kb.ucuz) p = 12 - i * 0.3 - 3 * (mag[x.s] || 0);
        if (eski && eski.has(urunKod(x))) p -= 12;   // yakında gösterildi: başka ürün önce
        if (x.eff > cap) p -= 100;
        /* Kombin uyumu: en çok bir dikkat çeken parça. İki desenli giysi (leopar bluz + çiçekli etek) ya da desenliyle ayrı bir canlı renk
           yan yana gelmez; kemer ayakkabıyla aynı renkte; benzerlerinden çok pahalı ürün (17.100 TL'lik bot) geride; istenmeyen renk (davette beyaz) geride. */
        if (uyum) p -= uyumCeza(x, kb, s, { canli, renkler, desen, ayakRk, yokBit, kemer, orta });
        if (x.eff > tavan) p -= 1000;   // aksesuar en pahalı giysiden pahalı olmaz
        if (rbit && x.rk && !(x.rk & rbit)) p -= 150;   // istenen renk tutmuyorsa (bej yerine sarı chino) bütçe aşımından da geride
        if (!s.pc.renk) { if (c && canli && !(c & canli)) p -= 5; if (tamamlayici && (rk & renkler & ~CANLI)) p += 2; }
        if (renkliBu && c && !(rk & (1 << 13))) p += 8;
        if (tohum) p += (gkTohum(tohum + "|" + si + "|" + i) % 9) * 0.5;   // günün kombini: ilk sıralardan günün tohumuyla (her gün başka, herkese aynı)
        else if (TP) { p += Math.min(2, TP.mag[x.s] || 0); if (!s.pc.renk && TP.renk && (rk & TP.renk)) p += 1; }   // kişinin sevdiği mağaza ve renkler
        if (p > ep) { ep = p; en = i; } });
      if (renkliBu) s.renkliOldu = 1;
      if (ep < -50) {   // hepsi bütçe payının (ya da aksesuar tavanının) üstünde ya da renk tutmuyor
        const idx = l.map((x, i) => i).filter(i => fiyat(i) <= tavan), tut = rbit ? idx.filter(i => (l[i].rk || 0) & rbit) : [], bil = rbit ? idx.filter(i => !l[i].rk) : [];
        if (!idx.length) { if (!s.elle) s.dus = 1; en = l.reduce((b, x, i) => fiyat(i) < fiyat(b) ? i : b, 0); }   // tavanın altında ürün yok
        else if (ep < -500) en = (tut.length ? tut : idx)[0];   // ilk adaylar tavanın üstünde: listede tavanın altındaki ilk uygun ürün
        else { const aday = tut.length ? tut : bil.length ? bil : idx; en = aday.reduce((b, i) => fiyat(i) < fiyat(b) ? i : b, aday[0]); }   // en ucuzu, istenen renkte olanların (bej chino isteğine sarı chino gelmesin)
      }
      sec(en);
    });
  }
  /* Karıştır: kombin yeni bir tohumla yeniden seçilir (kilitli parçalar kalır); ilk kurulumla aynı kurallar geçerlidir: bütçe payı,
     renk ve desen uyumu, aksesuar tavanı. Şu anki ürünler geride kalır. */
  function kombinKaristir(kb, src) {
    const once = kb.slotlar.map(s => { const l = slotListe(s, kb, src); return l.length ? l[Math.min(Math.max(0, s.sec || 0), l.length - 1)] : null; });
    const kod = once.map(x => x ? urunKod(x) : "").filter(Boolean);
    GORDU = gordum().filter(e => !kod.includes(e[0])).concat(kod.map(u => [u, -1])).slice(-90); save("ir-ai-gor", GORDU);
    kb.tz = 1 + Math.floor(Math.random() * 2147483646);
    kb.slotlar.forEach((s, i) => { s.uAra = 0;
      if (s.kilit) { s.uX = once[i]; s.sec = 0; s.uOk = 0; return; }   // kilitli ürün listenin başına sabitlenir
      s.u = ""; s.uOk = 0; s.uX = null; });
    kombinSec(kb, src, 0, true);
  }
  // Aksesuar tavanına sığmayan kendiliğinden parçalar kombinden çıkar (kilitli ve kullanıcının eklediği kalır); "Yakışır"da yeniden eklenir
  function dusenleriAt(kb, izinli) {
    const dus = kb.slotlar.filter(s => s.dus && !s.kilit && !s.elle && (!izinli || izinli.includes(s)));
    if (dus.length) kb.slotlar = kb.slotlar.filter(s => !dus.includes(s));
    kb.slotlar.forEach(s => { s.dus = 0; });
    return dus;
  }
  /* Bütçe: verildiyse ilk kurulum ve Karıştır toplamı bütçenin altında tutar. Toplam aşıyorsa en pahalı kilitsiz parça,
     listede en üstteki bütçeye sığdıran adayla değişir; sığdıran yoksa en ucuz adayıyla, sonra sıradaki pahalı parça.
     İstenen renk korunur. izinli: değişebilecek parçalar (ilk kurulumda yalnız yeni seçilenler: kayıtlı ürün değişmez).
     tek: tek adım ("Bütçeye uydur" düğmesi: en pahalı parça daha ucuzuyla). deneme: değiştirmez, adım mümkünse true
     (düğme yalnızca işe yarayacaksa çizilir). Değişince true. */
  /* renkSerbest: son çare (butceSigdir): şablonun koyduğu renk (sab) bütçe için bırakılır; kullanıcının yazdığı renk bırakılmaz */
  function butceUydur(kb, src, izinli, tek, deneme, renkSerbest) {
    const B = +kb.butce || 0; if (!(B > 0)) return false;
    const L = new Map(kb.slotlar.map(s => [s, slotListe(s, kb, src)]));
    const fiyat = s => { const l = L.get(s), x = s.sec >= 0 && l.length ? l[Math.min(s.sec || 0, l.length - 1)] : null; return x ? +x.eff || 0 : 0; };
    let degisti = false;
    for (let adim = 0; adim < 24; adim++) {
      const top = kb.slotlar.reduce((t, s) => t + fiyat(s), 0); if (top <= B) break;
      let yapildi = false;
      for (const s of izinli.filter(s => !s.kilit && L.get(s) && L.get(s).length > 1).sort((a, b) => fiyat(b) - fiyat(a))) {
        const l = L.get(s), simdi = fiyat(s), kalan = B - (top - simdi);
        const ri = s.pc.renk && s.pc.renk !== "cok" && !(s.gev && s.gev.renk) && !(renkSerbest && s.pc.sab && !s.pc.renkIstek) ? renkPalet().findIndex(e => e[0] === s.pc.renk) : -1, rbit = ri >= 0 ? 1 << ri : 0;
        const uyar = x => (+x.eff || 0) < simdi && (!rbit || !x.rk || (x.rk & rbit));
        let j = l.findIndex(x => uyar(x) && x.eff <= kalan);
        if (j < 0) j = l.reduce((b, x, i) => uyar(x) && (b < 0 || x.eff < l[b].eff) ? i : b, -1);
        if (j < 0) continue;
        if (deneme) return true;
        s.sec = j; s.u = ""; s.uOk = 0; degisti = yapildi = true; break;
      }
      if (!yapildi || tek) break;
    }
    return degisti;
  }
  // Kombinin seçili ürünlerinin toplamı (panodaki "Toplam" ile aynı: ürünü olan parçalar)
  const slotFiyat = (kb, s, src) => { const l = slotListe(s, kb, src), x = s.sec >= 0 && l.length ? l[Math.min(s.sec || 0, l.length - 1)] : null; return x ? +x.eff || 0 : 0; };
  const kombinToplam = (kb, src) => kb.slotlar.reduce((t, s) => t + slotFiyat(kb, s, src), 0);
  /* Bütçe her otomatik adımda (ilk kurulum, Karıştır, öneri çipleri, mod/mağaza/bütçe/beden/tür değişimi) aşılmaz: önce
     butceUydur (pahalı parça daha ucuzuyla); yine aşıyorsa kendiliğinden eklenen isteğe bağlı parçalar düşer: önce takı ve
     aksesuar, sonra çanta, en son dış giyim (dış giyim ancak çekirdekten kalan bütçe yetiyorsa kalır). Çekirdek, kilitli ve
     kullanıcının eklediği parça düşmez; elle yapılan değişiklik bütçeyi aşabilir (panoda uyarı ve "Bütçeye uydur").
     Düşen parçaların adı kb._dusenAd'da (kombin mesajında bir cümle). */
  function butceSigdir(kb, src, izinli) {
    kb._dusenAd = []; const B = +kb.butce || 0; if (!(B > 0)) return [];
    butceUydur(kb, src, izinli);
    const dusen = [];
    for (const grup of [/^(taki|aks)$/, /^canta$/, DIS_ROL]) {
      for (let top = kombinToplam(kb, src); top > B; top = kombinToplam(kb, src)) {
        const aday = kb.slotlar.filter(s => !s.kilit && !s.elle && izinli.includes(s) && grup.test(rolBul(s.pc)) && slotListe(s, kb, src).length);
        if (!aday.length) break;
        const s = aday.reduce((a, b) => slotFiyat(kb, b, src) > slotFiyat(kb, a, src) ? b : a);
        kb.slotlar = kb.slotlar.filter(x => x !== s); dusen.push(s);
      }
      if (kombinToplam(kb, src) <= B) break;
    }
    if (kombinToplam(kb, src) > B) butceUydur(kb, src, izinli.filter(s => kb.slotlar.includes(s)), false, false, true);   // son çare: şablonun rengi (siyah ayakkabı…) bütçe için bırakılır
    kb._dusenAd = dusen.map(s => String(s.pc.arama || PMAP[s.pc.kategori].name).toLocaleLowerCase("tr-TR"));
    return dusen;
  }
  const pSlotAd = s => { const a = slotEtiket(s, s._x); return a ? a.charAt(0).toLocaleUpperCase("tr-TR") + a.slice(1) : PMAP[s.pc.kategori].name; };
  /* Yuva etiketi seçilen gerçek ürüne göre (v163): etiketteki renk, nitelik (şişme, saten…) ve tür sözcüğü üründe doğrulanmıyorsa
     yazılmaz; renk düştüyse ürünün tek rengi yazılır. "beyaz şişme mont" yerine şişme olmayan beyaz mont → "beyaz mont"; beyaz
     mont yoksa gri mont → "gri mont". Paylaşılan ya da kayıtlı kombinin yuvaya uymayan kendi ürünü de böyle adlanır. */
  function slotEtiket(s, x) {
    let a = String(s.pc.arama || ""); if (!a || !x) return a;
    const ad = qAd(x), rk = x.rk || 0, P = renkPalet();
    const ri = s.pc.renk && s.pc.renk !== "cok" ? P.findIndex(e => e[0] === s.pc.renk) : -1;
    const renkYok = ri >= 0 && !(rk & (1 << ri));
    NITELIK.forEach(([soz, re]) => { if (soz.test(norm(a)) && !re.test(ad)) a = a.split(" ").filter(w => !soz.test(norm(w))).join(" "); });
    const t = norm(a), qTur = turStil(s.pc.kategori, t, t)[0], pt = urunTS(x)[0]; let turSildi = false;
    if (qTur && pt !== qTur) { const re = ((TUR_RE[s.pc.kategori] || []).find(e => e[0] === qTur) || [])[1]; if (re) { a = a.split(" ").filter(w => !re.test(norm(w))).join(" "); turSildi = true; } }
    if (renkYok) { a = renksiz(a); const bitler = P.map((e, i) => rk & (1 << i) ? e[0] : "").filter(k => k && k !== "cok"); if (bitler.length === 1 && RENK_TR[bitler[0]]) a = RENK_TR[bitler[0]] + " " + a; }
    // Yuva gevşediyse ya da tür sözcüğü düştüyse ürünün kendi türü yazılır (gevşeyen "beyaz şişme mont" yuvasında palto: "beyaz kaban")
    const ptAd = TUR_AD[s.pc.kategori + "|" + pt];
    if ((s.gev || turSildi) && ptAd && pt !== qTur) { const rw = a.split(" ").filter(w => w && !renksiz(w)).join(" "); a = (rw ? rw + " " : "") + ptAd.toLocaleLowerCase("tr-TR"); }
    a = a.replace(/\s+/g, " ").trim();
    return a || PMAP[s.pc.kategori].name.toLocaleLowerCase("tr-TR");
  }
  // Kombine eklenebilecek parçalar: etkinliğe göre sırada, ortama uyan, kombinde olmayan ve uygun ürünü olanlar
  function ekSecenekler(kb, src) {
    const izinS = ORTAM_STIL[kb.ortam] ? ORTAM_STIL[kb.ortam][1] : null, m = planMevsim(kb.k, kb.mevsim);
    const var_ = new Set(kb.slotlar.map(s => s.pc.kategori + "|" + turStil(s.pc.kategori, norm(s.pc.arama || ""), "")[0])), cantaVar = kb.slotlar.some(s => s.pc.kategori === "canta");
    return ekSira(kb).map(id => AI_EKLE.find(e => e[0] === id)).filter(e => {
      if (!e) return false;
      const [tur, st] = turStil(e[2].kategori, norm(e[2].arama), "");
      if (e[2].kategori === "canta" ? cantaVar : var_.has(e[2].kategori + "|" + tur)) return false;
      const r = rolBul(e[2]); if (DIS_ROL.test(r) && (kb.slotlar.some(s => rolBul(s.pc) === r) || rolCakisir(r, new Set(kb.slotlar.map(s => rolBul(s.pc)))))) return false;   // kombinde dış giyim varsa (takımda ceket) yok
      if (izinS && !izinS.includes(st)) return false;
      if (kb.cins === "erkek" && /^(kupe|kolye)$/.test(e[0])) return false;
      if (kb.cins === "kadin" && e[0] === "kravat") return false;
      return kombinBul(Object.assign({ o: kb.ortam || "", m }, e[2]), kbCins(kb), src).length > 0;
    });
  }
  /* Stil notu: seçilen ürünlerin renklerinden ve etkinlikten iki kısa gözlem (kullanıcının aklına gelmeyebilecek ipucu).
     Renkler ürünün kendi renk bilgisinden okunur; tahmin yazılmaz. */
  /* Etkinlik ipuçları: her cümle kombinin seçili ürünleriyle denetlenir; kombin cümleye uymuyorsa (ör. çanta yeşil,
     ayakkabı siyahken "çanta ile ayakkabıyı aynı tonda seç") ya da cümlenin andığı parça kombinde yoksa cümle yazılmaz.
     Denetimi olmayan cümle (mağazanın değişim süresi) kombin hakkında bir şey söylemez, hep yazılır. */
  const DESENLI = /\b(cicekli|desenli|baskili|kareli|ekose|cizgili|puantiyeli|leopar|zebra|kamuflaj|batik|etnik|geometrik|jakarli|motifli)\b/;
  const PARLAK_AD = /\b(payet|payetli|pul|pullu|simli|parlak|metalik|lame|neon|glitter|isiltili)\b/;
  const koyuMu = p => p.renk >= 0 && !!((KOYU_MASKE >> p.renk) & 1), canliMi = p => p.renk >= 0 ? !!((CANLI >> p.renk) & 1) : !!(p.rk & (1 << 13));
  const ayniRenk = (a, b) => !!a && !!b && a.renk >= 0 && a.renk === b.renk, adda = (k, re) => k.P.some(p => re.test(p.ad));
  const IPUCU = {
    hediye: [["hediyede beden derdi olmayan parçalar (saat, çanta, şal, kemer) daha güvenli", k => k.P.every(p => /^(canta|aks|taki)$/.test(p.rol))], ["mağazanın değişim süresine de bak"]],
    is: [["iş görüşmesinde koyu ve düz renkler güven verir", k => k.ana.length && k.ana.every(p => koyuMu(p) || (p.rol === "ust" && p.renk === 1)) && !k.ana.some(p => DESENLI.test(p.ad))],
      ["ayakkabı ile kemer aynı renkte olsun", k => ayniRenk(k.ayak, k.kemer)], ["aksesuarı az tut", k => k.P.filter(p => /^(aks|taki)$/.test(p.rol)).length <= 1]],
    davet: {
      kadin: [["düğünde beyazdan ve gelini gölgede bırakacak kadar parlak tonlardan kaçın", k => !k.ana.some(p => p.renk === 1) && !adda(k, PARLAK_AD)], ["çanta ile ayakkabıyı aynı tonda seç", k => ayniRenk(k.canta, k.ayak)]],
      erkek: [["kemer ve ayakkabı aynı renkte olsun", k => ayniRenk(k.kemer, k.ayak)],
        ["kravat takımdan bir ton açık ya da koyu seçilirse öne çıkar", k => !!k.kravat && !!k.takim && k.kravat.renk >= 0 && k.takim.renk >= 0 && k.kravat.renk !== k.takim.renk]],
      cocuk: [["uzun gece için rahat kumaş ve düz taban önemli", k => !!k.ayak && !/\b(topuk|topuklu|platform|dolgu)\b/.test(k.ayak.ad)], ["üşürse diye ince bir hırka yanında olsun", k => adda(k, /\bhirka\b/)]] },
    mezuniyet: [["fotoğrafta düz ve koyu renkler iyi durur", k => k.ana.length && k.ana.every(koyuMu) && !k.ana.some(p => DESENLI.test(p.ad))],
      ["parlak desen yerine kesimi temiz parçalar seç", k => !k.P.some(p => DESENLI.test(p.ad) || PARLAK_AD.test(p.ad))]],
    taziye: [["sade, koyu ve mat renkler", k => k.ana.length && k.ana.every(koyuMu) && !adda(k, PARLAK_AD) && !k.ana.some(p => DESENLI.test(p.ad))], ["parlak takı, desen ve dekolte yok", k => !k.P.some(p => PARLAK_AD.test(p.ad) || DESENLI.test(p.ad) || /\bdekolte/.test(p.ad))]],
    sik: [["kombinde tek bir dikkat çeken parça yeter; gerisini nötr tut ki o parça öne çıksın", k => k.ana.filter(canliMi).length === 1]],
    spor: [["pamuk teri tutar; nefes alan teknik kumaş ve ayağı saran ayakkabı seç", k => !!k.ayak && !adda(k, /\bpamuk/)]],
    futbol: [["halı sahada çim krampon değil halı saha ayakkabısı giy", k => !!k.ayak && /\b(hali saha|turf|tf)\b/.test(k.ayak.ad)], ["şort ve nefes alan tişört terlemeyi azaltır", k => adda(k, /\bsort\b/) && adda(k, /\btisort\b/)]],
    outdoor: [["katmanlı giy: teknik tişört, üstüne su geçirmez mont", k => adda(k, /\btisort\b/) && k.P.some(p => p.rol === "dis")], ["bot ve çorap su geçirmez olsun", k => k.P.some(p => p.kat === "bot") && adda(k, /\bcorap\b/)]],
    kayak: [["üç kat giy: teri atan içlik, ısıyı tutan polar, en üstte su geçirmez mont ve pantolon", k => adda(k, /\b(iclik|termal)\b/) && adda(k, /\bpolar\b/) && k.P.some(p => p.rol === "dis") && k.P.some(p => p.rol === "alt")],
      ["eldiven ve bere ısı kaybını en çok azaltır", k => adda(k, /\beldiven\b/) && adda(k, /\bbere\b/)]],
    yilbasi: [["tek parlak parça (payet ya da kadife) yeter", k => k.P.filter(p => PARLAK_AD.test(p.ad) || /\bkadife\b/.test(p.ad)).length === 1],
      ["gerisi sade ve koyu kalırsa göz yorulmaz", k => { const l = k.ana.filter(p => !PARLAK_AD.test(p.ad) && !/\bkadife\b/.test(p.ad)); return l.length && l.length < k.ana.length && l.every(koyuMu); }],
      ["gece dışarısı soğuk: kabanı unutma", k => k.P.some(p => p.rol === "dis")]],
    yaz: [["keten ve pamuk serin tutar", k => k.ana.some(p => /\b(keten|pamuk|pamuklu)\b/.test(p.ad))], ["açık renkler güneşi daha az çeker", k => k.ana.length && !k.ana.some(p => p.renk < 0 || [0, 3, 6].includes(p.renk))]],
    kis: [["katmanlı giy: ince triko üstüne kaban", k => k.P.some(p => p.kat === "triko") && k.P.some(p => p.rol === "dis")], ["atkı ya da bereyle kombine bir renk katabilirsin", k => k.P.some(p => /\b(atki|bere)\b/.test(p.ad) && canliMi(p))]],
    gunluk: [["nötr bir temele (jean, beyaz tişört) tek renkli bir parça eklemek kombini canlandırır", k => k.P.some(p => /\b(jean|kot|denim)\b/.test(p.ad) || (/\btisort\b/.test(p.ad) && p.renk === 1)) && k.ana.filter(canliMi).length === 1]] };
  const RENK_AD = ["siyah", "beyaz", "gri", "lacivert", "mavi", "yeşil", "kahverengi", "bej", "kırmızı", "pembe", "mor", "sarı", "turuncu", "çok renkli"];
  function stilNotu(kb, secilen) {
    const ip = IPUCU[kb.k] || IPUCU[{ resmi: "davet", sik: "sik", spor: "spor", gunluk: "gunluk" }[kb.ortam]] || [], cumle = Array.isArray(ip) ? ip : ip[kb.cins] || ip.kadin || [];
    // İpucu cümleleri yalnızca kombin onlara uyuyorsa (seçili ürünlerin rolü, adı ve rengiyle denetlenir)
    const renkNo = r => { if (!r || (r & (1 << 13))) return -1; for (let i = 0; i < 13; i++) if (r & (1 << i)) return i; return -1; };
    const P = secilen.map(o => ({ rol: rolBul(o.s.pc), kat: o.s.pc.kategori, ad: qAd(o.x), rk: o.x.rk || 0, renk: renkNo(o.x.rk || 0) })), bir = f => P.find(f);
    const k = { P, ana: P.filter(p => !/^(aks|taki)$/.test(p.rol)), ayak: bir(p => p.rol === "ayak"), canta: bir(p => p.rol === "canta"),
      kemer: bir(p => /\bkemer\b/.test(p.ad)), kravat: bir(p => /\b(kravat|papyon)\b/.test(p.ad)), takim: bir(p => p.rol === "takim") };
    const uyan = cumle.filter(c => !c[1] || c[1](k)).map(c => c[0]);
    const ipucu = uyan.length ? uyan.join("; ").charAt(0).toLocaleUpperCase("tr-TR") + uyan.join("; ").slice(1) + "." : "";
    // Ana parçaların renkleri (aksesuar hariç)
    const ana = secilen.filter(o => !/^(aks|taki)$/.test(rolBul(o.s.pc))).map(o => o.x.rk || 0).filter(r => r && !(r & (1 << 13)));
    const renk = r => { for (let i = 0; i < 13; i++) if (r & (1 << i)) return i; return -1; };
    const ad = [...new Set(ana.map(renk).filter(i => i >= 0))], canli = ad.filter(i => (CANLI >> i) & 1);
    let r = "";
    if (ad.length >= 2) {
      const l = ad.map(i => RENK_AD[i]).join(", "), say = ["", "bir", "iki", "üç", "dört", "beş", "altı"][canli.length] || String(canli.length);   // bütün renkler ve doğru sayı
      r = canli.length === 0 ? "Renkler " + l + ": nötr tonlar birbirini tutar, sade ve dengeli bir görünüm." :
        canli.length === 1 ? "Renkler " + l + ": " + RENK_AD[canli[0]] + " tek vurgu, diğerleri nötr; dikkat o parçada toplanır." :
        "Renkler " + l + ": " + say + " canlı renk var; birini nötrle (siyah, beyaz, bej) değiştirirsen kombin daha dengeli olur.";
    }
    return [r, ipucu].filter(Boolean).join(" ");
  }
  /* Pano üstündeki tercih satırı: beden ve mağaza modu (dokununca değişir). Tek mağaza modlarında altında mağaza seçici:
     yalnızca bu kombini kurabilen mağazalar (kurabilenMagazalar; seçili olan başta). Kurabilen mağaza yoksa mod seçilemez
     (soluk), dokununca nedeni tek satırla yazar. */
  const MAG_MOD = [["", "Karışık"], ["altust", "Giysiler tek mağaza"], ["tek", "Hepsi tek mağaza"]];
  const magNeden = (kb, m) => { const k = [kb.beden && kb.beden.length ? "bedenine" : "", kb.butce > 0 ? "bütçene" : ""].filter(Boolean).join(" ve ");
    return (m === "altust" ? "Giysiler tek mağazadan" : "Tek mağazadan") + " kurulamıyor: " + (m === "altust" ? "üst ve altı (ya da elbiseyi)" : "zorunlu parçaların hepsini (üst ve alt ya da elbise, ayakkabı)") +
      (k ? " " + k + " uygun" : "") + " bulunduran mağaza yok."; };
  document.addEventListener("toggle", e => { if (e.target && e.target.classList && e.target.classList.contains("pano-ayar")) AI.ayarAcik = e.target.open; }, true);
  function kbTercihHtml(kb, src) {
    if (!kb.cins) return "";
    const bd = bedenAdi(kb.beden), on = kb.mag || "", liste = m => m ? kurabilenMagazalar(kb, src, m) : [];
    let h = '<div class="kb-ter"><div class="kb-sec"><button class="kb-bd" data-kbbutce>Bütçe: <b>' + esc(kb.butce > 0 ? tl(kb.butce) : "yok") + "</b></button>" +
      '<button class="kb-bd" data-kbbeden>Beden: <b>' + esc(bd || "karışık") + "</b></button>" +
      (kb.slotlar.every(s => EVK.has(s.pc.kategori)) || kb.k === "hediye" ? "" : '<button class="kb-bd" data-kbmevsim>Mevsim: <b>' + esc(MEVSIM_AD[kbMevsim(kb)] || "") + "</b></button>") +   // v164
      "</div>" +
      '<div class="kb-mag" role="group" aria-label="Mağaza tercihi">' + MAG_MOD.map(m => { const kapali = m[0] && !liste(m[0]).length;
        return '<button class="ai-cip ince' + (m[0] === on ? " on" : "") + (kapali ? " kapali" : "") + '" data-kbmag="' + m[0] + '" aria-pressed="' + (m[0] === on) + '"' + (kapali ? ' aria-disabled="true"' : "") + ">" + esc(m[1]) + "</button>"; }).join("") + "</div></div>";
    if (on && on !== "once") {
      const secili = kb.magS || kb.mS || "", l = liste(on).slice().sort((a, b) => (b.s === secili) - (a.s === secili));
      if (l.length) h += '<div class="kb-magl" role="group" aria-label="' + (on === "altust" ? "Giysilerin mağazası" : "Mağaza") + '"><span>Mağaza</span><div class="kb-magl-i">' +
        l.map(o => '<button class="ai-cip ince' + (o.s === secili ? " on" : "") + '" data-kbmags="' + esc(o.s) + '" aria-pressed="' + (o.s === secili) + '">' + esc(BRANDS[o.s].name) + "</button>").join("") + "</div></div>";
    }
    if (kb._magNot) h += '<p class="kb-neden" role="status">' + esc(kb._magNot) + "</p>";
    return h;
  }
  /* Panonun üstünde bütçe, beden ve tür (20 Aralık 2026): dokununca seçenekler alttan açılır, seçilince kombin yerinde yeniden
     kurulur (sohbete yeni mesaj eklenmez). Tür yalnızca kadın/erkek resmi ve şık etkinlikte (takım elbise mi, elbise mi…). */
  const BUTCE_SECENEK = [0, 2000, 3000, 5000, 7500, 10000, 15000];
  /* Elbise mi pantolon mu (22 Aralık 2026): başlığın altında tek sıra; o anki kombinin türü seçili gelir, dokunulan tür kombini yerinde
     yeniden kurar. Zorunlu değildir. Sade sayfada (v179) ayarların içine girince bulunamıyordu. Yalnızca seçimin anlamlı olduğu yerde:
     kadında günlük, iş, davet, şık; erkekte takım/ceket seçilen resmi ve şık etkinlikler. Kişi giysiyi kendisi yazdıysa ("kırmızı
     elbiseyle…"), kombin fotoğraftan, kayıttan ya da paylaşımdan geldiyse gösterilmez. */
  const TUR_AD_KISA = { kadin: { elbise: "Elbise", pantolon: "Pantolon", etek: "Etek", takim: "Takım" }, erkek: { takim: "Takım elbise", ceket: "Ceketli", gomlek: "Ceketsiz" } };
  const turSecenek = kb => {
    const A = TUR_AD_KISA[kb.cins]; if (!A || !kb.ist || !kb.slotlar.length || parcalarBul(kb.ist).some(p => !/^(aksesuar|taki|canta)$/.test(p.kategori))) return null;
    const l = Object.keys(A).filter(t => turSablon(kb.cins, kb.k, t, kbMevsim(kb))); return l.length > 1 ? l.map(t => [t, A[t]]) : null;
  };
  const turSimdi = kb => { const R = new Set(kb.slotlar.map(s => rolBul(s.pc))), ceket = R.has("ceket");
    if (kb.cins === "erkek") return R.has("takim") ? "takim" : ceket ? "ceket" : R.has("alt") ? "gomlek" : "";
    return R.has("tek") ? "elbise" : kb.slotlar.some(s => s.pc.kategori === "elbise") ? "etek" : R.has("takim") || (ceket && R.has("alt")) ? "takim" : R.has("alt") ? "pantolon" : ""; };
  const turHtml = kb => { const l = turSecenek(kb); if (!l) return ""; const on = turSimdi(kb);
    return '<div class="pano-tur" role="group" aria-label="Kombinin türü">' + l.map(x => '<button class="ai-cip' + (x[0] === on ? " on" : "") + '" data-kbsec="tur|' + x[0] + '" aria-pressed="' + (x[0] === on) + '">' + esc(x[1]) + "</button>").join("") + "</div>"; };
  // Cümlede yazılan beden ve numara o kombine (kalıcı tercihe değil); yetişkin kombininde (v164)
  function cumleBeden(kb, text) { if (kb.cins !== "kadin" && kb.cins !== "erkek") return; const t = bedenOku(text); if (t.length) kb.beden = t; }
  // Kombinin mevsimi: kurulurken bulunan, yoksa parçaların mevsimi, o da yoksa etkinliğin/bugünün
  const kbMevsim = kb => kb.mevsim || ((kb.slotlar || []).map(s => s.pc && s.pc.m).find(m => MEVSIM_AD[m])) || planMevsim(kb.k);
  function kbSecimPencere(tur) {
    const kb = AI.kb; if (!kb) return;
    const cip = (attr, v, ad, on) => '<button class="ai-cip' + (on ? " on" : "") + '" ' + attr + '="' + esc(v) + '" aria-pressed="' + !!on + '">' + esc(ad) + "</button>";
    let baslik = "", secenek = "";
    if (tur === "butce") { baslik = "Bütçe"; const l = BUTCE_SECENEK.includes(+kb.butce || 0) ? BUTCE_SECENEK : BUTCE_SECENEK.concat(+kb.butce).sort((a, b) => a - b);
      secenek = l.map(v => cip("data-kbsec", "butce|" + v, v ? tl(v) + "'ye kadar" : "Bütçe yok", (+kb.butce || 0) === v)).join(""); }
    else if (tur === "beden") { baslik = "Beden"; const bd = (kb.beden || []).join(",");
      const prof = KISILER.filter(k => k && k.id && (k.k === kb.cins || !k.k || k.k === "all") && kisiBedenler(k).length);
      secenek = prof.map(k => cip("data-kbsec", "beden|kisi-" + k.id, k.ad + " (" + bedenAdi(kisiBedenler(k)) + ")", kisiBedenler(k).join(",") === bd && !!bd)).join("") +
        (kb.cins === "cocuk" ? "" : HIZLI_BEDEN.map(b => cip("data-kbsec", "beden|g:" + b, b, bd === "g:" + b)).join("")) + cip("data-kbsec", "beden|karisik", "Karışık (beden fark etmez)", !bd); }
    else if (tur === "mevsim") { baslik = "Mevsim"; const on = kbMevsim(kb);
      secenek = ["ilkbahar", "yaz", "sonbahar", "kis"].map(m => cip("data-kbsec", "mevsim|" + m, MEVSIM_AD[m], m === on)).join(""); }
    openSheet('<h2 id="sheet-t">' + esc(baslik) + '</h2><div class="kb-secp">' + secenek + '</div><button class="btn block ghost" data-close-sheet>Kapat</button>');
  }
  // Seçim uygulanır: kombin aynı yerde yeniden kurulur (kilitli parçalar kalır); bütçe ve beden seçimi saklanır
  function kbSecimUygula(deger) {
    const kb = AI.kb; if (!kb) return;
    const [tur, v] = String(deger).split("|");
    if (tur === "butce") { kb.butce = Math.max(0, +v || 0); AI.bil.butce = kb.butce; kbYenidenSec(kb); track("ai_butce", { butce: kb.butce }); }
    else if (tur === "beden") {
      let t = [], kisi = ""; if (/^kisi-/.test(v)) { const k = kisiBul(v.slice(5)); if (k) { t = kisiBedenler(k); kisi = k.id; } } else if (v !== "karisik") t = [v];
      kb.beden = t; AI.bil.beden = t; AITER.beden[cinsAnahtar(kb.cins, kb.cc)] = { t, kisi }; aiTerKaydet(); kbYenidenSec(kb); track("ai_beden", { tur: kisi ? "profil" : t.length ? "hizli" : "karisik" });
    } else if (tur === "tur") {
      if (v === turSimdi(kb)) return;
      const plan = aiYerelPlan(kb.ist || kb.baslik || "", kb.cins, kb.cc, v, v === "fark" ? (window.DIPBU_TEST ? 0 : Math.random()) : undefined); if (!plan) return;
      const kilitli = kb.slotlar.filter(s => s.kilit), roller = new Set(kilitli.map(s => rolBul(s.pc)));
      const yeni = plan.parcalar.filter(p => !roller.has(rolBul(p)) && !kilitli.some(s => rolCakisir(rolBul(p), new Set([rolBul(s.pc)]))));
      kb.slotlar = kilitli.concat(yeni.map(pc => ({ pc, kilit: false, u: "" })));
      Object.assign(kb, { stil: plan.stil || "", stilAcik: plan.stilAcik ? 1 : 0, dis: plan.dis ? 1 : 0, st: plan.st || "" }); delete kb.kid; kbYenidenSec(kb); track("ai_tur", { tur: v });
    } else if (tur === "mevsim" && MEVSIM_AD[v]) {
      /* Mevsim (v164): cümleden kurulan kombin o mevsimle yeniden kurulur (tatilde yaz/kış şablonu, başlık); fotoğraftan ya da
         paylaşılan kombinde parçalar aynı kalır, yalnızca mevsimleri değişir. Kilitli parça kalır. */
      const plan = kb.ist ? aiYerelPlan(kb.ist, kb.cins, kb.cc, kb.stil || "", undefined, v) : null;   // seçili tür (stil) korunur
      if (plan && plan.parcalar.length) {
        const kilitli = kb.slotlar.filter(s => s.kilit), roller = new Set(kilitli.map(s => rolBul(s.pc)));
        const yeni = plan.parcalar.filter(p => !roller.has(rolBul(p)) && !kilitli.some(s => rolCakisir(rolBul(p), new Set([rolBul(s.pc)]))));
        kb.slotlar = kilitli.concat(yeni.map(pc => ({ pc, kilit: false, u: "" })));
        Object.assign(kb, { baslik: plan.baslik, k: plan.k, ortam: plan.ortam, dis: plan.dis ? 1 : 0 });
      } else kb.slotlar.forEach(s => { if (!s.kilit) s.pc = Object.assign({}, s.pc, { m: v }); });
      kb.mevsim = v; delete kb.kid; kbYenidenSec(kb); track("ai_mevsim", { mevsim: v });
    }
    AI.odak = true; aiDegisti(); aiKaydet(); closeSheet(); soft();
  }
  /* Kombinin tercihleri: beden (soru ya da cihazdaki seçim) ve mağaza modu. Mağaza sayfasından açılan kombin o mağazadan:
     bütün parçaları kurabiliyorsa "Hepsi tek mağaza", yalnızca giysileri kurabiliyorsa "Giysiler tek mağaza", hiçbirini
     kuramıyorsa karışık (nedeni yazar). */
  /* Seçilen mağazaya göre kombin (22 Aralık 2026): kişi mağazayı kendisi seçtiyse ve o mağaza bu parçaları kuramıyorsa, aynı etkinliğin
     mağazada bulunan başka bir çeşidi kurulur (FLO'da siyah jean yok, sweatshirt + eşofman altı + sneaker var). Yine tamamlanamıyorsa
     mağazada en çok parçası olan çeşit kalır ve mod "once" olur: mağazada olan her parça oradan gelir, olmayanın nereden geldiği yazar
     (magazaNotu). Eskiden seçim sessizce bırakılıyor, bütün parçalar başka mağazalardan geliyordu. Giysiyi kişi yazdıysa parçalar değişmez. */
  const RAHAT_PLAN = [[["sweat", "sweatshirt", ""], ["pantolon", "pantolon", ""], ["ayakkabi", "sneaker", ""]], [["sweat", "sweatshirt", ""], ["pantolon", "eşofman altı", ""], ["ayakkabi", "sneaker", ""]],
    [["tisort", "tişört", ""], ["pantolon", "pantolon", ""], ["ayakkabi", "sneaker", ""]], [["tisort", "tişört", ""], ["pantolon", "eşofman altı", ""], ["ayakkabi", "sneaker", ""]], [["spor", "eşofman takımı", ""], ["ayakkabi", "sneaker", ""]]];
  // Aynı etkinliğin öteki çeşitleri, renk aramayan hâlleri ve günlükte rahat takımlar (kişi giysiyi yazmadıysa); istenmeyen parça girmez
  function planAday(kb) {
    if (!kb.ist || !kb.slotlar.length || kb.slotlar.some(s => s.kilit || s.u || s.pc.mar) || parcalarBul(kb.ist).some(p => !/^(aksesuar|taki|canta)$/.test(p.kategori))) return null;
    const m = kbMevsim(kb), rahat = /^(gunluk|kis|yaz|sade|sokak)$/.test(kb.k), eski = kb.slotlar;
    const renksizP = L => L.map(a => [a[0], renksiz(a[1]), ""]), cesit = ["", "|elbise", "|pantolon", "|etek", "|takim", "|ceket", "|gomlek"].flatMap(t => (CESIT[kb.cins + "|" + kb.k + t] || []).map(cesitCoz)).filter(c => !c.m || (c.m === "k") === kisMi(m)).map(c => c.l);
    const temel = eski.map(s => [s.pc.kategori, s.pc.arama, s.pc.renk]), aday = [temel].concat(cesit, [renksizP(temel)], cesit.map(renksizP), !rahat ? [] : !kisMi(m) ? RAHAT_PLAN : RAHAT_PLAN.flatMap(L => [L.map(a => a[1] === "sneaker" ? ["bot", "bot", ""] : a), L]));   // kışın önce botla
    const kur = L => L.map(sablonParca).filter(p => kb.mevsim !== "yaz" || p.kategori !== "sweat").map(p => Object.assign(p, { o: /^eşofman/.test(p.arama) ? "spor" : kb.ortam, m }, eski[0].pc.sade ? { sade: eski[0].pc.sade } : {}));
    return aday.map((L, i) => i ? kur(L) : eski.map(s => s.pc)).filter((P, i) => !i || !(kb.olm || []).some(o => P.some(pc => olmPc(o, pc))));
  }
  function magazaPlani(kb, S, src) {
    const aday = planAday(kb); if (!aday || kurabilenMagazalar(kb, src, "tek").some(o => o.s === S)) return;
    const l = src.filter(x => x.s === S), cins = kbCins(kb), bd = kb.beden || [], eski = kb.slotlar; l.mg = S; if (!l.length) return;
    const var_ = p => { const b = kombinBul(p, cins, l), t = b.tum || b; return t.some(x => !bd.length || (bedenUyar(x, bd) !== false && !bedenYok(x, bd))); };
    const puanli = aday.map((P, i) => { const c = P.filter(p => CEKIRDEK_ROL.test(rolBul(p))), n = c.filter(var_).length; return { P, i, n, tam: c.length > 1 && n === c.length }; });
    const dene = o => { kb.slotlar = o.i ? o.P.map(pc => ({ pc, kilit: false, u: "" })) : eski; };
    for (const o of puanli.filter(o => o.tam).slice(0, 14)) { dene(o); if (kurabilenMagazalar(kb, src, "tek").some(x => x.s === S)) return; }
    dene(puanli.reduce((a, b) => b.n > a.n ? b : a, puanli[0]));
  }
  /* Bütçe bu çeşidin en ucuz ürünlerine bile yetmiyorsa (3.000 TL'ye çizmeli kombin 3.349 TL tutuyordu) aynı etkinliğin bütçeye sığan
     çeşidi kurulur; hiçbiri sığmıyorsa en ucuzu kalır ve panoda ne kadar aştığı yazar. */
  function butcePlani(kb, src) {
    const B = +kb.butce || 0, aday = B > 0 && !kb.mag && !kb.magS && planAday(kb); if (!aday) return;
    const bd = kb.beden || [], cins = kbCins(kb), en = pc => { const b = yuvaBul(pc, cins, src); let f = Infinity; (b.tum || b).forEach(x => { if (x.eff < f && (!bd.length || (bedenUyar(x, bd) !== false && !bedenYok(x, bd)))) f = x.eff; }); return f; };
    const top = P => { const c = P.filter(p => CEKIRDEK_ROL.test(rolBul(p))); return c.length > 1 ? c.reduce((t, p) => t + en(p), 0) : Infinity; };
    let eniyi = null; for (let i = 0; i < aday.length; i++) { const t = top(aday[i]); if (t <= B) { eniyi = { i, t }; break; } if (!eniyi || t < eniyi.t) eniyi = { i, t }; }
    if (eniyi && eniyi.i && eniyi.t < Infinity) kb.slotlar = aday[eniyi.i].map(pc => ({ pc, kilit: false, u: "" }));
  }
  function kbTercihUygula(kb, src) {
    if (kb.beden === undefined) { const t = AITER.beden[cinsAnahtar(kb.cins, kb.cc)]; kb.beden = AI.bil.beden || (t && t.t) || []; }
    if (kb.magS === undefined) kb.magS = AI.bil.magS || "";
    if (kb.mag === undefined) {
      if (kb.magS) {
        const S = kb.magS; magazaPlani(kb, S, src); kb.mag = kurabilenMagazalar(kb, src, "tek").some(o => o.s === S) ? "tek" : kurabilenMagazalar(kb, src, "altust").some(o => o.s === S) ? "altust" : "once";
      } else { kb.mag = AI.bil.mag !== undefined ? AI.bil.mag : AITER.mag || ""; butcePlani(kb, src); }
    }
  }
  /* Seçili mod ya da mağaza bu kombini artık kuramıyorsa (beden, bütçe, parça değişti): mod karışığa, mağaza kurabilen ilk
     mağazaya döner; nedeni bir satır yazar. Kilitli parça mağaza tercihinde de kalır. */
  function kbMagazaDenetle(kb, src) {
    if (!kb.mag || kb.mag === "once") return;
    const l = kurabilenMagazalar(kb, src, kb.mag);
    // Kişinin baştan seçtiği mağaza bırakılmaz: orada olan parçalar oradan, olmayanlar başka mağazadan (yazılarak)
    if (kb.magS && kb.magS === AI.bil.magS && !l.some(o => o.s === kb.magS)) { kb.mag = "once"; kbYenidenSec(kb); return; }
    if (!l.length) { const not = magNeden(kb, kb.mag); kb.mag = ""; kb.magS = ""; kbYenidenSec(kb); kb._magNot = not; return; }
    if (kb.magS && !l.some(o => o.s === kb.magS)) { const eski = kb.magS; kb.magS = ""; kbYenidenSec(kb);
      kb._magNot = (BRANDS[eski] ? BRANDS[eski].name : "Seçilen mağaza") + " bu kombini" + ([kb.beden && kb.beden.length ? " bu bedenle" : "", kb.butce > 0 ? " bu bütçeyle" : ""].filter(Boolean).join(" ve") || "") + " kuramıyor; " + BRANDS[l[0].s].name + " seçildi."; }
    else if (kb.mS && !kb.magS && !l.some(o => o.s === kb.mS)) kbYenidenSec(kb);
  }
  /* Mağaza tercihi (tek mağaza, giysiler tek mağaza, mağaza sayfasından kombin) varken başka mağazadan gelen parçalar:
     hangi parça hangi mağazadan ve neden, tek cümle. Neden: o mağazada bu kombine uygun ürün yok, bedenine uygun yok ya da parça kilitli. */
  function magazaNotu(kb, secilen, src) {
    if (!kb.mag && !kb.magS) return "";
    const dis = [], kucuk = a => a.charAt(0).toLocaleLowerCase("tr-TR") + a.slice(1), ve = l => l.length > 1 ? l.slice(0, -1).join(", ") + " ve " + l[l.length - 1] : l[0] || "";
    let S = "";
    secilen.forEach(({ s, x }) => {
      const m = kb.magS && (kb.mag === "once" || kb.magS === AI.bil.magS) ? kb.magS : kbMagaza(kb, s, src); if (!m || !x || x.s === m || !BRANDS[x.s]) return; S = S || m;
      const b = yuvaBul(s.pc, kbCins(kb), src);
      dis.push({ ad: kucuk(pSlotAd(s)), mag: BRANDS[x.s].name, neden: s.kilit ? "kilit" : (b.tum || b).some(y => y.s === m) ? "beden" : "yok" });
    });
    if (!dis.length || !BRANDS[S]) return "";
    const grup = []; dis.forEach(d => { const g = grup.find(e => e.mag === d.mag); if (g) g.ad.push(d.ad); else grup.push({ mag: d.mag, ad: [d.ad] }); });
    const neden = [["yok", "bu kombine uygun "], ["beden", "bedenine uygun "]].map(([k, on]) => { const l = dis.filter(d => d.neden === k).map(d => d.ad); return l.length ? on + ve(l) : ""; }).filter(Boolean);
    const kilit = dis.filter(d => d.neden === "kilit").map(d => d.ad);
    const t = grup.map(g => ve(g.ad) + " " + g.mag).join(", ") + " mağazasından" +
      (neden.length ? ": " + BRANDS[S].name + " mağazasında " + neden.join(", ") + " yok" : "") +
      (kilit.length ? (neden.length ? "; " : ": ") + ve(kilit) + " kilitli" : "") + ".";
    return t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1);
  }
  /* Kombin mesajı panoda gösterilen parçalardan yazılır: açıklama eklenen parçalarla tutarlı kalır (bütçeye ya da fiyat tavanına
     sığmayıp düşen parça "seçtim" listesinde geçmez; bütçe yüzünden düşen parça bir cümleyle söylenir). */
  function kombinOzet(kb, secilen) {
    const ad = s => String(s.pc.arama || PMAP[s.pc.kategori].name).toLocaleLowerCase("tr-TR"), ve = l => l.length > 1 ? l.slice(0, -1).join(", ") + " ve " + l[l.length - 1] : l[0] || "";
    const l = secilen.map(o => String(slotEtiket(o.s, o.x) || ad(o.s)).toLocaleLowerCase("tr-TR")); if (!l.length) return "";   // seçilen ürüne göre
    const dus = (kb._dusenAd || []).filter(a => !l.includes(a));
    return (kb.baslik || "Kombinin") + ": " + ve(l) + " seçtim." + (dus.length ? " " + BUYUK(ve(dus)) + " bütçeye sığmadı; istersen “Parça ekle”den ekle." : "");
  }
  function kbYenidenSec(kb) { kb.mS = undefined; kb.sec = false; kb._dusenAd = []; kb.slotlar.forEach(s => { if (!s.kilit) { s.u = ""; s.uOk = 0; s.uX = null; s.uAra = 0; } }); }
  function kombinPano(kb) {
    const rows = suzRows(), adOK = adlarDurum();
    const bekle = rows === null || (Array.isArray(rows) && adOK === null);
    const src = Array.isArray(rows) ? rows : findsRaw();
    if (!bekle) { if (kb.beden === undefined || kb.mag === undefined || kb.magS === undefined) kbTercihUygula(kb, src); kbMagazaDenetle(kb, src); }
    // Ortamı yazılmamış eski kombin (v153 öncesi kayıt): başlığındaki etkinlikten okunur ("Davet kombini" → resmi)
    if (!kb.ortamOk) { kb.ortamOk = 1; if (!kb.ortam) { const e = etkinlikBul(kb.baslik || ""); if (e.bulundu && !kb.slotlar.every(sl => EVK.has(sl.pc.kategori))) { kb.ortam = e.ortam; kb.k = kb.k || e.k;
      kb.slotlar.forEach(sl => { if (!sl.pc.o) sl.pc = Object.assign({}, sl.pc, { o: e.ortam, m: sl.pc.m || planMevsim(e.k) }); }); } } }
    if (!bekle && !kb.sec) { const yeni = kb.slotlar.filter(s => !s.u);
      if (!kb.tz && yeni.length === kb.slotlar.length) kb.tz = kombinTaze();   // yeni kombin: taze seçim (kayıtlı, paylaşılan ve günün kombini ürünleriyle gelir, tohum almaz)
      kombinSec(kb, src); dusenleriAt(kb, yeni); butceSigdir(kb, src, yeni.filter(s => kb.slotlar.includes(s))); kombinGordu(kb, src); kb.sec = true; }
    let top = 0, n = 0, eksik = 0, yeniSecim = false; const mags = new Set(), secilen = [], stilYok = [], sepetL = [];
    const kartlar = kb.slotlar.map((s, i) => {
      const ustYap = () => '<div class="ks-ust"><b>' + esc(pSlotAd(s)) + '</b><span><button class="ks-ic' + (s.kilit ? " on" : "") + '" data-kskilit="' + i + '" aria-pressed="' + !!s.kilit + '" aria-label="' + (s.kilit ? "Kilidi aç" : "Bu parçayı kilitle") + '">' + I.kilit + "</button></span></div>";
      // Parçanın türü kartın ilk satırında görünür ("Gömlek", "Kumaş pantolon"): isteğin sözünden değil, ürünün kendisinden okunur
      const turYaz = x => '<span class="ks-tur">' + esc(parcaEtiketi(s.pc, x)) + "</span>";
      let ust = ustYap();
      if (bekle) return '<div class="ks">' + ust + ISK_KART + "</div>";
      const l = slotListe(s, kb, src);
      if (!l.length) { if (s.pc.st && STIL_TANIM[s.pc.st]) stilYok.push(pSlotAd(s).toLocaleLowerCase("tr-TR")); return ""; }   // bu kişiye ve ortama (ve stile) uygun ürün yoksa parça gösterilmez
      // Kayıtlı ya da paylaşılan kombinin ürünü: dosyası sonradan inse de seçili ürün o olur (seçim değişince u silinir)
      if (s.u && !s.uOk) { let iniyor = false; const ix = l.findIndex(x => { const t2 = katCoz(x); if (t2 === null) iniyor = true; return t2 && t2.u === s.u; });
        if (ix >= 0) { s.sec = ix; s.uOk = 1; }
        // Seçili ürünün dosyası daha inmedi: yerine başka ürün konmaz, beklenir (dosya inince sayfa kendiliğinden yenilenir); en çok 12 sn
        else if ((iniyor || s.uIn) && Date.now() - (s.uBek || (s.uBek = Date.now())) < 12000) { eksik++; clearTimeout(kombinPano.bekT); kombinPano.bekT = setTimeout(soft, 12500); return '<div class="ks">' + ust + ISK_KART + "</div>"; }
        /* Seçili ürün bulunamadı. Kesin değilse (dizin ya da mağazanın dosyaları daha hazır değil) kartta "Şu an gösterilemiyor" yazar.
           Kesinse (ürün artık satışta değil; v163): listenin ilki konur (liste kararlı sıralı: aynı bağlantı aynı ürünü verir), o ürün
           sabitlenir ve panoda tek satır yazar. Katalogdaki ürün süzgeçlere uymasa da slotListe onu bulup başa koyar, değiştirilmez. */
        else if (s.s && !(Array.isArray(rows) && s.uAra && !iniyor && !s.uIn)) { s.sec = -1;
          return '<div class="ks yok">' + ust + '<div class="ks-yok" role="status"><span>' + turYaz(null) + 'Şu an gösterilemiyor</span></div><div class="ks-alt"><button class="ks-deg" data-ksdeg="' + i + '">Değiştir</button></div></div>'; }
        else if (Array.isArray(rows) && !iniyor) { s.sec = 0; s.uOk = 1; s.yerineBekle = 1; }
      }
      let j = Math.min(s.sec || 0, l.length - 1), t = katCoz(l[j]), d = 0;
      while (t === false && d++ < l.length) { j = (j + 1) % l.length; t = katCoz(l[j]); }
      s.sec = j;
      if (!t) { eksik++; return '<div class="ks">' + ust + ISK_KART + "</div>"; }
      if (s.u !== t.u || s.s !== t.s) yeniSecim = true;
      s.u = t.u; s.s = t.s; top += t.eff; n++; mags.add(t.s); secilen.push({ s, x: l[j] }); s._x = l[j]; sepetL.push({ x: t, ad: parcaEtiketi(s.pc, l[j]) });
      if (s.yerineBekle) { s.yerineU = t.u; s.yerineBekle = 0; yeniSecim = true; }
      ust = ustYap();   // etiket seçilen ürüne göre (slotEtiket)
      const fotoYok = s.fotoYok && s.fotoYok === t.img;   // Mankende gör: bu parçanın fotoğrafı mağazadan alınamadı (v163)
      return '<div class="ks' + (s.kilit ? " kilit" : "") + (fotoYok ? " foto-yok" : "") + '">' + ust + (fotoYok ? '<p class="ks-uyari" role="status">Fotoğrafı mağazadan alınamadı</p>' : "") + findCard(t).replace('<span class="pb">', m => turYaz(l[j]) + m) +
        '<div class="ks-alt"><button class="ks-ok" data-ksgec="' + i + '|-1" aria-label="Önceki ürün">' + I.back + '</button><span class="ks-sira">' + l.length + " seçenekten " + (j + 1) + '.</span><button class="ks-ok sag" data-ksgec="' + i + '|1" aria-label="Sonraki ürün">' + I.back + '</button><button class="ks-deg" data-ksdeg="' + i + '">Değiştir</button></div></div>';
    }).join("");
    const yerineN = kb.slotlar.filter(sl => sl.yerineU && sl.u === sl.yerineU).length;
    // Gösterilen ürünün kimliği (adres + mağaza) kombinle saklanır: sayfa yenilenince aynı ürünler gelir (sıra oturum tohumuyla değişir)
    if (yeniSecim && kb === AI.kb) aiKaydet();
    kb._ozet = bekle || eksik ? "" : kombinOzet(kb, secilen) || (kb.baslik || "Kombinin") + ": bu isteğe uygun ürün bulamadım.";   // kombin mesajı panodaki parçalardan (scrAI)
    const evMi_ = kb.slotlar.length && kb.slotlar.every(s => EVK.has(s.pc.kategori));
    const ekle = evMi_ || bekle ? "" : ekSecenekler(kb, src).slice(0, 5).map(e => '<button class="ai-ek" data-ksekle="' + e[0] + '">+ ' + e[1] + "</button>").join("");
    const not = bekle || evMi_ || !n ? "" : stilNotu(kb, secilen);
    const magNot = bekle || !n ? "" : magazaNotu(kb, secilen, src);
    const mnkU = !bekle && !evMi_ && kb.k !== "hediye" && (kb.cins === "kadin" || kb.cins === "erkek") ? mankenUrunleri(kb, src) : [];
    const kayitli = !!kb.kid && KOMBINLER.some(k => k.id === kb.kid);
    /* Sade pano (24 Aralık 2026): başlıkta kaydet ve paylaş, altında parça sayısı ve toplam; parçayı çıkarma "Değiştir" penceresinde,
       parça ekle ve karıştır listenin son satırında, uyum notu ayarların içinde. Aynı bilgi ya da aynı iş iki yerde durmaz. */
    return '<section class="pano pano-k" aria-label="Kombin">' +
      '<div class="pano-bas"><h2>' + esc(kb.baslik || "Kombinin") + '</h2><div class="pano-ik"><button class="icon-btn' + (kayitli ? " on" : "") + '" data-kskaydet>' + I.kaydet + '<span class="sr">' + (kayitli ? "Güncelle" : "Kombini kaydet") + '</span></button><button class="icon-btn" data-kspaylas aria-label="Kombini paylaş">' + I.share + "</button></div>" +
      "<p>" + (kb.cins ? CINS_AD[kb.cins] + " · " : "") + (bekle ? "Ürünler seçiliyor…" : n + " parça" + (mags.size ? " · " + mags.size + " mağaza" : "") + (kb.butce ? " · bütçe " + tl(kb.butce) : "")) + "</p>" +
      (n ? '<p class="pano-top"><small class="sr">Toplam</small><b>' + tl(Math.round(top)) + "</b></p>" : "") + "</div>" +
      (bekle ? "" : turHtml(kb)) +
      /* Ayarlar (bütçe, beden, mevsim, tür, mağaza) tek satırın altında kapalı; açıkken yeniden çizimde açık kalır (AI.ayarAcik) */
      (evMi_ || bekle ? "" : '<details class="pano-ayar"' + (AI.ayarAcik ? " open" : "") + '><summary><span>Bütçe, beden, mağaza</span><small>' +
        esc([kb.butce > 0 ? tl(kb.butce) : "", bedenAdi(kb.beden) || "", kb.magS && BRANDS[kb.magS] ? BRANDS[kb.magS].name : kb.mag ? ((MAG_MOD.find(m => m[0] === kb.mag) || [])[1] || "") : ""].filter(Boolean).join(" · ") ) + "</small>" + I.chev + "</summary>" + kbTercihHtml(kb, src) + (not ? '<p class="pano-not">' + esc(not) + "</p>" : "") + "</details>") +
      (magNot ? '<p class="qnot">' + esc(magNot) + "</p>" : "") +
      (bekle || !n ? "" : istekNotu(kb, secilen).map(t => '<p class="qnot">' + esc(t) + "</p>").join("")) +
      (yerineN && !bekle ? '<p class="qnot">' + yerineN + " ürün artık satışta değil, benzeriyle değiştirildi.</p>" : "") +
      (stilYok.length && !bekle ? '<p class="qnot">' + esc(STIL_TANIM[kb.st] ? STIL_TANIM[kb.st].ad : "Bu") + " stile uyan " + esc(stilYok.join(", ")) + " bulamadım; eklemedim.</p>" : "") +
      // Daha ucuz uygun seçenek yoksa (bütçe çekirdeğe yetmiyor) "ucuzlatabilirsin" yazılmaz: veriyle desteklenmeyen öneri
      (kb.butce && top > kb.butce && !eksik ? '<p class="qnot">Toplam bütçeni ' + tl(Math.round(top - kb.butce)) + " aşıyor. " + (butceUydur(kb, src, kb.slotlar, true, true) ? 'Pahalı parçayı “Değiştir”le ucuzlatabilirsin. <button class="ai-cip ince" data-ksbutce>Bütçeye uydur</button>' : "Bu parçaların daha ucuz uygun seçeneği yok; bütçeyi artırabilirsin.") + "</p>" : "")+
      '<div class="pano-ic">' + kartlar + (bekle ? "" : '<div class="ks-son">' + (ekle ? '<button data-ksekac aria-expanded="' + !!AI.ekAcik + '">' + I.yeni + "Parça ekle</button>" : "") + '<button data-kskaristir>' + I.karistir + "Karıştır</button></div>" +
        (ekle ? '<div class="ai-ekle"' + (AI.ekAcik ? "" : " hidden") + ">" + ekle + "</div>" : "")) + "</div>" +
      (mnkU.length >= 2 ? '<div class="pano-mnk"><button class="btn line pano-manken" data-ksmanken>' + I.spark + (mnkHazir(kb, mnkU) ? "Mankeni aç" : 'Mankende gör<span class="jt-1">1 jeton</span>') + "</button>" + kendindeDugme() + jetonPill(true) + "</div>" : "") +
      (n && !eksik && kb.k !== "hediye" ? kombinSepetDugme(kb, sepetL) : "") +
      '<p class="note">Fiyat ve stok mağazada değişebilir.</p></section>';
  }
  /* ===== Mankende gör: kombinin seçili ürünleri sabit bir yapay zeka mankeninde (api/manken.js /manken) =====
     Kullanıcının fotoğrafı kullanılmaz; girdi yalnızca ürünlerin mağaza fotoğraflarıdır. En çok 4 ana parça (takım/elbise,
     dış giyim, üst, alt, ayakkabı, çanta; takı ve aksesuar yok). Fotoğrafı gösterilmeyen (izni olmayan) ürün girmez.
     Aynı ürünler sunucuda bir kez üretilir, sonra herkes aynı görseli görür. Görsel temsilidir; bu açıkça yazılır. */
  const MANKEN_API = API + "/manken";
  /* Üretilen görsel kombinle saklanır (ir-ai ve kayıtlı kombin: kb.mnk = { imza, resim, kul }). imza: mankene giden ürünlerin
     fotoğrafları; ürünler değişince imza tutmaz ve görsel gösterilmez. Tutarsa "Mankeni aç": sunucuya sorulmadan açılır. */
  const adresKok = u => { try { const a = new URL(u); return a.protocol === "https:" ? a.origin : ""; } catch (e) { return ""; } };
  const mnkImza = (cins, urunler) => cins + "|" + urunler.map(u => u.img).join("|");
  /* Saklanan görsel bu kombine ait mi: ürün listesi aynıysa; değilse sunucunun çizdiği ürünler (kul) kombinde duruyor ve kombinin
     bütün giysileri çizilmişse (yalnızca çizilmeyen aksesuar eklendiyse görsel yine geçerli; aksesuar "gösterilmeyen" notunda) */
  const mnkHazir = (kb, urunler) => { const M = kb && kb.mnk; if (!M || !M.resim || urunler.length < 2) return false;
    if (M.imza === mnkImza(kb.cins, urunler)) return true;
    if (!Array.isArray(M.kul) || String(M.imza || "").split("|")[0] !== kb.cins) return false;
    const var_ = new Set(urunler.map(u => u.img)), kul = new Set(M.kul);
    return M.kul.every(i => var_.has(i)) && urunler.filter(u => !MANKEN_AKS[u.rol]).every(u => kul.has(u.img)); };
  const MANKEN_ROL = ["takim", "tek", "ceket", "dis", "ust", "alt", "ayak", "canta"];
  /* Aksesuar (şapka, atkı, kemer, kolye, küpe, saat): ürünün türünden; sunucu yalnızca açık türleri (MANKEN_AKSESUAR) mankene koyar,
     ekip test cihazı (deneme kodu) hepsini dener. Yeni pano açılmaz: görsel başına maliyet değişmez (api/manken.js). */
  const MANKEN_AKS = { sapka: 1, atki: 2, kemer: 3, kolye: 4, kupe: 5, saat: 6 };
  const mnkAksRol = (kat, tur) => kat === "aksesuar" && /^(sapka|atki|kemer)$/.test(tur) ? tur : kat === "taki" && /^(kolye|kupe|saat|akilli)$/.test(tur) ? (tur === "akilli" ? "saat" : tur) : "";
  let MANKEN_DURUM = null;   // { durum: "yukleniyor" | "tamam" | "hata", resim, hata, urunler, kullan }
  try { localStorage.removeItem("ir-manken"); } catch (e) {}   // eski sürümün yerel önbelleği (görseller sunucuda saklanıyor)
  // Mankene gidecek parçalar: giysi, dış giyim, ayakkabı ve çanta (takı ve aksesuar yok); fotoğrafı gösterilebilen ürünler
  function mankenUrunleri(kb, src) {
    const l = [];
    kb.slotlar.forEach((sl, si) => {
      let r = rolBul(sl.pc), sira = MANKEN_ROL.indexOf(r);
      const aks = r === "aks" || r === "taki"; if ((sira < 0 && !aks) || l.some(u => u.rol === r)) return;
      const ad = slotListe(sl, kb, src), x = ad[Math.min(sl.sec || 0, Math.max(0, ad.length - 1))], t = x && katCoz(x);
      if (aks) { r = x ? mnkAksRol(sl.pc.kategori, urunTS(x)[0]) : ""; if (!r || l.some(u => u.rol === r)) return; sira = 100 + MANKEN_AKS[r]; }
      // Aynı ürün iki parçada seçildiyse (ya da aynı fotoğraf) mankene bir kez gider; ikincisi "gösterilmeyen" notunda
      if (t && t.img && /^https:\/\//.test(t.img) && !l.some(u => u.img === t.img || (t.u && u.u === t.u))) l.push({ sira, rol: r, img: t.img, u: t.u, ad: t.n, b: t.b, k: sl.pc.kategori, si });   // si: panodaki parçanın sırası (gösterilmeyen notu)
    });
    l.sort((a, b) => a.sira - b.sira);
    const giysi = l.filter(u => !MANKEN_AKS[u.rol]).slice(0, 6);
    return giysi.some(u => /^(ust|alt|tek|takim)$/.test(u.rol)) ? giysi.concat(l.filter(u => MANKEN_AKS[u.rol])) : [];
  }
  /* Sunucudaki panolarla aynı kural (api/manken.js panolar): üst katman (+ içindeki), alt, ayakkabı (+ çanta). Mankende
     hangi parçaların görüneceği beklerken de yazılsın diye istemcide de hesaplanır; sunucunun "kullanilan" listesi kesindir. */
  function mankenKullan(l) {
    l = l.filter(u => !MANKEN_AKS[u.rol]);   // aksesuar çizildi mi sunucunun cevabında (kullanilan)
    const ilk = r => l.find(u => u.rol === r), ust = ilk("ust"), alt = ilk("alt"), ceket = ilk("ceket"), mont = ilk("dis"), iki = ceket && mont, dis = ceket || mont;
    const P = ilk("takim") ? [[ilk("takim"), ust], [mont]] : ilk("tek") ? (iki ? [[ilk("tek")], [mont, ceket]] : [[ilk("tek"), dis]]) : iki ? [[mont, ceket], [ust, alt]] : [[dis, ust], [alt]];
    P.push([ilk("ayak"), ilk("canta")]);
    return P.map(p => p.filter(Boolean)).filter(p => p.length).slice(0, 3).flat();
  }
  /* Manken penceresinde kombinin gerçek ürün fotoğrafları (v164): her parça için mağazanın kendi fotoğrafı (panodaki kartla aynı
     adres; tarayıcıda zaten yüklü, ek istek yok), altında marka; dokununca Dipbu ürün sayfası. Mankende gösterilmeyen parça da
     şeritte durur, soluk ve "mankende yok" etiketiyle. Panodan açılan pencerede parçalar panodan; günün kombininde kartın parçaları. */
  const kartGorsel = x => { const D = IMG_OK[x.s] ? detailOf(x) : null; return D && D.im && D.im.length > 1 ? kucukGorsel(D.im[0]) : x.img ? kucukGorsel(x.img) : ""; };
  /* Şeritteki tür adı (v165): panodaki yuva adının kısa hâli: renk ve nitelik düşer, türü söyleyen son sözcük kalır ("Siyah mont" → "Mont",
     "Klasik gömlek" → "Gömlek", "Sırt çantası" → "Çanta", "Takım elbise" → "Takım"); 60–96 px'lik hücreye sığar */
  const KISA_EK = { cantasi: "Çanta", ayakkabisi: "Ayakkabı", pantolonu: "Pantolon", montu: "Mont", eldiveni: "Eldiven", gozlugu: "Gözlük", saati: "Saat", botu: "Bot" };
  const kisaTur = (a, kat) => { const w = renksiz(String(a || "")).trim().split(/\s+/).filter(Boolean), t = norm(w.join(" ")), son = w[w.length - 1] || "";
    const r = /\btakim elbise\b/.test(t) ? "Takım" : /\besofman alti\b/.test(t) ? "Eşofman" : KISA_EK[norm(son)] || son || (PMAP[kat] ? PMAP[kat].name : "");
    return r ? r.charAt(0).toLocaleUpperCase("tr-TR") + r.slice(1) : ""; };
  function mnkSeritParca(M) {
    const kul = M.kullan || M.urunler, kb = M.kb, l = [];
    const cizildi = (si, img, u) => kul.some(k => (si !== undefined && k.si === si) || (img && k.img === img) || (u && k.u === u));
    if (kb && kb.slotlar) {
      const src = kbKaynak();
      kb.slotlar.forEach((sl, si) => { if ((sl.sec || 0) < 0) return; const ad = slotListe(sl, kb, src); if (!ad.length) return;
        const x = ad[Math.min(sl.sec || 0, ad.length - 1)], t = x && katCoz(x); if (!t) return;
        l.push({ href: itemHref(t), img: kartGorsel(t), b: t.b || "", ad: t.n || "", s: t.s, tur: kisaTur(pSlotAd(sl), sl.pc.kategori), var: cizildi(si, t.img, t.u) }); });   // panodaki kartla aynı (findCard(t))
    } else if (kb && Array.isArray(kb.gkP)) {
      kb.gkP.forEach(p => { if (!p || !p.id) return; l.push({ href: "#/dipbu?p=" + p.id + (p.s && p.p ? "&mz=" + p.s + "&kt=" + p.p : ""), img: p.img ? kucukGorsel(p.img) : "", b: p.b || "", ad: p.n || "", s: p.s, tur: kisaTur(p.pc && p.pc.arama, p.pc && p.pc.kategori), var: cizildi(undefined, p.img, p.u) }); });
    }
    if (!l.length) M.urunler.forEach(u => l.push({ href: "", img: u.img ? kucukGorsel(u.img) : "", b: u.b || "", ad: u.ad || "", s: "", tur: kisaTur("", u.k), var: kul.includes(u) }));
    return l;
  }
  const mnkSerit = M => '<ul class="mnk-sr" aria-label="Kombindeki ürünler">' + mnkSeritParca(M).map(p => {
    const ic = '<span class="mnk-si">' + (p.img ? '<img src="' + esc(p.img) + '" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span>" +
      "<b>" + esc(p.tur || p.b) + "</b>" + (p.tur && p.b ? '<small class="mnk-m">' + esc(p.b) + "</small>" : "") + (p.var ? "" : "<small>mankende yok</small>");   // önce tür, altında marka (v165)
    const et = esc([p.tur, p.b, p.ad].filter(Boolean).join(" · ") + (p.var ? "" : " (mankende yok)"));
    return '<li class="mnk-su' + (p.var ? "" : " yok") + '">' + (p.href ? '<a href="' + esc(p.href) + '" aria-label="' + et + '">' + ic + "</a>" : '<span aria-label="' + et + '">' + ic + "</span>") + "</li>"; }).join("") + "</ul>";
  /* Yapay zekâ sonucunu bildirme: Mankende gör, Kendinde gör ve Dipbu AI'da aynı satır. Yalnızca yer, neden ve kombindeki ürünlerin adı gider;
     görsel, fotoğraf, yazılan istek ve kimlik gitmez (api/hak.js bildirYaz; yönetimde Kombinler sekmesi). */
  const BILDIR = {}, BILDIR_NEDEN = [["uygunsuz", "Uygunsuz"], ["yanlis", "Hatalı"], ["diger", "Diğer"]];
  const bildirIc = yer => { const B = BILDIR[yer];
    return B.durum === "tamam" ? "<p>Bildirildi, teşekkürler.</p>" : B.durum === "sec" ? "<p>Sorun ne?</p>" + BILDIR_NEDEN.map(n => '<button class="ai-cip" data-bildir-neden="' + n[0] + '">' + n[1] + "</button>").join("") : '<button class="bildir-ac" data-bildir-ac>Bildir</button>'; };
  const bildirHtml = (yer, k) => { if (!BILDIR[yer] || BILDIR[yer].k !== k) BILDIR[yer] = { k, durum: "" }; return '<div class="bildir" data-bildir="' + yer + '" aria-live="polite">' + bildirIc(yer) + "</div>"; };
  async function bildirDokun(b, neden) {
    const kut = b.closest("[data-bildir]"), yer = kut && kut.dataset.bildir, B = BILDIR[yer]; if (!B || B.gidiyor) return;
    const ciz = () => { const el = document.querySelector('[data-bildir="' + yer + '"]'); if (el && BILDIR[yer] === B) { el.innerHTML = bildirIc(yer); const f = el.querySelector("button"); if (f) f.focus({ preventScroll: true }); if (yer === "ai" && el.scrollIntoView) el.scrollIntoView({ block: "center" }); } };
    if (!neden) { B.durum = "sec"; ciz(); return; }
    const M = yer === "mankende" ? MANKEN_DURUM : yer === "kendinde" ? AV_M : AI.kb && (AI.m[AI.m.length - 1] || {}).tur === "kombin" ? { kb: AI.kb, urunler: [], kullan: [] } : null;
    let urunler = []; try { if (M) urunler = mnkSeritParca(M).slice(0, 10).map(p => [(BRANDS[p.s] || {}).name, p.b, p.ad || p.tur].filter((x, i, l) => x && l.indexOf(x) === i).join(" · ").slice(0, 120)); } catch (e) {}
    B.gidiyor = true; const j = await hakCagir("POST", "/bildir", { yer, neden, urunler }); B.gidiyor = false;
    if (j.hata) { toast(j.hata); return; }
    B.durum = "tamam"; ciz();
  }
  const mankenHtml = M => {
    const bas = '<h2 id="sheet-t">Mankende</h2>';
    const liste = mnkSerit(M);   // eski ürün adı çipleri ve "Mankende gösterilmeyen: …" satırı yerine (v164)
    const not = '<p class="note">Yapay zekâyla oluşturulmuş temsili görsel. Renk ve kesim üründen farklı olabilir.</p>';
    // .mnk-s: bekleme ve sonuç aynı ölçüde; yatay telefonda görsel solda, başlık ve liste sağda (style.css)
    if (M.durum === "yukleniyor") return '<div class="mnk-s">' + bas + '<div class="mnk-bekle" aria-live="polite"><i class="nokta"><b></b><b></b><b></b></i><p>Manken hazırlanıyor…</p><small>Yaklaşık 10 sn</small></div>' + liste + not + "</div>";
    if (M.durum === "hata") return bas + '<p class="kmb-hata" role="alert">' + esc(M.hata) + '</p><div class="kmb-dug"><button class="btn accent" data-ksmanken>Yeniden dene</button><button class="btn line" data-close-sheet>Kapat</button></div>';
    if (M.durum === "limit") return bas + hakLimitHtml(M.limit, true);
    // Görsel gelince kombin buradan kaydedilir (günün kombini dahil); kayıt manken görselini kapak olarak taşır
    const kayitli = mnkKayitli(M);
    return '<div class="mnk-s">' + bas + '<figure class="mnk-f"><img src="' + esc(apiGorsel(M.resim)) + '" alt="Kombinin yapay zekayla oluşturulmuş manken görseli" decoding="async"></figure>' + liste + hakKalanHtml("manken") + not + bildirHtml("mankende", M.resim) +   // şerit görselin hemen altında (v164)
      '<button class="btn accent block mnk-kaydet" data-mnkkaydet' + (kayitli ? ' aria-disabled="true"' : "") + ">" + I.kaydet + (kayitli ? "Kaydedildi" : "Kombini kaydet") + "</button>" +
      '<button class="btn block ghost" data-close-sheet>Kapat</button></div>';
  };
  // Pencerede gösterilen görselle kaydedilmiş mi (kayıt ve görsel aynı). Günün kombini kendi sayfasındaki "Kaydet"le görseliyle kaydedilir (gkKaydet).
  const mnkKayitli = M => { const kb = M && M.kb; return !!(kb && kb.kid && KOMBINLER.some(k => k.id === kb.kid && k.mnk && apiGorsel(k.mnk.resim) === apiGorsel(M.resim))); };
  function mnkKaydet() {
    const M = MANKEN_DURUM; if (!M || M.durum !== "tamam" || !M.kb || M.kb !== AI.kb || mnkKayitli(M)) return;
    if (!kombinKaydet(M.kb)) return;
    GK_YENILE = true;   // pencere kapanınca sayfa yenilenir (panoda "Güncelle", kartta kapak)
    track("manken_kaydet", {}); mankenCiz(M);
  }
  const mankenCiz = M => { const sh = document.querySelector("#sheet .sheet"); if (MANKEN_DURUM === M && sh && sh.querySelector(".mnk-sr, .kmb-hata, .mnk-kaydet")) { sh.innerHTML = '<div class="sheet-grab"></div>' + mankenHtml(M); if (M.durum === "limit") hakTeklifGoruldu(M.limit); } };
  // Düğme yerinde güncellenir (açık pencereyi bozmamak için sayfa yeniden çizilmez)
  const mnkDugme = () => { const b = document.querySelector(".pano [data-ksmanken]"); if (b && AI.kb) b.innerHTML = I.spark + (mnkHazir(AI.kb, mankenUrunleri(AI.kb, kbKaynak())) ? "Mankeni aç" : 'Mankende gör<span class="jt-1">1 jeton</span>'); };
  function mnkSakla(kb, urunler, j) {
    kb.mnk = { imza: mnkImza(kb.cins, urunler), resim: j.resim, kul: Array.isArray(j.kullanilan) ? j.kullanilan : undefined };
    if (!kb.kid) aiDegisti();   // görsel yalnızca bu sohbette durur
    aiKaydet();
    // Kayıtlı kombin aynı ürünlerdeyse görsel kayda da yazılır (Favoriler → Kombinler'den açınca da "Mankeni aç")
    const k = kb.kid && KOMBINLER.find(x => x.id === kb.kid);
    if (k && mnkImza(k.cins, gkMankenUrunleri({ parcalar: k.slotlar })) === kb.mnk.imza) { k.mnk = kb.mnk; kombinlerKaydet(); }
    mnkDugme();
  }
  async function mankenGoster(kb, hazir) {
    // Bu ürünlerle üretilmiş görsel kombinde saklıysa sunucuya sorulmadan açılır (jeton düşmez, üyelik gerekmez)
    const kayitli = !hazir && kb === AI.kb && mnkHazir(kb, mankenUrunleri(kb, kbKaynak())) ? kb.mnk : null;
    if (!kayitli && uyeOlGerek()) { uyeOlPencere(kb === AI.kb ? "ai" : null); return; }        // ücretsiz hak üyeye (uygulamada ve sitede); girişten sonra sürer
    if (MANKEN_DURUM && MANKEN_DURUM.durum === "yukleniyor" && document.querySelector("#sheet .mnk-bekle")) return;   // çift dokunuş
    const urunler = hazir || mankenUrunleri(kb, kbKaynak());
    if (urunler.length < 2) { toast("Mankende göstermek için fotoğraflı en az iki parça (biri giysi) gerekli"); return; }
    const M = MANKEN_DURUM = { durum: "yukleniyor", kb, urunler, kullan: mankenKullan(urunler),
      parcalar: kb.slotlar ? kb.slotlar.map(sl => slotListe(sl, kb, kbKaynak()).length ? pSlotAd(sl) : "") : null };   // panodaki parça adları (ürünü olmayan parça boş)
    const kendi = kb === AI.kb;   // AI sayfasındaki kombin (günün kombini değil)
    openSheet(mankenHtml(M)).don = () => {   // üründen geri dönüldü
      if (M.bitti || (kendi && AI.kb !== kb)) return false;
      MANKEN_DURUM = M; if (M.durum !== "yukleniyor" && document.querySelector("#sheet .mnk-bekle")) mankenCiz(M);   // görsel bu arada hazırlandı
    };
    try {
      let j;
      if (kayitli) j = { resim: kayitli.resim, kullanilan: kayitli.kul };
      else {
        const ctrl = typeof AbortController === "function" ? new AbortController() : null, t = setTimeout(() => ctrl && ctrl.abort(), 90000);
        const r = await fetch(MANKEN_API, { method: "POST", headers: apiBaslik(), signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify({ cins: kb.cins, urunler: urunler.map(u => ({ img: u.img, ad: u.ad, m: u.b || "", k: u.k, rol: u.rol, o: adresKok(u.u) })), gal: galTarif(kb) }) });   // o: mağazanın adresi (görsel isteğinde Referer, v164)   // m: marka (sunucu adından çıkarır); aksesuarı sunucu hesaba göre açar (v163)
        clearTimeout(t); GAL = null;
        j = await r.json().catch(() => ({}));
        if (r.status === 429 && j && j.limit) {   // jeton bitti: hata yerine jeton ekranı; satın alınca görsel kendiliğinden üretilir
          hakLimitOldu(j); MANKEN_DURUM = null; M.bitti = true;
          if (j.uyeOl && !UYE && uyelikAcik()) { uyeOlPencere(kb === AI.kb ? "ai" : null); return; }
          jetonPencere({ bitti: true, mesaj: j.hata, odeme: !!j.odeme, sonra: () => mankenGoster(kb, urunler) }); return; }
        if (!r.ok || !j.resim) throw Object.assign(new Error(j.hata || "Görsel oluşturulamadı. Biraz sonra yeniden dene."), { img: j.img });   // img: fotoğrafı alınamayan parça
        if (j.hak) hakKaydet(j.hak);
      }
      if (Array.isArray(j.kullanilan)) M.kullan = urunler.filter(u => j.kullanilan.includes(u.img));
      // Görsel inene kadar bekleme ekranı kalır
      await new Promise((ok, no) => { const im = new Image(); im.onload = ok; im.onerror = () => no(new Error("Görsel yüklenemedi. Yeniden dene.")); im.src = j.resim; });
      M.durum = "tamam"; M.resim = j.resim;
      if (kb && kb.gk) gkMankenKaydet(kb.gk, j.resim);   // günün kombininin görseli kartta da görünsün
      else if (!kayitli && kb === AI.kb) mnkSakla(kb, urunler, j);   // sayfa yenilense de görsel kombinle kalır
      if (!kayitli) track("manken", { yeni: j.yeni ? 1 : 0, parca: M.kullan.length });
    } catch (e) {
      if (kayitli) { kb.mnk = undefined; aiKaydet(); mnkDugme(); }   // saklanan görsel açılmadıysa düğme yine "Mankende gör" olur
      M.durum = "hata"; M.hata = e && e.name === "AbortError" ? "Yanıt gecikti. Yeniden dene." : String((e && e.message) || "Görsel oluşturulamadı.");
      if (/Failed to fetch|NetworkError|Load failed|network/i.test(M.hata)) M.hata = "Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene.";
      // Fotoğrafı mağazadan alınamayan parça panoda işaretlenir (v163); parça değişince işaret kalkar. Jeton sunucuda geri verildi.
      const fu = e && e.img ? urunler.find(u => u.img === e.img) : null;
      if (fu && kb.slotlar && kb.slotlar[fu.si]) { kb.slotlar[fu.si].fotoYok = fu.img; soft(); }
      track("manken_hata", { hata: M.hata.slice(0, 60) });
    }
    mankenCiz(M);
  }
  /* ===== Günün kombini: her gün kadın ve erkek için birer kombin =====
     Kombin yayın sırasında (tools/gunun-kombini.js) Dipbu AI'ın kendi kurallarıyla, bütün katalogla kurulur ve
     data/gunun-kombini.js'e yazılır (7 gün). Ana sayfa katalogu indirmez: yalnızca bu küçük dosya iner. Herkes aynı gün aynı
     kombini görür; beden ve marka süzgeci uygulanmaz. Hangi kombin: "Kimin için" seçimi (Hepsi: kadın ve erkek).
     Mankende görseli biri ürettiyse herkese ücretsiz görünür (api/manken.js varsa). */
  const GK_GUN = [["sik", "şık kombin", "Pazar buluşması"], ["is", "iş için kombin", "Haftaya ofiste başla"], ["gunluk", "günlük kombin", "Günlük rahat"],
    ["sik", "akşam yemeği kombini", "Akşam yemeği"], ["is", "iş için kombin", "Ofis için"], ["sik", "şık kombin", "Cuma akşamı"], ["gunluk", "günlük kombin", "Hafta sonu"]];
  const GK_BUTCE = 9000;
  const gkGun = (ek) => new Date(Date.now() + 3 * 3600e3 + (ek || 0) * 864e5).toISOString().slice(0, 10);
  function gkTohum(t) { let h = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // Yayın aracı için: o günün kombini (bütün katalogla); ürün dosyaları inmediyse null döner (dosyalar istenir, yeniden çağrılır)
  function gkHazirla(cins, gun, deneme) {   // deneme: 1, 2… aynı gün için başka bir kombin (tools/gunun-kombini.js uygun olanı seçer)
    const rows = suzRows(); if (!Array.isArray(rows) || adlarDurum() === null) return null;
    const d = new Date(gun + "T12:00:00Z"), ay = d.getUTCMonth(), g = d.getUTCDate();
    let [, metin, baslik] = GK_GUN[d.getUTCDay()];
    if (/sik|aksam/.test(norm(metin)) && ((ay === 11 && g >= 24) || (ay === 0 && g === 1))) { metin = "yılbaşı kombini"; baslik = "Yılbaşı için"; }
    const h = gkTohum(gun + "|" + cins + (deneme ? "|" + deneme : "")), plan = aiYerelPlan(metin, cins, "", "fark", (h % 1000) / 1000, undefined, true); if (!plan) return false;
    // Bütçe: Dipbu'nun kombini ulaşılabilir olsun (parça payı ağırlığına göre; payın üstündeyse ilk sıradakilerin en ucuzu)
    const kb = { cins, cc: "", butce: GK_BUTCE, slotlar: plan.parcalar.slice(0, 6).map(pc => ({ pc, kilit: false, u: "" })) };
    kombinSec(kb, rows, h);
    const parcalar = []; let eksik = false;
    kb.slotlar.forEach(sl => { const l = yuvaBul(sl.pc, cins, rows); if (!l.length) return; const x = l[Math.min(sl.sec || 0, l.length - 1)], t = katCoz(x);
      if (t === null) { eksik = true; return; } if (!t || !t.img) return;
      parcalar.push({ pc: { kategori: sl.pc.kategori, arama: sl.pc.arama, renk: sl.pc.renk || "", yok: sl.pc.yok || "", o: sl.pc.o === undefined ? null : sl.pc.o, m: sl.pc.m || "", sade: sl.pc.sade || 0, ana: sl.pc.ana !== false },
        u: t.u, img: t.img, n: t.n, b: t.b, s: t.s, id: t.id, p: t.p, f: Math.round(t.eff || t.now || 0), old: t.old && t.old > (t.eff || t.now) ? t.old : 0 }); });
    if (eksik) return null;
    return { cins, gun, baslik, k: plan.k, ortam: plan.ortam, stil: plan.stil || "", parcalar };
  }
  /* Yayın aracı için: önceki yayındaki kombin hâlâ geçerli mi (her ürünü katalogda, satışta)? Aday listesine bakılmaz:
     liste, ürün dosyaları indikçe sırası değişen ilk 40 üründür. Geçerliyse güncel fiyatla döner (gün boyu aynı kombin,
     aynı manken görseli); değilse false; dosyalar inmediyse null. */
  function gkGecerli(G) {
    const rows = suzRows(); if (!Array.isArray(rows) || adlarDurum() === null) return null;
    const parcalar = [];
    for (const p of G.parcalar || []) { const t = gkParca(p, rows); if (!t) return t; parcalar.push(t); }
    return parcalar.length >= 3 ? Object.assign({}, G, { parcalar }) : false;
  }
  // Tek parça: güncel fiyatıyla · false: satışta değil · null: dosya iniyor (kalıcı kombin sayfaları da bununla tazelenir)
  function gkParca(p, rows) {
    rows = rows || suzRows(); if (!Array.isArray(rows) || adlarDurum() === null) return null;
    if (!p.s || !p.p || !p.u) return false;
    let bekle = false;
    for (const x of rows) { if (x.s !== p.s || x.p !== p.p) continue; const c = katCoz(x); if (c === null) bekle = true; else if (c && c.u === p.u)
      return Object.assign({}, p, { id: c.id, f: Math.round(c.eff || c.now || 0), old: c.old && c.old > (c.eff || c.now) ? c.old : 0 }); }
    return bekle ? null : false;
  }
  // data/gunun-kombini.js (küçük dosya) bir kez iner; inince ekran yenilenir
  let GKS = "";
  function gkVeri() {
    if (window.GUNUN_KOMBINI) return window.GUNUN_KOMBINI;
    if (!GKS) { GKS = "load"; const el = document.createElement("script"); el.src = (NATIVE ? "https://dipbu.app/" : "/") + "data/gunun-kombini.js?v=" + gkGun();
      el.onload = () => { GKS = "ok"; if (!document.querySelector("#sheet.open, .sheet-open")) soft(); }; el.onerror = () => { GKS = "bad"; }; document.body.appendChild(el); }
    return null;
  }
  /* Sosyal medyada paylaşılan gönderilerin kalıcı sayfaları: dipbu.app/k/<no> (tools/sosyal/sayfa.js yazar: data/k/<no>.js, liste.js).
     Günün kombini her gün değişir; bu sayfa hep paylaşılan ürünleri gösterir. Fiyatlar her yayında tazelenir, satıştan kalkan parça yazılır. */
  const KS_K = {};
  function kDosya(ad) {   // ad: gönderi numarası ya da "liste" · undefined: iniyor · null: yok
    const V = ad === "liste" ? window.DIPBU_K_LISTE : (window.DIPBU_K || {})[ad]; if (V) return V;
    if (KS_K[ad] === "bad") return null;
    if (!KS_K[ad]) { KS_K[ad] = "load"; const el = document.createElement("script"); el.src = (NATIVE ? "https://dipbu.app/" : "/") + "data/k/" + ad + ".js?v=" + gkGun();
      el.onload = () => { KS_K[ad] = (ad === "liste" ? window.DIPBU_K_LISTE : (window.DIPBU_K || {})[ad]) ? "ok" : "bad"; if (!document.querySelector("#sheet.open, .sheet-open")) soft(); };
      el.onerror = () => { KS_K[ad] = "bad"; soft(); }; document.body.appendChild(el); }
    return undefined;
  }
  const gkBul = cins => { if (/^k\d+$/.test(cins)) return kDosya(cins.slice(1)) || null;   // "k12": paylaşılan gönderi
    const V = gkVeri(), g = V && V.gunler && V.gunler[gkGun()]; return g && g[cins] && g[cins].parcalar && g[cins].parcalar.length >= 2 ? g[cins] : null; };
  // Mankene gidecek parçalar (AI panosundaki mankenUrunleri ile aynı kural: aynı ürünler, aynı görsel)
  const gkMankenUrunleri = G => { const l = [];
    G.parcalar.forEach(p => { let r = rolBul(p.pc), sira = MANKEN_ROL.indexOf(r);
      if (r === "aks" || r === "taki") { const a = norm(p.n || ""); r = mnkAksRol(p.pc.kategori, turStil(p.pc.kategori, a, a)[0]); sira = r ? 100 + MANKEN_AKS[r] : -1; }
      if (sira < 0 || l.some(u => u.rol === r || u.img === p.img || (p.u && u.u === p.u)) || !/^https:\/\//.test(p.img || "")) return; l.push({ sira, rol: r, img: p.img, u: p.u, ad: p.n, b: p.b, k: p.pc.kategori }); });
    l.sort((a, b) => a.sira - b.sira); const giysi = l.filter(u => !MANKEN_AKS[u.rol]).slice(0, 6);
    return giysi.some(u => /^(ust|alt|tek|takim)$/.test(u.rol)) ? giysi.concat(l.filter(u => MANKEN_AKS[u.rol])) : []; };
  // Görsel: bu cihazda gösterildiyse ya da başkası ürettiyse (varsa sorgusu üretim yapmaz, ücretsiz)
  const GK_MNK = {};
  var GK_YENILE = false;   // var: kapanış her an çağrılabilir (TDZ yok)
  const gkMankenKaydet = (anahtar, resim) => { GK_YENILE = true; const k = load("ir-gk-mnk", {}); k[anahtar] = resim; Object.keys(k).forEach(a => { if (a.slice(0, 10) < gkGun(-2)) delete k[a]; }); save("ir-gk-mnk", k); GK_MNK[anahtar] = resim;
    // Görsel gelmeden kaydedilmiş günün kombini: kapağı bu görsel olur
    const kk = KOMBINLER.find(x => x.id === "gk-" + anahtar.replace("|", "-")); if (kk && !(kk.mnk && kk.mnk.resim)) { kk.mnk = { resim }; kombinlerKaydet(); } };
  function gkMankenGorsel(G) {
    if (G.no) return apiGorsel(G.gorsel) || "";   // paylaşılan gönderi: görseli kayıtta
    const anahtar = G.gun + "|" + G.cins, kayit = load("ir-gk-mnk", {});
    if (kayit[anahtar]) return apiGorsel(kayit[anahtar]);
    if (GK_MNK[anahtar] !== undefined) return GK_MNK[anahtar];
    const urunler = Array.isArray(G.mnk) && G.mnk.length ? G.mnk : gkMankenUrunleri(G).map(u => ({ img: u.img, ad: u.ad, k: u.k, rol: u.rol })); GK_MNK[anahtar] = "";
    if (urunler.length >= 2 && !/jsdom/i.test(navigator.userAgent || "")) fetch(MANKEN_API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cins: G.cins, varsa: 1, urunler }) })
      .then(r => r.ok ? r.json() : null).then(j => { if (j && j.resim) { gkMankenKaydet(anahtar, j.resim); if (!document.querySelector("#sheet.open, .sheet-open")) soft(); } }).catch(() => {});
    return "";
  }
  function gkKart(cins) {
    const G = gkBul(cins); if (!G) return "";
    const top = G.parcalar.reduce((t, p) => t + (+p.f || 0), 0), mnk = gkMankenGorsel(G);
    const gorsel = mnk ? '<div class="gk-mnk"><img src="' + esc(mnk) + '" alt="' + esc(CINS_AD[cins]) + ' günün kombini mankende" loading="lazy" decoding="async"></div>'
      : '<div class="kk-fotolar">' + G.parcalar.slice(0, 4).map(p => "<span>" + (p.img ? '<img src="' + esc(kucukGorsel(p.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span>").join("") + "</div>";
    // Kartın tamamı dokunulabilir: görsele ya da yazıya dokununca da kombin açılır (yalnızca düğme değil)
    return '<a class="kk-kart gk-kart" href="#/gunun-kombini/' + cins + '" data-gkac="' + cins + '">' + gorsel + '<div class="kk-bilgi"><h3>' + esc(G.baslik) + "</h3><p>" + [CINS_AD[cins], G.parcalar.length + " parça", top ? tl(top) : ""].filter(Boolean).map(esc).join(" · ") + "</p>" +
      '<div class="kk-dug"><span class="btn accent">Kombini aç</span></div></div></a>';
  }
  // Bölüm: kadın ya da erkek seçiliyse o, hepsi seçiliyse ikisi (yan yana kaydırılır); çocuk ve ev bölümünde yok
  function gkBolum(k) {
    const l = k === "kadin" || k === "erkek" ? [k] : k === "all" ? ["kadin", "erkek"] : [];
    const kartlar = l.map(gkKart).filter(Boolean); if (!kartlar.length) return "";
    return '<section class="section gk">' + secHead("Günün kombini", "Her gün yeni") + '<div class="' + (kartlar.length > 1 ? "gk-rail" : "kk-liste") + '">' + kartlar.join("") + "</div></section>";
  }
  /* "Kombini aç": kendi sayfasında açılır (Dipbu AI'daki kombine dokunmaz). Sayfa katalog indirmez: kombin dosyasındaki
     ürünler, fiyatlar ve sistemin ürettiği manken görseli. Kaydet, paylaş; değiştirmek isteyen Dipbu AI'da açar (sorarak). */
  function scrGK(anahtar) {
    const k = /^k\d+$/.test(anahtar), G = gkBul(anahtar), ust_ = k ? "Paylaşılan" : "Günün kombini", geri = k ? "#/k" : "#/";
    if (!G) {
      if (k ? kDosya(anahtar.slice(1)) === undefined : GKS !== "bad" && !(window.GUNUN_KOMBINI && window.GUNUN_KOMBINI.gunler)) return { tab: "", html: appbarBack(ust_, geri) + '<p class="count" style="padding-top:18px">Kombin yükleniyor…</p>' };
      if (k) return { tab: "", html: appbarBack(ust_, geri) + empty("", "Bu sayfa bulunamadı", "Bağlantıyı kontrol et ya da son paylaşılanlara bak.", "#/k", "Son paylaşılanlar") };
      return { tab: "", html: appbarBack("Günün kombini", "#/") + empty("", "Bugünün kombini hazır değil", "Birazdan yeniden dene.", "#/ai", "Dipbu AI'a git") };
    }
    const cins = G.cins, urunler = k && G.tur !== "kombin", var_ = G.parcalar.filter(p => !p.yok), top = urunler ? 0 : var_.reduce((t, p) => t + (+p.f || 0), 0), mnk = gkMankenGorsel(G);
    const ust = mnk ? '<figure class="gkp-mnk"><img src="' + esc(mnk) + '" alt="' + esc(k ? G.baslik + " kombini mankende" : CINS_AD[cins] + " günün kombini mankende") + '" decoding="async"></figure>'
      : urunler ? "" : '<div class="gkp-foto">' + G.parcalar.slice(0, 4).map(p => "<span>" + (p.img ? '<img src="' + esc(kucukGorsel(p.img)) + '" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span>").join("") + "</div>";
    const satir = p => { const h = !p.yok && p.u && BRANDS[p.s] && PMAP[p.p] ? "#/dipbu?p=" + (p.id || pidOf(p.u)) + "&mz=" + p.s + "&kt=" + p.p : "";
      const ic = (p.img ? '<img src="' + esc(kucukGorsel(p.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "<span></span>") +
        '<span class="gkp-ad"><small>' + esc(p.pc && PMAP[p.pc.kategori] ? pSlotAd({ pc: p.pc }) : (PMAP[p.p] || {}).name || "") + "</small><b>" + esc(p.b || "") + "</b> " + esc(p.n || "") + "</span>" +
        '<span class="gkp-f">' + (p.yok ? "<small>Satışta değil</small>" : (p.old > p.f ? "<s>" + tl(p.old) + "</s>" : "") + "<b>" + tl(p.f) + "</b>") + "</span>";   // kuruşsuz: parça fiyatı yuvarlanmış saklanır (gkHazirla), eski fiyat da öyle yazılır
      return h ? '<a class="gkp-r" href="' + h + '" data-pu="' + esc(p.u) + '">' + ic + "</a>" : '<div class="gkp-r">' + ic + "</div>"; };
    const kayitli = KOMBINLER.some(x => x.id === gkKimlik(G)), eksik = G.parcalar.length - var_.length;
    if (k && !NATIVE && !window.DIPBU_UYGULAMA) uygLinkler(L => { if (L.ios || L.android) soft(); });
    return { tab: "", title: k ? G.baslik : "", html: appbarBack(ust_, geri) + '<section class="gkp">' + ust +
      '<div class="gkp-bas"><div><h1>' + esc(G.baslik) + "</h1><p>" + esc([CINS_AD[cins], G.parcalar.length + (urunler ? " ürün" : " parça"), k ? fLong(parseDay(G.gun)) : ""].filter(Boolean).join(" · ")) + "</p></div>" + (top ? '<p class="pano-top"><small>' + (eksik ? "Satıştaki " + var_.length + " parça" : "Toplam") + "</small><b>" + tl(top) + "</b></p>" : "") + "</div>" +
      (mnk ? '<p class="note gkp-not">Yapay zekâyla oluşturulmuş temsili görsel.</p>' : "") +
      '<div class="gkp-l">' + G.parcalar.map(satir).join("") + "</div>" +
      (k && !NATIVE && TELEFON && !magazaYok() ? '<button class="btn accent block" data-uygac="k/' + G.no + '">Uygulamada aç</button>' : "") +
      '<div class="pano-dug">' + (urunler ? "" : '<button class="btn line" data-gkkaydet="' + anahtar + '">' + I.kaydet + (kayitli ? "Kaydedildi" : "Kaydet") + "</button>") + '<button class="btn line" data-gkpaylas="' + anahtar + '">' + I.share + "Paylaş</button></div>" +
      (urunler ? "" : '<button class="btn line block gkp-duz" data-gkduzenle="' + anahtar + '">Dipbu AI\'da ' + (eksik ? "eksik parçayı tamamla" : "değiştir") + "</button>") +
      '<p class="note">' + (k && G.eski ? "Fiyatlar " + fLong(parseDay(G.gun)) + " tarihlidir. " : "") + "Güncel fiyat ve stok ürünün sayfasında.</p></section>" };
  }
  // dipbu.app/k: son paylaşılanlar (Instagram ve TikTok profilindeki dipbu.app/indir bağlantısı oradan gelenleri buraya gönderir)
  function scrK() {
    const L = kDosya("liste"); if (L === undefined) return { tab: "", html: appbarBack("Paylaştıklarımız", "#/") + '<p class="count" style="padding-top:18px">Yükleniyor…</p>' };
    const kart = x => '<a class="kpy-k" href="#/k/' + x.no + '"><span class="kpy-g">' + (x.gorsel ? '<img src="' + esc(x.tur === "kombin" ? apiGorsel(x.gorsel) : kucukGorsel(x.gorsel)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span><b>" + esc(x.baslik) + "</b><small>" + esc([CINS_AD[x.cins], fDay(parseDay(x.gun))].filter(Boolean).join(" · ")) + "</small>" + (x.top ? '<span class="kpy-f">' + tl(x.top) + "</span>" : "") + "</a>";
    const l = (L || []).map(kart).join(""), bugun = gkBolum("all");
    return { tab: "", html: appbarBack("Paylaştıklarımız", "#/") + (l ? '<p class="count">Instagram ve TikTok\'ta paylaştığımız kombinler ve ürünler</p><div class="kpy">' + l + "</div>" : "") + bugun + (l || bugun ? "" : empty("", "Henüz paylaşım yok", "Günün kombini birazdan burada olur.", "#/", "Ana sayfaya git")) };
  }
  const gkKimlik = G => G.no ? "k-" + G.no : "gk-" + G.gun + "-" + G.cins, gkAd = G => (G.no ? "" : "Günün kombini: ") + G.baslik;
  const gkSlotlar = G => G.parcalar.map(p => ({ pc: Object.assign({}, p.pc, { o: p.pc.o === null ? undefined : p.pc.o }), kilit: false, u: p.u, s: p.s }));
  function gkKaydet(cins) {
    const G = gkBul(cins); if (!G) return;
    const id = gkKimlik(G);
    if (KOMBINLER.some(k => k.id === id)) { toast("Bu kombin zaten kayıtlı: Favoriler → Kombinler"); return; }
    const mnk = gkMankenGorsel(G);   // sistemin ürettiği manken görseli kaydın kapağı olur
    KOMBINLER = [Object.assign({ id, t: gkAd(G), cins: G.cins, butce: 0, ortam: G.ortam || "", k: G.k || "", cc: "", at: Date.now(),
      slotlar: G.parcalar.map((p, i) => Object.assign(gkSlotlar(G)[i], { img: p.img || "", n: p.n, b: p.b, f: p.f })) }, mnk ? { mnk: { resim: mnk } } : {})].concat(KOMBINLER);
    kombinlerKaydet(); track("gunun_kombini", { cins: G.cins, eylem: "kaydet" }); toast("Kombin kaydedildi: Favoriler → Kombinler"); soft();
  }
  function gkPaylas(cins) {
    const G = gkBul(cins); if (!G) return;
    track("gunun_kombini", { cins: G.cins || "", eylem: "paylas" });
    if (G.no) { track("share", { content_type: "kombin", item_id: "k" + G.no }); share("Dipbu · " + G.baslik, G.baslik, pageUrl("#/k/" + G.no)); return; }   // kalıcı sayfası var
    kombinPaylas({ baslik: "Günün kombini: " + G.baslik, cins, ortam: G.ortam || "", k: G.k || "" }, G.parcalar.map((p, i) => ({ pc: gkSlotlar(G)[i].pc, u: p.u, n: p.n, b: p.b, f: p.f })));
  }
  function kayitliKombinAc(k) {
    yeniSohbet(); sohbetYerine("", k.id);
    AI.kb = { baslik: k.t, cins: k.cins, cc: k.cc || "", butce: k.butce || 0, sec: false, kid: k.id, ortam: k.ortam || (k.slotlar[0] && k.slotlar[0].pc.o) || "", k: k.k || "", mnk: k.mnk && k.mnk.resim ? k.mnk : undefined, mag: "", magS: "", beden: [], slotlar: k.slotlar.map(s => Object.assign({ pc: s.pc, kilit: !!s.kilit, u: s.u || "" }, s.s && s.u ? { s: s.s } : {})) };
    if (k.cins) { AI.bil.cins = k.cins; AI.bil.cc = k.cc || ""; }
    AI.m.push({ r: "a", t: "Kaydettiğin kombini açtım: " + k.t + ".", tur: "kombin" });
    AI.odak = true; aiKaydet(); aiAcGeri();   // sayfa doğrudan panoya kayar
  }
  // Dipbu AI panosuna aynı ürünlerle kurulur (değiştir, kilitle, kaydet, paylaş)
  function gkAc(cins) {
    const G = gkBul(cins); if (!G) return;
    cins = G.cins; yeniSohbet(); sohbetYerine(gkAd(G), "", cins);
    AI.kb = { baslik: gkAd(G), cins, cc: "", butce: 0, sec: false, ortam: G.ortam, k: G.k, ortamOk: 1, stil: G.stil || "", mag: "", magS: "", beden: [],
      slotlar: gkSlotlar(G) };   // paylaşılan ve kayıtlı kombin gibi: kendi ürünleriyle, karışık modda
    AI.bil.cins = cins; AI.stil = undefined;
    AI.m.push({ r: "a", t: (G.no ? "Paylaşılan kombini açtım: " : "Günün kombinini açtım: ") + G.baslik + ".", tur: "kombin", oneriler: DEG_ONERI(G.ortam) });
    aiKaydet(); track("gunun_kombini", { cins, eylem: "ac" }); aiAcGeri();
  }
  function gkManken(cins) {
    const G = gkBul(cins); if (!G) return;
    track("gunun_kombini", { cins, eylem: "manken" });
    mankenGoster({ cins, gk: G.gun + "|" + cins, gkP: G.parcalar, baslik: gkAd(G), ortam: G.ortam || "", k: G.k || "" }, gkMankenUrunleri(G));
  }
  // AI'ın tek ürün aramasında sonuçlar: Dipbu aramasının kendisi (hiç boş kalmaz), ilk 12 ürün
  function aiUrunler(m) {
    const q = [m.arama, m.cins ? CINS_AD[m.cins].toLocaleLowerCase("tr-TR") : "", m.butce ? m.butce + " tl altı" : ""].filter(Boolean).join(" ");
    FCTX = { base: "#/", store: "", cat: "", br: "", bolum: "" }; katKaynakKur(); FCTX.dizin = true; FCTX.metin = true; FCTX.qe = null;
    const F = fNorm({ q }); let l = fApply(F);
    if (FCTX.yukleniyor) return '<div class="ai-grid">' + ISK_KART.repeat(4) + "</div>";
    const E = FCTX.qe; l = qSirala(onerilen(l, F), E ? E.Q : qParse(q));
    const kartlar = l.slice(0, 12).map(x => { const t = katCoz(x); return t ? findCard(t) : t === null ? ISK_KART : ""; }).join("");
    if (!kartlar && Object.keys(KS).some(n => KS[n] === "bad")) return yuklenemedi("Ürünler yüklenemedi");
    return (E && E.not ? '<p class="qnot">' + E.not + "</p>" : "") + (kartlar ? '<div class="ai-grid">' + kartlar + "</div>" : "") +
      '<a class="btn line block" href="' + findsLink(F) + '">Hepsini gör (' + l.length.toLocaleString("tr-TR") + " ürün)</a>";
  }
  const aiYazar = (ph, ilk) => '<form class="ai-yazar' + (ilk ? " ilk" : "") + '" data-aiform><textarea id="aiq" rows="1" maxlength="500" placeholder="' + esc(ph) + '" aria-label="Dipbu AI\'a yaz" enterkeyhint="send"></textarea>' +
    '<button type="button" class="ai-kam" data-foto aria-label="Fotoğrafla kombin bul">' + I.cam + '</button><button type="submit" class="ai-gon" aria-label="Gönder">' + I.gonder + "</button></form>";
  function scrAI() {
    // Yeni sohbet: üstte yazılı düğme (yalnızca simge çoğu kişi tarafından bulunamıyordu) ve sohbetin sonunda bir kez daha
    const yeni = AI.m.length ? '<button class="ai-yeni" data-aiyeni aria-label="Yeni sohbet">' + I.yeni + "<span>Yeni sohbet</span></button>" : "";   // dar ekranda yalnızca + (CSS)
    const gecmis = sohbetler().length ? '<button class="ai-gec" data-sohbetler aria-label="Sohbet geçmişi">' + I.clock + (AI.m.length ? "" : "<span>Geçmiş</span>") + "</button>" : "";
    const head = '<header class="appbar ai-bar"><div class="appbar-in">' + (AI_GERI.has(yigNo[stack.length - 1]) ? '<button class="icon-btn" data-back="#/" aria-label="Geri">' + I.back + "</button>" : "") + '<h1 class="ai-h">' + I.spark + "Dipbu AI</h1>" + gecmis + yeni + jetonPill() + profBtn() + "</div></header>" + aiHakHtml();
    // Jeton: sayfa açılınca ilk çizimde sunucudan (önbellekteki değer bir dakika eski olabilir), sonra dakikada bir tazelenir
    if ((UYE || HAK) && !/jsdom/i.test(navigator.userAgent || "")) { const ilk = !scrAI.tazelendi; scrAI.tazelendi = 1; setTimeout(() => hakDurum(ilk), 0); }
    /* Boş sayfa sade (Apple: önce en sık yol): başlık, tek satır açıklama, yazma kutusu (fotoğraf kutudaki kamerada); altında 4 örnek */
    if (!AI.m.length) return { tab: "ai", html: head + '<section class="ai-hero"><h2>Ne arıyorsun?</h2>' +
      aiYazar("Ör. sade bir mezuniyet kombini", true) +
      '<div class="ai-ornek"><p>Örnekler</p><div class="ai-ornek-l">' + AI_ORNEK.slice(0, 4).map(o => '<button class="ai-cip" data-aigonder="' + esc(o) + '">' + esc(o) + "</button>").join("") + "</div></div>" +
      "</section>" + gkBolum(gender === "kadin" || gender === "erkek" ? gender : "all") + '<section class="ai-hero ai-hero-alt">' +
      '<p class="note">Fiyat ve stok mağazada değişebilir.</p></section>' };
    let sonKombin = -1, sonUrun = -1; AI.m.forEach((m, i) => { if (m.tur === "kombin") sonKombin = i; if (m.tur === "urun") sonUrun = i; });
    const sonA = AI.m.length - 1;
    const balon = AI.m.map((m, i) => {
      if (m.r === "k") return '<div class="aim k"><p>' + esc(m.t) + "</p></div>";
      const soru = m.soru && !m.cevaplandi && m.soru.alan === "kur" ? kurSoruHtml(m.soru) : m.soru && !m.cevaplandi ? '<div class="ai-sec">' + m.soru.secenek.map(s => '<button class="ai-cip" data-aicev="' + m.soru.alan + "|" + s[0] + "|" + esc(s[1]) + '">' + esc(s[1]) + "</button>").join("") + "</div>" : "";
      const ek = i === sonKombin && AI.kb ? kombinPano(AI.kb) : i === sonUrun && m.tur === "urun" ? aiUrunler(m) : "";
      const on = i === sonA && m.oneriler && m.oneriler.length ? '<div class="ai-sec">' + m.oneriler.slice(0, 3).map(o => '<button class="ai-cip ince" data-aigonder="' + esc(o) + '">' + esc(o) + "</button>").join("") + "</div>" : "";
      /* Kombin mesajı yalnızca panoda gerçekten görünen parçaları sayar (v164): ürünler seçilirken parça listesi yazılmaz (planın
         parçaları sayılınca, ürünü bulunamayan ve panoda gösterilmeyen çanta da "seçtim" listesinde kalıyordu). */
      const yazi = m.ozet && i === sonKombin && AI.kb ? AI.kb._ozet || (AI.kb.baslik || "Kombinin") + ": ürünleri seçiyorum…" : m.t;
      /* Panonun üstündeki "… seçtim" cümlesi listenin aynısı: yalnızca ekran okuyucuya kalır; söyleyeceği başka şey varsa (bütçeye sığmayan parça, ürün bulunamadı) görünür */
      const gizli = ek && m.ozet && i === sonKombin && AI.kb && AI.kb.slotlar.length && !/sığmadı|bulamadım/.test(yazi);
      if (m.soru && m.cevaplandi && m.soru.alan === "kur") return "";   // cevaplanan soru: altındaki seçim ("Kadın · Karışık") yeter
      return '<div class="aim a' + (m.hata ? " hata" : "") + '"><p' + (gizli ? ' class="sr"' : "") + '><span class="ai-ik">' + I.spark + "</span>" + esc(yazi) + "</p>" + soru + ek + on + (i === sonA && !m.hata && !soru && !AI.bekliyor ? bildirHtml("ai", i + "|" + m.t) : "") + "</div>";
    }).join("") + (AI.bekliyor ? '<div class="aim a yaziyor" aria-live="polite"><p><span class="ai-ik">' + I.spark + '</span>' + (AI.kb ? "Kombini güncelliyorum" : "İsteğini parçalara ayırıyorum") + '<i class="nokta"><b></b><b></b><b></b></i></p></div>' : "");
    const sonYeni = "";   // "Yeni sohbet" yalnızca üst çubukta (sade sayfa, Aralık 2026)
    return { tab: "ai", html: head + '<div class="ai-akis">' + balon + sonYeni + "</div>" + aiYazar(AI.kb ? "Değiştir: saat ekle, renk…" : "Bir şey daha sor…", false),
      /* İlk kurulumda pano önce iskeletle çizilir; ürün dosyaları inerken sayfa yeniden çizilir (alttaki boşluk sıfırlanır, kaydırma
         kısalır) ve üstteki mesaj (parçalardan yazılan özet) uzayabilir. Odak iskeletteyken alındıysa ürünler gelene kadar her
         çizimde yeniden alınır; kişi bu arada kaydırır ya da dokunursa bırakılır. */
      after: () => { const hazir = !!document.querySelector(".pano .ks .pcard") && !document.querySelector(".pano .isk-k");
        if (AI.odak && AI.kb) { panoOdak(); AI.odakTekrar = !hazir; if (!hazir) odakBirak(); } else if (AI.odakTekrar && AI.kb) { panoOdak(); if (hazir) AI.odakTekrar = false; }
        AI.odak = false; } };
  }
  /* Bir ürünün kombine uyumu: parçanın kuralları (tür, ortam, renk, mevsim; kombinBul puanı) ve kombindeki öteki parçalarla uyum
     (desen, canlı renk, kemer-ayakkabı rengi, fiyat dengesi; uyumCeza). İndirim ve mağaza uyum değildir, puandan çıkarılır. */
  function uyumlar(s, kb, src) {
    const b = yuvaBul(s.pc, kbCins(kb), src), T = b.tum, P = b.puan, m = new Map(); if (!T || !P) return m;
    const o = { canli: 0, renkler: 0, desen: 0, ayakRk: 0, yokBit: renkBit(s.pc.yok), kemer: /\bkemer\b/.test(norm(s.pc.arama || "")), orta: T.map(x => +x.eff || 0).sort((a, c) => a - c)[T.length >> 1] || 0 }; let enP = 0;
    kb.slotlar.forEach(y => { if (y === s || !(y.sec >= 0)) return; const l = slotListe(y, kb, src), x = l[Math.min(y.sec || 0, l.length - 1)]; if (!x) return; const rol = rolBul(y.pc);
      o.canli |= (x.rk || 0) & CANLI; o.renkler |= x.rk || 0; if (DESENLI.test(qAd(x))) o.desen = 1; if (rol === "ayak") o.ayakRk = x.rk || 0; if (GIYSI_ROL.test(rol)) enP = Math.max(enP, +x.eff || 0); });
    const uyum = kb.ortam !== "spor" && kb.k !== "hediye", tavan = aksTavan(kb, s, enP);
    /* İstenen türdeki ürünün adında tür sözcüğünün ayrıca yazması uyum farkı değildir: siyah kumaş pantolon, adında "kumaş" geçmese de
       aynı derecede uygundur. Yalnızca daha dar bir isteği söyleyen sözcük (koşu, basketbol, deri…) fark sayılır. */
    const t = norm(s.pc.arama || ""), tur = turStil(s.pc.kategori, t, t)[0], re = tur && ((TUR_RE[s.pc.kategori] || []).find(e => e[0] === tur) || [])[1], sz = t.split(" ").filter(Boolean);
    const turSoz = tur ? sz.filter((w, i) => i === sz.length - 1 || (re && re.test(w) && !/^(kosu|running|basketbol|futbol|yuruyus|tenis|trekking|deri|suet|yun|yunlu|ipek|saten|keten)/.test(w))) : [];
    const G = turSoz.length ? qGrupKur(qTokens(qParse(s.pc.arama || ""))).gs.filter(g => g.renk < 0 && turSoz.some(w => g.metin(" " + w + " "))) : [];
    const turEk = x => G.length && urunTS(x)[0] === tur ? G.reduce((n, g) => n + (g.metin(qAd(x)) ? 0 : !g.kat && g.metin(qText(x)) ? 2 : 3), 0) : 0;
    T.forEach((x, i) => m.set(x, Math.round(P[i] + turEk(x) - (x.kat ? 0 : 2) - Math.min(x.pct || 0, 70) / 35 - (uyum ? uyumCeza(x, kb, s, o) : 0) - (x.eff > tavan ? 100 : 0))));
    return m;
  }
  /* Kombin parçasını değiştir (22 Aralık 2026): seçenekler kombine uyuma göre gelir; daha az uyan ürün, marka çeşidi olsun diye öne geçmez
     (en uygunların hepsi tek mağazadaysa hepsi oradan gelir). Marka ve mağaza yalnızca uyumu eşit ürünler arasında dönüşümlüdür:
     eskiden eşit ürünler mağaza sırasına dizildiği için koşu ayakkabısının 24 seçeneği de Slazenger çıkabiliyordu. Seçili ürün hep başta. */
  function secenekListe(s, kb, src) {
    const l = slotListe(s, kb, src), U = uyumlar(s, kb, src), sec = s.sec >= 0 && l.length ? l[Math.min(s.sec || 0, l.length - 1)] : null;
    const uy = kbSuz(kb, s, [...U.keys()], src).filter(x => x !== sec); if (!uy.length) return l.slice(0, 24);
    const say = {}, out = sec ? [sec] : [], ek = x => { const m = norm(x.b || ""), g = "s:" + x.s; say[m] = (say[m] || 0) + 1; say[g] = (say[g] || 0) + 1; };
    if (sec) ek(sec);
    const kat = new Map(); uy.forEach(x => { const u = U.get(x); if (!kat.has(u)) kat.set(u, []); kat.get(u).push(x); });
    const ic = x => Math.min(x.pct || 0, 70) / 35 + (x.kat ? 0 : 1) + (kb.tz ? gkTohum(kb.tz + "|d|" + urunKod(x)) % 1000 / 700 : 0);
    for (const u of [...kat.keys()].sort((a, b) => b - a)) {
      const kalan = new Map(kat.get(u).map(x => [x, ic(x)]));
      while (out.length < 24 && kalan.size) {
        let en = null, ep = -Infinity;
        kalan.forEach((v, x) => { const p = v - 1.5 * (say[norm(x.b || "")] || 0) - 0.6 * (say["s:" + x.s] || 0); if (p > ep) { ep = p; en = x; } });
        kalan.delete(en); ek(en); out.push(en);
      }
      if (out.length >= 24) break;
    }
    return out;
  }
  let SECENEK = 0, SECL = null;   // SECL: açık penceredeki parça ve ürünleri { kb, s, i, l } (seçim ürünün kendisiyle yapılır, sırayla değil)
  const secKart = (x, t, ozn, on) => '<button class="ksa' + (on ? " on" : "") + '" ' + ozn + ' aria-pressed="' + !!on + '">' + (t.img ? '<img src="' + esc(kucukGorsel(t.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "<span></span>") +
    "<b>" + esc(t.b) + "</b><small>" + esc(t.n) + "</small><em>" + tlx(t.eff) + (t.pct > 0 ? " · %" + t.pct : "") + "</em></button>";
  const secTumAd = s => (KAT_TEKIL[s.pc.kategori] || PMAP[s.pc.kategori].name).toLocaleLowerCase("tr-TR");
  async function kombinSecenek(i) {
    const kb = AI.kb, s = kb && kb.slotlar[i], sira = ++SECENEK; if (!s) return;
    const src = kbKaynak(), l = secenekListe(s, kb, src), sec = l[0] && s.sec >= 0 ? l[0] : null;
    for (let d = 0; d < 24 && l.some(x => katCoz(x) === null); d++) { if (d === 2) toast("Seçenekler yükleniyor…"); await new Promise(r => setTimeout(r, 250)); }
    // Beklerken başka sayfaya geçildiyse, kombin ya da parça değiştiyse pencere sonradan açılmaz (açık pencere sayfanın yenilenmesini de tutar)
    if (sira !== SECENEK || AI.kb !== kb || kb.slotlar[i] !== s || routeNow().indexOf("#/ai") !== 0) return;
    SECL = { kb, s, i, l };
    const kart = (x, j) => { const t = katCoz(x); return t ? secKart(x, t, 'data-kssec="' + i + "|" + j + '"', x === sec) : ""; };
    openSheet('<h2 id="sheet-t">' + esc(pSlotAd(s)) + "</h2><p>" + l.length + " seçenek · en uygunu önde</p><div class=\"ksa-g\">" + l.map(kart).join("") + "</div>" +
      '<button class="btn block line" data-kstum="' + i + '">Tüm ' + esc(secTumAd(s)) + ' modellerini gör</button>' + (kb.slotlar.length > 1 ? '<button class="btn block ghost" data-kssil="' + i + '">Parçayı çıkar</button>' : "") + '<button class="btn block ghost" data-close-sheet>Kapat</button>');
  }
  // Seçilen ürün parçaya konur; parçanın aday listesinde yoksa (Tümünü gör'den) kaydıyla sabitlenir, kombinle birlikte saklanır
  function secenekSec(x, src) {
    const { kb, s } = SECL, t = katCoz(x); if (AI.kb !== kb || !kb.slotlar.includes(s) || !t) return false;
    const j = slotListe(s, kb, src).indexOf(x);
    s.uAra = 0; if (j >= 0) { s.sec = j; s.u = ""; return true; }
    s.uX = x; s.u = t.u; s.s = t.s; s.sec = 0; s.uOk = 1; return true;
  }
  /* Tümünü gör: parçanın kategorisindeki bütün modeller (renk ve ortam sınırı yok; kişi, beden, seçili mağaza ve parçanın yeri korunur:
     alt parçanın yerine elbise, kemerin yerine şapka gelmez). Arama, tür, marka, mağaza ve sıralama aynı pencerede. */
  const parcaRol = x => x.p === "spor" ? SPOR_ROL[urunTS(x)[0]] || "takim" : x.p === "elbise" && urunTS(x)[0] === "etek" ? "alt" : KAT_ROL[x.p] || "";
  function secTumHavuz(s, kb, src) {
    const kat = s.pc.kategori, rol = rolBul(s.pc), c = kb.cins, bd = kb.beden || [], S = s.kilit ? "" : kbMagaza(kb, s, src), t = norm(s.pc.arama || ""), tur = turStil(kat, t, t)[0];
    const karsi = c === "kadin" ? /\berkek\b/ : c === "erkek" ? /\b(kadin|bayan)\b/ : null, kendi = c === "kadin" ? /\b(kadin|bayan|unisex)\b/ : /\b(erkek|unisex)\b/;
    const aks = rol === "aks" || rol === "taki";
    return src.filter(x => {
      if (!(x.p === kat || (kat === "pantolon" && x.p === "spor")) || (S && x.s !== S) || parcaRol(x) !== rol) return false;
      if (EVK.has(kat)) return true;
      const ad = qAd(x), ts = urunTS(x);
      if (!kimeUyar(x, c || "all") || !kategoriUyar(x) || (aks ? tur && ts[0] !== tur : ts[1] === "x")) return false;
      if (c === "cocuk") { if (!(x.g || []).includes("cocuk") && !COCUK_AD.test(ad)) return false; const tx = qText(x); if (kb.cc && (kb.cc === "kiz" ? /\berkek\b/ : /\bkiz\b/).test(tx)) return false; }
      else if (COCUK_URUN.test(ad) || (karsi && karsi.test(ad) && !kendi.test(ad))) return false;
      return !bd.length || (bedenUyar(x, bd) !== false && !bedenYok(x, bd));
    });
  }
  const YAZ_HEP = new RegExp([YAZ_SERT, YAZ_ALT, YAZ_AYAK].map(r => r.source).join("|"));
  function secTumListe() {
    const T = SECL.tum, o = T.o, Q = o.q ? qParse(o.q) : null, bd = SECL.kb.beden || [];
    let l = T.h.filter(x => (!o.t || urunTS(x)[0] === o.t) && (!o.m || x.b === o.m) && (!o.g || x.s === o.g)); if (Q) l = qApply(l, Q);
    if (o.s === "ucuz") return tekle(l.slice().sort((a, b) => a.eff - b.eff || b.pct - a.pct));
    if (o.s === "indirim") return tekle(l.slice().sort((a, b) => b.pct - a.pct || a.eff - b.eff));
    // Önerilen: kombine uyan önce, eşit uyanlarda indirimi yüksek olan ve markalar dönüşümlü; mevsim dışı (kışın şort, sandalet) ve cinsiyeti ya da bedeni yazmayan ürünler sonda
    const m0 = SECL.s.pc.m, mv = m0 === "kis" || m0 === "sonbahar" ? YAZ_HEP : m0 === "yaz" ? KIS_SERT : null;
    const son = x => (x.kat && !(x.g || []).length && !EVK.has(x.p) ? 1 : 0) + (bd.length && bedenUyar(x, bd) === null ? 1 : 0) + (mv && mv.test(qText(x)) ? 1 : 0), sira = {}, k = new Map(), U = T.U, uy = x => U.has(x) ? U.get(x) : -999;
    l = tekle(l.slice().sort((a, b) => son(a) - son(b) || uy(b) - uy(a) || b.pct - a.pct || a.eff - b.eff)); l.forEach(x => { const m = son(x) + "|" + uy(x) + "|" + norm(x.b || ""); k.set(x, sira[m] = (sira[m] || 0) + 1); });
    return l.sort((a, b) => son(a) - son(b) || uy(b) - uy(a) || k.get(a) - k.get(b) || b.pct - a.pct || a.eff - b.eff);
  }
  function secTumAc(i) {
    if (!SECL || SECL.i !== i || AI.kb !== SECL.kb) return; const { kb, s } = SECL, sh = document.querySelector("#sheet .sheet"); if (!sh) return;
    const h = secTumHavuz(s, kb, kbKaynak()), kat = s.pc.kategori, aks = /^(aks|taki)$/.test(rolBul(s.pc)), kendi = turStil(kat, norm(s.pc.arama || ""), "")[0];
    const adet = f => { const m = {}; tekle(h).forEach(x => { const v = f(x); if (v) m[v] = (m[v] || 0) + 1; }); return m; }, tm = adet(x => urunTS(x)[0]), turAd = k => (kat === "canta" ? CANTA_AD[k] : "") || TUR_AD[kat + "|" + k] || "";
    const turler = aks ? [] : Object.keys(tm).filter(k => turAd(k) && tm[k] >= 3).sort((a, b) => (b === kendi) - (a === kendi) || tm[b] - tm[a]);
    SECL.tum = { h, U: uyumlar(s, kb, kbKaynak()), o: { q: "", t: "", m: "", g: "", s: "" }, n: 24, l: [], z: 0 };
    const sirala = (a, b) => a.localeCompare(b, "tr"), sec = (k, ad, l) => '<label class="chip-select"><select data-tumsec="' + k + '" aria-label="' + ad + '"><option value="">' + ad + "</option>" + l.map(e => '<option value="' + esc(e[0]) + '">' + esc(e[1]) + "</option>").join("") + "</select></label>";
    const mg = adet(x => x.s), mk = adet(x => x.b);
    sh.innerHTML = '<div class="sheet-grab"></div><div class="tum-bas"><button class="icon-btn" data-kstumgeri="' + i + '" aria-label="Seçeneklere dön">' + I.back + '</button><h2 id="sheet-t">Tüm ' + esc(secTumAd(s)) + " modelleri</h2></div>" +
      '<label class="search-field tum-ara">' + I.search + '<input type="search" spellcheck="false" id="tum-q" placeholder="Marka, renk, model ara" autocomplete="off" enterkeyhint="search" aria-label="Modellerde ara"></label>' +
      '<div class="chips tum-suz">' + sec("s", "Önerilen", [["ucuz", "En düşük fiyat"], ["indirim", "En yüksek indirim"]]) + (Object.keys(mk).length > 1 ? sec("m", "Marka", Object.keys(mk).sort(sirala).map(k => [k, k + " (" + mk[k] + ")"])) : "") +
      (Object.keys(mg).length > 1 ? sec("g", "Mağaza", Object.keys(mg).map(k => [k, ((BRANDS[k] || {}).name || k) + " (" + mg[k] + ")"]).sort((a, b) => sirala(a[1], b[1]))) : "") + "</div>" +
      (turler.length > 1 ? '<div class="chips tum-tur"><button class="chip on" data-tumtur="">Hepsi</button>' + turler.map(k => '<button class="chip" data-tumtur="' + k + '">' + esc(turAd(k)) + "</button>").join("") + "</div>" : "") +
      '<p id="tum-say" aria-live="polite"></p><div class="ksa-g" id="tum-g"></div>';
    sh.scrollTop = 0; secTumCiz(true); track("ai_tum_modeller", { kategori: kat });
  }
  function secTumCiz(bas) {
    const T = SECL && SECL.tum, g = document.getElementById("tum-g"); if (!T || !g) return; clearTimeout(T.z);
    if (bas) { T.n = 24; T.l = secTumListe(); g.scrollTop = 0; }
    const bd = bedenAdi(SECL.kb.beden), sec = SECL.s._x, kart = j => { const t = katCoz(T.l[j]); return t ? secKart(T.l[j], t, 'data-tumsecim="' + j + '"', T.l[j] === sec) : t === null ? '<span class="ksa isk" data-tumbos="' + j + '"><span></span></span>' : ""; };
    document.getElementById("tum-say").textContent = T.l.length ? T.l.length.toLocaleString("tr-TR") + " model" + (bd ? " · " + bd : "") : "Buna uyan model bulamadım.";
    g.innerHTML = T.l.slice(0, T.n).map((x, j) => kart(j)).join("") + (T.l.length > T.n ? '<button class="btn line tum-daha" data-tumdaha>Daha fazla göster</button>' : "");
    // Mağaza dosyası inen ürünün kartı yerine konur (liste baştan çizilmez, kaydırma bozulmaz)
    let d = 0; const bekle = () => { if (!g.isConnected || SECL.tum !== T) return; g.querySelectorAll("[data-tumbos]").forEach(b => { const h = kart(+b.dataset.tumbos); if (h.indexOf("data-tumbos") < 0) b.outerHTML = h; });
      if (++d < 80 && g.querySelector("[data-tumbos]")) T.z = setTimeout(bekle, 300); };
    if (g.querySelector("[data-tumbos]")) T.z = setTimeout(bekle, 300);
  }
  /* Yayın aracı için (tools/moda/kur.js): bir parçanın bütün uygun ürünleri, seçim için gereken alanlarla (gevşetme yok: tür, renk, mevsim ve ortam
     tutmayan ürün gelmez); null: dizin iniyor. al: seçilen satırın kombin kaydı (gkHazirla ile aynı biçim; null: dosyası iniyor, false: satışta değil). */
  const gkAday = (pc, cins) => { const rows = suzRows(); if (!Array.isArray(rows) || adlarDurum() === null) return null;
    return (kombinBul(pc, cins, rows).tum || []).map(x => ({ x, ad: qAd(x), metin: qText(x), rk: x.rk || 0, f: +x.eff || 0, s: x.s, b: x.b || "", pct: x.pct || 0, sz: (x.sz || []).length, tur: urunTS(x)[0], desen: DESENLI.test(qAd(x)), g: x.g || [] })); };
  const gkAl = (x, pc) => { const t = katCoz(x); return t === null ? null : !t || !t.img ? false : { pc, u: t.u, img: t.img, n: t.n, b: t.b, s: t.s, id: t.id, p: t.p, f: Math.round(t.eff || t.now || 0), old: t.old && t.old > (t.eff || t.now) ? t.old : 0 }; };
  if (window.DIPBU_TEST) window.DIPBU_TEST.gk = { aday: gkAday, al: gkAl, renkler: () => renkPalet().map(e => e[0]), hazirla: gkHazirla, gun: gkGun, gecerli: gkGecerli, parca: p => gkParca(p),
    mnk: G => gkMankenUrunleri(G).map(u => ({ img: u.img, ad: u.ad, k: u.k, rol: u.rol })) };   // sistemin üreteceği görselin ürünleri (gkMankenGorsel ile aynı)
  if (window.DIPBU_TEST) window.DIPBU_TEST.ai = { yuvaAday: (pc, cins) => { const rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw(); return yuvaBul(Object.assign({ ana: true }, pc), cins, src).map(x => ({ ad: qAd(x), tur: urunTS(x)[0], rk: x.rk || 0, s: x.s, f: x.eff })); },
    // Değiştir penceresinin markaları (karışık mı) ve uygun ürünlerdeki marka sayısı
    secenekler: (pc, cins) => { const rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw(), kb = { cins, cc: "", beden: [], mag: "", magS: "", butce: 0, slotlar: [] }, s = { pc: Object.assign({ ana: true }, pc), sec: 0, u: "" }; kb.slotlar.push(s);
      const U = uyumlar(s, kb, src), S = secenekListe(s, kb, src), en = [...U.values()].sort((a, b) => b - a), es = [...U.keys()].filter(x => U.get(x) === en[0]);
      return { l: S.map(x => norm(x.b || "")), uy: S.slice(1).map(x => U.get(x)), enUygun: en.slice(0, 24), esMarka: new Set(es.map(x => norm(x.b || ""))).size, havuz: new Set((yuvaBul(s.pc, cins, src).tum || []).map(x => norm(x.b || ""))).size }; },
    // Panodaki parçaların gerçeği: mağaza, marka, beden, yaş (seçimler gerçekten uygulandı mı testi)
    gercek: () => { const kb = AI.kb; if (!kb) return []; const src = kbKaynak(); return kb.slotlar.map(s => { const l = slotListe(s, kb, src), x = l[Math.min(Math.max(0, s.sec || 0), l.length - 1)]; return x ? { rol: rolBul(s.pc), kat: x.p, arama: s.pc.arama, s: x.s, b: norm(x.b || ""), ad: qAd(x), tur: urunTS(x)[0], f: +x.eff || 0, beden: bedenUyar(x, kb.beden || []), yas: kb.yas ? yasUyar(x, kb.yas) : null } : null; }).filter(Boolean); },
    rol: rolBul, durum: () => AI, gonder: aiGonder, turStil, etkinlikBul, kombinDenetle, sablonKur, aiOku, parcalarBul, renkSozcuk,
    ayAyarla: a => { AY_DENEME = a; }, mevsimMetin, bedenOku, bedenAdi, yerelPlan: (t, c) => aiYerelPlan(t, c, "", "fark", 0),   // v164: mevsim ve beden testleri
    mankenUrunleri: () => AI.kb ? mankenUrunleri(AI.kb, kbKaynak()).map(u => ({ img: u.img, ad: u.ad, k: u.k, rol: u.rol })) : [],
    stilBul, stilDenet: i => { const kb = AI.kb, s = kb && kb.slotlar[i]; if (!s) return null; const st = s.pc.st || kb.st; if (!st) return null; const l = slotListe(s, kb, kbKaynak()), x = l[Math.min(s.sec || 0, Math.max(0, l.length - 1))]; return x ? Object.assign({ st, sablon: !!s.pc.st }, stilUyar(x, s.pc.kategori, st, true)) : null; },
    // Sohbetsiz kombin: verilen çeşit sayısı (rnd) ve tohumla (tz); kar: bir kez karıştırılır (çeşitlilik testi)
    kur: (t, c, cc, rnd, tz, kar) => { const rows = suzRows(), plan = aiYerelPlan(t, c, cc || "", "fark", rnd); if (!plan || !Array.isArray(rows) || adlarDurum() === null) return null;   // ekrandaki gibi: ürün adları da inmeden kombin kurulmaz
      const kb = { cins: c, cc: cc || "", butce: 0, ortam: plan.ortam, k: plan.k, ist: t, mevsim: plan.mevsim, dis: plan.dis ? 1 : 0, st: plan.st || "", mag: "", magS: "", beden: [], tz, slotlar: plan.parcalar.map(pc => ({ pc, kilit: false, u: "" })) }, yeni = kb.slotlar.slice();
      kombinSec(kb, rows); dusenleriAt(kb, yeni); butceSigdir(kb, rows, yeni.filter(s => kb.slotlar.includes(s))); kombinGordu(kb, rows); if (kar) { kb.slotlar[0].kilit = true; kombinKaristir(kb, rows); }
      return kb.slotlar.map(s => { const l = slotListe(s, kb, rows), x = l[Math.min(s.sec || 0, Math.max(0, l.length - 1))]; return { rol: rolBul(s.pc), arama: s.pc.arama, renk: s.pc.renk || "", kod: x ? urunKod(x) : "", ad: x ? qAd(x) : "", rk: x ? x.rk || 0 : 0, desen: x ? DESENLI.test(qAd(x)) : false }; }); },
    cesitler: () => Object.keys(CESIT).flatMap(a => CESIT[a].map(t => cesitCoz(t).l.map(p => [a, p[0], p[1], p[2], !!PMAP[p[0]] && (!p[2] || !!RENK_TR[p[2]]) && !!p[1].trim() && !/:/.test(p[1])]))).flat(),
    // panodaki her parçanın seçili ürünü: adı, türü, stili (senaryo testleri için)
    pano: () => { const kb = AI.kb; if (!kb) return []; const rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
      return kb.slotlar.map(s => { const l = slotListe(s, kb, src), x = l[Math.min(s.sec || 0, Math.max(0, l.length - 1))];
        return { pc: s.pc, n: l.length, bilinmez: l.filter(y => bedenYok(y, kb.beden || [])).length, ad: x ? qAd(x) : "", ts: x ? urunTS(x) : null, f: x ? +x.eff || 0 : null, s: x ? x.s : "", elle: !!s.elle, cocuk: x ? (x.g || []).includes("cocuk") : false, adaylar: l.slice(0, 8).map(y => [qAd(y), urunTS(y), (y.g || []).includes("cocuk"), qText(y), y.rk || 0]) }; }); } };
  if (window.DIPBU_TEST) window.DIPBU_TEST.kombin = resim => { KOMBIN = { resim: resim || "data:image/jpeg;base64,AA==", durum: "yukleniyor", t0: Date.now() }; if (routeNow().indexOf("#/kombin") === 0) render({ scroll: 0 }); else go("#/kombin"); kombinSor(KOMBIN); };
  /* ===== Arama önerileri: yazarken kutunun altında kategori, mağaza ve marka kısa yolları; boşken son aramalar ve fotoğrafla arama ===== */
  function qOneriHtml(v) {
    const Q = qParse(v), ws = qTokens(Q), satir = (h, ad, alt, ik) => '<a class="qo" href="' + h + '">' + (ik || I.search) + '<span class="qo-ad">' + ad + (alt ? "<small>" + esc(alt) + "</small>" : "") + "</span></a>";
    if (!v.trim()) {
      return '<button class="qo" data-foto>' + I.cam + '<span class="qo-ad">Fotoğrafla kombin bul</span></button>' +
        recent.slice(0, 5).map(r => '<a class="qo" href="#/?q=' + encodeURIComponent(r) + '" data-qson>' + I.clock + '<span class="qo-ad">' + esc(r) + "</span></a>").join("");
    }
    const uy = hay => ws.length && ws.every(w => (" " + hay).includes(" " + w));
    const cinsAd = Q.g ? WHO.find(w => w[0] === Q.g)[1] + " · " : "", cinsY = Q.g ? "/" + Q.g : "";
    let kat = PRODUCTS.filter(p => p.g !== "kart" && PMAP[p.k] && katDolu(p.k) && uy(norm(p.name + " " + (SYN[p.k] || ""))));
    if (!kat.length && ws.length === 1 && ws[0].length >= 4) { const w = ws[0], m = ws[0].length >= 7 ? 2 : 1; kat = PRODUCTS.filter(p => PMAP[p.k] && katDolu(p.k) && norm(p.name + " " + (SYN[p.k] || "")).split(/[^a-z0-9]+/).some(t => t.length >= 4 && qMesafe(w, t.slice(0, w.length + 1), m) <= m)); }
    const magaza = Object.keys(BRANDS).filter(k => katTotal(k) > 0 && uy(norm(BRANDS[k].name)));
    const mr = (pBrandsTam() || pBrands()).filter(e => uy(norm(e.name)) && !magaza.some(k => bslug(BRANDS[k].name) === e.k)).sort((a, b) => b.n - a.n);
    const aiSatir = aiOku(v).kombin || v.trim().split(/\s+/).length >= 4 ? '<button class="qo" data-aigonder="' + esc(v.trim()) + '">' + I.spark + '<span class="qo-ad">Dipbu AI\'a sor<small>\u201c' + esc(v.trim()) + "\u201d</small></span></button>" : "";
    if (!kat.length && !magaza.length && !mr.length) return aiSatir;   // kısa yol yoksa sonuçlar zaten altta
    return aiSatir + satir(findsLink(fNorm({ q: v, k: sayfaK() }), { q: v, n: 0 }), "\u201c" + esc(v.trim()) + "\u201d ara", "", I.search) +
      kat.slice(0, 4).map(p => satir("#/urun/" + p.k + (EVK.has(p.k) ? "" : cinsY), esc(cinsAd + p.name), EVK.has(p.k) ? "Dipbu Home kategorisi" : "Kategori", I.grid)).join("") +
      magaza.slice(0, 3).map(k => satir("#/marka/" + k, esc(BRANDS[k].name), "Mağaza · " + katTotal(k).toLocaleString("tr-TR") + " ürün", I.shop)).join("") +
      mr.slice(0, 4).map(e => satir("#/indirim/" + e.k, esc(e.name), "Marka" + (e.n ? " · " + e.n.toLocaleString("tr-TR") + " ürün" : ""), I.tag)).join("");
  }
  function qOneriGoster() {
    const el = document.getElementById("pq"), kut = document.getElementById("qoner"); if (!el || !kut) return;
    kut.innerHTML = qOneriHtml(el.value); kut.hidden = !kut.innerHTML; document.body.classList.toggle("qacik", !kut.hidden);
  }
  function qOneriKapat() { const kut = document.getElementById("qoner"); if (kut) kut.hidden = true; document.body.classList.remove("qacik"); }
  function qSonKaydet(v) { v = String(v || "").trim(); if (v.length < 2) return; recent = [v].concat(recent.filter(r => norm(r) !== norm(v))).slice(0, 6); save("ir-recent", recent); track("search", { search_term: v }); }
  /* ===== Dipbu Home: ev ürünleri (nevresim, havlu, sofra, mutfak, ev tekstili, dekorasyon) =====
     Moda listelerinden ayrı bölüm (üstteki Home sekmesi): bütün katalogdaki ev ürünleri, Dipbu'nun ölçtüğü indirimler önce.
     Ev ürününde kadın/erkek ayrımı ve beden yoktur; süzgeçte beden yerine ölçü (tek kişilik, 50x90 cm…) çıkar. */
  function scrEv(params) {
    FCTX = { base: "#/ev", store: "", cat: "", br: "", bolum: "ev" };
    const F = fNorm(params), L = listing(params);
    const magK = Object.keys(BRANDS).filter(k => BRANDS[k].kind === "ev" && katTotal(k) > 0);
    const magRail = magK.length && !F.q ? '<section class="section">' + secHead("Ev mağazaları", "", "", "") +
      '<div class="rail logorail">' + magK.map(k => '<a class="lgt" href="#/marka/' + k + '">' + logoOpen(k, " lg") + '</span><span>' + esc(BRANDS[k].name) + "</span></a>").join("") + "</div></section>" : "";
    return { tab: "dipbu", html: appbarFind("Nevresim, havlu, tabak ara", L.v.q, "") + kimSekme(F) + (F.q || fCount(F) ? katSuzSatiri(F) : evKisayol()) + L.html + magRail + footerLinks() };
  }
  // Dipbu Home kategorileri: yuvarlak fotoğraflı kısa yollar (fotoğraf katalog dizininden: o kategorinin bir ürünü)
  function evKisayol() {
    const KI = katIndex(), say = {};
    Object.values(KI.m || {}).forEach(o => Object.keys(o).forEach(k => { if (EVK.has(k)) say[k] = (say[k] || 0) + o[k]; }));
    const keys = [...EVK].filter(k => say[k] > 0); if (!keys.length) return "";
    const foto = u => u ? '<img src="' + esc(kucukGorsel(u)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
    return '<div class="kbub" aria-label="Dipbu Home kategorileri">' + keys.map(k => { const g = katGorsel(k, 1); return '<a class="kb" href="#/urun/' + k + '"><i' + (g ? ' class="kg"' : "") + ">" + (g ? '<img src="' + g + '" alt="" loading="lazy" decoding="async">' : foto((KI.ki || {})[k])) + "</i><span>" + esc(PMAP[k].name) + "</span></a>"; }).join("") + "</div>";
  }
  /* Kategori kısa yolları (yalnızca ana sayfa akışında): yuvarlak fotoğraflı, yana kayan sıra. Fotoğraf o kategorinin
     Dipbu'daki en iyi indiriminden; dokununca kategorinin bütün ürünleri açılır. İlk sırada "Sırayla keşfet". */
  const ILK_KAT = (window.DIPBU_ILK || {}).kat || null;   // küçük listeyle açıldıysa sıra tam listeden hazır gelir, sonradan oynamaz
  let KDK = null;   // "Sırayla keşfet" fotoğrafı: tam liste gelince değişmez
  let KKAT = { f: null, m: {} };   // cinsiyet → kategori sırası (dip listesi değişince yeniden)
  function kisayolKatlar(k) {
    if (ILK_KAT && ILK_KAT[k]) return ILK_KAT[k];
    const f = findsRaw(); if (KKAT.f !== f) KKAT = { f, m: {} }; if (KKAT.m[k]) return KKAT.m[k];
    const say = {}, img = {};
    f.forEach(x => { if (evMi(x) || !kimeUyar(x, k)) return; say[x.p] = (say[x.p] || 0) + 1; if (!img[x.p] && x.img) img[x.p] = x.img; });
    return (KKAT.m[k] = { keys: Object.keys(say).filter(p => PMAP[p]).sort((a, b) => say[b] - say[a]), img });
  }
  function katKisayol(F) {
    const { keys, img } = kisayolKatlar(F.k);
    if (keys.length < 4) return "";
    const dk = deckList(), foto = u => u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
    return '<div class="kbub" aria-label="Kategoriler">' +
      (dk.length ? '<a class="kb kdk" href="#/kaydir"><i>' + foto(KDK || (KDK = (dk.find(x => x.img) || {}).img)) + '<em aria-hidden="true">' + I.heart + "</em></i><span>Sırayla keşfet</span></a>" : "") +
      keys.map(k => { const g = katGorsel(k, 1);   // kategori görseli (ürün fotoğrafı değil); yoksa ürün fotoğrafı
        return '<a class="kb" href="#/urun/' + k + "?k=" + F.k + '"><i' + (g ? ' class="kg"' : "") + ">" + (g ? '<img src="' + g + '" alt="" loading="lazy" decoding="async">' : foto(img[k])) + "</i><span>" + esc(PMAP[k].name) + "</span></a>"; }).join("") + "</div>";   // cinsiyet adreste (v167)
  }

  /* Kategori sayfasındaki kategori satırı (v167): ana sayfadaki satırın aynısı ("Sırayla keşfet" yok), seçili cinsiyetin
     kategorileri aynı sırayla; seçili kategori "Sırayla keşfet" halkasıyla işaretli. Başka kategoriye dokununca sayfa yerinde
     değişir (data-kgec: geçmişe kayıt eklenmez), cinsiyet adreste kalır, diğer süzgeçler o kategoriye ait olduğu için bırakılır.
     Ev kategorilerinde Dipbu Home kategorileri. */
  function katSatiri(F, cat) {
    const ev = EVK.has(cat), KI = ev ? katIndex() : null;
    let keys, img = {};
    if (ev) { const say = {}; Object.values(KI.m || {}).forEach(o => Object.keys(o).forEach(k => { if (EVK.has(k)) say[k] = (say[k] || 0) + o[k]; })); keys = [...EVK].filter(k => say[k] > 0); img = KI.ki || {}; }
    else ({ keys, img } = kisayolKatlar(F.k));
    if (!keys.includes(cat)) keys = [cat].concat(keys);
    if (keys.length < 2) return "";
    const foto = u => u ? '<img src="' + esc(ev ? kucukGorsel(u) : u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
    return '<div class="kbub kbk" aria-label="Kategoriler">' + keys.map(k => { const g = katGorsel(k, 1), ic = "<i" + (g ? ' class="kg"' : "") + ">" + (g ? '<img src="' + g + '" alt="" loading="lazy" decoding="async">' : foto(img[k])) + "</i><span>" + esc(PMAP[k].name) + "</span>";
      return k === cat ? '<span class="kb on" aria-current="page">' + ic + "</span>" : '<a class="kb" href="#/urun/' + k + (ev ? "" : "?k=" + F.k) + '" data-kgec>' + ic + "</a>"; }).join("") + "</div>";
  }

  /* Süzülmüş ya da aranmış ana sayfada ve Dipbu Home'da kategori satırı (küçük boy): dokununca süzgeçler ve arama durur, yalnız
     kategori değişir; seçiliye dokununca kategori kalkar. Aranan sözcük kategorinin kendisiyse ("nike mont") o kategori seçili
     görünür, başkasına geçince yalnız o sözcük aramadan çıkar. Seçimlere uyan ürünü olmayan kategori yazılmaz. */
  function qKatsiz(q, kat) {
    const w = q.trim().split(/\s+/);
    for (const boy of [1, 2, 3]) for (let i = w.length - boy; i >= 0; i--) {
      if (qParse(w.slice(i, i + boy).join(" ")).kat !== kat) continue;
      const y = w.slice(0, i).concat(w.slice(i + boy)).join(" "); if (!qParse(y).kat) return y;
    }
    return null;
  }
  /* Sonucun tamamı tek kategorideyse ("bikini": hepsi iç giyim) aranan sözcük o kategoridedir: kategori seçili görünür, başkasına geçince
     ürünü anlatan sözcük aramadan çıkar; marka, renk, beden, fiyat ve cinsiyet kalır ("mavi bikini" → "mavi", "nike air max" → "nike"). */
  function qUrunsuz(q, l) {
    const soz = new Set(qParse(q).words), markalar = new Set(l.map(x => x.b + " " + BRANDS[x.s].name)), marka = new Set([...markalar].flatMap(b => norm(b).split(/[^a-z0-9]+/)));
    return String(q || "").trim().split(/\s+/).filter(t => { const w = norm(t).replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""); return !soz.has(w) || marka.has(w) || qRenkIdx(w) >= 0; }).join(" ");
  }
  function katSuzSatiri(F) {
    const once = FCTX, qs = QSON, ev = kapsamEv(F);
    try {
      FCTX = Object.assign({}, FCTX, ev ? { base: "#/ev", bolum: "ev" } : {});
      const Q = qParse(F.q), q2 = Q.kat ? (qk => qk === null ? qUrunsuz(F.q, []) : qk)(qKatsiz(F.q, Q.kat)) : F.q, KI = ev ? katIndex() : null;
      let G = Object.assign({}, F, { q: q2, u: [], t: "", n: 0 }), secili = F.u.length ? F.u : Q.kat ? [Q.kat] : [];
      let l = fApply(G, "u"); const bekle = FCTX.yukleniyor || (FCTX.dizin && !Array.isArray(SUZ)); let c = bekle ? {} : cntM(l, x => [x.p]);
      const tek = Object.keys(c), kalan = tek.length === 1 && secili.every(k => k === tek[0]) ? qUrunsuz(q2, l) : q2;
      if (kalan !== q2) { secili = tek; G = Object.assign({}, G, { q: kalan }); l = fApply(G, "u"); c = cntM(l, x => [x.p]); }
      let keys, img;
      if (ev) { keys = [...EVK]; img = KI.ki || {}; } else ({ keys, img } = kisayolKatlar(F.k));
      keys = secili.filter(k => PMAP[k] && !keys.includes(k)).concat(keys);
      keys = keys.filter(k => bekle || c[k] || secili.includes(k)); if (keys.length < 2) return "";
      const foto = u => u ? '<img src="' + esc(ev ? kucukGorsel(u) : u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
      return '<div class="kbub kbk kbs" aria-label="Kategoriler">' + keys.map(k => { const g = katGorsel(k, 1), on = secili.includes(k);
        return '<a class="kb' + (on ? " on" : "") + '" href="' + findsLink(G, { u: on ? secili.filter(x => x !== k) : [k] }) + '"' + (on ? ' aria-current="true"' : "") + "><i" + (g ? ' class="kg"' : "") + ">" +
          (g ? '<img src="' + g + '" alt="" loading="lazy" decoding="async">' : foto(img[k])) + "</i><span>" + esc(PMAP[k].name) + "</span></a>"; }).join("") + "</div>";
    } finally { FCTX = once; QSON = qs; }
  }

  /* ===== Sırayla keşfet: ürünler önerilen sırada tek tek gelir. Sağa: favori, sola: geç, aşağı: sepet. Bakılan ürün yeniden gelmez. ===== */
  // "Sırayla keşfet" destesi: sıra oturumda bir kez kurulur (her liste çiziminde 6 bin ürünü yeniden sıralamak gereksizdi)
  let DECK = { k: "", l: [] };
  function deckList() {
    const f = finds().filter(x => !evMi(x)), k = TOHUM + "|" + gender + "|" + f.length;   // "Sırayla keşfet" moda ürünleri (ev ürünleri Dipbu Home'da)
    if (DECK.k !== k) DECK = { k, l: reco(f) };
    return DECK.l.filter(x => !swiped.has(x.id));
  }
  function deckMark(id) { swiped.add(id); findsRaw(); save("ir-swiped", [...swiped].filter(k => FBYID[k])); }
  function deckCard(x, top) {
    return '<article class="dk' + (top ? " top" : "") + '" data-id="' + x.id + '"' + (top ? ' tabindex="0" aria-label="' + esc(x.b + " " + x.n) + '"' : ' aria-hidden="true"') + '><div class="dk-im">' + logoOpen(x.s, " lg") + "</span>" +
      (x.img ? '<img src="' + esc(x.img) + '" alt="" draggable="false" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
      (x.pct > 0 ? '<span class="pct fig">' + fig("%" + x.pct) + "</span>" : "") +
      '<span class="dk-st like">Beğendim</span><span class="dk-st pass">Geç</span><span class="dk-st cart">Sepete</span></div>' +
      '<div class="dk-b">' + rozetler(x) + '<span class="pb"><span class="nm">' + esc(x.b) + "</span>" + viaTxt(x) + '</span><span class="pn">' + esc(x.n) + "</span>" +
      (x.eff < x.now
        ? '<span class="p-price">' + ((x.ref || x.old) > x.now ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + '<span class="pl">' + tlx(x.now) + '</span> <span class="pbk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></span></span>"
        : '<span class="p-price">' + ((x.ref || x.old) > x.eff ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + "<b>" + tlx(x.eff) + "</b></span>") + szRow(x, null, true) + "</div></article>";
  }
  function scrDeck() {
    const l = deckList(), all = finds().length;
    if (!l.length) return { noTab: true, html: appbarBack("Sırayla keşfet", "#/") + '<div class="empty"><h2>' + (all ? "Hepsine baktın" : "Bugün listelenecek ürün yok") + "</h2><p>" +
      (all ? "Bugünkü " + all.toLocaleString("tr-TR") + " ürünün tamamını gördün." : "") + "</p>" +
      (all ? '<button class="btn" data-deck-reset>Baştan başla</button>' : "") + '<a class="btn line" href="#/" style="margin-top:10px">Listeye dön</a></div>' };
    return { noTab: true, html: appbarBack("Sırayla keşfet", "#/", '<a class="icon-btn cart-btn" href="#/sepet" aria-label="Sepetim">' + I.bag + (sepetSay() ? '<i class="cart-n">' + sepetSay() + "</i>" : "") + "</a>") +
      '<div class="deck-wrap"><div class="deck" id="deck">' + (l[1] ? deckCard(l[1], false) : "") + deckCard(l[0], true) + "</div>" +
      '<p class="deck-hint">Ayrıntı için karta dokun</p>' +
      '<div class="deck-act"><button class="dbtn" data-deck="pass" aria-label="Geç">' + I.x + '<span>Geç</span></button>' +
        '<button class="dbtn cart" data-deck="cart" aria-label="Sepete at">' + I.bag + '<span>Sepete at</span></button>' +
        '<button class="dbtn like" data-deck="like" aria-label="Beğen">' + I.heart + "<span>Beğen</span></button></div></div>",
      after: deckBind };
  }
  // Kartı sürükleme: yön eşikleri aşılınca karar verilir; küçük hareket dokunma sayılır ve ürün detayı açılır
  function deckDo(act, card) {
    card = card || document.querySelector("#deck .dk.top"); if (!card || card.dataset.busy) return;
    const x = FBYID[card.dataset.id]; if (!x) return;
    const fly = t => { card.dataset.busy = "1"; card.style.transition = "transform .22s ease-in, opacity .22s"; card.style.transform = t; card.style.opacity = "0"; setTimeout(() => render({ scroll: 0 }), 200); };
    if (act === "cart") {
      const sizes = x.sz || [];
      if (sizes.length > 1) { card.style.transition = "transform .18s"; card.style.transform = ""; card.className = "dk top"; cartSheet(x); return; }   // beden seçilince eklenir ve sıradaki ürüne geçilir
      cartPut(x.u, sizes[0] || ""); deckMark(x.id); toast("Sepete eklendi" + (sizes[0] ? ", beden " + sizes[0] : "")); fly("translateY(110vh)"); return;
    }
    if (act === "like") { if (!likes.has(x.u)) { likes.add(x.u); save("ir-like", [...likes]); likeP[x.u] = x.eff; save("ir-likep", likeP); tasteAdd(x, 3); katNot(x, true); pushSync(); track("like_product", { product: x.u, via: "deck" }); } deckMark(x.id); fly("translate(130vw,-4vh) rotate(18deg)"); return; }
    tasteAdd(x, -0.5);   // geçilen ürün: o kategori ve markaya ilgi biraz azalır
    deckMark(x.id); fly("translate(-130vw,-4vh) rotate(-18deg)");
  }
  function deckBind() {
    const card = document.querySelector("#deck .dk.top"); if (!card) return;
    let sx = 0, sy = 0, dx = 0, dy = 0, on = false;
    const dir = () => (dy > 70 && dy > Math.abs(dx) * 1.1) ? "cart" : dx > 60 ? "like" : dx < -60 ? "pass" : "";
    card.addEventListener("pointerdown", e => { if (card.dataset.busy || (e.button && e.pointerType === "mouse")) return; on = true; sx = e.clientX; sy = e.clientY; dx = dy = 0; card.style.transition = "none"; try { card.setPointerCapture(e.pointerId); } catch (er) {} });
    card.addEventListener("pointermove", e => { if (!on) return; dx = e.clientX - sx; dy = e.clientY - sy; card.style.transform = "translate(" + dx + "px," + dy + "px) rotate(" + (dx / 22) + "deg)"; card.className = "dk top " + dir(); });
    const end = e => { if (!on) return; on = false; const d = dir(), moved = Math.abs(dx) + Math.abs(dy);
      if (d) { deckDo(d, card); return; }
      card.style.transition = "transform .18s"; card.style.transform = ""; card.className = "dk top";
      if (moved < 8 && e.type === "pointerup") go(itemHref(FBYID[card.dataset.id])); };
    card.addEventListener("pointerup", end); card.addEventListener("pointercancel", end);
  }

  function footerLinks() {
    return '<div class="foot-brand"><img src="/assets/logo.svg" alt="Dipbu" width="54" height="24"><span>Dipbu\'da buldum.</span></div><nav class="foot-social" aria-label="Sosyal medya"><a href="https://www.instagram.com/dipbu.app/" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@dipbu.app" target="_blank" rel="noopener">TikTok</a><a href="https://x.com/dipbuapp" target="_blank" rel="noopener">X</a><a href="https://www.facebook.com/profile.php?id=61597221013801" target="_blank" rel="noopener">Facebook</a></nav><nav class="foot-links" aria-label="Site bilgileri"><a href="#/hakkinda">Hakkımızda</a><a href="#/gizlilik">Gizlilik</a><a href="#/kosullar">Kullanım koşulları</a><a href="#/iletisim">İletişim</a></nav>';
  }

  /* ================= Ekranlar ================= */

  // --- Karşılama: 2 adım, ikisinde de "Geç" ---
  function scrWelcome(step) {
    if (step === 2) {
      tmpPerks = tmpPerks || new Set(userPerks);
      const n = tmpPerks.size;
      return { noTab: true, noBar: true, html:
        '<div class="onb"><div class="onb-top"><button class="icon-btn" data-step="1" aria-label="Geri">' + I.back + '</button><div class="dots" aria-label="Adım 2 / 2"><i></i><i class="on"></i></div><button class="skip" data-finish="skip">Geç</button></div>' +
        '<div class="onb-body"><div class="onb-hero" style="padding-top:0"><h1>Kartın ya da üyeliğin var mı?</h1><p>Onlara özel indirimleri de gösterelim.</p></div>' +
        '<div style="margin-top:22px">' + perkChips(tmpPerks, "data-tperk", false) + "</div></div>" +
        '<div class="onb-foot"><button class="btn block accent" data-finish="save" id="finish-btn">' + (n ? "Bitir (" + n + " seçili)" : "Seçmeden devam et") + "</button><small>Kart numarası istemiyoruz. Seçimlerin bu cihazda kalır.</small></div></div>" };
    }
    return { noTab: true, noBar: true, html:
      '<div class="onb"><div class="onb-top"><div class="dots" aria-label="Adım 1 / 2"><i class="on"></i><i></i></div><button class="skip" data-finish="skip">Geç</button></div>' +
      '<div class="onb-body"><div class="onb-hero"><img class="bm" src="/assets/favicon.svg" alt="" width="64" height="64"><h1>Dipbu\'da buldum.</h1><p>Markaların indirimdeki ürünleri tek yerde.</p></div>' +
      '<ul class="onb-points"><li><span>' + I.grid + '</span>Bütün mağazalar tek listede</li><li><span>' + I.bell + '</span>Favorinin fiyatı düşünce haber al</li><li><span>' + I.spark + '</span>Kombinini mankende gör</li></ul>' +
      '<div class="onb-q">Kimin için bakıyorsun?</div><div class="options">' +
      GENDERS.map(([k, l]) => '<button class="opt' + (gender === k && onboarded ? " on" : "") + '" data-onb-gender="' + k + '">' + l + "</button>").join("") +
      "</div></div></div>" };
  }

  // --- Keşfet ---
  const dataAge = () => window.DATA_UPDATED ? Math.round((today0() - parseDay(window.DATA_UPDATED)) / 864e5) : 0;
  const freshText = () => { const a = dataAge(); return a <= 0 ? "bugün güncellendi" : a === 1 ? "dün güncellendi" : a + " gün önce güncellendi"; };
  // Raflarda mağaza çeşitliliği: her mağazanın en iyileri sırayla alınır (tek mağaza rafı doldurmaz)
  const mixBy = (l, n) => { const by = {}, order = [], out = []; l.forEach(x => { if (!by[x.s]) { by[x.s] = []; order.push(x.s); } by[x.s].push(x); });
    for (let i = 0; out.length < n && order.some(s => by[s][i]); i++) order.forEach(s => { if (by[s][i] && out.length < n) out.push(by[s][i]); });
    return out; };
  // Mağaza sayısı tek kaynaktan (data/products.js → MAGAZALAR; yoksa ürünü olan mağazalar): bütün "N mağaza" metinleri bunu kullanır
  const magazaSayisi = () => (window.MAGAZALAR || []).filter(k => BRANDS[k]).length || prodStores().length;
  const prodStores = () => {
    const c = {}; finds().forEach(x => { c[x.s] = (c[x.s] || 0) + 1; });
    Object.keys((katIndex().m || {})).forEach(k => { if (BRANDS[k] && !c[k]) c[k] = 0; });   // dip fiyatı olmayan ama ürün listesi olan mağaza da burada
    return Object.keys(c).sort((a, b) => (c[b] - c[a]) || katTotal(b) - katTotal(a)).map(k => [k, c[k]]);
  };
  // --- Kategoriler (gruplu) ---
  /* ===== Kategoriler sekmesi =====
     Kimin için sekmeleri ve kategori satırları (fotoğraf, ad). Satıra dokununca kategorinin bütün ürünleri açılır;
     orada Tür (Sneaker, Topuklu…), Beden, Marka… ile daraltılır. Sayı yazılmaz: kategorinin sayısı açılan listede kesin yazar. */
  const kimSekmeGlobal = () => '<nav class="ltabs" aria-label="Kimin için">' + WHO.map(w => '<button class="lt' + (gender === w[0] ? " on" : "") + '" data-set-gender="' + w[0] + '" aria-pressed="' + (gender === w[0]) + '">' + w[1] + "</button>").join("") + "</nav>";
  /* Kategori karoları: her kategorinin kendi fotoğrafı (assets/kat/, aynı ışık ve zemin dilinde, yazısız ve logosuz;
     ürün fotoğrafı değil). Mobilde iki sütunlu dönüşümlü düzen (uzun karo bir solda bir sağda), geniş ekranda dört sütun. */
  const KAT_GORSEL = new Set(["mont", "triko", "sweat", "tisort", "gomlek", "bluz", "pantolon", "elbise", "ceket", "takim", "altust", "tesettur", "ayakkabi", "bot", "canta", "icgiyim", "corap", "pijama", "spor", "malzeme", "taki", "aksesuar", "kozmetik", "evyatak", "evbanyo", "evsofra", "evmutfak", "evtekstil", "evdekor"]);
  const katGorsel = (k, kucuk) => KAT_GORSEL.has(k) ? "/assets/kat/" + (kucuk ? "k/" : "") + k + ".webp?v=1" : "";
  // Görselde ürünün durduğu yer: dar ya da uzun karoda kırpılırken ürün ortada kalsın (tools/gorsel ile aynı noktalar)
  const KAT_ODAK = {mont:"30% 52%",triko:"57% 58%",sweat:"60% 55%",tisort:"54% 48%",gomlek:"52% 45%",bluz:"55% 45%",pantolon:"68% 42%",elbise:"41% 47%",ceket:"50% 47%",takim:"56% 50%",altust:"56% 55%",tesettur:"62% 52%",ayakkabi:"62% 58%",bot:"55% 55%",canta:"68% 50%",icgiyim:"62% 48%",corap:"55% 62%",pijama:"58% 58%",spor:"55% 60%",malzeme:"62% 58%",taki:"50% 57%",aksesuar:"47% 52%",kozmetik:"47% 60%",evyatak:"58% 55%",evbanyo:"58% 60%",evsofra:"62% 62%",evmutfak:"62% 60%",evtekstil:"62% 58%",evdekor:"64% 58%"};
  function katKarolar(keys) {
    return '<div class="kt-izgara">' + keys.map((k, i) => {
      const c = i % 6, sinif = c === 0 ? " uzun" : c === 3 ? " uzun sag" : c === 4 || c === 5 ? " sol" : "", g = katGorsel(k);
      return '<a class="kt' + sinif + '" href="#/urun/' + k + '">' + (g ? '<img src="' + g + '" alt="" loading="lazy" decoding="async"' + (KAT_ODAK[k] ? ' style="object-position:' + KAT_ODAK[k] + '"' : "") + ">" : "") +
        '<span class="kt-ust"><span class="kt-ad">' + esc(PMAP[k].name) + '</span><span class="kt-ok" aria-hidden="true">' + I.ok + "</span></span></a>";
    }).join("") + "</div>";
  }
  function scrCategories() {
    const say = {}, img = {};
    findsRaw().forEach(x => { if (!kimeUyar(x, gender)) return; say[x.p] = (say[x.p] || 0) + 1; if (!img[x.p] && x.img) img[x.p] = x.img; });
    // Kategori sırası: o cinsiyette Dipbu'daki indirim sayısı; "Hepsi"de katalogda olup dip listesinde olmayanlar da (sonda)
    const kat = {}; Object.values(katIndex().m || {}).forEach(o => Object.keys(o).forEach(k => { if (PMAP[k]) kat[k] = (kat[k] || 0) + o[k]; }));
    const keys = Object.keys(Object.assign({}, gender === "all" ? kat : {}, say)).filter(k => PMAP[k] && !EVK.has(k)).sort((a, b) => (say[b] || 0) - (say[a] || 0) || (kat[b] || 0) - (kat[a] || 0));
    const foto = u => u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
    // Dipbu Home: ev kategorileri ayrı bölümde (cinsiyetten bağımsız)
    const KI = katIndex().ki || {}, evKeys = [...EVK].filter(k => kat[k] > 0);
    const evBolum = evKeys.length ? '<section class="section kt-bolum"><div class="kt-bas"><h2>Dipbu Home</h2><a class="kt-hep" href="#/ev">Bütün ev ürünleri' + I.chev + "</a></div>" + katKarolar(evKeys) + "</section>" : "";
    return { tab: "kategoriler", html: appbarRoot("Kategoriler") + catSeg("kat") + kimSekmeGlobal() +
      (keys.length ? '<div class="kt-bas ust"><a class="kt-hep" href="#/">Bütün ürünler<small>En iyi indirimler önce</small>' + I.chev + "</a></div>" + katKarolar(keys)
        : empty("", "Bu seçimde ürün yok", "“Hepsi”ni seç.")) + evBolum };
  }
  function catSeg(on) {
    return '<div class="seg" role="tablist" aria-label="Göz at"><a class="seg-b' + (on === "kat" ? " on" : "") + '" role="tab" aria-selected="' + (on === "kat") + '" href="#/kategoriler">Kategoriler</a>' +
      '<a class="seg-b' + (on === "mar" ? " on" : "") + '" role="tab" aria-selected="' + (on === "mar") + '" href="#/markalar">Markalar</a>' +
      '<a class="seg-b' + (on === "mag" ? " on" : "") + '" role="tab" aria-selected="' + (on === "mag") + '" href="#/magazalar">Mağazalar</a></div>';
  }
  // --- Markalar: ürünlerin kendi markaları (Sporthink'teki Nike gibi) ---
  function pBrands() {
    const m = {};
    finds().forEach(x => { const k = bslug(x.b); if (!k) return; const e = m[k] || (m[k] = { k, n: 0, names: {}, st: new Set(), pct: 0 }); e.n++; e.names[x.b] = (e.names[x.b] || 0) + 1; e.st.add(x.s); e.pct = Math.max(e.pct, x.pct); });
    return Object.values(m).map(e => Object.assign(e, { name: Object.keys(e.names).sort((a, b) => e.names[b] - e.names[a] || (a === a.toUpperCase()) - (b === b.toUpperCase()))[0] }));
  }
  /* Bütün katalogdan markalar (süzgeç dizini): ürün sayısı model başına, marka sayfasındaki listeyle aynı sayılır.
     Dizin inmeden null döner (o arada liste dip listesindeki markalarla, sayısız gösterilir). */
  let PBT = { s: null, g: "", l: null };
  function pBrandsTam() {
    const r = suzRows(); if (!Array.isArray(r)) return null;
    if (PBT.s === r && PBT.g === gender) return PBT.l;
    const m = {};
    r.forEach(x => {
      if (!kimeUyar(x, gender)) return; const k = bslug(x.b); if (!k) return;
      const e = m[k] || (m[k] = { k, n: 0, names: {}, st: new Set(), pct: 0, md: new Set() });
      if (x.pct > e.pct) e.pct = x.pct;
      if (x.md) { const mk = x.s + "|" + x.md + "|" + x.p; if (e.md.has(mk)) return; e.md.add(mk); }
      e.n++; e.names[x.b] = (e.names[x.b] || 0) + 1; e.st.add(x.s);
    });
    const l = Object.values(m).map(e => Object.assign(e, { name: Object.keys(e.names).sort((a, b) => e.names[b] - e.names[a] || (a === a.toUpperCase()) - (b === b.toUpperCase()))[0] }));
    PBT = { s: r, g: gender, l }; return l;
  }
  /* Ürün markalarının logosu: markanın kendi sitesinin simgesi (Google simge servisi, mağaza logolarıyla aynı yol). Yalnızca
     sitesini bildiğimiz markalar; tahmin edilen adres yok (yanlış şirketin simgesi görünmesin). Simge gelmezse ürün fotoğrafı. */
  const MARKA_SITE = (() => { const m = {"Koton": "koton.com", "Marks & Spencer": "marksandspencer.com", "GAP": "gap.com", "PUMA": "puma.com", "Colin's": "colins.com.tr", "Dagi": "dagi.com.tr", "Nike": "nike.com", "GUESS": "guess.com", "adidas": "adidas.com", "Hotiç": "hotic.com.tr", "Madame Coco": "madamecoco.com", "Columbia": "columbia.com", "U.S. Polo Assn.": "uspoloassn.com", "Taç": "tac.com.tr", "Calvin Klein": "calvinklein.com", "DIESEL": "diesel.com", "Skechers": "skechers.com", "Linens": "linens.com.tr", "Hummel": "hummel.net", "Under Armour": "underarmour.com", "Tommy Hilfiger": "tommy.com", "Swarovski": "swarovski.com", "Levi's": "levi.com", "Fossil": "fossil.com", "Lumberjack": "lumberjack.com.tr", "Slazenger": "slazenger.com", "Michael Kors": "michaelkors.com", "Hatemoğlu": "hatemoglu.com", "G-Star Raw": "g-star.com", "The North Face": "thenorthface.com", "Jack&Jones": "jackjones.com", "Lacoste": "lacoste.com", "Kütahya Porselen": "kutahyaporselen.com.tr", "Sportive": "sportive.com.tr", "Daniel Wellington": "danielwellington.com", "Lee Cooper": "leecooper.com", "Casio": "casio.com", "BOSS": "hugoboss.com", "HUGO": "hugoboss.com", "Vans": "vans.com", "New Balance": "newbalance.com", "Emporio Armani": "armani.com", "Versace": "versace.com", "Tissot": "tissotwatches.com", "Salomon": "salomon.com", "Longines": "longines.com", "Seiko": "seikowatches.com", "ASICS": "asics.com", "Swatch": "swatch.com", "Timberland": "timberland.com", "Converse": "converse.com", "DKNY": "dkny.com", "Quiksilver": "quiksilver.com", "Rado": "rado.com", "HOKA": "hoka.com", "Citizen": "citizenwatch.com", "Esprit": "esprit.com", "GANT": "gant.com", "Nautica": "nautica.com", "Armani Exchange": "armaniexchange.com", "Philipp Plein": "plein.com", "Maurice Lacroix": "mauricelacroix.com", "Reebok": "reebok.com", "Frederique Constant": "frederiqueconstant.com", "Birkenstock": "birkenstock.com", "Helly Hansen": "hellyhansen.com", "Oris": "oris.ch", "Fred Perry": "fredperry.com", "Raymond Weil": "raymond-weil.com", "Hamilton": "hamiltonwatch.com", "TAG Heuer": "tagheuer.com", "Timex": "timex.com", "Crocs": "crocs.com", "Tory Burch": "toryburch.com", "Breitling": "breitling.com", "Junghans": "junghans.de", "Skagen": "skagen.com", "Wrangler": "wrangler.com", "UGG": "ugg.com", "FILA": "fila.com", "Polo Ralph Lauren": "ralphlauren.com", "Lee": "lee.com", "Dockers": "dockers.com", "Eastpak": "eastpak.com", "Ferragamo": "ferragamo.com", "Palm Angels": "palmangels.com", "Joma": "joma-sport.com", "Just Cavalli": "justcavalli.com", "Cerruti 1881": "cerruti.com", "GC": "gcwatches.com", "Arena": "arenasport.com", "Ayakkabı Dünyası": "ayakkabidunyasi.com.tr", "JeansLab": "jeanslab.com.tr"}; const o = {}; Object.keys(m).forEach(n => { o[bslug(n)] = m[n]; }); return o; })();
  const markaLogo = (k, yedek, ad) => MARKA_SITE[k] && SITE.logos !== false
    ? '<img class="br-logo" src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(MARKA_SITE[k]) + '&amp;sz=128" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-yedek="' + esc(yedek || "") + '" data-ad="' + esc(ad.slice(0, 2).toLocaleUpperCase("tr")) + '">'
    : yedek ? '<img src="' + esc(yedek) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "<i>" + esc(ad.slice(0, 2).toLocaleUpperCase("tr")) + "</i>";
  // Simge çok küçük gelirse (sitenin simgesi yok) ürün fotoğrafına ya da baş harflere dönülür
  document.addEventListener("load", e => { const t = e.target; if (!t.classList || !t.classList.contains("br-logo")) return;
    if (t.naturalWidth < 32) brLogoYedek(t); else t.parentNode.classList.add("logo-var"); }, true);
  const brLogoYedek = t => { const y = t.dataset.yedek; if (y) { t.className = ""; t.removeAttribute("data-yedek"); t.src = y; } else t.outerHTML = "<i>" + esc(t.dataset.ad || "") + "</i>"; };
  document.addEventListener("error", e => { const t = e.target; if (t && t.classList && t.classList.contains("br-logo")) brLogoYedek(t); }, true);
  function scrPBrands() {
    const tam = pBrandsTam(), l = (tam || pBrands()).slice().sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "tr"));
    const brIMG = {}; findsRaw().forEach(x => { const k = bslug(x.b); if (x.img && !brIMG[k]) brIMG[k] = x.img; });
    const brMag = {}; Object.keys(BRANDS).forEach(s2 => { brMag[bslug(BRANDS[s2].name)] = s2; });   // mağazası olan marka (GAP, COLIN'S…): mağazalar listesindeki logo
    return { tab: "kategoriler", html: appbarRoot("Kategoriler") + catSeg("mar") + kimSekmeGlobal() +
      '<div class="pad" style="margin:12px 0 6px"><label class="search-field">' + I.search + '<span class="sr">Marka ara</span><input type="search" spellcheck="false" id="brand-filter" placeholder="Marka ara (' + l.length + ' marka)" autocomplete="off"></label></div>' +
      (l.length ? '<div class="list pbr" id="brand-list">' + l.map(e => '<a class="store" data-name="' + esc(norm(e.name)) + '" href="#/indirim/' + e.k + '">' +
          '<span class="brim">' + (brMag[e.k] ? logoOpen(brMag[e.k]) + "</span>" : markaLogo(e.k, brIMG[e.k], e.name)) + "</span>" +
          '<span class="s-main"><span class="s-nm">' + esc(e.name) + '</span><br><span class="s-sub">' + (tam ? "<b>" + e.n.toLocaleString("tr-TR") + "</b> ürün" + (e.pct ? ", " + yuzdeYe(e.pct) + " varan indirim" : "") + " · " : "") +
          [...e.st].map(s2 => esc(BRANDS[s2].name)).join(", ") + "</span></span>" + I.chev + "</a>").join("") + '<p class="count" id="brand-empty" hidden>Bu adla marka yok.</p></div>'
        : empty("", "Bu seçimde marka yok", "“Hepsi”ni seç.")) +
      (tam ? "" : '<p class="count">Ürün sayıları yükleniyor…</p>') };
  }
  // Marka sayfası: o markanın bütün mağazalardaki bütün ürünleri (Sporthink ve Sportive'deki Nike birlikte)
  function scrPBrand(k, cat, params) {
    if (cat && !PMAP[cat]) return scrNotFound();
    const e = (pBrandsTam() || pBrands()).find(x => x.k === k);
    const ad = e ? e.name : String(k).replace(/-/g, " ").replace(/(^| )\S/g, c => c.toLocaleUpperCase("tr"));
    FCTX = { base: "#/indirim/" + k + (cat ? "/" + cat : ""), store: "", cat: cat || "", br: k };
    const F = fNorm(params), L = listing(params);
    return { tab: "kategoriler", title: ad + (cat ? " " + PMAP[cat].name.toLocaleLowerCase("tr-TR") : "") + " indirimleri", html: appbarFind(ad + " içinde ara", L.v.q, cat ? "#/indirim/" + k : "#/markalar") +
      '<div class="lhead"><h1>' + esc(ad) + (cat ? " · " + esc(PMAP[cat].name) : "") + "</h1></div>" + kimSekme(F) + L.html };
  }

  // --- Kategori sayfası: bütün mağazaların o kategorideki bütün ürünleri; Dipbu'nun ölçtükleri önce ---
  function scrProduct(k, params) {
    const p = PMAP[k]; if (!p) return scrNotFound();
    FCTX = { base: "#/urun/" + k, store: "", cat: k, br: "" };
    const F = fNorm(params), L = listing(params);
    const camps = specificFor(k).sort(byEnd);
    // Büyük başlık yerine kategori satırı (v167); başlık ekran okuyucu için kalır, sayfa başlığı ve arama kutusu da adı taşır
    return { tab: "kategoriler", html: appbarFind(p.name + " içinde ara", L.v.q, "#/kategoriler") +
      '<h1 class="sr">' + esc(p.name) + "</h1>" + kimSekme(F) + katSatiri(F, k) + L.html +
      campNote(esc(p.name) + " kampanyası olan mağazalar", camps, null, false) };
  }

  // --- Mağazalar ---
  function storeRow(k) {
    const live = liveFor(k), soon = ITEMS.filter(c => c.brand === k && c.st.kind === "soon");
    const maxPct = live.reduce((m, c) => Math.max(m, c.pct || 0), 0);
    const anyLive = ITEMS.some(c => c.brand === k && isLive(c) && perkOK(c));
    const nn = newIn(live);
    const sub = live.length ? "<b>" + live.length + "</b> kampanya" + (maxPct ? ", " + yuzdeYe(maxPct) + " kadar" : "")
      : soon.length ? "İndirim başlıyor: " + fDay(soon[0].st.startDate)
      : anyLive && gender !== "all" ? GENDER_LABEL[gender] + " için kampanya yok" : "Şu an kampanya yok";
    return '<div class="store" data-name="' + esc(norm(BRANDS[k].name)) + '"><a href="#/marka/' + k + '" style="display:contents">' + logoOpen(k, "") + '</span><span class="s-main"><span class="s-nm">' + esc(BRANDS[k].name) +
      (nn ? ' <span class="tag new">' + nn + " yeni</span>" : "") + '</span><br><span class="s-sub">' + sub + "</span></span></a>" +
      '<button class="star-btn' + (favs.has(k) ? " on" : "") + '" data-fav="' + k + '" aria-pressed="' + favs.has(k) + '" aria-label="' + esc(BRANDS[k].name) + ' favori">' + I.star + "</button></div>";
  }
  const hasDeal = k => liveFor(k).length > 0 || ITEMS.some(c => c.brand === k && c.st.kind === "soon");
  /* Mağazalar sekmesi: Dipbu'daki bütün mağazalar kart kart. Her kartta yalnızca bizde ölçülen ya da mağazanın kendi
     yazdığı bilgi: indirimli ürün sayısı ve en yüksek indirim (Dipbu listesinden), toplam ürün (katalogdan),
     ücretsiz kargo eşiği (mağazanın kendi sayfasından; yazmıyorsa hiç gösterilmez). */
  const kargoKisa = k => { const g = kargoKural(k); if (!g || g.eski) return ""; if (g.all) return "Kargo her siparişte ücretsiz"; return g.free ? tl(g.free) + (g.ust ? " üzeri" : " ve üzeri") + " kargo ücretsiz" : ""; };
  /* İndirimli ürün sayısı: Dipbu listesi mağaza başına üst sınırla kesilir (tools/feed/run.js CAP_STORE 900, CAP_CAT, CAP_ONAYLI);
     kesilen mağazanın gerçek sayısı window.INDIRIMLI'de (feed yenilemesi yazar), diğerlerinde listedeki sayı gerçektir.
     Bu bilgiyi taşımayan eski veride gerçek sayı bilinmez: sayı yazılmaz (null). */
  const indSay = (k, n) => { const IND = window.INDIRIMLI; return !n ? 0 : !IND ? null : IND[k] > 0 ? IND[k] : n >= 900 ? null : n; };
  // Mağaza satırı (Mağazalar sekmesi ve Favoriler > Mağazalar aynı satırı gösterir). Sakin liste: tek renk ailesi, marka rengi yalnızca logoda; bilgi iki kısa satırda
  function magazaSatiri() {
    const maxP = {}, adet = {};
    finds().forEach(x => { maxP[x.s] = Math.max(maxP[x.s] || 0, x.pct); adet[x.s] = (adet[x.s] || 0) + 1; });
    return k => {
      const b = BRANDS[k], top = katTotal(k), kg = kargoKisa(k), say = indSay(k, adet[k]);
      const ust = say ? '<b>' + say.toLocaleString("tr-TR") + "</b> indirimli" + (maxP[k] ? " · " + yuzdeYe(maxP[k]) + " kadar" : "")
        : say === null ? (maxP[k] ? "En çok %" + maxP[k] + " indirim" : "İndirimli ürün var") : "Şu an indirimli ürün yok";
      const alt = [top ? top.toLocaleString("tr-TR") + " ürün" : "", kg.replace(/ kargo ücretsiz$/, " kargo bedava")].filter(Boolean).join(" · ");
      return '<li class="mrow"><a href="#/marka/' + k + '">' + logoOpen(k, " mr-logo") + "</span>" +
        '<span class="mr-tx"><span class="mr-nm">' + esc(b.name) + '</span><span class="mr-a">' + ust + "</span>" +
        (alt ? '<span class="mr-b">' + esc(alt) + "</span>" : "") + "</span></a>" +
        '<button class="star-btn mr-star' + (favs.has(k) ? " on" : "") + '" data-fav="' + k + '" aria-pressed="' + favs.has(k) + '" aria-label="' + esc(b.name) + ' favori">' + I.star + "</button></li>";
    };
  }
  function scrStores() {
    const ps = prodStores(), urun = ps.reduce((n, e) => n + katTotal(e[0]), 0);
    const dipL = ps.map(e => indSay(e[0], e[1])), dip = dipL.includes(null) ? null : dipL.reduce((a, b) => a + b, 0);
    return { tab: "kategoriler", html: appbarRoot("Kategoriler") + catSeg("mag") +
      '<p class="mc-ozet">' + [magazaSayisi() + " mağaza", window.KATINDEX ? urun.toLocaleString("tr-TR") + " ürün" : "", dip !== null ? dip.toLocaleString("tr-TR") + " indirimli" : ""].filter(Boolean).join(" · ") + "</p>" +   // toplam ürün dizin gelince yazılır (0 görünmesin)
      '<ul class="mlist">' + ps.map(e => e[0]).map(magazaSatiri()).join("") + "</ul>" };
  }


  // --- Mağaza detayı ---
  // Mağazanın kendi indirimli ürünler sayfası (varsa). Cinsiyete göre ayrılmışsa seçili cinsiyetinki.
  function saleUrl(k) {
    const v = BRANDS[k] && BRANDS[k].sale;
    if (!v) return "";
    return typeof v === "string" ? v : (gender !== "all" && v[gender]) || "";
  }
  /* Mağazanın tüm ürünleri: katalog dosyasından, kategori kategori. Dipbu listesinden ayrıdır;
     burada indirimsiz ürünler de vardır (sepette kargo/kampanya eşiğine ulaşmak için). */
  // Mağaza sayfası: mağazanın stoktaki bütün ürünleri (aynı liste ve süzgeçler), kampanyaları listenin üstünde kapalı
  // Mağazadan kombin: giysi tarafında hem üst hem alt (ya da elbise) yeterince ürün varsa
  function kombinOlur(k) {
    const m = (katIndex().m || {})[k]; if (!m || (BRANDS[k] && BRANDS[k].kind === "ev")) return false;
    const n = l => l.reduce((t, c) => t + (m[c] || 0), 0);
    return n(["tisort", "gomlek", "bluz", "triko", "sweat"]) >= 20 && (n(["pantolon"]) >= 10 || n(["elbise"]) >= 10);
  }
  function scrBrand(k, params) {
    const b = BRANDS[k]; if (!b) return scrNotFound();
    FCTX = { base: "#/marka/" + k, store: k, cat: "", br: "" };
    const F = fNorm(params), L = listing(params);
    const camps = ITEMS.filter(c => c.brand === k && vis(c)).sort(byPct);
    const hidden = ITEMS.filter(c => c.brand === k && genOK(c) && !perkOK(c)).length;
    const kg = kargoKisa(k), top = katTotal(k);
    return { tab: "kategoriler", html: appbarFind(b.name + " içinde ara", L.v.q, "#/magazalar") +
      '<div class="store-head">' + logoOpen(k, " lg") + '</span><div class="sh-m"><div class="h-nm">' + esc(b.name) + '</div><div class="h-sub">' +
        [top ? top.toLocaleString("tr-TR") + " ürün" : "", kg].filter(Boolean).join(" · ") + "</div></div>" +
        '<button class="icon-btn' + (favs.has(k) ? " on" : "") + '" data-fav="' + k + '" aria-pressed="' + favs.has(k) + '" aria-label="' + esc(b.name) + ' favorilere ekle">' + I.star + "</button></div>" +
      (kombinOlur(k) ? '<div class="mag-kombin"><button class="btn line block" data-magkombin="' + k + '">' + I.spark + "Bu mağazadan kombin oluştur</button></div>" : "") +
      campNote(esc(b.name) + " kampanyaları", camps, { noLogo: true }, false) +
      (hidden ? '<p class="note">Bu mağazanın ' + hidden + ' kart/üyelik kampanyası daha var. <a href="#/sana-ozel">Kartını seçersen</a> görünür.</p>' : "") +
      (b.kind === "ev" ? "" : kimSekme(F)) + magazaKat(F) + L.html +
      '<p class="note"><a href="' + esc(brandUrl(k)) + '" target="_blank" rel="' + relOut(b.aff) + '" data-out="' + k + '">' + esc(b.name) + " sitesine git</a></p>" };
  }

  // --- Sana özel ---
  // Kart ödülleri (sektör kampanyaları): yalnızca başlamış ve bitmemiş olanlar
  function dealsFor(k) {
    const t0 = today0();
    return CARD_DEALS.filter(d => d.perk === k && parseDay(d.start) <= t0 && parseDay(d.end) >= t0);
  }
  function cardDealBox(d) {
    const e = parseDay(d.end), left = Math.round((e - today0()) / 864e5);
    return '<div class="cdeal"><div class="cd-top"><span class="cd-tag">Kart ödülü, tüm mağazalarda</span><span class="cd-when' + (left <= 3 ? " hot" : "") + '">' +
      (left === 0 ? "Bugün bitiyor" : left + " gün kaldı, " + e.getDate() + " " + MONTHS[e.getMonth()]) + "</span></div>" +
      "<b>" + esc(d.title) + "</b><p>" + esc(d.rule) + "</p>" +
      "<ul><li>" + esc(d.where) + "</li><li>" + esc(d.join) + "</li></ul>" +
      '<p class="cd-note">' + esc(d.note) + '</p></div>';
  }
  function scrPerks(params) {
    const preview = params.goster && PERKS[params.goster] && !userPerks.has(params.goster) ? params.goster : null;
    const order = PERK_GROUPS.flatMap(g => g.items.map(i => i.k));
    const show = order.filter(k => userPerks.has(k) || k === preview);
    const sections = show.map(k => {
      const l = ITEMS.filter(c => isLive(c) && genOK(c) && (c.perk || []).includes(k)).sort((a, b) => (a.type === "taksit") - (b.type === "taksit") || byPct(a, b));
      const deals = dealsFor(k);
      return '<section class="section">' + secHead(esc(PERKS[k].name) + (PERKS[k].sub ? ' <span class="muted" style="font-size:15px;font-weight:600">' + esc(PERKS[k].sub) + "</span>" : ""), (l.length ? l.length + " mağaza kampanyası" : deals.length ? "" : "0 kampanya") + (deals.length ? (l.length ? " + " : "") + deals.length + " kart ödülü" : "") + (k === preview ? " (önizleme)" : "")) +
        (k === preview ? '<div class="pad" style="margin-bottom:10px"><button class="btn block accent" data-perk="' + k + '">Profilime ekle: ' + esc(PERKS[k].name) + "</button></div>" : "") +
        deals.map(cardDealBox).join("") +
        (l.length ? list(l) : deals.length ? '<p class="note" style="margin-top:10px">Bu karta özel mağaza kampanyası şu an yok.</p>'
          : empty("🕊️", "Şu an aktif kampanya yok", "")) + "</section>";
    }).join("");
    const editing = !userPerks.size || params.duzenle === "1";
    const summary = '<div class="sel-card"><div class="sel-top"><b>Seçtiklerin</b><a class="link-btn" href="#/sana-ozel?duzenle=1">Düzenle</a></div><div class="sel-tags">' +
      order.filter(k => userPerks.has(k)).map(k => '<span class="sel-tag">' + esc(PERKS[k].name) + "</span>").join("") + "</div></div>";
    const picker = '<p class="count" style="padding-top:14px">Sahip olduklarını seç.</p>' +
      '<div style="margin-top:6px">' + perkChips(userPerks, "data-perk", true) + "</div>" +
      (userPerks.size && params.duzenle === "1" ? '<div class="pad" style="margin-top:16px"><a class="btn block" href="#/sana-ozel">Tamam, ' + perkCount() + " kampanyayı gör</a></div>" : "");
    return { tab: "sana", html: appbarRoot("Sana özel") +
      (editing ? picker : summary) +
      (editing && params.duzenle === "1" ? "" : sections) + (sections ? "" : empty("👆", "Henüz seçim yapmadın", "")) +
      '<p class="note">DenizBank kartın varsa Maximum’u seç. Taksit kampanyaları indirim değildir.</p>' };
  }

  // --- Favoriler: Kampanyalarım · Mağazalarım · Ürünlerim ---
  /* Paylaşılan favoriler: bağlantıdaki ürünler güncel fiyat ve stokla. Dipbu listesindeki ürün hemen, katalog ürünü
     (adreste mağaza ve kategorisiyle gelir) dosyası inince görünür. Açan kişi tek dokunuşla kendi favorilerine ekler. */
  function payCoz(pay) {
    findsRaw(); let bekle = false;
    const parca = String(pay || "").split("~").filter(Boolean).slice(0, 60).map(t => t.split("."));
    const l = parca.map(([id, s2, p]) => {
      let x = FBYID[id] || KBYID[id] || null;
      if (!x && BRANDS[s2] && PMAP[p]) { if (!window.KATINDEX) { katIndex(); bekle = KS.index !== "bad"; } else if (katNeed(s2, p, 0)) { katRows(s2, p); x = KBYID[id] || null; } else if (katYukleniyor(s2, p)) bekle = true; }
      if (!x && !bekle) { x = gizliId(id); if (x === undefined) bekle = true; }
      return x;
    }).filter(Boolean);
    return { l, bekle, yok: parca.length - l.length };
  }
  function scrPaylasilan(params) {
    const r = payCoz(params.pay), hepsiBende = r.l.length && r.l.every(x => likes.has(x.u));
    return { tab: "fav", html: appbarBack("Paylaşılan favoriler", "#/favoriler") +
      (r.l.length ? '<p class="lsay"><b>' + r.l.length + "</b> ürün" + (r.bekle ? "; diğerleri yükleniyor…" : "") + '</p><div class="pgrid">' + r.l.map(x => findCard(x)).join("") + "</div>" +
          '<div class="pad" style="margin-top:16px">' + (hepsiBende ? '<p class="count">Hepsi favorilerinde.</p>' : '<button class="btn block line" data-fav-hepsi="' + esc(params.pay) + '">' + I.heart + " Hepsini favorilerime ekle</button>") + "</div>"
        : r.bekle ? '<p class="count" style="padding-top:18px">Ürünler yükleniyor…</p>' : empty("", "Bu listedeki ürünler artık yok", "İndirimleri bitmiş ya da stokları tükenmiş olabilir.", "#/", "Ürünlere göz at")) +
      (r.yok && !r.bekle && r.l.length ? '<p class="note">' + r.yok + " ürün artık listede değil.</p>" : "") };
  }
  function shareFavs() {
    const byU = {}; findsRaw().forEach(x => { byU[x.u] = x; });
    const l = [...likes].map(u => byU[u] || katCanli(u)).filter(Boolean).reverse().slice(0, 40);
    if (!l.length) return;
    const pay = l.map(x => x.id + (x.kat ? "." + x.s + "." + x.p : "")).join("~");
    const text = "Favorilerim (" + l.length + " ürün):\n" + l.slice(0, 8).map(x => "• " + x.b + " " + x.n + ": " + tlx(x.eff)).join("\n") + (l.length > 8 ? "\n…" : "");
    track("share", { content_type: "favorites", item_id: String(l.length) });
    share("Dipbu · favorilerim", text, pageUrl("#/favoriler?pay=" + pay));
  }
  function scrFavs(params) {
    if (params.pay) return scrPaylasilan(params);
    const seg = params.s === "magaza" ? "magaza" : params.s === "kampanya" ? "kampanya" : params.s === "kombin" ? "kombin" : "urun";
    const byU = {}; findsRaw().forEach(x => { byU[x.u] = x; });
    const canli = u => byU[u] || indirimsizVar(u) || katCanli(u), liked = [...likes].map(canli).filter(Boolean).reverse(), olmayan = [...likes].filter(u => !canli(u)),
      bekleyenL = olmayan.filter(katBekliyor).length, inmeyen = olmayan.filter(u => !katBekliyor(u) && katBilinmez(u)).length, goneL = olmayan.length - bekleyenL - inmeyen;
    const keys = [...saved];
    const liveSaved = keys.map(k => BYKEY[k]).filter(c => c && c.st.kind !== "expired").sort(byEnd);
    const gone = keys.length - liveSaved.length;
    const favStores = Object.keys(BRANDS).filter(k => favs.has(k)).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const watchList = [...watch].filter(k => PMAP[k]);
    const shareBtn = seg === "kampanya" && liveSaved.length ? '<button class="icon-btn" data-share-list aria-label="Listeyi paylaş">' + I.share + "</button>"
      : seg === "urun" && liked.length ? '<button class="icon-btn" data-share-favs aria-label="Favorilerimi paylaş">' + I.share + "</button>" : "";
    let body;
    if (seg === "kombin") {
      body = KOMBINLER.length ? '<p class="fcount"><b>' + KOMBINLER.length + "</b> kayıtlı kombin</p>" + '<div class="kk-liste">' + KOMBINLER.map(kombinKarti).join("") + "</div>"
        : empty("", "Henüz kayıtlı kombinin yok", "Dipbu AI'da kurduğun kombini kaydet.", "#/ai", "Kombin kur");
    } else if (seg === "kampanya") {
      body = liveSaved.length ? list(liveSaved) +
          '<div class="pad" style="margin-top:14px"><button class="btn block line" data-share-list>' + I.share + " Listeyi paylaş (WhatsApp vb.)</button></div>"
        : empty("♡", "Henüz kayıtlı kampanya yok", "Kampanya sayfasında “Kaydet”e dokun.", "#/magazalar", "Mağazalara göz at");
      if (gone) body += '<p class="note">' + gone + ' kaydının süresi doldu. <button class="link-btn" data-clear-gone>Temizle</button></p>';
    } else if (seg === "magaza") {
      body = favStores.length ? '<ul class="mlist">' + favStores.map(magazaSatiri()).join("") + "</ul>"
        : empty("☆", "Favori mağazan yok", "Mağaza sayfasındaki kalbe dokun.", "#/magazalar", "Mağazalara git");
    } else {
      body = (liked.length ? '<p class="fcount"><b>' + liked.length + '</b> favori ürün' + (bekleyenL ? "; diğerleri yükleniyor…" : "") + '</p><div class="pgrid">' + liked.map(x => findCard(x)).join("") + "</div>" +
          '<div class="pad" style="margin-top:16px"><button class="btn block line" data-share-favs>' + I.share + " Favorilerimi paylaş</button></div>"
        : bekleyenL ? '<p class="count" style="padding-top:18px">Favorilerin yükleniyor…</p>' : inmeyen ? yuklenemedi("Favorilerin yüklenemedi")
        : goneL ? "" : empty("", "Henüz favori ürünün yok", "Beğendiğin ürünün kalbine dokun.", "#/", "Ürünlere göz at")) +
        (inmeyen && liked.length ? '<p class="note">' + inmeyen + ' favorin yüklenemedi. <button class="link-btn" data-yeniden>Yeniden dene</button></p>' : "") +
        (goneL ? '<p class="note">' + goneL + ' favorin artık listede değil. <button class="link-btn" data-clear-likes>Temizle</button></p>' : "");
    }
    const seg3 = [["urun","Ürünler",liked.length + bekleyenL + inmeyen,"#/favoriler"],["kombin","Kombinler",KOMBINLER.length,"#/favoriler?s=kombin"],["magaza","Mağazalar",favStores.length,"#/favoriler?s=magaza"],["kampanya","Kampanyalar",liveSaved.length,"#/favoriler?s=kampanya"]];
    const uyeBilgi = !UYE && uyelikAcik() ? '<a class="uye-serit" href="#/profil">' + I.heart + "<span>Giriş yap, favorilerin kaybolmasın</span>" + I.chev + "</a>" : "";
    return { tab: "fav", html: appbarRoot("Favoriler", shareBtn) +
      '<div class="chips">' + seg3.map(([k, l, n, h]) => '<a class="chip' + (seg === k ? " on" : "") + '" href="' + h + '">' + l + ' <span class="n">' + n + "</span></a>").join("") + "</div>" + uyeBilgi + body };
  }

  // --- Arama ---
  function searchResults(q) {
    const nq = norm(q.trim());
    if (!nq) {
      return '<div class="section" style="margin-top:14px">' + (recent.length ? secHead("Son aramalar", "", null) + '<div class="chips wrap" style="padding-top:0">' + recent.map(r => '<button class="chip" data-q="' + esc(r) + '">' + esc(r) + "</button>").join("") + '<button class="chip" data-clear-recent>Temizle</button></div>' : "") +
        secHead("Popüler aramalar", "", null) + '<div class="chips wrap" style="padding-top:0">' + POPULAR.map(r => '<button class="chip" data-q="' + esc(r) + '">' + esc(r) + "</button>").join("") + "</div></div>";
    }
    const words = nq.split(/\s+/);
    const pMatch = PRODUCTS.filter(p => katDolu(p.k) && words.every(w => norm(p.name + " " + (SYN[p.k] || "")).includes(w)));
    const bMatch = Object.keys(BRANDS).filter(k => ALL.some(c => c.brand === k) && words.every(w => norm(BRANDS[k].name).includes(w)));
    const deals = ITEMS.filter(c => vis(c) && (isLive(c) || c.st.kind === "soon")).filter(c => {
      const hay = norm(c.b.name + " " + c.title + " " + c.badge + " " + (c.code || "") + " " + (c.prod || []).map(p => (PMAP[p] ? PMAP[p].name : "") + " " + (SYN[p] || "")).join(" "));
      return words.every(w => hay.includes(w));
    }).sort(byEnd);
    let h = "";
    if (pMatch.length) h += '<section class="section" style="margin-top:14px">' + secHead("Kategoriler") + '<div class="list">' + pMatch.map(p =>
      '<a class="store" href="#/urun/' + p.k + '"><span class="s-main"><span class="s-nm">' + esc(p.name) + '</span><br><span class="s-sub">' + catBrands(p.k) + " mağazada indirim</span></span>" + I.chev + "</a>").join("") + "</div></section>";
    if (bMatch.length) h += '<section class="section">' + secHead("Mağazalar") + '<div class="list">' + bMatch.map(storeRow).join("") + "</div></section>";
    h += '<section class="section">' + secHead("Kampanyalar", deals.length + " sonuç") + (deals.length ? list(deals.slice(0, 60)) : empty("🔍", "Kampanya bulunamadı", "Daha kısa ya da farklı bir kelime dene: “mont”, “bot”, “koton”…")) + "</section>";
    return h;
  }
  function scrSearch(params) {
    const q = params.q || "";
    return { tab: "ara", html:
      '<header class="appbar"><div class="appbar-in">' +
      '<label class="search-field" style="margin:0 8px 0 10px">' + I.search + '<span class="sr">Ara</span><input type="search" spellcheck="false" id="q" value="' + esc(q) + '" placeholder="Mont, bot, takı, mağaza ara…" autocomplete="off" enterkeyhint="search"></label>' +
      '<button class="clear-btn" data-clear-q aria-label="Aramayı temizle"' + (q ? "" : " hidden") + ">" + I.x + "</button></div></header>" +
      '<div id="results">' + searchResults(q) + "</div>", after: () => { const el = document.getElementById("q"); if (el && !q) setTimeout(() => el.focus(), 60); } };
  }

  // --- Haftanın akıllı alışverişleri ---
  function scrTactics() {
    const l = topTactics(), t0 = CTX.t0, t6 = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 6);
    return { tab: "kesfet", html: appbarBack("Akıllı alışveriş", "#/") +
      '<div class="hello"><h2>Günün en akıllı alışverişi</h2><p>' + fLong(t0) + ", " + (gender !== "all" ? GENDER_LABEL[gender] + " için" : "herkes için") + "</p></div>" +
      (l.length ? '<div class="hero-sec" style="margin-top:14px">' + tacticHero(l[0], "Bugün en çok kazandıran") + (l.length > 1 ? '<div class="list">' + l.slice(1).map((t, i) => tacticRow(t, i + 1)).join("") + "</div>" : "") + "</div>" : empty("", "Bugün uygun öneri yok", "")) +
      (!userPerks.size ? '<div class="section" style="margin-top:14px"><a class="banner" href="#/sana-ozel"><span class="b-ic">' + I.card + '</span><span class="b-tx"><b>Turkcell, Hopi, kart avantajını da kat</b><span>Seçersen, birlikte geçerli olanlar önerilere eklenir</span></span>' + I.chev + "</a></div>" : "") +
      '<div class="why" style="margin-top:18px"><b>Nasıl seçiyoruz?</b>Yalnızca mağazanın ya da kartın birlikte geçerli olduğunu açıkça yazdığı kampanyaları birleştiriyoruz.</div>' +
      '<p class="note">Hesaplar örnektir, “varan” oranların en iyi durumudur. Son tutarı mağaza belirler.</p>' };
  }
  function scrTactic(id) {
    const t = tacticsAll().find(x => x.id === id);
    if (!t) return scrNotFound("Bu öneri artık geçerli değil; içindeki kampanyalardan biri bitmiş olabilir.");
    const w = tacticWhen(t), aff = t.b.aff;
    track("tactic_view", { id: t.id });
    return { noTab: true, html: appbarBack("Akıllı alışveriş", "#/taktikler") +
      '<div class="dt"><a class="dt-head" href="#/marka/' + t.brand + '">' + logoOpen(t.brand, " lg") + '</span><span><span class="h-nm">' + esc(t.b.name) + '</span><br><span class="h-sub">' + t.steps.length + " adımlık taktik</span> " + perkTag(t) + "</span></a>" +
      '<div class="dt-badge fig">' + fig(pctTxt(t)) + '</div><h2 class="dt-title">' + esc(t.title) + "</h2></div>" +
      (flat(t) ? "" : '<div class="calc"><div class="calc-h">Örnek hesap</div>' + (() => {
        const pr = t.lines.filter(x => !x.back), bk = t.lines.find(x => x.back);
        return pr.map((x, i) => '<div class="calc-row' + (i === pr.length - 1 ? " fin" : "") + '"><span>' + esc(i === pr.length - 1 ? (pr.length > 1 ? x.l + " (ödeyeceğin)" : "Ödeyeceğin") : x.l) + "</span><b>" + tl(x.v) + "</b></div>").join("") +
          (bk ? '<div class="calc-row back"><span>' + esc(bk.l) + "</span><b>+" + tl(bk.v) + '</b></div><div class="calc-row"><span>Net maliyet</span><b>' + tl(t.price - t.back) + "</b></div>" : "");
      })() + "</div>") +
      '<section class="section">' + secHead("Nasıl yapılır?", w.t) + '<ol class="steps">' + t.steps.map((x, i) =>
        '<li class="step"><span class="step-n">' + (i + 1) + '</span><div class="step-b"><p>' + esc(x.do) + "</p>" +
        (x.c.code ? '<div class="cp-code"><code>' + esc(x.c.code) + '</code><button class="copy-btn" data-copy="' + esc(x.c.code) + '">Kopyala</button></div>' : "") +
        '<a class="step-c" href="#/kampanya/' + x.c.key + '">' + esc(x.c.badge) + ": " + esc(x.c.title) + " (" + whenText(x.c).t + ")</a></div></li>").join("") + "</ol></section>" +
      '<div class="why"><b>Neden birlikte geçerli?</b>' + esc(t.proof.text) + " Son kontrol: " + fDay(parseDay(t.proof.checked)) + '. <a href="' + esc(t.proof.url) + '" target="_blank" rel="noopener">Kaynağı gör</a></div>' +
      '<p class="note">' + esc(t.warn) + (flat(t) ? "" : " Hesap örnektir, “varan” oranların en iyi durumudur; son tutarı mağaza belirler.") + "</p>" +
      '<div class="actionbar"><div class="actionbar-in">' + (t.code ? '<button class="btn line" data-copy="' + esc(t.code) + '">Kodu kopyala</button>' : "") +
      '<a class="btn accent" href="' + esc(outUrl(t.first)) + '" target="_blank" rel="' + relOut(aff) + '"' + (t.code ? ' data-copygo="' + esc(t.code) + '"' : "") + ' data-out="' + t.brand + '" data-ck="' + t.id + '">Mağazaya git ' + I.ext + "</a></div></div>" };
  }

  // --- Kampanya detayı ---
  function remindInfo(c) {
    const s = c.st;
    if (s.kind === "soon") return { date: s.startDate, hour: 9, title: c.b.name + " indirimi bugün başlıyor", label: "Başlayınca hatırlat", when: fLong(s.startDate) + " sabah 09:00" };
    const bit = c.son ? new Date(c.son).getHours() : 24;   // gün içinde bitiyorsa hatırlatma bitişten sonraya kalmasın
    if (s.kind === "active" && s.daysLeft >= 1 && bit > 10) return { date: s.endDate, hour: 10, title: c.b.name + ": kampanyanın son günü", label: "Bitmeden hatırlat", when: "son gün, " + fLong(s.endDate) + " saat 10:00" };
    if (s.kind === "active" && s.daysLeft === 0 && bit > 18 && new Date().getHours() < 17) return { date: s.endDate, hour: 18, title: c.b.name + ": kampanya bu gece bitiyor", label: "Akşam hatırlat (18:00)", when: "bugün saat 18:00" };
    return null;
  }
  function scrDeal(key) {
    const c = BYKEY[key];
    if (!c) return scrNotFound("Bu kampanya artık listede yok.");
    const b = c.b, s = c.st;
    const chkS = c.checked || b.checked, chk = chkS ? parseDay(chkS) : null, src = c.src || b.src;
    let timer;
    if (s.kind === "expired") timer = '<div class="timer"><div><b>Süresi doldu</b><span>Son gün ' + fLong(parseDay(c.end)) + "</span></div></div>";
    else if (s.kind === "soon") timer = '<div class="timer start"><div><b>' + (s.startIn === 1 ? "Yarın başlıyor" : s.startIn + " gün sonra başlıyor") + "</b><span>" + fLong(s.startDate) + ", tarih haber kaynağına göre</span></div></div>";
    else if (s.kind === "open" && s.started) timer = '<div class="timer start"><div><b>İndirim başladı</b><span>' + fLong(s.started) + " başladı, bitiş tarihi açıklanmadı</span></div></div>";
    else if (s.kind === "open") timer = '<div class="timer"><div><b>Bitiş tarihi açıklanmamış</b><span>Kampanya sona ermiş olabilir, mağazada sor</span></div></div>';
    else {
      const d = s.daysLeft, h = Math.floor(s.msLeft % DAY / 3600000), hh = Math.floor(s.msLeft / 3600000);
      timer = '<div class="timer' + (d <= 1 ? " hot" : "") + '"><div><b>' +
        (d === 0 ? "Bugün bitiyor, " + hh + " saat kaldı" : d === 1 ? "Yarın bitiyor" : d + " gün " + h + " saat kaldı") + "</b><span>Son gün " + fLong(s.endDate) + (c.son ? ", saat " + new Date(c.son).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "") + "</span></div></div>";
    }
    const r = remindInfo(c);
    const prodTxt = (c.prod || []).map(p => p === "genel" ? "Mağazanın geneli" : PMAP[p] ? PMAP[p].name : p).join(", ");
    const genTxt = (c.gen || []).length >= 3 ? "Herkes" : (c.gen || []).map(g => GENDER_LABEL[g]).join(", ");
    const isSaved = saved.has(c.key);
    const others = ITEMS.filter(x => x.brand === c.brand && x.key !== c.key && vis(x)).length;
    const aff = c.aff || b.aff;
    const toSale = !aff && !c.code && c.type === "indirim" && (c.prod || []).includes("genel") && c.channel !== "magaza" && isLive(c) && !!saleUrl(c.brand);
    const report = SITE.email ? ' <a href="mailto:' + esc(SITE.email) + "?subject=" + encodeURIComponent("Hata bildirimi: " + b.name) + "&body=" + encodeURIComponent(c.title + "\n" + pageUrl("#/kampanya/" + c.key) + "\n\nSorun: ") + '">Hata bildir</a>' : "";
    return { noTab: true, html: appbarBack(b.name, "#/marka/" + c.brand, '<button class="icon-btn" data-share="' + c.key + '" aria-label="Paylaş">' + I.share + "</button>") +
      '<div class="dt"><a class="dt-head" href="#/marka/' + c.brand + '">' + logoOpen(c.brand, " lg") + '</span><span><span class="h-nm">' + esc(b.name) + '</span><br><span class="h-sub">' + TYPE[c.type] + "</span></span></a>" +
      '<div class="dt-badge fig">' + fig(c.badge) + '</div><h2 class="dt-title">' + esc(c.title) + "</h2></div>" +
      timer +
      (r ? '<div class="pad" style="margin-top:10px"><button class="btn block line remind" data-remind="' + c.key + '">' + I.bell + esc(r.label) + "</button></div>" : "") +
      '<div class="info">' +
        (c.code ? '<div class="info-row"><span class="k">Kupon kodu</span><span class="code-box"><code>' + esc(c.code) + '</code><button class="copy-btn" data-copy="' + esc(c.code) + '">Kopyala</button></span></div>' : "") +
        (c.perk ? '<div class="info-row"><span class="k">Kimler için</span><span class="v">' + esc(c.perk.map(p => PERKS[p] ? PERKS[p].name + (PERKS[p].sub ? " (" + PERKS[p].sub + ")" : "") : p).join(", ")) + "</span></div>" : "") +
        '<div class="info-row"><span class="k">Nerede geçerli</span><span class="v">' + CH[c.channel] + "</span></div>" +
        '<div class="info-row"><span class="k">Ürün</span><span class="v">' + esc(prodTxt) + "</span></div>" +
        '<div class="info-row"><span class="k">Cinsiyet</span><span class="v">' + esc(genTxt) + "</span></div>" +
      "</div>" +
      '<p class="note">Satın almadan önce koşulları mağazada kontrol et. ' + (c.type === "sezon" ? "Başlangıç tarihi değişebilir. " : "") +
        (chk ? "Son kontrol: " + fDay(chk) + ". " : "") + report + "</p>" +
      (others ? '<div class="section" style="margin-top:16px"><a class="banner" href="#/marka/' + c.brand + '">' + logoOpen(c.brand, "") + '</span><span class="b-tx"><b>Diğer ' + esc(b.name) + " kampanyaları</b><span>" + others + " kampanya daha</span></span>" + I.chev + "</a></div>" : "") +
      '<div class="actionbar"><div class="actionbar-in"><button class="btn line' + (isSaved ? " saved" : "") + '" data-save="' + c.key + '" aria-pressed="' + isSaved + '">' + I.heart + (isSaved ? "Kaydedildi" : "Kaydet") + "</button>" +
      '<a class="btn accent" href="' + esc(toSale ? saleUrl(c.brand) : outUrl(c)) + '" target="_blank" rel="' + relOut(aff) + '" data-out="' + c.brand + '" data-ck="' + c.key + '">' + (toSale ? "İndirimli ürünleri gör " : "Mağazaya git ") + I.ext + "</a></div></div>" };
  }

  // --- Profil ---
  // Adres alanları: ad (anahtar), etiket, tür, tarayıcının kendi otomatik doldurması için ad, zorunlu mu
  /* ===== Kendinde gör: kişinin avatarı (20 Aralık 2026) =====
     Kişilerim'de kadın/erkek kişide boy, kilo ve avatar. Avatar yalnızca uygulamada (NATIVE) yüz taramasıyla oluşur; web'de
     bölüm yalnızca bilgi verir, oluşmuş avatar web'de de kullanılır. Yalnızca giriş yapmış Dipbu Plus üyesi (deneme hesabı da).
     Yüz tarama: ön kamera (galeriden seçim yok) + cihazda MediaPipe yüz hatları: önce düz bakış, sonra iki yana dönüş. Düz bir
     fotoğraf ya da ekran çevrilince burnun yüz genişliğindeki yeri değişmez, gerçek baş dönünce değişir; iki yana dönüş görülmeden
     tarama bitmez. Üç kare sunucuya gider, orada avatar üretilir, kareler saklanmaz (api/avatar.js). Kişi profilinde yalnızca
     { boy, kilo, av: { t, at, cins } } durur (hesapla eşitlenir). Kendinde gör: AI panosunda Mankende gör'ün yanında, 2 jeton;
     kombinin cinsine uyan birden çok avatarlı kişi varsa hangisi sorulur. Tıklamalar bu bloğun kendi dinleyicisinde (data-av-*). */
  const AVATAR_API = API + "/avatar", KENDINDE_JETON = 2;
  const MP_KOK = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0",
    MP_MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
  const avAdres = t => AVATAR_API + "/" + t + ".jpg";
  // Kayıtlı durum Plus değil diyorsa kilit göstermeden önce sunucuya sorulur (Plus başka cihazda alınmış ya da yeni yenilenmiş olabilir)
  const plusBak = async () => { if (!avPlus()) try { await Promise.race([hakDurum(true), new Promise(r => setTimeout(r, 4000))]); } catch (e) {} return avPlus(); };
  const avPlus = () => !!(HAK && (HAK.plus || HAK.sinirsiz));
  const avVar = k => !!(k && k.av && k.av.t);
  const avKisiler = cins => KISILER.filter(k => avVar(k) && k.av.cins === cins && k.k !== "cocuk");
  async function avCagir(yol, govde, sure) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null, zt = setTimeout(() => ctrl && ctrl.abort(), sure || 30000);
    try {
      const r = await fetch(AVATAR_API + yol, { method: "POST", headers: apiBaslik(), body: JSON.stringify(govde), signal: ctrl ? ctrl.signal : undefined });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) return Object.assign({ hata: "Şu an bağlanılamadı. Biraz sonra yeniden dene." }, j || {});
      return j;
    } catch (e) { return { hata: e && e.name === "AbortError" ? "Yanıt gecikti. Yeniden dene." : "Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene." }; }
    finally { clearTimeout(zt); }
  }

  // --- Kişi sayfası: Avatar grubu: boy, kilo ve avatar satırı (çocuk kişide çağrılmaz) ---
  function kisiAvatarHtml(T) {
    const olcu = (id, ad, birim, a, b, ornek, v) => '<label class="p-row kisi-s"><span>' + ad + '</span><input id="' + id + '" type="number" inputmode="numeric" min="' + a + '" max="' + b + '" step="1" value="' + esc(v ? String(v) : "") + '" placeholder="' + ornek + '" autocomplete="off"><i>' + birim + "</i></label>";
    let h = '<section class="section"><h2 class="pr-baslik">Avatar</h2><div class="p-card pr-grup">' + olcu("kisi-boy", "Boy", "cm", 120, 220, "ör. 170", T.boy) + olcu("kisi-kilo", "Kilo", "kg", 30, 220, "ör. 65", T.kilo);
    if (avVar(T)) h += '<div class="p-row kisi-av"><img src="' + esc(avAdres(T.av.t)) + '" alt="' + esc((T.ad || "Kişi") + " avatarı") + '" decoding="async" onerror="this.remove()"><div class="av-dug">' +
      (NATIVE ? '<button class="btn line" data-av-olustur>Yeniden oluştur</button>' : "") + '<button class="btn line" data-av-sil>Avatarı sil</button></div></div>';
    else if (NATIVE) h += '<button class="p-row kisi-s" data-av-olustur>' + (HAK && !avPlus() ? I.kilit : I.spark) + "<span>Yüzünü tara, avatar oluştur</span>" + (HAK && !avPlus() ? "<b>Plus</b>" : "") + I.chev + "</button>";
    else h += '<div class="p-row kisi-s"><span>Avatar</span><b>Uygulamada oluşturulur</b></div>';
    return h + '</div><p class="note">Boy ve kilo yalnızca avatar için.</p></section>';
  }
  // Kutulardaki boy ve kilo taslağa (sayfa yeniden çizilince kaybolmasın); aralık dışı değer taslağa girmez
  function avOlcuAl() {
    if (!TASLAK) return;
    const al = (id, a, b) => { const el = document.getElementById(id); if (!el) return undefined; const v = Math.round(+el.value); return el.value !== "" && v >= a && v <= b ? v : undefined; };
    if (document.getElementById("kisi-boy")) TASLAK.boy = al("kisi-boy", 120, 220);
    if (document.getElementById("kisi-kilo")) TASLAK.kilo = al("kisi-kilo", 30, 220);
  }
  // Kaydetmeden önce: yazılmış ama aralık dışı değer varsa uyarı metni
  function avOlcuHata() {
    const b = document.getElementById("kisi-boy"), k = document.getElementById("kisi-kilo");
    if (b && b.value !== "" && !(+b.value >= 120 && +b.value <= 220)) return { m: "Boyu 120–220 cm arasında yaz", el: b };
    if (k && k.value !== "" && !(+k.value >= 30 && +k.value <= 220)) return { m: "Kiloyu 30–220 kg arasında yaz", el: k };
    return null;
  }

  /* Kendinde gör (ve avatar) için ne gerektiği: Plus ve uygulamada avatar. Girişten önce de aynı bilgi verilir; ücretsiz jeton
     burada geçmediği için jetondan söz edilmez. Sitede uygulama adresi yoksa "çok yakında", varsa indirme düğmesi. */
  async function avPlusPencere(ne, urun) {
    const kb = AI.kb;
    if (!NATIVE && !window.DIPBU_UYGULAMA) await new Promise(r => { uygLinkler(r); setTimeout(r, 1500); });
    if (kb !== AI.kb) return;
    const giris = !UYE && uyelikAcik(), yok = !NATIVE && magazaYok();
    openSheet('<div class="av-s"><h2 id="sheet-t">' + I.kilit + "<span>" + esc(ne || "Kendinde gör") + "</span></h2><p>" + (urun ? "Ürünü" : "Kombini") + " kendi avatarının üstünde görürsün. Dipbu Plus'a özel. Önce " + (NATIVE ? "yüzünü tarayıp" : "uygulamada") + " avatarını oluşturursun." +
      (yok ? " Uygulama çok yakında App Store ve Google Play'de." : "") + "</p>" +
      (NATIVE ? '<button class="btn accent block" data-av-plus>Dipbu Plus\'a bak</button>' : yok ? "" : '<button class="btn accent block" data-uyg-al>Uygulamayı indir</button>') +
      (giris ? '<button class="btn line block" data-av-giris' + (urun ? '="' + esc(urun.id) + '"' : "") + '>Plus üyesiyim, giriş yap</button>' : "") +
      '<button class="btn block ghost" data-close-sheet>Kapat</button></div>');
  }

  // --- Avatar oluşturma: kontroller → açık rıza → yüz tarama → üretim → aday seçimi ---
  async function avOlusturBasla() {
    if (!TASLAK || TASLAK.k === "cocuk") return;
    avOlcuAl();
    if (!NATIVE) { toast("Avatarı Dipbu uygulamasından oluşturabilirsin"); return; }
    if (!UYE) { if (!uyelikAcik()) toast("Avatar için giriş yapmalısın"); else if (avPlus()) uyeOlPencere("plus"); else avPlusPencere("Avatar"); return; }   // ücretsiz jeton avatara yetmez: üye ol ekranı onu vaat etmez
    if (!await plusBak()) { avPlusPencere("Avatar"); return; }
    const adEl = document.getElementById("kisi-ad"); if (adEl) TASLAK.ad = String(adEl.value).trim().slice(0, 24);
    if (!TASLAK.ad) { toast("Önce kişiye bir ad ver"); if (adEl) adEl.focus(); return; }
    const oh = avOlcuHata(); if (oh) { toast(oh.m); oh.el.focus(); return; }
    if (!TASLAK.boy || !TASLAK.kilo) { toast("Önce boyunu ve kilonu yaz"); const el = document.getElementById(TASLAK.boy ? "kisi-kilo" : "kisi-boy"); if (el) el.focus(); return; }
    const madde = (ic, b, m) => "<li>" + ic + "<span><b>" + b + "</b>" + m + "</span></li>";
    openSheet('<div class="av-s av-giris"><i class="av-kapak" aria-hidden="true">' + trKapak() + '</i><h2 id="sheet-t">Yüz tarama</h2><ul class="av-madde">' +
      madde(I.cam, "Üç kısa çekim", "Ön kamera yüzünü önden ve iki yana dönükken üç kez çeker; önden çekimde kameranın tam görüntüsü de alınır.") +
      madde(I.kilit, "Fotoğrafların saklanmaz", "Yalnızca avatarın oluşturulması için Cloudflare'in yapay zekâ hizmetine gönderilir, ardından silinir. Saklanan tek şey avatar görselidir; yalnızca sen görürsün ve istediğin zaman silebilirsin.") +
      madde(I.user, "Kişinin kendisi yapmalı", "Taramayı, avatarı oluşturulacak kişi kendi yüzüyle yapar; 18 yaşından büyük olmalıdır.") + "</ul>" +
      aydinlatma("avatar") +
      '<label class="fld-chk"><input type="checkbox" id="av-ayd"><span>18 yaşından büyüğüm. Aydınlatma metnini okudum ve anladım.</span></label>' +
      '<label class="fld-chk"><input type="checkbox" id="av-riza"><span>Yüz fotoğraflarımın, boyumun ve kilomun avatarım için işlenmesine ve Cloudflare\'in yurt dışındaki yapay zekâ hizmetine aktarılmasına açık rıza veriyorum.</span></label>' +
      '<button class="btn accent block" data-av-tara>Taramayı başlat</button><button class="btn block ghost" data-close-sheet>Vazgeç</button></div>');
  }

  // MediaPipe yüz hatları (22 Aralık 2026). Uygulamada dosyalar pakette (assets/mp: vision_bundle.mjs, wasm, face_landmarker.task)
  // gelir, internet beklenmez; açılamazsa CDN'e düşer. Web'de tarama yok; yine de CDN yolu kalır. GPU açılmazsa işlemci.
  // Ölçüm (Mac, Lombok ağı, 21 Aralık 2026): CDN'den ilk yükleme 5,5 sn (wasm 2,9 MB 2,3 sn + model 3,6 MB 2,9 sn), önbellekten 0,5 sn.
  let MP_YUZ = null, MP_OLCUM = null, MP_ISLEMCI = null, mpKur = null;
  function mpYukle() {
    if (MP_YUZ) return MP_YUZ;
    /* MediaPipe 1.5.0 dakikada bir Google'a (odml.pa.googleapis.com/v1/log) kullanım istatistiği yolluyor: görev türü, süre, çağrı sayısı;
       görüntü ya da yüz noktası değil. Yüz taramasında cihaz dışına bir şey gitmesin diye bu istek ağa çıkmadan boş yanıtla kapanır. */
    if (!mpYukle.kesik && window.fetch) {
      const f = window.fetch; mpYukle.kesik = 1;
      window.fetch = function (u) { const a = typeof u === "string" ? u : (u && u.url) || ""; return a.indexOf("odml.pa.googleapis.com") >= 0 ? Promise.resolve(new Response(null, { status: 204 })) : f.apply(this, arguments); };
    }
    const kur = async kok => {
      const v = await import(kok.js + "/vision_bundle.mjs");
      const fs = await v.FilesetResolver.forVisionTasks(kok.js + "/wasm");
      const ayar = d => ({ baseOptions: { modelAssetPath: kok.model, delegate: d }, runningMode: "VIDEO", numFaces: 2 });
      mpKur = () => v.FaceLandmarker.createFromOptions(fs, ayar("CPU"));
      try { return await v.FaceLandmarker.createFromOptions(fs, ayar("GPU")); } catch (e) { return v.FaceLandmarker.createFromOptions(fs, ayar("CPU")); }
    };
    const t0 = performance.now(), yerel = { js: new URL("assets/mp", location.href).href, model: new URL("assets/mp/face_landmarker.task", location.href).href }, uzak = { js: MP_KOK, model: MP_MODEL };
    MP_YUZ = (NATIVE ? kur(yerel).then(f => (MP_OLCUM = { kaynak: "paket" }, f), () => kur(uzak).then(f => (MP_OLCUM = { kaynak: "cdn" }, f))) : kur(uzak).then(f => (MP_OLCUM = { kaynak: "cdn" }, f)))
      .then(f => { MP_OLCUM.ms = Math.round(performance.now() - t0); return f; });
    MP_YUZ.catch(() => { MP_YUZ = null; });
    return MP_YUZ;
  }
  // Bazı telefonların ekran kartı hatasız çalışıp hiçbir yüzü bulamıyor (Android öykünücüsünde ölçüldü: ekran kartı 0, işlemci 1 yüz)
  function mpIslemci() { if (!MP_ISLEMCI && mpKur) { MP_ISLEMCI = mpKur(); MP_ISLEMCI.catch(() => { MP_ISLEMCI = null; }); } return MP_ISLEMCI || Promise.reject(new Error("model yok")); }
  // Kişi ekranı açılınca yüz algılama arka planda hazırlanır: taramaya basıldığında beklenmez
  function mpOnYukle() { if (!NATIVE || MP_YUZ) return; setTimeout(() => { try { mpYukle().catch(() => {}); } catch (e) {} }, 800); }

  /* Yüz tarama (22 Aralık 2026, yeniden): tam ekran kamera, baş-omuz çerçevesi, otomatik çekim.
     Eşikler gerçek MediaPipe modeliyle ölçüldü (tools'ta değil, rapor: PR açıklaması). Yüz genişliği = 234–454 noktaları arası, kare genişliğine oranla.
     - Algılama tam karede ancak yüz ≥ %14,5 genişlikte güvenilir (%13: 2/5); kol boyunda (70 cm) yüz %15–18 → sınırda kalıyordu.
       Bu yüzden algılama kameranın orta %70'lik bölgesinde çalışır: ≥ %10'da 5/5 (%9: 1/5), %75'e kadar sorunsuz. Yüz büyüyünce tam kareye geçer.
     - "Biraz yaklaş": yüz < %12 (çıkış > %13,5). iPhone ön kamera 23 mm, 3:4 dikey, 14 cm yüzle ≈ 103 cm; 20 mm'de ≈ 90 cm.
     - "Telefonu biraz uzaklaştır": yüz > %65 (çıkış < %58) ≈ 19 cm (23 mm) / 17 cm (20 mm).
       40–70 cm arası yüz %14–31 (iPhone 16 ve öncesi) / %14–27 (iPhone 17): hiçbir uyarı çıkmaz.
     - Bulanıklık: yüz 96x96 griye küçültülüp Laplace varyansı; net 349, yüz genişliğinin %1,5'i kadar bulanık 28, %3'ü 7 → eşik 15.
     Kareler yalnızca bellekte; saklanmaz. */
  const TR = {
    yakinGir: 0.12, yakinCik: 0.135, uzakGir: 0.65, uzakCik: 0.58,   // yüz genişliği / kare genişliği
    kirp: 0.7, keskin: 15, sabitMs: 700, yanMs: 400, mesajMs: 500, elleMs: 8000, isikAlt: 105, isikUst: 230,
    duzGir: 0.10, yanGir: 0.36    // burnun yüz içindeki yeri: 0,5 düz; < 0,36 ya da > 0,64 yana dönük
  };
  const TR_ADIM = ["Önden", "Sağa", "Sola"];
  let AVT = null;   // süren tarama
  const trEl = () => document.getElementById("av-tr");
  function avTaraDur(T) {
    if (!T) return; T.bitti = true;
    if (T.raf) cancelAnimationFrame(T.raf); T.raf = 0; clearInterval(T.saat);
    if (T.akis) { T.akis.getTracks().forEach(t => { try { t.stop(); } catch (e) {} }); T.akis = null; }
    if (T.yol) window.removeEventListener(PATHS ? "popstate" : "hashchange", T.yol);
    if (T.boyut) window.removeEventListener("resize", T.boyut);
    const el = trEl(); if (el) { el.remove(); pencereBirak(); } document.body.classList.remove("tr-acik");
    if (AVT === T) AVT = null;
  }
  function avTaraHata(T, m) {
    avTaraDur(T);
    openSheet('<div class="av-s"><h2 id="sheet-t">Yüz tarama</h2><p class="kmb-hata" role="alert">' + esc(m) + '</p><button class="btn accent block" data-av-tara-yeniden>Yeniden tara</button><button class="btn block ghost" data-close-sheet>Vazgeç</button></div>');
  }
  const yuzKutu = p => { let x0 = 1, x1 = 0, y0 = 1, y1 = 0; p.forEach(q => { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y; }); return { x0, x1, y0, y1 }; };
  // Kaynak video ya da saklanan en iyi kare (canvas) olabilir
  const trEn = v => v.videoWidth || v.width || 480, trBoy = v => v.videoHeight || v.height || 640;
  /* Yüz karesi: yüz hatlarının çevresi (saç, kulaklar, çene dahil) kare kırpılır, 660 px. Sunucu ortasını alıp model sınırına (504) indirir:
     yüz modele daha büyük ve net gider (22 Aralık 2026 ölçümü, api/avatar.js YUZ_ORTA). */
  function avKare(vid, p) {
    const vw = trEn(vid), vh = trBoy(vid), N = 660, c = document.createElement("canvas"); c.width = c.height = N;
    const { x0, x1, y0, y1 } = yuzKutu(p);
    const fw = (x1 - x0) * vw, fh = (y1 - y0) * vh, k = Math.min(Math.max(fw, fh) * 1.9, vw, vh);
    let sx = (x0 + x1) / 2 * vw - k / 2, sy = ((y0 + y1) / 2 * vh - fh * 0.12) - k / 2;   // biraz yukarı: saç sığsın
    sx = Math.max(0, Math.min(vw - k, sx)); sy = Math.max(0, Math.min(vh - k, sy));
    c.getContext("2d").drawImage(vid, sx, sy, k, k, 0, 0, N, N);
    return c.toDataURL("image/jpeg", 0.9);
  }
  // Dördüncü kare: kameranın tam karesi, kırpılmadan (baş ve görünen ne varsa), en çok 378x504 içine sığdırılır
  function avKareTam(vid) {
    const vw = trEn(vid), vh = trBoy(vid), o = Math.min(378 / vw, 504 / vh, 1), c = document.createElement("canvas");
    c.width = Math.round(vw * o); c.height = Math.round(vh * o);
    c.getContext("2d").drawImage(vid, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.9);
  }
  // Yüz bölgesi 48x48 (ışık) ve 96x96 (keskinlik) küçük örnekle
  function avOrnek(vid, p, n) {
    const vw = vid.videoWidth, vh = vid.videoHeight, { x0, x1, y0, y1 } = yuzKutu(p);
    const c = avOrnek["c" + n] || (avOrnek["c" + n] = document.createElement("canvas")); c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(vid, x0 * vw, y0 * vh, Math.max(1, (x1 - x0) * vw), Math.max(1, (y1 - y0) * vh), 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data, y = new Float32Array(n * n);
    for (let i = 0; i < y.length; i++) y[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    return y;
  }
  /* Işık: karanlık ölçüsü yüzün ortalaması değil en parlak %10'luk kısmı (22 Aralık 2026). Ortalama < 70 kuralı iyi ışıktaki koyu tenli ve yarı
     gölgedeki yüzü "ışık yetersiz" diye durduruyordu. 48 kamu malı yüz: iyi ışıkta bu değer 129–243, gerçekten karanlık karede 91 → eşik 105. */
  function avIsik(vid, p) { try { const y = avOrnek(vid, p, 48).sort(); let t = 0; for (let i = 0; i < y.length; i++) t += y[i]; return { ort: t / y.length, parlak: y[Math.floor(y.length * 0.9)] }; } catch (e) { return { ort: 128, parlak: 200 }; } }
  function avKeskin(vid, p) {
    try {
      const n = 96, y = avOrnek(vid, p, n); let s = 0, s2 = 0, k = 0;
      for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const o = j * n + i, l = y[o - 1] + y[o + 1] + y[o - n] + y[o + n] - 4 * y[o]; s += l; s2 += l * l; k++; }
      return s2 / k - (s / k) ** 2;
    } catch (e) { return 999; }
  }
  // Göz açıklığı (kapak aralığı / göz genişliği, iki gözün küçüğü): açık ~0,25-0,35, kırpma anında ~0,05
  function avGoz(vid, p) {
    const vw = trEn(vid), vh = trBoy(vid), u = (a, b) => Math.hypot((p[a].x - p[b].x) * vw, (p[a].y - p[b].y) * vh);
    try { return Math.min(u(159, 145) / u(33, 133), u(386, 374) / u(263, 362)); } catch (e) { return 1; }
  }
  /* En iyi kare: sabit beklerken gelen karelerden en neti ve gözü açık olanı saklanır (yalnızca bellekte), süre dolunca o kullanılır.
     Hiçbir kareyi engellemez; yalnızca sıralar. Göz ölçüsü yana dönük karede güvenilmez, orada yalnız netlik. */
  function avEnIyi(T, vid, p, onden) {
    const k = avKeskin(vid, p), puan = k * (onden && avGoz(vid, p) < 0.14 ? 0.1 : 1);
    if (k < TR.keskin || (T.en && T.en.puan >= puan)) return;
    const c = (T.en && T.en.c) || document.createElement("canvas"); c.width = vid.videoWidth; c.height = vid.videoHeight;
    c.getContext("2d").drawImage(vid, 0, 0); T.en = { c, p, puan };
  }
  /* Tarama ekranı (22 Aralık 2026, ikinci tasarım): banka kimlik doğrulamasındaki düzen. Beyaz zemin (yüzü de aydınlatır), ortada oval kamera
     penceresi, çevresinde çizgi halkası, altında tek yönlendirme. Halka gerçek ilerlemeyi gösterir: önden çekimde sabit kalınan süre,
     yanlarda başın döndüğü taraf ve dönüş miktarı. */
  const TR_CIZGI = 72;
  const trCizgiler = (hx, hy, rx, ry, a, b) => { let h = ""; for (let i = 0; i < TR_CIZGI; i++) { const t = i / TR_CIZGI * 2 * Math.PI, c = Math.sin(t), d = -Math.cos(t), n = Math.hypot(c / rx, d / ry), u = c / rx / n, v = d / ry / n, x = hx + rx * c, y = hy + ry * d;
    h += '<line style="--i:' + i + '" x1="' + (x + u * a).toFixed(1) + '" y1="' + (y + v * a).toFixed(1) + '" x2="' + (x + u * b).toFixed(1) + '" y2="' + (y + v * b).toFixed(1) + '"/>'; } return h; };
  const trKapak = () => '<svg viewBox="0 0 120 144"><g class="tr-ck">' + trCizgiler(60, 72, 44, 57, 5, 12) + '</g><path d="M60 40c-14 0-22 10-22 25 0 18 10 33 22 33s22-15 22-33c0-15-8-25-22-25z"/><path d="M50 66v3M70 66v3M60 66v11h-3M52 86c5 4 11 4 16 0"/></svg>';
  // o: doluluk (0–1). yon: 0 tepeden saat yönünde; 1 sağ, -1 sol yayı (ortasından iki uca doğru)
  function trDolum(o, yon) {
    const l = document.querySelectorAll("#av-tr .tr-halka line"), n = l.length; if (!n) return; o = Math.max(0, Math.min(1, o));
    const orta = yon > 0 ? n / 4 : n * 3 / 4, ac = Math.round((yon ? n / 5 : n) * o);
    for (let i = 0; i < n; i++) l[i].classList.toggle("on", yon ? o > 0 && Math.abs(i - orta) <= ac : i < ac);
  }
  // Yön oku: başın döneceği taraf (0: yok)
  function trOk(yon) { const e = document.querySelector("#av-tr .tr-ok"); if (e && e.dataset.y !== String(yon)) e.dataset.y = yon; }
  function avOnay() {
    try { if (NP.Haptics && NP.Haptics.impact) NP.Haptics.impact({ style: "LIGHT" }); else if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
    const el = trEl(); if (el) { el.classList.remove("tr-cekti"); void el.offsetWidth; el.classList.add("tr-cekti"); }   // halka tamamlanır, onay işareti kısa süre görünür
  }
  /* Oval pencere ve halka: ekran boyutunda çizilir. Kamera görüntüsü ovale yakınlaştırılmış oturur: kol boyundaki yüz (kare genişliğinin
     %20-28'i) ovalin yarısından fazlasını doldurur, algılama yine kameranın kendi karesinde çalışır. E.v: görüntünün ekrandaki yeri. */
  function trCerceve(T) {
    const el = trEl(); if (!el) return;
    const sw = el.clientWidth, sh = el.clientHeight, ust = el.querySelector(".tr-bas").offsetHeight, rx = Math.min(sw * 0.36, (sh - ust) * 0.185, 190), ry = rx * 1.3, hx = sw / 2, hy = ust + 26 + ry + Math.max(0, Math.min(36, (sh - ust - 2 * ry - 330) * 0.35));
    const vid = document.getElementById("av-video"), vw = trEn(vid), vh = trBoy(vid), g = rx * 5.6, b = g * vh / vw, v = { x: hx - g / 2, y: Math.min(hy - ry, Math.max(hy + ry - b, hy - b * 0.42)), g, b };
    T.ekran = { sw, sh, hx, hy, rx, ry, v };
    vid.style.cssText = "left:" + v.x + "px;top:" + v.y + "px;width:" + v.g + "px;height:" + v.b + "px";
    el.style.setProperty("--tr-alt", Math.round(hy + ry + 34) + "px"); el.style.setProperty("--tr-orta", Math.round(hy) + "px"); el.style.setProperty("--tr-rx", Math.round(rx) + "px"); el.style.setProperty("--tr-ry", Math.round(ry) + "px");
    const oval = "M" + (hx - rx) + "," + hy + "a" + rx + "," + ry + " 0 1,0 " + 2 * rx + ",0a" + rx + "," + ry + " 0 1,0 " + -2 * rx + ",0Z", svg = el.querySelector(".tr-cer");
    svg.setAttribute("viewBox", "0 0 " + sw + " " + sh);
    svg.innerHTML = '<path class="tr-kar" fill-rule="evenodd" d="M0,0H' + sw + "V" + sh + "H0Z" + oval + '"/><g class="tr-halka">' + trCizgiler(hx, hy, rx, ry, 8, 20) + "</g>";
  }
  // Başlığın altındaki tek satır açıklama
  const TR_ACIK = {
    "Yüzünü çerçeveye al": "Telefonu göz hizasında, kol boyuna yakın tut", "Kameraya düz bak": "Başını dik tut, ekranın ortasına bak", "Sabit tut…": "Çekiliyor", "Telefonu sabit tut": "Görüntü bulanık, biraz bekle",
    "Başını yavaşça sağa çevir": "Gözlerin ekranda kalsın", "Şimdi diğer yana çevir": "Aynı şekilde, yavaşça", "Biraz yaklaş": "Yüzün çerçeveyi doldursun", "Telefonu biraz uzaklaştır": "Yüzün çerçeveye sığsın",
    "Yüzünü çerçevenin ortasına al": "Telefonu göz hizasında tut", "Işık yetersiz, aydınlık bir yere geç": "Işık yüzüne önden gelsin", "Çerçevede yalnızca sen ol": "Birden fazla yüz görünüyor"
  };
  function trYaz(m) { const el = document.getElementById("av-yon"), a = document.getElementById("av-acik"); if (el) el.textContent = m; if (a) a.textContent = TR_ACIK[m] || ""; }
  // Mesaj: en az yarım saniye aynı kalır; aday mesaj değişse de bu süre dolmadan yazılmaz
  function trMesaj(T, m) {
    T.aday = m; const now = performance.now();
    if (T.goster === m || now - T.gosterT < TR.mesajMs) return;
    T.goster = m; T.gosterT = now; trYaz(m);
  }
  // Elle çekimdeki neden en az 1,5 sn ekranda kalır
  function trZorla(T, m) { T.goster = ""; T.gosterT = 0; trMesaj(T, m); T.gosterT = performance.now() + 1000; }
  function trAdimCiz(T) {
    document.querySelectorAll(".tr-adim li").forEach((li, i) => { li.classList.toggle("on", i === T.adim); li.classList.toggle("ok", i < T.adim); });
    const e = document.querySelector("[data-av-elle]"); if (e) e.hidden = true; trOk(0);
    T.adimT = performance.now(); T.okT = 0; T.en = null; trDolum(0); T.goster = ""; T.gosterT = 0;
  }
  function trHazirYaz(m, ayrinti) {
    const el = trEl(); if (!el) return; if (m === null) { el.classList.remove("tr-bekler"); el.classList.add("tr-acildi"); return; }
    trYaz(m); const a = document.getElementById("av-acik"); if (a) a.textContent = ayrinti || "";
  }
  // Tarama ekranının iskeleti; oluşturma beklenirken de aynı ekran kalır
  function trKur(durum) {
    const kok = document.createElement("div"); kok.id = "av-tr"; kok.className = "tr " + durum; kok.setAttribute("role", "dialog"); kok.setAttribute("aria-label", "Yüz tarama");
    kok.innerHTML = '<video id="av-video" playsinline muted autoplay></video><svg class="tr-cer" aria-hidden="true"></svg>' +
      '<div class="tr-bas"><button class="clear-btn" data-av-tr-kapat aria-label="Vazgeç">' + I.x + "</button><b>Yüz tarama</b></div>" +
      '<i class="tr-ok" data-y="0" aria-hidden="true">' + I.chev + I.chev + '</i><i class="tr-tamam" aria-hidden="true">' + I.check + "</i>" +
      '<div class="tr-alt"><div class="tr-metin" aria-live="polite"><p class="tr-yon" id="av-yon"></p><p class="tr-acik" id="av-acik"></p></div>' +
      '<ol class="tr-adim">' + TR_ADIM.map((a, i) => "<li><i>" + (i + 1) + I.check + "</i>" + a + "</li>").join("") + "</ol>" +
      '<div class="tr-dug"><button class="btn line block" data-av-elle hidden>Elle çek</button><p class="tr-not">' + I.kilit + "Fotoğrafların saklanmaz</p></div></div>";
    document.body.appendChild(kok); document.body.classList.add("tr-acik"); trCerceve({}); return kok;
  }
  async function avTaraBasla(rizaVar) {
    if (!rizaVar) { const q = id => (document.getElementById(id) || {}).checked; if (!q("av-ayd") || !q("av-riza")) { toast(q("av-ayd") ? "Devam etmek için açık rıza kutusunu işaretle" : "Devam etmek için iki kutuyu da işaretle"); return; } }
    if (!TASLAK) return;
    avTaraDur(AVT); closeSheet(true);
    trKur("tr-bekler"); pencereKaydi(); trYaz("Kamera hazırlanıyor");
    const T = AVT = { kareler: [], adim: 0, ek: { k: 1 }, d: {}, t0: performance.now() };
    T.yol = () => avTaraDur(T); window.addEventListener(PATHS ? "popstate" : "hashchange", T.yol);
    // Hazırlık: kamera izni ve yüz algılama birlikte; 10 sn'yi geçerse ne beklendiği yazılır
    const bekle = { kamera: true, yuz: true };
    T.saat = setInterval(() => {
      if (T.bitti || performance.now() - T.t0 < 10000) return;
      trHazirYaz("Hazırlanıyor", bekle.kamera ? "Kamera izni bekleniyor. İzin penceresi çıktıysa İzin Ver'e dokun." : "Yüz algılama yükleniyor. İnternet bağlantın yavaşsa biraz sürebilir.");
    }, 500);
    const kamera = (async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("kamera yok");
      // En yüksek çözünürlük: dikey 3:4 (1440x1920'ye kadar); telefon vermezse eldeki en iyisi
      const a = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1440 }, height: { ideal: 1920 }, aspectRatio: { ideal: 0.75 } }, audio: false });
      bekle.kamera = false; T.d.kameraMs = Math.round(performance.now() - T.t0); return a;
    })();
    const yuzP = mpYukle().then(f => { bekle.yuz = false; T.d.yuzMs = Math.round(performance.now() - T.t0); return f; });
    try { T.akis = await kamera; } catch (e) { yuzP.catch(() => {}); if (AVT === T) avTaraHata(T, "Kamera açılamadı. Ayarlar'dan Dipbu'ya kamera izni verip yeniden dene."); else avTaraDur(T); return; }
    if (AVT !== T) { avTaraDur(T); return; }
    const vid = document.getElementById("av-video"); vid.srcObject = T.akis; try { await vid.play(); } catch (e) {}
    let yuz; try { yuz = await yuzP; } catch (e) { if (AVT === T) avTaraHata(T, "Yüz tarama şu an açılamadı. İnternetini kontrol edip yeniden dene."); else avTaraDur(T); return; }
    if (AVT !== T || !trEl()) { avTaraDur(T); return; }
    T.d.hazirMs = Math.round(performance.now() - T.t0); T.d.kaynak = MP_OLCUM && MP_OLCUM.kaynak; T.d.cozunurluk = vid.videoWidth + "x" + vid.videoHeight;
    try { console.log(JSON.stringify(Object.assign({ olay: "tarama-hazir" }, T.d))); } catch (e) {}
    clearInterval(T.saat); trHazirYaz(null); trCerceve(T); trAdimCiz(T); trMesaj(T, "Yüzünü çerçeveye al");
    T.boyut = () => trCerceve(T); window.addEventListener("resize", T.boyut);
    const kc = document.createElement("canvas"); kc.width = 720; kc.height = 960; const kg = kc.getContext("2d");
    let sonT = -1, kayipT = 0;
    // Ekrandaki baş çerçevesinin merkezi, videoda nereye düşer (önizleme ayna)
    const ekrandan = () => { const E = T.ekran; return { x: 1 - (E.hx - E.v.x) / E.v.g, y: (E.hy - E.v.y) / E.v.b }; };
    const algila = (ts, elle) => {
      // Algılama bölgesi: baş çerçevesinin çevresi (genişliğin %70'i) ya da yüz büyükse tam kare; 720x960'a küçültülür
      const vw = vid.videoWidth, vh = vid.videoHeight, m = ekrandan();
      let w = vw * T.ek.k, h = w * 4 / 3; if (h > vh) { h = vh; w = h * 3 / 4; }
      const x = Math.max(0, Math.min(vw - w, m.x * vw - w / 2)), y = Math.max(0, Math.min(vh - h, m.y * vh - h / 2));
      kg.drawImage(vid, x, y, w, h, 0, 0, 720, 960);
      const bul = m => { try { return m.detectForVideo(kc, ts); } catch (e) { return null; } }, bos = r => !(r && r.faceLandmarks && r.faceLandmarks.length);
      let r = bul(yuz);
      // 4 sn yüz bulunamazsa aynı kareye işlemciyle de bakılır; o bulursa tarama işlemciyle sürer
      if (bos(r) && ts - T.adimT > 4000) {
        if (!T.islemci) { T.islemci = 1; mpIslemci().then(f => { T.yedek = f; }, () => {}); }
        else if (T.yedek && T.yedek !== yuz && (elle || ts - (T.yedekT || 0) > 1500)) {
          T.yedekT = ts; const y = bul(T.yedek);
          if (!bos(y)) { r = y; yuz = T.yedek; MP_YUZ = Promise.resolve(yuz); try { console.log(JSON.stringify({ olay: "tarama-islemci" })); } catch (e) {} }
        }
      }
      const L = ((r && r.faceLandmarks) || []).map(p => p.map(q => ({ x: (x + q.x * w) / vw, y: (y + q.y * h) / vh, z: q.z })));
      // Hızlı hareketde model aynı yüzü bir an iki kez görebiliyor (gerçek modelle ölçüldü): merkezleri üst üste binen iki yüz tek sayılır
      if (L.length === 2) {
        const o = L.map(p => { const g = Math.abs(p[454].x - p[234].x); return { g, x: (p[454].x + p[234].x) / 2, y: p[1].y }; });
        if (Math.hypot(o[0].x - o[1].x, o[0].y - o[1].y) < 0.5 * Math.max(o[0].g, o[1].g)) return [o[0].g >= o[1].g ? L[0] : L[1]];
      }
      return L;
    };
    // Bir yüz için yumuşatılmış ölçüler (birkaç kare üstünden): genişlik, merkez, burun konumu
    const olc = p => {
      const a = p[234], b = p[454], burun = p[1], sol = Math.min(a.x, b.x), gen = Math.abs(b.x - a.x), k = yuzKutu(p);
      return { gen, r: gen > 0 ? (burun.x - sol) / gen : 0.5, cx: sol + gen / 2, cy: (k.y0 + k.y1) / 2 };
    };
    const yumusat = o => { const s = T.s, a = 0.35; if (!s) return (T.s = Object.assign({}, o)); for (const k in o) s[k] += a * (o[k] - s[k]); return s; };
    const cek = (p, s) => {
      const en = T.en || { c: vid, p };   // sabit beklerken saklanan en iyi kare; elle çekimde o anki kare
      T.kareler.push(avKare(en.c, en.p));
      if (T.adim === 0) T.tam = avKareTam(en.c);
      else if (T.adim === 1) T.yan = s.r < 0.5 ? -1 : 1;
      avOnay(); T.adim++;
      if (T.adim >= 3) { const k = T.kareler.concat(T.tam ? [T.tam] : []); avTaraDur(T); avUret(k); return true; }
      trAdimCiz(T); return false;
    };
    // Elle çek: o anki kare denetlenir; yüz yoksa, bulanıksa ya da karanlıksa nedeni söylenir
    T.elle = () => {
      if (T.bitti) return;
      const L = algila(performance.now() + 0.001, true);
      if (L.length !== 1) { trZorla(T, L.length > 1 ? "Çerçevede yalnızca sen ol, yeniden çek" : "Yüz algılanamadı. Yüzün çerçevede görünsün, yeniden çek"); return; }
      const p = L[0];
      if (avIsik(vid, p).parlak < TR.isikAlt) { trZorla(T, "Işık yetersiz. Aydınlık bir yere geçip yeniden çek"); return; }
      if (avKeskin(vid, p) < TR.keskin) { trZorla(T, "Fotoğraf bulanık çıktı. Telefonu sabit tutup yeniden çek"); return; }
      T.en = null; cek(p, olc(p));
    };
    const dongu = () => {
      if (T.bitti || AVT !== T || !trEl()) { avTaraDur(T); return; }
      const ts = performance.now();
      if (vid.readyState >= 2 && ts > sonT) {
        sonT = ts; const L = algila(ts), el = trEl();
        if (ts - T.adimT > TR.elleMs) { const e = el.querySelector("[data-av-elle]"); if (e && e.hidden) e.hidden = false; }
        let hizali = false, don = 0;
        if (L.length > 1) { trMesaj(T, "Çerçevede yalnızca sen ol"); T.okT = 0; }
        else if (!L.length) {
          T.okT = 0; if (!kayipT) kayipT = ts;
          // Yüz bulunamıyorsa algılama bölgesi tam kare ile orta bölge arasında gidip gelir
          if (ts - kayipT > 1000) { T.ek.k = T.ek.k === 1 ? TR.kirp : 1; kayipT = ts; T.s = null; }
          if (ts - kayipT > 300 || !T.s) trMesaj(T, T.adim === 0 ? "Yüzünü çerçeveye al" : "Yüzün görünmüyor, kameraya biraz dön");
        } else {
          kayipT = 0; const p = L[0], s = yumusat(olc(p));
          // Yüz büyüyünce tam kareye, küçülünce orta bölgeye (histerezisli)
          if (T.ek.k !== 1 && s.gen > 0.5) T.ek.k = 1; else if (T.ek.k === 1 && s.gen < 0.4) T.ek.k = TR.kirp;
          // Uzaklık durumları histerezisli
          if (T.yakin ? s.gen < TR.yakinCik : s.gen < TR.yakinGir) T.yakin = true; else T.yakin = false;
          if (T.uzak ? s.gen > TR.uzakCik : s.gen > TR.uzakGir) T.uzak = true; else T.uzak = false;
          const m = ekrandan(), dx = Math.abs(s.cx - m.x), dy = Math.abs(s.cy - m.y);
          const ortaGir = T.kenar ? 0.1 : 0.14; T.kenar = dx > ortaGir || dy > ortaGir * 1.1;
          const isik = avIsik(vid, p);
          if (isik.parlak < TR.isikAlt) { trMesaj(T, "Işık yetersiz, aydınlık bir yere geç"); T.okT = 0; }
          else if (isik.ort > TR.isikUst) { trMesaj(T, "Yüzüne sert ışık geliyor, biraz yön değiştir"); T.okT = 0; }
          else if (T.yakin) { trMesaj(T, "Biraz yaklaş"); T.okT = 0; }
          else if (T.uzak) { trMesaj(T, "Telefonu biraz uzaklaştır"); T.okT = 0; }
          else if (T.adim === 0) {
            if (T.kenar) { trMesaj(T, "Yüzünü çerçevenin ortasına al"); T.okT = 0; }
            else if (Math.abs(s.r - 0.5) > (T.okT ? TR.duzGir + 0.03 : TR.duzGir)) { trMesaj(T, "Kameraya düz bak"); T.okT = 0; }
            else {
              hizali = true;
              // Sabitlik: çapadan sapma küçükse süre işler; 0,7 sn dolunca çekilir (bulanıksa beklemeye devam)
              if (!T.okT || Math.abs(s.cx - T.cap.cx) > 0.03 || Math.abs(s.cy - T.cap.cy) > 0.03 || Math.abs(s.gen / T.cap.gen - 1) > 0.08) { T.okT = ts; T.en = null; T.cap = { cx: s.cx, cy: s.cy, gen: s.gen }; }
              trMesaj(T, "Sabit tut…");
              avEnIyi(T, vid, p, true);
              if (ts - T.okT >= TR.sabitMs) {
                if (!T.en) { trMesaj(T, "Telefonu sabit tut"); T.okT = ts; }
                else if (cek(p, s)) return;
              }
            }
          } else {
            // Yana dönüş: geniş tolerans; ikinci yan, ilkinin tersi
            const yanda = s.r < TR.yanGir || s.r > 1 - TR.yanGir, dogruYan = T.adim === 1 || (T.yan < 0 ? s.r > 0.5 : s.r < 0.5);
            // Halka: başın döndüğü yanda, dönüş kadar (ekran ayna: burun karede solda ise ekranda sağda)
            don = dogruYan ? (s.r < 0.5 ? 1 : -1) * Math.min(1, Math.max(0, (Math.abs(s.r - 0.5) - 0.05) / (0.45 - TR.yanGir))) : 0;
            if (T.adim === 1 && don < 0 && don > -0.8) don = 0;   // ilk yanda ok sağı gösterir; sola dönüş de kabul edilir ama ancak belirginleşince çizilir
            trOk(T.adim === 1 ? 1 : T.yan < 0 ? -1 : 1);
            if (yanda && dogruYan) {
              hizali = true; if (!T.okT) { T.okT = ts; T.en = null; } trMesaj(T, "Sabit tut…"); avEnIyi(T, vid, p, false);
              if (ts - T.okT >= TR.yanMs) { if (!T.en) { trMesaj(T, "Telefonu sabit tut"); T.okT = ts; } else if (cek(p, s)) return; }
            } else { T.okT = 0; trMesaj(T, T.adim === 1 ? "Başını yavaşça sağa çevir" : "Şimdi diğer yana çevir"); }
          }
        }
        if (T.adim) trDolum(Math.abs(don), don < 0 ? -1 : 1); else trDolum(hizali && T.okT ? (ts - T.okT) / TR.sabitMs : 0);
      }
      T.raf = requestAnimationFrame(dongu);
    };
    T.raf = requestAnimationFrame(dongu);
  }
  const avBekleHtml = (bas, m, sn) => '<div class="av-s"><h2 id="sheet-t">' + bas + '</h2><div class="mnk-bekle" aria-live="polite"><i class="nokta"><b></b><b></b><b></b></i><p>' + m + "</p><small>" + sn + "</small></div></div>";
  async function avUret(kareler) {
    if (!TASLAK) return;
    const K = TASLAK;
    // Beklerken tarama ekranı kalır: ovalde önden çekilen kare (yalnızca bellekte). Kapatılırsa sonuç yine pencerede açılır
    const el = trKur("tr-isler"), W = {}; el.insertAdjacentHTML("afterbegin", '<img class="tr-foto" src="' + esc(kareler[0]) + '" alt="">');
    AVT = W; W.yol = () => avTaraDur(W); window.addEventListener(PATHS ? "popstate" : "hashchange", W.yol); W.boyut = () => trCerceve(W); window.addEventListener("resize", W.boyut);
    trYaz("Avatarın oluşturuluyor"); document.getElementById("av-acik").textContent = "Yaklaşık 20 sn sürer";
    el.querySelectorAll(".tr-adim li").forEach(li => li.classList.add("ok"));
    const j = await avCagir("", { kisi: K.id, cins: K.k, boy: K.boy, kilo: K.kilo, kareler, riza: RIZA_SURUM }, 90000);
    avTaraDur(W); if (TASLAK !== K) return;
    if (j.plusGerek) { avPlusPencere("Avatar"); return; }
    if (j.giris) { closeSheet(true); if (uyelikAcik()) uyeOlPencere(); return; }
    if (j.hata || !Array.isArray(j.adaylar) || !j.adaylar.length) { avTaraHata(null, j.hata || "Avatar oluşturulamadı. Biraz sonra yeniden dene."); return; }
    track("avatar_aday", {});
    // Aday ekranı (21 Aralık 2026): her aday tam genişlikte; solda yüzü yakından, sağda tüm boy — büyütmeden karşılaştırılır.
    // Üstte taramadaki kendi fotoğrafı (yalnızca bu cihazda, bellekte; sunucuda saklanmaz).
    openSheet('<div class="av-s"><h2 id="sheet-t">Sana en çok benzeyeni seç</h2>' +
      '<div class="av-ben"><img src="' + esc(kareler[0]) + '" alt="Taramadaki fotoğrafın"><span>Taramadaki fotoğrafın</span></div><div class="av-adaylar">' +
      j.adaylar.map((u, i) => '<div class="av-aday">' + (j.etiketler && j.etiketler[i] ? '<p class="av-etiket">' + esc(j.etiketler[i]) + "</p>" : "") + '<div class="av-aday-g"><div class="av-yakin"><img src="' + esc(u) + '" alt="' + (i + 1) + '. aday, yüz yakından" decoding="async"></div>' +
        '<div class="av-boy"><img src="' + esc(u) + '" alt="' + (i + 1) + '. aday, tüm boy" decoding="async"></div></div>' +
        '<button class="btn accent block" data-av-aday="' + i + '">' + (j.etiketler && j.etiketler[i] ? esc(j.etiketler[i].split(" ")[0]) + " adayını seç" : (i + 1) + ". adayı seç") + "</button></div>").join("") + "</div>" +
      '<p class="note">İkisi de benzemediyse ışığı iyi bir yerde, yüzün tam görünürken yeniden tara.</p><button class="btn line block" data-av-tara-yeniden>Yeniden tara</button><button class="btn block ghost" data-close-sheet>Vazgeç</button></div>');
  }
  async function avAdaySec(i) {
    const K = TASLAK; if (!K) return;
    openSheet(avBekleHtml("Avatar", "Kaydediliyor…", ""));
    const j = await avCagir("/sec", { kisi: K.id, aday: i });
    if (TASLAK !== K) return;
    if (j.hata || !j.av) { avTaraHata(null, j.hata || "Avatar kaydedilemedi. Yeniden dene."); return; }
    K.av = j.av;
    const v = kisiBul(K.id);
    if (v) { v.av = j.av; v.boy = K.boy; v.kilo = K.kilo; if (K.ad) v.ad = K.ad; }
    else { const kayit = JSON.parse(JSON.stringify(K)); delete kayit.yeni; KISILER.push(kayit); }
    kisiKaydet(); closeSheet(true); track("avatar_olustu", {});
    const don = AV_DON && Date.now() - AV_DON.t < 30 * 60e3 ? AV_DON.h : ""; AV_DON = null;
    if (don) { delete K.yeni; toast("Avatar hazır"); go(don); return; }   // ürün sayfasından gelindi: oraya dönülür
    toast("Avatar hazır: Dipbu AI'da “Kendinde gör”le kombinleri üstünde gör");
    if (K.yeni) { delete K.yeni; go("#/kisi/" + K.id); } else soft();
  }
  async function avSil(onay) {
    const K = TASLAK; if (!K || !avVar(K)) return;
    if (!onay) { openSheet('<div class="av-s"><h2 id="sheet-t">Avatar silinsin mi?</h2><p>' + esc(K.ad || "Bu kişi") + " için oluşturulan avatar ve Kendinde gör görselleri bu hesaptan silinir. İstersen sonra yeniden oluşturabilirsin.</p>" +
      '<button class="btn accent block" data-av-sil-onay>Avatarı sil</button><button class="btn block ghost" data-close-sheet>Vazgeç</button></div>'); return; }
    const j = await avCagir("/sil", { kisi: K.id });
    if (j.hata && !/bulunamad/i.test(j.hata)) { closeSheet(true); toast(j.hata); return; }
    delete K.av; const v = kisiBul(K.id); if (v) { delete v.av; kisiKaydet(); }
    closeSheet(true); toast("Avatar silindi"); soft();
  }
  // Kişi silinince ya da çocuk kişiye çevrilince sunucudaki avatar da silinir (cevap beklenmez)
  const avSunucuSil = k => { if (avVar(k) && UYE) avCagir("/sil", { kisi: k.id }).catch(() => {}); };

  /* --- Kendinde gör (ürün sayfası, 24 Aralık 2026): kombin kurmadan yalnızca o ürün, 2 jeton ---
     Ürün uygun mu, kategoriden ve adından kendiliğinden belirlenir. Aşağıdaki işlev api/giyilir.js'tekinin aynısıdır (test denetler);
     sunucu da ürünü katalogdan okuyup aynı kuralı uygular. Kombin yerine { tek: ürün } gider. */
  function giyilirRol(p, ad, g) {
    const R = { gomlek: "ust", tisort: "ust", bluz: "ust", triko: "ust", sweat: "ust", tesettur: "tek", pantolon: "alt", elbise: "tek", takim: "takim", altust: "takim", spor: "spor", ceket: "ceket", mont: "dis", ayakkabi: "ayak", bot: "ayak", canta: "canta" };
    let r = Object.prototype.hasOwnProperty.call(R, p) ? R[p] : ""; g = g || [];
    if (!r || g.includes("cocuk") || !(g.includes("kadin") || g.includes("erkek"))) return "";
    const t = " " + String(ad || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ") + " ", v = re => re.test(t);
    if (v(/ (cocuk|bebek|kiz cocuk|erkek cocuk|kids|hamile|maternity|lohusa|emzirme) | \d+ (yas|ay) /)) return "";
    if (r === "canta") return v(/ (cuzdan|cuzdani|kartlik|kartligi|wallet|kalem|kalemlik|beslenme|valiz|valizi|bavul|kabin boy|trolley|kilif|kilifi|okul|kedi|kopek|evcil|makyaj|kozmetik|organizer|matara|suluk|aski|askisi|anahtarlik|saklama|hurc|termos|sogutucu) /) ? "" : r;
    if (r === "ayak") return v(/ (bagcik|bagcigi|tabanlik|tabanligi|bakim|krem|kremi|boya|boyasi|sprey|spreyi|cekecek|cekecegi|firca|fircasi|panduf|patik|patigi|ev botu|ev ayakkabisi|ev terligi|corap|corabi|deniz ayakkabisi)(?! detay) /) ? "" : r;
    if (v(/ (mayo\w*|bikini\w*|tankini\w*|trikini\w*|hasema\w*|deniz|yuzme|yuzucu|swim\w*|plaj|beach\w*|pareo|sutyen\w*|bra|bralet\w*|bustiyer\w*|jartiyer\w*|kulot\w*|string|tanga|boxer|boyshort|babydoll|fantezi|jupon\w*|kombinezon\w*|body|bodysuit\w*|gecelik\w*|sabahlik\w*|pijama\w*|ic giyim|ic camasir\w*|ic etek|korse|corset|atlet|fanila) /) && !v(/ korse (detay|gorunum)\w* | atlet (elbise|detay\w*) /)) return "";
    if (v(/ \d+ (li|lu) (set|seti|paket) /) || (r === "alt" && v(/ (mikro|micro) /))) return "";
    if (v(/ (transparan|seffaf|file|fileli|sheer|see through) /)) return "";
    if (v(/ (corap|corabi|kemer|kemeri|kravat|kravati|papyon|eldiven|eldiveni|sapka|sapkasi|bere|beresi|atki|atkisi|sal|sali|yaka aksesuari|aksesuarlari|suluk|matara|havlu|havlusu|bileklik|bandi|mat|mati) $/)) return "";
    const set = v(/ (takimi?|iki parca|two piece|outfit set|sweat set|esofman takimi) /) && !v(/ (milli takim\w*|takim (elbise\w*|yele\w*|pantolon\w*|ceket\w*)|takim taraftar) /);
    if (r === "elbise" || r === "tek") return v(/ (etek|etegi|sort etek) /) && !v(/ elbise\w* | tulum\w* /) ? "alt" : set ? "takim" : r;
    if (r === "spor") return v(/ (forma|formasi|jersey) /) ? "ust" : set ? "takim" : v(/ (tayt\w*|legging\w*|sort|sortu|esofman alti|alti|jogger|pantolon\w*|pant|pants|etek|etegi) /) ? "alt" : v(/ (ustu|ust|tisort\w*|t shirt|tshirt|sweatshirt\w*|hoodie|ceket\w*|polo) /) ? "ust" : "";
    if (r === "ust" || r === "alt") return set ? "takim" : r;
    return r;
  }
  const tekVar = x => !!(x && !x.tuk && x.img && /^https:\/\//.test(x.img) && giyilirRol(x.p, x.n, x.g));
  const tekFiyat = () => avPlus() ? KENDINDE_JETON + " jeton" : "Plus";
  const tekDugme = x => '<button class="btn line it-ken" data-av-urun="' + esc(x.id) + '">Kendinde gör<span class="jt-1">' + tekFiyat() + "</span></button>";
  const kbKisiler = kb => kb.tek ? KISILER.filter(k => avVar(k) && k.k !== "cocuk" && (kb.tek.g || []).includes(k.av.cins)) : avKisiler(kb.cins);
  let AV_KB = null, AV_DON = null;   // AV_KB: Kendinde gör'ün açık olduğu kombin ya da ürün · AV_DON: avatar oluşunca dönülecek ürün sayfası
  // Girişten sonra ürün sayfasında kaldığı yerden sürer
  function tekSurdur(id, n) {
    const x = parse(routeNow()).params.p === id && urunId(id);
    if (x && tekVar(x)) kendindeBasla({ tek: x }); else if ((n || 0) < 30) setTimeout(() => tekSurdur(id, (n || 0) + 1), 300);
  }
  // Avatarı olmayan: ürüne uyan kişi varsa onun sayfası, yoksa yeni kişi; avatar oluşunca ürüne dönülür
  function tekAvatar(kb) {
    const x = kb.tek, g = x.g || [], k = KISILER.find(y => g.includes(y.k));
    closeSheet(true); go(k ? "#/kisi/" + k.id : "#/kisi/yeni?k=" + (g.includes("kadin") ? "kadin" : "erkek")); AV_DON = { h: itemHref(x), t: Date.now() };
  }

  // --- Kendinde gör (Dipbu AI panosu) ---
  const kendindeDugme = () => '<button class="btn line pano-manken pano-kendinde" data-av-kendinde>' + (avPlus() ? I.spark : I.kilit) + 'Kendinde gör<span class="jt-1">' + (avPlus() ? KENDINDE_JETON + " jeton" : "Plus") + "</span></button>";
  async function kendindeBasla(kb) {
    if (!kb) return;
    AV_KB = kb;
    if (!UYE) { avPlusPencere("", kb.tek); return; }
    if (!await plusBak()) { avPlusPencere("", kb.tek); return; }
    const l = kbKisiler(kb);
    if (!l.length && kb.tek) {
      const g = kb.tek.g || [], kim = g.includes("kadin") && g.includes("erkek") ? "" : g.includes("kadin") ? "kadın " : "erkek ";
      openSheet('<div class="av-s"><h2 id="sheet-t">Önce avatarını oluştur</h2><p>' + (NATIVE ? "Bu ürün için " + kim + "bir kişinin avatarı gerekli." : "Avatarı Dipbu uygulamasında yüzünü tarayarak oluşturursun; sonra burada da kullanılır." + (magazaYok() ? " Uygulama çok yakında App Store ve Google Play'de." : "")) + "</p>" +
        (NATIVE ? '<button class="btn accent block" data-av-tekav>Avatar oluştur</button>' : "") + '<button class="btn block ghost" data-close-sheet>Kapat</button></div>');
      return;
    }
    if (!l.length) {
      openSheet('<div class="av-s"><h2 id="sheet-t">Önce avatarını oluştur</h2><p>' + (NATIVE ? "Profilim → Kişilerim'de " + (kb.cins === "kadin" ? "kadın" : "erkek") + " bir kişi seç ya da ekle; boyunu ve kilonu yazıp yüzünü tara." : "Avatarı Dipbu uygulamasında, Profilim → Kişilerim'den yüzünü tarayarak oluşturursun; sonra burada da kullanılır." + (magazaYok() ? " Uygulama çok yakında App Store ve Google Play'de." : "")) + "</p>" +
        (NATIVE ? '<button class="btn accent block" data-av-git="#/profil">Kişilerim\'e git</button>' : "") + '<button class="btn block ghost" data-close-sheet>Kapat</button></div>');
      return;
    }
    if (l.length === 1) { kendindeUret(kb, l[0]); return; }
    openSheet('<div class="av-s"><h2 id="sheet-t">Kimin üstünde görelim?</h2><div class="av-kisiler">' +
      l.map(k => '<button class="av-kisi" data-av-kisi="' + esc(k.id) + '"><img src="' + esc(avAdres(k.av.t)) + '" alt="" decoding="async"><b>' + esc(k.ad) + "</b></button>").join("") + "</div>" +
      '<button class="btn block ghost" data-close-sheet>Vazgeç</button></div>');
  }
  let AV_M = null;   // { durum, kb, kisi, urunler, kullan, resim, hata, kaydedildi }
  function kendindeHtml(M) {
    const bas = '<h2 id="sheet-t">' + esc(M.kisi.ad) + " üstünde</h2>", tek = M.kb.tek, liste = tek ? "" : mnkSerit(M);
    const not = '<p class="note">Yapay zekâyla oluşturulmuş temsili görsel. Renk ve kesim üründen farklı olabilir. Yalnızca sen görürsün.</p>';
    if (M.durum === "yukleniyor") return '<div class="mnk-s av-sonuc">' + bas + '<div class="mnk-bekle" aria-live="polite"><i class="nokta"><b></b><b></b><b></b></i><p>Hazırlanıyor…</p><small>Yaklaşık 10 sn</small></div>' + liste + not + "</div>";
    if (M.durum === "hata") return '<div class="av-sonuc">' + bas + '<p class="kmb-hata" role="alert">' + esc(M.hata) + '</p><div class="kmb-dug"><button class="btn accent" data-av-yeniden>Yeniden dene</button><button class="btn line" data-close-sheet>Kapat</button></div></div>';
    return '<div class="mnk-s av-sonuc">' + bas + '<figure class="mnk-f"><img src="' + esc(apiGorsel(M.resim)) + '" alt="' + esc((tek ? "Ürünün " : "Kombinin ") + M.kisi.ad + " avatarında yapay zekayla oluşturulmuş görseli") + '" decoding="async"></figure>' + liste + hakKalanHtml("manken") + not + bildirHtml("kendinde", M.resim) +
      (tek ? "" : '<button class="btn accent block mnk-kaydet" data-av-kaydet' + (M.kaydedildi ? ' aria-disabled="true"' : "") + ">" + I.kaydet + (M.kaydedildi ? "Kaydedildi" : "Kombini kaydet") + "</button>") +
      '<button class="btn block ghost" data-close-sheet>Kapat</button></div>';
  }
  const kendindeCiz = M => { const sh = document.querySelector("#sheet .sheet"); if (AV_M === M && sh && sh.querySelector(".av-sonuc")) sh.innerHTML = '<div class="sheet-grab"></div>' + kendindeHtml(M); };
  async function kendindeUret(kb, k) {
    const x = kb.tek, urunler = x ? [{ img: x.img, u: x.u, ad: x.n, b: x.b, k: x.p, rol: giyilirRol(x.p, x.n, x.g) }] : mankenUrunleri(kb, kbKaynak());
    if (!x && urunler.length < 2) { toast("Kendinde göstermek için fotoğraflı en az iki parça (biri giysi) gerekli"); return; }
    if (AV_M && AV_M.durum === "yukleniyor" && document.querySelector("#sheet .av-sonuc .mnk-bekle")) return;   // çift dokunuş
    const M = AV_M = { durum: "yukleniyor", kb, kisi: k, urunler, kullan: x ? urunler : mankenKullan(urunler) };
    openSheet(kendindeHtml(M)).don = () => {   // üründen geri dönüldü
      if (M.bitti || (!x && AI.kb !== kb)) return false;
      AV_M = M; if (M.durum !== "yukleniyor" && document.querySelector("#sheet .mnk-bekle")) kendindeCiz(M);
    };
    try {
      const ctrl = typeof AbortController === "function" ? new AbortController() : null, zt = setTimeout(() => ctrl && ctrl.abort(), 90000);
      let r; try {
        r = await fetch(MANKEN_API, { method: "POST", headers: apiBaslik(), signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify(x ? { avatar: k.id, tek: { s: x.s, p: x.p, u: x.u }, gal: galTarif(kb) } : { cins: kb.cins, avatar: k.id, urunler: urunler.map(u => ({ img: u.img, ad: u.ad, m: u.b || "", k: u.k, rol: u.rol, o: adresKok(u.u) })), gal: galTarif(kb) }) });
      } finally { clearTimeout(zt); GAL = null; }
      const j = await r.json().catch(() => ({}));
      if (r.status === 429 && j && j.limit) {
        if (AV_M === M) AV_M = null; M.bitti = true;
        if (j.plusGerek) { avPlusPencere("", x); return; }
        hakLimitOldu(j); jetonPencere({ bitti: true, mesaj: j.hata, odeme: !!j.odeme, sonra: () => kendindeUret(kb, k) }); return;
      }
      if (r.status === 404 && j.avatarYok) {   // avatar bu hesapta yok (başka cihazdan silinmiş ya da önceki hesapta kalmış): "Yeniden dene" değil, avatar oluşturma gösterilir
        delete k.av; kisiKaydet(); const acik = AV_M === M && document.querySelector("#sheet .av-sonuc"); if (AV_M === M) AV_M = null; M.bitti = true; if (acik) kendindeBasla(kb); return;
      }
      if (!r.ok || !j.resim) throw Object.assign(new Error(j.hata || "Görsel oluşturulamadı. Biraz sonra yeniden dene."), { img: j.img });
      if (j.hak) hakKaydet(j.hak);
      if (Array.isArray(j.kullanilan)) M.kullan = urunler.filter(u => j.kullanilan.includes(u.img));
      await new Promise((ok, no) => { const im = new Image(); im.onload = ok; im.onerror = () => no(new Error("Görsel yüklenemedi. Yeniden dene.")); im.src = j.resim; });
      M.durum = "tamam"; M.resim = j.resim;
      track("kendinde", { yeni: j.yeni ? 1 : 0, parca: M.kullan.length, urun: x ? 1 : 0 });
    } catch (e) {
      M.durum = "hata"; M.hata = e && e.name === "AbortError" ? "Yanıt gecikti. Yeniden dene." : String((e && e.message) || "Görsel oluşturulamadı.");
      if (/Failed to fetch|NetworkError|Load failed|network/i.test(M.hata)) M.hata = "Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene.";
      track("kendinde_hata", { hata: M.hata.slice(0, 60) });
    }
    kendindeCiz(M);
  }
  // Görsel gelince kombin kaydedilir; kayıtlı kombinin kapağı bu görsel olur
  function kendindeKaydet() {
    const M = AV_M; if (!M || M.durum !== "tamam" || M.kaydedildi || !M.kb || M.kb !== AI.kb) return;
    if (!kombinKaydet(M.kb)) return;
    const k = M.kb.kid && KOMBINLER.find(x => x.id === M.kb.kid);
    if (k) { k.mnk = { resim: M.resim, kul: M.kullan.map(u => u.img) }; kombinlerKaydet(); }
    M.kaydedildi = true; GK_YENILE = true; track("kendinde_kaydet", {}); kendindeCiz(M);
  }
  /* ===== Görsellerim (24 Aralık 2026) =====
     Üyenin Mankende gör ve Kendinde gör görselleri; sunucu görsel hazır olunca kendiliğinden yazar (api/galeri.js), istekle yalnızca neyin
     görseli olduğu gider (galTarif). Liste cihazda saklanmaz: her girişte hesaptan okunur, çıkışta bellekte de kalmaz. Fiyat yazılmaz; ürüne
     ya da kombine gidilince güncel fiyat ve stok görünür. */
  let GAL = null, GAL_SEC = null;   // GAL: { h: hesap, l, t, hata, yuk } · GAL_SEC: seçme açıkken seçilen kimlikler
  function galTarif(kb) {
    const x = kb.tek; if (x) return { u: { id: x.id, s: x.s, p: x.p, u: x.u, n: x.n, b: x.b, img: x.img } };
    const slotlar = kb.slotlar ? kbSlotlar(kb, kbKaynak()) : (kb.gkP || []).map(p => ({ pc: Object.assign({}, p.pc, { o: p.pc.o === null ? undefined : p.pc.o }), u: p.u, s: p.s, img: p.img, n: p.n, b: p.b }));
    return { k: { t: kb.baslik || "Kombin", cins: kb.cins || "", cc: kb.cc || "", butce: kb.butce || 0, ortam: kb.ortam || "", k: kb.k || "",
      slotlar: slotlar.filter(s => s.n).map(s => ({ pc: s.pc, u: s.u, s: s.s, img: s.img, n: s.n, b: s.b })) } };
  }
  const galAdres = g => MANKEN_API + "/" + g.id + ".jpg", galAd = g => g.u ? [g.u.b, g.u.n].filter(Boolean).join(" ") : g.k.t || "Kombin";
  const galSu = () => GAL && UYE && GAL.h === sohbetHesap() ? GAL : null;
  async function galCek() {
    if (!UYE) { GAL = null; return; } const v = galSu(); if (v && (v.yuk || Date.now() - v.t < 30e3)) return;
    const G = GAL = { h: sohbetHesap(), l: v ? v.l : null, yok: v ? v.yok : new Set(), t: 0, yuk: 1 }, r = await uyeCagir("GET", "/uye/galeri"); if (GAL !== G) return;
    const once = JSON.stringify(G.l); G.yuk = 0; G.t = Date.now(); G.hata = !Array.isArray(r.l); if (!G.hata) G.l = r.l.filter(g => g && g.id && (g.u || g.k));
    if (/^#\/(gorseller|profil)/.test(routeNow()) && (G.hata || JSON.stringify(G.l) !== once)) soft();
  }
  const galGorunen = () => { const v = galSu(); return v && v.l ? v.l.filter(g => !v.yok.has(g.id)) : []; };   // yok: internet varken açılmayan görseller; ne çizilir ne seçilir
  function galSatiri() {
    if (!UYE) return ""; setTimeout(galCek, 0); const v = galSu(), l = (v && v.l) || [];
    return '<section class="section"><div class="p-card pr-grup"><a class="p-row gal-satir" href="#/gorseller"><i class="gal-yuz" aria-hidden="true">' + I.spark + (l[0] ? '<img src="' + esc(galAdres(l[0])) + '" alt="" onerror="this.remove()">' : "") + "</i><span>Görsellerim</span>" + (l.length ? '<small class="gal-say">' + l.length + "</small>" : "") + I.chev + "</a></div></section>";
  }
  function scrGaleri() {
    const bos = (b, p, h, d) => ({ tab: "", html: appbarBack("Görsellerim", "#/profil") + empty("", b, p, h, d) });
    if (!UYE) { GAL = GAL_SEC = null; return bos("Görsellerin hesabında durur", "Giriş yapınca burada görünür.", "#/profil", "Giriş yap"); }
    setTimeout(galCek, 0); const v = galSu(); let l = v && v.l;
    if (!l) return { tab: "", html: appbarBack("Görsellerim", "#/profil") + (v && v.hata ? yuklenemedi("Görsellerin yüklenemedi") : '<div class="gal-l" aria-busy="true">' + "<i></i>".repeat(9) + "</div>") };
    if (!l.length) { GAL_SEC = null; return bos("Henüz görselin yok", "Mankende gör ve Kendinde gör görsellerin burada birikir.", "#/ai", "Kombin kur"); }
    l = galGorunen(); if (!l.length) { v.hata = true; GAL_SEC = null; return { tab: "", html: appbarBack("Görsellerim", "#/profil") + yuklenemedi("Görsellerin yüklenemedi") }; }
    const S = GAL_SEC; if (S) [...S].forEach(i => { if (!l.some(g => g.id === i)) S.delete(i); });
    return { tab: "", noTab: !!S, html: appbarBack("Görsellerim", "#/profil", '<button class="link-btn gal-sec" data-gal-sec>' + (S ? "Vazgeç" : "Seç") + "</button>") +
      '<div class="gal-l">' + l.map(g => '<button class="gal-g' + (S && S.has(g.id) ? " on" : "") + '" data-gal-ac="' + g.id + '" aria-label="' + esc(galAd(g)) + '"' + (S ? ' aria-pressed="' + S.has(g.id) + '"' : "") + '><img src="' + esc(galAdres(g)) + '" alt="" loading="lazy" decoding="async">' + (S ? "<i>" + I.check + "</i>" : "") + "</button>").join("") + "</div>" +
      (S ? '<div class="actionbar"><div class="actionbar-in"><button class="btn line" data-gal-hepsi>' + (S.size === l.length ? "Seçimi kaldır" : "Tümünü seç") + '</button><button class="btn accent" data-gal-sil' + (S.size ? "" : " disabled") + ">Sil" + (S.size ? " (" + S.size + ")" : "") + "</button></div></div>" : "") };
  }
  const galBul = id => ((galSu() || {}).l || []).find(g => g.id === id);
  function galAc(id) {
    const g = galBul(id); if (!g) return;
    const parca = (s, p, u, img, b, n, tur) => { const h = itemHref({ id: pidOf(u), kat: 1, s, p });
      return { h, li: '<li class="mnk-su"><a href="' + esc(h) + '" aria-label="' + esc([tur, b, n].filter(Boolean).join(" · ")) + '"><span class="mnk-si">' + (img ? '<img src="' + esc(kucukGorsel(img)) + '" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span><b>" + esc(tur || b) + "</b>" + (tur && b ? '<small class="mnk-m">' + esc(b) + "</small>" : "") + "</a></li>" }; };
    const L = g.k ? g.k.slotlar.map(s => parca(s.s, s.pc.kategori, s.u, s.img, s.b, s.n, kisaTur(pSlotAd({ pc: s.pc }), s.pc.kategori))) : [];
    openSheet('<div class="mnk-s gal-s"><h2 id="sheet-t">' + esc(galAd(g)) + '</h2><figure class="mnk-f"><img src="' + esc(galAdres(g)) + '" alt="' + esc(galAd(g)) + ', yapay zekâ görseli" decoding="async"></figure>' +
      (L.length ? '<ul class="mnk-sr" aria-label="Kombindeki ürünler">' + L.map(p => p.li).join("") + "</ul>" : "") + '<p class="note">Yapay zekâyla oluşturulmuş temsili görsel. Renk ve kesim üründen farklı olabilir.</p>' +
      (g.u ? '<a class="btn accent block" href="' + esc(parca(g.u.s, g.u.p, g.u.u).h) + '">Ürüne git</a>' : '<button class="btn accent block" data-gal-kombin="' + g.id + '">Kombini aç</button>') +
      '<button class="btn block ghost" data-gal-sil="' + g.id + '">Sil</button></div>');
  }
  function galKombin(id) {
    const g = galBul(id), k = g && g.k; if (!k) return; closeSheet(true);
    yeniSohbet(); sohbetYerine(k.t, "", k.cins);
    AI.kb = { baslik: k.t, cins: k.cins, cc: k.cc || "", butce: k.butce || 0, sec: false, ortam: k.ortam || "", k: k.k || "", mnk: g.tur === "manken" && g.kul ? { imza: k.cins + "|", resim: galAdres(g), kul: g.kul } : undefined, mag: "", magS: "", beden: [],
      slotlar: k.slotlar.map(s => Object.assign({ pc: s.pc, kilit: false, u: s.u }, s.s ? { s: s.s } : {})) };
    if (k.cins) { AI.bil.cins = k.cins; AI.bil.cc = k.cc || ""; }
    AI.m.push({ r: "a", t: "Kombini açtım: " + k.t + ".", tur: "kombin" }); AI.odak = true; aiKaydet(); aiAcGeri();
  }
  const galSilSor = l => { if (!l.length) return; galSilSor.l = l;
    openSheet('<div class="uyesil-s"><h2 id="sheet-t">' + (l.length > 1 ? l.length + " görsel" : "Görsel") + ' silinsin mi?</h2><p>Geri alınamaz.</p><button class="btn accent block" data-gal-sil-onay>Sil</button><button class="btn line block" data-close-sheet>Vazgeç</button></div>'); };
  async function galSil(b) {
    const v = galSu(), l = galSilSor.l; if (!v || !v.l || b.disabled) return; b.disabled = true;
    const r = await uyeCagir("POST", "/uye/galeri/sil", { idler: l }); if (!UYE || v.h !== sohbetHesap()) return; if (r.hata) { b.disabled = false; toast(r.hata); return; }
    const S = new Set(l); v.l.forEach(g => { if (S.has(g.id) && g.tur === "kendinde") KAPAK_YOK.add(galAdres(g)); });
    if (GAL) GAL = { h: v.h, l: v.l.filter(g => !S.has(g.id)), yok: v.yok, t: Date.now() }; GAL_SEC = null; closeSheet(true); toast("Silindi"); soft();
  }
  document.addEventListener("error", e => { const im = e.target; if (!im || !im.matches || !im.matches(".kk-mnk img") || navigator.onLine === false) return; KAPAK_YOK.add(im.getAttribute("src")); soft(); }, true);
  document.addEventListener("error", e => {   // internet kesikken gizlenmez: liste durur, bağlantı gelince yeniden çizilir
    const im = e.target, b = im && im.matches && im.matches(".gal-g img") && im.parentNode, v = galSu(); if (!b || !v || !v.l || navigator.onLine === false) return;
    v.yok.add(b.dataset.galAc); b.hidden = true; if (GAL_SEC || !galGorunen().length) soft();
  }, true);
  window.addEventListener("online", () => { if (GAL && GAL.yok) GAL.yok.clear(); if (/^#\/gorseller/.test(routeNow())) { const el = document.querySelector(".gal-l"); if (el) el.querySelectorAll("img").forEach(im => { im.parentNode.hidden = false; im.src = im.getAttribute("src"); }); else soft(); } });
  document.addEventListener("click", e => { if (GAL && GAL.hata && e.target.closest && e.target.closest("[data-yeniden]")) GAL = null; }, true);
  document.addEventListener("click", e => {
    const b = e.target && e.target.closest && e.target.closest("[data-gal-sec],[data-gal-ac],[data-gal-hepsi],[data-gal-sil],[data-gal-sil-onay],[data-gal-kombin]"); if (!b) return;
    e.preventDefault(); const d = b.dataset;
    if (d.galSec !== undefined) { GAL_SEC = GAL_SEC ? null : new Set(); soft(); }
    else if (d.galAc) { if (!GAL_SEC) return galAc(d.galAc); GAL_SEC.has(d.galAc) ? GAL_SEC.delete(d.galAc) : GAL_SEC.add(d.galAc); soft(); }
    else if (d.galHepsi !== undefined) { const l = galGorunen(); GAL_SEC = new Set(GAL_SEC.size === l.length ? [] : l.map(g => g.id)); soft(); }
    else if (d.galKombin) galKombin(d.galKombin);
    else if (d.galSilOnay !== undefined) galSil(b);
    else galSilSor(d.galSil ? [d.galSil] : [...GAL_SEC]);
  });
  if (window.DIPBU_TEST) window.DIPBU_TEST.galeri = { tarif: galTarif, durum: () => GAL, cek: galCek };

  // Yazarken taslağa: sayfa arkada yeniden çizilirse (katalog inince) yazılan ad, boy ve kilo kaybolmasın
  document.addEventListener("input", e => { const id = e.target && e.target.id; if (id === "kisi-boy" || id === "kisi-kilo") avOlcuAl(); else if (id === "kisi-ad" && TASLAK) TASLAK.ad = e.target.value; });
  document.addEventListener("click", e => {
    const b = e.target && e.target.closest && e.target.closest("[data-av-olustur],[data-av-sil],[data-av-sil-onay],[data-av-tara],[data-av-tara-yeniden],[data-av-elle],[data-av-tr-kapat],[data-av-aday],[data-av-plus],[data-av-giris],[data-av-kendinde],[data-av-kisi],[data-av-yeniden],[data-av-kaydet],[data-av-git],[data-av-urun],[data-av-tekav]");
    if (!b) return;
    e.preventDefault();
    const d = b.dataset;
    if (d.avOlustur !== undefined) avOlusturBasla();
    else if (d.avSil !== undefined) avSil(false);
    else if (d.avSilOnay !== undefined) avSil(true);
    else if (d.avTara !== undefined) avTaraBasla(false);
    else if (d.avTaraYeniden !== undefined) avTaraBasla(true);
    else if (d.avElle !== undefined) { if (AVT && AVT.elle) AVT.elle(); }
    else if (d.avTrKapat !== undefined) avTaraDur(AVT);
    else if (d.avAday !== undefined) avAdaySec(+d.avAday);
    else if (d.avPlus !== undefined) { closeSheet(true); (HAK ? Promise.resolve() : hakDurum(true).catch(() => {})).then(() => jetonPencere()); }
    else if (d.avGiris !== undefined) uyeOlPencere(d.avGiris ? "urun:" + d.avGiris : AI.kb && document.querySelector(".pano") ? "kendinde" : "plus");
    else if (d.avUrun !== undefined) { const x = urunId(d.avUrun); if (x) kendindeBasla({ tek: x }); }
    else if (d.avTekav !== undefined) { if (AV_KB && AV_KB.tek) tekAvatar(AV_KB); }
    else if (d.avKendinde !== undefined) kendindeBasla(AI.kb);
    else if (d.avKisi !== undefined) { const k = kisiBul(d.avKisi); if (k && AV_KB) kendindeUret(AV_KB, k); }
    else if (d.avYeniden !== undefined) { if (AV_M && AV_M.kb) kendindeUret(AV_M.kb, AV_M.kisi); }
    else if (d.avKaydet !== undefined) kendindeKaydet();
    else if (d.avGit) { closeSheet(true); go(d.avGit); }
  });

  /* Kişi (eski adıyla beden profili) düzenleme sayfası. Bedenler, listelerde gerçekten görülen bedenlerden seçilir;
     elle yazdırmak yerine dokunarak seçtirmek hem hızlı hem hatasızdır. */
  function scrKisi(id, params) {
    const yeni = id === "yeni";
    /* Taslak sayfa yeniden çizilince korunur: yeni profilde her çizimde yeni bir kimlik üretilirse
       seçilen bedenler ve yazılan ad kayboluyordu. */
    if (!TASLAK || (yeni ? !TASLAK.yeni : TASLAK.id !== id)) {
      const t = yeni ? { id: "k" + Date.now().toString(36), yeni: true, ad: "", k: params.k || "kadin", g: [], a: [], c: [], m: [] } : kisiBul(id);
      if (!t) return scrNotFound("Bu kişi bulunamadı.");
      TASLAK = JSON.parse(JSON.stringify(t));
    }
    const T = TASLAK;
    if (T.k !== "cocuk") mpOnYukle();   // yüz tarama arka planda hazırlansın (yalnızca uygulamada)
    const cocuk = T.k === "cocuk";
    // Seçim satırı: solda ad, sağda seçilenler; dokununca seçenekler alt sayfada açılır (kisiSecAc)
    const satir = (g, bos) => { const l = (T[g] || []).map(t => g === "m" ? t : t.slice(2));
      if (!l.length && g !== "m" && !kisiBedenListe(g).length) return "";
      return '<button class="p-row kisi-s" data-kisi-ac="' + g + '"><span>' + KISI_SEC[g] + '</span><b class="' + (l.length ? "on" : "") + '">' + esc(l.length ? (l.length > 3 ? l.slice(0, 3).join(", ") + " +" + (l.length - 3) : l.join(", ")) : bos) + "</b>" + I.chev + "</button>"; };
    return { tab: "", noTab: true, html: appbarBack(yeni ? "Yeni kişi" : T.ad || "Kişi", "#/profil") + '<div class="kisi-duzen">' +
      '<section class="section"><div class="p-card pr-grup"><label class="p-row kisi-s"><span>Ad</span><input id="kisi-ad" type="text" maxlength="24" value="' + esc(T.ad) + '" placeholder="Ben, Eşim, Kızım" autocomplete="off"></label></div>' +
      '<div class="seg" role="group" aria-label="Kimin için">' + WHO.filter(w => w[0] !== "all").map(w => '<button class="seg-b' + (T.k === w[0] ? " on" : "") + '" data-kk="' + w[0] + '" aria-pressed="' + (T.k === w[0]) + '">' + w[1] + "</button>").join("") + "</div></section>" +
      '<section class="section"><h2 class="pr-baslik">Alışveriş</h2><div class="p-card pr-grup">' + satir(cocuk ? "c" : "g", "Seç") + satir("a", "Seç") + satir("m", "Hepsi") + "</div></section>" +
      (cocuk ? "" : kisiAvatarHtml(T)) +
      (yeni ? "" : '<section class="section"><div class="p-card pr-grup"><button class="p-row kisi-s kisi-sil" data-kisi-sil="' + esc(T.id) + '"><span>Kişiyi sil</span></button></div></section>') +
      '<div class="actionbar"><div class="actionbar-in"><button class="btn accent block" data-kisi-kaydet="' + esc(T.id) + '">Kaydet</button></div></div></div>',
      // Ad kutusu yalnızca sayfa ilk açılınca odaklanır: her çizimde odaklanınca beden seçerken klavye açılıyordu
      after: () => { const el = document.getElementById("kisi-ad"); if (el && !T.ad && KISI_ODAK !== T.id) { KISI_ODAK = T.id; setTimeout(() => el.focus(), 80); } } };
  }
  let KISI_ODAK = "";
  const KISI_SEC = { g: "Beden", a: "Ayakkabı numarası", c: "Çocuk bedeni", m: "Markalar" };
  /* Yalnızca standart bedenler: mağazaların "24LONG", "STD", "TEK EBAT" gibi kendi kodları profil
     seçiminde yer kaplıyor ve kimse onu kendi bedeni diye seçmiyor. */
  function kisiBedenListe(g) {
    const say = {}; findsRaw().forEach(x => (x.szt || []).forEach(t => { if (t.slice(0, 2) === g + ":") say[t.slice(2)] = (say[t.slice(2)] || 0) + 1; }));
    const standart = v => SZ_ORDER.includes(v) || /^\d{2}([.,]5)?$/.test(v) || /^\d{2}[-\/]\d{2}$/.test(v) || /^\d{1,2}([-\/]\d{1,2})? ?(yaş|ay)$/i.test(v);
    return sortSizes(Object.keys(say)).filter(v => standart(v) && say[v] >= 20);
  }
  /* Seçenekler alt sayfada: beden düğmeleri (harf, numara ve bel/boy ayrı) ya da aranabilir marka listesi. Seçim anında taslağa
     yazılır; Kaydet'e basılmadan kayda geçmez. Marka isteğe bağlı: boşsa bütün markalar, seçilirse liste yalnızca onlarla süzülür. */
  function kisiSecAc(g) {
    const T = TASLAK; if (!T || !KISI_SEC[g]) return;
    const sec = T[g] || [];
    let ic;
    if (g === "m") {
      const kaynak = (() => { const r = suzRows(); return Array.isArray(r) ? r : findsRaw(); })();   // bütün katalog (süzgeç dizini), yoksa inmiş olanlar
      const say = {}; kaynak.forEach(x => { if (x.b && !evMi(x) && kimeUyar(x, T.k)) say[x.b] = (say[x.b] || 0) + 1; });
      const l = sec.concat(Object.keys(say).filter(b => !sec.includes(b) && say[b] >= 3).sort((a, b) => say[b] - say[a]));   // seçililer, sonra en çok ürünü olanlar
      ic = '<label class="search-field fq">' + I.search + '<input id="kisi-marka-ara" type="search" spellcheck="false" placeholder="Marka ara" aria-label="Marka ara" autocomplete="off"></label>' +
        '<p class="fs-not">Seçmezsen bütün markalar gösterilir.</p><div class="fs-list kisi-marka">' +
        l.map(b => { const on = sec.includes(b); return '<button class="fo2 chk' + (on ? " on" : "") + '" data-km="' + esc(b) + '" role="checkbox" aria-checked="' + on + '"><i class="cb" aria-hidden="true"></i><span class="fo2-l">' + esc(b) + "</span></button>"; }).join("") + "</div>";
    } else {
      const l = kisiBedenListe(g); sec.forEach(t => { if (!l.includes(t.slice(2))) l.push(t.slice(2)); });
      const dugme = v => { const t = g + ":" + v, on = sec.includes(t); return '<button class="fo sq' + (on ? " on" : "") + '" data-kz="' + esc(t) + '" aria-pressed="' + on + '">' + esc(v) + "</button>"; };
      const harf = l.filter(v => SZ_ORDER.includes(v)), bel = l.filter(v => /^\d{2}[-\/]\d{2}$/.test(v)), sayi = l.filter(v => !harf.includes(v) && !bel.includes(v));
      const grup = (g === "g" ? [["Harf", harf], ["Numara", sayi], ["Bel / boy", bel]] : [["", l]]).filter(x => x[1].length);
      ic = grup.map(x => (x[0] && grup.length > 1 ? '<h3 class="fs-h">' + x[0] + "</h3>" : "") + '<div class="fopts">' + x[1].map(dugme).join("") + "</div>").join("");
    }
    openSheet('<div class="fs-head"><h2 id="sheet-t">' + KISI_SEC[g] + '</h2><button class="fs-clear" data-kisi-temizle="' + g + '"' + (sec.length ? "" : " hidden") + '>Temizle</button></div><div class="fs-body">' + ic +
      '</div><div class="fs-foot"><button class="btn accent block" data-close-sheet>Tamam</button></div>');
    const sh = document.querySelector("#sheet .sheet"); sh.classList.add("filters", "kisi-sec"); if (g !== "m") sh.classList.add("tek");
  }
  // Açık alt sayfadaki işaretler taslaktan yenilenir (sayfa yeniden kurulmaz, kaydırma yeri korunur); arkadaki satır da güncellenir
  function kisiSecYenile() {
    const T = TASLAK, sh = document.querySelector("#sheet .kisi-sec"); if (!T || !sh) return;
    sh.querySelectorAll("[data-kz],[data-km]").forEach(b => { const on = b.dataset.km ? (T.m || []).includes(b.dataset.km) : (T[b.dataset.kz.slice(0, 1)] || []).includes(b.dataset.kz);
      b.classList.toggle("on", on); b.setAttribute(b.dataset.km ? "aria-checked" : "aria-pressed", on); });
    const c = sh.querySelector("[data-kisi-temizle]"); if (c) c.hidden = !(T[c.dataset.kisiTemizle] || []).length;
    soft();
  }
  let TASLAK = null;

  /* ===== Teslimat adresi (yalnızca uygulamada; Profil > Adreslerim) =====
     Mağazaların ödeme formlarının istediği alanlar (20 Aralık 2026 ölçümü: Koton, Hatemoğlu, Sporthink): ad, soyad, cep telefonu, e-posta,
     il, ilçe, mahalle, açık adres; posta kodu isteğe bağlı. İl, ilçe ve mahalle elle yazılmaz, PTT listesinden seçilir (data/adres/):
     mağazanın kendi listesiyle eşleşmeyen yazım ödeme adımını tıkıyor. Kurala uymayan bilgi kaydedilmez.
     T.C. kimlik numarası sorulmaz: yalnızca Hatemoğlu istiyordu, orada sepette durulur (22 Aralık).
     Bilgiler yalnızca bu cihazda durur (ir-addr). Sunucuya yalnızca e-posta, doğrulama kodu için gider ve saklanmaz (api/eposta.js). */
  const ADRES_ACIK = () => NATIVE && !!NP.StoreCart;
  const ADRES = { t: null, id: "", sec: 0 };     // t: yazılmakta olan taslak, id: hangi adresin (sayfa yeniden çizilince yazılanlar kaybolmasın); sec: sepetten eklendi, ödemede o kullanılır
  // Uygulamada önce paket içindeki kopya (internet gerekmez), olmazsa dipbu.app denenir
  function adresYukle(ad, bitince) {
    const hazir = () => ad === "iller" ? Array.isArray(window.ADRES_IL) : !!(window.ADRES_MAH && window.ADRES_MAH[ad]);
    if (hazir()) { bitince(true); return; }
    const kok = NATIVE ? ["data/adres/", "https://dipbu.app/data/adres/"] : ["/data/adres/"];
    const dene = i => {
      const el = document.createElement("script");
      el.src = kok[i] + ad + ".js?v=1";
      el.onload = () => { if (hazir()) bitince(true); else if (i + 1 < kok.length) dene(i + 1); else bitince(false); };
      el.onerror = () => { if (i + 1 < kok.length) dene(i + 1); else bitince(false); };
      document.head.appendChild(el);
    };
    dene(0);
  }
  const ADDR_AD = { ad: "Ad", soyad: "Soyad", tel: "Cep telefonu", eposta: "E-posta", il: "İl", ilce: "İlçe", mahalle: "Mahalle", adres: "Adres" };
  const telTemiz = t => String(t || "").replace(/\D/g, "").replace(/^(90|0)+(?=5)/, "");
  // Kurallar: mağazaların reddettiği yazımlar burada kabul edilmez. [hatalı alan, ileti] döner; hata yoksa ["", ""].
  /* Adres satırının sınırı: en dar mağazalar (23 Aralık ölçümü: JeansLab, Columbia, Hotiç) başa eklenen "Mahalle, " ile birlikte 100 karakter alır */
  const ADRES_SINIR = 100, adrSinir = mah => Math.max(60, ADRES_SINIR - (mah ? String(mah).length + 2 : 0));
  function addrDenetle(v, iller, mahalleler) {
    const HARF = "A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû", AD_RX = new RegExp("^[" + HARF + "]+( [" + HARF + "]+)*$");
    const bos = k => !v[k];
    // Alanlar formdaki sırayla denetlenir: ilk hatalı alan gösterilir
    if (bos("ad")) return ["ad", "Ad alanını doldur."];
    if (v.ad.replace(/ /g, "").length < 2 || v.ad.length > 30 || !AD_RX.test(v.ad)) return ["ad", "Adını yalnızca harflerle yaz (en az 2 harf; rakam ve işaret olmaz)."];
    if (bos("soyad")) return ["soyad", "Soyad alanını doldur."];
    if (v.soyad.replace(/ /g, "").length < 2 || v.soyad.length > 30 || !AD_RX.test(v.soyad)) return ["soyad", "Soyadını yalnızca harflerle yaz (en az 2 harf; rakam ve işaret olmaz)."];
    if (bos("tel")) return ["tel", "Cep telefonu alanını doldur."];
    if (!/^5\d{9}$/.test(v.tel) || /^5(\d)\1{8}$/.test(v.tel)) return ["tel", "Cep telefonunu 5 ile başlayan 10 rakam olarak yaz (ör. 532 123 45 67)."];
    if (epGizli(v.eposta)) return ["eposta", "Bu, Apple'ın gizli adresi; mağazanın iletileri sana ulaşmayabilir. Kendi e-postanı yaz."];
    if (bos("eposta")) return ["eposta", "E-posta alanını doldur."];
    if (v.eposta.length > 120 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v.eposta)) return ["eposta", "E-posta adresini kontrol et (ör. ad@ornek.com)."];
    const il = iller.find(x => x[1] === v.il);
    if (!il) return ["il", bos("il") ? "İl alanını doldur." : "İli listeden seç."];
    if (il[2].indexOf(v.ilce) < 0) return ["ilce", bos("ilce") ? "İlçe alanını doldur." : "İlçeyi listeden seç."];
    if (mahalleler.indexOf(v.mahalle) < 0) return ["mahalle", bos("mahalle") ? "Mahalle alanını doldur." : "Mahalleyi listeden seç."];
    if (bos("adres")) return ["adres", "Adres alanını doldur."];
    if (v.adres.length < 15) return ["adres", "Adres çok kısa. Cadde ya da sokak adını, bina ve daire numarasını yaz (en az 15 karakter)."];
    if (v.adres.length > adrSinir(v.mahalle)) return ["adres", "Adres çok uzun (en çok " + adrSinir(v.mahalle) + " karakter). Mahalle, ilçe ve ili yukarıda seçtin, burada tekrar yazma."];
    if (!new RegExp("^[0-9" + HARF + " .,:/()'#-]+$").test(v.adres)) return ["adres", "Adreste yalnızca harf, rakam ve . , : / - ( ) işaretleri olabilir."];
    if (!/\d/.test(v.adres)) return ["adres", "Adrese bina ya da daire numarasını da ekle."];
    if (v.adres.replace(new RegExp("[^" + HARF + "]", "g"), "").length < 8 || v.adres.split(" ").filter(w => w.length > 1).length < 3) return ["adres", "Adresi açık yaz: cadde ya da sokak adı, bina ve daire numarası."];
    if (v.pk && (!/^\d{5}$/.test(v.pk) || v.pk.slice(0, 2) !== il[0])) return ["pk", "Posta kodu 5 rakam olmalı ve " + il[0] + " ile başlamalı (" + v.il + "). Bilmiyorsan boş bırak."];
    return ["", ""];
  }
  // Kayıtlı adres mağazaya yazılabilir mi: zorunlu alanlar dolu, telefon ve e-posta biçimi doğru, ileti izni verilmiş
  /* E-posta hesaptan kendiliğinden yazılmaz (Bahadır, 22 Aralık): Apple ile girişte hesaptaki adres Apple'ın gizli adresi olabilir, mağazanın iletisi
     ona ulaşmaz. Yazılan adres kodla doğrulanmadan (ADR.ep) ödemeye geçilmez; doğrulama e-posta başınadır, ikinci adreste yeniden istenmez; hesabın Google/Apple'ca doğrulanmış adresiyle aynıysa kod istenmez. */
  const epGizli = e => /@privaterelay\.appleid\.com$/i.test(String(e || ""));
  const epHesap = e => !!e && !epGizli(e) && !!UYE && String(UYE.eposta || "").trim().toLowerCase() === e;
  const epDogru = a => !!a && !!a.eposta && !epGizli(a.eposta) && (((ADR && ADR.ep) || []).indexOf(a.eposta) >= 0 || epHesap(a.eposta));
  // Giriş e-postasıyla kayıtlı adres bu cihazda doğrulanmış sayılır: çıkış yapınca aynı adrese kod istenmez (yoksa bir sorar, bir sormaz)
  function epHesapYaz() { const a = ADR && ADR.l.find(a => epHesap(a.eposta) && (ADR.ep || []).indexOf(a.eposta) < 0); if (a) { (ADR.ep = ADR.ep || []).push(a.eposta); save("ir-addr", ADR); } }
  epHesapYaz();
  // Kod istenip istenmeyeceği, nedeniyle (adres formunda e-postanın altında ve kaydedince yazar)
  const epNeden = e => epGizli(e) ? "" : epHesap(e) ? (UYE.saglayici === "apple" ? "Apple" : "Google") + " ile giriş yaptığın e-posta, kod istenmez." : ((ADR && ADR.ep) || []).indexOf(e) >= 0 ? "Bu e-postayı daha önce doğruladın, kod istenmez." : "";
  const epEksik = a => addrTam(a) && !epDogru(a);      // adres tamam, yalnızca e-postası doğrulanmamış
  const addrOk = a => addrTam(a) && epDogru(a);
  const addrTam = a => !!a && !!a.izin && Object.keys(ADDR_AD).every(k => !!a[k]) && /^5\d{9}$/.test(a.tel) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.eposta);
  const addrLines = a => [(a.ad || "") + " " + (a.soyad || ""), String(a.tel || "").replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, "0$1 $2 $3 $4") + (a.eposta ? ", " + a.eposta : ""),
    (a.mahalle ? a.mahalle + ", " : "") + (a.adres || ""), (a.ilce || "") + " / " + (a.il || "") + (a.pk ? " " + a.pk : "")];
  const adresOku = f => {
    const v = {}; ["ad", "soyad", "tel", "eposta", "il", "ilce", "mahalle", "adres", "pk", "etk"].forEach(k => { v[k] = String((f.elements[k] || {}).value || "").replace(/[’‘`´]/g, "'").replace(/\s+/g, " ").trim(); });
    v.tel = telTemiz(v.tel); v.eposta = v.eposta.toLowerCase(); return v;
  };
  const ADRES_EN_COK = 10;
  const adrUzun = a => String((a && a.adres) || "").length > adrSinir(a && a.mahalle);      // sınır konmadan önce kaydedilmiş: silinmez, düzeltmesi istenir
  const adrAd = a => a.etk || [a.ilce, a.il].filter(Boolean).join(", ");
  const adrAlt = a => (a.etk ? [a.mahalle, a.ilce, a.il] : [a.mahalle, a.adres]).filter(Boolean).join(", ");
  const adresForm = () => ADRES.t || adrBul(ADRES.id) || {};
  function scrAddr(id) {      // #/adres/<kimlik> düzenler, #/adres/yeni ekler, #/adres: ödemede kullanılan (yoksa yeni)
    id = id === "yeni" ? "" : id ? (adrBul(id) || {}).id || "" : addr ? addr.id : "";
    if (ADRES.id !== id) { ADRES.t = null; ADRES.id = id; }
    const a = adresForm(), ep = a.eposta || "", bilinen = ((ADR && ADR.ep) || []).filter(e => e !== ep), cok = ADR && ADR.l.length > (id ? 1 : 0);
    const inp = (k, l, t, ac, v, ek) => '<label class="fld"><span>' + l + '</span><input name="' + k + '" type="' + t + '" value="' + esc(v || "") + '" autocomplete="' + ac + '"' + ek + "></label>";
    const sel = (k, l, ac, bos) => '<label class="fld"><span>' + l + '</span><select name="' + k + '" autocomplete="' + ac + '" required disabled><option value="">' + bos + "</option></select></label>";
    return { tab: "", noTab: true, after: adresFormKur, html: appbarBack(id ? "Adresi düzenle" : "Yeni adres", "#/profil") +
      '<form class="addr-form" id="addr-form" novalidate>' +
      inp("ad", "Ad", "text", "given-name", a.ad, ' maxlength="30" required') + inp("soyad", "Soyad", "text", "family-name", a.soyad, ' maxlength="30" required') +
      inp("tel", "Cep telefonu", "tel", "tel-national", a.tel, ' inputmode="numeric" maxlength="14" placeholder="5xx xxx xx xx" required') +
      inp("eposta", "E-posta <i>sipariş bilgisi buraya gelir</i>", "email", "off", ep, ' maxlength="120" autocapitalize="none" spellcheck="false" required').replace("</label>", '<small class="adr-say" id="ep-durum" aria-live="polite" hidden></small></label>') +
      (bilinen.length && !ep ? '<p class="ep-oner">' + bilinen.map(e => '<button type="button" class="btn line" data-ep-kullan="' + esc(e) + '">' + esc(e) + "</button>").join("") + "</p>" : "") +
      sel("il", "İl", "address-level1", "Yükleniyor…") + sel("ilce", "İlçe", "address-level2", "Önce ili seç") + sel("mahalle", "Mahalle", "address-level3", "Önce ilçeyi seç") +
      '<label class="fld"><span>Adres (cadde ya da sokak, bina ve daire no)</span><textarea name="adres" rows="3" autocomplete="street-address" maxlength="' + adrSinir(a.mahalle) + '" required>' + esc(a.adres || "") + '</textarea><small class="adr-say" id="adr-say" aria-live="polite" hidden></small></label>' +
      inp("pk", "Posta kodu <i>isteğe bağlı</i>", "text", "postal-code", a.pk, ' inputmode="numeric" maxlength="5"') +
      inp("etk", "Adres adı <i>isteğe bağlı</i>", "text", "off", a.etk, ' maxlength="20" placeholder="Ev, İş…"') +
      (cok ? '<label class="fld-chk"><input type="checkbox" name="vars"' + ((a.vars === undefined ? id && ADR.v === id : a.vars) ? " checked" : "") + (id && ADR.v === id ? " disabled" : "") + "><span>Varsayılan adresim olsun</span></label>" : "") +
      '<label class="fld-chk"><input type="checkbox" name="izin"' + (a.izin ? " checked" : "") + '><span>Sepetini hazırlattığım mağazanın formuna adımı, e-postamı, telefonumu ve adresimi yaz.</span></label>' +
      '<label class="fld-chk"><input type="checkbox" name="onay"' + (a.onay ? " checked" : "") + '><span>Mağazanın zorunlu aydınlatma ve sözleşme kutularını benim adıma işaretle. <i>isteğe bağlı</i></span></label>' +
      '<p class="fld-err" id="addr-err" role="alert" hidden></p>' + aydinlatma("adres") + "</form>" +
      (id ? '<section class="section"><div class="p-card pr-grup"><button class="p-row danger" data-addr-del="' + esc(id) + '"><span>Adresi sil</span></button></div></section>' : "") +
      '<div class="actionbar"><div class="actionbar-in"><button class="btn accent block" data-addr-save>Kaydet</button></div></div>' };
  }
  // Formu canlandırır: il > ilçe > mahalle listeleri sırayla dolar; telefon ve posta kodu yalnızca rakam alır; yazılanlar taslakta tutulur
  function adresFormKur() {
    const f = document.getElementById("addr-form"); if (!f) return;
    const a = adresForm(), E = f.elements;
    const doldur = (s, liste, secili, bos) => { s.innerHTML = '<option value="">' + bos + "</option>" + liste.map(n => "<option" + (n === secili ? " selected" : "") + ">" + esc(n) + "</option>").join(""); s.disabled = !liste.length; };
    const ilSatir = () => (window.ADRES_IL || []).find(x => x[1] === E.il.value);
    const mahKur = secili => {
      const r = ilSatir(), ilce = E.ilce.value;
      if (!r || !ilce) { doldur(E.mahalle, [], "", "Önce ilçeyi seç"); return; }
      doldur(E.mahalle, [], "", "Yükleniyor…");
      adresYukle(r[0], ok => {
        if (!document.body.contains(f) || ilSatir() !== r || E.ilce.value !== ilce) return;
        const l = ok ? ((window.ADRES_MAH[r[0]] || {})[ilce] || []) : [];
        doldur(E.mahalle, l, secili, l.length ? "Mahalle seç" : "Liste yüklenemedi; internetini denetleyip yeniden dene");
      });
    };
    const ilceKur = (secili, mah) => { const r = ilSatir(); doldur(E.ilce, r ? r[2] : [], secili, r ? "İlçe seç" : "Önce ili seç"); mahKur(mah); };
    adresYukle("iller", ok => {
      if (!document.body.contains(f)) return;
      doldur(E.il, ok ? window.ADRES_IL.map(x => x[1]) : [], a.il || "", ok ? "İl seç" : "Liste yüklenemedi; internetini denetleyip yeniden dene");
      ilceKur(a.ilce || "", a.mahalle || "");
    });
    E.il.addEventListener("change", () => ilceKur("", ""));
    E.ilce.addEventListener("change", () => mahKur(""));
    E.tel.addEventListener("input", () => { const d = telTemiz(E.tel.value).slice(0, 10); if (d !== E.tel.value) E.tel.value = d; });
    E.pk.addEventListener("input", () => { const d = E.pk.value.replace(/\D/g, "").slice(0, 5); if (d !== E.pk.value) E.pk.value = d; });
    // Kalan yer yalnızca sınıra yaklaşınca yazar
    const say = () => { const k = document.getElementById("adr-say"), n = E.adres.value.length, m = adrSinir(E.mahalle.value || a.mahalle); if (!k) return; E.adres.maxLength = m; k.hidden = n < m * .8; k.classList.toggle("dolu", n >= m);
      k.textContent = n + "/" + m + (n > m ? " · Mağazalar bu kadar uzun adresi kabul etmeyebilir, biraz kısalt." : n === m ? " · Bina ve daire numarası sığdı mı?" : ""); };
    E.adres.addEventListener("input", say); E.mahalle.addEventListener("change", say); say();
    // Kod istenecek mi, yazarken görünür
    const epd = () => { const k = document.getElementById("ep-durum"), e = String(E.eposta.value || "").trim().toLowerCase(), n = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && !epGizli(e) ? epNeden(e) || "Kaydedince bu adrese doğrulama kodu göndeririz." : ""; if (k) { k.hidden = !n; k.textContent = n; } };
    f.addEventListener("input", epd); f.addEventListener("change", epd); epd();
    const taslak = () => { const v = adresOku(f); v.izin = E.izin && E.izin.checked ? 1 : 0; v.onay = E.onay && E.onay.checked ? 1 : 0; if (E.vars) v.vars = E.vars.checked ? 1 : 0; ADRES.t = v; };
    f.addEventListener("input", taslak); f.addEventListener("change", taslak);
  }
  function addrSave() {
    const f = document.getElementById("addr-form"); if (!f) return;
    const v = adresOku(f), iller = window.ADRES_IL || [], il = iller.find(x => x[1] === v.il);
    const mah = il ? ((window.ADRES_MAH || {})[il[0]] || {})[v.ilce] || [] : [];
    let [bad, err] = addrDenetle(v, iller, mah);
    if (!bad && !(f.elements.izin && f.elements.izin.checked)) { bad = "izin"; err = "Mağazanın formunu senin yerine doldurabilmemiz için izin kutusunu işaretle."; }
    const box = document.getElementById("addr-err");
    if (bad) {      // uyarı formun sonunda görünmüyordu: hatalı alanın içinde, altında yazar; sayfa oraya kayar, alan değişince kalkar
      const alan = f.elements[bad], et = alan && alan.closest("label");
      if (box) { box.textContent = err; box.hidden = false; if (et) { if (et.classList.contains("fld-chk")) et.after(box); else et.appendChild(box); } }
      if (alan) {
        const sil = () => { if (box) box.hidden = true; alan.removeEventListener("input", sil); alan.removeEventListener("change", sil); }; alan.addEventListener("input", sil); alan.addEventListener("change", sil);
        try { alan.focus({ preventScroll: true }); } catch (e) {}
        const y = box && et ? box : alan; if (y.scrollIntoView) y.scrollIntoView({ block: "center" });
      }
      return;
    }
    if (box) box.hidden = true;
    v.izin = 1; v.onay = f.elements.onay && f.elements.onay.checked ? 1 : 0; v.ilk = il[0];
    const eski = adrBul(ADRES.id); if (!ADR) ADR = { s: 2, l: [], v: "", ep: [] };
    v.id = eski ? eski.id : "a" + Date.now().toString(36);
    if (eski) ADR.l[ADR.l.indexOf(eski)] = v; else ADR.l.push(v);
    if (f.elements.vars && f.elements.vars.checked) { ADR.v = v.id; adrSecili = ""; }
    if (ADRES.sec) { adrSecili = v.id; ADRES.sec = 0; }
    adrKaydet(); ADRES.t = null; ADRES.id = v.id;
    if (epDogru(v)) { toast("Adresin kaydedildi. " + epNeden(v.eposta)); epHesapYaz(); goBack("#/profil"); } else epKod("form", v.eposta);
  }
  // --- E-postayı kodla doğrulama penceresi. nereden: "form" (adres sayfası) | "sepet" ---
  const EP = { e: "", nereden: "", sepet: "", bekle: 0, say: 0 };
  async function epKod(nereden, e, yeniden, sepet) {
    if (!e) return;
    if (!yeniden) {
      EP.e = e; EP.nereden = nereden; EP.sepet = sepet || "";
      openSheet('<form class="ep-s" id="ep-form" novalidate><h2 id="sheet-t">E-postanı doğrula</h2><p id="ep-ac"><b>' + esc(e) + '</b> adresine kod gönderiliyor…</p>' +
        '<label class="fld"><span>6 haneli kod</span><input name="kod" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="······"></label>' +
        '<p class="fld-err" id="ep-err" role="alert" hidden></p><button class="btn accent block">Onayla</button>' +
        '<button type="button" class="btn line block" data-ep-yeni disabled>Kodu yeniden gönder</button><button type="button" class="btn ghost block" data-ep-duzelt>Adresi düzelt</button></form>');
      setTimeout(() => { const k = document.querySelector("#ep-form [name=kod]"); if (k) k.focus(); }, 300);
    }
    const r = await epIste("kod", { eposta: e }), f = document.getElementById("ep-form"); if (!f || EP.e !== e) return;
    const ac = document.getElementById("ep-ac");
    if (r.kapali) {     // kod gönderilemiyor (posta hizmeti kapalı ya da günlük kota dolu): onaysız e-postayla ödemeye geçilmez (Bahadır, 23 Aralık)
      ac.textContent = "Kod şu an gönderilemiyor. " + (EP.nereden === "form" ? "Adresin kaydedildi, ödemeye geçerken yeniden isteriz." : "Biraz sonra yeniden dene.");
      f.querySelector(".fld").remove(); f.querySelector(".btn.accent").remove(); epHata(""); epSay(0);
      if (EP.sepet) f.insertAdjacentHTML("beforeend", EP.sepet); return;
    }
    if (r.ok) { ac.innerHTML = "<b>" + esc(e) + "</b> adresine kod gönderdik. Gelmediyse gereksiz klasörüne bak."; epHata(""); epSay(r.bekle || 60); }
    else { ac.innerHTML = "<b>" + esc(e) + "</b>"; epHata(r.hata); epSay(0); }
  }
  async function epIste(yol, govde) {
    try { const r = await fetch(UYE_API + "/eposta/" + yol, { method: "POST", headers: apiBaslik(), body: JSON.stringify(govde) }), j = await r.json().catch(() => null);
      if (r.status === 404 || (j && j.kapali)) return { kapali: true };
      return r.ok && j && j.ok ? j : { hata: (j && j.hata) || "Şu an bağlanılamadı. Biraz sonra yeniden dene." };
    } catch (e) { return { hata: "Bağlantı kurulamadı. İnternetini denetleyip yeniden dene." }; }
  }
  function epHata(m) { const b = document.getElementById("ep-err"); if (b) { b.textContent = m || ""; b.hidden = !m; } }
  function epSay(sn) {      // yeniden gönder düğmesi geri sayar
    clearInterval(EP.say); EP.bekle = Date.now() + sn * 1000;
    const ciz = () => { const b = document.querySelector("#ep-form [data-ep-yeni]"); if (!b) { clearInterval(EP.say); return; }
      const k = Math.ceil((EP.bekle - Date.now()) / 1000); b.disabled = k > 0; b.textContent = "Kodu yeniden gönder" + (k > 0 ? " (" + k + ")" : ""); if (k <= 0) clearInterval(EP.say); };
    EP.say = setInterval(ciz, 1000); ciz();
  }
  async function epOnay() {
    const f = document.getElementById("ep-form"); if (!f || f.dataset.is) return;
    if (!f.elements.kod) return; const y = String(f.elements.kod.value || "").trim(), e = EP.e;
    const kod = y.replace(/\D/g, ""); if (kod.length !== 6) { epHata("6 haneli kodu yaz."); return; }
    f.dataset.is = "1"; const r = await epIste("dogrula", { eposta: e, kod: kod }); delete f.dataset.is;
    if (!document.body.contains(f)) return;
    if (!r.ok) { epHata(r.hata || "Şu an bağlanılamadı. Biraz sonra yeniden dene."); return; }
    if (!ADR || !ADR.l.some(a => a.eposta === e)) return;
    if (ADR.ep.indexOf(e) < 0) ADR.ep.push(e); adrKaydet(); clearInterval(EP.say); closeSheet(true);
    toast(EP.nereden === "form" ? "E-postan doğrulandı, adresin kaydedildi" : "E-postan doğrulandı. Ödemeye geçebilirsin");
    if (EP.nereden === "form") goBack("#/profil"); else soft();
  }
  // Sepetteki "Teslimat adresi" satırı: kayıtlı adresler; dokunulan bu alışverişte kullanılır (varsayılan değişmez)
  function adresPencere() {
    if (!ADR) { ADRES.sec = 1; go("#/adres/yeni"); return; }
    openSheet(pencereBas("Teslimat adresi") + '<div class="p-card pr-grup adr-l">' + ADR.l.map(a => '<button class="p-row" data-adr-sec="' + esc(a.id) + '" aria-pressed="' + (a === addr) + '"><span>' + esc(adrAd(a)) + "<br><small>" + (epEksik(a) ? '<em class="adr-uyari">E-posta doğrulanmadı</em>' : esc(adrAlt(a))) + "</small></span>" + (a === addr ? I.check : "") + "</button>").join("") +
      (ADR.l.length < ADRES_EN_COK ? '<button class="p-row" data-adr-yeni><span>Yeni adres ekle</span>' + I.chev + "</button>" : "") + "</div>");
  }
  // Profil > Adreslerim
  const adresBolum = () => (ADRES.sec = 0, !ADRES_ACIK()) ? "" : '<section class="section"><h2 class="pr-baslik">Adreslerim</h2><div class="p-card pr-grup">' +
    ((ADR && ADR.l) || []).map(a => '<a class="p-row" href="#/adres/' + esc(a.id) + '"><span>' + esc(adrAd(a)) + "<br><small>" + (epEksik(a) ? '<em class="adr-uyari">E-posta doğrulanmadı</em>' : adrUzun(a) ? '<em class="adr-uyari">Adres uzun, kısalt</em>' : esc(adrAlt(a))) + "</small></span>" + (ADR.l.length > 1 && ADR.v === a.id ? '<small class="adr-v">Varsayılan</small>' : "") + I.chev + "</a>").join("") +
    (ADR && ADR.l.length >= ADRES_EN_COK ? "" : '<a class="p-row" href="#/adres/yeni"><span>' + (ADR ? "Yeni adres ekle" : "Adres ekle<br><small>Mağazanın ödeme formu senin yerine doldurulur</small>") + "</span>" + I.chev + "</a>") + "</div></section>";
  /* Adres yokken ya da e-postası hazır değilken ödeme düğmesinin açtığı pencere. sepet: "yalnızca sepeti doldur" düğmesi */
  function adresIste(cok, sepet) {
    if (epEksik(addr)) { epKod("sepet", addr.eposta, false, sepet); return; }
    openSheet('<h2 id="sheet-t">' + (addr ? "Teslimat adresin eksik" : "Teslimat adresin kayıtlı değil") + "</h2><p>Bir kez kaydet, " + (cok ? "mağazaların" : "mağazanın") + " formunu biz dolduralım.</p>" +
      '<button class="btn accent block" data-cart-adres>Adres bilgilerimi gir</button>' + sepet);
  }

  /* Kişilerim satırındaki daire: kişinin kendi avatarının yüzü (var olan avatar görseli CSS ile yakından; yeni görsel üretilmez,
     taramadaki fotoğraf kullanılmaz). Avatarı yoksa ya da görsel inmezse adının baş harfi. */
  const kisiYuz = k => '<i class="kisi-yuz" aria-hidden="true">' + esc((String(k.ad || "").trim()[0] || "K").toLocaleUpperCase("tr-TR")) +
    (k.k !== "cocuk" && avVar(k) ? '<img src="' + esc(avAdres(k.av.t)) + '" alt="" onerror="this.remove()">' : "") + "</i>";
  function scrProfile() {
    return { tab: "", after: () => { googleDugme(); mpOnYukle(); if (UYE || SATIN || NATIVE) hakDurum().then(() => { const k = load("ir-davet", ""); if (UYE && k && HAK && HAK.davet && !davetUygula.calisti) { davetUygula.calisti = 1; davetUygula(k, true); } }); }, html: appbarBack("Profilim", "#/") + jetonSatiri() + uyeBolum() + galSatiri() +
      /* iOS Ayarlar düzeni: hesap → alışveriş (kişiler, adres, özel alarm) → bildirimler → hesap işlemleri → bilgi → çıkış → silme */
      '<section class="section"><h2 class="pr-baslik">Kişilerim</h2><div class="p-card pr-grup">' +
          KISILER.map(k => '<a class="p-row" href="#/kisi/' + esc(k.id) + '">' + kisiYuz(k) + "<span><b>" + esc(k.ad) + "</b><br><small>" + esc(kisiOzet(k)) + "</small></span>" + I.chev + "</a>").join("") +
          '<a class="p-row" href="#/kisi/yeni"><i class="kisi-yuz arti" aria-hidden="true">' + I.plus + "</i><span>" + (KISILER.length ? "Yeni kişi ekle<br><small>Eşin, çocuğun ya da bir yakının için" : "Kendini ekle<br><small>Beden, ölçü ve avatar") + "</small></span>" + I.chev + "</a>" +
        "</div></section>" + adresBolum() +
        (UYE && HAK && HAK.plus && PUSH ? '<section class="section"><h2 class="pr-baslik">Alışveriş</h2>' + hakBolum() + "</section>" : UYE ? hakBolum() : "") +
      bilBolum() + hesapBolum() +
      '<section class="section"><div class="p-card pr-grup">' +
        '<a class="p-row" href="#/hakkinda"><span>Hakkımızda</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/iletisim"><span>İletişim</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/gizlilik"><span>Gizlilik ve çerezler</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/izinler"><span>İzinlerim</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/kosullar"><span>Kullanım koşulları</span>' + I.chev + "</a>" +
      "</div></section>" +
      (UYE ? '<section class="section"><div class="p-card pr-grup"><button class="p-row danger" data-uye-cikis><span>Çıkış yap</span></button></div></section>' : "") +
      '<section class="section"><div class="p-card pr-grup">' +
        '<button class="p-row danger" data-reset><span id="reset-label">Bu cihazdaki tüm bilgilerimi sil</span></button>' +
        (UYE ? '<button class="p-row danger" data-uye-sil><span>Hesabımı sil</span></button>' : "") +   // onay alt pencerede (uyeSilPencere)
      "</div>" +
      '<p class="note">' + (UYE ? "Hesabını silince bu cihazdaki bilgilerin de silinir." : "Favorilerin, kombinlerin ve sepetin bu cihazda saklanır.") + "</p></section>" };
  }


  // --- Bilgi sayfaları ---
  function scrInfo(page) {
    const upd = "24 Aralık 2026";
    const pages = {
      iletisim: ["İletişim",
        "<p>" + saticiHtml().replace(esc(SITE.email), '<a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + "</a>") + "</p>" +
        "<h3>Satın alma adımları</h3><p>Dipbu Plus ve jeton: paketi seç, App Store ya da Google Play penceresinde tutarı gör ve onayla. Onaylamadan vazgeçebilirsin. Satın alma kaydın mağaza hesabında durur, sözleşme dili Türkçedir.</p>" +
        "<p>Mağaza alışverişleri: sözleşme mağazayla senin aranda kurulur; siparişi mağazanın sayfasında sen onaylarsın.</p>"],
      hakkinda: ["Hakkımızda",
        "<h3>Dipbu nedir?</h3><p>Giyim, ayakkabı, aksesuar ve ev mağazalarının ürünlerini ve indirimlerini tek yerde toplayan bağımsız bir rehberdir. Ürün satmıyoruz; “Mağazaya git” seni mağazanın kendi sitesine götürür.</p>" +
        "<h3>Veriler nereden geliyor?</h3><p>Fiyat, stok ve beden bilgisi mağazaların ürün listelerinden gün içinde birkaç kez okunur; ürün sayfasında son kontrol zamanı yazar. Kampanyalar mağazaların, bankaların ve operatörlerin kamuya açık duyurularından derlenir.</p>" +
        "<h3>İndirimi nasıl ölçüyoruz?</h3><p>Ürünlerin fiyatını kendimiz de kaydederiz. “Dipbu onaylı”, son 30 günde fiyatının düştüğünü kendi ölçümümüzde gördüğümüz üründür; indirimi ölçtüğümüz önceki fiyata göre hesaplanır. Diğer ürünlerde indirim, mağazanın yazdığı eski fiyata göredir.</p>" +
        "<h3>Doğruluk</h3><p>Mağazalar kampanyaları önceden haber vermeden değiştirebilir ya da bitirebilir. Fiyat, stok ve koşullar için son söz mağazanındır; satın almadan önce mağazanın sitesinde ya da mağazada kontrol et.</p>" +
        "<h3>Nasıl para kazanıyoruz?</h3><p>Bazı mağaza bağlantıları satış ortaklığı (affiliate) bağlantısı olabilir. Bu bağlantıdan alışveriş yaparsan mağaza bize küçük bir komisyon ödeyebilir; senin ödediğin fiyat değişmez. Hangi ürünün listeleneceğine ya da sıralamaya komisyon karar vermez.</p>" +
        "<h3>Sıralama</h3><p>“Önerilen” sırada üç şey öne çıkarır: ölçtüğümüz fiyat düşüşü ve indirim, bu cihazdaki favori ve gezinmelerinden çıkan ilgin, sepetinde ürünü olan mağazalar. Mağazalar dönüşümlü gelir, benzer ürünlerin sırası her açılışta değişir. Öteki sıralar yalnızca adındaki ölçüye göredir. Ücretli sıralama yoktur.</p>" +
        "<h3>Markalar ve logolar</h3><p>Sitede geçen marka adları ve logoları sahiplerine aittir; yalnızca mağazayı tanımanı kolaylaştırmak için gösterilir. Logolar mağazaların kendi sitelerindeki simgelerden otomatik alınır; alınamazsa renkli harf kutusu görünür. Dipbu listelenen markalarla resmi bir bağa sahip değildir. Logosunun kaldırılmasını isteyen marka bize ulaşırsa kaldırırız. Ürün fotoğrafları yalnızca mağazanın izin verdiği (satış ortaklığı ürün akışı ya da yazılı izin) durumlarda gösterilir; izin olmayan mağazanın ürünleri fotoğrafsız, adı, fiyatı ve mağaza bağlantısıyla listelenir. Ürün ya da kampanyasının listelenmesini istemeyen marka bize ulaşırsa kaldırırız.</p>" +
        (SITE.email ? '<h3>İletişim</h3><p>Öneri ve hata bildirimi için: <a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + "</a></p>" : "")],
      gizlilik: ["Gizlilik ve çerezler",
        "<p>Son güncelleme: " + upd + "</p>" +
        "<h3>Veri sorumlusu</h3><p>" + saticiHtml() + "</p>" +
        (uyelikAcik() || UYE ? "<h3>Hesap zorunlu değil</h3><p>Dipbu'yu hesap açmadan kullanırsın; giriş isteğe bağlıdır. " : "<h3>Hesap gerekmez</h3><p>" + (NATIVE ? "Uygulamada" : "Sitede") + " hesap ya da giriş yoktur; adını ve e-posta adresini istemiyoruz. ") + "Kart numaranı istemiyoruz. " + (ADRES_ACIK() ? "Teslimat adresini profiline ekleyebilirsin: yalnızca bu cihazda saklanır (telefonunun yedeği açıksa yedeğinde de bulunabilir); sepetini hazırlattığın mağazanın ödeme formuna senin yerine yazılır ve istediğin an silebilirsin. Adresindeki e-postayı doğrulamak için o e-posta Dipbu'nun Cloudflare üzerindeki sunucusuna gönderilir ve oraya 6 haneli kod yollanır; adres saklanmaz, kötüye kullanıma karşı yalnızca geri çevrilemeyen bir özeti en çok bir gün tutulur. Ödemeyi mağazanın kendi sayfasında yaparsın.</p>" : "Kimlik numaranı ve teslimat adresini istemiyoruz; teslimat ve ödeme bilgilerini mağazanın kendi sayfasında girersin.</p>") +
        (uyelikAcik() || UYE ? "<h3>Üyelik (isteğe bağlı)</h3><p>İstersen Google ya da Apple hesabınla giriş yapabilirsin; şifre yoktur. Girişte Google ya da Apple bize hesabının kimliğini, adını ve e-posta adresini (Apple'da gizli e-posta olabilir) iletir. Giriş yaparsan adın, e-posta adresin, giriş yöntemin ve hesabın açılış ve son giriş zamanı ile favori ürünlerin, favori mağazaların, kaydettiğin kampanyalar, kombinlerin, beden profillerin, özel alarmların ve Dipbu AI sohbetlerin (en çok son 30) hesabına yazılır ve Dipbu'nun Cloudflare üzerindeki sunucusunda, her hesap kendi ayrı kaydında saklanır; böylece başka cihazda giriş yapınca da görürsün. Sepetin ve son aramaların hesaba yazılmaz. Bunları eşitleme ve bildirimler (aşağıda) dışında hiçbir amaçla kullanmayız, kimseyle paylaşmayız. Profil &gt; Hesabımı sil ile hesabını ve hesaptaki bütün veriyi istediğin an silebilirsin. Giriş yapmazsan favorilerin, kombinlerin ve sohbetlerin hesaba yazılmaz.</p>" : "") +
        "<h3>Tercihlerin cihazında kalır</h3><p>Seçtiğin cinsiyet filtresi, kart ve üyelik seçimlerin, favori ürün ve mağazaların, kaydettiğin kombinler, sepetin, kaydettiğin kampanyalar ve son aramaların senin cihazında, " + (NATIVE ? "uygulamanın yerel hafızasında" : "tarayıcının yerel hafızasında (localStorage)") + " saklanır" + (uyelikAcik() || UYE ? "; giriş yaptıysan favorilerin, kampanyaların, kombinlerin, beden profillerin, özel alarmların ve Dipbu AI sohbetlerin yukarıda yazdığı gibi hesabına da yazılır." : "; sunucumuza gönderilmez.") + (PUSH ? " Bildirimleri açarsan nelerin tutulduğu aşağıda, Hatırlatmalar ve bildirimler bölümünde yazar." : "") + " Profil sayfasındaki “Bu cihazdaki tüm bilgilerimi sil” ile hepsini silebilirsin. Kart seçimi yalnızca “Bonus kartım var” gibi bir işarettir; kart bilgisi değildir.</p>" +
        "<h3>Çerezler</h3><p>" + (SITE.ga4 && !NATIVE ? "Yalnızca izin verirsen, siteyi geliştirmek için Google Analytics ile kullanım istatistikleri (hangi sayfaların açıldığı, mağaza bağlantılarına kaç kez tıklandığı gibi) toplanır ve bunun için Google çerezleri kullanılır. İzin vermezsen bu çerezler yüklenmez. Kararını Profil &gt; İzinlerim'den değiştirirsin." : "Çerez kullanmıyoruz ve reklam amaçlı takip yapmıyoruz. Uygulamayı geliştirmek için yalnızca aşağıda yazan kendi sayacımız çalışır.") + "</p>" +
        (SITE.logos ? "<h3>Mağaza logoları</h3><p>Mağaza logoları Google'ın site simgesi hizmeti üzerinden yüklenir. Bu sırada tarayıcın, her internet isteğinde olduğu gibi, Google'a IP adresi gibi teknik bilgileri iletir; kimliğini ya da tercihlerini göndermeyiz.</p>" : "") +
        "<h3>Fotoğrafla arama</h3><p>“Fotoğrafla kombin bul”u kullanırsan seçtiğin fotoğraf cihazında küçültülür ve içindeki giyim parçalarını çözümlemek için Dipbu'nun Cloudflare üzerinde çalışan hizmetine (Cloudflare Workers AI) gönderilir. İlk fotoğrafından önce iznini sorarız; izin vermezsen fotoğraf gönderilmez. Bu izni Profil &gt; İzinlerim'den geri alırsın. Fotoğraf yalnızca bu çözümleme için kullanılır; biz saklamayız ve kaydetmeyiz. Geriye yalnızca parçaların kategorisi, rengi ve kısa tarifi döner; ürünler cihazında, Dipbu'nun ürün listesinde aranır. İstek sırasında IP adresin gibi teknik bilgiler Cloudflare'e iletilir. Yüzünün görünmesini istemiyorsan yalnızca kıyafetlerin göründüğü bir fotoğraf seç.</p>" +
        "<h3>Dipbu AI</h3><p>Dipbu AI'a yazdığın istek, verdiğin cevaplar (kimin için, bütçe) ve kombinin parça tarifleri, isteği aranacak parçalara çevirmek için Dipbu'nun Cloudflare üzerinde çalışan hizmetine (Cloudflare Workers AI) gönderilir; bu hizmet yazdıklarını saklamaz. Son 30 sohbetin cihazında durur; giriş yaptıysan bütün cihazlarında aynı olsun diye hesabına da yazılır. Geçmiş'ten tek tek ya da “Tümünü temizle” ile silersin; hesabından da silinir. Ürünler ve fiyatlar modelden değil, mağazaların ürün listelerinden gelir. İsteğine kişisel bilgi yazma.</p>" +
        "<h3>Yapay zekâ sonucunu bildirme</h3><p>Mankende gör, Kendinde gör ya da Dipbu AI sonucunun altındaki “Bildir” ile bir sorunu bize iletebilirsin. Yalnızca hangi özellik olduğu, seçtiğin neden ve kombindeki ürünlerin adları gönderilir; görsel, fotoğrafın, avatarın ve yazdığın istek gönderilmez, kimin bildirdiği yazılmaz. Kötüye kullanıma karşı yalnızca o gün kaç bildirim gönderdiğin sayılır. Bildirimler 180 gün sonra silinir.</p>" +
        "<h3>Jeton ve satın almalar</h3><p>Mankende gör jetonla çalışır (üyeye her pazartesi 3 ücretsiz jeton); fotoğraf özellikleri ücretsizdir, kötüye kullanıma karşı günlük kullanım sayılır. Hakları saymak için bu cihaza rastgele bir kimlik verilir (adın, e-postan ya da cihazının bilgisi değildir); giriş yaptıysan hesabının kimliği kullanılır. Bu kimlikle Cloudflare üzerindeki sunucumuzda kaç hak kullandığın, Dipbu Plus ya da jetonun olup olmadığı, kuponun ve satın almanın mağazadaki işlem numarası tutulur. Yönetim özetimiz için aynı kimlikle gün gün kaç jeton harcadığın, kaç görsel ürettiğin ve bunların bize yapay zekâ maliyeti ile satın almalarının tutarı da tutulur; fotoğrafın, yazdığın istek, avatarın ve üretilen görseller bu kayıtta yoktur. Bu kayıt 400 gün sonra, hesabını silersen hemen kimliğinden ayrılır ve yalnızca toplam olarak kalır. Ödeme App Store ya da Google Play'de yapılır; kart bilgini görmeyiz. Hesabını silersen bu kayıtlarda kimliğin yerine onun geri çevrilemeyen özeti kalır; aynı hesapla yeniden girersen satın aldıkların geri gelir.</p>" +
        "<h3>Kendinde gör ve avatar</h3><p>Kendinde gör Dipbu Plus üyelerine açık isteğe bağlı bir özelliktir. Avatarı yalnızca Dipbu uygulamasında, kendi açık rızanla oluşturursun: kamera yüzünü önden ve iki yana dönükken üç kez çeker, önden çekimde kameranın tam görüntüsünü de alır (bu taramanın gerçek bir kişi olduğunu anlamak için yüz hatların cihazında incelenir, sunucuya gönderilmez). Bu dört fotoğraf, yazdığın boy ve kilo ile birlikte yalnızca avatar üretilsin diye Dipbu'nun Cloudflare üzerindeki sunucusuna ve oradaki yapay zekâ hizmetine (Cloudflare Workers AI) gönderilir; fotoğraflar işlem bitince silinir, hiçbir yerde saklanmaz ve yapay zekâ eğitiminde kullanılmaz. Saklananlar üretilen avatar, Kendinde gör görsellerin ve kişi profilindeki boy ve kilodur; avatar yalnızca senin hesabına bağlıdır, başkasına gösterilmez. Kendinde gör görselleri de yalnızca sana aittir. Mankende gör ve Kendinde gör görsellerin, hangi ürün ya da kombin olduğuyla birlikte hesabına kaydedilir (en çok son 300); Profil &gt; Görsellerim'den tek tek ya da toplu silersin. Avatarını yenilersen eski görsellerin kalır; avatarını silersen Kendinde gör görsellerin de silinir. Avatarı Kişilerim'den istediğin zaman silebilirsin; avatarı, kişiyi ya da hesabını silince avatar ve Kendinde gör görselleri birlikte silinir. Rızanı hangi metne ve ne zaman verdiğin, ispat için hesabını silene kadar saklanır. Çocuk profillerinde avatar yoktur.</p>" +
        "<h3>Kullanım ölçümü</h3><p>Dipbu'yu geliştirmek için kendi sayacımızla şu olayları aynı kimlikle sayarız: kayıt, Dipbu'yu açtığın günler, Mankende gör ve fotoğraf özelliğinin kullanılması, hakkın dolması, mağazaya gitme, ödeme ekranının açılması ve satın alma. Bu sayılar reklam için kullanılmaz, kimseyle paylaşılmaz ve 400 günden eski olanlar silinir." + (NATIVE ? "" : " Sitede uygulama penceresinin gösterilmesi ve “indir”e dokunulması da sayılır; sitede bu sayaç yalnızca kullanım istatistiğine izin verirsen çalışır, davet bağlantısına tıklanması kimliksiz sayılır.") + "</p>" +
        "<h3>Barındırma</h3><p>Site Cloudflare üzerinde yayınlanır. Cloudflare, güvenlik amacıyla ziyaretçilerin IP adresi gibi teknik kayıtlarını kısa süre tutabilir; biz de hataları bulmak için sunucumuzun teknik kayıtlarına bakabiliriz.</p>" +
        "<h3>Başka sitelere geçiş</h3><p>“Mağazaya git” bağlantısıyla başka bir siteye geçtiğinde o sitenin gizlilik politikası geçerli olur.</p>" +
        "<h3>Hatırlatmalar ve bildirimler</h3><p>“Hatırlat” düğmesi, kampanya tarihini senin takvim uygulamana ekler. Dipbu uygulamasında ise hatırlatma, izin verirsen telefonunda yerel bildirim olarak kurulur. Hatırlatmalar yalnızca senin cihazında tutulur; biz göremeyiz.</p>" +
"<p>Son 30 günün bildirimleri Profil &gt; Bildirimler'de listelenir. Bunun için favori ürünlerinin kimlikleri o an sorulur, saklanmaz (üyeysen hesabındaki favoriler kullanılır).</p>" +
        (PUSH ? "<p>Fiyat alarmlarını açarsan, telefonun Apple ve Google (Firebase Cloud Messaging) bildirim hizmetlerinden bir bildirim adresi alır ve favori ürünlerinin bildirim konularına abone olur; Dipbu Plus'taki Özel alarm da seçtiğin marka ve beden için aynı yolla çalışır. Favori ürünlerde “kim neyi favoriledi” listesi tutmayız, bildirimi konuya göndeririz. Favori kombinlerin fiyatını izlemek için bildirim adresin, kombinlerindeki ürünler ve kaydettiğin andaki toplam Dipbu'nun Cloudflare üzerindeki sunucusunda tutulur. Kampanya ve indirim bildirimleri ayrı bir izindir ve kapalı gelir: açarsan kimin için baktığın ile favori mağaza, marka ve kategorilerin de tutulur, yalnızca bu bildirimler için kullanılır. İki izin de Profil'den kapanır; ikisi de kapanınca bildirim adresin sunucumuzdan silinir. Gönderilen bildirimlerin kaydı 31 gün sonra silinir.</p>" : "") +
        "<h3>Hesap ve veri silme</h3><p>" + (uyelikAcik() || UYE ? "Hesabını Profil &gt; Hesabımı sil ile hemen silebilirsin. " : "") + "Çıkış yapınca ve hesabını silince bu cihazdaki bilgilerin de silinir. Hesap açmadıysan Profil &gt; “Bu cihazdaki tüm bilgilerimi sil” ile silersin. Neyin silinip neyin kaldığı ve e-postayla silme isteği: <a href=\"https://dipbu.app/hesap-silme.html\" target=\"_blank\" rel=\"noopener\">dipbu.app/hesap-silme</a>.</p>" +
        "<h3>Hangi hukuki dayanakla</h3><p>Verin, sen forma yazınca, giriş yapınca, kamera ya da galeriden fotoğraf seçince ve uygulamayı kullanırken otomatik yolla alınır.</p><p><b>Sözleşme</b> (KVKK m.5/2-c): üyelik, eşitleme, adres ve e-posta doğrulaması, Dipbu AI, jeton ve satın almalar, senin açtığın fiyat alarmları.</p><p><b>Yasal yükümlülük</b> (m.5/2-ç): satın alma kayıtları.</p><p><b>Meşru menfaat</b> (m.5/2-f): güvenlik, kötüye kullanımı önleyen sayımlar ve kendi kullanım sayacımız.</p><p><b>Açık rıza</b> (m.5/1; yüz verisi için m.6/3-a): avatar, fotoğraf çözümleme, kampanya bildirimleri ve Google Analytics. Rızanı istediğin an geri alabilirsin; avatarı silmek de rızanı geri alır.</p>" +
        "<h3>Kimlere aktarılır</h3><p>Verini satmayız. Yalnızca hizmeti çalıştıran şu şirketlere, o işin gerektirdiği kadar aktarılır: Cloudflare (sunucu, yapay zekâ, e-posta kodu), Google (giriş, bildirim, mağaza logoları, sitede izin verirsen Analytics), Apple (giriş, bildirim, satın alma) ve sepetini hazırlattığın mağaza.</p><p>Cloudflare, Google ve Apple'ın sunucuları Türkiye dışında olabilir. Oradaki koruma Türkiye'dekinden farklı olabilir ve haklarını orada aramak zorlaşabilir.</p><p>Sildiğin bilgiler Cloudflare'in kurtarma kopyasında en çok 30 gün daha kalabilir, sonra kendiliğinden yok olur.</p>" +
        "<h3>Çocuklar</h3><p>Dipbu çocuklara yönelik değildir. 18 yaşından küçüklerin avatarı oluşturulmaz; satın almayı velinin izniyle yap.</p>" +
        "<h3>Hakların</h3><p>KVKK m.11'e göre verinin işlenip işlenmediğini, amacını ve amacına uygun kullanılıp kullanılmadığını, kimlere aktarıldığını öğrenebilir; bilgi, düzeltme ve silme isteyebilir, bunların aktarılan yerlere bildirilmesini isteyebilir, yalnızca otomatik analizle aleyhine çıkan sonuca itiraz edebilir, zarara uğrarsan giderilmesini isteyebilirsin. " + (SITE.email ? 'İsteğini <a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + "</a> adresine yaz: en geç 30 günde ücretsiz yanıtlarız. " : "") + "Yanıtı yetersiz bulursan Kişisel Verileri Koruma Kurulu'na şikâyet edebilirsin.</p>"],
      kosullar: ["Kullanım koşulları",
        "<p>Son güncelleme: " + upd + "</p>" +
        "<h3>Bilgilendirme amaçlıdır</h3><p>Dipbu'daki kampanya bilgileri bilgilendirme amaçlıdır ve kamuya açık kaynaklardan derlenir. Kampanyaların süresi, kapsamı, fiyatları ve stokları mağazalar tarafından belirlenir ve değişebilir.</p>" +
        "<h3>Garanti yoktur</h3><p>Bilgilerin doğru ve güncel olması için özen gösteririz, ancak eksiksiz ya da hatasız olduğunu garanti etmeyiz. Kampanyanın mağazanın tüm şubelerinde geçerli olması ya da ürünün stokta bulunması garanti edilmez.</p>" +
        "<h3>Alışveriş mağaza ile yapılır</h3><p>Satın alma, iade, değişim ve teslimat dahil tüm işlemler ilgili mağaza ile senin aranda gerçekleşir. Bu işlemlerden doğan uyuşmazlıklarda taraf değiliz.</p>" +
        "<h3>Yapay zekâ özellikleri ve Dipbu Plus</h3><p>Dipbu ücretsizdir. Fotoğraf özellikleri (görselden ürün bulma ve fotoğraftan kombin) ücretsizdir; kötüye kullanımı önlemek için günlük bir üst sınır vardır. Mankende gör her görselde yapay zekâ maliyeti çıkardığı için jetonla çalışır (1 jeton = 1 görsel): üye olan herkese her pazartesi 3 ücretsiz jeton. Ücretsiz jeton her pazartesi 00:00'da (Türkiye saati) 3'e tamamlanır, üstüne eklenmez; Dipbu Plus'ta her abonelik döneminde 100'e tamamlanır. Satın alınan jeton kalıcıdır ve en son harcanır; daha önce oluşturulmuş bir manken görselini açmak jeton harcamaz.</p>" +
        "<p>Dipbu Plus aylık ya da yıllık, kendiliğinden yenilenen bir aboneliktir. Fiyatlara vergiler dahildir ve satın almadan önce ekranda yazar. İçeriği: her ay 100 jeton, Kendinde gör (ürünü ya da kombini kendi avatarında görme, her görsel " + KENDINDE_JETON + " jeton) ve özel alarm (seçtiğin markada bedenindeki ürün dip fiyata inince bildirim). Ücret, satın almayı onayladığında App Store ya da Google Play hesabından alınır. Abonelik, dönem bitmeden en az 24 saat önce iptal edilmezse aynı süre ve fiyatla yenilenir; iptal ve iade App Store ya da Google Play hesap ayarlarından yapılır. Ek jeton paketleri (20, 40 ve 60 jeton) tek seferliktir ve süresi dolmaz; hesabına anında yüklendiği için cayma hakkı yoktur (Mesafeli Sözleşmeler Yönetmeliği m.15/1-ğ). Hatalı satın almada iadeyi App Store ya da Google Play'den isteyebilir, bize de yazabilirsin. 18 yaşından küçüksen satın almayı velinin izniyle yap. Satın aldıkların, giriş yaptıysan hesabına, yapmadıysan o cihaza yazılır. Manken görselleri yapay zekâyla oluşturulan temsili görsellerdir.</p>" +
        "<h3>Satıcı</h3><p>Dipbu Plus ve jetonu sunan: " + saticiHtml() + "</p>" +
        "<h3>Uyuşmazlık</h3><p>Tüketici olarak kanundan doğan hakların saklıdır. Oturduğun yerdeki tüketici hakem heyetine ya da tüketici mahkemesine başvurabilirsin.</p>" +
        "<h3>Değişiklikler</h3><p>Koşullar değişirse güncel metin bu sayfada yeni tarihiyle yayınlanır. Değişiklik, satın aldığın jetonları ve içinde bulunduğun abonelik dönemini etkilemez.</p>"]
    };
    if (page === "izinler") return { tab: "", html: appbarBack("İzinlerim", "#/profil") + izinBolum() };
    const p = pages[page]; if (!p) return scrNotFound();
    return { tab: "", html: appbarBack(p[0], "#/profil") + '<article class="legal">' + p[1] + "</article>" + footerLinks() };
  }

  function scrNotFound(msg) {
    return { tab: "", yok: 1, html: appbarBack("Bulunamadı", "#/") + empty("🤷", "Sayfa bulunamadı", msg || "Aradığın sayfa yok ya da kaldırılmış.", "#/", "Dipbu'ya dön") };
  }
  const dataDate = () => { const d = window.DATA_UPDATED ? parseDay(window.DATA_UPDATED) : null; return d ? fDay(d) + " " + d.getFullYear() : "—"; };

  /* ================= Hatırlatma (telefon takvimi) ================= */
  const p2 = n => String(n).padStart(2, "0");
  const icsLocal = (d, h, m) => d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + "T" + p2(h) + p2(m) + "00";
  const icsEsc = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  function icsFor(c, r) {
    const url = pageUrl("#/kampanya/" + c.key), n = new Date();
    const stamp = n.getUTCFullYear() + p2(n.getUTCMonth() + 1) + p2(n.getUTCDate()) + "T" + p2(n.getUTCHours()) + p2(n.getUTCMinutes()) + p2(n.getUTCSeconds()) + "Z";
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dipbu//TR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
      "UID:" + c.key + "-" + isoDay(r.date) + "@dipbu", "DTSTAMP:" + stamp,
      "DTSTART:" + icsLocal(r.date, r.hour, 0), "DTEND:" + icsLocal(r.date, r.hour, 30),
      "SUMMARY:" + icsEsc(r.title + " · " + c.badge), "DESCRIPTION:" + icsEsc(c.title + "\n" + url), "URL:" + url,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(r.title), "TRIGGER:-PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  }
  function gcalFor(c, r) {
    const url = pageUrl("#/kampanya/" + c.key);
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(r.title + " · " + c.badge) +
      "&dates=" + icsLocal(r.date, r.hour, 0) + "/" + icsLocal(r.date, r.hour, 30) + "&ctz=Europe/Istanbul&details=" + encodeURIComponent(c.title + "\n" + url);
  }
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const inApp = () => /FBAN|FBAV|Instagram|TikTok|musical_ly|Bytedance|Line\/|Snapchat|Twitter/i.test(navigator.userAgent);
  function downloadICS(c, r) {
    const ics = icsFor(c, r), name = "indirim-" + c.brand + "-" + isoDay(r.date) + ".ics";
    if (isIOS()) {   // iPhone: Safari takvim dosyasını doğrudan "Takvime ekle" ekranında açar
      const a = document.createElement("a"); a.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics); a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove(); return;
    }
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  let lastFocus = null;
  /* Açık pencerede geri (telefonun geri hareketi, tarayıcının geri tuşu) önce yalnızca pencereyi kapatır, sayfa yerinde kalır.
     Pencere açılınca geçmişe aynı adresle bir kayıt eklenir. Geri basılınca o kayıt biter ve pencere kapanır (gecmisGeldi);
     pencere düğmeyle kapanırsa kayıt pencereBirak ile geri alınır; pencere kapatılıp başka sayfaya gidilirse yeni sayfa onun yerine yazılır (go).
     Pencere açıkken içindeki bağlantıya dokunulursa (Mankende gör'deki ürün) kayıt durur, pencere saklanır (PG.sakli) ve geri
     gelince olduğu gibi yeniden açılır: ürün → Mankende gör → sayfa. */
  const PG = { ust: !!(history.state && history.state.pencere), alt: !!(history.state && history.state.pencere === 2), geri: false, y: 0, is: null, sakli: [] };   // ust: geçmişin tepesi pencere kaydı · geri: kaydı biz geri alıyoruz · is: geri alma bitince yapılacak
  function pencereKaydi() {
    if (PG.geri) { PG.is = () => { if (document.getElementById("sheet") || trEl()) pencereKaydi(); }; return; }   // önceki pencerenin kaydı henüz geri alınıyor
    if (PG.ust) return;                             // pencereden pencereye geçiş: aynı kayıt kullanılır
    geriGor("simdi", routeNow());
    try { damga(); history.pushState({ pencere: 1, n: yigNo[yigNo.length - 1] }, ""); PG.ust = true; } catch (e) {}
  }
  // Pencerenin içindeki alt liste (Filtrele → Beden) kendi kaydını alır: telefonun geri tuşu önce pencerenin ilk listesine döner (el.ust), seçim durur
  function pencereAlt() {
    if (PG.geri) { const is = PG.is; PG.is = () => { if (is) is(); if (acikPencere()) pencereAlt(); }; return; }
    if (!PG.ust || PG.alt) return;
    try { history.pushState({ pencere: 2, n: yigNo[yigNo.length - 1] }, ""); PG.alt = true; } catch (e) {}
  }
  function pencereAltBirak() { if (!PG.alt || PG.geri) return; PG.geri = true; PG.y = window.scrollY; PG.alt = false; history.back(); setTimeout(() => { if (PG.geri) gecmisGeldi(); }, 800); }
  /* iPhone uygulaması: sayfadan ayrılırken, yeni sayfa çizilmeden hemen önce haber verilir; uygulama ekrandaki sayfanın görüntüsünü kenardan geri
     hareketi için saklar (CapacitorView.swift, SayfaYedegi). elle: ayrılınan kayıt dokunuşla mı açılmıştı; değilse iOS o kaydı atlayabilir, görüntüsü kullanılmaz. */
  let gorElle = true;
  function geriGor(y, h) {
    if (!NATIVE || !NP.DipbuGeri) return;
    try { window.webkit.messageHandlers.dipbuGeri.postMessage({ y, h, elle: gorElle }); } catch (e) {}
    gorElle = !!(navigator.userActivation && navigator.userActivation.isActive);
  }
  const pencereBas = b => '<div class="fs-head duz"><h2 id="sheet-t">' + b + '</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>";
  const acikPencere = () => { const el = document.getElementById("sheet"); return el && !el.dataset.kapaniyor ? el : null; };
  function pencereSakla(el, h) {                    // yeni sayfa yığına eklenmeden önce çağrılır
    const y = stack.length, sh = el.querySelector(".sheet");
    if (el.sakla) el.sakla();
    PG.sakli = PG.sakli.filter(s => s.y < y).slice(-4); PG.sakli.push({ y, h, el, st: PG.kay || 0, odak: PG.odak });
    if (sh) { sh.style.transition = sh.style.transform = ""; }
  }
  function pencereDon(h) {                          // geri gelindi: bu sayfada saklı pencere varsa yerine konur
    const s = PG.sakli.find(x => x.y === stack.length && x.h === h); PG.sakli = PG.sakli.filter(x => x.y < stack.length);
    if (!s || !PG.ust || acikPencere() || (UYE && s.el.querySelector(".uyeol-s"))) return;
    document.body.appendChild(s.el); document.body.classList.add("sheet-open"); s.el.classList.add("open"); lastFocus = null;
    if (s.el.don && s.el.don() === false) { closeSheet(true); return; }   // içeriği artık geçerli değil
    s.el.querySelector(".sheet").scrollTop = s.st;
    if (s.odak && s.el.contains(s.odak)) try { s.odak.focus({ preventScroll: true }); } catch (e) {}
  }
  function pencereBirak() {
    setTimeout(() => {                              // hemen değil: aynı anda yeni pencere açılabilir ya da sayfa değişebilir
      const el = document.getElementById("sheet");
      if (!PG.ust || PG.geri || trEl() || (el && !el.dataset.kapaniyor)) return;
      PG.geri = true; PG.y = window.scrollY; if (PG.alt) history.go(-2); else history.back();
      setTimeout(() => { if (PG.geri) gecmisGeldi(); }, 800);   // tarayıcı haber vermediyse gezinme kilitli kalmasın
    }, 0);
  }
  /* Geçmişte gezinme aynı sayfada kaldıysa yalnızca pencere kaydı değişmiştir; true dönerse sayfa yeniden çizilmez */
  function gecmisGeldi() {
    const biz = PG.geri, is = PG.is; PG.geri = false; PG.is = null;
    const alttaydi = PG.alt; PG.ust = !!(history.state && history.state.pencere); PG.alt = PG.ust && history.state.pencere === 2;
    const ayni = routeNow() === current;
    if (ayni) {
      if (!biz && !PG.ust && trEl()) avTaraDur(AVT);   // yüz taramasında geri: yalnız tarama kapanır, kişi sayfası ve yazılanlar durur
      const el = document.getElementById("sheet"), acik = el && !el.dataset.kapaniyor;
      if (biz) { if (!PATHS) window.scrollTo(0, PG.y); }   // # adreslerinde tarayıcı konumu kendisi geri yüklüyor
      else if (acik && (!PG.ust || (alttaydi && !PG.alt && !(el.ust && el.ust())))) closeSheet();
      else if (!acik && PG.ust) pencereBirak();      // ileri tuşuyla boş kayda gelindi: geri alınır
    }
    if (is) setTimeout(is, 0);
    else if (ayni && !biz && !alttaydi && !PG.ust && !document.getElementById("sheet")) {      // aynı adresin eski kaydı (silinen arama): boş basış olmasın, bir öncekine geçilir
      const i = yigNo.lastIndexOf(history.state && history.state.n);
      if (i >= 0 && i < stack.length - 1) { stack.length = yigNo.length = i + 1; geriIzni(); if (i > 0) history.back(); }
    }
    return ayni;
  }
  const SILEN = "[data-sohbet-sil],[data-kisi-sil],[data-kisi-temizle],[data-av-sil-onay],[data-uye-sil-onay]";   // ilk düğme siliyorsa açılışta odak ona değil pencereye verilir
  function openSheet(html) {
    closeSheet(true);
    lastFocus = document.activeElement;
    const el = document.createElement("div");
    el.className = "sheet-wrap"; el.id = "sheet";
    el.innerHTML = '<div class="sheet-back" data-close-sheet></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t"><div class="sheet-grab"></div>' + html + "</div>";
    document.body.appendChild(el);
    document.body.classList.add("sheet-open");
    pencereKaydi();
    requestAnimationFrame(() => { el.classList.add("open"); let f = el.querySelector("button,a"); if (f && f.matches(SILEN)) { f = el.querySelector(".sheet"); f.tabIndex = -1; f.style.outline = "none"; } if (f) f.focus(); });
    return el;                                      // el.don: pencereye geri dönülünce çağrılır (pencereDon)
  }
  function closeSheet(instant, sure) {
    const el = document.getElementById("sheet"); if (!el) return;
    document.body.classList.remove("sheet-open");
    if (instant) el.remove(); else { el.dataset.kapaniyor = "1"; el.classList.remove("open"); setTimeout(() => el.remove(), sure || 200); }
    pencereBirak();
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
    if (SOHBET_YENILE) { SOHBET_YENILE = false; setTimeout(sohbetTazele, instant ? 0 : 220); }
    if (GK_YENILE) { GK_YENILE = false; setTimeout(soft, instant ? 0 : 220); }   // günün kombininin görseli üretildi: kartta görünsün
  }
  function remindSheet(c) {
    const r = remindInfo(c); if (!r) return;
    if (NATIVE && NP.LocalNotifications) {
      openSheet('<h2 id="sheet-t">' + I.bell + esc(r.label) + "</h2><p>" + esc(c.b.name) + ", " + esc(c.badge) + "<br>Hatırlatma: <b>" + esc(r.when) + "</b></p>" +
        '<button class="btn block" data-notify="' + c.key + '">Bildirimle hatırlat</button>' +
        '<a class="btn block line" href="' + esc(gcalFor(c, r)) + '" target="_blank" rel="noopener" data-gcal="' + c.key + '">Google Takvim\'e ekle</a>' +
        '<button class="btn block ghost" data-close-sheet>Vazgeç</button>');
      return;
    }
    openSheet('<h2 id="sheet-t">' + I.bell + esc(r.label) + "</h2><p>" + esc(c.b.name) + ", " + esc(c.badge) + "<br>Hatırlatma: <b>" + esc(r.when) + "</b></p>" +
      '<a class="btn block" href="' + esc(gcalFor(c, r)) + '" target="_blank" rel="noopener" data-gcal="' + c.key + '">Google Takvim\'e ekle</a>' +
      '<button class="btn block line" data-ics="' + c.key + '">' + (isIOS() ? "iPhone takvimine ekle" : "Telefon takvimine ekle (.ics)") + "</button>" +
      (inApp() ? '<p class="sheet-warn">Instagram, TikTok gibi uygulamaların içindeki tarayıcıda telefon takvimi açılmayabilir. Google Takvim\'i kullan ya da sayfayı Safari/Chrome\'da aç.</p>' : "") +
      '<button class="btn block ghost" data-close-sheet>Vazgeç</button>');
  }

  /* ================= Yönlendirme, geri tuşu, kaydırma konumu ================= */
  const stack = [routeNow()];
  const scrollPos = {}, YER = {};      // kaydırma yeri: adrese göre ve geçmiş kaydına göre (aynı sayfa geçmişte iki kez olabilir)
  let current = routeNow();
  /* Her geçmiş kaydının kendi numarası var (history.state.n); yigNo, stack ile aynı sırada durur. Geri gelindiği adresten değil numaradan anlaşılır:
     adrese bakınca Dipbu → Sepet → Dipbu (alt menü) geri sanılıyor, sonraki geride sayfa baştan açılıyor, eski bir sayfanın yeri de karışıyordu. */
  const yigNo = [(history.state && history.state.n) || 0], yeniNo = (() => { const k = Date.now().toString(36); let i = 0; return () => k + "-" + (++i); })();
  // Bildirimden, Favoriler'den ya da bir kombin sayfasından açılan Dipbu AI'da "Geri" düğmesi olur (alt menüden açılan ana sayfadır, olmaz)
  let geriIzni = () => {};      // iPhone: kenardan geri açık mı, yeniden bakılır
  const AI_GERI = new Set(); let aiGeri = false;
  const aiAcGeri = () => { aiGeri = routeNow().indexOf("#/ai") !== 0; go("#/ai"); };
  function damga() {
    const i = Math.max(0, stack.length - 1), n = yigNo[i] = yigNo[i] || yeniNo(), st = history.state; yigNo.length = i + 1;
    if (!st || st.n !== n) try { history.replaceState(Object.assign({}, st, { n }), ""); } catch (e) {}
  }

  function parse(h) {
    const raw = (h || "#/").replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    const parts = path.split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } }), params = Object.fromEntries(new URLSearchParams(qs || ""));
    // "/urun/mont/kadin" (arama motorundan ve paylaşılan bağlantıdan gelinir): cinsiyet adresin yolunda. Süzgeç, sıralama ve arama da onu bilmeli,
    // yoksa kadın sayfasında beden seçince "Hepsi"ye dönüp erkek ürünü geliyordu
    if (parts[0] === "urun" && !params.k && WHO.some(w => w[0] === parts[2])) params.k = parts[2];
    return { parts, params };
  }

  /* Cinsiyete göre süzülen liste ekranları (v167): ana sayfa, Dipbu, kategori, mağaza ve marka sayfaları (ev ürünleri hariç).
     Bu ekranlarda cinsiyet adresten okunur (fNorm). Cinsiyetsiz adresle uygulama içinden gelindiyse (alt menü, Kategoriler sayfası,
     ürün sayfasındaki bağlantı) telefonda hatırlanan cinsiyet adrese yazılır; ana sayfa açılışta da. Dışarıdan açılan
     cinsiyetsiz bağlantı (paylaşılan, arama motoru) herkeste "Hepsi" açar. */
  function listeRotaMi(h) {
    const { parts, params } = parse(h);
    if (!parts.length) return true;
    if (parts[0] === "dipbu") return !params.p;
    if (parts[0] === "urun") return !!PMAP[parts[1]] && !EVK.has(parts[1]);
    if (parts[0] === "marka") return !!BRANDS[parts[1]] && BRANDS[parts[1]].kind !== "ev";
    if (parts[0] === "indirim") return !!parts[1] && !(parts[2] && EVK.has(parts[2]));
    return false;
  }
  function kEkle(h) {
    if (gender === "all" || !listeRotaMi(h)) return h;
    const { parts, params } = parse(h);
    if (WHO.some(w => w[0] === params.k) || (parts[0] === "urun" && WHO.some(w => w[0] === parts[2]))) return h;
    return h + (h.includes("?") ? "&" : "?") + "k=" + gender;
  }
  // Açık sayfanın cinsiyeti (arama önerisinin bağlantısı aynı cinsiyette kalsın)
  function sayfaK() { const h = routeNow(); if (!listeRotaMi(h)) return gender; const { parts, params } = parse(h); return WHO.some(w => w[0] === params.k) ? params.k : parts[0] === "urun" && WHO.some(w => w[0] === parts[2]) ? parts[2] : "all"; }

  const TITLES = { kisi:"Kişilerim", adres:"Profilim", kaydir:"Sırayla keşfet", kategoriler:"Kategoriler", markalar:"Markalar", magazalar:"Mağazalar", kuponlar:"Kampanyalar", dipbu:"Dipbu'da buldum: en yüksek indirimli ürünler", sepet:"Sepetim", taktikler:"Günün en akıllı alışverişi", taktik:"Akıllı alışveriş", "sana-ozel":"Sana özel", favoriler:"Favoriler", ara:"Ara", kampanyalar:"Tüm kampanyalar", takvim:"İndirim takvimi", profil:"Profilim", bildirimler:"Bildirimler", gorseller:"Görsellerim", hakkinda:"Hakkımızda", gizlilik:"Gizlilik", kosullar:"Kullanım koşulları" };
  /* Çizim sırasında beklenmeyen bir hata olursa ekran boş ya da yarım kalmaz: kısa bir açıklama ve
     çıkış yolları gösterilir, hata da (ölçüm açıksa) bildirilir. */
  function render(opts) {
    try { renderHam(opts); damga(); }
    catch (e) {
      try { console.error(e); } catch (e2) {}
      hataBildir("render", e);
      const app = document.getElementById("app"); if (!app) return;
      app.classList.remove("no-tabbar"); const tb = document.getElementById("tabbar"); if (tb) tb.classList.remove("hidden");
      app.innerHTML = '<div class="hata-ekrani" role="alert"><h2>Bu ekran açılamadı</h2><p>Beklenmeyen bir sorun oluştu. Yeniden deneyebilir ya da ana sayfaya dönebilirsin.</p>' +
        '<div class="hata-dugme"><button class="btn" onclick="location.reload()">Yeniden dene</button><a class="btn line" href="' + (PATHS ? "/" : "#/") + '">Ana sayfa</a></div></div>';
    }
  }
  let HATA_SAYI = 0;
  function hataBildir(yer, e) {
    if (HATA_SAYI++ > 4) return;                 // aynı oturumda en çok 5 bildirim
    try { track("js_error", { where: yer, message: String((e && e.message) || e).slice(0, 140), route: String(location.pathname + location.hash).split("?")[0].slice(0, 60), v: (document.querySelector('script[src*="app.js"]') || { src: "" }).src.split("v=")[1] || "" }); } catch (e2) {}
  }
  window.addEventListener("error", ev => { if (ev && ev.message && !/Script error/i.test(ev.message)) hataBildir("window", ev.error || ev.message); });
  window.addEventListener("unhandledrejection", ev => hataBildir("promise", ev && ev.reason));
  /* Uygulama güncel listeyi henüz alamadıysa (yavaş ağ, internet yok) fiyatların tarihi açıkça yazılır (index.html, urunYukle) */
  function eskiNot(app) {
    if (!window.DIPBU_ESKI || /^#\/(adres|kisi|profil|bildirimler|hakkinda|gizlilik|kosullar|iletisim|izinler|hosgeldin)([/?]|$)/.test(routeNow())) return;   // fiyat göstermeyen sayfada yazılmaz
    const bar = app.querySelector(".appbar"), t = seenText(); if (!bar) return;
    const p = document.createElement("p"); p.className = "lsay eski-not"; p.setAttribute("role", "status");
    p.textContent = (window.DIPBU_ESKI === "iniyor" ? "Fiyatlar güncelleniyor." : "Güncel fiyatlar alınamadı.") + (t ? " Gördüklerin " + t + " tarihli." : "");
    bar.insertAdjacentElement("afterend", p);
  }
  // Güncel liste arkadan geldi (yeni) ya da durumu değişti: listeden türetilen her şey bırakılır, açık ekran yerinde yenilenir
  let ILK_TIK = "";   // tam liste gelmeden dokunulan süzgeç düğmesi: liste gelince açılır
  window.DIPBU_VERI = yeni => {
    if (yeni) {
      FINDS = null; SUZ = null; TERCIH = null; KCAT = { k: "", n: -1, rows: [] }; KTUM = { imza: "", rows: [], bekleyen: 0 };
      DECK = { k: "", l: [] }; QSON = { k: "", ev: null }; QMW = { k: "", s: null };
      [RECO, FMEMO, QETK, KADAY, KURAN, TAZE].forEach(m => m.clear());   // TOHUM değişmez: ürünlerin sırası yerinde kalır
    }
    if (yeni && ILK_TIK) { const s = ILK_TIK; ILK_TIK = ""; setTimeout(() => { const e = document.querySelector(s); if (e) e.click(); }, 60); }
    const ciz = () => { if (document.querySelector("#sheet.open, .sheet-open")) setTimeout(ciz, 1000); else soft(); };
    ciz();
  };
  /* Açık kalan uygulama ya da sekme: ürün listesi yalnızca açılışta iniyordu, telefonda arkada bekleyen uygulama ertesi gün dünkü
     fiyatı ve tükenmiş ürünü gösteriyordu (22 Aralık 2026). Ekrana dönünce ve açıkken 10 dakikada bir küçük dosyaya bakılır; yeni okuma
     varsa liste ve katalog yerinde yenilenir. */
  let VBAK = Date.now(), VSUR = false;
  function veriBak() {
    if (VSUR || window.DIPBU_ILK || window.DIPBU_ESKI || document.visibilityState === "hidden" || Date.now() - VBAK < 6e5) return;
    VBAK = Date.now(); VSUR = true; const kok = NATIVE ? "https://dipbu.app/" : "/", bitti = () => { VSUR = false; };
    fetch(kok + "data/yenileme.json?t=" + VBAK, { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => {
      const t = Date.parse((j && j.at) || ""), yeni = t ? new Date(t + 108e5).toISOString().slice(0, 16) : ""; if (!(yeni > String(window.PRODUCTS_SEEN_AT || "9"))) return bitti();
      const once = window.DEALS, el = document.createElement("script"); el.src = kok + "data/products.js?v=" + yeni.replace(/\D/g, "");
      el.onerror = bitti; el.onload = () => { bitti(); if (window.DEALS === once) return; KTAZE = 0; katTazele(); Object.keys(KBYID).forEach(k => { delete KBYID[k]; }); window.DIPBU_VERI(true); };
      document.body.appendChild(el);
    }).catch(bitti);
  }
  document.addEventListener("visibilitychange", veriBak); setInterval(veriBak, 60e3);
  /* Aynı görsel yeniden oluşturulmaz: ekran yenilenince (açılışta tam liste, günün kombini, katalog… art arda gelir) yüklenmiş
     fotoğrafın kendisi yeni karta taşınır. Yeniden oluşturulan fotoğraf telefonda bir an boş kalıp geri geliyordu. */
  function gorselKoru(app, yaz) {
    const eski = new Map();
    app.querySelectorAll("img[src]").forEach(im => { if (im.complete && im.naturalWidth) { const u = im.getAttribute("src"); eski.has(u) ? eski.get(u).push(im) : eski.set(u, [im]); } });
    yaz();
    if (eski.size) app.querySelectorAll("img[src]").forEach(y => {
      if (y.hasAttribute("onload") || y.classList.contains("br-logo") || (y.classList.contains("lg-img") && !y.closest(".has-img"))) return;   // yüklenince iş yapan görsel: yeniden yüklenmeli
      const l = eski.get(y.getAttribute("src")), im = l && l.shift(); if (!im) return;
      [...im.attributes].forEach(a => { if (!y.hasAttribute(a.name)) im.removeAttribute(a.name); });
      [...y.attributes].forEach(a => { if (im.getAttribute(a.name) !== a.value) im.setAttribute(a.name, a.value); });
      y.replaceWith(im);
    });
  }
  const KAYAN = ".chips, .lbar, .falt, .kbub, .lact, .ltabs";
  function renderHam(opts) {
    refresh();
    // yana kayan satırlar (süzgeç çubuğu, alt türler, kategori kısa yolları…) aynı ekranda yenilenince yerinde kalır
    const cipYer = opts && opts.keepChips ? [...document.querySelectorAll("#app " + KAYAN.split(", ").join(", #app "))].map(e => [e.classList[0], e.scrollLeft]) : null;
    const { parts, params } = parse(routeNow());
    if (parts[0] !== "gorseller") GAL_SEC = null;
    if (parts[0] !== "kisi") TASLAK = null;   // düzenleme ekranından çıkıldıysa taslak bırakılır
    if (parts[0] !== "bildirimler") BIL_ZIYARET = null;
    let r, title = "";
    /* Ana sayfa küçük listeyle açıldıysa (index.html) tam liste gelene kadar yalnızca ana sayfa akışı çizilir. Diğer ekranlar
       (süzgeç, arama, sepet, ürün…) eksik listeden yanlış sayı ya da "ürün yok" göstermesin diye kısa bir süre bekler. */
    if (window.DIPBU_ILK && !(parts[0] === undefined && (FCTX = { base: "#/", store: "", cat: "", br: "" }, akisMi(fNorm(params)))))
      r = { tab: { sepet: "sepet", favoriler: "fav", kategoriler: "kategoriler", ai: "ai" }[parts[0]] || "dipbu", html: appbarFind("Ürün, marka ara", params.q || "", "") + '<p class="lsay" role="status">Ürünler yükleniyor…</p><div class="pgrid">' + ISK_KART.repeat(6) + "</div>" };
    else switch (parts[0]) {
      case undefined: r = scrFinds(params); break;
      case "kaydir": r = scrDeck(); break;
      case "hosgeldin": r = scrWelcome(welcomeStep); break;
      case "kategoriler": ondenIndir(false); r = scrCategories(); break;
      case "markalar": r = scrPBrands(params); break;
      case "indirim": r = scrPBrand(parts[1], parts[2], params); if (r.title) title = r.title; break;
      case "urun": r = scrProduct(parts[1], params); if (PMAP[parts[1]]) title = PMAP[parts[1]].name + " indirimleri"; if (PMAP[parts[1]] && parts[2] && WHO.some(w => w[0] === parts[2])) title = WHO.find(w => w[0] === parts[2])[1] + " " + PMAP[parts[1]].name.toLocaleLowerCase("tr-TR") + " indirimleri"; break;
      case "magazalar": r = scrStores(params); break;
      // "Mağaza kampanyaları ve kuponları" bölümü kaldırıldı (19 Aralık 2026): eski adresler mağazalara gider
      case "kuponlar": case "kampanyalar": case "takvim": r = scrStores(params); break;
      case "dipbu": r = params.p ? scrItem(params.p, params) : scrFinds(params); if (r.title) title = r.title; break;
      case "kombin": r = scrKombin(); title = "Fotoğraftan kombin"; break;
      case "gunun-kombini": r = scrGK(parts[1] === "erkek" ? "erkek" : "kadin"); title = "Günün kombini"; break;
      case "ai": if (params.kombin) { kombinPaylasildi(params.kombin); history.replaceState(null, "", urlOf("#/ai")); stack[stack.length - 1] = "#/ai"; current = "#/ai"; }
        r = scrAI(); title = "Dipbu AI: kombin kur, ürün sor"; break;
      case "ev": r = scrEv(params); title = "Dipbu Home: nevresim, havlu, sofra ve dekorasyonda indirimler"; break;
      case "sepet": r = scrCart(); break;
      case "taktikler": r = scrTactics(); break;
      case "taktik": r = scrTactic(parts[1]); break;
      case "marka": r = scrBrand(parts[1], params); if (BRANDS[parts[1]]) title = BRANDS[parts[1]].name + " indirimleri ve kampanyaları"; break;
      case "sana-ozel": r = scrPerks(params); break;
      case "favoriler": r = scrFavs(params); break;
      case "ara": {   // ayrı arama ekranı kaldırıldı: eski bağlantılar Dipbu aramasına gider (sekmede artık Mağazalar var)
        const h = "#/" + (params.q ? "?q=" + encodeURIComponent(params.q) : "");
        history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h;
        return renderHam(opts);
      }
      case "k": {
        // dipbu.app/k ve /k/<no> (yalnız rakam): paylaşılan gönderiler. Öbürü davet bağlantısı (dipbu.app/k/KOD): kod saklanır, ana sayfa açılır
        if (!parts[1] || /^\d{1,6}$/.test(parts[1])) { r = parts[1] ? scrGK("k" + parts[1]) : scrK(); title = r.title || "Paylaştıklarımız"; break; }
        davetYakala(parts[1]);
        history.replaceState(null, "", urlOf("#/")); stack[stack.length - 1] = "#/"; current = "#/";
        return renderHam(opts);
      }
      case "kampanya": r = scrDeal(parts[1]); if (BYKEY[parts[1]]) title = BYKEY[parts[1]].b.name + ": " + BYKEY[parts[1]].badge; break;
      case "profil": r = scrProfile(); break;
      case "bildirimler": r = scrBildirimler(); break;
      case "gorseller": r = scrGaleri(); break;
      case "kisi": r = scrKisi(parts[1], params); break;
      case "adres": r = ADRES_ACIK() ? scrAddr(parts[1]) : scrProfile(); break;   // teslimat adresi yalnızca uygulamada; sitede profile açılır
      case "hakkinda": case "gizlilik": case "kosullar": case "iletisim": case "izinler": r = scrInfo(parts[0]); break;
      default: r = scrNotFound();
    }
    const ad = r && r.yok ? "Sayfa bulunamadı" : title || TITLES[parts[0]];
    document.title = ad ? ad + " · Dipbu" : "Dipbu: giyim, ayakkabı ve takı indirimleri tek yerde";   // ana sayfa: index.html <title> ve tools/build-pages.js HOME_BASLIK ile aynı metin
    const app = document.getElementById("app");
    // Aynı ekran yenilenirken (katalog parçası indi…) arama kutusuna yazmaya devam edilebilsin: odak, yazı ve öneriler korunur
    const ae = document.activeElement, odak = ae && ae.id === "pq" && (!opts || (opts.keepChips !== false && !opts.geri)) ? { v: ae.value, a: ae.selectionStart, b: ae.selectionEnd, acik: !(document.getElementById("qoner") || { hidden: true }).hidden } : null;
    const aiYazi = ae && ae.id === "aiq" && ae.value && !YAZ.eylem && opts && opts.keepChips ? { v: ae.value, a: ae.selectionStart, b: ae.selectionEnd } : null;   // cevap gelirken yazılan sonraki mesaj
    YAZ.bek = false;
    document.body.classList.remove("qacik");
    gorselKoru(app, () => { app.innerHTML = r.html; });
    eskiNot(app);
    araPh();
    if (aiYazi) { const el = document.getElementById("aiq"); if (el) { el.value = aiYazi.v; try { el.focus({ preventScroll: true }); el.setSelectionRange(aiYazi.a, aiYazi.b); } catch (e) {} } }
    if (odak) { const el = document.getElementById("pq"); if (el) { if (el.value !== odak.v) el.value = odak.v; try { el.focus({ preventScroll: true }); el.setSelectionRange(odak.a, odak.b); } catch (e) {} if (odak.acik) qOneriGoster(); } }
    app.classList.toggle("no-tabbar", !!r.noTab);
    const tb = document.getElementById("tabbar");
    tb.classList.toggle("hidden", !!r.noTab);
    // Alt menü: Mağazalar kendi sekmesinde (eski Ara sekmesinin yeri); mağaza detayı da o sekmeyi yakar
    const tabOn = { kesfet: "dipbu", sana: "", profil: "", ara: "dipbu" }[r.tab] || r.tab;
    tb.querySelectorAll("[data-tab]").forEach(a => { const on = a.dataset.tab === tabOn; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    const cbd = document.getElementById("cart-badge");
    if (cbd) { const n = window.DIPBU_ILK ? cart.length : sepetSay(); cbd.hidden = !n; cbd.textContent = n; }
    document.getElementById("toast").classList.toggle("high", !!r.noTab);
    const cb = document.getElementById("consent"); if (cb) cb.classList.toggle("high", !!r.noTab);
    if (r.after) r.after();
    /* Kart fotoğraf galerisi için mağaza detay dosyaları: yalnızca ekrana giren kartların mağazası,
       yalnızca veri tasarrufu kapalıyken ve yavaş bağlantı değilken istenir. */
    (function () {
      const c = navigator.connection || {};
      if (c.saveData || /2g/.test(c.effectiveType || "") || !window.IntersectionObserver) return;
      const kartlar = app.querySelectorAll(".pcard[data-s]"); if (!kartlar.length) return;
      const iste = s2 => {
        if (!s2) return;
        if (DSTATE[s2] === "ok") { kartGaleri(s2); return; }
        if (DSTATE[s2]) return;
        loadDetail(s2, () => kartGaleri(s2));
      };
      const io = new IntersectionObserver(gir => {
        // Bir mağazanın kartları birlikte işlenir: aynı anda görünen kartlar için bir kez
        const gor = new Set(); gir.forEach(g => { if (!g.isIntersecting) return; io.unobserve(g.target); gor.add(g.target.dataset.s); });
        gor.forEach(iste);
      }, { rootMargin: "300px" });
      kartlar.forEach(k => io.observe(k));
      /* Yedek: bazı ortamlarda (sekme arka planda, eski tarayıcı) gözlemci hiç tetiklenmiyor.
         Kısa bir süre sonra hiçbir dosya istenmediyse listenin başındaki mağazalar doğrudan istenir. */
      setTimeout(() => {
        if (Object.keys(DSTATE).length) return;
        const ilk = [];
        [...kartlar].slice(0, 24).forEach(k => { const s2 = k.dataset.s; if (s2 && !ilk.includes(s2)) ilk.push(s2); });
        ilk.slice(0, 4).forEach(iste);
      }, 1200);
    })();
    galeriBagla(app);
    const itg = document.getElementById("it-gal"); if (itg) galeriDokunus(itg, null);
    const satirlar = [...app.querySelectorAll(KAYAN)];
    if (cipYer) { const kul = new Set(); satirlar.forEach(row => { const i = cipYer.findIndex((c, j) => !kul.has(j) && c[0] === row.classList[0]); if (i >= 0) { kul.add(i); row.scrollLeft = cipYer[i][1]; } }); }
    else satirlar.forEach(row => { if (row.classList.contains("lbar")) return; const on = row.querySelector(".chip.on, .ac.on, .lt.on, .kb.on"); if (!on) return;
      // konum satıra göre (offsetLeft geniş ekranda ortalanmış kabın kenarından ölçüyordu, seçili öğe kaçıyordu)
      const x = on.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft; if (x + on.offsetWidth > row.clientWidth) row.scrollLeft = x - 16; });
    if (opts && opts.scroll != null) window.scrollTo(0, opts.scroll);
  }

  const yol = h => String(h).split("?")[0];
  const urunOf = h => (String(h).match(/[?&]p=([^&#]+)/) || [])[1] || "";
  let renkGecis = false;   // renk seçimi: aynı ürünün başka rengi, sayfa yerinde kalır
  let yerine = false;      // goReplace ile gelindi (geçmişe kayıt eklenmedi)
  function onRoute() {
    const pen = acikPencere(), yerinde = AI_YERINDE; AI_YERINDE = false;
    if (pen) { const sh = pen.querySelector(".sheet"); PG.kay = sh ? sh.scrollTop : 0; PG.odak = document.activeElement; }
    closeSheet(true);
    let h = routeNow();
    /* Uygulamada (# adresleri) bağlantılar go()'dan geçmeden açılır: cinsiyetsiz liste adresine yeni gelindiyse (geri değil)
       hatırlanan cinsiyet burada adrese yazılır (sitede go() yazar) */
    const no = history.state && history.state.n, yer = yerine || !no ? -1 : yigNo.lastIndexOf(no), son = stack.length - 1;
    const geriMi = yer >= 0 && yer < son;
    if (!PATHS && !yerine && !geriMi) { const h2 = kEkle(h); if (h2 !== h) { try { history.replaceState(null, "", h2); h = h2; } catch (e) {} } }
    /* Ürün sayfasından başka bir ürüne (benzer ürünler, sepetteki benzerler) geçilince sayfa başa döner.
       Yol aynı ("#/dipbu") olduğu için eskiden "aynı ekran" sayılıyor, yeni ürün eski kaydırma konumunda açılıyordu. */
    const baskaUrun = urunOf(h) !== urunOf(current) && !renkGecis;
    renkGecis = false;
    const ayniEkran = yol(h) === yol(current) && !baskaUrun;
    scrollPos[current] = window.scrollY; if (yigNo[son]) YER[yigNo[son]] = window.scrollY;
    const onceki = current;
    if (onceki.indexOf("#/ai") === 0 && h.indexOf("#/ai") !== 0) aiGorul();   // yarım saat AI sayfasından çıkınca başlar
    let back = false, onceki2 = false;      // onceki2: bir önceki sayfaya bağlantıyla dönüldü (alt menü); yeni kayıttır ama yeri korunur
    if (yerine) { yerine = false; stack[Math.max(0, stack.length - 1)] = h; }   // goReplace: geçmişe kayıt eklenmedi, yığına da eklenmez
    else if (geriMi) { stack.length = yigNo.length = yer + 1; stack[yer] = h; back = true; }
    else { if (pen) pencereSakla(pen, onceki); if (PG.yerinde) PG.yerinde = false; else geriGor("geri", onceki); onceki2 = son > 0 && stack[son - 1] === h; stack.push(h); yigNo[stack.length - 1] = 0; }
    if (stack.length > 60) { const n = stack.length - 60; stack.splice(0, n); yigNo.splice(0, n).forEach(k => { delete YER[k]; }); PG.sakli.forEach(s => { s.y -= n; }); }
    current = h;
    if (h.startsWith("#/hosgeldin")) { welcomeStep = 1; tmpPerks = null; }
    /* Aynı listede süzgeç ya da sıralama değişti (yalnızca "daha fazla göster" değil): liste aşağıdaysa başına dönülür,
       yoksa yeni sonuçlar eski kaydırma konumunda, ekranın ortasında açılıyordu */
    const pa = Object.assign({}, parse(onceki).params), pb = Object.assign({}, parse(h).params); delete pa.n; delete pb.n;
    const suzgecDegisti = ayniEkran && !back && JSON.stringify(pa) !== JSON.stringify(pb);
    damga();
    if (aiGeri && h.indexOf("#/ai") === 0) AI_GERI.add(yigNo[stack.length - 1]);
    aiGeri = false;
    const eskiYer = back && YER[no] != null ? YER[no] : back || onceki2 || (yerinde && h === "#/ai") ? scrollPos[h] : null;
    render({ scroll: eskiYer != null && (back || !ayniEkran) ? eskiYer : ayniEkran ? window.scrollY : 0, keepChips: ayniEkran, geri: back });
    if (back) { pencereDon(h); if (NATIVE && NP.DipbuGeri) requestAnimationFrame(() => requestAnimationFrame(() => { try { window.webkit.messageHandlers.dipbuGeri.postMessage({ y: "hazir" }); } catch (e) {} })); }   // geri gelinen sayfa çizildi
    if (suzgecDegisti) listeBasinaDon();
  }
  function listeBasinaDon() {
    const kutu = document.getElementById("pres"), bar = document.querySelector(".lbar"); if (!kutu) return;
    const ust = bar ? parseFloat(getComputedStyle(bar).top) || 0 : 0, hedef = Math.max(0, Math.round(kutu.getBoundingClientRect().top + window.scrollY - ust));
    if (window.scrollY > hedef) window.scrollTo(0, hedef);
  }
  window.addEventListener("popstate", () => { if (!gecmisGeldi() && PATHS) { onRoute(); if (PG.ust) pencereBirak(); } });
  if (!PATHS) window.addEventListener("hashchange", () => { if (routeNow() !== current) onRoute(); if (PG.ust) pencereBirak(); });
  function go(h) {            // yeni sayfaya git (geçmişe eklenir)
    h = kEkle(h);
    if (PG.geri) { PG.is = () => go(h); return; }      // kapanan pencerenin kaydı geri alınırken gidilmez, bitince gidilir
    if (routeNow() === h) return;
    if (PG.alt && !acikPencere()) { PG.is = () => go(h); pencereAltBirak(); return; }      // alt listeden "Uygula": önce onun kaydı biter
    const ust = PG.ust && !acikPencere(); PG.ust = PG.alt = false;   // kapatılan pencereden gidiliyor: yeni sayfa pencere kaydının yerine geçer; açıksa kayıt durur, geri gelince pencere açılır
    /* Safari motoru (iPhone uygulaması) location.replace("#…") sonrası eski kaydın pencere durumunu korur: kapanan pencere hâlâ geçmişte sanılıp
       geri alınıyor, yeni sayfa açılmadan kapanıyordu (sepette "Yeni adres ekle", süzgeçte "Uygula"). replaceState durumu da değiştirir. */
    if (!PATHS && !ust) { location.hash = h; return; }
    PG.yerinde = ust;   // pencere kaydının yerine yazıldı: ayrılınan sayfanın görüntüsü pencere açılmadan önce alındı
    history[ust ? "replaceState" : "pushState"](null, "", urlOf(h)); onRoute(); PG.yerinde = false;
  }
  /* h açılır, geçmişte altına alt konur: üç geri yolu da (düğme, iPhone'da kenardan kaydırma, Android geri tuşu) önce alt'a döner.
     iPhone kenardan geride alttaki sayfanın görüntüsünü ekrandan alır: orada alt bir an çizilmeden h'ye geçilmez. */
  function ustuneAc(alt, h) {
    if (trEl()) avTaraDur(AVT);
    if (PG.ust || PG.geri) { PG.is = () => ustuneAc(alt, h); closeSheet(true); pencereBirak(); return; }
    if (routeNow() === h) return;
    /* iPhone'da uygulama bildirimle yeni açıldıysa arka arkaya iki location.hash'in ikincisi yeni kayıt açmaz, alt'ın yerine geçer (geri, alt'ı atlıyordu): kayıt pushState ile eklenir */
    const ac = () => { if (routeNow() !== alt) return; if (NATIVE && NP.DipbuGeri) { h = kEkle(h); history.pushState(null, "", urlOf(h)); onRoute(); } else go(h); };
    go(alt);
    if (NATIVE && NP.DipbuGeri) { let n = 0; const bak = () => { if (current === alt) requestAnimationFrame(() => requestAnimationFrame(ac)); else if (++n < 40) setTimeout(bak, 25); }; bak(); }
    else if (current === alt) ac();
    else window.addEventListener("hashchange", ac, { once: true });      // uygulamada sayfa bu olayla çizilir; dinleyicimiz ondan sonra çalışır
  }
  function goReplace(h) {     // geçmişe eklemeden git: geçmişteki son kayıt bu adres olur (yığın da öyle)
    h = kEkle(h);
    if (PG.geri) { PG.is = () => goReplace(h); return; }
    if (routeNow() === h) return;
    yerine = true;
    history.replaceState(null, "", urlOf(h)); onRoute();
  }

  function goBack(parent) {
    if (PG.ust || PG.geri) { PG.is = () => goBack(parent); closeSheet(true); pencereBirak(); return; }   // önce pencere kaydı biter, sonra sayfa
    if (stack.length > 1) history.back();
    else goReplace(parent || "#/");      // ilk açılan sayfa (bildirim, bağlantı): üst sayfa onun yerine geçer; eklenince telefonun geri tuşu yine buraya dönüyordu
  }
  /* iPhone uygulamasında sol kenardan sağa kaydırınca geri gidilir. Hareketi iOS'un kendisi çizer (CapacitorView.swift, DipbuGeri) ve geçmişte
     bir adım geri gider; burada yalnız ne zaman açık olduğu söylenir: gidilecek sayfa varken, alt pencere ya da yüz tarama ekranı açık değilken.
     Ekranlar tek tek haber vermez: sayfa ve üstüne açılanlar izlenir. Sitede Safari'nin, Android'de telefonun kendi hareketi çalışır. */
  if (NATIVE && NP.DipbuGeri && window.MutationObserver) (function () {
    let son = null;
    const bak = () => {
      const acik = stack.length > 1 && !document.querySelector("#sheet, .tr"); if (acik === son) return;
      son = acik; try { const s = NP.DipbuGeri.izin({ acik }); if (s && s.catch) s.catch(() => {}); } catch (e) {}
    };
    geriIzni = bak;
    const g = new MutationObserver(bak); g.observe(document.body, { childList: true }); g.observe(document.getElementById("app"), { childList: true }); bak();
  })();
  /* Kişi yazarken ekran arkadan yenilenmez. Liste parçası, hesap, jeton ya da mağaza dosyası indiğinde ekran baştan çiziliyordu: yazı kutusu
     değişince iPhone'da klavye kapanıyordu. Yazma bitince (kutudan çıkınca) çizilir. Kişinin kendi eylemi (dokunma, seçim, gönderme) bekletilmez. Ana arama kutusunu (#pq) render kendisi korur. */
  const YAZ = { eylem: false, bek: false }, YAZI = 'textarea, select, input:not([type="checkbox"]):not([type="radio"]):not([type="file"])';
  const yaziyor = () => { const a = document.activeElement; return !!a && a.id !== "pq" && a.matches(YAZI) && document.getElementById("app").contains(a); };
  function yazBitti() {
    clearTimeout(YAZ.s); YAZ.s = setTimeout(() => { if (!YAZ.bek) return; if (document.getElementById("sheet")) yazBitti(); else soft(); }, 500);
  }
  document.addEventListener("focusin", () => { YAZ.eylem = false; });
  document.addEventListener("input", () => { YAZ.eylem = false; }, true);
  ["click", "change", "submit"].forEach(o => document.addEventListener(o, e => { if (o !== "click" || !(e.target.matches && e.target.matches(YAZI))) YAZ.eylem = true; }, true));
  document.addEventListener("focusout", () => { if (YAZ.bek) yazBitti(); });
  // aynı ekranı yenile, konumu koru
  function soft() {
    if (!YAZ.eylem && yaziyor()) { YAZ.bek = true; return; }
    const y = window.scrollY, eski = YAZ.eylem ? [] : ["aiq", "davet-k"].map(k => [k, (document.getElementById(k) || {}).value]);
    render({ scroll: y });
    eski.forEach(([k, v]) => { const e = document.getElementById(k); if (e && v && !e.value) e.value = v; });      // yarım kalan yazı
  }

  /* Sayfanın başına dön. Tarayıcının kendi yumuşak kaydırması bazı ortamlarda (uygulama içi görünüm)
     hiç çalışmıyor, o yüzden kısa bir animasyon elle yapılır. */
  function basaSar() {
    const bas = window.scrollY; if (bas <= 0) return;
    window.scrollTo(0, 0);                      // önce kesin sonuç: her ortamda çalışır
    if (document.hidden || bas < 400) return;   // kısa mesafede ve arka planda animasyon aranmaz
    window.scrollTo(0, bas);                    // sonra kısa bir animasyonla aynı yere
    const t0 = performance.now(), sure = Math.min(380, 120 + bas / 8);
    let son = 0;
    const adim = t => {
      const k = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - k, 3);
      window.scrollTo(0, Math.round(bas * (1 - e)));
      if (k < 1) son = requestAnimationFrame(adim);
    };
    son = requestAnimationFrame(adim);
    setTimeout(() => { cancelAnimationFrame(son); if (window.scrollY > 0) window.scrollTo(0, 0); }, sure + 120);
  }

  /* Pencereyi aşağı çekerek kapat: pencere parmağı izler, bırakınca hızına ve ne kadar indiğine göre kapanır ya da yerine döner.
     İçerik aşağı kaydırılmışsa çekme içeriği kaydırır; yana kaydırma (Geçmiş satırı, ürün şeridi) pencereyi oynatmaz. */
  (function () {
    let S = null;
    const kaymis = (el, kok) => { for (; el; el = el.parentElement) { if (el.scrollTop > 0) return true; if (el === kok) return false; } return false; };
    const konum = sh => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(sh).transform || ""); return m ? Math.max(0, +m[1].split(",")[5] || 0) : 0; };
    function birak() { const s = S; S = null; if (!s) return null; s.hedef.removeEventListener("touchmove", hareket, { passive: false }); s.hedef.removeEventListener("touchend", bitir); s.hedef.removeEventListener("touchcancel", vazgec); return s; }
    function geriYerine(s) { [s.sh, s.perde].forEach(e => { e.style.transition = ""; }); s.sh.style.transform = ""; s.perde.style.opacity = ""; }
    function vazgec() { const s = birak(); if (s && s.on) geriYerine(s); }
    function hareket(e) {
      if (!S) return;
      if (e.touches.length !== 1 || !S.sh.isConnected || S.el.dataset.kapaniyor) { vazgec(); return; }
      const p = e.touches[0], dx = p.clientX - S.x0, dy = p.clientY - S.y0;
      if (!S.on) {
        if (dy <= 0 || Math.abs(dx) >= dy) { if (Math.abs(dx) > 6 || dy < -6) birak(); return; }   // yana ya da yukarı: bu dokunuş pencereyi çekmez
        if (e.cancelable === false) { birak(); return; }                                          // tarayıcı kaydırmaya başlamış
        e.preventDefault(); if (dy < 6) return;
        S.on = true; S.b0 = konum(S.sh); S.y0 = p.clientY;   // yerine dönerken yeniden tutulursa olduğu yerden sürer
        S.sh.style.transition = S.perde.style.transition = "none";
        const a = document.activeElement; if (a && a !== document.body && S.sh.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur();   // klavye de iner
      }
      if (e.cancelable !== false) e.preventDefault();
      S.y = Math.max(0, S.b0 + p.clientY - S.y0);
      const t = Date.now(); S.iz.push([t, S.y]); while (S.iz.length > 2 && t - S.iz[0][0] > 90) S.iz.shift();
      S.sh.style.transform = "translateY(" + S.y + "px)";
      S.perde.style.opacity = String(Math.max(0, 1 - S.y / S.h));
    }
    function bitir() {
      const s = birak(); if (!s || !s.on) return;
      const a = s.iz[0], b = s.iz[s.iz.length - 1], hiz = Date.now() - b[0] > 90 ? 0 : (b[1] - a[1]) / Math.max(1, b[0] - a[0]);   // piksel/ms; durup bırakınca hız yok
      if (s.y < 24 || hiz < -.1 || (hiz < .4 && s.y + hiz * 300 < Math.min(s.h * .35, 220))) { geriYerine(s); return; }
      const sure = Math.round(Math.min(280, Math.max(140, (s.h - s.y) / Math.max(hiz, 1.4))));
      s.sh.style.transition = "transform " + sure + "ms cubic-bezier(.25,.6,.35,1)"; s.sh.style.transform = "translateY(" + (s.h + 24) + "px)";
      s.perde.style.transition = "opacity " + sure + "ms linear"; s.perde.style.opacity = "0";
      closeSheet(false, sure + 20);
    }
    document.addEventListener("touchstart", e => {
      if (S) { vazgec(); return; }                   // ikinci parmak
      const sh = e.touches.length === 1 && e.target.closest && e.target.closest("#sheet .sheet"), el = sh && acikPencere();
      if (!el || e.target.closest("textarea,select,input[type=range]") || kaymis(e.target, sh)) return;
      const p = e.touches[0];
      S = { el, sh, perde: el.querySelector(".sheet-back"), hedef: e.target, x0: p.clientX, y0: p.clientY, y: 0, b0: 0, h: sh.offsetHeight || innerHeight, iz: [], on: false };
      // Dokunulan öğe pencere yenilenirken kalksa da hareketi izlenebilsin diye dinleyiciler öğenin kendisinde
      e.target.addEventListener("touchmove", hareket, { passive: false }); e.target.addEventListener("touchend", bitir); e.target.addEventListener("touchcancel", vazgec);
    }, { passive: true });
  })();

  /* Yukarıdan aşağı çekince listeyi yenile: sıra tohumu değişir, liste baştan dizilir.
     Yalnızca sayfanın en üstündeyken ve ürün listesi olan ekranlarda çalışır. */
  (function () {
    let x0 = 0, y0 = -1, aktif = false, yon = 0;   // yon: 0 henüz belli değil · 1 aşağı çekme · -1 yana/çapraz (yenileme yok)
    const bar = document.createElement("div"); bar.className = "ptr"; bar.innerHTML = "<span></span>";
    document.body.appendChild(bar);
    const bitir = (yenile) => {
      bar.classList.remove("cek"); bar.style.transform = "";
      if (yenile) { TOHUM = Math.floor(Math.random() * 1e9); KTUM = { imza: "", rows: [], bekleyen: 0 }; render({ scroll: 0 }); toast("Liste yenilendi"); }
      y0 = -1; aktif = false; yon = 0;
    };
    // Yana kayan bir şeridin (süzgeç çipleri, fotoğraf galerisi) içinde başlayan dokunuş hiç çekme sayılmaz
    const yanaKayar = el => { for (; el && el !== document.body && el.nodeType === 1; el = el.parentNode) if (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; return false; };
    addEventListener("touchstart", e => {
      if (e.touches.length !== 1) { if (aktif) bitir(false); return; }
      if (window.scrollY > 2 || document.getElementById("sheet") || !document.querySelector("#pres") || yanaKayar(e.target)) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; aktif = true; yon = 0;
    }, { passive: true });
    addEventListener("touchmove", e => {
      if (!aktif || y0 < 0) return;
      const dx = e.touches[0].clientX - x0, d = e.touches[0].clientY - y0;
      if (!yon) {                                   // ilk 10 piksel: yön belirlenir ve dokunuş bitene kadar değişmez
        if (Math.abs(dx) < 10 && Math.abs(d) < 10) return;
        yon = d > 0 && d > Math.abs(dx) * 1.5 ? 1 : -1;
      }
      if (yon < 0) return;
      if (d <= 0) { bar.style.transform = ""; bar.classList.remove("cek"); return; }
      const g = Math.min(70, d * 0.5);
      bar.style.transform = "translateY(" + g + "px)";
      bar.classList.toggle("cek", g >= 60);
    }, { passive: true });
    addEventListener("touchend", () => { if (!aktif) return; bitir(yon > 0 && bar.classList.contains("cek")); }, { passive: true });
    addEventListener("touchcancel", () => bitir(false), { passive: true });
  })();

  /* ================= Etkileşimler ================= */
  const SEL = "[data-ksekac],[data-kssepet],[data-ksbeden],[data-ksbitir],[data-izin],[data-foto-izin],[data-bildir-ac],[data-bildir-neden],[data-kstum],[data-kstumgeri],[data-tumtur],[data-tumdaha],[data-tumsecim],[data-cart-ac],[data-sira-basla],[data-cart-beden],[data-sira-sepet],[data-sira-sonraki],[data-sira-yeniden],[data-sira-bitir],[data-cart-only],[data-cart-adres],[data-addr-save],[data-ep-yeni],[data-ep-kullan],[data-adr-liste],[data-adr-sec],[data-adr-yeni],[data-ep-duzelt],[data-addr-del],[data-mnkkaydet],[data-plus-sec],[data-plus-al],[data-plus-degis],[data-uyg-al],[data-jeton],[data-kbmag],[data-kbmags],[data-kbbutce],[data-kbmevsim],[data-kbsec],[data-kurkim],[data-kurmag],[data-kurmags],[data-kurkur],[data-kbbeden],[data-magkombin],[data-uye-ol],[data-kspaylas],[data-kmbpaylas],[data-uye-giris],[data-uye-cikis],[data-uye-sil],[data-uye-sil-onay],[data-uye-esitle],[data-like],[data-deck],[data-deck-reset],[data-clear-likes],[data-gal],[data-kk],[data-kz],[data-km],[data-kisi-ac],[data-kisi-temizle],[data-kisi-kaydet],[data-kisi-sil],[data-item-sz],[data-item-add],[data-item-share],[data-cart-add],[data-cart-put],[data-cart-del],[data-cart-go],[data-cart-auto],[data-cart-shop],[data-more],[data-fopen],[data-fview],[data-fback],[data-fkisi],[data-fsrt],[data-fsort],[data-gtab],[data-push-ok],[data-bil],[data-bil-anahtar],[data-bil-onay],[data-bil-ilk-sec],[data-bil-ilk-ok],[data-fmore],[data-f],[data-fclear],[data-fapply],[data-back],[data-go],[data-step],[data-fav],[data-save],[data-copy],[data-share],[data-share-list],[data-share-favs],[data-fav-hepsi],[data-perk],[data-tperk],[data-finish],[data-onb-gender],[data-set-gender],[data-q],[data-clear-q],[data-clear-recent],[data-clear-gone],[data-reset],[data-watch],[data-remind],[data-notify],[data-ics],[data-gcal],[data-close-sheet],[data-hide-hint],[data-consent],[data-out],[data-foto],[data-kombin-yeniden],.qo,[data-aigonder],[data-aicev],[data-aiyeni],[data-kskilit],[data-kssil],[data-ksgec],[data-ksdeg],[data-kssec],[data-ksekle],[data-kskaristir],[data-kskaydet],[data-ksbutce],[data-kmbac],[data-kmbsil],[data-kmbgit],[data-kmbkur],[data-ksmanken],[data-gkac],[data-gkkaydet],[data-gkpaylas],[data-gkduzenle],[data-uygac],[data-sohbetler],[data-sohbet-ac],[data-sohbet-sil],[data-sohbet-hepsi],[data-sohbet-hepsi-evet],[data-sohbet-geri],[data-uyg-indir],[data-satin],[data-satin-geri],[data-alarm],[data-alarm-sec],[data-alarm-sil],[data-alarm-kur],[data-uyg-serit],[data-uyg-serit-kapat]";
  document.addEventListener("click", e => {
    const t = e.target.closest(SEL);
    if (!t) return;
    const d = t.dataset;
    if (d.kssepet !== undefined) { kombinSepete(AI.kb); return; }
    if (d.ksbeden !== undefined) { kombinBedenSec(t); return; }
    if (d.ksbitir !== undefined) { if (KSP) kombinSepetBitir(KSP); return; }
    if (d.out !== undefined) {   // bağlantı normal açılır (yeni sekme); önce kodu panoya kopyala
      if (d.copygo) { copyText(d.copygo, () => {}); toast(d.copygo + " kopyalandı, mağaza açılıyor"); track("copy_code", { code: d.copygo, brand: d.out }); }
      track("outbound_click", { brand: d.out, campaign: d.ck || "" }); hakOlay("magaza_git", { magaza: d.out }); return;
    }
    if (d.closeSheet !== undefined) { closeSheet(); return; }
    if (d.addrSave !== undefined) { e.preventDefault(); addrSave(); return; }
    if (d.epYeni !== undefined) { if (!document.querySelector("#ep-form [name=kod]")) { epKod(EP.nereden, EP.e, false, EP.sepet); return; } epSay(60); epKod("", EP.e, true); return; }
    if (d.epKullan !== undefined) { const i = document.querySelector("#addr-form [name=eposta]"); if (i) { i.value = d.epKullan; i.dispatchEvent(new Event("input", { bubbles: true })); t.parentNode.remove(); } return; }
    if (d.adrListe !== undefined) { adresPencere(); return; }
    if (d.adrSec !== undefined) { adrSecili = d.adrSec; adrSec(); closeSheet(true); soft(); return; }
    if (d.adrYeni !== undefined) { closeSheet(true); ADRES.sec = 1; go("#/adres/yeni"); return; }
    if (d.epDuzelt !== undefined) { const n = EP.nereden; closeSheet(true); if (n === "form") { const i = document.querySelector("#addr-form [name=eposta]"); if (i) i.focus(); } else go("#/adres"); return; }
    if (d.addrDel !== undefined) {
      if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "Silmek için tekrar dokun"; return; }
      ADR.l = ADR.l.filter(a => a.id !== d.addrDel); adrKaydet(1); ADRES.t = null; ADRES.id = ""; toast("Adres silindi"); goBack("#/profil"); return;
    }
    if (d.foto !== undefined) { qOneriKapat(); try { FOTO_GIRIS.click(); } catch (er) {} return; }   // fotoğraftan kombin ücretsiz (uygulamada ve sitede)
    // ===== Dipbu AI =====
    if (d.aigonder !== undefined) { aiGonder(d.aigonder); return; }
    // Tek adım soru: seçimler yerinde değişir (yeni mesaj yok); "Kombini kur" kombini kurar
    if (d.kurkim !== undefined || d.kurmag !== undefined || d.kurmags !== undefined || d.kurkur !== undefined) {
      const m = [...AI.m].reverse().find(x => x.soru && x.soru.alan === "kur" && !x.cevaplandi); if (!m) return;
      const S = m.soru;
      if (d.kurkur !== undefined) { if (!kurUygula(m)) toast(!S.kim ? "Kimin için olduğunu seç" : "Bir mağaza seç"); return; }
      if (d.kurkim !== undefined) S.kim = d.kurkim;
      else if (d.kurmag !== undefined) { S.mag = d.kurmag; S.magS = S.mag === "s" ? S.sayfa : S.mag === "tek" ? S.magS : ""; }
      else if (d.kurmags !== undefined) S.magS = d.kurmags;
      aiKaydet(); soft(); return;
    }
    if (d.aicev) { const [alan, deger, etiket] = d.aicev.split("|"); AI.m.forEach(m => { if (m.soru) m.cevaplandi = true; }); AI.m.push({ r: "k", t: etiket });
      if (alan === "beden") { bedenCevap(deger); return; }
      if (alan === "cins" && /^kisi-/.test(deger)) { const k = kisiBul(deger.slice(5)); if (k) { AI.bil.cins = k.k; AI.bil.cc = ""; AI.bil.beden = kisiBedenler(k); AITER.beden[cinsAnahtar(k.k, "")] = { t: AI.bil.beden, kisi: k.id }; aiTerKaydet(); } }
      else if (alan === "cins") { const [c, cc] = deger.split("-"); AI.bil.cins = c; AI.bil.cc = cc || ""; } else if (alan === "stil") AI.stil = deger; else AI.bil.butce = +deger || 0; aiKaydet(); aiDevam(); return; }
    if (d.kbmag !== undefined && AI.kb) {
      const kb = AI.kb, v = d.kbmag, rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
      if (v && !kurabilenMagazalar(kb, src, v).length) { kb._magNot = magNeden(kb, v); soft(); return; }   // kurabilen mağaza yok: mod seçilemez, nedeni bir satır
      const S = kb.magS; kb._magNot = ""; kb.mag = v;
      kb.magS = v && S && kurabilenMagazalar(kb, src, v).some(o => o.s === S) ? S : "";   // seçilen mağaza yeni modda da kurabiliyorsa kalır
      if (!v) AI.bil.magS = "";
      AITER.mag = v; aiTerKaydet();
      kbYenidenSec(kb); track("ai_magaza_tercih", { mod: v || "karisik" }); AI.odak = true; aiDegisti(); aiKaydet(); soft(); return; }
    if (d.kbmags && AI.kb) { const kb = AI.kb; kb.magS = d.kbmags; kb._magNot = ""; kbYenidenSec(kb); track("ai_magaza_sec", {}); AI.odak = true; aiDegisti(); aiKaydet(); soft(); return; }   // tek mağazada mağaza seçimi: kombin o mağazadan yeniden kurulur
    if (d.kbbeden !== undefined && AI.kb) { kbSecimPencere("beden"); return; }
    if (d.kbbutce !== undefined && AI.kb) { kbSecimPencere("butce"); return; }
    if (d.kbmevsim !== undefined && AI.kb) { kbSecimPencere("mevsim"); return; }
    if (d.kbsec && AI.kb) { kbSecimUygula(d.kbsec); return; }
    if (d.magkombin) { const k = d.magkombin; yeniSohbet({ magS: k }); track("magaza_kombin", { magaza: k }); aiGonder(BRANDS[k].name + " mağazasından günlük kombin"); return; }
    if (d.aiyeni !== undefined) { yeniSohbet(); render({ scroll: 0 }); return; }   // sorulmaz: açık sohbet Geçmiş'te durur
    if (d.sohbetler !== undefined) { openSheet(sohbetHtml()); if (UYE) sohbetEsitle(); return; }
    if (d.sohbetAc) { sohbetAc(d.sohbetAc); return; }
    if (d.sohbetSil) { const acik = sohbetSil([d.sohbetSil]); sohbetCiz(); if (acik || !sohbetler().length) soft(); return; }
    if (d.sohbetGeri !== undefined) { const sh = document.querySelector("#sheet .sheet"); if (sh) sh.innerHTML = '<div class="sheet-grab"></div>' + sohbetHtml(); return; }
    if (d.sohbetHepsi !== undefined) { const sh = document.querySelector("#sheet .sheet"), n = sohbetler().length; if (!sh) return;
      sh.innerHTML = '<div class="sheet-grab"></div><h2 id="sheet-t">Bütün sohbetler silinsin mi?</h2><p>' + n + " sohbet " + (UYE ? "bu cihazdan ve hesabından, yani bütün cihazlarından" : "bu cihazdan") + " silinir. Kaydettiğin kombinler durur.</p>" +
        '<button class="btn accent block" data-sohbet-hepsi-evet>Tümünü sil</button><button class="btn line block" data-sohbet-geri>Vazgeç</button>'; return; }
    if (d.sohbetHepsiEvet !== undefined) { sohbetSil(sohbetler().map(s => s.id), true); closeSheet(); toast("Sohbet geçmişin silindi"); track("ai_gecmis_temizle", {}); soft(); return; }
    if (d.ksekac !== undefined) { AI.ekAcik = !AI.ekAcik; t.setAttribute("aria-expanded", AI.ekAcik); const el = document.querySelector(".pano .ai-ekle"); if (el) el.hidden = !AI.ekAcik; return; }
    if (d.kstum) { secTumAc(+d.kstum); return; }
    if (d.kstumgeri) { kombinSecenek(+d.kstumgeri); return; }
    if (d.tumtur !== undefined && SECL && SECL.tum) { SECL.tum.o.t = d.tumtur; document.querySelectorAll("[data-tumtur]").forEach(b => b.classList.toggle("on", b === t)); secTumCiz(true); return; }
    if (d.tumdaha !== undefined && SECL && SECL.tum) { SECL.tum.n += 24; secTumCiz(); return; }
    if (AI.kb && (d.tumsecim || d.kskilit || d.kssil || d.ksgec || d.ksdeg || d.kssec || d.ksekle || d.kskaristir !== undefined || d.kskaydet !== undefined || d.ksbutce !== undefined)) {
      const kb = AI.kb, rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
      if (d.kskilit) { const sl = kb.slotlar[+d.kskilit]; if (sl) { sl.kilit = !sl.kilit; toast(sl.kilit ? "Parça kilitlendi; karıştırınca kalır" : "Kilit açıldı"); } }
      else if (d.kssil) { kb.slotlar.splice(+d.kssil, 1); closeSheet(); }
      else if (d.ksgec) { const [i, y] = d.ksgec.split("|").map(Number), sl = kb.slotlar[i], n = sl ? slotListe(sl, kb, src).length : 0; if (n) { sl.sec = ((sl.sec || 0) + y + n) % n; sl.u = ""; } }
      else if (d.ksdeg) { kombinSecenek(+d.ksdeg); return; }
      else if (d.kssec) { const j = +d.kssec.split("|")[1]; if (SECL && SECL.l[j]) secenekSec(SECL.l[j], src); closeSheet(); }
      else if (d.tumsecim) { const x = SECL && SECL.tum && SECL.tum.l[+d.tumsecim]; if (x && secenekSec(x, src)) toast("Kombine eklendi"); closeSheet(); }
      else if (d.ksekle) { const e = AI_EKLE.find(x => x[0] === d.ksekle), pc = e && Object.assign({ ana: false, o: kb.ortam || "", m: planMevsim(kb.k, kb.mevsim) }, e[2]);
        if (e && !kombinBul(pc, kbCins(kb), src).length) { toast("Bu kombine uygun " + e[1].toLocaleLowerCase("tr-TR") + " bulamadım"); return; }
        // Kullanıcının eklediği parça (elle): bütçe yüzünden düşmez; ürünü aksesuar tavanına göre seçilir (bkz. kombinSec)
        if (e) { kb.slotlar.push({ pc, kilit: false, u: "", sec: 0, elle: 1 }); kombinSec(kb, src); track("ai_parca_ekle", { parca: e[0] }); } }
      else if (d.kskaristir !== undefined) { kombinKaristir(kb, src); dusenleriAt(kb); butceSigdir(kb, src, kb.slotlar); }
      else if (d.ksbutce !== undefined) { if (!butceUydur(kb, src, kb.slotlar, true)) toast("Bütçeye uyan daha ucuz parça bulamadım"); }
      else if (d.kskaydet !== undefined) { if (kombinKaydet(kb)) pushAsk(); }
      if (d.kskaristir !== undefined || d.ksbutce !== undefined) AI.odak = true;   // panoya odak
      if (d.kskaydet === undefined) aiDegisti();   // Favoriler'e kaydetmek kombini değiştirmez
      aiKaydet(); soft(); return;
    }
    if (d.ksmanken !== undefined && AI.kb) { mankenGoster(AI.kb); return; }
    if (d.mnkkaydet !== undefined) { mnkKaydet(); return; }
    if (d.bildirAc !== undefined || d.bildirNeden) { bildirDokun(t, d.bildirNeden); return; }
    if (d.izin !== undefined) { izinDegis(t); return; }
    if (d.fotoIzin !== undefined) { const f = FOTO_BEKLER; FOTO_BEKLER = null; save("ir-foto-izin", 1); closeSheet(); if (f) kombinGonder(f); return; }
    if (d.gkac) { e.preventDefault(); track("gunun_kombini", { cins: d.gkac, eylem: "ac" }); go("#/gunun-kombini/" + d.gkac); return; }
    if (d.gkkaydet) { gkKaydet(d.gkkaydet); if (KOMBINLER.some(k => String(k.id).startsWith("gk-"))) pushAsk(); return; }
    if (d.gkpaylas) { gkPaylas(d.gkpaylas); return; }
    if (d.uygac) { e.preventDefault(); uygulamadaAc(d.uygac); return; }
    if (d.gkduzenle) { gkAc(d.gkduzenle); return; }
    if (d.uygSeritKapat !== undefined) { const b = document.getElementById("uyg-serit"); if (b) b.remove(); try { sessionStorage.setItem("ir-serit", "1"); } catch (er) {} return; }
    if (d.uygSerit !== undefined) {   // mağaza adresi varsa doğrudan mağaza, yoksa indirme penceresi ("çok yakında")
      uygLinkler(L => { const ios = /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent || ""), u = ios ? L.ios : L.android;
        if (/^https:\/\//.test(u || "")) { hakOlay("uyg_indir", { deger: ios ? 1 : 2 }); track("app_download_click", { magaza: ios ? "ios" : "android", yer: "bant" }); location.href = u; } else uygulamaPencere(""); });
      return;
    }
    if (d.uygIndir !== undefined) { hakOlay("uyg_indir", { deger: d.uygIndir === "android" ? 2 : 1 }); track("app_download_click", { magaza: d.uygIndir }); return; }   // bağlantı kendisi açılır
    if (d.kspaylas !== undefined && AI.kb) {
      const kb = AI.kb, rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
      kombinPaylas(kb, kb.slotlar.map(sl => { const l = slotListe(sl, kb, src), x = l[Math.min(sl.sec || 0, Math.max(0, l.length - 1))], tt = x && katCoz(x);
        return tt ? { pc: sl.pc, u: tt.u, n: tt.n, b: tt.b, f: tt.eff } : { pc: sl.pc, u: sl.u || "" }; }));
      return;
    }
    if (d.kmbpaylas) { const k = KOMBINLER.find(x => x.id === d.kmbpaylas); if (k) kombinPaylas(k, k.slotlar.map(sl => ({ pc: sl.pc, u: sl.u, n: sl.n, b: sl.b, f: sl.f }))); return; }
    if (d.kmbac) {
      const k = KOMBINLER.find(x => x.id === d.kmbac); if (!k) return;
      kombinAc(k); return;
    }
    if (d.kmbsil) {
      const i = KOMBINLER.findIndex(x => x.id === d.kmbsil), k = KOMBINLER[i], bagli = !!(AI.kb && AI.kb.kid === d.kmbsil); if (!k) return;
      KOMBINLER = KOMBINLER.filter(x => x.id !== d.kmbsil); kombinlerKaydet(); if (bagli) { delete AI.kb.kid; aiKaydet(); }
      toast("Kombin silindi", () => {
        if (KOMBINLER.some(x => x.id === k.id)) return;
        KOMBINLER.splice(Math.min(i, KOMBINLER.length), 0, k); kombinlerKaydet();
        if (bagli && AI.kb && !AI.kb.kid) { AI.kb.kid = k.id; aiKaydet(); }
        soft();
      });
      soft(); return;
    }
    if (d.kmbgit) {   // parça seç: sayfa yeniden çizilmez; liste kaydırılmışsa yeni parçanın başına dönülür
      const el = document.getElementById("kmbp-" + d.kmbgit), sag = el && el.parentNode; if (!el) return;
      if (KOMBIN) KOMBIN.sec = +d.kmbgit;
      sag.querySelectorAll(".kmb-p").forEach(b => { b.hidden = b !== el; });
      document.querySelectorAll("[data-kmbgit]").forEach(b => { const on = b.dataset.kmbgit === d.kmbgit; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      const cip = sag.querySelector(".kmb-cip.on"), cips = sag.querySelector(".kmb-cips"), bar = document.querySelector(".appbar");
      if (cip) cips.scrollLeft = cip.offsetLeft - (cips.clientWidth - cip.offsetWidth) / 2;
      const y = sag.getBoundingClientRect().top - (bar ? bar.offsetHeight : 0); if (y < 0) window.scrollTo(0, window.pageYOffset + y);
      return;
    }
    if (d.kmbkur !== undefined) {
      const S = KOMBIN && KOMBIN.sonuc; if (!S) return;
      const cins = S.cinsiyet !== "belirsiz" ? S.cinsiyet : "", fo = fotoOrtam(S);
      yeniSohbet();
      AI = { m: [{ r: "k", t: "Fotoğraftaki kombini kur" }, { r: "a", t: "Fotoğraftaki parçalarla kombini kurdum.", oneriler: ["Daha ucuz olsun", "Saat ekle", "Daha şık olsun"], tur: "kombin" }],
        bil: { cins }, ist: "", kb: { baslik: String(S.ozet || "Fotoğraftaki kombin").split(" — ")[0], cins, butce: 0, sec: false, ortam: fo, slotlar: (S.parcalar || []).filter(p => PMAP[p.kategori]).map(pc => ({ pc: { kategori: pc.kategori, renk: pc.renk, arama: pc.arama, ana: true, o: fotoParca(pc, fo).o || "" }, kilit: false, u: "" })) } };
      AI.bekliyor = false; aiKaydet(); track("ai_fotodan_kombin", {}); aiAcGeri(); return;
    }
    if (d.kombinYeniden !== undefined) { if (KOMBIN) { KOMBIN.durum = "yukleniyor"; KOMBIN.t0 = Date.now(); KOMBIN.t1 = 0; render({ scroll: 0 }); kombinSor(KOMBIN); } return; }
    if (t.classList.contains("qo")) { const pq = document.getElementById("pq"); if (pq) qSonKaydet(pq.value); qOneriKapat(); return; }   // öneri bağlantısı kendisi açılır
    if (d.gcal) { track("reminder_add", { method: "google", campaign: d.gcal }); toast("Google Takvim açılıyor…"); setTimeout(() => closeSheet(), 300); return; }
    if (d.ics) { const c = BYKEY[d.ics], r = c && remindInfo(c); if (r) { downloadICS(c, r); track("reminder_add", { method: "ics", campaign: d.ics }); toast("Takvim dosyası hazırlandı"); } closeSheet(); return; }
    if (d.remind) { const c = BYKEY[d.remind]; if (c) remindSheet(c); return; }
    if (d.notify) { const c = BYKEY[d.notify], r = c && remindInfo(c); if (r) nativeRemind(c, r); closeSheet(); return; }
    if (d.back !== undefined) { goBack(d.back); return; }
    if (d.go) { go(d.go); return; }
    if (d.more) { findsSet({ n: +d.more }); return; }
    if (d.cartAdd) {       // karttaki + düğmesi: bedenli üründe beden sorulur
      e.preventDefault(); e.stopPropagation();
      const x = findsRaw().find(y => y.u === d.cartAdd); if (!x) return;
      if (x.sz && x.sz.length) cartSheet(x); else { cartPut(x.u, ""); toast("Sepete eklendi"); soft(); }
      return;
    }
    if (d.like) {          // favori: kartta ve ürün detayında
      e.preventDefault(); e.stopPropagation();
      const on = !likes.has(d.like); on ? likes.add(d.like) : likes.delete(d.like); save("ir-like", [...likes]);
      { const lx = (FINDS || []).find(y => y.u === d.like) || Object.values(KBYID).find(y => y.u === d.like); if (on) { if (lx) { likeP[d.like] = lx.eff; tasteAdd(lx, 3); katNot(lx, true); } pushAsk(); } else delete likeP[d.like]; save("ir-likep", likeP); pushSync(); }
      track(on ? "like_product" : "unlike_product", { product: d.like }); toast(on ? "Favorilere eklendi" : "Favorilerden çıkarıldı"); soft(); return;
    }
    if (d.clearLikes !== undefined) { findsRaw(); const ok = new Set(FINDS.map(x => x.u)); likes = new Set([...likes].filter(u => ok.has(u) || indirimsizVar(u) || katCanli(u) || katBekliyor(u) || katBilinmez(u))); save("ir-like", [...likes]); soft(); return; }   // katalogdaki favori silinmez
    if (d.shareFavs !== undefined) { shareFavs(); return; }
    if (d.favHepsi) {
      const r = payCoz(d.favHepsi); let n = 0;
      r.l.forEach(x => { if (likes.has(x.u)) return; likes.add(x.u); likeP[x.u] = x.eff; if (x.kat) katNot(x, true); n++; });
      save("ir-like", [...likes]); save("ir-likep", likeP); pushSync(); track("like_product", { product: "paylasilan", via: "share", n });
      toast(n ? n + " ürün favorilerine eklendi" : "Hepsi zaten favorilerinde"); soft(); return;
    }
    if (d.deck) { deckDo(d.deck); return; }
    // --- Beden profili düzenleme
    // Yeniden çizmeden önce kutudaki ad taslağa alınır, yoksa her dokunuşta siliniyor
    const adAl = () => { const el = document.getElementById("kisi-ad"); if (el && TASLAK) TASLAK.ad = el.value; avOlcuAl(); };   // boy ve kilo da (Kendinde gör)
    if (d.kk) { if (TASLAK) { adAl(); TASLAK.k = d.kk; if (d.kk === "cocuk") TASLAK.g = []; else TASLAK.c = []; } soft(); return; }
    if (d.kisiAc) { adAl(); kisiSecAc(d.kisiAc); return; }
    if (d.kz || d.km) { if (TASLAK) { adAl(); const g = d.km ? "m" : d.kz.slice(0, 1), v = d.km || d.kz, a2 = TASLAK[g] || (TASLAK[g] = []), i = a2.indexOf(v); if (i < 0) a2.push(v); else a2.splice(i, 1); kisiSecYenile(); } return; }
    if (d.kisiTemizle) { if (TASLAK) { adAl(); TASLAK[d.kisiTemizle] = []; kisiSecYenile(); } return; }
    if (d.kisiKaydet) {
      if (!TASLAK) return;
      const ad = (document.getElementById("kisi-ad") || {}).value || "";
      TASLAK.ad = String(ad).trim().slice(0, 24);
      if (!TASLAK.ad) { toast("Kişiye bir ad ver"); const el = document.getElementById("kisi-ad"); if (el) el.focus(); return; }
      const oh = avOlcuHata(); if (oh) { toast(oh.m); oh.el.focus(); return; }
      avOlcuAl(); if (TASLAK.k === "cocuk" && TASLAK.av) { avSunucuSil(TASLAK); delete TASLAK.av; }   // çocuk kişide avatar yok
      const kayit = JSON.parse(JSON.stringify(TASLAK)); delete kayit.yeni;
      const v = kisiBul(kayit.id);
      if (v) Object.assign(v, kayit); else KISILER.push(kayit);
      kisiKaydet(); const kaydedilen = TASLAK; TASLAK = null;
      toast(kaydedilen.ad + " kaydedildi");
      const bd = kisiBedenler(kaydedilen), km = kaydedilen.m || [];
      goReplace("#/?k=" + kaydedilen.k + (bd.length ? "&b=" + encodeURIComponent(bd.join(FSEP)) : "") + (km.length ? "&m=" + encodeURIComponent(km.join(FSEP)) : ""));   // her zaman ana listeye
      return;
    }
    if (d.kisiSil && d.onay === undefined) {
      openSheet('<div class="av-s"><h2 id="sheet-t">' + esc((kisiBul(d.kisiSil) || {}).ad || "Kişi") + ' silinsin mi?</h2><p>Bedenleri, markaları ve varsa avatarı silinir.</p>' +
        '<button class="btn accent block" data-kisi-sil="' + esc(d.kisiSil) + '" data-onay>Kişiyi sil</button><button class="btn block ghost" data-close-sheet>Vazgeç</button></div>'); return;
    }
    if (d.kisiSil) {
      closeSheet(true); avSunucuSil(kisiBul(d.kisiSil));   // avatarı da (Kendinde gör)
      KISILER = KISILER.filter(k => k.id !== d.kisiSil); kisiKaydet(); TASLAK = null;
      toast("Kişi silindi"); goBack("#/profil"); return;   // silinen kişinin sayfası geçmişte kalmaz
    }
    if (d.deckReset !== undefined) { swiped = new Set(); save("ir-swiped", []); render({ scroll: 0 }); return; }
    if (d.gal) { const g = document.getElementById("it-gal"); if (g) { try { g.scrollTo({ left: +d.gal * g.clientWidth, behavior: "smooth" }); } catch (er) { g.scrollLeft = +d.gal * g.clientWidth; } } return; }
    if (d.itemSz) { itemSz[d.id] = itemSz[d.id] === d.itemSz ? "" : d.itemSz; soft(); return; }
    if (d.itemAdd) {       // ürün detayındaki düğme: bedenli üründe önce beden seçilir
      const x = urunId(d.itemAdd); if (!x) return;   // katalogdan açılan (dip listesinde olmayan) ürün de sepete girer
      const sizes = x.sz || [], sel = seciliBeden(x);
      if (sizes.length && !sel) { toast(evMi(x) ? "Önce ölçüsünü seç" : "Önce bedenini seç"); const el = document.getElementById("it-sz"); if (el) { el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge"); el.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
      cartPut(x.u, sel); toast("Sepete eklendi" + (sel ? ", beden " + sel : "")); soft(); return;
    }
    if (d.itemShare) { shareItem(urunId(d.itemShare)); return; }
    if (d.cartBeden) { const r = cartRows().find(y => y.x && y.c.u === d.cartBeden); if (r) cartSheet(r.x, d.sz || ""); return; }
    if (d.cartPut && d.eski !== undefined) {      // sepetteki satırın bedeni değişir, yeri aynı kalır
      const c = cart.find(y => y.u === d.cartPut && (y.sz || "") === d.eski); closeSheet(true);
      if (c && d.sz !== d.eski) { if (cart.some(y => y.u === d.cartPut && y.sz === d.sz)) cart = cart.filter(y => y !== c); else c.sz = d.sz; cartSave(); soft(); }
      return;
    }
    if (d.cartPut) {
      cartPut(d.cartPut, d.sz); closeSheet(true); toast("Sepete eklendi, beden " + d.sz);
      if (routeNow().indexOf("#/kaydir") === 0) { const x = FINDS.find(y => y.u === d.cartPut); if (x) deckMark(x.id); render({ scroll: 0 }); } else soft();
      return;
    }
    if (d.cartDel) {
      const es = c => c.u === d.cartDel && (c.sz || "") === (d.sz || ""), giden = cart.map((c, i) => [i, c]).filter(([, c]) => es(c));
      cart = cart.filter(c => !es(c)); cartSave(); soft();
      if (giden.length) toast("Sepetten çıkarıldı", () => { if (cart.some(es)) return; giden.forEach(([i, c]) => cart.splice(Math.min(i, cart.length), 0, c)); cartSave(); soft(); });
      return;
    }
    if (d.siraBasla !== undefined) { siraBasla(); return; }
    if (d.siraSepet !== undefined) { closeSheet(true); siraBasla(true); return; }
    if (d.siraSonraki !== undefined) { siraGit(1); return; }
    if (d.siraYeniden !== undefined) { siraGit(0); return; }
    if (d.siraBitir !== undefined) { sira = null; closeSheet(true); return; }
    if (d.cartAuto) { sira = null; cartAuto(d.cartAuto); return; }
    if (d.cartOnly) { sira = null; closeSheet(true); cartAuto(d.cartOnly, true); return; }
    if (d.cartAdres !== undefined) { closeSheet(true); if (!addr) ADRES.sec = 1; go("#/adres"); return; }
    if (d.cartShop) { const g = cartRows().filter(r => r.ok && r.x.s === d.cartShop); cartShop(d.cartShop, cartLink(d.cartShop, g)); return; }
    if (d.cartGo) { if (NATIVE || SEPET_DENENMEDI.indexOf(d.cartGo) >= 0) cartGuide(d.cartGo); else uygulamaPencere("sepet", false, d.cartGo); return; }
    if (d.cartAc) { cartGuide(d.cartAc); return; }
    if (window.DIPBU_ILK && (d.fopen !== undefined || d.fsrt !== undefined)) { ILK_TIK = d.fsrt !== undefined ? "[data-fsrt]" : '[data-fopen="' + d.fopen + '"]'; return; }
    if (d.fopen !== undefined) { openFilters(d.fopen, !!d.fopen); return; }
    if (d.fsrt !== undefined) { openSort(); return; }
    if (d.fsort !== undefined) { const F = fNorm(parse(routeNow()).params); closeSheet(true); go(findsLink(F, { s: d.fsort, n: 0 })); return; }
    if (d.fview !== undefined && FD) { FV = { v: d.fview, tek: false }; fRefresh(true); pencereAlt(); return; }
    if (d.fback !== undefined && FD) { FV = { v: "", tek: false }; fRefresh(true); pencereAltBirak(); return; }
    if (d.fkisi && FD) { const kisi = kisiBul(d.fkisi); if (kisi) { FD.k = kisi.k; FD.y = []; FD.b = kisiBedenler(kisi); FD.m = (kisi.m || []).slice(); fRefresh(); } return; }
    if (d.gtab) { gender = d.gtab; save("ir-gender", gender); return; }   // bağlantı kendisi açılır; seçim telefonda hatırlanır
    if (d.pushOk !== undefined) { pushAllow(); return; }
    if (d.bilAnahtar) { bilAnahtar(d.bilAnahtar); return; }
    if (d.bilOnay !== undefined) { bilOnay(); return; }
    if (d.bilIlkSec) { bilIlkSecim(d.bilIlkSec); return; }
    if (d.bilIlkOk !== undefined) { bilIlkTamam(); return; }
    if (d.bil) { const n = BIL.l.find(x => x.id === +d.bil); if (n) { e.preventDefault(); bilAc(n.v || {}, n.id); } return; }
    if (d.fmore !== undefined && FD) { FOPEN[d.fmore] = !FOPEN[d.fmore]; fRefresh(); return; }
    if (d.f && FD) {
      const k = d.f, v = d.v;
      if (k === "k") { FD.k = v; FD.y = []; }
      else if (k === "i") FD.i = FD.i === +v ? 0 : +v;
      else if (k === "d") { FD.d = FD.d ? 0 : 1; if (FD.d) FD.z = ""; }            // Son 24 saat zaten Dipbu onaylıdır: ikisi birlikte seçilmez
      else if (k === "z") { FD.z = FD.z === v ? "" : v; if (FD.z) FD.d = 0; }
      else if (k === "t") FD.t = FD.t === v ? "" : v;
      else if (k === "fp") { const [a, b] = v.split("-").map(Number); const ayni = (FD.fa || 0) === a && (FD.f || 0) === b; FD.fa = ayni ? 0 : a; FD.f = ayni ? 0 : b; }
      else { const i = FD[k].indexOf(v); if (i >= 0) FD[k].splice(i, 1); else FD[k].push(v); if (k === "u") FD.t = ""; }
      fRefresh(); return;
    }
    if (d.fclear !== undefined && FD) { FD = fTemiz(FD, FV.v); fRefresh(); return; }
    if (d.fapply !== undefined && FD) { const h = findsLink(FD); closeSheet(true); go(h); return; }
    if (d.step) { welcomeStep = Number(d.step); window.scrollTo(0, 0); soft(); return; }
    if (d.consent) {
      save("ir-consent", d.consent); const cb = document.getElementById("consent"); if (cb) cb.remove();
      if (d.consent === "yes") loadAnalytics(); setTimeout(uygAcilis, 500); return;
    }
    if (d.hideHint !== undefined) { save("ir-hint", true); soft(); return; }
    if (d.fav) {
      e.preventDefault(); e.stopPropagation();
      const k = d.fav, on = !favs.has(k);
      on ? favs.add(k) : favs.delete(k); save("ir-fav", [...favs]);
      track(on ? "favorite_store" : "unfavorite_store", { brand: k });
      toast(BRANDS[k].name + (on ? " favorilere eklendi" : " favorilerden çıkarıldı")); soft(); return;
    }
    if (d.watch) {
      e.preventDefault(); e.stopPropagation();
      const k = d.watch, on = !watch.has(k);
      on ? watch.add(k) : watch.delete(k); save("ir-watch", [...watch]);
      track(on ? "watch_product" : "unwatch_product", { product: k });
      toast(PMAP[k].name + (on ? " takipte, Keşfet'te en üstte" : " takipten çıkarıldı")); soft(); return;
    }
    if (d.save) {
      const k = d.save, on = !saved.has(k);
      on ? saved.add(k) : saved.delete(k); save("ir-saved", [...saved]);
      track(on ? "save_campaign" : "unsave_campaign", { campaign: k });
      toast(on ? "Kaydedildi, Favoriler'de" : "Kayıttan çıkarıldı"); soft(); return;
    }
    if (d.copy) { copyText(d.copy, () => toast(d.copy + " kopyalandı")); track("copy_code", { code: d.copy }); return; }
    if (d.share) { shareDeal(BYKEY[d.share]); return; }
    if (d.shareList !== undefined) { shareList(); return; }
    if (d.perk) {
      const k = d.perk, on = !userPerks.has(k);
      on ? userPerks.add(k) : userPerks.delete(k); save("ir-perks", [...userPerks]);
      toast(PERKS[k].name + (on ? " eklendi" : " çıkarıldı"));
      if (routeNow().includes("goster=" + k) && on) { history.replaceState(null, "", urlOf("#/sana-ozel")); stack[stack.length - 1] = "#/sana-ozel"; current = "#/sana-ozel"; }
      soft(); return;
    }
    if (d.tperk) {
      tmpPerks = tmpPerks || new Set(userPerks);
      const k = d.tperk; tmpPerks.has(k) ? tmpPerks.delete(k) : tmpPerks.add(k);
      t.classList.toggle("on", tmpPerks.has(k)); t.setAttribute("aria-pressed", tmpPerks.has(k));
      const fbn = document.getElementById("finish-btn"); if (fbn) fbn.textContent = tmpPerks.size ? "Bitir (" + tmpPerks.size + " seçili)" : "Seçmeden devam et";
      return;
    }
    if (d.onbGender) { gender = d.onbGender; save("ir-gender", gender); welcomeStep = 2; render({ scroll: 0 }); return; }
    if (d.finish) {
      if (d.finish === "save" && tmpPerks) { userPerks = tmpPerks; save("ir-perks", [...userPerks]); }
      tmpPerks = null; onboarded = true; save("ir-onb", true);
      welcomeStep = 1; stack.length = 0; goReplace("#/");
      return;
    }
    if (d.setGender) { gender = d.setGender; save("ir-gender", gender); toast("Listeler: " + GENDER_LABEL[gender] + " için"); soft(); return; }
    if (d.q) { const el = document.getElementById("q"); if (el) { el.value = d.q; runSearch(true); } return; }
    if (d.clearQ !== undefined) { const el = document.getElementById("q"); if (el) { el.value = ""; runSearch(false); el.focus(); } return; }
    if (d.clearRecent !== undefined) { recent = []; save("ir-recent", recent); runSearch(false); return; }
    if (d.clearGone !== undefined) { saved = new Set([...saved].filter(k => BYKEY[k] && BYKEY[k].st.kind !== "expired")); save("ir-saved", [...saved]); soft(); return; }
    if (d.uyeGiris) { girisBaslat(d.uyeGiris); return; }
    if (d.uyeOl !== undefined) { uyeOlPencere(); return; }
    if (d.jeton !== undefined) { jetonPencere(); return; }
    if (d.plusSec) { PLUS_SEC = d.plusSec; jetonCiz(); return; }
    if (d.plusAl !== undefined) { satinAl(PLUS_SEC); return; }
    if (d.plusDegis) { plusDegis(d.plusDegis); return; }
    if (d.uygAl !== undefined) { closeSheet(); uygulamaPencere(""); return; }
    if (d.uyeCikis !== undefined) { uyeCikis(d.uyeCikis, t); return; }
    if (d.uyeEsitle !== undefined) { t.disabled = true; esitle(true).then(ok => { toast(ok ? "Eşitlendi" : "Eşitlenemedi. İnternetini denetleyip yeniden dene."); soft(); }); return; }
    if (d.uyeSil !== undefined) { uyeSilPencere(); return; }
    if (d.uyeSilOnay !== undefined) {
      if (Date.now() - (uyeSilPencere.t || 0) < 700 || t.disabled) return;   // pencereyi açan dokunuşun ikincisi (çift dokunuş) silmez
      t.disabled = true; t.textContent = "Siliniyor…";
      uyeSil().then(apple => { if (!UYE) { closeSheet(true); if (apple === "elle") appleElle(); } else { t.disabled = false; t.textContent = "Hesabımı kalıcı olarak sil"; } });
      return;
    }
    if (d.satin) { satinAl(d.satin); return; }
    if (d.satinGeri !== undefined) { satinGeriYukle(); return; }
    if (d.alarm !== undefined) { katYeniden(); alarmAc(); return; }
    if (d.alarmSec) { const [alan, v] = d.alarmSec.split("|"); if (alarmTaslak) { alarmTaslak[alan] = alarmTaslak[alan] === v && alan !== "k" ? "" : v; alarmAc(); } return; }
    if (d.alarmSil !== undefined) { ALARM.splice(+d.alarmSil, 1); alarmKaydet(); pushSync(); alarmAc(); soft(); return; }
    if (d.alarmKur !== undefined) { alarmKur(); return; }
    if (d.reset !== undefined) {
      const lbl = document.getElementById("reset-label");
      if (!t.dataset.armed) { t.dataset.armed = "1"; lbl.textContent = UYE ? "Çıkış yapılır, hesabındakiler durur. Silmek için tekrar dokun" : "Geri alınamaz. Silmek için tekrar dokun"; return; }
      cihazTemizle();
      stack.length = 0; goReplace("#/"); toast("Bu cihazdaki bilgilerin silindi"); return;
    }
  });

  document.addEventListener("submit", e => {
    if (e.target && e.target.id === "addr-form") { e.preventDefault(); addrSave(); return; }
    if (e.target && e.target.id === "ep-form") { e.preventDefault(); epOnay(); return; }
    const df = e.target && e.target.closest && e.target.closest("[data-davet-form]");
    if (df) {   // kupon: girişliyse hemen uygulanır, değilse saklanır ve üye ol ekranı açılır
      e.preventDefault(); const kod = davetKod((df.querySelector("input") || {}).value);
      if (!kod) { toast("Kupon 2-24 harf ya da rakam olmalı."); return; }
      if (UYE) davetUygula(kod, false); else kodGirissiz(kod);
      return;
    }
    const f = e.target && e.target.closest && e.target.closest("[data-aiform]");
    if (f) { e.preventDefault(); const ta = f.querySelector("textarea"), v = ta ? ta.value : ""; if (ta) { ta.value = ""; ta.style.height = ""; } aiGonder(v); }
  });
  document.addEventListener("keydown", e => {
    if (e.target && e.target.id === "aiq" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); const f = e.target.closest("form"); if (f) f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); return; }
    if (e.key === "Escape" && document.getElementById("sheet")) { closeSheet(); return; }
    if (document.getElementById("deck") && !document.getElementById("sheet")) { const a = { ArrowRight: "like", ArrowLeft: "pass", ArrowDown: "cart" }[e.key]; if (a) { e.preventDefault(); deckDo(a); return; } }
    if (e.key === "Enter" && e.target.id === "q") { e.preventDefault(); runSearch(true); e.target.blur(); }
    if (e.key === "Enter" && e.target.id === "pq") { e.preventDefault(); qSonKaydet(e.target.value); qOneriKapat(); e.target.blur(); }
    if (e.key === "Escape" && e.target.id === "pq") { qOneriKapat(); e.target.blur(); }
  });

  document.addEventListener("change", e => {
    if (e.target && e.target.dataset && e.target.dataset.tumsec && SECL && SECL.tum) { SECL.tum.o[e.target.dataset.tumsec] = e.target.value; e.target.parentNode.classList.toggle("on", !!e.target.value); secTumCiz(true); return; }
    const t = e.target;
    if (t.matches("[data-gender-select]")) { gender = t.value; save("ir-gender", gender); soft(); }

    // Kimin için: seçim değişince yaş ve beden süzgeçleri sıfırlanır (çocuk bedeni kadın listesinde anlamsızdır)
    if (t.matches("[data-fwho]")) {
      if (t.value === "yeni") { TASLAK = null; go("#/kisi/yeni"); return; }
      const kisi = t.value.slice(0, 2) === "p:" ? kisiBul(t.value.slice(2)) : null;
      if (kisi) { go(findsLink(fNorm(parse(routeNow()).params), { k: kisi.k, y: [], b: kisiBedenler(kisi), m: (kisi.m || []).slice(), n: 0 })); return; }
      go(findsLink(fNorm(parse(routeNow()).params), { k: t.value, y: [], b: [], n: 0 })); return;
    }
    if (t.matches("[data-sort-select]")) {
      const { params } = parse(routeNow()); params.s = t.value;
      history.replaceState(null, "", urlOf("#/kampanyalar?" + new URLSearchParams(params).toString())); stack[stack.length - 1] = routeNow(); current = routeNow(); soft();
    }
  });

  document.addEventListener("focusin", e => { if (e.target.id === "pq") { ondenIndir(true); qOneriGoster(); } });
  document.addEventListener("focusout", e => { if (e.target.id === "pq") setTimeout(() => { const a = document.activeElement; if (!a || a.id !== "pq") qOneriKapat(); }, 180); });
  // Fotoğraftan kombin: gizli dosya seçici (telefonda kamera ya da fotoğraflar)
  const FOTO_GIRIS = (() => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.id = "fotoq"; i.hidden = true; i.setAttribute("aria-hidden", "true");
    i.addEventListener("change", () => { const f = i.files && i.files[0]; i.value = ""; if (f) kombinBaslat(f); }); document.body.appendChild(i); return i; })();
  // Dipbu sayfası: adresi güncelle ve yalnızca sonuçları yeniden çiz (arama kutusu odağını korur)
  function findsSet(over) {
    const P = Object.assign({}, parse(routeNow()).params), eskiQ = P.q; if ("q" in over) P.q = over.q;   // arama değiştiyse süzgeç yeni aramaya göre kurulur
    const F = Object.assign(fNorm(P), over), h = findsLink(F);
    // Aramasız listeden aramaya geçince geçmişe bir kayıt eklenir (geri, aramayı kapatır); sonraki harfler aynı kayda yazılır
    if ("q" in over && F.q && !eskiQ && !PG.ust && !PG.geri) {
      geriGor("geri", current); if (yigNo[stack.length - 1]) YER[yigNo[stack.length - 1]] = window.scrollY; scrollPos[current] = window.scrollY;
      history.pushState(null, "", urlOf(h)); stack.push(h); yigNo[stack.length - 1] = 0; current = h; damga(); geriIzni();
    } else { history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h; }
    damga(); const box = document.getElementById("pres"), y = window.scrollY; if (box) { box.innerHTML = findsView(parse(h).params).html; galeriBagla(box); window.scrollTo(0, y); }
  }
  let qTimer;
  function runSearch(commit) {
    const el = document.getElementById("q"); if (!el) return;
    const v = el.value;
    const h = "#/ara" + (v ? "?q=" + encodeURIComponent(v) : "");
    history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h;
    damga();
    refresh();
    document.getElementById("results").innerHTML = searchResults(v);
    const cb = document.querySelector("[data-clear-q]"); if (cb) cb.hidden = !v;
    if (commit && v.trim().length >= 2) { recent = [v.trim()].concat(recent.filter(r => norm(r) !== norm(v.trim()))).slice(0, 6); save("ir-recent", recent); track("search", { search_term: v.trim() }); }
  }
  document.addEventListener("input", e => {
    // Beden profilinde marka arama: yazdıkça marka düğmeleri süzülür (sayfa yeniden çizilmez)
    if (e.target && e.target.id === "kisi-marka-ara") { const q = norm(e.target.value || ""); document.querySelectorAll(".kisi-marka .fo2").forEach(b => { b.hidden = !!q && !norm(b.textContent).includes(q) && !b.classList.contains("on"); }); return; }
    if (e.target && e.target.id === "tum-q" && SECL && SECL.tum) { const T = SECL.tum, v = e.target.value.trim(); clearTimeout(T.qz); T.qz = setTimeout(() => { if (T.o.q !== v) { T.o.q = v; secTumCiz(true); } }, 220); return; }
    if (e.target && e.target.id === "aiq") { e.target.style.height = "auto"; e.target.style.height = Math.min(140, e.target.scrollHeight) + "px"; return; }
    if (e.target.matches && e.target.matches("[data-fq]")) {   // Filtrele → Marka: arama yalnızca görünürlüğü değiştirir
      const w = norm(e.target.value), gov = document.getElementById("fs-body"); if (!gov) return;
      gov.querySelectorAll(".fq-sec").forEach(x => { x.hidden = !!w; });   // aranırken yalnızca A–Z listesi
      let gor = 0; gov.querySelectorAll('.fq-tum .fo2[data-f="m"]').forEach(b2 => { const ok = !w || norm(b2.dataset.v).includes(w); b2.hidden = !ok; if (ok) gor++; });
      const yok = gov.querySelector(".fq-yok"); if (yok) yok.hidden = gor > 0;
      return;
    }
    if (e.target.matches && e.target.matches("[data-fprice]") && FD) {   // Filtrele → Fiyat: kendi aralığın (yazarken yalnızca düğmedeki sayı tazelenir)
      const n = Math.round(+e.target.value.replace(/[^\d]/g, "")) || 0; FD[e.target.dataset.fprice] = n > 0 && n < 1e7 ? n : 0;
      clearTimeout(qTimer); qTimer = setTimeout(() => { const c = document.getElementById("fs-apply"); if (!c) return; const k = fSayi(FD); c.textContent = fCta(FD); c.disabled = !k;
        document.querySelectorAll('#fs-body .fo2[data-f="fp"]').forEach(b2 => { const [a, b] = b2.dataset.v.split("-").map(Number), on = (FD.fa || 0) === a && (FD.f || 0) === b; b2.classList.toggle("on", on); b2.setAttribute("aria-checked", on); }); }, 250);
      return;
    }
    if (e.target.id === "q") { clearTimeout(qTimer); qTimer = setTimeout(() => runSearch(false), 180); }
    if (e.target.id === "pq") { qOneriGoster(); clearTimeout(qTimer); qTimer = setTimeout(() => findsSet({ q: e.target.value.trim(), n: 0 }), 220); }
    if (e.target.id === "camp-filter") {
      const v = norm(e.target.value.trim()); let shown = 0;
      document.querySelectorAll("#camp-list .cg").forEach(r => { const ok = !v || r.dataset.name.includes(v); r.hidden = !ok; if (ok) shown++; });
      const em = document.getElementById("camp-empty"); if (em) em.hidden = shown > 0;
    }
    if (e.target.id === "brand-filter") {
      const v = norm(e.target.value.trim()); let shown = 0;
      document.querySelectorAll("#brand-list .store").forEach(r => { const ok = !v || r.dataset.name.includes(v); r.hidden = !ok; if (ok) shown++; });
      const em = document.getElementById("brand-empty"); if (em) em.hidden = shown > 0;
    }
    if (e.target.id === "store-filter") {
      const v = norm(e.target.value.trim());
      let shown = 0;
      document.querySelectorAll("#store-list .store").forEach(r => { const ok = !v || r.dataset.name.includes(v); r.hidden = !ok; if (ok) shown++; });
      document.querySelectorAll("#store-list .group-title").forEach(g => g.hidden = !!v);
      document.getElementById("store-empty").hidden = shown > 0;
    }
  });

  /* ================= Paylaşma / kopyalama ================= */
  function copyText(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(cb, () => fallback());
    else fallback();
    function fallback() { const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (er) {} ta.remove(); cb(); }
  }
  function share(title, text, url) {
    if (NATIVE && NP.Share) { NP.Share.share({ title, text, url, dialogTitle: "Paylaş" }).catch(() => {}); return; }
    if (navigator.share) { navigator.share({ title, text, url }).catch(() => {}); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(text + (url ? "\n" + url : "")), "_blank", "noopener");
  }
  function shareDeal(c) {
    if (!c) return;
    const w = whenText(c).t;
    track("share", { content_type: "campaign", item_id: c.key });
    share(c.b.name + " · " + c.badge, c.b.name + ": " + c.title + " (" + w + ") · Dipbu'da gördüm", pageUrl("#/kampanya/" + c.key));
  }
  function shareList() {
    const l = [...saved].map(k => BYKEY[k]).filter(c => c && c.st.kind !== "expired").sort(byEnd);
    if (!l.length) return;
    const text = "İndirim listem:\n" + l.map(c => "• " + c.b.name + " — " + c.badge + " — " + whenText(c).t).join("\n");
    track("share", { content_type: "list" });
    share("Dipbu · indirim listem", text, pageUrl("#/"));
  }

  let toastT;
  window.addEventListener("offline", () => toast("İnternet yok. Son indirilen ürünler gösteriliyor"));
  // geriAl verilirse bildirimde "Geri al" düğmesi çıkar ve bildirim 5 sn durur (silme ve sepetten çıkarma geri alınabilsin)
  // iPhone'da klavye açıkken bildirim klavyenin arkasında kalıyordu: üstüne alınır
  function toastYer() {
    const V = window.visualViewport, el = document.getElementById("toast"); if (!V || !el) return;
    const k = V.scale < 1.02 ? Math.round(innerHeight - V.height - V.offsetTop) : 0; el.style.bottom = k > 120 ? k + 16 + "px" : "";
  }
  if (window.visualViewport) ["resize", "scroll"].forEach(o => visualViewport.addEventListener(o, toastYer));
  function toast(m, geriAl) {
    const el = document.getElementById("toast"); el.textContent = m; el.classList.toggle("eylem", !!geriAl);
    if (geriAl) { const b = document.createElement("button"); b.type = "button"; b.className = "toast-geri"; b.textContent = "Geri al";
      b.onclick = () => { clearTimeout(toastT); el.classList.remove("show", "eylem"); geriAl(); }; el.appendChild(b); }
    toastYer(); el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show", "eylem"), geriAl ? 5000 : Math.max(2200, Math.min(6000, String(m).length * 55)));      // uzun yazı okunacak kadar durur
  }

  /* ================= Uygulama (iOS/Android) ================= */
  // Adresi RFC 3986'ya göre geçerli kılar: izinli olmayan her karakter ve tek başına duran % kodlanır
  const gecerliAdres = u => String(u).replace(/%(?![0-9A-Fa-f]{2})/g, "%25").replace(/[^A-Za-z0-9\-._~:/?#@!$&'()*+,;=%]/g, c => encodeURIComponent(c));
  async function nativeRemind(c, r) {
    const LN = NP.LocalNotifications;
    try {
      let p = await LN.checkPermissions();
      if (p.display !== "granted") p = await LN.requestPermissions();
      if (p.display !== "granted") { toast("Bildirim izni kapalı. Ayarlar > Dipbu > Bildirimler"); return; }
      const at = new Date(r.date.getFullYear(), r.date.getMonth(), r.date.getDate(), r.hour, 0, 0);
      if (at <= new Date()) { toast("Bu kampanya için hatırlatma saati geçti"); return; }
      let id = 7; for (const ch of c.key + isoDay(r.date)) id = (id * 31 + ch.charCodeAt(0)) | 0;
      id = (Math.abs(id) % 2000000000) || 1;
      await LN.schedule({ notifications: [{ id, title: r.title, body: c.b.name + " · " + c.badge, schedule: { at, allowWhileIdle: true }, isExactNotification: false, channelId: "dipbu", extra: { key: c.key } }] });
      track("reminder_add", { method: "notification", campaign: c.key });
      toast("Hatırlatma kuruldu: " + r.when);
    } catch (e) { toast("Hatırlatma kurulamadı"); }
  }
  if (NATIVE) {
    document.documentElement.classList.add("native");
    // Uygulamada yakınlaştırma yok: çift dokunuş, iki parmak ve yazı alanına dokununca büyüme kapalı
    try { const vp = document.querySelector('meta[name="viewport"]'); if (vp) vp.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"); } catch (e) {}
    // Uygulamada yakınlaştırma yok (çift dokunuş, iki parmak, alana odaklanınca büyüme)
    const vp = document.querySelector('meta[name="viewport"]'); if (vp) vp.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
    // Bildirime dokununca ilgili kampanyayı aç
    if (NP.LocalNotifications) NP.LocalNotifications.addListener("localNotificationActionPerformed", a => {
      const x = (a && a.notification && a.notification.extra) || {}, k = x.key;
      if (x.bil) { setTimeout(() => bilAc(x.bil, x.bil.n, true), 0); return; }
      if (k && BYKEY[k]) go("#/kampanya/" + k);
    });
    // Mağaza bağlantıları uygulama içi tarayıcıda açılır (Bitti ile Dipbu'ya dönülür)
    document.addEventListener("click", e => {
      const a = e.target.closest('a[target="_blank"]');
      if (!a || e.defaultPrevented || !/^https?:/.test(a.href)) return;
      e.preventDefault();
      /* iOS 17+: adreste geçersiz sayılan tek bir karakter ({ } gibi; ortaklık bağlantılarında var) olursa sistem
         sorgunun TAMAMINI yeniden kodlar, %3A → %253A olur ve yönlendirme sunucusu mağazaya gidemez (404'te kalır).
         Geçersiz karakterler önceden kodlanınca adres olduğu gibi kalır; sunucunun çözdüğü değer aynıdır. */
      const adres = gecerliAdres(acik(a.href));
      if (NP.Browser) NP.Browser.open({ url: adres }).catch(() => window.open(adres, "_blank"));
      else window.open(adres, "_blank");
    });
  }

  if (!NATIVE) {
    const gizle = root => { if (!root.querySelectorAll) return; const l = [...root.querySelectorAll('a[target="_blank"]')]; if (root.matches && root.matches('a[target="_blank"]')) l.push(root);
      l.forEach(a => { const h = a.getAttribute("href") || ""; if (disMi(h)) a.setAttribute("href", gizli(h)); }); };
    gizle(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) gizle(n); }))).observe(document.body, { childList: true, subtree: true });
  }
  // Kategori satırında başka kategori: sayfa yerinde değişir, geçmişe kayıt eklenmez (geri tuşu kategoriye girilen sayfaya döner)
  document.addEventListener("click", e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[data-kgec]"); if (!a) return;
    const raw = a.getAttribute("href") || ""; if (!raw) return;
    e.preventDefault(); goReplace(raw.startsWith("#") ? raw : "#" + raw);
  });
  if (PATHS) {
    const fixLinks = root => { if (root.querySelectorAll) root.querySelectorAll('a[href^="#/"]').forEach(a => a.setAttribute("href", a.getAttribute("href").slice(1))); };
    fixLinks(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.matches('a[href^="#/"]')) n.setAttribute("href", n.getAttribute("href").slice(1));
      fixLinks(n);
    }))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", e => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const raw = a.getAttribute("href");
      let h;
      if (raw.startsWith("#/")) h = raw;
      else if (raw.startsWith("#")) return;
      else {
        let u; try { u = new URL(a.href, location.href); } catch (er) { return; }
        if (u.origin !== location.origin || STATIC_PAGES.test(u.pathname) || /\.[a-z0-9]+$/i.test(u.pathname)) return;
        h = "#" + u.pathname + u.search;
      }
      e.preventDefault(); go(h);
    });
  }

  /* Ürün fotoğrafı: iki parmakla yakınlaştırma. Fotoğraf kendi çerçevesinde büyümez — tam ekran bir
     katmana kaldırılır (kopyası, aynı kaynakla; yeniden indirilmez, bu yüzden titremez) ve parmakların
     arasında bütün ekranı kaplayacak şekilde büyür. Parmaklar kalkınca kendi yerine geri oturur.
     Büyütürken galeri kaymaz: iki parmak varken yan kaydırma zaten devre dışı kalıyor. */
  (function () {
    const EN_COK = 4.5;
    let im = null, kap = null, klon = null, perde = null, d0 = 0, m0 = null, k = 1;
    const FOTO = ".it-gal img, .it-img img, .mnk-f img";   // çok fotoğraflı galeri, tek fotoğraflı ürün, Mankende gör ve Kendinde gör sonucu (pencerede)
    const uzaklik = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const orta = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    function hareket(e) {
      if (!klon || e.touches.length !== 2) return;
      e.preventDefault();                                    // sayfanın kendi yakınlaştırması/kaydırması girmesin
      k = Math.min(EN_COK, Math.max(1, uzaklik(e.touches) / d0));
      const m = orta(e.touches);
      klon.style.transform = "translate(" + (m.x - m0.x) + "px," + (m.y - m0.y) + "px) scale(" + k + ")";
      perde.style.opacity = String(Math.min(1, (k - 1) / 1.5) * 0.94);
    }
    function bitir() {
      if (!klon) return;
      const g = klon, p = perde, o = im, c = kap;
      klon = null; perde = null; im = null; kap = null;
      if (c) c.removeEventListener("touchmove", hareket, { passive: false });
      g.style.transition = "transform .22s cubic-bezier(.22,.61,.36,1)";
      p.style.transition = "opacity .22s linear";
      requestAnimationFrame(() => { g.style.transform = "translate(0px,0px) scale(1)"; p.style.opacity = "0"; });
      const kapat = () => { g.remove(); p.remove(); if (o) o.style.visibility = ""; };
      setTimeout(kapat, 240);
    }
    document.addEventListener("touchstart", e => {
      if (e.touches.length !== 2) { if (klon) bitir(); return; }
      const hedef = e.target.closest && e.target.closest(FOTO); if (!hedef || klon) return;
      const r = hedef.getBoundingClientRect(); if (!r.width) return;
      im = hedef; kap = hedef.closest(".it-gal, .it-img, .mnk-f");
      d0 = uzaklik(e.touches) || 1; m0 = orta(e.touches); k = 1;
      perde = document.createElement("div"); perde.className = "zoom-perde";
      klon = document.createElement("img");
      klon.className = "zoom-klon"; klon.src = hedef.currentSrc || hedef.src; klon.alt = "";
      klon.referrerPolicy = "no-referrer"; klon.draggable = false;
      klon.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;" +
        "object-fit:" + (getComputedStyle(hedef).objectFit || "contain") + ";" +
        "transform-origin:" + (((m0.x - r.left) / r.width) * 100) + "% " + (((m0.y - r.top) / r.height) * 100) + "%";
      document.body.appendChild(perde); document.body.appendChild(klon);
      hedef.style.visibility = "hidden";                     // altta ikinci bir kopya görünmesin
      kap.addEventListener("touchmove", hareket, { passive: false });
    }, { passive: true });
    document.addEventListener("touchend", e => { if (klon && e.touches.length < 2) bitir(); }, { passive: true });
    document.addEventListener("touchcancel", bitir, { passive: true });
    /* iOS Safari'nin kendi sayfa yakınlaştırması fotoğrafın üstünde devreye girmesin */
    document.addEventListener("gesturestart", e => { if (e.target.closest && e.target.closest(FOTO)) e.preventDefault(); });
  })();

  /* Bilgisayarda ürün fotoğrafının üstüne gelince: fotoğrafın yanında, imlecin durduğu bölgeyi
     büyüten bir pencere açılır (mağazalarda alışılmış mercek). Yalnızca fare olan ekranlarda. */
  (function () {
    if (!window.matchMedia || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const FOTO = "#it-gal img, .it-img img";   // çok fotoğraflı galeri ve tek fotoğraflı ürün
    let pencere = null, mercek = null, hedef = null, kat = 2.4;
    function kapat() {
      if (pencere) pencere.remove(); if (mercek) mercek.remove();
      pencere = null; mercek = null; hedef = null;
    }
    function icKutu(im) {                     // fotoğrafın ekranda gerçekten kapladığı alan (object-fit:contain boşlukları hariç)
      const r = im.getBoundingClientRect();
      const dogal = im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : r.width / r.height;
      const alan = r.width / r.height;
      const w = dogal > alan ? r.width : r.height * dogal, h = dogal > alan ? r.width / dogal : r.height;
      return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h };
    }
    /* Pencere HER ZAMAN aynı yerde açılır: fotoğraf alanının (çerçevenin) hemen sağında, çerçeveyle aynı hizada.
       Eskiden fotoğrafın kendi ölçüsüne göre yerleşiyor, her üründe başka yerde çıkıyordu. */
    function ac(im, kutu) {
      const c = (im.closest(".it-gal, .it-img") || im).getBoundingClientRect();
      const ust = Math.max(8, c.top), yuk = Math.min(c.bottom, innerHeight - 8) - ust;
      const sag = innerWidth - c.right - 28, sol = c.left - 28;
      const en = Math.min(560, Math.max(sag, sol));
      if (en < 260 || yuk < 200) return;      // yanında yeterli yer yoksa açılmaz
      kat = Math.min(3, Math.max(1.8, im.naturalWidth / kutu.w));
      pencere = document.createElement("div"); pencere.className = "zoomp";
      pencere.style.cssText = "top:" + ust + "px;height:" + yuk + "px;width:" + en + "px;left:" + (sag >= 260 ? c.right + 20 : c.left - 20 - en) + "px";
      pencere.style.backgroundImage = "url(" + (im.currentSrc || im.src).replace(/"/g, "%22") + ")";
      pencere.style.backgroundSize = (kutu.w * kat) + "px " + (kutu.h * kat) + "px";
      mercek = document.createElement("div"); mercek.className = "zoom-mercek";
      document.body.appendChild(pencere); document.body.appendChild(mercek);
      hedef = im;
    }
    /* Her fare hareketinde bakılır (eskiden yalnızca fotoğrafa GİRİŞ anında): fotoğraf o an yüklenmemişse,
       sayfa kaydırıldıysa ya da imleç kenar boşluğundan fotoğrafa döndüyse pencere yeniden açılır. */
    document.addEventListener("mousemove", e => {
      const im = e.target && e.target.closest ? e.target.closest(FOTO) : null;
      if (!im || !im.naturalWidth) { if (pencere) kapat(); return; }
      const kutu = icKutu(im), x = e.clientX - kutu.x, y = e.clientY - kutu.y;
      if (x < 0 || y < 0 || x > kutu.w || y > kutu.h) { if (pencere) kapat(); return; }
      if (im !== hedef || !pencere) { kapat(); ac(im, kutu); if (!pencere) return; }
      const mw = Math.min(kutu.w, pencere.offsetWidth / kat), mh = Math.min(kutu.h, pencere.offsetHeight / kat);
      const mx = Math.min(Math.max(x - mw / 2, 0), kutu.w - mw), my = Math.min(Math.max(y - mh / 2, 0), kutu.h - mh);
      mercek.style.cssText = "left:" + (kutu.x + mx) + "px;top:" + (kutu.y + my) + "px;width:" + mw + "px;height:" + mh + "px";
      pencere.style.backgroundPosition = (-mx * kat) + "px " + (-my * kat) + "px";
    });
    document.addEventListener("mouseleave", kapat);
    addEventListener("scroll", kapat, { passive: true });
    addEventListener("resize", kapat);
    window.addEventListener(PATHS ? "popstate" : "hashchange", kapat);
  })();

  /* Alt menüde bulunduğun sekmeye yeniden dokunmak sayfanın başına götürür. Yönlendirici biçiminden
     (adres ya da #) bağımsız çalışsın diye ayrı dinleyici; süzgeçliyken önce süzgeçsiz köke gider. */
  document.getElementById("tabbar").addEventListener("click", e => {
    const a = e.target.closest("a[href]"); if (!a) return;
    const raw = a.getAttribute("href");
    let h = raw.startsWith("#") ? raw : "#" + raw;
    try { if (!raw.startsWith("#")) { const u = new URL(a.href, location.href); h = "#" + u.pathname + u.search; } } catch (er) {}
    if (yol(h) !== yol(routeNow())) return;      // başka sekmeye geçiş: yönlendirici halleder
    h = kEkle(h);
    e.preventDefault(); e.stopPropagation();
    if (routeNow() !== h) { go(h); return; }     // süzgeçliyken önce temiz listeye
    basaSar();
  }, true);

  /* ================= Başlat ================= */
  // Uygulama ana sayfadan açıldıysa (adres yalnızca "/") hatırlanan cinsiyet adrese yazılır: ekran ile adres aynı kalır
  if (routeNow() === "#/") { const h1 = kEkle("#/"); if (h1 !== "#/") { try { history.replaceState(null, "", urlOf(h1)); stack[0] = h1; current = h1; } catch (e) {} } }
  refresh();
  trackSeen();
  render({ scroll: 0 });
  consentBar();
  // Uygulama bir bağlantıyla açıldı ya da öne geldi (soğuk açılışta olay dinleyici kurulana kadar bekletilir)
  if (NATIVE && NP.App && NP.App.addListener) try { NP.App.addListener("appUrlOpen", e => { const h = uygYol(e && e.url); if (h) { closeSheet(true); go(h); } }); } catch (e) {}
  if (window.DIPBU_TEST) window.DIPBU_TEST.uygYol = uygYol;
  if (recent.length) setTimeout(() => ondenIndir(true), 3000);   // arama kullanan kişi: ilk ekran çizildikten sonra
  // Geri sayımları dakikada bir güncelle (yazı yazarken, form ya da pencere açıkken dokunma)
  setInterval(() => {
    const a = document.activeElement;
    if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT")) return;
    if (document.getElementById("sheet")) return;
    if (/^#\/(hosgeldin|ara)/.test(routeNow())) return;
    soft();
  }, 60000);
})();
