# Fiyat hattının testleri (sahte feed, ağ yok). feed.yml her güncellemeden önce, testler.yml her pull request'te çalıştırır: 25 Aralık 2026'da bu testler
# yalnız güncellemede koştuğu için eskimiş bir beklenti birleşmeden sonra ortaya çıktı.
set -e
node tools/feed/uctan-uca-test.js
node tools/feed/secim-test.js
node tools/feed/toplu-test.js
node tools/feed/beden-test.js
node tools/feed/pencere-test.mjs
node tools/feed/td-test.js
node tools/feed/ayni-test.js
node tools/feed/sinif-test.js
node tools/feed/ayir-test.js
node tools/feed/dogrula-test.js
node tools/feed/sepette-test.js
node tools/feed/gecmis-bol-test.js
node tools/feed/supheli-test.js
node tools/feed/duz-fiyat-test.js
node tools/feed/foto-test.js
