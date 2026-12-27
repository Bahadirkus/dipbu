#!/usr/bin/env node
/* Düz fiyat yoklaması (tools/feed/duz-fiyat.js; 26 Aralık 2026: Hotiç gün içinde %20'yi %30 yaptı). Ağ yok. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process"), D = require("./duz-fiyat.js");
let kaldi = 0; const bak = (ad, ok, ek) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok ? "" : " " + JSON.stringify(ek))); };
const S = 30000000, lm = new Date((S - 600) * 60000).toUTCString();   // feed dosyası 10 saat önce üretilmiş
const u1 = (e, feed, o = {}) => { const r = { u: "x", now: feed, old: o.old === undefined ? 3749 : o.old }, p = { x: feed }, z = D.uygula([r], p, { fp: e ? { x: e } : {}, u: o.U ? { x: o.U } : {} }, o.lm || lm, S, o.sf); return [r.now, r.old, p.x, z.aday[0]]; };
const es = (ad, a, b) => bak(ad, JSON.stringify(a) === JSON.stringify(b), a);
es("mağaza feed'den sonra ucuzlatmış: sayfadaki fiyat yazılır (2.999 → 2.624), geçmişe de o girer", u1([S - 30, 2624, 3749, 2999], 2999), [2624, 3749, 2624, ["x", 2999, 2624]]);
es("feed dosyası okumadan yeni ve hâlâ eski fiyatı yazıyor: ucuz gösterilmez", u1([S - 700, 2624, 3749, 2999], 2999), [2999, 3749, 2999, ["x", 2999, 2999]]);
es("mağaza pahalandırmış: yeni feed dosyası eskiyi yazsa da sayfadaki geçerli", u1([S - 700, 3749, 0, 2999], 2999), [3749, 3749, 3749, ["x", 2999, 3749]]);
es("feed fiyatı okumadan sonra değişti: feed geçerli", u1([S - 30, 2624, 3749, 2999], 2800), [2800, 3749, 2800, ["x", 2800, 2800]]);
es("38 saatten eski okuma kullanılmaz", u1([S - 39 * 60, 3749, 0, 2999], 2999), [2999, 3749, 2999, ["x", 2999, 2999]]);
es("kampanya bitti, sayfa yine feed fiyatında: feed fiyatı", u1([S - 5, 2999, 3749, 2999], 2999), [2999, 3749, 2999, ["x", 2999, 2999]]);
es("fiyatı gece okumasından gelen mağaza (Columbia): gece okuması yoklamadan yeniyse o geçerli", u1([S - 300, 80, 100, 100], 100, { old: 100, sf: 1, lm: "Wed, 16 Dec 2026 09:00:00 GMT", U: [S - 60, [], []] }), [100, 100, 100, ["x", 100, 100]]);
es("okuma tarihi bilinmeyen feed: ucuz gösterilmez", u1([S - 30, 2624, 3749, 2999], 2999, { lm: "yok" }), [2999, 3749, 2999, ["x", 2999, 2999]]);
{ // beden-oku.js YOKLA=1: gerçek akış, sahte mağaza
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "duz-")), y = f => path.join(T, f), O = "https://www.hotic.com.tr/u-p-", N = 200, A = Array.from({ length: N }, (_, i) => [O + i, 2999, 2999]), dk = Math.floor(Date.now() / 60000);
  fs.writeFileSync(y("on.js"), `const s0=setTimeout;global.setTimeout=(f,m)=>s0(f,Math.min(m,1));global.fetch=async u=>{const k=u.split("/").pop(),i=+k.slice(4);require("fs").appendFileSync(${JSON.stringify(y("l"))},k+"\\n");if(k==="robots.txt")return{status:200,url:u,text:async()=>""};if(process.env.KAPI)return{status:403,url:u,text:async()=>""};
const p=i%+process.env.KAC===0?2624:2999,q=i===5?0:3;return{status:200,url:i===7?u.replace("u-p-7","baska-p-9"):i===8?u.replace("u-p-8","yeni-adi-p-8"):u,text:async()=>'<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps:{product:{price:{newPrice:i===7?1:p,oldPrice:3749,currencyCode:"TRY"},variants:[{quantity:q,specs:[{specName:"Beden",specValueName:"38"}]},{quantity:0,specs:[{specName:"Beden",specValueName:"39"}]}]}}}})+'</script>'}}`);
  const kos = (kac, ek = {}) => { fs.writeFileSync(y("a.json"), JSON.stringify(ek.aday || { s: { hotic: A.map(a => [a[0], 1, ""]) }, f: { hotic: ek.A || A } })); fs.writeFileSync(y("d.json"), JSON.stringify({ v: 1, u: ek.u || {}, fp: ek.fp || {} })); fs.writeFileSync(y("l"), ""); fs.writeFileSync(y("o"), "");
    execFileSync("node", ["-r", y("on.js"), path.join(__dirname, "beden-oku.js"), y("a.json"), y("d.json")], { stdio: ["ignore", "pipe", "ignore"], env: Object.assign({}, process.env, { GITHUB_STEP_SUMMARY: "", GITHUB_OUTPUT: y("o"), HIZLI: "", TAZELE: ek.tazele || "", YOKLA: ek.gece || ek.tazele ? "" : "1", MAGAZALAR: "", KAC: String(kac), CANLI: ek.canli || "", KAPI: ek.kapi || "" }) });
    return { D: JSON.parse(fs.readFileSync(y("d.json"), "utf8")), l: fs.readFileSync(y("l"), "utf8").trim().split("\n").filter(k => /^u-/.test(k)), o: fs.readFileSync(y("o"), "utf8").trim() }; };
  const a = kos(1e9, { A: A.slice(1) }); bak("fiyatlar aynıysa 40 ürüne bakılır, yayın yapılmaz", a.l.length === 40 && a.o === "okunan=0", [a.l.length, a.o]);
  const b = kos(1); bak("2 fiyat değişmişse mağazanın bütün ürünleri okunur; başka sayfaya giden ve tükenen ürünün fiyatı yazılmaz; beden de tazelenir",
    new Set(b.l).size === N && b.l.length === N && b.D.fp[O + 3][1] === 2624 && b.D.fp[O + 3][3] === 2999 && !b.D.fp[O + 7] && !b.D.fp[O + 5] && b.D.u[O + 3][1].join() === "38" && !b.D.u[O + 5][1].length && b.o === "okunan=" + (N - 2), [b.l.length, b.o, b.D.fp[O + 3]]);
  const c = kos(1, { A: A.map(x => [x[0], 2999, 2624]) }); bak("düzeltilmiş fiyat yeniden fark sayılmaz (her saat baştan okunmaz)", c.l.length === 40 && c.o === "okunan=0", [c.l.length, c.o]);
  const d = kos(1e9, { canli: JSON.stringify([[O + 0, 2624], [O + 9, 2999]]) }); bak("canlı okumada farkı görülen ürüne önce bakılır", d.l[0] === "u-p-0" && d.D.fp[O + 0][1] === 2624, d.l.slice(0, 2));
  bak("mağazanın adını değiştirdiği aynı ürün (numarası aynı) okunur", b.D.fp[O + 8] && b.D.fp[O + 8][1] === 2624, b.D.fp[O + 8]);
  { const fp = Object.fromEntries(A.slice(0, 150).map(x => [x[0], [dk - 60, 2624, 3749, 2999]])), z = kos(1, { fp, A: A.map((x, i) => [x[0], 2999, i < 150 ? 2624 : 2999]) }); bak("ikinci tur: az önce okunmuş ve doğru görünen ürün yeniden istenmez, okunmamışların hepsi okunur", A.slice(150).every((x, i) => z.D.fp[x[0]] && z.D.fp[x[0]][1] === 2624) && z.l.length < 95, z.l.length); }
  { const g = kos(1, { gece: 1 }); bak("gece beden okunurken aynı sayfadan fiyat da yazılır; başka ürüne giden ve tükenen yazılmaz", g.l.length === N && g.D.fp[O + 3].slice(1).join() === "2624,3749,2999" && !g.D.fp[O + 7] && !g.D.fp[O + 5] && g.D.u[O + 8][1].join() === "38", [g.l.length, g.D.fp[O + 3]]); }
  { const C = i => "https://www.columbia.com.tr/u-p-" + i, u = { [C(3)]: [dk - 700, ["38"], ["38", "39"], 2999, 3749, 1], [C(4)]: [dk - 100, ["38"], ["38", "39"], 2999, 3749, 1], [C(5)]: [dk - 700, ["38"], ["38", "39"], 2999, 3749, 1] };
    const g = kos(1e9, { tazele: "1", u, aday: { s: { columbia: [3, 4, 5].map(i => [C(i), 1, ""]), hotic: [[O + 1, 1, ""]] } } }); bak("Columbia gündüz de okunur: gün içinde tükenen beden düşer, 10 saatten yeni okuma yinelenmez, öbür mağazalar istenmez", g.l.sort().join() === "u-p-3,u-p-5" && !g.D.u[C(5)][1].length && g.D.u[C(3)][1].join() === "38" && g.o === "okunan=1", [g.l, g.o]); }
  bak("mağaza engellerse ilk istekte durulur", kos(1, { kapi: "1" }).l.length === 1);
  fs.rmSync(T, { recursive: true, force: true }); }
console.log(kaldi ? kaldi + " test kaldı" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
