/* Ürün maskeleri (24 Aralık 2026): mağaza fotoğrafında ürünü giyen kişinin öteki giysileri modele HİÇ gitmesin.

   Neden: bot fotoğrafındaki paçası kıvrık lacivert jean, seçilen siyah jean'in yerine çiziliyordu. İstemde "fotoğraftaki öteki giysiler
   kullanılmaz" yazması yetmiyor: model gördüğü pikseli çiziyor. Çözüm istemde değil fotoğrafta: ürünün dışındaki her yer beyaza boyanır.

   Maskeyi GitHub'da ürün güncellemesinden sonra tools/maske/uret.py çıkarır (yapay zeka modeli orada çalışır, ücreti yok), site yayınında
   data/maske/<ilk iki hane>.json altına konur. Anahtar: sha1(görsel adresi) ilk 20 hane (manken.js depoAdi ile aynı).
   Değer: "en,boy,x0,y0,x1,y1,gen,yuk,<rle>": fotoğrafın boyutu (yalnız en-boy oranı karşılaştırılır), ürünün kutusu (binde), maskenin
   ızgarası (gen x yuk, kutunun içi) ve satır satır dolu/boş uzunlukları (base64, bayt; ilk uzunluk "ürün değil"; 255 = devamı var).
   rle boşsa kutunun tamamı ürün sayılır. Maskesi olmayan fotoğraf (yalnız ürün çekilmiş ya da henüz okunmamış) olduğu gibi gider. */
const KOK = "https://dipbu.app/data/maske/";
const b64 = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
export const maskeAdi = async url => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(url)))].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 20);

export function maskeCoz(s) {
  const p = String(s || "").split(","); if (p.length !== 9) return null;
  const [en, boy, x0, y0, x1, y1, gen, yuk] = p.slice(0, 8).map(Number);
  if (![en, boy, x0, y0, x1, y1, gen, yuk].every(Number.isInteger) || en < 1 || boy < 1 || x0 < 0 || y0 < 0 || x1 > 1000 || y1 > 1000 || x1 - x0 < 20 || y1 - y0 < 20 || gen < 1 || yuk < 1 || gen > 256 || yuk > 256) return null;
  const g = new Uint8Array(gen * yuk);
  if (!p[8]) g.fill(255);
  else { let r; try { r = b64(p[8]); } catch (e) { return null; } let i = 0, d = 0; for (const n of r) { if (d) g.fill(255, i, i + n); i += n; if (n < 255) d ^= 1; } if (i !== g.length) return null; }
  return { oran: en / boy, x0: x0 / 1000, y0: y0 / 1000, x1: x1 / 1000, y1: y1 / 1000, gen, yuk, g };
}
/* Ürünlerin maskeleri (sırayla; yoksa null). Okunamazsa null: görsel yine üretilir, yalnız fotoğraf eskisi gibi gider. env.MASKE_OKU: ölçüm aracı */
export async function maskeler(env, urunler) {
  return Promise.all(urunler.map(async u => {
    if (!u.img) return null;
    try {
      if (env.MASKE_OKU) return maskeCoz(await env.MASKE_OKU(u.img));
      const a = await maskeAdi(u.img), r = await fetch(KOK + a.slice(0, 2) + ".json", { signal: AbortSignal.timeout(4000), cf: { cacheTtlByStatus: { "200-299": 3600, "400-599": 60 } } });
      if (!r.ok) { if (r.body) r.body.cancel(); return null; }
      return maskeCoz((await r.json())[a]);
    } catch (e) { return null; }
  }));
}
/* Fotoğrafın kesilecek yeri ve hücredeki yeri. b: fotoğrafın gerçek boyutu; hucre: { x, y, w, h }. Oran tutmuyorsa null (mağaza başka fotoğraf veriyor) */
export function yerlestir(m, b, hucre) {
  if (!m || !b || !(b.width > 0) || !(b.height > 0) || Math.abs(b.width / b.height / m.oran - 1) > 0.02) return null;
  const px = 0.02, L = Math.max(0, m.x0 - px), T = Math.max(0, m.y0 - px), R = Math.min(1, m.x1 + px), B = Math.min(1, m.y1 + px);
  const left = Math.floor(L * b.width), top = Math.floor(T * b.height), right = Math.max(0, b.width - Math.ceil(R * b.width)), bottom = Math.max(0, b.height - Math.ceil(B * b.height));
  const gw = b.width - left - right, gh = b.height - top - bottom, o = Math.min(hucre.w / gw, hucre.h / gh), w = Math.max(1, Math.round(gw * o)), h = Math.max(1, Math.round(gh * o));
  return { trim: { top, right, bottom, left }, w, h, x: hucre.x + ((hucre.w - w) >> 1), y: hucre.y + ((hucre.h - h) >> 1), b, m };
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
async function png(en, boy, alfa) {   // beyaz + saydamlık
  const ham = new Uint8Array(boy * (1 + en * 2)); for (let y = 0, i = 0, j = 0; y < boy; y++) { i++; for (let x = 0; x < en; x++) { ham[i++] = 255; ham[i++] = alfa[j++]; } }
  const z = new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const kutu = (ad, v) => { const o = new Uint8Array(12 + v.length), d = new DataView(o.buffer); d.setUint32(0, v.length); for (let i = 0; i < 4; i++) o[4 + i] = ad.charCodeAt(i); o.set(v, 8); let c = 0xffffffff; for (let i = 4; i < 8 + v.length; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8); d.setUint32(8 + v.length, (c ^ 0xffffffff) >>> 0); return o; };
  const ih = new Uint8Array(13), d = new DataView(ih.buffer); d.setUint32(0, en); d.setUint32(4, boy); ih[8] = 8; ih[9] = 4;
  const l = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), kutu("IHDR", ih), kutu("IDAT", z), kutu("IEND", new Uint8Array(0))], o = new Uint8Array(l.reduce((t, x) => t + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o;
}
/* Panonun üstüne çizilecek tek katman: ürünlerin dışı beyaz, ürünün üstü saydam; kenarlar yumuşak (ızgara ara değerlenir) */
export async function ortu(boyut, yerler) {
  const a = new Uint8Array(boyut * boyut).fill(255);
  for (const y of yerler) {
    if (!y) continue; if (y.tam) { for (let q = 0; q < y.h; q++) a.fill(0, (y.y + q) * boyut + y.x, (y.y + q) * boyut + y.x + y.w); continue; } const { m, b, trim } = y, gw = b.width - trim.left - trim.right, gh = b.height - trim.top - trim.bottom;
    const al = (i, j) => i < 0 || j < 0 || i >= m.gen || j >= m.yuk ? 0 : m.g[j * m.gen + i];
    for (let q = 0; q < y.h; q++) { const v = ((trim.top + (q + 0.5) / y.h * gh) / b.height - m.y0) / (m.y1 - m.y0) * m.yuk - 0.5, j = Math.floor(v), fv = v - j;
      for (let p = 0; p < y.w; p++) { const u = ((trim.left + (p + 0.5) / y.w * gw) / b.width - m.x0) / (m.x1 - m.x0) * m.gen - 0.5, i = Math.floor(u), fu = u - i;
        const s = (al(i, j) * (1 - fu) + al(i + 1, j) * fu) * (1 - fv) + (al(i, j + 1) * (1 - fu) + al(i + 1, j + 1) * fu) * fv;
        a[(y.y + q) * boyut + y.x + p] = 255 - Math.max(0, Math.min(255, Math.round((s - 64) * 2))); } }   // eşik biraz içeride: komşu giysinin kenarı kalmasın
  }
  return png(boyut, boyut, a);
}
