"""python3 ses.py <parça.mp3> <başlangıç sn> <son vuruş sn> <süre sn> <vuruş sn> <çıktı.wav>
Parçayı başlangıçtan keser. Son vuruş çalınır ve salon yankısıyla söner; müzik birden kesilmez. Başka ses eklenmez."""
import os,sys,subprocess,wave,numpy as np
f,b,son,sure,vr,c=sys.argv[1],*map(float,sys.argv[2:6]),sys.argv[6];H=48000
y=np.frombuffer(subprocess.run([os.environ.get('FFMPEG','ffmpeg'),'-v','error','-i',f,'-af',f'atrim=start={b}:duration={son+1.5},asetpts=PTS-STARTPTS','-ac','2','-ar',str(H),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').reshape(-1,2).astype('f8')
N=int(sure*H);t=np.arange(len(y))/H;kuru=np.clip(1-(t-son-.16)/.3,0,1)**2   # son vuruş kendi gövdesiyle kalır
gir=np.clip((t-(son-2*vr))/(2*vr),0,1)**2*np.clip(1-(t-son-.16)/.12,0,1)      # yankı son iki vuruşta yavaşça açılır
r=np.random.default_rng(3);L=int(1.9*H);q=np.arange(L)/H;ir=r.standard_normal((L,2))*np.exp(-q*2.9)[:,None]*np.clip(q/.012,0,1)[:,None]
F=np.fft.rfftfreq(L,1/H);ir=np.fft.irfft(np.fft.rfft(ir,axis=0)*(1/np.sqrt(1+(F/3800)**4)*(F/220)**2/(1+(F/220)**2))[:,None],L,axis=0);ir/=np.sqrt((ir**2).sum(0))
M=1<<int(np.ceil(np.log2(len(y)+L)));yan=np.fft.irfft(np.fft.rfft(y*gir[:,None],M,axis=0)*np.fft.rfft(ir,M,axis=0),M,axis=0)
z=np.zeros((N,2));n=min(N,len(y));z[:n]=(y*kuru[:,None])[:n];z+=1.0*yan[:N]
z[:480]*=np.linspace(0,1,480)[:,None];k=int(.25*H);z[-k:]*=np.linspace(1,0,k)[:,None]**2
g=.13/np.sqrt((z[:int(son*H)]**2).mean());z*=g;z=np.where(np.abs(z)<.6,z,np.sign(z)*(.6+.26*np.tanh((np.abs(z)-.6)/.26)))  # yaklaşık -14 LUFS, tepe 0.86
w=wave.open(c,'wb');w.setparams((2,2,H,0,'NONE',''));w.writeframes((z*32767).astype('<i2').tobytes())
