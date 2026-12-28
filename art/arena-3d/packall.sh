# Packs every fighter whose frames are complete (as many as poses.json asks) and not packed yet.
cd /home/user/estudio3d
venv/bin/python - <<'P' > /tmp/claude-0/s/918413479174/scratchpad/todo
import json,os,glob
P=json.load(open('poses.json'))
for i,v in P.items():
    n=sum(len(x) for x in v['anims'].values())
    if len(glob.glob(f'frames/{i}/*_c.png'))==n and len(glob.glob(f'frames/{i}/*.json'))==n and not (os.path.exists(f'/home/user/games-ieq/public/media/arena/hd/{i}/face.webp') and '-f' not in os.environ.get('F','')): print(i)
P
xargs -P 3 -I{} venv/bin/python pack.py {} < /tmp/claude-0/s/918413479174/scratchpad/todo
