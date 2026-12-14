#!/usr/bin/env python3
"""Generuje ikonę (PNG/ICO), klatki animacji do panelu powitalnego instalatora i nagłówek.
Ikona jest rysowana kodem (cairo) i jest tylko propozycją – można ją zastąpić własną grafiką:
wystarczy podmienić desktop/build/icon.png (512×512, przezroczyste tło) i uruchomić ten skrypt z flagą --from-png.
Użycie:  python3 tools/make-assets.py [--from-png ścieżka.png]
"""
import math, os, sys
import cairocffi as cairo
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BUILD = os.path.join(ROOT, 'desktop', 'build')
INST = os.path.join(ROOT, 'desktop', 'installer')
REND = os.path.join(ROOT, 'desktop', 'renderer', 'frames')
FONT_B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def draw_icon(phase=0.0, size=512):
    """phase 0..1: obrót połysku talerza, przesunięcie impulsu i pulsowanie poświaty."""
    s = size
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, s, s)
    c = cairo.Context(surf)
    c.scale(s / 512, s / 512)

    def rrect(x, y, w, h, r):
        c.new_sub_path()
        c.arc(x + w - r, y + r, r, -math.pi / 2, 0)
        c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
        c.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
        c.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
        c.close_path()

    # cień
    c.save()
    rrect(52, 64, 408, 404, 46); c.set_source_rgba(0, 0, 0, 0.28); c.fill()
    c.restore()
    # grubość obudowy (głębia)
    rrect(40, 54, 432, 424, 46); c.set_source_rgb(0.09, 0.12, 0.14); c.fill()
    # obudowa
    g = cairo.LinearGradient(0, 40, 0, 460)
    g.add_color_stop_rgb(0, 0.33, 0.40, 0.44); g.add_color_stop_rgb(1, 0.13, 0.17, 0.20)
    rrect(40, 40, 432, 424, 46); c.set_source(g); c.fill()
    rrect(40, 40, 432, 424, 46); c.set_source_rgba(1, 1, 1, 0.18); c.set_line_width(3); c.stroke()
    # śrubki
    for x, y in [(72, 72), (440, 72), (72, 432), (440, 432)]:
        c.arc(x, y, 9, 0, 2 * math.pi); c.set_source_rgb(0.2, 0.25, 0.28); c.fill()
        c.arc(x, y, 9, 0, 2 * math.pi); c.set_source_rgba(1, 1, 1, 0.25); c.set_line_width(2); c.stroke()
    cx, cy, R = 244, 244, 156
    # poświata (pulsuje)
    glow = 0.55 + 0.35 * math.sin(phase * 2 * math.pi)
    rg = cairo.RadialGradient(cx, cy, R - 6, cx, cy, R + 40)
    rg.add_color_stop_rgba(0, 1.0, 0.55, 0.10, glow); rg.add_color_stop_rgba(1, 1.0, 0.55, 0.10, 0)
    c.arc(cx, cy, R + 40, 0, 2 * math.pi); c.set_source(rg); c.fill()
    # talerz
    pg = cairo.RadialGradient(cx - 40, cy - 50, 10, cx, cy, R)
    pg.add_color_stop_rgb(0, 0.93, 0.95, 0.96); pg.add_color_stop_rgb(0.6, 0.70, 0.76, 0.79); pg.add_color_stop_rgb(1, 0.42, 0.49, 0.53)
    c.arc(cx, cy, R, 0, 2 * math.pi); c.set_source(pg); c.fill()
    # rowki
    for r in range(40, R, 17):
        c.arc(cx, cy, r, 0, 2 * math.pi); c.set_source_rgba(0.15, 0.2, 0.24, 0.20); c.set_line_width(1.6); c.stroke()
    # obracający się połysk (dwa klinowe refleksy)
    a0 = phase * 2 * math.pi
    for k in range(2):
        c.save()
        c.move_to(cx, cy)
        c.arc(cx, cy, R - 3, a0 + k * math.pi - 0.30, a0 + k * math.pi + 0.30)
        c.close_path()
        c.set_source_rgba(1, 1, 1, 0.34); c.fill()
        c.restore()
    c.arc(cx, cy, R, 0, 2 * math.pi); c.set_source_rgba(0.1, 0.14, 0.17, 0.55); c.set_line_width(5); c.stroke()
    # piasta
    hg = cairo.RadialGradient(cx - 6, cy - 8, 2, cx, cy, 40)
    hg.add_color_stop_rgb(0, 0.30, 0.90, 0.82); hg.add_color_stop_rgb(1, 0.0, 0.55, 0.49)
    c.arc(cx, cy, 38, 0, 2 * math.pi); c.set_source(hg); c.fill()
    c.arc(cx, cy, 11, 0, 2 * math.pi); c.set_source_rgb(0.1, 0.14, 0.17); c.fill()
    # ramię głowicy
    c.save()
    c.translate(430, 90)
    c.rotate(math.radians(140 + 5 * math.sin(phase * 2 * math.pi)))
    c.set_source_rgb(0.13, 0.17, 0.20)
    rrect(-8, -9, 196, 18, 9); c.fill()
    c.arc(0, 0, 20, 0, 2 * math.pi); c.set_source_rgb(0.2, 0.25, 0.28); c.fill()
    c.arc(0, 0, 8, 0, 2 * math.pi); c.set_source_rgb(1.0, 0.6, 0.15); c.fill()
    c.arc(180, 0, 8, 0, 2 * math.pi); c.set_source_rgb(1.0, 0.6, 0.15); c.fill()
    c.restore()
    # impuls (EKG) – „badanie dysku”
    pts = [(70, 384), (150, 384), (176, 384), (196, 340), (222, 424), (246, 360), (262, 384), (440, 384)]
    off = int(phase * 40)
    path = [(x, y) for x, y in pts]
    for w, a, col in [(18, 0.25, (0.0, 0.85, 1.0)), (9, 0.55, (0.1, 0.9, 1.0)), (4.5, 1.0, (0.75, 1.0, 1.0))]:
        c.new_path(); c.move_to(*path[0])
        for p in path[1:]:
            c.line_to(p[0] + (off if 150 < p[0] < 300 else 0) * 0.5, p[1])
        c.set_source_rgba(*col, a); c.set_line_width(w); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    data = surf.get_data()
    img = Image.frombuffer('RGBA', (s, s), bytes(data), 'raw', 'BGRa', 0, 1)
    return img


def gradient_bg(w, h, top=(25, 118, 230), bottom=(8, 50, 140)):
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        col = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = col
    return img


def welcome(icon, name='welcome.bmp'):
    W, H = 328, 628
    bg = gradient_bg(W, H)
    ic = icon.resize((300, 300), Image.LANCZOS)
    bg.paste(ic, ((W - 300) // 2, 40), ic)
    d = ImageDraw.Draw(bg)
    def center(txt, y, font, fill=(255, 255, 255)):
        w = d.textlength(txt, font=font); d.text(((W - w) / 2, y), txt, font=font, fill=fill)
    center('Disk Tools', 372, ImageFont.truetype(FONT_B, 34))
    center('by Paker', 420, ImageFont.truetype(FONT, 26))
    d.line([(124, 480), (204, 480)], fill=(255, 255, 255), width=2)
    center('sprawdzi', 508, ImageFont.truetype(FONT, 22))
    center('każdy dysk', 540, ImageFont.truetype(FONT, 22))
    bg.save(os.path.join(INST, name))


def main():
    os.makedirs(BUILD, exist_ok=True); os.makedirs(INST, exist_ok=True); os.makedirs(REND, exist_ok=True)
    if '--from-png' in sys.argv:
        src = Image.open(sys.argv[sys.argv.index('--from-png') + 1]).convert('RGBA').resize((512, 512), Image.LANCZOS)
        frames = [src] * 4
    else:
        frames = [draw_icon(p / 4) for p in range(4)]
    base = frames[0]
    base.save(os.path.join(BUILD, 'icon.png'))
    base.save(os.path.join(BUILD, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    base.save(os.path.join(INST, 'icon.ico'), sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
    for i, f in enumerate(frames):
        f.resize((256, 256), Image.LANCZOS).save(os.path.join(REND, f'f{i}.png'))
        welcome(f, f'welcome-{i + 1}.bmp')
    welcome(base, 'welcome.bmp')
    # nagłówek instalatora 300×114 (białe tło, ikona po prawej)
    hdr = Image.new('RGB', (300, 114), (255, 255, 255))
    ic = base.resize((104, 104), Image.LANCZOS)
    hdr.paste(ic, (186, 5), ic)
    hdr.save(os.path.join(INST, 'header.bmp'))
    print('OK: ikona, ico, 4 klatki animacji, nagłówek')


if __name__ == '__main__':
    main()
