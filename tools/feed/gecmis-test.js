#!/usr/bin/env node
/* Fiyat geçmişi birim testi: node tools/feed/gecmis-test.js */
const fs=require("fs"); const src=fs.readFileSync("/home/claude/dipbu/tools/feed/run.js","utf8");
const kod=src.slice(src.indexOf("function hEkle"), src.indexOf("function hYaz"));
const { hEkle, hOlcu } = new Function(kod + "; return { hEkle, hOlcu };")();
const T=[];
// 1) fiyat sabitken yeni kayıt eklenmemeli
{const H={v:1,seen:{},p:{}};for(let d=10;d<=15;d++)hEkle(H,"x",{"/a":1000},d);T.push(["sabit fiyat tek kayıt",H.p.x["/a"].length===1]);}
// 2) gün içinde iki düşüş: ikisi de kayıtta
{const H={v:1,seen:{},p:{}};hEkle(H,"x",{"/a":1000},14);hEkle(H,"x",{"/a":900},14);hEkle(H,"x",{"/a":800},14);
 T.push(["gün içi iki düşüş",H.p.x["/a"].length===3&&hOlcu(H,"x","/a",14,800).onceki===900]);}
// 3) düşüp geri yükselme: zam görülmeli
{const H={v:1,seen:{},p:{}};hEkle(H,"x",{"/a":1000},10);hEkle(H,"x",{"/a":700},11);hEkle(H,"x",{"/a":1200},12);
 const o=hOlcu(H,"x","/a",14,1200);T.push(["zam yakalanıyor",o.zam30===true&&o.ref30===700]);}
// 4) 30 gün ölçüm: ref30 son 30 gün, dip en düşük
{const H={v:1,seen:{},p:{}};hEkle(H,"x",{"/a":500},1);hEkle(H,"x",{"/a":900},20);
 const o=hOlcu(H,"x","/a",40,900);// 10-20. günlerde fiyat 500 idi: son 30 günün en düşüğü 500
 T.push(["30 gün penceresi",o.ref30===500&&o.dip===500&&o.takip===39&&o.zam30===true]);}
// 5) bugünkü ölçüm referansa karışmamalı
{const H={v:1,seen:{},p:{}};hEkle(H,"x",{"/a":1000},13);hEkle(H,"x",{"/a":400},14);
 const o=hOlcu(H,"x","/a",14,400);T.push(["bugün referansa girmiyor",o.ref30===1000]);}
let bad=0;T.forEach(([n,ok])=>{if(!ok)bad++;console.log((ok?"ok   ":"HATA ")+n)});
console.log(bad?bad+" hata":"hepsi geçti ("+T.length+")");
