"""Merges scripts/i18n/tr/*.tsv (pt<TAB>en<TAB>es per line) into src/locales/{en,es}.json."""
import glob, json, os, sys
root = os.path.dirname(os.path.abspath(__file__))
en, es = {}, {}
for f in sorted(glob.glob(os.path.join(root, 'tr', '*.tsv'))):
    for n, line in enumerate(open(f, encoding='utf8'), 1):
        line = line.rstrip('\n')
        if not line.strip() or line.startswith('#'):
            continue
        parts = line.split('\t')
        if len(parts) != 3:
            sys.exit(f'{f}:{n}: expected 3 columns, got {len(parts)}: {line[:80]}')
        pt, e, s = (json.loads(p) if p.startswith('"') else p for p in parts)
        for d, v in ((en, e), (es, s)):
            if v:
                d[pt] = v
        # Placeholders must survive the translation.
        import re
        need = set(re.findall(r'\{\d+\}', pt))
        for v in (e, s):
            if v and not set(re.findall(r'\{\d+\}', v)) <= need:
                sys.exit(f'{f}:{n}: unknown placeholder in {v!r}')
out = os.path.join(root, '..', '..', 'src', 'locales')
for name, d in (('en', en), ('es', es)):
    json.dump(dict(sorted(d.items())), open(os.path.join(out, name + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print(len(en), 'en,', len(es), 'es')
