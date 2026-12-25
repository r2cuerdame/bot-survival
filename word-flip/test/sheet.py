import sys,glob,os
from PIL import Image
pre=sys.argv[1]; names=sys.argv[3:]
ims=[Image.open(f'test/out/{pre}-{n}.png').convert('RGB') for n in names if os.path.exists(f'test/out/{pre}-{n}.png')]
h=620; ims=[i.resize((i.width*h//i.height,h)) for i in ims]
s=Image.new('RGB',(sum(i.width+6 for i in ims),h),'white'); x=0
for i in ims: s.paste(i,(x,0)); x+=i.width+6
s.save(sys.argv[2])
