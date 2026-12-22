set -e
git fetch -q --depth 1 origin fiyat-gecmisi && git show FETCH_HEAD:history.json > /tmp/history.json
git fetch -q --depth 1 origin beden-sayfa && git show FETCH_HEAD:beden.json > /tmp/beden.json
mkdir -p data/katalog /tmp/cikti
BEDEN_FILE=/tmp/beden.json HISTORY_FILE=/tmp/history.json DUSEN_FILE=/tmp/dusenler.json ZORLA=1 /usr/bin/time -v node tools/feed/run.js
node tools/validate.js | tail -5
cp -r data/katalog data/products.js data/detay tools/feed/last-run.json /tmp/dusenler.json /tmp/cikti/
