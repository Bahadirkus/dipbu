#!/usr/bin/env node
"use strict";
/* Sayfası okunamayan mağazada olağandan derin indirim gösterilmez (supheli.js); ağ isteği yok */
const S = require("./supheli.js"), assert = require("assert");
const cok = (n, old, now) => Array.from({ length: n }, () => ({ old, now })), C = { store: "flo", derinGizle: true };
const gizli = R => R.filter(r => r.gizli).length;
// 24 Aralık'ta görülen tutarlar: yarı fiyat ve mağazada olmayan ,99'lular gizlenir; genel %25 ve indirimsiz kalır
const yanlis = [[2999, 1499.5], [2999, 1899.99], [4499, 2999.99], [3749, 2499.99], [2699, 1799.99], [3399, 2299.99]].map(([old, now]) => ({ old, now }));
let R = [...cok(300, 2749, 2061.75), ...cok(100, 1999, 1999), ...cok(20, 1000, 900), ...yanlis];
let z = S.uygula(C, R); assert.equal(z.n, 6); assert.ok(yanlis.every(r => r.gizli)); assert.equal(gizli(R), 6);
// mağaza geneli %40'a geçerse sınır kendiliğinden kayar
R = [...cok(300, 1000, 600), ...cok(20, 1000, 500)]; S.uygula(C, R); assert.equal(gizli(R), 20);
// karışık oranlarda en çok %20'si gizlenir
R = Array.from({ length: 400 }, (_, i) => ({ old: 1000, now: 990 - (i % 70) * 10 })); S.uygula(C, R); assert.ok(gizli(R) <= 80);
// az üründe olağan oran bilinemez: %25 esas alınır
R = [...cok(3, 1000, 500), ...cok(3, 1000, 750)]; S.uygula(C, R); assert.equal(gizli(R), 3);
// öteki mağazalara dokunulmaz
R = cok(60, 1000, 100); assert.equal(S.uygula({ store: "koton" }, R), null); assert.equal(gizli(R), 0);
assert.ok(require("./stores.json").find ? require("./stores.json").find(s => s.store === "flo").derinGizle : /"flo"[^\n]*"derinGizle": true/.test(require("fs").readFileSync(__dirname + "/stores.json", "utf8")));
console.log("derin indirim testi: tamam");
