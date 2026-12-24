/* Ürün maskesi testi (api/maske.js): bot fotoğrafındaki jean gibi yabancı giysi modele gitmez. Ağ yok, bağımlılık yok.   node tools/maske/test.mjs */
import zlib from "node:zlib"; import { maskeCoz, maskeAdi, maskeler, yerlestir, ortu } from "../../api/maske.js";
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : "  (" + JSON.stringify(ay) + ")")); };
const rle = l => Buffer.from(l).toString("base64");
// 100x200 fotoğraf; ürün (bot) alt yarıda, sol yarısı dolu
const S = "100,200,0,500,1000,1000,2,1," + rle([0, 1, 1]), m = maskeCoz(S);
bak("maske açılır", m && m.gen === 2 && m.g[0] === 255 && m.g[1] === 0 && m.oran === .5);
bak("255'ten uzun dizi birleşir", (x => x && x.g.slice(0, 300).every(v => !v) && x.g.slice(300).every(v => v === 255))(maskeCoz("10,10,0,0,1000,1000,20,20," + rle([255, 45, 100]))));
bak("bozuk maske kullanılmaz", [null, "", "1,2,3", "100,200,0,500,1000,1000,2,1," + rle([0, 1]), "100,200,0,500,1200,1000,2,1,", "a,b,0,0,1000,1000,1,1,"].every(x => maskeCoz(x) === null));
bak("rle yoksa kutunun tamamı ürün", maskeCoz("100,200,0,500,1000,1000,3,3,").g.every(v => v === 255));
const y = yerlestir(m, { width: 500, height: 1000 }, { x: 4, y: 4, w: 240, h: 496 });
bak("ürün hücreyi doldurur, dışı kesilir", y.trim.top === 480 && y.trim.bottom === 0 && y.trim.left === 0 && y.w === 240 && y.h === 250 && y.x === 4 && y.y === 4 + 123, y);
bak("mağaza başka oranda fotoğraf verirse maske kullanılmaz", yerlestir(m, { width: 500, height: 500 }, { x: 0, y: 0, w: 9, h: 9 }) === null && yerlestir(null, { width: 1, height: 1 }, {}) === null);
const P = Buffer.from(await ortu(504, [y, { tam: 1, x: 260, y: 4, w: 240, h: 496 }])), idat = P.indexOf("IDAT"), ham = zlib.inflateSync(P.subarray(idat + 4, idat + 4 + P.readUInt32BE(idat - 4))), al = (x, q) => ham[q * (1 + 504 * 2) + 1 + x * 2 + 1];
bak("PNG geçerli (504x504, gri + saydamlık, sağlama tutar)", P.readUInt32BE(16) === 504 && P[25] === 4 && ham.length === 504 * 1009 && (!zlib.crc32 || zlib.crc32(P.subarray(idat, idat + 4 + P.readUInt32BE(idat - 4))) === P.readUInt32BE(idat + 4 + P.readUInt32BE(idat - 4))));
bak("ürünün üstü açık, yanındaki giysi ve boşluk beyaz, maskesiz hücre olduğu gibi", al(62, 300) === 0 && al(220, 300) === 255 && al(250, 300) === 255 && al(400, 20) === 0 && al(62, 20) === 255, [al(62, 300), al(220, 300), al(250, 300), al(400, 20), al(62, 20)]);
// Worker yolu: doğru dosyadan okunur; site cevap vermezse görsel yine üretilir (null)
const u = "https://x.mncdn.com/bot.jpg", a = await maskeAdi(u); let istenen = "";
globalThis.fetch = async r => { istenen = String(r); return new Response(JSON.stringify({ [a]: S })); }; let r = await maskeler({}, [{ img: u }, { veri: 1 }]);
bak("maske siteden okunur, yüz karesi atlanır", istenen.endsWith("/data/maske/" + a.slice(0, 2) + ".json") && r[0] && r[1] === null);
globalThis.fetch = async () => { throw new Error("yok"); }; r = await maskeler({}, [{ img: u }]); bak("site cevap vermezse maskesiz sürer", r[0] === null);
console.log(kaldi ? "SONUÇ: " + kaldi + " test KALDI" : "SONUÇ: hepsi geçti"); process.exit(kaldi ? 1 : 0);
