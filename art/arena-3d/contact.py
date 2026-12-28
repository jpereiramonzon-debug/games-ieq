import sys,json
from PIL import Image
o,id,k=sys.argv[1],sys.argv[2],sys.argv[4:]; suf=sys.argv[3]; I=[]
for x in k: 
    a=Image.open(f'frames/{id}/{x}_{suf}.png').convert('RGBA'); b=Image.new('RGBA',(590,560),(58,54,72,255)); x0,y0=json.load(open(f'frames/{id}/{x}.json')); b.paste(a,(x0+295,y0+540),a); I.append(b.convert('RGB'))
n=6; c=Image.new('RGB',(590*n,560*((len(I)+n-1)//n)))
for i,a in enumerate(I): c.paste(a,(i%n*590,i//n*560))
c.thumbnail((1900,1500)); c.save(o)
