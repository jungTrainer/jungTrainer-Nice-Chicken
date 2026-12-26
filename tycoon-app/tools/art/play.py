"""튀김기 세 칸, 양념 재료와 병, 배달 길의 그림. 모두 직접 그린 원본이다."""
import random
from PIL import Image, ImageDraw
from base import C, E, P, R, new, outline
INK = '#3A2216'

# ---------- 튀김기 한 칸 (40 x 32) ----------
def vat(f, lv):
    im, d = new(40, 31)
    body, hi, dk = [('#8C93A8', '#C9CFDD', '#6B7288'), ('#C98A3A', '#F2C46B', '#935F1F'), ('#F2B92E', '#FFE27A', '#B9851A')][lv]
    R(d, 0, 3, 40, 28, body); R(d, 0, 3, 40, 2, hi); R(d, 0, 28, 40, 3, dk); R(d, 38, 5, 2, 23, dk)
    R(d, 3, 5, 34, 9, '#7A4A12'); R(d, 3, 5, 34, 8, '#E8962B'); R(d, 3, 5, 34, 2, '#F2B14A')
    rnd = random.Random(f*7+lv+1)
    for _ in range(11): R(d, rnd.randrange(4, 34), rnd.randrange(5, 12), rnd.choice((1, 2)), 1, rnd.choice(('#FFE9A8', '#FFD98A')))
    R(d, 3, 16, 34, 8, dk); R(d, 4, 17, 32, 6, '#2B1A12')      # 막대가 들어갈 자리
    return outline(im)
def flame(f, s):
    im, d = new(8, 7); h = 2 + s*2 + f % 2
    for x in (0, 3, 5): k = max(1, h - (x+f) % 2); d.polygon([(x, 6), (x+1, 6-k), (x+2, 6)], fill=C('#5BA8F0' if s == 0 else '#F2741C')); P(d, [(x+1, 5)], '#FFF0B8')
    return im
def smoke(f):
    im, d = new(16, 14); c = ('#5E5450', '#7E746E')
    for x, y, w in ((1, 6, 7), (6, 3, 8), (9, 7, 6), (4, 0, 6))[f:f+3]: E(d, x, y, w, w-1, c[(x+f) % 2])
    return im
def ash():
    im, d = new(16, 9); E(d, 1, 2, 7, 6, '#2B2320'); E(d, 7, 1, 7, 7, '#3A302C'); P(d, [(3, 4), (9, 3), (11, 5)], '#E8502F'); return outline(im)
def swipe():
    im, d = new(12, 16); d.polygon([(6, 0), (11, 6), (8, 6), (8, 15), (3, 15), (3, 6), (0, 6)], fill=C('#FFFFFF')); return outline(im)

# ---------- 재료 (14 x 14 안쪽) ----------
def ing(k):
    im, d = new(15, 15)
    if k == 'garlic': E(d, 1, 4, 13, 10, '#FFFBF0'); E(d, 4, 2, 7, 10, '#FFFFFF'); R(d, 7, 0, 1, 4, '#C9D8A0'); d.line([5, 6, 4, 12], fill=C('#E0CBD8')); d.line([9, 6, 10, 12], fill=C('#E0CBD8'))
    if k == 'chili': d.polygon([(3, 3), (8, 3), (9, 8), (13, 13), (7, 12), (3, 8)], fill=C('#D8372A')); d.line([4, 5, 7, 10], fill=C('#F0785F')); R(d, 4, 0, 2, 3, '#4C9A4A'); R(d, 2, 2, 6, 2, '#4C9A4A')
    if k == 'honey': R(d, 2, 4, 11, 10, '#F2A41F'); R(d, 2, 4, 11, 3, '#FFC64A'); R(d, 1, 1, 13, 3, '#A8652B'); R(d, 4, 8, 7, 4, '#FFF4DC'); P(d, [(5, 10), (7, 9), (9, 10)], '#3A2216'); R(d, 3, 6, 1, 6, '#FFE9A8')
    if k == 'soy': R(d, 5, 0, 5, 3, '#D8372A'); R(d, 6, 3, 3, 2, '#3A2216'); R(d, 3, 5, 9, 10, '#3E2316'); R(d, 4, 6, 1, 8, '#7A4A2A'); R(d, 4, 8, 7, 4, '#FFF4DC'); R(d, 6, 9, 3, 2, '#D8372A')
    if k == 'salt': d.polygon([(1, 14), (5, 7), (8, 4), (11, 8), (14, 14)], fill=C('#FFFFFF')); d.polygon([(8, 4), (11, 8), (14, 14), (9, 14)], fill=C('#D3E3EF')); P(d, [(4, 11), (7, 8), (6, 13)], '#B9D2E4'); P(d, [(2, 5), (12, 3)], '#FFFFFF')
    if k == 'seaweed': R(d, 1, 2, 12, 11, '#1F3B2C'); R(d, 1, 2, 12, 2, '#33604A'); [P(d, [(x, y)], '#4C8266') for x, y in ((3, 6), (8, 5), (6, 9), (10, 8), (4, 11), (11, 11))]; R(d, 3, 13, 12, 1, '#16291F')
    if k == 'cheese': d.polygon([(0, 8), (14, 2), (14, 13), (0, 13)], fill=C('#FFD34E')); d.polygon([(0, 8), (14, 2), (14, 5), (0, 9)], fill=C('#FFE98A')); E(d, 3, 9, 3, 3, '#E0A21B'); E(d, 9, 7, 4, 4, '#E0A21B')
    if k == 'butter': R(d, 0, 11, 15, 3, '#D6ECF8'); R(d, 2, 5, 11, 6, '#FFE27A'); R(d, 2, 5, 11, 2, '#FFF3B8'); R(d, 9, 5, 1, 6, '#E9C24A')
    if k == 'wasabi': E(d, 1, 6, 13, 8, '#7DB84E'); E(d, 4, 2, 8, 8, '#9BD069'); P(d, [(6, 4), (5, 9), (10, 8)], '#D2F0A8'); R(d, 7, 0, 2, 3, '#4C9A4A')
    if k == 'yuzu': E(d, 1, 2, 13, 12, '#F7C92E'); E(d, 3, 3, 6, 5, '#FFE57A'); P(d, [(5, 10), (9, 11), (11, 7), (7, 8)], '#D9A514'); R(d, 7, 0, 1, 3, '#6B4423'); R(d, 8, 0, 4, 2, '#4C9A4A')
    if k == 'pepper': R(d, 4, 0, 6, 4, '#8C93A8'); R(d, 4, 0, 6, 1, '#C9CFDD'); P(d, [(5, 2), (7, 2), (9, 2)], '#3A2216'); R(d, 3, 4, 8, 11, '#DCEAF2'); R(d, 4, 7, 6, 7, '#4A3A34'); P(d, [(5, 9), (8, 8), (7, 12)], '#8A756B')
    if k == 'mustard': d.polygon([(6, 0), (8, 0), (9, 4), (5, 4)], fill=C('#D8372A')); R(d, 3, 4, 8, 11, '#F2C41F'); R(d, 4, 5, 1, 9, '#FFE98A'); R(d, 3, 8, 8, 4, '#FFF4DC'); R(d, 5, 9, 4, 2, '#C9921A')
    if k == 'stardust': d.polygon([(7, 0), (9, 5), (14, 6), (10, 9), (11, 14), (7, 11), (3, 14), (4, 9), (0, 6), (5, 5)], fill=C('#B9A3F5')); d.polygon([(7, 3), (8, 6), (11, 7), (8, 8), (7, 11), (6, 8), (3, 7), (6, 6)], fill=C('#F4EEFF')); P(d, [(1, 1), (13, 2)], '#FFE98A')
    if k == 'marspotato': E(d, 0, 3, 14, 11, '#B5603A'); E(d, 2, 4, 8, 6, '#D88458'); P(d, [(4, 8), (9, 6), (7, 11), (11, 10)], '#7A3A20'); R(d, 9, 0, 2, 4, '#58B368'); R(d, 11, 1, 2, 2, '#8CCB6B')
    return outline(im)
TONE = dict(garlic='#F3E7CF', chili='#D8372A', honey='#F2A41F', soy='#4A2A1A', salt='#E6EFF6', seaweed='#24513B', cheese='#FFD34E', butter='#FFE98A', wasabi='#8CC65A', yuzu='#F7C92E', pepper='#4A3A34', mustard='#E0AE1A', stardust='#B9A3F5', marspotato='#C46A40')
SAUCES = dict(garlic_honey='garlic honey', soy_honey='soy honey', chili_garlic='chili garlic', granny='soy chili garlic', garlic_salt='salt garlic', sea_salt='seaweed salt', sea_soy='soy seaweed', sweet_hot='chili honey salt',
  cheese_honey='honey cheese', garlic_butter='butter garlic', chili_cheese='chili cheese', butter_soy='soy butter honey', wasabi_soy='soy wasabi', yuzu_honey='honey yuzu', yuzu_salt='yuzu salt', tokyo='seaweed wasabi salt',
  salt_pepper='pepper salt', honey_mustard='mustard honey', pepper_butter='pepper butter', broadway='mustard cheese pepper', star_honey='honey stardust', potato_butter='marspotato butter', comet='chili stardust', mars='marspotato stardust salt')
def sauce(parts, i):
    """들어간 재료의 색이 층층이 보이는 병. 뚜껑과 이름표 모양으로도 구별된다."""
    im, d = new(13, 17); cap = ('#D8372A', '#2F7D4F', '#3F7FBF', '#8E6BA8')[i % 4]
    R(d, 4, 0, 5, 3, cap); R(d, 4, 0, 5, 1, '#FFFFFF'); R(d, 5, 3, 3, 2, '#DCEAF2'); R(d, 1, 5, 11, 12, '#DCEAF2')
    cs = [TONE[p] for p in parts]; h = 10 // len(cs); y = 16
    for k, c in enumerate(cs): t = 16-(k+1)*h if k < len(cs)-1 else 6; R(d, 2, t, 9, y-t, c); y = t
    R(d, 2, 6, 1, 9, '#FFFFFF')
    for k in range(3): P(d, [(4+k*2, 8+(k*5+i*3) % 7)], '#FFF6D0')
    if len(cs) == 3: R(d, 3, 9, 8, 4, '#FFF4DC'); P(d, [(5, 10), (7, 11), (9, 10)], cap)
    return outline(im)
def mixbowl():
    im, d = new(56, 34); E(d, 0, 0, 56, 16, '#C9CFDD'); E(d, 2, 1, 52, 13, '#6B7288'); d.pieslice([0, -20, 55, 33], 0, 180, fill=C('#A9B0C4')); E(d, 0, 0, 56, 16, '#E3E8F2'); E(d, 3, 2, 50, 12, '#5B6178')
    d.arc([6, -14, 49, 30], 100, 160, fill=C('#E3E8F2'), width=2); R(d, 18, 32, 20, 2, '#8C93A8'); return outline(im)
def whisk():
    im, d = new(14, 26); R(d, 6, 0, 3, 11, '#A8652B'); R(d, 6, 0, 1, 11, '#C98A3A'); d.ellipse([1, 10, 13, 25], outline=C('#C9CFDD')); d.ellipse([4, 10, 10, 25], outline=C('#E3E8F2')); return outline(im)

# ---------- 배달 ----------
def rider(f, hurt=False):
    """뒤에서 본 오토바이와 닭 사장님"""
    im, d = new(26, 38)
    R(d, 11, 30, 5, 8, '#2B2430'); R(d, 12, 31+f, 3, 1, '#5B5566'); R(d, 12, 34+f, 3, 1, '#5B5566')                         # 뒷바퀴
    R(d, 7, 25, 13, 8, '#D8372A'); R(d, 7, 25, 13, 2, '#F0663F'); R(d, 10, 29, 7, 2, '#FFE9A8'); R(d, 3, 21, 5, 2, '#5B5566'); R(d, 19, 21, 5, 2, '#5B5566')
    R(d, 1, 18, 3, 3, '#BFE6F7'); R(d, 23, 18, 3, 3, '#BFE6F7')
    E(d, 6, 12, 15, 13, '#F59A23'); E(d, 3, 15, 6, 7, '#E88A1A'); E(d, 18, 15, 6, 7, '#E88A1A')
    R(d, 7, 14, 13, 12, '#FFF4DC'); R(d, 7, 14, 13, 2, '#E0CBA2'); R(d, 7, 19, 13, 2, '#D8372A'); E(d, 11, 21, 5, 4, '#F59A23')     # 배달통
    E(d, 6, 1, 15, 13, '#F7A931'); E(d, 6, 0, 15, 10, '#D8372A'); R(d, 6, 6, 15, 3, '#A9251C'); R(d, 12, 0, 3, 9, '#FFF4DC')      # 헬멧
    if hurt: P(d, [(2, 3), (3, 2), (23, 4), (24, 2), (22, 1)], '#FFD34E'); R(d, 1, 8, 2, 2, '#FFD34E'); R(d, 23, 9, 2, 2, '#FFD34E')
    return outline(im)
def car(c, hi, taxi=False):
    im, d = new(26, 28); R(d, 2, 5, 22, 20, c); R(d, 4, 0, 18, 9, c); R(d, 5, 2, 16, 6, '#2B3350'); R(d, 6, 3, 6, 2, '#8FA2C8'); R(d, 2, 9, 22, 2, hi); R(d, 3, 13, 5, 3, '#E8502F'); R(d, 18, 13, 5, 3, '#E8502F'); R(d, 9, 15, 8, 4, '#FFF4DC'); R(d, 2, 21, 22, 3, '#5B5566'); R(d, 3, 24, 5, 4, '#2B2430'); R(d, 18, 24, 5, 4, '#2B2430')
    if taxi: [R(d, x, 11, 2, 1, INK) for x in range(3, 23, 4)]
    return outline(im) if not taxi else outline(im)
def thing(k):
    if k == 'car': return car('#4F6391', '#7C8FBE')
    if k == 'taxi':
        a = car('#F2B92E', '#FFE27A', True); im = Image.new('RGBA', (a.width, a.height+4)); d = ImageDraw.Draw(im); R(d, 9, 0, 10, 5, INK); R(d, 10, 1, 8, 4, '#FFFBE0'); im.alpha_composite(a, (0, 4)); return im
    im, d = new(26, 26)
    if k == 'tractor': R(d, 7, 0, 12, 11, '#2F7D4F'); R(d, 9, 2, 8, 6, '#BFE6F7'); R(d, 6, 10, 14, 11, '#D8372A'); R(d, 6, 10, 14, 2, '#F0663F'); R(d, 9, 14, 3, 3, '#FFE9A8'); R(d, 14, 14, 3, 3, '#FFE9A8'); R(d, 0, 9, 7, 16, '#2B2430'); R(d, 19, 9, 7, 16, '#2B2430'); [R(d, x, y, 7, 1, '#5B5566') for x in (0, 19) for y in range(11, 25, 3)]
    if k == 'hay': E(d, 1, 6, 24, 20, '#D9A93A'); E(d, 4, 9, 18, 14, '#F2CC63'); d.ellipse([7, 12, 18, 20], outline=C('#B9851A')); d.ellipse([10, 14, 15, 18], outline=C('#B9851A')); [P(d, [(x, y)], '#FFE9A8') for x, y in ((4, 8), (20, 10), (8, 23), (18, 22))]
    if k == 'puddle': E(d, 0, 9, 26, 15, '#5FA8D6'); E(d, 3, 11, 16, 7, '#8CCBEB'); R(d, 7, 13, 6, 1, '#FFFFFF'); R(d, 14, 19, 5, 1, '#D6F0FB'); E(d, 19, 7, 6, 4, '#5FA8D6')
    if k == 'parasol':
        R(d, 12, 8, 2, 18, '#8A4F22'); d.pieslice([0, 0, 25, 24], 180, 360, fill=C('#D8372A')); d.pieslice([4, 0, 21, 24], 180, 360, fill=C('#FFFFFF')); d.pieslice([9, 0, 16, 24], 180, 360, fill=C('#D8372A')); R(d, 5, 23, 17, 3, '#E3C480')
    if k == 'sandcastle': R(d, 2, 12, 22, 13, '#E0B96C'); R(d, 2, 7, 6, 18, '#EBCB86'); R(d, 18, 7, 6, 18, '#EBCB86'); [R(d, x, 5, 2, 3, '#EBCB86') for x in (2, 6, 18, 22)]; [R(d, x, 10, 2, 3, '#E0B96C') for x in (9, 12, 15)]; R(d, 11, 17, 4, 8, '#8A6A34'); R(d, 12, 1, 1, 9, '#8A4F22'); R(d, 13, 1, 6, 3, '#D8372A')
    if k == 'crab': E(d, 5, 9, 16, 12, '#E8502F'); E(d, 7, 10, 9, 5, '#F78A66'); [d.line([a, 17, b, 22], fill=C('#C92C22'), width=2) for a, b in ((6, 1), (8, 5), (18, 21), (20, 25))]; E(d, 0, 3, 7, 7, '#E8502F'); E(d, 19, 3, 7, 7, '#E8502F'); R(d, 3, 3, 1, 4, '#8F1D15'); R(d, 22, 3, 1, 4, '#8F1D15'); R(d, 9, 5, 2, 5, '#E8502F'); R(d, 15, 5, 2, 5, '#E8502F'); R(d, 9, 4, 2, 2, INK); R(d, 15, 4, 2, 2, INK)
    if k == 'cone': d.polygon([(12, 1), (14, 1), (20, 21), (6, 21)], fill=C('#F2741C')); d.polygon([(10, 8), (16, 8), (17, 12), (9, 12)], fill=C('#FFFFFF')); R(d, 3, 21, 20, 4, '#D9600F')
    if k == 'manhole': E(d, 1, 10, 24, 14, '#2B2D45'); E(d, 3, 11, 20, 10, '#11121F'); R(d, 0, 6, 3, 14, '#F2B92E'); R(d, 23, 6, 3, 14, '#F2B92E'); R(d, 0, 7, 26, 4, '#F2B92E'); [R(d, x, 7, 3, 4, INK) for x in range(3, 24, 6)]
    if k == 'bicycle': d.ellipse([0, 13, 11, 24], outline=C('#2B2430'), width=2); d.ellipse([14, 13, 25, 24], outline=C('#2B2430'), width=2); d.line([5, 18, 10, 8], fill=C('#3F7FBF'), width=2); d.line([10, 9, 18, 9], fill=C('#3F7FBF'), width=2); d.line([18, 8, 20, 18], fill=C('#3F7FBF'), width=2); d.line([5, 18, 13, 18], fill=C('#3F7FBF'), width=2); d.line([13, 18, 18, 9], fill=C('#3F7FBF'), width=2); R(d, 7, 5, 6, 2, '#5B3A22'); R(d, 16, 4, 6, 2, '#8C93A8'); R(d, 18, 1, 7, 6, '#C98A3A')
    if k == 'petals': E(d, 1, 12, 24, 13, '#EE7C9F'); E(d, 4, 8, 17, 13, '#F9A9C0'); E(d, 8, 6, 9, 8, '#FFD3DF'); [P(d, [(x, y), (x+1, y)], '#FFFFFF') for x, y in ((6, 13), (12, 10), (17, 15), (10, 18), (20, 19))]
    if k == 'vending': R(d, 3, 0, 20, 26, '#D8372A'); R(d, 3, 0, 20, 2, '#F0663F'); R(d, 5, 3, 13, 14, '#BFE6F7'); [R(d, 6+x*4, 4+y*4, 2, 3, c) for y in range(3) for x, c in enumerate(('#2F7D4F', '#F2B92E', '#3F7FBF'))]; R(d, 19, 5, 2, 6, '#FFF4DC'); R(d, 6, 20, 13, 3, '#8F1D15')
    if k == 'hotdog': R(d, 2, 10, 22, 11, '#FFF4DC'); R(d, 2, 10, 22, 2, '#D8372A'); E(d, 5, 13, 14, 5, '#E0A85A'); R(d, 6, 14, 12, 2, '#C9462F'); R(d, 12, 4, 2, 7, '#8A4F22'); d.pieslice([1, 0, 24, 14], 180, 360, fill=C('#3F7FBF')); d.pieslice([6, 0, 19, 14], 180, 360, fill=C('#FFFFFF')); E(d, 4, 19, 6, 6, '#2B2430'); E(d, 16, 19, 6, 6, '#2B2430')
    if k == 'hydrant': E(d, 7, 0, 12, 10, '#E8502F'); R(d, 7, 6, 12, 17, '#D8372A'); R(d, 7, 6, 3, 17, '#F0785F'); R(d, 3, 10, 20, 6, '#D8372A'); R(d, 3, 11, 3, 4, '#F2B92E'); R(d, 20, 11, 3, 4, '#F2B92E'); R(d, 5, 22, 16, 4, '#A9251C'); R(d, 11, 0, 4, 2, '#F2B92E')
    if k == 'rover': R(d, 3, 9, 20, 9, '#E3E8F2'); R(d, 3, 9, 20, 2, '#FFFFFF'); R(d, 6, 12, 8, 4, '#3F6FB5'); R(d, 17, 1, 2, 8, '#8C93A8'); R(d, 14, 0, 8, 4, '#5B6178'); R(d, 15, 1, 3, 2, '#7CF0F5'); [E(d, x, 17, 7, 8, '#4B4F63') for x in (0, 9, 18)]; [E(d, x+2, 19, 3, 3, '#A9B0C4') for x in (0, 9, 18)]
    if k == 'crater': E(d, 0, 7, 26, 17, '#D8764A'); E(d, 3, 9, 20, 12, '#6E2614'); E(d, 5, 12, 16, 8, '#8A331C')
    if k == 'meteor': d.polygon([(2, 16), (5, 6), (13, 2), (22, 6), (25, 16), (18, 24), (8, 25)], fill=C('#5B4A5E')); d.polygon([(5, 6), (13, 2), (22, 6), (14, 10)], fill=C('#8A748E')); E(d, 7, 12, 5, 5, '#3A2D40'); E(d, 16, 15, 5, 4, '#3A2D40'); P(d, [(4, 18), (9, 21), (21, 11)], '#F2741C')
    return outline(im)
THINGS = 'tractor hay puddle parasol sandcastle crab car cone manhole bicycle petals vending taxi hotdog hydrant rover crater meteor'.split()
def side(i):
    """길가 장식. 지점마다 둘"""
    r, k = divmod(i, 2); im, d = new(18, 26)
    if r == 0:
        if k: [d.line([x, 25, x+(x % 3)-1, 12], fill=C('#4C9A4A')) for x in range(2, 17, 2)]; [R(d, x, 10, 2, 5, '#F2CC63') for x in range(1, 17, 4)]
        else: R(d, 8, 9, 2, 17, '#8A4F22'); R(d, 2, 12, 14, 2, '#8A4F22'); R(d, 4, 13, 10, 8, '#D8372A'); E(d, 5, 3, 8, 8, '#F7CFA8'); d.polygon([(2, 5), (9, 0), (16, 5)], fill=C('#D9A93A')); P(d, [(7, 7), (11, 7)], INK)
    if r == 1:
        if k: R(d, 8, 8, 2, 18, '#8A4F22'); [d.line([9, 8, x, y], fill=C('#3E8F4E'), width=2) for x, y in ((0, 6), (3, 1), (14, 1), (17, 6), (1, 11), (16, 11))]
        else: E(d, 2, 14, 14, 11, '#FFF4DC'); [d.line([9, 24, x, 14], fill=C('#E9A9B0')) for x in (3, 6, 9, 12, 15)]
    if r == 2:
        w = ('#262A52', '#343A6B')[k]; R(d, 1, 0, 16, 26, w); [P(d, [(x, y), (x+1, y), (x, y+1), (x+1, y+1)], '#FFDD84' if (x*3+y) % 4 else '#454B80') for x in (3, 7, 11, 14) for y in range(3, 25, 5)]
    if r == 3:
        R(d, 8, 14, 3, 12, '#6B4423'); E(d, 0, 2 if k else 4, 18, 14, '#EE7C9F'); E(d, 2, 3 if k else 5, 11, 8, '#F9A9C0'); E(d, 4, 4 if k else 6, 5, 4, '#FFD3DF')
    if r == 4:
        w = ('#8C5A46', '#C98A5E')[k]; R(d, 1, 0, 16, 26, w); [R(d, x, y, 2, 3, '#FFE9A8' if (x+y) % 3 else '#6B4234') for x in (3, 8, 13) for y in range(3, 24, 6)]; R(d, 1, 24, 16, 2, '#5B3A22')
    if r == 5:
        if k: E(d, 2, 10, 14, 14, '#BFE6F7'); R(d, 1, 19, 16, 6, '#8C93A8'); R(d, 7, 18, 4, 6, '#4B4F63'); E(d, 4, 12, 4, 4, '#FFFFFF')
        else: d.polygon([(2, 25), (4, 12), (9, 6), (14, 13), (16, 25)], fill=C('#8A331C')); d.polygon([(4, 12), (9, 6), (9, 25), (2, 25)], fill=C('#A54124'))
    return outline(im)
def home(r):
    """배달 도착지"""
    im, d = new(44, 34); roof, wall = [('#5B6C93', '#FFF4DC'), ('#3F9AC6', '#FFFFFF'), ('#2B2D55', '#8595BB'), ('#4B4F63', '#F4E3C8'), ('#8F2A1E', '#C98A5E'), ('#C9CFDD', '#E8EDF2')][r]
    R(d, 4, 13, 36, 21, wall); d.polygon([(0, 14), (8, 3), (35, 3), (43, 14)], fill=C(roof)); R(d, 0, 13, 44, 2, INK); R(d, 18, 19, 9, 15, '#8A4F22'); R(d, 19, 20, 7, 14, '#A8652B'); R(d, 7, 19, 8, 7, '#FFE9A8'); R(d, 30, 19, 8, 7, '#FFE9A8'); R(d, 11, 19, 1, 7, INK); R(d, 34, 19, 1, 7, INK); E(d, 20, 6, 5, 5, '#FFD34E')
    return outline(im)
def scooter():
    im, d = new(20, 17); E(d, 1, 10, 6, 6, '#2B2430'); E(d, 13, 10, 6, 6, '#2B2430'); P(d, [(3, 12), (4, 13), (15, 12), (16, 13)], '#C9CFDD'); R(d, 3, 8, 11, 4, '#D8372A'); R(d, 1, 6, 7, 3, '#3A2216'); R(d, 0, 0, 7, 6, '#FFF4DC'); R(d, 0, 3, 7, 1, '#D8372A'); d.line([12, 10, 15, 2], fill=C('#D8372A'), width=2); R(d, 13, 1, 5, 2, '#5B5566'); return outline(im)
def warm(on):
    im, d = new(13, 12); a, b = ('#F2741C', '#FFD34E') if on else ('#B9A98C', '#D9CBB0'); d.polygon([(6, 0), (10, 4), (12, 8), (10, 11), (2, 11), (0, 8), (3, 4)], fill=C(a)); d.polygon([(6, 5), (9, 8), (8, 11), (4, 11), (3, 8)], fill=C(b)); return outline(im)

def sprites():
    out = {f'vat{lv}_{f}': vat(f, lv) for lv in range(3) for f in range(2)}
    out |= {f'flame{s}_{f}': flame(f, s) for s in range(3) for f in range(2)} | {f'smoke_{f}': smoke(f) for f in range(2)}
    out |= {'ash': ash(), 'swipe': swipe(), 'mixbowl': mixbowl(), 'whisk': whisk(), 'scooter': scooter(), 'warm_1': warm(True), 'warm_0': warm(False)}
    out |= {f'n_{k}': ing(k) for k in TONE} | {f'u_{k}': sauce(v.split(), i) for i, (k, v) in enumerate(SAUCES.items())}
    out |= {f'o_{k}': thing(k) for k in THINGS} | {f'side_{i}': side(i) for i in range(12)} | {f'home_{r}': home(r) for r in range(6)}
    return out | {'rider_0': rider(0), 'rider_1': rider(1), 'rider_hurt': rider(0, True)}
