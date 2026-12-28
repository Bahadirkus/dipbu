/* İki tarafta da duran kurallar aynı mı: sunucu (api/) ile site ve ürün işleri (tools/, assets/) ayrı depolarda yaşar, bu test ikisini karşılaştırır. Ağ yok. */
import fs from "node:fs"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url), oku = f => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"), G = oku("api/guncelleme.js"), M = oku("api/manken.js"), A = require("./ortak/gorsel-ayar.json"), S = require("./sosyal/ayar.js");
let kaldi = 0; const bak = (ad, ok) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad); }, J = JSON.stringify;
bak("mağaza sayfası okuma kuralları aynı (api/sayfa-oku.js, tools/ortak/sayfa-oku.mjs)", oku("api/sayfa-oku.js") === oku("tools/ortak/sayfa-oku.mjs"));
bak("fotoğraf deposundaki mağazalar aynı", J(JSON.parse(/const DEPO_MAGAZA = (\{.*?\})/.exec(M)[1])) === J(A.depo));
bak("Mankende gör kategorileri aynı", [.../const KAT_ROL = \{([^}]*)\}/.exec(M)[1].matchAll(/(\w+):/g)].map(x => x[1]).join() === A.kategori.join());
bak("fotoğraf sunucuları aynı", /const GORSEL_SUNUCU = \/\(\^\|\\\.\)\((.*?)\)\$/.exec(M)[1].replace(/\\/g, "") === A.sunucu.join("|"));
bak("sosyal paylaşım açık/kapalı aynı", G.includes("SOSYAL_ACIK = " + S.acik + ";"));
bak("sosyal paylaşım saatleri aynı", /SOSYAL_SAAT = \{([^}]*)\}/.exec(G)[1].replace(/\s/g, "") === S.gunluk.map(y => y.yuva + ":\"" + y.saat + "\"").join());
bak("site dosyasındaki ek fotoğraf sunucuları geçerli", (l => Array.isArray(l) && l.every(x => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x)))(JSON.parse(oku("data/gorsel-sunucu.json"))));
console.log(kaldi ? "SONUÇ: " + kaldi + " test başarısız" : "SONUÇ: hepsi geçti"); process.exit(kaldi ? 1 : 0);
