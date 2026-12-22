#!/usr/bin/env node
/* Aynı gruptaki ayrı modeller ve ad-bağlantı denetimi (tools/feed/ayir.js). Örnekler 22 Aralık 2026 feed'lerinden. */
"use strict";
const { kod, kumele, adAdres } = require("./ayir.js");
let kaldi = 0; const t = (ad, a, b) => { const o = JSON.stringify(a) === JSON.stringify(b); if (!o) kaldi++; console.log((o ? "  geçti  " : "  KALDI  ") + ad + (o ? "" : " → " + JSON.stringify(a) + ", beklenen " + JSON.stringify(b))); };
const k = (...l) => kumele(l.map(x => ({ ad: x[0], im: x[1] })));
t("kod: saat, ayakkabı, noktalı kod", ["Casio Standart MTP-1374D-7AVDF Erkek Kol Saati", "Nike Air Monarch IV 415445-101", "Slazenger SL.09.2597.3.530 Kol Saati"].map(kod), ["mtp1374d7avdf", "415445101", "sl0925973530"]);
t("kod değil: ölçü, birim, kısa sayı", ["Masa Örtüsü - Sarı - 160x250 cm", "Matara 700ml", "502 Regular Taper", "Pike Takımı"].map(kod), ["", "", "", ""]);
t("kod: beden eki koda girmez, renk eki girer", ["Suluk N.101.0676.091.XL", "Skechers Escape Plan 51591 BBK"].map(kod), ["n1010676091", "51591bbk"]);
t("Konyalı Saat: aynı grupta üç saat ayrı", k(["Casio MTP-1374D-7AVDF", "a"], ["Casio MTP-1374D-1AVDF", "b"], ["Casio MTP-1374D-1A3VDF", "c"]), [0, 1, 2]);
t("kodları farklıysa fotoğraf aynı olsa da ayrı", k(["Swatch YVS539G Saat", "a"], ["Swatch YVS5391 Saat", "a"]), [0, 1]);
t("Sportive: kod aynı, ad farklı yazılmış → tek ürün", k(["Everyday Cush Crew Siyah 6lı Çorap SX7666-010", "a"], ["Everyday Cush Crw 6Pr SX7666-010", "b"]), [0, 0]);
t("Madame Coco: tek ve çift kişilik ayrı", k(["Avril Tek Kişilik Pike", "a"], ["Avril Çift Kişilik Pike", "b"]), [0, 1]);
t("M&S: ™ yazımı farklı satırlar tek ürün", k(["Flexifit™ Balensiz Sütyen", "a"], ["Flexifit:trade_mark: Balensiz Sütyen", "b"]), [0, 0]);
t("Koton: kız / erkek bebek yazımı, fotoğraf aynı → tek ürün", k(["Koton Kız Bebek Eşofman Altı", "a"], ["Koton Erkek Bebek Eşofman Altı", "a"]), [0, 0]);
t("Ayakkabı Dünyası: kısa kod (ES005) serinin adı, siyah ve krem ayrı", k(["ES005 Krem Çorap", "a"], ["ES005 Siyah Çorap", "b"]), [0, 1]);
const S = "https://www.x.com";
t("ad-adres: uyar", [["Dupont 028120 Çakmak", "/dupont-028120-cakmak"], ["Levi's 502 A2088-0000", "/urun/levis-502-le-a2088-e-0000"], ["Polaris Terlik 105637.SZ5PR", "/urun/polaris-105637sz-vizon-102042433"], ["Slazenger SL.09.2597.3.530", "/slazenger-sl0925973530-kol-saati"]].map(x => adAdres(x[0], S + x[1])), ["uyar", "uyar", "uyar", "uyar"]);
t("ad-adres: çelişir", [["Dupont 028120 Çakmak", "/dupont-028119-cakmak"], ["Tissot Dream T1584072203101", "/tissot-dream-t1584072203100-kol-saati"], ["SWR5723389 Kadın Kolye", "/kolye-p-swr5723298"]].map(x => adAdres(x[0], S + x[1])), ["celisir", "celisir", "celisir"]);
t("ad-adres: kodsuz, numaralı, adda kod yok", [["TAG Heuer Formula 1 WBY1165.FT8115", "/formula-1-solargraph-38mm"], ["Nike Krampon HQ2278-003", "/product/257182/"], ["Kadın Tişört", "/kadin-tisort-12345"]].map(x => adAdres(x[0], S + x[1])), ["kodsuz", "numara", ""]);
console.log(kaldi ? kaldi + " KALDI" : "hepsi geçti"); process.exit(kaldi ? 1 : 0);
