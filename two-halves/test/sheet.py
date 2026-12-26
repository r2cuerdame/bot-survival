from PIL import Image,ImageDraw
import glob,os,sys
for d in sys.argv[1:]:
    L=sorted(glob.glob(f'test/out/{d}/*.png'),key=os.path.getmtime)[-24:]
    ims=[Image.open(f).convert('RGB') for f in L]; w=250; h=int(w*ims[0].height/ims[0].width); c=8
    s=Image.new('RGB',(w*c,(h+16)*((len(L)+c-1)//c)))
    for i,m in enumerate(ims):
        x,y=i%c*w,i//c*(h+16); s.paste(m.resize((w,h)),(x,y+16)); ImageDraw.Draw(s).text((x+4,y+2),os.path.basename(L[i]),fill='white')
    s.save(f'test/out/{d}.png'); print(d,len(L))
