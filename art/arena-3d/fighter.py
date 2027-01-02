from studio import *
from posing import act
from scipy.spatial import cKDTree
HAIRN=int(os.environ.get('HAIRN','15000'))
def hx(c): return c
class Fighter:
    def __init__(s,id,fig):
        s.id=id; s.fig=fig; L=s.L=look(id,fig)
        s.fem=bool(fig.get('fem')); fem=s.fem
        T=H.macro(fem,L['muscle'],L['weight'],L['old'],L.get('eth',(.72,.08,.20))); T.update(L['face'])
        s.v0=H.shape(T); s.B,W=H.rig(s.v0); s.bn=list(s.B); bi={b:i for i,b in enumerate(s.bn)}; s.bi=bi
        _,s.vt,faces,fuv,fg,groups=H.load_base(); s.groups=groups; s.faces=faces; s.fg=fg; s.fuv=fuv
        nv=len(s.v0); D=np.zeros((nv,len(s.bn)),np.float32)
        for b,l in W.items():
            if b in bi and len(l): a=np.array(l); D[a[:,0].astype(int),bi[b]]+=a[:,1]
        D[D.sum(1)==0,bi['pelvis']]=1; s.D=D/D.sum(1,keepdims=True)
        # Expressions as differences.
        base=H.load_base()[0]; E=lambda d:H.shape({k:v for k,v in d.items()})-base_m
        base_m=H.shape({}); u='expression/units/caucasian/'
        lr=lambda k,w:{u+k%'left':w,u+k%'right':w}
        s.expr={'neutral':0*base_m,'focus':E({**lr('eyebrows-%s-down',.75),**lr('eye-%s-slit',.35),u+'mouth-compression':.35,**lr('nose-%s-elevation',.2)}),
          'shout':E({**lr('eyebrows-%s-down',.9),u+'mouth-open':.62,u+'mouth-retraction':.35,u+'mouth-upward-retraction':.35,**lr('nose-%s-elevation',.5),**lr('nose-%s-dilatation',.5)}),
          'hurt':E({**lr('eyebrows-%s-inner-up',.7),**lr('eye-%s-closure',.8),u+'mouth-open':.35,u+'mouth-retraction':.6,**lr('nose-%s-elevation',.4)}),
          'closed':E({**lr('eye-%s-closure',1.)}),'happy':E({u+'mouth-corner-puller':.85,**lr('eyebrows-%s-up',.35),u+'mouth-part-later':.25,**lr('eye-%s-slit',.25)})}
        s.pieces=[]; s.hair=[]; s.sheets=[]
        s.build()
    # -- pieces follow the bones
    def add(s,o,v,D,expr=None): s.pieces.append((o,np.asarray(v,float),D,expr)); return o
    def rigid(s,o,v,bone): D=np.zeros((len(v),len(s.bn)),np.float32); D[:,s.bi[bone]]=1; return s.add(o,v,D)
    def near(s,p,k=6):
        """Weights for points near the body: blend of the closest body points."""
        d,i=s.kd.query(p,k); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); D=(s.D[s.body_i[i]]*w[...,None]).sum(1); return D/D.sum(1,keepdims=True)
    def skin(s,v,D):
        A=np.einsum('nb,bij->nij',D,s.MM); return np.einsum('nij,nj->ni',A[:,:3,:3],v)+A[:,:3,3]
    def sub(s,face_ids,v):
        """Piece of the base mesh: vertices, faces renumbered, original indices."""
        fs=[s.faces[i] for i in face_ids]; u=np.unique(np.concatenate(fs)); m=-np.ones(len(s.v0),int); m[u]=np.arange(len(u)); return v[u],[tuple(int(m[i]) for i in f) for f in fs],u
    def normals(s,v,f):
        N=np.zeros_like(v)
        q=np.array([list(x)+[x[-1]]*(4-len(x)) for x in f]); a=np.cross(v[q[:,2]]-v[q[:,0]],v[q[:,3]]-v[q[:,1]])
        for k in range(4): np.add.at(N,q[:,k],a)
        return N/(np.linalg.norm(N,axis=1)[:,None]+1e-9)
    def relax(s,v,f,it,keep=None,k=.5):
        q=np.array([list(x)+[x[-1]]*(4-len(x)) for x in f]); e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); e=e[e[:,0]!=e[:,1]]; e=np.unique(np.sort(e,1),axis=0); deg=np.zeros(len(v)); np.add.at(deg,e[:,0],1); np.add.at(deg,e[:,1],1)
        cnt=None
        for _ in range(it):
            m=np.zeros_like(v); np.add.at(m,e[:,0],v[e[:,1]]); np.add.at(m,e[:,1],v[e[:,0]]); nvv=v+(m/deg[:,None]-v)*k
            if keep is not None: nvv[keep]=v[keep]
            v=nvv
        return v
    def limb_t(s,p,b):
        a,c=s.B[b][0],s.B[b][1]; d=c-a; return ((p-a)@d)/(d@d)
    def build(s):
        fig=s.fig; L=s.L; v=s.v0; bi=s.bi; B=s.B; fem=s.fem; D=s.D
        body=np.where(s.fg==s.groups.index('body'))[0]; s.body_i=np.unique(np.concatenate([s.faces[i] for i in body])); s.kd=cKDTree(v[s.body_i])
        s.k=float((v[s.body_i][:,2].max()-v[s.body_i][:,2].min())/1.75)
        wt=lambda *b:D[:,[bi[x] for x in b]].sum(1)
        tors=wt('spine_01','spine_02','spine_03','clavicle_l','clavicle_r','pelvis'); arm=wt('upperarm_l','upperarm_r'); fore=wt('lowerarm_l','lowerarm_r'); hand=1-tors-arm-fore-wt('neck_01','head','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r','ball_l','ball_r')
        neck=B['neck_01'][0]; head=B['head'][0]
        ta=np.where(v[:,0]<0,s.limb_t(v,'upperarm_r'),s.limb_t(v,'upperarm_l')); tf=np.where(v[:,0]<0,s.limb_t(v,'lowerarm_r'),s.limb_t(v,'lowerarm_l'))
        sleeve=fig['sleeve']
        # ---- which body points the garment covers
        dn=np.hypot(v[:,0],(v[:,1]-neck[1])*.9); coll=neck[2]-.012*s.k+ (dn-.075)*-.25
        front=np.clip((-(v[:,1]-neck[1]))/.1,0,1); vneck=coll-.10*front*np.clip(1-abs(v[:,0])/.055,0,1)
        g_t=((tors+arm)>.5)&(v[:,2]<np.where(dn<.2,vneck,9))&(v[:,2]>B['pelvis'][0][2]-.02)&(wt('neck_01','head')<.35)
        if sleeve=='none': g=g_t&(arm<.45)&(abs(v[:,0])<abs(B['upperarm_r'][0][0])*.93+.0)
        elif sleeve=='short': g=g_t&~((arm>.5)&(ta>.62))
        else: g=g_t|((fore+arm)>.55)&(hand<.4)&(tf<.93)
        inb=np.zeros(len(v),bool); inb[s.body_i]=True; g&=inb
        gf=[i for i in body if all(g[j] for j in s.faces[i])]
        gv,gff,gu=s.sub(gf,v); N=s.normals(gv,gff)
        off=np.full(len(gu),.013*s.k)
        if sleeve=='short': off+=.022*smooth(ta[gu],.25,.62)*(arm[gu]>.3)
        # Relax first so the cloth bridges the muscles, then puff it.
        gr=s.relax(gv,gff,10 if not fem else 5); gr=gv*.35+gr*.65; gg=gr+N*off[:,None]
        if sleeve=='long':
            for sd,sg in (('_r',-1),('_l',1)):
                a,c=B['lowerarm'+sd][0],B['lowerarm'+sd][1]; d=n(c-a); m=(fore[gu]>.45)&(v[gu,0]*sg>0); t=np.clip(tf[gu],0,1); q=a+((gg-a)@d)[:,None]*d; r=gg-q; l=np.linalg.norm(r,axis=1)+1e-9
                wide=L.get('wide',.052)*s.k; want=.052*s.k+wide*smooth(t,.0,1.); k=smooth(fore[gu],.35,.85)*m; dn_=np.array([0,0,-1.]); dn_=n(dn_-d*(dn_@d)); hang=np.clip((r@dn_)/l,0,1)
                gg=gg+(r/l[:,None])*((np.maximum(want*(1+.55*hang*t),l)-l)*k)[:,None]
        # fine wrinkles where the cloth gathers: waist, elbows, armpits
        rg=RNG(3); wz=B['spine_01'][0][2]; s.waist=wz
        wr=np.sin(gg[:,0]*95+np.sin(gg[:,2]*31)*2)*np.exp(-((gg[:,2]-wz)/.07)**2)*.004+np.sin((ta[gu]*46+gg[:,1]*30))*.0035*np.exp(-((ta[gu]-.95)/.28)**2)*(arm[gu]>.2)+np.sin(tf[gu]*52+gg[:,1]*25)*.004*np.exp(-((tf[gu]-.1)/.2)**2)*(fore[gu]>.3)
        gg=gg+N*wr[:,None]
        s.gD=D[gu]; s.gv=gg; s.gf=gff
        s.mtop=m_cloth(fig['top'],L['cloth'],fig.get('trim'),stripes=L.get('stripes'))
        # Border at the neck and cuffs when the garment has one.
        ed=np.zeros(len(gu)); cnt={}
        for f in gff:
            for a,b in zip(f,f[1:]+f[:1]): e=(min(a,b),max(a,b)); cnt[e]=cnt.get(e,0)+1
        bd=np.unique([i for e,c in cnt.items() if c==1 for i in e]); dd,_=cKDTree(gg[bd]).query(gg); trim=(1-smooth(dd,.008,.016))*(gg[:,2]>wz+.03 if True else 0)
        o=mesh('top',gg,gff,s.mtop,sub=1,solid=.005,attrs={'trim':trim},rest=gv); s.add(o,gg,D[gu])
        s.bvh=BVHTree.FromPolygons([Vector(p) for p in gg],gff)
        # ---- visible skin
        cov=np.zeros(len(v),bool); cov[gu]=True; cov[gu[bd]]=False
        for _ in range(1): 
            pass
        keepf=[i for i in body if not all(cov[j] for j in s.faces[i])]
        if fig.get('skirt'): keepf=[i for i in keepf if not (all(v[j,2]>B['thigh_r'][0][2]-.08 and v[j,2]<wz+.02 for j in s.faces[i]) and wt('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r')[s.faces[i][0]]+hand[s.faces[i][0]]<.3)]
        if fig.get('skirt'):
            # Legs hidden by the cloth are left out, so they never show through it.
            th=wt('thigh_l','thigh_r'); tt=np.where(v[:,0]<0,s.limb_t(v,'thigh_r'),s.limb_t(v,'thigh_l')); tc=np.where(v[:,0]<0,s.limb_t(v,'calf_r'),s.limb_t(v,'calf_l')); ca=wt('calf_l','calf_r'); lim=np.zeros(len(v),bool); hid=((th>.5)&(tt<(.60 if fig['skirt']=='robe' else .30)))|lim; keepf=[i for i in keepf if not all(hid[j] for j in s.faces[i])]
        if fig.get('skirt'):
            # Slightly slimmer thighs under the cloth.
            v=s.v0=v.copy()
            for sd in '_r','_l':
                a,c_=B['thigh'+sd][0],B['thigh'+sd][1]; d=n(c_-a); m=(wt('thigh'+sd,'calf'+sd)>.3)&(((tt<1)&(th>.3))); q=a+((v-a)@d)[:,None]*d; kk=(.18*(1-smooth(tt,.5,.95))*np.clip(th*1.4,0,1)*m)[:,None]; v[:]=v+(q-v)*kk
        bv,bf,bu=s.sub(keepf,v)
        eye={}
        for sd in 'lr':
            fi=np.where(s.fg==s.groups.index(f'helper-{sd}-eye'))[0]; eye[sd]=s.sub(fi,v)
        ec=(eye['l'][0].mean(0)+eye['r'][0].mean(0))/2; s.ec=ec; s.eyex=abs(eye['l'][0].mean(0)[0])
        hv=s.body_i[wt('head')[s.body_i]>.6]; hc=v[hv].mean(0); s.hc=np.array([0,(v[hv,1].max()+v[hv,1].min())/2+.012,ec[2]+.03*s.k]); top=v[hv,2].max(); s.top=top
        # Flushed cheeks, nose, ears, lips, knuckles, elbows and knees.
        dl=v-np.array([0,ec[1]-.0,ec[2]]); fy=v[:,1]<ec[1]+.02
        fl=.32*np.exp(-(((abs(v[:,0])-.036)/.02)**2+((v[:,2]-ec[2]+.038)/.02)**2))*fy+.35*np.exp(-((v[:,0]/.016)**2+((v[:,2]-ec[2]+.040)/.014)**2))*fy
        mouth=s.mouth=v[np.unique(np.concatenate([s.faces[i] for i in np.where(s.fg==s.groups.index('helper-upper-teeth'))[0]]))].mean(0)
        uvm=s.lipmask(); fl=np.maximum(fl,uvm*(1. if fem else .55))
        fl=np.maximum(fl,.22*(hand>.5)); fl=np.maximum(fl,.3*np.exp(-((tf-.0)/.12)**2)*(fore+arm>.8))
        s.mskin=m_skin('#1a1020' if fig.get('hideFace') else fig['skin'],L['sweat'],L['old'],fig.get('scales') if s.fem else None)
        o=mesh('body',bv,bf,s.mskin,sub=1,attrs={'flush':fl[bu]}); s.add(o,bv,D[bu],bu); s.obody=o
        for sd in 'lr':
            ev,ef,eu=eye[sd]; c=(ev.max(0)+ev.min(0))/2; r=(ev[:,2].max()-ev[:,2].min())/2
            sv,sf=ball(c,r*1.0,24,16); fwd=n(np.array([(-.07 if sd=='l' else .07),-1,.0])); a=np.arccos(np.clip(((sv-c)/r)@fwd,-1,1)); sv,sf=join([(sv,sf)])
            o=mesh('eye'+sd,sv,sf,m_glow(fig['eyes'],7) if fig.get('eyes') else m_eye(L['iris']),attrs={'iris':np.clip(a/1.25,0,1)}); s.rigid(o,sv,'head')
        for gname,col in (('helper-upper-teeth','#e8e0d0'),('helper-lower-teeth','#e8e0d0'),('helper-tongue','#a84a48')):
            tv,tf_,tu=s.sub(np.where(s.fg==s.groups.index(gname))[0],v); o=mesh(gname,tv,tf_,m_plain(col,.3,.4)); s.add(o,tv,np.tile(np.eye(len(s.bn),dtype=np.float32)[bi['head']],(len(tv),1)),tu)
        if not fig.get('hideFace'):
            for gname in [g for g in s.groups if 'eyelashes' in g]:
                pass
        s.clothes(); s.gear(); s.headgear(); s.hairdo(); s.weapon()
    def lipmask(s):
        """Lips from the CC0 mask image of the MPFB project, read at each point's texture position."""
        if not hasattr(H,'_lip'):
            im=bpy.data.images.load(H.D+'textures/mpfb_lips.jpg'); w,h=im.size; H._lip=np.array(im.pixels[:]).reshape(h,w,4)[:,:,0]
        im=H._lip; h,w=im.shape; uv=np.zeros((len(s.v0),2))
        for f,u in zip(s.faces,s.fuv):
            if u:
                for a,b in zip(f,u): uv[a]=s.vt[b]
        x=im[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]; x=(x-x.min())/(np.ptp(x)+1e-9)
        if np.median(x)>.5: x=1-x
        x[s.v0[:,2]<s.B['neck_01'][0][2]]=0; return x
    def ring(s,c,u,w,cnt,off,far=.6,bvh=None):
        """Closed line around the dressed body: rays from outside towards the centre in the plane (u, w)."""
        P=[]
        for k in range(cnt):
            a=2*pi*k/cnt; d=cos(a)*u+sin(a)*w; h=(bvh or s.bvh).ray_cast(Vector(c),Vector(d),far)
            P.append(np.array(h[0]) if h[0] is not None else np.full(3,np.nan))
        P=np.array(P); r=np.linalg.norm(P-c,axis=1); ok=~np.isnan(r); i=np.arange(cnt); r=np.interp(i,np.concatenate([i[ok]-cnt,i[ok],i[ok]+cnt]),np.tile(r[ok],3)); r=np.convolve(np.tile(r,3),np.ones(5)/5,'same')[cnt:2*cnt]; r=r+off
        a=2*pi*i/cnt; return c+r[:,None]*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*w)
    def band(s,name,P,nrm,wd,th,mat,D=None,closed=True,crown=.5):
        """Belt-like strip along a closed line, with thickness and slightly rounded face."""
        c=P.mean(0); out=P-c; out-=np.outer(out@nrm,nrm); out/=np.linalg.norm(out,axis=1)[:,None]; V=[];m=len(P)
        prof=[(-.5,0),(-.46,1),(-.2,1+crown*.4),(.2,1+crown*.4),(.46,1),(.5,0)]
        for h,o in prof: V.append(P+nrm*h*wd+out*o*th)
        V=np.concatenate(V); F=[(j*m+k,j*m+(k+1)%m,(j+1)*m+(k+1)%m,(j+1)*m+k) for j in range(len(prof)-1) for k in range(m)]
        o=mesh(name,V,F,mat,sub=1); s.add(o,V,s.near(V) if D is None else D); return V
    def clothes(s):
        fig=s.fig; B=s.B; k=s.k; L=s.L; wz=s.waist; U=np.array([1.,0,0]);Vv=np.array([0,1.,0]); s.caps=[]
        c=np.array([0,B['spine_01'][0][1]-.005,wz])
        if fig.get('skirt'):
            robe=fig['skirt']=='robe'; cols=112; rows=28 if robe else 18; P=s.ring(c,U,Vv,cols,-.004)
            hem=B['calf_r'][1][2]+.17 if robe else B['calf_r'][0][2]+L.get('hem',.05); floor=B['foot_r'][1][2]-.02
            R=[]
            a=2*pi*np.arange(cols)/cols; rr=np.linalg.norm((P-c)[:,:2],axis=1)
            for i in range(rows):
                t=i/(rows-1); hips=.004*np.sin(pi*min(1,t*(4 if robe else 2.2)))*k; r=rr+hips+(.30 if robe else .15)*k*t**1.05
                r=r*(1+(.12*t+.03*min(1,t*8))*np.sin(a*13+.7+.5*np.sin(a*3))+.03*t*np.sin(a*23+2))      # fullness that falls into folds
                R.append(np.stack([c[0]+r*np.cos(a),c[1]+r*np.sin(a),np.full(cols,wz+(hem-wz)*t)],1))
            R=np.array(R); sh=Sheet(rows,cols,True,R,pin=2); F=[(i*cols+j,i*cols+(j+1)%cols,(i+1)*cols+(j+1)%cols,(i+1)*cols+j) for i in range(rows-1) for j in range(cols)]
            tr=np.repeat(1-smooth(np.arange(rows)[::-1],.6,2.1),cols) if fig.get('trim') else np.zeros(rows*cols)
            col=fig.get('skirtColor'); mt=m_cloth(col or fig['top'],L['cloth'],fig.get('trim'),stripes=L.get('stripes')) if (col or L.get('stripes')) else s.mtop
            o=mesh('skirt',sh.x,F,mt,sub=1,solid=.005,attrs={'trim':tr}); top=R[:2].reshape(-1,3); s.sheets.append(dict(o=o,sh=sh,rest=R.reshape(-1,3).copy(),pin=top,D=s.near(top),kind='skirt',F=F))
        if fig.get('cape'):
            cols,rows=26,30; y=B['spine_03'][1][1]; sx=abs(B['upperarm_r'][0][0])*.92; zt=B['clavicle_r'][0][2]+.005; R=[]
            floor=B['foot_r'][1][2]; hem=floor+.10
            topl=[]
            for j in range(cols):
                u=j/(cols-1)*2-1; h=s.bvh.ray_cast(Vector((u*sx,.35,zt-.045*abs(u)-.03)),Vector((0,-1,0)),.6); yy=h[0][1] if h[0] else .05; topl.append((u*sx,yy+.02,zt-.045*abs(u)-.02))
            topl=np.array(topl)
            for i in range(rows):
                t=i/(rows-1); p=topl.copy(); p[:,0]*=1+.45*t; p[:,2]=topl[:,2]+(hem-topl[:,2])*t; p[:,1]+=.06*min(1,t*4)+.02*np.sin(np.arange(cols)*1.3)*t; R.append(p)
            R=np.array(R); sh=Sheet(rows,cols,False,R,pin=1); F=[(i*cols+j,i*cols+j+1,(i+1)*cols+j+1,(i+1)*cols+j) for i in range(rows-1) for j in range(cols-1)]
            jj=np.tile(np.arange(cols),rows); ii=np.repeat(np.arange(rows),cols); tr=(np.maximum(jj<1.2,jj>cols-2.2)|(ii>rows-2.5)).astype(float) if fig.get('trim') else np.zeros(rows*cols)
            o=mesh('cape',sh.x,F,m_cloth(fig['cape'],'silk' if L['cloth']=='silk' else 'wool',fig.get('trim'),stripes=L.get('stripes')),sub=1,solid=.006,attrs={'trim':tr}); s.sheets.append(dict(o=o,sh=sh,rest=R.reshape(-1,3).copy(),pin=topl,D=s.near(topl),kind='cape'))
        if fig.get('mantle'):
            # Shawl over the shoulders: a loose, pointed layer.
            m=(s.gv[:,2]>B['spine_03'][0][2]+.02+.10*np.clip(abs(s.gv[:,0])/.2,0,1)-.10*np.exp(-(s.gv[:,0]/.09)**2)); ta=np.where(s.gv[:,0]<0,s.limb_t(s.gv,'upperarm_r'),s.limb_t(s.gv,'upperarm_l')); m&=ta<.5
            fs=[f for f in s.gf if all(m[i] for i in f)]
            if fs:
                u=np.unique(np.concatenate(fs)); mp=-np.ones(len(m),int); mp[u]=np.arange(len(u)); ff=[tuple(int(mp[i]) for i in f) for f in fs]; q=s.relax(s.gv[u],ff,14,k=.4); q=s.gv[u]*.4+q*.6; N=s.normals(q,ff); low=1-smooth(q[:,2],B['spine_03'][0][2],B['spine_03'][0][2]+.16)
                q=q+N*(.014+.016*low+.006*np.sin(q[:,0]*70+q[:,2]*40)*low)[:,None]; o=mesh('mantle',q,ff,m_cloth(fig['mantle'],'wool' if L['cloth']!='silk' else 'silk',fig.get('trim')),sub=1,solid=.009,attrs={'trim':np.zeros(len(q))}); s.add(o,q,s.near(q))
                s.bvh2=BVHTree.FromPolygons([Vector(p) for p in q],ff)
        if fig.get('armor'):
            m=(abs(s.gv[:,0])<abs(B['upperarm_r'][0][0])*.98)&(s.gv[:,2]>wz+.0)&(s.gv[:,2]<B['clavicle_r'][0][2]+.01); ta=np.where(s.gv[:,0]<0,s.limb_t(s.gv,'upperarm_r'),s.limb_t(s.gv,'upperarm_l')); m&=ta<.12
            fs=[f for f in s.gf if all(m[i] for i in f)]; u=np.unique(np.concatenate(fs)); mp=-np.ones(len(m),int); mp[u]=np.arange(len(u)); ff=[tuple(int(mp[i]) for i in f) for f in fs]; q=s.gv[u]; bv=s.v0[s.body_i]; _,ii=s.kd.query(q); q=q*.35+bv[ii]*.65; N=s.normals(q,ff); q=s.relax(q+N*.022,ff,2); o=mesh('armor',q,ff,m_metal(fig['armor']),sub=1,solid=.008); s.add(o,q,s.near(q))
        if fig.get('belt'):
            P=s.ring(c+[0,0,.008],U,Vv,48,.006); ml=m_metal(fig['belt'],.3) if fig['belt'] in ('#e8b830','#c8a040','#c89a40') else m_leather(fig['belt'])
            s.band('belt',P,Z,.05*k,.009,ml); b=P[np.argmin(P[:,1])]; bv,bf=lathe([(.0,.012),(.018,.011),(.026,.005),(.028,0),(.028,-.004)],24); R=np.array([[1,0,0],[0,0,-1],[0,1,0]]).T; bv=bv@R.T; bv=bv*[1,1,1]+b+[0,-.012,0]; o=mesh('buckle',bv,bf,m_metal('#e8c040',.3)); s.add(o,bv,s.near(bv))
            if fig['belt'] not in ('#e8b830',):
                pts=[b+[.03,-.012,0],b+[.045,-.02,-.05],b+[.05,-.018,-.14],b+[.055,-.02,-.22]]
        if fig.get('sash'):
            up=B['clavicle_l'][0]+[.06,0,-.01]; lo=np.array([-.13,c[1],wz]); mid=(up+lo)/2; mid[1]=c[1]; w=n(up-lo); w[1]=0; w=n(w); P=s.ring(mid,w,Vv,64,.010,1.); nr=n(np.cross(w,Vv)); s.band('sash',P,nr*np.sign(nr[2]+1e-6),.085*k,.007,m_cloth(fig['sash'],'silk'),crown=.2)
        if fig.get('bracers'):
            ml=m_metal(fig['bracers'],.5) if fig['bracers'] in ('#e8b830','#9a7a3a','#b08a40') else m_leather(fig['bracers'])
            for sd in '_r','_l':
                a,e=B['lowerarm'+sd][0],B['lowerarm'+sd][1]; d=n(e-a); u=n(np.cross(d,[0,0,1.])); w=np.cross(d,u); bb=BVHTree.FromPolygons([Vector(p) for p in s.v0[s.body_i]],s.bodyfaces()); V=[];F=[]; ts=np.linspace(.42,.90,9); m=28
                for i,t in enumerate(ts): V.append(s.ring(a+(e-a)*t,u,w,m,.006+.004*(i in(0,1,7,8)),.12,bb))
                V=np.concatenate(V); F=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(len(ts)-1) for j in range(m)]; o=mesh('bracer',V,F,ml,sub=1,solid=.005); s.add(o,V,s.near(V))
        s.shoes()
    def bodyfaces(s):
        if not hasattr(s,'_bf'):
            m=-np.ones(len(s.v0),int); m[s.body_i]=np.arange(len(s.body_i)); s._bf=[tuple(int(m[i]) for i in s.faces[j]) for j in np.where(s.fg==s.groups.index('body'))[0]]
        return s._bf
    def shoes(s):
        B=s.B; ml=m_leather(s.fig['feet']) if s.fig['feet'] not in('#e8b830','#c89a40') else m_metal(s.fig['feet'],.3); bb=BVHTree.FromPolygons([Vector(p) for p in s.v0[s.body_i]],s.bodyfaces()); v=s.v0[s.body_i]
        for sd,sg in (('_r',-1),('_l',1)):
            m=(v[:,0]*sg>0)&(v[:,2]<B['foot'+sd][1][2]+.03); f=v[m]; lo=f[:,2].min()
            # Sole: outline of the foot from above, a little larger.
            c=f.mean(0); a=np.arctan2(f[:,1]-c[1],f[:,0]-c[0]); r=np.hypot(f[:,1]-c[1],f[:,0]-c[0]); N=36; out=[]
            for i in range(N): t=-pi+2*pi*(i+.5)/N; q=np.abs((a-t+pi)%(2*pi)-pi)<.16; out.append(r[q].max() if q.any() else .04)
            out=np.convolve(np.tile(out,3),np.ones(3)/3,'same')[N:2*N]+.007; t=-pi+2*pi*(np.arange(N)+.5)/N; ring=np.stack([c[0]+out*np.cos(t),c[1]+out*np.sin(t)],1)
            V=np.concatenate([np.c_[ring*.97+c[:2]*.03,np.full(N,lo+.004)],np.c_[ring,np.full(N,lo)],np.c_[ring,np.full(N,lo-.012)],np.c_[ring*.98+c[:2]*.02,np.full(N,lo-.015)]]); F=[(i*N+j,(i+1)*N+j,(i+1)*N+(j+1)%N,i*N+(j+1)%N) for i in range(3) for j in range(N)]+[tuple(range(N)),tuple(range(3*N,4*N))[::-1]]
            o=mesh('sole',V,F,ml); s.add(o,V,s.near(V)); an=B['foot'+sd][0]; toe=B['foot'+sd][1]; fw=n((toe-an)*[1,1,0]); sidev=np.cross(fw,Z)
            for tt,tilt in ((.35,.45),(.62,.15),(.95,-.05)):
                cc=an+(toe-an)*tt; cc[2]=lo+.03; w=n(Z*cos(tilt)-fw*sin(tilt)*-1); P=s.ring(cc,sidev,w,24,.004,.12,bb); nr=n(np.cross(sidev,w)); s.band('strap',P,nr,.016,.004,ml)
            for h in ((.02,.06,.10,.14) if s.fig.get('skirt')=='tunic' else (.02,)):
                cc=an+(B['calf'+sd][0]-an)*(h/.44); P=s.ring(cc,X,Y,24,.003,.12,bb); s.band('strap',P,n(Z+X*.25*(1 if int(h*100)%4 else -1)),.012,.004,ml)
    def gear(s):
        fig=s.fig; B=s.B; k=s.k; u=1/42.3
        if fig.get('shield'):
            g=fig['shield']; prof=[(0,.055),(.035,.052),(.05,.036),(.12,.030),(.20,.012),(.225,.004),(.235,.006),(.24,-.004),(.225,-.008)]; big=1.12
            V,F=lathe([(r*big,z) for r,z in prof],36); R=np.stack([X,Z,-Y],1); a=B['lowerarm_l'][0]; h=B['hand_l'][0]; c=a+(h-a)*.72; d=n(h-a); out=n(np.array([.9,-.45,.1])); out=n(out-d*(out@d)); R=np.stack([d,np.cross(out,d),out],1)
            q=V@R.T+c+out*.075; ins=[i for i in range(len(V))]; o=mesh('shield',q,F,m_metal(g['color'],.6),sub=1); s.rigid(o,q,'lowerarm_l'); rv=[]
            for j in range(12): t=2*pi*j/12; rv.append(ball((.215*big*cos(t),.215*big*sin(t),.010),.011,8,6))
            rv.append(lathe([(0,.075),(.03,.068),(.055,.045),(.06,.033)],24)); V2,F2=join(rv); q=V2@R.T+c+out*.075; o=mesh('boss',q,F2,m_metal(g['accent'],.3)); s.rigid(o,q,'lowerarm_l')
        if fig.get('claws'):
            P=[]
            mt=m_plain(fig['claws'],.25,.6,.6)
            for sd in '_r','_l':
                for f in('thumb','index','middle','ring','pinky'):
                    b=f+'_03'+sd; a,e=B[b][0],B[b][1]; d=n(e-a); w=n(np.cross(d,X)); L_=.055 if f!='thumb' else .04; pts=[e-d*.012+(d*t*L_+Z*-.018*t*t) for t in np.linspace(0,1,6)]; v,ff=tube(pts,[.008,.0085,.0075,.0055,.003,.0006],8); o=mesh('claw',v,ff,mt); s.rigid(o,v,b)
        if fig.get('wings'): s.wings()
    def wings(s):
        c=np.array([0,s.B['spine_03'][1][1]+.09,s.B['spine_03'][1][2]-.02]); mt=m_cloth(s.fig['wings'],'silk'); s.wg=[]
        for sg in(-1,1):
            P=[]; r=RNG(4)
            bone=[np.array([0,0,0]),np.array([.16,.10,.16]),np.array([.42,.16,.30]),np.array([.62,.18,.18])]; T=np.linspace(0,1,40)
            path=np.stack([np.interp(T*3,range(4),[b[i] for b in bone]) for i in range(3)],1); P.append(tube(path,np.interp(T,[0,.5,1],[.035,.03,.012]),10))
            for row,(ln,nf,wd) in enumerate(((.62,17,.050),(.40,18,.045),(.22,19,.040))):
                for i in range(nf):
                    t=.10+.90*i/(nf-1); p=path[int(t*39)]; an=-1.72+1.35*t**1.6+r.normal(0,.03); d=np.array([cos(an)*.9,.10+.05*row*-1,sin(an)]); d=n(d); L_=ln*(.62+.55*sin(pi*min(1,t*.85+.1))); m=9; q=np.linspace(0,1,m); side=n(np.cross(d,Y)); V=[]
                    for x in q: w=wd*(sin(pi*min(1,.16+x*.84))**.55 if x<1 else .05)*(1 if x<.75 else (1-((x-.75)/.25)**2)**.5+.05); base=p+d*L_*x+np.array([0,.03*row*-1-.05*sin(pi*x)*.4+.004*(i%2),0]); V+= [base-side*w*.5,base+Y*-.006,base+side*w*.5]
                    F=[(j*3+e,j*3+e+1,(j+1)*3+e+1,(j+1)*3+e) for j in range(m-1) for e in(0,1)]; P.append((np.array(V),F))
            V,F=join(P); V=V*[sg,1,1]*s.k; o=mesh('wing',V+c,F,mt,solid=.003,rest=V*8); s.wg.append((o,V,sg,c))
    def headgear(s):
        g=s.fig.get('head'); 
        if not g: return
        hv=s.v0[s.body_i]; bb=BVHTree.FromPolygons([Vector(p) for p in hv],s.bodyfaces()); k=s.k; c0=np.array([0,s.hc[1],0]); ez=s.ec[2]; kd=g['kind']; mt=m_metal(g['color'],.35)
        def hring(z,off,tilt=0,cnt=48): w=n(np.array([0,1.,tilt])); return s.ring(c0+[0,0,z],X,w,cnt,off,.3,bb),n(np.cross(X,w))
        def rb(o,v): s.rigid(o,v,'head')
        if kd in('band','tiara','crown'):
            z=ez+(.055 if kd!='crown' else .068)*k; P,nr=hring(z,.012 if kd=='band' else .016,.16); m=len(P); c=P.mean(0); out=P-c; out-=np.outer(out@nr,nr); out/=np.linalg.norm(out,axis=1)[:,None]
            hgt=np.full(m,.012 if kd=='band' else .010 if kd=='tiara' else .030); f=np.clip(-out[:,1],0,1)
            if kd=='tiara': hgt=.010+.034*np.clip(f,0,1)**6+.012*np.clip(f,0,1)**2*(.5+.5*np.cos(np.arange(m)*pi/2))
            if kd=='crown': hgt=.034+.034*(np.arange(m)%6==0)
            V=np.concatenate([P-nr*.012,P+out*.006-nr*.011,P+out*.007+nr*hgt[:,None]*.5,P+out*.006+nr*hgt[:,None],P+nr*hgt[:,None]]); F=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(4) for j in range(m)]; o=mesh('crown',V,F,mt,smooth_=kd!='crown'); rb(o,V)
            if kd!='band':
                st=[]; 
                for j in range(0,m,6):
                    if kd=='tiara' and f[j]<.75: continue
                    st.append(ball(P[j]+out[j]*.009+nr*.006,.0075,10,6))
                j=np.argmin(P[:,1]); st.append(ball(P[j]+out[j]*.010+nr*.016,.011,12,8)); V,F=join(st); m2=m_plain(g.get('accent','#e03a5a'),.05,1,.95); o=mesh('gems',V,F,m2); rb(o,V)
        else: s.headgear2(kd,g,mt,hring,rb,bb)
    def shell(s,name,cond,off,mt,relax=4,solid=.006,extra=None,bone='head'):
        v=s.v0[s.body_i]; fs=[f for f in s.bodyfaces() if all(cond[i] for i in f)]
        if not fs: return None
        u=np.unique(np.concatenate(fs)); mp=-np.ones(len(v),int); mp[u]=np.arange(len(u)); ff=[tuple(int(mp[i]) for i in f) for f in fs]; q=s.relax(v[u],ff,relax); N=s.normals(q,ff); o_=off(v[u]) if callable(off) else off; q=q+N*np.reshape(o_,(-1,1)) if np.ndim(o_) else q+N*o_
        q=s.relax(q,ff,relax); 
        if extra: q=extra(q)
        o=mesh(name,q,ff,mt,sub=1,solid=solid); s.add(o,q,s.near(q)) if bone is None else s.rigid(o,q,bone); return q
    def headgear2(s,kd,g,mt,hring,rb,bb):
        v=s.v0[s.body_i]; k=s.k; w=(v-s.hc)/k; x,y,z=w[:,0],w[:,1],w[:,2]; hd=s.D[s.body_i][:,s.bi['head']]>.5; ez=s.ec[2]; ear=(abs(x)>.07)&(z<.02)
        if kd in('helmet','plumes'):
            c=hd&((z>.030)|((y>-.02)&(z>-.085))|((abs(x)>.058)&(z>-.095)&(y>-.052))); s.shell('helm',c,.024*k,mt,8,.007)
            P,nr=hring(ez+.056*k,.030,.05); s.band('brim',P,nr,.022,.006,mt,np.tile(np.eye(len(s.bn),dtype=np.float32)[s.bi['head']],(48*6,1)))
            c0=s.hc+np.array([0,0,.03*k]); mh=m_hair('#7a0f0a' if g.get('accent') in('#d84a3a','#a83a2a') else g.get('accent','#7a0f0a')); r=RNG(2)
            if kd=='helmet':
                a=np.linspace(-1.05,2.15,60); base=np.stack([0*a,np.sin(a)*.135*k,np.cos(a)*.135*k],1)+c0; o=mesh('crest',*tube(base,.010,8),mt); rb(o,tube(base,.010,8)[0]); N=5200; i=r.integers(0,60,N); d=base[i]-c0; d/=np.linalg.norm(d,axis=1)[:,None]; t=np.linspace(0,1,7)[None,:,None]; p=base[i]+np.c_[r.normal(0,.010,N),r.normal(0,.004,(N,2))]; s.strands('crestH',p[:,None]+d[:,None]*t*.085*(.8+.3*r.random((N,1,1)))+np.array([0,.05,-.02])*t**2,mh,.0015)
            else:
                for j in range(11):
                    a=(j-5)/5*1.15; b=c0+np.array([sin(a)*.115,-.02,cos(a)*.125])*k; d=n(b-c0); N=420; h=r.random(N); t=np.linspace(0,1,6)[None,:,None]; p=b+d*(h*.15)[:,None]; o_=n(np.cross(d,Y)); s.strands('crestH',p[:,None]+(o_*(r.choice([-1,1],N)[:,None])+d*.8+r.normal(0,.25,(N,3)))[:,None]*t*.030,mh,.0014)
        elif kd=='hood':
            mc=m_cloth(g['color'],'wool'); c=(hd|(s.D[s.body_i][:,s.bi['neck_01']]>.3))&((z>.062)|(y>-.022)|((abs(x)>.066)&(y>-.055)))
            def ex(q): u=(q-s.hc)/k; f=np.clip((-u[:,1]-.0)/.06,0,1)*np.clip(u[:,2]/.05+.8,0,1); q=q.copy(); q[:,1]-=f*.055*k; q[:,2]+=.012*f+.02*np.clip((u[:,1])/.1,0,1)*np.clip(u[:,2]/.08,0,1); return q
            s.shell('hood',c,.030*k,mc,16,.010,ex)
            a=s.v0[s.body_i]; B=s.B; sh=(a[:,2]>B['clavicle_r'][0][2]-.09)&(a[:,2]<s.hc[2]-.09*k)&(abs(a[:,0])<.19); s.shell('hoodneck',sh,.040*k,mc,18,.010,None,None)
        elif kd=='turban':
            mc=m_cloth(g['color'],'linen'); P=[]; r=RNG(3); e=np.array([.098,.118,.09])*k; c0=s.hc+np.array([0,.004,.045])*k
            for j in range(9):
                t=np.linspace(0,2*pi,50); ti=.35*sin(j*2.1); h=-.012+j*.0125; rad=1.10-max(0,j-3)*.085; q=np.stack([e[0]*rad*np.cos(t),e[1]*rad*np.sin(t),h*k*1+ti*.05*np.sin(t+j)*k+.012*np.cos(t)*(j%2*2-1)*k],1)+c0; P.append(tube(q,.021*k,9))
            P.append(ball(c0+[0,0,.075*k],.062*k,18,10,(1,1.1,.7))); V,F=join(P); o=mesh('turban',V,F,mc,sub=1); rb(o,V); V,F=ball(c0+np.array([0,-.142*k,.02*k]),.013*k); o=mesh('gem',V,F,m_plain(g.get('accent','#e8b830'),.05,1,.95)); rb(o,V)
        elif kd=='kidaris':
            P,nr=hring(ez+.050*k,.014,.06); m=len(P); c=P.mean(0); V=[]
            for t in np.linspace(0,1,9): V.append(c+(P-c)*(1+.10*t)+nr*t*.19*k)
            V.append(c+(P-c)*.6+nr*.20*k); V.append(c+(P-c)*.02+nr*.20*k); V=np.concatenate(V); F=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(10) for j in range(m)]; o=mesh('kid',V,F,mt); rb(o,V)
            for t in(.03,.45,.93):
                q=c+(P-c)*(1.02+.10*t)+nr*t*.19*k; s.band('kb',q,nr,.022,.006,m_metal(g.get('accent','#2a3a7a'),.3),np.tile(np.eye(len(s.bn),dtype=np.float32)[s.bi['head']],(m*6,1)))
        elif kd=='nemes':
            ms=m_cloth(g['color'],'silk'); t=ms.node_tree; p=t.nodes['Principled BSDF']; w_=tex(t,'Wave',(1,1,9.)); w_.bands_direction='Z'; link(t,ramp(t,w_.outputs['Fac'],[(.49,srgb(g['color'])),(.51,srgb(g.get('accent','#2a5ad8')))]),p.inputs['Base Color']); p.inputs['Metallic'].default_value=0
            nk=s.D[s.body_i][:,s.bi['neck_01']]>.2; c=(hd|nk)&((z>.048)|(y>-.004)|((abs(x)>.060)&(y>-.045)))&(z>-.17)
            def ex(q): u=(q-s.hc)/k; f=np.clip(-u[:,2]/.12,0,1); q=q.copy(); q[:,0]*=1+.55*f*np.clip(1-u[:,2]*0,0,1); q[:,2]-=.035*f; return q
            s.shell('nemes',c,.022*k,ms,8,.008,ex)
            for sg in(-1,1):
                q=[];m=7
                for i in range(12):
                    t=i/11; 
                    for j in range(m): q.append(np.array([sg*(.075+.022*t+(j/(m-1)-.5)*.055),-.055-.075*t**.6+.012*abs(j-3)/3,-.035-.23*t])*k+s.hc)
                q=np.array(q); F=[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(11) for j in range(m-1)]; o=mesh('lappet',q,F,ms,sub=1,solid=.008); rb(o,q)
            P,nr=hring(ez+.052*k,.026,.10); s.band('nb',P,nr,.020,.006,mt,np.tile(np.eye(len(s.bn),dtype=np.float32)[s.bi['head']],(48*6,1))); f=P[np.argmin(P[:,1])]; t=np.linspace(0,1,10); V,F=tube([f+np.array([0,-.012-.028*sin(a*4),.075*a])*k for a in t],[.008,.009,.010,.011,.014,.018,.018,.014,.010,.004],10); o=mesh('uraeus',V,F,mt); rb(o,V)
        elif kd=='horns':
            mh=m_wood(g['color']); mh.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.35; P=[]
            for sg in(-1,1):
                t=np.linspace(0,1,24); q=np.stack([sg*(.055+.13*np.sin(t*1.9)),-.02+.06*t-.10*t**2,.075+.24*t**1.25+.0*t],1)*k+s.hc; P.append(tube(q,(.028*(1-t)**.8+.0015)*(1+.08*np.sin(t*60)),12))
            V,F=join(P); o=mesh('horns',V,F,mh); rb(o,V)
    def region(s,seed,N):
        """Random points on the head's skin with their normals: pick faces by area."""
        if not hasattr(s,'_hf'):
            f=[x for x in s.bodyfaces() if s.D[s.body_i[x[0]],s.bi['head']]>.5 and len(x)==4]; q=np.array(f); v=s.v0[s.body_i]; s._hf=(q,v,np.linalg.norm(np.cross(v[q[:,2]]-v[q[:,0]],v[q[:,3]]-v[q[:,1]]),axis=1)); s._hn=s.normals(v,s.bodyfaces())
        q,v,ar=s._hf; r=RNG(seed); i=r.choice(len(q),N,p=ar/ar.sum()); a,b=r.random((2,N,1)); w=[(1-a)*(1-b),a*(1-b),a*b,(1-a)*b]; p=sum(w[j]*v[q[i,j]] for j in range(4)); nn=sum(w[j]*s._hn[q[i,j]] for j in range(4)); return p,nn/np.linalg.norm(nn,axis=1)[:,None]
    def strands(s,name,P,col,rad,sheet=False):
        """Hair curves: P is strands x points x 3 in rest space (head), P moves with the head."""
        ns,np_,_=P.shape; c=bpy.data.hair_curves.new(name); c.add_curves([np_]*ns); o=bpy.data.objects.new(name,c); bpy.context.scene.collection.objects.link(o); c.materials.append(col)
        t=np.linspace(0,1,np_); r=np.tile(rad*(15000/HAIRN)**.5*(1-.75*t**2),ns).astype(np.float32); at=c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',r); s.hair.append((o,P)); return o
    def hairdo(s):
        fig=s.fig; st=fig['hairStyle']; k=s.k; r=RNG(5); e=s.ec; hc=s.hc; gear=(fig.get('head') or {}).get('kind'); mat=m_hair(s.L.get('hair',fig['hair']))
        if fig.get('hideFace'): return
        def grow(p,nr,dirf,length,npt,stiff,clump,curl=0,cr=0,seed=1,lay=.006,shell=True):
            N=len(p); step=(length/(npt-1)); P=np.zeros((N,npt,3)); P[:,0]=p; d=nr*.7+dirf(p)*.6; d/=np.linalg.norm(d,axis=1)[:,None]; q=p.copy(); rr=RNG(seed); jit=rr.normal(0,.10,(N,3)); off=lay*(.35+rr.random(N)*1.3)
            for i in range(1,npt):
                g=dirf(q)+jit; g/=np.linalg.norm(g,axis=1)[:,None]; kk=stiff**i; d=d*kk+g*(1-kk); d/=np.linalg.norm(d,axis=1)[:,None]; q=q+d*np.reshape(step,(-1,1))
                if shell:
                    # Stay just outside the skin.
                    dd,ii=s.kd.query(q); b=s.v0[s.body_i][ii]; nn=s._hn[ii]; h=((q-b)*nn).sum(1); push=np.clip(off-h,0,.05); near=dd<.06; q=q+nn*(push*near)[:,None]
                P[:,i]=q
            if clump:
                m=rr.choice(N,max(1,N//clump),replace=False); _,ci=cKDTree(p[m]).query(p); t=np.linspace(0,1,npt)[None,:,None]; C=P[m][ci]; P=P+(C-P)*(.62*t**.8)*(.7+.6*rr.random((N,1,1)))
                if curl:
                    ph=rr.random(len(m))[ci][:,None]*6.28; tt=np.linspace(0,1,npt)[None,:]; a=ph+tt*curl*6.28; amp=cr*np.minimum(1,tt*3); P[:,:,0]+=np.cos(a)*amp; P[:,:,1]+=np.sin(a)*amp*.8; P[:,:,2]+=np.sin(a*1.0+1)*amp*.7
            return P
        s.region(0,1)
        N=HAIRN; p,nr=s.region(11,N*6); u=(p-hc); x,y,z=u[:,0]/k,u[:,1]/k,u[:,2]/k
        hl=.040+ .008*np.cos(x*40)*(abs(x)<.07) - .9*np.clip(abs(x)-.045,0,1)       # hairline over the forehead and temples
        scalp=np.where(y<-.035,z>hl-.0, z>np.where(y<.03,.0+(-y+.03)*-.2-.01,-.075-.0*y)); ear=(abs(x)>.062)&(y>-.035)&(y<.028)&(z<.012); scalp&=~ear
        if st=='bald' or st=='none' : scalp[:]=False
        if gear in('helmet','plumes','hood','turban','kidaris','nemes') : scalp&=z<.05
        i=np.where(scalp)[0][:N]; p,nr=p[i],nr[i]
        if len(p):
            def d_back(q): w=q-hc; f=np.clip(-w[:,1]/.09,-1,1); return np.stack([np.sign(w[:,0])*.35*np.ones(len(q))+w[:,0]*3,np.where(w[:,2]>.0,.75,.12)*np.ones(len(q)),-.35-np.clip(.09-w[:,2],0,.2)*7],1)
            def d_long(q): w=q-hc; side=np.sign(w[:,0]+1e-6); return np.stack([side*(.55*np.clip(w[:,2]/.1,0,1)),np.where(w[:,1]<.02,1.5,.10)*np.clip(w[:,2]/.05+1.3,0.02,1),-.30-np.clip(.10-w[:,2],0,.12)*12],1)
            up=lambda q:n0(q-hc)
            def n0(a): return a/np.linalg.norm(a,axis=1)[:,None]
            if st=='short': P=grow(p,nr,d_back,(.030+.018*r.random(len(p)))*k,7,.55,14,1.1,.002)
            elif st=='curly': P=grow(p,nr,lambda q:n0(q-hc)*.9+[0,0,-.25],(.052+.03*r.random(len(p)))*k,14,.75,26,2.1,.0085,lay=.012)
            elif st=='wavy': P=grow(p,nr,d_back,(.075+.04*r.random(len(p)))*k,12,.6,24,1.25,.007,lay=.012)
            elif st=='long': P=grow(p,nr,d_long,(.20+.07*r.random(len(p)))*k,16,.5,30,1.6,.006,lay=.012)
            else: P=grow(p,nr,d_long,((.40 if not s.fem else .46)+.12*r.random(len(p)))*k,22,.5,34,2.4,.010,lay=.016)
            s.strands('hair',P,mat,.00115)
        if fig.get('beard'):
            p,nr=s.region(12,N*5); m=s.mouth; x,y,z=p[:,0]/k,(p[:,1]-s.hc[1])/k,(p[:,2]-e[2])/k; mz=(m[2]-e[2])/k
            jaw=(z<mz+.012-0*x)&(y<.0)&(z>mz-.075); cheek=(z<mz+.040)&(abs(x)>.040+.0*z)&(y<-.0)&(y>-.09)&(z>mz-.075); must=(z<mz+.024)&(z>mz+.004)&(abs(x)<.034); lips=(abs(x)<.027)&(z<mz+.008)&(z>mz-.012)
            sb=(abs(x)>.055)&(y>-.04)&(y<-.012)&(z<.03)&(z>mz); q=((jaw|cheek|must)&~lips)|sb; q&=nr[:,1]<.55; i=np.where(q)[0][:int(N*.75)]; p,nr=p[i],nr[i]; lm=must[i]
            ln=fig['beard']=='long'; L_=(np.where(z[i]<mz-.01,.20 if ln else .034,.075 if ln else .02)*(.75+.5*r.random(len(p))))*k; L_=np.where(lm,(.045 if ln else .024)*k,L_)
            f=lambda q:np.stack([np.where(abs(q[:,0])<.03,np.sign(q[:,0])*.5*(q[:,2]>m[2]-.004),-q[:,0]*2.2),np.full(len(q),-.10),np.full(len(q),-1.)],1)
            s.strands('beard',grow(p,nr,f,L_,12 if ln else 7,.5,22,1.4 if ln else 1.2,.006 if ln else .003,seed=8,lay=.006),mat,.00105)
        # Brows and lashes.
        p,nr=s.region(13,N*3); x,z=abs(p[:,0])/k,(p[:,2]-e[2])/k; ex=s.eyex/k; t=(x-(ex-.021))/.048; arch=.0165+.007*np.sin(np.clip(t,0,1)*pi*.8)-(.004 if s.fem else 0)*0; wd=(.0052 if not s.fem else .0030)*(1-.6*np.clip(t,0,1)); q=(t>0)&(t<1)&(abs(z-arch)<wd)&(p[:,1]<e[1]+.03); i=np.where(q)[0][:1500]; p,nr=p[i],nr[i]
        if len(p):
            sg=np.sign(p[:,0]); T=np.linspace(0,1,4)[None,:,None]; d=np.stack([sg*.8,np.full(len(p),.05),np.full(len(p),.35)],1)*.011*k; s.brow=len(p); o=s.strands('brow',p[:,None]+nr[:,None]*.0012+d[:,None]*T+nr[:,None]*.003*T*(1-T),mat,.0009); s.browbase=(p,)
        for gname in [g for g in s.groups if 'eyelashes-1' in g]:
            lv,lf,lu=s.sub(np.where(s.fg==s.groups.index(gname))[0],s.v0); o=mesh('lash',lv,lf,m_plain('#100a08',.6)); s.add(o,lv,np.tile(np.eye(len(s.bn),dtype=np.float32)[s.bi['head']],(len(lv),1)),lu)
    def weapon(s):
        w=s.fig.get('weapon'); s.wpn=None
        if not w or w['kind']=='none': return
        k=1/42.3; kd=w['kind']; c=w['color']; a=w.get('accent',c); P=[]
        # Built along -z..+z around the grip; +z is the business end. One game unit = 1/42.3 m.
        if kd in('staff','crook'):
            q=np.linspace(-14,30,40)*k; pts=np.stack([.004*np.sin(q*9),.004*np.cos(q*7),q],1); P.append((tube(pts,.0135+.0022*np.sin(q*40)*np.cos(q*23),12),m_wood(c)))
            if kd=='crook': t=np.linspace(0,pi*1.25,16); P.append((tube(np.stack([-.055+.055*np.cos(t),0*t,30*k+.055*np.sin(t)*1.3],1),.0125,12),m_wood(c)))
            else: P.append((tube([(0,0,29*k),(.004,0,31*k),(-.004,0,33*k),(0,0,34*k)],[.014,.022,.019,.006],12),m_wood(a)))
        elif kd=='spear':
            P.append((tube([(0,0,-16*k),(0,0,26*k)],.011,12),m_wood(c))); q=[(.0,40*k),(.010,37*k),(.026,31*k),(.020,28.5*k),(.012,27*k),(.014,24*k)]; v,f=lathe(q,4); v[:,1]*=.35; P.append(((v,f),m_metal(a,.3,False)))
        elif kd=='sword':
            v,f=lathe([(.0,25*k),(.020,22.5*k),(.026,12*k),(.021,2.2*k)],4); v[:,1]*=.25; P.append(((v,f),m_metal(a,.2,False))); P.append((tube([(-.06,0,2*k),(.06,0,2*k)],.010),m_metal(c))); P.append((tube([(0,0,-3.5*k),(0,0,2*k)],.013),m_leather('#5a3a1e'))); P.append((ball((0,0,-4*k),.018),m_metal(c)))
        elif kd=='oar':
            P.append((tube([(0,0,-20*k),(0,0,18*k)],[.016,.0145],14),m_wood(c))); q=np.linspace(0,1,10); v,f=lathe([(.016+.055*np.sin(min(1,t*1.5)*pi/2)*(1-.25*t),(-19-t*13)*k) for t in q]+[(0,-32.4*k)],16); v[:,1]*=.22; P.append(((v,[x[::-1] for x in f]),m_wood(c)))
        elif kd=='scepter':
            P.append((tube([(0,0,-5*k),(0,0,13*k)],.011,12),m_metal(c,.3,False))); P.append((lathe([(.0,12*k),(.022,13*k),(.026,14*k),(.012,15*k)],20),m_metal(c,.3))); P.append((ball((0,0,16*k),.026),m_plain(a,.05,1,.95)))
        elif kd=='torch':
            P.append((tube([(0,0,-5*k),(0,0,11*k)],[.013,.02],12),m_wood(c))); P.append((ball((0,0,12.5*k),.035,sc=(1,1,1.2)),m_glow('#ff8a2a',6)))
        elif kd=='trumpet': P.append((tube([(0,0,0),(0,0,8*k),(0,0,14*k),(0,0,17*k)],[.008,.012,.02,.045],18),m_metal(c,.2,False)))
        elif kd=='scroll':
            for sx in(-1,1): P.append((tube([(-.10,sx*.02,0),(.10,sx*.02,0)],.02,14),m_plain('#e4d3a4',.8)))
            P.append((tube([(-.125,.02,0),(.125,.02,0)],.009),m_wood(a)))
        elif kd=='sling':
            t=np.linspace(0,1,14); 
            for y in(-1,1): P.append((tube(np.stack([.018*y*np.sin(t*pi),0*t,t*12*k],1),.0032,6),m_leather(c)))
            P.append((ball((0,0,12.6*k),.028,sc=(1,.7,.8)),m_leather(a))); P.append((ball((0,-.004,12.9*k),.019,sc=(1.1,.9,.9)),m_plain('#a8a4a0',.8)))
        s.wpn=[(mesh('wpn',v,f,m,sub=0),v) for (v,f),m in P]
    # ---------------------------------------------------------------- posing
    def flap(s,q):
        for o,V,sg,c in s.wg:
            a=q['wind']*.45+.10; Mx=s.M['spine_03']; R=rotv(Y,sg*a*-1)@rotv(Z,sg*(.45 if sg<0 else .15)); q_=(V@R.T+c)@Mx[:3,:3].T+Mx[:3,3]; setv(o,q_); s.bb.append((q_[:,0].min(),q_[:,0].max(),q_[:,2].min(),q_[:,2].max()))
    def solve(s,q):
        wp=bool(s.fig.get('weapon')) and s.fig['weapon']['kind']!='none'; M=pose(s.B,q,wp and q.get('hold',True)); s.MM=np.stack([M[b] for b in s.bn]); return M
    def act(s,name,ps): return act(name,ps,name in('idle','walk','run','win','dizzy'))
    def plant(s,q):
        """Both feet on the floor in standing poses: straighten the knee of the raised foot."""
        def hgt(z):
            s.solve(z); return [min(float((s.MM[s.bi[b+sd]][:3,:3]@s.B[b+sd][0]+s.MM[s.bi[b+sd]][:3,3])[2]) for b in('foot','ball')) for sd in('_r','_l')]
        a=hgt(q)
        if abs(a[0]-a[1])<.02: return q
        i=0 if a[0]>a[1] else 1; k='kF' if i==0 else 'kB'; l='lF' if i==0 else 'lB'
        if abs(q[l])>1.2 or q['y']>3: return q
        lo,hi=0.,1.
        for _ in range(9):
            m=(lo+hi)/2; h=hgt({**q,k:q[k]*m})
            if h[i]>h[1-i]: hi=m
            else: lo=m
        return {**q,k:q[k]*hi}
    def stand(s,name,i,q):
        """Plant the feet in the frames of a move where they carry the weight."""
        fly=('run','walk','fall','dodge','death','air','airhit','sweep','fallf')
        return q if name in fly or (name=='jump' and i) or (name=='getup' and i<2) else s.plant(q)
    def cover(s,c,v):
        """The last word on cloth over body: no knee, toe or skirt may show through what is worn over it."""
        sh=c['sh']; fr=sh.w>0; X=sh.x.copy()
        if not hasattr(s,'legf'):
            lg=s.B['pelvis'][0][2]; s.legf=[f for f in s.bodyfaces() if all(s.v0[s.body_i[i]][2]<lg+.02 and abs(s.v0[s.body_i[i]][0])<.32 for i in f)]
            s.footf=[min(s.v0[s.body_i[i]][2] for i in f)<s.B['foot_l'][0][2]+.02 for f in s.legf]      # sandals stand out from the skin
        if c['kind']=='skirt': P=s.skin(v[s.body_i],s.D[s.body_i]); T=[BVHTree.FromPolygons([Vector(p) for p in P],s.legf)]; gap=.014
        else: T=[BVHTree.FromPolygons([Vector(p) for p in k['seen']],k['F']) for k in s.sheets if k['kind']=='skirt']; gap=.016
        for it in range(4):
            x=X.copy()
            for t in T:
                for i in np.where(fr)[0]:
                    h=t.find_nearest(Vector(X[i]),.09)
                    if h[0] is None: continue
                    nr=np.array(h[1]); k=float((X[i]-np.array(h[0]))@nr); g_=.036 if c['kind']=='skirt' and s.footf[h[2]] else gap
                    if k<g_: x[i]+=nr*(g_-k)
            m=np.linalg.norm(x-X,axis=1).reshape(sh.r,sh.c); X=x
            if it<3 and m.max()>.002:                              # spread the push over the folds around it
                g=x.reshape(sh.r,sh.c,3); up=np.concatenate([g[:1],g[:-1]]); dn=np.concatenate([g[1:],g[-1:]]); lf=np.roll(g,1,1); rt=np.roll(g,-1,1)
                if not sh.closed: lf[:,0]=g[:,0]; rt[:,-1]=g[:,-1]
                near=np.clip(sum(np.roll(m,k,1) for k in(-2,-1,0,1,2))*40,0,1)[...,None]*.5; g=g+((up+dn+lf+rt)/4-g)*near; X=np.where(fr[:,None],g.reshape(-1,3),X)
        X[:,2]=np.maximum(X[:,2],.004); c['seen']=X
    def pierced(s):
        """How many faces of the legs cross the skirt in the pose just set: 0 when the cloth covers them."""
        n_=0
        for c in s.sheets:
            if c['kind']!='skirt': continue
            s.cover(c,s.v_); P=s.skin(s.v_[s.body_i],s.D[s.body_i]); n_+=len({a for a,_ in BVHTree.FromPolygons([Vector(p) for p in P],s.legf).overlap(BVHTree.FromPolygons([Vector(p) for p in c['seen']],c['F']))})
        return n_
    def capsules(s,at):
        """The body as the cloth feels it."""
        B=s.B; caps=[]; bw=1+.10*min(1.6,s.L.get('beef',0))
        for sd in '_r','_l':
            h,kn,an,bl=(at(b+sd,B[b+sd][0]) for b in('thigh','calf','foot','ball')); caps+=[(h,kn,.094*bw,.070*bw),(kn,an,.070*bw,.050),(an,bl,.050,.045),(bl,at('ball'+sd,B['ball'+sd][0]+n(B['foot'+sd][1]-B['foot'+sd][0]*[1,1,0]-B['foot'+sd][1]*[0,0,1])*.085),.045,.036)]
        p=at('pelvis',B['pelvis'][0]); caps+=[(at('thigh_r',B['thigh_r'][0]),at('thigh_l',B['thigh_l'][0]),.092*bw,.092*bw),(p,at('spine_02',B['spine_02'][0]),.115*bw,.115*bw),(at('spine_02',B['spine_02'][0]),at('spine_03',B['spine_03'][1]),.12*bw,.125*bw)]
        for sd in '_r','_l': caps.append((at('upperarm'+sd,B['upperarm'+sd][0]),at('lowerarm'+sd,B['lowerarm'+sd][0]),.055*bw,.05*bw))
        return caps
    def frame(s,q,dt=1/30,settle=1,render=True,check=False):
        """Set every piece for a pose; the cloth advances `settle` steps."""
        M=s.solve(q); low=9
        v=s.v0+s.expr.get(q['expr'],0); bi_=s.body_i; pv=s.skin(v[bi_],s.D[bi_]); low=pv[:,2].min()-.015 if not q.get('air') else s.foot0
        if q['rot']: low=pv[:,2].min()-.01
        s.low=low
        U_=1/42.3; T=np.array([q['x']*U_,0,-low+q['y']*U_ if not q['rot'] else -low]); 
        s.MM[:,:3,3]+=T; s.T=T; s.M={b:s.MM[i] for i,b in enumerate(s.bn)}
        at=lambda b,p:s.M[b][:3,:3]@p+s.M[b][:3,3]; B=s.B
        caps=s.capsules(at)
        fresh=any(c.get('new',True) for c in s.sheets); was=getattr(s,'caps0',None)
        if fresh or was is None:
            # Clothes are put on with the legs together, then the legs walk to the pose inside them.
            M0=pose(s.B,{**q,'lF':.03,'kF':0,'lB':-.03,'kB':0,'rot':0}); d=s.M['pelvis']@np.linalg.inv(M0['pelvis']); was=s.capsules(lambda b,p:(lambda m:m[:3,:3]@p+m[:3,3])(d@M0[b])); settle+=24
        lerp=lambda f:[(a0+(a1-a0)*f,b0+(b1-b0)*f,ra,rb) for (a0,b0,_,_),(a1,b1,ra,rb) in zip(was,caps)]
        far=max(float(np.linalg.norm(p1-p0)) for a,b in zip(was[:8],caps[:8]) for p0,p1 in((a[0],b[0]),(a[1],b[1]))); n_=settle*3//2 if fresh else max(settle*3,int(far/.022)+1); ramp=36 if fresh else n_      # always the same fine step: a coarse one stretches the cloth to the floor, and changing it makes the cloth jump
        for c in s.sheets:
            pins=s.skin(c['pin'],c['D']); sh=c['sh']; new=c.get('new',True); skirt=c['kind']=='skirt'
            if new: sh.x=s.skin(c['rest'],np.tile(np.eye(len(s.bn),dtype=np.float32)[s.bi['pelvis' if skirt else 'spine_03']],(len(c['rest']),1))); sh.p=sh.x.copy(); c['new']=False; c['last']=pins
            for j in range(n_):
                f=min(1,(j+1)/ramp); f0=min(1,j/ramp)
                if f>f0: mv=(pins-c['last']).mean(0)*(f-f0)*.8; fr=sh.w>0; sh.x[fr]+=mv; sh.p[fr]+=mv      # worn cloth goes along with the body: only part of it lags
                w=q['wind']; cp=lerp(f); cp=cp[:10] if skirt else cp
                sh.step(c['last']+(pins-c['last'])*f,cp,dt=dt/3,wind=(w*9,0,abs(w)*2),iters=8,damp=.975,grip=.15)
            c['last']=pins
        s.caps0=caps; s.v_=v
        # A foot that starts inside a robe and kicks out would burst through it: then the robe is put on again with the legs together
        # and the leg swings up from the hip, so the foot leaves under the hem and the shin lifts the cloth.
        skirt=next((c for c in s.sheets if c['kind']=='skirt'),None)
        if skirt and (check or render) and (bad:=s.pierced())>3:
            sh=skirt['sh']; keep=(sh.x.copy(),sh.p.copy(),sh.side); pins=s.skin(skirt['pin'],skirt['D']); w=q['wind']; best=bad
            for knee in (1,0):                                         # the knee bends along with the swing, or only once the leg is up
                sh.x=(np.c_[skirt['rest'],np.ones(len(skirt['rest']))]@s.M['pelvis'].T)[:,:3]; sh.p=sh.x.copy(); sh.side=None
                for j in range(72):
                    f=min(1,(j+1)/54); k=f if knee else max(0,f*2-1); g=f if knee else min(1,f*1.6); M0=pose(s.B,{**q,'lF':.03+(q['lF']-.03)*g,'lB':-.03+(q['lB']+.03)*g,'kF':q['kF']*k,'kB':q['kB']*k}); d=s.M['pelvis']@np.linalg.inv(M0['pelvis'])
                    sh.step(pins,(caps if f==1 else s.capsules(lambda b,p:(lambda m:m[:3,:3]@p+m[:3,3])(d@M0[b])))[:10],dt=dt/3,wind=(w*9,0,abs(w)*2),iters=8,damp=.975,grip=.15)
                n_=s.pierced()
                if n_<best: best=n_; keep=(sh.x.copy(),sh.p.copy(),sh.side)
                if best<=3: break
            sh.x,sh.p,sh.side=keep
            if os.environ.get('CHECK'): print('R',bad,'->',best,flush=True)
        if render:
            for c in s.sheets: s.cover(c,v)
        if not render: return
        s.bb=[]; bb=lambda a:s.bb.append((a[...,0].min(),a[...,0].max(),a[...,2].min(),a[...,2].max()))
        for o,rv,D,ex in s.pieces:
            if ex is not None: rv=v[ex]
            q_=s.skin(rv,D); setv(o,q_); bb(q_)
        for c in s.sheets: setv(c['o'],c['seen']); bb(c['seen'])
        Mh=s.M['head']; e=s.expr.get(q['expr'],0)
        for o,P in s.hair:
            Q=P
            if o.name.startswith('brow') and not np.isscalar(e):
                _,ii=s.kd.query(P[:,0]); Q=P+e[s.body_i[ii]][:,None]
            if o.name.startswith('beard') and not np.isscalar(e): _,ii=s.kd.query(P[:,0]); Q=P+e[s.body_i[ii]][:,None]
            W=Q@Mh[:3,:3].T+Mh[:3,3]
            if o.name.startswith('hair') and s.fig['hairStyle'] in('long','flow') or (o.name.startswith('beard') and s.fig.get('beard')=='long'):
                # Long hair hangs from the head: the further down the strand, the more it follows gravity and the wind.
                L=np.linalg.norm(np.diff(Q,axis=1),axis=2); a=np.concatenate([np.zeros((len(Q),1)),np.cumsum(L,1)],1); k=smooth(a,.10,.40)[...,None]; root=W[:,:1]; up=Mh[:3,:3]@Z; d=W-root; ax=np.cross(up,Z); an=np.arcsin(np.clip(np.linalg.norm(ax),0,1)); 
                if an>.02: G=root+d@rotv(ax,an).T; W=W+(G-W)*k*.85
                W=W+np.array([1.,0,.18])*(q['wind']*.34*a**1.25*2.2)[...,None]
                # Keep it outside the shoulders and back.
                for A,Bb,ra,rb in caps[9:]+[]:
                    dd=Bb-A; t=np.clip(((W-A)@dd)/(dd@dd),0,1); qk=A+t[...,None]*dd; o_=W-qk; l=np.linalg.norm(o_,axis=2)+1e-9; r_=ra+(rb-ra)*t+.03; m=l<r_; W[m]=qk[m]+o_[m]*(r_[m]/l[m])[:,None]
            bb(W); o.data.position_data.foreach_set('vector',W.astype(np.float32).ravel()); o.data.update_tag()
        if s.fig.get('wings'): s.flap(q)
        if s.wpn:
            h=(at('middle_01_r',B['middle_01_r'][0])+at('middle_02_r',B['middle_02_r'][1]))/2*.55+at('hand_r',(B['hand_r'][0]+B['middle_01_r'][0])/2)*.45; w=q['wpn']; d=n(np.array([sin(w),-.06,-cos(w)])); u=n(np.cross([0,1.,0],d)); R=np.stack([u,np.cross(d,u),d],1); s.grip=h
            for o,v_ in s.wpn: setv(o,v_@R.T+h); bb(v_@R.T+h)
# ---------------------------------------------------------------- photography
PPU=5; UNIT=1/42.3
def stage(w,h,ox,oy,spp):
    """Orthographic camera framed like the game's sprite boxes (feet at ox, oy)."""
    sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='FAST'; c.denoising_quality='BALANCED'; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=3; c.transmission_bounces=2; c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.caustics_reflective=False; c.caustics_refractive=False
    sc.render.film_transparent=True; sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.resolution_percentage=100; sc.render.use_persistent_data=True; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.05; sc.cycles_curves.shape='RIBBONS'; sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('THR','4'))
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; m=UNIT/PPU; cam.ortho_scale=max(w,h)*m; o=bpy.data.objects.new('c',cam); sc.collection.objects.link(o); sc.camera=o; o.location=((w/2-ox)*m,-6,(oy-h/2)*m+.0); o.rotation_euler=(pi/2,0,0)
    def area(loc,size,power,col):
        l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=col; q=bpy.data.objects.new('l',l); sc.collection.objects.link(q); q.location=loc; q.rotation_euler=(Vector((0,0,.95))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-1.9,-3.0,3.4),1.0,230,(1,.90,.76)); area((2.6,-2.6,1.6),2.2,34,(.72,.84,1)); area((2.3,2.2,2.6),1.0,190,(1,.86,.66)); area((-2.6,2.0,2.2),1.2,85,(.62,.78,1))
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; bg=t.nodes['Background']; g=t.nodes.new('ShaderNodeTexGradient'); tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,pi/2,0); t.links.new(tc.outputs['Generated'],mp.inputs['Vector']); t.links.new(mp.outputs['Vector'],g.inputs['Vector']); r=t.nodes.new('ShaderNodeValToRGB'); t.links.new(g.outputs['Fac'],r.inputs['Fac']); e=r.color_ramp.elements; e[0].color=(.20,.24,.34,1); e[1].color=(.09,.06,.045,1); t.links.new(r.outputs['Color'],bg.inputs['Color']); bg.inputs['Strength'].default_value=.8
    vl=sc.view_layers[0]; vl.use_pass_normal=True; a=vl.aovs.add(); a.name='mat'; a.type='COLOR'
    return sc
if __name__=='__main__':
    A=sys.argv[1:]; ids=A[0].split(','); anim,i=(A[1] if len(A)>1 else 'idle:0').split(':'); zoom=float(A[2]) if len(A)>2 else 1; spp=int(A[3]) if len(A)>3 else 24
    data=json.load(open('poses.json'))
    for id in ids:
        reset(); t=time.time(); f=Fighter(id,data[id]['fig']); q=dict(data[id]['anims'][anim][int(i)]); f.foot0=0; t1=time.time()
        f.frame(q,settle=70); t2=time.time(); PPU=5*zoom; w,h=int(100*PPU),int(98*PPU); oy=int(94*PPU); 
        if zoom>3: w=h=int(26*PPU); oy=int(82*PPU)
        sc=stage(w,h,w//2 if zoom<=3 else w//2-int(3*PPU),oy,spp); sc.render.filepath=f'/home/user/estudio3d/out/{id}_{anim}{i}{"_z" if zoom>3 else ""}.png'; bpy.ops.render.render(write_still=True); print(id,'build %.1f cloth %.1f render %.1f'%(t1-t,t2-t1,time.time()-t2))
