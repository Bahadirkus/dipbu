/* Canlıdaki Mankende gör / Kendinde gör sonuçlarının sayımı (Workers Logs, "olay":"manken"): hata türü ve fotoğrafın sunucusuna göre. Kişiye ait
   hiçbir şey okunmaz ve yazılmaz. GUN: kaç gün geriye */
const { CF_TOKEN, CF_HESAP } = process.env, son = Date.now(), say = {}, son_ = {}, kon = {}, bas = son - (+(process.env.GUN || 6)) * 864e5;
for (let t = bas; t < son; t += 6 * 36e5) {
  const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + CF_HESAP + "/workers/observability/telemetry/query", { method: "POST", headers: { Authorization: "Bearer " + CF_TOKEN, "content-type": "application/json" },
    body: JSON.stringify({ queryId: "manken", view: "events", limit: 100, timeframe: { from: t, to: Math.min(son, t + 6 * 36e5) }, parameters: { datasets: ["cloudflare-workers"], filters: [{ key: "olay", operation: "eq", type: "string", value: "manken" }] } }) });
  const j = await r.json().catch(() => null); if (!r.ok || !j || !j.result) { console.log("OKUNAMADI " + r.status + " " + JSON.stringify(j && j.errors).slice(0, 200)); break; }
  for (const e of ((j.result.events || {}).events || [])) { const x = e.source && typeof e.source === "object" ? e.source : {}; if (x.olay !== "manken" || x.ok === undefined) continue;
    const h = u => { try { return new URL(u).hostname; } catch (y) { return ""; } }, k = x.ok ? "ok" : "HATA " + String(x.hata || x.red || "").replace(/https?:\S+/g, "").slice(0, 90) + " · " + [...new Set(x.parca ? [h(String(x.parca).split(" ")[1])] : (x.urunler || []).map(h))].join(","); say[k] = (say[k] || 0) + 1; if (!x.ok) son_[k] = new Date(e.timestamp || t).toISOString().slice(0, 16) + " " + String(x.parca || "").slice(0, 160);
    const kn = Array.isArray(x.kontrol) ? x.kontrol : x.uymadi;   // çizim sonrası kontrol (api/kontrol.js): her denemenin sonucu
    if (x.ok) console.log("SURE " + new Date(e.timestamp || t).toISOString().slice(0, 16) + " " + (kn ? "kontrollü" : "kontrolsüz") + " parça " + x.parca + " deneme " + x.deneme + " nakil " + x.nakil + " " + (x.sn || 0).toFixed(1) + " sn");
    if (kn) { const n = kn.length + " deneme, " + (x.ok ? "gösterildi" : "gösterilmedi"); kon[n] = (kon[n] || 0) + 1; console.log("KONTROL " + new Date(e.timestamp || t).toISOString().slice(0, 16) + " " + n + " · " + kn.join(" | ") + " · " + Math.round(x.sn || 0) + " sn, kontrol " + x.kontrolSn); }
    if (!x.ok) console.log("OLAY " + new Date(e.timestamp || t).toISOString().slice(0, 16) + " " + String(x.hata || x.red || "").replace(/https?:\S+/g, "").slice(0, 40) + " · " + (x.urunler || []).join(" ")); } }
Object.entries(say).sort((a, b) => b[1] - a[1]).forEach(([k, n]) => console.log("GUNLUK " + n + " " + k + (son_[k] ? " · son " + son_[k] : "")));
console.log("KONTROL TOPLAM " + JSON.stringify(kon));
