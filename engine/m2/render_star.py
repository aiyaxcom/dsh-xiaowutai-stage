# -*- coding: utf-8 -*-
"""小舞台 M2 预研 · 《小星星》星夜童话渲染器（纯本地程序化，1080p/30fps）。

用法：
  python render_star.py preview [--times 0.9,3.0,...]
  python render_star.py video --workers 12 --segments 24 [--out ...]
"""
from __future__ import annotations

import argparse
import json
import math
import os
import random
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from star_art import build_subtitle_pill, star_fields  # noqa: E402

ASSETS = os.path.join(HERE, 'out', 'starry_layers')
SPR_DIR = os.path.join(ASSETS, 'sprites')
AUDIO_DIR = os.path.join(HERE, 'out', 'audio')
AUDIO = os.path.join(AUDIO_DIR, '小星星_自制伴奏.wav')
TIMELINE_PATH = os.path.join(AUDIO_DIR, 'timeline.json')
BRIEF_PATH = os.path.join(HERE, 'out', '小星星', 'song_brief.json')
OUT_DIR = os.path.join(HERE, 'out', '小星星')

W, H, FPS = 1920, 1080, 30
S = 1.5
BEAT = 0.6
DUR = 32.4
TOTAL_FRAMES = int(round(DUR * FPS))
FONT_BOLD = 'C:/Windows/Fonts/msyhbd.ttc'

def _find_ffmpeg():
    cand = [os.environ.get('XIAOWUTAI_FFMPEG'), os.environ.get('FFMPEG'), 'ffmpeg']
    for p in cand:
        if p and (os.path.exists(p) or p == 'ffmpeg'):
            return p
    return 'ffmpeg'


FFMPEG = _find_ffmpeg()

LINES = [
    {'start': 1.8, 'end': 6.6, 'text': '一闪一闪亮晶晶', 'charBeats': [1, 1, 1, 1, 1, 1, 2], 'action': 'twinkle'},
    {'start': 6.6, 'end': 11.4, 'text': '满天都是小星星', 'charBeats': [1, 1, 1, 1, 1, 1, 2], 'action': 'gather'},
    {'start': 11.4, 'end': 16.2, 'text': '挂在天上放光明', 'charBeats': [1, 1, 1, 1, 1, 1, 2], 'action': 'shine'},
    {'start': 16.2, 'end': 21.0, 'text': '好像许多小眼睛', 'charBeats': [1, 1, 1, 1, 1, 1, 2], 'action': 'wink'},
    {'start': 21.0, 'end': 25.8, 'text': '一闪一闪亮晶晶', 'charBeats': [1, 1, 1, 1, 1, 1, 2], 'action': 'twinkle'},
    {'start': 25.8, 'end': 30.6, 'text': '满天都是小星星', 'charBeats': [1, 1, 1, 1, 1, 1, 2], 'action': 'gather'},
]

CAM_KEYS = [
    (0.0, 960, 500, 1.00), (1.8, 980, 500, 1.04), (3.2, 1010, 500, 1.10),
    (6.6, 1020, 510, 1.16), (8.6, 960, 500, 1.03), (11.4, 960, 490, 1.00),
    (12.6, 900, 470, 1.06), (14.2, 840, 430, 1.12), (16.2, 860, 440, 1.12),
    (18.0, 1000, 470, 1.08), (21.0, 1060, 470, 1.06), (23.2, 980, 480, 1.12),
    (25.8, 1000, 480, 1.10), (28.0, 960, 470, 1.03), (30.6, 960, 490, 1.00),
    (32.4, 960, 480, 1.01),
]

HERO_KEYS = [
    # t, x, y, scale, rotation, halo
    (0.00, 1780, 150, 0.52, 24, 0.55), (0.45, 1640, 240, 0.80, 16, 0.80),
    (0.95, 1450, 340, 1.04, 8, 1.00), (1.50, 1245, 432, 1.23, 0, 1.00),
    (1.80, 1210, 450, 1.25, 0, 1.00), (3.40, 1160, 445, 1.27, -4, 1.12),
    (5.00, 1200, 448, 1.24, 4, 1.05), (6.60, 1170, 448, 1.22, 0, 1.00),
    (8.20, 1080, 432, 1.16, -5, 1.00), (9.80, 1100, 438, 1.20, 5, 1.05),
    (11.40, 1130, 450, 1.18, 0, 1.00), (12.60, 980, 430, 1.10, -10, 1.10),
    (13.80, 760, 350, 1.00, -14, 1.20), (14.80, 570, 302, 0.92, -8, 1.45),
    (15.50, 555, 300, 0.92, 0, 1.55), (16.20, 580, 308, 0.94, 4, 1.40),
    (17.40, 740, 360, 1.02, 8, 1.20), (18.60, 980, 396, 1.14, -4, 1.10),
    (20.00, 1210, 404, 1.20, 6, 1.10), (21.00, 1260, 420, 1.20, 4, 1.05),
    (22.00, 1130, 446, 1.24, -6, 1.15), (23.40, 1050, 460, 1.28, 0, 1.15),
    (24.60, 1120, 452, 1.24, 6, 1.10), (25.80, 1180, 450, 1.22, 0, 1.05),
    (27.20, 1020, 436, 1.12, -4, 1.12), (28.80, 960, 430, 1.06, 0, 1.10),
    (30.60, 970, 430, 1.04, 0, 1.00), (32.40, 990, 428, 1.00, 0, 0.80),
]

G = {}

PARALLAX = {'sky': 0.32, 'clouds': 0.46, 'far': 0.56, 'mid': 0.78, 'fore': 1.15}

SHOOTS = [
    (8.25, 1680, 100, -600, 260, 0.95, 0.82),
    (12.05, 260, 110, 560, 290, 0.90, 0.66),
    (19.35, 1520, 100, -560, 270, 0.95, 0.78),
    (26.55, 1630, 90, -600, 285, 1.00, 0.88),
    (28.15, 520, 140, 520, 260, 0.90, 0.68),
    (29.35, 1420, 80, -520, 280, 0.90, 0.72),
]

CONN = [2, 7, 13, 19, 26, 22, 16, 10, 5, 1, 8, 14, 21, 27, 24, 18, 11, 6, 3, 9, 15, 23, 29, 25, 20, 12]

FIREFLIES = []
_frng = random.Random(31415)
for _i in range(28):
    FIREFLIES.append({
        'x': _frng.uniform(70, 1850), 'y': _frng.uniform(770, 1045),
        'rx': _frng.uniform(18, 56), 'ry': _frng.uniform(8, 22),
        'speed': _frng.uniform(0.35, 0.9), 'phase': _frng.uniform(0, 6.283),
        'size': _frng.uniform(0.075, 0.17),
    })

FRIENDS = []
_rng = random.Random(90909)
while len(FRIENDS) < 32:
    x = _rng.uniform(70, W - 70)
    y = _rng.uniform(75, 560)
    if (x - 330) ** 2 + (y - 225) ** 2 < 185 ** 2:
        continue
    if x < 520 and y < 120:
        continue
    if any((x - f['x']) ** 2 + (y - f['y']) ** 2 < 115 ** 2 for f in FRIENDS):
        continue
    FRIENDS.append({
        'rank': len(FRIENDS), 'x': x, 'y': y, 'color': len(FRIENDS) % 5,
        'size': _rng.uniform(0.42, 0.80), 'phase': _rng.uniform(0, 6.283),
        'float': _rng.uniform(0.5, 1.1),
    })


def smooth(x):
    x = 0.0 if x < 0 else (1.0 if x > 1 else x)
    return x * x * (3.0 - 2.0 * x)


def lerp(a, b, k):
    return a + (b - a) * k


def clamp(x, a=0.0, b=1.0):
    return a if x < a else (b if x > b else x)


def beat_pulse(t, sharp=4.5):
    if t < 0:
        return 0.0
    ph = (t / BEAT) % 1.0
    return (1.0 - ph) ** sharp


def ease_out_back(x, s=1.70158):
    x = clamp(x)
    return 1.0 + (s + 1.0) * (x - 1.0) ** 3 + s * (x - 1.0) ** 2


def sample_keys(keys, t):
    if t <= keys[0][0]:
        return tuple(keys[0][1:])
    if t >= keys[-1][0]:
        return tuple(keys[-1][1:])
    for i in range(len(keys) - 1):
        a, b = keys[i], keys[i + 1]
        if a[0] <= t <= b[0]:
            u = (t - a[0]) / max(1e-9, b[0] - a[0])
            k = smooth(u)
            return tuple(a[j] + (b[j] - a[j]) * k for j in range(1, len(a)))
    return tuple(keys[-1][1:])


def camera_at(t):
    cx, cy, z = sample_keys(CAM_KEYS, t)
    cx += 2.4 * math.sin(t * 0.61)
    cy += 1.7 * math.sin(t * 0.84 + 1.0)
    z *= 1.0 + 0.003 * math.sin(t * 0.55)
    return cx, cy, z


def hero_state(t):
    x, y, sc, rot, halo = sample_keys(HERO_KEYS, t)
    # gentle weightless bob/sway (kept small so key positions remain the composition)
    x += 6.0 * math.sin(t * 0.9 + 0.4)
    y += 7.5 * math.sin(t * 2.1)
    rot += 2.2 * math.sin(t * 1.35 + 0.8)
    halo *= 0.86 + 0.22 * beat_pulse(t)
    return x, y, sc, rot, halo


def line_at(t):
    for i, ln in enumerate(LINES):
        if ln['start'] - 0.02 <= t <= ln['end'] - 0.01:
            return i, ln
    return None, None


def hero_expr(t):
    if t < 1.45:
        return 'happy'
    if t > 31.25:
        return 'sleep'
    for a, b in [(4.90, 5.25), (9.15, 9.55), (17.20, 17.65), (20.20, 20.55), (24.10, 24.45)]:
        if a <= t <= b:
            return 'wink'
    if ((t + 0.35) % 3.1) < 0.14:
        return 'blink'
    li, ln = line_at(t)
    if ln is not None:
        local_beats = (t - ln['start']) / BEAT
        cum = 0.0
        last_onset = -99.0
        for cb in ln['charBeats']:
            if local_beats >= cum:
                last_onset = ln['start'] + cum * BEAT
            cum += cb
        if t >= ln['start'] + 0.02 and (t - last_onset) < 0.42:
            beat_idx = int(round((t - ln['start']) / BEAT))
            return 'sing2' if beat_idx % 4 == 3 else 'sing'
        return 'happy'
    return 'normal'


def map_point(x, y, cam, p):
    cx, cy, z = cam
    ce_x = 960.0 + (cx - 960.0) * p
    ce_y = 540.0 + (cy - 540.0) * p
    ze = 1.0 + (z - 1.0) * max(p, 0.25)
    return 960.0 + (x - ce_x) * ze, 540.0 + (y - ce_y) * ze, ze


def _build_badge():
    mode = os.environ.get('XIAOWUTAI_BADGE', 'simple').strip()
    if mode == 'none':
        return None
    artist = os.environ.get('XIAOWUTAI_ARTIST', '').strip()
    head = '小舞台 M2 · 星夜童话' if mode == 'brand' else '《小星星 · 星夜童话》'
    text = head + ((' · ' + artist[:12]) if artist else '')
    font = ImageFont.truetype(FONT_BOLD, 24)
    tmp = Image.new('RGBA', (10, 10), (0, 0, 0, 0))
    td = ImageDraw.Draw(tmp)
    tw = td.textlength(text, font=font)
    pw, ph = int(tw + 86), 54
    img = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, pw - 1, ph - 1], radius=27, fill=(9, 18, 46, 205), outline=(255, 221, 142, 75), width=2)
    # small 5-point star
    cxs, cys = 29, ph / 2
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rr = 10 if i % 2 == 0 else 4.4
        pts.append((cxs + rr * math.cos(ang), cys + rr * math.sin(ang)))
    d.polygon(pts, fill=(255, 211, 92, 255))
    d.text((48, ph / 2 + 1), text, font=font, fill=(247, 248, 255, 245), anchor='lm')
    return img


def init_g():
    if G:
        return
    G['layers'] = {}
    for n in ('sky', 'clouds', 'far', 'mid', 'fore'):
        G['layers'][n] = Image.open(os.path.join(ASSETS, n + '.png')).convert('RGBA')
    _, tw = star_fields()
    G['twinkle'] = tw
    G['spr'] = {}
    for fn in os.listdir(SPR_DIR):
        if fn.lower().endswith('.png'):
            G['spr'][os.path.splitext(fn)[0]] = Image.open(os.path.join(SPR_DIR, fn)).convert('RGBA')
    G['badge'] = _build_badge()
    # 顶部 90px 渐隐遮罩：用于大面积柔光贴边时的羽化，避免光晕被画面顶边硬裁切。
    fade_col = Image.new('L', (1, H), 255)
    rows = []
    for y in range(H):
        k = min(1.0, y / 90.0)
        rows.append(int(255 * (0.5 - 0.5 * math.cos(math.pi * k))))
    fade_col.putdata(rows)
    G['top_fade'] = fade_col.resize((W, H))
    G['font_sub'] = ImageFont.truetype(FONT_BOLD, 62)
    G['sub_cache'] = {}
    G['tcache'] = {}
    G['note_events'] = []
    for li, ln in enumerate(LINES):
        cum = 0.0
        for ci, cb in enumerate(ln['charBeats']):
            t0 = ln['start'] + cum * BEAT
            G['note_events'].append({'t': t0, 'li': li, 'ci': ci, 'kind': 1 if cb >= 2 else 0,
                                     'color': (li * 2 + ci) % 5})
            cum += cb


# ---------------------------------------------------------------------------
# compositing helpers
# ---------------------------------------------------------------------------

def _place_alpha(base, spr, x, y, opacity=1.0):
    """alpha-composite spr with top-left (x,y), clipping to base."""
    if opacity <= 0.004:
        return
    if opacity < 0.995:
        a = spr.getchannel('A').point(lambda v, o=opacity: int(v * o))
        spr = spr.copy()
        spr.putalpha(a)
    bx, by = int(round(x)), int(round(y))
    w, h = spr.size
    if bx >= base.width or by >= base.height or bx + w <= 0 or by + h <= 0:
        return
    sx0, sy0 = max(0, -bx), max(0, -by)
    sx1, sy1 = min(w, base.width - bx), min(h, base.height - by)
    if sx0 > 0 or sy0 > 0 or sx1 < w or sy1 < h:
        spr = spr.crop((sx0, sy0, sx1, sy1))
    base.alpha_composite(spr, (max(0, bx), max(0, by)))


def place_center(base, spr, cx, cy, opacity=1.0):
    _place_alpha(base, spr, cx - spr.width / 2.0, cy - spr.height / 2.0, opacity)


def place_moon_halo(base, mx, my, scale, opacity):
    """绘制月亮大光晕；靠近顶边时柔和淡出，避免圆形光晕在画面顶部被硬裁成亮条。"""
    if opacity <= 0.02:
        return
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    place_cached(layer, 'halo_gold', mx, my, scale=scale, rot=0, opacity=opacity,
                 sq=0.05, rq=90, oq=0.08)
    a = ImageChops.multiply(layer.getchannel('A'), G['top_fade'])
    layer.putalpha(a)
    base.alpha_composite(layer)


def place_cached(base, name, cx, cy, scale=1.0, rot=0.0, opacity=1.0,
                 sq=0.06, rq=5.0, oq=0.12, resample=Image.Resampling.BICUBIC):
    if opacity <= 0.02 or scale <= 0.015:
        return
    si = max(1, int(round(scale / sq)))
    ri = int(round(rot / rq))
    oi = int(round(clamp(opacity) / oq))
    if oi <= 0:
        return
    key = (name, si, ri, oi)
    cache = G['tcache']
    img = cache.get(key)
    if img is None:
        spr = G['spr'][name]
        s = si * sq
        if abs(s - 1.0) > 0.004:
            img = spr.resize((max(1, int(round(spr.width * s))), max(1, int(round(spr.height * s)))),
                             Image.Resampling.BICUBIC)
        else:
            img = spr
        r = ri * rq
        if abs(r) > 0.05:
            img = img.rotate(r, resample=Image.Resampling.BICUBIC, expand=True)
        o = oi * oq
        if o < 0.995:
            img = img.copy()
            a = img.getchannel('A').point(lambda v, oo=o: int(v * oo))
            img.putalpha(a)
        if len(cache) > 2800:
            cache.clear()
        cache[key] = img
    place_center(base, img, cx, cy)


def view_layer(name, cam):
    layer = G['layers'][name]
    p = PARALLAX[name]
    cx, cy, z = cam
    ce_x = 960.0 + (cx - 960.0) * p
    ce_y = 540.0 + (cy - 540.0) * p
    ze = 1.0 + (z - 1.0) * max(p, 0.25)
    scale = S / ze
    tx = (ce_x - 960.0 / ze) * S
    ty = (ce_y - 540.0 / ze) * S
    return layer.transform((W, H), Image.Transform.AFFINE, (scale, 0, tx, 0, scale, ty),
                           resample=Image.Resampling.BICUBIC)


# ---------------------------------------------------------------------------
# background / sky dynamics
# ---------------------------------------------------------------------------

def draw_twinkles(frame, cam, t):
    for st in G['twinkle']:
        x, y, ze = map_point(st['x'], st['y'], cam, PARALLAX['sky'])
        tw = max(0.0, math.sin(t * st['speed'] * 2.0 + st['phase'])) ** 2
        op = 0.16 + 0.66 * st['amp'] * tw
        if 6.6 <= t < 11.0:
            op *= 0.8 + 0.25 * smooth((t - 6.6) / 2.0)
        cool = sum(st['color']) < 640
        if cool:
            place_cached(frame, 'star_glow_white', x, y, scale=(0.16 + 0.035 * st['r']) * ze * (0.75 + 0.35 * tw),
                         opacity=op, sq=0.03, rq=90, oq=0.08)
        else:
            place_cached(frame, 'glow_small', x, y, scale=(0.075 + 0.016 * st['r']) * ze,
                         opacity=op * 0.85, sq=0.02, rq=90, oq=0.08)
        if st['r'] >= 2.6:
            place_cached(frame, 'spark_0' if st['r'] >= 3.0 else 'spark_4', x, y,
                         scale=(0.10 + 0.05 * tw) * ze, rot=0, opacity=op * 0.85,
                         sq=0.03, rq=90, oq=0.08)


def draw_fireflies(frame, t):
    for f in FIREFLIES:
        x = f['x'] + math.sin(t * f['speed'] + f['phase']) * f['rx']
        y = f['y'] + math.cos(t * f['speed'] * 0.8 + f['phase'] * 1.7) * f['ry'] + 6 * math.sin(t * 1.3 + f['phase'])
        pulse = 0.5 + 0.5 * math.sin(t * 2.3 * f['speed'] + f['phase'] * 2.0)
        op = 0.18 + 0.60 * pulse * pulse
        place_cached(frame, 'glow_small', x, y, scale=f['size'] * (0.85 + 0.25 * pulse), opacity=op,
                     sq=0.015, rq=90, oq=0.08)
        if pulse > 0.6:
            place_cached(frame, 'spark_0', x, y, scale=f['size'] * 0.9, opacity=(pulse - 0.6) * 0.8,
                         sq=0.05, rq=45, oq=0.1)


# ---------------------------------------------------------------------------
# friends / constellations
# ---------------------------------------------------------------------------

def friend_factor(f, t):
    r = f['rank']
    if t < 6.6:
        return 0.55 if r < 10 else 0.0
    if t < 11.4:
        if r < 10:
            return 0.55 + 0.45 * smooth((t - 6.6) / 1.0)
        u = clamp((t - (6.95 + (r - 10) * 0.108)) / 0.55)
        return ease_out_back(u) if u > 0 else 0.0
    return 1.0


def friend_expr(f, t):
    r = f['rank']
    if 16.2 <= t < 21.0:
        per = BEAT * 2.0
        bl = ((t - 16.2) / per + (r % 5) * 0.13) % 1.0 < 0.26
        if bl:
            return 'blink'
        if r % 9 == 0 and (((t - 16.2) / BEAT + r) % 6 < 0.55):
            return 'wink'
        return 'open'
    period = 2.7 + (r % 3) * 0.33
    if ((t + 0.51 * f['phase']) % period) < 0.16:
        return 'blink'
    if t >= 25.8 and r % 3 == 0:
        return 'happy'
    if 21.0 <= t < 25.8 and r % 4 == 0:
        return 'happy'
    return 'open'


def draw_friends(frame, cam, t):
    for f in FRIENDS:
        fac = friend_factor(f, t)
        if fac <= 0.015:
            continue
        fx = f['x'] + 7.0 * math.sin(t * 0.55 * f['float'] + f['phase'])
        fy = f['y'] + 5.0 * math.cos(t * 0.47 * f['float'] + f['phase'] * 1.3)
        sx, sy, ze = map_point(fx, fy, cam, PARALLAX['sky'])
        pulse = 0.0
        if 6.6 <= t < 11.4:
            pulse = beat_pulse(t)
        scale = f['size'] * fac * ze * (1.0 + 0.045 * math.sin(t * 1.1 + f['phase'])) * (1.0 + 0.07 * pulse)
        op = clamp(fac * 1.5) * (0.78 + 0.2 * math.sin(t * 1.7 + f['phase']))
        if 16.2 <= t < 21.0:
            op = min(1.0, op + 0.10)
        expr = friend_expr(f, t)
        # colored glow behind
        glow_name = 'glow_small' if f['color'] == 0 else 'star_glow_white'
        place_cached(frame, glow_name, sx, sy, scale=scale * (1.05 if f['color'] == 0 else 0.82),
                     opacity=op * 0.55, sq=0.04, rq=90, oq=0.1)
        rot = 5.0 * math.sin(t * 0.9 + f['phase'] * 2.0)
        place_cached(frame, f"friend_{f['color']}_{expr}", sx, sy, scale=scale, rot=rot, opacity=op,
                     sq=0.05, rq=6.0, oq=0.1)


def conn_alpha(t):
    if 7.2 <= t < 11.4:
        return smooth((t - 7.2) / 1.5) * (1.0 - smooth((t - 10.8) / 0.6))
    if 25.8 <= t < 30.6:
        return smooth((t - 26.2) / 1.5) * (1.0 - smooth((t - 30.0) / 0.6))
    return 0.0


def draw_constellation(frame, cam, t):
    a = conn_alpha(t)
    if a <= 0.015:
        return
    pts = []
    for idx in CONN:
        f = FRIENDS[idx]
        fac = friend_factor(f, t)
        if fac < 0.35:
            pts.append(None)
            continue
        fx = f['x'] + 7.0 * math.sin(t * 0.55 * f['float'] + f['phase'])
        fy = f['y'] + 5.0 * math.cos(t * 0.47 * f['float'] + f['phase'] * 1.3)
        sx, sy, ze = map_point(fx, fy, cam, PARALLAX['sky'])
        pts.append((sx, sy))
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for i in range(len(pts) - 1):
        p0, p1 = pts[i], pts[i + 1]
        if p0 is None or p1 is None:
            continue
        d.line([p0, p1], fill=(170, 200, 255, int(30 * a)), width=6)
        d.line([p0, p1], fill=(225, 236, 255, int(95 * a)), width=2)
        # small diamond node
        for px, py in (p0, p1):
            rr = 3
            d.line([(px - rr, py), (px + rr, py)], fill=(240, 244, 255, int(120 * a)), width=1)
            d.line([(px, py - rr), (px, py + rr)], fill=(240, 244, 255, int(120 * a)), width=1)
    frame.alpha_composite(ov)


def draw_shooting(frame, t):
    for (t0, x0, y0, vx, vy, life, scale) in SHOOTS:
        age = t - t0
        if age < 0 or age > life:
            continue
        u = age / life
        env = smooth(clamp(age / 0.13)) * (1.0 - u) ** 1.15
        if env <= 0.02:
            continue
        hx = x0 + vx * age
        hy = y0 + vy * age
        ang = math.atan2(vy, vx)
        # sprite head is at approximately +210px from its center at scale 1
        cx = hx - math.cos(ang) * 210.0 * scale
        cy = hy - math.sin(ang) * 210.0 * scale
        rot = -math.degrees(ang)
        place_cached(frame, 'shooting', cx, cy, scale=scale, rot=rot, opacity=env,
                     sq=0.04, rq=3.0, oq=0.1)


# ---------------------------------------------------------------------------
# hero / orbit friends / particles
# ---------------------------------------------------------------------------

def float_hero_at(t):
    x, y, sc, rot, halo = sample_keys(HERO_KEYS, t)
    x += 6.0 * math.sin(t * 0.9 + 0.4)
    y += 7.5 * math.sin(t * 2.1)
    return x, y, sc


def draw_orbit_friends(frame, t, phase):
    amt = smooth((t - 21.0) / 0.7) * (1.0 - smooth((t - 25.55) / 0.65))
    if amt <= 0.015:
        return
    hx, hy, hs, _, _ = hero_state(t)
    for i in range(6):
        ang = (t - 21.0) * 1.32 + i * math.pi / 3.0 + 0.3
        front = math.sin(ang) >= 0
        if (phase == 'front') != front:
            continue
        rx = 365.0 * (0.94 + 0.06 * math.sin(t * 0.8 + i))
        ry = 168.0
        x = hx + math.cos(ang) * rx
        y = hy + math.sin(ang) * ry - 10.0
        scale = 0.70 * amt * (0.92 + 0.16 * beat_pulse(t + i * 0.1))
        rot = math.sin(t * 2.2 + i) * 10.0
        op = clamp(amt * 1.35)
        if i % 2 == 0:
            expr = 'happy'
        elif ((t * 1.7 + i) % 1.6) < 0.3:
            expr = 'wink'
        else:
            expr = 'open'
        color = i % 5
        glow_name = 'glow_small' if color == 0 else 'star_glow_white'
        place_cached(frame, glow_name, x, y, scale=scale * (1.05 if color == 0 else 0.82),
                     opacity=op * 0.55, sq=0.04, rq=90, oq=0.1)
        place_cached(frame, f'friend_{color}_{expr}', x, y, scale=scale, rot=rot, opacity=op,
                     sq=0.04, rq=5.0, oq=0.1)


def draw_trail(frame, t):
    if t < 0.10:
        return
    x0, y0, _ = float_hero_at(t)
    x1, y1, _ = float_hero_at(t - 0.075)
    dist = math.hypot(x0 - x1, y0 - y1)
    if dist < 1.5:
        return
    strength = clamp(dist / 55.0)
    for k in range(1, 12):
        tt = t - k * 0.045
        if tt < 0:
            continue
        px, py, psc = float_hero_at(tt)
        fade = (1.0 - k / 13.0) ** 1.6
        op = fade * strength * 0.82
        if op < 0.025:
            continue
        place_cached(frame, 'glow_small', px, py - 6, scale=0.13 * (1.0 - k / 22.0),
                     opacity=op * 0.62, sq=0.02, rq=90, oq=0.08)
        if k % 3 == 0:
            place_cached(frame, 'spark_0' if k % 2 == 0 else 'spark_4', px, py - 4,
                         scale=0.17 * (1.0 - k / 20.0), rot=k * 33.0, opacity=op,
                         sq=0.04, rq=15.0, oq=0.1)


def draw_hero(frame, t):
    x, y, sc, rot, halo = hero_state(t)
    pulse = beat_pulse(t)
    halo_op = clamp(0.26 + 0.34 * halo * (0.72 + 0.28 * pulse))
    place_cached(frame, 'halo_gold', x, y, scale=0.90 * sc, rot=0, opacity=halo_op,
                 sq=0.03, rq=90, oq=0.08)
    expr = hero_expr(t)
    place_cached(frame, f'star_{expr}', x, y, scale=sc, rot=rot, opacity=1.0,
                 sq=0.015, rq=2.0, oq=1.0)
    # tiny moonbeam sparkle in eyes at peak shine
    if 13.8 <= t <= 16.0:
        k = smooth((t - 13.8) / 1.0) * (1.0 - smooth((t - 15.4) / 0.6))
        if k > 0.02:
            place_cached(frame, 'spark_0', x + 46 * sc, y - 24 * sc, scale=0.22 * k + 0.06, rot=t * 40,
                         opacity=0.9 * k, sq=0.04, rq=30.0, oq=0.1)


def draw_orbit_dust(frame, t):
    if t < 1.4:
        return
    hx, hy, hs, _, _ = hero_state(t)
    base = 0.32 + 0.28 * beat_pulse(t)
    for i in range(14):
        ang = t * 0.85 + i * (2.0 * math.pi / 14.0) + 0.25 * math.sin(t * 1.1 + i)
        rx = 228.0 * hs * (0.95 + 0.08 * math.sin(t * 1.3 + i * 2.0))
        ry = 92.0 * hs
        x = hx + math.cos(ang) * rx
        y = hy + math.sin(ang) * ry + 5.0 * math.sin(t * 2.0 + i)
        op = base * (0.45 + 0.55 * max(0.0, math.sin(t * 1.9 + i * 1.7)) ** 2)
        if i % 3 == 0:
            place_cached(frame, 'spark_2' if i % 2 else 'spark_0', x, y,
                         scale=0.10 + 0.06 * abs(math.sin(t * 1.2 + i)), rot=t * 30 + i * 20,
                         opacity=op * 0.95, sq=0.04, rq=20.0, oq=0.1)
        else:
            place_cached(frame, 'glow_small', x, y, scale=0.075 + 0.025 * math.sin(t * 1.6 + i) ** 2,
                         opacity=op * 0.72, sq=0.02, rq=90, oq=0.08)


def draw_bursts(frame, t):
    # sparkle bursts on each melody beat
    for e in range(3, 51):
        t0 = e * BEAT
        age = t - t0
        if age < 0 or age > 0.92:
            continue
        li = None
        for idx, ln in enumerate(LINES):
            if ln['start'] - 0.03 <= t0 <= ln['end'] + 0.03:
                li = idx
                break
        if li is None:
            continue
        rng = random.Random(9000 + e)
        hx, hy, hs = float_hero_at(t0)
        count = 7 if li in (0, 4, 3) else 6
        for j in range(count):
            ang = rng.uniform(0, 2 * math.pi)
            speed = rng.uniform(95, 250)
            life = rng.uniform(0.55, 0.92)
            if age > life:
                continue
            u = age / life
            r = speed * age * (1.0 - 0.32 * u)
            x = hx + math.cos(ang) * r
            y = hy + math.sin(ang) * r - 16.0 * age * age + 18.0 * hs * 0.0
            op = (1.0 - u) ** 1.5 * 0.95
            size = rng.uniform(0.16, 0.34)
            color = rng.randint(0, 4)
            spin = rng.uniform(-180, 180)
            place_cached(frame, f'spark_{color}', x, y, scale=size * (0.75 + 0.4 * u),
                         rot=spin * age, opacity=op, sq=0.04, rq=20.0, oq=0.1)


def draw_notes(frame, t):
    for ev in G['note_events']:
        age = t - ev['t']
        if age < 0 or age > 2.4:
            continue
        hx, hy, hs = float_hero_at(ev['t'])
        phase = ev['li'] * 1.7 + ev['ci'] * 0.9
        x = hx - 18.0 + 34.0 * math.sin(age * 2.4 + phase) + 14.0 * math.sin(phase) * age
        y = hy - 34.0 - 108.0 * age - 20.0 * age * age
        env = smooth(clamp(age / 0.15)) * (1.0 - smooth(clamp((age - 1.45) / 0.95)))
        if env <= 0.02:
            continue
        scale = (0.58 + 0.10 * math.sin(age * 2.0 + phase)) * (0.75 + 0.25 * hs)
        rot = 9.0 * math.sin(age * 3.1 + phase)
        name = f"note_{ev['color']}_{ev['kind']}"
        place_cached(frame, name, x, y, scale=scale, rot=rot, opacity=env,
                     sq=0.03, rq=4.0, oq=0.1)


# ---------------------------------------------------------------------------
# title / subtitles / fade
# ---------------------------------------------------------------------------

def draw_title(frame, t):
    if t < 0.15 or t > 1.80:
        return
    a = smooth((t - 0.15) / 0.42) * (1.0 - smooth((t - 1.16) / 0.58))
    if a <= 0.01:
        return
    sc = 0.86 + 0.07 * smooth((t - 0.15) / 1.5)
    place_cached(frame, 'title_xiaoxingxing', 960, 315, scale=sc, rot=0, opacity=a,
                 sq=0.02, rq=90, oq=0.06)


def subtitle_image(li, sung):
    key = (li, sung)
    cache = G['sub_cache']
    if key in cache:
        return cache[key]
    text = LINES[li]['text']
    font = G['font_sub']
    widths = [font.getlength(ch) for ch in text]
    tw = sum(widths)
    pw = int(tw + 158)
    img = build_subtitle_pill(pw, 104).copy()
    d = ImageDraw.Draw(img)
    cur = (pw + 40 - tw) / 2.0
    cy = 16 + 52 + 2
    for i, ch in enumerate(text):
        w = widths[i]
        col = (255, 227, 138, 255) if i < sung else (248, 250, 255, 255)
        d.text((cur + w / 2.0, cy), ch, font=font, fill=col, anchor='mm', stroke_width=6, stroke_fill=(7, 14, 40, 255))
        cur += w
    cache[key] = img
    return img


def draw_subtitle(frame, t):
    li = None
    for idx, ln in enumerate(LINES):
        if ln['start'] - 0.01 <= t <= ln['end'] - 0.01:
            li = idx
            break
    if li is None:
        return
    ln = LINES[li]
    local_beats = (t - ln['start']) / BEAT
    cum = 0.0
    sung = 0
    for cb in ln['charBeats']:
        if local_beats >= cum - 0.04:
            sung += 1
        cum += cb
    a = smooth(clamp((t - ln['start']) / 0.14)) * smooth(clamp((ln['end'] - 0.01 - t) / 0.15))
    img = subtitle_image(li, min(len(ln['text']), sung))
    if a < 0.995:
        img = img.copy()
        al = img.getchannel('A').point(lambda v, aa=a: int(v * aa))
        img.putalpha(al)
    place_center(frame, img, W / 2.0, 974 + int(round(4 * (1 - a))))


def apply_fade(frame_rgb, t):
    dark = (4, 8, 28)
    if t < 0.50:
        k = smooth(t / 0.50)
        return Image.blend(Image.new('RGB', (W, H), dark), frame_rgb, k)
    if t > DUR - 1.0:
        k = smooth((t - (DUR - 1.0)) / 1.0)
        return Image.blend(frame_rgb, Image.new('RGB', (W, H), dark), k)
    return frame_rgb


# ---------------------------------------------------------------------------
# main frame renderer
# ---------------------------------------------------------------------------

def render_frame(t):
    cam = camera_at(t)
    pulse = beat_pulse(t)
    frame = view_layer('sky', cam)

    draw_twinkles(frame, cam, t)
    # pulsing moon halo (brighter while the star visits the moon)
    mx, my, _ = map_point(330, 225, cam, PARALLAX['sky'])
    shine = smooth((t - 12.6) / 1.6) * (1.0 - smooth((t - 15.7) / 0.9)) if 12.0 <= t <= 16.6 else 0.0
    moon_op = clamp(0.20 + 0.10 * pulse + 0.30 * shine)
    place_moon_halo(frame, mx, my, 1.30 + 0.04 * math.sin(t * 1.2), moon_op)
    frame.alpha_composite(view_layer('clouds', cam))
    frame.alpha_composite(view_layer('far', cam))
    frame.alpha_composite(view_layer('mid', cam))

    # warm village glow wakes up as the star sings of light
    if t > 11.5:
        wx, wy, _ = map_point(770, 694, cam, PARALLAX['mid'])
        amt = smooth((t - 11.7) / 1.3) * (0.34 + 0.20 * pulse)
        place_cached(frame, 'warm_glow', wx, wy, scale=2.15, rot=0, opacity=clamp(amt),
                     sq=0.05, rq=90, oq=0.08)

    frame.alpha_composite(view_layer('fore', cam))
    draw_fireflies(frame, t)

    # constellation lines + friends (star field)
    draw_constellation(frame, cam, t)
    draw_friends(frame, cam, t)

    # shooting stars
    draw_shooting(frame, t)

    # orbit friends (behind / in front of the hero)
    draw_orbit_friends(frame, t, 'back')

    # hero and its sparkle trail
    draw_trail(frame, t)
    draw_hero(frame, t)
    draw_orbit_friends(frame, t, 'front')
    draw_orbit_dust(frame, t)
    draw_bursts(frame, t)
    draw_notes(frame, t)

    draw_title(frame, t)
    if os.environ.get('XIAOWUTAI_SUBS', '1') != '0':
        draw_subtitle(frame, t)
    if G.get('badge') is not None:
        place_center(frame, G['badge'], 24 + G['badge'].width / 2.0, 24 + G['badge'].height / 2.0, 1.0)

    rgb = frame.convert('RGB')
    return apply_fade(rgb, t)


# ---------------------------------------------------------------------------
# preview / video commands
# ---------------------------------------------------------------------------

def cmd_preview(args):
    init_g()
    outdir = getattr(args, 'outdir', None) or os.path.join(HERE, 'out', 'preview')
    os.makedirs(outdir, exist_ok=True)
    times = [float(x) for x in args.times.split(',')]
    for t in times:
        t0 = time.time()
        img = render_frame(t)
        name = os.path.join(outdir, f'star_{t:05.2f}.jpg')
        img.save(name, quality=92)
        img.resize((960, 540), Image.Resampling.LANCZOS).save(os.path.join(outdir, f'star_{t:05.2f}_small.jpg'), quality=88)
        print(f'preview t={t:.2f}s in {time.time() - t0:.2f}s -> {name}', flush=True)


def render_segment(task):
    idx, a, b, outpath, crf, preset = task
    init_g()
    cmd = [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
           '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', preset,
           '-crf', str(crf), '-pix_fmt', 'yuv420p', '-g', '60', '-keyint_min', '30', '-sc_threshold', '0',
           '-movflags', '+faststart', outpath]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        for fi in range(a, b):
            img = render_frame(fi / FPS)
            proc.stdin.write(img.tobytes())
            if (fi - a) % 20 == 0:
                print(f'[seg {idx:02d}] frame {fi - a + 1}/{b - a}', flush=True)
    finally:
        try:
            proc.stdin.close()
        except Exception:
            pass
    err = proc.stderr.read()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f'ffmpeg seg {idx} failed rc={rc}: {err.decode("utf-8", "ignore")[-800:]}')
    return idx, rc, outpath


def cmd_video(args):
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(AUDIO_DIR, exist_ok=True)
    if not os.path.exists(TIMELINE_PATH) or not os.path.exists(AUDIO):
        raise SystemExit('audio/timeline missing: run build_star_audio.py first')
    if not os.path.exists(os.path.join(SPR_DIR, 'star_happy.png')):
        raise SystemExit('star assets missing: run star_art.py --outdir ... first')
    if not os.path.exists(AUDIO):
        raise SystemExit('audio missing')
    seg_dir = os.path.join(OUT_DIR, '_segments')
    os.makedirs(seg_dir, exist_ok=True)
    for fn in os.listdir(seg_dir):
        if fn.endswith('.mp4'):
            os.remove(os.path.join(seg_dir, fn))
    nseg = max(1, args.segments)
    bounds = [int(round(i * TOTAL_FRAMES / nseg)) for i in range(nseg + 1)]
    tasks = []
    for i in range(nseg):
        a, b = bounds[i], bounds[i + 1]
        if b <= a:
            continue
        tasks.append((i, a, b, os.path.join(seg_dir, f'seg_{i:02d}.mp4'), args.crf, args.preset))
    t0 = time.time()
    results = [None] * len(tasks)
    with ProcessPoolExecutor(max_workers=args.workers, initializer=init_g) as ex:
        futs = {ex.submit(render_segment, task): task[0] for task in tasks}
        for fut in as_completed(futs):
            idx, rc, outpath = fut.result()
            results[idx] = outpath
            print(f'segment {idx:02d} done ({time.time() - t0:.1f}s elapsed)', flush=True)
    results = [r for r in results if r]
    listfile = os.path.join(seg_dir, 'list.txt')
    with open(listfile, 'w', encoding='utf-8') as f:
        for p in results:
            f.write("file '" + p.replace('\\', '/').replace("'", "'\\''") + "'\n")
    out = args.out or os.path.join(OUT_DIR, '小星星_星夜童话_1080p.mp4')
    cmd = [FFMPEG, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listfile,
           '-i', AUDIO, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
           '-shortest', '-movflags', '+faststart', '-metadata', 'title=小星星 · 星夜童话',
           '-metadata', 'comment=小舞台 M2 · 歌曲理解 → 程序化分层动画样片', out]
    subprocess.run(cmd, check=True)
    print(f'DONE {out} in {time.time() - t0:.1f}s', flush=True)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    p1 = sub.add_parser('preview')
    p1.add_argument('--times', default='0.6,1.3,3.0,5.2,8.7,10.0,13.4,15.0,17.3,18.6,22.5,24.0,27.2,29.2,31.6')
    p1.add_argument('--outdir', default=None)
    p1.set_defaults(func=cmd_preview)
    p2 = sub.add_parser('video')
    p2.add_argument('--workers', type=int, default=12)
    p2.add_argument('--segments', type=int, default=24)
    p2.add_argument('--crf', type=int, default=17)
    p2.add_argument('--preset', default='medium')
    p2.add_argument('--out', default=None)
    p2.set_defaults(func=cmd_video)
    args = ap.parse_args()
    args.func(args)


if __name__ == '__main__':
    main()
