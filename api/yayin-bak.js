/* Yayın durdu mu? Her uyanışta (saatte 2) ve kalan yayının kendi haberiyle (/yayin-bak, yayin.yml "durdu") bakılır. Haberde bilgi yoktur;
   durum her zaman GitHub'dan okunur. Durduysa test hesabının cihazlarına tek bildirim gider; aynı olay için ikinci kez gitmez.
     1) son yayın kaldı · 2) ana daldaki fiyatlar 40 dakikadır siteye çıkmadı · 3) dönem başladıktan 100 dakika sonra hâlâ okunmadı
     4) bir mağazanın gösterilen ürünleri birden en az üçte bir azaldı (tools/feed/pencere.js azalan) */
import { donem } from "./guncelleme.js";
const DK = 60e3, DEPO = "Bahadirkus/dipbu", API = "https://api.github.com/repos/" + DEPO + "/actions/";
const BITTI = "Canlıdaki site çalışıyor. Ayrıntı yönetim sayfasında.";
export async function yayinBak(env, D, gonder, haber = false, simdi = Date.now(), cek = fetch) {
  let E = {}; try { E = JSON.parse(await D.ayarOku("yayinBak")) || {}; } catch (e) {}
  if (haber && simdi - (E.bak || 0) < 20e3) return null;   // adres herkese açık: art arda çağrı GitHub'a istek üretmez
  E.bak = simdi; const yaz = () => D.ayarYaz("yayinBak", JSON.stringify(E)); await yaz();
  const bas = { accept: "application/vnd.github+json", "user-agent": "dipbu-api" }; if (env.GITHUB_ANAHTAR) bas.authorization = "Bearer " + String(env.GITHUB_ANAHTAR).trim();
  const al = (u, h) => cek(u, h ? { headers: h } : {}).then(r => r.ok ? r.json() : null).catch(() => null);
  const [ana, canli, j] = await Promise.all([al("https://raw.githubusercontent.com/" + DEPO + "/main/data/yenileme.json?t=" + simdi), al("https://dipbu.app/data/yenileme.json?t=" + simdi), al(API + "workflows/yayin.yml/runs?branch=main&per_page=5", bas)]);
  const isler = ((j && j.workflow_runs) || []).filter(r => r.conclusion !== "cancelled"), son = isler[0], surer = isler.some(r => r.status !== "completed");
  let ne = null;
  if (son && son.status === "completed" && son.conclusion !== "success") ne = ["is:" + son.id, "Site yayını durdu", "Son yayın testlerden geçmedi. " + BITTI];
  else if (haber && son && son.status !== "completed") {   // haberi veren iş henüz kapanmadı: kalan parçasına bakılır
    const p = await al(API + "runs/" + son.id + "/jobs?per_page=50", bas);
    if (((p && p.jobs) || []).some(x => x.conclusion === "failure")) ne = ["is:" + son.id, "Site yayını durdu", "Son yayın testlerden geçmedi. " + BITTI];
  }
  const a = Date.parse((ana && ana.at) || ""), c = Date.parse((canli && canli.at) || "");
  if (!ne && !surer && a && c && a > c && simdi - a > 40 * DK) ne = ["at:" + ana.at, "Yeni fiyatlar siteye çıkmadı", "Fiyatlar okundu ama yayınlanmadı. " + BITTI];
  const d = donem(simdi);
  if (!ne && ana && Date.parse(ana.donem || "") < d && simdi - d > 100 * DK) ne = ["donem:" + d, "Fiyatlar güncellenmedi", "Bu dönemin fiyatları henüz okunmadı. " + BITTI];
  if (!ne) for (const [m, z] of Object.entries((ana && ana.azalan) || {})) { const k = "az:" + m + ":" + z[2]; if ((E.gitti || []).includes(k)) continue;
    ne = [k, "Bir mağazanın ürünleri birden azaldı", m + ": " + z[0] + " üründen " + z[1] + " kaldı." + (z[3] ? " Ürün sayfaları okunamadığı için gizlendi; gece okuması yeniden dener." : " Ayrıntı yönetim sayfasında.")]; break; }
  if (!ne || (E.gitti || []).includes(ne[0])) return null;
  const r = await gonder({ baslik: ne[1], metin: ne[2], yol: "/" });
  E.gitti = [...(E.gitti || []), ne[0]].slice(-20); E.son = { t: simdi, baslik: ne[1], hata: (r && r.hata) || "" }; await yaz();   // cihaz yoksa da yinelenmez; yönetim sayfası zaten gösterir
  return ne;
}
