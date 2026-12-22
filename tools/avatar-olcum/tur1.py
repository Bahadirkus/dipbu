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
def main():
    P={a:Kisi(a) for a in KISI}
    for a,p in P.items(): print(a,"tavan (ayni kisinin baska fotograflari)=%.3f"%p.tavan,"yas=%.0f"%p.yas)
    I={c:ist([{"f":"avatarIstem","a":[c,*BOY[c],False]},{"f":"avatarIstem","a":[c,*BOY[c],True]}]) for c in BOY}; Y="a slim, average-weight figure"; is_=[]
    for a,p in P.items():
        B,C=I[p.cins]; g19,g15=p.yuz(1.9),p.yuz(1.45)
        for t in (11,22):
            for v,s,g,w,h in (("B",B,g19,768,1024),("C",C,g19+[p.genis()],768,1024),("B-1den",bir(B),g19,768,1024),("B-yakin",bir(B),g15,864,1152),("kisa",kisa(p.cins,Y),g19,864,1152),("kisa-yakin",kisa(p.cins,Y),g15,864,1152)): is_.append((a,t,v,s,g,w,h))
    def yap(x):
        a,t,v,s,g,w,h=x; im,u=flux(S9,s,g,w,h,t); return x,im,u
    L=[]
    with ThreadPoolExecutor(6) as e:
        for (a,t,v,*_),im,u in e.map(yap,is_):
            if im is None: print("yok",a,v); continue
            cv2.imwrite(f"{G}/{a}_{v}_{t}.jpg",im); L.append(dict(kisi=a,v=v,t=t,usd=u,**P[a].olc(im)))
    json.dump(L,open(G+"/tur1.json","w")); tablo(L)
    for v in sorted({r["v"] for r in L}): print(v,{a:round(float(np.mean([r["on"] or 0 for r in L if r["v"]==v and r["kisi"]==a])),2) for a in P})
    for a,p in P.items(): cv2.imwrite(f"{G}/{a}_girdi.jpg",np.hstack(p.yuz(1.9)))
    print("maliyet $%.3f"%USD[0])
main()
