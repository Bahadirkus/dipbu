/* Ürün yenilemeyi zamanında başlatma. Feed dosyaları TR 00:00 ve 12:00'den sonra ~23 dakikada üretilir (ölçüm: tools/feed/pencere.js);
   GitHub'ın kendi zamanlaması saatlerce gecikebildiği için iş akışını (feed.yml) Worker'ın zamanlanmış görevi başlatır. Ağır iş GitHub'da kalır.
     dakika 24: ilk deneme · sonraki uyanışlarda (37, 07, 24…): dönem tamamlanmadıysa ve süren iş yoksa yeniden, dönem başına en çok 3
   Aynı anda iki yenileme çalışmaz (feed.yml "products" sırası). GitHub zamanlaması yedektir; dönem okunduysa kendiliğinden durur.
   Gizli değişken GITHUB_ANAHTAR: yalnızca bu depoda "Actions: Read and write" yetkili anahtar. Yoksa hiçbir şey başlatılmaz.
   Durum Defter'in ayar tablosunda ("guncelleme"); yönetim sayfası gösterir. Anahtar hiçbir yere yazılmaz. */
const SAAT = 3600e3, DEPO = "Bahadirkus/dipbu", IS = "https://api.github.com/repos/" + DEPO + "/actions/workflows/feed.yml";
export const EN_COK = 3;
export const donem = t => Math.floor((t - 9 * SAAT) / (12 * SAAT)) * 12 * SAAT + 9 * SAAT;   // tools/feed/pencere.js ile AYNI
export async function guncellemeOku(D) { try { return JSON.parse(await D.ayarOku("guncelleme")) || {}; } catch (e) { return {}; } }
export async function guncellemeTik(env, D, simdi = Date.now(), cek = fetch) {
  const d = donem(simdi), gecen = simdi - d; if (!D || gecen < 23.5 * 60e3 || gecen > 3 * SAAT) return null;
  const E = await guncellemeOku(D), S = E.donem === d ? E : { donem: d, n: 0, bitis: E.bitis || 0 };
  if (S.tamam) return S;
  const yaz = async o => { Object.assign(S, o, { t: simdi }); await D.ayarYaz("guncelleme", JSON.stringify(S)); return S; };
  if (!env.GITHUB_ANAHTAR) return yaz({ hata: "anahtar yok" });
  const bas = { authorization: "Bearer " + String(env.GITHUB_ANAHTAR).trim(), accept: "application/vnd.github+json", "user-agent": "dipbu-api", "x-github-api-version": "2022-11-28" };
  try {
    const y = await cek("https://raw.githubusercontent.com/" + DEPO + "/main/data/yenileme.json?t=" + simdi).then(r => r.ok ? r.json() : null).catch(() => null);
    if (y && Date.parse(y.donem || "") >= d) return yaz({ tamam: simdi, hata: "" });
    if (S.n >= EN_COK) return S;
    if (S.n) {   // önceki deneme sürüyorsa beklenir
      const r = await cek(IS + "/runs?per_page=5", { headers: bas }), j = r.ok ? await r.json() : {};
      if ((j.workflow_runs || []).some(x => x.status !== "completed" && simdi - Date.parse(x.created_at) < SAAT)) return S;
    }
    const r = await cek(IS + "/dispatches", { method: "POST", headers: Object.assign({ "content-type": "application/json" }, bas), body: JSON.stringify({ ref: "main", inputs: { kaynak: "sunucu", deneme: String(S.n + 1) } }) });
    const b = Date.parse(String(r.headers.get("github-authentication-token-expiration") || "").replace(" UTC", "Z").replace(" ", "T")) || 0;
    if (!r.ok) return yaz({ hata: r.status === 401 || r.status === 403 || r.status === 404 ? "anahtar geçersiz" : "GitHub HTTP " + r.status });
    return yaz({ n: S.n + 1, hata: "", bitis: b, ilk: S.ilk || simdi });
  } catch (e) { return yaz({ hata: "GitHub'a ulaşılamadı" }); }
}
