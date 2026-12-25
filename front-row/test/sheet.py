import sys
from PIL import Image
d,o,e=sys.argv[1:4]; rows=[]
for w in ('390','320'):
    im=[]
    for n in sys.argv[4:]:
        i=Image.open(f'{d}/{e}{w}-{n}.png').convert('RGB'); im.append(i.resize((330,int(i.height*330/i.width))))
    s=Image.new('RGB',(338*len(im),im[0].height+8),'white')
    for k,i in enumerate(im): s.paste(i,(k*338,0))
    rows.append(s)
s=Image.new('RGB',(rows[0].width,sum(r.height for r in rows)),'white'); y=0
for r in rows: s.paste(r,(0,y)); y+=r.height
s.save(o)
