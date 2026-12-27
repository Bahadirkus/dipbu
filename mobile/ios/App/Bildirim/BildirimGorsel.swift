import Foundation
import ImageIO
import UniformTypeIdentifiers
import UserNotifications

// Bildirim eki (Notification Service Extension): sunucunun iletideki "g" adresindeki fotoğrafı indirip bildirime ekler
// (api/bildirim.js iletiKur). iPhone fotoğrafı yalnız böyle gösterir; uygulama kapalıyken de çalışır.
// Fotoğraf inmezse, bozuksa ya da süre dolarsa bildirim olduğu gibi, yazıyla gelir.
final class BildirimGorsel: UNNotificationServiceExtension {
    private var bitir: ((UNNotificationContent) -> Void)?
    private var icerik: UNMutableNotificationContent?
    private var is_: URLSessionDownloadTask?

    override func didReceive(_ request: UNNotificationRequest, withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
        bitir = contentHandler
        icerik = request.content.mutableCopy() as? UNMutableNotificationContent
        guard let adres = (request.content.userInfo["g"] as? String).flatMap(URL.init(string:)), adres.scheme == "https" else { ver(); return }
        let ayar = URLSessionConfiguration.ephemeral
        ayar.timeoutIntervalForRequest = 10
        ayar.timeoutIntervalForResource = 20   // iOS toplam 30 saniye verir
        is_ = URLSession(configuration: ayar).downloadTask(with: adres) { [weak self] dosya, yanit, _ in
            let ek = (yanit as? HTTPURLResponse)?.statusCode == 200 ? dosya.flatMap(Self.ekYap) : nil
            DispatchQueue.main.async {
                if let ek { self?.icerik?.attachments = [ek] }
                self?.ver()
            }
        }
        is_?.resume()
    }

    override func serviceExtensionTimeWillExpire() {
        is_?.cancel()
        ver()
    }

    // Bir kez verilir
    private func ver() {
        guard let b = bitir else { return }
        bitir = nil
        b(icerik ?? UNNotificationContent())
    }

    private static func ekYap(_ dosya: URL) -> UNNotificationAttachment? {
        guard let jpg = kucult(dosya) else { return nil }
        return try? UNNotificationAttachment(identifier: "gorsel", url: jpg)
    }

    // Eke tanınan bellek az, bildirim de yalnız JPEG, PNG ve GIF kabul eder: fotoğraf açılmadan küçültülür, JPEG yazılır
    static func kucult(_ dosya: URL) -> URL? {
        guard let k = CGImageSourceCreateWithURL(dosya as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary),
              let g = CGImageSourceCreateThumbnailAtIndex(k, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: 1000
              ] as CFDictionary) else { return nil }
        let yol = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
        guard let y = CGImageDestinationCreateWithURL(yol as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(y, g, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
        return CGImageDestinationFinalize(y) ? yol : nil
    }
}
