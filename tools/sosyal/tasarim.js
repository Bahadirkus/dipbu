/* Görsel dil: Dipbu kırmızısı, koyu yazı, açık zemin, Outfit yazı tipi (sitedekiyle aynı). Her işlev tam bir HTML sayfası döner. */
"use strict";
const fs = require("fs"), path = require("path"), AYAR = require("./ayar");
const KOK = path.join(__dirname, "..", ".."), R = AYAR.renk;
const oku = d => fs.readFileSync(path.join(KOK, d)), veri = (d, t) => `data:${t};base64,${oku(d).toString("base64")}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LOGO = veri("assets/logo.svg", "image/svg+xml"), LOGO_B = veri("assets/logo-white.svg", "image/svg+xml");
const TEMEL = `@font-face{font-family:Outfit;font-weight:100 900;src:url(${veri("assets/fonts/outfit-latin.woff2", "font/woff2")})}
@font-face{font-family:Outfit;font-weight:100 900;src:url(${veri("assets/fonts/outfit-latin-ext.woff2", "font/woff2")});unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20C0}
*{box-sizing:border-box;margin:0}body{font-family:Outfit,sans-serif;color:${R.koyu};overflow:hidden;letter-spacing:-.02em}`;
const sayfa = (g, y, css, ic, js = "") => `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${TEMEL}body{width:${g}px;height:${y}px;position:relative}${css}</style><body>${ic}<script>${js}</script></body></html>`;

/* ---- Kaydırmalı gönderi: 1080×1350 (4:5) ---- */
const K_CSS = `body{background:${R.zemin}}.ust{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:center;font-size:30px;color:${R.gri}}.ust img{height:62px}`;
const OK = h => `<svg height="${h}" viewBox="0 0 60 100"><path d="M18 0h24v58h18L30 100 0 58h18z" fill="#fff"/></svg>`;   // aşağı ok: yalnızca fiyat düşüşünde
const kapak = G => { const x = G.urunler[0]; return sayfa(1080, 1350, K_CSS + `body{background:${R.kirmizi};color:#fff}.ust{color:#fff}.e{position:absolute;left:72px;top:215px;font-size:50px;font-weight:600}
  .d{position:absolute;left:72px;top:330px;display:flex;align-items:flex-end;gap:30px;white-space:nowrap}.d b{font-size:${x.fark.length > 8 ? 190 : 230}px;line-height:.82;letter-spacing:-.06em;font-weight:700}
  .foto{position:absolute;right:72px;bottom:72px;width:430px;height:560px;border-radius:36px;background:#fff center/cover}.y{position:absolute;left:72px;bottom:72px;width:470px;height:560px;display:flex;flex-direction:column;justify-content:flex-end}
  .y b{font-size:52px;line-height:1.1;font-weight:700}.y em{font-style:normal;font-size:34px;line-height:1.25;margin-top:10px}.y s{font-size:42px;opacity:.75;margin-top:22px}.y i{font-style:normal;font-size:64px;font-weight:700;letter-spacing:-.04em}.y span{font-size:34px;margin-top:26px}`,
  `<div class="ust"><img src="${LOGO_B}"><span>${esc(G.tarihYazi)}</span></div><div class="e">Dipbu onaylı · Fiyatı düştü</div><div class="d">${OK(190)}<b>${esc(x.fark)}</b></div>
  <div class="foto" style="background-image:url(${x.veri})"></div><div class="y"><b>${esc(x.b)}</b><em>${esc(x.n)}</em><s>${esc(x.eski)}</s><i>${esc(x.f)}</i><span>${G.urunler.length} ürünün tamamı için kaydır</span></div>`); };
const urun = (G, i) => { const x = G.urunler[i]; return sayfa(1080, 1350, K_CSS + `.foto{position:absolute;left:72px;right:72px;top:160px;height:700px;background:#fff;border-radius:36px;overflow:hidden;display:flex;justify-content:center}.foto i{position:absolute;inset:-60px;background:center/cover;filter:blur(40px) brightness(1.04)}.foto img{position:relative;height:100%;max-width:100%;object-fit:contain}
  .y{position:absolute;left:72px;right:72px;top:900px}.b{font-size:34px;font-weight:600}.n{font-size:34px;line-height:1.25;color:${R.gri};margin-top:6px;min-height:85px}
  .f{display:flex;align-items:baseline;gap:28px;margin-top:22px}.f b{font-size:112px;line-height:1;letter-spacing:-3px;font-weight:700;color:${R.kirmizi}}.f s{font-size:46px;color:${R.gri};text-decoration-thickness:3px}
  .o{margin-top:30px;font-size:30px;color:${R.gri}}`,
  `<div class="ust"><img src="${LOGO}"><span>${i + 1} / ${G.urunler.length}</span></div><div class="foto"><i style="background-image:url(${x.veri})"></i><img src="${x.veri}"></div><div class="y"><div class="b">${esc(x.b)}</div><div class="n">${esc(x.n)}</div><div class="f"><b>${esc(x.f)}</b><s>${esc(x.eski)}</s></div>
  <div class="o">${esc(x.magaza)} · ${esc(x.cins)} · Önceki fiyat Dipbu kaydından</div></div>`); };
const son = G => sayfa(1080, 1350, K_CSS + `body{background:${R.koyu};color:#fff}.ust{color:#fff}h1{position:absolute;left:72px;top:380px;width:936px;font-size:100px;line-height:1.02;font-weight:700;letter-spacing:-3px}p{position:absolute;left:72px;top:760px;width:860px;font-size:42px;line-height:1.35;color:#d9d9de}
  small{position:absolute;left:72px;bottom:72px;width:936px;font-size:28px;line-height:1.4;color:#a5a5ad}`,
  `<div class="ust"><img src="${LOGO_B}"><span>${AYAR.site}</span></div><h1>Ürünleri daha sonra incelemek için kaydet.</h1><p>Beden ve güncel fiyat bilgisine profildeki bağlantıdan ulaşabilirsin.</p><small>Fiyatlar ${esc(G.tarihYazi)} tarihinde kontrol edilmiştir ve değişebilir.</small>`);

/* ---- Dikey video: 1080×1920. sar(t) sayfayı t. saniyedeki hâline getirir (kare kare kaydedilir, her seferinde aynı sonuç).
   Üstte ~250, altta ~420, sağda ~130 px uygulamaların kendi düğmelerine kalır; yazılar bu alanın dışında durur. ---- */
// Parçanın mankendeki yeri: [yatay %, dikey %, yakınlaştırma]
const YER = { ust: [50, 31, 1.75], ceket: [50, 31, 1.75], dis: [50, 33, 1.6], tek: [50, 42, 1.45], takim: [50, 38, 1.45], alt: [50, 62, 1.6], ayak: [50, 94, 1.75], canta: [44, 57, 1.9], kemer: [50, 44, 2.1] };
const GIRIS = 2.4, PARCA = 1.9, TOPLAM = 2.6, KAPANIS = 1.8;
const sureOf = G => GIRIS + PARCA * G.parca.length + TOPLAM + KAPANIS;
const video = G => sayfa(1080, 1920, `body{background:#c6c8cc}#m{position:absolute;left:-180px;top:0;width:1440px;height:1920px;transform-origin:0 0;will-change:transform}#m img{display:block;width:1440px;height:1920px}#m canvas{position:absolute;left:0;top:1919px;width:1440px;height:500px}
  .et{position:absolute;left:72px;bottom:440px;transform-origin:0 100%}.et i{display:inline-block;font-style:normal;background:#fff;border-radius:24px;padding:16px 28px;font-size:42px;font-weight:600;margin-bottom:16px}.et div{background:${R.kirmizi};color:#fff;border-radius:34px;padding:26px 44px 32px}.et small{display:block;font-size:42px;font-weight:500}.et b{display:block;font-size:136px;line-height:1;letter-spacing:-.045em;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
  .kart{position:absolute;left:72px;width:850px;top:1190px;background:#fff;border-radius:36px;padding:26px;display:flex;gap:28px;align-items:center;opacity:0}.kart i{flex:none;width:190px;height:230px;border-radius:22px;background:#f0f0f0 center/cover}
  .kart .b{font-size:34px;font-weight:600}.kart .n{font-size:32px;line-height:1.2;color:${R.gri};margin:4px 0 12px}.kart .f{font-size:72px;line-height:1;font-weight:700;letter-spacing:-2px;color:${R.kirmizi}}
  #son{position:absolute;inset:0;background:${R.kirmizi};color:#fff;transform:translateY(100%)}#son img{position:absolute;left:72px;top:560px;width:420px}#son b{position:absolute;left:72px;top:820px;width:900px;font-size:92px;line-height:1.05;letter-spacing:-2px;font-weight:700}#son span{position:absolute;left:72px;top:1060px;width:820px;font-size:44px;line-height:1.3}
  #yz{position:absolute;left:72px;top:262px;font-size:28px;font-weight:500;background:rgba(255,255,255,.88);border-radius:14px;padding:8px 16px}`,
  `<div id="m"><img src="${G.manken}"><canvas width="1440" height="4"></canvas></div><div id="yz">Yapay zekâ mankeni</div>
  <div class="et" id="et"><i>${G.cins === "kadin" ? "Kadın" : "Erkek"} · ${esc(G.baslik)}</i><div><small id="ek">Bu kombin ne kadar?</small><b id="say">${esc(G.toplamYazi)}</b></div></div>
  ${G.parca.map(p => `<div class="kart">${p.veri ? `<i style="background-image:url(${p.veri})"></i>` : ""}<div><div class="b">${esc(p.b)}</div><div class="n">${esc(p.n)}</div><div class="f">${esc(p.f)}</div></div></div>`).join("")}
  <div id="son"><img src="${LOGO_B}"><b>Kombinin parçaları Dipbu'da.</b><span>dipbu.app</span></div>`,
  `const YER=${JSON.stringify(G.parca.map(p => YER[p.rol] || [50, 45, 1.3]))},G=${GIRIS},P=${PARCA},T=${TOPLAM},N=YER.length,TOP=${G.toplam};
  const $=i=>document.getElementById(i),K=[...document.querySelectorAll(".kart")],s1=x=>Math.max(0,Math.min(1,x)),yum=x=>{x=s1(x);return 1-Math.pow(1-x,4)},gec=x=>{x=s1(x);return x*x*(3-2*x)};
  const bicim=n=>new Intl.NumberFormat("tr-TR",{maximumFractionDigits:0}).format(n);
  // Kamera: [x%, y%, ölçek]; parça y%'si ekranın 38%'ine getirilir ki alttaki kart örtmesin
  const kamera=(y,k)=>{const b=y[2]*k,X=540-y[0]/100*1440*b,Y=Math.min(0,Math.max(1920-1920*b-(y[1]>75?900:0),730-y[1]/100*1920*b));return[Math.min(0,Math.max(1080-1440*b,X)),Y,b]};
  const tam=k=>[540-720*k,960-960*k,k];
  // Zemin, fotoğrafın en alt satırıyla uzatılır: ayakkabıya yaklaşınca fotoğrafın kenarı görünmez
  const RS=document.querySelector("#m img"),zemin=()=>document.querySelector("#m canvas").getContext("2d").drawImage(RS,0,RS.naturalHeight-3,RS.naturalWidth,2,0,0,1440,4);RS.complete?zemin():RS.onload=zemin;
  window.sar=t=>{const bit=G+P*N;let i=Math.floor((t-G)/P),yerel=t-G-i*P,c;
    if(t<G)c=tam(1+.03*t);else if(t<bit){const on=i?kamera(YER[i-1],1.05):tam(1+.03*G),bu=kamera(YER[i],1+.05*yerel/P),g=gec(yerel/.5);c=on.map((v,j)=>v+(bu[j]-v)*g)}
    else{const on=kamera(YER[N-1],1.05),bu=tam(1),g=gec((t-bit)/.6);c=on.map((v,j)=>v+(bu[j]-v)*g)}
    $("m").style.transform="translate("+(c[0]+180)+"px,"+c[1]+"px) scale("+c[2]+")";
    K.forEach((k,j)=>{const y=t-G-j*P-.2,g=yum(y/.4),c2=gec((y-P+.3)/.2);k.style.opacity=s1(y/.15)*(1-c2);k.style.transform="translateY("+(1-g)*160+"px)"});
    // Etiket: açılışta toplam, parçalar geçerken gizli, sonda parçalar toplanmış olarak yeniden
    const u=t-bit-.25,v=t<G?1-gec((t-G+.3)/.3):yum(u/.35);$("et").style.opacity=s1(v*1.6);$("et").style.transform="scale("+(.85+.15*v)+")";
    $("ek").textContent=t<G?"Bu kombin ne kadar?":N+" parçanın toplamı";$("say").textContent=t<G||u>=1?${JSON.stringify(G.toplamYazi)}:bicim(TOP*yum(u))+" TL";
    $("son").style.transform="translateY("+(1-yum((t-bit-T)/.5))*100+"%)"};sar(0)`);
module.exports = { kapak, urun, son, video, sureOf, GIRIS };
