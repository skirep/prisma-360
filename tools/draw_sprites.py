"""Bake original pixel sprites into directional PNG atlases (requires Pillow)."""
from math import cos, sin, tau
from pathlib import Path
from PIL import Image, ImageDraw

WIDTH, HEIGHT, DIRECTIONS = 96, 144, 16
CLIPS = {"idle": 8, "walk": 12, "run": 12, "jump": 10}
INK = "#180f2b"
SKIN = ("#9b506d", "#e59392", "#ffc4ac", "#ffe4c5")
HAIR = ("#282348", "#393869", "#6862a0", "#a89fe2")
SUIT = ("#213456", "#226780", "#35afaf", "#a2f6d5")
BOOT = ("#241b37", "#473054", "#77557d", "#d4a3cb")
GOLD = "#ffcf83"


def sprite(direction, clip, index):
    angle = direction * tau / DIRECTIONS
    c, s = cos(angle), sin(angle)
    phase = index * tau / CLIPS[clip]
    stride = {"idle": 0, "walk": 14, "run": 27, "jump": 0}[clip]
    rise = {"idle": round(sin(phase)), "walk": round(2 * abs(sin(phase))),
            "run": round(4 * abs(sin(phase))), "jump": (-3, -5, -2, 0, 0, 1, 0, 0, -2, -4)[index % 10]}[clip]
    lean = 6 if clip == "run" else 0
    airborne = clip == "jump" and 2 <= index <= 7
    tuck = (0, 0, 4, 10, 14, 14, 9, 4, 0, 0)[index] if airborne else 0
    image = Image.new("RGBA", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(image)

    def xy(x, y, z):
        return round(48 + c*x + s*z), round(132 - y + (s*x - c*z)*0.13)

    def depth(x, _y, z):
        return -s*x + c*z

    def oval(point, radii, palette, lit=True):
        x, y = xy(*point)
        rx, ry, rz = radii
        w = max(1, round(((c*rx)**2 + (s*rz)**2)**0.5))
        draw.ellipse((x-w-1, y-ry-1, x+w+1, y+ry+1), fill=INK)
        draw.ellipse((x-w, y-ry, x+w, y+ry), fill=palette[0])
        draw.ellipse((x-w, y-ry, x+w-2, y+ry-2), fill=palette[1])
        if lit and w >= 3:
            draw.ellipse((x-w+1, y-ry+1, x+w-3, y+ry-3), fill=palette[2])
        if lit and w >= 6:
            draw.line((x-w+3, y-ry+3, x-1, y-ry+2), fill=palette[3], width=1)

    def line(points, color, width=1):
        draw.line([xy(*point) for point in points], fill=color, width=width)

    def tapered(a, b, wa, wb, palette):
        ax, ay = xy(*a)
        bx, by = xy(*b)
        span = max(1, ((bx-ax)**2 + (by-ay)**2)**0.5)
        nx, ny = (by-ay)/span, (ax-bx)/span
        corners = [(round(ax+wa*nx), round(ay+wa*ny)), (round(bx+wb*nx), round(by+wb*ny)),
                   (round(bx-wb*nx), round(by-wb*ny)), (round(ax-wa*nx), round(ay-wa*ny))]
        draw.polygon(corners, fill=palette[1], outline=INK, width=1)
        draw.line((ax-round(wa/2), ay, bx-round(wb/2), by), fill=palette[2], width=max(1, int(wb/2)))

    def leg(side):
        step = stride * cos(phase) * side
        lift = max(0, sin(phase)*side) * stride * 0.26
        hip = (7*side, 54+rise, 0)
        knee = (8*side, 33+rise+lift+tuck, step*.55+tuck*(1 if side == 1 else .35))
        ankle = (9*side, 7+lift+tuck*.7, step-tuck*.45)
        tapered(hip, knee, 7, 4, SKIN)
        tapered(knee, ankle, 4, 3, SKIN)
        cuff = tuple(a*.45+b*.55 for a, b in zip(knee, ankle))
        tapered(cuff, ankle, 5, 4, BOOT)
        line([(cuff[0]-3,cuff[1],cuff[2]+2),(cuff[0]+3,cuff[1],cuff[2]+2)], SUIT[3])
        oval((ankle[0], ankle[1]-3, ankle[2]+3), (5, 3, 8), BOOT)
        line([(ankle[0],ankle[1]-5,ankle[2]),(ankle[0],ankle[1]-5,ankle[2]+7)], SUIT[2])

    def arm(side):
        swing = -stride * cos(phase)*side
        shoulder = (13*side, 88+rise, lean)
        elbow = (16*side, 74+rise+(5 if airborne else 0), lean+swing*.55)
        wrist = (18*side, 62+rise+(19 if airborne else abs(swing)*.24), lean+swing+3)
        tapered(shoulder, elbow, 4, 3, SKIN)
        tapered(elbow, wrist, 3, 2, SKIN)
        oval(wrist, (3, 4, 3), BOOT)
        line([(wrist[0],wrist[1]+1,wrist[2]+3),(wrist[0],wrist[1]-1,wrist[2]+3)], SUIT[3])

    far, near = ((1, -1) if s >= 0 else (-1, 1))
    leg(far)
    leg(near)
    arm(far)
    # A long lilac ponytail sits behind the body when viewed from the front.
    hair_swing = sin(phase)*stride*.16
    tail = [(0,111+rise,lean-8),(hair_swing,100+rise,lean-13),
            (2+hair_swing,86+rise,lean-15-lean*.7),(5+hair_swing,76+rise,lean-12-lean)]
    def ponytail():
        for i, (a, b) in enumerate(zip(tail, tail[1:])):
            tapered(a, b, 7-2*i, 6-2*i, HAIR)
        line(tail[1:], HAIR[3])

    if c >= 0:
        ponytail()
    oval((0,58+rise,1), (13, 9, 10), SUIT)
    oval((0,64+rise,2), (10, 3, 9), BOOT)
    if c > .22:
        oval((0,64+rise,10), (4, 2, 1), (BOOT[2], GOLD, GOLD, GOLD))
    tapered((0,67+rise,1), (0,89+rise,lean+1), 9, 12, SKIN)
    # High-contrast fitted halter and uncovered midriff.
    oval((0,84+rise,lean+1), (15, 9, 10), SUIT)
    if c > -.16:
        busts = [(-7,83+rise,lean+8), (7,83+rise,lean+8)]
        for bust in sorted(busts, key=lambda p: depth(*p)):
            oval(bust, (8, 8, 8), SUIT)
        if c > .18:
            for side in (-1, 1):
                line([(side*8,88+rise,lean+12),(side*5,94+rise,lean+4)], SUIT[3], 2)
            line([(-8,78+rise,lean+13),(0,77+rise,lean+15),(8,78+rise,lean+13)], SUIT[3])
    tapered((0,92+rise,lean+1), (0,102+rise,lean+1), 4, 4, SKIN)
    arm(near)
    oval((0,108+rise,lean), (12, 14, 11), HAIR)
    if c > -.38:
        face = (0,106+rise,lean+6)
        oval(face, (9, 10, 7), SKIN)
        eyes = (-1,1) if c > .6 else (near,)
        for side in eyes:
            ex, ey = xy(side*4,107+rise,lean+13)
            draw.rectangle((ex-2,ey,ex+1,ey+2), fill=INK)
            draw.point((ex-1,ey+1), fill="#a2ffe2")
            draw.point((ex,ey+2), fill="#62728a")
        line([(0,101+rise,lean+13),(2,101+rise,lean+12)], "#a75069")
        bangs = [(-10,110+rise,lean+7),(-8,119+rise,lean+2),(4,121+rise,lean+3),
                 (11,113+rise,lean+8),(4,109+rise,lean+13),(5,114+rise,lean+12),
                 (-3,108+rise,lean+14),(-6,112+rise,lean+12)]
        draw.polygon([xy(*p) for p in bangs], fill=HAIR[2], outline=INK)
        line([(-7,117+rise,lean+5),(-1,118+rise,lean+6),(4,116+rise,lean+10)], HAIR[3], 2)
        for side in eyes:
            x,y = xy(side*10,102+rise,lean+4)
            draw.rectangle((x,y,x+1,y+3), fill=GOLD)
    else:
        for i in (-6, 0, 5):
            line([(i,117+rise,lean-8),(i+1,112+rise,lean-12),(i,103+rise,lean-10)], HAIR[3])
    if c < 0:
        ponytail()
    for i in (-1,1):
        if depth(i*9, 117, 0) > -3:
            line([(i*9,117+rise,lean+2),(i*8,122+rise,lean+1)], GOLD, 2)
    return image


def main():
    directory = Path(__file__).resolve().parents[1] / "assets"
    directory.mkdir(exist_ok=True)
    for clip, count in CLIPS.items():
        atlas = Image.new("RGBA", (WIDTH * DIRECTIONS, HEIGHT * count))
        for index in range(count):
            for direction in range(DIRECTIONS):
                atlas.paste(sprite(direction, clip, index), (WIDTH*direction, HEIGHT*index))
        atlas.quantize(colors=64, method=Image.Quantize.FASTOCTREE).save(directory / f"{clip}.png", optimize=True)


if __name__ == "__main__":
    main()
