"""Tur 12: içerik süzgecinin geri çevirme oranı, önceki ve yeni istem (24 katlı kombin × 2 tohum, sunucudaki yeniden deneme kuralıyla)."""
import os,subprocess,re; K=os.path.dirname(os.path.abspath(__file__)); from concurrent.futures import ThreadPoolExecutor
def f(x):
    k,q=x; e={**os.environ,"SET":"set-kat.json","KAYNAK":k,"TOHUM_EK":q,"EN_COK":"72"}; return x,subprocess.run(["node","tools/manken-testi/olcum.mjs"],cwd=K+"/../..",capture_output=True,text=True,env=e).stdout
with ThreadPoolExecutor(4) as e:
    for x,s in e.map(f,[(k,q) for k in ("tools/avatar-olcum/manken-eski.js","api/manken.js") for q in ("0","500")]):
        L=[l for l in s.split("\n") if l and not l.startswith("IMG ")]; D=[int(m) for m in re.findall(r"deneme (\d)",s)]
        print(x,"ilk denemede",D.count(1),"sonradan",len(D)-D.count(1),"olmadı",[l[5:90] for l in L if l.startswith("HATA")],L[-1])
