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

# 歌词关键词 → 场景。不是“语义大模型分镜”，但能让画面主题跟着歌词内容变化：
# 例如“星空/夜晚”优先选星夜/萤火/星河；“飞/天空/云”优先选飞越云端/云端合唱；
# “拥抱/温暖/爱”优先选黄昏华尔兹；“彩虹/跳舞/朋友/合唱”分别对应巡游/旋舞/合唱。
SCENE_KEYWORDS = {
    'dawn': ['早安', '太阳', '晨', '清晨', '亮晶晶', '醒来', '起床', '新的一天', '希望', '明亮'],
    'dance': ['舞', '跳', '摇', '摆', '拍手', '节拍', '律动', '欢快', '开心', '蹦', '蝴蝶', '花'],
    'fly': ['飞', '翅膀', '天空', '白云', '云朵', '远方', '天涯', '海角', '翱翔', '小鸟', '高处'],
    'chorus': ['合唱', '朋友', '伙伴', '一起', '大家', '我们', '欢唱', '歌声', '歌谣'],
    'spin': ['转', '旋转', '圈', '旋风', '裙摆', '彩带', '万花筒'],
    'night': ['夜', '晚', '星', '月亮', '月光', '梦', '安静', '睡', '萤火虫', '晚安'],
    'parade': ['彩虹', '欢庆', '节日', '巡游', '热闹', '蹦蹦跳跳', '游行'],
    'clouds': ['云', '白云', '云端', '天空', '飞翔'],
    'fireflies': ['萤火', '夏夜', '虫鸣', '微风', '夜色', '星光', '闪烁'],
    'waltz': ['爱', '拥抱', '怀抱', '温暖', '亲吻', '妈妈', '爸爸', '家人', '手牵手', '华尔兹', '想你'],
    'galaxy': ['宇宙', '星河', '银河', '流星', '太空', '星辰', '星海', '浩瀚'],
    'finale': ['晚安', '再见', '谢谢', '谢幕', '回家', '结束', '梦中', '明天见'],
}

ACTION_SCENE_BONUS = {
    'soothe': {'night': 2.5, 'fireflies': 2.0, 'clouds': 1.0, 'finale': 1.0},
    'fly': {'fly': 4.0, 'clouds': 3.0, 'parade': 1.0},
    'brave': {'dawn': 2.0, 'fly': 2.0, 'dance': 1.0, 'chorus': 1.0},
    'hug': {'waltz': 4.0, 'fireflies': 2.0, 'finale': 2.0},
    'smile': {'dawn': 2.0, 'dance': 2.0, 'chorus': 2.0, 'parade': 2.0, 'spin': 1.0},
    'call': {'chorus': 3.0, 'dawn': 2.0, 'parade': 2.0},
    'sing': {'chorus': 3.0, 'dawn': 2.0, 'dance': 1.0},
}


def _clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def _scene_scores(cue_list, start, end):
    """给 12 个场景打分：歌词关键词 + 歌词动作（call/fly/hug/smile…）。"""
    text_parts = []
    actions = set()
    for c in cue_list or []:
        cs = float(c.get('start', -1))
        ce = float(c.get('end', cs + 1))
        if ce <= start or cs >= end:
            continue
        text_parts.append(str(c.get('text') or ''))
        if c.get('action'):
            actions.add(c['action'])
    text = ' '.join(text_parts)
    scores = {s['kind']: 0.0 for s in SCENES}
    for kind, words in SCENE_KEYWORDS.items():
        if kind not in scores:
            continue
        for w in words:
            n = text.count(w)
            if n:
                scores[kind] += 2.0 * n
    for act in actions:
        for kind, bonus in ACTION_SCENE_BONUS.get(act, {}).items():
            if kind in scores:
                scores[kind] += bonus
    return scores


def build_show(duration, beats, preview_count=6, cues=None):
    """返回按时间排序的幕列表。每幕 >=3 秒（极短歌曲除外），最多 12 幕。"""
    duration = max(0.5, float(duration))
    preview_count = int(preview_count or 6)
    beat_list = sorted(float(b) for b in (beats or []) if 0.0 < float(b) < duration)
    # 长歌每 16 秒左右换一幕；3 分 41 秒 → 12 幕；短歌至少覆盖用户选择的预览张数。
    want = max(preview_count, int(math.ceil(duration / 16.0)), 4)
    max_by_dur = max(1, int(duration // 3.0))
    n = max(1, min(12, want, max_by_dur))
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
    # 默认按「开场 → 展开 → 收尾」均匀选景；有歌词时，中间幕根据歌词关键词与动作
    # 重新挑选更贴合歌词的场景（首幕保持晨光、末幕保持晚安，保证开场/收尾完整）。
    if n == 1:
        scene_ids = [0]
    else:
        base = []
        for i in range(n):
            k = int(round(i * (len(SCENES) - 1) / float(n - 1)))
            if base and k <= base[-1]:
                k = base[-1] + 1
            base.append(min(len(SCENES) - 1, k))
        base[-1] = len(SCENES) - 1
        cue_list = list(cues or [])
        if cue_list:
            scene_ids = [0] + [None] * (n - 2) + [len(SCENES) - 1]
            used = {0, len(SCENES) - 1}
            for i in range(1, n - 1):
                scores = _scene_scores(cue_list, bounds[i], bounds[i + 1])
                best_k, best_val = None, None
                for k, s in enumerate(SCENES):
                    if k in used:
                        continue
                    # 0.9 的基线偏好让没有歌词线索时接近默认均匀分镜；
                    # 歌词命中（每个关键词 +2）足以重排场景顺序。
                    val = scores.get(s['kind'], 0.0) + (0.9 if k == base[i] else 0.0) - 0.02 * abs(k - base[i])
                    if best_val is None or val > best_val:
                        best_k, best_val = k, val
                scene_ids[i] = best_k
                used.add(best_k)
        else:
            scene_ids = base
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
