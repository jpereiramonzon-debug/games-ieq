# sheet5.py out ids... : one row per fighter with the frames where cloth and limbs are most at risk
import sys,os; from PIL import Image
R=[]
for i in sys.argv[2:]:
    L=[]
    for a,k in(('walk',2),('run',2),('run',4),('run',7),('attack',3),('attack2',3),('heavy',4),('fin1',4),('fin2',4),('jump',4),('air',2),('sweep',1),('getup',1),('hurt2',2),('death',3),('skillf',3),('ult',3)):
        f=f'n5/{i}/{a}_{k}_c.png'
        if os.path.exists(f): c=Image.open(f).convert('RGBA'); L.append(c.resize((round(c.width*.6),round(c.height*.6)),1))
    if L: R.append(L)
S=Image.new('RGB',(max(sum(c.width+4 for c in L) for L in R),sum(max(c.height for c in L)+4 for L in R)),(120,130,120)); y=0
for L in R:
    h=max(c.height for c in L); x=0
    for c in L: S.paste(c,(x,y+h-c.height),c); x+=c.width+4
    y+=h+4
S.save(sys.argv[1]); print(S.size)
