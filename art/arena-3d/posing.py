"""From the game's side-view joint angles to 3D bone transforms. World: x right on screen, y away from the viewer, z up."""
import numpy as np
from math import sin,cos,pi
n=lambda a:a/(np.linalg.norm(a)+1e-9)
X=np.array([1.,0,0]);Y=np.array([0,1.,0]);Z=np.array([0,0,1.])
def frame(d,h):
    """Orthonormal frame with columns: direction, hinge (made square to it), third axis."""
    d=n(d); h=n(h-d*np.dot(h,d)); return np.stack([d,h,np.cross(d,h)],1)
def rotv(axis,a):
    k=n(axis);K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+sin(a)*K+(1-cos(a))*K@K
def smooth(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def pose(B,q,weapon=False):
    """Returns {bone: 4x4} mapping rest positions to the posed world, before grounding."""
    M={}
    def setb(b,R,head):
        m=np.eye(4); m[:3,:3]=R; m[:3,3]=head-R@B[b][0]; M[b]=m
    at=lambda b,p:M[b][:3,:3]@p+M[b][:3,3]
    ext=smooth(sin(np.clip(q['aF'],-1.5,3))*cos(min(1.4,q['eF']*.6)),.45,1.0)
    back=smooth(-q['aF'],.2,1)
    yaw=.92-.95*ext+.25*back+.35*smooth(sin(np.clip(q['aB'],-1,3))*cos(min(1.4,q['eB']*.6)),.6,1)
    yawc=yaw; yawp=.78-.45*ext+.12*(q['lF']-.4)*-1
    if 'yaw' in q: yawc=yawp=q['yaw']
    lean=q['lean']
    def trunk(yaw,l,roll=0):
        F=np.array([cos(yaw),-sin(yaw),0]);U=np.array([sin(l),0,cos(l)]); R=n(np.cross(F,U)); F=np.cross(U,R)
        W=np.stack([-R,-F,U],1)                    # rest axes: right=-x, forward=-y, up=z
        return W@rotv(Y,roll) if roll else W
    setb('pelvis',trunk(yawp,lean*.35),np.zeros(3))
    for b,p,k in (('spine_01','pelvis',.6),('spine_02','spine_01',.95),('spine_03','spine_02',1.25)):
        setb(b,trunk(yawp+(yawc-yawp)*k/1.25,lean*k),at(p,B[b][0]))
    # Head: looks at the opponent, a little towards the viewer.
    hy=.60-.12*ext if 'hyaw' not in q else q['hyaw']
    setb('neck_01',trunk((yawc+hy)/2,lean*.8+.1+q['tilt']*.4),at('spine_03',B['neck_01'][0]))
    setb('head',trunk(hy,lean*.25+q['tilt']*.9),at('neck_01',B['head'][0]))
    for s,a,e,side,hs in (('_r',q['aF'],q['eF'],-1,q['hF']),('_l',q['aB'],q['eB'],1,q['hB'])):
        ch=M['spine_03'][:3,:3]
        # Shoulder rises with the arm.
        up=smooth(a,1.2,2.9)
        setb('clavicle'+s,ch@rotv(Y,side*-.38*up)@rotv(Z,side*.22*(ext if s=='_r' else 0)),at('spine_03',B['clavicle'+s][0]))
        out=side*(.30*(1-.75*smooth(abs(sin(a)),.5,1))+.05)
        if q.get('out'+s) is not None: out=side*q['out'+s]
        d1=n(np.array([sin(a),out,-cos(a)])); f=a+e
        d2=n(np.array([sin(f),side*(-.22*smooth(e,.3,1.6)),-cos(f)]))
        r1=n(B['upperarm'+s][1]-B['upperarm'+s][0]);r2=n(B['lowerarm'+s][1]-B['lowerarm'+s][0])
        h0=n(np.cross(r1,r2)); c=np.cross(d1,d2); w=smooth(np.linalg.norm(c),.05,.35); h1=n(c*w/(np.linalg.norm(c)+1e-9)+(-Y)*(1-w)+1e-6)
        setb('upperarm'+s,frame(d1,h1)@frame(r1,h0).T,at('clavicle'+s,B['upperarm'+s][0]))
        # Forearm twists half-way to the hand's own turn.
        r3=n(B['middle_01'+s][0]-B['hand'+s][0]); across0=n(B['index_01'+s][0]-B['pinky_01'+s][0])
        if s=='_r' and weapon and hs=='grip' or (s=='_r' and weapon):
            ax=np.array([sin(q['wpn']),-.06,-cos(q['wpn'])]); d3=d2
            if abs(np.dot(n(ax),d3))>.85: d3=n(d3-ax*np.dot(d3,ax)*.6+np.array([0,0,.05]))
        else:
            ax=np.array([0,-side*-.45,1.]) if hs=='open' else np.array([-.15,side*-.8,.55]); d3=d2
            wr=q.get('wF' if s=='_r' else 'wB',0); d3=n(np.array([sin(f+wr),d2[1]/max(.3,np.linalg.norm(d2)),-cos(f+wr)]))
            tw=q.get('twF' if s=='_r' else 'twB',0)*.9
            if tw and hs!='open': ax=n(ax)*(1-tw)+np.array([-.05,side*-1.,.08])*tw      # the fist turns over as it lands
            if hs=='open' and sin(f)>.5 and abs(cos(f))<.6: d3=n(np.array([.35-wr*.5,0,.95]))  # palm strike: fingers up
        H=frame(d3,ax)@frame(r3,across0).T
        L=frame(d2,h1)@frame(r2,h0).T
        LH=frame(d2,H@frame(r3,across0)[:,1])@frame(r2,across0).T
        U_,S_,V_=np.linalg.svd(L*.55+LH*.45); LL=U_@V_
        if np.linalg.det(LL)<0: LL=L
        setb('lowerarm'+s,LL,at('upperarm'+s,B['lowerarm'+s][0]))
        setb('hand'+s,H,at('lowerarm'+s,B['hand'+s][0]))
        g=1. if s=='_r' and weapon else q.get('gF' if s=='_r' else 'gB',1.); shut=hs!='open' or (s=='_r' and weapon)
        curl=1.32*g if shut else .10+.55*max(0,1-g); loose=(1-min(1,g))*(.45 if shut else 1.)
        palm=np.cross(r3,across0)*(1 if s=='_r' else -1)   # curl axis is the knuckle line
        for fi,k,fan in (('index',.95-.75*loose,1.),('middle',1-.25*loose,.25),('ring',1.03+.2*loose,-.45),('pinky',1.06+.45*loose,-1.15)):
            P='hand'+s;R=H@rotv(n(palm),fan*.16*(1 if s=='_r' else -1)*(0 if shut else 1))
            for j,cj in ((1,.95),(2,1.15),(3,.7)):
                b=f'{fi}_0{j}{s}'; R=R@rotv(across0,(1 if s=='_r' else -1)*curl*cj*k); setb(b,R,at(P,B[b][0])); P=b
        P='hand'+s;R=H
        for j,cj in ((1,.35),(2,.55),(3,.6)):
            b=f'thumb_0{j}{s}'; ax_=n(np.cross(n(B[b][1]-B[b][0]),r3+across0*.2)); R=R@rotv(n(palm)*.6+across0*.5,(1 if s=='_r' else -1)*(cj if curl>1 else .1)); setb(b,R,at(P,B[b][0])); P=b
    for s,l,k,side in (('_r',q['lF'],q['kF'],-1),('_l',q['lB'],q['kB'],1)):
        sp=side*q.get('spread',.13)
        d1=n(np.array([sin(l),sp,-cos(l)])); f=l-k; d2=n(np.array([sin(f),sp*.3,-cos(f)]))
        kn=n(np.array([1.,-.42 if s=='_r' else -.62+.42*q.get('piv',0),0])); kn=n(kn-d1*np.dot(kn,d1))
        r1=n(B['thigh'+s][1]-B['thigh'+s][0]);r2=n(B['calf'+s][1]-B['calf'+s][0])
        hk=n(np.cross(d1,-kn)); h0=n(np.cross(r1,np.array([0,1.,0])))
        setb('thigh'+s,frame(d1,hk)@frame(r1,h0).T,at('pelvis',B['thigh'+s][0]))
        setb('calf'+s,frame(d2,hk)@frame(r2,h0).T,at('thigh'+s,B['calf'+s][0]))
        drop=max(0,-f)*.9; pitch=-min(drop,1.1) if f<.55 else (f-.0)*.95
        pv=q.get('piv',0) if s=='_l' else 0; pitch+=q.get('pF' if s=='_r' else 'pB',0)-.22*pv; free=q.get('upF' if s=='_r' else 'upB',True)
        toe=np.array([kn[0]*cos(pitch),kn[1]*cos(pitch),sin(pitch)]); upv=np.array([-kn[0]*sin(pitch),-kn[1]*sin(pitch),cos(pitch)])
        R=np.stack([-n(np.cross(toe,upv)),-n(toe),n(np.cross(n(np.cross(toe,upv)),toe))],1)
        setb('foot'+s,R,at('calf'+s,B['foot'+s][0])); setb('ball'+s,R@rotv(X,(min(drop,1)*.55 if free else min(.95,-pitch*.92)) if pitch<0 else -.25*min(1,pitch) if free else 0),at('foot'+s,B['ball'+s][0]))
    if q['rot']:
        c=-q['rot']; R=np.eye(4); R[:3,:3]=rotv(Y,-c)
        for b in M: M[b]=R@M[b]
    M['Root']=M['pelvis']; return M
FISTS={'attack':(3,4),'attack2':(3,4),'heavy':(4,5),'fin1':(4,5),'fin2':(4,5)}
def act(name,ps,loop=False):
    """What hands and feet do by themselves in a move: the wrist trails the forearm and snaps through on the blow,
    the fist is loose on the way and shuts on contact, the foot rolls from heel to toe and its ankle trails the shin."""
    m=len(ps); out=[dict(q) for q in ps]; fore=lambda q,s:q['a'+s]+q['e'+s]; shin=lambda q,s:q['l'+s]-q['k'+s]
    reach=lambda q,s:sin(q['a'+s])+sin(fore(q,s)); nb=lambda i,d:ps[(i+d)%m] if loop else ps[min(m-1,max(0,i+d))]
    hit=FISTS.get(name)
    for s in 'FB':
        R=[reach(q,s) for q in ps]; blow=hit and R[hit[0]]-max(.0,min(R[:hit[0]-1]))>.45 and R[hit[0]]>1.1
        for i,q in enumerate(out):
            d=(fore(nb(i,1),s)-fore(nb(i,-1),s))*.5; w=-.55*np.clip(d,-.9,.9); g=.86-.25*min(1,abs(d)*1.4)
            if loop or name=='idle': g=.84+.13*sin(2*pi*i/m+(.0 if s=='F' else 1.9)); w+=.14*sin(2*pi*i/m+(.8 if s=='F' else 2.6))
            if blow:
                k=i-hit[0]                                       # 0 and 1: contact and follow-through
                if k<-1: w=-.42; g=.62
                elif k==-1: w=-.28; g=.85
                elif k==0: w=.06; g=1.12
                elif k==1: w=.16; g=1.12
                else: w=.50 if k==2 else .28; g=.60 if k==2 else .74
                q['tw'+s]=1. if k in(0,1) else .55 if k==-1 else .0
            elif hit: g=1.02 if i in hit else .8                 # the hand that stays on guard shuts with the blow
            q['w'+s]=float(w); q['g'+s]=float(g)
        for i,q in enumerate(out):
            d=(shin(nb(i,1),s)-shin(nb(i,-1),s))*.5; up=q.get('air') or q['k'+s]>1.05 or q['l'+s]>1.15 or q['y']<-4 or bool(q['rot'])
            p=-.45*float(np.clip(d,-.9,.9)) if up else 0.
            if hit and not up:
                k=i-hit[0]
                if s=='F': p+=.30 if k in(-2,-1) else .10 if k==2 else 0   # the leading foot comes down on its heel
                else: q['piv']=1. if k in(0,1) else .6 if k==-1 else .3 if k==2 else 0.   # the back one turns on its ball
            if hit and q['l'+s]>1.3 and i in hit: p+=.22             # a kick lands with the sole
            if name in('walk','run') and not up: p+=.28*smooth(q['l'+s],.3,.6)
            q['p'+s]=float(p); q['up'+s]=bool(up)
    return out
