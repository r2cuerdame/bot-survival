import sys,glob
from PIL import Image
d=sys.argv[1]; pat=sys.argv[2] if len(sys.argv)>2 else '*'; f=sorted(x for x in glob.glob(f'{d}/{pat}.png') if 'sheet' not in x)[:12]
w=390; ims=[Image.open(x).convert('RGB') for x in f]; ims=[i.resize((w,i.height*w//i.width)) for i in ims]; n=min(6,len(ims)); r=(len(ims)+n-1)//n; h=ims[0].height
s=Image.new('RGB',(w*n,h*r))
for i,m in enumerate(ims): s.paste(m,(i%n*w,i//n*h))
s.save(f'{d}/sheet.png'); print(len(f),[x.split('\\')[-1].split('/')[-1] for x in f])
