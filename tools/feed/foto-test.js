/* Açılmayan fotoğraf kontrolünün testi (ağ yok): node tools/feed/foto-test.js */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), F = require("./foto-oku.js"); let bad = 0, n = 0;
const t = (ad, ok, d) => { n++; if (!ok) { bad++; console.log("✗ " + ad + (d ? " · " + d : "")); } };
(async () => {
  const T = 1798600000000, u = (s, i) => "https://" + s + ".test/" + i + ".jpg", foto = { a: new Set(), b: new Set(), c: new Set() };
  for (let i = 0; i < 300; i++) for (const s of ["a", "b", "c"]) foto[s].add(u(s, i));
  const hepsi = new Set([].concat(...Object.values(foto).map(x => [...x]))), sayac = {}, istenen = new Set();
  const iste = async x => { istenen.add(x); sayac[x] = (sayac[x] || 0) + 1; if (x === u("a", 1)) return 404; if (x === u("a", 2)) return sayac[x] > 1 ? 200 : 404; if (x === u("a", 3)) return 403; if (x === u("a", 4)) return 0; if (x === u("a", 5)) return 200; return x.includes("//b.") ? 404 : 200; };
  const eski = { [u("a", 4)]: 5, [u("a", 5)]: 6, [u("a", 1)]: 7 };
  const k = await F.kontrol({ foto, dip: hepsi, eski, iste, simdi: T });
  t("iki kez yok denen yazılır, ilk görüldüğü an korunur", k[u("a", 1)] === 7, JSON.stringify(k)); t("ikinci bakışta açılan yazılmaz", !(u("a", 2) in k)); t("engel (403) bozuk sayılmaz", !(u("a", 3) in k));
  t("bakılamayan eski kayıt durur", k[u("a", 4)] === 5); t("açılmaya başlayan kayıttan çıkar", !(u("a", 5) in k)); t("bütün fotoğraflarına yok diyen mağaza yazılmaz", !Object.keys(k).some(x => x.includes("//b.")));
  istenen.clear(); let gun3 = new Set(); for (let g = 0; g < 3; g++) { istenen.clear(); await F.kontrol({ foto: { c: foto.c }, dip: new Set([u("c", 0)]), eski: {}, iste, simdi: T + g * 864e5 }); t("dip listesindeki her gün, kalanı parça parça", istenen.has(u("c", 0)) && istenen.size < 200, istenen.size + ""); istenen.forEach(x => gun3.add(x)); }
  t("üç günde bütün katalog bakılır", gun3.size === 300, gun3.size + "");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "foto-")), f = path.join(d, "foto.json"); fs.writeFileSync(f, JSON.stringify({ v: 1, at: T, kotu: { x: T - 864e5, y: T } }));
  t("run.js listeyi okur", F.kotuOku(f, T + 1).has("x")); t("yalnız bir gün görülen beklenir", !F.kotuOku(f, T + 1).has("y")); t("eskiyen liste kullanılmaz", !F.kotuOku(f, T + 11 * 864e5).size); t("liste yoksa hat eskisi gibi", !F.kotuOku("/yok", T).size && !F.kotuOku(undefined).size);
  fs.writeFileSync(path.join(d, "puma-spor.js"), 'window.KATALOG=window.KATALOG||{};window.KATALOG["puma|spor"]={ub:"",ib:"https://i.test/",r:[["A",1,0,"u","a.jpg"],["B",1,0,"u","https://k.test/b.jpg"],["C",1,0,"u",""]]};');
  t("katalogdaki adresler tam yazılır", [...F.katalogFoto(d).puma].join() === "https://i.test/a.jpg,https://k.test/b.jpg"); fs.rmSync(d, { recursive: true });
  console.log(bad ? bad + " hata" : "hepsi geçti (" + n + ")"); process.exit(bad ? 1 : 0);
})();
