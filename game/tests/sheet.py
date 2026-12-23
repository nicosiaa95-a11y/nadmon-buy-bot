# Foglio provini: python3 sheet.py cartella uscita larghezza colonne nome1 nome2 ...
import sys; from PIL import Image, ImageDraw
d,o,w,c,*n=sys.argv[1:]; w=int(w); c=int(c); ims=[Image.open(f'{d}/{k}.png').convert('RGB') for k in n]; h=[round(w*i.height/i.width) for i in ims]; rows=[list(range(i,min(i+c,len(n)))) for i in range(0,len(n),c)]
H=[max(h[i] for i in r) for r in rows]; s=Image.new('RGB',(w*c,sum(H))); y=0
for r,hh in zip(rows,H):
    for k,i in enumerate(r): s.paste(ims[i].resize((w,h[i]),Image.LANCZOS),(k*w,y)); ImageDraw.Draw(s).text((k*w+6,y+4),n[i],fill=(255,255,255))
    y+=hh
s.save(o,quality=88)
