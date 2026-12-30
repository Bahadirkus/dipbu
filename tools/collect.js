/* Dipbu ürün toplayıcı
   Mağazanın KENDİ sitesi açıkken tarayıcıda çalışır; mağazanın herkese açık ürün listesinden
   indirimli ürünleri, fiyatı, fotoğraf adresini ve STOKTA OLAN BEDENLERİ okur. Hiçbir şey tahmin edilmez:
   okunamayan alan boş bırakılır, kategorisi addan anlaşılmayan ürün alınmaz.
   Kullanım (mağaza sayfasında):
     await __dipbuCollect({ store:"mudo", type:"akinon", list:["/outlet-tum-urunler"] })
     await __dipbuCollect({ store:"kip",  type:"shopify", list:["/collections/indirim"] })
   Sonuç JSON metnidir; tools/build-products.js bunu data/products.js'e çevirir. */
(function () {
  "use strict";
  const MIN_PCT = 30;
  // Ad → kategori (data/campaigns.js içindeki PRODUCTS anahtarları). Sıra önemlidir.
  const CATS = [
    // Kozmetik yalnızca kozmetik mağazasında aranır (cfg.kozmetik): "krem", "pudra" giyimde renk adıdır
    ["kozmetik", /(ruj|maskara|rimel|parfüm|parfum|\bedt\b|\bedp\b|far\b|fondöten|oje|allık|kapatıcı|pudra|eyeliner|dudak|kalemi|highlighter|aydınlatıcı|şampuan|losyon|deodorant|krem|serum|tonik|makyaj|fırça|palet)/],
    /* Kesin kozmetik sözcükleri her mağazada aranır (giyim mağazasının feed'inde deodorant, losyon olabiliyor: Modanisa'da
       "48 Saat Etkili Roll-on Deodorant" takı, "Body Lotion" bluz sayılıyordu). Renk adı da olan sözcükler (ruj, krem, pudra) burada yok. */
    ["kozmetik2", /(deodorant|antiperspirant|anti-perspirant|roll-on|losyon|lotion|parfüm|parfum|\bedp\b|\bedt\b|eau de|body mist|vücut spreyi|vücut aydınlatıcı|vücut parlatıcı|vücut yağı|şampuan|saç kremi|bakım kremi|nemlendirici|maskara|rimel|fondöten|body butter|el kremi|vücut kremi|duş (jeli|kremi)|vücut yıkama|bukle bandı|yüz maske|(el|vücut|cilt) bakım(ı)?(?= (hediye )?set))/],
    ["taki", /\b(yüzü[kğ]|kolye|küpe|bilekli[kğ]|bilezik|pırlanta|charm(s|lar|ları)?(?![a-zçğıöşü])|kol saati|(?<!\d\s?)saat(?:i|ler|leri)?(?![a-zçğıöşü])|necklace|pendant|earring|bracelet|bangle|brooch|ring\b|cufflink|watch\b)/],
    ["corap", /(çora[pb]|\bsocks?\b)/],
    ["pijama", /(pijama|gecelik|sabahlık|sabahlik|robdöşambr|uyku tulum|ev terliği|panduf|bornoz)/],
    ["icgiyim", /(sütyen|sutyen|\bsports? bra\b|külot|mayo ?şort(u|ları)?|boxer( brief)? ?şort|boxer|bralet|slip\b(?![- ]?on)|bikini|tankini|yüzme takımı|mayo\b|mayokini|tanga(?![a-zçğıöşü])|\bhipster\b|\bbriefs?\b|atlet|fanila|korse|jartiyer|içli[kğ]|iç çamaşır|bustiyer|büstiyer|deniz şortu|deniz şort|(yüzme|yüzücü) şortu|(?<!(kayak|kar|yağmur|bebek) )kombinezon(?![a-zçğıöşü])|pareo)/],
    ["canta", /(çanta|valiz|portföy|clutch|\bbags?\b|backpack|tote\b|crossbody|cross ?body|xbody)/],
    ["aksesuar", /(kemer|şapka|bere\b|atkı|eldiven|kravat|papyon|fular|şal\b|eşar[pb]|cüzdan|\bwallet\b|kartlı[kğ]|gözlü[kğ]|şemsiye|kol düğme(?:si|leri)|havlu bileklik|(?<! ve .*)(?:saç|kafa|ter|kol|antrenman|kafa koruma) band[ıi](?![a-zçğıöşü])|(?<! ve .*)(?<![a-zçğıöşü])toka(?:sı|lar|ları)?$|anahtarlı[kğ]|bandana|boyunlu[kğ]|mendil|kasket|ushanka|balaklava|kulaklık|uyku maskesi|pantolon askı)/],
    /* Ayakkabı bakım ürünleri (boya, sprey, tabanlık, bağcık, kaşık, süs) giyim değildir: "bakim" diye tanınır ve
       hiçbir kategoriye girmez (catOf boş döner, haric() doğru döner). Adın EN SONUNDAKİ ürün sözcüğü yine kazanır:
       "Bağcık Detaylı Ayakkabı" ayakkabıdır, "Ortopedik Tabanlıklı Terlik" terliktir. */
    ["bakim", /(ayakkabı deodorant|ayakkabı spreyi|deri boyası|ayakkabı boyası|süet boyası|boyası$|(?<![a-zçğıöşü])(?<!(oda|ortam|kumaş) )sprey(i)?(?![a-zçğıöşü])|ayakkabı bakım|(?<!(vücut|el|cilt) )bakım seti|temizleme köpüğü|(?<![a-zçğıöşü])tabanlı[kğ](ı)?(?![a-zçğıöşü])|(?<![a-zçğıöşü])bağcı(k|ğı)(?![a-zçğıöşü])|ayakkabı kaşığı|(?<![a-zçğıöşü])çekece[kğ]|ayakkabı süsü|jibbitz|tabanex|süngeri|fırçası$|(?<![a-zçğıöşü])taban(?![a-zçğıöşü])|re-?fresh ball|(?<![a-zçğıöşü])odor(?![a-zçğıöşü])|^renksiz\s*\.?$)/],
    // \b Türkçe harflerde (ç, ş) çalışmaz: sözcük sınırı harf sınıfıyla aranır
    // Spor malzemesi giyim değildir: "Futbol Topu" bluz, "Masa Tenisi Raket Seti" bluz kovasına düşüyordu
    ["malzeme", /((futbol|basketbol|voleybol|tenis|hentbol|rugby|plaj|pilates|denge|sağlık) topu|top pompası|top seti|top ağı|raket|dambıl|kettlebell|ağırlık yeleği|bileklik ağırlığı|yoga mat|pilates (mat|band|minder)|direnç band|atlama ipi|ip atlama|kaleci eldiven|boks eldiven|kum torbası|antrenman hunisi|antrenman seti|file seti|masa tenisi|şnorkel|yüzme tahtası|(deniz|yüzücü|yüzme) gözlü[kğ]|(yüzme|yüzücü|antrenman|silikon|havuz)\s+bone|(?<![a-zçğıöşü])bone(si)?(?![a-zçğıöşü])|şnorkel seti|matara|suluk|dizlik|dirseklik|bilek ağırlığı|buğu giderici|antrenman çanağı|(spor|antrenman|mikrofiber) havlu(su)?(?! kumaş)(?![a-zçğıöşü]))/],
    // "Baby Boot", "Mid Rise Boot", "Boot Cut" pantolonun paça kesimidir, bot değil; "Baby Boots" bottur
    ["bot", /(?<![a-zçğıöşü])(bot|botu|botlar|botları|çizme|çizmesi|çizmeler|çizmeleri|postal|(?<!(baby|rise|rise universal) )boot(?![ -]?(cut|leg|fit)(?![a-zçğıöşü]))|boots)(?![a-zçğıöşü])/],
    ["ayakkabi", /((?<![a-zçğıöşü])sabo(?![a-zçğıöşü])|ayakkabı|ayakkbı|sneaker|loafer|terlik|sandalet|babet|topuklu|stiletto|espadril|krampon|makosen|mokasen|oxford|kalın topuk|\btopuk$|slip[- ]on)/],
    ["spor", /(eşofman|tayt|forma\b|antrenman|sporcu)/],
    ["takim", /(takım elbise|smokin|damatlık)/],
    ["mont", /((?<![a-zçğıöşü])mont(u|lar|ları)?(?![a-zçğıöşü])|kaban|parka|trençkot|trenckot|yağmurluk( tulum)?|palto|manto|pardösü|pardesü|puffer|anorak|rüzgarlı[kğ]|softshell|şişme yelek|kürk(?!l[üu])|\bcoat\b|peacoat|\bpuffa\b)/],
    ["ceket", /(ceket|blazer|yele[kğ](?!en)|overshirt|panço|pelerin|kimono|shacket|\bjacket\b|\bvest\b)/],
    ["elbise", /(elbise|(?<![a-zçğıöşü])ete[kğ](?!\s+u[cç])|tulum|jile|\bdress\b|\bskirt\b|jumpsuit)/],
    ["triko", /(kaza[kğ]|hırka|triko|süveter|\bsweater\b|\bcardigan\b|\bknit\b|\bjumper\b)/],
    ["sweat", /(sweatshirt|sweat\b|hoodie|polar)/],
    ["gomlek", /(gömle[kğ]|\bshirt\b)/],
    /* "top" Türkçede top demektir, bluz değil: sadece "crop top", "halter top" gibi kalıplarda alınır.
       "Jean Top", "Kot Üst" kot kumaştan üsttür, pantolon değil (Jeanslab, 29 Aralık 2026).
       "body" bodysuit'tir; "cross body"/"xbody" çantadır. "crop fit" bir kalıp adıdır, ürünün kendisi değil. */
    ["bluz", /(bluz|ete[kğ] uçlu üst(?![a-zçğıöşü])|crop(?!\s*fit)|(?<!cross )(?<!x)body(?!\s*(bag|çanta))\b|tunik|\bblouse\b|(crop|halter|askılı|kolsuz|straplez|kürk|bandana|slip)\s*top\b|korse(?![a-zçğıöşü]).* top$|(?<![a-zçğıöşü])(jean|denim|kot)\s*(top|üstü?)(?![a-zçğıöşü])|büstiyer|bustier|bodysuit)/],
    ["tisort", /(tişört|tişort|t-shirt|tshirt|polo yaka)/],
    ["pantolon", /(pantolon|jean|jeans|denim|şort|bermuda|kapri|chino|jogger|trousers|\bpants\b|\bshorts?\b|cargo)/]
  ];
  let KOZ = false;
  /* Giyim/aksesuar olmayan ürünler hiçbir kategoriye girmez (Dipbu'ya alınmaz). Mağazaların feed'inde ev tekstili
     (M&S çarşaf, yorgan kılıfı; GAP battaniye) ve evcil hayvan ürünleri (GAP "Pet" kazak) var; adlarında bir giyim
     sözcüğü geçince (havlu, pijama) yanlış kategoriye düşüyorlardı. */
  const HARIC = /(^|[\s(])(pet|evcil)(?! şişe)(\s|$)|köpek (ceket|kaza[kğ]|mont|yağmurlu[kğ]|tasma|kıyafet|yata[kğ]|elbise|tişört|sweatshirt|hırka)|kedi (tasma|yata[kğ])|çarşaf|nevresim|yorgan|yastık kılıfı|kırlent|battaniye(?! dikiş)|pike takımı|masa örtüsü|koltuk şalı|paspas|(yılbaşı|ağaç|ağacı) süsü|yılbaşı ağacı$|noel çorabı|plaj havlusu|panço havlu$|kar küresi|dekorasyon/;
  /* Mağazanın yazım hatası: uzun bir ürün sözcüğünden tek harf farklı yazılmış sözcük (eksik, fazla, yanlış ya da yer değiştirmiş harf) o
     ürün sayılır: "Panttolon", "Ayakkkabı", "Çanatsı". Yoksa addaki başka bir sözcük türü belirliyordu (GAP "Baby Boot Kadife Panttolon" bot
     oluyordu). Kısa sözcükler (kazak / kayak, çanta / manta) ve "-li" ekli sözcükler ("bilekli", "elbiseli": ürün değil, özellik) düzeltilmez. */
  const UZUN = "pantolon ayakkabı sweatshirt eşofman yağmurluk trençkot sandalet sneaker eldiven bileklik krampon süveter gömleği elbisesi çantası bermuda espadril".split(" ");
  const EKLI = /(lar|ler)?(s?[ıiuü])?$/, BENZER = /l[ıiuü]$/, duz = t => t.replace(/ı/g, "i"), YAZIM = new Map();
  const tekHarf = (a, b) => {   // a, b'den tek harf (ekle, çıkar, değiştir, yan yana iki harfi değiştir) farklı mı
    let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return (x.length <= 1 && y.length <= 1 && x !== y) || (x.length === 2 && y === x[1] + x[0]);
  };
  const sozcukDuzelt = w => {   // küçük harfli tek sözcük; eki korunur ("ayakabısı" → "ayakkabısı")
    if (YAZIM.has(w)) return YAZIM.get(w);
    const kok = w.replace(EKLI, ""), u = UZUN.map(duz), dene = [w, kok, kok.replace(/ğ$/, "k")].map(duz); let y = w;
    if (!BENZER.test(w) && !dene.some(x => u.includes(x) || u.includes(x.replace(/s$/, "")))) for (const [x, ek] of [[dene[0], ""], [dene[1], w.slice(kok.length)]]) {
      const k = u.findIndex(v => x[0] === v[0] && tekHarf(x, v)); if (k >= 0) { y = UZUN[k] + ek; break; }
    }
    YAZIM.set(w, y); return y;
  };
  const yazimDuzelt = n => n.replace(/[a-zçğıöşü]{6,}/g, sozcukDuzelt);
  /* Görünen ad da düzelir (run.js): "Kadife Panttolon" → "Kadife Pantolon"; yoksa ürün "pantolon" aramasında ve tür çipinde çıkmazdı. */
  const yazim = ad => String(ad || "").replace(/[A-Za-zÇĞİÖŞÜçğıöşü]{6,}/g, w => {
    const k = w.toLocaleLowerCase("tr"), y = sozcukDuzelt(k); if (y === k) return w;
    return w === w.toLocaleUpperCase("tr") ? y.toLocaleUpperCase("tr") : w[0] !== k[0] ? y[0].toLocaleUpperCase("tr") + y.slice(1) : y;
  });
  // Türkçe ürün adında ürünün ne olduğu en sonda yazar: "Ceket Yaka Elbise" elbisedir, "Triko Kaban" kabandır.
  // Bu yüzden adda en SONDA geçen ürün sözcüğünün kategorisi alınır; hiçbiri geçmiyorsa ürün alınmaz.
  const catOfHam = name => {
    // Türkçe küçültmede I → ı olur: büyük harfle yazılmış İngilizce adlarda ("T-SHIRT") sözcük bulunamasın diye
    // ı harfi i'ye çevrilmiş bir kopya üzerinde de aranır. İki kopyanın harf sayısı aynıdır, konumlar şaşmaz.
    // Tire türleri tek tireye çevrilir ("t‑shirt" U+2011 ile yazılınca tişört değil gömlek sayılıyordu); harf sayısı değişmez
    const n = yazimDuzelt(String(name || "").toLocaleLowerCase("tr").replace(/[\u2010-\u2015]/g, "-")), ni = n.replace(/ı/g, "i");
    if (HARIC.test(n) || HARIC.test(ni)) return null;   // giyim değil: ev tekstili, evcil hayvan ürünü
    let best = null, end = -1, len = 0, crop = false, giysi = null, gEnd = -1;
    for (const [k, re] of CATS) {
      if (k === "kozmetik" && !KOZ) continue;
      for (const metin of (ni === n ? [n] : [n, ni])) {
      const g = new RegExp(re.source, "g"); let m;
      while ((m = g.exec(metin))) {
        if (m.index === g.lastIndex) g.lastIndex++;
        const e = m.index + m[0].length;
        // "gömlek yaka", "ceket görünümlü", "kemer detaylı" ürünün kendisi değil, tarifidir
        // (ı'sı i'ye çevrilmiş kopyada da aynı sözcükler "detayli", "yakali" diye geçer: iki yazım birlikte aranır)
        if (/^[a-zçğıöşü]*\s+(yaka|yakal[ıi]|görünümlü|detayl[ıi]|desenli|baskılı|kesim|tokal[ıi])/.test(metin.slice(e))) continue;
        // "Kemerli", "Polarlı", "Şortlu" ürünün kendisi değil, ürünün özelliğidir ("Kaşe Kaban Kemerli" kabandır)
        if (/^l[ıiuü](?![a-zçğıöşü])/.test(metin.slice(e))) continue;
        // en sonda biten sözcük kazanır; aynı yerde bitiyorsa uzun olan ("sweatshirt", "tshirt"i; "takım elbise", "elbise"yi geçer)
        if (e > end || (e === end && m[0].length > len)) { end = e; len = m[0].length; best = k; crop = m[0] === "crop" && !/^\s*(top|bluz)/.test(metin.slice(e)); }
        if (e > gEnd && /^(mont|ceket|triko|tisort|gomlek|sweat|elbise)$/.test(k)) { gEnd = e; giysi = k; }
      }
      }
    }
    // "Crop" tek başına ürün değil kesimdir: adda bir giysi de yazıyorsa ürün odur ("Suni Kürk Mont Crop Uzun Kollu" monttur)
    return crop && giysi ? giysi : best;
  };
  const catOf = name => { const b = catOfHam(name); return b === "bakim" ? null : b === "kozmetik2" ? "kozmetik" : b; };
  const haric = name => { const n = String(name || "").toLocaleLowerCase("tr"); return HARIC.test(n) || HARIC.test(n.replace(/ı/g, "i")) || catOfHam(name) === "bakim"; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Cinsiyet anahtarı: c çocuk, k kadın, e erkek, u unisex ("" bilinmiyor)
  const gKey = t => { t = String(t || "").toLocaleLowerCase("tr"); return /(çocuk|cocuk|bebek|kız|kiz|genç|junior|kids|yenidoğan)/.test(t) ? "c" : /unisex/.test(t) ? "u" : /(kadın|kadin|bayan|women)/.test(t) ? "k" : /(erkek|\bmen\b)/.test(t) ? "e" : ""; };
  async function pool(items, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k], k); } catch (e) { items[k].err = String(e).slice(0, 80); } await sleep(60); } }));
  }
  // Kategori ve cinsiyet başına sınır: her kategoride yeterli ürün olsun, tek kategori listeyi doldurmasın
  function pick(rows, capCat, capStore) {
    rows.sort((a, b) => b.pct - a.pct || a.now - b.now);
    const key = r => r.p + "|" + (gKey(r.gr) || gKey(r.seg)), per = {}, out = [], taken = new Set();
    // Önce her cinsiyet + kategori birleşiminden birkaç ürün: az ürünlü birleşimler, çok ürünlülerin yüksek indirimleri arasında kaybolmasın
    const FIRST = Math.min(10, capCat);
    for (const r of rows) { const k = key(r); per[k] = per[k] || 0; if (per[k] >= FIRST || out.length >= capStore) continue; per[k]++; out.push(r); taken.add(r); }
    for (const r of rows) { if (out.length >= capStore) break; if (taken.has(r)) continue; const k = key(r); if (per[k] >= capCat) continue; per[k]++; out.push(r); }
    return out.sort((a, b) => b.pct - a.pct || a.now - b.now);
  }
  // Ağ hatasında iki kez daha dener (kısa beklemeyle)
  const J = async u => {
    let last;
    for (let k = 0; k < 3; k++) {
      try { const r = await fetch(u, { credentials: "omit", headers: { Accept: "application/json" } }); if (r.ok) return await r.json(); last = new Error("http " + r.status); if (r.status === 404) break; }
      catch (e) { last = e; }
      await sleep(900 * (k + 1));
    }
    throw last;
  };

  async function akinon(cfg, dbg) {
    const rows = [], seen = new Set();
    // Bir liste adresini indirime göre sıralı okur; satırları ekler, ilk sayfanın verisini döndürür
    async function readList(U, maxPages, seg) {
      let page = 1, pages = 1, first = null;
      while (page <= pages && page <= maxPages) {
        let j;
        try { j = await J(U + (U.includes("?") ? "&" : "?") + "format=json&page_size=100&sorter=discount&page=" + page); } catch (e) { dbg.push(U + " s" + page + ": " + e.message); break; }
        if (!first) first = j;
        pages = (j.pagination && j.pagination.num_pages) || 1;
        if (page === 1 && !seg) dbg.push(U + ": " + (j.pagination ? j.pagination.total_count : "?") + " ürün, " + pages + " sayfa");
        let low = 0;
        for (const p of j.products || []) {
          const now = +p.price, old = +p.retail_price;
          if (!(now > 0 && old > now)) { low++; continue; }
          const pct = Math.round((1 - now / old) * 100);
          if (pct < MIN_PCT) { low++; continue; }
          if (p.in_stock === false) continue;
          const key = p.base_code || p.sku || p.pk; if (seen.has(key)) continue; seen.add(key);   // aynı modelin renkleri tek satır
          const c = catOf(p.name); if (!c) { dbg.skip = (dbg.skip || 0) + 1; continue; }
          const A = p.attributes || {}, K = p.attributes_kwargs || {};
          const lab = k => (K[k] && K[k].label) || A[k] || "";
          const im = p.productimage_set && p.productimage_set[0] && p.productimage_set[0].image;
          rows.push({ n: String(p.name).trim(), now, old, pct, u: p.absolute_url, img: im || "", p: c, seg: seg || "",
            gr: String(lab("cinsiyet") || lab("erp_Cinsiyet") || lab("gender") || lab("integration_cinsiyet") || lab("integration_gender") || lab("filterable_gender") || lab("filterable_cinsiyet") || ""),
            br: String(lab("marka") || lab("brand") || lab("integration_marka") || lab("erp_Marka") || lab("filterable_brand") || "") });
        }
        if ((j.products || []).length && low >= (j.products || []).length) break;   // indirime göre sıralı: kalanlar %30'un altında
        page++; await sleep(250);
      }
      return first;
    }
    for (const L of [].concat(cfg.list)) {
      const first = await readList(L, cfg.maxPages || 10, "");
      if (!first || cfg.fill === false) continue;
      const sep = L.includes("?") ? "&" : "?", F = first.facets || [], ch = f => (f && f.data && f.data.choices) || [];
      // 1) Kadın / erkek / çocuk bölümleri ayrı ayrı okunur: en yüksek indirimler tek bir bölümden gelmesin
      const segs = ch(F.find(f => f.key === "category_ids")).filter(c => gKey(c.label) && gKey(c.label) !== "u");
      for (const c of segs) await readList(L + sep + "category_ids=" + encodeURIComponent(c.value), cfg.segPages || 5, c.label);
      // 2) Hâlâ az ürünü olan cinsiyet + kategori birleşimleri mağazanın ürün tipi süzgeciyle tek tek aranır
      const typeF = F.find(f => f.key !== "category_ids" && /alt_grup|product_base_type|urun_tip|product_type/i.test(f.key || "") && ch(f).length > 3);
      if (typeF && segs.length) {
        const cnt = {}; rows.forEach(r => { const k = (gKey(r.gr) || gKey(r.seg)) + "|" + r.p; cnt[k] = (cnt[k] || 0) + 1; });
        // En az ürünü olan birleşimden başlanır; toplam ek arama sayısı sınırlıdır
        const cand = [];
        for (const c of segs) for (const t of ch(typeF)) { const p = catOf(t.label); if (p && (cnt[gKey(c.label) + "|" + p] || 0) < (cfg.fillMin || 12)) cand.push({ c, t, k: gKey(c.label) + "|" + p }); }
        cand.sort((x, y) => (cnt[x.k] || 0) - (cnt[y.k] || 0));
        let tried = 0;
        for (const x of cand.slice(0, cfg.fillBudget || 60)) {
          if ((cnt[x.k] || 0) >= (cfg.fillMin || 12)) continue;
          tried++; const before = rows.length;
          await readList(L + sep + "category_ids=" + encodeURIComponent(x.c.value) + "&" + (typeF.search_key || "attributes_" + typeF.key) + "=" + encodeURIComponent(x.t.value), 1, x.c.label);
          cnt[x.k] = (cnt[x.k] || 0) + rows.length - before;
        }
        dbg.push("bölüm: " + segs.map(c => c.label).join("/") + "; az kalan birleşimler için " + tried + " ek arama");
      } else if (segs.length) dbg.push("bölüm: " + segs.map(c => c.label).join("/"));
    }
    const sel = pick(rows, cfg.capCat || 72, cfg.capStore || 900);
    await pool(sel, 4, async r => {
      const d = await J(r.u + (r.u.includes("?") ? "&" : "?") + "format=json");
      if (d.in_stock === false) { r.out = 1; return; }
      const pr = d.product || {};
      if (+pr.price > 0 && +pr.retail_price > 0) { r.now = +pr.price; r.old = +pr.retail_price; r.pct = Math.round((1 - r.now / r.old) * 100); }
      // Sepet fiyatı: mağaza ürün sayfasında "sepette şu fiyata gelir" diye kendi hesapladığı tutarı veriyorsa alınır.
      // Koşullu (alt limit, kod, çoklu alım) ya da tutarı hesaplanmamış teklifler alınmaz; tahmin yapılmaz.
      const bo = (pr.basket_offers || []).map(o => { const k = o.listing_kwargs || {}; return { l: String(o.label || "").trim(), t: +k.discounted_total_price, q: k.quantity, p: +k.price }; })
        .filter(o => o.l && o.q === 1 && o.t > 0 && o.t < r.now && Math.abs(o.p - r.now) < 0.01).sort((x, y) => x.t - y.t)[0];
      if (bo) { r.bp = Math.round(bo.t * 100) / 100; r.bl = bo.l.slice(0, 60); }
      const v = (d.variants || []).find(x => /beden|numara|size|boy$|ebat/i.test(x.attribute_key || ""));
      if (v && v.options && v.options.length) {
        const inS = o => o.product ? (o.product.in_stock !== false && !(typeof o.product.stock === "number" && o.product.stock <= 0)) : (o.in_stock !== undefined ? !!o.in_stock : o.is_selectable !== false);
        r.sza = v.options.map(o => String(o.label));
        r.sz = v.options.filter(o => o.is_selectable !== false && inS(o)).map(o => String(o.label));
        // Beden başına stok adedi: yalnızca mağaza sayıyı kendisi veriyorsa
        const stk = {}; v.options.forEach(o => { if (o.product && typeof o.product.stock === "number" && o.product.stock > 0 && r.sz.includes(String(o.label))) stk[String(o.label)] = Math.floor(o.product.stock); });
        if (Object.keys(stk).length) r.stk = stk;
      } else if (!(d.variants || []).length && typeof pr.stock === "number" && pr.stock > 0) r.stk = { "": Math.floor(pr.stock) };
      // Detay sayfası için: mağazanın ürün verisindeki fotoğraflar, açıklama, kumaş/materyal ve üretim yeri (alan yoksa hiçbiri yazılmaz)
      const ims = (pr.productimage_set || []).filter(i => i && i.image && (i.status === undefined || i.status === "active")).sort((x, y) => (x.order || 0) - (y.order || 0)).map(i => String(i.image));
      if (ims.length) r.ims = ims.slice(0, 6);
      const A = pr.attributes || {}, firstOf = keys => { for (const k of [].concat(keys || [])) { const t = A[k]; if (t != null && String(t).trim()) return String(t); } return ""; };
      const ds = firstOf(cfg.desc), fb = firstOf(cfg.fab), og = firstOf(cfg.made);
      if (ds) r.ds = ds.slice(0, 4000); if (fb) r.fb = fb.slice(0, 1500); if (og) r.og = og.slice(0, 40);
      r.d = 1;
    });
    return { total: rows.length, rows: sel.filter(r => !r.out && r.pct >= MIN_PCT) };
  }

  /* HTML listesi okuyucu: ürünlerini sayfanın kendi HTML'inde yayınlayan mağazalar için
     (Akinon/Shopify gibi bir ürün JSON'u yok). Kart bloklarından bağlantı ve iki fiyat,
     ad/görsel/cinsiyet ise sayfadaki schema.org ItemList verisinden okunur. Okunamayan alan boş kalır. */
  const TXT = async u => {
    let last;
    for (let k = 0; k < 3; k++) {
      try { const r = await fetch(u, { credentials: "omit", headers: { Accept: "text/html" } }); if (r.ok) return await r.text(); last = new Error("http " + r.status); if (r.status === 404) break; }
      catch (e) { last = e; }
      await sleep(600 * (k + 1));
    }
    throw last || new Error("okunamadı");
  };
  const money = s => {                       // "8.049,00 TL" → 8049 ; "₺ 17.790" → 17790
    const m = String(s || "").replace(/&nbsp;| /g, " ").match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/);
    if (!m) return 0;
    return +(m[1].replace(/\./g, "") + (m[2] ? "." + m[2] : ""));
  };
  const unent = s => String(s || "").replace(/&#(\d+);/g, (x, d) => String.fromCharCode(+d)).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
  // Sayfadaki schema.org ItemList: ürün adı, görseli, adresi ve varsa cinsiyeti
  function ldItems(h) {
    const out = {};
    const blocks = [...h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    for (const b of blocks) {
      let j; try { j = JSON.parse(b); } catch (e) { continue; }
      const list = j && j["@type"] === "ItemList" ? (j.itemListElement || []) : [];
      for (const it of list) {
        const p = it.item || it; if (!p || p["@type"] !== "Product") continue;
        const url = String(p.url || it.url || "");
        if (!url) continue;
        let path = url; try { path = new URL(url, location.origin).pathname; } catch (e) {}
        out[path] = { n: unent(p.name), img: String(Array.isArray(p.image) ? (p.image[0] || "") : (p.image || "")), g: unent(p.audience && p.audience.name ? p.audience.name : p.audience || ""), br: unent(p.brand && p.brand.name ? p.brand.name : p.brand || "") };
      }
    }
    return out;
  }
  async function htmlList(cfg, dbg) {
    const rows = [], seen = new Set();
    const reLink = new RegExp(cfg.reLink, "i"), reOld = new RegExp(cfg.reOld, "i"), reNew = new RegExp(cfg.reNew, "i");
    const reName = cfg.reName ? new RegExp(cfg.reName, "i") : null, reImg = cfg.reImg ? new RegExp(cfg.reImg, "i") : null;
    for (const L of [].concat(cfg.list)) {
      let total = 0;
      for (let page = 1; page <= (cfg.maxPages || 30); page++) {
        const u = page === 1 ? L : L + (L.includes("?") ? "&" : "?") + (cfg.pageParam || "p") + "=" + page;
        let h; try { h = await TXT(u); } catch (e) { dbg.push(L + " s" + page + ": " + e.message); break; }
        const ld = ldItems(h);
        const parts = h.split(cfg.card); parts.shift();
        if (!parts.length) { dbg.push(L + " s" + page + ": kart bulunamadı"); break; }
        let added = 0;
        const st = { bag: 0, fiyat: 0, oran: 0, ad: 0, kat: 0, gor: 0 };
        let ornek = "";
        for (const blk0 of parts) {
          const blk = blk0.slice(0, cfg.cardLen || 20000);
          const ml = blk.match(reLink); if (!ml) continue;
          st.bag++;
          let path = unent(ml[1]); try { path = new URL(path, location.origin).pathname; } catch (e) {}
          if (seen.has(path)) continue;
          const mo = blk.match(reOld), mn = blk.match(reNew);
          if (!mo || !mn) { if (!ornek) ornek = path + " fiyat yok"; continue; }
          st.fiyat++;
          const old = money(mo[1]), now = money(mn[1]);
          if (!(now > 0 && old > now)) { if (!ornek) ornek = path + " fiyat okunmadı: " + mo[1] + "/" + mn[1]; continue; }
          const pct = Math.round((1 - now / old) * 100); if (pct < MIN_PCT) continue;
          st.oran++;
          const info = ld[path] || {};
          const name = info.n || (reName && blk.match(reName) ? unent(blk.match(reName)[1]) : "");
          if (!name) { if (!ornek) ornek = path + " ad yok (ld " + Object.keys(ld).length + ")"; continue; }
          st.ad++;
          const c = catOf(name); if (!c) { if (!ornek) ornek = "kategori yok: " + name; continue; }
          st.kat++;
          const img = info.img || (reImg && blk.match(reImg) ? unent(blk.match(reImg)[1]) : "");
          if (!img) { if (!ornek) ornek = path + " görsel yok"; continue; }
          st.gor++;
          seen.add(path);
          rows.push({ n: name, now, old, pct, u: path, img, p: c, gr: gKey(info.g || cfg.gender || name), br: info.br || "", tags: "", d: 1 });
          added++; total++;
        }
        if (page === 1 || !added) dbg.push(L + " s" + page + ": kart " + parts.length + " · bağ " + st.bag + " · fiyat " + st.fiyat + " · oran " + st.oran + " · ad " + st.ad + " · kategori " + st.kat + " · görsel " + st.gor + " → " + added + (ornek ? " | " + ornek : ""));
        if (!added && page > 1) break;
        await sleep(400);
      }
      if (!total) dbg.push(L + ": indirimli ürün bulunamadı");
    }
    return { total: rows.length, rows: pick(rows, cfg.capCat || 44, cfg.capStore || 600) };
  }
  // Tarayıcıda okunan mağazalar: satırlar tools/scrape/dom.js ile toplanıp cfg.rows içinde verilir.
  // Burada yalnızca eleme yapılır: indirim oranı, addan anlaşılan kategori, görsel ve sınırlar.
  function domRows(cfg, dbg) {
    const rows = [], seen = new Set();
    const st = { ham: 0, oran: 0, kat: 0 };
    let ornek = "";
    for (const r of [].concat(cfg.rows || [])) {
      st.ham++;
      const path = String(r.u || "").split("#")[0];
      if (!path || seen.has(path)) continue;
      const now = +r.now, old = +r.old;
      if (!(now > 0 && old > now)) continue;
      const pct = Math.round((1 - now / old) * 100); if (pct < MIN_PCT) continue;
      st.oran++;
      const name = String(r.n || "").replace(/\s+/g, " ").trim(); if (!name) continue;
      const c = catOf(name); if (!c) { if (!ornek) ornek = "kategori yok: " + name; continue; }
      st.kat++;
      if (!r.img) continue;
      seen.add(path);
      rows.push({ n: name, now, old, pct, u: path, img: String(r.img), p: c, gr: String(r.g || ""), br: String(r.br || ""), tags: "", d: 1 });
    }
    dbg.push("tarayıcı: ham " + st.ham + " · oran " + st.oran + " · kategori " + st.kat + " → " + rows.length + (ornek ? " | " + ornek : ""));
    if (Array.isArray(cfg.domDbg)) cfg.domDbg.forEach(d => dbg.push(d));
    return { total: rows.length, rows: pick(rows, cfg.capCat || 44, cfg.capStore || 600) };
  }
  async function shopify(cfg, dbg) {
    const rows = [], seen = new Set();
    for (const L of [].concat(cfg.list)) {
      for (let page = 1; page <= (cfg.maxPages || 6); page++) {
        let j; try { j = await J(L.replace(/\/$/, "") + "/products.json?limit=250&page=" + page); } catch (e) { dbg.push(L + " s" + page + ": " + e.message); break; }
        const P = j.products || []; if (!P.length) break;
        if (page === 1) dbg.push(L + ": ilk sayfada " + P.length + " ürün");
        for (const p of P) {
          if (seen.has(p.id)) continue; seen.add(p.id);
          const av = (p.variants || []).filter(v => v.available); if (!av.length) continue;
          const v0 = av.slice().sort((a, b) => +a.price - +b.price)[0];
          const now = +v0.price, old = +v0.compare_at_price;
          if (!(now > 0 && old > now)) continue;
          const pct = Math.round((1 - now / old) * 100); if (pct < MIN_PCT) continue;
          const c = catOf(p.title); if (!c) { dbg.skip = (dbg.skip || 0) + 1; continue; }
          const oi = (p.options || []).findIndex(o => /beden|size|numara|boy/i.test(o.name || ""));
          const r = { n: String(p.title).trim(), now, old, pct, u: "/products/" + p.handle, img: (p.images && p.images[0] && p.images[0].src) || "", p: c, gr: "", br: String(p.vendor || ""), tags: (Array.isArray(p.tags) ? p.tags : String(p.tags || "").split(",")).join("|").slice(0, 200), d: 1 };
          if (oi >= 0) { const k = "option" + (oi + 1), uniq = a => [...new Set(a)];
            r.sza = uniq((p.variants || []).map(v => String(v[k]))); r.sz = uniq(av.map(v => String(v[k])));
            r.vid = {}; av.forEach(v => { if (!r.vid[String(v[k])]) r.vid[String(v[k])] = v.id; }); }   // beden → mağazadaki varyant numarası
          else r.vid = { "": v0.id };
          const ims = (p.images || []).map(i => i && i.src).filter(Boolean); if (ims.length) r.ims = ims.slice(0, 6);
          if (p.body_html) r.ds = String(p.body_html).slice(0, 4000);
          rows.push(r);
        }
        if (P.length < 250) break; await sleep(300);
      }
    }
    return { total: rows.length, rows: pick(rows, cfg.capCat || 90, cfg.capStore || 700) };
  }

  window.__dipbuCollect = async function (cfg) {
    const dbg = [], t0 = Date.now();
    KOZ = !!cfg.kozmetik;
    let res;
    try { res = cfg.type === "shopify" ? await shopify(cfg, dbg) : cfg.type === "html" ? await htmlList(cfg, dbg) : cfg.type === "dom" ? domRows(cfg, dbg) : await akinon(cfg, dbg); }
    catch (e) { return JSON.stringify({ store: cfg.store, error: String(e), dbg }); }
    // Mağazanın liste sayfasında kullandığı küçük görsel eki (ör. _size500x750_cropCenter): aynı ek ürün fotoğraflarına uygulanır
    const th = [...document.querySelectorAll("img")].map(i => (i.currentSrc || i.src || "").match(/products\/.*?(_size\d+(?:x\d+)?(?:_[A-Za-z]+\d*)*)\.(?:jpe?g|png|webp)/)).filter(Boolean).map(m => m[1]);
    res.rows.forEach(r => { if (!r.seg) delete r.seg; });
    const out = JSON.stringify({ store: cfg.store, type: cfg.type, origin: location.origin, at: new Date().toISOString(), lists: [].concat(cfg.list), thumb: th[0] || "",
      total: res.total, n: res.rows.length, noDetail: res.rows.filter(r => !r.d).length, skip: dbg.skip || 0, keys: dbg.keys || [], dbg: dbg.slice(0, 20), secs: Math.round((Date.now() - t0) / 1000), rows: res.rows });
    return cfg.pad ? out + " ".repeat(Math.max(0, cfg.pad - out.length)) : out;
  };
  // Ürün adından kategori (tools/feed/run.js de kullanır)
  window.__dipbuCat = (name, koz) => { KOZ = !!koz; return catOf(name); };
  window.__dipbuHaric = haric; window.__dipbuYazim = yazim;
})();
