"""Fotoğrafta aranan giysiyi bulur (kutu) ve ayırır (maske). Modeller: MODEL klasörü (modeller.js)."""
import os,numpy as np,onnxruntime as ort
from PIL import Image
MD=os.environ.get('MODEL','md')+'/';M=np.array([.485,.456,.406]);D=np.array([.229,.224,.225])
SOR={'mont':'coat','ceket':'jacket','triko':'sweater','sweat':'sweatshirt','gomlek':'shirt','tisort':'t-shirt','pantolon':'pants','elbise':'dress','bluz':'blouse','yelek':'vest','ayakkabi':'shoe','bot':'boot','canta':'bag'}
# Modelin sözlüğündeki kelime numaraları (tokenizer.json'dan; başka kelime aranmaz)
KELIME={'coat':[5435],'jacket':[6598],'sweater':[14329],'sweatshirt':[28095],'shirt':[3797],'t-shirt':[1056,1011,3797],'pants':[6471],'dress':[4377],'blouse':[18149],'vest':[17447],'shoe':[10818],'boot':[9573],'bag':[4524],'shoes':[6007],'skirt':[9764],'clothes':[4253],'person':[2711]}
o=ort.SessionOptions();o.enable_cpu_mem_arena=False;dino=ort.InferenceSession(MD+'dino.onnx',o);enc=ort.InferenceSession(MD+'vision_encoder.onnx',o);dec=ort.InferenceSession(MD+'prompt_encoder_mask_decoder.onnx',o)
def soru(x):return 'skirt' if x['rol']=='alt' and 'etek' in x['ad'] else SOR.get(x['p'],'clothes')
def kutu(im,q):
    w,h=im.size;s=max(w,h);p=Image.new('RGB',(s,s),(255,255,255));p.paste(im,(0,0));x=((np.asarray(p.resize((800,800),3))/255.-M)/D).transpose(2,0,1)[None].astype('f4');e=[101,*KELIME[q],1012,102];n=len(e)
    l,b=dino.run(None,dict(pixel_values=x,input_ids=np.array([e]),token_type_ids=np.zeros((1,n),'i8'),attention_mask=np.ones((1,n),'i8'),pixel_mask=np.ones((1,800,800),'i8')));c=1/(1+np.exp(-l[0].clip(-50,50)));c=c.max(1);i=c.argmax();cx,cy,bw,bh=b[0][i]*s
    return c[i],np.array([cx-bw/2,cy-bh/2,cx+bw/2,cy+bh/2]).clip(0,[w,h,w,h])
def maske(im,k):
    w,h=im.size;x=((np.asarray(im.resize((1024,1024),3))/255.-M)/D).transpose(2,0,1)[None].astype('f4');E=enc.run(None,{'pixel_values':x});b=(k/[w,h,w,h]*1024).astype('f4')[None,None]
    iou,m,_=dec.run(None,{'input_points':np.zeros((1,1,0,2),'f4'),'input_labels':np.zeros((1,1,0),'i8'),'input_boxes':b,**{f'image_embeddings.{i}':E[i] for i in range(3)}})
    j=iou[0,0].argmax();return np.asarray(Image.fromarray(m[0,0,j].astype('f4')).resize((w,h),Image.BICUBIC))
