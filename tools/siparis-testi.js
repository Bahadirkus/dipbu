/* Sipariş onayını tanıyan betiğin (assets/siparis-izle.js) testleri — ağ yok, jsdom ile.
   En önemli kural: verilmemiş sipariş "tamam" sayılmaz. Şüphede "belki" (kullanıcıya sorulur) ya da boş döner.
   Onay sayfaları yaygın mağaza altyapılarının biçimine göre yazılmış taklitlerdir; gerçek sipariş verilmez. */
const fs = require("fs"), path = require("path");
let J; try { J = require("jsdom"); } catch (e) { console.log("ATLANDI: jsdom kurulu değil"); process.exit(0); }
const SRC = fs.readFileSync(path.join(__dirname, "..", "assets", "siparis-izle.js"), "utf8");
let gecen = 0, kalan = 0;
function oku(url, html) {
  const dom = new J.JSDOM("<!doctype html><html><body>" + html + "</body></html>", { url, runScripts: "outside-only", pretendToBeVisual: true }), w = dom.window;
  const gizli = e => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) if (n.hidden || n.style.display === "none") return true; return false; };
  w.Element.prototype.getClientRects = function () { return gizli(this) ? [] : [{}]; };
  w.Element.prototype.getBoundingClientRect = function () { return gizli(this) ? { width: 0, height: 0 } : { width: 300, height: 200 }; };
  // innerText: görünmeyen öğeler atlanır, blok öğeler ayrı satırdır
  const metin = n => n.nodeType === 3 ? n.data : n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName) || n.hidden || n.style.display === "none" ? "" : [...n.childNodes].map(metin).join("") + (/^(DIV|P|H\d|LI|SECTION)$/.test(n.tagName) ? "\n" : "");
  Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return metin(this); }, configurable: true });
  const once = w.document.documentElement.outerHTML; w.eval(SRC); const r = w.DIPBU_SIP(), ayni = once === w.document.documentElement.outerHTML; w.close();
  return ayni ? r : "SAYFAYI DEĞİŞTİRDİ";
}
const T = (no, y) => JSON.stringify(y === 0 ? { d: "tamam", no } : { d: "tamam", no, y: 1 }), O = '{"d":"odeme"}', B = '{"d":"belki"}';
const bak = (ad, url, html, istenen) => { const r = oku("https://www.magaza.test" + url, html); if (r === istenen) gecen++; else { kalan++; console.log("KALDI: " + ad + " — istenen " + (istenen || "(boş)") + ", çıkan " + (r || "(boş)")); } };

// Kesin onay
bak("Akinon biçimi", "/orders/completed/ab12/", "<h1>Siparişiniz Alındı</h1><p>Sipariş Numaranız: <b>9876543210</b></p>", T("9876543210"));
bak("Shopify biçimi", "/checkouts/cn/abc/thank-you", "<p>Sipariş #10234</p><h2>Siparişiniz onaylandı</h2>", T("10234"));
bak("büyük harf, numara ayrı satırda", "/checkout/onepage/success/", "<h1>SİPARİŞİNİZ BAŞARIYLA OLUŞTURULDU</h1><div>SİPARİŞ NO</div><div>TR-1029384</div>", T("TR-1029384"));
bak("numara cümlenin içinde", "/siparis-tamamlandi", "<div><p>Siparişiniz için teşekkür ederiz.</p><p>1002345678 numaralı siparişiniz hazırlanıyor.</p></div>", T("1002345678"));
bak("adres değişmeyen tek sayfa ödeme", "/checkout", "<h2>Siparişiniz alınmıştır.</h2><p>Sipariş kodunuz: WEB20261225</p>", T("WEB20261225", 0));
bak("havale ile sipariş", "/odeme/sonuc", "<h1>Siparişiniz oluşturuldu</h1><p>Sipariş No: 55667788</p><p>Teşekkürler</p>", T("55667788"));
bak("İngilizce", "/checkout/order-received/4455/", "<h1>Thank you for your order</h1><p>Order number: 445566</p>", T("445566"));

// Numara yazmasa da onay yazısı yeter (Bahadır, 25 Aralık 2026)
for (const m of ["Siparişiniz alındı", "Siparişin alındı!", "Ödeme tamamlandı", "Ödemeniz başarıyla tamamlandı", "Ödemeniz alındı.", "Ödeme işlemi başarıyla gerçekleşti", "Ödeme başarılı", "Alışverişiniz tamamlandı", "Siparişinizi aldık", "Siparişiniz için teşekkür ederiz", "Sipariş oluşturuldu", "Satın alma tamamlandı", "Your order has been received"])
  bak("yazı yeter: " + m, "/checkout", "<h1>" + m + "</h1><p>Teslimat 2-4 gün</p>", T("", 0));
bak("paragrafta yazı", "/checkout", "<div><p>Ödemeniz alındı, siparişiniz hazırlanıyor.</p></div>", T("", 0));

// Onay olmayan yazılar
bak("'Ödemeyi tamamla' düğmesi", "/checkout", "<h1>Ödeme</h1><button>Ödemeyi tamamla</button>", O);
bak("'Ödemeyi tamamla' başlığı", "/checkout", "<h1>Ödemeyi tamamla</h1>", "");
bak("sözleşme metni", "/checkout", "<p>Siparişiniz onaylandığında sözleşme kurulmuş olur. Ödemeniz alındıktan sonra ürün kargoya verilir.</p>", "");
bak("sözleşme: 'onaylandı sayılır'", "/checkout", "<p>Kutuyu işaretleyince siparişiniz onaylandı sayılır.</p>", "");
bak("soru", "/checkout", "<h2>Siparişiniz alındı mı?</h2>", "");
bak("adım çubuğu", "/checkout", '<div class="checkout-steps"><span>Sepet</span><span>Ödeme</span><span>Sipariş tamamlandı</span></div><p>Adres seç</p>', "");
bak("sınıfsız adım yazısı sorulur, taşınmaz", "/checkout", "<div><span>Sepet</span></div><div><span>Sipariş tamamlandı</span></div>", B);
bak("adres formu açık", "/checkout", "<p>Siparişiniz alındı</p>" + "<input type=text>".repeat(5), B);
bak("ödemesi beklenen sipariş sorulur", "/order/success", "<h1>Siparişiniz oluşturuldu</h1><p>Sipariş no: 12345678</p><p>Ödemeniz bekleniyor</p>", B);
bak("ödeme onaylanmadı", "/checkout", "<h1>Ödemeniz onaylanmadı</h1>", "");
bak("ödeme sırasında hata", "/checkout", "<h1>Ödeme sırasında bir hata oluştu</h1><p>Siparişiniz alındı</p>", "");

for (const m of ["Ödeme alınamadı", "Sipariş oluşturulamadı", "Siparişiniz oluşturulamadı", "Ödeme işlemi başarısız", "Ödeme reddedildi"]) bak("hata yazısı varken taşınmaz: " + m, "/checkout", "<h1>" + m + "</h1><p>Siparişiniz alındı</p>", "");

// Ödeme ekranı
bak("kart alanı", "/checkout", '<input name="cardNumber"><p>Siparişiniz alındı</p><p>Sipariş no: 12345678</p>', O);
bak("yalnız son düğme", "/odeme", "<h1>Ödeme</h1><button>Siparişi Tamamla</button>", O);
bak("kart çerçevesi", "/odeme", '<iframe src="https://static.iyzipay.com/form"></iframe>', O);
bak("sepetteki 'Siparişi tamamla' ödeme ekranı değildir", "/sepet", "<button>Siparişi Tamamla</button>", "");

// Verilmemiş sipariş hiçbir zaman "tamam" olmaz
bak("ödeme reddedildi, numara var", "/order/complete", "<h1>Ödemeniz alınamadı</h1><p>Sipariş no: 12345678</p><p>Siparişiniz oluşturuldu</p>", "");
bak("işlem başarısız", "/odeme/sonuc", "<h1>İşlem başarısız</h1><p>Sipariş No: 55667788</p>", "");
bak("eski sipariş (hesabım)", "/hesabim/siparisler/123", "<h1>Siparişiniz alındı</h1><p>Sipariş no: 12345678</p>", "");
bak("eski sipariş (users/orders)", "/users/orders/123", "<h1>Siparişiniz alındı</h1><p>Sipariş no: 12345678</p>", "");
bak("sipariş takibi", "/siparis-takip", "<p>Siparişiniz alındı</p><p>Sipariş no: 12345678</p>", "");
bak("bilgilendirme cümlesi", "/checkout/kargo", "<p>Siparişiniz alındığında e-posta gönderilir. Siparişiniz oluşturulduktan sonra sipariş no 12345678 ile takip edersin.</p>", "");
bak("ürün sayfası", "/elbise-12345678", "<h1>Elbise</h1><p>749,99 TL</p>", "");
bak("sepet sayfası", "/sepet", "<p>Siparişiniz alındı</p><p>Sipariş no: 12345678</p>", B);
bak("görünmeyen onay yazısı", "/checkout", '<div hidden><h1>Siparişiniz alındı</h1><p>Sipariş no: 12345678</p></div><p>Adres seç</p>', "");
bak("numara yok", "/orders/completed/x/", "<h1>Siparişiniz alındı</h1>", T(""));
bak("numara yerine yazı", "/orders/completed/x/", "<h1>Siparişiniz alındı</h1><p>Sipariş numarası e-postana gönderildi</p>", T(""));
bak("adres siparişe benzemiyor: yazı yeter, uygulama ödeme ekranını görmüş olmayı arar", "/kampanya", "<h1>Siparişiniz alındı</h1>", T("", 0));
bak("yalnız adres benziyor", "/order/success", "<h1>Hoş geldin</h1>", B);
bak("boş sayfa", "/checkout", "", "");

console.log("sipariş onayı: " + gecen + " geçti, " + kalan + " kaldı"); process.exit(kalan ? 1 : 0);
