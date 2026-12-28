import sys
from PIL import Image
o=sys.argv[1]; F=sys.argv[2:]; I=[]
for f in F:
    a=Image.open(f).convert('RGBA'); b=a.getchannel('A').getbbox() or (0,0,*a.size); a=a.crop(b); bg=Image.new('RGBA',a.size,(46,42,58,255)); bg.alpha_composite(a); I.append(bg.convert('RGB'))
h=max(i.height for i in I); w=sum(i.width+10 for i in I); c=Image.new('RGB',(w,h),(46,42,58)); x=0
for i in I: c.paste(i,(x,h-i.height)); x+=i.width+10
c.thumbnail((1900,1100)); c.save(o)
