"""props/atlas.png -> props.webp and hd/props.ts of the game."""
import json; from PIL import Image
G='/home/user/games-ieq/'; j=json.load(open('props/atlas.json')); a=Image.open('props/atlas.png'); a.save(G+'public/media/arena/hd/props.webp',quality=88,method=6)
o=["/** Where each photographed prop is in props.webp: left, top, width and height as fractions, then half its size in arena units. */","export const PROPS = {"]
for k,(x,y,w,h) in j['r'].items(): o.append(f"  {k}: [{x/j['w']:.5f}, {y/j['h']:.5f}, {w/j['w']:.5f}, {h/j['h']:.5f}, {w/12:g}, {h/12:g}],")
open(G+'src/games/arena/hd/props.ts','w').write('\n'.join(o)+"\n} as const;\nexport type Prop = keyof typeof PROPS;\n")
