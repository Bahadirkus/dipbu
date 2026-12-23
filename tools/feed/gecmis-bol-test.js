/* Fiyat geçmişinin bölünüp kayıpsız birleşmesi (gecmis-bol.js) */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert"), G = require("./gecmis-bol.js");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "gecmis-")), H = { v: 1, at: "x", seen: { a: { u: 3 }, b: {} }, p: { a: { u: [[1, 10], [2, 9.5]] }, c: { z: [[1, 1]] } }, dz: { a: {} }, ayr: { a: 21 } };
let kaldi = 0; const bak = (ad, f) => { let ok = false; try { ok = f(); } catch (e) {} if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad); };
bak("bölünüp birleşen geçmiş birebir aynı", () => { G.bol(H, path.join(T, "d")); assert.deepStrictEqual(G.birlestir(path.join(T, "d")), H); return true; });
bak("eski tek dosyalı düzen okunur", () => { fs.mkdirSync(path.join(T, "e")); fs.writeFileSync(path.join(T, "e", "history.json"), JSON.stringify(H)); assert.deepStrictEqual(G.birlestir(path.join(T, "e")), H); return true; });
bak("eksik mağaza dosyasında durur", () => { fs.rmSync(path.join(T, "d", "m-a.json")); try { G.birlestir(path.join(T, "d")); return false; } catch (e) { return true; } });
console.log(kaldi ? kaldi + " test kaldı" : "hepsi geçti (3)"); process.exit(kaldi ? 1 : 0);
