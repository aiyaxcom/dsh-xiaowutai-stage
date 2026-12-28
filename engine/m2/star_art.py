# -*- coding: utf-8 -*-
"""小舞台 M2 · 星夜童话（本地生成美术资产）。

全部素材用 numpy + Pillow 程序化绘制，不依赖外部图片/AI 模型：
- 4 张 2880x1620 分层场景（天空/远山/中景村庄湖泊/前景花坡）+ 云层
- 小星星主角色 6 个表情、5 色星伙伴、音符、星芒、流星等精灵
- 标题字与品牌标记在渲染器中动态合成
"""
from __future__ import annotations

import argparse
import json
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1920, 1080
S = 1.5
LW, LH = int(W * S), int(H * S)
FPS = 30

FONT_BOLD = 'C:/Windows/Fonts/msyhbd.ttc'
FONT_KAI = 'C:/Windows/Fonts/SIMLI.TTF'

PALETTE = {
    'sky_top': '#06143A', 'sky_mid': '#142C71', 'sky_low': '#4A50A8', 'horizon': '#E8A0A8',
    'accent': '#FFD35A', 'accent2': '#FFA86B', 'gold': '#FFF0B8', 'ink': '#091331',
    'cloud': '#B8B6FF', 'hill_far': '#2C3B7A', 'hill_mid': '#1A2A5B', 'hill_near': '#0E1A3D',
    'pastel': ['#FF9CC2', '#8FE3FF', '#B9B0FF', '#9CF2D0', '#FFD37A'],
}


def hx(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, k):
    return tuple(int(round(a[i] + (b[i] - a[i]) * k)) for i in range(3))


def lighten(c, k):
    return mix(c, (255, 255, 255), k)


def darken(c, k):
    return mix(c, (0, 0, 0), k)


def vgrad_arr(w, h, stops):
    """stops: [(pos0..1, '#hex'), ...] -> float32 (h,w,3)."""
    ys = np.linspace(0, 1, h, dtype=np.float32)
    pos = np.array([p for p, _ in stops], dtype=np.float32)
    cols = np.array([hx(c) for _, c in stops], dtype=np.float32)
    out = np.empty((h, w, 3), dtype=np.float32)
    for ch in range(3):
        out[:, :, ch] = np.interp(ys, pos, cols[:, ch])[:, None]
    return out


def radial_rgba(size, rgb, peak=255, power=2.0, inner=0.0, aspect=1.0):
    """Soft radial glow sprite."""
    size = int(size)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    nx = (xx / max(1, size - 1) - 0.5) * 2
    ny = (yy / max(1, size - 1) - 0.5) * 2 / max(0.01, aspect)
    rr = np.sqrt(nx * nx + ny * ny)
    a = np.clip(1.0 - (rr - inner) / max(1e-5, 1.0 - inner), 0, 1) ** power * peak
    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = rgb
    rgba[..., 3] = np.uint8(np.clip(a, 0, 255))
    return Image.fromarray(rgba, 'RGBA')


def paste_center(dst, spr, cx, cy):
    x = int(round(cx - spr.width / 2))
    y = int(round(cy - spr.height / 2))
    _comp_at(dst, spr, x, y)


def _comp_at(base, spr, x, y, opacity=1.0):
    """Alpha-composite spr at integer top-left (supports offscreen/clip)."""
    if opacity < 0.999:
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


def star_fields():
    """Deterministic static background stars + the twinkling subset."""
    rng = random.Random(20261227)
    colors = [(255, 255, 255), (205, 224, 255), (255, 236, 190), (255, 204, 232), (190, 225, 255)]
    stars = []
    tries = 0
    while len(stars) < 270 and tries < 4000:
        tries += 1
        x = rng.uniform(8, W - 8)
        y = rng.uniform(8, 690)
        # keep clear of moon disc
        if (x - 330) ** 2 + (y - 225) ** 2 < 190 ** 2:
            continue
        r = rng.choice([0.9, 1.0, 1.1, 1.3, 1.6, 2.0, 2.6, 3.2])
        stars.append({'x': x, 'y': y, 'r': r, 'color': rng.choice(colors),
                      'alpha': rng.randint(90, 235), 'phase': rng.uniform(0, 6.283),
                      'speed': rng.uniform(0.5, 1.7), 'amp': rng.uniform(0.25, 0.75)})
    twinkle = stars[:70]
    return stars, twinkle


# --------------------------------------------------------------------------
# Layers
# --------------------------------------------------------------------------

def build_sky(path):
    pal = PALETTE
    arr = vgrad_arr(LW, LH, [(0.0, pal['sky_top']), (0.30, pal['sky_mid']), (0.52, '#283A8A'),
                             (0.68, pal['sky_low']), (0.758, '#9B7FCF'), (0.80, pal['horizon']), (1.0, '#24356D')])
    # ---- Milky-way / nebula, computed at low resolution then upsampled
    lw, lh = 480, 270
    yy, xx = np.mgrid[0:lh, 0:lw].astype(np.float32)
    n = np.zeros((lh, lw, 3), dtype=np.float32)
    band_cols = [(70, 90, 220), (135, 100, 235), (85, 160, 245), (238, 130, 196), (255, 210, 150)]
    for k in range(34):
        t = k / 33.0
        bx = lw * (-0.08 + 1.16 * t)
        by = lh * (0.585 - 0.33 * t) + 20 * np.sin(t * 7.0 + 0.4)
        sx = lw * (0.085 + 0.04 * np.sin(t * 3.0))
        sy = lh * (0.060 + 0.022 * np.cos(t * 4.0))
        col = band_cols[int(t * (len(band_cols) - 1)) % len(band_cols)]
        g = np.exp(-(((xx - bx) / sx) ** 2 + ((yy - by) / sy) ** 2))
        n += g[..., None] * np.array(col, dtype=np.float32) * 0.058
    # cool cloud bloom on right, warm glow at horizon near moon
    for bx, by, sx, sy, col, amp in [(0.82 * lw, 0.30 * lh, 0.16 * lw, 0.17 * lh, (66, 110, 220), 0.55),
                                      (0.16 * lw, 0.66 * lh, 0.22 * lw, 0.10 * lh, (255, 168, 150), 0.62),
                                      (0.26 * lw, 0.72 * lh, 0.26 * lw, 0.11 * lh, (255, 190, 120), 0.30)]:
        g = np.exp(-(((xx - bx) / sx) ** 2 + ((yy - by) / sy) ** 2))
        n += g[..., None] * np.array(col, dtype=np.float32) * amp
    neb = Image.fromarray(np.uint8(np.clip(n, 0, 255)), 'RGB').resize((LW, LH), Image.Resampling.BICUBIC)
    neb_arr = np.asarray(neb, dtype=np.float32)
    arr = 255.0 - (255.0 - arr) * (255.0 - neb_arr) / 255.0
    img = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), 'RGB').convert('RGBA')

    # ---- stars (static base)
    stars, _ = star_fields()
    ov = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for st in stars:
        x, y, r = st['x'] * S, st['y'] * S, st['r'] * S
        col = st['color']
        if st['r'] >= 2.0:
            rr = r * 2.6
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=col + (26,))
        d.ellipse([x - r, y - r, x + r, y + r], fill=col + (st['alpha'],))
    # extra micro dust
    rng = random.Random(77)
    for _ in range(260):
        x, y = rng.uniform(0, LW), rng.uniform(0, LH * 0.68)
        if ((x / S - 330) ** 2 + (y / S - 225) ** 2) < 180 ** 2:
            continue
        rr = rng.uniform(0.7, 1.6) * S
        a = rng.randint(40, 120)
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(220, 230, 255, a))
    img.alpha_composite(ov)

    # ---- moon halo + disc (design coords 330,225)
    mx, my = 330 * S, 225 * S
    paste_center(img, radial_rgba(int(720 * S), (255, 221, 168), peak=120, power=2.3), mx, my)
    paste_center(img, radial_rgba(int(360 * S), (255, 240, 200), peak=150, power=2.0), mx, my)
    ov = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    mr = 86 * S
    d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=(255, 245, 210, 255))
    # subtle crescent shading
    d.ellipse([mx - mr * 1.02, my - mr * 0.95, mx + mr * 0.85, my + mr * 0.92], fill=(255, 250, 226, 255))
    # craters
    for dx, dy, rr, aa in [(-25, -18, 13, 42), (20, 24, 17, 34), (26, -25, 8, 36), (-32, 27, 10, 30), (2, -36, 6, 26), (-4, 44, 7, 22)]:
        cx, cy, r = mx + dx * S, my + dy * S, rr * S
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(214, 180, 126, aa))
    img.alpha_composite(ov)

    # ---- faint top vignette to deepen sky
    vig = Image.new('L', (LW, LH), 0)
    va = np.asarray(vgrad_arr(LW, LH, [(0.0, '#000000'), (0.22, '#FFFFFF'), (1.0, '#FFFFFF')]))[..., 0]
    top = Image.fromarray(np.uint8(np.clip(np.asarray(Image.fromarray(va).resize((LW, LH)), dtype=np.float32) * 0.5 + 0, 0, 255)))
    dark = Image.new('RGBA', (LW, LH), (2, 6, 24, 0))
    dark.putalpha(Image.eval(top, lambda v: int(v * 0.34)))
    img = Image.alpha_composite(img, dark)
    img.convert('RGB').save(path, optimize=True)


def _ridge_polygon(ys, bottom=H):
    pts = [(float(x) * S, float(y) * S) for x, y in ys]
    pts += [(W * S, bottom * S), (0, bottom * S)]
    return pts


def _fill_polygon_gradient(layer, pts, y_top, y_bottom, c_top, c_bottom):
    mask = Image.new('L', (LW, LH), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    grad = vgrad_arr(LW, LH, [(0.0, c_top), (1.0, c_bottom)])
    # concentrate gradient between y_top/y_bottom
    ys = np.linspace(0, H - 1, LH, dtype=np.float32)
    k = np.clip((ys - y_top) / max(1.0, y_bottom - y_top), 0, 1)[:, None, None]
    top = np.array(hx(c_top), dtype=np.float32)
    bot = np.array(hx(c_bottom), dtype=np.float32)
    col = top[None, None, :] * (1 - k) + bot[None, None, :] * k
    col = np.broadcast_to(col, (LH, LW, 3)).astype(np.uint8)
    grad_img = Image.fromarray(col, 'RGB').convert('RGBA')
    layer.paste(grad_img, (0, 0), mask)


def build_far(path):
    img = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    xs = np.linspace(0, W, 360)
    # warm horizon mist band behind mountains
    mist = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    md = ImageDraw.Draw(mist)
    md.rectangle([0, 520 * S, LW, 760 * S], fill=(255, 164, 150, 16))
    mist = mist.filter(ImageFilter.GaussianBlur(40 * S))
    img.alpha_composite(mist)
    y_far = 566 - 48 * np.exp(-((xs - 430) / 160) ** 2) - 78 * np.exp(-((xs - 1170) / 210) ** 2) - 52 * np.exp(-((xs - 1690) / 150) ** 2) + 15 * np.sin(xs / 130 + 0.5) + 8 * np.sin(xs / 46)
    _fill_polygon_gradient(img, _ridge_polygon(list(zip(xs, y_far))), 460, 690, '#6A7CCB', '#33458F')
    y_near = 616 - 36 * np.exp(-((xs - 280) / 190) ** 2) - 62 * np.exp(-((xs - 930) / 210) ** 2) - 46 * np.exp(-((xs - 1580) / 190) ** 2) + 13 * np.sin(xs / 110 + 1.2) + 6 * np.sin(xs / 39)
    _fill_polygon_gradient(img, _ridge_polygon(list(zip(xs, y_near))), 520, 760, '#3A4C99', '#1C2A61')
    # rim light along ridges
    ov = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for ys, col in ((y_far, (186, 196, 255, 80)), (y_near, (150, 168, 255, 70))):
        pts = [(float(x) * S, float(y) * S) for x, y in zip(xs, ys)]
        d.line(pts, fill=col, width=max(2, int(1.6 * S)), joint='curve')
    img.alpha_composite(ov)
    img.save(path, optimize=True)


def _hill_y(x):
    return 708 + 18 * math.sin(x / 310 + 0.4) + 7 * math.sin(x / 113)


def _draw_pine(d, x, base_y, h, w, fill):
    x, base_y, h, w = x * S, base_y * S, h * S, w * S
    for i, (kk, ww) in enumerate([(1.0, 1.0), (0.72, 0.78), (0.45, 0.55)]):
        top = base_y - h * kk
        bot = base_y - h * kk * 0.32
        hw = w * ww / 2
        d.polygon([(x, top), (x - hw, bot), (x + hw, bot)], fill=fill)
    d.rectangle([x - 2.2 * S, base_y - 2 * S, x + 2.2 * S, base_y + 5 * S], fill=(9, 16, 40, 255))


def _round_rect(d, box, r, **kw):
    d.rounded_rectangle(box, radius=r, **kw)


def _draw_house(d, x, base_y, w, h, roof_h, col_wall, col_roof, windows, glow):
    x, base_y, w, h, roof_h = x * S, base_y * S, w * S, h * S, roof_h * S
    d.rectangle([x - w / 2, base_y - h, x + w / 2, base_y], fill=col_wall)
    d.polygon([(x, base_y - h - roof_h), (x - w / 2 - 6 * S, base_y - h + 2 * S), (x + w / 2 + 6 * S, base_y - h + 2 * S)], fill=col_roof)
    # chimney
    d.rectangle([x + w * 0.20, base_y - h - roof_h * 0.92, x + w * 0.20 + 7 * S, base_y - h - roof_h * 0.35], fill=(10, 17, 42, 255))
    for wi, (wx, wy, ww, hh) in enumerate(windows):
        bx, by = x + wx * w, base_y - h * 0.58 + wy * h
        ww2, hh2 = ww * w, hh * h
        d.rectangle([bx - ww2 / 2, by - hh2 / 2, bx + ww2 / 2, by + hh2 / 2], fill=(255, 208, 120, 255))
        gx, gy = bx, by
        glow.append((gx / S, gy / S, max(ww2, hh2) * 2.7))


def build_mid(path):
    img = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    xs = np.linspace(0, W, 400)
    ys = np.array([_hill_y(float(x)) for x in xs])
    _fill_polygon_gradient(img, _ridge_polygon(list(zip(xs, ys))), 680, 1000, '#1F3270', '#0F1A44')
    ov = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.line([(float(x) * S, float(y) * S) for x, y in zip(xs, ys)], fill=(110, 138, 235, 70), width=max(2, int(1.5 * S)), joint='curve')

    # ---- pines around the village
    for x, h, w in [(576, 88, 54), (598, 122, 66), (622, 70, 44), (918, 110, 58), (942, 78, 46), (962, 126, 62), (1330, 64, 42), (1360, 88, 52), (1400, 56, 38)]:
        _draw_pine(d, x, _hill_y(x) + 6, h, w, (12, 30, 38, 255))

    # ---- village (warm windows + soft glow)
    glow = []
    houses = [
        (640, 54, 36, 22, [( -0.26, 0.0, 0.16, 0.34), (0.26, 0.0, 0.16, 0.34)]),
        (706, 76, 44, 26, [(-0.28, 0.0, 0.14, 0.3), (0.0, 0.0, 0.14, 0.3), (0.28, 0.0, 0.14, 0.3)]),
        (780, 60, 38, 23, [(-0.26, 0.0, 0.15, 0.32), (0.26, 0.0, 0.15, 0.32)]),
        (838, 44, 30, 18, [(-0.25, 0.0, 0.16, 0.34), (0.25, 0.0, 0.16, 0.34)]),
        (884, 38, 26, 16, [(-0.22, 0.0, 0.16, 0.34), (0.24, 0.0, 0.16, 0.34)]),
        (1090, 34, 24, 15, [(-0.22, 0.0, 0.18, 0.34)]),
        (1130, 46, 29, 18, [(-0.25, 0.0, 0.16, 0.34), (0.25, 0.0, 0.16, 0.34)]),
    ]
    for x, w, h, rh, wins in houses:
        by = _hill_y(x) + 7
        _draw_house(d, x, by, w, h, rh, (27, 40, 86, 255), (9, 16, 40, 255), wins, glow)
    # a tiny church/tower for silhouette interest
    tx, ty = 742, _hill_y(742) + 7
    d.rectangle([tx * S - 10 * S, (ty - 72) * S, tx * S + 10 * S, ty * S], fill=(25, 37, 80, 255))
    d.polygon([((tx) * S, (ty - 106) * S), ((tx - 14) * S, (ty - 70) * S), ((tx + 14) * S, (ty - 70) * S)], fill=(9, 16, 40, 255))
    d.rectangle([tx * S - 3 * S, (ty - 46) * S, tx * S + 3 * S, (ty - 36) * S], fill=(255, 208, 120, 255))

    # soft window glow overlay
    glow_img = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_img)
    for gx, gy, r in glow:
        rr = r * S
        gd.ellipse([gx * S - rr, gy * S - rr, gx * S + rr, gy * S + rr], fill=(255, 180, 90, 48))
    glow_img = glow_img.filter(ImageFilter.GaussianBlur(9 * S))
    img.alpha_composite(ov)
    img.alpha_composite(glow_img)

    # crisp windows on top
    ov2 = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d2 = ImageDraw.Draw(ov2)
    for x, w, h, rh, wins in houses:
        by = _hill_y(x) + 7
        for wx, wy, ww, hh in wins:
            bx, byy = (x + wx * w) * S, (by - h * 0.58 + wy * h) * S
            ww2, hh2 = ww * w * S, hh * h * S
            d2.rectangle([bx - ww2 / 2, byy - hh2 / 2, bx + ww2 / 2, byy + hh2 / 2], fill=(255, 216, 130, 255))
    img.alpha_composite(ov2)

    # ---- lake in the valley
    lake_pts = [(690, 920), (760, 858), (900, 820), (1100, 818), (1260, 842), (1380, 890), (1410, 948), (1170, 1010), (820, 1006), (700, 968)]
    lake_mask = Image.new('L', (LW, LH), 0)
    ImageDraw.Draw(lake_mask).polygon([(x * S, y * S) for x, y in lake_pts], fill=255)
    grad = vgrad_arr(LW, LH, [(0.0, '#3859A8'), (0.55, '#263F86'), (0.80, '#152A68')])
    # gradient confined to lake vertical range
    ys_l = np.linspace(0, H - 1, LH)[:, None]
    k = np.clip((ys_l - 815) / (1010 - 815), 0, 1)
    topc, botc = np.array(hx('#5578C7'), np.float32), np.array(hx('#14255C'), np.float32)
    grad = (topc[None, None, :] * (1 - k[:, :, None]) + botc[None, None, :] * k[:, :, None])
    grad = np.broadcast_to(grad, (LH, LW, 3)).astype(np.uint8)
    lake = Image.fromarray(grad, 'RGB').convert('RGBA')
    img.paste(lake, (0, 0), lake_mask)

    # lake reflections & glints
    ov3 = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d3 = ImageDraw.Draw(ov3)
    rng = random.Random(91)
    for _ in range(70):
        gx = rng.uniform(745, 1340)
        gy = rng.uniform(838, 992)
        # narrow ellipse lake mask
        if ((gx - 1055) / 355) ** 2 + ((gy - 908) / 84) ** 2 > 0.93:
            continue
        gw = rng.uniform(10, 54)
        gh = rng.uniform(1.2, 3.4)
        col = rng.choice([(210, 190, 255), (173, 208, 255), (255, 226, 170), (255, 180, 210)])
        d3.ellipse([(gx - gw) * S, (gy - gh) * S, (gx + gw) * S, (gy + gh) * S], fill=col + (rng.randint(35, 110),))
    img.alpha_composite(ov3)
    # reeds at lake edges
    ov4 = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d4 = ImageDraw.Draw(ov4)
    for base_x in list(range(684, 760, 7)) + list(range(1310, 1415, 7)):
        by = 947 + rng.uniform(-8, 8)
        ln = rng.uniform(24, 52)
        col = (12, 34, 42, 255) if rng.random() < 0.6 else (24, 48, 68, 255)
        d4.line([(base_x * S, by * S), ((base_x + rng.uniform(-8, 8)) * S, (by - ln) * S)], fill=col, width=max(2, int(2.0 * S)))
    img.alpha_composite(ov4)
    img.save(path, optimize=True)


def _draw_flower(d, cx, base_y, height, r, petal, center_col, stem_col, rng):
    """Draw a simple daisy silhouette (coords in design units)."""
    # curved stem (quadratic)
    ctrl_x = cx + rng.uniform(-8, 8)
    pts = []
    for i in range(9):
        k = i / 8.0
        x = (1 - k) ** 2 * cx + 2 * (1 - k) * k * ctrl_x + k * k * (cx + rng.uniform(-2, 2))
        y = (1 - k) * base_y + k * (base_y - height)
        pts.append((x * S, y * S))
    d.line(pts, fill=stem_col, width=max(2, int(r * 0.22 * S)))
    # leaf
    lx = (cx + ctrl_x) * 0.5 + 4
    ly = base_y - height * 0.42
    d.ellipse([(lx - 9) * S, (ly - 4) * S, (lx + 7) * S, (ly + 3) * S], fill=(20, 58, 48, 255))
    fx, fy = cx + (pts[-1][0] / S - cx), base_y - height
    # petals
    n = 6 if r < 9 else 7
    rot0 = rng.uniform(0, 360)
    for i in range(n):
        ang = math.radians(rot0 + i * 360.0 / n)
        px = fx + math.cos(ang) * r * 0.62
        py = fy + math.sin(ang) * r * 0.50
        d.ellipse([(px - r * 0.50) * S, (py - r * 0.42) * S, (px + r * 0.50) * S, (py + r * 0.42) * S], fill=petal + (rng.randint(200, 245),))
    d.ellipse([(fx - r * 0.34) * S, (fy - r * 0.30) * S, (fx + r * 0.34) * S, (fy + r * 0.30) * S], fill=center_col + (255,))


def build_foreground(path):
    img = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    xs = np.linspace(0, W, 500)
    ys = 938 - 76 * np.exp(-((xs - 80) / 300) ** 2) - 58 * np.exp(-((xs - 1870) / 280) ** 2) + 14 * np.sin(xs / 260 + 0.8)
    _fill_polygon_gradient(img, _ridge_polygon(list(zip(xs, ys))), 850, 1080, '#152650', '#050B1D')
    # rim
    ov = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.line([(float(x) * S, float(y) * S) for x, y in zip(xs, ys)], fill=(92, 120, 218, 70), width=max(2, int(1.6 * S)), joint='curve')
    rng = random.Random(7331)
    # grass blades
    for _ in range(520):
        x = rng.uniform(0, W)
        base = float(np.interp(x, xs, ys)) + rng.uniform(0, 16)
        h = rng.uniform(8, 34)
        lean = rng.uniform(-9, 9)
        col = rng.choice([(30, 48, 96, 200), (22, 38, 78, 210), (50, 76, 136, 170), (44, 68, 104, 170)])
        d.line([(x * S, base * S), ((x + lean * 0.4) * S, (base - h * 0.55) * S), ((x + lean) * S, (base - h) * S)], fill=col, width=max(1, int(rng.uniform(1.0, 2.2) * S)), joint='curve')
    img.alpha_composite(ov)
    # flowers on dark slope
    fl = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fl)
    flower_palettes = [((255, 224, 170), (255, 168, 96)), ((255, 172, 208), (255, 232, 160)), ((190, 170, 255), (255, 230, 150)),
                       ((145, 205, 255), (255, 236, 170)), ((255, 206, 226), (255, 240, 170)), ((255, 238, 196), (255, 170, 100))]
    clusters = [(120, 420, 12), (1490, 1800, 13), (760, 1230, 6), (1290, 1480, 4)]
    for lo, hi, count in clusters:
        for _ in range(count):
            cx = rng.uniform(lo, hi)
            base = float(np.interp(cx, xs, ys)) + rng.uniform(3, 18)
            height = rng.uniform(34, 96)
            r = rng.uniform(7, 14)
            petal, center = rng.choice(flower_palettes)
            _draw_flower(fd, cx, base, height, r, petal, center, rng.choice([(24, 70, 58, 230), (38, 84, 64, 220)]), rng)
            # soft glow behind flower head
            pass
    img.alpha_composite(fl)
    # soft glow overlay on flowers (very subtle)
    glow = fl.filter(ImageFilter.GaussianBlur(10 * S))
    glow.putalpha(glow.getchannel('A').point(lambda v: int(v * 0.28)))
    img.alpha_composite(glow)
    img.save(path, optimize=True)


def build_clouds(path):
    img = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    rng = random.Random(404)
    specs = [(280, 492, 420, 92, 64, (214, 205, 255)), (620, 126, 250, 60, 54, (205, 202, 255)),
             (1470, 180, 340, 78, 58, (214, 206, 255)), (1650, 552, 410, 86, 68, (246, 198, 226)),
             (900, 588, 380, 70, 55, (238, 188, 224)), (1250, 548, 250, 56, 46, (210, 200, 250))]
    for cx, cy, w, h, alpha, col in specs:
        temp = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
        d = ImageDraw.Draw(temp)
        for _ in range(16):
            ex = cx + rng.uniform(-w / 2, w / 2)
            ey = cy + rng.uniform(-h * 0.28, h * 0.22)
            ew = rng.uniform(w * 0.16, w * 0.44)
            eh = rng.uniform(h * 0.32, h * 0.72)
            d.ellipse([(ex - ew / 2) * S, (ey - eh / 2) * S, (ex + ew / 2) * S, (ey + eh / 2) * S], fill=col + (alpha,))
        temp = temp.filter(ImageFilter.GaussianBlur(10 * S))
        img.alpha_composite(temp)
    img.save(path, optimize=True)


# --------------------------------------------------------------------------
# Sprites
# --------------------------------------------------------------------------

def _star_mask(size, R, ss=2, n=5):
    c = size * ss / 2.0
    R2 = R * ss
    r2 = R2 * 0.50
    pts = []
    for i in range(2 * n):
        ang = -math.pi / 2 + i * math.pi / n
        rr = R2 if i % 2 == 0 else r2
        pts.append((c + rr * math.cos(ang), c + rr * math.sin(ang)))
    mask = Image.new('L', (size * ss, size * ss), 0)
    d = ImageDraw.Draw(mask)
    d.polygon(pts, fill=255)
    for i, (px, py) in enumerate(pts):
        rr = R2 * (0.12 if i % 2 == 0 else 0.095)
        d.ellipse([px - rr, py - rr, px + rr, py + rr], fill=255)
    d.ellipse([c - r2 * 0.98, c - r2 * 0.98, c + r2 * 0.98, c + r2 * 0.98], fill=255)
    return mask.resize((size, size), Image.Resampling.LANCZOS)


def _gradient_fill(size, cols, center=None):
    """cols: (light, mid, dark); radial-ish light from top-left."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    if center is None:
        center = (size * 0.40, size * 0.34)
    nx = (xx - center[0]) / (size * 0.62)
    ny = (yy - center[1]) / (size * 0.62)
    t = np.clip(np.sqrt(nx * nx + ny * ny), 0, 1)
    # light -> mid at .55 -> dark
    t1 = np.clip(t / 0.55, 0, 1)[..., None]
    t2 = np.clip((t - 0.55) / 0.45, 0, 1)[..., None]
    c_light = np.array(hx(cols[0]) if isinstance(cols[0], str) else cols[0], dtype=np.float32)
    c_mid = np.array(hx(cols[1]) if isinstance(cols[1], str) else cols[1], dtype=np.float32)
    c_dark = np.array(hx(cols[2]) if isinstance(cols[2], str) else cols[2], dtype=np.float32)
    rgb = c_light[None, None, :] * (1 - t1) + c_mid[None, None, :] * t1
    rgb = rgb * (1 - t2) + c_dark[None, None, :] * t2
    return Image.fromarray(np.uint8(np.clip(rgb + 0.5, 0, 255)), 'RGB')


def _closed_eye(d, ex, ey, er, color, width, up=False):
    if not up:
        # closed eye: gentle U shape
        d.arc([ex - er * 1.15, ey - er * 0.85, ex + er * 1.15, ey + er * 0.85], 15, 165, fill=color, width=width)
    else:
        # happy/sleepy upward arc
        d.arc([ex - er * 1.15, ey - er * 0.95, ex + er * 1.15, ey + er * 0.95], 195, 345, fill=color, width=width)


def _open_eye(d, ex, ey, er, iris=(54, 34, 76, 255), highlight=(255, 255, 255, 255)):
    d.ellipse([ex - er, ey - er * 1.12, ex + er, ey + er * 1.12], fill=iris)
    # warm lower iris glow
    d.ellipse([ex - er * 0.62, ey - er * 0.1, ex + er * 0.62, ey + er * 0.86], fill=(116, 68, 128, 150))
    # highlights
    d.ellipse([ex - er * 0.52, ey - er * 0.78, ex - er * 0.08, ey - er * 0.28], fill=highlight)
    d.ellipse([ex + er * 0.16, ey + er * 0.14, ex + er * 0.44, ey + er * 0.46], fill=(255, 255, 255, 190))


def build_star_sprite(expr, size=420, R=118, colors=('#FFF2A8', '#FFD05A', '#F29A2E'), arms=True):
    mask = _star_mask(size, R)
    grad = _gradient_fill(size, colors)
    body = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    body.paste(grad, (0, 0), mask)
    # rim light + inner shadow for volume
    c = size / 2.0
    rim = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim)
    # glossy top-left highlight band
    rd.arc([c - R * 0.60, c - R * 0.62, c + R * 0.46, c + R * 0.42], 198, 288, fill=(255, 252, 225, 120), width=max(3, int(R * 0.05)))
    body.alpha_composite(Image.composite(rim, Image.new('RGBA', (size, size), (0, 0, 0, 0)), mask))
    # softer bottom-right shade
    shade = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    sd.arc([c - R * 0.7, c - R * 0.6, c + R * 0.86, c + R * 0.86], 8, 96, fill=(150, 78, 20, 60), width=max(4, int(R * 0.08)))
    body.alpha_composite(Image.composite(shade, Image.new('RGBA', (size, size), (0, 0, 0, 0)), mask))
    # arms behind body
    if arms:
        arm_layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        ad = ImageDraw.Draw(arm_layer)
        lw_outer, lw_inner = max(4, int(R * 0.105)), max(3, int(R * 0.072))
        for side in (-1, 1):
            p0 = (c + side * R * 0.42, c + R * 0.31)
            p1 = (c + side * R * 0.72, c + R * 0.27)
            p2 = (c + side * R * 0.93, c + R * 0.10)
            ad.line([p0, p1, p2], fill=(198, 112, 26, 255), width=lw_outer, joint='curve')
            ad.line([p0, p1, p2], fill=(255, 201, 92, 255), width=lw_inner, joint='curve')
            hx_, hy_, hr = p2[0], p2[1], R * 0.115
            ad.ellipse([hx_ - hr, hy_ - hr, hx_ + hr, hy_ + hr], fill=(198, 112, 26, 255))
            ad.ellipse([hx_ - hr + 2, hy_ - hr + 2, hx_ + hr - 2, hy_ + hr - 2], fill=(255, 222, 162, 255))
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        out.alpha_composite(arm_layer)
        out.alpha_composite(body)
        body = out

    # face overlay
    face = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    fd = ImageDraw.Draw(face)
    ex = R * 0.205
    ey = c - R * 0.005
    er = R * 0.100
    # cheeks
    for side in (-1, 1):
        fd.ellipse([c + side * R * 0.34 - R * 0.105, c + R * 0.16 - R * 0.060, c + side * R * 0.34 + R * 0.105, c + R * 0.16 + R * 0.060], fill=(255, 120, 128, 105))
    eye_w = max(3, int(R * 0.035))
    iris = (58, 32, 76, 255)
    mouth_dark = (112, 38, 58, 255)
    tongue = (255, 128, 146, 255)
    if expr == 'normal':
        _open_eye(fd, c - ex, ey, er, iris)
        _open_eye(fd, c + ex, ey, er, iris)
        fd.arc([c - R * 0.15, c + R * 0.14, c + R * 0.15, c + R * 0.34], 18, 162, fill=mouth_dark, width=eye_w)
    elif expr == 'blink':
        _closed_eye(fd, c - ex, ey + R * 0.01, er, iris, eye_w, up=False)
        _closed_eye(fd, c + ex, ey + R * 0.01, er, iris, eye_w, up=False)
        fd.arc([c - R * 0.13, c + R * 0.16, c + R * 0.13, c + R * 0.32], 20, 160, fill=mouth_dark, width=eye_w)
    elif expr == 'wink':
        _closed_eye(fd, c - ex, ey + R * 0.01, er, iris, eye_w, up=False)
        _open_eye(fd, c + ex, ey, er, iris)
        fd.arc([c - R * 0.12, c + R * 0.17, c + R * 0.17, c + R * 0.37], 15, 160, fill=mouth_dark, width=eye_w)
    elif expr in ('sing', 'sing2'):
        _open_eye(fd, c - ex, ey, er, iris)
        _open_eye(fd, c + ex, ey, er, iris)
        mr = R * (0.105 if expr == 'sing' else 0.135)
        my = c + R * 0.275
        fd.ellipse([c - mr * 1.05, my - mr * 0.88, c + mr * 1.05, my + mr * 0.98], fill=mouth_dark)
        fd.ellipse([c - mr * 0.62, my + mr * 0.25, c + mr * 0.62, my + mr * 0.88], fill=tongue)
    elif expr == 'happy':
        _closed_eye(fd, c - ex, ey + R * 0.005, er, iris, eye_w, up=True)
        _closed_eye(fd, c + ex, ey + R * 0.005, er, iris, eye_w, up=True)
        fd.chord if False else None
        fd.ellipse([c - R * 0.13, c + R * 0.17, c + R * 0.13, c + R * 0.36], fill=mouth_dark)
        fd.ellipse([c - R * 0.07, c + R * 0.27, c + R * 0.07, c + R * 0.355], fill=tongue)
    elif expr == 'sleep':
        _closed_eye(fd, c - ex, ey + R * 0.02, er, iris, eye_w, up=False)
        _closed_eye(fd, c + ex, ey + R * 0.02, er, iris, eye_w, up=False)
        fd.ellipse([c - R * 0.055, c + R * 0.22, c + R * 0.055, c + R * 0.32], fill=mouth_dark)
    body.alpha_composite(face)
    return body


def build_friend_sprite(color_hex, expr, size=170, R=55):
    cols = (lighten(hx(color_hex), 0.55), hx(color_hex), darken(hx(color_hex), 0.30))
    mask = _star_mask(size, R)
    grad = _gradient_fill(size, cols)
    body = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    body.paste(grad, (0, 0), mask)
    face = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(face)
    c = size / 2.0
    ex, ey, er = R * 0.21, c, R * 0.118
    iris = (38, 26, 70, 255)
    w = max(2, int(R * 0.070))
    if expr == 'open':
        _open_eye(d, c - ex, ey, er, iris)
        _open_eye(d, c + ex, ey, er, iris)
        d.arc([c - R * 0.13, c + R * 0.14, c + R * 0.13, c + R * 0.31], 20, 160, fill=iris, width=w)
    elif expr == 'blink':
        _closed_eye(d, c - ex, ey, er, iris, w, up=False)
        _closed_eye(d, c + ex, ey, er, iris, w, up=False)
        d.arc([c - R * 0.12, c + R * 0.15, c + R * 0.12, c + R * 0.30], 20, 160, fill=iris, width=w)
    elif expr == 'wink':
        _closed_eye(d, c - ex, ey, er, iris, w, up=False)
        _open_eye(d, c + ex, ey, er, iris)
        d.arc([c - R * 0.12, c + R * 0.15, c + R * 0.12, c + R * 0.30], 20, 160, fill=iris, width=w)
    elif expr == 'happy':
        _closed_eye(d, c - ex, ey, er, iris, w, up=True)
        _closed_eye(d, c + ex, ey, er, iris, w, up=True)
        d.ellipse([c - R * 0.10, c + R * 0.17, c + R * 0.10, c + R * 0.31], fill=iris)
    # cheeks
    for side in (-1, 1):
        d.ellipse([c + side * R * 0.34 - R * 0.10, c + R * 0.16 - R * 0.06, c + side * R * 0.34 + R * 0.10, c + R * 0.16 + R * 0.06], fill=(255, 255, 255, 55))
    body.alpha_composite(face)
    return body


def build_note_sprite(color_hex, kind=1, size=170):
    col = hx(color_hex)
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    base = lighten(col, 0.25)
    outline = darken(col, 0.45)
    # glow underlay
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    if kind == 1:
        gd.ellipse([28, 98, 90, 140], fill=col + (180,))
        gd.ellipse([98, 84, 160, 126], fill=col + (180,))
        gd.rectangle([72, 30, 82, 122], fill=col + (180,))
        gd.rectangle([140, 16, 150, 108], fill=col + (180,))
        gd.polygon([(72, 30), (150, 16), (150, 38), (72, 52)], fill=col + (180,))
    else:
        gd.ellipse([52, 100, 118, 144], fill=col + (180,))
        gd.rectangle([104, 22, 116, 124], fill=col + (180,))
        gd.polygon([(104, 22), (150, 40), (150, 64), (104, 44)], fill=col + (180,))
    glow = glow.filter(ImageFilter.GaussianBlur(9))
    img.alpha_composite(glow)
    if kind == 1:
        # outline + fill for two heads
        for cx0 in (62, 132):
            d.ellipse([cx0 - 31, 100, cx0 + 29, 140], fill=outline)
            d.ellipse([cx0 - 27, 102, cx0 + 25, 136], fill=base)
        d.rectangle([68, 24, 84, 122], fill=outline)
        d.rectangle([72, 28, 80, 120], fill=base)
        d.rectangle([136, 10, 152, 108], fill=outline)
        d.rectangle([140, 14, 148, 106], fill=base)
        d.polygon([(68, 24), (152, 10), (152, 38), (68, 54)], fill=outline)
        d.polygon([(72, 29), (148, 16), (148, 33), (72, 47)], fill=base)
        d.ellipse([36, 107, 48, 115], fill=(255, 255, 255, 150))
        d.ellipse([106, 93, 118, 101], fill=(255, 255, 255, 150))
    else:
        d.ellipse([54, 98, 114, 142], fill=outline)
        d.ellipse([58, 101, 111, 138], fill=base)
        d.rectangle([96, 20, 112, 122], fill=outline)
        d.rectangle([100, 24, 108, 120], fill=base)
        d.polygon([(96, 20), (150, 40), (150, 68), (96, 48)], fill=outline)
        d.polygon([(100, 26), (146, 44), (146, 60), (100, 43)], fill=base)
        d.ellipse([64, 106, 78, 115], fill=(255, 255, 255, 150))
    return img


def build_sparkle_sprite(color_hex, size=120):
    col = hx(color_hex)
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    glow = radial_rgba(size, lighten(col, 0.35), peak=170, power=2.0)
    img.alpha_composite(glow)
    d = ImageDraw.Draw(img)
    c = size / 2.0
    R = size * 0.36
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        rr = R if i % 2 == 0 else R * 0.16
        pts.append((c + rr * math.cos(ang), c + rr * math.sin(ang)))
    d.polygon(pts, fill=lighten(col, 0.55) + (255,))
    d.ellipse([c - R * 0.12, c - R * 0.12, c + R * 0.12, c + R * 0.12], fill=(255, 255, 255, 255))
    return img


def build_shooting_sprite():
    w_, h_ = 560, 130
    img = Image.new('RGBA', (w_, h_), (0, 0, 0, 0))
    arr = np.zeros((h_, w_, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:h_, 0:w_].astype(np.float32)
    # head at x=486,y=65; trail extends left, curves slightly
    cy = 65
    headx = 490.0
    # tapered tail: distance from head along x; half-thickness grows then shrinks
    u = np.clip((headx - xx) / 430.0, 0, 1)
    yc = cy + 10.0 * u * u
    half = 1.2 + 10.0 * np.clip(np.sin(np.clip(u * 1.05, 0, 1) * math.pi), 0, 1) ** 0.7
    prof = np.exp(-((yy - yc) / half) ** 2) * np.clip(1 - u, 0, 1) ** 1.5
    # colors: warm white near head to lavender tail
    col_head = np.array([255, 244, 190], np.float32)
    col_tail = np.array([180, 170, 255], np.float32)
    k = np.clip(u * 1.2, 0, 1)[..., None]
    rgb = col_head[None, None, :] * (1 - k) + col_tail[None, None, :] * k
    arr[..., :3] = rgb
    arr[..., 3] = np.clip(prof * 235, 0, 255)
    trail = Image.fromarray(np.uint8(arr), 'RGBA')
    glow = trail.filter(ImageFilter.GaussianBlur(7))
    img.alpha_composite(glow)
    img.alpha_composite(trail)
    spark = build_sparkle_sprite('#FFF3B8', 96)
    img.alpha_composite(spark, (int(headx - 48), int(cy - 48)))
    return img


def build_text_title(text):
    w_, h_ = 1100, 360
    font = ImageFont.truetype(FONT_KAI, 180)
    mask = Image.new('L', (w_, h_), 0)
    md = ImageDraw.Draw(mask)
    bbox = md.textbbox((0, 0), text, font=font, stroke_width=0)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx, ty = (w_ - tw) / 2 - bbox[0], (h_ - th) / 2 - bbox[1] - 8
    md.text((tx, ty), text, font=font, fill=255, stroke_width=0)
    # gradient fill
    grad = vgrad_arr(w_, h_, [(0.18, '#FFF6CC'), (0.45, '#FFE390'), (0.75, '#FFC857'), (0.90, '#FFA94A')])
    fill = Image.fromarray(np.uint8(grad), 'RGB').convert('RGBA')
    fill.putalpha(mask)
    # glow
    glow = Image.new('RGBA', (w_, h_), (0, 0, 0, 0))
    gm = mask.filter(ImageFilter.GaussianBlur(18))
    glow.putalpha(gm.point(lambda v: int(v * 0.80)))
    glow_rgb = Image.new('RGBA', (w_, h_), (255, 196, 92, 255))
    glow_rgb.putalpha(glow.getchannel('A'))
    # outline / shadow
    shadow = Image.new('RGBA', (w_, h_), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.text((tx + 4, ty + 8), text, font=font, fill=(5, 10, 32, 220), stroke_width=4, stroke_fill=(5, 10, 32, 220))
    outline = Image.new('RGBA', (w_, h_), (0, 0, 0, 0))
    od = ImageDraw.Draw(outline)
    od.text((tx, ty), text, font=font, fill=(86, 42, 10, 255), stroke_width=5, stroke_fill=(86, 42, 10, 255))
    out = Image.new('RGBA', (w_, h_), (0, 0, 0, 0))
    out.alpha_composite(glow_rgb)
    out.alpha_composite(shadow)
    out.alpha_composite(outline)
    out.alpha_composite(fill)
    # small sparkles around title
    for (sx, sy, sz, col) in [(150, 120, 50, '#FFE9A8'), (930, 90, 40, '#BFE7FF'), (990, 265, 32, '#FFC6E6'), (120, 255, 28, '#FFF0B8')]:
        sp = build_sparkle_sprite(col, 96).resize((sz, sz), Image.Resampling.LANCZOS)
        _comp_at(out, sp, sx - sz / 2, sy - sz / 2, 0.85)
    return out


def build_subtitle_pill(w_, h_=104):
    img = Image.new('RGBA', (w_ + 40, h_ + 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([20, 16, w_ + 20, h_ + 16], radius=34, fill=(9, 17, 44, 208), outline=(255, 220, 140, 70), width=2)
    # subtle top highlight
    d.line([(48, 24), (w_ - 8, 24)], fill=(255, 255, 255, 26), width=2)
    return img


def build_all(outdir):
    os.makedirs(outdir, exist_ok=True)
    spr_dir = os.path.join(outdir, 'sprites')
    os.makedirs(spr_dir, exist_ok=True)
    build_sky(os.path.join(outdir, 'sky.png'))
    build_far(os.path.join(outdir, 'far.png'))
    build_mid(os.path.join(outdir, 'mid.png'))
    build_foreground(os.path.join(outdir, 'fore.png'))
    build_clouds(os.path.join(outdir, 'clouds.png'))

    # main star expressions
    for expr in ['normal', 'blink', 'wink', 'sing', 'sing2', 'happy', 'sleep']:
        build_star_sprite(expr).save(os.path.join(spr_dir, f'star_{expr}.png'))
    # halo
    radial_rgba(620, (255, 224, 130), peak=170, power=2.1).save(os.path.join(spr_dir, 'halo_gold.png'))
    radial_rgba(260, (255, 226, 150), peak=150, power=2.0).save(os.path.join(spr_dir, 'glow_small.png'))
    radial_rgba(220, (255, 214, 140), peak=120, power=2.0).save(os.path.join(spr_dir, 'warm_glow.png'))
    radial_rgba(160, (215, 238, 255), peak=130, power=2.0).save(os.path.join(spr_dir, 'star_glow_white.png'))
    # friends
    for i, col in enumerate(PALETTE['pastel']):
        for expr in ['open', 'blink', 'wink', 'happy']:
            build_friend_sprite(col, expr).save(os.path.join(spr_dir, f'friend_{i}_{expr}.png'))
    # notes
    note_cols = ['#FFE28A', '#9CEFD0', '#B9B0FF', '#FFA9C4', '#8FE3FF']
    for i, col in enumerate(note_cols):
        for kind in (0, 1):
            build_note_sprite(col, kind).save(os.path.join(spr_dir, f'note_{i}_{kind}.png'))
    # sparkles
    for i, col in enumerate(['#FFF3B8', '#FFE9A8', '#FFC6E6', '#BFE7FF', '#D8C7FF']):
        build_sparkle_sprite(col, 120).save(os.path.join(spr_dir, f'spark_{i}.png'))
    build_shooting_sprite().save(os.path.join(spr_dir, 'shooting.png'))
    build_text_title('小星星').save(os.path.join(spr_dir, 'title_xiaoxingxing.png'))
    print('built star assets ->', outdir)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--outdir', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'starry_layers'))
    args = ap.parse_args()
    build_all(args.outdir)
