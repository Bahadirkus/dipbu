/* Görsel dil, 2. sürüm (23 Aralık 2026): rengi fotoğraf verir. Düz renkli arka plan, renkli kutu ve ikon yok; yazı #111, zemin beyaz ya da
   fotoğrafın kendi zemini, kırmızı yalnızca logonun okunda. En büyük yazı fiyattır. Yazı tipi Archivo (OFL, tools/sosyal/font).
   Her işlev tam bir HTML sayfası döner; yerles() fotoğraflar çözüldükten sonra bir kez çağrılır. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar");
const oku = d => fs.readFileSync(path.join(__dirname, d)), veri = (d, t) => `data:${t};base64,${oku(d).toString("base64")}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LOGO = veri("../../assets/logo.svg", "image/svg+xml");
const TEMEL = `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(${veri("font/archivo-latin-standard-normal.woff2", "font/woff2")})}
@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(${veri("font/archivo-latin-ext-standard-normal.woff2", "font/woff2")});unicode-range:U+0100-0130,U+0132-02BA,U+1E00-1E9F,U+20A0-20C0}
*{box-sizing:border-box;margin:0}body{font-family:A,sans-serif;color:#111;background:#fff;overflow:hidden;position:relative;-webkit-font-smoothing:antialiased}.a{position:absolute}
.n{display:flex;align-items:flex-start;font-stretch:68%;font-weight:560;letter-spacing:-.025em;line-height:.84;white-space:nowrap;font-variant-numeric:tabular-nums}.n span{font-size:.27em;line-height:1;margin:.12em 0 0 .16em;font-stretch:85%;letter-spacing:0}
.h{font-stretch:80%;font-weight:560;letter-spacing:-.022em;line-height:1.02}.k{font-size:24px;opacity:.62}del{text-decoration-thickness:2px;opacity:.6}`;
const sayfa = (g, y, css, ic, js = "") => `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${TEMEL}body{width:${g}px;height:${y}px}${css}</style><body>${ic}<script>window.yerles=window.sar=null;${js}</script></body></html>`;
// "5.598,40 TL" → büyük lira, üstte küçük kuruş ve TL
const lira = (f, boy, id = "") => { const [t, k] = f.replace(" TL", "").split(","); return `<div class="n" style="font-size:${boy}px"><b style="font-weight:inherit"${id && ` id="${id}"`}>${t}</b><span>${k ? "," + k + " " : ""}TL</span></div>`; };
const boy = f => f.split(/[, ]/)[0].length > 5 ? 200 : 232;

/* ---- Kaydırmalı gönderi: 1080×1350 (4:5). Fotoğraf sağ üstte, başlık solda, fiyat altta.
   Fotoğrafın dört kenarı tek renkse (kesilmemiş ürün fotoğrafı) sayfanın zemini o renk olur, fotoğrafın sınırı görünmez; değilse zemin beyaz kalır. ---- */
const urunSayfa = (x, baslik, ek) => sayfa(1080, 1350, `#f{left:330px;top:0;width:750px;height:1000px;object-fit:cover;object-position:50% 12%}#f.duz{left:320px;top:60px;width:700px;height:940px;object-fit:contain;object-position:50% 50%}`,
  `<img class="a" id="f" src="${x.veri}"><div class="a h" style="left:72px;top:72px;width:${baslik.gen}px;font-size:${baslik.boy}px">${esc(baslik.yazi)}</div>
  <div class="a" style="left:66px;bottom:76px"><div style="font-size:34px;font-weight:450;margin:0 0 22px 6px">${ek}<del>${esc(x.eski)}</del></div>${lira(x.f, boy(x.f))}</div>`,
  `window.yerles=()=>{const f=document.getElementById("f"),W=60,H=80,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,W,H);g.drawImage(f,0,0,W,H);
    const d=g.getImageData(0,0,W,H).data,p=[];for(let x=0;x<W;x++)for(let y=0;y<H;y++)if(!x||!y||x===W-1||y===H-1)p.push([0,1,2].map(i=>d[(y*W+x)*4+i]));
    const o=[0,1,2].map(i=>p.map(q=>q[i]).sort((a,b)=>a-b)[p.length>>1]);
    if(Math.min(...o)>200&&p.every(q=>q.every((v,i)=>Math.abs(v-o[i])<9))){f.className+=" duz";document.body.style.background="rgb("+o+")"}}`);
// Başlık fotoğrafın solundaki sütuna sığar: en uzun sözcüğe göre küçülür
const sutun = (yazi, en = 62) => ({ yazi, gen: 246, boy: Math.min(en, Math.floor(246 / (Math.max(...yazi.split(" ").map(s => s.length)) * 0.5))) });
const kapak = G => { const x = G.urunler[0]; return urunSayfa(x, sutun(`Fiyatı yeni düşen ${G.urunler.length}\u00a0ürün`), `${esc(x.kisaAd)} &nbsp;`); };
const urun = (G, i) => { const x = G.urunler[i]; return urunSayfa(x, sutun(x.kisaAd), ""); };
const son = G => sayfa(1080, 1350, `.s{display:flex;gap:6px;height:830px}.s img{flex:1;min-width:0;height:830px;object-fit:cover}`,
  `<div class="s">${G.urunler.map(x => `<img src="${x.veri}">`).join("")}</div><div class="a h" style="left:72px;top:890px;font-size:84px;width:930px">Bu ürünlerden hangisini tercih ederdin?</div>
  <div class="a k" style="left:72px;top:1094px;width:900px;line-height:1.35">Önceki fiyatlar Dipbu'nun kendi kaydıdır. Fiyatlar ${esc(G.tarihYazi)} tarihinde kontrol edildi, değişebilir.</div>
  <img class="a" src="${LOGO}" style="left:72px;bottom:62px;height:56px"><div class="a" style="right:72px;bottom:80px;font-size:34px;font-weight:450">${AYAR.site}</div>`);

/* ---- Dikey video: 1080×1920. Açılış: manken ve soru. Parçalar: kamera parçaya gider, alttaki beyaz alanda ad ve fiyat. Kapanış: kombinin tamamı,
   toplam fiyat, logo. sar(t) sayfayı t. saniyedeki hâline getirir (kare kare kaydedilir, her seferinde aynı sonuç).
   Üstte ~250, altta ~420, sağda ~130 px uygulamaların kendi düğmelerine kalır; yazılar bu alanın dışında durur. ---- */
// Parçanın mankendeki yeri: [yatay, dikey (0-1), fotoğrafın karedeki genişliği]
const YER = { ust: [.5, .29, 1500], ceket: [.5, .29, 1500], dis: [.5, .33, 1350], tek: [.5, .4, 1250], takim: [.5, .36, 1250], alt: [.5, .62, 1350], ayak: [.5, .88, 1750], canta: [.42, .58, 1800], kemer: [.5, .435, 2300] };
const GIRIS = 1.9, PARCA = 1.8, KAPANIS = 3.4, FOTO = 1180;
const sureOf = G => GIRIS + PARCA * G.parca.length + KAPANIS;
const video = G => sayfa(1080, 1920, `#m{left:0;top:0;width:1440px;height:1920px;transform-origin:0 0;will-change:transform}#m img{position:absolute;inset:0;width:1440px;height:1920px}#m canvas{position:absolute;left:-1440px;top:-1920px;width:4320px;height:5760px}
  #p{left:0;top:0;width:1080px;height:760px;background:#fff;will-change:transform}.r{left:66px;top:60px;width:900px;opacity:0}.r i{position:absolute;right:0;top:0;width:230px;height:300px;background:top/contain no-repeat}
  .r .ad{font-size:44px;font-weight:450;line-height:1.16;margin:0 0 26px 6px;width:600px}.r .ad span{opacity:.55}`,
  `<div class="a" id="m"><canvas width="1728" height="2304"></canvas><img src="${G.manken}"></div>
  <div class="a h" id="b1" style="left:72px;top:268px;font-size:88px;width:420px">Bu kombin ne kadar?</div><div class="a k" id="yz" style="left:72px;top:1118px">Yapay zekâ görseli</div>
  <div id="b2" style="opacity:0"><div class="a h" style="left:72px;top:268px;font-size:88px;width:420px">${esc(G.baslik)}</div><img class="a" src="${LOGO}" style="right:140px;top:276px;height:52px"><div class="a" style="left:66px;top:1290px"><div style="font-size:38px;font-weight:450;margin:0 0 20px 6px">${G.parca.length} parça</div>${lira(G.toplamYazi, boy(G.toplamYazi) + 10, "say")}</div></div>
  <div class="a" id="p">${G.parca.map(p => `<div class="a r">${p.veri ? `<i style="background-image:url(${p.veri})"></i>` : ""}<div class="ad">${esc(p.kisaAd)} <span>${esc(p.b)}</span></div>${lira(p.f, boy(p.f) + 10)}</div>`).join("")}</div>`,
  `const YER=${JSON.stringify(G.parca.map(p => YER[p.rol] || [.5, .45, 1300]))},G=${GIRIS},P=${PARCA},N=YER.length,TOP=${Math.round(G.toplam)},F=${FOTO};
  const $=i=>document.getElementById(i),R=[...document.querySelectorAll(".r")],s1=x=>Math.max(0,Math.min(1,x)),yum=x=>1-Math.pow(1-s1(x),4),gec=x=>{x=s1(x);return x<.5?4*x*x*x:1-Math.pow(2-2*x,3)/2};
  const bicim=n=>new Intl.NumberFormat("tr-TR",{maximumFractionDigits:0,useGrouping:"always"}).format(n);
  // Stüdyo zemini: fotoğrafın yanlarına aynası, üstüne ve altına son satırları (yumuşatılarak) uzatılır; ek yeri görünmez
  window.yerles=()=>{const r=document.querySelector("#m img"),c=document.querySelector("#m canvas"),g=c.getContext("2d"),w=576,h=768,sr=r.naturalHeight,sw=r.naturalWidth;
    // Son satır yatayda yumuşatılır (renk saçakları çizgi çizgi uzamasın), fotoğrafa değen yerde kendi hâlinde kalır
    const uc=sy=>{const t=document.createElement("canvas");t.width=w;t.height=1;const q=t.getContext("2d");q.drawImage(r,0,sy,sw,3,0,0,w,1);const d=q.getImageData(0,0,w,1),k=d.data.slice(),Y=26;
      for(let x=0;x<w;x++)for(let i=0;i<3;i++){let a=0;for(let j=-Y;j<=Y;j++)a+=k[Math.abs(x+j)>=w?(2*w-2-x-j)*4+i:Math.abs(x+j)*4+i];d.data[x*4+i]=a/(2*Y+1)}q.putImageData(d,0,0);return t};
    for(const [t,y] of [[uc(0),0],[uc(sr-3),2*h-1]])for(let i=0;i<3;i++){g.save();g.translate(i*w+(i===1?0:w),0);if(i!==1)g.scale(-1,1);g.drawImage(t,0,y,w,h+1);g.restore()}
    for(let i=0;i<3;i++){g.save();g.translate(i*w+(i===1?0:w),h);if(i!==1)g.scale(-1,1);g.drawImage(r,0,0,w,h);g.restore()}};
  const odak=(y,k)=>{const o=y[2]*k/1440;return[540-y[0]*1440*o,F/2+20-y[1]*1920*o,o]},genis=k=>{const o=.75*k;return[160+540*(1-k),230+900*(1-k),o]},ara=(a,b,x)=>a.map((v,i)=>v+(b[i]-v)*x);
  window.sar=t=>{const bit=G+P*N,i=Math.floor((t-G)/P),y=t-G-i*P;let c;
    if(t<G)c=genis(1+.02*t);else if(t<bit)c=ara(i?odak(YER[i-1],1.04):genis(1+.02*G),odak(YER[i],1+.04*y/P),gec(y/.6));else c=ara(odak(YER[N-1],1.04),genis(1+.012*(t-bit)),gec((t-bit)/.7));
    $("m").style.transform="translate("+c[0]+"px,"+c[1]+"px) scale("+c[2]+")";
    $("p").style.transform="translateY("+(1920-(1920-F)*(gec((t-G)/.6)-gec((t-bit)/.6)))+"px)";
    $("b1").style.opacity=1-s1((t-G+.05)/.25);
    R.forEach((r,j)=>{const a=t-G-j*P;r.style.opacity=s1((a-.22)/.22)*(1-(j<N-1?s1((a-P)/.18):0));r.style.transform="translateY("+(1-yum((a-.22)/.5))*36+"px)"});
    const u=t-bit-.45;$("b2").style.opacity=s1(u/.3);$("say").textContent=bicim(u>=.9?TOP:TOP*yum(u/.9))}`);
module.exports = { kapak, urun, son, video, sureOf };
