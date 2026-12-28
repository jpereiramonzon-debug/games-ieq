"""Puts the rendered places in the game, and their flames in places.ts."""
import json,os,re
from PIL import Image
O='/home/user/games-ieq/public/media/arena/hd/places'; os.makedirs(O,exist_ok=True); P='/home/user/games-ieq/src/games/arena/hd/places.ts'; s=open(P).read()
import numpy as np
G={'ela':(1.35,1.2),'deserto':(1.2,1.1),'jerusalem':(1.15,1.1),'egito':(1.12,1.1)}
def grade(a,c,sat):
    v=np.asarray(a).astype(np.float32)/255; r=v[...,:3]; r=np.where(r<.5,.5*(2*r)**c,1-.5*(2-2*r)**c)*(.96 if c>1 else 1); g=r@np.array([.3,.59,.11],np.float32); r=g[...,None]+(r-g[...,None])*sat; v=np.concatenate([r,v[...,3:]],-1); return Image.fromarray((np.clip(v,0,1)*255).astype(np.uint8))
for i in sorted(os.listdir('places')):
    for l in('far','mid','floor'):
        a=grade(Image.open(f'places/{i}/{l}.png').convert('RGBA'),*G.get(i,(1,1))); (a.convert('RGB') if l=='far' else a.convert('RGBA')).save(f'{O}/{i}-{l}.webp',quality=82,method=5)
    f=json.load(open(f'places/{i}/fires.json')); s=re.sub(r'(  %s: \{.*?fires: )\[.*?\](, air)'%i,lambda m:m[1]+json.dumps([[round(x,1),round(y,1),round(k,2)] for x,y,k in f])+m[2],s)
open(P,'w').write(s); print(sum(os.path.getsize(f'{O}/{f}') for f in os.listdir(O))//1024,'KB')
