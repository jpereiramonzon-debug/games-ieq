cd /home/user/estudio3d; export THR=1 HAIRN=300 OMP_NUM_THREADS=1
venv/bin/python -c "import json;print('\n'.join(json.load(open('poses.json'))))" | xargs -n4 echo | tr ' ' ',' | xargs -P1 -n1 venv/bin/python bones.py 2>&1 | grep weapon | wc -l
