#!/usr/bin/env node
/* Yayındaki siteyi tarayıcıda denetleyen testin betiği. Tarayıcı konsoluna yapıştırılır ya da
   mcp tarayıcı aracıyla çalıştırılır; sonuç {gecti, hatalar[]} döner.
   Burada tutulur ki her yayından sonra aynı denetim yapılsın. */
"use strict";
module.exports = `(async () => {
  const H = [], ok = (k, c, d) => { if (!c) H.push(k + (d ? ": " + d : "")); };
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  await bekle(2500);
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const kut = e => e ? e.getBoundingClientRect() : null;

  // 1) Liste çizildi mi, kartların genişliği var mı (bozuk kapanan etiket kartları sıfır genişliğe düşürür)
  const kart = $$(".pcard");
  ok("ürün kartı yok", kart.length > 0);
  ok("kart genişliği sıfır", !kart.length || kut(kart[0]).width > 100, kart.length ? Math.round(kut(kart[0]).width) + "px" : "");

  // 2) Filtre çubuğu tek satır olmalı; içine liste kaçarsa yüksekliği patlar
  const fb = $(".fbar");
  ok("filtre çubuğu yok", !!fb);
  ok("filtre çubuğu şişmiş", !fb || kut(fb).height < 120, fb ? Math.round(kut(fb).height) + "px" : "");

  // 3) Cinsiyet seçici görünür alanda mı (ekran dışına taşmamalı)
  const who = $(".fbar .chip-select.who");
  ok("cinsiyet seçici yok", !!who);
  ok("cinsiyet seçici ekran dışında", !who || kut(who).right <= innerWidth + 1, who ? Math.round(kut(who).right) + " > " + innerWidth : "");

  // 4) Arama kutusu kaydırınca da erişilebilir kalmalı
  const ar = () => $("#pq");
  ok("arama kutusu yok", !!ar());
  scrollTo(0, 1800); await bekle(400);
  ok("kaydırınca arama kayboluyor", !!ar() && kut(ar()).top >= -2 && kut(ar()).top < 160, ar() ? "top=" + Math.round(kut(ar()).top) : "");
  scrollTo(0, 0); await bekle(300);

  // 5) Alt menü: beş sekme ve biri işaretli
  const tb = $$("#tabbar [data-tab]");
  ok("alt menü eksik", tb.length === 5, tb.length + " sekme");
  ok("hiçbir sekme işaretli değil", tb.some(a => a.classList.contains("on")));

  // 6) Rozet yüzdenin üstüne binmemeli
  let cak = 0;
  $$(".pver").forEach(v => { const p = v.closest(".pimg, .dk-im"); const y = p && p.querySelector(".pct"); if (!y) return;
    const a = kut(v), b = kut(y); if (!(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom)) cak++; });
  ok("rozet indirim yüzdesinin üstünde", cak === 0, cak + " kart");

  // 7) Konsolda yakalanan betik hatası olmamalı
  ok("sayfa hata mesajı gösteriyor", !document.getElementById("app-fail"));
  return { gecti: H.length === 0, hatalar: H, kart: kart.length, surum: ($('script[src*="app.js"]') || {}).src.slice(-6) };
})()`;
