/* Sepet ölçümü: tek mağaza için simülatörde çalışacak betiği (base64) yazar. Kullanan: tools/sepet-olcum.sh
   Ürün, güncel katalogdan bedeni bilinen ilk üründür. Adres uydurma ve kimseye ait değildir (example.com, 500 000 00 00).
   KENDI_ADRES=1: uygulamada kayıtlı adres kullanılır (M&S ve Koton uydurma telefonu kabul etmiyor).
   ORTAK=1: mağazaya ortaklık bağlantısıyla girilir (takip denetimi; mağaza başına bir kez yeter, sahte tıklama üretmemek için).
   TAM=1: yalnızca sepeti doldurulan mağazada da ödeme adımları denenir (mağaza artık geçirtiyor mu denetimi).
   CESIT=1: canlı katalogdan (dipbu.app) iki ayrı kategoriden iki ürün; birinde ilk, ötekinde son beden. Seçim gün ve mağazaya göre değişir.
   Kullanım: node tools/sepet-olcum.js <mağaza> [ürün sayısı] */
const fs = require("fs"), path = require("path"), vm = require("vm");
global.window = {};
for (const f of ["campaigns", "products"]) vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "data", f + ".js"), "utf8"));
// ORTAK=iz: ortaklık bağlantısı açılmadan (sahte tıklama olmadan) mağazaya aynı takip parametreleriyle girilir; numara uydurmadır
const ortak = (u, aff) => process.env.ORTAK === "iz" ? u + "?utm_source=reklamaction&utm_medium=affiliate&utm_campaign=44037&transaction_id=dipbudeneme" + Date.now().toString(36) : process.env.ORTAK && aff ? aff : "";
const s = process.argv[2], n = Math.max(1, +process.argv[3] || 1);
/* Canlı katalogdan ürün: DEALS'te olmayan mağazalar da denensin, ürünler her gün değişsin. Uygulama kaydı ürünün dosyasından okur. */
async function cesit(istenen) {
  const al = async ad => { const r = await fetch("https://dipbu.app/data/katalog/" + ad + ".js"); if (!r.ok) throw new Error(ad + ": " + r.status); vm.runInThisContext(await r.text()); };
  await al("index");
  let t = parseInt(require("crypto").createHash("md5").update(s + (process.env.TOHUM || new Date().toISOString().slice(0, 10))).digest("hex").slice(0, 8), 16);
  const rast = k => { t = (t * 1103515245 + 12345) % 2147483648; return Math.floor(t / 2147483648 * k); };
  const say = window.KATINDEX.m[s] || {}, giyim = /^(tisort|gomlek|pantolon|ayakkabi|bot|mont|ceket|sweat|triko|elbise|bluz|pijama|spor|evyatak|evbanyo|evsofra|taki)$/;
  let ks = Object.keys(say).filter(k => giyim.test(k) && say[k] > 5); if (!ks.length) ks = Object.keys(say);
  // İstenen ürünün katalog kaydı: kaydı olmayan ürünü uygulama "Artık listede yok" sayar
  if (istenen) {
    const bul = [];
    for (const k of Object.keys(say)) {
      if (bul.length === istenen.length) break; window.KATALOG = {}; try { await al(s + "-" + k); } catch (e) { continue; }
      const D = window.KATALOG[s + "|" + k]; if (D) D.r.forEach(r => { const u = /^https?:/.test(r[3]) ? r[3] : D.ub + r[3], xs = istenen.filter(y => y.u === u); if (xs.length && !bul.some(y => y.u === u)) for (const x of xs) bul.push({ u, s, b: r[7] || "", n: r[0], now: r[1], old: r[2] || 0, p: k, g: [{ k: "kadin", e: "erkek", c: "cocuk" }[r[5]]].filter(Boolean), img: "", sz: r[6] || [], aff: ortak(u, r[8] && D.ab + r[8]), kat: 1, sec: x.sec }); });
    }
    const yok = istenen.filter(x => !bul.some(y => y.u === x.u)); if (yok.length) throw new Error("katalogda yok: " + yok.map(x => x.u).join(" "));
    return istenen.map(x => bul.find(y => y.u === x.u && y.sec === x.sec) || bul.find(y => y.u === x.u));
  }
  const cik = [], yer = v => /^(std|standart|tek ?(beden|ebat)|one ?size|osfa|-|0)?$/i.test(String(v).trim());
  for (let d = 0; cik.length < n && d < 12; d++) {
    const k = ks[rast(ks.length)]; if (ks.length > 1 && cik.some(x => x.p === k)) continue;
    window.KATALOG = {}; try { await al(s + "-" + k); } catch (e) { continue; }
    const D = window.KATALOG[s + "|" + k]; if (!D) continue;
    const bol = D.r.filter(r => (r[6] || []).filter(v => !yer(v)).length > 2), l = bol.length ? bol : D.r, r = l[rast(l.length)], u = /^https?:/.test(r[3]) ? r[3] : D.ub + r[3];
    if (cik.some(x => x.u === u)) continue;
    const b = r[6] || [], ger = b.filter(v => !yer(v));
    cik.push({ u, s, b: r[7] || "", n: r[0], now: r[1], old: r[2] || 0, p: k, g: [{ k: "kadin", e: "erkek", c: "cocuk" }[r[5]]].filter(Boolean), img: "", sz: b, aff: ortak(u, r[8] && D.ab + r[8]), kat: 1, sec: ger.length ? ger[cik.length % 2 ? ger.length - 1 : 0] : b[0] || "" });
  }
  return cik;
}
(async () => {
const l = (window.DEALS || []).filter(x => x.s === s), bedenli = l.filter(x => x.sz && x.sz.length > 1);
// DIPBU_URUN="adres|beden|ad" (birden çoksa satır satır) verilirse katalog yerine o ürün denenir
const elle = (process.env.DIPBU_URUN || "").split("\n").filter(Boolean).map(r => { const p = r.split("|"); return { u: p[0], sz: p[1] ? [p[1]] : [], sec: p[1] || "", n: p[2] || "" }; });
const cs = process.env.CESIT ? await cesit(elle.length ? elle : null) : [];
const sec = elle.length && !cs.length ? elle : cs.length ? cs : (bedenli.length ? bedenli : l).slice(0, n);
if (!sec.length) { console.error("ürün yok: " + s); process.exit(2); }
const sepet = sec.map(x => ({ u: x.u, sz: x.sec != null ? x.sec : (x.sz && x.sz[Math.floor(x.sz.length / 2)]) || "", n: x.n })), kopya = {};
cs.forEach(x => { const y = Object.assign({}, x); delete y.u; delete y.sec; kopya[x.u] = y; });
const adres = { id: "a1", ad: "Deneme", soyad: "Test", eposta: "deneme@example.com", tel: "5000000000", il: "İstanbul", ilce: "Kadıköy", mahalle: "Caferağa", adres: "Deneme Sokak No 1 Daire 1", pk: "34710", izin: 1 };
if (/^[01]$/.test(process.env.ONAY || "")) adres.onay = +process.env.ONAY;   // mağazanın zorunlu kutuları kullanıcı adına işaretlensin mi; boşsa izin yok (275'ten önceki paketlerde eski kayıt gibi)
// Siteden gelen sepet düzeltmesi (data/campaigns.js sonu): depodaki hâli denenir, uygulamanın siteden indirdiğinin yerine geçer
const kp = fs.readFileSync(path.join(__dirname, "..", "data", "campaigns.js"), "utf8"), yama = kp.slice(kp.indexOf("(function () {\n  const W = typeof window !== \"undefined\" ? window : globalThis, C ="));
const js = `(function(){window.TEK_INDIRIM=window.TEK_INDIRIM||{hatemoglu:1,tac:25};var K={"ir-cart":${JSON.stringify(sepet)},${cs.length ? `"ir-katsnap":${JSON.stringify(kopya)},` : ""}${process.env.KENDI_ADRES ? "" : `"ir-addr":${JSON.stringify({ s: 2, l: [adres], v: "a1", ep: [adres.eposta], on: process.env.ONAY === "1" ? 1 : 0 })},`}"ir-kayit":1,"ir-tam":${process.env.TAM ? 1 : 0},"ir-ortak":${process.env.ORTAK ? 1 : 0},"ir-onb":1};
if(!sessionStorage.getItem("olcum")){sessionStorage.setItem("olcum","1");for(var k in K)localStorage.setItem(k,JSON.stringify(K[k]));location.reload();return}
if(window.__olcum)return;window.__olcum=1;
${yama}
location.hash="#/sepet";var i=0,t=setInterval(function(){var b=document.querySelector('[data-cart-auto="${s}"]');if(b){clearInterval(t);setTimeout(function(){window.__once=(document.getElementById("app")||{}).innerText||"";(document.querySelector('[data-cart-auto="${s}"]')||b).click()${process.env.BOLUM === "cift" ? `;setTimeout(function(){var c=document.querySelector('[data-cart-auto="${s}"]');c&&c.click()},150)` : ""}},4000)}else if(++i>120)clearInterval(t);else if(i%16===0){location.hash="#/";setTimeout(function(){location.hash="#/sepet"},250)}},500)})();0`;
console.error(process.env.CESIT ? "URUN " + JSON.stringify(sec.map(x => ({ u: x.u, sz: x.sec != null ? x.sec : "", n: x.n, f: x.now }))) : sepet.map(x => x.sz + " " + x.u).join("\n"));
process.stdout.write(Buffer.from(js).toString("base64"));
})().catch(e => { console.error(e.message); process.exit(2); });
