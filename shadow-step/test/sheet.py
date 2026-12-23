import sys
from PIL import Image
a=[Image.open(f).convert('RGB') for f in sys.argv[2:]]
h=1100
a=[m.resize((round(m.width*h/m.height),h)) for m in a]
s=Image.new('RGB',(sum(m.width+6 for m in a),h)); x=0
for m in a: s.paste(m,(x,0)); x+=m.width+6
s.save(sys.argv[1])
