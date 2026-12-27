/* Ürün sayfasındaki "Kendinde gör" (24 Aralık 2026): ürün tek başına kişinin üstünde gösterilebilir mi, gösterilirse hangi parça.
   Döner: "ust" | "alt" | "tek" | "takim" | "ceket" | "dis" | "ayak" | "canta" ya da "" (düğme çıkmaz, sunucu reddeder).
   Yalnızca katalogdaki kategori, ürünün adı ve kimin için olduğu kullanılır; ürün başına elle iş yok, yeni ürüne kendiliğinden uygulanır.
   Çıkmaz: açık giysi (iç giyim, mayo, bikini, plaj, gecelik, bodysuit, transparan…), çocuk ürünü, kimin için olduğu bilinmeyen ürün,
   giyilmeyen ya da üstte görünmeyen ürün (ev, çorap, cüzdan, bağcık…), birden çok ürünün paketi. Belirsiz spor ürünü de çıkmaz.
   Aynı işlev assets/app.js'te de durur (metni birebir aynı olmalı; tools/yayin-testi.js denetler). g: ["kadin", "erkek", "cocuk"] alt kümesi */
export function giyilirRol(p, ad, g) {
  const R = { gomlek: "ust", tisort: "ust", bluz: "ust", triko: "ust", sweat: "ust", tesettur: "tek", pantolon: "alt", elbise: "tek", takim: "takim", altust: "takim", spor: "spor", ceket: "ceket", mont: "dis", ayakkabi: "ayak", bot: "ayak", canta: "canta" };
  let r = Object.prototype.hasOwnProperty.call(R, p) ? R[p] : ""; g = g || [];
  if (!r || g.includes("cocuk") || !(g.includes("kadin") || g.includes("erkek"))) return "";
  const t = " " + String(ad || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, " ") + " ", v = re => re.test(t);
  if (v(/ (cocuk|bebek|kiz cocuk|erkek cocuk|kids|hamile|maternity|lohusa|emzirme) | \d+ (yas|ay) /)) return "";
  if (r === "canta") return v(/ (cuzdan|cuzdani|kartlik|kartligi|wallet|kalem|kalemlik|beslenme|valiz|valizi|bavul|kabin boy|trolley|kilif|kilifi|okul|kedi|kopek|evcil|makyaj|kozmetik|organizer|matara|suluk|aski|askisi|anahtarlik|saklama|hurc|termos|sogutucu)(?! detay) /) ? "" : r;
  if (r === "ayak") return v(/ (bagcik|bagcigi|tabanlik|tabanligi|bakim|kremi|boya|boyasi|sprey|spreyi|cekecek|cekecegi|firca|fircasi|panduf|patik|patigi|ev botu|ev ayakkabisi|ev terligi|corap|corabi)(?! detay) /) ? "" : r;
  if (v(/ sekillendirici /) && !v(/ (tayt\w*|legging\w*|jean\w*|pantolon\w*|elbise\w*|etek|etegi) /)) return "";   // korse grubu iç giyim
  if (v(/ (mayo\w*|bikini\w*|tankini\w*|trikini\w*|hasema\w*|deniz(?! kabugu)|yuzme|yuzucu|swim\w*|plaj|beach\w*|pareo|sutyen\w*|bra|bralet\w*|bustiyer\w*|jartiyer\w*|kulot\w*|string|tanga|boxer|boyshort|babydoll|fantezi|jupon\w*|kombinezon\w*|body|bodysuit\w*|gecelik\w*|sabahlik\w*|pijama\w*|ic giyim|ic camasir\w*|ic etek|korse|corset|atlet|fanila) /) && !v(/ korse (detay|gorunum)\w* | atlet (elbise|detay\w*) /)) return "";
  if (v(/ \d+ (li|lu) (set|seti|paket) /) || (r === "alt" && v(/ (mikro|micro) /))) return "";
  if (v(/ (transparan|seffaf|file|fileli|sheer|see through) /)) return "";
  if (v(/ (corap|corabi|kemer|kemeri|kravat|kravati|papyon|eldiven|eldiveni|sapka|sapkasi|bere|beresi|atki|atkisi|sal|sali|yaka aksesuari|aksesuarlari|suluk|matara|havlu|havlusu|bileklik|bandi|mat|mati) $/)) return "";
  const set = v(/ (takimi?|iki parca|two piece|outfit set|sweat set|esofman takimi) /) && !v(/ (milli takim\w*|takim (elbise\w*|yele\w*|pantolon\w*|ceket\w*)|takim taraftar) /);
  if (r === "elbise" || r === "tek") return v(/ (etek|etegi|sort etek) /) && !v(/ elbise\w* | tulum\w* /) ? "alt" : set ? "takim" : r;
  if (r === "spor") return v(/ (forma|formasi|jersey) /) ? "ust" : set ? "takim" : v(/ (tayt\w*|legging\w*|sort|sortu|esofman alt(?! ust)|esofman alti|alti|jogger|pantolon\w*|pant|pants|etek|etegi) /) ? "alt" : v(/ (ustu|ust|tisort\w*|t shirt|tshirt|sweatshirt\w*|hoodie|ceket\w*|polo) /) ? "ust" : "";
  if (r === "ust" || r === "alt") return set ? "takim" : r;
  return r;
}

/* Ürünü Dipbu'nun yayındaki kataloğundan okur (data/katalog/<mağaza>-<kategori>[-2, -3…].js; bulunamazsa daha ucuzu başka mağazada olduğu için
   listelenmeyenler: gizli.js). Kategori, ad, fotoğraf ve kimin için olduğu buradan alınır; istemcinin söylediğine bakılmaz, böylece uygun
   olmayan bir ürün başka adla gönderilemez. Döner: { n, img, g, m } | null (listede yok) | undefined (katalog okunamadı) */
const KATALOG_KOK = "https://dipbu.app/data/katalog/", KIM = { k: "kadin", e: "erkek", c: "cocuk" };
export async function katalogUrun(s, p, u, cek = fetch) {
  if (!/^[a-z0-9]{2,30}$/.test(s) || !/^[a-z]{2,20}$/.test(p) || !/^https:\/\//.test(u) || u.length > 600) return null;
  const oku = async ad => {
    const r = await cek(KATALOG_KOK + ad + ".js", { cf: { cacheTtl: 300, cacheEverything: true } });
    if (r.status === 404) return null; if (!r.ok) throw new Error("katalog " + r.status);
    return r.text();
  };
  // Dosya JSON değil, build-catalog.js'in yazdığı betik: … = {ub:"…",ib:"…",ab:"…",at:"…",r:[satırlar]};
  const coz = t => { const i = t.indexOf("] = {ub:"), k = t.indexOf(",r:[", i); if (i < 0 || k < 0) throw new Error("katalog biçimi");
    const bas = ad => JSON.parse((t.slice(i, k).match(new RegExp("[{,]" + ad + ':("(?:[^"\\\\]|\\\\.)*")')) || [])[1]); return { ub: bas("ub"), ib: bas("ib"), r: JSON.parse(t.slice(k + 3, t.lastIndexOf("]") + 1)) }; };
  const bul = d => { const a = d && Array.isArray(d.r) && u.startsWith(d.ub) ? d.r.find(x => x[3] === u.slice(d.ub.length)) : null;
    return a ? { n: String(a[0] || ""), img: a[4] ? d.ib + a[4] : "", g: String(a[5] || "").split("").map(c => KIM[c]).filter(Boolean), m: a[7] || "" } : null; };
  try {
    for (let i = 1; i <= 9; i++) { const d = await oku(s + "-" + p + (i > 1 ? "-" + i : "")); if (!d) break; const x = bul(coz(d)); if (x) return x; }
    const z = await oku("gizli"); return z ? bul(JSON.parse(z.slice(z.indexOf("= {") + 2, z.lastIndexOf("}") + 1))[s + "|" + p]) : null;
  } catch (e) { return undefined; }
}
