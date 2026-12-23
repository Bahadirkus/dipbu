/* Yönetim → Test: canlı sitenin denetimi (yonetim.html yalnızca düğmeye basınca yükler). Hiçbir şeyi değiştirmez, mağaza
   sitelerine istek atmaz; yalnızca Dipbu'nun yayındaki dosyalarına ve sayfalarına bakar.
   veri(W, simdi): ürün verisi · sayfa(W, ...): sitenin kendisi gizli bir çerçevede açılıp ekranda yazan okunur · dosya(W): katalog dosyaları.
   Kurallar assets/app.js'tekinin kopyası değil, ayrıca yazılmış hâlidir: iki sonuç tutmazsa sorun görünür. app.js'te kural bilerek
   değişirse burası da değişir; tools/yayin-testi.js ikisini her yayında karşılaştırır.
   Sonuç: { ad, durum: "iyi" | "bak" | "sorun", ozet, bul: [{ yazi, n, ornek: [{ ad, href }] }] } */
(function (W0) {
  "use strict";
  var SAAT = 36e5, GUNDK = 1440;
  var say = function (n) { return (+n || 0).toLocaleString("tr-TR"); };
  var an = function (v) { return Date.parse(v + ":00+03:00") || 0; };
  var trGun = function (t) { return new Date(t + 3 * SAAT).toISOString().slice(0, 10); };
  var fiyat = function (x) { return x.bp > 0 && x.bp < x.now ? x.bp : x.now; };
  // Dipbu onaylı: düşüşü kendi ölçümümüzde gördük; hem 5 TL'yi hem %1'i geçiyor; önceki fiyattan düştüyse en çok 30 gün önce
  function onayli(x) {
    var f = fiyat(x), once = x.onc > f ? x.onc : x.r30 > f ? x.r30 : 0;
    if (!once || once - f < 5 || (once - f) / once < 0.01) return false;
    return (x.r30 > f && x.tk >= 1) || (x.onc > f && x.dd >= 0 && x.dd <= 30);
  }
  function son24(x, W, t) {
    if (!onayli(x)) return false;
    var gun = String((W.PRODUCT_SEEN || {})[x.s] || W.PRODUCTS_SEEN_AT || "").slice(0, 10);
    return (x.dz > 0 && t / 6e4 - x.dz <= GUNDK) || (x.dd === 0 && gun === trGun(t));
  }
  // Uygulamadaki ürün kimliği (app.js pidOf): örnekler Dipbu'daki ürün sayfasına gider
  function kimlik(u) {
    var a = 0xdeadbeef, b = 0x41c6ce57, i, c;
    for (i = 0; i < u.length; i++) { c = u.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  function Satir(ad) { this.ad = ad; this.durum = "iyi"; this.ozet = ""; this.bul = []; this._ = {}; }
  // Bulgu ekler; aynı yazı tek satırda sayılır, en çok 5 örnek tutulur
  Satir.prototype.ekle = function (durum, yazi, ornek, n) {
    var b = this._[yazi]; if (!b) this.bul.push(b = this._[yazi] = { yazi: yazi, n: 0, ornek: [], durum: durum });
    b.n += n == null ? 1 : n; if (ornek && b.ornek.length < 5) b.ornek.push(ornek);
    if (durum === "sorun" || this.durum === "iyi") this.durum = durum;
  };
  var bitir = function (l) { l.forEach(function (r) { delete r._; }); return l; };
  var GIYIM = /^(mont|ceket|elbise|triko|sweat|gomlek|bluz|tisort|pantolon|spor|takim|tesettur|pijama|icgiyim|ayakkabi|bot)$/;
  var BEDENSIZ = /^(STD|STND|ST|STANDART|STANDARD|U|NS)$/i;
  /* Ürün adının son sözcüğü ürünün ne olduğunu söyler ("… Kadın Sneaker"). Kural bilerek dardır: yalnızca tartışmasız türler.
     Yerinde sayılan ayrımlar: cüzdan aksesuarda, ev terliği pijama ve evde, "takım elbise" takımda durur. */
  var TUR = [
    ["ayakkabi", /(^|\s)(sneaker|ayakkabı|ayakkabısı|terlik|terliği|sandalet|babet|loafer|stiletto)$/, /ev (terliği|terlik|ayakkabısı|botu)|panduf|banyo/],
    ["bot", /(^|\s)(bot|botu|çizme|çizmesi)$/, /ev botu|panduf/], ["mont", /(^|\s)(mont|montu|kaban|kabanı|parka)$/], ["elbise", /(^|\s)(elbise|elbisesi)$/, /takım elbise/],
    ["pantolon", /(^|\s)(pantolon|pantolonu)$/], ["gomlek", /(^|\s)(gömlek|gömleği)$/], ["tisort", /(^|\s)(t-shirt|tişört|tişörtü)$/], ["triko", /(^|\s)(kazak|kazağı|hırka)$/],
    ["sweat", /(^|\s)sweatshirt$/], ["corap", /(^|\s)(çorap|çorabı)$/], ["canta", /(^|\s)(çanta|çantası)$/]];
  // Bu türlerin karışması yanlış sayılmaz (bot/ayakkabı, spor kategorisindeki eşofman üstü gibi)
  var YAKIN = { "ayakkabi>bot": 1, "bot>ayakkabi": 1, "canta>aksesuar": 1 };   // ev giyimi takımının parçaları (pantolon, tişört…) mağazada pijama bölümündedir: pijama hiç sorgulanmaz
  function yanlisKategori(ad, p) {
    var a = String(ad).toLocaleLowerCase("tr").trim(), i, t; if (p === "pijama" || (p === "corap" && /babet$/.test(a))) return "";   // babet çorap da var
    for (i = 0; i < TUR.length; i++) { t = TUR[i]; if (t[1].test(a)) return t[0] !== p && !YAKIN[t[0] + ">" + p] && !(t[2] && t[2].test(a)) && !(p === "ceket" && /ceket/.test(a)) ? t[0] : ""; }
    return "";
  }

  function veri(W, t) {
    var D = W.DEALS || [], B = W.BRANDS || {}, Z = W.KATSUZ, I = W.KATINDEX, A = W.KATAD, P = {}, o = [], SEEN = W.PRODUCT_SEEN || {}, sat = function (ad) { var r = new Satir(ad); o.push(r); return r; };
    (W.PRODUCTS || []).forEach(function (p) { P[p.k] = p; });
    var mag = function (s) { return (B[s] || {}).name || s; }, kat = function (p) { return (P[p] || {}).name || p; };
    var orn = function (x, not) { return { ad: mag(x.s) + " · " + x.n + (not ? " · " + not : ""), href: "index.html#/dipbu?p=" + kimlik(x.u || "") }; };
    var tl = function (n) { return say(n) + " TL"; }, r, k;

    // Tazelik
    r = sat("Veri güncel mi"); var anlar = Object.keys(SEEN).map(function (s) { return an(SEEN[s]); }), son = Math.max.apply(null, anlar.concat(an(W.PRODUCTS_SEEN_AT || "")));
    var bayat = {};
    if (!D.length) r.ekle("sorun", "Ürün listesi boş");
    if (t - son > 30 * SAAT) r.ekle("sorun", "Hiçbir mağaza " + Math.round((t - son) / SAAT) + " saattir okunmadı", null, 0);
    Object.keys(SEEN).forEach(function (s) { if (son - an(SEEN[s]) > 14 * SAAT) { bayat[s] = 1; r.ekle("sorun", "Mağaza okunamıyor, ürünleri sitede gizlendi", { ad: mag(s) }); } });
    if (I && I.m) Object.keys(I.at || {}).forEach(function (s) { if (!bayat[s] && son - an(I.at[s]) > 14 * SAAT) r.ekle("sorun", "Mağazanın tam ürün listesi geride kaldı", { ad: mag(s) }); });
    r.ozet = Object.keys(SEEN).length + " mağaza, son okuma " + new Date(son).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

    var G = D.filter(function (x) { return B[x.s] && P[x.p] && x.u && !bayat[x.s]; });
    // Dipbu onaylı
    r = sat("Dipbu onaylı ürünler"); var on = G.filter(onayli);
    if (!on.length) r.ekle("sorun", "Onaylı ürün kalmamış; fiyat ölçümü durmuş olabilir", null, 0);
    on.forEach(function (x) {
      var f = fiyat(x), once = x.onc > f ? x.onc : x.r30;
      if (x.dip > 0 && x.dip > f + 0.01) r.ekle("sorun", "Ölçtüğümüz en düşük fiyat, bugünkü fiyattan yüksek yazıyor", orn(x, tl(x.dip) + " / " + tl(f)));
      if (!(x.tk >= 1)) r.ekle("sorun", "Fiyatı izlenmemiş ürüne onay verilmiş", orn(x));
      if (f / once < 0.1) r.ekle("bak", "Fiyat %90'dan çok düşmüş görünüyor; mağazada bir bak", orn(x, tl(once) + " → " + tl(f)));
    });
    r.ozet = say(on.length) + " ürünün düşüşünü kendimiz ölçtük";

    // Son 24 saat
    r = sat("Son 24 saat"); var y24 = on.filter(function (x) { return son24(x, W, t); });
    on.forEach(function (x) { if (x.dz > t / 6e4 + 10) r.ekle("sorun", "Düşüş saati gelecekte yazıyor", orn(x)); });
    y24.forEach(function (x) {
      if (x.dd > 1) r.ekle("sorun", "24 saat içinde yazıyor ama düşüş " + x.dd + " gün önce ölçülmüş", orn(x));
      if (!(x.onc > fiyat(x))) r.ekle("sorun", "Bugün düştü yazıyor ama önceki fiyatı daha yüksek değil", orn(x));
    });
    if (!y24.length) r.ekle("bak", "Son 24 saatte düşen ürün yok; ürün yenilemesi gecikmiş olabilir", null, 0);
    r.ozet = say(y24.length) + " ürünün düşüşü 24 saat içinde ölçülmüş";

    // Fiyat
    r = sat("Fiyatlar"); var gor = {};
    G.forEach(function (x) {
      if (!(x.now > 0)) r.ekle("sorun", "Fiyatı olmayan ürün", orn(x));
      else if (x.now < 10) r.ekle("bak", "10 TL'nin altında fiyat", orn(x, tl(x.now)));
      if (gor[x.u]) r.ekle("sorun", "Aynı ürün listede iki kez", orn(x)); gor[x.u] = 1;
    });

    // Katalogla karşılaştırma: indirim listesi ile tam ürün listesi aynı okumadan çıkar; ayrılırsa ürün mağaza listesinden düşmüş demektir
    var F = r, S = sat("Stok"), Z1 = sat("Bedenler"), K = sat("Kategoriler"), ka = sat("Bağlantı ve fotoğraflar");
    var eslesme = Z && Z.dk === String(W.PRODUCTS_SEEN_AT || "") + "|" + D.length, var1 = {}, top = 0, adVar = !!(A && Z), kn = {}, bedenYok = {};
    if (!Z || !Z.m || !I || !I.m) S.ekle("sorun", "Tam ürün listesi açılamadı", null, 0);
    else {
      if (adVar) adVar = A.imza === Object.keys(Z.m).sort().map(function (s) { return s + ":" + Z.m[s].r.length; }).join(",");
      if (!adVar) K.ekle("sorun", "Arama listesi ürün listesiyle uyuşmuyor", null, 0);
      if (!eslesme) S.ekle("sorun", "İndirim listesi ile tam ürün listesi farklı zamana ait; yayın sürüyorsa birkaç dakika sonra yeniden dene", null, 0);
      Object.keys(Z.m).forEach(function (s) {
        var m = Z.m[s], i = 0;
        m.p.forEach(function (e) {
          var p = e[0], j, a, x, ad, y; kn[s + "|" + p] = (kn[s + "|" + p] || 0) + e[2];
          for (j = 0; j < e[2]; j++, i++) {
            a = m.r[i]; top++; ad = adVar ? A.m[s][i].split("\u0001")[0] : ""; x = eslesme && a[5] >= 0 ? D[a[5]] : null;
            var g = x && !bayat[s] ? orn(x) : { ad: mag(s) + " · " + (ad || kat(p)) };
            if (!(a[0] > 0)) F.ekle("sorun", "Fiyatı olmayan ürün", g);
            else if (a[1] && a[1] < a[0]) F.ekle("sorun", "Eski fiyat, bugünkü fiyattan düşük", g);
            if (GIYIM.test(p) && (!a[3] || a[3].split("|").every(function (v) { return BEDENSIZ.test(v.trim()); }))) bedenYok[s] = (bedenYok[s] || 0) + 1;
            if (ad && P[p] && (y = yanlisKategori(ad, p))) K.ekle("bak", "Adı başka bir kategoriyi söylüyor", { ad: g.ad + " · " + kat(p) + " içinde, " + kat(y) + " olabilir", href: g.href });
            if (!x) continue; var1[a[5]] = 1;
            if (x.p !== p) K.ekle("sorun", "Ürün iki listede farklı kategoride", orn(x, kat(x.p) + " / " + kat(p)));
            var ode = a[9] || a[0];   // "Sepette" ürününde ilk alan etiket, a[9] ödenecek tutar (tools/build-suzgec.js); kendi içinde ikisi de tutmalı
            if (x.now !== ode) F.ekle("sorun", "Fiyat iki listede farklı", orn(x, tl(x.now) + " / " + tl(ode)));
            else if ((x.et > x.now ? x.et : x.now) !== a[0]) F.ekle("sorun", "Sepetten önceki fiyat iki listede farklı", orn(x, tl(x.et || x.now) + " / " + tl(a[0])));
            var bs = a[3] ? a[3].split("|").length : 0; if (bs < 24 && (x.sz || []).length > bs)   // katalog satırı en çok 24 beden tutar
              S.ekle("sorun", "Tükenmiş beden stokta görünüyor", orn(x));
          }
        });
      });
      if (eslesme) D.forEach(function (x, i) { if (!var1[i] && B[x.s] && !bayat[x.s]) S.ekle("sorun", "Mağazanın listesinde artık yok ama indirimde görünüyor", orn(x)); });
      Object.keys(bedenYok).sort(function (a, b) { return bedenYok[b] - bedenYok[a]; }).forEach(function (s) { Z1.ekle("bak", mag(s) + ", bedeni yazmayan", null, bedenYok[s]); });
      // Kategoriler
      var dolu = {};
      Object.keys(I.m).forEach(function (s) { Object.keys(I.m[s]).forEach(function (p) {
        if (!P[p]) K.ekle("sorun", "Sitede karşılığı olmayan kategori, ürünleri görünmüyor", { ad: mag(s) + " · " + p }, I.m[s][p]); dolu[p] = (dolu[p] || 0) + I.m[s][p];
        if (I.m[s][p] !== (kn[s + "|" + p] || 0)) K.ekle("sorun", "Kategoride yazan sayı ile ürün sayısı farklı", { ad: mag(s) + " · " + kat(p) + " · " + say(I.m[s][p]) + " / " + say(kn[s + "|" + p]) });
      }); });
      for (k in P) if (!dolu[k]) K.ekle("bak", "Kategoride hiç ürün yok", { ad: kat(k) });
      K.ozet = Object.keys(dolu).length + " kategoride " + say(top) + " ürün tarandı";
    }
    G.forEach(function (x) { if (!P[x.p]) K.ekle("sorun", "Sitede karşılığı olmayan kategori, ürünleri görünmüyor", orn(x)); });
    F.ozet = say(top || G.length) + " ürünün fiyatı karşılaştırıldı";
    S.ozet = say(G.length) + " indirimli ürün mağazaların son listesinde arandı";
    Z1.ozet = Z1.bul.length ? say(Object.keys(bedenYok).reduce(function (a, s) { return a + bedenYok[s]; }, 0)) + " üründe beden yazmıyor" : "Giyim ve ayakkabıda her ürünün bedeni var";
    G.forEach(function (x) {
      if (!/^https:\/\//.test(x.u)) ka.ekle("sorun", "Mağaza bağlantısı bozuk", orn(x));
      if (!x.aff) ka.ekle("sorun", "Satıştan kazanç bağlantısı yok", orn(x));
      if ((W.IMG_OK || {})[x.s] && !/^https:\/\//.test(x.img || "")) ka.ekle("bak", "Fotoğrafı olmayan ürün", orn(x));
    });
    ka.ozet = say(G.length) + " indirimli ürüne bakıldı";
    return bitir(o);
  }

  // --- Sitenin kendisi: çerçevedeki uygulama gezilir, ekranda yazan sayı ve kartlar veriyle karşılaştırılır ---
  var bekle = function (f, ms) { return new Promise(function (ok) { var t = Date.now(); (function d() { var v = null; try { v = f(); } catch (e) {} if (v || Date.now() - t > ms) return ok(v); setTimeout(d, 60); })(); }); };
  function sayfa(W, simdi, ilerle) {
    var d = function () { return W.document; }, B = W.BRANDS || {}, bas = new Satir("Son 24 saat ve Dipbu onaylı sayfaları"), ks = new Satir("Kategori sayfaları"), hatalar = new Satir("Sayfa hatası"), M = {}, SEEN = W.PRODUCT_SEEN || {}, kac = 0;
    var son = Math.max.apply(null, Object.keys(SEEN).map(function (s) { return an(SEEN[s]); }).concat(0)), P = {};
    (W.PRODUCTS || []).forEach(function (p) { P[p.k] = p; });
    W.addEventListener("error", function (e) { if (e.message) hatalar.ekle("sorun", "Site gezilirken hata verdi", { ad: String(e.message).slice(0, 120) }); });
    var G = (W.DEALS || []).filter(function (x) { return B[x.s] && P[x.p] && x.u && (!SEEN[x.s] || son - an(SEEN[x.s]) <= 14 * SAAT); });
    G.forEach(function (x) { M[x.u] = x; });
    function bir(r, ad, yol, uyar) {
      var tam = "index.html" + yol, link = { ad: ad, href: tam }, eski = d().querySelectorAll(".lsay,.empty"), i;
      for (i = 0; i < eski.length; i++) eski[i].setAttribute("data-eski", "");
      var a = d().createElement("a"); a.href = yol; a.hidden = true; d().body.appendChild(a); a.click(); a.remove();   // ziyaretçi gibi: sitenin kendi bağlantı yolu
      return bekle(function () { var l = d().querySelector(".lsay:not([data-eski]),.empty:not([data-eski])"); return l && !/yükleniyor/i.test(l.textContent) ? l : null; }, 15000).then(function (l) {
        var l2 = G.filter(uyar), model = {}, tekil = 0;
        // Aynı modelin renkleri tek kart; aynı ürünün pahalısı gizlenebilir. O yüzden ekrandaki sayı veridekinden az olabilir, çok olamaz
        l2.forEach(function (x) { var a = x.md ? x.s + "|" + x.md : x.u; if (!model[a]) { model[a] = 1; tekil++; } });
        if (!l) { r.ekle("sorun", "Sayfa açılmadı", link); return; }
        var b = l.querySelector("b"), n = b && !l.classList.contains("empty") ? +b.textContent.replace(/\D/g, "") : 0; kac++;
        if (n > l2.length) r.ekle("sorun", "Sayfada kurala uymayan ürün var", { ad: ad + " · ekranda " + say(n) + ", olması gereken en çok " + say(l2.length), href: tam });
        else if (n < tekil / 2) r.ekle("sorun", "Sayfada ürünler eksik", { ad: ad + " · ekranda " + say(n) + ", veride " + say(tekil), href: tam });
        var kart = d().querySelectorAll(".pcard[data-pu]"), x, f;
        if (n && !kart.length) r.ekle("sorun", "Sayfada ürün kartı çıkmıyor", link);
        for (i = 0; i < kart.length; i++) {
          x = M[kart[i].getAttribute("data-pu")]; var o = { ad: ad + " · " + ((kart[i].querySelector(".pn") || {}).textContent || ""), href: "index.html" + kart[i].getAttribute("href") };
          if (!x || !uyar(x)) { r.ekle("sorun", "Bu sayfada olmaması gereken ürün", o); continue; }
          f = kart[i].querySelector(".pbk b") || kart[i].querySelector(".p-price b");
          if (!f || Math.abs(parseFloat(f.textContent.replace(/[^\d,]/g, "").replace(",", ".")) - fiyat(x)) > 1) r.ekle("sorun", "Kartta yazan fiyat verideki fiyattan farklı", o);
        }
      });
    }
    var isler = [[bas, "Son 24 saat", "#/dipbu?k=all&z=g", function (x) { return son24(x, W, simdi()); }], [bas, "Dipbu onaylı", "#/dipbu?k=all&d=1", onayli]]
      .concat((W.PRODUCTS || []).map(function (p) { return [ks, p.name, "#/urun/" + p.k + "?k=all&d=1", function (x) { return x.p === p.k && onayli(x); }]; }));
    return isler.reduce(function (z, a, i) { return z.then(function () { if (ilerle) ilerle(i + 1, isler.length); return bir(a[0], a[1], a[2], a[3]); }); }, Promise.resolve()).then(function () {
      bas.ozet = "İki sayfa açılıp ekrandaki ürünler tek tek kontrol edildi"; ks.ozet = say((W.PRODUCTS || []).length) + " kategori sayfası açılıp kontrol edildi";
      return bitir(hatalar.bul.length ? [bas, ks, hatalar] : [bas, ks]);
    });
  }

  // --- Katalog dosyaları yayında mı (yalnızca başlık istenir, içerik inmez) ---
  function dosya(W, iste) {
    var I = W.KATINDEX || {}, l = [], r = new Satir("Ürün dosyaları"), i = 0;
    Object.keys(I.m || {}).forEach(function (s) { Object.keys(I.m[s]).forEach(function (p) { var k = ((I.k || {})[s] || {})[p] || 1, n; for (n = 1; n <= k; n++) l.push(s + "-" + p + (n > 1 ? "-" + n : "")); }); });
    var kol = function () { if (i >= l.length) return Promise.resolve(); var a = l[i++];
      // Tek bir kopan istek "dosya yok" demek değildir: iki kez daha denenir
      var dene = function (kalan) { return iste("data/katalog/" + a + ".js").catch(function () { return false; }).then(function (ok) { return ok || !kalan ? ok : new Promise(function (z) { setTimeout(z, 700); }).then(function () { return dene(kalan - 1); }); }); };
      return dene(2).then(function (ok) { if (!ok) r.ekle("sorun", "Dosya açılmıyor, içindeki ürünler görünmez", { ad: a }); return kol(); }); };
    return Promise.all([1, 2, 3, 4, 5, 6].map(kol)).then(function () { if (!l.length) r.ekle("sorun", "Katalog dizini boş", null, 0); r.ozet = say(l.length) + " dosyanın yayında olduğuna bakıldı"; return bitir([r]); });
  }

  // Siteyi gizli çerçevede açar: ziyaretçinin gördüğü sürüm ve veri denetlenir
  function siteyiAc(belge) {
    var f = belge.createElement("iframe"); f.title = "Denetlenen site"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1;
    f.style.cssText = "position:fixed;left:-9999px;top:0;width:390px;height:844px;border:0;visibility:hidden"; f.src = "index.html?denetim=" + Date.now() + "#/dipbu?k=all"; belge.body.appendChild(f);
    var W = function () { return f.contentWindow; };
    var yukle = function (ad) { return new Promise(function (ok) { var s = W().document.createElement("script"); s.src = "data/katalog/" + ad + ".js?t=" + Math.floor(Date.now() / 6e4); s.onload = s.onerror = function () { ok(); }; W().document.body.appendChild(s); }); };
    return bekle(function () { return W().DEALS && !W().DIPBU_ILK && W().document.querySelector(".lsay,.empty"); }, 60000).then(function (v) {
      if (!v) { f.remove(); throw new Error("Site açılmadı. İnternetini kontrol edip yeniden dene."); }
      return yukle("index").then(function () { return Promise.all([yukle("suzgec"), yukle("adlar")]); }).then(function () { return f; });
    });
  }

  W0.DENETIM = { veri: veri, sayfa: sayfa, dosya: dosya, siteyiAc: siteyiAc, onayli: onayli, son24: son24, kimlik: kimlik, yanlisKategori: yanlisKategori };
})(typeof window !== "undefined" ? window : globalThis);
