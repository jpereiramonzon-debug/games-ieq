"""Things thrown, raised and dropped in the fights, photographed one by one and packed in one picture."""
from studio import *
from PIL import Image
from scipy.spatial import ConvexHull
import fighter as F
from fighter import stage, UNIT
P=6
def frag(seed,s,mat,name):
    r=RNG(seed); q=r.normal(0,1,(16,3)); q/=np.linalg.norm(q,axis=1)[:,None]; q*=np.array([1,.8,.75])*(.75+.25*r.random((16,1))); h=ConvexHull(q); f=[]
    for sm,eq in zip(h.simplices,h.equations): a,b,c=q[sm]; f.append(tuple(sm) if np.dot(np.cross(b-a,c-a),eq[:3])>0 else tuple(sm[::-1]))
    o=mesh(name,q*s,f,mat,smooth_=False); b=o.modifiers.new('b','BEVEL'); b.width=s*.06; b.segments=2; return o
def stonem(c1,c2,sc=9):
    m,t,p=nodes('st'); a=tex(t,'Noise',sc); link(t,ramp(t,a.outputs['Fac'],[(.3,srgb(c1)),(.7,srgb(c2))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.85; bump(t,p,a.outputs['Fac'],.7,.02); return m
u=UNIT
def stone(): mesh('a',*ball((0,0,0),4*u,20,14,(1.1,.9,.9)),stonem('#77736c','#b6b0a6',30),sub=1)
def rock1(): frag(2,9*u,stonem('#5a4a3a','#a08868'),'r')
def rock2(): frag(5,7*u,stonem('#6a5a48','#b09878'),'r')
def rock3(): frag(9,6*u,stonem('#4e4438','#8f7c62'),'r')
def spike():
    for i,(x,h,w,a) in enumerate([(0,30,7,.05),(-7,19,5,-.28),(7,21,5.5,.3),(-3,24,4.5,-.1),(4,15,4,.15)]):
        V,Fc=lathe([(w*u,0),(w*.85*u,h*.4*u),(w*.45*u,h*.8*u),(0,h*u)],6); r=RNG(i); V=V*(1+r.normal(0,.09,(len(V),1))); V=V@rotv(Y,a).T+[x*u,i*.01,-14*u]; mesh('s',V,Fc,stonem('#4a3a2a','#a88c68',7),smooth_=False)
def spear(): 
    mesh('p',*tube([(-24*u,0,0),(16*u,0,0)],.75*u,14),m_wood('#6a4626')); q=[(0,26*u),(1.0*u,23*u),(2.4*u,19*u),(1.7*u,16.5*u),(.9*u,15*u)]; v,f=lathe(q,4); v[:,1]*=.4; v=v[:,[2,1,0]]*[1,1,-1]; mesh('t',v,f,m_metal('#d0d4dc',.3,False)); mesh('b',*tube([(13*u,0,0),(15.5*u,0,0)],1.05*u,12),m_leather('#5a2a1a'))
def sheaf():
    r=RNG(1); m=m_plain('#d9a83a',.7); g=m_plain('#eec55a',.6)
    for i in range(110):
        a=r.uniform(0,2*pi); d=r.random()**.5; b=np.array([cos(a)*d*4*u,sin(a)*d*4*u,-13*u]); w=np.array([cos(a)*d*1.6*u,sin(a)*d*1.6*u,-1*u]); t=np.array([cos(a)*d*7*u,sin(a)*d*7*u,(10+3*r.random())*u]); mesh('s',*tube([b,w,t],[.18*u,.18*u,.14*u],5),m); dd=n(t-w); mesh('e',*tube([t,t+dd*1.6*u,t+dd*4*u,t+dd*4.6*u],[.2*u,.62*u,.5*u,.05*u],6),g)
    mesh('b',*tube([(2.1*u*cos(t),2.1*u*sin(t),-1*u) for t in np.linspace(0,2*pi,24)],.55*u,8),m_leather('#8a5a2a'))
def seal():
    m,t,p=nodes('wax'); p.inputs['Base Color'].default_value=(.28,.008,.01,1); p.inputs['Roughness'].default_value=.28; p.inputs['Subsurface Weight'].default_value=.2
    a=np.arange(40)/40*2*pi; V,Fc=lathe([(0,2.2*u),(6.6*u,2.2*u),(7*u,3*u),(8.2*u,3*u),(9.6*u,2.2*u),(10*u,0)],60); V[:,:2]*=(1+.05*np.sin(np.arctan2(V[:,1],V[:,0])*5+1)*(np.hypot(V[:,0],V[:,1])>7.5*u))[:,None]; V=np.stack([V[:,0],-V[:,2],V[:,1]],1); mesh('w',V,Fc,m,sub=1); g=m_metal('#e0a830',.3)
    for sg in(-1,1): mesh('l',*tube([(sg*(3.2+2.2*sin(t))*u,-2.8*u,(-4+8*t/pi*1.0)*u) for t in np.linspace(0,pi,10)],.6*u,8),g)
    mesh('c',*tube([(0,-2.8*u,-4.5*u),(0,-2.8*u,4*u)],.8*u,8),g); mesh('d',*ball((0,-2.8*u,4.8*u),1.2*u),g)
def column():
    P_=[(9,0),(9,4),(7,6),(6.2,10),(5.6,78),(6.6,80),(8.4,86),(9.6,87),(9.6,92)]; V,Fc=lathe([(a*u,b*u) for a,b in P_],60); an=np.arctan2(V[:,1],V[:,0]); fl=(V[:,2]>11*u)&(V[:,2]<78*u); V[:,:2]*=np.where(fl,1-.06*np.abs(np.sin(an*9)),1)[:,None]; V[:,2]-=46*u; mesh('c',V,Fc,stonem('#8f7450','#d8bc90',3)); mesh('r',*tube([(6.6*u*cos(t),6.6*u*sin(t),33*u) for t in np.linspace(0,2*pi,40)],.9*u,8),m_metal('#b8862a',.5))
def lintel():
    x,y,z=34*u,8*u,7*u; V=np.array([[a*x,b*y,d*z] for a in(-1,1) for b in(-1,1) for d in(-1,1)]); V[4:]*=[1,1,1]; V[6]*=[.93,1,.8]; o=mesh('l',V,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],stonem('#8a7050','#d0b488',3),smooth_=False); b=o.modifiers.new('b','BEVEL'); b.width=1.2*u; b.segments=3
    for i in range(7): V,Fc=ball(((i-3)*9*u,-8.1*u,0),3*u,16,10,(1,.3,1)); mesh('o',V,Fc,m_metal('#a8782a',.6))
def fish(c1='#5f7f92',c2='#dfe8ea',seed=0):
    m,t,p=nodes('fish'); g=t.nodes.new('ShaderNodeAttribute'); g.attribute_name='rest'; sp=t.nodes.new('ShaderNodeSeparateXYZ'); link(t,g.outputs['Vector'],sp.inputs[0]); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-2.4*u; mr.inputs[2].default_value=2.4*u; link(t,sp.outputs['Z'],mr.inputs[0]); link(t,ramp(t,mr.outputs[0],[(.25,srgb(c2)),(.62,srgb(c1)),(.95,mul(srgb(c1),.35))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.18; p.inputs['Metallic'].default_value=.45; v=tex(t,'Voronoi',(70,70,95)); bump(t,p,v.outputs['Distance'],.5,.004)
    x=np.linspace(0,1,20); r=(np.sin(np.minimum(1,x*1.02)**.62*pi)*2.9+.25)*u; V,Fc=lathe([(a,(b-.5)*17*u) for a,b in zip(r,x)],24); V=np.stack([V[:,2],V[:,1]*.5,V[:,0]],1); V[:,2]+=np.sin(V[:,0]/u*.22+.5)*.9*u; mesh('b',V,[f[::-1] for f in Fc],m,sub=1); fm=m_plain('#6a7f88',.35,.3)
    for pts in ([(-7.5,0),(-13,4.4),(-11.2,0),(-13,-4.2)],[(-1,2.2),(-4,5.2),(-5.6,1.6)],[(1,-2.2),(-2,-4.8),(-3,-1.8)]): V=np.array([[a*u,0,(b+.4*0)*u] for a,b in pts]); o=mesh('f',V,[tuple(range(len(V)))],fm,smooth_=False,solid=.002)
    mesh('e',*ball((5.6*u,-1.25*u,1.0*u),.62*u),m_plain('#0a0a0c',.05,1))
def fish2(): fish('#8a7a3a','#f0e2b0',3)
def serpent():
    t=np.linspace(0,1,90); x=(-30+58*t)*u; z=(-6+3.0*np.sin(t*15)*(1-t*.55)+np.where(t>.72,((t-.72)/.28)**1.5*15,0))*u; pts=np.stack([x,np.sin(t*15+1.2)*1.6*u,z],1); rad=np.interp(t,[0,.25,.8,.93,.97,1],[.2,1.7,2.0,1.6,2.5,.9])*u; V,Fc=tube(pts,rad,16); m,q,p=nodes('snk'); v=tex(q,'Voronoi',(60,60,60)); a=tex(q,'Noise',14); link(q,ramp(q,a.outputs['Fac'],[(.40,srgb('#6d6a34')),(.52,srgb('#2e3a1a')),(.60,srgb('#a89a56'))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.3; bump(q,p,v.outputs['Distance'],.7,.006); mesh('s',V,Fc,m,sub=1); e=pts[-4]
    for sg in(-1,1): mesh('e',*ball(e+np.array([.4*u,sg*1.6*u,1.1*u]),.5*u),m_glow('#ffc83a',4))
    mesh('t',*tube([pts[-1],pts[-1]+[3*u,0,.4*u],pts[-1]+[5*u,-.3*u,1.6*u]],[.3*u,.22*u,.05*u],6),m_plain('#c02a2a',.3))
def hand(c,claw,hc):
    m=m_plain(c,.35,.5); g=m_glow(hc,3)
    mesh('a',*tube([(0,0,-20*u),(1*u,0,-6*u),(0,0,2*u),(0,0,5*u)],[3.6*u,2.7*u,3.6*u,4*u],16),m,sub=1)
    for i,(x,a,l) in enumerate([(-3.6,-.55,9),(-1.4,-.18,12),(1,.1,12.5),(3.2,.42,10),(4.4,1.05,7)]):
        b=np.array([x*u,0,4*u if i<4 else 0]); d=np.array([sin(a),-.25,cos(a)]); k=np.array([sin(a*.4)*.6,-.8,cos(a)*.75]); p1=b+d*l*.5*u; p2=p1+k*l*.42*u; mesh('f',*tube([b,p1,p2],[1.35*u,1.15*u,.85*u],10),m,sub=1); mesh('n',*tube([p2-k*.3*u,p2+k*claw*.6*u,p2+k*claw*u+np.array([0,-.4*u,-.8*u])],[.8*u,.5*u,.05*u],8),g)
def darkhand(): hand('#150a1e',3.4,'#8a3ad0')
def claw(): hand('#1f3a16',6,'#8af03a')
def ice(): frag(4,5*u,(lambda m:(setattr(m[2].inputs['Transmission Weight'],'default_value',.55),setattr(m[2].inputs['Roughness'],'default_value',.12),m[2].inputs['Base Color'].__setattr__('default_value',(.72,.88,1,1)),m[0])[-1])(nodes('ice')),'i')
def scroll():
    x=np.linspace(-15*u,15*u,40); z=np.linspace(-9*u,9*u,3); m,t,p=nodes('pap'); a=tex(t,'Noise',7); link(t,ramp(t,a.outputs['Fac'],[(.3,srgb('#c9a868')),(.7,srgb('#efdcae'))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.8
    V=np.array([[a_,.8*u*sin(a_/u*.25),b] for b in z for a_ in x]); mesh('p',V,[(j*40+i,j*40+i+1,(j+1)*40+i+1,(j+1)*40+i) for j in range(2) for i in range(39)],m,solid=.002)
    for sg in(-1,1): mesh('r',*tube([(sg*16*u,0,-9*u),(sg*16*u,0,9*u)],1.9*u,18),m); mesh('h',*tube([(sg*16*u,0,-12*u),(sg*16*u,0,12*u)],.7*u,12),m_metal('#d8a030',.3))
    r=RNG(3); ink=m_plain('#3a2010',.9)
    for j in range(6): 
        a=-12.5
        while a<11: l=r.uniform(1,3.4); mesh('w',*tube([(a*u,-.95*u+.8*u*sin(a*.25),(6-j*2.3)*u),((a+l)*u,-.95*u+.8*u*sin((a+l)*.25),(6-j*2.3)*u)],.28*u,5),ink); a+=l+.9
def boat(): pass
ALL=dict(stone=(12,12),rock1=(26,24),rock2=(22,20),rock3=(20,18),spike=(34,48),spear=(56,10),sheaf=(24,38),seal=(26,26),column=(26,100),lintel=(74,20),fish=(32,14),fish2=(32,14),serpent=(72,30),darkhand=(28,46),claw=(28,46),ice=(16,16),scroll=(44,32))
if __name__=='__main__':
    os.makedirs('props',exist_ok=True)
    for k in (sys.argv[1].split(',') if len(sys.argv)>1 else ALL):
        reset(); globals()[k](); w,h=ALL[k]; F.PPU=P; sc=stage(w*P,h*P,w*P/2,h*P/2,40); 
        for o in bpy.context.scene.objects:
            if o.type=='LIGHT': o.location.z-=.95; o.rotation_euler=(-Vector(o.location)).to_track_quat('-Z','Y').to_euler()
        sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=f'/home/user/estudio3d/props/{k}.png'; bpy.ops.render.render(write_still=True)
    if len(sys.argv)<2 or 1:
        items=sorted(ALL,key=lambda k:-ALL[k][1]); W=960; x=y=rh=0; R={}; C=Image.new('RGBA',(W,1400))
        for k in items:
            if not os.path.exists(f'props/{k}.png'): continue
            a=Image.open(f'props/{k}.png').convert('RGBA'); 
            if x+a.width+4>W: x=0; y+=rh+4; rh=0
            C.paste(a,(x,y)); R[k]=(x,y,a.width,a.height); x+=a.width+4; rh=max(rh,a.height)
        H_=y+rh; C=C.crop((0,0,W,H_)); C.save('props/atlas.png'); json.dump(dict(w=W,h=H_,ppu=P,r=R),open('props/atlas.json','w')); print(W,H_)
