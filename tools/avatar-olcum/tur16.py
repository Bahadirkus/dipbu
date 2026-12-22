"""Tur 16, gerçek Worker kodu (gercek.mjs): çantalı duruş ve yüz nakli uçtan uca. Kendinde gör: yüzün avatara benzerliği, bütün görseller göz kontrolüne."""
import os; os.environ.setdefault("KISILER","k1,k2,e1,e3")
from ortak import *
S2={x["id"]:x["urunler"] for x in json.load(open(K+"/set-urun2.json"))+json.load(open(K+"/../manken-testi/set-canta.json"))}; ince=lambda i:[u for u in S2[i] if u["rol"] not in ("ceket","dis")]
KO={"k1":[ince("k0"),ince("k6"),S2["k1"],S2["c15"]],"k2":[S2["c16"],ince("k2"),S2["k5"],S2["c14"]],"e1":[S2["c19"],S2["e1"],S2["e5"],S2["c21"]],"e3":[S2["c23"],S2["e3"],S2["e8"],S2["c19"]]}
D="/tmp/gercek"; os.makedirs(D,exist_ok=True); IS=[]
for a in KISI:
    p=Kisi(a); y=[]
    for j,x in enumerate([olcekle(kirp(im,b,1.9),660,660) for im,b in p.f]+[p.genis()]): f=f"{D}/{a}_g{j}.jpg"; cv2.imwrite(f,x,[1,90]); y.append(f)
    b=168 if p.cins=="kadin" else 180; IS.append(dict(ad=a,cins=p.cins,boy=b,kilo=round(26*(b/100)**2),kareler=y,kombinler=KO[a]))
json.dump(IS,open(D+"/is.json","w")); r=subprocess.run(["node",K+"/gercek.mjs",D+"/is.json",D+"/o"],capture_output=True,text=True); print(r.stdout[-3000:],r.stderr[-600:])
Z=np.zeros((1024,768,3),np.uint8); T=[]; Y=[]
for x in IS:
    av=cv2.imread(f"{D}/o/{x['ad']}_B.jpg")
    if av is None: print("avatar yok",x["ad"]); continue
    e=kod(av)[0]; l=[cv2.imread(f"{D}/o/{x['ad']}_K{i}.jpg") for i in range(4)]; print(x["ad"],av.shape,[None if i is None else (i.shape[:2],round(benzer(e,kod(i)[0]) or 0,2)) for i in l])
    l=[cv2.resize(av,(768,1024),interpolation=cv2.INTER_AREA)]+[Z if i is None else i for i in l]; T.append(np.hstack([cv2.resize(i,(270,360),interpolation=cv2.INTER_AREA) for i in l])); Y.append(np.hstack([i[20:320,234:534] for i in l]))
goster("boy",np.vstack(T),85); goster("yuz",np.vstack(Y),88)
