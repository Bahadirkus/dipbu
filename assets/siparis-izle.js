/* Sipariş onayını tanıma — uygulamanın mağaza penceresinde, sayfa kullanıcıya açıkken 2 saniyede bir çalışır (CapacitorView.swift, MagazaEkrani.java).
   Yalnızca okur: hiçbir düğmeye basmaz, hiçbir alana dokunmaz, sayfayı değiştirmez, hiçbir yere istek göndermez.
   Döner (metin):
     ""                          söylenecek bir şey yok
     {"d":"odeme"}               ödeme ekranı görünüyor (kart alanı ya da son sipariş düğmesi)
     {"d":"belki"}               onay sayfasına benziyor ama kesin değil: kullanıcıya sorulur
     {"d":"tamam","no":"…","y":1} onay yazısı görünüyor ("Siparişiniz alındı", "Ödeme tamamlandı"…). no: sayfada sipariş numarası yazıyorsa.
                                 y: adres de onay sayfası (…/success, …/completed); app.js ödeme ekranının bu alışverişte görülmüş olmasını arar;
                                 yalnız numara ve onay adresi birlikteyse aramaz
   Kural (Bahadır, 25 Aralık 2026): onay yazısı görülünce sorulmadan geçmiş siparişe geçer, görülmezse sorulur. Onay olmayan yazılar elenir:
   ödeme düğmesi ya da kart alanı olan sayfa, reddedilen ya da beklenen ödeme, adım çubuğu, koşul cümlesi, eski siparişler, doldurulan form.
   Siteden okunur: mağaza sayfasını değiştirirse uygulama güncellemesi beklemeden düzeltilir (tools/siparis-testi.js). */
window.DIPBU_SIP = function () {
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
