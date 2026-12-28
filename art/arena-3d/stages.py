"""The nine places of the arena in 3D: far, mid (alpha) and floor layers seen from the height of the fighters.
usage: stages.py id[,id] [scale] [spp]"""
from studio import *
from scipy.ndimage import map_coordinates
from PIL import Image
import OpenEXR
WU=480; DEPTH=10; U=1/42.3
def vnoise(p,seed=0):
    p=np.asarray(p,float); i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); r=0
    for dx in(0,1):
        for dy in(0,1):
            for dz in(0,1):
                h=(i[...,0]+dx)*374761393+(i[...,1]+dy)*668265263+(i[...,2]+dz)*2147483647+seed*1274126177; h=(h^(h>>13))*1274126177; h=((h^(h>>16))&0xffffff)/0xffffff
                r=r+h*np.where(dx,f[...,0],1-f[...,0])*np.where(dy,f[...,1],1-f[...,1])*np.where(dz,f[...,2],1-f[...,2])
    return r
def fbm(p,o=5,seed=0,g=.5):
    a=.5;s=0;p=np.asarray(p,float)
    for k in range(o): s=s+a*vnoise(p,seed+k); p=p*2.03+3.1; a*=g
    return s
_tex=tex
def tex(t,kind,scale,detail=None,rough=None,distort=None,coord=None):
    k={}
    if detail is not None: k['Detail']=detail
    if rough is not None: k['Roughness']=rough
    if distort is not None: k['Distortion']=distort
    x=_tex(t,kind,scale,**k)
    if coord:
        g=t.nodes.new('ShaderNodeNewGeometry'); m=x.inputs['Vector'].links[0].from_node; link(t,g.outputs['Position'],m.inputs['Vector'])
    return x
L={'far':[],'mid':[],'floor':[]}
def put(o,l): L[l].append(o); return o
def rockmat(name,c1,c2,scale=3.,rough=.85,bumpd=.05,moss=None,spec=.3,crack=True):
    m,t,p=nodes(name); a=tex(t,'Noise',scale,detail=9,rough=.62,coord='pos'); b=tex(t,'Noise',scale*6,detail=6,coord='pos'); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[0].default_value=.35; link(t,ramp(t,a.outputs['Fac'],[(.3,srgb(c1)),(.7,srgb(c2))]),mx.inputs[6]); link(t,ramp(t,b.outputs['Fac'],[(.3,srgb(c1)),(.75,mul(srgb(c2),1.15))]),mx.inputs[7]); col=mx.outputs[2]
    if moss:
        g=t.nodes.new('ShaderNodeNewGeometry'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); link(t,g.outputs['Normal'],sp.inputs[0]); mm=t.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY'; link(t,sp.outputs['Z'],mm.inputs[0]); link(t,a.outputs['Fac'],mm.inputs[1]); m2=t.nodes.new('ShaderNodeMix'); m2.data_type='RGBA'; link(t,ramp(t,mm.outputs[0],[(.50,(0,0,0)),(.62,(1,1,1))]),m2.inputs[0]); link(t,col,m2.inputs[6]); m2.inputs[7].default_value=(*srgb(moss),1); col=m2.outputs[2]
    link(t,col,p.inputs['Base Color']); p.inputs['Roughness'].default_value=rough; p.inputs['Specular IOR Level'].default_value=spec
    n1=bump(t,p,a.outputs['Fac'],.8,bumpd); bump(t,p,b.outputs['Fac'],.5,bumpd*.35,n1); return m
def brick(name,c1,c2,mortar,sx,sy,rough=.8,gloss=0,axis='xz',bumpd=.02):
    m,t,p=nodes(name); g=t.nodes.new('ShaderNodeNewGeometry'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); link(t,g.outputs['Position'],sp.inputs[0]); cb=t.nodes.new('ShaderNodeCombineXYZ'); ad=t.nodes.new('ShaderNodeMath'); link(t,sp.outputs['X'],ad.inputs[0])
    if axis=='xz': link(t,sp.outputs['Y'],ad.inputs[1])
    else: ad.inputs[1].default_value=0
    link(t,ad.outputs[0],cb.inputs[0]); link(t,sp.outputs['Z' if axis=='xz' else 'Y'],cb.inputs[1]); b=t.nodes.new('ShaderNodeTexBrick'); link(t,cb.outputs[0],b.inputs['Vector']); b.inputs['Scale'].default_value=1; b.inputs['Brick Width'].default_value=sx; b.inputs['Row Height'].default_value=sy; b.inputs['Mortar Size'].default_value=min(sx,sy)*.025; b.inputs['Mortar Smooth'].default_value=.4; b.inputs['Color1'].default_value=(*srgb(c1),1); b.inputs['Color2'].default_value=(*srgb(c2),1); b.inputs['Mortar'].default_value=(*srgb(mortar),1)
    n=tex(t,'Noise',2.2,detail=8,coord='pos'); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.75; link(t,b.outputs['Color'],mx.inputs[6]); link(t,ramp(t,n.outputs['Fac'],[(.25,(.45,.42,.40)),(.7,(1.1,1.08,1.05))]),mx.inputs[7]); link(t,mx.outputs[2],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rough
    if gloss: r=ramp(t,n.outputs['Fac'],[(.3,(rough*.5,)*3),(.75,(rough*1.6,)*3)]); link(t,r,p.inputs['Roughness'])
    n1=bump(t,p,b.outputs['Fac'],-1.,bumpd); bump(t,p,tex(t,'Noise',14,detail=6,coord='pos').outputs['Fac'],.35,.02,n1); return m
def box(c,s,mat,l,rot=0,bev=.02):
    x,y,z=np.array(s)/2; V=np.array([[a*x,b*y,d*z] for a in(-1,1) for b in(-1,1) for d in(-1,1)]); F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; V=V@rotv(Z,rot).T+np.array(c); o=mesh('box',V,F,mat,sub=0,smooth_=False)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return put(o,l)
def rock(c,s,mat,l,seed=0,k=.5,sub=4):
    V,F=ball((0,0,0),1,2**sub+8,2**(sub-1)+4); d=fbm(V*1.3+seed*7.7,5,seed); V=V*(1+k*(d-.5)*2)[:,None]; q=np.round(fbm(V*2+seed,2,seed+9)*5)/5; V=V*(.9+.2*q)[:,None]; V=V*np.array(s)+np.array(c); return put(mesh('rock',V,F,mat,sub=1),l)
def terrain(x0,x1,y0,y1,nx,ny,h,mat,l):
    x,y=np.meshgrid(np.linspace(x0,x1,nx),y0+(y1-y0)*np.linspace(0,1,ny)**1.7); z=h(x,y); V=np.stack([x,y,z],-1).reshape(-1,3); F=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]; return put(mesh('ter',V,F,mat),l)
def pillar(c,r,h,mat,l,kind='plain',mat2=None):
    if kind=='lotus': P=[(r*1.5,0),(r*1.5,.12),(r*1.1,.16),(r*1.0,.4),(r*1.04,h*.4),(r*.9,h*.78),(r*.92,h*.80),(r*.92,h*.82),(r*1.05,h*.86),(r*1.5,h*.94),(r*1.75,h*.97),(r*1.75,h)]
    elif kind=='bull': P=[(r*1.6,0),(r*1.6,.2),(r*1.25,.35),(r*1.0,.6),(r*.94,h*.8),(r*1.25,h*.83),(r*1.25,h*.87),(r*1.0,h*.9),(r*1.6,h*.96),(r*1.6,h)]
    else: P=[(r*1.4,0),(r*1.4,.1),(r*1.15,.18),(r,.26),(r*.9,h*.86),(r*1.05,h*.88),(r*1.3,h*.94),(r*1.45,h*.95),(r*1.45,h)]
    V,F=lathe(P,48)
    if kind!='lotus': a=np.arctan2(V[:,1],V[:,0]); fl=(V[:,2]>.4)&(V[:,2]<h*.84); V[:,:2]*=np.where(fl,1-.05*np.abs(np.sin(a*10)),1)[:,None]
    put(mesh('pil',V+np.array(c),F,mat,sub=1),l)
    if mat2:
        for t in ((.30,.33),(.55,.58),(.76,.80)) if kind=='lotus' else ((.83,.87),):
            rr=np.interp((t[0]+t[1])/2*h,[p[1] for p in P],[p[0] for p in P]); V,F=lathe([(rr*.98,t[0]*h),(rr*1.035,t[0]*h+.01),(rr*1.035,t[1]*h),(rr*.98,t[1]*h+.01)],48); put(mesh('ring',V+np.array(c),F,mat2),l)
def fire(c,s,l,power=60,col=(1,.45,.12),bowl=True):
    x,y,z=c; bowl and put(mesh('bowl',*lathe([(0,0),(.06*s,.02*s),(.05*s,.7*s),(.28*s,.85*s),(.34*s,1.02*s),(.30*s,1.02*s),(0,.92*s)],24),m_metal('#8a6a2a',.8)),l); 
    if bowl: L[l][-1].location=c
    li=bpy.data.lights.new('f','POINT'); li.energy=power; li.color=col; li.shadow_soft_size=.15; o=bpy.data.objects.new('f',li); bpy.context.scene.collection.objects.link(o); o.location=(x,y-.1,z+1.45*s); FL.append((x,y,z+(1.0*s if bowl else 0),s))
FL=[]
def tree(c,h,mat,l,seed,spread=.6,depth=5):
    r=RNG(seed); P=[]
    def br(p,d,ln,rad,k):
        q=[p];
        for i in range(5): d=n(d+r.normal(0,.16,3)+np.array([0,0,.03])); q.append(q[-1]+d*ln/5)
        P.append(tube(q,np.linspace(rad,rad*.62,6),7))
        if k>0:
            for _ in range(2 if k<depth-1 else 3): dd=n(d+r.normal(0,spread,3)*np.array([1,.7,1])+np.array([0,0,.15])); br(q[-1 if r.random()<.6 else -2],dd,ln*(.62+.2*r.random()),rad*.6,k-1)
    br(np.array(c,float),np.array([.05,0,1.]),h*.32,h*.045,depth); V,F=join(P); return put(mesh('tree',V,F,mat),l)
def tent(c,s,col,l,rot=0):
    V=[];F=[];m=24;R=RNG(int(c[0]*10)%97)
    for i,t in enumerate(np.linspace(0,1,9)):
        for j in range(m):
            a=2*pi*j/m; k=(1-t)**.85*(1+.12*abs(sin(a*3))); V.append([cos(a)*1.5*k*s,sin(a)*1.1*k*s,t*1.9*s-.10*s*sin(pi*t)*abs(cos(a*3))])
    F=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(8) for j in range(m)]; put(mesh('tent',np.array(V)+np.array(c),F,m_cloth(col,'wool'),sub=1),l); put(mesh('pole',*tube([np.array(c)+[0,0,1.8*s],np.array(c)+[0,0,2.25*s]],.03*s),m_wood('#5a3a20')),l)
def banner(c,h,col,l,em='#e8b830'):
    put(mesh('pole',*tube([np.array(c),np.array(c)+[0,0,h]],.03),m_wood('#6a4a2a')),l); x,z=np.meshgrid(np.linspace(0,.75,14),np.linspace(0,1.3,16)); y=.08*np.sin(x*9+z*2)*x; V=np.stack([x,y,h-.1-z-(np.abs(x-.375)<.12)*0],-1).reshape(-1,3)+np.array(c); put(mesh('ban',V,[(j*14+i,j*14+i+1,(j+1)*14+i+1,(j+1)*14+i) for j in range(15) for i in range(13)],m_cloth(col,'wool'),sub=1),l)
def grass(area,N,cols,l,h=.22,seed=1,zf=None):
    r=RNG(seed); x=r.uniform(area[0],area[1],N); y=area[2]+(area[3]-area[2])*r.random(N)**1.6; k=vnoise(np.stack([x*.6,y*.6,x*0],-1),seed)>.45; x,y=x[k],y[k]; N=len(x); z=zf(x,y) if zf else 0*x; a=r.uniform(0,2*pi,N); hh=h*(.4+r.random(N)); t=np.linspace(0,1,5); P=np.stack([x[:,None]+np.cos(a)[:,None]*t**2*hh[:,None]*.5,y[:,None]+np.sin(a)[:,None]*t**2*hh[:,None]*.5,z[:,None]+t*hh[:,None]],-1)
    for i,c in enumerate(cols):
        Q=P[i::len(cols)]; cu=bpy.data.hair_curves.new('g'); cu.add_curves([5]*len(Q)); o=bpy.data.objects.new('g',cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m_plain(c,.8)); cu.position_data.foreach_set('vector',Q.astype(np.float32).ravel()); at=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',np.tile(np.array([.006,.005,.004,.003,.0005],np.float32),len(Q))); put(o,l)
def sky(top,mid,hor,sun=None,sunc=(1,.9,.7),strength=1.,cloud=.5,cc=(1,1,1),dark=(.4,.42,.5),stars=0,cs=1.):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; tc=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sp.inputs[0]); r=ramp(t,sp.outputs['Z'],[(.0,hor),(.10,mid),(.38,top)]); col=r
    # clouds on a plane above
    dv=t.nodes.new('ShaderNodeVectorMath'); dv.operation='DIVIDE'; mz=t.nodes.new('ShaderNodeMath'); mz.operation='ADD'; mz.inputs[1].default_value=.10; t.links.new(sp.outputs['Z'],mz.inputs[0]); cz=t.nodes.new('ShaderNodeCombineXYZ'); [t.links.new(mz.outputs[0],cz.inputs[i]) for i in range(3)]; t.links.new(tc.outputs['Generated'],dv.inputs[0]); t.links.new(cz.outputs[0],dv.inputs[1]); nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.9*cs; nz.inputs['Detail'].default_value=10; nz.inputs['Roughness'].default_value=.58; nz.inputs['Distortion'].default_value=.5; t.links.new(dv.outputs[0],nz.inputs['Vector']); mk=ramp(t,nz.outputs['Fac'],[(.62-cloud*.28,(0,0,0)),(.78-cloud*.2,(1,1,1))]); sh=ramp(t,nz.outputs['Fac'],[(.45,cc),(.78,dark)]); m=t.nodes.new('ShaderNodeMix'); m.data_type='RGBA'; t.links.new(mk,m.inputs[0]); t.links.new(col,m.inputs[6]); t.links.new(sh,m.inputs[7]); col=m.outputs[2]
    if sun is not None:
        dt=t.nodes.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; t.links.new(tc.outputs['Generated'],dt.inputs[0]); dt.inputs[1].default_value=tuple(n(np.array(sun,float))); g=ramp(t,dt.outputs['Value'],[(.86,(0,0,0)),(.985,tuple(.35*x for x in sunc)),(.9993,tuple(1.2*x for x in sunc)),(.9996,tuple(6*x for x in sunc))]); a=t.nodes.new('ShaderNodeMix'); a.data_type='RGBA'; a.blend_type='ADD'; a.inputs[0].default_value=1; t.links.new(col,a.inputs[6]); t.links.new(g,a.inputs[7]); col=a.outputs[2]
    t.links.new(col,bg.inputs['Color']); bg.inputs['Strength'].default_value=strength
def sun(d,e,c,ang=.02):
    l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=c; l.angle=ang; o=bpy.data.objects.new('s',l); bpy.context.scene.collection.objects.link(o); o.rotation_euler=Vector(-np.array(d,float)).to_track_quat('-Z','Y').to_euler()
def area(loc,to,size,e,c):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=e; l.color=c; o=bpy.data.objects.new('a',l); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
hills=lambda A,s,seed:(lambda x,y:A*fbm(np.stack([x*s,y*s,0*x],-1),6,seed)*smooth(y,26,70)-1.5+0*x)
# ------------------------------------------------------------------ places: haze colour and strength come back
def ela():
    sky(srgb('#4a86c8'),srgb('#a8c4d8'),srgb('#f0dcb8'),sun=(-.55,1,.28),strength=1.0,cloud=.55,dark=(.55,.56,.62)); sun((-.6,-.35,.75),3.6,(1,.88,.68)); sun((.4,.8,.5),.8,(.6,.75,1))
    g=rockmat('soil','#8a6a40','#b8965a',1.6,.95,.06,moss='#6a7a30'); terrain(-14,14,-6,26,120,90,lambda x,y:.10*(fbm(np.stack([x*.5,y*.5,0*x],-1),4,3)-.5)*smooth(np.abs(y),1,4),g,'floor'); grass((-9,9,1.5,16),26000,['#7a8a34','#a89a4a','#5a6e28'],'mid',.20); grass((-9,9,-3.6,-1.0),5000,['#6a7a2c','#8a8a3c'],'floor',.10,5)
    hm=rockmat('hill','#6a7a44','#b0a068',.10,1,.8,moss='#4e6428'); terrain(-120,120,26,150,220,90,lambda x,y:-2+26*fbm(np.stack([x*.022,y*.022,0*x],-1),6,4)*smooth(y,24,95)*(1-.55*np.exp(-(x/26)**2)),hm,'far')
    st=rockmat('st','#7a7468','#b8b0a0',1.8,.9,.06,moss='#6a7038')
    for i,(x,y,s) in enumerate([(-6.6,3.2,.7),(6.2,2.8,.6),(-4.4,6,.45),(4.6,7,.5),(8.4,6,1.2),(-8.6,7,1.4)]): rock((x,y,s*.25),(s*1.2,s,s*.75),st,'mid',i)
    for x,y,s,c in((-5.6,11,1.25,'#d8cbb0'),(-8.8,13,1.4,'#c8b898'),(6.6,12,1.3,'#b0452e'),(9.6,14,1.4,'#9a3a28'),(-3.0,19,1.2,'#d8cbb0'),(3.6,20,1.2,'#b0452e')): tent((x,y,0),s,c,'mid')
    banner((-3.9,8.5,0),3.0,'#2f5aa8','mid'); banner((4.4,9,0),3.0,'#b03020','mid'); tree((-7.4,8.5,0),4.6,m_wood('#5a4630'),'mid',5); 
    r=RNG(4)
    for i in range(60): rock((r.uniform(-7,7),r.uniform(-3.4,5),.02),(.05+.07*r.random(),.05+.05*r.random(),.04),st,'floor',i,sub=2)
    return '#d8d0b8',.75,1
def hall(floor_m,wall_m,col_m,ring,kind,xs,ys,h=7,r=.42,arch=None):
    box((0,6,-.05),(40,30,.1),floor_m,'floor',bev=0)
    for y in ys:
        for x in xs: pillar((x,y,0),r,h,col_m,'mid',kind,ring)
def egito():
    sky(srgb('#3f7cc0'),srgb('#c0ccd0'),srgb('#ffe0a8'),sun=(.35,1,.22),strength=1.1,cloud=.25); sun((.35,.9,.42),6,(1,.80,.5)); area((-5,-7,5),(0,3,1),4,420,(1,.82,.6))
    fm=brick('fl','#c8a878','#a88450','#5a4024',1.5,1.1,.16,1,'xy',.01); cm=rockmat('cm','#c89a5a','#e8c890',2.2,.75,.02); 
    t=cm.node_tree; p=t.nodes['Principled BSDF']; g=t.nodes.new('ShaderNodeNewGeometry'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); link(t,g.outputs['Position'],sp.inputs[0]); w=tex(t,'Brick',1,coord='pos') if False else None
    hall(fm,None,cm,m_plain('#1f5a9a',.4),'lotus',(-8.4,-5.0,5.0,8.4),(3.4,7.5,12),6.6,.52)
    for y in(3.4,7.5,12): box((0,y,6.9),(24,1.3,.7),rockmat('li','#c08a48','#e0b878',2.,.7),'mid')
    for x in(-6.7,6.7): 
        b=rockmat('stat','#3a3438','#5a5258',3,.35,.01); 
        box((x,5.6,.6),(1.1,1.1,1.2),b,'mid'); box((x,5.75,1.9),(.75,.6,1.6),b,'mid'); put(mesh('hd',*ball((x,5.6,3.0),.36,24,16,(1,.9,1.15)),b),'mid'); box((x,5.75,2.95),(.95,.35,.8),m_metal('#c8a040',.4),'mid')
    fire((-3.6,4.2,0),1.1,'mid',90); fire((3.6,4.2,0),1.1,'mid',90)
    pm=brick('pyr','#d0a868','#b88e50','#7a5a30',3.,1.4,.95); 
    for x,y,s in((-46,250,42),(38,320,58),(120,380,44)): put(mesh('pyr',np.array([[x-s,y-s,-1],[x+s,y-s,-1],[x+s,y+s,-1],[x-s,y+s,-1],[x,y,s*1.15]]),[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],pm,smooth_=False),'far')
    terrain(-260,260,18,460,160,60,lambda x,y:-1.2+4*fbm(np.stack([x*.03,y*.03,0*x],-1),4,8)*smooth(y,20,70),rockmat('sand','#d0a060','#ecc890',.2,1,.2),'far'); return '#f4d8a0',.8,1
def carmelo():
    sky(srgb('#1c2030'),srgb('#4a4654'),srgb('#c88a60'),sun=(.1,1,.10),sunc=(1,.6,.35),strength=.9,cloud=1.1,cc=(.50,.46,.50),dark=(.10,.10,.14)); sun((-.5,-.5,.6),1.8,(.75,.82,1)); area((0,10,3),(0,0,1),3,260,(1,.55,.25))
    rm=rockmat('rk','#4a4644','#8a8078',1.2,.85,.10,moss='#4a5230'); terrain(-14,14,-6,26,160,120,lambda x,y:.16*(fbm(np.stack([x*.7,y*.7,0*x],-1),5,3)-.5)*smooth(np.abs(y),.8,4),rm,'floor')
    r=RNG(3)
    for i in range(16): s=.5+r.random()*1.5; x=r.uniform(3.4,10)*r.choice([-1,1]); rock((x,r.uniform(3,12),s*.2),(s,s*.8,s*.9),rm,'mid',i)
    for x,k in((-9.5,3.4),(9.8,3.8)): rock((x,9,1),(2.6,2,k),rm,'mid',int(k*10),.6)
    st=rockmat('al','#6a625a','#a09486',2,.9,.05)
    for j in range(3):
        for i in range(5): rock((-1.2+i*.6+(j%2)*.2-.1,8.5,.3+j*.5),(.38,.5,.3),st,'mid',i+j*7,.35)
    fire((0,8.4,1.75),1.9,'mid',420,bowl=False); terrain(-120,120,26,150,200,90,lambda x,y:-3+34*fbm(np.stack([x*.02,y*.02,0*x],-1),6,14)*smooth(y,24,95),rockmat('mt','#2e3034','#5a544e',.12,1,.8),'far'); grass((-9,9,1.5,14),9000,['#5a5c30','#7a7040'],'mid',.18); return '#7a6a6c',.8,1
def jerusalem():
    sky(srgb('#2a3f78'),srgb('#c08a80'),srgb('#ffc070'),sun=(-.3,1,.12),sunc=(1,.75,.4),strength=1.,cloud=.6,cc=(1.,.72,.55),dark=(.42,.32,.42)); sun((-.4,.75,.35),4.5,(1,.70,.42)); area((-5,-7,5),(0,3,1),4,520,(1,.86,.70))
    wm=brick('jw','#d8c49a','#bca478','#7a6444',.95,.48,.85,axis='xz',bumpd=.04); fm=brick('jf','#d0bc94','#a89468','#5a4a30',1.3,.9,.30,1,'xy',.02); box((0,6,-.05),(40,30,.1),fm,'floor',bev=0)
    for x in(-8.6,8.6): box((x,8,3),(5.2,2,6),wm,'mid'); [box((x-2.2+i*.9,7.4,6.2),(.5,.8,.5),wm,'mid') for i in range(6)]
    for x in(-5.4,5.4): pillar((x,4.2,0),.36,4.6,rockmat('jm','#e0d4bc','#f4ecdc',2,.45,.01),'mid','plain',m_metal('#d8a838',.3)); fire((x*.72,3.8,0),.9,'mid',70)
    def arch(cx,y,w,h,mat,l):
        t=np.linspace(0,pi,20); V=[];F=[]
        for a in t: V+= [[cx+w*cos(a),y,h+w*sin(a)],[cx+(w+.5)*cos(a),y,h+(w+.5)*sin(a)],[cx+(w+.5)*cos(a),y+.8,h+(w+.5)*sin(a)],[cx+w*cos(a),y+.8,h+w*sin(a)]]
        F=[(i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k) for i in range(19) for k in range(4)]; put(mesh('arch',np.array(V),F,mat,smooth_=False),l)
    for x in(-3.1,3.1): box((x,11,1.6),(.7,.8,3.2),wm,'mid')
    arch(0,10.6,2.75,3.2,wm,'mid'); tw=brick('tw','#f0e2c0','#dcc89c','#a08858',2,1,.7)
    box((0,60,8),(16,14,18),tw,'far'); box((0,56,3),(30,16,6),tw,'far'); [pillar((x,46,0),.9,13,rockmat('tp','#f4ead0','#fff8e8',1,.5),'far','plain',m_metal('#e8b840',.3)) for x in(-5,-2,2,5)]; box((0,46,13.6),(14,3,1.2),m_metal('#e8c050',.4),'far')
    r=RNG(2); hm=[brick('h%d'%i,c,c,'#8a7048',.8,.4,.9) for i,c in enumerate(('#d8c094','#c8ac7c','#e4d0a8'))]
    for i in range(80): x=r.uniform(-60,60); y=r.uniform(30,110); 
    for i in range(110):
        x=r.uniform(-70,70); y=r.uniform(34,120); s=r.uniform(2,5)
        if abs(x)<16 and y<72: continue
        box((x,y,y*.05+s*.4),(s*1.2,s,s*1.2),hm[i%3],'far',r.uniform(-.2,.2))
    terrain(-140,140,24,200,120,60,lambda x,y:-1+y*.05*smooth(y,24,60)+6*fbm(np.stack([x*.03,y*.03,0*x],-1),4,5)*smooth(y,90,160),rockmat('jh','#a08a5a','#c8b080',.2,1,.3,moss='#5a6a34'),'far'); tree((-6.9,5.6,0),4.2,m_wood('#5a4a34'),'mid',11); grass((-8,-5.8,5,6.4),3000,['#5a7034'],'mid',.25); return '#f0b880',.75,1
def babilonia():
    sky(srgb('#141a3c'),srgb('#5a3050'),srgb('#e07038'),sun=None,strength=.8,cloud=.7,cc=(.9,.42,.25),dark=(.18,.10,.18)); area((-5,-7,5),(0,3,1),4,420,(1,.80,.62)); area((0,16,4),(0,4,2),4,900,(1,.42,.12))
    bm=brick('bb','#1c4a9a','#163a80','#0c2048',.6,.22,.22,1,'xz',.02); fm=brick('bf','#5a4a4a','#42363a','#1c1418',1.2,1.2,.14,1,'xy',.008); gm=m_metal('#d8a030',.35); box((0,6,-.05),(40,30,.1),fm,'floor',bev=0)
    for sx in(-1,1):
        box((sx*8.8,8,4),(6,2.4,8),bm,'mid'); box((sx*4.9,7.4,4.6),(2.2,3,9.2),bm,'mid')
        for z in(.5,2.4,4.6): box((sx*4.9,5.86,z),(2.24,.06,.16),gm,'mid',bev=.01); box((sx*8.8,6.76,z),(6,.06,.16),gm,'mid',bev=.01)
        for z in(1.45,3.5):
            for x in(4.35,5.45): V,F=lathe([(0,.05),(.05,.045),(.30,.02),(.32,0)],16); V=np.stack([V[:,0],-V[:,2],V[:,1]],1); a=np.arctan2(V[:,2],V[:,0]); q=np.hypot(V[:,0],V[:,2]); V[:,[0,2]]*=(1-.22*(np.cos(a*8)<0)*(q>.1))[:,None]; put(mesh('ros',V+np.array([sx*x,5.8,z]),F,m_plain('#f0dca0',.4)),'mid')
        fire((sx*3.4,4.6,0),1.1,'mid',110)
    a=np.linspace(0,pi,20); box((0,8.2,7.6),(8,2,2.6),bm,'mid'); [box((-3.6+i*.9,7.5,9.1),(.5,.6,.5),bm,'mid') for i in range(9)]; box((0,7.1,6.7),(7.6,.06,.2),gm,'mid')
    zg=brick('zg','#a86a40','#8a5030','#4a2a18',2,1,.9)
    for i in range(6): box((6,240,3+i*8),(96-i*15,60-i*7,8),zg,'far')
    box((6,240,51),(14,10,8),brick('zt','#2450a0','#1c4288','#0c2048',1,.5,.3),'far'); r=RNG(5)
    for i in range(80): x=r.uniform(20,90)*r.choice([-1,1]); y=r.uniform(40,120); s=r.uniform(3,7); box((x,y,s/2),(s*1.3,s,s*r.uniform(.8,1.8)),zg,'far')
    terrain(-140,140,18,200,60,40,lambda x,y:0*x-.3,rockmat('bg','#3a2420','#5a3828',.2,1,.2),'far'); return '#c05a34',.75,1
def dagom():
    sky(srgb('#140c0c'),srgb('#1c0f0c'),srgb('#2a120a'),strength=.6,cloud=.2,cc=(.2,.08,.05),dark=(.05,.02,.02)); area((-5,-7,5),(0,3,1),4,560,(1,.80,.64)); area((0,15,8),(0,10,2),3,900,(1,.42,.2))
    fm=brick('df','#5a4a42','#40342e','#140e0a',1.5,1.0,.18,1,'xy',.012); cm=rockmat('dc','#6a5648','#a08a70',1.6,.75,.03); wm=brick('dw','#4a3a30','#3a2c24','#160e0a',1.6,.8,.85); hall(fm,None,cm,m_metal('#9a6a28',.6),'bull',(-8.2,-4.8,4.8,8.2),(3.4,8,13),7,.6); box((0,24,6),(50,1,16),wm,'far'); [box((0,y,7.3),(26,1.4,.8),cm,'mid') for y in(3.4,8,13)]
    b=m_metal('#7a5a34',.9); 
    # the idol of Dagon: a man above, a fish below
    V,F=lathe([(1.5,0),(1.6,.4),(1.35,1.4),(.95,2.4),(.75,3.1),(1.15,3.9),(1.0,4.5),(.35,4.8),(.34,5.0),(.52,5.4),(.5,5.9),(.7,6.3),(.35,7.2),(0,7.4)],36); s=V[:,2]<2.6; V[:,0]*=1.0; an=np.arctan2(V[:,1],V[:,0]); V[:,:2]*=(1+.05*s*np.sign(np.sin(an*12+np.floor(V[:,2]*4)*pi)))[:,None]; put(mesh('dag',V+np.array([0,18,1.2]),F,b,sub=1),'far'); box((0,18,.6),(5,3.4,1.2),cm,'far')
    for sg in(-1,1): put(mesh('arm',*tube([np.array([sg*1.0,18,5.4]),np.array([sg*1.9,17.4,4.6]),np.array([sg*1.5,16.4,4.9])],[.34,.28,.2],12),b),'far'); put(mesh('ey',*ball((sg*.2,17.45,6.85),.07),m_glow('#ff4a1a',12)),'far'); fire((sg*3.2,4.4,0),1.15,'mid',130); fire((sg*3.4,15.5,0),1.6,'far',300)
    box((0,14,-.05),(60,22,.1),fm,'far',bev=0); [banner((x,7.2,1.6),4.2,'#7a1a14','mid') for x in(-7,6.2)]; return '#3a1a10',.35,1
def sombras():
    sky(srgb('#0a1420'),srgb('#1c3a44'),srgb('#4a7a78'),sun=(.35,1,.34),sunc=(.75,.9,1),strength=.9,cloud=.6,cc=(.30,.42,.46),dark=(.05,.08,.11)); sun((.35,.7,.6),2.6,(.55,.80,1)); area((-5,-7,5),(0,3,1),4,240,(.72,.88,1))
    g=rockmat('sg','#20261e','#3e4632',1.6,.8,.08,moss='#2c4024'); terrain(-14,14,-6,26,140,100,lambda x,y:.16*(fbm(np.stack([x*.6,y*.6,0*x],-1),5,3)-.5)*smooth(np.abs(y),.8,4),g,'floor'); w=rockmat('bark','#1c1a18','#3c3630',5,.9,.05,moss='#2a3c28'); r=RNG(8)
    for i,(x,y,h) in enumerate([(-7.6,4,7),(7.4,3.8,7.5),(-5.0,8,6),(5.6,9,6.5),(-9.6,9,8),(10,10,8),(-2.8,14,6),(3.0,15,6.5)]): tree((x,y,-.1),h,w,'mid',20+i,.75)
    for i in range(26): x=r.uniform(-60,60); y=r.uniform(26,70); tree((x,y,-1),9+r.random()*6,w,'far',60+i,.7,4)
    for i in range(12): s=.3+r.random()*.7; rock((r.uniform(3,9)*r.choice([-1,1]),r.uniform(2.6,9),s*.2),(s,s*.8,s*.7),g,'mid',i)
    grass((-9,9,1.5,14),20000,['#2a3a24','#3c4c30'],'mid',.26); terrain(-120,120,24,150,160,60,lambda x,y:-2+20*fbm(np.stack([x*.025,y*.025,0*x],-1),5,7)*smooth(y,40,110),g,'far'); st=rockmat('tomb','#4a504c','#767c74',2.4,.9,.04,moss='#3a4a2c'); [box((x,y,.5),(.6,.2,1.1),st,'mid',rr,.06) for x,y,rr in((-4.2,5,.2),(4.4,5.6,-.25),(6.4,6.4,.1))]; return '#6a9a98',1.5,1
def abismo():
    sky(srgb('#0a0412'),srgb('#1e0a30'),srgb('#4a1450'),strength=.7,cloud=.8,cc=(.38,.10,.42),dark=(.04,.01,.08)); area((-5,-7,5),(0,3,1),4,280,(.86,.72,1)); area((0,12,.4),(0,4,4),6,260,(1,.25,.12)); area((7,8,7),(0,2,1),3,300,(.6,.3,1))
    m,t,p=nodes('bas'); a=tex(t,'Noise',1.5,detail=9,coord='pos'); v=tex(t,'Voronoi',.42,coord='pos',detail=None); v.feature='DISTANCE_TO_EDGE'; link(t,ramp(t,a.outputs['Fac'],[(.3,srgb('#141018')),(.7,srgb('#3a3040'))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.4; n1=bump(t,p,a.outputs['Fac'],.8,.08); link(t,ramp(t,v.outputs['Distance'],[(.0,(1,.30,.05)),(.012,(.22,.02,.0)),(.03,(0,0,0))]),p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=2.4
    terrain(-14,14,-6,26,160,120,lambda x,y:.14*(fbm(np.stack([x*.8,y*.8,0*x],-1),5,3)-.5)*smooth(np.abs(y),.8,4),m,'floor'); b=rockmat('bs','#120e18','#3e3448',1.4,.45,.10); r=RNG(6)
    for i in range(22):
        x=r.uniform(4,10)*r.choice([-1,1]); y=r.uniform(3,14); h=r.uniform(1.5,6); V,F=lathe([(.5,0),(.42,h*.3),(.25,h*.7),(.0,h)],7); V[:,0]+=V[:,2]*r.normal(0,.12); V=V*(1+.3*(fbm(V*1.4+i,3,i)-.5))[:,None]; put(mesh('sp',V+np.array([x,y,-.1]),F,b,smooth_=False),'mid')
    cr=m_glow('#8a3aff',2.2)
    for i in range(16): x=r.uniform(4.0,8.6)*r.choice([-1,1]); y=r.uniform(3,9); h=r.uniform(.4,1.3); d=n(np.array([r.normal(0,.4),r.normal(0,.3),1])); put(mesh('cr',*tube([np.array([x,y,0]),np.array([x,y,0])+d*h*.8,np.array([x,y,0])+d*h],[.12*h,.10*h,.004],6),cr,smooth_=False),'mid')
    for i in range(40): x=r.uniform(-70,70); y=r.uniform(30,100); h=r.uniform(12,46); V,F=lathe([(6,0),(4.5,h*.4),(2,h*.8),(0,h)],8); V=V*(1+.4*(fbm(V*.12+i,4,i)-.5))[:,None]; put(mesh('sf',V+np.array([x,y,-6]),F,b,smooth_=False),'far')
    terrain(-140,140,20,200,80,50,lambda x,y:-2+4*fbm(np.stack([x*.05,y*.05,0*x],-1),4,5),m,'far'); return '#4a1c50',1.,1
def deserto():
    sky(srgb('#4a7ab8'),srgb('#d8b894'),srgb('#ffd090'),sun=(.4,1,.16),sunc=(1,.85,.55),strength=1.05,cloud=.3,cc=(1,.86,.7),dark=(.7,.55,.5)); sun((.5,.7,.32),5,(1,.72,.42)); area((-5,-7,5),(0,3,1),4,420,(1,.88,.74))
    s=rockmat('dn','#d09a5c','#e8bc80',.8,1,.02,spec=.1); t=s.node_tree; w=tex(t,'Wave',(.5,1.6,1),detail=4,coord='pos',distort=9.); bump(t,t.nodes['Principled BSDF'],w.outputs['Fac'],.22,.05)
    terrain(-14,14,-6,26,160,120,lambda x,y:.22*(fbm(np.stack([x*.3,y*.3,0*x],-1),3,3)-.5)*smooth(np.abs(y),.8,5),s,'floor'); terrain(-160,160,22,220,240,110,lambda x,y:-2.5+30*(1-np.abs(2*fbm(np.stack([x*.012+y*.004,y*.02,0*x],-1),4,9)-1))**2.2*smooth(y,24,120),s,'far')
    rk=rockmat('dr','#8a5a38','#c89464',1.2,.9,.08); [rock((x,y,k*.25),(k*1.2,k,k*1.1),rk,'mid',i,.5) for i,(x,y,k) in enumerate([(-7.8,5,1.5),(8.2,5.6,1.8),(-5.2,9,.8),(5.2,8,.7),(-10,11,2.8),(10.6,12,3.2),(-3.6,4,.28),(3.9,3.4,.24)])]
    cm=rockmat('ru','#c8a070','#e4c494',2,.85,.04); pillar((-5.6,5.6,-.2),.34,3.4,cm,'mid'); pillar((5.9,6.2,-.3),.34,2.1,cm,'mid'); box((-6.6,4.6,.18),(1.4,.5,.5),cm,'mid',.3); tree((6.9,4.4,0),2.8,m_wood('#6a5038'),'mid',33,.7,4); grass((-8,8,2.5,12),3500,['#a08a4a','#8a7438'],'mid',.22); return '#f0c890',.9,1
def main():
    A=sys.argv[1:]; k=float(A[1]) if len(A)>1 else 5.2; spp=int(A[2]) if len(A)>2 else 48
    for id in A[0].split(','):
        reset(); FL.clear(); [v.clear() for v in L.values()]; t0=time.time(); hz,hs,ex=globals()[id](); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.max_bounces=5; c.diffuse_bounces=3; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.caustics_reflective=c.caustics_refractive=False; sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('THR','4'))
        H=int(round(180*k)); W=int(round(WU*k)); sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.1
        cd=bpy.data.cameras.new('c'); cd.sensor_width=36; cd.lens=36*DEPTH/(WU*U); cd.shift_y=28/WU; cd.clip_end=1000; co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; co.location=(0,-DEPTH,(160-118)*U); co.rotation_euler=(pi/2,0,0); vl=sc.view_layers[0]; vl.use_pass_z=True
        out=f'places/{id}'; os.makedirs(out,exist_ok=True)
        for l in('far','mid','floor'):
            for q,obs in L.items():
                for o in obs:
                    if o.type in('LIGHT',): continue
                    o.visible_camera=q==l or (l=='mid' and q=='floor'); o.is_holdout=l=='mid' and q=='floor'
            sc.render.film_transparent=l!='far'; bpy.ops.render.render(); im=bpy.data.images['Render Result']; sc.render.image_settings.media_type='IMAGE'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; f=f'{out}/{l}.png'; im.save_render(f); sc.render.image_settings.media_type='MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; e=f'{out}/{l}.exr'; im.save_render(e)
            with OpenEXR.File(e,separate_channels=True) as x: D={ch.split('ViewLayer.')[-1]:np.array(v.pixels,np.float32) for pt in x.parts for ch,v in pt.channels.items()}
            os.remove(e); z=next(v for kk,v in D.items() if kk.startswith('Depth')); a=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255; hc=np.array([int(hz[i:i+2],16)/255 for i in(1,3,5)]); from scipy.ndimage import minimum_filter; z=minimum_filter(z,3) if l=='far' else z; d=np.clip(z-DEPTH,0,400 if l=='far' else 12 if l=='mid' else 25); q=1-np.exp(-d/ (75/hs)); 
            if l=='far': q=np.where(z>900,0,q); yy=np.arange(H)/k; q=np.maximum(q,(np.exp(-((yy-116)/16.)**2)*.45*min(1,hs))[:,None])
            q=np.clip(q,0,.92)[...,None]; a[...,:3]=a[...,:3]*(1-q)+hc*q
            if l=='floor': yy=np.arange(H)/k; a[...,3]*=smooth(yy,121,130)[:,None]
            Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(f)
        json.dump([[240+x*DEPTH/(y+DEPTH)/U,160-((z-42*U)*DEPTH/(y+DEPTH)+42*U)/U,s*DEPTH/(y+DEPTH)] for x,y,z,s in FL],open(f'{out}/fires.json','w')); print(id,'%.0f s'%(time.time()-t0),flush=True)
main()
