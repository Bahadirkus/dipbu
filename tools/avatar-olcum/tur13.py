"""Tur 13: Kendinde gör aynı kişiyi çiziyor mu? 6 avatar × 8 kombin × 3 tohum, yayındaki ayar (v206). Ölçü: çıktıdaki yüzün avatara benzerliği (ortalama ve en kötü), başın avatara göre yeri ve boyu."""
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

SET=json.load(open(K+"/set-urun2.json")); KAT={c:[x for x in SET if x["cins"]==c] for c in ("erkek","kadin")}; IS=[]; AF={a:kod(im) for a,im in AV.items()}
for a,f in AV.items():
    kk=cv2.resize(f,(378,504),interpolation=cv2.INTER_AREA)
    for n,x in enumerate(KAT[P[a].cins][:8]):
        if n%2: x=dict(x,urunler=[u for u in x["urunler"] if u["rol"] not in ("ceket","dis")])
        try: [urun(u) for u in x["urunler"]]
        except Exception as e: print("urun yok",x["id"],str(e)[:90]); continue
        q=ist([{"f":"kombin","a":[x]}])[0]; yy=q["yy"]; s=q["yalin"]+" "+q["ek"].replace("{yer}",yy["yer"] if yy else "")
        pp=[pano(p,yuzu(f) if yy and j==yy["i"] else None) for j,p in enumerate(q["P"])]
        for t in (111,222,333): IS.append(((a,x["id"],t),s,[kk]+pp,t))
with ThreadPoolExecutor(12) as e: O={x[0]:im for x,im in zip(IS,e.map(lambda x:flux(S4,x[1],x[2],768,1024,x[3])[0],IS))}
print("görsel",len(O),"boş",sum(im is None for im in O.values()),"maliyet $%.3f"%USD[0]); B={}
for k,im in O.items():
    if im is None: continue
    e,f=kod(im); r=AV[k[0]]; g=AF[k[0]][1]; o=1024/r.shape[0]
    B[k]=(benzer(AF[k[0]][0],e) or 0,)+((0,0,0) if f is None else (float((f[1][3]-f[1][1])/((g[1][3]-g[1][1])*o)),float((f[1][0]+f[1][2])/2-(g[1][0]+g[1][2])/2*o),float(f[1][1]-g[1][1]*o)))
v=np.array([x[0] for x in B.values()]); print("HEPSİ ort %.3f sd %.3f p10 %.3f en kötü %.3f"%(v.mean(),v.std(),np.percentile(v,10),v.min()))
for a in AV:
    print(a,"foto-avatar %.2f"%(benzer(P[a].on,AF[a][0]) or 0),{t:[round(B[k][0],2) for k in B if k[0]==a and k[2]==t] for t in (111,222,333)})
    q=np.array([B[k][1:] for k in B if k[0]==a]); print("   baş boyu oranı %.2f±%.2f  yatay %.0f±%.0f  dikey %.0f±%.0f px"%tuple(x for z in zip(q.mean(0),q.std(0)) for x in z))
    print("   kombin",{n:round(float(np.mean([B[k][0] for k in B if k[0]==a and k[1]==n])),2) for n in dict.fromkeys(k[1] for k in B if k[0]==a)})
    goster("av_"+a,AV[a],88)
    l=[k for k in O if k[0]==a and O[k] is not None]
    for j in range(0,len(l),6): print("levha",a,j//6,l[j:j+6]); goster("kl_%s_%d"%(a,j//6),np.hstack([O[k][:560,144:624] for k in l[j:j+6]]),84)
