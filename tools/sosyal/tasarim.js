/* Görsel dil, 5. sürüm (23 Aralık 2026): dipbu.app akışının devamı. Beyaz zemin, #f3f3f6 yuvarlak kart, siyah yazı, ikincil yazı #6b6b72,
   vurgu #d6143f. Cümle siyah başlar, kırmızı biter; fiyat sitedeki kırmızı düğmede durur. Yazı tipi Inter (OFL, tools/sosyal/font).
   Renkler tek yerde: RENK. Her işlev tam bir HTML sayfası döner; yerles() görseller çözüldükten sonra bir kez çağrılır. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar");
const RENK = { zemin: "#fff", kart: "#f3f3f6", yazi: "#000", ara: "#3a3a40", ikinci: "#6b6b72", vurgu: "#d6143f" };
const oku = d => fs.readFileSync(path.join(__dirname, d)), veri = (d, t) => `data:${t};base64,${oku(d).toString("base64")}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LOGO = veri("../../assets/logo.svg", "image/svg+xml");
const TEMEL = `@font-face{font-family:I;font-weight:100 900;src:url(${veri("font/inter-latin-opsz-normal.woff2", "font/woff2")})}
@font-face{font-family:I;font-weight:100 900;src:url(${veri("font/inter-latin-ext-opsz-normal.woff2", "font/woff2")});unicode-range:U+0100-0130,U+0132-02BA,U+1E00-1E9F,U+20A0-20C0}
*{box-sizing:border-box;margin:0}body{font-family:I,sans-serif;color:${RENK.yazi};background:${RENK.zemin};overflow:hidden;position:relative;-webkit-font-smoothing:antialiased}.a{position:absolute}
.h{font-weight:700;letter-spacing:-.035em;line-height:1.04}.k{color:${RENK.vurgu}}.m{color:${RENK.ikinci}}.o{color:${RENK.ara}}.z{position:absolute;background:${RENK.kart};border-radius:48px;overflow:hidden}
.d{background:${RENK.vurgu};color:#fff;font-weight:700;letter-spacing:-.03em;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}del{text-decoration-thickness:2px;color:${RENK.ikinci}}
.f{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%}.f.duz{inset:7%;width:86%;height:86%;object-fit:contain;object-position:50% 50%;mix-blend-mode:multiply}`;
/* Fotoğrafın dört kenarı tek ve açık renkse (stüdyoda tek başına çekilmiş ürün) kartın içine bütünüyle sığdırılır, beyazı kartın rengine karışır;
   değilse kartı doldurur. */
const DUZ = `const duz=()=>document.querySelectorAll("img.f").forEach(f=>{const W=120,H=Math.round(120*f.naturalHeight/f.naturalWidth),c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,W,H);g.drawImage(f,0,0,W,H);
  const d=g.getImageData(0,0,W,H).data;for(let x=0;x<W;x++)for(let y=0;y<H;y++)if(!x||!y||x===W-1||y===H-1)if(Math.min(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2])<236)return;f.className="f duz";
  // Fotoğrafın boş kenarı fazlaysa ürün kartta küçük kalmasın: ürünün kendi sınırına göre büyütülür
  let a=W,b=0,u=H,v=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(Math.min(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2])<225){a=Math.min(a,x);b=Math.max(b,x+1);u=Math.min(u,y);v=Math.max(v,y+1)}if(b<=a)return;
  const k=f.parentElement,G=k.clientWidth*.86,Y=k.clientHeight*.86,o=Math.min(G/W,Y/H),z=Math.min(1.9,G/((b-a)*o),Y/((v-u)*o));f.style.transform="scale("+z+") translate("+(W/2-(a+b)/2)*o+"px,"+(H/2-(u+v)/2)*o+"px)"});window.yerles=duz;`;
const sayfa = (g, y, css, ic, js = "") => `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${TEMEL}body{width:${g}px;height:${y}px}${css}</style><body>${ic}<script>window.yerles=window.sar=null;${DUZ}${js}</script></body></html>`;
const logo = (st, h = 52) => `<img src="${LOGO}" style="display:block;height:${h}px;${st}">`;
// En uzun sözcüğü sütuna sığan yazı boyu
const sigdir = (yazi, en, boy) => Math.min(boy, Math.floor(en / (Math.max(...yazi.split(/\s+/).map(s => s.length)) * 0.56)));

/* ---- Kaydırmalı gönderi: 1080×1350 (4:5) ---- */
const rozet = (p, st) => `<div class="a d" style="font-size:88px;border-radius:30px;padding:26px 30px 24px;transform:rotate(-3deg);${st}"><span style="font-size:.5em;vertical-align:.5em">%</span>${p}</div>`;
const bilgi = (x, y) => `<div class="a" style="left:64px;top:${y}px;width:760px;line-height:1.3"><div style="font-size:42px;font-weight:700">${esc(x.b)}</div><div class="o" style="font-size:36px">${esc(x.tur)}</div>
  <b style="display:block;margin-top:10px;font-size:100px;letter-spacing:-.04em;line-height:1.1;white-space:nowrap">${esc(x.f)}</b><div style="font-size:36px;margin-top:4px"><del>${esc(x.eski)}</del></div></div>`;
const kapak = G => { const x = G.urunler[0]; return sayfa(1080, 1350, "", `<div class="a h" style="left:56px;top:60px;font-size:104px">Fiyatı yeni düşen<br><span class="k">${G.urunler.length} ürün</span></div>
  <div class="z" style="left:56px;top:328px;width:968px;height:660px"><img class="f" src="${x.veri}"></div>${rozet(x.pct, "left:92px;top:364px")}${bilgi(x, 1012)}${logo("position:absolute;right:64px;top:1022px")}`); };
const urun = (G, i) => { const x = G.urunler[i]; return sayfa(1080, 1350, "", `<div class="z" style="left:56px;top:56px;width:968px;height:932px"><img class="f" src="${x.veri}"></div>${rozet(x.pct, "left:92px;top:92px")}${bilgi(x, 1012)}${logo("position:absolute;right:64px;top:1022px")}`); };
const son = G => sayfa(1080, 1350, `.g{left:56px;top:330px;width:968px;display:flex;flex-wrap:wrap;gap:24px;justify-content:center}.g>div{width:${G.urunler.length > 4 ? 306 : 472}px}.g .r{position:relative;overflow:hidden;height:${G.urunler.length > 4 ? 270 : 300}px;border-radius:36px;background:${RENK.kart}}.g b{display:block;margin:12px 4px 0;font-size:32px;letter-spacing:-.02em}`,
  `<div class="a h" style="left:56px;top:60px;width:968px;font-size:96px">Bu ürünlerden hangisini <span class="k">tercih ederdin?</span></div>
  <div class="a g">${G.urunler.map(x => `<div><div class="r"><img class="f" src="${x.veri}"></div><b>${esc(x.f)}</b><div class="m" style="margin:0 4px;font-size:26px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.b)}</div></div>`).join("")}</div>
  <div class="a m" style="left:60px;bottom:64px;width:700px;font-size:25px;line-height:1.4">Önceki fiyatlar Dipbu'nun kendi kaydıdır. Fiyatlar ${esc(G.tarihYazi)} tarihinde kontrol edildi, değişebilir.</div>${logo("position:absolute;right:60px;bottom:70px", 56)}`);

/* ---- Dikey video: 1080×1920. Beyaz sayfa sabittir, manken gri kartın içinde hareket eder (zemininden ayrılmış PNG: kes.py).
   Açılış (sec.js acilis): cümle siyah başlar, kırmızı biter. Parçalar: kamera parçaya gider, kırmızı nokta ve uygulamadaki "Mankende gör" etiketi gelir.
   Kapanış: bütün parçalar ve kırmızı düğmede toplam. sar(t) sayfayı t. saniyedeki hâline getirir (kare kare kaydedilir, hep aynı sonuç).
   Üstte 250, altta 320 px uygulamaların kendi düğmelerine kalır; yazı oraya girmez. ---- */
// Parçanın mankendeki yeri: noktanın yatay ve dikey oranı, mankenin karedeki boyu. Ayak ve çantanın yeri görselden bulunur (yerles)
const YER = { ust: [.55, .29, 2250], ceket: [.57, .3, 2150], dis: [.57, .33, 1950], tek: [.52, .42, 1700], takim: [.56, .33, 1850], alt: [.45, .6, 2000], ayak: [.42, .93, 2700], canta: [.33, .68, 2600], kemer: [.5, .437, 3300] };
const GIRIS = 2, PARCA = 1.9, KAPANIS = 3.7;
const sureOf = G => GIRIS + PARCA * G.parca.length + KAPANIS;
const kare = (p, b) => `<div style="position:relative;overflow:hidden;flex:none;width:${b}px;height:${b}px;border-radius:${Math.round(b * .17)}px;background:${RENK.kart}">${p.veri ? `<img class="f" src="${p.veri}">` : `<img class="a kp" data-i="${p.i}" data-b="${b}" src="${p.manken}">`}</div>`;   // ürün fotoğrafı yoksa mankenden kesit
const tek = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
const etiket = (p, b) => `<div class="et" style="display:flex;align-items:center;gap:${b * .19}px">${kare(p, b)}<div style="flex:1;min-width:0;line-height:1.24"><div class="o" style="font-size:${b * .275}px;font-weight:600;${tek}">${esc(p.kisaAd)}</div><div class="m" style="font-size:${b * .23}px;${tek}">${esc(p.b)}</div><div style="font-size:${b * .29}px;font-weight:700;letter-spacing:-.02em">${esc(p.f)}</div></div></div>`;
const video = G => { G.parca.forEach((p, i) => { p.i = i; p.manken = G.manken; }); const N = G.parca.length, b = N > 5 ? 84 : N > 4 ? 96 : 108, bas = sigdir(G.baslik, 418, 78), A = G.acilis.yazi, ab = Math.min(150, Math.floor(968 / (Math.max(...A.map(s => s.length)) * .52)));
  return sayfa(1080, 1920, `#z{will-change:left,top,width,height}#m{left:0;top:0;width:1536px;height:2048px;transform-origin:0 0;will-change:transform}#g{left:0;top:0;width:560px;height:64px;border-radius:50%;background:radial-gradient(closest-side,rgba(20,20,30,.26),rgba(20,20,30,0));transform-origin:0 0}
  .kr{left:96px;top:1330px;width:888px;background:#fff;border-radius:44px;padding:28px 34px 28px 28px;box-shadow:0 20px 60px rgba(20,20,30,.16);display:flex;align-items:center;gap:30px;opacity:0;will-change:transform}
  .nk{width:44px;height:44px;margin:-22px;border-radius:50%;background:${RENK.vurgu};border:9px solid #fff;box-shadow:0 6px 20px rgba(20,20,30,.3);opacity:0}.hl{width:44px;height:44px;margin:-22px;border-radius:50%;background:${RENK.vurgu};opacity:0}`,
  `<div class="a h" id="b1" style="left:56px;top:270px;font-size:${ab}px;white-space:nowrap"><div id="s1">${esc(A[0])}</div><div id="s2" class="k">${esc(A[1])}</div></div>
  <div class="z" id="z"><div class="a" id="g"></div><img class="a" id="m" src="${G.manken}"><div class="a hl"></div><div class="a nk"></div></div>
  <div class="a m" id="yz" style="font-size:24px">Yapay zekâ görseli</div>
  ${G.parca.map(p => `<div class="a kr">${kare(p, 176)}<div style="flex:1;min-width:0;line-height:1.24"><div style="font-size:44px;font-weight:650;letter-spacing:-.02em;${tek}">${esc(p.kisaAd)}</div><div class="m" style="font-size:34px;${tek}">${esc(p.b)}</div></div><div class="d fy" style="font-size:54px;border-radius:26px;padding:24px 28px">${esc(p.f)}</div></div>`).join("")}
  <div class="a" id="b2" style="left:606px;right:56px;top:270px;height:1290px;display:flex;flex-direction:column;opacity:0">${logo("align-self:flex-start", 56)}<div class="h" style="font-size:${bas}px;margin-top:44px">${esc(G.baslik)}</div><div class="m" style="font-size:32px;margin-top:14px">${esc(G.kisi)} · ${N} parça</div>${G.moda ? `<div style="font-size:28px;line-height:1.3;margin-top:10px"><span class="m">Sezonun modası</span><br><b>${esc(G.moda)}</b></div>` : ""}
    <div style="display:flex;flex-direction:column;gap:${b * .28}px;margin:auto 0">${G.parca.map(p => etiket(p, b)).join("")}</div>
    <div id="tp"><div class="m" style="font-size:32px;margin:0 0 14px 4px">Toplam</div><div class="d" style="font-size:${G.toplamYazi.length > 8 ? 80 : 92}px;border-radius:34px;padding:34px 0 36px;text-align:center" id="say">${esc(G.toplamYazi)}</div></div></div>`,
  `const YER=${JSON.stringify(G.parca.map(p => YER[p.rol] || null))},ROL=${JSON.stringify(G.parca.map(p => p.rol))},G=${GIRIS},P=${PARCA},N=YER.length,TOP=${Math.round(G.toplam)};
  const $=i=>document.getElementById(i),S=s=>[...document.querySelectorAll(s)],KR=S(".kr"),FY=S(".fy"),ET=S(".et"),nk=S(".nk")[0],hl=S(".hl")[0];
  const s1=x=>Math.max(0,Math.min(1,x)),yum=x=>1-Math.pow(1-s1(x),4),gec=x=>{x=s1(x);return x<.5?8*x*x*x*x:1-Math.pow(2-2*x,4)/2},yay=x=>{x=s1(x);return x===1?1:1-Math.pow(2,-9*x)*Math.cos(x*7)},ara=(a,b,x)=>a.map((v,i)=>v+(b[i]-v)*x);
  const bicim=n=>new Intl.NumberFormat("tr-TR",{maximumFractionDigits:0,useGrouping:"always"}).format(n)+" TL";
  let ALT=.97;
  window.yerles=()=>{duz();const W=192,H=256,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.drawImage($("m"),0,0,W,H);const d=g.getImageData(0,0,W,H).data,var_=(x,y)=>d[(y*W+x)*4+3]>128;
    for(let y=H-1;y>0;y--){let v=0;for(let x=0;x<W;x++)v+=var_(x,y);if(v>2){ALT=(y+1)/H;break}}
    // Ayak: tabanın biraz üstündeki en soldaki parçanın ortası. Çanta: kalça ile diz arasında gövdeden en çok taşan yan
    const ay=Math.round((ALT-.035)*H);let a=-1,b=-1;for(let x=0;x<W;x++){if(var_(x,ay)){if(a<0)a=x;b=x}else if(a>=0&&b-a>4)break;else a=-1}
    let sol=[W,0],sag=[0,0];for(let y=Math.round(.57*H);y<.8*H;y++)for(let x=0;x<W;x++)if(var_(x,y)){if(x<sol[0])sol=[x,y];if(x>sag[0])sag=[x,y]}
    ROL.forEach((r,i)=>{if(r==="ayak"&&a>=0)YER[i]=[(a+b)/2/W,ay/H,YER[i][2]];if(r==="canta")YER[i]=W/2-sol[0]>=sag[0]-W/2?[sol[0]/W+.05,sol[1]/H,YER[i][2]]:[sag[0]/W-.05,sag[1]/H,YER[i][2]]});
    S(".kp").forEach(e=>{const y=YER[e.dataset.i]||[.5,.45,1300],b=+e.dataset.b,h=b*y[2]/900,x=ROL[e.dataset.i]==="ayak"||y[0]>.42&&y[0]<.6?.5:y[0];e.style.cssText="height:"+h+"px;left:"+(b/2-x*h*.75)+"px;top:"+(b/2-y[1]*h)+"px"})};
  // Kart: [sol, üst, en, boy]. Manken: [karttaki orta x, üst, boy]
  const K1=[56,640,968,960],K2=[56,270,968,1330],K3=[56,270,508,1290],genis=t=>[484,22-6*t,920+12*t],son_=t=>[254,52-3*t,1186+6*t];
  const odak=(y,k)=>{if(!y)return[484,40,1240*k];const h=y[2]*k,w=h*.75,ox=y[0]>.45&&y[0]<.6?.5:y[0]*.6+.2;return[484-(ox-.5)*w,520-y[1]*h,h]};
  window.sar=t=>{const bit=G+P*N,i=Math.min(N-1,Math.floor((t-G)/P)),y=t-G-i*P;let c,z;
    if(t<G){c=genis(t);z=K1}else if(t<bit){const q=gec(y/.75);c=ara(i?odak(YER[i-1],1.035):genis(G),odak(YER[i],1+.035*y/P),q);z=i?K2:ara(K1,K2,q)}else{const q=gec((t-bit)/.85);c=ara(odak(YER[N-1],1.035),son_(t-bit),q);z=ara(K2,K3,q)}
    const Z=$("z").style;[Z.left,Z.top,Z.width,Z.height]=z.map(v=>v+"px");const w=c[2]*.75,l=c[0]-w/2,o=c[2]/2048;
    $("m").style.transform="translate("+l+"px,"+c[1]+"px) scale("+o+")";$("g").style.transform="translate("+(c[0]-w*.24)+"px,"+(c[1]+c[2]*(ALT-.014))+"px) scale("+w*.48/560+","+c[2]*.034/64+")";
    // İlk karede soru okunur durumda başlar (akışta donuk ilk kare görünür)
    const a=yum((t+.25)/.6),b=yum((t-.55)/.5),g=1-s1((t-G+.05)/.22);$("s1").style.transform="translateY("+(1-a)*40+"px)";$("s1").style.opacity=.35+.65*a;$("s2").style.transform="translateY("+(1-b)*50+"px)";$("s2").style.opacity=b;$("b1").style.opacity=g;$("b1").style.transform="translateY("+-60*gec((t-G+.05)/.5)+"px)";
    const Y=$("yz").style;Y.left=z[0]+36+"px";Y.top=(t<bit?z[1]+30:z[1]+z[3]-56)+"px";Y.opacity=t<G?1:s1((t-bit-.6)/.3);
    const n=t>=G&&t<bit&&YER[i];if(n){const r=yay((y-.62)/.55),x=l+n[0]*w,v=c[1]+n[1]*c[2],q=s1((y-.7)/.7),so=1-s1((y-P+.16)/.14);for(const e of[nk,hl]){e.style.left=x+"px";e.style.top=v+"px"}nk.style.opacity=(y>.62?1:0)*so;nk.style.transform="scale("+r+")";hl.style.opacity=(y>.7?.35*(1-q):0)*so;hl.style.transform="scale("+(1+2.4*q)+")"}else nk.style.opacity=hl.style.opacity=0;
    KR.forEach((k,j)=>{const u=t-G-j*P,gi=yay((u-.45)/.7),ck=gec((u-P+.12)/.36);k.style.opacity=s1((u-.45)/.12)*(1-s1((u-P-.02)/.16));k.style.transform="translateY("+((1-gi)*230+ck*120)+"px)";FY[j].style.transform="scale("+(.8+.2*yay((u-.72)/.6))+")"});
    const u=t-bit;$("b2").style.opacity=s1((u-.45)/.25);ET.forEach((e,j)=>{const q=(u-.6-j*.09)/.5;e.style.opacity=s1(q*2);e.style.transform="translateX("+(1-yum(q))*50+"px)"});
    const q=u-.7-N*.09;$("tp").style.opacity=s1(q/.2);$("tp").style.transform="scale("+(.92+.08*yay(q/.6))+")";$("say").textContent=bicim(q>=.8?TOP:TOP*yum(q/.8))}`); };
/* ---- Hikâye: 1080×1920 görsel, yalnız ürün fotoğrafları (yapay zekâ mankeni yok: bağlantı eklenen ekranda yapay zekâ etiketi bulunmuyor).
   Alttaki 1400-1580 arası boştur: bağlantı çıkartması oraya konur. Üstte 250, altta 320 px uygulamanındır. ---- */
const hikaye = G => { const K = !!G.parca, l = (K ? G.parca : G.urunler).slice(0, 6), uc = l.length > 4, sat = Math.ceil(l.length / (uc ? 3 : 2)), en = uc ? 306 : 472, boy = Math.floor((830 - 24 * (sat - 1)) / sat) - 88;
  const bas = K ? ["Bu kombin", G.toplamYazi] : ["Fiyatı yeni düşen", G.urunler.length + " ürün"];
  return sayfa(1080, 1920, `.g{left:56px;top:550px;width:968px;display:flex;flex-wrap:wrap;gap:24px;justify-content:center}.g>div{width:${en}px}.g .r{position:relative;overflow:hidden;height:${boy}px;border-radius:36px;background:${RENK.kart}}`,
  `<div class="a h" style="left:56px;top:256px;width:968px;font-size:${K ? 128 : 104}px">${esc(bas[0])}<br><span class="k">${esc(bas[1])}</span></div>
  <div class="a g">${l.map(x => `<div><div class="r">${x.veri ? `<img class="f" src="${x.veri}">` : `<div class="m" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:600;text-align:center;padding:20px">${esc(x.tur || x.kisaAd)}</div>`}</div><div style="display:flex;justify-content:space-between;gap:12px;margin:12px 6px 0;font-size:${uc ? 26 : 32}px;line-height:1.3;height:76px"><span class="m" style="${tek}">${esc(x.b)}</span><b style="white-space:nowrap">${esc(x.f)}</b></div></div>`).join("")}</div>`); };
module.exports = { hikaye, kapak, urun, son, video, sureOf };
