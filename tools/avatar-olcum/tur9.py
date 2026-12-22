"""Tur 9: ürüne sadakat (Mankende ve Kendinde gör; A önceki istem, B renk ve desen yazan istem) ve avatar benzerliği (uzun çıktı, ayrıntı cümlesi)."""
from ortak import *; from kendinde import urun,pad; from concurrent.futures import ThreadPoolExecutor
SAHTE=bool(os.environ.get("SAHTE")); SET=json.load(open(K+"/set-urun.json")); 
if os.environ.get("AZ"): SET=SET[:2]+SET[14:16]
def ist(L,eski=False): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True,env={**os.environ,**({"MANKEN":K+"/manken-eski.js"} if eski else {})}).stdout)
def pano(p,yuz=None):
    l=[urun(u) for u in p]+([yuz] if yuz is not None else [])
    if len(l)==1:
        im=l[0]
        if p[0]["rol"] in ("ust","dis","ceket") and im.shape[0]>=im.shape[1]*1.25: im=im[int(im.shape[0]*.2):]
        return pad(im,504,504)
    o=np.full((504,504,3),255,np.uint8); h=496 if len(l)==2 else 248
    for i,im in enumerate(l[:4]): y,x=4+(i//2)*h,4+(i%2)*248; o[y:y+h,x:x+248]=pad(im,248,h)
    return o
def yuzu(av): H,W=av.shape[:2]; y=int(H*.035); w=int(H*.135); x=(W-w)//2; return av[y:y+int(H*.18),x:x+w]
MN={c:(np.full((1024,768,3),200,np.uint8) if SAHTE else cv2.imdecode(np.frombuffer(requests.get(f"https://dipbu-api.dipbu-app.workers.dev/manken/taban/{c}/{t}.jpg",headers=UA,timeout=60).content,np.uint8),1)) for c,t in (("kadin",3),("erkek",2))}
kucuk=lambda im:cv2.resize(im,(378,504),interpolation=cv2.INTER_AREA)
# --- avatar
def orta(im,o=.763,n=504): k=int(im.shape[0]*o); a=(im.shape[0]-k)//2; return olcekle(im[a:a+k,a:a+k],min(n,k),min(n,k))
def girdi(p): y=[orta(olcekle(kirp(im,b,1.9),660,660)) for im,b in p.f]; return [y[0]]+[olcekle(x,378,378) for x in y[1:]]+[olcekle(kirp(*p.f[0],2.4,.75),378,504)]
P={a:Kisi(a) for a in KISI}; G_={a:girdi(p) for a,p in P.items()}; V={"Y":(0,864,1152),"uzun":(0,768,1344),"detay":(1,864,1152),"uzun+detay":(1,768,1344)}
AY=" It is recognisably this exact person, not an idealised model: keep the exact eye shape and eye spacing, eyebrows, nose shape, lips, jawline, hairline, beard length and density, wrinkles, moles and skin texture of image 1. No beautification, no retouching."
IA={}; 
for a,p in P.items():
    b=168 if p.cins=="kadin" else 180; IA[a]=ist([{"f":"avatarIstem","a":[p.cins,b,round(26*(b/100)**2),True]}])[0]
AI=[(a,v,t) for a in P for v in V for t in (91,92)]
def av(x):
    a,v,t=x; d,w,h=V[v]; s=IA[a]
    if d: s=s.replace(" Everything worn",AY+" Everything worn")
    return flux(S9,s,G_[a],w,h,t)[0]
R={}; L=[]
with ThreadPoolExecutor(8) as e: R=dict(zip(AI,e.map(av,AI)))
for (a,v,t),im in R.items():
    if im is not None: L.append(dict(kisi=a,v=v,**P[a].olc(im)))
print("AVATAR"); tablo(L)
for v in V: print("%-11s"%v,{a:round(float(np.mean([r["on"] or 0 for r in L if r["v"]==v and r["kisi"]==a])),2) for a in P},"en düşük %.2f"%min([r["on"] or 0 for r in L if r["v"]==v] or [0]))
print("maliyet $%.3f"%USD[0])
Z=np.zeros((1152,864,3),np.uint8); g=lambda *k:R.get(k) if R.get(k) is not None else Z; fo=lambda a:cv2.resize(P[a].yuz(1.7)[0],(240,240))
goster("avbas",np.vstack([np.hstack([fo(a)]+[bas(g(a,v,t),240) for v in V for t in (91,92)]) for a in P])); goster("avboy",np.vstack([serit([g(a,v,91) for v in V],330) for a in list(P)[:4]]))
# --- ürün sadakati
KS={}; 
for n,x in enumerate(SET):
    A,B=ist([{"f":"kombin","a":[x]}],True)[0],ist([{"f":"kombin","a":[x]}])[0]; l=[a for a in P if P[a].cins==x["cins"]]; KS[x["id"]]=(x,A,B,l[n%len(l)],1000+n)
IS=[]
for i,(x,A,B,a,t) in KS.items():
    f=g(a,"Y",91)
    try: pn=[pano(p) for p in A["P"]]; yy=A["yy"]; pk=[pano(p,yuzu(f) if yy and j==yy["i"] else None) for j,p in enumerate(A["P"])]
    except Exception as h: print("urun yok",i,str(h)[:90]); continue
    for ad,q in (("A",A),("B",B)): IS+=[(i,"M"+ad,q["yalin"],[kucuk(MN[x["cins"]])]+pn,t),(i,"K"+ad,q["yalin"]+" "+q["ek"].replace("{yer}",yy["yer"] if yy else ""),[kucuk(f)]+pk,t)]
with ThreadPoolExecutor(10) as e: O={x[:2]:im for x,im in zip(IS,e.map(lambda x:flux(S4,x[2],x[3],768,1024,x[4])[0],IS))}
_c=None
def ust(im):
    global _c
    if _c is None: _c=ort.InferenceSession(M+"/u2net_cloth_seg.onnx")
    x=cv2.resize(im,(768,768),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32)/255; m=_c.run(None,{_c.get_inputs()[0].name:((x-.5)/.5).transpose(2,0,1)[None]})[0][0].argmax(0).astype(np.uint8)
    m=cv2.resize(m,im.shape[1::-1],interpolation=cv2.INTER_NEAREST); q=np.isin(m,(1,3)) if (m==1).mean()<.01 else m==1; return q if q.mean()>.01 else None
def renk(im):
    q=ust(im)
    if q is None: return None
    z=cv2.cvtColor(im.astype(np.float32)/255,cv2.COLOR_BGR2LAB)[q]; return np.r_[np.median(z,0),z[:,0].std()]
F={}
if not SAHTE:
    for i,(x,*_) in KS.items():
        if any(u["rol"] in ("dis","ceket") for u in x["urunler"]): continue
        u=x["urunler"][0]
        try: r=renk(olcekle(urun(u),600,800))
        except Exception: r=None
        if r is None: continue
        for v in ("MA","MB","KA","KB"):
            s=renk(O[i,v]) if O.get((i,v)) is not None else None
            if s is not None: F[i,v]=(float(np.hypot((r[0]-s[0])*.6,np.linalg.norm(r[1:3]-s[1:3]))),float(s[3]-r[3]))
    for v in ("MA","MB","KA","KB"):
        q=[F[k] for k in F if k[1]==v]; print(v,"renk farkı ortanca %.1f ort %.1f >20: %d/%d desen farkı %.1f"%(np.median([a for a,_ in q]),np.mean([a for a,_ in q]),sum(a>20 for a,_ in q),len(q),np.mean([abs(b) for _,b in q])))
    for i in KS: print(i,KS[i][0]["urunler"][0]["ad"][:50],[(v,round(F[i,v][0])) for v in ("MA","MB","KA","KB") if (i,v) in F])
Z=np.zeros((1024,768,3),np.uint8); l=[i for i in KS if (i,"MA") in O]
def satir(i): return np.hstack([cv2.resize(pad(urun(u),240,330),(160,220)) for u in KS[i][0]["urunler"][:1]+[u for u in KS[i][0]["urunler"] if u["rol"] in ("dis","ceket")][:1]+([] if any(u["rol"] in ("dis","ceket") for u in KS[i][0]["urunler"]) else KS[i][0]["urunler"][1:2])]+[cv2.resize(O.get((i,v)) if O.get((i,v)) is not None else Z,(240,320),interpolation=cv2.INTER_AREA)[20:240] for v in ("MA","MB","KA","KB")])
for j in range(0,len(l),7): print("sayfa",j//7,l[j:j+7]); goster("urun%d"%(j//7),np.vstack([satir(i) for i in l[j:j+7]]),78)
print("maliyet $%.3f"%USD[0])
