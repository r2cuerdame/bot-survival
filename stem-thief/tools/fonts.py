import re, subprocess, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent
hahmlet, limelight = sys.argv[1:3]
text = ''.join(p.read_text(encoding='utf-8') for p in [root / 'index.html', *(root / 'js').glob('*.js')])
chars = ''.join(sorted(set(re.findall(r'[가-힣]', text)))) + ''.join(chr(c) for c in range(32, 127)) + '·…'
def subset(src, out, t):
    subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--text={t}', '--flavor=woff2', f'--output-file={out}', '--layout-features=*'], check=True)
subset(limelight, root / 'fonts/limelight.woff2', ''.join(chr(c) for c in range(32, 127)))
bold = root / 'fonts/_bold.ttf'
subprocess.run([sys.executable, '-m', 'fontTools.varLib.instancer', hahmlet, 'wght=700', '-o', str(bold)], check=True)
subset(str(bold), root / 'fonts/hahmlet.woff2', chars)
bold.unlink()
