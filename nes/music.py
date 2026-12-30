"""Original chiptunes for Sea Slime Van Dash -> music.inc  (pulse 2 = melody, triangle = bass)"""
CPU = 1789773
NAMES = {'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
def midi(tok):
    n, o = tok[:-1], int(tok[-1]); return 12 * (o + 1) + NAMES[n]
# note byte = midi - 23  (1 = C1)
pul, tri = [], []
for b in range(1, 80):
    m = b + 23; f = 440 * 2 ** ((m - 69) / 12)
    pul.append(max(8, min(2047, round(CPU / (16 * f) - 1))))
    tri.append(max(2, min(2047, round(CPU / (32 * f) - 1))))
def stream(text, tempo, loop=True):
    out = []
    for tok in text.split():
        n, l = tok.split(':')
        fr = int(l) * tempo
        nb = 0 if n == 'R' else midi(n) - 23
        while fr > 0:
            d = min(fr, 250); out += [nb, d]; fr -= d
    out.append(0xFF if loop else 0xFE)
    assert len(out) < 256, len(out)
    return out
def rep(s, n): return " ".join([s] * n)
SONGS = {}
SONGS['town'] = (7, True,
 "E5:2 G5:2 C6:2 G5:2 A5:4 G5:4  E5:2 D5:2 C5:2 D5:2 E5:8  F5:2 A5:2 C6:2 A5:2 B5:4 A5:4  G5:2 F5:2 E5:2 F5:2 G5:8 "
 "E5:2 G5:2 C6:2 E6:2 D6:4 C6:4  A5:2 C6:2 A5:2 F5:2 G5:8  F5:2 E5:2 D5:2 C5:2 D5:4 G4:4  C5:4 E5:2 G5:2 C6:8",
 "C3:4 G3:4 C3:4 G3:4  C3:4 G3:4 E3:4 G3:4  F3:4 C4:4 F3:4 C4:4  G3:4 D4:4 G3:4 B3:4 "
 "C3:4 G3:4 C3:4 G3:4  F3:4 C4:4 F3:4 A3:4  G3:4 D4:4 G3:4 B3:4  C3:4 G3:4 C4:4 G3:4")
SONGS['chase'] = (5, True,
 "A4:2 A4:2 C5:2 A4:2 E5:2 A4:2 D5:2 C5:2  A4:2 A4:2 C5:2 A4:2 G5:2 F5:2 E5:2 D5:2  F4:2 F4:2 A4:2 F4:2 C5:2 F4:2 B4:2 A4:2  G#4:2 B4:2 E5:2 B4:2 G#5:4 E5:4",
 rep("A2:2 A3:2", 8) + " " + rep("F2:2 F3:2", 4) + " " + rep("E2:2 E3:2", 4))
SONGS['snow'] = (9, True,
 "G5:4 E5:4 C5:8  A5:4 G5:4 E5:8  F5:4 E5:4 D5:4 C5:4  D5:16  G5:4 E5:4 C6:8  B5:4 A5:4 G5:8  A5:4 F5:4 D5:4 B4:4  C5:16",
 "C3:8 G3:8  F3:8 C3:8  D3:8 G3:8  G3:16  C3:8 E3:8  G3:8 E3:8  F3:8 G3:8  C3:16")
SONGS['road'] = (6, True,
 "D5:2 F#5:2 A5:2 F#5:2 B5:4 A5:4  G5:2 F#5:2 E5:2 F#5:2 D5:8  D5:2 F#5:2 A5:2 D6:2 C#6:4 A5:4  B5:2 A5:2 G5:2 E5:2 A5:8",
 rep("D3:2 D4:2", 4) + " " + rep("G2:2 G3:2", 4) + " " + rep("D3:2 D4:2", 4) + " " + rep("A2:2 A3:2", 4))
SONGS['job'] = (6, False, "C5:2 E5:2 G5:2 C6:6", "C3:12")
SONGS['over'] = (8, False, "E5:4 D#5:4 D5:4 C#5:12", "A2:24")
SONGS['arrive'] = (6, False, "G5:2 C6:2 E6:2 G6:4 E6:2 G6:8", "C3:4 E3:4 G3:12")
ORDER = ['town', 'chase', 'snow', 'road', 'job', 'over', 'arrive']   # song numbers 1..7
L = []
L.append("mus_plo: .byte " + ",".join(str(p & 255) for p in pul))
L.append("mus_phi: .byte " + ",".join(str(p >> 8) for p in pul))
L.append("mus_tlo: .byte " + ",".join(str(p & 255) for p in tri))
L.append("mus_thi: .byte " + ",".join(str(p >> 8) for p in tri))
for name in ORDER:
    t, loop, mel, bas = SONGS[name]
    a = stream(mel, t, loop); b = stream(bas, t, loop)
    L.append(f"song_{name}_a: .byte " + ",".join(map(str, a)))
    L.append(f"song_{name}_b: .byte " + ",".join(map(str, b)))
L.append("song_alo: .byte 0," + ",".join(f"<song_{n}_a" for n in ORDER))
L.append("song_ahi: .byte 0," + ",".join(f">song_{n}_a" for n in ORDER))
L.append("song_blo: .byte 0," + ",".join(f"<song_{n}_b" for n in ORDER))
L.append("song_bhi: .byte 0," + ",".join(f">song_{n}_b" for n in ORDER))
L.append("song_jingle: .byte 0," + ",".join('0' if SONGS[n][1] else '1' for n in ORDER))
for i, n in enumerate(ORDER): L.append(f"SONG_{n.upper()} = {i + 1}")
open('/tmp/van/music.inc', 'w').write("\n".join(L) + "\n")
print("ok")
