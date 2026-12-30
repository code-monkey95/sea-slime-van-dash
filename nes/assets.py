"""Sea Slime Van Dash - assets: CHR, title screen, tables."""
import math, random
exec(open('/tmp/snake/assets.py').read().split("def tile")[0])
FONT = F
random.seed(11)

def blank(w, h, v=0): return [[v] * w for _ in range(h)]
def key(t): return tuple(tuple(r) for r in t)

# ---------------- background tiles
bg = [key(blank(8, 8))] * 256
bg = list(bg)
bg[0x02] = key(blank(8, 8, 1))                      # solid black (HUD space)
def glyph(g):   # white letter on black
    rows = [[1] * 8]
    for r in g:
        rows.append([1] + [3 if c == '1' else 1 for c in r] + [1, 1])
    return [r[:8] for r in rows[:8]]
for ch, g in FONT.items():
    i = (0x10 + int(ch)) if ch.isdigit() else (0x20 + ord(ch) - 65)
    bg[i] = key(glyph(g))
star = ["00100", "00100", "11111", "01110", "01010", "10001", "00000"]
bg[0x3A] = key(glyph(star))
vanic = ["00000", "11110", "11111", "11111", "01010", "00000", "00000"]
bg[0x3B] = key(glyph(vanic))
bg[0x3C] = key(blank(8, 8, 3))                      # solid white (title blocks)
ln = blank(8, 8, 1)
for x in range(8): ln[3][x] = ln[4][x] = 3
bg[0x3D] = key(ln)                                   # bar line

def put16(base, img):
    bg[base] = key([r[0:8] for r in img[0:8]]); bg[base + 1] = key([r[8:16] for r in img[0:8]])
    bg[base + 2] = key([r[0:8] for r in img[8:16]]); bg[base + 3] = key([r[8:16] for r in img[8:16]])

# metatile images (16x16, colour indices 0-3)
grass = blank(16, 16, 0)
for _ in range(10):
    x, y = random.randrange(16), random.randrange(15)
    grass[y][x] = 3; grass[y + 1][x] = 3
road = blank(16, 16, 1)
for _ in range(8): road[random.randrange(16)][random.randrange(16)] = 2
def roof(fill, ridge):
    m = blank(16, 16, fill)
    for y in range(16):
        for x in range(16):
            if y % 4 == 3: m[y][x] = ridge
            elif (x + (4 if (y // 4) % 2 else 0)) % 8 == 7: m[y][x] = ridge
    return m
tree = blank(16, 16, 0)
for y in range(16):
    for x in range(16):
        d = math.hypot(x - 7.5, y - 7.5)
        if d < 7.2: tree[y][x] = 3
        if 2.5 < d < 4.5 and (x + y) % 5 == 0 and x < 8 and y < 8: tree[y][x] = 0
water = blank(16, 16, 1)
for y in (3, 9, 14):
    for x in range(16):
        if (x + y) % 6 in (0, 1): water[y][x] = 2
        if (x + y) % 6 == 2: water[y][x] = 3
rock = blank(16, 16, 0)
for y in range(16):
    for x in range(16):
        d = math.hypot((x - 7.5) * 0.9, (y - 8.5) * 1.1)
        if d < 7.6: rock[y][x] = 1
        if d < 7.6 and (x - y) % 7 == 0: rock[y][x] = 3
        if d < 5 and x < 7 and y < 7: rock[y][x] = 2
pad = blank(16, 16, 1)
for y in range(16):
    for x in range(16):
        if ((x // 4) + (y // 4)) % 2 == 0: pad[y][x] = 2
        if x in (0, 15) or y in (0, 15): pad[y][x] = 3
lamp = blank(16, 16, 1)                              # lamppost on the road (the classic Sea Slime obstacle)
for y in range(3, 15): lamp[y][7] = 2; lamp[y][8] = 2
for x in range(4, 12): lamp[2][x] = 2; lamp[3][x] = 3
for x in range(5, 11): lamp[14][x] = 3; lamp[15][x] = 3
lamp[4][4] = lamp[4][11] = 3
MT = {}
for name, base, img in (("grass", 0x40, grass), ("road", 0x44, road), ("build", 0x48, roof(1, 2)),
                        ("tree", 0x4C, tree), ("water", 0x50, water), ("rock", 0x54, rock),
                        ("pad", 0x58, pad), ("lamp", 0x5C, lamp), ("build2", 0x60, roof(2, 1))):
    put16(base, img); MT[name] = base

# job pictures for the pads (palette 3: 1 black, 2 yellow, 3 white), 12x12 art inside a yellow frame
ICONS = {
"crag": [   # mountain with a rope
"............",
".....3......",
"....333.....",
"....3332....",
"...33332....",
"...3332.3...",
"..33332333..",
"..3332.333..",
".3332..3333.",
".332...33333",
"3332..333333",
"333333333333"],
"tent": [
"............",
"............",
".....22.....",
"....2222....",
"....2222....",
"...22.122...",
"...2.112.2..",
"..22.1122.2.",
"..2.111122..",
".22.111122..",
".2..111122..",
"333333333333"],
"bike": [
"............",
"............",
"......33....",
".......2....",
"..2222222...",
"...2...2....",
".333..3333..",
"3..32.2..3..",
"3..3...3..3.",
"3..3...3..3.",
".33.....33..",
"............"],
"skate": [  # roller blade
"............",
"...3333.....",
"...3..3.....",
"...3..3.....",
"...3..3.....",
"...3..333...",
"...3....33..",
"...33333333.",
"...22222222.",
"...3.3..3.3.",
"..333333333.",
"...3.3..3.3."],
"spanner": [
"............",
".......333..",
"......3..3..",
"......3.....",
".....333....",
"....333.....",
"...333......",
"..333.......",
".333........",
".33.........",
"............",
"............"],
"talk": [   # speech bubble
"............",
".3333333333.",
"333333333333",
"331331331333",
"333333333333",
"333333333333",
".3333333333.",
"...333......",
"..33........",
".3..........",
"............",
"............"],
"chips": [
"............",
"..2.2.2.2...",
"..2.2.2.2...",
"..222222....",
".2.2.2.22...",
".33333333...",
".33333333...",
"..333333....",
"..333333....",
"...3333.....",
"...3333.....",
"............"],
"pip": [    # Pip: bleached blonde hair
"....2222....",
"...222222...",
"...233332...",
"...231132...",
"...233332...",
"....3333....",
"..33333333..",
"..3.3333.3..",
"....3333....",
"....3..3....",
"....3..3....",
"...33..33..."],
"board": [  # snowy peak and snowboard
".....33.....",
"....3333....",
"...333333...",
"..33333333..",
".3333333333.",
"............",
"............",
".2222222222.",
"222222222222",
".2222222222.",
"..1......1..",
"............"],
}
for i, name in enumerate(["crag", "tent", "bike", "skate", "spanner", "talk", "chips", "pip", "board"]):
    m = blank(16, 16, 1)
    for k in range(16):
        m[0][k] = m[15][k] = m[k][0] = m[k][15] = 2
    for y, row in enumerate(ICONS[name]):
        for x, c in enumerate(row):
            if c != '.': m[y + 2][x + 2] = int(c)
    put16(0x64 + i * 4, m)
# type order: 0 grass,1 road,2 build,3 tree,4 water,5 rock,6 pad,7 lamp,8 build2
TYPES = ["grass", "road", "build", "tree", "water", "rock", "pad", "lamp", "build2"]
PAL = {"grass": 0, "road": 0, "build": 1, "tree": 0, "water": 2, "rock": 0, "pad": 3, "lamp": 0, "build2": 1}
SOLID = {"build", "tree", "water", "rock", "build2"}

# ---------------- sprites: vans drawn from a shape, rotated
def vehicle(angle_deg, cop):
    a = math.radians(angle_deg)
    img = blank(16, 16)
    body = blank(16, 16)
    for py in range(16):
        for px in range(16):
            best = 0
            for sx in (0.25, 0.75):
                for sy in (0.25, 0.75):
                    x, y = px + sx - 8, py + sy - 8
                    f = x * math.sin(a) - y * math.cos(a)     # forwards
                    s = x * math.cos(a) + y * math.sin(a)     # sideways
                    v = 0
                    if abs(s) <= 4.2 and abs(f) <= 7.0: v = 1
                    if v and 3.0 <= f <= 5.6 and abs(s) <= 3.3: v = 2
                    if v and -6.3 <= f <= -5.0 and abs(s) <= 3.0: v = 2
                    if cop and v and -0.8 <= f <= 0.8 and abs(s) <= 3.4: v = 3
                    if 4.2 < abs(s) <= 5.4 and (abs(f - 4.2) <= 1.5 or abs(f + 4.2) <= 1.5): v = 3
                    if v: best = v
            img[py][px] = best
    return img
def split4(img):
    return [key([r[0:8] for r in img[0:8]]), key([r[8:16] for r in img[0:8]]),
            key([r[0:8] for r in img[8:16]]), key([r[8:16] for r in img[8:16]])]
spr = []
for cop in (False, True):
    for ang in (0, 45, 90):
        spr += split4(vehicle(ang, cop))             # van 0-11, cop 12-23
burst = blank(8, 8)
for y in range(8):
    for x in range(8):
        if (x == y or x == 7 - y or x == 3 or y == 3) and math.hypot(x - 3.5, y - 3.5) < 4: burst[y][x] = 3
spr.append(key(burst))                               # 24
# sheep 16x16 (side view, facing right): 1 = white wool, 2 = black head/legs, 3 = grey shading
sheep_rows = [
"................",
"................",
"................",
"....111111......",
"..1111111111.22.",
".111111111111222",
".1111111111132222",
".11111111111322.",
".31111111111.2..",
"..3333333333....",
"...2.2...2.2....",
"...2.2...2.2....",
"...2.2...2.2....",
"................",
"................",
"................"]
sh = [[int(c) if c != '.' else 0 for c in r[:16].ljust(16, '.')] for r in sheep_rows]
spr += split4(sh)                                    # 25-28
bag = ["..3333..", ".3.33.3.", "..3113..", ".311113.", "31133113", "31311313", "31133113", ".311113."]
spr.append(key([[int(c) if c != '.' else 0 for c in r] for r in bag]))  # 29
flag = ["3111....", "31111...", "311111..", "31111...", "3111....", "3.......", "3.......", "33......"]
spr.append(key([[int(c) if c != '.' else 0 for c in r] for r in flag]))  # 30

def enc(t):
    p0 = bytes(sum(((v & 1) << (7 - x)) for x, v in enumerate(row)) for row in t)
    p1 = bytes(sum((((v >> 1) & 1) << (7 - x)) for x, v in enumerate(row)) for row in t)
    return p0 + p1
open('game.chr', 'wb').write(b''.join(enc(t) for t in bg) + b''.join(enc(t) for t in spr).ljust(4096, b'\0'))

# ---------------- maps (3 x 3 screens, 16 x 13 metatiles each)
CH = {'.': 0, '#': 1, 'B': 2, 'T': 3, 'W': 4, 'R': 5, 'P': 6, 'L': 7, 'O': 8}
def make(sx, sy, feats, padpos, lamps):
    g = [['.'] * 16 for _ in range(13)]
    for x in range(16): g[6][x] = '#'
    for y in range(13): g[y][7] = g[y][8] = '#'
    for ch, x, y, w, h in feats:
        for yy in range(y, y + h):
            for xx in range(x, x + w): g[yy][xx] = ch
    # keep the joining roads clear at the edges
    for x in (0, 1, 14, 15): g[6][x] = '#'
    for y in (0, 1, 11, 12): g[y][7] = g[y][8] = '#'
    if sx == 0:
        for y in range(13): g[y][0] = 'T'
    if sx == 2:
        for y in range(13): g[y][15] = 'T'
    if sy == 0:
        for x in range(16): g[0][x] = 'T'
    if sy == 2:
        for x in range(16): g[12][x] = 'T'
    px, py = padpos
    g[py][px] = 'P'
    for lx, ly in lamps: g[ly][lx] = 'L'
    return g
SCREENS = [
 make(0, 0, [('R', 1, 1, 5, 4), ('R', 1, 7, 2, 2), ('T', 11, 2, 2, 2), ('T', 12, 9, 2, 2), ('T', 3, 9, 2, 2)], (6, 4), [(4, 6), (11, 6), (7, 10)]),
 make(1, 0, [('W', 2, 1, 4, 4), ('W', 10, 1, 4, 3), ('T', 1, 8, 2, 3), ('T', 12, 9, 3, 2), ('O', 5, 10, 1, 1), ('O', 10, 8, 1, 1)], (4, 8), [(2, 6), (12, 6), (8, 3)]),
 make(2, 0, [('T', 1, 1, 4, 3), ('T', 10, 1, 4, 2), ('T', 11, 8, 3, 3), ('T', 2, 9, 3, 2), ('T', 4, 4, 2, 1)], (12, 4), [(3, 6), (13, 6), (7, 11)]),
 make(0, 1, [('B', 1, 1, 3, 2), ('B', 1, 8, 3, 3), ('B', 10, 1, 3, 3), ('B', 11, 8, 3, 2), ('O', 4, 9, 2, 2)], (4, 3), [(2, 6), (5, 6), (12, 6), (8, 10)]),
 make(1, 1, [('B', 1, 1, 4, 3), ('B', 10, 1, 4, 3), ('B', 1, 8, 4, 3), ('B', 10, 8, 3, 3), ('O', 5, 9, 1, 2), ('B', 10, 4, 4, 1), ('B', 10, 5, 1, 1), ('B', 13, 5, 1, 1)], (11, 5), [(3, 6), (12, 6), (8, 2), (7, 10)]),
 make(2, 1, [('O', 10, 1, 4, 4), ('B', 2, 1, 3, 2), ('B', 2, 8, 4, 3), ('B', 10, 8, 4, 3)], (9, 4), [(4, 6), (13, 6), (8, 11)]),
 make(0, 2, [('B', 1, 1, 3, 3), ('B', 10, 2, 4, 2), ('B', 2, 8, 3, 2), ('B', 10, 8, 3, 2), ('W', 4, 10, 3, 1)], (5, 2), [(3, 6), (11, 6), (7, 4)]),
 make(1, 2, [('B', 2, 1, 3, 2), ('B', 10, 1, 3, 2), ('B', 2, 8, 3, 3), ('B', 11, 8, 3, 3), ('O', 5, 8, 1, 1)], (5, 9), [(4, 6), (12, 6), (8, 9)]),
 make(2, 2, [('R', 10, 8, 3, 3), ('O', 2, 1, 3, 3), ('T', 11, 1, 3, 2)], (11, 4), [(3, 6), (5, 6), (12, 6), (13, 6), (7, 10)]),
]
# reachability check: every pad reachable from the screen centre without crossing solids
for i, g in enumerate(SCREENS):
    seen, st = {(7, 6)}, [(7, 6)]
    while st:
        x, y = st.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < 16 and 0 <= ny < 13 and (nx, ny) not in seen and TYPES[CH[g[ny][nx]]] not in SOLID:
                seen.add((nx, ny)); st.append((nx, ny))
    pads = [(x, y) for y in range(13) for x in range(16) if g[y][x] == 'P']
    assert len(pads) == 1 and pads[0] in seen, (i, pads)
open('map.txt', 'w').write('\n\n'.join('\n'.join(''.join(r) for r in g) for g in SCREENS))

# ---------------- checkpoints (metatile x, y) for the bike trail, skate laps and slalom
CPS = {2: [(12, 4), (5, 2), (0, 8), (10, 11), (14, 3)],          # starts at the job square
       3: [(4, 3)] + [(6, 3), (6, 5), (3, 5), (3, 3)] * 3,          # tight laps round the square
       8: [(11, 4), (6, 1), (1, 4), (5, 8), (1, 10), (6, 11)]}
for j, pts in CPS.items():
    for (x, y) in pts:
        assert TYPES[CH[SCREENS[j][y][x]]] not in SOLID, (j, x, y)
# ---------------- title screen (all black, palette 3)
def code(c):
    if c == ' ': return 0x02
    if c.isdigit(): return 0x10 + int(c)
    return 0x20 + ord(c) - 65
nt = [0x02] * 960 + [0xFF] * 64
def text(x, y, s):
    for i, c in enumerate(s): nt[y * 32 + x + i] = code(c)
for word, row, x0 in (("SEA", 3, 7), ("SLIME", 11, 1)):
    for i, ch in enumerate(word):
        for rr, line in enumerate(FONT[ch]):
            for cc, b in enumerate(line):
                if b == '1': nt[(row + rr) * 32 + x0 + i * 6 + cc] = 0x3C
text(11, 19, "VAN DASH")
text(9, 22, "PRESS START")
text(5, 26, "FOR PHIL  LOVE PIP")
open('title.nam', 'wb').write(bytes(nt))

# ---------------- tables for the code
L = []
L.append("mt_base: .byte " + ",".join(f"${MT[t]:02X}" for t in TYPES))
L.append("mt_pal: .byte " + ",".join(str(PAL[t]) for t in TYPES))
L.append("mt_solid: .byte " + ",".join("1" if t in SOLID else "0" for t in TYPES))
for i, g in enumerate(SCREENS):
    L.append(f"map{i}: .byte " + ",".join(str(CH[c]) for r in g for c in r))
L.append("map_lo: .byte " + ",".join(f"<map{i}" for i in range(9)))
L.append("map_hi: .byte " + ",".join(f">map{i}" for i in range(9)))
# velocity table: 8 directions x 10 speed levels, signed 8.8, 0.3 px/frame per level
dirs = [(0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1)]
vxl, vxh, vyl, vyh = [], [], [], []
for d, (dx, dy) in enumerate(dirs):
    k = 0.7071 if dx and dy else 1.0
    for lv in range(10):
        sp = lv * 0.3 * k
        vx = int(round(dx * sp * 256)) & 0xFFFF
        vy = int(round(dy * sp * 256)) & 0xFFFF
        vxl.append(vx & 255); vxh.append(vx >> 8); vyl.append(vy & 255); vyh.append(vy >> 8)
for n, arr in (("vx_lo", vxl), ("vx_hi", vxh), ("vy_lo", vyl), ("vy_hi", vyh)):
    L.append(f"{n}: .byte " + ",".join(str(v) for v in arr))
cx_, cy_, cs, cn = [], [], [0] * 12, [0] * 12
for j in range(12):
    pts = CPS.get(j, [])
    cs[j] = len(cx_); cn[j] = len(pts)
    for (x, y) in pts:
        cx_.append(x * 16 + 8); cy_.append(32 + y * 16 + 8)
L.append("cp_x: .byte " + ",".join(map(str, cx_)))
L.append("cp_y: .byte " + ",".join(map(str, cy_)))
L.append("cp_start: .byte " + ",".join(map(str, cs)))
L.append("cp_count: .byte " + ",".join(map(str, cn)))
open('tables.inc', 'w').write("\n".join(L) + "\n")
print("ok", len(spr))
