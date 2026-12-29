# Frames at 7 px/unit: the techniques of everyone first, then the poses seen longest. Skips what exists, so it can be stopped and started again.
cd /home/user/estudio3d; export THR=1 OMP_NUM_THREADS=1 HAIRN=8000 PX=7 FR=frames7 SKIP=1
ALL=$(venv/bin/python -c "import json;print(' '.join(json.load(open('poses.json'))))"); KIT="davi sansao moises pedro ester jose"; N=" $KIT "
{ for i in $ALL; do case "$N" in *" $i "*) ;; *) echo "$i fin1/fin2/skillf/skilld/ult/hurt2";; esac; done
  for i in $KIT; do echo "$i hurt2"; done
  for i in $ALL; do echo "$i idle/block/win"; done; } | xargs -P4 -L1 sh -c 'nice -n 15 venv/bin/python shoot.py $0 $1 8 >> logs/big.log 2>&1'
echo done
