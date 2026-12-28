export THR=1 OMP_NUM_THREADS=1 HAIRN=8000
cd /home/user/estudio3d; xargs -a queue.txt -P4 -I{} sh -c 'nice -n 15 venv/bin/python shoot.py {} all 9 > logs/{}.log 2>&1; tail -1 logs/{}.log'
