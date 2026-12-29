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
def trumpet():
    g=m_metal('#e8b440',.18); V,Fc=lathe([(.9*u,-26*u),(.8*u,-22*u),(1.0*u,6*u),(1.7*u,15*u),(3.4*u,21*u),(7.4*u,25.5*u),(8.4*u,26*u),(7.6*u,25*u),(3.0*u,20*u)],48); V=np.stack([V[:,2],V[:,0],V[:,1]],1); mesh('t',V,Fc,g,sub=1)
    for x,r in((-26,1.9),(-14,1.5),(-2,1.7),(8,2.0)): V,Fc=lathe([(.7*u,-.7*u),(r*u,-.5*u),(r*u,.5*u),(.7*u,.7*u)],32); mesh('r',np.stack([V[:,2]+x*u,V[:,0],V[:,1]],1),Fc,m_metal('#b87a20',.3),sub=1)
    mesh('c',*tube([(-14*u,0,-1*u),(-8*u,-.3*u,-5*u),(0,-.3*u,-6*u),(8*u,0,-2*u)],.35*u,8),m_plain('#a01a2a',.6))
def jar():
    m=stonem('#8a4a26','#c07a48',14); V,Fc=lathe([(0,-13*u),(4*u,-13*u),(5*u,-12*u),(8*u,-5*u),(8.6*u,1*u),(6.6*u,7*u),(3.4*u,10*u),(3.2*u,11.6*u),(4.6*u,13*u),(4*u,13.2*u),(2.6*u,11.6*u)],48); mesh('j',V,Fc,m,sub=1)
    for sg in(-1,1): mesh('h',*tube([(sg*3.2*u,0,11*u),(sg*7.5*u,0,11.5*u),(sg*9.4*u,0,7*u),(sg*7.4*u,0,3.4*u)],.95*u,10),m,sub=1)
    mesh('b',*tube([(8.75*u*cos(t),8.75*u*sin(t),1*u) for t in np.linspace(0,2*pi,48)],.35*u,8),m_plain('#3a1a0c',.8))
    r=RNG(2)
    for i in range(9): a=r.uniform(-1.1,1.1); z=r.uniform(-9,5); w=np.interp(z,[-12,-5,1,7],[5,8,8.6,6.6]); mesh('g',*ball((w*sin(a)*u,-w*cos(a)*u,z*u),r.uniform(.35,.8)*u,10,8),m_glow('#ffb040',5))
def sword():
    s=m_metal('#dfe4ee',.14,False); V=np.array([[0,0,30],[-2.4,0,22],[-2.6,0,-12],[2.6,0,-12],[2.4,0,22],[0,-.9,22],[0,-.9,-12],[0,.9,22],[0,.9,-12]],float)*u; mesh('b',V,[(0,1,5),(0,5,4),(1,2,6,5),(5,6,3,4),(0,7,1),(0,4,7),(1,7,8,2),(7,4,3,8)],s,smooth_=False)
    g=m_metal('#e0a830',.25); mesh('g',*tube([(-8*u,0,-11*u),(-4*u,0,-13*u),(4*u,0,-13*u),(8*u,0,-11*u)],1.3*u,12),g,sub=1); mesh('h',*tube([(0,0,-13*u),(0,0,-23*u)],1.25*u,14),m_leather('#4a1a14')); mesh('p',*ball((0,0,-24.6*u),2.2*u),g); mesh('r',*ball((0,-1.6*u,-13*u),1.1*u),m_glow('#ff3a2a',1.5))
def shield():
    b=m_metal('#c88a34',.28); V,Fc=lathe([(0,4*u),(6*u,3.6*u),(13*u,1.8*u),(17*u,0),(18*u,.4*u),(18.4*u,-.4*u),(17*u,-1.2*u),(0,2.6*u)],72); V=np.stack([V[:,0],-V[:,2],V[:,1]],1); mesh('s',V,Fc,b,sub=1); g=m_metal('#f0c860',.2)
    for r_ in(6.4,12.4): mesh('r',*tube([(r_*u*cos(t),(-3.7 if r_<7 else -2.2)*u,r_*u*sin(t)) for t in np.linspace(0,2*pi,60)],.45*u,8),g)
    for i in range(12): a=i*pi/6; mesh('d',*ball((9.4*u*cos(a),-3.0*u,9.4*u*sin(a)),.85*u),g)
    mesh('o',*ball((0,-4*u,0),3*u,24,16,(1,.6,1)),g)
def wheel(x=0,z=0,r=16,m=None):
    w=m or m_wood('#7a4a22'); i_=m_metal('#c8963a',.35); mesh('w',*tube([(x*u+r*u*cos(t),0,z*u+r*u*sin(t)) for t in np.linspace(0,2*pi,60)],1.5*u,12),w); mesh('i',*tube([(x*u+(r+1.4)*u*cos(t),0,z*u+(r+1.4)*u*sin(t)) for t in np.linspace(0,2*pi,60)],.6*u,10),i_)
    for k in range(8): a=k*pi/4; mesh('s',*tube([(x*u,0,z*u),(x*u+r*u*cos(a),0,z*u+r*u*sin(a))],.85*u,10),w)
    mesh('h',*ball((x*u,-1.4*u,z*u),2.8*u,20,14,(1,.9,1)),i_)
def feather():
    m=m_plain('#f8f4ea',.5); n_=40
    for sg in(-1,1):
        for i in range(n_):
            k=i/(n_-1); x=(-14+27*k)*u; l=(1.2+5.2*sin(pi*min(1,k*1.05)**.8))*u*(1 if k<.97 else .4); b=np.array([x,-.1*u,2.2*u*sin(k*2.4)]); mesh('b',*tube([b,b+np.array([l*.55,0,sg*l*.62]),b+np.array([l*1.25,0,sg*l*.86])],[.5*u,.42*u,.06*u],6),m)
    mesh('q',*tube([((-20+34*k)*u,-.3*u,2.2*u*sin(max(0,(k*34-6)/27)*2.4)) for k in np.linspace(0,1,24)],np.linspace(.6,.12,24)*u,8),m_metal('#f0d898',.3))
def crown():
    g=m_metal('#f0b838',.16); a=np.linspace(0,2*pi,97)[:-1]; h=lambda t:7+9*np.abs(np.cos(t*4))**2.2; V=[]; 
    for r_,z in((14.4,lambda t:0*t-7),(15,lambda t:0*t-3),(15.8,lambda t:h(t)-6)): V+= [[r_*u*cos(t),r_*u*sin(t),float(z(t))*u] for t in a]
    N_=len(a); mesh('c',np.array(V),[(j*N_+i,j*N_+(i+1)%N_,(j+1)*N_+(i+1)%N_,(j+1)*N_+i) for j in range(2) for i in range(N_)],g,solid=.02)
    for z,r_ in((-7,14.6),(-2.6,15.1)): mesh('r',*tube([(r_*u*cos(t),r_*u*sin(t),z*u) for t in np.linspace(0,2*pi,80)],.8*u,10),g)
    for i in range(8): t=i*pi/4; mesh('p',*ball((15.9*u*cos(t),15.9*u*sin(t),10.8*u),1.5*u),m_plain('#f4f0ea',.15,1)); mesh('j',*ball((15.4*u*cos(t+pi/8),15.4*u*sin(t+pi/8),-4.8*u),1.5*u,16,12),m_glow(['#e01a2a','#2a5ae0'][i%2],1.2))
def chariot():
    g=m_metal('#e8a030',.22); f_=m_glow('#ff8a2a',3); wheel(-9,-9,13,m_metal('#b86a1a',.3))
    V=np.array([[a*u,b*u,c*u] for b in(-1,7) for a,c in((-24,-6),(4,-6),(10,2),(12,20),(8,22),(2,8),(-10,4),(-22,3))]); n_=8; mesh('b',V,[tuple(range(n_))]+[tuple(range(2*n_-1,n_-1,-1))]+[(i,i+n_,(i+1)%n_+n_,(i+1)%n_) for i in range(n_)],g,smooth_=False)
    mesh('r',*tube([(-22*u,-1.2*u,3*u),(-10*u,-1.2*u,4*u),(2*u,-1.2*u,8*u),(8*u,-1.2*u,22*u),(12*u,-1.2*u,20*u)],.9*u,10),f_); mesh('p',*tube([(6*u,3*u,-5*u),(24*u,3*u,-4*u),(36*u,3*u,4*u)],1.1*u,12),g); mesh('y',*tube([(34*u,-4*u,3*u),(37*u,3*u,5*u),(34*u,10*u,3*u)],.9*u,10),g)
    for x,z in((-14,0),(-4,1)): mesh('d',*ball((x*u,-1.4*u,z*u),1.4*u),f_)
def wall():
    r=RNG(4)
    for j in range(7):
        o=(j%2)*6-3
        for i in range(-2,3):
            x=i*12+o; w=11.7
            if abs(x)>29: continue
            if j==6 and i%2: continue
            y,z=6*u,3.6*u; V=np.array([[a*w/2*u,b*y,d*z] for a in(-1,1) for b in(-1,1) for d in(-1,1)])*(1+r.normal(0,.025,(8,3)))+np.array([x*u,r.uniform(-.8,.8)*u,(-26+j*7.7)*u]); q=mesh('l',V,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],stonem(['#7a6448','#8a7050','#6e5a42'][r.integers(3)],['#c0a478','#d0b488','#b49a70'][r.integers(3)],6),smooth_=False); b=q.modifiers.new('b','BEVEL'); b.width=.9*u; b.segments=3
def lamp():
    g=m_metal('#f0b838',.16); mesh('s',*tube([(0,0,-20*u),(0,0,14*u)],1.3*u,16),g); V,Fc=lathe([(0,-25*u),(9*u,-25*u),(9*u,-23.6*u),(3*u,-21*u),(1.4*u,-17*u)],40); mesh('b',V,Fc,g,sub=1)
    for k in range(1,4):
        R_=k*7; mesh('a',*tube([(R_*u*cos(t),0,(14+R_*1.0*sin(t))*u-0*u) for t in np.linspace(pi,2*pi,30)],1.0*u,12),g)
    for k in range(-3,4): x=k*7*u; V,Fc=lathe([(0,13*u),(1.2*u,13*u),(2.4*u,16.4*u),(1.6*u,16.6*u),(0,15*u)],24); mesh('c',V+[x,0,0],Fc,g,sub=1); V,Fc=lathe([(.1*u,16*u),(1.3*u,18*u),(.9*u,20.4*u),(.05*u,24*u)],16); mesh('f',V+[x,0,0],Fc,m_glow('#ffc860',9),sub=1); mesh('d',*ball((x,-.6*u,10*u if k else 5*u),1.6*u),g) if k==0 else None
ALL=dict(stone=(12,12),rock1=(26,24),rock2=(22,20),rock3=(20,18),spike=(34,48),spear=(56,10),sheaf=(24,38),seal=(26,26),column=(26,100),lintel=(74,20),fish=(32,14),fish2=(32,14),serpent=(72,30),darkhand=(28,46),claw=(28,46),ice=(16,16),scroll=(44,32),trumpet=(66,24),jar=(24,32),sword=(22,62),shield=(42,42),wheel=(42,42),feather=(42,18),crown=(38,28),chariot=(74,52),wall=(74,60),lamp=(52,56))
if __name__=='__main__':
    os.makedirs('props',exist_ok=True)
    for k in (sys.argv[1].split(',') if len(sys.argv)>1 else ALL):
        reset(); globals()[k](); w,h=ALL[k]; F.PPU=P; sc=stage(w*P,h*P,w*P/2,h*P/2,40); 
        for o in bpy.context.scene.objects:
            if o.type=='LIGHT': o.location.z-=.95; o.rotation_euler=(-Vector(o.location)).to_track_quat('-Z','Y').to_euler()
        sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=f'/home/user/estudio3d/props/{k}.png'; bpy.ops.render.render(write_still=True)
    if len(sys.argv)<2 or 1:
        items=sorted(ALL,key=lambda k:-ALL[k][1]); W=1320; x=y=rh=0; R={}; C=Image.new('RGBA',(W,1400))
        for k in items:
            if not os.path.exists(f'props/{k}.png'): continue
            a=Image.open(f'props/{k}.png').convert('RGBA'); 
            if x+a.width+4>W: x=0; y+=rh+4; rh=0
            C.paste(a,(x,y)); R[k]=(x,y,a.width,a.height); x+=a.width+4; rh=max(rh,a.height)
        H_=y+rh; C=C.crop((0,0,W,H_)); C.save('props/atlas.png'); json.dump(dict(w=W,h=H_,ppu=P,r=R),open('props/atlas.json','w')); print(W,H_)
