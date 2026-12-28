"""python3 varlik.py <klasör>: manken.jpg ve u<i>.jpg arka plandan kesilir → <ad>.png (kenarı temiz RGBA)"""
import sys,os,numpy as np,onnxruntime as ort
from PIL import Image,ImageFilter
from scipy import ndimage as nd
K=sys.argv[1]+'/';M=np.array([.485,.456,.406]);D=np.array([.229,.224,.225])
o=ort.SessionOptions();o.enable_cpu_mem_arena=False;o.enable_mem_pattern=False
def calis(s,x):return s.run(None,{s.get_inputs()[0].name:((x-M)/D).transpose(2,0,1)[None].astype('f4')})[-1]
imgs={}
for n in ['manken.jpg']+[f'u{i}.jpg' for i in range(6) if os.path.exists(f'{K}u{i}.jpg')]:
    im=Image.open(K+n).convert('RGB')
    if im.height>2000:im=im.resize((round(im.width*2000/im.height),2000),Image.LANCZOS)
    if n=='manken.jpg' and im.height<1500:im=im.resize((im.width*2,im.height*2),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6,70,2))   # yakın planda net kalsın
    imgs[n]=im
s=ort.InferenceSession(os.environ.get('MODEL','md')+'/birefnet.onnx',o,providers=['CPUExecutionProvider']);al={}
for n,im in imgs.items():
    y=calis(s,np.asarray(im.resize((1024,1024),Image.LANCZOS))/255.)[0,0];y=1/(1+np.exp(-y))
    al[n]=np.asarray(Image.fromarray(y.astype('f4')).resize(im.size,Image.BICUBIC)).clip(0,1);print(n,im.size,flush=True)
del s
for n,im in imgs.items():
    a=al[n];c=np.asarray(im).astype('f4');H,W=a.shape;ad=n[:-4];olc=H/1024
    mp=K+ad+'-m.png'
    if os.path.exists(mp):   # giysi maskesi: dış kenar kesimden, el ve başka giysiyle sınır maskeden gelir
        g=np.asarray(Image.open(mp).convert('L').resize((W,H),Image.BICUBIC)).astype('f4')/255;g=nd.binary_fill_holes(g>.5) if g.mean()>.1 else g>.5;g=nd.binary_opening(g,iterations=round(3*olc));g=(nd.gaussian_filter(g.astype('f4'),3.2*olc)-.42)/.22;a=np.minimum(a,g.clip(0,1))
    # kenar: hafif içeri al, dış piksellere içerideki rengi yay (açık hale kalmaz)
    ic=a>.97;ic=nd.binary_erosion(ic,iterations=max(1,round(1.6*olc)));ix=nd.distance_transform_edt(~ic,return_distances=False,return_indices=True);dis=c[ix[0],ix[1]]
    y=nd.gaussian_filter(dis,(1.2*olc,1.2*olc,0));k=ic[...,None];c2=np.where(k,c,y)
    a2=((nd.gaussian_filter(a,.7*olc)-.55)/.4).clip(0,1)
    ys,xs=np.where(a2>.1);kt=(max(0,xs.min()-6),max(0,ys.min()-6),min(W,xs.max()+7),min(H,ys.max()+7))
    if ad=='manken':import json;json.dump([float(v/H) for v in kt],open(K+'manken-yer.json','w'))   # fotoğraf yüksekliğine oranla
    Image.fromarray(np.dstack([c2,a2*255]).clip(0,255).astype('u1'),'RGBA').crop(kt).save(K+ad+'.png')
    print(ad,kt,flush=True)
