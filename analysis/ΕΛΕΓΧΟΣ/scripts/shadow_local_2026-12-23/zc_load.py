import sys, datetime as dt, statistics as st
sys.stdout.reconfigure(encoding='utf-8'); sys.argv=['x','50']
exec(open('shadow_irr.py', encoding='utf-8').read().split("rows = []; tot = {}")[0])
def days_of(sfx):
    S=[x for x in F[sfx]['S'] if x['M'] is not None]; d={}
    for x in S: d.setdefault(x['t'].date(), []).append(x)
    return S, d
def wet_days(S, rise=1.0):
    return {b['t'].date() for a,b in zip(S,S[1:]) if (b['t']-a['t']).total_seconds()<=6*3600 and b['M']-a['M']>=rise}
