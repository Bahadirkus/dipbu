"""python3 kurgu.py W SESLER: gün adına göre açılış kaydını (acilis-<gun>.*) ve kapanış kaydını (kapanis.*) bulur, süreleri ölçer → W/veri.json (zamanlar vuruş) ve W/ses.wav (müzik + konuşma). Kayıt yoksa durur; SESLER verilmezse yalnız müzik."""
import sys,json,glob,os,subprocess,wave,numpy as np
from scipy import signal
K,S=sys.argv[1]+'/',(sys.argv+[''])[2];B=.52151;H=48000;BAS=0;buras=os.path.dirname(os.path.abspath(__file__))
J=json.load(open(K+'kombin.json'));n=len(J['urunler']);gun=J['tarih'].split()[-1].lower().translate(str.maketrans('çşığüö','csiguo'))
def oku(ad):
    f=glob.glob(f'{S}/{ad}.*')
    if not f:sys.exit(f'HATA: ses kaydı yok: {S}/{ad}')
    y=np.frombuffer(subprocess.run([os.environ.get('FFMPEG','ffmpeg'),'-v','error','-i',f[0],'-ac','1','-ar',str(H),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').astype('f8');e=zarf(y);i=np.where(e>e.max()*.012)[0];y=y[max(0,i[0]-int(.03*H)):i[-1]+int(.12*H)].copy();y[-2400:]*=np.linspace(1,0,2400)
    y=signal.sosfiltfilt(signal.butter(2,85,'high',fs=H,output='sos'),y);e=zarf(y);g=.135/np.sqrt((y[e>e.max()*.12]**2).mean());return np.tanh(y*g/.8)*.8   # konuşma yaklaşık -15 LUFS
def zarf(y):return np.sqrt(np.convolve(y*y,np.ones(960)/960,'same'))
def cumle(y,k):   # en uzun k-1 sessizlikten cümle başları (sn)
    s=zarf(y)<.012;d=np.diff(np.r_[0,s,0].astype(int));a,b=np.where(d==1)[0],np.where(d==-1)[0];q=[(e-c,e) for c,e in zip(a,b) if c>H*.3 and e<len(y)-H*.3];q=sorted(sorted(q)[::-1][:k-1],key=lambda v:v[1])
    if len(q)<k-1:sys.exit('HATA: kapanış kaydında cümle araları bulunamadı')
    print('cümle araları',[round(v[0]/H,2) for v in q]);k=[0]+[v[1]-int(.04*H) for v in q];e=[v[1]-v[0]+int(.05*H) for v in q]+[len(y)];return [y[a:b]*np.r_[np.linspace(0,1,480),np.ones(max(0,b-a-1440)),np.linspace(1,0,960)] for a,b in zip(k,e)]   # cümleler ayrı ayrı yerleştirilir
sesler=[];GIT=4;AC=.12
if S:
    a=oku('acilis-'+gun);sesler.append((AC,a));GIT=max(4,min(5,int(np.ceil((AC+len(a)/H-.45)/B))))   # ürünler, cümle biterken ayrılmaya başlar
DON=GIT+n+2.4;T1=DON+3.3+.3*(n-3);C=cumle(oku('kapanis-odeme'),3) if S else [np.zeros(int(v*H)) for v in(1.5,2.3,3.)];u=[len(c)/H/B for c in C]
# T1 "Tümünü sepete ekle", T2 "Ödemeye geç", BT ödeme açıldı, UZ kapanış
T2=T1+max(2.1,u[0]-.1);BT=T2+max(3.7,u[1]*.8);UZ=max(BT+1.5,T2+.25+u[1]);t=[T1*B,(T2+.25)*B,(UZ+1.9)*B];h=[UZ+2.35,UZ+2.8,UZ+2.8+u[2]*.33];bit=t[2]+len(C[2])/H+.2
if S:sesler+=list(zip(t,C))
son=round(float(np.ceil(bit/B)*B+.03),3);sure=round(son+1.12,2);json.dump(dict(GIT=GIT,DON=round(DON,2),UZ=round(UZ,2),T1=round(T1,2),T2=round(T2,2),BT=round(BT,2),h=[round(float(v),3) for v in h],son=son,sure=sure),open(K+'veri.json','w'));print(open(K+'veri.json').read())
kal=buras+'/ses.py';muz=buras+'/muzik/dimension.mp3'   # dosya kullanılan bölümden başlar (muzik.json)
subprocess.run([sys.executable,kal,muz,str(BAS),str(son),str(sure),str(B),K+'muzik.wav'],check=True);w=wave.open(K+'muzik.wav');z=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768.;N=len(z)
if sesler:   # konuşurken müzik yumuşakça kısılır, konuşma bandı biraz daha açılır
    hed=np.zeros(N);v=np.zeros(N)
    for t,y in sesler:i=int(t*H);j=min(N,i+len(y));v[i:j]+=y[:j-i];hed[max(0,i-int(.10*H)):min(N,j+int(.05*H))]=1
    u=np.hanning(int(.36*H));u/=u.sum();k=np.convolve(hed,u,'same')[:,None];orta=signal.sosfiltfilt(signal.butter(1,[900,4200],'band',fs=H,output='sos'),z,axis=0)
    kis=z*.40-orta*.14;q=(v!=0);es=10**((10*np.log10((v[q&(np.abs(v)>.01)]**2).mean()/(kis[q]**2).mean())-12)/20);kis=kis*np.clip(es,.5,1);z=z*(1-k)+kis*k+v[:,None];p=np.abs(z).max()
    if p>.89:z=np.where(np.abs(z)<.6,z,np.sign(z)*(.6+.28*np.tanh((np.abs(z)-.6)/.28)))
    m=int(sesler[0][0]*H);q=v!=0;print('konuşma/müzik farkı dB: %.1f'%(10*np.log10((v[q]**2).mean()/(kis[q]**2).mean())))
w=wave.open(K+'ses.wav','wb');w.setparams((2,2,H,0,'NONE',''));w.writeframes((z*32767).clip(-32767,32767).astype('<i2').tobytes())
