/* Sepet sürücüsü (assets/sepet-surucu.js) güvenlik testleri — ağ yok, jsdom ile.
   1) Dur işareti (dipbuStop) varken sürücü hiçbir şey yapmaz.
   2) Kart ekranında: kart kutularına hiçbir şey yazılmaz, sürücü "pay" deyip durur.
   3) Kart kutusu adres formunun yanında dursa bile ona değer yazılmaz.
   4) Yalnızca sepet (sadeceSepet): ödeme düğmesine basılmaz, sepet sayfasında "cart" ile durulur.
   5) Uygulamanın eski sürümü "kod" bilgisini göndermese de Taç ve Linens'te onay kodu gönderen "Devam" düğmesine basılmaz.
   6) Sürücünün kendi tıklamaları dur işaretini koymaz (yalnızca kullanıcının gerçek dokunuşu koyar).
   7-17) Gerçek mağaza denemelerinde çıkan durumlar (sepette beden denetimi, yaş bedeni, kod ve üyelik uyarıları, kilitli ödeme seçeneği vb.).
   Gerekli: jsdom (depo dışına kurulup NODE_PATH ile verilebilir; node_modules depoda izlenir) */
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
/* Bütün sayfalar aynı anda çalışıyor. Bekleme 25 ms'lik parçalarla sayılır: makine yavaşlayıp zamanlayıcılar gecikince sürücününkiyle birlikte bekleme de uzar
   (29 Aralık 2026: sabit 2,5 sn yetmeyince "devam et" testi kalıp site yayınını durdurdu) */
const bekle = async ms => { for (let n = Math.ceil((ms >= 4000 ? ms * 1.5 : ms) / 25); n > 0; n--) await new Promise(r => setTimeout(r, 25)); };
(async () => {
  const is = [];      // bölümler birbirinden bağımsız sayfalarda, aynı anda çalışır
  // 1) Dur işareti
  is.push((async () => {
    const p = sayfa("https://magaza.test/urun-1", '<button id="ek">Sepete ekle</button>', w => w.sessionStorage.setItem("dipbuStop", "1"));
    let basildi = 0; p.w.document.getElementById("ek").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r1", store: "x", cart: "/sepet", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(2500);
    bak("dur işareti: hiçbir ileti yok", p.msj.length === 0, p.msj.join(","));
    bak("dur işareti: hiçbir düğmeye basılmadı", basildi === 0);
    p.w.close();
  })());
  // 1b) Sepet boşaltma: içeriği geç gelen sepette (JeansLab) eski ürünler silinir; sepet hiç okunamazsa "ürün var" denmez, durulur
  is.push((async () => {
    const p = sayfa("https://magaza.test/sepet", "<main></main>", w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document; let silinen = 0;
    setTimeout(() => { const m = d.querySelector("main"); m.innerHTML = '<div><img src="a.jpg"><p>Eski ürün 100 TL</p><button id="s">Sil</button></div>'; d.getElementById("s").addEventListener("click", () => { silinen++; m.innerHTML = "<p>Sepetiniz boş</p>"; }); }, 2600);
    p.w.DIPBU_DRV({ run: "rb", store: "x", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(7500);
    bak("sepet boşaltma: geç gelen eski ürün silindi, ürüne geçildi", silinen === 1 && p.w.__dipbuNext === "https://magaza.test/urun-1", silinen + " " + p.w.__dipbuNext + " " + (p.w.__dipbuLog || []).join("|")); p.w.close();
  })());
  is.push((async () => {
    const p = sayfa("https://magaza.test/sepet", "<main></main>");
    p.w.DIPBU_DRV({ run: "rc", store: "x", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    for (let t = 0; t < 50 && !/yeniden aciliyor/.test(JSON.stringify(p.w.__dipbuLog || [])); t++) await bekle(500); await bekle(500);
    bak("sepet boşaltma: okunamayan sepette ürün eklenmez, sayfa bir kez yeniden açılır", !p.w.__dipbuNext && (p.w.__dipbuLog || []).filter(x => /yeniden aciliyor/.test(String(x.m || x.t || x))).length <= 1 && /yeniden aciliyor/.test(JSON.stringify(p.w.__dipbuLog || [])), JSON.stringify(p.w.__dipbuLog)); p.w.close();
  })());
  // Dagi (24 Aralık): ürün sayfasının yerine güvenlik doğrulaması geldi; "beden bulunamadı" denmez, dokunulmaz, kullanıcıya bırakılır
  is.push((async () => {
    const p = sayfa("https://magaza.test/urun-1", '<h1>Your connection needs to be verified before you can proceed</h1><button id="k">Verify</button>', w => { w.document.title = "Just a moment..."; }); let bas = 0; p.w.document.getElementById("k").addEventListener("click", () => bas++);
    p.w.DIPBU_DRV({ run: "rg", store: "x", cart: "/sepet", hold: 1, dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: "M" }], addr: ADR });
    await bekle(17500); const g = JSON.stringify(p.w.__dipbuLog || []);
    bak("güvenlik doğrulaması: nedeni yazılır, ürün eklenemedi denmez, dokunulmaz", /durdu: guvenlik dogrulamasi/.test(g) && !/eklenemedi/.test(g) && !bas && !p.w.__dipbuNext && p.msj.includes("manual") && /güvenlik doğrulaması istiyor/.test(p.w.document.body.textContent), g + " " + p.msj.join(",")); p.w.close();
  })());
  // Linens (23 Aralık): yeni ziyarette sepet sayfası hiç çizilmez; ürüne geçilir. Sonra sepette adet okunamıyorsa ya da fazlaysa ödemeye geçilmez, tutuyorsa geçilir
  is.push((async () => {
    const p = sayfa("https://magaza.test/sepetim", "<main></main>"); p.w.DIPBU_DRV({ run: "rl", store: "linens", cart: "/sepetim", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(12000);
    bak("Linens: çizilmeyen boş sepette ürüne geçilir", p.w.__dipbuNext === "https://magaza.test/urun-1", p.w.__dipbuNext + " " + (p.w.__dipbuLog || []).join("|")); p.w.close();
  })());
  for (const [ad, ek, gecer] of [["okunamıyor", "", 0], ["fazla", '<input name="quantity" value="1"><input name="quantity" value="1">', 0], ["tutuyor", '<input name="quantity" value="1">', 1]]) is.push((async () => {
    const run = "rm" + ad, p = sayfa("https://magaza.test/sepetim", '<main><div><a href="https://magaza.test/urun-1"><img src="a.jpg">Çarşaf</a><p>100 TL</p>' + ek + '</div><button type="button" id="g">Ödemeye geç</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })); let n = 0; p.w.document.getElementById("g").addEventListener("click", () => n++);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1 }], bosSon: 1, cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", items: [{ u: "https://magaza.test/urun-1", sz: "", n: "Çarşaf" }], addr: ADR }); for (let t = 0; t < 30 && !n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("Linens: başta okunamayan sepette adet " + ad + (gecer ? ": ödemeye geçilir" : ": ödemeye geçilmez"), (n > 0) === !!gecer, n + " " + p.msj.join(",") + " " + (p.w.__dipbuLog || []).join("|").slice(0, 400)); p.w.close();
  })());
  // Dagi (23 Aralık): mağaza "2XL" yazar, listemiz "XXL" der. Aynı bedendir, komşu bedenlere basılmaz. Mağazada gerçekten yoksa eklenmez, "bos" denir
  for (const [bd, iste, sonuc] of [["S,M,L,XL,2XL", "XXL", "2XL"], ["S,M,L,XL,XXXL", "3XL", "XXXL"], ["XS/S,M/L,XL/2XL", "XL/XXL", "XL/2XL"], ["S,M,L,XL,3XL", "XXL", ""]]) is.push((async () => {
    const p = sayfa("https://magaza.test/urun-1", '<main><h1>Tişört</h1><div class="size-options">Beden' + bd.split(",").map(b => "<button type=button>" + b + "</button>").join("") + '</div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document, sec = []; let n = 0;
    d.querySelectorAll(".size-options button").forEach(b => b.addEventListener("click", () => sec.push(b.textContent))); d.getElementById("e").addEventListener("click", () => { n++; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run: "rx" + bd, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run: "rx" + bd, store: "dagi", cart: "/cart", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: iste, n: "Tişört" }], addr: ADR }); await bekle(6000);
    bak("beden adı: " + iste + " istenince [" + bd + "] içinden " + (sonuc || "hiçbiri"), sec.join() === sonuc && n === (sonuc ? 1 : 0), sec.join() + " " + n + " " + (p.w.__dipbuLog || []).join("|").slice(0, 300)); p.w.close();
  })());
  // Columbia (23 Aralık): düğmede "36-R" yazar, Dipbu'da "36". Tek boy varsa seçilir, birden çoksa (sayfa verisinde de) kullanıcı seçer; aralık yazan beden boy sayılmaz
  for (const [ad, bd, veri, basilan, son1, bdn] of [["harfli beden, tek boy", "XS-R,S-R,M-R", null, "XS-R", "", "XS"], ["harfli beden, iki boy", "XS-R,XS-T", null, "", "sec", "XS"], ["harfli aralık boy değil", "XS-S,M-L", null, "", "bos", "M"], ["tek boy", "34-R,36-R,38-R", [["34", "R"], ["36", "R"]], "36-R", ""], ["iki boy", "36-R,36-L", null, "", "sec"], ["ikinci boy yalnız veride", "34-R,36-R", [["36", "R"], ["36", "L"]], "", "sec"], ["aralık", "36-38,40-42", null, "", "bos"], ["düz beden varken boya bakılmaz", "36,36-L", null, "36", ""], ["sayı boy, tek (Columbia pantolon)", "34-32,36-32,38-32", [["34", "32"], ["36", "32"], ["38", "32"]], "36-32", ""], ["sayı boy, iki", "36-32,36-34", [["36", "32"], ["36", "34"]], "", "sec"], ["aralık, veride boy yok", "36-38", [["36-38", ""]], "", "bos"]]) is.push((async () => {
    const run = "bo" + ad, nx = veri ? '<script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: { variants: veri.map(v => ({ specs: [{ specName: "size", specValueName: v[0] }, { specName: "drop", specValueName: v[1] }] })) } } } }) + "</script>" : "";
    const p = sayfa("https://magaza.test/urun-1", nx + '<main><h1>Pantolon</h1><div class="size-options">Beden' + bd.split(",").map(b => "<button type=button>" + b + "</button>").join("") + '</div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document, sec = []; let n = 0;
    d.querySelectorAll(".size-options button").forEach(b => b.addEventListener("click", () => sec.push(b.textContent))); d.getElementById("e").addEventListener("click", () => { n++; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    const cfg = { run, store: "columbia", cart: "/basket", hold: 1, dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: bdn || "36", n: "Pantolon" }], addr: ADR };
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV(cfg); await bekle(6000); const ilk = n; let boy = "";
    if (son1 === "sec") { boy = (d.getElementById("dipbu-serit-t") || {}).textContent || ""; p.w.DIPBU_DRV(Object.assign({ devam: 1 }, cfg)); await bekle(5000); }
    bak("beden ve boy: " + ad, sec.join() === basilan && ilk === (basilan ? 1 : 0) && (son1 !== "sec" || p.msj.includes("sec") && boy.includes("Boyunu seç") && n === 1), sec.join() + " " + ilk + "/" + n + " " + boy + " " + (p.w.__dipbuLog || []).join("|").slice(0, 300)); p.w.close();
  })());
  for (const [satir, boy, gecer, bdn] of [["Beden: XS-R", "R", 1, "XS"], ["Beden: XS", "R", 1, "XS"], ["Beden: S-R", "R", 0, "XS"], ["Beden: M-L", "R", 0, "M"], ["Beden: 36-R", "R", 1], ["Beden: 36-L", "R", 0], ["Beden: 36-L", "?", 1], ["Beden: 34-R", "?", 0], ["Beden: 36", "R", 1], ["Beden: 36-32", "32", 1], ["Beden: 36-34", "32", 0], ["Beden: 34-32", "32", 0], ["Beden: 36-34", "?", 1]]) is.push((async () => {
    const run = "bs" + satir + boy, p = sayfa("https://magaza.test/basket", '<main><div><a href="https://magaza.test/urun-1"><img src="a.jpg">Pantolon</a>\n<p>' + satir + '</p>\n<p>100 TL</p><input name="quantity" value="1"></div><button type="button" id="g">Ödemeye geç</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })); let n = 0; p.w.document.getElementById("g").addEventListener("click", () => n++);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1, boy }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "columbia", cart: "/basket", items: [{ u: "https://magaza.test/urun-1", sz: bdn || "36", n: "Pantolon" }], addr: ADR }); for (let t = 0; t < 30 && !n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("sepette boy: " + satir + " / seçilen " + boy + (gecer ? ": geçilir" : ": geçilmez"), (n > 0) === !!gecer, n + " " + (p.w.__dipbuLog || []).join("|").slice(0, 400)); p.w.close();
  })());
  // Columbia (23 Aralık): sepetteki bağlantının sonundaki numara farklı. Ad ve renk birebir aynıysa satır bulunur, beden orada okunur; iki satır aynı ada geliyorsa okunmamış sayılır
  for (const [ad, satirlar, gecer] of [["iki ürün", [["yesil-elbise-p-57833", "XS"], ["siyah-pantolon-p-56254", "36"]], 1], ["beden yanlış", [["yesil-elbise-p-57833", "S"], ["siyah-pantolon-p-56254", "36"]], 0], ["aynı adlı iki satır", [["yesil-elbise-p-57833", "XS"], ["yesil-elbise-p-57900", "XS"], ["siyah-pantolon-p-56254", "36"]], 0], ["renk farklı", [["mavi-elbise-p-57833", "XS"], ["siyah-pantolon-p-56254", "36"]], 0]]) is.push((async () => {
    const run = "co" + ad, p = sayfa("https://magaza.test/basket", "<main>" + satirlar.map(([u, b]) => '<div><div><a href="https://magaza.test/' + u + '"><img src="' + u + '.jpg"></a>\n<p>Beden:</p>\n<p>' + b + '</p>\n<p>100 TL</p><input name="quantity" value="1"></div></div>').join("\n") + '<button type="button" id="g">Ödemeye geç</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })); let n = 0; p.w.document.getElementById("g").addEventListener("click", () => n++);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 2, step: "cart", it: [{ st: "ok", err: "", nav: 1 }, { st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "columbia", cart: "/basket", items: [{ u: "https://magaza.test/yesil-elbise-p-57828", sz: "XS", n: "Elbise" }, { u: "https://magaza.test/siyah-pantolon-p-56240", sz: "36", n: "Pantolon" }], addr: ADR }); for (let t = 0; t < 30 && !n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("Columbia sepet satırı, " + ad + (gecer ? ": geçilir" : ": geçilmez"), (n > 0) === !!gecer, n + " " + p.msj.join(",").slice(0, 200) + (p.w.__dipbuLog || []).join("|").slice(0, 500)); p.w.close();
  })());
  // Columbia (29 Aralık): mağaza Dipbu'daki adresi başka yazılışa yönlendiriyor, sepette ise Dipbu'daki yazılış başka numarayla duruyor. Adres adı Dipbu'dakiyle aynıysa ürün kanıtlanmıştır; yalnız yönlenen sayfanınkiyle aynıysa ya da rengi başkaysa geçilmez
  for (const [ad, satir, gecer] of [["Dipbu'daki ad", "beyaz-tee-polo-tshirt-p-39416", 1], ["yönlenen sayfanın adı", "beyaz-polo-t-shirt-p-39416", 0], ["başka renk", "siyah-tee-polo-tshirt-p-39416", 0]]) is.push((async () => {
    const run = "yn" + ad, p = sayfa("https://magaza.test/basket", '<main><div><div><a href="https://magaza.test/' + satir + '"><img src="x.jpg"></a>\n<a href="https://magaza.test/' + satir + '">Tee Polo Tshirt</a>\n<p>Beden:</p>\n<p>M</p>\n<p>100 TL</p><input name="quantity" value="1"></div></div><button type="button" id="g">Ödemeye geç</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })); let n = 0; p.w.document.getElementById("g").addEventListener("click", () => n++);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1, yon: 1, seg: "beyaz-polo-t-shirt-p-39414" }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "columbia", cart: "/basket", items: [{ u: "https://magaza.test/beyaz-tee-polo-tshirt-p-39414", sz: "M", n: "Tee Polo Tshirt" }], addr: ADR }); for (let t = 0; t < 30 && !n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("Columbia yönlenen ürün, sepette " + ad + (gecer ? ": geçilir" : ": geçilmez"), (n > 0) === !!gecer, n + " " + p.msj.join(",").slice(0, 200) + (p.w.__dipbuLog || []).join("|").slice(0, 500)); p.w.close();
  })());
  // Taç (29 Aralık): ölçüye göre dikilen perde eklenmez, beden sorulmaz, sıradaki ürüne geçilir
  is.push((async () => {
    const run = "dk", p = sayfa("https://magaza.test/urun-1", '<main><h1>Güneşlik</h1><p>Unutma! Bu perde sana özel dikileceği için ölçüleri kontrol et.</p><div>1 Ölçü Seçimi <b>Seçim Yapınız</b></div><button type="button" id="e">Sepete Ekle</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })); let n = 0; p.w.document.getElementById("e").addEventListener("click", () => n++);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }, { st: "", err: "", nav: 0 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "tac", cart: "/cart", dvm: 1, hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "", n: "Güneşlik" }, { u: "https://magaza.test/urun-2", sz: "", n: "Bornoz" }], addr: ADR }); await bekle(6000); const g = JSON.stringify(p.w.__dipbuLog || []);
    bak("ölçüye dikilen perde atlanır", n === 0 && /eklenemedi #0: Ölçüne göre dikiliyor/.test(g) && !p.msj.includes("sec") && /urun-2/.test(p.w.__dipbuNext || ""), n + p.msj.join() + g.slice(0, 400)); p.w.close();
  })());
  // Columbia (28 Aralık): beden düğmeleri "Sepete ekle"den geç çizildi, "bulunamadı" denmişti. Beklenir; hiç gelmezse sayfa bir kez yenilenir, sonra söylenir
  for (const [ad, gec, yeni] of [["geç çizilir", 2500, 0], ["hiç gelmez", 0, 0], ["yenilendi, yine yok", 0, 1]]) is.push((async () => {
    const run = "gc" + ad, p = sayfa("https://magaza.test/urun-1", '<main><h1>Pantolon</h1><div class="size-options"></div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document; let n = 0, sec = "";
    d.getElementById("e").addEventListener("click", () => { n++; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    if (gec) setTimeout(() => { const k = d.querySelector(".size-options"); k.innerHTML = "Beden<button type=button>34</button><button type=button>36</button>"; k.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { sec += b.textContent; })); }, gec);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1, yeni }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "columbia", cart: "/basket", dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: "36", n: "Pantolon" }], addr: ADR }); await bekle(9000); const g = JSON.stringify(p.w.__dipbuLog || []);
    bak("beden " + ad, gec ? sec === "36" && n === 1 : n === 0 && (yeni ? /eklenemedi #0: Bu beden/.test(g) && !/yenileniyor/.test(g) : /bir kez yenileniyor/.test(g) && !/eklenemedi/.test(g)), sec + " " + n + " " + g.slice(0, 400)); p.w.close();
  })());
  // Taç (28 Aralık): aynı adlı ölçü mağazada "stokta yok" ise ölçü sorulmaz, tükendiği söylenip sıradaki ürüne geçilir
  is.push((async () => {
    const run = "tk", p = sayfa("https://magaza.test/urun-1", '<main><h1>Yorgan</h1><div class="size-options">Beden:<button type="button" class="no-stock">Çift Kişilik</button><button type="button" class="has-stock">Tek Kişilik</button></div><button type="button">Stoğa gelince haber ver</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true }));
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }, { st: "", err: "", nav: 0 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "tac", cart: "/cart", dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: "Çift kişilik", n: "Yorgan" }, { u: "https://magaza.test/urun-2", sz: "", n: "Bornoz" }], addr: ADR }); await bekle(12500); const g = JSON.stringify(p.w.__dipbuLog || []);
    bak("tükenen ölçü sorulmaz", /eklenemedi #0: Bu beden mağazada stokta kalmamış/.test(g) && !p.msj.includes("sec"), p.msj.join() + g.slice(0, 400)); p.w.close();
  })());
  // Columbia (28 Aralık): mağaza "eklendi" dedi, sepette iki üründen yalnız biri var: eksik olan bir kez yeniden eklenir. Adet okunamıyor ya da fazlaysa ve ikinci turda denenmez
  for (const [ad, adet, tur, yeniden] of [["adet tutuyor", 1, 0, 1], ["adet fazla", 2, 0, 0], ["adet okunamıyor", 0, 0, 0], ["ikinci tur", 1, 1, 0]]) is.push((async () => {
    const run = "ek" + ad, p = sayfa("https://magaza.test/basket", '<main><div><a href="https://magaza.test/siyah-pantolon-p-56240"><img src="a.jpg"></a>\n<p>Beden:</p>\n<p>36</p>\n<p>100 TL</p>' + (adet ? '<input name="quantity" value="' + adet + '">' : "") + '</div><button type="button" id="g">Ödemeye geç</button></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true }));
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 2, step: "cart", it: [{ st: "ok", err: "", nav: 1 }, { st: "ok", err: "", nav: 1 }], eksikEkle: tur, cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "columbia", cart: "/basket", dvm: 1, items: [{ u: "https://magaza.test/yesil-gomlek-p-57828", sz: "S", n: "Yeşil Gömlek" }, { u: "https://magaza.test/siyah-pantolon-p-56240", sz: "36", n: "Pantolon" }], addr: ADR }); await bekle(9000); const g = JSON.stringify(p.w.__dipbuLog || []), z = JSON.parse(p.w.sessionStorage.getItem("dipbuDrv"));
    bak("sepette eksik ürün: " + ad, yeniden ? /yeniden eklenecek #0/.test(g) && z.step === "add" && z.i === 0 && z.it[1].st === "var" : !/yeniden eklenecek/.test(g), g.slice(-500) + JSON.stringify(z).slice(0, 200)); p.w.close();
  })());
  // Linens (23 Aralık): her ölçünün sayfası ayrı. Kullanıcı ölçüyü seçip mağaza o sayfaya geçtiyse oradan eklenir; başka renk ya da ürün sayfasındaysa eklenmez, ürüne dönülür
  for (const [ad, yol, h1, ekle] of [["ölçünün sayfası", "x-tencel-cift-kisilik-carsaf-rose-p-162", "X Tencel Çift Kişilik Çarşaf Rose 160X200", 1], ["aynı adres adı", "x-tencel-king-carsaf-rose-p-163", "X Tencel King Çarşaf Rose", 1], ["başka renk", "x-tencel-king-carsaf-mavi-p-170", "X Tencel King Çarşaf Mavi", 0], ["lastikli", "x-tencel-lastikli-carsaf-rose-p-162", "X Tencel Lastikli Çarşaf Rose 160X200", 0], ["başka ürün", "pamuk-saten-king-carsaf-rose-p-9", "Pamuk Saten King Çarşaf Rose", 0]]) is.push((async () => {
    const run = "ln" + ad, u = "https://magaza.test/x-tencel-king-carsaf-rose-p-160", p = sayfa("https://magaza.test/" + yol, "<main><h1>" + h1 + '</h1><div class="size-options">Ölçü<button type=button>160X200</button><button type=button>260X270</button></div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document; let n = 0;
    d.getElementById("e").addEventListener("click", () => { n++; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "done", it: [{ st: "", err: "", nav: 1, ad: "x tencel carsaf rose" }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} })); p.w.sessionStorage.setItem("dipbuDevam", "sec");
    p.w.DIPBU_DRV({ run, devam: 1, store: "linens", dvm: 1, cart: "/sepetim", hold: 1, items: [{ u, sz: "King size", n: "Çarşaf" }], addr: ADR }); for (let t = 0; t < 24 && !p.w.__dipbuNext && !p.msj.includes("manual"); t++) await bekle(500);
    bak("Linens, seçimden sonra " + ad + (ekle ? ": oradan eklenir" : ": eklenmez, söylenir"), n === ekle && (ekle ? p.w.__dipbuNext !== u : !p.w.__dipbuNext && /ayrı bir ürün/.test(d.body.textContent)), n + " " + p.w.__dipbuNext + " " + (p.w.__dipbuLog || []).join("|"));
    if (!ekle) { p.w.DIPBU_DRV({ run, devam: 2, store: "linens", dvm: 1, cart: "/sepetim", hold: 1, items: [{ u, sz: "King size", n: "Çarşaf" }], addr: ADR }); for (let t = 0; t < 16 && !p.w.__dipbuNext; t++) await bekle(500); bak("Linens, " + ad + ": kullanıcı ekleyip Devam et'e basınca sepete gidilir", n === 0 && p.w.__dipbuNext === "https://magaza.test/sepetim", n + " " + p.w.__dipbuNext); }
    p.w.close();
  })());
  // JeansLab (23 Aralık): içeriği gelmiş ama yüklemesi süren sepet yeniden açılmaz; ürün satırı geç çizilirse beklenir
  is.push((async () => {
    let hazir = "loading"; const run = "jg", p = sayfa("https://magaza.test/sepetim", "<main><p>" + "Sepet yükleniyor. ".repeat(20) + "</p><section></section></main>", w => { Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true }); Object.defineProperty(w.document, "readyState", { get: () => hazir }); }), d = p.w.document; let n = 0;
    setTimeout(() => { d.querySelector("section").innerHTML = '<div><a href="https://magaza.test/urun-1"><img src="a.jpg">Kot</a>\n<p>Beden: 30-32</p>\n<p>100 TL</p><input name="quantity" value="1"></div><button type="button" id="g">Ödemeye geç</button>'; d.getElementById("g").addEventListener("click", () => n++); hazir = "complete"; }, 22000);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "jeanslab", cart: "/sepetim", items: [{ u: "https://magaza.test/urun-1", sz: "30-32", n: "Kot" }], addr: ADR }); for (let t = 0; t < 80 && !n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("yavaş sepet: yeniden açılmaz, beklenip ödemeye geçilir", n === 1 && !/yeniden aciliyor/.test((p.w.__dipbuLog || []).join("|")), n + " " + p.msj.join(",").slice(0, 200) + (p.w.__dipbuLog || []).join("|")); p.w.close();
  })());
  // JeansLab (23 Aralık): belge hiç okunamıyorsa iki kez yeniden açılır, sonra ne yapılacağı yazılır; "Devam et" boşaltmadan sürer
  for (const [takil, son1] of [[0, "yeniden aciliyor"], [2, "sayfa yuklenmedi"]]) is.push((async () => {
    const run = "jl" + takil, p = sayfa("https://magaza.test/sepetim", "<main></main>", w => Object.defineProperty(w.document, "readyState", { get: () => "loading" }));
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "bos", it: [{ st: "", err: "", nav: 0 }], takil, cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "jeanslab", cart: "/sepetim", hold: 1, dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 60 && !(p.w.__dipbuLog || []).join("|").includes(son1); t++) await bekle(500); await bekle(300);
    bak("yüklenmeyen sayfa: " + son1, (p.w.__dipbuLog || []).join("|").includes(son1) && (!takil || /Devam et'e bas/.test(p.w.document.documentElement.textContent) && p.msj.includes("stuck") && p.w.sessionStorage.getItem("dipbuDevam") === "bos"), p.msj.join(",") + (p.w.__dipbuLog || []).join("|")); p.w.close();
  })());
  // Komisyon: ortaklık bağlantısıyla açılan sayfadan, takip bilgisi kaydedilmeden ayrılınmaz; kaydedilince hemen, hiç görülmezse sınırlı süre sonra geçilir
  for (const [ad, kayitMs, enAz, enCok] of [["1 sn'de kaydedildi", 1000, 900, 3500], ["kayıt görülmedi", 0, 3000, 6500], ["ortaklık bağlantısı değil", -1, 0, 1800]]) is.push((async () => {
    const p = sayfa("https://magaza.test/urun-1" + (kayitMs < 0 ? "" : "?utm_source=reklamaction&transaction_id=abc123"), '<main><h1>Ürün</h1></main>'), t0 = Date.now(); let t1 = 0;
    if (kayitMs > 0) setTimeout(() => { p.w.document.cookie = "tdl_default=" + encodeURIComponent('{"t":"abc123"}'); }, kayitMs);
    p.w.DIPBU_DRV({ run: "tk" + ad, store: "x", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    while (!t1 && Date.now() - t0 < 14000) { await bekle(100); if (p.w.__dipbuNext) t1 = Date.now() - t0; }
    // Süre sınırı sürücünün kendi ölçtüğü beklemede aranır; duvar saati yoğun makinede oynar (25 Aralık 2026: 8.000 sınırında 8.017 ms, bütün yayını durduruyordu)
    const olculen = +(/gorulmedi: (\d+) ms/.exec((p.w.__dipbuLog || []).join("|")) || [])[1] || 0;
    bak("komisyon takibi: " + ad, t1 >= enAz && t1 > 0 && t1 < enCok + 6000 && olculen <= enCok && (kayitMs !== 0 || olculen >= enAz), t1 + " " + (p.w.__dipbuLog || []).join("|")); p.w.close();
  })());
  // Taç (23 Aralık): ölçü düğmesi aynı sayfayı yeniden açıyor. Bir kez basıldıktan sonra mağaza seçili bedeni yazıyorsa yeniden basılmaz, sepete eklenir; başka beden yazıyorsa yine basılır; hiç oturmuyorsa durur
  for (const [yazan, bs, bas_, ekle] of [["Tek Kişilik", 1, 0, 1], ["Tek Kişilik", 0, 1, 1], ["Çift Kişilik", 1, 1, 1], ["Çift Kişilik", 6, 0, 0]]) is.push((async () => {
    const p = sayfa("https://magaza.test/urun-1", '<main><h1>Battaniyeli Set</h1><div class="size-options"><div><span>Beden:</span><span>' + yazan + '</span></div><button type=button>Çift Kişilik</button><button type=button id="t">Tek Kişilik</button></div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main>'), d = p.w.document, run = "rt" + yazan + bs; let t = 0, n = 0;
    d.getElementById("t").addEventListener("click", () => t++); d.getElementById("e").addEventListener("click", () => { n++; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1, bs }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "tac", cart: "/sepetim", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "Tek kişilik", n: "Set" }], addr: ADR }); await bekle(6000); for (let i = 0; i < 40 && !(t === bas_ && n === ekle); i++) await bekle(250);
    bak("beden düğmesi sayfayı yeniler: mağaza \"" + yazan + "\" yazıyor, " + bs + " kez basılmış", t === bas_ && n === ekle, t + "/" + n + " " + (p.w.__dipbuLog || []).join("|").slice(0, 300)); p.w.close();
  })());
  is.push((async () => {
    const p = sayfa("https://magaza.test/cart", "<main><p>Sepetiniz Boş</p></main>", w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true }));
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run: "ry", i: 1, step: "cart", it: [{ st: "err", err: "Bu beden mağazanın sayfasında bulunamadı", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run: "ry", store: "dagi", cart: "/cart", items: [{ u: "https://magaza.test/urun-1", sz: "XXL", n: "Tişört" }], addr: ADR }); for (let t = 0; t < 60 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("hiçbir ürün eklenemediyse 'bos' sonra 'manual' gider, ne yapılacağı yazar", p.msj.indexOf("bos") >= 0 && p.msj.indexOf("manual") > p.msj.indexOf("bos") && !p.msj.includes("pay") && /başka beden ya da ürün/.test(p.w.document.body.textContent), p.msj.join(",") + p.w.document.body.textContent.slice(0, 300) + (p.w.__dipbuLog || []).join("|")); p.w.close();
  })());
  // 1c) FLO: il / ilçe / mahalle düz kutudan açılan listeden seçilir, bitmeden "Adresi Kaydet"e basılmaz; başka mağazada bu kutulara dokunulmaz
  for (const mgz of ["flo", "x"]) is.push((async () => {
    const p = sayfa("https://checkout.magaza.test/payment", '<form><input name="firstName" placeholder="Ad"><input name="lastName" placeholder="Soyad"><div id="b"></div><textarea name="street" placeholder="Adres"></textarea><button type="button" id="k">Adresi Kaydet</button></form>',
      w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document, sec = [], L = [["İl", ["Adana", "Ankara"]], ["İlçe", ["Çankaya", "Keçiören"]], ["Mahalle", ["Yayla mah", "Bağlum mah"]]]; let kayit = "";
    const ekle = i => { if (i > 2) return; const w = d.createElement("div"); w.innerHTML = "<div class=kutu><span>" + L[i][0] + "</span><svg></svg></div>"; d.getElementById("b").appendChild(w);
      w.firstChild.addEventListener("click", () => { if (w.children.length > 1) return; const l = d.createElement("div"); l.innerHTML = '<input placeholder="Filtrele">' + L[i][1].map(x => "<div><p>" + x + "</p></div>").join(""); w.appendChild(l);
        l.addEventListener("click", e => { const t = e.target.textContent; if (L[i][1].indexOf(t) < 0) return; sec.push(t); w.querySelector("span").textContent = t; l.remove(); ekle(i + 1); }); }); };
    ekle(0); d.getElementById("k").addEventListener("click", () => { kayit = kayit || sec.join(","); });
    p.w.DIPBU_DRV({ run: "rf", store: mgz, basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(14000);
    if (mgz === "flo") bak("FLO: il, ilçe ve mahalle listeden seçildi, sonra kaydedildi", kayit === "Ankara,Keçiören,Yayla mah", kayit + " / " + sec.join(",") + " " + (p.w.__dipbuLog || []).join("|").slice(0, 600));
    else bak("düz kutudan seçim yalnızca FLO'da", sec.length === 0, sec.join(","));
    p.w.close();
  })());
  // 1c2) Slazenger: sepetteki düğmede tutar da yazıyor ("899,80 TL - SATIN AL")
  is.push((async () => {
    const p = sayfa("https://magaza.test/sepet", '<main><a href="/urun-1">Ürün</a><p>Ürün 799,90 TL</p><a id="g" role="button" class="btn">899,80 TL - &nbsp; SATIN AL</a></main>', w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })); let n = 0;
    p.w.document.getElementById("g").addEventListener("click", () => n++); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run: "rz", i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run: "rz", store: "slazenger", cart: "/sepet", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(9000);
    bak("tutar yazan 'satın al' düğmesine basıldı", n >= 1, n + " " + (p.w.__dipbuLog || []).join("|").slice(0, 400)); p.w.close();
  })());
  // 1d) Slazenger: il listeden seçilince silinip listeye dönen ilçe kutusu yeniden doldurulur
  is.push((async () => {
    const p = sayfa("https://magaza.test/order", '<form><label>İl<input name="city" readonly></label><div id="l1"></div><label>İlçe<input name="town"></label><div id="l2"></div><textarea name="address" placeholder="Adres"></textarea></form>',
      w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document, il = d.querySelector("[name=city]"), ic = d.querySelector("[name=town]");
    const liste = (kutu, yer, l, son) => kutu.addEventListener("click", () => { if (!kutu.readOnly || yer.innerHTML) return; yer.innerHTML = l.map(x => '<li class="selection-li">' + x + "</li>").join(""); [...yer.children].forEach(o => o.addEventListener("click", () => { kutu.value = o.textContent; yer.innerHTML = ""; if (son) son(); })); });
    liste(il, d.getElementById("l1"), ["Adana", "Ankara"], () => { ic.value = ""; ic.readOnly = true; }); liste(ic, d.getElementById("l2"), ["Çankaya", "KEÇİÖREN"]);
    p.w.DIPBU_DRV({ run: "rs", store: "slazenger", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(9000);
    bak("silinen ilçe listeden yeniden seçildi", il.value === "Ankara" && ic.value === "KEÇİÖREN", il.value + "/" + ic.value + " " + (p.w.__dipbuLog || []).join("|").slice(0, 400)); p.w.close();
  })());
  // 1e) Sepeti ayrı alt alanda olan mağaza (FLO): sepette boşaltma bitince ürün sayfasında (öteki alan) ekleme adımından sürülür
  is.push((async () => {
    const cfg = { run: "ro", store: "flo", cart: "https://checkout.magaza.com.tr/basket", hold: 1, items: [{ u: "https://www.magaza.com.tr/urun-1", sz: "" }], addr: ADR };
    const p = sayfa("https://checkout.magaza.com.tr/basket", "<main><p>Sepetinizde ürün bulunmamaktadır</p></main>", w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true }));
    p.w.DIPBU_DRV(cfg); await bekle(5000); const cz = p.w.document.cookie, gec = p.w.__dipbuNext; p.w.close();
    const q = sayfa("https://www.magaza.com.tr/urun-1", "<main></main>", w => { cz.split("; ").forEach(c => { w.document.cookie = c + ";domain=magaza.com.tr;path=/"; }); });
    q.w.DIPBU_DRV(cfg); await bekle(300);
    bak("alt alanlar arasında adım taşınır", gec === "https://www.magaza.com.tr/urun-1" && q.w.__dipbuState && q.w.__dipbuState.step === "add", gec + " " + (q.w.__dipbuState || {}).step);
    bak("taşınan çerezde kişisel bilgi yok", !/bahad|ornek\.com|5321234567|park vega/i.test(decodeURIComponent(cz)), cz.slice(0, 200)); q.w.close();
  })());
  // 1g) Fitmoda'nın gerçek misafir formu: yalnızca e-posta ve "Giriş Yap" bağlantısı; üyelik duvarı sayılmaz, hiçbir düğmeye basılmaz
  is.push((async () => {
    const p = sayfa("https://magaza.test/cart", '<main><a id="so">Sepeti Onayla</a><div role="dialog"><div id="u"><label>Şifre<input type="password" name="pw"></label></div><button type="button" id="m">Üye Olmadan Devam Et</button><h3>Zaten bir hesabın var mı ? <a id="gy">Giriş Yap</a></h3><form id="f"><label>E-posta Adresi<input name="EmailOrPhone" type="email"></label><input type="submit" id="g" value="Siparişe Devam Et" hidden></form><div id="modal-otp" hidden><input name="otpcode" hidden></div></div></main>',
      w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document; let n = 0;
    d.getElementById("m").addEventListener("click", () => { d.getElementById("m").remove(); d.getElementById("u").remove(); d.getElementById("g").hidden = false; });
    ["g", "gy", "so"].forEach(k => d.getElementById(k).addEventListener("click", e => { e.preventDefault(); n++; }));
    p.w.DIPBU_DRV({ run: "rk2", store: "fitmoda", kod: 1, basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(12000);
    const g = (p.w.__dipbuLog || []).join("|");
    bak("Fitmoda: yalnız e-postalı misafir formunda durulur, üyelik istiyor denmez", n === 0 && !d.getElementById("m") && d.querySelector("[name=EmailOrPhone]").value === ADR.eposta && /durdu: manual/.test(g) && !/durdu: login/.test(g), n + " " + g.slice(0, 400)); p.w.close();
  })());
  // 1f) Fitmoda: misafir formu dolar, kod gönderebilen "Siparişe Devam Et"e basılmaz, kullanıcıya bırakılır
  is.push((async () => {
    const p = sayfa("https://magaza.test/cart", '<main><div role="dialog"><form id="u"><label>E-posta<input name="uyeposta" type="email"></label><label>Şifre<input type="password" name="pw"></label><button type="button" id="gy">Giriş Yap</button></form><div id="modal-otp" hidden><input name="otpcode" hidden></div><button type="button" id="m">Üye Olmadan Devam Et</button><form id="f" hidden><label>Ad<input name="firstName" hidden></label><label>E-posta<input name="email" type="email" hidden></label><button type="button" id="g" hidden>Siparişe Devam Et</button></form></div></main>',
      w => Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, configurable: true })), d = p.w.document; let n = 0;
    d.getElementById("m").addEventListener("click", () => { d.getElementById("m").remove(); d.getElementById("u").remove(); d.querySelectorAll("#f,#f *").forEach(x => { x.hidden = false; }); }); let gy = 0; d.getElementById("gy").addEventListener("click", () => gy++); d.getElementById("g").addEventListener("click", () => n++);
    p.w.DIPBU_DRV({ run: "rk", store: "fitmoda", kod: 1, basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(12000);
    bak("Fitmoda: misafir formu dolar, kod gönderen düğmeye basılmaz", n === 0 && gy === 0 && d.querySelector("[name=email]").value === ADR.eposta && d.querySelector("[name=firstName]").value === ADR.ad && /basilmadi/.test((p.w.__dipbuLog || []).join("|")), n + " " + (p.w.__dipbuLog || []).join("|").slice(0, 400)); p.w.close();
  })());
  // 2) Kart ekranı: kart kutularına dokunulmaz, "pay" denir
  is.push((async () => {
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
  })());
  // 3) Kart kutusu ad/soyad kutularıyla aynı formda: adres yazılır, kart kutusu boş kalır
  is.push((async () => {
    const f = '<form><label>Ad<input name="firstName"></label><label>Soyad<input name="lastName"></label>' +
      '<label>Kart üzerindeki isim<input name="cardHolderName"></label><label>Kart No<input name="kartNo"></label></form>';
    const p = sayfa("https://magaza.test/odeme/adres", f);
    p.w.DIPBU_DRV({ run: "r3", store: "x", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(4000);
    const d = p.w.document;
    bak("karışık form: ad yazıldı", d.querySelector('[name=firstName]').value === "Bahadır", d.querySelector('[name=firstName]').value);
    bak("karışık form: kart kutuları boş", d.querySelector('[name=cardHolderName]').value === "" && d.querySelector('[name=kartNo]').value === "");
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(800); p.w.close();
  })());
  // 4) Yalnızca sepet: sepet sayfasında ödemeye geçilmez
  is.push((async () => {
    const p = sayfa("https://magaza.test/sepet", '<div class="cart-item"><a href="/urun-1">Ürün</a></div><button id="og">Ödemeye geç</button>', w => {
      w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run: "r4", step: "pay", it: [{ u: "/urun-1", sz: "", st: "var" }], bas: {}, log: [] }));
    });
    let basildi = 0; p.w.document.getElementById("og").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r4", store: "x", cart: "/sepet", sadeceSepet: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: null });
    await bekle(3000); for (let t = 0; t < 40 && !p.msj.includes("cart"); t++) await bekle(250);   // yavaş makinede 3 sn yetmeyebilir
    bak("yalnızca sepet: 'cart' iletildi", p.msj.includes("cart"), p.msj.join(","));
    bak("yalnızca sepet: ödemeye geç düğmesine basılmadı", basildi === 0);
    p.w.close();
  })());
  // 5) Eski uygulama sürümü (CFG.kod yok): Taç ve Linens'te kod ekranındaki düğmeye basılmaz; başka mağazada basılır (karşılaştırma)
  for (const [store, beklenen] of [["tac", 0], ["linens", 0], ["x", 1]]) is.push((async () => {
    const f = '<form><label>E-posta<input name="email" type="email"></label><label>Telefon<input name="phone" type="tel"></label><button id="dv" type="button">Devam</button></form>';
    const p = sayfa("https://magaza.test/uyelik/misafir", f);
    let basildi = 0; p.w.document.getElementById("dv").addEventListener("click", () => basildi++);
    p.w.DIPBU_DRV({ run: "r5" + store, store, cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
    await bekle(5000);
    bak("eski sürüm, " + store + ": kod düğmesine " + (beklenen ? "basıldı" : "basılmadı"), beklenen ? basildi > 0 : basildi === 0, "basıldı: " + basildi + " · " + p.msj.join(","));
    bak("eski sürüm, " + store + ": sürücünün tıklaması dur işareti koymadı", !p.w.sessionStorage.getItem("dipbuStop") && !p.w.__dipbuStop);
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(800); p.w.close();
  })());
  // Aşağıdakiler gerçek mağaza denemelerinden çıkan durumlar. jsdom innerText vermez: metin olarak textContent kullanılır
  const yazi = w => { Object.defineProperty(w.HTMLElement.prototype, "innerText", { configurable: true, get() { return this.textContent; }, set(v) { this.textContent = v; } }); };
  const say = (p, sec) => { const o = { n: 0 }; p.w.document.querySelectorAll(sec).forEach(e => e.addEventListener("click", () => o.n++)); return o; };
  const son = async p => { p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(800); p.w.close(); };
  const kayit = p => ((p.w.__dipbuState || {}).log || []).join(" ; ");
  const odeme = (html, cfg, onc) => { const p = sayfa("https://magaza.test/odeme/adres", html, w => { yazi(w); if (onc) onc(w); }); p.basla = () => p.w.DIPBU_DRV(Object.assign({ run: "o" + Math.random(), store: "x", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }, cfg || {})); return p; };
  const sepette = (satir, sz, ek, magaza) => { const run = "s" + Math.random(), p = sayfa("https://magaza.test/sepet", '<main><div class="satir"><a href="/kot-pantolon-1">Kot pantolon</a> <span>' + satir + '</span></div><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/e">e</a><button id="og">Ödemeye geç</button>' + (ek || "") + '</main>', w => { yazi(w); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); }); p.og = say(p, "#og"); p.w.DIPBU_DRV({ run, store: magaza || "x", cart: "/sepet", items: [{ u: "https://magaza.test/kot-pantolon-1", sz, n: "Kot pantolon" }], addr: ADR }); return p; };
  // Yatak ölçüsü (Linens, Taç; 23 Aralık): "King size" listemizin adıdır. Mağaza "King" yazıyorsa seçilir, yalnız ölçü yazıyorsa ve birden çoksa kullanıcı seçer, tekse eklenir
  for (const [bd, iste, sec1, ekle, son1] of [["Çift Kişilik,Tek Kişilik,King", "King size", "King", 1, ""], ["King,Super King", "Süper king", "Super King", 1, ""], ["Super King,Queen", "King size", "", 0, "sec"], ["240X260,260X270,160X200", "King size", "", 0, "sec"], ["Tek Kişilik,Queen", "Çift kişilik", "", 0, "sec"], ["160X200", "Çift kişilik", "", 1, ""]]) is.push((async () => {
    const l = bd.split(","), p = sayfa("https://magaza.test/urun-1", '<main><h1>Çarşaf</h1><div class="size-options">Ebat' + l.map(b => "<button type=button>" + b + "</button>").join("") + '</div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main><script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: { variants: l.map(b => ({ specs: [{ specName: "Ebat", specValueName: b }] })) } } } }) + "</script>", yazi), d = p.w.document, sec = [], run = "rq" + bd; let n = 0;
    d.querySelectorAll(".size-options button").forEach(b => b.addEventListener("click", () => sec.push(b.textContent))); d.getElementById("e").addEventListener("click", () => { n++; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    const cfg = { run, store: "linens", dvm: 1, cart: "/sepetim", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: iste, n: "Çarşaf" }], addr: ADR }; p.w.DIPBU_DRV(cfg); await bekle(7000);
    bak("yatak ölçüsü: " + iste + " / [" + bd + "]", sec.join() === sec1 && n === ekle && p.msj.includes("sec") === !!son1 && p.msj.join().includes("olcu,sec") === !!son1, sec.join() + " " + n + " " + p.msj.join() + " " + kayit(p).slice(0, 300));
    if (son1) { p.w.DIPBU_DRV(Object.assign({ devam: 1 }, cfg)); await bekle(4000); bak("yatak ölçüsü: dokunmadan Devam et'e basılırsa hazır seçili ölçü eklenmez / [" + bd + "]", n === 0 && /Ölçüye dokunup seç/.test(d.body.textContent), n + " " + kayit(p).slice(0, 300)); p.w.sessionStorage.setItem("dipbuDok", "1"); p.w.DIPBU_DRV(Object.assign({ devam: 2 }, cfg)); await bekle(6000); bak("yatak ölçüsü: kullanıcı seçince eklenir / [" + bd + "]", n === 1 && sec.length === 0, n + " " + kayit(p).slice(0, 300)); }
    await son(p);
  })());
  // Kart adımında tutar farkı: ölçü seçilince mağazanın tutarı Dipbu'dakinden ayrılabilir
  for (const [ad, tutar, dm, ind, elle, bekl] of [["fark yazılır", 6290, 4990, 0, 1, /Mağaza tutarı 6\.290 TL, Dipbu'da 4\.990 TL/], ["aynıysa yazılmaz", 4990, 4990, 0, 1, null], ["beklenen indirim", 2500, 3000, 500, 0, /sepette 500 TL indirim yaptı/], ["tutar okunamadı, ölçüyü kullanıcı seçti", 0, 4990, 0, 1, /tutarı kontrol et/], ["eski uygulama tutar vermez", 6290, 0, 0, 1, /tutarı kontrol et/], ["ölçü seçilmedi, tutar yok", 0, 4990, 0, 0, null], ["tek ölçülü ürün", 0, 0, 0, 2, null]]) is.push((async () => {
    const run = "rt" + ad, p = sayfa("https://magaza.test/odeme", '<form><label>Kart Numarası<input name="card_number" autocomplete="cc-number"></label></form>', w => { yazi(w); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "pay", tutar: tutar || null, it: [{ st: "var", err: "", nav: 1, elle }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); });
    p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", dm, ind, items: [{ u: "https://magaza.test/urun-1", sz: "King size" }], addr: ADR }); await bekle(4000);
    const y = (p.w.document.getElementById("dipbu-serit-t") || { textContent: "" }).textContent;
    bak("kart adımında tutar: " + ad, p.msj.includes("pay") && (bekl ? bekl.test(y) : !/tutar|indirim/i.test(y)), p.msj.join() + " " + y); await son(p);
  })());
  // 7) Sepetteki beden istenenden farklıysa ödemeye geçilmez (GAP: 30X32 istenip 28X30 girmişti); aynıysa geçilir
  for (const [satir, sz, gecer] of [["Beden: 28X30", "30X32", 0], ["Beden: 30X32", "30X32", 1], ["Beden: 3-4 Yaş", "3-4Y", 1], ["Beden: 6-12 Ay", "6-12M", 1], ["Beden: S REG", "S", 0], ["Beden: 4-5 Yaş", "3-4Y", 0], ["Beden: 2XL", "XXL", 1], ["Beden: XL", "XXL", 0], ["Beden: 3XL", "XXL", 0], ["Ebat: 50X85", "50x85 cm", 1], ["Ebat: 50 x 85 cm", "50X85", 1], ["Ebat: 50*85 CM", "50x85 cm", 1], ["Ebat: 70X140", "50x85 cm", 0], ["Ebat: 85X50", "50x85 cm", 0], ["Ebat: 50X850", "50x85 cm", 0], ["Ebat: 150X85", "50x85 cm", 0], ["Ebat: 50 x 85 x 3", "50x85 cm", 0], ["Ebat: 50X85X3", "50x85 cm", 0], ["Ebat: Çift Kişilik", "Çift kişilik", 1], ["Ebat: Tek Kişilik", "Çift kişilik", -1], ["Ebat: Çift Kişilik XL", "Çift kişilik", -1], ["Ebat: King", "King size", 1], ["Ebat: King Size", "King size", 1], ["Ebat: Super King", "King size", -1], ["Ebat: Super King", "Süper king", 1]]) is.push((async () => {
    const p = sepette(satir, sz); for (let t = 0; t < 24 && !p.og.n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("sepet bedeni " + satir + " / istenen " + sz + ": ödemeye " + (gecer > 0 ? "geçildi" : "geçilmedi"), gecer > 0 ? p.og.n > 0 : p.og.n === 0 && (gecer < 0 ? /okunamadi/.test(kayit(p)) : p.msj.includes("stuck")), "basıldı: " + p.og.n + " · " + kayit(p));
    await son(p);
  })());
  // 7a) Mağaza sepetindeki gerçek tutar (Hatemoğlu: Dipbu 7.984, mağazanın sepeti 5.738): özet satırları birbirini doğrularsa bildirilir, yoksa boş kalır
  // FLO'nun gerçek sepet kutuları (29 Aralık): ürün kartı, mobil özet ve genel özet aynı sayfada
  const floOz = (urun, ind, kargo, top, top2, ek) => { const g = (c, l) => l.filter(x => x[1]).map(([a, b]) => '<div class="' + c + '__review"><div class="' + c + '__label">' + a + '</div><div class="' + c + "__price" + (/^Kargo/.test(a) ? "--cargo" : "") + '">' + b + "</div></div>").join(""), l = [["Ürünler", urun], ["İndirim<div><div>1.250 TL Üzeri %25 İndirim</div></div>", ind], ["Kargo", kargo], [ek, ek ? "10,00 TL" : ""]];
    return '<div class="merchant-product-card__inc-dec-wrapper"><span class="inc-dec--buttons"><i></i><span class="item-units">1</span><i></i></span></div><div class="merchant-product-card__price-wrapper">' + urun + '</div><div class="mobile-summary-container ">' + g("mobile-summary-container", l) + '<p>Toplam</p><span class="mobile-summary-container-total__text">' + top + '</span></div><div class="cart-summary-container"><div class="cart-summary-container__body">' + g("cart-summary-container", l) + '</div><div class="cart-summary-container__footer">Toplam <span class="generic-total">' + (top2 || top) + "</span></div></div>"; };
  const adet = '<input name="qty" value="1">', oz = (...l) => l.map(([a, b]) => "<div><span>" + a + "</span><span>" + b + "</span></div>").join("");
  for (const [ad, ozet, beklenen, sz, yok, magaza] of [
    ["ara toplam, indirim, bedava kargo", oz(["Ara Toplam", "7.984,00 TL"], ["Sepette indirim", "-2.246,00 TL"], ["Kargo", "Ücretsiz"], ["Genel Toplam", "5.738,00 TL"]), 5738],
    ["kargo toplamdan ayrılır", oz(["Ara Toplam", "₺1.000,00"], ["Kargo Ücreti", "₺79,99"], ["Toplam", "₺1.079,99"]), 1000],
    ["ara toplam indirimli yazılmışsa", oz(["Sepet Tutarı", "900 TL"], ["Kampanya indirimi", "100 TL"], ["Toplam", "900 TL"]), 900],
    ["tek ürün, fiyatı toplamla aynı", '<p><del>7.984,00 TL</del> <b>5.738,00 TL</b></p>' + oz(["Toplam", "5.738,00 TL"]), 5738],
    ["üstü çizili fiyat doğrulama sayılmaz", '<p><del>5.738,00 TL</del></p>' + oz(["Toplam", "5.738,00 TL"]), null],
    ["Puma: Sipariş toplamı", oz(["Ara Toplam", "1.900,00 TL"], ["Sipariş Toplamı", "1.900,00 TL"]), 1900],
    ["Hatemoğlu: iki toplam satırı, kargo tutarsız", "<div>" + oz(["Ürünlerin Toplamı", "34.190,00 TL"]) + "<p>Kargo</p>" + oz(["Toplam İndirim", "\n" + " ".repeat(70) + "-23.711,00 TL\n"], ["Genel Toplam", "10.479,00 TL"], ["Toplam", "10.479,00 TL"]) + "</div>", 10479],
    ["Sporthink: toplamın yanında indirim kodu yazısı", "<p><span>5.999,00 TL</span> <b>3.399,99 TL</b></p><div>" + oz(["Toplam", "3.399,99 TL"]) + "<p>İndirim kodu gir</p></div>", 3399.99],
    ["Saat&Saat: gizli adet kutusu", '<div class="qty"><input type="hidden" name="cart[1][qty]" value="1">1</div>' + oz(["Ara Toplam", "5.210,00 TL"], ["İndirim (Sana Özel 250 TL İndirim)", "-250,00 TL"], ["GENEL TOPLAM", "4.960,00 TL"]), 4960, "", 1],
    ["Hotiç: adı olmayan adet kutusu", '<div><div><input type="text" value="1"></div><div><label>Adet</label></div></div>' + oz(["Ara Toplam", "7.199,00 TL"], ["Toplam", "7.199,00 TL"]), 7199, "", 1],
    ["adet kutusu 2 yazıyor", '<div><div><input type="text" value="2"></div><div><label>Adet</label></div></div>' + oz(["Ara Toplam", "7.199,00 TL"], ["Toplam", "7.199,00 TL"]), null, "", 1],
    ["Hatemoğlu: ürün satırındaki kampanya ayrıca yazar, toplam indirim yeter", oz(["Kampanya İndirimi", "-250,00 TL"]) + "<hr>" + oz(["Öneri ürün indirimi", "6.000,00 TL"], ["Ürünlerin Toplamı", "29.900,00 TL"], ["Toplam İndirim", "-20.170,00 TL"], ["Genel Toplam", "9.730,00 TL"]), 9730],
    ["Slazenger: toplam ödeme düğmesinde, kazanç satırı indirim", '<p>Ücretsiz kargo için <strong>1.500,10 TL</strong> daha ürün ekleyin.</p>' + oz(["Ürün Toplamı", "2.599,90 TL"], ["Kazancınız:", "-1.800,00 TL"], ["Teslimat Ücreti", "99,90 TL"]) + '<a id="cart-checkout-btn"><span>899,80 TL -&nbsp;</span>Satın Al</a>', 799.9, "", 0, "slazenger"],
    ["Linens: genel toplam satırı yok, adet iki düğme arasında", '<div><div><button></button><span>1</span><button></button></div><p><span>2.241,00 TL</span></p><p><span>2.749,00 TL</span> <span>Kazanç →</span></p></div>' + oz(["Ara Toplam", "4.990,00 TL"], ["Kargo", "Ücretsiz"], ["Fırsat İndirimi", "-2.500,00 TL"], ["Tüm İndirimlere Ek %10 Az Öde!", "-249,00 TL"]), 2241, "", 1, "linens"],
    ["FLO: iki özet, indirim ve kargo", floOz("1.899,99 TL", "-&nbsp;475,00 TL", "79,99 TL", "1.504,98 TL"), 1424.99, "", 1, "flo"],
    ["FLO: indirim yok", floOz("1.349,99 TL", "", "79,99 TL", "1.429,98 TL"), 1349.99, "", 1, "flo"],
    ["FLO: kargo ücretsiz", floOz("2.899,99 TL", "-&nbsp;475,00 TL", "Ücretsiz", "2.424,99 TL"), 2424.99, "", 1, "flo"],
    ["FLO: kargonun ücretsiz olduğu yazıyor, toplam tutmuyor", floOz("2.899,99 TL", "", "Ücretsiz", "2.979,98 TL"), null, "", 1, "flo"],
    ["FLO: indirim okunup toplamla tutmuyor", floOz("1.899,99 TL", "-&nbsp;400,00 TL", "79,99 TL", "1.504,98 TL"), null, "", 1, "flo"],
    ["FLO: iki özet farklı", floOz("1.899,99 TL", "-&nbsp;475,00 TL", "79,99 TL", "1.504,98 TL", "1.604,98 TL"), null, "", 1, "flo"],
    ["FLO: tanınmayan satır", floOz("1.899,99 TL", "-&nbsp;475,00 TL", "79,99 TL", "1.504,98 TL", "", "Hediye paketi"), null, "", 1, "flo"],
    ["Linens: satırlar tutmuyor", '<div><div><button></button><span>1</span><button></button></div><p><span>2.241,00 TL</span></p><p><span>2.749,00 TL</span> <span>Kazanç →</span></p></div>' + oz(["Ara Toplam", "4.990,00 TL"], ["Kargo", "Ücretsiz"], ["Fırsat İndirimi", "-2.500,00 TL"], ["Tüm İndirimlere Ek %10 Az Öde!", "-149,00 TL"]), null, "", 1, "linens"],
    ["Linens: toplam var, bir indirimin adı tanınmıyor", oz(["Ara Toplam", "4.990,00 TL"], ["Kargo", "Ücretsiz"], ["Tüm İndirimlere Ek %10", "-249,50 TL"], ["Sepette %50", "2.495,00 TL"], ["Toplam", "2.245,50 TL"]), 2245.5, "", 0, "linens"],
    ["Taç: toplam var, indirimin adı tanınmıyor", oz(["Ara Toplam", "3.759,00 TL"], ["Kargo", "Ücretsiz"], ["Sepette %25", "939,75 TL"], ["Toplam", "2.819,25 TL"]), 2819.25, "", 0, "tac"],
    ["Taç: satırlar yine tutmuyor", oz(["Ara Toplam", "3.759,00 TL"], ["Kargo", "Ücretsiz"], ["Sepette %25", "900,00 TL"], ["Toplam", "2.819,25 TL"]), null, "", 0, "tac"],
    ["satırlar tutmuyor", oz(["Ara Toplam", "7.984,00 TL"], ["Genel Toplam", "5.738,00 TL"]), null],
    ["iki ayrı toplam yazıyor", oz(["Ara Toplam", "900 TL"], ["Toplam", "900 TL"], ["Genel Toplam", "950 TL"]), null],
    ["adet yalnız başlıkta yazıyor", "<h1>Sepetim (1)</h1>" + oz(["Ara Toplam", "900 TL"], ["Toplam", "900 TL"]), 900, "", 1],
    ["başlıktaki adet tutmuyor", "<h1>Sepetim (2)</h1>" + oz(["Ara Toplam", "900 TL"], ["Toplam", "900 TL"]), null, "", 1],
    ["beden okunamadı", oz(["Ara Toplam", "900 TL"], ["Toplam", "900 TL"]), null, "38"]]) is.push((async () => {
    const p = sepette((yok ? "Kot" : "1 adet") + "</span>" + (yok ? "" : adet) + "<span>", sz || "", ozet, magaza); await bekle(6000);
    const r = p.msj.filter(m => m.startsWith("res:")).map(m => JSON.parse(m.slice(4))).pop() || {};
    bak("mağaza tutarı: " + ad, (r.total == null ? null : r.total) === beklenen && (sz || p.og.n > 0), JSON.stringify(r) + " " + kayit(p)); await son(p);
  })());
  is.push((async () => {
    const p = sepette("</span><span>", "", '<div><div><button></button><span>2</span><button></button></div><p><span>2.241,00 TL</span></p><p><span>2.749,00 TL</span> <span>Kazanç →</span></p></div>' + oz(["Ara Toplam", "4.990,00 TL"], ["Kargo", "Ücretsiz"], ["Fırsat İndirimi", "-2.500,00 TL"], ["Tüm İndirimlere Ek %10 Az Öde!", "-249,00 TL"]), "linens"); for (let t = 0; t < 24 && !p.og.n && !p.msj.includes("manual"); t++) await bekle(500);
    bak("Linens: iki düğme arasında 2 yazıyorsa ödemeye geçilmez", p.og.n === 0 && /adet tutmadi/.test(kayit(p)), kayit(p)); await son(p);
  })());
  for (const kutu of [["2"], ["1", "1"]]) is.push((async () => {      // iki kutu: ürün sayımızla tutmaz, okunmamış sayılır; tutar yazılmaz
    const p = sepette("</span><span>", "", kutu.map(x => '<div class="merchant-product-card__inc-dec-wrapper"><i></i><span class="item-units">' + x + "</span><i></i></div>").join("") + "<p><span>1.349,99 TL</span></p>" + oz(["Kargo", "79,99 TL"], ["Toplam", "1.429,98 TL"]), "flo"); for (let t = 0; t < 24 && !p.og.n && !p.msj.includes("manual"); t++) await bekle(500);
    bak("FLO: adet yazısı " + kutu.join(" ve "), (kutu.length > 1 ? /adet okunamadi/ : /adet tutmadi/).test(kayit(p)) && (kutu.length > 1 || p.og.n === 0), kayit(p)); await son(p);
  })());
  // 7b) Sepette beden hiç yazmıyorsa ödemeye uygulama geçmez, kullanıcıya bırakılır; bedensiz üründe geçilir
  for (const [sz, gecer] of [["38", 0], ["", 1]]) is.push((async () => {
    const p = sepette("1 adet", sz); for (let t = 0; t < 24 && !p.og.n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("sepette beden yazmıyor / istenen '" + sz + "': ödemeye " + (gecer ? "geçildi" : "geçilmedi"), gecer ? p.og.n > 0 : p.og.n === 0 && p.msj.includes("cart"), "basıldı: " + p.og.n + " · " + p.msj.join(",") + " " + kayit(p));
    await son(p);
  })());
  /* Adres satırı (Bahadır'ın 22 Aralık JeansLab denemesi: mahalle, ilçe ve il iki kez yazılıp 200 karakter sınırında takılmıştı) */
  const ilceli = '<label>İlçe*<select name="ilce"><option value="1" selected>Keçiören</option></select></label><label>İl*<select name="il"><option value="1" selected>Ankara</option></select></label>', mahli = ilceli + '<label>Mahalle<select name="mahalle"><option value="1" selected>Yayla</option></select></label>';
  for (const [ad, adres, form, beklenen] of [
    ["tekrar eden mahalle, ilçe, il", "Yayla Mahallesi 15. Sok Bina No: 2 B Blok Daire: 32 Keçiören Ankara", ilceli, "Yayla, 15. Sok Bina No: 2 B Blok Daire: 32"],
    ["mahallesi ayrı alanda", "Yayla Mah. 15. Sok No 2 D 3, Keçiören / Ankara", mahli, "15. Sok No 2 D 3"],
    ["ilçe listesi select değilse", "15. Sok No 2 D 3 Ankara", '<label>İlçe*</label><div role="combobox">Keçiören</div>', "Yayla, 15. Sok No 2 D 3"],
    ["ayrı alanı olmayan mağaza", "15. Sok No 2 D 3 Keçiören Ankara", "", "Yayla, 15. Sok No 2 D 3, Keçiören / Ankara"],
    ["cadde adındaki il ellenmez", "Ankara Caddesi No 5 Daire 3", mahli, "Ankara Caddesi No 5 Daire 3"],
    ["mahalle adlı cadde ellenmez", "Yayla Caddesi No 5 Daire 3", mahli, "Yayla Caddesi No 5 Daire 3"],
    ["site adı ellenmez", "15. Sok No 2 Park Keçiören", mahli, "15. Sok No 2 Park Keçiören"]]) is.push((async () => {
    const p = odeme("<form>" + form + '<label>Adres<textarea name="acik"></textarea></label></form>', { addr: Object.assign({}, ADR, { adres }) }), kutu = () => p.w.document.querySelector("textarea").value; p.basla();
    // Yazılmasını bekler (yavaş makinede 2,5 sn yetmiyordu), sonra değişmediğine bakar
    for (let t = 0; t < 60 && kutu() !== beklenen; t++) await bekle(250); await bekle(500);
    const v = kutu(); bak("adres satırı: " + ad, v === beklenen, v); await son(p);
  })());
  // Sınırı aşan adres: bilinen sözcükler kısalır; yine sığmazsa kesilmez, kullanıcıya bırakılır. Eski hata kalmışsa doğrulama yeniden çalışır
  for (const [ad, adres, sinir, uygun, durur] of [
    ["kısaltınca sığar", "Uzunca Bir Sokak Adı Caddesi Papatya Apartmanı Gül Sitesi No 12 Daire 34", 70, /^Uzunca Bir Sok\. Adı Cad\. .*No 12 D\. 34$/, 0],
    ["sığmazsa kesilmez", "Çok Uzun Bir Yer Adının Yazıldığı Örnek Yol Üzeri İkinci Kapı Girişi No 12 Daire 34", 40, /No 12 D(aire|\.) 34$/, 1]]) is.push((async () => {
    const p = odeme("<form>" + mahli + '<div><label>Adres</label><textarea name="acik"></textarea><p id="h"></p></div></form><button id="k">Kaydet</button>', { addr: Object.assign({}, ADR, { adres }) }), d = p.w.document, x = d.querySelector("textarea"), b = say(p, "#k");
    x.addEventListener("focusout", () => { d.getElementById("h").textContent = x.value.length > sinir ? "En fazla " + sinir + " karakter girebilirsiniz." : ""; }); p.basla(); await bekle(5000);
    bak("adres sınırı: " + ad, uygun.test(x.value) && (durur ? b.n === 0 && p.msj.includes("manual") && /Adres kutusunu kısalt/.test(d.body.textContent) : b.n > 0 && !d.getElementById("h").textContent), x.value + " · " + b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Kullanıcının kısalttığı adresin üstüne "Devam et"te yazılmaz, yalnızca doğrulama yenilenir
  is.push((async () => {
    const p = odeme("<form>" + mahli + '<div><label>Adres</label><textarea name="acik">Kısa Sok No 1 D 2</textarea><p id="h">En fazla 200 karakter girebilirsiniz.</p></div></form><button id="k">Kaydet</button>'), d = p.w.document, x = d.querySelector("textarea"), b = say(p, "#k");
    x.addEventListener("focusout", () => { d.getElementById("h").textContent = x.value.length > 200 ? "En fazla 200 karakter girebilirsiniz." : ""; }); p.basla(); await bekle(4000);
    bak("adres sınırı: kullanıcının düzelttiği metin kalır, eski hata kalkar", x.value === "Kısa Sok No 1 D 2" && !d.getElementById("h").textContent && b.n > 0, x.value + " " + b.n + " " + kayit(p)); await son(p);
  })());
  // JeansLab: sınır kutuda yazmaz, hatası 200 der ama 100'den uzununu reddeder; MUI kutusunun gizli bir ikinci kutusu vardır.
  // Dipbu'daki adres uzun, kullanıcı mağazada kısaltmış: "Devam et" aynı uyarıda yeniden durmaz, kaydeder
  for (const [ad, kutu, durur] of [["uzun adres kaydedilmeden durur", "", 1], ["kısaltılınca Devam et sürer", "Kısa Sok No 1 D 2", 0]]) is.push((async () => {
    const p = odeme("<form>" + mahli + '<div><label>Adres</label><div><textarea name="streetAddress">' + kutu + '</textarea><textarea aria-hidden="true" readonly></textarea></div><p></p></div></form><button id="k">Kaydet</button>', { store: "jeanslab", addr: Object.assign({}, ADR, { adres: "Uzun yazılmış uydurma deneme yolu tarifi " .repeat(3) + "No 12" }) }), b = say(p, "#k");
    p.basla(); await bekle(4000);
    bak("adres sınırı: JeansLab, " + ad, durur ? b.n === 0 && /en çok 100 karakter/.test(p.w.document.body.textContent) : b.n > 0 && !/Adresin bu mağaza için uzun/.test(p.w.document.body.textContent), b.n + " " + kayit(p)); await son(p);
  })());
  // Mağazada kayıtlı eski adres aynı sokakla başlasa da kapı ya da daire numarası farklıysa bizim adres sayılmaz: yeni adres açılır
  for (const [ad, yazan, acar] of [["daire farklı", "Yayla, 1539. Cadde Park Vega No 6 D 4, Keçiören", 1], ["kapı farklı", "Yayla, 1539. Cadde Park Vega No 61, Keçiören", 1], ["aynı adres", "Yayla, 1539. Cadde Park Vega No 6 D: 12, Keçiören", 0], ["kısaltılmış aynı adres", "1539. Cadde Park Vega…", 0], ["kısaltılmış başka adres", "1539. Cadde Park Orman…", 1]]) is.push((async () => {
    const p = odeme('<p>' + yazan + '</p><button id="y">Yeni adres ekle</button><h2>Ödeme yöntemi</h2><form><input name="cardnumber"></form>', { addr: Object.assign({}, ADR, { adres: "1539. Cadde Park Vega No 6 D 12" }) }), y = say(p, "#y"); p.basla(); await bekle(7000);
    bak("kayıtlı adres: " + ad, acar ? y.n === 1 : y.n === 0 && /kart adimi/.test(kayit(p)), y.n + " " + kayit(p)); await son(p);
  })());
  // Hotiç: kart bölümü görünmeyen adres adımında yalnız eski adres kayıtlı ve seçili; "Ödeme adımına geç"e basılmadan yeni adres açılır
  for (const [ad, yazan, acar] of [["başka adres", "Deneme Sokak No 1 Daire 1", 1], ["aynı adres", "Yayla, 1539. Cadde Park Vega No 6", 0]]) is.push((async () => {
    const p = odeme('<label><input type="radio" name="address" checked>' + yazan + '</label> <button id="y">Yeni adres ekle</button> <button id="g">Ödeme adımına geç</button>'), y = say(p, "#y"), g = say(p, "#g"); p.basla(); for (let i = 0; i < 25 && !(acar ? p.msj.includes("manual") : g.n); i++) await bekle(1000);
    bak("adres adımı, kayıtlı " + ad, acar ? y.n > 0 && g.n === 0 && p.msj.includes("manual") : y.n === 0 && g.n > 0, y.n + "/" + g.n + " " + kayit(p)); await son(p);
  })());
  // Slazenger: tek sayfada kayıtlı eski adres, "yeni adres" düğmesi yok: ödemeye hazır denmez; "Devam et" ile sürer. Aynı adreste durulmaz
  for (const [ad, yazan, durur] of [["başka adres", "Deneme Sokak No 1 Daire 1", 1], ["aynı adres", "1539. Cadde Park Vega No 6", 0]]) is.push((async () => {
    const html = '<div><input type="radio" id="delivery-1" data-qa="delivery-address" checked><label for="delivery-1"><div>' + yazan + ' YAYLA MAH</div></label><span id="order-delivery-address-edit-btn-1" data-qa="delivery-address-edit">Düzenle</span></div><h2>Kart Bilgileri</h2><form><input name="cardnumber"></form>', run = "sl" + Math.random();
    const p = odeme(html, { run }); p.basla(); await bekle(7000); const k1 = kayit(p), dn = p.msj.includes("manual") && !/kart adimi/.test(k1);
    if (durur) { p.w.DIPBU_DRV({ run, devam: 1, store: "x", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(4000); }
    bak("tek sayfada kayıtlı " + ad, durur ? dn && /kart adimi/.test(kayit(p)) : /kart adimi/.test(k1) && !p.msj.includes("manual"), kayit(p)); await son(p);
  })());
  /* Hotiç (30 Aralık): bedensiz çanta ilk açılışta sepete girmedi, "sepetiniz boş" yazısı geç geldi, "Ürünlerin sepette" yazdı. Boş sepette ürün bir kez yeniden
     eklenir; yine boşsa "bos", sepet hiç okunamıyorsa "stuck". Bağlantı "son incelediklerin"de dursa da ürün sepette sayılmaz */
  for (const [ad, sade, once, yaz, son0, inc] of [["geç gelen boş sepet, yalnız sepet: ürün yeniden eklenir", 1, 0, 1, "yeniden"], ["geç gelen boş sepet, ödemeye: ürün yeniden eklenir", 0, 0, 1, "yeniden"], ["geç gelen boş sepet, incelenenlerde ürün: yeniden eklenir", 1, 0, 1, "yeniden", 1], ["ikinci kez boş kalan sepet", 1, 1, 1, "bos"], ["hiç okunamayan sepet", 1, 1, 0, "stuck"]]) is.push((async () => {
    const run = "hb" + Math.random(), p = sayfa("https://magaza.test/sepetim", "<header>" + "abcdefg".split("").map(x => `<a href="/${x}">${x}</a>`).join("") + "</header><main><h1>Sepetim</h1><p id=y></p></main>" + (inc ? '<section><h2>Son incelediklerin</h2><div><a href="/siyah-canta-03cah-p-1"><img src="a.jpg" alt=""></a></div></section>' : ""), w => { yazi(w); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", yenidenEkle: once, it: [{ st: "ok?", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); });
    if (yaz) setTimeout(() => { p.w.document.getElementById("y").textContent = "Sepetiniz boş"; }, 10500);
    p.w.DIPBU_DRV({ run, store: "hotic", cart: "/sepetim", hold: 1, sadeceSepet: sade, items: [{ u: "https://magaza.test/siyah-canta-03cah-p-1", sz: "", n: "Kadın Siyah Omuz Çantası" }], addr: sade ? null : ADR });
    for (let t = 0; t < 80 && !p.w.__dipbuEnd; t++) await bekle(500);
    bak("Hotiç: " + ad, !p.msj.includes("cart") && !p.msj.includes("pay") && (son0 === "yeniden" ? p.w.__dipbuNext === "https://magaza.test/siyah-canta-03cah-p-1" : p.msj.includes(son0) && !p.w.__dipbuNext), p.msj.join(",").slice(0, 300) + " → " + p.w.__dipbuNext + " " + kayit(p)); await son(p);
  })());
  // Linens alez (30 Aralık): ölçüsü kullanıcıya kalan ürün eklenemeyince boş sepette bırakılmaz, ürünün sayfası açılır; tükenen üründe ve bir ürün eklendiyse sepette kalınır
  for (const [ad, it, bosluk, acilir] of [["ölçü seçilecek: ürün sayfası açılır", ["Bu ürünün birden çok ölçüsü var; ölçüsünü mağazada seç"], 1, "/urun-1"], ["önce tükenen, sonra ölçü seçilecek: seçilecek ürün açılır", ["Mağazada tükenmiş", "Bu bedenin birden çok boyu var; boyunu mağazada seç"], 1, "/urun-2"], ["tükenen: boş sepette kalır, nedeni yazar", ["Mağazada tükenmiş"], 1, ""], ["öbür ürün sepette: sepette kalır", ["Bu ürünün birden çok ölçüsü var; ölçüsünü mağazada seç", ""], 0, ""]]) is.push((async () => {
    const run = "ua" + Math.random(), p = sayfa("https://magaza.test/sepetim", "<main><h1>Sepetim</h1>" + (bosluk ? "<p>Sepetiniz boş</p>" : '<div><a href="/urun-2">Yastık</a><button>Sil</button><p>100,00 TL</p></div>') + "</main>", w => { yazi(w); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: it.length, step: "cart", it: it.map(e => ({ st: e ? "err" : "ok", err: e, nav: 1 })), cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); });
    p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", hold: 1, sadeceSepet: 1, items: it.map((e, i) => ({ u: "https://magaza.test/urun-" + (i + 1), sz: "", n: "Ürün " + (i + 1) })), addr: null });
    for (let t = 0; t < 80 && !p.w.__dipbuEnd; t++) await bekle(500);
    bak("eklenemeyen ürün, " + ad, (p.w.__dipbuNext || "").replace("https://magaza.test", "") === acilir && (acilir ? !p.msj.includes("bos") : p.msj.includes(bosluk ? "bos" : "stuck")), p.w.__dipbuNext + " " + p.msj.join(",").slice(0, 200) + kayit(p)); await son(p);
  })());
  is.push((async () => {
    const run = "ub" + Math.random(), p = sayfa("https://magaza.test/urun-1", '<main><h1>Alez</h1><button class="b">160x200</button><button class="b">180x200</button><button id="ek">Sepete Ekle</button></main>', w => { yazi(w); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "urunde", urunde: 0, it: [{ st: "err", err: "Bu ürünün birden çok ölçüsü var; ölçüsünü mağazada seç", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); });
    let bas = 0; p.w.document.querySelectorAll("button").forEach(b => b.addEventListener("click", () => bas++)); p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", sadeceSepet: 1, items: [{ u: "https://magaza.test/urun-1", sz: "Çift kişilik", n: "Alez" }], addr: null }); await bekle(3500);
    const y = (p.w.document.getElementById("dipbu-serit") || {}).textContent || ""; bak("eklenemeyen ürünün sayfasında: ne yapılacağı yazar, hiçbir düğmeye basılmaz", bas === 0 && p.msj.includes("stuck") && /birden çok ölçüsü var\./.test(y) && /Buradan seçip sepete ekle/.test(y), bas + " " + p.msj.join(",") + " " + y); await son(p);
  })());
  // Mağazanın sunucu hatası (Kütahya Porselen 522): beklenmez, ürün eklenemedi denmez, nedeni yazılır. Hata yazmayan sayfa ve ürün sayfası hata sayılmaz
  for (const [ad, bas, ic, hata] of [["Cloudflare 522", "magaza.test | 522: Connection timed out", "<h1>Connection timed out Error code 522</h1><p>Visit cloudflare.com for more information.</p>", 1], ["503", "503 Service Unavailable", "<h1>Service Unavailable</h1>", 1], ["olağan boş sepet", "Sepetim", "<h1>Sepetim</h1><p>Sepetiniz boş</p><p>Error 404 değil, 500 TL üzeri kargo bedava</p>", 0]]) is.push((async () => {
    const run = "he" + Math.random(), p = sayfa("https://magaza.test/sepetim", "<main>" + ic + "</main>", w => { yazi(w); w.document.title = bas; });
    p.w.DIPBU_DRV({ run, store: "x", cart: "/sepetim", hold: 1, sadeceSepet: 1, items: [{ u: "https://magaza.test/urun-1", sz: "", n: "Tabak" }], addr: null });
    for (let t = 0; t < 60 && !p.w.__dipbuEnd; t++) await bekle(250); const y = (p.w.document.getElementById("dipbu-serit") || {}).textContent || "";
    bak("mağaza hata sayfası: " + ad, hata ? /Mağazanın sayfası açılmadı\. Kapatıp yeniden dene/.test(y) && p.msj.includes("stuck") && !p.w.__dipbuNext : p.w.__dipbuNext === "https://magaza.test/urun-1" && !p.msj.includes("stuck"), y + " " + p.msj.join(",") + kayit(p)); await son(p);
  })());
  // Saat&Saat, iki ürün: her satırda "Ara Toplam" yazar; genel ara toplam satırların toplamıdır
  for (const [ad, gen, beklenen] of [["tutuyor", "5.210,00 TL", 4960], ["tutmuyor", "5.300,00 TL", null]]) is.push((async () => {
    const run = "ss" + Math.random(), p = sayfa("https://magaza.test/sepet", '<main><a href="/kol-saati-1">Kol saati bir</a>' + oz(["Ara Toplam:", "2.498,00 TL"]) + '<a href="/kol-saati-2">Kol saati iki</a>' + oz(["Ara Toplam:", "2.712,00 TL"]) + '<h1>Sepetim (2)</h1><a href="/c">c</a><a href="/d">d</a><a href="/e">e</a><a href="/f">f</a>' + oz(["Ara Toplam", gen], ["İndirim", "-250,00 TL"], ["GENEL TOPLAM", "4.960,00 TL"]) + "</main>", w => { yazi(w); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 2, step: "cart", it: [{ st: "ok", err: "", nav: 1 }, { st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); });
    p.w.DIPBU_DRV({ run, store: "x", cart: "/sepet", sadeceSepet: 1, items: [{ u: "https://magaza.test/kol-saati-1", sz: "" }, { u: "https://magaza.test/kol-saati-2", sz: "" }], addr: ADR }); await bekle(6000);
    const r = p.msj.filter(m => m.startsWith("res:")).map(m => JSON.parse(m.slice(4))).pop() || {}; bak("iki ürünlü ara toplam " + ad, (r.total == null ? null : r.total) === beklenen, JSON.stringify(r) + kayit(p)); await son(p);
  })());
  // Ayakkabı Dünyası: kargo ve adres penceresi aynı anda açık; adres penceresinin "Kaydet"ine basılır
  is.push((async () => {
    const p = odeme('<div class="modal show" id="shipmentsModal"><label><input type="radio" name="shipping" value="1" checked>Standart kargo</label></div><div class="modal show" id="addAddressModal"><label>Adres<input name="address1"></label><a id="k" role="button">Kaydet</a></div>'), k = say(p, "#k"); p.basla(); await bekle(6000);
    bak("iki pencere açık: adresin Kaydet'ine basılır", k.n > 0, kayit(p)); await son(p);
  })());
  // M&S: aynı adres ikinci kez kaydolmuyor, neden yazmıyor: adres başlığı değiştirilip bir kez daha denenir
  is.push((async () => {
    const p = odeme('<form><label>Adres başlığı<input name="title"></label><label>Adres<input name="line"></label><button type="button" id="k">Kaydet ve devam et</button></form>'), d = p.w.document, b = []; d.getElementById("k").addEventListener("click", () => b.push(d.querySelector("[name=title]").value)); p.basla(); await bekle(14000);
    bak("adres kaydolmuyor: başlık bir kez değişir", b[0] === "Ev" && b.some(x => /^Ev \d{4}$/.test(x)) && b.length <= 4, JSON.stringify(b) + kayit(p)); await son(p);
  })());
  // Hotiç: açık "Fırsat Listesine Katıl" penceresindeki kutuya e-posta yazılmaz; pencere yeni adres açılmasını da engellemez
  is.push((async () => {
    const p = odeme('<div class="pen"><h3>Süprizleri Kaçırma</h3><p>Fırsat Listesine Katıl</p><input type="email" name="mail"><button>Katıl</button></div><p>Deneme Sokak No 1 Daire 1</p> <button id="y">Yeni adres ekle</button> <button id="g">Ödeme adımına geç</button>'), y = say(p, "#y"), g = say(p, "#g"); p.basla();
    for (let i = 0; i < 25 && !p.msj.includes("manual"); i++) await bekle(1000);
    bak("fırsat penceresi: e-posta yazılmaz, yeni adres açılır", !p.w.document.querySelector("[name=mail]").value && y.n > 0 && g.n === 0, y.n + "/" + g.n + " " + kayit(p)); await son(p);
  })());
  // Dagi (Shopify, tek sayfa): "maksimum 255 karakter" hatası varken kart ekranına ulaşıldı denmez
  is.push((async () => {
    const p = odeme('<form><div><label>Adres<input name="address1"></label><p id="h"></p></div></form><h2>Ödeme</h2><form><input name="cardnumber"></form>', { addr: Object.assign({}, ADR, { adres: "Uzun yazılmış uydurma deneme yolu tarifi ".repeat(7) + "No 12" }) }), d = p.w.document, x = d.querySelector("[name=address1]");
    x.addEventListener("focusout", () => { d.getElementById("h").textContent = x.value.length > 255 ? "İlk adres satırı çok uzun (maksimum 255 karakter olmalı)" : ""; }); p.basla(); await bekle(6000);
    bak("adres sınırı: maksimum 255 yazan mağaza", /en çok 255 karakter/.test(d.body.textContent) && !/kart adimi/.test(kayit(p)), kayit(p)); await son(p);
  })());
  // 8) Mağaza telefonu kayıtlı üyeye ait sayarsa beklenmeden bırakılır
  is.push((async () => {
    const p = odeme('<form><label>Ad<input name="firstName"></label></form><p>Aynı telefon numarasına sahip aktif kullanıcı mevcut!</p>'); p.basla(); for (let i = 0; i < 20 && !p.msj.includes("manual"); i++) await bekle(500);   // yavaş makinede 2 sn yetmiyordu: sonucun kendisi beklenir
    bak("kayıtlı telefon: kullanıcıya bırakıldı", p.msj.includes("manual") && /bu mağazada kayıtlı/.test(p.w.document.body.textContent), p.msj.join(",")); await son(p);
  })());
  // 8b) Aynı bilgi mağazanın servisinden geldiyse (dipbuUye) sayfada yazmasa da nedeni söylenir
  is.push((async () => {
    const p = odeme('<form><label>Ad<input name="firstName"></label><button type="button">Devam et</button></form>', {}, w => w.sessionStorage.setItem("dipbuUye", "1")), b = say(p, "button"); p.basla(); await bekle(6000);
    bak("servis 'kayıtlı' dedi: nedeni söylendi, düğmeye basılmadı", b.n === 0 && p.msj.includes("manual") && /bu mağazada kayıtlı/.test(p.w.document.body.textContent), p.msj.join(",")); await son(p);
  })());
  // 9) Telefona gönderilen kod penceresi açıldıysa hiçbir düğmeye basılmaz
  is.push((async () => {
    const p = odeme('<div>OTP Doğrulama. Lütfen cep telefonunuza gönderilen kodu doğrulayın. <input type="tel" name="k"><button>Onayla</button><button>Devam et</button></div>'), b = say(p, "button"); p.basla(); await bekle(3000);
    bak("kod penceresi: durdu, düğmeye basılmadı", b.n === 0 && p.msj.includes("manual"), b.n + " " + p.msj.join(",")); await son(p);
  })());
  // 10) Saat&Saat: adres yazılır, kod gönderen "Kaydet"e basılmaz; aynı form başka mağazada kaydedilir
  for (const [store, basar] of [["saatsaat", 0], ["x", 1]]) is.push((async () => {
    const p = odeme('<form><label>İsim<input name="firstname"></label><label>Soyisim<input name="lastname"></label><label>Adres<input name="street"></label><button type="button">Kaydet</button></form>', { store }), b = say(p, "button"); p.basla(); await bekle(5000);
    bak(store + ": Kaydet'e " + (basar ? "basıldı" : "basılmadı"), (basar ? b.n > 0 : b.n === 0 && p.msj.includes("manual")) && p.w.document.querySelector("[name=firstname]").value === ADR.ad, b.n + " " + p.msj.join(",")); await son(p);
  })());
  // Kullanıcı Kaydet'e basıp kodu girince (form kapanır) "Devam et" ödemeye kadar sürer; form hâlâ açıksa yine Kaydet'e basılmaz
  for (const [ad, kapandi] of [["kod girildi", 1], ["form hâlâ açık", 0]]) is.push((async () => {
    const run = "sk" + Math.random(), p = odeme('<form id="f"><label>İsim<input name="firstname"></label><label>Adres<input name="street"></label><button type="button" id="k">Kaydet</button></form>', { run, store: "saatsaat" }), d = p.w.document, k = say(p, "#k"); p.basla(); await bekle(5000);
    let n = 0; if (kapandi) { d.getElementById("f").outerHTML = "<p>" + ADR.adres + ' Keçiören Ankara</p><button id="g">Devam et</button>'; d.getElementById("g").addEventListener("click", () => { n++; d.body.innerHTML = '<h2>Ödeme</h2><form><input name="cardnumber"></form>'; }); }
    p.w.DIPBU_DRV({ run, devam: 1, store: "saatsaat", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(6000);
    bak("Saat&Saat, " + ad, k.n === 0 && (kapandi ? n === 1 && /kart adimi/.test(kayit(p)) : !/kart adimi/.test(kayit(p))), k.n + "/" + n + " " + kayit(p)); await son(p);
  })());
  // Gerçek sayfa düzeni (23 Aralık): e-posta ve fatura formu açık kalır; koddan sonra onların düğmesine basılmaz, kart açılınca durulur. Satış sözleşmesi kullanıcıya kalır
  for (const onay of [undefined, 0]) is.push((async () => {
    const run = "sd" + Math.random(), p = odeme('<form id="login"><label>E-posta<input type="email" name="email"></label><button type="button" id="b1">Devam Et</button></form><form id="shipping_address"><label>İsim<input name="firstname"></label><label>Adres<input name="street"></label><button type="button" id="k">Kaydet</button></form><form id="billing_address"><label>İsim<input name="firstname"></label><label>Adres<input name="street"></label><button type="button" id="b2">Kaydet</button></form><label><input type="checkbox" id="c1">Mesafeli satış sözleşmesini okudum, onaylıyorum</label><button type="button" id="so">Siparişi Tamamla</button><div id="kart"></div>', { run, store: "saatsaat", onay }), d = p.w.document, l = ["#b1", "#k", "#b2", "#so"].map(q => say(p, q)), ay = () => l.map(x => x.n).join("/"); p.basla(); await bekle(6000);
    const ilk = ay(), dur1 = /gelen kodu gir/.test(d.body.textContent); d.getElementById("shipping_address").innerHTML = "<p>" + ADR.adres + " Keçiören Ankara</p>";
    p.w.DIPBU_DRV({ run, devam: 1, store: "saatsaat", onay, cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(3000); d.getElementById("kart").innerHTML = '<input name="cardnumber">'; await bekle(4000);
    bak((onay === 0 ? "kutular kullanıcıda, " : "") + "Saat&Saat gerçek düzen: kod uyarısı, sonra kart; başka düğmeye ve sözleşmeye dokunulmaz", dur1 && ilk === "0/0/0/0" && ay() === "0/0/0/0" && !d.getElementById("c1").checked && /kart adimi/.test(kayit(p)), ilk + " " + ay() + " " + d.getElementById("c1").checked + " " + kayit(p)); await son(p);
  })());
  // Saat&Saat (23 Aralık): sayfa yavaş çizilirken ekran dışındaki tuzak şifre kutusu giriş duvarı sanılmaz
  for (const [ust, duvar] of [[-6000, 0], [100, 1]]) is.push((async () => {
    const p = odeme('<form id="login"><input type="password" id="pw"><label>Email<input type="email" name="login.email"></label></form>', { store: "saatsaat" }); p.w.document.getElementById("pw").getBoundingClientRect = () => ({ left: 0, top: ust, width: 100, height: 20, right: 100, bottom: ust + 20 }); p.basla(); await bekle(4000);
    bak("şifre kutusu " + (duvar ? "ekranda: giriş istenir" : "ekran dışında: giriş istenmez"), p.msj.includes("login") === !!duvar, p.msj.join(",")); await son(p);
  })());
  // 11) Kilitli ödeme seçeneğine basılmaz
  is.push((async () => {
    const p = odeme('<form><label>Ad<input name="firstName"></label></form><label><input type="radio" name="paymentMethod" value="kk" disabled>Kredi kartı</label>'); p.basla(); await bekle(4000);
    bak("kilitli ödeme seçeneği denenmedi", !/odeme yontemi/.test(kayit(p)), kayit(p)); await son(p);
  })());
  // 12) Numaralı adım sekmesi (GAP "2 Ödeme") açılır, "Siparişi tamamla"ya basılmaz
  is.push((async () => {
    const p = odeme('<p>' + ADR.adres + '</p><button id="t">2 Ödeme</button><button id="s">Siparişi tamamla</button>'), t = say(p, "#t"), s2 = say(p, "#s"); p.basla(); await bekle(5000);
    bak("adım sekmesi: 2 Ödeme'ye basıldı, siparişe basılmadı", t.n > 0 && s2.n === 0, t.n + "/" + s2.n + " " + kayit(p)); await son(p);
  })());
  // 13) Zorunlu T.C. kutusu ve tek seçenekli, boş görünen ülke kutusu (Hatemoğlu): neden söylenip bırakılır, T.C. boş kalır
  is.push((async () => {
    const p = odeme('<form><label>Ülke Seçiniz *<select name="country_code"><option value="TR">Türkiye</option></select></label><label>Ad Soyad *<input name="fullname"></label><label>T.C. Kimlik No *<input name="identity_number" required></label><button type="button">Devam Et</button></form>'), b = say(p, "button");
    p.w.document.querySelector("select").addEventListener("change", e => { e.target.selectedIndex = -1; }); p.w.document.querySelector("select").selectedIndex = -1; p.basla(); await bekle(6000);
    bak("T.C. isteyen form: nedeni söylendi, düğmeye basılmadı", b.n === 0 && /T\.C\. kimlik numarası istiyor/.test(p.w.document.body.textContent) && p.w.document.querySelector("[name=identity_number]").value === "", b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Hatemoğlu: yıldızlı ama zorunlu işaretlenmemiş T.C. kutusu boşken adres kaydoluyor; mağaza kabul etmezse durulup söylenir
  for (const [ad, kabul] of [["kabul ediyor", 1], ["kabul etmiyor", 0]]) is.push((async () => {
    const p = odeme('<form><label>Adres *<textarea name="address"></textarea></label><label>T.C. Kimlik No *<input name="identity_number" class="required"></label><button type="button">Devam Et</button></form>', { store: "hatemoglu" }), d = p.w.document, b = say(p, "button"), t = d.querySelector("[name=identity_number]");
    d.querySelector("button").addEventListener("click", () => { if (kabul) d.querySelector("form").outerHTML = '<h2>Ödeme</h2><form><input name="cardnumber"></form>'; }); p.basla();
    // Yavaş makinede 12 sn sınırda kalıyordu (sürüm 258'in yayını burada durdu): beklenen sonuç görünene kadar, en çok 30 sn
    for (let i = 0; i < 60 && !(kabul ? /kart adimi/.test(kayit(p)) : /numarası istiyor/.test(d.body.textContent)); i++) await bekle(500);
    await bekle(1000); bak("T.C. boş, mağaza " + ad, b.n > 0 && t.value === "" && (kabul ? /kart adimi/.test(kayit(p)) && /boş bırakıldı/.test(d.body.textContent) && !/numarası istiyor/.test(d.body.textContent) : /T\.C\. kimlik numarası istiyor/.test(d.body.textContent) && !/kart adimi/.test(kayit(p))), b.n + " " + kayit(p)); await son(p);
  })());
  // Kullanıcı T.C. numarasını mağazanın kutusuna kendisi yazıp "Devam et"e basınca form ilerler, yazdığı değişmez
  is.push((async () => {
    const run = "tc" + Math.random(), cfg = { run, store: "hatemoglu" }, p = odeme('<form><label>Ad Soyad *<input name="fullname"></label><label>Adres *<textarea name="address"></textarea></label><label>T.C. Kimlik No *<input name="identity_number" required></label><button type="button">Devam Et</button></form>', cfg), b = say(p, "button"), t = p.w.document.querySelector("[name=identity_number]");
    p.basla(); await bekle(6000); const once = b.n; t.value = "10000000146"; p.w.DIPBU_DRV({ run, devam: 1, store: "hatemoglu", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(6000);
    bak("T.C.: kullanıcı yazınca Devam et sürer", once === 0 && b.n > 0 && t.value === "10000000146", once + "/" + b.n + " " + kayit(p)); await son(p);
  })());
  // 14) Kart son kullanma kutusu (Puma "AY/YIL") adres kutusu sayılmaz: kart ekranında durulur, kutu boş kalır
  is.push((async () => {
    const p = odeme('<form><label>Kart Numarası<input name="card_number"></label><label>Ay/Yıl<input name="card_exp" placeholder="AY/YIL"></label></form><p>' + ADR.adres + '</p>'); p.basla(); await bekle(4000);
    bak("kart son kullanma kutusu: 'pay' dendi, kutu boş", p.msj.includes("pay") && p.w.document.querySelector("[name=card_exp]").value === "", p.msj.join(",")); await son(p);
  })());
  // 15) Tek sayfalık ödeme (Dagi): kaydet düğmesi olmayan dolu adres formu kart adımını durdurmaz
  is.push((async () => {
    const p = odeme('<form><label>Ad<input name="firstName"></label><label>Adres<input name="address1"></label></form><form><label>Kart Numarası<input name="card_number"></label></form><button>Şimdi öde</button>'), b = say(p, "button"); p.basla(); await bekle(9000);
    bak("tek sayfalık ödeme: 'pay' dendi, ödemeye basılmadı", p.msj.includes("pay") && b.n === 0, b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Dagi (30 Aralık): posta kodu isteğe bağlı; adreste yoksa boş kutusu kart ekranını saklamaz. Açık adreste il/ilçe yanında yazıyorsa oradan alınır, iki ayrı kod varsa alınmaz. Zorunluysa adı söylenir
  for (const [ad, adres, zor, bek, pay] of [["yok", ADR.adres, "", "", 1], ["adreste yazıyor", ADR.adres + ", 34710 " + ADR.ilce + "/" + ADR.il, "", "34710", 1], ["iki ayrı kod", ADR.adres + ", 34710 " + ADR.ilce + ", 34720 " + ADR.ilce, "", "", 1], ["mağaza zorunlu tutuyor", ADR.adres, ' aria-required="true"', "", 0]]) is.push((async () => {
    const p = odeme('<form><label>Ad<input name="firstName"></label><label>Adres<input name="address1"></label><label>Posta kodu<input name="postalCode" autocomplete="shipping postal-code"' + zor + '></label></form><form><label>Kart Numarası<input name="card_number"></label></form><button>Şimdi öde</button>', { store: "dagi", addr: Object.assign({}, ADR, { pk: "", adres }) }), b = say(p, "button"), pk = p.w.document.querySelector("[name=postalCode]");
    p.basla(); for (let t = 0; t < 80 && !p.msj.includes("pay") && !p.msj.includes("manual"); t++) await bekle(400);
    bak("posta kodu " + ad, pk.value === bek && b.n === 0 && (pay ? p.msj.includes("pay") : p.msj.includes("manual") && /Eksik kalan: posta kodu/.test(p.w.document.body.textContent)), pk.value + " " + p.msj.join() + kayit(p)); await son(p);
  })());
  // 16) Liste süzgeci Türkçe harfi tanımıyorsa (Columbia) tam listeden birebir aynı ilçe seçilir
  is.push((async () => {
    const p = odeme('<form><label>İlçe<input name="ilce" role="combobox"></label></form><ul role="listbox"></ul>'), d = p.w.document, i = d.querySelector("input"), u = d.querySelector("ul");
    i.addEventListener("input", () => { u.innerHTML = i.value ? "" : "<li>KEÇİ</li><li id='k'>KEÇİÖREN</li>"; const k = d.getElementById("k"); if (k) k.addEventListener("click", () => { p.secilen = 1; u.innerHTML = ""; }); });
    p.basla(); await bekle(5000); bak("liste süzgeci: KEÇİÖREN seçildi", p.secilen === 1, kayit(p)); await son(p);
  })());
  // 17) Adres mağazada zaten kayıtlıysa (GAP) açık kalan pencere kapatılır; kayıtlı adres görünmüyorsa kapatılmaz
  for (const [arka, kapanir] of [["<p>" + ADR.adres + "</p>", 1], ["", 0]]) is.push((async () => {
    const p = odeme(arka + '<div class="modal"><button class="close-button">-</button><form><label>Ad<input name="firstName"></label><label>Adres<input name="address1"></label><button type="button" id="k">Kaydet ve devam et</button></form></div>'), c = say(p, ".close-button"); p.basla(); await bekle(14000);
    bak("zaten kayıtlı adres: pencere " + (kapanir ? "kapatıldı" : "kapatılmadı"), kapanir ? c.n > 0 : c.n === 0, c.n + " " + kayit(p)); await son(p);
  })());
  // 18) "Devam et": kod ekranında durur; kullanıcı kodu girip düğmeye basınca aynı sürücü kaldığı yerden kart adımına varır, ödemeye basmaz
  is.push((async () => {
    const run = "dv" + Math.random(), p = odeme('<div id="k">Telefonunuza gelen kodu girin <input name="code"></div>', { run }); p.basla(); await bekle(2500);
    const durdu = p.msj.includes("manual"); p.w.sessionStorage.setItem("dipbuStop", "1"); p.w.__dipbuStop = 1;
    p.w.document.body.innerHTML = "<p>" + ADR.adres + '</p><form><label>Kart Numarası<input name="card_number"></label></form><button id="o">Siparişi tamamla</button>'; const o = say(p, "#o");
    p.basla(); await bekle(1500); const bekledi = !p.msj.includes("pay");
    p.w.sessionStorage.removeItem("dipbuStop"); delete p.w.__dipbuStop;
    p.w.DIPBU_DRV({ run, devam: "d1", dvm: 1, store: "x", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); await bekle(4000);
    bak("devam et: kodda durdu, düğmeye basılmadan sürmedi, sonra kart adımına vardı", durdu && bekledi && p.msj.includes("pay") && o.n === 0 && p.w.document.querySelector("[name=card_number]").value === "", [durdu, bekledi, p.msj.join(",")].join(" ") + " " + kayit(p)); await son(p);
  })());
  // 19) Girişten sonra "Devam et": sepet yeniden denetlenir; üyenin eski ürünü sepetteyse (adet 2) ödemeye geçilmez
  for (const [ek, gecer] of [["", 1], ['<input name="qty2" class="quantity" value="1">', 0]]) is.push((async () => {
    const run = "gr" + Math.random(), p = sayfa("https://magaza.test/sepet", '<main><div class="satir"><a href="/kot-pantolon-1">Kot pantolon</a> <span>Beden: 38</span><input name="qty" class="quantity" value="1"></div>' + ek + '<a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/e">e</a><button id="og">Ödemeye geç</button>' + (ek || "") + '</main>', w => { yazi(w); w.sessionStorage.setItem("dipbuDevam", "cart"); w.sessionStorage.setItem("dipbuUye", "1"); w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "done", it: [{ st: "var", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); });
    const og = say(p, "#og"); p.w.DIPBU_DRV({ run, devam: "d1", dvm: 1, store: "x", cart: "/sepet", items: [{ u: "https://magaza.test/kot-pantolon-1", sz: "38", n: "Kot pantolon" }], addr: ADR }); await bekle(6000);
    bak("girişten sonra devam: " + (gecer ? "ödemeye geçildi" : "fazla ürün var, geçilmedi"), gecer ? og.n > 0 : og.n === 0 && p.msj.includes("stuck"), og.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 20) Sepette beden yazmayan mağazada (Hatemoğlu) kullanıcı bedeni görüp "Devam et" derse geçilir
  is.push((async () => {
    const p = sepette("1 adet", "38"); await bekle(6000); const once = p.og.n, s = JSON.parse(p.w.sessionStorage.getItem("dipbuDrv"));
    p.w.DIPBU_DRV({ run: s.run, devam: "d1", dvm: 1, store: "x", cart: "/sepet", items: [{ u: "https://magaza.test/kot-pantolon-1", sz: "38", n: "Kot pantolon" }], addr: ADR }); await bekle(6000);
    bak("beden yazmayan sepet: kullanıcı onayından sonra ödemeye geçildi", once === 0 && p.og.n > 0, once + "/" + p.og.n + " " + kayit(p)); await son(p);
  })());
  // 21) Dipbu'da bedeni bilinmeyen ürün (Ayakkabı Dünyası): sepete eklenmez, bedeni kullanıcı seçer; "Devam et"ten sonra eklenir
  is.push((async () => {
    const run = "sc" + Math.random(), p = sayfa("https://magaza.test/bot-12345", '<h1>Bot</h1><select id="product_attribute_1"><option value="">Seçiniz</option><option value="1">38</option><option value="2">39</option></select><button id="e">Sepete ekle</button>', yazi), e = say(p, "#e");
    const cfg = { run, dvm: 1, store: "x", cart: "/sepet", items: [{ u: "https://magaza.test/bot-12345", sz: "", n: "Bot" }], addr: ADR };
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 0 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV(cfg); await bekle(4000); const once = e.n, sordu = p.msj.includes("sec");
    p.w.document.querySelector("select").value = "2"; p.w.DIPBU_DRV(Object.assign({}, cfg, { devam: "d1" })); await bekle(4000);
    bak("bedeni bilinmeyen ürün: önce soruldu, seçimden sonra eklendi, seçim değişmedi", sordu && once === 0 && e.n === 1 && p.w.document.querySelector("select").value === "2", sordu + " " + once + "/" + e.n + " " + kayit(p)); await son(p);
  })());
  // 22) Kargo penceresi (Ayakkabı Dünyası): önceden seçili "adrese teslim" kargo firması seçimini gizlemez; kutuya yeniden basılıp seçim silinmez
  is.push((async () => {
    const p = odeme("<p>" + ADR.adres + '</p><div><input type="radio" name="delivery-type" value="1" checked> Adrese teslim</div><button id="t">Lütfen teslimat tercihi ekleyiniz</button><button id="g">Ödemeye Geç</button><section></section>'), d = p.w.document, k = d.querySelector("section");
    p.ac = 0; d.getElementById("t").addEventListener("click", () => {
      p.ac++; k.innerHTML = '<div class="modal">' + [["12", "100,00"], ["6", "75,00"], ["7", "125,00"]].map(x => '<div><input type="radio" name="shipping-method" value="' + x[0] + '"> Kargo ile ' + x[1] + " TL</div>").join("") + '<button id="s">Kaydet</button></div>';
      d.getElementById("s").addEventListener("click", () => { const c = d.querySelector("[name=shipping-method]:checked"); if (c) { p.secilen = c.value; k.innerHTML = ""; d.getElementById("t").remove(); } });
    });
    d.getElementById("g").addEventListener("click", () => { if (p.secilen) k.innerHTML = '<form><label>Kart Numarası<input name="card_number"></label></form>'; });
    p.basla(); await bekle(16000);
    bak("kargo penceresi: en ucuzu seçildi, bir kez açıldı, kart adımına vardı", p.secilen === "6" && p.ac === 1 && p.msj.includes("pay"), p.secilen + " " + p.ac + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 23) Kapalı duran "Kredi kartı" bölümü (GAP): "Siparişi tamamla" açıksa ödeme ekranıdır, bölüm açılır, siparişe basılmaz; düğme kapalıysa ödeme ekranı sayılmaz
  for (const kapali of [0, 1]) is.push((async () => {
    const p = odeme("<p>" + ADR.adres + '</p><button id="k">Kredi Kartı</button><button id="o"' + (kapali ? " disabled" : "") + ">Siparişi Tamamla</button>"), k = say(p, "#k"), o = say(p, "#o"); p.basla(); await bekle(12000);
    bak("kapalı kart bölümü: " + (kapali ? "sipariş düğmesi kapalı, 'pay' denmedi" : "açıldı, 'pay' dendi, siparişe basılmadı"), o.n === 0 && (kapali ? !p.msj.includes("pay") : k.n === 1 && p.msj.includes("pay")), k.n + "/" + o.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 24) Hatemoğlu sepeti: beden "Siyah S" diye yazar; görsel açıklaması doğruluyorsa okunur. Farklı beden geçmez, tanınmayan biçim okunmamış sayılır
  for (const [sec, sz, alt, gecer] of [["Siyah S", "S", 1, 1], ["Siyah M", "S", 1, 0], ["Açık Mavi 50", "50", 1, 1], ["Lacivert 48 6", "6", 1, 0], ["Siyah S", "S", 0, 0], ["Ekru M-L", "M-L", 1, 1], ["Kahverengi L/XL", "L/XL", 1, 1], ["Ekru M-L", "M", 1, 0]]) is.push((async () => {
    const ad = "Slim Fit Kaşe Palto", p = sepette('<a href="/kot-pantolon-1"><img alt="' + ad + (alt ? " " + sec : "") + '"></a><a href="/kot-pantolon-1"><b></b><span>' + ad + "</span></a><span>" + sec + "</span><span>adet</span>", sz); await bekle(6000);
    bak("sepette seçenek yazısı " + sec + " / istenen " + sz + (alt ? "" : " (görsel doğrulamıyor)") + ": " + (gecer ? "geçildi" : "geçilmedi"), gecer ? p.og.n > 0 : p.og.n === 0, p.og.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 24b) Mağazanın güvenlik doğrulaması sepet boşaltılırken çıktı (Konyalı Saat, FLO): sayfa yenilenmez, hiçbir şeye dokunulmaz, ne olduğu yazılır; "Devam et" boşaltmadan sürer
  for (const html of ["<h1>www.magaza.test</h1><h2>Performing security verification</h2><p>This page is displayed while the website verifies you are not a bot.</p><input type=checkbox id=k>", '<iframe src="https://www.google.com/recaptcha/api2/bframe?k=1"></iframe><button id=k>Verify</button>']) is.push((async () => {
    const run = "gd" + html.length, p = sayfa("https://magaza.test/sepet", html, w => yazi(w)), k = say(p, "#k"), c = { run, store: "x", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR };
    p.w.DIPBU_DRV(c); await bekle(7000);
    const ilk = k.n === 0 && p.msj.includes("manual") && /güvenlik doğrulaması istiyor/.test(p.w.document.body.textContent) && !/yeniden aciliyor/.test(kayit(p)); p.w.document.body.innerHTML = "<main>Sepetiniz boş</main>"; try { p.w.sessionStorage.removeItem("dipbuStop"); } catch (e) {} p.w.__dipbuStop = 0;
    p.w.DIPBU_DRV(Object.assign({}, c, { devam: "d1" })); await bekle(5000);
    bak("güvenlik doğrulaması: durdu ve yazdı; Devam et sepeti boşaltmadan sürdürdü", ilk && p.w.__dipbuNext === "https://magaza.test/urun-1", ilk + " " + p.w.__dipbuNext + " " + k.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 25) Kod penceresi sayfada hazır ama kapalı (Koton): kod istendi denmez; aynı pencere açıksa durulur, hiçbir düğmeye basılmaz
  for (const acik of [0, 1]) is.push((async () => {
    const p = odeme('<div class="otp-modal"' + (acik ? "" : ' style="opacity:0;pointer-events:none"') + '><p>Lütfen telefonunuza gelen SMS doğrulamasını giriniz</p><input name="code"></div><button id="m">Üye olmadan devam et</button>'), b = say(p, "#m"); p.basla(); await bekle(4000);
    bak("kod penceresi " + (acik ? "açık: durdu" : "kapalı: misafir yolu denendi"), acik ? b.n === 0 && /onay kodu gönderdi/.test(p.w.document.body.textContent) : b.n > 0 && !/onay kodu gönderdi/.test(p.w.document.body.textContent), b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 26) Servis "kayıtlı" dedi ama sayfada misafir düğmesi var (M&S): önce o denenir
  is.push((async () => {
    const p = odeme('<button id="m">Üye olmadan devam et</button>', {}, w => w.sessionStorage.setItem("dipbuUye", "1")), b = say(p, "#m"); p.basla(); await bekle(4000);
    bak("servis 'kayıtlı' dedi, misafir düğmesi var: denendi", b.n > 0, b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 27) Misafir formunun gönder düğmesi "Siparişi tamamla" yazıyorsa (Koton) basılmaz, kullanıcıya bırakılır
  is.push((async () => {
    const p = odeme('<form onsubmit="return false"><label>E-posta<input name="email" type="email"></label><label>Telefon<input name="phone"></label><button type="submit" id="s">Siparişi tamamla</button></form>'), b = say(p, "#s"); p.basla(); await bekle(7000);
    bak("misafir formunda 'Siparişi tamamla': basılmadı, kullanıcıya bırakıldı", b.n === 0 && p.msj.includes("manual") && !p.msj.includes("pay") && /düğmesine sen bas/.test(p.w.document.body.textContent), b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 27a) Telefon kutusunun biçimi: kaydedilecek numara adrestekiyle birebir aynı olmalı. Sportive'in kutusu "0 (5" ile başlar, kalan 9 haneyi bekler
  // (24 Aralık: 590 5.. ile başlayan yanlış numara kaydediliyordu). Hiçbir biçimi doğru almayan kutu boş bırakılır, ilerlenmez
  for (const tel of ["5321234567", "5055051234", "5000000000"]) for (const [ad, on, hane, bozuk] of [["0 (5", "05", 9], ["+90 (5", "905", 9], ["0 (", "0", 10], ["bozuk kutu", "05", 9, 1]]) is.push((async () => {
    const p = odeme('<form onsubmit="return false"><label>Adres<input name="address"></label><label>Telefon<input name="phone" id="t"></label><button type="button" id="k">Kaydet</button></form>', { addr: Object.assign({}, ADR, { tel }) }), d = p.w.document, el = d.getElementById("t"), kay = [];
    // react-number-format gibi: baştaki sabit haneler yazılanda birebir varsa atılır, yoksa yalnız baştaki 0 atılır; kalanı boş yerlere sırayla girer
    el.addEventListener("input", () => { let v = el.value.replace(/\D/g, ""); if (!v || (v.slice(0, on.length) === on && v.length === on.length + hane && el.value.includes("("))) return; v = on[0] === "0" && v[0] === "0" ? v.slice(1) : v; if (bozuk) v = "9" + v; v = v.slice(0, hane); Object.getOwnPropertyDescriptor(p.w.HTMLInputElement.prototype, "value").set.call(el, on.slice(0, -1) + "(" + on.slice(-1) + v); });
    d.getElementById("k").addEventListener("click", () => kay.push(el.value.replace(/\D/g, ""))); p.basla(); await bekle(bozuk ? 5000 : 7000);
    bak("telefon biçimi " + ad + " / " + tel, bozuk ? !kay.length && !/\d{6}/.test(el.value) && p.msj.includes("manual") && /Telefon numaranı/.test(d.body.textContent) : kay.length > 0 && kay.every(x => x.slice(-10) === tel), kay.join() + " kutu " + el.value + " " + p.msj.join() + " " + kayit(p).slice(-300)); await son(p);
  })());
  // Adres kaydolunca kalan tek düğme "ÖDEME YAP" ise basılmaz; önceki adımın yazısı ekranda kalmaz, ne yapılacağı yazar
  is.push((async () => {
    const p = odeme('<div><p>Adreslerim</p><button type="button" id="s">ÖDEME YAP</button></div>'), b = say(p, "#s"), e = p.w.document.createElement("div"); e.id = "dipbu-serit"; e.innerHTML = "<span>Veri aktarımı onayı senin kararın</span>"; p.w.document.body.appendChild(e); p.basla(); for (let i = 0; i < 60 && !p.msj.includes("manual"); i++) await bekle(500);
    bak("kalan düğme ÖDEME YAP: basılmadı, söylendi, eski yazı kalmadı", b.n === 0 && /“ÖDEME YAP” düğmesine sen bas/.test(p.w.document.body.textContent) && !/onayı senin/.test(p.w.document.body.textContent), b.n + " " + p.msj.join() + " " + p.w.document.body.textContent.slice(0, 200)); await son(p);
  })());
  // 27b) Columbia'nın son düğmesi "Siparişi Oluştur" yazıyor: form düğmesi olarak görünse de basılmaz
  is.push((async () => {
    const p = odeme('<form onsubmit="return false"><label>E-posta<input name="email" type="email"></label><button type="submit" id="s">Siparişi Oluştur</button></form>'), b = say(p, "#s"); p.basla(); await bekle(7000);
    bak("'Siparişi Oluştur': basılmadı", b.n === 0 && p.msj.includes("manual"), b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // 28) Kargo adımında ödeme bölümü de yazıyorsa (Koton) ödeme ekranı sayılmaz, önce adım kaydedilir
  is.push((async () => {
    const p = odeme("<p>" + ADR.adres + '</p><main>Kart numarası Son kullanma tarihi CVV</main><button id="k">Kaydet ve devam et</button><button id="s">Siparişi tamamla</button><section></section>'), d = p.w.document, b = say(p, "#s");
    d.getElementById("k").addEventListener("click", () => { p.kay = p.msj.includes("pay") ? 0 : 1; d.getElementById("k").remove(); d.querySelector("section").innerHTML = '<form><label>Kart Numarası<input name="card_number"></label></form>'; });
    p.basla(); await bekle(9000); bak("kargo adımı ödeme sayılmadı, kaydedildikten sonra 'pay' dendi", p.kay === 1 && b.n === 0 && p.msj.includes("pay"), p.kay + " " + b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  /* 29) Giriş sayfasında çerez penceresi: reddedince sayfayı yenileyen mağazada (Hatemoğlu, ortaklık bağlantısıyla giriş) sepete geçiş iptal
     oluyordu. Sepete geçilene kadar basılmaz; sepet sayfasında, ürün ekleme adımında, kullanıcı devraldıysa basılır */
  const APP = fs.readFileSync(path.join(__dirname, "..", "assets", "app.js"), "utf8"), PB = APP.indexOf("const INJ_PREP = ") + 17, PREP = APP.slice(PB, APP.indexOf("\n  };", PB) + 4);
  const cerez = async (ad, yol, run, sur, on, bekl, html) => { const p = sayfa("https://magaza.test" + yol, html || '<div role="dialog">Çerez<button id="r">Tümünü reddet</button></div>', on); let n = 0;
    Object.defineProperty(p.w.HTMLElement.prototype, "innerText", { configurable: true, get() { return this.textContent; } });
    p.w.document.querySelector("#r,[data-r]").addEventListener("click", () => n++); p.w.eval("(" + PREP + ")(" + JSON.stringify(run) + "," + sur + ");0"); await bekle(2500);
    bak("çerez penceresi: " + ad, n === bekl, "basıldı " + n); p.w.close(); };
  const drm = (run, step) => w => w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, step }));
  is.push(cerez("giriş sayfasında basılmaz", "/urun-1", "r5", 1, null, 0), cerez("sürücü sepete geçerken basılmaz", "/urun-1", "r5", 1, drm("r5", "bos"), 0),
    cerez("sepet sayfasında reddedilir", "/sepet", "r5", 1, drm("r5", "bos"), 1), cerez("ürün ekleme adımında reddedilir", "/urun-1", "r5", 1, drm("r5", "add"), 1),
    cerez("kullanıcı devraldıysa reddedilir", "/urun-1", "r5", 1, w => w.sessionStorage.setItem("dipbuStop", "1"), 1),
    cerez("servis çalışırken basılmaz", "/", "r5", 0, w => { w.__dipbuBek = Date.now(); }, 0), cerez("servis bitince sonraki sayfada reddedilir", "/orders/checkout/", "r5", 0, null, 1),
    cerez("yalnız bağlantıyla sepet kuran mağazada reddedilir", "/", null, 0, null, 1),
    cerez("Cookiebot: düğme ve sarmalayanının kimliğinde cookie geçer, reddedilir", "/urun-1", null, 0, null, 1, '<div id="CybotCookiebotDialog"><p>Çerezleri kullanıyoruz</p><div id="CookiebotButtons"><button data-r id="CookiebotDecline">Reddet</button></div></div>'),
    cerez("GAP: 'Çerez alır mıydın?', kutunun adında cookie geçmez, reddedilir", "/urun-1", null, 0, null, 1, '<div class="x1"><h3>Çerez alır mıydın?</h3><div class="x2"><button>Kabul  Et</button><button data-r> Reddet\n </button><button>Kişiselleştir</button></div></div>'),
    cerez("çerezle ilgisi olmayan Reddet'e basılmaz", "/urun-1", null, 0, null, 0, '<div role="dialog"><p>Bildirim almak ister misin?</p><button id="r">Reddet</button></div><footer>Çerez politikası</footer>'));
  // Saat&Saat (23 Aralık): giriş formundaki boş kutu ve ekran dışı tuzak kutu adres adımını durdurmaz; eksik alan varsa adı yazılır
  for (const [ad, ek, metin] of [["giriş formunda boş kutu", "", /gelen kodu gir/], ["adreste eksik alan", '<label>İlçe<input name="county" disabled></label>', /Eksik kalan: ilçe\. Kaydet'e bas/]]) is.push((async () => {
    const p = odeme('<form id="login"><input type="password" id="pw"><label>Telefon<input name="phone" readonly></label></form><form id="shipping_address"><label>İsim<input name="firstname"></label><label>Adres<input name="street"></label>' + ek + '<button type="button" id="k">Kaydet</button></form>', { store: "saatsaat" }), d = p.w.document, k = say(p, "#k");
    d.getElementById("pw").getBoundingClientRect = () => ({ left: 0, top: -6000, width: 100, height: 20, right: 100, bottom: -5980 }); p.basla(); for (let t = 0; t < 60 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("Saat&Saat: " + ad, k.n === 0 && metin.test(d.body.textContent), k.n + " " + d.body.textContent.slice(0, 300) + kayit(p)); await son(p);
  })());
  // Mac'te ölçülen gerçek düzen (23 Aralık): ekranın 5866 px üstündeki üye formunun boş kutuları beklenmez, içine e-posta yazılmaz
  is.push((async () => {
    const p = odeme('<form id="login"><label>E-posta<input name="emaill" type="email"></label><input type="password" name="passwordd"></form><form id="shipping_address"><label>İsim<input name="firstname"></label><label>Adres<input name="street"></label><button type="button" id="k">Kaydet</button></form>', { store: "saatsaat" }), d = p.w.document, k = say(p, "#k");
    d.querySelectorAll("#login input").forEach(x => { x.getBoundingClientRect = () => ({ left: 0, top: -5866, width: 208, height: 42, right: 208, bottom: -5824 }); }); p.basla(); for (let t = 0; t < 60 && !p.msj.includes("manual") && !p.msj.includes("stuck"); t++) await bekle(500);
    bak("Saat&Saat: ekran üstündeki üye formu yok sayılır", k.n === 0 && !d.querySelector("[name=emaill]").value && !p.msj.includes("login") && /Mağaza onay kodu gönderecek\. Kaydet'e bas, gelen kodu gir\./.test(d.body.textContent), p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Colin's (23 Aralık): kodlu giriş formunun dışındaki "Üye olmadan satın al" bağlantısına basılır; formun içindeyse ya da bağlantı değilse durulur
  for (const [ad, ic, basar] of [["dışarıda bağlantı", "", 1], ["dışarıda bağlantı, sayfa 6 sn sonra", "gec", 1], ["dışarıda düğme", "dugme", 0], ["formun içinde", "ic", 0]]) is.push((async () => {
    const m = ic === "dugme" ? '<button type="button" id="m">Üye olmadan satın al</button>' : '<a id="m" href="/checkout/billingaddress">Üye olmadan satın al</a>';
    const p = odeme('<form id="f"><label>E-posta<input name="email" type="email"></label><input name="otpcode" hidden>' + (ic === "ic" ? m : "") + "</form>" + (ic === "ic" ? "" : m), { store: "colins" }), b = say(p, "#m"); p.basla(); await bekle(5000);
    if (ic === "gec") bak("Colin's: yeni sayfa beklenirken durulmaz", !p.msj.includes("manual"), p.msj.join(","));
    bak("Colin's kodlu giriş formu, " + ad, basar ? b.n === 1 : b.n === 0 && p.msj.includes("manual"), b.n + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Colin's adres formu (gerçek sayfanın alan adları): mahalle kutusunun adında ilçe de geçer; telefon kutuları biçimli değer bekler; "ÖDEME YAP"a basılmaz
  is.push((async () => {
    const o = l => '<option disabled>Seçiniz</option>' + l.map((x, i) => '<option value="' + (i + 1) + '">' + x + "</option>").join("");
    const p = odeme('<form id="opcAddressForm"><input name="FirstName" placeholder="Ad"><input name="LastName" placeholder="Soyad"><input name="MobilePhoneCode" placeholder="GSM Kodu" minlength="7"><input name="MobilePhoneNumber" placeholder="Cep Telefonu" minlength="9" maxlength="9"><select name="CityId">' + o(["Ankara", "İzmir"]) + '</select><select name="CityCountyId">' + o(["Çankaya", "Keçiören"]) + '</select><select name="CityCountyDistrictId">' + o(["Etlik", "Yayla"]) + '</select><textarea name="Address1" placeholder="Adres"></textarea><input type="submit" id="k" value="Kaydet"></form><input type="submit" id="o" value="ÖDEME YAP">', { store: "colins" }), d = p.w.document;
    let kay = null, od = 0; d.getElementById("k").addEventListener("click", ev => { ev.preventDefault(); const f = n => d.querySelector("[name=" + n + "]"); kay = kay || [f("MobilePhoneCode").value, f("MobilePhoneNumber").value, f("CityCountyId").selectedOptions[0].textContent, f("CityCountyDistrictId").selectedOptions[0].textContent].join("|"); }); d.getElementById("o").addEventListener("click", ev => { ev.preventDefault(); od++; });
    p.basla(); for (let t = 0; t < 40 && !kay; t++) await bekle(500);
    bak("Colin's adres formu dolar ve kaydedilir", kay === "0 (532)|123 45 67|Keçiören|Yayla" && !od, kay + " " + od + " " + kayit(p)); await son(p);
  })());
  // Hatemoğlu (24 Aralık): çerez seçimi sayfayı yenileyince /sepet geçişi iptal oluyor. Aynı ürün sayfasına geri gelindiyse aynı adres yeniden denenir, "sepet sayfası yok" sayılmaz; döngüye de girmez
  for (const adim of ["bos", "cart", "add"]) is.push((async () => {
    const run = "ip" + adim, gidilen = []; let kayitS = JSON.stringify({ run, i: 0, step: adim, it: [{ st: "", err: "", nav: 0 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }), msg = [], notlar = [];
    for (let t = 0; t < 14; t++) {
      const p = sayfa("https://magaza.test/baska-urun-9", "<main><h1>Ürün</h1></main>", w => w.sessionStorage.setItem("dipbuDrv", kayitS));
      p.w.DIPBU_DRV({ run, store: "hatemoglu", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR });
      for (let k = 0; k < 60 && !p.w.__dipbuNext && !p.msj.includes("manual"); k++) await bekle(100);
      if (p.w.__dipbuNext) gidilen.push(new URL(p.w.__dipbuNext).pathname); kayitS = p.w.sessionStorage.getItem("dipbuDrv"); msg = p.msj; const g = p.w.__dipbuNext; p.w.close(); if (!g) break;
    }
    const ilk = adim === "add" ? "/urun-1" : "/sepet";
    bak("iptal olan geçiş yeniden denenir (" + adim + ")", gidilen.slice(0, 4).every(x => x === ilk) && gidilen.length >= 4, gidilen.join(" "));
    if (adim !== "bos") return; bak("hep iptal oluyorsa sıradaki adreslere geçilir", gidilen.some(x => x !== "/sepet"), gidilen.join(" "));
  })());
  // Çerez seçimi takip beklenirken sayfayı yenilerse yeni sayfada yeniden beklenir
  is.push((async () => {
    const u = "https://magaza.test/urun-1?transaction_id=zz9", c = { run: "ty", store: "x", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }, a = sayfa(u, "<main></main>"); a.w.DIPBU_DRV(c); await bekle(600); const k = a.w.sessionStorage.getItem("dipbuDrv"); a.w.close();
    const b = sayfa(u, "<main></main>", w => w.sessionStorage.setItem("dipbuDrv", k)), t0 = Date.now(); b.w.DIPBU_DRV(c); while (!b.w.__dipbuNext && Date.now() - t0 < 9000) await bekle(100);
    bak("takip beklerken sayfa yenilendi: yeniden beklenir", Date.now() - t0 > 2800 && !!b.w.__dipbuNext, (Date.now() - t0) + " " + (b.w.__dipbuLog || []).join("|")); b.w.close();
  })());
  // Sportive (24 Aralık): üyeliksiz yol düğmesinde açıklama da yazıyor; basınca adres değişmeden e-posta formu açılıyor, yurt dışı aktarım onayını kullanıcı işaretler; "Devam et" aynı formdan sürer
  is.push((async () => {
    const run = "sp", p = odeme('<div><button type="button">Giriş Yap</button><button type="button">Üye Ol</button><button type="button" id="m"><span>Üye Olmadan Devam Et</span><p>Üye olmadan tek adımda alışverişinizi tamamlayabilirsiniz</p></button></div><section></section>', { store: "sportive", run }), d = p.w.document; let bas = 0, gon = 0;
    d.getElementById("m").addEventListener("click", () => { bas++; d.querySelector("section").innerHTML = '<form id="f"><label>E-posta<input name="user_email" type="email"></label><label><input type="checkbox" id="rz" required>Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum, okudum</label><button type="submit" id="g">Devam</button></form>'; d.getElementById("g").addEventListener("click", ev => { ev.preventDefault(); gon++; }); });
    p.basla(); for (let t = 0; t < 24 && !p.msj.includes("manual") && !p.msj.includes("login"); t++) await bekle(500);
    bak("Sportive: üyeliksiz yola basılır, yurt dışı onayı işaretlenmez, söylenir", bas === 1 && gon === 0 && !p.msj.includes("login") && !d.getElementById("rz").checked && d.querySelector("[name=user_email]").value === ADR.eposta && /Yurt dışına veri aktarımı/.test(d.body.textContent), bas + " " + gon + " " + p.msj.join(",") + " " + kayit(p));
    if (d.getElementById("rz")) d.getElementById("rz").checked = true; p.w.DIPBU_DRV({ run: run + "p", devam: 1, store: "sportive", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 16 && !gon; t++) await bekle(500);
    bak("Sportive: onaydan sonra Devam et aynı formdan sürer", gon >= 1 && bas === 1, bas + " " + gon + " " + kayit(p)); await son(p);
  })());
  // M&S (24 Aralık): onay kutusu mağazanın kendi öğesiyle zorunlu (pz-checkbox v-required), kutunun kendisinde "required" yok: boşuna basılmadan hemen söylenir, işaretlenince "Devam et" sürer
  is.push((async () => {
    const run = "msr", p = odeme('<form id="f"><label>E-posta<input name="user_email" type="text"></label><label><pz-checkbox name="confirm_1" v-required=""><input type="checkbox" id="rz"></pz-checkbox>Kişisel verilerimin yurtdışına aktarılmasına ilişkin açık rıza metnini okudum ve kabul ediyorum</label><button type="submit" id="g">Devam Et</button></form>', { store: "ms", run }), d = p.w.document; let gon = 0;
    d.getElementById("g").addEventListener("click", ev => { ev.preventDefault(); gon++; });
    p.basla(); for (let t = 0; t < 24 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("M&S: zorunlu yurt dışı onayında boşuna basılmaz, söylenir", gon === 0 && p.msj.includes("manual") && !d.getElementById("rz").checked && /Yurt dışına veri aktarımı/.test(d.body.textContent), gon + " " + p.msj.join(",") + " " + kayit(p));
    bak("M&S: çerez penceresi yoksa ondan söz edilmez", !/çerez penceresini/.test(d.body.textContent), "");
    d.getElementById("rz").checked = true; p.w.DIPBU_DRV({ run: run + "p", devam: 1, store: "ms", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 16 && !gon; t++) await bekle(500);
    bak("M&S: onaydan sonra Devam et sürer", gon >= 1, gon + " " + kayit(p)); await son(p);
  })());
  // Çerez penceresi onay kutusunu örtüyorsa (M&S) önce onu kapatması söylenir; pencereye dokunulmaz
  is.push((async () => {
    const p = odeme('<form id="f"><label>E-posta<input name="user_email" type="text"></label><label><pz-checkbox v-required=""><input type="checkbox" id="rz"></pz-checkbox>Kişisel verilerimin yurtdışına aktarılmasına ilişkin açık rıza metnini okudum ve kabul ediyorum</label><button type="submit" id="g">Devam Et</button></form><efilli-layout-dynamic id="cz"></efilli-layout-dynamic>', { store: "ms", run: "msc" }), d = p.w.document; let cz = 0;
    d.elementFromPoint = () => d.getElementById("cz"); d.getElementById("cz").addEventListener("click", () => { cz++; });
    p.basla(); for (let t = 0; t < 24 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("M&S: çerez penceresi örtüyorsa önce onu kapatması söylenir, dokunulmaz", cz === 0 && !d.getElementById("rz").checked && /Önce çerez penceresini kapat/.test(d.body.textContent), cz + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Puma (24 Aralık, geniş ekran): sürücünün tanımadığı şehir / ilçe kutuları boş kaldı, "zorunlu" dendi. Hata yazısının kutusu doldurulup yeniden basılır; dolmuyorsa eksik alanın adı söylenir
  for (const dolar of [1, 0]) is.push((async () => {
    const F = (ad, id, l) => '<div class="field"><label>' + ad + '</label><select id="' + id + '" tabindex="-1"><option value="">Seçiniz</option>' + l.map((x, i) => '<option value="' + (i + 1) + '">' + x + "</option>").join("") + '</select><div class="h"></div></div>';
    const p = odeme('<form><label>Adres *<textarea name="address"></textarea></label>' + F("Şehir", "x1", dolar ? ["İzmir", ADR.il] : ["İzmir"]) + F("İlçe", "x2", ["Konak", ADR.ilce]) + '<button type="button">Devam Et</button></form>', { store: "puma" }), d = p.w.document, b = say(p, "button");
    d.querySelector("button").addEventListener("click", () => { let ok = 1; d.querySelectorAll(".field").forEach(f => { const v = f.querySelector("select").value; if (!v) ok = 0; f.querySelector(".h").textContent = v ? "" : "Bu alanı doldurmak zorunludur."; }); if (ok) d.querySelector("form").outerHTML = '<h2>Ödeme</h2><form><input name="cardnumber"></form>'; });
    p.basla(); const bitti = () => dolar ? /kart adimi/.test(kayit(p)) : p.msj.includes("manual"); for (let t = 0; t < 120 && !bitti(); t++) await bekle(500);   // sürücü 38 boş turdan sonra durur: yavaş makinede 30 sn yetmiyordu (37. turda kesildi)
    bak("tanınmayan zorunlu şehir/ilçe: " + (dolar ? "doldurulup ilerlenir" : "listede yoksa adı söylenir"), bitti() && (dolar || /Eksik kalan: il[,.]/.test(d.body.textContent) && !d.getElementById("x1").value), b.n + " " + p.msj.join(",").slice(0, 200) + " " + kayit(p) + " " + (d.getElementById("dipbu-serit") || {}).textContent); await son(p);
  })());
  // Sepetten sil: düğme çalışmıyorsa sayfa bir kez yeniden açılır, yine çalışmıyorsa eski ürünle ödemeye gidilmez; favori listesinden silinmez
  for (const [ad, once, html, bek] of [["düğme boşa basılıyor: yeniden açılır", 0, "", /silme ise yaramadi, sepet yeniden aciliyor/], ["ikinci kez: durulur", 1, "", /bosaltma durdu: Mağazanın sepetinde önceden kalan/], ["çalışan düğme", 0, "sil", /sepet bos \(1 silme\)/], ["favoriye dokunulmaz", 0, "fav", /sepet bos \(1 silme\)/]]) is.push((async () => {
    const run = "sl" + Math.random(), p = sayfa("https://magaza.test/sepet", '<main><section>' + (html === "fav" ? '<div><img src="b.jpg"><span>50 TL</span><button id="f" class="remove-favorite">Sil</button></div>' : "") + '<div class="u"><img src="a.jpg"><a href="/bot">Bot</a><span>100 TL</span><button id="r">Ürünü kaldır</button></div></section></main>', yazi), d = p.w.document; let fav = 0;
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "bos", it: [{ st: "", err: "", nav: 0 }], silYen: once, cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} })); if (html) d.getElementById("r").addEventListener("click", () => { d.querySelector("main").innerHTML = "Sepetiniz boş"; }); if (html === "fav") d.getElementById("f").addEventListener("click", () => fav++);
    p.w.DIPBU_DRV({ run, store: "puma", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 50 && !bek.test(kayit(p)); t++) await bekle(500);
    bak("sepetten sil: " + ad, bek.test(kayit(p)) && !fav, fav + " " + p.msj.join(",").slice(0, 200) + " " + kayit(p)); await son(p);
  })());
  // Colin's (28 Aralık): tek bedenli çanta ve şapkada kutu "Seçiniz"de duruyor ("STND" ya da başka adla), seçilmeden eklenmiyordu. İki seçenek varsa kendiliğinden seçilmez
  for (const [ad, ops, bek, tek] of [["STND", ["STND"], "7"], ["bilinmeyen ad", ["Ayarlanabilir"], "7"], ["iki seçenek", ["Kısa", "Uzun"], "0"], ["gerçek beden L", ["L"], "0", "L"], ["gerçek beden 42", ["42"], "0", "42"]]) is.push((async () => {
    const run = "tk" + Math.random(), p = sayfa("https://magaza.test/urun-1", '<main><h1>Bot</h1><div class="product-variant"><select name="size"><option value="0">Seçiniz</option>' + ops.map((o, i) => '<option value="' + (7 + i) + '">' + o + "</option>").join("") + '</select></div><button id="e">Sepete Ekle</button></main>', yazi), d = p.w.document, s = d.querySelector("select"); let bas = "";
    d.getElementById("e").addEventListener("click", () => { bas = s.value; if (s.value !== "0") d.querySelector("main").insertAdjacentHTML("beforeend", "<p>Ürün sepete eklendi</p>"); });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 0 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "colins", cart: "/cart", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 40 && !(tek ? /"i":0,"step":"done"|kullanicida|tek beden var/.test(kayit(p) + p.msj.join()) : bas); t++) await bekle(500);
    bak("tek bedenli kutu: " + ad, (tek ? bas !== "7" && s.value === "0" : bas === bek) && !!tek === /tek secenek beden/.test(kayit(p)), bas + " " + kayit(p)); await son(p);
  })());
  // Columbia (29 Aralık): beden seçilmeden "Devam et"e basılınca düğme "Lütfen beden seçin" yazıyor; ürün "eklenemedi" sayılmaz, yeniden sorulur
  is.push((async () => {
    const run = "ys" + Math.random(), p = sayfa("https://magaza.test/urun-1", '<main><h1>Çorap</h1><span>Beden</span><div><button type=button>L</button></div><button>Lütfen beden seçin</button></main>', yazi); let yer = ""; p.w.Element.prototype.scrollIntoView = function () { yer = this.textContent; };
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, elle: 0, step: "add", it: [{ st: "", err: "", nav: 0, elle: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "columbia", cart: "/basket", hold: 1, dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: "", n: "Çorap" }], addr: ADR }); for (let t = 0; t < 40 && !p.msj.includes("sec"); t++) await bekle(500);
    bak("beden seçilmeden devam: yeniden sorulur", yer === "L" && /Mağazada tek beden var: L/.test(p.w.document.documentElement.textContent) && p.msj.includes("sec") && /yeniden soruluyor/.test(kayit(p)) && !/bulunamad/.test(kayit(p)), p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Linens (29 Aralık): ölçüyü kullanıcı seçti, mağaza "eklendi" dedi, sepet boş kaldı. Bir kez yeniden eklenir; kullanıcının ölçüsü yeniden seçilir, sayfada yoksa sorulur, ikinci kez denenmez
  for (const tur of [0, 1]) is.push((async () => {
    const run = "bl" + tur, p = sayfa("https://magaza.test/sepetim", "<main><h2>Alışveriş sepetiniz boş!</h2></main>", yazi);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, elle: 0, step: "cart", it: [{ st: "ok", err: "", nav: 1, elle: 1, dok: "260X270" }], yenidenEkle: tur, cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", dvm: 1, hold: 1, items: [{ u: "https://magaza.test/carsaf-p-29", sz: "King size", n: "Çarşaf" }], addr: ADR }); for (let t = 0; t < 50 && !(tur ? p.msj.includes("bos") : p.w.__dipbuNext); t++) await bekle(500); const z = JSON.parse(p.w.sessionStorage.getItem("dipbuDrv"));
    bak("sepet boş kaldı, ölçüyü kullanıcı seçmişti: tur " + tur, tur ? !p.w.__dipbuNext && z.it[0].st === "err" : /carsaf-p-29/.test(p.w.__dipbuNext || "") && z.it[0].yenSec === "260X270" && !z.it[0].elle, JSON.stringify(z).slice(0, 300) + kayit(p)); await son(p);
  })());
  for (const [ad, l, bek] of [["sayfada var", ["180X200", "260X270"], "260X270"], ["sayfada yok", ["180X200", "240X260"], ""]]) is.push((async () => {
    const run = "yo" + ad, p = sayfa("https://magaza.test/carsaf-p-29", '<main><h1>Çarşaf</h1><div class="m1">' + l.map(b => "<button type=button>" + b + "</button>").join("") + '</div><button id="e">Sepete Ekle</button></main><script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: { variants: l.map(b => ({ specs: [{ specName: "ebat", specValueName: b }] })) } } } }) + "</script>", yazi), d = p.w.document; let sec = "", n = 0;
    d.querySelectorAll(".m1 button").forEach(b => b.addEventListener("click", () => { sec = b.textContent; })); d.getElementById("e").addEventListener("click", () => { n++; d.querySelector("main").insertAdjacentHTML("beforeend", "<p>Ürün sepete eklendi</p>"); });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, elle: null, step: "add", it: [{ st: "", err: "", nav: 1, elle: 0, yenSec: "260X270" }], yenidenEkle: 1, cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", dvm: 1, hold: 1, items: [{ u: "https://magaza.test/carsaf-p-29", sz: "King size", n: "Çarşaf" }], addr: ADR }); for (let t = 0; t < 40 && !n && !p.msj.includes("sec"); t++) await bekle(500);
    bak("kullanıcının ölçüsü ikinci denemede: " + ad, sec === bek && n === (bek ? 1 : 0) && p.msj.includes("sec") === !bek, sec + " " + n + " " + p.msj.join() + " " + kayit(p)); await son(p);
  })());
  // Colin's (28 Aralık): ilk girişte "Sepeti Onayla" boşa gidiyor; mağazanın kendi sepet formu bir kez gönderilir. Bağlantı çalışıyorsa forma dokunulmaz
  for (const calisir of [false, true]) is.push((async () => {
    const run = "fo" + Math.random(), p = sayfa("https://magaza.test/cart", '<main><form><div class="u"><a href="/bot">Bot</a><span>100 TL</span></div><a id="nextStep" class="nextStep btn" href="javascript:;">Sepeti Onayla</a><input type="submit" name="startcheckout" value="startcheckout"></form></main>', yazi), d = p.w.document; let form = 0, bag = 0;
    d.querySelector("form").addEventListener("submit", e => { e.preventDefault(); if (e.submitter && e.submitter.name === "startcheckout") { form++; p.w.history.pushState({}, "", "/login/checkoutasguest"); } });
    d.getElementById("nextStep").addEventListener("click", () => { bag++; if (calisir) p.w.history.pushState({}, "", "/login/checkoutasguest"); });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "pay", tutar: null, it: [{ st: "var", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], odeT: Date.now(), bas: {} }));
    if (calisir) d.getElementById("nextStep").click();
    p.w.DIPBU_DRV({ run, store: "colins", cart: "/cart", items: [{ u: "https://magaza.test/bot", sz: "" }], addr: ADR }); await bekle(14000);
    bak("sepet formuyla ödemeye geçiş: " + (calisir ? "bağlantı çalıştıysa dokunulmaz" : "bir kez"), form === (calisir ? 0 : 1), form + "/" + bag + " " + kayit(p)); await son(p);
  })());
  // Linens (28 Aralık): ölçü kullanıcıya sorulurken düğmeler ekranın altında kalıyordu; ilk ölçü düğmesi ekrana getirilir
  is.push((async () => {
    const l = ["235x255", "215X235"], run = "oy" + Math.random(), p = sayfa("https://magaza.test/urun-1", '<main><h1>Extra King Size Yorgan</h1><button id="e">Sepete Ekle</button><div class="m1">' + l.map(b => "<button type=button>" + b + "</button>").join("") + '</div></main><script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: { variants: l.map(b => ({ specs: [{ specName: "ebat", specValueName: b }] })) } } } }) + "</script>", yazi); let yer = "", bas = 0;
    p.w.Element.prototype.scrollIntoView = function () { yer = this.textContent; }; p.w.document.getElementById("e").addEventListener("click", () => bas++);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 0 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "linens", cart: "/sepetim", hold: 1, dvm: 1, items: [{ u: "https://magaza.test/urun-1", sz: "King size", n: "Extra King Size Yorgan" }], addr: ADR }); for (let t = 0; t < 30 && !p.msj.includes("sec"); t++) await bekle(500);
    bak("ölçü sorulurken düğmesi ekrana gelir", yer === "235x255" && !bas && p.msj.includes("sec"), yer + " " + bas + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // Colin's (28 Aralık): sepette önceden kalan ürün satırdaki "Sil" ile silinmiyordu; sepet formunun kendi silme kutularıyla boşaltılır, favori kutusuna dokunulmaz. Form da işe yaramazsa eski yol
  for (const calisir of [1, 0]) is.push((async () => {
    const run = "sf" + Math.random(), sat = i => '<div class="u"><img src="a.jpg"><a href="/bot">Bot</a><span>100 TL</span><input type="checkbox" name="removefromcart" value="' + i + '"><a class="removefromcart-link">Sil</a><input type="checkbox" name="removefromcartandaddfavorite" value="' + i + '"></div>', p = sayfa("https://magaza.test/cart", "<main><form>" + sat(1) + sat(2) + '<input type="submit" name="updatecart" value="updatecart"></form></main>', yazi), d = p.w.document; let gon = "", kac = 0;
    d.querySelector("form").addEventListener("submit", e => { e.preventDefault(); kac++; gon = [...d.querySelectorAll("input:checked")].map(x => x.name + x.value).join(); if (calisir) d.querySelector("main").innerHTML = "Sepetiniz boş"; });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "bos", it: [{ st: "", err: "", nav: 0 }], silYen: 1, cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "colins", cart: "/cart", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); const bek = calisir ? /sepet formuyla silme: 2 satir.*sepet bos/s : /sepet formuyla silme.*sil dugmesine basildi.*bosaltma durdu/s; for (let t = 0; t < 90 && !bek.test(kayit(p)); t++) await bekle(500);
    bak("sepet formuyla silme: " + (calisir ? "bir gönderimle boşalır" : "olmazsa düğmeler, sonra durulur"), bek.test(kayit(p)) && kac === 1 && gon === "removefromcart1,removefromcart2", kac + " " + gon + " " + kayit(p)); await son(p);
  })());
  // M&S (24 Aralık): "Ertesi Gün" 149,99 seçili geldi, standart 99,99. En ucuz adrese teslim seçilir; mağazadan teslim, okunamayan ücret ve kullanıcının seçimi değişmez
  { const O = (ad, u, sec) => [ad, u, sec], M = O("Mağazadan Teslimat", "ÜCRETSİZ"), S = O("Standart Gönderi", "99,99 TL <small>3.500 TL Üzeri Siparişlerde Ücretsiz</small>"), E = O("Ertesi Gün Teslimat", "149,99 TL <small>5.000 TL Üzeri Siparişlerde Ücretsiz</small>", 1);
    for (const [ad, l, bek, el] of [["standart seçilir", [M, S, E], "1"], ["eşik geçildi, standart ücretsiz", [M, O("Standart Gönderi", "Ücretsiz"), E], "1"], ["seçim yok: ücretsiz standart", [M, O("Standart Gönderi", "Ücretsiz"), O("Ertesi Gün", "149,99 TL")], "1"], ["ücret okunamıyor: dokunulmaz", [M, O("Standart Gönderi", ""), E], "2"], ["kullanıcı seçti: dokunulmaz", [M, S, E], "2", 1]]) is.push((async () => {
      const run = "kg" + Math.random(), p = odeme("<p>" + ADR.adres + "</p>" + l.map((x, i) => '<div class="o"><div><input type="radio" name="shipping" value="' + i + '"' + (x[2] ? " checked" : "") + "></div><div>" + x[0] + "</div><div>" + x[1] + "</div></div>").join("") + '<form><label>Kart Numarası<input name="card_number"></label></form>', { store: "ms", run }), d = p.w.document; if (el) p.w.sessionStorage.setItem("dipbuKargoEl", run);
      const ek = ad.startsWith("seçim yok"); if (ek) { d.querySelector("form").remove(); d.body.insertAdjacentHTML("beforeend", '<button id="g">Devam Et</button>'); d.getElementById("g").addEventListener("click", () => { d.getElementById("g").outerHTML = '<form><input name="card_number"></form>'; }); }
      p.basla(); for (let t = 0; t < 30 && !p.msj.includes("pay"); t++) await bekle(500);
      const c = d.querySelector("[name=shipping]:checked"); bak("kargo: " + ad, p.msj.includes("pay") && c && c.value === bek, (c && c.value) + " " + p.msj.join(",") + " " + kayit(p)); await son(p);
    })());
  }
  // Yurt dışına aktarım ve kişisel veri onayı hiçbir mağazada kullanıcı adına verilmez (24 Aralık, M&S): zorunlu değilse onaysız ilerlenir, zorunluysa ya da mağaza ilerletmiyorsa kullanıcıya söylenir. Aydınlatma metni yine işaretlenir
  for (const [ad, etiket, zorunlu, kabul] of [
    ["zorunlu değil, mağaza kabul ediyor", "Kişisel verilerimin yurt dışına aktarılmasını kabul ediyorum", 0, 1],
    ["zorunlu değil, mağaza ilerletmiyor", "Kişisel verilerimin yurtdışına aktarılmasını okudum, onaylıyorum", 0, 0],
    ["zorunlu", "Yurt içi ve dışına aktarım metnini okudum, kabul ediyorum", 1, 0],
    ["aydınlatma kapsamında rıza", "Aydınlatma metni kapsamında kişisel verilerimin ticari amaçla işlenmesine izin veriyorum", 1, 0],
    ["kişisel veri rızası", "Kişisel verilerimin işlenmesine onay veriyorum, sözleşme", 1, 0]]) is.push((async () => {
    const p = odeme('<form><label>Adres *<textarea name="address"></textarea></label><label><input type="checkbox" id="rz"' + (zorunlu ? " required" : "") + '>' + etiket + '</label><label><input type="checkbox" id="ay">Kişisel verilerin işlenmesine ilişkin aydınlatma metnini okudum, kabul ediyorum</label><button type="button">Devam Et</button></form>', { store: "ms" }), d = p.w.document, b = say(p, "button"), rz = d.getElementById("rz"), ay = d.getElementById("ay"); let rzTik = 0; rz.addEventListener("click", () => rzTik++);
    d.querySelector("button").addEventListener("click", () => { if (kabul) d.querySelector("form").outerHTML = '<h2>Ödeme</h2><form><input name="cardnumber"></form>'; });
    p.basla(); const bitti = () => kabul ? /kart adimi/.test(kayit(p)) : p.msj.includes("manual"); for (let t = 0; t < 40 && !bitti(); t++) await bekle(500);
    bak("veri onayı kullanıcının: " + ad, bitti() && rzTik === 0 && !rz.checked && ay.checked && (zorunlu ? b.n === 0 : b.n > 0) && (kabul || (/işlen/.test(etiket) ? /Kişisel veri onayı senin kararın/ : /Yurt dışına veri aktarımı onayı senin kararın/).test(d.body.textContent)) && /veri onayi kullaniciya birakildi/.test(kayit(p)), b.n + " " + rzTik + " " + ay.checked + " " + p.msj.join(",").slice(0, 200) + " " + kayit(p)); await son(p);
  })());
  // Zorunlu sözleşme/aydınlatma kutusu yalnız kullanıcı adres formunda izin verdiyse onun adına işaretlenir (onay: 0 vermedi, 1 verdi, yok: eski uygulama)
  for (const onay of [0, 1, undefined]) is.push((async () => {
    const p = odeme('<form><label>Adres *<textarea name="address"></textarea></label><label><input type="checkbox" id="ay" required>Aydınlatma metnini ve kullanım sözleşmesini okudum, kabul ediyorum</label><button type="button">Devam Et</button></form>', { store: "puma", onay }), d = p.w.document, b = say(p, "button"), ay = d.getElementById("ay");
    d.querySelector("button").addEventListener("click", () => { if (ay.checked) d.querySelector("form").outerHTML = '<h2>Ödeme</h2><form><input name="cardnumber"></form>'; });
    p.basla(); const bitti = () => onay === 0 ? p.msj.includes("manual") : /kart adimi/.test(kayit(p)); for (let t = 0; t < 40 && !bitti(); t++) await bekle(500);
    bak("zorunlu kutu: " + (onay === 0 ? "izin yoksa kullanıcıya bırakılır" : onay ? "izin verildiyse işaretlenir" : "eski uygulamada davranış aynı"), bitti() && (onay === 0 ? !ay.checked && b.n === 0 && /zorunlu kutuları senin onayın/.test(d.body.textContent) : b.n > 0), b.n + " " + ay.checked + " " + p.msj.join(",").slice(0, 200) + " " + kayit(p)); await son(p);
  })());
  // İzin metninde sayılmayan zorunlu kutu (yaş beyanı) izin verilmiş olsa da işaretlenmez, kullanıcı işaretleyince sürer; tanınanlar işaretlenir
  is.push((async () => {
    const run = "yas", p = odeme('<form><label>Adres *<textarea name="address"></textarea></label><label><input type="checkbox" id="ys" required>18 yaşından büyük olduğumu beyan ederim</label><label><input type="checkbox" id="kv" required>KVKK metnini okudum</label><label><input type="checkbox" id="gz" required>Gizlilik politikasını kabul ediyorum</label><button type="button">Devam Et</button></form>', { store: "puma", onay: 1, run }), d = p.w.document, b = say(p, "button"), g = i => d.getElementById(i).checked;
    p.basla(); for (let t = 0; t < 30 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("tanınmayan zorunlu kutu kullanıcıya kalır", p.msj.includes("manual") && !g("ys") && g("kv") && g("gz") && b.n === 0 && /zorunlu kutuları senin onayın/.test(d.body.textContent), [g("ys"), g("kv"), g("gz")] + " " + b.n + " " + p.msj.join() + kayit(p));
    d.getElementById("ys").checked = true; p.w.DIPBU_DRV({ run, devam: 1, onay: 1, store: "puma", cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 20 && !b.n; t++) await bekle(500);
    bak("tanınmayan kutu işaretlenince Devam et sürer", b.n > 0, b.n + kayit(p)); await son(p);
  })());
  // Misafir girişi mağazanın servisiyle yapılmadığında (GAP, M&S, Sportive; izin açık): aydınlatma işaretlenir, yurt dışı kutusunda durulur, kullanıcı işaretleyince sürer
  for (const m of ["gap", "ms", "sportive"]) is.push((async () => {
    const run = "mg" + m, p = odeme('<form id="f"><label>E-posta<input name="user_email" type="text"></label><label><input type="checkbox" id="ay" required>Kişisel verilerin işlenmesine ilişkin aydınlatma metnini okudum, kabul ediyorum</label><label><input type="checkbox" id="rz" required>Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum</label><button type="submit" id="g">Üye olmadan devam et</button></form>', { store: m, run, onay: 1 }), d = p.w.document; let gon = 0;
    d.getElementById("g").addEventListener("click", ev => { ev.preventDefault(); gon++; }); p.basla(); for (let t = 0; t < 24 && !p.msj.includes("manual"); t++) await bekle(500);
    bak(m + ", misafir formu: aydınlatma işaretlenir, yurt dışı kullanıcıya kalır", gon === 0 && d.getElementById("ay").checked && !d.getElementById("rz").checked && /Yurt dışına veri aktarımı/.test(d.body.textContent), gon + " " + d.getElementById("ay").checked + p.msj.join() + kayit(p));
    d.getElementById("rz").checked = true; p.w.DIPBU_DRV({ run: run + "p", devam: 1, onay: 1, store: m, cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 16 && !gon; t++) await bekle(500);
    bak(m + ", misafir formu: işaretleyip Devam et'e basınca sürer", gon >= 1, gon + kayit(p)); await son(p);
  })());
  // Açık rızayı da kapsayan izin (30 Aralık, CFG.riza): zorunlu rıza kutusu bir kez işaretlenir. İletiyle karışık, tanınmayan ya da tutmayan kutu kullanıcıya kalır; izin yoksa dokunulmaz
  for (const [ad, yazi1, ek, tutar, bek] of [["zorunlu rıza", "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum", {}, 1, 1], ["mağaza kutuyu geri kaldırıyor", "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum", {}, 0, 0], ["ileti izniyle karışık", "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum, SMS ile haberdar olmak istiyorum", {}, 1, 0], ["yaş beyanı", "18 yaşından büyüğüm, kabul ediyorum", {}, 1, 0], ["eski izin", "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum", { riza: 0 }, 1, 0], ["izin kapalı", "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum", { onay: 0 }, 1, 0]]) is.push((async () => {
    const p = odeme('<form id="f"><label>E-posta<input name="user_email" type="text"></label><label><input type="checkbox" id="rz" required>' + yazi1 + '</label><button type="submit" id="g">Üye olmadan devam et</button></form>', Object.assign({ store: "gap", onay: 1, riza: 1, dvm: 1 }, ek)), d = p.w.document, rz = d.getElementById("rz"); let gon = 0, tik = 0;
    rz.addEventListener("click", () => { tik++; if (!tutar) setTimeout(() => { rz.checked = false; }, 20); }); d.getElementById("g").addEventListener("click", ev => { ev.preventDefault(); if (rz.checked) gon++; });
    p.basla(); for (let t = 0; t < 40 && !gon && !p.msj.includes("manual"); t++) await bekle(500);
    bak("rıza izni: " + ad, bek ? gon > 0 && tik === 1 && !p.msj.includes("manual") : gon === 0 && p.msj.includes("manual") && tik === (tutar ? 0 : 1) && (!tutar || !rz.checked), gon + " " + tik + " " + p.msj.join() + kayit(p)); await son(p);
  })());
  // Taç (25 Aralık, Android): ölçü battaniyenin adında, satırında ayrıca yazmıyor; yandaki satırın "8-10 Yaş"ı battaniyenin bedeni sanıldı. Beden yalnız ürünün kendi satırından okunur
  for (const [ad, adOlcu, sz0, urunAdi, ikinci, gecer, soz] of [["ölçü ürünün adında", "130X170", "130x170 cm", "Taç Galatasaray 130x170 cm Battaniye", "8-10 Yaş", 1], ["satırda ölçü yok", "", "130x170 cm", "Taç Galatasaray Battaniye", "8-10 Yaş", 0, /beden yazmıyor/i], ["yandaki satırın bedeni aynı: yine kanıt sayılmaz", "", "M", "Taç Galatasaray Eşofman", "M", 0, /beden yazmıyor/i], ["adda başka ölçü", "130X170", "130x170 cm", "Taç Galatasaray 160x220 cm Battaniye", "8-10 Yaş", 0, /beden yazmıyor/i]]) is.push((async () => {
    const run = "tcb" + ad, satir = (u, n, b) => '<div><div><a href="https://magaza.test/' + u + '"><img src="' + u + '.jpg"></a></div>\n<div><a href="https://magaza.test/' + u + '"><span>' + n + "</span></a>" + (b ? "\n<p>Beden:</p>\n<p>" + b + "</p>" : "") + '</div>\n<p>100 TL</p><input name="quantity" value="1"></div>';
    const p = sayfa("https://magaza.test/sepetim", "<main><section>" + satir("bornoz-p-25693", "Taç Çocuk Bornoz", ikinci) + satir("battaniye-p-27567", urunAdi, "") + '</section><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><button id="og">Ödemeye geç</button></main>', yazi), og = say(p, "#og");
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 2, step: "cart", it: [{ st: "ok", err: "", nav: 1, adOlcu }, { st: "ok", err: "", nav: 1, secti: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "tac", dvm: 1, cart: "/sepetim", items: [{ u: "https://magaza.test/battaniye-p-27567", sz: sz0, n: "Galatasaray Battaniye" }, { u: "https://magaza.test/bornoz-p-25693", sz: ikinci === "M" ? "M" : "", n: "Çocuk Bornoz" }], addr: ADR }); for (let t = 0; t < 40 && !og.n && !p.msj.some(x => /^(cart|manual)$/.test(x)); t++) await bekle(500);
    bak("iki satırlı sepet, " + ad, (og.n > 0) === !!gecer && !/yanlis beden/.test(kayit(p)) && (!soz || soz.test((p.w.document.getElementById("dipbu-serit") || {}).textContent)), og.n + " " + p.msj.join().slice(0, 200) + " " + ((p.w.document.getElementById("dipbu-serit") || {}).textContent || "") + kayit(p)); await son(p);
  })());
  // Sportive (25 Aralık, Android): adres iki kez kaydedildi, liste boş kaldı, mağaza nedenini yazmadı
  is.push((async () => {
    const liste = '<p>Kayıtlı Adresiniz Bulunmamaktadır.</p><button type="button" id="y">Yeni Adres Ekle</button>', p = odeme('<div id="k">' + liste + "</div>", { store: "sportive", dvm: 1, onay: 1 }), d = p.w.document; let n = 0;
    d.addEventListener("click", e => { if (e.target.id === "y") d.getElementById("k").innerHTML = '<form><label>Adres *<textarea name="address"></textarea></label><button type="button" id="s">Kaydet</button></form>'; else if (e.target.id === "s") { n++; d.getElementById("k").innerHTML = liste; } });
    p.basla(); for (let t = 0; t < 80 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("mağaza adresi kaydetmedi: iki denemeden sonra durur ve söyler", n === 2 && /Mağaza adresini kaydetmedi/.test((d.getElementById("dipbu-serit") || {}).textContent), n + " " + p.msj.join().slice(0, 200) + ((d.getElementById("dipbu-serit") || {}).textContent || "") + kayit(p)); await son(p);
  })());
  // FLO (25 Aralık, iPhone simülatörü): adres penceresi açıkken arkadaki sayfanın sözleşme kutusu sorulup duruluyor, adres hiç kaydedilmiyordu.
  // Pencerenin arkasındaki kutu ne sorulur ne işaretlenir; pencere kapanınca sıradan zorunlu kutu yine kullanıcıya sorulur (izin açıksa işaretlenir), siparişin son onayı kullanıcınındır
  const ARKA = { sozlesme: "Mesafeli Satış Sözleşmesini ve Ön Bilgilendirme Formunu okudum onaylıyorum", kosul: "Aydınlatma metnini ve kullanım koşullarını okudum, kabul ediyorum", riza: "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum" };
  for (const [magaza, tur, onay, icte, pen] of [["flo", "sozlesme", 0, 0, "fixed"], ["flo", "sozlesme", 1, 0, "fixed"], ["x", "kosul", 0, 0, "fixed"], ["x", "kosul", 1, 0, "dialog"], ["x", "riza", 1, 0, "fixed"], ["x", "kosul", 0, 1, "fixed"], ["x", "kosul", 0, 0, "ilgisiz"]]) is.push((async () => {
    const kutu = id => '<label><input type="checkbox" id="' + id + '" required>' + ARKA[tur] + "</label>", form = '<label>Adres *<textarea name="address"></textarea></label><label><input type="checkbox" id="kf">Kurumsal Fatura İstiyorum</label>' + (icte ? kutu("ic") : "") + '<button type="button" id="k">Adresi Kaydet</button>';
    const ilgisiz = pen === "ilgisiz", p = odeme("<main><div id='liste'>" + (ilgisiz ? form : "") + "</div>" + kutu("arka") + (magaza === "flo" ? '<div><button type="button" id="son">ÖDEMEYİ TAMAMLA</button></div>' : "") + '</main><div id="pen" ' + (pen === "dialog" ? 'role="dialog"' : 'style="position:fixed"') + "><section>" + (ilgisiz ? "Kampanyaları kaçırma" : form) + "</section></div>", { store: magaza, dvm: 1, onay }), d = p.w.document, pe = d.getElementById("pen"), ar = d.getElementById("arka"), kay = say(p, "#k"), sip = say(p, "#son"); let kayitta = null;
    pe.getBoundingClientRect = () => ({ left: 0, top: 0, right: p.w.innerWidth, bottom: p.w.innerHeight, width: p.w.innerWidth, height: p.w.innerHeight }); d.elementFromPoint = () => d.getElementById("pen") ? pe.firstElementChild : d.querySelector("main");
    d.getElementById("k").addEventListener("click", () => { if (icte && !d.getElementById("ic").checked) return; kayitta = ar.checked; if (!ilgisiz) pe.remove(); d.getElementById("liste").innerHTML = "<p>" + ADR.adres + " " + ADR.mahalle + " " + ADR.ilce + "/" + ADR.il + "</p>" + (magaza === "flo" ? "" : '<button type="button" id="g">Ödeme adımına geç</button>'); });
    p.basla(); for (let t = 0; t < 70 && !p.msj.some(m => /^(manual|pay)$/.test(m)) && !(onay && tur === "kosul" && ar.checked); t++) await bekle(500); await bekle(500);
    const yazan = (d.getElementById("dipbu-serit") || {}).textContent || "", sor = /zorunlu kutuları senin onayın|onayı senin kararın/.test(yazan), ad = magaza + ", " + tur + ", izin " + (onay ? "açık" : "kapalı");
    const iyi = icte || ilgisiz ? kay.n === 0 && sor && !ar.checked : kay.n === 1 && kayitta === false && sip.n === 0 && (magaza === "flo" ? !ar.checked && !sor : tur === "kosul" && onay ? ar.checked : !ar.checked && sor);
    bak("örtülü kutu: " + (icte ? "penceredeki zorunlu kutu yine sorulur" : ilgisiz ? "adres formu ilgisiz pencerenin arkasındaysa kutu atlanmaz" : "adres kaydedilir, sonra " + (magaza === "flo" ? "son onay kullanıcıya kalır" : tur === "kosul" && onay ? "kutu işaretlenir" : "kutu sorulur")) + " (" + ad + ")", iyi, "kaydet " + kay.n + " kutu " + ar.checked + " " + kayitta + " " + p.msj.join().slice(0, 200) + " " + yazan + kayit(p)); await son(p);
  })());
  // Konyalı Saat (25 Aralık, iPhone simülatörü): sipariş düğmesi ve sözleşme adres adımında da görünüyor; sözleşme sorulmaz, adres kaydedilip kart adımına varılır, "Ödemeyi onayla / tamamla"ya basılmaz
  for (const [magaza, dugme] of [["konyalisaat", "ÖDEMEYİ ONAYLA"], ["flo", "ÖDEMEYİ TAMAMLA"]]) for (const onay of [0, 1, undefined]) is.push((async () => {
    const p = odeme('<div id="adr"><label>Adres *<textarea name="address"></textarea></label><button type="button" id="k">Kaydet ve Devam Et</button></div><div id="kart" style="opacity:.3;pointer-events:none"><h3>Ödeme</h3><p>Devam etmek için iletişim, teslimat ve fatura bilgilerinizi tamamlayın</p></div><label><input type="checkbox" id="soz" required>Mesafeli Satış Sözleşmesi ve Ön Bilgilendirme Formu\'nu okudum, onaylıyorum</label><button type="button" id="son">' + dugme + "</button>", { store: magaza, dvm: 1, onay }), d = p.w.document, k = say(p, "#k"), sip = say(p, "#son"), soz = d.getElementById("soz");
    d.getElementById("k").addEventListener("click", () => { d.getElementById("adr").innerHTML = "<p>" + ADR.adres + " " + ADR.mahalle + " " + ADR.ilce + "/" + ADR.il + "</p>"; const c = d.getElementById("kart"); c.removeAttribute("style"); c.innerHTML = '<h3>Ödeme</h3><input name="cardnumber">'; });
    p.basla(); for (let t = 0; t < 70 && !p.msj.some(m => /^(manual|pay)$/.test(m)); t++) await bekle(500); await bekle(1500);
    bak("son onay kutusu adres adımını durdurmaz: " + magaza + ", izin " + (onay === undefined ? "sorulmamış" : onay ? "açık" : "kapalı"), k.n === 1 && sip.n === 0 && !soz.checked && p.msj.includes("pay") && !/senin onayın/.test((d.getElementById("dipbu-serit") || {}).textContent || ""), "kaydet " + k.n + " siparis " + sip.n + " kutu " + soz.checked + " " + p.msj.join().slice(0, 200) + " " + ((d.getElementById("dipbu-serit") || {}).textContent || "") + kayit(p)); await son(p);
  })());
  // İzin yokken durdu: işaretlemeden Devam et yeniden durur ve söyler; kullanıcı kutuyu işaretleyip Devam et deyince kart ekranına varılır, kutuya biz dokunmayız
  is.push((async () => {
    const run = "izd", c = { run, store: "madamecoco", dvm: 1, onay: 0 }, tam = d2 => Object.assign({ cart: "/sepet", basla: "pay", items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }, c, { devam: d2 });
    const p = odeme('<form><label>Adres *<textarea name="address"></textarea></label><label><input type="checkbox" id="ay" required>Aydınlatma metnini ve kullanım sözleşmesini okudum, kabul ediyorum</label><button type="button">Devam Et</button></form>', c), d = p.w.document, b = say(p, "button"), ay = d.getElementById("ay"), dur = () => p.msj.filter(m => m === "manual").length; let tik = 0; ay.addEventListener("click", () => tik++);
    d.querySelector("button").addEventListener("click", () => { if (ay.checked) d.querySelector("form").outerHTML = '<h2>Ödeme</h2><form><input name="cardnumber"></form>'; });
    const bek = async f => { for (let t = 0; t < 40 && !f(); t++) await bekle(500); return f(); };
    p.w.fetch = u => Promise.resolve({ status: 200, ok: true, clone() { return this; }, text: () => Promise.resolve(JSON.stringify(/baskets\/basket/.test(u) ? { basket: { basketitem_set: [{ product: { pk: 5 } }] } } : { product: { pk: 5 } })) });      // sepetteki ürün mağazanın servisinde doğru
    p.basla(); const ilk = await bek(() => dur() === 1); p.w.DIPBU_DRV(tam(1)); const iki = await bek(() => dur() === 2);
    bak("izin yok: işaretlemeden Devam et yeniden durur ve söyler", ilk && iki && b.n === 0 && !ay.checked && /zorunlu kutuları senin onayın/.test(d.body.textContent), b.n + " " + p.msj.join().slice(0, 200) + kayit(p));
    ay.checked = true; p.w.DIPBU_DRV(tam(2)); const son1 = await bek(() => /kart adimi/.test(kayit(p)));
    bak("izin yok: kullanıcı kutuyu işaretleyip Devam et deyince karta varılır", son1 && b.n === 1 && tik === 0, b.n + " " + tik + " " + p.msj.join().slice(0, 200) + kayit(p)); await son(p);
  })());
  // Madame Coco (25 Aralık): üyeliksiz düğmeye basıldı, sayfa giriş ekranında kaldı, ekranda hiçbir yazı yoktu. Nedeni işaretlenmemiş onaysa o, değilse ne yapılacağı yazılır
  for (const [ad, kutu, basis, soz] of [["zorunlu veri onayı", '<label><input type="checkbox" id="rz" required>Kişisel verilerimin yurt dışına aktarılmasını kabul ediyorum</label>', 0, /Yurt dışına veri aktarımı onayı senin kararın/],
    ["zorunlu görünmeyen veri onayı", '<label><input type="checkbox" id="rz">Kişisel verilerimin yurt dışına aktarılmasını kabul ediyorum</label>', 1, /Yurt dışına veri aktarımı onayı senin kararın/],
    ["nedeni bilinmiyor", "", 1, /giriş ekranı geçilmedi\. “Üye olmadan devam et” düğmesine sen bas, olmazsa giriş yap\. Sonra Devam et'e bas\./]]) is.push((async () => {
    const p = odeme('<form id="g"><label>E-posta<input name="email" type="email"></label><label>Şifre<input type="password" name="pw"></label><button type="button">Giriş Yap</button></form><form id="m"><label>E-posta<input name="user_email" type="email"></label><label>Telefon<input name="phone" type="tel"></label>' + kutu + '<button type="button" id="b">Üye olmadan devam et</button></form>', { store: "madamecoco", dvm: 1 }), d = p.w.document; let n = 0; d.getElementById("b").addEventListener("click", () => n++);
    p.basla(); for (let t = 0; t < 70 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("üyeliksiz ekranda kalındı, " + ad, (basis ? n >= 1 && n <= 2 : n === 0) && p.msj.includes("manual") && soz.test((d.getElementById("dipbu-serit") || {}).textContent) && !(d.getElementById("rz") || {}).checked, n + " " + p.msj.join(",").slice(0, 200) + " " + (d.getElementById("dipbu-serit") || {}).textContent + " " + kayit(p)); await son(p);
  })());
  // Hiçbir durumda yazısız durulmaz
  is.push((async () => {
    const p = odeme("<main><h2>Teslimat</h2></main>", { store: "x", dvm: 1 }); p.basla(); for (let t = 0; t < 70 && !p.msj.includes("manual"); t++) await bekle(500);
    bak("yapılacak iş bulunamadı: ne yapılacağı yazılır", /Bu adımı mağazanın sayfasında tamamla/.test((p.w.document.getElementById("dipbu-serit") || {}).textContent), p.msj.join(",") + " " + kayit(p)); await son(p);
  })());
  // FLO (25 Aralık): mağazanın üstteki pembe hata yazısı şeridin altında kalıyordu. Şerit yazının altına iner, yazı gidince döner; sıradan yazı ve form onu oynatmaz
  is.push((async () => {
    const K = (t, b) => () => ({ left: 0, right: 390, width: 390, top: t, bottom: b, height: b - t });
    const p = odeme('<div class="alert-danger" id="h">Telefon numarası geçerli değil</div><div id="pm" style="background-color:rgb(253,226,226)">Adres kaydedilemedi, bilgileri kontrol et</div><p id="n">Teslimat bilgileri burada yazıyor</p>', { store: "flo" }), w = p.w, d = w.document, h = d.getElementById("h"), pm = d.getElementById("pm");
    w.innerWidth = 390; w.innerHeight = 800; Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", { get() { return 60; } });
    h.getBoundingClientRect = K(10, 50); pm.getBoundingClientRect = K(20, 90); d.getElementById("n").getBoundingClientRect = K(10, 50); d.elementsFromPoint = () => [d.getElementById("n")];
    p.basla(); const ust = () => (d.getElementById("dipbu-serit") || { style: {} }).style.top; for (let t = 0; t < 70 && !p.msj.includes("manual"); t++) await bekle(500); await bekle(600); const a1 = ust();
    d.elementsFromPoint = () => [pm]; await bekle(1500); const a2 = ust(); h.remove(); pm.remove(); d.elementsFromPoint = () => [d.getElementById("n")]; await bekle(1500);
    bak("mağazanın hata yazısı şeridin altında kalmaz", a1 === "58px" && a2 === "98px" && ust() === "8px", a1 + " " + a2 + " " + ust()); await son(p);
  })());
  /* Yanlış ürün (Madame Coco, 25 Aralık): "Belle King Size Plus" istendi, "KING" düğmesi Plus'sız eşine geçirdi, sepete o girdi ve ödemeye geçildi */
  const PLUS = "Belle King Size Plus Pamuklu Lastikli Bambu Çarşaf - Açık Mürdüm", ESI = "Belle King Size Pamuklu Lastikli Bambu Çarşaf - Açık Mürdüm", PU = "https://magaza.test/belle-king-size-plus-carsaf-crsf34-395/", EU = "/belle-king-size-carsaf-crsf33-395/";
  for (const [mgz, ad, basar, eklenir] of [["madamecoco", "Madame Coco: ölçü düğmesine basılmaz, doğru ürün eklenir", 0, 1], ["x", "başka mağaza: düğme başlığı başka ürüne çevirirse eklenmez", 1, 0]]) is.push((async () => {
    const run = "py" + mgz, p = sayfa(PU, "<main><h1>" + PLUS + '</h1><div class="size-options">Ebat<button type="button" id="k">KING</button><button type="button">KING PLUS</button></div><button type="button" id="e">Sepete ekle</button><p id="m"></p></main>', yazi), d = p.w.document; let k = 0, girdi = "";
    d.getElementById("k").addEventListener("click", () => { k++; setTimeout(() => { d.querySelector("h1").textContent = ESI; }, 1300); }); d.getElementById("e").addEventListener("click", () => { girdi = d.querySelector("h1").textContent; d.getElementById("m").textContent = "Ürün sepete eklendi"; });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: mgz, dvm: 1, cart: "/sepet", hold: 1, items: [{ u: PU, sz: "King size", n: PLUS }], addr: ADR }); await bekle(7000);
    bak(ad, (k > 0) === !!basar && girdi === (eklenir ? PLUS : ""), k + " " + girdi + " " + kayit(p)); await son(p);
  })());
  // Sepet denetimi: ad ve adres birebir olmalı. Eşi, benzeri ya da yalnız "son incelediklerin" bölümündeki bağlantı kanıt sayılmaz; doğru sepet durdurulmaz
  { const sat = (u, ad) => '<div class="satir"><a href="' + u + '">' + ad + '</a>\n<span>Boyut: King Size</span>\n<b>607,49 TL</b></div>', PP = new URL(PU).pathname;
    for (const [ad, ic, gecer, ek] of [
      ["Plus'sız eşi", sat(EU, ESI), 0], ["eşinin adı istenenin devamı (Plus istenmedi, girdi)", sat("/belle-king-size-carsaf-crsf33-395-plus/", ESI + " Plus"), 0, { u: "https://magaza.test" + EU, n: ESI }],
      ["yanlış ürün sepette, doğrusu son incelediklerinde", sat(EU, ESI) + '<section><h3>Son İncelediklerin</h3><div><a href="' + PP + '">' + PLUS + "</a></div></section>", 0],
      ["birebir adres", sat(PP, "Çarşaf"), 1], ["adresin sonunda beden numarası", sat(PP.slice(0, -1) + "-57833", "Çarşaf"), 1], ["yalnız ad, birebir", sat("/u/1", PLUS), 1], ["ad mağaza adı ve bedenle yazıyor", sat("/u/1", "Magaza " + PLUS + " King Size"), 1],
      ["öneri bölümü olsa da satır doğru", sat(PP, PLUS) + '<section><h3>Benzer Ürünler</h3><a href="' + EU + '">' + ESI + "</a></section>", 1], ["\"sana özel\" indirim yazısı satırı gizlemez", "<p>Sana özel 250 TL indirim</p>" + sat(PP, PLUS), 1]]) is.push((async () => {
      const run = "pz" + Math.random(), it = Object.assign({ u: PU, sz: "King size", n: PLUS }, ek || {}), p = sayfa("https://magaza.test/sepet", "<main>" + ic + '<input name="qty" value="1"><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/f">f</a><button id="og">Ödemeye geç</button></main>', yazi), og = say(p, "#og");
      p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1, seg: new URL(it.u).pathname.replace(/\//g, ""), h1: it.n }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
      const cfg = { run, store: "x", dvm: 1, cart: "/sepet", items: [it], addr: ADR }; p.w.DIPBU_DRV(cfg); for (let t = 0; t < 30 && !og.n && !p.msj.includes("cart") && !p.msj.includes("manual"); t++) await bekle(500);
      const y = (d => (d.getElementById("dipbu-serit") || {}).textContent)(p.w.document); bak("sepette ürün: " + ad, gecer ? og.n > 0 : og.n === 0 && /doğrulanamadı/.test(y), og.n + " " + y + " " + kayit(p));
      if (ad === "Plus'sız eşi") { p.w.DIPBU_DRV(Object.assign({ devam: "d1" }, cfg)); for (let t = 0; t < 20 && !og.n; t++) await bekle(500); bak("sepette ürün: kullanıcı görüp Devam et derse sürer", og.n > 0, kayit(p)); }
      await son(p);
    })());
  }
  // Akinon: mağazanın sepet servisindeki ürün numarası. Tutmuyorsa kesin durulur, tutuyorsa sayfada bağlantı görünmese de geçilir; eski uygulamanın servisle kurduğu sepet de denetlenir
  const servis = (w, sepet, urun, olay) => { let l = sepet.slice(); w.fetch = (u, o) => { u = String(u); if (o && o.method === "PUT") { olay && olay(o.body); l = l.filter(x => x !== JSON.parse(o.body).product); } const j = /baskets\/basket/.test(u) ? { basket: { basketitem_set: l.map(pk => ({ product: { pk } })) } } : /format=json/.test(u) ? { product: { pk: urun }, variants: [{ options: [{ label: "KING", product: { pk: 11 } }] }] } : {}; return Promise.resolve({ status: 200, ok: true, clone() { return this; }, text: () => Promise.resolve(JSON.stringify(j)) }); }; };
  for (const [ad, pk, gecer, pay] of [["başka ürün", 11, 0], ["doğru ürün", 22, 1], ["eski uygulama, başka ürün", 11, 0, 1]]) is.push((async () => {
    const run = "ak" + Math.random(), p = sayfa("https://magaza.test/" + (pay ? "orders/checkout" : "baskets/basket/"), '<main><div class="satir"><p>Çarşaf</p><b>742,49 TL</b></div><input name="qty" value="1"><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/f">f</a><button id="og">' + (pay ? "Üye olmadan devam et" : "Ödemeye geç") + "</button></main>", w => { yazi(w); servis(w, [pk], 22); }), og = say(p, "#og");
    if (!pay) p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV(Object.assign({ run, store: "madamecoco", dvm: 1, cart: "/baskets/basket/", items: [{ u: PU, sz: "King size", n: PLUS }], addr: ADR }, pay ? { basla: "pay" } : {})); for (let t = 0; t < 30 && !og.n && !p.msj.includes("manual"); t++) await bekle(500);
    bak("mağazanın sepet servisi: " + ad, gecer ? og.n > 0 : og.n === 0 && p.msj.includes("manual") && /başka ürün girdi/.test(p.w.document.body.textContent), og.n + " " + p.msj.join(",").slice(0, 200) + " " + kayit(p)); await son(p);
  })());
  // Madame Coco (28 Aralık): sepet servisi yanıt vermedi, ürün denetimi atlanıp ödemeye geçiliyordu. Kart adımında kanıt yoksa durulur; geç gelen yanıt "başka ürün" derse yine durulur
  for (const [ad, pk, gec, kart] of [["hiç yanıt yok", 22, 0, 0], ["geç yanıt, doğru ürün", 22, 5000, 1], ["geç yanıt, başka ürün", 11, 5000, 0]]) is.push((async () => {
    const run = "ag" + Math.random(), p = sayfa("https://magaza.test/orders/checkout", '<main><p>Kart bilgileri</p><input name="card_number" autocomplete="cc-number"><input name="cvv" autocomplete="cc-csc"></main>', w => { yazi(w); servis(w, [pk], 22); const f = w.fetch; w.fetch = (u, o) => gec ? new Promise(r => setTimeout(r, gec)).then(() => f(u, o)) : new Promise(() => {}); });
    p.w.sessionStorage.setItem("dipbuCo", "1"); p.w.DIPBU_DRV({ run, store: "madamecoco", dvm: 1, basla: "pay", cart: "/baskets/basket/", items: [{ u: PU, sz: "King size", n: PLUS }], addr: ADR }); for (let t = 0; t < 110 && !p.msj.includes("pay") && !p.msj.includes("manual"); t++) await bekle(500);
    const y = (p.w.document.getElementById("dipbu-serit") || {}).textContent || ""; bak("servis gecikince: " + ad, kart ? p.msj.includes("pay") : !p.msj.includes("pay") && (gec ? /başka ürün girdi/ : /doğrulanamadı/).test(y), p.msj.join(",").slice(0, 200) + " " + y + " " + kayit(p)); await son(p);
  })());
  // FLO (28 Aralık): e-postayla üye girişinin düğmesine basılmaz, üyeliksiz yola geçilir
  is.push((async () => {
    const p = odeme('<form><label>E-posta<input name="email" type="email"></label><button type="submit" id="gir">Giriş Yap</button></form><div id="mis" style="cursor:pointer">Üye olmadan devam et</div>', { store: "flo" }), g = say(p, "#gir"), m = say(p, "#mis"); p.w.document.querySelector("form").addEventListener("submit", e => e.preventDefault()); p.basla();
    for (let t = 0; t < 24 && !m.n; t++) await bekle(500); bak("FLO: giriş düğmesine değil üyeliksiz devama basılır", m.n > 0 && g.n === 0, g.n + "/" + m.n + " " + kayit(p)); await son(p);
  })());
  // Dolu sepet: servis varsa onunla; yoksa "Sepeti Boşalt" ve sorusu. Favori simgesine basılmaz, işe yaramayan düğmede ısrar edilmez
  is.push((async () => {
    const run = "bs1", sil = [], p = sayfa("https://magaza.test/baskets/basket/", "<main>Çarşaf 607,49 TL</main>", w => { yazi(w); servis(w, [11, 12], 22, b => sil.push(b)); });
    p.w.DIPBU_DRV({ run, store: "madamecoco", cart: "/baskets/basket/", hold: 1, items: [{ u: PU, sz: "" }], addr: ADR }); for (let t = 0; t < 20 && !p.w.__dipbuNext; t++) await bekle(500);
    bak("dolu sepet: servisle boşaltılır, sonra ürüne geçilir", sil.length === 2 && p.w.__dipbuNext === PU, sil.length + " " + p.w.__dipbuNext + " " + kayit(p)); await son(p);
  })());
  for (const tur of ["pencere", "tarayıcı sorusu"]) is.push((async () => {
    const run = "bs" + tur, p = sayfa("https://magaza.test/sepet", '<main><div class="urun"><img src="a.jpg"><span>607,49 TL</span><button id="f" class="basket-item-btn"><i class="icon-heart"></i></button><button id="b" class="basket-delete-all">Sepeti Boşalt</button></div></main>', yazi), d = p.w.document; let fav = 0; const bos = () => { d.querySelector("main").innerHTML = "Sepetiniz boş"; };
    d.getElementById("f").addEventListener("click", () => fav++); d.getElementById("b").addEventListener("click", () => { if (tur === "pencere") setTimeout(() => { const m = d.createElement("pz-modal"); m.innerHTML = "<button>Evet, boşalt</button>"; m.firstChild.addEventListener("click", () => { m.remove(); bos(); }); d.body.appendChild(m); }, 1200); else if (p.w.confirm("Emin misiniz?")) bos(); });
    p.w.DIPBU_DRV({ run, store: "x", cart: "/sepet", hold: 1, items: [{ u: PU, sz: "" }], addr: ADR }); for (let t = 0; t < 40 && !p.w.__dipbuNext; t++) await bekle(500);
    bak("dolu sepet: Sepeti Boşalt, " + tur, p.w.__dipbuNext === PU && !fav, fav + " " + kayit(p)); await son(p);
  })());
  // Üyeliksiz düğmesi yalnız dokunuş olayını dinliyorsa ikinci basışta geçilir
  is.push((async () => {
    const p = odeme('<form><label>Şifre<input type="password"></label><button type="button">Giriş Yap</button></form><div id="m"><button type="button" id="b"><span>Üye olmadan devam et</span></button></div>', { store: "madamecoco" }), d = p.w.document; let ok = 0; d.getElementById("b").addEventListener("mousedown", () => { ok++; d.body.innerHTML = '<form><label>Adres<textarea name="address"></textarea></label></form>'; });
    p.basla(); for (let t = 0; t < 40 && !ok; t++) await bekle(500); bak("üyeliksiz: click boşa giderse dokunuş sırasıyla basılır, basılan öğe kayda yazılır", ok === 1 && /basildi: uye olmadan devam et \[BUTTON/.test(kayit(p)), ok + " " + kayit(p)); await son(p);
  })());
  // Madame Coco (25 Aralık, Mac): dinleyen öğe içteki SPAN, onay düğmesi "Evet, hepsini sil"; adres penceresinin düğmesi "EKLE", arkadaki sekme kapalı
  is.push((async () => {
    const run = "mcb", p = sayfa("https://magaza.test/sepet", '<main><div class="urun"><img src="a.jpg"><span>742,49 TL</span><div class="basket-items__header -right"><span id="b" class="js-basket-delete">Sepeti Boşalt</span></div></div></main>', yazi), d = p.w.document;
    d.addEventListener("click", ev => { if (ev.target.id === "b") { const m = d.createElement("div"); m.className = "x"; m.innerHTML = "<p>Tüm ürünleri kaldırmak istediğinize emin misiniz?</p><button id=ev>Evet, hepsini sil</button>"; d.body.appendChild(m); } if (ev.target.id === "ev") d.body.innerHTML = "Sepetiniz boş"; });
    p.w.DIPBU_DRV({ run, store: "x", cart: "/sepet", hold: 1, items: [{ u: PU, sz: "" }], addr: ADR }); for (let t = 0; t < 30 && !p.w.__dipbuNext; t++) await bekle(500);
    bak("Madame Coco: Sepeti Boşalt içteki öğeden, hepsini sil onayıyla", p.w.__dipbuNext === PU && (kayit(p).match(/sil dugmesine/g) || []).length === 1, kayit(p)); await son(p);
  })());
  is.push((async () => {
    const p = odeme('<button id="t" class="checkout__step-button js-tab" disabled>Ödeme adımına geç</button><div><input name="coupon_code"><button type="button" id="ku">Ekle</button></div><div class="address-modal"><form><label>Adres *<textarea name="address"></textarea></label><button type="button" id="k">EKLE</button></form></div>', { store: "madamecoco" }), d = p.w.document, k = say(p, "#k"), ku = say(p, "#ku"), t0 = say(p, "#t");
    p.basla(); for (let t = 0; t < 30 && !k.n; t++) await bekle(500); bak("adres penceresinin EKLE düğmesine basılır, kapalı sekmeye ve kupona basılmaz", k.n > 0 && !ku.n && !t0.n, [k.n, ku.n, t0.n].join() + " " + kayit(p)); await son(p);
  })());
  is.push((async () => {
    const p = odeme('<form><label>Şifre<input type="password"></label><button type="button">Giriş Yap</button></form><div id="m" class="auth-forms__redirect" style="cursor:pointer"><span id="b" class="js-continue-wo-register">Üye olmadan devam et</span></div>', { store: "madamecoco" }), d = p.w.document; let ok = 0; d.addEventListener("click", ev => { if (ev.target.id === "b") { ok++; d.body.innerHTML = '<form><label>Adres<textarea name="address"></textarea></label></form>'; } });
    p.basla(); for (let t = 0; t < 40 && !ok; t++) await bekle(500); bak("üyeliksiz: ilk basış içteki öğeye", ok === 1 && (kayit(p).match(/basildi: uye olmadan/g) || []).length === 1, ok + " " + kayit(p)); await son(p);
  })());
  is.push((async () => {
    const run = "cb", p = sayfa("https://magaza.test/sepet", '<main><div class="satir"><a href="/baska-renk-carsaf-crsf99-111/">' + PLUS + '</a><b>742 TL</b></div><input name="qty" value="1"><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/f">f</a><button id="og">Ödemeye geç</button></main>', yazi), og = say(p, "#og");
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); p.w.DIPBU_DRV({ run, store: "x", dvm: 1, cart: "/sepet", items: [{ u: PU, sz: "", n: PLUS }], addr: ADR }); for (let t = 0; t < 24 && !og.n && !p.msj.includes("cart"); t++) await bekle(500);
    bak("aynı adlı, adresi başka ürün kanıt sayılmaz", og.n === 0 && /doğrulanamadı/.test(p.w.document.body.textContent), kayit(p)); await son(p);
  })());
  // Columbia (23 Aralık): tek ürünün bedeni bulunamadı, sepet sayfası "boş" yazmıyor. Ödemeye geçilmez, neden yazılır
  is.push((async () => {
    const run = "clb", p = sayfa("https://magaza.test/basket", '<main><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/e">e</a><a href="/f">f</a><button id="og">Ödemeye geç</button></main>', yazi), og = say(p, "#og");
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "err", err: "Bu beden mağazanın sayfasında bulunamadı", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} })); p.w.DIPBU_DRV({ run, store: "columbia", dvm: 1, cart: "/basket", items: [{ u: PU, sz: "36", n: "Kadın Pantolon" }], addr: ADR }); for (let t = 0; t < 30 && !og.n && !p.msj.includes("manual"); t++) await bekle(500);
    bak("hiç eklenemedi: ödemeye geçilmez, beden bulunamadı yazar", og.n === 0 && /Bu beden mağazanın sayfasında bulunamadı/.test((p.w.document.getElementById("dipbu-serit") || {}).textContent), og.n + " " + p.msj.join(",").slice(0, 200) + kayit(p)); await son(p);
  })());
  // FLO: mağaza telefonu kabul etmedi; "adresini kontrol et" değil telefon söylenir
  is.push((async () => {
    const p = odeme('<form><label>Adres *<textarea name="address"></textarea></label><label>Telefon<input name="phone" type="tel"></label><p id="h"></p><button type="button" id="k">Adresi Kaydet</button></form>', { store: "flo", dvm: 1 }), d = p.w.document; d.getElementById("k").addEventListener("click", () => { d.getElementById("h").textContent = "Lütfen geçerli bir telefon numarası giriniz."; });
    p.basla(); for (let t = 0; t < 60 && !p.msj.includes("manual"); t++) await bekle(500); const y = (d.getElementById("dipbu-serit") || {}).textContent; bak("mağaza telefonu kabul etmedi: telefon söylenir", /telefon numaranı kabul etmedi/.test(y), y + " " + kayit(p)); await son(p);
  })());
  // Üyeliksiz yazısı yalnız başlıksa (tıklanır değilse) yol sayılmaz: üyelik isteyen mağaza yine tanınır
  is.push((async () => {
    const p = odeme('<h3>Üye olmadan devam et</h3><button type="button">Giriş Yap</button><button type="button">Üye Ol</button><form><input type="password" name="pw"></form>'); p.basla(); for (let t = 0; t < 16 && !p.msj.includes("login"); t++) await bekle(500);
    bak("tıklanmayan üyeliksiz başlığı giriş duvarını gizlemez", p.msj.includes("login"), p.msj.join(",")); await son(p);
  })());
  // Sepet boşken "son incelediklerin" ürünü sepette göstermez: bir kez yeniden eklenir, yine boşsa "eklenemedi" yazılır
  for (const once of [0, 1]) is.push((async () => {
    const run = "bk" + once, p = sayfa("https://magaza.test/sepet", '<main><p>Sepetiniz boş</p><h3>Son İncelediklerin</h3><a href="https://magaza.test/urun-1"><img src="a.jpg">Eldiven</a><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/e">e</a></main>', yazi);
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", yenidenEkle: once, it: [{ st: "ok?", err: "", nav: 1 }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "sportive", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "", n: "Eldiven" }], addr: ADR }); for (let t = 0; t < 40 && !p.w.__dipbuNext && !p.msj.includes("bos"); t++) await bekle(500);
    bak("boş sepet, " + (once ? "ikinci kez: eklendi denmez" : "ilk kez: yeniden eklenir"), once ? p.msj.includes("bos") && /eklenemedi/i.test(p.w.document.body.textContent) && !/1 tanesi sepette/.test(p.w.document.body.textContent) : p.w.__dipbuNext === "https://magaza.test/urun-1", p.msj.join(",").slice(0, 200) + " " + p.w.__dipbuNext + " " + kayit(p)); p.w.close();
  })());
  // Sepete ekle düğmesi yok ve ürün tükenmiş: nedeni söylenir
  is.push((async () => {
    const run = "tk", p = sayfa("https://magaza.test/urun-1", '<main><h1>Önlük</h1><button disabled>Tükendi</button></main>', yazi); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "tac", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); for (let t = 0; t < 30 && !p.w.__dipbuNext; t++) await bekle(500);
    bak("tükenen ürün: nedeni yazılır", /Mağazada tükenmiş/.test(kayit(p)), kayit(p)); p.w.close();
  })());
  for (const [yz, bekle_] of [["Seçtiğin beden şu an stoklarımızda yok", 1], ["Stoklarımızdaki ürünler 2 günde kargoda", 0]]) is.push((async () => {
    const run = "sy" + bekle_, p = sayfa("https://magaza.test/urun-1", '<main><h1>Eldiven</h1><p>' + yz + '</p><button>Sepete Ekle</button></main>', yazi); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "puma", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); const iste = () => JSON.parse(p.w.sessionStorage.getItem("dipbuDrv") || "{}").it || [{}]; for (let t = 0; t < 40 && !p.w.__dipbuNext && !/err|ok/.test(iste()[0].st); t++) await bekle(500);
    bak("yanıtsız ekleme, sayfada \"" + yz + "\": " + (bekle_ ? "stokta yok denir" : "stok hatası denmez"), /stokta kalmamış/.test(JSON.stringify(iste())) === !!bekle_ && /err|ok/.test(iste()[0].st), JSON.stringify(iste()) + kayit(p)); p.w.close();
  })());
  // Puma (1 Ocak): mağaza eklemeyi reddeder, nedenini sonradan yazar; "Mağaza sepete eklemedi" yerine neden söylenir, yazı yoksa neden uydurulmaz
  for (const [yz, stok] of [["Stoklarımızda istediğin adette mevcut değil.", 1], ["Bir sorun oluştu.", 0], ["Stoklarımızda binlerce ürün var, mağaza kartın hesabında mevcut değil.", 0]]) is.push((async () => {
    const run = "rd" + stok + yz.length, p = sayfa("https://magaza.test/urun-1", '<main><h1>Eldiven</h1><button>Sepete Ekle</button></main>', yazi); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.fetch = async () => ({ status: 400, clone() { return { text: async () => "" }; } });
    p.w.document.querySelector("button").addEventListener("click", () => { p.w.fetch("/checkout/cart/add", { method: "POST" }); setTimeout(() => { const e = p.w.document.createElement("div"); e.textContent = yz; p.w.document.body.appendChild(e); }, 2200); });
    p.w.DIPBU_DRV({ run, store: "puma", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "" }], addr: ADR }); const iste = () => JSON.parse(p.w.sessionStorage.getItem("dipbuDrv") || "{}").it || [{}]; for (let t = 0; t < 40 && !/err|ok/.test(iste()[0].st); t++) await bekle(500);
    bak("mağaza reddetti, sayfada \"" + yz + "\": " + (stok ? "stokta yok denir" : "stok nedeni uydurulmaz"), iste()[0].st === "err" && (iste()[0].err === "Mağazada stokta kalmamış") === !!stok && (stok || /^Mağaza sepete eklemedi/.test(iste()[0].err)), JSON.stringify(iste())); p.w.close();
  })());
  // Dagi havlusu (1 Ocak): ölçü ürünün adında, mağazada tek varyant "Turkuaz / ST"; düğme istek göndermiyor. Yalnız tek varyant ve aynı ölçüde servisle, bir kez eklenir
  for (const [durum, ekler, son, o = {}] of [["tek varyant", 1, "ok"], ["iki varyant: dokunulmaz", 0, "ok?", { iki: 1 }], ["mağazadaki adda başka ölçü: dokunulmaz", 0, "ok?", { ad: "Kadife Havlu 50X85" }], ["tükenmiş", 0, "err", { yok: 1 }], ["geç eklenmiş: iki kez eklenmez", 0, "ok", { var0: 1 }], ["sepet okunamıyor: dokunulmaz", 0, "ok?", { kor: 1 }], ["istek hâlâ yolda: dokunulmaz", 0, "ok?", { yolda: 1 }], ["düğme çalışıyor: servise gidilmez", 0, "ok", { calisir: 1 }]]) is.push((async () => {
    const run = "dh" + durum.length, yol = "https://magaza.test/products/turkuaz-kadife-havlu-80x150-25sm57032uk_374", p = sayfa(yol, '<main><h1>Turkuaz Kadife Havlu 80X150</h1><button>Sepete Ekle</button></main>', yazi); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    let sepet = o.var0 ? [{ id: 7, variant_id: 7 }] : [], post = [], bas = 0; p.w.Shopify = {};
    const yanit = (s, j) => ({ status: s, json: async () => j, text: async () => JSON.stringify(j), clone() { return this; } });
    p.w.fetch = async (u, q) => { u = String(u);
      if (/\/cart\/add/.test(u)) { if (o.yolda) return new Promise(() => {}); if (o.calisir) return yanit(200, { id: 7, variant_id: 7 }); post.push(q.body); sepet.push({ id: 7, variant_id: 7 }); return yanit(200, { items: sepet }); }
      if (/\/cart\.js/.test(u)) return o.kor ? yanit(500, null) : yanit(200, { items: sepet });
      return yanit(200, { handle: "turkuaz-kadife-havlu-80x150-25sm57032uk_374", title: o.ad || "Turkuaz Kadife Havlu 80X150", variants: [{ id: 7, title: "Turkuaz / ST", available: !o.yok }].concat(o.iki ? [{ id: 8, title: "Turkuaz / XL", available: true }] : []) }); };
    p.w.document.querySelector("button").addEventListener("click", () => { bas++; if (o.yolda || o.calisir) p.w.fetch("/cart/add.js", { method: "POST" }); });
    p.w.DIPBU_DRV({ run, store: "dagi", cart: "/cart", hold: 1, items: [{ u: yol, sz: "80x150 cm", n: "Turkuaz Kadife Havlu" }], addr: ADR }); const iste = () => JSON.parse(p.w.sessionStorage.getItem("dipbuDrv") || "{}").it || [{}]; for (let t = 0; t < 50 && !/err|ok/.test(iste()[0].st); t++) await bekle(500);
    bak("ölçüsü adında ürün, " + durum, bas === 1 && iste()[0].st === son && post.length === ekler && (!ekler || post[0] === '{"items":[{"id":7,"quantity":1}]}'), bas + " " + post + JSON.stringify(iste()) + (p.w.__dipbuLog || []).map(x => x.m || x.t || x).join("|")); p.w.close();
  })());
  is.push((async () => {
    const run = "dhy", yol = "https://magaza.test/products/turkuaz-kadife-havlu-80x150-25sm57032uk_374", p = sayfa(yol, '<main><h1>Turkuaz Kadife Havlu 80X150</h1><button class="addtocartbutton stckyaddtocart" id="y">Sepete Ekle</button><button id="a">Sepete Ekle</button></main>', yazi), bas = []; p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.document.querySelectorAll("button").forEach(b => b.addEventListener("click", () => bas.push(b.id)));
    p.w.DIPBU_DRV({ run, store: "dagi", cart: "/cart", hold: 1, items: [{ u: yol, sz: "80x150 cm", n: "Turkuaz Kadife Havlu" }], addr: ADR }); for (let t = 0; t < 30 && !bas.length; t++) await bekle(500);
    bak("Dagi havlusunda yapışkan düğmeye değil sayfadaki asıl düğmeye basılır", bas.join() === "a", bas.join()); p.w.close();
  })());
  // Sepet servisindeki son denetim: varyant "Turkuaz / ST"; adres ve addaki ölçü birebir aynıysa geçer
  for (const [durum, gecer, o = {}] of [["aynı ürün, aynı ölçü", 1], ["adda başka ölçü", 0, { ad: "Turkuaz Kadife Havlu 50X85" }], ["adres başka ürün", 0, { h: "havlu-80x150" }], ["beden sayfada seçilmişti", 0, { ol: "" }]]) is.push((async () => {
    const run = "dhs" + durum.length, seg = "turkuaz-kadife-havlu-80x150-25sm57032uk_374", p = sayfa("https://magaza.test/cart", '<main><h1>Sepetim</h1><div class="cart-item"><a href="/products/' + seg + '">Turkuaz Kadife Havlu 80X150</a>' + (o.ol === "" ? "<p>Beden: 80x150</p>" : "") + '<input name="qty" value="1"><b>749 TL</b></div><button id="og">Devam Et</button></main>', yazi); p.w.Shopify = {}; let og = 0; p.w.document.getElementById("og").addEventListener("click", () => og++);
    p.w.fetch = async () => ({ status: 200, clone() { return this; }, text: async () => "", json: async () => ({ currency: "TRY", total_price: 74995, item_count: 1, items: [{ id: 7, variant_id: 7, quantity: 1, handle: o.h || seg, product_title: o.ad || "Turkuaz Kadife Havlu 80X150", variant_options: ["Turkuaz", "ST"] }] }) });
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1, adOlcu: o.ol === "" ? "" : "80X150" }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    p.w.DIPBU_DRV({ run, store: "dagi", cart: "/cart", items: [{ u: "https://magaza.test/products/" + seg, sz: "80x150 cm", n: "Turkuaz Kadife Havlu" }], addr: ADR }); const g = () => (p.w.__dipbuLog || []).map(x => x.m || x.t || x).join("|"); for (let t = 0; t < 40 && !og && !/tutmuyor|tutmadi/.test(g()); t++) await bekle(500);
    bak("Dagi sepet servisi, " + durum + ": " + (gecer ? "geçer" : "ödemeye gidilmez"), gecer ? og === 1 : og === 0 && /tutmuyor/.test(g()), og + g()); p.w.close();
  })());
  // Ayakkabı Dünyası (1 Ocak): beden seçilince başlığa adda zaten yazan marka eklenir, ürün aynıdır ve eklenir; tek yeni söz başka üründür
  for (const [yeni_, ayni] of [["Provoq Bordo Provoq AD82 Bordo Cüzdan", 1], ["Siyah Bordo Provoq AD82 Bordo Cüzdan", 0], ["Bordo Provoq AD82 Cüzdan", 0]]) is.push((async () => {
    const run = "bs" + yeni_.length + ayni, p = sayfa("https://magaza.test/urun-1", '<main><h1>Bordo Provoq AD82 Bordo Cüzdan</h1><ul class="size-list"><li>STD</li></ul><button>Sepete Ekle</button></main>', yazi); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    let bas = 0; p.w.document.querySelector("li").addEventListener("click", () => { p.w.document.querySelector("h1").textContent = yeni_; }); p.w.document.querySelector("button").addEventListener("click", () => { bas++; });
    p.w.DIPBU_DRV({ run, store: "ayakkabidunyasi", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "STD", n: "Bordo Provoq AD82 Bordo Cüzdan" }], addr: ADR }); const iste = () => JSON.parse(p.w.sessionStorage.getItem("dipbuDrv") || "{}").it || [{}]; for (let t = 0; t < 40 && !bas && iste()[0].st !== "err"; t++) await bekle(500);
    bak("beden seçilince başlık \"" + yeni_ + "\": " + (ayni ? "aynı ürün, eklenir" : "başka ürün, eklenmez"), p.w.document.querySelector("h1").textContent === yeni_ && (ayni ? bas === 1 : bas === 0 && /başka bir ürüne geçti/.test(iste()[0].err)), bas + JSON.stringify(iste())); p.w.close();
  })());
  // Puma bitmiş bedeni listesinde hiç yazmaz: başka beden duruyorsa "stokta kalmamış"; yalnız adet kutusu varsa stok denmez
  for (const [kutu, stok] of [['<select name="super_attribute"><option value="">Seçiniz</option><option value="5">38</option><option value="6">39</option></select>', 1], ['<select name="qty"><option value="10">10</option></select>', 0]]) is.push((async () => {
    const run = "pb" + stok, p = sayfa("https://magaza.test/urun-1", '<main><h1>Snowbae Bot</h1><div class="product-options"><label>Beden</label>' + kutu + '</div><button>Sepete Ekle</button></main>', yazi); p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 0, step: "add", it: [{ st: "", err: "", nav: 1, yeni: 1 }], cnav: 0, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    let bas = 0; p.w.document.querySelector("button").addEventListener("click", () => { bas++; });
    p.w.DIPBU_DRV({ run, store: "puma", cart: "/sepet", hold: 1, items: [{ u: "https://magaza.test/urun-1", sz: "40", n: "Snowbae Bot" }], addr: ADR }); const iste = () => JSON.parse(p.w.sessionStorage.getItem("dipbuDrv") || "{}").it || [{}]; for (let t = 0; t < 60 && iste()[0].st !== "err"; t++) await bekle(500);
    bak("Puma'da listede olmayan beden, " + (stok ? "başka beden var: stokta kalmamış" : "yalnız adet kutusu: bulunamadı"), !bas && iste()[0].err === (stok ? "Bu beden mağazada stokta kalmamış" : "Bu beden mağazanın sayfasında bulunamadı"), bas + JSON.stringify(iste())); p.w.close();
  })());
  // Koton kot: bel ve boy ayrı seçenek ("31" + "32"), Dipbu'da "31/32". Siteden gelen düzeltme (data/campaigns.js) tek bedene çevirir; başka renk ve başka ürünün bedeni alınmaz
  is.push((async () => {
    const acilan = [], SC = { open: async o => { acilan.push(o); }, addListener: () => {} }, W = { Capacitor: { Plugins: { StoreCart: SC } } };
    new Function("window", fs.readFileSync(path.join(__dirname, "../data/campaigns.js"), "utf8"))(W);
    const ur = (pk, b, l, r, var_) => ({ pk, in_stock: var_ !== false, stock: var_ === false ? 0 : 3, absolute_url: "/p" + pk + "/", attributes: { integration_size_id: b, integration_secondary_size_id: l, integration_color_desc: r || "MAVI" } });
    const sf = (p, bl, ll) => ({ product: p, variants: [{ attribute_key: "integration_secondary_size_id", options: ll.map(x => ({ label: x.attributes.integration_secondary_size_id, product: x })) }, { attribute_key: "integration_color_desc", options: [{ label: "GRI", product: ur(99, "31", "32", "GRI") }] }, { attribute_key: "integration_size_id", options: bl.map(x => ({ label: x.attributes.integration_size_id, product: x })) }] });
    const a = ur(1, "30", "30"), b = ur(2, "31", "30", "", false), c = ur(3, "31", "32"), d = ur(4, "30", "32"), alinan = [];
    const j = await W.DIPBU_YAMA.birlestir(sf(a, [a, b], [a, c]), async u => { alinan.push(u); return sf(c, [d, c], [a, c]); }), o = {}; ((j && j.variants[0].options) || []).forEach(x => { o[x.label] = x.product.pk + (x.is_selectable ? "" : " yok"); });
    bak("Koton kot: bel/boy tek bedene çevrilir", JSON.stringify(o) === '{"30/30":"1","31/32":"3","31/30":"2 yok","30/32":"4"}' || o["31/32"] === "3" && o["30/32"] === "4" && o["31/30"] === "2 yok" && o["30/30"] === "1" && Object.keys(o).length === 4, JSON.stringify(o) + " " + alinan);
    const tek = await W.DIPBU_YAMA.birlestir({ product: { pk: 1, attributes: {} }, variants: [{ attribute_key: "integration_size_id", options: [{ label: "M", product: { pk: 1 } }] }] }, async () => null);
    bak("tek beden seçenekli ürüne dokunulmaz", tek === null, JSON.stringify(tek));
    SC.open({ cart: 'await fetch("/u?format=json"); return JSON.stringify({ items: [{ u: "/a", n: "Kot", sz: "31/32", err: "Stokta kalmamış" }, { u: "/b", ok: true }] });', url: "x" }); SC.open({ cart: "return 1;" });
    const D = {}, w = { fetch: async () => new Response("{}") }, r = await new (Object.getPrototypeOf(async function () {}).constructor)("window", "sessionStorage", "fetch", acilan[0].cart)(w, { setItem: (k, v) => { D[k] = v; }, removeItem: k => { delete D[k]; } }, u => w.fetch(u));
    bak("hızlı sepet: eksik ürün ödeme ekranına bırakılır, öteki mağazaların betiği değişmez", /"ok":true/.test(r) && /31\/32/.test(D.dipbuEksik || "") && !/"\/b"/.test(D.dipbuEksik) && acilan[1].cart === "return 1;" && acilan[0].url === "x", r + " " + D.dipbuEksik);
  })());
  // Dipbu'da bedeni yazmayan ürün: mağazanın sepetinde gerçek beden yazıyorsa sorulur, "Devam et" sürdürür; "Standart" yazıyorsa ya da kullanıcı seçtiyse sorulmaz
  for (const [yazan, secti, sorar, adi = "Puma Çorap"] of [["L/XL", 0, 0, "Bornoz Seti L/XL Camel"], ["XL", 0, 1, "Bornoz Seti L/XL Camel"], ["M", 0, 1, "M Serisi Çorap"], ["43-46", 0, 1], ["L", 0, 1], ["Standart", 0, 0], ["43-46", 1, 0]]) is.push((async () => {
    const run = "tb" + yazan + secti + adi, p = sayfa("https://magaza.test/sepet", '<main><h1>Sepetim</h1><div class="cart-item"><a href="https://magaza.test/urun-sort-1"><img src="a.jpg">Puma Çorap</a>\n<p>Beden: ' + yazan + '</p>\n<input name="qty" value="1"><b>379 TL</b><button aria-label="Sil">Sil</button></div><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a><a href="/d">d</a><a href="/e">e</a><button id="og">Ödemeye geç</button></main>', yazi), og = say(p, "#og");
    p.w.sessionStorage.setItem("dipbuDrv", JSON.stringify({ run, i: 1, step: "cart", it: [{ st: "ok", err: "", nav: 1, secti }], cnav: 1, bnav: 0, bdeneme: 0, log: [], bas: {} }));
    const C = { run, store: "fitmoda", cart: "/sepet", dvm: 1, items: [{ u: "https://magaza.test/urun-sort-1", sz: "", n: adi }], addr: ADR };
    p.w.DIPBU_DRV(C); for (let t = 0; t < 40 && !og.n && !p.msj.includes("cart"); t++) await bekle(500);
    const y = (p.w.document.getElementById("dipbu-serit") || {}).textContent || "", ilk = og.n; if (sorar) { p.w.DIPBU_DRV(Object.assign({ devam: 1 }, C)); for (let t = 0; t < 40 && !og.n; t++) await bekle(500); }
    bak("Dipbu'da bedeni yok (" + adi + "), sepette " + yazan + (secti ? " (kullanıcı seçti)" : "") + ": " + (sorar ? "sorulur, devam edince geçilir" : "sorulmaz"), sorar ? ilk === 0 && y.indexOf(adi + ": " + yazan) >= 0 && og.n > 0 : og.n > 0 && !/Mağazadaki beden/.test(y), ilk + "/" + og.n + " " + y + " " + p.msj.join() + kayit(p)); await son(p);
  })());
  // Mağazada durulurken tutar farkı, eksik ürün ve mağazadaki beden durma yazısının altında kalır
  is.push((async () => {
    const p = odeme('<form><label>Ad<input name="firstName"></label></form><p>Aynı telefon numarasına sahip aktif kullanıcı mevcut!</p>', { store: "gap" }, w => { w.sessionStorage.setItem("dipbuFark", "Mağaza tutarı 100 TL, Dipbu'da 90 TL"); w.sessionStorage.setItem("dipbuTek", "Mağazadaki beden\nÇorap: L"); w.sessionStorage.setItem("dipbuEksik", JSON.stringify([{ n: "Jean", sz: "31/30", err: "Stokta kalmamış" }])); }); p.basla(); for (let i = 0; i < 20 && !p.msj.includes("manual"); i++) await bekle(500);
    const y = (p.w.document.getElementById("dipbu-serit") || {}).textContent || ""; bak("durma yazısı tutar farkını örtmez", /kayıtlı\. Giriş yap\./.test(y) && /Dipbu'da 90 TL/.test(y) && /Çorap: L/.test(y) && /^Sepette 1 ürün eksik\.\s*Jean \(31\/30\)/.test(y) && p.w.document.getElementById("dipbu-serit").style.background.includes("rgb(122"), y); await son(p);
  })());
  // Rehberli mağazaya giden beden, uygulamanın kendi süzgecinden (bedenAyikla) geçerek kurulur: yer tutucu bedenden silinse de "tek beden" bilgisi gider
  { const m = fs.readFileSync(path.join(__dirname, "../assets/app.js"), "utf8"), k0 = m.indexOf("  const YER_TUTUCU = "), k = m.slice(k0, m.indexOf("\n  };", k0) + 5), l0 = m.indexOf("items: rows.map(") + 7, l = m.slice(l0, m.indexOf("})),", l0) + 3);
    const git = new Function("sz", "p", "c", "reh", 'const EVK = new Set(["ev"]);\n' + k + "\nconst x = JSON.parse(JSON.stringify(bedenAyikla({ u: '/a', n: 'A', p, sz }))), rows = [{ x: bedenAyikla(x), c: { sz: c } }]; return JSON.stringify((" + l + ")[0]);");
    for (const [ad, sz, p, c, reh, b] of [["ONESIZE çanta", ["ONESIZE"], "canta", "", 1, "OS,"], ["ONESIZE giyim", ["ONESIZE"], "triko", "", 1, "OS,"], ["OS", ["OS"], "taki", "OS", 1, "OS,1"], ["M çanta", ["M"], "canta", "M", 1, "M,1"], ["bedenli", ["S", "M"], "triko", "M", 1, "M,"],
      ["beden yazmayan giyim", [], "triko", "", 1, ","], ["STD giyim", ["STD"], "triko", "", 1, ","], ["öteki mağazada ONESIZE", ["ONESIZE"], "canta", "", 0, ","]]) {
      const o = JSON.parse(git(sz, p, c, reh)); bak("rehbere giden beden: " + ad, o.sz + "," + (o.bir || "") === b, JSON.stringify(o)); } }
  // Mağazanın başka yazdığı beden: tek uyan seçenek alınır, emin olunmayan alınmaz; paketteki betiğin ürün listesi (assets/app.js cartAutoGo) okunabiliyor
  is.push((async () => {
    const SC = { open: async o => { SC.o = o; }, addListener: () => {} }, W = { Capacitor: { Plugins: { StoreCart: SC } } }; new Function("window", fs.readFileSync(path.join(__dirname, "../data/campaigns.js"), "utf8"))(W);
    for (const [sz, l, b] of [["14-15 Yaş", ["12-13", "14-15"], "14-15 Yaş"], ["XS", ["XS7", "L 7"], "XS=XS7"], ["XL", ["XXL7", "L7"], ""], ["S", ["S7", "S9"], ""], ["XS", ["XS", "XS7"], ""], ["9-12 Yaş", ["9-12", "12-18 Ay"], ""], ["40", ["40.5"], ""], ["M", ["2XL"], ""]]) {
      const j = { variants: [{ attribute_key: "integration_size", options: l.map(x => ({ label: x })) }] }, ad = W.DIPBU_YAMA.esle(j, sz), y = j.variants[0].options.map(o => o.label).filter((x, i) => x !== l[i]).join();
      bak("mağazanın başka yazdığı beden: " + sz + " / " + l.join(" "), (ad ? y + "=" + ad : y) === b, y + " " + ad);
    }
    const m = fs.readFileSync(path.join(__dirname, "../assets/app.js"), "utf8"), i0 = m.indexOf("const INJ_CART = "), inj = m.slice(i0 + 17, m.indexOf("\n  };", i0) + 4), t0 = m.indexOf('+ JSON.stringify(items) + "); try { var __j = ');
    const liste = [{ u: "/a/", sz: "XS", n: "Tayt (a); [b]" }, { u: "/b/", sz: "14-15 Yaş", n: "Şort" }]; SC.open({ cart: "var __r = await (" + inj + ")(" + JSON.stringify(liste) + "); try { var __j = JSON.parse(__r); } catch (e) {} return __r; /* ?format=json */" });
    const sepet = [], D = {}, F = async (u, o) => {
      const sc = (l, k) => ({ product: { pk: k, in_stock: true, attributes: {} }, variants: [{ attribute_key: "integration_size", options: l.map((x, i) => ({ label: x, is_selectable: true, product: { pk: k + i, in_stock: true } })) }] });
      if (/format=json/.test(u)) return new Response(JSON.stringify(/\/a\//.test(u) ? sc(["L 7", "XS7"], 10) : sc(["12-13", "14-15"], 20))); if (o && o.method === "POST") sepet.push(JSON.parse(o.body).product);
      return new Response(JSON.stringify({ basket: { basketitem_set: sepet.map(p => ({ product: { pk: p } })), total_quantity: sepet.length, total_amount: "10" } }));
    }, w = { fetch: F, AbortController }, vm = require("vm"), bag = vm.createContext({ window: w, document: { cookie: "" }, sessionStorage: { setItem: (k, v) => { D[k] = v; }, removeItem: k => { delete D[k]; } }, setTimeout, clearTimeout, Response, AbortController, fetch: (u, o) => w.fetch(u, o) });
    const r = JSON.parse(await vm.runInContext("(async function(){" + SC.o.cart + "})()", bag)); bak("hızlı sepet: başka yazılan bedenler doğru ürünle girer, boy eki yazılır", t0 > 0 && r.items.every(x => x.ok) && sepet.join() === "11,21" && /Tayt \(a\); \[b\]: XS7/.test(D.dipbuTek || "") && !/Şort/.test(D.dipbuTek), t0 + " " + JSON.stringify(r) + sepet + D.dipbuTek);
  })());
  // Kopan ve yanıtsız istek: okuma yeniden denenir; ekleme yanıtı kaybolduysa sepete bakılır, adet artmaz
  is.push((async () => {
    const SC = { open: async o => { SC.o = o; }, addListener: () => {} }; new Function("window", fs.readFileSync(path.join(__dirname, "../data/campaigns.js"), "utf8"))({ Capacitor: { Plugins: { StoreCart: SC } } });
    const m = fs.readFileSync(path.join(__dirname, "../assets/app.js"), "utf8"), i0 = m.indexOf("const INJ_CART = "), inj = m.slice(i0 + 17, m.indexOf("\n  };", i0) + 4);
    const dene = async kip => {
      const sepet = [], say = {}; let post = 0, bir = 0;
      const F = async (u, o) => {
        const y = (s, j) => new Response(JSON.stringify(j), { status: s }), k = (o && o.method || "GET") + u.split("?")[0]; say[k] = (say[k] || 0) + 1; const bk = () => ({ basket: { basketitem_set: sepet.map(p => ({ product: { pk: p } })), total_quantity: sepet.length, total_amount: "10" } });
        if (/format=json/.test(u)) { if (kip === "okuma" && /\/b\//.test(u) && !bir++) throw new TypeError("ag"); return y(200, { product: { pk: /\/a\//.test(u) ? 1 : 2, in_stock: true, attributes: {} }, variants: [] }); }
        if (o && o.method === "POST") { const pk = JSON.parse(o.body).product; post++; if (pk === 2 && kip === "kayip" && !bir++) { sepet.push(pk); throw new TypeError("ag"); } if (pk === 2 && kip === "hata" && !bir++) return y(502, {}); if (pk === 2 && kip === "red") return y(400, {}); sepet.push(pk); }
        return y(200, bk());
      };
      SC.open({ cart: "return await (" + inj + ")(" + JSON.stringify([{ u: "/a/", sz: "", n: "A" }, { u: "/b/", sz: "", n: "B" }]) + ");" });
      const w = { fetch: F, AbortController }, D = {}, kod = SC.o.cart; const vm = require("vm"), bag = vm.createContext({ window: w, document: { cookie: "" }, sessionStorage: { setItem: (k, v) => { D[k] = v; }, removeItem: k => { delete D[k]; } }, setTimeout, clearTimeout, Response, AbortController, fetch: (u, o) => w.fetch(u, o) });
      const r = JSON.parse(await vm.runInContext("(async function(){" + kod + "})()", bag)); return { ok: r.items.filter(x => x.ok).length, sepet: sepet.join(), post, geri: w.fetch === F, eksik: D.dipbuEksik || "" };
    };
    for (const [k, b] of [["okuma", '{"ok":2,"sepet":"1,2","post":2,"geri":true,"eksik":""}'], ["kayip", '{"ok":2,"sepet":"1,2","post":2,"geri":true,"eksik":""}'], ["hata", '{"ok":2,"sepet":"1,2","post":3,"geri":true,"eksik":""}']]) { const c = JSON.stringify(await dene(k)); bak("hızlı sepet, kopan istek (" + k + "): iki ürün de birer kez girer", c === b, c); }
    const c = await dene("red"); bak("hızlı sepet: mağaza reddettiyse yeniden eklenmez, eksik yazılır", c.ok === 1 && c.post === 2 && /"n":"B"/.test(c.eksik), JSON.stringify(c));
  })());
  for (const eksik of [1, 0]) is.push((async () => {
    const p = odeme('<p>' + ADR.adres + '</p><h2>Ödeme yöntemi</h2><form><input name="cardnumber"></form>', { store: "koton" }, w => { if (eksik) w.sessionStorage.setItem("dipbuEksik", JSON.stringify([{ n: "Jean", sz: "31/32", err: "Stokta kalmamış" }])); }); p.basla(); for (let t = 0; t < 30 && !p.msj.includes("pay"); t++) await bekle(500);
    const y = (p.w.document.getElementById("dipbu-serit") || {}).textContent || ""; bak("ödeme ekranı: eksik ürün " + (eksik ? "adıyla yazılır" : "yoksa yazılmaz"), p.msj.includes("pay") && (eksik ? p.w.document.getElementById("dipbu-serit").style.background.includes("rgb(122") && /1 ürün eksik\.\s*Jean \(31\/32\): Stokta kalmamış/.test(y) : !/eksik/.test(y)), y + " " + p.msj.join(",")); await son(p);
  })());
  /* Rehberli mağaza (Pull&Bear): sürücü hiçbir düğmeye basmaz; DIPBU_REHBER ekrandaki yazıyı okur, yalnız doğru ürün, renk ve beden görülünce sıradakini açar.
     Sayfa taklidi gerçek mağazanın 30 Aralık 2026'da görülen yapısıdır: iç içe gölge ağaçları, "Beden:" ve "Renk:" yazıları, sepet aynı sayfada açılan panel */
  {
    const IZ = fs.readFileSync(path.join(__dirname, "..", "assets", "siparis-izle.js"), "utf8"), K = "https://www.pullandbear.com/tr/";
    const U = [{ u: K + "pullu-halter-top-l07460303?cS=982", sz: "M", n: "Pullu Halter Top" }, { u: K + "duz-jean-l03666507?cS=251", sz: "38", n: "Düz Jean" }];
    const kabuk = (w, kap, html) => { const e = w.document.createElement("x-kabuk"); kap.appendChild(e); const r = e.attachShadow({ mode: "open" }); r.innerHTML = html; return r; };
    const urun = (w, ad, ref, renk) => kabuk(w, kabuk(w, w.document.body, "<div id=ic></div>").querySelector("#ic"), '<h1 class="short-description">' + ad + "</h1><span>Ref. " + ref + " · " + renk + "</span><button-element>Ekle</button-element>");
    const eklendi = (w, ad, bd, renk, f) => kabuk(w, w.document.body, "<div role=dialog><h2>Sepete ekle</h2><p>" + ad + "</p><p>" + (f || "850,00 TL") + "</p><span>Beden:</span><span>" + bd + "</span><span>Renk:</span><span>" + renk + "</span><button-element>Şimdi satın al</button-element><button-element>Sepete git</button-element><p>Bunu beğenebilirsin</p><p>Etek</p></div>");
    const sepet = (w, l, tut) => { const d = w.document.createElement("div"); d.innerHTML = '<div id="items-container"></div><div id="linePrice"><span>Toplam</span><span>' + tut + "</span></div>"; w.document.body.appendChild(d); const k = d.querySelector("#items-container"); l.forEach(x => kabuk(w, k, "<p>" + x[0] + "</p><p>Mevcut fiyat</p><p>850,00 TL</p><span>1 adet</span><span>Beden:</span><span>" + x[1] + "</span><span>Renk:</span><span>Mavi</span>")); kabuk(w, k, "<button>Kampanya kodunuz var mı?</button>"); };
    const ac = (url, items, dolu, G0) => {
      const bas = [], s = sayfa(url, "", w => { w.document.addEventListener("click", e => bas.push(e.target.tagName), true); if (G0) w.sessionStorage.setItem("dipbuRehber", JSON.stringify(Object.assign({ run: "r1", i: 0, dm: 1700, dvm: 1, it: items.map(x => ({ ...x })) }, G0))); });
      if (dolu) dolu(s.w); s.w.eval(IZ); s.bas = bas; s.G = () => JSON.parse(s.w.sessionStorage.getItem("dipbuRehber") || "null"); s.y = () => { const b = s.w.document.getElementById("dipbu-serit"); return b ? b.querySelector("span").textContent : ""; };
      s.kotu = () => /122/.test((s.w.document.getElementById("dipbu-serit") || { style: { background: "" } }).style.background); return s;
    };
    const cfg = (o) => ({ run: "r1", store: "pullbear", items: U, cart: "", dm: 1700, dvm: 1, hold: 1, ...o });
    is.push((async () => {
      let s = ac(U[0].u + "&tduid=1", U, w => urun(w, "Pullu halter top", "7460303982", "Su yeşili")); s.w.DIPBU_DRV(cfg()); for (let i = 0; i < 40 && !s.msj.length; i++) await new Promise(r => setTimeout(r, 200));      // öteki denemeler aynı anda koşuyor: süreye değil sonuca bakılır
      bak("rehber: sürücü hiçbir düğmeye basmaz, ekranı kullanıcıya bırakır", s.msj.join() === "stuck" && !s.bas.length && s.G().it.length === 2 && !s.G().git, s.msj.join());
      bak("rehber: sipariş betiği şeridi yazar", s.w.DIPBU_SIP() === "" && s.y() === "1/2 · M bedeni seçip sepete ekle", s.y());
      s = ac(K, U); s.w.DIPBU_DRV(cfg()); await new Promise(r => setTimeout(r, 1200)); bak("rehber: başka sayfadaysa ürünün sayfası bir kez açılır", s.G().git === 1 && !s.bas.length);
      s = ac(U[0].u, U, null, {}); s.w.DIPBU_DRV(cfg({ devam: "d1" })); await new Promise(r => setTimeout(r, 1200)); bak("rehber: Devam et ürünü geçer, sıradaki açılır", s.G().it[0].gec === 1 && s.G().i === 1 && !s.G().it[0].ok, JSON.stringify(s.G()));
      s = ac(U[0].u, U); s.w.DIPBU_DRV(cfg({ store: "koton" })); bak("rehber: öteki mağazalarda çalışmaz", !s.G());
      s.w.sessionStorage.setItem("dipbuStop", "1");
    })());
    const don = (ad, url, G0, dolu, f, items) => { const s = ac(url, items || U, dolu, G0); s.w.DIPBU_REHBER(); bak("rehber: " + ad, f(s) && !s.bas.length, s.y() + " " + JSON.stringify(s.G().it)); s.w.close(); };
    const P = (bd, renk, ad, f) => w => { urun(w, "Pullu halter top", "7460303982", "Su yeşili"); eklendi(w, ad || "Pullu halter top", bd, renk || "Su yeşili", f); };
    don("doğru ürün ve beden girince sıradaki açılır", U[0].u, {}, P("M"), s => s.G().it[0].ok === 1 && s.G().i === 1 && s.w.__dipbuRehberGit === 1);
    don("yanlış bedende geçilmez, söylenir", U[0].u, {}, P("S"), s => !s.G().it[0].ok && !s.w.__dipbuRehberGit && s.kotu() && /Sepete S girdi, seçtiğin beden M/.test(s.y()));
    don("başka renkte geçilmez", U[0].u, {}, P("M", "Kahverengi"), s => !s.G().it[0].ok && !s.w.__dipbuRehberGit);
    don("önerilen başka ürün eklenince geçilmez", U[0].u, {}, P("M", "", "Payetli etek"), s => !s.G().it[0].ok && !s.w.__dipbuRehberGit);
    don("sayfanın kodu başka renkse geçilmez", U[0].u, {}, w => { urun(w, "Pullu halter top", "7460303700", "Kahverengi"); eklendi(w, "Pullu halter top", "M", "Kahverengi"); }, s => !s.G().it[0].ok);
    don("beden okunamazsa geçilmez", U[0].u, {}, w => { urun(w, "Pullu halter top", "7460303982", "Su yeşili"); kabuk(w, w.document.body, "<h2>Sepete ekle</h2><p>Pullu halter top</p><button-element>Sepete git</button-element>"); }, s => !s.G().it[0].ok && !s.w.__dipbuRehberGit && /M bedeni/.test(s.y()));
    don("son ürün: hepsi eklendi, tutar aynı", U[0].u, { i: 0, it: [{ ...U[0] }, { ...U[1], ok: 1, f: 850 }] }, P("M"), s => { const a = s.y(); [...s.w.document.querySelectorAll("x-kabuk")].pop().remove(); s.w.DIPBU_REHBER(); return a === "Hepsi eklendi. Sepete git'e dokun" && s.y() === "Hepsi eklendi. Sağ üstteki çantaya dokun" && !s.kotu() && !s.w.__dipbuRehberGit; });
    don("son ürün: farklı fiyat söylenir", U[0].u, { dm: 850, it: [{ ...U[0] }] }, P("M", "", "", "1.090,00 TL"), s => s.kotu() && /Mağaza tutarı 1\.090 TL, Dipbu'da 850 TL/.test(s.y()));
    don("mağaza eklemeyi reddederse söylenir, yeniden denenmez", U[0].u, {}, w => { urun(w, "Pullu halter top", "7460303982", "Su yeşili"); const m = w.document.createElement("modal-element"); m.setAttribute("type", "error"); w.document.body.appendChild(m); }, s => s.kotu() && /^Eklenemedi\. Mağazada/.test(s.y()) && !s.G().it[0].ok && !s.w.__dipbuRehberGit);
    don("adres yoksa şeritte Sıradaki düğmesi var, Devam et varken yok", U[0].u, { dvm: 0 }, null, s => [...s.w.document.querySelectorAll("#dipbu-serit button")].some(b => b.textContent === "Sıradaki"));
    don("Devam et varken Sıradaki düğmesi yok", U[0].u, {}, null, s => s.y() && ![...s.w.document.querySelectorAll("#dipbu-serit button")].some(b => b.textContent === "Sıradaki"));
    don("ürün sayfası dışında şerit yok", K + "odeme", {}, null, s => !s.y());
    const SV = [{ u: "https://www.stradivarius.com/tr/reglan-sweatshirt-l08731301?colorId=100", sz: "S", n: "Reglan Sweatshirt" }, { u: "https://www.stradivarius.com/tr/reglan-sweatshirt-l08731301?colorId=450", sz: "S", n: "Reglan Sweatshirt" }];
    don("Stradivarius: rengi adresten ayırır", SV[1].u + "&pelement=5", {}, null, s => s.G().i === 1 && s.y() === "2/2 · S bedenini seç", SV);
    don("Stradivarius: tanınmayan pencerede geçilmez", SV[0].u, {}, w => { const d = w.document.createElement("div"); d.innerHTML = "<h2>Çantana eklendi</h2><p>Reglan sweatshirt</p><p>S</p><button>Sepete git</button>"; w.document.body.appendChild(d); }, s => !s.G().it[0].ok && !s.w.__dipbuRehberGit && /1\/2 · S beden/.test(s.y()), SV);
    // Kayıttaki yapı: pencerede ad ve beden yok; dokunulan beden + sepet sayısı + REF birlikte kanıt sayılır
    const st = (bd, o) => w => { o = Object.assign({ say: ["1", "2"], ref: "8731/301/100", sinif: "visible" }, o); const d = w.document.createElement("div"), son = () => { w.document.querySelector('[aria-label="Sepetin"]').textContent = o.say[1]; w.document.getElementById("CrossSellingModal").className = o.sinif; if (o.iki) d.insertAdjacentHTML("beforeend", '<h1 class="DoubleSizeNotice__title">Bedeninden emin değil misin?</h1>'); };
      d.innerHTML = `<button aria-label="Sepetin">${o.say[0]}</button><h1 class="product-name">Reglan kollu sweatshirt</h1><div class="product-price"><span>1.990,00 TL</span><span>3.290,00 TL</span></div><button class="colorReference"><span>Bej |</span><span>REF. ${o.ref}</span></button><button class="size-item">S</button><button class="size-item">M</button><div id="CrossSellingModal"><span>SEPETE EKLENDİ</span><button>SEPETİ GÖRÜNTÜLE</button><div role="grid"><button class="size-item">S</button></div></div>`;
      w.document.body.appendChild(d); w.DIPBU_REHBER(); if (bd) [...d.querySelectorAll(".size-item")].filter(b => b.textContent === bd)[o.oneri ? 1 : 0].click(); son(); };
    const sv = (ad, bd, o, f, G0, it) => { const s = ac(SV[0].u, it || SV, null, G0 || {}); st(bd, o)(s.w); s.w.DIPBU_REHBER(); bak("rehber: Stradivarius: " + ad, f(s), s.y() + " " + JSON.stringify(s.G().it)); s.w.close(); }, dur = s => !s.G().it[0].ok && !s.w.__dipbuRehberGit;
    sv("doğru bedende sıradaki açılır", "S", {}, s => s.G().it[0].ok === 1 && s.G().it[0].f === 1990 && s.w.__dipbuRehberGit === 1);
    sv("boş sepette de", "S", { say: ["", "1"] }, s => s.G().it[0].ok === 1);
    sv("yanlış bedende geçilmez, söylenir", "M", {}, s => dur(s) && s.kotu() && /Sepete M girdi, seçtiğin beden S/.test(s.y()));
    sv("sepet sayısı artmadıysa geçilmez", "S", { say: ["1", "1"] }, dur);
    sv("başka renkte geçilmez", "S", { ref: "8731/301/450" }, dur);
    sv("beden dokunuşu görülmediyse geçilmez", "", {}, dur);
    sv("önerilen üründeki dokunuş sayılmaz", "S", { oneri: 1 }, dur);
    sv("pencere açılmadıysa geçilmez", "S", { sinif: "" }, dur);
    sv("iki beden penceresi de eklendi sayılır", "S", { sinif: "", iki: 1 }, s => s.G().it[0].ok === 1);
    sv("iki beden penceresinde sayı artmadıysa geçilmez", "S", { sinif: "", iki: 1, say: ["1", "1"] }, dur);
    sv("iki beden penceresinde yanlış beden söylenir", "M", { sinif: "", iki: 1 }, s => dur(s) && /Sepete M girdi/.test(s.y()));
    // Beden listesi açıkken (Pull&Bear, 30 Aralık 2026: konum kutusu XL'i örtüyordu; tükenen bedenin satırında "Benzer ürünleri görüntüle" yazıyor)
    const lst = (l, o = {}) => w => { urun(w, "Pullu halter top", "7460303982", "Su yeşili"); const r = kabuk(w, w.document.body, l.map(x => `<button class="size    " role="option"><span class="name">${x.replace("!", "")}</span>${x.endsWith("!") ? "<span>Benzer ürünleri görüntüle</span>" : ""}</button>`).join("")); w.LISTE = r.host; if (!o.kutusuz) { const d = w.document.createElement("div"); d.innerHTML = '<div id="kk"><div class="m-save-store-alert"><span>Bulunduğun yerel pazar: Türkiye</span><a>Konumu değiştir</a><div>Konumunu kaydetmek ister misin?</div><button id="discardSaveStore">Hayır</button><button id="saveStore">Evet</button></div></div><div id="onetrust-banner-sdk"><button>Tümüne İzin Ver</button></div>'; w.document.body.append(...d.childNodes); } w.HTMLElement.prototype.scrollIntoView = function () { w.KAY = this.textContent; }; };
    const li = (ad, l, f, G0, it) => don("beden listesi: " + ad, U[0].u, G0 || {}, lst(l), s => { s.w.DIPBU_REHBER(); s.w.DIPBU_REHBER(); return f(s); }, it), gz = s => s.w.document.getElementById("kk").style.visibility || (s.w.document.querySelector(".m-save-store-alert").style.visibility);
    li("konum kutusu gizlenir, çerez penceresi kalır, bedene kaydırılır", ["XS", "S", "M", "L"], s => gz(s) === "hidden" && !s.w.document.getElementById("onetrust-banner-sdk").style.visibility && s.w.KAY === "M" && s.y() === "1/2 · M bedeni seçip sepete ekle");
    li("liste kapanınca kutu geri gelir", ["S", "M"], s => { const v = gz(s); s.w.LISTE.remove(); s.w.DIPBU_REHBER(); return v === "hidden" && !gz(s); });
    li("tükenen beden söylenir", ["S", "M!", "L"], s => s.kotu() && s.y() === "1/2 · M kalmamış. Başka beden seç ya da Devam et'e dokun" && !s.w.KAY);
    li("listede olmayan beden söylenir", ["S", "L"], s => /M bu listede yok\. Başka beden seç/.test(s.y()));
    li("tek üründe Devam et denmez", ["S", "M!"], s => s.y() === "M kalmamış. Başka beden seç", {}, [U[0]]);
    li("kalmamışsa müşterinin seçtiği beden kabul edilir", ["S", "M!"], s => { s.w.LISTE.remove(); eklendi(s.w, "Pullu halter top", "S", "Su yeşili"); s.w.DIPBU_REHBER(); return s.G().it[0].ok === 1 && s.G().it[0].sz === "S"; });
    li("kapalı ayarda düğmeye basılmaz", ["S"], s => { s.w.LISTE.remove(); for (let i = 0; i < 5; i++) s.w.DIPBU_REHBER(); return !s.w.__dipbuRehberA; });
    { const kr = (ad, G0, it, f, cerez) => { const s = ac(U[0].u, it, w => { urun(w, "Pullu halter top", "7460303982", "Su yeşili"); if (cerez) { const d = w.document.createElement("div"); d.id = "onetrust-banner-sdk"; d.textContent = "Çerez"; w.document.body.appendChild(d); } }, G0); for (let i = 0; i < 6; i++) s.w.DIPBU_REHBER(); bak("rehber: liste açma: " + ad, f(s), s.bas.join()); s.w.close(); };
      kr("bir kez basılır", { lst: 1 }, U, s => s.bas.length === 1); kr("bedensiz üründe basılmaz", { lst: 1 }, [{ ...U[0], sz: "" }], s => !s.bas.length); kr("STD bedende basılmaz", { lst: 1 }, [{ ...U[0], sz: "STD" }], s => !s.bas.length); kr("çerez penceresi açıkken basılmaz", { lst: 1 }, U, s => !s.bas.length, 1); }
    // Tek bedenli ürün: Stradivarius'ta 3.000 ürünün 590'ı "OS"; beden düğmesi olsa da olmasa da çalışır
    { const T1 = z => [{ ...SV[0], sz: z }, SV[1]], tk = (ad, z, dug, f, o = {}) => { const s = ac(SV[0].u, T1(z), null, {}); const y0 = () => { s.w.DIPBU_REHBER(); return s.y(); };
        const d = s.w.document.createElement("div"); d.innerHTML = `<button aria-label="Sepetin">1</button><h1 class="product-name">Reglan kollu sweatshirt</h1><div class="product-price"><span>1.990,00 TL</span></div><button class="colorReference">REF. ${o.ref || "8731/301/100"}</button><div id="addCartButton"><button>Sepete ekle</button></div>${dug ? `<button class="size-item">${dug}</button>` : ""}<div id="CrossSellingModal"><span>SEPETE EKLENDİ</span></div>`; s.w.document.body.appendChild(d);
        const once = y0(); d.querySelector("#addCartButton button").click(); if (dug) d.querySelector(".size-item").click(); d.querySelector('[aria-label="Sepetin"]').textContent = o.say || "2"; d.querySelector("#CrossSellingModal").className = "visible"; s.w.DIPBU_REHBER();
        bak("rehber: tek beden: " + ad, f(s, once), once + " | " + s.y()); s.w.close(); };
      tk("düğmesiz OS girince sıradaki açılır", "OS", "", (s, o) => o === "1/2 · Sepete ekle'ye dokun" && s.G().it[0].ok === 1 && s.w.__dipbuRehberGit === 1);
      tk("OS düğmesine dokununca da", "OS", "OS", (s, o) => o === "1/2 · Tek bedeni seç" && s.G().it[0].ok === 1); tk("öteki yazımlar", "Tek Beden", "", s => s.G().it[0].ok === 1); tk("mağaza başka yazarsa da", "OS", "Tek beden", s => s.G().it[0].ok === 1);
      tk("sepet sayısı artmadıysa geçilmez", "OS", "", s => !s.G().it[0].ok && !s.w.__dipbuRehberGit, { say: "1" }); tk("başka renkte geçilmez", "OS", "", s => !s.G().it[0].ok, { ref: "8731/301/450" });
      tk("gerçek beden girdiyse geçilmez, söylenir", "OS", "M", s => !s.G().it[0].ok && /Sepete M girdi/.test(s.y())); tk("bedenli üründe beden görülmeden geçilmez", "S", "", s => !s.G().it[0].ok && !s.w.__dipbuRehberGit);
      const PB = [{ ...U[0], sz: "OS" }, U[1]], pw = b => w => { urun(w, "Pullu halter top", "7460303982", "Su yeşili"); kabuk(w, w.document.body, "<div role=dialog><h2>Sepete ekle</h2><p>Pullu halter top</p><p>850,00 TL</p>" + b + "<span>Renk:</span><span>Su yeşili</span><button-element>Şimdi satın al</button-element><button-element>Sepete git</button-element></div>"); };
      don("tek beden: Pull&Bear, beden yazmayan pencere", U[0].u, {}, pw(""), s => s.G().it[0].ok === 1, PB); don("tek beden: Pull&Bear, beden yazan pencere", U[0].u, {}, pw("<span>Beden:</span><span>U</span>"), s => s.G().it[0].ok === 1, PB); don("tek beden: Pull&Bear yazısı", U[0].u, {}, null, s => s.y() === "1/2 · Ekle'ye dokun", PB);
      // Pull&Bear çantada tek bedeni "M" yazıyor: liste kendiliğinden açılmaz (düğme doğrudan ekleyebilir)
      const BR = [{ ...U[0], bir: 1 }, U[1]]; don("tek beden: çanta (M), pencere Tek beden yazar", U[0].u, {}, P("Tek beden"), s => s.G().it[0].ok === 1, BR); don("tek beden: çanta (M), beden yazmayan pencere", U[0].u, {}, pw(""), s => s.G().it[0].ok === 1, BR); don("tek beden: çanta yazısı, düğmeye basılmaz", U[0].u, { lst: 1 }, null, s => { for (let i = 0; i < 5; i++) s.w.DIPBU_REHBER(); return s.y() === "1/2 · Ekle'ye dokun" && !s.w.__dipbuRehberA; }, BR); don("tek beden: çantada başka beden girerse söylenir", U[0].u, {}, P("S"), s => !s.G().it[0].ok && /Sepete S girdi/.test(s.y()), BR);
      don("tek beden: Pull&Bear'da bedenli üründe beden yazmıyorsa geçilmez", U[0].u, {}, pw(""), s => !s.G().it[0].ok && !s.w.__dipbuRehberGit); }
    sv("son üründe düğmenin adı yazar", "S", {}, s => s.y() === "Eklendi. Sepeti görüntüle'ye dokun", { dm: 1990 }, [SV[0]]);
    const ssep = (l, top) => w => { w.document.body.innerHTML = `<h2 class="checkoutCart-header-title"><span>Sepetin</span><span>(</span><span>${l.length}</span><span>)</span></h2>` + l.map(x => `<a class="checkoutCart-product-name">${x[0]}</a><button class="checkoutCart-product-size">${x[1]}</button><span>Bej</span><span>1.970,00 TL</span>`).join("") + `<span>TOPLAM</span><span>Vergiler dahil</span><span>${top}</span><span>İndirim</span><span>1.320,00 TL</span><h2>Benzer</h2><span>950,00 TL</span>`; };
    const C = "https://www.stradivarius.com/tr/checkout.html#/cart", SY = [{ ...SV[0], ok: 1, ad: "Reglan kollu sweatshirt" }, { ...SV[1], n: "Dik Yaka Trençkot", ok: 1 }], sp = (ad, l, top, f) => don("Stradivarius sepeti: " + ad, C, { dm: 3960, it: SY }, ssep(l, top), f, SV);
    sp("doğruysa yazı yok", [["Reglan kollu sweatshirt", "S"], ["Dik yaka trençkot", "S"]], "3.960,00 TL", s => !s.y());
    sp("yanlış beden söylenir", [["Reglan kollu sweatshirt", "M"], ["Dik yaka trençkot", "S"]], "3.960,00 TL", s => /seçtiğin beden S, sepette M/.test(s.y()));
    sp("tutar farkı söylenir", [["Reglan kollu sweatshirt", "S"], ["Dik yaka trençkot", "S"]], "4.200,00 TL", s => /Mağaza tutarı 4.200 TL, Dipbu'da 3.960 TL/.test(s.y()));
    don("Stradivarius sepeti: bedeni kalmamış ürün eksik sayılmaz", C, { dm: 3960, it: [SY[0], { ...SV[1], yok: "S kalmamış" }] }, ssep([["Reglan kollu sweatshirt", "S"]], "1.990,00 TL"), s => !s.y(), SV);
    don("Stradivarius sepeti: beden düğmesi olmayan OS satırı doğru sayılır", C, { dm: 3960, it: [{ ...SY[0], sz: "OS" }, SY[1]] }, w => { ssep([["Reglan kollu sweatshirt", ""], ["Dik yaka trençkot", "S"]], "3.960,00 TL")(w); w.document.querySelector(".checkoutCart-product-size").remove(); }, s => !s.y(), SV);
    const ts = (ad, x, l, f) => don("Stradivarius sepeti: tek beden: " + ad, C, { dm: 3960, it: [{ ...SY[0], ...x }, SY[1]] }, ssep([["Reglan kollu sweatshirt", l], ["Dik yaka trençkot", "S"]], "3.960,00 TL"), f, SV);
    ts("mağaza \"Tek beden\" yazar, bizde boş", { sz: "" }, "Tek beden", s => !s.y()); ts("bizde OS", { sz: "OS" }, "Tek beden", s => !s.y()); ts("bizde M, dosyada tek beden", { sz: "M", bir: 1 }, "Tek beden", s => !s.y());
    ts("bizde M, sepette S", { sz: "M", bir: 1 }, "S", s => /seçtiğin beden M, sepette S/.test(s.y())); ts("bedenli üründe Tek beden uyarır", { sz: "M" }, "Tek beden", s => s.kotu());
    sp("eksik ürün söylenir", [["Reglan kollu sweatshirt", "S"]], "1.990,00 TL", s => /Sepette yok: Dik Yaka/.test(s.y()));
    don("sepet doğruysa yazı yok", U[0].u, {}, w => sepet(w, [["Pullu halter top", "M"], ["Düz jean", "38"]], "1.700,00 TL"), s => !s.y());
    don("sepette yanlış beden söylenir", U[0].u, {}, w => sepet(w, [["Pullu halter top", "S"], ["Düz jean", "38"]], "1.700,00 TL"), s => s.kotu() && /seçtiğin beden M, sepette S/.test(s.y()));
    don("sepette eksik ürün söylenir", U[0].u, {}, w => sepet(w, [["Pullu halter top", "M"]], "850,00 TL"), s => /Sepette yok: Düz Jean, 38/.test(s.y()));
    don("sepette fazla ürün söylenir", U[0].u, {}, w => sepet(w, [["Pullu halter top", "M"], ["Düz jean", "38"], ["Kemer", "S"]], "2.000,00 TL"), s => /başka ürün/.test(s.y()));
    don("sepette farklı tutar söylenir", U[0].u, {}, w => sepet(w, [["Pullu halter top", "M"], ["Düz jean", "38"]], "1.900,00 TL"), s => /Mağaza tutarı 1\.900 TL, Dipbu'da 1\.700 TL/.test(s.y()));
  }
  await Promise.all(is);
  console.log(kalan ? kalan + " test kaldı, " + gecen + " geçti" : "hepsi geçti (" + gecen + ")");
  process.exit(kalan ? 1 : 0);
})();
