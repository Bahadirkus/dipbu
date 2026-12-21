#!/bin/bash
# Sepet ölçümü (iPhone simülatörü, Debug derlemesi kurulu ve simülatör açık olmalı). Sipariş verilmez: sürücü kart ekranında durur.
# Mağaza başına kayıt ve ekran görüntüsü yazar. Kullanım: tools/sepet-olcum.sh <çıktı klasörü> [ürün sayısı] [mağaza…]
cd "$(dirname "$0")/.." || exit 1
OUT="${1:?çıktı klasörü}"; N="${2:-1}"; shift 2 2>/dev/null || shift $#
S=("$@"); [ ${#S[@]} -eq 0 ] && S=(gap sportive ms madamecoco koton sporthink dagi jeanslab hotic puma columbia ayakkabidunyasi)
mkdir -p "$OUT"
for m in "${S[@]}"; do
  K=$(node tools/sepet-olcum.js "$m" "$N" 2>"$OUT/$m.urun.txt") || { echo "$m: ürün yok"; continue; }
  xcrun simctl terminate booted app.dipbu >/dev/null 2>&1
  SIMCTL_CHILD_DIPBU_OLCUM="$K" xcrun simctl launch --console-pty booted app.dipbu >"$OUT/$m.log" 2>&1 &
  P=$!
  for ((i = 0; i < 210; i++)); do sleep 1; grep -q "DIPBU-KAYIT .* BITTI" "$OUT/$m.log" && break; done
  sleep 3; xcrun simctl io booted screenshot "$OUT/$m.png" >/dev/null 2>&1
  xcrun simctl terminate booted app.dipbu >/dev/null 2>&1; kill $P 2>/dev/null; wait $P 2>/dev/null
  echo "$m: $(grep "DIPBU-KAYIT" "$OUT/$m.log" | tail -1 | cut -c1-200)"
done
