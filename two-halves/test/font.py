import re,glob,subprocess,sys
t=''.join(open(f,encoding='utf-8').read() for f in ['index.html',*glob.glob('js/*.js')])
c=''.join(sorted(set(re.findall(r'[^\x00-\x7f]',t))|set(map(chr,range(32,127)))))
subprocess.check_call([sys.executable,'-m','fontTools.subset','test/out/BlackHanSans.ttf','--text='+c,'--flavor=woff2','--output-file=assets/bhs.woff2'])
from fontTools.ttLib import TTFont
m=TTFont('assets/bhs.woff2').getBestCmap(); print('chars',len(c),'missing',[x for x in c if ord(x) not in m])
