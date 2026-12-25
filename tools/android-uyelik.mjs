/* Üye durumları ve sunucu kesintisi, Android emülatöründe: yeni hesap (3 jeton), 0 jeton, aylık ve yıllık Plus; her durumda bütün ekranlar açılır,
   jeton ekranı doğru paketi gösterir. Ayrıca katalog açıkken Dipbu sunucusuna ulaşılamaması, İzinlerim, yasal sayfalar ve Dipbu AI'da klavye.
   Sunucu uygulamanın içinde taklit edilir; Google Play'in satın alma penceresi açılmaz, gerçek ödeme yapılmaz. */
import { SUNUCU } from "./android-hesaplar.mjs";
const EKRANLAR = ["#/", "#/kategoriler", "#/?q=elbise", "#/?k=kadin&u=elbise", "ÜRÜN", "#/favoriler", "#/sepet", "#/ai", "#/profil", "KİŞİ", "#/kisi/yeni", "#/adres", "#/adres/yeni", "#/bildirimler", "#/gizlilik", "#/kosullar", "#/magazalar", "#/kampanyalar", "#/marka/koton", "#/boyle-bir-sayfa-yok", "#/gorseller", "#/izinler"];
const FIYAT = { plus_aylik: "₺111,11", plus_yillik: "₺777,77", jeton_20: "₺22,22", jeton_40: "₺44,44", jeton_60: "₺66,66" };   // uydurma mağaza fiyatı: ekranda bunlar yazmalı, sitedeki kayıt değil

export async function uyelik({ p, ok, ekran, bekle, kadar, dokun, git, say, kap, tus, klavyeKapat }) {
  const J = JSON.stringify, sh = k => p.js("JSON.stringify(window.__sh." + k + ")"), sayfa = () => p.js("((document.querySelector('#sheet .sheet')||{}).innerText||'').replace(/\\s+/g,' ')"), toast = () => p.js("window.__tst||''"), metin = () => p.js("document.getElementById('app').innerText.replace(/\\s+/g,' ')");
  const durum = async o => { await p.js(`(()=>{const S=window.__sh;Object.assign(S.A,${J(o)});S.yaz()})()`); };
  await p.gonder("Page.enable"); const kanca = await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: "window.DIPBU_TEST={};" + SUNUCU + ";document.addEventListener('DOMContentLoaded',()=>{const t=document.getElementById('toast');if(t)new MutationObserver(()=>{if(t.innerText.trim())window.__tst=(window.__tst||'').slice(-600)+' | '+t.innerText.trim()}).observe(t,{childList:true,subtree:true,characterData:true})})" });
  // Google Play yerine: uydurma fiyat verir, satın almayı kaydeder; gerçek pencere açılmaz
  const play = o => p.js(`void(()=>{const S=Capacitor.Plugins.DipbuSatin;window.__al=[];const sahip=async()=>({islemler:${J(o ? [Object.assign({ islem: "GPA.deneme", belirtec: "deneme" }, o)] : [])}});S.urunler=async()=>({urunler:${J(Object.keys(FIYAT).map(u => ({ urun: u, fiyat: FIYAT[u] })))}});S.geriYukle=sahip;S.sahip=sahip;S.bekleyenler=async()=>({islemler:[]});S.bitir=async()=>({});S.satinAl=async x=>{window.__al.push(x.urun);S.geriYukle=S.sahip=async()=>({islemler:[{urun:x.urun,islem:"GPA.yeni",belirtec:"yeni"}]});return {urun:x.urun,islem:"GPA.yeni",belirtec:"yeni"}}})()`);
  const yenile = async () => { await p.js("void setTimeout(()=>location.reload(),50)"); await bekle(3500); await kadar(() => p.js("!!(window.DIPBU_TEST&&DIPBU_TEST.uye)&&document.querySelectorAll('#app .pcard').length>0"), 40000); await bekle(1500); await kap(); };
  const cikis = async () => { await git("#/profil"); await dokun(p, "[data-uye-cikis]"); /* önce son kayıt denenir (en çok 5 sn), sonra ya çıkar ya onay penceresi açılır */ await kadar(async () => await say("#sheet [data-uye-cikis]") || await p.js("!DIPBU_TEST.uye.durum()"), 10000); await bekle(700); if (await say("#sheet [data-uye-cikis]")) await dokun(p, "#sheet [data-uye-cikis]"); await kadar(() => p.js("!DIPBU_TEST.uye.durum()"), 15000); await bekle(1500); await kap(); };
  const giris = async () => { await p.js("void DIPBU_TEST.uye.giris('google','A')"); const g = await kadar(() => p.js("!!DIPBU_TEST.uye.durum()"), 15000); await bekle(3000); await kap(); return !!g; };
  // Bütün ekranlar: içerik gelir, yana taşmaz, "tanımsız" yazmaz
  const gez = async ad => {
    const kotu = []; let urun = "", kisi = "";
    for (let h of EKRANLAR) {
      if (h === "ÜRÜN") { urun = await p.js("((document.querySelector('#app .pcard a[href*=\"p=\"],#app a.pcard[href*=\"p=\"]')||{getAttribute:()=>''}).getAttribute('href')||'').replace(/^.*?(?=#|\\/dipbu)/,'').replace(/^\\//,'#/')"); if (!urun) { kotu.push("ürün bağlantısı yok"); continue; } h = urun; }
      if (h === "KİŞİ") { kisi = await p.js("((document.querySelector('#app a[href*=\"#/kisi/\"]:not([href$=yeni])')||{getAttribute:()=>''}).getAttribute('href'))||''"); if (!kisi) continue; h = kisi; }
      await git(h); if (h === urun) await kadar(() => say("[data-item-add]"), 15000); const son = Date.now() + 15000; let t = await metin(); while (t.length < 40 || /Ürünler yükleniyor/.test(t)) { if (Date.now() > son) break; await bekle(500); t = await metin(); }
      const tas = await p.js("document.documentElement.scrollWidth-innerWidth"); if (t.length < 30) kotu.push(h + " boş"); if (tas > 1) kotu.push(h + " yana taşıyor +" + tas); if (/undefined|NaN|\[object|null TL/.test(t)) kotu.push(h + " bozuk yazı: " + (/.{0,20}(undefined|NaN|\[object|null TL).{0,20}/.exec(t) || [""])[0]);
      if (h === "#/boyle-bir-sayfa-yok" && !/bulunamadı|bulamadık|yok/i.test(t)) kotu.push("olmayan adres açıklanmıyor"); await kap();
    }
    ok("üye durumu · " + ad + ": 21 ekran açılır", !kotu.length, kotu.join(" · "));
  };
  const jeton = async () => { await git("#/profil"); await dokun(p, "#app [data-jeton]"); await kadar(() => say("#sheet .jt-s"), 8000); await kadar(async () => /111,11|777,77/.test(await sayfa()), 8000); await bekle(700); return sayfa(); };
  await p.js("localStorage.setItem('__yedek',JSON.stringify(Object.assign({},localStorage)));localStorage.removeItem('ir-uye');localStorage.removeItem('ir-hak');sessionStorage.removeItem('__sh')"); const yedek = await p.js("localStorage.getItem('__yedek')");
  try {
    await p.js("['ir-addr','ir-kisiler','ir-fav','ir-like','ir-likep','ir-kombinler','ir-sohbet','ir-ai','ir-cart','ir-foto-izin','__yedek'].forEach(k=>localStorage.removeItem(k))"); await yenile();

    // Yeni hesap: haftalık 3 jeton, Plus kapalı
    await durum({ jeton: 3, plus: false, veri: { kisiler: [{ id: "kdeneme", ad: "Deniz", k: "kadin", g: ["M"], a: ["38"], c: [], m: [] }] }, surum: 2 }); await play(null); ok("yeni hesap: girilir", await giris()); let t = await jeton(); await ekran("70-yeni-jeton");
    ok("yeni hesap: 3 jeton, Plus satılır, Play'in fiyatı yazar", /3 jeton/.test(t) && /Her pazartesi 3 ücretsiz jeton/.test(t) && /Plus'a geç/.test(t) && !/Mevcut paket|üyesisin/.test(t) && Object.values(FIYAT).every(x => t.includes(x.slice(1))), t.slice(0, 420)); await kap(); await gez("yeni hesap");

    // 0 jeton: Mankende gör satın alma ekranını açar
    await durum({ jeton: 0 }); await p.js("void DIPBU_TEST.hak.aktif&&0"); await yenile(); await play(null); await kadar(async () => /\b0\b/.test(await p.js("JSON.stringify((DIPBU_TEST.hak.durum()||{}).manken||{}).match(/\"kalan\":(\\d+)/)[1]")), 15000);
    await git("#/", "[data-gkac]"); await dokun(p, "[data-gkac]"); await bekle(2500); await dokun(p, "[data-gkduzenle]"); await kadar(() => say("[data-ksmanken]"), 15000); await bekle(1500); await kap(); await dokun(p, "[data-ksmanken]"); await kadar(async () => /bitti/i.test(await sayfa()), 15000); await bekle(1200); t = await sayfa(); await ekran("71-sifir-jeton");
    ok("0 jeton: Mankende gör satın alma ekranını açar, nedenini yazar", /bitti/i.test(t) && /Ek jeton al/.test(t) && /22,22/.test(t), t.slice(0, 240)); tus("KEYCODE_BACK"); await bekle(1200); ok("0 jeton: geri tuşu yalnız pencereyi kapatır", !await say("#sheet .jt-s") && /#\/ai/.test(await p.js("location.hash"))); await gez("0 jeton");

    // Aylık ve yıllık Plus: mevcut paket, öteki pakete geçiş
    for (const [u, ad, o, oad] of [["plus_aylik", "Aylık", "plus_yillik", "Yıllık"], ["plus_yillik", "Yıllık", "plus_aylik", "Aylık"]]) {
      await durum({ jeton: 100, plus: true, urun: u }); await yenile(); await play({ urun: u }); await kadar(() => p.js("(DIPBU_TEST.hak.durum()||{}).plusUrun===" + J(u)), 15000); t = await jeton(); await ekran("72-" + ad.toLowerCase().replace("ı", "i") + "-plus");
      ok(ad + " Plus: Mevcut paket ve geçiş düğmesi", /Dipbu Plus üyesisin/.test(t) && new RegExp(ad + " Mevcut paket").test(t) && t.includes(oad + " pakete geç") && t.includes(FIYAT[o].slice(1)) && !/Plus'a geç/.test(t), t.slice(0, 380)); await kap(); await gez(ad + " Plus");
      await jeton(); await dokun(p, "[data-plus-degis]"); await kadar(() => p.js("(DIPBU_TEST.hak.durum()||{}).plusUrun===" + J(o)), 15000); await bekle(1500); t = await sayfa(); await ekran("73-gecis-" + ad.toLowerCase().replace("ı", "i"));
      ok(ad + " Plus: " + oad.toLocaleLowerCase("tr") + " pakete geçilir, ekran yenilenir", (await p.js("JSON.stringify(window.__al)")) === J([o]) && new RegExp(oad + " Mevcut paket").test(t) && new RegExp(oad + " pakete geçtin").test(await toast()), t.slice(0, 200) + " · " + (await toast()).slice(-120)); await kap();
    }

    // Süresi bitmiş abonelik: mağaza eskisini hâlâ verse de Plus yeniden alınır; "geri yükle" bittiğini söyler
    await durum({ jeton: 3, plus: false }); await yenile(); await play({ urun: "plus_aylik" }); await p.js("(()=>{const S=window.__sh;S.bitti=1;S.yaz();window.__tst=''})()");
    await git("#/profil"); await kadar(() => p.js("(DIPBU_TEST.hak.durum()||{}).plus===false"), 15000); await dokun(p, "[data-satin-geri]"); await kadar(async () => /süresi bitmiş/.test(await toast()), 15000); ok("bitmiş abonelik: geri yükle bittiğini söyler, Plus açılmaz", /süresi bitmiş/.test(await toast()) && !await p.js("!!(DIPBU_TEST.hak.durum()||{}).plus"), await toast()); await kap();
    await jeton(); await kadar(() => say("#sheet [data-plus-al]"), 8000); const pu = await p.js("(document.querySelector('#sheet [data-plus-sec].on')||{dataset:{}}).dataset.plusSec||''"); await dokun(p, "#sheet [data-plus-al]"); await kadar(() => p.js("!!(DIPBU_TEST.hak.durum()||{}).plus"), 20000); await bekle(1500); await ekran("73b-bitmis-yeniden");
    ok("bitmiş abonelik: Plus yeniden alınır", !!pu && (await p.js("JSON.stringify(window.__al)")) === J([pu]) && await p.js("!!(DIPBU_TEST.hak.durum()||{}).plus"), pu + " " + await p.js("JSON.stringify(window.__al)") + " · " + (await toast()).slice(-160)); await p.js("(()=>{const S=window.__sh;S.bitti=0;S.yaz()})()"); await kap();

    // Dipbu sunucusuna ulaşılamıyor, katalog açık
    await durum({ jeton: 3, plus: false }); await yenile(); await play(null); await p.js("(()=>{const S=window.__sh;S.kes=1;S.yaz();window.__tst=''})()"); await gez("sunucuya ulaşılamıyor");
    await git("#/", "#app .pcard [data-like]"); const f = await p.js("(()=>{const b=[...document.querySelectorAll('#app .pcard [data-like]')].find(b=>!/true/.test(b.getAttribute('aria-pressed')));if(!b)return '';const o=localStorage.getItem('ir-like')||'[]';b.click();const y=JSON.parse(localStorage.getItem('ir-like')||'[]');return y.find(x=>!JSON.parse(o).includes(x))||''})()"); await bekle(4000); await kap();
    ok("sunucu yok: favori telefonda kalır", !!f && await p.js(`(localStorage.getItem('ir-like')||'').includes(${J(f)})`) && !(await sh("A.veri")).includes(f), String(f).slice(0, 80));
    await jeton(); await p.js("window.__tst='';window.__al=[]"); await dokun(p, "#sheet [data-satin=jeton_40]"); await kadar(async () => /ödeme alınmadı/.test(await toast()), 15000); await ekran("74-sunucusuz-odeme"); ok("sunucu yok: ödeme başlatılmaz, nedeni yazar", /bağlanılamadı, ödeme alınmadı/.test(await toast()) && (await p.js("JSON.stringify(window.__al)")) === "[]", await toast() + " " + await p.js("JSON.stringify(window.__al)")); await kap();
    await p.js("(()=>{const S=window.__sh;S.kes=0;S.yaz();window.dispatchEvent(new Event('online'));DIPBU_TEST.uye.esitle(true)})()"); ok("sunucu gelince: favori hesaba yazılır", await kadar(async () => (await sh("A.veri")).includes(f), 20000));
    await cikis(); await p.js("(()=>{const S=window.__sh;S.kes=1;S.yaz();window.__tst=''})()"); await p.js("void DIPBU_TEST.uye.giris('google','A')"); await kadar(async () => /bağlan|internet/i.test(await toast()), 20000); await ekran("75-sunucusuz-giris"); ok("sunucu yok: giriş olmaz, nedeni yazar", /bağlan|internet/i.test(await toast()) && await p.js("!DIPBU_TEST.uye.durum()"), await toast()); await p.js("(()=>{const S=window.__sh;S.kes=0;S.yaz()})()"); ok("sunucu gelince: giriş yapılır", await giris());

    // İzinlerim ve yasal sayfalar
    await git("#/profil"); await dokun(p, "#app a[href='#/izinler']"); await kadar(() => say("[data-izin]"), 8000); const iz = () => p.js("[(document.querySelector('[data-izin=foto]')||document.body).getAttribute('aria-checked'),localStorage.getItem('ir-foto-izin')].join()"), i0 = await iz(); await dokun(p, "[data-izin=foto]"); const i1 = await iz(); await ekran("76-izinlerim"); await dokun(p, "[data-izin=foto]"); const i2 = await iz();
    ok("İzinlerim: fotoğraf izni verilir ve geri alınır", /^false/.test(i0) && i1 === "true,1" && i2 === "false,0", [i0, i1, i2].join(" → ")); tus("KEYCODE_BACK"); await bekle(1200); ok("İzinlerim: geri tuşu profile döner", await p.js("location.hash") === "#/profil", await p.js("location.hash"));
    const ya = []; for (const [h, re] of [["#/gizlilik", /Veri sorumlusu.*Hakların/], ["#/kosullar", /Satıcı.*Uyuşmazlık/], ["#/iletisim", /@dipbu\.app/], ["#/hakkinda", /Dipbu/]]) { await git(h); const x = await metin(); if (!re.test(x) || /undefined|\[object/.test(x)) ya.push(h + ": " + x.slice(0, 90)); } ok("yasal sayfalar: satıcı, haklar ve iletişim yazar", !ya.length, ya.join(" · "));

    // Dipbu AI: klavye açıkken yazma alanı görünür, geri tuşu klavyeyi kapatır (küçük ekranda da)
    await git("#/ai"); if (await say("[data-aiyeni]")) { await dokun(p, "[data-aiyeni]"); await bekle(1200); } const kut = "[data-aiform] textarea,[data-aiform] input"; await ekran("77-ai-bos"); await dokun(p, kut); await bekle(1800); await p.gonder("Input.insertText", { text: "Yazlık elbise öner" }); await bekle(500); await ekran("78-ai-klavye");
    const g = JSON.parse(await p.js("(()=>{const v=visualViewport,e=document.querySelector('[data-aiform] textarea,[data-aiform] input').getBoundingClientRect(),s=[...document.querySelectorAll('[data-aiform] [type=submit]')].pop().getBoundingClientRect(),u=document.elementFromPoint(e.x+e.width/2,e.y+e.height/2);return JSON.stringify({h:Math.round(v.height+v.offsetTop),alt:Math.round(Math.max(e.bottom,s.bottom)),ust:Math.round(e.top),en:Math.round(s.right-innerWidth),kutu:!!(u&&u.closest('[data-aiform]'))})})()"));
    ok("Dipbu AI: klavye açıkken yazı kutusu ve gönder düğmesi görünür", g.alt <= g.h + 1 && g.ust >= 0 && g.en <= 0 && g.kutu, J(g)); await klavyeKapat(); await p.js("(()=>{const e=document.querySelector('[data-aiform] textarea,[data-aiform] input');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await cikis();
  } finally {
    await p.gonder("Page.removeScriptToEvaluateOnNewDocument", { identifier: (kanca.result || kanca).identifier });
    await p.js(`(()=>{const y=JSON.parse(${J(yedek)});localStorage.clear();Object.keys(y).forEach(k=>{if(k!=="__yedek")localStorage.setItem(k,y[k])});sessionStorage.removeItem("__sh");setTimeout(()=>location.reload(),50)})()`); await bekle(3500); await kadar(() => say("#app .pcard"), 40000); await kap();
  }
}
