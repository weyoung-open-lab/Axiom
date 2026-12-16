"""Recompute the December model comparison from anonymized item outcomes."""
from pathlib import Path
import csv,statistics as st,math,itertools
base=Path(__file__).resolve().parent
rows=list(csv.DictReader((base/'outcomes.csv').open()))
assert len(rows)==2670
for suite,n in [('BFCL',840),('File',50)]:
 groups={}
 for model in ('9B','4B','LFM'):
  data=[r for r in rows if r['model']==model and r['suite']==suite]
  assert len(data)==n==len(set(r['id'] for r in data))
  groups[model]={r['id']:int(r['passed']) for r in data}
  assert all(x in (0,1) for x in groups[model].values())
  times=sorted(float(r['seconds']) for r in data)
  print(suite,model,sum(groups[model].values()),'median, p95',st.median(times),times[math.ceil(.95*n)-1])
  if suite=='File':
   for k in ['file','chain','retry']:
    print(k,st.median(float(r['seconds']) for r in data if r['category']==k))
 for a,b in itertools.combinations(groups,2):
  x,y=groups[a],groups[b]
  assert x.keys()==y.keys()
  counts=[sum((x[i],y[i])==pair for i in x) for pair in [(1,1),(1,0),(0,1),(0,0)]]
  d=sum(counts[1:3])
  p=min(1,2*sum(math.comb(d,j) for j in range(min(counts[1:3])+1))/2**d)
  print(a,b,counts,'exact McNemar p',p)
