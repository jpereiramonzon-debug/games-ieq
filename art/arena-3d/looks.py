"""What the game's cards do not say: age, muscles, face and cloth of each fighter."""
def F(**k): return {('nose/nose-' if a[0]=='n' else 'chin/chin-' if a[0]=='c' else 'head/head-')+a[2:].replace('_','-'):v for a,v in k.items()}
LOOK={
 'jesus':dict(muscle=.62,weight=.40,old=.12,sweat=.05,face=F(h_oval=.4,n_scale_vert_incr=.2),iris='#5a3a1c',cloth='linen'),
 'davi':dict(muscle=.75,weight=.40,old=0,sweat=.35,beef=.35,hem=.07,face=F(h_oval=.3,c_prominent_incr=.25),iris='#6a4a22',cloth='linen'),
 'sansao':dict(muscle=1.,weight=.62,old=.10,sweat=.7,beef=1.25,hem=.08,face=F(c_width_incr=.7,c_prominent_incr=.4,n_hump_incr=.3),iris='#4a3018',cloth='linen'),
 'moises':dict(muscle=.6,weight=.45,old=.70,sweat=.1,face=F(n_hump_incr=.6,n_scale_vert_incr=.3),iris='#5a6a7a',cloth='wool'),
 'elias':dict(muscle=.65,weight=.36,old=.40,sweat=.15,face=F(n_hump_incr=.5,h_rectangular=.4),iris='#4a3a20',cloth='wool'),
 'daniel':dict(muscle=.55,weight=.40,old=.05,sweat=.05,face=F(h_oval=.4),iris='#3a2414',cloth='silk'),
 'josue':dict(muscle=.9,weight=.52,old=.22,sweat=.35,beef=.7,face=F(c_width_incr=.4,h_square=.3),iris='#4a3018',cloth='linen'),
 'gideao':dict(muscle=.75,weight=.44,old=.12,sweat=.25,beef=.35,face=F(h_oval=.2),iris='#4a4a20',cloth='wool'),
 'gabriel':dict(muscle=.8,weight=.42,old=0,sweat=.0,beef=.4,face=F(h_oval=.5,c_prominent_incr=.2),iris='#6a8ab0',hair='#b07a20',cloth='silk',wide=.07),
 'pedro':dict(muscle=.88,weight=.70,old=.42,sweat=.3,beef=.75,face=F(c_width_incr=.4,n_volume_incr=.4),iris='#4a6a7a',cloth='wool'),
 'jose':dict(muscle=.68,weight=.40,old=0,sweat=.05,beef=.2,face=F(c_prominent_incr=.3),iris='#3a2414',cloth='silk',stripes=['#c8322a','#e8b030','#2a62b8','#f0e6cc','#2f8a48','#7a2f86']),
 'ester':dict(muscle=.45,weight=.38,old=0,sweat=.0,face={'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.3},iris='#5a3a1a',cloth='silk'),
 'salomao':dict(muscle=.6,weight=.50,old=.18,sweat=.0,face=F(h_oval=.2),iris='#3a2414',cloth='silk'),
 'tentador':dict(muscle=.6,weight=.25,old=.5,cloth='wool',wide=.09),
 'filisteu':dict(muscle=.9,weight=.55,old=.2,sweat=.35,beef=.8,face=F(c_width_incr=.5,h_square=.5,n_hump_incr=.4),iris='#3a2414',cloth='linen'),
 'serpentina':dict(muscle=.5,weight=.28,old=0,sweat=.4,face=F(h_triangular=.4),cloth='silk',wide=.06),
 'jezabel':dict(muscle=.45,weight=.40,old=.08,face=F(h_diamond=.4,n_scale_vert_incr=.2),iris='#3a5a2a',cloth='silk'),
 'herodes':dict(muscle=.5,weight=.80,old=.38,face=F(h_fat_incr=.4,h_round=.4,n_volume_incr=.4),iris='#3a2414',cloth='silk'),
 'farao':dict(muscle=.85,weight=.46,old=.10,sweat=.2,beef=.6,eth=(.4,.1,.5),face=F(h_oval=.3,c_prominent_incr=.4),iris='#2a1a0c',cloth='linen',hem=.10),
 'nabuco':dict(muscle=.75,weight=.68,old=.32,beef=.3,face=F(h_rectangular=.5,n_hump_incr=.6),iris='#2a1a0c',cloth='silk'),
 'vorag':dict(muscle=1.,weight=.80,old=.3,sweat=.6,beef=1.7,face=F(h_square=1.,c_width_incr=1.,c_prominent_incr=1.,n_volume_incr=.8),cloth='wool',hem=.10),
 'golias':dict(muscle=1.,weight=.72,old=.25,sweat=.4,beef=1.3,face=F(h_square=.8,c_width_incr=.9,n_volume_incr=.5,n_hump_incr=.5),iris='#2a1a0c',cloth='wool'),
 'malakor':dict(muscle=1.,weight=.66,old=.4,sweat=.4,beef=1.6,face=F(h_rectangular=.8,c_prominent_incr=1.,n_hump_incr=.8),cloth='wool',wide=.08),
}
def look(id,fig):
    b=fig.get('build','normal'); d=dict(muscle={'slim':.5,'normal':.65,'strong':.92,'huge':1.}[b],weight={'slim':.35,'normal':.45,'strong':.6,'huge':.75}[b],old=.05 if not str(fig['hair']).startswith('#e') else .6,sweat=.15,face={},iris='#4a3018',cloth='linen',beef={'slim':0,'normal':.15,'strong':.8,'huge':1.4}[b] if not fig.get('fem') else 0)
    d.update(LOOK.get(id,{})); b=d.get('beef',0); T=dict(d['face'])
    if b:
        for s in 'lr':
            for t,k in (('arms/%s-upperarm-muscle-incr',.8),('arms/%s-lowerarm-muscle-incr',.7),('arms/%s-upperarm-shoulder-muscle-incr',.9),('legs/%s-lowerleg-muscle-incr',.5),('legs/%s-upperleg-muscle-incr',.4),('arms/%s-upperarm-scale-horiz-incr',.18),('arms/%s-upperarm-scale-depth-incr',.18)): T[t%s]=k*b
        T.update({'torso/torso-muscle-pectoral-incr':.8*b,'torso/torso-muscle-dorsi-incr':.8*b,'torso/torso-vshape-incr':.55*b,'neck/neck-scale-horiz-incr':.6*b,'neck/neck-scale-depth-incr':.4*b})
    d['face']=T; return d
