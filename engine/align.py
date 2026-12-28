# -*- coding: utf-8 -*-
"""小舞台 M1 · 歌词对齐与编排 (prepare plan.json / SRT)."""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ACTIONS = ['call', 'smile', 'soothe', 'fly', 'brave', 'hug']
SOOTHE_KW = ['哭', '泪', '悲伤', '难过', '孤单', '忘掉', '烦恼', '安静', '夜晚', '星星', '月光', '睡']
FLY_KW = ['飞', '天涯', '海角', '翅膀', '天空', '白云', '彩虹', '远方']
HUG_KW = ['怀抱', '拥抱', '陪你', '温暖', '直到老', '晚安', '爱你', '想你']
BRAVE_KW = ['勇敢', '力量', '希望', '呼喊', '长大', '梦想', '坚强', '不怕']
SMILE_KW = ['笑', '快乐', '开心', '幸福', '美妙', '美丽', '春天', '夏天', '秋天', '冬天', '阳光', '花香', '舞蹈', '蝴蝶', '秘密', '甜蜜']
CALL_KW = ['布谷', '在声声叫', '唱着', '歌谣', '啦啦', '叫', '唱', '歌']


def find_ffmpeg():
    for p in [os.environ.get('XIAOWUTAI_FFMPEG'), os.environ.get('FFMPEG'), shutil.which('ffmpeg')]:
        if p and os.path.exists(p):
            return p
    return 'ffmpeg'


def find_ffprobe(ffmpeg):
    cand = os.path.join(os.path.dirname(ffmpeg), 'ffprobe.exe')
    if os.path.exists(cand):
        return cand
    return shutil.which('ffprobe')


def duration_of(path):
    ff = find_ffmpeg()
    fp = find_ffprobe(ff)
    if fp:
        try:
            out = subprocess.run([fp, '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path],
                                 capture_output=True, text=True, timeout=60)
            d = float(out.stdout.strip())
            if d > 0:
                return d
        except Exception:
            pass
    # fallback: ffmpeg 读取时长（无需 ffprobe）
    try:
        r = subprocess.run([ff, '-hide_banner', '-i', path], capture_output=True, text=True, errors='replace', timeout=60)
        m = re.search(r'Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)', r.stderr)
        if m:
            h, mi, s = m.groups()
            return int(h) * 3600 + int(mi) * 60 + float(s)
    except Exception:
        pass
    # 最后兜底：解码到 null 并解析 time=
    r = subprocess.run([ff, '-hide_banner', '-i', path, '-f', 'null', '-'], capture_output=True, text=True, errors='replace', timeout=900)
    m = list(re.finditer(r'time=(\d+):(\d+):(\d+\.\d+)', r.stderr))
    if m:
        h, mi, s = m[-1].groups()
        return int(h) * 3600 + int(mi) * 60 + float(s)
    raise RuntimeError('无法读取音频时长')


def decode_mono(path, sr=16000):
    ff = find_ffmpeg()
    r = subprocess.run([ff, '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'],
                       capture_output=True, timeout=600)
    if r.returncode != 0:
        raise RuntimeError('音频解码失败：' + r.stderr.decode('utf-8', 'replace')[-300:])
    return np.frombuffer(r.stdout, dtype=np.int16).astype(np.float32) / 32768.0


def analyze_onsets(path, duration, sr=22050, hop=512):
    try:
        x = decode_mono(path, sr)
    except Exception:
        return []
    if len(x) < sr:
        return []
    n = max(1, len(x) // hop)
    frames = x[:n * hop].reshape(n, hop)
    env = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-9)
    logenv = np.log1p(50.0 * env)
    flux = np.diff(logenv, prepend=logenv[0])
    flux = np.maximum(flux, 0)
    # smooth slightly
    k = np.array([0.25, 0.5, 0.25])
    flux = np.convolve(flux, k, mode='same')
    times = np.arange(n) * hop / sr
    if flux.max() <= 0:
        return []
    th = float(np.mean(flux) + 0.9 * np.std(flux))
    peaks = []
    last = -10.0
    for i in range(1, n - 1):
        if flux[i] > th and flux[i] >= flux[i - 1] and flux[i] > flux[i + 1]:
            t = float(times[i])
            if t - last >= 0.24:
                peaks.append(round(t, 2))
                last = t
    return [t for t in peaks if 0.05 < t < duration - 0.05]


def fmt_lrc(t):
    if t < 0:
        t = 0
    m = int(t // 60)
    s = t - m * 60
    return '[%02d:%05.2f]' % (m, s)


def fmt_srt(t):
    if t < 0:
        t = 0
    ms = int(round(t * 1000))
    h = ms // 3600000
    ms %= 3600000
    m = ms // 60000
    ms %= 60000
    s = ms // 1000
    ms %= 1000
    return '%02d:%02d:%02d,%03d' % (h, m, s, ms)


def parse_lrc(text):
    rows = []
    for raw in text.replace('\r', '').split('\n'):
        line = raw.strip()
        if not line:
            continue
        m = re.match(r'^\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\](.*)$', line)
        if not m:
            continue
        t = int(m.group(1)) * 60 + float(m.group(2))
        body = m.group(3).strip()
        if body:
            rows.append({'start': t, 'text': body})
    rows.sort(key=lambda r: r['start'])
    return rows


def plain_lines(text):
    rows = []
    for raw in text.replace('\r', '').split('\n'):
        line = raw.strip()
        if not line:
            continue
        if re.match(r'^\[[^\]]+\]$', line):
            continue
        rows.append(line)
    return rows


def normalize(s):
    return re.sub(r'[\s\W_]+', '', s, flags=re.UNICODE)


def action_for(text, index):
    if any(k in text for k in SOOTHE_KW):
        return 'soothe'
    if any(k in text for k in FLY_KW):
        return 'fly'
    if any(k in text for k in HUG_KW):
        return 'hug'
    if any(k in text for k in BRAVE_KW):
        return 'brave'
    if any(k in text for k in SMILE_KW):
        return 'smile'
    if any(k in text for k in CALL_KW):
        return 'call'
    return ['sing', 'smile', 'call', 'soothe', 'brave', 'fly'][index % 6]


def align_by_energy(text, duration, vocal_path, audio_path):
    """基础对齐：按句子字数权重 + 原唱能量分布估算每句起点（低置信度）。"""
    lines = plain_lines(text)
    if not lines:
        raise ValueError('歌词为空：请粘贴歌词，每行一句，或使用带时间戳的 LRC。')
    src = vocal_path if (vocal_path and os.path.exists(vocal_path)) else audio_path
    total_w = sum(max(2, len(re.sub(r'\s+', '', l))) for l in lines)
    dur = duration
    start0 = min(2.0, dur * 0.05)
    end0 = dur - min(1.0, dur * 0.03)
    if end0 - start0 < len(lines) * 0.4:
        start0 = 0.0
        end0 = dur
    starts = []
    mode = 'proportional'
    if src and os.path.exists(src):
        try:
            sr = 16000
            x = decode_mono(src, sr)
            hop = int(sr * 0.05)
            n = len(x) // hop
            if n > 10:
                env = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
                p90 = float(np.percentile(env, 90))
                th = max(p90 * 0.10, float(np.percentile(env, 30)))
                voiced = (env > th).astype(np.float64)
                # 平滑：连续 2 帧才起唱
                for _ in range(2):
                    voiced = np.convolve(voiced, [0.5, 0.5], mode='same')
                cum = np.cumsum(voiced)
                if cum[-1] >= len(lines) * 3:
                    weights = [max(2, len(re.sub(r'\s+', '', l))) + 0.5 for l in lines]
                    W = sum(weights)
                    acc = 0.0
                    for w in weights:
                        target = acc / W * cum[-1]
                        idx = int(np.searchsorted(cum, target + 1e-6))
                        t = min(dur - 0.4, max(0.2, idx * 0.05))
                        starts.append(t)
                        acc += w
                    mode = 'energy'
        except Exception:
            starts = []
    if not starts:
        acc = 0.0
        for l in lines:
            w = max(2, len(re.sub(r'\s+', '', l)))
            starts.append(start0 + (end0 - start0) * acc / total_w)
            acc += w
    # 保证单调递增且间隔 >= 0.5s
    out = []
    for i, t in enumerate(sorted(starts)):
        if i > 0:
            t = max(t, out[-1] + 0.5)
        out.append(min(t, dur - 0.2))
    cues = []
    for i, (t, l) in enumerate(zip(out, lines)):
        end = min(dur, out[i + 1]) if i + 1 < len(out) else dur
        if end - t < 0.3:
            end = min(dur, t + 0.8)
        cues.append({'start': round(t, 2), 'end': round(max(end, t + 0.2), 2), 'text': l})
    return cues, {'source': mode, 'confidence': 'low', 'detail': '基础对齐：按原唱能量/字数分段估算，请核对时间轴；粘贴带时间戳的 LRC 可精确卡点。'}


def make_plan(args):
    req = json.load(open(args.plan_in, encoding='utf-8'))
    title = (req.get('title') or '我的小舞台').strip()[:60] or '我的小舞台'
    artist = (req.get('artist') or '').strip()[:60]
    theme = req.get('theme') or 'custom_stage'
    if theme != 'custom_stage':
        raise ValueError('该主题不支持自定义歌曲对齐：请选择「我的小舞台」')
    audio = req.get('audioPath') or req.get('audio')
    if not audio or not os.path.exists(audio):
        raise ValueError('没有找到伴奏音频文件，请重新上传伴奏或参考原唱。')
    duration = duration_of(audio)
    if duration < 3:
        raise ValueError('音频太短（不足 3 秒），无法生成舞台背景。')
    if duration > 900:
        raise ValueError('音频超过 15 分钟，M1 暂不支持；请剪到 15 分钟以内。')
    try:
        preview_req = int(req.get('previewCount') or 0)
    except Exception:
        preview_req = 0
    auto_preview = 6 if duration <= 75 else (9 if duration <= 150 else 12)
    preview_count = preview_req if preview_req in (6, 9, 12) else auto_preview
    lyric_text = req.get('lyrics') or ''
    vocal = req.get('vocalPath') or req.get('vocal')
    if vocal and not os.path.exists(vocal):
        vocal = None
    # 0) 纯音乐模式：歌词可选；没有歌词时用节拍驱动画面，不生成逐句字幕
    cues = []
    if not lyric_text.strip():
        alignment = {'source': 'none', 'confidence': 'none', 'detail': '未填写歌词：按纯音乐模式生成，画面由节拍与音乐驱动，无逐句字幕。'}
    else:
        # 1) LRC 时间戳优先
        lrc_rows = parse_lrc(lyric_text)
        if lrc_rows:
            rows = sorted(lrc_rows, key=lambda r: r['start'])
            cues = []
            for i, r in enumerate(rows):
                s = max(0.0, min(duration - 0.1, r['start']))
                e = rows[i + 1]['start'] if i + 1 < len(rows) else duration
                e = min(duration, max(e, s + 0.25))
                cues.append({'start': round(s, 2), 'end': round(e, 2), 'text': r['text']})
            cues = dedupe_cues(cues, duration)
            alignment = {'source': 'lrc', 'confidence': 'high', 'detail': '使用歌词中带时间戳的 LRC 逐句卡点。'}
        else:
            # 2) 纯文本歌词：按原唱/伴奏能量与字数分段估算
            cues, alignment = align_by_energy(lyric_text, duration, vocal, audio)
        if not cues:
            raise ValueError('没有可用的歌词行，请检查歌词内容。')
    # actions
    for i, c in enumerate(cues):
        c['action'] = action_for(c['text'], i)
    # beats
    beats = analyze_onsets(audio, duration)
    beat_source = 'onset'
    if len(beats) < 8:
        beats = [round(t, 2) for t in np.arange(0.2, max(0.3, duration - 0.1), 0.62)]
        beat_source = 'grid'
    plan = {
        'schema': 'xiaowutai.plan/v1',
        'title': title,
        'artist': artist,
        'theme': theme,
        'preset': None,
        'complexity': req.get('complexity') or 'L3',
        'subs': bool(req.get('subs', True)),
        'duration': round(duration, 3),
        'audio': audio,
        'vocal': vocal,
        'cues': cues,
        'beats': beats,
        'beatSource': beat_source,
        'alignment': alignment,
        'createdAt': __import__('time').time(),
    }
    # preview times: keep the characteristic lyric moments first, then spread to preview_count
    times = []
    used = set()
    def add_cue(idx):
        if idx in used or idx < 0 or idx >= len(cues):
            return
        c = cues[idx]
        t = c['start'] + min(1.0, (c['end'] - c['start']) * 0.55)
        t = max(0.4, min(duration - 0.5, t))
        if not any(abs(t - u['t']) < 0.4 for u in times):
            times.append({'t': round(t, 2), 'index': idx})
            used.add(idx)
    for act in ['call', 'smile', 'soothe', 'fly', 'brave', 'hug']:
        cand = [i for i, c in enumerate(cues) if c['action'] == act]
        if cand:
            add_cue(cand[0])
    # fill extra previews by choosing the cue moment farthest from those already chosen
    if cues and len(cues) >= preview_count:
      while len(times) < preview_count:
        existing = sorted(u['t'] for u in times)
        best = None
        for idx, c in enumerate(cues):
            if idx in used:
                continue
            t = c['start'] + min(1.0, (c['end'] - c['start']) * 0.55)
            t = max(0.4, min(duration - 0.5, t))
            if any(abs(t - u['t']) < 0.35 for u in times):
                continue
            gap = min((abs(t - x) for x in existing), default=1e9)
            if best is None or gap > best[0]:
                best = (gap, idx)
        if best is None:
            break
        add_cue(best[1])
    # pure music / short cue lists: spread moments evenly across the whole clip
    if not cues or len(cues) < preview_count:
        times = []
        used = set()
        for i in range(preview_count):
            frac = 0.07 + 0.86 * i / max(1, preview_count - 1)
            t = max(0.3, min(duration - 0.3, duration * frac))
            idx = next((j for j, c in enumerate(cues) if c['start'] <= t < c['end']), -1)
            times.append({'t': round(t, 2), 'index': idx})
    # final safety for very short clips: nudge remaining picks apart
    while len(times) < preview_count:
        i = len(times)
        t = max(0.25, min(duration - 0.25, duration * (0.1 + 0.8 * i / max(1, preview_count - 1))))
        idx = next((j for j, c in enumerate(cues) if c['start'] <= t < c['end']), -1)
        times.append({'t': round(t + 0.01 * i, 2), 'index': idx})
    times.sort(key=lambda u: u['t'])
    plan['previewTimes'] = times[:preview_count]
    plan['previewCount'] = preview_count
    os.makedirs(args.job_dir, exist_ok=True)
    with open(args.out, 'w', encoding='utf-8') as f:
        json.dump(plan, f, ensure_ascii=False, indent=1)
    # SRT
    srt = []
    for i, c in enumerate(cues):
        srt.append('%d\n%s --> %s\n%s\n' % (i + 1, fmt_srt(c['start']), fmt_srt(c['end']), c['text']))
    with open(os.path.join(args.job_dir, 'lyrics.srt'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(srt))
    with open(os.path.join(args.job_dir, 'lyrics_timed.lrc'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(fmt_lrc(c['start']) + c['text'] for c in cues))
    print(json.dumps({'ok': True, 'duration': plan['duration'], 'cues': len(cues), 'beats': len(beats),
                      'beatSource': beat_source, 'alignment': alignment,
                      'previewCount': preview_count, 'previewTimes': plan['previewTimes']}, ensure_ascii=False))


def dedupe_cues(cues, duration):
    out = []
    for c in sorted(cues, key=lambda x: x['start']):
        if out and abs(c['start'] - out[-1]['start']) < 0.05:
            out[-1]['text'] += ' ' + c['text']
            continue
        out.append(c)
    for i in range(len(out)):
        if out[i]['end'] <= out[i]['start'] + 0.05:
            nxt = out[i + 1]['start'] if i + 1 < len(out) else duration
            out[i]['end'] = round(min(duration, max(out[i]['start'] + 0.5, nxt)), 2)
    return out


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    p1 = sub.add_parser('prepare')
    p1.add_argument('--plan-in', required=True)
    p1.add_argument('--job-dir', required=True)
    p1.add_argument('--out', required=True)
    a = ap.parse_args()
    try:
        if a.cmd == 'prepare':
            make_plan(a)
    except Exception as e:
        print(json.dumps({'ok': False, 'error': str(e)}, ensure_ascii=False))
        sys.exit(2)


if __name__ == '__main__':
    main()
