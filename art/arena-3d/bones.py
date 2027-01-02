"""Where the joints of every frame are on the picture -> bones/<id>.json, packed into atlas.json by pack.py.
The game bends one photographed pose into the next along these (see hd/morph.ts). usage: bones.py id[,id]
Units from the foot point, x to the front, y down. Order: see J."""
from fighter import *
J=['headtop','neck','pelvis','sh_r','el_r','ha_r','sh_l','el_l','ha_l','hip_r','kn_r','an_r','to_r','hip_l','kn_l','an_l','to_l','wa','wb']
def main():
    data=json.load(open('poses.json')); os.makedirs('bones',exist_ok=True)
    for id in sys.argv[1].split(','):
        t=time.time(); reset(); f=Fighter(id,data[id]['fig']); an=data[id]['anims']; f.sheets=[]; f.foot0=0; q0=an['idle'][0]; f.frame(q0,render=False); f.foot0=f.low; B=f.B; out={}
        L=0; lo=0
        for o,v in f.wpn or []: lo=min(lo,float(v[:,2].min())); L=max(L,float(v[:,2].max()))
        for name,ps in an.items():
            ps=[f.stand(name,i,q) for i,q in enumerate(f.act(name,ps))]
            out[name]=[]
            for i,q in enumerate(ps):
                q=dict(q); q['air']=name in('fall','air','airhit') or(name=='jump' and i>0); f.frame(q,render=False); M=f.M
                at=lambda b,e=0:M[b][:3,:3]@B[b][e]+M[b][:3,3]
                P=[at('head',1),at('neck_01'),at('pelvis')]
                for s in '_r','_l': P+=[at('upperarm'+s),at('lowerarm'+s),at('middle_01'+s,1)]
                for s in '_r','_l': P+=[at('thigh'+s),at('calf'+s),at('foot'+s),at('ball'+s,1)]
                h=at('middle_01_r')
                if L: w=q['wpn']; d=n(np.array([sin(w),-.06,-cos(w)])); P+=[h+d*lo,h+d*L]
                else: P+=[h,h]
                out[name].append([int(round(v)) for p in P for v in (p[0]/UNIT*10,-p[2]/UNIT*10)])
        json.dump(out,open(f'bones/{id}.json','w'),separators=(',',':')); print(id,'%.1fs'%(time.time()-t),'weapon %.2f %.2f'%(lo,L),flush=True)
main()
