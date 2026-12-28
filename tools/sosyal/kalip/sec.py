"""python3 sec.py <klasör>: her ürün için en uygun mağaza fotoğrafını seçer, giysiyi mankenden ayırır → u<i>.jpg + u<i>-m.png (maske; ayakkabıda yok, varlik.py keser).
Uygun fotoğraf yoksa (üst parçanın yalnız giyilmiş fotoğrafı varsa, pantolonun beli üst giysinin altında kalmışsa) kombin.json'a "manken" yazar: parça, kombinle uyuştuğu denetlenmiş manken görselinden kesilir (ayir.py)."""
import sys,json,glob,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
from gozler import kutu,maske,soru
K=sys.argv[1]+'/';V=json.load(open(K+'kombin.json'))
def bel(m):   # pantolonun beli tam mı: üstteki en dar yerin kalçaya oranı (düz pantolonda yaklaşık 0,9; üst giysi örtmüşse 0,6 ve altı)
    ys=np.where(m.any(1))[0];g=m.sum(1)[ys.min():ys.max()+1];n=len(g);return g[int(n*.015):int(n*.12)].min()/max(1,np.median(g[int(n*.16):int(n*.24)]))
for i,x in enumerate(V['urunler']):
    F=sorted(glob.glob(f'{K}{i}-*.jpg'),key=lambda p:int(p.split('-')[-1][:-4]));q=soru(x);S=[]
    for n,p in enumerate(F):
        im=Image.open(p).convert('RGB');w,h=im.size;g,k=kutu(im,q);m=maske(im,k)>0;L,c=nd.label(m)
        if not c:continue
        b=nd.sum(m,L,range(1,c+1));m=L==b.argmax()+1;a=m.mean();ys,xs=np.where(m);kenar=(m[:4].mean()+m[-4:].mean()+m[:,:4].mean()+m[:,-4:].mean());hull=a*w*h/((np.ptp(xs)+1)*(np.ptp(ys)+1))
        uz=(np.ptp(ys)+1)/(np.ptp(xs)+1);ideal={'dis':1.05,'ust':1.0,'alt':2.2}.get(x['rol'],.7);puan=g*1.0-min(1,kenar*3)+.6*min(1,np.sqrt(a)*1.6)-.35*abs(np.log(uz/ideal))-.03*n+.3*hull
        kisi=kutu(im,'person')[0] if x['rol'] in('dis','ust') else 1 if x['rol']=='alt' else 0;puan+=.5*(kisi<.86)   # mankensiz ürün fotoğrafı öne geçer
        eksik=x['rol']=='alt' and bel(m)<.72;puan-=.5*eksik;S.append((puan,p,m,kisi>=.86 if x['rol'] in('dis','ust') else eksik));print(' ',os.path.basename(p),q,'güven %.2f kenar %.2f alan %.2f oran %.2f doluluk %.2f kişi %.2f → %.2f'%(g,kenar,a,uz,hull,kisi,puan),flush=True)
    if not S:sys.exit('HATA: '+x['ad']+': uygun fotoğraf yok')
    s=max(S,key=lambda t:t[0]);x['manken']=bool(s[3])
    for e in('.jpg','-m.png','.png','.z'):
        if os.path.exists(f'{K}u{i}{e}'):os.remove(f'{K}u{i}{e}')
    if x['manken']:print(x['ad'],'→ mağazada uygun fotoğraf yok, manken görselinden kesilir');continue
    Image.open(s[1]).convert('RGB').save(f'{K}u{i}.jpg',quality=97);Image.fromarray((s[2]*255).astype('u1')).save(f'{K}u{i}-m.png');print(x['ad'],'→',os.path.basename(s[1]))
json.dump(V,open(K+'kombin.json','w'),ensure_ascii=False,indent=1)
