# Reactions, leaps and falls of everyone (5 px/unit) in framesr. Skips what exists, so it can be stopped and started again.
cd /home/user/estudio3d; export THR=1 OMP_NUM_THREADS=1 HAIRN=8000 PX=5 FR=framesr SKIP=1
venv/bin/python -c "import json;print('\n'.join(json.load(open('poses.json'))))" | xargs -P4 -L1 sh -c 'nice -n 15 venv/bin/python shoot.py $0 jump/fall/air/hurtl/stagger/airhit/dizzy/sweep/fallf/getup 8 >> logs/react.log 2>&1'
echo done
