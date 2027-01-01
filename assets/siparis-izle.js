/* Sipariş onayını tanıma — uygulamanın mağaza penceresinde, sayfa kullanıcıya açıkken 2 saniyede bir çalışır (CapacitorView.swift, MagazaEkrani.java).
   Yalnızca okur: hiçbir düğmeye basmaz, hiçbir alana dokunmaz, sayfayı değiştirmez, hiçbir yere istek göndermez.
   Ayrık: kod isteyen mağazada kod onaylanınca sürücüyü sürdürür (DIPBU_KOD, aşağıda); sonrasını sürücü yapar.
   Döner (metin):
     ""                          söylenecek bir şey yok
     {"d":"odeme"}               ödeme ekranı görünüyor (kart alanı ya da son sipariş düğmesi)
     {"d":"belki"}               onay sayfasına benziyor ama kesin değil: kullanıcıya sorulur
     {"d":"tamam","no":"…","y":1} onay yazısı görünüyor ("Siparişiniz alındı", "Ödeme tamamlandı"…). no: sayfada sipariş numarası yazıyorsa.
                                 y: adres de onay sayfası (…/success, …/completed); app.js ödeme ekranının bu alışverişte görülmüş olmasını arar;
                                 yalnız numara ve onay adresi birlikteyse aramaz
   Kural (Bahadır, 25 Aralık 2026): onay yazısı görülünce sorulmadan geçmiş siparişe geçer, görülmezse sorulur. Onay olmayan yazılar elenir:
   ödeme düğmesi ya da kart alanı olan sayfa, reddedilen ya da beklenen ödeme, adım çubuğu, koşul cümlesi, eski siparişler, doldurulan form.
   Rehberli mağazada (Pull&Bear; sepet-surucu.js) ayrıca DIPBU_REHBER başlar: yalnız ona ait bilgi şeridini yazar ve sıradaki ürünün sayfasını açar.
   Siteden okunur: mağaza sayfasını değiştirirse uygulama güncellemesi beklemeden düzeltilir (tools/siparis-testi.js). */
window.DIPBU_SIP = function (sur) {
  try { if (sur && !window.__dipbuKodTm && (sessionStorage.getItem("dipbuKod") || sessionStorage.getItem("dipbuOto"))) { window.DIPBU_KOD(sur); window.__dipbuKodTm = setInterval(function () { window.DIPBU_KOD(sur); }, 500); } } catch (e) {}
  try { if (!window.__dipbuRehberTm && sessionStorage.getItem("dipbuRehber")) { window.DIPBU_REHBER(); window.__dipbuRehberTm = setInterval(window.DIPBU_REHBER, 700); } } catch (e) {}
  try {
    // Harf sayısı değişmeden sadeleştirilir: yazıdaki yer, özgün yazıdaki yerle aynı kalır
    var TR = { "ı": "i", "İ": "i", "I": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g", "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c", "\u00a0": " " };
    var duz = function (s) { return String(s || "").replace(/[ıİIşŞğĞüÜöÖçÇ\u00a0]/g, function (c) { return TR[c]; }).replace(/[A-Z]/g, function (c) { return c.toLowerCase(); }); };
    var gorunur = function (e) {
      if (!e.getClientRects().length) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
      for (var n = e; n && n.nodeType === 1; n = n.parentElement) { var c = getComputedStyle(n); if (c.display === "none" || c.visibility === "hidden" || +c.opacity === 0) return false; }
      return true;
    };
    var hepsi = function (q) { return [].slice.call(document.querySelectorAll(q)); };
    if (!document.body) return "";
    var yol = duz(decodeURI(location.pathname + location.hash)), ham = document.body.innerText || "", y = duz(ham);

    // Kendi hesabındaki eski siparişler, sipariş takibi, yardım: orada da "siparişiniz alındı" ve numara yazar, yeni sipariş değildir
    if (/hesab|account|profil|siparislerim|siparis-?(takip|sorgu|gecmis|detay)|users?\/orders|my-?orders|order-?(history|track|detail)|takip|track|yardim|help|sss|sikca|faq|blog|sozlesme|iade/.test(yol)) return "";

    var sepet = /^\/(sepet|sepetim|cart|basket|baskets\/basket|checkout\/cart(\/index)?)\/?$/.test(yol);
    var kart = hepsi("input").some(function (e) {
      if (/^(hidden|checkbox|radio|submit|button)$/.test(e.type)) return false;
      var a = duz([e.name, e.id, e.autocomplete, e.placeholder].join(" "));
      return /cc-(number|csc|exp|name)|card-?_?(number|no|holder)|cardnumber|kart ?_?-?(no|numara|uzerindeki)|\bcvv|\bcvc|cvv2/.test(a) && gorunur(e);
    }) || hepsi("iframe").some(function (e) { return /card|kart|payment|iyzi|craftgate|masterpass|checkout\.shopify|paytr|sipay/.test(duz(e.src)) && e.getBoundingClientRect().height > 60 && gorunur(e); });
    var dugme = !sepet && hepsi("button,input[type=submit],[role=button]").some(function (b) {
      return /^(siparis(i|imi)? (tamamla|onayla|ver)|(simdi|hemen|guvenli) ode( yap)?|ode|odeme yap|odemeyi (tamamla|yap|onayla))( |$)/.test(duz(b.innerText || b.textContent || b.value).replace(/\s+/g, " ").trim()) && gorunur(b);
    });
    if (kart || dugme) return '{"d":"odeme"}';

    // Reddedilen ödeme: numara verilmiş olsa da sipariş verilmiş sayılmaz, sorulmaz
    if (/(siparis|odeme|islem)[a-z]* ?(isleminiz |islemi )?(basarisiz|alinamadi|olusturulamadi|tamamlanamadi|gerceklesmedi|gerceklestirilemedi|reddedildi|onaylanmadi|iptal edildi)|odeme(niz)? (sirasinda|isleminde) (bir )?hata/.test(y)) return "";

    // Sözcük tam bitmeli ("alındığında", "oluşturulduktan" onay değildir); ardından gelen soru ya da koşul da onay değildir
    var BITIS = "(?![a-z])(?! (mi|ise|sayilir|sonra|e-?posta|mesaj|bildirim|bilgi|sms))";
    var FIIL = "( basariyla| basarili (bir )?sekilde)? (alindi|alinmistir|olusturuldu|olusturulmustur|tamamlandi|tamamlanmistir|onaylandi|onaylanmistir|gerceklesti|gerceklesmistir|gerceklestirildi|verildi|ulasti|bize ulasti)";
    // Sana söylenen cümle ("siparişiniz alındı") tek başına yeter
    var ONAY = new RegExp("(?:^|[^a-z])((siparis|odeme|alisveris)(in|iniz|niz|n)( isleminiz| islemi| islemin)?" + FIIL + "|siparis(in|iniz)i aldik|siparis(in|iniz) icin tesekkur( ederiz| ederim)?|thank you for your (order|purchase)|your order (has been (received|placed|confirmed)|is confirmed))" + BITIS);
    // Kısa kalıp ("Ödeme tamamlandı") adım çubuğunda da yazabilir: başlıkta olmalı ya da numara/adres desteklemeli
    var KISA = new RegExp("^(odeme|siparis|satin alma|alisveris)( isleminiz| islemi)?(" + FIIL + "| basarili)" + BITIS + "|^order (confirmed|received|complete)" + BITIS);
    var adres = /(order|siparis|checkout|payment|odeme)[^?]*(complet|success|tamam|onay|confirm|thank|tesekkur|sonuc|result|basarili|finish|summary|ozet)|thank-?_?you|tesekkur|siparis-?_?(tamam|onay|alindi)|order-?_?(complet|success|confirm|received)/.test(yol);
    var tam = false, kisa = false, kisaBaslik = false;
    if (ONAY.test(y) || /tamamlandi|alindi|onaylandi|olusturuldu|gerceklesti|basarili|order (confirmed|received|complete)/.test(y)) hepsi("h1,h2,h3,h4,h5,p,strong,b,span,div").forEach(function (e) {
      if (tam || e.childElementCount > 3) return; var t = duz(e.textContent).replace(/\s+/g, " ").trim();
      if (!t || t.length > 200) return; var a = ONAY.test(t), k = !a && KISA.test(t); if (!a && !k) return;
      if (e.closest("footer,nav,script,style,noscript,label,button,a,[class*=step],[class*=Step],[class*=progress],[class*=breadcrumb],[class*=wizard],[class*=adim]") || !gorunur(e)) return;
      if (a) tam = true; else { kisa = true; if (/^H[1-3]$/.test(e.tagName)) kisaBaslik = true; }
    });
    if (!tam && !kisa) return adres && !sepet ? '{"d":"belki"}' : "";

    var no = "", m, R = [/siparis(inizin|iniz)? ?(numaraniz|numarasi|numara|no|kodunuz|kodu|id)(nuz|su)?\.?\s*[:#-]*\s*#?([a-z0-9][a-z0-9-]{3,23})(?![a-z0-9])/g, /()()()#?\b([a-z0-9][a-z0-9-]{3,23}) (numarali|nolu|no'lu) siparis/g, /()()()(?:siparis|order)(?: number| no)?\s*[:#]+\s*#?([a-z0-9][a-z0-9-]{3,23})(?![a-z0-9])/g];
    for (var i = 0; i < R.length && !no; i++) while ((m = R[i].exec(y))) {
      if ((m[4].match(/\d/g) || []).length < 4) continue;      // "sipariş no ile takip" gibi yazılar numara sayılmaz
      var b = m.index + m[0].indexOf(m[4]); no = ham.slice(b, b + m[4].length); break;
    }
    // Ödemesi beklenen sipariş (havale, yarım kalan ödeme) ve hâlâ doldurulan form (adres adımı) kesin sayılmaz
    var bekleyen = /odeme(n|niz)? (bekleniyor|bekliyor)|odeme(n|niz)i (tamamla|yap)|odeme bekle/.test(y);
    var form = hepsi("input,textarea,select").filter(function (e) { return !/^(hidden|checkbox|radio|submit|button|search|image)$/.test(e.type) && !e.closest("header,footer,nav") && gorunur(e); }).length > 3;
    if (sepet || bekleyen || form || !(tam || kisaBaslik || no || adres)) return '{"d":"belki"}';
    var c = { d: "tamam", no: no }; if (adres) c.y = 1; return JSON.stringify(c);
  } catch (e) { return ""; }
};

/* Kod isteyen mağaza (Linens, Taç, Fitmoda, Saat&Saat): kodu kullanıcı ister, girer ve onaylar; kutuya yazılan okunmaz, hiçbir düğmeye basılmaz.
   Sıradaki adımın geldiği ekranda görülünce sürücü kaldığı yerden sürdürülür (sur: uygulamanın "Devam et" betiği), müşteri "Devam et"e basmaz.
   Geldi sayılması: kod kutusu ve kod yazısı yok; adres kutusu yeni açılmış. Saat&Saat'te adres kod penceresinden önce açıktır: kod kutusu görülmüş ve
   teslimat formu kapanmış olmalı. Bu hâl 1,2 sn sürmeli. Görülmezse hiçbir şey olmaz, "Devam et" durur. Bir alışverişte en çok 3 kez */
window.DIPBU_KOD = function (sur) {
  try {
    var ss = sessionStorage, n = ss.getItem("dipbuOto"), dur = window.__dipbuStop || ss.getItem("dipbuStop");
    if (n) { if (dur) ss.removeItem("dipbuOto"); else if (document.readyState !== "loading" && !/\/o\d+$/.test(window.__dipbuDrvOn || "")) sur("o" + n); return; }      // sürdürülen akışta yeni sayfa geldi
    var K = JSON.parse(ss.getItem("dipbuKod") || "null"); if (!K || !dur || !document.body) { window.__dipbuKodT = 0; return; }
    var duz = function (s) { return String(s || "").toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " "); };
    var acik = function (e) {
      if (!e.getClientRects().length) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right <= 1 || r.left >= innerWidth - 1) return false;
      for (var p = e; p && p.nodeType === 1; p = p.parentElement) { var c = getComputedStyle(p); if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) < 0.05 || p.getAttribute("aria-hidden") === "true") return false; }
      return true;
    };
    var l = [].slice.call(document.querySelectorAll("input,textarea,select")).filter(function (e) { return !/^(hidden|checkbox|radio|submit|button|password|search|image)$/.test(e.type) && !e.closest("header,footer,nav,#dipbu-serit") && acik(e); });
    var ad = function (e) { return duz([e.name, e.id, e.placeholder, e.getAttribute("aria-label"), e.autocomplete, e.labels && e.labels[0] && e.labels[0].textContent].join(" ")); };
    var kod = l.some(function (e) { var a = ad(e); return /one time code|otp|sms|dogrulama|verif|onay kod|(^| )(code|kod|kodu|pin)( |$)/.test(a) && !/posta|postal|post ?code|zip|kupon|promo|indirim|hediye|coupon|ulke|country|alan kod|telefon kod/.test(a); })
      || l.filter(function (e) { return e.maxLength === 1; }).length > 3;
    if (kod && !K.g) { K.g = 1; ss.setItem("dipbuKod", JSON.stringify(K)); }
    var hazir = document.readyState === "complete" && !kod && !/sms dogrulama|otp dogrulama|gonderilen (kodu|sifreyi)|(onay|dogrulama) kodunu(zu)? gir|(telefonunuza|adresinize) gelen/.test(duz(document.body.innerText));
    if (hazir) {
      if (K.m === "saatsaat") { var f = document.querySelector("form#shipping_address"); hazir = !!K.g && !!f && !l.some(function (e) { return f.contains(e); }); }
      else hazir = !K.a && l.some(function (e) { var a = ad(e); return /adres|address/.test(a) && !/posta adres|mail|(^| )ip( |$)/.test(a); });
    }
    if (!hazir) { window.__dipbuKodT = 0; return; }
    if (!window.__dipbuKodT) { window.__dipbuKodT = Date.now(); return; } if (Date.now() - window.__dipbuKodT < 1200) return;
    window.__dipbuKodT = 0; ss.removeItem("dipbuKod"); n = +(ss.getItem("dipbuOtoN") || 0) + 1; if (n > 3) return;
    ss.setItem("dipbuOtoN", n); ss.setItem("dipbuOto", n); ss.removeItem("dipbuStop"); delete window.__dipbuStop; sur("o" + n);
  } catch (e) {}
};

/* Rehber: bedeni ve "Ekle"yi kullanıcı seçer. Mağazanın "Sepete ekle" penceresinde ürünün adı, rengi ve bedeni birebir okunursa sıradaki ürün açılır;
   okunamazsa ya da farklıysa açılmaz, kullanıcı kendisi geçer. Sepet açılınca ürünler ve tutar denetlenir, yalnız fark varsa yazılır.
   Bedene ve eklemeye hiç basmaz (yalnız "liste" açıksa beden listesini açar), mağazaya istek göndermez: ekrandaki yazıyı okur, beden listesi açıkken onu örten konum kutusunu görünüşte gizler. Mağazanın bütün öğeleri iç içe gölge ağaçlarında (shadow DOM) */
window.DIPBU_REHBER = function () {
  try {
    var G = JSON.parse(sessionStorage.getItem("dipbuRehber") || "null"); if (!G || !G.it || !document.body || window.__dipbuRehberGit) return;
    var yaz = function () { sessionStorage.setItem("dipbuRehber", JSON.stringify(G)); };
    var duz = function (s) { return String(s || "").toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ").trim(); };
    var bed = function (s) { return String(s || "").toUpperCase().replace(/\s+/g, "").replace(",", ".").replace(/^([2-6])X(?=[SL]$)/, function (m, n) { return "X".repeat(+n); }); };
    // Tek bedenli ürün ("OS", "Tek Beden"): mağazada beden düğmesi olmayabilir, beden aranmaz. Müşteri gerçek bir beden (S, 38) seçtiyse tek beden sayılmaz
    var tek = function (s) { return /^(os|u|std|standart|standard|tek ?(beden|ebat)|osf[amw]|one ?size|1 ?size)$/i.test(String(s || "").trim()); };
    // "bir": dosyada tek beden var. Pull&Bear çanta ve takıda tek bedeni "M" yazıyor (178 ürün), mağazada beden seçimi çıkmayabilir: beden görünmezse aranmaz, görünürse yine tutmalıdır
    var BEDEN = /^(\d?X{0,3}[SL]|M|\d{2}([.,]\d)?)$/;
    var para = function (s) { var m = String(s || "").match(/^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?\s*TL$/i); return m ? +(m[1].replace(/\./g, "") + "." + (m[2] || "0")) : 0; };
    var tl = function (v) { return v.toLocaleString("tr-TR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " TL"; };
    var yer = function (u) { try { var x = new URL(u, location.href); return decodeURIComponent(x.pathname).toLowerCase().replace(/\/+$/, "") + "#" + (x.searchParams.get("cS") || x.searchParams.get("colorId") || ""); } catch (e) { return ""; } };
    var gorunur = function (e) { var r = e.getBoundingClientRect(); return !!e.getClientRects().length && r.width > 1 && r.height > 1 && r.right > 1 && r.left < innerWidth - 1 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== "hidden"; };
    // Gölge ağaçlarıyla birlikte bütün öğeler
    var hepsi = []; (function gez(k) { var l = k.querySelectorAll("*"); for (var i = 0; i < l.length; i++) { hepsi.push(l[i]); if (l[i].shadowRoot) gez(l[i].shadowRoot); } })(document.body);
    // Öğenin ekrandaki yazıları, sırayla
    var yazilar = function (k) {
      var o = []; (function gez(n) {
        if (n.nodeType === 3) { var t = n.data.replace(/\s+/g, " ").trim(); if (t) o.push(t); return; }
        if (n.nodeType === 1) { if (/^(script|style|svg|template|noscript)$/i.test(n.tagName) || n.id === "dipbu-serit" || getComputedStyle(n).display === "none") return; }
        var c = n.shadowRoot ? n.shadowRoot.childNodes : n.tagName === "SLOT" && n.assignedNodes && n.assignedNodes().length ? n.assignedNodes() : n.childNodes;
        for (var i = 0; i < c.length; i++) gez(c[i]);
      })(k); return o;
    };
    // "Beden:" yazısının ardındaki beden, "Renk:" yazısının ardındaki renk
    var sonra = function (l, ad, i) { for (i = i || 0; i < l.length; i++) { var m = l[i].match(/^(beden|renk)\s*:\s*(.*)$/i); if (m && m[1].toLowerCase() === ad) return { i: i, v: m[2] || l[i + 1] || "" }; } return null; };
    // Şerit mağazanın üst düğmelerini (menü, arama, sepet, geri) kapatmaz: üstlerine geliyorsa altlarına iner. Sayfa kaydırılınca yeri değişmez
    var yerles = function (b) {
      if (window.scrollY > 40) return;
      var h = b.offsetHeight || 44, k = hepsi.filter(function (e) { return (/^(BUTTON|A|BUTTON-ELEMENT)$/.test(e.tagName) || e.getAttribute("role") === "button" || e.id === "buttonShopCart") && !b.contains(e) && gorunur(e); }).map(function (e) { return e.getBoundingClientRect(); }).filter(function (r) { return r.width < innerWidth / 2 && r.height < 90; }), t = 8, d = 1;
      while (d) { d = 0; k.forEach(function (r) { if (r.top < t + h && r.bottom > t) { t = r.bottom + 6; d = 1; } }); }
      b.style.top = Math.round(t > innerHeight / 3 ? 8 : t) + "px";
    };
    var serit = function (metin, kotu, dugme) {
      var b = document.getElementById("dipbu-serit");
      var ana = String(metin || "").split(".")[0]; if (!metin || window.__dipbuRehberX === ana) { if (b) b.remove(); return; }
      if (b && b.getAttribute("data-m") === metin) { yerles(b); return; } if (b) b.remove();
      b = document.createElement("div"); b.id = "dipbu-serit"; b.setAttribute("data-m", metin); b.setAttribute("role", "status");
      b.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;padding:12px 40px 12px 14px;border-radius:12px;font:600 14px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);white-space:pre-line;color:#fff;background:" + (kotu ? "#7a1020" : "#111");
      var t = document.createElement("span"); t.textContent = metin; b.appendChild(t);
      if (dugme) { var d = document.createElement("button"); d.type = "button"; d.textContent = "Sıradaki"; d.style.cssText = "float:right;margin:-6px 0 -6px 10px;height:32px;padding:0 12px;border:0;border-radius:16px;background:#fff;color:#111;font:inherit"; d.onclick = function () { G.it[G.i].gec = 1; git(); }; b.insertBefore(d, t); }
      var x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Kapat"); x.style.cssText = "position:absolute;right:6px;top:4px;width:32px;height:32px;border:0;background:none;color:inherit;font-size:22px"; x.onclick = function () { window.__dipbuRehberX = ana; b.remove(); }; b.appendChild(x);
      document.body.appendChild(b); yerles(b);
    };
    var bekleyen = function () { for (var i = 0; i < G.it.length; i++) if (!G.it[i].ok && !G.it[i].gec) return i; return -1; };
    var git = function (ms) { var j = bekleyen(); if (j < 0) return; G.i = j; yaz(); window.__dipbuRehberGit = 1; setTimeout(function () { location.assign(G.it[j].u); }, ms || 0); };
    var fark = function (m) { return m > 0 && G.dm > 0 && Math.abs(m - G.dm) >= Math.max(1, G.dm * 0.005) ? "Mağaza tutarı " + tl(m) + ", Dipbu'da " + tl(G.dm) : ""; };

    var sepetBak = function (satir, tut, say) {
      if (!satir.length) { serit(""); return; } var eksik = [], yanlis = [], kul = [];
      var kalan = G.it.filter(function (x) { return !(x.yok && !x.ok); });      // bedeni kalmamış, eklenmemiş ürün eksik sayılmaz, tutar o zaman karşılaştırılmaz
      kalan.forEach(function (x) {
        var ay = satir.filter(function (r) { return kul.indexOf(r) < 0 && (r.t.indexOf(duz(x.ad || x.n)) >= 0 || r.t.indexOf(duz(x.n)) >= 0); }), r = ay.filter(function (r) { return !x.sz || (r.sz === bed(x.sz) || (tek(x.sz) || x.bir) && !BEDEN.test(r.sz)); })[0];
        if (r) kul.push(r); else if (ay.length) yanlis.push(x.n.slice(0, 40) + ": seçtiğin beden " + x.sz + ", sepette " + ay[0].sz); else eksik.push("Sepette yok: " + x.n.slice(0, 40) + (x.sz && !tek(x.sz) ? ", " + x.sz : ""));
      });
      var u = yanlis.concat(eksik); if (!u.length) { if (say > kalan.length) u.push("Sepette başka ürün de var"); else if (kalan.length === G.it.length && fark(tut)) u.push(fark(tut)); }
      serit(u.join("\n"), 1);
    };

    // 1) Sepet açık: satırlar ve tutar okunur
    var kap = document.getElementById("items-container");
    if (kap && gorunur(kap)) {
      var l = yazilar(kap), satir = [], bas = 0, s, son = l.findIndex(function (x) { return /^(kampanya kodunuz|bunu begenebilirsin)/.test(duz(x)); }); if (son >= 0) l = l.slice(0, son);
      while ((s = sonra(l, "beden", bas))) { var on = l.slice(bas, s.i), ad = +((on.join(" ").match(/(\d+) adet/i) || [0, 1])[1]); satir.push({ t: on.map(duz), sz: bed(s.v), n: ad }); bas = s.i + 1; }
      if ((l.join(" ").match(/(^|\s)\d+ adet(?=\s|$)/gi) || []).length > satir.length) { serit(""); return; }      // beden yazmayan satır var: satırlar ayrılamaz, yanlış uyarı verilmez
      var top = document.getElementById("linePrice");
      sepetBak(satir, top ? yazilar(top).map(para).filter(Boolean)[0] || 0 : 0, satir.reduce(function (a, x) { return a + x.n; }, 0)); return;
    }

    // Stradivarius: sepet ayrı sayfa, satırların kendi sınıfları var (30 Aralık 2026'da görülen yapı)
    var STR = /(^|\.)stradivarius\.com$/.test(location.hostname);
    if (STR && document.querySelector("a.checkoutCart-product-name")) {
      var ys = yazilar(document.body), bd = [].slice.call(document.querySelectorAll(".checkoutCart-product-size")), sonra1 = function (a, b) { return !!(a.compareDocumentPosition(b) & 4); }, adl = [].slice.call(document.querySelectorAll("a.checkoutCart-product-name")), bas1 = document.querySelector(".checkoutCart-header-title"), sy = bas1 && bas1.textContent.match(/\((\d+)\)/), tp = ys.findIndex(function (x) { return duz(x) === "toplam"; });
      // Tek bedenli satırda beden düğmesi olmayabilir: her ada, kendisinden sonraki addan önce gelen beden yazılır
      sepetBak(adl.map(function (e, k) { var b = bd.filter(function (x) { return sonra1(e, x) && (!adl[k + 1] || sonra1(x, adl[k + 1])); })[0]; return { t: [duz(e.textContent)], sz: b ? bed(b.textContent) : "" }; }), tp >= 0 ? ys.slice(tp + 1, tp + 5).map(para).filter(Boolean)[0] || 0 : 0, sy ? +sy[1] : adl.length); return;
    }
    // Son yazı: mağazanın "Sepete ekle" penceresi açıkken çanta arkada kalır (iPhone, 30 Aralık), oradaki düğme söylenir
    var git1 = function () { return hepsi.filter(function (e) { return /^(BUTTON-ELEMENT|BUTTON|A)$/.test(e.tagName) && /^(sepete git|sepeti goruntule)$/.test(duz(e.textContent)) && gorunur(e); })[0]; };
    var son1 = function (R) { serit(R.t + ". " + (STR ? git1() ? "Sepeti görüntüle'ye dokun" : "Sepetini aç" : git1() ? "Sepete git'e dokun" : "Sağ üstteki çantaya dokun") + (R.f ? "\n" + R.f : ""), R.f ? 1 : 0); };

    // 2) Ürün sayfası: hangi ürünün sayfasındayız
    var bu = yer(location.href), j = !G.it[G.i].ok && yer(G.it[G.i].u) === bu ? G.i : G.it.findIndex(function (x) { return !x.ok && yer(x.u) === bu; });
    if (j < 0) { var R = window.__dipbuRehberSon; if (R && G.it.some(function (x) { return x.ok && yer(x.u) === bu; })) son1(R); else serit(""); return; }
    if (j !== G.i) { G.i = j; yaz(); }
    var it = G.it[j], isz = tek(it.sz) ? "" : it.sz, bsz = !isz && !!it.sz || !!it.bir, n = G.it.length, sira = n > 1 ? j + 1 + "/" + n + " · " : "", dugme = !G.dvm && G.it.some(function (x, k) { return k !== j && !x.ok && !x.gec; });
    var hata = hepsi.some(function (e) { return (e.tagName === "MODAL-ELEMENT" && e.getAttribute("type") === "error" || e.id === "newErrorModal" && e.textContent.trim()) && gorunur(e); });
    if (hata && !it.hata) { it.hata = 1; yaz(); }
    /* Mağazanın beden listesi açıksa: konum sorusu listenin üstünü örtüyordu (Bahadır'ın telefonu, 30 Aralık), liste açıkken yalnız görünüşte gizlenir, soru yanıtlanmaz,
       liste kapanınca geri gelir. Çerez penceresine dokunulmaz. İstenen beden görünür yere kaydırılır; listede yoksa ya da tükenmişse söylenir */
    var kutu = function (gizle) {
      var K = window.__dipbuRehberK; if (!gizle) { if (K) { K.style.removeProperty("visibility"); window.__dipbuRehberK = null; } return ""; }
      var a = hepsi.filter(function (e) { return e.id === "discardSaveStore" || !e.childElementCount && duz(e.textContent) === "konumunu kaydetmek ister misin"; })[0], ust = null;
      for (var e = a; e && e !== document.body; e = e.parentNode || e.host) { if (e.nodeType !== 1) continue; var y = yazilar(e).join(" "); if (y.length > 200 || /onetrust/i.test(e.id)) break; ust = e; }
      if (ust && /konumunu kaydetmek/.test(duz(yazilar(ust).join(" ")))) { ust.style.setProperty("visibility", "hidden", "important"); window.__dipbuRehberK = ust; return ""; }
      return a && gorunur(a) ? "Alttaki konum kutusunu kapat, " : "";
    };
    var bl = hepsi.filter(function (e) { return e.matches("button.size[role=option],button.size-item") && !e.closest("#CrossSellingModal,[role=grid]") && e.getClientRects().length; }), once = "", yok = "";
    if (!bl.length) { kutu(0); window.__dipbuRehberL = 0; }
    else {
      once = kutu(1); var adi = function (e) { return bed((e.querySelector(".name") || { textContent: yazilar(e)[0] }).textContent); };
      var hd = isz ? bl.filter(function (e) { return adi(e) === bed(isz); })[0] : null, hy = hd ? duz(yazilar(hd).join(" ")) : "";
      var bitti = hd && (hd.disabled || hd.getAttribute("aria-disabled") === "true" || /disabled|sold|out-?of|no-?stock|unavailable|coming|back-?soon/i.test(hd.className) || /benzer urun|tukendi|stokta yok|haber ver|yakinda/.test(hy));
      if (isz && bl.length > 1 && bl.every(function (e) { return adi(e); }) && (!hd || bitti)) yok = it.sz + (hd ? " kalmamış" : " bu listede yok");
      // Liste çizilirken yanılmamak için iki okumada da aynı görülmeli
      var ayni = window.__dipbuRehberL && window.__dipbuRehberL.y === yok; if (!ayni) window.__dipbuRehberL = { y: yok };
      if (ayni && (it.yok || "") !== yok) { it.yok = yok; yaz(); }
      if (hd && !bitti && !window.__dipbuRehberL.kay) { window.__dipbuRehberL.kay = 1; try { hd.scrollIntoView({ block: "nearest" }); } catch (e) {} }
    }
    /* Beden listesini açan düğmeye ("Ekle" / "Beden seç") sayfa başına bir kez, olağan tıklamayla basılır; bedeni müşteri seçer. Yalnız campaigns.js "liste" açıkken ve
       bedenli üründe (bedensizde düğme doğrudan ekler). Çerez penceresi açıkken beklenir; mağaza reddederse yeniden basılmaz */
    if (G.lst && !it.bir && !bl.length && !it.hata && !window.__dipbuRehberA && BEDEN.test(bed(it.sz)) && !hepsi.some(function (e) { return /^onetrust-banner-sdk$/.test(e.id) && gorunur(e); })) {
      var ac = hepsi.filter(function (e) { return (STR ? e.matches("#addCartButton button") && duz(e.textContent) === "beden sec" : e.tagName === "BUTTON-ELEMENT" && duz(e.textContent) === "ekle") && e.getClientRects().length && !e.closest("[role=dialog]"); })[0];
      if (ac && (window.__dipbuRehberH = (window.__dipbuRehberH || 0) + 1) > 2) { window.__dipbuRehberA = 1; ((ac.shadowRoot && ac.shadowRoot.querySelector("button")) || ac).click(); }
    }
    // Tek bedenli üründe mağaza yine de liste açıyorsa düğmenin adı "Ekle" değildir
    var tekSec = bl.length || STR && hepsi.some(function (e) { return e.matches("#addCartButton button") && duz(e.textContent) === "beden sec"; }) ? "tek bedeni seç" : "";
    // Beden kalmamışsa müşteri mağazada bilerek başkasını seçebilir: o beden artık onun seçimidir
    var uyar = function (b) { if (!it.sz || bed(b) === bed(it.sz) || bsz && !BEDEN.test(bed(b))) return false; if (it.yok) { it.sz = String(b).trim(); it.yok = ""; yaz(); return false; } serit("Sepete " + b + " girdi, seçtiğin beden " + it.sz, 1, dugme); return true; };
    var yonlendir = function (y) { if (it.yok) serit(sira + it.yok + ". Başka beden seç" + (n > 1 && bekleyen2() ? G.dvm ? " ya da Devam et'e dokun" : " ya da sıradakine geç" : ""), 1, dugme); else serit(sira + (once ? once + y : y.charAt(0).toLocaleUpperCase("tr") + y.slice(1)), 0, dugme); };
    var bekleyen2 = function () { return G.it.some(function (x, k) { return k !== j && !x.ok && !x.gec; }); };
    // Mağaza eklemeyi reddetti: yeniden denenmez, telefonun tarayıcısında açan bağlantı (Sepetim > Mağazada gör) söylenir
    if (hata || it.hata && !git1()) { serit("Eklenemedi. Mağazada gör ile dene", 1, dugme); return; }

    var eklendi = function (ad, f) {
      it.ok = 1; it.ad = ad; it.f = f; yaz();
      if (bekleyen() >= 0) { serit("Eklendi, sıradaki açılıyor"); git(1200); return; }
      var ek = G.it.filter(function (x) { return x.ok; }).length, tf = ek === n && G.it.every(function (x) { return x.f; }) ? fark(G.it.reduce(function (a, x) { return a + x.f; }, 0)) : "";
      window.__dipbuRehberSon = { t: ek < n ? ek + "/" + n + " eklendi" : n > 1 ? "Hepsi eklendi" : "Eklendi", f: tf }; son1(window.__dipbuRehberSon);
    };

    /* Stradivarius: "Sepete eklendi" penceresinde ad ve beden yazmıyor. Kullanıcının dokunduğu beden dinlenir (dokunuşa karışılmaz), pencere açılınca
       sepet sayısı o dokunuştan öncekinden tam bir fazlaysa ve sayfadaki REF numarası adresteki renkle bitiyorsa eklenmiş sayılır */
    if (STR) {
      var say1 = function () { var b = document.querySelector('button[aria-label="Sepetin"]'); if (!b) return -1; var t = b.textContent.trim(); return t === "" ? 0 : /^\d+$/.test(t) ? +t : -1; };
      if (!window.__dipbuRehberD) {
        window.__dipbuRehberD = 1;
        document.addEventListener("click", function (e) { try { var x = e.target.closest(".size-item,#addCartButton"); if (x) window.__dipbuRehberB = x.closest("#CrossSellingModal,[role=grid],[class*=imilar]") || document.querySelector("#CrossSellingModal.visible") ? null : { sz: x.id ? "" : x.textContent.trim(), say: say1(), yer: yer(location.href) }; } catch (z) {} }, true);
      }
      // Aynı ürünün ikinci bedeni eklenince mağaza "Sepete eklendi" yerine "Bedeninden emin değil misin?" penceresini açar
      var pn = document.querySelector("#CrossSellingModal.visible"), iki = document.querySelector(".DoubleSizeNotice__title"), B = window.__dipbuRehberB;
      if ((pn && gorunur(pn) && /sepete eklendi/.test(duz(pn.textContent)) || iki && gorunur(iki)) && B && B.yer === bu && B.say >= 0 && say1() === B.say + 1) {
        var hs = document.querySelector("h1.product-name"), rn = document.querySelector(".colorReference"), rk = rn && rn.textContent.match(/REF\.?\s*([\d\/]{6,})/i), cr = bu.split("#")[1], fy = document.querySelector(".product-price");
        if (hs && rk && cr && rk[1].replace(/\D/g, "").slice(-cr.length) === cr && (B.sz || !isz || it.bir)) {
          if (B.sz && uyar(B.sz)) return;
          eklendi(hs.textContent.trim(), fy ? yazilar(fy).map(para).filter(Boolean)[0] || 0 : 0); return;
        }
      }
      yonlendir(isz && !(it.bir && !tekSec) ? isz + " bedenini seç" : it.sz ? tekSec || "sepete ekle'ye dokun" : "sepete ekle"); return;
    }

    // 3) Mağazanın "Sepete ekle" penceresi: eklenen ürünün adı, rengi, bedeni ve fiyatı
    var sg = git1(), p = null;
    for (var k = sg, d = 0; k && k !== document.body && d < 25; d++, k = k.parentNode || k.host) { if (k.nodeType !== 1) continue; var q = yazilar(k), b0 = q.findIndex(function (x) { return duz(x) === "sepete ekle"; }); if (b0 >= 0 && (sonra(q, "beden", b0) || bsz && q.length > b0 + 3)) { p = q.slice(b0 + 1); break; } }
    if (p) {
      var bit = p.findIndex(function (x) { return /^(simdi satin al|sepete git|bunu begenebilirsin)$/.test(duz(x)); }); if (bit >= 0) p = p.slice(0, bit);
      var h = hepsi.filter(function (e) { return e.tagName === "H1" && gorunur(e) || e.tagName === "H1" && /short-description/.test(e.className); })[0], ad1 = h ? h.textContent.trim() : "", ref = null;
      hepsi.some(function (e) { var m = !e.childElementCount && e.textContent.match(/^\s*Ref\.?\s*(\d{6,})\s*·\s*(.+?)\s*$/); if (m) ref = m; return !!m; });
      var b1 = sonra(p, "beden"), r1 = sonra(p, "renk"), cs = (bu.split("#")[1] || ""), pf = p.map(para).filter(Boolean);
      var urunTam = !!(ad1 && ref && (b1 && b1.v || bsz) && p.some(function (x) { return duz(x) === duz(ad1); }) && (!cs || ref[1].slice(-cs.length) === cs) && (!r1 || duz(r1.v) === duz(ref[2])));
      if (urunTam && b1 && uyar(b1.v)) return;
      if (urunTam) {
        eklendi(ad1, pf.length ? Math.min.apply(null, pf) : 0); return;
      }
    }
    yonlendir(isz && it.bir ? bl.length ? isz + " bedenini seç" : "ekle'ye dokun" : isz ? isz + " bedeni seçip sepete ekle" : tek(it.sz) ? tekSec || "ekle'ye dokun" : "bedenini seçip sepete ekle");
  } catch (e) {}
};
