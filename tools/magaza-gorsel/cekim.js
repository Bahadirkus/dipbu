/* YALNIZ mağaza görseli çekimi için, ayrı ve boş bir simülatörde. Yayına ve pakete girmez.
   Deneme kopyasının index.html'inde app.js'ten önce yüklenir; yanında o günün sonuc-<tarih>.jpg dosyası tanitim-sonuc.jpg adıyla durur (uret.py çıktısı).
   Hesap, jeton ve Kendinde gör yanıtları burada verilir: canlı sunucuya, gerçek hesaba ve taramaya dokunmaz. Kişi üretilmiştir. */
(() => {
  const KOK = new URL("./", document.currentScript ? document.currentScript.src : location.origin + "/").href, SONUC = window.TANITIM_SONUC || KOK + "tanitim-sonuc.jpg", hafta = Date.now() + 4 * 864e5;
  const HAK = { uye: true, plus: true, plusBitis: Date.now() + 25 * 864e5, odeme: true, jeton: 0, manken: { kalan: 98, sinir: 100, ek: 0, yenilenme: hafta }, foto: { kalan: 50, sinir: 50, yenilenme: Date.now() + 4e7 }, at: Date.now() };
  const KISI = [{ id: "tanitim", ad: "Mert", k: "erkek", boy: 181, kilo: 78, g: [], a: [], c: [], m: [], av: { t: "0".repeat(32), at: Date.now(), cins: "erkek" } }];
  const yaz = (a, v) => localStorage.setItem(a, JSON.stringify(v));
  yaz("ir-uye", { oturum: "tanitim", ad: "Mert", eposta: "", saglayici: "apple", surum: 1, at: Date.now() }); yaz("ir-hak", HAK); yaz("ir-kisiler", KISI);
  const f = window.fetch, Y = (o, s) => Promise.resolve(new Response(JSON.stringify(o), { status: s || 200, headers: { "content-type": "application/json" } }));
  window.fetch = function (u, o) {
    const a = String((u && u.url) || u); if (!/dipbu-api/.test(a)) return f.apply(this, arguments);
    const y = new URL(a).pathname, m = ((o && o.method) || "GET").toUpperCase(); let g = {}; try { g = JSON.parse(o.body); } catch (e) {}
    if (y === "/uye/veri") return Y(m === "GET" ? { veri: { kisiler: KISI }, surum: 1 } : { surum: 1 });
    if (y === "/uye/sohbet") return Y({ sohbetler: [], surum: 1, s: 1 });
    if (y.startsWith("/uye")) return Y({ ok: true });
    if (y.startsWith("/hak")) return Y(HAK);
    if (y === "/manken" && m === "POST" && g.avatar) return Y({ resim: SONUC, kullanilan: (g.urunler || []).map(x => x.img), yeni: true, hak: HAK });
    if (y.startsWith("/bildirim") || y.startsWith("/bildir")) return Y({ ok: true });
    return f.apply(this, arguments);
  };
})();
