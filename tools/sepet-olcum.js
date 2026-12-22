/* Sepet ölçümü: tek mağaza için simülatörde çalışacak betiği (base64) yazar. Kullanan: tools/sepet-olcum.sh
   Ürün, güncel katalogdan bedeni bilinen ilk üründür. Adres uydurma ve kimseye ait değildir (example.com, 500 000 00 00).
   KENDI_ADRES=1: uygulamada kayıtlı adres kullanılır (M&S ve Koton uydurma telefonu kabul etmiyor).
   ORTAK=1: mağazaya ortaklık bağlantısıyla girilir (takip denetimi; mağaza başına bir kez yeter, sahte tıklama üretmemek için).
   TAM=1: yalnızca sepeti doldurulan mağazada da ödeme adımları denenir (mağaza artık geçirtiyor mu denetimi).
   Kullanım: node tools/sepet-olcum.js <mağaza> [ürün sayısı] */
const fs = require("fs"), path = require("path"), vm = require("vm");
global.window = {};
for (const f of ["campaigns", "products"]) vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "data", f + ".js"), "utf8"));
const s = process.argv[2], n = Math.max(1, +process.argv[3] || 1);
const l = (window.DEALS || []).filter(x => x.s === s), bedenli = l.filter(x => x.sz && x.sz.length > 1);
// DIPBU_URUN="adres|beden|ad" (birden çoksa satır satır) verilirse katalog yerine o ürün denenir
const elle = (process.env.DIPBU_URUN || "").split("\n").filter(Boolean).map(r => { const p = r.split("|"); return { u: p[0], sz: p[1] ? [p[1]] : [], n: p[2] || "" }; });
const sec = elle.length ? elle : (bedenli.length ? bedenli : l).slice(0, n);
if (!sec.length) { console.error("ürün yok: " + s); process.exit(2); }
const sepet = sec.map(x => ({ u: x.u, sz: (x.sz && x.sz[Math.floor(x.sz.length / 2)]) || "", n: x.n }));
const adres = { id: "a1", ad: "Deneme", soyad: "Test", eposta: "deneme@example.com", tel: "5000000000", il: "İstanbul", ilce: "Kadıköy", mahalle: "Caferağa", adres: "Deneme Sokak No 1 Daire 1", pk: "34710", izin: 1 };
const js = `(function(){var K={"ir-cart":${JSON.stringify(sepet)},${process.env.KENDI_ADRES ? "" : `"ir-addr":${JSON.stringify({ s: 2, l: [adres], v: "a1", ep: [adres.eposta] })},`}"ir-kayit":1,"ir-tam":${process.env.TAM ? 1 : 0},"ir-ortak":${process.env.ORTAK ? 1 : 0},"ir-onb":1};
if(!sessionStorage.getItem("olcum")){sessionStorage.setItem("olcum","1");for(var k in K)localStorage.setItem(k,JSON.stringify(K[k]));location.reload();return}
if(window.__olcum)return;window.__olcum=1;location.hash="#/sepet";var i=0,t=setInterval(function(){var b=document.querySelector('[data-cart-auto="${s}"]');if(b){clearInterval(t);b.click()}else if(++i>120)clearInterval(t);else if(i%16===0){location.hash="#/";setTimeout(function(){location.hash="#/sepet"},250)}},500)})();0`;
console.error(sepet.map(x => x.sz + " " + x.u).join("\n"));
process.stdout.write(Buffer.from(js).toString("base64"));
