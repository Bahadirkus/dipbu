import sys; from kendinde import *; from concurrent.futures import ThreadPoolExecutor
BOY={"kadin":(168,63),"erkek":(180,75)}
def ist_(L): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True).stdout)
def bir(t):
    for a,b in (("images 0, 1 and 2","images 1, 2 and 3"),("Image 0 faces","Image 1 faces"),("images 1 and 2 show","images 2 and 3 show"),("image 0","image 1"),("Image 3 shows","Image 4 shows"),("image 3","image 4")): t=t.replace(a,b)
    return t
def kisa(c,yapi,genis=False):
    k,o,on,ust=("woman","She","her","long-sleeve top") if c=="kadin" else ("man","He","his","t-shirt")
    return (f"Full-body studio photograph of the {k} from image 1, standing straight and relaxed, facing the camera, arms slightly away from the body. "
     f"Keep {on} face from image 1 unchanged: the same facial features, face shape, age, skin tone, hairstyle and facial hair. Everything worn on the head and face in image 1 stays exactly as it is, and nothing else is added. Images 2 and 3 show the same head from the sides. "
     +("Image 4 shows the same person with shoulders: match the neck and shoulders. " if genis else "")+
     f"{o} has {yapi}. {o} wears a plain fitted heather grey crew-neck {ust}, plain grey straight trousers and plain white low sneakers. "
     "The whole body is in the frame from the top of the head to the shoes. Plain light grey seamless background, soft daylight, 85mm lens, natural skin texture.")
YAPI=[(20,"a very slim, slender body"),(24,"a slim body with a flat stomach"),(29.5,"a healthy average body with a flat stomach"),(33,"an average body with a slightly soft stomach"),(99,"a heavier body with a soft, rounded stomach")]
def yapi(b,k): v=k/(b/100)**2; return next(y for s,y in YAPI if v<s)
def orta(im,o=.763,n=504):
    k=int(im.shape[0]*o); a=(im.shape[0]-k)//2; return olcekle(im[a:a+k,a:a+k],min(n,k),min(n,k))
def main():
    P={a:Kisi(a) for a in KISI}; is_=[]; R={}; L=[]
    def F(p,b,k,yeni=True):
        if yeni: on,*yan=[orta(olcekle(kirp(im,bx,1.9),660,660)) for im,bx in p.f]; g=[on]+[olcekle(x,378,378) for x in yan]
        else: g=[orta(x) for x in p.yuz(1.9)]
        return kisa(p.cins,yapi(b,k),True),g+[p.genis()],864,1152
    for a,p in P.items():
        b,k=BOY[p.cins]
        for t in (61,62): is_+=[(a,"S-yeni",t,*F(p,b,k),b,k),(a,"S-eski",t,*F(p,b,k,False),b,k)]
    for a in ("e2","k1","e4","k2"):
        b=BOY[P[a].cins][0] if a in P else 0
        for bmi in (22,26,28,31,35):
            if a in P: k=round(bmi*(b/100)**2); is_.append((a,"v%d"%bmi,61,*F(P[a],b,k),b,k))
    def say(x,im,u):
        a,v,t=x[:3]; R[a,v,t]=im; o=dict(kisi=a,v=v,t=t,usd=u,**P[a].olc(im)); o["belfark"]=o.get("bel",0)/beklenen(P[a].cins,x[-2],x[-1])-1; o["yh"],o["sap"]=yuzsayi(im); return o
    with ThreadPoolExecutor(6) as e:
        for x,(im,u) in zip(is_,e.map(lambda x:flux(S9,x[3],x[4],x[5],x[6],x[2]),is_)):
            if im is not None: L.append(say(x,im,u))
        # Başörtüsü: gerçek kişi değil, modelin ürettiği yüz
        bo,_=flux(S9,"Close-up studio portrait photo of a woman in her thirties wearing a plain beige hijab headscarf, facing the camera, head and shoulders, neutral background",[],504,504,5)
        yn=[flux(S9,"The same woman in the same beige headscarf from image 1, head turned to the "+y+", three-quarter view, close-up",[bo],504,504,6)[0] for y in ("left","right")]
        hb=list(e.map(lambda t:flux(S9,kisa("kadin",yapi(168,63),True),[bo]+[olcekle(x,378,378) for x in yn]+[olcekle(bo,378,378)],864,1152,t)[0],(61,62,63)))
    Q={}
    for c,ns in (("kadin",(1,3)),("erkek",(4,6))):
        for n in ns: Q[c,n]=kombin(n)
    EK=Q["erkek",4][1]; EK=EK[EK.index("Image 0 is a photo of a real person"):]
    YZ="the same facial features, face shape, age and skin tone. The body keeps the same shape and width as in image 0."
    IK=("Image 0 is a reference sheet of this one real person: full body on the left, close-up of the same face on the right. The result is one single photograph of the person alone, full body, centered in the frame on an empty background, with exactly the face of the close-up: "+YZ)
    DZ="Image 0 shows this real person from the knees up. The result shows the whole person from the top of the head to the shoes, with exactly the face of image 0: "+YZ
    PZ="The right half of image %d is a close-up of the face of the person in image 0. The result has exactly this face: "+YZ
    def diz(av,o=.62): k=int(av.shape[0]*o); w=int(k*.75); x=(av.shape[1]-w)//2; return cv2.resize(av[:k,x:x+w],(378,504),interpolation=cv2.INTER_AREA)
    def yuzpano(av,pn):
        o=np.full((504,504,3),255,np.uint8); r=pad(pn,248,496); o[4:500,4:252]=r; b=bul(av)[1]; h=(b[3]-b[1])*1.6; w=h*.75; cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2; y=int(max(0,cy-h*.55)); x=int(cx-w/2); o[88:416,256:502]=cv2.resize(av[y:y+int(h),x:x+int(w)],(246,328),interpolation=cv2.INTER_CUBIC); return o
    kis=[]
    for a,p in P.items():
        for t in (61,62):
            f=R.get((a,"S-yeni",t))
            if f is None: continue
            b,k=BOY[p.cins]
            for (c,n),(pan,s) in Q.items():
                if c!=p.cins: continue
                kis+=[(a,"K-tek",n*100+t,s,[tek(f)]+pan,b,k),(a,"K-sayfa",n*100+t,s.replace(EK,IK),[ikili(f,kat=1.4)]+pan,b,k),(a,"K-diz",n*100+t,s.replace(EK,DZ),[diz(f)]+pan,b,k),(a,"K-bel",n*100+t,s.replace(EK,DZ.replace("knees","thighs")),[diz(f,.5)]+pan,b,k),(a,"K-pano",n*100+t,s.replace(EK,PZ%len(pan)),[tek(f)]+pan[:-1]+[yuzpano(f,pan[-1])],b,k)]
    with ThreadPoolExecutor(8) as e:
        for x,(im,u) in zip(kis,e.map(lambda x:flux(S4,x[3],x[4],768,1024,x[2]),kis)):
            if im is None: print("yok",x[:3]); continue
            o=say(x,im,u); o["avatara"]=benzer(kod(im)[0],kod(R[x[0],"S-yeni",x[2]%100])[0]); L.append(o)
    tablo(L)
    for v in dict.fromkeys(r["v"] for r in L):
        r_=[r for r in L if r["v"]==v]; bol=sum(r["sap"]>.1 or r["yh"]>.16 for r in r_); print("%-8s bel %+.0f%% bolunmus %d/%d boydan %d avatara %.2f"%(v,100*np.median([r["belfark"] for r in r_]),bol,len(r_),sum(bool(r.get("boydan")) for r in r_),np.mean([r.get("avatara") or 0 for r in r_])),{a:round(float(np.mean([r["on"] or 0 for r in r_ if r["kisi"]==a])),2) for a in P if any(r["kisi"]==a for r in r_)})
    Z=np.zeros((1152,864,3),np.uint8); foto_=lambda a:cv2.resize(P[a].yuz(1.7)[0],(200,200)); N={"kadin":1,"erkek":4}; V=["K-tek","K-sayfa","K-diz","K-bel","K-pano"]
    goster("basortu",np.hstack([cv2.resize(bo,(300,300)),serit([x if x is not None else Z for x in hb],300)]+[bas(x,300) for x in hb if x is not None]))
    goster("avatar",np.vstack([np.hstack([foto_(a)]+[bas(R.get((a,v,t),Z)) for v in ("S-yeni","S-eski") for t in (61,62)]) for a in P]))
    goster("kboy",np.vstack([serit([R.get((a,v,N[P[a].cins]*100+61),Z) for v in V],300) for a in P])); goster("kbas",np.vstack([np.hstack([foto_(a)]+[bas(R.get((a,v,N[P[a].cins]*100+61),Z)) for v in V]) for a in P]))
    goster("vki",np.vstack([serit([R.get((a,"v%d"%b,61),Z) for b in (22,26,28,31,35)],300) for a in ("e2","k1","e4","k2")]))
    print("maliyet $%.3f"%USD[0])
main()
