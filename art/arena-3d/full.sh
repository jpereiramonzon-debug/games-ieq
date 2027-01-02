# Everyone, every move: still poses at 7 px a unit (n7), the rest at 5 (n5). Can be stopped and started again.
cd /home/user/estudio3d; export THR=1 OMP_NUM_THREADS=1 HAIRN=8000 SKIP=1
venv/bin/python -c "
import json; P=json.load(open('poses.json'))
for i in P:
    print(i,7,'idle/block/win','n7'); print(i,5,'/'.join(a for a in P[i]['anims'] if a not in('idle','block','win')),'n5')" | xargs -P4 -L1 sh -c 'PX=$1 FR=$3 nice -n 15 venv/bin/python shoot.py $0 $2 8 >> logs/full.log 2>&1'
echo done
