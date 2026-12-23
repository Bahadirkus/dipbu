/* Görsel dil, 5. sürüm (23 Aralık 2026): dipbu.app akışının devamı. Beyaz zemin, #f3f3f6 yuvarlak kart, siyah yazı, ikincil yazı #6b6b72,
   vurgu #d6143f. Cümle siyah başlar, kırmızı biter; fiyat sitedeki kırmızı düğmede durur. Yazı tipi Inter (OFL, tools/sosyal/font).
   Renkler tek yerde: RENK. Her işlev tam bir HTML sayfası döner; yerles() görseller çözüldükten sonra bir kez çağrılır. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar"), { VURUS } = require("./ses");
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
  const d=g.getImageData(0,0,W,H).data;let en=255;for(let x=0;x<W;x++)for(let y=0;y<H;y++)if(!x||!y||x===W-1||y===H-1)en=Math.min(en,d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2]);if(en<232)return;f.className="f duz";if(en<253)f.style.filter="brightness("+255/(en-1)+")";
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

/* ---- Dikey video: 1080×1920. Mağazanın kendi ürün fotoğrafları ekranı doldurur, kesmeler müziğin vuruşundadır (ses.VURUS). Yapay zekâ mankeni
   kullanılmaz (Bahadir, 23 Aralık 2026): renk ve ayrıntı mağazadakiyle aynı kalır.
   Açılış: dört vuruşta dört kare, cümle ilk kareden okunur. Parça: bir vuruş bütün, iki vuruş yakın, altında adı ve fiyatı. Kapanış: bütün parçalar yan yana, ortada toplam.
   yerles() her fotoğrafta kişinin ya da ürünün sınırını bulur, kadrajı ona göre kurar; sar(t) sayfayı t. saniyedeki hâline getirir (kare kare kaydedilir, hep aynı sonuç).
   Üstte 250, altta 320 px uygulamaların kendi düğmelerine kalır; yazı oraya girmez. ---- */
// Bütün boy fotoğrafta parçanın yeri: kişinin boyuna göre kadrajın üst kenarı ve boyu (yüz gözden değil, ağzın altından kesilir)
const YER = { ust: [.105, .5], ceket: [.105, .54], dis: [.105, .6], tek: [.105, .76], takim: [.105, .76], alt: [.4, .62] };
const URUN = ["ayak", "canta", "kemer"];   // tek başına çekilir: kadraja bütünüyle sığdırılır
const ACILIS = 4, PARCA = 3, KAPANIS = 7;   // vuruş
const sureOf = G => (ACILIS + PARCA * G.parca.length + KAPANIS) * VURUS;
const tek = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
// Kapanıştaki karelerin yeri: [sol, üst, en, boy]
const dizilis = n => { const sat = n < 3 ? Array(n).fill(1) : n === 3 ? [1, 2] : n === 4 ? [2, 2] : n === 5 ? [2, 3] : n === 6 ? [3, 3] : [3, n - 3], b = 1920 / sat.length; return sat.flatMap((k, i) => Array.from({ length: k }, (_, j) => [j * 1080 / k, i * b, 1080 / k, b])); };
const video = G => { const N = G.parca.length, A = G.acilis.yazi, ab = Math.min(150, Math.floor(960 / (Math.max(...A.map(s => s.length)) * .53))), kart = "background:rgba(255,255,255,.94);box-shadow:0 18px 60px rgba(20,20,30,.2)", D = dizilis(N), alt = G.moda || G.baslik;
  return sayfa(1080, 1920, `.kz{overflow:hidden;background:#fff}.kz img{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
  .kr{left:56px;top:1370px;width:900px;${kart};border-radius:44px;padding:32px 34px 32px 44px;display:flex;align-items:center;gap:28px;opacity:0}
  .fk{${kart};border-radius:22px;padding:14px 20px;font-size:36px;font-weight:700;letter-spacing:-.02em;white-space:nowrap}`,
  `<div class="a kz" id="k" style="inset:0">${G.parca.map(p => `<img class="fo" src="${p.veri}">`).join("")}</div>
  <div class="a" id="gl" style="left:0;right:0;bottom:0;height:1150px;background:linear-gradient(rgba(12,12,16,0),rgba(12,12,16,.26) 55%,rgba(12,12,16,.26))"></div>
  <div class="a h" id="b1" style="left:60px;top:${1560 - Math.round(ab * 2.08)}px;font-size:${ab}px;white-space:nowrap;color:#fff;text-shadow:0 2px 6px rgba(12,12,16,.3),0 4px 44px rgba(12,12,16,.6)">${esc(A[0])}<br>${esc(A[1])}</div>
  ${G.parca.map(p => `<div class="a kr"><div style="flex:1;min-width:0;line-height:1.24"><div style="font-size:46px;font-weight:650;letter-spacing:-.02em;${tek}">${esc(p.kisaAd)}</div><div class="m" style="font-size:34px;${tek}">${esc(p.b)}</div></div><div class="d" style="font-size:54px;border-radius:26px;padding:24px 28px">${esc(p.f)}</div></div>`).join("")}
  <div class="a" id="iz" style="inset:0;opacity:0">${G.parca.map((p, i) => `<div class="a kz so" style="left:${D[i][0]}px;top:${D[i][1]}px;width:${D[i][2]}px;height:${D[i][3]}px"><img src="${p.veri}"><div class="a fk${D[i][1] + D[i][3] < 1919 ? " fu" : ""}" style="${D[i][0] + D[i][2] > 1079 && D[i][0] ? "right" : "left"}:28px;${D[i][1] + D[i][3] < 1919 ? "bottom:215px" : N < 3 ? "top:240px" : "top:290px"}">${esc(p.f)}</div></div>`).join("")}</div>
  <div class="a" id="tp" style="left:220px;width:640px;top:${N < 3 ? 800 : 772}px;${kart};border-radius:52px;padding:38px 36px 36px;text-align:center;opacity:0">${logo("margin:0 auto 22px", 50)}<div style="font-size:${sigdir(alt, 560, 42)}px;font-weight:650;letter-spacing:-.02em;line-height:1.2">${esc(alt)}</div><div class="m" style="font-size:30px;margin-top:4px">${esc(G.kisi)} · ${N} parça · Toplam</div><div class="d" style="font-size:${G.toplamYazi.length > 8 ? 86 : 108}px;border-radius:34px;padding:34px 0 38px;margin-top:24px">${esc(G.toplamYazi)}</div></div>`,
  `const ROL=${JSON.stringify(G.parca.map(p => p.rol))},YER=${JSON.stringify(YER)},URUN=${JSON.stringify(URUN)},V=${VURUS},A=${ACILIS},P=${PARCA},N=ROL.length;
  const $=i=>document.getElementById(i),S=s=>[...document.querySelectorAll(s)],F=S(".fo"),KR=S(".kr"),SO=S(".so"),s1=x=>Math.max(0,Math.min(1,x)),yum=x=>1-Math.pow(1-s1(x),4),yay=x=>{x=s1(x);return x===1?1:1-Math.pow(2,-9*x)*Math.cos(x*7)};
  let B=[],C=[];
  // Fotoğrafın sınırı: zemin her satırda sol ve sağ kenardan okunur; ondan ayrılan yer kişidir ya da üründür. en, boy: fotoğrafın kendi ölçüsü
  const olc=(f,r)=>{const W=150,H=Math.round(W*f.naturalHeight/f.naturalWidth),c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.drawImage(f,0,0,W,H);const d=g.getImageData(0,0,W,H).data,p=(x,y)=>{const i=(y*W+x)*4;return[d[i],d[i+1],d[i+2]]},fk=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]));
    let a=W,b=0,u=H,v=0,ayri=0;for(let y=1;y<H-1;y++){const l=p(1,y),q=p(W-2,y);if(fk(l,q)>40)ayri++;let n=0,ia=W,ib=0;for(let x=2;x<W-2;x++){const k=p(x,y),z=l.map((e,i)=>e+(q[i]-e)*x/W);if(fk(k,z)>26){n++;ia=Math.min(ia,x);ib=Math.max(ib,x)}}if(n>2){a=Math.min(a,ia);b=Math.max(b,ib);u=Math.min(u,y);v=Math.max(v,y)}}
    const o=f.naturalWidth/W,s=p(1,1);if(b<=a||ayri>H*.25){a=0;b=W;u=0;v=H}
    return{en:f.naturalWidth,boy:f.naturalHeight,x:(a+b+1)/2*o,a:a*o,b:(b+1)*o,u:u*o,v:(v+1)*o,zemin:"rgb("+s+")",urun:URUN.includes(r),tamBoy:(v-u)>(b-a)*1.75&&ayri<=H*.25}};
  // Kadraj: [fotoğrafta orta x, orta y, görünen yükseklik]. e, y: karenin ölçüsü
  const kadraj=(m,r,yakin,e,y)=>{const o=e/y;
    if(m.urun){const h=Math.max((m.b-m.a)/(yakin?.96:.84)/o,(m.v-m.u)/(e<900?.72:yakin?.56:.48));return[m.x,(m.u+m.v)/2+h*(e>900?.09:0),h]}   // altındaki etikete girmez
    let h=Math.min(m.boy,m.en/o),x=m.x,c=m.boy/2,k=m.v-m.u;
    if(m.tamBoy&&YER[r]&&yakin){h=Math.max(Math.min(h,YER[r][1]*k),1920/2.6*y/1920);c=m.u+YER[r][0]*k+h/2}
    else if(yakin){h*=.76;c=r==="alt"?m.boy:m.u+h*.47}   // yarım boy ya da oturan: baş kadrajda kalır, altta pantolona inilir
    return[Math.max(h*o/2,Math.min(m.en-h*o/2,x)),Math.max(h/2,Math.min(m.boy-h/2,c)),h]};
  const koy=(f,k,e,y,b)=>{const s=y/k[2]*b;f.style.transform="translate("+(e/2-k[0]*s)+"px,"+(y/2-k[1]*s)+"px) scale("+s+")"};
  window.yerles=()=>{duz();B=F.map((f,i)=>olc(f,ROL[i]));
    F.concat(SO.map(s=>s.querySelector("img"))).forEach((f,i)=>{const m=B[i%N];if(m.urun)f.style.cssText+=";-webkit-mask:linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent),linear-gradient(transparent,#000 4%,#000 96%,transparent);-webkit-mask-composite:source-in"});
    SO.forEach((s,i)=>{const e=s.clientWidth,y=s.clientHeight,m=B[i];s.style.background=m.zemin;koy(s.querySelector("img"),kadraj(m,ROL[i],e<900,e,y),e,y,1)});
    // Çekimler: [vuruş, foto, yakın]. Açılışta yalnız giyilen parçalar: beyaz zemindeki üründe cümle okunmaz
    const g=B.map((m,i)=>i).filter(i=>!B[i].urun),q=g.length?g:B.map((m,i)=>i),l=[];for(let i=0;i<A;i++)l.push(q.length>1?[1,q[(i<q.length?i:i+1)%q.length],i<q.length?1:0]:[1,q[0],i%2]);
    for(let i=0;i<N;i++)l.push([1,i,0],[P-1,i,1]);let t=0;C=l.map(([v,f,y])=>{const c={t:t*V,s:v*V,f,y};t+=v;return c})};
  window.sar=t=>{const bit=(A+P*N)*V,j=Math.max(0,C.findLastIndex(c=>c.t<=t+1e-6)),c=C[j],y=Math.min(t,bit)-c.t,m=B[c.f];
    F.forEach((f,i)=>f.style.visibility=i===c.f?"visible":"hidden");$("k").style.background=m.zemin;koy(F[c.f],kadraj(m,ROL[c.f],c.y,1080,1920),1080,1920,1+(j?.07*Math.exp(-y*13):0)+.022*y/V*(m.urun?.6:1));
    const g=1-s1((t-A*V+.08)/.08);$("b1").style.opacity=$("gl").style.opacity=g;
    KR.forEach((k,i)=>{const u=t-(A+P*i)*V;k.style.opacity=s1((u-.06)/.1)*(1-s1((u-P*V+.07)/.07));k.style.transform="translateY("+(1-yay((u-.06)/.6))*140+"px)"});
    const u=t-bit;$("iz").style.opacity=u>=0?1:0;SO.forEach((s,i)=>{const q=u-i*V/2;s.style.opacity=q>=-1e-6?1:0;s.style.transform="scale("+(1+.08*Math.exp(-Math.max(0,q)*12))+")"});
    const q=u-N*V/2;$("tp").style.opacity=s1((q+.01)/.08);$("tp").style.transform="scale("+(.86+.14*yay(q/.6))+")"}`); };
/* ---- Hikâye: 1080×1920 görsel, yalnız ürün fotoğrafları. Kombinde videonun son karesidir; toplam yukarı alınır, altındaki 1100-1240 arası bağlantı
   çıkartmasına kalır. Ürün gönderisinde çıkartmanın yeri 1400-1580 arasıdır. Üstte 250, altta 320 px uygulamanındır. ---- */
const hikaye = G => { if (G.parca) return video(G).replace("</body>", `<style>#tp{top:636px!important}.fu{bottom:345px!important}</style><script>{const s=window.sar;window.sar=()=>s(999)}</script></body>`);
  const l = G.urunler.slice(0, 6), uc = l.length > 4, sat = Math.ceil(l.length / (uc ? 3 : 2)), en = uc ? 306 : 472, boy = Math.floor((830 - 24 * (sat - 1)) / sat) - 88;
  return sayfa(1080, 1920, `.g{left:56px;top:550px;width:968px;display:flex;flex-wrap:wrap;gap:24px;justify-content:center}.g>div{width:${en}px}.g .r{position:relative;overflow:hidden;height:${boy}px;border-radius:36px;background:${RENK.kart}}`,
  `<div class="a h" style="left:56px;top:256px;width:968px;font-size:104px">Fiyatı yeni düşen<br><span class="k">${l.length} ürün</span></div>
  <div class="a g">${l.map(x => `<div><div class="r"><img class="f" src="${x.veri}"></div><div style="display:flex;justify-content:space-between;gap:12px;margin:12px 6px 0;font-size:${uc ? 26 : 32}px;line-height:1.3;height:76px"><span class="m" style="${tek}">${esc(x.b)}</span><b style="white-space:nowrap">${esc(x.f)}</b></div></div>`).join("")}</div>`); };
module.exports = { RENK, esc, sayfa, logo, tek, hikaye, kapak, urun, son, video, sureOf };
