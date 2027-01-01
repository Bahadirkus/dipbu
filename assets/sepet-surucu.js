/* Dipbu sepet sürücüsü
   Yalnızca Dipbu uygulamasının içinde açılan mağaza ekranında, mağazanın kendi alan adında çalışır.
   Kullanıcının Dipbu sepetindeki ürünleri mağazanın sitesinde bir insanın yapacağı gibi sepete ekler:
     ürün sayfasını açar → bedeni seçer → "Sepete ekle"ye basar → sonucu denetler → sepeti açar →
     ödeme adımına geçer → kayıtlı adresi boş alanlara yazar → kart adımında durur.
   Kural: emin olmadığı şeyi yapmaz. Beden birebir eşleşmezse eklemez; sepette göremediğini "eklendi" saymaz;
   sipariş veren ya da ödeme başlatan hiçbir düğmeye basmaz; şifre ve kart alanına dokunmaz.
   Beklenmeyen bir şey olursa (pencere, giriş duvarı, bulunamayan alan) önce kendi çözmeyi dener,
   çözemezse nerede kaldığını yazıp ekranı kullanıcıya bırakır.
   Durum sessionStorage'da tutulur; sayfa değişince kaldığı yerden sürer.
   Sıra: (1) mağazanın sepeti boşaltılır (önceden kalan ürün adedi bozmasın) → (2) ürünler eklenir → (3) sepette ürün, beden ve
   adet birebir denetlenir; tutmazsa ödemeye geçilmez → (4) ödeme adımları. Sayfa yüklenirken beklenir; aynı ekranda aynı düğmeye
   ikinci kez basılmaz; ilerlenemeyince durulur ve ekran kullanıcıya bırakılır (arkada denemeye devam edilmez).
   CFG: { run, store, items: [{ u, aff, sz, n }], addr, cart, dry, basla } — dvm: uygulamada "Devam et" düğmesi var — devam: düğmeye kaçıncı basış — basla: "pay" ise sepet başka yoldan kurulup
   denetlenmiştir (Akinon sepet servisi); sürücü doğrudan ödeme adımlarından başlar. */
window.DIPBU_DRV = function (CFG) {
  "use strict";
  // Uygulama ekranı kullanıcıya açtığında sürücüyü tamamen durdurur (dipbuStop): ondan sonra hiçbir şeye dokunulmaz
  var durdu = function () { try { return !!(window.__dipbuStop || sessionStorage.getItem("dipbuStop")); } catch (e) { return !!window.__dipbuStop; } };
  if (durdu()) return;
  /* Rehberli mağaza (Pull&Bear, 30 Aralık 2026): betikle basınca mağaza temiz oturumda sepete eklemeyi iki denemede de reddetti (403); aşılmaz.
     Burada hiçbir düğmeye basılmaz: ürünün sayfası açılır, ekran kullanıcıya bırakılır. Bedeni ve "Ekle"yi o seçer; ekrandaki sonucu okuyup sıradaki ürünü açan
     yer assets/siparis-izle.js DIPBU_REHBER. Bugünkü listeye döndürmek için: data/campaigns.js, mağazaya yeni:true */
  if (/^(pullbear|stradivarius)$/.test(CFG.store || "") && CFG.items && CFG.items.length) {
    if (window.__dipbuDrvOn === CFG.run + "/" + (CFG.devam || 0)) return; window.__dipbuDrvOn = CFG.run + "/" + (CFG.devam || 0);
    (async function () {
      var de = function (c) { try { window.webkit.messageHandlers.dipbu.postMessage(c); } catch (e) {} }, G = null, i, yer = function (u) { try { var x = new URL(u, location.href); return decodeURIComponent(x.pathname).toLowerCase().replace(/\/+$/, "") + "#" + (x.searchParams.get("cS") || x.searchParams.get("colorId") || ""); } catch (e) { return ""; } };
      try { G = JSON.parse(sessionStorage.getItem("dipbuRehber") || "null"); } catch (e) {}
      if (!G || G.run !== CFG.run) G = { run: CFG.run, i: 0, dm: CFG.dm || 0, dvm: CFG.dvm ? 1 : 0, lst: CFG.liste ? 1 : 0, it: CFG.items.map(function (x) { return { u: x.u, sz: x.sz || "", n: x.n || "", bir: x.bir ? 1 : 0 }; }) };
      // "Devam et": kullanıcı bu ürünü geçiyor, sıradaki açılır
      if (CFG.devam && G.devam !== CFG.devam) {
        G.devam = CFG.devam; if (!G.it[G.i].ok) G.it[G.i].gec = 1;
        for (i = 0; i < G.it.length && (G.it[i].ok || G.it[i].gec); i++); if (i < G.it.length) { G.i = i; G.git = 0; } else G.git = 1;
      }
      try { sessionStorage.setItem("dipbuRehber", JSON.stringify(G)); } catch (e) { de("stuck"); return; }
      for (i = 0; i < 40 && document.readyState !== "complete"; i++) await new Promise(function (r) { setTimeout(r, 200); });
      if (durdu()) return;
      if (yer(location.href) !== yer(G.it[G.i].u) && !G.git) {
        G.git = 1; try { sessionStorage.setItem("dipbuRehber", JSON.stringify(G)); } catch (e) {}      // bir kez: mağaza başka sayfaya yönlendiriyorsa orada kalınır
        if (!CFG.hold) { location.assign(G.it[G.i].u); return; }
      }
      de("stuck");
    })();
    return;
  }
  // Sepeti ayrı alt alanda olan mağaza (FLO: checkout.flo.com.tr): sessionStorage alanlar arasında geçmez, adım durumu mağazanın ortak
  // alanında kısa ömürlü bir çerezle taşınır (ürün sırası ve adım; adres ya da kişisel bilgi yazılmaz)
  var ORTAK = /^https:/.test(CFG.cart || ""), ALAN = location.hostname.split(".").slice(/\.(com|net|org|gen|web)\.tr$/.test(location.hostname) ? -3 : -2).join(".");
  var cOku = function (k) { try { var m = document.cookie.match(new RegExp("(?:^|; )" + k + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; } catch (e) { return ""; } };
  var cYaz = function (k, v) { try { v = encodeURIComponent(v); if (v.length < 3800) document.cookie = k + "=" + v + ";domain=" + ALAN + ";path=/;max-age=900;secure;samesite=lax"; } catch (e) {} };
  if (ORTAK && cOku("dipbuDur") === CFG.run + "/" + (CFG.devam || 0)) return;
  // Kullanıcı sayfaya kendisi dokunur ya da yazarsa sürücü hemen durur (uygulamanın eski sürümleri ekranı açınca sürücüyü durduramıyordu)
  if (!window.__dipbuElle) {
    window.__dipbuElle = 1;
    // Kullanıcı ölçüyü gerçekten seçti mi: ölçü yazan bir düğmeye ya da listeye dokunduysa işaretlenir (seçim beklenirken)
    var olcuDok = function (e) { try { var x = e.target && e.target.closest && e.target.closest("select,button,a,li,label,[role=button],[role=radio],[role=option],span,div"), t = x ? String(x.textContent || "").trim() : ""; if (x && (x.tagName === "SELECT" || t.length < 60 && /\d+\s*[x*×]\s*\d+|kişilik|kisilik|king|queen|battal|standart/i.test(t))) sessionStorage.setItem("dipbuDok", x.tagName === "SELECT" ? "1" : t); } catch (z) {} };
    var elle = function (e) { if (!e.isTrusted) return; olcuDok(e); window.__dipbuStop = 1; try { sessionStorage.setItem("dipbuStop", "1"); } catch (x) {} if (ORTAK) cYaz("dipbuDur", CFG.run + "/" + (CFG.devam || 0)); };
    ["pointerdown", "touchstart", "mousedown", "keydown"].forEach(function (t) { document.addEventListener(t, elle, true); });
    // Teslimat seçeneğini kullanıcı kendisi seçtiyse "Devam et"ten sonra değiştirilmez
    document.addEventListener("change", function (e) { try { if (e.isTrusted && e.target.type === "radio" && /shipping|kargo|cargo|delivery/i.test(e.target.name)) sessionStorage.setItem("dipbuKargoEl", CFG.run); } catch (z) {} }, true);
  }
  var ACIK = CFG.run + "/" + (CFG.devam || 0);
  if (window.__dipbuDrvOn === ACIK) return; window.__dipbuDrvOn = ACIK;
  // Kod onaylandıktan sonra kendiliğinden sürdürme (assets/siparis-izle.js DIPBU_KOD, "o1"): ekran kullanıcıya açıktır. Kullanıcı sayfaya dokunursa ya da
  // uygulamadaki "Devam et"e basarsa bu çalışma biter; durunca uygulamanın yaptığı gibi dur işareti konur
  var OTO = /^o\d/.test(CFG.devam || ""), otoBit = function () { try { sessionStorage.removeItem("dipbuOto"); sessionStorage.setItem("dipbuStop", "1"); window.__dipbuStop = 1; } catch (e) {} };
  var KEY = "dipbuDrv", LOG = (window.__dipbuLog = window.__dipbuLog || []);
  var sleep = function (ms) { return new Promise(function (r, j) { setTimeout(function () { if (durdu() || OTO && window.__dipbuDrvOn !== ACIK) j(new Error("dipbu-dur")); else r(); }, ms); }); };
  var fold = function (s) { return String(s == null ? "" : s).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[âîû]/g, function (c) { return c === "â" ? "a" : c === "î" ? "i" : "u"; }).replace(/[^a-z0-9]+/g, " ").trim(); };
  var vis = function (e) { return !!(e && e.getClientRects && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"); };
  var txt = function (e) { return fold(e.innerText || e.textContent || e.value || e.getAttribute("aria-label") || ""); };
  // Ekranın yanında bekleyen ya da tamamen saydam kapalı panel (GAP: "Kayıtlı adreslerim"): içindeki kutu ve düğmeler yok sayılır
  var panelde = function (e) {
    var r = e.getBoundingClientRect(); if (r.width && (r.right <= 1 || r.left >= innerWidth - 1)) return true;
    for (var p = e; p && p !== document.body; p = p.parentElement) if (parseFloat(getComputedStyle(p).opacity) < 0.05) return true;
    return false;
  };
  // Kod kutusu kapalı bir pencerenin içinde mi (Koton: giriş sayfasında hazır bekleyen "SMS Kodu" penceresi): ekranda değilse kod istenmiş değildir
  var kapaliKutu = function (e) {
    if (panelde(e)) return true;
    var w = e.closest("[role=dialog],[aria-modal],pz-modal,[class*=modal],[class*=Modal]"); if (!w) return false;
    var cs = getComputedStyle(w); return w.getAttribute("aria-hidden") === "true" || cs.pointerEvents === "none" || +cs.opacity < 0.05 || +cs.zIndex < 0;
  };
  // Onay kodu yazısı ekranda mı: yazı yalnızca kapalı pencerelerin içindeyse (Koton) sayılmaz; yeri bulunamazsa var kabul edilir ve durulur
  var KOD_YAZI = /sms dogrulama|otp dogrulama|telefonunuza gonderilen (kodu|sifreyi)|onay kodunu giriniz|dogrulama kodunu giriniz|telefonunuza gelen|e posta adresinize gelen|e-posta adresinize gelen/;
  var kodYazisi = function () {
    if (!KOD_YAZI.test(fold((document.body && document.body.innerText) || "").slice(0, 20000))) return false;
    var l = [].slice.call(document.querySelectorAll("body *")).filter(function (e) { return !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) && !e.closest("#dipbu-serit") && KOD_YAZI.test(fold(e.textContent)); });
    l = l.filter(function (e) { return !l.some(function (x) { return x !== e && e.contains(x); }); });
    return !l.length || l.some(function (e) { return vis(e) && !kapaliKutu(e); });
  };
  var post = function (c) { LOG.push("msg:" + c.slice(0, 60)); try { window.webkit.messageHandlers.dipbu.postMessage(c); } catch (e) {} if (OTO && /^(pay|manual|cart|self|bos)$/.test(c)) otoBit(); };
  var S = null;
  try { S = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) {}
  if (ORTAK) try { var OS = JSON.parse(cOku(KEY) || "null"); if (OS && OS.run === CFG.run && (!S || S.run !== CFG.run || (OS.v || 0) > (S.v || 0))) { OS.log = S && S.run === CFG.run ? S.log : []; OS.bas = S && S.run === CFG.run ? S.bas : {}; S = OS; } } catch (e) {}
  if (!S || S.run !== CFG.run) S = { run: CFG.run, i: 0, step: CFG.basla === "pay" ? "pay" : "bos", it: CFG.items.map(function () { return { st: CFG.basla === "pay" ? "var" : "", err: "", nav: 0 }; }), cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} };
  if (!S.bas) S.bas = {};
  // "Devam et": kullanıcı kendi adımını (giriş, onay kodu, T.C., beden seçimi) bitirip uygulamadaki düğmeye bastı. Sürücü durduğu yerin
  // bıraktığı adımdan sürer. Girişten sonra sepet baştan denetlenir: mağaza, üyenin eski sepetini bununla birleştirmiş olabilir
  if (CFG.devam && S.devam !== CFG.devam) {
    var dv = ""; try { dv = sessionStorage.getItem("dipbuDevam") || ""; sessionStorage.removeItem("dipbuDevam"); sessionStorage.removeItem("dipbuUye"); sessionStorage.removeItem("dipbuKod"); } catch (e) {}
    if (ORTAK && !dv) dv = S.dvy || "";
    S.devam = CFG.devam; S.kodDur = ""; S.bas = {}; S.cnav = 0; S.bnav = 0; S.bsay = 0; S.bdeneme = 0; S.byen = 0; S.takil = 0; S.silYen = 0; S.hataYen = 0; S.formBos = 0; S.formOde = 0; S.odeT = 0; S.silKotu = null; S.silSon = ""; S.akiBos = 0; S.adEkle = 0; S.adAc = 0; if (S.adKontrol) { S.adKontrol = 0; S.adGor = 1; }
    if (dv === "kendin") { S.step = "add"; S.kendinDon = 1; } else if (dv === "sec") { S.step = "add"; S.elle = S.i; } else if (dv === "beden") { S.step = "cart"; S.bedenTamam = 1; } else S.step = dv === "cart" || dv === "bos" ? dv : "pay";
  }
  // Durulan yerde "Devam et"in hangi adımdan süreceği
  var devamYeri = function (y) { try { sessionStorage.setItem("dipbuDevam", y); } catch (e) {} S.dvy = y; };
  var save = function () { if (ORTAK) { S.v = (S.v || 0) + 1; cYaz(KEY, JSON.stringify(Object.assign({}, S, { log: [], bas: {} }))); } try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  // Ölçüm kipi (CFG.kayit, yalnızca geliştirme derlemesi): adım kaydı uygulamaya da iletilir. Adres, T.C. ya da kart bilgisi bu kayda girmez
  var note = function (s) { LOG.push(s); S.log.push(s); if (S.log.length > 80) S.log.shift(); if (CFG.kayit) try { window.webkit.messageHandlers.dipbu.postMessage("log:" + String(s).slice(0, 200)); } catch (e) {} };
  window.__dipbuState = S;
  var pathOf = function (u) { try { return decodeURIComponent(new URL(u, location.href).pathname).toLowerCase().replace(/\/+$/, ""); } catch (e) { return ""; } };
  var lastSeg = function (u) { var p = pathOf(u).split("/").filter(Boolean); return (p[p.length - 1] || "").replace(/\.(html?|aspx)$/, ""); };
  var here = function () { return pathOf(location.href); };

  /* ---------- sayfa meşgul mü: yükleniyorsa hiçbir şeye dokunulmaz, beklenir ---------- */
  // Sayfanın kendi istekleri (fetch/XHR) sayılır; 10 saniyeden uzun süren istek (canlı bağlantı, ölçüm) beklenmez
  var PEND = window.__dipbuPend || (window.__dipbuPend = []);
  // Ölçüm istekleri sayfanın işi değildir, beklenmez (Dagi ödeme sayfasında ~1 sn yalnızca bunlar bekleniyordu)
  var OLCUM = /shopifysvc\.com|\/monorail|clarity\.ms|google-analytics\.com|analytics\.google\.com|doubleclick\.net|facebook\.com\/tr|hotjar\.(com|io)/i;
  (function () {
    if (window.__dipbuPendHook) return; window.__dipbuPendHook = 1;
    var bitir = function (r) { var i = PEND.indexOf(r); if (i >= 0) PEND.splice(i, 1); };
    try {
      var of = window.fetch;
      if (of) window.fetch = function (u) { if (OLCUM.test(String((u && u.url) || u || ""))) return of.apply(this, arguments); var r = { t: Date.now() }; PEND.push(r); var p = of.apply(this, arguments); p.then(function () { bitir(r); }, function () { bitir(r); }); return p; };
      var xs = XMLHttpRequest.prototype.send;
      var xo = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function (m, u) { this.__dipbuOlcum = OLCUM.test(String(u || "")); return xo.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function () { if (this.__dipbuOlcum) return xs.apply(this, arguments); var r = { t: Date.now() }; PEND.push(r); this.addEventListener("loadend", function () { bitir(r); }); return xs.apply(this, arguments); };
    } catch (e) {}
  })();
  // Görünür yükleme göstergesi (dönen simge, kaplama): görsel, büyük içerik kutusu ve Dipbu şeridi sayılmaz
  var LOADER = "[class*=loading],[class*=Loading],[class*=loader],[class*=Loader],[class*=spinner],[class*=Spinner],[class*=preloader],[class*=Preloader],[aria-busy=true],.blockUI,.blockOverlay,[class*=progress-circ]";
  function yukleyici() {
    var l = document.querySelectorAll(LOADER);
    for (var i = 0; i < l.length && i < 300; i++) {
      var e = l[i];
      if (/^(IMG|PICTURE|VIDEO|SOURCE|BODY|HTML|svg)$/i.test(e.tagName) || e.id === "dipbu-serit" || !vis(e)) continue;
      var cs = getComputedStyle(e); if (cs.display === "none" || +cs.opacity < 0.15) continue;
      var r = e.getBoundingClientRect(); if (r.width < 20 || r.height < 20 || r.bottom < 0 || r.top > innerHeight) continue;
      if ((e.innerText || "").trim().length > 120 || e.querySelectorAll("input,select,textarea,a[href]").length > 2) continue;   // içerik kutusu, gösterge değil
      // gerçekten en üstte görünüyor mu (sayfada kalan iskelet/gölge öğeler sayılmaz)
      var cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height, innerHeight) / 2)), ust = document.elementFromPoint(cx, cy);
      if (!ust || !(ust === e || e.contains(ust))) continue;
      return true;
    }
    return false;
  }
  function mesgul() {
    if (document.readyState === "loading") return true;
    var now = Date.now(); for (var i = 0; i < PEND.length; i++) if (now - PEND[i].t < 10000) return true;
    return yukleyici();
  }
  // Sayfa durulana kadar bekler (üst üste ~0,5 sn sakin); en çok ms kadar. Duruldu mu döner.
  async function sakin(ms) {
    for (var t = 0, ok = 0; t < (ms || 15000); t += 200) { if (!mesgul()) { if (++ok >= 3) return true; } else ok = 0; await sleep(200); }
    return false;
  }
  // Sonucu görülür görülmez sürer; görünmezse eski sabit süre kadar bekler (f: beklenen şey, boş dönerse beklenir)
  async function gorene(f, ms) { for (var t = 0; ; t += 100) { var v = f(); if (v || t >= ms) return v; await sleep(100); } }
  // Başka sayfaya giden bağlantıya basıldı: adres değişene kadar (en çok 15 sn) beklenir, eski sayfa sonuç sayılmaz (Colin's: yeni sayfa 1,5 sn'den geç geliyor)
  async function gecis(a) {
    if (!a || a.tagName !== "A" || !/^https?:/.test(a.href) || pathOf(a.href) === here()) return;
    for (var t = 0, p = here(); t < 15000 && here() === p && !durdu(); t += 200) await sleep(200);
  }
  // Ekranın kimliği: adres + görünen form alanları + başlıklar. Aynı ekranda aynı düğmeye ikinci kez basılmaz;
  // düğme aynı adda kalsa da ekran değiştiyse (tek sayfalık ödemede sonraki adım) basılabilir.
  function ekran() {
    var f = [].slice.call(document.querySelectorAll("input,select,textarea")).filter(function (e) { return e.type !== "hidden" && (vis(e) || (e.tagName === "SELECT" && vis(e.parentElement))); }).map(function (e) { return e.name || e.id || e.type; }).join(",");
    var h = [].slice.call(document.querySelectorAll("h1,h2,h3,legend,[class*=step][class*=active],[class*=Step][class*=active]")).filter(vis).map(function (e) { return (e.textContent || "").trim().slice(0, 30); }).join("|");
    return here() + "#" + f.slice(0, 400) + "#" + h.slice(0, 200);
  }
  var SIPARIS = /^(siparis(i|imi)? (tamamla|onayla|ver|bitir|olustur)|(simdi|hemen|guvenli) ode( yap)?|ode|odeme yap|guvenli odeme yap|odemeyi (tamamla|yap|onayla)|satin almayi tamamla|alisverisi (tamamla|bitir))( |$)/;
  // Kayıt için öğenin kısa tanımı; adresin yalnız yolu yazılır
  function ogeYazi(e) { return (e.tagName + " " + String(e.getAttribute("class") || "").slice(0, 50) + (e.type ? " type=" + e.type : "") + (e.getAttribute("href") ? " href=" + (/^(#|javascript:)/i.test(e.getAttribute("href")) ? e.getAttribute("href").slice(0, 20) : pathOf(e.href).slice(0, 60)) : "") + (e.disabled ? " kapali" : "")).replace(/\s+/g, " ").trim(); }
  // Düğme etiketi olmayan sarmalayan kutu (Madame Coco: "Sepeti Boşalt" ve üyeliksiz yol DIV, dinleyen içteki SPAN): aynı yazıyı taşıyan en içteki öğeye basılır
  function asil(e) {
    if (!e || /^(BUTTON|A|INPUT|LABEL|PZ-BUTTON|SELECT)$/.test(e.tagName)) return e;
    for (var t = txt(e), k; t && (k = [].slice.call(e.children).filter(function (c) { return !/^(svg|i|img)$/i.test(c.tagName) && txt(c) === t && vis(c); })).length === 1;) { e = k[0]; if (/^(BUTTON|A)$/.test(e.tagName)) break; }
    return e;
  }
  function dokun(e) {
    try {
      var k = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, clientX: k.left + k.width / 2, clientY: k.top + k.height / 2 };
      if (window.PointerEvent) e.dispatchEvent(new PointerEvent("pointerdown", Object.assign({ pointerType: "touch", isPrimary: true, pointerId: 1 }, o)));
      try { var tc = new Touch({ identifier: 1, target: e, clientX: o.clientX, clientY: o.clientY }); e.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, composed: true, touches: [tc], targetTouches: [tc], changedTouches: [tc] })); e.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, composed: true, touches: [], targetTouches: [], changedTouches: [tc] })); } catch (x) {}
      if (window.PointerEvent) e.dispatchEvent(new PointerEvent("pointerup", Object.assign({ pointerType: "touch", isPrimary: true, pointerId: 1 }, o)));
      e.dispatchEvent(new MouseEvent("mousedown", o)); e.dispatchEvent(new MouseEvent("mouseup", o));
    } catch (x) {}
    if (typeof e.click === "function") e.click(); else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
  }
  function basBir(el, ad) {
    if (!el || durdu()) return false;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") { if (S.kapaliN !== txt(el)) { S.kapaliN = txt(el); note("basilmadi (kapali): " + ogeYazi(el)); } return false; }
    // Son sigorta: sepet sayfası dışında sipariş/ödeme yazan düğmeye hiçbir adımda basılmaz (Koton misafir formunun gönder düğmesi de "Siparişi tamamla" yazıyor)
    if (!CART_RX.test(here()) && SIPARIS.test(txt(el))) { note("basilmadi (siparis dugmesi): " + txt(el).slice(0, 30)); return false; }
    var k = ekran() + "@" + (ad || txt(el).slice(0, 40));
    // Aynı ekranda aynı düğmeye en çok iki kez basılır; ikincisi ancak ilki 6 sn içinde sayfayı değiştirmediyse (tıklama sayfa hazır olmadan boşa gitmiş olabilir)
    var r = S.bas[k], n = r ? (typeof r === "object" ? r : { c: 1, t: 0 }) : { c: 0, t: 0 };
    // Kod gönderen ekranlarda (giriş/üyelik sayfası, telefon ya da e-posta doğrulaması) ikinci basış yeni bir kod yollar: yalnızca bir kez
    var kodEkrani = /auth|giris|login|uyelik|membership|register|kayit/.test(here()) || [].slice.call(document.querySelectorAll("input")).some(function (x) { return gorunur(x) && kindOf(x) === "tel"; }) && ![].slice.call(document.querySelectorAll("input,textarea")).some(function (x) { return gorunur(x) && kindOf(x) === "adres"; });
    if (n.c && kodEkrani) { note("tekrar basilmadi (kod ekrani): " + (ad || txt(el).slice(0, 30))); return false; }
    // Misafir alışverişte SMS/e-posta kodu gönderdiği bilinen mağaza: kimlik formundaki "Devam"a kullanıcı basar
    if ((CFG.kod || /^(tac|linens)$/.test(CFG.store || "")) && kodEkrani && ad !== "misafir") { S.kodDur = "Mağaza onay kodu gönderecek. Mağazanın devam düğmesine bas, gelen kodu gir."; save(); note("kod ekrani: basilmadi"); return false; }
    // Fitmoda misafir formunun gönder düğmesi e-postaya kod yollayabiliyor: form dolar, düğmeye kullanıcı basar
    if (/^fitmoda$/.test(CFG.store || "") && S.misafir && /^siparise devam( et)?$/.test(txt(el)) && [].slice.call(document.querySelectorAll("input")).some(function (x) { return gorunur(x) && /^(eposta|tel)$/.test(kindOf(x)); })) { S.kodDur = "Mağaza onay kodu gönderebilir. Siparişe devam et'e bas, kod gelirse gir."; save(); note("kod ekrani: basilmadi"); return false; }
    // Saat&Saat misafir siparişte adres kaydedilirken telefona kod gönderiyor: adres yazılır, "Kaydet"e kullanıcı basar. Adres formu kapandıktan (kod girildikten) sonra "Devam et" ile sürer
    if (/^saatsaat$/.test(CFG.store || "") && !CART_RX.test(here()) && ad === "ilerle") {
      // Sayfada e-posta ve fatura formu ayrıca açık durur: yalnız teslimat formuna bakılır. O kapandıysa kod girilmiştir; öteki formların düğmesine basılmaz
      var tf = document.querySelector("form#shipping_address"), acik = [].slice.call((tf || document).querySelectorAll("input,textarea,select")).some(function (x) { return gorunur(x) && kindOf(x); });
      if (!acik && el.closest("form#login,form#billing_address,form#giftmessage")) return false;
      if (acik) { S.kodDur = "Mağaza onay kodu gönderecek. Kaydet'e bas, gelen kodu gir."; save(); note("kod ekrani: basilmadi"); return false; }
    }
    if (n.c >= 2 || (n.c && Date.now() - n.t < 6000)) { if (n.c >= 2) note("tekrar basilmadi: " + (ad || txt(el).slice(0, 30))); return false; }
    S.bas[k] = { c: n.c + 1, t: Date.now() }; save();
    try { el.scrollIntoView({ block: "center" }); } catch (e) {}
    // Üyeliksiz yolda ilk basış sonuç vermediyse (Madame Coco: el.click() boşa gidiyor, gerçek dokunuş çalışıyor) düğmenin ortasındaki asıl öğeye dokunuş sırasıyla basılır
    var ic = null;
    if (ad === "misafir" && n.c) { try { var kr = el.getBoundingClientRect(); ic = document.elementFromPoint(kr.left + kr.width / 2, kr.top + kr.height / 2); } catch (e) {} if (!ic || !(el === ic || el.contains(ic))) ic = el.querySelector("button,a,[role=button]") || el; dokun(ic); }
    else { var az = asil(el); if (az !== el) ic = az; (el.querySelector(".pz-button__text") || az).click(); }
    note("basildi: " + txt(el).slice(0, 30) + " [" + ogeYazi(el) + (ic && ic !== el ? " > " + ogeYazi(ic) : "") + "]");
    return true;
  }

  /* ---------- kullanıcıya görünen şerit ---------- */
  function banner(text, kind) {
    var b = document.getElementById("dipbu-serit");
    if (!b) {
      b = document.createElement("div"); b.id = "dipbu-serit";
      b.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;padding:12px 40px 12px 14px;border-radius:12px;font:600 14px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);white-space:pre-line";
      var x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Kapat");
      x.style.cssText = "position:absolute;right:6px;top:4px;width:32px;height:32px;border:0;background:none;color:inherit;font-size:22px";
      x.onclick = function () { b.remove(); };
      var t = document.createElement("span"); t.id = "dipbu-serit-t"; b.appendChild(t); b.appendChild(x);
      (document.body || document.documentElement).appendChild(b);
      var iv = setInterval(function () { if (b.isConnected) seritYeri(b); else clearInterval(iv); }, 400);      // hata sonradan çıkabilir, sayfa kayabilir
    }
    b.style.background = kind === "bad" ? "#7a1020" : "#111"; b.style.color = "#fff";
    b.firstChild.textContent = text; seritYeri(b);
  }
  // Mağazanın hata yazısı şeridin altında kalıyorsa (FLO: adres kaydedilmeyince üstte pembe yazı) şerit o yazının altına iner, yazı gidince yerine döner
  function seritYeri(b) {
    try {
      var h = b.offsetHeight, en = innerWidth, alt = 0, l = [].slice.call(document.querySelectorAll("[role=alert],[aria-live=assertive],[class*=error i],[class*=alert i],[class*=toast i],[class*=hata i],[class*=danger i],[class*=warning i],[class*=notif i]"));
      if (document.elementsFromPoint) [0.2, 0.5, 0.8].forEach(function (x) { for (var y = 12; y < 8 + h; y += 14) document.elementsFromPoint(en * x, y).forEach(function (e) { if (l.indexOf(e) < 0 && pembe(e)) l.push(e); }); });
      l.forEach(function (e) {
        if (b.contains(e) || e.contains(b) || !vis(e) || +getComputedStyle(e).opacity < 0.15 || e.querySelector("input,select,textarea")) return;
        var t = (e.innerText || e.textContent || "").trim(), k = e.getBoundingClientRect();
        if (t.length < 8 || t.length > 300 || k.height > innerHeight * 0.4 || k.bottom <= 8 || k.top >= 8 + h || k.right <= 8 || k.left >= en - 8) return;
        alt = Math.max(alt, k.bottom);
      });
      var ust = Math.round(alt ? Math.min(alt + 8, Math.max(8, innerHeight - h - 8)) : 8) + "px";
      if (b.style.top !== ust) b.style.top = ust;
    } catch (e) {}
  }
  function pembe(e) {      // kırmızı yazı ya da açık pembe / kırmızı zemin
    var c = getComputedStyle(e), n = function (x) { return (String(x).match(/[\d.]+/g) || []).map(Number); }, z = n(c.backgroundColor), y = n(c.color);
    return (z.length < 4 || z[3] > 0.1) && z[0] > 190 && z[0] - z[1] > 12 && z[0] - z[2] > 8 && Math.abs(z[1] - z[2]) < 60 || y[0] > 150 && y[0] - y[1] > 90 && y[0] - y[2] > 70;
  }

  /* ---------- ağ izleme: sayfanın sepete ekleme isteğinin yanıtını görmek için ---------- */
  var NET = [], NRX = /cart|basket|sepet|bag|addproduct|add-to|additem|add_to/i;
  var nrx = function (u) { try { return NRX.test(new URL(u, location.href).pathname); } catch (e) { return false; } };
  var mine = function (u) { try { var h = new URL(u, location.href).host.replace(/^www\./, ""), b = location.host.replace(/^www\./, ""); return h === b || h.endsWith("." + b) || b.endsWith("." + h); } catch (e) { return false; } };
  function hookNet() {
    if (window.__dipbuNet) { NET = window.__dipbuNet; return; } window.__dipbuNet = NET;
    try {
      var of = window.fetch;
      if (of) window.fetch = function (u, o) {
        var m = String((o && o.method) || (u && u.method) || "GET").toUpperCase(), url = String((u && u.url) || u), p = of.apply(this, arguments);
        if (m !== "GET" && nrx(url) && mine(url)) p.then(function (r) { var rec = { u: url, s: r.status, t: "" }; NET.push(rec); try { r.clone().text().then(function (t) { rec.t = String(t).slice(0, 800); }); } catch (e) {} }, function () { NET.push({ u: url, s: 0, t: "" }); });
        return p;
      };
      var xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (m, u) { this.__d = { m: String(m).toUpperCase(), u: String(u) }; return xo.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function () {
        var x = this, d = x.__d;
        if (d && d.m !== "GET" && nrx(d.u) && mine(d.u)) x.addEventListener("loadend", function () { var t = ""; try { t = String(x.responseText || "").slice(0, 800); } catch (e) {} NET.push({ u: d.u, s: x.status, t: t }); });
        return xs.apply(this, arguments);
      };
    } catch (e) {}
  }
  // Yanıt gövdesi "başarısız" diyorsa (200 dönse bile) nedenini çıkar
  function netVerdict(rec) {
    if (!rec.s || rec.s >= 400) return { ok: false, why: "Mağaza sepete eklemedi (" + rec.s + ")" };
    var j = null; try { j = JSON.parse(rec.t); } catch (e) {}
    if (j && typeof j === "object") {
      var bad = j.success === false || j.Success === false || j.status === "error" || j.error === true || j.isSuccess === false || j.IsSuccess === false || j.status === 0 || j.status === false;
      if (bad) { var msg = j.message || j.Message || j.error_message || j.errorMessage || (j.errors && JSON.stringify(j.errors)) || ""; return { ok: false, why: String(msg).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Mağaza sepete eklemedi" }; }
    }
    return { ok: true };
  }

  /* ---------- araya giren pencereler ---------- */
  // Yalnızca ürün sayfasında ve yalnızca tanıtım penceresi olduğu açıksa kapatır (bülten, kampanya, bildirim, uygulama daveti).
  // Sepet ve ödeme sayfalarında hiçbir "kapat/sil" düğmesine dokunulmaz: sepetten ürün silebilir ya da onay penceresi açabilir.
  function closeOverlays() {
    var n = 0;
    if (CART_RX.test(here()) || S.step !== "add") return 0;
    [].slice.call(document.querySelectorAll("[role=dialog],[aria-modal=true],[class*=modal],[class*=popup],[class*=Popup],[class*=Modal],[id*=popup],[class*=ins-]")).forEach(function (d) {
      if (!vis(d) || d.id === "dipbu-serit" || n > 1) return;
      var cs = getComputedStyle(d); if (cs.position !== "fixed" && cs.position !== "absolute") return;
      var r = d.getBoundingClientRect(); if (r.width < 180 || r.height < 120 || r.width * r.height > innerWidth * innerHeight * 0.98 && d.childElementCount > 3) return;
      var t = txt(d).slice(0, 500);
      if (!/bulten|abone ol|kampanya|firsat|indirim kazan|ilk alisveris|bildirim|haberdar|uygulamayi indir|uygulamada|hos geldin|cark|kupon kazan/.test(t)) return;
      if (/sepet|beden|numara|adres|odeme|giris yap|sifre/.test(t)) return;
      var c = d.querySelector("[aria-label*=apat],[aria-label*=lose],button[class*=close],button[class*=Close],[class*=kapat],[data-dismiss=modal],[title*=apat]");
      if (c && vis(c)) { try { c.click(); n++; note("tanitim penceresi kapatildi"); } catch (e) {} }
    });
    return n;
  }

  /* ---------- beden seçimi ---------- */
  var SZ_NONE = /^(STD|STND|ST|STANDART|STANDARD|TEKEBAT|TEKBEDEN|ONESIZE|1SIZE|OSFA|OSFM|OSFW|TEK|U|NS|-|)$/;
  var nz = function (v) { return String(v == null ? "" : v).toLocaleUpperCase("tr").replace(/İ/g, "I").replace(/\s+/g, "").replace(",", ".").replace(/^(\d+)\.0$/, "$1").replace(/(BEDEN|NUMARA)$/, "").replace(/^(\d+(?:-\d+)?)(?:YAŞ|YAS|Y)$/, "$1Y").replace(/^(\d+-\d+)(?:AY|M)$/, "$1AY").replace(/(^|[\/-])([2-6])X(?=[SL](?:$|[\/-]))/g, function (m, b, n) { return b + Array(+n + 1).join("X"); }).replace(/(\d)[X*×](?=\d)/g, "$1X").replace(/^(\d+(?:\.\d+)?(?:X\d+(?:\.\d+)?)+)CM$/, "$1").replace(/^(KING|QUEEN)SIZE$/, "$1").replace(/^S[UÜ]PERKING(SIZE)?$/, "SÜPERKING"); };
  // "2XL" = "XXL": listemiz hepsini tek yazıma çevirir, Dagi, Columbia ve Sportive "2XL" yazar · "50x85 cm" = "50X85" (Linens sepeti cm yazmaz) · "3-4 Yaş" = "3-4Y" (Puma) · "6-12 Ay" = "6-12M" (GAP)
  var SZ_CTX = /beden|size|numara|varia|varya|option|swatch|attribute|ozellik|asorti/i, CARD = /product-?item|product-?card|productcard|product_card|product-?box|recommend|similar|benzer|carousel|related|cross|upsell|listing|list-item/i;
  var OFF = /disabled|passive|pasif|out-?of-?stock|outofstock|stokta-?yok|unavailable|sold-?out|no-?stock|tukendi|not-?available|inactive|is-off/i;
  function ctxScore(el) {
    var sc = 0, lab = false, ctx = false, off = false, p = el;
    for (var d = 0; p && p.nodeType === 1 && d < 8; d++, p = p.parentElement) {
      var sig = (p.className && p.className.baseVal != null ? p.className.baseVal : String(p.className || "")).split(/\s+/).filter(function (t) { return t.indexOf(":") < 0 && t.indexOf("[") < 0; }).join(" ") + " " + (p.id || "") + " " + (p.getAttribute("aria-label") || "") + " " + (p.getAttribute("data-testid") || "") + " " + (p.getAttribute("name") || "");
      if (d < 3 && (p.disabled || p.getAttribute("aria-disabled") === "true" || OFF.test(sig) || /^(0|false)$/.test(p.getAttribute("data-instock") || p.getAttribute("data-in-stock") || p.getAttribute("data-stock") || ""))) off = true;
      if (!ctx && SZ_CTX.test(sig)) { ctx = true; sc += 5; }
      if (CARD.test(sig.split(" ").filter(function (t) { return !/beden|size|numara|varia/i.test(t); }).join(" "))) sc -= 10;   // "size-select-list-item" gibi beden sınıfı kart sayılmaz
      var tg = p.tagName; if (tg === "HEADER" || tg === "FOOTER" || tg === "NAV" || tg === "TABLE") sc -= 10;
      if (!lab && d > 0 && d < 6) {
        var tt = (p.textContent || "").replace(/\s+/g, " ").slice(0, 260);       // innerText büyük sayfalarda çok yavaş
        if (tt.length < 260 ? /beden|numara|size/i.test(tt) : d < 5 && p.childElementCount < 30 && [].slice.call(p.children).some(function (ch) { var x = (ch.textContent || "").trim(); return x.length < 40 && /^(beden|numara|size)\b/i.test(x); })) { lab = true; sc += 3; }
      }
    }
    return { sc: sc, off: off };
  }
  var szSame = function (t, want) {
    if (nz(t) === want) return 2;
    var m = String(t).trim().match(/^(.+?)\s*\(\s*(?:UK|EU|US|TR|EUR)?\s*([^)]+?)\s*\)$/i);
    return m && (nz(m[1]) === want || nz(m[2]) === want) ? 1 : 0;
  };
  function sizeCands(want) {
    var out = [], seen = [];
    [].slice.call(document.querySelectorAll("option,input[type=radio],input[type=button],button,a,li,label,span,div,p")).forEach(function (el) {
      var t = "", tg = el.tagName;
      if (tg === "INPUT") { var lb = (el.labels && el.labels[0]) || (el.id && document.querySelector('label[for="' + el.id + '"]')) || el.closest("label"); t = (lb && lb.textContent) || el.getAttribute("aria-label") || el.getAttribute("data-value") || el.value || ""; }
      else { if (el.childElementCount > 3) return; t = (el.textContent || "").trim(); if (t.length > 24) return; if (!t) t = el.getAttribute("aria-label") || el.getAttribute("data-value") || el.getAttribute("title") || ""; }
      var same = szSame(t, want); if (!same) return;
      // en içteki eşleşmeyi al, tıklanacak hedef olarak en yakın tıklanabilir atayı seç
      var target = el;
      if (tg !== "OPTION" && tg !== "INPUT") { var c = el.closest("button,a,label,li,[role=radio],[role=option],[role=button]"); if (c && szSame(c.textContent || "", want)) target = c; }
      if (seen.indexOf(target) >= 0 || seen.length > 80) return; seen.push(target);
      var cs = ctxScore(target), gs = tg === "OPTION" && !vis(el.closest("select")), v = tg === "OPTION" ? true : vis(target) || (tg === "INPUT" && vis(el.closest("label") || el.parentElement));
      // gizli <select> seçeneği, görünen beden düğmesinin gerisinde kalır (mağaza düğmeye basılmadan "Sepete ekle"yi açmıyor olabilir)
      out.push({ el: target, sc: cs.sc + (gs ? -1 : v ? 2 : -6) + (/^(OPTION|INPUT|BUTTON|LABEL)$/.test(target.tagName) ? 1 : 0) + (same === 2 ? 1 : 0), off: cs.off || (tg === "OPTION" && el.disabled) });
    });
    out.sort(function (a, b) { return b.sc - a.sc; });
    return out;
  }
  function clickEl(el) {
    try { el.scrollIntoView({ block: "center" }); } catch (e) {}
    if (el.tagName === "OPTION") {
      var s = el.closest("select");
      if (s) {
        s.value = el.value; el.selected = true; ["input", "change"].forEach(function (t) { s.dispatchEvent(new Event(t, { bubbles: true })); });
        var w = s.parentElement && s.parentElement.closest("pz-select,[name='" + (s.getAttribute("name") || "-") + "']");       // özel seçim bileşeni kendi değerini ayrı tutuyorsa
        if (w && w !== s && "value" in w) { try { w.value = el.value; w.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {} }
      }
      return;
    }
    if (el.tagName === "INPUT" && !vis(el)) { var lb = (el.labels && el.labels[0]) || el.closest("label") || (el.parentElement && vis(el.parentElement) ? el.parentElement : null); if (lb) { lb.click(); return; } }   // gizli radyo: etiketine ya da görünen kutusuna basılır
    el.click();
  }
  /* Yatak ürünlerinde listemizdeki "King size", "Çift kişilik"… ürün adından gelir (tools/feed/ev.js); mağaza aynı üründe "160X200, 240X260" gibi
     ölçüler satabilir (Linens). Hangisi olduğu bilinemez: birden çok ölçü varsa kullanıcı seçer, tek ölçülüyse seçim gerekmez */
  var ETIKET = /^(BEBEK|TEKKIŞILIK|ÇIFTKIŞILIK|QUEEN|KING|SÜPERKING)$/;
  function sayfaOlculeri() {      // Taç ve Linens'in sayfa verisindeki ölçüler; okunamazsa null
    try {
      var p = JSON.parse(document.getElementById("__NEXT_DATA__").textContent).props.pageProps.product, B = /^(size|beden|numara|ebat)$/i, o = [];
      p.variants.forEach(function (v) { [].concat(v.specs || [], v).forEach(function (q) { if (B.test(String(q.specName || ""))) { var t = nz(q.specValueName); if (t && o.indexOf(t) < 0) o.push(t); } }); });
      return o;
    } catch (e) { return null; }
  }
  // Linens'te ölçü düğmeleri ekranın altında ve sınıf adları anlamsız: kullanıcıya sorulurken ilk ölçü düğmesi ekrana getirilir
  function olcuYeri() {
    var ol = sayfaOlculeri() || [];
    return ol.length > 1 && [].slice.call(document.querySelectorAll("button,label,li,a,span,p,div")).filter(function (e) { return !e.childElementCount && vis(e) && !e.closest("header,footer,nav") && ol.indexOf(nz(e.textContent)) >= 0; })[0] || null;
  }
  // Mağaza ürünü sepetine almadıysa (Linens, 29 Aralık: "eklendi" dedi, sepet boş kaldı) kullanıcının dokunduğu ölçü ikinci denemede yeniden seçilir; sayfada o ölçü yoksa ya da tükenmişse yeniden sorulur
  function secilenOlcu(t) {
    var w = nz(t); if (!w || (sayfaOlculeri() || []).indexOf(w) < 0) return null;
    var e = [].slice.call(document.querySelectorAll("button,label,li,a,span,p,div")).filter(function (x) { return !x.childElementCount && vis(x) && !x.closest("header,footer,nav") && nz(x.textContent) === w; })[0];
    return e && !ctxScore(e).off && !(e.closest("button") || {}).disabled ? e : null;
  }
  function yenidenHazirla(x) { if (x.elle) { x.yenSec = x.dok || ""; x.elle = 0; x.seg = ""; } x.dok = ""; }
  function olcuBaslikta(want) {
    var w = want.replace(/CM$/, "");
    return [].slice.call(document.querySelectorAll("h1")).some(function (h) { return ((h.textContent || "").toLocaleUpperCase("tr").replace(/(\d)\s*X\s*(\d)/g, "$1X$2").match(/\d+(?:X\d+)+/g) || []).indexOf(w) >= 0; });
  }
  // Ürün sayfasındaki ana görselin dosya adı: sepette bağlantı başka numarayla geliyorsa (JeansLab: beden başına ayrı numara) ürün bununla doğrulanır
  var gorselAd = function (e) { var u = String(e.currentSrc || e.src || ""), m; try { u = decodeURIComponent(u); } catch (x) {} m = u.match(/([^\/?&=]+\.(?:jpe?g|png|webp|avif))/gi); var f = m ? m[m.length - 1].toLowerCase() : ""; return f.length > 14 && /\d{4}/.test(f) ? f : ""; };
  function anaGorsel() {      // adı ürün başlığıyla aynı olan büyük görseller (dönen galeride ilk sıradaki, son görselin kopyası olabilir)
    var h = fold((document.querySelector("h1") || {}).textContent || ""); if (!h) return [];
    var o = []; [].slice.call(document.querySelectorAll("img")).forEach(function (e) {
      if (o.length > 11 || !vis(e) || e.closest("header,footer,nav,[role=dialog],[aria-modal=true],#dipbu-serit") || e.getBoundingClientRect().width < innerWidth * 0.45 || fold(e.alt) !== h) return;
      var g = gorselAd(e); if (g && o.indexOf(g) < 0) o.push(g);
    }); return o;
  }
  /* Pantolonda bedenin yanında boy da yazan mağaza (Columbia: "36-R"; Dipbu'da "36"). Aynı bedenin sayfada ve sayfa verisinde tek boyu varsa o seçilir,
     birden çoksa kullanıcı seçer. Sepette de bedenin ve seçilen boyun aynısı aranır */
  var BOY = "(REGULAR|SHORT|LONG|TALL|PETITE|REG|[RSLTP])", BOYRX = new RegExp("^(\\d{2})\\s*[-\\/ ]\\s*" + BOY + "$", "i");
  // sayi: boyu sayı yazan mağaza ("36-32", Columbia pantolon). Yalnız mağazanın kendi sayfa verisi 32'nin boy olduğunu söylüyorsa kullanılır; "36-38" aralığı boy sayılmaz
  var SAYIRX = /^(\d{2})\s*[-\/]\s*(\d{2})$/;
  // Harfli bedende yalnız "XS-R" biçimi boydur (Columbia tayt, 29 Aralık); "M-L", "S-L" iki beden arasıdır, boy sayılmaz
  var HARFRX = /^(\d?X{0,4}[SL]|M)\s*-\s*(REGULAR|SHORT|LONG|TALL|PETITE|REG|[RTP])$/i;
  function boyAyri(t, sayi) { t = String(t || "").trim(); var m = t.match(BOYRX) || t.match(HARFRX) || sayi && t.match(SAYIRX); return m ? { s: nz(m[1]), b: m[2].toUpperCase() } : null; }
  function boylar(want) {
    var o = { boy: [], yazi: "" }, koy = function (b) { b = String(b || "").trim().toUpperCase(); if (b && o.boy.indexOf(b) < 0) o.boy.push(b); };
    var veri = []; try {
      JSON.parse(document.getElementById("__NEXT_DATA__").textContent).props.pageProps.product.variants.forEach(function (v) {
        var l = [].concat(v.specs || [], v), ad = function (rx) { var q = l.filter(function (k) { return rx.test(String(k.specName || "")); })[0]; return q ? String(q.specValueName || "").trim() : ""; };
        if (nz(ad(/^(size|beden|numara|ebat)$/i)) === want) veri.push(ad(/^(drop|boy|length|inseam|bacak boyu)$/i).toUpperCase());
      });
    } catch (e) {}
    [].slice.call(document.querySelectorAll("option,button,a,li,label,span,div,p")).forEach(function (e) {
      if (e.childElementCount > 3 || (e.textContent || "").length > 24) return;
      var x = boyAyri(e.textContent, 1); if (x && x.s === want && (!/^\d/.test(x.b) || veri.indexOf(x.b) >= 0) && ctxScore(e).sc >= 4) { koy(x.b); o.yazi = o.yazi || nz(e.textContent); }
    });
    if (o.yazi) veri.forEach(koy);
    return o;
  }
  // Mağazanın kendi yazdığı seçili beden: "Beden:" yazısının hemen yanındaki değer
  function seciliYazi(want) {
    return [].slice.call(document.querySelectorAll("span,label,p,div,b,strong")).some(function (e) {
      var n = e.nextElementSibling; return !e.children.length && vis(e) && !e.closest("header,footer,nav") && /:\s*$/.test(e.textContent) && /^(secili |secilen )?(beden|numara|olcu|ebat)$/.test(txt(e)) && n && !n.children.length && vis(n) && szSame(n.textContent || "", want) === 2;
    });
  }
  async function pickSize(sz, st) {
    var want = nz(sz), none = SZ_NONE.test(want);
    for (var round = 0; round < 2; round++) {
      var c = want ? sizeCands(want) : [];             // beden yoksa yazısız düğme "beden" sanılmasın
      if (none && !(c.length && c[0].sc >= 4)) { c = []; ["STD", "STND", "STANDART", "STANDARD", "TEKEBAT", "TEKBEDEN", "ONESIZE", "1SIZE", "OSFA", "OSFM", "OSFW", "O/S", "OS"].forEach(function (w) { if (!c.length || c[0].sc < 4) { var x = sizeCands(w); if (x.length && x[0].sc >= 4) c = x; } }); }      // tek ebatlı ürün: mağaza "STD" gibi tek bir seçenek gösteriyorsa onu seç
      if (c.length && c[0].sc >= 4) {
        if (c[0].off) return { err: "Bu beden mağazada stokta kalmamış", yok: 1 };
        // Beden düğmesi sayfayı yeniden açıyorsa (Taç: ölçü düğmesi aynı sayfaya bağlantı) her açılışta yeniden basmak bitmez: mağaza "Beden: Tek Kişilik" diye seçili yazıyorsa basılmadan sürülür
        if (st && st.bs && seciliYazi(want)) { note("beden secili: " + want); return { el: c[0].el }; }
        if (st && st.bs > 5) return { err: "Mağaza beden seçilince sayfayı yeniden açıyor" };
        if (st) { st.bs = (st.bs || 0) + 1; save(); }
        clickEl(c[0].el); note("beden secildi " + want + " (" + c[0].el.tagName + "," + c[0].sc + ")"); await sleep(700);
        return { el: c[0].el };
      }
      // Colin's aksesuar ve çantası (28 Aralık): tek seçenekli beden kutusu "seçiniz"de duruyor, seçilmeden "Sepete ekle" hiçbir şey yapmıyor
      if (none) {
        var dolu = function (o) { return !!o.value && !/^(0|-1)$/.test(o.value); }, tk = [].slice.call(document.querySelectorAll("select")).filter(function (s) { return vis(s) && !dolu({ value: s.value }) && !s.closest("header,footer,nav") && ctxScore(s).sc >= 4 && [].slice.call(s.options).filter(dolu).length === 1; })[0];
        if (tk) { var to = [].slice.call(tk.options).filter(dolu)[0]; if (to.disabled) return { err: "Mağazada tükenmiş", yok: 1 }; if (!gercekMi(to)) { clickEl(to); note("tek secenek secildi (kutu)"); await sleep(700); } }
        return { el: null, none: true };
      }
      if (/^(\d{2}|X{0,4}[SL]|M)$/.test(want)) {
        var by = boylar(want);
        if (by.boy.length > 1) return { boy: by.boy };
        if (by.boy.length) {
          var bc = sizeCands(by.yazi)[0]; if (bc && bc.sc >= 4) {
            if (bc.off) return { err: "Bu beden mağazada stokta kalmamış", yok: 1 };
            if (st) st.boy = by.boy[0];
            clickEl(bc.el); note("beden secildi " + by.yazi + " (tek boy)"); await sleep(700); return { el: bc.el };
          }
        }
      }
      // Ölçü ürünün kendisine aitse ("… Yüz Havlusu - Bej - 50x70 cm") sayfada seçilecek düğme yoktur: ölçü ürün başlığında birebir yazıyorsa seçim gerekmez
      if (/^\d+X\d+(CM)?$/.test(want) && olcuBaslikta(want)) { if (st) { st.adOlcu = want; save(); } note("olcu urun adinda: " + want); return { el: null }; }
      // beden listesi kapalı bir açılır kutunun içinde olabilir: kutuyu aç, yeniden ara
      var op = [].slice.call(document.querySelectorAll("button,div,span,a,[role=combobox]")).filter(function (e) { return vis(e) && e.childElementCount < 4 && /^(beden|numara|beden sec(iniz)?|numara sec(iniz)?|beden seciniz|size|select size|bedenler)$/.test(txt(e)); })[0];
      if (!op || round) break;
      op.click(); await sleep(700);
    }
    return { err: "Bu beden mağazanın sayfasında bulunamadı", bul: 1 };
  }
  // Dipbu'da bedeni yazmayan ürünün tek seçeneği gerçek bir bedense ("L", "42"; Columbia çorabı, 29 Aralık) kendiliğinden seçilmez: kullanıcı görmeden beden alınmasın
  var GERCEK = /^((\d{0,2}X*[SL]|M)(\/(X*[SL]|M))?|\d{2}(\.5)?|\d{2}-\d{2}|\d{2}X\d{2}|\d{1,2}(-\d{1,2})?(Y|AY))$/, tekBeden = "", tekYer = null;
  function gercekMi(o) { var t = (o.textContent || o.value || "").trim(); if (!GERCEK.test(nz(t))) return false; if (!tekBeden) note("tek secenek beden: " + t); tekBeden = t; tekYer = o; return true; }
  // Beden seçmeden eklenemeyen tek bedenli ürün: seçilebilir tek seçenek varsa onu seç
  async function pickOnly() {
    var groups = [].slice.call(document.querySelectorAll("select,[role=radiogroup],ul,div")).filter(function (g) { var s = String(g.className || "") + " " + (g.id || "") + " " + (g.getAttribute("name") || ""); return SZ_CTX.test(s) && vis(g) && !g.closest("header,footer,nav"); });
    for (var i = 0; i < groups.length; i++) {
      var os = [].slice.call(groups[i].querySelectorAll("option,input[type=radio],button,a,li,label")).filter(function (o) { var v = o.tagName === "OPTION" ? o.value && !o.disabled : vis(o) && !ctxScore(o).off; return v && (o.textContent || o.value || "").trim().length < 16 && (o.textContent || o.value || "").trim().length > 0; });
      var uniq = []; os.forEach(function (o) { var t = nz(o.textContent || o.value || ""); if (uniq.indexOf(t) < 0) uniq.push(t); });       // gizli radyo + etiketi tek seçenek sayılır
      if (uniq.length === 1) { if (gercekMi(os.filter(function (o) { return (o.textContent || "").trim(); })[0] || os[0])) return false; clickEl(os.filter(function (o) { return o.tagName !== "INPUT"; })[0] || os[0]); note("tek secenek secildi"); await sleep(700); return true; }
    }
    // sınıf adları anlamsızsa: "Beden" yazısının yanındaki tek seçenek
    var labs = [].slice.call(document.querySelectorAll("span,label,p,div,legend,b,strong")).filter(function (e) { return !e.children.length && vis(e) && /^(beden|numara|beden secimi|beden seciniz|size)$/.test(txt(e)) && !e.closest("header,footer,nav"); });
    for (var j = 0; j < labs.length; j++) {
      var box = labs[j].parentElement, op = [];
      for (var up = 0; box && up < 4 && !op.length; up++, box = box.parentElement) op = [].slice.call(box.querySelectorAll("button,[role=button],[role=radio],li,label,a")).filter(function (o) { var t = (o.textContent || "").trim(); return vis(o) && o !== labs[j] && t.length > 0 && t.length < 10 && !/tablo|rehber|guide|sepet/i.test(t) && !ctxScore(o).off; });
      var u2 = []; op.forEach(function (o) { var t = nz(o.textContent); if (u2.indexOf(t) < 0) u2.push(t); });
      if (u2.length === 1) { if (gercekMi(op[0])) return false; clickEl(op[0]); note("tek secenek secildi (etiket)"); await sleep(700); return true; }
    }
    return false;
  }

  // Dipbu'da bedeni bilinmeyen üründe sayfada birden çok beden var mı (Ayakkabı Dünyası): varsa bedeni kullanıcı seçer
  function bedenCok() {
    var l = [].slice.call(document.querySelectorAll("select,[role=radiogroup],ul,div")).filter(function (g) {
      if (!SZ_CTX.test(String(g.className || "") + " " + (g.id || "") + " " + (g.getAttribute("name") || "")) || !vis(g) || g.closest("header,footer,nav")) return false;
      var u = []; [].slice.call(g.querySelectorAll("option,input[type=radio],button,a,li,label")).forEach(function (o) {
        var t = nz(o.tagName === "INPUT" ? "" : o.textContent); if (o.tagName === "OPTION" && !o.value) return;
        if (/^(\d{1,3}([.\/xX-]\d{1,3})?|\d?X{0,4}[SL]|M|\d+-\d+(Y|AY)|\d{2}[-\/]?(R|S|L|T|P|REG|REGULAR|SHORT|LONG|TALL|PETITE))$/.test(t) && u.indexOf(t) < 0) u.push(t);
      });
      return u.length > 1;
    });
    return l.filter(function (g) { return l[0].contains(g); }).pop() || null;      // ilk beden bölümünün en içteki kutusu
  }

  /* ---------- sepete ekle ---------- */
  var ADD = /^(sepete ekle|sepete at|sepete ekleyin|sepetime ekle|hemen sepete ekle|add to cart|add to bag|add to basket|sepete ekle \+)$/;
  var ADDID = /add-?to-?cart|addtocart|add-?to-?basket|addtobasket|add-?basket|sepete-?ekle|btn-?basket/i;
  function ctxCard(e) { for (var p = e, d = 0; p && p !== document.body && d < 6; p = p.parentElement, d++) if (CARD.test(String(p.className && p.className.baseVal != null ? p.className.baseVal : p.className || ""))) return true; return false; }
  function findAdd(near) {
    var l = [].slice.call(document.querySelectorAll("button,a,input[type=submit],input[type=button],[role=button],pz-button")).filter(function (b) {
      if (b.closest("header,footer,nav")) return false;
      var t = txt(b); if (t.length >= 40) return false;
      var byId = ADDID.test(String(b.id || "") + " " + String(b.className && b.className.baseVal != null ? b.className.baseVal : b.className || "")) && /^(satin al|hemen al|sepete ekle.*|ekle|)$/.test(t);
      return (ADD.test(t) || byId) && ctxScore(b).sc > -10;
    });
    // Düğme etiketi kullanmayan mağazalar (React/MUI "div" düğme): yazısı birebir "Sepete ekle" olan, tıklanabilir görünen kutu
    if (!l.length) l = [].slice.call(document.querySelectorAll("div,span")).filter(function (d) {
      if (!vis(d) || d.childElementCount > 4 || d.closest("header,footer,nav") || !ADD.test(txt(d))) return false;
      var p = d.parentElement; if (p && getComputedStyle(p).cursor === "pointer") return false;      // imleci kendisi tanımlayan kutu (tıklama onda)
      var r = d.getBoundingClientRect();
      return r.height > 0 && r.height <= 100 && getComputedStyle(d).cursor === "pointer" && ctxScore(d).sc > -10;      // düğme boyutunda ve tıklanır imleçli kutu
    });
    if (!l.length) return null;
    var score = function (b) { var r = b.getBoundingClientRect(), s = vis(b) ? 10 : 0; s += Math.min(8, r.width * r.height / 4000); if (near) { var p = near, d = 0; while (p && !p.contains(b) && d < 12) { p = p.parentElement; d++; } s += 12 - d; } if (b.disabled) s -= 4;
      if (!near && CFG.store === "dagi" && /st(i)?cky/i.test(String(b.className || ""))) s -= 9;      // Dagi'de beden seçilmeyen üründe (havlu) alttaki yapışkan düğme mağazaya istek göndermiyor (1 Ocak); sayfadaki asıl düğme varsa ona basılır
      return s; };
    l.sort(function (a, b) { return score(b) - score(a); });
    return l[0];
  }
  var OKTX = /sepete eklendi|sepetinize eklen|urun sepet(iniz|e)|sepetine eklendi|added to (your )?(cart|bag|basket)|sepete eklenmistir|basariyla eklendi/;
  var NEEDSZ = /beden sec|numara sec|lutfen (bir )?(beden|numara|secenek|varyant)|select a size|please select|secim yap/;
  var NOSTK = /stokta yok|stok(ta)? kalma|tukendi|yeterli stok|stok yetersiz|out of stock|stoklarimizda (yok|bulunm|kalmam|([a-z]+ ){0,3}mevcut degil)/;
  // Beden seçilince çıkan "stoklarımızda yok" (Puma, 29 Aralık) düğmeye basmadan önce de yazar, "yeni yazı" sayılmaz: mağaza yanıt vermediyse ona da bakılır
  function stokYazi() { return [].slice.call(document.querySelectorAll("main p,main span,main div,main strong,form p,form span,form div")).some(function (e) { return e.childElementCount < 3 && (e.textContent || "").length < 160 && /stoklarimizda (yok|bulunm|kalmam|([a-z]+ ){0,3}mevcut degil)/.test(txt(e)) && vis(e) && !e.closest("header,footer,nav,#dipbu-serit") && !ctxCard(e); }); }
  function pageSignal(base) {
    var now = fold((document.body && document.body.innerText) || "");
    var cnt = function (s, rx) { return (s.match(new RegExp(rx.source, "g")) || []).length; };
    var fresh = function (rx) { return cnt(now, rx) > cnt(base, rx); };
    if (fresh(OKTX)) return "ok"; if (fresh(NEEDSZ)) return "size"; if (fresh(NOSTK)) return "stock";
    return "";
  }
  async function waitAdded(n0, base, ms) {
    for (var t = 0; t < ms; t += 250) {
      await sleep(250);
      var live = NET.slice(n0).filter(function (x) { return x.s > 0; });            // yarıda kesilen istek (0) sonuç sayılmaz
      if (live.length) { await sleep(450); var vs = live.map(netVerdict), good = vs.filter(function (v) { return v.ok; }); if (good.length) return { r: "ok" };
        // Mağaza "hayır" dedi: nedenini sayfada yazıyorsa o söylenir (Puma, 1 Ocak: "Stoklarımızda istediğin adette mevcut değil"); yazı yanıttan sonra çizilebilir, en çok 3,5 sn beklenir
        if (t > 1500) { var genel = /^Mağaza sepete eklemedi/.test(vs[0].why); if (genel && (pageSignal(base) === "stock" || stokYazi())) return { r: "err", why: "Mağazada stokta kalmamış", soft: true }; if (!genel || t > 3500) return { r: "err", why: vs[0].why, soft: true }; } }
      var s = pageSignal(base); if (s === "ok") return { r: "ok" }; if (s === "size") return { r: "size" }; if (s === "stock") return { r: "err", why: "Mağazada stokta kalmamış", soft: true };      // "istediğin adette" yok: önceki denemeden sepette olabilir, sepete yine bakılır
    }
    return { r: "?" };
  }
  // Her ölçüsü ayrı sayfada olan ürün (Linens): ad ya da adres, ölçü sözleri ve numara atılınca birebir aynıysa sayfa aynı ürünün başka ölçüsüdür. Renk ya da model farklıysa değildir
  function olcusuz(t) { return fold(String(t || "").replace(/-p-\d+$/, "").replace(/[-_]+/g, " ")).replace(/\d+(?:[.,]\d+)?(?: ?[x*×+] ?\d+(?:[.,]\d+)?)+/g, " ").replace(/(^| )(?:(?:tek|cift|bir|iki) ?kisilik|super king|king|queen|size|battal( boy)?|cm)(?= |$)/g, " ").replace(/(^| )(?:size|cm)(?= |$)/g, " ").replace(/\s+/g, " ").trim(); }
  // Başlığa adda zaten yazan sözün eklenmesi aynı üründür (Ayakkabı Dünyası, 1 Ocak: beden seçilince "Bordo Provoq AD82 …" başına marka geldi, "Provoq Bordo Provoq AD82 …"). Yeni tek bir söz bile başka ürün sayılır
  function yinelenen(a, b) { a = fold(a); b = fold(b); if (a.length < b.length) { var c = a; a = b; b = c; } return b.length > 9 && (" " + a + " ").indexOf(" " + b + " ") >= 0 && (" " + a + " ").replace(" " + b + " ", " ").trim().split(" ").every(function (x) { return (" " + b + " ").indexOf(" " + x + " ") >= 0; }); }
  var baslik = function () { return olcusuz((document.querySelector("h1") || {}).textContent); };
  function olcuSayfasi(it, st) { var a = olcusuz(lastSeg(it.u)); return a.length > 9 && olcusuz(lastSeg(location.href)) === a || !!st.ad && st.ad.length > 9 && baslik() === st.ad; }
  /* Ürün kimliği (Madame Coco, 25 Aralık: "King Size Plus" yerine Plus'sız eşi sepete girdi). Adres ve ad birebir karşılaştırılır; "içinde geçiyor" yetmez.
     2: aynı · 1: benziyor, kanıt sayılmaz · 0: değil. Adresin sonuna mağazanın eklediği beden numarası ("-57833") aynı ürün sayılır */
  function adresAyni(p, tk) {
    if (!tk || tk.length <= 5) return 0;
    return p.split("/").reduce(function (en, x) { x = x.replace(/\.(html?|aspx)$/, ""); var k = x.indexOf(tk); if (k < 0) return en; return Math.max(en, x === tk || /^(\d+[-_])?\|([-_](p-)?\d+)?$/.test(x.replace(tk, "|")) ? 2 : 1); }, 0);
  }
  // Fazladan yalnız mağaza adı, beden ya da rakam yazıyorsa aynı addır; başka her sözcük ("Plus") ayrı üründür
  function adAyni(t, ad, sz) {
    t = fold(t); ad = fold(ad); if (!ad || !t) return false; if (t === ad) return true;
    if ((" " + t + " ").indexOf(" " + ad + " ") < 0) return false;
    var izin = fold(sz) + " beden renk " + fold(CFG.store) + " " + location.hostname.replace(/\./g, " "), mg = fold(CFG.store);
    return (" " + t + " ").replace(" " + ad + " ", " ").trim().split(" ").every(function (x) { return /^\d+$/.test(x) || (" " + izin + " ").indexOf(" " + x + " ") >= 0 || x.length > 2 && mg.indexOf(x) >= 0; });
  }
  // Ürünün sepet satırında değil "son incelediklerin / önerilenler" bölümünde mi
  var ONERI = /^(en )?(son (inceledi|gezdi|bakti|goruntule)|(senin|sizin) icin (sec|oner)|incelediklerin|onerilen|onerdiklerimiz|benzer|ilgini(zi)? cek|birlikte (alin|al)|bunlar da|cok satan|recommend|recently|you may|similar)/, ONERIC = /recommend|recently|last-?viewed|son-?gezilen|similar|upsell|cross-?sell|oneri/i;
  function oneride(e, satir) {
    for (var p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      if (satir.some(function (b) { return p.contains(b); })) return false;
      if (ONERIC.test(String(p.getAttribute("class") || "") + " " + (p.id || ""))) return true;
      for (var c = p.firstElementChild; c && !c.contains(e); c = c.nextElementSibling) if ((c.textContent || "").length < 60 && ONERI.test(fold(c.textContent))) return true;      // bölümün başlığı üründen önce yazar
    }
    return false;
  }
  function urunEsle(it, st, satir) {
    var tk = lastSeg(it.u), bagimsiz = !st.yon, en = 0, nasil = "", koy = function (v, n) { if (v > en) { en = v; nasil = n; } };      // başka adrese yönlenen sayfada yalnız Dipbu'daki ad ve adres kanıttır
    [].slice.call(document.querySelectorAll("a[href],[data-url],[data-href]")).forEach(function (e) {
      if (en === 2) return; var p = pathOf(e.href || e.getAttribute("data-url") || e.getAttribute("data-href") || ""), v = Math.max(adresAyni(p, tk), adresAyni(p, st.esl || ""), bagimsiz ? adresAyni(p, st.seg || "") : 0);
      if (v > en && !oneride(e, satir)) koy(v, "baglanti");
    });
    if (en < 2 && bagimsiz && st.img && st.img.length && [].slice.call(document.querySelectorAll("img")).some(function (e) { return vis(e) && !e.closest("header,footer,nav") && st.img.indexOf(gorselAd(e)) >= 0 && !oneride(e, satir); })) koy(2, "gorsel");
    // Aynı adlı başka ürün (renk eşi) olabilir: adın bağlı olduğu ürün adresi başkaysa ad tek başına kanıt değildir
    var baskaBag = function (e) { for (var p = e, d = 0; p && p !== document.body && d < 4; p = p.parentElement, d++) { var g = p.tagName === "A" ? [p] : [].slice.call(p.querySelectorAll("a[href]")), y = g.map(function (x) { return lastSeg(x.href); }).filter(function (x) { return x.length > 12 && /\d/.test(x) && /[-_]/.test(x); }); if (y.length) return true; } return false; };
    var adl = [it.n, bagimsiz ? st.h1 : ""].filter(function (x) { return fold(x).length > 9; });
    if (en < 2 && adl.length) {
      [].slice.call(document.querySelectorAll("a,span,p,div,h1,h2,h3,h4,strong,b,td,li,img[alt]")).forEach(function (e) {
        if (en === 2) return; var t = e.tagName === "IMG" ? e.alt : e.textContent || ""; if (t.length < 10 || t.length > 260 || e.childElementCount > 2 || !vis(e) || e.closest("header,footer,nav,#dipbu-serit")) return;
        if (adl.some(function (x) { return adAyni(t, x, it.sz); }) && !oneride(e, satir)) koy(baskaBag(e) ? 1 : 2, baskaBag(e) ? "ad, baglantisi baska" : "ad");
      });
      if (!en) { var gv = fold((document.body && document.body.innerText) || ""); if (adl.some(function (x) { return gv.indexOf(fold(x)) >= 0; })) koy(1, "ad"); }
    }
    return { v: en, n: nasil };
  }
  /* Akinon mağazasının kendi sepet bilgisi: sepetteki ürün numarası, ürün sayfasınınkiyle aynı mı. Ürün başına true / false; okunamadıysa null */
  var AKINON = /^(gap|koton|ms|sportive|madamecoco)$/.test(CFG.store || "");
  async function akiOku(u, o) {
    if (!window.fetch) return { s: 0, j: null };
    var f = fetch(u, Object.assign({ credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" } }, o || {})).then(function (r) { return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j: j }; }); }).catch(function () { return { s: 0, j: null }; });
    return Promise.race([f, new Promise(function (k) { setTimeout(function () { k({ s: -1, j: null }); }, 7000); })]);
  }
  async function akiSepet() {
    var y = ["", "/api/client"], iz = [], hep = y.map(function (x) { return akiOku(x + "/baskets/basket/"); });      // iki adres birlikte sorulur: yanıt vermezse 14 değil 7 sn sürer
    for (var i = 0; i < 2; i++) {
      var b = await hep[i], k = b.j && b.j.basket; iz.push(b.s);
      if (k && Array.isArray(k.basketitem_set)) return { y: y[i], pk: k.basketitem_set.map(function (x) { return x.product && x.product.pk; }) };
    }
    note("sepet servisi okunamadi: " + iz.join(",")); return null;
  }
  async function akiDenetle() {
    var b = AKINON && await akiSepet(); if (!b || !b.pk.length || b.pk.some(function (x) { return x == null; })) return null;
    return Promise.all(CFG.items.map(async function (it) {
      var d = await akiOku(new URL(it.u, location.origin).pathname + "?format=json"), pr = d.j && d.j.product; if (!pr || pr.pk == null) { note("urun servisi okunamadi: " + d.s); return null; }
      var iyi = [pr.pk];
      if (it.sz && CFG.store !== "madamecoco") (d.j.variants || []).forEach(function (v) { (v.options || []).forEach(function (o) { if (o.product && szSame(o.label, nz(it.sz))) iyi.push(o.product.pk); }); });
      return iyi.some(function (x) { return b.pk.indexOf(x) >= 0; });
    }));
  }
  /* Ölçüsü adında yazan ürün (Dagi havlusu, 1 Ocak: "80x150"; mağazanın tek varyantı "Turkuaz / ST"): düğmeye basıldı, mağazaya istek gitmedi, hata da yazmadı.
     Ürünün mağazadaki verisinde tek varyant varsa ve adında aynı ölçü yazıyorsa o varyant mağazanın kendi sepet servisiyle bir kez eklenir; birden çoksa dokunulmaz */
  function adOlcusu(t, w) { return (String(t || "").toLocaleUpperCase("tr").replace(/(\d)\s*X\s*(\d)/g, "$1X$2").match(/\d+(?:X\d+)+/g) || []).indexOf(w) >= 0; }
  async function shopifyTek(it, st) {
    if (!window.Shopify || !st.adOlcu || st.adOlcu !== nz(it.sz) || here() !== pathOf(it.u) || st.shTek) return null;
    st.shTek = 1; save();
    var al = async function (u, o) { var r = await fetch(u, Object.assign({ credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } }, o || {})); return { s: r.status, j: await r.json().catch(function () { return null; }) }; };
    try {
      var tk = lastSeg(it.u), d = await al("/products/" + encodeURIComponent(tk) + ".js"), u = d.j, v = u && u.variants;
      if (!v || v.length !== 1 || String(u.handle).toLowerCase() !== tk || !adOlcusu(u.title, st.adOlcu)) { note("tek varyant degil: " + d.s + "," + (v ? v.length : "?")); return null; }
      if (v[0].available === false) return { r: "err", why: "Mağazada stokta kalmamış", soft: true };
      var sepet = async function () { var c = await al("/cart.js"); return c.j && Array.isArray(c.j.items) ? c.j.items.some(function (x) { return x.variant_id === v[0].id || x.id === v[0].id; }) : null; };
      var var0 = await sepet(); if (var0 !== false) return var0 ? { r: "ok" } : null;      // geç eklenmiş olabilir: iki kez eklenmez; sepet okunamadıysa dokunulmaz
      var e = await al("/cart/add.js", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ id: v[0].id, quantity: 1 }] }) });
      note("tek varyant servisle eklendi: " + e.s); return e.s === 200 && await sepet() ? { r: "ok" } : e.s === 422 ? { r: "err", why: "Mağazada stokta kalmamış", soft: true } : null;
    } catch (x) { note("tek varyant okunamadi"); return null; }
  }
  async function stepAdd() {
    while (S.eksikEkle && S.i < CFG.items.length && S.it[S.i].st) S.i++;      // eksik ürün turu: sepette olan ya da baştan eklenemeyen ürüne dönülmez
    var it = CFG.items[S.i], st = S.it[S.i];
    // Seçilen ölçü mağazada ayrı bir ürünün sayfasıydı ve kullanıcıya bırakıldı: o sayfadan (ya da sepetten) dönülüyorsa ürünü kendi eklemiştir, sepette denetlenir; başka bir ölçüye geçtiyse seçim sürer
    if (S.kendinDon && it) {
      S.kendinDon = 0;
      if (st.kendin && (here() === st.kendin || CART_RX.test(here()))) { st.st = "ok?"; st.elle = 1; st.seg = lastSeg(location.origin + st.kendin); note("kullanici ekledi, sepette denetlenecek #" + S.i); S.i++; save(); return ""; }
      S.elle = S.i;
    }
    if (!it) { S.step = "cart"; save(); return ""; }
    var fail = function (why) { st.st = "err"; st.err = why; note("eklenemedi #" + S.i + ": " + why); S.i++; save(); return ""; };
    // Eksik kalan sayfa (beden ya da düğme gelmedi) ürün başına bir kez yenilenir; seçim kullanıcıdaysa yenilenmez
    var yenile = function (ne) { if (st.yeni || S.elle === S.i || CFG.dry || CFG.hold) return false; st.yeni = 1; save(); note(ne + " bulunamadi, sayfa bir kez yenileniyor #" + S.i); location.reload(); return true; };
    if (st.st === "sent") { st.st = "ok?"; note("sayfa yenilendi, sepette denetlenecek #" + S.i); S.i++; save(); return ""; }   // form gönderimiyle ekleyen mağaza
    var same = here() === pathOf(it.u) || adresAyni(here(), lastSeg(it.u)) === 2;
    if (!same && st.went && !CART_RX.test(here()) && here().length > 1) {
      for (var w0 = 0; w0 < 10 && !findAdd(null); w0++) await sleep(400);
      if (findAdd(null)) { same = true; st.yon = 1; note("yonlendirilen urun sayfasi kabul edildi"); }
    }
    st.went = 0;
    // Seçim kullanıcıdaydı ve mağaza onu seçtiği ölçünün kendi sayfasına geçirdi: o sayfadan eklenir. Başka bir sayfadaysa ürüne dönülür ve seçim yeniden istenir (açılışta seçili gelen ölçü eklenmez)
    if (!same && S.elle === S.i) {
      if (!CART_RX.test(here())) for (var w1 = 0; w1 < 10 && !findAdd(null); w1++) await sleep(400);
      if (!CART_RX.test(here()) && findAdd(null) && olcuSayfasi(it, st)) { same = true; note("secilen olcunun sayfasi: " + here()); }
      else if (!CART_RX.test(here()) && findAdd(null)) {
        // Adı ölçüden başka bir şeyde de ayrılıyor ("lastikli çarşaf"): aynı ürün olduğu kanıtlanamaz, uygulama eklemez ve kullanıcıyı döndürüp durmaz
        st.kendin = here(); devamYeri("kendin"); S.step = "done"; save(); note("secilen olcu ayri urun: " + here());
        banner("Bu ölçü mağazada ayrı bir ürün. Almak istersen sepete kendin ekle, sonra Devam et'e bas.", "bad"); post("manual"); return "end";
      }
      else { S.elle = null; st.nav = 0; note("secim baska sayfada, urune donuluyor: " + here()); }
    }
    if (same) { st.seg = lastSeg(location.href); if (here() === pathOf(it.u)) st.yon = 0; }
    if (!same) {
      if (st.nav >= 2) return fail("Ürün sayfası mağazada açılmadı (kaldırılmış olabilir)");
      st.nav++; st.went = 1; save(); post("add");
      var nu = S.i === 0 && st.nav === 1 && it.aff ? it.aff : it.u;               // ilk ürün ortaklık bağlantısıyla açılır
      git(nu, "it");
      if (CFG.hold) { window.__dipbuNext = nu; return "end"; }
      location.assign(nu); return "nav";
    }
    post("add"); hookNet();
    if (document.readyState !== "complete") await sakin(6000);      // sayfa tam bitmeden başlandıysa: kendi istekleri durulsun
    for (var w = 0; w < 20 && !findAdd(null); w++) { await sleep(400); if (w === 3 || w === 9) closeOverlays(); }   // sayfa çizilene kadar bekle
    for (var wm = 0; wm < 12000 && !findAdd(null) && mesgul(); wm += 400) await sleep(400);      // hâlâ yükleniyorsa en çok 12 sn daha
    await sleep(500); closeOverlays();
    // Ölçüye göre dikilen ürün (Taç perde, 29 Aralık: ölçü, pile, kanat, astar ve şart onayı ister; iadesi yok): eklenmez, öteki ürünler sürer
    if (/^(tac|linens)$/.test(CFG.store || "")) { var dk = fold((document.body && (document.body.innerText || document.body.textContent)) || ""); if (/(sana|size) ozel dikil/.test(dk) && /olcu secimi/.test(dk)) return fail("Ölçüne göre dikiliyor; ölçüsünü mağazada kendin seç"); }
    tekYer = null; var tekSoz = function () { return "Mağazada tek beden var: " + tekBeden + ". Uygunsa mağazada seç"; }; tekBeden = ""; var etk = !!it.sz && ETIKET.test(nz(it.sz));
    var tekrar = false, sec = function () { devamYeri("sec"); st.st = ""; st.ad = baslik(); S.step = "done"; save(); note("beden secimi kullanicida #" + S.i); banner(etk ? (tekrar ? "Ölçüye dokunup seç, sonra Devam et'e bas." : "Ölçünü seç") : st.boy ? "Bedenin " + it.sz + ". Boyunu seç." : tekBeden ? "Mağazada tek beden var: " + tekBeden + ". Uygunsa seç, sonra Devam et'e bas." : "Bedenini seç"); try { sessionStorage.removeItem("dipbuDok"); } catch (e) {} var bk = tekYer || bedenCok() || olcuYeri(); var kaydir = function () { try { bk.scrollIntoView({ block: "center" }); } catch (e) {} }; if (bk) { kaydir(); if (tekYer) setTimeout(function () { var r = bk.getBoundingClientRect(); if (r.top < 60 || r.bottom > window.innerHeight - 90) kaydir(); }, 1200); } if (etk) post("olcu"); post("sec"); post("manual"); return "end"; };
    if (CFG.dvm && !it.sz && S.elle !== S.i && bedenCok()) return sec();
    if (etk && st.yenSec && S.elle !== S.i && here() === pathOf(it.u)) {
      var ys = st.yenSec, ye = await gorene(function () { return secilenOlcu(ys); }, 5000); st.yenSec = "";
      if (ye) { clickEl(ye); await sleep(900); S.elle = S.i; try { sessionStorage.setItem("dipbuDok", ys); } catch (e) {} note("kullanicinin olcusu yeniden secildi: " + ys); }
    }
    // Kullanıcı hiçbir ölçüye dokunmadan "Devam et"e bastı: mağazanın hazır seçtiği ölçü eklenmez, yeniden sorulur
    if (etk && CFG.dvm && S.elle === S.i && here() === pathOf(it.u)) { var dok = ""; try { dok = sessionStorage.getItem("dipbuDok"); } catch (e) {} if (!dok) { tekrar = true; note("olcu secilmedi"); return sec(); } st.dok = dok; }
    /* Madame Coco'da her ölçü ve her model ayrı ürün, ayrı sayfadır; sayfadaki ölçü düğmesi başka ürüne geçirir ("KING", King Size Plus sayfasında Plus'sız eşine). Açılan sayfa
       zaten istenen ölçüdür: hiçbir düğmeye basılmaz. Sayfanın adı Dipbu'dakiyle tutmuyorsa ürün sepette ayrıca kanıtlanmalıdır */
    var h1 = function () { return ((document.querySelector("h1") || {}).textContent || "").replace(/\s+/g, " ").trim().slice(0, 120); }, h10 = h1(), kendi = CFG.store === "madamecoco" && S.elle !== S.i;
    st.h1 = h10; if (kendi) { note("olcu bu sayfanin kendisi"); if (h10 && it.n && !adAyni(h10, it.n, it.sz) && !adAyni(it.n, h10, it.sz)) { st.yon = 1; note("sayfanin adi farkli: " + h10.slice(0, 80)); } }
    var p0 = here(), sz = kendi ? { el: null } : S.elle === S.i && (!it.sz || etk || st.boy === "?") ? { el: null } : await pickSize(it.sz, st);
    // Beden düğmeleri "Sepete ekle"den geç çizilebiliyor (Columbia, 28 Aralık: sayfa geldikten 3 sn sonra "bulunamadı" denmişti): beklenir, yine yoksa sayfa bir kez yenilenir
    for (var gec = 0; sz.bul && !etk && gec < 5000; gec += 500) { await sleep(500); if (gec === 1000) closeOverlays(); if (sizeCands(nz(it.sz)).some(function (x) { return x.sc >= 4; }) || (/^\d{2}$/.test(nz(it.sz)) && boylar(nz(it.sz)).boy.length)) { note("beden gec cizildi"); sz = await pickSize(it.sz, st); } }
    if (CFG.kayit && sz.bul && !etk) note("sayfadaki sayilar: " + [].slice.call(document.querySelectorAll("body *")).filter(function (e) { return !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName) && !e.childElementCount && vis(e) && /^\W*\d{2}(\W.{0,8})?$/.test((e.textContent || "").trim()); }).slice(0, 14).map(function (e) { return e.tagName + ":" + e.textContent.trim(); }).join(" | "));
    if (sz.bul && !etk && yenile("beden")) return "nav";
    if (sz.boy) { note("birden cok boy: " + sz.boy.join(",")); st.boy = "?"; if (CFG.dvm) return sec(); return fail("Bu bedenin birden çok boyu var; boyunu mağazada seç"); }
    if (S.elle === S.i) st.secti = 1;                               // bedeni kullanıcı mağazada gördü ve seçti
    if (S.elle === S.i && etk) st.elle = 1;                         // ölçüyü kullanıcı seçti: sepette listemizdeki adla karşılaştırılmaz
    else if (sz.err && etk && !sz.yok) {      // mağaza aynı adlı ölçüyü "stokta yok" diye gösteriyorsa (Taç) ölçü sorulmaz, tükendiği söylenir
      var ol = sayfaOlculeri();
      if (ol ? ol.length > 1 : bedenCok()) { if (CFG.dvm) return sec(); return fail("Bu ürünün birden çok ölçüsü var; ölçüsünü mağazada seç"); }
      if (ol) { st.elle = 2; sz = { el: null, none: true }; note("tek olculu urun"); }
    }
    // Puma bitmiş bedeni listesinden çıkarır (1 Ocak: 40 numarası biten botta yalnız 38 ve 39 yazıyordu): başka bedenler duruyorsa bu beden bitmiştir
    if (sz.bul && CFG.store === "puma" && [].slice.call(document.querySelectorAll("select")).some(function (s) { return !/qty|adet|quantity/i.test(s.name + " " + s.id + " " + s.className) && ctxScore(s).sc >= 4 && [].slice.call(s.options).some(function (o) { return !!o.value && GERCEK.test(nz(o.textContent)); }); })) return fail("Bu beden mağazada stokta kalmamış");
    if (sz.err) return fail(sz.err);
    // Seçim başka bir ürüne/varyanta geçirdiyse (renk/model düğmesi) eklenmez: yanlış ürün sepete girmesin
    await sleep(300); if (etk && sz.el) await gorene(function () { return here() !== p0 || h1() !== h10; }, 2000);
    var baskaAd = function () { var h = h1(); return !!h && !!h10 && h !== h10 && olcusuz(h) !== olcusuz(h10) && !(here() === p0 && yinelenen(h, h10)) && S.elle !== S.i; };      // adres değişmeden ürün değişebilir: başlıkta ölçüden başka söz değiştiyse
    if (baskaAd()) { note("baslik baska urune gecti: " + h1().slice(0, 80)); return fail("Seçim başka bir ürüne geçti; yanlış ürün eklenmesin diye eklenmedi"); }
    if (here() !== p0 && lastSeg(location.href) !== lastSeg(it.u)) { note("sayfa baska urune gecti: " + here()); return fail("Seçim başka bir ürüne geçti; yanlış ürün eklenmesin diye eklenmedi"); }
    st.img = anaGorsel();
    var btn = findAdd(sz.el);
    if (!btn && [].slice.call(document.querySelectorAll("button,a,[role=button],span,p,div,strong")).some(function (e) { return e.childElementCount < 3 && (e.textContent || "").length < 60 && /^(urun )?(tukendi|tukenmistir|stokta yok(tur)?|stokta bulunmamaktadir|(stoga |stok )?gelince haber ver|haber ver|satisa kapali)$/.test(txt(e)) && vis(e) && !e.closest("header,footer,nav") && !ctxCard(e); })) return fail("Mağazada tükenmiş");
    if (!btn) note("dugmeler: " + [].slice.call(document.querySelectorAll("button,[role=button],input[type=submit]")).filter(function (e) { return vis(e) && !e.closest("header,footer,nav"); }).map(function (e) { return txt(e).slice(0, 18); }).filter(Boolean).slice(0, 8).join("/"));
    // Beden seçilmeden "Devam et"e basıldıysa düğmenin yazısı "beden seçin"e dönmüş olabilir (Columbia, 29 Aralık): yeniden sorulur, "bulunamadı" denmez
    if (!btn && S.elle === S.i && CFG.dvm && !it.sz) { await pickOnly(); btn = findAdd(null); if (!btn) { note("beden secilmedi, yeniden soruluyor"); return sec(); } }
    if (!btn && yenile("dugme")) return "nav";
    if (!btn) return fail("Mağaza sayfasında sepete ekle düğmesi bulunamadı");
    if (btn.disabled && !sz.el) { await pickOnly(); if (tekBeden && S.elle !== S.i) return CFG.dvm ? sec() : fail(tekSoz()); btn = findAdd(null) || btn; }
    for (var round = 0; round < 2; round++) {
      var base = fold((document.body && document.body.innerText) || ""), n0 = NET.length;
      st.st = "sent"; save();
      try { btn.scrollIntoView({ block: "center" }); } catch (e) {}
      (btn.querySelector(".pz-button__text") || btn).click(); note("sepete ekle basildi #" + S.i); if (CFG.kayit && !sz.el) note("basilan: " + ogeYazi(btn) + " · form " + (btn.form ? pathOf(btn.form.action) + " " + [].slice.call(btn.form.querySelectorAll("[name=id],input[type=radio]")).map(function (e) { return e.name + (e.checked ? "+" : "") + (e.disabled ? "-" : "") + "=" + e.value; }).join(",").slice(0, 70) : "yok"));
      var r = await waitAdded(n0, base, 8000); if (baskaAd()) { st.yon = 1; note("eklerken baslik degisti: " + h1().slice(0, 80)); }
      if (r.r === "size" && !round) { st.st = ""; var okk = sz.none ? await pickOnly() : false; if (!okk && sz.el) { clickEl(sz.el.querySelector("input,button,a,span") || sz.el); await sleep(600); okk = true; } if (okk) { btn = findAdd(sz.el) || btn; continue; } if (tekBeden && !CFG.dvm) return fail(tekSoz()); return (it.sz && !etk && st.boy !== "?") || !CFG.dvm ? fail("Mağaza beden seçimini kabul etmedi") : sec(); }
      if (r.r === "size" && (!it.sz || etk || st.boy === "?") && CFG.dvm) return sec();
      if (r.r === "size") return fail("Mağaza beden seçimini kabul etmedi");
      if (r.r === "?" && stokYazi()) r = { r: "err", why: "Mağazada stokta kalmamış", soft: true };      // sepette görünürse yine eklenmiş sayılır
      if (r.r === "?" && NET.length === n0 && !PEND.some(function (x) { return Date.now() - x.t < 10000; })) r = await shopifyTek(it, st) || r;
      if (r.r === "err") { st.soft = !!r.soft; return fail(r.why); }
      st.st = r.r === "ok" ? "ok" : "ok?"; note("sonuc #" + S.i + ": " + st.st); if (CFG.kayit) NET.slice(n0).slice(-2).forEach(function (x) { note("magaza yaniti: " + x.s + " " + pathOf(x.u).slice(-60) + " " + x.t.replace(/\s+/g, " ").slice(0, 140)); });
      break;
    }
    S.i++; save(); await sleep(st.st === "ok" ? 150 : 500);      // mağaza eklendiğini söylediyse beklenmez
    return "";
  }

  /* ---------- (1) sepeti boşalt: önceki denemelerden kalan ürün adedi bozmasın ---------- */
  var SIL_TX = /^((alisveris )?sepet(i|imi)? (bosalt|temizle)|(tum(unu)?|hepsini) sil|sil|kaldir|cikar|urunu sil|urunu kaldir|sepetten sil|sepetten cikar|sepetten kaldir|remove|delete|x)$/;
  var SIL_SIG = /remove|delete|trash|basket-?item-?del|cart-?item-?del|(^|[-_ ])sil([-_ ]|$)|kaldir/i;
  var AZALT_SIG = /decrease|azalt|minus|eksilt|qty-?down|quantity-?down|qty-?minus/i;
  var ONAY_TX = /^((evet )?(sepeti |sepetimi )?(bosalt|temizle)|(evet )?(tumunu|hepsini) (sil|kaldir)|evet|sil|evet sil|evet kaldir|kaldir|onayla|tamam|sepetten cikar|sepetten sil|urunu sil|urunu kaldir|yes|ok|remove|delete)$/;
  function silDugmeleri() {
    var l = [].slice.call(document.querySelectorAll("button,a,[role=button],span,i,svg,div")).filter(function (e) {
      if (!vis(e) || e.closest("header,footer,nav,#dipbu-serit") || e.childElementCount > 4) return false;
      var t = txt(e), sig = String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || "") + " " + (e.id || "") + " " + (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("title") || "") + " " + (e.getAttribute("data-testid") || "");
      if (!(SIL_TX.test(t) || ((e.innerText || "").trim().length < 14 && SIL_SIG.test(sig) && !/kupon|coupon|promo|filter|search|ara/i.test(sig)))) return false;
      if (/favori|wishlist|begendi|beğendi/i.test(sig + " " + t) && !/sepet|basket|cart/i.test(sig + " " + t)) return false;
      if (!SIL_TX.test(t) && /favori|favou?rite|wishlist|heart|kalp/i.test(sig + " " + String(e.innerHTML || "").slice(0, 600))) return false;      // "favorilere taşı" simgesi üye girişine götürür · yalnız sepetteki ürün silinir, favori listesine dokunulmaz
      // ürün satırının içinde olmalı: aynı kutuda bir ürün görseli ve fiyat
      for (var p = e.parentElement, d = 0; p && d < 7; p = p.parentElement, d++) { if (p.querySelector("img") && /(tl|₺)/i.test(p.innerText || "")) return true; }
      return false;
    });
    // Silme düğmesi yoksa adet azaltma (adet 1 iken satırı kaldırır; mağaza onay sorarsa onaylanır)
    if (!l.length) l = [].slice.call(document.querySelectorAll("button,[role=button],a")).filter(function (e) {
      if (!vis(e) || e.disabled || e.closest("header,footer,nav,#dipbu-serit")) return false;
      var sig = String(e.className || "") + " " + (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("data-test-id") || "") + " " + (e.getAttribute("data-testid") || "") + " " + (e.getAttribute("title") || "");
      return AZALT_SIG.test(sig) || /^[-−–]$/.test((e.textContent || "").trim());
    });
    // tıklanacak öğe: en yakın düğme/bağlantı; iç içe eşleşmelerde en dıştaki kalsın
    l = l.map(function (e) { return e.closest("button,a,[role=button]") || e.querySelector("button,a,[role=button]") || e; })      // yazılı kutunun içindeki asıl düğme
      .filter(function (e, i, arr) { return arr.indexOf(e) === i; });
    // pencere/çekmece kapatma düğmeleri silme sayılmaz ("Close panel", "Kapat")
    l = l.filter(function (e) { var w = (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("title") || ""); return !/close|kapat|dismiss|panel/i.test(w) || /sil|remove|delete|kaldir/i.test(w); });
    l = l.filter(function (e) { return !l.some(function (o) { return o !== e && o.contains(e); }); });
    if (S.silKotu) l = l.filter(function (e) { return S.silKotu.indexOf(ogeYazi(asil(e)) + txt(e)) < 0; });      // daha önce işe yaramamış ya da başka sayfaya götürmüş düğme
    // önce gerçekten tıklanabilir olan: üstü başka öğeyle kapalı olmayan (kaydırınca açılan gizli "sil" alanları sonra)
    var acik = function (e) { var r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (y < 0 || y > innerHeight) return 1; var h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h) || h.contains(e)) ? 1 : 0; };
    var acikl = function (e) { return /sil|remove|delete|kaldir|kaldır/i.test((e.getAttribute("aria-label") || "") + " " + (e.getAttribute("title") || "") + " " + txt(e)) ? 1 : 0; };
    return l.map(function (e, i) { return { e: e, s: acik(e) * 2 + acikl(e), i: i }; }).sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (o) { return o.e; });
  }
  function tikla(e) { if (typeof e.click === "function") e.click(); else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })); }
  // Mağazanın güvenlik doğrulaması (Cloudflare, reCAPTCHA, hCaptcha). Aşılmaya çalışılmaz: sayfa yenilenmez, kutuya dokunulmaz, kullanıcıya bırakılır
  // Sayfanın yerine gelen doğrulama ekranı (Cloudflare "Just a moment..."); ürün sayfasındaki küçük doğrulama kutuları sayılmaz
  function guvenlikSayfa() {
    var b = fold((document.body && (document.body.innerText || document.body.textContent)) || "").trim();
    return /^(just a moment|bir dakika lutfen|attention required)/.test(fold(document.title || "").trim()) ||
      b.length < 1500 && /connection needs to be verified|baglantinizin dogrulanmasi gerek|verify(ing)? (that )?you are (a )?human|insan oldugunuzu (dogrula|onayla)/.test(b);
  }
  function guvenlikVar() {
    if (guvenlikSayfa()) return true;
    var b = fold((document.body && document.body.innerText) || "").slice(0, 20000);
    return /guvenlik dogrulamasi (tamamlanamadi|basarisiz)|robot olmadiginizi dogrulayin|dogrulamayi tamamlayin/.test(b) ||
      b.length < 1500 && /(performing )?security verification|verify(ing)? (that )?you are (a )?human|not a bot|checking your browser|insan oldugunuzu (dogrula|onayla)/.test(b) ||
      [].slice.call(document.querySelectorAll('iframe[src*="challenges.cloudflare"],iframe[src*="recaptcha/api2/bframe"],iframe[src*="recaptcha/enterprise/bframe"],iframe[src*="hcaptcha"]')).some(vis);
  }
  function guvenlikDur(yer) {
    devamYeri(yer); S.step = "done"; save(); note("durdu: guvenlik dogrulamasi " + here());
    banner("Mağaza güvenlik doğrulaması istiyor. Tamamla, sonra Devam et'e bas."); post("stuck"); post("manual"); return "end";
  }
  // Mağazanın sunucusu yanıt vermiyor (Kütahya Porselen, 30 Aralık: Cloudflare 522): sepet ya da ürün aranmaz. Sayfa bir kez yeniden açılır, yine öyleyse beklenmeden söylenir
  function hataSayfa() {
    var b = fold((document.body && (document.body.innerText || document.body.textContent)) || "").trim(), t = fold(document.title || "").trim();
    return b.length < 2500 && !findAdd(null) && /(^| )5\d\d (connection timed out|web server is down|origin is unreachable|a timeout occurred|bad gateway|gateway time ?out|service (temporarily )?unavailable|internal server error|web server is returning)|(^| )error( code)? 5[02]\d( |$)|^(service (temporarily )?unavailable|bad gateway|gateway time ?out|internal server error)$/.test(t + " | " + b.slice(0, 600));
  }
  function hataDur(yer) {
    devamYeri(yer); S.step = "done"; save(); note("durdu: magaza sayfasi acilmadi " + here());
    banner("Mağazanın sayfası açılmadı. " + (CFG.dvm ? "Biraz bekleyip Devam et'e bas." : "Kapatıp yeniden dene."), "bad"); post("stuck"); post("manual"); return "end";
  }
  /* Başlatılan geçiş yolda iptal olabilir (Hatemoğlu: çerez seçimi sayfayı yeniler, /sepet'e geçiş düşer). Aynı sayfaya geri gelindiyse o adres
     denenmiş sayılmaz: sayaç geri alınır, aynı adrese yeniden gidilir. Art arda en çok 3 kez; sonra deneme sayılır */
  function git(u, tur) { S.git = { u: pathOf(u), k: here(), t: tur }; save(); }
  function iptalBak() {
    var g = S.git; if (!g) return; S.git = null;
    if (here() !== g.k || g.u === here()) { S.iptal = 0; save(); return; }
    S.iptal = (S.iptal || 0) + 1;
    if (S.iptal <= 3) { if (g.t === "it") { var x = S.it[S.i]; if (x) { x.nav = Math.max(0, x.nav - 1); x.went = 0; } } else S[g.t] = Math.max(0, S[g.t] - 1); note("gecis iptal olmus, yeniden: " + g.u); }
    else S.iptal = 0;
    save();
  }
  async function stepBos() {
    post("add");
    if (CFG.dry) { S.step = "add"; save(); return ""; }
    // Shopify: sepet servisi kesin ve hızlı
    if (window.Shopify) {
      try {
        await fetch("/cart/clear.js", { method: "POST", credentials: "same-origin", headers: { Accept: "application/json" } });
        var c = await (await fetch("/cart.js", { credentials: "same-origin", headers: { Accept: "application/json" } })).json();
        if (c && c.item_count === 0) { S.step = "add"; S.bosVar = "shopify"; save(); note("sepet bosaltildi (shopify)"); return ""; }
      } catch (e) {}
    }
    var kotu = function () { if (!S.silSon) return; S.silKotu = (S.silKotu || []).concat(S.silSon).slice(-6); S.silSon = ""; };
    // Akinon: önce mağazanın kendi sepet servisi (uygulamanın servis yoluyla aynı istekler); boşaldığı yeniden okunarak görülür, olmazsa sayfadaki düğmeler
    if (AKINON && !S.akiBos) {
      S.akiBos = 1; save(); var ab = await akiSepet();
      if (ab) {
        for (var ai = 0; ai < ab.pk.length; ai++) {
          var hd = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest", "Content-Type": "application/json" }, tc = (document.cookie.match(/(?:^|; )csrftoken=([^;]*)/) || [])[1]; if (tc) hd["X-CSRFToken"] = tc;
          var ay = await akiOku(ab.y + "/baskets/basket/" + (ab.y ? "?options=" + encodeURIComponent(JSON.stringify({ contentType: "application/json" })) : ""), { method: "PUT", headers: hd, body: JSON.stringify({ product: ab.pk[ai], quantity: 0, attributes: {} }) }); note("servis silme yaniti: " + ay.s + (ay.j && !ay.j.basket ? " " + JSON.stringify(ay.j).slice(0, 100) : "") + (tc ? "" : " (csrf yok)"));
        }
        // Silme yanıtı sepeti de verir (kalan satırlar); vermiyorsa yeniden okunur
        var kl = ay && ay.j && ay.j.basket && ay.j.basket.basketitem_set, as = !ab.pk.length ? ab : Array.isArray(kl) && !kl.length ? { pk: [] } : await akiSepet();
        if (as && !as.pk.length) { S.step = "add"; save(); note("sepet bos (servis, " + ab.pk.length + " silme)"); return ""; }
        note("servis sepeti bosaltamadi: kalan " + (as ? as.pk.length : "?") + (ay && ay.j ? ", yanit " + Object.keys(ay.j).join(",").slice(0, 80) : ""));
      }
    }
    var lost = /sayfa bulunamad|404|aradiginiz sayfa/.test(fold(document.title + " " + ((document.querySelector("h1") || {}).textContent || "")));
    if (!CART_RX.test(here()) || lost) {
      if (S.silSon) { note("sil dugmesi baska sayfaya goturdu: " + here()); kotu(); save(); }
      if (S.bnav >= 7) return bosDur("Mağazanın sepet sayfası bulunamadı");
      var u = cartUrl(S.bnav); S.bnav++; save(); note("bosaltmak icin sepete: " + u); git(u, "bnav");
      if (CFG.hold) { window.__dipbuNext = u; return "end"; }
      location.assign(u); return "nav";
    }
    // Boş sepet sayfasını kendisi sürekli yenileyen mağaza (Sporthink, ~1 sn'de bir): beklemeye fırsat kalmaz. Sayfa üçüncü kez açılıp
    // yine "sepetiniz boş" diyorsa sepet boştur; boş demeden yenilenmeyi sürdürürse durulur
    S.bsay = (S.bsay || 0) + 1; save();
    if (S.bsay >= 3 && EMPTY.test(fold((document.body && document.body.innerText) || "")) && !silDugmeleri().length) { S.step = "add"; save(); note("sepet bos (sayfa yenilenip duruyor)"); return ""; }
    if (S.bsay > 15) return bosDur("Mağazanın sepet sayfası sürekli yenileniyor");
    // Silme düğmeleri göründüyse sayfanın arkadaki istekleri beklenmez; "sepetiniz boş" yazısına ise yalnızca sayfa durulunca güvenilir
    // (içerik gelmeden önce de yazabiliyor)
    for (var b0 = 0; b0 < 20 && !silDugmeleri().length; b0++) { if (await sakin(800)) break; }
    await sleep(600);
    // Colin's (28 Aralık): satırdaki "Sil" ve ardından gelen "Emin misin" penceresi onaylandığı hâlde ürün sepette kalıyordu, sürücü hiç ürün ekleyemeden
    // duruyordu. Sepet formunun kendi silme kutuları (removefromcart) varsa hepsi işaretlenip form bir kez gönderilir; olmazsa aşağıdaki düğmeler
    var fk = [].slice.call(document.querySelectorAll('input[type=checkbox][name="removefromcart"]')), fg = fk[0] && fk[0].form && fk[0].form.querySelector('[type=submit][name="updatecart"]');
    if (fg && !S.formBos) {
      S.formBos = 1; save(); fk.forEach(function (x) { x.checked = true; }); note("sepet formuyla silme: " + fk.length + " satir"); fg.click();
      for (var f0 = 0; f0 < 40 && document.querySelector('input[type=checkbox][name="removefromcart"]'); f0++) await sleep(300);
      await sakin(5000);
    }
    var bosuna = 0, silN = 0;
    for (var k = 0; k < 12; k++) {
      var body = fold((document.body && document.body.innerText) || "");
      if (guvenlikVar()) return guvenlikDur("bos");
      if (EMPTY.test(body)) {
        // "Sepetiniz boş" yazarken silinebilen satır da görünüyorsa (geç çizilen sayfa, mini sepet yazısı) kesin değildir: adet sonda okunamazsa ödemeye geçilmez
        if (silDugmeleri().length) { await sleep(1000); await sakin(5000); if (!EMPTY.test(fold((document.body && document.body.innerText) || ""))) continue; if (silDugmeleri().length) { S.bosSon = 1; note("bos yaziyor ama satir da var, adet sonra denetlenecek"); } }
        S.step = "add"; save(); note("sepet bos" + (silN ? " (" + silN + " silme)" : "")); return "";
      }
      var l = silDugmeleri();
      if (!l.length) { await sleep(1000); if (k > 5) break; continue; }
      if (++S.bdeneme > 25) break; save();
      try { l[0].scrollIntoView({ block: "center" }); } catch (e) {}
      l[0] = asil(l[0]); S.silSon = ogeYazi(l[0]) + txt(l[0]); save();
      // Mağazanın "emin misin" sorusu (tarayıcı penceresi) yalnız bu basış için onaylanır: sepetin boşaltılması isteniyor
      var wc = window.confirm; try { window.confirm = function () { note("silme sorusu onaylandi"); return true; }; } catch (e) {}
      tikla(l[0]); silN++; note("sil dugmesine basildi (" + txt(l[0]).slice(0, 20) + ") [" + ogeYazi(l[0]) + "]");
      // silme onayı soran pencere (en çok 0,9 sn beklenir; silinen satır sayfadan kalktıysa beklenmez)
      await sleep(200);
      var sd = l[0], onayBul = function () { return [].slice.call(document.querySelectorAll("[role=dialog] button,[role=dialog] a,[role=dialog] pz-button,pz-modal button,pz-modal pz-button,dialog button,[class*=modal] a,[class*=modal] pz-button,[class*=popup] a,[aria-modal=true] button,[class*=modal] button,[class*=Modal] button,[class*=popup] button,[class*=Popup] button,[class*=confirm] button,.swal2-confirm")).filter(function (b) { return vis(b) && ONAY_TX.test(txt(b)); })[0] || asil([].slice.call(document.querySelectorAll("button,a,pz-button,div,span")).filter(function (b) { return (b.textContent || "").length < 40 && /^evet .{0,24}(sil|bosalt|kaldir|temizle)$/.test(txt(b)) && vis(b) && !panelde(b); })[0]); };
      var on = await gorene(function () { return onayBul() || (sd.isConnected ? null : "gitti"); }, /bosalt|temizle|tumunu|hepsini/.test(txt(sd)) ? 2500 : 700); try { window.confirm = wc; } catch (e) {} if (on === "gitti") on = onayBul();
      if (on) { on.click(); note("silme onaylandi"); await sleep(600); }
      else if (sd.isConnected && !on) { var pn = [].slice.call(document.querySelectorAll("[role=dialog],[aria-modal=true],pz-modal,dialog,[class*=modal],[class*=popup]")).filter(function (x) { return vis(x) && !panelde(x) && (x.innerText || "").trim().length > 3; })[0]; if (pn) note("acik pencere: " + fold(pn.innerText).slice(0, 90)); }
      await sakin(15000);
      // Düğme basılıyor ama sepette hiçbir şey değişmiyor (Puma, 24 Aralık: mağazanın betiği yüklenmemiş, 12 basış boşa gitti): sayfa bir kez yeniden açılır
      // Sayfayı baştan açarak silen mağazada yeni sayfa geç gelebilir: hemen yeniden basmak giden isteği keser, önce değişmesi beklenir
      var ayni = function () { return fold((document.body && document.body.innerText) || "") === body && silDugmeleri().length >= l.length; };
      for (var g0 = 0; on && g0 < 16 && ayni(); g0++) await sleep(300);
      if (ayni()) { if (++bosuna >= 3) { kotu(); if (!S.silYen) { S.silYen = 1; save(); note("silme ise yaramadi, sepet yeniden aciliyor"); location.assign(location.href.split("#")[0]); return "nav"; } break; } }
      else { bosuna = 0; S.silSon = ""; }
    }
    S.silSon = ""; save();
    // Linens: hiç ürün eklenmemiş yeni ziyarette sepet sayfası dönen simgede kalıyor (ne ürün ne "boş" yazısı). Ürün eklenir; önceden kalan ürün
    // varsa sepet denetiminde adet tutmaz. Adet okunamazsa da ödemeye geçilmez (bosSon)
    if (CFG.store === "linens" && !silDugmeleri().length) { S.bosSon = 1; S.step = "add"; save(); note("sepet cizilmedi, adet sonra denetlenecek"); return ""; }
    // Ne ürün ne "boş" yazısı: içerik gelmemiş olabilir (JeansLab yavaşken): sayfa bir kez daha açılır
    if (S.silKotu && !silDugmeleri().length && !EMPTY.test(fold((document.body && document.body.innerText) || ""))) return bosDur("Mağazanın sepetinde önceden kalan ürünler var ve boşaltılamadı");
    if (!silDugmeleri().length && !S.byen) { S.byen = 1; save(); note("sepet okunamadi, yeniden aciliyor"); location.assign(location.href.split("#")[0]); return "nav"; }
    return bosDur(silDugmeleri().length ? "Mağazanın sepetinde önceden kalan ürünler var ve boşaltılamadı" : "Mağazanın sepeti okunamadı");
  }
  function bosDur(neden) {
    devamYeri("bos"); S.step = "done"; save(); note("bosaltma durdu: " + neden);
    var bek = /okunamadı|yüklenmedi/.test(neden);
    banner(neden + ". " + (bek ? (CFG.dvm ? "Biraz bekleyip Devam et'e bas." : "Kapatıp yeniden dene.") : CFG.dvm ? "Sepeti boşalt, sonra Devam et'e bas." : "Sepeti boşaltıp yeniden dene."), "bad");
    post("stuck"); post("manual"); return "end";
  }

  /* Hiçbir ürün eklenemedi, mağazanın sepeti boş: kullanıcı boş sepette bırakılmaz, seçimini bekleyen (ölçü, boy, tek beden; Linens alez, 30 Aralık) ürünün sayfası
     açılır. Tükenen ürün için açılmaz. Seçimi ve eklemeyi kullanıcı yapar, sürücü orada hiçbir düğmeye basmaz */
  function bosBitir(bosMu) {
    var j = -1, SEC = /mağazada (kendin )?seç/i; S.it.forEach(function (x, n) { if (j < 0 && SEC.test(x.err || "")) j = n; });
    if (!bosMu || j < 0 || S.urunde != null || CFG.dry) { S.step = "done"; save(); report(true); post("bos"); post("manual"); return "end"; }
    var u = CFG.items[j].u; report(false); S.urunde = j; S.step = "urunde"; save(); note("secim gereken urunun sayfasi aciliyor #" + j); git(u, "cnav");
    if (CFG.hold) { window.__dipbuNext = u; return "end"; }
    location.assign(u); return "nav";
  }
  async function stepUrunde() {
    for (var w = 0; w < 20 && !findAdd(null); w++) { await sleep(400); if (w === 3) closeOverlays(); }
    var e = S.it[S.urunde].err || "", yer = bedenCok() || olcuYeri() || findAdd(null);
    S.step = "done"; save(); if (yer) try { yer.scrollIntoView({ block: "center" }); } catch (x) {}
    banner(e.replace(/;? ?(ölçüsünü|boyunu)? ?mağazada (kendin )?seç\.?$/i, "").replace(/\. Uygunsa$/, "") + ".\nBuradan seçip sepete ekle.", "bad");
    note("urun sayfasinda kullaniciya birakildi #" + S.urunde); post("stuck"); post("manual"); return "end";
  }

  /* ---------- sepet sayfası: denetle, ödemeye geç ---------- */
  var CART_RX = /(^|\/)(sepet(im)?|cart|basket|baskets\/basket|shopping-?cart|alisveris-?sepeti(m)?|bag|checkout\/cart)(\/index)?(\.html|\.aspx)?$/;
  var EMPTY = /sepet(iniz|in)(de)? (su an(da)? |henuz |hic |simdilik )*(bos|urun (bulunm|yok|eklenmem))|alisveris sepetiniz bos|your (cart|bag|basket) is( currently)? empty|sepetin bos/;
  var TOPAY = /^(alisverisi tamamla|alisverisi onayla|siparisi tamamla|sepeti onayla|odemeye gec|odeme adimina gec|odemeye ilerle|guvenli odeme|alisverisi bitir|sepeti tamamla|satin almaya devam et|devam et|devam|checkout|proceed to checkout|alisverisi tamamla \d.*|sonraki adim|siparise devam( et)?|sepeti onayla ve devam et|odeme sayfasina git|siparisi tamamlamak icin devam et)$/;
  var SATIN = /^(\d[\d ]* tl )?satin al$/;      // Slazenger: "899,80 TL - SATIN AL" (fold noktalama işaretlerini boşluğa çevirir)
  var NEVER = /(odemeyi tamamla|odeme yap|hemen al|onayla ve ode|kart ile ode|3d secure|siparisi onayla|siparis ver|satin al$|simdi ode|simdi satin al|odemeyi onayla|siparisi gonder|complete order|pay now|place order)/;
  function cartUrl(n) {
    var l = [].slice.call(document.querySelectorAll("a[href]")).filter(function (a) { try { var u = new URL(a.href); return u.host === location.host && CART_RX.test(pathOf(a.href)); } catch (e) { return false; } });
    var cand = [];
    if (ORTAK) cand.push(CFG.cart);
    if (l.length) cand.push(l[0].href);
    if (CFG.cart && !ORTAK) cand.push(new URL(CFG.cart, location.origin).href);
    ["/sepet", "/cart", "/basket", "/sepetim", "/checkout/cart/", "/baskets/basket/"].forEach(function (p) { if (cand.indexOf(location.origin + p) < 0) cand.push(location.origin + p); });
    return cand[Math.min(n == null ? S.cnav : n, cand.length - 1)];
  }
  function soluk(e) { for (var p = e && e.parentElement; p && p !== document.body; p = p.parentElement) { var c = getComputedStyle(p); if (parseFloat(c.opacity) < 0.9 || c.pointerEvents === "none" || p.inert || p.getAttribute("aria-disabled") === "true") return true; } return false; }
  function otpKutu(e) { return e.closest("[role=dialog],[aria-modal=true],.modal,[class*=modal],[class*=popup],[class*=Popup]") || e.form || e.closest("form"); }
  function otpForm(f) { return !!(f && f.querySelector('input[name*="otp" i],input[id*="otp" i],[id*="resendotp" i],input[autocomplete="one-time-code"],input[name*="dogrulama" i],input[name*="verification" i]')); }
  // Kart kutuları kapalı bir "Kredi kartı" başlığının altında (GAP): başlık ve etkin "Siparişi tamamla" birlikte görünüyorsa ödeme adımıdır.
  // Adres adımında "Siparişi tamamla" kapalıdır ve bu başlık yoktur
  function kartBasligi() {
    if (CART_RX.test(here())) return null;
    var l = [].slice.call(document.querySelectorAll("button,[role=button],pz-button")).filter(function (b) { return vis(b) && !panelde(b) && !b.disabled && !soluk(b) && !b.closest("header,footer,nav"); });
    if (!l.some(function (b) { return /^siparisi (tamamla|onayla)$/.test(txt(b)); })) return null;
    return l.filter(function (b) { return /^(kredi karti|kredi banka karti|banka kredi karti)$/.test(txt(b)); })[0] || null;
  }
  function kartKutusu() { return [].slice.call(document.querySelectorAll('input[autocomplete="cc-number"],input[name*="cardnumber" i],input[name*="card_number" i],input[name*="card-number" i],input[id*="cardnumber" i],iframe[src*="iyzi"],iframe[src*="craftgate"],iframe[src*="paytr"],iframe[src*="shopifycs"],iframe[name*="card-fields"]')).some(function (e) { return vis(e) && !panelde(e) && !soluk(e); }); }
  function payReady() {
    var l = [].slice.call(document.querySelectorAll('input[autocomplete="cc-number"],input[name*="cardnumber" i],input[name*="ccnumber" i],input[name*="cc_number" i],input[name*="card_number" i],input[name*="card-number" i],input[name*="cardno" i],input[name*="kartno" i],input[name*="kart_no" i],input[name*="kartnumara" i],input[id*="cardnumber" i],input[id*="card-number" i],input[id*="kartno" i],input[placeholder*="kart num" i],[data-name="card-number"],iframe[src*="iyzi"],iframe[src*="masterpass"],iframe[src*="craftgate"],iframe[src*="paytr"],iframe[src*="shopifycs"],iframe[name*="card-fields"],iframe[title*="kart num" i]'));
    // Giriş sayfası hiçbir koşulda "kart adımı" sayılmaz
    if (/giris|login|signin|sign-in|uye-?ol|register|kayit/.test(here())) return false;
    // Tek sayfalık ödemede kart bölümü adres onaylanana kadar soluk/kilitli durur (Konyalı Saat): o zaman henüz kart adımı değildir
    if (l.some(function (e) { return vis(e) && !soluk(e); })) return true;            // kart numarası kutusu göründüyse kart adımıdır (sayfada ayrıca üye girişi kutusu olsa da)
    if (l.some(vis)) return false;
    if (kartBasligi()) return true;
    if ([].slice.call(document.querySelectorAll("input[type=password]")).some(vis)) return false;
    // Kart alanı mağazanın kendi sayfasında yoksa (ödeme yönlendirmeyle): ödeme başlığı + son düğme ("Şimdi öde", "Siparişi tamamla") görünüyorsa kart adımıdır
    if (!CART_RX.test(here()) && !findBtn(document, GUEST)) {
      var bas = [].slice.call(document.querySelectorAll("h1,h2,h3,h4,legend")).some(function (h) { return vis(h) && /^odeme$|odeme yontemi|odeme secenek|odeme bilgi|kredi|banka karti|kart ile ode|kapida odeme/.test(txt(h)); });
      var son = bas && [].slice.call(document.querySelectorAll("button,input[type=submit],a,[role=button],pz-button")).some(function (b) { if (!vis(b) || b.closest("header,footer,nav")) return false; var t = txt(b); return t.length < 60 && /^(simdi ode|odemeyi tamamla|siparisi tamamla|siparisi onayla|odeme yap|guvenli odeme yap|siparis ver)\b/.test(t); });
      if (son) return true;
    }
    var b = fold((document.body && document.body.innerText) || "");
    return /kart numarasi/.test(b) && /son kullanma|cvv|cvc|guvenlik kodu/.test(b);
  }
  // "Üye olmadan satın al" sipariş vermez, misafir girişine götürür: yalnızca misafir aramasında yasak listesinden muaf
  function findBtn(root, rx) {
    // Üye girişi formundaki (şifre kutulu) düğmelere basılmaz: e-postaya giriş kodu gönderebilir
    var l = [].slice.call((root || document).querySelectorAll("button,a,pz-button,[role=button],input[type=submit],input[type=button]")).filter(function (b) { var f = b.closest("form"); return vis(b) && !panelde(b) && (rx === GUEST || !(f && [].slice.call(f.querySelectorAll("input[type=password]")).some(vis))); }), hit = null, kap = null;
    l.forEach(function (b) { var t = txt(b); if (!hit && t && t.length < 60 && (!NEVER.test(t) || (rx === GUEST && GUEST.test(t)) || rx === SATIN) && rx.test(t) && b.id !== "dipbu-serit") { if (!b.disabled) hit = b; else kap = kap || b; } }); hit = hit || kap;      // kapalı düğme ancak başkası yoksa
    // Düğme etiketi kullanmayan tıklanır kutu ("Lütfen adres ekleyiniz" gibi): imleci kendisi tanımlayan, kısa yazılı div/span
    if (!hit) [].slice.call((root || document).querySelectorAll("div,span,li,p")).forEach(function (d) {
      if (hit || !vis(d) || d.childElementCount > 3 || d.closest("header,footer,nav,#dipbu-serit")) return;
      var t = txt(d); if (!t || t.length >= 60 || NEVER.test(t) || !rx.test(t)) return;
      if (getComputedStyle(d).cursor !== "pointer" || (d.parentElement && getComputedStyle(d.parentElement).cursor === "pointer")) return;
      hit = d;
    });
    return hit;
  }
  // Sepet sayfasında ödeme adımına götüren düğme; "Satın Al" yalnızca ödeme adresine giden bir bağlantıysa kabul edilir
  function toPayBtn() {
    // Sepet sayfasındaki "Satın Al" düğmesi ödeme adımına geçirir (kart bilgisi girilmeden sipariş oluşmaz); kart alanı görünürken asla
    return findBtn(document, TOPAY) || (CART_RX.test(here()) ? findBtn(document, /^(odeme|odemeye git)$/) || (!payReady() ? findBtn(document, SATIN) : null) : null) || [].slice.call(document.querySelectorAll("a[href]")).filter(function (x) {
      if (!vis(x) || x.closest("header,footer,nav")) return false;
      try { var u = new URL(x.href); return u.host === location.host && /^(satin al|siparisi tamamla|odeme|alisverisi tamamla)$/.test(txt(x)) && /order|checkout|odeme|siparis|payment|login|giris|uyelik|address|adres/.test(u.pathname.toLowerCase()); } catch (e) { return false; }
    })[0] || null;
  }
  // Sepeti mağazanın servisi kurduysa: sepete girmeyen ürünler (data/campaigns.js yazar). Ödeme ekranında adıyla söylenir, eksik ürünle sessizce ödemeye geçilmez
  function eksikSoz() {
    if (CFG.basla !== "pay") return ""; var l = null; try { l = JSON.parse(sessionStorage.getItem("dipbuEksik") || "null"); } catch (e) {} if (!l || !l.length) return "";
    note("eksik urun yazildi: " + l.length);
    return "Sepette " + l.length + " ürün eksik.\n" + l.slice(0, 3).map(function (x) { return String(x.n || "Ürün").slice(0, 46) + (x.sz ? " (" + x.sz + ")" : "") + ": " + (x.err || "eklenemedi"); }).join("\n");
  }
  // Dipbu'daki ürün adında aynı beden birebir yazıyorsa ("Bornoz Seti L/XL Camel", Taç) kullanıcı onu görmüştür, sorulmaz. Tek harf ("M") ad içinde başka anlama gelebilir, sayılmaz
  function addaBeden(ad, b) { var w = nz(b); return w.length > 1 && String(ad || "").toLocaleUpperCase("tr").split(/[\s,;()]+/).some(function (x) { return nz(x) === w; }); }
  // Hızlı sepetin (data/campaigns.js) bıraktığı kısa yazı: tutar farkı ya da Dipbu'da bedeni yazmayan ürünün mağazadaki tek bedeni
  function hizliSoz(k) { if (CFG.basla !== "pay") return ""; try { return String(sessionStorage.getItem(k) || "").slice(0, 200); } catch (e) { return ""; } }
  // Kart adımında yazılır: mağazanın sepetinde okunan tutar Dipbu'dakinden (CFG.dm; CFG.ind: beklenen sepet indirimi) farklıysa. Kural app.js SEPET_FARK
  // ile aynıdır. Tutar okunamadıysa ya da uygulama tutarı vermiyorsa, ölçüyü kullanıcının seçtiği üründe yalnızca kontrol etmesi istenir
  function tutarFarki() {
    var m = +S.tutar || 0, d = +CFG.dm || 0, y = function (v) { return v.toLocaleString("tr-TR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " TL"; };
    if (!(m > 0) || !(d > 0)) return S.it.some(function (x) { return x.elle === 1; }) ? "Fiyat ölçüye göre değişebilir. Ödemeden önce tutarı kontrol et." : "";
    if (Math.abs(m - d) < Math.max(1, d * 0.005)) return "";
    return CFG.ind > 0 && Math.abs(d - m - CFG.ind) < 1 ? "Mağaza sepette " + y(CFG.ind) + " indirim yaptı" : "Mağaza tutarı " + y(m) + ", Dipbu'da " + y(d);
  }
  function report(final) {
    var its = CFG.items.map(function (it, i) { var s = S.it[i]; return { u: pathOf(it.u), sz: it.sz || "", ok: s.st === "var" || s.st === "ok", sure: s.st === "var", err: s.st === "err" ? s.err : s.st === "ok?" ? "Eklendiği doğrulanamadı; mağazanın sepetine bak" : "" }; });
    var ok = its.filter(function (x) { return x.ok; }).length, bad = CFG.items.filter(function (it, i) { return S.it[i].st === "err" || S.it[i].st === "ok?"; });
    post("res:" + JSON.stringify({ drv: 1, items: its, count: ok, total: S.tutar || null }));
    if (bad.length || final) banner((ok ? CFG.items.length + " üründen " + ok + " tanesi sepette." : "Ürünler mağazanın sepetine eklenemedi.") + bad.map(function (it) { return "\nEklenemedi: " + String(it.n || "").slice(0, 46) + (it.sz ? " (" + it.sz + ")" : "") + " — " + (S.it[CFG.items.indexOf(it)].err || "eklendiği doğrulanamadı"); }).join("") + (bad.length && !ok ? "\nKapat'a basıp Dipbu'da başka beden ya da ürün seçebilirsin." : ""), ok ? "" : "bad");
    return ok;
  }
  // Mağazanın sepetinde bu ürünün satırında yazan beden(ler). Okunamıyorsa boş döner
  // "Çift Kişilik XL", "50 x 85 x 3": ölçünün devamı varsa istenen ölçü değildir, okunmamış sayılır
  function olcuSurer(want, son) { son = String(son || ""); return /(KIŞILIK|KING|QUEEN)$/.test(want) ? !!son && !/^(adet|renk|fiyat|\d)/i.test(son) : /^\d.*X\d/.test(want) && /^[x*×+]/i.test(son); }
  function bedenOku(t, want, boy) {
    var o = [], m, brx = new RegExp("^(\\d{2}|(?:\\d?X{0,4}[SL]|M)(?=\\s*-))\\s*[-\\/ ]\\s*" + (boy === "?" || /^\d/.test(boy || "") ? "(\\d{2}|" + BOY.slice(1) : BOY) + "(?=$|[\\s)])", "i"), rx = /(?:^|[\s|,;(])(?:beden|numara|ölçü|size|ebat|boyut)\s*[:：]?\s*([^\n|,;]{1,18})/gi;
    t = String(t || "").replace(/(king|queen)[^\S\n]+size(?![a-z])/gi, "$1");      // "King Size" altındaki fiyat ("607,49 TL") beden sanılmasın
    while ((m = rx.exec(t))) {
      var v = m[1].trim(), par = v.split(/\s+/), tam = "", bm = boy && v.match(brx);
      if (bm) { var by = bm[1] + "-" + bm[2].toUpperCase(); if (o.indexOf(by) < 0) o.push(by); continue; }
      // "S REG" gibi iki parçalı beden: istenen beden satırın başında birebir yazıyorsa o okunur ("S" istenip "S REG" yazıyorsa aynı sayılmaz)
      for (var n = 1; n <= par.length; n++) if (nz(par.slice(0, n).join(" ")) === want && !/^(reg|regular|petite|tall|long|short|kisa|uzun|normal)$/.test(fold(par[n] || "")) && !olcuSurer(want, par[n])) tam = par.slice(0, n).join(" ");
      if (tam) { if (o.indexOf(tam) < 0) o.push(tam); continue; }
      var k = v.match(/^(\d+(?:[.\/-]\d+)?\s*(?:YAŞ|YAS|AY)(?![a-zçğıöşü])|\d+(?:[.\/xX-]\d+)*(?:\s*CM)?|(?:\d?X{0,4}[SL]|M)(?:\/(?:\d?X{0,4}[SL]|M))?)(?=$|[\s)])/i);
      if (!k) continue;
      var ek = v.slice(k[0].length).trim().split(/\s+/)[0] || "", b = k[1] + (/^(reg|regular|petite|tall|long|short|kisa|uzun)$/.test(fold(ek)) ? " " + ek : "");      // "S REG", "S" değildir
      if (o.indexOf(b) < 0) o.push(b);
    }
    return o;
  }
  // "Beden:" yazmayan sepet satırı (Hatemoğlu "Siyah S"): görselin açıklaması tam olarak "ürün adı + seçenek" ise ve ikisi de satırda
  // ayrı ayrı yazıyorsa seçeneğin son parçası bedendir. Tanınan bir beden biçimi değilse okunmamış sayılır, kullanıcıya bırakılır
  function secenekBeden(kok) {
    var im = [].slice.call(kok.querySelectorAll("img[alt]")).filter(vis); if (im.length !== 1) return "";
    var ad = fold(im[0].alt).trim(), y = [].slice.call(kok.querySelectorAll("a,span,p,div,h2,h3,h4,strong")).filter(function (e) { return !e.children.length && vis(e); }).map(function (e) { return (e.textContent || "").replace(/\s+/g, " ").trim(); }).filter(Boolean);
    var sec = y.filter(function (v) { return y.some(function (t) { return t.length > 8 && t !== v && fold(t) + " " + fold(v) === ad; }); });
    if (sec.length !== 1) return "";
    var k = sec[0].split(" "), b = k.pop();
    if (!/^((\d?X{0,4}[SL]|M)([-\/](\d?X{0,4}[SL]|M))?|[2-6]\d)$/i.test(b) || /\d/.test(k[k.length - 1] || "")) return "";
    return b;
  }
  function sepetBedenleri(it, st) {
    var tk = lastSeg(it.u), t2 = st.seg || "", o = [];
    // Satırın dışına çıkılmaz: içinde istenen başka bir ürünün bağlantısı da olan kutudaki beden bu ürünün değildir (Taç, 25 Aralık: battaniyede bornozun "8-10 Yaş"ı okundu)
    var ote = []; CFG.items.forEach(function (x, i) { [lastSeg(x.u), S.it[i].seg || ""].forEach(function (y) { if (y.length > 5 && y !== tk && y !== t2) ote.push(y); }); });
    var oteG = []; S.it.forEach(function (x) { if (x !== st) (x.img || []).forEach(function (g) { if (!st.img || st.img.indexOf(g) < 0) oteG.push(g); }); });
    var baskasi = function (p) { return ote.length > 0 && [].slice.call(p.querySelectorAll("a[href],[data-url],[data-href]")).some(function (e) { var u = pathOf(e.href || e.getAttribute("data-url") || e.getAttribute("data-href") || ""); return ote.some(function (y) { return adresAyni(u, y) === 2; }); }) || oteG.length > 0 && [].slice.call(p.querySelectorAll("img")).some(function (e) { return oteG.indexOf(gorselAd(e)) >= 0; }); };
    var bagli = [].slice.call(document.querySelectorAll("a[href],[data-url],[data-href],img")).filter(function (e) {
      if (!vis(e) || e.closest("header,footer,nav,#dipbu-serit")) return false;
      if (e.tagName === "IMG") return !!(st.img && st.img.length && st.img.indexOf(gorselAd(e)) >= 0);
      var p = pathOf(e.href || e.getAttribute("data-url") || e.getAttribute("data-href") || "");
      return (tk.length > 5 && p.indexOf(tk) >= 0) || (t2.length > 5 && p.indexOf(t2) >= 0);
    });
    bagli.forEach(function (e) {
      for (var p = e, d = 0; p && p !== document.body && d < 8 && !baskasi(p); p = p.parentElement, d++) { var b = bedenOku(p.innerText || p.textContent, nz(it.sz), st.boy); if (b.length) { b.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return; } }
    });
    if (!o.length) bagli.forEach(function (e) {
      for (var p = e.parentElement, d = 0; p && p !== document.body && d < 6 && !baskasi(p); p = p.parentElement, d++) { var b = secenekBeden(p); if (b) { if (o.indexOf(b) < 0) o.push(b); return; } }
    });
    // Ölçü ürünün adındaysa (ürün sayfasında da öyleydi) satırda ayrıca yazmaz: aynı ürünün satırındaki adda birebir geçen ölçü okunur
    if (!o.length && st.adOlcu && st.adOlcu === nz(it.sz)) bagli.forEach(function (e) {
      var u = e.tagName === "A" ? pathOf(e.href) : ""; if (o.length || Math.max(adresAyni(u, tk), adresAyni(u, t2)) < 2) return;
      if (((e.textContent || "").toLocaleUpperCase("tr").replace(/(\d)\s*X\s*(\d)/g, "$1X$2").match(/\d+(?:X\d+)+/g) || []).indexOf(st.adOlcu.replace(/CM$/, "")) >= 0) o.push(it.sz);
    });
    // Tek ürünlü sepette satır bulunamadıysa sayfada yazan tek beden odur
    if (!o.length && CFG.items.length === 1) { var h = bedenOku((document.querySelector("main") || document.body).innerText || document.body.textContent, nz(it.sz), st.boy); if (h.length === 1) o = h; }
    return o;
  }
  async function stepCart() {
    var lost = /sayfa bulunamad|404|aradiginiz sayfa/.test(fold(document.title + " " + ((document.querySelector("h1") || {}).textContent || "")));
    if (!CART_RX.test(here()) || lost) {
      if (S.cnav >= 7) { S.step = "done"; save(); report(true); post("stuck"); post("manual"); return "end"; }
      var u = cartUrl(); S.cnav++; save(); post("tocart"); note("sepete gidiliyor " + u); git(u, "cnav");
      if (CFG.hold) { window.__dipbuNext = u; return "end"; }
      location.assign(u); return "nav";
    }
    post("tocart");
    if (S.takipId && CFG.kayit) { var tv = document.cookie; try { for (var ti = 0; ti < localStorage.length; ti++) tv += " " + localStorage.getItem(localStorage.key(ti)); } catch (e) {} note("takip sepette: " + (tv.indexOf(S.takipId) >= 0 || tv.indexOf(encodeURIComponent(S.takipId)) >= 0 ? "duruyor" : "gorunmuyor")); }
    await sleep(600); await sakin(15000);
    for (var w = 0; w < 10; w++) { if (document.querySelectorAll("a[href]").length > 5) break; await sleep(500); }
    // İçeriği geç çizilen sepet: tutar yazana kadar kısa süre beklenir ("boş" yazısı da bu sırada geçici olabilir)
    for (var w2 = 0; w2 < 6; w2++) { var bt = fold((document.body && document.body.innerText) || ""); if (!EMPTY.test(bt) && /\d ?(tl|₺)|(tl|₺) ?\d/.test(bt)) break; await sleep(400); }
    // Beklenen bedenler henüz okunamıyorsa: sayfa yükleniyorsa en çok 30 sn, durulmuşsa 2 sn daha beklenir
    var eksikBeden = function () { return CFG.items.some(function (it, i) { return it.sz && CFG.store !== "madamecoco" && !S.it[i].elle && !SZ_NONE.test(nz(it.sz)) && S.it[i].st !== "err" && !sepetBedenleri(it, S.it[i]).length; }); };
    for (var w3 = 0, durgun = 0; w3 < 30000 && durgun < 2000 && eksikBeden(); w3 += 400) { if (mesgul()) durgun = 0; else { if (EMPTY.test(fold((document.body && document.body.innerText) || ""))) break; durgun += 400; } await sleep(400); }
    // Ne ürün satırı ne "sepetiniz boş" yazısı: sepet henüz çizilmemiştir (Hotiç, 30 Aralık: bedensiz çanta, ilk açılış; boş sepet "eklendi" sayılmıştı). En çok 8 sn beklenir
    var cizilmedi = function () { return !silDugmeleri().length && !EMPTY.test(fold((document.body && document.body.innerText) || "")) && !CFG.items.some(function (it, i) { return urunEsle(it, S.it[i], []).v === 2; }); };
    if (!CFG.dry && !AKINON && cizilmedi()) { var c0 = Date.now(); await gorene(function () { return !cizilmedi(); }, 8000); note("sepet gec cizildi: " + (Date.now() - c0) + " ms"); }
    var links = [].slice.call(document.querySelectorAll("a[href],[data-url],[data-href]")).map(function (a) { return pathOf(a.href || a.getAttribute("data-url") || a.getAttribute("data-href") || ""); });
    // Columbia sepet bağlantısının sonuna bedenin numarasını yazar ("…-p-57828" yerine "…-p-57833"): numarasız adres (renk ve ad) birebir aynıysa satır odur. İki farklı satır ya da iki ürünümüz aynı ada geliyorsa eşlenmez
    if (/^(columbia|linens|tac)$/.test(CFG.store || "")) {
      var nosuz = function (x) { return x.replace(/-p-\d+$/, ""); }, sg = links.map(function (p) { return p.split("/").pop(); }).filter(function (x, j, l) { return /-p-\d+$/.test(x) && l.indexOf(x) === j; });
      CFG.items.forEach(function (it, i) {
        var tk = lastSeg(it.u), t2 = S.it[i].seg || "", k = nosuz(tk);
        if (S.it[i].elle && t2) k = nosuz(t2);      // seçilen ölçünün kendi sayfası
        if (k === tk || sg.indexOf(tk) >= 0 || (t2 && sg.indexOf(t2) >= 0) || CFG.items.filter(function (x) { return nosuz(lastSeg(x.u)) === k; }).length > 1) return;
        var es = sg.filter(function (x) { return nosuz(x) === k; });
        if (es.length === 1) { S.it[i].seg = es[0]; if (!S.it[i].elle) S.it[i].esl = es[0]; note("sepet satiri eslendi #" + i); }      // esl: Dipbu'daki adresle eşleşti, yönlenen sayfada da kanıttır (Columbia, 29 Aralık)
      });
    }
    var body = fold((document.body && document.body.innerText) || ""), empty = EMPTY.test(body), any = false;
    var satir = silDugmeleri(), es = CFG.items.map(function (it, i) { return urunEsle(it, S.it[i], satir); }), aki = null, baska = false;
    // Sayfada kanıt yoksa (Madame Coco'da her zaman) mağazanın sepet servisine sorulur. Orada kendi ölçüsü ayrı ürün olan mağazada numara tutmuyorsa sepetteki kesinlikle başka üründür
    if (!empty && AKINON && (CFG.store === "madamecoco" || es.some(function (x) { return x.v < 2; }))) aki = await akiDenetle();
    if (aki) es.forEach(function (x, i) { if (aki[i] === true) { x.v = 2; x.n = "servis"; } else if (aki[i] === false && CFG.store === "madamecoco" && S.it[i].st !== "err") { x.v = 0; x.n = "baska urun"; baska = true; } });
    note("urun kaniti: " + es.map(function (x) { return x.v + (x.n ? " " + x.n : ""); }).join(", "));
    if (CFG.kayit && es.some(function (x) { return x.v < 2; })) { var gz = []; [].slice.call(document.querySelectorAll("a[href]")).forEach(function (e) { var q = lastSeg(e.href); if (q.length > 18 && gz.indexOf(q) < 0 && !e.closest("header,footer,nav") && !oneride(e, satir)) gz.push(q); }); gz.slice(0, 5).forEach(function (q) { note("sepetteki baglanti: " + q.slice(0, 120)); }); }
    var seen = es.map(function (x) { return x.v > 0; }), eklenen = S.it.map(function (x) { return /^ok/.test(x.st) || x.st === "var" || !!x.soft; }); any = seen.some(Boolean);
    // Sepet gerçekten boşsa sayfadaki "son incelediklerin" ürünü sepette göstermez. Ürünler mağazaya hiç girmemiş demektir: bir kez yeniden eklenir
    if (empty && !silDugmeleri().length) {
      if (!S.yenidenEkle && !CFG.dry && S.it.some(function (x) { return x.st === "ok?" || x.st === "ok"; }) && !S.it.some(function (x) { return x.kendin; })) {
        await sleep(2000); await sakin(6000);
        if (EMPTY.test(fold((document.body && document.body.innerText) || "")) && !silDugmeleri().length) { S.yenidenEkle = 1; S.it.forEach(function (x) { if (x.st !== "err") x.st = ""; x.nav = 0; x.went = 0; yenidenHazirla(x); }); S.elle = null; S.i = 0; S.step = "add"; S.cnav = 0; save(); note("sepet bos kaldi, bir kez yeniden eklenecek"); return ""; }
        body = fold((document.body && document.body.innerText) || ""); empty = EMPTY.test(body);
      }
      if (empty) { seen = seen.map(function () { return false; }); any = false; }
    }
    // Beden: sepetteki satırda yazan beden istenenle birebir tutmazsa ürün yanlıştır (GAP: tükenen beden seçilince sayfadaki eski beden eklenebiliyor)
    var yanlisBeden = "", okunmayan = 0;
    CFG.items.forEach(function (it, i) {
      if (!it.sz || S.it[i].elle || SZ_NONE.test(nz(it.sz)) || CFG.store === "madamecoco" && es[i].v === 2 || S.it[i].st === "err" && !S.it[i].soft) return;
      var b = sepetBedenleri(it, S.it[i]);
      if (!b.length) { if (seen[i] || !any) okunmayan++; note("sepette beden okunamadi #" + i); return; }
      var sb = S.it[i].boy;
      if (b.some(function (x) { var y = sb && boyAyri(x, sb === "?" || /^\d/.test(sb)); return y ? y.s === nz(it.sz) && (sb === "?" || y.b === sb) : szSame(x, nz(it.sz)); })) { note("sepette beden dogrulandi #" + i); return; }
      seen[i] = false; S.it[i].st = "err"; S.it[i].soft = false; S.it[i].err = "Mağazanın sepetine başka beden (" + b[0] + ") girdi; mağazanın sepetinden sil";
      yanlisBeden = b[0]; note("sepette yanlis beden #" + i + ": " + b[0]);
    });
    CFG.items.forEach(function (it, i) {
      var s = S.it[i];
      if (seen[i] && es[i].v < 2) { if (s.st !== "err" || s.soft) { s.st = "ok?"; s.err = ""; } }
      else if (seen[i]) { if (s.st !== "err" || s.soft) { s.st = "var"; s.err = ""; } }                        // eklenemeyen ürün, aynı ürünün başka bedeni sepette diye "eklendi" sayılmaz
      else if (empty || any) { if (s.st !== "err") { s.st = "err"; s.err = "Mağazanın sepetinde görünmüyor"; } }       // sepet okunabiliyor ama bu ürün yok
    });
    note("sepet: " + S.it.map(function (s) { return s.st; }).join(",") + (empty ? " bos" : "") + (any ? "" : " (baglanti ile dogrulanamadi)"));
    /* Mağaza "eklendi" dediği hâlde ürün sepette yok, ötekiler var (Columbia, 28 Aralık): yalnız o ürün bir kez yeniden eklenir. Sepetteki adet
       görünen ürünlerin sayısına birebir eşitse eksik olduğu kesindir; adet okunamıyorsa iki kez eklenmesin diye denenmez */
    if (!S.eksikEkle && !CFG.dry && !CFG.hold && any && !empty && !baska && !yanlisBeden) {
      var ek = S.it.map(function (x, i) { return eklenen[i] && es[i].v === 0 && x.err === "Mağazanın sepetinde görünmüyor" && !x.elle ? i : -1; }).filter(function (i) { return i >= 0; });
      if (ek.length && await adetDenetle(S.it.filter(function (x) { return x.st === "var"; }).length) === "") {
        S.eksikEkle = 1; ek.forEach(function (i) { var x = S.it[i]; x.st = x.err = ""; x.soft = false; x.nav = 1; x.went = 0; }); S.i = ek[0]; S.step = "add"; S.cnav = 0; save(); note("sepette eksik, bir kez yeniden eklenecek #" + ek.join(",#")); return "";
      }
    }
    var ok = report(false); save();
    devamYeri("cart");
    if (baska) { S.it.forEach(function (s, i) { if (aki[i] === false && eklenen[i]) { s.st = "err"; s.err = "Mağazanın sepetine başka ürün girdi; mağazanın sepetinden sil"; } }); S.step = "done"; save(); note("sepette baska urun"); report(true); post("stuck"); post("manual"); return "end"; }
    if (yanlisBeden) { S.step = "done"; save(); report(true); post("stuck"); post("manual"); return "end"; }      // yanlış bedenle ödemeye geçilmez
    if (empty || (!ok && (any || !eklenen.some(Boolean)))) return bosBitir(empty || !eklenen.some(Boolean));          // sepette ilerlenecek ürün yok: "Devam et" gösterilmez
    // Adet: sepet boşaltılarak başlandı; her ürün bir kez eklendi. Mağazanın sepetindeki toplam adet bundan farklıysa ödemeye geçilmez.
    var nOk = S.it.filter(function (x) { return x.st === "var" || x.st === "ok" || x.st === "ok?"; }).length, adet = await adetDenetle(nOk);
    if (adet) { S.step = "done"; save(); note("adet tutmadi: " + adet); banner(adet + ". Sepetini kontrol et.", "bad"); post("stuck"); post("manual"); return "end"; }
    if (adet === null && S.bosSon && !CFG.sadeceSepet && !S.bedenTamam) { devamYeri("beden"); S.step = "done"; save(); note("adet okunamadi, sepet basta da okunamamisti"); banner("Sepetini kontrol et. Fazla ürün varsa sil.", "bad"); post("cart"); return "end"; }
    note(adet === "" ? "adet dogrulandi (" + nOk + ")" : "adet okunamadi");
    if (CFG.kayit && adet === null) { var ag = satir[0]; for (var ad1 = 0; ag && ad1 < 9 && !/\d.*(TL|₺)/.test(ag.innerText || ""); ad1++) ag = ag.parentElement; if (ag) [].slice.call(ag.querySelectorAll("*")).filter(function (e) { return e.childElementCount < 4 && /^\W*\d{1,2}\W*(adet)?$/i.test(String(e.value || e.innerText || "").trim()); }).slice(0, 4).forEach(function (e) { note("adet adayi: " + e.outerHTML.replace(/\s+/g, " ").slice(0, 170)); }); }
    /* Ürün kanıtlanamadıysa ödemeye geçilmez: hiçbiri görünmüyor, yalnız benzeri görünüyor ya da eklenen ürün sepette yok ve adet okunamıyor.
       Kullanıcı sepetine bakıp "Devam et" derse sürer. Sonradan "sepetiniz boş" yazdıysa aşağıdaki kural geçerlidir */
    var kanitsiz = es.some(function (x, i) { return eklenen[i] && x.v < 2 && (S.it[i].st === "ok?" || S.it[i].st === "ok" || adet !== ""); });
    if (kanitsiz && !CFG.sadeceSepet && !S.bedenTamam && !EMPTY.test(fold((document.body && document.body.innerText) || ""))) { devamYeri("beden"); S.step = "done"; save(); note("urun kanitlanamadi, kullaniciya birakildi"); banner("Sepetteki ürün doğrulanamadı. Adını, bedenini ve fiyatını kontrol et" + (CFG.dvm ? ", doğruysa Devam et'e bas." : "."), "bad"); post("cart"); return "end"; }
    // Sepette beden yazmıyorsa doğru beden kanıtlanamaz: ödemeye kullanıcı kendi gözüyle bakıp geçer
    // "Sepetiniz boş" yazısı sonradan geldiyse (Hotiç) sorun beden değildir: ürün sepete girmemiştir
    if (okunmayan && !any && EMPTY.test(fold((document.body && document.body.innerText) || ""))) { S.it.forEach(function (x) { if (x.st !== "err") { x.st = "err"; x.err = "Mağazanın sepetinde görünmüyor"; } }); return bosBitir(true); }
    if (okunmayan && !CFG.sadeceSepet && !S.bedenTamam) { devamYeri("beden"); S.step = "done"; save(); banner("Mağaza sepetinde beden yazmıyor. Bedenini kontrol et.", "bad"); post("cart"); return "end"; }
    /* Dipbu'da bedeni yazmayan ürün mağazanın sepetinde gerçek bir bedenle duruyorsa (Fitmoda çorap "43-46", 29 Aralık: sayfada hazır seçiliydi) kullanıcı
       görmeden ödemeye geçilmez: beden yazılır, "Devam et" derse sürer. Mağazanın sayfasında kendi seçtiyse sorulmaz */
    if (!CFG.sadeceSepet && !S.bedenTamam) {
      var tb = []; CFG.items.forEach(function (it, i) { var x = S.it[i]; if (nz(it.sz) && !SZ_NONE.test(nz(it.sz)) || x.secti || x.elle || x.st !== "var") return; var b = sepetBedenleri(it, x); if (b.length === 1 && GERCEK.test(nz(b[0])) && !addaBeden(it.n, b[0])) tb.push(String(it.n || "Ürün").slice(0, 46) + ": " + b[0]); });
      if (tb.length) { devamYeri("beden"); S.step = "done"; save(); note("bedeni bilinmeyen urun: " + tb.join(" | ")); banner("Mağazadaki beden\n" + tb.join("\n") + "\nUygunsa " + (CFG.dvm ? "Devam et'e bas." : "devam et."), ""); post("cart"); return "end"; }
    }
    // Tutar yalnızca ürün, beden ve adet doğrulandıysa ve kendi içinde tutuyorsa uygulamaya bildirilir; yoksa Dipbu'daki tutar kalır
    if ((adet === "" || adetYazisi() === nOk) && !okunmayan && S.it.every(function (x) { return x.st === "var"; })) { S.tutar = await tutarOku(); save(); note("sepet tutari: " + (S.tutar || "okunamadi")); if (S.tutar) report(false); }
    else note("sepet tutari atlandi: adet " + (adet === "" ? "tamam" : adetYazisi() || "yok") + ", beden " + (okunmayan ? "okunamadi" : "tamam") + ", urun " + S.it.map(function (x) { return x.st; }).join(","));
    if (CFG.dry === "cart") { S.step = "done"; save(); return "end"; }
    // Yalnızca sepet: ödemeye geçme düğmesine basılmaz; adım "pay"e geçer ve orada sepet sayfasında durulur
    if (CFG.sadeceSepet) { S.step = "pay"; save(); return ""; }
    for (var k = 0; k < 14; k++) {
      if (payReady()) break;
      var b = toPayBtn();
      if (b) {
        if (!basBir(b, "odemeye-gec")) break;
        S.step = "pay"; S.odeT = Date.now(); save(); note("odemeye gec: " + txt(b) + " [" + b.tagName + "]");
        await sleep(700); await sakin(15000); return "";
      }
      await sleep(500);
    }
    S.step = "pay"; save(); return "";
  }
  // Mağazanın sepetinde yazan ürün tutarı (indirimden sonra, kargo hariç). Tek yazıya güvenilmez: özet satırları birbirini
  // doğrulamalı (ara toplam − indirim + kargo = toplam) ya da tek ürünlü sepette ürünün kendi fiyatı aynı olmalı. Emin değilse null
  var PARA = /^[-−+]?\s*(?:₺\s*)?[-−]?\s*\d[\d.,]*\s*(?:tl|₺|try)?$/i;
  function para(t) {
    t = String(t).replace(/\s+/g, " ").trim(); if (!PARA.test(t) || !/tl|₺|try/i.test(t)) return null;
    var d = t.replace(/[^\d.,]/g, ""), m = d.match(/^(.*)[.,](\d{1,2})$/);
    return m ? +(m[1].replace(/[.,]/g, "") + "." + m[2]) : /^\d{1,3}([.,]\d{3})*$|^\d+$/.test(d) ? +d.replace(/[.,]/g, "") : null;
  }
  /* FLO (29 Aralık): aynı sayfada iki özet var (mobil ve genel), indirim satırının adında başka bir tutar yazıyor ("1.250 TL Üzeri %25 İndirim").
     Her özet kendi içinde tutmalı: Ürünler − İndirim + Kargo = Toplam. İki özet farklıysa ya da tanınmayan satır varsa okunmamış sayılır */
  function floTutar() {
    var hepsi = function (q, k) { return [].slice.call((k || document).querySelectorAll(q)); }, yz = function (e) { return (e.textContent || "").replace(/\s+/g, " ").trim(); }, top = [], son = [];
    hepsi(".mobile-summary-container-total__text,.cart-summary-container__footer .generic-total").forEach(function (e) { var v = para(yz(e)); if (v !== null && top.indexOf(v) < 0) top.push(v); });
    var iyi = top.length === 1 && hepsi(".mobile-summary-container,.cart-summary-container__body").every(function (k) {
      var urun = null, ind = 0, kargo = 0, r = hepsi('[class*="summary-container__review"]', k); if (!r.length) return true;
      if (!r.every(function (x) {
        var ad = fold(yz(x.querySelector('[class*="__label"]') || x)), v = hepsi('[class*="__price"],.no-free-cargo-wrapper', x).map(function (e) { return para(yz(e)); }).filter(function (y, i, l) { return y !== null && l.indexOf(y) === i; });
        if (/^kargo/.test(ad)) { kargo = v.length === 1 ? v[0] : 0; return v.length < 2; }      // tutar yazmıyorsa ("Ücretsiz") 0 sayılır, toplam bunu doğrular
        if (v.length !== 1) return false;
        if (/^urun(ler)?( toplami)?( \d+ (urun|adet))?$/.test(ad)) { if (urun !== null) return false; urun = v[0]; return true; }
        if (/^(indirim|kupon|kampanya)|^[a-z ]*indirimi?( |$)/.test(ad)) { ind += v[0]; return true; }
        return false;
      }) || urun === null || Math.abs(urun - ind + kargo - top[0]) > 0.06) return false;
      var t = Math.round((urun - ind) * 100) / 100; if (son.indexOf(t) < 0) son.push(t); return t > 0;
    });
    if (CFG.kayit) note("flo ozeti: toplam " + top + " urun " + son + (iyi ? "" : " tutmuyor"));
    return iyi && son.length === 1 ? son[0] : null;
  }
  async function tutarOku() {
    if (window.Shopify) {
      try { var c = await (await fetch("/cart.js", { credentials: "same-origin", headers: { Accept: "application/json" } })).json(); return c && c.currency === "TRY" && c.total_price > 0 ? c.total_price / 100 : null; } catch (e) { return null; }
    }
    if (CFG.store === "flo") return floTutar();
    var yaz = function (e) { return String(e.innerText || e.textContent || "").replace(/\s+/g, " ").trim(); }, ust = "header,footer,nav,#dipbu-serit", son = [], ara = [], diger = [], kargo = [], ind = 0, topInd = [];
    var l = [].slice.call(document.querySelectorAll("body *")).filter(function (e) { return !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(e.tagName) && (e.textContent || "").length < 600 && e.textContent.replace(/\s+/g, " ").trim().length < 60 && !e.closest(ust) && vis(e); });
    var p = l.filter(function (e) { return para(yaz(e)) !== null && ![].some.call(e.children, function (x) { return para(yaz(x)) !== null; }); });
    var koy = function (a, v) { if (a.indexOf(v) < 0) a.push(v); };
    p.forEach(function (e) {
      for (var q = e, cizik = false; q && q !== document.body && !cizik && q.contains(e) && yaz(q) === yaz(e); q = q.parentElement) cizik = /^(DEL|S|STRIKE)$/.test(q.tagName) || /line-through/.test(getComputedStyle(q).textDecorationLine || getComputedStyle(q).textDecoration || "");
      if (cizik) return;
      // Satırın adı: tutarın kutusundan dışa doğru, içinde başka tutar olmayan kutularda ilk tanınan ad (en dıştaki kutuda "indirim kodu gir" gibi başka yazılar olabilir)
      var v = para(yaz(e)), ad = "", ilkInd = "";
      for (var k = e; k && k !== document.body && p.filter(function (x) { return k.contains(x); }).length === 1; k = k.parentElement) {
        var y = fold(yaz(k).replace(yaz(e), " ")).replace(/ ?kdv dahil ?/g, " ").trim();
        if (/^(genel toplam|toplam|sepet|odenecek|siparis|ara toplam|urun|kargo|teslimat)/.test(y) && y.length < 26 && !/indirim/.test(y)) { ad = y; break; }
        if (!ilkInd && y.length < 60 && /indirim|kampanya|kupon/.test(y)) ilkInd = y;
        if (ilkInd) break;
      }
      ad = ad || ilkInd;
      if (/^(genel toplam|odenecek (toplam )?(tutar|toplam)|toplam odenecek( tutar)?|toplam( tutar)?|sepet toplami|siparis (toplami|tutari))$/.test(ad)) koy(son, v);
      else if (/^(ara toplam|urun(ler)?(in)? (toplami?|tutari)|sepet (ara toplami?|tutari)|toplam urun tutari)$/.test(ad)) koy(ara, v);
      else if (/^(kargo|teslimat)( (ucreti|bedeli|tutari|toplami?))?$/.test(ad)) koy(kargo, v);
      else if (ad.length < 60 && /indirim|kampanya|kupon/.test(ad) && !/kazanc|kalan|uzeri|sonra/.test(ad)) { if (/^(toplam indirim|indirim(ler)? toplami?)$/.test(ad)) koy(topInd, v); else ind += v; }
      else koy(diger, v);
    });
    if (l.some(function (e) { return /^(kargo|teslimat)( (ucreti|bedeli|tutari))? ?:? ?(ucretsiz|bedava)$/.test(fold(yaz(e))); })) koy(kargo, 0);
    // Slazenger: genel toplam yalnız ödeme düğmesinde ("899,80 TL - SATIN AL"), indirim "Kazancınız" satırında. Aşağıdaki toplama tutmazsa kullanılmaz
    if (CFG.store === "slazenger" && !son.length && !ind) {
      [].slice.call(document.querySelectorAll("a,button")).forEach(function (e) { var m = vis(e) && yaz(e).match(/^(\d[\d.,]* ?TL) ?- ?sat[ıi]n al$/i); if (m && para(m[1])) koy(son, para(m[1])); });
      p.forEach(function (e) { if (/^kazanciniz$/.test(fold(yaz(e.parentElement).replace(yaz(e), " ")))) ind += para(yaz(e)); });
    }
    if (CFG.kayit) note("indirim satirlari: " + p.filter(function (e) { return /^[-−–]\s?\d/.test(yaz(e)); }).map(function (e) { for (var k = e; k && k !== document.body; k = k.parentElement) if (yaz(k) !== yaz(e)) return yaz(k).slice(0, 90); return yaz(e); }).join(" | "));
    if (CFG.kayit) note("sepet ozeti: toplam " + son + " ara " + ara + " kargo " + kargo + " indirim " + ind + "/" + topInd + " diger " + diger.slice(0, 6));
    // Ürün satırlarında da "Ara Toplam" yazıyorsa (Saat&Saat) ürünlerin toplamına eşit olan genel ara toplamdır
    if (ara.length === CFG.items.length + 1) { var gn = ara.filter(function (x) { return Math.abs(2 * x - ara.reduce(function (m, y) { return m + y; }, 0)) < 0.06; }); if (gn.length === 1) ara = gn; }
    // Linens, Taç: sepette genel toplam satırı yok. Ara toplamdan indirimler çıkınca ürün satırında yazan fiyat çıkıyorsa ödenecek tutar odur
    if (/^(linens|tac)$/.test(CFG.store || "") && !son.length && ara.length === 1 && kargo.length <= 1 && CFG.items.length === 1) {
      var ln = Math.round((ara[0] - (topInd.length === 1 ? topInd[0] : ind)) * 100) / 100;
      return ln > 0 && diger.some(function (x) { return Math.abs(x - ln) < 0.06; }) ? ln : null;
    }
    if (son.length !== 1 || ara.length > 1 || kargo.length > 1) return null;
    var t = Math.round((son[0] - (kargo[0] || 0)) * 100) / 100, ayni = function (a, b) { return Math.abs(a - b) < 0.06; };
    if (!(t > 0)) return null;
    // Linens, Taç: indirim satırlarından birinin adı tanınmıyor. Ara toplam − tanınan indirimler − sayfada yazan tek bir tutar = toplam ise satırlar birbirini doğrular
    if (/^(linens|tac)$/.test(CFG.store || "") && ara.length && ara[0] > t && diger.some(function (x) { return ayni(ara[0] - (topInd.length === 1 ? topInd[0] : ind) - x, t); })) return t;
    return (ara.length ? ayni(ara[0] - ind, t) || topInd.length === 1 && ayni(ara[0] - topInd[0], t) || ayni(ara[0], t) : CFG.items.length === 1 && diger.some(function (x) { return ayni(x, t); })) ? t : null;
  }
  // Adet kutusu okunamayan sepette yazan ürün sayısı ("Sepetim (1)", "2 ürün"): yalnız tutar için; yazılar çelişiyorsa 0
  function adetYazisi() {
    var o = [];
    [].slice.call(document.querySelectorAll("body *")).forEach(function (e) {
      if ((e.textContent || "").length > 40 || e.closest("footer,#dipbu-serit") || !vis(e)) return;
      var m = fold(e.innerText || e.textContent).trim().match(/^(?:(?:alisveris )?sepet(?:im|iniz)?(?:deki urunler)? ?\(? ?(\d{1,3})(?: ?(?:urun|adet))? ?\)?|\(? ?(\d{1,3}) (?:urun|adet) ?\)?)$/); if (m) { var n = +(m[1] || m[2]); if (o.indexOf(n) < 0) o.push(n); }
    });
    if (o.length) return o.length === 1 ? o[0] : 0;
    // Yazı da yoksa ürün başına adet kutusu: gizli tutulan (Saat&Saat) ya da adı olmayıp yanında "Adet" yazan (Hotiç). Hepsi 1 olmalı
    var q = [].slice.call(document.querySelectorAll("input")).filter(function (e) {
      if (e.closest("header,footer,nav,#dipbu-serit") || !/^\d{1,3}$/.test(e.value)) return false;
      if (e.type === "hidden") return /\[qty\]( |$)|cart-item-qty/.test((e.name || "") + " " + (e.getAttribute("data-role") || "")) && vis(e.parentElement);
      for (var k = e.parentElement, d = 0; vis(e) && k && d < 3; k = k.parentElement, d++) if (/^adet$/.test(fold(k.textContent))) return true;
      return false;
    });
    return q.length && q.every(function (e) { return e.value === "1"; }) ? q.length : 0;
  }
  // Mağazanın sepetindeki adet: "" tutuyor, metin = tutmuyor (neden), null = okunamadı
  async function adetDenetle(n) {
    if (window.Shopify) {
      try {
        var c = await (await fetch("/cart.js", { credentials: "same-origin", headers: { Accept: "application/json" } })).json();
        if (c && Array.isArray(c.items)) {
          if (c.item_count !== n || c.items.some(function (x) { return x.quantity !== 1; })) return "Mağazanın sepetinde " + c.item_count + " adet var, " + n + " olmalıydı";
          var bad = CFG.items.filter(function (it, i) { return (S.it[i].st === "var" || S.it[i].st === "ok") && !c.items.some(function (x) { return lastSeg(it.u).indexOf(x.handle) >= 0 && (!it.sz || nz((x.variant_options || []).join(" ")).indexOf(nz(it.sz)) >= 0 || (x.variant_options || []).some(function (o) { return nz(o) === nz(it.sz); }) ||
            !!S.it[i].adOlcu && S.it[i].adOlcu === nz(it.sz) && lastSeg(it.u) === String(x.handle).toLowerCase() && adOlcusu(x.product_title || x.title, S.it[i].adOlcu)); }); });      // ölçüsü adında yazan ürünün varyantı "Turkuaz / ST"dir: adres birebir aynı, mağazanın adında aynı ölçü
          return bad.length ? "Mağazanın sepetindeki ürün ya da beden Dipbu sepetiyle tutmuyor" : "";
        }
      } catch (e) {}
    }
    var q = [].slice.call(document.querySelectorAll("input,select")).filter(function (e) {
      if (e.type === "hidden" || e.closest("header,footer,nav,#dipbu-serit")) return false;
      var sig = (e.name || "") + " " + (e.id || "") + " " + String(e.className || "") + " " + (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("data-testid") || "");
      return /qty|quantity|adet|miktar|piece|amount/i.test(sig) && !/kupon|coupon|gift/i.test(sig) && (vis(e) || vis(e.parentElement));
    }).map(function (e) { return parseInt(String(e.value).replace(/\D/g, ""), 10); }).filter(function (v) { return v >= 0 && v < 1000; });
    // Adet kutu değil de iki düğme arasında yazıysa ("− 1 +"): azalt düğmesinin kutusundaki sayı
    if (!q.length) q = [].slice.call(document.querySelectorAll("button,[role=button]")).filter(function (e) {
      return vis(e) && !e.closest("header,footer,nav") && AZALT_SIG.test(String(e.className || "") + " " + (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("data-test-id") || "") + " " + (e.getAttribute("data-testid") || ""));
    }).map(function (e) { var m = String((e.parentElement && e.parentElement.innerText) || "").replace(/\s+/g, " ").trim().match(/^\D{0,3}(\d{1,3})\D{0,3}$/); return m ? parseInt(m[1], 10) : NaN; }).filter(function (v) { return !isNaN(v); });
    if (q.length) {
      var top = q.reduce(function (a, b) { return a + b; }, 0);
      return top !== n || q.some(function (v) { return v > 1; }) ? "Mağazanın sepetinde " + top + " adet var, " + n + " olmalıydı" : "";
    }
    // FLO: adet artır / azalt kutusunun içinde düz yazı (28 Aralık, iPhone simülatörü). Kutu sayısı ürün sayımıza eşit değilse okunmamış sayılır
    if (CFG.store === "flo") {
      var fl = [].slice.call(document.querySelectorAll('[class*="product-card__inc-dec"] .item-units')).filter(vis).map(function (e) { var m = (e.textContent || "").trim().match(/^\d{1,3}$/); return m ? +m[0] : NaN; });
      if (!fl.length || fl.length !== n || fl.some(isNaN)) return null;
      var ft = fl.reduce(function (a, b) { return a + b; }, 0); return ft === n && fl.every(function (v) { return v === 1; }) ? "" : "Mağazanın sepetinde " + ft + " adet var, " + n + " olmalıydı";
    }
    // Linens: adı olmayan iki düğmenin arasında yalnız sayı var. Sayısı ürün sayımıza eşit olan böyle kutular okunur; eşit değilse okunmamış sayılır
    var ks = [].slice.call(document.querySelectorAll("main div,main span,body div")).filter(function (e) {
      if (e.childElementCount !== 3 || !vis(e) || e.closest("header,footer,nav,#dipbu-serit,[role=dialog]")) return false;
      var o = e.children[1], t = function (x) { return String(x.textContent || "").trim(); }, v = o.tagName === "INPUT" ? o.value : (o.querySelector("input") || {}).value || t(o);
      return /^\d{1,3}$/.test(v) && /^[-−–]?$/.test(t(e.children[0])) && /^\+?$/.test(t(e.children[2])) && [e.children[0], e.children[2]].every(function (b) { return /^(BUTTON|A)$/.test(b.tagName) || b.getAttribute("role") === "button" || b.querySelector("svg,img,button,i") || t(b); });
    }).map(function (e) { var o = e.children[1]; return +(o.tagName === "INPUT" ? o.value : (o.querySelector("input") || {}).value || o.textContent); });
    if (ks.length && ks.length === n) { var tp = ks.reduce(function (a, b) { return a + b; }, 0); return tp === n ? "" : "Mağazanın sepetinde " + tp + " adet var, " + n + " olmalıydı"; }
    return null;
  }

  /* ---------- ödeme adımları: giriş duvarı, adres, kargo; kartta dur ---------- */
  var a = CFG.addr || null;
  // Posta kodu isteğe bağlıdır. Boşsa ve kullanıcı açık adresine il ya da ilçesiyle yan yana yazdıysa ("34710 Kadıköy/İstanbul") oradan alınır; iki ayrı kod varsa alınmaz
  if (a && !a.pk) { var pkl = [], pt = " " + fold(a.adres).replace(/[^a-z0-9]+/g, " ") + " ", yan = [a.il, a.ilce].filter(Boolean).map(function (x) { return fold(x).replace(/[^a-z0-9]+/g, " "); }).join("|");
    if (yan) pt.replace(new RegExp(" (\\d{5})(?= (?:" + yan + ") )| (?:" + yan + ") (\\d{5})(?= )", "g"), function (h, x, y) { if (pkl.indexOf(x || y) < 0) pkl.push(x || y); }); if (pkl.length === 1) a.pk = pkl[0]; }
  if (a && !a.pk && /^\d{5}$/.test(a.pkm || "")) a.pk = a.pkm;      // seçilen mahallenin kodu (app.js pkAl)
  /* Adres satırı: kullanıcı mahalle, ilçe ve ili adresin içine de yazdıysa tekrar etmez. Baştaki "X Mah." ile sondaki "İlçe / İl" ayıklanır;
     cadde adının içindeki ("Ankara Caddesi") ellenmez. Metin hiçbir zaman kesilmez: bina ve daire numarası kaybolmasın */
  function adresSade(x) {
    var s = String(x.adres || "").replace(/\s+/g, " ").trim(), son = function (ad) {
      if (!ad) return;
      var n = ad.trim().split(/\s+/).length, m = s.match(new RegExp("^(.*?)([\\s,./-]+)((?:[^\\s,/]+\\s+){" + (n - 1) + "}[^\\s,/]+)[\\s.,]*$"));
      if (m && fold(m[3]) === fold(ad) && /\d/.test(m[1]) && (/[,\/-]/.test(m[2]) || /\d[a-zçğıöşü]?$/i.test(m[1]) || fold(m[1]).slice(-fold(x.ilce).length - 1) === " " + fold(x.ilce))) s = m[1].replace(/[\s,\/-]+$/, "");
    };
    son(x.il); son(x.ilce);
    var md = fold(x.mahalle).replace(/ (mahallesi|mah|mh)$/, ""), p = s.split(/\s+/), n2 = md.split(" ").length;
    if (md && p.length > n2 + 2) {
      var ek = fold(p[n2]).trim(), bas = fold(p.slice(0, n2).join(" ")).trim();
      if (bas === md && /^(mahallesi|mah|mh)$/.test(ek) && !/^(cad|cadde|caddesi|cd|sok|sokak|sokagi|sk|bulvari|blv)$/.test(fold(p[n2 + 1]).trim())) s = p.slice(n2 + 1).join(" ").replace(/^[\s,.-]+/, "");
    }
    return s.length >= 8 ? s : String(x.adres || "");
  }
  // Mağazanın sınırına sığmazsa yalnızca bilinen sözcükler kısaltılır
  function adresKisa(s) {
    return [[/\bMahallesi(?![\wçğıöşü])/gi, "Mah."], [/\bCaddesi(?![\wçğıöşü])/gi, "Cad."], [/\bSokağı(?![\wçğıöşü])|\bSokak(?![\wçğıöşü])/gi, "Sok."], [/\bBulvarı(?![\wçğıöşü])/gi, "Blv."], [/\bApartmanı(?![\wçğıöşü])/gi, "Apt."], [/\bSitesi(?![\wçğıöşü])/gi, "Sit."], [/\bDaire(?![\wçğıöşü])/gi, "D."], [/\bNumara(?![\wçğıöşü])/gi, "No"]].reduce(function (q, x) { return q.replace(x[0], x[1]); }, s).replace(/\.\./g, ".").replace(/\.\s*:/g, ":");
  }
  if (a) { a = Object.assign({}, a, { adres: adresSade(a) }); if (S.adk) a.adres = adresKisa(a.adres); }
  var GO = /^(devam|devam et|devam ediyorum|kaydet ve devam|kaydet ve devam et|adresi kaydet|kaydet|teslimat adresine devam|adres secimine devam|kargoya devam|kargo secimine gec|kargo adimina gec|kargo adimina devam( et)?|kargo secimine devam( et)?|odeme bilgilerine gec|odeme adimina devam( et)?|odemeye gec|odeme adimina gec|odemeye devam et|teslimata devam|ileri|sonraki adim|siradaki adim|siradaki adim odeme|siradaki adim kargo|sonraki adim odeme|adresi kullan|bu adresi kullan|adres ekle ve devam et|lutfen teslimat tercihi ekleyiniz|teslimat tercihi ekle|kargo sec|kargo seciniz)$/;
  var GUEST = /^(uye olmadan devam( et)?|misafir olarak devam( et)?|uye olmadan (satin al|alisveris( yap)?|siparis ver)|misafir (girisi|olarak (satin al|alisveris yap))|uyeliksiz (devam|alisveris|satin al)( et| yap)?|guest checkout|continue as guest|uye olmadan)$/;
  var NEWAD = /(adres ekle|lutfen adres ekleyiniz|yeni adres|yeni teslimat adresi|adres olustur|baska adres)/;
  // "Yeni adres oluştur" varsa önce o: "Adres ekle / düzenle" (M&S, GAP) yalnızca adres listesini açıp kapatır
  function yeniAdresBtn() { return findBtn(document, /^\+? ?yeni (teslimat )?adres(i)?( olustur| ekle)?$/) || findBtn(document, NEWAD); }
  // Teslimat adresi sayfada görünüyor mu: açık adresin başı ya da adresi mağazanın servisi seçtiyse (dipbuCo) "ilçe / il" yazısı
  function adresYazili() {
    var b = fold((document.body && document.body.innerText) || ""), bas = fold(a.adres).slice(0, 14);
    // Adresi bu geçişte biz yazmadıysak metnin tamamı aranır: aynı sokakla başlayan eski bir kayıt (başka kapı ya da daire) bizim adres sayılmaz.
    // Mağaza listede adresi "…" ile kısaltıyorsa görünen kısmın tamamı tutmalıdır
    if (S.adYaz ? b.indexOf(bas) >= 0 : [a.adres, adresKisa(a.adres)].some(function (x) {
      var t = fold(x); if (!t) return false;
      if ((" " + b + " ").indexOf(" " + t + " ") >= 0) return true;
      return (String((document.body && document.body.innerText) || "").match(/[^\n]{8,300}?(?:…|\.\.\.)/g) || []).some(function (g) { var k = fold(g), y = k.lastIndexOf(bas); return y >= 0 && t.indexOf(k.slice(y)) === 0; });
    })) { S.adGor = 1; return true; }
    var co = ""; try { co = sessionStorage.getItem("dipbuCo") || ""; } catch (e) {}
    return co === "1" && CFG.basla === "pay" && b.indexOf(fold(a.ilce + " " + a.il)) >= 0;
  }
  // Sayfada kayıtlı adres satırı: adres seçeneği ya da adres bölümünde "Düzenle"
  function kayitliAdres() {
    var AD = /address|adres/i, im = function (e) { return (e.id || "") + " " + (e.getAttribute("name") || "") + " " + (e.getAttribute("data-qa") || "") + " " + (e.getAttribute("data-testid") || "") + " " + String(e.getAttribute("class") || ""); };
    return [].slice.call(document.querySelectorAll("input[type=radio],button,a,span,[role=button]")).some(function (e) {
      if (e.closest("header,footer,nav,#dipbu-serit") || !(vis(e) || (e.type === "radio" && vis(e.closest("label") || e.parentElement)))) return false;
      return AD.test(im(e)) && (e.type === "radio" ? !/invoice|billing|fatura|type|tip/i.test(im(e)) : /^(adresi )?(duzenle|degistir)$/.test(txt(e)));
    });
  }
  var SKIP = /telefon 2|2 telefon|ikinci telefon|alternatif|is telefonu|ev telefonu|sabit telefon|magaza adi|magazada teslim|magaza sec|ile bul|kupon|indirim kodu|hediye|promosyon|kampanya kodu|arama|search|bulten|newsletter|kart|card|cvv|cvc|kimlik|tckn|tc no|vergi|firma|sirket|unvan|sifre|password|dogrulama|otp|sms kodu|not|mesaj|aciklama/;
  var done = new WeakMap();
  // Görünür mü: mağaza asıl <select>'i gizleyip üstüne kendi seçim kutusunu koyuyorsa (Akinon pz-select) o kutuya bakılır
  var sarmal = function (el) { return el.tagName === "SELECT" && !vis(el) ? (el.closest("pz-select,[class*=select]") || el.parentElement) : el; };
  var gorunur = function (el) { return vis(el) || (el.tagName === "SELECT" && vis(sarmal(el))); };
  function descOf(el) {
    var lb = (el.labels && el.labels[0] && el.labels[0].textContent) || "";
    if (!lb && el.id) { var l2 = document.querySelector('label[for="' + el.id + '"]'); lb = l2 ? l2.textContent : ""; }
    if (!lb && el.getAttribute("aria-labelledby")) { var l4 = document.getElementById(el.getAttribute("aria-labelledby").split(" ")[0]); lb = l4 ? l4.textContent : ""; }
    if (!lb) { var w = el.parentElement; for (var d = 0; w && d < 4; d++, w = w.parentElement) { if (w.querySelectorAll("input:not([type=hidden]),select,textarea").length > 1) break; var l3 = w.querySelector("label,.label,[class*=label],legend"); if (l3 && l3.textContent.trim().length < 60) { lb = l3.textContent; break; } } }
    var first = el.tagName === "SELECT" && el.options && el.options[0] ? el.options[0].text : "";
    return { lab: fold(lb + " " + (el.getAttribute("placeholder") || "") + " " + (el.getAttribute("aria-label") || "") + " " + first), nm: fold((el.getAttribute("name") || "") + " " + (el.id || "") + " " + (el.getAttribute("autocomplete") || "")) };
  }
  // Fırsat / bülten penceresindeki e-posta kutusu (Hotiç: "Fırsat Listesine Katıl"): müşterinin e-postası oraya yazılmaz. Ödemedeki misafir
  // formunda da "kampanyalardan haberdar ol" yazabildiği için, içinde devam ya da misafir düğmesi olan kutu abonelik sayılmaz
  function aboneKutu(el) {
    if (!/^(email|text|)$/.test(el.getAttribute("type") || "")) return false;
    for (var k = el.parentElement, d = 0; k && k !== document.body && d < 8; k = k.parentElement, d++) {
      if (k.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea").length > 2) return false;
      if (/firsat listesi|surprizleri kacirma|suprizleri kacirma|bultenimize|e ?bulten|haber listesi/.test(fold(k.innerText || k.textContent || "").slice(0, 600))) return !findBtn(k, GO) && !findBtn(k, GUEST);
    }
    return false;
  }
  function kindOf(el) {
    var tp = (el.getAttribute("type") || "").toLowerCase(), d = descOf(el), L = d.lab, N = d.nm, B = L + " | " + N;
    if (/^(hidden|password|checkbox|radio|file|search|submit|button|image)$/.test(tp)) return "";
    if (kartAlani(el)) return "";      // kart kutusu (Puma: "AY/YIL") adres alanı sanılmasın
    if (el.closest("footer,header,nav,[class*=newsletter],[class*=bulten],[id*=newsletter]")) return "";      // bülten aboneliği vb.
    var fk = el.closest("form"); if (fk && /bulten|newsletter|abone ol|e-?bulten/.test(fold(fk.innerText || "").slice(0, 400))) return "";
    if (aboneKutu(el)) return "";
    var sb = sarmal(el);
    if (sb === el && (el.getAttribute("aria-hidden") === "true" || el.getAttribute("tabindex") === "-1" || el.closest("[aria-hidden=true]"))) return "";       // mağazanın gizli tuttuğu yardımcı alan
    if (panelde(sb)) return "";
    var rc = sb.getBoundingClientRect(); if (rc.width < 12 || rc.height < 8 || rc.bottom + (window.pageYOffset || 0) < -500 || +getComputedStyle(sb).opacity === 0) return "";
    // Mağazanın kendi işaretlediği alan türü (autocomplete) en güvenilir ipucudur
    if (/adres basligi|adres adi|adres ismi|address ?title|address ?name/.test(L)) return "baslik";
    var ac = String(el.getAttribute("autocomplete") || "").toLowerCase().replace(/^section-\S+\s+/, "").replace(/^(shipping|billing)\s+/, "");
    if (el.tagName !== "SELECT" && ac && !SKIP.test(L)) {
      if (ac === "email") return "eposta";
      if (/^tel(-national)?$/.test(ac)) return "tel";
      if (ac === "given-name") return "ad";
      if (ac === "family-name") return "soyad";
      if (ac === "name") return "adsoyad";
      if (ac === "postal-code") return "pk";
      if (ac === "address-level1") return "ilyazi";
      if (ac === "address-level2") return "ilceyazi";
      if (ac === "address-level3") return "mahalleyazi";
      if (/^(street-address|address-line1)$/.test(ac)) return "adres";
    }
    if (SKIP.test(L) || /coupon|promo|gift|search|card|cvv|password|identity|tax|company|captcha|otp/.test(N)) return "";
    if (el.tagName === "SELECT") {
      if (/mahalle|semt/.test(L) || /mahalle|neighbou?rhood|quarter/.test(N)) return "mahalle";
      // Colin's: CityId > CityCountyId > CityCountyDistrictId (mahalle kutusunun adında ilçeninki de geçer)
      if (/county/.test(N) && /district/.test(N) && !/ilce/.test(L) && document.querySelector("select[name*=county i]:not([name*=district i])")) return "mahalle";
      if (/ilce/.test(L) || /township|ilce|county|town/.test(N)) return "ilce";
      if (/(^| )(il|sehir)( |$)/.test(L) || /city|province|state|sehir|(^| )il( |$)/.test(N)) return "il";
      if (/district/.test(N)) return document.querySelector("select[name*=township i],select[name*=county i],select[name*=ilce i]") ? "mahalle" : "ilce";
      if (/ulke|country/.test(B)) return "ulke";
      return "";
    }
    if (tp === "email" || /e ?posta|e mail|email/.test(B)) return "eposta";
    if (/gsm kodu|alan kodu|operator kodu|tel(efon)? kodu|area code|phone code|phonecode/.test(B)) return "telkod";      // telefon iki kutuya bölünmüş: "GSM kodu" + numara
    if (tp === "tel" || /telefon|phone|gsm|cep no|cep tel|mobile/.test(B)) return "tel";
    if (/posta kodu|postcode|postal|zip/.test(B)) return "pk";
    if (/adres basligi|adres adi|adres ismi|address ?title|address ?name/.test(B) || /(^| )title( |$)/.test(N)) return "baslik";
    if (/last ?name|surname|soyad|soyisim/.test(N)) return "soyad";           // alanın kendi adı kesinse etiketten önce gelir
    if (/first ?name|given ?name/.test(N)) return "ad";
    if (/(^| )ad(i|iniz)? (ve )?soyad|isim soyisim|full ?name|alici adi|teslim alacak/.test(B)) return "adsoyad";
    if (/soyad|soyisim|last ?name|surname|family/.test(B)) return "soyad";
    if (/(^| )(ad|adi|adiniz|isim|isminiz)( |$)/.test(L) || /first ?name|given|(^| )(name|ad|adi)( |$)/.test(N)) return "ad";
    if (/mahalle|semt/.test(L) && el.tagName !== "TEXTAREA") return "mahalleyazi";
    if (/ilce/.test(L) || /township|county|ilce/.test(N)) return "ilceyazi";
    if (/(^| )(il|sehir)( |$)/.test(L) || /(^| )(city|province|sehir)( |$)/.test(N)) return /ilce/.test(L) ? "ilceyazi" : "ilyazi";
    if (/adres|address|sokak|cadde|(^| )line( |$)/.test(B)) return "adres";
    return "";
  }
  var d10 = a ? String(a.tel || "").replace(/\D/g, "").replace(/^(90|0)/, "") : "";
  // Telefon iki kutuya bölünmüşse (alan kodu ayrı): kod kutusuna ilk 3 hane, numara kutusuna son 7 hane yazılır
  function telKodVar(el) {
    var r = (el && el.form) || document;
    return [].slice.call(r.querySelectorAll("input")).some(function (x) { return x !== el && gorunur(x) && kindOf(x) === "telkod"; });
  }
  function telFor(el) {
    if (telKodVar(el)) return d10.slice(3);
    var w = el.closest("[mask]"), m = w && w.getAttribute("mask"), tel11 = "0" + d10;
    if (m) { var q = tel11.split(""), o = ""; for (var i = 0; i < m.length && q.length; i++) o += /\d/.test(m.charAt(i)) ? q.shift() : m.charAt(i); return o; }
    var ml = +el.getAttribute("maxlength") || 0, ph = (el.getAttribute("placeholder") || "").replace(/\D/g, "");
    if (ml === 10 || /^5/.test(ph) || /\+90|\(5|^5/.test((el.getAttribute("placeholder") || "").trim()) && !/^0/.test(ph)) return d10;
    return tel11;
  }
  // Kart alanı (numara, ad, son kullanma, güvenlik kodu): sürücü bu kutuların değerine hiç bakmaz ve hiçbir şey yazmaz
  function kartAlani(el) {
    var ham = ((el.getAttribute && (el.getAttribute("autocomplete") || "")) + " " + (el.name || "") + " " + (el.id || "") + " " + (el.placeholder || "")).toLowerCase();
    return /(^|\s)cc-|card.?(number|no|holder|name|owner|cvv|cvc|exp)|kart.?(no|numara|sahibi)|cvv|cvc|ccnumber|cc_number|expir|son kullanma|guvenlik kodu|güvenlik kodu/.test(ham);
  }
  function setVal(el, v) {
    if (!el || kartAlani(el)) return false;
    if (!el || !v || !vis(el) || el.disabled || el.readOnly || done.get(el) || (document.activeElement === el && el.value)) return false;      // odaktaki boş kutuya yazılır (mağaza bir önceki kutudan sonra odağı buraya atabilir)
    done.set(el, 1);
    if (String(el.value || "").replace(/\D/g, "").length > 2 || /[a-zçğıöşü@]/i.test(el.value || "")) return false;        // kullanıcının ya da mağazanın yazdığının üstüne yazma
    var st = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
    st.call(el, v); ["input", "change", "blur"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
    return true;
  }
  function setRaw(el, v) {
    var st = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
    st.call(el, ""); el.dispatchEvent(new Event("input", { bubbles: true }));
    st.call(el, v); ["input", "change", "blur"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
  }
  // Kutunun yanında adı ayrıca yazan alan (liste kutusu select değilse türü okunamayabiliyor: JeansLab ilçe)
  function alanVar(el, rx) {
    var k = el.closest("form,[role=dialog],[aria-modal=true]") || document;
    return [].slice.call(k.querySelectorAll("label,legend,[role=combobox],[aria-haspopup=listbox]")).some(function (e) { return vis(e) && !e.contains(el) && rx.test(fold(String(e.textContent || "").replace(/\*/g, "")).trim()); });
  }
  // Kutuda sınır yazmayan mağazaların ölçülen sınırı (JeansLab, Columbia ve Hotiç'in hatası "en fazla 200" der, doğrulaması 100'den uzununu reddeder)
  var ADRES_EN_COK = { jeanslab: 100, columbia: 100, hotic: 100 };
  function adresSatiri(el, tur, enCok) {
    var m = tur.mahalle || alanVar(el, /^(mahalle|semt|mahalle ?\/ ?semt|mahalle sec(iniz)?)$/), c = tur.ilce || alanVar(el, /^(ilce|ilce sec(iniz)?)$/), i = tur.il || alanVar(el, /^(il|sehir|il sec(iniz)?|sehir sec(iniz)?)$/);
    var md = mah(a.mahalle), icinde = md && (" " + fold(a.adres) + " ").indexOf(" " + md + " mah") >= 0, kur = function (s) { return (m || icinde ? "" : a.mahalle + ", ") + s + (c ? "" : ", " + a.ilce) + (i || c ? "" : " / " + a.il); };
    var v = kur(a.adres), ml = +el.getAttribute("maxlength") || 0, sinir = Math.min(enCok || 1e4, ml || 1e4, ADRES_EN_COK[CFG.store] || 1e4);
    if (v.length > sinir) { var k = adresKisa(a.adres); if (kur(k).length < v.length) { a.adres = k; S.adk = 1; save(); v = kur(k); note("adres kisaltildi: " + v.length + "/" + sinir); } }
    if (v.length > sinir) adresUzun = sinir;      // kesilmez: kullanıcıya bırakılır
    return v;
  }
  var adresUzun = 0;
  // React kutudan çıkıldığını "focusout" ile anlar; kendi "blur" olayımızı görmez ve doğrulama eski hatada kalabilir
  function odakBirak(el) { try { ["focusin", "focusout"].forEach(function (t) { el.dispatchEvent(new FocusEvent(t, { bubbles: true })); }); } catch (e) {} }
  // Adres kutusunun yanında yazan uzunluk hatası: mağazanın istediği en çok karakter (yoksa 0)
  function adresHata(el) {
    for (var k = el.parentElement, d = 0; k && d < 4; d++, k = k.parentElement) {
      if ([].slice.call(k.querySelectorAll("input:not([type=hidden]),textarea,select")).filter(gorunur).filter(function (x) { return x.getAttribute("aria-hidden") !== "true"; }).length > 1) break;      // MUI ölçü için gizli bir ikinci kutu koyar, sayılmaz
      var h = fold(k.innerText || k.textContent || "").match(/(?:en (?:fazla|cok)|maksimum|azami) (\d{2,3}) karakter|(\d{2,3}) (?:karakter|sembol)(?:den|i|unden)? (?:fazla|gec|uzun|daha az)/); if (h) return +(h[1] || h[2]);
    }
    return 0;
  }
  var mah = function (s) { return fold(s).replace(/ (mahallesi|mah|mh)$/, ""); };
  function pickSel(el, name, soft) {
    if (!el || !name || done.get(el)) return 0;
    var os = [].slice.call(el.options || []), want = soft ? mah(name) : fold(name), hit = null;
    os.forEach(function (o) { if (o.value && (soft ? mah(o.text) : fold(o.text)) === want) hit = o; });
    if (!hit && os.length < 2) return 0;                           // seçenekler henüz yüklenmedi (tek seçenekli "Türkiye" kutusu eşleşirse seçilir)
    if (!hit) return -1;
    done.set(el, 1);
    if (String(el.value) !== String(hit.value)) {
      try { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, hit.value); } catch (z) { el.value = hit.value; }      // React/Formik değişikliği görsün
      ["input", "change"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
      var w = el.closest("pz-select"); if (w && w !== el && "value" in w) { try { w.value = hit.value; w.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {} }
    }
    return 1;
  }
  /* Ekranı örten pencere (yeni adres penceresi gibi): ekranın ortasında, üst ve alt yarısında ne olduğuna bakılır. Çerez penceresi sayılmaz:
     o, kutunun kullanıcıya bırakıldığını değiştirmez (cerezOrtuyor ayrıca söyler) */
  var PENCERE = "[role=dialog],[aria-modal=true],.modal.show,dialog[open]", CEREZ = /efilli|cookie|cerez|onetrust/i;
  function sabitKok(e) { var w = null; for (var p = e; p && p.nodeType === 1 && p !== document.body && p !== document.documentElement; p = p.parentElement) if (p.matches(PENCERE) || getComputedStyle(p).position === "fixed") w = p; return w; }
  function ustPencere() {
    try {
      for (var i = 0, y = [0.5, 0.25, 0.75]; i < 3; i++) {
        var w = sabitKok(document.elementFromPoint(innerWidth / 2, innerHeight * y[i])); if (!w || w.id === "dipbu-serit" || w.closest("header,footer,nav")) continue;
        if (CEREZ.test(w.tagName + " " + (w.id || "") + " " + (w.getAttribute("class") || ""))) continue;
        var b = w.getBoundingClientRect(); if (b.width >= innerWidth * 0.6 && b.height >= innerHeight * 0.4) return w;
      }
    } catch (z) {}
    return null;
  }
  function arkada(e, w) { return !!w && !w.contains(e) && !sabitKok(e); }
  /* Doldurulan pencerenin arkasında kalan kutu (FLO, 25 Aralık: "Yeni Adres Ekle" penceresinin altındaki satış sözleşmesi) şimdi sorulmaz ve işaretlenmez;
     pencere kapanınca yeniden bakılır. Adres alanı da arkadaysa önde olan ilgisiz bir penceredir, kural uygulanmaz */
  function arkaKutu(c) {
    var w = ustPencere(); if (!arkada(c, w)) return false;
    return [].slice.call(document.querySelectorAll("input,textarea,select")).some(function (el) { return gorunur(el) && kindOf(el) && !arkada(el, w); });
  }
  // Sipariş düğmesi bu sayfadaysa (Saat&Saat ve Konyalı Saat: tek sayfa, kart bölümü henüz kilitli; FLO: altta sabit çubuk) satış sözleşmesi siparişin son onayıdır:
  // ne işaretlenir ne sorulur, adres adımı sürer. Düğmenin kendisine hiçbir koşulda basılmaz (SIPARIS)
  function siparisVar() {
    if (!/^(saatsaat|konyalisaat|flo)$/.test(CFG.store || "") || CART_RX.test(here())) return false;
    var alt = CFG.store !== "saatsaat";
    return [].slice.call(document.querySelectorAll("button,input[type=submit],[role=button]" + (alt ? ",a" : ""))).some(function (b) { return vis(b) && (alt || !b.closest("header,footer,nav")) && /^(siparisi (tamamla|onayla|ver)|siparis ver|odemeyi (tamamla|onayla)|simdi ode)$/.test(txt(b)); });
  }
  /* Zorunlu sözleşme/bilgilendirme kutusu mu; pazarlama ve ileti izinleri sayılmaz. Döner: kutunun yazısı ya da "" */
  function zorunluKutu(c) {
    if (c.checked || !(vis(c) || vis(c.closest("label") || c.parentElement))) return "";
    var fk = c.closest("form"); if (c.closest("footer,header,nav") || (fk && /bulten|newsletter|abone ol/.test(fold(fk.innerText || "").slice(0, 400)))) return "";
    var lab = fold((c.labels && c.labels[0] ? c.labels[0].innerText : "") + " " + (c.closest("label") ? c.closest("label").innerText : "") + " " + (c.getAttribute("name") || ""));
    if (/sms|e posta|eposta|email|ticari ileti|kampanya|pazarlama|bulten|haberdar|indirim haber|uye ol|uyelik|hesap olustur|beni hatirla|fatura adresim farkli|kurumsal/.test(lab)) return "";
    var must = c.required || /confirm|agreement|sozlesme|contract|kvkk/.test(fold(c.getAttribute("name") || "")) || /okudum|onayliyorum|kabul ediyorum|aydinlatma|on bilgilendirme|mesafeli|sozlesme/.test(lab);
    return must && !soluk(c) ? lab : "";
  }
  // Kullanıcının izin metninde sayılan kutular. Mağaza başka bir şeyi zorunlu tutuyorsa (yaş beyanı gibi) kullanıcı kendisi işaretler
  function tanindi(lab) { return /aydinlatma|bilgilendirme|sozlesme|kosul|kullanim sart|gizlilik|kvkk|6698|(verilerin|verilerimin) korunmasi/.test(lab); }
  /* CFG.onay: 1 kullanıcı "zorunlu kutuları benim adıma işaretle" dedi, 0 demedi (kutular ona bırakılır), yok: eski uygulama (izin tek kutudaydı) */
  function consents(root) {
    [].slice.call((root || document).querySelectorAll("input[type=checkbox]")).forEach(function (c) {
      if (done.get(c)) return;
      var lab = zorunluKutu(c); if (!lab || arkaKutu(c)) return;
      if (rizaMi(lab)) { done.set(c, 1); note("veri onayi kullaniciya birakildi: " + lab.replace(/\s+/g, " ").trim().slice(0, 90)); return; }
      if (CFG.onay === 0) { done.set(c, 1); note("sozlesme kutusu kullaniciya birakildi"); return; }
      if (!tanindi(lab)) { done.set(c, 1); note("taninmayan zorunlu kutu kullaniciya birakildi: " + lab.replace(/\s+/g, " ").trim().slice(0, 90)); return; }
      // Kart adımındaki satış sözleşmesi onayı siparişin son onayıdır: kullanıcı ödemeyi yaparken kendisi işaretler
      if (/mesafeli|on bilgilendirme|satis sozlesmesi/.test(lab) && (payReady() || siparisVar())) return;
      note("kutu isaretlendi (izin " + (CFG.onay === 1 ? "acik" : "sorulmamis") + "): " + lab.replace(/\s+/g, " ").trim().slice(0, 165));
      done.set(c, 1); c.click(); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  }
  /* Düğme görünümlü açılır seçimler (il / ilçe / mahalle): düğmenin üstünde yalnızca etiket yazıyorsa ("İl*") henüz seçilmemiştir */
  function bas(e) {       // bazı bileşenler click değil pointerdown dinler: gerçek dokunuş sırası
    try { ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (t) { var E = /^pointer/.test(t) && window.PointerEvent ? PointerEvent : MouseEvent; e.dispatchEvent(new E(t, { bubbles: true, cancelable: true, view: window, button: 0, pointerType: "mouse", isPrimary: true })); }); } catch (x) {}
    tikla(e);
  }
  var ACILIR = [["ulke", /^(ulke|ulke secin(iz)?)$/, function () { return "Türkiye"; }, false], ["il", /^(il|sehir|il secin(iz)?|sehir secin(iz)?)$/, function () { return a.il; }, false], ["ilce", /^(ilce|ilce secin(iz)?)$/, function () { return a.ilce; }, false], ["mahalle", /^(mahalle|semt|mahalle secin(iz)?|semt secin(iz)?)$/, function () { return a.mahalle; }, true]];
  function acilirlar() {
    return [].slice.call(document.querySelectorAll("button,[role=combobox],[role=button][aria-haspopup=listbox]")).filter(function (e) {
      if (!vis(e) || e.closest("header,footer,nav,#dipbu-serit") || e.tagName === "SELECT") return false;
      return e.getAttribute("aria-haspopup") || e.getAttribute("role") === "combobox" || e.getAttribute("aria-expanded") != null || e.querySelector("svg");
    }).map(function (e) {
      var t = fold((e.innerText || e.textContent || "").replace(/\*/g, ""));
      // MUI seçim kutusu boşken yazısızdır; adı ayrı etikettedir (aria-labelledby)
      if (!t.replace(/[\s\u200b]/g, "") && e.getAttribute("aria-labelledby")) { var lb = document.getElementById(e.getAttribute("aria-labelledby").split(" ")[0]); if (lb && lb !== e) t = fold((lb.textContent || "").replace(/\*/g, "")); } for (var i = 0; i < ACILIR.length; i++) if (ACILIR[i][1].test(t)) return { el: e, tur: ACILIR[i] }; return null; }).filter(Boolean);
  }
  // Düğme olmayan, düz kutudan yapılmış il / ilçe / mahalle seçimi (FLO): kutuda henüz yalnızca alanın adı yazar. Adres kutusu olan formda aranır
  function icteki(kok, uy) { var l = [].slice.call(kok.querySelectorAll("li,div,span,p,a,button")).filter(function (o) { return vis(o) && uy(o.textContent || ""); }); return l.filter(function (o) { return !l.some(function (x) { return x !== o && o.contains(x); }); })[0] || null; }
  function kutular() {
    if (CFG.store !== "flo") return [];
    var ad = [].slice.call(document.querySelectorAll("input,textarea")).filter(function (e) { return gorunur(e) && kindOf(e) === "adres"; })[0];
    var kok = ad && (ad.closest("form,[role=dialog],[aria-modal=true],[class*=modal],[class*=Modal]") || null); if (!kok) return [];
    var o = []; ACILIR.forEach(function (x) {
      var e = icteki(kok, function (t) { return x[1].test(fold(t)); });
      if (e) o.push({ el: e, tur: x, kok: kok });
    });
    return o;
  }
  // 1: bir seçim yapıldı · 0: seçilecek bir şey yok · -2: sıradaki kutu henüz açılmıyor (bekle) · -1: değer listede bulunamadı
  async function acilirDoldur() {
    var l = acilirlar(); if (!l.length) l = kutular(); if (!l.length) return 0;
    var x = l[0], e = x.el, deger = x.tur[2](), soft = x.tur[3];
    if (e.disabled || e.getAttribute("aria-disabled") === "true" || e.hasAttribute("data-disabled")) return -2;
    if (done.get(e) > 2) return -1;
    done.set(e, (done.get(e) || 0) + 1);
    bas(e); await sleep(200);
    var want = soft ? mah(deger) : fold(deger);
    var sec = function () { return [].slice.call(document.querySelectorAll("[role=option],[role=listbox] li,[cmdk-item],[data-radix-collection-item]")).filter(function (o) { return vis(o) && (soft ? mah(o.textContent) : fold(o.textContent)) === want; })[0] || (x.kok ? icteki(x.kok, function (t) { return (soft ? mah(t) : fold(t)) === want; }) : null); };
    var hit = await gorene(sec, 600);
    if (!hit) {        // uzun listede arama kutusu olabilir
      var ara = [].slice.call(document.querySelectorAll("[role=listbox] input,[cmdk-input],[data-radix-popper-content-wrapper] input,[role=dialog] input[type=search]")).filter(vis)[0];
      if (ara) { setRaw(ara, deger); await sleep(200); hit = await gorene(sec, 700); }
    }
    if (!hit) hit = await gorene(sec, 1000);
    if (hit) { try { hit.scrollIntoView({ block: "center" }); } catch (z) {} bas(hit); note("listeden secildi: " + want); await sleep(400); await sakin(8000); return 1; }
    try { document.activeElement && document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); } catch (z) {}
    note("listede yok: " + x.tur[0] + " " + want); return -1;
  }
  var SECENEK = "[role=option],[role=listbox] li,.selection-li,ul[class*=select] li,ul[class*=option] li,[class*=dropdown] li,[class*=Dropdown] li,[cmdk-item],[data-radix-collection-item]";
  async function listedenSec(x) {
    var e = x.el;
    if (e.disabled) return -2;
    if ((done.get(e) || 0) > 2) return -1;
    done.set(e, (done.get(e) || 0) + 1);
    bas(e); try { e.focus(); } catch (z) {} await sleep(200);
    var want = x.soft ? mah(x.v) : fold(x.v);
    var bul = function () { return [].slice.call(document.querySelectorAll(SECENEK)).filter(function (o) { return vis(o) && (x.soft ? mah(o.textContent) : fold(o.textContent)) === want; })[0]; };
    var hit = await gorene(bul, 1800);
    if (hit) { try { hit.scrollIntoView({ block: "center" }); } catch (z) {} bas(hit); await sleep(400); await sakin(8000); note("listeden secildi: " + want); return e.value ? 1 : -1; }
    note("listede yok: " + want); return [].slice.call(document.querySelectorAll(SECENEK)).filter(vis).length ? -1 : -2;
  }
  /* Mağaza "Bu alanı doldurmak zorunludur" diyor ama kutu yukarıdaki yollarla tanınmadı (Puma, geniş ekran, 24 Aralık: şehir, ilçe, mahalle boş kaldı,
     ilerleme düğmesine boşuna basıldı). Hata yazısının kendi kutusundaki il / ilçe / mahalle bulunur; başka alana dokunulmaz */
  var ZORUNLU = /^(bu alan(i|in)? (doldur(mak|ulmasi) )?(zorunlu|gerekli)(dur|dir)?|zorunlu( bir)? alan(dir)?|(bu alan )?bos (birakilamaz|gecilemez))$/;
  function eksikAlanlar() {
    var o = [];
    [].slice.call(document.querySelectorAll("body *")).forEach(function (e) {
      if (e.childElementCount || (e.textContent || "").length > 80 || !ZORUNLU.test(fold(e.textContent)) || !vis(e) || e.closest("header,footer,nav,#dipbu-serit") || panelde(e)) return;
      for (var k = e.parentElement, d = 0; k && k !== document.body && d < 5; k = k.parentElement, d++) {
        if ([].slice.call(k.querySelectorAll("*")).filter(function (x) { return !x.childElementCount && ZORUNLU.test(fold(x.textContent)) && vis(x); }).length > 1) return;      // birden çok alanı saran kutu: hangisi olduğu belli değil
        var se = k.querySelector("select"), t = fold([].slice.call(k.querySelectorAll("label,legend,[class*=label]")).map(function (x) { return x.textContent; }).join(" ") + " " + (se && se.options[0] ? se.options[0].text : "") + " " + (se ? se.name + " " + se.id : ""));
        var tip = /mahalle|semt|neighbou?rhood/.test(t) ? "mahalle" : /ilce|township|county/.test(t) ? "ilce" : /(^| )(il|sehir|city|region|region id)( |$)/.test(t) ? "il" : "";
        if (tip) { if (!o.some(function (x) { return x.tip === tip; })) o.push({ tip: tip, k: k, se: se }); return; }
      }
    });
    return ["il", "ilce", "mahalle"].map(function (t) { return o.filter(function (x) { return x.tip === t; })[0]; }).filter(Boolean);
  }
  var eksikN = {};
  // Sıradaki eksik alanı doldurur: 1 seçildi, 0 yapılacak bir şey yok
  async function eksikDoldur() {
    var x = eksikAlanlar().filter(function (y) { return (eksikN[y.tip] || 0) < 3; })[0]; if (!x || !a) return 0;
    eksikN[x.tip] = (eksikN[x.tip] || 0) + 1;
    var yum = x.tip === "mahalle", ad = yum ? a.mahalle : a[x.tip], es = yum ? mah : fold, want = es(ad); if (!want) return 0;
    var uy = x.se && [].slice.call(x.se.options).filter(function (o) { return o.value && es(o.text) === want; });
    if (uy && uy.length === 1 && x.se.value !== uy[0].value) { done.delete(x.se); if (pickSel(x.se, ad, yum) === 1) { note("eksik alan dolduruldu: " + x.tip); await sleep(400); await sakin(8000); return 1; } }
    var ac = [].slice.call(x.k.querySelectorAll("[role=combobox],[aria-haspopup],button,input:not([type=hidden]),[class*=select]")).filter(function (e) { return vis(e) && e.tagName !== "SELECT"; })[0]; if (!ac) return 0;
    bas(ac); try { ac.focus(); } catch (z) {}
    var hit = await gorene(function () { return [].slice.call(document.querySelectorAll(SECENEK)).filter(function (o) { return vis(o) && es(o.textContent) === want; })[0]; }, 1800);
    if (!hit) { note("eksik alan bulunamadi: " + x.tip); return 0; }
    try { hit.scrollIntoView({ block: "center" }); } catch (z) {} bas(hit); note("eksik alan listeden secildi: " + x.tip); await sleep(400); await sakin(8000); return 1;
  }
  // Ödeme bölümüne gelindi mi (kart alanı ya da kart yazıları): buradan sonra "devam" türü hiçbir düğmeye basılmaz
  function kartVar() {
    var ki = [].slice.call(document.querySelectorAll('input[autocomplete^="cc-"],input[name^="cc-"]')).filter(vis);
    if (ki.length && ki.every(soluk)) return false;            // kart bölümü henüz kilitli
    var b = fold([].slice.call(document.querySelectorAll("main,form,section,[class*=checkout],[class*=payment],[id*=payment]")).filter(vis).map(function (e) { return e.innerText || ""; }).join(" ").slice(0, 20000));
    return /kart numarasi|kart uzerindeki (isim|ad)|kart sahibi|son kullanma tarihi|guvenlik kodu|cvv|cvc/.test(b);
  }
  // Telefonla giriş / üye ol duvarı (şifre kutusu yok): numara yazılırsa mağaza SMS kodu gönderir, kullanıcıya bırakılır
  // Üyeliksiz yol: düğmede açıklama da yazıyorsa (Sportive: "Üye Olmadan Devam Et" + "Üye olmadan tek adımda…") yazının kendisi bulunur, onu saran tıklanır kutuya basılır
  function misafirBul() {
    var b = findBtn(document, GUEST); if (b) return b;
    var y = [].slice.call(document.querySelectorAll("body *")).filter(function (e) { return !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|H1)$/.test(e.tagName) && (e.textContent || "").length < 60 && GUEST.test(txt(e)) && vis(e) && !panelde(e) && !e.closest("header,footer,nav,#dipbu-serit"); });
    for (var i = 0; i < y.length; i++) {
      var k = y[i].closest("button,a,pz-button,[role=button],[role=tab],label"); if (k && (k.textContent || "").length < 250 && !k.disabled) return k;
      if (getComputedStyle(y[i]).cursor === "pointer") return y[i];
    }
    return null;
  }
  /* Kişisel verinin işlenmesine ya da yurt dışına aktarılmasına açık rıza: kullanıcı bunu da kapsayan izni verdiyse (CFG.riza, app.js MKUTU 30 Aralık) mağazanın
     ilerlemek için istediği kutu onun adına işaretlenir (rizaVer); vermediyse hiçbir mağazada işaretlenmez, ona bırakılır.
     "Aydınlatma metnini okudum" bilgilendirmedir, rıza sayılmaz */
  function rizaMi(t) {
    return /yurt ?disi|yurt ?ici\w*\W+(\w+\W+)?disi|acik riza/.test(t) || (/kisisel veri/.test(t) && /(islenmesi|aktarilmasi|paylasilmasi|aktarimi)/.test(t) && /(onay|izin|kabul|muvafakat|riza)/.test(t) && !/aydinlatma/.test(t)) ||
      // "Aydınlatma metni kapsamında kişisel verilerimin işlenmesine izin veriyorum": metin okundu demiyor, veri için izin istiyor
      /verilerimin\W+(?:(?!aydinlatma|metn|okudum)\w+\W+){0,8}(islenmesi|aktarilmasi|paylasilmasi|aktarimi)\w*\W+(?:(?!aydinlatma|metn|okudum)\w+\W+){0,8}(onay|izin|kabul|muvafakat|riza)/.test(t);
  }
  function rizaYazi(c) { return fold((c.labels && c.labels[0] ? c.labels[0].innerText : "") + " " + ((c.closest("label") || c.parentElement || {}).innerText || "")); }
  function rizaKutusu(root) {
    return [].slice.call((root || document).querySelectorAll("input[type=checkbox]")).filter(function (c) { var t; return !c.checked && !c.disabled && (vis(c) || vis(c.closest("label") || c.parentElement)) && !c.closest("header,footer,nav") && rizaMi(t = rizaYazi(c)) && !/ticari ileti|pazarlama|kampanya|bulten/.test(t) && !arkaKutu(c); })[0] || onayKutusu(root);
  }
  // Bir kutu bir kez işaretlenir; tutmazsa kullanıcıya bırakılır. İleti ve üyelik izni karışık kutuya, tanınmayan kutuya (yaş beyanı) dokunulmaz
  function rizaVer(c) {
    if (CFG.riza !== 1 || CFG.onay !== 1 || CFG.dry || c.__dipbuRiza) return false;
    var t = rizaYazi(c); if (!rizaMi(t) || /ticari ileti|pazarlama|kampanya|bulten|sms|haberdar|uye ol|uyelik/.test(t)) return false;
    c.__dipbuRiza = 1; c.click(); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
    note("veri onayi isaretlendi (izin acik): " + t.replace(/\s+/g, " ").trim().slice(0, 150)); return true;
  }
  function onayKutusu(root) { return [].slice.call((root || document).querySelectorAll("input[type=checkbox]")).filter(function (c) {
    var l = !c.disabled && zorunluKutu(c); return l && (CFG.onay === 0 || !tanindi(l)) && !(/mesafeli|on bilgilendirme|satis sozlesmesi/.test(l) && (payReady() || siparisVar())) && !arkaKutu(c);      // siparişin son onayı: beklenmez, kullanıcı öderken işaretler
  })[0] || null; }
  function rizaZorunlu(c) { return !!c && ((CFG.onay === 0 && !rizaMi(rizaYazi(c))) || CFG.store === "sportive" || c.required || c.getAttribute("aria-required") === "true" || !!c.closest("[v-required]") || /\*|zorunlu/.test(((c.labels && c.labels[0]) || c.closest("label") || {}).textContent || "")); }
  // Mağazanın çerez penceresi onay kutusunu örtüyor mu (M&S). Çerez seçimi kullanıcınındır: pencereye dokunulmaz, önce onu kapatması söylenir
  function cerezOrtuyor(c) {
    try {
      var r = (vis(c) ? c : c.closest("label") || c.parentElement).getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      for (; e && e !== document.body && e !== document.documentElement && !e.contains(c); e = e.parentElement) {
        if (/efilli|cookie|cerez|onetrust|cookiebot/i.test(e.tagName + " " + (e.id || "") + " " + (e.getAttribute("class") || "")) || /cerez/.test(fold((e.textContent || "").slice(0, 3000)))) return true;
      }
    } catch (z) {}
    return false;
  }
  function rizaSoz(c, bas) {
    try { c.scrollIntoView({ block: "center" }); } catch (z) {}
    var cz = cerezOrtuyor(c); note("veri onayi bekleniyor" + (cz ? " (cerez penceresi ustunde)" : ""));
    bas += cz ? "Önce çerez penceresini kapat. " : "";
    if (!rizaMi(rizaYazi(c))) return bas + "Mağazanın zorunlu kutuları senin onayın: okuyup işaretle, sonra " + (CFG.dvm ? "Devam et'e bas." : "mağazanın düğmesine bas.");
    return bas + (/disi/.test(rizaYazi(c)) ? "Yurt dışına veri aktarımı" : "Kişisel veri") + " onayı senin kararın: okuyup " + (CFG.onay === 0 && [].slice.call(document.querySelectorAll("input[type=checkbox]")).some(function (x) { return x !== c && !x.checked && !x.disabled && (vis(x) || vis(x.closest("label") || x.parentElement)) && !x.closest("header,footer,nav") && zorunluKutu(x); }) ? "öteki zorunlu kutularla birlikte " : "") + "işaretle, sonra " + (CFG.dvm ? "Devam et'e bas." : "mağazanın düğmesine bas.");
  }
  function girisDuvari() {
    var dg = [].slice.call(document.querySelectorAll("button,a,pz-button,[role=button],[role=tab]")).filter(function (b) { return vis(b) && !b.closest("header,footer,nav") && /^(giris|giris yap|uye ol|uye girisi|kayit ol|sms ile giris|telefon ile giris)$/.test(txt(b)); });
    if (!dg.length) return false;
    // Ödeme sayfasında kayıtlı adres ya da "ödeme adımına geç" görünüyorsa giriş duvarı değildir (sayfa altındaki giriş/üye ol bağlantıları sayılmaz)
    if (a && fold((document.body && document.body.innerText) || "").indexOf(fold(a.adres).slice(0, 14)) >= 0) return false;
    if (findBtn(document, GO)) return false;
    return ![].slice.call(document.querySelectorAll("input,textarea,select")).some(function (el) { return gorunur(el) && /^(ad|soyad|adsoyad|adres|il|ilce|ilyazi|ilceyazi)$/.test(kindOf(el)); });
  }
  /* Dagi (30 Aralık): adreste posta kodu yoksa kutusu boş kalıyor, "doldurulacak alan var" sanılıp kart ekranı açıkken 15 sn beklenip "Adresini kontrol et" deniyordu.
     Mağazanın zorunlu saymadığı posta kodu kutusu boş geçilir */
  function pkZorunlu(el) { return kindOf(el) === "pk" && (el.required || el.getAttribute("aria-required") === "true"); }
  function pkGecilir(el) { return !!a && !a.pk && kindOf(el) === "pk" && !pkZorunlu(el); }
  // Kart bölümü göründüğü hâlde adres formu hâlâ açık mı: "Kaydet" düğmesi olan form kaydedilmeden kart adımı sayılmaz.
  // Tek sayfalık ödemede (Shopify: Dagi) adres kutuları dolu olarak açık kalır, kaydet düğmesi yoktur: kutular doluysa ve
  // birkaç tur yapılacak iş kalmadıysa (kargo da seçildiyse) kart adımıdır
  var ADKAYDET = /^(kaydet|ekle|adresi (kaydet|ekle)|kaydet ve devam( et)?|adres ekle ve devam et)$/;
  function adresAcik(idle) {
    var l = [].slice.call(document.querySelectorAll("input,textarea")).filter(function (el) { return gorunur(el) && kindOf(el) === "adres"; });
    // Saat&Saat: fatura formu teslimat kapandıktan sonra da açık kalır, kart adımını gizlemesin
    if (CFG.store === "saatsaat" && document.querySelector("form#shipping_address")) l = l.filter(function (el) { return !el.closest("form#billing_address"); });
    if (!l.length) return false;
    return l.some(function (el) { return !el.value; }) || !!findBtn(document, ADKAYDET) || !!acikPencere() || idle < 7;
  }
  // Açık pencere (kargo seçimi, adres formu): ilerleme düğmesi önce onun içinde aranır
  function acikPencere() { return [].slice.call(document.querySelectorAll(".modal.show,[role=dialog][aria-modal=true],[aria-modal=true]")).filter(function (d) { return vis(d) && d.querySelector("input,select,textarea"); }).pop() || null; }
  // Tek seçenekli ülke kutusu (yalnızca Türkiye): seçili görünmese de başka seçenek yoktur, ilerlemeyi durdurmaz
  function tekUlke(el) { if (el.tagName !== "SELECT" || kindOf(el) !== "ulke") return false; var o = [].slice.call(el.options).filter(function (x) { return x.value; }); return o.length === 1 && fold(o[0].text) === "turkiye"; }
  function pencereKapat(ic) {
    var w = ic.closest("[role=dialog],[aria-modal=true],pz-modal,[class*=modal],[class*=Modal]");
    for (var f = ic; !w && f && f !== document.body; f = f.parentElement) if (getComputedStyle(f).position === "fixed") w = f;
    if (!w) return false;
    for (var p = ic.parentElement; p && p !== document.body; p = p === w ? null : p.parentElement) {
      var x = [].slice.call(p.querySelectorAll("button,[role=button]")).filter(function (b) { return vis(b) && !panelde(b) && (/(^|[-_ ])close([-_ ]|$)/i.test(String(b.className)) || /^(kapat|×|x)$/.test(txt(b))); })[0];
      if (x) { x.click(); return true; }
    }
    return false;
  }
  // Kargo seçenekleri; fatura tipi ve adres seçimleri sayılmaz
  function kargoSec() { return [].slice.call(document.querySelectorAll('input[type=radio][name*="shipping" i],input[type=radio][name*="kargo" i],input[type=radio][name*="cargo" i],input[type=radio][name*="delivery" i]')).filter(function (r) { return (vis(r) || vis(r.closest("label") || r.parentElement)) && !/invoice|fatura|_address|kurumsal|bireysel|company/i.test(r.name + " " + ((r.closest("label") || r.parentElement || {}).innerText || "")); }); }
  // Seçeneğin kendi kutusu: aynı grubun başka seçeneğini içermeyen en geniş kutu
  function kargoKutu(r) { var k = r.closest("label") || r.parentElement; while (k.parentElement && k.parentElement !== document.body && [].slice.call(k.parentElement.querySelectorAll("input[type=radio]")).every(function (x) { return x === r || x.name !== r.name; }) && (k.parentElement.textContent || "").length < 400) k = k.parentElement; return k; }
  // Kargo ücreti: "ücretsiz" 0 sayılır. Mağazadan teslim adrese gönderim değildir; ücreti okunamayanla birlikte en sona kalır (1e9)
  function kargoFiyat(r) {
    var t = String(kargoKutu(r).innerText || kargoKutu(r).textContent || ""), f = fold(t);
    if (/magazadan|magazada|teslim al|gel al|teslim(at)? noktasi|kargomat/.test(f)) return 1e9;
    // "3.500 TL üzeri ücretsiz" koşuldur, ücret değildir
    var l = t.replace(/\d[\d.,]*\s*(tl|₺)\s*(ve\s+)?(üzeri|üstü)[^\n]*/gi, " ").match(/(?:₺\s*)?\d{1,3}(?:\.\d{3})*(?:,\d{2})?\s*(?:tl|₺)|₺\s*\d{1,3}(?:\.\d{3})*(?:,\d{2})?/gi);
    if (l) return Math.min.apply(null, l.map(function (x) { return parseFloat(x.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".")); }));
    return /ucretsiz|bedava/.test(f) && !/uzeri|ustu/.test(f) ? 0 : 1e9;
  }
  /* Mağaza (ya da hazırlık) pahalı teslimatı seçili getirdiyse (M&S 24 Aralık: "Ertesi Gün 149,99" seçiliydi, standart 99,99) adrese gönderilen en ucuz
     seçenek seçilir; sepette yazan kargo budur. Bir kez yapılır; kullanıcının kendi seçimine dokunulmaz, ücreti okunamayan seçenekte bir şey yapılmaz */
  function ucuzKargo() {
    try { if (S.ucuzKargo || CFG.dry || sessionStorage.getItem("dipbuKargoEl") === CFG.run) return null; } catch (e) {}
    var l = kargoSec().filter(function (r) { return !r.disabled; }), se = l.filter(function (r) { return r.checked && kargoFiyat(r) < 1e9; })[0]; if (!se) return null;
    var g = l.filter(function (r) { return r.name === se.name; }), en = g.slice().sort(function (x, y) { return kargoFiyat(x) - kargoFiyat(y); })[0];
    return kargoFiyat(en) < kargoFiyat(se) ? en : null;
  }

  // Mağaza adres formunda hangi bilgiyi kabul etmedi (FLO: "Lütfen geçerli bir telefon numarası giriniz.")
  function kabulEtmedi() {
    var l = [].slice.call(document.querySelectorAll("body *")).filter(function (e) { return !e.childElementCount && (e.textContent || "").length < 140 && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|LABEL)$/.test(e.tagName) && vis(e) && !panelde(e) && !e.closest("header,footer,nav,#dipbu-serit"); }).map(function (e) { return fold(e.textContent); });
    var v = function (ad) { return l.some(function (t) { return new RegExp("gecerli (bir )?" + ad + "|" + ad + "[a-z]*( numara[a-z]*)?( adres[a-z]*)? (gecersiz|hatali|gecerli degil|yanlis)").test(t); }); };
    return v("(cep )?telefon") ? "Telefon numaranı" : v("e ?posta") ? "E-postanı" : "";
  }
  async function stepCheckout() {
    var idle = 0, said = "", miss = 0, dry = [], bekleme = 0, pmSay = 0, uyeB = 0, basilan = new WeakSet();
    var say = function (c) { if (said !== c) { said = c; post(c); } };
    // Mağaza kod isteyecek: kullanıcı kodu girip onaylayınca sıradaki adımın geldiğini siparis-izle.js görür ve sürücüyü sürdürür. a: adres kutusu durulurken zaten açıktı
    var kodBekle = function (yazi) {
      if (CFG.dry || !CFG.dvm || !/onay kodu|kod gonder|kodu gir|kod gelirse/.test(fold(yazi))) return;
      try { sessionStorage.setItem("dipbuKod", JSON.stringify({ m: CFG.store, a: [].slice.call(document.querySelectorAll("input,textarea")).some(function (x) { return gorunur(x) && kindOf(x) === "adres"; }) ? 1 : 0 })); } catch (e) {}
    };
    var dur = function (kod, yazi, yer) { devamYeri(yer || "pay"); S.step = "done"; save(); kodBekle(yazi); say(kod); say("manual");
      // Eksik ürün en üstte ve kırmızı (Bahadır soluk yazıyı görmedi, 29 Aralık); altında durma yazısı, bedeni Dipbu'da yazmayan ürün, tutar farkı (GAP, M&S, FLO'da durma yazısı bunları örtüyordu)
      var eks = eksikSoz(), ek = [eks, yazi, hizliSoz("dipbuTek"), tutarFarki() || hizliSoz("dipbuFark")].filter(Boolean); if (ek.length) banner(ek.join("\n"), eks ? "bad" : ""); note("durdu: " + kod + " " + here()); };
    if (OTO && S.step !== "done") banner("Ödemeye geçiliyor");
    // Yalnızca sepet istendi (kayıtlı adres yok): mağazanın sepet sayfasında durulur, ödeme adımına geçilmez
    if (CFG.sadeceSepet) {
      if (!CART_RX.test(here()) && CFG.cart && !S.sepeteGitti) { S.sepeteGitti = 1; save(); location.assign(new URL(CFG.cart, location.origin).href); return; }
      // "Ürünlerin sepette" yalnız hepsi mağazanın sepetinde görüldüyse yazılır
      if (S.it.every(function (x) { return x.st === "var"; })) { dur("cart", ""); return; }
      if (EMPTY.test(fold((document.body && document.body.innerText) || "")) && !silDugmeleri().length) { S.it.forEach(function (x) { if (x.st !== "err") { x.st = "err"; x.err = "Mağazanın sepetinde görünmüyor"; } }); return bosBitir(true); }
      dur("stuck", S.it.some(function (x) { return x.st !== "err" && x.st !== "var"; }) ? "Sepetini kontrol et, ürün doğrulanamadı." : ""); return;
    }
    // Sepeti uygulamanın servis yolu kurduysa (eski sürümler ölçü düğmesinin ürününü ekleyebiliyordu) Madame Coco'da ürün ödeme başında denetlenir
    // Yanıt gecikirse (28 Aralık: sayfa açılırken 15 sn) en çok 4 sn beklenir, denetim arkada sürer ve yanıt gelmediyse yinelenir. Kanıtlanmadan kart adımı sayılmaz
    var akiVar = CFG.basla === "pay" && CFG.store === "madamecoco" && !S.akiPay && !CFG.dry, akiSon, akiSay = 0;
    var akiSor = function () { akiSay++; akiSon = undefined; return akiDenetle().catch(function () { return null; }).then(function (x) { akiSon = x; note("odeme basi urun denetimi: " + JSON.stringify(x)); if (x && x.every(function (y) { return y === true; })) { S.akiPay = 1; save(); } }); };
    var akiYanlis = function () { if (!akiVar || !akiSon || !akiSon.some(function (x) { return x === false; })) return false; dur("manual", "Mağazanın sepetine başka ürün girdi. Ödeme yapma: sepetten sil, Dipbu'dan yeniden dene.", "cart"); return true; };
    if (akiVar) { await Promise.race([akiSor(), sleep(4000)]); if (akiYanlis()) return; }
    // Tur 0,4 sn: aşağıdaki sayaçlar (idle, bekleme, miss) tur sayar
    for (var n = 0; n < 450; n++) {
      await sleep(400);
      if (akiYanlis()) return;
      if (akiVar && !S.akiPay && akiSon !== undefined && akiSay < 3) akiSor();
      // Sayfa yükleniyor ya da istek bekliyor: hiçbir şeye dokunma (en çok ~45 sn)
      if (mesgul()) { if (++bekleme > 115) { dur("stuck", "Mağazanın sayfası yanıt vermiyor."); return; } continue; }
      bekleme = 0;
      if (S.kodDur) { dur("manual", S.kodDur); return; }
      // Mağaza bir onay kodu gönderdiyse (SMS / e-posta) kodu kullanıcı girer
      if (kodYazisi() || [].slice.call(document.querySelectorAll('input[autocomplete="one-time-code"],input[name="code"],input[name*="otp" i]')).some(function (x) { return gorunur(x) && !kapaliKutu(x); })) {
        dur("manual", "Mağaza onay kodu gönderdi. Kodu gir."); return;
      }
      // Mağaza telefonu ya da e-postayı kayıtlı üyeye ait sayıp misafir siparişi reddettiyse beklenmez: nedeni söylenip bırakılır
      var uye = ""; try { uye = sessionStorage.getItem("dipbuUye") || ""; } catch (e) {}      // mağazanın servisi söylediyse (Madame Coco)
      // Servis "kayıtlı" dese de sayfadaki misafir formu kabul edebiliyor (M&S): misafir düğmesi varsa önce o denenir, yoksa durulur
      var uyeDur = uye === "1" && !S.misafir && !misafirBul();
      if (uyeDur && ++uyeB < 9) continue;
      if (uyeDur || /ayni (telefon numarasina|e ?posta adresine) sahip (aktif )?kullanici|(telefon numarasi|e ?posta adresi) sistemimizde kayitli/.test(fold((document.body && document.body.innerText) || "").slice(0, 20000))) {
        dur("manual", "Telefonun ya da e-postan bu mağazada kayıtlı. Giriş yap.", "cart"); return;
      }
      // Mağazanın güvenlik doğrulaması (Cloudflare, reCAPTCHA vb.) devreye girdiyse sürücü onu aşmaya çalışmaz: kullanıcıya bırakır
      if (guvenlikVar()) {
        dur("manual", "Mağaza güvenlik doğrulaması istiyor."); return;
      }
      var uk = ucuzKargo();
      if (uk) { note("ucuz kargo secildi: " + kargoFiyat(uk)); S.ucuzKargo = 1; save(); clickEl(uk); say("ship"); await sleep(600); await sakin(15000); idle = 0; continue; }
      var pr = payReady() || kartVar();
      if (a && !CFG.dry && !S.adYaz && !S.adGor) adresYazili();
      // Kart kutusu görünmüyor ve "Kaydet ve devam et" duruyorsa önceki adımdayız (Koton: ödeme bölümü kargo adımında da sayfada yazıyor)
      if (pr && !kartKutusu() && findBtn(document, /^kaydet ve devam( et)?$/)) pr = false;
      var ahk = pr && a && !CFG.dry ? [].slice.call(document.querySelectorAll("input,textarea")).filter(function (x) { return gorunur(x) && kindOf(x) === "adres" && x.value; })[0] : null;
      var left = pr && a && !CFG.dry ? [].slice.call(document.querySelectorAll("input,textarea,select")).filter(function (el) { return gorunur(el) && !done.get(el) && kindOf(el) && !el.value && !pkGecilir(el); }).length + acilirlar().length + (adresAcik(idle) ? 1 : 0) : 0;
      if (ahk && (adresUzun || (ahk.__dipbuAh || 0) < 2 && adresHata(ahk))) left++;      // tek sayfalık ödemede (Dagi) adres kutusu hata veriyorsa kart adımı sayılmaz
      // Kart bölümü göründü ama teslimat adresi henüz eklenmemiş ("Adres ekle"): önce adres eklenir
      if (pr && a && !CFG.dry && !left && !adresYazili()) {
        var nb0 = yeniAdresBtn();
        if (nb0 && idle < 4) { idle++; continue; }      // kayıtlı adres listesi geç çizilebilir: hemen yeni adres açılmaz
        if (nb0 && basBir(nb0, "adres-ekle")) { say("addr"); await sleep(600); await sakin(15000); idle = 0; continue; }
      }
      // Kart bölümü kapalıysa bir kez açılır (yalnızca başlığa basılır; kart yazılmaz, sipariş düğmesine basılmaz)
      if (pr && !left && !S.kartAc && !CFG.dry) { var kb = kartBasligi(); if (kb && ![].slice.call(document.querySelectorAll('input[name*="card_number" i],input[autocomplete="cc-number"]')).some(vis)) { S.kartAc = 1; save(); kb.click(); note("kart bolumu acildi"); await sleep(600); await sakin(8000); continue; } }
      // Adresi biz yazmadık, sayfada da göremedik. Sayfada düzenlenebilen kayıtlı bir adres varsa (Slazenger: "Yeni adres" düğmesi yok, yalnız "Düzenle")
      // sipariş eski adrese gidebilir: ödemeye hazır denmez, kullanıcı seçer. Adres hiç yazmıyorsa yalnızca hatırlatılır
      var gorulmedi = false;
      if (pr && !left && a && !CFG.dry && !S.adYaz && !S.adGor && !adresYazili()) {
        var co1 = ""; try { co1 = sessionStorage.getItem("dipbuCo") || ""; } catch (e) {}
        if (co1 !== "1") {
          gorulmedi = true;
          if (yeniAdresBtn() || kayitliAdres()) { if (idle < 6) { idle++; continue; } note("baska adres kayitli"); S.adKontrol = 1; dur("manual", "Mağazada başka bir adres kayıtlı. Teslimat adresini kontrol et."); return; }
          note("adres gorulmedi");
        }
      }
      if (pr && !left && akiVar && !S.akiPay) {      // Madame Coco: sepetteki ürün hâlâ kanıtlanamadı
        if (akiSon === undefined) continue;
        S.akiPay = 1; dur("manual", "Sepetteki ürün doğrulanamadı. Adını ve fiyatını kontrol et" + (CFG.dvm ? ", doğruysa Devam et'e bas." : ".")); return;
      }
      if (pr && !left) { S.step = "done"; save(); if (S.it.some(function (x) { return x.st === "err" || x.st === "ok?"; })) report(true); say("pay"); note("kart adimi"); var es = document.getElementById("dipbu-serit"); if (es && !S.it.some(function (x) { return x.st === "err" || x.st === "ok?"; })) es.remove(); var tf = tutarFarki(); if (tf) note("tutar farki yazildi"); var eks1 = eksikSoz(), ks = [eks1, hizliSoz("dipbuTek")].filter(Boolean).join("\n"); if (tf || gorulmedi || S.tcBos || ks) banner([ks, tf, gorulmedi ? "Teslimat adresini kontrol et." : "", S.tcBos ? "T.C. kimlik numarası boş bırakıldı. Mağaza isterse adresini düzenleyip yazabilirsin." : ""].filter(Boolean).join("\n"), eks1 ? "bad" : ""); if (CFG.dry) { dry.push("kart adimi"); window.__dipbuDry = dry; } return; }
      if (EMPTY.test(fold((document.body && document.body.innerText) || "").slice(0, 3000)) && CART_RX.test(here())) { dur("manual"); banner("Mağazanın sepeti boş görünüyor.", "bad"); return; }
      var acted = false;
      // Ekran dışına atılmış şifre kutusu (Saat&Saat: tarayıcının kendiliğinden doldurmasına karşı, top:-6000px) giriş duvarı değildir
      var pw = [].slice.call(document.querySelectorAll("input[type=password]")).filter(function (x) { return vis(x) && x.getBoundingClientRect().bottom + (window.pageYOffset || 0) > -500; })[0];
      // Giriş formu: kutuları beklenmez, yalnız e-postası yazılır. Şifre kutusu ekran dışında olsa da (Saat&Saat) form giriş formudur; içinde adres varsa sayılmaz
      var gf = pw ? pw.form : ([].slice.call(document.querySelectorAll("input[type=password]")).filter(function (x) { return vis(x) && x.form && ![].slice.call(x.form.elements).some(function (el) { return gorunur(el) && /^(ad|soyad|adsoyad|adres|il|ilce)$/.test(kindOf(el)); }); })[0] || {}).form;
      var gb = misafirBul();
      // Üyeliksiz form açıldı (adres değişmeden, Sportive): e-posta kutusu giriş formunun dışında duruyorsa giriş duvarı değildir, düğmeye yeniden basılmaz
      var mf = (S.misafir || CFG.store === "sportive") && [].slice.call(document.querySelectorAll("input")).some(function (x) { return gorunur(x) && kindOf(x) === "eposta" && !(x.form && x.form.querySelector("input[type=password]")); });
      if (CFG.dry && (pw || gb)) dry.push(gb ? "misafir yolu: " + txt(gb) : "giris duvari");
      // 1) giriş duvarı: üyeliksiz yol yoksa kullanıcıya bırak (şifreye ve SMS girişine dokunulmaz)
      // Misafir siparişte e-postaya doğrulama kodu (OTP) gönderen form: düğmeye basılmaz, kod istenmeden kullanıcıya bırakılır
      var otpE = [].slice.call(document.querySelectorAll("input")).filter(function (x) { return gorunur(x) && kindOf(x) === "eposta" && otpForm(otpKutu(x)); })[0];
      // Fitmoda'nın giriş penceresinde gizli bir kod kutusu hazır duruyor; kod ancak "Siparişe devam et"te gider (orada basBir durur): önce misafir formu açılır
      // Üyeliksiz yol o formun dışında, başka sayfaya giden bir bağlantıysa (Colin's) önce ona basılır; bir kez. Sonraki sayfa kod isterse yine durulur
      if (otpE && gb && !CFG.dry && !S.misafir && CFG.store !== "fitmoda" && gb.tagName === "A" && /^https?:/.test(gb.href) && pathOf(gb.href) !== here() && !otpKutu(otpE).contains(gb) && basBir(gb, "misafir")) { S.misafir = 1; save(); say("guest"); await gecis(gb); await sleep(600); await sakin(15000); idle = 0; continue; }
      if (otpE && !CFG.dry && CFG.store !== "fitmoda") {
        if (!otpE.value && a) setVal(otpE, a.eposta);
        dur("manual", "Mağaza e-postana kod gönderecek. Mağazanın devam düğmesine bas, gelen kodu gir."); return;
      }
      // Fitmoda misafir formu sepetin üstündeki pencerede yalnızca e-posta ister; gönder düğmesi kod yollayabilir: e-posta yazılır, düğmeye kullanıcı basar
      if (CFG.store === "fitmoda" && S.misafir && !gb && !CFG.dry && CART_RX.test(here())) {
        var fk = [].slice.call(document.querySelectorAll("input")).filter(gorunur), fe = fk.filter(function (x) { return kindOf(x) === "eposta"; })[0];
        if (fe && !fk.some(function (x) { return /^(ad|soyad|adsoyad|tel|adres)$/.test(kindOf(x)); })) { if (!fe.value && a) setVal(fe, a.eposta); dur("manual", "Mağaza e-postana kod gönderebilir. Siparişe Devam Et'e bas, kod gelirse gir."); return; }
      }
      if (!gb && !mf && (pw ? ![].slice.call(document.querySelectorAll("input,textarea,select")).some(function (el) { return gorunur(el) && !(pw.form && el.form === pw.form) && /^(ad|soyad|adsoyad|adres|tel|il|ilce)$/.test(kindOf(el)); }) : girisDuvari())) {
        if (CFG.dry) break;
        dur("login", "Bu mağaza üyelik istiyor. Giriş yap ya da üye ol.", "cart"); return;
      }
      if (!a && !CFG.dry) { dur("self"); return; }
      // 2) boş alanları doldur (misafir yolunda da önce e-posta ve zorunlu onay yazılır, sonra düğmeye basılır)
      // Yazdığımız kutuyu mağaza sonradan boşalttıysa (sayfa verisi geç gelen form) bir kez daha doldurulur
      if (idle === 10) [].slice.call(document.querySelectorAll("input,textarea,select")).forEach(function (el) { if (done.get(el) && !el.value && !el.__dipbuTek && gorunur(el) && kindOf(el)) { el.__dipbuTek = 1; done.delete(el); note("bosalan alan yeniden: " + kindOf(el)); } });
      var k = 0, wait = false, unknown = 0, combo = null, tels = [], ro = null, zincir = false, zincirAday = null;
      var tur = {}; [].slice.call(document.querySelectorAll("input,textarea,select")).forEach(function (el) { if (gorunur(el)) { var t = kindOf(el); if (t) tur[t.replace(/yazi$/, "")] = 1; } });
      [].slice.call(document.querySelectorAll("input,textarea,select")).forEach(function (el) {
        // İl listeden seçilince mağaza yazılan ilçe ve mahalleyi silip kutuyu listeye çeviriyor (Slazenger): o kutu bir kez daha, bu kez listeden doldurulur
        if (done.get(el) && el.readOnly && !el.value && !el.__dipbuBos && /^(ilce|mahalle)yazi$/.test(kindOf(el))) { el.__dipbuBos = 1; done.delete(el); }
        if (!gorunur(el) || done.get(el)) return;
        var kd = kindOf(el); if (!kd) return;
        if (gf && el.form && gf === el.form && kd !== "eposta") return;          // giriş formunda yalnızca e-posta yazılır, şifreye dokunulmaz
        if (CFG.dry) { done.set(el, 1); dry.push(kd + "<" + (el.getAttribute("name") || el.id || descOf(el).lab).slice(0, 16)); return; }
        // Ülke/il seçilince mağaza ilçe listesini yeniden yükler (sunucu turu): sıradaki kutu bir sonraki turda, sayfa sakinleşince seçilir
        if (el.tagName === "SELECT" && zincir && /^(il|ilce|mahalle)$/.test(kd)) { wait = true; return; }
        if (el.tagName === "SELECT" && /^(ulke|il|ilce)$/.test(kd) && !done.get(el) && String(el.value || "") === "") zincirAday = el;
        if (el.tagName === "SELECT") { var r = pickSel(el, kd === "ulke" ? "Türkiye" : kd === "il" ? a.il : kd === "ilce" ? a.ilce : a.mahalle, kd === "mahalle"); if (r === 1) { k++; if (zincirAday === el) zincir = true; } else if (r === 0) wait = true; else unknown++; return; }
        if (ro && (kd === "ilceyazi" || kd === "mahalleyazi")) return;      // il listeden seçilmeden ilçe ve mahalle yazılmaz
        // Salt okunur il / ilçe / mahalle kutusu: dokununca liste açılır, listeden seçilir
        if ((kd === "ilyazi" || kd === "ilceyazi" || kd === "mahalleyazi") && el.readOnly) { if (!el.value && !ro) ro = { el: el, v: kd === "ilyazi" ? a.il : kd === "ilceyazi" ? a.ilce : a.mahalle, soft: kd === "mahalleyazi" }; return; }
        if ((kd === "ilyazi" || kd === "ilceyazi" || kd === "mahalleyazi") && (el.getAttribute("role") === "combobox" || el.getAttribute("aria-autocomplete") || el.getAttribute("aria-haspopup") === "listbox")) { if (!combo) combo = { el: el, v: kd === "ilyazi" ? a.il : kd === "ilceyazi" ? a.ilce : a.mahalle, soft: kd === "mahalleyazi" }; return; }
        var v = kd === "eposta" ? a.eposta : kd === "tel" ? telFor(el) : kd === "telkod" ? d10.slice(0, 3) : kd === "pk" ? a.pk : kd === "baslik" ? "Ev" : kd === "adsoyad" ? a.ad + " " + a.soyad : kd === "soyad" ? a.soyad : kd === "ad" ? a.ad : kd === "mahalleyazi" ? a.mahalle : kd === "ilceyazi" ? a.ilce : kd === "ilyazi" ? a.il : kd === "adres" ? adresSatiri(el, tur, 0) : "";
        if (setVal(el, v)) {
          // Colin's: kutular "0 (532)" ve "123 45 67" uzunluğunu bekler. Mağazanın kendi biçimleyicisi yazdığımızı biçimlemediyse aynı rakamlar biçimli yazılır
          var enAz = +el.getAttribute("minlength") || 0;
          if (enAz && el.value === v && v.length < enAz) { if (kd === "telkod" && enAz === 7) setRaw(el, "0 (" + v + ")"); if (kd === "tel" && enAz === 9 && /^\d{7}$/.test(v)) setRaw(el, v.replace(/(\d{3})(\d\d)(\d\d)/, "$1 $2 $3")); }
          k++; if (kd === "tel") tels.push(el); if (kd === "adres") { S.adYaz = 1; save(); el.__dipbuAdr = el.value; odakBirak(el); note("adres yazildi: " + v.length + " karakter, kutu siniri " + (el.getAttribute("maxlength") || "yok")); } }
      });
      if (CFG.dry) { if (n > 6) break; continue; }
      // Adres mağazanın sınırını aşıyorsa kısaltılıp yeniden yazılır; yine sığmazsa kullanıcı düzeltir (numaralar kesilmesin diye uygulama kesmez)
      var ak = [].slice.call(document.querySelectorAll("input,textarea")).filter(function (x) { return gorunur(x) && kindOf(x) === "adres" && x.value; })[0], ah = ak ? adresHata(ak) : 0;
      if (ah && (ak.__dipbuAh || 0) < 2) {
        ak.__dipbuAh = (ak.__dipbuAh || 0) + 1; adresUzun = 0;
        // Kullanıcının düzelttiği metnin üstüne yazılmaz; yalnızca mağazanın doğrulaması yeniden çalıştırılır
        if (ak.value !== ak.__dipbuAdr) { ["input", "change", "blur"].forEach(function (t) { ak.dispatchEvent(new Event(t, { bubbles: true })); }); odakBirak(ak); note("adres kullanicinin, dogrulama yenilendi"); await sleep(400); continue; }
        var av = adresSatiri(ak, tur, ah); note("adres hatasi: en cok " + ah + ", yazili " + ak.value.length);
        if (!adresUzun) { setRaw(ak, av); ak.__dipbuAdr = ak.value; odakBirak(ak); await sleep(400); idle = 0; continue; }
      }
      if (adresUzun && ak && ak.value.trim() && ak.value.length <= adresUzun) adresUzun = 0;      // kullanıcı kısalttıysa ("Devam et") sürülür
      if (adresUzun) { try { ak && ak.scrollIntoView({ block: "center" }); } catch (z) {} dur("manual", "Adresin bu mağaza için uzun (en çok " + adresUzun + " karakter). Adres kutusunu kısalt."); return; }
      // Telefon: mağazanın biçimlendiricisi numarayı bozduysa (fazladan 0, eksik hane) öteki biçimle yeniden yazılır
      // Kutudaki son 10 hane adresteki numarayla birebir aynı olmalı (iki kutuluysa son 7). Sportive'in kutusu "0 (5" ile başlar, kalan 9 haneyi
      // bekler. Hiçbir biçim tutmazsa yanlış numara bırakılmaz: kutu boşaltılır, kullanıcı yazar
      if (tels.length) {
        await sleep(400);
        for (var ti = 0; ti < tels.length; ti++) {
          var te = tels[ti], th = function () { return String(te.value || "").replace(/\D/g, ""); }, ts = telKodVar(te) ? d10.slice(3) : d10, tam = function () { return th().slice(-ts.length) === ts; };
          if (tam() && th().length <= 11) { note("telefon dogru"); continue; }
          var tl = ts !== d10 ? [ts] : [String(telFor(te)).replace(/\D/g, "").length === 11 ? d10 : "0" + d10, "+90" + d10, "0" + d10.slice(1), d10.slice(1)];
          for (var tj = 0; tj < tl.length && (!tj || !tam()); tj++) { setRaw(te, tl[tj]); await sleep(150); }
          note("telefon yeniden yazildi: " + String(te.value).replace(/\d(?=\d{2})/g, "*") + (tam() ? ", dogru" : " (tutmadi, bosaltildi)"));
          if (!tam()) { setRaw(te, ""); dur("manual", "Telefon numaranı mağazanın kutusuna yaz, sonra Devam et'e bas."); return; }
        }
      }
      if (combo && !combo.el.disabled && !combo.el.value) {          // sırayla: il seçilmeden ilçe açılmaz
        done.set(combo.el, 1);
        try {
          var cyaz = function (v) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(combo.el, v); combo.el.dispatchEvent(new Event("input", { bubbles: true })); };
          combo.el.focus(); combo.el.click(); cyaz(combo.v);
          await sleep(200);
          var want = combo.soft ? mah(combo.v) : fold(combo.v);
          var cbul = function () { return [].slice.call(document.querySelectorAll("[role=option],[role=listbox] li,.autocomplete-item")).filter(function (o) { return vis(o) && (combo.soft ? mah(o.textContent) : fold(o.textContent)) === want; })[0]; };
          var op = await gorene(cbul, 700);
          // Mağazanın süzgeci Türkçe harfi tanımıyorsa ("Kadıköy" ↔ "KADIKÖY") yazılan silinir, açık duran tam listede aynı ad aranır
          if (!op) { cyaz(""); op = await gorene(cbul, 3000); }
          if (op) { try { op.scrollIntoView({ block: "center" }); } catch (z) {} op.click(); k++; note("listeden secildi: " + want); await sleep(500); }
          else { unknown++; combo.el.__dipbuCd = (combo.el.__dipbuCd || 0) + 1; note("listede yok: " + want); if (combo.el.__dipbuCd < 3) done.delete(combo.el); }       // liste geç gelmiş olabilir: en çok 3 kez denenir
        } catch (e) { if (/dipbu-dur/.test(String(e))) throw e; unknown++; }
        wait = true;
      } else if (combo && combo.el.disabled) wait = true;
      if (!k && !combo && ro) { var rr = await listedenSec(ro); if (rr === 1) k++; else if (rr === -2) wait = true; else unknown++; }
      if (!k && !combo && !ro) { var dr = await acilirDoldur(); if (dr === 1) k++; else if (dr === -2) wait = true; else if (dr === -1) unknown++; }
      if (k) { say("addr"); acted = true; }
      if (unknown) { miss++; if (miss >= 17) { dur("manual", "İl, ilçe ya da mahalle bulunamadı. Listeden sen seç."); return; } }
      consents(document);
      // Yalnızca e-posta alan misafir formu (ör. Koton: e-posta + gönder): düğmenin adı ne olursa olsun basılabilir;
      // bu formla sipariş verilemez (şifre, adres ve kart alanı yok)
      if (!acted && !pr) {
        var ef = [].slice.call(document.querySelectorAll("form")).filter(function (f) {
          if (!vis(f) || f.closest("header,footer,nav") || otpForm(f) || otpForm(otpKutu(f))) return false;
          var al = [].slice.call(f.querySelectorAll("input,textarea,select")).filter(function (x) { return gorunur(x) && !/^(hidden|checkbox|radio|submit|button)$/.test(x.type); });
          return al.length >= 1 && al.length <= 2 && al.every(function (x) { return x.type !== "password" && (kindOf(x) === "eposta" || !x.required); }) && al.some(function (x) { return kindOf(x) === "eposta" && x.value; });
        })[0];
        var eb = ef && [].slice.call(ef.querySelectorAll("button,input[type=submit],pz-button")).filter(function (b) { return vis(b) && (b.type === "submit" || b.getAttribute("type") === "submit"); })[0];
        if (eb && /^(giris|giris yap|uye girisi|uye ol|kayit ol)$/.test(txt(eb))) eb = null;      // üye girişinin düğmesi misafir yolu değildir (FLO, 28 Aralık): önce buna basılıyordu
        var rk = eb && rizaKutusu(ef);
        if (rk && (rizaZorunlu(rk) || idle >= 12)) { if (rizaVer(rk)) { idle = 0; await sleep(300); continue; } dur("manual", rizaSoz(rk, "E-postan yazıldı. ")); return; }
        if (eb && SIPARIS.test(txt(eb))) { if (ef.querySelector(":invalid")) { idle++; if (idle < 10) continue; } dur("manual", "Bilgilerin yazıldı. “" + String(eb.innerText || eb.textContent || eb.value || "").replace(/\s+/g, " ").trim().slice(0, 30) + "” düğmesine sen bas. Mağaza giriş isterse giriş yap."); return; }
        if (eb && basBir(eb, "eposta-gonder")) { say("guest"); await sleep(600); await sakin(15000); idle = 0; continue; }
      }
      // 3) misafir yolu: alanlar yazıldıktan sonra bir kez basılır
      // Üyeliksiz formun içinde işaretlenmemiş veri onayı varsa (Madame Coco): zorunluysa hemen, değilse bir basış sonuç vermediyse kullanıcıya bırakılır
      var mk = gb && !mf && !acted && gb.closest("form") ? rizaKutusu(gb.closest("form")) : null;
      if (mk && (rizaZorunlu(mk) || S.misafir)) { if (rizaVer(mk)) { idle = 0; delete S.bas[ekran() + "@misafir"]; save(); await sleep(300); continue; } dur("manual", rizaSoz(mk, "")); return; }
      if (gb && !mf && !acted) { if (basBir(gb, "misafir")) { S.misafir = 1; save(); say("guest"); await gecis(gb); await sleep(600); await sakin(15000); idle = 0; continue; } }
      // 4) kayıtlı adres / kargo seçimi
      var rad = [].slice.call(document.querySelectorAll('input[type=radio][name*="address" i],input[type=radio][name*="adres" i]')).filter(function (r) { return (vis(r) || vis(r.closest("label") || r.parentElement)) && !/invoice|fatura|type|tip|kurumsal|bireysel|company|corporate/i.test(r.name + " " + (r.id || "") + " " + ((r.closest("label") || r.parentElement || {}).innerText || "")); });      // fatura tipi (bireysel/kurumsal) adres seçimi değildir
      if (rad.length && !rad.some(function (r) { return r.checked; })) { clickEl(rad[0]); say("addrsel"); acted = true; }
      var sh = kargoSec();
      // Her seçenek grubuna ayrı bakılır: "adrese teslim" gibi hazır seçili bir grup, seçilmemiş kargo firmasını gizlemesin
      var shB = sh.filter(function (r) { return !sh.some(function (x) { return x.name === r.name && x.checked; }); }); shB = shB.filter(function (r) { return r.name === shB[0].name; });
      var kargoPen = sh.map(function (r) { return r.closest("[role=dialog],[aria-modal=true],.modal"); }).filter(function (w) { return w && vis(w); })[0] || null;      // kargo seçenekleri bir pencerede açıldıysa o pencere
      if (shB.length) {          // en ucuz kargo (fiyat okunamazsa ilki)
        var en = shB.slice().sort(function (x, y) { return kargoFiyat(x) - kargoFiyat(y); })[0];
        clickEl(en); say("ship"); acted = true;
      }
      // Ödeme yöntemi seçilmemişse "Kredi kartı" seçilir (kart alanları açılsın; ödeme yapılmaz)
      var pm = [].slice.call(document.querySelectorAll('input[type=radio][name*="payment" i],input[type=radio][name*="odeme" i]')).filter(function (r) { return !r.disabled && !soluk(r) && (vis(r) || vis(r.closest("label") || r.parentElement)); });      // adres kaydedilene kadar kilitli duran seçenek (Saat&Saat) tıklanmaz
      if (pm.length && pmSay < 3 && !pm.some(function (r) { return r.checked; })) { var kk = pm.filter(function (r) { return /kredi|banka karti|credit|card|kart ile/i.test(fold(((r.closest("label") || r.parentElement || {}).innerText || "") + " " + r.value)); })[0]; if (kk) { pmSay++; clickEl(kk); acted = true; note("odeme yontemi: kredi karti"); await sleep(600); await sakin(10000); } }
      // 5) adres formu yoksa "adres ekle"; sonra ilerleme düğmesi (her ekranda bir kez; kart bölümü görünüyorsa yalnızca "kaydet")
      // Teslimat/kargo tercihi ayrı bir kutudan açılıyorsa ("Lütfen teslimat tercihi ekleyiniz") ödemeye geçmeden önce açılır
      // Seçenekler zaten açıksa kutuya yeniden basılmaz: pencere baştan yüklenir, yapılan seçim silinir (Ayakkabı Dünyası)
      if (!acted && !kargoPen) { var tp = findBtn(document, /^(lutfen teslimat tercihi ekleyiniz|teslimat tercihi ekle|lutfen kargo seciniz|kargo secimi yapiniz)$/); if (tp && basBir(tp, "teslimat-tercihi")) { say("ship"); await sleep(600); await sakin(15000); idle = 0; continue; } }      // açılan pencerede önce seçim yapılsın
      // Adresimiz henüz ne yazıldı ne görüldüyse seçenek listesi (kayıtlı adresler) olsa da önce yeni adres açılır: eski adresle ilerlenmez
      // Kayıtlı adres sayfada görünüyorsa yeni adres açılmaz ("Kargo adımına geç" ile ilerlenir)
      // Dolu e-posta kutusu engel sayılmaz: bakılan teslimat alanlarıdır
      var tesAlan = [].slice.call(document.querySelectorAll("input,textarea,select")).some(function (el) { return gorunur(el) && kindOf(el) && (kindOf(el) !== "eposta" || !el.value); });
      if (!tesAlan && (!rad.length || (a && !S.adYaz && !S.adGor)) && !(a && adresYazili())) { var nb = yeniAdresBtn(); if (nb && idle < 4) wait = true; else if (nb && basBir(nb, "adres-ekle")) { S.adEkle = 1; S.adAc = (S.adAc || 0) + 1; save(); acted = true; await sleep(500); await sakin(15000); } }
      var req = [].slice.call(document.querySelectorAll("input,textarea,select")).filter(function (el) { return gorunur(el) && kindOf(el) && !/^(pk|baslik|mahalleyazi)$/.test(kindOf(el)) && !tekUlke(el) && !(gf && el.form && gf === el.form); });      // üye giriş kutusu (şifreli form) beklenmez
      var ready = !wait && req.every(function (el) { return !!el.value; }) && !acilirlar().some(function (x) { return x.tur[0] !== "mahalle" || done.get(x.el) < 3; });
      // Zorunlu T.C. kimlik numarası: Dipbu bunu bilmez ve yazmaz; diğer alanlar yazıldıktan sonra kullanıcıya bırakılır
      if (ready && !acted) {
        var tc = [].slice.call(document.querySelectorAll("input")).filter(function (el) {
          if (!vis(el) || kartAlani(el) || el.value || /^(checkbox|radio|hidden)$/.test(el.type)) return false;
          var ham = ((el.labels && el.labels[0] && el.labels[0].textContent) || "") + " " + (el.placeholder || "") + " " + (el.getAttribute("aria-label") || "") + " " + (el.name || "") + " " + (el.id || "");
          return /kimlik|tckn|tc ?no|identity|identification/i.test(fold(ham) + " " + ham) && (el.required || el.getAttribute("aria-required") === "true" || /\*/.test(ham));
        })[0];
        // Kullanıcı profilinde T.C. kimlik numarasını verdiyse (yalnızca cihazında saklanır) zorunlu kutuya yazılır; yoksa kullanıcıya bırakılır
        var tcNo = a && /^[1-9]\d{10}$/.test(String(a.tc || "")) ? String(a.tc) : "";
        if (tc && tcNo && !done.get(tc)) { done.set(tc, 1); setVal(tc, tcNo); note("tc yazildi"); idle = 0; continue; }
        // Yalnız yıldızla işaretli kutu (Hatemoğlu) boşken de kabul edilebiliyor: bir kez boş bırakılıp ilerlenir, form ~5 sn sonra hâlâ duruyorsa kullanıcı yazar
        if (tc && !tc.required && tc.getAttribute("aria-required") !== "true" && !(S.tcBos && idle >= 12)) { if (!S.tcBos) { S.tcBos = 1; save(); note("tc bos birakildi"); } tc = null; }
        if (tc) { try { tc.scrollIntoView({ block: "center" }); } catch (z) {} dur("manual", "Mağaza T.C. kimlik numarası istiyor. Kutuya yaz, sonra Devam et'e bas."); return; }
      }
      // Düğmeye basıldı, mağaza boş alan bildirdi: alan doldurulup düğmeye yeniden basılır
      if (ready && !acted && !pr && idle >= 3 && await eksikDoldur()) { delete S.bas[ekran() + "@ilerle"]; save(); idle = 0; continue; }
      if (ready && !acted) {
        var af = [].slice.call(document.querySelectorAll("input,textarea")).filter(function (el) { return gorunur(el) && kindOf(el) === "adres" && el.value; })[0], kok = af && (af.closest("form,[role=dialog],[aria-modal=true],.modal.show") || null), adPen = af && af.closest("[role=dialog],[aria-modal=true],.modal.show");
        var go = pr ? (kok ? findBtn(kok, ADKAYDET) : null) : ((kok && af.closest("[role=dialog],[aria-modal=true],.modal.show") && findBtn(kok, GO)) || (kargoPen && findBtn(kargoPen, GO)) || (acikPencere() && findBtn(acikPencere(), GO)) || findBtn(document, GO) || (CART_RX.test(here()) ? toPayBtn() : null));      // açık pencerede doldurulan adres varsa önce penceredeki "Kaydet"
        // Numaralı adım sekmesi ("2 Ödeme", GAP): yalnızca adım değiştirir. "Siparişi tamamla" yazan düğmeye hiçbir koşulda basılmaz
        if (!go && !pr && !CART_RX.test(here())) go = findBtn(document, /^[2-4] odeme( bilgileri| secenekleri| yontemi)?$/);
        // Adres mağazada zaten kayıtlıysa (GAP: "zaten mevcut") pencere açık kalır: arkadaki listede adres görünüyorsa pencere kapatılıp onunla sürdürülür
        if (go && basilan.has(go) && idle >= 7 && adresYazili() && pencereKapat(go)) { note("adres zaten kayitli, pencere kapatildi"); idle = 0; await sleep(1200); continue; }
        // Kargo ve adres penceresi aynı anda açıksa (Ayakkabı Dünyası) önce doldurulan adresin kendi "Kaydet"i
        if (!pr && adPen && vis(adPen)) { var ak2 = findBtn(adPen, GO); if (ak2) go = ak2; }
        // Mağaza aynı adresi ikinci kez kaydetmiyor ve nedenini yazmıyorsa (M&S; GAP: "zaten mevcut") adres başlığı bir kez değiştirilip yeniden kaydedilir
        if (go && basilan.has(go) && idle >= 7 && af && !S.basDeg && !adresYazili() && !adresHata(af)) {
          var bs = [].slice.call(document.querySelectorAll("input")).filter(function (el) { return gorunur(el) && kindOf(el) === "baslik" && el.value; })[0];
          if (bs) { S.basDeg = 1; setRaw(bs, "Ev " + String(Date.now()).slice(-4)); odakBirak(bs); delete S.bas[ekran() + "@ilerle"]; save(); note("adres basligi degistirildi"); await sleep(300); }
        }
        // Doldurulan adres formunun kendi kaydetme düğmesi ("EKLE", Madame Coco) formun dışındaki düğmeden önce gelir; kupon kutusunun "Ekle"si sayılmaz
        if (!pr && af && (!go || go.disabled || !(kok && kok.contains(go)))) {
          var aw = af.closest("[role=dialog],[aria-modal=true],pz-modal,dialog,[class*=modal],[class*=Modal]") || kok, ek = aw && [].slice.call(aw.querySelectorAll("button,a,pz-button,[role=button],input[type=submit]")).filter(function (b) {
            return vis(b) && !panelde(b) && !b.disabled && ADKAYDET.test(txt(b)) && ![b.parentElement, b.parentElement && b.parentElement.parentElement].some(function (x) { return x && x !== aw && x.querySelector('input[name*="coupon" i],input[name*="kupon" i],input[name*="promo" i],input[name*="indirim" i],input[name*="voucher" i]'); });
          })[0];
          if (ek) go = ek;
        }
        if (go && kargoPen && !kargoPen.contains(go) && !(adPen && adPen.contains(go))) go = null;      // pencere açıkken arkadaki düğmeye basılmaz
        // Yeni adres istendi ama form açılmadıysa mağazadaki eski adresle ilerlenmez, kullanıcı seçer ("Devam et" ile sürer)
        if (go && !pr && !tesAlan && (S.adEkle || yeniAdresBtn()) && !S.adYaz && !S.adGor && !adresYazili()) { go = null; if (idle >= 12) { S.adKontrol = 1; dur("manual", "Teslimat adresini seç ya da ekle."); return; } }
        // Veri onayı işaretsiz: zorunluysa hemen, değilse onaysız denenip ~5 sn ilerlemezse kullanıcıya bırakılır
        var rz = !pr && !CART_RX.test(here()) ? rizaKutusu(document) : null;
        if (rz && (go ? rizaZorunlu(rz) || (basilan.has(go) && idle >= 12) : idle >= 12)) { if (rizaVer(rz)) { idle = 0; if (go) { basilan.delete(go); delete S.bas[ekran() + "@ilerle"]; save(); } await sleep(300); continue; } dur("manual", rizaSoz(rz, "Bilgilerin yazıldı. ")); return; }
        if (go && basBir(go, "ilerle")) { basilan.add(go); acted = true; await sleep(600); await sakin(15000); }
      }
      // Colin's (28 Aralık): mağazaya ilk girişte "Sepeti Onayla" bağlantısı basılınca hiçbir şey yapmıyor. 6 sn'de sayfa değişmediyse mağazanın kendi sepet formundaki gizli "ödemeye başla" düğmesi bir kez kullanılır
      var fo = !acted && S.odeT && !S.formOde && Date.now() - S.odeT > 6000 && CART_RX.test(here()) && document.querySelector("form input[type=submit][name=startcheckout]");
      if (fo && !fo.disabled) { S.formOde = 1; save(); note("sepet formuyla odemeye gecildi"); fo.click(); acted = true; await sleep(700); await sakin(15000); }
      // Hâlâ sepet sayfasındaysa (ödemeye geç tıklaması boşa gittiyse) düğmeye bir kez daha basılır
      if (!acted && idle > 14 && CART_RX.test(here())) { var tb = toPayBtn(); if (tb && basBir(tb, "odemeye-gec")) { acted = true; note("odemeye gec yeniden"); await sleep(700); await sakin(15000); } }
      idle = acted ? 0 : idle + 1;
      var kbl = idle >= 12 && req.some(function (el) { return kindOf(el) === "adres"; }) && kabulEtmedi();
      if (kbl) { note("magaza kabul etmedi: " + kbl); dur("manual", "Mağaza " + kbl.toLocaleLowerCase("tr") + " kabul etmedi. Sayfada düzelt, sonra " + (CFG.dvm ? "Devam et'e bas." : "mağazanın düğmesine bas.")); return; }
      // Adres iki kez yazılıp kaydedildi, liste hâlâ boş (Sportive: numara mağazada başka kayda aitse kaydetmiyor, sayfada nedeni yazmıyor)
      if (idle >= 12 && S.adAc >= 2 && S.adYaz && !tesAlan && a && yeniAdresBtn() && !adresYazili()) { note("magaza adresi kaydetmedi"); dur("manual", "Mağaza adresini kaydetmedi. Telefonunu ve adresini kontrol edip yeniden ekle, sonra " + (CFG.dvm ? "Devam et'e bas." : "mağazanın düğmesine bas.")); return; }
      if (idle >= 38) {      // ~15 sn yapacak bir şey kalmadı: dur, arkada denemeye devam etme
        if (S.it.some(function (x) { return x.st === "err" || x.st === "ok?"; })) report(true);
        // Açık kalan adres formunda neyin eksik olduğu ve ne yapılacağı yazılır
        var bosl = req.filter(function (el) { return !el.value; }).map(kindOf), adl = [], AD = { ad: "ad", soyad: "soyad", adsoyad: "ad soyad", eposta: "e-posta", tel: "telefon", telkod: "telefon kodu", ulke: "ülke", il: "il", ilyazi: "il", ilce: "ilçe", ilceyazi: "ilçe", mahalle: "mahalle", adres: "adres", pk: "posta kodu" };
        [].slice.call(document.querySelectorAll("input")).forEach(function (el) { if (gorunur(el) && !el.value && pkZorunlu(el)) bosl.push("pk"); });
        eksikAlanlar().forEach(function (x) { if (bosl.indexOf(x.tip) < 0) bosl.push(x.tip); });
        bosl.concat(acilirlar().map(function (x) { return x.tur[0]; })).forEach(function (t) { if (AD[t] && adl.indexOf(AD[t]) < 0) adl.push(AD[t]); });
        note("ilerlenemedi: bos " + (bosl.join(",") || "yok") + (wait ? " bekleyen secim" : "") + " dugme " + txt(findBtn(document, GO) || document.createElement("i")).slice(0, 24));
        var adrF = req.some(function (el) { return kindOf(el) === "adres"; }), sn = CFG.store === "saatsaat" ? " Kaydet'e bas, kod gelirse gir." : " Mağazanın devam düğmesine bas.";
        // Kalan tek düğme ödeme/sipariş yazıyorsa ona basılmaz, kullanıcıya söylenir; o da yoksa ne yapılacağı genel olarak yazılır
        var sb = !adrF && [].slice.call(document.querySelectorAll("button,a,input[type=submit]")).filter(function (b) { return gorunur(b) && !b.disabled && SIPARIS.test(txt(b)); })[0];
        // Üyeliksiz devam düğmesi hâlâ duruyor (Madame Coco, 25 Aralık): ekran geçmedi. Hangi durumda olursa olsun yazısız durulmaz
        var ge = !adrF && !sb && misafirBul(), gr = ge && rizaKutusu(document), ds = CFG.dvm ? " Sonra Devam et'e bas." : "";
        if (gr && uye !== "1") { if (rizaVer(gr)) { idle = 0; delete S.bas[ekran() + "@misafir"]; save(); await sleep(300); continue; } dur("manual", rizaSoz(gr, "")); return; }
        var bilgi = ge ? "Mağazanın giriş ekranı geçilmedi. “" + String(ge.innerText || ge.textContent || ge.value || "").replace(/\s+/g, " ").trim().slice(0, 30) + "” düğmesine sen bas, olmazsa giriş yap." + ds : "Bu adımı mağazanın sayfasında tamamla." + ds;
        if (uye === "1") dur("manual", "Telefonun ya da e-postan bu mağazada kayıtlı. Giriş yap.", "cart"); else dur("stuck", !adrF ? (sb ? "Bilgilerin yazıldı. Kontrol et, sonra “" + String(sb.innerText || sb.textContent || sb.value || "").replace(/\s+/g, " ").trim().slice(0, 30) + "” düğmesine sen bas." : bilgi) : (adl.length ? "Eksik kalan: " + adl.join(", ") + "." : "Adresini kontrol et.") + sn);
        return;
      }
    }
    if (CFG.dry) { window.__dipbuDry = dry; note("kuru: " + dry.join("; ")); }
  }


  // Belge bir türlü okunamıyorsa (JeansLab: 150 sn beyaz sayfa) sayfa iki kez yeniden açılır, yine gelmezse ne yapılacağı yazılıp bırakılır.
  // Ödeme adımında yeniden açılmaz, yalnızca söylenir
  async function belgeBekle() {
    var hizli = S.step === "bos" && !CART_RX.test(here()), ode = S.step === "pay", son = hizli ? 4000 : ode ? 45000 : 12000;      // buradan yalnızca sepete geçilecekse takılan sayfa beklenmez
    for (var t = 0; t < son && document.readyState === "loading"; t += 200) await sleep(200);
    if (hizli || document.readyState !== "loading" || S.step === "done") return "";
    // İçeriği gelmiş, yalnız yüklemesi bitmemiş sayfa takılmış değildir (JeansLab sepeti): yeniden açılmaz, adım kendi beklemesiyle sürer
    if (!ode && document.body && (document.body.innerText || document.body.textContent || "").replace(/\s+/g, "").length > 200) { note("sayfa hala yukleniyor, icerik var"); return ""; }
    if (!ode && S.elle === S.i) S.elle = null;      // yeniden açılan sayfada kullanıcının seçimi kalmaz, yeniden istenir
    if (!ode && (S.takil || 0) < 2) { S.takil = (S.takil || 0) + 1; save(); note("sayfa takildi, yeniden aciliyor"); location.assign(location.href.split("#")[0]); return "nav"; }
    devamYeri(S.step === "add" ? "bos" : S.step); S.step = "done"; save(); note("durdu: sayfa yuklenmedi " + here());
    banner("Mağazanın sayfası yüklenmedi. " + (CFG.dvm ? "Biraz bekleyip Devam et'e bas." : "Kapatıp yeniden dene."), "bad"); post("stuck"); post("manual"); return "end";
  }
  /* Mağazaya ortaklık bağlantısıyla girildi: takip bilgisini (transaction_id) çoğu mağaza sayfadaki kendi betiğiyle kaydeder. Kaydetmeden başka sayfaya
     geçilirse komisyon kaybolabilir: kayıt görülene, görülmüyorsa sayfa tamamlandıktan 3 sn sonrasına kadar beklenir (en çok 6 sn). Değere dokunulmaz */
  async function takipBekle() {
    var id = ""; try { id = new URLSearchParams(location.search).get("transaction_id") || ""; } catch (e) {}
    if (!id && !S.takip && S.step === "bos" && /reklamaction|affiliate/i.test(location.search)) { S.takip = 1; save(); note("takip numarasi adreste yok"); }
    if (!id || S.takip || S.step !== "bos") return;
    // Bekleme sırasında mağaza sayfayı yenilerse (çerez seçimi) yeni sayfada yeniden beklenir, en çok 3 kez
    S.takipN = (S.takipN || 0) + 1; S.takipId = id; if (S.takipN >= 3) S.takip = 1; save();
    var kayitli = function () { try { var y = document.cookie; for (var i = 0; i < localStorage.length; i++) y += " " + localStorage.getItem(localStorage.key(i)); return y.indexOf(id) >= 0 || y.indexOf(encodeURIComponent(id)) >= 0; } catch (e) { return false; } };
    for (var t = 0, tam = 0; t < 6000; t += 200) {
      if (kayitli()) { S.takip = 1; save(); note("takip kaydedildi: " + t + " ms"); return; }
      if (document.readyState === "complete" && (tam += 200) > 3000) break;
      await sleep(200);
    }
    S.takip = 1; save(); note("takip kaydi gorulmedi: " + t + " ms");
  }

  (async function run() {
    try {
      iptalBak();
      await takipBekle();
      if (await belgeBekle()) { window.__dipbuEnd = 1; return; }
      await sleep(S.step === "bos" || S.step === "cart" ? 200 : 600);      // sepet adımlarının kendi beklemesi var
      // Doğrulama çoğu zaman kendiliğinden biter ve sayfa yeniden açılır: 15 sn beklenir, sürüyorsa kullanıcıya bırakılır ("beden bulunamadı" denmez)
      if (S.step === "add" || S.step === "bos" || S.step === "cart") {
        for (var gv = 0; gv < 30 && guvenlikSayfa(); gv++) await sleep(500);
        if (gv >= 30) { guvenlikDur(S.step === "cart" ? "cart" : "bos"); window.__dipbuEnd = 1; return; }
      }
      if (/^(bos|add|cart)$/.test(S.step) && hataSayfa()) {
        if (!S.hataYen && !CFG.dry) { S.hataYen = 1; save(); note("magaza hata sayfasi, bir kez yeniden aciliyor"); await sleep(2000); if (!CFG.hold) { location.reload(); return; } }
        hataDur(S.step === "cart" ? "cart" : "bos"); window.__dipbuEnd = 1; return;
      }
      if (S.hataYen && S.step !== "done") { S.hataYen = 0; save(); }
      for (var g = 0; g < 60; g++) {
        var r = "";
        if (S.step === "bos") r = await stepBos();
        else if (S.step === "add") r = await stepAdd();
        else if (S.step === "cart") r = await stepCart();
        else if (S.step === "urunde") r = await stepUrunde();
        else if (S.step === "pay") r = await stepCheckout() || "end";
        else r = "end";
        if (r === "nav" || r === "end") break;
      }
    } catch (e) { note("hata: " + String(e && e.message || e).slice(0, 140)); save(); post("stuck"); post("manual"); }
    window.__dipbuEnd = 1;
  })();
};
