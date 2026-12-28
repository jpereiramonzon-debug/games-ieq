import sys
from PIL import Image
I=[]
for i in sys.argv[2:]:
    a=Image.open(f'places/{i}/far.png').convert('RGBA'); 
    f=Image.open(f'places/{i}/floor.png'); m=Image.open(f'places/{i}/mid.png'); a.alpha_composite(f); a.alpha_composite(m); I.append(a.convert('RGB').resize((940,352)))
c=Image.new('RGB',(1880,356*((len(I)+1)//2)))
for k,i in enumerate(I): c.paste(i,(k%2*944,k//2*356))
c.save(sys.argv[1])
