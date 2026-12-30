"""Road stage (behind-the-van pseudo 3D) graphics and tables -> road.chr, road.nam (2 nametables), road_tables.inc"""
import math, random
exec(open('/tmp/snake/assets.py').read().split("def tile")[0])
FONT = F
random.seed(5)
def blank(w, h, v=0): return [[v] * w for _ in range(h)]
def key(t): return tuple(tuple(r) for r in t)

HOR = 112            # horizon y (row 14)
N = 128              # road lines
# ---- geometry per road line i (0 = horizon)
hw = [8 + i * 0.98 for i in range(N)]                 # half width of road incl. kerb
kw = [max(1.0, h * 0.11) for h in hw]
band = [int(420 / (i + 6)) % 2 for i in range(N)]     # kerb stripe phase by depth

# ---- 512 x 240 picture, colour indices per pixel, palette per 16x16 block
W = 512
pix = [[0] * W for _ in range(240)]
pal = [[0] * 32 for _ in range(15)]                   # attribute block grid (32 x 15 over 512 x 240)
# HUD rows 0-3: palette 3, black
for y in range(32):
    for x in range(W): pix[y][x] = 1
for by in range(2):
    for bx in range(32): pal[by][bx] = 3
# sky rows 4-13 (y 32..111): palette 1: 1 sky, 2 mountain, 3 snow
def ridge(x):
    return 92 - 26 * abs(math.sin(x / 41.0)) - 14 * abs(math.sin(x / 17.0 + 1)) - 6 * math.sin(x / 7.0)
for y in range(32, HOR):
    for x in range(W):
        r = ridge(x)
        c = 1
        if y > r: c = 2
        if r < y < r + 6 and r < 70: c = 3
        if y > 102: c = 2                 # dark foothills band
        pix[y][x] = c
for by in range(2, 7):
    for bx in range(32): pal[by][bx] = 1
# road: palette 0: 0 grass, 1 road, 2 kerb A, 3 kerb B
for i in range(N):
    y = HOR + i
    for x in range(W):
        dx = abs(x - 256)
        if dx < hw[i] - kw[i]:
            c = 1
            # white centre dashes on phase-A bands (show as kerb colour 3 only in phase A areas)
        elif dx < hw[i]:
            c = 2 if band[i] == 0 else 3
        else:
            c = 0
        pix[y][x] = c
for by in range(7, 15):
    for bx in range(32): pal[by][bx] = 0

# ---- font tiles (white on black, palette 3)
tiles = {}
order = []
def add(t):
    k = key(t)
    if k not in tiles:
        tiles[k] = len(order); order.append(k)
    return tiles[k]
def glyph(g):
    rows = [[1] * 8]
    for r in g: rows.append([1] + [3 if c == '1' else 1 for c in r] + [1, 1])
    return [r[:8] for r in rows[:8]]
bgtiles = [None] * 256
fixed = {0x02: blank(8, 8, 1)}
for ch, g in FONT.items():
    i = (0x10 + int(ch)) if ch.isdigit() else (0x20 + ord(ch) - 65)
    fixed[i] = glyph(g)
used = set(fixed)
free = [i for i in range(256) if i not in used]
tilemap = {}
for i, t in fixed.items(): tilemap[key(t)] = i
nt = [[0] * 64 for _ in range(30)]
for ty in range(30):
    for tx in range(64):
        t = [pix[ty * 8 + yy][tx * 8:tx * 8 + 8] for yy in range(8)]
        k = key(t)
        if ty < 4:
            nt[ty][tx] = 0x02; continue
        if k not in tilemap:
            tilemap[k] = free.pop(0)
        nt[ty][tx] = tilemap[k]
print("road bg tiles used", 256 - len(free))
chr_bg = [blank(8, 8)] * 256
for k, i in tilemap.items(): chr_bg[i] = [list(r) for r in k]

# ---- sprites: van rear 32x24, and obstacles at 3 sizes
def img_from(rows):
    return [[0 if c == '.' else int(c) for c in r] for r in rows]
van = img_from([
"................................",
"......111111111111111111........",
".....11111111111111111111.......",
"....1122222222222222222211......",
"....1122222222222222222211......",
"....1122222222222222222211......",
"....1122222222222222222211......",
"....1111111111111111111111......",
"...111111111111111111111111.....",
"...111111111111111111111111.....",
"...1222111111111111111112221....",
"...1222111111111111111112221....",
"...111111111333333111111111.....",
"...111111111311113111111111.....",
"...111111111333333111111111.....",
"...111111111111111111111111.....",
"...333333333333333333333333.....",
"...3333....................3333.",
"...3333....................3333.",
"...3333....................3333.",
"................................",
"................................",
"................................",
"................................"])
van = [r[:32] for r in van]
# shift van right so it is centred (it was drawn 4px left)
van = [[0, 0] + r[:30] for r in van]
def shape(kind, S):
    m = blank(S, S)
    for y in range(S):
        for x in range(S):
            u = (x + 0.5) / S; v = (y + 0.5) / S
            if kind == 'sheep':
                if (u - 0.5) ** 2 / 0.16 + (v - 0.45) ** 2 / 0.09 < 1: m[y][x] = 1
                if (u - 0.5) ** 2 / 0.02 + (v - 0.42) ** 2 / 0.025 < 1: m[y][x] = 2   # black face
                if v > 0.7 and (abs(u - 0.3) < 0.06 or abs(u - 0.7) < 0.06): m[y][x] = 2
            elif kind == 'car':
                if 0.12 < u < 0.88 and 0.25 < v < 0.85: m[y][x] = 1
                if 0.22 < u < 0.78 and 0.3 < v < 0.5: m[y][x] = 2      # rear window
                if 0.15 < u < 0.3 and 0.6 < v < 0.72: m[y][x] = 3      # lights
                if 0.7 < u < 0.85 and 0.6 < v < 0.72: m[y][x] = 3
                if v >= 0.85 and v < 0.95 and (0.12 < u < 0.3 or 0.7 < u < 0.88): m[y][x] = 2
            elif kind == 'oil':
                if (u - 0.5) ** 2 / 0.2 + (v - 0.75) ** 2 / 0.02 < 1: m[y][x] = 3
                if (u - 0.42) ** 2 / 0.02 + (v - 0.72) ** 2 / 0.003 < 1: m[y][x] = 2
            elif kind == 'cone':
                if v > 0.25 and abs(u - 0.5) < (v - 0.15) * 0.45: m[y][x] = 1
                if 0.5 < v < 0.62 and abs(u - 0.5) < (v - 0.15) * 0.45: m[y][x] = 2
                if v > 0.88 and abs(u - 0.5) < 0.42: m[y][x] = 1
            elif kind == 'coffee':
                if 0.28 < u < 0.72 and 0.3 < v < 0.9: m[y][x] = 2
                if 0.28 < u < 0.72 and 0.3 < v < 0.4: m[y][x] = 1
                if 0.3 < v < 0.38 and 0.2 < u < 0.8: m[y][x] = 1
                if 0.5 < v < 0.7 and 0.33 < u < 0.67: m[y][x] = 3
    return m
spr = []
def put(m):                      # m is (8h x 8w) -> tiles row by row
    H = len(m); Wd = len(m[0]); base = len(spr)
    for ty in range(H // 8):
        for tx in range(Wd // 8):
            spr.append([r[tx * 8:tx * 8 + 8] for r in m[ty * 8:ty * 8 + 8]])
    return base
VAN = put([r for r in van])      # 32x24 -> 4 x 3 tiles
dot = blank(8, 8); dot[7][0] = 1
DOT = len(spr); spr.append(dot)
KINDS = ['sheep', 'car', 'oil', 'cone', 'coffee']
kbase = {}
for k in KINDS:
    kbase[k] = (put(shape(k, 8)), put(shape(k, 16)), put(shape(k, 24)))
print("sprite tiles", len(spr))
def enc(t):
    p0 = bytes(sum(((v & 1) << (7 - x)) for x, v in enumerate(row)) for row in t)
    p1 = bytes(sum((((v >> 1) & 1) << (7 - x)) for x, v in enumerate(row)) for row in t)
    return p0 + p1
spr_all = spr + [blank(8, 8)] * (256 - len(spr))
open('/tmp/van/road.chr', 'wb').write(b''.join(enc(t) for t in chr_bg) + b''.join(enc(t) for t in spr_all))
# nametables with attributes
def attr_bytes(nti):
    out = []
    for ay in range(8):
        for ax in range(8):
            v = 0
            for q, (dx, dy) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
                by = ay * 2 + dy; bx = nti * 16 + ax * 2 + dx
                p = pal[by][bx] if by < 15 else 0
                v |= p << (q * 2)
            out.append(v)
    return bytes(out)
data = b''
for nti in range(2):
    data += bytes(nt[ty][nti * 32 + tx] for ty in range(30) for tx in range(32)) + attr_bytes(nti)
open('/tmp/van/road.nam', 'wb').write(data)

# ---- tables
L = []
CK = 9            # px per curve level at the horizon
LV = 7            # levels -7..7
for lv in range(-LV, LV + 1):
    vals = [max(0, min(255, round(128 - lv * CK * ((N - 1 - i) / (N - 1)) ** 2))) for i in range(N)]
    L.append(f"rc_{lv + LV}: .byte " + ",".join(map(str, vals)))
L.append("rc_lo: .byte " + ",".join(f"<rc_{k}" for k in range(2 * LV + 1)))
L.append("rc_hi: .byte " + ",".join(f">rc_{k}" for k in range(2 * LV + 1)))
L.append("r_hw: .byte " + ",".join(str(round(h)) for h in hw))
L.append("r_lane: .byte " + ",".join(str(round(h * 0.55)) for h in hw))
L.append("r_cf: .byte " + ",".join(str(round(CK * ((N - 1 - i) / (N - 1)) ** 2 * 16)) for i in range(N)))   # x16 for sub levels
L.append(f"VAN_T = {VAN}\nDOT_T = {DOT}")
for k in KINDS:
    L.append(f"k_{k} = 0")
L.append("obj_t0: .byte " + ",".join(str(kbase[k][0]) for k in KINDS))
L.append("obj_t1: .byte " + ",".join(str(kbase[k][1]) for k in KINDS))
L.append("obj_t2: .byte " + ",".join(str(kbase[k][2]) for k in KINDS))
open('/tmp/van/road_tables.inc', 'w').write("\n".join(L) + "\n")
# preview
from PIL import Image
P = {0: (60, 180, 60), 1: (110, 110, 110), 2: (220, 40, 40), 3: (240, 240, 240)}
S1 = {1: (120, 180, 250), 2: (90, 90, 130), 3: (250, 250, 250), 0: (60, 180, 60)}
im = Image.new('RGB', (W, 240))
for y in range(240):
    for x in range(W):
        c = pix[y][x]
        im.putpixel((x, y), (S1 if 32 <= y < HOR else P)[c] if y >= 32 else (0, 0, 0))
im.save('/tmp/van/road_preview.png')
