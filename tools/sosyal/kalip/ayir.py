"""python3 ayir.py W: manken.png'deki (varlik.py çıktısı) giysileri tek tek ayırır → g<i>.png, konumlar ayir.json. Mağazada düz fotoğrafı olmayan üstün yakası içeriden kapatılır."""
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
from gozler import kutu,maske,soru
K=sys.argv[1]+'/';V=json.load(open(K+'kombin.json'))
M0=Image.open(K+'manken.png');A=np.asarray(M0).astype('f4');H,W=A.shape[:2];bg=Image.new('RGB',(W+200,H+80),(236,236,238));bg.paste(M0,(100,40),M0);R={}
hepsi=[]
for i,x in enumerate(V['urunler']):
    q='shoes' if x['rol']=='ayak' else soru(x)
    g,k=kutu(bg,q);m=maske(bg,k)
    if x['rol']=='ayak':k=np.array([k[0],max(k[1],(H+80)*.8),k[2],k[3]]);m=np.maximum(m,-9)
    m=m[40:40+H,100:100+W];hepsi.append(m);print(x['ad'],q,'%.2f'%g,k.round())
for i,x in enumerate(V['urunler']):
    m=hepsi[i]>0
    if x['rol']=='ayak' and not any(y['rol']=='alt' and 'etek' not in y['ad'] for y in V['urunler']):m&=A[...,3]>128   # etek ve elbisede bacak ayakkabıya katılmasın
    elif x['rol']=='ayak':
        # pantolon dışında kalan en alttaki kısım
        alt=max((h for j,h in enumerate(hepsi) if V['urunler'][j]['rol']=='alt'),key=lambda h:(h>0).sum());ys=np.where((alt>0).any(1))[0];m=(A[...,3]>128)&~nd.binary_dilation(alt>0,iterations=2);m[:int(ys.max()-H*.03)]=0
    else:
        L,c=nd.label(m);b=nd.sum(m,L,range(1,c+1));print('  bilesen',np.sort(b)[::-1][:4]);m=np.isin(L,[j+1 for j in range(c) if b[j]>(.2 if x['rol']=='dis' else .999)*b.max()]);acik=x['rol']=='dis' and (b>.2*b.max()).sum()>1
        m=nd.binary_fill_holes(m)&(A[...,3]>20)
    m=nd.binary_opening(m,iterations=7 if x['rol']=='ayak' else 3)
    if x['rol']=='alt':   # ellerin böldüğü dış kenar: kalçadan dize dış hat dışbükey tamamlanır
        ys=np.where(m.any(1))[0];t,d=ys.min(),ys.max();ys=np.arange(t,int(t+(d-t)*.6));L=np.array([np.argmax(m[y]) for y in ys]);Rk=np.array([W-1-np.argmax(m[y][::-1]) for y in ys])
        def zarf(v):   # alt dışbükey zarf
            h=[]
            for p in zip(ys,v):
                while len(h)>1 and (h[-1][1]-h[-2][1])*(p[0]-h[-2][0])>=(p[1]-h[-2][1])*(h[-1][0]-h[-2][0]):h.pop()
                h.append(p)
            return np.interp(ys,*zip(*h))
        u=int(len(ys)*.24);zl,zr=zarf(L)[u],-zarf(-Rk)[u]   # üst giysinin örttüğü bel köşeleri düz bel olarak tamamlanır
        ZL,ZR=zarf(L),-zarf(-Rk);y_=np.arange(len(ys));ZL=np.where(y_<u,np.minimum(ZL,zl+(u-y_)*.16),ZL);ZR=np.where(y_<u,np.maximum(ZR,zr-(u-y_)*.16),ZR)
        for y,l,q in zip(ys,ZL,ZR):
            o=np.argmax(m[y]),W-1-np.argmax(m[y][::-1]);m[y,int(round(l)):o[0]+1]=1;m[y,o[1]:int(round(q))+1]=1
        m=nd.binary_fill_holes(m)
        A[...,3]=np.where(m&(A[...,3]<250),255,A[...,3])
        dolgu=hepsi[i]>0
    a=((nd.gaussian_filter(m.astype('f4'),2.2)-.4)/.35).clip(0,1)*A[...,3]/255
    ic=nd.binary_erosion((a>.95)&(dolgu if x['rol']=='alt' else True),iterations=4 if x['rol']=='alt' else 3);ix=nd.distance_transform_edt(~ic,return_distances=False,return_indices=True);c=np.where(ic[...,None],A[...,:3],nd.gaussian_filter(A[...,:3][ix[0],ix[1]],(1.5,1.5,0)))
    if x['rol']=='dis' and acik:   # önü açık dış giyim: iki yarının arası koyu astarla kapanır
        s=a>.5;xs=np.where(s.any(0))[0];orta=(xs.min()+xs.max())//2;yar=int((xs.max()-xs.min())*.24);ust=np.array([np.argmax(s[:,j]) if s[:,j].any() else 9999 for j in range(W)])
        l=orta-yar+np.argmin(ust[orta-yar:orta]);r=orta+np.argmin(ust[orta:orta+yar]);renk=np.median(c[s],0);doku=np.zeros((H,W),'f4');gol=np.zeros((H,W),'f4')
        kenar={}
        for y in range(min(ust[l],ust[r]),H):
            p=np.where(s[y,:orta+1])[0];q=np.where(s[y,orta:])[0]
            if len(p) and len(q):kenar[y]=(p.max(),q.min()+orta)
        gov=[y for y in kenar if kenar[y][1]-kenar[y][0]<(xs.max()-xs.min())*.55];dip=max(gov)-int(H*.006)
        for y in kenar:
            if y>dip:continue
            p,q=kenar[y];j=np.arange(p,q+1);t=((j-l)/(r-l)).clip(0,1);y0=ust[l]*(1-t)+ust[r]*t+H*.0085*4*t*(1-t);doku[y,p:q+1]=(y>=y0);u=np.minimum(j-p,q-j);gol[y,p:q+1]=.5+.2*(1-np.exp(-u/14.))+.05*np.sin(y*2*np.pi/95)
        doku=nd.gaussian_filter(doku,1.2);d=doku*(1-a);c=np.where((a+d)[...,None]>.001,(c*a[...,None]+renk*gol[...,None]*d[...,None])/np.maximum(a+d,.001)[...,None],c);a=np.maximum(a,a+d)
    elif x['rol'] in('ust','dis'):   # yaka içi: arka yakanın koyu iç yüzü
        s=a>.5;xs=np.where(s.any(0))[0];orta=(xs.min()+xs.max())//2;ust=np.array([np.argmax(s[:,j]) if s[:,j].any() else 9999 for j in range(W)]);yar=int((xs.max()-xs.min())*.24)
        l=orta-yar+np.argmin(ust[orta-yar:orta]);r=orta+np.argmin(ust[orta:orta+yar]);renk=np.median(c[s],0);print('  yaka',l,r,ust[l],ust[r],ust[orta])
        if ust[orta]-min(ust[l],ust[r])>12:
            doku=np.zeros((H,W),'f4')
            for j in range(l+2,r-1):
                t=(j-l)/(r-l);y0=ust[l]*(1-t)+ust[r]*t+H*.0085*4*t*(1-t);y1=ust[j]+6
                if y1>y0:doku[int(y0):int(y1),j]=1
            doku=nd.gaussian_filter(doku,1.2);yy=np.arange(H)[:,None]-ust[l];gol=np.clip(.62-.0022*yy,.42,.62)
            bant=np.zeros((H,W),'f4')
            for j in range(l+2,r-1):
                t=(j-l)/(r-l);y0=ust[l]*(1-t)+ust[r]*t+H*.0085*4*t*(1-t);bant[int(y0):int(y0+H*.012),j]=.16
            jj=np.arange(W)[None];kab=1+.05*np.sin(jj*2*np.pi/7);rk=renk*((gol+nd.gaussian_filter(bant,1))*kab)[...,None]
            d=doku*(1-a);c=np.where((a+d)[...,None]>.001,(c*a[...,None]+rk*d[...,None])/np.maximum(a+d,.001)[...,None],c);a=np.maximum(a,a+d)
    ys,xs=np.where(a>.1);b=(int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1));Image.fromarray(np.dstack([c,a*255]).clip(0,255).astype('u1'),'RGBA').crop(b).save(f'{K}g{i}.png');R[i]=b
json.dump({'W':W,'H':H,'k':R},open(K+'ayir.json','w'))
