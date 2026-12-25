from PIL import Image;import glob,sys
f=sorted(glob.glob(sys.argv[1]));w,h=260,563 if '390' in sys.argv[1] else 461
im=Image.new('RGB',(w*7,h*((len(f)+6)//7)))
for i,x in enumerate(f): im.paste(Image.open(x).convert('RGB').resize((w,h)),(i%7*w,i//7*h))
im.save(sys.argv[2])
