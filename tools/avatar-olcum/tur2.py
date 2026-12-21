import sys; from ortak import *; from concurrent.futures import ThreadPoolExecutor
BOY={"kadin":(168,63),"erkek":(180,75)}
def ist(L): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True).stdout)
def bir(t):
    for a,b in (("images 0, 1 and 2","images 1, 2 and 3"),("Image 0 faces","Image 1 faces"),("images 1 and 2 show","images 2 and 3 show"),("image 0","image 1"),("Image 3 shows","Image 4 shows"),("image 3","image 4")): t=t.replace(a,b)
    return t
def kisa(c,yapi,genis=False):
    k,o,on,ust=("woman","She","her","long-sleeve top") if c=="kadin" else ("man","He","his","t-shirt")
    return (f"Full-body studio photograph of the {k} from image 1, standing straight and relaxed, facing the camera, arms slightly away from the body. "
     f"Keep {on} face from image 1 unchanged: the same facial features, face shape, age, skin tone, hairstyle and facial hair, and the same glasses or headwear if worn. Images 2 and 3 show the same head from the sides. "
     +("Image 4 shows the same person with shoulders: match the neck and shoulders. " if genis else "")+
     f"{o} has {yapi}. {o} wears a plain fitted heather grey crew-neck {ust}, plain grey straight trousers and plain white low sneakers. "
     "The whole body is in the frame from the top of the head to the shoes. Plain light grey seamless background, soft daylight, 85mm lens, natural skin texture.")
YAPI=[(20,"a very slim, slender body"),(23.5,"a slim body with a flat stomach"),(26.5,"a healthy average body with a flat stomach"),(30,"an average body with a slightly soft stomach"),(34,"a full, plus-size body"),(99,"a large, plus-size body")]
def yapi(b,k): v=k/(b/100)**2; return next(y for s,y in YAPI if v<s)
def main():
    P={a:Kisi(a) for a in KISI}; is_=[]
    for a,p in P.items():
        b,k=BOY[p.cins]; B,C=ist([{"f":"avatarIstem","a":[p.cins,b,k,g]} for g in (False,True)]); y=p.yuz(1.45); w=p.genis(); Y=yapi(b,k)
        for t in (31,32):
            for v,s,g,en,boy in (("B",B,p.yuz(1.9),768,1024),("B-yak-gen",C,y+[w],864,1152),("kisa-gen",kisa(p.cins,Y,True),y+[w],864,1152),("kisa-2",kisa(p.cins,Y).replace("Images 2 and 3 show the same head from the sides.","Image 2 shows the same person with shoulders: match the neck and shoulders."),[y[0],w],864,1152)): is_.append((a,t,v,s,g,en,boy,b,k))
    for a in ("e2","k1"):
        p=P[a]; y=p.yuz(1.45); w=p.genis(); b=BOY[p.cins][0]
        for bmi in (19,25,28,32):
            k=round(bmi*(b/100)**2); is_.append((a,41,"eski%d"%bmi,ist([{"f":"avatarIstem","a":[p.cins,b,k,False]}])[0],p.yuz(1.9),768,1024,b,k)); is_.append((a,41,"yeni%d"%bmi,kisa(p.cins,yapi(b,k),True),y+[w],864,1152,b,k))
    L=[]; R={}
    with ThreadPoolExecutor(6) as e:
        for x,(im,u) in zip(is_,e.map(lambda x:flux(S9,x[3],x[4],x[5],x[6],x[1]),is_)):
            a,t,v=x[:3]
            if im is None: print("yok",a,v); continue
            R[a,v,t]=im; o=dict(kisi=a,v=v,t=t,usd=u,**P[a].olc(im)); o["belfark"]=o.get("bel",0)/beklenen(P[a].cins,x[7],x[8])-1; L.append(o)
    tablo(L)
    for v in dict.fromkeys(r["v"] for r in L): print("%-10s bel sapmasi %+.0f%%"%(v,100*np.mean([r["belfark"] for r in L if r["v"]==v])),{a:round(float(np.mean([r["on"] or 0 for r in L if r["v"]==v and r["kisi"]==a])),2) for a in P if any(r["v"]==v and r["kisi"]==a for r in L)})
    V=["B","B-yak-gen","kisa-gen","kisa-2"]; Z=np.zeros((1152,864,3),np.uint8)
    goster("boy",np.vstack([serit([R.get((a,v,31),Z) for v in V],260) for a in P])); goster("bas",np.vstack([np.hstack([cv2.resize(P[a].yuz(1.7)[0],(200,200))]+[bas(R.get((a,v,31),Z)) for v in V]) for a in P]))
    W=[f+str(n) for n in (19,25,28,32) for f in ("eski","yeni")]; goster("vki",np.vstack([serit([R.get((a,v,41),Z) for v in W],300) for a in ("e2","k1")]))
    print("maliyet $%.3f"%USD[0])
main()
