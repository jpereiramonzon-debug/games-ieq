"""Pack the photographed frames of a fighter for the game: colour pages, half-size normal pages, atlas.json and the strip of the menus."""
import sys,os,json
import numpy as np
from PIL import Image
SRC=5; PPU=4.4; PG=2048;   # frames/: 5 px a unit, packed at 4.4; frames7/ (when it exists): 7 px, packed at BIG (moves) or STILL (poses that stay on the screen)
BIG=5.; STILL=6.; STILLS=('idle','block','win'); OUT='/home/user/games-ieq/public/media/arena/hd'
HEAD={}
REDO=('jump','fall','land','air','hurtl','stagger','airhit','dizzy','sweep','fallf','getup')
def find(id,a,i):
    if a in REDO: return f'framesr/{id}',5,PPU
    d=f'frames7/{id}'
    return (d,7,STILL if a in STILLS else BIG) if os.path.exists(f'{d}/{a}_{i}_n.png') and os.path.exists(f'{d}/{a}_{i}.json') else (f'frames/{id}',5,PPU)
# Small sheets for who only appears in someone else's supreme.
MINI={'golias-m':('golias',['idle','death']),'gabriel-m':('gabriel',['win'])}
def pack(id):
    mini=MINI.get(id); out=id
    if mini: id=mini[0]
    d=f'frames/{id}'; an=json.load(open('poses.json'))[id]['anims']; o=f'{OUT}/{out}'; os.makedirs(o,exist_ok=True)
    order=['idle','walk','attack','attack2','block','hurt','hurt2','hurtl','stagger','jump','fall','land','air','airhit','sweep','fallf','getup','dizzy','dodge','run','heavy','power','fin1','fin2','skillf','skilld','win','death','ult']; items=[]
    for a in (mini[1] if mini else order):
        for i in range(len(an.get(a,[]))):
            d,sr,pp=(f'frames/{id}',5,PPU) if mini else find(id,a,i); K=pp/sr
            if not os.path.exists(f'{d}/{a}_{i}_c.png'): print('missing',id,a,i); break
            c=Image.open(f'{d}/{a}_{i}_c.png').convert('RGBA'); m=Image.open(f'{d}/{a}_{i}_n.png').convert('RGB'); ox,oy=json.load(open(f'{d}/{a}_{i}.json'))
            b=c.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); c=c.crop(b); m=m.crop(b); ox+=b[0]; oy+=b[1]; w,h=round(c.width*K),round(c.height*K)
            # Colours spread under the transparent edge, so the half-size maps do not bleed grey.
            items.append((a,i,c.resize((w,h),Image.LANCZOS),m.resize((w,h),Image.LANCZOS),ox*K,oy*K,pp))
    pages=[]; A={}; n0=0
    while n0<len(items):
        # As many as fit in one page, tallest first.
        n1=len(items)
        while True:
            S=sorted(items[n0:n1],key=lambda t:-t[2].height); x=y=rh=0; P=[]; ok=True
            for it in S:
                w,h=it[2].width+3,it[2].height+3
                if x+w>PG: x=0; y+=rh; rh=0
                if y+h>PG: ok=False; break
                P.append((it,x+1,y+1)); x+=w; rh=max(rh,h)
            if ok: break
            n1-=max(1,(n1-n0)//25)
        H=min(PG,(y+rh+7)//8*8); C=Image.new('RGBA',(PG,H)); N=Image.new('RGB',(PG,H),(128,128,60)); p=len(pages)
        for (a,i,c,m,ox,oy,pp),x,y in P: C.paste(c,(x,y)); N.paste(m,(x,y)); A.setdefault(a,{})[i]=[p,x,y,c.width,c.height,round(ox,1),round(oy,1)]+([pp] if pp!=PPU else [])
        C.save(f'{o}/c{p}.webp',quality=82,alpha_quality=88,method=5); N.resize((PG//2,H//2),Image.BOX).save(f'{o}/n{p}.webp',quality=74,method=5); pages.append([PG,H]); n0=n1
    extra={} if mini else dict(bones={a:v for a,v in json.load(open(f'bones/{id}.json')).items() if a in A},**{k:bool(v) if k=='shield' else v for k,v in json.load(open('poses.json'))[id]['fig'].items() if k in('shield','skirt') and v})
    json.dump(dict(ppu=PPU,size=pages,anims={a:[v[i] for i in sorted(v)] for a,v in A.items()},**extra),open(f'{o}/atlas.json','w'),separators=(',',':'))
    if mini: print(out,len(pages)); return
    d=f'frames/{id}'; k=2.7/SRC; W=round(92*2.7); S=Image.new('RGBA',(W*8,W*2))
    for r,(a,m) in enumerate((('idle',8),('win',4),('power',1))):
        for i in range(m):
            c=Image.open(f'{d}/{a}_{i if a!="power" else 5}_c.png').convert('RGBA'); ox,oy=json.load(open(f'{d}/{a}_{i if a!="power" else 5}.json')); c=c.resize((max(1,round(c.width*k)),max(1,round(c.height*k))),Image.LANCZOS); cell=Image.new('RGBA',(W,W)); cell.paste(c,(round(W/2+ox*k),round(W-2*2.7+oy*k))); S.paste(cell,((i if r<2 else 4)*W,min(r,1)*W))
    S.save(f'{o}/ui.webp',quality=84,method=5)
    # Face: the top of the first idle frame, on the arena's dark ground.
    c=Image.open(f'{d}/idle_0_c.png').convert('RGBA'); ox,oy=json.load(open(f'{d}/idle_0.json')); A_=np.asarray(c)[...,3]>40; hd=HEAD.get(id); ys=np.where(A_[:,max(0,int(-ox-45)):int(-ox+75)].sum(1)>14)[0][0]; xs=np.where(A_[ys+18:ys+75].sum(0)>10)[0]; m=np.median(np.where(A_[ys+8:ys+58,max(0,int(-ox-45)):int(-ox+75)])[1])+max(0,int(-ox-45)); q=112; x=int(m-q/2)+(hd or 0); y=ys-12; F=Image.new('RGBA',(q,q)); F.alpha_composite(c.crop((x,y,x+q,y+q))); F.resize((128,128),Image.LANCZOS).save(f'{o}/face.webp',quality=84,method=5); print(id,len(pages),'pages',sum(os.path.getsize(f'{o}/{f}') for f in os.listdir(o))//1024,'KB')
for i in sys.argv[1:]: pack(i)
