/* Uygulama ekranları, yayındaki gerçek siteden (telefon boyunda, 375x812): videodaki telefonun içine girer. Site yalnız bugünün kombinini gösterir, o yüzden aynı gün çalışır.
   liste(tarayici, cins, W): günün kombini sayfası → ekran-bos.png (satırlar boş), ekran.png; listeden mankene kaydırma, fotoğraf yeri boş → kay-0..47.jpg (videoda manken oraya oturur), son hali → ekran-son.jpg; telefon.json
   sepet(tarayici, cins, W): kombinin parçaları gerçekten sepete eklenir (ortadaki beden), uygulamanın "Sepetim" ekranı → sepet.png, sepet.json { dugme, ad, alan }. Adres örnektir, kuruşlu tutarlar gizlenir.
   Ekrandaki ürün ya da fiyat videodakiyle aynı değilse hata verir. Ölçüm ve istatistik istekleri gönderilmez: sitenin sayıları şişmesin. */
"use strict";
const fs = require("fs"), path = require("path"), SITE = "https://dipbu.app/";
/* Ödeme sahnesi bu mağazalarla gösterilmez: Kütahya Porselen yalnız sepete gider; öbürleri kod, kimlik ya da güvenlik doğrulaması ister, yani "doğrudan ödeme sayfası" tam doğru olmaz (assets/app.js SEPET_YALNIZ, SEPET_KOD) */
const ODEMESIZ = ["kutahyaporselen", "tac", "linens", "fitmoda", "saatsaat", "konyalisaat", "hatemoglu"];
/* Sepetteki ödeme düğmesinin yazısı: tek mağazada "Ödemeye geç", çok mağazada "Koton ödemesine geç". Yazı değişirse tools/yayin-testi.js uyarır, yoksa video sessizce üretilemez (28 Aralık 2026) */
const ODEME = "[Öö]deme(ye|sine) geç";
const oku = W => JSON.parse(fs.readFileSync(path.join(W, "kombin.json"), "utf8"));
const TEL = { viewport: { width: 375, height: 742 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1" };
async function ac(tarayici) {
  const c = await tarayici.newContext(TEL); await c.route(/\/hak\/olay|google-analytics|googletagmanager|doubleclick|www\.google\.|facebook\.|clarity\.ms/, r => r.abort()); return c;
}
const git = (p, u) => p.goto(u, { waitUntil: "networkidle", timeout: 45e3 }).catch(e => console.log("  sayfa: " + e.message.slice(0, 80)));

async function liste(tarayici, cins, W) {
  const c = await ac(tarayici), V = oku(W), at = (ad, o) => p.screenshot({ path: path.join(W, ad), ...o }); let p;
  try {
    p = await c.newPage(); await git(p, SITE + "gunun-kombini/" + cins); await p.waitForTimeout(2000);
    await p.getByText("Reddet", { exact: true }).click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700);
    await p.waitForFunction(() => document.querySelector(".gkp-r") && [...document.querySelectorAll("img")].some(i => i.width > 200 && i.naturalWidth), null, { timeout: 30e3 }).catch(() => { throw new Error("sitedeki kombin sayfası açılmadı"); });
    const r = await p.evaluate(({ urunler, site, toplam }) => {
      const gizle = s => document.querySelectorAll(s).forEach(e => e.style.setProperty("display", "none", "important")), sayi = s => +s.replace(/\D/g, ""), tl = n => n.toLocaleString("tr-TR") + " TL";
      gizle(".gkp-not,.toast,.ptr,.consent"); document.querySelectorAll(".gkp-ken *").forEach(e => { if (!e.children.length && /^(Plus|\d+ jeton)$/i.test(e.textContent.trim())) e.style.setProperty("display", "none", "important"); });
      const ust = document.querySelector(".appbar"); ust.style.position = "sticky"; const m = [...document.querySelectorAll("img")].find(i => i.width > 200).getBoundingClientRect(); window.scrollTo(0, Math.round(m.bottom + scrollY - ust.offsetHeight + 2));
      const L = [...document.querySelectorAll(".gkp-r")], y = urunler.map(u => { const e = L.find(l => l.dataset.pu === u.u), b = e && [...e.querySelectorAll(".gkp-f b")].pop(); if (!b) return { hata: u.b + " satırı yok" };
        if (sayi(b.textContent) !== u.site) return { hata: u.b + " fiyatı sitede " + b.textContent + ", kombinde " + u.site }; b.textContent = tl(u.f); const q = e.querySelector("img").getBoundingClientRect(); return { k: [q.left, q.top, q.width, q.height] }; });
      // Site kuruşu en yakın liraya, video yukarı yuvarlar: videoda iki ayrı tutar görünmesin (en çok parça başına 1 TL)
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, t = 0; while ((n = w.nextNode())) if (n.data.trim() === tl(site)) { n.data = tl(toplam); t++; }
      return { y, t, fazla: L.length - urunler.length }; }, { urunler: V.urunler, site: V.urunler.reduce((t, x) => t + x.site, 0), toplam: V.toplam });
    const h = r.y.find(x => x.hata); if (h || r.fazla || !r.t) throw new Error("sitedeki kombin videodakiyle aynı değil: " + (h ? h.hata : r.fazla ? "parça sayısı farklı" : "toplam farklı"));
    await p.waitForFunction(() => [...document.querySelectorAll(".gkp-r img")].every(i => i.complete && i.naturalWidth), null, { timeout: 20e3 }); await p.waitForTimeout(900); await at("ekran.png");
    const s0 = await p.evaluate(() => scrollY), io = x => x * x * x * (x * (6 * x - 15) + 10), kay = y => p.evaluate(y => window.scrollTo(0, y), y), foto = v => p.evaluate(v => [...document.querySelectorAll("img")].find(i => i.width > 200).style.setProperty("opacity", v, "important"), v);
    await foto(0); await p.waitForTimeout(500); for (let n = 0; n < 48; n++) { await kay(s0 * (1 - io(n / 47))); await p.waitForTimeout(60); await at(`kay-${n}.jpg`, { type: "jpeg", quality: 93 }); }
    await foto(1); await p.waitForTimeout(500); await at("ekran-son.jpg", { type: "jpeg", quality: 95 }); await kay(s0);
    const tum = await p.evaluate(() => { const q = document.querySelector(".gkp-sepet").getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; }); await kay(0);
    const man = await p.evaluate(() => { const q = [...document.querySelectorAll("img")].find(i => i.width > 200).getBoundingClientRect(); return [q.left, q.top + scrollY, q.width, q.height]; }); await kay(s0);
    await p.addStyleTag({ content: ".gkp-r>*{opacity:0!important}" }); await p.waitForTimeout(400); await at("ekran-bos.png");
    fs.writeFileSync(path.join(W, "telefon.json"), JSON.stringify({ y: r.y.map(x => x.k), man, s0, tum }));
  } finally { await c.close(); }
}

async function sepet(tarayici, cins, W) {
  const c = await ac(tarayici), V = oku(W), n = V.urunler.length;
  try {
    await c.addInitScript(() => { const P = new Proxy({}, { get: (t, k) => k === "then" ? undefined : new Proxy({}, { get: (t, m) => m === "then" ? undefined : async () => ({}) }) });   // uygulama kipi: "Ödemeye geç" yalnız uygulamadadır
      if (!localStorage.getItem("ir-addr")) localStorage.setItem("ir-addr", JSON.stringify({ s: 2, v: "a1", on: 1, ep: ["ornek@example.com"], l: [{ id: "a1", etk: "Ev", ad: "Örnek", soyad: "Kişi", tel: "5000000000", eposta: "ornek@example.com", il: "İstanbul", ilce: "Kadıköy", mahalle: "Moda", adres: "Örnek Sokak No 1", pk: "", izin: 1, onay: 1 }] }));
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: P }; });
    const p = await c.newPage(); await git(p, SITE); await p.waitForTimeout(1500); for (const t of ["Geç", "Şimdi değil"]) await p.getByText(t, { exact: true }).click({ timeout: 2500 }).then(() => p.waitForTimeout(900), () => {});
    await git(p, SITE + "?v=1#/gunun-kombini/" + cins); await p.waitForTimeout(2000); await p.locator("button.gkp-sepet").click({ timeout: 8000 }).catch(() => { throw new Error("sepet düğmesi yok"); }); await p.waitForTimeout(1200);
    for (let i = 0; i < n; i++) { await p.evaluate(i => { const l = [...document.querySelectorAll('#sheet [data-ksbeden="' + i + '"]')].filter(b => !b.disabled); if (l.length) l[Math.floor(l.length / 2)].click(); }, i); await p.waitForTimeout(250); }
    await p.locator("#sheet button", { hasText: "sepete ekle" }).last().click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(1200);
    const kac = await p.evaluate(() => JSON.parse(localStorage.getItem("ir-cart") || "[]").length); if (kac !== n) throw new Error("sepete " + kac + "/" + n + " parça eklendi");
    await p.waitForTimeout(3000); await p.evaluate(() => { location.hash = "#/sepet"; }); await p.waitForTimeout(2500); await p.addStyleTag({ content: ".toast,.tabbar .badge{display:none!important}.cbar-t{visibility:hidden}" });
    const uygun = V.urunler.map(u => u.s).filter(s => !ODEMESIZ.includes(s));
    const r = await p.evaluate(({ uygun, ODEME }) => { [...document.querySelectorAll(".cgroup *")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && /\d,\d\d/.test(n.data))).forEach(e => { const k = e.closest(".cfree,.csum"); if (k) k.style.display = "none"; else (e.closest(".n") || e).style.visibility = "hidden"; });
      // Çok mağazada düğme kartın içindedir ("Koton ödemesine geç"), alttaki toplam çubuğu gizlenir; tek mağazada düğme o çubuktadır ("Ödemeye geç")
      const q = [...document.querySelectorAll(".cgroup [data-cart-auto],.cgroup [data-cart-shop],.cbar [data-cart-auto],.cbar [data-cart-shop]")].find(b => new RegExp(ODEME).test(b.textContent) && uygun.includes(b.dataset.cartAuto || b.dataset.cartShop)); if (!q) return null;
      const cubuk = q.closest(".cbar"); if (!cubuk) document.querySelectorAll(".cbar").forEach(e => e.style.setProperty("display", "none", "important"));
      const y = q.getBoundingClientRect().bottom; if (!cubuk && y > 600) window.scrollBy(0, y - 560); const k = q.getBoundingClientRect(); return { dugme: [k.left, k.top, k.width, k.height], s: q.dataset.cartAuto || q.dataset.cartShop, ad: q.getAttribute("aria-label").split(":")[0].replace(/ ödeme(ye|sine) geç$/, "") }; }, { uygun, ODEME });
    if (!r) throw new Error("ödeme sahnesine uygun mağaza yok");
    r.alan = new URL(V.urunler.find(u => u.s === r.s).u).hostname.replace(/^www\./, "");
    await p.waitForFunction(() => [...document.querySelectorAll(".cgroup img")].slice(0, 3).every(i => i.complete && i.naturalWidth), null, { timeout: 15e3 }).catch(() => {}); await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(W, "sepet.png") }); fs.writeFileSync(path.join(W, "sepet.json"), JSON.stringify(r));
  } finally { await c.close(); }
}
module.exports = { liste, sepet, ODEMESIZ, ODEME };
