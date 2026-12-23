/* Reels havuzu: günün kombininden bağımsız video biçimleri. Görsel dil tasarim.js ile aynı (beyaz sayfa, gri kart, siyah başlar kırmızı biter).
   Her biçim { html, sure } döner; sayfadaki sar(t) t. saniyeyi çizer. İlk karede konu okunur: akışta donuk ilk kare görünür.
   Üstte 250, altta 320 px uygulamaların düğmelerine kalır. Ürün: { veri, b, kisaAd, fiyat, f, eski?, eskiYazi?, rol? } */
"use strict";
const { RENK, YER, esc, sayfa, logo, tek } = require("./tasarim");
const ORTAK = `const $=i=>document.getElementById(i),S=s=>[...document.querySelectorAll(s)],s1=x=>Math.max(0,Math.min(1,x)),yum=x=>1-Math.pow(1-s1(x),4),gec=x=>{x=s1(x);return x<.5?8*x*x*x*x:1-Math.pow(2-2*x,4)/2},yay=x=>{x=s1(x);return x===1?1:1-Math.pow(2,-9*x)*Math.cos(x*7)},ara=(a,b,x)=>a.map((v,i)=>v+(b[i]-v)*x),kutu=(e,k)=>{const s=e.style;[s.left,s.top,s.width,s.height]=k.map(v=>v+"px")};
  const para=n=>{const k=Math.round(n*100)%100;return new Intl.NumberFormat("tr-TR",{minimumFractionDigits:k?2:0,maximumFractionDigits:k?2:0,useGrouping:"always"}).format(n)+" TL"};`;
const son = (a, b, not) => `<div class="a" id="son" style="inset:0;background:#fff;opacity:0"><div class="a h" style="left:56px;right:56px;top:620px;font-size:128px">${esc(a)}<br><span class="k">${esc(b)}</span></div>${logo("position:absolute;left:60px;top:970px", 84)}<div class="a m" style="left:60px;top:1100px;font-size:32px;line-height:1.4;width:900px">${esc(not)}</div></div>`;

/* Bütün boy mankende çekilmiş fotoğrafta yalnız anlatılan parça görünsün: kirp = [büyütme, fotoğrafta bakılan yükseklik %] */
const foto = p => `<div style="position:absolute;inset:0;${p.kirp ? `transform:scale(${p.kirp[0]})` : ""}"><img class="f" src="${p.veri}"${p.kirp ? ` style="object-position:50% ${p.kirp[1]}%"` : ""}></div>`;

/* Fiyat tahmini: tek ürün, üçten geriye sayım, sonra gerçek fiyat. Ürünler ya da markalar birbiriyle karşılaştırılmaz; bütün ürünler aynı mağazadan olmalı */
function tahmin({ urunler, tarih }) {
  const T = 3.3, A = 2.1, N = urunler.length, SON = 2.4;
  if (new Set(urunler.map(p => p.s)).size > 1) throw new Error("tahmin: ürünler tek mağazadan olmalı");
  return { sure: T * N + SON, kapak: 1.2, html: sayfa(1080, 1920, `.gz{left:56px;top:600px;width:968px;height:900px;border-radius:56px;overflow:hidden;background:${RENK.kart}}#say{left:540px;top:1330px;width:190px;height:190px;margin:-95px;border-radius:50%;background:#fff;box-shadow:0 14px 50px rgba(20,20,30,.22);display:flex;align-items:center;justify-content:center;font-size:108px;font-weight:700;letter-spacing:-.04em}`,
    `<div class="a h" style="left:56px;top:262px;font-size:150px;white-space:nowrap">Sence bu<br><span class="k">kaç TL?</span></div><div class="a m" id="kac" style="right:60px;top:290px;font-size:40px;font-weight:600"></div>
    ${urunler.map(p => `<div class="a tur" style="inset:0"><div class="a gz">${foto(p)}</div><div class="a py" style="left:56px;right:56px;top:1262px;text-align:center"><span class="d" style="display:inline-block;font-size:112px;border-radius:40px;padding:34px 48px 38px;line-height:1;white-space:nowrap">${esc(p.f)}</span></div>
      <div class="a" style="left:60px;right:60px;top:1524px;font-size:40px;${tek}"><b style="font-weight:650">${esc(p.kisaAd)}</b> <span class="m">${esc(p.b)}</span></div></div>`).join("")}<div class="a" id="say"></div>${son("Tahminin", "tuttu mu?", `Fiyatlar ${tarih} tarihinde mağazanın sayfasından kontrol edildi, değişebilir.`)}`,
    `${ORTAK}const T=${T},A=${A},N=${N},TR=S(".tur");window.yerles=()=>{duz()};
    window.sar=t=>{const i=Math.min(N-1,Math.floor(t/T)),y=t-i*T,ac=y-A,cik=i<N-1?gec((y-T+.3)/.3):0;$("kac").textContent=(i+1)+" / "+N;
      TR.forEach((e,j)=>{e.style.display=j===i?"":"none"});const e=TR[i],g=i?yum(y/.45):1;e.style.transform="translateX("+((1-g)*1080-cik*1080)+"px)";
      e.querySelector(".gz").firstChild.firstChild.style.scale=1+.05*y/T;const p=e.querySelector(".py");p.style.opacity=s1(ac/.08);p.style.transform="scale("+(ac<0?.6:.6+.4*yay(ac/.55))+")";
      const n=Math.ceil((A-y)/.6),q=((A-y)/.6)%1,d=$("say");d.style.opacity=ac<0&&n<=3&&n>0?1:0;d.textContent=Math.max(1,Math.min(3,n));d.style.transform="scale("+(.86+.14*yay((1-q)/.6)+.12*Math.max(0,q-.75)*4)+")";
      const z=t-T*N;$("son").style.opacity=z>=0?s1(z/.2):0;$("son").style.transform="translateY("+(1-yum(z/.5))*40+"px)"};`) };
}

/* Fiyat düşüşü: ürün bütün ekranda, eski fiyatın üstü çizilir ve yerine yenisi gelir. Arada gerçek olmayan hiçbir rakam gösterilmez. Eski fiyat hem kaydımızda hem mağazanın sayfasında aynı olmalı */
function dusus({ urunler, tarih }) {
  const T = 2.7, N = urunler.length, SON = 2.8;
  return { sure: T * N + SON, kapak: 2.2, html: sayfa(1080, 1920, `.rk{left:56px;top:330px;font-size:168px;font-weight:700;letter-spacing:-.05em;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}.gz{left:56px;top:548px;width:968px;height:960px;border-radius:56px;overflow:hidden;background:${RENK.kart}}.gz img.dolu{will-change:transform}.g{left:56px;top:560px;width:968px;display:flex;flex-wrap:wrap;gap:24px}.g>div{width:472px}.g .r{position:relative;overflow:hidden;height:360px;border-radius:40px;background:${RENK.kart}}`,
    `${urunler.map(x => `<div class="a tur" style="inset:0"><div class="a" style="left:60px;right:56px;top:262px;font-size:44px;font-weight:600;${tek}"><span>${esc(x.kisaAd)}</span> <span class="m" style="font-weight:400">${esc(x.b)}</span></div>
      <div class="a rk" style="font-size:${Math.min(168, Math.floor(968 / (x.eskiYazi.length * .56)))}px"><span></span><i style="position:absolute;left:-6px;right:-6px;top:54%;height:14px;border-radius:7px;background:${RENK.vurgu};transform-origin:0 50%"></i></div><div class="a gz">${foto(x)}</div>
      <div class="a d yz" style="left:92px;top:584px;font-size:104px;border-radius:36px;padding:28px 34px 28px"><span style="font-size:.5em;vertical-align:.5em">%</span>${x.pct}</div>
      <div class="a eb" style="left:56px;top:1536px;font-size:40px;line-height:1"><span class="m">Önceki fiyat</span> <del>${esc(x.eskiYazi)}</del></div></div>`).join("")}
    <div class="a" id="son" style="inset:0;background:#fff;opacity:0"><div class="a h" style="left:56px;top:270px;font-size:128px">Fiyatı<br><span class="k">düşenler.</span></div>
      <div class="a g">${urunler.slice(0, 4).map(x => `<div class="kc"><div class="r">${foto(x)}</div><div style="margin:14px 6px 0;font-size:40px;font-weight:700;letter-spacing:-.02em">${esc(x.f)}</div></div>`).join("")}</div>
      <div class="a m" style="left:60px;top:1486px;width:700px;font-size:26px;line-height:1.4">Önceki ve yeni fiyatlar ${esc(tarih)} tarihinde<br>mağazaların sayfalarından kontrol edildi, değişebilir.</div>${logo("position:absolute;right:60px;top:1492px", 60)}</div>`,
    `${ORTAK}const T=${T},N=${N},D=${JSON.stringify(urunler.map(x => [x.eski, x.fiyat]))},TR=S(".tur"),KC=S(".kc");window.yerles=()=>{duz();};
    window.sar=t=>{const i=Math.min(N-1,Math.floor(t/T)),y=t-i*T;TR.forEach((e,j)=>{e.style.display=j===i?"":"none"});
      const e=TR[i],r=e.querySelector(".rk"),[a,b]=D[i],yeni=y>=1.3,g=i?yum(y/.4):1,c=i<N-1?gec((y-T+.25)/.25):0;
      r.firstChild.textContent=para(yeni?b:a);r.style.color=yeni?"${RENK.vurgu}":"${RENK.yazi}";r.lastChild.style.transform="scaleX("+(yeni?0:gec((y-.75)/.4))+")";const v=y-1.3;r.style.transformOrigin="0 60%";r.style.transform="scale("+(1+.07*(v>0?Math.exp(-7*v)*Math.cos(v*9):0))+")";
      const z=e.querySelector(".gz"),f=z.firstChild.firstChild;z.style.transform="translateY("+((1-g)*900)+"px)";f.style.scale=1+.05*y/T;
      const p=yay(v/.5),k=e.querySelector(".yz");k.style.opacity=v>0?1:0;k.style.transform="rotate(-4deg) scale("+(v>0?.5+.5*p:.5)+")";e.querySelector(".eb").style.opacity=s1((y-1.2)/.25);e.style.opacity=1-c;
      const s=t-T*N;$("son").style.opacity=t>=T*N?s1(s/.2):0;KC.forEach((k,j)=>{const w=yum((s-.1-j*.08)/.5);k.style.opacity=w;k.style.transform="translateY("+(1-w)*70+"px)"})};`) };
}

/* Mankende gör: ayrı ayrı ürün fotoğrafları mankende birleşir. Fiyat yazmaz: fiyat değişince eskimez. manken: zemini kesilmiş PNG (kes.py) */
function mankende({ urunler, manken }) {
  const N = urunler.length, G = 2.3, B = 1.5, P = 1.05, SON = 2.8, bh = Math.floor((1290 - 24 * (N - 1)) / N);
  const SAYI = ["", "", "iki", "üç", "dört", "beş", "altı"][N];
  return { sure: G + B + P * N + SON, kapak: G + B + .4, html: sayfa(1080, 1920, `#z{overflow:hidden}#m{left:0;top:0;width:1536px;height:2048px;transform-origin:0 0}#gl{left:0;top:0;width:560px;height:64px;border-radius:50%;background:radial-gradient(closest-side,rgba(20,20,30,.26),rgba(20,20,30,0));transform-origin:0 0}#cz{height:8px;background:${RENK.vurgu};left:0;right:0;box-shadow:0 0 40px 10px rgba(214,20,63,.35)}
    .pr{overflow:hidden;border-radius:44px;background:${RENK.kart}}.nk{width:48px;height:48px;margin:-24px;border-radius:50%;background:${RENK.vurgu};border:9px solid #fff;box-shadow:0 6px 20px rgba(20,20,30,.3)}.lb{background:#fff;border-radius:22px;padding:14px 20px;font-size:32px;font-weight:650;box-shadow:0 12px 40px rgba(20,20,30,.18);white-space:nowrap;line-height:1.2}`,
    `<div class="a h" id="b1" style="left:56px;top:270px;font-size:112px;white-space:nowrap">Bu ${SAYI} parça<br><span class="k">birlikte nasıl durur?</span></div>
    <div class="z" id="z"><div class="a" id="gl"></div><img class="a" id="m" src="${manken}"><div class="a" id="cz"></div><div class="a m" style="left:34px;top:26px;font-size:24px" id="yz">Yapay zekâ görseli</div><div class="a nk" id="nk"></div><div class="a lb" id="lb"></div></div>
    ${urunler.map(p => `<div class="a pr"><img class="f" src="${p.veri}"${p.rol === "alt" ? ' style="object-position:50% 100%;transform:scale(1.45);transform-origin:50% 88%"' : ""}></div>`).join("")}
    <div class="a h" id="b2" style="left:56px;top:1236px;font-size:96px;white-space:nowrap">Sen de Dipbu'da<br><span class="k">Mankende gör'ü dene.</span></div>${logo("position:absolute;left:60px;top:1496px;opacity:0", 72).replace("<img", '<img id="lg"')}`,
    `${ORTAK}const N=${N},G=${G},B=${B},P=${P},YER=${JSON.stringify(urunler.map(p => YER[p.rol] || null))},ROL=${JSON.stringify(urunler.map(p => p.rol))},AD=${JSON.stringify(urunler.map(p => p.kisaAd))},PR=S(".pr");let ALT=.97;
    window.yerles=()=>{duz();const W=192,H=256,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.drawImage($("m"),0,0,W,H);const d=g.getImageData(0,0,W,H).data,v_=(x,y)=>d[(y*W+x)*4+3]>128;
      for(let y=H-1;y>0;y--){let v=0;for(let x=0;x<W;x++)v+=v_(x,y);if(v>2){ALT=(y+1)/H;break}}
      const ay=Math.round((ALT-.035)*H);let a=-1,b=-1;for(let x=0;x<W;x++){if(v_(x,ay)){if(a<0)a=x;b=x}else if(a>=0&&b-a>4)break;else a=-1}ROL.forEach((r,i)=>{if(r==="ayak"&&a>=0)YER[i]=[(a+b)/2/W,ay/H]})};
    const en2=N>4?306:472,sat=Math.ceil(N/(N>4?3:2)),boy=(980-24*(sat-1))/sat,ilk=i=>[56+(i%(N>4?3:2))*(en2+24),560+Math.floor(i/(N>4?3:2))*(boy+24),en2,boy],yan=i=>[760,270+i*(${bh}+24),264,${bh}];
    const K0=[56,560,968,980],K1=[56,270,680,1290],K2=[56,270,968,920];
    window.sar=t=>{const u=t-G,s=t-G-B-P*N,o=gec(u/.8),kap=gec(s/.7);
      PR.forEach((e,i)=>{const g=t<.001||i===0?1:yay((t+.6-i*.16)/.6),k=ara(ilk(i),yan(i),gec((u-i*.05)/.7));kutu(e,k);const vur=u>B+i*P&&u<B+(i+1)*P;e.style.opacity=s1((t+.6-i*.16)/.1)*(1-s1(s/.25));e.style.transform="translateX("+kap*320+"px) scale("+(t<G?.7+.3*g:1)+")";e.style.boxShadow=vur?"0 0 0 9px ${RENK.vurgu}":"none"});
      const z=s>0?ara(K1,K2,kap):K1;kutu($("z"),z);$("z").style.opacity=s1((u-.25)/.3);
      const h=s>0?1236+(900-1236)*kap:1236+18*s1(u/8),w=h*.75,x=z[2]/2-w/2,yy=(z[3]-h)/2+(s>0?0:0);$("m").style.transform="translate("+x+"px,"+yy+"px) scale("+h/2048+")";
      const c=gec((u-.55)/.95),cy=yy+h*(.02+.98*c);$("m").style.clipPath="inset(0 0 "+(1-(.02+.98*c))*100+"% 0)";$("cz").style.top=cy+"px";$("cz").style.opacity=c>0&&c<1?1:0;
      $("gl").style.transform="translate("+(x+w*.26)+"px,"+(yy+h*(ALT-.014))+"px) scale("+w*.48/560+","+h*.034/64+")";$("gl").style.opacity=c>=1?1:0;$("yz").style.opacity=s1((u-.6)/.3);
      const j=Math.floor((u-B)/P),q=u-B-j*P,Y=j>=0&&j<N?YER[j]:null;for(const e of [$("nk"),$("lb")])e.style.opacity=Y?s1(q/.08)*(1-s1((q-P+.1)/.1)):0;
      if(Y){const px=x+Y[0]*w,py=yy+Y[1]*h;$("nk").style.left=px+"px";$("nk").style.top=py+"px";$("nk").style.transform="scale("+yay(q/.45)+")";$("lb").textContent=AD[j];$("lb").style.left=px+38+"px";$("lb").style.top=py-34+"px";$("lb").style.transform="translateX("+(1-yum(q/.3))*30+"px)"}
      const b=1-s1((u-.05)/.2);$("b1").style.opacity=b;$("b1").style.transform="translateY("+-50*gec(u/.4)+"px)";const r=yum((s-.35)/.5);$("b2").style.opacity=r;$("b2").style.transform="translateY("+(1-r)*50+"px)";$("lg").style.opacity=s1((s-.7)/.3)};`) };
}

/* Bütçe: bütçe yukarıda durur, her parça eklendikçe kalan para bir kerede değişir (arada sayan rakam yok). Toplam bütçeyi aşmamalı */
function butce({ urunler, tutar, tarih }) {
  const T = 1.9, N = urunler.length, SON = 3.4, top = Math.round(urunler.reduce((a, p) => a + p.fiyat, 0) * 100) / 100;
  if (top > tutar) throw new Error("bütçe aşıldı: " + top);
  const yaz = n => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: "always" }).format(n) + " TL";
  let k = tutar; const kalan = [tutar, ...urunler.map(p => k = Math.round((k - p.fiyat) * 100) / 100)];
  return { sure: T * N + SON, kapak: .8, toplam: top, html: sayfa(1080, 1920, `.kc{overflow:hidden;border-radius:52px;background:${RENK.kart}}#cb{left:56px;top:640px;width:968px;height:16px;border-radius:10px;background:${RENK.kart};overflow:hidden}#cb i{position:absolute;inset:0;border-radius:10px;background:${RENK.vurgu};transform-origin:0 0}#kl{left:56px;top:548px;font-size:72px;font-weight:700;letter-spacing:-.04em;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}`,
    `<div id="u1"><div class="a h" style="left:56px;top:262px;font-size:102px;white-space:nowrap">${esc(yaz(tutar))}'nin altında<br><span class="k">tam kombin.</span></div><div class="a" id="kl"></div><div class="a m" id="ky" style="right:56px;top:576px;font-size:36px">kalan bütçe</div><div class="a" id="cb"><i></i></div></div>
    <div class="a h" id="u2" style="left:56px;top:262px;font-size:112px;white-space:nowrap;opacity:0">Toplam<br><span class="k" style="font-variant-numeric:tabular-nums">${esc(yaz(top))}</span></div>
    ${urunler.map(p => `<div class="a kc">${foto(p)}<div class="a et" style="left:28px;bottom:28px;background:#fff;border-radius:26px;padding:18px 26px 20px;box-shadow:0 12px 40px rgba(20,20,30,.16);white-space:nowrap;transform-origin:0 100%"><div style="font-size:34px;line-height:1.25">${esc(p.kisaAd)} <span class="m">${esc(p.b)}</span></div><div style="font-size:58px;font-weight:700;letter-spacing:-.03em;line-height:1.1">${p.sepette ? '<span style="font-size:.6em;font-weight:600;letter-spacing:0">Sepette </span>' : ""}${esc(p.f)}</div></div></div>`).join("")}
    <div class="a m" id="nt" style="left:60px;top:1524px;width:640px;font-size:26px;line-height:1.4;opacity:0">Fiyatlar ${esc(tarih)} tarihinde<br>kontrol edildi, değişebilir.</div>${logo("position:absolute;right:60px;top:1530px;opacity:0", 60).replace("<img", '<img id="lg"')}`,
    `${ORTAK}const T=${T},N=${N},K=${JSON.stringify(kalan)},KC=S(".kc"),ET=S(".et");window.yerles=()=>{duz()};
    const B0=[56,692,968,850],son=i=>[56+(i%2)*496,540+Math.floor(i/2)*484,472,460];
    window.sar=t=>{const i=Math.min(N-1,Math.floor(t/T)),s=t-T*N,q=gec(s/.75),y=t-i*T,m=gec((y-.6)/.4),n=y>=.8?K[i+1]:K[i];
      $("kl").textContent=para(n);$("kl").style.transformOrigin="0 60%";const v=y-.8;$("kl").style.transform="scale("+(1+.06*(v>0?Math.exp(-8*v)*Math.cos(v*10):0))+")";$("cb").firstChild.style.transform="scaleX("+(K[i]+(K[i+1]-K[i])*m)/K[0]+")";
      $("u1").style.opacity=1-s1(s/.2);$("u2").style.opacity=s1((s-.25)/.3);$("u2").style.transform="translateY("+(1-yum((s-.25)/.5))*40+"px)";
      KC.forEach((e,j)=>{const g=j?yum((t-j*T)/.5):1,x=t>=(j+1)*T?s1((t-(j+1)*T)/.5):0;let k=B0.slice();if(s>0)k=ara(j===N-1?B0:[son(j)[0],1960,472,460],son(j),j===N-1?q:yum((s-.15-j*.09)/.6));kutu(e,k);
        e.style.display=t<j*T||(s<=0&&x>=1)?"none":"";e.style.zIndex=s>0&&j===N-1?0:j;e.style.transform=s>0?"none":"translateY("+(1-g)*1000+"px) scale("+(1-.06*yum(x))+")";
        const w=s>0?.72:1,z=j?yay((t-j*T-.35)/.5):1;ET[j].style.opacity=j?s1((t-j*T-.35)/.1):1;ET[j].style.transform="scale("+(s>0?1-.36*(j===N-1?q:1):.7+.3*z)+")";ET[j].style.left=ET[j].style.bottom=(s>0?18:28)+"px"});
      $("nt").style.opacity=$("lg").style.opacity=s1((s-.9)/.3)};`) };
}

/* Tek parça, iki kombin: ortak parça solda sabit durur, sağdaki iki parça değişir; sonunda iki kombin yan yana. Fiyat yazmaz: bekleyebilir */
function ikiKombin({ ortak, ad, kombinler }) {
  const G = 1.1, T = 2.6, SON = 3.4, kt = (p, c, st = "") => `<div class="a kc ${c}" style="${st}">${foto(p)}<div class="a et">${esc(p.kisaAd)} <span class="m">${esc(p.b)}</span></div></div>`;
  return { sure: G + T * 2 + SON, kapak: 2.6, html: sayfa(1080, 1920, `.kc{overflow:hidden;border-radius:48px;background:${RENK.kart}}.et{left:22px;bottom:22px;background:#fff;border-radius:20px;padding:12px 18px 13px;font-size:30px;font-weight:600;white-space:nowrap;box-shadow:0 8px 30px rgba(20,20,30,.14);line-height:1.2}.et .m{font-weight:400}.no{width:104px;height:104px;border-radius:50%;background:${RENK.vurgu};color:#fff;font-size:60px;font-weight:700;display:flex;align-items:center;justify-content:center;letter-spacing:-.03em}`,
    `<div class="a h" id="b1" style="left:56px;top:262px;font-size:136px;white-space:nowrap">Tek ${esc(ad)},<br><span class="k">iki kombin.</span></div>
    <div class="a h" id="b2" style="left:56px;top:262px;font-size:136px;white-space:nowrap;opacity:0">Hangisini<br><span class="k">giyerdin?</span></div>
    ${kt(ortak, "or")}${kombinler.map(k => k.map(p => kt(p, "dg")).join("")).join("")}${kt(ortak, "o2")}<div class="a no">1</div><div class="a no">2</div>
    ${logo("position:absolute;left:60px;top:1520px;opacity:0", 68).replace("<img", '<img id="lg"')}`,
    `${ORTAK}const G=${G},T=${T},O=S(".or")[0],O2=S(".o2")[0],DG=S(".dg"),NO=S(".no");window.yerles=()=>{duz()};
    const A0=[56,610,968,900],A1=[56,610,472,900],D=j=>[552,610+(j%2)*462,472,438],F=(k,s)=>[56+k*496,610+s*292,472,276];
    window.sar=t=>{const s=t-G-2*T,q=gec(s/.7),a=gec((t-G+.25)/.6);
      kutu(O,s>0?ara(A1,F(0,0),q):ara(A0,A1,a));O2.style.display=s>0?"":"none";kutu(O2,ara(A1,F(1,0),q));O2.style.zIndex=0;O.style.zIndex=1;
      DG.forEach((e,j)=>{const k=j>>1,r=j%2,b=G+k*T+r*.16,g=yum((t-b)/.55),c=k===0?gec((t-G-T-r*.08)/.35):0;
        if(s>0){e.style.display="";const z=k===0?yum((s-.25-r*.08)/.6):q;kutu(e,k===0?ara([56,1960+r*292,472,276],F(0,1+r),z):ara(D(j),F(1,1+r),z));e.style.transform="none";e.style.opacity=1}
        else{e.style.display=t<b||c>=1?"none":"";kutu(e,D(j));e.style.transform="translateX("+((1-g)*560+c*560)+"px)"}});
      for(const e of S(".et"))e.style.opacity=1-s1(s/.15);
      NO.forEach((e,k)=>{const b=G+.45+k*T,f=yay((s-.6-k*.12)/.5),v=yay((t-b)/.5);if(s>0){e.style.left=56+k*496+20+"px";e.style.top="630px";e.style.opacity=s1((s-.6-k*.12)/.1);e.style.transform="scale("+f*.8+")"}else{e.style.left="488px";e.style.top="1008px";e.style.opacity=t<b?0:k===0?1-s1((t-G-T)/.2):1;e.style.transform="scale("+v+")"}e.style.zIndex=5});
      $("b1").style.opacity=1-s1(s/.2);const w=yum((s-.25)/.5);$("b2").style.opacity=s1((s-.25)/.3);$("b2").style.transform="translateY("+(1-w)*40+"px)";$("lg").style.opacity=s1((s-.9)/.3)};`) };
}
module.exports = { tahmin, dusus, mankende, butce, ikiKombin };
