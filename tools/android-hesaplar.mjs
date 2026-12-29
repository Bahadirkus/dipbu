/* A hesabı → çıkış → girişsiz → B hesabı → yeniden A hesabı, ve Plus'ın hesaplar arasında taşınması. Android emülatöründe, sunucu yerine
   uygulamanın içindeki taklitle: gerçek hesap açılmaz, gerçek satın alma yapılmaz. A'nın her bilgisinde tanınan bir sözcük vardır; çıkıştan sonra
   bu sözcükler ne ekranda ne telefonun kayıtlarında ne de B'nin hesabında bulunabilir. Bütün kişiler ve adresler uydurmadır. */
export const SUNUCU = `(()=>{ if(window.__sh)return; const f=window.fetch, AN="__sh", bos=(ad,ep)=>({ad,ep,veri:{},surum:1,soh:[],sohS:1,jeton:0,plus:false});
  let S; try{S=JSON.parse(sessionStorage.getItem(AN))}catch(e){} S=window.__sh=S||{A:Object.assign(bos("Ayça","ayca@example.com"),{jeton:83,plus:true}),B:Object.assign(bos("Baran","baran@example.com"),{jeton:2}),cagri:[],tasi:0,agYok:0};
  const yaz=()=>sessionStorage.setItem(AN,JSON.stringify(S)); S.yaz=yaz; Object.defineProperty(S,"yaz",{enumerable:false,value:yaz});
  const Y=(o,s)=>{yaz();return Promise.resolve(new Response(JSON.stringify(o),{status:s||200,headers:{"content-type":"application/json"}}))};
  const hak=h=>h?{uye:true,plus:h.plus,plusBitis:h.plus?Date.now()+2e9:0,plusUrun:h.plus?h.urun||"plus_aylik":"",plusYer:h.plus?"android":"",avatarDolu:h.dolu&&!h.plus?true:undefined,jeton:0,manken:{kalan:h.jeton,sinir:h.plus?100:3,ek:0,yenilenme:Date.now()+4e8},foto:{kalan:50,sinir:50,yenilenme:Date.now()+4e7},odeme:true}
    :{uye:false,plus:false,jeton:0,manken:{kalan:0,sinir:0,ek:0,yenilenme:Date.now()+4e8},foto:{kalan:5,sinir:5,yenilenme:Date.now()+4e7},odeme:true};
  window.fetch=function(u,o){const a=String(u&&u.url||u); if(!/dipbu\\.app\\/api\\//.test(a))return f.apply(this,arguments);
    const m=(o&&o.method||"GET").toUpperCase(),y=a.replace(/^https:\\/\\/[^/]+(\\/api)?/,"").split("?")[0],g=()=>{try{return JSON.parse(o.body)}catch(e){return {}}},H=o&&o.headers||{},k=String(H.authorization||H.Authorization||"").replace("Bearer oturum-",""),h=S[k]||null; if(S.kes)return Promise.reject(new TypeError("Failed to fetch")); S.cagri.push(k+" "+m+" "+y); if(S.cagri.length>400)S.cagri.shift();
    if(y==="/uye/giris"){const t=S[g().token];return Y({oturum:"oturum-"+g().token,uye:{ad:t.ad,eposta:t.ep,saglayici:"google"},hak:{durum:hak(t)}})}
    if(/^\\/uye\\//.test(y)&&!h)return Y({hata:"Oturum geçersiz.",oturum:false},401);
    if(y==="/uye/veri"){if(m==="GET")return Y({veri:h.veri,surum:h.surum,uye:{ad:h.ad,eposta:h.ep,saglayici:"google"}}); const b=g(); if(b.taban!==h.surum)return Y({cakisma:true,veri:h.veri,surum:h.surum},409); h.veri=b.veri;if(S.eski){delete h.veri.sepet;delete h.veri.siparis}h.surum++;return Y(S.eski?{surum:h.surum}:{surum:h.surum,sepet:h.veri.sepet?1:0,siparis:h.veri.siparis?1:0,adres:h.veri.adres?1:0})}
    if(y==="/uye/sohbet"){const b=g(),gel=(b.yaz||[]).map(x=>x.id); h.soh=h.soh.filter(x=>!gel.includes(x.id)&&!(b.sil||[]).includes(x.id)).concat(b.yaz||[]); h.sohS++; return Y({surum:h.sohS,yaz:h.soh.filter(x=>!gel.includes(x.id)),sil:b.sil||[]})}
    if(y==="/hak/geriyukle"){const b=g(); S.sor=(S.sor||[]).concat(b.sor?"sor":"tasi"); if(S.bitti)return Y({hata:"Aboneliğinin süresi bitmiş. Yeniden Plus'a geçebilirsin.",bitti:true},400); if(b.sor)return Y({hata:"Dipbu Plus başka bir Dipbu hesabında açık.",baska:true,hesap:"a***@example.com"},400); S.A.plus=false;h.plus=true;h.jeton=100;return Y({durum:hak(h),sayi:1})}
    if(y==="/hak/satin"){const b=g();S.satis=(S.satis||[]).concat(b.urun);if(/^plus/.test(b.urun)){h.plus=true;h.urun=b.urun}else h.jeton+=+b.urun.split("_")[1];return Y({durum:hak(h)})}
    if(y==="/manken"&&m==="POST"){const b=g();if(b.varsa)return Y({});if(h&&b.avatar){const n=2;if(h.jeton<n)return Y({limit:true,tur:"manken",odeme:true,hata:"Jetonun bitti.",durum:hak(h)},429);h.jeton-=n;S.kendinde=(S.kendinde||0)+1;return Y({resim:(window.DIPBU_TEST_RESIM||location.origin+"/assets/icon-512.png"),kullanilan:(b.urunler||[]).map(x=>x.img),yeni:true,hak:hak(h)})}if(!h||h.jeton<1)return Y({limit:true,odeme:true,hata:"Jetonun bitti.",durum:hak(h)},429);return Y({hata:"Görsel oluşturulamadı."},502)}
    if(y.indexOf("/hak")===0)return Y(hak(h));
    if(y==="/avatar"||y.indexOf("/avatar/")===0)return Y({ok:true});
    if(y==="/bildir"||y.indexOf("/bildirim")===0)return Y({ok:true,l:[]});
    if(y==="/uye/galeri")return Y({l:h.gal||[]});
    if(/^\\/uye\\//.test(y))return Y({hata:"yok"},404);   // uydurma oturumla gerçek sunucuya gidilmez
    return f.apply(this,arguments)};
  // Görsellerim'deki görselin adresi gerçek sunucuda yok: yerine düz bir görsel konur
  window.addEventListener("error",e=>{const i=e.target;if(i&&i.tagName==="IMG"&&/\\/manken\\/0{24}/.test(i.src)){e.stopImmediatePropagation();const c=document.createElement("canvas");c.width=60;c.height=80;const g=c.getContext("2d");g.fillStyle="#bbb";g.fillRect(0,0,60,80);i.src=c.toDataURL()}},true); })()`;
const A_IZ = "ayça|ayca@|nilüfer|papatya|mor yağmurluk|avatar-ayca|5321234567", B_IZ = "baran|kerem";

export async function hesaplar({ p, ok, ekran, bekle, kadar, dokun, git, yaz, say, kap, tus }) {
  const J = JSON.stringify, sh = k => p.js("JSON.stringify(window.__sh." + k + ")"), durum = () => p.js("(DIPBU_TEST.uye.durum()||{}).eposta||''");
  const sayfa = () => p.js("((document.querySelector('#sheet')||{}).innerText||'').replace(/\\s+/g,' ')"), kod = await p.js("fetch('assets/app.js').then(r=>r.text()).then(t=>['data-plus-tasi'].filter(x=>t.includes(x)).join())");
  await p.gonder("Page.enable"); const kanca = await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: "window.DIPBU_TEST={};" + SUNUCU });
  const yenile = async () => { await p.js("void setTimeout(()=>location.reload(),50)"); await bekle(3500); await kadar(() => p.js("!!(window.DIPBU_TEST&&DIPBU_TEST.uye)&&document.querySelectorAll('#app .pcard').length>0"), 40000); await bekle(1500); await kap(); };
  const giris = async k => { await p.js(`void DIPBU_TEST.uye.giris('google',${J(k)})`); await kadar(async () => (await durum()) === (k === "A" ? "ayca@example.com" : "baran@example.com"), 15000); await bekle(3500); await kap(); };
  const cikis = async () => { await git("#/profil"); await dokun(p, "[data-uye-cikis]"); const c0 = Date.now(); await kadar(() => p.js("!DIPBU_TEST.uye.durum()||!!document.querySelector('#sheet [data-uye-cikis]')"), 9000); console.log("    çıkış cevabı: " + (Date.now() - c0) + " ms · " + await p.js("location.hash+' · düğme '+((document.querySelector('#app [data-uye-cikis]')||{}).disabled)+' · pencere: '+((document.querySelector('#sheet')||{}).innerText||'yok').replace(/\\s+/g,' ').slice(0,120)")); await bekle(600); if (await say("#sheet [data-uye-cikis]")) await dokun(p, "#sheet [data-uye-cikis]"); await kadar(() => p.js("!DIPBU_TEST.uye.durum()"), 15000); await bekle(2500); await kap(); };
  // Telefonun kayıtlarında ve ekranlarda aranan sözcük: bulunduğu yerlerin listesi döner
  const kayitta = (iz, ek = []) => p.js(`(()=>{const r=new RegExp(${J(iz)},"i"),e=${J(ek)},l=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),v=localStorage.getItem(k)||"";if(r.test(v.toLocaleLowerCase("tr"))||r.test(v)||e.some(x=>v.includes(x)))l.push(k)}for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i),v=sessionStorage.getItem(k)||"";if(k!=="__sh"&&(r.test(v)||e.some(x=>v.includes(x))))l.push("oturum:"+k)}return l.join(" ")})()`);
  const metin = () => p.js("(()=>{const a=document.getElementById('app');return (a.innerText+' '+[...a.querySelectorAll('input,textarea,select')].filter(e=>e.type!=='checkbox'&&e.type!=='radio').map(e=>e.value).join(' ')).replace(/\\s+/g,' ')})()");
  const EKRAN = ["#/", "#/profil", "#/adres", "#/favoriler", "#/favoriler?s=kombin", "#/sepet", "#/ara", "#/ai", "#/bildirimler", "#/gorseller"];
  const gez = async (iz, ad) => { const re = new RegExp(iz, "i"), l = [], g = {}; for (const h of EKRAN) { await git(h); await bekle(400); if (h === "#/ara") { await dokun(p, "#pq"); await bekle(1000); } if (h === "#/gorseller") { await bekle(1500); await p.js("[...document.querySelectorAll('.gal-g')].forEach(e=>e.append(' '+e.getAttribute('aria-label')))"); } let t = await metin(); if (h === "#/ara") await p.js("document.activeElement.blur()"); if (h === "#/ai") { if (await say("[data-aiyeni]")) { await dokun(p, "[data-aiyeni]"); await bekle(1200); } } if (h === "#/ai" && await say("[data-sohbetler]")) { await dokun(p, "[data-sohbetler]"); await bekle(1200); t += " " + await sayfa(); await kap(); } g[h] = t; const m = re.exec(t.toLocaleLowerCase("tr")) || re.exec(t); if (m) l.push(h + " «" + m[0] + "»"); if (/profil|favoriler$|sepet|gorseller/.test(h)) await ekran(ad + h.replace(/\W+/g, "-")); } return { l, g }; };

  await p.js("localStorage.setItem('__yedek',JSON.stringify(Object.assign({},localStorage)));localStorage.removeItem('ir-uye');localStorage.removeItem('ir-hak')"); await p.js("sessionStorage.removeItem('__sh')"); const yedek = await p.js("localStorage.getItem('__yedek')");
  try {
    // Temiz başlangıç: önceki bölümlerin bilgisi karışmasın
    await p.js("['ir-addr','ir-kisiler','ir-fav','ir-like','ir-likep','ir-saved','ir-kombinler','ir-sohbet','ir-sohbet-es','ir-ai','ir-cart','ir-recent','ir-seenp','ir-taste','ir-alarm','ir-swiped','ir-bil','__yedek'].forEach(k=>localStorage.removeItem(k))"); await yenile();
    const ilk = JSON.parse(await p.js("JSON.stringify(Object.keys(localStorage).sort())"));
    await p.js("(()=>{const S=window.__sh;S.A.gal=[{id:'0'.repeat(24)+'0000000a',at:Date.now(),tur:'manken',u:{id:'x1',s:'koton',p:'elbise',u:'https://www.koton.com/x',n:'Papatya desenli elbise',b:'Koton'}}];S.yaz()})()");
    await giris("A"); ok("hesaplar: A girer", (await durum()) === "ayca@example.com");
    // A'nın bilgileri, uygulamanın kendi kayıt biçiminde; sayfa yenilenince uygulama bunları okuyup hesaba yazar
    const u = JSON.parse(await p.js("JSON.stringify((window.DEALS||[]).filter(x=>x.u&&x.img&&x.sz&&x.sz.length&&!x.yok).slice(0,2).map(x=>({u:x.u,sz:x.sz[0],eff:x.eff})))")), URUN = u.map(x => x.u);
    await p.js(`(()=>{const s=(k,v)=>localStorage.setItem(k,JSON.stringify(v)),t=Date.now(),U=${J(u)};
      s("ir-addr",{s:2,v:"a1",ep:["ayca@example.com"],l:[{id:"a1",ad:"Ayça",soyad:"Deneme",eposta:"ayca@example.com",tel:"5321234567",il:"İstanbul",ilce:"Kadıköy",mahalle:"Caferağa",adres:"Papatya Sokak No 7",pk:"",izin:1}]});
      s("ir-kisiler",[{id:"kayca1",ad:"Nilüfer",k:"kadin",g:["g:M"],a:["a:38"],c:[],m:[],boy:170,kilo:62,av:{t:"avatar-ayca",cins:"kadin"}}]);
      s("ir-fav",[U[0].u]);s("ir-like",[U[0].u]);s("ir-likep",{[U[0].u]:U[0].eff});s("ir-seenp",[U[0].u,U[1].u]);s("ir-recent",["mor yağmurluk"]);s("ir-cart",[{u:U[1].u,sz:U[1].sz}]);
      s("ir-kombinler",[{id:"kmbayca",t:"Ayçanın davet kombini",cins:"kadin",butce:0,at:t,slotlar:[{pc:{kategori:"elbise",renk:"siyah",arama:"siyah elbise",ana:true},kilit:false,u:U[0].u,n:"Elbise",f:900}]}]);
      s("ir-sohbet",[{id:"sayca1",t:"Ayçanın düğün sohbeti",at:t,g:t,y:1,m:[{r:"k",t:"Ayça için düğün kombini"},{r:"a",t:"Kombini kurdum."}],bil:{},kb:null,ist:"",stil:""}]);
      s("ir-alarm",[{s:"koton",b:"g:M",k:"kadin",t}]);})()`);
    await yenile(); await kadar(async () => /Nilüfer/.test(await sh("A.veri")) && /sayca1/.test(await sh("A.soh")), 20000);
    const a1 = await gez(A_IZ, "60-A"); const g = a1.g;
    ok("hesaplar: profilde giriş yöntemi yazmaz", !/(Google|Apple) ile giriş/i.test(g["#/profil"]), g["#/profil"].replace(/\s+/g, " ").slice(0, 120));
    ok("hesaplar: A'nın bilgileri A'dayken görünür", /Ayça/.test(g["#/profil"]) && /Nilüfer/.test(g["#/profil"]) && /papatya/i.test(g["#/adres"]) && /Ayçanın/.test(g["#/favoriler?s=kombin"]) && /mor yağmurluk/.test(g["#/ara"]) && /Ayçanın düğün/.test(g["#/ai"]), JSON.stringify({adres:g["#/adres"].slice(-160),kombin:g["#/favoriler?s=kombin"].slice(0,200),ara:g["#/ara"].slice(0,200),ai:g["#/ai"].slice(-200)}));
    ok("hesaplar: A'nın görseli Görsellerim'de", /papatya/i.test(g["#/gorseller"]), g["#/gorseller"].slice(0, 120));
    ok("hesaplar: A'nın kişileri, favorisi, kombini ve sohbeti hesabına yazılır", ["Nilüfer", "avatar-ayca", "kmbayca", URUN[0]].every(x => a1 && x) && /Nilüfer/.test(await sh("A.veri")) && /avatar-ayca/.test(await sh("A.veri")) && /kmbayca/.test(await sh("A.veri")) && (await sh("A.veri")).includes(URUN[0]) && /sayca1/.test(await sh("A.soh")));
    // Çıkmadan hemen önce yapılan değişiklik de hesaba gitmeli
    await git("#/", "#app .pcard [data-like]"); const son = await p.js("(()=>{const b=[...document.querySelectorAll('#app .pcard [data-like]')].find(b=>!/true/.test(b.getAttribute('aria-pressed')));if(!b)return '';const o=JSON.parse(localStorage.getItem('ir-like')||'[]');b.click();return (JSON.parse(localStorage.getItem('ir-like')||'[]').find(x=>!o.includes(x)))||''})()"); await bekle(150); await p.js("document.querySelectorAll('#sheet [data-close-sheet]').forEach(b=>b.click())"); await cikis();
    ok("hesaplar: çıkmadan hemen önceki favori hesaba yazılır", son && (await sh("A.veri")).includes(son), String(son).slice(0, 90));
    const hesapta = await sh("A.veri"); ok("hesaplar: çıkış hesaptaki bilgiyi silmez", /Nilüfer/.test(hesapta) && /avatar-ayca/.test(hesapta) && /kmbayca/.test(hesapta) && hesapta.includes(URUN[0]) && /sayca1/.test(await sh("A.soh")));

    // Girişsiz: ne ekranda ne telefonda
    const URUNLER = URUN.concat(son || []), k1 = await kayitta(A_IZ, URUNLER), e1 = await gez(A_IZ, "61-girissiz"); ok("hesaplar: çıkınca telefonda A'nın bilgisi kalmaz", !k1, k1); ok("hesaplar: çıkınca hiçbir ekranda A'nın bilgisi görünmez", !e1.l.length, e1.l.join(" · "));
    ok("hesaplar: çıkınca Görsellerim boş, giriş ister", /Giriş yap/.test(e1.g["#/gorseller"]) && !await say(".gal-g"), e1.g["#/gorseller"].slice(0, 120));
    const art = ["ir-hak", "ir-uye", "ir-alarm", "ir-taste", "ir-bil"].filter(k => !ilk.includes(k)), kalan = await p.js(`${J(art)}.filter(k=>{const v=localStorage.getItem(k);return v&&!/^(null|\\[\\]|\\{\\})$/.test(v)&&!(k==="ir-hak"&&!/"uye":true/.test(v))&&!(k==="ir-uye"&&v==="null")&&!(k==="ir-taste"&&/"c":\\{\\},"b":\\{\\}/.test(v))&&!(k==="ir-bil"&&/"l":\\[\\]/.test(v))}).join(" ")`); ok("hesaplar: çıkınca Plus, jeton, alarm ve bakılanlardan öğrenilen kalmaz", !kalan, kalan);
    ok("hesaplar: çıkınca sepet ve favoriler boş", !/\d+ ürün/.test(e1.g["#/sepet"]) && /Ürünler\s*0/.test(e1.g["#/favoriler"]), e1.g["#/favoriler"].slice(0, 60) + " · " + e1.g["#/sepet"].slice(0, 80));
    await yenile(); const e2 = await gez(A_IZ, "62-acilis"); ok("hesaplar: uygulama yeniden açılınca da A'dan iz yok", !e2.l.length && !await kayitta(A_IZ, URUNLER), e2.l.join(" · "));

    // B hesabı
    // B'nin hesabında üç favori, yalnız adresleriyle: ana listede olmayan, yalnız mağaza dosyalarında duran ürünler (yeni telefonda böyle iner)
    const uzak = []; for (const d of ["koton-elbise", "hotic-bot", "puma-tisort"]) try { const w = {}; new Function("window", await (await fetch("https://dipbu.app/data/katalog/" + d + ".js")).text())(w); const k = Object.values(w.KATALOG)[0], hepsi = k.r.map(a => k.ub + a[3]), v = await p.js(`(()=>{const s=new Set((window.DEALS||[]).map(x=>x.u));return ${J(hepsi.slice(-60))}.find(u=>!s.has(u))||''})()`); if (v) uzak.push(v); } catch (e) { console.log("    " + d + ": " + e.message); }
    await p.js(`(()=>{const S=window.__sh;S.B.veri={like:${J(uzak)},kisiler:[{id:'kbaran',ad:'Kerem',k:'erkek',g:['L'],a:[],c:[],m:[]}]};S.B.surum++;S.yaz()})()`); await giris("B"); const b = await gez(A_IZ, "63-B");
    await git("#/favoriler"); await kadar(async () => await say("#app .pcard") >= uzak.length, 60000); await bekle(1500); await ekran("63b-uzak-favori"); const uf = await metin(), un = await say("#app .pcard");
    ok("hesaplar: hesaptan yalnız adresiyle gelen favoriler görünür, \"listede değil\" yazmaz", uzak.length > 0 && un === uzak.length && !/listede değil|yüklenemedi/.test(uf) && new RegExp("Ürünler\\s*" + uzak.length).test(uf), un + "/" + uzak.length + " · " + uf.slice(0, 260));
    ok("hesaplar: B kendi bilgisini görür", /Baran/.test(b.g["#/profil"]) && /Kerem/.test(b.g["#/profil"]), b.g["#/profil"].slice(0, 160)); ok("hesaplar: B'de A'nın hiçbir bilgisi görünmez", !b.l.length, b.l.join(" · "));
    ok("hesaplar: B'nin Görsellerim'i boş", /Henüz görselin yok/.test(b.g["#/gorseller"]), b.g["#/gorseller"].slice(0, 120));
    const bv = await sh("B"); ok("hesaplar: A'nın bilgisi B'nin hesabına yazılmaz", !new RegExp(A_IZ, "i").test(bv) && !URUNLER.some(x => bv.includes(x)), bv.slice(0, 200)); ok("hesaplar: B'de A'nın Plus'ı ve jetonu görünmez", !/83/.test(b.g["#/profil"].slice(0, 200)) && await p.js("!(DIPBU_TEST.hak.durum()||{}).plus"), b.g["#/profil"].slice(0, 120));

    // Plus başka Dipbu hesabında: önce sorulur, onaylanınca taşınır
    if (/plus-tasi/.test(kod)) {
      await p.js("(()=>{const S=Capacitor.Plugins.DipbuSatin,l=async()=>({islemler:[{urun:'plus_aylik',islem:'GPA.deneme',belirtec:'deneme'}]});S.geriYukle=l;S.sahip=l})()");
      const ac = async () => { await git("#/profil"); await dokun(p, "[data-satin-geri]"); return kadar(() => say("#sheet [data-plus-tasi]"), 15000); };
      const v = await ac(); await bekle(600); await ekran("64-plus-tasi"); const t = await sayfa(); ok("Plus başka hesapta: hangi hesapta olduğu yazar, sorulmadan taşınmaz", v > 0 && /başka hesab/i.test(t) && /example\.com/.test(t) && /Google Play/.test(t) && !/App Store/.test(t) && (await sh("sor")) === '["sor"]', t.slice(0, 200));
      tus("KEYCODE_BACK"); await bekle(1200); ok("Plus taşıma: geri tuşu yalnız pencereyi kapatır, Plus A'da kalır", !await say("#sheet [data-plus-tasi]") && /profil/.test(await p.js("location.hash")) && (await sh("A.plus")) === "true");
      await ac(); await bekle(600); await dokun(p, "#sheet [data-plus-tasi]"); await kadar(() => p.js("!!(DIPBU_TEST.hak.durum()||{}).plus"), 15000); await bekle(1500); await git("#/profil"); await ekran("65-plus-tasindi");
      ok("Plus taşıma: onaylanınca bu hesapta açılır, ötekinde kapanır", (await sh("A.plus")) === "false" && (await sh("B.plus")) === "true" && await p.js("!!(DIPBU_TEST.hak.durum()||{}).plus") && !await say("#sheet [data-plus-tasi]"), (await yaz()).slice(0, 120));
    } else console.log("    DENENMEDİ: Plus taşıma penceresi bu sürümde yok");
    await cikis(); const k3 = await kayitta(B_IZ); ok("hesaplar: B çıkınca telefonda B'nin bilgisi kalmaz", !k3, k3);

    // Yeniden A
    await giris("A"); await bekle(1500); const r = await gez(B_IZ, "66-yeniden-A"), y = r.g;
    ok("hesaplar: A dönünce kişileri, favorisi, kombini ve sohbeti geri gelir", /Ayça/.test(y["#/profil"]) && /Nilüfer/.test(y["#/profil"]) && /Ayçanın/.test(y["#/favoriler?s=kombin"]) && /Ayçanın düğün/.test(y["#/ai"]) && /Ürünler\s*[1-9]/.test(y["#/favoriler"]), y["#/favoriler"].slice(0, 70) + " · " + y["#/profil"].slice(0, 160));
    ok("hesaplar: A dönünce görseli geri gelir", /papatya/i.test(y["#/gorseller"]), y["#/gorseller"].slice(0, 100)); ok("hesaplar: A dönünce avatarı kişisinde durur", /avatar-ayca/.test(await p.js("localStorage.getItem('ir-kisiler')||''"))); ok("hesaplar: A'da B'nin bilgisi görünmez", !r.l.length && !await kayitta(B_IZ), r.l.join(" · "));
    if (/plus-tasi/.test(kod)) ok("hesaplar: Plus taşındıktan sonra A'da kapalı görünür", await p.js("!(DIPBU_TEST.hak.durum()||{}).plus"));
    ok("hesaplar: A dönünce özel alarmı geri gelir", /"koton"/.test(await p.js("localStorage.getItem('ir-alarm')||''")) && /g:M/.test(await sh("A.veri")));
    console.log("    A dönünce geri gelen: adres " + /papatya/i.test(y["#/adres"]) + " · sepet " + (await p.js("(JSON.parse(localStorage.getItem('ir-cart')||'[]')).length")) + " · son arama " + /mor yağmurluk/.test(y["#/ara"]) + " · alarm " + (await p.js("(JSON.parse(localStorage.getItem('ir-alarm')||'[]')).length")));
    // A girişliyken: adres ve sepet yalnız telefonda durur. Aynı hesapla yeniden girilince hiçbiri silinmez, başka hesapla girilince hiçbiri kalmaz
    const doldur = async () => { await p.js(`(()=>{const s=(k,v)=>localStorage.setItem(k,JSON.stringify(v)),U=${J(u)};s("ir-addr",{s:2,v:"a1",ep:["ayca@example.com"],l:[{id:"a1",ad:"Ayça",soyad:"Deneme",eposta:"ayca@example.com",tel:"5321234567",il:"İstanbul",ilce:"Kadıköy",mahalle:"Caferağa",adres:"Papatya Sokak No 7",pk:"",izin:1}]});s("ir-recent",["mor yağmurluk"]);s("ir-cart",[{u:U[1].u,sz:U[1].sz}]);})()`); await yenile(); };
    const varMi = async () => JSON.parse(await p.js(`(()=>{const g=k=>localStorage.getItem(k)||"";return JSON.stringify({adres:/Papatya Sokak/.test(g("ir-addr")),kisi:/Nilüfer/.test(g("ir-kisiler"))&&/avatar-ayca/.test(g("ir-kisiler")),favori:g("ir-like").includes(${J(URUN[0])}),kombin:/kmbayca/.test(g("ir-kombinler")),sepet:g("ir-cart").includes(${J(URUN[1])}),sohbet:/sayca1/.test(g("ir-sohbet")),arama:/mor yağmurluk/.test(g("ir-recent"))})})()`)), hepsi = o => Object.values(o).every(Boolean), ozet = o => JSON.stringify(o).replace(/"/g, "");
    const sunucuda = async () => { const t = await sh("A"); return /Nilüfer/.test(t) && /avatar-ayca/.test(t) && /kmbayca/.test(t) && /sayca1/.test(t) && t.includes(URUN[0]); };
    await doldur(); const v0 = await varMi(); ok("hesaplar, çıkmadan: A'nın bilgileri telefonda", hepsi(v0), ozet(v0));
    await giris("A"); const v1 = await varMi(); ok("hesaplar, çıkmadan: aynı hesapla yeniden girince hiçbir şey silinmez", hepsi(v1) && await sunucuda(), ozet(v1)); await git("#/profil"); await ekran("67-ayni-hesap");
    // Oturum kendiliğinden düşer (sunucu 401 der), aynı hesapla girilir
    await p.js("(()=>{const u=JSON.parse(localStorage.getItem('ir-uye'));u.oturum='oturum-gecersiz';localStorage.setItem('ir-uye',JSON.stringify(u))})()"); await yenile(); const dustu = await kadar(() => p.js("!DIPBU_TEST.uye.durum()&&!!localStorage.getItem('ir-sahip')"), 20000);
    const v2 = await varMi(); ok("hesaplar, oturum düşünce: hesap kapanır, bilgiler durur", !!dustu && hepsi(v2), ozet(v2)); await giris("A"); const v3 = await varMi(); ok("hesaplar, oturum düşünce: aynı hesapla girince hiçbir şey silinmez", (await durum()) === "ayca@example.com" && hepsi(v3) && await sunucuda(), ozet(v3));
    // Çıkış yapmadan B hesabı
    ok("hesaplar, çıkmadan: B'den önce A açık", (await durum()) === "ayca@example.com"); await giris("B"); const kB = await kayitta(A_IZ, URUN), gB = await gez(A_IZ, "68-cikmadan-B"), sB = await sh("B");
    ok("hesaplar, çıkmadan başka hesap: B açılır, kendi bilgisini görür", /Baran/.test(gB.g["#/profil"]) && /Kerem/.test(gB.g["#/profil"]), gB.g["#/profil"].slice(0, 160)); ok("hesaplar, çıkmadan başka hesap: telefonda A'nın bilgisi kalmaz", !kB, kB); ok("hesaplar, çıkmadan başka hesap: hiçbir ekranda A'nın bilgisi görünmez", !gB.l.length, gB.l.join(" · "));
    ok("hesaplar, çıkmadan başka hesap: A'nın bilgisi B'nin hesabına yazılmaz", !new RegExp(A_IZ, "i").test(sB) && !URUN.some(x => sB.includes(x)), sB.slice(0, 160)); ok("hesaplar, çıkmadan başka hesap: A'nın hesabındakiler durur", await sunucuda());
    await cikis(); const k4 = await kayitta(A_IZ + "|" + B_IZ, URUN); ok("hesaplar, çıkmadan başka hesap: sonra çıkınca telefonda iz kalmaz", !k4, k4);
  } finally {
    await p.gonder("Page.removeScriptToEvaluateOnNewDocument", { identifier: (kanca.result || kanca).identifier });
    await p.js(`(()=>{const y=JSON.parse(${J(yedek)});localStorage.clear();Object.keys(y).forEach(k=>{if(k!=="__yedek")localStorage.setItem(k,y[k])});sessionStorage.removeItem("__sh");setTimeout(()=>location.reload(),50)})()`); await bekle(3500); await kadar(() => say("#app .pcard"), 40000); await kap();
  }
}

/* İki parmakla yakınlaştırma: gerçek dokunma olaylarıyla. Görsel büyür, bırakınca yerine döner, açık pencere kapanmaz */
export async function ikiParmak({ p, bekle, kadar }, sec) {
  const J = JSON.stringify, d = (type, n) => p.gonder("Input.dispatchTouchEvent", { type, touchPoints: n.map((a, i) => ({ x: a[0], y: a[1], id: i })) });
  const r = JSON.parse(await p.js(`(()=>{const e=[...document.querySelectorAll(${J(sec)})].find(e=>e.getClientRects().length&&e.getBoundingClientRect().width>80);if(!e)return "null";e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect(),t=Math.max(r.top,60),b=Math.min(r.bottom,innerHeight-60);return JSON.stringify({x:Math.min(innerWidth,Math.max(0,r.left))/2+Math.min(innerWidth,r.right)/2,y:(t+b)/2,pencere:!!document.querySelector("#sheet .sheet")})})()`)); if (!r) return { ok: false, not: "görsel yok" };
  await bekle(500); const klon = () => p.js("(()=>{const k=document.querySelector('.zoom-klon');return k?+((/scale\\(([\\d.]+)/.exec(k.style.transform)||[0,1])[1]):0})()");
  await d("touchStart", [[r.x - 40, r.y]]); await d("touchStart", [[r.x - 40, r.y], [r.x + 40, r.y]]); await bekle(120); for (const m of [55, 75, 100]) { await d("touchMove", [[r.x - m, r.y], [r.x + m, r.y]]); await bekle(120); }
  const buyuk = await kadar(async () => { const k = await klon(); return k > 1.5 ? k : 0; }, 3000, 150); await d("touchEnd", []); const dondu = await kadar(() => p.js("!document.querySelector('.zoom-klon,.zoom-perde')"), 5000, 200);
  const pencere = await p.js("!!document.querySelector('#sheet .sheet')"), gorunur = await p.js(`[...document.querySelectorAll(${J(sec)})].every(e=>e.style.visibility!=="hidden")`);
  return { ok: !!(buyuk && dondu && gorunur && pencere === r.pencere), not: "büyüdü " + buyuk + " · döndü " + !!dondu + " · pencere " + pencere };
}
