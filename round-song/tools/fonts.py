import re, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
text = ''.join(p.read_text(encoding='utf-8') for p in [root / 'index.html', *(root / 'js').glob('*.js')])
chars = ''.join(sorted(set(re.findall(r'[가-힣]', text)))) + ''.join(chr(c) for c in range(32, 127)) + '·…'
for src, name in zip(sys.argv[1:3], ('display', 'body')):
    subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--text={chars}', '--flavor=woff2', f'--output-file={root}/fonts/{name}.woff2', '--layout-features=*'], check=True)
