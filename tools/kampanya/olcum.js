// Geçici ölçüm: hangi mağazada kampanya koşulu ve tarihiyle okunabiliyor (PR'dan önce silinir)
const fs=require("fs"),robots=require("../feed/robots.js");const UA="DipbuBot/1.0 (+https://dipbu.app)";
const M={koton:"https://www.koton.com",gap:"https://www.gap.com.tr",ms:"https://www.marksandspencer.com.tr",sportive:"https://www.sportive.com.tr",puma:"https://tr.puma.com",hatemoglu:"https://www.hatemoglu.com",saatsaat:"https://www.saatvesaat.com.tr",slazenger:"https://www.slazenger.com.tr",kutahyaporselen:"https://www.kutahyaporselen.com",columbia:"https://www.columbia.com.tr",hotic:"https://www.hotic.com.tr",jeanslab:"https://www.jeanslab.com",tac:"https://www.tac.com.tr",linens:"https://www.linens.com.tr",dagi:"https://www.dagi.com.tr"};
const w={};new Function("window",fs.readFileSync("data/products.js","utf8"))(w);
const uyku=ms=>new Promise(r=>setTimeout(r,ms));
const al=async u=>{try{const r=await fetch(u,{headers:{"User-Agent":UA,"Accept-Language":"tr"},signal:AbortSignal.timeout(25000)});return{st:r.status,b:await r.text(),u:r.url}}catch(e){return{st:0,b:"",u}}};
const metin=h=>h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ¦ ").replace(/&nbsp;/g," ").replace(/&#39;|&#x27;|&rsquo;/g,"'").replace(/&amp;/g,"&").replace(/(\s*¦\s*)+/g," ¦ ").replace(/\s+/g," ");
const parca=(t,re,n,once=90,son=160)=>{const o=[];let m,l=-1;re.lastIndex=0;while((m=re.exec(t))&&o.length<n){if(m.index<l)continue;o.push(t.slice(Math.max(0,m.index-once),m.index+son));l=m.index+son}return o};
const TARIH=/\d{1,2}\s*(?:Aralık|Ocak|Şubat|Kasım)|\d{1,2}[./]\d{1,2}[./]20\d\d/g,KOSUL=/sepette|kampanya|(?:ve )?üzeri|al \d öde|\d\.? ürüne/gi;
(async()=>{const out={};await Promise.all(Object.entries(M).map(async([s,kok])=>{const L=[];out[s]=L;const y=(...a)=>L.push(a.join(" "));
 const rb=await al(kok+"/robots.txt");y("robots",rb.st);if(rb.st!==200&&rb.st!==404)return;const k=robots.coz(rb.st===200?rb.b:""),ara=Math.max(1500,k.gecikme()*1000);y("gecikme",k.gecikme());
 const git=async u=>{const q=new URL(u);if(!k.izin(UA,q.pathname+q.search)){y("ROBOTS YASAK",u);return null}await uyku(ara);const r=await al(u);y("GET",r.st,r.b.length,u,r.u!==u?"→ "+r.u:"");if(r.st===403||r.st===429||r.st===503||/captcha|cf-chl|just a moment/i.test(r.b.slice(0,5000))){y("ENGEL olabilir");if(r.st!==200)throw 0}return r.st===200?r:null};
 try{
  const a=await git(kok+"/");let link=new Map();if(a){let m;const re=/<a\b[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi;while(m=re.exec(a.b)){let u;try{u=new URL(m[1].replace(/&amp;/g,"&"),a.u)}catch(e){continue}const ad=metin(m[2]).replace(/¦/g,"").trim(),alt=(m[2].match(/alt="([^"]+)"/)||[])[1]||"";if(/kampany|firsat|campaign|sepette|indirim/i.test(u.pathname)||/kampanya|sepette|fırsat|öde/i.test(ad+alt))link.set(u.href,(ad+" | "+alt).slice(0,120))}
   [...link].slice(0,45).forEach(e=>y("LİNK",e[1],e[0]));const t=metin(a.b);parca(t,KOSUL,8).forEach(p=>y("ANA:",p));parca(t,TARIH,6).forEach(p=>y("ANA-TARİH:",p));}
  const kk=[...link.keys()].filter(u=>new URL(u).host===new URL(a.u).host).sort((x,z)=>/kampanya(lar)?\/?$/.test(z)-/kampanya(lar)?\/?$/.test(x)).slice(0,4);
  for(const u of kk){const r=await git(u);if(!r)continue;const t=metin(r.b);parca(t,TARIH,10,200,220).forEach(p=>y("  TARİH:",p));parca(t,KOSUL,6).forEach(p=>y("  KOŞUL:",p))}
  const d=(w.DEALS||[]).filter(x=>x.s===s).sort((p,q)=>p.now-q.now);
  for(let i=0;i<8&&d.length>8;i++){const x=d[Math.round(i*(d.length-1)/7)],u=x.u.split("#")[0];
   const r=await git(u+(/\?/.test(u)?"&":"?")+"format=json");let j=null;if(r)try{j=JSON.parse(r.b)}catch(e){}
   if(j){const p=j.product||j;y("  JSON",x.now,Object.keys(p).slice(0,60).join(","));y("   basket_offers",JSON.stringify((p.basket_offers||[]).map(b=>{const c={...b};delete c.listing_kwargs;return c})).slice(0,1800));if(j.offers||p.offers)y("   offers",JSON.stringify(j.offers||p.offers).slice(0,900))}
   else if(r&&i<4){const t=metin(r.b);parca(t,KOSUL,4).forEach(p=>y("   ÜRÜN:",p));parca(t,TARIH,4).forEach(p=>y("   ÜRÜN-TARİH:",p));parca(r.b,/campaign|promotion|kampanya/gi,5,80,260).forEach(p=>y("   HAM:",p.replace(/\s+/g," ")))}
   if(i===3&&!j)break}
 }catch(e){y("durdu",e&&e.message||"engel")}}));
 for(const s in out){console.log("\n=== "+s);out[s].forEach(l=>console.log(l))}})();
