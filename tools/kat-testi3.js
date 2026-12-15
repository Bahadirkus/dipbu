/* Gerileme kontrolü: dip modu, kategori seçili tüm ürünler, arama. */
/* Gerekli: npm i --no-save jsdom  ·  katalog parçaları: mkdir -p /tmp/katalog && git archive origin/katalog | tar -x -C /tmp/katalog */
const fs=require("fs"),path=require("path"),{JSDOM,requestInterceptor,VirtualConsole}=require("jsdom");
const ROOT=path.join(__dirname,".."),KAT="/tmp/katalog";
function kur(url){const istenen=[];
 const yakala=requestInterceptor(req=>{const u=String(req.url).replace(/^https?:\/\/[^/]+/,"").split("?")[0];let p=null;
  if(u.startsWith("/data/katalog/")){istenen.push(u.slice(14));p=path.join(KAT,u.slice(14));}else p=path.join(ROOT,u.replace(/^\//,""));
  if(!p||!fs.existsSync(p)||fs.statSync(p).isDirectory())return new Response("",{status:404});
  return new Response(fs.readFileSync(p),{headers:{"Content-Type":/\.css$/.test(u)?"text/css":"application/javascript"}});});
 const vc=new VirtualConsole();const hatalar=[];
 vc.on("jsdomError",e=>{const m=String(e.message);if(!/scrollTo/.test(m))hatalar.push(m.slice(0,140));});
 return {dom:new JSDOM(fs.readFileSync(path.join(ROOT,"index.html"),"utf8"),{url,runScripts:"dangerously",resources:{interceptors:[yakala]},pretendToBeVisual:true,virtualConsole:vc}),istenen,hatalar};}
if (!fs.existsSync(KAT)) { console.log("KATALOG YOK: önce `git archive origin/katalog | tar -x -C /tmp/katalog` ile parçaları indir"); process.exit(0); }
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function dene(ad,url,sn){const {dom,istenen,hatalar}=kur(url);const w=dom.window,d=w.document;
 await new Promise(r=>w.addEventListener("load",r,{once:true})); await bekle(sn);
 const o={ad,kart:d.querySelectorAll(".pcard").length,dosya:istenen.length,
  adet:((d.querySelector(".fcount")||{}).textContent||"").trim(),
  baslik:((d.querySelector(".hello h2")||{}).textContent||"").trim(),
  hata:!!d.querySelector(".app-fail"),jsHata:hatalar.slice(0,2)};
 w.close(); return o;}
(async()=>{const r=[];
 r.push(await dene("dip modu","https://dipbu.app/?tum=0",2500));
 r.push(await dene("kategori: ayakkabı","https://dipbu.app/?tum=1&u=ayakkabi",4000));
 r.push(await dene("arama: siyah mont","https://dipbu.app/?tum=1&q="+encodeURIComponent("siyah mont"),5000));
 r.push(await dene("beden süzgeci","https://dipbu.app/?tum=1&b="+encodeURIComponent("g:L"),5000));
 console.log(JSON.stringify(r,null,1));})();
