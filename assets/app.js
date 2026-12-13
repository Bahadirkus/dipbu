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
  const RAW = window.CAMPAIGNS || [];
  const PRODUCTS = window.PRODUCTS || [];
  const PGROUPS = window.PRODUCT_GROUPS || [];
  const PMAP = Object.fromEntries(PRODUCTS.map(p => [p.k, p]));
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
  const POPULAR = ["Mont","Bot","Kazak","Jean","Ayakkabı","Takı","Parfüm","Koton","%50"];
  const NON_APPAREL = ["tesettur","taki","kozmetik"];
  const KIND_LABEL = { giyim:"Giyim", ayakkabi:"Ayakkabı", spor:"Spor", icgiyim:"İç giyim", tesettur:"Tesettür", taki:"Takı", kozmetik:"Kozmetik", coklu:"Çok markalı" };
  const KIND_PRODS = {
    coklu: null,
    giyim: PRODUCTS.map(p => p.k).filter(k => !NON_APPAREL.includes(k)),
    ayakkabi: ["ayakkabi","bot","canta","aksesuar"],
    icgiyim: ["icgiyim","corap","pijama","spor"],
    tesettur: ["tesettur","elbise","bluz","pantolon","mont","triko"],
    spor: ["spor","ayakkabi","mont","tisort","sweat","pantolon","corap","canta"],
    taki: ["taki"],
    kozmetik: ["kozmetik"]
  };
  const SYN = {
    mont:"mont kaban parka dış giyim kışlık", triko:"triko kazak hırka kaşmir yün yelek süveter süeter", ayakkabi:"ayakkabı sneaker spor ayakkabı topuklu",
    bot:"bot çizme", icgiyim:"iç giyim sütyen külot boxer", tisort:"tişört t-shirt tshirt polo atlet", sweat:"sweatshirt sweat hoodie",
    pijama:"pijama ev giyim", spor:"spor eşofman koşu fitness outdoor", gomlek:"gömlek", canta:"çanta valiz", ceket:"ceket blazer deri ceket",
    takim:"takım elbise smokin damatlık", elbise:"elbise etek abiye", bluz:"bluz", pantolon:"pantolon jean kot denim", corap:"çorap",
    aksesuar:"aksesuar kemer gözlük kravat şal eşarp", tesettur:"tesettür modest şal eşarp ferace tunik",
    taki:"takı mücevher pırlanta altın gümüş kolye küpe yüzük bileklik bilezik saat kol saati",
    kozmetik:"kozmetik makyaj ruj fondöten maskara cilt bakım krem deodorant duş jeli parfüm koku saç bakım"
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
  const LS_KEYS = ["ir-cart","ir-fav","ir-saved","ir-gender","ir-perks","ir-onb","ir-recent","ir-watch","ir-seen","ir-hint","ir-consent"];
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
    ALL = RAW.map(c => ({ ...c, key: keyOf(c), b: BRANDS[c.brand] || { name: c.brand, color: "#444", kind: "giyim", url: "#" }, st: statusOf(c, now, t0) }));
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
  const tl = n => Math.round(n).toLocaleString("tr-TR") + " TL";
  // Ürün fiyatı mağazadaki gibi yazılır: kuruş varsa yuvarlanmaz (466,65 TL)
  const tlx = v => Number(v).toLocaleString("tr-TR", Number.isInteger(+v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TL";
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
  function loadAnalytics() {
    if (!SITE.ga4 || window.gtag) return;
    const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(SITE.ga4);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date()); window.gtag("config", SITE.ga4, { anonymize_ip: true });
  }
  function consentBar() {
    if (!SITE.ga4) return;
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
    share: sv('<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>'),
    heart: sv('<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>'),
    bell: sv('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'),
    cal: sv('<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/>'),
    chev: sv('<path d="m9 18 6-6-6-6"/>', "chev"),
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
  function appbarRoot(title, extra) {
    return '<header class="appbar"><div class="appbar-in">' +
      (title ? "<h1>" + esc(title) + "</h1>" : '<a class="brandmark" href="#/" aria-label="Dipbu ana sayfa"><img class="wm" src="assets/logo.svg" alt="Dipbu" width="77" height="34"></a>') +
      (extra || "") +
      (title && title !== "Kategoriler" ? '<a class="icon-btn" href="#/ara" aria-label="Ara">' + I.search + "</a>" : "") +
      '<a class="icon-btn cart-btn" href="#/sepet" aria-label="Sepetim' + (cart.length ? ", " + cart.length + " ürün" : "") + '">' + I.bag + (cart.length ? '<i class="cart-n">' + cart.length + "</i>" : "") + "</a>" +
      '<a class="icon-btn" href="#/profil" aria-label="Profilim">' + I.user + "</a></div>" +
      (title && title !== "Kategoriler" ? "" : '<div class="appbar-sub"><a class="search-pill" href="#/ara">' + I.search + "<span>Mont, bot, takı, mağaza ara…</span></a></div>") + "</header>";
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
  const szGroup = x => (x.p === "ayakkabi" || x.p === "bot") ? "a" : ((x.g || []).includes("cocuk") ? "c" : "g");
  // Stok bilgisi çabuk eskir: mağazası 14 saatten uzun süredir okunamayan ürün gösterilmez (günde 4 okuma yapılır)
  const STALE_MS = 14 * 3600e3;
  function findsRaw() {       // güncel ve geçerli tüm ürünler (cinsiyet süzgeci yok); saatte bir yeniden hesaplanır
    const t0 = today0(), now = Date.now(), key = isoDay(t0) + "-" + new Date().getHours();
    if (FINDS && FINDS_DAY === key) return FINDS;
    FINDS_DAY = key;
    const seenAt = window.PRODUCT_SEEN || {};
    const fresh = x => seenAt[x.s] ? now - new Date(seenAt[x.s] + ":00+03:00").getTime() <= STALE_MS : dDiff(parseDay(x.seen), t0) <= EVERY + 1;
    FINDS = (window.DEALS || []).filter(x => BRANDS[x.s] && PMAP[x.p] && x.old > x.now && x.u && fresh(x))
      .map(x => {
        // eff: ödenecek tutar. Mağaza ürün sayfasında sepet fiyatını kendisi hesaplayıp veriyorsa o, yoksa etiket fiyatı
        const o = Object.assign({}, x); o.eff = x.bp > 0 && x.bp < x.now ? x.bp : x.now; o.pct = Math.round((1 - o.eff / x.old) * 100);
        if (o.sz) { const gr = szGroup(o); o.szt = o.sz.map(v => gr + ":" + v); }
        o.id = pidOf(x.u);
        return o;
      })
      .sort((a, b) => b.pct - a.pct || a.eff - b.eff);
    FBYID = {}; FINDS.forEach(x => { FBYID[x.id] = x; });
    return FINDS;
  }
  function finds(cat) { return findsRaw().filter(x => genOK({ gen: x.g }) && (!cat || x.p === cat)); }
  // Beden sırası: harf bedenler küçükten büyüğe, sonra sayılar, sonra diğerleri
  const SZ_ORDER = ["XXS","2XS","XS","S","S/M","M","M/L","L","L/XL","XL","XXL","2XL","XXXL","3XL","4XL","5XL","6XL"];
  const szRank = v => { const i = SZ_ORDER.indexOf(v); if (i >= 0) return [0, i]; const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? [2, 0] : [1, n]; };
  const sortSizes = a => a.slice().sort((x, y) => { const p = szRank(x), q = szRank(y); return p[0] - q[0] || p[1] - q[1] || String(x).localeCompare(String(y), "tr"); });
  const AGES = [["0-2", "0-2 yaş"], ["3-6", "3-6 yaş"], ["7-10", "7-10 yaş"], ["11-14", "11-14 yaş"]];
  const WHO = [["all", "Hepsi"], ["kadin", "Kadın"], ["erkek", "Erkek"], ["cocuk", "Çocuk"]];
  function findsMixed(n) {   // ana sayfa için: önce her mağazadan en iyisi
    const all = finds(), seenS = new Set(), out = all.filter(x => seenS.has(x.s) ? false : seenS.add(x.s));
    all.forEach(x => { if (out.length < n && !out.includes(x)) out.push(x); });
    return out.slice(0, n);
  }
  const itemHref = x => "#/dipbu?p=" + x.id;
  const findAttrs = x => 'href="' + itemHref(x) + '" data-pu="' + esc(x.u) + '"';          // Dipbu'daki ürün detayı
  const storeAttrs = x => 'href="' + esc(x.aff || x.u) + '" target="_blank" rel="' + relOut(x.aff) + '" data-out="' + x.s + '" data-ck="urun"';   // mağazadaki ürün sayfası
  const viaTxt = x => norm(x.b) === norm(BRANDS[x.s].name) ? "" : '<span class="via">' + esc(BRANDS[x.s].name) + "</span>";
  function findCard(x, selSize) {   // görsel mağazanın kendi sunucusundan yüklenir; yüklenemezse mağaza logosu kalır
    return '<a class="pcard" ' + findAttrs(x) + '><span class="pimg">' + logoOpen(x.s, " lg") + "</span>" +
      (x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
      '<span class="pct fig">' + fig("%" + x.pct) + '</span>' +
      '<button class="padd' + (cart.some(c => c.u === x.u) ? " on" : "") + '" data-cart-add="' + esc(x.u) + '" aria-label="' + (cart.some(c => c.u === x.u) ? "Sepette, bir beden daha ekle" : "Sepete ekle") + '">' + (cart.some(c => c.u === x.u) ? I.check : I.plus) + '</button></span><span class="pb"><span class="nm">' + esc(x.b) + "</span>" + viaTxt(x) + '</span><span class="pn">' + esc(x.n) + "</span>" +
      (x.eff < x.now
        ? '<span class="p-price"><s>' + tlx(x.old) + '</s> <span class="pl">' + tlx(x.now) + '</span></span><span class="pbk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></span>"
        : '<span class="p-price"><s>' + tlx(x.old) + "</s> <b>" + tlx(x.eff) + "</b></span>") + szRow(x, selSize) + "</a>";
  }
  // Mağazada stokta görülen bedenler; seçili bedenler koyu ve önde gösterilir
  function szRow(x, sels) {
    if (!x.sz || !x.sz.length) return "";
    const gr = szGroup(x), on = new Set((sels || []).filter(t => t.slice(0, 2) === gr + ":").map(t => t.slice(2)));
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
  const FSEP = "~", F_DISC = [50, 60, 70], F_PRICE = [500, 1000, 2500, 5000], F_SORT = [["", "Önce en yüksek indirim"], ["ucuz", "Önce en ucuz"], ["pahali", "Önce en pahalı"]];
  const fList = v => Array.isArray(v) ? v.slice() : (v ? String(v).split(FSEP).filter(Boolean) : []);
  function fNorm(P) {
    return { k: WHO.some(w => w[0] === P.k) ? P.k : gender, y: fList(P.y).filter(v => AGES.some(a => a[0] === v)), u: fList(P.u).filter(k => PMAP[k]), b: fList(P.b), m: fList(P.m),
      i: F_DISC.includes(+P.i) ? +P.i : 0, f: F_PRICE.includes(+P.f) ? +P.f : 0, s: F_SORT.some(x => x[0] === P.s) ? P.s : "", q: String(P.q || "").trim(), n: parseInt(P.n, 10) || 0 };
  }
  function findsLink(F, over) {
    const o = Object.assign({}, F, over), q = [];
    if (o.k && o.k !== gender) q.push("k=" + o.k);
    ["y", "u", "b", "m"].forEach(k => { const v = fList(o[k]); if (v.length) q.push(k + "=" + encodeURIComponent(v.join(FSEP))); });
    if (o.i) q.push("i=" + o.i); if (o.f) q.push("f=" + o.f); if (o.s) q.push("s=" + o.s);
    if (o.q) q.push("q=" + encodeURIComponent(o.q)); if (o.n) q.push("n=" + o.n);
    return "#/dipbu" + (q.length ? "?" + q.join("&") : "");
  }
  // skip: sayısı hesaplanan süzgecin kendisi uygulanmaz (seçenek sayıları diğer seçimlere göre gösterilir)
  function fApply(F, skip) {
    let l = findsRaw();
    if (F.k !== "all") l = l.filter(x => (x.g || []).includes(F.k));
    if (skip !== "y" && F.y.length && F.k === "cocuk") l = l.filter(x => (x.age || []).some(a => F.y.includes(a)));
    if (F.q) { const ws = norm(F.q).split(/\s+/).filter(Boolean); l = l.filter(x => { const t = norm(x.b + " " + x.n + " " + BRANDS[x.s].name + " " + PMAP[x.p].name); return ws.every(w => t.includes(w)); }); }
    if (skip !== "u" && F.u.length) l = l.filter(x => F.u.includes(x.p));
    if (skip !== "b" && F.b.length) l = l.filter(x => (x.szt || []).some(t => F.b.includes(t)));   // seçili bedenlerden biri stokta olmalı; beden bilgisi olmayan ürün gösterilmez
    if (skip !== "m" && F.m.length) l = l.filter(x => F.m.includes(x.b));
    if (skip !== "i" && F.i) l = l.filter(x => x.pct >= F.i);
    if (skip !== "f" && F.f) l = l.filter(x => x.eff <= F.f);
    return l;
  }
  const fCount = F => (F.k === "cocuk" ? F.y.length : 0) + F.u.length + F.b.length + F.m.length + (F.i ? 1 : 0) + (F.f ? 1 : 0);
  const szLabel = t => { const g = t.slice(0, 1), v = t.slice(2); return g === "a" ? v + " numara" : /[a-zğüşöçı]/i.test(v) && v.length > 4 ? v : v + " beden"; };
  const I_FILTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 5h-7M10 5H3M21 12h-9M8 12H3M21 19h-5M12 19H3M14 3v4M8 10v4M16 17v4"/></svg>';
  // Filtrele sayfasının gövdesi: her seçeneğin yanında, diğer seçimlerle birlikte kaç ürün kaldığı yazar
  function fSheetBody(F) {
    const cnt = (l, f) => { const m = {}; l.forEach(x => f(x).forEach(v => { m[v] = (m[v] || 0) + 1; })); return m; };
    const opt = (k, v, label, n, on, cls) => '<button class="fo' + (cls || "") + (on ? " on" : "") + '" data-f="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + (on ? "true" : "false") + '"' + (n === 0 && !on ? " disabled" : "") + ">" + esc(label) + (n != null ? ' <span class="n">' + n + "</span>" : "") + "</button>";
    const sec = (t, sub, inner) => inner ? '<section class="fsec"><h3>' + t + (sub ? ' <span>' + sub + "</span>" : "") + '</h3><div class="fopts">' + inner + "</div></section>" : "";
    const cU = cnt(fApply(F, "u"), x => [x.p]), cB = cnt(fApply(F, "b"), x => x.szt || []), cM = cnt(fApply(F, "m"), x => [x.b]);
    const cY = F.k === "cocuk" ? cnt(fApply(F, "y"), x => x.age || []) : {};
    const sizes = g => sortSizes(Object.keys(cB).filter(t => t.slice(0, 2) === g + ":" && (cB[t] >= 3 || F.b.includes(t))).concat(F.b.filter(t => t.slice(0, 2) === g + ":" && !cB[t])).filter((v, i, a) => a.indexOf(v) === i).map(t => t.slice(2)))
      .map(v => opt("b", g + ":" + v, v, null, F.b.includes(g + ":" + v), " sq" + (cB[g + ":" + v] ? "" : " zero"))).join("");
    const lI = fApply(F, "i"), lF = fApply(F, "f");
    return '<section class="fsec"><h3>Kimin için</h3><div class="fseg">' + WHO.map(w => '<button class="' + (F.k === w[0] ? "on" : "") + '" data-f="k" data-v="' + w[0] + '" aria-pressed="' + (F.k === w[0]) + '">' + w[1] + "</button>").join("") + "</div></section>" +
      (F.k === "cocuk" ? sec("Yaş", "", AGES.filter(a => cY[a[0]] || F.y.includes(a[0])).map(a => opt("y", a[0], a[1], cY[a[0]] || 0, F.y.includes(a[0]))).join("")) : "") +
      sec("Kategori", "", Object.keys(cU).sort((a, b) => cU[b] - cU[a]).map(k => opt("u", k, PMAP[k].name, cU[k], F.u.includes(k))).join("")) +
      sec("Beden", "birden çok seçebilirsin", sizes("g")) + sec("Ayakkabı numarası", "", sizes("a")) + sec("Çocuk bedeni", "", sizes("c")) +
      sec("İndirim", "", F_DISC.map(v => opt("i", v, "%" + v + " ve üzeri", lI.filter(x => x.pct >= v).length, F.i === v)).join("")) +
      sec("Fiyat", "", F_PRICE.map(v => opt("f", v, tl(v) + " ve altı", lF.filter(x => x.eff <= v).length, F.f === v)).join("")) +
      sec("Marka", "", Object.keys(cM).sort((a, b) => cM[b] - cM[a] || a.localeCompare(b, "tr")).map(k => opt("m", k, k, cM[k], F.m.includes(k))).join(""));
  }
  let FD = null;   // Filtrele sayfasındaki taslak seçim; "ürünü göster"e basınca uygulanır
  function fCta(F) { const n = fApply(F).length; return n ? n.toLocaleString("tr-TR") + " ürünü göster" : "Uyan ürün yok"; }
  function openFilters() {
    FD = fNorm(parse(routeNow()).params); FD.n = 0;
    openSheet('<div class="fs-head"><h2 id="sheet-t">Filtrele</h2><button class="fs-clear" data-fclear>Temizle</button><button class="clear-btn" data-close-sheet aria-label="Kapat">' + I.x + "</button></div>" +
      '<div class="fs-body" id="fs-body">' + fSheetBody(FD) + '</div><div class="fs-foot"><button class="btn accent block" data-fapply id="fs-apply">' + fCta(FD) + "</button></div>");
    document.querySelector("#sheet .sheet").classList.add("filters");
  }
  function fRefresh() {
    const b = document.getElementById("fs-body"); if (!b) return;
    const y = b.scrollTop; b.innerHTML = fSheetBody(FD); b.scrollTop = y;
    const c = document.getElementById("fs-apply"), n = fApply(FD).length; c.textContent = fCta(FD); c.disabled = !n;
  }
  function findsView(params) {
    const F = fNorm(params), total = findsRaw().length;
    let l = fApply(F);
    if (F.s === "ucuz") l = l.slice().sort((a, b) => a.eff - b.eff || b.pct - a.pct);
    if (F.s === "pahali") l = l.slice().sort((a, b) => b.eff - a.eff || b.pct - a.pct);
    const shown = Math.min(l.length, Math.max(60, F.n || 60)), nF = fCount(F);
    const cU = {}; fApply(F, "u").forEach(x => { cU[x.p] = (cU[x.p] || 0) + 1; });
    const catKeys = Object.keys(cU).concat(F.u.filter(k => !cU[k])).sort((a, b) => (cU[b] || 0) - (cU[a] || 0)); F.u.forEach(k => { cU[k] = cU[k] || 0; });
    const drop = (k, v) => findsLink(F, { [k]: Array.isArray(F[k]) ? F[k].filter(x => x !== v) : 0, n: 0 });
    const act = (F.k === "cocuk" ? F.y.map(v => [AGES.find(a => a[0] === v)[1], drop("y", v)]) : [])
      .concat(F.b.map(v => [szLabel(v), drop("b", v)]), F.m.map(v => [v, drop("m", v)]),
        F.i ? [["%" + F.i + " ve üzeri", drop("i")]] : [], F.f ? [[tl(F.f) + " ve altı", drop("f")]] : []);
    const seenAt = window.PRODUCTS_SEEN_AT ? fDay(parseDay(window.PRODUCTS_SEEN_AT.slice(0, 10))) + " " + window.PRODUCTS_SEEN_AT.slice(11, 16) : (window.PRODUCTS_UPDATED ? fLong(parseDay(window.PRODUCTS_UPDATED)) : "");
    const html =
      '<div class="fbar"><button class="fbtn' + (nF ? " on" : "") + '" data-fopen aria-haspopup="dialog">' + I_FILTER + "Filtrele" + (nF ? ' <b>' + nF + "</b>" : "") + "</button>" +
        '<label class="chip-select' + (F.s ? " on" : "") + '"><span class="sr">Sırala</span><select data-fsort>' + F_SORT.map(x => '<option value="' + x[0] + '"' + (F.s === x[0] ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></label>" +
        '<span class="divider-v"></span>' + WHO.slice(1).map(w => '<a class="chip' + (F.k === w[0] ? " on" : "") + '" href="' + findsLink(F, { k: F.k === w[0] ? "all" : w[0], y: [], n: 0 }) + '"' + (F.k === w[0] ? ' aria-current="true"' : "") + ">" + w[1] + "</a>").join("") + "</div>" +
      // Kategoriler her zaman görünür: dokununca eklenir, yeniden dokununca çıkar (birden çok seçilebilir)
      (catKeys.length ? '<div class="chips fcats"><a class="chip' + (F.u.length ? "" : " on") + '" href="' + findsLink(F, { u: [], b: [], n: 0 }) + '">Tümü</a>' +
        catKeys.map(k => '<a class="chip' + (F.u.includes(k) ? " on" : "") + '" href="' + findsLink(F, { u: F.u.includes(k) ? F.u.filter(x => x !== k) : F.u.concat(k), n: 0 }) + '"' + (F.u.includes(k) ? ' aria-current="true"' : "") + ">" + esc(PMAP[k].name) + ' <span class="n">' + cU[k] + "</span></a>").join("") + "</div>" : "") +
      (act.length || F.u.length ? '<div class="chips fact">' + act.map(a => '<a class="chip act" href="' + a[1] + '" aria-label="' + esc(a[0]) + ' süzgecini kaldır">' + esc(a[0]) + I.x + "</a>").join("") +
        '<a class="chip clr" href="' + findsLink({ k: F.k, q: F.q, s: F.s }) + '">Temizle</a></div>' : "") +
      (l.length
        ? '<p class="fcount"><b>' + l.length.toLocaleString("tr-TR") + "</b> ürün" + (F.b.length ? ", seçtiğin beden stokta" : "") + "</p>" +
          '<div class="pgrid">' + l.slice(0, shown).map(x => findCard(x, F.b)).join("") + "</div>" +
          (l.length > shown ? '<div class="more-row"><button class="btn line block" data-more="' + (shown + 60) + '">Daha fazla göster (' + (l.length - shown).toLocaleString("tr-TR") + " ürün daha)</button></div>" : "") +
          '<p class="note">Fiyat ve beden bilgisi ' + seenAt + " tarihinde mağazanın kendi sitesinde görüldü. Stok hızlı değişir; son fiyat ve beden durumu mağazanın sayfasındadır. “Sepette” yazan tutar, mağazanın ürün sayfasında kendi hesaplayıp gösterdiği sepet fiyatıdır; üstündeki tutar sitedeki etiket fiyatıdır. Beden kutusu olmayan ürün tek ebattır ya da beden seçimi yoktur. Yalnızca ürün sayfası okunabilen ve en az %30 indirimli ürünler listelenir. Dipbu ürün satmaz.</p>"
        : empty("", "Bu seçimlere uyan ürün yok", (F.b.length ? "Seçtiğin beden stokta görülen ürün kalmadı. " : "") + "Bir süzgeci kaldır ya da aramayı değiştir.", findsLink({ k: F.k }), "Süzgeçleri temizle"));
    return { html, total, stores: brandsOf(findsRaw().map(x => ({ brand: x.s }))).length, q: F.q };
  }
  /* ===== Ürün detayı: beden seçilir, Dipbu sepetine eklenir; mağazadaki sayfa isteyen için ikincil bağlantıdır ===== */
  const itemSz = {};   // ürün detayında seçilen beden (ürün kimliğine göre, oturum boyunca)
  function scrItem(id) {
    findsRaw(); const x = FBYID[id];
    if (!x) return { tab: "dipbu", html: appbarBack("Ürün", "#/dipbu") + empty("", "Bu ürün artık listede yok", "İndirimi bitmiş ya da stoğu tükenmiş olabilir. Liste günde 4 kez mağazaların sitesinden yeniden okunur.", "#/dipbu", "İndirimli ürünlere dön") };
    const b = BRANDS[x.s], sizes = x.sz && x.sz.length ? sortSizes(x.sz) : [];
    let sel = sizes.length === 1 ? sizes[0] : (itemSz[id] || ""); if (sel && !sizes.includes(sel)) sel = "";
    const inCart = cart.some(c => c.u === x.u && (c.sz || "") === sel), need = sizes.length && !sel;
    const seen = (window.PRODUCT_SEEN || {})[x.s], seenTxt = seen ? fDay(parseDay(seen.slice(0, 10))) + " " + seen.slice(11, 16) : fLong(parseDay(x.seen));
    const genTxt = (x.g || []).length >= 3 ? "Herkes" : (x.g || []).map(g => GENDER_LABEL[g]).join(", ");
    const sim = findsRaw().filter(y => y !== x && y.p === x.p && (y.g || []).some(g => (x.g || []).includes(g))).slice(0, 10);
    const cartBtn = '<a class="icon-btn cart-btn" href="#/sepet" aria-label="Sepetim' + (cart.length ? ", " + cart.length + " ürün" : "") + '">' + I.bag + (cart.length ? '<i class="cart-n">' + cart.length + "</i>" : "") + "</a>";
    return { noTab: true, title: x.b + " " + x.n, html: appbarBack(b.name, "#/dipbu", '<button class="icon-btn" data-item-share="' + x.id + '" aria-label="Paylaş">' + I.share + "</button>" + cartBtn) +
      '<article class="it"><div class="it-img">' + logoOpen(x.s, " lg") + "</span>" +
        (x.img ? '<img src="' + esc(x.img) + '" alt="' + esc(x.b + " " + x.n) + '" decoding="async" referrerpolicy="no-referrer" onload="this.parentNode.classList.add(\'ld\')" onerror="this.remove()">' : "") +
        '<span class="pct fig">' + fig("%" + x.pct) + "</span></div>" +
      '<div class="it-main"><p class="it-brand"><a href="#/marka/' + x.s + '">' + esc(x.b) + "</a>" + viaTxt(x) + '</p><h2 class="it-name">' + esc(x.n) + "</h2>" +
        (x.eff < x.now
          ? '<p class="it-price"><s>' + tlx(x.old) + '</s> <span class="pl">' + tlx(x.now) + '</span></p><p class="pbk it-bk"><i>Sepette</i> <b>' + tlx(x.eff) + "</b></p>"
          : '<p class="it-price"><s>' + tlx(x.old) + "</s> <b>" + tlx(x.eff) + "</b></p>") +
        '<p class="it-save">İlk fiyatından ' + tlx(Math.round((x.old - x.eff) * 100) / 100) + " düşük" + (x.eff < x.now ? "; “Sepette” tutarı mağazanın ürün sayfasında gösterdiği sepet fiyatıdır" : "") + ".</p>" +
        (sizes.length
          ? '<div class="it-sz" id="it-sz"><h3>Beden' + (sel ? ' <span>' + esc(sel) + "</span>" : "") + '</h3><div class="fopts">' +
              sizes.map(v => '<button class="fo sq' + (v === sel ? " on" : "") + '" data-item-sz="' + esc(v) + '" data-id="' + x.id + '" aria-pressed="' + (v === sel) + '">' + esc(v) + "</button>").join("") +
              "</div><small>Yalnızca mağazada stokta görülen bedenler listelenir.</small></div>"
          : "") +
        '<div class="info it-info">' +
          '<div class="info-row"><span class="k">Satıcı</span><span class="v"><a href="#/marka/' + x.s + '">' + esc(b.name) + "</a></span></div>" +
          '<div class="info-row"><span class="k">Kategori</span><span class="v">' + esc(PMAP[x.p].name) + (genTxt ? ", " + esc(genTxt) : "") + "</span></div>" +
          '<div class="info-row"><span class="k">Son kontrol</span><span class="v">' + seenTxt + "</span></div>" +
        "</div>" +
        '<a class="it-out" ' + storeAttrs(x) + ">Ürünü " + esc(b.name) + " sitesinde gör" + I.ext + "</a>" +
        '<p class="note it-note">Fiyat ve beden bilgisi yukarıdaki tarihte mağazanın kendi sitesinde görüldü; stok hızlı değişir. Ürünü mağaza satar ve gönderir, ödeme mağazanın sitesinde yapılır. Dipbu para almaz.</p>' +
      "</div></article>" +
      (sim.length ? '<section class="section" style="margin-top:28px">' + secHead("Benzer ürünler", PMAP[x.p].name + ", en yüksek indirim önce", findsLink({ u: [x.p] }), "Tümü") + '<div class="rail">' + sim.map(y => findCard(y)).join("") + "</div></section>" : "") +
      '<div class="actionbar"><div class="actionbar-in it-bar"><div class="it-barp"><small>' + (x.eff < x.now ? "Sepette" : "%" + x.pct + " indirimli") + "</small><b>" + tlx(x.eff) + "</b></div>" +
        (inCart
          ? '<a class="btn" href="#/sepet">' + I.check + "Sepette, sepete git</a>"
          : '<button class="btn accent" data-item-add="' + x.id + '">' + (need ? "Beden seç" : "Sepete ekle") + "</button>") +
      "</div></div>",
      // fotoğraf önbellekten anında gelirse kutu hemen fotoğrafın kendi oranına geçer (yeniden çizimde sıçrama olmaz)
      after: () => { const im = document.querySelector(".it-img img"); if (im && im.complete && im.naturalWidth) im.parentNode.classList.add("ld"); } };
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
    return cart.map(c => { const x = by[c.u]; return { c, x, ok: !!x && (c.sz ? (x.sz || []).includes(c.sz) : !(x.sz && x.sz.length)) }; });
  }
  function cartPut(u, sz) {
    sz = sz || "";
    if (!cart.some(c => c.u === u && (c.sz || "") === sz)) { cart.push(sz ? { u, sz } : { u }); cartSave(); track("add_to_cart", { product: u }); }
  }
  function cartSheet(x) {    // beden seçimi: yalnızca mağazada stokta görülen bedenler
    openSheet('<h2 id="sheet-t">Beden seç</h2><p>' + esc(x.b) + ", " + esc(x.n) + '</p><div class="fopts">' +
      sortSizes(x.sz).map(v => '<button class="fo sq' + (cart.some(c => c.u === x.u && c.sz === v) ? " on" : "") + '" data-cart-put="' + esc(x.u) + '" data-sz="' + esc(v) + '">' + esc(v) + "</button>").join("") +
      '</div><small>Yalnızca mağazada stokta görülen bedenler listelenir.</small><button class="btn block ghost" data-close-sheet>Vazgeç</button>');
  }
  // Mağazada otomatik sepet: bağlantıyla sepete eklemeye izin veren mağazada (Shopify) tek dokunuşla ödeme sayfası açılır
  function cartLink(s, rows) {
    const cfg = (window.PRODUCT_COLLECT || {})[s];
    if (!cfg || cfg.type !== "shopify") return "";
    const ids = rows.map(r => r.x.v && r.x.v[r.c.sz || ""]);
    if (!ids.length || ids.some(v => !v)) return "";
    return new URL(rows[0].x.u).origin + "/cart/" + ids.map(v => v + ":1").join(",");
  }
  function scrCart() {
    const rows = cartRows(), groups = {};
    rows.forEach(r => { const s = r.x ? r.x.s : "_"; (groups[s] = groups[s] || []).push(r); });
    const keys = Object.keys(groups).filter(k => k !== "_").sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const gone = groups._ || [];
    if (!cart.length) return { tab: "dipbu", html: appbarBack("Sepetim", "#/dipbu") + empty("", "Sepetin boş", "Ürünlerin üzerindeki + düğmesiyle sepete ekle. Ürünler mağazalarına göre gruplanır, ödemeyi her mağazanın kendi sitesinde yaparsın.", "#/dipbu", "Ürünlere göz at") };
    const row = r => '<div class="crow' + (r.ok ? "" : " off") + '">' +
      (r.x ? '<a class="cimg" href="' + itemHref(r.x) + '" aria-label="Ürün detayını aç">' + (r.x.img ? '<img src="' + esc(r.x.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</a>" : '<span class="cimg"></span>') +
      '<span class="cbody"><b>' + esc(r.x ? r.x.n : "Bu ürün artık listede yok") + "</b>" +
      (r.x ? '<span class="cmeta">' + (r.c.sz ? "Beden " + esc(r.c.sz) : "Tek ebat") + (r.ok ? "" : ' <em>Stokta görünmüyor</em>') + "</span>" +
        '<span class="cprice">' + (r.x.eff < r.x.now ? "Sepette " : "") + tlx(r.x.eff) + "</span>" : "") + "</span>" +
      '<button class="clear-btn" data-cart-del="' + esc(r.c.u) + '" data-sz="' + esc(r.c.sz || "") + '" aria-label="Sepetten çıkar">' + I.x + "</button></div>";
    const nOk = rows.filter(r => r.ok).length;
    return { tab: "dipbu", html: appbarBack("Sepetim", "#/dipbu") +
      '<div class="hello"><p>' + nOk + " ürün, " + keys.filter(k => groups[k].some(r => r.ok)).length + " mağaza. Ödemeyi her mağazanın kendi sitesinde yaparsın; satıcı mağazadır, Dipbu para almaz.</p></div>" +
      keys.map(s => {
        const g = groups[s], okRows = g.filter(r => r.ok), sum = okRows.reduce((t, r) => t + r.x.eff, 0), link = cartLink(s, okRows);
        return '<section class="cgroup"><h3>' + logoOpen(s, " sm") + "</span>" + esc(BRANDS[s].name) + ' <span class="n">' + g.length + " ürün</span></h3>" + g.map(row).join("") +
          (okRows.length ? '<div class="csum"><span>Ara toplam</span><b>' + tlx(Math.round(sum * 100) / 100) + "</b></div>" +
            (link ? '<a class="btn accent block" href="' + esc(link) + '" target="_blank" rel="noopener" data-out="' + s + '" data-ck="sepet">' + esc(BRANDS[s].name) + " ödeme sayfasına geç" + I.ext + "</a>" +
                '<p class="cnote">Ürünler mağazanın sepetine eklenmiş olarak, üye olmadan ödeme sayfası açılır.</p>'
              : '<button class="btn block" data-cart-go="' + s + '">' + esc(BRANDS[s].name) + " sitesinde tamamla</button>" +
                '<p class="cnote">Bu mağaza, sepetine dışarıdan bağlantıyla ürün eklemeye izin vermiyor. Ürünlerini sırayla açarız; bedenini seçip mağazanın sepetine sen eklersin.</p>')
            : '<p class="cnote">Bu mağazadaki ürünlerin hiçbiri şu an stokta görünmüyor.</p>') + "</section>";
      }).join("") +
      (gone.length ? '<section class="cgroup"><h3>Artık listede olmayanlar</h3>' + gone.map(row).join("") + "</section>" : "") +
      '<p class="note">Fiyat ve stok mağazada son okunduğu andaki durumdur; kesin tutarı ve kargo ücretini mağazanın ödeme sayfası gösterir.</p>' };
  }
  // Sitede (uygulama dışında) otomatik ekleyemediğimiz mağaza: ürünler sırayla açılır
  function cartGuide(s) {
    const rows = cartRows().filter(r => r.ok && r.x.s === s);
    openSheet('<h2 id="sheet-t">' + esc(BRANDS[s].name) + '</h2><p>Ürünleri sırayla aç, bedenini seçip mağazanın sepetine ekle. Sonuncudan sonra mağazada ödemeye geç.</p><ol class="steps">' +
      rows.map((r, i) => '<li class="step"><span class="step-n">' + (i + 1) + '</span><div class="step-b"><p>' + esc(r.x.n) + (r.c.sz ? ", beden " + esc(r.c.sz) : "") + '</p><a class="step-link" href="' + esc(r.x.u) + '" target="_blank" rel="noopener" data-out="' + s + '" data-ck="sepet">Ürünü mağazada aç</a></div></li>').join("") +
      '</ol><button class="btn block ghost" data-close-sheet>Kapat</button>');
  }
  function scrFinds(params) {
    const v = findsView(params);
    if (!v.total) return { tab: "dipbu", html: appbarRoot("Dipbu") + '<div class="hello"><h2>Dipbu\'da buldum</h2><p>Mağazaların indirim sayfalarından seçilmiş ürünler burada listelenir.</p></div>' +
      empty("", "Bugün listelenecek ürün yok", "Liste yenilendiğinde ürünler burada görünür.", "#/", "Kampanyalara göz at") };
    return { tab: "dipbu", html: appbarRoot("Dipbu") +
      '<div class="hello"><h2>Dipbu\'da buldum</h2><p>' + v.stores + " mağazanın indirim sayfalarından " + v.total.toLocaleString("tr-TR") + " ürün. Beğendiğini sepetine ekle, ödemeyi mağazasında yap.</p></div>" +
      '<div class="psearch"><label class="search-field">' + I.search + '<span class="sr">Ürünlerde ara</span><input type="search" id="pq" value="' + esc(v.q) + '" placeholder="Ürün, marka ya da mağaza ara" autocomplete="off" enterkeyhint="search"></label></div>' +
      '<div id="pres">' + v.html + "</div>" };
  }

  function footerLinks() {
    return '<div class="foot-brand"><img src="assets/logo.svg" alt="Dipbu" width="54" height="24"><span>Dipbu\'da buldum.</span></div><nav class="foot-social" aria-label="Sosyal medya"><a href="https://www.instagram.com/dipbu.app/" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@dipbu.app" target="_blank" rel="noopener">TikTok</a><a href="https://x.com/dipbuapp" target="_blank" rel="noopener">X</a><a href="https://www.facebook.com/profile.php?id=61597221013801" target="_blank" rel="noopener">Facebook</a></nav><nav class="foot-links" aria-label="Site bilgileri"><a href="#/hakkinda">Hakkımızda</a><a href="#/gizlilik">Gizlilik</a><a href="#/kosullar">Kullanım koşulları</a></nav>';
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
      '<div class="onb-body"><div class="onb-hero"><img class="bm" src="assets/favicon.svg" alt="" width="64" height="64"><h1>Giyimden takıya, indirimler tek yerde</h1><p>' + brandN + ' mağazanın güncel kampanyaları. Ne almak istediğini seç, nerede indirimde olduğunu gör.</p></div>' +
      '<ul class="onb-points"><li><span>' + I.grid + '</span>Ürüne göre bak: mont, bot, takı, parfüm…</li><li><span>' + I.bell + '</span>Bitmeden ya da başlarken hatırlatma al</li><li><span>' + I.card + '</span>Kartına ve operatörüne özel indirimleri gör</li></ul>' +
      '<div class="onb-q">Kimin için bakıyorsun?</div><div class="options">' +
      GENDERS.map(([k, l]) => '<button class="opt' + (gender === k && onboarded ? " on" : "") + '" data-onb-gender="' + k + '">' + l + "</button>").join("") +
      "</div></div></div>" };
  }

  // --- Keşfet ---
  const dataAge = () => window.DATA_UPDATED ? Math.round((today0() - parseDay(window.DATA_UPDATED)) / 864e5) : 0;
  const freshText = () => { const a = dataAge(); return a <= 0 ? "bugün güncellendi" : a === 1 ? "dün güncellendi" : a + " gün önce güncellendi"; };
  function scrHome() {
    const live = ITEMS.filter(c => isLive(c) && vis(c));
    const ending = live.filter(c => c.st.kind === "active" && c.st.daysLeft <= 1).sort((a, b) => (favs.has(b.brand) - favs.has(a.brand)) || byPct(a, b));
    const todayN = live.filter(c => c.st.kind === "active" && c.st.daysLeft === 0).length;
    const fresh = live.filter(isNew).sort((a, b) => (favs.has(b.brand) - favs.has(a.brand)) || byPct(a, b));
    const seenB = new Set();
    const top = live.filter(c => c.pct > 0 && !c.perk && c.type !== "sezon").sort(byPct).filter(c => seenB.has(c.brand) ? false : seenB.add(c.brand)).slice(0, 8);
    const season = ITEMS.filter(c => c.type === "sezon" && genOK(c) && (c.st.kind === "soon" || (c.st.kind === "open" && c.st.started))).sort((a, b) => {
      const da = a.st.kind === "soon" ? a.st.startDate : a.st.started, db = b.st.kind === "soon" ? b.st.startDate : b.st.started; return da - db; });
    const stores = Object.keys(BRANDS).filter(k => liveFor(k).length).sort((a, b) => (favs.has(b) - favs.has(a)) || (liveFor(b).length - liveFor(a).length)).slice(0, 14);
    const pc = perkCount(), udeals = [...userPerks].reduce((n, k) => n + dealsFor(k).length, 0);
    const favNew = fresh.filter(c => favs.has(c.brand)).length;
    const watchList = [...watch].filter(k => PMAP[k]);
    const tiles = HOME_TILES.map(k => PMAP[k]).filter(Boolean).map(p => tile(p)).join("") +
      '<a class="tile more" href="#/kategoriler"><span class="nm">Tüm kategoriler</span><span class="ct">' + PRODUCTS.length + " kategori</span></a>";
    const tactics = topTactics();
    const quick = '<div class="chips quick">' +
      '<a class="chip" href="#/takvim">İndirim takvimi</a>' +
      '<a class="chip" href="#/kuponlar">Kupon kodları <span class="n">' + ITEMS.filter(c => c.code && isLive(c) && genOK(c)).length + "</span></a>" +
      (todayN ? '<a class="chip" href="#/kampanyalar?t=today">Bugün bitenler <span class="n">' + todayN + "</span></a>" : "") +
      (fresh.length ? '<a class="chip" href="#/kampanyalar?t=new">Yeni <span class="n">' + fresh.length + "</span></a>" : "") + "</div>";
    const seasonRow = c => {
      const st = c.st.kind === "soon", d = st ? c.st.startDate : c.st.started;
      return '<a class="cal" href="#/kampanya/' + c.key + '"><span class="date' + (st ? "" : " live") + '"><b>' + d.getDate() + "</b><span>" + MON_S[d.getMonth()] + '</span></span><span class="c-main"><span class="c-nm">' + esc(c.b.name) +
        '</span><br><span class="c-sub">' + esc(c.badge) + ", " + (st ? (c.st.startIn === 1 ? "yarın başlıyor" : c.st.startIn + " gün sonra") : "indirim başladı") + "</span></span>" + I.chev + "</a>";
    };

    function seasonGroups(l) {   // aynı gün başlayan sezon indirimlerini tek satırda topla
      const m = new Map();
      l.forEach(c => { const d = c.st.kind === "soon" ? c.st.startDate : c.st.started, k = c.st.kind + isoDay(d); if (!m.has(k)) m.set(k, []); m.get(k).push(c); });
      return [...m.values()];
    }
    function seasonGroupRow(g) {
      const c = g[0], st = c.st.kind === "soon", d = st ? c.st.startDate : c.st.started;
      const names = g.map(x => x.b.name);
      return '<a class="cal" href="#/takvim"><span class="date' + (st ? "" : " live") + '"><b>' + d.getDate() + "</b><span>" + MON_S[d.getMonth()] + '</span></span><span class="c-main"><span class="c-nm">' + esc(names.slice(0, 3).join(", ")) + (names.length > 3 ? " +" + (names.length - 3) : "") +
        '</span><br><span class="c-sub">' + g.length + " mağaza, " + (st ? (c.st.startIn === 1 ? "yarın başlıyor" : c.st.startIn + " gün sonra") : "indirim başladı") + "</span></span>" + I.chev + "</a>";
    }

    return { tab: "kesfet", html: appbarRoot("") +
      '<div class="hello"><h2>Ne almak istiyorsun?</h2><p>' + brandsOf(live).length + " mağazada " + live.length + " kampanya var, " + freshText() + "." +
        (favNew ? ' <b class="hl">Favori mağazalarında ' + favNew + " yeni.</b>" : fresh.length ? ' <b class="hl">Son ziyaretinden beri ' + fresh.length + " yeni.</b>" : "") + "</p></div>" +
      (dataAge() > EVERY + 1 ? '<div class="warn-box">Kampanyalar en son ' + dataDate() + " tarihinde kontrol edildi. Bazıları bitmiş olabilir; satın almadan önce mağazada doğrula.</div>" : "") +
      (tactics.length ? '<section class="section hero-sec">' + tacticHero(tactics[0]) +
        (tactics.length > 1 ? '<div class="list">' + tactics.slice(1).map((t, i) => tacticRow(t, i + 1)).join("") + "</div>" : "") +
        '<a class="sec-link hero-more" href="#/taktikler">Nasıl seçiyoruz?</a></section>'
        : findsMixed(1).length ? '<section class="section hero-sec">' + findHero(findsMixed(1)[0]) + "</section>" : "") +
      quick +
      (findsMixed(1).length ? '<section class="section" style="margin-top:26px">' + secHead("Dipbu'da buldum", "Bugünün en yüksek indirimli ürünleri", "#/dipbu", "Tümü") + '<div class="rail">' + findsMixed(10).map(x => findCard(x)).join("") + "</div></section>" : "") +
      (watchList.length ? '<section class="section" style="margin-top:12px">' + secHead("Takip ettiklerin", "Her açışta önce bunlar", "#/favoriler?s=urun", "Düzenle") + '<div class="list">' + watchList.map(watchRow).join("") + "</div></section>" : "") +
      '<section class="section" style="margin-top:' + (watchList.length ? "26px" : "6px") + '"><div class="tiles">' + tiles + "</div></section>" +
      (!watchList.length && !load("ir-hint", false) ? '<div class="hint"><span class="b-ic">' + I.bell + '</span><span class="b-tx"><b>Aradığın ürünü takip et</b><span>Bir kategoriyi açıp “Takip et”e dokun; her girişte en üstte, yenileriyle birlikte görünsün.</span></span><button class="hint-x" data-hide-hint aria-label="İpucunu kapat">' + I.x + '</button></div>' : "") +
      '<section class="section">' +
        '<a class="banner" href="#/sana-ozel"><span class="b-ic">' + I.card + '</span><span class="b-tx"><b>' + (userPerks.size ? (pc ? pc + " kampanya" : "") + (pc && udeals ? " + " : "") + (udeals ? udeals + " kart ödülü" : "") + (pc || udeals ? " sana özel" : "Sana özel kampanyalar") : "Kartına ve operatörüne özel") + "</b><span>" + (userPerks.size ? "Seçtiğin kart ve üyeliklerle geçenler" : "Banka kartı, Turkcell, Hopi, öğrenci… Seç, sana geçenleri gör") + "</span></span>" + I.chev + "</a>" +
        "</section>" +
      (fresh.length ? '<section class="section">' + secHead("Yeni eklenenler", "Son ziyaretinden beri listeye girenler", "#/kampanyalar?t=new", "Tümü") + '<div class="rail">' + fresh.slice(0, 10).map(dealCard).join("") + "</div></section>" : "") +
      (ending.length ? '<section class="section">' + secHead("Kaçırma, bitiyor", ending.length + " kampanya bugün ya da yarın bitiyor", "#/kampanyalar?t=week", "Bu hafta") + '<div class="rail">' + ending.slice(0, 10).map(dealCard).join("") + "</div></section>" : "") +
      (season.length ? '<section class="section">' + secHead("Sezon indirimleri", "Duyurulan başlangıç tarihleri", "#/takvim", "Takvim") + '<div class="list">' + seasonGroups(season).map(g => g.length === 1 ? seasonRow(g[0]) : seasonGroupRow(g)).join("") + "</div></section>" : "") +
      '<section class="section">' + secHead("En yüksek indirimler", "Her mağazanın en yüksek oranlı kampanyası", "#/kampanyalar?s=pct", "Tümü") + list(top) + "</section>" +
      '<section class="section">' + secHead("Mağazalar", "", "#/magazalar", "Tümü") + '<div class="strip">' + stores.map(k =>
        '<a class="schip" href="#/marka/' + k + '">' + logoOpen(k, "") + "<i>" + liveFor(k).length + '</i></span><span class="nm">' + esc(BRANDS[k].name) + "</span></a>").join("") + "</div></section>" +
      '<div class="btn-row" style="margin-top:22px"><a class="btn line" href="#/kampanyalar">Tüm kampanyalar</a><a class="btn line" href="#/takvim">' + I.cal + "Takvim</a></div>" +
      '<p class="note" style="margin-top:18px">Veriler ' + dataDate() + " tarihinde kontrol edildi. Satın almadan önce mağazada doğrula.</p>" + footerLinks() };
  }

  // --- Kategoriler (gruplu) ---
  function scrCategories() {
    const groups = PGROUPS.map(g => {
      const ps = PRODUCTS.filter(p => p.g === g.k);
      return ps.length ? '<div class="group-title">' + esc(g.name) + '</div><div class="tiles big">' + ps.map(p => tile(p)).join("") + "</div>" : "";
    }).join("");
    return { tab: "kategoriler", html: appbarRoot("Kategoriler") +
      browseSeg("urun") + '<p class="count">Ürünü seç, o üründe indirim yapan mağazaları gör. Takip ettiklerin Keşfet\'te en üstte çıkar.</p>' + groups };
  }

  // --- Kategori detayı ---
  function scrProduct(k, params) {
    const p = PMAP[k]; if (!p) return scrNotFound();
    const t = params.t || "all";
    const specAll = specificFor(k).concat(ITEMS.filter(c => c.st.kind === "soon" && vis(c) && (c.prod || []).includes(k)));
    const spec = specAll.filter(c => inTime(c, t)).sort(byEnd);
    const byBrand = {};
    generalFor(k).filter(c => inTime(c, t)).forEach(c => { (byBrand[c.brand] = byBrand[c.brand] || []).push(c); });
    const gen = Object.values(byBrand).map(l => { l.sort(byPct); return { best: l[0], more: l.length - 1 }; }).sort((a, b) => byPct(a.best, b.best));
    const base = specAll.concat(generalFor(k));
    const href = x => "#/urun/" + k + (x === "all" ? "" : "?t=" + x);
    const w = watch.has(k);
    const lower = norm(p.name);
    return { tab: "kategoriler", html: appbarBack(p.name, "#/kategoriler",
        '<button class="watch-btn' + (w ? " on" : "") + '" data-watch="' + k + '" aria-pressed="' + w + '">' + I.bell + "<span>" + (w ? "Takipte" : "Takip et") + "</span></button>") +
      '<div class="chips">' + timeChips(t, base, href) + '<span class="divider-v"></span>' + genderSelect() + "</div>" +
      (finds(k).length ? '<section class="section" style="margin-top:6px">' + secHead("İndirimli ürünler", "Mağazada stokta görülen, en az %30 indirimli", "#/dipbu?u=" + k, "Tümü " + finds(k).length) + '<div class="rail">' + finds(k).slice(0, 10).map(x => findCard(x)).join("") + "</div></section>" : "") +
      '<section class="section" style="margin-top:' + (finds(k).length ? "30px" : "6px") + '">' + secHead("Doğrudan " + esc(lower) + " indirimi", spec.length ? brandsOf(spec).length + " mağazada " + spec.length + " kampanya" : "") +
        (spec.length ? list(spec) : empty("🔍", "Bu filtrede doğrudan " + esc(lower) + " kampanyası yok", "Aşağıda tüm ürünlerinde indirim yapan mağazalara bak; " + esc(lower) + " de dahil olabilir.")) + "</section>" +
      (gen.length ? '<section class="section">' + secHead("Mağazanın tamamında indirim", esc(p.name) + " de dahil olabilir. Mağaza başına en iyi kampanya.") +
        '<div class="list">' + gen.map(r => dealRow(r.best, { extra: r.more ? "+" + r.more + " kampanya" : "" })).join("") + "</div></section>" : "") };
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
  function browseSeg(on) {
    return '<div class="seg" role="tablist" aria-label="Göz at"><a class="seg-b' + (on === "urun" ? " on" : "") + '" role="tab" aria-selected="' + (on === "urun") + '" href="#/kategoriler">Ürünler</a>' +
      '<a class="seg-b' + (on === "magaza" ? " on" : "") + '" role="tab" aria-selected="' + (on === "magaza") + '" href="#/magazalar">Mağazalar</a></div>';
  }
  const hasDeal = k => liveFor(k).length > 0 || ITEMS.some(c => c.brand === k && c.st.kind === "soon");
  function scrStores(params) {
    const allKeys = Object.keys(BRANDS).filter(k => ALL.some(c => c.brand === k)).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const kinds = Object.keys(KIND_LABEL).filter(t => allKeys.some(k => BRANDS[k].kind === t));
    const t = kinds.includes(params.t) ? params.t : "all";
    const keys = t === "all" ? allKeys : allKeys.filter(k => BRANDS[k].kind === t);
    const fav = keys.filter(k => favs.has(k));
    return { tab: "kategoriler", html:
      '<header class="appbar"><div class="appbar-in"><h1>Kategoriler</h1><a class="icon-btn" href="#/profil" aria-label="Profilim">' + I.user + "</a></div>" +
      '<div class="appbar-sub"><label class="search-field">' + I.search + '<span class="sr">Mağaza ara</span><input type="search" id="store-filter" placeholder="' + allKeys.length + ' mağaza içinde ara" autocomplete="off" enterkeyhint="search"></label></div></header>' +
      browseSeg("magaza") +
      '<div class="chips" style="padding-top:2px">' + [["all", "Hepsi", allKeys.length]].concat(kinds.map(k => [k, KIND_LABEL[k], allKeys.filter(x => BRANDS[x].kind === k).length])).map(([k, l, n]) =>
        '<a class="chip' + (t === k ? " on" : "") + '" href="#/magazalar' + (k === "all" ? "" : "?t=" + k) + '">' + l + ' <span class="n">' + n + "</span></a>").join("") + "</div>" +
      '<div id="store-list">' +
      (fav.length ? '<div class="group-title">Favorilerim</div><div class="list">' + fav.map(storeRow).join("") + "</div>" : "") +
      '<div class="group-title">' + (t === "all" ? "İndirimdeki mağazalar" : KIND_LABEL[t]) + "</div><div class=\"list\">" + keys.filter(hasDeal).map(storeRow).join("") + "</div>" +
      (keys.some(k => !hasDeal(k)) ? '<div class="group-title">Şu an kampanyası olmayanlar</div><div class="list dim">' + keys.filter(k => !hasDeal(k)).map(storeRow).join("") + "</div>" : "") +
      '</div><div id="store-empty" hidden>' + empty("🔍", "Mağaza bulunamadı", "Farklı bir yazım dene.") + "</div>" };
  }

  // --- Mağaza detayı ---
  // Mağazanın kendi indirimli ürünler sayfası (varsa). Cinsiyete göre ayrılmışsa seçili cinsiyetinki.
  function saleUrl(k) {
    const v = BRANDS[k] && BRANDS[k].sale;
    if (!v) return "";
    return typeof v === "string" ? v : (gender !== "all" && v[gender]) || "";
  }
  function scrBrand(k, params) {
    const b = BRANDS[k]; if (!b) return scrNotFound();
    const all = ITEMS.filter(c => c.brand === k && vis(c)).sort(byPct);
    const prods = {};
    all.forEach(c => (c.prod || []).forEach(p => { prods[p] = (prods[p] || 0) + 1; }));
    const sel = params.u && (prods[params.u]) ? params.u : "all";
    const shown = sel === "all" ? all : all.filter(c => (c.prod || []).includes(sel));
    const chk = b.checked ? parseDay(b.checked) : null;
    const stale = chk && dDiff(chk, CTX.t0) >= EVERY + 3;
    const live = all.filter(isLive), maxPct = live.reduce((m, c) => Math.max(m, c.pct || 0), 0);
    const hidden = ITEMS.filter(c => c.brand === k && genOK(c) && !perkOK(c)).length;
    const chipKeys = Object.keys(prods).sort((a, c) => prods[c] - prods[a]);
    return { tab: "kategoriler", html: appbarBack(b.name, "#/magazalar",
        '<button class="icon-btn' + (favs.has(k) ? " on" : "") + '" data-fav="' + k + '" aria-pressed="' + favs.has(k) + '" aria-label="Favorilere ekle">' + I.star + "</button>") +
      '<div class="store-head">' + logoOpen(k, " lg") + '</span><div><div class="h-nm">' + esc(b.name) + '</div><div class="h-sub">' +
        (live.length ? live.length + " aktif kampanya" + (maxPct ? ", en yüksek %" + maxPct : "") : "Şu an aktif kampanya yok") + "</div></div></div>" +
      (saleUrl(k) ? '<div class="pad" style="margin-top:12px"><a class="btn block accent" href="' + esc(saleUrl(k)) + '" target="_blank" rel="noopener" data-out="' + k + '" data-sale="1">İndirimli ürünleri gör ' + I.ext + '</a><p class="sale-sub">Mağazanın kendi sayfasında açılır. <a href="' + esc(brandUrl(k)) + '" target="_blank" rel="' + relOut(b.aff) + '" data-out="' + k + '">Ana sayfasına git</a></p></div>'
        : '<div class="pad" style="margin-top:12px"><a class="btn block" href="' + esc(brandUrl(k)) + '" target="_blank" rel="' + relOut(b.aff) + '" data-out="' + k + '">Mağazanın sitesine git ' + I.ext + "</a></div>") +
      (stale ? '<div class="warn-box">Bu mağazanın verisi ' + fLong(chk) + " tarihinde kontrol edildi. Satın almadan önce mağazanın sitesinde doğrula.</div>" : "") +
      (chipKeys.length > 1 ? '<div class="chips" style="margin-top:6px"><a class="chip' + (sel === "all" ? " on" : "") + '" href="#/marka/' + k + '">Hepsi <span class="n">' + all.length + "</span></a>" +
        chipKeys.map(p => '<a class="chip' + (sel === p ? " on" : "") + '" href="#/marka/' + k + "?u=" + p + '">' + esc(p === "genel" ? "Mağaza geneli" : PMAP[p] ? PMAP[p].name : p) + ' <span class="n">' + prods[p] + "</span></a>").join("") + "</div>" : '<div style="height:12px"></div>') +
      (shown.length ? list(shown, { noLogo: true }) : empty("🛍️", "Bu filtrede kampanya yok", gender !== "all" ? "“" + GENDER_LABEL[gender] + "” seçili. Profilinden “Herkes” seçersen tüm kampanyaları görürsün." : "")) +
      (hidden ? '<p class="note">Bu mağazanın ' + hidden + ' kart/üyelik kampanyası daha var. <a href="#/sana-ozel">Sana özel</a> sekmesinden kartını seçersen görünür.</p>' : "") };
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
  function scrFavs(params) {
    const seg = params.s === "magaza" ? "magaza" : params.s === "urun" ? "urun" : "kampanya";
    const keys = [...saved];
    const liveSaved = keys.map(k => BYKEY[k]).filter(c => c && c.st.kind !== "expired").sort(byEnd);
    const gone = keys.length - liveSaved.length;
    const favStores = Object.keys(BRANDS).filter(k => favs.has(k)).sort((a, b) => BRANDS[a].name.localeCompare(BRANDS[b].name, "tr"));
    const watchList = [...watch].filter(k => PMAP[k]);
    const shareBtn = seg === "kampanya" && liveSaved.length ? '<button class="icon-btn" data-share-list aria-label="Listeyi paylaş">' + I.share + "</button>" : "";
    let body;
    if (seg === "kampanya") {
      body = liveSaved.length ? list(liveSaved) +
          '<div class="pad" style="margin-top:14px"><button class="btn block line" data-share-list>' + I.share + " Listeyi paylaş (WhatsApp vb.)</button></div>"
        : empty("♡", "Henüz kayıtlı kampanya yok", "Bir kampanyayı açıp “Kaydet”e dokun; burada toplansın, istersen WhatsApp'tan paylaş.", "#/", "Kampanyalara göz at");
      if (gone) body += '<p class="note">' + gone + ' kaydının süresi doldu. <button class="link-btn" data-clear-gone>Temizle</button></p>';
    } else if (seg === "magaza") {
      body = favStores.length ? '<div class="list">' + favStores.map(storeRow).join("") + "</div>"
        : empty("☆", "Favori mağazan yok", "Mağaza sayfasında kalbe dokun; favorilerinin yeni kampanyaları Keşfet'te önce görünsün.", "#/magazalar", "Mağazalara git");
    } else {
      body = watchList.length ? '<div class="list">' + watchList.map(watchRow).join("") + "</div>"
        : empty("🔔", "Takip ettiğin ürün yok", "Bir kategoriyi açıp “Takip et”e dokun; Keşfet'te en üstte, yenileriyle birlikte görünsün.", "#/kategoriler", "Kategorilere git");
    }
    const seg3 = [["kampanya","Kampanyalar",liveSaved.length,"#/favoriler"],["magaza","Mağazalar",favStores.length,"#/favoriler?s=magaza"],["urun","Ürünler",watchList.length,"#/favoriler?s=urun"]];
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
    return { noTab: true, html:
      '<header class="appbar"><div class="appbar-in"><button class="icon-btn" data-back="#/" aria-label="Geri">' + I.back + '</button>' +
      '<label class="search-field" style="margin-right:8px">' + I.search + '<span class="sr">Ara</span><input type="search" id="q" value="' + esc(q) + '" placeholder="Mont, bot, takı, mağaza ara…" autocomplete="off" enterkeyhint="search"></label>' +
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
    const t = params.t || "all", s = params.s === "pct" ? "pct" : "end";
    const base = ITEMS.filter(c => vis(c));
    const l = base.filter(c => inTime(c, t)).sort(s === "pct" ? byPct : byEnd);
    const href = (o) => "#/kampanyalar?" + new URLSearchParams(Object.assign({ t, s }, o)).toString();
    return { tab: "kesfet", html: appbarBack("Tüm kampanyalar", "#/") +
      '<div class="chips">' + timeChips(t, base, x => href({ t: x })) + "</div>" +
      '<div class="chips" style="padding-top:0">' + genderSelect() +
        '<label class="chip-select"><span class="sr">Sırala</span><select data-sort-select><option value="end"' + (s === "end" ? " selected" : "") + '>Bitişi en yakın</option><option value="pct"' + (s === "pct" ? " selected" : "") + ">En yüksek indirim</option></select></label></div>" +
      '<p class="count"><b>' + l.length + "</b> kampanya, " + brandsOf(l).length + " mağazada</p>" +
      (l.length ? list(l) : empty("🔍", "Bu filtrede kampanya yok", "Zaman filtresini “Tümü” yap ya da “Herkes için”i seç.")) };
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
    return { tab: "kesfet", html: appbarBack("İndirim takvimi", "#/") +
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
  function scrProfile() {
    return { tab: "", html: appbarBack("Profilim", "#/") +
      '<section class="section" style="margin-top:18px">' + secHead("Kimin için bakıyorsun?", "Listeler buna göre süzülür") + '<div class="options">' +
        GENDERS.map(([k, l]) => '<button class="opt' + (gender === k ? " on" : "") + '" data-set-gender="' + k + '" aria-pressed="' + (gender === k) + '">' + l + "</button>").join("") + "</div></section>" +
      '<section class="section">' + secHead("Kartlarım ve üyeliklerim", "Seçtiklerine özel kampanyalar görünür") + perkChips(userPerks, "data-perk", false) + "</section>" +
      '<section class="section"><div class="p-card" style="padding:0">' +
        '<a class="p-row" href="#/favoriler"><span>Favorilerim</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/favoriler?s=urun"><span>Takip ettiğim ürünler</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/takvim"><span>İndirim takvimi</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/hosgeldin"><span>Tanıtımı yeniden göster</span>' + I.chev + "</a>" +
      "</div></section>" +
      '<section class="section"><div class="p-card" style="padding:0">' +
        '<a class="p-row" href="#/hakkinda"><span>Hakkımızda' + (SITE.email ? " ve iletişim" : "") + "</span>" + I.chev + "</a>" +
        '<a class="p-row" href="#/gizlilik"><span>Gizlilik ve çerezler</span>' + I.chev + "</a>" +
        '<a class="p-row" href="#/kosullar"><span>Kullanım koşulları</span>' + I.chev + "</a>" +
        '<button class="p-row danger" data-reset><span id="reset-label">Bu cihazdaki tüm tercihlerimi sil</span></button>' +
      "</div></section>" +
      '<p class="note">Hesap ve giriş yok: tercihlerin, favorilerin ve kayıtların sadece bu cihazın tarayıcısında saklanır. Kampanya verileri ' + dataDate() + " tarihinde kontrol edildi.</p>" };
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
        "<h3>Markalar ve logolar</h3><p>Sitede geçen marka adları ve logoları sahiplerine aittir; yalnızca mağazayı tanımanı kolaylaştırmak için gösterilir. Logolar mağazaların kendi sitelerindeki simgelerden otomatik alınır; alınamazsa renkli harf kutusu görünür. Dipbu listelenen markalarla resmi bir bağa sahip değildir. Logosunun kaldırılmasını isteyen marka bize ulaşırsa kaldırırız.</p>" +
        (SITE.email ? '<h3>İletişim</h3><p>Öneri, hata bildirimi ya da kampanya eklemek için: <a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + "</a></p>" : "")],
      gizlilik: ["Gizlilik ve çerezler",
        "<p>Son güncelleme: " + upd + "</p>" +
        "<h3>Kişisel veri istemiyoruz</h3><p>Sitede hesap ya da giriş yoktur. Adını, telefonunu, e-postanı ya da kart numaranı istemiyoruz.</p>" +
        "<h3>Tercihlerin cihazında kalır</h3><p>Seçtiğin cinsiyet filtresi, kart ve üyelik seçimlerin, favori mağazaların, kaydettiğin kampanyalar, takip ettiğin ürünler ve son aramaların yalnızca senin cihazındaki tarayıcı hafızasında (localStorage) saklanır; sunucumuza gönderilmez. Profil sayfasındaki “Bu cihazdaki tüm tercihlerimi sil” ile hepsini silebilirsin. Kart seçimi yalnızca “Bonus kartım var” gibi bir işarettir; kart bilgisi değildir.</p>" +
        "<h3>Çerezler</h3><p>" + (SITE.ga4 ? "Yalnızca izin verirsen, siteyi geliştirmek için Google Analytics ile anonim kullanım istatistikleri (hangi sayfaların açıldığı, mağaza bağlantılarına kaç kez tıklandığı gibi) toplanır ve bunun için Google çerezleri kullanılır. İzin vermezsen bu çerezler yüklenmez. Kararını değiştirmek için Profil'den tercihlerini silebilirsin." : "Kendi çerezimizi kullanmıyoruz ve reklam ya da analiz amaçlı takip yapmıyoruz.") + "</p>" +
        (SITE.logos ? "<h3>Mağaza logoları</h3><p>Mağaza logoları Google'ın site simgesi hizmeti üzerinden yüklenir. Bu sırada tarayıcın, her internet isteğinde olduğu gibi, Google'a IP adresi gibi teknik bilgileri iletir; kimliğini ya da tercihlerini göndermeyiz.</p>" : "") +
        "<h3>Barındırma</h3><p>Site GitHub Pages üzerinde yayınlanır. GitHub, güvenlik amacıyla ziyaretçilerin IP adresi gibi teknik kayıtlarını tutabilir; bu kayıtlar GitHub'ın gizlilik bildirimine tabidir.</p>" +
        "<h3>Başka sitelere geçiş</h3><p>“Mağazaya git” bağlantısıyla başka bir siteye geçtiğinde o sitenin gizlilik politikası geçerli olur.</p>" +
        "<h3>Hatırlatmalar ve bildirimler</h3><p>“Hatırlat” düğmesi, kampanya tarihini senin takvim uygulamana ekler. Dipbu uygulamasında ise hatırlatma, izin verirsen telefonunda yerel bildirim olarak kurulur. Hatırlatmalar yalnızca senin cihazında tutulur; biz göremeyiz ve sana sunucudan bildirim göndermeyiz.</p>" +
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

  const TITLES = { kategoriler:"Kategoriler", magazalar:"Mağazalar", kuponlar:"İndirim kodları ve kuponlar", dipbu:"Dipbu'da buldum: en yüksek indirimli ürünler", sepet:"Sepetim", taktikler:"Günün en akıllı alışverişi", taktik:"Akıllı alışveriş", "sana-ozel":"Sana özel", favoriler:"Favoriler", ara:"Ara", kampanyalar:"Tüm kampanyalar", takvim:"İndirim takvimi", profil:"Profilim", hakkinda:"Hakkımızda", gizlilik:"Gizlilik", kosullar:"Kullanım koşulları" };
  function render(opts) {
    refresh();
    const { parts, params } = parse(routeNow());
    if (!onboarded && !parts.length) { history.replaceState(null, "", urlOf("#/hosgeldin")); return render(opts); }
    let r, title = "";
    switch (parts[0]) {
      case undefined: r = scrHome(); break;
      case "hosgeldin": r = scrWelcome(welcomeStep); break;
      case "kategoriler": r = scrCategories(); break;
      case "urun": r = scrProduct(parts[1], params); if (PMAP[parts[1]]) title = PMAP[parts[1]].name + " indirimleri"; break;
      case "magazalar": r = scrStores(params); break;
      case "kuponlar": r = scrCoupons(); break;
      case "dipbu": r = params.p ? scrItem(params.p) : scrFinds(params); if (r.title) title = r.title; break;
      case "sepet": r = scrCart(); break;
      case "taktikler": r = scrTactics(); break;
      case "taktik": r = scrTactic(parts[1]); break;
      case "marka": r = scrBrand(parts[1], params); if (BRANDS[parts[1]]) title = BRANDS[parts[1]].name + " indirimleri ve kampanyaları"; break;
      case "sana-ozel": r = scrPerks(params); break;
      case "favoriler": r = scrFavs(params); break;
      case "ara": r = scrSearch(params); break;
      case "kampanyalar": r = scrAll(params); break;
      case "takvim": r = scrCalendar(); break;
      case "kampanya": r = scrDeal(parts[1]); if (BYKEY[parts[1]]) title = BYKEY[parts[1]].b.name + ": " + BYKEY[parts[1]].badge; break;
      case "profil": r = scrProfile(); break;
      case "hakkinda": case "gizlilik": case "kosullar": r = scrInfo(parts[0]); break;
      default: r = scrNotFound();
    }
    document.title = (title || TITLES[parts[0]] || "Giyim, ayakkabı ve takı indirimleri tek yerde") + " · Dipbu";
    const app = document.getElementById("app");
    app.innerHTML = r.html;
    app.classList.toggle("no-tabbar", !!r.noTab);
    const tb = document.getElementById("tabbar");
    tb.classList.toggle("hidden", !!r.noTab);
    tb.querySelectorAll("[data-tab]").forEach(a => { const on = a.dataset.tab === r.tab; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    const fb = document.getElementById("fav-badge");
    const nSaved = [...saved].filter(k => BYKEY[k] && BYKEY[k].st.kind !== "expired").length;
    fb.hidden = !nSaved; fb.textContent = nSaved;
    document.getElementById("toast").classList.toggle("high", !!r.noTab);
    const cb = document.getElementById("consent"); if (cb) cb.classList.toggle("high", !!r.noTab);
    if (r.after) r.after();
    app.querySelectorAll(".chips").forEach(row => { const on = row.querySelector(".chip.on"); if (on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - 16; });
    if (opts && opts.scroll != null) window.scrollTo(0, opts.scroll);
  }

  function onRoute() {
    closeSheet(true);
    const h = routeNow();
    scrollPos[current] = window.scrollY;
    let back = false;
    if (stack.length > 1 && stack[stack.length - 2] === h) { stack.pop(); back = true; } else stack.push(h);
    if (stack.length > 60) stack.splice(0, stack.length - 60);
    current = h;
    if (h.startsWith("#/hosgeldin")) { welcomeStep = 1; tmpPerks = null; }
    render({ scroll: back && scrollPos[h] != null ? scrollPos[h] : 0 });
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

  /* ================= Etkileşimler ================= */
  const SEL = "[data-item-sz],[data-item-add],[data-item-share],[data-cart-add],[data-cart-put],[data-cart-del],[data-cart-go],[data-more],[data-fopen],[data-f],[data-fclear],[data-fapply],[data-back],[data-go],[data-step],[data-fav],[data-save],[data-copy],[data-share],[data-share-list],[data-perk],[data-tperk],[data-finish],[data-onb-gender],[data-set-gender],[data-q],[data-clear-q],[data-clear-recent],[data-clear-gone],[data-reset],[data-watch],[data-remind],[data-notify],[data-ics],[data-gcal],[data-close-sheet],[data-hide-hint],[data-consent],[data-out]";
  document.addEventListener("click", e => {
    const t = e.target.closest(SEL);
    if (!t) return;
    const d = t.dataset;
    if (d.out !== undefined) {   // bağlantı normal açılır (yeni sekme); önce kodu panoya kopyala
      if (d.copygo) { copyText(d.copygo, () => {}); toast(d.copygo + " kopyalandı, mağaza açılıyor"); track("copy_code", { code: d.copygo, brand: d.out }); }
      track("outbound_click", { brand: d.out, campaign: d.ck || "" }); return;
    }
    if (d.closeSheet !== undefined) { closeSheet(); return; }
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
    if (d.itemSz) { itemSz[d.id] = itemSz[d.id] === d.itemSz ? "" : d.itemSz; soft(); return; }
    if (d.itemAdd) {       // ürün detayındaki düğme: bedenli üründe önce beden seçilir
      const x = FBYID[d.itemAdd]; if (!x) return;
      const sizes = x.sz || [], sel = sizes.length === 1 ? sizes[0] : (itemSz[x.id] || "");
      if (sizes.length && !sel) { toast("Önce bedenini seç"); const el = document.getElementById("it-sz"); if (el) { el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge"); el.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
      cartPut(x.u, sel); toast("Sepete eklendi" + (sel ? ", beden " + sel : "")); soft(); return;
    }
    if (d.itemShare) { shareItem(FBYID[d.itemShare]); return; }
    if (d.cartPut) { cartPut(d.cartPut, d.sz); closeSheet(true); toast("Sepete eklendi, beden " + d.sz); soft(); return; }
    if (d.cartDel) { cart = cart.filter(c => !(c.u === d.cartDel && (c.sz || "") === (d.sz || ""))); cartSave(); soft(); return; }
    if (d.cartGo) { cartGuide(d.cartGo); return; }
    if (d.fopen !== undefined) { openFilters(); return; }
    if (d.f && FD) {
      const k = d.f, v = d.v;
      if (k === "k") { FD.k = v; FD.y = []; }
      else if (k === "i" || k === "f") FD[k] = FD[k] === +v ? 0 : +v;
      else { const i = FD[k].indexOf(v); if (i >= 0) FD[k].splice(i, 1); else FD[k].push(v); }
      fRefresh(); return;
    }
    if (d.fclear !== undefined && FD) { FD = Object.assign(fNorm({}), { k: FD.k, q: FD.q, s: FD.s }); fRefresh(); return; }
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
      favs = new Set(); saved = new Set(); watch = new Set(); gender = "all"; userPerks = new Set(); onboarded = false; recent = []; seen = null; trackSeen();
      stack.length = 0; goReplace("#/hosgeldin"); return;
    }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.getElementById("sheet")) { closeSheet(); return; }
    if (e.key === "Enter" && e.target.id === "q") { e.preventDefault(); runSearch(true); e.target.blur(); }
    if (e.key === "Enter" && e.target.id === "pq") { e.preventDefault(); e.target.blur(); }
  });

  document.addEventListener("change", e => {
    const t = e.target;
    if (t.matches("[data-gender-select]")) { gender = t.value; save("ir-gender", gender); soft(); }
    if (t.matches("[data-fsort]")) { go(findsLink(fNorm(parse(routeNow()).params), { s: t.value, n: 0 })); return; }
    if (t.matches("[data-sort-select]")) {
      const { params } = parse(routeNow()); params.s = t.value;
      history.replaceState(null, "", urlOf("#/kampanyalar?" + new URLSearchParams(params).toString())); stack[stack.length - 1] = routeNow(); current = routeNow(); soft();
    }
  });

  // Dipbu sayfası: adresi güncelle ve yalnızca sonuçları yeniden çiz (arama kutusu odağını korur)
  function findsSet(over) {
    const F = Object.assign(fNorm(parse(routeNow()).params), over), h = findsLink(F);
    history.replaceState(null, "", urlOf(h)); stack[stack.length - 1] = h; current = h;
    const box = document.getElementById("pres"), y = window.scrollY; if (box) { box.innerHTML = findsView(parse(h).params).html; window.scrollTo(0, y); }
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
    if (e.target.id === "q") { clearTimeout(qTimer); qTimer = setTimeout(() => runSearch(false), 180); }
    if (e.target.id === "pq") { clearTimeout(qTimer); qTimer = setTimeout(() => findsSet({ q: e.target.value.trim(), n: 0 }), 220); }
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
      if (NP.Browser) NP.Browser.open({ url: a.href }).catch(() => window.open(a.href, "_blank"));
      else window.open(a.href, "_blank");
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
