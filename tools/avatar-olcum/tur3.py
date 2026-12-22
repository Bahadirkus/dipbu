import sys; from kendinde import *; from concurrent.futures import ThreadPoolExecutor
BOY={"kadin":(168,63),"erkek":(180,75)}
def ist_(L): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True).stdout)
def bir(t):
    for a,b in (("images 0, 1 and 2","images 1, 2 and 3"),("Image 0 faces","Image 1 faces"),("images 1 and 2 show","images 2 and 3 show"),("image 0","image 1"),("Image 3 shows","Image 4 shows"),("image 3","image 4")): t=t.replace(a,b)
    return t
def kisa(c,yapi,genis=False):
    k,o,on,ust=("woman","She","her","long-sleeve top") if c=="kadin" else ("man","He","his","t-shirt")
    return (f"Full-body studio photograph of the {k} from image 1, standing straight and relaxed, facing the camera, arms slightly away from the body. "
     f"Keep {on} face from image 1 unchanged: the same facial features, face shape, age, skin tone, hairstyle and facial hair. Only what is visible on the head and face in image 1 appears in the result, nothing is added. Images 2 and 3 show the same head from the sides. "
     +("Image 4 shows the same person with shoulders: match the neck and shoulders. " if genis else "")+
     f"{o} has {yapi}. {o} wears a plain fitted heather grey crew-neck {ust}, plain grey straight trousers and plain white low sneakers. "
     "The whole body is in the frame from the top of the head to the shoes. Plain light grey seamless background, soft daylight, 85mm lens, natural skin texture.")
YAPI=[(20,"a very slim, slender body"),(23.5,"a slim body with a flat stomach"),(26.5,"a healthy average body with a flat stomach"),(30,"an average body with a slightly soft stomach"),(34,"a heavier body with a soft, rounded stomach"),(99,"a large, plus-size body")]
def yapi(b,k): v=k/(b/100)**2; return next(y for s,y in YAPI if v<s)
def main():
    P={a:Kisi(a) for a in KISI}; is_=[]
    def F(p,b,k): return kisa(p.cins,yapi(b,k),True),p.yuz(1.45)+[p.genis()],864,1152
    for a,p in P.items():
        b,k=BOY[p.cins]
        for t in (51,52): is_.append((a,"F",t,*F(p,b,k),b,k))
        is_.append((a,"B",51,ist([{"f":"avatarIstem","a":[p.cins,b,k,False]}])[0],p.yuz(1.9),768,1024,b,k))
    for a in ("e2","k1"):
        b=BOY[P[a].cins][0]
        for bmi in (31,35): k=round(bmi*(b/100)**2); is_.append((a,"F%d"%bmi,51,*F(P[a],b,k),b,k))
    L=[]; R={}
    def say(x,im,u):
        a,v,t=x[:3]; R[a,v,t]=im; o=dict(kisi=a,v=v,t=t,usd=u,**P[a].olc(im)); o["belfark"]=o.get("bel",0)/beklenen(P[a].cins,x[-2],x[-1])-1; return o
    with ThreadPoolExecutor(6) as e:
        for x,(im,u) in zip(is_,e.map(lambda x:flux(S9,x[3],x[4],x[5],x[6],x[2]),is_)):
            if im is not None: L.append(say(x,im,u))
    Q={}
    for c,ns in (("kadin",(1,3)),("erkek",(4,6))):
        for n in ns:
            try: Q[c,n]=kombin(n)
            except Exception as x: print("kombin yok",n,repr(x)[:120])
    print("kombinler",list(Q)); EK=ist([{"f":"kombin","a":[SET[1]]}])[0]["istem"]; EK=EK[EK.index("Image 0 is a photo of a real person"):]
    IK=("Image 0 has two views of this one real person: the full body on the left and a close-up of the same face on the right. The result shows the person once, full body, centered in the frame, with exactly the face of the close-up: "
        "the same facial features, face shape, age and skin tone. The body keeps the same shape and width as in the full-body view.")
    kis=[]
    for a,p in P.items():
        for (c,n),(pan,s) in Q.items():
            if c!=p.cins: continue
            o,f=R.get((a,"B",51)),R.get((a,"F",51)); b,k=BOY[c]
            if o is not None: kis.append((a,"K-once",n,s,[tek(o)]+pan,b,k))
            if f is not None:
                kis.append((a,"K-yeniav",n,s,[tek(f)]+pan,b,k)); kis.append((a,"K-ikili",n,s.replace(EK,IK),[ikili(f)]+pan,b,k)); kis.append((a,"K-ikiliF",n,s.replace(EK,IK),[ikili(f,kat=1.4)]+pan,b,k))
    with ThreadPoolExecutor(6) as e:
        for x,(im,u) in zip(kis,e.map(lambda x:flux(S4,x[3],x[4],768,1024,777),kis)):
            if im is None: print("yok",x[:3]); continue
            o=say(x,im,u); av=R.get((x[0],"B" if x[1]=="K-once" else "F",51)); o["avatara"]=benzer(kod(im)[0],kod(av)[0]); L.append(o)
    tablo(L)
    for v in dict.fromkeys(r["v"] for r in L):
        r_=[r for r in L if r["v"]==v]; print("%-10s bel sapmasi %+.0f%%"%(v,100*np.mean([r["belfark"] for r in r_])),"avatara benzerlik",round(float(np.mean([r.get("avatara") or 0 for r in r_])),2),{a:round(float(np.mean([r["on"] or 0 for r in r_ if r["kisi"]==a])),2) for a in P if any(r["kisi"]==a for r in r_)})
    Z=np.zeros((1152,864,3),np.uint8); foto_=lambda a:cv2.resize(P[a].yuz(1.7)[0],(200,200)); N={"kadin":1,"erkek":4}
    goster("avatar",np.vstack([np.hstack([foto_(a),bas(R.get((a,"B",51),Z)),bas(R.get((a,"F",51),Z)),bas(R.get((a,"F",52),Z)),serit([R.get((a,"F",51),Z),R.get((a,"F",52),Z)],200)]) for a in P]))
    V=["K-once","K-yeniav","K-ikili","K-ikiliF"]
    goster("kboy",np.vstack([serit([R.get((a,v,N[P[a].cins]),Z) for v in V],300) for a in P])); goster("kbas",np.vstack([np.hstack([foto_(a)]+[bas(R.get((a,v,N[P[a].cins]),Z)) for v in V]) for a in P]))
    goster("vki",serit([R.get((a,"F%d"%b,51),Z) for a in ("e2","k1") for b in (31,35)]+[cv2.resize(ikili(R["e2","F",51]),(864,864))],300))
    print("maliyet $%.3f"%USD[0])
main()
