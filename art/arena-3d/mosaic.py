import sys,json,os
from PIL import Image
out,ids=sys.argv[1],sys.argv[2].split(','); A='jump:3 fall:2 air:3 hurtl:3 stagger:4 airhit:2 dizzy:2 sweep:3 fallf:3 getup:4'.split(); W,H=104,100; R=[]
for i in ids:
    r=Image.new('RGB',(W*29,H),(70,80,95)); n=0
    for a in A:
        a,k=a.split(':')
        for j in range(int(k)):
            p=f'framesr/{i}/{a}_{j}'
            if os.path.exists(p+'_n.png'):
                c=Image.open(p+'_c.png').convert('RGBA'); ox,oy=json.load(open(p+'.json')); z=.9/5; c=c.resize((max(1,int(c.width*z)),max(1,int(c.height*z)))); t=Image.new('RGBA',(W,H),(70,80,95,255)); t.paste((30,30,30),(0,86,W,87)); t.alpha_composite(c,(max(0,min(W-1,int(48+ox*z))),max(0,int(86+oy*z)))); r.paste(t,(n*W,0))
            n+=1
    R.append(r)
S=Image.new('RGB',(W*29,H*len(R)))
for y,r in enumerate(R): S.paste(r,(0,y*H))
S.save(out)
