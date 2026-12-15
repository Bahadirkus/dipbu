#!/usr/bin/env node
// Seçim kuralı: hangi ürün Dipbu listesine girer, hangisi "Dipbu onaylı" olur
const fs=require("fs");const src=fs.readFileSync("/home/claude/dipbu/tools/feed/run.js","utf8");
const kod=src.slice(src.indexOf("  const magPct"), src.indexOf("  const perCat"));
const F=new Function("return (function(){"+kod+"\nreturn {secilir,olculen,yargila,puan,magPct};})()")();
const T=[
 ["1 TL düşüş: onay eşiğinin (5 TL + %1) altı", {now:1298,old:1500,r30:1299,tk:5,sz:["M"]}, false],
 ["50 TL düşüş: eşiğin üstü, onaylanır", {now:1250,old:1500,r30:1300,tk:5,sz:["M"]}, true],
 ["%0,9'luk düşüş: eşiğin altı", {now:9910,old:12000,r30:10000,tk:5,sz:["M"]}, false],
 ["3 gün önce düşmüş, sabit", {now:700,old:1000,r30:700,onc:1000,dd:3,tk:10,sz:["M"]}, true],
 ["40 gün önce düşmüş, sabit", {now:700,old:1000,r30:700,onc:1000,dd:40,tk:60,sz:["M"]}, false],
 ["mağaza %50, 20 günlük ölçümde düşüş yok: henüz yargılayamayız", {now:1000,old:2000,r30:1000,tk:20,sz:["M"]}, true],
 ["mağaza %50, 30 günlük ölçümde düşüş yok: sahte indirim, elenir", {now:1000,old:2000,r30:1000,tk:30,sz:["M"]}, false],
 ["mağaza %50, ölçümümüz yok", {now:1000,old:2000,sz:["M"]}, true],
 ["mağaza %50, ölçüm 3 günlük ve düşüş yok", {now:1000,old:2000,r30:1000,tk:3,sz:["M"]}, true],
 ["mağaza %50, ölçüm 9 günlük ve düşüş yok: henüz yargılayamayız", {now:1000,old:2000,r30:1000,tk:9,sz:["M"]}, true],
 ["mağaza %20, ölçümümüz yok", {now:1600,old:2000,sz:["M"]}, false],
 ["bugün gün içinde düştü", {now:800,old:1000,onc:1000,dd:0,tk:0,sz:["M"]}, true],
 ["fiyat yükselmiş", {now:1200,old:1500,r30:1000,onc:900,dd:5,tk:9,zam:true,sz:["M"]}, false],
];
let bad=0;T.forEach(([ad,r,bekle])=>{const g=F.secilir(r);if(g!==bekle){bad++;console.log("HATA",ad,"→",g,"(beklenen",bekle+")")}else console.log("ok  ",ad,"→",g,"| puan",F.puan(r))});
console.log(bad?bad+" hata":"hepsi geçti ("+T.length+")");
