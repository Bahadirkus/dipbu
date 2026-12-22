"""Tur 10: kat kat giyimde içteki parça (Mankende ve Kendinde gör) ve uzun avatar. A önceki, C katman cümlesi, D içteki üst kendi panosunda + cümle, E D + üründe yazan renk."""
from ortak import *; from kendinde import urun,pad; from concurrent.futures import ThreadPoolExecutor
SAHTE=bool(os.environ.get("SAHTE")); SET=json.load(open(K+"/set-urun2.json")); 
if os.environ.get("AZ"): SET=SET[:2]+SET[15:17]
def ist(L,ay=None): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True,env={**os.environ,"AYAR":json.dumps(ay or {})}).stdout)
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
P={a:Kisi(a) for a in KISI}; G_={a:girdi(p) for a,p in P.items()}; V={"Y":(0,864,1152),"uzun":(0,768,1344),"uzun-yansiz":(2,768,1344)}
AY=" It is recognisably this exact person, not an idealised model: keep the exact eye shape and eye spacing, eyebrows, nose shape, lips, jawline, hairline, beard length and density, wrinkles, moles and skin texture of image 1. No beautification, no retouching."
IA={}; 
for a,p in P.items():
    b=168 if p.cins=="kadin" else 180; IA[a]=ist([{"f":"avatarIstem","a":[p.cins,b,round(26*(b/100)**2),True]}])[0]
AI=[(a,v,t) for a in P for v in V for t in (93,94)]
def av(x):
    a,v,t=x; d,w,h=V[v]; s=IA[a]
    G=G_[a]
    if d==2: G=[G[0],G[3]]; s=s.replace(" Images 2 and 3 show the same head from the sides.","").replace("Image 4 shows","Image 2 shows")
    return flux(S9,s,G,w,h,t)[0]
R={}; L=[]
with ThreadPoolExecutor(8) as e: R=dict(zip(AI,e.map(av,AI)))
for (a,v,t),im in R.items():
    if im is not None: L.append(dict(kisi=a,v=v,**P[a].olc(im)))
print("AVATAR"); tablo(L)
for v in V: print("%-11s"%v,{a:round(float(np.mean([r["on"] or 0 for r in L if r["v"]==v and r["kisi"]==a])),2) for a in P},"en düşük %.2f"%min([r["on"] or 0 for r in L if r["v"]==v] or [0]))
print("maliyet $%.3f"%USD[0])
Z=np.zeros((1152,864,3),np.uint8); g=lambda *k:R.get(k) if R.get(k) is not None else Z; fo=lambda a:cv2.resize(P[a].yuz(1.7)[0],(240,240))
goster("avbas",np.vstack([np.hstack([fo(a)]+[bas(g(a,v,t),240) for v in V for t in (93,94)]) for a in P])); goster("avboy",np.vstack([serit([g(a,v,93) for v in V],330) for a in list(P)[:4]]))
# --- katlı giyim
def genislet(im): return im if im.shape[1]*4>=im.shape[0]*3-4 else np.hstack([im[:,:120][:,::-1],im,im[:,-120:][:,::-1]])
VR={"A":dict(duzen=0,kat=0,renk=0),"C":dict(duzen=0,kat=1,renk=0),"D":dict(duzen=1,kat=1,renk=0),"E":dict(duzen=1,kat=1,renk=1)}
Q={v:ist([{"f":"kombin","a":[x]} for x in SET],a) for v,a in VR.items()}; IS=[]; UY={}
for n,x in enumerate(SET):
    l=[a for a in P if P[a].cins==x["cins"]]; f=genislet(g(l[n%len(l)],"uzun",93)); 
    try: [urun(u) for u in x["urunler"]]
    except Exception as h: print("urun yok",x["id"],str(h)[:90]); continue
    UY[x["id"]]=x
    for v in VR:
        q=Q[v][n]; yy=q["yy"]
        IS.append((x["id"],"M"+v,q["yalin"],[kucuk(MN[x["cins"]])]+[pano(p) for p in q["P"]],1000+n))
        IS.append((x["id"],"K"+v,q["yalin"]+" "+q["ek"].replace("{yer}",yy["yer"] if yy else ""),[kucuk(f)]+[pano(p,yuzu(f) if yy and j==yy["i"] else None) for j,p in enumerate(q["P"])],1000+n))
with ThreadPoolExecutor(12) as e: O={x[:2]:im for x,im in zip(IS,e.map(lambda x:flux(S4,x[2],x[3],768,1024,x[4])[0],IS))}
Z=np.zeros((1024,768,3),np.uint8); l=list(UY); VV=[m+v for m in "MK" for v in VR]
def satir(i): return np.hstack([cv2.resize(pad(urun(u),300,400),(195,260)) for u in sorted(UY[i]["urunler"],key=lambda u:{"ust":0,"ceket":1,"dis":1,"alt":2}.get(u["rol"],9))[:3]]+[cv2.resize(O.get((i,v)) if O.get((i,v)) is not None else Z,(195,260),interpolation=cv2.INTER_AREA) for v in VV])
for j in range(0,len(l),6): print("sayfa",j//6,l[j:j+6],VV); goster("kat%d"%(j//6),np.vstack([satir(i) for i in l[j:j+6]]),80)
print("maliyet $%.3f"%USD[0])
