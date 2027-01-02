"""Small position-based cloth: a tube or sheet of points held by a pinned edge, colliding with the body's capsules."""
import numpy as np
class Sheet:
    def __init__(s,rows,cols,closed,rest,pin=1):
        """rest: rows x cols x 3 points in the rest shape (sets the lengths)."""
        s.r,s.c,s.closed=rows,cols,closed; s.x=rest.reshape(-1,3).copy(); s.p=s.x.copy()
        id=np.arange(rows*cols).reshape(rows,cols); E=[]
        nx=lambda a,k:np.roll(a,-k,1) if closed else a[:,k:]
        lf=lambda a,k:a if closed else a[:,:-k]
        def add(a,b,k): E.append((a.ravel(),b.ravel(),k))
        add(id[:-1],id[1:],1.)
        add(lf(id,1),nx(id,1),1.)
        add(lf(id[:-1],1),nx(id[1:],1),.5); add(nx(id[:-1],1),lf(id[1:],1),.5)
        add(id[:-2],id[2:],.18); add(lf(id,2),nx(id,2),.10)
        s.E=[]
        # Colour the edges so that no point is moved twice in one pass.
        for a,b,k in E:
            L=np.linalg.norm(s.x[a]-s.x[b],axis=1); deg=np.zeros(rows*cols); np.add.at(deg,a,1); np.add.at(deg,b,1); s.E.append((a,b,k,L,deg))
        s.side=None;
        s.pinned=id[:pin].ravel(); s.w=np.ones(rows*cols); s.w[s.pinned]=0; s.id=id
    def step(s,pins,caps,dt=1/60,g=-9.8,wind=(0,0,0),iters=14,damp=.985,floor=0.004,thick=.012,grip=1.):
        x0=s.x.copy(); v=(s.x-s.p)*damp; s.p=x0
        s.x=s.x+v+np.array([wind[0],wind[1],g+wind[2]])*dt*dt*s.w[:,None]
        s.x[s.pinned]=pins
        for it in range(iters):
            for a,b,k,L,deg in s.E:
                d=s.x[b]-s.x[a]; l=np.linalg.norm(d,axis=1)+1e-9; ws=s.w[a]+s.w[b]; ws[ws==0]=1
                c=(d*((l-L)/l/ws*k)[:,None])
                acc=np.zeros_like(s.x); np.add.at(acc,a,c*s.w[a][:,None]); np.add.at(acc,b,-c*s.w[b][:,None])
                s.x+=acc/np.maximum(deg*.55,1)[:,None]
            if it%2==1 or it==iters-1: s.collide(caps,floor,thick,grip,it==iters-1)
        s.x[s.pinned]=pins
    def collide(s,caps,floor,thick,grip=1.,last=False):
        fr=s.w>0
        if s.side is None or len(s.side)!=len(caps): s.side=np.zeros((len(caps),len(s.x),3))
        for j,(A,Bv,ra,rb) in enumerate(caps):
            d=Bv-A; t=np.clip(((s.x-A)@d)/(d@d+1e-9),0,1); q=A+t[:,None]*d; r=ra+(rb-ra)*t+thick
            o=s.x-q; l=np.linalg.norm(o,axis=1)+1e-9; n=o/l[:,None]
            # A point remembers on which side of the limb it was: pulled past the middle, it goes back where it came from.
            sd=s.side[j]; far=l>r*3; thru=((n*sd).sum(1)<0)&~far; n=np.where(thru[:,None],sd,n); m=((l<r)|thru)&fr
            if last: s.side[j]=np.where(far[:,None],0,n)
            s.x[m]=q[m]+n[m]*r[m][:,None]
            s.p[m]+=(s.x[m]-s.p[m])*.4*grip     # friction
        m=(s.x[:,2]<floor)&fr; s.x[m,2]=floor; s.p[m]=s.p[m]*.3+s.x[m]*.7
