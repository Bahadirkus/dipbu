/* Türkiye'nin havası: İstanbul, Ankara ve İzmir'in önümüzdeki günlerde gün içi en yüksek sıcaklığı ve yağışı (Norveç Meteoroloji Enstitüsü, api.met.no; ücretsiz,
   ticari kullanıma açık, CC BY 4.0). Ortalaması ne kadar kalın giyinileceğini belirler (kur.js). Okunamazsa {} döner: yalnız mevsime bakılır. */
"use strict";
const SEHIR = [[41.01, 28.97], [39.93, 32.85], [38.42, 27.14]];
module.exports = async function hava() {
  const g = {};
  try {
    for (const [lat, lon] of SEHIR) {
      const r = await fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + lat + "&lon=" + lon, { headers: { "User-Agent": "DipbuBot/1.0 (+https://dipbu.app)" }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) return {}; const s = {};
      for (const t of (await r.json()).properties.timeseries) {
        const gun = new Date(Date.parse(t.time) + 3 * 3600e3).toISOString().slice(0, 10), d = t.data, o = s[gun] || (s[gun] = { ust: -99, yagis: 0 });
        o.ust = Math.max(o.ust, d.instant.details.air_temperature); const y = d.next_1_hours || d.next_6_hours; if (y) o.yagis += y.details.precipitation_amount || 0;
      }
      for (const k of Object.keys(s)) (g[k] = g[k] || []).push(s[k]);
    }
  } catch (e) { return {}; }
  return Object.fromEntries(Object.entries(g).filter(([, l]) => l.length === SEHIR.length).map(([k, l]) => [k, { ust: Math.round(l.reduce((t, x) => t + x.ust, 0) / l.length), yagis: Math.round(l.reduce((t, x) => t + x.yagis, 0) / l.length) }]));
};
