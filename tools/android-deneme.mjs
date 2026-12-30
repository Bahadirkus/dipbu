#!/usr/bin/env node
/* Android uygulaması denemesi (emülatör ya da USB'den bağlı telefon; geliştirme derlemesi kurulu olmalı). Sipariş verilmez.
   Uygulamanın kendi ekranına WebView'un hata ayıklama kapısından (CDP) bağlanır, gerçek geri tuşu ve dokunuş gönderir, ekran görüntüsü alır.
   Kullanım: node tools/android-deneme.mjs <çıktı klasörü> [mağaza…]
     Mağaza verilirse sepet akışı o mağazalarda gerçekten denenir (mağaza başına bir açılış; ürün ve uydurma adres: tools/sepet-olcum.js).
   ADB=adb yolu · Sonuç: <çıktı>/sonuc.json; bir denetim kalırsa çıkış kodu 1. */
import { spawnSync, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { gezinti } from "./android-gezinti.mjs";
import { rehber296 } from "./android-rehber296.mjs"; import { odeme299 } from "./android-odeme299.mjs";
import { SUNUCU } from "./android-hesap.mjs";

const OUT = process.argv[2] || "android-cikti", MAGAZA = process.argv.slice(3), PK = "app.dipbu", ADB = process.env.ADB || "adb";
fs.mkdirSync(OUT, { recursive: true });
const adb = (...a) => execFileSync(ADB, a, { encoding: "utf8", maxBuffer: 1 << 26 });
const adbS = (...a) => { try { return adb(...a); } catch (e) { return ""; } };
const bekle = ms => new Promise(r => setTimeout(r, ms));
let TUR = ""; const ZIYARET = {};   // aynı mağazaya ikinci giriş: ürünler URUN içinde "mağaza#2>…", dosyalar "2-mağaza…"
const foto = (ad, b64) => fs.writeFileSync(path.join(OUT, TUR + ad + ".png"), b64 ? Buffer.from(b64, "base64") : execFileSync(ADB, ["exec-out", "screencap", "-p"], { maxBuffer: 1 << 27 }));
const S = []; const ok = (ad, c, ek) => { S.push({ ad, gecti: !!c, ek: ek === undefined ? "" : String(ek).slice(0, 300) }); console.log((c ? "  ✓ " : "  ✗ ") + ad + (ek !== undefined ? " · " + String(ek).slice(0, 200) : "")); };
const kadar = async (f, ms = 15000, ara = 300) => { const t = Date.now(); let r; while (Date.now() - t < ms) { try { r = await f(); if (r) return r; } catch (e) {} await bekle(ara); } return r; };

/* ---------- CDP ---------- */
class Sayfa {
  static async bagla(suz) {
    const pid = adbS("shell", "pidof", PK).trim().split(/\s+/)[0]; if (!pid) throw new Error("uygulama açık değil");
    adb("forward", "tcp:9333", "localabstract:webview_devtools_remote_" + pid);
    const l = await (await fetch("http://127.0.0.1:9333/json")).json(), h = l.filter(x => x.type === "page").find(suz);
    if (!h) throw new Error("sayfa yok: " + l.map(x => x.url).join(" "));
    const s = new Sayfa(); s.ws = new WebSocket(h.webSocketDebuggerUrl); s.no = 0; s.bek = new Map(); s.hatalar = [];
    s.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && s.bek.has(m.id)) { s.bek.get(m.id)(m); s.bek.delete(m.id); }
      else if (m.method === "Runtime.exceptionThrown") s.hatalar.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text || "").slice(0, 300)); };
    await new Promise((r, x) => { s.ws.onopen = r; s.ws.onerror = () => x(new Error("ws")); });
    await s.gonder("Runtime.enable"); return s;
  }
  gonder(method, params = {}) { const id = ++this.no; return new Promise((r, x) => { this.bek.set(id, r); this.ws.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (this.bek.delete(id)) x(new Error("zaman: " + method + " " + String(params.expression || "").slice(0, 80))); }, 60000); }); }
  async js(kod) { const t = Date.now(), r = await this.gonder("Runtime.evaluate", { expression: kod, awaitPromise: true, returnByValue: true, userGesture: true }); if (Date.now() - t > 5000 && !/setTimeout|import\(/.test(kod)) console.log("    yavaş yanıt " + (Date.now() - t) + " ms: " + kod.slice(0, 60)); if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result && r.result.result ? r.result.result.value : undefined; }
  kapat() { try { this.ws.close(); } catch (e) {} }
}
// Soğuk açılışta bağlanılan sayfa yenilenebilir ve yanıt vermez olur: yanıt vermeyen bağlantı bırakılır, yeniden bağlanılır
const uyg = () => kadar(async () => { const s = await Sayfa.bagla(x => /^https:\/\/localhost/.test(x.url)); const r = await Promise.race([s.js("document.readyState").catch(() => ""), bekle(6000)]); if (r) return s; console.log("    sayfa yanıt vermiyor, yeniden bağlanılıyor"); s.kapat(); return null; }, 90000, 1000);
const tus = k => adb("shell", "input", "keyevent", k);
const onde = () => (adbS("shell", "dumpsys", "activity", "activities").match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[:=].*/) || [""])[0];
const baslat = () => adb("shell", "monkey", "-p", PK, "-c", "android.intent.category.LAUNCHER", "1");
// Öğenin ortasına gerçek (isTrusted) dokunuş; sayfa ekrandaki yerinden bağımsız
async function dokun(p, sec) {
  const bul = `[...document.querySelectorAll(${JSON.stringify(sec)})].find(e=>e.getClientRects().length)`;
  if (!await p.js(`(()=>{const e=${bul};if(e)e.scrollIntoView({block:"center"});return !!e})()`)) return false; await bekle(500);
  if (!await p.js(`!!${bul}`)) { console.log("    dokunulacak öğe sayfa yeniden çizilince gitti: " + sec); return false; }
  const [x, y] = await p.js(`(()=>{const r=${bul}.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`), ust = await p.js(`(()=>{const e=document.elementFromPoint(${x},${y});return e?e.tagName+"."+e.className+(e.closest(${JSON.stringify(sec)})?"":" (ÖRTÜLÜ)"):"yok"})()`), m = { x, y, button: "left", clickCount: 1 };
  if (/ÖRTÜLÜ|yok/.test(ust)) console.log("    dokunuş engelli: " + sec + " → " + ust + " " + Math.round(x) + "," + Math.round(y));
  await Promise.all([p.gonder("Input.dispatchMouseEvent", { type: "mousePressed", ...m }), p.gonder("Input.dispatchMouseEvent", { type: "mouseReleased", ...m })]); await bekle(700); return true;   // arada beklenmez: klavye kapanınca düğme kayıyor, dokunuş boşa gidiyordu
}

// Telefonun kendi pencerelerinde (sayfanın dışında) yazıya dokunur
// Ekranda bir şey dönüyorken Android döküm vermez: eski döküm okunmasın diye önce silinir. "Yeniden dene" o zaman yerinden (orta) bulunur
function ekranXml() { for (let i = 0; i < 2; i++) { adbS("shell", "rm", "-f", "/sdcard/u.xml"); adbS("shell", "uiautomator", "dump", "/sdcard/u.xml"); const x = adbS("shell", "cat", "/sdcard/u.xml"); if (/<node/.test(x)) return x; } return ""; }
function ekrandaDokun(yazi) {
  const x = ekranXml(); if (!x && yazi === "Yeniden dene") { const [, w, h] = (adbS("shell", "wm", "size").match(/(\d+)x(\d+)\s*$/) || [0, 1080, 2400]).map(Number); console.log("    döküm yok, ortaya dokunuldu"); adb("shell", "input", "tap", String(w / 2 | 0), String(h * 0.53 | 0)); return true; }
  const d = (x.match(/<node [^>]*>/g) || []).find(n => n.includes('text="' + yazi + '"')), b = d && d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (!b) { console.log("    ekranda yok: " + yazi); return false; } adb("shell", "input", "tap", String((+b[1] + +b[3]) / 2 | 0), String((+b[2] + +b[4]) / 2 | 0)); return true;
}

// Uygulama kapandıysa nedeni (Android'in kendi kaydı: çökme, bellek, sistem)
function neden() {
  console.log("önde: " + onde() + " · pid " + adbS("shell", "pidof", PK).trim() + "\n" + adbS("shell", "dumpsys activity exit-info " + PK + " | grep -E 'reason=|description=|timestamp=' | head -12") + adbS("shell", "head -3 /proc/meminfo; uptime") +
    adbS("shell", "logcat -d -b main,system,crash,events -v time | grep -E 'lowmemorykiller|am_kill|am_proc_died|am_crash|am_anr|Fatal signal|ANR in|Reason:|Load:' | grep -E 'app.dipbu|Reason:|Load:|lowmem' | tail -20") +
    adbS("shell", "for f in $(ls -t /data/anr/* 2>/dev/null | head -2); do echo \"== $f\"; grep -m1 'Cmd line' $f; sed -n '/^\"main\" /,/^$/p' $f | head -45; sed -n '/^\"RenderThread\"/,/^$/p' $f | head -40; done"));
}

// Öykünücü yazılımla çizer: önceki işin yükü geçmeden açılan uygulamanın ilk karesi 5 saniyeyi aşabiliyor (Android kapatır)
async function durul() { if (process.env.CI) { const yuk = () => parseFloat(adbS("shell", "cat", "/proc/loadavg")) || 0, t = Date.now(); while (yuk() > 1.5 && Date.now() - t < 180000) await bekle(5000); console.log("    telefon duruldu: " + Math.round((Date.now() - t) / 1000) + " sn, yük " + yuk()); } }

/* ---------- Uygulamanın kendisi ---------- */
// Kayıtsız açılışta karşılama ekranı gelir: "Hepsi" seçilir, ana sayfaya geçilir
const karsilama = async p => { if (await kadar(() => p.js("!!document.querySelector('[data-onb-gender=all]')"), 15000)) { await dokun(p, "[data-onb-gender=all]"); await bekle(1000); } };
async function uygulama() {
  console.log("Uygulama");
  let kokYanit = ""; for (let i = 0; i < 4 && !kokYanit; i++) { kokYanit = adbS("root").trim(); await bekle(2000); }
  const kok = /root/.test(kokYanit) && !!await kadar(() => /uid=0/.test(adbS("shell", "id")), 20000, 1000); console.log("    adb root: " + kokYanit + " → " + kok);   // yalnız emülatörde: Firebase iletisi taklit edilebilsin
  // Telefon yeni açılmışken kendi işleri işlemciyi doldurur; o sırada açılan her uygulama "yanıt vermiyor" sayılabilir. Durulması beklenir (en çok 3 dakika)
  await durul();
  adbS("shell", "settings", "put", "system", "notification_cooldown_enabled", "0");   // Android 16 telefon yeni açılınca iki dakika şerit göstermez
  adbS("shell", "pm", "clear", PK); adbS("logcat", "-c"); baslat();
  let p = await uyg(); if (!p) { ok("uygulama açılıyor", false); return; }
  // Telefon yeni açıldıysa ana ekran birkaç saniye sonra uygulamanın önüne geçebiliyor: bir kez öne alınır (uygulamanın kendisi arkaya gitseydi yine giderdi)
  await bekle(6000); if (!/app\.dipbu/.test(onde())) { console.log("    öne alındı: " + onde()); p.kapat(); baslat(); await bekle(4000); ok("uygulama önde kalıyor", /app\.dipbu/.test(onde()), onde()); p = await uyg(); }
  const surum = await p.js("navigator.userAgent"); fs.writeFileSync(path.join(OUT, "tarayici.txt"), surum);
  ok("uygulama açılıyor", true, (surum.match(/Android [\d.]+|Chrome\/\d+/g) || []).join(" "));
  ok("eklentiler", await p.js(`["StoreCart","DipbuSatin","Browser","Share","Haptics","LocalNotifications"].every(n=>Capacitor.isPluginAvailable(n))`), await p.js("Capacitor.getPlatform()+' '+Object.keys(Capacitor.Plugins).join(',')"));
  const kars = await kadar(() => p.js("!!document.querySelector('[data-onb-gender]')"), 20000); await bekle(2500); ok("ilk açılışta karşılama gelir, izin sorusu ondan önce çıkmaz", !!kars && await p.js("!document.querySelector('#sheet')")); await karsilama(p);
  const n = await kadar(() => p.js("document.querySelectorAll('.pcard').length"), 40000); ok("ürünler geliyor", n > 0, n + " kart");
  await bekle(2500); foto("01-ana");
  // İlk açılışta kendiliğinden gelen pencere: geri tuşu onu kapatır, sayfa kalır
  const PEN = "!!document.querySelector('#sheet')", ilk = await kadar(() => p.js(PEN), 20000); await bekle(800); foto("01b-ilk-pencere");
  if (ilk) { tus("KEYCODE_BACK"); ok("geri: açık pencereyi kapatır, uygulama kalır", await kadar(() => p.js("!document.querySelector('#sheet')"), 5000) && /app\.dipbu/.test(onde())); } else ok("ilk açılış penceresi geliyor", false);
  await p.js("[...document.querySelectorAll('#sheet [data-close-sheet],#consent button')].forEach(b=>b.click())"); await bekle(800);
  const g = JSON.parse(await p.js(`(()=>{const d=document.createElement("div");d.style.cssText="position:fixed;top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)";document.body.append(d);const c=getComputedStyle(d),t=document.querySelector("#tabbar"),r=t&&t.getBoundingClientRect(),b=document.querySelector(".appbar"),br=b&&b.getBoundingClientRect(),s=JSON.stringify({ust:c.top,alt:c.paddingBottom,ih:innerHeight,sh:screen.height,sekmeAlt:r&&r.bottom,bas:br&&br.top,tasma:document.documentElement.scrollWidth-innerWidth});d.remove();return s})()`));
  ok("ekran kenarları", g.sekmeAlt <= g.ih + 1 && g.tasma <= 1, JSON.stringify(g));

  // Geri tuşu
  ok("ürün açılıyor", await dokun(p, ".pcard a, a.pcard") && await kadar(() => p.js("location.hash.indexOf('#/dipbu')===0||/urun|p=|u=/.test(location.hash)"), 6000), await p.js("location.hash")); await bekle(1500); foto("02-urun");
  const once = await p.js("location.hash"); tus("KEYCODE_BACK"); await bekle(1200);
  ok("geri: üründen listeye döner", await p.js("location.hash") !== once && /app\.dipbu/.test(onde()), await p.js("location.hash"));
  await p.js("location.hash='#/profil'"); await bekle(1500); foto("03-profil");
  await p.js("location.hash='#/sepet'"); await bekle(1200); foto("04-sepet");
  await p.js("location.hash='#/ai'"); await bekle(1800); foto("05-ai");
  await p.js("location.hash='#/kategoriler'"); await bekle(1500); foto("06-kategoriler");
  await p.js("location.hash='#/'"); await bekle(1500);
  if (await dokun(p, "[data-fopen]")) {
    const v = await p.js("!!document.getElementById('sheet')");
    if (v) { foto("07-pencere"); const h = await p.js("location.hash"); tus("KEYCODE_BACK"); await bekle(1200); ok("geri: açık pencereyi kapatır, sayfa kalır", await p.js("!document.querySelector('#sheet')") && await p.js("location.hash") === h, h); }
    else ok("süzgeç penceresi açılıyor", false);
  } else ok("süzgeç düğmesi", false);
  // Adres formu: klavye açılınca yazılan kutu klavyenin altında kalmaz
  await p.js("location.hash='#/adres/yeni'"); await bekle(2000); const KUTU = "#addr-form [name=etk]";
  if (await p.js(`!!document.querySelector('${KUTU}')`)) {
    ok("il listesi paketten geliyor", await kadar(() => p.js("document.querySelector('#addr-form [name=il]').options.length>80"), 8000));
    const once = await p.js("innerHeight"); await p.js(`(()=>{const l=[...document.querySelectorAll('${KUTU}')].filter(e=>e.getClientRects().length);l[l.length-1].setAttribute("data-deneme","1")})()`);
    await dokun(p, "[data-deneme]"); await bekle(4000); foto("07b-adres-klavye");
    const k = JSON.parse(await p.js(`(()=>{const r=document.querySelector("[data-deneme]").getBoundingClientRect(),v=visualViewport;return JSON.stringify({kutuAlt:Math.round(r.bottom),gorunen:Math.round(v.height+v.offsetTop),once:${once},odak:document.activeElement===document.querySelector("[data-deneme]"),ortulu:!!(document.elementFromPoint(r.x+20,r.bottom-8)||document.body).closest(".actionbar,#tabbar")})})()`));
    ok("adres formu: klavye kutuyu örtmüyor", k.odak && !k.ortulu && k.gorunen < k.once - 100 && k.kutuAlt <= k.gorunen, JSON.stringify(k));
    tus("KEYCODE_BACK"); ok("klavye kapanınca Kaydet düğmesi döner", await kadar(() => p.js("(e=>!!e&&e.getClientRects().length>0)(document.querySelector('[data-addr-save]'))"), 5000));
  } else { foto("07b-adres-klavye"); ok("adres formu açılıyor", false); }
  await p.js("location.hash='#/'"); await bekle(1000);
  for (let i = 0; i < 25 && /app\.dipbu/.test(onde()); i++) { tus("KEYCODE_BACK"); await bekle(500); }
  ok("geri: geçmiş bitince uygulama arkaya gider, kapanmaz", !/app\.dipbu/.test(onde()) && !!adbS("shell", "pidof", PK).trim(), onde());
  p.kapat(); baslat(); await bekle(1500); p = await uyg();
  ok("yeniden öne gelir, sayfa durur", p && await p.js("document.querySelectorAll('.pcard').length") > 0);

  // Satın alma: Play hesabı olmayan emülatörde hata döner, uygulama kapanmaz ve takılmaz
  const sat = await p.js(`Promise.all([1,2].map(i=>Promise.race([(i==1?Capacitor.Plugins.DipbuSatin.urunler({}):Capacitor.Plugins.DipbuSatin.bekleyenler()).then(r=>"yanıt",e=>"hata: "+e.message),new Promise(r=>setTimeout(()=>r("TAKILDI"),12000))]))).then(r=>r.join(" | "))`);
  ok("satın alma isteği takılmıyor", !/TAKILDI/.test(sat), sat);
  // Hatırlatma bildirimi
  adbS("shell", "pm", "grant", PK, "android.permission.POST_NOTIFICATIONS");
  const bil = await p.js(`Capacitor.Plugins.LocalNotifications.schedule({notifications:[{id:7,title:"Deneme",body:"Bildirim simgesi",schedule:{at:new Date(Date.now()+3000),allowWhileIdle:true},isExactNotification:false}]}).then(()=>"tamam",e=>"hata: "+e.message)`);
  const geldi = await kadar(() => /pkg=app\.dipbu/.test(adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0]), 90000, 3000);
  ok("hatırlatma bildirimi geliyor", geldi, bil); adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1500); foto("08-bildirim"); adbS("shell", "cmd", "statusbar", "collapse"); await bekle(800);
  // Uygulama açıkken gelen anlık bildirim de üstte görünür (iPhone gibi); dokununca ilgili sayfa açılır
  const kanal = (adbS("shell", "dumpsys", "notification").match(/NotificationChannel\{mId='dipbu',[^\n]*?mImportance=(\d)/) || [])[1]; ok("bildirim kanalı şerit gösterir", kanal === "4", kanal);
  if (kok) {
    await p.js("location.hash='#/'"); await bekle(800);
    await p.js("Capacitor.Plugins.LocalNotifications.removeAllDeliveredNotifications()"); await bekle(1200);   // eski bildirimle öbeklenmesin
    await p.js(`window.__b=[];["FirebaseMessaging/notificationReceived","FirebaseMessaging/notificationActionPerformed","LocalNotifications/localNotificationActionPerformed"].forEach(x=>{const[a,b]=x.split("/");Capacitor.Plugins[a].addListener(b,v=>__b.push(b+" "+JSON.stringify(v)))})`);
    adbS("shell", `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PK}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es from 1 --es google.message_id deneme1 --es gcm.n.e 1 --es gcm.notification.title AnlikDeneme --es gcm.notification.body Govde --es yol '#/kategoriler'`);
    const g2 = await kadar(() => /AnlikDeneme/.test(adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0]), 12000, 700); await bekle(900); foto("08b-serit"); const serit = adbS("shell", "dumpsys activity service com.android.systemui/.SystemUIService | grep -iE 'headsUpGroupKeys|mHeadsUpPinnedMode|headsUpPinned='").replace(/\s+/g, " "); console.log("    şerit: " + serit); ok("uygulama açıkken anlık bildirim üstte görünür", g2);
    if (g2) { adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1500); ok("anlık bildirime dokununca sayfası açılır", ekrandaDokun("AnlikDeneme") && await kadar(() => p.js("location.hash==='#/kategoriler'"), 8000), await p.js("location.hash+' '+__b.join(' | ')")); console.log("    " + await p.js("__b.join(' | ')")); foto("08b2-dokununca"); adbS("shell", "cmd", "statusbar", "collapse"); await bekle(800); }
    // Uygulama açıkken görselli bildirim (BildirimFoto.java): fotoğraf sonradan eklenir, dokununca yine sayfası açılır; inmezse yazıyla kalır
    await p.js("location.hash='#/'"); const af = await kadar(() => p.js("((document.querySelector('#app .pcard .cgal img[src], #app .pcard .pimg > img[src]')||{}).src)||''"), 15000);
    for (const [ad, adres, var_] of [["AcikGorselli", af, 1], ["AcikGorselsiz", "https://dipbu.app/yok-" + Date.now() + ".jpg", 0]]) {
      await p.js("location.hash='#/'"); await p.js("Capacitor.Plugins.LocalNotifications.removeAllDeliveredNotifications()"); await bekle(1200);
      adbS("shell", `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PK}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es from 1 --es google.message_id acik${var_} --es gcm.n.e 1 --es gcm.n.title ${ad} --es gcm.n.body Govde --es gcm.n.image '${adres}' --es g '${adres}' --es yol '#/kategoriler'`);
      const d = () => adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0], resim = () => /BigPictureStyle|android\.picture=(?!null)/.test(d()), geldi = await kadar(() => d().includes(ad), 12000, 700);
      if (var_) await kadar(resim, 20000, 700); else await bekle(9000); const r = resim(), tek = (d().match(/NotificationRecord\([^\n]*pkg=app\.dipbu/g) || []).length; foto("08b7-" + (var_ ? "acik-gorselli" : "acik-gorselsiz"));
      ok(var_ ? "uygulama açıkken görselli bildirim: fotoğrafıyla gelir, tek bildirim" : "uygulama açıkken görselli bildirim: fotoğraf inmezse yazıyla kalır", !!geldi && r === !!var_ && tek === 1, tek + " bildirim · " + adres);
      adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1800); foto("08b7-" + (var_ ? "acik-gorselli" : "acik-gorselsiz") + "-liste");
      ok("uygulama açıkken " + (var_ ? "görselli" : "görselsiz") + " bildirime dokununca sayfası açılır", !!geldi && ekrandaDokun(ad) && await kadar(() => p.js("location.hash==='#/kategoriler'"), 8000), await p.js("location.hash")); adbS("shell", "cmd", "statusbar", "collapse"); await bekle(800);
    }
    // Fiyat bildirimi: o ürünün sayfası açılır, geri tuşu Favoriler'e, bir daha basınca önceki sayfaya döner
    await p.js("location.hash='#/'"); const pid = await kadar(() => p.js("((document.querySelector('#app .pcard a[href*=\"p=\"], #app a.pcard[href*=\"p=\"]')||{getAttribute:()=>''}).getAttribute('href').match(/[?&]p=([^&]+)/)||[])[1]"), 15000);
    await p.js("Capacitor.Plugins.LocalNotifications.removeAllDeliveredNotifications()"); await bekle(1200); const h0 = await p.js("location.hash");
    adbS("shell", `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PK}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es from 1 --es google.message_id deneme2 --es gcm.n.e 1 --es gcm.notification.title FiyatDeneme --es gcm.notification.body Govde --es p '${pid}' --es u 'https://x' --es n 9`);
    if (await kadar(() => /FiyatDeneme/.test(adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0]), 12000, 700)) {
      await bekle(900); adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1500); const h = () => p.js("location.hash");
      ok("fiyat bildirimi: ürünün sayfası açılır", !!pid && ekrandaDokun("FiyatDeneme") && await kadar(async () => (await h()).includes("p=" + pid) && await p.js("!!document.querySelector('#app .it')"), 8000), await h()); foto("08b3-fiyat");
      adbS("shell", "cmd", "statusbar", "collapse"); await bekle(1200); tus("KEYCODE_BACK"); await bekle(1300); const g1 = await h(); foto("08b4-geri"); tus("KEYCODE_BACK"); await bekle(1300); const g2b = await h();
      ok("fiyat bildirimi: geri Favoriler'e, sonra önceki sayfaya", g1 === "#/favoriler" && g2b === h0 && /app\.dipbu/.test(onde()), g1 + " → " + g2b);
    } else ok("fiyat bildirimi geliyor", false);
    // Aynı bildirim uygulama arkadayken ve kapalıyken (sistem kapatmış gibi; "Durmaya zorla" değil, o hâlde Android hiçbir uygulamaya bildirim vermez)
    for (const [hal, kapat] of [["arkada", 0], ["kapalı", 1]]) {
      const ad = "Fiyat" + (kapat ? "Kapali" : "Arka"); await p.js("location.hash='#/'"); await bekle(1200); tus("KEYCODE_HOME"); await bekle(2500);
      if (kapat) { p.kapat(); for (let i = 0; i < 5 && adbS("shell", "pidof", PK).trim(); i++) { adbS("shell", "am", "kill", PK); await bekle(2000); } if (adbS("shell", "pidof", PK).trim()) { adbS("shell", "kill", "-9", ...adbS("shell", "pidof", PK).trim().split(/\s+/)); await bekle(2500); } ok("bildirim, uygulama kapalı: süreç kapandı", !adbS("shell", "pidof", PK).trim()); }
      adbS("shell", `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PK}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es from 1 --es google.message_id deneme3${kapat} --es gcm.n.e 1 --es gcm.notification.title ${ad} --es gcm.notification.body Govde --es p '${pid}' --es u 'https://x' --es n 9`);
      if (!await kadar(() => adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0].includes(ad), 20000, 700)) { ok("fiyat bildirimi, uygulama " + hal + ": geliyor", false); if (kapat) { baslat(); p = await uyg(); } else baslat(); continue; }
      adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1800); const dk = ekrandaDokun(ad); await bekle(1500); if (kapat) { p = await uyg(); await bekle(3000); }
      const vardi = dk && p && await kadar(async () => (await p.js("location.hash")).includes("p=" + pid) && await p.js("!!document.querySelector('#app .it')"), 40000); foto("08b5-" + (kapat ? "kapali" : "arka")); ok("fiyat bildirimi, uygulama " + hal + ": o ürünün sayfası açılır", !!pid && vardi, p ? await p.js("location.hash") : "sayfa yok");
      adbS("shell", "cmd", "statusbar", "collapse"); await bekle(1200); tus("KEYCODE_BACK"); await bekle(1500); ok("fiyat bildirimi, uygulama " + hal + ": geri uygulamada kalır", /app\.dipbu/.test(onde()) && !(await p.js("location.hash")).includes("p=" + pid), await p.js("location.hash"));
    }
    // Görselli bildirim (api/bildirim.js iletiKur): fotoğrafı Firebase'in kendi kodu indirir; inmezse bildirim yazıyla gelir
    await p.js("location.hash='#/'"); const im = await kadar(() => p.js("((document.querySelector('#app .pcard .cgal img[src], #app .pcard .pimg > img[src]')||{}).src)||''"), 15000); await bekle(800); tus("KEYCODE_HOME"); await bekle(2000);
    for (const [ad, adres, var_] of [["GorselliDeneme", im, 1], ["GorselsizDeneme", "https://dipbu.app/yok-" + Date.now() + ".jpg", 0]]) {
      adbS("shell", "cmd", "statusbar", "collapse"); await p.js("Capacitor.Plugins.LocalNotifications.removeAllDeliveredNotifications()").catch(() => {}); await bekle(1000);
      adbS("shell", `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PK}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es from 1 --es google.message_id gorsel${var_} --es gcm.n.e 1 --es gcm.n.title ${ad} --es gcm.n.body Govde --es gcm.n.image '${adres}' --es yol '#/kategoriler'`);
      const d = () => adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0], geldi = await kadar(() => d().includes(ad), 30000, 700), resim = /BigPictureStyle|android\.picture=(?!null)/.test(d());
      adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1800);
      const ac = (ekranXml().match(/<node [^>]*content-desc="Expand"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) || []).slice(1).map(Number); if (var_ && ac.length) { foto("08b6-kapali-hal"); adbS("shell", "input", "tap", String((ac[0] + ac[2]) / 2 | 0), String((ac[1] + ac[3]) / 2 | 0)); await bekle(1500); }   // açılmış hâli de görülsün
      foto("08b6-" + (var_ ? "gorselli" : "gorselsiz"));
      ok(var_ ? "görselli bildirim: ürünün fotoğrafıyla gelir" : "görselli bildirim: fotoğraf inmezse yazıyla gelir", geldi && resim === !!var_, adres);
    }
    adbS("shell", "cmd", "statusbar", "collapse"); await bekle(800); p.kapat(); baslat(); await bekle(2500); p = await uyg();
    // "Favorindeki kombin ucuzladı" (279): açık, arkada, kapalı; kombin AI sayfasında açılır, ucuzlayan parça işaretli. Kayıtlı kombin gerçek ürünlerden kurulur, ilk parçanın eski fiyatı yüksek yazılır
    await p.js("location.hash='#/'"); await kadar(() => p.js("!!(window.DEALS&&DEALS.length)"), 30000);
    const kb = await p.js(`(()=>{const l=[];for(const k of ["triko","pantolon","bot"]){const x=DEALS.find(x=>x.p===k&&!x.tuk&&(x.g||[]).includes("kadin"));if(x)l.push({pc:{kategori:k,renk:"",arama:""},kilit:false,u:x.u,s:x.s,img:x.img||"",n:x.n,b:x.b,f:Math.round((x.eff||x.now)*(l.length?1:1.5))})}localStorage.setItem("ir-kombinler",JSON.stringify([{id:"denemekb1",t:"Deneme kombini",cins:"kadin",butce:0,ortam:"",k:"",cc:"",at:Date.now(),slotlar:l}]));return l.map(x=>x.n+" "+x.f).join(" / ")})()`); console.log("    kayıtlı kombin: " + kb);
    await p.js("void setTimeout(()=>location.reload(),50)"); await bekle(6000); p = await uyg(); await kadar(() => p.js("!!(window.DEALS&&DEALS.length)&&!!document.querySelector('#app .pcard')"), 40000);
    for (const [hal, kip] of [["açık", 0], ["arkada", 1], ["kapalı", 2]]) {
      const ad = "Kombin" + ["Acik", "Arkada", "Kapandi"][kip]; await p.js("location.hash='#/'"); await p.js("Capacitor.Plugins.LocalNotifications.removeAllDeliveredNotifications()").catch(() => {}); await bekle(1200); await p.js("sessionStorage.removeItem('ir-ai-ot')"); /* AI uzun süredir görülmemiş: dönüşte kombin silinmemeli */ if (kip) { tus("KEYCODE_HOME"); await bekle(2500); }
      if (kip === 2) { p.kapat(); for (let i = 0; i < 5 && adbS("shell", "pidof", PK).trim(); i++) { adbS("shell", "am", "kill", PK); await bekle(2000); } if (adbS("shell", "pidof", PK).trim()) { adbS("shell", "kill", "-9", ...adbS("shell", "pidof", PK).trim().split(/\s+/)); await bekle(2500); } }
      adbS("shell", `am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PK}/com.google.firebase.iid.FirebaseInstanceIdReceiver --es from 1 --es google.message_id denemekb${kip} --es gcm.n.e 1 --es gcm.n.title ${ad} --es gcm.n.body Govde --es gcm.n.image '${im}' --es g '${im}' --es kb denemekb1 --es n ${20 + kip}`);
      if (!await kadar(() => adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0].includes(ad), 20000, 700)) { ok("kombin ucuzladı bildirimi, uygulama " + hal + ": geliyor", false); if (kip) baslat(); if (kip === 2) p = await uyg(); continue; }
      { const dn = () => adbS("shell", "dumpsys", "notification", "--noredact").split("Archive")[0], rs = await kadar(() => /BigPictureStyle|android\.picture=(?!null)/.test(dn()), 8000, 700); ok("görselli bildirim, uygulama " + hal + ": fotoğraf görünür", !!rs, im); }
      adbS("shell", "cmd", "statusbar", "expand-notifications"); await bekle(1800); foto("08m-gorselli-" + ["acik", "arkada", "kapali"][kip]); const dk = ekrandaDokun(ad); await bekle(1500); if (kip === 2) { p = await uyg(); const t0 = Date.now(); let son = ""; const iz = []; while (Date.now() - t0 < 12000) { const o = await p.js(`(()=>{const P=document.querySelector(".pano");if(!P)return "pano yok";const k=[...P.querySelectorAll(".ks")];return ((P.querySelector(".pano-bas p")||{}).innerText||"")+" "+((P.querySelector(".pano-top")||{}).innerText||"")+" · kart "+k.length+" bekleyen "+k.filter(e=>e.classList.contains("bek")).length+" görünmeyen "+k.filter(e=>+getComputedStyle(e).opacity<.9).length})()`).catch(() => "okunamadı"); if (o !== son) { iz.push(((Date.now() - t0) / 1000).toFixed(1) + " sn: " + o); son = o; } await bekle(80); } console.log("    kapalıdan açılış: " + iz.join(" | ")); }
      const v = dk && p && await kadar(() => p.js("location.hash.indexOf('#/ai')===0&&!!document.querySelector('.pano .ks-ucuz')"), 40000); await bekle(1500); foto("08k-kombin-" + ["acik", "arkada", "kapali"][kip]); ok("kombin ucuzladı bildirimi, uygulama " + hal + ": kombin açılır, yalnız ucuzlayan parça işaretli", v && await p.js("document.querySelectorAll('.pano .ks-ucuz').length") === 1 && await p.js("document.querySelectorAll('.pano .ks')[0].querySelector('.ks-ucuz')!==null") && await p.js("(()=>{const l=document.querySelectorAll('.pano .ks-once');return l.length===1&&/line-through/.test(getComputedStyle(l[0]).textDecorationLine)&&!!l[0].closest('.ks').querySelector('.ks-ucuz')})()"), p ? await p.js("location.hash+' · '+[...document.querySelectorAll('.pano .ks')].map(e=>e.innerText.replace(/\\s+/g,' ')).join(' | ')") : "sayfa yok");
      adbS("shell", "cmd", "statusbar", "collapse"); await bekle(1200); tus("KEYCODE_BACK"); await bekle(1500); ok("kombin ucuzladı bildirimi, uygulama " + hal + ": geri uygulamada kalır", /app\.dipbu/.test(onde()) && !/^#\/ai/.test(await p.js("location.hash")), await p.js("location.hash"));
    }
    await p.js("localStorage.removeItem('ir-kombinler')"); await p.js("location.hash='#/'");
  } else ok("anlık bildirim denemesi (yalnız emülatörde)", true, "atlandı");
  // Fotoğraftan kombin: iPhone gibi önce "çek" ya da "seç" sorulur
  const sec = async yazi => { await p.js("document.getElementById('fotoq').click()"); await bekle(1500); if (yazi === "Fotoğraf çek") foto("08c-fotograf"); return ekrandaDokun(yazi); };
  adbS("shell", "pm", "grant", PK, "android.permission.CAMERA");
  ok("fotoğraf çek: kamera açılır", await sec("Fotoğraf çek") && await kadar(() => !/app\.dipbu/.test(onde()), 8000), onde()); await bekle(1500); foto("08d-kamera");
  for (let i = 0; i < 4 && !/app\.dipbu/.test(onde()); i++) { tus("KEYCODE_BACK"); await bekle(1200); }
  ok("fotoğraflardan seç: galeri açılır", await sec("Fotoğraflardan seç") && await kadar(() => !/app\.dipbu\/\.MainActivity/.test(onde()), 8000), onde()); await bekle(1500); foto("08e-galeri");
  for (let i = 0; i < 4 && !/app\.dipbu\/\.MainActivity/.test(onde()); i++) { tus("KEYCODE_BACK"); await bekle(1200); }
  await p.js("document.getElementById('fotoq').click()"); await bekle(1200); ok("fotoğraf seçiminden vazgeçilir, uygulama kalır", ekrandaDokun("Vazgeç") && (await bekle(800), /app\.dipbu\/\.MainActivity/.test(onde())), onde());
  // Jeton ve Plus penceresi (girişsiz de çizilsin diye yayın testlerinin kapısından açılır; fiyat, Play hesabı olmayan emülatörde gelmez)
  await p.gonder("Page.enable"); const tk = await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: "window.DIPBU_TEST={}" }); await p.gonder("Page.reload"); await bekle(3000);
  await kadar(() => p.js("!!(window.DIPBU_TEST&&DIPBU_TEST.hak)&&document.querySelectorAll('.pcard').length>0"), 30000); await bekle(1500); await p.js("[...document.querySelectorAll('#sheet [data-close-sheet]')].forEach(b=>b.click())"); await bekle(800);
  await p.js("(async()=>{const h=DIPBU_TEST.hak;h.kaydet({manken:{kalan:3,sinir:3,ek:0,yenilenme:Date.now()+4e8},odeme:true});h.jeton({})})()"); await bekle(3000); foto("08f-plus");
  const pl = await p.js("((document.querySelector('#sheet')||{}).innerText||'').replace(/\\n+/g,' ')"); ok("jeton ve Plus penceresi açılıyor, Google Play'i söyler", /Google Play/.test(pl) && !/App Store|Apple/.test(pl), pl);
  // Mağazada değişen fiyat jeton ekranı yeniden açılınca görünür (emülatörde Play hesabı yok: eklentinin yanıtı burada verilir, uygulamanın ekranı denenir)
  const jet = async f => { await p.js(`(()=>{const S=Capacitor.Plugins.DipbuSatin;S.urunler=async()=>({urunler:["plus_aylik","plus_yillik","jeton_20","jeton_40","jeton_60"].map(urun=>({urun,fiyat:${JSON.stringify(f)}}))});document.querySelectorAll('#sheet [data-close-sheet]').forEach(b=>b.click())})()`); await bekle(900); await p.js("void DIPBU_TEST.hak.jeton({})"); await bekle(2500); return p.js("((document.querySelector('#sheet [data-satin=jeton_20]')||{}).innerText||'yok').replace(/\\s+/g,' ')"); };
  let j1 = ""; await kadar(async () => /49,99/.test(j1 = await jet("₺49,99")), 40000, 500);   // açılışta gönderilen gerçek sorgu sürüyorsa bitmesi beklenir
  const j2 = await jet("₺59,99"); foto("08g-fiyat-yeni"); ok("jeton ekranı yeniden açılınca güncel fiyat yazar", /49,99/.test(j1) && /59,99/.test(j2) && !/49,99/.test(j2), j1 + " | " + j2);
  // Girişli profil: gerçek hesap açılmaz, sunucu yanıtları uygulamanın içinde verilir
  await p.js("document.querySelectorAll('#sheet [data-close-sheet]').forEach(b=>b.click())"); await bekle(1500);   // kapanan pencere geçmişte bir adım geri gider; sayfa ondan sonra açılır
  await p.js(`(async()=>{const f=window.fetch,Y=(o,s)=>Promise.resolve(new Response(JSON.stringify(o),{status:s||200,headers:{"content-type":"application/json"}}));window.fetch=(u,o)=>{const a=String(u&&u.url||u);return !/dipbu\\.app\\/api\\//.test(a)?f.call(window,u,o):/uye\\/giris/.test(a)?Y({oturum:"deneme",uye:{ad:"Deneme",eposta:"deneme@example.com",saglayici:"google"}}):/uye\\/veri/.test(a)?Y({veri:{},surum:1}):Y({hata:"deneme"},503)};await Promise.race([DIPBU_TEST.uye.giris("google","deneme"),new Promise(r=>setTimeout(r,8000))]);location.hash="#/profil"})()`); await kadar(() => p.js("location.hash==='#/profil'&&!!document.querySelector('#app [data-uye-cikis]')"), 10000); await bekle(800);
  const hs = await p.js("(()=>{const l=document.querySelectorAll('#app [data-satin-geri]');if(l[0])l[0].scrollIntoView({block:'center'});return l.length+' '+!!document.querySelector('#app [data-uye-cikis]')})()"); await bekle(700); foto("08h-hesap"); ok("girişliyken profilde Satın alımları geri yükle var, bir kez", hs === "1 true", hs);
  if (await dokun(p, "#app [data-satin-geri]")) { const m = await kadar(() => p.js("(()=>{const m=/Satın alımların denetleniyor|Geri yükleme yapılamadı|Geri yüklenecek satın alma bulunamadı/.exec(document.body.innerText);return m&&m[0]})()"), 8000, 200); ok("geri yükle dokununca yanıt verir", !!m, m); }
  await p.js("location.hash='#/adres/yeni'"); await bekle(1800); await p.js("(()=>{const i=document.querySelector('#addr-form [name=eposta]');i.value='deneme@example.com';i.dispatchEvent(new Event('input',{bubbles:true}))})()"); const en = await p.js("(document.querySelector('#ep-durum')||{}).innerText||''"); foto("08i-eposta-giris"); ok("giriş e-postası için kod istenmez, nedeni yazar", /Bu e-posta doğrulanmış, kod istenmez/.test(en), en);
  await p.js("(()=>{localStorage.removeItem('ir-uye');location.hash='#/'})()");
  await p.gonder("Page.removeScriptToEvaluateOnNewDocument", { identifier: tk.result.identifier }); await p.gonder("Page.reload"); await bekle(3000); await kadar(() => p.js("document.querySelectorAll('.pcard').length>0"), 30000); await p.js("[...document.querySelectorAll('#sheet [data-close-sheet]')].forEach(b=>b.click())"); await bekle(800);
  // Giriş sayfası (tarayıcı penceresi) ve oradan dönüş
  await p.js("location.hash='#/profil'"); await bekle(1200);
  if (await dokun(p, '[data-uye-giris="google"]')) {
    await bekle(7000); foto("09-google-giris"); const o = onde(); ok("Google girişi tarayıcı penceresinde açılıyor", !/app\.dipbu\/\.MainActivity/.test(o), o);
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-c", "android.intent.category.BROWSABLE", "-d", "app.dipbu://giris"); await bekle(2500);
    ok("giriş bitince uygulama öne gelir", /app\.dipbu\/\.MainActivity/.test(onde()), onde()); foto("10-giris-donus");
  } else ok("Google giriş düğmesi", false);
  // Paylaşılan kombin sayfasındaki "Uygulamada aç": uygulama açıkken ve kapalıyken o kombine gider
  const kAc = () => adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-c", "android.intent.category.BROWSABLE", "-d", "app.dipbu://k/1");
  kAc(); ok("paylaşılan kombin bağlantısı uygulamada açılıyor", await kadar(() => p.js("location.hash.indexOf('#/k')===0"), 8000) && /app\.dipbu\/\.MainActivity/.test(onde()), await p.js("location.hash")); await bekle(2000); foto("10b-kombin");
  const kOnce = await p.js("location.hash"); tus("KEYCODE_BACK"); await bekle(1200); ok("geri: kombinden önceki sayfaya döner", await p.js("location.hash") !== kOnce && /app\.dipbu/.test(onde()), await p.js("location.hash"));
  adb("shell", "am", "force-stop", PK); p.kapat(); await bekle(1000); kAc(); p = await uyg();
  ok("kapalıyken bağlantıyla açılıyor", p && await kadar(() => p.js("location.hash.indexOf('#/k')===0"), 25000), p && await p.js("location.hash"));
  // Kamera ve yüz modeli
  adbS("shell", "pm", "grant", PK, "android.permission.CAMERA");
  const kam = await p.js(`navigator.mediaDevices.getUserMedia({video:{facingMode:"user"}}).then(s=>{const t=s.getVideoTracks()[0],a=t.getSettings();t.stop();return a.width+"x"+a.height},e=>"hata: "+e.name+" "+e.message)`); ok("ön kamera açılıyor", /^\d+x\d+/.test(kam), kam);
  const mp = await p.js(`(async()=>{try{const t=performance.now(),k=new URL("assets/mp/",location.origin+"/").href,m=await import(k+"vision_bundle.mjs"),f=await m.FaceLandmarker.createFromOptions(await m.FilesetResolver.forVisionTasks(k+"wasm"),{baseOptions:{modelAssetPath:k+"face_landmarker.task"},runningMode:"IMAGE",numFaces:1});const c=document.createElement("canvas");c.width=c.height=64;c.getContext("2d").fillRect(0,0,64,64);const r=f.detect(c);f.close();return "tamam "+Math.round(performance.now()-t)+" ms, yüz "+r.faceLandmarks.length}catch(e){return "hata: "+(e&&e.message||e)}})()`); ok("yüz modeli paketten yükleniyor", /^tamam/.test(mp), mp);
  // Telefon yan çevrilince ekran dönmez; telefonun yazı ayarı tasarımı bozmaz (ikisi de iPhone gibi)
  adbS("shell", "settings", "put", "system", "accelerometer_rotation", "0"); adbS("shell", "settings", "put", "system", "user_rotation", "1"); await bekle(2500);
  ok("yan çevrilince dik kalır", await p.js("innerWidth<innerHeight"), await p.js("innerWidth+'x'+innerHeight")); adbS("shell", "settings", "put", "system", "user_rotation", "0");
  adbS("shell", "settings", "put", "system", "font_scale", "1.3"); await bekle(1500); adb("shell", "am", "force-stop", PK); p.kapat(); baslat(); p = await uyg(); await kadar(() => p.js("document.querySelectorAll('.pcard').length"), 30000); await bekle(1500); foto("10c-buyuk-yazi");
  const yz = await p.js(`(()=>{const d=document.createElement("div");d.style.cssText="position:absolute;font-size:20px;line-height:1.5";d.textContent="a";document.body.append(d);const r=getComputedStyle(d).fontSize+" "+d.offsetHeight;d.remove();return r})()`); ok("büyük yazı ayarında düzen aynı", yz === "20px 30", yz);
  adbS("shell", "settings", "put", "system", "font_scale", "1.0"); await bekle(1000);
  // Koyu tema: uygulama açık renkli kalır
  adbS("shell", "cmd", "uimode", "night", "yes"); await bekle(1500); adb("shell", "am", "force-stop", PK); p.kapat(); baslat(); p = await uyg(); await kadar(() => p.js("document.querySelectorAll('.pcard').length"), 30000); await bekle(1500);
  ok("telefon koyu temadayken açık renk", !(await p.js("matchMedia('(prefers-color-scheme: dark)').matches"))); foto("11-koyu-tema"); adbS("shell", "cmd", "uimode", "night", "no");
  const cubuk = adbS("shell", "dumpsys", "window", "windows").split(/\n\s*Window #/).find(x => /app\.dipbu\/\S*MainActivity\}/.test(x.split("\n")[0])) || "";
  ok("koyu temada durum çubuğu okunuyor", /LIGHT_STATUS_BARS/.test(cubuk), (cubuk.match(/apr=\S+.*/) || [""])[0]);
  ok("sayfa hatası yok", !p.hatalar.length, p.hatalar.join(" | ")); p.kapat();
}

/* ---------- Bütün ekranlar (tools/android-gezinti.mjs) ---------- */
async function gez() {
  // Kayıtlar sayfadan silinir: "pm clear" çizim önbelleğini de siliyor, öykünücü (ekran kartı yok) ilk kareyi 5 saniyeden uzun çiziyor ve Android uygulamayı kapatıyor. Sıfırdan ilk açılış uygulama() içinde ayrıca denenir
  adbS("shell", "am", "force-stop", PK); await durul(); baslat(); let p = await uyg(); if (!p) { neden(); adbS("shell", "am", "force-stop", PK); baslat(); p = await uyg(); }
  await p.js("localStorage.clear();sessionStorage.clear();(async()=>{for(const d of await indexedDB.databases())indexedDB.deleteDatabase(d.name)})()"); await bekle(1500); adbS("shell", "am", "force-stop", PK); p.kapat(); adbS("shell", "pm", "revoke", PK, "android.permission.POST_NOTIFICATIONS"); adbS("shell", "pm", "clear-permission-flags", PK, "android.permission.POST_NOTIFICATIONS", "user-set", "user-fixed"); baslat(); p = await uyg(); await karsilama(p); await kadar(() => p.js("document.querySelectorAll('.pcard').length>0"), 40000); await bekle(4000);
  // Galeriye bir kombin fotoğrafı konur (mağaza fotoğrafı); telefonun kendi galerisinden seçilir
  let var_ = false; try { const u = "https://ktnimg2.mncdn.com/products/" + (process.env.FOTO_IMG = (l => (l.match(/s:"koton"[^\n]*Drapeli A Kesim Uzun Kollu Kruvaze[^\n]*img:"(20[^"]+\.jpg)"/) || l.match(/s:"koton"[^\n]*p:"elbise"[^\n]*img:"(20[^"]+\.jpg)"/))[1])(fs.readFileSync("data/products.js", "utf8"))), r = await fetch(u); fs.writeFileSync("/tmp/kombin.jpg", Buffer.from(await r.arrayBuffer())); console.log("    fotoğraf: " + r.status + " " + r.headers.get("content-type") + " " + fs.statSync("/tmp/kombin.jpg").size + " " + u); adb("push", "/tmp/kombin.jpg", "/sdcard/Pictures/kombin.jpg"); adbS("shell", "content", "call", "--method", "scan_file", "--uri", "content://media", "--arg", "/sdcard/Pictures/kombin.jpg"); adbS("shell", "am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file:///sdcard/Pictures/kombin.jpg"); await bekle(1500); console.log("    galeri: " + adbS("shell", "content", "query", "--uri", "content://media/external/images/media", "--projection", "_display_name").trim().slice(0, 120)); var_ = true; } catch (e) { console.log("    fotoğraf konamadı: " + e.message); }
  adbS("shell", "pm", "grant", PK, "android.permission.CAMERA");
  const fotoSec = () => { adbS("shell", "uiautomator", "dump", "/sdcard/u.xml"); const x = adbS("shell", "cat", "/sdcard/u.xml"), d = (x.match(/<node [^>]*>/g) || []).find(n => /content-desc="[^"]*(Photo taken|Media item|Photo on)/i.test(n)), b = d && d.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (!b) { console.log("    galeride fotoğraf yok: " + (x.match(/content-desc="[^"]+"/g) || []).join(" ").slice(0, 400)); return false; } adb("shell", "input", "tap", String((+b[1] + +b[3]) / 2 | 0), String((+b[2] + +b[4]) / 2 | 0)); return true; };
  // Aynı fotoğrafın yeni bir kopyası: galeri bir fotoğrafı ilk kez verdiğinde farklı davranıyor
  const fotoKoy = async i => { const y = "/sdcard/Pictures/kombin-" + i + ".jpg"; adbS("shell", "cp", "/sdcard/Pictures/kombin.jpg", y); adbS("shell", "content", "call", "--method", "scan_file", "--uri", "content://media", "--arg", y); await bekle(1200); };
  // Gerçek parmak kaydırması: öğenin ortasından ekran genişliğinin/yüksekliğinin payı kadar (öğe kaydırılmaz, yerinde bulunur)
  // ustunden: parmak öğenin tam üstüne basar, oradan kayar
  // Sayfa cevap vermezse nedeni o anda toplanır: yeni bağlantı cevap alıyor mu, sayfanın hangi işlevi çalışıyor, hangi iş parçacığı meşgul
  const cevapsiz = async () => {
    const t0 = Date.now(), y = m => console.log("    CEVAPSIZ " + ((Date.now() - t0) / 1000).toFixed(1) + " sn · " + m), sinir = (s, n) => Promise.race([s.then(v => JSON.stringify(v), e => "hata " + e.message), bekle(n).then(() => "CEVAP YOK")]);
    try { fs.writeFileSync("/tmp/cevapsiz.txt", adbS("shell", "top", "-H", "-b", "-n", "1", "-m", "25")); y("iş parçacıkları:\n" + fs.readFileSync("/tmp/cevapsiz.txt", "utf8").split("\n").slice(0, 32).join("\n")); } catch (e) { y("top: " + e.message); }
    try { const l = await (await fetch("http://127.0.0.1:9333/json")).json(); y("sayfalar: " + l.map(x => x.type + " " + x.url.slice(0, 80) + " " + (x.description || "").slice(0, 160)).join(" || ")); } catch (e) { y("liste: " + e.message); }
    try { const g = await Sayfa.bagla(x => /^https:\/\/localhost/.test(x.url)).catch(e => { y("ikinci bağlantı: " + e.message); return null; }); if (g) { y("ikinci bağlantı bağlandı; 1+1: " + await sinir(g.gonder("Runtime.evaluate", { expression: "1+1", returnByValue: true }), 4000)); g.kapat(); } } catch (e) { y("ikinci: " + e.message); }
    y("ws durumu " + p.ws.readyState + " · bekleyen " + p.bek.size + " · birinci bağlantıda 1+1: " + await sinir(p.gonder("Runtime.evaluate", { expression: "1+1", returnByValue: true }), 4000));
    try { foto("cevapsiz-ekran"); } catch (e) {} try { y("günlük:\n" + adbS("shell", "logcat", "-d", "-t", "60").split("\n").slice(-60).map(x => x.slice(0, 220)).join("\n")); } catch (e) {}
    for (let i = 0; i < 8; i++) { const c = await sinir(p.gonder("Runtime.evaluate", { expression: "document.hidden+' '+document.visibilityState+' '+location.hash", returnByValue: true }), 5000); y("yeniden: " + c.slice(0, 160)); if (!/YOK/.test(c)) break; }
  };
  const cevapBak = async s => { let b = 0; s.then(() => { b = 1; }, () => { b = 1; }); for (let i = 0; i < 40 && !b; i++) await bekle(200); if (!b) await cevapsiz(); return s; };
  const kaydir = async (sec, dx, dy, ms = 250, ustunden = false) => { adbS("shell", "uiautomator", "dump", "/sdcard/u.xml"); const ust = +((adbS("shell", "cat", "/sdcard/u.xml").match(/class="android\.webkit\.WebView"[^>]*bounds="\[\d+,(\d+)\]/) || [0, 0])[1]), [x, y, W, H] = await cevapBak(p.js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sec)})].find(e=>e.getClientRects().length),r=e.getBoundingClientRect(),d=devicePixelRatio;return [innerWidth/2*d,(r.y+r.height/2)*d,innerWidth*d,innerHeight*d]})()`)), n = v => String(Math.round(v)); adbS("shell", "input", "swipe", n(x - dx * W / 2), n(ust + y - (ustunden ? 0 : dy * H / 2)), n(x + dx * W / 2), n(ust + y + dy * H / (ustunden ? 1 : 2)), n(ms)); await bekle(1500); };
  await gezinti({ ekranXml, parmak, kaydir, p, ok, foto, tus, bekle, kadar, dokun, ekrandaDokun, onde, adbS, baslat, uyg: async () => (p = await uyg()), PK, fotoSec: var_ && fotoSec, fotoKoy, cevrim: a => adbS("shell", "cmd", "connectivity", "airplane-mode", a ? "disable" : "enable") });
}

/* ---------- Mağaza sepeti ---------- */
// Mağazanın kendi sepet sayfası açılır, her satırın adı, bedeni ve fiyatı istenenle yan yana yazılır: sürücünün "eklendi" kaydına güvenilmez
const SATIR = `JSON.stringify((()=>{const g=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden",f=/\\d[\\d.]*(,\\d+)? ?(TL|₺)|(₺|TL) ?\\d/,o=[];for(const e of document.querySelectorAll("body *")){if(e.children.length>3||!f.test(e.textContent||"")||e.textContent.length>60||!g(e)||e.closest("header,footer,nav,#dipbu-serit"))continue;let p=e;for(let d=0;p&&p!==document.body&&d<12;d++,p=p.parentElement){if(!p.querySelector("img"))continue;const t=(p.innerText||"").replace(/\\s+/g," ").trim();if(t.length<15)continue;const say=p.querySelector("input,select,[class*=quantity],[class*=qty],[class*=adet],[class*=remove],[class*=delete],[class*=sil]")||/adet|kaldır|\\bsil\\b|(beden|renk|ebat|ölçü|numara) ?:/i.test(t);if(!say)continue;if(t.length<700&&!/sepete ekle/i.test(t)&&!o.some(x=>x.p===p||x.p.contains(p))){for(let i=o.length;i--;)if(p.contains(o[i].p))o.splice(i,1);o.push({p,t})}break}}return {yer:location.href.slice(0,120),bas:(document.body.innerText||"").replace(/\\s+/g," ").length,l:o.slice(0,8).map(x=>({t:x.t.slice(0,420),u:((x.p.querySelector("a[href*='-'],a[href*=product]")||{}).href||"").slice(0,200),alt:((x.p.querySelector("img")||{}).alt||"").slice(0,140)}))}})())`;
async function sepetOku(m, urun, tum) {
  const sade = t => String(t || "").toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim(), soz = t => sade(t).split(" ").filter(x => x.length > 1);
  const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); if (!y) { ok(m + ": mağazanın sepeti okundu", false, "mağaza sayfası açık değil"); return; }
  try {
    const kok = await y.js("location.origin"), g = [...tum.matchAll(/sepete gidiliyor (https:\S+)/g)].map(x => x[1]).pop(), aday = [g, "/baskets/basket/", "/sepet", "/cart"].filter(Boolean).map(x => /^https/.test(x) ? x : kok + x); let r = { l: [] };
    for (const u of aday) {
      await y.js(`void setTimeout(()=>{location.href=${JSON.stringify(u)}},50)`).catch(() => {}); await bekle(5000);
      await kadar(async () => { r = JSON.parse(await y.js(SATIR)); return r.l.length >= urun.length; }, 20000, 1500); if (r.l.length) break;
    }
    await y.js("[...document.querySelectorAll('*')].find(e=>/fixed|absolute/.test(getComputedStyle(e).position)&&/^(reddet|tümünü reddet)$/i.test(e.textContent.trim()))?.click();0").catch(() => {}); await bekle(800); foto(m + "-6-sepet"); console.log("    sepet tutar satırları: " + await y.js(`(()=>{const l=(document.body.innerText||"").split("\\n").map(t=>t.trim()).filter(Boolean);return l.filter((t,i)=>{const f=x=>/\\d ?TL|₺|indirim|kazanç|kampanya/i.test(x||"")&&x.length<140;return f(t)||(f(l[i+1])&&t.length<90)}).slice(0,40).join(" | ")})()`));
    console.log("    mağazanın sepeti: " + (r.yer || "") + " · " + r.l.length + " satır"); const bos = new Set();
    urun.forEach((x, i) => {
      const n = [...new Set(soz(x.n))], puan = r.l.map((z, j) => { const t = new Set(soz(z.t + " " + z.alt + " " + decodeURIComponent(z.u.split("/").slice(3).join(" ")))); return { j, z, k: n.filter(w => t.has(w)).length / (n.length || 1) }; }).sort((a, b) => b.k - a.k), e = puan.find(q => !bos.has(q.j)); if (e) bos.add(e.j);
      const t = e ? e.z.t : "", bedenVar = !x.sz || (" " + sade(t) + " ").includes(" " + sade(x.sz).replace(/ cm$/, "") + " "), f = (t.match(/\d[\d.]*(?:,\d+)?(?= ?(?:TL|₺))|(?<=(?:₺|TL) ?)\d[\d.]*(?:,\d+)?/g) || []).map(v => parseFloat(v.replace(/\./g, "").replace(",", ".")));
      console.log("    istenen #" + i + ": " + x.n + " | " + (x.sz || "bedensiz") + " | " + x.f + " TL\n    sepette #" + i + ": " + (t || "YOK") + (e ? " | bağlantı " + e.z.u.replace(/^https:\/\/[^/]+/, "") : ""));
      ok(m + ": #" + i + " mağazanın sepetinde ad ve beden istenenle aynı", !!e && e.k >= 0.7 && bedenVar, "ad %" + Math.round((e ? e.k : 0) * 100) + " · beden " + (bedenVar ? "var" : "YOK") + " · fiyat " + (f.some(v => Math.abs(v - x.f) < 1) ? "aynı" : "farklı: " + f.join(" / ")));
    });
    ok(m + ": mağazanın sepetinde yalnız istenen ürünler var", r.l.length === urun.length, r.l.length + " satır"); if (r.l.length > urun.length) r.l.forEach((z, j) => { if (!bos.has(j)) console.log("    fazla satır: " + z.t.slice(0, 200)); });
  } finally { y.kapat(); }
}
// Mağaza penceresi kapanınca "siparişini tamamladın mı?": yalnız ödeme ekranı görüldüyse çıkar. puma: Evet, hotic: Hayır, columbia: onay sayfası (yazı yalnız bu ekranda değiştirilir,
// mağazaya istek gitmez, sipariş verilmez)
async function siparisSoru(m, son, urun, tum) {
  let kipP = 0; const kip = son !== "pay" ? "yok" : { hotic: "hayir", columbia: "tamam" }[m] || "evet"; console.log("    sipariş izleme: " + ([...new Set(tum().match(/siparis: \{.*/g) || [])].join(" · ") || "yok") + " · deneme: " + kip);
  if (kip === "tamam") { const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); await y.js(`(()=>{history.replaceState(null,"","/checkout/onepage/success/");document.body.innerHTML="<main style='padding:90px 20px'><h1>Siparişiniz alındı</h1><p>Sipariş numaranız: 1000012345</p></main>";return 1})()`); y.kapat(); await bekle(6000); foto(m + "-5a-onay"); ok(m + ": onay yazısı tanınır", /siparis: \{"d":"tamam","no":"1000012345"/.test(tum()), (tum().match(/siparis: .*/g) || []).pop()); }
  ok(m + ": Kapat'a basıldı", ekrandaDokun("Kapat")); await bekle(4000); const p = await uyg(); if (!p) { ok(m + ": Dipbu'ya dönüldü", false); return; }
  const yz = s => p.js(`((document.querySelector(${JSON.stringify(s)})||{}).innerText||"").replace(/\\s+/g," ").trim()`), kayit = k => p.js(`JSON.stringify(JSON.parse(localStorage.getItem(${JSON.stringify(k)})||"null"))`).then(t => JSON.parse(t || "null")), sepette = async () => { const c = await kayit("ir-cart") || []; return urun.filter(x => c.some(y => y.u === x.u)).length; }, N = urun.length;
  foto(m + "-5b-kapandi"); const pen = await yz("#sheet"), SORU = /siparişini tamamladın mı\?/; console.log("    pencere: " + pen.slice(0, 300));
  if (kip === "yok") { ok(m + ": ödeme ekranına gelmeden kapatınca sipariş sorusu çıkmaz", !SORU.test(pen) && !(await kayit("ir-sip-bek") || {})[m] && !await p.js(`!!document.querySelector('[data-sip-evet="${m}"]')`), pen.slice(0, 200)); ok(m + ": ürünler sepette kalır", await sepette() === N, await sepette() + "/" + N); return; }
  if (kip === "tamam") { const ts = await yz("#toast"), ns = (await kayit("ir-siparis") || [])[0] || {}; ok(m + ": onaydan sonra sormadan geçmişe taşınır, ekran sepette kalır, \"Siparişin alındı\" yazar, numara kayıtta", /sepet/.test(await p.js("location.hash")) && /Siparişin alındı/.test(ts) && JSON.stringify(ns).includes("1000012345") && !SORU.test(await yz("#sheet")), ts + " · " + await p.js("location.hash") + " · " + JSON.stringify(ns).slice(0, 80)); ok(m + ": sipariş edilenler sepetten çıkar", await sepette() === 0, await sepette() + "/" + N); }
  else if (await p.js("!!document.querySelector('[data-sip-panel]')")) {   // 290: hiç sorulmaz, sağ üstteki panelden işaretlenir
    const g = await p.js("document.body.innerText.replace(/\\s+/g,' ')"), b = (await kayit("ir-sip-bek") || {})[m]; ok(m + ": ödeme ekranından dönünce soru ve pencere çıkmaz, ürünler sepette", !SORU.test(g) && !/sipariş(in)?i verdim/i.test(g) && !/Evet, sipariş/.test(g) && !pen && await sepette() === N && !!b, "pencere \"" + pen.slice(0, 120) + "\" · " + await sepette() + "/" + N + " · ödeme görüldü " + !!b);
    if (kip === "hayir") return;
    await dokun(p, "[data-sip-panel]"); await bekle(1500); foto(m + "-5c-panel"); const pt = await yz("#sheet"); ok(m + ": sağ üstteki panel mağazayı ve ürün sayısını yazar", /Sipariş verdiğin mağaza/.test(pt) && pt.includes(N + " ürün"), pt.slice(0, 160));
    await dokun(p, '#sheet [data-sip-verdim="' + m + '"]'); await bekle(1800); ok(m + ": Sipariş verdim: ürünler sepetten çıkar, ekran sepette kalır", await sepette() === 0 && /sepet/.test(await p.js("location.hash")), await sepette() + "/" + N + " · " + await yz("#toast")); kipP = 1;
  } else ok(m + ": ödeme ekranından kapatınca sorar, iki düğme ne olacağını yazar", SORU.test(pen) && /Evet, sipariş verdim/.test(pen) && /Hayır, vermedim/.test(pen) && /Ürünler sepette kalır/.test(pen), pen.slice(0, 200));
  if (kip === "hayir") { await dokun(p, "#sheet [data-sip-hayir]"); await bekle(1500); foto(m + "-5c-hayir"); ok(m + ": Hayır: ürünler sepette kalır, soru kalkar", await sepette() === N && !SORU.test(await p.js("document.body.innerText")) && !((await kayit("ir-siparis")) || []).length, await sepette() + "/" + N); return; }
  if (kip === "evet" && !kipP) {
    // Önce cevapsız kapatılır: soru sepet sayfasında durur
    adbS("shell", "input", "keyevent", "KEYCODE_BACK"); await bekle(1500); foto(m + "-5c-cevapsiz"); ok(m + ": cevapsız kapatınca soru sepette durur", SORU.test(await yz("#app")) && await sepette() === N, (await yz("#app")).slice(0, 160));
    await dokun(p, '#app [data-sip-evet="' + m + '"]'); await bekle(1800); ok(m + ": Evet: ürünler sepetten çıkar", await sepette() === 0, await sepette() + "/" + N);
    ok(m + ": Evet: ekran sepette kalır", /sepet/.test(await p.js("location.hash")), await p.js("location.hash"));
  }
  // Geçmişteki ürün kendi sayfasını açar, geri geçmişe döner
  await p.js("location.hash='#/siparisler'"); await bekle(1200); await dokun(p, "#app .crow a.cad"); await bekle(3500); foto(m + "-5g-urun"); const ur = await yz("#app"), uh = await p.js("location.hash"); ok(m + ": geçmişteki ürün ürün sayfasını açar", /dipbu\?p=/.test(uh) && urun.some(x => ur.includes(x.n.replace(/\s+/g, " ").trim())), uh + " · " + ur.slice(0, 120));
  adbS("shell", "input", "keyevent", "KEYCODE_BACK"); await bekle(1800); ok(m + ": üründen geri geçmişe döner", /siparisler/.test(await p.js("location.hash")), await p.js("location.hash"));
  await p.js("[...document.querySelectorAll('#sheet [data-close-sheet]')].pop()?.click();location.hash='#/sepet'"); await bekle(1500); foto(m + "-5d-sepet"); ok(m + ": sepette Geçmiş siparişler kartı var, son siparişi yazar", /Geçmiş siparişler Son sipariş: /.test(await yz("#app")), (await yz("#app")).slice(0, 120));
  await p.js("location.hash='#/siparisler'"); await bekle(1800); foto(m + "-5e-gecmis"); const g = await yz("#app"); ok(m + ": Geçmiş siparişler'de ürünler ve bedenler", urun.every(x => g.includes(x.n.replace(/\s+/g, " ").trim()) && (!x.sz || g.includes(x.sz))), g.slice(0, 260));
  await dokun(p, "#app [data-sip-geri]"); await bekle(1500); ok(m + ": Sepete geri al: ürünler sepete döner", await sepette() === N && !((await kayit("ir-siparis")) || []).length, await sepette() + "/" + N); await p.js("location.hash='#/sepet'"); await bekle(2500); foto(m + "-5f-geri-alindi");
}
// "puma+slazenger": iki mağazalı sepette "Sırayla öde". İlkinde Evet sıradaki mağazayı açar, sonuncuda Hayır ürünleri sepette bırakır
async function sirali(m) {
  const iki = m.split("+"), K = {}, urun = {}; console.log("Mağaza: " + m + " (sırayla)");
  for (const s of iki) { const r = spawnSync(process.execPath, ["tools/sepet-olcum.js", s, "1"], { encoding: "utf8", env: Object.assign({}, process.env, { CESIT: "1", DIPBU_URUN: "" }) }); if (r.status) { ok(m + ": ürün bulundu", false, r.stderr); return; }
    const b = Buffer.from(r.stdout, "base64").toString("utf8"), k = new Function("return " + b.slice(b.indexOf("K={") + 2, b.indexOf("};\nif") + 1))(); urun[s] = JSON.parse(r.stderr.slice(r.stderr.indexOf("URUN ") + 5));
    for (const a in k) K[a] = a === "ir-cart" ? (K[a] || []).concat(k[a]) : a === "ir-katsnap" ? Object.assign(K[a] || {}, k[a]) : k[a]; }
  adb("shell", "am", "force-stop", PK); await durul(); adbS("logcat", "-c"); baslat(); await bekle(8000);
  const lc = spawn(ADB, ["logcat", "-v", "raw", "-s", "DIPBU-KAYIT:I", "AndroidRuntime:E"]); let tum = ""; lc.stdout.on("data", d => { tum += d; });
  const biten = () => [...tum.matchAll(/([\d.]+) BITTI ?(\w*)/g)].map(x => x[2]), yz = (p, s) => p.js(`((document.querySelector(${JSON.stringify(s)})||{}).innerText||"").replace(/\\s+/g," ").trim()`), adr = async () => { try { const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)), u = await y.js("location.href"); y.kapat(); return u; } catch (e) { return ""; } };
  try {
    let p = await uyg(); await p.js(`(()=>{const K=${JSON.stringify(K)};["ir-siparis","ir-sip-bek"].forEach(k=>localStorage.removeItem(k));for(const k in K)localStorage.setItem(k,JSON.stringify(K[k]));location.hash="#/sepet"})()`); await p.gonder("Page.reload"); await bekle(5000);
    await kadar(() => p.js("!!document.querySelector('[data-sira-basla]')"), 60000); await bekle(1500); await p.js("[...document.querySelectorAll('#consent button')].forEach(b=>b.click())"); foto("sirali-1-sepet"); const sira = JSON.parse(await p.js("JSON.stringify([...document.querySelectorAll('[data-cart-auto]')].map(e=>e.getAttribute('data-cart-auto')))")).filter((x, i, l) => l.indexOf(x) === i);
    console.log("    sıra: " + sira.join(", ")); ok(m + ": Sırayla öde başlar", await dokun(p, "[data-sira-basla]")); await kadar(() => biten().length > 0, 240000, 1000); await bekle(3000); foto("sirali-2-ilk"); const u1 = await adr(); ok(m + ": ilk mağaza ödeme ekranına vardı", biten()[0] === "pay", biten().join() + " · " + u1);
    ekrandaDokun("Kapat"); await bekle(4000); p = await uyg(); const s1 = await yz(p, "#sheet"); foto("sirali-3-soru"); const panel = await p.js("!!document.querySelector('[data-sip-panel]')"); if (panel) ok(m + ": soru yok, sıradaki mağaza önerilir", !/siparişini tamamladın mı|sipariş verdim/i.test(s1) && /Sıradaki: /.test(s1), s1); else ok(m + ": soruda sıradaki mağazanın adı yazar", /siparişini tamamladın mı\?/.test(s1) && /Sıradaki mağaza açılır: /.test(s1), s1);
    const n = biten().length; await dokun(p, panel ? "#sheet [data-sira-sonraki]" : "#sheet [data-sip-evet]"); await kadar(() => biten().length > n, 240000, 1000); await bekle(3000); foto("sirali-4-ikinci"); const u2 = await adr(); ok(m + ": Evet: sıradaki mağaza açılır, ödeme ekranına varır", biten()[n] === "pay" && !!u2 && new URL(u2).host !== new URL(u1).host, biten().join() + " · " + u2);
    ekrandaDokun("Kapat"); await bekle(4000); p = await uyg(); const s2 = await yz(p, "#sheet"); foto("sirali-5-son-soru"); if (panel) { ok(m + ": son mağazadan dönünce pencere çıkmaz", !s2, s2); await dokun(p, "[data-sip-panel]"); await bekle(1200); foto("sirali-5-panel"); await dokun(p, "#sheet [data-sip-verdim=\"" + sira[0] + "\"]"); } else ok(m + ": son mağazada sıradaki yazmaz", /siparişini tamamladın mı\?/.test(s2) && /Geçmiş siparişlere taşınır/.test(s2) && !/Sıradaki/.test(s2), s2);
    if (!panel) await dokun(p, "#sheet [data-sip-hayir]"); await bekle(2000); foto("sirali-6-son"); const c = JSON.parse(await p.js("localStorage.getItem('ir-cart')||'[]'")), g = JSON.parse(await p.js("localStorage.getItem('ir-siparis')||'[]'")); ok(m + ": Evet denen geçmişte, Hayır denen sepette", c.length === 1 && g.length === 1 && g[0].l.length === 1 && c[0].u !== g[0].l[0].u && urun[g[0].s][0].u === g[0].l[0].u, "sepette " + c.map(x => x.n).join() + " · geçmişte " + g.map(x => x.s).join());
    ok(m + ": çökme yok", !/FATAL EXCEPTION[^\n]*\n[^\n]*Process: app\.dipbu/.test(tum)); await p.js("['ir-cart','ir-siparis','ir-sip-bek'].forEach(k=>localStorage.removeItem(k))");
  } finally { fs.writeFileSync(path.join(OUT, "sirali.log"), tum); lc.kill(); }
}
// "a,b,c": hepsi tek Dipbu sepetinde. Her mağazanın kendi düğmesine sırayla basılır, mağazanın sepeti okunur, pencere kapatılır, soru çıkarsa Hayır denir; sonunda sepet eksilmemiş olmalı
async function coklu(l) {
  const K = {}, urun = {}; TUR = "c-"; console.log("Mağaza: " + l.length + " mağazalı tek sepet");
  for (const s of l) { const on = s + "#3>", r = spawnSync(process.execPath, ["tools/sepet-olcum.js", s, "1"], { encoding: "utf8", env: Object.assign({}, process.env, { CESIT: "1", DIPBU_URUN: (process.env.URUN || "").split(";;").filter(x => x.startsWith(on)).map(x => x.slice(on.length)).join("\n") }) }); if (r.status) { ok("çoklu " + s + ": ürün bulundu", false, r.stderr); continue; }
    const b = Buffer.from(r.stdout, "base64").toString("utf8"), k = new Function("return " + b.slice(b.indexOf("K={") + 2, b.indexOf("};\nif") + 1))(); urun[s] = JSON.parse(r.stderr.slice(r.stderr.indexOf("URUN ") + 5)); console.log("  ürün " + s + ": " + urun[s].map(x => x.sz + " · " + x.f + " TL · " + x.n + " · " + x.u).join(" ;; "));
    for (const a in k) K[a] = a === "ir-cart" ? (K[a] || []).concat(k[a]) : a === "ir-katsnap" ? Object.assign(K[a] || {}, k[a]) : k[a]; }
  const N = K["ir-cart"].length; adb("shell", "am", "force-stop", PK); await durul(); adbS("logcat", "-c"); baslat(); await bekle(8000);
  const lc = spawn(ADB, ["logcat", "-v", "raw", "-s", "DIPBU-KAYIT:I", "AndroidRuntime:E"]); let hep = "", bas = 0; lc.stdout.on("data", d => { hep += d; });
  try {
    let p = await uyg(); await p.js(`(()=>{const K=${JSON.stringify(K)};["ir-siparis","ir-sip-bek"].forEach(k=>localStorage.removeItem(k));for(const k in K)localStorage.setItem(k,JSON.stringify(K[k]));location.hash="#/sepet"})()`); await p.gonder("Page.reload"); await bekle(6000);
    await kadar(() => p.js("!!document.querySelector('[data-cart-auto],[data-cart-shop]')"), 60000); await bekle(8000); await p.js("[...document.querySelectorAll('#consent button')].forEach(b=>b.click())"); foto("coklu-1-sepet");
    const dg = JSON.parse(await p.js(`JSON.stringify([...document.querySelectorAll("#app .code .cbtn")].map(b=>[b.dataset.cartAuto||b.dataset.cartShop||b.dataset.cartGo||"",b.innerText.trim()]))`)); console.log("    düğmeler: " + dg.map(x => x[1]).join(" · ")); ok("çoklu: sepette " + Object.keys(urun).length + " mağaza, her birinin düğmesi var", Object.keys(urun).every(s => dg.some(x => x[0] === s)), dg.length + " düğme");
    for (const [m, yazi] of dg.filter(x => urun[x[0]])) try {
      bas = hep.length; const tum = () => hep.slice(bas), sec = `#app [data-cart-auto="${m}"].cbtn,#app [data-cart-shop="${m}"].cbtn,#app [data-cart-go="${m}"].cbtn`; console.log("  -- " + yazi); p = await uyg(); await p.js("location.hash='#/sepet'"); await bekle(1500); await dokun(p, sec); p.kapat();
      if (!await kadar(() => /sayfa geldi/.test(tum()), 45000)) { foto("coklu-" + m + "-acilmadi"); ok("çoklu " + m + ": mağaza açıldı", false); }
      await kadar(() => /BITTI/.test(tum()), 260000, 1000); await bekle(3000); foto(m + "-3-sonuc"); const t = tum(), son = [...t.matchAll(/([\d.]+) BITTI ?(\w*)/g)].pop() || [], durum = (t.match(/durum: .*/g) || []).pop() || ""; let serit = "";
      try { const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); serit = await y.js(`location.host+location.pathname+" · "+((document.getElementById("dipbu-serit-t")||{}).textContent||"")`); y.kapat(); } catch (e) {}
      ok("çoklu " + m + ": akış", son[2] === "pay" || son[2] === "manual" && /senin (onayın|kararın)/.test(serit) || son[2] === "cart" && m === "kutahyaporselen", (son[1] || "?") + " sn · " + (son[2] || "bitmedi") + " · " + durum + " · " + serit);
      if (son[2] !== "pay") console.log(t.split("\n").filter(Boolean).slice(-15).map(x => "    " + x.slice(0, 260)).join("\n"));
      try { await sepetOku(m, urun[m], t); } catch (e) { ok(m + ": mağazanın sepeti okundu", false, e.message); }
      ekrandaDokun("Kapat"); await bekle(4000); p = await uyg(); const s = await p.js(`((document.querySelector("#sheet")||{}).innerText||"").replace(/\\s+/g," ").trim()`); if (/siparişini tamamladın mı/.test(s)) { await dokun(p, "#sheet [data-sip-hayir]"); await bekle(1200); } await p.js("[...document.querySelectorAll('#sheet [data-close-sheet]')].forEach(b=>b.click())"); await bekle(800);
      const kal = JSON.parse(await p.js("localStorage.getItem('ir-cart')||'[]'")).length; if (kal !== N) ok("çoklu " + m + ": Dipbu sepeti eksilmez", false, kal + "/" + N); p.kapat();
    } catch (e) { ok("çoklu " + m + ": beklenmeyen hata", false, e.stack); foto("coklu-" + m + "-hata"); ekrandaDokun("Kapat"); await bekle(3000); }
    p = await uyg(); await p.js("location.hash='#/sepet'"); await bekle(2500); foto("coklu-9-son"); const kal = JSON.parse(await p.js("localStorage.getItem('ir-cart')||'[]'")).length; ok("çoklu: bütün mağazalardan sonra Dipbu sepeti tam", kal === N, kal + "/" + N); ok("çoklu: çökme yok", !/FATAL EXCEPTION[^\n]*\n[^\n]*Process: app\.dipbu/.test(hep)); await p.js("['ir-cart','ir-siparis','ir-sip-bek'].forEach(k=>localStorage.removeItem(k))");
  } finally { fs.writeFileSync(path.join(OUT, "coklu.log"), hep); lc.kill(); TUR = ""; }
}
async function magaza(m) {
  if (m === "odeme-taklit") return odeme299({ ok, bekle, kadar, adb, adbS, foto, tus, uyg, baslat, parmak, Sayfa, ekranXml, ekrandaDokun, PK, durul });
  if (/^rehber-(taklit|gercek)$/.test(m)) return rehber296({ ok, bekle, kadar, adb, adbS, foto, tus, onde, uyg, baslat, parmak, Sayfa, ekranXml, ekrandaDokun, OUT, PK, ADB, durul }, m.slice(7));
  if (m.includes("+")) return sirali(m); if (m.includes(",")) return coklu(m.split(","));
  const zn = ZIYARET[m] = (ZIYARET[m] || 0) + 1, UR = (process.env.URUN || "").split(";;"), on = UR.some(x => x.startsWith(m + "#" + zn + ">")) ? m + "#" + zn + ">" : m + ">"; TUR = zn > 1 ? zn + "-" : "";
  console.log("Mağaza: " + m + (zn > 1 ? " (" + zn + ". giriş, mağazanın sepetinde önceki ürünler var)" : ""));
  // Canlı katalogdan iki ayrı kategoriden iki ürün: birinde ilk, ötekinde son beden (tek açılış)
  const sr = spawnSync(process.execPath, ["tools/sepet-olcum.js", m, "2"], { encoding: "utf8", env: Object.assign({}, process.env, { CESIT: "1", DIPBU_URUN: UR.filter(x => x.startsWith(on)).map(x => x.slice(on.length)).join("\n") }) }); if (sr.status) { ok(m + ": ürün bulundu", false, sr.stderr); return; }
  const betik = Buffer.from(sr.stdout, "base64").toString("utf8"), urun = JSON.parse(sr.stderr.slice(sr.stderr.indexOf("URUN ") + 5));
  urun.forEach((x, i) => console.log("  ürün #" + i + ": " + x.sz + " · " + x.f + " TL · " + x.n + " · " + x.u));
  adb("shell", "am", "force-stop", PK); await durul(); adbS("logcat", "-c"); baslat();
  const gun = fs.createWriteStream(path.join(OUT, TUR + m + ".log")), lc = spawn(ADB, ["logcat", "-v", "raw", "-s", "DIPBU-KAYIT:I", "AndroidRuntime:E"]); let tum = ""; lc.stdout.on("data", d => { tum += d; gun.write(d); });
  try {
    // Uygulama açılırken kapandıysa neden yazılır, bir kez daha açılır (mağaza daha açılmadı)
    await bekle(6000); if (!/app\.dipbu/.test(onde())) { console.log("    uygulama önde değil"); neden(); baslat(); await bekle(8000); }
    for (let i = 0; i < 3; i++) { const p = await uyg(); if (!p) break; await bekle(2500); try { await p.js(betik); } catch (e) {} p.kapat(); await bekle(2500); if (i === 1) foto(m + "-1-sepetim"); if (/sayfa geldi/.test(tum)) break; }
    await kadar(() => /sayfa geldi/.test(tum), 30000); await bekle(5000); foto(m + "-2-hazirlik");
    await kadar(() => /BITTI/.test(tum), 240000, 1000); await bekle(3000); foto(m + "-3-sonuc");
    // Ölçü kullanıcıya bırakıldıysa kullanıcı gibi ilk ölçü seçilir, "Devam et"e basılır (Linens King)
    if (/BITTI sec/.test(tum)) try {
      const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); await bekle(8000);
      // Gerçek dokunuş: sürücü betikle yapılan tıklamayı kullanıcı seçimi saymaz
      const sc = JSON.parse(await y.js(`(()=>{const l=[...document.querySelectorAll("a,button,label")].filter(e=>/\\d{2,3} ?x ?\\d{2,3}/i.test(e.textContent)&&e.textContent.trim().length<40&&!e.closest("header,footer,nav")&&e.getClientRects().length&&!e.disabled);const e=/tek ki/i.test((document.querySelector("h1")||{}).textContent||"")?l[0]:l[1]||l[0];if(!e)return "{}";e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,t:e.textContent.trim(),n:l.length})})()`));
      if (sc.t) { await bekle(600); for (const type of ["mousePressed", "mouseReleased"]) await y.gonder("Input.dispatchMouseEvent", { type, x: sc.x, y: sc.y, button: "left", clickCount: 1 }); }
      y.kapat(); console.log("    ölçü seçildi: " + JSON.stringify(sc)); await bekle(6000); foto(m + "-3a-olcu"); const n0 = (tum.match(/BITTI/g) || []).length; ok(m + ": Devam et'e basıldı", ekrandaDokun("Devam et")); await kadar(() => (tum.match(/BITTI/g) || []).length > n0, 240000, 1000); await bekle(3000); foto(m + "-3b-sonuc");
    } catch (e) { console.log("    ölçü seçilemedi: " + e.message); }
    // Zorunlu kutular kullanıcıya bırakıldıysa (yurt dışı veri onayı ya da ONAY=0) deneme orada durur: mağazanın "okudum, kabul ediyorum" kutusunu deneme kimsenin yerine
    // işaretlemez. Kutunun işaretsiz kaldığına ve ne yapılacağının ekranda yazdığına bakılır; işaretleyip "Devam et" demek yalnız taklit testte ve gerçek telefonda denenir
    let kutuda = false;
    if ((([...tum.matchAll(/BITTI ?(\w*)/g)].pop() || [])[1] || "") === "manual") try {
      const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)), k = JSON.parse(await y.js(`JSON.stringify({serit:(document.getElementById("dipbu-serit-t")||{}).textContent||"",kutu:[...document.querySelectorAll("input[type=checkbox]")].filter(e=>!e.closest("header,footer,nav")).map(e=>(e.checked?"[x] ":"[ ] ")+((e.closest("label")||e.parentElement.parentElement||e.parentElement).textContent||"").replace(/\\s+/g," ").trim().slice(0,110))})`)); y.kapat(); foto(m + "-3-onay");
      kutuda = /senin (onayın|kararın)/.test(k.serit); console.log("    durma yazısı: " + k.serit + "\n    kutular: " + k.kutu.join(" | "));
      if (kutuda) ok(m + ": onay kutusunda durdu, işaretlemedi, ne yapılacağını yazdı", !k.kutu.some(x => /^\[x\].*(okudum|kabul|onaylıyorum)/i.test(x)));
    } catch (e) { console.log("    durma yazısı okunamadı: " + e.message); }
    { const tl = tum.split("\n").filter(x => /telefon (dogru|yeniden)/.test(x)); if (tl.length) ok(m + ": telefon kutusunda adresteki numara", tl.every(x => /dogru/.test(x)), tl.map(x => x.slice(0, 90)).join(" · ")); }
    try { const z = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); console.log("    sayfada görünen telefon: " + await z.js(`JSON.stringify([...new Set(((document.body.innerText||"")+" "+[...document.querySelectorAll("input")].map(e=>e.value).join(" ; ")).match(/(\\+?9?0? ?)?\\(?5\\d\\d\\)?[ -]?\\d{3}[ -]?\\d\\d[ -]?\\d\\d/g)||[])])`)); z.kapat(); } catch (e) {}
    try { const z = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); console.log("    son sayfa, toplam ve kargo: " + await z.js(`location.pathname+" · "+((document.body.innerText||"").split("\\n").map(t=>t.trim()).filter(t=>/kargo|teslimat|toplam|ücretsiz|standart|ekspres|\\d TL|₺/i.test(t)&&t.length<120).slice(0,40).join(" | "))`)); z.kapat(); } catch (e) { console.log("    son sayfa okunamadı: " + e.message); }
    const son = [...tum.matchAll(/([\d.]+) BITTI ?(\w*)/g)].pop() || [], durum = (tum.match(/durum: .*/g) || []).pop() || "";
    const adim = tum.split("\n").filter(x => /adim: (urun|servis|veri|magaza|tekrar|beden|secilen|misafir|takip|sayfa|ilerlenemedi|dolduruldu|adres|kaydet|sepette|tek secenek|olcu|sonuc|eklenemedi|adet|sepet|durdu|kart|kod|hata|odemeye|telefon|yonlendirilen)|durum:|eklendi:|sepet: |BITTI/.test(x)); console.log(adim.map(x => "    " + x.slice(0, 260)).join("\n"));
    urun.forEach((x, i) => ok(m + ": #" + i + " sepette, bedeni doğru (" + (x.sz || "bedensiz") + ")", (new RegExp("(sepette beden dogrulandi #" + i + "(\\D|$)|sonuc #" + i + ": ok(?!\\?))").test(tum) || [...tum.matchAll(/sepet: (\{.*\})/g)].some(k => { try { const y = JSON.parse(k[1]).items[i]; return y && y.ok && y.u && y.sz === x.sz; } catch (e) { return false; } })) && !new RegExp("(yanlis beden|eklenemedi|sepette beden okunamadi) #" + i + "(\\D|$)").test(tum.split("bir kez yeniden eklenecek").pop())));
    try { const p = await uyg(); if (p) { console.log("    girişten önce Dipbu sepeti: " + String(await p.js('window.__once||""')).replace(/\s+/g, " ").slice(0, 1200)); console.log("    Dipbu sepet ekranı: " + String(await p.js('(document.getElementById("app")||{}).innerText||""')).replace(/\s+/g, " ").slice(0, 1200)); p.kapat(); } } catch (e) { console.log("    Dipbu ekranı okunamadı: " + e.message); }
    // Kart ekranına varmadıysa mağaza sayfasının o anki hâli saklanır (betiksiz, gizli alansız): sürücünün neyi okuyamadığı buradan bulunur
    if (son[2] !== "pay") try { const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); const ag = await y.js(`performance.getEntriesByType("resource").filter(e=>/fetch|xmlhttprequest/.test(e.initiatorType)&&(e.responseStatus>=400||!e.responseStatus||new URL(e.name).host.endsWith(location.host.replace(/^www\\./,"")))).slice(-40).map(e=>e.responseStatus+" "+Math.round(e.duration)+" ms "+e.name.split("?")[0].slice(0,110)).join("\\n")`); fs.writeFileSync(path.join(OUT, TUR + m + ".ag.log"), ag); const h = await y.js(`(()=>{const d=document.body.cloneNode(true);d.querySelectorAll("script,style,svg,noscript,input[type=hidden]").forEach(e=>e.remove());return location.host+location.pathname+"\\n"+document.title+"\\n"+d.innerHTML.replace(/\\s+/g," ").slice(0,400000)})()`); y.kapat(); fs.writeFileSync(path.join(OUT, TUR + m + ".html.log"), h); } catch (e) { console.log("    sayfa okunamadı: " + e.message); }
    ok(m + ": akış", son[2] === "pay" || kutuda || son[2] === "cart" && /^(kutahyaporselen)$/.test(m), (son[1] || "?") + " sn · " + (son[2] || "bitmedi") + " · " + durum);
    if (son[2]) {   // kod almak için başka uygulamaya geçip simgeden dönen kullanıcı mağaza sayfasını yerinde bulmalı
      tus("KEYCODE_HOME"); await bekle(1500); baslat(); await bekle(2000); foto(m + "-4-donus");
      const pid = adbS("shell", "pidof", PK).trim(); adbS("forward", "tcp:9333", "localabstract:webview_devtools_remote_" + pid);
      const l = await (await fetch("http://127.0.0.1:9333/json")).json(); ok(m + ": başka uygulamadan dönünce mağaza sayfası durur", l.some(x => /^https:/.test(x.url) && !/localhost/.test(x.url)), l.map(x => x.url.slice(0, 80)).join(" "));
    }
    // Kart ekranından geri: mağazanın önceki sayfası görünür, üstteki "Ödemeye hazır" kalkar, pencere kapanmaz
    if (son[2] === "pay" && m === (process.argv[3] || "") && !process.env.ONAY) {
      const goz = () => { return (ekranXml().match(/text="[^"]+"/g) || []).slice(0, 6).join(" "); }, adr = async () => { const pid = adbS("shell", "pidof", PK).trim(); adbS("forward", "tcp:9333", "localabstract:webview_devtools_remote_" + pid); const x = (await (await fetch("http://127.0.0.1:9333/json")).json()).find(x => /^https:/.test(x.url) && !/localhost/.test(x.url) && x.type === "page"); return x ? x.url.slice(0, 90) : ""; };
      // Kart ekranında internet kesilip sayfa yenilenirse açıklama çıkar, "Yeniden dene" kart ekranını geri getirir (yalnız ilk mağazada)
      if (m === (process.argv[3] || "")) {
        const ucak = a => adbS("shell", "cmd", "connectivity", "airplane-mode", a); ucak("enable"); await bekle(3000); try { const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); y.js("setTimeout(()=>location.reload(),100);0").catch(() => {}); await bekle(500); y.kapat(); } catch (e) {} await bekle(9000);
        const h0 = goz(); foto(m + "-4b-kesik"); ucak("disable"); await bekle(10000); ekrandaDokun("Yeniden dene"); await bekle(15000); foto(m + "-4c-geldi"); const h1 = goz(); ok(m + ": kart ekranında internet kesilince açıklar, Yeniden dene geri getirir", (/Yeniden dene/.test(h0) || /acilmayan sayfa/.test(tum)) && !/Yeniden dene/.test(h1) && /https:/.test(await adr()), h0.slice(0, 160) + " → " + h1.slice(0, 160) + " · " + await adr());
      }
      const a0 = await adr(), g0 = goz(); tus("KEYCODE_BACK"); await bekle(7000); const a1 = await adr(), g1 = goz(); foto(m + "-5-geri");
      ok(m + ": kart ekranından geri düzgün", !a1 || a1 === a0 || !/Ödemeye hazır/.test(g1), a0 + " → " + (a1 || "pencere kapandı") + " · " + g0.slice(0, 90) + " → " + g1.slice(0, 90));
    }
    // Eklenemeyen ürünün sayfası bir kez açılıp beden bölümü olduğu gibi saklanır: sürücünün bedeni neden bulamadığı buradan okunur
    for (const no of [...new Set([...[...tum.matchAll(/(?:eklenemedi|yanlis beden|sepette beden okunamadi) #(\d+)/g)].map(x => +x[1]), ...[...tum.matchAll(/sepet: (\{.*\})/g)].flatMap(k => { try { return JSON.parse(k[1]).items.map((y, i) => y.err ? i : -1).filter(i => i >= 0); } catch (e) { return []; } })])]) try {
      const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); await y.js(`void setTimeout(()=>{location.href=${JSON.stringify(urun[no].u)}},50)`).catch(() => {}); y.kapat(); await bekle(14000); const z = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url));
      const h = await z.js(`(()=>{const T=e=>(e.innerText||e.value||"").replace(/\\s+/g," ").trim(),l=[...document.querySelectorAll("select,button,a,label,li,span,div,input")].filter(e=>e.tagName==="SELECT"||(!e.closest("header,footer,nav")&&/^(\\d{2}([-\\/ x]\\d{2})?|XXS|XS|S|M|L|XL|XXL|\\d?XL|STD|TEK ?EBAT)$/i.test(T(e)))),K=new Set();l.forEach(e=>{let k=e;for(let i=0;i<4&&k.parentElement&&k.parentElement.outerHTML.length<9000;i++)k=k.parentElement;K.add(k)});const ic=[...K].filter(k=>![...K].some(o=>o!==k&&o.contains(k)));return location.pathname+" · "+document.title+"\\n"+ic.slice(0,6).map(k=>{const c=k.cloneNode(true);c.querySelectorAll("svg,script,style,img").forEach(e=>e.remove());return c.outerHTML.replace(/\\s+/g," ").slice(0,9000)}).join("\\n----\\n")})()`);
      console.log("    sayfa yazısı #" + no + ": " + await z.js(`((document.body.innerText||"").replace(/\\s+/g," ").match(/.{0,120}\\b(beden|size)\\b.{0,260}/gi)||[]).slice(0,3).join(" ¦ ")+" ‖ "+[...document.querySelectorAll("[class*=size i],[class*=beden i],[class*=variant i],[data-size]")].filter(e=>!e.closest("[class*=ins-]")&&e.children.length<2).map(e=>e.tagName+"."+String(e.className).slice(0,60)+"="+(e.textContent||"").trim().slice(0,20)).slice(0,30).join(" ; ")`)); if (/^(gap|koton|ms|sportive)$/.test(m)) console.log("    seçenekler #" + no + ": " + await z.js(`(async()=>{const o=[];for(const P of ["","/api/client"]){try{const r=await fetch(P+${JSON.stringify(new URL(urun[no].u).pathname)}+"?format=json",{headers:{Accept:"application/json","X-Requested-With":"XMLHttpRequest"}});const t=await r.text();let j=null;try{j=JSON.parse(t)}catch(e){}o.push(P+" "+r.status+" "+(j?JSON.stringify((j.variants||[]).map(v=>v.attribute_key+": "+v.options.map(q=>q.label+(q.is_selectable===false?"(yok)":"")+(q.product&&q.product.in_stock===false?"(stoksuz)":"")).join(", ")))+" stok "+(j.product||{}).in_stock:"json değil"))}catch(e){o.push(P+" "+e)}}return o.join(" || ")})()`)); fs.writeFileSync(path.join(OUT, TUR + m + "-urun" + no + ".html.log"), h); foto(m + "-7-urun" + no); console.log("    beden bölümü #" + no + ": " + h.slice(0, 400)); z.kapat();
    } catch (e) { console.log("    beden bölümü okunamadı: " + e.message); }
    try { await sepetOku(m, urun, tum); } catch (e) { ok(m + ": mağazanın sepeti okundu", false, e.message); }
    // Dipbu listesinde olmayan tek ürünün mağaza sepetindeki tutarı (urun="ek>adres"): sayfada "Sepete ekle"ye kullanıcı gibi basılır, sepet okunur; ödemeye geçilmez
    for (const u of (process.env.URUN || "").split(";;").filter(x => x.startsWith("ek>")).map(x => x.slice(3).split("|")[0])) try {
      const y = await Sayfa.bagla(x => /^https:/.test(x.url) && !/localhost/.test(x.url)); await y.js(`void setTimeout(()=>{location.href=${JSON.stringify(u)}},50)`).catch(() => {}); await bekle(15000);
      const no = ((process.env.URUN || "").match(/ek>[^|;]*\|([^;|]+)/) || [])[1]; if (no) { let g = ""; for (let i = 0; i < 8 && !g; i++) { g = await y.js(`(()=>{const a=[...document.querySelectorAll("a[href]")].find(a=>a.href.split("?")[0].endsWith(${JSON.stringify(no)}));if(a)return a.href;scrollBy(0,2500);return ""})()`); await bekle(2500); } console.log("    ek ürün adresi: " + (g || "bulunamadı")); if (g) { await y.js(`void setTimeout(()=>{location.href=${JSON.stringify(g)}},50)`).catch(() => {}); await bekle(15000); } }
      const tl = () => y.js(`(()=>{const l=(document.body.innerText||"").split("\\n").map(t=>t.trim()).filter(Boolean);return location.href+" · "+l.filter((t,i)=>{const f=x=>/\\d ?TL|₺|sepette|az öde|indirim|kazanç|%\\d/i.test(x||"")&&x.length<140;return f(t)||(f(l[i+1])&&t.length<90)}).slice(0,45).join(" | ")})()`); console.log("    ek ürün sayfası: " + await tl()); foto("ek-1-urun");
      const d = JSON.parse(await y.js(`(()=>{const e=[...document.querySelectorAll("button,a,input[type=button],input[type=submit]")].filter(e=>/^sepete ekle$/i.test((e.innerText||e.value||"").trim())&&e.getClientRects().length).sort((a,b)=>b.getBoundingClientRect().width-a.getBoundingClientRect().width)[0];if(!e)return "{}";e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2,t:e.innerText})})()`));
      if (d.t) { await bekle(800); for (const type of ["mousePressed", "mouseReleased"]) await y.gonder("Input.dispatchMouseEvent", { type, x: d.x, y: d.y, button: "left", clickCount: 1 }); } await bekle(6000); console.log("    ek ürün eklendikten sonra (" + JSON.stringify(d) + "): " + await tl()); foto("ek-2-eklendi");
      await y.js(`void setTimeout(()=>{location.href=location.origin+"/sepetim"},50)`).catch(() => {}); await bekle(15000); console.log("    ek sepet: " + await tl()); console.log("    ek sepet satırları: " + await y.js(SATIR)); foto("ek-3-sepet"); y.kapat();
    } catch (e) { console.log("    ek ürün okunamadı: " + e.message); }
    try { await siparisSoru(m, son[2], urun, () => tum); } catch (e) { ok(m + ": sipariş sorusu", false, e.message); }
    ok(m + ": çökme yok", !/FATAL EXCEPTION[^\n]*\n[^\n]*Process: app\.dipbu/.test(tum));   // ekran okuma aracının kendi çökmesi sayılmaz
  } finally { lc.kill(); gun.end(); }
}

async function parmak(p, sec) { adbS("shell", "uiautomator", "dump", "/sdcard/u.xml"); const ust = +((adbS("shell", "cat", "/sdcard/u.xml").match(/class="android\.webkit\.WebView"[^>]*bounds="\[\d+,(\d+)\]/) || [0, 0])[1]); const [x, y] = await p.js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sec)})].find(e=>e.getClientRects().length);e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return [(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]})()`); adb("shell", "input", "tap", String(x | 0), String((y + ust) | 0)); await bekle(1500); }
/* Güncelleme: eski paket (ESKI) gerçek hâliyle kurulur; sepet, favori, adres ve açık hesap oluşturulur, üstüne yeni paket (YENI) kurulur, hepsi yerinde mi bakılır.
   Hesap uydurmadır, sunucunun yanıtı uygulamanın içinde verilir. Yeni paketin ilk açılışı uçak kipindedir: uydurma oturum gerçek sunucuya gitmez. */
async function guncelleme() {
  const J = JSON.stringify, ucak = a => adbS("shell", "cmd", "connectivity", "airplane-mode", a ? "enable" : "disable"), surum = () => (adbS("shell", "dumpsys", "package", PK).match(/versionCode=(\d+)/) || [])[1], KART = "#app .pcard";
  const yaz = (p, s = "#app") => p.js(`((document.querySelector(${J(s)})||{}).innerText||"").replace(/\\s+/g," ")`), git = async (p, h, ms = 1500) => { await p.js(`location.hash=${J(h)}`); await bekle(ms); }, kap = async p => { await p.js("[...document.querySelectorAll('#sheet [data-close-sheet],#consent button')].forEach(b=>b.click())"); await bekle(700); };
  const depo = p => p.js("JSON.stringify(Object.assign({},localStorage))").then(JSON.parse), dolu = p => kadar(() => p.js(`document.querySelectorAll(${J(KART)}).length`), 60000);
  const ANAHTAR = ["ir-cart", "ir-like", "ir-fav", "ir-addr", "ir-gender", "ir-kisiler", "ir-izin", "ir-consent"], sira = d => JSON.parse(d["ir-cart"] || "[]").map(c => c.u + "|" + (c.sz || "")), satir = p => p.js("[...document.querySelectorAll('.crow')].map(c=>c.querySelector('[data-cart-del]').dataset.cartDel+'|'+(c.querySelector('[data-cart-del]').dataset.sz||''))");
  console.log("Güncelleme"); adbS("uninstall", PK); adb("install", process.env.ESKI); const v0 = surum(); await durul(); baslat(); let p = await uyg(); await karsilama(p); await dolu(p); await kap(p);
  await p.gonder("Page.enable"); await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: SUNUCU }); await p.gonder("Page.reload"); await bekle(5000); await dolu(p); await kap(p);
  // Sepete dokunarak: üç ayrı mağazadan birer ürün, ilki favoriye de eklenir
  const adet = () => p.js("JSON.parse(localStorage.getItem('ir-cart')||'[]').length");
  for (const m of ["puma", "gap", "puma", "hotic"]) for (let sira = 0, once = await adet(); sira < 3 && await adet() === once; sira++) {   // ürün o an tükenmişse sıradaki denenir
    await git(p, "#/marka/" + m); await dolu(p); await bekle(1200); await p.js(`(()=>{const e=[...document.querySelectorAll("#app .pcard")].filter(e=>e.getClientRects().length)[${sira}];(e.matches("a")?e:e.querySelector("a")).setAttribute("data-gu","1")})()`); await dokun(p, "[data-gu]"); if (!await kadar(() => p.js("!!document.querySelector('[data-item-add]')"), 10000)) { console.log("    " + m + " ürünü açılmadı: " + await p.js("location.hash")); continue; } await bekle(1500);
    if (m === "puma" && !once) { await dokun(p, "#app [data-like]"); await bekle(1200); await kap(p); }
    if (await p.js("(()=>{const l=[...document.querySelectorAll('[data-item-sz]')].filter(e=>!e.disabled&&e.getClientRects().length);if(l.length<2)return false;l[l.length-1].setAttribute('data-gd','1');return true})()")) { await dokun(p, "[data-gd]"); await bekle(500); }
    await dokun(p, "[data-item-add]"); await bekle(1500); if (await adet() === once) console.log("    " + m + " ürünü sepete girmedi: " + (await yaz(p, "body")).slice(-400)); await kap(p);
  }
  const adr = { s: 2, l: [{ id: "a1", ad: "Deneme", soyad: "Test", eposta: "deneme@example.com", tel: "5321234567", il: "İstanbul", ilce: "Kadıköy", mahalle: "Caferağa Mah", adres: "Deneme Sokak No 1 Daire 1", pk: "34710", izin: 1 }], v: "a1", ep: ["deneme@example.com"], on: 0 };
  await p.js(`localStorage.setItem("ir-siparis",${J(J([{ id: "sdeneme1", s: "koton", no: "", t: Date.now() - 864e5, l: [{ u: "https://www.koton.com/deneme-sip/", sz: "M", n: "Deneme siparişi", img: "" }] }]))});localStorage.setItem("ir-addr",${J(J(adr))});localStorage.setItem("ir-uye",${J(J({ oturum: "deneme", ad: "Deneme", eposta: "deneme@example.com", saglayici: "google", taban: {}, at: 0 }))})`); await p.gonder("Page.reload"); await bekle(8000); await dolu(p); await kap(p);
  await git(p, "#/profil", 2500); const pr0 = await yaz(p); foto("08n-eski-profil"); const fav0 = await (async () => { await git(p, "#/favoriler", 2500); return yaz(p); })(); foto("08n-eski-favori"); ok("güncelleme hazırlığı: eski sürümde 1 favori var", /Ürünler 1/.test(fav0), fav0.slice(0, 120)); await git(p, "#/sepet", 3000); foto("08n-eski-sepet"); const d0 = await depo(p), sn = await p.js("JSON.stringify({veri:__sn.veri,surum:__sn.surum})"), s0 = sira(d0);
  ok("güncelleme: " + v0 + " sürümünde sepet dolu, hesap açık", s0.length === 4 && /Deneme/.test(pr0) && !!d0["ir-uye"], s0.length + " ürün · " + pr0.slice(0, 120)); console.log("    kayıtlar: " + Object.keys(d0).join(" "));
  // Üstüne kurulum: uygulama arka planda, sonra ağ kapalıyken ilk açılış
  tus("KEYCODE_HOME"); await bekle(5000); p.kapat(); ucak(true); await bekle(3000); const kur = adb("install", "-r", process.env.YENI), v1 = surum(); ok("güncelleme: " + v0 + " üstüne " + v1 + " kurulur", /Success/.test(kur) && +v1 > +v0, kur.trim().slice(-60));
  baslat(); p = await uyg(); await bekle(6000); const d1 = await depo(p); await kap(p); await git(p, "#/sepet", 2500); foto("08n-yeni-agsiz"); await git(p, "#/favoriler", 2500); const fav1 = await yaz(p); ok("güncelleme: ilk açılışta favori ürün durur", /Ürünler 1/.test(fav1), fav1.slice(0, 80) + " · kayıt " + (d1["ir-like"] || "").slice(0, 160)); 
  ok("güncelleme: sepet aynı ürün ve bedenlerle kalır", J(sira(d1)) === J(s0), sira(d1).join(" ")); const u0 = JSON.parse(d0["ir-uye"] || "{}"), u1 = JSON.parse(d1["ir-uye"] || "{}"); ok("güncelleme: hesap açık kalır", !!u1.oturum && u1.oturum === u0.oturum && u1.eposta === u0.eposta, "aynı oturum: " + (u1.oturum === u0.oturum));
  const fark = ANAHTAR.filter(k => d0[k] !== undefined && k !== "ir-cart" && d0[k] !== d1[k]); ok("güncelleme: favori, adres ve tercihler kalır", !fark.length && !!d1["ir-addr"] && !!(d1["ir-like"] || d1["ir-fav"]), "değişen: " + (fark.join(" ") || "yok") + " · silinen kayıt: " + (Object.keys(d0).filter(k => d1[k] === undefined).join(" ") || "yok"));
  // Ağ açılınca: ekranda da aynı sepet, aynı hesap
  await p.gonder("Page.enable"); await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: SUNUCU + `;(()=>{const v=${sn};__sn.veri=v.veri;__sn.surum=v.surum})()` }); await p.gonder("Page.reload"); await bekle(2000); ucak(false); await bekle(12000); await p.gonder("Page.reload").catch(() => {}); await bekle(8000); await git(p, "#/"); await dolu(p); await kap(p);
  await git(p, "#/sepet", 2500); await kadar(async () => !/Yükleniyor/.test(await yaz(p)), 25000); await bekle(1500); foto("08n-yeni-sepet"); const l = await satir(p), sy = await yaz(p); ok("güncelleme: sepet ekranında aynı ürünler, son eklenen üstte", J(l) === J([...new Set(s0.slice().reverse().map(x => x.split("/")[2]))].flatMap(h => s0.slice().reverse().filter(x => x.split("/")[2] === h))), l.join(" ")); ok("güncelleme: yeni sepet görünümü gelir", /Mağaza toplamı/.test(sy) && (+v1 < 285 || /Detay/.test(sy)), sy.slice(0, 200)); if (+v1 >= 285) { await dokun(p, "#app [data-odeme] summary"); await bekle(1200); const dt = await yaz(p, "#app [data-odeme]"); foto("08n-yeni-detay"); ok("güncelleme: Detay açılır", /Gizle/.test(dt) && /Ürünler/.test(dt), dt); }
  await git(p, "#/profil", 2500); const pr1 = await yaz(p); foto("08n-yeni-profil"); ok("güncelleme: profilde aynı hesap", /Deneme/.test(pr1) && !/Google ile (devam|giriş)/i.test(pr1), pr1.slice(0, 160)); await git(p, "#/favoriler", 2500); ok("güncelleme: favori ürün durur", /Ürünler 1/.test(await yaz(p)), (await yaz(p)).slice(0, 80));
  if (+v1 >= 290) {   // eski sürümde yalnız telefonda duran dolu sepet hesaba yazılır; çıkışta silinir, aynı hesapla geri gelir
    const hs = async () => JSON.parse(await p.js("JSON.stringify((__sn.veri||{}).sepet||[])")).map(c => c.u + "|" + (c.sz || "")); await kadar(async () => (await hs()).length === s0.length, 20000); ok("güncelleme: eski sürümdeki sepet hesaba aynı sırayla yazılır", J(await hs()) === J(s0), (await hs()).length + "/" + s0.length); const sipV = () => p.js("((__sn.veri||{}).siparis||[]).map(o=>o.id).join()"), sipY = await p.js("fetch('assets/app.js').then(r=>r.text()).then(t=>/siparis: \\{ tur:/.test(t))"); if (sipY) { await kadar(async () => await sipV() === "sdeneme1", 15000); ok("güncelleme: eski sürümdeki geçmiş sipariş durur ve hesaba yazılır", await sipV() === "sdeneme1" && /sdeneme1/.test((await depo(p))["ir-siparis"] || ""), await sipV()); }
    await git(p, "#/sepet", 2000); ok("güncelleme: sepette sipariş sorusu yok, sağ üstte düğme var", !/siparişini tamamladın mı|sipariş(in)?i verdim/i.test(await yaz(p)) && await p.js("!!document.querySelector('#app .appbar [data-sip-panel]')")); foto("08n-yeni-sepet-ust");
    const sn2 = await p.js("JSON.stringify({veri:__sn.veri,surum:__sn.surum})"), uye = await p.js("localStorage.getItem('ir-uye')"); await git(p, "#/profil", 1500); await dokun(p, "#app [data-uye-cikis]"); await bekle(4000); const cp = await yaz(p, "#sheet"); if (await p.js("!!document.querySelector('#sheet [data-uye-cikis]')")) { await dokun(p, "#sheet [data-uye-cikis]"); await bekle(2500); } await git(p, "#/sepet", 1500); foto("08n-yeni-cikis"); ok("güncelleme: çıkınca sepet boş, sepet için uyarı yok", !sira(await depo(p)).length && /Sepetin boş/.test(await yaz(p)) && !/sepet|sipariş|kaydedilemedi/i.test(cp), cp); if (sipY) ok("güncelleme: çıkınca geçmiş sipariş telefonda kalmaz", !/sdeneme1/.test((await depo(p))["ir-siparis"] || ""));
    await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: `;(()=>{const v=${sn2};if(window.__sn){__sn.veri=v.veri;__sn.surum=v.surum}})()` }); await p.js(`localStorage.setItem("ir-uye",${J(J({ oturum: "deneme", ad: "Deneme", eposta: "deneme@example.com", saglayici: "google", taban: {}, at: 0 }))})`); await p.js("location.hash='#/'"); await p.gonder("Page.reload"); await bekle(8000); await dolu(p); await kap(p); await git(p, "#/sepet", 3000); foto("08n-yeni-geri"); ok("güncelleme: aynı hesapla girince sepet aynı ürün, beden ve sırayla döner", J(sira(await depo(p))) === J(s0), sira(await depo(p)).join(" ")); if (sipY) ok("güncelleme: geçmiş sipariş de geri gelir", /sdeneme1/.test((await depo(p))["ir-siparis"] || ""));
  }
  if (+v1 >= 289) {
    ok("güncelleme: siteden güncelleme bölümü pakette", await p.js("window.DIPBU_KABUK===1&&window.DIPBU_PAKET_V===" + v1), await p.js("window.DIPBU_KABUK+' '+window.DIPBU_PAKET_V")); console.log("    kod kaydı: " + Object.entries(await depo(p)).filter(([k]) => /uyg|kod/i.test(k)).map(([k, v]) => k + "=" + v.slice(0, 160)).join(" · "));
    // Satın alma ekranı: bu makinede Play hesabı yok, gerçek satın alma olamaz; ekran açılır, paketler durur, dokununca neden yazar, takılmaz
    const pen = () => yaz(p, "#sheet"); await git(p, "#/profil", 2000); await dokun(p, "#app [data-jeton]"); await kadar(() => p.js("!!document.querySelector('#sheet .jt-s')"), 10000); await bekle(4000); foto("08n-yeni-satin"); const st = await pen();
    ok("güncelleme: satın alma ekranı açılır, paketler durur", /1 jeton = 1/.test(st) && /Ek jeton al/.test(st) && /20 jeton/.test(st) && /40 jeton/.test(st) && /60 jeton/.test(st), st.slice(0, 500)); await kap(p);
    // AI: uydurma hesap kapatılır, sohbet gerçek sunucuyla; klavye açıkken gerçek parmakla gönderilir
    await p.js("localStorage.removeItem('ir-uye')"); await p.gonder("Page.reload"); await bekle(8000); await dolu(p); await kap(p); const kutu = "[data-aiform] textarea,[data-aiform] input";
    for (const m of ["Kadın için siyah bot arıyorum, 3000 TL altı", "Erkek için lacivert gömlek"]) { await git(p, "#/ai", 2500); await dokun(p, "[data-aiyeni]"); await bekle(1500); await parmak(p, kutu); await bekle(1500); await p.gonder("Input.insertText", { text: m }); await bekle(600); const kl = /mInputShown=true/.test(adbS("shell", "dumpsys", "input_method")); await parmak(p, "[data-aiform] [type=submit]"); await bekle(1500); const git2 = await p.js(`![...document.querySelectorAll(${J(kutu)})].some(e=>e.value)`), ur = await kadar(() => p.js("[...document.querySelectorAll('#app [data-pu]')].filter(e=>e.getClientRects().length).length>1"), 60000); foto("08n-yeni-ai"); ok("güncelleme: AI gönder parmakla gider, ürün gelir", kl && git2 && ur, "klavye " + kl + " · gitti " + git2 + " · ürün " + !!ur + " · " + (await yaz(p)).slice(0, 160)); tus("KEYCODE_BACK"); await bekle(800); }
  }
  p.kapat();
}

if (process.env.YALNIZ_MAGAZA === "guncelleme") try { await guncelleme(); } catch (e) { ok("güncelleme: beklenmeyen hata", false, e.stack); try { foto("hata"); } catch (x) {} neden(); }
try { if (!process.env.YALNIZ_MAGAZA || process.env.YALNIZ_MAGAZA === "uygulama") await uygulama(); } catch (e) { ok("beklenmeyen hata", false, e.stack); try { foto("hata"); } catch (x) {} neden(); }
try { if (!/^(1|uygulama|guncelleme)$/.test(process.env.YALNIZ_MAGAZA || "")) await gez();   // "ekran": yalnız gezinti, "uygulama": gezintisiz
 } catch (e) { ok("gezinti: beklenmeyen hata", false, e.stack); try { foto("g-hata"); } catch (x) {} neden(); }
for (const m of MAGAZA) try { await magaza(m); } catch (e) { ok(m + ": beklenmeyen hata", false, e.stack); try { foto(m + "-hata"); } catch (x) {} }
const kayitlar = adbS("logcat", "-d", "-v", "time", "*:E"); fs.writeFileSync(path.join(OUT, "logcat-hatalar.txt"), kayitlar.split("\n").slice(-400).join("\n"));
ok("uygulama hiç çökmedi", !new RegExp("FATAL EXCEPTION[\\s\\S]{0,200}" + PK.replace(".", "\\.")).test(kayitlar));
fs.writeFileSync(path.join(OUT, "sonuc.json"), JSON.stringify(S, null, 1));
const kalan = S.filter(x => !x.gecti); console.log("\n" + (S.length - kalan.length) + "/" + S.length + " geçti"); process.exit(kalan.length ? 1 : 0);
