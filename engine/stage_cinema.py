# -*- coding: utf-8 -*-
"""小舞台 · 多场景舞台渲染（我的舞台 custom_stage 专用）。

把一张背景 + 一个角色，导演成一部有分幕、有镜头、有灯光、有表演的舞台动画：
  - 12 种分幕（晨光序曲/林间起舞/飞越云端/花丛合唱/午后旋舞/星夜漫游/
    彩虹巡游/云端合唱/萤火之舞/黄昏华尔兹/星河遨游/晚安尾声）
  - 每幕独立镜头（推拉/横摇/特写）、色调、粒子与角色表演
  - 幕间柔和淡入融合；顶部显示幕名小横幅
渲染在 960x540 内部画布完成，再由 ffmpeg 放大到 1920x1080。
"""
import bisect
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from stage_director import build_show, CN_NUM

W2, H2 = 960, 540
WD, HD = 1920.0, 1080.0


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def lerp(a, b, k):
    return a + (b - a) * k


def _radial(size, color, a_max, power=2.0):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    c = (size - 1) / 2.0
    r = np.sqrt((x - c) ** 2 + (y - c) ** 2) / c
    a = np.clip(1 - r, 0, 1) ** power * a_max
    arr = np.zeros((size, size, 4), dtype=np.uint8)
    arr[..., 0] = color[0]
    arr[..., 1] = color[1]
    arr[..., 2] = color[2]
    arr[..., 3] = np.clip(a, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, 'RGBA')


# 场景色调：gain / lift / contrast（LUT）+ 上下渐变的氛围光。
MOODS = {
    'dawn':      dict(gain=(1.05, 1.00, 0.96), lift=(0.025, 0.008, 0.020), contrast=1.02, top=(255, 192, 150, 46), bottom=(255, 232, 180, 25)),
    'bright':    dict(gain=(1.03, 1.03, 1.01), lift=(0.000, 0.000, 0.000), contrast=1.03, top=(255, 250, 220, 16), bottom=(200, 240, 255, 14)),
    'sky':       dict(gain=(0.93, 1.01, 1.10), lift=(0.000, 0.012, 0.025), contrast=1.04, top=(120, 190, 255, 42), bottom=(225, 246, 255, 12)),
    'warm':      dict(gain=(1.08, 1.02, 0.93), lift=(0.000, 0.000, 0.000), contrast=1.03, top=(255, 200, 140, 34), bottom=(255, 232, 172, 20)),
    'golden':    dict(gain=(1.12, 1.04, 0.84), lift=(0.015, 0.010, 0.000), contrast=1.06, top=(255, 170, 80, 54), bottom=(255, 226, 160, 30)),
    'night':     dict(gain=(0.52, 0.63, 0.95), lift=(0.015, 0.025, 0.070), contrast=1.08, top=(20, 30, 92, 68), bottom=(10, 18, 56, 28)),
    'twilight':  dict(gain=(0.72, 0.70, 1.02), lift=(0.035, 0.015, 0.060), contrast=1.04, top=(90, 45, 130, 62), bottom=(25, 25, 82, 30)),
    'sunset':    dict(gain=(1.12, 0.93, 0.82), lift=(0.010, 0.000, 0.000), contrast=1.05, top=(255, 120, 90, 50), bottom=(255, 190, 120, 28)),
    'mist':      dict(gain=(0.97, 1.03, 1.08), lift=(0.025, 0.028, 0.040), contrast=1.00, top=(225, 245, 255, 40), bottom=(205, 235, 250, 20)),
    'galaxy':    dict(gain=(0.45, 0.52, 1.06), lift=(0.025, 0.018, 0.095), contrast=1.10, top=(40, 25, 122, 72), bottom=(8, 10, 42, 32)),
    'finale':    dict(gain=(0.82, 0.82, 1.02), lift=(0.020, 0.020, 0.040), contrast=1.04, top=(50, 50, 132, 60), bottom=(255, 190, 130, 24)),
}


def _build_mood_assets():
    luts, overlays = {}, {}
    yy = np.linspace(0.0, 1.0, H2, dtype=np.float32)[:, None]
    for name, m in MOODS.items():
        table = []
        for ch in range(3):
            g = m['gain'][ch]
            lift = m['lift'][ch]
            con = m['contrast']
            for i in range(256):
                v = i / 255.0
                v = (v - 0.5) * con + 0.5
                v = v * g + lift
                table.append(int(round(clamp(v) * 255)))
        luts[name] = table
        top = np.array(m['top'], dtype=np.float32)
        bot = np.array(m['bottom'], dtype=np.float32)
        grad = top[None, None, :] * (1 - yy[..., None]) + bot[None, None, :] * yy[..., None]
        ov = np.broadcast_to(grad, (H2, W2, 4)).astype(np.uint8).copy()
        overlays[name] = Image.fromarray(ov, 'RGBA')
    return luts, overlays


def _build_cloud(seed, w=300, h=120):
    rng = random.Random(seed)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i in range(7):
        cx = w * (0.18 + 0.64 * i / 6.0) + rng.uniform(-10, 10)
        cy = h * (0.55 + rng.uniform(-0.10, 0.06))
        rw = rng.uniform(0.13, 0.21) * w
        rh = rng.uniform(0.16, 0.26) * h
        d.ellipse([cx - rw, cy - rh, cx + rw, cy + rh], fill=(255, 255, 255, rng.randint(150, 210)))
    for i in range(4):
        cx = w * (0.32 + 0.36 * i / 3.0)
        cy = h * 0.42
        rw, rh = w * 0.17, h * 0.22
        d.ellipse([cx - rw, cy - rh, cx + rw, cy + rh], fill=(255, 255, 255, 200))
    return im.filter(ImageFilter.GaussianBlur(5))


class CinemaDirector:
    """负责「我的舞台」的分幕渲染；Stage 负责 UI/字幕/编码。"""

    def __init__(self, stage, plan):
        import render_m1 as rm
        self.stage = stage
        self.rm = rm
        self.plan = plan
        self.lvl = stage.lvl
        self.luts, self.overlays = _build_mood_assets()
        show = plan.get('show')
        if not show:
            show = build_show(stage.duration, plan.get('beats') or [], int(plan.get('previewCount') or 6))
        self.show = show
        self.starts = [float(a['start']) for a in show]
        self.ends = [float(a['end']) for a in show]
        # 风景 / 光效小精灵
        self.cloud_sprites = [_build_cloud(11, 300, 120), _build_cloud(23, 260, 110), _build_cloud(37, 340, 130)]
        self.cloud_cfg = []
        rc = random.Random(4021)
        for i in range(7):
            self.cloud_cfg.append(dict(x0=rc.uniform(0, W2 + 300), y=rc.uniform(40, 300), k=i % 3,
                                       sp=rc.uniform(10, 26), sc=rc.uniform(0.45, 1.05), ph=rc.uniform(0, 6.28)))
        rs = random.Random(907)
        self.star_cfg = [dict(x=rs.uniform(0, W2), y=rs.uniform(0, H2 * 0.68), r=rs.uniform(0.7, 2.1),
                              ph=rs.uniform(0, 6.28), fq=rs.uniform(0.3, 1.4), warm=rs.random() < 0.35) for _ in range(90)]
        rf = random.Random(311)
        self.ff_cfg = [dict(x=rf.uniform(0, W2), y=rf.uniform(H2 * 0.22, H2 * 0.9), ph=rf.uniform(0, 6.28),
                            sp=rf.uniform(0.35, 1.05), r=rf.uniform(8, 19), amp=rf.uniform(12, 38), cool=rf.random() < 0.32) for _ in range(34)]
        rd = random.Random(553)
        self.conf_cfg = [dict(x=rd.uniform(0, W2), y=rd.uniform(-H2, 0), sp=rd.uniform(50, 120), ph=rd.uniform(0, 6.28),
                              col=rd.choice([(255, 214, 120), (255, 160, 172), (150, 230, 240), (186, 178, 255), (255, 244, 196)]),
                              len=rd.uniform(5, 12), ang=rd.uniform(0, 6.28), spin=rd.uniform(-2.5, 2.5)) for _ in range(46)]
        rs2 = random.Random(611)
        self.speed_cfg = [dict(y=rs2.uniform(50, 430), ph=rs2.uniform(0, 6.28), sp=rs2.uniform(500, 900), ln=rs2.uniform(50, 150), a=rs2.uniform(35, 95)) for _ in range(26)]
        rsh = random.Random(773)
        self.shoot_cfg = [dict(cyc=6.5, ph=rsh.uniform(0.0, 3.0), x0=rsh.uniform(540, 900), y0=rsh.uniform(20, 130),
                               dx=rsh.uniform(-240, -150), dy=rsh.uniform(95, 150), ln=rsh.uniform(60, 110)) for _ in range(3)]
        self.firefly_sprites = {'warm': _radial(48, (255, 238, 160), 230, 2.1), 'cool': _radial(48, (160, 232, 255), 215, 2.1)}
        self.glow_sprites = {
            'warm': _radial(420, (255, 236, 170), 110, 2.0),
            'cool': _radial(420, (150, 225, 255), 95, 2.0),
            'pink': _radial(420, (255, 180, 215), 90, 2.0),
            'gold': _radial(420, (255, 206, 120), 120, 2.0),
        }
        self.shadow_sprite = _radial(160, (6, 12, 28), 108, 1.8)
        self.sun_sprites = self.glow_sprites
        self.note_cols = [(255, 214, 120, 255), (255, 172, 148, 255), (255, 240, 200, 255), (170, 232, 255, 255)]
        self.frames = 0

    # ------------------------------------------------------------------ 查询
    def act_at(self, t):
        i = bisect.bisect_right(self.starts, t) - 1
        if i < 0:
            i = 0
        if i >= len(self.show):
            i = len(self.show) - 1
        return self.show[i]

    # ------------------------------------------------------------------ 基础层
    def _pulse(self, t):
        return self.stage.pulse_raw(t)

    def _background(self, cam, mood):
        st = self.stage
        z = max(1.0, cam['z'])
        vw, vh = WD / z, HD / z
        cx = clamp(cam['cx'], vw / 2.0, WD - vw / 2.0)
        cy = clamp(cam['cy'], vh / 2.0, HD - vh / 2.0)
        kx, ky = st.mw / WD, st.mh / HD
        box = ((cx - vw / 2.0) * kx, (cy - vh / 2.0) * ky, (cx + vw / 2.0) * kx, (cy + vh / 2.0) * ky)
        rgb = st.master.crop(tuple(int(round(v)) for v in box)).resize((W2, H2), Image.Resampling.LANCZOS)
        rgb = rgb.point(self.luts[mood])
        img = rgb.convert('RGBA')
        img.alpha_composite(self.overlays[mood])
        return img

    def _glow_at(self, img, x, y, scale, kind='warm', opacity=0.75):
        sp = self.glow_sprites[kind]
        sz = max(8, int(sp.width * scale))
        spr = sp.resize((sz, sz), Image.BILINEAR)
        if opacity < 0.985:
            spr.putalpha(spr.getchannel('A').point(lambda v, o=opacity: int(v * o)))
        img.alpha_composite(spr, (int(x - sz / 2.0), int(y - sz / 2.0)))

    def _sun_glow(self, img, x, y, t, opacity=0.55, scale=1.15):
        pul = 0.9 + 0.1 * math.sin(2 * math.pi * t * 0.35)
        self._glow_at(img, x, y, scale * pul, 'warm', opacity)

    def _draw_clouds(self, img, t, opacity=0.55, count=4, speed=1.0, y_shift=0.0):
        for i, c in enumerate(self.cloud_cfg[:count]):
            sp = self.cloud_sprites[c['k']]
            sz = int(sp.width * c['sc'])
            spr = sp.resize((max(8, sz), max(8, int(sp.height * c['sc']))), Image.BILINEAR)
            if opacity < 0.98:
                spr.putalpha(spr.getchannel('A').point(lambda v, o=opacity: int(v * o)))
            span = W2 + spr.width + 120
            x = (c['x0'] + c['sp'] * speed * t) % span - spr.width - 40
            y = c['y'] + y_shift + 8 * math.sin(2 * math.pi * t * 0.07 + c['ph'])
            img.alpha_composite(spr, (int(x), int(y)))

    def _draw_stars(self, img, t, alpha=1.0, shooting=False, count=90):
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for s in self.star_cfg[:min(count, len(self.star_cfg))]:
            tw = 0.45 + 0.55 * math.sin(2 * math.pi * s['fq'] * t * 0.5 + s['ph'])
            a = int(clamp(0.22 + 0.68 * tw) * 255 * alpha)
            if a <= 3:
                continue
            col = (255, 244, 208, a) if s['warm'] else (206, 232, 255, a)
            r = s['r'] * (0.8 + 0.4 * tw)
            d.ellipse([s['x'] - r, s['y'] - r, s['x'] + r, s['y'] + r], fill=col)
            if s['r'] > 1.7 and tw > 0.75:
                d.line([s['x'] - r * 3.5, s['y'], s['x'] + r * 3.5, s['y']], fill=col, width=1)
                d.line([s['x'], s['y'] - r * 3.5, s['x'], s['y'] + r * 3.5], fill=col, width=1)
        if shooting:
            for s in self.shoot_cfg:
                age = (t + s['ph']) % s['cyc']
                if age > 0.85:
                    continue
                k = age / 0.85
                hx = s['x0'] + s['dx'] * k
                hy = s['y0'] + s['dy'] * k
                tx = hx - s['ln'] * (s['dx'] / abs(s['dx'])) * -1.0 * -1.0
                # 尾迹沿着运动方向的反方向
                vx, vy = s['dx'], s['dy']
                norm = math.hypot(vx, vy) or 1.0
                tx = hx - vx / norm * s['ln']
                ty = hy - vy / norm * s['ln']
                a = int(210 * alpha * math.sin(math.pi * clamp(k)))
                if a > 6:
                    d.line([(tx, ty), (hx, hy)], fill=(255, 246, 214, a), width=3)
                    d.line([(tx, ty), (hx, hy)], fill=(255, 255, 255, int(a * 0.35)), width=1)
                    rr = 3
                    d.ellipse([hx - rr, hy - rr, hx + rr, hy + rr], fill=(255, 255, 255, min(255, a + 30)))
        img.alpha_composite(ov)

    def _draw_fireflies(self, img, t, count=26, alpha=1.0):
        for i, f in enumerate(self.ff_cfg[:min(count, len(self.ff_cfg))]):
            x = (f['x'] + 30 * math.sin(2 * math.pi * 0.11 * t * f['sp'] + f['ph']) + 40 * math.sin(2 * math.pi * 0.03 * t + i)) % (W2 + 40) - 20
            y = (f['y'] + 20 * math.cos(2 * math.pi * 0.09 * t * f['sp'] + f['ph'] * 1.3) + f['amp'] * math.sin(2 * math.pi * 0.07 * t + i * 0.6)) % (H2 + 40) - 20
            tw = 0.45 + 0.55 * math.sin(2 * math.pi * 0.33 * t * f['sp'] + f['ph'])
            spr = self.firefly_sprites['cool' if f['cool'] else 'warm']
            sz = max(6, int(f['r'] * 2.6 * (0.8 + 0.3 * tw)))
            sp = spr.resize((sz, sz), Image.BILINEAR)
            op = clamp(0.35 + 0.65 * tw) * alpha
            sp.putalpha(sp.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(sp, (int(x - sz / 2), int(y - sz / 2)))

    def _draw_bokeh(self, img, t, count=8, alpha=1.0):
        for i, b in enumerate(self.stage.bokeh[:min(count, len(self.stage.bokeh))]):
            x = (b['x'] + b['sp'] * t * 0.6) % (W2 + 200) - 100
            y = (b['y'] - b['sp'] * t) % (H2 + 160) - 80
            x += b['sx'] * math.sin(2 * math.pi * b['fy'] * t + b['ph'])
            tw = 0.55 + 0.45 * math.sin(2 * math.pi * b['tw'] * t + b['ph'] * 1.7)
            sp0 = self.stage.orb_sprites.get(b['kind']) or self.firefly_sprites['warm']
            sz = int(b['size'] * (0.85 + 0.15 * tw))
            op = clamp(0.35 + 0.45 * tw) * alpha
            spr = sp0.resize((max(4, sz), max(4, sz)), Image.BILINEAR)
            spr.putalpha(spr.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(spr, (int(x - sz / 2), int(y - sz / 2)))

    def _draw_confetti(self, img, t, count=26, alpha=1.0):
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for c in self.conf_cfg[:min(count, len(self.conf_cfg))]:
            y = (c['y'] + c['sp'] * t + 400) % (H2 + 120) - 60
            x = (c['x'] + 34 * math.sin(2 * math.pi * 0.23 * t + c['ph'])) % (W2 + 40) - 20
            ang = c['ang'] + c['spin'] * t
            dx, dy = math.cos(ang) * c['len'], math.sin(ang) * c['len'] * 0.55
            col = c['col']
            d.line([(x - dx, y - dy), (x + dx, y + dy)], fill=(col[0], col[1], col[2], int(220 * alpha)), width=3)
        img.alpha_composite(ov)

    def _draw_speedlines(self, img, t, alpha=1.0, count=18):
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for s in self.speed_cfg[:min(count, len(self.speed_cfg))]:
            x = W2 + 220 - ((t * s['sp'] + s['ph'] * 100) % (W2 + 420))
            y = s['y']
            a = int(s['a'] * alpha)
            d.line([(x, y), (x + s['ln'], y - 2)], fill=(255, 255, 255, a), width=2)
        img.alpha_composite(ov)

    def _draw_rainbow(self, img, t, cx=480.0, cy=430.0):
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        cols = [(255, 120, 140), (255, 180, 100), (255, 234, 130), (140, 230, 160), (130, 200, 255), (180, 150, 255)]
        for k, col in enumerate(cols):
            r = 255 - k * 15
            wob = 8 * math.sin(2 * math.pi * t * 0.18 + k * 0.7)
            d.arc([cx - r, cy - r + wob, cx + r, cy + r + wob], 188, 352, fill=(col[0], col[1], col[2], 62), width=12)
        img.alpha_composite(ov)

    def _draw_ribbons(self, img, t, cx, cy, radius=190.0, alpha=0.8):
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        cols = [(255, 214, 126), (255, 170, 190), (150, 230, 245), (190, 170, 255)]
        for k in range(3):
            pts = []
            for j in range(46):
                q = j / 45.0
                ang = 2 * math.pi * (q + t * (0.23 + 0.06 * k)) + k * 2.1
                r = radius * (0.55 + 0.45 * q) + 18 * math.sin(2 * math.pi * q * 2.0 + k)
                pts.append((cx + math.cos(ang) * r * 1.25, cy + math.sin(ang) * r * 0.72))
            col = cols[k % len(cols)]
            d.line(pts, fill=(col[0], col[1], col[2], int(170 * alpha)), width=4, joint='curve')
        img.alpha_composite(ov)

    def _draw_sparkles_at(self, img, t, x, y, count=8, radius=120.0, alpha=1.0, cool=False):
        rng = random.Random(int(x * 3 + y * 7) + 17)
        for i in range(count):
            ang = rng.uniform(0, 2 * math.pi) + 0.4 * t * (0.6 + 0.2 * (i % 3))
            rr = radius * rng.uniform(0.35, 1.0) * (0.85 + 0.15 * math.sin(2 * math.pi * t * 0.4 + i))
            px = x + math.cos(ang) * rr * 1.15
            py = y + math.sin(ang) * rr * 0.8
            tw = 0.5 + 0.5 * math.sin(2 * math.pi * (0.45 + 0.07 * (i % 4)) * t + i * 1.7)
            sz = max(5, int(rng.uniform(11, 23) * (0.7 + 0.5 * tw)))
            sp = self.stage.star_sprite.resize((sz, sz), Image.BILINEAR)
            a = int(clamp(0.25 + 0.75 * tw) * 255 * alpha)
            sp.putalpha(sp.getchannel('A').point(lambda v, aa=a: int(v * aa / 255.0)))
            img.alpha_composite(sp, (int(px - sz / 2), int(py - sz / 2)))

    def _draw_notes_at(self, img, t, x, y, t0=0.0, count=4, spread=34.0, alpha=1.0):
        for k in range(count):
            phase = ((t - t0) * (0.42 + 0.035 * k) + k * 0.27) % 1.0
            age = phase * 2.4
            fin = smooth(age / 0.25)
            fout = smooth((2.4 - age) / 0.7)
            op = clamp(fin * fout) * alpha
            if op <= 0.02:
                continue
            px = x + math.cos(k * 2.3) * spread + 20 * math.sin(age * 1.4 + k) - (age - 1.2) * 10
            py = y - 34 - age * (36 + 8 * (k % 2)) + 8 * math.sin(age * 2.0 + k * 1.3)
            kind = k % 2
            col = self.note_cols[k % len(self.note_cols)]
            key = ('cnote', kind, k, col)
            sp = self.stage.notes_sprites.get(key)
            if sp is None:
                sp = self.rm.make_note(kind, 54 + (4 if self.lvl >= 3 else 0), col)
                self.stage.notes_sprites[key] = sp
            if op < 0.98:
                sp = sp.copy()
                sp.putalpha(sp.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(sp, (int(px - sp.width / 2), int(py - sp.height / 2)))

    def _draw_hearts_at(self, img, t, x, y, count=8, spread=150.0, alpha=1.0):
        for k in range(count):
            phase = ((t * (0.20 + 0.025 * (k % 3)) + k * 0.173) % 1.0)
            age = phase * 2.8
            op = clamp(age / 0.35) * clamp((2.8 - age) / 0.8) * alpha
            if op <= 0.02:
                continue
            side = -1 if k % 2 == 0 else 1
            px = x + side * spread * (0.25 + 0.55 * ((k * 37) % 100) / 100.0) + 14 * math.sin(age * 1.8 + k)
            py = y + 40 - age * 42
            sz = int(self.stage.heart_sprite.width * (0.55 + 0.13 * (k % 3)))
            sp = self.stage.heart_sprite.resize((sz, sz), Image.BILINEAR)
            sp.putalpha(sp.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(sp, (int(px - sz / 2), int(py - sz / 2)))

    # ------------------------------------------------------------------ 角色
    def _draw_role(self, img, x, y, scale=1.0, rot=0.0, flip=False, opacity=1.0, sx=1.0, sy=1.0,
                   t=0.0, flying=False, shadow=False, glow=None, glow_scale=0.9, pose=None):
        st = self.stage
        base_h = 230.0
        if st.custom_role is not None:
            base = st.custom_role
            adjust = 1.0
        else:
            if flying:
                frames = st._ensure_fly()
                idx = int((t * 8.0)) % len(frames)
                base = frames[idx][0]
                adjust = 1.55
                base_h = base.height * adjust
            else:
                bank = st._ensure_valley()
                if pose is None:
                    pose = int(8 + 6 * abs(math.sin(2 * math.pi * 0.42 * t + 0.5)))
                base = bank['pose'][int(pose) % len(bank['pose'])][0]
                adjust = 1.42
                base_h = base.height * adjust
        if shadow:
            sw = int(clamp(120 * scale * adjust, 40, 300))
            ss = self.shadow_sprite.resize((sw, max(12, int(sw * 0.32))), Image.BILINEAR)
            op = 0.26 * opacity
            ss.putalpha(ss.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(ss, (int(x - sw / 2.0), int(y + base_h * scale * 0.40 - ss.height / 2.0)))
        if glow:
            self._glow_at(img, x, y + 6, glow_scale * (0.85 + 0.15 * scale), glow, 0.84 * opacity)
        sp = base
        if flip:
            sp = sp.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        fw = max(1, int(round(sp.width * adjust * scale * sx)))
        fh = max(1, int(round(sp.height * adjust * scale * sy)))
        sp = sp.resize((fw, fh), Image.Resampling.BILINEAR)
        if abs(rot) > 0.35:
            sp = sp.rotate(rot, resample=Image.Resampling.BICUBIC, expand=True)
        if opacity < 0.985:
            sp.putalpha(sp.getchannel('A').point(lambda v, o=opacity: int(v * o)))
        img.alpha_composite(sp, (int(round(x - sp.width / 2.0)), int(round(y - sp.height / 2.0))))

    # ------------------------------------------------------------------ 分幕
    def _camera(self, kind, u, t):
        wob_x = 2.2 * math.sin(2 * math.pi * t * 0.11)
        wob_y = 1.4 * math.sin(2 * math.pi * t * 0.09 + 1.0)
        if kind == 'dawn':
            c = dict(cx=960.0, cy=540.0 - 12 * smooth(u), z=1.02 + 0.13 * smooth(u))
        elif kind == 'dance':
            c = dict(cx=880.0 + 160.0 * u, cy=548.0, z=1.27 + 0.035 * math.sin(math.pi * u))
        elif kind == 'fly':
            c = dict(cx=1080.0 - 300.0 * smooth(u), cy=420.0 - 60.0 * u, z=1.30 + 0.10 * u)
        elif kind == 'chorus':
            c = dict(cx=960.0 + 25.0 * math.sin(2 * math.pi * u), cy=540.0, z=1.21 - 0.04 * math.sin(math.pi * u))
        elif kind == 'spin':
            c = dict(cx=920.0 + 80.0 * u, cy=520.0, z=1.48 - 0.05 * math.sin(math.pi * u))
        elif kind == 'night':
            c = dict(cx=960.0, cy=480.0 - 20 * u, z=1.06 + 0.13 * smooth(u))
        elif kind == 'parade':
            c = dict(cx=760.0 + 400.0 * smooth(u), cy=530.0, z=1.24)
        elif kind == 'clouds':
            c = dict(cx=960.0 + 30.0 * math.sin(2 * math.pi * u), cy=360.0, z=1.34)
        elif kind == 'fireflies':
            c = dict(cx=940.0 + 30.0 * math.sin(2 * math.pi * u), cy=500.0, z=1.28 - 0.10 * smooth(u))
        elif kind == 'waltz':
            c = dict(cx=980.0 - 60.0 * smooth(u), cy=525.0, z=1.24 - 0.08 * smooth(u))
        elif kind == 'galaxy':
            c = dict(cx=900.0 + 120.0 * u, cy=430.0 - 30.0 * u, z=1.18 + 0.14 * u)
        elif kind == 'finale':
            c = dict(cx=960.0, cy=540.0, z=1.12 - 0.12 * smooth(u))
        else:
            c = dict(cx=960.0, cy=540.0, z=1.08)
        c['cx'] += wob_x
        c['cy'] += wob_y
        return c

    def _render_act(self, act, t):
        st = self.stage
        kind = act['kind']
        lvl = self.lvl
        dur = max(0.1, act['end'] - act['start'])
        u = clamp((t - act['start']) / dur)
        p = self._pulse(t)
        cam = self._camera(kind, u, t)
        mood = {'dawn': 'dawn', 'dance': 'bright', 'fly': 'sky', 'chorus': 'warm', 'spin': 'golden',
                'night': 'night', 'parade': 'bright', 'clouds': 'mist', 'fireflies': 'twilight',
                'waltz': 'sunset', 'galaxy': 'galaxy', 'finale': 'finale'}.get(kind, 'bright')
        img = self._background(cam, mood)
        count_scale = (0.55, 0.8, 1.0)[min(2, lvl - 1)]
        # 背景氛围（在角色后面）
        if kind in ('dawn', 'dance', 'chorus', 'waltz', 'finale'):
            self._sun_glow(img, 748, 132, t, opacity=(0.42, 0.48, 0.55)[min(2, lvl - 1)], scale=1.12)
        if kind in ('dawn', 'dance', 'fly', 'parade', 'clouds'):
            self._draw_clouds(img, t, opacity=(0.36, 0.45, 0.52)[min(2, lvl - 1)], count=(3, 4, 5)[min(2, lvl - 1)], speed=(0.7, 1.0, 1.1)[min(2, lvl - 1)])
        if kind in ('night', 'fireflies', 'galaxy', 'finale'):
            self._draw_stars(img, t, alpha=(0.75, 0.9, 1.0)[min(2, lvl - 1)], shooting=(kind == 'galaxy' and lvl >= 2), count=(45, 70, 90)[min(2, lvl - 1)])
        if kind == 'parade':
            self._draw_rainbow(img, t)
        if kind in ('chorus', 'waltz', 'clouds', 'fireflies', 'galaxy'):
            self._draw_bokeh(img, t, count=(4, 7, 9)[min(2, lvl - 1)], alpha=(0.55, 0.7, 0.85)[min(2, lvl - 1)])

        # 角色表演（先计算）
        if kind == 'dawn':
            k = smooth(clamp((t - act['start']) / 1.25))
            rx = lerp(105.0, 420.0, k) + 26 * math.sin(2 * math.pi * u * 1.6) * k
            ry = 300.0 - 22 * p - 12 * math.sin(2 * math.pi * u * 2.2)
            rot = 6 * math.sin(2 * math.pi * u * 2.4) + 9 * k * math.sin(2 * math.pi * (t - act['start']) * 1.8)
            self._draw_role(img, rx, ry, scale=0.98 + 0.04 * p, rot=rot, t=t, shadow=True, glow='warm', glow_scale=0.85)
            self._draw_sparkles_at(img, t, rx, ry, count=(4, 6, 8)[min(2, lvl - 1)], radius=105, alpha=(0.6, 0.8, 0.95)[min(2, lvl - 1)])
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=2, alpha=0.85)
        elif kind == 'dance':
            rx = 470 + 58 * math.sin(2 * math.pi * u * 2.0) + 12 * math.sin(2 * math.pi * 1.1 * t)
            ry = 300 - 42 * p - 18 * abs(math.sin(2 * math.pi * u * 2.0))
            rot = 11 * math.sin(2 * math.pi * u * 3.0) * (0.55 + 0.45 * p)
            self._draw_role(img, rx, ry, scale=1.16 + 0.05 * p, rot=rot, sx=1.0 + 0.06 * p, sy=1.0 - 0.05 * p, t=t, shadow=True, glow='gold', glow_scale=0.9)
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=(2, 3, 4)[min(2, lvl - 1)])
            self._draw_sparkles_at(img, t, rx, ry, count=(5, 8, 10)[min(2, lvl - 1)], radius=125, alpha=0.9)
        elif kind == 'fly':
            def fly_pos(tt):
                uu = clamp((tt - act['start']) / dur)
                ss = smooth(uu)
                return (lerp(110.0, 820.0, ss), lerp(360.0, 185.0, ss) - 42 * math.sin(math.pi * ss) + 16 * math.sin(2 * math.pi * 1.8 * tt))
            rx, ry = fly_pos(t)
            rot = -7 + 10 * math.sin(2 * math.pi * 1.4 * u) + 3 * math.sin(2 * math.pi * 2.2 * t)
            if lvl >= 2:
                for back, op in ((0.12, 0.22), (0.24, 0.12)):
                    gx, gy = fly_pos(t - back)
                    self._draw_role(img, gx, gy, scale=1.05, rot=rot - 2, t=t - back, opacity=op)
            self._draw_role(img, rx, ry, scale=1.06 + 0.03 * math.sin(2 * math.pi * u * 2), rot=rot, t=t, flying=True, glow='cool', glow_scale=0.95)
            self._draw_sparkles_at(img, t, rx, ry, count=(5, 8, 11)[min(2, lvl - 1)], radius=115, alpha=0.95, cool=True)
            if lvl >= 2:
                self._draw_speedlines(img, t, alpha=(0.5, 0.75, 0.95)[min(2, lvl - 1)], count=(10, 16, 22)[min(2, lvl - 1)])
                for i in range(4):
                    fx = (rx + 90 + i * 26 + 12 * math.sin(2 * math.pi * 0.7 * t + i)) % W2
                    fy = ry - 80 - i * 10 + 10 * math.sin(2 * math.pi * 0.5 * t + i)
                    img.alpha_composite(st.flock_sprite, (int(fx), int(fy)))
            self._draw_clouds(img, t, opacity=(0.26, 0.36, 0.42)[min(2, lvl - 1)], count=3, speed=1.8, y_shift=170)
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=2, alpha=0.9)
        elif kind == 'chorus':
            yb = 318 - 24 * p
            # 两侧伴舞 + 中间主角
            self._draw_role(img, 255 + 14 * math.sin(2 * math.pi * u * 2 + math.pi), yb + 22, scale=0.72, rot=9 * math.sin(2 * math.pi * u * 3 + math.pi), t=t + 0.25, shadow=True, glow='pink', glow_scale=0.62)
            self._draw_role(img, 705 + 14 * math.sin(2 * math.pi * u * 2), yb + 22, scale=0.72, rot=-9 * math.sin(2 * math.pi * u * 3), t=t + 0.5, shadow=True, glow='pink', glow_scale=0.62)
            rx, ry = 480, 288 - 32 * p - 10 * math.sin(2 * math.pi * u * 2)
            self._draw_role(img, rx, ry, scale=1.06 + 0.05 * p, rot=6 * math.sin(2 * math.pi * u * 3), t=t, shadow=True, glow='warm', glow_scale=0.9)
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=(2, 4, 5)[min(2, lvl - 1)])
            self._draw_confetti(img, t, count=int(18 * count_scale))
        elif kind == 'spin':
            rx = 480 + 52 * math.sin(2 * math.pi * u * 2.0)
            ry = 286 - 20 * p + 20 * math.cos(2 * math.pi * u * 4.0)
            twirl = 0.32 + 0.68 * abs(math.cos(2 * math.pi * u * 3.0))
            rot = 9 * math.sin(2 * math.pi * u * 6.0)
            self._draw_ribbons(img, t, rx, ry, radius=175 + 25 * math.sin(2 * math.pi * u * 2), alpha=(0.55, 0.72, 0.85)[min(2, lvl - 1)])
            if lvl >= 2:
                for sgn, op in ((-1, 0.16), (1, 0.12)):
                    self._draw_role(img, rx + sgn * 78, ry, scale=1.12, rot=rot, sx=twirl, sy=1.04, t=t, opacity=op)
            self._draw_role(img, rx, ry, scale=1.22 + 0.04 * p, rot=rot, sx=twirl, sy=1.04 + 0.04 * p, t=t, shadow=True, glow='gold', glow_scale=1.0)
            self._draw_confetti(img, t, count=int(22 * count_scale))
            self._draw_sparkles_at(img, t, rx, ry, count=(7, 10, 13)[min(2, lvl - 1)], radius=150, alpha=0.95)
        elif kind == 'night':
            rx = 470 + 52 * math.sin(2 * math.pi * u * 0.8 + 0.4)
            ry = 280 - 24 * math.sin(2 * math.pi * u * 1.2) - 8 * p
            self._draw_fireflies(img, t, count=(14, 22, 30)[min(2, lvl - 1)], alpha=0.95)
            self._draw_role(img, rx, ry, scale=1.03 + 0.03 * p, rot=6 * math.sin(2 * math.pi * u * 1.4), t=t, glow='cool', glow_scale=1.05)
            self._draw_sparkles_at(img, t, rx, ry, count=(6, 9, 12)[min(2, lvl - 1)], radius=130, alpha=0.9, cool=True)
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=2, alpha=0.8)
            if lvl >= 2:
                self._draw_clouds(img, t, opacity=0.16, count=2, speed=0.5)
        elif kind == 'parade':
            rx = lerp(135.0, 825.0, smooth(u))
            ry = 300 - 24 * p - 26 * abs(math.sin(2 * math.pi * u * 3.0))
            rot = 5 * math.sin(2 * math.pi * u * 3.0)
            self._draw_sparkles_at(img, t, rx - 30, ry + 10, count=(4, 6, 8)[min(2, lvl - 1)], radius=95, alpha=0.75)
            self._draw_role(img, rx, ry, scale=0.96 + 0.04 * p, rot=rot, t=t, shadow=True, glow='gold', glow_scale=0.8)
            self._draw_confetti(img, t, count=int(26 * count_scale))
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=2, alpha=0.85)
        elif kind == 'clouds':
            trio = [(268.0, 342.0, 0.72, 0.0, 'pink'), (480.0, 290.0, 0.95, 1.3, 'warm'), (692.0, 342.0, 0.72, 2.5, 'pink')]
            for x0, y0, sc, ph, gk in trio:
                yy = y0 - 13 * math.sin(2 * math.pi * u * 1.4 + ph) - 12 * p
                xx = x0 + 10 * math.sin(2 * math.pi * u * 1.1 + ph)
                csp = self.cloud_sprites[1].resize((int(190 * sc), int(78 * sc)), Image.BILINEAR)
                csp.putalpha(csp.getchannel('A').point(lambda v: int(v * 0.86)))
                img.alpha_composite(csp, (int(xx - csp.width / 2), int(yy + 70 * sc - csp.height / 2)))
                self._draw_role(img, xx, yy, scale=sc + 0.03 * p, rot=5 * math.sin(2 * math.pi * u * 2 + ph), t=t + ph, glow=gk, glow_scale=0.62 * sc / 0.9)
            self._draw_notes_at(img, t, 480, 290, t0=act['start'], count=(2, 4, 5)[min(2, lvl - 1)], spread=52)
            self._draw_sparkles_at(img, t, 480, 290, count=(4, 6, 8)[min(2, lvl - 1)], radius=160, alpha=0.8)
        elif kind == 'fireflies':
            self._draw_fireflies(img, t, count=(18, 28, 36)[min(2, lvl - 1)], alpha=1.0)
            rx = 470 + 34 * math.sin(2 * math.pi * u * 1.2)
            ry = 298 - 16 * math.sin(2 * math.pi * u * 1.6) - 10 * p
            self._draw_role(img, rx, ry, scale=1.05 + 0.04 * p, rot=8 * math.sin(2 * math.pi * u * 1.4), t=t, shadow=True, glow='warm', glow_scale=1.0)
            self._draw_sparkles_at(img, t, rx, ry, count=(5, 8, 10)[min(2, lvl - 1)], radius=120, alpha=0.9)
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=2, alpha=0.75)
        elif kind == 'waltz':
            self._draw_hearts_at(img, t, 480, 270, count=(5, 8, 10)[min(2, lvl - 1)], spread=185, alpha=0.9)
            dx = 32 * math.sin(2 * math.pi * u * 2.0)
            self._draw_role(img, 400 + dx, 292 - 22 * p - 10 * abs(math.sin(2 * math.pi * u * 2)), scale=0.88, rot=8 * math.sin(2 * math.pi * u * 2.0), t=t, shadow=True, glow='gold', glow_scale=0.78)
            self._draw_role(img, 562 - dx, 292 - 22 * p - 10 * abs(math.sin(2 * math.pi * u * 2 + math.pi)), scale=0.88, rot=-8 * math.sin(2 * math.pi * u * 2.0), t=t + 0.4, shadow=True, glow='gold', glow_scale=0.78)
            self._draw_notes_at(img, t, 480, 270, t0=act['start'], count=(2, 3, 4)[min(2, lvl - 1)], spread=50)
        elif kind == 'galaxy':
            rx = 480 + 86 * math.sin(2 * math.pi * u + 0.3)
            ry = 278 + 26 * math.cos(2 * math.pi * u * 2.0) - 8 * p
            if lvl >= 2:
                gx, gy = 480 + 86 * math.sin(2 * math.pi * max(0, u - 0.03) + 0.3), 278 + 26 * math.cos(2 * math.pi * max(0, u - 0.03) * 2.0)
                self._draw_role(img, gx, gy, scale=1.10, rot=8 * math.sin(2 * math.pi * u * 2 - 0.4), t=t - 0.1, opacity=0.18)
            self._draw_role(img, rx, ry, scale=1.12 + 0.03 * p, rot=10 * math.sin(2 * math.pi * u * 2.0), t=t, glow='cool', glow_scale=1.1)
            self._draw_sparkles_at(img, t, rx, ry, count=(7, 11, 14)[min(2, lvl - 1)], radius=150, alpha=1.0, cool=True)
            self._draw_fireflies(img, t, count=(8, 14, 18)[min(2, lvl - 1)], alpha=0.8)
        elif kind == 'finale':
            k = smooth(clamp((t - act['start']) / 1.0))
            rx = lerp(300.0, 470.0, k) + 16 * math.sin(2 * math.pi * u * 1.2) * k
            ry = 298 - 18 * p - 10 * math.sin(2 * math.pi * u * 1.6)
            rot = 7 * math.sin(2 * math.pi * u * 2.0) * k
            self._draw_fireflies(img, t, count=(10, 16, 22)[min(2, lvl - 1)], alpha=0.9)
            self._draw_role(img, rx, ry, scale=1.0 + 0.03 * p, rot=rot, t=t, shadow=True, glow='cool', glow_scale=0.95)
            self._draw_hearts_at(img, t, rx, ry, count=(3, 5, 7)[min(2, lvl - 1)], spread=125, alpha=0.8)
            self._draw_sparkles_at(img, t, rx, ry, count=(4, 6, 8)[min(2, lvl - 1)], radius=115, alpha=0.85, cool=True)
            self._draw_notes_at(img, t, rx, ry, t0=act['start'], count=2, alpha=0.7)
        # 前景统一氛围
        if kind in ('dawn', 'dance', 'chorus', 'spin', 'parade', 'waltz', 'finale', 'fireflies'):
            st._draw_petals(img, t, p)
        elif kind in ('clouds', 'night', 'galaxy') and lvl >= 3:
            # 少量花瓣/光点，避免抢夜间氛围
            if kind == 'clouds':
                st._draw_petals(img, t, p)
        if kind in ('chorus', 'waltz', 'fireflies', 'galaxy') and lvl >= 2:
            self._draw_bokeh(img, t, count=(3, 5, 7)[min(2, lvl - 1)], alpha=0.55)
        return img

    # ------------------------------------------------------------------ 对外
    def render(self, t):
        act = self.act_at(t)
        frame = self._render_act(act, t)
        idx = int(act.get('index', 0))
        if idx + 1 < len(self.show):
            nxt = self.show[idx + 1]
            dur = max(0.1, act['end'] - act['start'])
            xf = min(0.6, dur * 0.20)
            if xf > 0.05 and t > act['end'] - xf:
                k = smooth((t - (act['end'] - xf)) / xf)
                frame2 = self._render_act(nxt, t)
                frame = Image.blend(frame, frame2, k)
        return frame

    def draw_banner(self, img, t):
        act = self.act_at(t)
        lt = t - act['start']
        dur = max(0.1, act['end'] - act['start'])
        show_for = min(3.4, dur * 0.55)
        if lt < 0.0 or lt > show_for + 0.5:
            return
        fade = smooth(lt / 0.35) * smooth((show_for + 0.5 - lt) / 0.5)
        if fade <= 0.02:
            return
        rm = self.rm
        f = rm.get_font(rm.FONT_BOLD, 20)
        text = '第%s幕 · %s' % (CN_NUM[min(11, act['no'] - 1)], act['title'])
        tmp = ImageDraw.Draw(Image.new('RGBA', (8, 8)))
        tw = tmp.textlength(text, font=f)
        w = int(tw + 74)
        x0 = int(W2 / 2 - w / 2)
        y0 = 30
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        a = lambda v: int(v * fade)
        d.rounded_rectangle([x0, y0, x0 + w, y0 + 40], radius=20, fill=(14, 24, 46, a(168)), outline=(255, 222, 150, a(160)), width=2)
        d.ellipse([x0 + 19, y0 + 14, x0 + 31, y0 + 26], fill=(255, 224, 140, a(250)))
        d.text((x0 + 42, y0 + 20), text, font=f, fill=(255, 255, 255, a(245)), anchor='lm')
        img.alpha_composite(ov)
