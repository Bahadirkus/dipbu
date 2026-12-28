"""Mağaza tanıtımı için Kendinde gör örneği. Yüzler üretilmiştir, var olan bir kişi değildir (yetişkin). Avatar ve kombin gerçek Worker koduyla,
uygulamanın kullandığı model ve tarifle çizilir (../avatar-olcum/gercek.mjs); canlı sunucuya hiçbir şey yazılmaz. Koşu başına yaklaşık 0,17 $."""
import os,sys; os.environ["KISILER"]="yok"; B=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,B+"/../avatar-olcum")
from ortak import *
D="/tmp/mg"; os.makedirs(D,exist_ok=True); G=json.load(open(B+"/kombinler.json"))   # günün kombininden alınan ürünler (mnk alanı)
KISI=[dict(ad="kadin",cins="kadin",boy=170,kilo=62,gun=["2026-12-25","2026-12-27"],t="a fictional woman in her early thirties with shoulder-length wavy dark brown hair, brown eyes, light olive skin and a few freckles"),
      dict(ad="erkek",cins="erkek",boy=181,kilo=78,gun=["2026-12-26"],t="a fictional man in his mid thirties with short dark hair, trimmed short beard, brown eyes and light olive skin")]
def bastir(ad,y):
    b=base64.b64encode(open(y,"rb").read()).decode()
    for i in range(0,len(b),4000): print("@@"+ad+"@"+b[i:i+4000])
TUR=int(os.environ.get("TUR") or 3)   # aynı kişiyle kaç ayrı avatar denemesi (her biri 2 aday, yaklaşık 0,035 $)
IS=[]; Y=B+"/yuz"; H=sorted({f.split("_")[0] for f in os.listdir(Y)}) if os.path.isdir(Y) else []
if H:   # hazır (üretilmiş) yüz varsa yeniden üretilmez: yalnız avatar ve bütün kombinler, yaklaşık 0,05 $
    for k in KISI:
        if k["ad"] in H:
            for j in range(4): cv2.imwrite(f"{D}/{k['ad']}_g{j}.jpg",cv2.imread(f"{Y}/{k['ad']}_g{j}.jpg"),[1,95])
            for t in range(TUR): IS.append(dict(ad=k["ad"]+"%d"%t,aday=t%2,cins=k["cins"],boy=k["boy"],kilo=k["kilo"],kareler=[f"{D}/{k['ad']}_g{j}.jpg" for j in range(4)],kombinler=[v for g,v in G.items() if "-"+k["cins"] in g]))
    KISI=[]
for n,k in enumerate(KISI):
    ist="Casual front-camera phone photograph of "+k["t"]+". Head and shoulders, looking straight at the camera, neutral relaxed face, eyes open, mouth closed. Plain light grey t-shirt, plain light wall, soft even daylight, natural skin texture. One person only."
    on,_=flux(S9,ist,[],864,1152,4100+n)
    if on is None or bul(on) is None: print(k["ad"],"yüz üretilemedi"); continue
    yan=[]
    for yon in ("right","left"):
        im,_=flux(S9,"The same person as in image 1, same hair, same clothes, same wall and light, head turned about 35 degrees to the "+yon+" side of the image, eyes looking in the same direction. Head and shoulders phone photograph.",[olcekle(on,504,504)],864,1152,4200+n)
        yan.append(im if im is not None and bul(im) is not None else on)
    y=[]
    for j,im in enumerate([on]+yan):
        b=bul(im)[1]; f=f"{D}/{k['ad']}_g{j}.jpg"; h=max(b[2]-b[0],b[3]-b[1])*1.9; h=min(h,*im.shape[:2]); cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2-(b[3]-b[1])*.12
        x0=int(max(0,min(im.shape[1]-h,cx-h/2))); y0=int(max(0,min(im.shape[0]-h,cy-h/2))); cv2.imwrite(f,cv2.resize(im[y0:y0+int(h),x0:x0+int(h)],(660,660),interpolation=cv2.INTER_AREA),[1,90]); y.append(f)
    f=f"{D}/{k['ad']}_g3.jpg"; cv2.imwrite(f,olcekle(on,378,504),[1,90]); y.append(f)
    IS.append(dict(ad=k["ad"],cins=k["cins"],boy=k["boy"],kilo=k["kilo"],kareler=y,kombinler=[G[g+"-"+k["cins"]] for g in k["gun"]]))
json.dump(IS,open(D+"/is.json","w")); r=subprocess.run(["node",B+"/../avatar-olcum/gercek.mjs",D+"/is.json",D+"/o"],capture_output=True,text=True); print(r.stdout[-3000:],r.stderr[-600:]); print("yüz üretimi $%.3f"%USD[0])
for f in sorted(os.listdir(D))+["o/"+x for x in sorted(os.listdir(D+"/o"))]:
    if f.endswith(".jpg") and not f.startswith("o/i"): im=cv2.imread(D+"/"+f); e=kod(im)[0]; a=cv2.imread(D+"/"+f.split("/")[-1].split("_")[0].rstrip("0123456789")+"_g0.jpg"); print(f,im.shape,"benzerlik",benzer(kod(a)[0],e)); os.environ.get("SAHTE") or bastir(f.replace("/","-"),D+"/"+f)
