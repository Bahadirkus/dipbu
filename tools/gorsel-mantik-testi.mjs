/* Mankende gör ve Kendinde gör'ün sunucu kuralları (api/manken.js, avatar.js, giyilir.js, yuz-nakil.js, galeri.js): hangi ürün, hangi istem, yüz nakli,
   avatar silinince görsellerin silinmesi. Sahte model ve bellek; ağa çıkmaz. KAT=<katalog klasörü> verilirse günün ürünleriyle de denenir. */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), KAT = process.env.KAT || path.join(ROOT, "data/katalog"), katVar = fs.existsSync(path.join(KAT, "index.js"));
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok || !ay ? "" : "  (" + String(ay).slice(0, 600) + ")")); };
const L = [], bolum = (sure, is) => L.push(is);
  /* Ürün sayfasında Kendinde gör (24 Aralık 2026): hangi üründe çıktığı, sunucunun aynı kuralı katalogdan okuyarak uyguladığı ve istemin
     kişiyi hiçbir üründe çıplak bırakmadığı. Sonra ürün sayfasındaki akış: düğme, istek, avatarı olmayan kişi, Plus olmayan kişi. */
  bolum(12, async () => {
    const os = require("os"), d = fs.mkdtempSync(path.join(os.tmpdir(), "tek-")), url = f => require("url").pathToFileURL(path.join(d, f)).href, oku = f => fs.readFileSync(path.join(ROOT, "api", f), "utf8");
    fs.writeFileSync(path.join(d, "package.json"), '{"type":"module"}'); fs.writeFileSync(path.join(d, "giyilir.js"), oku("giyilir.js"));
    fs.writeFileSync(path.join(d, "manken.js"), oku("manken.js").replace(/^import .*$/gm, "").replace("extends DurableObject", "") + "\nexport { flux };\n");
    fs.writeFileSync(path.join(d, "galeri.js"), oku("galeri.js"));
    fs.writeFileSync(path.join(d, "avatar.js"), oku("avatar.js").replace(/^import .*cloudflare.*$/m, "").replace(/^import .*hak\.js.*$/m, "").replace("extends DurableObject", ""));
    const G = await import(url("giyilir.js")), M = await import(url("manken.js")), A = await import(url("avatar.js")), rol = G.giyilirRol, K = ["kadin"], E = ["erkek"];
    const al = t => { const i = t.indexOf("function giyilirRol"); return t.slice(i).split("\n").reduce((o, l) => { if (!o.bit) { o.l.push(l.trim()); if (/^ {0,2}}$/.test(l)) o.bit = 1; } return o; }, { l: [] }).l.join("\n"); };
    bak("kendinde gör (ürün): site ve sunucu aynı uygunluk kuralını kullanır", al(oku("giyilir.js")).length > 1500 && al(oku("giyilir.js")) === al(fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8")));
    bak("kendinde gör (ürün): alt üst takım yetişkinde takım sayılır, çocukta ve pijamada çıkmaz", rol("altust", "Keten Gömlek Pantolon Takım", K) === "takim" && rol("altust", "Bebek Takımı", ["cocuk"]) === "" && rol("altust", "Saten Pijama Takımı", K) === "");
    const yok = [["icgiyim", "Siyah Bikini Üstü", K], ["pijama", "Saten Gecelik", K], ["bluz", "Dantelli Bodysuit", K], ["pantolon", "Erkek Mayo Şort", E], ["elbise", "Plaj Elbisesi", K], ["elbise", "Yarı Transparan Tül Elbise", K], ["spor", "Sporcu Sütyeni", K],
      ["tisort", "Baskılı Tişört", ["cocuk"]], ["tisort", "Baskılı Tişört", ["kadin", "cocuk"]], ["tisort", "Baskılı Tişört", []], ["corap", "Soket Çorap", K], ["evmutfak", "Saklama Kabı", K], ["evmutfak", "Saklama Kabı", []], ["canta", "Kabin Boy Valiz", K], ["canta", "Deri Cüzdan", K], ["ayakkabi", "Beyaz Bağcık", E], ["ayakkabi", "Deri Bakım Kremi", E], ["canta", "Çanta Askısı", K], ["pantolon", "Deniz Şortu", E], ["taki", "Kol Saati", E], ["aksesuar", "Deri Kemer", E], ["constructor", "x", K]].filter(x => rol(...x));
    bak("kendinde gör (ürün): açık giysi, çocuk ürünü, ev ürünü, çorap ve giyilmeyen üründe düğme yok", yok.length === 0, JSON.stringify(yok));
    const var_ = [["pantolon", "Slim Fit Jean Pantolon", E, "alt"], ["elbise", "Pileli Mini Etek", K, "alt"], ["elbise", "Midi Elbise", K, "tek"], ["gomlek", "Keten Gömlek", E, "ust"], ["mont", "Şişme Mont", K, "dis"], ["spor", "Eşofman Takımı", E, "takim"], ["spor", "Yüksek Bel Tayt", K, "alt"], ["spor", "Galatasaray Forma", E, "ust"], ["ayakkabi", "Bağcık Detaylı Loafer", K, "ayak"], ["canta", "Omuz Çantası", K, "canta"], ["ayakkabi", "Krem Kadın Sneaker", K, "ayak"], ["ayakkabi", "Erkek Deniz Ayakkabısı", E, "ayak"], ["canta", "Zincir Askı Detaylı Çanta", K, "canta"], ["spor", "Kadın Eşofman Alt", K, "alt"], ["tisort", "Deniz Kabuğu Baskılı Tişört", K, "ust"]].filter(x => rol(x[0], x[1], x[2]) !== x[3]);
    bak("kendinde gör (ürün): giysi, ayakkabı ve çantada doğru parça", var_.length === 0, JSON.stringify(var_));
    const dosya = { "koton-bluz": { ub: "https://k.com/", ib: "https://cdn.shopify.com/", r: [["Kadın Bodysuit", 1, 0, "body", "b.jpg", "k", [], "Koton"], ["Kadın Saten Bluz", 1, 0, "bluz", "s.jpg", "k", [], "Koton"], ["Kız Çocuk Bluz", 1, 0, "cc", "c.jpg", "c", [], "Koton"]] }, "koton-icgiyim": { ub: "https://k.com/", ib: "https://cdn.shopify.com/", r: [["Bikini Takımı", 1, 0, "bikini", "x.jpg", "k", [], "Koton"]] } };
    const cek = async a => { const ad = a.replace(/^.*\/|\.js$/g, ""); if (ad === "gizli") return { ok: true, status: 200, text: async () => 'window.KATGIZLI = {};\n' }; return dosya[ad] ? { ok: true, status: 200, text: async () => "/* [x] = */\n(window.KATALOG = window.KATALOG || {})[" + JSON.stringify(ad.replace("-", "|")) + "] = {ub:" + JSON.stringify(dosya[ad].ub) + ",ib:" + JSON.stringify(dosya[ad].ib) + ',ab:"",at:"2026-12-24T12:28",r:' + JSON.stringify(dosya[ad].r) + "};\n" } : { ok: false, status: 404 }; };
    const ist = (p, u, c) => A.tekIstek({ s: "koton", p, u: "https://k.com/" + u, ad: "Kazak", img: "https://cdn.shopify.com/sahte.jpg" }, c || "kadin", cek), iyi = await ist("bluz", "bluz");
    const red = [await ist("bluz", "body"), await ist("bluz", "cc"), await ist("icgiyim", "bikini"), await ist("bluz", "bikini"), await ist("bluz", "yok"), await ist("bluz", "bluz", "erkek"), await A.tekIstek({}, "kadin", cek), await A.tekIstek({ s: "../x", p: "bluz", u: "https://k.com/bluz" }, "kadin", cek)];
    const kop = await A.tekIstek({ s: "koton", p: "bluz", u: "https://k.com/bluz" }, "kadin", async () => ({ ok: false, status: 500 }));
    bak("kendinde gör (ürün): sunucu ürünü katalogdan okur, istemcinin yazdığı ada ve fotoğrafa bakmaz", iyi.tek === 1 && iyi.urunler.length === 1 && iyi.urunler[0].img === "https://cdn.shopify.com/s.jpg" && iyi.urunler[0].rol === "ust", JSON.stringify(iyi));
    bak("kendinde gör (ürün): sunucu açık giysiyi, çocuk ürününü, listede olmayanı ve başka cinsi reddeder; katalog okunamazsa üretmez", red.every(x => typeof x === "string") && /kullanılamıyor/.test(kop), JSON.stringify(red.concat(kop)));
    if (katVar) {   // günün gerçek katalog dosyalarıyla: her mağazadan bir ürün, bir de gizli.js'ten
      const w = {}; new Function("window", fs.readFileSync(path.join(KAT, "gizli.js"), "utf8"))(w);
      const ger = async a => { const y = path.join(KAT, a.replace(/^.*\//, "")); return fs.existsSync(y) ? { ok: true, status: 200, text: async () => fs.readFileSync(y, "utf8") } : { ok: false, status: 404 }; };
      const bek = [], ekle = (an, D) => { const [s, p] = an.split("|"), a = D.r.find(x => /^[ke]$/.test(x[5]) && x[4] && rol(p, x[0], [x[5] === "k" ? "kadin" : "erkek"])); if (a) bek.push([s, p, D.ub + a[3], a[5] === "k" ? "kadin" : "erkek", D.ib + a[4]]); };
      const gor = new Set(); fs.readdirSync(KAT).filter(f => /^[a-z0-9]+-(tisort|pantolon|ayakkabi|ceket|canta)(-\d)?\.js$/.test(f)).forEach(f => { const s = f.split("-")[0]; if (gor.has(s) && !/-\d\.js$/.test(f)) return; gor.add(s); const o = {}; new Function("window", fs.readFileSync(path.join(KAT, f), "utf8"))(o); Object.entries(o.KATALOG).forEach(([k, v]) => ekle(k, v)); });
      Object.entries(w.KATGIZLI || {}).slice(0, 40).forEach(([k, v]) => ekle(k, v));
      const kotu = []; for (const [s, p, u, c, img] of bek) { const x = await A.tekIstek({ s, p, u }, c, ger); if (!x.tek || x.urunler[0].img !== new URL(img).toString()) kotu.push([s, p, u, x.tek ? x.urunler[0].img : x]); }
      bak("kendinde gör (ürün): sunucu günün katalog dosyalarını okur, her mağazanın ürününü bulur", bek.length > 10 && kotu.length === 0, bek.length + " ürün " + JSON.stringify(kotu.slice(0, 4)));
    }
    /* Marka amblemi yüzünden filtreye takılan görsel (3030): aynı istem yinelenmez, amblemsiz istenir; en çok üç deneme (maliyet artmaz) */
    { const den = async (n, amblem) => { const p = []; let kes = 0, hata = ""; const env = { AI: { run: async (m, o) => { p.push(await new Response(o.multipart.body, { headers: { "content-type": o.multipart.contentType } }).formData()); if (p.length <= n) throw new Error("AiError: 3030: Your output has been flagged"); return { image: "/9j/" }; } } }, g = [new Uint8Array([1]), Object.assign(new Uint8Array([2]), { maskeli: 1 })];
        try { await M.flux(env, M.istemTek("erkek", { rol: "ust", k: "tisort", ad: "Tişört" }), g, 5, async () => { kes++; return [new Uint8Array([3])]; }, amblem); } catch (e) { hata = String(e.isaret); } return { l: p.map(f => /unbranded plain version/.test(f.get("prompt")) && !/print, logo/.test(f.get("prompt"))), kes, hata }; };
      const a = [await den(0), await den(1), await den(9), await den(1, 1)], k = M.amblemsiz(M.istem("kadin", M.panolar([{ rol: "ust", k: "tisort", ad: "T", img: "a" }, { rol: "alt", k: "pantolon", ad: "P", img: "b" }])));
      bak("kendinde gör: filtreye takılan görsel ikinci denemede amblemsiz istenir, en çok üç deneme; günün kombininde istem değişmez", JSON.stringify(a) === JSON.stringify([{ l: [false], kes: 0, hata: "" }, { l: [false, true], kes: 1, hata: "" }, { l: [false, true, true], kes: 1, hata: "3" }, { l: [false, false], kes: 1, hata: "" }]) && /unbranded plain version/.test(k) && !/print, logo/.test(k), JSON.stringify(a)); }
    /* Fotoğraf deposu: Hatemoğlu'nun fotoğrafı dipbu.app'ten okunur; öbür mağazalarda oraya hiç gidilmez.
       Depoyu dolduran araç aynı mağaza listesini ve aynı dosya adını kullanır, çocuk ürününü almaz. */
    { const ist = [], f0 = global.fetch, S = "https://www.slazenger.com.tr/a/b.jpg", H = "https://www.hatemoglu.com/a/b.jpg", ad = u => "https://dipbu.app/data/gorsel/" + (u === S ? "slazenger/" : "hatemoglu/") + require("crypto").createHash("sha1").update(u).digest("hex").slice(0, 20) + ".jpg"; let r = [], yok = 1;
      global.fetch = async u => { ist.push(String(u)); return new Response("foto", { headers: { "content-type": "image/jpeg" } }); };
      try { for (const u of [S, H, "https://ktnimg2.mncdn.com/a.jpg"]) r.push(!!(await M.depodan(u))); global.fetch = async () => new Response("", { status: 404 }); yok = await M.depodan(H); } finally { global.fetch = f0; }
      bak("ürün fotoğrafı deposu: Slazenger ve Hatemoğlu depodan, öbürleri mağazadan; depoda yoksa mağazaya geçer", r.join() === "true,true,false" && ist.join() === [ad(S), ad(H)].join() && yok === null, JSON.stringify([r, ist, yok])); }
    {   // mankenin öbür giysileri: ne zaman bakılır, açık üst ne zaman elenir
      const m = (y0, y1) => ({ x0: 0.2, x1: 0.8, y0, y1, gen: 1, yuk: 1, g: [1] }), P = renk => { const d = new Uint8Array(504 * 504 * 4); for (let i = 0; i < 504 * 504; i++) d.set([...renk, 255], i * 4); return { data: d, width: 504, height: 504 }; }, h = { x: 252, y: 4, w: 248, h: 372 };
      const Y = M.yanKes;
      bak("kendinde gör (ürün): öbür giysiler yalnız fotoğrafta görünüyorsa alınır, baş hiç girmez", Y("alt", null) === null && Y("canta", m(0.2, 0.5)) === null && Y("alt", m(0.45, 0.9)) >= 0.18 && Y("alt", m(0.05, 0.98)) === null && Y("ust", m(0.17, 0.6)) >= 0.17 && Y("ust", m(0.17, 0.98)) === null);
      bak("kendinde gör (ürün): mankenin üstü açıksa o görünüm taşınmaz; tişörtlüyse taşınır", M.tenAcik(P([214, 170, 145]), h, 0.2, "alt", m(0.5, 0.95)) && M.tenAcik(P([120, 80, 60]), h, 0.2, "alt", m(0.5, 0.95)) && ![[250, 250, 250], [30, 40, 90], [100, 30, 45], [128, 128, 128]].some(r => M.tenAcik(P(r), h, 0.2, "alt", m(0.5, 0.95))));
      bak("kendinde gör (ürün): istem öbür giysileri yalnız fotoğraf konunca söyler", /right half of image 2/i.test(M.istemTek("kadin", { rol: "alt", k: "pantolon", ad: "Pantolon" }, true)) && !/right half of image 2/i.test(M.istemTek("kadin", { rol: "alt", k: "pantolon", ad: "Pantolon" })));
      bak("kendinde gör (ürün): korse grubu şortta çıkmaz, tayt ve pantolonda çıkar", rol("pantolon", "Ten Light Şekillendirici Midi Şort", K) === "" && rol("spor", "Dikişsiz Şekillendirici Biker Tayt", K) === "alt" && rol("pantolon", "Şekillendirici Jean Pantolon", K) === "alt");
    }
    const T = (r, k, ad) => M.istemTek("kadin", Object.assign({ rol: r, k, ad }, M.tekTur(r, k, ad) ? { tur: M.tekTur(r, k, ad) } : {}));
    bak("kendinde gör (ürün): alt giyimde üst, üst giyimde pantolon yerinde kalır; mont kendi üstünün üstüne", /shorts/.test(T("alt", "pantolon", "Kot Şort")) && /plain grey top and the plain white sneakers of image 0 stay/.test(T("alt", "pantolon", "Kot Şort")) && /grey trousers and the plain white sneakers of image 0 stay/.test(T("ust", "bluz", "Bluz")) && /worn open over the plain grey top/.test(T("dis", "mont", "Mont")) && /top, the plain grey trousers and the plain white sneakers/.test(T("canta", "canta", "Omuz Çantası")) && !/sportswear set/.test(T("alt", "spor", "Tayt")));
  });
  // Mankende gör istemi: çanta tek yerde (elde, öteki el belde; bel ve sırt çantası kendi yerinde); aynı rolden iki ürün modele gitmez
  bolum(2, async () => { {
    const os = require("os"), gecici = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mnk-")), "manken.mjs");
    fs.writeFileSync(gecici, fs.readFileSync(path.join(ROOT, "api/manken.js"), "utf8").replace(/^import .*$/gm, "").replace("extends DurableObject", ""));
    const M = await import(require("url").pathToFileURL(gecici)), u = (k, rol, ad, n) => ({ img: "https://cdn.shopify.com/" + n + ".jpg", k, rol, ad });
    const kur = (...c) => { const i = M.mankenIstek({ cins: "kadin", urunler: [u("elbise", "tek", "Siyah Elbise", 1), u("ayakkabi", "ayak", "Topuklu", 2)].concat(c.map((ad, n) => u("canta", "canta", ad, 9 + n))) }, [], 0), P = M.panolar(i.urunler || []); return { P, t: P.length ? M.istem("kadin", P) : String(i) }; };
    const el = kur("Siyah Omuz Çantası", "Gold Abiye Çanta"), bel = kur("Gri Bel Çantası"), sirt = kur("Phase Backpack Sırt Çantası"), yok = kur();
    bak("mankende gör: iki çanta gönderilse de modele tek çanta gider", el.P.flat().filter(x => x.rol === "canta").length === 1, el.t.slice(0, 80));
    bak("mankende gör: çanta elde, öteki el belde; bel ve sırt çantası kendi yerinde; çantasız kombinde çanta yazmaz", /right hand holds the bag and the left hand rests on the hip/.test(el.t) && !/relaxed|Omuz/.test(el.t) && /relaxed standing pose/.test(yok.t) && /Bel Çantası/.test(bel.t) && /waist bag around the waist/.test(bel.t) && /backpack on the back/.test(sirt.t) && !/on the hip/.test(yok.t + sirt.t));
    // Ceketin altındaki üst (22 Aralık 2026): kendi panosunda tek başına ve istemde adıyla; ceket fotoğrafındaki kişinin kıyafeti çizilmez
    const kat = (...l) => { const P = M.panolar(M.mankenIstek({ cins: "erkek", urunler: l }, [], 0).urunler); return { P, t: M.istem("erkek", P) }; };
    const g = u("gomlek", "ust", "Mavi Gömlek", 1), p = u("pantolon", "alt", "Siyah Pantolon", 2), b = u("ayakkabi", "ayak", "Bot", 3), c = u("mont", "dis", "Yeşil Yelek", 4), kt = kat(c, g, p, b), tk = kat(g, p, b), el2 = kat(u("elbise", "tek", "Elbise", 5), c, b);
    bak("mankende gör: ceket altındaki üst kendi panosunda, istemde adıyla; en çok 3 pano, parça kaybolmaz", kt.P.length === 3 && kt.P[0].length === 1 && kt.P[0][0].rol === "ust" && kt.P.flat().length === 4 && /Under it the person wears the shirt from image 1,/.test(kt.t) && /under the vest in image 2 on the left/.test(kt.t) && !/Under it/.test(tk.t) && tk.P.length === 3 && /Under it the person wears the dress from image 1 on the left/.test(el2.t), kt.t.slice(0, 60));
  } });
  /* Kendinde gör yüz nakli (api/yuz-nakil.js, 22 Aralık 2026): çıktıdaki yüz avatarın yüzüyle değişir; başın dışı aynen kalır; hizalanamayan
     ya da okunamayan görsele dokunulmaz. Çizilmiş baş ile, gerçek JPEG açma/kapama dahil. */
  bolum(3, async () => {
    const os = require("os"), d = fs.mkdtempSync(path.join(os.tmpdir(), "nkl-")); fs.writeFileSync(path.join(d, "package.json"), '{"type":"module"}');
    for (const f of ["jpeg.js", "yuz-nakil.js"]) fs.copyFileSync(path.join(ROOT, "api", f), path.join(d, f));
    const yol = f => require("url").pathToFileURL(path.join(d, f)).href, N = await import(yol("yuz-nakil.js")), J = await import(yol("jpeg.js")), W = 480, H = 640;
    // baş boyu 80: düz zemin, gövde, yüz (gözler, kaş, ağız). k: gözlerin arası (kişiden kişiye değişir), dx/dy: başın yeri
    const ciz = (k, dx, dy, bas = true) => { const v = new Uint8ClampedArray(W * H * 4).fill(255), kutu = (x0, y0, x1, y1, r) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; v[i] = r[0]; v[i + 1] = r[1]; v[i + 2] = r[2]; } };
      kutu(0, 0, W, H, [205, 206, 208]); kutu(195, 100, 285, 620, [40, 50, 90]); if (!bas) return { width: W, height: H, data: v };
      for (let y = -42; y < 42; y++) for (let x = -30; x < 30; x++) if (Math.hypot(x / 29, y / 41) < 1) kutu(240 + dx + x, 62 + dy + y, 241 + dx + x, 63 + dy + y, y < -24 ? [50, 35, 25] : [215 - x * x / 9 - y, 165 - x * x / 9 - y, 130 - y]);
      for (const s of [-1, 1]) { kutu(240 + dx + s * k - 4, 60 + dy, 240 + dx + s * k + 4, 64 + dy, [30, 25, 25]); kutu(240 + dx + s * k - 6, 52 + dy, 240 + dx + s * k + 6, 54 + dy, [70, 45, 35]); } kutu(231 + dx, 84 + dy, 249 + dx, 88 + dy, [170, 70, 70]);
      return { width: W, height: H, data: v }; };
    const jpg = g => J.encode(g, 92).data, fark = (a, b, x0, y0, x1, y1) => { let t = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { t += Math.abs(a.data[(y * W + x) * 4 + 1] - b.data[(y * W + x) * 4 + 1]); n++; } return t / n; };
    const av = ciz(11, 0, 0), cik = ciz(13, 4, 4), hedef = ciz(11, 4, 4), s = N.yuzNakli(jpg(av), jpg(cik)), y = J.decode(s.veri), goz = g => fark(g, hedef, 226, 64, 229, 68) + fark(g, hedef, 259, 64, 262, 68), once = goz(cik), sonra = goz(y);   // yalnız çıktıdaki yüzde göz olan yer
    bak("kendinde gör: çıktıdaki yüz avatarın yüzü olur, kıyafet ve zemin değişmez", s.r.ok && sonra < once * .55 && fark(y, cik, 0, 130, W, H) < 1.5, JSON.stringify([s.r, once, sonra]));
    const bos = jpg(ciz(11, 0, 0, false)), b1 = N.yuzNakli(jpg(av), bos), b2 = N.yuzNakli(jpg(av), new Uint8Array([255, 216, 1, 2])), b3 = N.yuzNakli(new Uint8Array([1, 2, 3]), bos);
    bak("kendinde gör: yüz bulunamazsa ya da görsel okunamazsa çıktı olduğu gibi kalır", !b1.r.ok && b1.veri === bos && !b2.r.ok && b2.veri.length === 4 && !b3.r.ok && b3.veri === bos, JSON.stringify([b1.r, b2.r, b3.r]));
  });
  /* Kişisel veri (24 Aralık 2026): avatar silinince o kişinin avatarıyla üretilen Kendinde gör görselleri de silinir, rıza kaydedilir,
     Plus'ı biten de silebilir; yapay zekâ görselinde makineyle okunan işaret var. Bellekte sahte Durable Object ile, ağa çıkmaz. */
  bolum(12, async () => {
    const os = require("os"), d = fs.mkdtempSync(path.join(os.tmpdir(), "av-")), oku = f => fs.readFileSync(path.join(ROOT, "api", f), "utf8"), url = f => require("url").pathToFileURL(path.join(d, f)).href;
    fs.writeFileSync(path.join(d, "package.json"), '{"type":"module"}'); fs.writeFileSync(path.join(d, "giyilir.js"), oku("giyilir.js")); fs.writeFileSync(path.join(d, "galeri.js"), oku("galeri.js"));
    const DO = "class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }\n";
    fs.writeFileSync(path.join(d, "manken.js"), DO + oku("manken.js").replace(/^import .*$/gm, ""));
    fs.writeFileSync(path.join(d, "avatar.js"), DO + 'const kimlikBul = async (r, e) => e.K, defter = e => e.D, hakAl = async () => ({ izin: true, k: "u:1" }), hakTamam = async () => null, hakGeri = async () => {}, hakTuket = async () => {}, ucretliHak = () => true, frenSiniri = () => 1, avatarFreni = () => 1, dakikaAnahtari = async () => "x";\n' + oku("avatar.js").replace(/^import .*cloudflare.*$/m, "").replace(/^import .*hak\.js.*$/m, ""));
    const A = await import(url("avatar.js")), M = await import(url("manken.js"));
    const ns = (Sinif, env) => { const m = new Map(), depo = new Map(); return { depo, idFromName: n => n, get(n) { if (!m.has(n)) { const h = new Map(); depo.set(n, h); m.set(n, new Sinif({ storage: {
      get: async k => Array.isArray(k) ? new Map(k.filter(x => h.has(x)).map(x => [x, h.get(x)])) : h.get(k), put: async (k, v) => { if (typeof k === "object") Object.entries(k).forEach(([a, b]) => h.set(a, b)); else h.set(k, v); }, delete: async k => { [].concat(k).forEach(x => h.delete(x)); }, deleteAll: async () => h.clear(),
      list: async o => new Map([...h].filter(([k]) => !o || !o.prefix || k.startsWith(o.prefix))), setAlarm: async () => {}, deleteAlarm: async () => {}, getAlarm: async () => null } }, env)); } return m.get(n); } }; };
    const env = { K: { uye: "1", kim: "u:1" }, D: { durum: async () => ({ plus: env.plus }), avatarSec: async () => true, avatarSecGeri: async () => true }, plus: true, IMAGES: {}, AI: {} }; env.AVATAR = ns(A.Avatar, env); env.MANKEN = ns(M.Manken, env);
    const iste = async (yol, g) => { const r = await A.avatarUcu({ method: "POST", json: async () => g }, env, new URL("https://a.test" + yol), (o, s) => ({ o, s }), "x"); return r; };
    const D = env.AVATAR.get("h|u:1"), T = "a".repeat(32), T2 = "b".repeat(32), kur = async (t, g) => { await env.AVATAR.get("t|" + t).gorselYaz(new Uint8Array([255, 216, 1]), true); await D.adayYaz("ben", [t], "kadin"); const r = await iste("/avatar/sec", { kisi: "ben", aday: 0 }); if (g) { env.MANKEN.get("k|" + g); env.MANKEN.depo.get("k|" + g).set("img", 1); await D.gorselEkle("ben", g); } return r; };
    const dolu = g => env.MANKEN.depo.get("k|" + g).size > 0;
    await kur(T, "g1"); const once = dolu("g1"); await D.gorselEkle("es", "g9"); env.MANKEN.get("k|g9"); env.MANKEN.depo.get("k|g9").set("img", 1);
    await kur(T2, "g2"); bak("avatar yenilenince eski avatar silinir, Görsellerim'deki görseller durur", once && dolu("g1") && !env.AVATAR.depo.get("t|" + T).size && dolu("g2") && dolu("g9"));
    env.plus = false; const s1 = await iste("/avatar/sil", { kisi: "ben" }); bak("avatar silme: Plus bitmiş olsa da çalışır, Kendinde gör görselleri de silinir", s1.s === 200 && !dolu("g1") && !dolu("g2") && !env.AVATAR.depo.get("t|" + T2).size && !(await D.oku("ben")) && dolu("g9"), JSON.stringify(s1));
    await D.rizaYaz("ben", "2026-12-24"); const rz = env.AVATAR.depo.get("h|u:1").get("r:ben"); await A.avatarHesapSil(env, "u:1");
    bak("hesap silinince bütün Kendinde gör görselleri ve rıza kaydı da silinir", !!rz && rz.v === "2026-12-24" && rz.at > 0 && !dolu("g9") && env.AVATAR.depo.get("h|u:1").size === 0);
    const J = new Uint8Array([255, 216, 255, 224, 0, 4, 1, 2, 255, 219, 7]), i = M.aiIsaret(J), yz = Buffer.from(i).toString("latin1"), n = i[10] * 256 + i[11];
    bak("yapay zekâ görselinde makineyle okunan işaret var, görüntü verisi değişmez", yz.includes("digitalsourcetype/trainedAlgorithmicMedia") && i[8] === 255 && i[9] === 225 && i[10 + n] === 255 && i[11 + n] === 219 && i[12 + n] === 7 && M.aiIsaret(new Uint8Array([1, 2])).length === 2);
  });
  bolum(1, async () => {   // yeni eklenen mağazanın kendi fotoğraf sunucusu siteden okunur; yalnız gerekince, saatte bir
    const os = require("os"), d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "eks-")), "manken.mjs"); fs.writeFileSync(d, fs.readFileSync(path.join(ROOT, "api/manken.js"), "utf8").replace(/^import .*$/gm, "").replace("extends DurableObject", ""));
    const M = await import(require("url").pathToFileURL(d)), R = "https://cdn.yenimoda.com.tr/1.jpg", al = u => M.mankenIstek({ cins: "kadin", urunler: [{ img: u, k: "elbise", rol: "tek", ad: "Elbise" }] }, [], 0, 1); let n = 0;
    const cek = l => async () => { n++; return Response.json(l); }, t = 1e12;
    await M.ekSunucu(["https://cdn.shopify.com/a.jpg", "bozuk"], cek([]), t); const a = n, once = typeof al(R); await M.ekSunucu([R], cek(["yenimoda.com.tr", "com", "x y.com", 5]), t); await M.ekSunucu(["https://baska.com/a.jpg"], cek([]), t + 60e3);
    bak("yeni mağazanın fotoğraf sunucusu siteden öğrenilir; tanınan sunucuda istek yok, saatte en çok bir", a === 0 && once === "string" && n === 1 && al(R).urunler.length === 1 && ["https://cdn.yenimoda.com.tr.kotu.com/1.jpg", "https://baska.com/a.jpg"].every(u => typeof al(u) === "string"), n);
    await M.ekSunucu(["https://baska.com/a.jpg"], async () => { throw 0; }, t + 4e6); bak("liste okunamazsa eldeki kalır", al(R).urunler.length === 1);
  });
for (const is of L) await is();
console.log(kaldi ? "SONUÇ: " + kaldi + " test başarısız" : "SONUÇ: hepsi geçti"); process.exit(kaldi ? 1 : 0);
