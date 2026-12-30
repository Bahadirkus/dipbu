/* Uygulamanın bütün ekranlarını kullanıcı gibi gezer (girişsiz): sekmeler, arama, süzgeç, sıralama, kategori, mağaza, marka, ürün, beden, sepet,
   favori ve bildirim izni, kombin, AI sohbet, fotoğraftan kombin, kaydırma, adres, kişi, ayarlar, internetsiz kullanım, kapatıp açma, silme.
   Kullanan: tools/android-deneme.mjs. Dokunuşlar gerçektir; sonuç ekranda yazandan okunur. Sipariş verilmez, e-posta ya da kod gönderilmez. */
// Odak kaybının nedeni: odak olayları, ekran boyu ve #app'i yeniden çizen çağrı
import { hesap } from "./android-hesap.mjs";
import { hesaplar, ikiParmak } from "./android-hesaplar.mjs";
import { uyelik } from "./android-uyelik.mjs";
const IZLE = `(()=>{if(window.__iz)return;const z=window.__iz=[],t=x=>z.length<40&&z.push(Math.round(performance.now())+" "+x);["focusin","focusout","mousedown","click","touchstart"].forEach(k=>document.addEventListener(k,e=>t(k+" "+e.target.tagName+"."+(e.target.id||e.target.className)),true));["resize","blur","focus"].forEach(k=>addEventListener(k,e=>e.target===window&&t(k+" "+innerWidth+"x"+innerHeight)));
  const d=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");Object.defineProperty(Element.prototype,"innerHTML",{...d,set(v){if(this.id==="app")t("çizim < "+new Error().stack.split("\\n").slice(2,7).map(x=>x.trim().split("/").pop()).join(" < "));d.set.call(this,v)}})})()`;
const para = s => { const m = String(s || "").match(/[\d.]+(?:,\d{1,2})? TL/g); return m ? m.map(x => parseFloat(x.replace(/\.|\s*TL/g, "").replace(",", "."))) : []; };

export async function gezinti({ p, ok, foto, tus, bekle, kadar, dokun, ekrandaDokun, onde, adbS, baslat, uyg, cevrim, PK, fotoKoy, fotoSec, parmak, ekranXml }) {
  console.log("Bütün ekranlar");
  const J = JSON.stringify, yaz = (s = "#app") => p.js(`((document.querySelector(${J(s)})||{}).innerText||"").replace(/\\s+/g," ")`), say = s => p.js(`[...document.querySelectorAll(${J(s)})].filter(e=>e.getClientRects().length).length`);
  const git = async (h, s) => { await p.js(`location.hash=${J(h)}`); await bekle(1200); return s ? kadar(() => say(s), 15000) : 1; };
  const kap = async () => { await p.js("[...document.querySelectorAll('#sheet [data-close-sheet],#consent button')].forEach(b=>b.click())"); await bekle(700); };
  // Yazısı uyan öğeye dokunur
  // (seçilen öğe dokunmadan önce yeniden çizildiyse baştan bulunur)
  const yaziyaDokun = async (sec, re, kez = 0) => { await p.js(`(()=>{document.querySelectorAll("[data-dnm]").forEach(e=>e.removeAttribute("data-dnm"));const e=[...document.querySelectorAll(${J(sec)})].find(e=>e.getClientRects().length&&new RegExp(${J(re)},"i").test(e.innerText||e.getAttribute("aria-label")||""));if(e)e.setAttribute("data-dnm","1")})()`); try { const r = await dokun(p, "[data-dnm]"); if (r || kez > 2) return r; } catch (e) { if (kez > 2 || /zaman/.test(e.message)) throw e; } await bekle(500); return yaziyaDokun(sec, re, kez + 1); };
  const KART = "#app .pcard", kartlar = () => p.js(`[...document.querySelectorAll("#app .pcard")].map(e=>e.innerText.replace(/\\s+/g," "))`), tas = () => p.js("document.documentElement.scrollWidth-innerWidth");
  const tasma = []; const ekran = async ad => { const t = await tas(); if (t > 1) tasma.push(ad + " +" + t); await foto("g-" + ad); };
  const bol = async (ad, f) => { if (process.env.BOLUM && !new RegExp(process.env.BOLUM, "i").test(ad)) return; try { await f(); } catch (e) { ok(ad + ": beklenmeyen hata", false, e.message); try { await foto("g-hata-" + ad.replace(/\W+/g, "-")); } catch (x) {} try { await kap(); } catch (x) {} } };
  const klavyeKapat = async () => { await p.js("document.activeElement&&document.activeElement.blur()"); await bekle(700); };
  const kucuk = x => String(x).toLocaleLowerCase("tr"), araYaz = async t => { await dokun(p, "#pq"); await p.js("document.getElementById('pq').select()"); await p.gonder("Input.insertText", { text: t }); };
  await kap();

  await bol("arama", async () => {
    await git("#/", KART); await araYaz("siyah elbise");
    const k = await kadar(async () => { const l = await kartlar(); return l.length > 3 && l.slice(0, 6).every(x => /siyah/.test(kucuk(x))) ? l : null; }, 15000); await ekran("01-arama");
    ok("arama: \"siyah elbise\" siyah elbise getirir", k && k.slice(0, 6).filter(x => /elb/.test(kucuk(x))).length >= 4, k ? k.length + " kart · " + k[0] : (await kartlar())[0]); await klavyeKapat();
    await git("#/", KART); await araYaz("qwxzqwxz"); await bekle(3500); const b = await yaz(); await ekran("02-arama-bos"); ok("arama: sonuç yoksa açıkça söyler", /qwxzqwxz. için ürün bulamadık/.test(b), b.slice(b.indexOf("qwxz") - 5, b.indexOf("qwxz") + 90)); await klavyeKapat(); await git("#/", KART);
  });
  await bol("süzgeç", async () => {
    await git("#/?k=all", KART); await git("#/", KART); await dokun(p, "[data-gtab=kadin]"); await bekle(1500); ok("Kadın sekmesi seçilir", /kadin/.test(await p.js("location.hash+(document.querySelector('[data-gtab=kadin]')||{}).className+(document.querySelector('[data-gtab=kadin]')||document.body).getAttribute('aria-current')")) && await say(KART) > 0);
    await dokun(p, "[data-fopen=m]"); await kadar(() => say("#sheet [data-f=m]")); await yaziyaDokun("#sheet [data-f=m]", "^Koton"); await bekle(900); await dokun(p, "#fs-apply,[data-fapply]"); await kap(); await bekle(2000);
    const k = await kartlar(); await ekran("03-marka-suzgeci"); ok("marka süzgeci: yalnız Koton kalır", k.length > 3 && k.every(x => /Koton/.test(x)), k.length + " kart");
    await dokun(p, "[data-fsrt]"); await kadar(() => say("#sheet [data-fsort=ucuz]")); await dokun(p, "[data-fsort=ucuz]"); await kap(); await bekle(3000);
    const f = (await kartlar()).slice(0, 12).map(x => Math.min(...para(x))); await ekran("04-ucuz"); ok("sıralama: en düşük fiyat önce", f.length > 5 && f.every((x, i) => !i || x >= f[i - 1]), f.join(" "));
    await dokun(p, "[data-fopen=b]"); await kadar(() => say("#sheet [data-f=b]")); await yaziyaDokun("#sheet [data-f=b]", "^XL$"); await bekle(900); await dokun(p, "#fs-apply,[data-fapply]"); await kap(); await bekle(2500); const n = await say(KART); ok("beden süzgeci uygulanır", n > 0, n + " kart");
    if (n) { await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-sz]"), 8000); const bd = await p.js("[...document.querySelectorAll('[data-item-sz]')].map(e=>e.innerText.trim())"); ok("beden süzgeci: açılan üründe XL var", bd.includes("XL"), bd.join(" ")); tus("KEYCODE_BACK"); await bekle(1000); }
  });
  await bol("kategori", async () => {
    await git("#/kategoriler"); await yaziyaDokun("#app a", "^ayakkab"); await kadar(() => say(KART), 15000); await bekle(1000); await ekran("05-kategori"); ok("kategori: ayakkabı ürünleri gelir", await say(KART) > 3, await p.js("location.hash"));
    await git("#/markalar"); await bekle(1200); await ekran("06-markalar"); const m = await yaz(); ok("markalar listesi gelir", /Koton/.test(m) && /ürün/.test(m));
    await git("#/magazalar"); await bekle(1200); await ekran("07-magazalar"); const g = await yaz(); ok("mağazalar listesi gelir", /\d+ mağaza/.test(g), g.slice(40, 110));
    await yaziyaDokun("#app a", "Puma"); const r = await kadar(() => say(KART), 15000); await bekle(1000); await ekran("08-magaza"); ok("mağaza sayfası: ürünler ve kampanya alanı", r > 0, (await yaz()).slice(0, 160));
    await git("#/ev", KART); await ekran("09-ev"); ok("Home bölümü ürün gösterir", await say(KART) > 0);
  });
  await bol("ürün ve sepet", async () => {
    // Birden çok bedenli ilk ürün
    await git("#/?k=kadin", KART); await bekle(1500); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-add]"), 8000); await bekle(1200); await ekran("10-urun");
    const ad = await p.js("(document.querySelector('#app h1')||{}).innerText||''"), bd = await p.js("[...document.querySelectorAll('[data-item-sz]')].map(e=>e.innerText.trim())"), fiy = para((await yaz()).slice(0, 700));
    if (bd.length) { await dokun(p, "[data-item-add]"); await bekle(900); ok("beden seçmeden sepete eklenmez", !/Sepette/.test(await yaz(".actionbar")), await yaz(".actionbar")); await kap(); await yaziyaDokun("[data-item-sz]", "^" + bd[bd.length - 1].replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "$"); }
    await dokun(p, "[data-item-add]"); await bekle(1200); ok("sepete eklenir", /Sepette/.test(await yaz(".actionbar")), await yaz(".actionbar"));
    await dokun(p, "#app [data-like]"); await bekle(1200); await ekran("11-favori-izin"); const z = await say("#sheet [data-push-ok]");
    if (z) { await dokun(p, "[data-push-ok]"); await bekle(2500); await foto("g-12-izin-penceresi"); const o = onde(); ok("favori: bildirim izni penceresi Android'den gelir", /permission/i.test(o), o); ekrandaDokun("Allow"); await bekle(1500); ok("izin verince uygulamaya döner", /app\.dipbu\/\.MainActivity/.test(onde()) && /POST_NOTIFICATIONS: granted=true/.test(adbS("shell", "dumpsys", "package", PK))); } else ok("favoriden sonra bildirim sorusu", false, await yaz("#sheet"));
    await kap(); await git("#/favoriler"); await bekle(900); await ekran("13-favoriler"); ok("ürün favorilerde", /Ürünler 1/.test(await yaz()) && await say(KART) === 1);
    await git("#/sepet"); await bekle(1500); await ekran("14-sepet"); const s = await yaz(), sf = para(s);
    ok("sepette aynı ürün, aynı beden", s.includes(ad.trim().slice(0, 25)) && (!bd.length || s.includes("Beden " + bd[bd.length - 1])), s.slice(0, 220)); ok("sepetteki fiyat ürün sayfasındakiyle aynı", sf.some(x => fiy.includes(x)), "ürün " + fiy.join("/") + " · sepet " + sf.join("/"));
    if (bd.length > 1 && await dokun(p, "[data-cart-beden]")) { await bekle(900); await foto("g-15-beden-degistir"); await yaziyaDokun("#sheet button", "^" + bd[0].replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + "$"); await bekle(1200); await kap(); ok("sepette beden değişir", (await yaz()).includes("Beden " + bd[0]), (await yaz()).slice(0, 160)); }
    await dokun(p, "[data-cart-auto]"); await bekle(1500); await foto("g-16-adressiz-odeme"); ok("adres yokken ödeme adresi sorar, mağaza açılmaz", /adres/i.test(await p.js("document.body.innerText")) && /app\.dipbu\/\.MainActivity/.test(onde()), (await yaz("#sheet")).slice(0, 120) || await p.js("location.hash")); await kap();
  });
  await bol("paylaşım", async () => { await git("#/favoriler"); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-share]"), 8000); await dokun(p, "[data-item-share]"); await bekle(2500); await foto("g-17-paylas"); const o = onde(); ok("paylaş: telefonun paylaşım penceresi açılır", /Chooser|Resolver|intentresolver/i.test(o), o); for (let i = 0; i < 3 && !/app\.dipbu\/\.MainActivity/.test(onde()); i++) { tus("KEYCODE_BACK"); await bekle(1000); } });
  await bol("kapatıp açma", async () => {
    adbS("shell", "am", "force-stop", PK); p.kapat(); baslat(); p = await uyg(); await kadar(() => say(KART), 40000); await kap(); await git("#/sepet"); await bekle(1500); const s = await yaz(); await git("#/favoriler"); await bekle(800); ok("kapatıp açınca sepet ve favori durur", /Beden|Ödemeye geç|Sepete git/.test(s) && /Ürünler 1/.test(await yaz()), s.slice(0, 100));
    await git("#/sepet"); await dokun(p, "[data-cart-del]"); await bekle(1200); await kap(); ok("sepetten çıkarılır", /boş/i.test(await yaz()), (await yaz()).slice(0, 80));
  });
  await bol("kombin", async () => {
    await git("#/", KART); await dokun(p, "[data-gkac]"); await bekle(3000); await ekran("18-gunun-kombini"); const k = await yaz(), f = para(k), n = await say("#app [data-pu]"); ok("günün kombini açılır", n >= 2, k.slice(0, 180));
    await dokun(p, "[data-gkkaydet]"); await bekle(1000); await kap(); ok("kombin kaydedilir", /Kaydedildi/.test(await yaz()));
    await dokun(p, "[data-gkduzenle]"); await bekle(3500); await ekran("19-kombin-duzenle"); ok("kombin Dipbu AI'da açılır", await say("[data-ksdeg]") >= 2, (await yaz()).slice(0, 160));
    const once = await p.js("[...document.querySelectorAll('#app [data-pu]')].map(e=>e.dataset.pu).join()"); await dokun(p, "[data-ksdeg]"); await bekle(3500); await foto("g-20-parca-degistir"); ok("kombinde parça değişir ya da seçenek sunar", await say("#sheet") > 0 || await p.js("[...document.querySelectorAll('#app [data-pu]')].map(e=>e.dataset.pu).join()") !== once); await kap();
  });
  await bol("AI sohbet", async () => {
    await git("#/ai"); await dokun(p, "[data-aiyeni]"); await kadar(async () => !await say("[data-aiyeni]"), 10000); await bekle(1000); await p.js(IZLE); const kutu = "[data-aiform] textarea,[data-aiform] input", gonder = "[data-aiform] [type=submit]"; await dokun(p, kutu); await bekle(1500); const odak = () => p.js("document.activeElement.tagName+'.'+(document.activeElement.id||document.activeElement.className)"); console.log("    odak: " + await odak()); if (!/aiq/.test(await odak()) && parmak) { await parmak(p, kutu); console.log("    parmakla odak: " + await odak()); } ok("AI yazı kutusu dokununca açılır", /aiq/.test(await odak())); await p.gonder("Input.insertText", { text: "Kadın için siyah bot arıyorum, 3000 TL altı" }); await bekle(500); console.log("    olaylar: " + await p.js("(window.__iz||[]).join('\\n      ')")); console.log("    yazılan: " + await p.js(`[...document.querySelectorAll(${J(kutu)})].map(e=>e.value+(e===document.activeElement?" (odakta)":"")).join(" | ")`)); await foto("g-21a-ai-yazarken"); await p.js("window.__iz=[]"); await dokun(p, gonder);
    const olay = await p.js("(window.__iz||[]).join(' | ')"); console.log("    gönder dokunuşu: " + (olay || "sayfaya hiç ulaşmadı")); if (!/mousedown|touchstart|click/.test(olay) && parmak) await parmak(p, gonder);   // klavye açıkken araç dokunuşu sayfaya hiç ulaşmayabiliyor (Android 16): o zaman gerçek parmakla
    const r = await kadar(async () => (await say("#app [data-pu]")) > 1, 60000, 1000); await bekle(1500); await ekran("21-ai-cevap"); const c = await yaz(); ok("AI sohbet: ürünlerle cevap verir", r, c.slice(0, 240));
    const f = await p.js(`[...document.querySelectorAll("#app [data-pu]")].map(e=>e.innerText.replace(/\\s+/g," "))`); const gec = f.map(x => Math.min(...para(x))).filter(x => isFinite(x)); ok("AI sohbet: bütçe tutar", gec.length && gec.every(x => x <= 3000), gec.join(" ")); await klavyeKapat();
  });
  // Gönder düğmesi klavye açıkken gerçek parmakla (adb input tap) üst üste çalışır
  if (parmak) await bol("AI gönder", async () => {
    for (const [i, m] of ["Kadın için siyah bot arıyorum, 3000 TL altı", "Erkek için lacivert gömlek", "Kadın beyaz spor ayakkabı"].entries()) {
      const kutu = "[data-aiform] textarea,[data-aiform] input"; await git("#/ai"); await dokun(p, "[data-aiyeni]"); await kadar(async () => !await say("[data-aiyeni]"), 10000); await bekle(1000); await p.js(IZLE); await parmak(p, kutu); await bekle(1800); await p.gonder("Input.insertText", { text: m }); await bekle(600);
      const klavye = /mInputShown=true/.test(adbS("shell", "dumpsys", "input_method")); await p.js("window.__iz=[]"); await parmak(p, "[data-aiform] [type=submit]"); await bekle(1500); const olay = await p.js("(window.__iz||[]).join(' | ')");
      const gitti = await p.js(`![...document.querySelectorAll(${J(kutu)})].some(e=>e.value)`), r = await kadar(async () => (await say("#app [data-pu]")) > 1, 60000, 1000); if (i === 1) await foto("g-21b-ai-parmak");
      ok("AI gönder " + (i + 1) + ": klavye açıkken parmakla gider, ürün gelir", klavye && gitti && r, "klavye " + klavye + " · gitti " + gitti + " · ürün " + !!r + " · " + olay.slice(0, 200)); await klavyeKapat();
    }
  });
  const FOTO_IZ = `(()=>{if(window.__fl)return;window.__fl=[];const o=URL.createObjectURL;URL.createObjectURL=function(f){if(f instanceof File){const t=Date.now(),m=f.name+" "+f.size+" "+f.lastModified;f.slice().arrayBuffer().then(b=>__fl.push(m+" okundu "+b.byteLength+" "+(Date.now()-t)+" ms"),e=>__fl.push(m+" HATA "+e.name+": "+e.message+" "+(Date.now()-t)+" ms"))}return o.call(URL,f)}})()`;
  const fotoIz = async () => { console.log("    fotoğraf okuma: " + await p.js("(window.__fl||[]).splice(0).join(' | ')")); };
  const fotoGunluk = () => console.log(adbS("logcat", "-d", "-v", "time", "-t", "1500").split("\n").filter(x => /chromium|photopicker|PickerDb|MediaProvider|content uri|FileNotFound|SecurityException|app\.dipbu/i.test(x)).slice(-60).map(x => "      " + x.slice(0, 260)).join("\n"));
  if (fotoSec) await bol("fotoğraftan kombin", async () => {
    await p.js(FOTO_IZ); await git("#/kombin"); await dokun(p, "#app [data-foto]"); await bekle(1800); ekrandaDokun("Fotoğraflardan seç"); await bekle(3500); await foto("g-22-galeri"); const s = fotoSec(); await bekle(2500); await fotoIz(); if (s && !await say("#sheet [data-foto-izin]")) fotoGunluk();
    if (s) { ok("fotoğraf yapay zekâya gitmeden izin sorulur", await say("#sheet [data-foto-izin]") > 0); await foto("g-22b-foto-izni"); await dokun(p, "#sheet [data-foto-izin]"); await bekle(1500); }
    const bak = () => kadar(async () => (await say("#app [data-pu]")) > 1 || /çözümlenemedi/.test(await yaz()), 90000, 1000); let t0 = Date.now(); if (s) await bak(); if (s && /çözümlenemedi/.test(await yaz())) { console.log("    çözümleme yetişmedi, kullanıcı gibi yeniden denenir"); await yaziyaDokun("#app button", "^Yeniden dene"); t0 = Date.now(); await bak(); } console.log("    fotoğraf çözümleme: " + Math.round((Date.now() - t0) / 1000) + " sn"); const r = s && (await say("#app [data-pu]")) > 1; await bekle(2000); await ekran("23-fotograftan"); ok("fotoğraftan kombin: galeriden seçilen fotoğraf parçalara ayrılır, ürün bulunur", r, (await yaz()).slice(0, 240));
  });
  // Her seferinde yeni bir fotoğraf seçilir: Android galerisi ilk verişte değişiklik saatini oynatıyor, dosya okunamıyordu
  if (fotoSec) await bol("fotoğraf tekrar", async () => {
    await p.js(FOTO_IZ); let n = 0; const N = 8; for (let i = 0; i < N; i++) { await fotoKoy(i); await p.js("localStorage.removeItem('ir-foto-izin')"); await git("#/"); await git("#/kombin"); await dokun(p, "#app [data-foto]"); await bekle(1800); ekrandaDokun("Fotoğraflardan seç"); await bekle(3500); if (!fotoSec()) continue; const v = await kadar(() => say("#sheet [data-foto-izin]"), 8000); if (v) n++; console.log("    seçim " + (i + 1) + ": " + (v ? "açıldı" : "AÇILMADI")); await fotoIz(); if (!v) fotoGunluk(); await kap(); }
    ok(N + " yeni fotoğraf seçilir, hepsi açılır", n === N, n + "/" + N);
    // Seçilen fotoğrafın geçici kopyası kalmaz: uygulama hemen kapatılırsa açılışta, açık kalırsa 2 dakikada silinir
    const kalan = () => adbS("shell", "run-as", PK, "ls", "cache/secilen").split("\n").filter(x => /JPEG_/.test(x)).length;
    const k0 = kalan(); adbS("shell", "am", "force-stop", PK); const k1 = kalan(); p.kapat(); baslat(); p = await uyg(); await kadar(() => say(KART), 40000); const k2 = kalan();
    ok("seçilen fotoğrafın kopyası: uygulama kapatılınca açılışta silinir", k0 > 0 && k1 > 0 && k2 === 0, k0 + " → kapatıldı " + k1 + " → açıldı " + k2);
    await fotoKoy(N); await git("#/kombin"); await dokun(p, "#app [data-foto]"); await bekle(1800); ekrandaDokun("Fotoğraflardan seç"); await bekle(3500); fotoSec(); await bekle(3000); const k3 = kalan(); await bekle(122000); const k4 = kalan();
    ok("seçilen fotoğrafın kopyası: 2 dakikada silinir", k3 === 1 && k4 === 0, k3 + " → " + k4); await kap();
  });
  await bol("keşfet", async () => {
    await git("#/kaydir"); await kadar(() => say("[data-deck=like]"), 15000); await bekle(1000); await ekran("24-kesfet"); const a = await yaz(); await dokun(p, "[data-deck=pass]"); await bekle(1200); const b = await yaz(); await dokun(p, "[data-deck=like]"); await bekle(1500); await kap(); ok("sırayla keşfet: geç ve beğen çalışır", a !== b && (await git("#/favoriler"), await bekle(800), /Ürünler 2/.test(await yaz())), (await yaz()).slice(0, 60));
  });
  await bol("adres", async () => {
    await git("#/adres/yeni", "[data-addr-save]"); await dokun(p, "[data-addr-save]"); await bekle(1200); await ekran("25-adres-bos"); ok("adres: boş form kaydedilmez, eksik söylenir", /adres\/yeni/.test(await p.js("location.hash")) && /doldur|yaz|gir|seç|eksik|zorunlu/i.test(await p.js("[...document.querySelectorAll('.err,.hata,[role=alert],.toast,#toast')].map(e=>e.innerText).join(' ')+' '+(document.activeElement||{}).name")), await p.js("[...document.querySelectorAll('.err,.hata,[role=alert],.toast,#toast')].map(e=>e.innerText).join(' ').slice(0,200)"));
    const sec = (ad, v) => p.js(`(()=>{const s=document.querySelector("#addr-form [name=${ad}]"),o=[...s.options].find(o=>o.text.trim()===${J(v)});if(!o)return false;s.value=o.value;s.dispatchEvent(new Event("change",{bubbles:true}));return true})()`);
    const il = await sec("il", "İzmir"), ilce = await kadar(() => sec("ilce", "Bornova"), 6000), mah = await kadar(() => p.js("document.querySelector('#addr-form [name=mahalle]').options.length>5"), 8000); ok("adres: il, ilçe, mahalle sırayla dolar", il && ilce && mah); await ekran("26-adres");
    await dokun(p, "#addr-form [name=tel]"); await p.gonder("Input.insertText", { text: "05321234567" }); const t = await p.js("document.querySelector('#addr-form [name=tel]').value"); ok("adres: telefon düzenlenir", /532/.test(t), t); await klavyeKapat(); await git("#/profil"); await kap();
  });
  // Onaysız e-postayla ödemeye geçilmez. Gerçek kod gönderilmesin diye kod isteği uygulamanın içinde "gönderilemiyor" ile yanıtlanır
  await bol("e-posta onayı", async () => {
    await p.js(`(()=>{if(window.__fo)return;const f=window.__fo=window.fetch;window.fetch=(u,o)=>/\\/eposta\\//.test(String(u&&u.url||u))?Promise.resolve(new Response('{"kapali":true}',{status:503,headers:{"content-type":"application/json"}})):f.call(window,u,o)})()`);
    const kutu = async (ad, v) => { await dokun(p, `#addr-form [name=${ad}]`); await p.js(`document.querySelector("#addr-form [name=${ad}]").select()`); await p.gonder("Input.insertText", { text: v }); await bekle(300); };
    const sec = (ad, v) => p.js(`(()=>{const s=document.querySelector("#addr-form [name=${ad}]"),o=v=>[...s.options].find(o=>v?o.text.trim()===v:o.value);const x=o(${J(v)});if(!x)return false;s.value=x.value;s.dispatchEvent(new Event("change",{bubbles:true}));return true})()`);
    await git("#/adres/yeni", "[data-addr-save]"); await kutu("ad", "Deneme"); await kutu("soyad", "Test"); await kutu("tel", "5321234567"); await kutu("eposta", "deneme@example.com");
    const d = await yaz("#ep-durum"); await ekran("26b-eposta"); ok("adres: e-posta kutusunun altında kod isteneceği yazar", /Kaydedince doğrulama kodu göndeririz/.test(d), d);
    await sec("il", "İzmir"); await kadar(() => sec("ilce", "Bornova"), 6000); await kadar(() => p.js("document.querySelector('#addr-form [name=mahalle]').options.length>5"), 8000); await p.js("(()=>{const s=document.querySelector('#addr-form [name=mahalle]');s.selectedIndex=3;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await kutu("adres", "Deneme Caddesi No 12 Daire 3"); await klavyeKapat(); await dokun(p, "#addr-form [name=izin]"); await bekle(400); await dokun(p, "#addr-form [name=onay]"); await bekle(400); await dokun(p, "[data-addr-save]"); await kadar(() => say("#sheet #ep-form"), 8000); await bekle(1500); await foto("g-26c-kod");
    const k = await yaz("#sheet"); ok("adres: kod gönderilemezse açıkça yazar, e-posta onaylı sayılmaz", /Kod şu an gönderilemiyor/.test(k) && await p.js("!((JSON.parse(localStorage.getItem('ir-addr')||'{}').ep)||[]).includes('deneme@example.com')"), k + " " + await yaz("#addr-err")); await kap();
    await git("#/?k=kadin", KART); await bekle(1500); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-add]"), 8000); await bekle(1200); if (await say("[data-item-sz]")) await dokun(p, "[data-item-sz]"); await dokun(p, "[data-item-add]"); await bekle(1200);
    await git("#/sepet"); await bekle(1500); const dk = await dokun(p, "[data-cart-auto]"); await bekle(2500); await foto("g-26d-onaysiz-odeme"); const s = await yaz("#sheet");
    ok("onaysız e-postayla ödemeye geçilmez, mağaza açılmaz", dk && /doğrula|Kod şu an gönderilemiyor/.test(s) && /app\.dipbu\/\.MainActivity/.test(onde()), s.slice(0, 160) + " · " + onde());
    await kap(); await git("#/profil"); const pr = await yaz(); await ekran("26e-adreslerim"); ok("profil: adreste e-postanın doğrulanmadığı yazar", /doğrulanmadı/i.test(pr), pr.slice(0, 200)); await git("#/sepet"); await dokun(p, "[data-cart-del]"); await bekle(1000); await kap();
  });
  await bol("kişi", async () => {
    await git("#/kisi/yeni", "[data-kisi-kaydet]"); await dokun(p, "#kisi-ad"); await p.gonder("Input.insertText", { text: "Deneme" }); await klavyeKapat(); await dokun(p, "[data-kk=erkek]"); await dokun(p, "[data-kisi-ac=g]"); await bekle(1000); await foto("g-27-kisi-beden"); await yaziyaDokun("button", "^L$"); await bekle(700); await kap();
    await dokun(p, "[data-kisi-kaydet]"); await bekle(1500); await git("#/profil"); await bekle(900); await ekran("28-profil"); ok("kişi eklenir, profilde görünür", /Deneme/.test(await yaz()), (await yaz()).slice(-260));
  });
  await bol("bilgi sayfaları", async () => { for (const [h, re] of [["#/bildirimler", /Bildirimler/], ["#/sana-ozel", /Banka/i], ["#/taktikler", /Akıllı/], ["#/hakkinda", /Dipbu/], ["#/gizlilik", /Gizlilik/], ["#/kosullar", /koşul/i], ["#/favoriler/kombinler", /Kombinler 1/], ["#/favoriler?f=dusen", /Fiyatı düşenler/]]) { await git(h); await bekle(700); const t = await yaz(); await ekran("29-" + h.replace(/\W+/g, "")); ok("sayfa: " + h, re.test(t) && t.length > 40, t.slice(0, 80)); } });
  await bol("bildirim anahtarı", async () => { await git("#/profil"); const a = "document.querySelector('[data-bil-anahtar=kampanya]').getAttribute('aria-checked')+document.querySelector('[data-bil-anahtar=kampanya]').className", o = await p.js(a); await dokun(p, "[data-bil-anahtar=kampanya]"); await bekle(1200); await foto("g-29b-kampanya-izni"); ok("kampanya bildirimi önce onay ister", await say("#sheet [data-bil-onay]") > 0); await dokun(p, "[data-bil-onay]"); const tst = () => p.js("[...document.querySelectorAll('.toast,#toast')].map(e=>e.innerText).join(' ')"); await kadar(async () => await p.js(a) !== o || /açılamadı/.test(await tst()), 40000); const nt = await tst(); await kap(); ok("onaylayınca kampanya bildirimi açılır (uydurma Firebase dosyasıyla: açılamadığını söyler)", await p.js(a) !== o || !process.env.GERCEK && /açılamadı/.test(nt), o + " → " + await p.js(a) + " · " + nt);
    if (await p.js(a) !== o) { await dokun(p, "[data-bil-anahtar=kampanya]"); await bekle(2500); ok("kampanya bildirimi kapatılır", await p.js(a) === o); if (/true/.test(await p.js("document.querySelector('[data-bil-anahtar=fiyat]').getAttribute('aria-checked')"))) { await dokun(p, "[data-bil-anahtar=fiyat]"); await bekle(3000); } } });
  // "Fiyat düştü" kutusu birden çok ürünse: yalnız düşenler sıralanır, geri tuşu üründen listeye, listeden ana sayfaya döner. Favoriler sonunda eski hâline konur
  await bol("fiyatı düşenler", async () => {
    await git("#/", KART); const n = await p.js(`(()=>{localStorage.setItem("__fd",JSON.stringify([localStorage.getItem("ir-like"),localStorage.getItem("ir-likep")]));const g=new Set(),l=(window.DEALS||[]).filter(x=>x.u&&x.now>0&&!g.has(x.s)&&g.add(x.s)).slice(0,3);localStorage.setItem("ir-like",JSON.stringify(l.map(x=>x.u)));localStorage.setItem("ir-likep",JSON.stringify(Object.fromEntries(l.map((x,i)=>[x.u,i<2?x.now*3:1]))));location.hash="#/";location.reload();return l.length})()`);
    await bekle(6000); const kutu = await kadar(() => p.js("(document.querySelector('.favdrop b')||{}).innerText||''"), 30000); await ekran("29c-fiyat-kutusu"); ok("fiyat kutusu iki ürün sayar", n === 3 && /2 üründe/.test(kutu || ""), n + " · " + kutu);
    await dokun(p, ".favdrop"); await kadar(() => p.js("location.hash==='#/favoriler?f=dusen'"), 8000); await bekle(900); await ekran("29d-dusenler"); ok("kutu yalnız düşenleri açar", await say("#app .pcard") === 2, await p.js("location.hash"));
    await dokun(p, "#app a.pcard, #app .pcard a"); await kadar(() => say("[data-item-add]"), 8000); tus("KEYCODE_BACK"); await bekle(1300); const g1 = await p.js("location.hash"); tus("KEYCODE_BACK"); await bekle(1300); const g2 = await p.js("location.hash");
    ok("fiyatı düşenler: geri üründen listeye, sonra ana sayfaya", g1 === "#/favoriler?f=dusen" && /^#\/(\?|$)/.test(g2), g1 + " → " + g2);
    await p.js(`(()=>{const [a,b]=JSON.parse(localStorage.getItem("__fd"));[["ir-like",a],["ir-likep",b]].forEach(([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v));localStorage.removeItem("__fd");location.reload();return 1})()`); await bekle(6000); await kadar(() => say(KART), 15000);
  });
  await bol("geri tuşu", async () => {
    const h = () => p.js("location.hash"), geri = async () => { tus("KEYCODE_BACK"); await bekle(1300); }, on = () => /app\.dipbu\/\.MainActivity/.test(onde());
    await git("#/?k=all", KART); await git("#/", KART); await bekle(800); await p.js("scrollTo(0,1600)"); await bekle(300);
    // Katalogun kalanı inince liste yeniden çizilir: ekrandaki kartlar yerinde kalmalı
    const gorunen = () => p.js("[...document.querySelectorAll('#app .pcard')].map(e=>[e.getBoundingClientRect(),e.innerText.replace(/\\s+/g,' ').slice(0,40)]).filter(([r])=>r.top<innerHeight-60&&r.bottom>120).map(([r,t])=>Math.round(r.top)+' '+t).join(' | ')");
    await p.js("(()=>{const e=document.querySelector('#app .pcard');if(e)e.__ilk=1})()"); const g0 = await gorunen(); await bekle(6000); const g1 = await gorunen(); console.log("    liste yeniden çizildi mi: " + !await p.js("(document.querySelector('#app .pcard')||{}).__ilk")); ok("liste kaydırırken yerinde kalır", g0 === g1, g0 === g1 ? "" : g0 + " → " + g1);
    const y0 = await p.js("scrollY"), n = await p.js("(()=>{const e=[...document.querySelectorAll('#app .pcard')].find(e=>{const r=e.getBoundingClientRect();const m=(r.top+r.bottom)/2;return m>130&&m<innerHeight-90});if(!e)return '';e.setAttribute('data-gt','1');return e.innerText.slice(0,60)})()");
    const gd = await dokun(p, "[data-gt]"); if (!gd) ok("geri: üründen listede kaldığın yere döner", false, "karta dokunulamadı"); else { await kadar(() => say("[data-item-add]"), 8000); await bekle(800); const u = await h(); await geri(); const y1 = await p.js("scrollY"); ok("geri: üründen listede kaldığın yere döner", u !== await h() && Math.abs(y1 - y0) < 500 && on(), `${u.slice(0, 50)} · ${y0} → ${y1} · ${n.replace(/\s+/g, " ")}`); }
    await git("#/", KART); await p.js("scrollTo(0,0)"); await bekle(500); await dokun(p, "[data-fopen=m]"); await kadar(() => say("#sheet [data-f=m]")); const a = await h(); await geri(); ok("geri: süzgeç penceresini kapatır, sayfada kalır", !await say("#sheet [data-f=m]") && on() && (await h()) === a, a + " → " + await h());
    await dokun(p, "[data-fsrt]"); await kadar(() => say("#sheet [data-fsort=ucuz]")); await geri(); ok("geri: sıralama penceresini kapatır", !await say("#sheet [data-fsort=ucuz]") && on());
    // Filtrele > Beden: ilk geri süzgeçlere döner (seçim durur), ikincisi kapatır
    await yaziyaDokun("#app button", "^Filtrele"); await kadar(() => say("#sheet [data-fview=b]"), 8000); await dokun(p, "#sheet [data-fview=b]"); await kadar(() => say("#sheet [data-f=b]"), 15000); await dokun(p, "#sheet [data-f=b]"); await bekle(700); await geri();
    const fg = await say("#sheet [data-fview=b]"), fs = await p.js("((document.querySelector('#sheet [data-fview=b] .fsr-v')||{}).innerText||'')"); await ekran("28b-filtre-geri"); await geri(); ok("geri: Filtrele içindeki Beden'den süzgeçlere döner, seçim durur, sonra kapanır", fg > 0 && fs && fs !== "Tümü" && !await say("#sheet [data-fview]") && on(), fg + " · " + fs);
    // Aramadan geri: arama kapanır, uygulama açık kalır
    await git("#/", KART); await araYaz("siyah elbise"); await kadar(async () => /q=/.test(await h()), 15000); await klavyeKapat(); const a1 = await h(); await geri(); const a2 = await h(); ok("geri: arama kapanır, uygulamadan çıkmaz", /q=/.test(a1) && !/q=/.test(a2) && on() && await say(KART) > 0, a1 + " → " + a2);
    // Alt menüdeki Dipbu'dan geri: önceki sayfa aynı yerde
    await git("#/kategoriler"); await p.js("scrollTo(0,900)"); await bekle(900); const d0 = await p.js("scrollY"); await dokun(p, "#tabbar a[href='#/']"); await bekle(1200); await geri(); const d1 = await p.js("scrollY"); ok("geri: Dipbu sekmesinden önceki sayfanın aynı yerine döner", /kategoriler/.test(await h()) && d0 > 300 && Math.abs(d1 - d0) < 120, d0 + " → " + d1);
    await git("#/kategoriler"); await yaziyaDokun("#app a", "^ayakkab"); await kadar(() => say(KART), 15000); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-add]"), 8000); await geri(); const k1 = await h(); await geri(); const k2 = await h(); ok("geri: ürün, kategori, kategoriler sırasıyla", /kategori|urun|k=/.test(k1) && /kategoriler/.test(k2) && on(), k1 + " → " + k2);
    await git("#/profil"); await git("#/adres/yeni", "[data-addr-save]"); await dokun(p, "#addr-form [name=ad]"); await bekle(1200); await geri(); const kl = await h(); ok("geri: önce klavye kapanır, form durur", /adres\/yeni/.test(kl), kl); await geri(); ok("geri: formdan profile döner", /profil/.test(await h()), await h()); await kap();
  });
  // Yazarken klavye açık kalır (AI ve arama)
  await bol("hesap", () => hesap({ p, ok, foto, ekran, bekle, kadar, dokun, git, yaz, say, kap, tus, klavyeKapat }));
  await bol("iki-parmak", async () => { await git("#/", KART); await bekle(2500); await kap(); /* çıkıştan sonra ilk açılıştaki bildirim sorusu gelebilir */ await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => p.js("(()=>{const i=[...document.querySelectorAll('.it-gal img,.it-img img')].find(e=>e.getClientRects().length);return !!(i&&i.complete&&i.naturalWidth)})()"), 20000); await bekle(1000); const h = await p.js("location.hash"), z = await ikiParmak({ p, bekle, kadar }, ".it-gal img,.it-img img"); await ekran("54-iki-parmak"); ok("ürün fotoğrafı iki parmakla büyür, bırakınca yerine döner", z.ok && await p.js("location.hash") === h, z.not); });
  await bol("değişim", () => hesaplar({ p, ok, ekran, bekle, kadar, dokun, git, yaz, say, kap, tus }));
  await bol("üyelik", () => uyelik({ p, ok, ekran, bekle, kadar, dokun, git, say, kap, tus, klavyeKapat }));
  await bol("klavye", async () => {
    const acik = () => /mInputShown=true/.test(adbS("shell", "dumpsys", "input_method"));
    await git("#/ai"); if (await say("[data-aiyeni]")) { await dokun(p, "[data-aiyeni]"); await bekle(1200); } await dokun(p, "[data-aiform] textarea,[data-aiform] input"); await bekle(1500); const k0 = acik(); adbS("shell", "input", "text", "siyah%smont"); await bekle(5000);
    const d = await p.js("(document.activeElement||{}).value||''"); await foto("g-35-ai-klavye"); ok("AI kutusuna yazarken klavye kapanmaz", k0 && acik() && /siyah mont/i.test(d), k0 + " → " + acik() + " · " + d); await klavyeKapat();
  });
  // Çıkışta mağaza penceresinde kalan giriş de gider: çerez ve site deposu silinir, uygulamanın kendi kaydı durur. Mağaza yerine kendi sitemiz
  await bol("çıkışta mağaza girişi", async () => {
    await git("#/sepet"); const D = "https://dipbu.app/", OKU = "ck:/denemegiris=1/.test(document.cookie),ls:localStorage.getItem('denemegiris')||''";
    const gir = async (n, once) => { await p.js(`window.__cg=null;(async()=>{window.__cgl=await Capacitor.Plugins.StoreCart.addListener("cart",e=>{window.__cg=e.json});await Capacitor.Plugins.StoreCart.open(${J({ url: D + "?c=" + n, checkout: D + "?d=" + n, title: "Deneme", adim: 1, cover: 40, cart: once + "return JSON.stringify({items:[{ok:true,n:\"Birinci\",sz:\"M\",u:\"/a\"}],count:1," + OKU + "})" })})})().catch(()=>{});0`);
      await kadar(() => p.js("!!window.__cg"), 60000, 500); const r = await p.js("window.__cg||''"); await bekle(1500); ekrandaDokun("Kapat"); await bekle(2000); await p.js("window.__cgl&&window.__cgl.remove();0"); try { return JSON.parse(r); } catch (e) { return { yok: r }; } };
    const a = await gir(1, "document.cookie='denemegiris=1;path=/;max-age=86400';localStorage.setItem('denemegiris','1');"), b = await gir(2, "");
    ok("mağaza penceresindeki giriş kapanıp açılınca durur (denemenin ön koşulu)", b.ck === true && b.ls === "1", J([a, b]));
    await p.js("localStorage.setItem('ir-deneme','1');window.__tm=null;Capacitor.Plugins.StoreCart.temizle({siteler:['dipbu.app']}).then(r=>{window.__tm=JSON.stringify(r)},e=>{window.__tm='hata '+(e&&e.message)});0"); await kadar(() => p.js("!!window.__tm"), 10000); await bekle(1500);
    const s = await p.js("window.__tm"), k = await p.js("localStorage.getItem('ir-deneme')"), c = await gir(3, ""); await p.js("localStorage.removeItem('ir-deneme');0");
    ok("çıkışta mağaza girişi silinir: çerez de site deposu da kalmaz", c.ck === false && c.ls === "", s + " " + J(c)); ok("çıkışta uygulamanın kendi kaydı mağaza temizliğinden etkilenmez", k === "1", k); await kap();
  });
  // Açılmayan ortaklık bağlantısı: bir kez daha denenir, sonra mağazanın adresi açılır; eksik ürün yazar. Mağaza yerine kendi sitemiz, bağlantı uydurma
  await bol("ortaklık bağlantısı", async () => {
    await git("#/sepet"); adbS("logcat", "-c"); const D = "https://dipbu.app/";
    await p.js(`Capacitor.Plugins.StoreCart.open(${J({ url: D, checkout: D, title: "Deneme", entry: "https://acilmayan.invalid/a", adim: 2, cover: 40, cart: 'return JSON.stringify({items:[{ok:true,n:"Birinci",sz:"M",u:"/a"},{ok:false,n:"Eklenmeyen ürün",sz:"L",u:"/b"}],count:1})' })}).catch(e=>{window.__scHata=String(e&&e.message||e)});0`);
    const g = () => adbS("logcat", "-d", "-v", "raw", "-s", "DIPBU-KAYIT:I"); await kadar(() => /BITTI/.test(g()), 70000, 1000); await bekle(2500); await foto("g-34-ortaklik"); const t = g(); console.log(t.split("\n").map(x => "    " + x.slice(0, 200)).join("\n"));
    ok("ortaklık bağlantısı açılmazsa bir kez daha denenir, sonra mağaza açılır", (t.match(/baglantisi yeniden aciliyor/g) || []).length === 1 && /ortaklik baglantisi acilmadi/.test(t) && /sayfa geldi: \//.test(t.split("baglantisi acilmadi")[1] || ""), await p.js("window.__scHata||''"));
    const x = (ekranXml().match(/text="[^"]+"/g) || []).join(" "); ok("sepete girmeyen ürün adıyla yazar", /Eklenemedi: Eklenmeyen ürün \(L\)/.test(x), x.slice(0, 250)); ekrandaDokun("Kapat"); await bekle(2000);
    // İlk sayfa daha yüklenirken geçilen ikinci sayfa "takıldı" sanılmamalı (yarıda kesilen yükleme yeni sayfayla karışıyordu)
    let tk = 0; const sn = []; for (let i = 0; i < 5; i++) { adbS("logcat", "-c"); await p.js(`Capacitor.Plugins.StoreCart.open(${J({ url: D + "?a=" + i, checkout: D + "?b=" + i, title: "Deneme", adim: 2, cover: 40, cart: 'return JSON.stringify({items:[{ok:true,n:"Birinci",sz:"M",u:"/a"}],count:1})' })}).catch(()=>{});0`); await kadar(() => /BITTI/.test(g()), 60000, 500); const y = g(); tk += (y.match(/takildi/g) || []).length; sn.push((y.match(/([\d.]+) BITTI/) || [])[1]); await bekle(1200); ekrandaDokun("Kapat"); await bekle(1500); }
    // Mağaza sayfasının gerisinde yalnız ortaklık sayfası varsa geri tuşu boş sayfa göstermez, pencereyi kapatır
    adbS("logcat", "-c"); await p.js(`Capacitor.Plugins.StoreCart.open(${J({ url: D, checkout: D, title: "Deneme", entry: "https://www.google.com/robots.txt", adim: 1, cover: 40, cart: 'return JSON.stringify({items:[{ok:true,n:"Birinci",sz:"M",u:"/a"}],count:1})' })}).catch(()=>{});0`); await kadar(() => /BITTI/.test(g()), 90000, 500); await bekle(1500); const gr = g(); for (let i = 0; i < 6 && /Kapat/.test(ekranXml()) ; i++) { ok("geri: ortaklık sayfası gösterilmez", !/google/.test(ekranXml())); tus("KEYCODE_BACK"); await bekle(2500); }
    ok("geri: mağaza penceresi sonunda kapanır", !/text="Kapat"/.test(ekranXml()) && /MainActivity/.test(onde()), (gr.match(/ortaklik[^\n]*/g) || []).join(" | "));
    ok("ikinci sayfa takılmış sanılmaz (5 açılış)", !tk, tk + " takılma · sn: " + sn.join(", "));
  });
  await bol("kesinti ölçüm", async () => {   // GEÇİCİ
    const kutu = "[data-aiform] textarea,[data-aiform] input", gon = "[data-aiform] [type=submit]";
    for (const [i, [net, yol]] of [[0, "arac"], [0, "arac"], [0, "parmak"], [0, "arac"], [1, "arac"], [0, "arac"], [0, "parmak"], [0, "arac"], [1, "arac"], [0, "arac"]].entries()) {
      if (i) { cevrim(true); await bekle(2000); adbS("shell", "am", "force-stop", PK); const im = adbS("shell", "settings", "get", "secure", "default_input_method").trim().split("/")[0]; if (im) adbS("shell", "am", "force-stop", im); p.kapat(); baslat(); p = await uyg(); await bekle(9000); }
      await git("#/?k=kadin", KART); await bekle(1500); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-add]"), 8000); await bekle(1200); if (await say("[data-item-sz]")) await dokun(p, "[data-item-sz]"); await dokun(p, "[data-item-add]"); await bekle(1200);
      await git("#/ai"); if (await say("[data-aiyeni]")) { await dokun(p, "[data-aiyeni]"); await bekle(1200); }
      await p.js(IZLE + `;window.__iz.length=0;window.__yr=[];clearInterval(window.__yt);window.__yt=setInterval(()=>{const e=document.querySelector(${J(gon)}),b=e&&e.getBoundingClientRect(),v=(b?Math.round(b.y):"yok")+"/"+innerHeight+(e&&e.disabled?"K":""),z=window.__yr;if(!z.length||z[z.length-1].split(" ")[1]!==v)z.push(Math.round(performance.now())+" "+v)},30);0`);
      if (!net) cevrim(false); await bekle(3000); await dokun(p, kutu); await bekle(1000); await p.gonder("Input.insertText", { text: "Erkek için lacivert mont öner" }); await bekle(500);
      const t0 = await p.js("Math.round(performance.now())"); await (yol === "arac" ? dokun : parmak)(p, gon); await klavyeKapat(); await bekle(1500);
      const o = await p.js("(window.__iz||[]).filter(x=>!/çizim/.test(x)).map(x=>x.slice(0,50)).join(' | ')"), g = await p.js(`![...document.querySelectorAll(${J(kutu)})].some(e=>e.value)`), y = await p.js("window.__yr.join(', ')");
      console.log(`    ÖLÇÜM ${i + 1} internet ${net ? "açık" : "kapalı"} · ${yol} · gitti ${g} · dokunma başı ${t0} · düğme yeri/ekran: ${y} · olay: ${o || "yok"}`); if (!g) { await foto("g-olcum-" + (i + 1)); await p.js("window.__iz.length=0;0"); await dokun(p, kutu); await bekle(3000); await parmak(p, gon); await bekle(1000); console.log("      ardından gerçek dokunuş: gitti " + await p.js(`![...document.querySelectorAll(${J(kutu)})].some(e=>e.value)`) + " · " + await p.js("(window.__iz||[]).filter(x=>!/çizim/.test(x)).map(x=>x.slice(0,50)).join(' | ')")); }
    }
    cevrim(true); await bekle(3000);
  });
  await bol("kesinti", async () => {
    await git("#/?k=kadin", KART); await bekle(1500); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-add]"), 8000); await bekle(1200); if (await say("[data-item-sz]")) await dokun(p, "[data-item-sz]"); await dokun(p, "[data-item-add]"); await bekle(1200);   // internetsiz ödeme için gerçek ürün
    // AI'ya internet yokken sorulur
    await git("#/ai"); if (await say("[data-aiyeni]")) { await dokun(p, "[data-aiyeni]"); await bekle(1200); } const kutu = "[data-aiform] textarea,[data-aiform] input"; cevrim(false); await bekle(3000); await dokun(p, kutu); await bekle(1000); await p.gonder("Input.insertText", { text: "Erkek için lacivert mont öner" }); await bekle(500);
    // Klavye açıkken aracın dokunuşu Android 16'da sayfaya ulaşmayabiliyor: gönder'e kullanıcı gibi, ekrandan (adb input tap) dokunulur
    await parmak(p, "[data-aiform] [type=submit]"); await bekle(1000); await klavyeKapat();
    const c = await kadar(async () => { const t = await yaz(); return /internet|bağlan|yeniden dene|şu an/i.test(t) || await say("#app [data-pu]") > 0 ? t : null; }, 70000, 1000); await ekran("32-ai-internetsiz"); ok("AI: internet yokken takılmaz, açıklar ya da eldekiyle cevap verir", !!c, (c || await yaz()).slice(-220));
    // Uygulama internetsiz soğuk açılır
    adbS("shell", "am", "force-stop", PK); p.kapat(); baslat(); p = await uyg(); await bekle(9000); await ekran("33-internetsiz-acilis"); const t = await p.js("document.body.innerText.replace(/\\s+/g,' ')"); ok("internetsiz açılış: ürünler ya da açıklama", await say(KART) > 0 || /internet|bağlan|yeniden dene/i.test(t), t.slice(0, 200));
    // İnternetsiz ödeme: mağaza sayfası açılamaz (mağazaya istek gitmez), kapatınca sepete dönülür
    await p.js(`(()=>{const a={id:"a1",ad:"Deneme",soyad:"Test",eposta:"deneme@example.com",tel:"5321234567",il:"İstanbul",ilce:"Kadıköy",mahalle:"Caferağa",adres:"Deneme Sokak No 1 Daire 1",izin:1,onay:1};localStorage.setItem("ir-addr",JSON.stringify({s:2,on:1,l:[a],v:"a1",ep:[a.eposta]}));location.reload()})()`); await bekle(9000);
    await git("#/sepet"); await bekle(2000); await ekran("33b-internetsiz-sepet"); const od = await dokun(p, "[data-cart-auto]"); if (!od) ok("internetsiz ödeme: düğme yoksa nedeni yazar", /denetlenemedi|alınamadı|internet/i.test(await yaz()), (await yaz()).slice(0, 200)); if (od) { await bekle(1500); await dokun(p, '#sheet [data-kutu="0"]').catch(() => 0);   /* kutu izninin metni değiştiyse önce o sorulur; deneme izin vermez */ await bekle(20000); await foto("g-33c-internetsiz-odeme"); const x = (ekranXml().match(/text="[^"]+"/g) || []).join(" "); ok("internetsiz ödeme: durum açıkça yazar", (/Sayfa açılamadı|Sayfa geç açılıyor/.test(x) && /Yeniden dene/.test(x) || !x && /acilmayan sayfa: Sayfa/.test(adbS("logcat", "-d", "-v", "raw", "-s", "DIPBU-KAYIT:I"))) && !/Webpage|Güvenli değil/.test(x), x.slice(0, 250));
      // İnternet gelince "Yeniden dene": aynı ürün ve beden mağazanın sepetine girer
      cevrim(true); await bekle(10000); adbS("logcat", "-c"); const g = () => adbS("logcat", "-d", "-v", "raw", "-s", "DIPBU-KAYIT:I"); ekrandaDokun("Yeniden dene"); await kadar(() => /BITTI/.test(g()), 150000, 1000); await bekle(2500); await foto("g-33d-yeniden-dene"); const t2 = g(), sp = (t2.match(/sepet: (\{.*)/) || [])[1] || ""; console.log(t2.split("\n").map(x => "    " + x.slice(0, 220)).join("\n"));
      ok("internet gelince Yeniden dene: ürün sepete girer", /"ok":true/.test(sp) || /sonuc #0: ok/.test(t2), await p.js("(JSON.parse(localStorage.getItem('ir-cart')||'[]')[0]||{}).sz||''") + " · " + sp.slice(0, 200));
      ekrandaDokun("Kapat") || tus("KEYCODE_BACK"); await bekle(2500); ok("mağaza penceresi kapanınca sepete dönülür", /sepet/.test(await p.js("location.hash")) && /app\.dipbu\/\.MainActivity/.test(onde()), await p.js("location.hash")); }
    cevrim(true); await bekle(9000); await p.js("(()=>{localStorage.removeItem('ir-cart');localStorage.removeItem('ir-addr');location.hash='#/';location.reload()})()"); await bekle(4000); ok("internet gelince ana sayfa dolar", await kadar(() => say(KART), 40000) > 0); await kap();
    // Mağaza gibi uzun süre arkada kalıp dönme
    await git("#/marka/hotic", KART); const m0 = await p.js("location.hash"); tus("KEYCODE_HOME"); await bekle(20000); baslat(); await bekle(2500); ok("arkadan dönünce aynı sayfada kalır", await p.js("location.hash") === m0 && await say(KART) > 0, m0);
  });
  await bol("internetsiz", async () => {
    await git("#/", KART); cevrim(false); await bekle(3000); await git("#/marka/hotic"); await bekle(4000); await ekran("30-internetsiz"); const t = await yaz(); ok("internet yokken boş ekran kalmaz: ürünler ya da açıklama", await say(KART) > 0 || /internet|bağlan|yeniden dene/i.test(await p.js("document.body.innerText")), t.slice(0, 160));
    cevrim(true); await bekle(9000); await p.js("[...document.querySelectorAll('[data-yeniden]')].forEach(b=>b.click())"); await git("#/"); await git("#/marka/hotic"); ok("internet gelince ürünler gelir", await kadar(() => say(KART), 30000) > 0); await ekran("31-internet-dondu");
  });
  // Aranmış ve süzülmüş ana sayfada kategori satırı yerinde kalır; kategori değişince arama durur
  await bol("kategori-satiri", async () => {
    await git("#/?q=nike", KART); await bekle(1500); const s = ".kbs .kb"; const n0 = await kadar(() => say(s), 10000) || 0; await ekran("51-kategori-satiri"); ok("aramada kategori satırı durur", n0 > 1, n0 + " kategori");
    if (n0 > 1) { await dokun(p, ".kbs .kb:not(.on)"); await kadar(() => say(".kbs .kb.on"), 10000); await bekle(1200); const h = decodeURIComponent(await p.js("location.hash")); await ekran("51b-kategori-secili"); ok("kategoriye dokununca satır ve arama durur, kategori seçilir", await say(s) > 1 && await say(".kbs .kb.on") === 1 && /nike/.test(h) && /u=/.test(h), h);
      await dokun(p, ".kbs .kb.on"); await bekle(1800); ok("seçiliye dokununca kategori kalkar, arama durur", !await say(".kbs .kb.on") && /nike/.test(await p.js("location.hash")), await p.js("location.hash"));
      await git("#/kategoriler"); await bekle(800); await git("#/?q=nike", KART); await dokun(p, ".kbs .kb:not(.on)"); await bekle(1500); tus("KEYCODE_BACK"); await bekle(1800); ok("kategori satırından geri: aramaya döner", /nike/.test(await p.js("location.hash")) && !/u=/.test(await p.js("location.hash")) && await say(s) > 1, await p.js("location.hash")); }
  });
  // Kupon kutusu girişsiz profilde de durur; yazılan kupon saklanır, üye ol penceresi açılır (kupon burada kullanılmaz)
  await bol("kupon", async () => {
    await git("#/profil"); await bekle(1200); const k = ".davet-d summary"; ok("profilde kupon kutusu var", await say(k) > 0); await dokun(p, k); await bekle(500); await dokun(p, "#davet-k"); await bekle(800); await p.gonder("Input.insertText", { text: "DENEME" }); await bekle(500);
    const g = await p.js("(()=>{const i=document.querySelector('#davet-k').getBoundingClientRect(),v=visualViewport;return i.top>=v.offsetTop&&i.bottom<=v.offsetTop+v.height})()"); await ekran("52-kupon"); ok("kupon yazılırken kutu klavyenin altında kalmaz", g); await klavyeKapat(); await dokun(p, "[data-davet-form] button"); await bekle(1800); await ekran("52b-kupon-uye"); const t = await yaz();
    ok("kupon girilince üye ol penceresi açılır, kupon saklanır", await say("#sheet .uyeol-s") > 0 && /DENEME/.test(await p.js("localStorage.getItem('ir-davet')||''")), t.slice(0, 120)); await kap(); await p.js("localStorage.removeItem('ir-davet');localStorage.removeItem('ir-davet2')");
  });
  // AI kombininde "Tümünü sepete ekle": bilinmeyen beden tek pencerede sorulur, sepete panodaki ürünler girer, ikinci kez eklenmez
  await bol("AI kombin sepeti", async () => {
    const sp = () => p.js("(JSON.parse(localStorage.getItem('ir-cart')||'[]')).map(c=>c.u+'|'+(c.sz||'')).join('\\n')").then(t => String(t || "").split("\n").filter(Boolean)); await p.js("localStorage.removeItem('ir-cart')"); await p.js("location.reload()"); await bekle(4000); await kadar(() => say(KART), 40000); await kap();
    await git("#/", "[data-gkac]"); await dokun(p, "[data-gkac]"); await bekle(2500); await dokun(p, "[data-gkduzenle]"); const d = await kadar(() => say("[data-kssepet]"), 20000); await bekle(1500); await kap(); const n = await say(".pano .ks .pcard"); await ekran("53-kombin-sepet"); ok("AI kombini: Tümünü sepete ekle düğmesi var", d === 1, n + " parça"); if (!d) return;
    await dokun(p, "[data-kssepet]"); await kadar(async () => await say("[data-ksbitir]") > 0 || (await sp()).length > 0, 15000); await bekle(800); const sor = await say(".ksb"); await ekran("53b-kombin-beden");
    if (sor) {
      tus("KEYCODE_BACK"); await bekle(1500); ok("beden penceresinde geri: pencere kapanır, sepete bir şey girmez", !await say(".ksb") && await say("[data-kssepet]") > 0 && !(await sp()).length, (await sp()).join(" "));
      await dokun(p, "[data-kssepet]"); await kadar(() => say("[data-ksbitir]"), 15000); await bekle(800); for (let i = 0; i < sor; i++) await dokun(p, `[data-ksbeden="${i}"]`); await bekle(500); await ekran("53c-kombin-secili"); await dokun(p, "[data-ksbitir]");
    }
    await bekle(2500); await ekran("53d-kombin-sepette"); const l = await sp(), tk = await p.js("document.body.innerText"); ok("kombinin parçaları bedenleriyle sepete girer", l.length > 0 && l.length <= n && new Set(l).size === l.length && (l.length === n || /tükendi|eklenmedi/.test(tk) || await say("[data-kssepet]") > 0), l.length + "/" + n + " · " + sor + " beden soruldu");
    await git("#/sepet"); await bekle(2500); await ekran("53e-sepet"); await p.js("localStorage.removeItem('ir-cart')"); await p.js("location.hash='#/';location.reload()"); await bekle(4000); await kadar(() => say(KART), 40000); await kap();
  });
  // Tablet ve masaüstü kipi: uygulama başlıklı pencerede açılınca üst çubuk başlığın altında kalmaz
  await bol("pencere-kipi", async () => {
    adbS("shell", "settings", "put", "global", "enable_freeform_support", "1"); adbS("shell", "settings", "put", "global", "force_resizable_activities", "1");
    adbS("shell", "am", "force-stop", PK); p.kapat(); await bekle(1000); console.log("    " + adbS("shell", "am", "start", "-W", "--windowingMode", "5", "-n", PK + "/app.dipbu.MainActivity").replace(/\s+/g, " ")); p = await uyg(); await kadar(() => say(KART), 40000); await bekle(2500); await kap(); await foto("g-50-pencere");
    const d = adbS("shell", "dumpsys", "window", "windows"), bas = d.match(/[^\n]*captionBar[^\n]*/gi) || []; const o = JSON.parse(await p.js("(()=>{const e=document.createElement('div');e.style.cssText='position:fixed;top:0;height:env(safe-area-inset-top,0px)';document.body.appendChild(e);const h=e.getBoundingClientRect().height;e.remove();const b=[...document.querySelectorAll('header a,header button,header input')].map(x=>x.getBoundingClientRect()).filter(r=>r.height);return JSON.stringify({ust:h*devicePixelRatio,ilk:Math.min(...b.map(r=>r.top))*devicePixelRatio,w:innerWidth,h:innerHeight,ua:navigator.userAgent.match(/Android \\d+|Chrome\\/\\d+/g)})})()"));
    const xml = (ekranXml().match(/class="android.webkit.WebView"[^>]*bounds="[^"]+"/) || [""])[0].replace(/.*bounds=/, ""); const h = Math.max(0, ...bas.map(l => (l.match(/frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/) || []).slice(1).map(Number)).filter(f => f.length === 4).map(f => f[3] - f[1]));
    console.log("    pencere: " + JSON.stringify(o) + " · web " + xml + " · başlık " + h + " · " + bas.slice(0, 4).map(x => x.trim().slice(0, 160)).join(" / "));
    ok("pencere kipi: üst çubuk pencere başlığının altında kalmaz", o.ilk >= h && await say(KART) > 0, "başlık " + h + " px, ilk düğme " + Math.round(o.ilk) + " px");
    adbS("shell", "am", "force-stop", PK); p.kapat(); await bekle(1000); adbS("shell", "am", "start", "-W", "--windowingMode", "1", "-n", PK + "/app.dipbu.MainActivity"); p = await uyg(); await kadar(() => say(KART), 40000); await kap();
  });
  await bol("silme", async () => { await git("#/profil"); await dokun(p, "[data-reset]"); await bekle(600); await dokun(p, "[data-reset]"); await bekle(3500); await kadar(() => p.js("document.readyState==='complete'")); await kap(); await git("#/favoriler"); await bekle(1000); ok("bütün bilgilerimi sil: favori ve kişi kalmaz", /Ürünler 0/.test(await yaz()) && !/Deneme/.test((await git("#/profil"), await bekle(800), await yaz())), ""); await ekran("34-silindi"); });
  ok("hiçbir ekran yana taşmıyor", !tasma.length, tasma.join(", "));
  ok("gezinti: sayfa hatası yok", !p.hatalar.length, p.hatalar.join(" | "));
  return p;
}
