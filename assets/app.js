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
  const RAW = window.CAMPAIGNS || [];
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
    takim:"takım elbise smokin damatlık", elbise:"elbise etek abiye", bluz:"bluz", pantolon:"pantolon jean kot denim", corap:"çorap",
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
  if (PATHS && "scrollRestoration" in history) history.scrollRestoration = "manual";
  const LS_KEYS = ["ir-addr","ir-like","ir-swiped","ir-cart","ir-fav","ir-saved","ir-gender","ir-perks","ir-onb","ir-recent","ir-watch","ir-seen","ir-hint","ir-consent"];
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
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
  let addr = load("ir-addr", null);                // teslimat adresi (yalnızca bu cihazda; sunucuya ve istatistiklere gönderilmez)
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
    const e = parseDay(c.end), eod = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59);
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
    ALL = RAW.map(c => Object.assign({}, c, { key: keyOf(c), b: BRANDS[c.brand] || { name: c.brand, color: "#444", kind: "giyim", url: "#" }, st: statusOf(c, now, t0) }));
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
  const watchedLive = k => brandsOf(specificFor(k)).length;                     // doğrudan o üründe indirim yapan mağaza
  const catBrands = k => brandsOf(specificFor(k).concat(generalFor(k))).length;  // + tüm ürünlerinde indirim yapanlar
  const newIn = list => list.filter(isNew).length;

  /* ================= Haftanın akıllı alışverişleri ================= */
  const TACTICS_RAW = window.TACTICS || [];
  const NF0 = new Intl.NumberFormat("tr-TR"), NF2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = n => NF0.format(Math.round(n)) + " TL";
  // Ürün fiyatı mağazadaki gibi yazılır: kuruş varsa yuvarlanmaz (466,65 TL)
  const tlx = v => (Number.isInteger(+v) ? NF0 : NF2).format(Number(v)) + " TL";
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
    el.innerHTML = '<p>Siteyi geliştirmek için anonim kullanım istatistiği (Google Analytics çerezleri) kullanmak istiyoruz. <a href="#/gizlilik">Ayrıntılar</a></p><div class="consent-b"><button class="btn line" data-consent="no">Reddet</button><button class="btn" data-consent="yes">İzin ver</button></div>';
    document.body.appendChild(el);
  }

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
  const profBtn = () => '<a class="icon-btn" href="#/profil" aria-label="Profilim">' + I.user + "</a>";
  /* Liste ekranlarının yapışkan çubuğu. Arama kutusu buradadır: sayfa kaydırılırken de erişilebilir kalır.
     Bu kutu YALNIZCA açık listeyi süzer; her şeyde arama alttaki "Ara" sekmesindedir. */
  function appbarFind(ph, val, back) {
    return '<header class="appbar find"><div class="appbar-in">' +
      (back ? '<button class="icon-btn" data-back="' + esc(back) + '" aria-label="Geri">' + I.back + "</button>"
            : '<a class="brandmark sm" href="#/" aria-label="Dipbu ana sayfa"><img class="wm" src="/assets/logo.svg" alt="Dipbu" width="62" height="27"></a>') +
      '<label class="search-field sm">' + I.search + '<span class="sr">' + esc(ph) + '</span>' +
      '<input type="search" id="pq" value="' + esc(val || "") + '" placeholder="' + esc(ph) + '" autocomplete="off" enterkeyhint="search">' +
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
    return '<div class="empty"><b>' + title + "</b><p>" + text + "</p>" + (btnHref ? '<a class="btn" href="' + btnHref + '">' + btnText + "</a>" : "") + "</div>";
  }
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
        (i.sub || n != null ? '<span class="pc-s">' + esc(i.sub || "") + (n != null ? '<span class="pc-k">' + (n ? "<b>" + n + " kampanya</b>" : "şu an yok") + "</span>" : "") + "</span>" : "") + "</span></button>";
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
  let FINDS = null, FINDS_DAY = "", FBYID = {};
  // Ürün detay adresi için kısa kimlik: ürünün mağazadaki adresinden türetilir (aynı ürün her okumada aynı kimliği alır)
  function pidOf(u) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const szGroup = x => EVK.has(x.p) ? "e" : (x.p === "ayakkabi" || x.p === "bot") ? "a" : ((x.g || []).includes("cocuk") ? "c" : "g");
  // Süzgeç belirteci: mağazalar buçuklu numarayı "40.5" ya da "40,5" yazıyor; ikisi aynı beden, süzgeçte tek düğme olur.
  // Ürün sayfası ve sepet mağazanın kendi yazımını kullanmaya devam eder (sepete eklerken mağazadaki seçenekle eşleşsin diye).
  const szYaz = v => String(v).replace(/^(\d{1,2})\.5$/, "$1,5");
  const szTok = x => { const gr = szGroup(x); return [...new Set(x.sz.map(v => gr + ":" + szYaz(v)))]; };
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
  // Stok bilgisi çabuk eskir: mağazası 14 saatten uzun süredir okunamayan ürün gösterilmez (günde 4 okuma yapılır)
  const STALE_MS = 14 * 3600e3;
  function findsRaw() {       // güncel ve geçerli tüm ürünler (cinsiyet süzgeci yok); saatte bir yeniden hesaplanır
    const t0 = today0(), now = Date.now(), key = isoDay(t0) + "-" + new Date().getHours();
    if (FINDS && FINDS_DAY === key) return FINDS;
    FINDS_DAY = key;
    const seenAt = window.PRODUCT_SEEN || {};
    const fresh = x => seenAt[x.s] ? now - new Date(seenAt[x.s] + ":00+03:00").getTime() <= STALE_MS : dDiff(parseDay(x.seen), t0) <= EVERY + 1;
    FINDS = (window.DEALS || []).filter(x => BRANDS[x.s] && PMAP[x.p] && x.u && fresh(x))
      .map(x => {
        // eff: ödenecek tutar. Mağaza ürün sayfasında sepet fiyatını kendisi hesaplayıp veriyorsa o, yoksa etiket fiyatı
        const o = Object.assign({}, x); o.eff = x.bp > 0 && x.bp < x.now ? x.bp : x.now;
        /* Kıyas fiyatı: mağazanın yazdığı "eski fiyat" şişirilmiş olabilir. Dipbu her ürünün fiyatını günde dört kez kendi ölçer;
           ölçüm varsa indirim, son 30 günde uygulanan en düşük fiyata göre hesaplanır (Fiyat Etiketi Yönetmeliği'nin ölçütü). */
        const olcRef = x.onc > o.eff ? x.onc : x.r30 > o.eff ? x.r30 : 0;   // kendi ölçümümüzden gelen kıyas fiyatı
        const dus = olcRef ? olcRef - o.eff : 0;
        const yeter = dus >= 5 && dus / olcRef >= 0.01;                     // eşiğin altı: gürültü, kıyas olarak kullanılmaz
        o.ref = yeter ? olcRef : x.old;
        o.pct = o.ref > o.eff ? Math.round((1 - o.eff / o.ref) * 100) : 0;
        /* Dipbu onayı: fiyatın düştüğünü kendi ölçümümüzde gördük — ister son 30 günün en düşüğünün altına insin,
           ister gün içinde düşsün. Eşik: düşüş hem %1 hem 5 TL'yi geçmeli. Altındaki oynamalar mağazanın fiyat
           sisteminden gelen gürültüdür (kuruş yuvarlaması); kartta "%0" yazan ürüne onay vermek rozeti değersizleştirir. */
        o.ger = yeter && ((x.r30 > 0 && x.tk >= 1 && o.eff < x.r30) || (x.onc > o.eff && x.dd >= 0 && x.dd <= 30));
        o.dipmi = x.dip > 0 && x.tk >= 14 && o.eff <= x.dip;      // ölçtüğümüz en düşük fiyat
        bedenAyikla(o);
        if (o.sz && o.sz.length) o.szt = szTok(o);
        o.id = pidOf(x.u);
        if (!IMG_OK[x.s]) delete o.img;   // görsel izni olmayan mağazanın fotoğrafı gösterilmez
        return o;
      })
      // Ölçümümüzde son 30 günde bu fiyattan ucuz görülmüşse ve düşüş de görmediysek ortada indirim yoktur: listeden çıkar
      // Mağaza eski fiyat yazmasa bile kendi ölçümümüzde düşüş gördüysek ürün listede kalır; görmediysek eski fiyat şart
      .filter(o => o.ger || (o.old > o.eff && !(o.r30 > 0 && o.tk >= 7 && o.eff >= o.r30)))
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
  const AGES = [["0-2", "0-2 yaş"], ["3-6", "3-6 yaş"], ["7-10", "7-10 yaş"], ["11-14", "11-14 yaş"]];

  /* ===== Bedenlerim: kayıtlı kişi profilleri =====
     Kişi başına kimin için + bedenler saklanır; "Kimin için" seçicisinden seçilince liste o kişiye göre süzülür.
     Hesap yoktur, veriler yalnızca bu cihazda durur. */
  let KISILER = load("ir-kisiler", []);
  const kisiBul = id => KISILER.find(k => k.id === id);
  const kisiKaydet = () => save("ir-kisiler", KISILER);
  const kisiBedenler = k => [].concat(k.g || [], k.a || [], k.c || []);
  const kisiOzet = k => {
    const p = [];
    const ad = WHO.find(w => w[0] === k.k); if (ad && k.k !== "all") p.push(ad[1]);
    if ((k.g || []).length) p.push("Beden " + k.g.map(t => t.slice(2)).join(", "));
    if ((k.a || []).length) p.push("Numara " + k.a.map(t => t.slice(2)).join(", "));
    if ((k.c || []).length) p.push("Çocuk bedeni " + k.c.map(t => t.slice(2)).join(", "));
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
  /* ===== Favori bildirimi =====
     Favorideki ürünün fiyatı düşünce telefona bildirim gelir. Uygulama her favori için o ürünün "konu"suna abone olur
     (u_<ürün kimliği>); Dipbu tarafında kullanıcı kaydı tutulmaz. İzin, ilk favoride ve yalnızca bir kez sorulur. */
  const PUSH = NATIVE ? (NP.FirebaseMessaging || null) : null;
  let pushSt = load("ir-push", { ok: 0, sor: 0, t: [] });
  async function pushSync() {
    if (!PUSH || !pushSt.ok) return;
    const want = [...likes].slice(-400).map(u => "u_" + pidOf(u)), have = new Set(pushSt.t), w = new Set(want);
    try {
      for (const t of want) if (!have.has(t)) await PUSH.subscribeToTopic({ topic: t });
      for (const t of pushSt.t) if (!w.has(t)) await PUSH.unsubscribeFromTopic({ topic: t });
      pushSt.t = want; save("ir-push", pushSt);
    } catch (e) {}
  }
  function pushAsk() {
    if (!PUSH || pushSt.ok || pushSt.sor) return;
    pushSt.sor = Date.now(); save("ir-push", pushSt);
    openSheet('<div class="fs-head"><h2 id="sheet-t">Fiyatı düşünce haber verelim mi?</h2><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>" +
      '<div class="fs-body"><p class="push-p">Favorine aldığın ürünün fiyatı düştüğünde bildirim göndeririz. Başka hiçbir bildirim göndermeyiz.</p></div>' +
      '<div class="fs-foot"><button class="btn accent block" data-push-ok>Haber ver</button><button class="btn block" data-close-sheet style="margin-top:8px">Şimdi değil</button></div>');
  }
  async function pushAllow() {
    closeSheet(true);
    try {
      const r = await PUSH.requestPermissions();
      if (!(r && r.receive === "granted")) { toast("Bildirim izni verilmedi"); return; }
      await PUSH.getToken();   // bildirim adresi ancak şimdi, izin verilince oluşur; oluşmazsa "tamam" denmez
      pushSt.ok = 1; save("ir-push", pushSt); await pushSync(); toast("Tamam, fiyat düşünce haber vereceğiz");
    } catch (e) { pushSt.sor = 0; save("ir-push", pushSt); toast("Bildirim açılamadı"); }   // kurulamadı: sonraki favoride yeniden sorulur
  }
  if (PUSH) { try { PUSH.addListener("notificationActionPerformed", ev => { const dd = (ev && ev.notification && ev.notification.data) || {}; if (dd.p) go("#/dipbu?p=" + dd.p); }); } catch (e) {} pushSync(); }

  /* ===== Mağaza kataloğu =====
     Dipbu sekmesi yalnızca ölçümle doğrulanmış dip fiyatları gösterir. Mağazanın stoktaki BÜTÜN ürünleri
     data/katalog/<mağaza>-<kategori>.js dosyalarındadır; bu dosyalar yalnızca gerektiğinde yüklenir
     (mağaza sayfasındaki "Tüm ürünler", kategori sayfası ve sepette eşiğe ulaşmak için ürün eklerken).
     Büyük kategoriler parçalara bölünmüştür (-2, -3 …) ve parçalar ucuzdan pahalıya sıralıdır: ilk parça
     o kategorinin en ucuz ürünleridir. Telefon yalnızca gösterilen kadarını indirir; "daha fazla göster",
     süzgeç ya da ucuzdan başka bir sıralama gerektiğinde kalan parçalar yüklenir. Hiçbir ürün listeden düşmez. */
  const KS = {}, KBYID = {};
  let katSnap = load("ir-katsnap", {});   // sepete eklenen katalog ürünlerinin küçük kopyası (dosya yüklü olmasa da sepet çalışsın)
  const katKey = () => String(window.PRODUCTS_SEEN_AT || "").replace(/\D/g, "") || "1";
  function katLoad(name) {
    if (KS[name]) return KS[name] === "ok";
    KS[name] = "load";
    const el = document.createElement("script");
    el.src = (NATIVE ? "https://dipbu.app/" : "/") + "data/katalog/" + name + ".js?v=" + katKey();
    const yenile = () => { clearTimeout(katLoad.t); katLoad.t = setTimeout(() => { if (!document.querySelector("#sheet.open, .sheet-open")) soft(); else if (name === "suzgec" && FD && document.getElementById("fs-body")) fRefresh(); }, 180); };
    el.onload = () => { KS[name] = "ok"; yenile(); };
    el.onerror = () => { KS[name] = "bad"; yenile(); };
    document.body.appendChild(el);
    return false;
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
        h.push(katSira(s2 + "|" + pk[0] + "|" + pk[1], tam.length).map(i => tam[i]));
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
            const x = { s: s2, b: o.b[a[4]] || BRANDS[s2].name, p, now: a[0], old: a[1] || a[0], g, sz: a[3] ? a[3].split("|") : [], kat: 1, hafif: 1, at: a[6] || 0, rk: a[7] || 0, md: a[8] || "", _k: s2, _p: part, _i: i, _n: ord, _r: y[0] + i };
            x.eff = x.now; x.ref = x.old; x.pct = x.old > x.now ? Math.round((1 - x.now / x.old) * 100) : 0;
            bedenAyikla(x);
            if (x.sz.length) x.szt = szTok(x);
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
    if (!x || !x.hafif) return x;
    const ad = katAd(x._k, x.p, x._p), d = katVar(x._k, x.p, x._p);
    if (!d) { if (KS[ad] === "bad") return false; katLoad(ad); return null; }
    const tam = katPart(x._k, x.p, d)[x._i];
    if (!tam || tam.now !== x.now) { SUZ = false; setTimeout(soft, 0); return null; }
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
      return FCTX.tekKat ? katCatRows(FCTX.tekKat, true) : katAllRows(FCTX.gerek || 120);
    };
  }
  const katIndex = () => { if (!window.KATINDEX) katLoad("index"); return window.KATINDEX || { m: {}, k: {}, at: {} }; };
  const katParca = (s2, p) => ((katIndex().k || {})[s2] || {})[p] || 1;            // kategori kaç parçaya bölünmüş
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
  const KATG = { k: "kadin", e: "erkek", c: "cocuk" };
  // Yüklü parçaların ürünleri (ucuzdan pahalıya sıralı); eksik parçanın yerinde durulur, atlanmaz
  function katRows(s2, p) {
    const h = [];
    for (let i = 1; i <= katParca(s2, p); i++) { const d = katVar(s2, p, i); if (!d) break; h.push(katPart(s2, p, d)); }
    return h.length === 1 ? h[0] : [].concat.apply([], h);
  }
  function katPart(s2, p, d) {
    if (!d._x) d._x = d.r.map(a => {
      const u = d.ub + a[3];
      const x = { s: s2, b: a[7] || BRANDS[s2].name, n: a[0], now: a[1], old: a[2] || a[1], p,
        g: String(a[5] || "").split("").map(c => KATG[c]).filter(Boolean), u, img: a[4] && IMG_OK[s2] ? d.ib + a[4] : "",
        sz: (a[6] || []).slice(), aff: a[8] ? d.ab + a[8] : "", seen: String(d.at || "").slice(0, 10), kat: 1, md: a[10] || "", rs: a[11] || 0 };
      x.eff = x.now; x.ref = x.old; x.pct = x.old > x.now ? Math.round((1 - x.now / x.old) * 100) : 0;
      x.id = pidOf(u);
      bedenAyikla(x);
      if (x.sz.length) x.szt = szTok(x);
      KBYID[x.id] = x;
      return x;
    });
    return d._x;
  }
  // Sepete eklenen katalog ürününün küçük kopyası saklanır: dosya yüklenmemişken de sepette görünsün
  function katNot(x, zorla) {
    if (!x || (!x.kat && !zorla)) return;
    katSnap[x.u] = { s: x.s, b: x.b, n: x.n, now: x.now, old: x.old, p: x.p, g: x.g, img: x.img || "", sz: x.sz || [], aff: x.aff || "", seen: x.seen, kat: 1 };
    const ks = Object.keys(katSnap); if (ks.length > 120) delete katSnap[ks[0]];
    save("ir-katsnap", katSnap);
  }
  // Kopyası duran ürünün GÜNCEL hâli: katalog dosyası yüklenir, ürün hâlâ oradaysa canlı kayıt döner (kopyadaki fiyat gösterilmez)
  function katCanli(u) { const v = katSnap[u]; if (!v || !v.p || !BRANDS[v.s]) return null; if (!katNeed(v.s, v.p, 0)) return null; katRows(v.s, v.p); return KBYID[pidOf(u)] || null; }
  const katBekliyor = u => { const v = katSnap[u]; return !!v && !!v.p && katYukleniyor(v.s, v.p); };
  const katSnapRow = u => { const v = katSnap[u]; if (!v) return null; const x = Object.assign({ u }, v); if (x.sz) x.sz = x.sz.slice(); x.eff = x.now; x.ref = x.old; x.pct = x.old > x.now ? Math.round((1 - x.now / x.old) * 100) : 0; x.id = pidOf(u); return bedenAyikla(x); };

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
    const m = tasteSizes().filter(t => t.slice(0, 2) === gr + ":").map(t => szYaz(t.slice(2)));
    for (const t of m) { const v = x.sz.find(v => szYaz(v) === t); if (v) return v; }   // en sık seçtiği önce; ürünün kendi yazımıyla döner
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
  function kartGaleri(s) {
    document.querySelectorAll('#app .pcard[data-s="' + s.replace(/"/g, "") + '"]').forEach(a => {
      const kutu = a.querySelector(".pimg"); if (!kutu || kutu.classList.contains("gal")) return;
      const x = (FINDS || []).find(y => y.u === a.dataset.pu) || Object.values(KBYID).find(y => y.u === a.dataset.pu);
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
        ? '<span class="p-price"><s>' + tlx(x.ref || x.old) + '</s> <span class="pl">' + tlx(x.now) + '</span></span><span class="pbk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></span>"
        : '<span class="p-price">' + ((x.ref || x.old) > x.eff ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + "<b>" + tlx(x.eff) + "</b></span>") + "</a>";
  }
  // Mağazada stokta görülen bedenler; seçili bedenler koyu ve önde gösterilir
  function szRow(x, sels, hepsi) {
    if (!x.sz || !x.sz.length) return "";
    const gr = szGroup(x), on = new Set((sels || []).filter(t => t.slice(0, 2) === gr + ":").map(t => t.slice(2)));
    if (!hepsi) {   // ızgara kartı: yalnızca kullanıcının bedeni varsa
      const benim = tasteSizes().filter(t => t.slice(0, 2) === gr + ":").map(t => t.slice(2)).filter(v => x.sz.includes(v));
      if (!benim.length) return "";
      return '<span class="psz mine" aria-label="Senin bedenin stokta">' + benim.slice(0, 4).map(v => "<i class=\"on\">" + esc(v) + "</i>").join("") + "</span>";
    }
    let a = sortSizes(x.sz); const MAX = 6;
    if (on.size) a = a.filter(v => on.has(v)).concat(a.filter(v => !on.has(v)));
    const show = a.length > MAX ? a.slice(0, MAX - 1) : a;
    return '<span class="psz" aria-label="Stoktaki bedenler: ' + esc(sortSizes(x.sz).join(", ")) + '">' + show.map(v => "<i" + (on.has(v) ? ' class="on"' : "") + ">" + esc(v) + "</i>").join("") + (a.length > show.length ? "<i class=\"more\">+" + (a.length - show.length) + "</i>" : "") + "</span>";
  }
  // Doğrulanmış birleşik öneri yoksa ana sayfadaki büyük alan günün en yüksek indirimli ürününü gösterir
  function findHero(x) {
    return '<a class="hero" ' + findAttrs(x) + '><span class="hero-k">Dipbu\'da buldum: günün fırsatı</span>' +
      '<span class="hero-top"><span class="hero-fig fig">' + fig("%" + x.pct) + '</span><span class="hero-x"><s>' + tlx(x.old) + "</s><b>" + tlx(x.eff) + "</b></span></span>" +
      '<span class="hero-b">' + logoOpen(x.s, " sm") + "</span><b>" + esc(x.b) + '</b></span><span class="hero-t">' + esc(x.n) + (x.eff < x.now ? " (sepette " + tlx(x.eff) + ", sitede " + tlx(x.now) + ")" : "") + "</span></a>";
  }
  /* Süzgeçler adreste tutulur: k kimin için, y yaş, u kategori, b beden, m marka (çoklu olanlar ~ ile ayrılır), i en az indirim, f en çok fiyat, s sıralama, q arama */
  const FSEP = "~", F_SORT = [["", "Önerilen", "Dipbu'nun ölçtüğü indirimler önce"], ["yeni", "Son düşenler", "Dipbu onaylı düşüşler, en yenisi önce"], ["indirim", "En yüksek indirim"], ["ucuz", "En düşük fiyat"], ["pahali", "En yüksek fiyat"]];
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
  function recoSakli(l, F) {
    const k = [TOHUM, FCTX.base, FCTX.store || "", FCTX.cat || "", FCTX.br || "", FCTX.src ? "k" : "d", F.k, F.y, F.u, F.t, F.b, F.m, F.r, F.i, F.f, F.d, F.z, F.q, l.length].join("|");
    const h = RECO.get(k);
    if (h && h.length === l.length) return h;
    const r = reco(l);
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
  const QC = {}, Q_STOP = new Set("tl lira fiyat fiyati fiyatli fiyata olan olsun olanlar icin ve ile bir bana goster bul ara ariyorum istiyorum lazim var mi mu en beden numara no renk renkli urun urunler urunleri model modeller modelleri daha".split(" "));
  const szN = v => { const t = norm(v).replace(/\s+/g, "").replace(",", "."); const m = t.match(/^([2345])xl$/); return m ? "x".repeat(+m[1]) + "l" : t; };
  // Kelime → kategori: önce kategori adındaki kelimeler, sonra eş anlamlılar; birden çok kategoriye uyan genel kelimeler sayılmaz
  const Q_GENEL = new Set("giyim bakim deri kol cilt sac dus jeli ev dis ic el seti takimi ortusu kabi kisilik parca".split(" "));
  const Q_KAT = (() => { const m = {}, ek = (src) => PRODUCTS.forEach(p2 => norm(src(p2)).split(/[^a-z0-9]+/).forEach(w => { if (w.length > 2 && !m[w] && !Q_GENEL.has(w)) m[w] = p2.k; })); ek(p2 => p2.name); ek(p2 => SYN[p2.k] || ""); return m; })();
  const Q_IFADE = [["takim elbise", "takim"], ["ic giyim", "icgiyim"], ["ic camasir", "icgiyim"], ["ev giyim", "pijama"], ["dis giyim", "mont"], ["spor ayakkabi", "ayakkabi"], ["kol saati", "taki"], ["deri ceket", "ceket"], ["t shirt", "tisort"],
    ["yemek takimi", "evsofra"], ["kahvalti takimi", "evsofra"], ["cay takimi", "evsofra"], ["kahve takimi", "evsofra"], ["masa ortusu", "evsofra"], ["nevresim takimi", "evyatak"],
    ["yatak ortusu", "evyatak"], ["uyku seti", "evyatak"], ["banyo paspasi", "evbanyo"], ["koltuk ortusu", "evtekstil"], ["esofman takimi", "spor"]];
  const qKatOf = ws => {   // Türkçede asıl kelime sonda durur: "spor ayakkabı" → ayakkabı
    const tam = " " + ws.join(" ") + " ", f = Q_IFADE.find(e => tam.includes(" " + e[0])); if (f) return f[1];
    for (let i = ws.length - 1; i >= 0; i--) { const w = ws[i], k = Q_KAT[w] || Q_KAT[w.replace(/(lari|leri|lar|ler)$/, "")] || (w.length > 4 ? Q_KAT[w.replace(/(si|su|i|u)$/, "")] : ""); if (k) return k; }
    return "";
  };
  function qParse(raw) {
    raw = String(raw || ""); if (QC[raw]) return QC[raw];
    const Q = { min: 0, max: 0, pct: 0, disc: 0, sort: "", g: "", sz: [], words: [], et: [], kat: "" };
    let t = " " + norm(raw.replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2")).replace(/(\d+)\s*bin\b/g, (m, a) => String(a * 1000)).replace(/\bbin(?=\s*(?:tl|lira|₺))/g, "1000") + " ";
    t = t.replace(/\bt\s*-?\s*shirt\w*/g, " tisort ").replace(/\bsweat\s*-?\s*shirt/g, " sweatshirt ");   // t-shirt, t shirt → tişört
    const take = (re, fn) => { t = t.replace(re, function () { fn.apply(null, arguments); return " "; }); };
    const C = "(?:\\s*(?:tl|lira|₺)(?:nin|den|dan|ye|ya|yi|lik)?|den|dan|un|in|nin|e|a|ye|ya)?";
    take(new RegExp("(\\d+)" + C + "\\s*(?:-|–|ile|ila)\\s*(\\d+)" + C + "\\s*(?:arasi\\w*|araliginda)", "g"), (m, a, b) => { Q.min = Math.min(+a, +b); Q.max = Math.max(+a, +b); });
    take(/(\d+)\s*(?:-|–)\s*(\d+)\s*(?:tl|lira|₺)/g, (m, a, b) => { Q.min = Math.min(+a, +b); Q.max = Math.max(+a, +b); });
    take(/(?:en az\s*)?(?:%|yuzde)\s*(\d{1,2})(?:\s*(?:ve\s*)?(?:uzeri\w*|ustu\w*))?(?:\s*indirim\w*)?/g, (m, a) => { Q.pct = +a; });
    take(new RegExp("(\\d+)" + C + "\\s*(?:ve\\s*)?(?:daha\\s*)?(?:alti\\w*|asagi\\w*|kadar|ucuz\\w*|dusuk|gecmesin|gecmeyen)", "g"), (m, a) => { Q.max = +a; });
    take(/(?:en fazla|en cok|max|maksimum|butcem|butce)\s*(\d+)(?:\s*(?:tl|lira|₺))?/g, (m, a) => { Q.max = +a; });
    take(new RegExp("(\\d+)" + C + "\\s*(?:ve\\s*)?(?:daha\\s*)?(?:ustu\\w*|uzeri\\w*|yukari\\w*|pahali|fazla)", "g"), (m, a) => { Q.min = +a; });
    take(/(?:en az|min|minimum)\s*(\d+)(?:\s*(?:tl|lira|₺))?/g, (m, a) => { Q.min = +a; });
    const szAdd = (v, ad) => { const k = szN(v); if (!Q.sz.some(x => x[0] === k)) Q.sz.push([k, ad]); };
    take(/(\d{1,2}\s*-\s*\d{1,2})\s*yas\b/g, (m, a) => szAdd(a + " yas", a.replace(/\s+/g, "") + " yaş"));
    take(/\b(\d{2}(?:[.,]5)?)\s*(?:numara|no)\b/g, (m, a) => szAdd(a, a + " numara"));
    take(/\b(?:numara|no)\s*(\d{2}(?:[.,]5)?)\b/g, (m, a) => szAdd(a, a + " numara"));
    take(/\b(xxs|xs|s|m|l|xl|xxl|xxxl|[2345]xl|\d{2,3})\s*beden\b/g, (m, a) => szAdd(a, a.toUpperCase() + " beden"));
    take(/\bbeden\s*(xxs|xs|s|m|l|xl|xxl|xxxl|[2345]xl|\d{2,3})\b/g, (m, a) => szAdd(a, a.toUpperCase() + " beden"));
    take(/\b(xxs|xs|xl|xxl|xxxl|[2345]xl)\b/g, (m, a) => szAdd(a, a.toUpperCase() + " beden"));
    take(/\b(?:kiz|erkek)\s+cocu\w*|\bcocu[kg]\w*|\bbebek\w*/g, () => { Q.g = "cocuk"; });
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
  const Q_KATIKILI = { "takim elbise": "takim", "ic giyim": "icgiyim", "ic camasir": "icgiyim", "spor malzeme": "malzeme" };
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
  // Aramadaki fiyat, indirim ve beden şartları
  const qSart = (Q, x) => (!Q.max || x.eff <= Q.max) && (!Q.min || x.eff >= Q.min) && (Q.pct ? x.pct >= Q.pct : !Q.disc || x.pct > 0) &&
    (!Q.sz.length || (x.szt || []).some(v => { const k = szN(v.slice(2)); return Q.sz.some(s => s[0] === k); }));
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
    if (Q.g) et.push(WHO.find(w => w[0] === Q.g)[1]);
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
  function qGevset(F, Q, src, kapsamli, kb) {
    const base = src.filter(x => (!FCTX.cat || x.p === FCTX.cat) && (EVK.has(x.p) || kimeUyar(x, F.k)) && (F.k !== "cocuk" || !F.y.length || (x.age || []).some(a => F.y.includes(a))));
    const n = base.length, tx = new Array(n); for (let i = 0; i < n; i++) tx[i] = qText(base[i]);
    // Bit kümeleri: her kelime, şart ve bölüm için hangi ürünlerin uyduğu (binlerce olasılık hızla sayılır)
    const W = (n + 31) >>> 5, kur = f => { const b = new Uint32Array(W); for (let i = 0; i < n; i++) if (f(i)) b[i >>> 5] |= 1 << (i & 31); return b; };
    const pop = v => { v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; };
    const say = l => { let c = 0; for (let w = 0; w < W; w++) { let v = 0xFFFFFFFF; for (let j = 0; j < l.length; j++) { v &= l[j][w]; if (!v) break; } if (v) c += pop(v); } return c; };
    const TUM = kur(() => true), EVB = kur(i => EVK.has(base[i].p)), MODB = kur(i => !EVK.has(base[i].p));
    const MK = new Map(), maske = g => { let m = MK.get(g); if (!m) { m = kur(i => g.test(tx[i], base[i])); MK.set(g, m); } return m; };
    const KZ = {}, katM = k => KZ[k] || (KZ[k] = kur(i => base[i].p === k));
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
    const K = qGrupKur(qTokens(Q)); let gs = K.gs, kat = K.kat, r = coz(gs, kat, SART);
    if (r.c) return { Q, ev: r.ev, not: "" };   // kelimesi kelimesine bulundu
    const tirnak = (w, ham) => "\u201c" + esc(qGoster(w, ham, base)) + "\u201d";
    const kimde = F.k !== "all" && !r.ev ? GENDER_LABEL[F.k].toLocaleLowerCase("tr-TR") + " ürünlerinde " : "";
    const bos = m => { for (let w = 0; w < W; w++) if (m[w]) return false; return true; };
    // 1-2) hiç geçmeyen kelime: kısa kelime kelime başından; değilse yazım düzeltmesi; o da olmazsa bırakılır
    const duz = [], yok = [];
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
    return { k: Q.g || (WHO.some(w => w[0] === P.k) ? P.k : gender), y: fList(P.y).filter(v => AGES.some(a => a[0] === v)), u: FCTX.cat ? [FCTX.cat] : fList(P.u).filter(k => PMAP[k]), b: [...new Set(fList(P.b).map(t => t.replace(/^([acg]:\d{1,2})\.5$/, "$1,5")))], m: fList(P.m), r: fList(P.r).filter(v => /^[a-z]{2,10}$/.test(v)),
      i: [1, 30, 50, 60, 70].includes(+P.i) ? +P.i : 0, f: tutar(P.f), fa: tutar(P.fa), d: P.d === "1" ? 1 : 0, z: ["g", "h", "a", "d"].includes(P.z) ? P.z : "",
      s: (F_SORT.some(x => x[0] === P.s) && P.s) || Q.sort || "", q: q, n: parseInt(P.n, 10) || 0, t: /^[a-z0-9-]{1,24}$/.test(P.t || "") ? P.t : "" };
  }
  function findsLink(F, over) {
    const o = Object.assign({}, F, over), q = [], Q = qParse(o.q);
    if (o.k && o.k !== gender && !Q.g) q.push("k=" + o.k);   // aramadan çıkan cinsiyet ve sıralama adrese yazılmaz: arama değişince onlar da değişir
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
  // Kimin için: ürün o cinsiyete uyuyor mu (katalogda cinsiyeti yazılmamış ürün herkese uyar)
  const kimeUyar = (x, k) => k === "all" || (x.kat && !(x.g || []).length) || (x.g || []).includes(k);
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
  const zAd = z => z === "g" ? "Son 24 saat" : z === "h" ? "Bu hafta düşenler" : z === "a" ? "Bu ay düşenler" : z === "d" ? "Dip fiyat" : "";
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
      FCTX.dizin = true; FCTX.metin = qParse(F.q).words.length > 0; FCTX.gerek = Infinity;
      l = fApply(F);
      if (dipL && FCTX.yukleniyor) { l = dipL; FCTX.yukleniyor = false; dipBitti = true; }   // akışın sonu: katalog gelene kadar dip listesi kalır
    }
    const E = F.q ? FCTX.qe || { Q: qParse(F.q), not: "" } : null, Q = E ? E.Q : qParse("");
    const sir = F.s || (E && E.Q.sort) || "";   // arama gevşetilip fiyat şartı kalktıysa en ucuzlar önce
    if (!sir) l = FCTX.dizin && !dipBitti ? onerilen(l, F) : recoSakli(l, F);
    if (!sir && F.q) l = qSirala(l, Q);                    // aramada adında geçen ve aranan kategorideki ürün öne
    if (sir === "ucuz") l = l.slice().sort((a, b) => a.eff - b.eff || b.pct - a.pct);
    if (sir === "pahali") l = l.slice().sort((a, b) => b.eff - a.eff || b.pct - a.pct);
    if (sir === "indirim") l = l.slice().sort((a, b) => b.pct - a.pct || a.eff - b.eff);
    if (sir === "yeni") l = l.slice().sort((a, b) => dusAn(b) - dusAn(a) || b.pct - a.pct);
    const qNot = E && E.not && !FCTX.yukleniyor ? '<p class="qnot" role="status">' + E.not + (/bulamadık|Hepsi birden/.test(E.not) ? ' <button class="qnot-ai" data-aigonder="' + esc(F.q) + '">' + I.spark + "Dipbu AI'a sor</button>" : "") + "</p>" : "";
    const qSaw = Q.et.length ? '<div class="qsaw"><span class="qsaw-l">Aramanı şöyle anladım</span>' + Q.et.filter(e => !(Q.sort && sir !== Q.sort && e.indexOf("Önce ") === 0)).map(e => '<span class="qsaw-c">' + esc(e) + "</span>").join("") +   // sıralama elle değiştirildiyse aramadaki yazılmaz
      (Q.words.length ? '<span class="qsaw-w">' + Q.words.map(w => "\u201c" + esc(w) + "\u201d").join(" ") + " araması</span>" : "") + "</div>" : "";
    // Aranan şey bir mağazanın adıysa mağaza sayfasına kısa yol
    const qMag = F.q && (FCTX.base === "#/" || FCTX.base === "#/ev") ? Object.keys(BRANDS).find(k => katTotal(k) > 0 && Q.words.length && norm(BRANDS[k].name).split(/[^a-z0-9]+/).filter(w => w.length > 2).every(w => Q.words.includes(w))) : "";
    const qKopru = qMag ? '<div class="more-row"><a class="btn line block" href="#/marka/' + qMag + '">' + esc(BRANDS[qMag].name) + " mağazasının sayfasına git" + I.chev + "</a></div>" : "";
    const sayi = l.length, shown = Math.min(sayi, gerek);
    const daha = akis && !FCTX.dizin ? true : sayi > shown;   // akışın sonunda katalog devam eder
    const html =
      listeAltTur(F) + listeCubuk(F) + listeUygulanan(F) + qNot + qSaw +
      (FCTX.yukleniyor ? '<p class="lsay">Ürünler yükleniyor…</p><div class="pgrid">' + ISK_KART.repeat(6) + "</div>" : sayi
        ? (akis ? '<p class="lsay">Dipbu\'nun ölçtüğü en iyi indirimler önce</p>' : '<p class="lsay"><b>' + sayi.toLocaleString("tr-TR") + "</b> ürün" + (F.b.length || Q.sz.length ? ", " + (Q.sz.length && !F.b.length ? "aradığın" : "seçtiğin") + " beden stokta" : "") + "</p>") +
          '<div class="pgrid">' + l.slice(0, shown).map(x => { const t = katCoz(x); return t ? findCard(t, F.b) : t === null ? ISK_KART : ""; }).join("") + "</div>" +
          (l.slice(shown, shown + 24).forEach(x => { if (x.hafif) katCoz(x); }), "") +   // sonraki sayfanın dosyaları önden istenir
          (dipBitti ? '<p class="lsay">Diğer ürünler yükleniyor…</p>' : daha ? '<div class="more-row"><button class="btn line block" data-more="' + (shown + 60) + '">Daha fazla göster' + (akis && !FCTX.dizin ? "" : " (" + (sayi - shown).toLocaleString("tr-TR") + " ürün daha)") + "</button></div>" : "") +
          qKopru +
          '<p class="note">Fiyat ve stok mağazada değişebilir; geçerli olan mağazanın kendi sayfasıdır. Ürünü mağaza satar ve gönderir. <a href="#/hakkinda">İndirimi nasıl ölçüyoruz?</a></p>'
        : F.d && !FCTX.store && !FCTX.br && kapsamEv(F) && !F.q ? empty("", "Ev ürünlerinde henüz ölçülmüş düşüş yok", "Ev ürünlerinin fiyatlarını " + EV_IZLEME + " beri ölçüyoruz. Bir ürünün fiyatının düştüğünü kendi ölçümümüzde gördüğümüzde burada listelenir.", findsLink(F, { d: 0, n: 0 }), "Bütün ev ürünleri") + qKopru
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
    const n24 = FCTX.yukleniyor ? 0 : sayM(fApply(F, "z"), son24), nD = FCTX.yukleniyor ? 0 : sayM(fApply(F, "d"), x => x.ger);
    const tekKat = FCTX.cat || (F.u.length === 1 ? F.u[0] : "");
    const tur = tekKat && altListe(Object.assign({}, F, { u: [tekKat] }));
    return '<div class="lbar" role="toolbar" aria-label="Sırala ve süz">' +
      '<button class="lb' + (F.s ? " on" : "") + '" data-fsrt aria-haspopup="dialog">' + I_SORT + esc(F.s ? sAd : "Sırala") + "</button>" +
      '<button class="lb' + (nF ? " on" : "") + '" data-fopen="" aria-haspopup="dialog">' + I_FILTER + "Filtrele" + (nF ? " <b>" + nF + "</b>" : "") + "</button>" +
      tg("z", "g", "Son 24 saat", n24, F.z === "g") + tg("d", 1, "Dipbu onaylı", nD, !!F.d, !FCTX.store && !FCTX.br && kapsamEv(F)) +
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
      return '<a class="lt' + (on ? " on" : "") + '" href="' + (ev ? "#/" + (w[0] !== gender ? "?k=" + w[0] : "") : findsLink(F, { k: w[0], y: [], n: 0 })) + '" data-gtab="' + w[0] + '"' + (on ? ' aria-current="page"' : "") + ">" + w[1] + "</a>"; }).join("") +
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
  const sheetIcin = (F, fn) => { const e = FCTX.sheetDizin; FCTX.sheetDizin = !qParse(F.q).words.length || (!!suzRows() && adlarDurum() === true); try { return fn(); } finally { FCTX.sheetDizin = e; } };
  const sheetBekliyor = F => suzRows() === null || (!!qParse(F.q).words.length && !!suzRows() && adlarDurum() === null);
  function fSheetBody(F) {
    if (sheetBekliyor(F)) return '<p class="fs-wait">Seçenekler yükleniyor…</p>';
    return sheetIcin(F, () => fGovde(F));
  }
  const satirS = (v, ad, deger) => '<button class="fsr" data-fview="' + v + '"><span class="fsr-l">' + ad + '</span><span class="fsr-v' + (deger ? " on" : "") + '">' + esc(deger || "Tümü") + "</span>" + I.chev + "</button>";
  const anahtarS = (k, v, ad, alt, n, on) => '<button class="fsr tog' + (on ? " on" : "") + '" data-f="' + k + '" data-v="' + v + '" role="switch" aria-checked="' + on + '"' + (!n && !on ? " disabled" : "") + '><span class="fsr-l">' + ad + "<small>" + alt + '</small></span><span class="n">' + n.toLocaleString("tr-TR") + '</span><i class="sw" aria-hidden="true"></i></button>';
  const secS = (k, v, ad, n, on, tur) => '<button class="fo2 ' + (tur || "chk") + (on ? " on" : "") + '" data-f="' + k + '" data-v="' + esc(v) + '" role="' + (tur === "rad" ? "radio" : "checkbox") + '" aria-checked="' + on + '"' + (!n && !on ? " disabled" : "") + ">" +
    (tur === "rad" ? "" : '<i class="cb" aria-hidden="true"></i>') + '<span class="fo2-l">' + esc(ad) + "</span>" + (n != null ? '<span class="n">' + n.toLocaleString("tr-TR") + "</span>" : "") + (tur === "rad" ? '<i class="rb" aria-hidden="true"></i>' : "") + "</button>";
  // Bedenler: önce herkesin tanıdığı bedenler (XS–3XL, 34–56); mağazaya özgü kodlar "Diğer bedenler"de
  const anaBeden = v => SZ_ORDER.includes(v) || /^\d{2}(\.5|,5)?$/.test(v) || /^\d{2}[-\/]\d{2}$/.test(v);
  function fGovde(F) {
    const v = FV.v;
    if (v === "k") {
      const l = fApply(F, "k"), cY = F.k === "cocuk" ? cntM(fApply(F, "y"), x => x.age || []) : {};
      return '<div class="fs-list">' + WHO.map(w => secS("k", w[0], w[1], sayM(l, x => kimeUyar(x, w[0])), F.k === w[0], "rad")).join("") + "</div>" +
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
      const kisi = KISILER.length && !ev ? '<h3 class="fs-h">Kayıtlı bedenler</h3><div class="fs-kisi">' + KISILER.map(k => { const b = kisiBedenler(k); return '<button class="kisi-b" data-fkisi="' + esc(k.id) + '"><b>' + esc(k.ad) + "</b><span>" + esc(b.map(t => t.slice(2)).join(", ") || "beden yok") + "</span></button>"; }).join("") + "</div>" : "";
      const govde = (ev ? "" : (gosterG ? grup("g", "Giyim bedeni") : "") + (gosterA ? grup("a", "Ayakkabı numarası") : "") + (gosterC ? grup("c", "Çocuk bedeni") : "")) + grup("e", ev ? "" : "Ölçü");   // ev bölümünde başlık zaten "Ölçü"
      if (ev) return (govde || '<p class="fs-wait">Bu seçimde ölçü bilgisi olan ürün yok.</p>') + '<p class="fs-not">Yalnızca seçtiğin ölçüsü stokta görünen ürünler kalır.</p>';
      return kisi + (govde || '<p class="fs-wait">Bu seçimde beden bilgisi olan ürün yok.</p>') +
        '<p class="fs-not">Yalnızca seçtiğin bedeni stokta görünen ürünler kalır. ' + (KISILER.length ? "" : '<a href="#/kisi/yeni">Bedenlerini kaydet</a>, bir dokunuşla seç.') + "</p>";
    }
    if (v === "m") {
      const c = cntM(fApply(F, "m"), x => [x.b]), hepsi = Object.keys(c).concat(F.m.filter(k => !c[k]));
      const abc = hepsi.slice().sort((a, b) => a.localeCompare(b, "tr")), pop = hepsi.slice().sort((a, b) => (c[b] || 0) - (c[a] || 0)).slice(0, 8);
      const satir = k => secS("m", k, k, c[k] || 0, F.m.includes(k));
      return '<label class="search-field fq">' + I.search + '<span class="sr">Marka ara</span><input type="search" data-fq placeholder="Marka ara (' + hepsi.length + ' marka)" autocomplete="off"></label>' +
        (F.m.length ? '<div class="fs-list fq-sec"><h3 class="fs-h">Seçili</h3>' + F.m.map(satir).join("") + "</div>" : "") +
        (hepsi.length > 14 ? '<div class="fs-list fq-sec"><h3 class="fs-h">En çok ürünü olanlar</h3>' + pop.map(satir).join("") + "</div>" : "") +
        '<div class="fs-list fq-tum"><h3 class="fs-h">' + (hepsi.length > 14 ? "Bütün markalar (A–Z)" : "Markalar") + "</h3>" + abc.map(satir).join("") + '<p class="fs-wait fq-yok" hidden>Bu adla marka yok.</p></div>';
    }
    if (v === "f") {
      const l = fApply(F, "f");
      return '<div class="fs-list">' + F_FIYAT.map(([a, b]) => secS("fp", a + "-" + b, fiyatAd(a, b), sayM(l, x => (!a || x.eff >= a) && (!b || x.eff <= b)), (F.fa || 0) === a && (F.f || 0) === b, "rad")).join("") + "</div>" +
        '<h3 class="fs-h">Kendi aralığın</h3><div class="fs-aralik"><label><span>En az</span><input inputmode="numeric" pattern="[0-9]*" data-fprice="fa" value="' + (F.fa || "") + '" placeholder="0"></label><span class="tire">–</span>' +
        '<label><span>En çok</span><input inputmode="numeric" pattern="[0-9]*" data-fprice="f" value="' + (F.f || "") + '" placeholder="Sınır yok"></label><span class="tl">TL</span></div>' +
        '<p class="fs-not">Ödeyeceğin tutar: mağaza sepette indirim yapıyorsa sepet fiyatı.</p>';
    }
    if (v === "i") {
      const l = fApply(F, "i");
      return '<div class="fs-list">' + [1, 30, 50, 70].map(i => secS("i", i, indirimAd(i), sayM(l, x => discOK(x, i)), F.i === i, "rad")).join("") + "</div>" +
        '<p class="fs-not">İndirim, Dipbu\'nun ölçtüğü üründe kendi ölçümümüze göre; diğerlerinde mağazanın yazdığı eski fiyata göre hesaplanır.</p>';
    }
    if (v === "r") {
      const P = renkPalet(), c0 = cntM(fApply(F, "r"), x => { const m2 = x.rk || 0, o = []; if (m2) for (let i = 0; i < P.length; i++) if (m2 & (1 << i)) o.push(i); return o; });
      return '<div class="rnk">' + P.map((e, i) => { const n = c0[i] || 0, on = F.r.includes(e[0]); return n || on ? '<button class="rnb' + (on ? " on" : "") + '" data-f="r" data-v="' + e[0] + '" aria-pressed="' + on + '"><i class="rd' + (e[2] ? "" : " cok") + '"' + (e[2] ? ' style="background:' + esc(e[2]) + '"' : "") + '></i><span>' + esc(e[1]) + '</span><span class="n">' + n.toLocaleString("tr-TR") + "</span></button>" : ""; }).join("") + "</div>";
    }
    // Ana sayfa: başlıklar ve iki tek dokunuşluk süzgeç
    const l24 = fApply(F, "z"), lD = fApply(F, "d");
    const tekKat = FCTX.cat || (F.u.length === 1 ? F.u[0] : ""), tur = tekKat && altListe(Object.assign({}, F, { u: [tekKat] }));
    return '<div class="fs-list">' +
      anahtarS("z", "g", "Son 24 saat", "Dipbu onaylı, son 24 saatte düşenler", sayM(l24, son24), F.z === "g") +
      anahtarS("d", 1, "Dipbu onaylı", "Düşüşünü kendi ölçümümüzde gördüklerimiz", sayM(lD, x => x.ger), !!F.d) +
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
    const sh = document.querySelector("#sheet .sheet"); sh.classList.add("filters"); if (tek) sh.classList.add("tek");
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
      F_SORT.map(x => '<button class="fo2 rad' + (F.s === x[0] ? " on" : "") + '" data-fsort="' + x[0] + '" role="radio" aria-checked="' + (F.s === x[0]) + '"><span class="fo2-l">' + x[1] + (x[2] ? "<small>" + x[2] + "</small>" : "") + '</span><i class="rb" aria-hidden="true"></i></button>').join("") + "</div></div>");
    document.querySelector("#sheet .sheet").classList.add("filters", "tek");
  }
  /* ===== Ürün detayı: beden seçilir, Dipbu sepetine eklenir; mağazadaki sayfa isteyen için ikincil bağlantıdır ===== */
  const itemSz = {};   // ürün detayında seçilen beden (ürün kimliğine göre, oturum boyunca)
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
      "</div>" + (x.u.includes("#renk-") ? "<small>Mağaza bu modelin bütün renkleri için tek sayfa kullanıyor; sayfa başka renkte açılırsa rengi orada seç.</small>" : "") + "</div>";
  }
  // Renk seçilince o ürünün küçük kopyası saklanır: sayfası katalog dosyası gelmeden de açılabilsin
  // Renk değişimi geçmişe EKLENMEZ: geri tuşu bir önceki renge değil, ürüne gelinen sayfaya döner
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-rn]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation();
    if (RN[a.dataset.rn] && RN[a.dataset.rn].kat) katNot(RN[a.dataset.rn], true);
    if (!a.classList.contains("on")) { renkGecis = true; goReplace(a.getAttribute("href")); }
  }, true);
  function scrItem(id, params) {
    findsRaw(); let x = FBYID[id] || KBYID[id] || null;
    // Paylaşılan katalog ürünü: mağazanın o kategorideki dosyaları istenir, gelince sayfa kendini tazeler
    if (!x && params && BRANDS[params.mz] && PMAP[params.kt]) {
      const bekle = { noTab: true, html: appbarBack("Ürün", "#/") + '<p class="count" style="padding-top:18px">Ürün yükleniyor…</p>' };
      if (!window.KATINDEX) { katIndex(); if (KS.index !== "bad") return bekle; }
      else if (katNeed(params.mz, params.kt, 0)) x = KBYID[id] || null;
      else if (katYukleniyor(params.mz, params.kt)) return bekle;
    }
    if (!x && RN[id] && RN[id].kat) katNot(RN[id], true);   // renk seçiminden (ya da geri/ileri ile) gelindi
    if (!x) { const su = Object.keys(katSnap).find(u => pidOf(u) === id); if (su) { x = katCanli(su); if (!x && katBekliyor(su)) return { noTab: true, html: appbarBack("Ürün", "#/") + '<p class="count" style="padding-top:18px">Ürün yükleniyor…</p>' }; } }
    if (x && seenP[0] !== x.u) { seenP = [x.u].concat(seenP.filter(u => u !== x.u)).slice(0, 24); save("ir-seenp", seenP); tasteAdd(x, 1); }
    if (!x) return { tab: "dipbu", html: appbarBack("Ürün", "#/dipbu") + empty("", "Bu ürün artık listede yok", "İndirimi bitmiş ya da stoğu tükenmiş olabilir. Liste günde 4 kez mağazaların ürün listelerinden yeniden okunur.", "#/dipbu", "İndirimli ürünlere dön") };
    loadDetail(x.s);
    const D = Object.assign({}, detailOf(x) || {}), st = D.st || {};
    // Katalog ürününün (dip listesinde olmayan) diğer fotoğrafları renk dosyasından gelir
    if (!D.im && IMG_OK[x.s]) { const rv = renkVaryant(x), bu = rv && rv.find(e => e.u === x.u); if (bu && bu.ims.length > 1) D.im = bu.ims; }
    // Açıklama, kumaş ve fotoğraflar kataloğun ek dosyasından (dip listesindeki ürünün kendi detayı yoksa)
    if (!D.d || !D.f || !D.im) { const E = ekBul(x); if (E) { if (!D.d && E.d) D.d = E.d; if (!D.f && E.f) D.f = E.f; if (!D.im && E.im) D.im = E.im; } }
    const b = BRANDS[x.s], sizes = x.sz && x.sz.length ? sortSizes(x.sz) : [];
    /* Kullanıcının kendi bedeni stoktaysa önceden seçili gelir: kartta "L" yazarken sepete M eklenmesi
       karışıklığının kaynağı, seçimin boş başlayıp listedeki ilk bedene dokunulmasıydı. */
    let sel = sizes.length === 1 ? sizes[0] : (itemSz[id] || benimBeden(x) || ""); if (sel && !sizes.includes(sel)) sel = "";
    const inCart = cart.some(c => c.u === x.u && (c.sz || "") === sel), need = sizes.length && !sel;
    const seen = (window.PRODUCT_SEEN || {})[x.s], seenTxt = seen ? fDay(parseDay(seen.slice(0, 10))) + " " + seen.slice(11, 16) : fLong(parseDay(x.seen));
    const genTxt = (x.g || []).length >= 3 ? "Herkes" : (x.g || []).map(g => GENDER_LABEL[g]).join(", ");
    /* Kargo birleştirme: her mağaza ayrı kargo gönderir. Sepette başka mağaza varken bu açıkça söylenir ve
       sepetteki mağazalarda aynı türden ürün varsa gösterilir (tek kargoda gelsin). */
    const sm = cartStores(), adM = [...sm].filter(k => BRANDS[k]).map(k => BRANDS[k].name);
    const kargoNot = !sm.size || cart.some(c => c.u === x.u) ? "" : sm.has(x.s)
      ? '<p class="it-ship ok">Sepetinde ' + esc(BRANDS[x.s].name) + " ürünü var; bu ürün onunla aynı kargoda gelir.</p>"
      : '<p class="it-ship">Sepetindeki ürünler ' + esc(adM.join(", ")) + " mağazasından. Bu ürün " + esc(BRANDS[x.s].name) + " tarafından ayrı kargoyla gönderilir.</p>";
    const simSepet = sm.size && !sm.has(x.s) ? findsRaw().filter(y => y !== x && sm.has(y.s) && y.p === x.p && (y.g || []).some(g => (x.g || []).includes(g))).slice(0, 10) : [];
    const sim = mixBy(findsRaw().filter(y => y !== x && y.u !== x.u && !(x.md && y.md === x.md && y.s === x.s) && y.p === x.p && (y.g || []).some(g => (x.g || []).includes(g))), 10);   // aynı modelin başka rengi "benzer" değildir
    const cartBtn = '<a class="icon-btn cart-btn" href="#/sepet" aria-label="Sepetim' + (cart.length ? ", " + cart.length + " ürün" : "") + '">' + I.bag + (cart.length ? '<i class="cart-n">' + cart.length + "</i>" : "") + "</a>";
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
          ? '<p class="it-price"><s>' + tlx(x.ref || x.old) + '</s> <span class="pl">' + tlx(x.now) + '</span></p><p class="pbk it-bk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></p>"
          : '<p class="it-price">' + ((x.ref || x.old) > x.eff ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + "<b>" + tlx(x.eff) + "</b></p>") +
        ((x.ref || x.old) > x.eff ? '<p class="it-save">' + (x.ger ? "Ölçtüğümüz önceki fiyattan " : "Mağazanın yazdığı eski fiyattan ") + tlx(Math.round(((x.ref || x.old) - x.eff) * 100) / 100) + " ucuz" + (x.eff < x.now ? "; “Sepette” tutarı mağazanın ürün sayfasında gösterdiği sepet fiyatıdır" : "") + ".</p>" : "") +
        renkBolum(x) + kargoNot + takipKutu(x) +
        (sizes.length
          ? '<div class="it-sz" id="it-sz"><h3>' + bAdX(x) + (sel ? ' <span>' + esc(sel) + "</span>" : "") + '</h3><div class="fopts">' +
              sizes.map(v => '<button class="fo sq' + (v === sel ? " on" : "") + (st[v] > 0 && st[v] <= 3 ? " low" : "") + '" data-item-sz="' + esc(v) + '" data-id="' + x.id + '" aria-pressed="' + (v === sel) + '">' + esc(v) + (st[v] > 0 && st[v] <= 3 ? '<i>son ' + st[v] + "</i>" : "") + "</button>").join("") +
              "</div>" + (sel && st[sel] > 0 ? '<p class="it-stock' + (st[sel] <= 3 ? " low" : "") + '">' + (st[sel] <= 3 ? "Bu " + (evMi(x) ? "ölçüden" : "bedenden") + " son " + st[sel] + " adet" : "Bu " + (evMi(x) ? "ölçüden" : "bedenden") + " mağazada " + st[sel].toLocaleString("tr-TR") + " adet görüldü") + ".</p>" : "") +
              "<small>Mağazanın ürün listesinde stokta görünen " + (evMi(x) ? "ölçüler. Mağazanın sitesinde başka ölçüler" : "bedenler. Mağazanın sitesinde başka bedenler") + " de olabilir.</small></div>"
          : (x.szYok === 1 ? '<div class="it-sz"><h3>Beden</h3><p class="it-szyok">Mağazanın ürün listesinde beden bilgisi yok. Bedeni mağazanın sayfasında seçersin.</p></div>'
            : x.szYok === 2 ? '<div class="it-sz"><h3>Beden <span>Tek ebat</span></h3></div>' : "") +
            (st[""] > 0 ? '<p class="it-stock' + (st[""] <= 3 ? " low" : "") + '">' + (st[""] <= 3 ? "Son " + st[""] + " adet" : "Mağazada " + st[""].toLocaleString("tr-TR") + " adet görüldü") + ".</p>" : "")) +
        (D.d ? '<div class="it-desc"><h3>Ürün açıklaması</h3><p>' + esc(D.d) + "</p><small>" + esc(b.name) + " açıklamasından kısa alıntı; tamamı mağazanın sayfasında.</small></div>" : "") +
        '<div class="info it-info">' +
          '<div class="info-row"><span class="k">Satıcı</span><span class="v"><a href="#/marka/' + x.s + '">' + esc(b.name) + "</a></span></div>" +
          '<div class="info-row"><span class="k">Kategori</span><span class="v">' + esc(PMAP[x.p].name) + (genTxt ? ", " + esc(genTxt) : "") + "</span></div>" +
          (D.f ? '<div class="info-row"><span class="k">Kumaş / materyal</span><span class="v">' + esc(D.f) + "</span></div>" : "") +
          (D.o ? '<div class="info-row"><span class="k">Üretim yeri</span><span class="v">' + esc(D.o) + "</span></div>" : "") +
          '<div class="info-row"><span class="k">Son kontrol</span><span class="v">' + seenTxt + "</span></div>" +
        "</div>" +
        '<button class="it-out it-share" data-item-share="' + x.id + '">' + I.share + "Paylaş</button>" +
        '<p class="note it-note">Ürünü mağaza satar ve gönderir, ödeme mağazanın sitesinde yapılır. Fiyat ve stok mağazada değişebilir.</p>' +
      "</div></article>" +
      (simSepet.length ? '<section class="section" style="margin-top:28px">' + secHead("Sepetindeki mağazalarda benzerleri", "Aynı kargoda gelir", "", "") + '<div class="rail">' + simSepet.map(y => findCard(y)).join("") + "</div></section>" : "") +
      (sim.length ? '<section class="section" style="margin-top:28px">' + secHead("Benzer ürünler", PMAP[x.p].name + ", en yüksek indirim önce", "#/urun/" + x.p, "Tümü") + '<div class="rail">' + sim.map(y => findCard(y)).join("") + "</div></section>" : "") +
      /* Alt çubuk: asıl iş mağazanın sayfasına gitmek (ödeme orada yapılır, bütün bedenler orada görünür);
         Dipbu sepeti birkaç ürünü toplayıp mağaza mağaza açmak isteyen için ikinci seçenektir. */
      '<div class="actionbar"><div class="actionbar-in it-bar"><div class="it-barp"><small>' + (x.eff < x.now ? "Sepette" : x.pct > 0 ? "%" + x.pct + " indirimli" : "Fiyat") + "</small><b>" + tlx(x.eff) + "</b></div>" +
        (inCart
          ? '<a class="btn line it-sep" href="#/sepet">' + I.check + "Sepette</a>"
          : '<button class="btn line it-sep" data-item-add="' + x.id + '">' + (need ? bAdX(x) + " seç" : "Sepete ekle") + "</button>") +
        '<a class="btn accent it-git" ' + storeAttrs(x) + ">Mağazaya git" + I.ext + "</a>" +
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
    share(x.b + " " + x.n, x.b + " " + x.n + ": " + tlx(x.eff) + " (%" + x.pct + " indirim) · Dipbu'da buldum", pageUrl(itemHref(x)));
  }
  /* ===== Dipbu sepeti: ürünler mağazalarına göre gruplanır, ödeme her mağazanın kendi sitesinde yapılır ===== */
  const cartSave = () => save("ir-cart", cart);
  function cartRows() {      // sepetteki her satır güncel veriyle eşleştirilir; ürün ya da beden artık stokta görünmüyorsa ok=false
    const by = {}; findsRaw().forEach(x => { by[x.u] = x; });
    Object.keys(KBYID).forEach(id => { const x = KBYID[id]; if (!by[x.u]) by[x.u] = x; });
    return cart.map(c => {
      let x = by[c.u] || katCanli(c.u), yok = false;
      if (!x) { x = katSnapRow(c.u); yok = !!x && !katBekliyor(c.u); }   // katalog yüklendi ve ürün yoksa: stokta değil
      const csz = yerTutucu(c.sz) ? "" : c.sz;
      return { c, x, ok: !!x && !yok && (csz ? (x.sz || []).includes(csz) : !(x.sz && x.sz.length)) };
    });
  }
  const cartStores = () => { if (!cart.length) return new Set(); const by = {}; (FINDS || []).forEach(x => { by[x.u] = x; }); return new Set(cart.map(c => by[c.u] || Object.values(KBYID).find(x => x.u === c.u) || katSnap[c.u]).filter(Boolean).map(x => x.s)); };
  function cartPut(u, sz) {
    sz = sz || "";
    const kx = Object.values(KBYID).find(x => x.u === u); if (kx) katNot(kx);
    { const cx = kx || (FINDS || []).find(x => x.u === u); if (cx) { tasteAdd(cx, 5); if (sz) tasteSize(szGroup(cx) + ":" + szYaz(sz)); } }
    if (!cart.some(c => c.u === u && (c.sz || "") === sz)) { cart.push(sz ? { u, sz } : { u }); cartSave(); track("add_to_cart", { product: u }); }
  }
  function cartSheet(x) {    // beden seçimi: yalnızca mağazada stokta görülen bedenler
    openSheet('<h2 id="sheet-t">' + bAdX(x) + ' seç</h2><p>' + esc(x.b) + ", " + esc(x.n) + '</p><div class="fopts">' +
      sortSizes(x.sz).map(v => '<button class="fo sq' + (cart.some(c => c.u === x.u && c.sz === v) ? " on" : "") + (v === benimBeden(x) ? " benim" : "") + '" data-cart-put="' + esc(x.u) + '" data-sz="' + esc(v) + '">' + esc(v) + "</button>").join("") +
      '</div><small>' + (benimBeden(x) ? "Senin bedenin <b>" + esc(benimBeden(x)) + "</b> işaretli. " : "") +
      'Mağazanın ürün listesinde stokta görünen ' + (evMi(x) ? "ölçüler. Mağazanın sitesinde başka ölçüler" : "bedenler. Mağazanın sitesinde başka bedenler") + ' de olabilir.</small><button class="btn block ghost" data-close-sheet>Vazgeç</button>');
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
     not: mağazanın kendi koşulu, src: okunduğu sayfa.
     Mağaza sayfasında yazmayan alan boş bırakılır; tahmin yazılmaz. Kuralı sayfasında açık yazmayan mağaza tabloya girmez. */
  const KARGO = {
    gap:        { fee: 99.99, free: 3500, at: "14.12.2026", src: "gap.com.tr/teslimat-ucretleri" },
    columbia:   { all: 1, at: "15.12.2026", src: "columbia.com.tr/sss-teslimat" },
    puma:       { all: 1, at: "15.12.2026", src: "tr.puma.com/sikca-sorulan-sorular.html" },
    hotic:      { all: 1, at: "15.12.2026", src: "hotic.com.tr/sss" },
    koton:      { fee: 79.99, free: 3000, at: "15.12.2026", src: "koton.com/sss" },
    dagi:       { fee: 49.99, free: 1500, at: "15.12.2026", src: "dagi.com.tr/pages/teslimat-ve-kargo" },
    sporthink:  { fee: 99.99, free: 4999, ust: 1, at: "15.12.2026", src: "sporthink.com.tr/sikca-sorulan-sorular" },
    ms:         { fee: 99.99, free: 3500, ust: 1, at: "15.12.2026", src: "marksandspencer.com.tr/gonderi-yontemleri-ve-ucretleri" },
    hatemoglu:  { fee: 0, free: 1500, at: "15.12.2026", src: "hatemoglu.com" },
    saatsaat:   { fee: 0, free: 1000, ust: 1, at: "15.12.2026", src: "saatvesaat.com.tr/kargo-iade" },
    ayakkabidunyasi: { fee: 0, free: 2000, at: "15.12.2026", src: "ayakkabidunyasi.com.tr/t/sss",
      not: "Hepsijet veya Sendeo ile gönderimde geçerli; mağaza UPS ve Yurtiçi Kargo için 50 TL alıyor." }
  };
  // Sepette mağaza başına kargo: yalnızca mağazanın kendi yazdığı bilgiyle
  // Döner: { kargo: kargo satırının sağı, toplam: ödenecek toplam, bar: ücretsiz kargo şeridi, src: kaynak }
  function shipInfo(s, sum) {
    const k = KARGO[s], r2 = v => Math.round(v * 100) / 100;
    if (!k) return { kargo: "Ödeme sayfasında görünür", toplam: tlx(sum) + " + kargo", bar: "", src: "" };
    const src = '<p class="cship-src">Kargo bilgisi: ' + esc(k.src) + ", " + k.at + ". Kesin tutarı mağazanın ödeme sayfası gösterir.</p>";
    const link = '<a class="cfree" href="#/marka/' + esc(s) + '?s=ucuz">';   // uygulama içinde açılır (pageUrl değil)
    const not = k.not ? " " + esc(k.not) : "";
    if (k.camp) return { kargo: "Mağaza duyurusuna bağlı", toplam: tlx(sum) + " + kargo", bar: '<p class="cfree">' + esc(k.camp) + "</p>", src: src };
    if (k.all) return { kargo: "Ücretsiz", toplam: tlx(sum), bar: '<p class="cfree ok">Kargo bedava — ' + esc(BRANDS[s].name) + " hiçbir siparişte kargo ücreti almıyor.</p>", src: src };
    if (k.free && (k.ust ? sum > k.free : sum >= k.free)) return { kargo: k.not ? "Ücretsiz (koşullu)" : "Ücretsiz", toplam: tlx(sum),
      bar: '<p class="cfree ok">Kargo bedava — ' + tlx(k.free) + (k.ust ? " üzeri" : " ve üzeri") + " alışverişte kargo alınmıyor." + not + "</p>", src: src };
    if (k.free) {
      const kalan = r2(k.free - sum);
      const t = k.ust ? (kalan > 0 ? "Kargo bedava sınırına <b>" + tlx(kalan) + "</b> kaldı" : "Biraz daha ekle, kargo bedava")
                      : "<b>" + tlx(kalan) + "</b> daha ekle, kargo bedava";
      return { kargo: k.fee ? tlx(k.fee) : "Ödeme sayfasında görünür",
        toplam: k.fee ? tlx(r2(sum + k.fee)) : tlx(sum) + " + kargo",
        bar: link + '<span class="cfree-t">' + t + "</span><span class=\"cfree-b\">" + esc(BRANDS[s].name) + " ürünlerine bak" + I.chev + "</span></a>" +
          (k.not ? '<p class="cship-src">' + esc(k.not) + "</p>" : ""), src: src };
    }
    if (k.fee) return { kargo: tlx(k.fee), toplam: tlx(r2(sum + k.fee)), bar: "", src: src };
    return { kargo: "Ödeme sayfasında görünür", toplam: tlx(sum) + " + kargo", bar: "", src: src };
  }
  function scrCart() {
    const rows = cartRows(), groups = {};
    rows.forEach(r => { const s = r.x ? r.x.s : "_"; (groups[s] = groups[s] || []).push(r); });
    const keys = Object.keys(groups).filter(k => k !== "_").sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const gone = groups._ || [];
    const head = '<header class="appbar"><div class="appbar-in"><h1>Sepetim</h1>' + profBtn() + "</div></header>";
    if (!cart.length) return { tab: "sepet", html: head + empty("", "Sepetin boş", "Ürünün sayfasında bedenini seçip sepete ekle. Ürünler mağazalarına göre gruplanır, ödemeyi her mağazanın kendi sitesinde yaparsın.", "#/", "Ürünlere göz at") };
    const row = r => '<div class="crow' + (r.ok ? "" : " off") + '">' +
      (r.x ? '<a class="cimg" href="' + itemHref(r.x) + '" aria-label="Ürün detayını aç">' + (r.x.img ? '<img src="' + esc(r.x.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</a>" : '<span class="cimg"></span>') +
      '<span class="cbody"><b>' + esc(r.x ? r.x.n : "Bu ürün artık listede yok") + "</b>" +
      (r.x ? '<span class="cmeta">' + (r.c.sz && !yerTutucu(r.c.sz) ? "Beden " + esc(r.c.sz) : r.x.szYok === 1 ? "Bedeni mağazada seçersin" : r.x.szYok === 2 ? "Tek ebat" : "") + (r.ok ? "" : ' <em>Stokta görünmüyor</em>') + "</span>" +
        '<span class="cprice">' + (r.x.eff < r.x.now ? "Sepette " : "") + tlx(r.x.eff) + "</span>" : "") + "</span>" +
      '<button class="clear-btn" data-cart-del="' + esc(r.c.u) + '" data-sz="' + esc(r.c.sz || "") + '" aria-label="Sepetten çıkar">' + I.x + "</button></div>";
    const nOk = rows.filter(r => r.ok).length;
    return { tab: "sepet", html: head +
      '<div class="hello"><p>' + nOk + " ürün, " + keys.filter(k => groups[k].some(r => r.ok)).length + " mağaza. Ödemeyi her mağazanın kendi sitesinde yaparsın; satıcı mağazadır, Dipbu para almaz.</p></div>" +
      keys.map(s => {
        const g = groups[s], okRows = g.filter(r => r.ok), sum = okRows.reduce((t, r) => t + r.x.eff, 0), link = cartLink(s, okRows);
        const sm = Math.round(sum * 100) / 100, si = okRows.length ? shipInfo(s, sm) : null;
        return '<section class="cgroup"><h3><a class="cstore" href="#/marka/' + esc(s) + '">' + logoOpen(s, " sm") + "</span>" + esc(BRANDS[s].name) + I.chev + '</a><span class="n">' + g.length + " ürün</span></h3>" + g.map(row).join("") +
          (okRows.length ? si.bar +
            (katTotal(s) ? '<a class="btn block cadd" href="#/marka/' + esc(s) + '?s=ucuz">' + esc(BRANDS[s].name) + " ürünlerinden ekle</a>" : "") +
            '<div class="csum"><span>Ara toplam</span><span>' + tlx(sm) + "</span></div>" +
            '<div class="csum"><span>Kargo</span><span>' + si.kargo + "</span></div>" +
            '<div class="csum tot"><span>Ödenecek toplam</span><b>' + si.toplam + "</b></div>" + si.src +
            (link ? (NATIVE && NP.StoreCart
                ? '<button class="btn accent block" data-cart-shop="' + s + '">' + esc(BRANDS[s].name) + " ödeme sayfasına geç</button>"
                : '<a class="btn accent block" href="' + esc(link) + '" target="_blank" rel="noopener" data-out="' + s + '" data-ck="sepet">' + esc(BRANDS[s].name) + " ödeme sayfasına geç" + I.ext + "</a>") +
                '<p class="cnote">Ürünler mağazanın sepetine eklenmiş olarak, üye olmadan ödeme sayfası açılır.</p>'
              : AUTO(s) ? '<button class="btn accent block" data-cart-auto="' + s + '">' + esc(BRANDS[s].name) + " sepetini hazırla</button>" +
                '<p class="cnote">Mağazanın kendi sitesi uygulamanın içinde açılır; ürünler sepetine eklenir ve ödeme adımına geçilir. ' + (addrOk(addr) ? "Kayıtlı bilgilerin forma yazılır. " : "İlk seferde bilgilerini bir kez girersin. ") + "Mağaza üyeliksiz alışverişe izin veriyorsa e-posta, adres ve kargo adımları senin yerine yazılır; üyelik istiyorsa giriş adımı sende kalır. Kart bilgisi ve ödeme her zaman sende.</p>"
              : '<button class="btn block" data-cart-go="' + s + '">' + esc(BRANDS[s].name) + " sitesinde tamamla</button>" +
                '<p class="cnote">Bu mağaza, sepetine dışarıdan bağlantıyla ürün eklemeye izin vermiyor. Ürünlerini sırayla açarız; bedenini seçip mağazanın sepetine sen eklersin.</p>')
            : '<p class="cnote">Bu mağazadaki ürünlerin hiçbiri şu an stokta görünmüyor.</p>') + "</section>";
      }).join("") +
      (gone.length ? '<section class="cgroup"><h3>Artık listede olmayanlar</h3>' + gone.map(row).join("") + "</section>" : "") +
      '<p class="note">Fiyat ve stok mağazada son okunduğu andaki durumdur.</p>' };
  }
  /* Uygulamada otomatik sepet (yalnızca iOS/Android uygulaması): mağazanın kendi sitesi uygulama içinde açılır,
     aşağıdaki iki işlev o sayfada çalışır. Sitede (tarayıcıda) bu yol yoktur; başka sitenin sepetine yazılamaz. */
  // Yalnızca gerçek mağazada sepete ekleme ve geri çıkarma denenmiş olanlar (14.12.2026). Flormar yok: ürünleri renk seçimi istiyor, renk bilgisini okumuyoruz.
  /* Uygulamada her mağazanın sepeti hazırlanır. İki yol var:
     1) Akinon altyapılı mağazalar: mağazanın kendi sepet servisine yazılır (hızlı ve kesin).
     2) Diğer hepsi ve (1) hiç ürün ekleyemezse: assets/sepet-surucu.js — ürün sayfasını açıp bedeni seçen, sepete ekleyip denetleyen,
        ödeme adımında adresi yazıp kart adımında duran genel sürücü. */
  const SEPET_AKINON = ["gap", "koton", "ms", "sportive"];
  const SEPET_YOL = { dagi: "/cart", colins: "/cart", columbia: "/basket", puma: "/checkout/cart/", sporthink: "/sepet", hatemoglu: "/sepet", koton: "/baskets/basket/", gap: "/baskets/basket/", ms: "/baskets/basket/",
    sportive: "/baskets/basket/", ayakkabidunyasi: "/cart", jeanslab: "/sepetim", hotic: "/sepetim", saatsaat: "/checkout/cart/index/" };
  const AUTO = s => NATIVE && !!NP.StoreCart && !!BRANDS[s];
  // Sürücü önce siteden okunur (mağaza sayfası değişince uygulama güncellemesi beklemeden düzeltilebilsin), olmazsa paketteki kopya kullanılır
  let DRV = "", drvP = null;
  function drvSrc() {
    if (DRV) return Promise.resolve(DRV);
    if (drvP) return drvP;
    const get = (u, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error("zaman")), ms); fetch(u, { cache: "no-store" }).then(r => r.ok ? r.text() : Promise.reject(new Error(r.status))).then(x => { clearTimeout(t); /DIPBU_DRV/.test(x) ? ok(x) : no(new Error("icerik")); }, e => { clearTimeout(t); no(e); }); });
    drvP = get("https://dipbu.app/assets/sepet-surucu.js", 3500).catch(() => get("/assets/sepet-surucu.js", 3500)).then(x => { DRV = x; drvP = null; return x; }, e => { drvP = null; throw e; });
    return drvP;
  }
  if (NATIVE && NP.StoreCart) setTimeout(() => drvSrc().catch(() => {}), 2500);
  // Mağaza sayfasında çalışır: her ürünün seçilen bedenini mağazanın kendi verisinden bulur, stoktaysa sepete ekler. Bulamadığını eklemez.
  const INJ_CART = async function (items) {
    const ck = n => (document.cookie.split("; ").find(c => c.indexOf(n + "=") === 0) || "").split("=")[1] || "";
    const H = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
    const J = async (u, o) => { const r = await fetch(u, Object.assign({ credentials: "same-origin", headers: H }, o || {})); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j }; };
    const norm = v => String(v == null ? "" : v).trim().toUpperCase().replace(",", ".");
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
    for (const it of items) {
      const res = { u: it.u, sz: it.sz || "" };
      try {
        const d = await J(it.u + "?format=json");
        if (!d.j || !d.j.product) { res.err = "Ürün mağazada bulunamadı"; out.push(res); continue; }
        let pk = d.j.product.pk, ok = d.j.product.in_stock !== false;
        const v = (d.j.variants || []).find(x => /beden|numara|size|boy$|ebat/i.test(x.attribute_key || ""));
        if (it.sz || v) {
          const alt = l => { const m = String(l || "").trim().match(/^(.+?)\s*\(\s*(?:UK|EU|US|TR|EUR)?\s*([^)]+?)\s*\)$/i); return m ? [norm(m[1]), norm(m[2])] : []; };   // "37 (UK 4)" gibi iki adlı beden
          let o = null;
          if (it.sz) o = v && (v.options.find(o => norm(o.label) === norm(it.sz)) || v.options.find(o => alt(o.label).includes(norm(it.sz))));
          else { const tek = (v.options || []).filter(o => o.product && o.is_selectable !== false && o.in_stock !== false); if (tek.length === 1) o = tek[0]; }   // tek ebatlı ürün: mağazadaki tek seçenek ("Tek Beden")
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
  const INJ_PREP = function () {
    if (window.__dipbuPrep) return; window.__dipbuPrep = 1;
    var RX = /^(tüm çerezleri reddet|tümünü reddet|hepsini reddet|sadece zorunlu( çerezler(i kabul et)?)?|yalnızca zorunlu( çerezler)?|zorunlu çerezler(le devam et)?|reject all( cookies)?)$/;
    var n = 0, tm = setInterval(function () {
      if (++n > 40) return clearInterval(tm);
      var roots = [document], hit = null;
      document.querySelectorAll("*").forEach(function (e) { if (e.shadowRoot) roots.push(e.shadowRoot); });
      for (var r = 0; r < roots.length && !hit; r++) {
        var c = roots[r].querySelectorAll("[data-name],button,a,[role=button]");
        for (var i = 0; i < c.length; i++) {
          var e = c[i], t = String(e.innerText || e.textContent || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("tr");
          if ((e.getAttribute("data-name") === "Tümünü Reddet" || RX.test(t)) && e.getClientRects().length) { hit = e; break; }
        }
      }
      if (hit) { clearInterval(tm); hit.click(); }
    }, 500);
  };
  /* Mağazanın ödeme sayfasında adım adım ilerler: üyeliksiz giriş formu, "Adres ekle" düğmesi, adres formu,
     adresi kaydetme ve seçme, kargo seçimi. Yalnızca aşağıdaki listede adı geçen düğmelere basar.
     Sipariş veren, ödeme yapan ya da pazarlama izni veren hiçbir şeye dokunmaz. */
  const INJ_UI = function (a) {
    if (window.__dipbuUI) return; window.__dipbuUI = 1;
    var post = function (c) { try { window.webkit.messageHandlers.dipbu.postMessage(c); } catch (e) {} };
    var vis = function (e) { return !!(e && e.offsetParent !== null && e.getClientRects().length); };
    var fold = function (s) { return String(s == null ? "" : s).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a").replace(/[^a-z0-9]+/g, " ").trim(); };
    var mah = function (s) { return fold(s).replace(/ (mahallesi|mah|mh)$/, ""); };
    var txt = function (e) { return fold(e.innerText || e.textContent || ""); };
    // Asla dokunulmayacaklar: siparişi veren ya da ödemeyi başlatan her şey
    var NEVER = /(siparisi tamamla|siparis ver|odemeyi tamamla|odeme yap|satin al|hemen al|onayla ve ode|kart ile ode|3d secure)/;
    // Basılabilecek ilerleme düğmeleri
    var GO = /^(devam|devam et|devam ediyorum|kaydet ve devam|kaydet ve devam et|adresi kaydet|kaydet|teslimat adresine devam|adres secimine devam|kargoya devam|kargo secimine gec|odemeye gec|odeme adimina gec|teslimata devam|misafir olarak devam et|uye olmadan devam et)$/;
    var NEW = /(adres ekle|yeni adres|yeni teslimat adresi|adres olustur|baska adres)/;
    var d10 = String(a.tel || "").replace(/\D/g, "").replace(/^(90|0)/, ""), tel11 = d10.length === 10 ? "0" + d10 : "";
    var telFor = function (el) { var w = el.closest("[mask]"), m = w && w.getAttribute("mask"); if (!m) return tel11; var q = tel11.split(""), o = ""; for (var i = 0; i < m.length && q.length; i++) o += /\d/.test(m.charAt(i)) ? q.shift() : m.charAt(i); return o; };
    var done = new WeakMap(), hits = {}, n = 0, stuck = 0;
    var set = function (el, v) {
      if (!el || !v || !vis(el) || el.disabled || el.readOnly || done.get(el) || document.activeElement === el) return false;
      done.set(el, 1);
      if (String(el.value || "").replace(/\D/g, "").length > 2 || /[a-zçğıöşü@]/i.test(el.value || "")) return false;
      var st = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
      st.call(el, v);
      ["input", "change", "blur"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
      return true;
    };
    var pickSel = function (el, name, soft) {
      if (!el || !name || done.get(el)) return false;
      var os = [].slice.call(el.options || el.querySelectorAll("option")), want = soft ? mah(name) : fold(name), hit = null;
      os.forEach(function (o) { if (o.value && (soft ? mah(o.text || o.textContent) : fold(o.text || o.textContent)) === want) hit = o; });
      if (!hit) return false;
      done.set(el, 1);
      if (String(el.value) === String(hit.value)) return true;
      el.value = hit.value;
      var w = el.parentElement && el.parentElement.closest("[name='" + el.getAttribute("name") + "']");
      if (w && "value" in w) { try { w.value = hit.value; } catch (e) {} }
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    };
    var q = function (root, sel) { var l = [].slice.call((root || document).querySelectorAll(sel)); for (var i = 0; i < l.length; i++) if (vis(l[i])) return l[i]; return null; };
    var buttons = function (root) { return [].slice.call((root || document).querySelectorAll("button,a,pz-button,[role=button],input[type=submit]")).filter(vis); };
    var press = function (el, key) {
      if (!el || hits[key]) return false;
      hits[key] = 1; (el.querySelector(".pz-button__text") || el).click(); return true;
    };
    var findBtn = function (root, rx) {
      var l = buttons(root), hit = null;
      l.forEach(function (b) { var t = txt(b); if (!hit && t && t.length < 60 && !NEVER.test(t) && rx.test(t)) hit = b; });
      return hit;
    };
    // Zorunlu bilgilendirme/sözleşme kutuları işaretlenir; pazarlama ve ileti izinlerine dokunulmaz
    var consents = function (root) {
      var k = 0;
      [].slice.call((root || document).querySelectorAll("input[type=checkbox]")).filter(vis).forEach(function (c) {
        if (c.checked || done.get(c)) return;
        var lab = fold((c.labels && c.labels[0] ? c.labels[0].innerText : "") + " " + (c.closest("label") ? c.closest("label").innerText : "") + " " + (c.getAttribute("name") || ""));
        if (/sms|e posta|eposta|email|ticari ileti|kampanya|pazarlama|bulten|haberdar|indirim haber/.test(lab)) return;
        var must = c.required || c.hasAttribute("v-required") || /confirm|agreement|sozlesme|contract|kvkk/.test(fold(c.getAttribute("name") || "")) || /okudum|onayliyorum|kabul ediyorum|aydinlatma|on bilgilendirme|mesafeli|sozlesme|cerez politikasi/.test(lab);
        if (!must) return;
        done.set(c, 1); c.click(); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
        k++;
      });
      return k;
    };
    var payReady = function () {
      if (q(document, 'input[name*="card"],input[name*="kart"],iframe[src*="3d"],iframe[src*="secure"],[data-name="card-number"]')) return true;
      var b = document.body ? fold(document.body.innerText) : "";
      return /kart numarasi|kart uzerindeki isim|son kullanma tarihi|guvenlik kodu|cvv/.test(b);
    };
    var tick = function () {
      if (++n > 170) { clearInterval(tm); return; }
      if (payReady()) { clearInterval(tm); post("pay"); return; }
      // 1) Üyeliksiz giriş formu
      var ge = q(document, "input[name=user_email],input.js-guest-email"), gp = q(document, "input[name=phone],input.js-guest-phone");
      if (ge || gp) {
        var f1 = set(ge, a.eposta), f2 = gp ? set(gp, telFor(gp)) : false;
        if (f1 || f2) post("guest");
        var gform = (ge && ge.closest("form,pz-form")) || (gp && gp.closest("form,pz-form"));
        consents(gform || document);
        var gb = findBtn(gform, GO) || findBtn(document, /^(misafir olarak devam et|uye olmadan devam et|devam et|devam)$/);
        if (gb && (!ge || ge.value) && (!gp || gp.value)) { press(gb, "guest" + n); return; }
        return;
      }
      // 2) Adres formu açıksa doldur ve kaydet
      var F = q(document, ".js-address-form") || (q(document, "input[name=line],textarea[name=line]") || {}).form || q(document, "form[action*=address]");
      if (F && vis(F)) {
        var k = 0, i1 = function (nm, v) { if (set(q(F, "input[name=" + nm + "],textarea[name=" + nm + "]"), v)) k++; };
        i1("title", "Adresim"); i1("first_name", a.ad); i1("last_name", a.soyad); i1("name", a.ad); i1("surname", a.soyad);
        i1("email", a.eposta); i1("email_repeat", a.eposta); i1("line", a.adres); i1("address", a.adres); i1("postcode", a.pk);
        var ph = q(F, "input[name=phone_number],input[name=phone]"); if (ph && set(ph, telFor(ph))) k++;
        var s1 = function (nm, v, soft) { var el = F.querySelector("select[name=" + nm + "]") || F.querySelector("[name=" + nm + "]"); if (el && vis(el.closest("[name]") || el) && pickSel(el, v, soft)) k++; };
        s1("city", a.il); s1("township", a.ilce); s1("district", a.mahalle, true);
        if (k) post("addr");
        consents(F);
        var need = [q(F, "input[name=line],textarea[name=line]"), q(F, "input[name=first_name]"), q(F, "input[name=last_name]"), ph].filter(Boolean);
        var sels = [].slice.call(F.querySelectorAll("select[name=city],select[name=township],select[name=district]")).filter(vis);
        var ready = need.length > 0 && need.every(function (e) { return !!e.value; }) && sels.every(function (e) { return !!e.value; });
        // Bir alan mağazanın listesinde yoksa form yarım kalır: kullanıcıya bırak
        if (!ready) { stuck++; if (stuck === 16) post("manual"); } else stuck = 0;
        var sv = findBtn(F.closest(".js-address-modal,pz-modal,dialog,[role=dialog]") || F, GO) || findBtn(F, GO);
        if (ready && sv) { press(sv, "save" + Math.floor(n / 6)); return; }
        return;
      }
      // 3) Kayıtlı adres varsa seç, yoksa "Adres ekle"ye bas
      var rad = [].slice.call(document.querySelectorAll('input[type=radio][name*="address"],input[type=radio][name*="adres"]')).filter(vis);
      if (rad.length) {
        var want = mah(a.adres).split(" ").slice(0, 3).join(" ");
        var mine = rad.filter(function (r) { var c = r.closest("label,li,div"); return c && mah(c.innerText).indexOf(want) >= 0; });
        var pickR = mine[0] || rad[0];
        if (!pickR.checked) { done.set(pickR, 1); pickR.click(); post("addrsel"); return; }
      }
      var nb = findBtn(document, NEW);
      if (nb && !rad.length) { press(nb, "new" + Math.floor(n / 8)); return; }
      // 4) Kargo seçimi
      var sh = [].slice.call(document.querySelectorAll('input[type=radio][name*="shipping"],input[type=radio][name*="kargo"],input[type=radio][name*="cargo"]')).filter(vis);
      if (sh.length && !sh.some(function (r) { return r.checked; })) { sh[0].click(); post("ship"); return; }
      // 5) Bir sonraki adım
      consents(document);
      var go = findBtn(document, GO);
      if (go) press(go, "go" + Math.floor(n / 5));
    };
    var tm = setInterval(tick, 700); tick();
  };
  /* Mağazanın ödeme adımlarını mağazanın kendi adresleri üzerinden ilerletir: üyeliksiz giriş (e-posta, telefon),
     teslimat adresi, kargo seçimi. Her adım mağazanın yanıtıyla doğrulanır; doğrulanamayan adımda durur ve nedenini kodla bildirir.
     Ödeme seçmez, kart yazmaz, sipariş vermez. Kargo için mağazanın kendi sayfasının da varsayılan aldığı ilk seçenek seçilir. */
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
          let r = null;
          for (let i = 0; i < tels.length; i++) { r = await post("/orders/checkout/?page=IndexPage", { user_email: a.eposta, phone_number: tels[i], phone: tels[i] }); note("guest" + i, r); if (!bad(r)) break; }
          if (bad(r)) return out(false, "guest");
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
            let r = null;
            for (let i = 0; i < tels.length; i++) {
              r = await post("/address/", { country: country, is_corporate: false, type: "customer", title: "Adresim", first_name: a.ad, last_name: a.soyad, phone_number: tels[i], city: city.pk, township: town.pk, district: dist.pk, line: a.adres, postcode: a.pk || "", company_name: "", tax_no: "", tax_office: "", e_bill_taxpayer: false }, true);
              log.push("addr" + i + ":" + r.s + ":" + (r.j && r.j.pk ? "pk" : JSON.stringify(r.j || "").slice(0, 160)));
              if (r.s >= 200 && r.s < 300 && r.j && r.j.pk) break;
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
          const r = await post("/orders/checkout/?page=ShippingOptionSelectionPage", { shipping_option: l[0].pk }); note("ship", r);
          if (bad(r)) return out(false, "ship");
          return out(true, "");
        }
        return out(pg.some(n => /Payment|Installment|CreditCard|Wallet|Masterpass|FundsTransfer|PayOnDelivery/.test(n)), pg.length ? "" : "read");
      }
      return out(false, "loop");
    } catch (e) { log.push("x:" + String(e).slice(0, 120)); return out(false, "err"); }
  };
  let autoRes = null, autoStore = "";
  function cartAuto(s) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s); if (!rows.length) return;
    if (!addrOk(addr)) { go("#/adres?d=" + s); return; }      // üye değilse önce bilgilerini girer
    drvSrc().then(src => cartAutoGo(s, rows, src), () => toast("Sepet hazırlanamadı. İnternet bağlantını denetleyip yeniden dene."));
  }
  function cartAutoGo(s, rows, src) {
    const base = new URL(rows[0].x.u).origin, aki = SEPET_AKINON.indexOf(s) >= 0;
    const cfg = { run: "r" + Date.now(), store: s, cart: SEPET_YOL[s] || "", items: rows.map(r => ({ u: r.x.u, sz: yerTutucu(r.c.sz) ? "" : r.c.sz || "", n: r.x.n })), addr: addr.izin ? addr : null };
    const drv = src + ";window.DIPBU_DRV(" + JSON.stringify(cfg) + ");0";
    const prep = "(" + INJ_PREP.toString() + ")();0", bos = "return JSON.stringify({ items: [{ ok: true }], count: 0, total: null, fallback: 1 });";
    const entry = rows[0].x.aff && /^https:/.test(rows[0].x.aff) ? rows[0].x.aff : "";      // mağazaya ortaklık bağlantısıyla girilir
    autoRes = null; autoStore = s;
    let o;
    if (aki) {
      const items = rows.map(r => ({ u: new URL(r.x.u).pathname, sz: yerTutucu(r.c.sz) ? "" : r.c.sz || "" }));
      o = { url: base + "/", checkout: base + "/orders/checkout/", cover: 150,
        // Servis hiç ürün ekleyemezse sürücüye düşülür: aynı ekranda ürünler tek tek açılıp eklenir
        cart: "var __r = await (" + INJ_CART.toString() + ")(" + JSON.stringify(items) + "); try { var __j = JSON.parse(__r); if (!__j.items.some(function (x) { return x.ok; })) { sessionStorage.setItem('dipbuUseDrv', '1'); " + bos + " } } catch (e) {} sessionStorage.removeItem('dipbuUseDrv'); return __r;",
        checkoutScript: "if (sessionStorage.getItem('dipbuUseDrv')) return JSON.stringify({ done: false, stop: 'drv' }); " + (addr.izin ? "return await (" + INJ_CHECKOUT.toString() + ")(" + JSON.stringify(addr) + ");" : "return JSON.stringify({ done: false, stop: 'self' });"),
        fill: "if (sessionStorage.getItem('dipbuUseDrv')) {" + drv + "} else {" + (addr.izin ? "(" + INJ_UI.toString() + ")(" + JSON.stringify(addr) + ");" : "try { window.webkit.messageHandlers.dipbu.postMessage('self'); } catch (e) {}") + "}0" };
    } else {
      o = { url: base + "/", checkout: rows[0].x.u, cover: 150, cart: bos, checkoutScript: "", fill: drv };
    }
    o.title = BRANDS[s].name; o.prep = prep; if (entry) o.entry = entry;
    NP.StoreCart.open(o).catch(() => toast("Mağaza sayfası açılamadı"));
    track("begin_checkout", { store: s, items: rows.length });
  }
  // Bağlantıyla sepet kuran mağaza (Shopify): uygulamada ödeme sayfası yine uygulama içinde açılır
  function cartShop(s, link) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s);
    if (!rows.length || !NATIVE || !NP.StoreCart) return;
    autoRes = null; autoStore = "";     // sepete ekleme mağazanın bağlantısıyla olur; sonuç raporu yazmayız
    NP.StoreCart.open({ url: new URL(rows[0].x.u).origin + "/", checkout: link, title: BRANDS[s].name,
      cart: "return JSON.stringify({ items: [{ ok: true }], count: " + rows.length + ", total: null });",
      prep: "(" + INJ_PREP.toString() + ")();0", fill: "" })
      .catch(() => toast("Mağaza sayfası açılamadı"));
    track("begin_checkout", { store: s, items: rows.length });
  }
  function autoDone() {      // mağaza ekranı kapanınca: neyin eklendiğini, neyin eklenemediğini olduğu gibi göster
    const s = autoStore, r = autoRes; autoStore = ""; if (!s || !r || !r.items) return;
    const kf = u => { try { return decodeURIComponent(new URL(u, "https://x").pathname).toLowerCase().replace(/\/+$/, ""); } catch (e) { return String(u); } };
    const by = {}; cartRows().forEach(c => { if (c.x && c.x.s === s) by[kf(c.x.u)] = c.x; });
    r.items.forEach(i => { i.u = kf(i.u); });
    const bad = r.items.filter(i => !i.ok), ok = r.items.length - bad.length;
    openSheet('<h2 id="sheet-t">' + esc(BRANDS[s].name) + "</h2><p>" + r.items.length + " üründen " + ok + " tanesi mağazanın sepetine eklendi." + (r.total != null && ok ? " Mağaza sepet tutarı: " + tlx(+r.total) + "." : "") + "</p>" +
      (bad.length ? '<ol class="steps">' + bad.map(i => '<li class="step"><div class="step-b"><p>' + esc(by[i.u] ? by[i.u].n : i.u) + (i.sz && !yerTutucu(i.sz) ? ", beden " + esc(i.sz) : "") + "</p><small>" + esc(i.err || "Eklenemedi") + "</small></div></li>").join("") + "</ol>" : "") +
      '<p class="cnote">Sipariş verdiysen ürünleri Dipbu sepetinden kendin çıkarabilirsin; ödemeni göremediğimiz için sepetine dokunmuyoruz.</p><button class="btn block ghost" data-close-sheet>Kapat</button>');
  }
  if (NATIVE && NP.StoreCart && NP.StoreCart.addListener) {
    // Sürücüye devredilen denemenin ilk (boş) sonucu rapor sayılmaz; sürücünün kendi raporu gelince o yazılır
    NP.StoreCart.addListener("cart", e => { let j = null; try { j = JSON.parse(e.json); } catch (er) {} if (j && j.fallback) return; autoRes = j; });
    NP.StoreCart.addListener("closed", autoDone);
  }
  // Sitede (uygulama dışında) otomatik ekleyemediğimiz mağaza: ürünler sırayla açılır
  function cartGuide(s) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s);
    openSheet('<h2 id="sheet-t">' + esc(BRANDS[s].name) + '</h2><p>Ürünleri sırayla aç, bedenini seçip mağazanın sepetine ekle. Sonuncudan sonra mağazada ödemeye geç.</p><ol class="steps">' +
      rows.map((r, i) => '<li class="step"><span class="step-n">' + (i + 1) + '</span><div class="step-b"><p>' + esc(r.x.n) + (r.c.sz && !yerTutucu(r.c.sz) ? ", beden " + esc(r.c.sz) : "") + '</p><a class="step-link" href="' + esc(r.x.aff || r.x.u) + '" target="_blank" rel="' + relOut(r.x.aff) + '" data-out="' + s + '" data-ck="sepet">Ürünü mağazada aç</a></div></li>').join("") +
      "</ol>" + (addr ? '<div class="addr-card sm"><p>' + addrLines(addr).map(esc).join("<br>") + '</p><button class="btn line block" data-copy-addr>Adresi kopyala</button></div>'
        : '<p class="cnote">Adresini <a href="#/adres">profiline eklersen</a> mağazanın ödeme sayfasına kopyalayıp yapıştırabilirsin.</p>') +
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
      '<p class="note">Kampanya ve kupon bilgileri duyurulara dayanır; geçerliliğini mağazanın sitesinde kontrol et.</p></details></section>';
  }
  const seenText = s => { const v = s ? (window.PRODUCT_SEEN || {})[s] : window.PRODUCTS_SEEN_AT; return v ? fDay(parseDay(v.slice(0, 10))) + " " + v.slice(11, 16) : ""; };
  function scrFinds(params) {
    /* Ana sayfa: bütün ürünlerin tek listesi. Süzgeç yokken Dipbu'nun seçtiği indirimler anında gelir, üstte kategori
       kısa yolları; süzgeç, sıralama ya da arama seçilince bütün katalogda aranır. (Eski "tum" adresi yok sayılır.) */
    FCTX = { base: "#/", store: "", cat: "", br: "" };
    const F = fNorm(params);
    const L = listing(params), akis = L.v.akis;
    const head = appbarFind("Ürün, marka ara", L.v.q, "");
    if (akis && !L.v.total && !FCTX.yukleniyor) return { tab: "dipbu", html: head + kimSekme(F) + empty("", "Bugün listelenecek ürün yok", "Liste yenilendiğinde ürünler burada görünür.") + footerLinks() };
    // Favorilerde fiyatı düşenler: favoriye eklendiği andaki fiyata göre (kullanıcıyı geri getiren en güçlü neden)
    const byU = {}; findsRaw().forEach(x => { byU[x.u] = x; });
    const dusen = [...likes].map(u => byU[u]).filter(x => x && likeP[x.u] > 0 && x.eff <= likeP[x.u] * 0.99);
    const favNot = dusen.length ? '<a class="favdrop" href="#/favoriler"><b>Favorilerindeki ' + dusen.length + " üründe fiyat düştü</b><span>" + esc(dusen[0].b + " " + dusen[0].n).slice(0, 60) + ": " + tlx(likeP[dusen[0].u]) + " → " + tlx(dusen[0].eff) + "</span>" + I.chev + "</a>" : "";
    let ekler = "";
    if (akis) {
      const sm = cartStores(), sepU = new Set(cart.map(c => c.u)), zv = tasteScorer();
      const sepB = sm.size ? finds().filter(x => sm.has(x.s) && !sepU.has(x.u)).sort((a, b) => ((b.pz || 0) + zv(b)) - ((a.pz || 0) + zv(a))).slice(0, 12) : [];
      const sepRail = sepB.length >= 3 ? '<section class="section seenrail">' + secHead("Sepetindeki mağazalardan", "Aynı kargoda gelsin: " + esc([...sm].filter(k => BRANDS[k]).map(k => BRANDS[k].name).join(", ")), "#/sepet", "Sepet") + '<div class="rail">' + sepB.map(y => findCard(y)).join("") + "</div></section>" : "";
      const sonB = seenP.map(u => byU[u]).filter(Boolean).slice(0, 10);
      const sonRail = sonB.length >= 3 ? '<section class="section seenrail">' + secHead("Son baktıkların", "", "", "") + '<div class="rail">' + sonB.map(y => findCard(y)).join("") + "</div></section>" : "";
      const magK = Object.keys(BRANDS).filter(k => katTotal(k) > 0 || findsRaw().some(x => x.s === k));
      const magRail = magK.length >= 3 ? '<section class="section">' + secHead("Mağazalar", "", "#/magazalar", "Tümü") +
        '<div class="rail logorail">' + magK.map(k => '<a class="lgt" href="#/marka/' + k + '">' + logoOpen(k, " lg") + '</span><span>' + esc(BRANDS[k].name) + "</span></a>").join("") + "</div></section>" : "";
      ekler = magRail + sepRail + sonRail;
    }
    return { tab: "dipbu", html: head + favNot + kimSekme(F) + (akis ? katKisayol(F) + aiSerit() : "") + L.html + ekler + footerLinks(),
      after: () => { if (params.ara) { const el = document.getElementById("pq"); if (el) try { el.focus(); } catch (e) {} } } };
  }
  // Ana sayfada Dipbu AI kısa yolu: yazıyla kombin ya da fotoğrafla arama (alt menüdeki AI sekmesinin aynısı)
  const aiSerit = () => '<div class="ai-serit"><a class="ai-s-yaz" href="#/ai"><span class="ai-ik">' + I.spark + "</span><span><b>Dipbu AI'a sor</b><small>“Sade bir mezuniyet kombini” yaz, parçaları seçelim</small></span></a>" +
    '<button class="ai-s-foto" data-foto aria-label="Fotoğraftan kombin bul">' + I.cam + "<span>Fotoğraftan</span></button></div>";
  /* ===== Fotoğraftan kombin =====
     Fotoğraf cihazda küçültülür (uzun kenar 640 piksel) ve Dipbu API'ye gönderilir (api/worker.js): yapay zekâ modeli
     fotoğraftaki parçaları, renklerini ve kombinin tarzını yazar. Fotoğraf saklanmaz. Ürünler cihazda, Dipbu'nun kendi
     katalogunda bulunur: her parça için aynı kategori, aynı renk ve tarifteki kelimeler (ekose, deri…); cinsiyet fotoğraftan.
     Liste hiç boş kalmaz: renk ya da tarif tutmazsa aynı kategorinin en yakın ürünleri gelir. */
  const KOMBIN_API = "https://dipbu-api.dipbu-app.workers.dev/kombin";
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
  async function kombinBaslat(file) {
    if (!file) return;
    let resim; try { resim = await fotoKucult(file); } catch (e) { toast("Bu fotoğraf açılamadı. Başka bir fotoğraf dene."); return; }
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
      const r = await fetch(KOMBIN_API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ resim: K.resim }), signal: ctrl ? ctrl.signal : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j || j.hata || !Array.isArray(j.parcalar)) { K.durum = "hata"; K.hata = (j && j.hata) || "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene."; }
      else { K.durum = "eslesiyor"; K.sonuc = j; track("photo_search_done", { parca: j.parcalar.length }); }   // parçalar geldi: şimdi katalogda aranır
    } catch (e) { K.durum = "hata"; K.hata = navigator.onLine === false ? "İnternet bağlantısı yok. Bağlanınca yeniden dene." : "Fotoğraf çözümlenemedi. Biraz sonra yeniden dene."; }
    clearTimeout(zt);
    if (KOMBIN === K && routeNow().indexOf("#/kombin") === 0) render({ scroll: 0 });
  }
  /* ===== Kombin motoru: bir parçanın Dipbu'daki karşılıkları =====
     Aynı kategori ve cinsiyet; tarifte alt tür geçiyorsa o tür (kot → jean), geçmiyorsa istenmeyen tür hiç gelmez
     (mavi pantolon ararken şort, ayakkabı ararken terlik ve krampon gelmez); tarifin son kelimesi (parçanın adı)
     ürünün adında geçenler önce, yeterince varsa yalnız onlar (elbise ararken etek, mont ararken yelek gelmez).
     Sıra: renk, tarifin diğer kelimeleri, Dipbu'nun ölçtüğü indirim. */
  const ALT_RE = { sort: /\b(sort|bermuda)/, jean: /\b(jean|kot|denim)/, esofman: /\b(esofman|jogger)/, tayt: /\btayt/, kargo: /\bkargo/, chino: /\bchino/,
    krampon: /\b(krampon|hali saha)/, terlik: /\b(terlik|sandalet|parmak arasi)/, topuklu: /\b(topuklu|stiletto)/, babet: /\bbabet/, loafer: /\b(loafer|makosen|oxford)/,
    outdoor: /\b(outdoor|trekking)/, sneaker: /\b(sneaker|spor ayakkabi|kosu|yuruyus|basketbol|tenis)/,
    saat: /\bsaat/, kolye: /\bkolye/, kupe: /\bkupe/, bileklik: /\b(bileklik|bilezik)/, yuzuk: /\byuzuk/ };
  const ALT_ISTENMEZ = { pantolon: ["sort", "tayt"], ayakkabi: ["krampon", "terlik"] };
  // Şık parça istenince (klasik, kumaş, topuklu…) spor türler de dışarıda: mezuniyette sneaker, kumaş pantolonda jean gelmesin
  const ALT_SIK = { pantolon: ["sort", "tayt", "jean", "esofman", "kargo"], ayakkabi: ["krampon", "terlik", "sneaker", "outdoor"] };
  const SIK_RE = /\b(klasik|kumas|oxford|loafer|topuklu|stiletto|abiye|smokin|resmi|kundura)/;
  /* Çanta türü adından okunur (dizinde çanta alt türü yok). İstenen tür yazılmışsa o tür; yazılmamışsa kombine uymayan
     türler (sırt, bel, valiz, spor, evrak çantası, cüzdan) dışarıda. Okul ve evcil hayvan ürünleri hiç girmez. */
  const CANTA_TUR = [["el", /\b(el cantasi|clutch|portfoy|abiye|baget|tote|shopper|kol cantasi)/], ["omuz", /\b(omuz|capraz|postaci|crossbody|messenger)/],
    ["sirt", /\b(sirt cantasi|backpack)/], ["bel", /\b(bel cantasi|gogus cantasi|bum bag|waist)/], ["valiz", /\b(valiz|bavul|kabin boy|trolley)/],
    ["spor", /\b(spor cantasi|gym|duffel|duffle|seyahat cantasi)/], ["evrak", /\b(laptop|evrak|notebook)/], ["cuzdan", /\b(cuzdan|kartlik|wallet)/]];
  const CANTA_AD = { el: "El çantası", omuz: "Omuz çantası", sirt: "Sırt çantası", bel: "Bel çantası", valiz: "Valiz", spor: "Spor çantası", evrak: "Evrak çantası", cuzdan: "Cüzdan" };
  const COCUK_URUN = /\b(kalem cantasi|kalem kutusu|beslenme|kedi|kopek|evcil|okul|lol surprise|paw patrol|cocuk|kids|junior|bebek)/;
  const cantaTuru = x => { const a = qAd(x); for (const [k, re] of CANTA_TUR) if (re.test(a)) return k; return ""; };
  /* Kartın fotoğrafında hangi parçanın önerildiği: mankenin boydan fotoğrafında ceket mi pantolon mu anlaşılmıyordu.
     Ürünün kendi türünden okunur (alt tür, çanta türü); bilinmiyorsa kategorinin tekil adı. */
  const KAT_TEKIL = { mont: "Mont", ceket: "Ceket", takim: "Takım elbise", triko: "Triko", sweat: "Sweatshirt", gomlek: "Gömlek", tisort: "Tişört",
    bluz: "Bluz", elbise: "Elbise", pantolon: "Pantolon", spor: "Eşofman", icgiyim: "İç giyim", pijama: "Pijama", corap: "Çorap", ayakkabi: "Ayakkabı",
    bot: "Bot", canta: "Çanta", aksesuar: "Aksesuar", taki: "Takı", kozmetik: "Kozmetik", tesettur: "Tesettür" };
  function parcaEtiketi(pc, row) {
    const kat = pc.kategori, AL = ((window.KATSUZ || {}).t || {})[kat] || [];
    if (row && row.at && AL[row.at - 1]) return AL[row.at - 1][1].split(" & ")[0];
    if (kat === "canta") return CANTA_AD[row ? cantaTuru(row) : ""] || "Çanta";
    if (kat === "aksesuar") {   // kemer, şapka, atkı, güneş gözlüğü: tarifin renksiz hâli
      const w = String(pc.arama || "").split(/\s+/).filter(x => qRenkIdx(norm(x)) < 0).join(" ");
      if (w && w.length <= 18) return w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1);
    }
    return KAT_TEKIL[kat] || (PMAP[kat] || {}).name || "";
  }
  // Kart HTML'inde fotoğraf kutusunun içine (rozetlerin yanına) etiket ekler
  const kartEtiketli = (html, et) => et ? html.replace(/(<span class="pimg[^"]*">)/, '$1<span class="ks-ne">' + esc(et) + "</span>") : html;
  const KADAY = new Map();
  function kombinBul(pc, cins, rows) {
    const key = [pc.kategori, pc.arama, pc.renk, pc.yok || "", cins, rows.length, SUZ_T, rows === SUZ ? 1 : 0].join("|"), h = KADAY.get(key); if (h) return h;
    const kat = pc.kategori; let l = rows.filter(x => x.p === kat);
    if (cins === "kadin" || cins === "erkek" || cins === "cocuk") { const g = l.filter(x => kimeUyar(x, cins)); if (g.length) l = g; }
    const t = norm(pc.arama || ""), AL = ((window.KATSUZ || {}).t || {})[kat] || [];
    // Yetişkin kombinine çocuk ürünü (okul çantası, kalem çantası…) girmez; çocuk kombininde de kedi-köpek çantası girmez
    if (cins !== "cocuk") { const a = l.filter(x => !COCUK_URUN.test(qAd(x))); if (a.length) l = a; }
    else { const a = l.filter(x => !/\b(kedi|kopek|evcil)/.test(qAd(x))); if (a.length) l = a; }
    const istenen = AL.findIndex(e => ALT_RE[e[0]] && ALT_RE[e[0]].test(t)) + 1;
    if (istenen) { const a = l.filter(x => x.at === istenen); if (a.length >= 4) l = a; }
    else { const yasak = ((SIK_RE.test(t) ? ALT_SIK : ALT_ISTENMEZ)[kat] || []).map(k => AL.findIndex(e => e[0] === k) + 1).filter(Boolean); if (yasak.length) { const a = l.filter(x => !yasak.includes(x.at)); if (a.length) l = a; } }
    if (kat === "canta") {
      const ist = CANTA_TUR.find(([k, re]) => re.test(t)) || (/\b(el|abiye|clutch)\b/.test(t) ? CANTA_TUR[0] : null);
      const a = ist ? l.filter(x => cantaTuru(x) === ist[0]) : [];
      if (a.length >= 3) l = a;
      else { const b = l.filter(x => !/^(sirt|bel|valiz|spor|evrak|cuzdan)$/.test(cantaTuru(x))); if (b.length) l = b; }
    }
    const G = qGrupKur(qTokens(qParse(pc.arama || ""))).gs.filter(g => g.renk < 0);
    const bas = !istenen && G.length ? G[G.length - 1] : null;
    if (bas) { const a = l.filter(x => bas.metin(qAd(x))); if (a.length >= 4) l = a; }
    const P = renkPalet(), ri = pc.renk && pc.renk !== "cok" ? P.findIndex(e => e[0] === pc.renk) : -1, bit = ri >= 0 ? 1 << ri : 0;
    const yi = pc.yok ? P.findIndex(e => e[0] === pc.yok) : -1, yb = yi >= 0 ? 1 << yi : 0;   // ör. düğün davetlisine beyaz elbise gelmesin
    const puan = new Map();
    l.forEach(x => { const ad = qAd(x); let p = 0; if (bit && ((x.rk || 0) & bit)) p += 6; if (yb && ((x.rk || 0) & yb)) p -= 8; G.forEach(g => { if (g.metin(ad)) p += 3; else if (!g.kat && g.metin(qText(x))) p += 1; }); if (!x.kat) p += 2; p += Math.min(x.pct || 0, 70) / 35; puan.set(x, p); });
    const out = tekle(l.slice().sort((a, b) => puan.get(b) - puan.get(a))).slice(0, 40);
    if (KADAY.size > 120) KADAY.clear(); KADAY.set(key, out); return out;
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
    if (!K) return { tab: "ai", html: head + '<div class="kmb-bos"><p>Bir kombin fotoğrafı seç; içindeki parçaları Dipbu\'daki mağazalarda bulalım. Fotoğraf yalnızca çözümlemek için kullanılır, saklanmaz.</p>' +
      '<button class="btn accent" data-foto>' + I.cam + "Fotoğraf seç</button></div>" };
    const foto = '<img class="kmb-foto" src="' + esc(K.resim) + '" alt="Seçtiğin fotoğraf">';
    if (K.durum === "yukleniyor" || K.durum === "eslesiyor") return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + '<ol class="kmb-adim" id="kmb-adim" aria-live="polite">' +
      KMB_ADIM().map(a => "<li><i aria-hidden=\"true\"></i>" + esc(a) + "</li>").join("") + "</ol></div>", after: kombinAdim };
    if (K.durum === "hata") return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + '<p class="kmb-hata" role="alert">' + esc(K.hata) + '</p><div class="kmb-dug"><button class="btn accent" data-kombin-yeniden>Yeniden dene</button>' + sec + "</div></div>" };
    const S = K.sonuc, P = S.parcalar || [], rows = suzRows(), adOK = adlarDurum();
    if (!P.length) return { tab: "ai", html: head + '<div class="kmb-bekle">' + foto + '<p class="kmb-hata">' + esc(S.ozet || "") + " Kıyafetin net göründüğü bir fotoğraf dene.</p><div class=\"kmb-dug\">" + sec + "</div></div>" };
    const yuk = rows === null || (Array.isArray(rows) && adOK === null), kaynak = Array.isArray(rows) ? rows : findsRaw();
    const cins = S.cinsiyet, cinsQ = cins === "kadin" || cins === "erkek" ? "&k=" + cins : "", yer = kombinYerler(P);
    const isaret = P.map((pc, i) => '<button class="kmb-no" style="left:' + yer[i][0] + "%;top:" + yer[i][1] + '%" data-kmbgit="' + i + '" aria-label="' + (i + 1) + ". parça: " + esc(pc.arama) + '">' + (i + 1) + "</button>").join("");
    const bolum = P.map((pc, i) => {
      const l = yuk ? [] : kombinBul(pc, cins, kaynak), bas = String(pc.arama || PMAP[pc.kategori].name);
      const kartlar = yuk ? ISK_KART.repeat(4) : l.slice(0, 12).map(x => { const t = katCoz(x); return t ? kartEtiketli(findCard(t), parcaEtiketi(pc, x)) : t === null ? ISK_KART : ""; }).join("");
      return '<section class="section kmb-p" id="kmbp-' + i + '"><div class="kmb-ph"><i>' + (i + 1) + "</i><h2>" + esc(bas.charAt(0).toLocaleUpperCase("tr-TR") + bas.slice(1)) + "</h2>" +
        (yuk ? "" : "<small>" + (l.length >= 40 ? "40+" : l.length) + " ürün</small>") + '<a class="sec-link" href="#/?q=' + encodeURIComponent(bas) + cinsQ + '">Hepsini gör</a></div>' +
        (kartlar ? '<div class="rail">' + kartlar + "</div>" : '<p class="kmb-not">Bu parçaya benzeyen ürün şu an yok.</p>') + "</section>";
    }).join("");
    return { tab: "ai", html: head + '<div class="kmb">' +
      '<div class="kmb-sol"><div class="kmb-res">' + foto + isaret + "</div>" + (S.ozet ? '<p class="kmb-oz"><b>\u2726 Gördüğümüz:</b> ' + esc(S.ozet) + "</p>" : "") + "</div>" +
      '<div class="kmb-sag"><p class="kmb-say"><b>' + P.length + " parça bulundu</b> · Ürünler Dipbu'daki mağazaların güncel listelerinden</p>" +
      '<div class="kmb-cips">' + P.map((pc, i) => '<button class="kmb-cip" data-kmbgit="' + i + '"><i>' + (i + 1) + "</i>" + esc(parcaAd(pc)) + "</button>").join("") + "</div>" +
      '<button class="btn accent block kmb-kur" data-kmbkur>' + I.spark + "Bu parçalarla kombin kur</button>" + bolum +
      '<p class="note">Parçaları fotoğraftan yapay zekâ çıkarır; ürünler Dipbu\'daki mağazaların güncel listelerinden gelir. Benzer ürün birebir aynı ürün demek değildir. Fotoğraf saklanmaz.</p><div class="kmb-dug">' + sec + "</div></div></div>" };
  }

  /* ===== Dipbu AI =====
     Yazıyla ya da fotoğrafla alışveriş (alt menüdeki AI sekmesi). Kullanıcı ne aradığını anlatır ("sade bir mezuniyet kombini");
     eksik bilgi varsa önce seçenekle sorulur (kimin için, bütçe). Sonra Dipbu API'nin yazı modeli isteği aranacak parçalara
     çevirir (api/worker.js /asistan). Ürünleri uygulama Dipbu katalogundan seçer: kombin motoru (kombinBul), mağazalar
     karışık, bütçe payı gözetilerek. Kombinin her parçası değiştirilir, kilitlenir, çıkarılır; saat, şapka gibi parça eklenir.
     Model ürün, marka, fiyat ya da stok yazmaz: ekrandaki her ürün ve fiyat mağazanın ürün listesinden gelir. */
  const AI_API = "https://dipbu-api.dipbu-app.workers.dev/asistan";
  const AI_ORNEK = ["Sade bir mezuniyet kombini", "Yaz düğünü için şık kombin", "İş görüşmesi kombini", "Hafta sonu için rahat kombin", "1.500 TL altı siyah bot", "Çift kişilik pamuklu nevresim"];
  const AI_EKLE = [["saat", "Saat", { kategori: "taki", arama: "kol saati", renk: "" }], ["sapka", "Şapka", { kategori: "aksesuar", arama: "şapka", renk: "" }], ["canta", "Çanta", { kategori: "canta", arama: "çanta", renk: "" }],
    ["kemer", "Kemer", { kategori: "aksesuar", arama: "kemer", renk: "" }], ["atki", "Atkı", { kategori: "aksesuar", arama: "atkı", renk: "" }], ["gozluk", "Gözlük", { kategori: "aksesuar", arama: "güneş gözlüğü", renk: "" }]];
  const KAT_AGIR = { takim: 5, mont: 4, ceket: 3.5, bot: 3, ayakkabi: 2.5, elbise: 3, tesettur: 2.5, pantolon: 2, triko: 2, canta: 2, sweat: 1.5, gomlek: 1.5, bluz: 1.5, spor: 1.5, taki: 1.5, pijama: 1.5, tisort: 1, aksesuar: 1, kozmetik: 1, icgiyim: 1, corap: 0.3 };
  let AI = (() => { const a = load("ir-ai", null); return a && Array.isArray(a.m) ? a : { m: [], bil: {}, kb: null, ist: "" }; })();
  /* Kaydedilen kombinler (Favoriler → Kombinler): her kombin ayrı bir kayıttır; ürün favorilerine karışmaz.
     Kayıtta parçaların tarifi ve o an seçili ürünün adresi, adı, fotoğrafı ve fiyatı durur; açınca güncel fiyatla yeniden kurulur. */
  let KOMBINLER = (() => { const l = load("ir-kombinler", []); return Array.isArray(l) ? l.filter(k => k && k.id && Array.isArray(k.slotlar)) : []; })();
  const kombinlerKaydet = () => save("ir-kombinler", KOMBINLER.slice(0, 40));
  function kombinKaydet(kb) {
    const rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
    const slotlar = kb.slotlar.map(sl => {
      const l = kombinBul(sl.pc, kb.cins, src), x = l[Math.min(sl.sec || 0, Math.max(0, l.length - 1))], t = x && katCoz(x);
      return t ? { pc: sl.pc, kilit: !!sl.kilit, u: t.u, img: t.img || "", n: t.n, b: t.b, f: t.eff } : { pc: sl.pc, kilit: !!sl.kilit, u: sl.u || "" };
    });
    if (!slotlar.some(s => s.n)) { toast("Ürünler yüklenince kaydedebilirsin"); return false; }
    const eski = kb.kid && KOMBINLER.find(k => k.id === kb.kid);
    const kayit = { id: eski ? eski.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: kb.baslik || "Kombinim", cins: kb.cins || "", butce: kb.butce || 0, at: Date.now(), slotlar };
    KOMBINLER = [kayit].concat(KOMBINLER.filter(k => k.id !== kayit.id));
    kb.kid = kayit.id; kombinlerKaydet(); aiKaydet();
    toast(eski ? "Kombin güncellendi" : "Kombin kaydedildi: Favoriler → Kombinler");
    track("ai_kombin_kaydet", { parca: slotlar.length, guncelleme: eski ? 1 : 0 });
    return true;
  }
  function kombinKarti(k) {
    const tarih = new Date(k.at), gun = tarih.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
    const top = k.slotlar.reduce((t, s) => t + (+s.f || 0), 0);
    return '<article class="kk-kart"><div class="kk-fotolar">' + k.slotlar.slice(0, 4).map(s => '<span>' + (s.img ? '<img src="' + esc(kucukGorsel(s.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span>").join("") + "</div>" +
      '<div class="kk-bilgi"><h3>' + esc(k.t) + "</h3><p>" + [k.cins && CINS_AD[k.cins], k.slotlar.length + " parça", top ? "kaydettiğinde " + tl(Math.round(top)) : "", gun].filter(Boolean).map(esc).join(" · ") + "</p>" +
      '<div class="kk-dug"><button class="btn accent" data-kmbac="' + esc(k.id) + '">Kombini aç</button><button class="btn line" data-kmbsil="' + esc(k.id) + '" aria-label="' + esc(k.t) + ' kombinini sil">Sil</button></div></div></article>';
  }
  AI.bekliyor = false;
  const aiKaydet = () => save("ir-ai", { m: AI.m.slice(-30).map(m => Object.assign({}, m, { soru: m.soru && !m.cevaplandi ? m.soru : undefined })), bil: AI.bil, ist: AI.ist || "",
    kb: AI.kb ? { baslik: AI.kb.baslik, cins: AI.kb.cins, butce: AI.kb.butce, slotlar: AI.kb.slotlar.map(s => ({ pc: s.pc, kilit: !!s.kilit, u: s.u || "" })) } : null });
  const CINS_AD = { kadin: "Kadın", erkek: "Erkek", cocuk: "Çocuk" };
  // Yazılandan cinsiyet, bütçe ve isteğin türü (kombin mi, ev ürünü mü) çıkarılır; eksikse soru sorulur
  function aiOku(text) {
    const Q = qParse(text), t = " " + norm(text) + " ";
    const cins = Q.g && Q.g !== "all" ? Q.g : /\s(bayan|hanim|kiz|kadin|anne|esim icin|sevgilim)/.test(t) ? "kadin" : /\s(bay|erkek|beyefendi|oglan|baba|abi)/.test(t) ? "erkek" : /\s(cocuk|bebek)/.test(t) ? "cocuk" : "";
    const ev = EVK.has(Q.kat) || /\s(nevresim|havlu|tabak|bardak|fincan|yemek takimi|perde|hali|kilim|kirlent|mutfak|dekor|ev icin|yatak|yastik|yorgan|battaniye|tencere|tava|vazo|mum)/.test(t);
    const kombin = /(kombin|ne giy|giyeyim|giysem|giyinsem|outfit|stil|mezuniyet|dugun|nisan|kina|is gorusme|toplanti|ofis|davet|parti|tatil|plaj|hafta sonu|dogum gunu|sevgililer|yilbasi|bayram|balo|konser|okul|universite|randevu|aksam yemegi|kamp|kayak|hediye)/.test(t);
    return { cins, butce: Q.max || 0, ev, kombin };
  }
  /* Dipbu AI'a ulaşılamazsa (günlük sınır dolduysa, bağlantı yoksa) kombin kendi kurallarımızla kurulur: etkinliğe göre
     hazır parça listesi; ürünler yine mağazaların listelerinden seçilir. Her parça: [kategori, tarif, renk, istenmeyen renk]. */
  const AI_YEREL = [
    [/\s(is gorusme|mulakat|toplanti|ofis|sunum|staj|is yeri|is icin|ise gid|is kiyafet)/, "İş için şık kombin", {
      erkek: [["ceket", "lacivert blazer ceket", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["pantolon", "gri kumaş pantolon", "gri"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"]],
      kadin: [["ceket", "blazer ceket", "siyah"], ["gomlek", "beyaz gömlek", "beyaz"], ["pantolon", "kumaş pantolon", "siyah"], ["ayakkabi", "loafer ayakkabı", "siyah"]] }],
    [/\s(dugun|nisan|kina|nikah|davet|soz |gece|parti|yilbasi|balo|gala)/, "Davet kombini", {
      erkek: [["takim", "lacivert takım elbise", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"]],
      kadin: [["elbise", "saten elbise", "", "beyaz"], ["ayakkabi", "topuklu ayakkabı", ""], ["canta", "el çantası", ""]] }],
    [/\s(mezuniyet|kep |resmi|toren|bayram|aksam yemegi)/, "Sade ve şık kombin", {
      erkek: [["takim", "lacivert takım elbise", "lacivert"], ["gomlek", "beyaz klasik gömlek", "beyaz"], ["ayakkabi", "siyah klasik ayakkabı", "siyah"]],
      kadin: [["elbise", "midi elbise", ""], ["ayakkabi", "topuklu ayakkabı", "siyah"], ["canta", "el çantası", "siyah"]],
      cocuk: [["gomlek", "beyaz gömlek", "beyaz"], ["pantolon", "kumaş pantolon", "lacivert"], ["ayakkabi", "klasik ayakkabı", "siyah"]] }],
    [/\s(spor |spor salon|gym|kosu|yoga|pilates|fitness|antrenman)/, "Spor kombini", {
      erkek: [["tisort", "spor tişört", ""], ["pantolon", "eşofman altı", "siyah"], ["ayakkabi", "koşu ayakkabısı", ""]],
      kadin: [["tisort", "spor tişört", ""], ["pantolon", "tayt", "siyah"], ["ayakkabi", "koşu ayakkabısı", ""]],
      cocuk: [["tisort", "tişört", ""], ["pantolon", "eşofman altı", ""], ["ayakkabi", "spor ayakkabı", ""]] }],
    [/\s(tatil|plaj|deniz|sahil|havuz|yazlik|yaz )/, "Yaz tatili kombini", {
      erkek: [["gomlek", "keten gömlek", "beyaz"], ["pantolon", "bermuda şort", "bej"], ["ayakkabi", "beyaz sneaker", "beyaz"], ["aksesuar", "güneş gözlüğü", ""]],
      kadin: [["elbise", "yazlık elbise", ""], ["ayakkabi", "sandalet", ""], ["canta", "hasır çanta", ""], ["aksesuar", "güneş gözlüğü", ""]],
      cocuk: [["tisort", "tişört", ""], ["pantolon", "şort", ""], ["ayakkabi", "sandalet", ""]] }],
    [/\s(kis |kislik|kar |soguk|kayak)/, "Kış kombini", {
      erkek: [["mont", "mont", "siyah"], ["triko", "kazak", ""], ["pantolon", "jean", "mavi"], ["bot", "bot", "kahve"]],
      kadin: [["mont", "kaban", ""], ["triko", "kazak", ""], ["pantolon", "jean", "mavi"], ["bot", "çizme", "siyah"]],
      cocuk: [["mont", "mont", ""], ["triko", "kazak", ""], ["pantolon", "pantolon", ""], ["bot", "bot", ""]] }],
    [/./, "Rahat günlük kombin", {
      erkek: [["tisort", "beyaz tişört", "beyaz"], ["pantolon", "mavi jean", "mavi"], ["ayakkabi", "beyaz sneaker", "beyaz"]],
      kadin: [["tisort", "beyaz tişört", "beyaz"], ["pantolon", "mavi jean", "mavi"], ["ayakkabi", "beyaz sneaker", "beyaz"], ["canta", "omuz çantası", ""]],
      cocuk: [["tisort", "tişört", ""], ["pantolon", "jean", "mavi"], ["ayakkabi", "sneaker", ""]] }]];
  function aiYerelPlan(text, cins) {
    const t = " " + norm(text) + " ", c = cins === "kadin" || cins === "erkek" || cins === "cocuk" ? cins : "";
    if (!c) return null;
    const e = AI_YEREL.find(e => e[0].test(t) && e[2][c]) || AI_YEREL[AI_YEREL.length - 1];
    const parcalar = e[2][c].map(([kategori, arama, renk, yok]) => ({ kategori, arama, renk, yok: yok || "", ana: true })).filter(p => PMAP[p.kategori]);
    // yazılan renk ilk parçaya: "siyah elbiseyle kombin" → elbise siyah
    const P = renkPalet(), w = norm(text).split(/[^a-z0-9]+/).map(qRenkIdx).find(i => i >= 0);
    if (w !== undefined && parcalar[0]) { const k = P[w][0], ad = (P[w][1] || k).toLocaleLowerCase("tr-TR"); parcalar[0].renk = k; parcalar[0].yok = ""; if (!norm(parcalar[0].arama).includes(norm(ad))) parcalar[0].arama = ad + " " + parcalar[0].arama.replace(/^(beyaz|siyah|lacivert|gri|mavi|bej|kahve) /, ""); }
    return { baslik: e[1], parcalar };
  }
  function aiSoru(alan) {
    const sor = alan === "cins"
      ? { alan, metin: "Kimin için bakalım?", secenek: [["kadin", "Kadın"], ["erkek", "Erkek"], ["cocuk", "Çocuk"]].sort((a, b) => (b[0] === gender) - (a[0] === gender)) }
      : { alan, metin: "Bütçen ne kadar?", secenek: [["2000", "2.000 TL'ye kadar"], ["5000", "5.000 TL'ye kadar"], ["10000", "10.000 TL'ye kadar"], ["0", "Fark etmez"]] };
    AI.m.push({ r: "a", t: sor.metin, soru: sor });
  }
  function aiDevam() {
    const e = aiOku(AI.ist || "");
    if (e.cins) AI.bil.cins = e.cins; if (e.butce) AI.bil.butce = e.butce;
    if (!AI.kb) {
      if (!AI.bil.cins && !e.ev) { aiSoru("cins"); aiKaydet(); render({ keepChips: true }); aiKaydir(); return; }
      if (e.kombin && !e.ev && AI.bil.butce === undefined) { aiSoru("butce"); aiKaydet(); render({ keepChips: true }); aiKaydir(); return; }
    }
    aiCagir(AI.ist);
  }
  function aiGonder(text) {
    text = String(text || "").trim().slice(0, 500); if (!text || AI.bekliyor) return;
    AI.m.forEach(m => { if (m.soru) m.cevaplandi = true; });
    AI.m.push({ r: "k", t: text }); AI.ist = text; track("ai_mesaj", {});
    if (routeNow().indexOf("#/ai") !== 0) { go("#/ai"); setTimeout(aiDevam, 0); } else aiDevam();
  }
  async function aiCagir(text) {
    AI.bekliyor = true; render({ keepChips: true }); aiKaydir();
    const kb = AI.kb, gecmis = AI.m.slice(-8, -1).filter(m => m.t && !m.soru).map(m => ({ rol: m.r === "k" ? "kullanici" : "asistan", metin: m.t }));
    let j = null, hata = "";
    try {
      const ctrl = typeof AbortController === "function" ? new AbortController() : null, zt = ctrl ? setTimeout(() => ctrl.abort(), 60000) : 0;
      const r = await fetch(AI_API, { method: "POST", headers: { "content-type": "application/json" }, signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({ metin: text, gecmis, bilinen: { cinsiyet: AI.bil.cins || "belirsiz", butce: +AI.bil.butce || 0 }, kombin: kb ? kb.slotlar.map(s => s.pc) : undefined }) });
      clearTimeout(zt); j = await r.json().catch(() => null);
      if (!r.ok || !j || j.hata) { hata = (j && j.hata) || "Şu an cevap veremedim. Biraz sonra yeniden dene."; j = null; }
    } catch (e) { hata = navigator.onLine === false ? "İnternet bağlantısı yok. Bağlanınca yeniden dene." : "Şu an cevap veremedim. Biraz sonra yeniden dene."; }
    AI.bekliyor = false;
    if (!j) {
      const e = aiOku(text), tn = " " + norm(text) + " ", plan = e.kombin && !e.ev ? aiYerelPlan(text, AI.bil.cins) : null;
      const kisa = hata.replace(/;[^.]*\.?$/, ".");   // "…; bu arada aramayı kullanabilirsin." kısmı burada gereksiz
      const ekP = AI.kb && !plan && /\sekle/.test(tn) ? AI_EKLE.find(x => tn.includes(" " + norm(x[1]))) : null;   // "saat ekle" gibi
      if (ekP) {
        AI.kb.slotlar.push({ pc: Object.assign({ ana: false }, ekP[2]), kilit: false, u: "", sec: 0 });
        AI.m.push({ r: "a", t: kisa + " Kombine ekledim: " + ekP[1] + ".", tur: "kombin", hata: 1 });
      } else if (plan && plan.parcalar.length) {
        AI.kb = { baslik: plan.baslik, cins: AI.bil.cins, butce: +AI.bil.butce || 0, sec: false, slotlar: plan.parcalar.map(pc => ({ pc, kilit: false, u: "" })) };
        AI.m.push({ r: "a", t: kisa + " Kombini şimdilik kendi kurallarımızla kurdum; parçaları değiştirebilirsin.", tur: "kombin", hata: 1 });
        track("ai_kombin", { parca: AI.kb.slotlar.length, yerel: 1 });
      } else if (AI.kb && /\s(yap|olsun|degistir|ekle|cikar|kaldir|daha|yerine|koy)\s/.test(tn)) AI.m.push({ r: "a", t: hata, hata: 1 });   // kombindeki değişiklik isteği: kombin yerinde kalır
      else AI.m.push({ r: "a", t: kisa + " Aramanı şimdilik kendi arama motorumuzla yaptım.", tur: "urun", arama: text, cins: e.ev ? "" : AI.bil.cins || "", butce: +AI.bil.butce || 0, hata: 1 });
    } else {
      if (j.cinsiyet && j.cinsiyet !== "belirsiz" && !aiOku(text).ev) AI.bil.cins = j.cinsiyet;
      if (j.butce) AI.bil.butce = j.butce;
      if (j.niyet === "kombin" && j.parcalar.length && (AI.bil.cins || j.parcalar.every(p => EVK.has(p.kategori)))) {
        const eski = AI.kb, ayni = (a, b) => a.kategori === b.kategori && norm(a.arama) === norm(b.arama) && a.renk === b.renk;
        // Kayıtlı kombinde yapılan değişiklik (parçaların yarısı aynı kaldıysa) aynı kaydı günceller; yeni bir kombin yeni kayıttır
        const ortak = eski ? j.parcalar.filter(pc => eski.slotlar.some(sl => ayni(sl.pc, pc))).length : 0, kid = eski && eski.kid && ortak >= Math.ceil(j.parcalar.length / 2) ? eski.kid : undefined;
        AI.kb = { baslik: j.baslik || "Kombinin", cins: AI.bil.cins || "", butce: +AI.bil.butce || 0, sec: false, kid,
          slotlar: j.parcalar.filter(p => PMAP[p.kategori]).map(pc => { const e = eski && eski.slotlar.find(s => ayni(s.pc, pc)); return e ? { pc: e.pc, kilit: e.kilit, u: e.u } : { pc, kilit: false, u: "" }; }) };
        if (eski) eski.slotlar.filter(s => s.kilit && !AI.kb.slotlar.some(n => ayni(n.pc, s.pc))).forEach(s => AI.kb.slotlar.push({ pc: s.pc, kilit: true, u: s.u }));   // kilitli parça kalır
        AI.m.push({ r: "a", t: j.cevap || "Kombini hazırladım.", oneriler: j.oneriler, tur: "kombin" });
        track("ai_kombin", { parca: AI.kb.slotlar.length });
      } else if (j.niyet === "kombin") { aiSoru("cins"); }
      else if (j.niyet === "urun") AI.m.push({ r: "a", t: j.cevap || "Bunları buldum.", oneriler: j.oneriler, tur: "urun", arama: j.arama || text, cins: (j.cinsiyet !== "belirsiz" ? j.cinsiyet : "") || (aiOku(text).ev ? "" : AI.bil.cins || ""), butce: j.butce || 0 });
      else AI.m.push({ r: "a", t: j.cevap || "Bunu Dipbu'da arayamıyorum; giyim, ayakkabı, aksesuar ya da ev ürünü sorabilirsin." });
    }
    AI.ist = ""; aiKaydet();
    if (routeNow().indexOf("#/ai") === 0) { render({ keepChips: true }); aiKaydir(); }
  }
  const aiKaydir = () => requestAnimationFrame(() => { const el = document.querySelector(".aim:last-of-type, .ai-yazar"); if (el && el.scrollIntoView) el.scrollIntoView({ block: "start", behavior: "smooth" }); });
  // Kombinin ilk seçimi: her parçada en iyi adaylardan, bütçe payına sığan ve mağazası farklı olan
  function kombinSec(kb, src) {
    const tw = kb.slotlar.reduce((s, x) => s + (KAT_AGIR[x.pc.kategori] || 1.5), 0), mag = {};
    kb.slotlar.forEach(s => {
      const l = kombinBul(s.pc, kb.cins, src); if (!l.length) { s.sec = 0; return; }
      if (s.u) { const i = l.findIndex(x => { const t = katCoz(x); return t && t.u === s.u; }); if (i >= 0) { s.sec = i; mag[l[i].s] = (mag[l[i].s] || 0) + 1; return; } }
      const cap = kb.butce > 0 ? kb.butce * (KAT_AGIR[s.pc.kategori] || 1.5) / tw : Infinity;
      let en = -1, ep = -1e9;
      l.slice(0, 12).forEach((x, i) => { const p = (12 - i) - 3 * (mag[x.s] || 0) - (x.eff > cap ? 100 : 0); if (p > ep) { ep = p; en = i; } });
      if (ep < -50) en = l.reduce((b, x, i) => x.eff < l[b].eff ? i : b, 0);   // hepsi bütçe payının üstünde: en ucuzu
      s.sec = en; mag[l[en].s] = (mag[l[en].s] || 0) + 1;
    });
  }
  function kombinKaristir(kb, src) {
    kb.slotlar.forEach(s => { if (s.kilit) return; const l = kombinBul(s.pc, kb.cins, src); if (l.length < 2) return; let j; do { j = Math.floor(Math.pow(Math.random(), 1.6) * Math.min(12, l.length)); } while (j === s.sec && l.length > 1); s.sec = j; s.u = ""; });
  }
  const pSlotAd = s => { const a = String(s.pc.arama || ""); return a ? a.charAt(0).toLocaleUpperCase("tr-TR") + a.slice(1) : PMAP[s.pc.kategori].name; };
  function kombinPano(kb) {
    const rows = suzRows(), adOK = adlarDurum();
    const bekle = rows === null || (Array.isArray(rows) && adOK === null);
    const src = Array.isArray(rows) ? rows : findsRaw();
    if (!bekle && !kb.sec) { kombinSec(kb, src); kb.sec = true; }
    let top = 0, n = 0, eksik = 0; const mags = new Set();
    const kartlar = kb.slotlar.map((s, i) => {
      const ust = '<div class="ks-ust"><b>' + esc(pSlotAd(s)) + '</b><span><button class="ks-ic' + (s.kilit ? " on" : "") + '" data-kskilit="' + i + '" aria-pressed="' + !!s.kilit + '" aria-label="' + (s.kilit ? "Kilidi aç" : "Bu parçayı kilitle") + '">' + I.kilit + '</button><button class="ks-ic" data-kssil="' + i + '" aria-label="Parçayı çıkar">' + I.x + "</button></span></div>";
      if (bekle) return '<div class="ks">' + ust + ISK_KART + "</div>";
      const l = kombinBul(s.pc, kb.cins, src);
      if (!l.length) return '<div class="ks bos">' + ust + '<p class="ks-yok">Bu parçaya uyan ürün şu an yok.</p></div>';
      let j = Math.min(s.sec || 0, l.length - 1), t = katCoz(l[j]), d = 0;
      while (t === false && d++ < l.length) { j = (j + 1) % l.length; t = katCoz(l[j]); }
      s.sec = j;
      if (!t) { eksik++; return '<div class="ks">' + ust + ISK_KART + "</div>"; }
      s.u = t.u; top += t.eff; n++; mags.add(t.s);
      return '<div class="ks' + (s.kilit ? " kilit" : "") + '">' + ust + kartEtiketli(findCard(t), parcaEtiketi(s.pc, l[j])) +
        '<div class="ks-alt"><button class="ks-ok" data-ksgec="' + i + '|-1" aria-label="Önceki ürün">' + I.back + '</button><span class="ks-sira">' + (j + 1) + " / " + l.length + '</span><button class="ks-ok sag" data-ksgec="' + i + '|1" aria-label="Sonraki ürün">' + I.back + '</button><button class="ks-deg" data-ksdeg="' + i + '">Değiştir</button></div></div>';
    }).join("");
    const var_ = new Set(kb.slotlar.map(s => s.pc.kategori + "|" + norm(s.pc.arama)));
    const evMi_ = kb.slotlar.length && kb.slotlar.every(s => EVK.has(s.pc.kategori));
    const ekle = evMi_ ? "" : AI_EKLE.filter(e => !var_.has(e[2].kategori + "|" + norm(e[2].arama))).map(e => '<button class="ai-ek" data-ksekle="' + e[0] + '">+ ' + e[1] + "</button>").join("");
    return '<section class="pano" aria-label="Kombin">' +
      '<div class="pano-bas"><div><h2>' + esc(kb.baslik || "Kombinin") + "</h2><p>" + (kb.cins ? CINS_AD[kb.cins] + " · " : "") + (bekle ? "Ürünler seçiliyor…" : n + " parça" + (mags.size ? " · " + mags.size + " mağaza" : "") + (kb.butce ? " · bütçe " + tl(kb.butce) : "")) + "</p></div>" +
      (n ? '<p class="pano-top"><small>Toplam</small><b>' + tl(Math.round(top)) + "</b></p>" : "") + "</div>" +
      (kb.butce && top > kb.butce && !eksik ? '<p class="qnot">Toplam bütçeni ' + tl(Math.round(top - kb.butce)) + " aşıyor. Pahalı parçayı “Değiştir”le ucuzlatabilirsin.</p>" : "") +
      '<div class="pano-ic">' + kartlar + "</div>" +
      (ekle ? '<div class="ai-ekle"><span>Parça ekle</span>' + ekle + "</div>" : "") +
      '<div class="pano-dug"><button class="btn line" data-kskaristir>' + I.karistir + 'Karıştır</button><button class="btn line" data-kskaydet>' + I.kaydet + (kb.kid && KOMBINLER.some(k => k.id === kb.kid) ? "Kaydı güncelle" : "Kombini kaydet") + "</button></div>" +
      '<p class="note">Kilitlediğin parça karıştırınca ve kombini değiştirince kalır. Fiyat ve stok mağazanın ürün listesinden; geçerli olan mağazanın kendi sayfasıdır.</p></section>';
  }
  // AI'ın tek ürün aramasında sonuçlar: Dipbu aramasının kendisi (hiç boş kalmaz), ilk 12 ürün
  function aiUrunler(m) {
    const q = [m.arama, m.cins ? CINS_AD[m.cins].toLocaleLowerCase("tr-TR") : "", m.butce ? m.butce + " tl altı" : ""].filter(Boolean).join(" ");
    FCTX = { base: "#/", store: "", cat: "", br: "", bolum: "" }; katKaynakKur(); FCTX.dizin = true; FCTX.metin = true; FCTX.qe = null;
    const F = fNorm({ q }); let l = fApply(F);
    if (FCTX.yukleniyor) return '<div class="ai-grid">' + ISK_KART.repeat(4) + "</div>";
    const E = FCTX.qe; l = qSirala(onerilen(l, F), E ? E.Q : qParse(q));
    const kartlar = l.slice(0, 12).map(x => { const t = katCoz(x); return t ? findCard(t) : t === null ? ISK_KART : ""; }).join("");
    return (E && E.not ? '<p class="qnot">' + E.not + "</p>" : "") + (kartlar ? '<div class="ai-grid">' + kartlar + "</div>" : "") +
      '<a class="btn line block" href="' + findsLink(F) + '">Hepsini gör (' + l.length.toLocaleString("tr-TR") + " ürün)</a>";
  }
  const aiYazar = (ph, ilk) => '<form class="ai-yazar' + (ilk ? " ilk" : "") + '" data-aiform><textarea id="aiq" rows="1" maxlength="500" placeholder="' + esc(ph) + '" aria-label="Dipbu AI\'a yaz" enterkeyhint="send"></textarea>' +
    '<button type="button" class="ai-kam" data-foto aria-label="Fotoğrafla kombin bul">' + I.cam + '</button><button type="submit" class="ai-gon" aria-label="Gönder">' + I.gonder + "</button></form>";
  function scrAI() {
    const yeni = AI.m.length ? '<button class="icon-btn" data-aiyeni aria-label="Yeni sohbet">' + I.yeni + "</button>" : "";
    const head = '<header class="appbar ai-bar"><div class="appbar-in"><h1 class="ai-h">' + I.spark + "Dipbu AI</h1>" + yeni + profBtn() + "</div></header>";
    if (!AI.m.length) return { tab: "ai", html: head + '<section class="ai-hero"><h2>Ne arıyorsun?</h2><p>Anlat; gerekirse birkaç şey soralım, ürünleri Dipbu\'daki mağazalardan seçip kombin kuralım.</p>' +
      aiYazar("Ör. sade bir mezuniyet kombini", true) +
      '<button class="ai-foto" data-foto><span class="ai-foto-i">' + I.cam + "</span><span><b>Fotoğraftan kombin bul</b><small>Beğendiğin bir kombinin fotoğrafını yükle; parçalarını numaralayıp mağazalarımızda bulalım.</small></span>" + I.chev + "</button>" +
      '<div class="ai-ornek"><p>Örnekler</p>' + AI_ORNEK.map(o => '<button class="ai-cip" data-aigonder="' + esc(o) + '">' + esc(o) + "</button>").join("") + "</div>" +
      '<p class="note">Dipbu AI istediğini anlar, ürünleri Dipbu\'daki mağazaların güncel listelerinden seçer. Fiyat ve stok mağazada değişebilir.</p></section>' };
    let sonKombin = -1, sonUrun = -1; AI.m.forEach((m, i) => { if (m.tur === "kombin") sonKombin = i; if (m.tur === "urun") sonUrun = i; });
    const sonA = AI.m.length - 1;
    const balon = AI.m.map((m, i) => {
      if (m.r === "k") return '<div class="aim k"><p>' + esc(m.t) + "</p></div>";
      const soru = m.soru && !m.cevaplandi ? '<div class="ai-sec">' + m.soru.secenek.map(s => '<button class="ai-cip" data-aicev="' + m.soru.alan + "|" + s[0] + "|" + esc(s[1]) + '">' + esc(s[1]) + "</button>").join("") + "</div>" : "";
      const ek = i === sonKombin && AI.kb ? kombinPano(AI.kb) : i === sonUrun && m.tur === "urun" ? aiUrunler(m) : "";
      const on = i === sonA && m.oneriler && m.oneriler.length ? '<div class="ai-sec">' + m.oneriler.map(o => '<button class="ai-cip ince" data-aigonder="' + esc(o) + '">' + esc(o) + "</button>").join("") + "</div>" : "";
      return '<div class="aim a' + (m.hata ? " hata" : "") + '"><p><span class="ai-ik">' + I.spark + "</span>" + esc(m.t) + "</p>" + soru + ek + on + "</div>";
    }).join("") + (AI.bekliyor ? '<div class="aim a yaziyor" aria-live="polite"><p><span class="ai-ik">' + I.spark + '</span>' + (AI.kb ? "Kombini güncelliyorum" : "İsteğini parçalara ayırıyorum") + '<i class="nokta"><b></b><b></b><b></b></i></p></div>' : "");
    return { tab: "ai", html: head + '<div class="ai-akis">' + balon + "</div>" + aiYazar(AI.kb ? "Değiştir: saat ekle, renk…" : "Bir şey daha sor…", false) };
  }
  // Kombin parçasını değiştir: o parçanın adayları bir sayfada; dosyaları inene kadar kısa bekleme
  async function kombinSecenek(i) {
    const kb = AI.kb, s = kb && kb.slotlar[i]; if (!s) return;
    const rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw(), l = kombinBul(s.pc, kb.cins, src).slice(0, 24);
    for (let d = 0; d < 24 && l.some(x => katCoz(x) === null); d++) { if (d === 2) toast("Seçenekler yükleniyor…"); await new Promise(r => setTimeout(r, 250)); }
    const kart = (x, j) => { const t = katCoz(x); if (!t) return "";
      return '<button class="ksa' + (j === s.sec ? " on" : "") + '" data-kssec="' + i + "|" + j + '" aria-pressed="' + (j === s.sec) + '">' + (t.img ? '<img src="' + esc(kucukGorsel(t.img)) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "<span></span>") +
        "<b>" + esc(t.b) + "</b><small>" + esc(t.n) + "</small><em>" + tlx(t.eff) + (t.pct > 0 ? " · %" + t.pct : "") + "</em></button>"; };
    openSheet('<h2 id="sheet-t">' + esc(pSlotAd(s)) + "</h2><p>" + l.length + " seçenek · en uygunu önde</p><div class=\"ksa-g\">" + l.map(kart).join("") + "</div>" +
      '<button class="btn block ghost" data-close-sheet>Kapat</button>');
  }
  if (window.DIPBU_TEST) window.DIPBU_TEST.ai = { durum: () => AI, gonder: aiGonder };
  if (window.DIPBU_TEST) window.DIPBU_TEST.kombin = resim => { KOMBIN = { resim: resim || "data:image/jpeg;base64,AA==", durum: "yukleniyor", t0: Date.now() }; if (routeNow().indexOf("#/kombin") === 0) render({ scroll: 0 }); else go("#/kombin"); kombinSor(KOMBIN); };
  /* ===== Arama önerileri: yazarken kutunun altında kategori, mağaza ve marka kısa yolları; boşken son aramalar ve fotoğrafla arama ===== */
  function qOneriHtml(v) {
    const Q = qParse(v), ws = qTokens(Q), satir = (h, ad, alt, ik) => '<a class="qo" href="' + h + '">' + (ik || I.search) + '<span class="qo-ad">' + ad + (alt ? "<small>" + esc(alt) + "</small>" : "") + "</span></a>";
    if (!v.trim()) {
      return '<button class="qo" data-foto>' + I.cam + '<span class="qo-ad">Fotoğrafla kombin bul<small>Fotoğraftaki parçaları mağazalarımızda arar</small></span></button>' +
        recent.slice(0, 5).map(r => '<a class="qo" href="#/?q=' + encodeURIComponent(r) + '" data-qson>' + I.clock + '<span class="qo-ad">' + esc(r) + "</span></a>").join("");
    }
    const uy = hay => ws.length && ws.every(w => (" " + hay).includes(" " + w));
    const cinsAd = Q.g ? WHO.find(w => w[0] === Q.g)[1] + " · " : "", cinsY = Q.g ? "/" + Q.g : "";
    let kat = PRODUCTS.filter(p => p.g !== "kart" && PMAP[p.k] && uy(norm(p.name + " " + (SYN[p.k] || ""))));
    if (!kat.length && ws.length === 1 && ws[0].length >= 4) { const w = ws[0], m = ws[0].length >= 7 ? 2 : 1; kat = PRODUCTS.filter(p => PMAP[p.k] && norm(p.name + " " + (SYN[p.k] || "")).split(/[^a-z0-9]+/).some(t => t.length >= 4 && qMesafe(w, t.slice(0, w.length + 1), m) <= m)); }
    const magaza = Object.keys(BRANDS).filter(k => katTotal(k) > 0 && uy(norm(BRANDS[k].name)));
    const mr = (pBrandsTam() || pBrands()).filter(e => uy(norm(e.name)) && !magaza.some(k => bslug(BRANDS[k].name) === e.k)).sort((a, b) => b.n - a.n);
    const aiSatir = aiOku(v).kombin || v.trim().split(/\s+/).length >= 4 ? '<button class="qo" data-aigonder="' + esc(v.trim()) + '">' + I.spark + '<span class="qo-ad">Dipbu AI\'a sor<small>\u201c' + esc(v.trim()) + "\u201d için kombin ya da ürün seçsin</small></span></button>" : "";
    if (!kat.length && !magaza.length && !mr.length) return aiSatir;   // kısa yol yoksa sonuçlar zaten altta
    return aiSatir + satir(findsLink(fNorm({ q: v }), { q: v, n: 0 }), "\u201c" + esc(v.trim()) + "\u201d ara", "", I.search) +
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
    return { tab: "dipbu", html: appbarFind("Nevresim, havlu, tabak ara", L.v.q, "") + kimSekme(F) + (F.q || fCount(F) ? "" : evKisayol()) + L.html + magRail + footerLinks() };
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
  function katKisayol(F) {
    const say = {}, img = {};
    findsRaw().forEach(x => { if (evMi(x) || !kimeUyar(x, F.k)) return; say[x.p] = (say[x.p] || 0) + 1; if (!img[x.p] && x.img) img[x.p] = x.img; });
    const keys = Object.keys(say).filter(k => PMAP[k]).sort((a, b) => say[b] - say[a]);
    if (keys.length < 4) return "";
    const dk = deckList(), foto = u => u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
    return '<div class="kbub" aria-label="Kategoriler">' +
      (dk.length ? '<a class="kb kdk" href="#/kaydir"><i>' + foto((dk.find(x => x.img) || {}).img) + '<em aria-hidden="true">' + I.heart + "</em></i><span>Sırayla keşfet</span></a>" : "") +
      keys.map(k => { const g = katGorsel(k, 1);   // kategori görseli (ürün fotoğrafı değil); yoksa ürün fotoğrafı
        return '<a class="kb" href="#/urun/' + k + '"><i' + (g ? ' class="kg"' : "") + ">" + (g ? '<img src="' + g + '" alt="" loading="lazy" decoding="async">' : foto(img[k])) + "</i><span>" + esc(PMAP[k].name) + "</span></a>"; }).join("") + "</div>";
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
        ? '<span class="p-price"><s>' + tlx(x.ref || x.old) + '</s> <span class="pl">' + tlx(x.now) + '</span> <span class="pbk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></span></span>"
        : '<span class="p-price">' + ((x.ref || x.old) > x.eff ? "<s>" + tlx(x.ref || x.old) + "</s> " : "") + "<b>" + tlx(x.eff) + "</b></span>") + szRow(x, null, true) + "</div></article>";
  }
  function scrDeck() {
    const l = deckList(), all = finds().length;
    if (!l.length) return { noTab: true, html: appbarBack("Sırayla keşfet", "#/") + '<div class="empty"><h2>' + (all ? "Hepsine baktın" : "Bugün listelenecek ürün yok") + "</h2><p>" +
      (all ? "Bugünkü " + all.toLocaleString("tr-TR") + " ürünün tamamını gördün. Liste günde 4 kez yenilenir; yeni ürünler geldikçe burada görünür." : "Liste yenilendiğinde ürünler burada görünür.") + "</p>" +
      (all ? '<button class="btn" data-deck-reset>Baştan başla</button>' : "") + '<a class="btn line" href="#/" style="margin-top:10px">Listeye dön</a></div>' };
    return { noTab: true, html: appbarBack("Sırayla keşfet", "#/", '<a class="icon-btn cart-btn" href="#/sepet" aria-label="Sepetim">' + I.bag + (cart.length ? '<i class="cart-n">' + cart.length + "</i>" : "") + "</a>") +
      '<div class="deck-wrap"><div class="deck" id="deck">' + (l[1] ? deckCard(l[1], false) : "") + deckCard(l[0], true) + "</div>" +
      '<p class="deck-hint">Sağa kaydır: favorilere · Sola: geç · Aşağı: sepete · Dokun: ürün detayı</p>' +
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
    return '<div class="foot-brand"><img src="/assets/logo.svg" alt="Dipbu" width="54" height="24"><span>Dipbu\'da buldum.</span></div><nav class="foot-social" aria-label="Sosyal medya"><a href="https://www.instagram.com/dipbu.app/" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@dipbu.app" target="_blank" rel="noopener">TikTok</a><a href="https://x.com/dipbuapp" target="_blank" rel="noopener">X</a><a href="https://www.facebook.com/profile.php?id=61597221013801" target="_blank" rel="noopener">Facebook</a></nav><nav class="foot-links" aria-label="Site bilgileri"><a href="#/kampanyalar">Kampanyalar ve kuponlar</a><a href="#/hakkinda">Hakkımızda</a><a href="#/gizlilik">Gizlilik</a><a href="#/kosullar">Kullanım koşulları</a></nav>';
  }

  /* ================= Ekranlar ================= */

  // --- Karşılama: 2 adım, ikisinde de "Geç" ---
  function scrWelcome(step) {
    if (step === 2) {
      tmpPerks = tmpPerks || new Set(userPerks);
      const n = tmpPerks.size;
      return { noTab: true, noBar: true, html:
        '<div class="onb"><div class="onb-top"><button class="icon-btn" data-step="1" aria-label="Geri">' + I.back + '</button><div class="dots" aria-label="Adım 2 / 2"><i></i><i class="on"></i></div><button class="skip" data-finish="skip">Geç</button></div>' +
        '<div class="onb-body"><div class="onb-hero" style="padding-top:0"><h1>Kartın ya da üyeliğin var mı?</h1><p>İşaretlediklerine özel indirimleri ayrıca gösterelim. Seçmek zorunda değilsin, sonra da değiştirebilirsin.</p></div>' +
        '<div style="margin-top:22px">' + perkChips(tmpPerks, "data-tperk", false) + "</div></div>" +
        '<div class="onb-foot"><button class="btn block accent" data-finish="save" id="finish-btn">' + (n ? "Bitir (" + n + " seçili)" : "Seçmeden devam et") + "</button><small>Kişisel bilgi ya da kart numarası istemiyoruz. Seçimlerin sadece bu cihazda kalır.</small></div></div>" };
    }
    const brandN = brandsOf(ITEMS).length;
    return { noTab: true, noBar: true, html:
      '<div class="onb"><div class="onb-top"><div class="dots" aria-label="Adım 1 / 2"><i class="on"></i><i></i></div><button class="skip" data-finish="skip">Geç</button></div>' +
      '<div class="onb-body"><div class="onb-hero"><img class="bm" src="/assets/favicon.svg" alt="" width="64" height="64"><h1>Giyimden takıya, indirimler tek yerde</h1><p>' + brandN + ' mağazanın güncel kampanyaları. Ne almak istediğini seç, nerede indirimde olduğunu gör.</p></div>' +
      '<ul class="onb-points"><li><span>' + I.grid + '</span>Ürüne göre bak: mont, bot, takı, parfüm…</li><li><span>' + I.bell + '</span>Bitmeden ya da başlarken hatırlatma al</li><li><span>' + I.card + '</span>Kartına ve operatörüne özel indirimleri gör</li></ul>' +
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
  const KAT_GORSEL = new Set(["mont", "triko", "sweat", "tisort", "gomlek", "bluz", "pantolon", "elbise", "ceket", "takim", "tesettur", "ayakkabi", "bot", "canta", "icgiyim", "corap", "pijama", "spor", "malzeme", "taki", "aksesuar", "kozmetik", "evyatak", "evbanyo", "evsofra", "evmutfak", "evtekstil", "evdekor"]);
  const katGorsel = (k, kucuk) => KAT_GORSEL.has(k) ? "/assets/kat/" + (kucuk ? "k/" : "") + k + ".webp?v=1" : "";
  // Görselde ürünün durduğu yer: dar ya da uzun karoda kırpılırken ürün ortada kalsın (tools/gorsel ile aynı noktalar)
  const KAT_ODAK = {mont:"30% 52%",triko:"57% 58%",sweat:"60% 55%",tisort:"54% 48%",gomlek:"52% 45%",bluz:"55% 45%",pantolon:"68% 42%",elbise:"41% 47%",ceket:"50% 47%",takim:"56% 50%",tesettur:"62% 52%",ayakkabi:"62% 58%",bot:"55% 55%",canta:"68% 50%",icgiyim:"62% 48%",corap:"55% 62%",pijama:"58% 58%",spor:"55% 60%",malzeme:"62% 58%",taki:"50% 57%",aksesuar:"47% 52%",kozmetik:"47% 60%",evyatak:"58% 55%",evbanyo:"58% 60%",evsofra:"62% 62%",evmutfak:"62% 60%",evtekstil:"62% 58%",evdekor:"64% 58%"};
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
      (keys.length ? '<div class="kt-bas ust"><a class="kt-hep" href="#/">Bütün ürünler<small>Dipbu\'nun ölçtüğü indirimler önce</small>' + I.chev + "</a></div>" + katKarolar(keys)
        : empty("", "Bu seçimde ürün yok", "“Hepsi”ni seçersen bütün kategorileri görürsün.")) + evBolum };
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
  function scrPBrands() {
    const tam = pBrandsTam(), l = (tam || pBrands()).slice().sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "tr"));
    const brIMG = {}; findsRaw().forEach(x => { const k = bslug(x.b); if (x.img && !brIMG[k]) brIMG[k] = x.img; });
    return { tab: "kategoriler", html: appbarRoot("Kategoriler") + catSeg("mar") + kimSekmeGlobal() +
      '<div class="pad" style="margin:12px 0 6px"><label class="search-field">' + I.search + '<span class="sr">Marka ara</span><input type="search" id="brand-filter" placeholder="Marka ara (' + l.length + ' marka)" autocomplete="off"></label></div>' +
      (l.length ? '<div class="list pbr" id="brand-list">' + l.map(e => '<a class="store" data-name="' + esc(norm(e.name)) + '" href="#/indirim/' + e.k + '">' +
          '<span class="brim">' + (brIMG[e.k] ? '<img src="' + esc(brIMG[e.k]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : '<i>' + esc(e.name.slice(0, 2).toLocaleUpperCase("tr")) + "</i>") + "</span>" +
          '<span class="s-main"><span class="s-nm">' + esc(e.name) + '</span><br><span class="s-sub">' + (tam ? "<b>" + e.n.toLocaleString("tr-TR") + "</b> ürün" + (e.pct ? ", %" + e.pct + "'e varan indirim" : "") + " · " : "") +
          [...e.st].map(s2 => esc(BRANDS[s2].name)).join(", ") + "</span></span>" + I.chev + "</a>").join("") + '<p class="count" id="brand-empty" hidden>Bu adla marka yok.</p></div>'
        : empty("", "Bu seçimde marka yok", "“Hepsi”ni seçersen bütün markaları görürsün.")) +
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
    return { tab: "kategoriler", html: appbarFind(p.name + " içinde ara", L.v.q, "#/kategoriler") +
      '<div class="lhead"><h1>' + esc(p.name) + "</h1></div>" + kimSekme(F) + L.html +
      campNote(esc(p.name) + " kampanyası olan mağazalar", camps, null, false) };
  }

  // --- Mağazalar ---
  function storeRow(k) {
    const live = liveFor(k), soon = ITEMS.filter(c => c.brand === k && c.st.kind === "soon");
    const maxPct = live.reduce((m, c) => Math.max(m, c.pct || 0), 0);
    const anyLive = ITEMS.some(c => c.brand === k && isLive(c) && perkOK(c));
    const nn = newIn(live);
    const sub = live.length ? "<b>" + live.length + "</b> kampanya" + (maxPct ? ", %" + maxPct + "'e kadar" : "")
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
  const kargoKisa = k => { const g = KARGO[k]; if (!g) return ""; if (g.all) return "Kargo her siparişte ücretsiz"; return g.free ? tl(g.free) + (g.ust ? " üzeri" : " ve üzeri") + " kargo ücretsiz" : ""; };
  function scrStores() {
    const ps = prodStores(), maxP = {};
    finds().forEach(x => { maxP[x.s] = Math.max(maxP[x.s] || 0, x.pct); });
    const urun = ps.reduce((n, e) => n + katTotal(e[0]), 0), dip = ps.reduce((n, e) => n + e[1], 0);
    // Sakin liste: tek renk ailesi, marka rengi yalnızca logoda; bilgi iki kısa satırda
    const kart = ([k, n]) => {
      const b = BRANDS[k], top = katTotal(k), kg = kargoKisa(k);
      const ust = n ? '<b>' + n.toLocaleString("tr-TR") + "</b> indirimli" + (maxP[k] ? " · %" + maxP[k] + "'e kadar" : "") : "Şu an indirimli ürün yok";
      const alt = [top ? top.toLocaleString("tr-TR") + " ürün" : "", kg.replace(/ kargo ücretsiz$/, " kargo bedava")].filter(Boolean).join(" · ");
      return '<li class="mrow"><a href="#/marka/' + k + '">' + logoOpen(k, " mr-logo") + "</span>" +
        '<span class="mr-tx"><span class="mr-nm">' + esc(b.name) + '</span><span class="mr-a">' + ust + "</span>" +
        (alt ? '<span class="mr-b">' + esc(alt) + "</span>" : "") + "</span></a>" +
        '<button class="star-btn mr-star' + (favs.has(k) ? " on" : "") + '" data-fav="' + k + '" aria-pressed="' + favs.has(k) + '" aria-label="' + esc(b.name) + ' favori">' + I.star + "</button></li>";
    };
    return { tab: "kategoriler", html: appbarRoot("Kategoriler") + catSeg("mag") +
      '<p class="mc-ozet">' + ps.length + " mağaza · " + (window.KATINDEX ? urun.toLocaleString("tr-TR") + " ürün · " : "") + dip.toLocaleString("tr-TR") + " indirimli</p>" +   // toplam ürün dizin gelince yazılır (0 görünmesin)
      '<ul class="mlist">' + ps.map(kart).join("") + "</ul>" };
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
      campNote(esc(b.name) + " kampanya ve kuponları", camps, { noLogo: true }, false) +
      (hidden ? '<p class="note">Bu mağazanın ' + hidden + ' kart/üyelik kampanyası daha var. <a href="#/sana-ozel">Kartını seçersen</a> görünür.</p>' : "") +
      (b.kind === "ev" ? "" : kimSekme(F)) + L.html +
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
        (l.length ? list(l) : deals.length ? '<p class="note" style="margin-top:10px">Bu karta özel mağaza kampanyası şu an yok; yukarıdaki ödül, mağazanın kendi indirimiyle birlikte de kazanılabilir.</p>'
          : empty("🕊️", "Şu an aktif kampanya yok", "Yeni kampanya geldiğinde burada görünecek.")) + "</section>";
    }).join("");
    const editing = !userPerks.size || params.duzenle === "1";
    const summary = '<div class="sel-card"><div class="sel-top"><b>Seçtiklerin</b><a class="link-btn" href="#/sana-ozel?duzenle=1">Düzenle</a></div><div class="sel-tags">' +
      order.filter(k => userPerks.has(k)).map(k => '<span class="sel-tag">' + esc(PERKS[k].name) + "</span>").join("") + "</div></div>";
    const picker = '<p class="count" style="padding-top:14px">Sahip olduklarına dokun; sadece senin kullanabileceğin kampanyalar listelensin.</p>' +
      '<div style="margin-top:6px">' + perkChips(userPerks, "data-perk", true) + "</div>" +
      (userPerks.size && params.duzenle === "1" ? '<div class="pad" style="margin-top:16px"><a class="btn block" href="#/sana-ozel">Tamam, ' + perkCount() + " kampanyayı gör</a></div>" : "");
    return { tab: "sana", html: appbarRoot("Sana özel") +
      (editing ? picker : summary) +
      (editing && params.duzenle === "1" ? "" : sections) + (sections ? "" : empty("👆", "Yukarıdan seç", "Örneğin <b style=\"display:inline\">Turkcell</b>'e dokun, Turkcell'lilere özel indirimler burada listelensin.")) +
      '<p class="note">DenizBank kredi kartları 6 Aralık 2026 itibarıyla Maximum programında; DenizBank kartın varsa Maximum seçeneğini işaretle. Turkcell kampanyalarında operatörün sitesinde bitiş tarihi yazmıyor; mağazada sormanı öneririz. Taksit kampanyaları indirim değil, ödeme kolaylığıdır. Seçimlerin sadece bu cihazda saklanır.</p>' };
  }

  // --- Favoriler: Kampanyalarım · Mağazalarım · Ürünlerim ---
  /* Paylaşılan favoriler: bağlantıdaki ürünler güncel fiyat ve stokla. Dipbu listesindeki ürün hemen, katalog ürünü
     (adreste mağaza ve kategorisiyle gelir) dosyası inince görünür. Açan kişi tek dokunuşla kendi favorilerine ekler. */
  function payCoz(pay) {
    findsRaw(); let bekle = false;
    const parca = String(pay || "").split("~").filter(Boolean).slice(0, 60).map(t => t.split("."));
    const l = parca.map(([id, s2, p]) => {
      let x = FBYID[id] || KBYID[id] || null;
      if (!x && BRANDS[s2] && PMAP[p]) { if (!window.KATINDEX) { katIndex(); bekle = KS.index !== "bad"; } else if (katNeed(s2, p, 0)) x = KBYID[id] || null; else if (katYukleniyor(s2, p)) bekle = true; }
      return x;
    }).filter(Boolean);
    return { l, bekle, yok: parca.length - l.length };
  }
  function scrPaylasilan(params) {
    const r = payCoz(params.pay), hepsiBende = r.l.length && r.l.every(x => likes.has(x.u));
    return { tab: "fav", html: appbarBack("Paylaşılan favoriler", "#/favoriler") +
      (r.l.length ? '<p class="lsay"><b>' + r.l.length + "</b> ürün, güncel fiyat ve stokla" + (r.bekle ? "; diğerleri yükleniyor…" : "") + '</p><div class="pgrid">' + r.l.map(x => findCard(x)).join("") + "</div>" +
          '<div class="pad" style="margin-top:16px">' + (hepsiBende ? '<p class="count">Hepsi favorilerinde.</p>' : '<button class="btn block line" data-fav-hepsi="' + esc(params.pay) + '">' + I.heart + " Hepsini favorilerime ekle</button>") + "</div>"
        : r.bekle ? '<p class="count" style="padding-top:18px">Ürünler yükleniyor…</p>' : empty("", "Bu listedeki ürünler artık yok", "İndirimleri bitmiş ya da stokları tükenmiş olabilir.", "#/", "Ürünlere göz at")) +
      (r.yok && !r.bekle && r.l.length ? '<p class="note">' + r.yok + " ürün artık listede değil (indirimi bitmiş ya da stoğu tükenmiş olabilir).</p>" : "") };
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
    const liked = [...likes].map(u => byU[u] || katCanli(u)).filter(Boolean).reverse(), bekleyenL = [...likes].filter(u => !byU[u] && katBekliyor(u)).length, goneL = likes.size - liked.length - bekleyenL;
    const keys = [...saved];
    const liveSaved = keys.map(k => BYKEY[k]).filter(c => c && c.st.kind !== "expired").sort(byEnd);
    const gone = keys.length - liveSaved.length;
    const favStores = Object.keys(BRANDS).filter(k => favs.has(k)).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const watchList = [...watch].filter(k => PMAP[k]);
    const shareBtn = seg === "kampanya" && liveSaved.length ? '<button class="icon-btn" data-share-list aria-label="Listeyi paylaş">' + I.share + "</button>"
      : seg === "urun" && liked.length ? '<button class="icon-btn" data-share-favs aria-label="Favorilerimi paylaş">' + I.share + "</button>" : "";
    let body;
    if (seg === "kombin") {
      body = KOMBINLER.length ? '<p class="fcount"><b>' + KOMBINLER.length + "</b> kayıtlı kombin. Açınca ürünler güncel fiyat ve stokla yeniden kurulur.</p>" + '<div class="kk-liste">' + KOMBINLER.map(kombinKarti).join("") + "</div>"
        : empty("", "Henüz kayıtlı kombinin yok", "Dipbu AI'da bir kombin kur, panodaki “Kombini kaydet”e dokun. Her kombin burada ayrı durur; ürün favorilerine karışmaz.", "#/ai", "Kombin kur");
    } else if (seg === "kampanya") {
      body = liveSaved.length ? list(liveSaved) +
          '<div class="pad" style="margin-top:14px"><button class="btn block line" data-share-list>' + I.share + " Listeyi paylaş (WhatsApp vb.)</button></div>"
        : empty("♡", "Henüz kayıtlı kampanya yok", "Bir kampanyayı açıp “Kaydet”e dokun; burada toplansın, istersen WhatsApp'tan paylaş.", "#/kampanyalar", "Kampanyalara göz at");
      if (gone) body += '<p class="note">' + gone + ' kaydının süresi doldu. <button class="link-btn" data-clear-gone>Temizle</button></p>';
    } else if (seg === "magaza") {
      body = favStores.length ? '<div class="list">' + favStores.map(storeRow).join("") + "</div>"
        : empty("☆", "Favori mağazan yok", "Mağaza sayfasındaki yıldıza dokun; mağaza burada dursun.", "#/magazalar", "Mağazalara git");
    } else {
      body = (liked.length ? '<p class="fcount"><b>' + liked.length + '</b> favori ürün, güncel fiyat ve stokla</p><div class="pgrid">' + liked.map(x => findCard(x)).join("") + "</div>" +
          '<div class="pad" style="margin-top:16px"><button class="btn block line" data-share-favs>' + I.share + " Favorilerimi paylaş</button></div>"
        : empty("", "Henüz favori ürünün yok", "Beğendiğin ürünün üzerindeki kalbe dokun; güncel fiyatı ve stoktaki bedenleriyle burada dursun.", "#/", "Ürünlere göz at")) +
        (goneL ? '<p class="note">' + goneL + ' favorin artık listede değil (indirimi bitmiş ya da stoğu tükenmiş olabilir). <button class="link-btn" data-clear-likes>Temizle</button></p>' : "");
    }
    const seg3 = [["urun","Ürünler",liked.length,"#/favoriler"],["kombin","Kombinler",KOMBINLER.length,"#/favoriler?s=kombin"],["magaza","Mağazalar",favStores.length,"#/favoriler?s=magaza"],["kampanya","Kampanyalar",liveSaved.length,"#/favoriler?s=kampanya"]];
    return { tab: "fav", html: appbarRoot("Favoriler", shareBtn) +
      '<div class="chips">' + seg3.map(([k, l, n, h]) => '<a class="chip' + (seg === k ? " on" : "") + '" href="' + h + '">' + l + ' <span class="n">' + n + "</span></a>").join("") + "</div>" + body };
  }

  // --- Arama ---
  function searchResults(q) {
    const nq = norm(q.trim());
    if (!nq) {
      return '<div class="section" style="margin-top:14px">' + (recent.length ? secHead("Son aramalar", "", null) + '<div class="chips wrap" style="padding-top:0">' + recent.map(r => '<button class="chip" data-q="' + esc(r) + '">' + esc(r) + "</button>").join("") + '<button class="chip" data-clear-recent>Temizle</button></div>' : "") +
        secHead("Popüler aramalar", "", null) + '<div class="chips wrap" style="padding-top:0">' + POPULAR.map(r => '<button class="chip" data-q="' + esc(r) + '">' + esc(r) + "</button>").join("") + "</div></div>";
    }
    const words = nq.split(/\s+/);
    const pMatch = PRODUCTS.filter(p => words.every(w => norm(p.name + " " + (SYN[p.k] || "")).includes(w)));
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
      '<label class="search-field" style="margin:0 8px 0 10px">' + I.search + '<span class="sr">Ara</span><input type="search" id="q" value="' + esc(q) + '" placeholder="Mont, bot, takı, mağaza ara…" autocomplete="off" enterkeyhint="search"></label>' +
      '<button class="clear-btn" data-clear-q aria-label="Aramayı temizle"' + (q ? "" : " hidden") + ">" + I.x + "</button></div></header>" +
      '<div id="results">' + searchResults(q) + "</div>", after: () => { const el = document.getElementById("q"); if (el && !q) setTimeout(() => el.focus(), 60); } };
  }

  // --- Kuponlar ---
  const WELCOME_RE = /ilk (alışveriş|sipariş)|yeni üye|uygulamada|uygulamaya özel|üyelikle/i;
  function couponCard(c) {   // bilet: üstte kampanya, delikli çizginin altında sarı koçan (kod)
    const w = whenText(c), aff = c.aff || c.b.aff;
    return '<div class="coupon"><a class="cp-top" href="#/kampanya/' + c.key + '">' + logoOpen(c.brand, " sm") + '</span><span class="cp-nm">' + esc(c.b.name) + '</span><span class="cp-bd fig">' + fig(c.badge) + "</span></a>" +
      '<p class="cp-tt">' + esc(c.title) + "</p>" +
      '<div class="cp-meta"><span class="cp-when d-when ' + w.cls + '">' + w.t + '</span><span class="cp-ch">' + CH[c.channel] + "</span></div>" +
      '<div class="cp-stub"><div class="cp-code"><code>' + esc(c.code) + '</code><button class="copy-btn" data-copy="' + esc(c.code) + '">Kopyala</button></div>' +
      '<a class="btn block" href="' + esc(outUrl(c)) + '" target="_blank" rel="' + relOut(aff) + '" data-copygo="' + esc(c.code) + '" data-out="' + c.brand + '" data-ck="' + c.key + '">Kopyala ve mağazaya git ' + I.ext + "</a></div></div>";
  }
  function scrCoupons() {
    const codes = ITEMS.filter(c => c.code && isLive(c) && genOK(c)).sort((a, b) => (favs.has(b.brand) - favs.has(a.brand)) || byEnd(a, b));
    const welcome = ITEMS.filter(c => !c.code && isLive(c) && vis(c) && (c.type === "kupon" || WELCOME_RE.test(c.title))).sort((a, b) => (favs.has(b.brand) - favs.has(a.brand)) || byEnd(a, b));
    return { tab: "kesfet", html: appbarBack("Kuponlar", "#/") +
      (topTactics().length ? '<div class="section" style="margin-top:14px"><a class="banner" href="#/taktikler"><span class="b-ic">' + I.bulb + '</span><span class="b-tx"><b>Kodu indirimle birleştir</b><span>Günün en akıllı alışverişi: birlikte geçerli kampanyalar</span></span>' + I.chev + "</a></div>" : "") +
      '<p class="count" style="padding-top:14px"><b>' + codes.length + "</b> kupon kodu, " + brandsOf(codes).length + " mağazada. Kodu kopyala, mağazanın sepetindeki “indirim kodu” alanına yapıştır.</p>" +
      '<section class="section" style="margin-top:6px">' + secHead("Kod ile indirim", "Favori mağazaların en üstte, sonra bitişi en yakın olan") +
        (codes.length ? '<div class="coupons">' + codes.map(couponCard).join("") + "</div>" : empty("🏷️", "Şu an geçerli kod yok", "Yeni kod geldiğinde burada görünecek.")) + "</section>" +
      (welcome.length ? '<section class="section">' + secHead("Yeni üyeye ve uygulamaya özel", "Kod gerekmez; üye olunca ya da uygulamada otomatik uygulanır") + list(welcome) + "</section>" : "") +
      '<p class="note">Türkiye\'de mağazaların çoğu indirimi kod istemeden sepette otomatik uygular; bu yüzden kod sayısı sınırlıdır. Kullanım koşulu ve alt limit mağazaya göre değişir.</p>' };
  }

  // --- Haftanın akıllı alışverişleri ---
  function scrTactics() {
    const l = topTactics(), t0 = CTX.t0, t6 = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 6);
    return { tab: "kesfet", html: appbarBack("Akıllı alışveriş", "#/") +
      '<div class="hello"><h2>Günün en akıllı alışverişi</h2><p>' + fLong(t0) + ", " + (gender !== "all" ? GENDER_LABEL[gender] + " için" : "herkes için") + "</p></div>" +
      (l.length ? '<div class="hero-sec" style="margin-top:14px">' + tacticHero(l[0], "Bugün en çok kazandıran") + (l.length > 1 ? '<div class="list">' + l.slice(1).map((t, i) => tacticRow(t, i + 1)).join("") + "</div>" : "") + "</div>" : empty("", "Bugün uygun öneri yok", "Birlikte geçerli kampanya bulunca burada göstereceğiz.")) +
      (!userPerks.size ? '<div class="section" style="margin-top:14px"><a class="banner" href="#/sana-ozel"><span class="b-ic">' + I.card + '</span><span class="b-tx"><b>Turkcell, Hopi, kart avantajını da kat</b><span>Seçersen, birlikte geçerli olanlar önerilere eklenir</span></span>' + I.chev + "</a></div>" : "") +
      '<div class="why" style="margin-top:18px"><b>Nasıl seçiyoruz?</b>Yalnızca mağazanın ya da kartın kendi sayfasında birlikte geçerli olduğu açıkça yazan kampanyaları birleştiriyoruz (“tüm indirimlere ek” gibi) ve bunu en geç 7 günde bir yeniden kontrol ediyoruz. “Varan” oranları birbiriyle çarpıp toplam oran göstermiyoruz. Birlikte kullanılıp kullanılamadığı belli olmayan kampanyaları asla birleştirmiyoruz. İçindeki bir kampanya bittiğinde taktik listeden kalkar. Sıralama örnek sepetteki toplam indirime göredir; 1. öneri en çok kazandıranıdır. Sana özel bölümünde seçtiğin kart ve üyeliklerden (Turkcell, Hopi…) yalnızca koşullarında “tüm indirimlere ek” yazanlar önerilere girer.</div>' +
      '<p class="note">Hesaplar örnektir ve “varan” oranların en iyi durumunu gösterir; son tutarı mağazanın sepeti belirler.</p>' };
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
      '<p class="note">' + esc(t.warn) + (flat(t) ? "" : " Hesap örnektir ve “varan” oranların en iyi durumunu gösterir; son tutarı mağazanın sepeti belirler.") + " Kampanyalar mağaza tarafından değiştirilebilir.</p>" +
      '<div class="actionbar"><div class="actionbar-in">' + (t.code ? '<button class="btn line" data-copy="' + esc(t.code) + '">Kodu kopyala</button>' : "") +
      '<a class="btn accent" href="' + esc(outUrl(t.first)) + '" target="_blank" rel="' + relOut(aff) + '"' + (t.code ? ' data-copygo="' + esc(t.code) + '"' : "") + ' data-out="' + t.brand + '" data-ck="' + t.id + '">Mağazaya git ' + I.ext + "</a></div></div>" };
  }

  // --- Tüm kampanyalar (ve "şu gün bitenler") ---
  function scrAll(params) {
    if (params.gun && /^\d{4}-\d\d-\d\d$/.test(params.gun)) {
      const d = parseDay(params.gun);
      const l = ITEMS.filter(c => vis(c) && c.st.kind === "active" && sameDay(c.st.endDate, d)).sort((a, b) => (favs.has(b.brand) - favs.has(a.brand)) || byPct(a, b));
      return { tab: "kesfet", html: appbarBack(fDay(d) + " bitenler", "#/takvim") +
        '<p class="count" style="padding-top:14px"><b>' + l.length + "</b> kampanyanın son günü " + fLong(d) + ". Favori mağazaların önce.</p>" +
        (l.length ? list(l) : empty("🗓️", "Bu güne biten kampanya yok", "", "#/takvim", "Takvime dön")) };
    }
    const only = params.t === "kupon";
    const live = ITEMS.filter(c => genOK(c) && (isLive(c) || c.st.kind === "soon") && (!only || c.code));
    const by = {}; live.forEach(c => { (by[c.brand] = by[c.brand] || []).push(c); });
    const keys = Object.keys(by).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const nCode = ITEMS.filter(c => genOK(c) && isLive(c) && c.code).length, hasProd = new Set(findsRaw().map(x => x.s));
    const group = k => {
      const l = by[k].slice().sort((a, b) => (!!b.code - !!a.code) || byPct(a, b)), codes = l.filter(c => c.code), rest = l.filter(c => !c.code);
      return '<details class="camps cg" data-name="' + esc(norm(BRANDS[k].name)) + '"><summary>' + logoOpen(k, " sm") + '</span><span class="cg-t"><span class="cg-n">' + esc(BRANDS[k].name) + "</span><small>" +
        (rest.length ? rest.length + " kampanya" : "") + (rest.length && codes.length ? ", " : "") + (codes.length ? codes.length + " kupon" : "") + "</small></span>" + I.chev + "</summary>" +
        (codes.length ? '<div class="cg-codes">' + codes.map(c => '<div class="ccrow"><span class="cccode"><code>' + esc(c.code) + '</code><button class="copy-btn" data-copy="' + esc(c.code) + '">Kopyala</button></span><a href="#/kampanya/' + c.key + '">' + esc(c.title) + "</a></div>").join("") + "</div>" : "") +
        list(rest, { noLogo: true }) +
        '<p class="note"><a href="#/marka/' + k + '">' + (hasProd.has(k) ? esc(BRANDS[k].name) + " ürünlerini gör" : esc(BRANDS[k].name) + " sayfası") + "</a></p></details>";
    };
    return { tab: "", html: appbarBack("Kampanyalar ve kuponlar", "#/profil") +
      '<div class="psearch"><label class="search-field">' + I.search + '<span class="sr">Mağaza ara</span><input type="search" id="camp-filter" placeholder="Mağaza ara" autocomplete="off" enterkeyhint="search"></label></div>' +
      '<div class="chips"><a class="chip' + (only ? "" : " on") + '" href="#/kampanyalar">Tümü <span class="n">' + ITEMS.filter(c => genOK(c) && (isLive(c) || c.st.kind === "soon")).length + '</span></a><a class="chip' + (only ? " on" : "") + '" href="#/kampanyalar?t=kupon">Yalnızca kupon kodları <span class="n">' + nCode + "</span></a>" +
      '<a class="chip" href="#/takvim">Takvim <span class="n">' + ITEMS.filter(c => genOK(c) && (c.st.kind === "soon" || (c.st.kind === "active" && c.st.endDate))).length + "</span></a></div>" +
      '<p class="count"><b>' + keys.length + "</b> mağaza. Mağazaya dokun, kampanya ve kuponlarını gör.</p>" +
      (keys.length ? '<div id="camp-list">' + keys.map(group).join("") + '</div><div id="camp-empty" hidden>' + empty("", "Mağaza bulunamadı", "Farklı bir yazım dene.") + "</div>" : empty("", "Şu an listelenen kampanya yok", "")) +
      '<p class="note">Kampanya ve kupon bilgileri mağazaların duyurularına dayanır, ' + dataDate() + " tarihinde kontrol edildi. Geçerliliğini mağazanın sitesinde doğrula.</p>" };
  }

  // --- İndirim takvimi ---
  function scrCalendar() {
    const t0 = CTX.t0;
    const started = ITEMS.filter(c => c.type === "sezon" && genOK(c) && c.st.kind === "open" && c.st.started).sort((a, b) => a.st.started - b.st.started);
    let out = "";
    let shown = 0;
    for (let i = 0; i <= 30; i++) {
      const d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i);
      const starts = ITEMS.filter(c => c.st.kind === "soon" && genOK(c) && sameDay(c.st.startDate, d));
      const ends = ITEMS.filter(c => c.st.kind === "active" && vis(c) && sameDay(c.st.endDate, d));
      if (!starts.length && !ends.length) continue;
      shown++;
      const favEnds = ends.filter(c => favs.has(c.brand) || saved.has(c.key)).sort(byPct);
      const rest = ends.filter(c => !favs.has(c.brand) && !saved.has(c.key));
      const restBrands = brandsOf(rest);
      const label = i === 0 ? "Bugün" : i === 1 ? "Yarın" : WD[d.getDay()];
      out += '<section class="day"><div class="day-head"><span class="dh-d"><b>' + d.getDate() + "</b>" + MON_S[d.getMonth()] + '</span><span class="dh-t"><b>' + label + "</b>" + (i > 1 ? "" : ", " + fDay(d)) + "</span></div><div class=\"list\">" +
        starts.map(c => '<div class="ev"><a class="ev-main" href="#/kampanya/' + c.key + '">' + logoOpen(c.brand, " sm") + '</span><span class="ev-tx"><b>' + esc(c.b.name) + ' indirimi başlıyor</b><span>' + esc(c.badge) + ", " + esc(c.title) + "</span></span></a>" +
          '<button class="star-btn bell" data-remind="' + c.key + '" aria-label="' + esc(c.b.name) + ' için hatırlatma kur">' + I.bell + "</button></div>").join("") +
        favEnds.map(c => dealRow(c, { extra: favs.has(c.brand) ? "favori" : "kayıtlı" })).join("") +
        (rest.length ? '<a class="ev ev-more" href="#/kampanyalar?gun=' + isoDay(d) + '"><span class="stack">' + restBrands.slice(0, 3).map(k => logoOpen(k, " sm") + "</span>").join("") + '</span><span class="ev-tx"><b>' +
          rest.length + " kampanya bitiyor</b><span>" + esc(restBrands.slice(0, 3).map(k => BRANDS[k].name).join(", ")) + (restBrands.length > 3 ? " ve " + (restBrands.length - 3) + " mağaza daha" : "") + "</span></span>" + I.chev + "</a>" : "") +
        "</div></section>";
    }
    return { tab: "", html: appbarBack("İndirim takvimi", "#/kampanyalar") +
      '<p class="count" style="padding-top:14px">Önümüzdeki 30 gün: hangi indirim ne zaman başlıyor, hangisi ne zaman bitiyor. Zile dokun, hatırlatma kur.</p>' +
      (started.length ? '<section class="section" style="margin-top:8px">' + secHead("Şu an süren sezon indirimleri", "") + list(started) + "</section>" : "") +
      (shown ? '<div style="margin-top:16px">' + out + "</div>" : empty("🗓️", "Önümüzdeki günlerde kayıtlı tarih yok", "Yeni tarih açıklandığında burada görünecek.")) +
      '<p class="note">Sezon indirimi tarihleri markaların duyurularına ve haberlere dayanır; mağaza değiştirebilir. Favori mağazalarının ve kaydettiğin kampanyaların bitişleri tek tek gösterilir.</p>' };
  }

  // --- Kampanya detayı ---
  function remindInfo(c) {
    const s = c.st;
    if (s.kind === "soon") return { date: s.startDate, hour: 9, title: c.b.name + " indirimi bugün başlıyor", label: "Başlayınca hatırlat", when: fLong(s.startDate) + " sabah 09:00" };
    if (s.kind === "active" && s.daysLeft >= 1) return { date: s.endDate, hour: 10, title: c.b.name + ": kampanyanın son günü", label: "Bitmeden hatırlat", when: "son gün, " + fLong(s.endDate) + " saat 10:00" };
    if (s.kind === "active" && s.daysLeft === 0 && new Date().getHours() < 17) return { date: s.endDate, hour: 18, title: c.b.name + ": kampanya bu gece bitiyor", label: "Akşam hatırlat (18:00)", when: "bugün saat 18:00" };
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
        (d === 0 ? "Bugün bitiyor, " + hh + " saat kaldı" : d === 1 ? "Yarın bitiyor" : d + " gün " + h + " saat kaldı") + "</b><span>Son gün " + fLong(s.endDate) + "</span></div></div>";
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
      '<p class="note">Koşullar ve stok mağazanın sitesinde geçerlidir; satın almadan önce kontrol et. ' + (c.type === "sezon" ? "Başlangıç tarihi duyurulara dayanır; değişebilir. " : "") +
        (chk ? "Son kontrol: " + fDay(chk) + ". " : "") + report + "</p>" +
      (others ? '<div class="section" style="margin-top:16px"><a class="banner" href="#/marka/' + c.brand + '">' + logoOpen(c.brand, "") + '</span><span class="b-tx"><b>Diğer ' + esc(b.name) + " kampanyaları</b><span>" + others + " kampanya daha</span></span>" + I.chev + "</a></div>" : "") +
      '<div class="actionbar"><div class="actionbar-in"><button class="btn line' + (isSaved ? " saved" : "") + '" data-save="' + c.key + '" aria-pressed="' + isSaved + '">' + I.heart + (isSaved ? "Kaydedildi" : "Kaydet") + "</button>" +
      '<a class="btn accent" href="' + esc(toSale ? saleUrl(c.brand) : outUrl(c)) + '" target="_blank" rel="' + relOut(aff) + '" data-out="' + c.brand + '" data-ck="' + c.key + '">' + (toSale ? "İndirimli ürünleri gör " : "Mağazaya git ") + I.ext + "</a></div></div>" };
  }

  // --- Profil ---
  const ILLER = "Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkâri,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kilis,Kırıkkale,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak".split(",");
  // Adres alanları: ad (anahtar), etiket, tür, tarayıcının kendi otomatik doldurması için ad, zorunlu mu
  const ADDR_F = [["ad", "Ad", "text", "given-name", 1], ["soyad", "Soyad", "text", "family-name", 1], ["tel", "Cep telefonu", "tel", "tel", 1], ["eposta", "E-posta", "email", "email", 1],
    ["il", "İl", "il", "address-level1", 1], ["ilce", "İlçe", "text", "address-level2", 1], ["mahalle", "Mahalle", "text", "address-level3", 1], ["adres", "Adres (cadde, sokak, bina ve daire no)", "area", "street-address", 1], ["pk", "Posta kodu", "text", "postal-code", 0]];
  // Üyelik bilgileri tam mı: mağazanın ödeme formunu doldurmak için gereken her alan
  const addrOk = a => !!a && (!NATIVE || !!a.izin) && ADDR_F.every(f => !f[4] || !!a[f[0]]) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.eposta || "");
  const addrLines = a => [a.ad + " " + a.soyad, a.tel + (a.eposta ? ", " + a.eposta : ""), (a.mahalle ? a.mahalle + ", " : "") + a.adres, a.ilce + " / " + a.il + (a.pk ? " " + a.pk : "")];
  /* Beden profili düzenleme sayfası. Bedenler, listelerde gerçekten görülen bedenlerden seçilir;
     elle yazdırmak yerine dokunarak seçtirmek hem hızlı hem hatasızdır. */
  function scrKisi(id, params) {
    const yeni = id === "yeni";
    /* Taslak sayfa yeniden çizilince korunur: yeni profilde her çizimde yeni bir kimlik üretilirse
       seçilen bedenler ve yazılan ad kayboluyordu. */
    if (!TASLAK || (yeni ? !TASLAK.yeni : TASLAK.id !== id)) {
      const t = yeni ? { id: "k" + Date.now().toString(36), yeni: true, ad: "", k: params.k || "kadin", g: [], a: [], c: [] } : kisiBul(id);
      if (!t) return scrNotFound("Bu beden profili bulunamadı.");
      TASLAK = JSON.parse(JSON.stringify(t));
    }
    const T = TASLAK;
    const varBeden = {}; findsRaw().forEach(x => (x.szt || []).forEach(t => { varBeden[t] = (varBeden[t] || 0) + 1; }));
    const grup = (g, baslik) => {
      /* Yalnızca standart bedenler: mağazaların "24LONG", "STD", "TEK EBAT" gibi kendi kodları profil
         seçiminde yer kaplıyor ve kimse onu kendi bedeni diye seçmiyor. */
      const standart = v => SZ_ORDER.includes(v) || /^\d{2}(\.5)?$/.test(v) || /^\d{2}[-\/]\d{2}$/.test(v) || /^\d{1,2}[-\/]\d{1,2} ?(yaş|ay)$/i.test(v);
      const liste = sortSizes(Object.keys(varBeden).filter(t => t.slice(0, 2) === g + ":").map(t => t.slice(2)))
        .filter(v => standart(v) && (varBeden[g + ":" + v] || 0) >= 20);
      if (!liste.length) return "";
      return '<section class="fsec"><h3>' + baslik + "</h3><div class=\"fopts\">" + liste.map(v => {
        const t = g + ":" + v, on = (T[g] || []).includes(t);
        return '<button class="fo sq' + (on ? " on" : "") + '" data-kz="' + esc(t) + '" aria-pressed="' + on + '">' + esc(v) + "</button>";
      }).join("") + "</div></section>";
    };
    const cocuk = T.k === "cocuk";
    return { tab: "", noTab: true, html: appbarBack(yeni ? "Yeni beden profili" : esc(T.ad || "Beden profili"), "#/profil") + '<div class="kisi-duzen">' +
      '<section class="fsec"><h3>Ad</h3><div class="pad"><label class="fld"><input id="kisi-ad" type="text" maxlength="24" value="' + esc(T.ad) + '" placeholder="Örn. Ben, Eşim, Kızım" autocomplete="off"></label></div></section>' +
      '<section class="fsec"><h3>Kimin için</h3><div class="fseg">' + WHO.filter(w => w[0] !== "all").map(w => '<button class="' + (T.k === w[0] ? "on" : "") + '" data-kk="' + w[0] + '" aria-pressed="' + (T.k === w[0]) + '">' + w[1] + "</button>").join("") + "</div></section>" +
      (cocuk ? grup("c", "Çocuk bedeni") : grup("g", "Beden")) + grup("a", "Ayakkabı numarası") +
      '<div class="actionbar"><div class="actionbar-in">' +
        (yeni ? "" : '<button class="btn line" data-kisi-sil="' + esc(T.id) + '">Sil</button>') +
        '<button class="btn accent block" data-kisi-kaydet="' + esc(T.id) + '">Kaydet</button></div></div></div>',
      after: () => { const el = document.getElementById("kisi-ad"); if (el && !T.ad) setTimeout(() => el.focus(), 80); } };
  }
  let TASLAK = null;

  function scrProfile() {
    return { tab: "", html: appbarBack("Profilim", "#/") +
      '<section class="section" style="margin-top:18px">' + secHead("Bedenlerim", "Kayıtlı kişiye göre tek dokunuşla süz") +
        '<div class="p-card" style="padding:0">' +
          KISILER.map(k => '<a class="p-row" href="#/kisi/' + esc(k.id) + '"><span><b>' + esc(k.ad) + "</b><br><small>" + esc(kisiOzet(k)) + "</small></span>" + I.chev + "</a>").join("") +
          '<a class="p-row" href="#/kisi/yeni"><span>' + (KISILER.length ? "Yeni profil ekle" : "Beden profili oluştur") + "</span>" + I.chev + "</a>" +
        "</div></section>" +
      '<section class="section" style="margin-top:18px">' + secHead("Üyelik bilgilerim", "Mağazanın ödeme formunu senin yerine doldurmamız için") +
        (addr ? '<div class="addr-card"><p>' + addrLines(addr).map(esc).join("<br>") + "</p>" + (addrOk(addr) ? "" : '<p class="fld-err">Eksik bilgi var; ödemeye geçmeden önce tamamlaman gerekir.</p>') + '<div class="btn-row" style="padding:0"><a class="btn line" href="#/adres">Düzenle</a><button class="btn ghost" data-addr-del>Sil</button></div></div>'
              : '<div class="pad"><a class="btn block" href="#/adres">' + I.plus + "Üye ol</a></div>") +
        '<p class="note">Şifre ve hesap yok: bilgilerin yalnızca bu cihazda saklanır, Dipbu\'ya gönderilmez. Uygulamada bir mağazanın sepetini hazırlattığında yalnızca o mağazanın ödeme formuna yazılır.</p></section>' +
      '<section class="section"><div class="p-card" style="padding:0">' +
        '<a class="p-row" href="#/kampanyalar"><span>Mağaza kampanyaları ve kuponları</span>' + I.chev + "</a>" +
      "</div></section>" +
      '<section class="section"><div class="p-card" style="padding:0">' +
        '<a class="p-row" href="#/hakkinda"><span>Hakkımızda' + (SITE.email ? " ve iletişim" : "") + "</span>" + I.chev + "</a>" +
        '<a class="p-row" href="#/gizlilik"><span>Gizlilik ve çerezler</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/kosullar"><span>Kullanım koşulları</span>' + I.chev + "</a>" +
        '<button class="p-row danger" data-reset><span id="reset-label">Bu cihazdaki tüm bilgilerimi sil</span></button>' +
      "</div></section>" +
      '<p class="note">Hesap ve giriş yok: adresin, favorilerin ve sepetin sadece bu cihazın tarayıcısında saklanır.</p>' };
  }
  function scrAddr(params) {
    const a = addr || {}, d = params && AUTO(params.d) ? params.d : "";
    const field = ([k, l, t, ac, req]) => '<label class="fld"><span>' + l + (req ? "" : " <i>isteğe bağlı</i>") + "</span>" +
      (t === "il" ? '<select name="' + k + '" autocomplete="' + ac + '"' + (req ? " required" : "") + '><option value="">Seç</option>' + ILLER.map(n => '<option' + (a[k] === n ? " selected" : "") + ">" + n + "</option>").join("") + "</select>"
       : t === "area" ? '<textarea name="' + k + '" rows="3" autocomplete="' + ac + '" maxlength="240"' + (req ? " required" : "") + ">" + esc(a[k] || "") + "</textarea>"
       : '<input name="' + k + '" type="' + t + '" value="' + esc(a[k] || "") + '" autocomplete="' + ac + '" maxlength="' + (k === "eposta" ? 120 : 60) + '"' + (k === "tel" ? ' inputmode="tel" placeholder="05xx xxx xx xx"' : k === "pk" ? ' inputmode="numeric"' : "") + (req ? " required" : "") + ">") + "</label>";
    return { noTab: true, html: appbarBack(d ? "Üye ol" : addr ? "Bilgilerimi düzenle" : "Üye ol", d ? "#/sepet" : "#/profil") +
      (d ? '<div class="hello"><p>Ödemeye geçmeden önce bilgilerini bir kez gir. ' + esc(BRANDS[d].name) + " ödeme formunu senin yerine doldururuz; sana yalnızca onay ve ödeme kalır.</p></div>" : "") +
      '<form class="addr-form" id="addr-form" novalidate' + (d ? ' data-next="' + d + '"' : "") + ">" + ADDR_F.map(field).join("") +
      (NATIVE ? '<label class="fld-chk"><input type="checkbox" name="izin"' + (a.izin ? " checked" : "") + '><span>Sepetini hazırlattığım mağazaya e-postamı, telefonumu ve adresimi ilet; mağazanın üyeliksiz alışveriş için istediği zorunlu bilgilendirme onayını benim adıma ver. Pazarlama izinlerine dokunma.</span></label>' : "") +
      '<p class="fld-err" id="addr-err" role="alert" hidden></p>' +
      '<p class="note" style="margin:6px 0 0">Bu bilgiler yalnızca bu cihazda saklanır; Dipbu\'ya gönderilmez. Uygulamada bir mağazanın sepetini hazırlattığında yalnızca o mağazanın ödeme formuna yazılır. Kimlik numarası ya da kart bilgisi istemiyoruz.</p></form>' +
      '<div class="actionbar"><div class="actionbar-in"><button class="btn accent" data-addr-save>' + (d ? "Kaydet ve ödemeye geç" : "Kaydet") + "</button></div></div>" };
  }
  function addrSave() {
    const f = document.getElementById("addr-form"); if (!f) return;
    const v = {}; ADDR_F.forEach(([k]) => { v[k] = String(f.elements[k].value || "").replace(/\s+/g, " ").trim(); });
    const digits = v.tel.replace(/\D/g, "");
    let bad = "", err = "";
    ADDR_F.forEach(([k, l, t, ac, req]) => { if (!bad && req && !v[k]) { bad = k; err = l.replace(/ \(.*/, "") + " alanını doldur."; } });
    if (!bad && (digits.length < 10 || digits.length > 13)) { bad = "tel"; err = "Cep telefonunu alan koduyla yaz (ör. 05xx xxx xx xx)."; }
    if (!bad && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.eposta)) { bad = "eposta"; err = "E-posta adresini kontrol et."; }
    if (!bad && v.pk && !/^\d{5}$/.test(v.pk)) { bad = "pk"; err = "Posta kodu 5 rakam olmalı."; }
    // Mağazaların çoğu kısa ya da eksik adresi kabul etmiyor: baştan burada engelle
    const AD_RX = /^[A-Za-zÇĞİÖŞÜçğıöşü][A-Za-zÇĞİÖŞÜçğıöşü'’.-]*( [A-Za-zÇĞİÖŞÜçğıöşü'’.-]+)*$/;
    if (!bad && (v.ad.length < 2 || !AD_RX.test(v.ad))) { bad = "ad"; err = "Adını olduğu gibi yaz (en az 2 harf, rakam ve işaret olmadan)."; }
    if (!bad && (v.soyad.length < 2 || !AD_RX.test(v.soyad))) { bad = "soyad"; err = "Soyadını olduğu gibi yaz (en az 2 harf, rakam ve işaret olmadan)."; }
    if (!bad && v.ilce.length < 2) { bad = "ilce"; err = "İlçeyi tam yaz."; }
    if (!bad && v.mahalle.replace(/\s*(mahallesi|mah\.?|mh\.?)\s*$/i, "").trim().length < 3) { bad = "mahalle"; err = "Mahalleyi mağazanın listesindeki gibi tam yaz (örn. Yeşiltepe)."; }
    if (!bad && v.adres.length < 15) { bad = "adres"; err = "Adres çok kısa. Cadde/sokak, bina ve daire numarasını yaz (en az 15 karakter)."; }
    if (!bad && !/\d/.test(v.adres)) { bad = "adres"; err = "Adrese bina ya da daire numarasını da ekle."; }
    if (!bad && v.adres.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, "").length < 8) { bad = "adres"; err = "Adresi açık yaz: cadde ya da sokak adı eksik görünüyor."; }
    if (!bad && v.adres.split(/\s+/).filter(w => w.length > 1).length < 3) { bad = "adres"; err = "Adresi açık yaz: cadde/sokak, bina ve daire numarası."; }
    if (!bad && NATIVE && f.elements.izin && !f.elements.izin.checked) { bad = "izin"; err = "Ödeme adımlarını senin yerine doldurabilmemiz için izin kutusunu işaretle."; }
    if (NATIVE && f.elements.izin && f.elements.izin.checked) v.izin = 1;
    const box = document.getElementById("addr-err");
    if (bad) { box.textContent = err; box.hidden = false; try { f.elements[bad].focus(); } catch (e) {} return; }
    addr = v; save("ir-addr", addr); toast("Bilgilerin kaydedildi");
    const nx = f.getAttribute("data-next");
    if (nx && AUTO(nx)) { goReplace("#/sepet"); setTimeout(() => cartAuto(nx), 350); } else goBack("#/profil");
  }

  // --- Bilgi sayfaları ---
  function scrInfo(page) {
    const upd = "13 Aralık 2026";
    const pages = {
      hakkinda: ["Hakkımızda",
        "<h3>Dipbu nedir?</h3><p>Giyim, ayakkabı, iç giyim, spor, takı ve kozmetik mağazalarının güncel kampanyalarını tek yerde toplayan bağımsız bir rehberdir. Ürün satmıyoruz; “Mağazaya git” seni mağazanın kendi sitesine götürür.</p>" +
        "<h3>Veriler nereden geliyor?</h3><p>Kampanyalar mağazaların, bankaların ve operatörlerin kamuya açık duyurularından derlenir. Her kampanyanın altında son kontrol tarihi yazar. Bitiş tarihi ya da koşulu çelişkili olan kayıtları listeye almayız.</p>" +
        "<h3>Doğruluk</h3><p>Mağazalar kampanyaları önceden haber vermeden değiştirebilir ya da bitirebilir. Fiyat, stok ve koşullar için son söz mağazanındır; satın almadan önce mağazanın sitesinde ya da mağazada kontrol et.</p>" +
        "<h3>Nasıl para kazanıyoruz?</h3><p>Bazı mağaza bağlantıları satış ortaklığı (affiliate) bağlantısı olabilir. Bu bağlantıdan alışveriş yaparsan mağaza bize küçük bir komisyon ödeyebilir; senin ödediğin fiyat değişmez. Hangi kampanyanın listeleneceğine ya da sıralamaya komisyon karar vermez.</p>" +
        "<h3>Markalar ve logolar</h3><p>Sitede geçen marka adları ve logoları sahiplerine aittir; yalnızca mağazayı tanımanı kolaylaştırmak için gösterilir. Logolar mağazaların kendi sitelerindeki simgelerden otomatik alınır; alınamazsa renkli harf kutusu görünür. Dipbu listelenen markalarla resmi bir bağa sahip değildir. Logosunun kaldırılmasını isteyen marka bize ulaşırsa kaldırırız. Ürün fotoğrafları yalnızca mağazanın izin verdiği (satış ortaklığı ürün akışı ya da yazılı izin) durumlarda gösterilir; izin olmayan mağazanın ürünleri fotoğrafsız, adı, fiyatı ve mağaza bağlantısıyla listelenir. Ürün ya da kampanyasının listelenmesini istemeyen marka bize ulaşırsa kaldırırız.</p>" +
        (SITE.email ? '<h3>İletişim</h3><p>Öneri, hata bildirimi ya da kampanya eklemek için: <a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + "</a></p>" : "")],
      gizlilik: ["Gizlilik ve çerezler",
        "<p>Son güncelleme: " + upd + "</p>" +
        "<h3>Hesap yok, veri bizde durmaz</h3><p>Sitede hesap ya da giriş yoktur. Kart numaranı ve kimlik numaranı istemiyoruz. İstersen Profil'e teslimat adresini (ad, telefon, e-posta, adres) ekleyebilirsin; bu bilgi yalnızca senin cihazında saklanır, sunucumuza gönderilmez ve kullanım istatistiklerine girmez. Mağazanın ödeme sayfasında adresini yeniden yazmaman için kullanılır. Uygulamada bir mağazanın sepetini hazırlattığında adresin yalnızca o mağazanın ödeme formuna yazılır; formu gönderen sensin.</p>" +
        "<h3>Tercihlerin cihazında kalır</h3><p>Seçtiğin cinsiyet filtresi, kart ve üyelik seçimlerin, favori ürün ve mağazaların, sepetin, teslimat adresin, kaydettiğin kampanyalar ve son aramaların yalnızca senin cihazındaki tarayıcı hafızasında (localStorage) saklanır; sunucumuza gönderilmez. Profil sayfasındaki “Bu cihazdaki tüm bilgilerimi sil” ile hepsini silebilirsin. Kart seçimi yalnızca “Bonus kartım var” gibi bir işarettir; kart bilgisi değildir.</p>" +
        "<h3>Çerezler</h3><p>" + (SITE.ga4 && !NATIVE ? "Yalnızca izin verirsen, siteyi geliştirmek için Google Analytics ile anonim kullanım istatistikleri (hangi sayfaların açıldığı, mağaza bağlantılarına kaç kez tıklandığı gibi) toplanır ve bunun için Google çerezleri kullanılır. İzin vermezsen bu çerezler yüklenmez. Kararını değiştirmek için Profil'den tercihlerini silebilirsin." : "Kendi çerezimizi kullanmıyoruz ve reklam ya da analiz amaçlı takip yapmıyoruz.") + "</p>" +
        (SITE.logos ? "<h3>Mağaza logoları</h3><p>Mağaza logoları Google'ın site simgesi hizmeti üzerinden yüklenir. Bu sırada tarayıcın, her internet isteğinde olduğu gibi, Google'a IP adresi gibi teknik bilgileri iletir; kimliğini ya da tercihlerini göndermeyiz.</p>" : "") +
        "<h3>Fotoğrafla arama</h3><p>“Fotoğrafla kombin bul”u kullanırsan seçtiğin fotoğraf cihazında küçültülür ve içindeki giyim parçalarını çözümlemek için Dipbu'nun Cloudflare üzerinde çalışan hizmetine (Cloudflare Workers AI) gönderilir. Fotoğraf yalnızca bu çözümleme için kullanılır; biz saklamayız ve kaydetmeyiz. Geriye yalnızca parçaların kategorisi, rengi ve kısa tarifi döner; ürünler cihazında, Dipbu'nun ürün listesinde aranır. İstek sırasında IP adresin gibi teknik bilgiler Cloudflare'e iletilir. Yüzünün görünmesini istemiyorsan yalnızca kıyafetlerin göründüğü bir fotoğraf seç.</p>" +
        "<h3>Dipbu AI</h3><p>Dipbu AI'a yazdığın istek, verdiğin cevaplar (kimin için, bütçe) ve kombinin parça tarifleri, isteği aranacak parçalara çevirmek için Dipbu'nun Cloudflare üzerinde çalışan hizmetine (Cloudflare Workers AI) gönderilir; biz saklamayız ve kaydetmeyiz. Sohbet ve kombin yalnızca cihazında durur, \u201cYeni sohbet\u201d ile silinir. Ürünler ve fiyatlar modelden değil, mağazaların ürün listelerinden gelir. İsteğine kişisel bilgi yazma.</p>" +
        "<h3>Barındırma</h3><p>Site GitHub Pages üzerinde yayınlanır. GitHub, güvenlik amacıyla ziyaretçilerin IP adresi gibi teknik kayıtlarını tutabilir; bu kayıtlar GitHub'ın gizlilik bildirimine tabidir.</p>" +
        "<h3>Başka sitelere geçiş</h3><p>“Mağazaya git” bağlantısıyla başka bir siteye geçtiğinde o sitenin gizlilik politikası geçerli olur.</p>" +
        "<h3>Hatırlatmalar ve bildirimler</h3><p>“Hatırlat” düğmesi, kampanya tarihini senin takvim uygulamana ekler. Dipbu uygulamasında ise hatırlatma, izin verirsen telefonunda yerel bildirim olarak kurulur. Hatırlatmalar yalnızca senin cihazında tutulur; biz göremeyiz.</p>" +
        (NATIVE ? "<p>Favorindeki ürünün fiyatı düşünce haber vermemizi ister ve izin verirsen, telefonun Apple ve Google (Firebase Cloud Messaging) bildirim hizmetlerinden bir bildirim adresi alır ve favori ürünlerinin bildirim konularına abone olur. Bu adres Google’da tutulur; Dipbu’da hesap ya da “kim neyi favoriledi” kaydı yoktur. “Haber ver” demezsen adres hiç oluşturulmaz.</p>" : "") +
        (SITE.email ? '<h3>İletişim</h3><p><a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + "</a></p>" : "")],
      kosullar: ["Kullanım koşulları",
        "<p>Son güncelleme: " + upd + "</p>" +
        "<h3>Bilgilendirme amaçlıdır</h3><p>Dipbu'daki kampanya bilgileri bilgilendirme amaçlıdır ve kamuya açık kaynaklardan derlenir. Kampanyaların süresi, kapsamı, fiyatları ve stokları mağazalar tarafından belirlenir ve değişebilir.</p>" +
        "<h3>Garanti yoktur</h3><p>Bilgilerin doğru ve güncel olması için özen gösteririz, ancak eksiksiz ya da hatasız olduğunu garanti etmeyiz. Kupon kodlarının çalışması, kampanyanın mağazanın tüm şubelerinde geçerli olması ya da ürünün stokta bulunması garanti edilmez.</p>" +
        "<h3>Alışveriş mağaza ile yapılır</h3><p>Satın alma, iade, değişim ve teslimat dahil tüm işlemler ilgili mağaza ile senin aranda gerçekleşir. Bu işlemlerden doğan uyuşmazlıklarda taraf değiliz.</p>" +
        "<h3>Değişiklikler</h3><p>Bu koşulları ve siteyi önceden haber vermeden güncelleyebiliriz. Güncel metin her zaman bu sayfadadır.</p>"]
    };
    const p = pages[page]; if (!p) return scrNotFound();
    return { tab: "", html: appbarBack(p[0], "#/profil") + '<article class="legal">' + p[1] + "</article>" + footerLinks() };
  }

  function scrNotFound(msg) {
    return { tab: "", html: appbarBack("Bulunamadı", "#/") + empty("🤷", "Sayfa bulunamadı", msg || "Aradığın sayfa yok ya da kaldırılmış.", "#/", "Keşfet'e dön") };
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
  function openSheet(html) {
    closeSheet(true);
    lastFocus = document.activeElement;
    const el = document.createElement("div");
    el.className = "sheet-wrap"; el.id = "sheet";
    el.innerHTML = '<div class="sheet-back" data-close-sheet></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t"><div class="sheet-grab"></div>' + html + "</div>";
    document.body.appendChild(el);
    document.body.classList.add("sheet-open");
    requestAnimationFrame(() => { el.classList.add("open"); const f = el.querySelector("button,a"); if (f) f.focus(); });
  }
  function closeSheet(instant) {
    const el = document.getElementById("sheet"); if (!el) return;
    document.body.classList.remove("sheet-open");
    if (instant) el.remove(); else { el.classList.remove("open"); setTimeout(() => el.remove(), 200); }
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }
  function remindSheet(c) {
    const r = remindInfo(c); if (!r) return;
    if (NATIVE && NP.LocalNotifications) {
      openSheet('<h2 id="sheet-t">' + I.bell + esc(r.label) + "</h2><p>" + esc(c.b.name) + ", " + esc(c.badge) + "<br>Hatırlatma: <b>" + esc(r.when) + "</b></p>" +
        '<button class="btn block" data-notify="' + c.key + '">Bildirimle hatırlat</button>' +
        '<a class="btn block line" href="' + esc(gcalFor(c, r)) + '" target="_blank" rel="noopener" data-gcal="' + c.key + '">Google Takvim\'e ekle</a>' +
        '<button class="btn block ghost" data-close-sheet>Vazgeç</button><small>Bildirim bu telefonda kurulur; biz göremeyiz.</small>');
      return;
    }
    openSheet('<h2 id="sheet-t">' + I.bell + esc(r.label) + "</h2><p>" + esc(c.b.name) + ", " + esc(c.badge) + "<br>Hatırlatma: <b>" + esc(r.when) + "</b></p>" +
      '<a class="btn block" href="' + esc(gcalFor(c, r)) + '" target="_blank" rel="noopener" data-gcal="' + c.key + '">Google Takvim\'e ekle</a>' +
      '<button class="btn block line" data-ics="' + c.key + '">' + (isIOS() ? "iPhone takvimine ekle" : "Telefon takvimine ekle (.ics)") + "</button>" +
      (inApp() ? '<p class="sheet-warn">Instagram, TikTok gibi uygulamaların içindeki tarayıcıda telefon takvimi açılmayabilir. Google Takvim\'i kullan ya da sayfayı Safari/Chrome\'da aç.</p>' : "") +
      '<button class="btn block ghost" data-close-sheet>Vazgeç</button><small>Hatırlatma senin takviminde tutulur; biz göremeyiz.</small>');
  }

  /* ================= Yönlendirme, geri tuşu, kaydırma konumu ================= */
  const stack = [routeNow()];
  const scrollPos = {};
  let current = routeNow();

  function parse(h) {
    const raw = (h || "#/").replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    return { parts: path.split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } }), params: Object.fromEntries(new URLSearchParams(qs || "")) };
  }

  const TITLES = { kisi:"Beden profili", adres:"Teslimat adresi", kaydir:"Sırayla keşfet", kategoriler:"Kategoriler", markalar:"Markalar", magazalar:"Mağazalar", kuponlar:"İndirim kodları ve kuponlar", dipbu:"Dipbu'da buldum: en yüksek indirimli ürünler", sepet:"Sepetim", taktikler:"Günün en akıllı alışverişi", taktik:"Akıllı alışveriş", "sana-ozel":"Sana özel", favoriler:"Favoriler", ara:"Ara", kampanyalar:"Tüm kampanyalar", takvim:"İndirim takvimi", profil:"Profilim", hakkinda:"Hakkımızda", gizlilik:"Gizlilik", kosullar:"Kullanım koşulları" };
  /* Çizim sırasında beklenmeyen bir hata olursa ekran boş ya da yarım kalmaz: kısa bir açıklama ve
     çıkış yolları gösterilir, hata da (ölçüm açıksa) bildirilir. */
  function render(opts) {
    try { renderHam(opts); }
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
  const KAYAN = ".chips, .lbar, .falt, .kbub, .lact, .ltabs";
  function renderHam(opts) {
    refresh();
    // yana kayan satırlar (süzgeç çubuğu, alt türler, kategori kısa yolları…) aynı ekranda yenilenince yerinde kalır
    const cipYer = opts && opts.keepChips ? [...document.querySelectorAll("#app " + KAYAN.split(", ").join(", #app "))].map(e => [e.classList[0], e.scrollLeft]) : null;
    const { parts, params } = parse(routeNow());
    if (parts[0] !== "kisi") TASLAK = null;   // düzenleme ekranından çıkıldıysa taslak bırakılır
    let r, title = "";
    switch (parts[0]) {
      case undefined: r = scrFinds(params); break;
      case "kaydir": r = scrDeck(); break;
      case "hosgeldin": r = scrWelcome(welcomeStep); break;
      case "kategoriler": r = scrCategories(); break;
      case "markalar": r = scrPBrands(params); break;
      case "indirim": r = scrPBrand(parts[1], parts[2], params); if (r.title) title = r.title; break;
      case "urun": if (parts[2] && WHO.some(w => w[0] === parts[2]) && !params.k) params.k = parts[2]; r = scrProduct(parts[1], params); if (PMAP[parts[1]]) title = PMAP[parts[1]].name + " indirimleri"; if (PMAP[parts[1]] && parts[2] && WHO.some(w => w[0] === parts[2])) title = WHO.find(w => w[0] === parts[2])[1] + " " + PMAP[parts[1]].name.toLocaleLowerCase("tr-TR") + " indirimleri"; break;
      case "magazalar": r = scrStores(params); break;
      case "kuponlar": r = scrCoupons(); break;
      case "dipbu": r = params.p ? scrItem(params.p, params) : scrFinds(params); if (r.title) title = r.title; break;
      case "kombin": r = scrKombin(); title = "Fotoğraftan kombin"; break;
      case "ai": r = scrAI(); title = "Dipbu AI: kombin kur, ürün sor"; break;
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
      case "kampanyalar": r = scrAll(params); break;
      case "takvim": r = scrCalendar(); break;
      case "kampanya": r = scrDeal(parts[1]); if (BYKEY[parts[1]]) title = BYKEY[parts[1]].b.name + ": " + BYKEY[parts[1]].badge; break;
      case "profil": r = scrProfile(); break;
      case "kisi": r = scrKisi(parts[1], params); break;
      case "adres": r = scrAddr(params); break;
      case "hakkinda": case "gizlilik": case "kosullar": r = scrInfo(parts[0]); break;
      default: r = scrNotFound();
    }
    document.title = (title || TITLES[parts[0]] || "İndirimli giyim ve ayakkabı ürünleri tek yerde") + " · Dipbu";
    const app = document.getElementById("app");
    // Aynı ekran yenilenirken (katalog parçası indi…) arama kutusuna yazmaya devam edilebilsin: odak, yazı ve öneriler korunur
    const ae = document.activeElement, odak = ae && ae.id === "pq" && (!opts || opts.keepChips !== false) ? { v: ae.value, a: ae.selectionStart, b: ae.selectionEnd, acik: !(document.getElementById("qoner") || { hidden: true }).hidden } : null;
    document.body.classList.remove("qacik");
    app.innerHTML = r.html;
    if (odak) { const el = document.getElementById("pq"); if (el) { if (el.value !== odak.v) el.value = odak.v; try { el.focus({ preventScroll: true }); el.setSelectionRange(odak.a, odak.b); } catch (e) {} if (odak.acik) qOneriGoster(); } }
    app.classList.toggle("no-tabbar", !!r.noTab);
    const tb = document.getElementById("tabbar");
    tb.classList.toggle("hidden", !!r.noTab);
    // Alt menü: Mağazalar kendi sekmesinde (eski Ara sekmesinin yeri); mağaza detayı da o sekmeyi yakar
    const tabOn = { kesfet: "dipbu", sana: "", profil: "", ara: "dipbu" }[r.tab] || r.tab;
    tb.querySelectorAll("[data-tab]").forEach(a => { const on = a.dataset.tab === tabOn; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    const cbd = document.getElementById("cart-badge");
    if (cbd) { cbd.hidden = !cart.length; cbd.textContent = cart.length; }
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
        gir.forEach(g => { if (!g.isIntersecting) return; io.unobserve(g.target); iste(g.target.dataset.s); });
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
    else satirlar.forEach(row => { if (row.classList.contains("lbar")) return; const on = row.querySelector(".chip.on, .ac.on, .lt.on"); if (on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - 16; });
    if (opts && opts.scroll != null) window.scrollTo(0, opts.scroll);
  }

  const yol = h => String(h).split("?")[0];
  const urunOf = h => (String(h).match(/[?&]p=([^&#]+)/) || [])[1] || "";
  let renkGecis = false;   // renk seçimi: aynı ürünün başka rengi, sayfa yerinde kalır
  function onRoute() {
    closeSheet(true);
    const h = routeNow();
    /* Ürün sayfasından başka bir ürüne (benzer ürünler, sepetteki benzerler) geçilince sayfa başa döner.
       Yol aynı ("#/dipbu") olduğu için eskiden "aynı ekran" sayılıyor, yeni ürün eski kaydırma konumunda açılıyordu. */
    const baskaUrun = urunOf(h) !== urunOf(current) && !renkGecis;
    renkGecis = false;
    const ayniEkran = yol(h) === yol(current) && !baskaUrun;
    scrollPos[current] = window.scrollY;
    let back = false;
    if (stack.length > 1 && stack[stack.length - 2] === h) { stack.pop(); back = true; } else stack.push(h);
    if (stack.length > 60) stack.splice(0, stack.length - 60);
    current = h;
    if (h.startsWith("#/hosgeldin")) { welcomeStep = 1; tmpPerks = null; }
    render({ scroll: ayniEkran ? window.scrollY : back && scrollPos[h] != null ? scrollPos[h] : 0, keepChips: ayniEkran });
  }
  window.addEventListener(PATHS ? "popstate" : "hashchange", onRoute);
  function go(h) {            // yeni sayfaya git (geçmişe eklenir)
    if (!PATHS) { location.hash = h; return; }
    if (routeNow() === h) return;
    history.pushState(null, "", urlOf(h)); onRoute();
  }
  function goReplace(h) {     // geçmişe eklemeden git
    if (!PATHS) { location.replace(h); return; }
    history.replaceState(null, "", urlOf(h)); onRoute();
  }

  function goBack(parent) {
    if (stack.length > 1) history.back();
    else { stack.length = 0; go(parent || "#/"); }
  }
  function soft() { const y = window.scrollY; render({ scroll: y }); }  // aynı ekranı yenile, konumu koru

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
      if (window.scrollY > 2 || !document.querySelector("#pres") || yanaKayar(e.target)) return;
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
  const SEL = "[data-addr-save],[data-addr-del],[data-copy-addr],[data-like],[data-deck],[data-deck-reset],[data-clear-likes],[data-gal],[data-kk],[data-kz],[data-kisi-kaydet],[data-kisi-sil],[data-item-sz],[data-item-add],[data-item-share],[data-cart-add],[data-cart-put],[data-cart-del],[data-cart-go],[data-cart-auto],[data-cart-shop],[data-more],[data-fopen],[data-fview],[data-fback],[data-fkisi],[data-fsrt],[data-fsort],[data-gtab],[data-push-ok],[data-fmore],[data-f],[data-fclear],[data-fapply],[data-back],[data-go],[data-step],[data-fav],[data-save],[data-copy],[data-share],[data-share-list],[data-share-favs],[data-fav-hepsi],[data-perk],[data-tperk],[data-finish],[data-onb-gender],[data-set-gender],[data-q],[data-clear-q],[data-clear-recent],[data-clear-gone],[data-reset],[data-watch],[data-remind],[data-notify],[data-ics],[data-gcal],[data-close-sheet],[data-hide-hint],[data-consent],[data-out],[data-foto],[data-kombin-yeniden],.qo,[data-aigonder],[data-aicev],[data-aiyeni],[data-kskilit],[data-kssil],[data-ksgec],[data-ksdeg],[data-kssec],[data-ksekle],[data-kskaristir],[data-kskaydet],[data-kmbac],[data-kmbsil],[data-kmbgit],[data-kmbkur]";
  document.addEventListener("click", e => {
    const t = e.target.closest(SEL);
    if (!t) return;
    const d = t.dataset;
    if (d.out !== undefined) {   // bağlantı normal açılır (yeni sekme); önce kodu panoya kopyala
      if (d.copygo) { copyText(d.copygo, () => {}); toast(d.copygo + " kopyalandı, mağaza açılıyor"); track("copy_code", { code: d.copygo, brand: d.out }); }
      track("outbound_click", { brand: d.out, campaign: d.ck || "" }); return;
    }
    if (d.closeSheet !== undefined) { closeSheet(); return; }
    if (d.foto !== undefined) { qOneriKapat(); try { FOTO_GIRIS.click(); } catch (er) {} return; }
    // ===== Dipbu AI =====
    if (d.aigonder !== undefined) { aiGonder(d.aigonder); return; }
    if (d.aicev) { const [alan, deger, etiket] = d.aicev.split("|"); AI.m.forEach(m => { if (m.soru) m.cevaplandi = true; }); AI.m.push({ r: "k", t: etiket });
      if (alan === "cins") AI.bil.cins = deger; else AI.bil.butce = +deger || 0; aiKaydet(); aiDevam(); return; }
    if (d.aiyeni !== undefined) { AI = { m: [], bil: {}, kb: null, ist: "" }; AI.bekliyor = false; aiKaydet(); render({ scroll: 0 }); return; }
    if (AI.kb && (d.kskilit || d.kssil || d.ksgec || d.ksdeg || d.kssec || d.ksekle || d.kskaristir !== undefined || d.kskaydet !== undefined)) {
      const kb = AI.kb, rows = suzRows(), src = Array.isArray(rows) ? rows : findsRaw();
      if (d.kskilit) { const sl = kb.slotlar[+d.kskilit]; if (sl) { sl.kilit = !sl.kilit; toast(sl.kilit ? "Parça kilitlendi; karıştırınca kalır" : "Kilit açıldı"); } }
      else if (d.kssil) { kb.slotlar.splice(+d.kssil, 1); }
      else if (d.ksgec) { const [i, y] = d.ksgec.split("|").map(Number), sl = kb.slotlar[i], n = sl ? kombinBul(sl.pc, kb.cins, src).length : 0; if (n) { sl.sec = ((sl.sec || 0) + y + n) % n; sl.u = ""; } }
      else if (d.ksdeg) { kombinSecenek(+d.ksdeg); return; }
      else if (d.kssec) { const [i, j] = d.kssec.split("|").map(Number), sl = kb.slotlar[i]; if (sl) { sl.sec = j; sl.u = ""; } closeSheet(); }
      else if (d.ksekle) { const e = AI_EKLE.find(x => x[0] === d.ksekle); if (e) { kb.slotlar.push({ pc: Object.assign({ ana: false }, e[2]), kilit: false, u: "", sec: 0 }); track("ai_parca_ekle", { parca: e[0] }); } }
      else if (d.kskaristir !== undefined) { kombinKaristir(kb, src); }
      else if (d.kskaydet !== undefined) { kombinKaydet(kb); }
      aiKaydet(); soft(); return;
    }
    if (d.kmbac) {
      const k = KOMBINLER.find(x => x.id === d.kmbac); if (!k) return;
      AI.kb = { baslik: k.t, cins: k.cins, butce: k.butce || 0, sec: false, kid: k.id, slotlar: k.slotlar.map(s => ({ pc: s.pc, kilit: !!s.kilit, u: s.u || "" })) };
      if (k.cins) AI.bil.cins = k.cins;
      AI.m.push({ r: "a", t: "Kaydettiğin kombini açtım: " + k.t + ". Parçaları değiştirip yeniden kaydedebilirsin.", tur: "kombin" });
      aiKaydet(); go("#/ai"); return;
    }
    if (d.kmbsil) { KOMBINLER = KOMBINLER.filter(x => x.id !== d.kmbsil); kombinlerKaydet(); if (AI.kb && AI.kb.kid === d.kmbsil) { delete AI.kb.kid; aiKaydet(); } toast("Kombin silindi"); soft(); return; }
    if (d.kmbgit) { const el = document.getElementById("kmbp-" + d.kmbgit); if (el) { el.scrollIntoView({ block: "start", behavior: "smooth" }); el.classList.add("vurgu"); setTimeout(() => el.classList.remove("vurgu"), 1200); } return; }
    if (d.kmbkur !== undefined) {
      const S = KOMBIN && KOMBIN.sonuc; if (!S) return;
      const cins = S.cinsiyet !== "belirsiz" ? S.cinsiyet : "";
      AI = { m: [{ r: "k", t: "Fotoğraftaki kombini kur" }, { r: "a", t: "Fotoğraftaki parçalarla kombini kurdum. Beğenmediğin parçayı değiştir, istediğini kilitle; saat, şapka gibi parça da ekleyebilirsin.", oneriler: ["Daha ucuz olsun", "Saat ekle", "Daha şık olsun"], tur: "kombin" }],
        bil: { cins }, ist: "", kb: { baslik: String(S.ozet || "Fotoğraftaki kombin").split(" — ")[0], cins, butce: 0, sec: false, slotlar: (S.parcalar || []).filter(p => PMAP[p.kategori]).map(pc => ({ pc: { kategori: pc.kategori, renk: pc.renk, arama: pc.arama, ana: true }, kilit: false, u: "" })) } };
      AI.bekliyor = false; aiKaydet(); track("ai_fotodan_kombin", {}); go("#/ai"); return;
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
    if (d.addrSave !== undefined) { e.preventDefault(); addrSave(); return; }
    if (d.addrDel !== undefined) {
      if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "Silmek için tekrar dokun"; return; }
      addr = null; try { localStorage.removeItem("ir-addr"); } catch (er) {} toast("Adres silindi"); soft(); return;
    }
    if (d.copyAddr !== undefined) { if (addr) copyText(addrLines(addr).join("\n"), () => toast("Adres kopyalandı")); return; }
    if (d.like) {          // favori: kartta ve ürün detayında
      e.preventDefault(); e.stopPropagation();
      const on = !likes.has(d.like); on ? likes.add(d.like) : likes.delete(d.like); save("ir-like", [...likes]);
      { const lx = (FINDS || []).find(y => y.u === d.like) || Object.values(KBYID).find(y => y.u === d.like); if (on) { if (lx) { likeP[d.like] = lx.eff; tasteAdd(lx, 3); katNot(lx, true); } pushAsk(); } else delete likeP[d.like]; save("ir-likep", likeP); pushSync(); }
      track(on ? "like_product" : "unlike_product", { product: d.like }); toast(on ? "Favorilere eklendi" : "Favorilerden çıkarıldı"); soft(); return;
    }
    if (d.clearLikes !== undefined) { findsRaw(); const ok = new Set(FINDS.map(x => x.u)); likes = new Set([...likes].filter(u => ok.has(u) || katCanli(u) || katBekliyor(u))); save("ir-like", [...likes]); soft(); return; }   // katalogdaki favori silinmez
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
    const adAl = () => { const el = document.getElementById("kisi-ad"); if (el && TASLAK) TASLAK.ad = el.value; };
    if (d.kk) { if (TASLAK) { adAl(); TASLAK.k = d.kk; if (d.kk === "cocuk") TASLAK.g = []; else TASLAK.c = []; } soft(); return; }
    if (d.kz) { if (TASLAK) { adAl(); const g = d.kz.slice(0, 1), a2 = TASLAK[g] || (TASLAK[g] = []); const i = a2.indexOf(d.kz); if (i < 0) a2.push(d.kz); else a2.splice(i, 1); } soft(); return; }
    if (d.kisiKaydet) {
      if (!TASLAK) return;
      const ad = (document.getElementById("kisi-ad") || {}).value || "";
      TASLAK.ad = String(ad).trim().slice(0, 24);
      if (!TASLAK.ad) { toast("Profile bir ad ver"); const el = document.getElementById("kisi-ad"); if (el) el.focus(); return; }
      const kayit = JSON.parse(JSON.stringify(TASLAK)); delete kayit.yeni;
      const v = kisiBul(kayit.id);
      if (v) Object.assign(v, kayit); else KISILER.push(kayit);
      kisiKaydet(); const kaydedilen = TASLAK; TASLAK = null;
      toast(kaydedilen.ad + " kaydedildi");
      const bd = kisiBedenler(kaydedilen);
      go("#/?k=" + kaydedilen.k + (bd.length ? "&b=" + encodeURIComponent(bd.join(FSEP)) : ""));   // her zaman ana listeye
      return;
    }
    if (d.kisiSil) {
      KISILER = KISILER.filter(k => k.id !== d.kisiSil); kisiKaydet(); TASLAK = null;
      toast("Profil silindi"); go("#/profil"); return;
    }
    if (d.deckReset !== undefined) { swiped = new Set(); save("ir-swiped", []); render({ scroll: 0 }); return; }
    if (d.gal) { const g = document.getElementById("it-gal"); if (g) { try { g.scrollTo({ left: +d.gal * g.clientWidth, behavior: "smooth" }); } catch (er) { g.scrollLeft = +d.gal * g.clientWidth; } } return; }
    if (d.itemSz) { itemSz[d.id] = itemSz[d.id] === d.itemSz ? "" : d.itemSz; soft(); return; }
    if (d.itemAdd) {       // ürün detayındaki düğme: bedenli üründe önce beden seçilir
      const x = FBYID[d.itemAdd] || KBYID[d.itemAdd]; if (!x) return;   // katalogdan açılan (dip listesinde olmayan) ürün de sepete girer
      const sizes = x.sz || [], sel = sizes.length === 1 ? sizes[0] : (itemSz[x.id] || "");
      if (sizes.length && !sel) { toast(evMi(x) ? "Önce ölçüsünü seç" : "Önce bedenini seç"); const el = document.getElementById("it-sz"); if (el) { el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge"); el.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
      cartPut(x.u, sel); toast("Sepete eklendi" + (sel ? ", beden " + sel : "")); soft(); return;
    }
    if (d.itemShare) { shareItem(FBYID[d.itemShare] || KBYID[d.itemShare]); return; }
    if (d.cartPut) {
      cartPut(d.cartPut, d.sz); closeSheet(true); toast("Sepete eklendi, beden " + d.sz);
      if (routeNow().indexOf("#/kaydir") === 0) { const x = FINDS.find(y => y.u === d.cartPut); if (x) deckMark(x.id); render({ scroll: 0 }); } else soft();
      return;
    }
    if (d.cartDel) { cart = cart.filter(c => !(c.u === d.cartDel && (c.sz || "") === (d.sz || ""))); cartSave(); soft(); return; }
    if (d.cartAuto) { cartAuto(d.cartAuto); return; }
    if (d.cartShop) { const g = cartRows().filter(r => r.ok && r.x.s === d.cartShop); cartShop(d.cartShop, cartLink(d.cartShop, g)); return; }
    if (d.cartGo) { cartGuide(d.cartGo); return; }
    if (d.fopen !== undefined) { openFilters(d.fopen, !!d.fopen); return; }
    if (d.fsrt !== undefined) { openSort(); return; }
    if (d.fsort !== undefined) { const F = fNorm(parse(routeNow()).params); closeSheet(true); go(findsLink(F, { s: d.fsort, n: 0 })); return; }
    if (d.fview !== undefined && FD) { FV = { v: d.fview, tek: false }; fRefresh(true); return; }
    if (d.fback !== undefined && FD) { FV = { v: "", tek: false }; fRefresh(true); return; }
    if (d.fkisi && FD) { const kisi = kisiBul(d.fkisi); if (kisi) { FD.k = kisi.k; FD.y = []; FD.b = kisiBedenler(kisi); fRefresh(); } return; }
    if (d.gtab) { gender = d.gtab; save("ir-gender", gender); return; }   // bağlantı kendisi açılır; seçim telefonda hatırlanır
    if (d.pushOk !== undefined) { pushAllow(); return; }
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
      if (d.consent === "yes") loadAnalytics(); return;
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
    if (d.reset !== undefined) {
      const lbl = document.getElementById("reset-label");
      if (!t.dataset.armed) { t.dataset.armed = "1"; lbl.textContent = "Emin misin? Silmek için tekrar dokun"; return; }
      LS_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (er) {} });
      favs = new Set(); saved = new Set(); watch = new Set(); likes = new Set(); swiped = new Set(); cart = []; addr = null; gender = "all"; userPerks = new Set(); onboarded = false; recent = []; seen = null; trackSeen();
      stack.length = 0; goReplace("#/"); return;
    }
  });

  // Adres formu sayfayı yeniden yükleyerek gönderilmez (bilgiler adrese yazılmasın diye); Enter'a basınca yalnızca cihaza kaydedilir
  document.addEventListener("submit", e => {
    if (e.target && e.target.id === "addr-form") { e.preventDefault(); addrSave(); }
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
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && e.target.closest && e.target.closest("#addr-form")) { e.preventDefault(); addrSave(); }
  });

  document.addEventListener("change", e => {
    const t = e.target;
    if (t.matches("[data-gender-select]")) { gender = t.value; save("ir-gender", gender); soft(); }

    // Kimin için: seçim değişince yaş ve beden süzgeçleri sıfırlanır (çocuk bedeni kadın listesinde anlamsızdır)
    if (t.matches("[data-fwho]")) {
      if (t.value === "yeni") { TASLAK = null; go("#/kisi/yeni"); return; }
      const kisi = t.value.slice(0, 2) === "p:" ? kisiBul(t.value.slice(2)) : null;
      if (kisi) { go(findsLink(fNorm(parse(routeNow()).params), { k: kisi.k, y: [], b: kisiBedenler(kisi), n: 0 })); return; }
      go(findsLink(fNorm(parse(routeNow()).params), { k: t.value, y: [], b: [], n: 0 })); return;
    }
    if (t.matches("[data-sort-select]")) {
      const { params } = parse(routeNow()); params.s = t.value;
      history.replaceState(null, "", urlOf("#/kampanyalar?" + new URLSearchParams(params).toString())); stack[stack.length - 1] = routeNow(); current = routeNow(); soft();
    }
  });

  document.addEventListener("focusin", e => { if (e.target.id === "pq") qOneriGoster(); });
  document.addEventListener("focusout", e => { if (e.target.id === "pq") setTimeout(() => { const a = document.activeElement; if (!a || a.id !== "pq") qOneriKapat(); }, 180); });
  // Fotoğraftan kombin: gizli dosya seçici (telefonda kamera ya da fotoğraflar)
  const FOTO_GIRIS = (() => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.id = "fotoq"; i.hidden = true; i.setAttribute("aria-hidden", "true");
    i.addEventListener("change", () => { const f = i.files && i.files[0]; i.value = ""; if (f) kombinBaslat(f); }); document.body.appendChild(i); return i; })();
  // Dipbu sayfası: adresi güncelle ve yalnızca sonuçları yeniden çiz (arama kutusu odağını korur)
  function findsSet(over) {
    const P = Object.assign({}, parse(routeNow()).params); if ("q" in over) P.q = over.q;   // arama değiştiyse süzgeç yeni aramaya göre kurulur
    const F = Object.assign(fNorm(P), over), h = findsLink(F);
    history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h;
    const box = document.getElementById("pres"), y = window.scrollY; if (box) { box.innerHTML = findsView(parse(h).params).html; galeriBagla(box); window.scrollTo(0, y); }
  }
  let qTimer;
  function runSearch(commit) {
    const el = document.getElementById("q"); if (!el) return;
    const v = el.value;
    const h = "#/ara" + (v ? "?q=" + encodeURIComponent(v) : "");
    history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h;
    refresh();
    document.getElementById("results").innerHTML = searchResults(v);
    const cb = document.querySelector("[data-clear-q]"); if (cb) cb.hidden = !v;
    if (commit && v.trim().length >= 2) { recent = [v.trim()].concat(recent.filter(r => norm(r) !== norm(v.trim()))).slice(0, 6); save("ir-recent", recent); track("search", { search_term: v.trim() }); }
  }
  document.addEventListener("input", e => {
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
  window.addEventListener("offline", () => toast("İnternet yok. Son kaydedilen kampanyalar gösteriliyor"));
  function toast(m) { const el = document.getElementById("toast"); el.textContent = m; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2200); }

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
      await LN.schedule({ notifications: [{ id, title: r.title, body: c.b.name + " · " + c.badge, schedule: { at, allowWhileIdle: true }, extra: { key: c.key } }] });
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
      const k = a && a.notification && a.notification.extra && a.notification.extra.key;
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
      const adres = gecerliAdres(a.href);
      if (NP.Browser) NP.Browser.open({ url: adres }).catch(() => window.open(adres, "_blank"));
      else window.open(adres, "_blank");
    });
  }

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
    const FOTO = ".it-gal img, .it-img img";   // çok fotoğraflı galeri ve tek fotoğraflı ürün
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
      im = hedef; kap = hedef.closest(".it-gal, .it-img");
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
    e.preventDefault(); e.stopPropagation();
    if (routeNow() !== h) { go(h); return; }     // süzgeçliyken önce temiz listeye
    basaSar();
  }, true);

  /* ================= Başlat ================= */
  refresh();
  trackSeen();
  render({ scroll: 0 });
  consentBar();
  // Geri sayımları dakikada bir güncelle (yazı yazarken, form ya da pencere açıkken dokunma)
  setInterval(() => {
    const a = document.activeElement;
    if (a && (a.tagName === "INPUT" || a.tagName === "SELECT")) return;
    if (document.getElementById("sheet")) return;
    if (/^#\/(hosgeldin|ara)/.test(routeNow())) return;
    soft();
  }, 60000);
})();
