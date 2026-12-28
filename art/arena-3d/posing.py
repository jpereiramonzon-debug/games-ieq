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
            if hs=='open' and sin(f)>.5 and abs(cos(f))<.6: d3=n(np.array([.35,0,.95]))  # palm strike: fingers up
        H=frame(d3,ax)@frame(r3,across0).T
        L=frame(d2,h1)@frame(r2,h0).T
        LH=frame(d2,H@frame(r3,across0)[:,1])@frame(r2,across0).T
        U_,S_,V_=np.linalg.svd(L*.55+LH*.45); LL=U_@V_
        if np.linalg.det(LL)<0: LL=L
        setb('lowerarm'+s,LL,at('upperarm'+s,B['lowerarm'+s][0]))
        setb('hand'+s,H,at('lowerarm'+s,B['hand'+s][0]))
        curl=1.32 if hs!='open' or (s=='_r' and weapon) else .16
        palm=np.cross(r3,across0)*(1 if s=='_r' else -1)   # curl axis is the knuckle line
        for fi,k in (('index',.95),('middle',1),('ring',1.03),('pinky',1.06)):
            P='hand'+s;R=H
            for j,cj in ((1,.95),(2,1.15),(3,.7)):
                b=f'{fi}_0{j}{s}'; R=R@rotv(across0,(1 if s=='_r' else -1)*curl*cj*k); setb(b,R,at(P,B[b][0])); P=b
        P='hand'+s;R=H
        for j,cj in ((1,.35),(2,.55),(3,.6)):
            b=f'thumb_0{j}{s}'; ax_=n(np.cross(n(B[b][1]-B[b][0]),r3+across0*.2)); R=R@rotv(n(palm)*.6+across0*.5,(1 if s=='_r' else -1)*(cj if curl>1 else .1)); setb(b,R,at(P,B[b][0])); P=b
    for s,l,k,side in (('_r',q['lF'],q['kF'],-1),('_l',q['lB'],q['kB'],1)):
        sp=side*q.get('spread',.13)
        d1=n(np.array([sin(l),sp,-cos(l)])); f=l-k; d2=n(np.array([sin(f),sp*.3,-cos(f)]))
        kn=n(np.array([1.,-.42 if s=='_r' else -.62,0])); kn=n(kn-d1*np.dot(kn,d1))
        r1=n(B['thigh'+s][1]-B['thigh'+s][0]);r2=n(B['calf'+s][1]-B['calf'+s][0])
        hk=n(np.cross(d1,-kn)); h0=n(np.cross(r1,np.array([0,1.,0])))
        setb('thigh'+s,frame(d1,hk)@frame(r1,h0).T,at('pelvis',B['thigh'+s][0]))
        setb('calf'+s,frame(d2,hk)@frame(r2,h0).T,at('thigh'+s,B['calf'+s][0]))
        drop=max(0,-f)*.9; pitch=-min(drop,1.1) if f<.55 else (f-.0)*.95
        toe=np.array([kn[0]*cos(pitch),kn[1]*cos(pitch),sin(pitch)]); upv=np.array([-kn[0]*sin(pitch),-kn[1]*sin(pitch),cos(pitch)])
        R=np.stack([-n(np.cross(toe,upv)),-n(toe),n(np.cross(n(np.cross(toe,upv)),toe))],1)
        setb('foot'+s,R,at('calf'+s,B['foot'+s][0])); setb('ball'+s,R@rotv(X,min(drop,1)*.55 if pitch<0 else 0),at('foot'+s,B['ball'+s][0]))
    if q['rot']:
        c=-q['rot']; R=np.eye(4); R[:3,:3]=rotv(Y,-c)
        for b in M: M[b]=R@M[b]
    M['Root']=M['pelvis']; return M
def ground(M,B,v,W,lift=0,x=0):
    pass
