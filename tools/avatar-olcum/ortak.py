"""Avatar ölçümü ortak: açık lisanslı fotoğraf indirme (Wikimedia Commons, kamu malı NASA), model çağrısı, ölçüm. Görsel depoya yazılmaz."""
import os,json,subprocess,time,hashlib,base64,io,random
import cv2,numpy as np,requests,onnxruntime as ort
from yuz import kod,benzer,bul,M
K=os.path.dirname(os.path.abspath(__file__)); G="/tmp/olcum"; os.makedirs(G,exist_ok=True)
UA={"User-Agent":"AvatarTest/1.0 (generic client)"}; HESAP,TOKEN=os.environ.get("CF_HESAP"),os.environ.get("CF_TOKEN")
KISI={a:v for a,v in json.load(open(K+"/kisiler.json")).items() if a in os.environ.get("KISILER",a)}; USD=[0.0]
S9,S4="@cf/black-forest-labs/flux-2-klein-9b","@cf/black-forest-labs/flux-2-klein-4b"
def foto(t):
    y=f"/tmp/f_{hashlib.md5(t.encode()).hexdigest()[:10]}.jpg"
    for d in range(12):
        if os.path.exists(y): return cv2.imread(y)
        for w in (3840,1920):
            r=requests.get("https://commons.wikimedia.org/w/thumb.php",params={"f":t,"w":w},headers=UA,timeout=60)
            if r.ok and r.content[:2]==b"\xff\xd8": open(y,"wb").write(r.content); break
        time.sleep(1.5)
    raise RuntimeError("foto yok "+t)
def kirp(im,b,kat,en=1.0):
    """avKare ile aynı kural: yüz kutusunun kat katı, biraz yukarı; en: genişlik/yükseklik"""
    s=im.shape[1]/1920; b=np.array(b)*s; H,W=im.shape[:2]; fw,fh=b[2]-b[0],b[3]-b[1]; k=min(max(fw,fh)*kat,W/en if en<1 else W,H); w=k*en
    cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2-fh*.12; x=int(max(0,min(W-w,cx-w/2))); y=int(max(0,min(H-k,cy-k/2)))
    return im[y:y+int(k),x:x+int(w)]
def jpg(im,q=92): return cv2.imencode(".jpg",im,[1,q])[1].tobytes()
def olcekle(im,w,h):
    s=min(w/im.shape[1],h/im.shape[0]); return cv2.resize(im,(round(im.shape[1]*s),round(im.shape[0]*s)),interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC)
def flux(model,istem,girdi,w,h,tohum):
    if os.environ.get("SAHTE"): return cv2.resize(cv2.imread(os.environ["SAHTE"]),(w,h)),0   # yerel kuru deneme
    for d in range(4):
        f=[("prompt",(None,istem)),("width",(None,str(w))),("height",(None,str(h))),("seed",(None,str(tohum+d*1000)))]+[(f"input_image_{i}",(f"g{i}.jpg",jpg(x),"image/jpeg")) for i,x in enumerate(girdi)]
        try: r=requests.post(f"https://api.cloudflare.com/client/v4/accounts/{HESAP}/ai/run/{model}",headers={"Authorization":"Bearer "+TOKEN},files=f,timeout=120)
        except requests.RequestException as e: print("ag",type(e).__name__); continue
        girMP=sum(x.shape[0]*x.shape[1] for x in girdi)/1048576; kare=lambda a,b:-(-a//512)*-(-b//512)
        u=0.015+max(0,-(-w*h//1048576)-1)*0.002+girMP*0.002 if model==S9 else kare(w,h)*0.000287+sum(kare(x.shape[1],x.shape[0]) for x in girdi)*0.000059
        if r.ok:
            USD[0]+=u; s=r.json()["result"]["image"]; return cv2.imdecode(np.frombuffer(base64.b64decode(s),np.uint8),1),u
        print("HTTP",r.status_code,r.text[:200].replace("\n"," "))
        if "3030" in r.text: USD[0]+=u
        elif r.status_code in (400,401,403): return None,0
        time.sleep(2+3*d)
    return None,0
_s=None; _y=None
def maske(im):
    global _s
    if _s is None: _s=ort.InferenceSession(M+"/u2net_human_seg.onnx")
    x=cv2.resize(im,(320,320),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32); x=(x/x.max()-[.485,.456,.406])/[.229,.224,.225]
    m=_s.run(None,{_s.get_inputs()[0].name:x.transpose(2,0,1)[None].astype(np.float32)})[0][0,0]; m=(m-m.min())/(m.max()-m.min()); return cv2.resize(m,im.shape[1::-1])>.5
def yas(im,f):
    global _y
    if _y is None: _y=ort.InferenceSession(M+"/genderage.onnx")
    b=f[1]; s=96/(max(b[2]-b[0],b[3]-b[1])*1.5); c=(b[:2]+b[2:])/2; A=np.array([[s,0,48-c[0]*s],[0,s,48-c[1]*s]]); a=cv2.warpAffine(im,A,(96,96))[:,:,::-1].astype(np.float32)
    return float(_y.run(None,{_y.get_inputs()[0].name:a.transpose(2,0,1)[None]})[0][0][2]*100)
def govde(im,f):
    """bas: baş/boy, omuz ve bel: genişlik/boy (kollar hariç bel: gövde ortasını içeren kesintisiz parça)"""
    m=maske(im); ys=np.where(m.any(1))[0]
    if not len(ys) or f is None: return {}
    y0,y1=ys[0],ys[-1]; H=y1-y0; cx=int((f[1][0]+f[1][2])/2)
    def en(o):
        r=m[int(y0+o*H)]; 
        if not r[cx]: return 0
        a=cx; b=cx
        while a>0 and r[a-1]: a-=1
        while b<len(r)-1 and r[b+1]: b+=1
        return (b-a)/H
    return {"bas":float((f[1][3]-y0)/H),"omuz":max(en(o) for o in np.arange(.19,.27,.01)),"bel":min(en(o) for o in np.arange(.34,.44,.01)),"boydan":bool(y1<im.shape[0]-3 and y0>3)}
class Kisi:
    def __init__(s,ad):
        s.ad=ad; j=KISI[ad]; s.cins=j["cins"]; s.f=[(foto(t),b) for t,b in j["girdi"]]; s.on,g=kod(kirp(*s.f[0],2.2)); s.yas=yas(kirp(*s.f[0],2.2),g)
        s.e=[e for e in (kod(kirp(foto(t),b,2.2))[0] for t,b in j["olcu"]) if e is not None]; s.tavan=float(np.mean([benzer(s.on,e) for e in s.e]))
    def yuz(s,kat): return [olcekle(kirp(im,b,kat),504,504) for im,b in s.f]
    def genis(s): return olcekle(kirp(*s.f[0],3.6,.75),378,504)
    def olc(s,im):
        e,f=kod(im); o={"on":benzer(s.on,e),"diger":float(np.mean([benzer(e,x) for x in s.e])) if e is not None else None}
        if f is not None:
            b=f[1]; c=(b[:2]+b[2:])/2; h=(b[3]-b[1]); im2=im[max(0,int(c[1]-h)):int(c[1]+h),max(0,int(c[0]-h)):int(c[0]+h)]; _,g=kod(cv2.resize(im2,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC))
            o.update(yuzpx=float(h),yas=yas(im,f)-s.yas); o.update(govde(im,f))
        return o
def tablo(L,anahtar="v"):
    from collections import defaultdict; D=defaultdict(list)
    for r in L: D[r[anahtar]].append(r)
    al=["on","diger","yas","bas","omuz","bel","yuzpx"]; print("(bel: ortanca) %-10s %3s "%("varyant","n")+" ".join("%7s"%a for a in al))
    for v,R in D.items():
        print("%-10s %3d "%(v,len(R))+" ".join("%7.3f"%(np.median if a=="bel" else np.mean)([r[a] for r in R if r.get(a) is not None] or [np.nan]) for a in al))
def beklenen(cins,boy,kilo):
    """Bel genişliği/boy beklentisi: VKİ'den ortalama bel çevresi, elips gövde, ince tişört payı 1,5 cm"""
    v=kilo/(boy/100)**2; c=2.6*v+23 if cins=="erkek" else 2.3*v+26; return (c/3.1416*1.12+1.5)/boy
def goster(ad,im,q=72):
    """İnceleme için şifreli görsel log'a (yalnızca bu oturumdaki anahtarla açılır)"""
    open("/tmp/g.jpg","wb").write(jpg(im,q)); subprocess.run(["openssl","cms","-encrypt","-binary","-aes-256-cbc","-outform","DER","-in","/tmp/g.jpg","-out","/tmp/g.cms",K+"/acik.pem"],check=True)
    b=base64.b64encode(open("/tmp/g.cms","rb").read()).decode()
    for i in range(0,len(b),4000): print("@@"+ad+"@"+b[i:i+4000])
def serit(L,h=300): return np.hstack([cv2.resize(x,(int(x.shape[1]*h/x.shape[0]),h),interpolation=cv2.INTER_AREA) for x in L])
def bas(im,h=200):
    f=bul(im); 
    if f is None: return np.zeros((h,h,3),np.uint8)
    b=f[1]; k=(b[3]-b[1])*1.7; c=(b[:2]+b[2:])/2; y=int(max(0,c[1]-k*.55)); x=int(max(0,c[0]-k/2)); return cv2.resize(im[y:y+int(k),x:x+int(k)],(h,h),interpolation=cv2.INTER_CUBIC)
def yuzsayi(im):
    """Net yüz sayısı ve en büyük yüzün ortadan sapması: bölünmüş (iki görünümlü) çıktıyı yakalar"""
    f=bul(im); 
    if f is None: return 0,1
    b=f[1]; return (b[3]-b[1])/im.shape[0],abs((b[0]+b[2])/2/im.shape[1]-.5)
