/* api/izleme.js ve api/yapay.js: resmî kur, model kapatma duyurusu, yedek model, bozulan mağaza ve tür bildirimi. Sahte saat, sahte ağ; hiçbir yere istek ve bildirim gitmez. */
import { izlemeTik, izlemeOzet, kurOku, duyuruOku } from "../api/izleme.js"; import { yapay, unut, YEDEK, GEC } from "../api/yapay.js";
let kaldi = 0; const bak = (ad, ok, ay) => { console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || ay === undefined ? "" : " · " + JSON.stringify(ay))); if (!ok) kaldi++; };
const SC = "@cf/meta/llama-4-scout-17b-16e-instruct", MI = "@cf/mistralai/mistral-small-3.1-24b-instruct", GE = "@cf/google/gemma-4-26b-a4b-it", F4 = "@cf/black-forest-labs/flux-2-klein-4b", F9 = "@cf/black-forest-labs/flux-2-klein-9b", HEP = [SC, MI, F4, F9, GE];
const kurX = (k, t = "22.12.2026") => `<?xml version="1.0"?><Tarih_Date Tarih="${t}" Date="12/22/2026"  Bulten_No="2026/241" ><Currency CrossOrder="0" Kod="USD" CurrencyCode="USD"><Unit>1</Unit><Isim>ABD DOLARI</Isim><ForexBuying>51.3744</ForexBuying><ForexSelling>${k}</ForexSelling></Currency><Currency Kod="EUR"><Unit>1</Unit><ForexSelling>60</ForexSelling></Currency></Tarih_Date>`;
bak("kur: TCMB'nin dolar satış kuru ve tarihi okunur", JSON.stringify(kurOku(kurX("51.4670"))) === '{"kur":51.467,"tarih":"22.12.2026"}', kurOku(kurX("51.4670")));
bak("kur: hata sayfası ya da eksik dosya kur sayılmaz", !kurOku("<html>hata</html>") && !kurOku(kurX("")) && !kurOku(""));

const kac = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), oge = (b, t, h) => `<item><title>${kac(b)}</title><link>https://developers.cloudflare.com/x</link><pubDate>${t}</pubDate><description>${kac(h)}</description></item>`;
const rss = (...l) => `<?xml version="1.0"?><rss version="2.0"><channel><title>Workers AI</title>${l.join("")}</channel></rss>`, S1 = Date.UTC(2026, 10, 6, 14, 37);
const kapat = l => oge("Planned model deprecations on Workers AI", "Thu, 05 Nov 2026 00:00:00 GMT", `<p>Starting November 20, 2026, these models will stop returning responses. Use <code>${F9}</code> instead.</p><h3>Other models</h3><ul>${l.map(([a, b]) => `<li><a href="/m"><code>${a}</code></a>${b ? ` → <a href="/n"><code>${b}</code></a>` : ""}</li>`).join("")}</ul>`);
let d = duyuruOku(rss(kapat([[SC], ["@cf/a/eski", F4]])), HEP, S1);
bak("duyuru: listedeki modelimiz bulunur, tarihi okunur; yerine ÖNERİLEN model kapanıyor sanılmaz", d.length === 1 && d[0].model === SC && d[0].tarih === "2026-11-20", d);
bak("duyuru: bizimle ilgisi olmayan kapanma ve tanıtım haberi uyarı değildir", duyuruOku(rss(kapat([["@cf/a/eski"], ["@cf/b/x", F9]]), oge("FLUX.2 now available", "Thu, 05 Nov 2026 00:00:00 GMT", `<p>Try <code>${F4}</code></p>`)), HEP, S1).length === 0);
bak("duyuru: liste yerine cümleyle yazılmışsa da bulunur", duyuruOku(rss(oge("Model retirement", "Thu, 05 Nov 2026 00:00:00 GMT", `<p><code>${F4}</code> will be deprecated on December 1, 2026.</p>`)), HEP, S1)[0]?.tarih === "2026-12-01");
bak("duyuru: adı benzeyen başka model karışmaz", duyuruOku(rss(kapat([[F4 + "-old"], [MI + "-awq"]])), HEP, S1).length === 0);
bak("duyuru: 150 günden eski haber sayılmaz", duyuruOku(rss(kapat([[SC]])), HEP, S1 + 200 * 864e5).length === 0);

const depo = o => { const m = Object.assign({}, o); return { m, kur: [], ayarOku: async a => m[a], ayarYaz: async (a, d) => (m[a] = String(d)), kurResmi(k, t) { this.kur.push([k, t]); } }; };
// --- yedek model ---
const ai = (kapali, l = []) => ({ l, AI: { run: async (m, o) => { l.push([m, o]); if (kapali.includes(m)) throw new Error("5028: `" + m + "` was deprecated on 2027-01-01."); return { response: { m } }; } } });
const gecti = a => JSON.stringify(Object.fromEntries(a.map(x => [x, { ok: true, t: 1 }]))), istek = { max_tokens: 100, messages: [] };
{ unut(); const D = depo(), E = ai([]), x = await yapay(E, "yazi", MI, istek, D); bak("yedek: model açıkken yalnız o çağrılır, hiçbir şey yazılmaz", x.model === MI && E.l.length === 1 && !D.m.yz_kapali && E.l[0][1] === istek); }
{ unut(); const D = depo({ yz_sinav: gecti(["yazi|" + SC]) }), E = ai([MI]), x = await yapay(E, "yazi", MI, istek, D, 5e7), y = await yapay(E, "yazi", MI, istek, D, 5e7 + 6e4);
  bak("yedek: model kapanınca aynı istek yedeğe gider; sonraki istek doğrudan yedeğe", x.model === SC && y.model === SC && E.l.map(a => a[0]).join() === [MI, SC, SC].join() && JSON.parse(D.m.yz_kapali)[MI] === 5e7, [E.l.map(a => a[0]), D.m]); }
{ unut(); const D = depo({ yz_sinav: JSON.stringify({ ["yazi|" + SC]: { ok: false }, ["yazi|" + GE]: { ok: true } }) }), E = ai([MI]), x = await yapay(E, "yazi", MI, istek, D);
  bak("yedek: sınavı geçemeyen yedek atlanır; düşünen modelde düşünme kapalı, yanıta yer var", x.model === GE && E.l[1][1].max_tokens === 300 && E.l[1][1].chat_template_kwargs.enable_thinking === false && E.l.length === 2, E.l); }
{ unut(); const E = ai([GE]); let h = ""; try { await yapay(E, "foto", GE, istek, depo()); } catch (e) { h = e.message; } bak("yedek: sınavı geçmiş yedek yoksa eski hata döner, sınanmamış model kullanılmaz", /5028/.test(h) && E.l.length === 1, h); }
// geciken cevap: süreler ms olarak küçültülür
{ const G0 = GEC.foto, D = () => depo({ yz_sinav: gecti(["foto|" + SC]) }), bekle = (ms, v) => new Promise((c, r) => setTimeout(() => v instanceof Error ? r(v) : c({ response: v }), ms)); GEC.foto = 30;
  const sor = async (S, d = D()) => { unut(); const l = []; try { const x = await yapay({ AI: { run: (m, o) => { l.push(m); return bekle(...S[m]); } } }, "foto", GE, istek, d); return [x.model, l.length, d.m.yz_kapali]; } catch (e) { return [e.message, l.length, d.m.yz_kapali]; } };
  const es = (a, b) => JSON.stringify(a) === JSON.stringify(b); let y;
  y = await sor({ [GE]: [1, "a"], [SC]: [1, "b"] }); bak("geciken: asıl model zamanında cevap verirse yedek çağrılmaz", es(y, [GE, 1, undefined]), y);
  y = await sor({ [GE]: [400, "a"], [SC]: [20, "b"] }); bak("geciken: asıl model takılırsa yedeğin cevabı kullanılır, kapandı sayılmaz", es(y, [SC, 2, undefined]), y);
  y = await sor({ [GE]: [60, "a"], [SC]: [400, "b"] }); bak("geciken: yedek daha yavaşsa asıl modelin cevabı kullanılır", es(y, [GE, 2, undefined]), y);
  y = await sor({ [GE]: [80, "a"], [SC]: [1, new Error("3040: capacity")] }); bak("geciken: yedek hata verirse asıl modelin cevabı beklenir", es(y, [GE, 2, undefined]), y);
  y = await sor({ [GE]: [80, "a"], [SC]: [1, "b"] }, depo()); bak("geciken: sınavını geçmemiş yedek kullanılmaz, asıl model beklenir", es(y, [GE, 1, undefined]), y);
  y = await sor({ [GE]: [60, new Error("3040: capacity")], [SC]: [1, new Error("3036: account limited")] }); bak("geciken: ikisi de hata verirse asıl modelin hatası döner", es(y, ["3040: capacity", 2, undefined]), y);
  y = await sor({ [GE]: [1, new Error("3036: account limited")], [SC]: [1, "b"] }); bak("geciken: hemen gelen hata bekletilmez, yedeğe geçilmez", es(y, ["3036: account limited", 1, undefined]), y);
  bak("geciken: yedeğe geçiş, uygulamanın 60 saniyelik sınırından çok önce", G0 >= 8e3 && G0 <= 2e4); GEC.foto = G0; }
{ unut(); const D = depo({ yz_sinav: gecti(["yazi|" + SC]) }), E = { AI: { run: async () => { throw new Error("3036: account limited"); } } }; let h = ""; try { await yapay(E, "yazi", MI, istek, D); } catch (e) { h = e.message; } bak("yedek: kota dolması kapanma sayılmaz, yedeğe geçilmez", /3036/.test(h) && !D.m.yz_kapali); }

// --- saatlik izleme ---
const T0 = Date.UTC(2026, 11, 22, 14, 37);   // salı 17.37 TR
const dunya = o => { const l = []; return { l, cek: async u => { l.push(u); const v = u.includes("tcmb") ? o.kur : u.includes("rss") ? o.rss : o.rapor && JSON.stringify(o.rapor); return v ? new Response(v) : new Response("x", { status: 503 }); } }; };
const K = (ek = {}) => Object.assign({ foto: GE, yazi: MI, asil: [GE, MI, F4, F9], modeller: HEP, n: 0, async sina() { this.n++; return true; } }, ek), kos = async (D, o, t, k = K()) => { const g = [], w = dunya(o); await izlemeTik({}, D, async x => { g.push(x); }, k, t, w.cek); return { g, w, k, E: JSON.parse(D.m.izleme) }; };
const bosRss = rss(oge("Yeni", "Fri, 11 Dec 2026 17:00:00 GMT", "<p>x</p>"));
{ const D = depo(); let x = await kos(D, { kur: kurX("51.4670"), rss: bosRss }, T0); bak("kur: 16.00'dan sonra alınır ve yazılır; bildirim gitmez", D.kur.length === 1 && D.kur[0][0] === 51.467 && !x.g.length, D.kur);
  x = await kos(D, { kur: kurX("51.4670"), rss: bosRss }, T0 + 36e5); bak("kur ve duyuru günde bir okunur", !x.w.l.some(u => /tcmb|rss/.test(u)), x.w.l);
  await kos(D, { kur: kurX("90"), rss: bosRss }, T0 + 864e5); bak("kur: bir günde %20'den çok oynayan değer hemen kullanılmaz", D.kur.length === 1);
  await kos(D, { kur: kurX("91"), rss: bosRss }, T0 + 2 * 864e5); bak("kur: ertesi gün de aynı düzeydeyse kabul edilir", D.kur.length === 2 && D.kur[1][0] === 91); }
{ const D = depo(); let x = await kos(D, {}, Date.UTC(2026, 11, 22, 8, 37)); bak("kur: 16.00'dan önce istek yok", !x.w.l.some(u => /tcmb/.test(u))); let n = 0; for (let i = 0; i < 10; i++) { x = await kos(D, {}, T0 + i * 18e5); n += x.w.l.filter(u => /tcmb/.test(u)).length; } bak("kur: kaynak kapalıysa günde en çok 6 deneme, çökme yok", n === 6 && !D.kur.length, n); }
{ const D = depo(), k = K(); await kos(D, { rss: bosRss }, T0, k); const a = k.n; for (let i = 1; i < 6; i++) await kos(D, { rss: bosRss }, T0 + i * 36e5, k); const S = JSON.parse(D.m.yz_sinav);
  bak("sınav: uyanış başına en çok 2 model, hepsi birkaç saatte biter, geçen model o hafta yeniden sınanmaz", a === 2 && k.n === 5 && Object.keys(S).length === 5 && Object.values(S).every(x => x.ok), [a, k.n, S]);
  await kos(D, { rss: bosRss }, T0 + 7 * 864e5, k); bak("sınav: bir hafta sonra yenilenir", k.n > 5);
  const D2 = depo(), k2 = K({ async sina() { this.n++; throw new Error("5028: deprecated"); } }); for (let i = 0; i < 4; i++) await kos(D2, { rss: bosRss }, T0 + i * 36e5, k2); const n1 = k2.n, x = await izlemeOzet(D2);
  bak("sınav: geçemeyen model o gün yeniden denenmez; kapanmış asıl model işaretlenir, yedek işaretlenmez", n1 === 5 && x.kapali.sort().join() === [GE, MI].sort().join() && x.sinav.every(s => !s.ok && s.neden), x);
  for (let i = 0; i < 4; i++) await kos(D2, { rss: bosRss }, T0 + 864e5 + i * 36e5); bak("sınav: model yeniden açılırsa işaret kalkar", (await izlemeOzet(D2)).kapali.length === 0); }
{ const D = depo({ yz_sinav: gecti(["foto|" + SC, "foto|" + GE, "yazi|" + MI, "yazi|" + SC]).replace(/"t":1/g, '"t":' + S1) }); const x = await kos(D, { rss: rss(kapat([[SC], [F4]])) }, S1), y = await kos(D, { rss: rss(kapat([[SC], [F4]])) }, S1 + 864e5);
  bak("duyuru bildirimi: yedeği hazır model için gitmez, görsel modeli için bir kez gider", x.g.length === 1 && /flux-2-klein-4b, 20\.11\.2026/.test(x.g[0].metin) && !y.g.length && (await izlemeOzet(D)).duyuru.length === 2, x.g); }
{ const D = depo({ yz_kapali: JSON.stringify({ [MI]: T0 - 5 }), yz_sinav: gecti(["yazi|" + SC]).replace('"t":1', '"t":' + (T0 - 9)) }), k = K({ async sina(is, m) { return m !== MI; } }); const x = await kos(D, { rss: bosRss }, T0, k), y = await kos(D, { rss: bosRss }, T0 + 36e5, k); bak("kapanan model: yedek devredeyken bir kez, sakin bir haber", x.g.length === 1 && /yedek model devrede/.test(x.g[0].metin) && !y.g.length, [x.g, y.g]); }
const rapor = (m, t) => ({ at: "x", izle: { m, t: t || { n: 0, l: [] } } }), bz = { koton: { s: [22000], d: { ne: "azaldi", t: "2026-12-22T09:30:00Z", n: 9000, once: 22000 } }, gap: { s: [5] } };
{ const D = depo(); let x = await kos(D, { rss: bosRss, rapor: rapor(bz) }, Date.UTC(2026, 11, 21, 22, 37)); bak("bozulan mağaza: gece bildirim gitmez, yönetimde görünür", !x.g.length && (await izlemeOzet(D)).bozuk[0].s === "koton");
  x = await kos(D, { rss: bosRss, rapor: rapor(bz) }, Date.UTC(2026, 11, 22, 6, 37)); bak("bozulan mağaza: sabah 9'dan sonra bir kez haber verilir", x.g.length === 1 && x.g[0].metin.includes("koton: ürün sayısı 22.000 yerine 9.000"), x.g);
  x = await kos(D, { rss: bosRss, rapor: rapor(bz) }, Date.UTC(2026, 11, 22, 7, 37)); bak("bozulan mağaza: aynı sorun yinelenmez", !x.g.length);
  x = await kos(D, { rss: bosRss, rapor: rapor({ koton: { s: [1] } }) }, Date.UTC(2026, 11, 22, 8, 37)); bak("bozulan mağaza: düzelince listeden kalkar", !x.g.length && !(await izlemeOzet(D)).bozuk.length);
  x = await kos(D, { rss: bosRss }, Date.UTC(2026, 11, 22, 9, 37)); bak("rapor okunamazsa çökmez", !x.g.length); }
{ const D = depo(), t = { n: 9, l: [["ms", "Kadın > Üst", 6, "Zıbın", ""], ["gap", "X", 3, "Y", ""]] }, pzt = Date.UTC(2026, 11, 21, 7, 37); let x = await kos(D, { rss: bosRss, rapor: rapor({}, t) }, pzt + 864e5); bak("türler: salı haber verilmez", !x.g.length);
  x = await kos(D, { rss: bosRss, rapor: rapor({}, t) }, pzt + 7 * 864e5); const y = await kos(D, { rss: bosRss, rapor: rapor({}, t) }, pzt + 7 * 864e5 + 36e5), z = await kos(D, { rss: bosRss, rapor: rapor({}, t) }, pzt + 14 * 864e5); bak("türler: pazartesi bir kez; liste değişmediyse sonraki hafta yinelenmez", x.g.length === 1 && /^9 ürün/.test(x.g[0].metin) && !y.g.length && !z.g.length, [x.g, y.g, z.g]); }
bak("yedek listesinde asıl modelden başka en az bir model var", YEDEK.foto.some(m => m !== GE) && YEDEK.yazi.some(m => m !== MI));
console.log(kaldi ? kaldi + " test kaldı" : "izleme: hepsi geçti"); process.exit(kaldi ? 1 : 0);
