import sys,json
from PIL import Image
out,ids,an=sys.argv[1],sys.argv[2].split(','),sys.argv[3].split(','); R=[]
import os
for i in ids:
    for a in an:
        row=[]
        for k in range(12):
            for d,s in((f'frames7/{i}',7),(f'frames/{i}',5)):
                if os.path.exists(f'{d}/{a}_{k}_n.png'):
                    c=Image.open(f'{d}/{a}_{k}_c.png').convert('RGBA'); ox,oy=json.load(open(f'{d}/{a}_{k}.json')); z=2.2/s; c=c.resize((int(c.width*z),int(c.height*z))); T=Image.new('RGBA',(270,250),(70,80,95,255)); T.paste((40,40,40),(0,210,270,212)); T.alpha_composite(c,(max(0,int(120+ox*z)),max(0,int(210+oy*z)))); row.append(T); break
        R.append(row)
W=max(map(len,R))*272; S=Image.new('RGB',(W,len(R)*252))
for y,r in enumerate(R):
    for x,t in enumerate(r): S.paste(t,(x*272,y*252))
S.save(out)
