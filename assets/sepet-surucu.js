/* Dipbu sepet sürücüsü
   Yalnızca Dipbu uygulamasının içinde açılan mağaza ekranında, mağazanın kendi alan adında çalışır.
   Kullanıcının Dipbu sepetindeki ürünleri mağazanın sitesinde bir insanın yapacağı gibi sepete ekler:
     ürün sayfasını açar → bedeni seçer → "Sepete ekle"ye basar → sonucu denetler → sepeti açar →
     ödeme adımına geçer → kayıtlı adresi boş alanlara yazar → kart adımında durur.
   Kural: emin olmadığı şeyi yapmaz. Beden birebir eşleşmezse eklemez; sepette göremediğini "eklendi" saymaz;
   sipariş veren ya da ödeme başlatan hiçbir düğmeye basmaz; şifre ve kart alanına dokunmaz.
   Beklenmeyen bir şey olursa (pencere, giriş duvarı, bulunamayan alan) önce kendi çözmeyi dener,
   çözemezse nerede kaldığını yazıp ekranı kullanıcıya bırakır.
   Durum sessionStorage'da tutulur; sayfa değişince kaldığı yerden sürer.
   CFG: { run, store, items: [{ u, aff, sz, n }], addr, cart, dry } */
window.DIPBU_DRV = function (CFG) {
  "use strict";
  if (window.__dipbuDrvOn === CFG.run) return; window.__dipbuDrvOn = CFG.run;
  var KEY = "dipbuDrv", LOG = (window.__dipbuLog = window.__dipbuLog || []);
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var fold = function (s) { return String(s == null ? "" : s).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[âîû]/g, function (c) { return c === "â" ? "a" : c === "î" ? "i" : "u"; }).replace(/[^a-z0-9]+/g, " ").trim(); };
  var vis = function (e) { return !!(e && e.getClientRects && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"); };
  var txt = function (e) { return fold(e.innerText || e.textContent || e.value || e.getAttribute("aria-label") || ""); };
  var post = function (c) { LOG.push("msg:" + c.slice(0, 60)); try { window.webkit.messageHandlers.dipbu.postMessage(c); } catch (e) {} };
  var S = null;
  try { S = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) {}
  if (!S || S.run !== CFG.run) S = { run: CFG.run, i: 0, step: "add", it: CFG.items.map(function () { return { st: "", err: "", nav: 0 }; }), cnav: 0, log: [] };
  var save = function () { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  var note = function (s) { LOG.push(s); S.log.push(s); if (S.log.length > 80) S.log.shift(); };
  window.__dipbuState = S;
  var pathOf = function (u) { try { return decodeURIComponent(new URL(u, location.href).pathname).toLowerCase().replace(/\/+$/, ""); } catch (e) { return ""; } };
  var lastSeg = function (u) { var p = pathOf(u).split("/").filter(Boolean); return (p[p.length - 1] || "").replace(/\.(html?|aspx)$/, ""); };
  var here = function () { return pathOf(location.href); };

  /* ---------- kullanıcıya görünen şerit ---------- */
  function banner(text, kind) {
    var b = document.getElementById("dipbu-serit");
    if (!b) {
      b = document.createElement("div"); b.id = "dipbu-serit";
      b.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;padding:12px 40px 12px 14px;border-radius:12px;font:600 14px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);white-space:pre-line";
      var x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Kapat");
      x.style.cssText = "position:absolute;right:6px;top:4px;width:32px;height:32px;border:0;background:none;color:inherit;font-size:22px";
      x.onclick = function () { b.remove(); };
      var t = document.createElement("span"); t.id = "dipbu-serit-t"; b.appendChild(t); b.appendChild(x);
      (document.body || document.documentElement).appendChild(b);
    }
    b.style.background = kind === "bad" ? "#7a1020" : "#111"; b.style.color = "#fff";
    b.firstChild.textContent = text;
  }

  /* ---------- ağ izleme: sayfanın sepete ekleme isteğinin yanıtını görmek için ---------- */
  var NET = [], NRX = /cart|basket|sepet|bag|addproduct|add-to|additem|add_to/i;
  var nrx = function (u) { try { return NRX.test(new URL(u, location.href).pathname); } catch (e) { return false; } };
  var mine = function (u) { try { var h = new URL(u, location.href).host.replace(/^www\./, ""), b = location.host.replace(/^www\./, ""); return h === b || h.endsWith("." + b) || b.endsWith("." + h); } catch (e) { return false; } };
  function hookNet() {
    if (window.__dipbuNet) { NET = window.__dipbuNet; return; } window.__dipbuNet = NET;
    try {
      var of = window.fetch;
      if (of) window.fetch = function (u, o) {
        var m = String((o && o.method) || (u && u.method) || "GET").toUpperCase(), url = String((u && u.url) || u), p = of.apply(this, arguments);
        if (m !== "GET" && nrx(url) && mine(url)) p.then(function (r) { var rec = { u: url, s: r.status, t: "" }; NET.push(rec); try { r.clone().text().then(function (t) { rec.t = String(t).slice(0, 800); }); } catch (e) {} }, function () { NET.push({ u: url, s: 0, t: "" }); });
        return p;
      };
      var xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (m, u) { this.__d = { m: String(m).toUpperCase(), u: String(u) }; return xo.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function () {
        var x = this, d = x.__d;
        if (d && d.m !== "GET" && nrx(d.u) && mine(d.u)) x.addEventListener("loadend", function () { var t = ""; try { t = String(x.responseText || "").slice(0, 800); } catch (e) {} NET.push({ u: d.u, s: x.status, t: t }); });
        return xs.apply(this, arguments);
      };
    } catch (e) {}
  }
  // Yanıt gövdesi "başarısız" diyorsa (200 dönse bile) nedenini çıkar
  function netVerdict(rec) {
    if (!rec.s || rec.s >= 400) return { ok: false, why: "Mağaza sepete eklemedi (" + rec.s + ")" };
    var j = null; try { j = JSON.parse(rec.t); } catch (e) {}
    if (j && typeof j === "object") {
      var bad = j.success === false || j.Success === false || j.status === "error" || j.error === true || j.isSuccess === false || j.IsSuccess === false || j.status === 0 || j.status === false;
      if (bad) { var msg = j.message || j.Message || j.error_message || j.errorMessage || (j.errors && JSON.stringify(j.errors)) || ""; return { ok: false, why: String(msg).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Mağaza sepete eklemedi" }; }
    }
    return { ok: true };
  }

  /* ---------- araya giren pencereler ---------- */
  // Yalnızca ürün sayfasında ve yalnızca tanıtım penceresi olduğu açıksa kapatır (bülten, kampanya, bildirim, uygulama daveti).
  // Sepet ve ödeme sayfalarında hiçbir "kapat/sil" düğmesine dokunulmaz: sepetten ürün silebilir ya da onay penceresi açabilir.
  function closeOverlays() {
    var n = 0;
    if (CART_RX.test(here()) || S.step !== "add") return 0;
    [].slice.call(document.querySelectorAll("[role=dialog],[aria-modal=true],[class*=modal],[class*=popup],[class*=Popup],[class*=Modal],[id*=popup],[class*=ins-]")).forEach(function (d) {
      if (!vis(d) || d.id === "dipbu-serit" || n > 1) return;
      var cs = getComputedStyle(d); if (cs.position !== "fixed" && cs.position !== "absolute") return;
      var r = d.getBoundingClientRect(); if (r.width < 180 || r.height < 120 || r.width * r.height > innerWidth * innerHeight * 0.98 && d.childElementCount > 3) return;
      var t = txt(d).slice(0, 500);
      if (!/bulten|abone ol|kampanya|firsat|indirim kazan|ilk alisveris|bildirim|haberdar|uygulamayi indir|uygulamada|hos geldin|cark|kupon kazan/.test(t)) return;
      if (/sepet|beden|numara|adres|odeme|giris yap|sifre/.test(t)) return;
      var c = d.querySelector("[aria-label*=apat],[aria-label*=lose],button[class*=close],button[class*=Close],[class*=kapat],[data-dismiss=modal],[title*=apat]");
      if (c && vis(c)) { try { c.click(); n++; note("tanitim penceresi kapatildi"); } catch (e) {} }
    });
    return n;
  }

  /* ---------- beden seçimi ---------- */
  var SZ_NONE = /^(STD|STANDART|STANDARD|TEKEBAT|TEKBEDEN|ONESIZE|TEK|U|NS|-|)$/;
  var nz = function (v) { return String(v == null ? "" : v).toLocaleUpperCase("tr").replace(/İ/g, "I").replace(/\s+/g, "").replace(",", ".").replace(/^(\d+)\.0$/, "$1").replace(/(BEDEN|NUMARA)$/, ""); };
  var SZ_CTX = /beden|size|numara|varia|varya|option|swatch|attribute|ozellik|asorti/i, CARD = /product-?item|product-?card|productcard|product_card|product-?box|recommend|similar|benzer|carousel|related|cross|upsell|listing|list-item/i;
  var OFF = /disabled|passive|pasif|out-?of-?stock|outofstock|stokta-?yok|unavailable|sold-?out|no-?stock|tukendi|not-?available|inactive|is-off/i;
  function ctxScore(el) {
    var sc = 0, lab = false, ctx = false, off = false, p = el;
    for (var d = 0; p && p.nodeType === 1 && d < 8; d++, p = p.parentElement) {
      var sig = (p.className && p.className.baseVal != null ? p.className.baseVal : String(p.className || "")).split(/\s+/).filter(function (t) { return t.indexOf(":") < 0 && t.indexOf("[") < 0; }).join(" ") + " " + (p.id || "") + " " + (p.getAttribute("aria-label") || "") + " " + (p.getAttribute("data-testid") || "") + " " + (p.getAttribute("name") || "");
      if (d < 3 && (p.disabled || p.getAttribute("aria-disabled") === "true" || OFF.test(sig) || /^(0|false)$/.test(p.getAttribute("data-instock") || p.getAttribute("data-in-stock") || p.getAttribute("data-stock") || ""))) off = true;
      if (!ctx && SZ_CTX.test(sig)) { ctx = true; sc += 5; }
      if (CARD.test(sig)) sc -= 10;
      var tg = p.tagName; if (tg === "HEADER" || tg === "FOOTER" || tg === "NAV" || tg === "TABLE") sc -= 10;
      if (!lab && d > 0 && d < 6) {
        var tt = (p.textContent || "").replace(/\s+/g, " ").slice(0, 260);       // innerText büyük sayfalarda çok yavaş
        if (tt.length < 260 ? /beden|numara|size/i.test(tt) : d < 5 && p.childElementCount < 30 && [].slice.call(p.children).some(function (ch) { var x = (ch.textContent || "").trim(); return x.length < 40 && /^(beden|numara|size)\b/i.test(x); })) { lab = true; sc += 3; }
      }
    }
    return { sc: sc, off: off };
  }
  var szSame = function (t, want) {
    if (nz(t) === want) return 2;
    var m = String(t).trim().match(/^(.+?)\s*\(\s*(?:UK|EU|US|TR|EUR)?\s*([^)]+?)\s*\)$/i);
    return m && (nz(m[1]) === want || nz(m[2]) === want) ? 1 : 0;
  };
  function sizeCands(want) {
    var out = [], seen = [];
    [].slice.call(document.querySelectorAll("option,input[type=radio],input[type=button],button,a,li,label,span,div,p")).forEach(function (el) {
      var t = "", tg = el.tagName;
      if (tg === "INPUT") { var lb = (el.labels && el.labels[0]) || (el.id && document.querySelector('label[for="' + el.id + '"]')) || el.closest("label"); t = (lb && lb.textContent) || el.getAttribute("aria-label") || el.getAttribute("data-value") || el.value || ""; }
      else { if (el.childElementCount > 3) return; t = (el.textContent || "").trim(); if (t.length > 24) return; if (!t) t = el.getAttribute("aria-label") || el.getAttribute("data-value") || el.getAttribute("title") || ""; }
      var same = szSame(t, want); if (!same) return;
      // en içteki eşleşmeyi al, tıklanacak hedef olarak en yakın tıklanabilir atayı seç
      var target = el;
      if (tg !== "OPTION" && tg !== "INPUT") { var c = el.closest("button,a,label,li,[role=radio],[role=option],[role=button]"); if (c && szSame(c.textContent || "", want)) target = c; }
      if (seen.indexOf(target) >= 0 || seen.length > 80) return; seen.push(target);
      var cs = ctxScore(target), v = tg === "OPTION" ? vis(el.closest("select")) || true : vis(target) || (tg === "INPUT" && vis(el.closest("label") || el.parentElement));
      out.push({ el: target, sc: cs.sc + (v ? 2 : -6) + (/^(OPTION|INPUT|BUTTON|LABEL)$/.test(target.tagName) ? 1 : 0) + (same === 2 ? 1 : 0), off: cs.off || (tg === "OPTION" && el.disabled) });
    });
    out.sort(function (a, b) { return b.sc - a.sc; });
    return out;
  }
  function clickEl(el) {
    try { el.scrollIntoView({ block: "center" }); } catch (e) {}
    if (el.tagName === "OPTION") {
      var s = el.closest("select");
      if (s) {
        s.value = el.value; el.selected = true; ["input", "change"].forEach(function (t) { s.dispatchEvent(new Event(t, { bubbles: true })); });
        var w = s.parentElement && s.parentElement.closest("pz-select,[name='" + (s.getAttribute("name") || "-") + "']");       // özel seçim bileşeni kendi değerini ayrı tutuyorsa
        if (w && w !== s && "value" in w) { try { w.value = el.value; w.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {} }
      }
      return;
    }
    if (el.tagName === "INPUT" && !vis(el)) { var lb = (el.labels && el.labels[0]) || el.closest("label"); if (lb) { lb.click(); return; } }
    el.click();
  }
  async function pickSize(sz) {
    var want = nz(sz), none = SZ_NONE.test(want);
    for (var round = 0; round < 2; round++) {
      var c = sizeCands(want);
      if (none && !(c.length && c[0].sc >= 4)) { c = []; ["STD", "STANDART", "STANDARD", "TEKEBAT", "TEKBEDEN", "ONESIZE", "O/S", "OS"].forEach(function (w) { if (!c.length || c[0].sc < 4) { var x = sizeCands(w); if (x.length && x[0].sc >= 4) c = x; } }); }      // tek ebatlı ürün: mağaza "STD" gibi tek bir seçenek gösteriyorsa onu seç
      if (c.length && c[0].sc >= 4) {
        if (c[0].off) return { err: "Bu beden mağazada stokta kalmamış" };
        clickEl(c[0].el); note("beden secildi " + want + " (" + c[0].el.tagName + "," + c[0].sc + ")"); await sleep(700);
        return { el: c[0].el };
      }
      if (none) return { el: null, none: true };
      // beden listesi kapalı bir açılır kutunun içinde olabilir: kutuyu aç, yeniden ara
      var op = [].slice.call(document.querySelectorAll("button,div,span,a,[role=combobox]")).filter(function (e) { return vis(e) && e.childElementCount < 4 && /^(beden|numara|beden sec(iniz)?|numara sec(iniz)?|beden seciniz|size|select size|bedenler)$/.test(txt(e)); })[0];
      if (!op || round) break;
      op.click(); await sleep(700);
    }
    return { err: "Bu beden mağazanın sayfasında bulunamadı" };
  }
  // Beden seçmeden eklenemeyen tek bedenli ürün: seçilebilir tek seçenek varsa onu seç
  async function pickOnly() {
    var groups = [].slice.call(document.querySelectorAll("select,[role=radiogroup],ul,div")).filter(function (g) { var s = String(g.className || "") + " " + (g.id || "") + " " + (g.getAttribute("name") || ""); return SZ_CTX.test(s) && vis(g) && !g.closest("header,footer,nav"); });
    for (var i = 0; i < groups.length; i++) {
      var os = [].slice.call(groups[i].querySelectorAll("option,input[type=radio],button,a,li,label")).filter(function (o) { var v = o.tagName === "OPTION" ? o.value && !o.disabled : vis(o) && !ctxScore(o).off; return v && (o.textContent || o.value || "").trim().length < 16 && (o.textContent || o.value || "").trim().length > 0; });
      var uniq = []; os.forEach(function (o) { var t = nz(o.textContent || o.value || ""); if (uniq.indexOf(t) < 0) uniq.push(t); });       // gizli radyo + etiketi tek seçenek sayılır
      if (uniq.length === 1) { clickEl(os.filter(function (o) { return o.tagName !== "INPUT"; })[0] || os[0]); note("tek secenek secildi"); await sleep(700); return true; }
    }
    // sınıf adları anlamsızsa: "Beden" yazısının yanındaki tek seçenek
    var labs = [].slice.call(document.querySelectorAll("span,label,p,div,legend,b,strong")).filter(function (e) { return !e.children.length && vis(e) && /^(beden|numara|beden secimi|beden seciniz|size)$/.test(txt(e)) && !e.closest("header,footer,nav"); });
    for (var j = 0; j < labs.length; j++) {
      var box = labs[j].parentElement, op = [];
      for (var up = 0; box && up < 4 && !op.length; up++, box = box.parentElement) op = [].slice.call(box.querySelectorAll("button,[role=button],[role=radio],li,label,a")).filter(function (o) { var t = (o.textContent || "").trim(); return vis(o) && o !== labs[j] && t.length > 0 && t.length < 10 && !/tablo|rehber|guide|sepet/i.test(t) && !ctxScore(o).off; });
      var u2 = []; op.forEach(function (o) { var t = nz(o.textContent); if (u2.indexOf(t) < 0) u2.push(t); });
      if (u2.length === 1) { clickEl(op[0]); note("tek secenek secildi (etiket)"); await sleep(700); return true; }
    }
    return false;
  }

  /* ---------- sepete ekle ---------- */
  var ADD = /^(sepete ekle|sepete at|sepete ekleyin|sepetime ekle|hemen sepete ekle|add to cart|add to bag|add to basket|sepete ekle \+)$/;
  var ADDID = /add-?to-?cart|addtocart|add-?to-?basket|addtobasket|add-?basket|sepete-?ekle|btn-?basket/i;
  function findAdd(near) {
    var l = [].slice.call(document.querySelectorAll("button,a,input[type=submit],input[type=button],[role=button],pz-button")).filter(function (b) {
      if (b.closest("header,footer,nav")) return false;
      var t = txt(b); if (t.length >= 40) return false;
      var byId = ADDID.test(String(b.id || "") + " " + String(b.className && b.className.baseVal != null ? b.className.baseVal : b.className || "")) && /^(satin al|hemen al|sepete ekle.*|ekle|)$/.test(t);
      return (ADD.test(t) || byId) && ctxScore(b).sc > -10;
    });
    if (!l.length) return null;
    var score = function (b) { var r = b.getBoundingClientRect(), s = vis(b) ? 10 : 0; s += Math.min(8, r.width * r.height / 4000); if (near) { var p = near, d = 0; while (p && !p.contains(b) && d < 12) { p = p.parentElement; d++; } s += 12 - d; } if (b.disabled) s -= 4; return s; };
    l.sort(function (a, b) { return score(b) - score(a); });
    return l[0];
  }
  var OKTX = /sepete eklendi|sepetinize eklen|urun sepet(iniz|e)|sepetine eklendi|added to (your )?(cart|bag|basket)|sepete eklenmistir|basariyla eklendi/;
  var NEEDSZ = /beden sec|numara sec|lutfen (bir )?(beden|numara|secenek|varyant)|select a size|please select|secim yap/;
  var NOSTK = /stokta yok|stok(ta)? kalma|tukendi|yeterli stok|stok yetersiz|out of stock/;
  function pageSignal(base) {
    var now = fold((document.body && document.body.innerText) || "");
    var cnt = function (s, rx) { return (s.match(new RegExp(rx.source, "g")) || []).length; };
    var fresh = function (rx) { return cnt(now, rx) > cnt(base, rx); };
    if (fresh(OKTX)) return "ok"; if (fresh(NEEDSZ)) return "size"; if (fresh(NOSTK)) return "stock";
    return "";
  }
  async function waitAdded(n0, base, ms) {
    for (var t = 0; t < ms; t += 250) {
      await sleep(250);
      var live = NET.slice(n0).filter(function (x) { return x.s > 0; });            // yarıda kesilen istek (0) sonuç sayılmaz
      if (live.length) { await sleep(450); var vs = live.map(netVerdict), good = vs.filter(function (v) { return v.ok; }); if (good.length) return { r: "ok" }; if (t > 1500) return { r: "err", why: vs[0].why, soft: true }; }
      var s = pageSignal(base); if (s === "ok") return { r: "ok" }; if (s === "size") return { r: "size" }; if (s === "stock") return { r: "err", why: "Mağazada stokta kalmamış" };
    }
    return { r: "?" };
  }
  async function stepAdd() {
    var it = CFG.items[S.i], st = S.it[S.i];
    if (!it) { S.step = "cart"; save(); return ""; }
    var fail = function (why) { st.st = "err"; st.err = why; note("eklenemedi #" + S.i + ": " + why); S.i++; save(); return ""; };
    if (st.st === "sent") { st.st = "ok?"; note("sayfa yenilendi, sepette denetlenecek #" + S.i); S.i++; save(); return ""; }   // form gönderimiyle ekleyen mağaza
    var same = here() === pathOf(it.u) || (lastSeg(it.u).length > 5 && here().indexOf(lastSeg(it.u)) >= 0);
    if (!same && st.went && !CART_RX.test(here()) && here().length > 1) {
      for (var w0 = 0; w0 < 10 && !findAdd(null); w0++) await sleep(400);
      if (findAdd(null)) { same = true; note("yonlendirilen urun sayfasi kabul edildi"); }
    }
    st.went = 0;
    if (same) st.seg = lastSeg(location.href);
    if (!same) {
      if (st.nav >= 2) return fail("Ürün sayfası mağazada açılmadı (kaldırılmış olabilir)");
      st.nav++; st.went = 1; save(); post("add");
      var nu = S.i === 0 && st.nav === 1 && it.aff ? it.aff : it.u;               // ilk ürün ortaklık bağlantısıyla açılır
      if (CFG.hold) { window.__dipbuNext = nu; return "end"; }
      location.assign(nu); return "nav";
    }
    post("add"); hookNet();
    for (var w = 0; w < 20 && !findAdd(null); w++) { await sleep(400); if (w === 3 || w === 9) closeOverlays(); }   // sayfa çizilene kadar bekle
    await sleep(500); closeOverlays();
    var sz = await pickSize(it.sz);
    if (sz.err) return fail(sz.err);
    var btn = findAdd(sz.el);
    if (!btn) return fail("Mağaza sayfasında sepete ekle düğmesi bulunamadı");
    if (btn.disabled && !sz.el) { await pickOnly(); btn = findAdd(null) || btn; }
    for (var round = 0; round < 2; round++) {
      var base = fold((document.body && document.body.innerText) || ""), n0 = NET.length;
      st.st = "sent"; save();
      try { btn.scrollIntoView({ block: "center" }); } catch (e) {}
      (btn.querySelector(".pz-button__text") || btn).click(); note("sepete ekle basildi #" + S.i);
      var r = await waitAdded(n0, base, 8000);
      if (r.r === "size" && !round) { st.st = ""; var okk = sz.none ? await pickOnly() : false; if (!okk && sz.el) { clickEl(sz.el.querySelector("input,button,a,span") || sz.el); await sleep(600); okk = true; } if (okk) { btn = findAdd(sz.el) || btn; continue; } return fail("Mağaza beden seçimini kabul etmedi"); }
      if (r.r === "size") return fail("Mağaza beden seçimini kabul etmedi");
      if (r.r === "err") { st.soft = !!r.soft; return fail(r.why); }
      st.st = r.r === "ok" ? "ok" : "ok?"; note("sonuc #" + S.i + ": " + st.st);
      break;
    }
    S.i++; save(); await sleep(500);
    return "";
  }

  /* ---------- sepet sayfası: denetle, ödemeye geç ---------- */
  var CART_RX = /(^|\/)(sepet(im)?|cart|basket|baskets\/basket|shopping-?cart|alisveris-?sepeti(m)?|bag|checkout\/cart)(\/index)?(\.html|\.aspx)?$/;
  var EMPTY = /sepetiniz(de)? (su an(da)? )?(bos|urun bulunm|urun yok)|sepetinizde urun bulunm|alisveris sepetiniz bos|your (cart|bag|basket) is( currently)? empty|sepetin bos/;
  var TOPAY = /^(alisverisi tamamla|siparisi tamamla|sepeti onayla|odemeye gec|odeme adimina gec|odemeye ilerle|guvenli odeme|alisverisi bitir|sepeti tamamla|satin almaya devam et|devam et|devam|checkout|proceed to checkout|alisverisi tamamla \d.*|sonraki adim|siparise devam( et)?|sepeti onayla ve devam et|odeme sayfasina git|siparisi tamamlamak icin devam et)$/;
  var NEVER = /(odemeyi tamamla|odeme yap|hemen al|onayla ve ode|kart ile ode|3d secure|siparisi onayla|siparis ver|satin al$|simdi ode|simdi satin al|odemeyi onayla|siparisi gonder|complete order|pay now|place order)/;
  function cartUrl() {
    var l = [].slice.call(document.querySelectorAll("a[href]")).filter(function (a) { try { var u = new URL(a.href); return u.host === location.host && CART_RX.test(pathOf(a.href)); } catch (e) { return false; } });
    var cand = [];
    if (l.length) cand.push(l[0].href);
    if (CFG.cart) cand.push(new URL(CFG.cart, location.origin).href);
    ["/sepet", "/cart", "/basket", "/sepetim", "/checkout/cart/", "/baskets/basket/"].forEach(function (p) { if (cand.indexOf(location.origin + p) < 0) cand.push(location.origin + p); });
    return cand[Math.min(S.cnav, cand.length - 1)];
  }
  function payReady() {
    var l = [].slice.call(document.querySelectorAll('input[autocomplete="cc-number"],input[name*="cardnumber" i],input[name*="card_number" i],input[name*="card-number" i],input[name*="cardno" i],input[name*="kartno" i],input[name*="kart_no" i],input[name*="kartnumara" i],input[id*="cardnumber" i],input[id*="card-number" i],input[id*="kartno" i],input[placeholder*="kart num" i],[data-name="card-number"],iframe[src*="iyzi"],iframe[src*="masterpass"],iframe[src*="craftgate"],iframe[src*="paytr"],iframe[src*="shopifycs"],iframe[name*="card-fields"],iframe[title*="kart num" i]'));
    // Giriş sayfası hiçbir koşulda "kart adımı" sayılmaz
    if (/giris|login|signin|sign-in|uye-?ol|register|kayit/.test(here()) || [].slice.call(document.querySelectorAll("input[type=password]")).some(vis)) return false;
    if (l.some(vis)) return true;
    var b = fold((document.body && document.body.innerText) || "");
    return /kart numarasi/.test(b) && /son kullanma|cvv|cvc|guvenlik kodu/.test(b);
  }
  function findBtn(root, rx) {
    var l = [].slice.call((root || document).querySelectorAll("button,a,pz-button,[role=button],input[type=submit],input[type=button]")).filter(vis), hit = null;
    l.forEach(function (b) { var t = txt(b); if (!hit && t && t.length < 60 && !NEVER.test(t) && rx.test(t) && b.id !== "dipbu-serit") hit = b; });
    return hit;
  }
  // Sepet sayfasında ödeme adımına götüren düğme; "Satın Al" yalnızca ödeme adresine giden bir bağlantıysa kabul edilir
  function toPayBtn() {
    return findBtn(document, TOPAY) || (CART_RX.test(here()) ? findBtn(document, /^(odeme|odemeye git)$/) : null) || [].slice.call(document.querySelectorAll("a[href]")).filter(function (x) {
      if (!vis(x) || x.closest("header,footer,nav")) return false;
      try { var u = new URL(x.href); return u.host === location.host && /^(satin al|siparisi tamamla|odeme|alisverisi tamamla)$/.test(txt(x)) && /order|checkout|odeme|siparis|payment|login|giris|uyelik|address|adres/.test(u.pathname.toLowerCase()); } catch (e) { return false; }
    })[0] || null;
  }
  function report(final) {
    var its = CFG.items.map(function (it, i) { var s = S.it[i]; return { u: pathOf(it.u), sz: it.sz || "", ok: s.st === "var" || s.st === "ok", sure: s.st === "var", err: s.st === "err" ? s.err : s.st === "ok?" ? "Eklendiği doğrulanamadı; mağazanın sepetine bak" : "" }; });
    var ok = its.filter(function (x) { return x.ok; }).length, bad = CFG.items.filter(function (it, i) { return S.it[i].st === "err" || S.it[i].st === "ok?"; });
    post("res:" + JSON.stringify({ drv: 1, items: its, count: ok, total: null }));
    if (bad.length || final) banner((ok ? CFG.items.length + " üründen " + ok + " tanesi sepette." : "Ürünler mağazanın sepetine eklenemedi.") + bad.map(function (it) { return "\nEklenemedi: " + String(it.n || "").slice(0, 46) + (it.sz ? " (" + it.sz + ")" : "") + " — " + (S.it[CFG.items.indexOf(it)].err || "eklendiği doğrulanamadı"); }).join(""), ok ? "" : "bad");
    return ok;
  }
  async function stepCart() {
    var lost = /sayfa bulunamad|404|aradiginiz sayfa/.test(fold(document.title + " " + ((document.querySelector("h1") || {}).textContent || "")));
    if (!CART_RX.test(here()) || lost) {
      if (S.cnav >= 7) { S.step = "done"; save(); report(true); post("stuck"); post("manual"); return "end"; }
      var u = cartUrl(); S.cnav++; save(); post("tocart"); note("sepete gidiliyor " + u);
      if (CFG.hold) { window.__dipbuNext = u; return "end"; }
      location.assign(u); return "nav";
    }
    post("tocart");
    await sleep(1500);
    for (var w = 0; w < 10; w++) { if (document.querySelectorAll("a[href]").length > 5) break; await sleep(500); }
    var links = [].slice.call(document.querySelectorAll("a[href],[data-url],[data-href]")).map(function (a) { return pathOf(a.href || a.getAttribute("data-url") || a.getAttribute("data-href") || ""); });
    var body = fold((document.body && document.body.innerText) || ""), empty = EMPTY.test(body), any = false;
    var seen = CFG.items.map(function (it, i) { var tk = lastSeg(it.u), t2 = S.it[i].seg || ""; var f = (tk.length > 5 && links.some(function (p) { return p.indexOf(tk) >= 0; })) || (t2.length > 5 && links.some(function (p) { return p.indexOf(t2) >= 0; })); if (!f && it.n) { var nm = fold(it.n); f = nm.length > 12 && body.indexOf(nm) >= 0; } if (f) any = true; return f; });
    CFG.items.forEach(function (it, i) {
      var s = S.it[i];
      if (seen[i]) { if (s.st !== "err" || s.soft) { s.st = "var"; s.err = ""; } }                        // eklenemeyen ürün, aynı ürünün başka bedeni sepette diye "eklendi" sayılmaz
      else if (empty || any) { if (s.st !== "err") { s.st = "err"; s.err = "Mağazanın sepetinde görünmüyor"; } }       // sepet okunabiliyor ama bu ürün yok
    });
    note("sepet: " + S.it.map(function (s) { return s.st; }).join(",") + (empty ? " bos" : "") + (any ? "" : " (baglanti ile dogrulanamadi)"));
    var ok = report(false); save();
    if (empty || (!ok && any)) { S.step = "done"; save(); report(true); post("manual"); return "end"; }          // sepette ilerlenecek ürün yok
    if (CFG.dry === "cart") { S.step = "done"; save(); return "end"; }
    for (var k = 0; k < 14; k++) {
      if (payReady()) break;
      var b = toPayBtn();
      if (b) {
        S.step = "pay"; save(); note("odemeye gec: " + txt(b) + " [" + b.tagName + "]");
        (b.querySelector(".pz-button__text") || b).click(); await sleep(2500); return "";
      }
      await sleep(500);
    }
    S.step = "pay"; save(); return "";
  }

  /* ---------- ödeme adımları: giriş duvarı, adres, kargo; kartta dur ---------- */
  var a = CFG.addr || null;
  var GO = /^(devam|devam et|devam ediyorum|kaydet ve devam|kaydet ve devam et|adresi kaydet|kaydet|teslimat adresine devam|adres secimine devam|kargoya devam|kargo secimine gec|odemeye gec|odeme adimina gec|odemeye devam et|teslimata devam|ileri|sonraki adim|adresi kullan|bu adresi kullan|adres ekle ve devam et)$/;
  var GUEST = /^(uye olmadan devam( et)?|misafir olarak devam( et)?|uye olmadan (satin al|alisveris( yap)?|siparis ver)|misafir (girisi|olarak (satin al|alisveris yap))|uyeliksiz (devam|alisveris|satin al)( et| yap)?|guest checkout|continue as guest|uye olmadan)$/;
  var NEWAD = /(adres ekle|yeni adres|yeni teslimat adresi|adres olustur|baska adres)/;
  var SKIP = /kupon|indirim kodu|hediye|promosyon|kampanya kodu|arama|search|bulten|newsletter|kart|card|cvv|cvc|kimlik|tckn|tc no|vergi|firma|sirket|unvan|sifre|password|dogrulama|otp|sms kodu|not|mesaj|aciklama/;
  var done = new WeakMap();
  function descOf(el) {
    var lb = (el.labels && el.labels[0] && el.labels[0].textContent) || "";
    if (!lb && el.id) { var l2 = document.querySelector('label[for="' + el.id + '"]'); lb = l2 ? l2.textContent : ""; }
    if (!lb && el.getAttribute("aria-labelledby")) { var l4 = document.getElementById(el.getAttribute("aria-labelledby").split(" ")[0]); lb = l4 ? l4.textContent : ""; }
    if (!lb) { var w = el.parentElement; for (var d = 0; w && d < 4; d++, w = w.parentElement) { if (w.querySelectorAll("input:not([type=hidden]),select,textarea").length > 1) break; var l3 = w.querySelector("label,.label,[class*=label],legend"); if (l3 && l3.textContent.trim().length < 60) { lb = l3.textContent; break; } } }
    var first = el.tagName === "SELECT" && el.options && el.options[0] ? el.options[0].text : "";
    return { lab: fold(lb + " " + (el.getAttribute("placeholder") || "") + " " + (el.getAttribute("aria-label") || "") + " " + first), nm: fold((el.getAttribute("name") || "") + " " + (el.id || "") + " " + (el.getAttribute("autocomplete") || "")) };
  }
  function kindOf(el) {
    var tp = (el.getAttribute("type") || "").toLowerCase(), d = descOf(el), L = d.lab, N = d.nm, B = L + " | " + N;
    if (/^(hidden|password|checkbox|radio|file|search|submit|button|image)$/.test(tp)) return "";
    if (el.getAttribute("aria-hidden") === "true" || el.getAttribute("tabindex") === "-1" || el.closest("[aria-hidden=true]")) return "";       // mağazanın gizli tuttuğu yardımcı alan
    var rc = el.getBoundingClientRect(); if (rc.width < 12 || rc.height < 8 || +getComputedStyle(el).opacity === 0) return "";
    if (SKIP.test(L) || /coupon|promo|gift|search|card|cvv|password|identity|tax|company|captcha|otp/.test(N)) return "";
    if (el.tagName === "SELECT") {
      if (/mahalle|semt/.test(L) || /mahalle|neighbou?rhood|quarter/.test(N)) return "mahalle";
      if (/ilce/.test(L) || /township|ilce|county|town/.test(N)) return "ilce";
      if (/(^| )(il|sehir)( |$)/.test(L) || /city|province|state|sehir|(^| )il( |$)/.test(N)) return "il";
      if (/district/.test(N)) return document.querySelector("select[name*=township i],select[name*=county i],select[name*=ilce i]") ? "mahalle" : "ilce";
      if (/ulke|country/.test(B)) return "";
      return "";
    }
    if (tp === "email" || /e ?posta|e mail|email/.test(B)) return "eposta";
    if (tp === "tel" || /telefon|phone|gsm|cep no|cep tel|mobile/.test(B)) return "tel";
    if (/posta kodu|postcode|postal|zip/.test(B)) return "pk";
    if (/adres basligi|adres adi|adres ismi|address ?title|address ?name/.test(B) || /(^| )title( |$)/.test(N)) return "baslik";
    if (/last ?name|surname|soyad|soyisim/.test(N)) return "soyad";           // alanın kendi adı kesinse etiketten önce gelir
    if (/first ?name|given ?name/.test(N)) return "ad";
    if (/ad(i|iniz)? (ve )?soyad|isim soyisim|full ?name|alici adi|teslim alacak/.test(B)) return "adsoyad";
    if (/soyad|soyisim|last ?name|surname|family/.test(B)) return "soyad";
    if (/(^| )(ad|adi|adiniz|isim|isminiz)( |$)/.test(L) || /first ?name|given|(^| )(name|ad|adi)( |$)/.test(N)) return "ad";
    if (/mahalle/.test(L) && el.tagName !== "TEXTAREA") return "mahalleyazi";
    if (/ilce|semt/.test(L) || /township|county|ilce/.test(N)) return "ilceyazi";
    if (/(^| )(il|sehir)( |$)/.test(L) || /(^| )(city|province|sehir)( |$)/.test(N)) return /ilce/.test(L) ? "ilceyazi" : "ilyazi";
    if (/adres|address|sokak|cadde|(^| )line( |$)/.test(B)) return "adres";
    return "";
  }
  var d10 = a ? String(a.tel || "").replace(/\D/g, "").replace(/^(90|0)/, "") : "";
  function telFor(el) {
    var w = el.closest("[mask]"), m = w && w.getAttribute("mask"), tel11 = "0" + d10;
    if (m) { var q = tel11.split(""), o = ""; for (var i = 0; i < m.length && q.length; i++) o += /\d/.test(m.charAt(i)) ? q.shift() : m.charAt(i); return o; }
    var ml = +el.getAttribute("maxlength") || 0, ph = (el.getAttribute("placeholder") || "").replace(/\D/g, "");
    if (ml === 10 || /^5/.test(ph) || /\+90|\(5|^5/.test((el.getAttribute("placeholder") || "").trim()) && !/^0/.test(ph)) return d10;
    return tel11;
  }
  function setVal(el, v) {
    if (!el || !v || !vis(el) || el.disabled || el.readOnly || done.get(el) || document.activeElement === el) return false;
    done.set(el, 1);
    if (String(el.value || "").replace(/\D/g, "").length > 2 || /[a-zçğıöşü@]/i.test(el.value || "")) return false;        // kullanıcının ya da mağazanın yazdığının üstüne yazma
    var st = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
    st.call(el, v); ["input", "change", "blur"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
    return true;
  }
  var mah = function (s) { return fold(s).replace(/ (mahallesi|mah|mh)$/, ""); };
  function pickSel(el, name, soft) {
    if (!el || !name || done.get(el)) return 0;
    var os = [].slice.call(el.options || []), want = soft ? mah(name) : fold(name), hit = null;
    if (os.length < 2) return 0;                                   // seçenekler henüz yüklenmedi
    os.forEach(function (o) { if (o.value && (soft ? mah(o.text) : fold(o.text)) === want) hit = o; });
    if (!hit) return -1;
    done.set(el, 1);
    if (String(el.value) !== String(hit.value)) { el.value = hit.value; ["input", "change"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); }); }
    return 1;
  }
  function consents(root) {       // zorunlu sözleşme/bilgilendirme kutuları; pazarlama ve ileti izinlerine dokunulmaz
    [].slice.call((root || document).querySelectorAll("input[type=checkbox]")).forEach(function (c) {
      if (c.checked || done.get(c) || !(vis(c) || vis(c.closest("label") || c.parentElement))) return;
      var lab = fold((c.labels && c.labels[0] ? c.labels[0].innerText : "") + " " + (c.closest("label") ? c.closest("label").innerText : "") + " " + (c.getAttribute("name") || ""));
      if (/sms|e posta|eposta|email|ticari ileti|kampanya|pazarlama|bulten|haberdar|indirim haber|uye ol|uyelik|hesap olustur|beni hatirla|fatura adresim farkli|kurumsal/.test(lab)) return;
      var must = c.required || /confirm|agreement|sozlesme|contract|kvkk/.test(fold(c.getAttribute("name") || "")) || /okudum|onayliyorum|kabul ediyorum|aydinlatma|on bilgilendirme|mesafeli|sozlesme/.test(lab);
      if (!must) return;
      done.set(c, 1); c.click(); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  }
  async function stepCheckout() {
    var hits = {}, idle = 0, said = "", miss = 0, dry = [];
    var press = function (el, key) { if (!el || hits[key]) return false; hits[key] = 1; (el.querySelector(".pz-button__text") || el).click(); note("basildi: " + txt(el).slice(0, 30)); return true; };
    var say = function (c) { if (said !== c) { said = c; post(c); } };
    for (var n = 0; n < 260; n++) {
      await sleep(700);
      var pr = payReady(), left = pr && a && !CFG.dry ? [].slice.call(document.querySelectorAll("input,textarea,select")).filter(function (el) { return vis(el) && !done.get(el) && kindOf(el) && !el.value; }).length : 0;
      if (pr && (!left || n > 40)) { S.step = "done"; save(); if (S.it.some(function (x) { return x.st === "err" || x.st === "ok?"; })) report(true); say("pay"); note("kart adimi"); if (CFG.dry) { dry.push("kart adimi"); window.__dipbuDry = dry; } return; }
      if (EMPTY.test(fold((document.body && document.body.innerText) || "").slice(0, 3000)) && CART_RX.test(here())) { say("manual"); banner("Mağazanın sepeti boş görünüyor.", "bad"); return; }
      var acted = false;
      // 1) giriş duvarı: üyeliksiz yol varsa onu seç, yoksa kullanıcıya bırak (şifreye dokunulmaz)
      var pw = [].slice.call(document.querySelectorAll("input[type=password]")).filter(vis)[0];
      var gb = findBtn(document, GUEST);
      if (gb && !CFG.dry) { if (press(gb, "guest" + Math.floor(n / 8))) { say("guest"); acted = true; idle = 0; continue; } }
      if (CFG.dry && (pw || gb)) dry.push(gb ? "misafir yolu: " + txt(gb) : "giris duvari");
      if (pw && !gb) {
        // Aynı sayfada giriş kutusunun yanında üyeliksiz adres formu da olabilir (tek sayfalık ödeme): o zaman duvar değildir
        var hasEmailOnly = [].slice.call(document.querySelectorAll("input,textarea,select")).some(function (el) { return vis(el) && !(pw.form && el.form === pw.form) && /^(ad|soyad|adsoyad|adres|tel|il|ilce)$/.test(kindOf(el)); });
        if (!hasEmailOnly) { if (said !== "login") { say("login"); say("manual"); banner("Bu mağaza ödemeye geçmek için üyelik istiyor. Giriş yap ya da üye ol; ürünlerin sepette, kaldığın yerden biz sürdürürüz."); } idle = 0; if (CFG.dry) break; continue; }
      }
      if (!a && !CFG.dry) { say("self"); say("manual"); return; }
      // 2) boş alanları doldur
      var k = 0, wait = false, unknown = 0, combo = null;
      [].slice.call(document.querySelectorAll("input,textarea,select")).forEach(function (el) {
        if (!vis(el) || done.get(el)) return;
        var kd = kindOf(el); if (!kd) return;
        if (pw && el.form && pw.form === el.form && kd !== "eposta") return;          // giriş formunda yalnızca e-posta yazılır, şifreye dokunulmaz
        if (CFG.dry) { done.set(el, 1); dry.push(kd + "<" + (el.getAttribute("name") || el.id || descOf(el).lab).slice(0, 16)); return; }
        if (el.tagName === "SELECT") { var r = pickSel(el, kd === "il" ? a.il : kd === "ilce" ? a.ilce : a.mahalle, kd === "mahalle"); if (r === 1) k++; else if (r === 0) wait = true; else unknown++; return; }
        if ((kd === "ilyazi" || kd === "ilceyazi" || kd === "mahalleyazi") && (el.getAttribute("role") === "combobox" || el.getAttribute("aria-autocomplete") || el.getAttribute("aria-haspopup") === "listbox")) { if (!combo) combo = { el: el, v: kd === "ilyazi" ? a.il : kd === "ilceyazi" ? a.ilce : a.mahalle, soft: kd === "mahalleyazi" }; return; }
        var v = kd === "eposta" ? a.eposta : kd === "tel" ? telFor(el) : kd === "pk" ? a.pk : kd === "baslik" ? "Ev" : kd === "adsoyad" ? a.ad + " " + a.soyad : kd === "soyad" ? a.soyad : kd === "ad" ? a.ad : kd === "mahalleyazi" ? a.mahalle : kd === "ilceyazi" ? a.ilce : kd === "ilyazi" ? a.il : kd === "adres" ? a.adres : "";
        if (setVal(el, v)) k++;
      });
      if (CFG.dry) { if (n > 6) break; continue; }
      if (combo && !combo.el.disabled && !combo.el.value) {          // sırayla: il seçilmeden ilçe açılmaz
        done.set(combo.el, 1);
        try {
          combo.el.focus(); combo.el.click();
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(combo.el, combo.v); combo.el.dispatchEvent(new Event("input", { bubbles: true }));
          await sleep(900);
          var want = combo.soft ? mah(combo.v) : fold(combo.v);
          var op = [].slice.call(document.querySelectorAll("[role=option],[role=listbox] li,.autocomplete-item")).filter(function (o) { return vis(o) && (combo.soft ? mah(o.textContent) : fold(o.textContent)) === want; })[0];
          if (op) { op.click(); k++; note("listeden secildi: " + want); await sleep(500); } else { unknown++; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(combo.el, ""); combo.el.dispatchEvent(new Event("input", { bubbles: true })); }
        } catch (e) { unknown++; }
        wait = true;
      } else if (combo && combo.el.disabled) wait = true;
      if (k) { say("addr"); acted = true; }
      if (unknown) { miss++; if (miss === 10) { say("manual"); banner("Adresindeki il, ilçe ya da mahalle mağazanın listesinde bulunamadı. Kalan alanı sen seçip devam et."); } }
      // 3) kayıtlı adres / kargo seçimi
      var rad = [].slice.call(document.querySelectorAll('input[type=radio][name*="address" i],input[type=radio][name*="adres" i]')).filter(function (r) { return vis(r) || vis(r.closest("label") || r.parentElement); });
      if (rad.length && !rad.some(function (r) { return r.checked; })) { clickEl(rad[0]); say("addrsel"); acted = true; }
      var sh = [].slice.call(document.querySelectorAll('input[type=radio][name*="shipping" i],input[type=radio][name*="kargo" i],input[type=radio][name*="cargo" i],input[type=radio][name*="delivery" i]')).filter(function (r) { return vis(r) || vis(r.closest("label") || r.parentElement); });
      if (sh.length && !sh.some(function (r) { return r.checked; })) { clickEl(sh[0]); say("ship"); acted = true; }
      // 4) adres formu yoksa "adres ekle"; sonra ilerleme düğmesi
      var anyField = [].slice.call(document.querySelectorAll("input,textarea,select")).some(function (el) { return vis(el) && kindOf(el); });
      if (!anyField && !rad.length) { var nb = findBtn(document, NEWAD); if (nb && press(nb, "new" + Math.floor(n / 10))) { acted = true; } }
      consents(document);
      var req = [].slice.call(document.querySelectorAll("input,textarea,select")).filter(function (el) { return vis(el) && kindOf(el) && !/^(pk|baslik|mahalleyazi)$/.test(kindOf(el)); });
      var ready = !wait && req.every(function (el) { return !!el.value; });
      if (ready && !acted) { var go = findBtn(document, GO) || (CART_RX.test(here()) ? toPayBtn() : null); if (go && press(go, "go" + txt(go) + Math.floor(n / 6))) acted = true; }
      idle = acted ? 0 : idle + 1;
      if (idle === 22) { say("stuck"); say("manual"); if (S.it.some(function (x) { return x.st === "err" || x.st === "ok?"; })) report(true); else banner("Buradan sonrasını otomatik ilerletemedik. Ürünlerin sepette; kalan adımı sen tamamlayabilirsin."); note("takildi: " + here()); }
    }
    if (CFG.dry) { window.__dipbuDry = dry; note("kuru: " + dry.join("; ")); }
  }

  (async function run() {
    try {
      if (document.readyState === "loading") await new Promise(function (r) { document.addEventListener("DOMContentLoaded", r, { once: true }); });
      await sleep(600);
      for (var g = 0; g < 60; g++) {
        var r = "";
        if (S.step === "add") r = await stepAdd();
        else if (S.step === "cart") r = await stepCart();
        else if (S.step === "pay") { await stepCheckout(); r = "end"; }
        else r = "end";
        if (r === "nav" || r === "end") break;
      }
    } catch (e) { note("hata: " + String(e && e.message || e).slice(0, 140)); save(); post("stuck"); post("manual"); }
    window.__dipbuEnd = 1;
  })();
};
