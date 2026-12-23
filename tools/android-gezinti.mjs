/* Uygulamanın bütün ekranlarını kullanıcı gibi gezer (girişsiz): sekmeler, arama, süzgeç, sıralama, kategori, mağaza, marka, ürün, beden, sepet,
   favori ve bildirim izni, kombin, AI sohbet, fotoğraftan kombin, kaydırma, adres, kişi, ayarlar, internetsiz kullanım, kapatıp açma, silme.
   Kullanan: tools/android-deneme.mjs. Dokunuşlar gerçektir; sonuç ekranda yazandan okunur. Sipariş verilmez, e-posta ya da kod gönderilmez. */
// Odak kaybının nedeni: odak olayları, ekran boyu ve #app'i yeniden çizen çağrı
const IZLE = `(()=>{if(window.__iz)return;const z=window.__iz=[],t=x=>z.length<40&&z.push(Math.round(performance.now())+" "+x);["focusin","focusout","mousedown","click","touchstart"].forEach(k=>document.addEventListener(k,e=>t(k+" "+e.target.tagName+"."+(e.target.id||e.target.className)),true));["resize","blur","focus"].forEach(k=>addEventListener(k,e=>e.target===window&&t(k+" "+innerWidth+"x"+innerHeight)));
  const d=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");Object.defineProperty(Element.prototype,"innerHTML",{...d,set(v){if(this.id==="app")t("çizim < "+new Error().stack.split("\\n").slice(2,7).map(x=>x.trim().split("/").pop()).join(" < "));d.set.call(this,v)}})})()`;
const para = s => { const m = String(s || "").match(/[\d.]+(?:,\d{1,2})? TL/g); return m ? m.map(x => parseFloat(x.replace(/\.|\s*TL/g, "").replace(",", "."))) : []; };

export async function gezinti({ p, ok, foto, tus, bekle, kadar, dokun, ekrandaDokun, onde, adbS, baslat, uyg, cevrim, PK, fotoSec, parmak }) {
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
    await dokun(p, "#app [data-fav]"); await bekle(1200); await kap(); await git("#/favoriler/magazalar"); await bekle(800); ok("mağaza favoriye eklenir", /Mağazalar 1/.test(await yaz()), (await yaz()).slice(0, 90));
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
    await git("#/ai"); await dokun(p, "[data-aiyeni]"); await kadar(async () => !await say("[data-aiyeni]"), 10000); await bekle(1000); await p.js(IZLE); const kutu = "[data-aiform] textarea,[data-aiform] input"; await dokun(p, kutu); await bekle(1500); const odak = () => p.js("document.activeElement.tagName+'.'+(document.activeElement.id||document.activeElement.className)"); console.log("    odak: " + await odak()); if (!/aiq/.test(await odak()) && parmak) { await parmak(p, kutu); console.log("    parmakla odak: " + await odak()); } ok("AI yazı kutusu dokununca açılır", /aiq/.test(await odak())); await p.gonder("Input.insertText", { text: "Kadın için siyah bot arıyorum, 3000 TL altı" }); await bekle(500); console.log("    olaylar: " + await p.js("(window.__iz||[]).join('\\n      ')")); console.log("    yazılan: " + await p.js(`[...document.querySelectorAll(${J(kutu)})].map(e=>e.value+(e===document.activeElement?" (odakta)":"")).join(" | ")`)); await foto("g-21a-ai-yazarken"); await dokun(p, "[data-aiform] [type=submit]");
    const r = await kadar(async () => (await say("#app [data-pu]")) > 1, 60000, 1000); await bekle(1500); await ekran("21-ai-cevap"); const c = await yaz(); ok("AI sohbet: ürünlerle cevap verir", r, c.slice(0, 240));
    const f = await p.js(`[...document.querySelectorAll("#app [data-pu]")].map(e=>e.innerText.replace(/\\s+/g," "))`); const gec = f.map(x => Math.min(...para(x))).filter(x => isFinite(x)); ok("AI sohbet: bütçe tutar", gec.length && gec.every(x => x <= 3000), gec.join(" ")); await klavyeKapat();
  });
  if (fotoSec) await bol("fotoğraftan kombin", async () => {
    await git("#/kombin"); await dokun(p, "#app [data-foto]"); await bekle(1800); ekrandaDokun("Fotoğraflardan seç"); await bekle(3500); await foto("g-22-galeri"); const s = fotoSec(); await bekle(2500);
    const bak = () => kadar(async () => (await say("#app [data-pu]")) > 1 || /çözümlenemedi/.test(await yaz()), 90000, 1000); let t0 = Date.now(); if (s) await bak(); if (s && /çözümlenemedi/.test(await yaz())) { console.log("    çözümleme yetişmedi, kullanıcı gibi yeniden denenir"); await yaziyaDokun("#app button", "^Yeniden dene"); t0 = Date.now(); await bak(); } console.log("    fotoğraf çözümleme: " + Math.round((Date.now() - t0) / 1000) + " sn"); const r = s && (await say("#app [data-pu]")) > 1; await bekle(2000); await ekran("23-fotograftan"); ok("fotoğraftan kombin: galeriden seçilen fotoğraf parçalara ayrılır, ürün bulunur", r, (await yaz()).slice(0, 240));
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
    const d = await yaz("#ep-durum"); await ekran("26b-eposta"); ok("adres: e-posta kutusunun altında kod isteneceği yazar", /Kaydedince bu adrese doğrulama kodu göndeririz/.test(d), d);
    await sec("il", "İzmir"); await kadar(() => sec("ilce", "Bornova"), 6000); await kadar(() => p.js("document.querySelector('#addr-form [name=mahalle]').options.length>5"), 8000); await p.js("(()=>{const s=document.querySelector('#addr-form [name=mahalle]');s.selectedIndex=3;s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await kutu("adres", "Deneme Caddesi No 12 Daire 3"); await klavyeKapat(); await dokun(p, "#addr-form [name=izin]"); await bekle(400); await dokun(p, "[data-addr-save]"); await kadar(() => say("#sheet #ep-form"), 8000); await bekle(1500); await foto("g-26c-kod");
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
  await bol("bilgi sayfaları", async () => { for (const [h, re] of [["#/bildirimler", /Bildirimler/], ["#/sana-ozel", /Banka/i], ["#/taktikler", /Akıllı/], ["#/hakkinda", /Dipbu/], ["#/gizlilik", /Gizlilik/], ["#/kosullar", /koşul/i], ["#/favoriler/kombinler", /Kombinler 1/], ["#/favoriler/kampanyalar", /Kampanyalar/]]) { await git(h); await bekle(700); const t = await yaz(); await ekran("29-" + h.replace(/\W+/g, "")); ok("sayfa: " + h, re.test(t) && t.length > 60, t.slice(0, 80)); } });
  await bol("bildirim anahtarı", async () => { await git("#/profil"); const a = "document.querySelector('[data-bil-anahtar=kampanya]').getAttribute('aria-checked')+document.querySelector('[data-bil-anahtar=kampanya]').className", o = await p.js(a); await dokun(p, "[data-bil-anahtar=kampanya]"); await bekle(1200); await foto("g-29b-kampanya-izni"); ok("kampanya bildirimi önce onay ister", await say("#sheet [data-bil-onay]") > 0); await dokun(p, "[data-bil-onay]"); const tst = () => p.js("[...document.querySelectorAll('.toast,#toast')].map(e=>e.innerText).join(' ')"); await kadar(async () => await p.js(a) !== o || /açılamadı/.test(await tst()), 40000); const nt = await tst(); await kap(); ok("onaylayınca kampanya bildirimi açılır (uydurma Firebase dosyasıyla: açılamadığını söyler)", await p.js(a) !== o || !process.env.GERCEK && /açılamadı/.test(nt), o + " → " + await p.js(a) + " · " + nt);
    if (await p.js(a) !== o) { await dokun(p, "[data-bil-anahtar=kampanya]"); await bekle(2500); ok("kampanya bildirimi kapatılır", await p.js(a) === o); if (/true/.test(await p.js("document.querySelector('[data-bil-anahtar=fiyat]').getAttribute('aria-checked')"))) { await dokun(p, "[data-bil-anahtar=fiyat]"); await bekle(3000); } } });
  await bol("internetsiz", async () => {
    await git("#/", KART); cevrim(false); await bekle(3000); await git("#/marka/hotic"); await bekle(4000); await ekran("30-internetsiz"); const t = await yaz(); ok("internet yokken boş ekran kalmaz: ürünler ya da açıklama", await say(KART) > 0 || /internet|bağlan|yeniden dene/i.test(await p.js("document.body.innerText")), t.slice(0, 160));
    cevrim(true); await bekle(9000); await p.js("[...document.querySelectorAll('[data-yeniden]')].forEach(b=>b.click())"); await git("#/"); await git("#/marka/hotic"); ok("internet gelince ürünler gelir", await kadar(() => say(KART), 30000) > 0); await ekran("31-internet-dondu");
  });
  await bol("silme", async () => { await git("#/profil"); await dokun(p, "[data-reset]"); await bekle(600); await dokun(p, "[data-reset]"); await bekle(3500); await kadar(() => p.js("document.readyState==='complete'")); await kap(); await git("#/favoriler"); await bekle(1000); ok("bütün bilgilerimi sil: favori ve kişi kalmaz", /Ürünler 0/.test(await yaz()) && !/Deneme/.test((await git("#/profil"), await bekle(800), await yaz())), ""); await ekran("34-silindi"); });
  ok("hiçbir ekran yana taşmıyor", !tasma.length, tasma.join(", "));
  ok("gezinti: sayfa hatası yok", !p.hatalar.length, p.hatalar.join(" | "));
  return p;
}
