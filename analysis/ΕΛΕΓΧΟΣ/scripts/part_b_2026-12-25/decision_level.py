# Δοκιμή σε επίπεδο ΑΠΟΦΑΣΗΣ: τελευταίο δείγμα έναντι μέσου ώρας στη θερμοκρασία της «ευνοϊκής ώρας».
# Χρήση: python -I -X utf8 decision_level.py <export.csv> <παθογόνο:min:max[,...]> [από-έως εξαίρεση YYYY-MM-DD:YYYY-MM-DD] [tick]
# Απλοποίηση: ευνοϊκή ώρα = υγρό φύλλο (άνω διάμεσος >15) ΚΑΙ θερμοκρασία στη ζώνη του παθογόνου. Μετρητής όπως ο πυρήνας:
# +1 αν ευνοϊκή, 0 στην πρώτη μη ευνοϊκή, άγνωστη ώρα (χωρίς δείγμα) παγώνει. Κλάση: μέγιστο μετρητή περιόδου / W(T 24ώρου).
import sys, csv, io, math, bisect, statistics as st
from datetime import datetime, timedelta, timezone
p=sys.argv[1]; PATHS=[x.split(':') for x in sys.argv[2].split(',')]
EXC=None
if len(sys.argv)>3 and sys.argv[3]!='-':
    a,b=sys.argv[3].split(':'); f=lambda s: datetime.strptime(s,'%Y-%m-%d').replace(tzinfo=timezone.utc).timestamp(); EXC=(f(a),f(b)+86400)
TICK=int(sys.argv[4]) if len(sys.argv)>4 else 22
WT={'pseudoperonospora_cubensis':[[8,8],[12,4],[15,3],[20,2],[25,3],[30,6]],'phytophthora_infestans':[[8,10],[12,6],[15,4],[20,3],[24,5],[27,9]],
 'botrytis_cinerea':[[5,24],[10,14],[15,8],[20,6],[25,10],[30,16]],'spilocaea_oleagina':[[5,24],[10,12],[15,9],[20,9],[25,12]]}
def wreq(k,T):
    tab=WT[k]
    if T<=tab[0][0]: return tab[0][1]
    if T>=tab[-1][0]: return tab[-1][1]
    for i in range(1,len(tab)):
        if T<=tab[i][0]:
            (t0,h0),(t1,h1)=tab[i-1],tab[i]; return h0+(h1-h0)*(T-t0)/(t1-t0)
rows=list(csv.reader(io.open(p,encoding='utf-8-sig'))); hdr=rows[2]; data=rows[3:]
starts=[i for i,h in enumerate(hdr) if h.strip()=='Χρόνος UTC']+[len(hdr)]
def ts(s): return datetime.strptime(s,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()
def fl(x):
    try: return float(x)
    except Exception: return None
blocks=[]
for a,b in zip(starts,starts[1:]):
    pts=[]
    for r in data:
        if a<len(r) and r[a]:
            try: pts.append((ts(r[a]),[fl(r[k]) if k<len(r) else None for k in range(a+2,b)]))
            except Exception: pass
    pts.sort(key=lambda x:x[0]); blocks.append((hdr[a+2:b],pts))
def find(names):
    best=None
    for cols,pts in blocks:
        if all(any(c.startswith(n) for c in cols) for n in names) and (best is None or len(pts)>len(best[1])): best=(cols,pts)
    return best
def col(blk,name):
    cols,pts=blk; k=[i for i,c in enumerate(cols) if c.startswith(name)][0]
    return [(t,v[k]) for t,v in pts if v[k] is not None]
def win(s,T,lo,hi): return s[bisect.bisect_right(T,lo):bisect.bisect_right(T,hi)]
air=find(['Θερμοκρασία (°C)','Υγρασία (%)']); A=[(t,v) for t,v in col(air,'Θερμοκρασία (°C)') if -25<=v<=65]; AT=[x[0] for x in A]
leaf=find(['Υγρασία Φύλλου (%)']); L=[(t,v) for t,v in col(leaf,'Υγρασία Φύλλου (%)') if 0<=v<=100]; LT=[x[0] for x in L]
t0=max(AT[0],LT[0])+86400; t1=min(AT[-1],LT[-1])
d=datetime.fromtimestamp(t0,timezone.utc).replace(minute=TICK,second=0,microsecond=0)+timedelta(hours=1); tk=[]
while d.timestamp()<=t1:
    t=d.timestamp()
    if not (EXC and EXC[0]<=t<EXC[1]): tk.append(t)
    d+=timedelta(hours=1)
last={}; mean={}; wet={}
for t in tk:
    w=win(A,AT,t-3600,t)
    if w and t-w[-1][0]<=5400: last[t]=w[-1][1]; mean[t]=st.mean(v for _,v in w)
    else:
        w2=win(A,AT,t-5400,t)
        if w2: last[t]=w2[-1][1]; mean[t]=w2[-1][1]
    lw=[v for _,v in win(L,LT,t-3900,t)][-10:]
    if lw:
        s=sorted(lw,reverse=True); wet[t]=s[math.ceil(len(s)/2)-1]>15
HK=sorted(mean)
def t24(t):
    w=win(HK,HK,t-86400,t); return st.mean(mean[h] for h in w) if len(w)>=6 else None
print('παλμοί',len(tk),'· υγρές ώρες',sum(1 for t in tk if wet.get(t)))
for k,lo,hi in PATHS:
    lo=float(lo); hi=float(hi)
    res={}
    for mode,src in (('last',last),('mean',mean)):
        cnt=0; ser={}; fav=0
        for t in tk:
            if t not in wet or t not in src: ser[t]=cnt; continue   # άγνωστο: παγώνει
            ok=wet[t] and lo<=src[t]<=hi
            cnt=cnt+1 if ok else 0; ser[t]=cnt; fav+=ok
        res[mode]=(ser,fav)
    # ώρες όπου διαφέρει η κρίση «ευνοϊκή»
    diff=sum(1 for t in tk if t in wet and wet[t] and t in last and ((lo<=last[t]<=hi)!=(lo<=mean[t]<=hi)))
    wetknown=sum(1 for t in tk if t in wet and wet[t] and t in last)
    # ημέρες (UTC) και κλάση από το μέγιστο μετρητή ημέρας / W(T24 στο τέλος της ημέρας)
    def daily(ser):
        days={}
        for t in tk: days.setdefault(int(t//86400),[]).append(t)
        out={}
        for dkey,ts_ in days.items():
            mx=max(ser[t] for t in ts_); T=t24(ts_[-1])
            if T is None: continue
            r=mx/max(1.0,wreq(k,T)); out[dkey]=(mx, 2 if r>=1.5 else 1 if r>=1 else 0)
        return out
    dl=daily(res['last'][0]); dm=daily(res['mean'][0]); common=[x for x in dl if x in dm]
    chg=sum(1 for x in common if dl[x][1]!=dm[x][1]); up=sum(1 for x in common if dm[x][1]>dl[x][1]); dn=sum(1 for x in common if dm[x][1]<dl[x][1])
    mxdiff=sum(1 for x in common if dl[x][0]!=dm[x][0])
    hiL=sum(1 for x in common if dl[x][1]>=1); hiM=sum(1 for x in common if dm[x][1]>=1); sevL=sum(1 for x in common if dl[x][1]==2); sevM=sum(1 for x in common if dm[x][1]==2)
    print(k,'ζώνη',lo,'–',hi,'| υγρές ώρες με γνωστό αέρα',wetknown,'· ώρες όπου αλλάζει το «ευνοϊκή»',diff,'(',round(100*diff/max(1,wetknown),2),'%)')
    print('   ευνοϊκές ώρες: τελευταίο',res['last'][1],'· μέσος ώρας',res['mean'][1])
    print('   ημέρες',len(common),'· ημέρες με διαφορετικό μέγιστο μετρητή',mxdiff,'· ημέρες με άλλη κλάση',chg,'(μέσος ανεβάζει',up,'· κατεβάζει',dn,')')
    print('   ημέρες ≥«Υψηλός»: τελευταίο',hiL,'· μέσος',hiM,' | ημέρες «Σοβαρός»: τελευταίο',sevL,'· μέσος',sevM)
