"""Gizli değişkenleri yeni depoya yazar (.github/workflows/anahtar-tasi.yml). Yalnız adları ve sonucu yazar, değer yazmaz."""
import base64, json, os, re, sys, urllib.request, urllib.error
from nacl import public
DEPO, A = os.environ["DEPO"], os.environ.get("TASIMA_ANAHTARI", "").strip()
API = os.environ.get("GITHUB_API", "https://api.github.com")
ADLAR = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "FEED_BASE", "FCM_SERVICE_ACCOUNT", "GOOGLE_SERVICES_ANDROID", "BUFFER_KEY"]
if not re.fullmatch(r"[\w.-]+/[\w.-]+", DEPO) or DEPO.lower() == os.environ.get("GITHUB_REPOSITORY", "").lower(): sys.exit("depo adı geçersiz")
if not A: sys.exit("TASIMA_ANAHTARI tanımlı değil")
eksik = [a for a in ADLAR if not os.environ.get(a)]
if eksik: sys.exit("bu depoda boş: " + ", ".join(eksik))
def istek(yol, yontem="GET", veri=None):
    r = urllib.request.Request(API + "/repos/" + DEPO + yol, method=yontem, data=json.dumps(veri).encode() if veri else None,
        headers={"authorization": "Bearer " + A, "accept": "application/vnd.github+json", "user-agent": "dipbu"})
    try:
        with urllib.request.urlopen(r, timeout=30) as c: return c.status, c.read()
    except urllib.error.HTTPError as e: sys.exit("GitHub " + str(e.code) + ": " + yol + " (anahtarın yetkisine bakılmalı)")
k = json.loads(istek("/actions/secrets/public-key")[1]); kutu = public.SealedBox(public.PublicKey(base64.b64decode(k["key"])))
for a in ADLAR:
    s, _ = istek("/actions/secrets/" + a, "PUT", {"encrypted_value": base64.b64encode(kutu.encrypt(os.environ[a].encode())).decode(), "key_id": k["key_id"]}); print(a, "yazıldı" if s in (201, 204) else s)
