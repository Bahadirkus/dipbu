/* Yalnız sepette geçerli fiyatın testi (sepette.js ve beden-oku.js); ağa çıkmaz. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process"), S = require("./sepette.js");
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok ? "" : " " + JSON.stringify(ay))); };
const dk = Math.floor(Date.now() / 6e4), U = i => "https://www.marksandspencer.com.tr/u-" + i;
{ const R = [[1, 679.92], [2, 679.92], [3, 679.92], [4, 799.9], [5, 1299.95], [6, 679.92]].map(([i, now]) => ({ u: U(i), now, old: 1299.95 }));
  const F = Object.fromEntries(R.map(r => [r.u, r.now])), z = S.uygula("kurus", R, F, { sp: { [U(1)]: [dk - 60, 679.92, 799.9, 679.92, "", 1], [U(2)]: [dk - 39 * 60, 679.92, 799.9, 679.92, "", 1], [U(3)]: [dk - 60, 0, 679.92, 679.92, "", 1], [U(6)]: [dk - 60, 699.92, 799.9, 699.92, "", 1] } }, dk);
  bak("aday: yalnız kuruşu hesaplanmış tutara benzeyenler", z.aday.map(a => a[0]).sort().join() === [1, 2, 3, 6].map(U).join(), z);
  bak("et yalnız taze, sepette görülen ve tutarı aynı üründe", R[0].et === 799.9 && z.gorulen === 1 && !R.slice(1).some(r => r.et), R);
  const Q = [[1, 849.92], [2, 849.92], [3, 849.92]].map(([i, now]) => ({ u: U(i), now, old: 1099.99 })), G = { [U(1)]: 849.92, [U(2)]: 849.92, [U(3)]: 849.92 };
  const y = S.uygula("kurus", Q, G, { sp: { [U(1)]: [dk - 60, 0, 1099.99, 849.92, "", 1], [U(2)]: [dk - 60, 0, 1099.99, 899.92, "", 1], [U(3)]: [dk - 60, 0, 1099.99, 849.92, "", 0] } }, dk);
  bak("feed geride: sepet tutarı yoksa ve sayfa pahalıysa sayfanın fiyatı geçer; fiyat değiştiyse ya da ürün stokta değilse dokunulmaz", y.duzelen === 1 && Q[0].now === 1099.99 && G[U(1)] === 1099.99 && Q[1].now === 849.92 && Q[2].now === 849.92, Q);
  const X = [["1", ["14", "16"]], ["2", ["14", "20"]], ["3", ["7-8 Y", "11-12"]], ["4", ["18"]]].map(([i, sz]) => ({ u: U(i), now: 849.92, old: 1299.9, sz })), XP = Object.fromEntries(X.map(r => [r.u, r.now])), e = (bd, stok) => [dk - 60, 0, 1099.99, 849.92, bd, stok];
  S.uygula("kurus", X, XP, { sp: { [U(1)]: e("20", 1), [U(2)]: e("20", 1), [U(3)]: e("7-8 Y", 0), [U(4)]: e("18", 0) } }, dk);
  bak("sayfanın gösterdiği beden: bizde yoksa fiyat değişmez, varsa sayfanın fiyatı geçer; tükenen beden düşer, bedeni kalmayan ürün çıkar", X.length === 3 && X[0].now === 849.92 && X[1].now === 1099.99 && X[2].sz.join() === "11-12" && X[2].now === 849.92 && !(U(4) in XP), X);
  bak("aday (indirimli): düz kuruşlu indirimli ürün de okunur, indirimsiz okunmaz", S.uygula("indirimli", [{ u: "a", now: 349, old: 698 }, { u: "b", now: 698, old: 698 }], {}, {}, dk).aday.length === 1); }
{ const T = fs.mkdtempSync(path.join(os.tmpdir(), "sepette-")), y = f => path.join(T, f);
  const sayfa = (etiket, sepet) => `<script type="application/ld+json">{"@type":"Product","offers":{"price":${etiket},"availability":"https://schema.org/InStock"}}</script>` + (sepet ? `<b>SEPETTE</b> <i>${sepet}</i> <i>${etiket.toFixed(2)}</i> ` : "");
  const kur = P => fs.writeFileSync(y("on.js"), `const P=${JSON.stringify(P)};global.fetch=async u=>{const k=u.split("/").pop();require("fs").appendFileSync(${JSON.stringify(y("l"))},k+"\\n");const p=k==="robots.txt"?[200,"User-agent: *\\nDisallow: /u-9"]:P[k]||[403,""];const r=new Response(p[1],{status:p[0]});Object.defineProperty(r,"url",{value:p[2]||u});return r}`);
  const oku = (aday, P) => { kur(P); fs.writeFileSync(y("a.json"), JSON.stringify({ s: { ms: aday } })); fs.writeFileSync(y("d.json"), '{"v":1,"u":{}}'); fs.writeFileSync(y("l"), "");
    execFileSync("node", ["-r", y("on.js"), path.join(__dirname, "beden-oku.js"), y("a.json"), y("d.json")], { encoding: "utf8", env: Object.assign({}, process.env, { GITHUB_STEP_SUMMARY: "" }) }); return [JSON.parse(fs.readFileSync(y("d.json"), "utf8")), fs.readFileSync(y("l"), "utf8").trim().split("\n")]; };
  const [D, L] = oku([[U(1), 1, "", 679.92], [U(2), 1, "", 679.92], [U(3), 1, "", 679.92], [U(4), 1, "", 679.92], [U(5), 1, "", 679.92], [U(9), 1, "", 679.92]], { "u-1": [200, sayfa(799.9, "679.92")], "u-2": [200, sayfa(679.92)], "u-3": [200, sayfa(799.9, "679.92"), U(33)], "u-4": [200, sayfa(899.9, "764.92"), U(44)], "u-5": [200, sayfa(1099.99), U(55) + "?integration_size=7-8+Y"] });
  bak("okuma: sepet tutarı ve etiket yazılır, sepette olmayan 0 yazılır", D.sp[U(1)][1] === 679.92 && D.sp[U(1)][2] === 799.9 && D.sp[U(2)][1] === 0 && !Object.keys(D.u).length, D);
  bak("okuma: yönlenen sayfa yalnız tutar aynıysa kabul edilir", D.sp[U(3)][1] === 679.92 && !D.sp[U(4)], D.sp);
  bak("okuma: bedeniyle yönlenen sayfada beden ve stok yazılır", D.sp[U(5)] && D.sp[U(5)][4] === "7-8 Y" && D.sp[U(5)][5] === 1 && D.sp[U(5)][2] === 1099.99, D.sp[U(5)]);
  bak("okuma: robots.txt'nin yasakladığı adres istenmez", !L.includes("u-9"), L);
  const [E, M] = oku(Array.from({ length: 20 }, (_, i) => [U(100 + i), 1, "", 679.92]), {}); bak("okuma: mağaza engellerse ilk engelde durulur", M.length === 2 && !Object.keys(E.sp).length, M.length); }
console.log(kaldi ? kaldi + " test kaldı" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
