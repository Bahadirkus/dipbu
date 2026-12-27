// Bildirim ekinin fotoğraf küçültmesi (mobile/ios/App/Bildirim/BildirimGorsel.swift), macOS'ta: .github/workflows/ios-derleme.yml
import CoreGraphics
import Foundation
import ImageIO

var kaldi = 0
func bak(_ ad: String, _ ok: Bool) { print((ok ? "  geçti  " : "  KALDI  ") + ad); if !ok { kaldi += 1 } }
func boy(_ u: URL) -> (tur: String, w: Int, h: Int)? {
    guard let k = CGImageSourceCreateWithURL(u as CFURL, nil), let g = CGImageSourceCreateImageAtIndex(k, 0, nil) else { return nil }
    return ((CGImageSourceGetType(k) as String?) ?? "", g.width, g.height)
}
let klasor = FileManager.default.temporaryDirectory
func resim(_ ad: String, _ tur: String, _ w: Int, _ h: Int) -> URL {
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.setFillColor(red: 0.8, green: 0.2, blue: 0.2, alpha: 1); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
    let u = klasor.appendingPathComponent(ad), y = CGImageDestinationCreateWithURL(u as CFURL, tur as CFString, 1, nil)!
    CGImageDestinationAddImage(y, c.makeImage()!, nil); CGImageDestinationFinalize(y); return u
}
// İnen dosyanın uzantısı olmaz (URLSession .tmp verir): tür içerikten anlaşılmalı
for (ad, tur, w, h) in [("a.tmp", "public.jpeg", 3000, 4000), ("b.tmp", "public.png", 1200, 628), ("c.tmp", "public.jpeg", 400, 520)] {
    let s = BildirimGorsel.kucult(resim(ad, tur, w, h)).flatMap(boy)
    let en = min(1000, max(w, h))
    bak("\(tur) \(w)x\(h): JPEG, uzun kenar \(en), oran aynı", s.map { $0.tur == "public.jpeg" && max($0.w, $0.h) == en && abs(Double($0.w) / Double($0.h) - Double(w) / Double(h)) < 0.01 } ?? false)
}
let bozuk = klasor.appendingPathComponent("d.tmp"); try! Data("<html>yok</html>".utf8).write(to: bozuk)
bak("fotoğraf olmayan dosya eklenmez (bildirim yazıyla gelir)", BildirimGorsel.kucult(bozuk) == nil)
exit(kaldi == 0 ? 0 : 1)
