/* Hangi mağaza nereye varmalı (30 Aralık 2026). 289'daki izin değişikliği GAP'ı kart ekranı yerine onay kutusunda durdurdu, hiçbir test bunu söylemedi.
   Uygulamanın gerçek kodu (assets/app.js cartAutoGo) mağaza ekranına ne gönderiyorsa o, taklit mağazada çalıştırılır: üyeliksiz giriş, zorunlu kutular, adres, kargo, kart.
   Bir mağaza tablodaki yerden geriye düşerse test kalır, yayın durur. Gerçek mağazanın sayfası değildir; mağaza sayfasını değiştirirse bunu göremez.
   kart: kart ekranı · kod: mağaza telefona ya da e-postaya kod gönderir, kullanıcı girip "Devam et" deyince kart ekranı · adres: adresi dolar, kodu gönderen Kaydet'e kullanıcı basar, sonra kart · sepet: yalnız sepet · musteri: ürünü müşteri ekler
   Sürücü siteden hemen, app.js iki açılışta gelir: "eski uygulama" satırı, yeni metni görmemiş (CFG.riza göndermeyen) app.js ile yeni sürücüdür; açık rıza kutusu işaretlenmemeli.
   DIPBU_APP=<app.js> yalnız uygulamayı başka sürümden alır. DIPBU_KOK=<klasör> ile başka bir sürümün dosyaları denenir (önce / sonra). Gerekli: jsdom */
const fs = require("fs"), path = require("path"), KOK = process.env.DIPBU_KOK || path.join(__dirname, "..");
let J; try { J = require("jsdom"); } catch (e) { console.log("ATLANDI: jsdom kurulu değil"); process.exit(0); }
const TABLO = {
  gap: "kart", ms: "kart", sportive: "kart", madamecoco: "kart", koton: "kart",
  dagi: "kart", colins: "kart", columbia: "kart", puma: "kart", hatemoglu: "kart", ayakkabidunyasi: "kart", jeanslab: "kart", hotic: "kart", slazenger: "kart",
  sporthink: "kart", flo: "kart", konyalisaat: "kart", saatsaat: "adres",
  tac: "kod", linens: "kod", fitmoda: "kod",
  kutahyaporselen: "sepet", pullbear: "musteri", stradivarius: "musteri"
};
const oku = f => fs.readFileSync(path.join(KOK, f), "utf8"), APP = process.env.DIPBU_APP ? fs.readFileSync(process.env.DIPBU_APP, "utf8") : oku("assets/app.js"), SRC = oku("assets/sepet-surucu.js"), IZLE = oku("assets/siparis-izle.js");
const C = {}; new Function("window", oku("data/campaigns.js"))(C);
let gecen = 0, kalan = 0; const bak = (ad, ok, ek) => { if (ok) gecen++; else { kalan++; console.log("KALDI: " + ad + (ek ? " — " + ek : "")); } };
const al = (bas, son) => { const i = APP.indexOf(bas); if (i < 0) throw new Error("app.js'te yok: " + bas); const j = APP.indexOf(son, i); return APP.slice(i, j + son.length); };
const satir = bas => al(bas, "\n"), blok = bas => al(bas, "\n  };\n");
// Uygulamanın kodu: sabitler ve cartAutoGo olduğu gibi alınır, yalnız cihaz ve hesap tarafı taklittir
const KOD = [al("  const SEPET_AKINON = ", "const SEPET_DENENMEDI = Object.keys(BRANDS)").replace("const SEPET_DENENMEDI = Object.keys(BRANDS)", ""), /const SEPET_REHBER/.test(APP) ? satir("  const SEPET_REHBER = ") : "", satir("  const SEPET_YALNIZ = "), satir("  const izleBetik = "),
  al("  const MKUTU = ", "};\n"), satir("  const metinSurum = "), satir("  const izinGecerli = "), satir("  const kutuVar = "), blok("  const INJ_CHECKOUT = "), blok("  const SEPET_FARK = "), blok("  const INJ_CART = "), blok("  const INJ_PREP = "), blok("  const INJ_TAKIP = "),
  al("  function cartAutoGo(", "\n  }\n"), /const pkMahalle = /.test(APP) ? satir("  const pkMahalle = ") : "const pkMahalle = () => '';"].join("\n");
const ADR0 = { id: "a1", ad: "Deneme", soyad: "Kişi", eposta: "test@ornek.com", tel: "5321234567", il: "İstanbul", ilce: "Kadıköy", mahalle: "Caferağa Mah", adres: "Deneme Caddesi No 12 Daire 3", pk: "" };
const AW = {}; ["iller", "p34"].forEach(f => { try { new Function("window", oku("data/adres/" + f + ".js"))(AW); } catch (e) {} });
function uygulama(s, izin, adr, pksiz) {
  let o = null;
  new Function("SITE", "BRANDS", "ver", "izin", "addr", "AW", `const METIN = {}, load = () => 0, sepetOlcum = () => false, sepetInd = () => 0, addrOk = a => !!a, yerTutucu = v => /^(STD|ONESIZE)$/.test(v || ""), gorAnahtar = () => "", sipAc = () => {}, track = () => {}, hakOlay = () => {}, toast = () => {};
    let autoRes, autoStore, autoKey, MAG_ACIK, GECIS; const NP = { StoreCart: { open: o => { ver(o); return Promise.resolve(); } } };
    ${KOD}
    const ADR = { on: izin ? 1 : 0, os: metinSurum(MKUTU.s) };
    cartAutoGo(${JSON.stringify(s)}, [{ f: 100, x: { s: ${JSON.stringify(s)}, u: "https://magaza.test/urun-1", n: "Bot", sz: ["M", "L"] }, c: { sz: "M" } }], ${JSON.stringify(SRC)}, !!SEPET_YALNIZ[${JSON.stringify(s)}], ${JSON.stringify(IZLE)}, ${pksiz ? '""' : "pkMahalle(addr, AW.ADRES_IL, AW.ADRES_PK)"});`)(C.SITE || {}, C.BRANDS, x => { o = x; }, izin, Object.assign({}, ADR0, adr), AW);
  return o;
}
const bekle = ms => new Promise(r => setTimeout(r, ms)), AF = Object.getPrototypeOf(async function () {}).constructor;
function sayfa(url, html, onc) {
  const w = new J.JSDOM("<!doctype html><html><body>" + html + "</body></html>", { url, runScripts: "outside-only", pretendToBeVisual: true }).window, msj = [];
  w.Element.prototype.getClientRects = function () { return this.hidden || this.style.display === "none" ? [] : [{ width: 100, height: 20 }]; };
  w.Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 100, height: 20, right: 100, bottom: 20 }; };
  w.Element.prototype.scrollIntoView = function () {}; w.document.elementFromPoint = () => null;
  Object.defineProperty(w.HTMLElement.prototype, "innerText", { configurable: true, get() { return this.textContent; }, set(v) { this.textContent = v; } });
  w.fetch = u => Promise.resolve({ status: 200, ok: true, clone() { return this; }, text: () => Promise.resolve(JSON.stringify(/baskets\/basket/.test(u) ? { basket: { basketitem_set: [{ product: { pk: 5 } }] } } : { product: { pk: 5 } })) });
  w.webkit = { messageHandlers: { dipbu: { postMessage: m => msj.push(String(m)) } } }; if (onc) onc(w); return { w, msj };
}
const kayit = p => ((p.w.__dipbuState || {}).log || []).slice(-6).join(" ; "), serit = p => ((p.w.document.getElementById("dipbu-serit") || {}).textContent || "").slice(0, 160);
const KUTU = { ay: "Kişisel verilerin işlenmesine ilişkin aydınlatma metnini okudum", rz: "Kişisel verilerimin yurt dışına aktarılmasına açık rıza veriyorum", ti: "Kampanyalar için ticari ileti almak istiyorum", so: "Kullanım koşullarını okudum, kabul ediyorum" };
const kutu = (id, z) => '<label><input type="checkbox" id="' + id + '"' + (z ? " required" : "") + ">" + KUTU[id] + "</label>";
const sec = (ad, ety, v) => "<label>" + ety + ' *<select name="' + ad + '"><option value="">Seçiniz</option><option value="1">' + v + "</option></select></label>";
// Ödeme sayfası: misafir formu (zorunlu bilgilendirme ve açık rıza, isteğe bağlı ileti kutusu) → adres → kart. Zorunlu kutu boşken ilerlemez
function odeme(o, magaza) {
  const p = sayfa("https://magaza.test/orders/checkout/", '<main id="k"></main>'), d = p.w.document, k = d.getElementById("k"), g = id => d.getElementById(id); p.iz = []; p.kutu = {};
  const bas = f => d.getElementById("ileri").addEventListener("click", e => { e.preventDefault(); d.querySelectorAll("input[type=checkbox]").forEach(c => { p.kutu[c.id] = c.checked; }); if ([].every.call(d.querySelectorAll("[required]"), x => x.type === "checkbox" ? x.checked : x.value)) f(); });
  const kart = () => { p.iz.push("kart"); k.innerHTML = '<h2>Ödeme</h2><form><label>Kart Numarası<input name="cardnumber" autocomplete="cc-number"></label></form><label><input type="checkbox" id="son" required>Mesafeli satış sözleşmesini okudum, onaylıyorum</label><button id="ode">Siparişi tamamla</button>'; g("ode").addEventListener("click", () => p.iz.push("SİPARİŞ")); };
  const adres = () => { p.iz.push(magaza === "dagi" ? "kart" : "adres"); k.innerHTML = '<form><label>Ad *<input name="first_name" required></label><label>Soyad *<input name="last_name" required></label><label>Telefon *<input name="phone" type="tel" required></label>' + sec("city", "İl", ADR0.il) + sec("township", "İlçe", ADR0.ilce) + sec("district", "Mahalle", ADR0.mahalle) +
    '<label>Adres *<textarea name="address" required></textarea></label><label>Posta kodu<input name="postcode"' + (magaza === "hotic" ? " required" : "") + "></label>" + (magaza === "dagi" ? '</form><h2>Ödeme</h2><form><label>Kart Numarası<input name="cardnumber" autocomplete="cc-number"></label></form><button id="ode">Şimdi öde</button>' : kutu("so", 1) + '<button type="button" id="ileri">Kaydet ve Devam Et</button></form>');   // Dagi: adres ve kart aynı sayfada
    if (magaza === "dagi") g("ode").addEventListener("click", () => p.iz.push("SİPARİŞ")); else bas(kart); };
  const kod = () => { p.iz.push("kod"); k.innerHTML = '<form><label>Doğrulama kodu<input name="otp" id="otp" required></label><button type="button" id="ileri">Onayla</button></form>'; bas(adres); };
  p.iz.push("misafir"); k.innerHTML = '<form><label>E-posta *<input name="user_email" type="email" required></label>' + (TABLO[magaza] === "kod" ? '<label>Telefon *<input name="phone" type="tel" required></label>' : "") + kutu("ay", 1) + kutu("rz", 1) + kutu("ti", 0) + '<button type="submit" id="ileri">Üye olmadan devam et</button></form>';
  bas(TABLO[magaza] === "kod" ? kod : adres); p.g = g; p.adres = adres; p.kart = kart; p.calis = s => p.w.eval(s); return p;
}
const bekleSon = async p => { const n = p.msj.length; for (let t = 0; t < 180 && !p.msj.slice(n).some(m => /^(pay|manual|cart|login)$/.test(m)); t++) await bekle(250); await bekle(300); return p.iz[p.iz.length - 1]; };
// Akinon mağazasının ödeme servisi: üyeliksiz giriş → adres → kargo → kart
async function servis(o) {
  const ss = {}, post = [], sf = n => ({ context_list: [{ page_name: n, page_context: { country: { pk: 1 }, addresses: [], shipping_options: [{ pk: 5, name: "Standart", shipping_amount: "99.99" }] } }] }), y = j => ({ status: 200, text: async () => JSON.stringify(j) }); let yer = "IndexPage";
  const f = async (u, op) => {
    const l = (r, n) => r.test(u) && [{ pk: 1, name: n }], b = l(/address\/city/, ADR0.il) || l(/address\/township/, ADR0.ilce) || l(/address\/district/, ADR0.mahalle); if (b) return y(b);
    if (op && op.method === "POST") { if (/\/address\/(\?|$)/.test(u)) return y({ pk: 9 }); const s = (/page=(\w+)/.exec(u) || [])[1]; post.push(s); yer = { IndexPage: "AddressSelectionPage", AddressSelectionPage: "ShippingOptionSelectionPage", ShippingOptionSelectionPage: "PaymentOptionSelectionPage" }[s] || yer; }
    return y(sf(yer));
  };
  const r = JSON.parse(await new AF("fetch", "document", "sessionStorage", "window", o.checkoutScript)(f, { cookie: "" }, { setItem: (a, b) => { ss[a] = b; }, removeItem: a => { delete ss[a]; }, getItem: a => ss[a] || null }, {}));
  return { r, post, ss };
}
(async () => {
  const SEPETLI = Object.keys(new Function("BRANDS", KOD.slice(0, KOD.indexOf("const SEPET_REHBER") > 0 ? KOD.indexOf("  const SEPET_REHBER") : KOD.indexOf("  const SEPET_YALNIZ")) + "\nreturn SEPET_YOL;")({})).concat(Object.keys(C.BRANDS).filter(s => C.BRANDS[s].rehber));
  bak("sepeti hazırlanan her mağaza tabloda", SEPETLI.every(s => TABLO[s]), SEPETLI.filter(s => !TABLO[s]).join());
  const sonuc = {}, is = [];
  for (const s of Object.keys(TABLO).filter(s => C.BRANDS[s])) for (const izin of [1, 0]) is.push((async () => {
    const bek = TABLO[s], ad = C.BRANDS[s].name + ", izin " + (izin ? "açık" : "kapalı"); let o; try { o = uygulama(s, izin); } catch (e) { bak(ad, false, e.message); return; }
    const yaz = v => { (sonuc[s] = sonuc[s] || {})[izin] = v; };
    if (bek === "musteri") { const m = /dipbuRehber/.test(o.fill) && /"rehber|pullbear\|stradivarius/.test(SRC) && !/"addr":\{/.test(o.fill); yaz(m ? "mağazada ürün" : "?"); bak(ad + ": ürün mağazada açılır, adres sorulmaz", m); return; }
    if (bek === "sepet") { const m = /"sadeceSepet":1/.test(o.fill); yaz(m ? "sepet" : "?"); bak(ad + ": yalnız sepet", m); return; }
    bak(ad + ": adres mağaza ekranına gider", o.fill.includes(ADR0.adres) && !!o.resume);
    // 1) Mağazanın servisiyle (Akinon): izin açıkken form açılmadan karta varılır, kapalıyken misafir formu kullanıcıya kalır
    if (o.checkoutScript && /INJ|context_list/.test(o.checkoutScript)) {
      const v = await servis(o); yaz(v.r.done ? "kart (servis)" : "form: " + v.r.stop);
      if (izin) bak(ad + ": servis karta kadar götürür", v.r.done && v.post.join() === "IndexPage,AddressSelectionPage,ShippingOptionSelectionPage", JSON.stringify(v.r)); else bak(ad + ": servis kutuları atlamaz", !v.r.done && v.r.stop === "onay" && !v.post.length, JSON.stringify(v.r));
    }
    // 2) Sayfadaki formla (öteki mağazalar; Akinon'da servis yanıt vermezse)
    const p = odeme(o, s); p.w.sessionStorage.setItem("dipbuCo", "0"); p.calis(o.fill.replace('"items":', '"basla":"pay","items":')); let yer = await bekleSon(p); const y0 = yer + (yer === "kart" && p.msj.includes("pay") ? "" : ": " + serit(p));
    let el = 0; const devam = async () => { el++; p.calis(o.resume.split('"DEVAM_NO"').join(String(el)).replace('"items":', '"basla":"pay","items":')); yer = await bekleSon(p); };
    if (izin && bek === "kod") { if (yer === "misafir") { p.g("ileri").click(); yer = p.iz[p.iz.length - 1]; } bak(ad + ": koda kadar gelir, kutular işaretli", yer === "kod" && p.kutu.ay, y0 + " | " + kayit(p)); if (yer === "kod") { p.g("otp").value = "123456"; p.g("ileri").click(); await devam(); } }
    if (izin && bek === "adres") { bak(ad + ": adres dolar, Kaydet kullanıcıya kalır", yer === "adres" && [].every.call(p.w.document.querySelectorAll("main [required]"), x => x.type === "checkbox" ? x.checked : x.value), y0 + " | " + kayit(p)); if (yer === "adres") { p.g("ileri").click(); await devam(); } }
    if (!izin) { bak(ad + ": izinsiz hiçbir kutu işaretlenmez, misafir formunda durur", yer === "misafir" && !p.g("ay").checked && !p.g("rz").checked, y0 + " | " + kayit(p)); }
    else bak(ad + ": kart ekranına varır", yer === "kart" && p.msj.includes("pay") && p.kutu.rz !== false && !p.kutu.son, y0 + " | " + JSON.stringify(p.kutu) + " " + p.msj.slice(-4).join() + " | " + kayit(p));
    if (!(sonuc[s] || {})[izin]) yaz(y0 + (el ? " > " + yer : "")); else sonuc[s][izin] += " · form: " + y0;
    bak(ad + ": sipariş verilmez, ileti kutusuna ve son onaya dokunulmaz", !p.iz.includes("SİPARİŞ") && !p.kutu.ti && !(p.g("son") && p.g("son").checked));
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(300); p.w.close();
  })());
  // Zorunlu posta kodu, adreste boş (Hotiç, 30 Aralık): mahallenin kodu yazılır; kullanıcının kodu önce gelir; hiçbiri yoksa uydurulmaz, eksik olan söylenir
  for (const [ad, adr, pksiz, kod] of [["adreste yok, mahalleden gelir", {}, 0, "34710"], ["kullanıcının yazdığı", { pk: "34718" }, 0, "34718"], ["listede olmayan mahalle", { mahalle: "Olmayan Mah" }, 0, ""], ["liste inmedi", {}, 1, ""]]) is.push((async () => {
    const o = uygulama("hotic", 1, adr, pksiz), p = odeme(o, "hotic"); let yz = ""; p.w.document.addEventListener("change", e => { if (e.target.name === "postcode") yz = e.target.value; }, true);
    p.w.sessionStorage.setItem("dipbuCo", "0"); p.calis(o.fill.replace('"items":', '"basla":"pay","items":')); const yer = await bekleSon(p);
    bak("zorunlu posta kodu, " + ad, yz === kod && (kod ? yer === "kart" && p.msj.includes("pay") : yer === "adres" && (adr.mahalle ? 1 : /posta kodu/.test(serit(p)))), yer + " " + yz + " " + serit(p) + " | " + kayit(p));
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(300); p.w.close();
  })());
  /* Kod onaylanınca "Devam et"e basılmadan karta varılır; onay kesin değilse hiçbir şey yapılmaz. Uygulamanın yaptığı taklit edilir: sürücü durunca dur işareti konur,
     izleme betiği 2 saniyede bir çalışır, "Devam et" betiği hiç çalıştırılmaz. bekler: müşteri kodu girip onayladıktan sonra ne oldu */
  const nobet = (p, o) => { const w = p.w; w.sessionStorage.setItem("dipbuStop", "1"); w.__dipbuStop = 1; const f = () => { try { w.eval(o.izle); } catch (e) { p.hata = e.message; } }; f(); return setInterval(f, 2000); };
  const KODLU = ["tac", "linens", "fitmoda"];
  for (const s of KODLU) for (const [durum, varir] of [["kod onaylandı", 1], ["kod yanlış, kutu duruyor", 0], ["kod penceresi kapatıldı, misafir formuna dönüldü", 0], ["adres geldi ama kod yazısı duruyor", 0], ["onaydan sonra sayfa yenilendi", 1], ["kullanıcı araya girdi", 0]]) is.push((async () => {
    const o = uygulama(s, 1); let p = odeme(o, s); p.w.sessionStorage.setItem("dipbuCo", "0"); p.calis(o.fill.replace('"items":', '"basla":"pay","items":')); await bekleSon(p); o.izle = o.izle.replace('"items":', '"basla":"pay","items":'); let t = nobet(p, o);
    const misafir = p.w.document.getElementById("k").innerHTML; if (p.iz[p.iz.length - 1] === "misafir") p.g("ileri").click(); await bekle(2600); const k0 = p.iz[p.iz.length - 1] === "kod" && !!p.w.sessionStorage.getItem("dipbuStop");
    if (/yanlış/.test(durum)) p.g("k").insertAdjacentHTML("beforeend", "<p>Kod hatalı</p>"); else if (/kapatıldı/.test(durum)) p.g("k").innerHTML = misafir; else { p.g("otp").value = "123456"; p.g("ileri").click(); }
    if (/kod yazısı/.test(durum)) p.g("k").insertAdjacentHTML("beforeend", "<p>Telefonunuza gönderilen kodu giriniz</p>");
    if (/yenilendi/.test(durum)) { const ss = Object.assign({}, p.w.sessionStorage), iz = p.iz; clearInterval(t); p.w.close(); p = odeme(o, s); Object.keys(ss).forEach(k => p.w.sessionStorage.setItem(k, ss[k])); p.adres(); p.iz = iz.concat("adres"); t = nobet(p, o); }
    if (/araya/.test(durum)) { for (let i = 0; i < 40 && !p.w.sessionStorage.getItem("dipbuOto"); i++) await bekle(50); p.w.__dipbuStop = 1; p.w.sessionStorage.setItem("dipbuStop", "1"); }
    for (let i = 0; i < (varir ? 120 : 24) && !p.msj.slice(-1).includes("pay"); i++) await bekle(250); const son = p.iz[p.iz.length - 1]; clearInterval(t);
    bak(C.BRANDS[s].name + ", " + durum + ": " + (varir ? "kendiliğinden karta varır" : "ilerlenmez"), k0 && !p.hata && (varir ? son === "kart" && p.msj.includes("pay") && !p.iz.includes("SİPARİŞ") && !!p.w.sessionStorage.getItem("dipbuStop") && !p.w.sessionStorage.getItem("dipbuOto") : son !== "kart" && !p.msj.includes("pay")), k0 + " " + p.iz.join() + " " + p.msj.slice(-4).join() + " " + (p.hata || "") + " " + serit(p) + " | " + kayit(p));
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(300); p.w.close();
  })());
  // Saat&Saat: adres dolu, Kaydet'e kullanıcı basar; kod penceresi adresin üstünde açılır. Pencere vazgeçilip kapanırsa adres formu açık kalır: sürdürülmez
  for (const [durum, varir] of [["kod onaylandı", 1], ["pencere kapatıldı", 0], ["kod hiç sorulmadan form kapandı", 0]]) is.push((async () => {
    const o = uygulama("saatsaat", 1), p = odeme(o, "saatsaat"); p.w.sessionStorage.setItem("dipbuCo", "0"); p.adres(); const d = p.w.document, f = d.querySelector("main form"); f.id = "shipping_address"; const kayd = p.g("ileri"), y = kayd.cloneNode(true); kayd.replaceWith(y); y.textContent = "Kaydet"; p.iz = ["adres"];
    const kapat = () => { f.style.display = "none"; f.querySelectorAll("*").forEach(x => { x.hidden = true; }); d.getElementById("k").insertAdjacentHTML("beforeend", '<p>Deneme Kişi, ' + ADR0.adres + " " + ADR0.mahalle + " " + ADR0.ilce + '</p><button type="button" id="sonraki">Devam et</button>'); p.g("sonraki").addEventListener("click", () => p.kart()); };
    y.addEventListener("click", e => { e.preventDefault(); if (/hiç/.test(durum)) { kapat(); return; } d.body.insertAdjacentHTML("beforeend", '<div role="dialog" id="pen"><label>Doğrulama kodu<input name="otp" id="otp"></label><button type="button" id="on">Onayla</button></div>'); });
    p.calis(o.fill.replace('"items":', '"basla":"pay","items":')); await bekleSon(p); const yer0 = [].every.call(f.querySelectorAll("textarea[required],select[required]"), x => x.value); o.izle = o.izle.replace('"items":', '"basla":"pay","items":'); const t = nobet(p, o);
    y.click(); await bekle(2600); if (p.g("pen")) { p.g("pen").remove(); if (varir) kapat(); }
    for (let i = 0; i < (varir ? 120 : 24) && !p.msj.includes("pay"); i++) await bekle(250); clearInterval(t); const son = p.iz[p.iz.length - 1];
    bak("Saat&Saat, " + durum + ": " + (varir ? "kendiliğinden karta varır" : "ilerlenmez"), yer0 && !p.hata && (varir ? son === "kart" && p.msj.includes("pay") && !p.iz.includes("SİPARİŞ") : son !== "kart"), yer0 + " " + p.iz.join() + " " + p.msj.slice(-4).join() + " " + (p.hata || "") + " " + serit(p) + " | " + kayit(p));
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(300); p.w.close();
  })());
  // Kod istemeyen mağazada izleme betiği sürücüyü taşımaz
  for (const s of ["gap", "dagi", "koton"]) bak(C.BRANDS[s].name + ": izleme betiğinde sürdürme yok", !/DIPBU_DRV\(/.test(uygulama(s, 1).izle));
  // Eski uygulama + yeni sürücü
  for (const s of Object.keys(TABLO).filter(s => C.BRANDS[s] && !/musteri|sepet/.test(TABLO[s]))) is.push((async () => {
    const o = uygulama(s, 1), p = odeme(o, s), cfg = o.fill.split('"riza":1').join('"eski":1'); p.w.sessionStorage.setItem("dipbuCo", "0"); p.calis(cfg.replace('"items":', '"basla":"pay","items":')); await bekleSon(p);
    bak(C.BRANDS[s].name + ", eski uygulama: açık rıza işaretlenmez, kullanıcıya söylenir", p.iz.length === 1 && !p.g("rz").checked && /onayı senin kararın/.test(serit(p)), p.iz.join() + " " + serit(p) + " | " + kayit(p));
    p.w.sessionStorage.setItem("dipbuStop", "1"); await bekle(300); p.w.close();
  })());
  await Promise.all(is);
  if (process.env.DIPBU_KOK || process.argv[2] === "tablo") for (const s of Object.keys(sonuc)) console.log([s, TABLO[s], sonuc[s][1], sonuc[s][0]].join(" | "));
  console.log(kalan ? kalan + " test kaldı, " + gecen + " geçti" : "ödeme tablosu: hepsi geçti (" + gecen + ")"); process.exit(kalan ? 1 : 0);
})();
