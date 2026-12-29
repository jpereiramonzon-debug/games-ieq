"""Where each blow really touches: the front-most point of the strike frame, and how deep each body is at every height. Arena units from the feet."""
import json,os,sys
import numpy as np
from PIL import Image
P=json.load(open('poses.json')); S={'attack':3,'attack2':3,'heavy':4,'fin1':4,'fin2':4,'air':2}
def load(i,a,k):
    for d,s in((f'frames7/{i}',7),(f'frames/{i}',5)):
        if os.path.exists(f'{d}/{a}_{k}_n.png'): 
            c=np.asarray(Image.open(f'{d}/{a}_{k}_c.png').convert('RGBA'))[...,3]>110; o=json.load(open(f'{d}/{a}_{k}.json')); return c,o,s
out={}
for i in P:
    r={}
    for a,k in S.items():
        L=load(i,a,k)
        if not L: continue
        c,(ox,oy),s=L; ys,xs=np.where(c); x=(xs+ox)/s; y=-(ys+oy)/s; q=y>3; x,y=x[q],y[q]; t=np.percentile(x,99.95); m=x>t-2.5; r[a]=[round(float(t),1),round(float(np.median(y[m])),1)]
    c,(ox,oy),s=load(i,'idle',0); f=[]
    for h in range(5,80,10):
        row=c[max(0,int(-h*s-5*s-oy)):max(0,int(-h*s+5*s-oy))]; xs=np.where(row.sum(0)>s*2)[0]; f.append([round(float((xs.min()+ox)/s),1),round(float((xs.max()+ox)/s),1)] if len(xs) else [0,0])
    r['body']=f; ys=np.where(c.any(1))[0]; r['h']=round(float(-(ys.min()+oy)/s),1); out[i]=r
json.dump(out,open(sys.argv[1],'w')); 
for i in('davi','sansao','golias','moises','jesus','ester','josue','lutadora'): print(i,{k:v for k,v in out[i].items() if k!='body'},out[i]['body'][3:7])
