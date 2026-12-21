/* Sepet sürücüsü (assets/sepet-surucu.js) güvenlik testleri — ağ yok, jsdom ile.
   1) Dur işareti (dipbuStop) varken sürücü hiçbir şey yapmaz.
   2) Kart ekranında: kart kutularına hiçbir şey yazılmaz, sürücü "pay" deyip durur.
   3) Kart kutusu adres formunun yanında dursa bile ona değer yazılmaz.
   4) Yalnızca sepet (sadeceSepet): ödeme düğmesine basılmaz, sepet sayfasında "cart" ile durulur.
   5) Uygulamanın eski sürümü "kod" bilgisini göndermese de Taç ve Linens'te onay kodu gönderen "Devam" düğmesine basılmaz.
   6) Sürücünün kendi tıklamaları dur işaretini koymaz (yalnızca kullanıcının gerçek dokunuşu koyar).
   Gerekli: npm i --no-save jsdom */
const fs = require("fs"), path = require("path");
let J; try { J = require("jsdom"); } catch (e) { console.log("ATLANDI: jsdom kurulu değil"); process.exit(0); }
const SRC = fs.readFileSync(path.join(__dirname, "..", "assets", "sepet-surucu.js"), "utf8");
let gecen = 0, kalan = 0;
const bak = (ad, ok, ek) => { if (ok) gecen++; else { kalan++; console.log("KALDI: " + ad + (ek ? " — " + ek : "")); } };
const ADR = { ad: "Bahadır", soyad: "Kuş", eposta: "test@ornek.com", tel: "5321234567", il: "Ankara", ilce: "Keçiören", mahalle: "Yayla", adres: "1539. Cadde Park Vega No 6", pk: "06220" };
function sayfa(url, html, onc) {
  const dom = new J.JSDOM("<!doctype html><html><body>" + html + "</body></html>", { url, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window, msj = [];
  // jsdom yerleşim yapmaz: görünürlük denetimi için her öğeye bir kutu verilir
  w.Element.prototype.getClientRects = function () { return this.hidden || this.style.display === "none" ? [] : [{ width: 100, height: 20 }]; };
  w.Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 100, height: 20, right: 100, bottom: 20 }; };
  w.Element.prototype.scrollIntoView = function () {};
  w.document.elementFromPoint = () => null;
  w.webkit = { messageHandlers: { dipbu: { postMessage: m => msj.push(String(m)) } } };
  if (onc) onc(w);
  w.eval(SRC);
  return { w, msj, dom };
}
const bekle = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  // 1) Dur işareti
  {
    const p = sayfa("https://magaza.test/urun-1", '<button id="ek">Sepete ekle</button>', w => w.sessionStorage.setItem("dipbuStop", "1"));
    let basildi = 0; p.w.document.getElementById("ek").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r1", store: "x", cart: "/sepet", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(2500);
    bak("dur işareti: hiçbir ileti yok", p.msj.length === 0, p.msj.join(","));
    bak("dur işareti: hiçbir düğmeye basılmadı", basildi === 0);
    p.w.close();
  }
  // 2) Kart ekranı: kart kutularına dokunulmaz, "pay" denir
  {
    const kart = '<form><label>Kart Numarası<input name="card_number" autocomplete="cc-number" required></label>' +
      '<label>Kart Sahibi<input name="card_holder" autocomplete="cc-name" required></label>' +
      '<label>Son Kullanma<input name="cc-exp" autocomplete="cc-exp" required></label>' +
      '<label>CVV<input name="card_cvv" autocomplete="cc-csc" type="password" required></label><button type="button">Ödemeyi Tamamla</button></form>';
    const p = sayfa("https://magaza.test/odeme", kart);
    let basildi = 0; p.w.document.querySelector("button").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r2", store: "x", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(4000);
    const bos = [...p.w.document.querySelectorAll("input")].every(i => i.value === "");
    bak("kart ekranı: kart kutuları boş kaldı", bos);
    bak("kart ekranı: 'pay' iletildi", p.msj.includes("pay"), p.msj.join(","));
    bak("kart ekranı: ödeme düğmesine basılmadı", basildi === 0);
    p.w.close();
  }
  // 3) Kart kutusu ad/soyad kutularıyla aynı formda: adres yazılır, kart kutusu boş kalır
  {
    const f = '<form><label>Ad<input name="firstName"></label><label>Soyad<input name="lastName"></label>' +
      '<label>Kart üzerindeki isim<input name="cardHolderName"></label><label>Kart No<input name="kartNo"></label></form>';
    const p = sayfa("https://magaza.test/odeme/adres", f);
    p.w.DIPBU_DRV({ run: "r3", store: "x", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(4000);
    const d = p.w.document;
    bak("karışık form: ad yazıldı", d.querySelector('[name=firstName]').value === "Bahadır", d.querySelector('[name=firstName]').value);
    bak("karışık form: kart kutuları boş", d.querySelector('[name=cardHolderName]').value === "" && d.querySelector('[name=kartNo]').value === "");
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(800); p.w.close();
  }
  // 4) Yalnızca sepet: sepet sayfasında ödemeye geçilmez
  {
    const p = sayfa("https://magaza.test/sepet", '<div class="cart-item"><a href="/urun-1">Ürün</a></div><button id="og">Ödemeye geç</button>', w => {
      w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run: "r4", step: "pay", it: [{ u: "/urun-1", sz: "", st: "var" }], bas: {}, log: [] }));
    });
    let basildi = 0; p.w.document.getElementById("og").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r4", store: "x", cart: "/sepet", sadeceSepet: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: null });
    await bekle(3000);
    bak("yalnızca sepet: 'cart' iletildi", p.msj.includes("cart"), p.msj.join(","));
    bak("yalnızca sepet: ödemeye geç düğmesine basılmadı", basildi === 0);
    p.w.close();
  }
  // 5) Eski uygulama sürümü (CFG.kod yok): Taç ve Linens'te kod ekranındaki düğmeye basılmaz; başka mağazada basılır (karşılaştırma)
  for (const [store, beklenen] of [["tac", 0], ["linens", 0], ["x", 1]]) {
    const f = '<form><label>E-posta<input name="email" type="email"></label><label>Telefon<input name="phone" type="tel"></label><button id="dv" type="button">Devam</button></form>';
    const p = sayfa("https://magaza.test/uyelik/misafir", f);
    let basildi = 0; p.w.document.getElementById("dv").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r5" + store, store, cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(5000);
    bak("eski sürüm, " + store + ": kod düğmesine " + (beklenen ? "basıldı" : "basılmadı"), beklenen ? basildi > 0 : basildi === 0, "basıldı: " + basildi + " · " + p.msj.join(","));
    bak("eski sürüm, " + store + ": sürücünün tıklaması dur işareti koymadı", !p.w.sessionStorage.getItem("dipbuStop") && !p.w.__dipbuStop);
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(800); p.w.close();
  }
  console.log(kalan ? kalan + " test kaldı, " + gecen + " geçti" : "hepsi geçti (" + gecen + ")");
  process.exit(kalan ? 1 : 0);
})();
