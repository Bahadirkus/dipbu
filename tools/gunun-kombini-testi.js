/* Günün kombini hangi durumda değişir, hangisinde kalır (tools/gunun-kombini.js). Gerçek katalogla çalışır, ağ kullanmaz: KAT=data/katalog node tools/gunun-kombini-testi.js
   Kural (Bahadir, 27 Aralık 2026): her günün kombini o gün kurulur; gün içinde ürünü biterse yenisi üretilmez; görseli uymayan kombin değişir. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const D = fs.mkdtempSync(path.join(os.tmpdir(), "gk-")), CIKTI = path.join(D, "gunun-kombini.js"), ESKI = path.join(D, "eski", "gunun-kombini.js"), DENET = path.join(D, "gk.json"); fs.mkdirSync(path.dirname(ESKI));
const gunAd = i => new Date(Date.now() + 3 * 3600e3 + i * 864e5).toISOString().slice(0, 10), B = gunAd(0), DUN = gunAd(-1), sonuc = [], kop = x => JSON.parse(JSON.stringify(x));
const bak = (ad, ok, not) => { sonuc.push(ok); console.log((ok ? "  ok    " : "  KALDI ") + ad + (ok || not === undefined ? "" : " · " + String(typeof not === "string" ? not : JSON.stringify(not)).slice(0, 600))); };
const oku = f => { const w = {}; new Function("window", fs.readFileSync(f, "utf8"))(w); return w.GUNUN_KOMBINI; }, u = k => k ? k.parcalar.map(p => p.u).join() : "", top = k => k.parcalar.reduce((t, p) => t + p.f, 0);
function calis(eski, denet, ek) {
  if (eski) fs.writeFileSync(ESKI, "window.GUNUN_KOMBINI = " + JSON.stringify(eski) + ";"); fs.writeFileSync(DENET, JSON.stringify(denet || { ok: [], red: [] }));
  const r = spawnSync(process.execPath, ["--max-old-space-size=4096", path.join(__dirname, "gunun-kombini.js")], { encoding: "utf8", env: Object.assign({}, process.env, { CIKTI, GK_ESKI: eski ? ESKI : "", GK_DENET: DENET, SAYFA: "", GK_SAAT: "3", GK_DONEM: B + "T00:00:00+03:00", HAVA: "0" }, ek) });
  if (r.status) throw new Error(r.stdout + r.stderr); return Object.assign(oku(CIKTI), { log: r.stdout, deneme: oku(CIKTI.replace(/\.js$/, "-deneme.js")) });
}
const dis = k => k.parcalar.some(p => ["mont", "ceket"].includes(p.pc.kategori));
const satis = (V, c) => ({ gun: B, cins: c, u: V.gunler[B][c].parcalar.map(p => p.u) }), bitir = k => { k.parcalar[0].u += "-tukendi"; return k; };
const a = calis(null); const y = a.yedek[B] || {};
bak("yalnız bugünün kombini kurulur, sonraki günler hazırlanmaz", Object.keys(a.gunler).join() === B && !!a.gunler[B].kadin && !!a.gunler[B].erkek, Object.keys(a.gunler));
bak("görsel uymazsa sırada iki yedek vardır; hepsi sınırın altında ve birbirinden farklı", ["kadin", "erkek"].every(c => (y[c] || []).length === 2 && new Set([a.gunler[B][c], ...y[c]].map(u)).size === 3 && [a.gunler[B][c], ...y[c]].every(k => top(k) <= 6000)), a.log);
bak("kışın her kombinde dış giyim vardır (kaban, mont, ceket, blazer)", ![11, 12, 1, 2, 3].includes(+B.slice(5, 7)) || ["kadin", "erkek"].every(c => [a.gunler[B][c], ...y[c]].every(dis)), a.log);
{ const e = kop(a); bitir(e.gunler[B].kadin); e.gunler[B].kadin.mnk = [{ rol: "ust", img: "https://x/1.jpg" }, { rol: "alt", img: "https://x/2.jpg" }]; e.gunler[B].kadin.parcalar[1].f = 9000;
  const b = calis(e, { ok: [satis(e, "kadin")], red: [] }, { GK_SAAT: "14" }), k = b.gunler[B].kadin;
  bak("gün içinde ürünü biten kombin değişmez: biten parça işaretli, ötekilerin fiyatı güncel, mankeni aynı, yedeği yok", u(k) === u(e.gunler[B].kadin) && k.parcalar[0].yok === 1 && !k.parcalar[1].yok && k.parcalar[1].f === a.gunler[B].kadin.parcalar[1].f && k.mnk.length === 2 && !(b.yedek[B] || {}).kadin, k);
  bak("yayın testleri için satıştaki ürünlerle ayrı kombin yazılır", ["kadin", "erkek"].every(c => b.deneme.gunler[B][c].parcalar.length >= 3 && !b.deneme.gunler[B][c].parcalar.some(p => p.yok)) && u(b.deneme.gunler[B].kadin) !== u(k)); }
{ const e = kop(a); bitir(e.gunler[B].kadin); const b = calis(e); bak("sabahtan önce, görseli daha onaylanmamışken ürünü biten kombin çıkar, yerine yedeği geçer", u(b.gunler[B].kadin) === u(a.yedek[B].kadin[0]) && b.yedek[B].kadin.length === 2, b.log);
  const g = calis(e, null, { GK_SAAT: "14" }); bak("gün içinde görseli onaylanmamış kombin de ürünü bitti diye değişmez", u(g.gunler[B].kadin) === u(e.gunler[B].kadin) && g.gunler[B].kadin.parcalar[0].yok === 1, g.log); }
{ const b = calis(a, { ok: [{ gun: B, cins: "erkek", u: a.yedek[B].erkek[1].parcalar.map(p => p.u) }], red: [Object.assign(satis(a, "erkek"), { kotu: [] })] }); bak("görseli uyan yedek günün kombini olur", u(b.gunler[B].erkek) === u(a.yedek[B].erkek[1]) && !(b.yedek[B] || {}).erkek, b.log); }
{ const e = kop(a); e.kural = 1; e.gunler[B].kadin.parcalar[1].f = 9000; const b = calis(e, { ok: [satis(e, "kadin"), satis(e, "erkek")], red: [] }, { GK_SAAT: "14" }); bak("kural değişince sınırı aşan kombin görseli hazır olsa da o gün yenilenir, aşmayan kalır", !(b.yedek[B] || {}).erkek && (b.yedek[B] || {}).kadin.length === 2, b.log); }
{ const lo = k => k.parcalar.some(p => /loafer/i.test(p.n + " " + p.u)); bak("adayların en çok biri loaferlı: hepsi aynı nedenle elenmesin", ["kadin", "erkek"].every(c => [a.gunler[B][c], ...y[c]].filter(lo).length <= 1), a.log);
  const hepsi = [a.gunler[B].kadin, ...y.kadin], b = calis(a, { ok: [], red: hepsi.map(k => ({ gun: B, cins: "kadin", u: k.parcalar.map(p => p.u), kotu: ["https://x/siyah-kadin-loafer-1"] })) }, { GK_SAAT: "11" });
  bak("loafer elenen günde yeni kombinler loafersız kurulur", b.gunler[B].kadin && ![b.gunler[B].kadin, ...b.yedek[B].kadin].some(lo), b.log); }
{ const hepsi = [a.gunler[B].erkek, ...a.yedek[B].erkek], b = calis(a, { ok: [], red: hepsi.map(k => ({ gun: B, cins: "erkek", u: k.parcalar.map(p => p.u), kotu: [k.parcalar[0].u] })) }, { GK_SAAT: "11" }), yeni = [b.gunler[B].erkek, ...b.yedek[B].erkek];
  bak("hepsinin görseli uymadıysa yenileri kurulur, uymayan parça yeniden seçilmez", yeni.length === 3 && !yeni.some(k => hepsi.some(h => u(h) === u(k))) && !yeni.some(k => k.parcalar.some(p => hepsi.some(h => h.parcalar[0].u === p.u))), b.log); }
{ const dun = kop(a.gunler[B]); dun.kadin.gun = dun.erkek.gun = DUN; bitir(dun.erkek); const E = { at: a.at, kural: a.kural, gunler: { [DUN]: dun } }, b = calis(E, null, { GK_SAAT: "0", GK_DONEM: DUN + "T12:00:00+03:00" });
  bak("gece fiyat güncellemesinden önce bugünün kombini kurulmaz, dünkü durur ve biten parçası işaretlenir", !b.gunler[B].kadin && u(b.gunler[DUN].kadin) === u(a.gunler[B].kadin) && b.gunler[DUN].erkek.parcalar[0].yok === 1, b.log);
  const c = calis(E, null, { GK_SAAT: "6", GK_DONEM: DUN + "T12:00:00+03:00" }); bak("güncelleme gelmediyse kombin en geç 06:00'dan sonraki yayında kurulur", !!c.gunler[B].kadin && !!c.gunler[B].erkek, c.log); }
if ([11, 12, 1, 2, 3].includes(+B.slice(5, 7))) { const e = kop(a), k = e.gunler[B].kadin; e.kural = 1; k.parcalar = k.parcalar.filter(p => !["mont", "ceket"].includes(p.pc.kategori)); const b = calis(e, { ok: [satis(e, "kadin"), satis(e, "erkek")], red: [] }, { GK_SAAT: "14" });
  bak("kural değişince ceketsiz kombin görseli hazır olsa da o gün yenilenir, ceketli olan kalır", dis(b.gunler[B].kadin) && u(b.gunler[B].kadin) !== u(k) && u(b.gunler[B].erkek) === u(e.gunler[B].erkek), b.log); }
const kalan = sonuc.filter(x => !x).length; console.log(kalan ? kalan + " test kaldı" : "hepsi geçti (" + sonuc.length + ")"); fs.rmSync(D, { recursive: true, force: true }); process.exit(kalan ? 1 : 0);
