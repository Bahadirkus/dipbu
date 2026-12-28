import SwiftUI
import UIKit
import WebKit
import Capacitor
import AuthenticationServices
import CryptoKit
import Security
import StoreKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        DipbuBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// Uygulamaya özel eklentiler burada tanıtılır (npm paketi değil, bu dosyada duruyor).
class DipbuBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(StoreCartPlugin())
        bridge?.registerPluginInstance(DipbuGirisPlugin())
        bridge?.registerPluginInstance(DipbuSatinPlugin())
        bridge?.registerPluginInstance(DipbuGeriPlugin())
        // Uygulamanın kendi ekranında iki parmakla yakınlaştırma ve kenardan taşma yok.
        webView?.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView?.scrollView.bouncesZoom = false
        #if DEBUG
        olcumBaslat()
        #endif
    }

    #if DEBUG
    // Sepet ölçümü (tools/sepet-olcum.sh): simülatörde verilen betik uygulamanın kendi ekranında çalışır. Yayın derlemesinde yoktur.
    private func olcumBaslat() {
        guard let b64 = ProcessInfo.processInfo.environment["DIPBU_OLCUM"], let d = Data(base64Encoded: b64), let js = String(data: d, encoding: .utf8) else { return }
        for t in [5.0, 12.0, 20.0, 30.0] {
            DispatchQueue.main.asyncAfter(deadline: .now() + t) { [weak self] in self?.webView?.evaluateJavaScript(js, completionHandler: nil) }
        }
    }
    #endif
}

// MARK: - Kenardan kaydırarak geri
// Sayfa geçişini iOS'un kendi hareketi çizer (parmağı izleme, alttaki sayfanın kayması, gölge, yarıda bırakınca dönme).
// Ayar bir kez açılır ve açık kalır: kapatılırsa iOS önceki sayfaların görüntüsünü saklamaz, altta boş sayfa çıkar.
// Uygun olmayan anda (alt pencere, yüz tarama) yalnızca parmak hareketi durdurulur. İleri gitme hareketi hiç yok: uygulamalarda böyle bir alışkanlık yok,
// sağ kenardan başlayan yatay listelerle de çakışırdı.

@objc(DipbuGeriPlugin)
public class DipbuGeriPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DipbuGeriPlugin"
    public let jsName = "DipbuGeri"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "izin", returnType: CAPPluginReturnPromise)]

    override public func load() {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.allowsBackForwardNavigationGestures = true
            self?.kenarBul()
            self?.yaridanSonraTamamla()
            self?.yedekBaslat()
            self?.uygula(false)
        }
    }

    private var yedek: SayfaYedegi?
    private func yedekBaslat() {
        guard let w = bridge?.webView else { return }
        yedek = SayfaYedegi(w)
        kenar.forEach { yedek?.izle($0) }
    }

    // iOS 26 her yön için iki tanıyıcı ekler: kenardan başlayan ve (kapalı gelen) ekranın ortasından başlayan. İkincisi hiç açılmaz: galeriler ve yatay şeritler ortadan kaydırılıyor.
    private var kenar: [UIScreenEdgePanGestureRecognizer] = []
    private func kenarBul() {
        for case let g as UIScreenEdgePanGestureRecognizer in bridge?.webView?.gestureRecognizers ?? [] where g.isEnabled {
            if g.edges == .left { kenar.append(g) } else { g.isEnabled = false }
        }
    }

    // iOS'un kendi uygulamalarında sayfa yarıyı geçince bırakılırsa geri gidilir; web görünümünde ise parmak yavaşlayarak bırakılırsa %80'de bile geri kapanıyor.
    // iOS kararı parmağın hızına bakarak veriyor: hız sorulduğunda, yarı geçilmişse ve parmak geri çekilmiyorsa "ileri doğru hızlı" yanıtı verilir.
    // Resmi bir ayarı yok; iOS bir gün başka türlü karar verirse bu bölüm etkisiz kalır ve hareket Safari'deki gibi çalışır.
    private func yaridanSonraTamamla() {
        for g in kenar {
            guard let asil: AnyClass = object_getClass(g) else { continue }
            let ad = "DipbuGeri_" + NSStringFromClass(asil), sec = #selector(UIPanGestureRecognizer.velocity(in:))
            guard let m = class_getInstanceMethod(asil, sec) else { continue }
            var yeni: AnyClass? = NSClassFromString(ad)
            if yeni == nil, let c = objc_allocateClassPair(asil, ad, 0) {
                typealias Hiz = @convention(c) (UIPanGestureRecognizer, Selector, UIView?) -> CGPoint
                let onceki = unsafeBitCast(method_getImplementation(m), to: Hiz.self)
                let blok: @convention(block) (UIPanGestureRecognizer, UIView?) -> CGPoint = { g, v in
                    var h = onceki(g, sec, v)
                    if g.state == .changed || g.state == .ended, let en = g.view?.bounds.width, en > 0, g.translation(in: g.view).x > en / 2, h.x > -50 { h.x = max(h.x, 1500) }
                    return h
                }
                class_addMethod(c, sec, imp_implementationWithBlock(blok), method_getTypeEncoding(m))
                objc_registerClassPair(c); yeni = c
            }
            if let c = yeni { object_setClass(g, c) }
        }
    }

    private func uygula(_ acik: Bool) {
        kenar.forEach { $0.isEnabled = acik }
    }

    @objc func izin(_ call: CAPPluginCall) {
        let acik = call.getBool("acik") ?? false
        DispatchQueue.main.async { [weak self] in
            self?.uygula(acik)
            call.resolve()
        }
    }
}

// Ekrandan kalktığını haber veren görüntü (SayfaYedegi)
private final class YedekGorunum: UIImageView {
    var kalkti: (() -> Void)?
    override func didMoveToWindow() { super.didMoveToWindow(); if window == nil, let k = kalkti { kalkti = nil; k() } }
}

// Kenardan geri giderken alttaki sayfanın görüntüsünü iOS yalnız son birkaç sayfa için saklar; daha eskisine dönerken altta boş sayfa çıkıyordu.
// Burada sayfadan ayrılırken küçük bir görüntü ayrıca saklanır ve YALNIZCA iOS'unki yoksa kullanılır. Site haber verir (app.js, geriGor): sayfa yeniden
// çizilmeden hemen önce, bu yüzden görüntü ayrılınan sayfanındır. Kayıt geçmiş kaydına bağlıdır; adres tutmazsa ya da emin olunamazsa boş bırakılır.
private final class SayfaYedegi: NSObject, WKScriptMessageHandler {
    private struct Kayit { let oge: WKBackForwardListItem; let elle: Bool; var veri: Data?; var no: Int; let boy: CGSize; let koyu: Bool }
    private weak var web: WKWebView?
    private var kayitlar: [Kayit] = []      // eskiden yeniye
    private var no = 0
    private var hazir = false
    private let sira = DispatchQueue(label: "dipbu.geri", qos: .utility)

    init(_ w: WKWebView) {
        web = w
        super.init()
        w.configuration.userContentController.add(self, name: "dipbuGeri")
        NotificationCenter.default.addObserver(self, selector: #selector(bosalt), name: UIApplication.didReceiveMemoryWarningNotification, object: nil)
    }
    @objc private func bosalt() { for i in kayitlar.indices { kayitlar[i].veri = nil; kayitlar[i].no = 0 } }

    // y: "geri" yeni sayfaya geçildi, ekrandaki bir önceki kayıt · "simdi" ekrandaki geçerli kayıt · h: ayrılınan adres · elle: o kayıt dokunuşla mı açılmıştı
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, let w = web, let d = m.body as? [String: Any], let y = d["y"] as? String else { return }
        if y == "hazir" { hazir = true; return }
        guard let h = d["h"] as? String else { return }
        let l = w.backForwardList
        guard let oge = y == "geri" ? l.backItem : l.currentItem else { return }
        let eski = kayitlar.firstIndex { $0.oge === oge }.map { kayitlar.remove(at: $0) }      // eski görüntü her durumda düşer
        var k = Kayit(oge: oge, elle: eski?.elle ?? (d["elle"] as? Bool ?? false), veri: nil, no: 0, boy: w.bounds.size, koyu: w.traitCollection.userInterfaceStyle == .dark)
        let gecerli = l.backList + [l.currentItem].compactMap { $0 }
        kayitlar.removeAll { e in !gecerli.contains { $0 === e.oge } }
        defer { kayitlar.append(k); if kayitlar.count > 20 { kayitlar.removeFirst(kayitlar.count - 20) } }
        let f = oge.url.fragment(percentEncoded: false) ?? "/"
        guard ("#" + f) == (h.removingPercentEncoding ?? h), w.window != nil, k.boy.width > 0, k.boy.height > 0 else { return }
        // Ekrandakinin görüntüsü çağrı dönmeden hazır olur (birkaç ms). Sonradan gelirse yeni sayfayı gösteriyor olabilir: kullanılmaz.
        let ayar = WKSnapshotConfiguration(); ayar.afterScreenUpdates = false
        var g: UIImage?, bitti = false
        w.takeSnapshot(with: ayar) { im, _ in if !bitti { g = im } }
        bitti = true
        guard let resim = g else { return }
        no += 1; k.no = no
        let n = no, boy = k.boy
        sira.async { [weak self] in
            let b = UIGraphicsImageRendererFormat(); b.scale = 2; b.opaque = true
            let v = UIGraphicsImageRenderer(size: boy, format: b).jpegData(withCompressionQuality: 0.7) { _ in resim.draw(in: CGRect(origin: .zero, size: boy)) }
            if n == 1 { _ = UIImage(data: v)?.preparingForDisplay() }      // ilk açılış ~30 ms sürüyor: hareketin başında değil burada harcanır
            DispatchQueue.main.async {
                guard let self = self, let i = self.kayitlar.firstIndex(where: { $0.no == n }) else { return }
                self.kayitlar[i].veri = v
            }
        }
    }

    func izle(_ g: UIGestureRecognizer) { g.addTarget(self, action: #selector(hareket(_:))) }

    // Hareket başladı: iOS'un alttaki sayfa için koyduğu görünüm boşsa yedek onun içine konur; hareket bitince iOS o görünümü kendisi kaldırır.
    // Görünüm düzeni beklenenden farklıysa hiçbir şey yapılmaz.
    @objc private func hareket(_ g: UIGestureRecognizer) {
        guard g.state == .began, let w = web else { return }
        guard let yer = altYer(w) else { return }
        guard let oge = w.backForwardList.backItem, let k = kayitlar.last(where: { $0.oge === oge }), k.elle, k.boy == w.bounds.size,
              k.koyu == (w.traitCollection.userInterfaceStyle == .dark), let v = k.veri, let im = UIImage(data: v) else { return }
        hazir = false
        // iOS'un görüntüsü varsa ona dokunulmaz; yalnız kalktığı an izlenir
        let r = YedekGorunum(image: yer.layer.contents == nil ? im : nil); r.frame = yer.bounds
        r.kalkti = { [weak self] in self?.ortuKoy(im, oge) }
        if yer.layer.contents != nil { im.prepareForDisplay { _ in } }
        yer.addSubview(r)
    }

    // iOS yedeği kaldırdığında geri gidilen sayfa bir iki kare daha çizilmemiş olabiliyor (beyaz görünüyordu): aynı görüntü, site "çizildi" diyene kadar
    // (en az 0,12, en çok 0,7 sn) üstte kalır. Dokunuşu engellemez. Vazgeçildiyse geçerli kayıt değişmemiştir, konmaz.
    private func ortuKoy(_ im: UIImage, _ oge: WKBackForwardListItem) {
        guard let w = web, w.window != nil, w.backForwardList.currentItem === oge else { return }
        let o = UIImageView(image: im); o.frame = w.bounds
        w.addSubview(o)
        let t0 = CACurrentMediaTime()
        func bak() {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.03) { [weak self] in
                let s = CACurrentMediaTime() - t0
                if s < 0.7, self != nil, s < 0.12 || self?.hazir == false { bak(); return }
                o.removeFromSuperview()
            }
        }
        bak()
    }

    // Hareket sürerken sayfa bir kabın içine alınır; kapta sayfanın dışında kalan, onunla aynı boyda ve içi boş tek düz görünüm alttaki sayfanın yeridir
    private func altYer(_ w: WKWebView) -> UIView? {
        guard let kap = w.subviews.first(where: { $0 !== w.scrollView && w.scrollView.isDescendant(of: $0) }) else { return nil }
        var aday: [UIView] = []
        func bak(_ v: UIView) {
            if v === w.scrollView { return }
            if v.subviews.isEmpty { if type(of: v) == UIView.self, v.bounds.size == w.bounds.size { aday.append(v) }; return }
            v.subviews.forEach(bak)
        }
        bak(kap)
        return aday.count == 1 ? aday[0] : nil
    }
}

// MARK: - Mağaza sepeti
// Mağazanın kendi sitesini uygulama içinde açar; Dipbu'nun verdiği betik o sayfada çalışır:
// ürünleri mağazanın sepetine ekler, sonra ödeme sayfasına geçer ve kayıtlı adresi boş alanlara yazar.
// Onay kutusu işaretlenmez, form gönderilmez, ödeme yapılmaz; bunlar kullanıcıdadır.

@objc(StoreCartPlugin)
public class StoreCartPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StoreCartPlugin"
    public let jsName = "StoreCart"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "temizle", returnType: CAPPluginReturnPromise)
    ]

    private weak var shown: StoreCartViewController?

    // Çıkış yapılınca mağaza penceresinde kalan mağaza girişleri, sepetleri ve çerezleri silinir. Dipbu'nun kendi sayfası da aynı depoyu
    // kullanır (capacitor://localhost); onun kaydına dokunulmaz, orada cihaz kimliği durur.
    @objc func temizle(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let depo = WKWebsiteDataStore.default(), tur = WKWebsiteDataStore.allWebsiteDataTypes()
            depo.fetchDataRecords(ofTypes: tur) { l in
                depo.removeData(ofTypes: tur, for: l.filter { $0.displayName.contains(".") }) { call.resolve() }
            }
        }
    }

    @objc func open(_ call: CAPPluginCall) {
        guard let start = call.getString("url"), let startURL = URL(string: start), startURL.scheme == "https", let host = startURL.host,
              let checkout = call.getString("checkout"), let checkoutURL = URL(string: checkout), checkoutURL.scheme == "https", checkoutURL.host == host,
              let cart = call.getString("cart"), !cart.isEmpty else {
            call.reject("Eksik ya da geçersiz bilgi")
            return
        }
        let title = call.getString("title") ?? host
        let fill = call.getString("fill") ?? ""
        let prep = call.getString("prep") ?? ""
        let checkoutScript = call.getString("checkoutScript") ?? ""
        // entry: mağazaya ortaklık bağlantısı üzerinden girilecekse ilk açılacak adres (başka alan adı olabilir, mağazaya yönlenir).
        var entryURL: URL? = nil
        // Bağlantıdaki {…} yer tutucuları iOS 16'da adres sayılmıyor: tarayıcının yaptığı gibi kodlanır, başka bir şeyi değişmez
        if let e = call.getString("entry"), let u = URL(string: e.replacingOccurrences(of: "{", with: "%7B").replacingOccurrences(of: "}", with: "%7D")), u.scheme == "https" { entryURL = u }
        // cover: hazırlık ekranının en uzun kalacağı süre (saniye). Ürünleri tek tek açan mağazalarda uzun tutulur.
        let coverMax = min(max(call.getDouble("cover") ?? 45, 20), 480)
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let top = self.bridge?.viewController else { call.reject("Ekran açılamadı"); return }
            if self.shown != nil { call.reject("Mağaza ekranı zaten açık"); return }
            let vc = StoreCartViewController(startURL: startURL, checkoutURL: checkoutURL, host: host, storeTitle: title, cartScript: cart, fillScript: fill, prepScript: prep, checkoutScript: checkoutScript)
            vc.entryURL = entryURL
            vc.coverMax = coverMax
            vc.adimSayisi = min(max(call.getInt("adim") ?? 4, 1), 4)
            vc.resumeScript = call.getString("resume") ?? ""
            vc.yerinde = call.getInt("yerinde") == 1
            vc.izleScript = call.getString("izle") ?? ""
            vc.onEvent = { [weak self] name, data in self?.notifyListeners(name, data: data) }
            vc.modalPresentationStyle = .fullScreen
            self.shown = vc
            top.present(vc, animated: true) { call.resolve() }
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.shown?.closeTapped()
            call.resolve()
        }
    }
}

final class StoreCartViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private let startURL: URL
    private let checkoutURL: URL
    private let host: String
    private let storeTitle: String
    private let cartScript: String
    private var fillScript: String
    private let prepScript: String
    private let checkoutScript: String
    private var stopCode = ""
    private var stepsDone = false
    // Mağazanın sepet tutarı Dipbu'dakinden farklıysa ödeme ekranında durum yazısı olarak görünür
    private var fark = ""
    // Ürünlerin bir kısmı sepete girmediyse hangisi olduğu: ödemeden önce görülsün diye durum yazısının altında hep durur
    private var eksik = ""
    private var web: WKWebView!
    private let status = UILabel()
    // Hazırlık bitene kadar mağaza sayfasının üstünü kapatır; kullanıcı sayfaya dokunamaz.
    private let cover = UIView()
    private let yukleme = SepetYukleme()
    private let statusBox = UIStackView()
    // Hazırlık ekranında gösterilecek adım sayısı (yalnızca sepet dolduruluyorsa 2)
    var adimSayisi = 4
    // 0: mağaza sayfası yükleniyor, 1: sepete ekleniyor, 2: ödeme sayfası, 3: otomatik işlem yok
    private var phase = 0
    private var closed = false
    // Her sayfa yüklenişinde artar; "son yüklemeden beri bir şey olmadı" denetimi için
    private var loadGen = 0
    private var lastCode = ""
    var entryURL: URL?
    // Sürücü ilk açılan mağaza sayfasında başlar; önce checkoutURL'ye gidilmez (sürücü oradan da sepete geçeceği için o sayfa boşuna yükleniyordu)
    var yerinde = false
    // "Devam et": kullanıcı kendi adımını (giriş, onay kodu, beden seçimi) bitirince sürücü kaldığı yerden sürer. Boşsa düğme çıkmaz
    var resumeScript = ""
    // Sipariş onayını tanıyan betik (assets/siparis-izle.js): yalnızca okur
    var izleScript = ""
    private var sonSiparis = ""
    private var devamNo = 0
    private let devam = UIButton(type: .system)
    private let baslik = UILabel()
    // Sayfa kullanıcıya açıkken mağaza adının yerinde duran, değiştirilemeyen adres satırı
    private let adres = AdresSatiri()
    // Ekranda gerçekten açık olan sayfanın adresi. web.url açılmakta olan sayfayı da gösterir; içerik gelmeden adres değişmiş görünmesin
    private var acikSayfa: URL?
    private var izle: [NSKeyValueObservation] = []
    var coverMax: TimeInterval = 45
    var onEvent: ((String, [String: Any]) -> Void)?

    init(startURL: URL, checkoutURL: URL, host: String, storeTitle: String, cartScript: String, fillScript: String, prepScript: String, checkoutScript: String) {
        self.startURL = startURL
        self.checkoutURL = checkoutURL
        self.host = host
        self.storeTitle = storeTitle
        self.cartScript = cartScript
        self.fillScript = fillScript
        self.prepScript = prepScript
        self.checkoutScript = checkoutScript
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) kullanılmıyor") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        let cfg = WKWebViewConfiguration()
        cfg.applicationNameForUserAgent = "Version/17.0 Mobile/15E148 Safari/604.1"
        // Mağazanın tanıtım videosu kendiliğinden (hele tam ekran) açılmasın: video yalnızca kullanıcı dokununca, sayfanın içinde oynar
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = .all
        cfg.userContentController.add(self, name: "dipbu")
        // Gömülü üçüncü taraf içeriklerin "çerezlere ve web sitesi verilerine erişim" isteği sorulmadan reddedilir.
        let deny = "try{var d=function(){return Promise.reject(new DOMException('denied','NotAllowedError'))};Document.prototype.requestStorageAccess=d;if('requestStorageAccessFor' in Document.prototype){Document.prototype.requestStorageAccessFor=d}}catch(e){}"
        cfg.userContentController.addUserScript(WKUserScript(source: deny, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        // Mağaza sayfasında çift dokunuşla ya da yazı alanına dokununca yakınlaştırma olmasın.
        let noZoom = "try{var s=document.createElement('style');s.textContent='html,body{touch-action:manipulation!important}';document.documentElement.appendChild(s);var m=document.querySelector('meta[name=viewport]');if(!m&&document.head){m=document.createElement('meta');m.name='viewport';document.head.appendChild(m)}if(m){m.setAttribute('content','width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')}}catch(e){}"
        cfg.userContentController.addUserScript(WKUserScript(source: noZoom, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = self
        web.uiDelegate = self
        // Hazırlık sürerken kapalı: iOS bütün uygulamada yalnız son birkaç sayfanın görüntüsünü saklar; otomatik adımların açtığı sayfalar Dipbu'nunkileri
        // siliyor, pencere kapandıktan sonra kenardan geri giderken altta boş sayfa çıkıyordu. Ekran kullanıcıya açılınca açılır (uncover).
        web.allowsBackForwardNavigationGestures = false

        let close = UIButton(type: .system)
        close.setTitle("Kapat", for: .normal)
        close.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        close.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
        close.setContentHuggingPriority(.required, for: .horizontal)
        close.setContentCompressionResistancePriority(.required, for: .horizontal)      // uzun alan adı "Kapat"ı ekrandan itmesin

        baslik.text = storeTitle
        baslik.font = .systemFont(ofSize: 17, weight: .semibold)
        baslik.textAlignment = .center
        adres.isHidden = true
        adres.addTarget(self, action: #selector(adresTapped), for: .touchUpInside)
        izle = [
            // Sayfa yenilenmeden değişen yol (aynı alan adı): tam adres güncel kalsın
            web.observe(\.url) { [weak self] w, _ in
                guard let self = self, let y = w.url, let a = self.acikSayfa, y.host == a.host, y.scheme == a.scheme else { return }
                self.odemedenCikti(y)
                self.acikSayfa = y; self.adresYaz()
            },
            web.observe(\.hasOnlySecureContent) { [weak self] _, _ in self?.adresYaz() }
        ]

        // Mağaza adı tam ortada dursun: solda "Kapat" kadar yer sağda da bırakılır
        let bosluk = UIView()

        let head = UIStackView(arrangedSubviews: [close, baslik, adres, bosluk])
        head.axis = .horizontal
        head.alignment = .center
        head.spacing = 12
        head.isLayoutMarginsRelativeArrangement = true
        head.layoutMargins = UIEdgeInsets(top: 6, left: 16, bottom: 6, right: 16)

        status.font = .systemFont(ofSize: 15)
        status.textColor = .secondaryLabel
        status.numberOfLines = 3
        devam.setTitle("Devam et", for: .normal)
        devam.titleLabel?.font = .systemFont(ofSize: 15, weight: .semibold)
        devam.setContentHuggingPriority(.required, for: .horizontal)
        devam.setContentCompressionResistancePriority(.required, for: .horizontal)
        devam.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        devam.addTarget(self, action: #selector(devamTapped), for: .touchUpInside)
        devam.isHidden = true
        statusBox.addArrangedSubview(status)
        statusBox.addArrangedSubview(devam)
        statusBox.isHidden = true
        statusBox.axis = .horizontal
        statusBox.alignment = .center
        statusBox.spacing = 12
        statusBox.isLayoutMarginsRelativeArrangement = true
        statusBox.layoutMargins = UIEdgeInsets(top: 0, left: 16, bottom: 8, right: 16)

        let all = UIStackView(arrangedSubviews: [head, statusBox, web])
        all.axis = .vertical
        all.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(all)
        NSLayoutConstraint.activate([
            all.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            all.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            all.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            all.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            bosluk.widthAnchor.constraint(equalTo: close.widthAnchor),
            head.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
        ])

        cover.backgroundColor = .systemBackground
        cover.translatesAutoresizingMaskIntoConstraints = false
        yukleme.kur(adimSayisi)
        yukleme.translatesAutoresizingMaskIntoConstraints = false
        cover.addSubview(yukleme)
        view.addSubview(cover)
        NSLayoutConstraint.activate([
            cover.topAnchor.constraint(equalTo: web.topAnchor),
            cover.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            cover.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            cover.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            yukleme.centerXAnchor.constraint(equalTo: cover.centerXAnchor),
            yukleme.centerYAnchor.constraint(equalTo: cover.centerYAnchor, constant: -40),
            yukleme.leadingAnchor.constraint(greaterThanOrEqualTo: cover.leadingAnchor, constant: 32)
        ])
        hataKur()
        yukleme.adimaGec(0)
        kapakSuresi()
        web.load(URLRequest(url: entryURL ?? startURL))
        girisBekle()
        yavasBak()
        if !izleScript.isEmpty { siparisBak() }
    }

    // Bir şey takılırsa kullanıcı kapalı ekranda kalmasın. İlk sayfa hâlâ gelmediyse yükleme kesilmez; süre, sayfa gelince yeniden başlar
    private var kapakNo = 0
    private var kapakDoldu = false
    private func kapakSuresi() {
        kapakNo += 1
        kapakDoldu = false
        kapakBak(kapakNo, coverMax, min(coverMax, 480 - coverMax))
    }

    // Süre dolduğunda akış hâlâ ilerliyorsa (yavaş internet) yarıda kesilmez: en çok bir o kadar daha, toplam 480 saniyeyi geçmeden beklenir
    private func kapakBak(_ no: Int, _ sure: TimeInterval, _ uzatma: TimeInterval) {
        DispatchQueue.main.asyncAfter(deadline: .now() + sure) { [weak self] in
            guard let self = self, !self.closed, no == self.kapakNo, !self.cover.isHidden, self.devamNo == 0 else { return }
            if self.phase == 0 { self.kapakDoldu = true; if self.hataKutu.isHidden { self.hataGoster("Sayfa geç açılıyor", 0, nil) }; return }
            if !self.hataKutu.isHidden { return }
            if self.phase == 2, uzatma >= 15, Date().timeIntervalSince(self.sonHareket) < 30 { self.kayit("sure uzatildi"); self.kapakBak(no, 15, uzatma - 15); return }
            self.stopBot()
            self.say("Kalan adım sende")
            self.uncover()
        }
    }

    // MARK: Açılmayan sayfa

    // Sayfa açılmayınca (internet yok, mağaza cevap vermiyor) boş beyaz ekran yerine ne olduğu ve "Yeniden dene" görünür.
    // Ürün ve beden sepet betiğinde durduğu için yeniden denemede kaybolmaz
    private let hataKutu = UIView()
    private let hataBaslik = UILabel()
    private var hataEvre = 0
    private var hataURL: URL?
    private var denendi = false, durTemizle = false

    private func hataKur() {
        hataBaslik.font = .systemFont(ofSize: 17, weight: .semibold)
        hataBaslik.textAlignment = .center
        hataBaslik.numberOfLines = 0
        let alt = UILabel()
        alt.text = "İnternetini kontrol et."
        alt.font = .systemFont(ofSize: 15)
        alt.textColor = .secondaryLabel
        alt.textAlignment = .center
        alt.numberOfLines = 0
        let dene = UIButton(type: .system)
        dene.setTitle("Yeniden dene", for: .normal)
        dene.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        dene.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        dene.addTarget(self, action: #selector(yenidenDene), for: .touchUpInside)
        let s = UIStackView(arrangedSubviews: [hataBaslik, alt, dene])
        s.axis = .vertical
        s.alignment = .center
        s.spacing = 6
        s.setCustomSpacing(14, after: alt)
        s.translatesAutoresizingMaskIntoConstraints = false
        hataKutu.backgroundColor = .systemBackground
        hataKutu.isHidden = true
        hataKutu.translatesAutoresizingMaskIntoConstraints = false
        hataKutu.addSubview(s)
        view.addSubview(hataKutu)
        NSLayoutConstraint.activate([
            hataKutu.topAnchor.constraint(equalTo: web.topAnchor),
            hataKutu.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            hataKutu.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            hataKutu.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            s.centerXAnchor.constraint(equalTo: hataKutu.centerXAnchor),
            s.centerYAnchor.constraint(equalTo: hataKutu.centerYAnchor, constant: -40),
            s.leadingAnchor.constraint(greaterThanOrEqualTo: hataKutu.leadingAnchor, constant: 32)
        ])
    }

    private func hataGoster(_ yazi: String, _ evre: Int, _ url: URL?) {
        kayit("acilmayan sayfa: \(yazi)")
        hataEvre = evre
        hataURL = url
        hataBaslik.text = yazi
        hataKutu.isHidden = false
        UIAccessibility.post(notification: .screenChanged, argument: hataBaslik)
    }

    // Cevap 20 saniyede gelmezse söylenir; yükleme sürer, sayfa gelirse akış kendiliğinden devam eder
    private func yavasBak() {
        let no = kapakNo, gen = loadGen
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            guard let self = self, !self.closed, no == self.kapakNo, self.hataKutu.isHidden else { return }
            if self.phase == 0 { self.hataGoster("Sayfa geç açılıyor", 0, nil) }
            else if self.phase == 2, gen == self.loadGen { self.hataGoster("Sayfa geç açılıyor", 2, self.hataURL) }
        }
    }

    @objc private func yenidenDene() {
        guard !closed, !hataKutu.isHidden else { return }
        hataKutu.isHidden = true
        denendi = true
        loadGen += 1       // önceki denemenin süreleri bu denemeyi yarıda kesmesin
        commitNo += 1
        kayit("yeniden dene \(hataEvre)")
        kapakSuresi()
        if hataEvre == 0 {
            phase = 0
            girisNo = 0
            ilkAc = 0
            yukleme.sifirla()
            yukleme.adimaGec(0)
            web.load(URLRequest(url: entryURL ?? startURL))
            girisBekle()
        } else {
            // Sepete eklenmiş ürünler durur: açılmayan sayfa yeniden açılır, sürücü kaldığı yerden sürer
            phase = 2
            yenidenAc = 0
            durTemizle = true
            web.load(URLRequest(url: hataURL ?? checkoutURL))
        }
        yavasBak()
    }

    // Ortaklık bağlantısı mağazaya ulaşmazsa (8 saniye ya da yükleme hatası): önce aynı bağlantı bir kez daha açılır, o da olmazsa mağazanın kendi adresi.
    // Mağazaya yönlenmiş ama yavaş açılan sayfa bırakılmaz: web.url yönlendirmeyi sayfa gelmeden gösterir
    private var girisNo = 0
    private func girisBekle() {
        guard entryURL != nil, girisNo < 2 else { return }
        let no = girisNo
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
            guard let self = self, no == self.girisNo, !self.onStore(self.web.url) else { return }
            _ = self.girisIlerle()
        }
    }
    private func girisIlerle() -> Bool {
        guard let giris = entryURL, !closed, phase == 0, girisNo < 2 else { return false }
        girisNo += 1
        kayit(girisNo == 1 ? "ortaklik baglantisi yeniden aciliyor" : "ortaklik baglantisi acilmadi")
        web.load(URLRequest(url: girisNo == 1 ? giris : startURL))
        girisBekle()
        return true
    }

    // Ekran kullanıcıya açılınca otomatik işlem tamamen biter: sayfada çalışan sürücüye dur denir, yeni sayfalarda betik çalışmaz
    private func stopBot() {
        phase = 3
        web.evaluateJavaScript("try { window.__dipbuStop = 1; sessionStorage.setItem('dipbuStop', '1'); } catch (e) {}", completionHandler: nil)
    }

    // Kullanıcının kendi adımından sonra sürücü yeniden başlatılır; doğrulamayı kullanıcı yapmıştır, uygulama atlamaz
    @objc private func devamTapped() {
        guard !closed, phase == 3, !resumeScript.isEmpty, onStore(web.url) else { return }
        devamNo += 1
        loadGen += 1      // durmadan önceki sayfanın 40 saniyelik süresi, sürdürülen akışı yarıda kesmesin
        fillScript = resumeScript.replacingOccurrences(of: "DEVAM_NO", with: "d\(devamNo)")
        devam.isHidden = true
        view.endEditing(true)
        let adim = lastCode == "sec" ? 0 : lastCode == "login" ? 1 : 2
        lastCode = ""
        stepsDone = false
        // Hazırlık ekranı geri gelir: kullanıcı sürerken sayfaya yanlışlıkla dokunmaz
        yukleme.sifirla()
        yukleme.adimaGec(adim)
        statusBox.isHidden = true
        adresGoster(false)
        cover.alpha = 1
        cover.isHidden = false
        web.allowsBackForwardNavigationGestures = false
        phase = 2
        kayit("devam \(devamNo)")
        web.evaluateJavaScript("try { delete window.__dipbuStop; sessionStorage.removeItem('dipbuStop'); } catch (e) {}") { [weak self] _, _ in
            guard let self = self, !self.closed, self.phase == 2 else { return }
            self.runFill()
            // İlerleme olmadan 60 saniye geçerse kullanıcıya bırakılır
            self.sonHareket = Date()
            self.hareketBak(self.loadGen, self.devamNo, 60)
        }
    }

    private func uncover(after delay: TimeInterval = 0) {
        // Ödeme ekranına ulaşıldıysa ya da ürün hiç eklenemediyse sürdürülecek bir şey yoktur
        devam.isHidden = resumeScript.isEmpty || phase != 3 || lastCode == "pay" || lastCode == "bos" || lastCode.isEmpty
        if cover.isHidden { return }
        kayit("BITTI \(lastCode)")
        #if DEBUG
        web.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] l in
            self?.kayit("cerezler: " + l.filter { self?.host.hasSuffix($0.domain.replacingOccurrences(of: "www.", with: "").trimmingCharacters(in: CharacterSet(charactersIn: "."))) == true }.map { $0.name + ($0.value.contains("reklamaction") ? "*" : "") }.joined(separator: " "))
        }
        #endif
        let ac = { [weak self] in
            guard let self = self else { return }
            self.statusBox.isHidden = (self.status.text ?? "").isEmpty
            self.adresGoster(true)
            self.web.allowsBackForwardNavigationGestures = true
            UIView.animate(withDuration: 0.3, delay: delay, options: [.curveEaseOut], animations: { self.cover.alpha = 0 }, completion: { _ in if self.cover.alpha == 0 { self.cover.isHidden = true } })
        }
        // Halka yalnızca ödeme (ya da istenen dolu sepet) ekranına gerçekten varıldıysa tamamlanır; yarıda durulduysa ekran olduğu gibi açılır
        if lastCode == "pay" || (lastCode == "cart" && adimSayisi == 2) { yukleme.bitir(ac) } else { ac() }
    }

    // Hazırlık ekranında mağaza adı, sayfa açıkken adres satırı görünür (ikisi aynı yerde durur, satır eklenmez)
    private func adresGoster(_ acik: Bool) {
        let g = acik && !(acikSayfa?.host ?? "").isEmpty
        adres.isHidden = !g
        baslik.isHidden = g
    }

    private func adresYaz() {
        guard let u = acikSayfa, let h = u.host?.lowercased(), !h.isEmpty else { return }
        // Geçersiz sertifikalı sayfayı iOS hiç açmaz; içinde şifresiz içerik varsa da kilit gösterilmez
        adres.yaz(h.hasPrefix("www.") ? String(h.dropFirst(4)) : h, guvenli: u.scheme == "https" && web.hasOnlySecureContent && web.serverTrust != nil)
        if cover.isHidden || cover.alpha == 0 { adresGoster(true) }
    }

    @objc private func adresTapped() {
        guard !closed, presentedViewController == nil, let u = acikSayfa else { return }
        let tam = u.absoluteString
        let a = UIAlertController(title: adres.guvenli ? "Güvenli bağlantı" : "Güvenli olmayan bağlantı", message: tam.count > 300 ? String(tam.prefix(300)) + "…" : tam, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Tamam", style: .default))
        present(a, animated: true)
    }

    // Ölçüm kaydı: yalnızca geliştirme derlemesinde konsola yazılır (geçen süre + olay)
    private let basladi = Date()
    private func kayit(_ s: @autoclosure () -> String) {
        #if DEBUG
        print("DIPBU-KAYIT \(String(format: "%.1f", Date().timeIntervalSince(basladi))) \(s())")
        fflush(stdout)
        #endif
    }

    // Kısa durum yazısı: yalnızca ekran kullanıcıya açıkken görünür. Hazırlık sürerken yükleme ekranındaki adım başlıkları yeter
    private var durumYazi = ""
    private func say(_ text: String) {
        kayit("durum: \(text)")
        durumYazi = text
        let tam = [text, eksik].filter { !$0.isEmpty }.joined(separator: "\n")
        status.text = tam
        if cover.isHidden { statusBox.isHidden = tam.isEmpty }
    }

    // Kullanıcının bir adımı kaldıysa: "Devam et" düğmesi olan sürümde ne yapacağı da yazılır
    private func devamli(_ text: String) -> String { resumeScript.isEmpty ? text : text + ", sonra Devam et" }

    // Betikler yalnızca mağazanın kendi alan adında çalışır (banka ya da başka site açıldığında çalışmaz).
    private func onStore(_ url: URL?) -> Bool {
        guard let h = url?.host?.lowercased(), url?.scheme == "https" else { return false }
        let base = host.lowercased().hasPrefix("www.") ? String(host.lowercased().dropFirst(4)) : host.lowercased()
        return h == base || h.hasSuffix("." + base)
    }

    @objc func closeTapped() {
        if closed { return }
        closed = true
        web.stopLoading()
        web.configuration.userContentController.removeScriptMessageHandler(forName: "dipbu")
        dismiss(animated: true) { [weak self] in self?.onEvent?("closed", [:]) }
    }

    // MARK: Sipariş onayı

    // Sayfa kullanıcıya açıkken 2 saniyede bir okunur: ödeme ekranı mı, sipariş onayı mı. Mağazanın kendi alan adında çalışır
    private func siparisBak() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            guard let self = self, !self.closed else { return }
            self.siparisBak()
            guard self.phase >= 2, self.cover.isHidden, self.onStore(self.web.url), self.onStore(self.acikSayfa) else { return }
            self.web.evaluateJavaScript(self.izleScript) { [weak self] r, _ in
                guard let self = self, !self.closed, self.phase >= 2, let j = r as? String else { return }
                self.siparisHaber(j)
            }
        }
    }
    private func siparisHaber(_ json: String) {
        if json.isEmpty || json.count > 200 || json == sonSiparis { return }
        sonSiparis = json
        kayit("siparis: \(json)")
        onEvent?("siparis", ["json": json])
    }

    // MARK: Sepete ekleme

    private func runCart() {
        yukleme.adimaGec(0)
        web.evaluateJavaScript("try { delete window.__dipbuStop; sessionStorage.removeItem('dipbuStop'); } catch (e) {}", completionHandler: nil)
        web.callAsyncJavaScript(cartScript, arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self = self, !self.closed else { return }
            var json = ""
            if case .success(let value) = result, let s = value as? String { json = s }
            var added = 0, total = 0
            if let data = json.data(using: .utf8), let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let items = obj["items"] as? [[String: Any]] {
                total = items.count
                added = items.filter { ($0["ok"] as? Bool) == true }.count
                self.fark = String(((obj["fark"] as? String) ?? "").prefix(120))
                let yok = items.filter { ($0["ok"] as? Bool) != true }
                if added > 0, let y = yok.first {
                    let ad = (y["n"] as? String) ?? "", beden = (y["sz"] as? String) ?? ""
                    self.eksik = yok.count > 1 || ad.isEmpty ? "\(yok.count) ürün sepete eklenemedi" : "Eklenemedi: \(ad.prefix(50))" + (beden.isEmpty ? "" : " (\(beden.prefix(12)))")
                    self.say("")
                }
            } else {
                json = ""
            }
            self.onEvent?("cart", ["json": json])
            self.kayit("sepet: \(json.prefix(600))")
            if added > 0 {
                self.kayit("eklendi: \(added)/\(total)")
                self.runCheckout()
            } else {
                self.stopBot()
                self.say("Ürünler eklenemedi")      // yazı, ekran açılmadan önce konur: açılırken yazı boşsa kutusu gizli kalıyordu
                self.uncover()
            }
        }
    }

    // Üyeliksiz giriş, adres ve kargo adımları mağazanın kendi adresleri üzerinden tamamlanır; sonra ödeme sayfası açılır.
    private func runCheckout() {
        let goCheckout = { [weak self] in
            guard let self = self, !self.closed else { return }
            self.phase = 2
            self.web.load(URLRequest(url: self.checkoutURL))
        }
        if yerinde { phase = 2; surucuBaslat(); return }
        if checkoutScript.isEmpty { goCheckout(); return }
        yukleme.adimaGec(2)
        web.callAsyncJavaScript(checkoutScript, arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self = self, !self.closed else { return }
            var json = ""
            if case .success(let value) = result, let s = value as? String { json = s }
            if let data = json.data(using: .utf8), let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                self.stepsDone = (obj["done"] as? Bool) == true
                self.stopCode = (obj["stop"] as? String) ?? ""
            } else {
                self.stopCode = "err"
            }
            self.kayit("odeme: \(json.prefix(1500))")
            self.onEvent?("checkout", ["json": json])
            goCheckout()
        }
    }

    // Sürücüyü sayfada başlatır. Adımlar sürerken sayfa kapalı kalır; 40 saniye hiçbir ilerleme olmazsa sürücü durdurulup ekran açılır
    private func surucuBaslat() {
        let gen = loadGen
        sonHareket = Date()
        runFill()
        hareketBak(gen, devamNo, 40)
    }

    // İlerleme: yeni sayfanın gelmesi ya da sürücünün yeni adıma geçmesi. Yavaş internette sayfa hâlâ yükleniyorsa 75 saniye beklenir
    // (Colin's: süre önceki sayfadan sayıldığı için geç gelen tek sayfa bütün sepeti durduruyordu). Bütün akışın sınırı kapakSuresi'dir
    private var sonHareket = Date()
    private func hareketBak(_ gen: Int, _ no: Int, _ sinir: TimeInterval) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            guard let self = self, !self.closed, gen == self.loadGen, no == self.devamNo, self.phase == 2 else { return }
            if Date().timeIntervalSince(self.sonHareket) >= (self.web.isLoading ? max(sinir, 75) : sinir) {
                self.stopBot()
                self.say("Kalan adım sende")
                self.uncover()
            } else { self.hareketBak(gen, no, sinir) }
        }
    }

    private func runFill() {
        if fillScript.isEmpty {
            say("Bilgilerini gir")
            uncover()
            return
        }
        if stepsDone { yukleme.adimaGec(3) }
        if durTemizle {
            durTemizle = false
            web.evaluateJavaScript("try { delete window.__dipbuStop; sessionStorage.removeItem('dipbuStop'); } catch (e) {}", completionHandler: nil)
        }
        web.evaluateJavaScript(fillScript, completionHandler: nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // Sürücünün ölçüm kaydı: ekrana yazılmaz, son kodu değiştirmez
        if let l = message.body as? String, l.hasPrefix("log:") { kayit("adim: \(l.dropFirst(4).prefix(200))"); return }
        // Sayfadan yalnızca bilinen kısa kodlar kabul edilir; sayfanın gönderdiği metin ekrana yazılmaz.
        guard phase == 2, let code = message.body as? String, onStore(message.frameInfo.request.url ?? web.url) else { return }
        // Sürücünün sonuç raporu: ekrana yazılmaz, yalnızca Dipbu'nun kendi ekranına iletilir
        if code.hasPrefix("res:") {
            onEvent?("cart", ["json": String(code.dropFirst(4))])
            return
        }
        let before = lastCode
        lastCode = code
        if code != before || code == "add" { sonHareket = Date() }
        // "manual" eski sürümlerle uyum için her devirde ayrıca gönderilir; daha açıklayıcı bir ileti yazıldıysa onu ezme
        if code == "manual" && ["login", "self", "stuck", "cart", "sec", "bos"].contains(before) { lastCode = before; stopBot(); uncover(); return }
        switch code {
        case "add": yukleme.adimaGec(0)
        case "tocart": yukleme.adimaGec(1)
        case "login": say(devamli("Giriş yap")); stopBot(); uncover()
        case "sec": say(devamli(before == "olcu" ? "Ölçünü seç" : "Bedenini seç")); stopBot(); uncover()
        case "self": say("Bilgilerini gir"); stopBot(); uncover()
        case "cart": say(resumeScript.isEmpty ? "Ürünlerin sepette" : devamli("Sepetini kontrol et")); stopBot(); uncover()
        case "bos": say("Ürün eklenemedi"); stopBot(); uncover()      // hiçbir ürün eklenemedi: "Devam et" gösterilmez
        case "stuck": say("Kalan adım sende"); stopBot(); uncover()
        case "guest", "addr", "addrsel": yukleme.adimaGec(2)
        case "ship": yukleme.adimaGec(3)
        case "pay": odemeYolu = fark.isEmpty ? web.url?.path : nil; say(fark.isEmpty ? "Ödemeye hazır" : fark); stopBot(); uncover(); siparisHaber("{\"d\":\"odeme\"}")
        case "manual": say("Kalan adım sende"); stopBot(); uncover()
        default: break
        }
    }

    // MARK: WKNavigationDelegate

    // Mağaza sayfasında arkadaki tek bir istek (sohbet, ölçüm, video) bitmeyince didFinish geç gelir ya da hiç gelmez (JeansLab).
    // Beklenmez: sayfa yarım saniyede bir yoklanır; belge okunmuş ve sayfanın kendi betikleri çalışmışsa hazır sayılır
    private var hazirNav: WKNavigation?
    // "Ödemeye hazır" yazısı kart ekranına aittir: mağazanın sepetine geri dönülünce kalkar
    private var odemeYolu: String?
    private func odemedenCikti(_ u: URL?) {
        guard let yol = odemeYolu, let u = u, u.path != yol else { return }
        odemeYolu = nil; say("")
    }
    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        commitNo += 1
        sonHareket = Date()
        acikSayfa = webView.url
        adresYaz()
        odemedenCikti(webView.url)
        if !hataKutu.isHidden, phase == 3 { hataKutu.isHidden = true; uncover() }      // geç de olsa sayfa geldi
        if durumYazi == "Sayfa açılamadı" { say("") }      // sonraki sayfa açıldıysa eski uyarı kalmasın
        kayit("sayfa geldi: \(webView.url?.path ?? "")\((webView.url?.query ?? "").contains("transaction_id=") ? " [takip bilgisi var]" : "")")
        hazirBak(navigation, commitGen: commitNo, ilk: Date())
    }
    private var commitNo = 0
    private var yenidenAc = 0, ilkAc = 0
    private static let hazirJS = "(function(){var n=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0])||{};var t=n.domContentLoadedEventEnd||0;return document.readyState+' '+(document.body?document.body.childElementCount:0)+' '+(t>0?Math.round(performance.now()-t):-1)})()"
    private func hazirBak(_ nav: WKNavigation?, commitGen: Int, ilk: Date) {
        guard let nav = nav, Date().timeIntervalSince(ilk) < 240 else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            guard let self = self, !self.closed, commitGen == self.commitNo, self.hazirNav !== nav, self.phase == 0 || self.phase == 2 else { return }
            self.web.evaluateJavaScript(StoreCartViewController.hazirJS) { [weak self] r, _ in
                guard let self = self, !self.closed, commitGen == self.commitNo, self.hazirNav !== nav else { return }
                let p = ((r as? String) ?? "").split(separator: " ").map(String.init), sure = Date().timeIntervalSince(ilk)
                let durum = p.first ?? "", govde = p.count > 1 && p[1] != "0", dcl = p.count > 2 ? (Int(p[2]) ?? -1) : -1
                let okunuyor = durum.isEmpty || durum == "loading"
                // Açılış sayfasında düğmeye basılmaz: betiklerinin çalışması yeter, 4 saniyeden sonra gövdenin gelmesi yeter.
                // Öbür sayfalarda düğmeler bağlansın diye betiklerden sonra 1 saniye daha verilir; ölçüm yoksa eskisi gibi 6 saniye beklenir
                let hazir = self.phase == 0 ? (dcl >= 0 || (sure >= 1 && !okunuyor) || (sure >= 4 && govde)) : (dcl >= 1000 || (sure >= 6 && !okunuyor))
                if hazir { self.kayit("sayfa erken hazir (\(durum))"); self.sayfaHazir(nav) }
                else if self.phase == 0, sure >= 12, okunuyor, self.onStore(self.web.url) {
                    // İlk sayfa gövdesiz takıldı (JeansLab 150 saniye beyaz kaldı): o anki adres (ortaklık bilgisiyle) en çok iki kez yeniden açılır, yine gelmezse beklenmez
                    if self.ilkAc < 2, let u = self.web.url { self.ilkAc += 1; self.kayit("ilk sayfa takildi, yeniden aciliyor"); self.web.load(URLRequest(url: u)) }
                    else {
                        // Yükleme kesilmez (JeansLab 66. saniyede açıldı): söylenir, yoklama sürer
                        if self.hataKutu.isHidden { self.hataGoster("Sayfa geç açılıyor", 0, nil) }
                        self.hazirBak(nav, commitGen: commitGen, ilk: ilk)
                    }
                }
                else if self.phase == 2, sure >= (govde ? 25 : 12), okunuyor, self.yenidenAc < 2, let u = self.web.url, self.onStore(u) {
                    // Belge 12 saniyedir (gövdesi gelmeye başladıysa 25 saniyedir) okunamıyor: aynı adres bir kez daha açılır. Düz adres açılışıdır, form yeniden gönderilmez
                    self.yenidenAc += 1; self.sonHareket = Date(); self.kayit("sayfa takildi, yeniden aciliyor"); self.web.load(URLRequest(url: u))
                }
                else { self.hazirBak(nav, commitGen: commitGen, ilk: ilk) }
            }
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        sayfaHazir(navigation)
    }

    private func sayfaHazir(_ navigation: WKNavigation?) {
        if let n = navigation { if hazirNav === n { return }; hazirNav = n }      // aynı yükleme iki kez işlenmez
        guard let webView = web else { return }
        loadGen += 1
        let gen = loadGen
        kayit("sayfa: \(webView.url?.host ?? "")\(webView.url?.path ?? "")")
        guard !closed, onStore(webView.url) else {
            // Mağaza dışı bir sayfa (ortaklık yönlendirmesi olabilir): birkaç saniye sonra hâlâ oradaysak ekranı aç
            if phase >= 2 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
                    guard let self = self, gen == self.loadGen, !self.onStore(self.web.url) else { return }
                    self.stopBot()
                    self.uncover()
                }
            }
            return
        }
        if !prepScript.isEmpty { webView.evaluateJavaScript(prepScript, completionHandler: nil) }
        if phase == 0 || phase == 2 { hataKutu.isHidden = true }
        if phase == 0 {
            if kapakDoldu { kapakSuresi() }
            phase = 1
            runCart()
        } else if phase == 2 {
            surucuBaslat()
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        kayit("yukleme hatasi: \(e.domain) \(e.code)")
        // Yarıda kesilen yükleme (yeni sayfaya geçiş) hata değildir
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        let acilmayan = (e.userInfo[NSURLErrorFailingURLErrorKey] as? URL) ?? webView.url
        if !onStore(acilmayan), girisIlerle() { return }
        // Mağaza hemen ardından başka bir sayfa açabiliyor (Sporthink): 6 saniye içinde sayfa gelirse akış sürer, gelmezse durulur
        let gen = loadGen
        DispatchQueue.main.asyncAfter(deadline: .now() + (denendi ? 1 : 6)) { [weak self] in
            guard let self = self, !self.closed, gen == self.loadGen, !self.web.isLoading else { return }
            // İlk sayfa hiç gelmedi ya da otomatik adımların sayfası açılmadı: ortada yazı ve "Yeniden dene"
            if self.phase == 0 { self.hataGoster("Sayfa açılamadı", 0, nil); return }
            if self.phase == 2 { self.stopBot(); self.hataGoster("Sayfa açılamadı", 2, acilmayan); return }
            // Kullanıcı sayfadayken: önceki sayfa ekranda durur, yalnız üstte söylenir
            if self.phase <= 2 { self.stopBot() }
            self.say("Sayfa açılamadı")
            self.uncover()
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = navigationAction.request.url?.scheme?.lowercased() ?? ""
        // Ortaklık bağlantısı FLO'nun http adresine yönlendiriyor; iOS şifresiz sayfayı açmaz. Aynı adres (takip bilgisiyle) https açılır
        if scheme == "http", navigationAction.targetFrame?.isMainFrame != false, let u = navigationAction.request.url,
           var c = URLComponents(url: u, resolvingAgainstBaseURL: false) {
            c.scheme = "https"
            if let g = c.url, onStore(g) {
                kayit("http yerine https: \(g.path)")
                decisionHandler(.cancel)
                webView.load(URLRequest(url: g))
                return
            }
        }
        // Kenardan geri: geride kalan ortaklık sayfası (boş beyaz) açılmaz, mağaza sayfası yerinde kalır
        if navigationAction.navigationType == .backForward, let u = navigationAction.request.url, let g = entryURL?.host, u.host == g, !onStore(u) {
            decisionHandler(.cancel)
            return
        }
        if ["https", "http", "about", "blob", "data"].contains(scheme) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: WKUIDelegate

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if navigationAction.targetFrame == nil { webView.load(navigationAction.request) }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard !closed, presentedViewController == nil else { completionHandler(); return }
        let a = UIAlertController(title: storeTitle, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard !closed, presentedViewController == nil else { completionHandler(false); return }
        let a = UIAlertController(title: storeTitle, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }
}

// MARK: - Adres satırı

/// Safari'deki gibi, açık sayfanın alan adı ve bağlantı güvenliyse kilit. Yazılamaz; dokununca tam adres gösterilir.
final class AdresSatiri: UIControl {
    private let kilit = UIImageView()
    private let yazi = UILabel()
    private(set) var guvenli = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .tertiarySystemFill
        layer.cornerRadius = 10
        layer.cornerCurve = .continuous
        kilit.image = UIImage(systemName: "lock.fill", withConfiguration: UIImage.SymbolConfiguration(pointSize: 11, weight: .semibold))
        kilit.tintColor = .secondaryLabel
        kilit.setContentHuggingPriority(.required, for: .horizontal)
        kilit.setContentCompressionResistancePriority(.required, for: .horizontal)
        yazi.font = .systemFont(ofSize: 15)
        yazi.textColor = .label
        yazi.lineBreakMode = .byTruncatingHead      // uzun adreste asıl alan adı (sonu) hep görünür
        let s = UIStackView(arrangedSubviews: [kilit, yazi])
        s.spacing = 5
        s.alignment = .center
        s.isUserInteractionEnabled = false
        s.translatesAutoresizingMaskIntoConstraints = false
        addSubview(s)
        let y = heightAnchor.constraint(equalToConstant: 36)
        y.priority = .defaultHigh
        NSLayoutConstraint.activate([
            y,
            s.centerXAnchor.constraint(equalTo: centerXAnchor),
            s.centerYAnchor.constraint(equalTo: centerYAnchor),
            s.leadingAnchor.constraint(greaterThanOrEqualTo: leadingAnchor, constant: 10)
        ])
        isAccessibilityElement = true
        accessibilityTraits = .button
        accessibilityHint = "Tam adresi gösterir"
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) kullanılmıyor") }

    func yaz(_ alan: String, guvenli g: Bool) {
        guvenli = g
        kilit.isHidden = !g
        yazi.text = g ? alan : "Güvenli değil: " + alan
        yazi.lineBreakMode = g ? .byTruncatingHead : .byTruncatingMiddle
        accessibilityLabel = (g ? "Güvenli bağlantı, " : "Güvenli olmayan bağlantı, ") + alan
    }

    override var isHighlighted: Bool { didSet { alpha = isHighlighted ? 0.5 : 1 } }

    // Dokunma alanı en az 44 nokta
    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool { bounds.insetBy(dx: 0, dy: min(0, (bounds.height - 44) / 2)).contains(point) }
}

// MARK: - Sepet hazırlık ekranı

/// Mağaza sepeti hazırlanırken görünen yükleme ekranı: ortada logo, çevresinde dolan halka, altında yalnızca adım başlıkları.
/// Halka hiç durmaz: yavaşlayarak ilerler, adım bitince yumuşakça yetişir, geri gitmez; sonuna yalnızca iş bitince gelir.
/// Uzun süren adımda da hareket görünsün diye dolu kısmın üstünden sürekli bir ışık geçer.
final class SepetYukleme: UIView {
    private static let vurgu = UIColor(red: 0xd6 / 255, green: 0x14 / 255, blue: 0x3f / 255, alpha: 1)
    private static let basliklar = ["Ürünler ekleniyor", "Sepet kontrol ediliyor", "Adres giriliyor", "Ödeme açılıyor"]
    private let kutu = UIView()
    private let iz = CAShapeLayer()
    private let halka = CAShapeLayer()
    private let isik = CAShapeLayer()
    private var saat: CADisplayLink?
    private var oran: CGFloat = 0
    private var sonKare: CFTimeInterval = 0
    private var gecen: CFTimeInterval = 0
    private var bitiyor = false
    private var satirlar: [(ikon: UIImageView, yazi: UILabel)] = []
    private let liste = UIStackView()
    private var adim = -1

    func kur(_ sayi: Int) {
        let cap: CGFloat = 112
        let yol = UIBezierPath(arcCenter: CGPoint(x: cap / 2, y: cap / 2), radius: cap / 2 - 3, startAngle: -.pi / 2, endAngle: 1.5 * .pi, clockwise: true).cgPath
        for k in [iz, halka, isik] {
            k.path = yol
            k.fillColor = UIColor.clear.cgColor
            k.lineWidth = 4
            k.lineCap = .round
            kutu.layer.addSublayer(k)
        }
        halka.strokeEnd = 0
        isik.strokeEnd = 0
        isik.strokeColor = UIColor.white.withAlphaComponent(0.45).cgColor
        let logo = UIImageView(image: UIImage(named: "Logo"))
        logo.contentMode = .scaleAspectFit
        logo.translatesAutoresizingMaskIntoConstraints = false
        kutu.addSubview(logo)

        liste.axis = .vertical
        liste.spacing = 16
        for b in SepetYukleme.basliklar.prefix(sayi) {
            let ikon = UIImageView()
            ikon.contentMode = .scaleAspectFit
            ikon.preferredSymbolConfiguration = UIImage.SymbolConfiguration(pointSize: 17, weight: .medium)
            ikon.widthAnchor.constraint(equalToConstant: 24).isActive = true
            let yazi = UILabel()
            yazi.text = b
            yazi.font = .preferredFont(forTextStyle: .body)
            yazi.adjustsFontForContentSizeCategory = true
            yazi.numberOfLines = 0      // çok büyük yazı boyutunda kesilmesin
            let satir = UIStackView(arrangedSubviews: [ikon, yazi])
            satir.spacing = 12
            satir.alignment = .center
            liste.addArrangedSubview(satir)
            satirlar.append((ikon, yazi))
        }

        let hepsi = UIStackView(arrangedSubviews: [kutu, liste])
        hepsi.axis = .vertical
        hepsi.alignment = .center
        hepsi.spacing = 40
        hepsi.translatesAutoresizingMaskIntoConstraints = false
        addSubview(hepsi)
        NSLayoutConstraint.activate([
            kutu.widthAnchor.constraint(equalToConstant: cap),
            kutu.heightAnchor.constraint(equalToConstant: cap),
            logo.centerXAnchor.constraint(equalTo: kutu.centerXAnchor),
            logo.centerYAnchor.constraint(equalTo: kutu.centerYAnchor),
            logo.widthAnchor.constraint(equalToConstant: 48),
            logo.heightAnchor.constraint(equalToConstant: 48),
            hepsi.topAnchor.constraint(equalTo: topAnchor),
            hepsi.bottomAnchor.constraint(equalTo: bottomAnchor),
            hepsi.leadingAnchor.constraint(equalTo: leadingAnchor),
            hepsi.trailingAnchor.constraint(equalTo: trailingAnchor)
        ])
        renkler()
        yaz()
    }

    override func traitCollectionDidChange(_ previous: UITraitCollection?) {
        super.traitCollectionDidChange(previous)
        renkler()
    }

    private func renkler() {
        iz.strokeColor = UIColor.systemGray5.resolvedColor(with: traitCollection).cgColor
        halka.strokeColor = SepetYukleme.vurgu.cgColor
    }

    /// Adım yalnızca ileri gider; mağaza sepet sayfasına geri dönse de başlık geri sarmaz
    func adimaGec(_ yeni: Int) {
        let n = min(yeni, satirlar.count - 1)
        guard n > adim, !satirlar.isEmpty else { return }
        adim = n
        basla()
        UIView.transition(with: liste, duration: 0.25, options: [.transitionCrossDissolve, .allowUserInteraction], animations: { self.yaz() })
        UIAccessibility.post(notification: .announcement, argument: SepetYukleme.basliklar[n])
    }

    func sifirla() {
        adim = -1
        bitiyor = false
        oran = 0
        gecen = 0
        ciz()
        yaz()
    }

    /// Halka tamamlanır, bütün başlıklar işaretlenir, sonra ekran açılır
    func bitir(_ sonra: @escaping () -> Void) {
        adim = satirlar.count
        bitiyor = true
        basla()
        UIView.transition(with: liste, duration: 0.25, options: [.transitionCrossDissolve], animations: { self.yaz() })
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.65, execute: sonra)
    }

    private func basla() {
        guard saat == nil else { return }
        sonKare = 0
        let s = CADisplayLink(target: self, selector: #selector(kare(_:)))
        s.add(to: .main, forMode: .common)
        saat = s
    }

    private func dur() {
        saat?.invalidate()
        saat = nil
    }

    // Pencere kapanınca sayaç da biter (yoksa ekran bellekte kalırdı)
    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil { dur() } else if adim >= 0 { basla() }
    }

    @objc private func kare(_ s: CADisplayLink) {
        if superview?.isHidden == true { dur(); return }
        let dt = sonKare > 0 ? min(s.timestamp - sonKare, 0.1) : 0      // arka plandan dönünce sıçramasın
        sonKare = s.timestamp
        gecen += dt
        if bitiyor {
            oran += (1 - oran) * CGFloat(1 - exp(-9 * dt))
            if oran > 0.997 { oran = 1; ciz(); dur(); return }
        } else {
            let pay = 1 / CGFloat(max(1, satirlar.count)), taban = CGFloat(adim) * pay
            if oran < taban { oran += (taban - oran) * CGFloat(1 - exp(-3 * dt)) }      // adım bitti: yetiş
            // Adımın payı dolduysa daha yavaş sürer; 0,97'yi geçmez (iş bitmeden halka kapanmaz)
            let hiz = max((0.97 - oran) * (oran < taban + pay * 0.9 ? 0.05 : 0.02), 0.002)
            oran = max(oran, min(0.97, oran + hiz * CGFloat(dt)))
        }
        ciz()
    }

    private func ciz() {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        halka.strokeEnd = oran
        if bitiyor || oran < 0.04 || UIAccessibility.isReduceMotionEnabled {
            isik.opacity = 0
        } else {
            let tur = CGFloat((gecen / 1.8).truncatingRemainder(dividingBy: 1)), bas = tur * (oran + 0.12)
            isik.strokeStart = min(oran, max(0, bas - 0.12))
            isik.strokeEnd = min(oran, bas)
            isik.opacity = isik.strokeEnd - isik.strokeStart > 0.002 ? Float(sin(tur * .pi)) : 0
        }
        CATransaction.commit()
    }

    private func yaz() {
        for (i, s) in satirlar.enumerated() {
            let bitti = i < adim, simdi = i == adim
            s.ikon.image = UIImage(systemName: bitti ? "checkmark.circle.fill" : simdi ? "circle.inset.filled" : "circle")
            s.ikon.tintColor = bitti || simdi ? SepetYukleme.vurgu : .tertiaryLabel
            s.yazi.textColor = simdi ? .label : bitti ? .secondaryLabel : .tertiaryLabel
            nabiz(s.ikon.layer, simdi)
        }
    }

    /// Süren adımın yuvarlağı nabız gibi atar: uzun süren adımda ekran donmuş sanılmasın. Hareketi Azalt açıksa boyu değişmez, yalnızca yavaşça soluklaşır
    private func nabiz(_ k: CALayer, _ acik: Bool) {
        guard acik else { k.removeAnimation(forKey: "nabiz"); return }
        let sakin = UIAccessibility.isReduceMotionEnabled
        let sol = CABasicAnimation(keyPath: "opacity")
        sol.fromValue = 1
        sol.toValue = sakin ? 0.55 : 0.35
        let boy = CABasicAnimation(keyPath: "transform.scale")
        boy.fromValue = 1
        boy.toValue = sakin ? 1 : 0.84
        let g = CAAnimationGroup()
        g.animations = [sol, boy]
        g.duration = sakin ? 1.4 : 0.75
        g.autoreverses = true
        g.repeatCount = .infinity
        g.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        g.isRemovedOnCompletion = false      // uygulama arka plandan dönünce de sürsün
        k.add(g, forKey: "nabiz")
    }
}

// MARK: - Üyelik girişi (Apple ve Google)
// Apple: sistemin "Apple ile giriş" ekranı (ASAuthorizationController). Google: OAuth 2.0 + PKCE, sistemin güvenli
// tarayıcı penceresinde (ASWebAuthenticationSession); Google gömülü web görünümünde girişe izin vermez.
// İkisi de yalnızca sağlayıcının kimlik belgesini (ID token) döndürür; doğrulamayı Dipbu sunucusu yapar. Şifre görülmez.

@objc(DipbuGirisPlugin)
public class DipbuGirisPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate,
                               ASAuthorizationControllerPresentationContextProviding, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "DipbuGirisPlugin"
    public let jsName = "DipbuGiris"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "apple", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "google", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pencere", returnType: CAPPluginReturnPromise)
    ]

    private var appleCall: CAPPluginCall?
    private var webSession: ASWebAuthenticationSession?

    @objc func apple(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.appleCall != nil { call.reject("Giriş zaten açık"); return }
            self.appleCall = call
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = appleCall else { return }
        appleCall = nil
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = credential.identityToken, let token = String(data: data, encoding: .utf8) else {
            call.reject("Apple kimliği alınamadı")
            return
        }
        // Apple adı ve e-postayı yalnızca ilk girişte verir
        call.resolve([
            "identityToken": token,
            // Tek kullanımlık kod: hesap silinince Apple bağlantısını sunucu bununla aldığı belirteçle iptal eder (api/uye.js)
            "authorizationCode": credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) } ?? "",
            "user": credential.user,
            "givenName": credential.fullName?.givenName ?? "",
            "familyName": credential.fullName?.familyName ?? "",
            "email": credential.email ?? ""
        ])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = appleCall else { return }
        appleCall = nil
        if let e = error as? ASAuthorizationError, e.code == .canceled { call.reject("iptal", "cancel"); return }
        call.reject(error.localizedDescription)
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    /// Dipbu sunucusunun giriş sayfası (dipbu.app/api/uye/basla/…) sistemin giriş penceresinde açılır. Sunucu girişi bitirince
    /// app.dipbu://giris adresine yönlendirir; sistem bunu görünce pencereyi kendisi kapatır. Adreste kimlik bilgisi taşınmaz.
    @objc func pencere(_ call: CAPPluginCall) {
        guard let text = call.getString("url"), let url = URL(string: text), url.scheme == "https", url.host == "dipbu.app" else {
            call.reject("Giriş adresi geçersiz")
            return
        }
        DispatchQueue.main.async {
            if self.webSession != nil { call.reject("iptal", "cancel"); return }
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "app.dipbu") { [weak self] donus, error in
                DispatchQueue.main.async {
                    self?.webSession = nil
                    if let donus = donus { call.resolve(["hata": donus.query?.contains("hata") ?? false]); return }
                    if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin { call.reject("iptal", "cancel"); return }
                    call.reject(error?.localizedDescription ?? "Giriş penceresi açılamadı")
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false      // telefonda açık Google hesabı görünsün, parola yeniden yazılmasın
            self.webSession = session
            if !session.start() { self.webSession = nil; call.reject("Giriş penceresi açılamadı") }
        }
    }

    @objc func google(_ call: CAPPluginCall) {
        guard let clientId = call.getString("clientId"), clientId.hasSuffix(".apps.googleusercontent.com") else {
            call.reject("Google istemci kimliği yok")
            return
        }
        // iOS istemcisinin dönüş adresi: ters çevrilmiş istemci kimliği (com.googleusercontent.apps.…:/oauth2redirect)
        let scheme = "com.googleusercontent.apps." + clientId.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
        let redirect = scheme + ":/oauth2redirect"
        let verifier = Self.randomString(48)
        let challenge = Self.base64url(Data(SHA256.hash(data: Data(verifier.utf8))))
        let state = Self.randomString(16)
        var comps = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        comps.queryItems = [
            URLQueryItem(name: "client_id", value: clientId),
            URLQueryItem(name: "redirect_uri", value: redirect),
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "scope", value: "openid email profile"),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "prompt", value: "select_account")
        ]
        guard let authURL = comps.url else { call.reject("Google girişi açılamadı"); return }
        DispatchQueue.main.async {
            if self.webSession != nil { call.reject("Giriş zaten açık"); return }
            let session = ASWebAuthenticationSession(url: authURL, callbackURLScheme: scheme) { [weak self] url, error in
                self?.webSession = nil
                if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin { call.reject("iptal", "cancel"); return }
                guard let url = url,
                      let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
                      items.first(where: { $0.name == "state" })?.value == state,
                      let code = items.first(where: { $0.name == "code" })?.value else {
                    call.reject(error?.localizedDescription ?? "Google girişi tamamlanmadı")
                    return
                }
                // Kod, Google'ın kendi sunucusunda kimlik belgesine çevrilir (PKCE; uygulamada gizli anahtar yok)
                var request = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
                request.httpMethod = "POST"
                request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
                let form = ["client_id": clientId, "code": code, "code_verifier": verifier, "grant_type": "authorization_code", "redirect_uri": redirect]
                request.httpBody = form.map { "\($0.key)=\(Self.formEncode($0.value))" }.joined(separator: "&").data(using: .utf8)
                URLSession.shared.dataTask(with: request) { data, _, err in
                    guard let data = data,
                          let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                          let idToken = json["id_token"] as? String else {
                        call.reject(err?.localizedDescription ?? "Google kimliği alınamadı")
                        return
                    }
                    call.resolve(["idToken": idToken])
                }.resume()
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.webSession = session
            if !session.start() { self.webSession = nil; call.reject("Google girişi açılamadı") }
        }
    }

    static func randomString(_ count: Int) -> String {
        var bytes = [UInt8](repeating: 0, count: count)
        _ = SecRandomCopyBytes(kSecRandomDefault, count, &bytes)
        return base64url(Data(bytes))
    }

    static func base64url(_ data: Data) -> String {
        return data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    static func formEncode(_ value: String) -> String {
        return value.addingPercentEncoding(withAllowedCharacters: CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-._~"))) ?? value
    }
}

// MARK: - Uygulama içi satın alma (StoreKit 2)
// Dipbu Plus (plus_aylik, plus_yillik: kendiliğinden yenilenen abonelik) ve jeton paketleri (jeton_20, jeton_40, jeton_60: tüketilebilir; 1 jeton = 1 Mankende gör).
// Uygulama işlemi Dipbu sunucusuna bildirir (/hak/satin); sunucu App Store Server API ile doğrulayıp hakkı yazar. İşlem ancak
// sunucu yazdıktan sonra kapatılır (finish); arada uygulama kapanır ya da bağlantı koparsa açılışta "bekleyenler" yeniden
// bildirilir. "Transaction" SwiftUI'da da var: burada hep StoreKit.Transaction yazılır.

@objc(DipbuSatinPlugin)
public class DipbuSatinPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DipbuSatinPlugin"
    public let jsName = "DipbuSatin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "urunler", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "satinAl", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "bitir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "bekleyenler", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "geriYukle", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sahip", returnType: CAPPluginReturnPromise)
    ]

    private static let urunKimlikleri: Set<String> = ["plus_aylik", "plus_yillik", "jeton_20", "jeton_40", "jeton_60"]
    private let kilit = NSLock()
    private var acik: [UInt64: StoreKit.Transaction] = [:]   // sunucuya bildirilip kapatılmayı bekleyen işlemler
    private var dinleyici: Task<Void, Never>?

    override public func load() {
        // Uygulama açıkken gelen işlemler (aile onayı, yenileme, başka cihazda alım): saklanır, uygulamaya haber verilir
        dinleyici = Task.detached { [weak self] in
            for await sonuc in StoreKit.Transaction.updates {
                guard let self = self else { return }
                guard case .verified(let islem) = sonuc, DipbuSatinPlugin.urunKimlikleri.contains(islem.productID) else { continue }
                self.sakla(islem)
                self.notifyListeners("islem", data: self.ozet(islem))
            }
        }
    }

    deinit { dinleyici?.cancel() }

    private func sakla(_ islem: StoreKit.Transaction) { kilit.lock(); acik[islem.id] = islem; kilit.unlock() }
    private func cikar(_ id: UInt64) -> StoreKit.Transaction? { kilit.lock(); defer { kilit.unlock() }; return acik.removeValue(forKey: id) }
    private func ozet(_ islem: StoreKit.Transaction) -> [String: Any] {
        return ["urun": islem.productID, "islem": String(islem.id), "asil": String(islem.originalID)]
    }

    // Mağazadaki adlar ve yerel fiyatlar (ör. "99,99 TL")
    @objc func urunler(_ call: CAPPluginCall) {
        let istenen = (call.getArray("urunler")?.compactMap { $0 as? String } ?? Array(DipbuSatinPlugin.urunKimlikleri)).filter { DipbuSatinPlugin.urunKimlikleri.contains($0) }
        Task {
            do {
                let liste = try await Product.products(for: istenen)
                call.resolve(["urunler": liste.map { ["urun": $0.id, "fiyat": $0.displayPrice, "ad": $0.displayName] }])
            } catch {
                call.reject("Ürünler alınamadı")
            }
        }
    }

    @objc func satinAl(_ call: CAPPluginCall) {
        guard let kimlik = call.getString("urun"), DipbuSatinPlugin.urunKimlikleri.contains(kimlik) else { call.reject("Bilinmeyen ürün"); return }
        Task {
            do {
                guard let urun = try await Product.products(for: [kimlik]).first else { call.reject("Ürün mağazada bulunamadı"); return }
                let sonuc = try await urun.purchase()
                switch sonuc {
                case .success(let dogrulama):
                    guard case .verified(let islem) = dogrulama else { call.reject("Satın alma doğrulanamadı"); return }
                    self.sakla(islem)
                    call.resolve(self.ozet(islem))
                case .pending:
                    call.resolve(["bekliyor": true])
                case .userCancelled:
                    call.resolve(["iptal": true])
                @unknown default:
                    call.resolve(["iptal": true])
                }
            } catch {
                call.reject("Satın alma tamamlanamadı")
            }
        }
    }

    // Sunucu hakkı yazdıktan sonra işlem kapatılır (kapatılmayan işlem App Store tarafından yeniden verilir)
    @objc func bitir(_ call: CAPPluginCall) {
        guard let metin = call.getString("islem"), let id = UInt64(metin) else { call.resolve(); return }
        Task {
            if let islem = self.cikar(id) {
                await islem.finish()
            } else {
                for await sonuc in StoreKit.Transaction.unfinished {
                    if case .verified(let islem) = sonuc, islem.id == id { await islem.finish() }
                }
            }
            call.resolve()
        }
    }

    // Ödemesi alınmış ama kapatılmamış işlemler (Dipbu'ya bildirilememiş olabilir)
    @objc func bekleyenler(_ call: CAPPluginCall) {
        Task {
            var liste: [[String: Any]] = []
            for await sonuc in StoreKit.Transaction.unfinished {
                guard case .verified(let islem) = sonuc, DipbuSatinPlugin.urunKimlikleri.contains(islem.productID) else { continue }
                self.sakla(islem)
                liste.append(self.ozet(islem))
            }
            call.resolve(["islemler": liste])
        }
    }

    // Bu telefondaki App Store hesabının süren aboneliği (eşitleme yok, parola sorulmaz). sonraki: dönem sonunda yenilenecek paket
    @objc func sahip(_ call: CAPPluginCall) {
        Task {
            var liste: [[String: Any]] = []
            for await sonuc in StoreKit.Transaction.currentEntitlements {
                guard case .verified(let islem) = sonuc, islem.productID.hasPrefix("plus_"), DipbuSatinPlugin.urunKimlikleri.contains(islem.productID), islem.revocationDate == nil else { continue }
                var o = self.ozet(islem)
                if let bitis = islem.expirationDate { o["bitis"] = bitis.timeIntervalSince1970 * 1000 }
                if let grup = islem.subscriptionGroupID, let durumlar = try? await Product.SubscriptionInfo.status(for: grup) {
                    for durum in durumlar {
                        guard case .verified(let yenileme) = durum.renewalInfo, yenileme.currentProductID == islem.productID else { continue }
                        o["yenilenir"] = yenileme.willAutoRenew
                        if yenileme.willAutoRenew, let sonraki = yenileme.autoRenewPreference { o["sonraki"] = sonraki }
                    }
                }
                liste.append(o)
            }
            call.resolve(["islemler": liste])
        }
    }

    // Satın alımları geri yükle: App Store ile eşitlenir, süresi geçmemiş ve iade edilmemiş abonelikler bildirilir
    // Parola penceresinde vazgeçilirse "iptal"; App Store'a ulaşılamaz ve telefonda kayıt da yoksa hata döner: ikisi de "satın alma yok" sayılmaz
    @objc func geriYukle(_ call: CAPPluginCall) {
        Task {
            var esitlendi = true
            do {
                try await AppStore.sync()
            } catch StoreKitError.userCancelled {
                call.reject("iptal")
                return
            } catch {
                esitlendi = false
            }
            var liste: [[String: Any]] = []
            for await sonuc in StoreKit.Transaction.currentEntitlements {
                guard case .verified(let islem) = sonuc, DipbuSatinPlugin.urunKimlikleri.contains(islem.productID), islem.revocationDate == nil else { continue }
                liste.append(self.ozet(islem))
            }
            if liste.isEmpty && !esitlendi { call.reject("Geri yükleme yapılamadı"); return }
            call.resolve(["islemler": liste])
        }
    }
}
