"""Tur 15 (tur 14 düzeni). B duruş cümlesi değişir; G yalnızca çantanın adı yazılmaz; H "relaxed" çıkar, kolların duruşu çanta cümlesinde, ad yazılmaz. Eski not: çift çanta ikinci deneme + yüz nakli. A yayındaki istem, E duruş cümlesi değişir ve çantanın adı ("çapraz", "omuz") yazılmaz, F E + kol aşağıda. K Kendinde gör, M Mankende gör."""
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

MN={c:(np.full((1024,768,3),200,np.uint8) if SAHTE else cv2.imdecode(np.frombuffer(requests.get(f"https://dipbu-api.dipbu-app.workers.dev/manken/taban/{c}/{t}.jpg",headers=UA,timeout=60).content,np.uint8),1)) for c,t in (("kadin",3),("erkek",2))}
SET=json.load(open(K+"/../manken-testi/set-canta.json"))+[dict(x,urunler=[u for u in x["urunler"] if u["rol"] not in ("ceket","dis")]) for x in json.load(open(K+"/set-urun2.json")) if x["cins"]=="kadin"]
SET=[x for x in SET if x["id"] not in ("c17","c18","c20","c24","k9")]
if os.environ.get("AZ"): SET=SET[:1]+SET[-2:]
EL="The person holds the bag in the right hand and rests the other hand on the hip. "; DUR="relaxed standing pose facing the camera"; YENI="standing facing the camera, but the pose of the arms is new: the right hand holds the bag and the left hand rests on the hip with the elbow bent"
IS=[]; UY=[]; kucuk=lambda f:cv2.resize(f,(378,504),interpolation=cv2.INTER_AREA)
for n,x in enumerate(SET):
    q=ist([{"f":"kombin","a":[x]}])[0]; c=next((u for p in q["P"] for u in p if u["rol"]=="canta"),None)
    if EL not in q["yalin"]: continue
    try: [urun(u) for u in x["urunler"]]
    except Exception as h: print("urun yok",x["id"],str(h)[:90]); continue
    l=[a for a in AV if P[a].cins==x["cins"]]; a=l[n%len(l)]; f=AV[a]; yy=q["yy"]; ek=" "+q["ek"].replace("{yer}",yy["yer"] if yy else ""); A=q["yalin"]; assert DUR in A and "bag ("+c["ad"]+")" in A
    Y0=lambda t:t.replace("bag ("+c["ad"]+")","bag"); B=A.replace(DUR,YENI); G=Y0(A); H=Y0(A).replace(DUR,"standing pose facing the camera").replace(EL,"The arms are not as in image 0: the right hand holds the bag and the left hand rests on the hip with the elbow bent. ")
    pk=[pano(p,yuzu(f) if yy and j==yy["i"] else None) for j,p in enumerate(q["P"])]; pm=[pano(p) for p in q["P"]]; UY.append((x["id"],c))
    for t in (3000,4000):
        for v,s in (("KB",B+ek),("KG",G+ek),("KH",H+ek)): IS.append(((x["id"],v,t,a),s,[kucuk(f)]+pk,t+n))
        for v,s in (("MG",G),("MH",H)): IS.append(((x["id"],v,t,""),s,[kucuk(MN[x["cins"]])]+pm,t+n))
with ThreadPoolExecutor(14) as e: O={x[0]:im for x,im in zip(IS,e.map(lambda x:flux(S4,x[1],x[2],768,1024,x[3])[0],IS))}
VV=("KB","KG","KH","MG","MH"); print("görsel",len(O),"boş",{v:sum(im is None for k,im in O.items() if k[1]==v) for v in VV},"maliyet $%.3f"%USD[0])
os.makedirs("/tmp/nk",exist_ok=True); [cv2.imwrite(f"/tmp/nk/{a}.jpg",f,[1,90]) for a,f in AV.items()]; l=[k for k in O if k[1][0]=="K" and O[k] is not None]; J=[]
for i,k in enumerate(l): cv2.imwrite(f"/tmp/nk/o{i}.jpg",O[k],[1,92]); J.append(dict(a=f"/tmp/nk/{k[3]}.jpg",o=f"/tmp/nk/o{i}.jpg",c=f"/tmp/nk/c{i}.jpg"))
R=json.loads(subprocess.run(["node",K+"/nakil.mjs"],input=json.dumps(J),capture_output=True,text=True,check=True).stdout); AE={a:kod(f)[0] for a,f in AV.items()}; T={v:[] for v in VV}; Y={}
for i,(k,r) in enumerate(zip(l,R)):
    y=cv2.imread(f"/tmp/nk/c{i}.jpg"); Y[k]=y; b0,b1=[benzer(AE[k[3]],kod(z)[0]) or 0 for z in (O[k],y)]; T[k[1]].append((b0,b1,r["ok"]))
    if b1<.85 or not r["ok"]: print("dikkat",k,"%.2f %.2f"%(b0,b1),r)
for v in VV[:3]: q=np.array(T[v]); print(v,"yüz önce ort %.3f en kötü %.3f | sonra ort %.3f p10 %.3f en kötü %.3f | nakil %d/%d"%(q[:,0].mean(),q[:,0].min(),q[:,1].mean(),np.percentile(q[:,1],10),q[:,1].min(),q[:,2].sum(),len(q)))
Z=np.zeros((1024,768,3),np.uint8); O.update(Y); D={(k[0],k[1],k[2]):im for k,im in O.items()}; g=lambda *k:cv2.resize(D[k] if D.get(k) is not None else Z,(165,220),interpolation=cv2.INTER_AREA)
for j in range(0,len(UY),6): print("sayfa",j//6,[i for i,_ in UY[j:j+6]]); goster("canta%d"%(j//6),np.vstack([np.hstack([pad(urun(c),165,220)]+[g(i,v,t) for v in VV for t in (3000,4000)]) for i,c in UY[j:j+6]]),82)
yk=[Y[k][20:320,234:534] for k in l if k[1]=="KH"][:32]
for j in range(0,len(yk),16): z=yk[j:j+16]; z+=[Z[:300,:300]]*(16-len(z)); goster("yuz%d"%(j//16),np.vstack([np.hstack(z[q:q+8]) for q in (0,8)]),85)
