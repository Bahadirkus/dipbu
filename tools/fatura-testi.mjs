/* Cloudflare faturası (api/fatura.js ve yonetim.html'deki bölüm): sahte cevapla, ağ yok.   node tools/fatura-testi.mjs */
import fs from "node:fs"; import { faturaCoz, faturaOku, tahminUsd, birAySonra } from "../api/fatura.js";
let kaldi = 0; const bak = (ad, ok, ay) => { if (!ok) kaldi++; console.log((ok ? "  geçti  " : "  KALDI  ") + ad + (ok ? "" : "  " + JSON.stringify(ay))); };
const T = Date.UTC(2026, 11, 31, 12), satir = (ad, c, g, ek) => Object.assign({ ServiceFamilyName: "Workers", ServiceName: ad, ContractedCost: c, BillingCurrency: "USD", BillingPeriodStart: "2026-12-15T00:00:00Z", ChargePeriodStart: `2026-12-${g}T00:00:00Z`, ChargePeriodEnd: `2026-12-${g + 1}T00:00:00Z` }, ek);
const CEVAP = { success: true, result: [satir("Workers AI", 0.4, 20), satir("Workers AI", 0.85, 21), satir("Images Transformations", 0.5, 21), satir("Workers Standard", 0, 21)] };
const depo = () => { const a = {}; return { a, ayarOku: async k => a[k], ayarYaz: async (k, v) => { a[k] = v; }, aiGunler: async g => ({ bas: 5, g, l: [{ gun: "2026-12-01", usd: 0.05 }, { gun: "2026-12-02", usd: 1.11 }] }) }; };
const env = { CF_FATURA_ANAHTAR: " gizli-deger ", CF_HESAP: "h1" };
{ const f = faturaCoz(CEVAP); bak("satırlar türe göre toplanır, dönem sonu bulunur", f.ai === 1.25 && f.gorsel === 0.5 && f.diger === 0 && f.toplam === 1.75 && f.kesim === Date.UTC(2027, 0, 15), f); }
bak("ay sonu: 31 Ocak'tan sonra 28 Şubat", birAySonra(Date.UTC(2027, 0, 31)) === Date.UTC(2027, 1, 28));
for (const [ad, j] of [["boş liste", { success: true, result: [] }], ["tutarsız satır", { success: true, result: [satir("Workers AI", undefined, 20)] }], ["dolar değil", { success: true, result: [satir("Workers AI", 1, 20, { BillingCurrency: "EUR" })] }], ["iki dönem", { success: true, result: [satir("Workers AI", 1, 20), satir("Workers AI", 1, 20, { BillingPeriodStart: "2026-11-15T00:00:00Z" })] }], ["başarısız", { success: false, result: null }]]) bak("geçersiz kayıt sayı üretmez: " + ad, faturaCoz(j) === null);
bak("tahmin: ücretsiz hak gün gün düşülür, artan güne geçmez", tahminUsd([{ usd: 0.05 }, { usd: 1.11 }]) === 1);
{ let n = 0; const f = await faturaOku({}, depo(), T, () => { n++; }); bak("anahtar yokken: tahmini, ağa çıkılmaz", f.tahmini && f.ai === 1 && !n && f.bas === Date.parse("2026-12-01T00:00:00+03:00"), f); }
{ const D = depo(), ist = []; let c = () => Response.json(CEVAP); const cek = async (u, o) => { ist.push([u, o.headers.authorization]); return c(); };
  const f = await faturaOku(env, D, T, cek); bak("anahtarla: gerçek kayıt", !f.tahmini && f.toplam === 1.75 && ist[0][0].endsWith("/accounts/h1/billable-usage") && ist[0][1] === "Bearer gizli-deger", [f, ist]);
  bak("anahtar cevaba ve kayda yazılmaz", !/gizli-deger/.test(JSON.stringify([f, D.a])));
  await faturaOku(env, D, T + 6e5, cek); bak("bir saat içinde yeniden sorulmaz", ist.length === 1);
  c = () => new Response("{}", { status: 403 }); const g = await faturaOku(env, D, T + 4e6, cek); bak("okunamazsa son değer tarihiyle kalır, neden yazar", g.toplam === 1.75 && g.at === T && /yetkisi/.test(g.hata), g);
  const h = await faturaOku(env, D, Date.UTC(2027, 0, 16), cek); bak("dönem bitince eski tutar gösterilmez", h.toplam === undefined && !!h.hata, h); }
{ const f = await faturaOku(env, depo(), T, async () => { throw new Error("gizli-deger"); }); bak("ağ hatası: sayı yok, hata iletisi sızmaz", f.toplam === undefined && f.hata === "bağlantı kurulamadı", f); }
{ // Sayfadaki yazı
  const s = fs.readFileSync(new URL("../yonetim.html", import.meta.url), "utf8"), i = s.indexOf("function faturaYaz()"), k = s.slice(i, s.indexOf("var SAYFA = {", i));
  const yaz = F => new Function("G", "usd", "tl", "esc", "kisaGun", "tarih", k + "; return faturaYaz();")({ fatura: F, ayar: { kur: 50 } }, n => "$" + n, n => n + " TL", x => x, t => "<" + t + ">", t => "<" + t + ">");
  const a = yaz(Object.assign({ tahmini: false, sabit: 5, hata: "" }, faturaCoz(CEVAP))), b = yaz({ tahmini: true, sabit: 5, bas: 1, ai: 1 }), c = yaz({ tahmini: false, sabit: 5, hata: "HTTP 500" });
  bak("sayfa: gerçek toplam sabit ücretle, tahmini yazmaz", a.includes("$6.75 · 337.5 TL") && !/tahmini/i.test(a), a); bak("sayfa: tahmin her tutarda belli", b.includes("$6 · 300 TL") && b.split("(tahmini)").length === 3, b);
  bak("sayfa: okunamayınca tutar yok", !/\$|TL/.test(c) && /okunamadı/.test(c), c); bak("sayfa: eski sunucuda bölüm çıkmaz", yaz(undefined) === ""); }
console.log(kaldi ? kaldi + " test kaldı" : "fatura: hepsi geçti"); process.exit(kaldi ? 1 : 0);
