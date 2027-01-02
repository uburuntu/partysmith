import json,sys,collections
try: d=json.load(open(sys.argv[1]))
except Exception as e: print(e); raise SystemExit
print({k:d[k] for k in ('complete','panels','usable','status') if k in d}, 'issues',len(d['issues']), 'lint',d['lint']['warnings'])
for i in d['issues'][:40]: print(json.dumps(i,ensure_ascii=False)[:330])
print(collections.Counter(x.get('rule') for x in d['lint']['diagnostics'])); print('samples',d['samples']['incomplete'], d['samples']['missing'])
