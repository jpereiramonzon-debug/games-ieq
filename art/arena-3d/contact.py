"""Where the blows really touch, read from the rendered frames -> src/games/arena/contact.ts. Units from the feet, body size 1.
For each fighter: [reach, height] of the front-most point while the blow is out, for attack, attack2, heavy, fin1, fin2."""
import json,os
import numpy as np
from PIL import Image
P=json.load(open('poses.json')); S={'attack':(3,4),'attack2':(3,4),'heavy':(4,5),'fin1':(4,5),'fin2':(4,5)}
def load(i,a,k):
    for d,s in((f'frames7/{i}',7),(f'frames/{i}',5)):
        if os.path.exists(f'{d}/{a}_{k}_n.png'): return np.asarray(Image.open(f'{d}/{a}_{k}_c.png').convert('RGBA'))[...,3]>110,json.load(open(f'{d}/{a}_{k}.json')),s
L=[]; T={}
for i in P:
    row=[]
    for a,ks in S.items():
        best=(0,0)
        for k in ks:
            c,(ox,oy),s=load(i,a,k); ys,xs=np.where(c); x=(xs+ox)/s; y=-(ys+oy)/s; q=y>4; x,y=x[q],y[q]; t=np.percentile(x,99.97); m=x>t-2.5; best=max(best,(round(float(t)),round(float(np.median(y[m])))))
        row.append(list(best))
    T[i]=row; L.append(f"  {i}: {json.dumps(row)},")
open('/home/user/games-ieq/src/games/arena/contact.ts','w').write('''/**
 * Where each blow really touches, measured on the rendered frames (art/arena-3d/contact.py): how far
 * the fist, foot or weapon gets and at what height, for attack, attack2, heavy, fin1 and fin2.
 * Arena units from the feet, for a fighter of size 1. The engine hits exactly where the picture does.
 */
export const CONTACT: Record<string, [reach: number, height: number][]> = {
'''+'\n'.join(L).replace('-','')+'\n};\n')
for i in T: print(i,T[i])
