"""Tur 8, son doğrulama (ince gövde tarifi): gerçek Worker kodu (gercek.mjs). A önceki ayar, B yeni ayar, K: B avatarıyla Kendinde gör."""
from ortak import *
SET={x["no"]:x["manken_istegi"]["urunler"] for x in json.load(open(K+"/../manken-testi/set.json"))["kombinler"] if x.get("manken_istegi")}
CANTA={"img":"https://img-phantomhotic.sm.mncdn.com/img/assets/base/originals/03CAH309150A370-1-251224055717385.jpg","ad":"Kadın Deri Siyah Kilit Detaylı Tote Çanta","k":"canta","rol":"canta"}
D="/tmp/gercek"; os.makedirs(D,exist_ok=True); P={a:Kisi(a) for a in KISI}; IS=[]
for i,(a,p) in enumerate(P.items()):
    y=[]
    for j,x in enumerate([olcekle(kirp(im,b,1.9),660,660) for im,b in p.f]+[p.genis()]): f=f"{D}/{a}_g{j}.jpg"; cv2.imwrite(f,x,[1,90]); y.append(f)
    kd=p.cins=="kadin"; IS.append(dict(ad=a,cins=p.cins,boy=168 if kd else 180,kilo=(80 if i==2 else 72) if kd else (100 if i==5 else 84),kareler=y,kombinler=[SET[1]+[CANTA],SET[2],SET[3]] if kd else [SET[4],SET[5],SET[6]]))
json.dump(IS,open(D+"/is.json","w")); r=subprocess.run(["node",K+"/gercek.mjs",D+"/is.json",D+"/o"],capture_output=True,text=True); print(r.stdout[-6000:],r.stderr[-800:])
L=[]; R={}
for x in IS:
    p=P[x["ad"]]; b=cv2.imread(f"{D}/o/{x['ad']}_B.jpg")
    for v in ("A","B","K0","K1","K2"):
        im=cv2.imread(f"{D}/o/{x['ad']}_{v}.jpg")
        if im is None: continue
        R[x["ad"],v]=im; o=dict(kisi=x["ad"],v=v[0],**p.olc(im)); yh,sap=yuzsayi(im); o["bol"]=sap>.1 or yh>.16; o["avatara"]=benzer(kod(im)[0],kod(b)[0]) if b is not None else 0; L.append(o)
        if v in "AB": f=bul(im)[1]; H,W=im.shape[:2]; o["bk"]=beklenen(p.cins,x["boy"],x["kilo"]); print(x["ad"],v,"yüz üst %.3f alt %.3f orta %.3f bel %+.0f%%"%(f[1]/H,f[3]/H,(f[0]+f[2])/2/W,100*(o["bel"]/o["bk"]-1)))
tablo(L)
for v in "ABK":
    q=[r for r in L if r["v"]==v]; print(v,"bölünmüş %d/%d avatara %.2f"%(sum(bool(r["bol"]) for r in q),len(q),np.mean([r["avatara"] or 0 for r in q])),{a:round(float(np.mean([r["on"] or 0 for r in q if r["kisi"]==a])),2) for a in P if any(r["kisi"]==a for r in q)})
Z=np.zeros((1024,768,3),np.uint8); g=lambda a,v:R.get((a,v),Z); fo=lambda a:cv2.resize(P[a].yuz(1.7)[0],(200,200)); V=["A","B","K0","K1","K2"]
goster("bas",np.vstack([np.hstack([fo(a)]+[bas(g(a,v)) for v in V]) for a in P])); goster("boy",np.vstack([serit([g(a,v) for v in V],420) for a in list(P)[:3]])); goster("boy2",np.vstack([serit([g(a,v) for v in V],420) for a in list(P)[3:]]))
