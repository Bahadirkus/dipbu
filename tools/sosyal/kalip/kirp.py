"""python3 kirp.py <çalışma klasörü>: manken görselini tam ekrana uzatır (manken-tam.png), her ürünün en uygun fotoğrafını seçip şeridini keser (s-i.jpg, 1080 px en).
Ürünün i-0.jpg (mağazanın ilk fotoğrafı), i-1.jpg … fotoğraflarından mankensiz, bütünüyle görünen ilk kare seçilir; yoksa boydan manken karesinden, o da yoksa manken.jpg'den kesilir."""
import sys,json,glob,os,numpy as np
from PIL import Image,ImageFilter
K=sys.argv[1]+'/';V=json.load(open(K+'veri.json'))
# Manken: 1080×1920; stüdyo zemini kenarlardan uzatılır
UST=506;BOY=1230;im=Image.open(K+'manken.jpg').convert('RGB');w=round(im.width*BOY/im.height);im=im.resize((w,BOY),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2,25,2));a=np.asarray(im);sol=(1080-w)//2
b=np.pad(a,((UST,1920-UST-BOY),(sol,1080-w-sol),(0,0)),mode='edge');yum=np.asarray(Image.fromarray(b).resize((108,192),Image.BOX).filter(ImageFilter.GaussianBlur(11)).resize((1080,1920),Image.BICUBIC)).astype('f4')
g=np.zeros((1920,1080),'f4');g[UST+24:UST+BOY-24,sol+24:sol+w-24]=1;g=np.asarray(Image.fromarray((g*255).astype('u1')).filter(ImageFilter.GaussianBlur(11))).astype('f4')[...,None]/255
r=np.random.default_rng(1).normal(0,1.3,(1920,1080,1));Image.fromarray((b*g+(yum+r)*(1-g)).clip(0,255).astype('u1')).save(K+'manken-tam.png')
def incele(p):
    a=np.asarray(Image.open(p).convert('RGB')).astype('f4');h,w=a.shape[:2];t=np.linspace(0,1,w)[None,:,None];n=max(4,w//50)
    z=a[:,:n].mean(1)[:,None]*(1-t)+a[:,-n:].mean(1)[:,None]*t;m=np.abs(a-z).sum(2)>48;s=np.where(m.sum(1)>w*.012)[0];c=np.where(m.sum(0)>h*.012)[0]
    if len(s)<20 or len(c)<20:return None
    R,G,B=a[...,0],a[...,1],a[...,2];ten=((R>120)&(R-G>18)&(R-G<75)&(G-B>4)&(G-B<50)&(R-B>28)&m)
    y0,y1,x0,x1=s[0],s[-1],c[0],c[-1];bas=ten[y0:y0+max(2,int((y1-y0)*.14))].mean()/max(.01,m[y0:y0+max(2,int((y1-y0)*.14))].mean())
    return dict(a=a,m=m,y0=y0,y1=y1,x0=x0,x1=x1,tam=x0>w*.02 and x1<w*.98 and y0>h*.015 and y1<h*.985,boy=(y1-y0)/(x1-x0),bas=bas,acik=np.median(z)>215,z=np.median(z,axis=(0,1)))
def urun_mu(d,rol):   # mankensiz ürün: çevresi boş, zemini açık; giysi mankenle birlikteyken boyu eninin iki katını geçer
    if not(d and d['tam'] and d['acik']):return False
    if rol in('ayak','canta'):return True
    ust=d['m'][d['y0']:d['y0']+int((d['y1']-d['y0'])*.1)];en=ust.any(0).sum()/(d['x1']-d['x0'])
    return (d['boy']<1.45 if rol in('dis','ust') else en>.6) and en>.2 and d['bas']<.45
for i,x in enumerate(V['urunler']):
    H,T=x['h'],x['h']+x.get('ek',0);F=sorted(glob.glob(f'{K}{i}-*.jpg'),key=lambda p:int(p.split('-')[-1][:-4]));D=[(p,incele(p)) for p in F]
    sec=next(((p,d) for p,d in D if urun_mu(d,x['rol'])),None);tur='ürün'
    if not sec:
        sec=next(((p,d) for p,d in D if d and d['acik'] and d['y1']<d['a'].shape[0]*.985 and 2<d['boy']<4.5),None);tur='boydan'
        if not sec:   # mağazada uygun fotoğraf yok: parça, kombinle uyuştuğu doğrulanmış manken görselinden kesilir
            d=incele(K+'manken.jpg');tur='manken'
            if not(d and 1.8<d['boy']<4.5):sys.exit(f"HATA: {x['ad']}: uygun fotoğraf yok")
            sec=(K+'manken.jpg',d)
        d=sec[1];p={'dis':(.125,.55),'ust':(.135,.48),'alt':(.42,.95)}.get(x['rol'],(.9,1));p=(.16,p[1]) if tur=='manken' and x['rol'] in('dis','ust') else p
        if x['rol']=='alt' and d['m'][d['y0']:d['y0']+int((d['y1']-d['y0'])*.08)].any(0).sum()>.5*(d['x1']-d['x0']):p=(.02,.6)   # kare baştan değil belden başlıyor
        B=d['y1']-d['y0'];y0,y1=d['y0']+B*p[0],d['y0']+B*p[1];c=np.where(d['m'][int(y0):int(y1)].mean(0)>.2)[0];d.update(y0=y0,y1=y1,x0=c[0],x1=c[-1])
    d=sec[1];a=d['a'];h,w=a.shape[:2];gen,yuk=d['x1']-d['x0'],d['y1']-d['y0'];son=T>H
    if x['rol'] in('ayak','canta'):yer=H+(120 if son else 0);o=min(500/gen,yer*.9/yuk);u=d['y0']-(yer-yuk*o)/2/o
    else:o=min(H*1.75,540)/gen*(.72 if x['rol']=='alt' else 1);u=d['y0']-H*.09/o if tur=='ürün' else d['y0']
    if tur!='manken':a=a*(244/np.maximum(1,d['z']))   # manken görselinin rengi değişmesin
    cx=(d['x0']+d['x1'])/2;ox=725;gx,gy,gw,gh=round(cx-ox/o),round(u),round(1080/o),round(T/o)
    a=np.pad(a,((max(0,-gy),max(0,gy+gh-h)),(max(0,-gx),max(0,gx+gw-w)),(0,0)),mode='edge');gx=max(0,gx);gy=max(0,gy)
    Image.fromarray(a[gy:gy+gh,gx:gx+gw].clip(0,255).astype('u1')).resize((1080,T),Image.LANCZOS).save(f'{K}s-{i}.jpg',quality=95);print(' ',x['ad'],'|',tur,os.path.basename(sec[0]),'ölçek %.2f'%o)
