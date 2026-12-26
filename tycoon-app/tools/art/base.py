"""1차 도트 시안에서 쓴 그림. 모두 직접 그린 원본이며 외부 이미지를 쓰지 않는다."""
from PIL import Image, ImageDraw
import random, math
O=(58,34,22,255)
def C(h,a=255): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))+(a,)
def new(w,h,bg=(0,0,0,0)): im=Image.new('RGBA',(w,h),bg); return im,ImageDraw.Draw(im)
def outline(im,col=O):
    w,h=im.size; p=im.load(); out=Image.new('RGBA',(w+2,h+2),(0,0,0,0)); q=out.load()
    for y in range(h):
        for x in range(w):
            if p[x,y][3]:
                for dx,dy in((0,1),(1,0),(0,-1),(-1,0)):
                    q[x+1+dx,y+1+dy]=col
    out.alpha_composite(im,(1,1)); return out
def R(d,x,y,w,h,c): d.rectangle([x,y,x+w-1,y+h-1],fill=C(c))
def E(d,x,y,w,h,c): d.ellipse([x,y,x+w-1,y+h-1],fill=C(c))
def P(d,pts,c):
    for x,y in pts: d.point((x,y),fill=C(c))

def rooster():
    im,d=new(38,46)
    for i,c in enumerate(['#A9361C','#C94A22','#E0701F']): E(d,1+i*2,26-i*2,9,11,c)   # tail
    E(d,7,22,23,20,'#E88A1A'); E(d,8,22,20,17,'#F59A23')                                  # body
    E(d,28,20,8,9,'#F59A23'); R(d,31,16,3,6,'#F7A931'); R(d,30,21,4,1,'#D97F12')          # thumbs-up wing
    E(d,4,27,7,10,'#E07F16')
    R(d,12,29,14,11,'#FFF4DC'); R(d,12,38,14,2,'#E0CBA2'); R(d,13,25,1,4,'#FFF4DC'); R(d,24,25,1,4,'#FFF4DC')
    R(d,16,32,6,4,'#F59A23'); R(d,17,33,4,1,'#C96F10')
    E(d,8,9,22,18,'#F7A931'); d.arc([8,9,29,26],35,145,fill=C('#D97F12'))                # head
    R(d,6,10,3,3,'#D8372A'); R(d,5,13,3,3,'#D8372A'); R(d,7,8,2,3,'#D8372A')              # comb
    E(d,9,1,9,8,'#FFF4DC'); E(d,20,1,9,8,'#EBD8B2'); E(d,13,0,12,9,'#FFFBF0')           # hat
    R(d,11,7,16,4,'#FFF4DC'); R(d,11,10,16,2,'#E0CBA2')
    R(d,13,14,3,5,'#3A2216'); P(d,[(13,14),(14,14),(13,15)],'#FFFFFF')
    R(d,23,14,3,5,'#3A2216'); P(d,[(23,14),(24,14),(23,15)],'#FFFFFF')
    R(d,10,19,3,2,'#F27B5B'); R(d,26,19,3,2,'#F27B5B')
    R(d,17,16,5,1,'#8F4A10'); R(d,15,17,9,3,'#8F4A10'); R(d,17,17,5,1,'#FFE27A'); R(d,16,18,7,1,'#FFD34E'); R(d,16,19,7,1,'#E9A91F'); R(d,17,20,5,1,'#8F4A10')
    R(d,17,21,2,4,'#D8372A'); R(d,20,21,2,4,'#D8372A'); R(d,18,21,3,2,'#D8372A')
    R(d,13,42,3,3,'#E0A21B'); R(d,22,42,3,3,'#E0A21B')
    return outline(im)

def person(skin,hair,top,pants,style=0,small=False):
    im,d=new(18,28); y=3 if small else 0
    if style==1: R(d,3,4+y,12,12,hair)                    # long hair back
    E(d,3,1+y,12,12,skin)
    if style==0: E(d,3,0+y,12,7,hair); R(d,3,3+y,12,2,hair)
    if style==1: E(d,3,0+y,12,7,hair); R(d,3,3+y,2,8,hair); R(d,13,3+y,2,8,hair); R(d,5,4+y,4,2,hair)
    if style==2: E(d,2,0+y,14,6,hair); R(d,1,5+y,16,2,hair); R(d,3,4+y,12,1,'#7A4A22')   # hat
    if style==3: E(d,3,0+y,12,7,'#3F7FBF'); R(d,3,4+y,12,1,'#2F66A0'); R(d,12,4+y,5,2,'#2F66A0'); R(d,3,5+y,2,3,hair)          # two buns
    R(d,6,7+y,1,2,'#3A2216'); R(d,11,7+y,1,2,'#3A2216')
    R(d,5,9+y,1,1,'#F08D6E'); R(d,12,9+y,1,1,'#F08D6E'); R(d,8,10+y,2,1,'#A8472E')
    h=10-y
    R(d,4,13+y,10,h,top); R(d,2,14+y,2,6,top); R(d,14,14+y,2,6,top)
    R(d,2,20+y-1,2,2,skin); R(d,14,20+y-1,2,2,skin)
    R(d,5,23,3,4,pants); R(d,10,23,3,4,pants); R(d,4,22,10,2,pants)
    R(d,4,26,4,2,'#5B3A22'); R(d,10,26,4,2,'#5B3A22')
    return outline(im)

def drum(body,hi,dk,extra=None):
    im,d=new(18,18)
    d.line([12,12,15,15],fill=C('#FFF4DC'),width=3); E(d,14,12,3,3,'#FFF4DC'); E(d,12,14,3,3,'#FFF4DC')
    E(d,1,1,13,13,body); R(d,10,10,3,3,body); E(d,2,2,7,6,hi)
    P(d,[(5,10),(8,11),(10,8),(11,5),(6,7),(3,8),(9,4)],dk); R(d,4,4,2,1,'#FFFFFF')
    if extra: extra(d)
    return outline(im)
def box():
    im,d=new(18,18); E(d,2,2,6,7,'#D8372A'); E(d,7,0,6,8,'#E8502F'); E(d,11,3,6,6,'#C92C22')
    P(d,[(4,4),(9,2),(13,5)],'#FFB199'); P(d,[(6,5),(11,4),(8,6)],'#FFF0B8')
    R(d,1,8,16,9,'#FFF4DC'); R(d,1,8,16,2,'#E7D3AE'); R(d,1,12,16,2,'#D8372A'); return outline(im)
def bowl():
    im,d=new(18,18); E(d,2,3,14,9,'#C92C22'); 
    for x,y in((4,4),(8,3),(11,5),(6,6)): E(d,x,y,4,3,'#F0663F')
    P(d,[(5,4),(9,3),(12,5)],'#FFF0B8'); R(d,1,9,16,3,'#4B4F63'); E(d,2,6,14,11,'#4B4F63'); 
    E(d,2,2,14,8,'#C92C22')
    for x,y in((4,4),(8,3),(11,5),(6,6)): E(d,x,y,4,3,'#F0663F')
    R(d,3,11,3,1,'#7D83A0'); return outline(im)
def cup():
    im,d=new(14,18); d.line([8,0,8,5],fill=C('#D8372A')); d.line([8,0,11,0],fill=C('#D8372A'))
    R(d,1,4,12,2,'#FFFFFF'); d.polygon([(2,6),(11,6),(10,17),(3,17)],fill=C('#3FA7D6')); R(d,3,9,8,4,'#FFFFFF'); R(d,5,10,4,2,'#3FA7D6'); P(d,[(3,7),(4,7)],'#BFE6F7')
    return outline(im)
def radish():
    im,d=new(16,14)
    for x,y in((1,6),(8,6),(4,1)): R(d,x,y,6,6,'#FFFFFF'); R(d,x,y+4,6,2,'#D5E6D0'); R(d,x+4,y,2,6,'#E6F1E2')
    P(d,[(6,0),(7,0),(3,5),(11,5)],'#4C9A4A'); return outline(im)
def ticket():
    im,d=new(18,14); R(d,1,2,16,10,'#D8372A'); R(d,3,4,8,6,'#FFF4DC'); 
    for y in(3,6,9): R(d,13,y,1,2,'#FFF4DC')
    d.rectangle([0,5,1,8],fill=(0,0,0,0)); d.rectangle([16,5,17,8],fill=(0,0,0,0)); return outline(im)
def hammer():
    im,d=new(16,16); d.line([3,14,10,7],fill=C('#A8652B'),width=3); d.polygon([(6,3),(9,0),(15,6),(12,9)],fill=C('#8C93A8')); d.line([7,3,9,1],fill=C('#C9CFDD')); return outline(im)
def flask():
    im,d=new(14,16); R(d,5,0,4,2,'#FFFFFF'); R(d,5,2,4,5,'#D9EEF5'); d.polygon([(5,6),(8,6),(13,14),(12,15),(1,15),(0,14)],fill=C('#D9EEF5')); d.polygon([(3,10),(10,10),(13,14),(12,15),(1,15),(0,14)],fill=C('#58B368')); P(d,[(4,12),(8,11),(7,13)],'#D6F5C9'); return outline(im)
def cal():
    im,d=new(16,16); R(d,0,2,16,14,'#FFFFFF'); R(d,0,2,16,4,'#D8372A'); R(d,3,0,2,4,'#5B3A22'); R(d,11,0,2,4,'#5B3A22'); d.line([4,10,7,13],fill=C('#2F7D4F'),width=2); d.line([7,13,12,8],fill=C('#2F7D4F'),width=2); return outline(im)
def mapi():
    im,d=new(18,16); d.polygon([(0,2),(6,0),(6,13),(0,15)],fill=C('#8CCB6B')); d.polygon([(6,0),(12,2),(12,15),(6,13)],fill=C('#F6D98A')); d.polygon([(12,2),(17,0),(17,13),(12,15)],fill=C('#7CC4E8'))
    E(d,7,2,6,6,'#D8372A'); R(d,9,7,2,3,'#D8372A'); R(d,9,4,2,2,'#FFF4DC'); return outline(im)
def bars():
    im,d=new(16,16); R(d,0,9,4,7,'#F59A23'); R(d,6,5,4,11,'#D8372A'); R(d,12,1,4,15,'#2F7D4F'); return outline(im)
def gear():
    im,d=new(16,16)
    R(d,6,0,4,16,'#8C93A8'); R(d,0,6,16,4,'#8C93A8'); d.line([2,2,13,13],fill=C('#8C93A8'),width=4); d.line([13,2,2,13],fill=C('#8C93A8'),width=4); E(d,2,2,12,12,'#A9B0C4'); d.ellipse([6,6,9,9],fill=(58,34,22,255)); return outline(im)
def coin():
    im,d=new(14,14); E(d,0,0,14,14,'#E0A21B'); E(d,1,0,12,13,'#FFD34E'); E(d,2,2,10,10,'#F7C63C'); P(d,[(3,3),(3,4),(4,5),(4,6),(4,7),(5,8),(6,7),(6,6),(7,6),(7,7),(8,8),(9,7),(9,6),(9,5),(10,4),(10,3)],'#8A5A10'); R(d,2,5,10,1,'#8A5A10'); return outline(im)
def star():
    im,d=new(15,14); d.polygon([(7,0),(9,5),(14,5),(10,8),(12,13),(7,10),(2,13),(4,8),(0,5),(5,5)],fill=C('#FFD34E')); P(d,[(7,2),(6,5)],'#FFF6D0'); return outline(im)
def film():
    im,d=new(18,14); R(d,0,1,18,12,'#2F7D4F'); d.polygon([(6,3),(6,10),(12,7)],fill=C('#FFFFFF')); return outline(im)
def lock():
    im,d=new(12,14); d.arc([2,0,9,9],180,360,fill=C('#C9CFDD'),width=2); R(d,2,4,2,3,'#C9CFDD'); R(d,8,4,2,3,'#C9CFDD'); R(d,0,6,12,8,'#8C93A8'); R(d,5,8,2,4,'#3A2216'); return outline(im)
def gift():
    im,d=new(16,16); R(d,1,6,14,10,'#F59A23'); R(d,0,4,16,4,'#FFB94A'); R(d,6,4,4,12,'#D8372A'); E(d,2,0,6,5,'#D8372A'); E(d,8,0,6,5,'#D8372A'); return outline(im)
def cert():
    im,d=new(16,16); R(d,0,1,16,11,'#FFF4DC'); R(d,3,3,10,1,'#A8652B'); R(d,3,6,7,1,'#C9A36B'); E(d,9,7,6,6,'#D8372A'); R(d,10,12,2,4,'#D8372A'); R(d,13,12,2,3,'#D8372A'); return outline(im)

# ---- scenes
def hills(d,W,base,amp,per,ph,c,H):
    for x in range(W):
        y=base-int(amp*(math.sin((x+ph)/per)+.5*math.sin((x+ph)/(per*.43))))
        d.line([x,y,x,H],fill=C(c))
def cloud(d,x,y,c='#FFFFFF',s='#D6ECF8'):
    E(d,x,y+3,10,7,c);E(d,x+6,y,12,10,c);E(d,x+14,y+3,10,7,c);R(d,x+4,y+7,16,3,c);R(d,x+4,y+9,17,1,s)
def pine(d,x,y,s,c,k):
    for i in range(3):
        w=s-(2-i)*3; d.polygon([(x-w//2,y-(2-i)*4),(x+w//2,y-(2-i)*4),(x,y-(2-i)*4-6)],fill=C(c)); 
    d.line([x,y-14,x-s//2+1,y],fill=C(k)); R(d,x-1,y,2,3,'#6B4423')
def shop(im,d,x,y,night=False):
    w=86
    R(d,x,y+18,w,44,'#E9C48F' if not night else '#8A6A4C')
    for i in range(0,44,6): R(d,x,y+18+i,w,1,'#D3A768' if not night else '#735540')
    # roof
    d.polygon([(x-6,y+18),(x+6,y),(x+w-7,y),(x+w+5,y+18)],fill=C('#C63D2B' if not night else '#7C2C2A'))
    for i in range(4,18,5): 
        k=6-int(12*i/18); d.line([x+k,y+i,x+w-1-k,y+i],fill=C('#A52F22' if not night else '#64211F'))
    R(d,x-6,y+17,w+12,3,'#8F2A1E' if not night else '#521B1A')
    # awning
    for i in range(0,w-28,8): 
        R(d,x+4+i,y+28,4,7,'#FFF4DC' if not night else '#D9C6A0'); R(d,x+8+i,y+28,4,7,'#F59A23' if not night else '#B8701A')
    glow='#5B3A22' if not night else '#FFDD84'
    R(d,x+4,y+35,60,16,glow)
    if not night:
        R(d,x+4,y+35,60,3,'#42281A')
        R(d,x+7,y+40,8,1,'#8A5B34'); R(d,x+48,y+40,12,1,'#8A5B34')
    R(d,x+2,y+51,64,3,'#A8652B'); R(d,x+2,y+54,64,8,'#8A4F22'); 
    for i in range(6,64,10): R(d,x+i,y+54,1,8,'#6F3E1A')
    # door
    R(d,x+70,y+32,13,30,'#6F3E1A'); R(d,x+71,y+33,11,29,'#A8652B'); R(d,x+73,y+36,7,9,'#BFE6F7' if not night else '#FFDD84'); P(d,[(x+80,y+49),(x+80,y+50)],'#FFD34E')
def day():
    W,H=130,190; im,d=new(W,H)
    for y in range(H):
        c='#5FB4E6' if y<30 else '#79C4EE' if y<55 else '#9AD5F3' if y<78 else '#BEE6F6'
        d.line([0,y,W,y],fill=C(c))
    cloud(d,8,58); cloud(d,92,50); cloud(d,60,70)
    hills(d,W,100,9,17,4,'#7FBF8E',H); hills(d,W,112,7,12,40,'#5AA66C',H)
    for x,s in((4,11),(14,13),(121,13),(111,10),(127,11)): pine(d,x,122,s,'#2F7D4F','#4C9A5E')
    R(d,0,122,W,H,'#8CCB6B')
    rnd=random.Random(4)
    shop(im,d,18,72)
    R(d,0,134,W,H,'#E3C08A'); R(d,0,134,W,1,'#C99E62')
    for i in range(0,W,4): R(d,i,133-(i%3==0),2,1,'#6FB356')
    for _ in range(70): 
        x,y=rnd.randrange(W),rnd.randrange(137,H); R(d,x,y,rnd.choice((1,2,3)),1,rnd.choice(('#D3AB70','#EFD2A2')))
    return im
def night():
    W,H=130,282; im,d=new(W,H)
    for y in range(H): d.line([0,y,W,y],fill=C('#16224A' if y<60 else '#1D2C5C' if y<100 else '#28396E' if y<130 else '#344880'))
    rnd=random.Random(9)
    for _ in range(75):
        x,y=rnd.randrange(W),rnd.randrange(100)
        if not (x<92 and 28<y<72): P(d,[(x,y)],rnd.choice(('#FFFFFF','#9FB2E6','#FFE9A8')))
    E(d,102,32,18,18,'#FFE9A8'); E(d,97,29,17,17,'#16224A')
    hills(d,W,118,9,17,4,'#24406A',H); hills(d,W,130,7,12,40,'#1C3553',H)
    for x,s in((4,11),(14,13),(121,13),(111,10)): pine(d,x,140,s,'#163A3C','#1F4C4A')
    R(d,0,140,W,H,'#24503F'); shop(im,d,18,90,True)
    R(d,0,152,W,H,'#5A4A48'); R(d,0,152,W,1,'#463838')
    for x in range(20,86): 
        for y in range(152,162): 
            if (x+y)%2==0: d.point((x,y),fill=C('#A88650'))
    return im
def worldmap():
    W,H=130,282; im,d=new(W,H); rnd=random.Random(2)
    # bands from top: mars, usa, japan, seoul, busan, changnyeong
    R(d,0,0,W,52,'#231B3F')
    for _ in range(50): P(d,[(rnd.randrange(W),rnd.randrange(34))],rnd.choice(('#FFFFFF','#B7A8E8','#FFE9A8')))
    hills(d,W,40,4,11,0,'#C4552F',60); hills(d,W,47,3,8,20,'#A54124',60)
    for x,y in((12,50),(60,52),(108,49)): E(d,x,y,10,4,'#8A331C')
    R(d,0,57,W,46,'#6FA8DC'); 
    for x,w,h in((0,12,26),(13,9,34),(23,13,20),(80,10,30),(91,14,38),(106,10,24),(117,13,32),(64,10,16)):
        R(d,x,103-h,w,h,'#5B6C93' if (x//3)%2 else '#6C7EA6')
        for wy in range(103-h+3,101,4):
            for wx in range(x+2,x+w-2,3): P(d,[(wx,wy)],rnd.choice(('#FFE9A8','#8FA2C8','#FFE9A8')))
    R(d,0,99,W,48,'#F7C9D4'); hills(d,W,118,5,14,0,'#EFA9BC',150); 
    d.polygon([(70,120),(92,101),(98,101),(122,120)],fill=C('#8A93BF')); d.polygon([(85,107),(92,101),(98,101),(106,107),(100,109),(95,107),(90,109)],fill=C('#FFFFFF'))
    for x,y in((8,118),(24,126),(112,130)): R(d,x+5,y+8,2,7,'#6B4423'); E(d,x,y,12,10,'#F58FAE'); E(d,x+3,y+1,5,4,'#FFC2D3')
    R(d,0,143,W,46,'#A9D9B0'); 
    for x,w,h in((2,10,18),(14,12,26),(28,8,14),(86,12,24),(100,9,16),(111,14,30)):
        R(d,x,184-h,w,h,'#E8EDF2'); R(d,x+w-3,184-h,3,h,'#C3CEDA')
        for wy in range(184-h+3,182,4): R(d,x+2,wy,w-6,1,'#6FA8DC')
    R(d,0,184,W,46,'#4FB0DB')
    for _ in range(40): x,y=rnd.randrange(W),rnd.randrange(188,212); R(d,x,y,rnd.choice((3,5)),1,rnd.choice(('#7CC8EA','#3C9AC6')))
    hills(d,W,214,3,13,8,'#F3DCA4',232); 
    d.polygon([(100,206),(112,206),(110,210),(102,210)],fill=C('#D8372A')); d.polygon([(106,194),(106,205),(113,205)],fill=C('#FFFFFF'))
    R(d,0,229,W,60,'#8CCB6B'); hills(d,W,230,4,12,30,'#8CCB6B',H)
    for _ in range(60): x,y=rnd.randrange(W),rnd.randrange(236,H); R(d,x,y,2,1,rnd.choice(('#6FB356','#A5DB86')))
    for x,y in((6,250),(18,262),(120,252),(108,264),(124,272)): pine(d,x,y,13,'#2F7D4F','#4C9A5E')
    return im
def tile(kind):
    im,d=new(24,24); 
    if kind=='changnyeong': R(d,3,11,18,12,'#E9C48F'); d.polygon([(0,11),(5,3),(18,3),(23,11)],fill=C('#C63D2B')); R(d,9,14,6,9,'#6F3E1A'); R(d,4,14,4,4,'#BFE6F7'); R(d,16,14,4,4,'#BFE6F7')
    if kind=='busan':
        E(d,15,0,7,7,'#FFD34E'); R(d,0,13,24,4,'#4FB0DB'); R(d,3,14,4,1,'#BFE6F7'); R(d,16,15,4,1,'#BFE6F7')
        R(d,0,17,24,6,'#F3DCA4'); R(d,2,20,3,1,'#D8B874'); R(d,17,21,4,1,'#D8B874')
        d.line([11,6,11,21],fill=C('#6B4423'),width=1)
        d.pieslice([2,3,20,19],180,360,fill=C('#D8372A')); d.pieslice([6,3,16,19],180,360,fill=C('#FFFFFF')); d.pieslice([9,3,13,19],180,360,fill=C('#D8372A'))
        R(d,14,19,6,2,'#3F7FBF')
    if kind=='seoul': 
        R(d,2,9,7,14,'#6C7EA6'); R(d,15,11,7,12,'#8595BB'); R(d,8,4,8,19,'#4F6391'); R(d,11,0,2,4,'#D8372A')
        for y in range(7,22,3): R(d,10,y,4,1,'#FFE9A8')
        for y in range(12,22,3): R(d,4,y,3,1,'#FFE9A8'); R(d,17,y+1,3,1,'#FFE9A8')
    if kind=='japan': R(d,11,13,3,10,'#6B4423'); E(d,2,2,14,12,'#F58FAE'); E(d,10,4,13,11,'#EE7C9F'); E(d,5,4,6,5,'#FFC2D3'); P(d,[(3,18),(19,19),(6,21)],'#F58FAE')
    if kind=='usa': 
        R(d,8,8,8,15,'#C9A36B'); R(d,9,4,6,4,'#DDBB85'); R(d,11,0,2,4,'#8C93A8'); R(d,1,12,6,11,'#8C6A46'); R(d,17,14,6,9,'#8C6A46')
        for y in range(10,22,3): R(d,10,y,1,2,'#5B3A22'); R(d,13,y,1,2,'#5B3A22')
        for y in range(14,22,3): R(d,3,y,2,1,'#FFE9A8'); R(d,19,y+1,2,1,'#FFE9A8')
    if kind=='mars': R(d,0,19,24,4,'#C4552F'); E(d,4,6,16,16,'#BFE6F7'); R(d,0,20,24,3,'#C4552F'); R(d,4,17,16,3,'#8C93A8'); E(d,6,8,5,5,'#FFFFFF'); R(d,10,14,4,6,'#5B6C93'); R(d,19,8,1,10,'#C9CFDD'); R(d,18,6,3,2,'#D8372A')
    return outline(im)
