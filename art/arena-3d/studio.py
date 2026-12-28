"""Builds a fighter in 3D from its card in the game (FigSpec) and photographs every pose."""
import bpy, json, sys, os, time, math
import numpy as np
from math import sin,cos,pi
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import human as H
from posing import pose, frame, rotv, smooth, n, X, Y, Z
from cloth import Sheet
from looks import look
RNG=np.random.default_rng
srgb=lambda h:tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in (1,3,5))
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
# ---------------------------------------------------------------- materials
def nodes(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=t.nodes.get('Principled BSDF')
    return m,t,p
def link(t,a,b): t.links.new(a,b)
def tex(t,kind,scale,**k):
    x=t.nodes.new('ShaderNodeTex'+kind); c=t.nodes.new('ShaderNodeTexCoord'); at=t.nodes.new('ShaderNodeAttribute'); at.attribute_name='rest'
    m=t.nodes.new('ShaderNodeMapping'); link(t,at.outputs['Vector'],m.inputs['Vector']); 
    if isinstance(scale,(tuple,list)): m.inputs['Scale'].default_value=scale
    else: m.inputs['Scale'].default_value=(scale,)*3
    link(t,m.outputs['Vector'],x.inputs['Vector'])
    for a,v in k.items(): 
        if a in x.inputs: x.inputs[a].default_value=v
        else: setattr(x,a,v)
    return x
def ramp(t,src,stops):
    r=t.nodes.new('ShaderNodeValToRGB'); link(t,src,r.inputs['Fac']); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for i,(p,c) in enumerate(stops): e[i].position=p; e[i].color=(*c,1) if len(c)==3 else c
    return r.outputs['Color']
def bump(t,p,h,strength,dist,prev=None):
    b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=strength; b.inputs['Distance'].default_value=dist
    link(t,h,b.inputs['Height'])
    if prev: link(t,prev,b.inputs['Normal'])
    link(t,b.outputs['Normal'],p.inputs['Normal']); return b.outputs['Normal']
def mul(c,k): return tuple(min(1,x*k) for x in c)
def mask(m,gloss,metal,emit):
    """Material values carried to the game: how glossy, how metallic and how much it shines on its own."""
    t=m.node_tree; a=t.nodes.new('ShaderNodeOutputAOV'); a.aov_name='mat'; a.inputs['Color'].default_value=(gloss,metal,emit,1)
def m_skin(c,sweat=.0,old=0,scales=None):
    m,t,p=nodes('skin'); c=srgb(c); c=(c[0]*.72,c[1]*.68,c[2]*.66)
    n1=tex(t,'Noise',7.,Detail=6.); n2=tex(t,'Noise',90.,Detail=3.); vo=tex(t,'Voronoi',420.)
    base=ramp(t,n1.outputs['Fac'],[(.3,(c[0]*.80,c[1]*.70,c[2]*.64)),(.7,(min(1,c[0]*1.06),c[1]*1.02,c[2]))])
    # Redder where blood runs close to the skin (attribute painted on the vertices), and lips.
    mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; at=t.nodes.new('ShaderNodeAttribute'); at.attribute_name='flush'
    link(t,at.outputs['Fac'],mx.inputs[0]); link(t,base,mx.inputs[6]); mx.inputs[7].default_value=(c[0]*.92,c[1]*.42,c[2]*.38,1)
    link(t,mx.outputs[2],p.inputs['Base Color'])
    r=t.nodes.new('ShaderNodeMapRange'); link(t,n2.outputs['Fac'],r.inputs['Value']); r.inputs['To Min'].default_value=.36-sweat*.14; r.inputs['To Max'].default_value=.6-sweat*.18; link(t,r.outputs[0],p.inputs['Roughness'])
    p.inputs['Subsurface Weight'].default_value=.22; p.inputs['Subsurface Radius'].default_value=(1,.32,.16); p.inputs['Subsurface Scale'].default_value=.008
    p.inputs['Specular IOR Level'].default_value=.45; p.inputs['Coat Weight'].default_value=sweat*.35; p.inputs['Coat Roughness'].default_value=.28
    if scales:
        sc=tex(t,'Voronoi',(95,95,70)); mm=t.nodes.new('ShaderNodeMix'); mm.data_type='RGBA'; link(t,ramp(t,sc.outputs['Distance'],[(.1,(0,0,0)),(.6,(1,1,1))]),mm.inputs[0]); link(t,mx.outputs[2],mm.inputs[6]); mm.inputs[7].default_value=(*mul(srgb(scales),.35),1); link(t,mm.outputs[2],p.inputs['Base Color']); p.inputs['Coat Weight'].default_value=.6; vo=sc
    a=bump(t,p,vo.outputs['Distance'],.10 if not scales else .5,.0012 if not scales else .004); w=tex(t,'Noise',38.,Detail=5.); bump(t,p,w.outputs['Fac'],.16+.35*old,.003,a)
    mask(m,.35+sweat*.25,0,0); return m
def m_cloth(c,kind='linen',trim=None,scale=1.,stripes=None):
    m,t,p=nodes('cloth'); c=srgb(c); wool=kind=='wool'; silk=kind=='silk'
    n1=tex(t,'Noise',5.,Detail=8.); k=.80 if not silk else .86
    col=ramp(t,n1.outputs['Fac'],[(.28,mul(c,k)),(.72,mul(c,1.08))])
    if stripes:
        # Woven bands of colour running down the cloth.
        at=t.nodes.new('ShaderNodeAttribute'); at.attribute_name='rest'; sp=t.nodes.new('ShaderNodeSeparateXYZ'); link(t,at.outputs['Vector'],sp.inputs[0]); a2=t.nodes.new('ShaderNodeMath'); a2.operation='ARCTAN2'; ay=t.nodes.new('ShaderNodeMath'); ay.operation='SUBTRACT'; link(t,sp.outputs['Y'],ay.inputs[0]); ay.inputs[1].default_value=.02; link(t,ay.outputs[0],a2.inputs[0]); link(t,sp.outputs['X'],a2.inputs[1])
        k1=t.nodes.new('ShaderNodeMath'); k1.operation='MULTIPLY'; link(t,a2.outputs[0],k1.inputs[0]); k1.inputs[1].default_value=22/6.2832; k2=t.nodes.new('ShaderNodeMath'); k2.operation='PINGPONG'; link(t,k1.outputs[0],k2.inputs[0]); k2.inputs[1].default_value=len(stripes)/2; k3=t.nodes.new('ShaderNodeMath'); k3.operation='DIVIDE'; link(t,k2.outputs[0],k3.inputs[0]); k3.inputs[1].default_value=len(stripes)/2
        r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; link(t,k3.outputs[0],r.inputs['Fac']); e=r.color_ramp.elements
        while len(e)<len(stripes): e.new(.5)
        for i,h in enumerate(stripes): e[i].position=i/len(stripes); e[i].color=(*srgb(h),1)
        mm=t.nodes.new('ShaderNodeMix'); mm.data_type='RGBA'; mm.blend_type='MULTIPLY'; mm.inputs[0].default_value=.5; link(t,r.outputs['Color'],mm.inputs[6]); link(t,ramp(t,n1.outputs['Fac'],[(.28,(.55,.55,.55)),(.72,(1,1,1))]),mm.inputs[7]); col=mm.outputs[2]
    wx=tex(t,'Wave',(520 if not wool else 260,)*3,Distortion=1.5); wx.bands_direction='X' ; wy=tex(t,'Wave',(520 if not wool else 260,)*3,Distortion=1.5); wy.bands_direction='Z'
    link(t,col,p.inputs['Base Color'])
    p.inputs['Roughness'].default_value=.42 if silk else .88; p.inputs['Sheen Weight'].default_value=.55 if silk else .35; p.inputs['Sheen Roughness'].default_value=.4
    if silk: p.inputs['Anisotropic'].default_value=.5
    a=bump(t,p,wx.outputs['Fac'],.18 if not silk else .04,.0012); b=bump(t,p,wy.outputs['Fac'],.18 if not silk else .04,.0012,a)
    f=tex(t,'Noise',(9,9,3.2),Detail=5.,Distortion=1.1); bump(t,p,f.outputs['Fac'],.55 if not silk else .35,.022,b)
    if trim:
        # Embroidered border: an attribute says how near the hem each point is.
        tm=srgb(trim); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; at=t.nodes.new('ShaderNodeAttribute'); at.attribute_name='trim'
        link(t,at.outputs['Fac'],mx.inputs[0]); link(t,col,mx.inputs[6]); mx.inputs[7].default_value=(*tm,1); link(t,mx.outputs[2],p.inputs['Base Color'])
        link(t,at.outputs['Fac'],p.inputs['Metallic'])
        rr=t.nodes.new('ShaderNodeMapRange'); link(t,at.outputs['Fac'],rr.inputs['Value']); rr.inputs['To Min'].default_value=.42 if silk else .88; rr.inputs['To Max'].default_value=.33; link(t,rr.outputs[0],p.inputs['Roughness'])
    mask(m,.35 if silk else .06,0,0); return m
def m_leather(c):
    m,t,p=nodes('leather'); c=srgb(c); n1=tex(t,'Noise',14.,Detail=8.); v=tex(t,'Voronoi',150.)
    link(t,ramp(t,n1.outputs['Fac'],[(.3,mul(c,.45)),(.7,mul(c,1.15))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.48; p.inputs['Coat Weight'].default_value=.25; p.inputs['Coat Roughness'].default_value=.35
    a=bump(t,p,v.outputs['Distance'],.3,.002); bump(t,p,n1.outputs['Fac'],.3,.006,a); mask(m,.45,0,0); return m
def m_metal(c,worn=.5,hammer=True):
    m,t,p=nodes('metal'); c=srgb(c); n1=tex(t,'Noise',16.,Detail=8.); v=tex(t,'Voronoi',55.)
    link(t,ramp(t,n1.outputs['Fac'],[(.32,mul(c,.42)),(.62,mul(c,1.12))]),p.inputs['Base Color']); p.inputs['Metallic'].default_value=1
    r=t.nodes.new('ShaderNodeMapRange'); link(t,n1.outputs['Fac'],r.inputs['Value']); r.inputs['To Min'].default_value=.5*worn+.18; r.inputs['To Max'].default_value=.18; link(t,r.outputs[0],p.inputs['Roughness'])
    if hammer: bump(t,p,v.outputs['Distance'],.18,.004)
    mask(m,.85,1,0); return m
def m_wood(c):
    m,t,p=nodes('wood'); c=srgb(c); w=tex(t,'Wave',(16,16,2.),Distortion=5.,Detail=4.); link(t,ramp(t,w.outputs['Fac'],[(.2,mul(c,.5)),(.8,mul(c,1.15))]),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.55; p.inputs['Coat Weight'].default_value=.3; p.inputs['Coat Roughness'].default_value=.25
    bump(t,p,w.outputs['Fac'],.35,.004); mask(m,.4,0,0); return m
def m_glow(c,k):
    m,t,p=nodes('glow'); c=srgb(c); p.inputs['Base Color'].default_value=(*c,1); p.inputs['Emission Color'].default_value=(*c,1); p.inputs['Emission Strength'].default_value=k; mask(m,.5,0,1); return m
def m_plain(c,rough=.5,coat=0,gl=.3):
    m,t,p=nodes('plain'); p.inputs['Base Color'].default_value=(*srgb(c),1); p.inputs['Roughness'].default_value=rough; p.inputs['Coat Weight'].default_value=coat; p.inputs['Coat Roughness'].default_value=.05; mask(m,gl,0,0); return m
def m_eye(iris):
    m,t,p=nodes('eye'); at=t.nodes.new('ShaderNodeAttribute'); at.attribute_name='iris'; i=srgb(iris)
    link(t,ramp(t,at.outputs['Fac'],[(0,(.006,.004,.004)),(.13,(.006,.004,.004)),(.17,mul(i,1.3)),(.36,mul(i,.9)),(.41,mul(i,.18)),(.46,(.62,.57,.53)),(1,(.60,.47,.42))]),p.inputs['Base Color'])
    p.inputs['Roughness'].default_value=.12; p.inputs['Coat Weight'].default_value=1; p.inputs['Coat Roughness'].default_value=.02; mask(m,.9,0,0); return m
def m_hair(c,grey=0):
    m=bpy.data.materials.new('hair'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); h=t.nodes.new('ShaderNodeBsdfHairPrincipled'); h.parametrization='COLOR'
    h.inputs['Color'].default_value=(*srgb(c),1); h.inputs['Roughness'].default_value=.32; h.inputs['Radial Roughness'].default_value=.45; h.inputs['Random Roughness'].default_value=.3
    if 'Random Color' in h.inputs: h.inputs['Random Color'].default_value=.35
    link(t,h.outputs[0],o.inputs['Surface']); mask(m,.45,0,0); return m
# ---------------------------------------------------------------- meshes
def mesh(name,v,f,mat,smooth_=True,sub=0,solid=0,attrs={},rest=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(x) for x in v],[],f); me.update()
    if smooth_: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    a=me.attributes.new('rest','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.asarray(v if rest is None else rest,np.float32).ravel())
    for k,x in attrs.items(): a=me.attributes.new(k,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(x,np.float32))
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    if solid: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=solid; s.offset=0
    if sub: s=o.modifiers.new('sub','SUBSURF'); s.levels=s.render_levels=sub
    return o
def setv(o,v): o.data.vertices.foreach_set('co',np.asarray(v,np.float32).ravel()); o.data.update()
def tube(pts,rad,seg=10,cap=True):
    """Swept tube through points with a radius at each."""
    pts=np.asarray(pts,float); rad=np.broadcast_to(rad,(len(pts),)); d=np.gradient(pts,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9
    u=np.cross(d[0],[.3,.9,.2]); u/=np.linalg.norm(u); V=[];F=[]
    for i,(p,r) in enumerate(zip(pts,rad)):
        u=u-d[i]*np.dot(u,d[i]); u/=np.linalg.norm(u); w=np.cross(d[i],u)
        for k in range(seg): a=2*pi*k/seg; V.append(p+r*(cos(a)*u+sin(a)*w))
    for i in range(len(pts)-1):
        for k in range(seg): a=i*seg+k;b=i*seg+(k+1)%seg; F.append((a,b,b+seg,a+seg))
    if cap: F.append(tuple(range(seg))[::-1]); F.append(tuple(range((len(pts)-1)*seg,len(pts)*seg)))
    return np.array(V),F
def ball(c,r,seg=16,rings=10,sc=(1,1,1)):
    V=[];F=[]
    for i in range(rings+1):
        a=pi*i/rings
        for k in range(seg): b=2*pi*k/seg; V.append(np.array(c)+r*np.array([sin(a)*cos(b)*sc[0],sin(a)*sin(b)*sc[1],cos(a)*sc[2]]))
    for i in range(rings):
        for k in range(seg): p=i*seg+k;q=i*seg+(k+1)%seg; F.append((p,p+seg,q+seg,q))
    return np.array(V),F
def join(parts):
    V=[];F=[];o=0
    for v,f in parts: V.append(v); F+= [tuple(i+o for i in x) for x in f]; o+=len(v)
    return np.concatenate(V),F
def lathe(prof,seg=28):
    """Profile of (radius, height) turned around z."""
    V=[];F=[]
    for r,z in prof:
        for k in range(seg): a=2*pi*k/seg; V.append((r*cos(a),r*sin(a),z))
    for i in range(len(prof)-1):
        for k in range(seg): p=i*seg+k;q=i*seg+(k+1)%seg; F.append((p,q,q+seg,p+seg))
    return np.array(V),F
