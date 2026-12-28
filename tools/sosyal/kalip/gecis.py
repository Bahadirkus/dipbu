"""python3 gecis.py W: mankendeki giysiden mağaza fotoğrafına biçim geçişi. Her satırda dış hatlar (pantolonda paça araları da) eşlenir → f<i>-<0..9>.png"""
import sys,json,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
K=sys.argv[1]+'/';V=json.load(open(K+'kombin.json'))['urunler'];Wc,Hc,N=640,1100,10
def hazir(f,alt):
    a=np.asarray(Image.open(f).convert('RGBA').resize((Wc,Hc),Image.LANCZOS)).astype('f4')/255;a[...,:3]*=a[...,3:];s=a[...,3]>.5;L=np.zeros(Hc);R=np.ones(Hc)*Wc;il=np.full(Hc,np.nan);ir=il.copy()
    for y in range(Hc):
        x=np.where(s[y])[0]
        if len(x):
            L[y],R[y]=x[0],x[-1]+1
            if alt:
                d=np.diff(x);k=d.argmax() if len(d) else 0
                if len(d) and d[k]>3 and .2<((x[k]+x[k+1])/2-x[0])/(x[-1]-x[0]+1)<.82:il[y],ir[y]=x[k]+1,x[k+1]
    ok=np.where(s.sum(1)>Wc*.12)[0];yy=np.arange(Hc);L,R=[np.interp(yy,ok,z[ok]) for z in(L,R)];c=None
    if alt:
        v=~np.isnan(il);v=nd.binary_closing(v,iterations=25);son=np.where(v)[0].max() if v.any() else 0;i=np.where(~v[:son+1])[0];c=(i.max()+1) if len(i) else None
        if c is not None and(c>Hc*.8 or son<Hc*.75):c=None
        if c is not None:
            g=R-L;k=np.where(~np.isnan(il))[0].max();h=np.median(g[k-150:k-60]);d=np.where((g[k-60:k+1]<h*.93)|np.isnan(il[k-60:k+1]))[0];k=k-60+(d.min() if len(d) else 60)-6;L[k:],R[k:],il[k:],ir[k:]=L[k],R[k],il[k],ir[k]
            m=~np.isnan(il);y=np.arange(Hc);il=np.interp(y,y[m],il[m]);ir=np.interp(y,y[m],ir[m]);il,ir=[nd.gaussian_filter1d(z,4) for z in(il,ir)]
    return a,nd.gaussian_filter1d(L,4),nd.gaussian_filter1d(R,4),il,ir,c
for i,x in enumerate(V):
    if x['rol']=='ayak' or x.get('manken') or not os.path.exists(K+f'g{i}.png') or(x['rol']=='ust' and V[0]['rol']=='dis'):continue
    alt=x['rol']=='alt' and 'etek' not in x['ad'];A=hazir(K+f'g{i}.png',alt);B=hazir(K+f'u{i}.png',alt);cift=alt and A[5] and B[5];print(x['ad'],'paça ayrımı',A[5],B[5])
    for n in range(N):
        t=(n+1)/(N+1);t=t*t*(3-2*t);y=np.arange(Hc).astype('f4')
        if cift:c=A[5]*(1-t)+B[5]*t;Y=[np.interp(y,[0,c,Hc-1],[0,q[5],Hc-1]) for q in(A,B)]
        else:Y=[y,y];c=Hc+1
        S=[[np.interp(Y[j],np.arange(Hc),q[k]) if q[k] is not None else None for k in(1,2,3,4)] for j,q in enumerate((A,B))]
        T=[S[0][k]*(1-t)+S[1][k]*t for k in range(4)];X=np.arange(Wc)[None].repeat(Hc,0).astype('f4');o=[]
        for j,q in enumerate((A,B)):
            L,R,il,ir=[v[:,None] if v is not None else None for v in S[j]];l,r,tl,tr=[v[:,None] for v in T];sx=L+(X-l)*(R-L)/np.maximum(r-l,1);sx=np.where(X<l,L+(X-l),np.where(X>r,R+(X-r),sx))
            if cift:
                z=np.where(X<l,L+(X-l),np.where(X<tl,L+(X-l)*(il-L)/np.maximum(tl-l,1),np.where(X<tr,il+(X-tl)*(ir-il)/np.maximum(tr-tl,.5),np.where(X<r,ir+(X-tr)*(R-ir)/np.maximum(r-tr,1),R+(X-r)))));w=np.clip((y[:,None]-c)/26,0,1);sx=sx*(1-w)+z*w
            o.append(np.dstack([nd.map_coordinates(q[0][...,k],[Y[j][:,None].repeat(Wc,1),sx],order=1,cval=0) for k in range(4)]))
        m=o[0]*(1-t)+o[1]*t;m=m*(np.clip(X-T[0][:,None]+3,0,1)*np.clip(T[1][:,None]+3-X,0,1))[...,None];al=m[...,3:];m[...,:3]=np.where(al>.004,m[...,:3]/np.maximum(al,.004),0);m[...,3:]=np.clip((al-.5)*4+.5,0,1);Image.fromarray((m.clip(0,1)*255).astype('u1'),'RGBA').save(K+f'f{i}-{n}.png')
