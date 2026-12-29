/** Usual numbers of a technique and of a finisher; each kit only writes what is different. */
import type { Finisher, Skill } from './kits';

export const skill = (s: Partial<Skill> & Pick<Skill, 'name' | 'hint' | 'kind' | 'style' | 'color' | 'glow' | 'cast' | 'impact'>): Skill => ({ cost: 30, time: 0.6, at: 0.22, ...s });
export const fin = (f: Partial<Finisher>): Finisher => ({ reach: 38, dmg: 13, push: 120, startup: 0.17, active: 0.1, recover: 0.26, mod: null, hits: 1, ...f });
