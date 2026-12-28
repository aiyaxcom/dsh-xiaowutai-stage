# -*- coding: utf-8 -*-
"""小舞台 M1 · 通用舞台渲染器（歌词联动背景视频，1080p / 30fps / 横屏）。

用法:
  render_m1.py preview --plan plan.json --outdir previews
  render_m1.py video   --plan plan.json --out out.mp4 --subs on|off --workers 8 --parallel 8
  render_m1.py worker  --plan plan.json --subs on|off --out segment.mp4 --start 0 --end 900

设计：外部进程按帧区间并行渲染 H.264 片段 → ffmpeg concat + 混入原音频。
frame(t) 完全确定，任意切分无接缝；字幕/无字幕两条路径共用同一条时间轴。
"""
import argparse
import bisect
import io
import json
import math
import os
import pickle
import random
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

from align import (find_ffmpeg, decode_mono, analyze_onsets, parse_lrc, plain_lines, action_for)

ASSETS = os.path.join(HERE, 'assets')
CACHE = os.path.join(HERE, 'cache')
W2, H2 = 960, 540          # 内部渲染半分辨率，编码时放大到 1920x1080
W, H = 1920, 1080
FPS = 30
LEGACY = 221.6
OUT_DIR = os.path.abspath(os.path.join(HERE, '..', '..'))
_tmp_base = os.environ.get('XIAOWUTAI_TMP') or os.environ.get('TEMP') or os.path.join(os.path.expanduser('~'), 'AppData', 'Local', 'Temp')
TMP_ROOT = os.path.join(_tmp_base, 'xiaowutai-m1')

# 主题复杂度：L1 轻量 / L2 标准 / L3 丰富
COMP = {
    'L1': dict(level=1, petals=8, bokeh=0, glow=False, grade=False, stars=0, hearts=6, notes=2, rings=False, flock=False, zoom=0.012),
    'L2': dict(level=2, petals=22, bokeh=0, glow=True, grade=False, stars=12, hearts=10, notes=2, rings=False, flock=True, zoom=0.020),
    'L3': dict(level=3, petals=56, bokeh=14, glow=True, grade=True, stars=26, hearts=16, notes=3, rings=True, flock=True, zoom=0.026),
}

FONT_BOLD = 'C:/Windows/Fonts/msyhbd.ttc'
FONT_REG = 'C:/Windows/Fonts/msyh.ttc'
FONT_SYM = 'C:/Windows/Fonts/seguisym.ttf'

_FONT_CACHE = {}
_SPRITE_CACHE = {}


def get_font(path, size):
    key = (path, size)
    if key not in _FONT_CACHE:
        for p in (path, FONT_BOLD, FONT_REG):
            try:
                _FONT_CACHE[key] = ImageFont.truetype(p, size)
                break
            except Exception:
                continue
        else:
            _FONT_CACHE[key] = ImageFont.load_default()
    return _FONT_CACHE[key]


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def lerp(a, b, k):
    return a + (b - a) * k


def resolve_subs(plan, subs):
    if subs == 'on':
        return True
    if subs == 'off':
        return False
    return bool(plan.get('subs', True))


# ----------------------------------------------------------------------------
# 纹理 / 精灵
# ----------------------------------------------------------------------------

def _radial(size, color, a_max, power=2.0):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    c = (size - 1) / 2.0
    r = np.sqrt((x - c) ** 2 + (y - c) ** 2) / c
    a = np.clip(1 - r, 0, 1) ** power * a_max
    img = np.zeros((size, size, 4), dtype=np.uint8)
    img[..., 0] = color[0]
    img[..., 1] = color[1]
    img[..., 2] = color[2]
    img[..., 3] = np.clip(a, 0, 255).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')


def make_petal(kind, size=64):
    key = ('petal', kind, size)
    if key in _SPRITE_CACHE:
        return _SPRITE_CACHE[key]
    s = size * 3
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = s // 2
    if kind == 0:   # 花瓣
        d.ellipse([c - size * 0.36, c - size * 0.52, c + size * 0.40, c - size * 0.02], fill=(255, 196, 216, 255))
        d.ellipse([c - size * 0.28, c - size * 0.24, c + size * 0.44, c + size * 0.40], fill=(255, 236, 242, 255))
        d.ellipse([c - size * 0.30, c - size * 0.40, c + size * 0.05, c - size * 0.02], fill=(255, 214, 228, 255))
    elif kind == 1:  # 细长花瓣
        d.ellipse([c - size * 0.20, c - size * 0.55, c + size * 0.20, c + size * 0.55], fill=(255, 240, 200, 255))
        d.ellipse([c - size * 0.06, c - size * 0.42, c + size * 0.10, c + size * 0.30], fill=(255, 214, 160, 255))
    else:            # 小花朵
        for k in range(5):
            ang = k * 2 * math.pi / 5 - math.pi / 2
            px, py = c + math.cos(ang) * size * 0.34, c + math.sin(ang) * size * 0.34
            r = size * 0.34
            d.ellipse([px - r, py - r, px + r, py + r], fill=(255, 178, 204, 255))
        r = size * 0.22
        d.ellipse([c - r, c - r, c + r, c + r], fill=(255, 236, 180, 255))
    res = im.resize((int(s * 0.18), int(s * 0.18)), Image.LANCZOS)
    _SPRITE_CACHE[key] = res
    return res


def make_heart(size=56):
    key = ('heart', size)
    if key in _SPRITE_CACHE:
        return _SPRITE_CACHE[key]
    s = size * 2
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = s // 2
    r = size * 0.30
    d.ellipse([c - r * 2, c - r * 1.5, c, c + r * 0.5], fill=(255, 112, 150, 240))
    d.ellipse([c, c - r * 1.5, c + r * 2, c + r * 0.5], fill=(255, 112, 150, 240))
    d.polygon([(c - r * 1.95, c - r * 0.25), (c + r * 1.95, c - r * 0.25), (c, c + r * 2.05)], fill=(255, 112, 150, 240))
    d.ellipse([c - r * 1.3, c - r * 1.1, c - r * 0.5, c - r * 0.3], fill=(255, 230, 238, 180))
    res = im.resize((int(s * 0.62), int(s * 0.62)), Image.LANCZOS)
    _SPRITE_CACHE[key] = res
    return res


def make_star(size=40):
    key = ('star', size)
    if key in _SPRITE_CACHE:
        return _SPRITE_CACHE[key]
    s = size * 2
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = s // 2
    r = size * 0.8
    col = (255, 242, 196, 240)
    d.polygon([(c, c - r), (c + r * 0.18, c - r * 0.18), (c + r, c), (c + r * 0.18, c + r * 0.18),
               (c, c + r), (c - r * 0.18, c + r * 0.18), (c - r, c), (c - r * 0.18, c - r * 0.18)], fill=col)
    rr = size * 0.26
    d.ellipse([c - rr, c - rr, c + rr, c + rr], fill=(255, 255, 244, 255))
    res = im.resize((int(s * 0.55), int(s * 0.55)), Image.LANCZOS)
    _SPRITE_CACHE[key] = res
    return res


def make_note(kind, size, color):
    key = ('note', kind, size, color)
    if key in _SPRITE_CACHE:
        return _SPRITE_CACHE[key]
    s = size * 2
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    try:
        f = ImageFont.truetype(FONT_SYM, int(size * 1.25))
    except Exception:
        f = get_font(FONT_BOLD, int(size * 1.15))
    glyph = '♪' if kind == 0 else '♫'
    d.text((s // 2, s // 2), glyph, font=f, fill=color, stroke_width=max(2, int(size * 0.05)),
           stroke_fill=(120, 70, 30, 255), anchor='mm')
    res = im.resize((int(s * 0.52), int(s * 0.52)), Image.LANCZOS)
    _SPRITE_CACHE[key] = res
    return res


def make_flock_bird():
    key = ('flock',)
    if key in _SPRITE_CACHE:
        return _SPRITE_CACHE[key]
    im = Image.new('RGBA', (64, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    col = (32, 48, 86, 230)
    d.arc([2, 2, 32, 30], 195, 345, fill=col, width=3)
    d.arc([32, 2, 62, 30], 195, 345, fill=col, width=3)
    d.ellipse([26, 15, 38, 23], fill=col)
    _SPRITE_CACHE[key] = im.resize((36, 19), Image.LANCZOS)
    return _SPRITE_CACHE[key]


# ----------------------------------------------------------------------------
# Stage：每个工作进程构建一次
# ----------------------------------------------------------------------------

class Stage:
    def __init__(self, plan, subs=None):
        self.plan = plan
        self.complexity = plan.get('complexity') or 'L3'
        if self.complexity not in COMP:
            self.complexity = 'L3'
        self.cfg = COMP[self.complexity]
        self.lvl = self.cfg['level']
        self.subs = resolve_subs(plan, subs)
        self.title = plan.get('title') or '我的小舞台'
        self.artist = plan.get('artist') or ''
        self.duration = float(plan['duration'])
        self.cues = plan.get('cues') or []
        self.cue_starts = [c['start'] for c in self.cues]
        self.full_story = abs(self.duration - LEGACY) < 4.0
        # 真实时间 → 舞台故事时间
        if self.full_story:
            self.eff_offset, self.eff_span = 0.0, 1.0
        else:
            self.eff_offset, self.eff_span = 66.0, (LEGACY - 66.0) / max(0.1, self.duration)
        raw_beats = sorted(float(b) for b in (plan.get('beats') or []) if 0 <= float(b) <= self.duration + 0.05)
        if not raw_beats:
            raw_beats = [round(x, 2) for x in np.arange(0.2, max(0.3, self.duration - 0.1), 0.62)]
        self.raw_beats = np.array(raw_beats, dtype=np.float32)
        if self.full_story:
            self.beats_eff = np.array([b for b in raw_beats if b <= LEGACY], dtype=np.float32)
        else:
            self.beats_eff = np.array([self.eff_offset + b * self.eff_span for b in raw_beats], dtype=np.float32)
        self.frames_start = []
        self._load_assets()
        self._init_sprites()
        self.cinema = None
        if (plan.get('theme') or '') == 'custom_stage':
            try:
                from stage_cinema import CinemaDirector
                self.cinema = CinemaDirector(self, plan)
            except Exception as e:
                print('cinema init failed: %s' % e, file=sys.stderr)
                self.cinema = None

    # ------------------------------------------------------------------ 加载
    def _load_assets(self):
        custom_bg = self.plan.get('customBg') or ''
        self.custom_bg = False
        self.custom_role = None
        if custom_bg and os.path.exists(custom_bg):
            try:
                src = Image.open(custom_bg).convert('RGB')
                sw, sh = src.size
                if sw > 0 and sh > 0:
                    target_ar = 16.0 / 9.0
                    if sw / float(sh) > target_ar:
                        nw = max(1, int(round(sh * target_ar)))
                        x0 = (sw - nw) // 2
                        src = src.crop((x0, 0, x0 + nw, sh))
                    else:
                        nh = max(1, int(round(sw / target_ar)))
                        y0 = (sh - nh) // 2
                        src = src.crop((0, y0, sw, y0 + nh))
                    self.master = src.resize((2880, 1620), Image.Resampling.LANCZOS)
                    self.custom_bg = True
            except Exception:
                self.custom_bg = False
        if not self.custom_bg:
            m_main = os.path.join(ASSETS, 'master_v3.png')
            if not os.path.exists(m_main):
                raise RuntimeError('舞台素材缺失：engine/assets/master_v3.png，请重新安装插件。')
            self.master = Image.open(m_main).convert('RGB')
        custom_role = self.plan.get('customRole') or ''
        if custom_role and os.path.exists(custom_role):
            try:
                role_src = Image.open(custom_role).convert('RGBA')
                th = 230
                tw = max(1, int(round(role_src.width * th / max(1, role_src.height))))
                if tw > 430:
                    tw = 430
                    th = max(1, int(round(role_src.height * tw / max(1, role_src.width))))
                self.custom_role = role_src.resize((tw, th), Image.Resampling.LANCZOS)
            except Exception:
                self.custom_role = None
        mw, mh = self.master.size
        self.mw, self.mh = mw, mh
        if self.lvl == 1:
            soft = self.master.filter(ImageFilter.GaussianBlur(3.2)).resize((W2, H2), Image.LANCZOS)
            self.soft_base = soft.convert('RGBA')
        else:
            self.soft_base = None
        # 角色骨骼帧（16 档张嘴 + 眨眼）
        self.valley_bank = None
        self.fly_frames = None
        sel = self.cfg['petals']
        # 花瓣参数
        rng = random.Random(2718)
        self.petals = []
        for i in range(sel):
            depth = i % 3
            self.petals.append(dict(
                x0=rng.uniform(-60, W2 + 60), y0=rng.uniform(-H2, H2),
                vx=rng.uniform(-34, -8) * (0.5 + 0.35 * depth), vy=rng.uniform(38, 82) * (0.6 + 0.30 * depth),
                sw=rng.uniform(10, 26), fq=rng.uniform(0.25, 0.55), ph=rng.uniform(0, 2 * math.pi),
                rot0=rng.uniform(0, 360), rotv=rng.uniform(-50, 50),
                kind=rng.choice([0, 0, 0, 1, 1, 2]), scale=(0.55, 0.8, 1.08)[depth]))
        # 光斑参数
        self.bokeh = []
        rb = random.Random(731)
        for i in range(self.cfg['bokeh']):
            self.bokeh.append(dict(
                x=rb.uniform(0, W2), y=rb.uniform(0, H2), sp=rb.uniform(4, 13), ph=rb.uniform(0, 6.28),
                size=rb.choice((58, 88, 120, 150)), kind=rb.choice(('warm', 'warm', 'cyan', 'pink', 'cream')),
                sx=rb.uniform(10, 34), fy=rb.uniform(0.03, 0.10), tw=rb.uniform(0.12, 0.35)))
        # 星星爆发参数
        self.star_seed = 1317
        # 颜色层
        self.warm_layers = []
        if self.lvl >= 2:
            # 柔和金色加法层（鸟与太阳附近的暖光）
            yy, xx = np.mgrid[0:H2, 0:W2].astype(np.float32)
            sun = np.exp(-(((xx - 0.74 * W2) / 170.0) ** 2 + ((yy - 0.21 * H2) / 120.0) ** 2))
            low = np.exp(-(((xx - 0.45 * W2) / 300.0) ** 2 + ((yy - 0.85 * H2) / 150.0) ** 2)) * 0.55
            top = np.clip(1.0 - yy / (0.5 * H2), 0, 1) * 0.45
            base_warm = np.stack([sun * 38 + low * 20 + top * 10,
                                  sun * 26 + low * 16 + top * 5,
                                  sun * 10 + low * 6 + top * 1], axis=-1)
            for k in range(6):
                extra = np.stack([sun * (k * 7.0), sun * (k * 4.5), sun * (k * 1.2)], axis=-1)
                arr = np.clip(base_warm + extra, 0, 60).astype(np.uint8)
                self.warm_layers.append(Image.fromarray(arr, 'RGB'))
        # 画面铭牌：brand=带小舞台标识；simple=只显示《标题》与署名；none=完全不显示
        self.badge_mode = self.plan.get('badgeMode') or 'simple'
        if self.badge_mode == 'none':
            self.badge_text = ''
        else:
            self.badge_text = '《%s》' % self._trim(self.title, 18)
            if self.badge_mode == 'brand':
                self.badge_text = '小舞台 · ' + self.badge_text
            if self.artist:
                self.badge_text += ' · ' + self._trim(self.artist, 12)

    @staticmethod
    def _trim(s, n):
        s = str(s).strip()
        return s if len(s) <= n else s[:n - 1] + '…'

    def _init_sprites(self):
        self.petal_sprites = [make_petal(k, 64) for k in range(3)]
        self.heart_sprite = make_heart()
        self.star_sprite = make_star()
        self.flock_sprite = make_flock_bird()
        self.orb_sprites = {
            'warm': _radial(160, (255, 228, 165), 40, 2.1),
            'cream': _radial(160, (255, 246, 214), 36, 2.1),
            'cyan': _radial(160, (170, 240, 232), 32, 2.1),
            'pink': _radial(160, (255, 196, 216), 34, 2.1),
        }
        self.glow_sprite = _radial(360, (255, 236, 180), 84, 2.2)
        self.note_colors = [(255, 214, 120, 255), (255, 172, 148, 255), (255, 240, 200, 255)]
        self.notes_sprites = {}
        self.glow_levels = []
        for k in range(6):
            g = self.glow_sprite.copy()
            a = g.getchannel('A').point(lambda v, kk=k: int(v * (0.25 + 0.15 * kk)))
            g.putalpha(a)
            self.glow_levels.append(g)
        # 开场底板遮罩色
        self.dark = Image.new('RGB', (W2, H2), (9, 12, 28))

    def _ensure_valley(self):
        if self.valley_bank is not None:
            return self.valley_bank
        path = os.path.join(CACHE, 'bank_valley.pkl')
        if not os.path.exists(path):
            raise RuntimeError('角色骨骼素材缺失：engine/cache/bank_valley.pkl')
        with open(path, 'rb') as f:
            raw = pickle.load(f)
        poses = []
        for sp, ax, ay in raw['pose']:
            hp = sp.resize((max(1, round(sp.width * 0.5)), max(1, round(sp.height * 0.5))), Image.LANCZOS)
            poses.append((hp, ax * 0.5, ay * 0.5))
        bs, bax, bay = raw['blink']
        blink = (bs.resize((max(1, round(bs.width * 0.5)), max(1, round(bs.height * 0.5))), Image.LANCZOS), bax * 0.5, bay * 0.5)
        self.valley_bank = {'pose': poses, 'blink': blink}
        return self.valley_bank

    def _ensure_fly(self):
        if self.fly_frames is not None:
            return self.fly_frames
        path = os.path.join(CACHE, 'bank_fly.pkl')
        if not os.path.exists(path):
            raise RuntimeError('飞行动画素材缺失：engine/cache/bank_fly.pkl')
        with open(path, 'rb') as f:
            raw = pickle.load(f)
        frames = []
        for sp, ax, ay in raw['frames']:
            hp = sp.resize((max(1, round(sp.width * 0.5)), max(1, round(sp.height * 0.5))), Image.LANCZOS)
            frames.append((hp, ax * 0.5, ay * 0.5))
        self.fly_frames = frames
        return frames

    # ------------------------------------------------------------------ 时间
    def eff(self, t):
        return self.eff_offset + t * self.eff_span

    def cue_at(self, t):
        i = bisect.bisect_right(self.cue_starts, t) - 1
        if i < 0:
            return None
        c = self.cues[i]
        if c['start'] <= t < c['end']:
            return c
        return None

    def pulse(self, te):
        if len(self.beats_eff) == 0:
            return 0.0
        i = int(np.searchsorted(self.beats_eff, te, side='right')) - 1
        if i < 0:
            return 0.0
        dt = te - float(self.beats_eff[i])
        if 0 <= dt < 0.8:
            return math.exp(-dt / 0.16)
        return 0.0

    def pulse_raw(self, t):
        if len(self.raw_beats) == 0:
            return 0.0
        i = int(np.searchsorted(self.raw_beats, t, side='right')) - 1
        if i < 0:
            return 0.0
        dt = t - float(self.raw_beats[i])
        if 0 <= dt < 0.8:
            return math.exp(-dt / 0.16)
        return 0.0

    # ------------------------------------------------------------------ 分层绘制
    def _zoom_rect(self, t):
        z = self.cfg['zoom']
        zf = 1.0 + z * (0.55 + 0.45 * math.sin(2 * math.pi * t / 47.0)) + 0.004 * math.sin(2 * math.pi * t / 19.0 + 0.7)
        fx = 0.50 + 0.022 * math.sin(2 * math.pi * t / 61.0)
        fy = 0.50 + 0.014 * math.sin(2 * math.pi * t / 53.0 + 1.0)
        cw = W2 / zf
        ch = H2 / zf
        x0 = clamp(fx * W2 - cw / 2, 0, W2 - cw)
        y0 = clamp(fy * H2 - ch / 2, 0, H2 - ch)
        return x0, y0, x0 + cw, y0 + ch

    def _base(self, t):
        if self.lvl == 1:
            return self.soft_base.copy()
        x0, y0, x1, y1 = self._zoom_rect(t)
        k = self.mw / W2
        box = (x0 * k, y0 * k, x1 * k, y1 * k)
        rgb = self.master.crop(tuple(int(round(v)) for v in box)).resize((W2, H2), Image.LANCZOS)
        if self.cfg['grade']:
            te = self.eff(t)
            b = self.pulse(te)
            warm = self.warm_layers[min(len(self.warm_layers) - 1, int(round(b * 5)))]
            rgb = ImageChops.add(rgb, warm)
        return rgb.convert('RGBA')

    def _draw_bokeh(self, img, t):
        if not self.bokeh:
            return
        for i, b in enumerate(self.bokeh):
            x = (b['x'] + b['sp'] * t * 0.6) % (W2 + 200) - 100
            y = (b['y'] - b['sp'] * t) % (H2 + 160) - 80
            x += b['sx'] * math.sin(2 * math.pi * b['fy'] * t + b['ph'])
            tw = 0.55 + 0.45 * math.sin(2 * math.pi * b['tw'] * t + b['ph'] * 1.7)
            sp = self.orb_sprites[b['kind']]
            sz = int(b['size'] * (0.85 + 0.15 * tw))
            op = clamp(0.45 + 0.55 * tw)
            spr = sp.resize((sz, sz), Image.BILINEAR)
            if op < 0.98:
                a = spr.getchannel('A').point(lambda v, o=op: int(v * o))
                spr.putalpha(a)
            img.alpha_composite(spr, (int(x - sz / 2), int(y - sz / 2)))

    def _draw_extra_orbs(self, img, t, c, p):
        if self.lvl < 3 or c is None or c['action'] not in ('soothe', 'hug'):
            return
        dur = max(0.1, c['end'] - c['start'])
        for k in range(6):
            age = (t - c['start']) - k * 0.26
            if not (0 <= age <= 2.6):
                continue
            op = clamp(age / 0.4) * clamp((2.6 - age) / 0.8)
            x = W2 * (0.16 + 0.13 * k) + 30 * math.sin(age * 1.1 + k)
            y = H2 * 0.86 - age * 58 + 10 * math.sin(age * 0.9 + k * 1.3)
            sp = self.orb_sprites['warm' if k % 2 == 0 else 'cyan']
            sz = int(120 + 28 * (k % 3))
            spr = sp.resize((sz, sz), Image.BILINEAR)
            spr.putalpha(spr.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(spr, (int(x - sz / 2), int(y - sz / 2)))

    def _draw_bird(self, img, te, t, c, pulse):
        # 自定义角色：单张透明角色图按歌词情绪做呼吸、跳跃、摇摆与轻微旋身
        if self.custom_role is not None:
            role = self.custom_role
            act = c.get('action') if c is not None else ''
            p = clamp((t - c['start']) / max(0.05, c['end'] - c['start'])) if c is not None else 0.0
            scale = 1.0 + 0.035 * pulse
            sp = role.resize((max(1, int(role.width * scale)), max(1, int(role.height * scale))), Image.Resampling.BILINEAR)
            dx = 0.0
            dy = 5.0 * math.sin(2 * math.pi * t / 2.6 + 0.4) - 2.5 * pulse
            if c is not None:
                if act == 'fly':
                    dy -= 8.0 + 9.0 * abs(math.sin(2 * math.pi * 1.3 * (t - c['start'])))
                    dx = 14.0 * math.sin(2 * math.pi * p)
                elif act == 'brave':
                    dy -= 4.0 + 3.0 * math.sin(2 * math.pi * 1.5 * (t - c['start']))
                elif act == 'hug':
                    dy -= 2.0 * math.sin(math.pi * p)
                elif act in ('call', 'sing', 'smile'):
                    dy -= 2.0 * abs(math.sin(2 * math.pi * 2.6 * (t - c['start'])))
            ang = 2.2 * math.sin(2 * math.pi * t / 3.1 + 0.3)
            if c is not None and act == 'hug':
                ang += 3.0 * math.sin(2 * math.pi * p)
            if abs(ang) > 0.05:
                sp = sp.rotate(ang, resample=Image.Resampling.BICUBIC, expand=True)
            cx = W2 * 0.776 + dx
            cy = H2 * 0.37 + dy
            img.alpha_composite(sp, (int(round(cx - sp.width / 2.0)), int(round(cy - sp.height / 2.0))))
            return
        # 飞行段 1：从右上滑入（对应故事 53.3–61.7s）
        if 53.3 <= te <= 61.7:
            p = clamp((te - 53.3) / (61.62 - 53.3))
            q = smooth(p)
            P0, P1, P2, P3 = (1090.0, 75.0), (910.0, 30.0), (764.0, 80.0), (756.0, 190.0)
            u = 1 - q
            x = u ** 3 * P0[0] + 3 * u * u * q * P1[0] + 3 * u * q * q * P2[0] + q ** 3 * P3[0]
            y = u ** 3 * P0[1] + 3 * u * u * q * P1[1] + 3 * u * q * q * P2[1] + q ** 3 * P3[1]
            cycles = 27.0 * p - 4.0 * p * p
            frames = self._ensure_fly()
            sp, ax, ay = frames[int(round((cycles % 1.0) * 12)) % 12]
            img.alpha_composite(sp, (int(x - ax), int(y - ay)))
            return
        # 飞行段 2：短暂掠过天空（对应故事 155.0–160.0s）
        if 155.0 <= te < 160.0:
            p = (te - 155.0) / 5.0
            q = smooth(p)
            x = lerp(810.0, 120.0, q)
            y = lerp(200.0, 70.0, q) - 22.0 * math.sin(math.pi * q)
            frames = self._ensure_fly()
            sp, ax, ay = frames[int((te * 7.5)) % 12]
            img.alpha_composite(sp, (int(x - ax), int(y - ay)))
            return
        # 站立 / 歌唱
        bank = self._ensure_valley()
        amt = 0.0
        if c is not None:
            act = c.get('action', 'sing')
            p = clamp((t - c['start']) / max(0.05, c['end'] - c['start']))
            el = t - c['start']
            if act in ('call', 'sing', 'smile'):
                amt = (0.55 + 0.38 * math.sin(math.pi * p) ** 0.6) * (0.82 + 0.18 * math.sin(2 * math.pi * 3.05 * el + 0.4))
            elif act == 'brave':
                amt = 0.86 * (0.72 + 0.28 * math.sin(2 * math.pi * 2.8 * el))
            elif act == 'fly':
                amt = 0.42 * (0.65 + 0.35 * math.sin(2 * math.pi * 2.2 * el))
            elif act == 'hug':
                amt = 0.28 * (0.55 + 0.45 * math.sin(2 * math.pi * 1.8 * el))
            elif act == 'soothe':
                amt = 0.18
            else:
                amt = 0.22 * (0.6 + 0.4 * math.sin(2 * math.pi * 1.6 * el))
            edge = smooth(min(1.0, (t - c['start']) / 0.10, (c['end'] - t) / 0.14))
            amt *= edge
        amt = clamp(amt + 0.16 * pulse)
        idx = int(round(amt * 15))
        blink = (idx <= 1 and ((t - 3.2) % 4.35) < 0.14)
        if blink:
            sp, ax, ay = bank['blink']
        else:
            sp, ax, ay = bank['pose'][idx]
        bob = 1.6 * math.sin(2 * math.pi * t / 2.6 + 0.4)
        dy = bob
        if c is not None:
            act = c.get('action')
            if act == 'fly':
                dy -= 4.0 + 3.0 * abs(math.sin(2 * math.pi * 1.3 * (t - c['start'])))
            elif act == 'brave':
                dy -= 2.5 + 2.0 * math.sin(2 * math.pi * 1.5 * (t - c['start']))
            elif act == 'hug':
                dy -= 1.0 * math.sin(math.pi * clamp((t - c['start']) / max(0.1, c['end'] - c['start'])))
        dy -= 1.8 * pulse
        # 站立锚点：设计坐标 (1490,472) → 半分辨率 (745,236)
        img.alpha_composite(sp, (int(round(1490 / 2 - ax)), int(round(472 / 2 + dy - ay))))

    def _draw_glow(self, img, t, c, pulse):
        if not self.cfg['glow'] or self.custom_bg:
            return
        k = 0
        if c is not None:
            if c['action'] in ('call', 'sing', 'smile', 'brave', 'fly'):
                k = 3 + int(round(pulse * 2))
            elif c['action'] in ('soothe', 'hug'):
                k = 2 + int(round(pulse))
        k = clamp(k, 0, len(self.glow_levels) - 1)
        g = self.glow_levels[k]
        gw = g.width
        img.alpha_composite(g, (int(742 - gw / 2), int(168 - gw / 2)))
        if self.lvl >= 3 and pulse > 0.05:
            g2 = self.glow_levels[min(1, len(self.glow_levels) - 1)]
            img.alpha_composite(g2, (int(712 - gw / 2), int(128 - gw / 2)))

    def _draw_flock(self, img, t, c):
        if not self.cfg['flock'] or c is None or c['action'] != 'fly':
            return
        p = clamp((t - c['start']) / max(0.1, c['end'] - c['start']))
        for i in range(5):
            x = 0.30 * W2 + i * 34 + p * 205 + 12 * math.sin(2 * math.pi * p + i * 0.7)
            y = 0.17 * H2 + 18 * math.sin(2 * math.pi * (p * 1.3) + i * 1.1) + (i % 2) * 9
            sp = self.flock_sprite
            img.alpha_composite(sp, (int(x), int(y)))

    def _draw_petals(self, img, t, pulse):
        span_x, span_y = W2 + 120, H2 + 140
        for p in self.petals:
            x = (p['x0'] + p['vx'] * t + p['sw'] * math.sin(2 * math.pi * p['fq'] * t + p['ph'])) % span_x - 60
            y = (p['y0'] + p['vy'] * t + 5.0 * math.sin(2 * math.pi * p['fq'] * 0.7 * t + p['ph'] * 1.3)) % span_y - 70
            ang = p['rot0'] + p['rotv'] * t
            base = self.petal_sprites[p['kind']]
            sz = max(7, int(round(base.width * p['scale'])))
            sp = base.resize((sz, sz), Image.BILINEAR).rotate(ang, resample=Image.BILINEAR, expand=True)
            a = sp.getchannel('A')
            sp.putalpha(a.point(lambda v: int(v * 0.90)))
            img.alpha_composite(sp, (int(x - sp.width / 2), int(y - sp.height / 2)))

    def _draw_notes(self, img, t, c):
        if c is None or c['action'] not in ('call', 'sing', 'smile', 'soothe', 'brave', 'hug'):
            return
        dur = max(0.1, c['end'] - c['start'])
        n = self.cfg['notes']
        origin_x, origin_y = 0.745 * W2, 0.205 * H2
        for k in range(n):
            emit = c['start'] + dur * (0.10 + 0.74 * k / max(1, n - 1 if n > 1 else 1))
            age = t - emit
            life = 2.05 + 0.18 * k
            if not (0 <= age <= life):
                continue
            fin = smooth(age / 0.22)
            fout = smooth((life - age) / 0.65)
            op = 0.96 * fin * fout
            grow = min(1.0, age / 0.45)
            x = origin_x + (-20 - 12 * k) * age - (14 if k % 2 else 0) + 16 * math.sin(2 * math.pi * (0.4 + 0.08 * k) * age + k * 1.3) * grow
            y = origin_y - (54 + 10 * (k % 2)) * age + 7.0 * math.sin(2 * math.pi * 0.42 * age + k * 1.9) * grow
            kind = k % 2
            color = self.note_colors[k % len(self.note_colors)]
            key = (c['start'], k)
            if key not in self.notes_sprites:
                size = 52 + (8 if k % 2 else 0) + (6 if self.lvl >= 3 else 0)
                self.notes_sprites[key] = make_note(kind, size, color)
            sp = self.notes_sprites[key]
            if op < 0.99:
                sp = sp.copy()
                sp.putalpha(sp.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(sp, (int(x - sp.width / 2), int(y - sp.height / 2)))

    def _draw_hearts(self, img, t, c):
        if c is None or c['action'] != 'hug':
            return
        n = self.cfg['hearts']
        dur = max(0.1, c['end'] - c['start'])
        for k in range(n):
            emit = c['start'] + dur * (0.02 + 0.58 * (k / max(1, n)))
            age = t - emit
            life = 1.65 + 0.12 * (k % 3)
            if not (0 <= age <= life):
                continue
            op = clamp(age / 0.25) * clamp((life - age) / 0.55)
            left = (k % 2 == 0)
            col = k // 2
            if left:
                x = W2 * (0.07 + 0.11 * (col % 4)) + 12 * math.sin(age * 2.0 + k)
            else:
                x = W2 * (0.94 - 0.11 * (col % 4)) + 12 * math.sin(age * 2.0 + k)
            y = H2 - 8 - age * (62 + 16 * (k % 3))
            base = self.heart_sprite
            sz = int(base.width * (0.62 + 0.08 * (k % 3)))
            sp = base.resize((sz, sz), Image.BILINEAR)
            sp.putalpha(sp.getchannel('A').point(lambda v, o=op: int(v * o)))
            img.alpha_composite(sp, (int(x - sz / 2), int(y - sz / 2)))

    def _draw_stars(self, img, t, c):
        if c is None or c['action'] != 'brave' or self.cfg['stars'] <= 0:
            return
        n = self.cfg['stars']
        dur = max(0.1, c['end'] - c['start'])
        cx, cy = 0.742 * W2, 0.205 * H2
        rng = random.Random(self.star_seed + int(c['start'] * 100))
        bursts = 4
        for b in range(bursts):
            bt = c['start'] + dur * (0.04 + 0.22 * b)
            age = t - bt
            if not (0 <= age <= 1.05):
                continue
            for j in range(max(1, n // bursts)):
                ang = rng.uniform(-math.pi, math.pi * 0.35)
                spd = rng.uniform(34, 96)
                dist = 10 + age * spd
                x = cx + math.cos(ang) * dist * 1.25
                y = cy + math.sin(ang) * dist * 0.9
                if x < 5 or x > W2 - 5 or y < 5 or y > H2 - 5:
                    continue
                op = clamp(age / 0.10) * clamp((1.05 - age) / 0.5)
                sz = int(self.star_sprite.width * (0.5 + 0.5 * ((j % 3) / 2.0)) * (0.8 + 0.25 * math.sin(age * 10 + j)))
                sz = max(6, sz)
                sp = self.star_sprite.resize((sz, sz), Image.BILINEAR)
                sp.putalpha(sp.getchannel('A').point(lambda v, o=op: int(v * o)))
                img.alpha_composite(sp, (int(x - sz / 2), int(y - sz / 2)))

    def _draw_rings(self, img, t, c):
        if not self.cfg['rings'] or c is None or c['action'] not in ('brave', 'call'):
            return
        dur = max(0.1, c['end'] - c['start'])
        if c['action'] == 'brave':
            centers = [(0.742 * W2, 0.20 * H2)]
            maxr = 150
        else:
            centers = [(0.745 * W2, 0.185 * H2)]
            maxr = 95
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for k in range(2):
            age = (t - c['start']) - k * 0.22
            if not (0 <= age <= 1.0):
                continue
            r = 18 + age * maxr
            a = int(110 * clamp(age / 0.12) * clamp((1.0 - age) / 0.45))
            for cx, cy in centers:
                d.ellipse([cx - r, cy - r * 0.85, cx + r, cy + r * 0.85], outline=(255, 226, 150, a), width=3)
        img.alpha_composite(ov)

    # ------------------------------------------------------------------ UI
    def _draw_ui(self, img, t, c):
        ov = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        # 画面铭牌（badgeMode=none 时不绘制）
        if self.badge_mode != 'none' and self.badge_text:
            bf = get_font(FONT_BOLD, 18)
            bw = d.textlength(self.badge_text, font=bf)
            bx0, by0, bh = 22, 20, 32
            bx1 = bx0 + bw + 46
            d.rounded_rectangle([bx0, by0, bx1, by0 + bh], radius=16, fill=(18, 38, 68, 112))
            d.ellipse([bx0 + 15, by0 + 12, bx0 + 23, by0 + 20], fill=(255, 224, 140, 250))
            d.text((bx0 + 31, by0 + 15), self.badge_text, font=bf, fill=(255, 255, 255, 242), anchor='lm')
        # 歌词字幕
        if self.subs and c is not None:
            text = c['text']
            size = 46
            max_w = int(W2 * 0.72)
            while size > 27:
                f = get_font(FONT_BOLD, size)
                tw = d.textlength(text, font=f)
                if tw <= max_w:
                    break
                size -= 2
            f = get_font(FONT_BOLD, size)
            tw = d.textlength(text, font=f)
            pad_x, half_h = 34, 28
            cy = H2 - 34 - half_h
            px0 = (W2 - tw) / 2 - pad_x
            px1 = (W2 + tw) / 2 + pad_x
            d.rounded_rectangle([px0, cy - half_h, px1, cy + half_h], radius=28, fill=(14, 24, 42, 158))
            # 逐字高亮
            x = (W2 - tw) / 2
            dur = max(0.1, c['end'] - c['start'])
            prog = clamp((t - c['start']) / dur)
            sung = prog * max(1, len(text))
            for i, ch in enumerate(text):
                cw = d.textlength(ch, font=f)
                cx = x + cw / 2
                d.text((cx, cy), ch, font=f, fill=(255, 255, 255, 250), anchor='mm', stroke_width=4, stroke_fill=(22, 30, 48, 240))
                g = clamp(sung - i)
                if g > 0.02:
                    d.text((cx, cy), ch, font=f, fill=(255, 216, 126, int(255 * g)), anchor='mm', stroke_width=4, stroke_fill=(22, 30, 48, 240))
                x += cw
        img.alpha_composite(ov)

    # ------------------------------------------------------------------ 合成
    def render(self, t):
        if self.cinema is not None:
            c = self.cue_at(t)
            img = self.cinema.render(t)
            self._draw_ui(img, t, c)
            rgb = img.convert('RGB')
            fade = min(smooth(t / 0.45), smooth((self.duration - t) / 0.55))
            if fade < 0.999:
                rgb = Image.blend(self.dark, rgb, clamp(fade))
            return rgb
        cfg = self.cfg
        te = self.eff(t)
        c = self.cue_at(t)
        pulse = self.pulse(te)
        img = self._base(t)
        self._draw_bokeh(img, t)
        self._draw_glow(img, t, c, pulse)
        self._draw_bird(img, te, t, c, pulse)
        self._draw_extra_orbs(img, t, c, 0.0)
        if not self.custom_bg:
            self._draw_flock(img, t, c)
        self._draw_petals(img, t, pulse)
        if not self.custom_bg:
            self._draw_rings(img, t, c)
            self._draw_stars(img, t, c)
        self._draw_notes(img, t, c)
        self._draw_hearts(img, t, c)
        self._draw_ui(img, t, c)
        # 开场 / 收尾柔和淡入淡出（首个/最后 0.35s）
        rgb = img.convert('RGB')
        fade = min(smooth(t / 0.45), smooth((self.duration - t) / 0.55))
        if fade < 0.999:
            rgb = Image.blend(self.dark, rgb, clamp(fade))
        return rgb


# ----------------------------------------------------------------------------
# 预览 / 视频生成
# ----------------------------------------------------------------------------

def _plan_ffmpeg_encode(path, start, end, fps=FPS):
    ff = find_ffmpeg()
    dur = (end - start) / fps
    cmd = [ff, '-y', '-hide_banner', '-loglevel', 'error',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W2, H2), '-r', str(fps), '-i', '-',
           '-vf', 'scale=%d:%d:flags=lanczos,format=yuv420p' % (W, H),
           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19',
           '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def cmd_preview(args):
    plan = json.load(open(args.plan, encoding='utf-8'))
    os.makedirs(args.outdir, exist_ok=True)
    stage = Stage(plan, subs=resolve_subs(plan, args.subs))
    files = []
    times = [p['t'] for p in plan.get('previewTimes') or []]
    if not times:
        times = [plan['duration'] * f for f in (0.12, 0.35, 0.62, 0.88)]
    for i, t in enumerate(times):
        t = max(0.0, min(plan['duration'] - 0.05, float(t)))
        im = stage.render(t)
        name = 'pv_%02d.jpg' % i
        path = os.path.join(args.outdir, name)
        im.save(path, quality=90, subsampling=0)
        cue = stage.cue_at(t) or {}
        row = {'file': name, 't': round(t, 2), 'text': cue.get('text', ''), 'action': cue.get('action', '')}
        if stage.cinema is not None:
            act = stage.cinema.act_at(t)
            row['scene'] = int(act.get('no', 0))
            row['sceneTitle'] = act.get('title', '')
            row['sceneKind'] = act.get('kind', '')
        files.append(row)
    print(json.dumps({'ok': True, 'files': files}, ensure_ascii=False))


def cmd_worker(args):
    plan = json.load(open(args.plan, encoding='utf-8'))
    stage = Stage(plan, subs=args.subs)
    start = int(args.start)
    end = int(args.end)
    prog = getattr(args, 'progress', '') or ''
    done = 0

    def report():
        if not prog:
            return
        try:
            tmp = prog + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                f.write(str(done))
            os.replace(tmp, prog)
        except Exception:
            pass

    proc = _plan_ffmpeg_encode(args.out, start, end)
    try:
        for fi in range(start, end):
            im = stage.render(fi / float(FPS))
            proc.stdin.write(im.tobytes())
            done += 1
            if prog and done % 10 == 0:
                report()
        proc.stdin.close()
        err = proc.stderr.read().decode('utf-8', 'replace')
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError('ffmpeg encode failed: ' + err[-500:])
        report()
    finally:
        if proc.poll() is None:
            proc.kill()
    print(json.dumps({'ok': True, 'out': args.out, 'frames': end - start}, ensure_ascii=False))


def _concat_and_mux(parts, list_path, audio, out, duration):
    ff = find_ffmpeg()
    with open(list_path, 'w', encoding='utf-8') as f:
        for p in parts:
            f.write("file '%s'\n" % p.replace('\\', '/'))
    cmd = [ff, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list_path,
           '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
           '-t', '%.3f' % duration, '-movflags', '+faststart',
           '-metadata', 'title=xiaowutai', '-metadata', 'comment=made with xiaowutai m1', out]
    r = subprocess.run(cmd, capture_output=True, timeout=1800)
    if r.returncode != 0:
        raise RuntimeError('mux failed: ' + r.stderr.decode('utf-8', 'replace')[-500:])


def cmd_video(args):
    plan = json.load(open(args.plan, encoding='utf-8'))
    dur = float(plan['duration'])
    total = max(1, int(round(dur * FPS)))
    audio = plan.get('audio')
    if not audio or not os.path.exists(audio):
        raise RuntimeError('找不到伴奏音频，请重新上传或使用示例伴奏。')
    work = os.path.join(TMP_ROOT, 'job_%d' % int(time.time() * 1000))
    os.makedirs(work, exist_ok=True)
    workers = max(1, min(int(args.workers), total))
    # 段边界取整到 30 帧的倍数
    bounds = [0]
    for k in range(1, workers + 1):
        bounds.append(min(total, int(round(k * total / workers))))
    bounds = sorted(set(bounds))
    subs = resolve_subs(plan, args.subs)
    cmds = []
    parts = []
    for i in range(len(bounds) - 1):
        s, e = bounds[i], bounds[i + 1]
        if e <= s:
            continue
        seg = os.path.join(work, 'seg_%03d.mp4' % i)
        prog = os.path.join(work, 'prog_%03d.txt' % i)
        parts.append(seg)
        cmds.append([sys.executable, os.path.abspath(__file__), 'worker', '--plan', args.plan, '--subs', 'on' if subs else 'off',
                     '--out', seg, '--start', str(s), '--end', str(e), '--progress', prog])
    max_par = max(1, min(int(args.parallel), len(cmds)))
    running = []
    errors = []
    idx = 0

    def launch(cmd):
        return subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding='utf-8', errors='replace')

    while idx < len(cmds) or running:
        while idx < len(cmds) and len(running) < max_par:
            running.append(launch(cmds[idx]))
            idx += 1
        time.sleep(0.35)
        try:
            done = 0
            for pf in os.listdir(work):
                if pf.startswith('prog_') and pf.endswith('.txt'):
                    try:
                        done += int(open(os.path.join(work, pf), encoding='utf-8').read().strip() or '0')
                    except Exception:
                        pass
            print('PROGRESS %d/%d' % (min(done, total), total), flush=True)
        except Exception:
            pass
        still = []
        for proc in running:
            rc = proc.poll()
            if rc is None:
                still.append(proc)
            else:
                out, err = proc.communicate()
                if rc != 0:
                    errors.append((rc, (err or out or '')[-800:]))
        running = still
        if errors:
            for proc in running:
                try:
                    proc.kill()
                except Exception:
                    pass
            raise RuntimeError('渲染子进程失败：' + str(errors[0][1]))
    missing = [p for p in parts if not os.path.exists(p)]
    if missing:
        raise RuntimeError('分段渲染输出缺失：' + str(missing[:3]))
    _concat_and_mux(parts, os.path.join(work, 'concat.txt'), audio, args.out, dur)
    print(json.dumps({'ok': True, 'out': args.out, 'duration': dur, 'frames': total,
                      'subs': subs, 'complexity': plan.get('complexity')}, ensure_ascii=False))
    try:
        import shutil
        shutil.rmtree(work, ignore_errors=True)
    except Exception:
        pass


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    p1 = sub.add_parser('preview')
    p1.add_argument('--plan', required=True)
    p1.add_argument('--outdir', required=True)
    p1.add_argument('--subs', choices=['on', 'off', 'auto'], default='auto')
    p2 = sub.add_parser('video')
    p2.add_argument('--plan', required=True)
    p2.add_argument('--out', required=True)
    p2.add_argument('--subs', choices=['on', 'off', 'auto'], default='auto')
    p2.add_argument('--workers', type=int, default=4)
    p2.add_argument('--parallel', type=int, default=4)
    p3 = sub.add_parser('worker')
    p3.add_argument('--plan', required=True)
    p3.add_argument('--out', required=True)
    p3.add_argument('--subs', choices=['on', 'off', 'auto'], default='auto')
    p3.add_argument('--start', type=int, required=True)
    p3.add_argument('--end', type=int, required=True)
    p3.add_argument('--progress', default='')
    a = ap.parse_args()
    try:
        if a.cmd == 'preview':
            cmd_preview(a)
        elif a.cmd == 'worker':
            cmd_worker(a)
        elif a.cmd == 'video':
            cmd_video(a)
    except Exception as e:
        print(json.dumps({'ok': False, 'error': str(e)}, ensure_ascii=False))
        sys.exit(2)


if __name__ == '__main__':
    main()
