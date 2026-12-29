/* Uygulamanın açılış bölümü: YALNIZ telefon paketinde bulunur (build-www.js, www/index.html'e koyar), sitede yoktur ve siteden DEĞİŞTİRİLEMEZ.
   Uygulamanın kodu (app.js, style.css, alt menü, veri yükleyici) dipbu.app'te tek dosya olarak durur (tools/uygulama-paketi.js):
   1) Açılışta telefonda saklanan en yeni sağlam kopya, yoksa paketteki kod çalışır. İnternet beklenmez.
   2) Uygulama açıldıktan sonra yeni sürüm var mı bakılır; bütünüyle inip özeti (SHA-256) tutarsa saklanır, SONRAKİ açılışta kullanılır.
      Uygulama 30 dakikadan uzun arkada kaldıysa ve yarım iş yoksa öne gelirken de geçilir. Kullanılan ekran değişmez.
   3) İnen kod ekranı çizemezse hemen, üç açılış üst üste yarıda kalırsa üçüncüden sonra bırakılır: önceki sağlam kopya, o da yoksa paketteki
      kod açılır. Bırakılan kopya bir daha alınmaz.
   4) Yönetim sayfası > Ayarlar'daki düğme (API /uygulama) bütün telefonları paketteki koda döndürür.
   Apple 2.5.2 / sözleşme 3.3.1(B): bu yolla yeni özellik gönderilmez (tools/uygulama-paketi.js başındaki kural).
   Oturum, sepet, favori localStorage'da, ürün listesi "dipbu-veri"de durur; buradaki hiçbir adım onlara dokunmaz. */
(function () {
  var AD = "dipbu-uyg", SITE = "https://dipbu.app/", KABUK = window.DIPBU_KABUK, V0 = window.DIPBU_PAKET_V;
  var yuk = document.getElementById("yukleyici"), simdi = null, acildi = false, hazir = false, bakiyor = false, sonBak = 0, gizli = 0;
  function oku() { var d = null; try { d = JSON.parse(localStorage.getItem(AD)); } catch (e) {} d = d && typeof d === "object" ? d : {}; if (!Array.isArray(d.kotu)) d.kotu = []; d.n = +d.n || 0; return d; }
  function yaz(d) { try { var s = JSON.stringify(d); localStorage.setItem(AD, s); return localStorage.getItem(AD) === s; } catch (e) { return false; } }
  function betik(t) { var s = document.createElement("script"); s.text = t; document.body.appendChild(s); }

  // Kopyalar: "a" en son inen, "b" ondan önceki sağlam. Tek işlemde yazılır: yarım kopya kalamaz
  function depo(kip, is) {
    return new Promise(function (ok, no) {
      var r = indexedDB.open(AD, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("k"); };
      r.onerror = r.onblocked = function () { no(new Error("depo")); };
      r.onsuccess = function () {
        var db = r.result, x, son;
        try { x = db.transaction("k", kip); son = is(x.objectStore("k")); } catch (e) { db.close(); no(e); return; }
        x.oncomplete = function () { db.close(); ok(son); }; x.onerror = x.onabort = function () { db.close(); no(new Error("depo")); };
      };
    });
  }
  function kopyalar() { return depo("readonly", function (o) { return [o.get("a"), o.get("b")]; }).then(function (l) { return [l[0].result, l[1].result]; }); }
  function gecerli(p, d) { return !!p && p.v > V0 && p.enAz <= KABUK && d.kotu.indexOf(p.sha) < 0 && !!p.app && !!p.css && !!p.govde && !!p.yukleyici; }

  /* ---------- açılış ---------- */
  function paketteki() { simdi = null; window.DIPBU_PAKET = null; betik(yuk.textContent); }
  function birak(sha) {   // bozuk kopya: bir daha alınmaz, sayfa ondan önceki sağlam kopyayla yeniden açılır
    var d = oku(); if (d.kotu.indexOf(sha) < 0) d.kotu.push(sha); d.kotu = d.kotu.slice(-20); d.n = 0; d.d = "";
    if (yaz(d)) location.reload(); else depo("readwrite", function (o) { o.clear(); }).then(function () { location.reload(); }, function () {});
  }
  function ciziliMi() { return acildi && !!document.querySelector("#app > :not(.iskelet):not(.seo)") && !document.querySelector("#app .hata-ekrani"); }
  function ac(p) {
    simdi = p;
    var st = document.createElement("style"), l = document.querySelector('link[rel="stylesheet"]'), app = document.getElementById("app"), x;
    st.textContent = p.css; l.parentNode.insertBefore(st, l); l.parentNode.removeChild(l);
    while ((x = app.nextSibling) && x !== yuk) x.parentNode.removeChild(x);
    app.insertAdjacentHTML("afterend", p.govde);
    var bitti = false;
    window.DIPBU_PAKET = { v: p.v, calistir: function () {   // veri yükleyici, ürünler gelince çağırır
      bitti = true; betik(p.app + "\n//# sourceURL=app-" + p.v + ".js");
      if (!ciziliMi()) birak(p.sha); else setTimeout(saglam, 5000);
    } };
    betik(p.yukleyici);
    // Yükleyicinin kendisi bozuksa: ekran açıkken 60 sn içinde uygulama hiç başlamadı (internetsiz açılış en çok 20 sn sürer)
    var sn = 0, t = setInterval(function () { if (bitti) clearInterval(t); else if (document.visibilityState !== "hidden" && ++sn >= 60) { clearInterval(t); birak(p.sha); } }, 1000);
  }
  function saglam() { if (!simdi) return; var d = oku(); d.iyi = simdi.sha; d.n = 0; d.d = ""; yaz(d); }
  window.DIPBU_ACILDI = function () { acildi = true; };   // app.js'in son satırı

  var secildi = false;
  function sec(l) {
    if (secildi) return; secildi = true;
    var d = oku(), p = null, i;
    if (!d.kapali) for (i = 0; i < l.length && !p; i++) {
      if (!gecerli(l[i], d)) continue;
      if (d.d === l[i].sha && d.n >= 3) { d.kotu.push(l[i].sha); d.n = 0; d.d = ""; continue; }
      p = l[i];
    }
    if (p && p.sha !== d.iyi) { d.n = d.d === p.sha ? d.n + 1 : 1; d.d = p.sha; }
    if (!yaz(d)) p = null;   // sayaç tutulamıyorsa geri dönüş de çalışmaz: paketteki kod
    if (!p) { paketteki(); return; }
    try { ac(p); } catch (e) { birak(p.sha); }
  }
  setTimeout(function () { sec([]); }, 1500);   // depo yanıt vermezse beklenmez
  try { kopyalar().then(sec, function () { sec([]); }); } catch (e) { sec([]); }

  /* ---------- yeni sürüm ---------- */
  function sha256(b) {
    var K = [], H = [], n = 2, i, j, asal, w = new Int32Array(64), kes = function (x) { return (x - Math.floor(x)) * 4294967296 | 0; };
    for (; K.length < 64; n++) { asal = true; for (i = 2; i * i <= n; i++) if (n % i === 0) { asal = false; break; } if (asal) { if (H.length < 8) H.push(kes(Math.sqrt(n))); K.push(kes(Math.cbrt(n))); } }
    var u = b.length, m = new Uint8Array(((u + 8 >> 6) + 1) << 6), dv = new DataView(m.buffer); m.set(b); m[u] = 128;
    dv.setUint32(m.length - 8, Math.floor(u / 536870912)); dv.setUint32(m.length - 4, u << 3 >>> 0);
    for (i = 0; i < m.length; i += 64) {
      for (j = 0; j < 64; j++) {
        if (j < 16) w[j] = dv.getInt32(i + j * 4);
        else { var p = w[j - 15], q = w[j - 2]; w[j] = w[j - 16] + w[j - 7] + ((p >>> 7 | p << 25) ^ (p >>> 18 | p << 14) ^ p >>> 3) + ((q >>> 17 | q << 15) ^ (q >>> 19 | q << 13) ^ q >>> 10) | 0; }
      }
      var h = H.slice();
      for (j = 0; j < 64; j++) {
        var e = h[4], a = h[0], t1 = h[7] + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & h[5] ^ ~e & h[6]) + K[j] + w[j] | 0;
        var t2 = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & h[1] ^ a & h[2] ^ h[1] & h[2]) | 0;
        h = [t1 + t2 | 0, a, h[1], h[2], h[3] + t1 | 0, e, h[5], h[6]];
      }
      for (j = 0; j < 8; j++) H[j] = H[j] + h[j] | 0;
    }
    return H.map(function (x) { return ("0000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
  }
  function al(u, sure, is) {   // süre dolarsa ya da bağlantı kesilirse hata; hiçbir şey yazılmamıştır
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, sure);
    return fetch(u, { cache: "no-store", signal: c.signal }).then(function (r) { if (!r.ok) throw new Error("http"); return is(r); })
      .then(function (x) { clearTimeout(t); return x; }, function (e) { clearTimeout(t); throw e; });
  }
  var json = function (r) { return r.json(); };
  function bak() {
    if (bakiyor || document.visibilityState === "hidden" || Date.now() - sonBak < 6e5) return;
    bakiyor = true; sonBak = Date.now();
    al(SITE + "api/uygulama", 15000, json).then(function (y) {
      var d = oku();
      if (y.kapali === 1) { if (!d.kapali) { d.kapali = 1; yaz(d); } if (simdi) hazir = true; return depo("readwrite", function (o) { o.clear(); }); }
      if (y.kapali !== 0) return;
      if (d.kapali) { d.kapali = 0; yaz(d); }
      return al(SITE + "data/uyg/son.json?t=" + Date.now(), 15000, json).then(function (s) {
        if (!(s.v > (simdi ? simdi.v : V0)) || !(s.enAz <= KABUK) || !/^[0-9a-f]{64}$/.test(s.sha) || d.kotu.indexOf(s.sha) >= 0) return;
        return kopyalar().then(function (l) {
          if (l[0] && l[0].sha === s.sha) { hazir = true; return; }   // önceden indi, açılışı bekliyor
          return al(SITE + "data/uyg/" + s.sha + ".json", 180000, function (r) { return r.arrayBuffer(); }).then(function (b) {
            b = new Uint8Array(b); if (b.length !== s.boy || sha256(b) !== s.sha) throw new Error("özet");
            var p = JSON.parse(new TextDecoder().decode(b)); p.sha = s.sha; if (!gecerli(p, oku())) return;
            return depo("readwrite", function (o) { if (simdi && oku().iyi === simdi.sha) o.put(simdi, "b"); o.put(p, "a"); }).then(function () { hazir = true; });
          });
        });
      });
    }).then(function () { bakiyor = false; }, function () { bakiyor = false; sonBak = Date.now() - 54e4; });   // olmadı: bir dakika sonra yeniden denenebilir
  }
  setTimeout(bak, 6000); setInterval(bak, 60000); window.addEventListener("online", bak);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      gizli = Date.now(); var d = oku();
      if (simdi && d.d === simdi.sha && d.n > 0) { d.n--; yaz(d); }   // açılış bitmeden kullanıcı çıktı: kodun suçu değil
      return;
    }
    // Uzun aradan sonra öne geldi: yeni bir açılış gibidir. Yarım iş varsa (app.js, DIPBU_BOS) geçilmez, sonraki açılışı bekler
    var ara = gizli ? Date.now() - gizli : 0; gizli = 0;
    if (hazir && ara >= 18e5) { var bos = false; try { bos = !!window.DIPBU_BOS && window.DIPBU_BOS() === true; } catch (e) {} if (bos) { location.reload(); return; } }
    bak();
  });
  // Siteyle gelen kod pakette olmayan bir görsel isterse dipbu.app'ten alınır
  document.addEventListener("error", function (e) {
    var m = e.target; if (!m || m.tagName !== "IMG" || m.dataset.site) return;
    var y = (m.getAttribute("src") || "").replace(location.origin, ""); if (/^\/?assets\//.test(y)) { m.dataset.site = "1"; m.src = SITE + y.replace(/^\//, ""); }
  }, true);
})();
