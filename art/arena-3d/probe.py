"""Quick look at some frames, small: probe.py id anim:i,j[/anim:i] px spp out.png ; times the cloth and the render. TURN=1 also from the front"""
import fighter as F
from fighter import *
from PIL import Image
A=sys.argv[1:]; id=A[0]; P=float(A[2]); spp=int(A[3]); data=json.load(open('poses.json')); reset(); t=time.time(); f=Fighter(id,data[id]['fig']); an=data[id]['anims']; f.foot0=0; q0=an['idle'][0]; f.frame(q0,settle=1,render=False); f.foot0=f.low; W,H=110,100; F.PPU=P; stage(int(W*P),int(H*P),int(W*P/2),int(94*P),spp); tb=time.time()-t; tc=tr=0; L=[]
for part in A[1].split('/'):
    nm,_,ix=part.partition(':'); ix=[int(x) for x in ix.split(',')]; ps=f.act(nm,an[nm]) if hasattr(f,'act') else an[nm]; ps=[f.stand(nm,i,q) for i,q in enumerate(ps)]
    for s_ in f.sheets: s_['new']=True
    t=time.time(); f.frame(ps[0] if nm in('idle','walk','run') else q0,settle=45,render=False)
    for i,q in enumerate(ps[:max(ix)+1]):
        q=dict(q); q['air']=nm in('fall','air','airhit') or(nm=='jump' and i>0); f.frame(q,settle=3,render=i in ix)
        if i in ix: tc+=time.time()-t; t=time.time(); bpy.context.scene.render.filepath=f'/tmp/pb{os.getpid()}.png'; bpy.ops.render.render(write_still=True); im=Image.open(bpy.context.scene.render.filepath).convert('RGBA'); g=Image.new('RGB',im.size,(120,130,120)); g.paste(im,(0,0),im); L.append(g); tr+=time.time()-t; t=time.time()
S=Image.new('RGB',(sum(g.width for g in L),L[0].height)); x=0
for g in L: S.paste(g,(x,0)); x+=g.width
S.save(A[4]); print(id,'build %.1f cloth %.1f render %.1f'%(tb,tc,tr),len(L))
