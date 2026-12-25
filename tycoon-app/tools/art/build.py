"""도트 그림을 그려 하나의 아틀라스로 묶는다.  python3 tools/art/build.py
결과: apps/client/src/render/atlas.png, bg.png, atlas.json"""
import json, math, os, random, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from base import *  # noqa: F403  시안과 같은 붓을 그대로 쓴다
import guests

OUT = os.path.join(os.path.dirname(__file__), '../../apps/client/src/render')

# ---------- 닭 사장님 ----------
def rooster(outfit='', pose='idle'):
    im, d = new(44, 50); X, Y = 3, 4
    up = pose == 'up'; Y -= 1 if up else 0
    sleeve = {'outfit_night': '#2B3F77', 'outfit_space': '#F4F7FB', 'outfit_hanbok': '#F2D34E'}.get(outfit, '#F59A23')
    for i, c in enumerate(['#A9361C', '#C94A22', '#E0701F']): E(d, X+1+i*2, Y+26-i*2, 9, 11, c)
    E(d, X+7, Y+22, 23, 20, '#E88A1A'); E(d, X+8, Y+22, 20, 17, '#F59A23')
    if outfit == 'outfit_night':
        E(d, X+7, Y+23, 23, 19, '#223260'); E(d, X+8, Y+23, 20, 16, '#2B3F77'); R(d, X+18, Y+26, 1, 15, '#FFD34E'); R(d, X+11, Y+36, 5, 1, '#D8372A'); R(d, X+21, Y+36, 5, 1, '#D8372A')
    elif outfit == 'outfit_space':
        E(d, X+6, Y+22, 25, 20, '#C9D3E0'); E(d, X+7, Y+22, 23, 18, '#F4F7FB'); R(d, X+13, Y+29, 12, 7, '#8FA2C8'); P(d, [(X+15, Y+31), (X+18, Y+31)], '#D8372A'); R(d, X+21, Y+31, 2, 3, '#FFD34E'); R(d, X+9, Y+38, 19, 1, '#D8372A')
    elif outfit == 'outfit_hanbok':
        E(d, X+7, Y+23, 23, 19, '#B5324A'); E(d, X+8, Y+23, 20, 13, '#D9486A'); d.line([X+14, Y+24, X+19, Y+30], fill=C('#FFFFFF')); d.line([X+23, Y+24, X+18, Y+30], fill=C('#FFFFFF')); R(d, X+18, Y+30, 2, 8, '#3F7FBF'); R(d, X+16, Y+30, 5, 2, '#3F7FBF')
    else:
        ap, dk, em = ('#2F7D4F', '#215C3A', '#FFF4DC') if outfit == 'outfit_gyeseong' else ('#FFF4DC', '#E0CBA2', '#F59A23')
        R(d, X+12, Y+29, 14, 11, ap); R(d, X+12, Y+38, 14, 2, dk); R(d, X+13, Y+25, 1, 4, ap); R(d, X+24, Y+25, 1, 4, ap)
        if outfit == 'outfit_gyeseong':
            R(d, X+15, Y+31, 8, 5, em); d.polygon([(X+14, Y+31), (X+18, Y+28), (X+19, Y+28), (X+23, Y+31)], fill=C('#D8372A')); R(d, X+18, Y+33, 2, 3, '#6F3E1A')
        else: R(d, X+16, Y+32, 6, 4, em); R(d, X+17, Y+33, 4, 1, '#C96F10')
    # 날개: 튀김기 쪽(오른쪽) 날개가 위아래로 움직인다
    E(d, X+4, Y+27, 7, 10, '#E07F16' if sleeve == '#F59A23' else sleeve)
    if outfit == 'outfit_hanbok':
        for i, c in enumerate(['#F2D34E', '#3F7FBF', '#D8372A', '#58B368']): R(d, X+5, Y+28+i*2, 5, 2, c)
    wy = Y+19 if up else Y+26
    E(d, X+28, wy, 9, 8, sleeve); R(d, X+33, wy+2, 4, 4, '#F7A931')
    if outfit == 'outfit_hanbok':
        for i, c in enumerate(['#58B368', '#D8372A', '#3F7FBF']): R(d, X+28+i*2, wy+1, 2, 6, c)
    # 머리
    E(d, X+8, Y+9, 22, 18, '#F7A931'); d.arc([X+8, Y+9, X+29, Y+26], 35, 145, fill=C('#D97F12'))
    if outfit != 'outfit_space':
        R(d, X+6, Y+10, 3, 3, '#D8372A'); R(d, X+5, Y+13, 3, 3, '#D8372A'); R(d, X+7, Y+8, 2, 3, '#D8372A')
    if outfit in ('', 'outfit_gyeseong'):
        E(d, X+9, Y+1, 9, 8, '#FFF4DC'); E(d, X+20, Y+1, 9, 8, '#EBD8B2'); E(d, X+13, Y, 12, 9, '#FFFBF0')
        R(d, X+11, Y+7, 16, 4, '#FFF4DC'); R(d, X+11, Y+10, 16, 2, '#E0CBA2' if not outfit else '#2F7D4F')
    elif outfit == 'outfit_hanbok':
        R(d, X+6, Y+9, 26, 2, '#2B2430'); R(d, X+12, Y+1, 14, 8, '#3A3142'); R(d, X+12, Y+7, 14, 2, '#D9486A'); d.line([X+9, Y+11, X+12, Y+25], fill=C('#D9486A'))
    elif outfit == 'outfit_night':
        E(d, X+12, Y+3, 5, 8, '#D8372A'); E(d, X+16, Y+1, 6, 9, '#E8502F'); E(d, X+21, Y+4, 5, 7, '#D8372A'); R(d, X+9, Y+10, 20, 3, '#FFFFFF'); R(d, X+17, Y+10, 4, 3, '#D8372A')
    # 얼굴
    if pose == 'happy':
        for ex in (13, 22): d.line([X+ex, Y+16, X+ex+2, Y+14], fill=C('#3A2216')); d.line([X+ex+2, Y+14, X+ex+4, Y+16], fill=C('#3A2216'))
    elif pose == 'blink': R(d, X+13, Y+17, 3, 1, '#3A2216'); R(d, X+23, Y+17, 3, 1, '#3A2216')
    else:
        R(d, X+13, Y+14, 3, 5, '#3A2216'); P(d, [(X+13, Y+14), (X+14, Y+14), (X+13, Y+15)], '#FFFFFF')
        R(d, X+23, Y+14, 3, 5, '#3A2216'); P(d, [(X+23, Y+14), (X+24, Y+14), (X+23, Y+15)], '#FFFFFF')
    R(d, X+10, Y+19, 3, 2, '#F27B5B'); R(d, X+26, Y+19, 3, 2, '#F27B5B')
    R(d, X+17, Y+16, 5, 1, '#8F4A10'); R(d, X+15, Y+17, 9, 3, '#8F4A10'); R(d, X+17, Y+17, 5, 1, '#FFE27A'); R(d, X+16, Y+18, 7, 1, '#FFD34E'); R(d, X+16, Y+19, 7, 1, '#E9A91F'); R(d, X+17, Y+20, 5, 1, '#8F4A10')
    if pose in ('happy', 'up'): R(d, X+17, Y+20, 5, 2, '#8F2A1E')
    R(d, X+17, Y+22, 2, 3, '#D8372A'); R(d, X+20, Y+22, 2, 3, '#D8372A')
    if outfit == 'outfit_space':
        d.ellipse([X+5, Y+3, X+33, Y+27], outline=C('#C9D3E0'), width=1); d.arc([X+6, Y+4, X+32, Y+26], 190, 250, fill=C('#FFFFFF')); E(d, X+13, Y+5, 5, 5, '#D8372A'); E(d, X+17, Y+4, 5, 6, '#E8502F')
    fy = 45
    R(d, X+13, fy, 3, 3, '#E0A21B'); R(d, X+22, fy, 3, 3, '#E0A21B'); R(d, X+11, fy+2, 6, 1, '#E0A21B'); R(d, X+21, fy+2, 6, 1, '#E0A21B')
    return outline(im)

def fryer(f=0, lv=0):
    im, d = new(34, 26)
    body, hi, dk = [('#8C93A8', '#C9CFDD', '#6B7288'), ('#C98A3A', '#F2C46B', '#935F1F'), ('#F2B92E', '#FFE27A', '#B9851A')][lv]
    R(d, 1, 8, 32, 17, body); R(d, 1, 8, 32, 2, hi); R(d, 1, 22, 32, 3, dk)
    R(d, 4, 10, 26, 5, '#7A4A12'); R(d, 4, 10, 26, 4, '#F2A93B')
    rnd = random.Random(f*7+1)
    for _ in range(9): x = rnd.randrange(5, 28); R(d, x, rnd.choice((10, 11, 12)), rnd.choice((1, 2)), 1, '#FFE9A8')
    for x in ((8, 16, 23), (11, 19, 25))[f]: E(d, x-2, 9, 5, 4, '#C77718'); P(d, [(x-1, 9)], '#F6B24C')
    R(d, 5, 17, 5, 3, dk); E(d, 14, 17, 4, 4, '#D8372A'); E(d, 21, 17, 4, 4, dk); P(d, [(15, 18)], '#FFB199')
    return outline(im)

def basket(full=True):
    im, d = new(22, 14)
    d.line([12, 5, 21, 1], fill=C('#5B3A22'), width=2)
    if full:
        for x, y, c in ((1, 1, '#E08B24'), (6, 0, '#F6B24C'), (4, 3, '#C77718'), (9, 2, '#E08B24')): E(d, x, y, 6, 5, c)
    R(d, 0, 5, 15, 7, '#8C93A8')
    for x in range(1, 14, 2): R(d, x, 6, 1, 5, '#C9CFDD')
    R(d, 0, 5, 15, 1, '#E3E8F2'); return outline(im)

# ---------- 가족 ----------
def dog(f=0):
    im, d = new(20, 18)
    E(d, 3, 7, 13, 8, '#F4E6CC'); R(d, 4, 13, 2, 4, '#E4CFA6'); R(d, 12, 13, 2, 4, '#E4CFA6'); R(d, 7, 14, 2, 3, '#F4E6CC'); R(d, 14, 13, 2, 4, '#F4E6CC')
    d.line([3, 9, 0, 6-f], fill=C('#F4E6CC'), width=2)
    E(d, 10, 1, 9, 9, '#FFF4DC'); E(d, 9, 1, 4, 7, '#C98A3A'); R(d, 14, 5, 1, 2, '#3A2216'); R(d, 17, 5, 1, 2, '#3A2216'); R(d, 16, 7, 2, 1, '#3A2216'); R(d, 16, 9, 1, 1, '#D8372A')
    R(d, 11, 9, 6, 1, '#D8372A'); return outline(im)

def staff():
    out = {
        's_neighbor': person('#F2C299', '#C9A36B', '#2F7D4F', '#5B6C93', 2),
        's_daughter1': person('#F7CFA8', '#5B3422', '#D8372A', '#3A4668', 1),
        's_daughter2': person('#F7CFA8', '#2E2320', '#F0A6B8', '#5B6C93', 1),
        's_soninlaw': person('#EDB98C', '#2E2320', '#3F7FBF', '#5B4636', 0),
        's_grandson': person('#F7CFA8', '#7A3E1E', '#FFD34E', '#3F7FBF', 3, True),
    }
    d = ImageDraw.Draw(out['s_neighbor'])  # 흰 콧수염
    R(d, 7, 11, 6, 1, '#FFFFFF')
    d = ImageDraw.Draw(out['s_soninlaw']); R(d, 9, 14, 2, 4, '#D8372A')  # 빨간 넥타이
    for k in ('s_neighbor', 's_daughter1', 's_daughter2', 's_soninlaw', 's_grandson'):
        d = ImageDraw.Draw(out[k]); y = 21 if k != 's_grandson' else 22
        R(d, 6, y-3, 8, 6, '#FFF4DC'); R(d, 6, y+2, 8, 1, '#E0CBA2')
    out['s_ato'] = dog(0)
    return out

def granny():
    im = person('#F2C299', '#C9CFDD', '#8E6BA8', '#5B4636', 0); d = ImageDraw.Draw(im)
    E(d, 7, 0, 6, 5, '#E3E8F2'); d.rectangle([5, 7, 8, 10], outline=C('#C9A36B')); d.rectangle([11, 7, 14, 10], outline=C('#C9A36B')); R(d, 6, 18, 8, 6, '#FFF4DC'); R(d, 6, 23, 8, 1, '#E0CBA2'); return im

# ---------- 메뉴 ----------
def skewer(garlic):
    im, d = new(18, 18); d.line([2, 16, 16, 2], fill=C('#C9A36B'), width=1)
    for i, (x, y) in enumerate(((9, 1), (5, 5), (1, 9))): E(d, x, y, 8, 8, '#8E4A1E'); E(d, x+1, y+1, 5, 4, '#C46F2C'); d.line([x+2, y+5, x+5, y+2], fill=C('#5E3018'))
    return outline(im)
def roast():
    im, d = new(18, 18); E(d, 0, 11, 18, 6, '#FFFFFF'); E(d, 1, 12, 16, 4, '#D6ECF8')
    E(d, 2, 3, 13, 11, '#B9651A'); E(d, 3, 3, 9, 6, '#E08B24'); E(d, 11, 8, 6, 5, '#C77718'); R(d, 15, 11, 3, 2, '#FFF4DC')
    for x, y in ((5, 7), (9, 4), (9, 9)): E(d, x, y, 3, 3, '#FFFBF0'); P(d, [(x+1, y+1)], '#E7D3AE')
    P(d, [(4, 11), (7, 12), (12, 7)], '#4C9A4A'); return outline(im)
def gizzard():
    im, d = new(18, 18); R(d, 2, 9, 14, 8, '#D8372A'); R(d, 2, 9, 14, 2, '#FFF4DC')
    for x in range(4, 16, 4): R(d, x, 11, 2, 6, '#FFF4DC')
    for x, y in ((1, 5), (6, 3), (11, 5), (4, 1), (9, 1), (7, 6)): E(d, x, y, 6, 5, '#D99A1C'); E(d, x+1, y, 3, 3, '#FFD95E')
    return outline(im)
def stew():
    im, d = new(18, 18); R(d, 0, 9, 18, 3, '#3A3142'); E(d, 1, 6, 16, 11, '#4B4F63'); E(d, 2, 4, 14, 7, '#C6401F'); E(d, 3, 5, 6, 4, '#E08B24'); E(d, 9, 4, 5, 4, '#F2D98A'); R(d, 8, 8, 4, 1, '#58B368'); R(d, 4, 14, 4, 1, '#7D83A0')
    for x in (5, 9, 13): d.line([x, 2, x+1, 0], fill=C('#D6ECF8'))
    return outline(im)
def buldak():
    im, d = new(18, 18); d.polygon([(9, 0), (13, 5), (15, 3), (17, 10), (14, 17), (4, 17), (1, 10), (4, 5), (6, 7)], fill=C('#F2741C')); d.polygon([(9, 4), (12, 8), (14, 12), (12, 17), (6, 17), (4, 12), (7, 9)], fill=C('#FFD34E'))
    E(d, 4, 8, 10, 8, '#A51E16'); E(d, 5, 8, 6, 4, '#D8372A'); P(d, [(7, 12), (10, 13), (9, 10)], '#FFE9A8'); d.line([12, 13, 15, 16], fill=C('#FFF4DC'), width=2); return outline(im)

# ---------- 아이콘 ----------
def egg(): 
    im, d = new(12, 14); d.ellipse([0, 1, 11, 13], fill=C('#E0A21B')); d.ellipse([1, 1, 10, 12], fill=C('#FFD34E')); d.ellipse([1, 0, 9, 8], fill=C('#FFD34E')); R(d, 3, 3, 2, 3, '#FFF6D0'); P(d, [(5, 2)], '#FFF6D0'); return outline(im)
def spatula():
    im, d = new(14, 20); R(d, 6, 9, 2, 10, '#A8652B'); R(d, 6, 14, 2, 1, '#6F3E1A'); R(d, 5, 17, 4, 3, '#8A4F22'); R(d, 2, 0, 10, 9, '#F2B92E'); R(d, 2, 0, 10, 2, '#FFE27A'); R(d, 3, 9, 8, 1, '#C98A14')
    for x in (4, 7, 9): R(d, x, 3, 1, 4, '#8F5F10')
    return outline(im)
def fridge():
    im, d = new(14, 18); R(d, 1, 0, 12, 17, '#7CC4E8'); R(d, 1, 0, 12, 1, '#BFE6F7'); R(d, 1, 7, 12, 1, '#3A2216'); R(d, 3, 2, 1, 4, '#FFFFFF'); R(d, 3, 9, 1, 5, '#FFFFFF'); d.ellipse([5, 9, 11, 15], fill=C('#FFF4DC')); d.line([8, 10, 8, 12], fill=C('#D8372A')); d.line([8, 12, 10, 12], fill=C('#D8372A')); return outline(im)
def note():
    im, d = new(14, 16); R(d, 1, 0, 12, 16, '#8E6BA8'); R(d, 3, 2, 9, 12, '#FFF4DC'); R(d, 1, 0, 2, 16, '#6B4B85'); E(d, 5, 4, 5, 5, '#F59A23'); R(d, 5, 11, 5, 1, '#C9A36B'); return outline(im)
def flyer():
    im, d = new(16, 16); d.polygon([(2, 0), (14, 1), (13, 15), (1, 14)], fill=C('#FFD34E')); R(d, 4, 3, 8, 2, '#D8372A'); E(d, 5, 6, 6, 5, '#E08B24'); R(d, 4, 12, 7, 1, '#8F2A1E'); return outline(im)
def pot():
    im, d = new(18, 16); E(d, 2, 0, 6, 6, '#E08B24'); E(d, 7, 0, 6, 6, '#F6B24C'); R(d, 1, 5, 14, 9, '#8C93A8'); R(d, 1, 5, 14, 2, '#C9CFDD'); R(d, 15, 6, 3, 2, '#5B3A22'); R(d, 3, 9, 10, 1, '#6B7288'); return outline(im)
def family():
    im, d = new(18, 16)
    for x, y, h, t in ((0, 3, '#C9CFDD', '#8E6BA8'), (9, 2, '#5B3422', '#D8372A')): R(d, x, y+8, 9, 5, t); E(d, x+1, y, 7, 8, '#F7CFA8'); E(d, x+1, y-1, 7, 5, h); R(d, x+3, y+4, 1, 1, '#3A2216'); R(d, x+6, y+4, 1, 1, '#3A2216')
    return outline(im)
def shopbag():
    im, d = new(16, 16); d.arc([4, 0, 11, 9], 180, 360, fill=C('#8F2A1E'), width=2); R(d, 1, 5, 14, 11, '#D8372A'); R(d, 1, 5, 14, 2, '#F0663F'); E(d, 5, 8, 6, 7, '#FFD34E'); return outline(im)
def fire():
    im, d = new(16, 18); d.polygon([(8, 0), (12, 5), (13, 4), (15, 10), (13, 16), (3, 16), (1, 10), (4, 4), (6, 7)], fill=C('#E8502F')); d.polygon([(8, 6), (11, 10), (11, 16), (5, 16), (4, 11), (7, 10)], fill=C('#FFD34E')); return outline(im)
def bolt():
    im, d = new(14, 18); d.polygon([(8, 0), (1, 10), (6, 10), (4, 17), (13, 6), (8, 6), (11, 0)], fill=C('#FFD34E')); d.line([8, 1, 4, 8], fill=C('#FFF6D0')); return outline(im)
def heart():
    im, d = new(13, 12); E(d, 0, 0, 7, 7, '#D8372A'); E(d, 6, 0, 7, 7, '#D8372A'); d.polygon([(0, 4), (12, 4), (6, 11)], fill=C('#D8372A')); P(d, [(2, 2), (3, 2)], '#FFB199'); return outline(im)
def book():
    im, d = new(18, 14); d.polygon([(0, 1), (8, 3), (8, 13), (0, 11)], fill=C('#FFF4DC')); d.polygon([(17, 1), (9, 3), (9, 13), (17, 11)], fill=C('#FFFBF0'))
    for y in (4, 7, 9): d.line([2, y, 6, y+1], fill=C('#C9A36B')); d.line([11, y+1, 15, y], fill=C('#C9A36B'))
    return outline(im)
def check():
    im, d = new(14, 12); d.line([1, 6, 5, 10], fill=C('#58B368'), width=3); d.line([5, 10, 12, 2], fill=C('#58B368'), width=3); return outline(im)
def sign_icon(kind):
    im, d = new(24, 14)
    if kind == 'wood': R(d, 0, 2, 24, 10, '#A8652B'); R(d, 0, 2, 24, 2, '#C98A3A'); R(d, 0, 7, 24, 1, '#8A4F22'); R(d, 5, 5, 14, 3, '#FFF4DC')
    if kind == 'neon': R(d, 0, 2, 24, 10, '#2B1B45'); d.rectangle([2, 4, 21, 9], outline=C('#FF5FA8')); R(d, 6, 6, 12, 2, '#7CF0F5')
    if kind == 'xmas': R(d, 0, 2, 24, 10, '#2F7D4F'); [R(d, x, 1+(x//4) % 2, 2, 2, c) for x, c in zip(range(1, 24, 4), ['#D8372A', '#FFD34E', '#7CC4E8']*2)]; R(d, 5, 6, 14, 3, '#FFF4DC')
    return outline(im)
def spark(): im, d = new(5, 5); R(d, 2, 0, 1, 5, '#FFF6D0'); R(d, 0, 2, 5, 1, '#FFF6D0'); P(d, [(2, 2)], '#FFFFFF'); return im
def piece(c, h): im, d = new(7, 6); E(d, 0, 0, 7, 6, c); E(d, 1, 0, 4, 3, h); return outline(im)
def smallcoin(): im, d = new(6, 6); E(d, 0, 0, 6, 6, '#E0A21B'); E(d, 0, 0, 5, 5, '#FFD34E'); P(d, [(2, 1), (2, 2)], '#FFF6D0'); return outline(im)
def drop(): im, d = new(2, 2); R(d, 0, 0, 2, 2, '#FFD34E'); return im
def arrow(): im, d = new(14, 14); d.polygon([(7, 0), (13, 7), (9, 7), (9, 13), (5, 13), (5, 7), (1, 7)], fill=C('#58B368')); return outline(im)

# ---------- 지점 배경 (130 x 160, 땅이 시작되는 높이 118) ----------
W, H, G = 130, 160, 118
def sky(d, bands):
    y0 = 0
    for y1, c in bands: R(d, 0, y0, W, y1-y0, c); y0 = y1
def ground(d, top, edge, speck, seed=4):
    R(d, 0, G, W, H-G, top); R(d, 0, G, W, 1, edge); r = random.Random(seed)
    for _ in range(80): R(d, r.randrange(W), r.randrange(G+3, H), r.choice((1, 2, 3)), 1, r.choice(speck))
def windows(d, x, y, w, h, lit, off, r, p=.5):
    for wy in range(y+3, y+h-2, 4):
        for wx in range(x+2, x+w-2, 3): P(d, [(wx, wy), (wx, wy+1)], lit if r.random() < p else off)
SHOP = (22, 56)
def bg_changnyeong():
    im, d = new(W, H); sky(d, [(26, '#5FB4E6'), (48, '#79C4EE'), (68, '#9AD5F3'), (H, '#BEE6F6')]); cloud(d, 8, 40); cloud(d, 98, 30)
    hills(d, W, 84, 9, 17, 4, '#7FBF8E', H); hills(d, W, 96, 7, 12, 40, '#5AA66C', H)
    for x, s in ((4, 11), (14, 13), (123, 13), (115, 10)): pine(d, x, 106, s, '#2F7D4F', '#4C9A5E')
    R(d, 0, 106, W, H, '#8CCB6B'); shop(im, d, *SHOP); ground(d, '#E3C08A', '#C99E62', ('#D3AB70', '#EFD2A2'))
    for i in range(0, W, 4): R(d, i, G-1-(i % 3 == 0), 2, 1, '#6FB356')
    return im
def bg_busan():
    im, d = new(W, H); sky(d, [(30, '#4FA9E0'), (56, '#74C3EC'), (H, '#A5DDF4')]); cloud(d, 4, 44); cloud(d, 90, 34)
    R(d, 0, 84, W, 34, '#3C9AC6'); r = random.Random(3)
    for _ in range(50): R(d, r.randrange(W), r.randrange(85, 112), r.choice((3, 5, 7)), 1, r.choice(('#7CC8EA', '#4FB0DB', '#CDEBF7')))
    R(d, 0, 74, 20, 11, '#5AA66C'); hills(d, 24, 78, 5, 6, 0, '#5AA66C', 84)
    d.line([20, 80, 130, 80], fill=C('#8C93A8'))  # 다리
    for x in (40, 96): R(d, x, 62, 2, 24, '#E8EDF2'); [d.line([x+1, 63, x+dx, 80], fill=C('#C3CEDA')) for dx in (-16, -9, 10, 17)]
    shop(im, d, *SHOP); ground(d, '#F3DCA4', '#FFF4DC', ('#E3C480', '#FBECC4'))
    d.line([10, 100, 10, 122], fill=C('#6B4423'))
    for i, c in enumerate(('#D8372A', '#FFFFFF', '#D8372A', '#FFFFFF')): d.pieslice([1+i*2, 92, 19-i*2, 112], 180, 360, fill=C(c))
    return im
def bg_seoul():
    im, d = new(W, H); sky(d, [(24, '#1B1F47'), (46, '#2B2C63'), (66, '#4B3A7C'), (84, '#7E4E8C'), (H, '#C56F86')]); r = random.Random(5)
    for _ in range(26): P(d, [(r.randrange(W), r.randrange(40))], '#FFFFFF')
    for x, w, h in ((0, 13, 44), (12, 10, 62), (22, 14, 36), (40, 12, 56), (56, 10, 40), (68, 14, 60), (84, 12, 48), (98, 12, 70), (110, 9, 44), (118, 12, 58)):
        R(d, x, G-h, w, h, '#2F3460' if (x//4) % 2 else '#262A52'); windows(d, x, G-h, w, h, '#FFDD84', '#454B80', r)
    R(d, 103, 26, 2, 22, '#C9CFDD'); R(d, 101, 40, 6, 5, '#D8372A')
    shop(im, d, *SHOP, True); ground(d, '#565A78', '#3D4160', ('#4B4F6C', '#676C8C')); 
    for x in range(4, W, 22): R(d, x, 138, 12, 2, '#D9C6A0')
    return im
def bg_japan():
    im, d = new(W, H); sky(d, [(28, '#8EC7EC'), (54, '#B6DBF1'), (76, '#F6D3DE'), (H, '#F7C9D4')])
    d.polygon([(66, 100), (92, 48), (100, 48), (128, 100)], fill=C('#7F88B8')); d.polygon([(85, 62), (92, 48), (100, 48), (107, 62), (102, 59), (97, 64), (91, 59)], fill=C('#FFFFFF'))
    hills(d, W, 98, 5, 14, 0, '#EFA9BC', H); R(d, 0, 106, W, H, '#E890A8'); shop(im, d, *SHOP)
    for x, y, s in ((-8, 74, 26), (6, 62, 22), (108, 70, 28)): R(d, x+s//2-1, y+s-6, 3, 118-y-s+6, '#6B4423'); E(d, x, y, s, s-6, '#EE7C9F'); E(d, x+2, y, s-6, s-12, '#F9A9C0'); E(d, x+5, y+2, 8, 5, '#FFD3DF')
    ground(d, '#D9C3B4', '#B79E8E', ('#F58FAE', '#FFC2D3', '#C9B0A0')); return im
def bg_usa():
    im, d = new(W, H); sky(d, [(30, '#F6A65A'), (54, '#F9C27C'), (78, '#FBDDA6'), (H, '#FCEBC8')]); r = random.Random(8); E(d, 92, 34, 24, 24, '#FFF3C4')
    for x, w, h in ((0, 12, 58), (11, 9, 72), (32, 11, 52), (46, 9, 66), (72, 11, 50), (90, 10, 60), (112, 8, 66), (119, 11, 48)): R(d, x, G-h, w, h, '#C98A5E'); windows(d, x, G-h, w, h, '#FFE9A8', '#A86F48', r)
    for x, w, h in ((-2, 14, 40), (18, 13, 60), (58, 13, 84), (100, 14, 74)): R(d, x, G-h, w, h, '#8C5A46'); windows(d, x, G-h, w, h, '#FFE9A8', '#6B4234', r, .4)
    R(d, 62, G-92, 5, 8, '#8C5A46'); R(d, 64, G-102, 1, 10, '#5B3A22')
    shop(im, d, *SHOP); ground(d, '#A9A6A6', '#7E7B7C', ('#9A9798', '#BDBABA'))
    for x in range(2, W, 14): R(d, x, 136, 8, 3, '#F4F0E6')
    return im
def bg_mars():
    im, d = new(W, H); sky(d, [(34, '#1D1636'), (58, '#3A2148'), (80, '#6B2E48'), (H, '#A5452F')]); r = random.Random(2)
    for _ in range(60): P(d, [(r.randrange(W), r.randrange(60))], r.choice(('#FFFFFF', '#B7A8E8', '#FFE9A8')))
    E(d, 100, 32, 13, 13, '#4FB0DB'); E(d, 102, 34, 6, 5, '#8CCB6B'); E(d, 104, 40, 5, 3, '#FFFFFF')
    hills(d, W, 88, 7, 13, 0, '#C4552F', H); hills(d, W, 98, 5, 9, 20, '#A54124', H)
    d.pieslice([4, 40, 126, 170], 180, 360, fill=(191, 230, 247, 46)); base = im.copy()
    d.arc([4, 40, 126, 170], 180, 360, fill=C('#DDF2FB')); d.arc([14, 50, 116, 170], 200, 250, fill=C('#FFFFFF'))
    solid = Image.new('RGBA', im.size, C('#6B2E48')); solid.alpha_composite(im); im = solid; d = ImageDraw.Draw(im)
    shop(im, d, *SHOP, True); ground(d, '#B85030', '#8A331C', ('#A54124', '#CF6A42'))
    for x, y in ((6, 128), (108, 148), (92, 130)): E(d, x, y, 13, 5, '#8A331C'); E(d, x+1, y+2, 11, 3, '#A54124')
    return im

def main():
    sp = {}
    for o in ('', 'outfit_gyeseong', 'outfit_hanbok', 'outfit_night', 'outfit_space'):
        for p in ('idle', 'blink', 'up', 'happy'): sp[f'rooster{"_" + o[7:] if o else ""}_{p}'] = rooster(o, p)
    for lv in range(3):
        for f in range(2): sp[f'fryer{lv}_{f}'] = fryer(f, lv)
    sp |= {'basket': basket(), 'basket_empty': basket(False), 'granny': granny(), 'grown': person('#F2C299', '#5B3422', '#F2C230', '#5B6C93', 0), **staff(),
           'c_0': person('#F2C299', '#C9A36B', '#8E6BA8', '#5B6C93', 0), 'c_1': person('#F7CFA8', '#5B3422', '#58B368', '#3A4668', 1), 'c_2': person('#EDB98C', '#2E2320', '#F59A23', '#5B4636', 2), 'c_3': person('#F7CFA8', '#7A3E1E', '#7CC4E8', '#8F2A1E', 3, True),
           'm_fried': drum('#E08B24', '#F6B24C', '#A85A12'), 'm_yang': drum('#C92C22', '#EE5A3C', '#FFE9A8'), 'm_soy_hot': drum('#5E3018', '#8E5128', '#F0502F'), 'm_boneless_feet': bowl(),
           'm_roast': skewer(0), 'm_garlic_roast': roast(), 'm_gizzard_s': gizzard(), 'm_doritang': stew(), 'm_buldak': buldak(),
           'i_golden_spatula': spatula(), 'i_time_fridge': fridge(), 'i_secret_note': note(), 'i_group_flyer': flyer(), 'i_sign_wood': sign_icon('wood'), 'i_sign_neon': sign_icon('neon'), 'i_sign_xmas': sign_icon('xmas'),
           'egg': egg(), 'pot': pot(), 'family': family(), 'bag': shopbag(), 'fire': fire(), 'bolt': bolt(), 'heart': heart(), 'book': book(), 'check': check(), 'arrow': arrow(),
           'flask': flask(), 'cal': cal(), 'map': mapi(), 'gear': gear(), 'coin': coin(), 'star': star(), 'lock': lock(), 'gift': gift(), 'bars': bars(),
           'spark': spark(), 'piece_a': piece('#E08B24', '#F6B24C'), 'piece_b': piece('#C92C22', '#EE5A3C'), 'coin_s': smallcoin(), 'drop': drop()}
    sp |= guests.sprites()
    for k in ('changnyeong', 'busan', 'seoul', 'japan', 'usa', 'mars'): sp['r_'+k] = tile(k)
    order = sorted(sp, key=lambda k: (-sp[k].height, k)); aw = 256; x = y = rowh = 1; pos = {}
    for k in order:
        w, h = sp[k].size
        if x+w+1 > aw: x = 1; y += rowh+1; rowh = 0
        pos[k] = [x, y, w, h]; x += w+1; rowh = max(rowh, h)
    atlas = Image.new('RGBA', (aw, y+rowh+1), (0, 0, 0, 0))
    for k, (px, py, _, _) in pos.items(): atlas.paste(sp[k], (px, py))
    atlas.save(f'{OUT}/atlas.png', optimize=True)
    scenes = [bg_changnyeong(), bg_busan(), bg_seoul(), bg_japan(), bg_usa(), bg_mars()]
    sheet = Image.new('RGB', (W*3, H*2))
    for i, s in enumerate(scenes): sheet.paste(s.convert('RGB'), (W*(i % 3), H*(i//3)))
    sheet.quantize(256, dither=Image.Dither.NONE).save(f'{OUT}/bg.png', optimize=True)
    json.dump({'width': aw, 'height': atlas.height, 'sprites': dict(sorted(pos.items()))}, open(f'{OUT}/atlas.json', 'w'), separators=(',', ':'))
    pub = os.path.join(OUT, '../../public'); os.makedirs(pub, exist_ok=True)
    face = rooster('', 'happy'); ic = Image.new('RGBA', (64, 64), C('#F59A23')); dd = ImageDraw.Draw(ic); R(dd, 0, 50, 64, 14, '#D97F12'); ic.alpha_composite(face, (9, 8))
    for n in (192, 512): ic.resize((n, n), Image.NEAREST).convert('RGB').save(f'{pub}/icon-{n}.png', optimize=True)
    if '--sheet' in sys.argv:
        a = atlas.resize((atlas.width*4, atlas.height*4), Image.NEAREST); bg = Image.new('RGB', a.size, (120, 150, 130)); bg.paste(a, (0, 0), a); bg.save('/tmp/atlas.png'); sheet.resize((W*9, H*6), Image.NEAREST).save('/tmp/bg.png')
    print(f'그림 {len(sp)}개, 아틀라스 {aw}x{atlas.height}, 배경 {len(scenes)}장')
if __name__ == '__main__': main()
