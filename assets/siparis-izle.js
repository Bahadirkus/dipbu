/* Sipariş onayını tanıma — uygulamanın mağaza penceresinde, sayfa kullanıcıya açıkken 2 saniyede bir çalışır (CapacitorView.swift, MagazaEkrani.java).
   Yalnızca okur: hiçbir düğmeye basmaz, hiçbir alana dokunmaz, sayfayı değiştirmez, hiçbir yere istek göndermez.
   Döner (metin):
     ""                          söylenecek bir şey yok
     {"d":"odeme"}               ödeme ekranı görünüyor (kart alanı ya da son sipariş düğmesi)
     {"d":"belki"}               onay sayfasına benziyor ama kesin değil: kullanıcıya sorulur
     {"d":"tamam","no":"…"}      onay sayfası: "siparişiniz alındı" yazısı, sipariş numarası ve sipariş adresi birlikte; hata yazısı ve ödeme alanı yok
   Kesinlik kuralı bilerek dardır: verilmemiş sipariş verildi gösterilmez, şüphede kalan "belki" olur. app.js ayrıca ödeme ekranının görülmüş olmasını arar.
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

    // Sözcük tam bitmeli: "siparişiniz alındığında", "oluşturulduktan sonra" onay değildir
    var ONAY = /(siparis(iniz|in)?( isleminiz| islemi)?( basariyla| basarili bir sekilde)? (alindi|alinmistir|olusturuldu|olusturulmustur|tamamlandi|tamamlanmistir|onaylandi|onaylanmistir|verildi)|siparis(iniz)?i aldik|siparis(iniz|in) icin tesekkur( ederiz| ederi?z)?|thank you for your (order|purchase)|your order (has been (received|placed|confirmed)|is confirmed)|order confirmed)(?![a-z])/;
    var adres = /(order|siparis|checkout|payment|odeme)[^?]*(complet|success|tamam|onay|confirm|thank|tesekkur|sonuc|result|basarili|finish|summary|ozet)|thank-?_?you|tesekkur|siparis-?_?(tamam|onay|alindi)|order-?_?(complet|success|confirm|received)/.test(yol);
    var yazi = ONAY.test(y) && hepsi("h1,h2,h3,h4,h5,p,strong,b,span,div").some(function (e) {
      if (e.childElementCount > 3) return false; var t = duz(e.textContent).replace(/\s+/g, " ").trim();
      return t.length <= 200 && ONAY.test(t) && !e.closest("footer,nav,script,style,noscript") && gorunur(e);
    });
    if (!yazi) return adres && !sepet ? '{"d":"belki"}' : "";

    var no = "", m, R = [/siparis(inizin|iniz)? ?(numaraniz|numarasi|numara|no|kodunuz|kodu|id)(nuz|su)?\.?\s*[:#-]*\s*#?([a-z0-9][a-z0-9-]{3,23})(?![a-z0-9])/g, /()()()#?\b([a-z0-9][a-z0-9-]{3,23}) (numarali|nolu|no'lu) siparis/g, /()()()(?:siparis|order)(?: number| no)?\s*[:#]+\s*#?([a-z0-9][a-z0-9-]{3,23})(?![a-z0-9])/g];
    for (var i = 0; i < R.length && !no; i++) while ((m = R[i].exec(y))) {
      if ((m[4].match(/\d/g) || []).length < 4) continue;      // "sipariş no ile takip" gibi yazılar numara sayılmaz
      var b = m.index + m[0].indexOf(m[4]); no = ham.slice(b, b + m[4].length); break;
    }
    var siparisYolu = adres || /order|siparis|checkout|odeme|payment|onay/.test(yol);
    return no && siparisYolu && !sepet ? JSON.stringify({ d: "tamam", no: no }) : '{"d":"belki"}';
  } catch (e) { return ""; }
};
