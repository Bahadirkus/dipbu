"""Tur 11, gerçek Worker kodu (gercek.mjs): A önceki avatar ayarı, B uzun çıktı; K: B avatarıyla Kendinde gör, katlı kombinler. Ayrıca Mankende gör çift çanta kontrolü."""
from ortak import *; from concurrent.futures import ThreadPoolExecutor
SET=json.load(open(K+"/set-urun2.json")); D="/tmp/gercek"; os.makedirs(D,exist_ok=True); P={a:Kisi(a) for a in KISI}; IS=[]
KAT={"erkek":["e1","e3","e5","e6","e8","e10"],"kadin":["k0","k1","k7","k8"]}; N={"erkek":0,"kadin":0}
for tur in (1,2):
    for a,p in P.items():
        y=[]
        for j,x in enumerate([olcekle(kirp(im,b,1.9),660,660) for im,b in p.f]+[p.genis()]): f=f"{D}/{a}_g{j}.jpg"; cv2.imwrite(f,x,[1,90]); y.append(f)
        b=168 if p.cins=="kadin" else 180; n=N[p.cins]; N[p.cins]+=1; l=KAT[p.cins]; s=[l[(2*n+q)%len(l)] for q in (0,1)]
        IS.append(dict(ad=a+"-%d"%tur,kisi=a,cins=p.cins,boy=b,kilo=round(26*(b/100)**2),kareler=y,no=s,kombinler=[next(x["urunler"] for x in SET if x["id"]==i) for i in s]))
json.dump(IS,open(D+"/is.json","w")); r=subprocess.run(["node",K+"/gercek.mjs",D+"/is.json",D+"/o"],capture_output=True,text=True); print(r.stdout[-3000:],r.stderr[-600:])
L=[]; R={}
for x in IS:
    p=P[x["kisi"]]
    for v in ("A","B","K0","K1"):
        im=cv2.imread(f"{D}/o/{x['ad']}_{v}.jpg")
        if im is None: continue
        R[x["ad"],v]=im; o=dict(kisi=x["kisi"],v=v[0],**p.olc(im)); yh,sap=yuzsayi(im); o["bol"]=sap>.1 or yh>.16; L.append(o)
        if v in "AB": f=bul(im)[1]; H,W=im.shape[:2]; print(x["ad"],v,W,H,"yüz üst %.3f alt %.3f orta %.3f"%(f[1]/H,f[3]/H,(f[0]+f[2])/2/W))
tablo(L)
for v in "ABK":
    q=[r for r in L if r["v"]==v]
    if q: print(v,"bölünmüş %d/%d"%(sum(bool(r["bol"]) for r in q),len(q)),{a:round(float(np.mean([r["on"] or 0 for r in q if r["kisi"]==a])),2) for a in P if any(r["kisi"]==a for r in q)})
Z=np.zeros((1024,768,3),np.uint8); g=lambda a,v:R.get((a,v),Z); fo=lambda a:cv2.resize(P[a].yuz(1.7)[0],(220,220))
goster("bas",np.vstack([np.hstack([fo(a)]+[bas(g(a+"-%d"%t,v),220) for t in (1,2) for v in ("A","B","K0","K1")]) for a in P]))
from kendinde import urun,pad
def u2(i): return np.hstack([cv2.resize(pad(urun(u),300,400),(225,300)) for u in next(x for x in SET if x["id"]==i)["urunler"] if u["rol"] in ("ust","ceket","dis")][::1])
for j in range(0,len(IS),4): goster("boy%d"%(j//4),np.vstack([np.hstack([serit([g(x["ad"],"B")],300)]+[y for q in (0,1) for y in (u2(x["no"][q]),serit([g(x["ad"],"K%d"%q)],300))]) for x in IS[j:j+4]]))
# çift çanta: Mankende gör, yeni istem; 24 kombin × 3 tohum (önceki ölçüm 72'de 3)
env={**os.environ,"SET":"set-canta.json","TOHUM_EK":"0 100 200","EN_COK":"90"}; r=subprocess.run(["node","tools/manken-testi/olcum.mjs"],cwd=K+"/../..",capture_output=True,text=True,env=env); G={}
for s in r.stdout.split("\n"):
    if s.startswith("IMG "): _,i,b=s.split(" ",2); G[i]=G.get(i,"")+b
    elif s: print(s[:200])
T=[cv2.imdecode(np.frombuffer(base64.b64decode(b),np.uint8),1)[:,:390] for b in G.values()]; T=[cv2.resize(x,(195,260),interpolation=cv2.INTER_AREA) for x in T]
while len(T)%12: T.append(np.zeros((260,195,3),np.uint8))
for j in range(0,len(T),36): goster("canta%d"%(j//36),np.vstack([np.hstack(T[q:q+12]) for q in range(j,min(j+36,len(T)),12)]))
