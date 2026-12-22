"""Tur 12: Kendinde gör'de çift çanta. A yayındaki istem (v206), B duruş cümlesi de değişir (el belde, çelişki kalkar), C B + cümle istemin sonunda bir kez daha,
D B + çanta kişinin görselinde sağ elin yanına da konur (yeni girdi yok). Yalnızca elde taşınan çantalar."""
from ortak import *; from kendinde import urun,pad; from concurrent.futures import ThreadPoolExecutor; import re
SAHTE=bool(os.environ.get("SAHTE"))
def ist(L): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True).stdout)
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
def orta(im,o=.763,n=504): k=int(im.shape[0]*o); a=(im.shape[0]-k)//2; return olcekle(im[a:a+k,a:a+k],min(n,k),min(n,k))
def girdi(p): y=[orta(olcekle(kirp(im,b,1.9),660,660)) for im,b in p.f]; return [y[0]]+[olcekle(x,378,378) for x in y[1:]]+[olcekle(kirp(*p.f[0],2.4,.75),378,504)]
P={a:Kisi(a) for a in KISI}
def av(a):
    p=P[a]; b=168 if p.cins=="kadin" else 180; im=flux(S9,ist([{"f":"avatarIstem","a":[p.cins,b,round(26*(b/100)**2),True]}])[0],girdi(p),768,1344,93)[0]
    return a,None if im is None else np.hstack([im[:,:120][:,::-1],im,im[:,-120:][:,::-1]])
with ThreadPoolExecutor(6) as e: AV={a:im for a,im in e.map(av,P) if im is not None}
print("avatar",len(AV),"maliyet $%.3f"%USD[0])
SET=json.load(open(K+"/../manken-testi/set-canta.json"))+[dict(x,urunler=[u for u in x["urunler"] if u["rol"] not in ("ceket","dis")]) for x in json.load(open(K+"/set-urun2.json")) if x["cins"]=="kadin"]
if os.environ.get("AZ"): SET=SET[:2]+SET[-2:]
EL="The person holds the bag in the right hand and rests the other hand on the hip. "; DUR="relaxed standing pose facing the camera"; YENI="standing facing the camera, but the pose of the arms is new: the right hand holds the bag and the left hand rests on the hip with the elbow bent"
IS=[]; UY=[]
for n,x in enumerate(SET):
    q=ist([{"f":"kombin","a":[x]}])[0]
    if EL not in q["yalin"]: continue
    try: [urun(u) for u in x["urunler"]]
    except Exception as h: print("urun yok",x["id"],str(h)[:90]); continue
    l=[a for a in AV if P[a].cins==x["cins"]]; f=AV[l[n%len(l)]]; yy=q["yy"]; ek=" "+q["ek"].replace("{yer}",yy["yer"] if yy else ""); A=q["yalin"]+ek; assert DUR in A
    B=A.replace(DUR,YENI); C=B+" "+EL.strip(); D=B.replace(EL,"In image 0 the bag is placed next to the right hand: the person holds it there. The other hand rests on the hip. ")
    kk=cv2.resize(f,(378,504),interpolation=cv2.INTER_AREA); kd=kk.copy(); c=next(u for u in x["urunler"] if u["rol"]=="canta"); kd[262:362,70:150]=pad(urun(c),80,100)
    pp=[pano(p,yuzu(f) if yy and j==yy["i"] else None) for j,p in enumerate(q["P"])]; UY.append((x["id"],c))
    for t in (1000,2000):
        for v,s,k in (("A",A,kk),("B",B,kk),("C",C,kk),("D",D,kd)): IS.append(((x["id"],v,t),s,[k]+pp,t+n))
with ThreadPoolExecutor(12) as e: O={x[0]:im for x,im in zip(IS,e.map(lambda x:flux(S4,x[1],x[2],768,1024,x[3])[0],IS))}
print("görsel",len(O),"boş",{v:sum(im is None for k,im in O.items() if k[1]==v) for v in "ABCD"},"maliyet $%.3f"%USD[0])
Z=np.zeros((1024,768,3),np.uint8); g=lambda *k:cv2.resize(O[k] if O.get(k) is not None else Z,(180,240),interpolation=cv2.INTER_AREA)
for j in range(0,len(UY),6):
    print("sayfa",j//6,[i for i,_ in UY[j:j+6]],"A1 A2 B1 B2 C1 C2 D1 D2"); goster("canta%d"%(j//6),np.vstack([np.hstack([pad(urun(c),180,240)]+[g(i,v,t) for v in "ABCD" for t in (1000,2000)]) for i,c in UY[j:j+6]]),82)
