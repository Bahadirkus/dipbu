"""Tur 7: omuz karesi yalnızca yüz için (gövdeye etkisi kesilir), ince gövde tarifi. 'g' eki: yakın selfie taklidi (yüz kareleri %12 geniş)."""
from ortak import *; from concurrent.futures import ThreadPoolExecutor
MN={}
for c,t in (("kadin",3),("erkek",2)):
    MN[c]=np.full((1024,768,3),200,np.uint8) if os.environ.get("SAHTE") else cv2.imdecode(np.frombuffer(requests.get(f"https://dipbu-api.dipbu-app.workers.dev/manken/taban/{c}/{t}.jpg",headers=UA,timeout=60).content,np.uint8),1)
def orta(im,o=.763,n=504):
    k=int(im.shape[0]*o); a=(im.shape[0]-k)//2; return olcekle(im[a:a+k,a:a+k],min(n,k),min(n,k))
def genislet(im): h,w=im.shape[:2]; r=cv2.resize(im,(int(w*1.12),h)); x=(r.shape[1]-w)//2; return r[:,x:x+w]
YAPI=[(20,"a very slim, slender body"),(24,"a slim body with a flat stomach"),(29.5,"a healthy average body with a flat stomach"),(33,"an average body with a slightly soft stomach"),(99,"a heavier body with a soft, rounded stomach")]
INCE=[(20,"a very slim, slender body"),(24,"a slim body with a narrow waist"),(28,"a lean, slim body with a flat stomach and a narrow waist"),(31,"an average body with a flat stomach"),(34,"an average body with a slightly soft stomach"),(99,"a heavier body with a soft, rounded stomach")]
ORAN=" Natural adult proportions: the head is small compared to the body, the whole figure is seven and a half heads tall, with a clearly visible neck and long legs."
def istem(c,boy,kilo,v):
    k,o,on,ust=("woman","She","her","long-sleeve top") if c=="kadin" else ("man","He","his","t-shirt"); vki=kilo/(boy/100)**2; ince=v!="V0"; y=next(y for s,y in (INCE if ince else YAPI) if vki<s)
    d={"V0":"Image 4 shows the same person with shoulders: match the neck and shoulders. ","oran":"",
       "yuz":"Image 4 is only one more view of the same face and hair; its shoulders and clothes are not used. ","bas":"Image 4 shows the same whole head with the hair. ",
       "manken":f"Image 4 shows another person and is only the example for the pose, the framing, the clothes and the body proportions: the same small head size compared to the body, the same neck length and leg length. The face and hair of image 4 are not used. ",
       "govde":f"Image 4 is only the example for the pose, the framing, the clothes and the body proportions. "}[v.split("+")[0]]
    return (f"Full-body studio photograph of the {k} from image 1, standing straight and relaxed, facing the camera, arms slightly away from the body. "
     f"Keep {on} face from image 1 unchanged: the same facial features, face shape, age, skin tone, hairstyle and facial hair. Everything worn on the head and face in image 1 stays exactly as it is, and nothing else is added. Images 2 and 3 show the same head from the sides. "
     +d+f"{o} has {y}."+(ORAN if v=="oran" or "+" in v else "")+f" {o} wears a plain fitted heather grey crew-neck {ust}, plain grey straight trousers and plain white low sneakers. "
     "The whole body is in the frame from the top of the head to the shoes. Plain light grey seamless background, soft daylight, 85mm lens, natural skin texture."+(" An ordinary unretouched photograph: the same soft light falls on the face, the neck and the body, the neck joins the shoulders naturally." if "dogal" in v else ""))
def girdi(p,v,g):
    y=[orta(olcekle(kirp(im,b,1.9),660,660)) for im,b in p.f]; w=p.genis()
    if g: y=[genislet(x) for x in y]; w=genislet(w)
    m=MN[p.cins]; h,en=m.shape[:2]; mk=cv2.resize(m,(378,504),interpolation=cv2.INTER_AREA)
    if v.startswith("govde"): b=bul(m) if not os.environ.get("SAHTE") else None; mk=mk.copy(); mk[:int((b[1][3] if b else 180)/h*504)+3]=np.median(mk[:30,:30],(0,1))   # baş silinir: başka yüz modele gitmez
    return [y[0]]+[olcekle(x,378,378) for x in y[1:]]+([w] if v=="V0" or v[:3]=="yuz" else [olcekle(kirp(*p.f[0],2.4,.75),378,504)] if v[:3]=="bas" else [] if v=="oran" else [mk])
P={a:Kisi(a) for a in KISI}; V=["V0","yuz+oran","bas+oran","yuz+oran+dogal"]; IS=[]
for a,p in P.items():
    b=168 if p.cins=="kadin" else 180
    for v in V:
        IS+=[(a,v,t,b,round(26*(b/100)**2),False) for t in (71,72)]
        IS.append((a,v+" g",71,b,round(27*(b/100)**2),True))
        if a in ("e2","k1") and v=="yuz+oran": IS+=[(a,v+" v%d"%x,71,b,round(x*(b/100)**2),False) for x in (21,31,35)]
L=[]; R={}
with ThreadPoolExecutor(8) as e:
    for x,(im,u) in zip(IS,e.map(lambda x:flux(S9,istem(P[x[0]].cins,x[3],x[4],x[1].split(" ")[0]),girdi(P[x[0]],x[1].split(" ")[0],x[5]),864,1152,x[2]),IS)):
        if im is None: continue
        a,v,t=x[:3]; R[a,v,t]=im; o=dict(kisi=a,v=v,t=t,**P[a].olc(im)); o["bf"]=o.get("bel",0)/beklenen(P[a].cins,x[3],x[4])-1
        f=kod(im)[0]; m=kod(MN[P[a].cins])[0]; o["mk"]=benzer(f,m) or 0; L.append(o)
tablo(L)
for v in dict.fromkeys(r["v"] for r in L): q=[r for r in L if r["v"]==v]; print("%-14s bel %+.0f%% manken yüzüne %.2f en büyük baş %.3f"%(v,100*np.median([r["bf"] for r in q]),np.mean([r["mk"] for r in q]),max(r.get("bas") or 0 for r in q)),{a:round(float(np.mean([r["on"] or 0 for r in q if r["kisi"]==a])),2) for a in P if any(r["kisi"]==a for r in q)})
Z=np.zeros((1152,864,3),np.uint8); fo=lambda a:cv2.resize(P[a].yuz(1.7)[0],(200,200))
goster("boy",np.vstack([serit([R.get((a,v+s,71),Z) for s in (""," g") for v in V],330) for a in ("e1","e2","e3","k1") if a in P]))
goster("bas",np.vstack([np.hstack([fo(a)]+[bas(R.get((a,v,71),Z)) for v in V]+[bas(R.get((a,v+" g",71),Z)) for v in V]) for a in P]))
goster("vki",np.vstack([serit([R.get((a,v+" v%d"%x,71),Z) for v in ("yuz+oran",) for x in (21,31,35)],330) for a in ("e2","k1") if a in P]))
print("maliyet $%.3f, %d görsel"%(USD[0],len(L)))
