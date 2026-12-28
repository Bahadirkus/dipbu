/* Ürün yenilemeyi zamanında başlatma. Feed dosyaları TR 00:00 ve 12:00'den sonra ~23 dakikada üretilir (ölçüm: tools/feed/pencere.js);
   GitHub'ın kendi zamanlaması saatlerce gecikebildiği için iş akışını (feed.yml) Worker'ın zamanlanmış görevi başlatır. Ağır iş GitHub'da kalır.
     dakika 24: ilk deneme · sonraki uyanışlarda (37, 07, 24…): dönem tamamlanmadıysa ve süren iş yoksa yeniden, dönem başına en çok 3
   Aynı anda iki yenileme çalışmaz (feed.yml "products" sırası). GitHub zamanlaması yedektir; dönem okunduysa kendiliğinden durur.
   Gizli değişken GITHUB_ANAHTAR: yalnızca bu depoda "Actions: Read and write" yetkili anahtar. Yoksa hiçbir şey başlatılmaz.
   Durum Defter'in ayar tablosunda ("guncelleme"); yönetim sayfası gösterir. Anahtar hiçbir yere yazılmaz. */
const SAAT = 3600e3, DEPO = "Bahadirkus/dipbu", SUNUCU_DEPO = "Bahadirkus/dipbu", IS = "https://api.github.com/repos/" + DEPO + "/actions/workflows/feed.yml";
/* DEPO: site ve ürün işleri; SUNUCU_DEPO: bu kod (api.yml). İkisi ayrılınca yalnız bu satır, yayin-bak.js, magaza.js ve aşağıdaki "depo" değişir (tools/ayir/). */
/* Depodaki bir dosya (JSON). Depo gizliyken yalnız anahtarla okunur (GITHUB_ANAHTAR: "Contents: Read-only"). Anahtarın bu yetkisi yoksa depo herkese
   açıkken eskisi gibi kimliksiz okunur. Okunamazsa null. */
export async function depoOku(env, dal, yol, simdi = Date.now(), cek = fetch) {
  const depo = "Bahadirkus/dipbu", al = (u, headers) => cek(u, { headers, signal: AbortSignal.timeout(20e3) }).then(r => r.ok ? r.json() : null).catch(() => null), a = env && env.GITHUB_ANAHTAR && String(env.GITHUB_ANAHTAR).trim();
  const j = a ? await al("https://api.github.com/repos/" + depo + "/contents/" + yol + "?ref=" + dal, { authorization: "Bearer " + a, accept: "application/vnd.github.raw+json", "user-agent": "dipbu-api", "x-github-api-version": "2022-11-28" }) : null;
  return j || al("https://raw.githubusercontent.com/" + depo + "/" + dal + "/" + yol + "?t=" + simdi, { "user-agent": "dipbu-api" });
}
export const EN_COK = 3;
export const donem = t => Math.floor((t - 9 * SAAT) / (12 * SAAT)) * 12 * SAAT + 9 * SAAT;   // tools/feed/pencere.js ile AYNI
export async function guncellemeOku(D) { try { return JSON.parse(await D.ayarOku("guncelleme")) || {}; } catch (e) { return {}; } }
const baslik = env => ({ authorization: "Bearer " + String(env.GITHUB_ANAHTAR).trim(), accept: "application/vnd.github+json", "content-type": "application/json", "user-agent": "dipbu-api", "x-github-api-version": "2022-11-28" });
const bitisAn = r => Date.parse(String(r.headers.get("github-authentication-token-expiration") || "").replace(" UTC", "Z").replace(" ", "T")) || 0;
const RET = s => s === 401 || s === 403 || s === 404;
/* Anahtar günde bir, güncelleme saati dışında sınanır: var olmayan bir dalla başlatma istenir. GitHub yetkiyi önce denetler;
   yetkili anahtara 422 (dal yok) döner ve HİÇBİR iş başlamaz, yetkisize 401/403/404. Bozuk anahtar gece yarısı değil, önceden görülür. */
async function anahtarSina(env, D, simdi, cek) {
  if (!env.GITHUB_ANAHTAR) return null;
  const E = await guncellemeOku(D); if (E.sinav && !E.hata && simdi - E.sinav < 24 * SAAT) return null;
  try {
    const r = await cek(IS + "/dispatches", { method: "POST", headers: baslik(env), body: JSON.stringify({ ref: "anahtar-sinavi-boyle-dal-yok" }) });
    if (r.status !== 422 && !RET(r.status)) return null;   // GitHub arızası: sonraki uyanışta
    Object.assign(E, { sinav: simdi, hata: r.status === 422 ? "" : "anahtar geçersiz", bitis: bitisAn(r) || E.bitis || 0 });
    await D.ayarYaz("guncelleme", JSON.stringify(E)); return E;
  } catch (e) { return null; }
}
export async function guncellemeTik(env, D, simdi = Date.now(), cek = fetch) {
  const d = donem(simdi), gecen = simdi - d; if (!D) return null;
  if (gecen < 23.5 * 60e3 || gecen > 3 * SAAT) return anahtarSina(env, D, simdi, cek);
  const E = await guncellemeOku(D), S = E.donem === d ? E : { donem: d, n: 0, bitis: E.bitis || 0, sinav: E.sinav || 0 };
  if (S.tamam) return S;
  const yaz = async o => { Object.assign(S, o, { t: simdi }); await D.ayarYaz("guncelleme", JSON.stringify(S)); return S; };
  if (!env.GITHUB_ANAHTAR) return yaz({ hata: "anahtar yok" });
  const bas = baslik(env);
  try {
    const y = await depoOku(env, "main", "data/yenileme.json", simdi, cek);
    if (y && Date.parse(y.donem || "") >= d) return yaz({ tamam: simdi, hata: "" });
    if (S.n >= EN_COK) return S;
    if (S.n) {   // önceki deneme sürüyorsa beklenir
      const r = await cek(IS + "/runs?per_page=5", { headers: bas }), j = r.ok ? await r.json() : {};
      if ((j.workflow_runs || []).some(x => x.status !== "completed" && simdi - Date.parse(x.created_at) < SAAT)) return S;
    }
    const r = await cek(IS + "/dispatches", { method: "POST", headers: bas, body: JSON.stringify({ ref: "main", inputs: { kaynak: "sunucu", deneme: String(S.n + 1) } }) });
    const b = bitisAn(r);
    if (!r.ok) return yaz({ hata: RET(r.status) ? "anahtar geçersiz" : "GitHub HTTP " + r.status });
    return yaz({ n: S.n + 1, hata: "", bitis: b, ilk: S.ilk || simdi });
  } catch (e) { return yaz({ hata: "GitHub'a ulaşılamadı" }); }
}
/* Yönetim sayfasındaki "Otomatik işler": son çalışmaların durumu. Sayfa GitHub'a kendisi soramaz (depo gizli). → { "yayin.yml": { t, s, u } | null, … } */
export const ISLER = ["yayin.yml", "feed.yml", "beden.yml", "api.yml"];
export async function islerOku(env, cek = fetch) {
  if (!env.GITHUB_ANAHTAR) return {};
  return Object.fromEntries(await Promise.all(ISLER.map(async f => { const j = await cek("https://api.github.com/repos/" + (f === "api.yml" ? SUNUCU_DEPO : DEPO) + "/actions/workflows/" + f + "/runs?branch=main&per_page=1", { headers: baslik(env) }).then(r => r.ok ? r.json() : null).catch(() => null), r = j && (j.workflow_runs || [])[0];
    return [f, r ? { t: Date.parse(r.run_started_at || r.created_at), s: r.status === "completed" ? r.conclusion : "suruyor", u: r.html_url } : null]; })));
}
/* Gece sayfa okuması (beden.yml): GitHub zamanlaması 22 Aralık'ta 6 saat geç başladığı için bunu da Worker başlatır. TR 03:07'den 09:00'a kadar her
   uyanışta bakılır: o gün tam okuma bitmediyse ve süren okuma yoksa başlatılır, günde en çok 2 kez. Hızlı okuma ("(hızlı)") tam okuma sayılmaz.
   GitHub'ın 06:10 zamanlaması yedektir; tam okuma yapıldıysa kendiliğinden durur. Durum "gece" ayarında. */
const GECE = "https://api.github.com/repos/" + DEPO + "/actions/workflows/beden.yml";
export async function geceTik(env, D, simdi = Date.now(), cek = fetch) {
  const tr = new Date(simdi + 3 * SAAT), saat = tr.getUTCHours(), gun = tr.toISOString().slice(0, 10); if (!D || !env.GITHUB_ANAHTAR || saat < 3 || saat >= 9) return null;
  let S = {}; try { S = JSON.parse(await D.ayarOku("gece")) || {}; } catch (e) {} if (S.gun !== gun) S = { gun, n: 0 }; if (S.tamam) return S;
  const yaz = async o => { Object.assign(S, o, { t: simdi }); await D.ayarYaz("gece", JSON.stringify(S)); return S; }, bas = baslik(env);
  try {
    const r = await cek(GECE + "/runs?branch=main&per_page=20", { headers: bas }); if (!r.ok) return yaz({ hata: "GitHub HTTP " + r.status });
    const L = (await r.json()).workflow_runs || [], bugun = L.filter(x => Date.parse(x.created_at) >= Date.parse(gun + "T00:00:00Z") && !/\(hızlı/.test(x.display_title || ""));
    if (bugun.some(x => x.conclusion === "success")) return yaz({ tamam: simdi, hata: "" });
    if (L.some(x => x.status !== "completed" && simdi - Date.parse(x.created_at) < 6 * SAAT)) return S;
    if (S.n >= 2) return S;
    const y = await cek(GECE + "/dispatches", { method: "POST", headers: bas, body: JSON.stringify({ ref: "main" }) });
    return yaz(y.ok ? { n: S.n + 1, hata: "" } : { hata: "GitHub HTTP " + y.status });
  } catch (e) { return yaz({ hata: "GitHub'a ulaşılamadı" }); }
}

/* Gündüz "Sepette" okuması (beden.yml tazele=1): mağaza kampanyayı gün içinde değiştirebilir (23 Aralık 2026: Hatemoğlu montunun "Sepette %20"si 04:45
   okumasından sonra kalktı). TR 10:07 ve 17:07'den sonra birer kez; 12:24 yenilemesine karışmaz. 40 dakika (akşam iki saat) içinde başlatılamazsa o sefer atlanır. "gunduz" ayarı. */
export async function gunduzTik(env, D, simdi = Date.now(), cek = fetch) {
  const tr = new Date(simdi + 3 * SAAT), dk = tr.getUTCHours() * 60 + tr.getUTCMinutes(), b = [607, 1027].find(x => dk >= x && dk < x + (x === 607 ? 40 : 120)); if (!D || !env.GITHUB_ANAHTAR || !b) return null;
  const an = tr.toISOString().slice(0, 10) + "|" + b; let S = {}; try { S = JSON.parse(await D.ayarOku("gunduz")) || {}; } catch (e) {} if (S.an === an && !S.hata) return S;
  const yaz = async o => { S = Object.assign({ an, t: simdi }, o); await D.ayarYaz("gunduz", JSON.stringify(S)); return S; };
  try { const y = await cek(GECE + "/dispatches", { method: "POST", headers: baslik(env), body: JSON.stringify({ ref: "main", inputs: { tazele: "1" } }) }); return yaz({ hata: y.ok ? "" : "GitHub HTTP " + y.status }); } catch (e) { return yaz({ hata: "GitHub'a ulaşılamadı" }); }
}

/* Saatlik yoklama (beden.yml yokla=1): mağaza sepet fiyatını iki okuma arasında değiştirdiyse aynı gün düzelsin (24 Aralık 2026: Linens). TR 08:00-09:45, 13:10-16:45 ve
   18:20-22:50; gece yarısı ve 12:24 yenilemesine karışmaz. Süren ya da bekleyen okuma varsa başlatılmaz (yoksa sırada bekleyeni düşürürdü). Kullanıcıların açtığı ürünlerde
   sunucunun okuduğu tutarlar da gönderilir (yalnız ürün adresi ve tutar): önce onlara bakılır. "yokla" ayarı. */
export async function yoklaTik(env, D, simdi = Date.now(), cek = fetch) {
  const tr = new Date(simdi + 3 * SAAT), dk = tr.getUTCHours() * 60 + tr.getUTCMinutes(); if (!D || !env.GITHUB_ANAHTAR || ![[480, 585], [790, 1005], [1100, 1370]].some(x => dk >= x[0] && dk <= x[1])) return null;
  let S = {}; try { S = JSON.parse(await D.ayarOku("yokla")) || {}; } catch (e) {} if (simdi - (S.bas || 0) < 55 * 60e3) return S;
  const yaz = async o => { Object.assign(S, o, { t: simdi }); await D.ayarYaz("yokla", JSON.stringify(S)); return S; }, bas = baslik(env);
  try {
    const r = await cek(GECE + "/runs?branch=main&per_page=20", { headers: bas }); if (!r.ok) return yaz({ hata: "GitHub HTTP " + r.status });
    if (((await r.json()).workflow_runs || []).some(x => x.status !== "completed" && simdi - Date.parse(x.created_at) < 6 * SAAT)) return S;
    const canli = JSON.stringify(await D.anlikSon(Math.max(S.bas || 0, simdi - 3 * SAAT)));
    const y = await cek(GECE + "/dispatches", { method: "POST", headers: bas, body: JSON.stringify({ ref: "main", inputs: { yokla: "1", canli } }) });
    return yaz(y.ok ? { bas: simdi, hata: "" } : { hata: "GitHub HTTP " + y.status });
  } catch (e) { return yaz({ hata: "GitHub'a ulaşılamadı" }); }
}

/* Günün kombini paylaşımı (sosyal.yml is=paylas): video, saatinden önceki 85 dakika içinde en güncel kombin ve fiyatla hazırlanıp Buffer'a verilir. GitHub'ın kendi zamanlaması
   3-4 saat geciktiği için (23-26 Aralık 2026) işi Worker başlatır: yuva başına en çok 3 deneme, biri başarıyla bitince durur; paylaşımdan yarım saat kala bir kez daha başlatılıp kombinin değişmediğine bakılır. Saat geçtiğinde paylaşım açık ama son
   çalışma başarılı değilse bir kez haber verilir. Video hazır olunca da haber verilir (izleme ve durdurma: api/kombin-video.js). Paylaşım kapalıyken (SOSYAL_ACIK) aynı saatlerde yalnız üretilir. Saatler ve açık/kapalı tools/sosyal/ayar.js ile AYNI. "sosyal" ayarı. */
export const SOSYAL_ACIK = false;
export const SOSYAL_SAAT = { erkek: "18:30", kadin: "20:30" };
const SOSYAL = "https://api.github.com/repos/" + DEPO + "/actions/workflows/sosyal.yml";
export const sosyalBaslat = (env, cek = fetch) => cek(SOSYAL + "/dispatches", { method: "POST", headers: baslik(env), body: JSON.stringify({ ref: "main", inputs: { is: "paylas" } }) }).then(r => r.ok).catch(() => false);
// Günün videosu: yalnız bu deponun ana dalında üretilmiş en son dosya (başkasının pull request'inde aynı adla dosya olabilir)
export async function videoBul(env, gun, yuva, cek = fetch) {
  const r = await cek("https://api.github.com/repos/" + DEPO + "/actions/artifacts?per_page=30&name=kombin-" + gun + "-" + yuva, { headers: baslik(env) }); if (!r.ok) return null;
  const l = ((await r.json()).artifacts || []).filter(a => { const w = a.workflow_run || {}; return !a.expired && w.head_branch === "main" && w.head_repository_id === w.repository_id; }).map(a => ({ id: a.id, t: Date.parse(a.created_at) })).sort((a, b) => b.t - a.t); return l[0] || null;
}
// GitHub dosyayı zip içinde verir; içindeki tek video çıkarılır. Anahtar dosya deposuna gönderilmez.
export async function videoIndir(env, id, cek = fetch) {
  let r = await cek("https://api.github.com/repos/" + DEPO + "/actions/artifacts/" + id + "/zip", { headers: baslik(env), redirect: "manual" }); if (r.status >= 300 && r.status < 400) r = await cek(r.headers.get("location")); if (!r.ok) return null;
  const b = new Uint8Array(await r.arrayBuffer()), d = new DataView(b.buffer); let s = b.length - 22; while (s >= 0 && d.getUint32(s, true) !== 0x06054b50) s--; if (s < 0) return null;
  const m = d.getUint32(s + 16, true); if (d.getUint32(m, true) !== 0x02014b50) return null;
  const tur = d.getUint16(m + 10, true), boy = d.getUint32(m + 20, true), y = d.getUint32(m + 42, true), bas = y + 30 + d.getUint16(y + 26, true) + d.getUint16(y + 28, true), ic = b.subarray(bas, bas + boy);
  return tur === 0 ? ic : tur === 8 ? new Uint8Array(await new Response(new Blob([ic]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : null;
}
export async function sosyalTik(env, D, gonder, simdi = Date.now(), cek = fetch, acik = SOSYAL_ACIK) {
  const tr = new Date(simdi + 3 * SAAT), dk = tr.getUTCHours() * 60 + tr.getUTCMinutes(), gun = tr.toISOString().slice(0, 10); if (!D || !env.GITHUB_ANAHTAR) return null;
  const y = Object.entries(SOSYAL_SAAT).map(([ad, s]) => ({ ad, s, kalan: +s.slice(0, 2) * 60 + +s.slice(3) - dk })).find(y => y.kalan <= 85 && y.kalan >= -30); if (!y || (y.kalan < 15 && y.kalan > 0)) return null;
  const an = gun + "|" + y.ad; let S = {}; try { S = JSON.parse(await D.ayarOku("sosyal")) || {}; } catch (e) {} if (S.an !== an) S = { an, n: 0 };
  const son = y.kalan > 0 && y.kalan <= 30 && !S.son;   // paylaşımdan hemen önce bir kez daha bakılır: kombin ya da fiyat değiştiyse video yenilenir ya da geri çekilir
  if (S.bitti || (S.tamam && y.kalan > 0 && !son)) return S;
  const yaz = async o => { Object.assign(S, o, { t: simdi }); await D.ayarYaz("sosyal", JSON.stringify(S)); return S; }, bas = baslik(env);
  try {
    const r = await cek(SOSYAL + "/runs?branch=main&per_page=20", { headers: bas }); if (!r.ok) return yaz({ hata: "GitHub HTTP " + r.status });
    const acilis = simdi + (y.kalan - 86) * 60e3, L = ((await r.json()).workflow_runs || []).filter(x => Date.parse(x.created_at) >= acilis && x.event !== "pull_request" && !/deneme/.test(x.display_title || ""));
    if (L.some(x => x.status !== "completed")) return S;
    if (L.length && L[0].conclusion === "success" && y.kalan > 0 && !S.haber && await videoBul(env, gun, y.ad, cek)) { S.haber = 1;
      await gonder({ baslik: (y.ad === "kadin" ? "Kadın" : "Erkek") + " kombin videosu hazır", metin: "Yönetim sayfasında, Kombinler'de izleyebilirsin." + (acik ? " Saat " + y.s + "'da paylaşılacak." : ""), yol: "/" }).catch(() => {}); await yaz({}); }
    if (L.length && L[0].conclusion === "success" && !son) return yaz(y.kalan > 0 ? { tamam: simdi, hata: "" } : { tamam: simdi, bitti: 1, hata: "" });
    if (y.kalan <= 0) { if (acik) await gonder({ baslik: "Günün kombini paylaşılmadı", metin: (y.ad === "kadin" ? "Kadın" : "Erkek") + " kombininin videosu bugün Instagram ve TikTok'a tam çıkmadı ya da son kontrolü yapılamadı. Sebebi GitHub'daki \"Sosyal medya\" çalışmasında.", yol: "/" }); return yaz({ bitti: 1, hata: "paylaşılmadı" }); }
    if (S.n >= 3 && !son) return S;
    return yaz(await sosyalBaslat(env, cek) ? { n: S.n + 1, tamam: 0, son: son ? 1 : S.son || 0, hata: "" } : { hata: "GitHub işi başlatmadı" });
  } catch (e) { return yaz({ hata: "GitHub'a ulaşılamadı" }); }
}
/* Günün kombini değişecekse (görsel uymadı, yedek uydu ya da bugünün kombini yok) site yeniden yayınlanır (yayin.yml). Günde en çok 6, en az 40 dakika arayla; gece ve öğlen
   fiyat güncellemesine karışmaz (23:40-00:50, 11:45-12:55). O arada başka yayın çıktıysa sorun olmaz: yayın hep güncel duruma bakar. "gkYayin" ayarı. */
export async function gkYayinTik(env, D, simdi = Date.now(), cek = fetch) {
  const tr = new Date(simdi + 3 * SAAT), dk = tr.getUTCHours() * 60 + tr.getUTCMinutes(), gun = tr.toISOString().slice(0, 10); if (!D || !env.GITHUB_ANAHTAR || dk >= 1420 || dk < 50 || (dk >= 705 && dk < 775)) return null;
  let S = {}; try { S = JSON.parse(await D.ayarOku("gkYayin")) || {}; } catch (e) {} if (S.gun !== gun) S = { gun, n: 0, t: S.t || 0 }; if (S.n >= 6 || simdi - (S.t || 0) < 40 * 60e3) return S;
  Object.assign(S, { n: S.n + 1, t: simdi, hata: "" }); await D.ayarYaz("gkYayin", JSON.stringify(S));
  try { const r = await cek("https://api.github.com/repos/" + DEPO + "/actions/workflows/yayin.yml/dispatches", { method: "POST", headers: baslik(env), body: JSON.stringify({ ref: "main" }) }); if (!r.ok) S.hata = "GitHub HTTP " + r.status; } catch (e) { S.hata = "GitHub'a ulaşılamadı"; }
  if (S.hata) await D.ayarYaz("gkYayin", JSON.stringify(S)); return S;
}
