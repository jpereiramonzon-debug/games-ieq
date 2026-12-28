"""Human body from the MakeHuman base mesh and shape targets (all CC0), with skeleton and weights."""
import gzip, json, os
import numpy as np
D='/home/user/estudio3d/src/mpfb2/src/mpfb/data/'
_cache={}
def load_base():
    if 'b' in _cache: return _cache['b']
    v=[];vt=[];faces=[];fuv=[];fg=[];groups=[];g=-1
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': v.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': vt.append([float(x) for x in p[1:3]])
        elif p[0]=='g':
            if p[1] not in groups: groups.append(p[1])
            g=groups.index(p[1])
        elif p[0]=='f':
            q=[x.split('/') for x in p[1:]]
            faces.append([int(a[0])-1 for a in q]); fuv.append([int(a[1])-1 for a in q] if len(q[0])>1 and q[0][1] else None); fg.append(g)
    _cache['b']=(np.array(v),np.array(vt),faces,fuv,np.array(fg),groups); return _cache['b']
def target(path):
    if path in _cache: return _cache[path]
    f=D+'targets/'+path+'.target.gz'
    idx=[];d=[]
    for l in gzip.open(f,'rt'):
        if l[0]=='#' or not l.strip(): continue
        p=l.split(); idx.append(int(p[0])); d.append([float(x) for x in p[1:4]])
    _cache[path]=(np.array(idx,int),np.array(d).reshape(-1,3)); return _cache[path]
def shape(targets):
    """Base mesh plus weighted targets, in metres, z up, facing -y."""
    v=load_base()[0].copy()
    for t,w in targets.items():
        if abs(w)<1e-4: continue
        i,d=target(t); v[i]+=d*w
    v=v*0.1
    return np.stack([v[:,0],-v[:,2],v[:,1]],1)
def macro(fem,muscle,weight,old,eth=(.75,.1,.15)):
    """MakeHuman macro shape: muscle and weight 0..1, old 0..1."""
    s='female' if fem else 'male'; T={}
    ages={'young':1-old,'old':old}
    m={'minmuscle':max(0,1-2*muscle),'averagemuscle':1-abs(2*muscle-1),'maxmuscle':max(0,2*muscle-1)}
    w={'minweight':max(0,1-2*weight),'averageweight':1-abs(2*weight-1),'maxweight':max(0,2*weight-1)}
    for a,ka in ages.items():
        for e,ke in zip(('caucasian','asian','african'),eth): T[f'macrodetails/{e}-{s}-{a}']=ka*ke
        for mm,km in m.items():
            for ww,kw in w.items():
                if ka*km*kw>0: T[f'macrodetails/universal-{s}-{a}-{mm}-{ww}']=ka*km*kw
                p=f'macrodetails/proportions/{s}-{a}-{mm}-{ww}-idealproportions'
                if ka*km*kw>0 and os.path.exists(D+'targets/'+p+'.target.gz'): T[p]=ka*km*kw*.8
    return T
def rig(v):
    """Bones (head, tail, parent) placed on the shaped body, and vertex weights."""
    _,_,faces,_,fg,groups=load_base()
    r=json.load(open(D+'rigs/standard/rig.game_engine.json')); W=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']
    cube={}
    for f,g in zip(faces,fg):
        n=groups[g]
        if n.startswith('joint-'): cube.setdefault(n,set()).update(f)
    def pos(e):
        s=e.get('strategy')
        if s=='CUBE': return v[list(cube[e['cube_name']])].mean(0)
        if s=='VERTEX': return v[e['vertex_index']]
        if s=='MEAN': return v[e['vertex_indices']].mean(0)
        return np.array(e['default_position'])
    B={k:(pos(b['head']),pos(b['tail']),b['parent'],b.get('roll',0)) for k,b in r.items()}
    return B,W
if __name__=='__main__':
    _,_,f,_,fg,gr=load_base()
    for i,g in enumerate(gr):
        n=(fg==i).sum()
        if n>12: print(g,n)
    v=shape(macro(False,.7,.5,0)); b=v[np.unique(np.concatenate([f[i] for i in np.where(fg==gr.index('body'))[0]]))]; print(b.min(0),b.max(0))
    B,_=rig(v)
    for k in ('pelvis','spine_03','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_r','calf_r','foot_r','head'): print(k,B[k][0].round(3),B[k][1].round(3))
