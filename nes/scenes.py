"""Arrival pictures: Albarracin, the sea, Montserrat -> scene_N.bin (4K BG tiles + 1K nametable + 16 palette)"""
import math, random
from PIL import Image, ImageDraw
exec(open('/tmp/snake/assets.py').read().split("def tile")[0])
FONT = F
NESRGB = {0x00:(84,84,84),0x01:(0,30,116),0x02:(8,16,144),0x03:(48,0,136),0x06:(84,4,0),0x07:(60,24,0),0x0A:(0,64,0),0x0F:(0,0,0),
 0x10:(152,150,152),0x11:(8,76,196),0x12:(48,50,236),0x16:(152,34,32),0x17:(120,60,0),0x1A:(8,124,0),0x19:(40,114,0),
 0x20:(236,238,236),0x21:(76,154,236),0x26:(236,106,100),0x27:(212,136,32),0x28:(160,170,0),0x29:(116,196,0),0x2A:(76,208,32),
 0x30:(236,238,236),0x31:(168,204,236),0x36:(236,180,176),0x37:(228,196,144),0x38:(204,210,120),0x3D:(160,162,160),0x2D:(60,60,60),0x1C:(0,102,120),0x2C:(56,180,204)}
def d2(a, b):
    A = NESRGB[a]; B = NESRGB[b]; return sum((x - y) ** 2 for x, y in zip(A, B))
H = 184        # art height (rows 0-22)
def build(name, pals, draw, lines, out):
    im = Image.new('L', (256, 240), pals[0][0])
    dr = ImageDraw.Draw(im)
    random.seed(name)
    draw(dr, im)
    # bottom text band black
    dr.rectangle([0, H, 255, 239], fill=0x0F)
    px = im.load()
    # choose palette per 16x16 block
    attr = [[0] * 16 for _ in range(15)]
    for by in range(15):
        for bx in range(16):
            best = None
            for pi, p in enumerate(pals):
                err = 0
                for y in range(by * 16, by * 16 + 16):
                    for x in range(bx * 16, bx * 16 + 16):
                        c = px[x, y]
                        err += min(d2(c, q) for q in p)
                if best is None or err < best[0]: best = (err, pi)
            if by * 16 >= H: best = (0, 3)
            attr[by][bx] = best[1]
    idx = [[0] * 256 for _ in range(240)]
    for y in range(240):
        for x in range(256):
            p = pals[attr[y // 16][x // 16]]
            c = px[x, y]
            idx[y][x] = min(range(4), key=lambda k: d2(c, p[k]))
    # font
    def glyph(g):
        rows = [[1] * 8]
        for r in g: rows.append([1] + [3 if c == '1' else 1 for c in r] + [1, 1])
        return tuple(tuple(r[:8]) for r in rows[:8])
    fixed = {0x02: tuple(tuple([1] * 8) for _ in range(8))}
    for ch, g in FONT.items():
        i = (0x10 + int(ch)) if ch.isdigit() else (0x20 + ord(ch) - 65)
        fixed[i] = glyph(g)
    free = [i for i in range(256) if i not in fixed]
    # art tiles, then shrink by merging nearest tiles until they fit
    art = {}
    pos = {}
    for ty in range(23):
        for tx in range(32):
            t = tuple(tuple(idx[ty * 8 + yy][tx * 8:tx * 8 + 8]) for yy in range(8))
            art.setdefault(t, []).append((ty, tx))
    tiles = list(art.keys())
    def dist(a, b): return sum(1 for r1, r2 in zip(a, b) for u, v in zip(r1, r2) if u != v)
    limit = len(free)
    while len(tiles) > limit:
        # merge the least used tile into its nearest neighbour
        tiles.sort(key=lambda t: len(art[t]))
        t = tiles.pop(0)
        nb = min(tiles, key=lambda u: dist(t, u))
        art[nb] += art.pop(t)
    print(name, "art tiles", len(art), "of", limit)
    nt = [[0x02] * 32 for _ in range(30)]
    tilemap = dict(fixed)
    inv = {}
    for t, places in art.items():
        i = free.pop(0); tilemap[i] = t
        for (ty, tx) in places: nt[ty][tx] = i
    for (row, text) in lines:
        x0 = (32 - len(text)) // 2
        for k, ch in enumerate(text):
            if ch == ' ': continue
            nt[row][x0 + k] = (0x10 + int(ch)) if ch.isdigit() else (0x20 + ord(ch) - 65)
    def enc(t):
        p0 = bytes(sum(((v & 1) << (7 - x)) for x, v in enumerate(row)) for row in t)
        p1 = bytes(sum((((v >> 1) & 1) << (7 - x)) for x, v in enumerate(row)) for row in t)
        return p0 + p1
    chr_ = b''.join(enc(tilemap.get(i, tuple(tuple([0] * 8) for _ in range(8)))) for i in range(256))
    at = []
    for ay in range(8):
        for ax in range(8):
            v = 0
            for q, (dx, dy) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
                by = ay * 2 + dy; bx = ax * 2 + dx
                v |= (attr[by][bx] if by < 15 else 3) << (q * 2)
            at.append(v)
    ntb = bytes(nt[y][x] for y in range(30) for x in range(32)) + bytes(at)
    palb = bytes(c for p in pals for c in p)
    open(out, 'wb').write(chr_ + ntb + palb)
    # preview of what the NES will show
    pv = Image.new('RGB', (256, 240))
    for y in range(240):
        for x in range(256):
            ty, tx = y // 8, x // 8
            t = tilemap[nt[ty][tx]]
            p = pals[attr[y // 16][x // 16]]
            pv.putpixel((x, y), NESRGB[p[t[y % 8][x % 8]]])
    pv.resize((512, 480), 0).save(out.replace('.bin', '.png'))

# ---------------------------------------------------------------- Albarracin
def alb(dr, im):
    for x in range(256):
        y = 74 + 10 * math.sin(x / 23) + 6 * math.sin(x / 9)
        dr.line([x, y, x, H], fill=0x0A)
    pts = [(0, 96), (40, 82), (80, 60), (120, 42), (150, 32), (190, 48), (230, 66), (255, 74)]
    dr.polygon(pts + [(255, 150), (0, 150)], fill=0x27)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        dr.line([x0, y0 - 2, x1, y1 - 2], fill=0x37, width=5)
    for (x, y) in pts[1:-1]:
        dr.rectangle([x - 6, y - 16, x + 6, y], fill=0x37)
        dr.rectangle([x - 6, y - 16, x - 3, y - 13], fill=0x21)
        dr.rectangle([x + 3, y - 16, x + 6, y - 13], fill=0x21)
    rows = [(70, 18), (88, 24), (106, 30), (124, 36)]
    for (y, n) in rows:
        x = 10
        while x < 240:
            w = random.choice([12, 14, 16]); h = random.choice([12, 14])
            if random.random() < 0.85 and abs(x - 128) < 30 + (y - 60) * 2:
                dr.rectangle([x, y, x + w, y + h], fill=0x37)
                dr.rectangle([x - 1, y - 3, x + w + 1, y], fill=0x16)
                dr.rectangle([x + 4, y + 5, x + 6, y + 8], fill=0x16)
            x += w + random.randint(1, 4)
    dr.rectangle([122, 52, 134, 92], fill=0x37)
    dr.polygon([(120, 52), (128, 38), (136, 52)], fill=0x16)
    dr.rectangle([126, 58, 130, 64], fill=0x16)
    dr.rectangle([0, 150, 255, H], fill=0x06)
    for (cx, cy, rx, ry) in ((40, 160, 44, 26), (132, 170, 36, 18), (214, 156, 42, 30)):
        dr.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=0x16)
        dr.ellipse([cx - rx + 10, cy - ry + 4, cx + rx - 16, cy - 2], fill=0x26)
    dr.rectangle([212, 118, 216, 126], fill=0x28)
    dr.rectangle([212, 113, 216, 117], fill=0x26)
alb_pals = [[0x21, 0x37, 0x27, 0x16], [0x21, 0x16, 0x06, 0x26], [0x21, 0x0A, 0x27, 0x37], [0x21, 0x0F, 0x28, 0x30]]

# ---------------------------------------------------------------- the sea
def sea(dr, im):
    dr.ellipse([180, 18, 220, 58], fill=0x38)
    dr.ellipse([188, 26, 212, 50], fill=0x28)
    # headland on the left
    dr.polygon([(0, 70), (30, 56), (70, 66), (96, 86), (0, 92)], fill=0x17)
    dr.polygon([(0, 74), (28, 62), (60, 70), (78, 86), (0, 88)], fill=0x27)
    # sea bands
    dr.rectangle([0, 86, 255, 140], fill=0x11)
    for y in range(90, 140, 9):
        for x in range(random.randint(0, 20), 256, 34):
            dr.line([x, y, x + 12, y], fill=0x30)
    dr.rectangle([0, 112, 255, 140], fill=0x11)
    for y in range(116, 140, 7):
        for x in range(random.randint(0, 20), 256, 26):
            dr.line([x, y, x + 10, y], fill=0x30)
    # surf line and sand
    dr.polygon([(0, 140), (255, 132), (255, H), (0, H)], fill=0x37)
    for x in range(0, 256, 3):
        dr.point((x, 139 - x // 32), fill=0x30)
    # umbrella and towel
    dr.line([70, 132, 74, 166], fill=0x17, width=2)
    dr.pieslice([46, 118, 98, 150], 180, 360, fill=0x16)
    dr.rectangle([82, 164, 110, 172], fill=0x16)
    # a yellow van parked on the sand
    dr.rectangle([150, 146, 206, 170], fill=0x28)
    dr.rectangle([186, 150, 202, 158], fill=0x11)
    dr.ellipse([156, 166, 168, 178], fill=0x0F)
    dr.ellipse([190, 166, 202, 178], fill=0x0F)
sea_pals = [[0x31, 0x11, 0x01, 0x30], [0x31, 0x37, 0x27, 0x17], [0x31, 0x28, 0x38, 0x16], [0x31, 0x0F, 0x28, 0x30]]

# ---------------------------------------------------------------- Montserrat
def mont(dr, im):
    # rounded rock fingers of different heights, sky showing between them
    x = 4
    while x < 256:
        w = random.randint(14, 24)
        top = random.randint(28, 90) if abs(x - 128) < 90 else random.randint(60, 110)
        dr.rectangle([x, top + w // 2, x + w, H], fill=0x36)
        dr.ellipse([x, top, x + w, top + w], fill=0x36)
        dr.line([x + 1, top + w // 2, x + 1, H], fill=0x26, width=3)          # shaded side
        dr.line([x + w, top + w // 2 + 6, x + w, H], fill=0x06, width=1)      # crevice
        x += w + random.choice([0, 0, 2, 4])
    for x in range(0, 256, 9):
        y = 136 + random.randint(-4, 4)
        dr.ellipse([x - 7, y - 6, x + 7, y + 8], fill=0x0A)
    dr.rectangle([0, 144, 255, H], fill=0x0A)
    dr.rectangle([70, 120, 186, 162], fill=0x30)
    dr.rectangle([70, 114, 120, 120], fill=0x10)
    for xx in range(76, 184, 10):
        dr.rectangle([xx, 128, xx + 4, 136], fill=0x00)
        dr.rectangle([xx, 144, xx + 4, 152], fill=0x00)
    dr.rectangle([150, 98, 164, 120], fill=0x30)
    dr.polygon([(148, 98), (157, 88), (166, 98)], fill=0x10)
mont_pals = [[0x21, 0x36, 0x26, 0x06], [0x21, 0x30, 0x10, 0x00], [0x21, 0x0A, 0x36, 0x26], [0x21, 0x0F, 0x28, 0x30]]

build("alb", alb_pals, alb, [(24, "WELCOME TO ALBARRACIN"), (26, "GO CLIMB NOW"), (28, "PLUS 500")], "/tmp/van/scene_0.bin")
build("sea", sea_pals, sea, [(24, "THE SEA"), (26, "BEACH DAY  NO WETSUIT"), (28, "PLUS 500")], "/tmp/van/scene_1.bin")
build("mont", mont_pals, mont, [(24, "MONTSERRAT"), (26, "MAD ROCKS  GO CLIMB"), (28, "PLUS 500")], "/tmp/van/scene_2.bin")
