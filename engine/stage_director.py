# -*- coding: utf-8 -*-
"""小舞台 · 场景导演（纯标准库）

把一段任意长度的伴奏/歌曲切成 1–12 幕，并为每一幕选一个镜头主题。
align.py 用它来生成 plan['show'] 与分幕预览时间点；render_m1.py 用它渲染。
"""
import bisect
import math

CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']

# 12 个镜头主题，按「开场 → 展开 → 高潮 → 收尾」的顺序排列。
SCENES = [
    {'kind': 'dawn',      'title': '晨光序曲',   'sub': '从晨雾里出现，向观众挥手'},
    {'kind': 'dance',     'title': '林间起舞',   'sub': '镜头跟拍，跟着节拍蹦跳摇摆'},
    {'kind': 'fly',       'title': '飞越云端',   'sub': '掠过天空，拖出闪亮轨迹'},
    {'kind': 'chorus',    'title': '花丛合唱',   'sub': '主角和两个小伙伴一起摇摆'},
    {'kind': 'spin',      'title': '午后旋舞',   'sub': '大特写旋转，彩带绕圈飞舞'},
    {'kind': 'night',     'title': '星夜漫游',   'sub': '夜空变色，星星萤火环绕漂浮'},
    {'kind': 'parade',    'title': '彩虹巡游',   'sub': '横摇镜头，角色蹦跳穿过彩虹'},
    {'kind': 'clouds',    'title': '云端合唱',   'sub': '三个小伙伴踩着云朵合唱'},
    {'kind': 'fireflies', 'title': '萤火之舞',   'sub': '暮色萤火里发光摇摆'},
    {'kind': 'waltz',     'title': '黄昏华尔兹', 'sub': '金色黄昏，双人摇摆转圈'},
    {'kind': 'galaxy',    'title': '星河遨游',   'sub': '星河旋转，流星划过夜空'},
    {'kind': 'finale',    'title': '晚安尾声',   'sub': '灯光渐柔，挥手谢幕'},
]


def _clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def build_show(duration, beats, preview_count=6):
    """返回按时间排序的幕列表。每幕 >=3 秒（极短歌曲除外），最多 12 幕。"""
    duration = max(0.5, float(duration))
    preview_count = int(preview_count or 6)
    beat_list = sorted(float(b) for b in (beats or []) if 0.0 < float(b) < duration)
    # 长歌每 16 秒左右换一幕；3 分 41 秒 → 12 幕；短歌至少覆盖用户选择的预览张数。
    want = max(preview_count, int(math.ceil(duration / 16.0)), 4)
    max_by_dur = max(1, int(duration // 3.0))
    n = max(1, min(12, want, max_by_dur))
    if n == 1:
        scene_ids = [0]
    else:
        scene_ids = []
        for i in range(n):
            k = int(round(i * (len(SCENES) - 1) / float(n - 1)))
            if scene_ids and k <= scene_ids[-1]:
                k = scene_ids[-1] + 1
            scene_ids.append(min(len(SCENES) - 1, k))
        scene_ids[-1] = len(SCENES) - 1
    # 幕边界：先取等分点，再向最近的节拍吸附（1.2 秒以内）。
    bounds = [0.0]
    for i in range(1, n):
        target = duration * i / float(n)
        snapped = target
        if beat_list:
            pos = bisect.bisect_left(beat_list, target)
            cands = [beat_list[j] for j in (pos - 1, pos) if 0 <= j < len(beat_list)]
            if cands:
                near = min(cands, key=lambda b: abs(b - target))
                if abs(near - target) <= 1.2 and near - bounds[-1] >= 1.2 and duration - near >= 1.0:
                    snapped = near
        if snapped <= bounds[-1] + 0.05:
            snapped = min(duration, bounds[-1] + duration / float(n))
        bounds.append(round(snapped, 3))
    bounds.append(round(duration, 3))
    acts = []
    for i in range(n):
        s = SCENES[scene_ids[i]]
        acts.append({
            'index': i, 'no': i + 1, 'sceneNo': CN_NUM[i],
            'scene': scene_ids[i], 'kind': s['kind'], 'title': s['title'], 'sub': s['sub'],
            'start': bounds[i], 'end': bounds[i + 1],
        })
    return acts


def _even_indices(n, k):
    if k <= 0:
        return []
    if k == 1:
        return [n // 2]
    if k <= n:
        out = []
        for i in range(k):
            idx = int(round(i * (n - 1) / float(k - 1)))
            if out and idx <= out[-1]:
                idx = out[-1] + 1
            out.append(min(n - 1, idx))
        out[-1] = n - 1 if k == n else out[-1]
        # 若因去重/修正出现重复，回退为等距切片
        if len(set(out)) != len(out):
            out = [min(n - 1, int(round(i * (n - 1) / float(k - 1)))) for i in range(k)]
        return out
    # 预览张数多于幕数（极短歌曲）：每幕取中点，再补若干幕内时刻。
    out = list(range(n))
    extra = k - n
    t = 0.25
    while len(out) < k:
        out.append(int((t * (len(out) + 1)) % n))
        t += 0.137
    return out[:k]


def pick_preview_times(show, preview_count=6, cues=None):
    """优先保证「每张预览落在一个不同的场景里」。"""
    n = max(1, len(show))
    k = max(1, int(preview_count or 6))
    idxs = _even_indices(n, k)
    cue_list = list(cues or [])
    out = []
    used_times = []
    prio = {'hug': 6, 'fly': 5, 'brave': 5, 'call': 4, 'sing': 4, 'smile': 3, 'soothe': 2}
    for idx in idxs:
        act = show[idx]
        t = (act['start'] + act['end']) / 2.0
        cue_idx = -1
        if cue_list:
            inside = []
            for ci, c in enumerate(cue_list):
                if c['end'] <= act['start'] or c['start'] >= act['end']:
                    continue
                inside.append((max(prio.get(c.get('action'), 1), 0), -ci, ci, c))
            if inside:
                inside.sort(reverse=True)
                _, _, cue_idx, c = inside[0]
                t = c['start'] + min(0.9, max(0.0, c['end'] - c['start']) * 0.55)
        lo = act['start'] + 0.18
        hi = act['end'] - 0.18
        t = max(lo, min(hi, t))
        # 避免极端情况下时间点重合
        guard = 0
        while any(abs(t - u) < 0.05 for u in used_times) and guard < 20:
            t = min(hi, t + 0.15)
            guard += 1
        used_times.append(t)
        out.append({
            't': round(t, 2), 'index': int(cue_idx),
            'scene': int(act['no']), 'sceneTitle': act['title'], 'sceneKind': act['kind'],
        })
    out.sort(key=lambda d: d['t'])
    return out
