import cv2, numpy as np, onnxruntime as ort, os
M=os.environ.get('MODEL','/tmp/model')
o=ort.SessionOptions(); o.intra_op_num_threads=4
D=ort.InferenceSession(M+'/det_10g.onnx',o); R=ort.InferenceSession(M+'/w600k_r50.onnx',o)
REF=np.array([[38.2946,51.6963],[73.5318,51.5014],[56.0252,71.7366],[41.5493,92.3655],[70.7299,92.2041]],np.float32)
def bul(im,esik=.5):
    s=640/max(im.shape[:2]); r=cv2.resize(im,None,fx=s,fy=s); b=np.zeros((640,640,3),np.uint8); b[:r.shape[0],:r.shape[1]]=r
    x=((b[:,:,::-1].astype(np.float32)-127.5)/128).transpose(2,0,1)[None]
    c=D.run(None,{D.get_inputs()[0].name:x}); L=[]
    for i,st in enumerate((8,16,32)):
        sc,bb,kp=c[i].ravel(),c[i+3].reshape(-1,4)*st,c[i+6].reshape(-1,10)*st; n=640//st
        g=np.stack(np.mgrid[:n,:n][::-1],-1).reshape(-1,2)*st; g=np.repeat(g,2,0)
        for j in np.where(sc>esik)[0]:
            L.append((sc[j],np.r_[g[j]-bb[j,:2],g[j]+bb[j,2:]]/s,(kp[j].reshape(5,2)+g[j])/s))
    return max(L,key=lambda t:t[0]*(t[1][2]-t[1][0])) if L else None
def kod(im):
    f=bul(im)
    if f is None: return None,None
    A,_=cv2.estimateAffinePartial2D(f[2].astype(np.float32),REF,method=cv2.LMEDS)
    a=cv2.warpAffine(im,A,(112,112)); x=((a[:,:,::-1].astype(np.float32)-127.5)/127.5).transpose(2,0,1)[None]
    e=R.run(None,{R.get_inputs()[0].name:x})[0][0]; return e/np.linalg.norm(e),f
def benzer(a,b): return None if a is None or b is None else float(a@b)
