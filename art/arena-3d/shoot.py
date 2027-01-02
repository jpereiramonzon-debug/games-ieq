"""Photograph fighters' frames: colour, normals and material mask, cropped, one npz-free PNG set per frame.
usage: shoot.py id[,id] anim[:i,j]|all [spp]; CHECK=1: no pictures, only how many leg faces cross the skirt"""
import fighter as F
from fighter import *
import OpenEXR
from PIL import Image
P=int(os.environ.get('PX','5')); FR=os.environ.get('FR','frames'); CHECK=bool(os.environ.get('CHECK')); W,H_=170,146; OX,OY=85,138          # box in game units (feet at OX, OY)
def cfg(id,fig,k=1.):
    return W*P,H_*P
def main():
    A=sys.argv[1:]; SK=bool(os.environ.get('SKIP')); data=json.load(open('poses.json')); spp=int(A[2]) if len(A)>2 else 12; tmp=f'/tmp/claude-0/s/918413479174/scratchpad/r{os.getpid()}'
    for id in A[0].split(','):
        reset(); f=Fighter(id,data[id]['fig']); an=data[id]['anims']; f.foot0=0; q0=an['idle'][0]; f.frame(q0,settle=1,render=False); f.foot0=f.low      # in the air the hips stay at standing height: the engine moves the whole body
        want={}
        if A[1]!='all':
            for x in A[1].split('/'): n_,_,i=x.partition(':'); want[n_]=[int(j) for j in i.split(',')] if i else None
        out=f'{FR}/{id}'; os.makedirs(out,exist_ok=True); F.PPU=P
        sc=stage(W*P,H_*P,OX*P,OY*P,spp); t0=time.time(); c=0
        for name,ps in an.items():
            ps=[f.stand(name,i,q) for i,q in enumerate(f.act(name,ps))]
            if want and name not in want: continue
            sel=want.get(name) or range(len(ps)); 
            if all(os.path.exists(f'{out}/{name}_{i}_n.png') for i in sel) and (SK or not want) and not CHECK: continue
            for s_ in f.sheets: s_['new']=True
            loop=name in('idle','walk','run','win'); fps=dict(idle=10,walk=14,run=18,jump=14,fall=12,land=20,attack=24,heavy=18,power=14,block=10,dodge=16,hurt=18,hurt2=18,death=12,win=8,attack2=24,fin1=18,fin2=18,skillf=14,skilld=14,ult=10,air=20,hurtl=18,stagger=14,airhit=14,dizzy=8,sweep=16,fallf=16,getup=10).get(name,14); st=max(2,round(30/fps*1.6)); 
            if not loop and name not in('fall','block','dizzy','airhit','getup'): f.frame(q0,settle=45,render=False)
            else: f.frame(ps[0],settle=45,render=False)
            if loop: 
                for q in ps: f.frame(q,settle=st,render=False)
            for i,q in enumerate(ps):
                q=dict(q); q['air']=name in('fall','air','airhit') or(name=='jump' and i>0); r=i in sel and not (os.path.exists(f'{out}/{name}_{i}_n.png') and (SK or not want)); f.frame(q,settle=st,render=r and not CHECK,check=True)
                if CHECK: k_=f.pierced(); print('P',id,name,i,k_,flush=True); continue
                if not r: continue
                B_=np.array(f.bb); m_=3; x0,x1,z0,z1=B_[:,0].min()/UNIT-m_,B_[:,1].max()/UNIT+m_,B_[:,2].min()/UNIT-m_,B_[:,3].max()/UNIT+m_; R_=sc.render; R_.use_border=R_.use_crop_to_border=True; cl=lambda v:float(min(1,max(0,v))); R_.border_min_x=cl((x0+OX)/W); R_.border_max_x=cl((x1+OX)/W); R_.border_min_y=cl((z0+H_-OY)/H_); R_.border_max_y=cl((z1+H_-OY)/H_); bx=int(R_.border_min_x*W*P); by=H_*P-int(R_.border_max_y*H_*P)
                sc.render.image_settings.media_type='IMAGE'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; bpy.ops.render.render(); im=bpy.data.images['Render Result']; im.save_render(tmp+'.png')
                sc.render.image_settings.media_type='MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth='16'; im.save_render(tmp+'.exr')
                C=Image.open(tmp+'.png').convert('RGBA'); json.dump([bx-OX*P,by-OY*P],open(f'{out}/{name}_{i}.json','w')); C.save(f'{out}/{name}_{i}_c.png',compress_level=3); D={}
                with OpenEXR.File(tmp+'.exr',separate_channels=True) as ex:
                    for pt in ex.parts:
                        for ch,v in pt.channels.items(): D[ch.split('ViewLayer.')[-1]]=np.array(v.pixels,np.float32)
                a=np.asarray(C)[...,3]/255.
                g=lambda k:next(v for n_,v in D.items() if n_==k); N=np.stack([g('Normal.X'),g('Normal.Z'),-g('Normal.Y')],-1); l=np.linalg.norm(N,axis=-1,keepdims=True); N=np.where(l>.05,N/np.maximum(l,1e-6),[0,0,1.])
                M=np.stack([g('mat.R'),g('mat.G'),g('mat.B')],-1)/np.maximum(a,.05)[...,None]
                # r,g: normal; b: gloss; a kept opaque; second mask (metal, emission) packed in b's low bits is avoided: emission goes above .9.
                gl=np.clip(M[...,0],0,1)*.6+np.clip(M[...,1],0,1)*.25; b_=np.where(M[...,2]>.3,1.,np.minimum(gl,.86)); n_=np.stack([N[...,0]*.5+.5,N[...,1]*.5+.5,b_],-1); Image.fromarray((np.clip(n_,0,1)*255).astype(np.uint8)).save(f'{out}/{name}_{i}_n.png',compress_level=3); c+=1
        print(id,'frames',c,'%.2f s/frame'%((time.time()-t0)/max(1,c)),flush=True)
main()
