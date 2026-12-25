"""손님 24명, 라이벌 6명, 황금닭과 새 아이콘. 모두 직접 그린 원본이다."""
import base
from base import *  # noqa: F403

def persona(skin, hair, top, pants, style=0, small=False, under=None, over=None):
    """사람 몸통 위에 모자·소품을 그린 뒤 테두리를 한 번만 두른다. 좌표는 26x36 도화지, 사람은 (4, 7)에 선다."""
    keep, base.outline = base.outline, lambda im, col=None: im
    try: body = person(skin, hair, top, pants, style, small)
    finally: base.outline = keep
    im, d = new(26, 35)
    if under: under(d)
    im.alpha_composite(body, (4, 7)); d = ImageDraw.Draw(im)
    if over: over(d)
    return crop(outline(im))
def crop(im): return im.crop(im.getbbox())
SK, SK2, SK3 = '#F7CFA8', '#EDB98C', '#B97A4E'

def farmer():
    def o(d): E(d, 3, 6, 20, 5, '#E9C25A'); E(d, 7, 2, 12, 7, '#F2D372'); R(d, 7, 7, 12, 1, '#C0392B'); E(d, 19, 21, 6, 6, '#FFFFFF'); R(d, 21, 18, 1, 4, '#8FBF6A'); R(d, 20, 24, 1, 3, '#E3D5E8'); R(d, 9, 21, 8, 1, '#FFFFFF')
    return persona(SK2, '#7D7466', '#7FA05A', '#5B6C93', 0, over=o)
def student():
    def o(d): R(d, 8, 20, 10, 9, '#2B3F77'); R(d, 12, 20, 2, 9, '#FFFFFF'); R(d, 12, 21, 2, 4, '#D8372A'); R(d, 20, 22, 5, 6, '#FFFFFF'); R(d, 21, 24, 3, 1, '#D8372A'); R(d, 21, 26, 2, 1, '#D8372A')
    return persona(SK, '#2E2320', '#2B3F77', '#3A4668', 0, over=o)
def hiker():
    def u(d): R(d, 4, 18, 4, 11, '#D8372A'); R(d, 4, 18, 4, 2, '#F0663F')
    def o(d): R(d, 7, 7, 12, 4, '#F59A23'); R(d, 5, 10, 16, 2, '#D97F12'); R(d, 9, 20, 1, 9, '#5B3A22'); R(d, 16, 20, 1, 9, '#5B3A22'); R(d, 22, 12, 1, 22, '#8C93A8')
    return persona(SK2, '#5B3422', '#3FA7D6', '#6F5A3E', 0, under=u, over=o)
def ibis():
    im, d = new(26, 30); E(d, 4, 10, 17, 12, '#FFFFFF'); E(d, 3, 13, 10, 8, '#F9D9D2'); E(d, 13, 2, 9, 9, '#FFFFFF'); R(d, 14, 8, 5, 6, '#FFFFFF'); E(d, 16, 3, 6, 6, '#D8372A'); R(d, 18, 5, 2, 2, '#3A2216'); P(d, [(18, 5)], '#FFFFFF')
    d.line([21, 7, 24, 9], fill=C('#3A2216'), width=2); d.line([24, 9, 25, 13], fill=C('#3A2216')); d.line([12, 3, 15, 5], fill=C('#FFFFFF'), width=2); R(d, 10, 21, 2, 8, '#D8372A'); R(d, 15, 21, 2, 8, '#D8372A'); R(d, 9, 28, 4, 1, '#D8372A'); R(d, 14, 28, 4, 1, '#D8372A'); return crop(outline(im))
def surfer():
    def u(d): E(d, 18, 5, 7, 29, '#FFD34E'); R(d, 21, 7, 1, 25, '#D8372A')
    def o(d): R(d, 6, 11, 14, 2, '#3A2216'); R(d, 7, 11, 5, 3, '#3A2216'); R(d, 14, 11, 5, 3, '#3A2216'); P(d, [(8, 12), (15, 12)], '#7CC4E8')
    return persona(SK2, '#F2C230', '#2F9CA8', '#2F6F8F', 0, under=u, over=o)
def auntie():
    def o(d):
        for x, y in ((6, 6), (10, 4), (14, 5), (17, 8), (5, 10)): E(d, x, y, 5, 5, '#3A2A33')
        R(d, 8, 20, 10, 9, '#F06B8A'); [P(d, [(x, y)], '#FFE9A8') for x, y in ((9, 22), (13, 21), (16, 24), (11, 26))]; R(d, 1, 22, 5, 7, '#FFFFFF'); R(d, 2, 20, 3, 2, '#D5E6F0'); R(d, 3, 24, 2, 3, '#58B368')
    return persona(SK, '#3A2A33', '#8E6BA8', '#5B6C93', 0, over=o)
def cheerer():
    def o(d): R(d, 7, 9, 12, 3, '#FFFFFF'); R(d, 12, 9, 2, 3, '#D8372A'); E(d, 19, 13, 6, 6, '#F0663F'); R(d, 0, 16, 6, 5, '#FFD34E'); d.polygon([(0, 13), (6, 16), (6, 21), (0, 24)], fill=C('#FFD34E')); R(d, 11, 22, 4, 5, '#FFFFFF')
    return persona(SK, '#2E2320', '#D8372A', '#FFFFFF', 0, over=o)
def seal():
    im, d = new(28, 24); E(d, 2, 10, 22, 13, '#6F86A6'); E(d, 14, 2, 13, 13, '#7F97B8'); E(d, 15, 12, 9, 8, '#9DB3CE'); d.polygon([(0, 14), (5, 17), (0, 22)], fill=C('#5C7292')); d.polygon([(10, 20), (17, 20), (12, 23)], fill=C('#5C7292'))
    R(d, 18, 7, 2, 3, '#2B2430'); R(d, 24, 7, 2, 3, '#2B2430'); P(d, [(18, 7), (24, 7)], '#FFFFFF'); E(d, 20, 9, 5, 4, '#C6D5E6'); R(d, 21, 9, 3, 2, '#2B2430'); E(d, 17, 0, 8, 4, '#D8372A'); E(d, 19, 0, 4, 3, '#FFFFFF'); return crop(outline(im))
def coder():
    def o(d): R(d, 7, 14, 5, 4, '#CDEBF7'); R(d, 14, 14, 5, 4, '#CDEBF7'); R(d, 9, 15, 1, 2, '#3A2216'); R(d, 16, 15, 1, 2, '#3A2216'); R(d, 12, 15, 2, 1, '#3A2216'); R(d, 7, 18, 4, 1, '#B78AA0'); R(d, 4, 13, 2, 5, '#58B368'); R(d, 20, 13, 2, 5, '#58B368'); R(d, 5, 7, 16, 1, '#58B368'); R(d, 9, 23, 8, 6, '#C9CFDD'); R(d, 12, 25, 2, 2, '#FFFFFF')
    return persona(SK, '#2E2320', '#6B5B8C', '#3A4668', 0, over=o)
def courier():
    def o(d): R(d, 7, 7, 12, 4, '#2F6FBF'); R(d, 7, 10, 15, 2, '#24569A'); R(d, 6, 22, 14, 9, '#C98A3A'); R(d, 6, 22, 14, 1, '#E0A75A'); R(d, 12, 22, 2, 9, '#F2D98A')
    return persona(SK2, '#2E2320', '#2F6FBF', '#3A4668', 0, over=o)
def streamer():
    def o(d): R(d, 8, 20, 10, 3, '#FFFFFF'); R(d, 20, 12, 1, 14, '#8C93A8'); R(d, 18, 8, 6, 9, '#2B2430'); R(d, 19, 9, 4, 6, '#7CF0F5'); E(d, 1, 17, 5, 5, '#2B2430'); R(d, 3, 22, 1, 5, '#2B2430'); R(d, 9, 7, 3, 2, '#FFD34E')
    return persona(SK, '#E07AA8', '#7CC4E8', '#5B4A8C', 1, over=o)
def actor():
    def o(d): E(d, 2, 5, 22, 6, '#2B2430'); E(d, 7, 1, 12, 8, '#3A3142'); R(d, 7, 6, 12, 1, '#8F2A1E'); R(d, 7, 13, 5, 4, '#1D1636'); R(d, 14, 13, 5, 4, '#1D1636'); R(d, 6, 13, 14, 1, '#1D1636'); R(d, 6, 18, 14, 4, '#C9A36B'); R(d, 12, 22, 2, 9, '#A8854F')
    return persona(SK, '#2B2430', '#C9A36B', '#5B4636', 0, over=o)
def chef():
    def o(d): R(d, 7, 8, 12, 3, '#FFFFFF'); R(d, 12, 8, 2, 3, '#D8372A'); R(d, 9, 20, 4, 5, '#24346B'); R(d, 1, 22, 9, 4, '#D8372A'); R(d, 1, 22, 9, 1, '#FFFFFF'); R(d, 2, 20, 7, 2, '#FFE9A8'); R(d, 6, 20, 2, 1, '#58B368'); R(d, 10, 17, 6, 1, '#3A2216')
    return persona(SK2, '#2E2320', '#24346B', '#3A4668', 0, over=o)
def artist():
    def o(d): E(d, 6, 4, 13, 6, '#8F2A1E'); R(d, 12, 3, 2, 2, '#8F2A1E'); R(d, 7, 16, 4, 1, '#A98BB5'); R(d, 15, 16, 4, 1, '#A98BB5'); R(d, 22, 13, 2, 12, '#FFD34E'); R(d, 22, 11, 2, 2, '#F5CFA8'); R(d, 22, 25, 2, 1, '#F06B8A'); R(d, 0, 21, 6, 7, '#FFFFFF'); R(d, 1, 23, 4, 1, '#8C93A8'); R(d, 1, 25, 3, 1, '#8C93A8')
    return persona(SK, '#4A3A60', '#F2F0E6', '#4B4F63', 1, over=o)
def wrestler():
    im, d = new(30, 34); E(d, 3, 12, 24, 17, SK2); E(d, 0, 13, 7, 12, SK2); E(d, 23, 13, 7, 12, SK2); E(d, 8, 2, 14, 13, SK); E(d, 8, 1, 14, 6, '#2B2430'); E(d, 12, 0, 6, 3, '#2B2430')
    R(d, 11, 8, 2, 2, '#3A2216'); R(d, 17, 8, 2, 2, '#3A2216'); R(d, 9, 10, 2, 1, '#F08D6E'); R(d, 19, 10, 2, 1, '#F08D6E'); R(d, 13, 11, 4, 1, '#A8472E'); R(d, 4, 23, 22, 3, '#2B3F77'); R(d, 12, 26, 6, 4, '#2B3F77'); R(d, 6, 28, 6, 5, SK2); R(d, 18, 28, 6, 5, SK2); d.arc([8, 15, 15, 21], 20, 150, fill=C('#D09A6E')); d.arc([15, 15, 22, 21], 20, 150, fill=C('#D09A6E')); return crop(outline(im))
def cat():
    im, d = new(24, 28); E(d, 3, 12, 17, 15, '#FFFFFF'); E(d, 2, 3, 18, 14, '#FFFFFF'); d.polygon([(3, 7), (4, 0), (9, 4)], fill=C('#F59A23')); d.polygon([(19, 7), (18, 0), (13, 4)], fill=C('#3A3142')); R(d, 19, 4, 4, 11, '#FFFFFF'); R(d, 19, 4, 4, 2, '#F9C0C8')
    d.line([6, 9, 9, 9], fill=C('#3A2216')); d.line([13, 9, 16, 9], fill=C('#3A2216')); R(d, 10, 11, 2, 1, '#F06B8A'); R(d, 4, 16, 14, 2, '#D8372A'); E(d, 9, 16, 5, 5, '#FFD34E'); R(d, 6, 21, 9, 5, '#FFD34E'); R(d, 10, 22, 1, 3, '#B9851A'); return crop(outline(im))
def driver():
    def o(d): R(d, 7, 8, 12, 3, '#3A3142'); R(d, 7, 10, 14, 2, '#1D1636'); R(d, 8, 20, 10, 9, '#F2C230'); [R(d, x, 24+(x//2) % 2, 1, 1, '#3A2216') for x in range(8, 18)]; R(d, 9, 17, 8, 2, '#7D7466')
    return persona(SK3, '#7D7466', '#F2C230', '#3A4668', 0, over=o)
def singer():
    def o(d): R(d, 7, 21, 12, 9, '#C2407A'); d.polygon([(7, 26), (19, 26), (22, 32), (4, 32)], fill=C('#C2407A')); [P(d, [(x, y)], '#FFE9A8') for x, y in ((9, 24), (14, 23), (11, 29), (17, 29), (7, 30))]; R(d, 12, 17, 3, 3, '#8F2A1E'); R(d, 22, 6, 1, 6, '#3A2216'); E(d, 19, 10, 4, 3, '#3A2216'); R(d, 22, 6, 3, 2, '#3A2216')
    return persona(SK3, '#2B2430', '#C2407A', '#8A2C58', 1, over=o)
def investor():
    def o(d): R(d, 12, 20, 2, 9, '#FFFFFF'); R(d, 12, 21, 2, 6, '#D8372A'); R(d, 19, 25, 7, 6, '#6F3E1A'); R(d, 21, 24, 3, 1, '#3A2216'); R(d, 22, 27, 1, 2, '#FFD34E'); R(d, 6, 14, 5, 1, '#FFD34E')
    return persona(SK, '#C9CFDD', '#2B3350', '#2B3350', 0, over=o)
def squirrel():
    im, d = new(26, 26); E(d, 0, 2, 11, 20, '#A85A2A'); E(d, 2, 4, 7, 13, '#D08A4E'); E(d, 8, 11, 13, 13, '#B9672F'); E(d, 11, 14, 8, 9, '#F7DDB8'); E(d, 10, 2, 14, 12, '#C4743A'); d.polygon([(11, 5), (12, 0), (15, 4)], fill=C('#A85A2A')); d.polygon([(23, 5), (22, 0), (19, 4)], fill=C('#A85A2A'))
    R(d, 13, 7, 2, 3, '#3A2216'); R(d, 20, 7, 2, 3, '#3A2216'); P(d, [(13, 7), (20, 7)], '#FFFFFF'); R(d, 17, 10, 2, 1, '#3A2216'); R(d, 17, 11, 2, 2, '#FFFFFF'); E(d, 17, 15, 6, 7, '#C98A3A'); R(d, 17, 15, 6, 2, '#6F3E1A'); return crop(outline(im))
def astronaut():
    def o(d): d.ellipse([4, 5, 21, 21], outline=C('#C9D3E0'), width=2); R(d, 6, 20, 14, 10, '#F4F7FB'); R(d, 9, 23, 8, 4, '#8FA2C8'); R(d, 10, 24, 2, 2, '#D8372A'); R(d, 14, 24, 2, 2, '#FFD34E'); R(d, 0, 19, 4, 11, '#58B368'); R(d, 1, 17, 2, 2, '#8C93A8')
    return persona(SK, '#5B3422', '#F4F7FB', '#C9D3E0', 0, over=o)
def potato():
    def o(d): E(d, 5, 6, 16, 6, '#C98A5A'); E(d, 8, 3, 10, 6, '#D9A06E'); R(d, 9, 20, 1, 9, '#B4562A'); R(d, 16, 20, 1, 9, '#B4562A'); R(d, 8, 25, 10, 5, '#B4562A'); E(d, 19, 20, 6, 8, '#C99A5A'); P(d, [(21, 22), (23, 25), (20, 25)], '#8A6232')
    return persona(SK2, '#D0703A', '#EFE2B8', '#B4562A', 0, over=o)
def robot():
    im, d = new(24, 28); R(d, 11, 0, 2, 4, '#8C93A8'); E(d, 10, 0, 4, 3, '#D8372A'); R(d, 4, 4, 16, 10, '#C9CFDD'); R(d, 6, 6, 12, 6, '#1D1636'); R(d, 8, 8, 2, 2, '#7CF0F5'); R(d, 14, 8, 2, 2, '#7CF0F5'); R(d, 10, 14, 4, 2, '#6B7288'); R(d, 3, 16, 18, 7, '#A9B0C4'); R(d, 6, 18, 5, 3, '#F59A23'); R(d, 0, 16, 3, 6, '#8C93A8'); R(d, 21, 16, 3, 6, '#8C93A8')
    for x in (3, 10, 17): E(d, x, 22, 5, 5, '#4B4F63')
    return crop(outline(im))
def alien():
    im, d = new(24, 28); E(d, 7, 15, 10, 11, '#5FBF62'); E(d, 3, 3, 18, 15, '#7FD67A'); R(d, 6, 0, 1, 5, '#7FD67A'); R(d, 17, 0, 1, 5, '#7FD67A'); E(d, 5, 0, 3, 3, '#FFD34E'); E(d, 16, 0, 3, 3, '#FFD34E'); E(d, 6, 7, 5, 6, '#1D1636'); E(d, 13, 7, 5, 6, '#1D1636'); R(d, 7, 8, 2, 2, '#FFFFFF'); R(d, 14, 8, 2, 2, '#FFFFFF'); R(d, 10, 14, 4, 1, '#2F7D4F'); R(d, 8, 25, 3, 2, '#5FBF62'); R(d, 13, 25, 3, 2, '#5FBF62'); R(d, 4, 18, 4, 2, '#5FBF62'); R(d, 16, 16, 4, 2, '#5FBF62'); return crop(outline(im))

# ---------- 라이벌 사장 ----------
def duck():
    im, d = new(38, 42); E(d, 4, 20, 27, 20, '#E9E3D0'); E(d, 5, 20, 24, 17, '#FFFFFF'); d.polygon([(2, 22), (9, 26), (6, 33)], fill=C('#E9E3D0')); E(d, 11, 5, 19, 18, '#FFFFFF'); R(d, 14, 24, 14, 13, '#2F6F8F'); R(d, 14, 24, 14, 2, '#4F97BA'); E(d, 18, 28, 6, 5, '#FFD34E')
    d.polygon([(10, 7), (20, 0), (31, 7)], fill=C('#2F6F8F')); R(d, 10, 7, 21, 2, '#24566F'); R(d, 17, 12, 3, 5, '#2B2430'); R(d, 26, 12, 3, 5, '#2B2430'); P(d, [(17, 12), (26, 12)], '#FFFFFF'); d.line([16, 10, 20, 11], fill=C('#2B2430')); d.line([30, 10, 26, 11], fill=C('#2B2430')); E(d, 19, 16, 13, 5, '#F59A23'); R(d, 20, 18, 11, 1, '#C96F10'); R(d, 12, 39, 6, 2, '#F59A23'); R(d, 21, 39, 6, 2, '#F59A23'); return crop(outline(im))
def gull():
    im, d = new(38, 42); E(d, 5, 19, 25, 20, '#FFFFFF'); E(d, 3, 20, 13, 16, '#A9B8C9'); R(d, 4, 33, 8, 3, '#3A3142'); E(d, 12, 4, 19, 18, '#FFFFFF'); R(d, 13, 3, 17, 4, '#24346B'); E(d, 13, 0, 17, 6, '#FFFFFF'); R(d, 13, 6, 19, 2, '#1D1636'); E(d, 19, 3, 4, 4, '#FFD34E')
    R(d, 18, 11, 3, 5, '#2B2430'); R(d, 25, 11, 3, 5, '#FFD34E'); R(d, 26, 12, 1, 3, '#2B2430'); P(d, [(18, 11)], '#FFFFFF'); R(d, 16, 10, 6, 6, '#2B2430'); d.line([13, 9, 30, 10], fill=C('#2B2430')); R(d, 23, 16, 13, 4, '#F2B92E'); R(d, 32, 19, 4, 2, '#D8372A'); R(d, 15, 24, 12, 2, '#24346B'); R(d, 15, 28, 12, 2, '#24346B'); R(d, 12, 38, 5, 2, '#F59A23'); R(d, 20, 38, 5, 2, '#F59A23'); return crop(outline(im))
def pigeon():
    im, d = new(36, 42); E(d, 5, 18, 24, 21, '#6F7A94'); E(d, 9, 3, 18, 17, '#8E99B2'); R(d, 11, 18, 14, 4, '#58A88F'); R(d, 12, 22, 14, 14, '#2B3350'); d.polygon([(16, 22), (23, 22), (19, 31)], fill=C('#FFFFFF')); R(d, 19, 24, 1, 8, '#D8372A'); R(d, 18, 23, 3, 2, '#D8372A')
    d.ellipse([12, 8, 18, 14], outline=C('#FFD34E')); d.ellipse([20, 8, 26, 14], outline=C('#FFD34E')); R(d, 15, 10, 2, 3, '#E8502F'); R(d, 23, 10, 2, 3, '#E8502F'); R(d, 26, 13, 6, 3, '#C9CFDD'); R(d, 25, 12, 3, 2, '#FFFFFF'); R(d, 28, 25, 7, 9, '#FFF4DC'); R(d, 29, 27, 5, 1, '#8C93A8'); R(d, 29, 29, 4, 1, '#8C93A8'); R(d, 29, 31, 5, 1, '#D8372A'); R(d, 12, 38, 5, 2, '#F06B8A'); R(d, 20, 38, 5, 2, '#F06B8A'); return crop(outline(im))
def fox():
    im, d = new(38, 42); E(d, 0, 17, 13, 20, '#E07A2C'); E(d, 1, 26, 10, 11, '#FFF4DC'); E(d, 9, 19, 20, 20, '#E8893A'); R(d, 12, 23, 14, 14, '#7A2B4A'); d.polygon([(15, 22), (23, 22), (19, 29)], fill=C('#FFF4DC')); R(d, 12, 32, 14, 2, '#F2B92E'); E(d, 8, 5, 22, 17, '#E8893A'); d.polygon([(8, 10), (9, 0), (17, 6)], fill=C('#E8893A')); d.polygon([(30, 10), (29, 0), (21, 6)], fill=C('#E8893A')); d.polygon([(10, 7), (10, 3), (14, 6)], fill=C('#5B3A22')); d.polygon([(28, 7), (28, 3), (24, 6)], fill=C('#5B3A22'))
    d.polygon([(9, 15), (19, 13), (29, 15), (24, 21), (14, 21)], fill=C('#FFF4DC')); d.line([12, 13, 16, 12], fill=C('#3A2216'), width=2); d.line([22, 12, 26, 13], fill=C('#3A2216'), width=2); R(d, 18, 16, 3, 2, '#3A2216'); R(d, 11, 6, 17, 2, '#FFFFFF'); R(d, 13, 38, 5, 2, '#5B3A22'); R(d, 20, 38, 5, 2, '#5B3A22'); return crop(outline(im))
def eagle():
    im, d = new(40, 42); E(d, 6, 17, 27, 22, '#5B3A22'); E(d, 2, 18, 9, 18, '#7A4F2E'); E(d, 29, 18, 9, 18, '#7A4F2E'); E(d, 10, 2, 20, 18, '#FFFFFF'); [d.polygon([(x, 16), (x+4, 16), (x+2, 21)], fill=C('#FFFFFF')) for x in range(11, 28, 4)]; R(d, 13, 23, 14, 13, '#D8372A'); R(d, 13, 23, 14, 2, '#F0663F'); d.polygon([(20, 26), (22, 30), (26, 30), (23, 32), (24, 35), (20, 33), (16, 35), (17, 32), (14, 30), (18, 30)], fill=C('#FFD34E'))
    d.line([14, 8, 19, 10], fill=C('#3A2216'), width=2); d.line([29, 8, 24, 10], fill=C('#3A2216'), width=2); R(d, 16, 10, 2, 3, '#3A2216'); R(d, 25, 10, 2, 3, '#3A2216'); R(d, 18, 12, 7, 4, '#F2B92E'); R(d, 20, 16, 4, 3, '#D99A1C'); R(d, 13, 38, 5, 2, '#F2B92E'); R(d, 22, 38, 5, 2, '#F2B92E'); return crop(outline(im))
def octopus():
    im, d = new(42, 40)
    for i, x in enumerate((2, 8, 14, 21, 28, 34)): E(d, x, 26+(i % 2)*2, 7, 11, '#8E5BB8'); P(d, [(x+2, 33), (x+4, 31)], '#D9B8F0')
    E(d, 0, 18, 9, 6, '#8E5BB8'); E(d, 33, 16, 9, 6, '#8E5BB8'); E(d, 7, 3, 28, 28, '#A56FD0'); E(d, 11, 5, 11, 7, '#C39AE3'); E(d, 13, 13, 7, 8, '#FFFFFF'); E(d, 23, 13, 7, 8, '#FFFFFF'); R(d, 16, 16, 3, 4, '#2B2430'); R(d, 24, 16, 3, 4, '#2B2430'); R(d, 19, 23, 5, 3, '#5B2E7A'); R(d, 11, 1, 20, 3, '#FFFBF0'); E(d, 12, 0, 18, 5, '#FFFBF0'); R(d, 36, 6, 2, 12, '#8C93A8'); R(d, 34, 3, 6, 4, '#C9CFDD'); R(d, 2, 8, 2, 12, '#8C93A8'); E(d, 0, 5, 6, 5, '#C9CFDD'); return crop(outline(im))

# ---------- 황금닭과 아이콘 ----------
def hen(f):
    im, d = new(30, 28); E(d, 4, 9, 19, 14, '#E0A21B'); E(d, 5, 8, 17, 13, '#FFD34E'); d.polygon([(1, 5), (8, 10), (4, 15)], fill=C('#F2B92E')); E(d, 8, 12, 9, 6, '#F2B92E'); E(d, 16, 2, 11, 11, '#FFD34E'); E(d, 18, 0, 4, 4, '#D8372A'); E(d, 21, 0, 4, 4, '#D8372A'); R(d, 22, 6, 2, 3, '#3A2216'); P(d, [(22, 6)], '#FFFFFF'); R(d, 26, 7, 3, 3, '#F0803A'); R(d, 24, 11, 2, 3, '#D8372A'); R(d, 9, 10, 3, 2, '#FFF6D0')
    a = (9, 16) if f else (12, 14); [R(d, x, 22, 2, 4, '#E07F16') for x in a]; R(d, a[0]-2*f, 25, 4, 1, '#E07F16'); R(d, a[1]+f, 25, 4, 1, '#E07F16'); return outline(im)
def goldpiece():
    im, d = new(18, 18); d.line([12, 12, 15, 15], fill=C('#FFFBF0'), width=3); E(d, 14, 12, 3, 3, '#FFFBF0'); E(d, 12, 14, 3, 3, '#FFFBF0'); E(d, 1, 1, 13, 13, '#F2B92E'); E(d, 2, 1, 11, 10, '#FFE27A'); E(d, 3, 2, 5, 4, '#FFFBE0'); P(d, [(6, 9), (9, 10), (10, 6), (4, 8)], '#D99A1C'); return outline(im)
def burntpiece():
    im, d = new(18, 18); d.line([12, 12, 15, 15], fill=C('#C9BFAE'), width=3); E(d, 14, 12, 3, 3, '#C9BFAE'); E(d, 12, 14, 3, 3, '#C9BFAE'); E(d, 1, 1, 13, 13, '#2B2320'); E(d, 2, 1, 11, 10, '#453A36'); E(d, 3, 2, 5, 4, '#6A5C55'); P(d, [(6, 9), (9, 10), (10, 6), (4, 8)], '#E8502F'); return outline(im)
def trophy():
    im, d = new(18, 18); d.ellipse([0, 2, 6, 9], outline=C('#E0A21B')); d.ellipse([11, 2, 17, 9], outline=C('#E0A21B')); R(d, 4, 0, 10, 8, '#FFD34E'); E(d, 4, 3, 10, 9, '#FFD34E'); R(d, 5, 1, 2, 6, '#FFF6D0'); R(d, 8, 11, 2, 3, '#E0A21B'); R(d, 5, 14, 8, 3, '#7A4422'); return outline(im)
def scroll():
    im, d = new(16, 18); R(d, 2, 2, 12, 14, '#FFF4DC'); R(d, 0, 0, 16, 3, '#E0B36A'); R(d, 0, 15, 16, 3, '#E0B36A'); R(d, 5, 5, 6, 1, '#A8652B'); R(d, 4, 8, 8, 1, '#A8652B'); E(d, 6, 10, 5, 4, '#D8372A'); return outline(im)
def fist():
    im, d = new(16, 16); E(d, 2, 3, 12, 11, '#F7CFA8'); [R(d, x, 2, 2, 6, '#F7CFA8') for x in (3, 6, 9, 12)]; [R(d, x, 3, 1, 5, '#C98A5E') for x in (5, 8, 11)]; R(d, 3, 9, 7, 3, '#EDB98C'); R(d, 5, 13, 7, 3, '#D8372A'); return outline(im)
def smile():
    im, d = new(16, 16); E(d, 0, 0, 16, 16, '#FFD34E'); R(d, 4, 5, 2, 4, '#3A2216'); R(d, 10, 5, 2, 4, '#3A2216'); d.arc([4, 6, 11, 13], 10, 170, fill=C('#8F2A1E'), width=2); return outline(im)
def swords():
    im, d = new(18, 18); d.line([2, 2, 13, 13], fill=C('#C9CFDD'), width=3); d.line([15, 2, 4, 13], fill=C('#C9CFDD'), width=3); R(d, 11, 11, 6, 2, '#F2B92E'); R(d, 1, 11, 6, 2, '#F2B92E'); d.line([13, 13, 16, 16], fill=C('#7A4422'), width=2); d.line([4, 13, 1, 16], fill=C('#7A4422'), width=2); return outline(im)

GUEST = dict(farmer=farmer, student=student, hiker=hiker, ibis=ibis, surfer=surfer, auntie=auntie, cheerer=cheerer, seal=seal, coder=coder, courier=courier, streamer=streamer, actor=actor,
             chef=chef, artist=artist, wrestler=wrestler, cat=cat, driver=driver, singer=singer, investor=investor, squirrel=squirrel, astronaut=astronaut, potato=potato, robot=robot, alien=alien)
RIVAL = dict(duck=duck, gull=gull, pigeon=pigeon, fox=fox, eagle=eagle, octopus=octopus)
def sprites():
    out = {f'g_{k}': f() for k, f in GUEST.items()} | {f'v_{k}': f() for k, f in RIVAL.items()}
    return out | {'hen_0': hen(0), 'hen_1': hen(1), 'gold': goldpiece(), 'burnt': burntpiece(), 'trophy': trophy(), 'scroll': scroll(), 'fist': fist(), 'smile': smile(), 'swords': swords()}
