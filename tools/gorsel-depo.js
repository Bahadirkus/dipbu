/* Ürün fotoğrafı deposu (v165): Hatemoğlu'nun sunucusu Cloudflare Worker'dan gelen ve Hatemoğlu'nun Cloudflare önbelleğinde
   olmayan görsel isteğini ara sıra 406 ile reddediyor. Bu yüzden Hatemoğlu görselleri ürün güncellemesi sırasında GitHub'da
   çekilir, panonun ihtiyacı kadar küçültülür (uzun kenar 640 px: 504 px pano + %20 baş kırpması = 630 px; Pillow) ve "urun-gorsel"
   dalında saklanır; site yayınında data/gorsel/<mağaza>/ altına konur. Worker önce buraya bakar (api/manken.js gorselAl).
     node tools/gorsel-depo.js olc <katalog> [adet]          20 farklı görseli iste, durum kodlarını yaz (hiçbir şey saklamaz)
     node tools/gorsel-depo.js esitle <katalog> <depo>       eksikleri çek, katalogdan çıkanları sil, sayı ve boyutu yaz
     node tools/gorsel-depo.js eksik <katalog> <depo>        depoda fotoğrafı olmayan ürünler: <depo>/eksik.js (yayında; o ürünlerde düğme çıkmaz)
   Dosya adı: sha1(görsel adresi) ilk 20 hane + ".jpg" (Worker aynı adı hesaplar). */
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto"), { execFileSync } = require("child_process");
/* Mağaza ve kategori listesi tek yerde, Worker'da (api/manken.js): DEPO_MAGAZA'daki mağazalar (görsel sunucusu → mağaza kimliği) ve
   KAT_ROL'deki kategoriler (Mankende gör'de kullanılabilenler). Worker'a mağaza ya da kategori eklenince günlük ürün güncellemesi
   onları kendiliğinden alır; burada ayrıca liste tutulmaz. Okunamazsa v165'teki liste kullanılır. */
const W = (() => { try { return fs.readFileSync(path.join(__dirname, "..", "api", "manken.js"), "utf8"); } catch (e) { return ""; } })();
const nesne = ad => { const m = W.match(new RegExp("const " + ad + " = \\{([^}]*)\\}")); return m ? m[1] : ""; };
const MAGAZALAR = [...new Set([...nesne("DEPO_MAGAZA").matchAll(/:\s*"([a-z0-9]+)"/g)].map(m => m[1]))], KAT_W = [...nesne("KAT_ROL").matchAll(/(\w+):/g)].map(m => m[1]);
if (!MAGAZALAR.length) MAGAZALAR.push("hatemoglu");
const UZUN = 640, KALITE = 85, BEKLE = 300, BASLA = Date.now();
// Süre bütçesi (BUTCE_SN, saniye): aşılınca yeni görsel çekilmez, çekilenler saklanır; kalanlar sonraki ürün güncellemesinde
// (günde 4) tamamlanır. Yeni mağaza ya da ilk doldurma uzun sürse de iş yarıda kesilip boşa gitmez.
const BUTCE = (+process.env.BUTCE_SN || 0) * 1000;
// Mankende gör'de kullanılabilen kategoriler; aksesuar ve takıda yalnızca mankene giden türler (atkı, kemer, şapka, saat, kolye, küpe)
const KAT = new Set(KAT_W.length ? KAT_W : ["gomlek", "tisort", "triko", "sweat", "pantolon", "mont", "ceket", "takim", "ayakkabi", "bot", "canta", "spor", "elbise", "bluz"]);
KAT.add("altust");   // ürün sayfasında Kendinde gör alt üst takımı da gösterir (api/giyilir.js)
const AKS = /\b(atk[ıi]|şal|sal|kemer|bere|şapka|sapka|kasket|saat|kolye|küpe|kupe)\b/i;
const BASLIK = { "user-agent": "DipbuBot/1.0 (+https://dipbu.app)", accept: "image/avif,image/webp,image/*,*/*;q=0.8", "accept-language": "tr-TR,tr;q=0.9,en;q=0.8" };
const ad = u => crypto.createHash("sha1").update(u).digest("hex").slice(0, 20) + ".jpg";
const bekle = ms => new Promise(r => setTimeout(r, ms));
function gorseller(katalog, MAGAZA) {
  const l = new Map();
  for (const f of fs.readdirSync(katalog).sort()) {
    const m = f.match(/^([a-z]+)-([a-z]+)(-\d+)?\.js$/); if (!m || m[1] !== MAGAZA) continue;
    const kat = m[2]; if (!KAT.has(kat) && kat !== "aksesuar" && kat !== "taki") continue;
    const c = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(katalog, f), "utf8"), c);
    const o = Object.values(c.window.KATALOG || {})[0]; if (!o) continue;
    ekle(kat, o);
  }
  // Listede görünmeyen (daha ucuzu başka mağazada) ürün de favoriden ya da bağlantıdan açılır; ana listedeki fotoğraf adresi katalogdakinden farklı olabilir
  const oku = (y, al) => { if (!fs.existsSync(y)) return; const c = { window: {} }; vm.runInNewContext(fs.readFileSync(y, "utf8"), c); al(c.window); };
  oku(path.join(katalog, "gizli.js"), w => { for (const [an, o] of Object.entries(w.KATGIZLI || {})) { const [s, kat] = an.split("|"); if (s === MAGAZA) ekle(kat, o); } });
  oku(path.join(katalog, "..", "products.js"), w => { for (const x of w.DEALS || []) if (x.s === MAGAZA && x.img && !(x.g || []).includes("cocuk") && katVar(x.p, x.n) && /^https:\/\//.test(x.img)) l.set(new URL(x.img).toString(), { kat: x.p, sayfa: x.u }); });
  return l;
  function katVar(kat, ad) { return KAT.has(kat) || ((kat === "aksesuar" || kat === "taki") && AKS.test(String(ad || ""))); }
  function ekle(kat, o) {
    for (const r of o.r) {
      if (r[5] === "c") continue;   // çocuk ürünü mankende ve avatarda gösterilmez
      if (!r[4] || !katVar(kat, r[0])) continue;
      const u = /^https?:/.test(r[4]) ? r[4] : o.ib + r[4], sayfa = /^https?:/.test(r[3]) ? r[3] : o.ub + r[3];
      if (/^https:\/\//.test(u)) l.set(new URL(u).toString(), { kat, sayfa });   // Worker'daki adresle aynı biçim (mankenIstek new URL)
    }
  }
}
async function iste(u, sorgu) {
  const t0 = Date.now(), c = new AbortController(), zt = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(u + (sorgu ? (u.includes("?") ? "&" : "?") + "dipbu_olcum=" + Date.now() : ""), { headers: Object.assign({ referer: new URL(u).origin + "/" }, BASLIK), signal: c.signal });
    const tip = r.headers.get("content-type") || "", b = r.ok && /^image\//.test(tip) ? Buffer.from(await r.arrayBuffer()) : null;
    if (!b && r.body) await r.body.cancel();
    return { durum: r.status, tip: tip.slice(0, 20), onbellek: r.headers.get("cf-cache-status") || "-", b, ms: Date.now() - t0 };
  } catch (e) { return { durum: e.name === "AbortError" ? "zaman aşımı" : "bağlantı hatası", ms: Date.now() - t0 }; } finally { clearTimeout(zt); }
}
// Küçültme Pillow ile (GitHub'ın Ubuntu imajında ImageMagick yok; iş akışı pip ile kurar): uzun kenar en çok 640, JPEG %85
const PY = "import sys\nfrom PIL import Image, ImageOps\ni = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB')\ni.thumbnail((" + UZUN + ", " + UZUN + "), Image.LANCZOS)\ni.save(sys.argv[2], 'JPEG', quality=" + KALITE + ", optimize=True)";
function kucult(b, hedef) {
  const gecici = hedef + ".ham"; fs.writeFileSync(gecici, b);
  try { execFileSync("python3", ["-c", PY, gecici, hedef]); } finally { fs.rmSync(gecici, { force: true }); }
}
(async () => {
  const [mod, katalog, depo] = process.argv.slice(2);
  if (mod === "olc") {
    const MAGAZA = process.env.MAGAZA || MAGAZALAR[0], l = gorseller(katalog || "data/katalog", MAGAZA), adresler = [...l.keys()];
    console.log(MAGAZA + ": Mankende gör'de kullanılabilen " + adresler.length + " görsel");
    // Kategorilere yayılmış, her çalıştırmada aynı 20 görsel (adres özetine göre sıralı); önce olduğu gibi, sonra Hatemoğlu'nun
    // önbelleğini atlayan sorguyla (asıl sunucu ölçülür)
    const adet = +(process.argv[5] || process.argv[4] || 20), kats = {}, sec = [];
    adresler.slice().sort((a, b) => ad(a) < ad(b) ? -1 : 1).forEach(u => { const k = l.get(u).kat; (kats[k] = kats[k] || []).push(u); });
    for (let i = 0; sec.length < adet && i < 50; i++) for (const k of Object.keys(kats).sort()) if (kats[k][i] && sec.length < adet) sec.push(kats[k][i]);
    const satir = ["| # | kategori | görsel | doğrudan | önbelleksiz (asıl sunucu) |", "|---|---|---|---|---|"]; let iyi = 0, iyiA = 0;
    for (const [i, u] of sec.entries()) {
      const a = await iste(u), b = await iste(u, true); if (a.durum === 200) iyi++; if (b.durum === 200) iyiA++;
      satir.push("| " + (i + 1) + " | " + l.get(u).kat + " | " + u.split("/").pop().slice(0, 60) + " | " + a.durum + " " + a.onbellek + " " + a.ms + " ms | " + b.durum + " " + b.onbellek + " " + b.ms + " ms |");
      await bekle(BEKLE);
    }
    satir.push("", "Doğrudan: " + iyi + "/" + sec.length + " · önbelleksiz (asıl sunucu): " + iyiA + "/" + sec.length);
    console.log(satir.join("\n")); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, satir.join("\n") + "\n");
    return;
  }
  if (mod === "eksik" && depo) {
    const l = MAGAZALAR.flatMap(m => [...gorseller(katalog, m).keys()].filter(u => !fs.existsSync(path.join(depo, m, ad(u))))).sort();
    fs.mkdirSync(depo, { recursive: true }); fs.writeFileSync(path.join(depo, "eksik.js"), "window.GORSEL_EKSIK = " + JSON.stringify(l) + ";\n");
    console.log("depoda fotoğrafı olmayan ürün: " + l.length); return;
  }
  if (mod !== "esitle" || !depo) { console.log("kullanım: olc <katalog> [adet] | esitle <katalog> <depo>"); process.exit(2); }
  fs.mkdirSync(depo, { recursive: true });
  for (const f of fs.readdirSync(depo)) if (!f.startsWith(".") && !MAGAZALAR.includes(f) && f !== require("./kucuk-foto.js").MAGAZA && fs.statSync(path.join(depo, f)).isDirectory()) fs.rmSync(path.join(depo, f), { recursive: true });   // listeden çıkan mağaza
  for (const MAGAZA of MAGAZALAR) await esitle(katalog || "data/katalog", depo, MAGAZA);
})().catch(e => { console.error(e); process.exit(1); });
async function esitle(katalog, depo, MAGAZA) {
  const l = gorseller(katalog, MAGAZA), adresler = [...l.keys()];
  console.log(MAGAZA + ": Mankende gör'de kullanılabilen " + adresler.length + " görsel");
  const klasor = path.join(depo, MAGAZA); fs.mkdirSync(klasor, { recursive: true });
  const ist = new Map(adresler.map(u => [ad(u), u])), var_ = new Set(fs.readdirSync(klasor).filter(f => f.endsWith(".jpg")));
  let silinen = 0; for (const f of var_) if (!ist.has(f)) { fs.rmSync(path.join(klasor, f)); silinen++; }   // katalogdan çıkan ürünün görseli silinir
  let cekilen = 0, hata = 0, kalan = 0, red = 0; const hatalar = {};
  for (const [f, u] of ist) {
    if (var_.has(f)) continue;
    if (red >= 10 || (BUTCE && Date.now() - BASLA > BUTCE)) { kalan++; continue; }   // art arda 10 ret: mağaza istemiyor, bu çalıştırmada bir daha istenmez
    const r = await iste(u); red = r.b ? 0 : [401, 403, 406, 429, 503].includes(r.durum) || r.durum === 200 ? red + 1 : red;   // 200 ama görsel değil: doğrulama sayfası
    if (r.b) { try { kucult(r.b, path.join(klasor, f)); cekilen++; } catch (e) { hata++; hatalar.kucultme = (hatalar.kucultme || 0) + 1; } }
    else { hata++; hatalar[r.durum] = (hatalar[r.durum] || 0) + 1; }
    await bekle(BEKLE);
  }
  const dosyalar = fs.readdirSync(klasor).filter(f => f.endsWith(".jpg")), bayt = dosyalar.reduce((s, f) => s + fs.statSync(path.join(klasor, f)).size, 0);
  const ozet = MAGAZA + ": depoda " + dosyalar.length + " görsel, " + (bayt / 1048576).toFixed(1) + " MB (ortalama " + Math.round(bayt / Math.max(1, dosyalar.length) / 1024) + " KB) · bu çalıştırmada çekilen " + cekilen + ", silinen " + silinen + ", alınamayan " + hata + (hata ? " " + JSON.stringify(hatalar) : "") + (red >= 10 ? " · MAĞAZA REDDEDİYOR, duruldu" : "") + (kalan ? " · süre doldu ya da duruldu, sonraki güncellemeye kalan " + kalan : "");
  console.log(ozet); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, ozet + "\n");
}
