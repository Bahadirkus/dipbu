/* Girişli bölümler emülatörde: hesap, eşitleme, avatar (yüz tarama), Kendinde gör, Mankende gör, jeton bitince.
   Gerçek hesap açılmaz ve ücretli görsel üretilmez: sunucunun yanıtları uygulamanın içinde verilir, ekranların kendisi denenir.
   Yüz taramasında önce telefonun kamerası açılır; sonra kameranın yerine günün kombinindeki yapay zekâ mankeninin yüzü verilir (gerçek kişi yok). */
import { ikiParmak } from "./android-hesaplar.mjs";
// data/gorsel/eksik.js yerine: "yok" = dosya inmedi, "liste" = ayakkabı dışındaki bütün Slazenger ürünlerinin fotoğrafı eksik
const EKSIK = `(()=>{const h=document.head,a=h.appendChild.bind(h);window.__ek={mod:'yok',n:0};h.appendChild=e=>{if(e.tagName!=='SCRIPT'||!/gorsel\\/eksik\\.js/.test(e.src))return a(e);const m=__ek.mod;if(m==='liste'){const l=[];const al=(x,k)=>{if(/slazenger/.test(x.img||'')&&(x.p||k)!=='ayakkabi')l.push(new URL(x.img).toString())};(window.DEALS||[]).forEach(x=>al(x));Object.keys(window.KATALOG||{}).forEach(k=>(KATALOG[k]._x||[]).forEach(x=>al(x,k.split('|')[1])));window.GORSEL_EKSIK=l.concat('https://www.slazenger.com.tr/deneme-1.jpg');__ek.n=l.length}setTimeout(()=>m==='liste'?e.onload():e.onerror(),50);return e}})()`;
const SUNUCU = `(()=>{ if(window.__sn)return; const S=window.__sn={veri:{},surum:1,cagri:[],jeton:100,limit:0,cakisma:0}; const f=window.fetch;
  const Y=(o,s)=>Promise.resolve(new Response(JSON.stringify(o),{status:s||200,headers:{"content-type":"application/json"}}));
  S.hak=()=>({uye:true,plus:true,plusBitis:Date.now()+2e9,manken:{kalan:S.jeton,sinir:100,ek:0,yenilenme:Date.now()+4e8},foto:{kalan:50,sinir:50,yenilenme:Date.now()+4e7},odeme:true});
  S.uyari=[];
  window.fetch=function(u,o){const a=String(u&&u.url||u),g=()=>{try{return JSON.parse(o.body)}catch(e){return {}}}; if(!/dipbu\\.app\\/api\\//.test(a))return f.apply(this,arguments);
    const m=(o&&o.method||"GET").toUpperCase(),y=a.replace(/^https:\\/\\/[^/]+(\\/api)?/,"").split("?")[0]; const kayit=y+" "+m;
    if(y==="/uye/giris"){S.cagri.push(kayit);return Y({oturum:"deneme",uye:{ad:"Deneme",eposta:"deneme@example.com",saglayici:"google"},hak:{durum:S.hak()}})}
    if(y==="/uye/veri"){S.cagri.push(kayit); if(m==="GET")return Y({veri:S.veri,surum:S.surum}); if(S.cakisma){S.cakisma=0;S.surum++;return Y({cakisma:true,veri:S.veri,surum:S.surum},409)} S.veri=g().veri;S.surum++;return Y({surum:S.surum})}
    if(y==="/uye/sohbet"){S.cagri.push(kayit);return Y({sohbetler:[],surum:1,s:1})}
    if(y==="/uye/sil"){S.cagri.push(kayit);return Y({ok:true})}
    if(y.indexOf("/hak")===0){S.cagri.push(kayit);return Y(S.hak())}
    if(y==="/avatar"&&m==="POST"){const b=g();S.cagri.push(kayit);S.kareler=(b.kareler||[]).length;S.kisi=b;return new Promise(r=>setTimeout(r,1500)).then(()=>Y({adaylar:[S.resim,S.resim],etiketler:["Birinci aday","İkinci aday"]}))}
    if(y==="/avatar/sec"){S.cagri.push(kayit);return Y({av:{t:"deneme",cins:S.kisi.cins}})}
    if(y==="/avatar/sil"){S.cagri.push(kayit);return Y({ok:true})}
    if(y==="/manken"&&m==="POST"){const b=g(); if(b.varsa)return Y({}); S.cagri.push(kayit+(b.avatar?" avatar":"")); if(S.limit){S.limit=0;return Y({limit:true,odeme:true,hata:"Jetonun bitti.",durum:S.hak()},429)} if(S.bozuk){S.bozuk=0;return Y({hata:"Görsel oluşturulamadı. Biraz sonra yeniden dene."},502)} S.jeton-=b.avatar?2:1; if(b.gal)S.gal.unshift(Object.assign({id:"0".repeat(24)+(++S.gn).toString(16).padStart(8,"0"),at:Date.now(),tur:b.avatar?"kendinde":"manken"},b.gal)); return new Promise(r=>setTimeout(r,6000)).then(()=>Y({resim:S.resim,kullanilan:(b.urunler||[]).map(x=>x.img),yeni:true,hak:S.hak()}))}
    if(y==="/bildir"){S.cagri.push(kayit);return Y({ok:true})}
    if(y==="/uye/galeri")return Y({l:S.gal});
    if(y==="/uye/galeri/sil"){const b=g();S.gal=S.gal.filter(x=>!(b.idler||[]).includes(x.id));return Y({ok:true})}
    if(/^\\/(uye|avatar)\\//.test(y))return Y({hata:"yok"},404);   // uydurma oturumla gerçek sunucuya gidilmez: 401 dönerse uygulama oturumu kapatır
    return f.apply(this,arguments)};
  // Galerideki görselin adresi gerçek sunucuda yok: yerine örnek görsel konur
  S.gal=[]; S.gn=0; window.addEventListener("error",e=>{const i=e.target; if(i&&i.tagName==="IMG"&&/\\/manken\\/0{24}/.test(i.src)){e.stopImmediatePropagation();i.src=S.resim}},true); })()`;

// Kameranın yerine çizilen yüz: önden, sonra iki yana dönük (yüzün bir yarısı sıkıştırılır)
const YUZ = `(async()=>{ const S=window.__sn,b=await (await fetch(S.resim)).blob(),im=await createImageBitmap(b); const v=await import(new URL("assets/mp/vision_bundle.mjs",location.href).href),fs=await v.FilesetResolver.forVisionTasks(new URL("assets/mp/wasm",location.href).href);
  const F=await v.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:new URL("assets/mp/face_landmarker.task",location.href).href,delegate:"CPU"},runningMode:"IMAGE",numFaces:1});
  let P=null; for(const [x,y,w] of [[.2,0,.6],[.3,0,.4],[.25,.05,.5],[.35,.02,.3],[0,0,1]]){const c=document.createElement("canvas"),W=im.width*w;c.width=720;c.height=720;c.getContext("2d").drawImage(im,im.width*x,im.height*y,W,W,0,0,720,720);const r=F.detect(c);if(r.faceLandmarks&&r.faceLandmarks[0]){const L=r.faceLandmarks[0].map(q=>({x:im.width*x+q.x*W,y:im.height*y+q.y*W}));P={l:Math.min(L[234].x,L[454].x),r:Math.max(L[234].x,L[454].x),t:L[10].y,b:L[152].y,n:L[1].x};break}}
  let sure=""; if(P)for(const d of ["CPU","GPU"])try{const V=await v.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:new URL("assets/mp/face_landmarker.task",location.href).href,delegate:d},runningMode:"IMAGE",numFaces:2}),c=document.createElement("canvas");c.width=720;c.height=960;c.getContext("2d").drawImage(im,P.l-60,P.t-80,(P.r-P.l)+120,((P.r-P.l)+120)*4/3,0,0,720,960);let t=performance.now(),n=0;V.detect(c);const a=performance.now()-t;t=performance.now();n=V.detect(c).faceLandmarks.length;sure+=" · "+d+" ilk "+Math.round(a)+" sonra "+Math.round(performance.now()-t)+" ms, yüz "+n;V.close()}catch(e){sure+=" · "+d+" "+String(e.message||e).slice(0,60)}
  F.close(); if(!P)return "yüz bulunamadı "+im.width+"x"+im.height;
  const c=document.createElement("canvas");c.width=720;c.height=960;const g=c.getContext("2d"),K=window.__yz={yon:0,cx:.5,cy:.45,gen:.3},gen=P.r-P.l;
  const ciz=()=>{const k=720*K.gen/gen,ox=720*K.cx,oy=960*K.cy,my=(P.t+P.b)/2,sol=ox-720*K.gen/2,sag=ox+720*K.gen/2,bur=K.yon?sol+(sag-sol)*(K.yon<0?.16:.84):sol+(sag-sol)*(P.n-P.l)/gen,H=im.height,y0=oy-my*k; g.fillStyle="#c9c9c9";g.fillRect(0,0,720,960);g.filter="brightness(1.15)";
    g.drawImage(im,0,0,P.l,H,sol-P.l*k,y0,P.l*k,H*k);g.drawImage(im,P.l,0,P.n-P.l,H,sol,y0,bur-sol,H*k);g.drawImage(im,P.n,0,P.r-P.n,H,bur,y0,sag-bur,H*k);g.drawImage(im,P.r,0,im.width-P.r,H,sag,y0,(im.width-P.r)*k,H*k);g.filter="none"};
  let son="",no=0;const cizBak=()=>{const h=[K.yon,K.cx,K.cy,K.gen].join();if(h!==son){son=h;ciz()}g.fillStyle=++no%2?"#c8c8c8":"#cacaca";g.fillRect(0,0,4,4)};cizBak();K.saat=setInterval(cizBak,150); navigator.mediaDevices.getUserMedia=async()=>c.captureStream(8); return "hazır "+Math.round(gen)+" px"+sure })()`;

export async function hesap({ p, ok, foto, ekran, bekle, kadar, dokun, git, yaz, say, kap, tus, klavyeKapat }) {
  const J = JSON.stringify, sn = k => p.js("JSON.stringify(window.__sn." + k + ")"), sayfa = () => p.js("(document.querySelector('#sheet.open,#sheet .sheet')||{}).innerText||''").then(t => String(t).replace(/\s+/g, " "));
  // Deneme kancası yalnız sayfa yüklenirken kurulur
  await p.gonder("Page.enable"); const kanca = await p.gonder("Page.addScriptToEvaluateOnNewDocument", { source: "window.DIPBU_TEST={}" }); await p.gonder("Page.reload"); await bekle(3000); await kadar(() => p.js("!!(window.DIPBU_TEST&&DIPBU_TEST.uye)&&!!document.querySelector('#app').children.length"), 30000); await bekle(1500); await kap();
  await p.js(SUNUCU);
  // Günün kombininin görseli: aday ve sonuç görseli olarak kullanılır
  await git("#/", "[data-gkac]"); const resim = await kadar(() => p.js("(()=>{const i=[...document.querySelectorAll('[data-gkac] img')].map(i=>i.currentSrc||i.src).find(u=>/^https/.test(u));return i||''})()"), 15000); await p.js("window.__sn.resim=" + J(resim || "")); console.log("    örnek görsel: " + resim);

  // Hesap: girişte cihazdaki favoriler hesaba yazılır, başka cihazdan gelen kişi iner
  await p.js("window.__sn.veri={}"); await git("#/", "#app .pcard [data-like]"); await p.js("(()=>{const b=[...document.querySelectorAll('#app .pcard [data-like]')].find(b=>!/true/.test(b.getAttribute('aria-pressed')));if(b)b.click()})()"); await bekle(800); await kap(); const f0 = await p.js("(localStorage.getItem('ir-fav')||'').length");
  await p.js("void DIPBU_TEST.uye.giris('google','deneme')"); const g = await kadar(() => p.js("!!(DIPBU_TEST.uye.durum()||{}).oturum"), 10000); const hg = await kadar(() => p.js("(()=>{const t=(document.getElementById('toast')||{}).innerText||'';return /hoş geldin/i.test(t)?t:''})()"), 6000, 200); ok("hesap: girişten sonra yalnız \"hoş geldin\" yazar", hg === "Deneme, hoş geldin.", String(hg)); await bekle(3000); await kap(); await git("#/profil"); await bekle(1200); await ekran("40-hesap-profil"); const pr = await yaz();
  ok("hesap: girişten sonra profil adı ve Plus'ı gösterir", g && /Deneme/.test(pr) && /Plus/.test(pr), pr.slice(0, 200));
  ok("hesap: cihazdaki bilgiler hesaba yazılır", /PUT/.test(await sn("cagri")) && (await sn("veri")).length > 40, (await sn("veri")).slice(0, 160) + " · " + f0);
  await p.js("(()=>{const S=window.__sn,v=JSON.parse(JSON.stringify(S.veri)),k='kisiler';S.kk=k;if(k)v[k]=[...(v[k]||[]),{id:'kuzak',ad:'Uzaktan',k:'kadin',g:[],a:[],c:[],m:[]}];S.veri=v;S.surum++})()"); await p.js("DIPBU_TEST.uye.esitle(true)"); await bekle(1500); await git("#/"); await git("#/profil"); await bekle(800);
  ok("hesap: başka cihazda eklenen kişi bu telefona iner", /Uzaktan/.test(await yaz()), await sn("kk"));

  ok("hesap: girişliyken kupon kutusu durur", await say(".jt-kupon summary") > 0);

  // Avatar: kişi, açık rıza, kamera, tarama, aday seçimi
  await git("#/"); await git("#/kisi/yeni", "#kisi-ad"); await bekle(1000);
  const doldur = async (id, v) => { await dokun(p, "#" + id); await p.gonder("Input.insertText", { text: v }); await bekle(300); };
  await doldur("kisi-ad", "Avatarlı"); await klavyeKapat(); await dokun(p, "[data-av-olustur]"); await bekle(700); ok("avatar: boy ve kilo yokken nedeni yazar", /boyunu ve kilonu/i.test(await p.js("document.body.innerText")));
  await klavyeKapat(); await doldur("kisi-boy", "170"); await doldur("kisi-kilo", "62"); await klavyeKapat(); await dokun(p, "[data-av-olustur]"); await kadar(() => say("[data-av-tara]"), 5000); await ekran("41-avatar-riza"); { const o = JSON.parse(await p.js("(()=>{const s=document.querySelector('#sheet.open,#sheet .sheet')||document.querySelector('#sheet'),b=document.querySelector('[data-av-tara]');b.scrollIntoView({block:'end'});const r=b.getBoundingClientRect(),z=[...document.querySelectorAll('#sheet *,#app *')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=='fixed').length;return JSON.stringify({alt:Math.round(r.bottom),h:innerHeight,sag:Math.round(r.right),w:innerWidth,tasan:z,yazi:(s.innerText||'').replace(/\\s+/g,' ').slice(0,300)})})()")); await foto("g-41b-avatar-riza-alt"); ok("avatar: izin ekranı taşmaz, düğmesine ulaşılır", o.alt <= o.h && o.sag <= o.w && !o.tasan && !/Cloudflare/.test(o.yazi), JSON.stringify(o)); }
  await dokun(p, "[data-av-tara]"); await bekle(700); ok("avatar: rıza kutusu işaretlenmeden tarama başlamaz", !await say("#av-tr") && /açık rıza/i.test(await p.js("document.body.innerText")));
  await dokun(p, "#av-ayd"); await dokun(p, "#av-riza"); await dokun(p, "[data-av-tara]"); const kam = await kadar(() => p.js("(()=>{const v=document.querySelector('#av-video');return !!(v&&v.videoWidth&&v.readyState>=2)&&/çerçeveye al|kameraya/.test(document.querySelector('#av-tr').innerText)})()"), 60000, 500); await bekle(1000); await foto("g-42-yuz-tarama"); const tr = await p.js("((document.querySelector('#av-tr')||document.querySelector('#sheet')||{}).innerText||'').replace(/\\s+/g,' ')");
  ok("avatar: ön kamera ve yüz algılama açılır", kam, tr); const elle = await kadar(() => say("[data-av-elle]"), 60000, 500); // yazı 1 sn durur, yavaş emülatörde soru cevaplanana kadar geçebilir: sayfanın içinde izlenir
  if (elle) { await p.js("(()=>{const e=document.querySelector('#av-tr');window.__ty='';new MutationObserver(()=>{window.__ty+=' | '+e.innerText.replace(/\\s+/g,' ').slice(0,90)}).observe(e,{childList:true,subtree:true,characterData:true})})()"); await dokun(p, "[data-av-elle]"); } ok("avatar: yüz yokken elle çekim nedenini yazar", elle && await kadar(() => p.js("/Yüz algılanamadı/.test(window.__ty)"), 40000, 500), String(elle) + " · " + await p.js("String(window.__ty).slice(-200)"));
  tus("KEYCODE_BACK"); await bekle(1500); ok("avatar: geri tuşu taramayı kapatır, kişi sayfasında kalır", !await say("#av-tr") && /kisi/.test(await p.js("location.hash")), await p.js("location.hash")); ok("avatar: tarama kapanınca kamera kapanır", await p.js("!document.querySelector('#av-video')"));
  if (!await say("#kisi-ad")) await git("#/kisi/yeni", "#kisi-ad");
  const yz = await p.js(YUZ); console.log("    örnek yüz: " + yz);
  if (/hazır/.test(yz)) {
    const bul = await p.js("JSON.stringify({ad:(document.querySelector('#kisi-ad')||{}).value,boy:(document.querySelector('#kisi-boy')||{}).value,kilo:(document.querySelector('#kisi-kilo')||{}).value})"); ok("avatar: taramadan dönünce yazılanlar durur", /Avatarlı/.test(bul) && /170/.test(bul) && /62/.test(bul), bul);
    await dokun(p, "[data-av-olustur]"); await kadar(() => say("[data-av-tara]"), 5000); await dokun(p, "#av-ayd"); await dokun(p, "#av-riza"); await dokun(p, "[data-av-tara]"); await kadar(() => p.js("/çerçeve|Sabit|Kameraya|Biraz|Telefonu/.test((document.querySelector('#av-tr')||{}).innerText||'')"), 60000);
    const mes = [], son = Date.now() + 420000; let ar = 0;
    while (Date.now() < son) {
      const d = JSON.parse(await p.js("JSON.stringify({t:((document.querySelector('#av-tr')||{}).innerText||'').replace(/\\s+/g,' ').slice(0,90),n:(window.__sn.kareler||0),s:!!document.querySelector('[data-av-aday]')})")); if (d.s || (!d.t && d.n)) break;
      if (mes[mes.length - 1] !== d.t) mes.push(d.t);
      if (/sağa çevir/i.test(d.t)) await p.js("__yz.yon=-1"); else if (/diğer yana/i.test(d.t)) await p.js("__yz.yon=1"); else if (/yaklaş/i.test(d.t)) await p.js("__yz.gen=Math.min(.6,__yz.gen+.05)"); else if (/ortasına/i.test(d.t) && ar++ % 3 === 2) await p.js("__yz.cy=__yz.cy>.6?.3:__yz.cy+.04");
      if (mes.length === 3) await foto("g-43-yuz-hazir"); await bekle(500);
    }
    const ad = await kadar(() => say("[data-av-aday]"), 15000); await bekle(1500); await ekran("44-avatar-aday"); console.log("    tarama yazıları: " + mes.join(" | ")); ok("avatar: üç kare çekilir, adaylar gelir", ad >= 1 && +await sn("kareler") >= 3, (await sn("kareler")) + " kare");
    if (ad) { await dokun(p, "[data-av-aday='0']"); await bekle(2500); const h = await p.js("location.hash"); await ekran("45-avatar-kisi"); ok("avatar: seçilince kişiye kaydedilir", /kisi\//.test(h) && await say("[data-av-sil]") > 0, h); }
  } else ok("avatar: örnek yüz hazırlandı", false, yz);

  const yakin = await p.js("fetch('assets/app.js').then(r=>r.text()).then(t=>/FOTO = [^;]*mnk-f img/.test(t))");
  // Kendinde gör ve Mankende gör: günün kombininden AI panosunda
  await git("#/", "[data-gkac]"); await dokun(p, "[data-gkac]"); await bekle(2500); await dokun(p, "[data-gkduzenle]"); await kadar(() => say("[data-ksmanken]"), 15000); await bekle(1500); await kap();
  await dokun(p, "[data-ksmanken]"); await bekle(500); const bk = await sayfa(); await kadar(() => p.js("!!document.querySelector('#sheet .mnk-f img')"), 60000); await bekle(800); await ekran("46-mankende"); const ms = await sayfa();
  ok("Mankende gör: bekleme, sonra görsel ve kalan jeton", /Hazırlanıyor|sn/.test(bk) && await say("#sheet .mnk-f img") > 0 && /jeton/i.test(ms), ms.slice(0, 200)); ok("Mankende gör: sonuç bildirilebilir", /Bildir/.test(ms)); const zoom = async ad => { if (!yakin) return console.log("    DENENMEDİ: " + ad + " görselinde yakınlaştırma bu sürümde yok"); const z = await ikiParmak({ p, bekle, kadar }, "#sheet .mnk-f img"); ok(ad + ": görsel iki parmakla büyür, bırakınca yerine döner, pencere kalır", z.ok, z.not); }; await zoom("Mankende gör");
  await dokun(p, "#sheet [data-mnkkaydet]"); await bekle(1200); ok("Mankende gör: kombin kaydedilir", /Kaydedildi/.test(await sayfa())); tus("KEYCODE_BACK"); await bekle(1200); ok("Mankende gör: geri tuşu pencereyi kapatır, pano kalır", !await say("#sheet .mnk-f") && await say("[data-ksmanken]") > 0);
  await dokun(p, "[data-av-kendinde]"); await bekle(1500); let ks = await sayfa(); if (/Kimin üstünde/.test(ks)) { await dokun(p, "[data-av-kisi]"); await bekle(500); } await kadar(() => p.js("!!document.querySelector('#sheet .av-sonuc .mnk-f img')"), 20000); await bekle(800); await ekran("47-kendinde"); ks = await sayfa(); ok("Kendinde gör ve Mankende gör: görsel notu", [ms, ks].every(t => /Renk, kesim ve logo üründen farklı olabilir/.test(t)), ms.slice(-140) + " · " + ks.slice(-140));
  ok("Kendinde gör: görsel gelir, 2 jeton düşer", /Avatarlı üstünde/.test(ks) && await say("#sheet .av-sonuc .mnk-f img") > 0 && +await sn("jeton") === 97, ks.slice(0, 160) + " · jeton " + await sn("jeton")); await zoom("Kendinde gör");
  tus("KEYCODE_BACK"); await bekle(1200);
  // Sunucu hatası ve jeton bitmesi
  await p.js("window.__sn.bozuk=1"); await dokun(p, "[data-av-kendinde]"); await kadar(async () => /Yeniden dene/.test(await sayfa()), 10000); ok("Kendinde gör: hata yazılır, Yeniden dene çalışır", /oluşturulamadı/.test(await sayfa()) && await dokun(p, "[data-av-yeniden]") && await kadar(() => p.js("!!document.querySelector('#sheet .av-sonuc .mnk-f img')"), 20000), (await sayfa()).slice(0, 100)); tus("KEYCODE_BACK"); await bekle(1200);
  // Ürün sayfasında Kendinde gör: yalnız o ürün, 2 jeton; giyilmeyen üründe düğme yok
  if (await p.js("fetch('assets/app.js').then(r=>r.text()).then(t=>t.includes('data-av-urun'))")) {
    const ac = async h => { await git(h, "#app .pcard"); await bekle(1500); await dokun(p, "#app .pcard a, #app a.pcard"); await kadar(() => say("[data-item-add]"), 15000); await bekle(1200); return p.js("location.hash"); };
    const u = await ac("#/?k=kadin&u=elbise"), d0 = await say("[data-av-urun]"); await ekran("47b-urun-kendinde"); ok("ürün sayfası: Kendinde gör düğmesi var", d0 === 1, u);
    if (d0) {
      const j0 = +await sn("jeton"), sig = await p.js("(()=>{const r=document.querySelector('[data-av-urun]').getBoundingClientRect(),q=document.querySelector('[data-item-add]').getBoundingClientRect();return r.left>=0&&q.right<=innerWidth&&r.right<=q.left+1&&r.height>=40&&q.height>=40})()"); ok("ürün sayfası: iki düğme yan yana sığar", sig);
      await dokun(p, "[data-av-urun]"); await bekle(700); if (await say("[data-av-kisi]")) { await dokun(p, "[data-av-kisi]"); await bekle(500); } await kadar(() => p.js("!!document.querySelector('#sheet .av-sonuc .mnk-f img')"), 60000); await bekle(800); await ekran("47c-urun-sonuc"); const t = await sayfa();
      ok("ürün sayfası Kendinde gör: görsel gelir, 2 jeton düşer, kombin parçası yazmaz", /Avatarlı üstünde/.test(t) && await say("#sheet .av-sonuc .mnk-f img") > 0 && j0 - +await sn("jeton") === 2 && !await say("#sheet [data-av-kaydet]"), t.slice(0, 160) + " · " + j0 + " → " + await sn("jeton")); await zoom("ürün sayfası Kendinde gör");
      tus("KEYCODE_BACK"); await bekle(1200); ok("ürün sayfası Kendinde gör: geri tuşu yalnız pencereyi kapatır", !await say("#sheet .av-sonuc") && await p.js("location.hash") === u, await p.js("location.hash"));
    }
    // Görsellerim: çıkan görseller kendiliğinden listede; ürüne ve kombine dönülür, geri galeriye getirir
    if (d0) {
      const no = h => (/[?&]p=([^&]+)/.exec(h) || [])[1] || ""; await git("#/gorseller", ".gal-g"); await kadar(() => p.js("(()=>{const i=document.querySelector('.gal-g img');return !!(i&&i.complete&&i.naturalWidth)})()"), 15000); await ekran("47e-galeri"); const gn = await say(".gal-g"), gr = await p.js("(()=>{const i=document.querySelector('.gal-g img');return i?i.naturalWidth:0})()");
      ok("Görsellerim: çıkan görseller listede", gn >= 2 && gr > 0, gn + " görsel · " + gr + " px");
      await dokun(p, ".gal-g"); await kadar(() => say("#sheet .gal-s a.btn"), 8000); await bekle(800); await ekran("47f-galeri-urun"); await dokun(p, "#sheet .gal-s a.btn"); await kadar(() => say("[data-item-add]"), 15000); await bekle(1000); const gu = await p.js("location.hash");
      ok("Görsellerim: Ürüne git o ürünü açar", !!no(u) && no(gu) === no(u) && !await say("#sheet .gal-s"), u + " → " + gu); tus("KEYCODE_BACK"); await bekle(1500); ok("Görsellerim: üründen geri galeriye döner", await p.js("location.hash") === "#/gorseller" && await say(".gal-g") === gn, await p.js("location.hash"));
      // üründen dönünce görselin penceresi bırakıldığı gibi açıktır (pencereDon); bir geri daha pencereyi kapatır
      const pa = await say("#sheet .gal-s"); if (pa) tus("KEYCODE_BACK"); await bekle(1500); ok("Görsellerim: ikinci geri yalnız pencereyi kapatır", pa === 1 && !await say("#sheet .gal-s") && await p.js("location.hash") === "#/gorseller", pa + " " + await p.js("location.hash"));
      const son = await p.js("[...document.querySelectorAll('.gal-g')].pop().dataset.galAc"); await dokun(p, ".gal-g[data-gal-ac='" + son + "']"); await kadar(() => say("#sheet [data-gal-kombin]"), 8000); await bekle(800); await dokun(p, "#sheet [data-gal-kombin]"); await kadar(() => p.js("location.hash.indexOf('#/ai')===0"), 8000); await bekle(1500); await ekran("47g-galeri-kombin");
      ok("Görsellerim: Kombini aç kombini Dipbu AI'da açar", await p.js("location.hash.indexOf('#/ai')===0") && await p.js("((DIPBU_TEST.ai&&DIPBU_TEST.ai.durum().kb||{}).slotlar||[]).length") >= 2, await p.js("location.hash") + " " + (await sayfa()).slice(0, 120));
    }
    const c = await ac("#/?q=" + encodeURIComponent("çorap")); await ekran("47d-corap"); ok("çorapta Kendinde gör düğmesi yok", !await say("[data-av-urun]") && await say("[data-item-add]") > 0, c);
    // Slazenger ve Hatemoğlu fotoğrafı depodan (275): eksik listesi inmeden ve listedeki üründe düğme yok, fotoğrafı olan üründe var
    await p.js(EKSIK); const acM = async (h, var_) => { const z = await ac(h); await kadar(async () => (await say("[data-av-urun]") > 0) === var_, var_ ? 15000 : 1500); await ekran("47e-" + h.replace(/\W+/g, "") + (var_ ? "-var" : "-yok")); ok((var_ ? "Kendinde gör düğmesi var: " : "Kendinde gör düğmesi yok: ") + h + " · liste " + await p.js("__ek.mod"), await say("[data-av-urun]") === (var_ ? 1 : 0) && await say("[data-item-add]") > 0, z + " · " + (await yaz()).slice(0, 80)); return z; };
    await acM("#/marka/slazenger?k=kadin&u=tisort", false); await acM("#/marka/slazenger?k=kadin&u=ayakkabi", false); await acM("#/marka/hatemoglu?k=erkek&u=gomlek", true); await p.js("__ek.mod='liste'"); await bekle(62000);
    await acM("#/marka/slazenger?k=kadin&u=tisort", false); const slu = await acM("#/marka/slazenger?k=kadin&u=ayakkabi", true); console.log("    " + await p.js("__ek.n+' fotoğraf eksik sayıldı'"));
    { const j0 = +await sn("jeton"); await dokun(p, "[data-av-urun]"); await bekle(700); if (await say("[data-av-kisi]")) { await dokun(p, "[data-av-kisi]"); await bekle(500); } await kadar(() => p.js("!!document.querySelector('#sheet .av-sonuc .mnk-f img')"), 20000); await bekle(800); await ekran("47e-slazenger-sonuc"); const t = await sayfa(); ok("Slazenger ürününde Kendinde gör: görsel gelir, 2 jeton düşer", await say("#sheet .av-sonuc .mnk-f img") > 0 && j0 - +await sn("jeton") === 2, t.slice(0, 200)); tus("KEYCODE_BACK"); await bekle(1200); ok("Slazenger Kendinde gör: geri ürün sayfasında kalır", await p.js("location.hash") === slu); }
    await git("#/", "[data-gkac]"); await kap(); await dokun(p, "[data-gkac]"); await bekle(2500); await dokun(p, "[data-gkduzenle]"); await kadar(() => say("[data-ksmanken]"), 15000); await bekle(1500); await kap();
    const de = await p.js(`(()=>{const u=[...document.querySelectorAll(".pano .ks [data-pu]")].map(e=>e.getAttribute("data-pu"));const l=(window.DEALS||[]).concat(...Object.values(window.KATALOG||{}).map(d=>d._x||[])),D=new Set((window.DEALS||[]).map(x=>x.u)),h=u.find(z=>!D.has(z))||u[0],v=l.filter(x=>x.u===h);v.forEach(x=>x.img="https://www.slazenger.com.tr/deneme-1.jpg");return v.length+" kayıt, "+new Set(u).size+" parça"})()`);
    await dokun(p, "[data-ksmanken]"); await kadar(() => p.js("!!document.querySelector('#sheet .mnk-f img')"), 60000); await bekle(1000); await ekran("47f-slazenger-kombin"); const sk = await p.js("(document.querySelector('#sheet')||{}).innerText||''"), sb = (sk.match(/mankende yok/g) || []).length; ok("kombinde Slazenger parçası \"mankende yok\" yazar, ötekiler çizilir", /^[1-9]/.test(de) && sb === 1, de + " · " + sb + " · " + sk.replace(/\s+/g, " ").slice(0, 200)); tus("KEYCODE_BACK"); await bekle(1200);
    await git("#/", "[data-gkac]"); await dokun(p, "[data-gkac]"); await bekle(2500); await dokun(p, "[data-gkduzenle]"); await kadar(() => say("[data-ksmanken]"), 15000); await bekle(1500); await kap();
  }
  await p.js("window.__sn.limit=1"); await dokun(p, "[data-av-kendinde]"); await bekle(3000); await ekran("48-jeton-bitti"); const jb = await sayfa(); ok("jeton bitince jeton ekranı açılır", /bitti/i.test(jb) && /20 jeton/.test(jb), jb.slice(0, 160)); await kap();

  // Avatarı silme ve çıkış
  await git("#/profil"); await bekle(600); const kid = await p.js("(()=>{const a=[...document.querySelectorAll('#app a[href^=\"#/kisi/\"]')].find(a=>/Avatarlı/.test(a.innerText));return a?a.getAttribute('href'):''})()");
  if (kid) { await git(kid, "[data-av-sil]"); await dokun(p, "[data-av-sil]"); await bekle(800); await dokun(p, "[data-av-sil-onay]"); await bekle(1500); ok("avatar silinir, kişi kalır", !await say("[data-av-sil]") && /avatar\/sil/.test(await sn("cagri")) && await say("#kisi-ad") > 0); } else ok("avatar silinir, kişi kalır", false, "kişi profilde yok");
  await git("#/profil"); await dokun(p, "[data-uye-cikis]"); await bekle(2500); if (await say("#sheet [data-uye-cikis]")) { await dokun(p, "#sheet [data-uye-cikis]"); await bekle(2500); } await ekran("49-cikis"); ok("hesaptan çıkılır, giriş düğmeleri döner", await p.js("!DIPBU_TEST.uye.durum()") && /Google ile devam et/.test(await yaz()));
  // Taklit sunucu kalkar, sonraki bölümler gerçek uygulamayla sürer
  await p.gonder("Page.removeScriptToEvaluateOnNewDocument", { identifier: (kanca.result || kanca).identifier }); await p.gonder("Page.reload"); await bekle(3000); await kadar(() => say("#app .pcard"), 30000);
}
