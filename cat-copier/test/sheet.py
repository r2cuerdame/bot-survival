import os,sys
from PIL import Image
d,n,*fs=sys.argv[1:]
im=[Image.open(f'{d}/{f}.png').convert('RGB') for f in fs if os.path.exists(f'{d}/{f}.png')]
h=700;im=[i.resize((i.width*h//i.height,h)) for i in im]
o=Image.new('RGB',(sum(i.width+8 for i in im),h),'white');x=0
for i in im:o.paste(i,(x,0));x+=i.width+8
o.save(n)
