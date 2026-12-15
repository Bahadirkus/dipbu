import SwiftUI
import UIKit
import WebKit
import Capacitor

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
        // Uygulamanın kendi ekranında iki parmakla yakınlaştırma ve kenardan taşma yok.
        webView?.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView?.scrollView.bouncesZoom = false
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
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise)
    ]

    private weak var shown: StoreCartViewController?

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
        if let e = call.getString("entry"), let u = URL(string: e), u.scheme == "https" { entryURL = u }
        // cover: hazırlık ekranının en uzun kalacağı süre (saniye). Ürünleri tek tek açan mağazalarda uzun tutulur.
        let coverMax = min(max(call.getDouble("cover") ?? 45, 20), 180)
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let top = self.bridge?.viewController else { call.reject("Ekran açılamadı"); return }
            if self.shown != nil { call.reject("Mağaza ekranı zaten açık"); return }
            let vc = StoreCartViewController(startURL: startURL, checkoutURL: checkoutURL, host: host, storeTitle: title, cartScript: cart, fillScript: fill, prepScript: prep, checkoutScript: checkoutScript)
            vc.entryURL = entryURL
            vc.coverMax = coverMax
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
    private let fillScript: String
    private let prepScript: String
    private let checkoutScript: String
    private var stopCode = ""
    private var stepsDone = false
    private var web: WKWebView!
    private let status = UILabel()
    private let spinner = UIActivityIndicatorView(style: .medium)
    // Hazırlık bitene kadar mağaza sayfasının üstünü kapatır; kullanıcı sayfaya dokunamaz.
    private let cover = UIView()
    // 0: mağaza sayfası yükleniyor, 1: sepete ekleniyor, 2: ödeme sayfası, 3: otomatik işlem yok
    private var phase = 0
    private var closed = false
    // Her sayfa yüklenişinde artar; "son yüklemeden beri bir şey olmadı" denetimi için
    private var loadGen = 0
    private var lastCode = ""
    var entryURL: URL?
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
        web.allowsBackForwardNavigationGestures = true

        let close = UIButton(type: .system)
        close.setTitle("Kapat", for: .normal)
        close.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        close.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
        close.setContentHuggingPriority(.required, for: .horizontal)

        let name = UILabel()
        name.text = storeTitle
        name.font = .systemFont(ofSize: 17, weight: .semibold)
        name.textAlignment = .center

        spinner.hidesWhenStopped = true
        spinner.setContentHuggingPriority(.required, for: .horizontal)

        let head = UIStackView(arrangedSubviews: [close, name, spinner])
        head.axis = .horizontal
        head.alignment = .center
        head.spacing = 12
        head.isLayoutMarginsRelativeArrangement = true
        head.layoutMargins = UIEdgeInsets(top: 6, left: 16, bottom: 6, right: 16)

        status.font = .systemFont(ofSize: 13)
        status.textColor = .secondaryLabel
        status.numberOfLines = 3
        let statusBox = UIStackView(arrangedSubviews: [status])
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
            head.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
        ])

        cover.backgroundColor = .systemBackground
        cover.translatesAutoresizingMaskIntoConstraints = false
        let mark = UIImageView(image: UIImage(named: "Logo"))
        mark.contentMode = .scaleAspectFit
        mark.heightAnchor.constraint(equalToConstant: 44).isActive = true
        // Hafif nefes alan logo: beklerken bir şeyin sürdüğü belli olsun
        let pulse = CABasicAnimation(keyPath: "opacity")
        pulse.fromValue = 1.0
        pulse.toValue = 0.45
        pulse.duration = 0.9
        pulse.autoreverses = true
        pulse.repeatCount = .infinity
        pulse.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        mark.layer.add(pulse, forKey: "dipbuPulse")
        let big = UIActivityIndicatorView(style: .medium)
        big.startAnimating()
        let coverTitle = UILabel()
        coverTitle.text = "\(storeTitle) sepetin hazırlanıyor"
        coverTitle.font = .systemFont(ofSize: 19, weight: .semibold)
        coverTitle.textAlignment = .center
        coverTitle.numberOfLines = 0
        let coverText = UILabel()
        coverText.text = "Ürünler mağazanın sepetine ekleniyor, ardından ödeme sayfası açılacak. Birkaç saniye sürer."
        coverText.font = .systemFont(ofSize: 15)
        coverText.textColor = .secondaryLabel
        coverText.textAlignment = .center
        coverText.numberOfLines = 0
        let coverStack = UIStackView(arrangedSubviews: [mark, coverTitle, coverText, big])
        coverStack.axis = .vertical
        coverStack.alignment = .center
        coverStack.spacing = 16
        coverStack.translatesAutoresizingMaskIntoConstraints = false
        cover.addSubview(coverStack)
        view.addSubview(cover)
        NSLayoutConstraint.activate([
            cover.topAnchor.constraint(equalTo: web.topAnchor),
            cover.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            cover.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            cover.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            coverStack.centerYAnchor.constraint(equalTo: cover.centerYAnchor, constant: -40),
            coverStack.leadingAnchor.constraint(equalTo: cover.leadingAnchor, constant: 32),
            coverStack.trailingAnchor.constraint(equalTo: cover.trailingAnchor, constant: -32)
        ])
        // Bir şey takılırsa kullanıcı kapalı ekranda kalmasın.
        DispatchQueue.main.asyncAfter(deadline: .now() + coverMax) { [weak self] in self?.uncover() }

        say("Mağaza sitesi açılıyor…", busy: true)
        web.load(URLRequest(url: entryURL ?? startURL))
        // Ortaklık bağlantısı mağazaya ulaşmazsa mağazanın kendi adresinden devam et
        if entryURL != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 9) { [weak self] in
                guard let self = self, !self.closed, self.phase == 0, !self.onStore(self.web.url) else { return }
                self.web.load(URLRequest(url: self.startURL))
            }
        }
    }

    private func uncover(after delay: TimeInterval = 0) {
        if cover.isHidden { return }
        UIView.animate(withDuration: 0.25, delay: delay, options: [], animations: { self.cover.alpha = 0 }, completion: { _ in self.cover.isHidden = true })
    }

    private func say(_ text: String, busy: Bool = false) {
        status.text = text
        if busy { spinner.startAnimating() } else { spinner.stopAnimating() }
    }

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

    // MARK: Sepete ekleme

    private func runCart() {
        say("Ürünler mağazanın sepetine ekleniyor…", busy: true)
        web.callAsyncJavaScript(cartScript, arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self = self, !self.closed else { return }
            var json = ""
            if case .success(let value) = result, let s = value as? String { json = s }
            var added = 0, total = 0
            if let data = json.data(using: .utf8), let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let items = obj["items"] as? [[String: Any]] {
                total = items.count
                added = items.filter { ($0["ok"] as? Bool) == true }.count
            } else {
                json = ""
            }
            self.onEvent?("cart", ["json": json])
            if added > 0 {
                self.say("\(total) üründen \(added) tanesi sepete eklendi. Bilgilerin mağazaya giriliyor…", busy: true)
                self.runCheckout()
            } else {
                self.phase = 3
                self.uncover()
                self.say(json.isEmpty ? "Sepete ekleme yapılamadı. Mağaza sitesi açık; ürünleri buradan kendin ekleyebilirsin." : "Ürünler sepete eklenemedi (stok ya da beden değişmiş olabilir). Mağaza sitesi açık; buradan kendin devam edebilirsin.")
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
        if checkoutScript.isEmpty { goCheckout(); return }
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
            print("DIPBU-CHECKOUT \(json)")
            self.onEvent?("checkout", ["json": json])
            goCheckout()
        }
    }

    private func runFill() {
        if fillScript.isEmpty {
            say("Ürünler sepette. Bilgilerini sen yazacaksın; onay ve ödeme sende.")
            uncover()
            return
        }
        say(stepsDone ? "Adres ve kargo girildi, kontrol ediliyor…" : "Bilgilerin giriliyor, ödeme adımına geçiliyor…", busy: true)
        web.evaluateJavaScript(fillScript, completionHandler: nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // Sayfadan yalnızca bilinen kısa kodlar kabul edilir; sayfanın gönderdiği metin ekrana yazılmaz.
        guard phase == 2, let code = message.body as? String, onStore(message.frameInfo.request.url ?? web.url) else { return }
        // Sürücünün sonuç raporu: ekrana yazılmaz, yalnızca Dipbu'nun kendi ekranına iletilir
        if code.hasPrefix("res:") {
            onEvent?("cart", ["json": String(code.dropFirst(4))])
            return
        }
        let before = lastCode
        lastCode = code
        // "manual" eski sürümlerle uyum için her devirde ayrıca gönderilir; daha açıklayıcı bir ileti yazıldıysa onu ezme
        if code == "manual" && ["login", "self", "stuck"].contains(before) { lastCode = before; uncover(); return }
        switch code {
        case "add": say("Ürünler mağazanın sepetine ekleniyor…", busy: true)
        case "tocart": say("Mağazanın sepeti denetleniyor…", busy: true)
        case "login": say("Bu mağaza ödeme için üyelik istiyor. Ürünlerin sepette; giriş yapıp devam edebilirsin."); uncover()
        case "self": say("Ürünler sepette. Bilgilerini sen yazacaksın; onay ve ödeme sende."); uncover()
        case "stuck": say("Buradan sonrası otomatik ilerletilemedi. Kaldığın yerden sen sürdürebilirsin."); uncover()
        case "guest": say("E-posta ve telefonun giriliyor…", busy: true)
        case "addr": say("Adres bilgilerin giriliyor…", busy: true)
        case "addrsel": say("Teslimat adresi seçiliyor…", busy: true)
        case "ship": say("Kargo seçiliyor…", busy: true)
        case "pay": say("Hazır. Bilgileri kontrol edip ödemeni yapabilirsin."); uncover()
        case "manual": say("Bir alan mağazanın listesinde bulunamadı. Kalan alanı sen seçip kaydet."); uncover()
        default: break
        }
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loadGen += 1
        let gen = loadGen
        guard !closed, onStore(webView.url) else {
            spinner.stopAnimating()
            // Mağaza dışı bir sayfa (ortaklık yönlendirmesi olabilir): birkaç saniye sonra hâlâ oradaysak ekranı aç
            if phase >= 2 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
                    guard let self = self, gen == self.loadGen, !self.onStore(self.web.url) else { return }
                    self.uncover()
                }
            }
            return
        }
        if !prepScript.isEmpty { webView.evaluateJavaScript(prepScript, completionHandler: nil) }
        if phase == 0 {
            phase = 1
            runCart()
        } else if phase == 2 {
            spinner.stopAnimating()
            runFill()
            // Adımlar sürerken sayfa kapalı kalır; son sayfa yüklenişinden 25 saniye sonra hâlâ bitmediyse açılır
            DispatchQueue.main.asyncAfter(deadline: .now() + 25) { [weak self] in
                guard let self = self, gen == self.loadGen else { return }
                self.uncover()
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        if phase == 0 { phase = 3 }
        uncover()
        say("Sayfa açılamadı. İnternet bağlantını kontrol edip yeniden dene.")
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = navigationAction.request.url?.scheme?.lowercased() ?? ""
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
