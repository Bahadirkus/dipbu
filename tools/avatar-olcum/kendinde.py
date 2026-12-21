"""Kendinde gör ölçümü: avatar + ürün panoları (Mankende gör'le aynı kurallar), 4B."""
from ortak import *
def ist(L): return json.loads(subprocess.run(["node",K+"/istem.mjs"],input=json.dumps(L),capture_output=True,text=True,check=True).stdout)
SET={x["no"]:x["manken_istegi"] for x in json.load(open(K+"/../manken-testi/set.json"))["kombinler"] if x.get("manken_istegi")}
def urun(u):
    if os.environ.get("SAHTE"): return np.full((800,600,3),200,np.uint8)
    y="/tmp/u_"+hashlib.md5(u["img"].encode()).hexdigest()[:10]
    if not os.path.exists(y):
        r=requests.get(u["img"],headers={"User-Agent":"DipbuBot/1.0 (+https://dipbu.app)","Referer":(u.get("o") or "https://"+u["img"].split("/")[2])+"/"},timeout=30); r.raise_for_status(); open(y,"wb").write(r.content)
    im=cv2.imread(y); 
    if im is None: raise RuntimeError("gorsel")
    return im
def pad(im,w,h):
    r=olcekle(im,w,h); o=np.full((h,w,3),255,np.uint8); y,x=(h-r.shape[0])//2,(w-r.shape[1])//2; o[y:y+r.shape[0],x:x+r.shape[1]]=r; return o
def pano(p):
    if len(p)==1:
        im=urun(p[0])
        if p[0]["rol"] in ("ust","dis","ceket") and im.shape[0]>=im.shape[1]*1.25: im=im[int(im.shape[0]*.2):]
        return pad(im,504,504)
    o=np.full((504,504,3),255,np.uint8)
    for i,u in enumerate(p[:2]): o[4:500,4+i*248:252+i*248]=pad(urun(u),248,496)
    return o
def kombin(no):
    r=ist([{"f":"kombin","a":[SET[no]]}])[0]; return [pano(p) for p in r["P"]],r["istem"]
def tek(av): return cv2.resize(av,(378,504),interpolation=cv2.INTER_AREA)
def ikili(av,yuz=None,kat=1.75):
    """504x504: solda boydan (252x504), sağda aynı avatarın yüzü yakından (252x336)"""
    b=cv2.resize(av,(378,504),interpolation=cv2.INTER_AREA)[:,63:315]; o=np.full((504,504,3),np.median(b[:40,:40],(0,1)),np.uint8); o[:,:252]=b
    if yuz is None: yuz=bul(av)[1]
    h=yuz[3]-yuz[1]; k=h*kat; w=k*.75; cx,cy=(yuz[0]+yuz[2])/2,(yuz[1]+yuz[3])/2-h*.1; y=int(max(0,cy-k/2)); x=int(cx-w/2)
    o[84:420,252:504]=cv2.resize(av[y:y+int(k),x:x+int(w)],(252,336),interpolation=cv2.INTER_CUBIC); return o
