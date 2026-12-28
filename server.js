// 小舞台 · Host 服务：上传、对齐、预览、视频导出（M1）
// 由 index.js 挂载到 /xiaowutai（同源，DSH 负责会话鉴权），前端只通过 HTTP API 访问。
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'

const PREFIX = '/xiaowutai'
const MAX_UPLOAD = 300 * 1024 * 1024
const UPLOAD_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma', '.mp4', '.mov', '.webm', '.mkv'])
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const MAX_IMAGE_UPLOAD = 30 * 1024 * 1024
const MIME_BY_EXT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
const STDIO_MAX = 24 * 1024 * 1024

/* M2 主题库：每个内置歌曲给出可用的主题候选；所有主题都真实可渲染。 */
const THEME_DEFS = [
  {
    id: 'starry_night', songId: 'star', name: '星夜童话', renderer: 'star',
    asset: 'themes/theme_starry_night.jpg', badge: '新角色 · 新场景', tier: 'L4', durationLabel: '32 秒 · 完整主题',
    desc: '全新原创小星星角色：月亮、星群、星座连线、流星、星轨与逐拍发光。',
    complexities: [
      { id: 'L4', name: '细腻丰富', desc: '小星星角色 + 星群伙伴 + 星座连线 + 流星 + 星夜分层景深' },
    ],
    defaultComplexity: 'L4', subsOption: true, metaEditable: false, fixedTitle: true,
    defaultTitle: '小星星 · 星夜童话', defaultArtist: '小歌手',
  },
  {
    id: 'custom_stage', songId: 'custom', name: '我的小舞台', renderer: 'm1',
    asset: 'theme_stage.jpg', badge: '通用 · 可上传', tier: 'L1–L3', durationLabel: '按伴奏时长',
    desc: '上传伴奏与歌词，使用原创自然舞台；可选上传专属角色与背景，变成孩子自己的舞台。',
    complexities: [
      { id: 'L1', name: '轻量', desc: '柔焦花瓣缓缓飘落，安静不抢戏' },
      { id: 'L2', name: '标准', desc: '花瓣、飘带音符与节拍微光' },
      { id: 'L3', name: '丰富', desc: '光环、星点、花雨与节拍光效' },
    ],
    defaultComplexity: 'L3', subsOption: true, metaEditable: true, fixedTitle: false,
    defaultTitle: '我的歌曲', defaultArtist: '小歌手',
  },
]
const SONG_DEFS = [
  { id: 'star', title: '小星星', byline: '儿歌 · 本地自制伴奏', desc: '6 句歌词 · 32 秒完整主题 · 全新原创角色', candidateIds: ['starry_night'] },
  { id: 'custom', title: '我的歌曲', byline: '上传任意歌曲', desc: '伴奏/原唱自行上传；可叠加专属角色与背景', candidateIds: ['custom_stage'] },
]

/* 星夜童话的预览时刻与歌词（与 render_star.LINES 一致） */
const STAR_PREVIEWS = [
  { t: 3.0, text: '一闪一闪亮晶晶', action: 'twinkle' },
  { t: 5.2, text: '一闪一闪亮晶晶', action: 'twinkle' },
  { t: 8.7, text: '满天都是小星星', action: 'gather' },
  { t: 13.2, text: '挂在天上放光明', action: 'shine' },
  { t: 19.2, text: '好像许多小眼睛', action: 'wink' },
  { t: 27.8, text: '满天都是小星星', action: 'gather' },
]
const STAR_PREVIEWS_EXTRA = [
  { t: 1.2, text: '一闪一闪亮晶晶', action: 'twinkle' },
  { t: 4.2, text: '一闪一闪亮晶晶', action: 'twinkle' },
  { t: 10.5, text: '满天都是小星星', action: 'gather' },
  { t: 15.0, text: '挂在天上放光明', action: 'shine' },
  { t: 17.4, text: '好像许多小眼睛', action: 'wink' },
  { t: 23.0, text: '一闪一闪亮晶晶', action: 'twinkle' },
]
const STAR_LINES = [
  { start: 1.8, end: 6.6, text: '一闪一闪亮晶晶' },
  { start: 6.6, end: 11.4, text: '满天都是小星星' },
  { start: 11.4, end: 16.2, text: '挂在天上放光明' },
  { start: 16.2, end: 21.0, text: '好像许多小眼睛' },
  { start: 21.0, end: 25.8, text: '一闪一闪亮晶晶' },
  { start: 25.8, end: 30.6, text: '满天都是小星星' },
]
const PREVIEW_COUNTS = [6, 9, 12]

function normalizePreviewCount(value, duration) {
  const n = Number(value)
  if (PREVIEW_COUNTS.includes(n)) return n
  const d = Number(duration) || 0
  return d > 150 ? 12 : (d > 75 ? 9 : 6)
}

function previewList(base, extra, count) {
  const n = PREVIEW_COUNTS.includes(Number(count)) ? Number(count) : 6
  let out = base.slice(0, 6)
  if (n > 6) out = out.concat(extra.slice(0, n - 6))
  return out.slice(0, 12).sort((a, b) => a.t - b.t)
}

/* 从联网搜索结果里尽量只抽取歌词行；结果不可靠时宁可返回空，也不把导航/版权文字当歌词。 */
const TRAD_MAP = { '兩': '两', '隻': '只', '兒': '儿', '愛': '爱', '來': '来', '個': '个', '們': '们', '時': '时', '會': '会', '開': '开', '關': '关', '還': '还', '過': '过', '說': '说', '裡': '里', '嗎': '吗', '為': '为', '與': '与', '從': '从', '對': '对', '發': '发', '現': '现', '實': '实', '聽': '听', '聲': '声', '風': '风', '飛': '飞', '著': '着', '讓': '让', '夢': '梦', '願': '愿', '離': '离', '傷': '伤', '淚': '泪', '樂': '乐', '舊': '旧', '萬': '万', '這': '这', '長': '长', '車': '车', '後': '后', '無': '无', '麼': '么', '樣': '样', '點': '点', '誰': '谁', '間': '间', '陽': '阳', '門': '门', '見': '见', '話': '话', '語': '语', '請': '请', '記': '记' }
function toSimplifiedLite(s) {
  return String(s || '').replace(/[兩隻兒愛來個們時會開關還過說裡嗎為與從對發現實聽聲風飛著讓夢願離傷淚樂舊萬這長車後無麼樣點誰間陽門見話語請記]/g, (ch) => TRAD_MAP[ch] || ch)
}
function normForScore(s) {
  return toSimplifiedLite(s).toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '')
}
function cleanLyricLine(raw) {
  const skip = /(https?:\/\/|www\.|作词|作曲|编曲|制作人|音乐总监|混音|母带|出品|发行|专辑|原作者|原唱歌手|监制|策划|统筹|宣发|录音|和声|吉他|贝斯|键盘|弦乐|^\s*(?:演唱|歌手|词|曲|OP|SP)\s*[:：]|版权|未经|许可|禁止|转载|下载|播放|搜索|查看全部|来源|免责|歌词大全|在线观看|免费下载|更多歌词)/i
  let line = String(raw || '').replace(/\r/g, '').replace(/<[^>]+>/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  line = line.replace(/\[[^\]]*\]/g, ' ').replace(/【[^】]*】/g, ' ').replace(/[*_`>#]/g, ' ').replace(/\s+/g, ' ').trim()
  line = line.replace(/^[-•·*]+\s*/, '').replace(/^\d+[.、)]\s*/, '').trim()
  line = line.replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '')
  const maxLen = /^[A-Za-z]/.test(line) ? 48 : 28
  if (line.length < 2 || line.length > maxLen) return ''
  if (/^(?:歌词|歌詞|lyrics?|完整版|高清|伴奏|纯音乐|原唱|翻唱|音乐|歌曲|原版|原唱版|正版|修订版)$/i.test(line)) return ''
  if (/(?:歌词|歌詞|简谱|曲谱)$/.test(line)) return ''
  if (/[:：]\s*$/.test(line)) return ''
  if (skip.test(line)) return ''
  if (/\.\.\.|…/.test(line)) return ''
  if (/\s[-–—|]\s/.test(line)) return ''
  if (/^[\[\]{}<>|:：\-—_=~`…\.]+$/.test(line)) return ''
  const cjk = (line.match(/[\u3400-\u9fff]/g) || []).length
  const latin = /^[A-Za-z][A-Za-z0-9 '’,\-.!?&()]+$/.test(line)
  if (cjk < 1 && !latin) return ''
  return line
}
function extractLyricLines(raw) {
  let text = String(raw || '').replace(/\r\n?/g, '\n')
  if (!text.trim()) return []
  const lrcRe = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]\s*([^\n\[]+)/g
  const lrc = []
  let m
  while ((m = lrcRe.exec(text))) {
    const line = cleanLyricLine(m[4])
    if (line && lrc[lrc.length - 1] !== line) lrc.push(line)
  }
  if (lrc.length >= 2) return lrc.slice(0, 160)
  text = text.replace(/<[^>]+>/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`>#]/g, ' ')
  const lines = []
  for (const rawLine of text.split('\n')) {
    const line = cleanLyricLine(rawLine)
    if (!line) continue
    if (lines.length && lines[lines.length - 1] === line) continue
    lines.push(line)
    if (lines.length >= 160) break
  }
  return lines
}
function extractLyricsFromText(raw) {
  const lines = extractLyricLines(raw)
  const unique = [...new Set(lines)]
  return unique.length >= 2 ? unique.slice(0, 120).join('\n') : ''
}

/* 联网结果常把多首歌/翻唱混在一起：只选一个最像“原歌歌词”的候选来源，并去掉重复段落。 */
function pickBestFromSearch(result, title) {
  const titleN = normForScore(title)
  const sources = Array.isArray(result && result.sources) ? result.sources : []
  let best = null
  for (const s of sources) {
    if (!s) continue
    if (/(课件|ppt|教案|学案|试题|试卷|练习|教学设计|说课|人音版|二年级|简谱|乐谱|钢琴谱|吉他谱|课件上传|朗读|课文)/i.test(String(s.title || '') + ' ' + String(s.url || ''))) continue
    const raw = [String(s.snippet || ''), String(s.summary || '')].join('\n')
    const lines = extractLyricLines(raw)
    if (lines.length < 2) continue
    const unique = []
    const seenKeys = new Set()
    for (const line of lines) {
      const key = normForScore(line)
      if (!key || seenKeys.has(key) || (titleN && key === titleN)) continue
      seenKeys.add(key)
      unique.push(line)
    }
    if (unique.length < 2) continue
    const normLines = unique.map(normForScore)
    const sourceTitleN = normForScore(s.title)
    const sourceTitleMatch = !!titleN && !!sourceTitleN && sourceTitleN.includes(titleN)
    const firstStarts = !!titleN && normLines.slice(0, 2).some((l) => l.startsWith(titleN))
    const uniqueRatio = unique.length / lines.length
    const titleLineRatio = titleN ? normLines.filter((l) => l.includes(titleN)).length / normLines.length : 0
    let score = 0
    if (sourceTitleMatch) score += 5
    if (firstStarts) score += 3
    if (uniqueRatio < 0.62) score += (0.62 - uniqueRatio) * 5
    score += Math.min(3, unique.length * 0.35)
    score += titleLineRatio * 3
    if (unique.length > 16) score -= (unique.length - 16) * 0.25
    if (/\b(?:verse|chorus|intro|outro|bridge|prechorus|instrumental|hook)\b/i.test(raw)) score -= 3
    if (!best || score > best.score) best = { score, lines: unique.slice(0, 80), title: String(s.title || s.url || '') }
  }
  if (best && best.lines.length >= 2) return { text: best.lines.join('\n'), detail: best.title, score: best.score }
  return { text: '', detail: '', score: -1 }
}

function bad(message, status = 400) {
  const e = new Error(message)
  e.status = status
  return e
}

function clip(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max)
}

function safeTitle(title) {
  const t = String(title || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/g, '').trim().slice(0, 40)
  return t || '小舞台'
}

function fmtLrc(t) {
  const m = Math.floor(t / 60)
  const s = t - m * 60
  const mm = String(m).padStart(2, '0')
  const ss = s.toFixed(2).padStart(5, '0')
  return `[${mm}:${ss}]`
}

function sendJson(res, status, obj) {
  if (res.headersSent) { try { res.end() } catch {} return }
  const body = Buffer.from(JSON.stringify(obj), 'utf8')
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

async function readBody(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw bad('请求内容过大', 413)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks, size)
}

async function readJson(req, limit = 2 * 1024 * 1024) {
  const buf = await readBody(req, limit)
  if (!buf.length) return {}
  try { return JSON.parse(buf.toString('utf8')) } catch { throw bad('请求格式不是有效的 JSON') }
}

function runCapture(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    let stdout = ''
    let stderr = ''
    let settled = false
    let child
    try {
      child = spawn(cmd, args, {
        cwd: opts.cwd, env: opts.env || process.env, windowsHide: true,
        detached: process.platform !== 'win32',
      })
    } catch (e) {
      resolve({ code: -1, stdout: '', stderr: String(e && e.message || e) })
      return
    }
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      killTree(child)
      resolve({ code: -1, stdout, stderr: stderr + '\n处理超时，已终止。' })
    }, opts.timeout || 180000)
    child.stdout?.on('data', (d) => { if (stdout.length < STDIO_MAX) stdout += d.toString('utf8') })
    child.stderr?.on('data', (d) => { if (stderr.length < STDIO_MAX) stderr += d.toString('utf8') })
    child.on('error', (e) => {
      if (settled) return
      settled = true; clearTimeout(timer)
      resolve({ code: -1, stdout, stderr: stderr + '\n' + String(e && e.message || e) })
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true; clearTimeout(timer)
      resolve({ code: code == null ? -1 : code, stdout, stderr })
    })
  })
}

function killTree(child) {
  if (!child || child.exitCode !== null) return
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 15000 })
    } else {
      try { process.kill(-child.pid, 'SIGKILL') } catch { try { child.kill('SIGKILL') } catch {} }
    }
  } catch {}
}

function findWhere(exe) {
  try {
    const r = spawnSync('where.exe', [exe], { encoding: 'utf8', windowsHide: true, timeout: 8000 })
    if (r.status === 0) {
      const first = String(r.stdout || '').split(/\r?\n/).map((s) => s.trim()).find(Boolean)
      if (first) return first
    }
  } catch {}
  return null
}

export function createXiaowutaiServer({ pluginDir, config = {}, web = null, llm = null, defaultModel = null, modelController = null } = {}) {
  const engineDir = path.join(pluginDir, 'engine')
  const m2Dir = path.join(engineDir, 'm2')
  const assetsDir = path.join(engineDir, 'assets')
  const root = path.resolve(process.env.XIAOWUTAI_HOME || path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'xiaowutai'))
  const uploadsDir = path.join(root, 'uploads')
  const jobsDir = path.join(root, 'jobs')
  const outputsDir = path.join(root, 'outputs')
  const tmpDir = path.join(root, 'tmp')
  for (const d of [root, uploadsDir, jobsDir, outputsDir, tmpDir]) fs.mkdirSync(d, { recursive: true })

  const jobs = new Map()
  const lyricCache = new Map()
  let disposed = false
  let engines = null

  function detectPython() {
    const cands = [
      process.env.XIAOWUTAI_PYTHON, config.python,
      path.join(os.homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'python.exe'),
      'python', 'python3', 'py',
    ].filter(Boolean)
    const seen = new Set()
    for (const cand of cands) {
      if (seen.has(cand)) continue
      seen.add(cand)
      try {
        const r = spawnSync(cand, ['-c', 'import numpy, PIL; print("ok")'], { encoding: 'utf8', windowsHide: true, timeout: 20000 })
        if (r.status === 0 && String(r.stdout).includes('ok')) return cand
      } catch {}
    }
    return null
  }

  function detectFfmpeg() {
    const cands = [process.env.XIAOWUTAI_FFMPEG, process.env.FFMPEG, config.ffmpeg]
    const found = findWhere('ffmpeg')
    if (found) cands.push(found)
    const local = findWhere('ffprobe')
    if (local) {
      const sibling = path.join(path.dirname(local), process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
      if (fs.existsSync(sibling)) cands.push(sibling)
    }
    cands.push('ffmpeg')
    const seen = new Set()
    for (const cand of cands.filter(Boolean)) {
      if (seen.has(cand)) continue
      seen.add(cand)
      try {
        const r = spawnSync(cand, ['-version'], { encoding: 'utf8', windowsHide: true, timeout: 12000 })
        if (r.status === 0) return cand
      } catch {}
    }
    return null
  }

  function enginesInfo() {
    if (!engines) {
      const python = detectPython()
      const ffmpeg = detectFfmpeg()
      const errors = []
      if (!python) errors.push('未找到可用的 Python（需要 numpy 与 Pillow）；可设置环境变量 XIAOWUTAI_PYTHON')
      if (!ffmpeg) errors.push('未找到 ffmpeg；可设置环境变量 XIAOWUTAI_FFMPEG')
      if (!fs.existsSync(path.join(engineDir, 'render_m1.py'))) errors.push('渲染引擎文件缺失（engine/render_m1.py）')
      if (!fs.existsSync(path.join(m2Dir, 'render_star.py'))) errors.push('M2 主题引擎文件缺失（engine/m2）')
      engines = { python, ffmpeg, error: errors.join('；') || null }
    }
    return engines
  }

  function requireEngines() {
    const e = enginesInfo()
    if (e.error) throw bad(e.error, 500)
    return e
  }

  function childEnv() {
    const e = enginesInfo()
    return {
      ...process.env,
      PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1',
      FFMPEG: e.ffmpeg || process.env.FFMPEG || '',
      XIAOWUTAI_TMP: tmpDir,
    }
  }

  function starReady() {
    return fs.existsSync(path.join(m2Dir, 'out', 'starry_layers', 'sprites', 'star_happy.png'))
      && fs.existsSync(path.join(m2Dir, 'out', 'audio', '小星星_自制伴奏.wav'))
      && fs.existsSync(path.join(m2Dir, 'out', 'audio', 'timeline.json'))
  }
  function themeReady(t) {
    if (!t) return false
    if (t.id === 'starry_night') return starReady()
    if (t.id === 'custom_stage') return fs.existsSync(path.join(engineDir, 'render_m1.py')) && fs.existsSync(path.join(assetsDir, 'master_v3.png'))
    return false
  }
  function themePublic(t) {
    const enc = t.asset.split('/').map((s) => encodeURIComponent(s)).join('/')
    return { ...t, available: themeReady(t), thumbUrl: `${PREFIX}/assets/${enc}` }
  }
  function songPublic(s) {
    let available = true
    if (s.id === 'star') available = starReady()
    return { ...s, available }
  }
  function allThemesPublic() { return THEME_DEFS.map(themePublic) }
  function allSongsPublic() { return SONG_DEFS.map(songPublic) }
  function themeDef(id) { return THEME_DEFS.find((t) => t.id === id) || null }

  /* 歌词自动查找：先匹配内置歌名；否则使用 DSH 的 web 服务搜索，再由 extractLyricsFromText 保守抽取。 */
  async function lookupLyrics(title, artist) {
    const t = String(title || '').trim()
    const a = String(artist || '').trim()
    const key = t + '|' + a
    if (lyricCache.has(key)) return lyricCache.get(key)
    let result = { text: '', source: '', detail: '' }
    if (/小星星/.test(t)) {
      result = { text: STAR_LINES.map((l) => l.text).join('\n'), source: 'builtin', detail: '按歌名匹配到内置《小星星》歌词' }
    } else if (web && typeof web.search === 'function') {
      try {
        const artistUsable = a && !/(小歌手|歌手|演唱|测试|无名|佚名|未知|未署名|班)/.test(a)
        const query = `${artistUsable ? a + ' ' : ''}"${t}" 歌词`
        const r = await web.search({ query, maxResults: 6 })
        const picked = pickBestFromSearch(r, t)
        let text = picked.text
        if (!text && r && r.content) text = extractLyricsFromText(r.content)
        if (text) result = { text, source: 'web', detail: '由 Harness 联网搜索自动查找歌词（已自动选择一个候选来源，请核对）' }
        else result = { text: '', source: '', detail: '联网搜索没有找到可靠的歌词文本' }
      } catch (e) {
        result = { text: '', source: '', detail: '联网搜索失败：' + (e && e.message || e) }
      }
    } else {
      result = { text: '', source: '', detail: 'Harness 联网搜索服务不可用' }
    }
    lyricCache.set(key, result)
    return result
  }

  function jobDir(id) { return path.join(jobsDir, id) }
  function metaPath(id) { return path.join(jobDir(id), 'meta.json') }
  function validId(id) { return typeof id === 'string' && /^j_[a-z0-9_]{6,40}$/.test(id) }

  function saveMeta(job) {
    try {
      const meta = {
        id: job.id, title: job.title, artist: job.artist, mode: job.mode,
        audioId: job.audioId, audioName: job.audioName, vocalId: job.vocalId || null, vocalName: job.vocalName || null,
        theme: job.theme, preset: job.preset, complexity: job.complexity, subs: job.subs, badgeMode: job.badgeMode || 'simple',
        renderer: job.renderer || 'm1', song: job.song || 'custom',
        bgId: job.bgId || null, bgName: job.bgName || null, roleId: job.roleId || null, roleName: job.roleName || null,
        lyrics: job.lyrics, status: job.status, progress: job.progress, phase: job.phase, error: job.error || null,
        outName: job.outName || null, createdAt: job.createdAt, finishedAt: job.finishedAt || null,
        previewCount: job.previewCount || 0, lyricsSource: job.lyricsSource || null,
        planInfo: job.planInfo || null, preview: job.preview || [],
      }
      fs.writeFileSync(metaPath(job.id), JSON.stringify(meta, null, 2), 'utf8')
    } catch (e) { try { console.error('[xiaowutai] saveMeta failed', e) } catch {} }
  }

  function loadJobsFromDisk() {
    try {
      for (const name of fs.readdirSync(jobsDir)) {
        if (!validId(name)) continue
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath(name), 'utf8'))
          if (meta.status === 'rendering') {
            meta.status = 'error'; meta.error = '上次渲染被中断，请重新导出。'; meta.phase = '已中断'; meta.progress = 0
          }
          jobs.set(meta.id, meta)
        } catch {}
      }
    } catch {}
  }
  loadJobsFromDisk()

  function jobView(job) {
    const out = job.status === 'done' && job.outName ? path.join(outputsDir, job.id, job.outName) : null
    let size = 0
    try { if (out && fs.existsSync(out)) size = fs.statSync(out).size } catch {}
    return {
      id: job.id, title: job.title, artist: job.artist, mode: job.mode,
      renderer: job.renderer || 'm1', song: job.song || 'custom',
      status: job.status, progress: job.progress || 0, phase: job.phase || '', error: job.error || null,
      complexity: job.complexity, subs: job.subs, badgeMode: job.badgeMode || 'simple', theme: job.theme, preset: job.preset,
      themeName: (themeDef(job.theme) && themeDef(job.theme).name) || job.theme,
      bgId: job.bgId || null, bgName: job.bgName || null, roleId: job.roleId || null, roleName: job.roleName || null,
      createdAt: job.createdAt, finishedAt: job.finishedAt || null,
      previewCount: job.previewCount || (job.planInfo && job.planInfo.previewCount) || (job.preview || []).length,
      lyricsSource: job.lyricsSource || (job.planInfo && job.planInfo.lyricsSource) || null,
      planInfo: job.planInfo || null,
      preview: (job.preview || []).map((p) => ({ ...p, url: `${PREFIX}/jobs/${job.id}/preview/${p.file}` })),
      output: out && size ? {
        name: job.outName, size, url: `${PREFIX}/outputs/${job.id}/${encodeURIComponent(job.outName)}`,
        downloadUrl: `${PREFIX}/outputs/${job.id}/${encodeURIComponent(job.outName)}?download=1`,
      } : null,
    }
  }

  function uploadPath(id) {
    if (typeof id !== 'string' || !/^u_[a-z0-9_]+(\.[a-z0-9]+)?$/i.test(id)) return null
    const p = path.join(uploadsDir, id)
    if (path.dirname(p) !== uploadsDir) return null
    return fs.existsSync(p) ? p : null
  }

  function resolveImageAsset(value, label) {
    const id = String(value || '').trim()
    if (!id) return { id: null, name: null, path: '' }
    const p = uploadPath(id)
    if (!p) throw bad(label + '素材不存在，请重新上传或清空该项')
    const ext = path.extname(p).toLowerCase()
    if (!IMAGE_EXT.has(ext)) throw bad(label + '素材格式不支持，请上传 PNG / JPG / WebP')
    return { id, name: clip((value && value.name) || id, 120), path: p }
  }

  /* ---------- M2.2：AI 推荐素材（Harness 当前模型画 SVG → 本机 Edge 转 PNG） ---------- */
  function findEdge() {
    const env = process.env.XIAOWUTAI_EDGE
    const candidates = [
      env,
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files (x86)/Microsoft/Edge Beta/Application/msedge.exe',
    ].filter(Boolean)
    for (const c of candidates) { try { if (fs.existsSync(c)) return c } catch {} }
    return ''
  }
  const aiState = { busy: false, edge: findEdge() }

  async function resolveAiRoute() {
    try {
      if (defaultModel && typeof defaultModel.currentSelection === 'function') {
        const sel = defaultModel.currentSelection()
        if (sel && sel.provider && sel.model) return { provider: sel.provider, model: sel.model, ...(sel.reasoningEffort ? { reasoningEffort: sel.reasoningEffort } : {}) }
      }
    } catch {}
    try {
      if (modelController && typeof modelController.catalog === 'function') {
        const cat = await modelController.catalog()
        const sel = cat && cat.default
        if (sel && sel.provider && sel.model) return { provider: sel.provider, model: sel.model, ...(sel.reasoningEffort ? { reasoningEffort: sel.reasoningEffort } : {}) }
        const prov = ((cat && cat.routableProviders) || [])[0]
        const grp = ((cat && cat.groups) || []).find((g) => g.id === prov)
        const mod = grp && (grp.models || [])[0]
        if (prov && mod && mod.id) return { provider: prov, model: mod.id }
      }
    } catch {}
    throw new Error('没有可用的 Harness 默认模型，请先在 DSH 里选择模型后再试')
  }

  async function askAiForSvg({ kind, title, idea }) {
    if (!llm || typeof llm.stream !== 'function') throw new Error('Harness 模型服务不可用，请先确认 DSH 模型已配置；也可以继续自己上传素材')
    const route = await resolveAiRoute()
    const isBg = kind === 'bg'
    const system = isBg
      ? '你是资深儿童绘本美术指导与 SVG 插画师。你只输出严格的 JSON，不输出解释文字或 Markdown 代码块。'
      : '你是资深儿童绘本角色设计师与 SVG 插画师。你只输出严格的 JSON，不输出解释文字或 Markdown 代码块。'
    const common = [
      '你生成的 SVG 会被程序直接写入文件并渲染成 PNG，所以 SVG 必须完整、自包含、标签严格闭合。',
      '只使用这些 SVG 元素：svg、defs、linearGradient、radialGradient、stop、g、rect、circle、ellipse、path、polygon、polyline、line、clipPath、mask。',
      '禁止：script、foreignObject、image、use、text、tspan、style、animate、set、iframe、object、embed、事件属性（onclick 等）、任何外部链接或 url(http...)。',
      '颜色写十六进制或合法的 rgb()/rgba()；渐变 id 要短且唯一；用 fill/stroke/opacity 等表现属性，不要写 CSS <style>。',
      '不要任何文字、水印、品牌标识、真实人物明星肖像。',
    ].join('\n')
    const user = isBg
      ? [
          '为儿童的唱歌表演创作 3 个差异明显的 16:9 全屏舞台背景候选。',
          `歌曲标题：《${title}》`,
          idea ? `孩子/家长的灵感描述：「${idea}」。请优先体现这些元素和氛围。` : '没有额外灵感，请围绕歌曲标题自由发挥，给 3 个不同方向。',
          '',
          '每个背景要求：',
          '- 扁平矢量绘本风、精致丰富、有层次和光感（远近景、天空/地面、装饰小元素、柔光/渐变），像儿童绘本舞台；',
          '- 三个方案在色调、场景、氛围上明显不同，且都贴合歌曲与灵感；',
          '- 画面里不要画主要角色，不要大段文字；把画面中下部留得相对干净，方便叠加角色和字幕；',
          '- 每个 SVG 必须：根元素包含 xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"；',
          '- 每个 SVG 尽量简洁但精致，控制在约 60–160 行、不超过 9000 字符；',
          '- name 不超过 8 个汉字，desc 不超过 26 个汉字。',
          '',
          '只输出下面格式的 JSON（candidates 必须正好 3 项，svg 是完整 SVG 字符串）：',
          '{"candidates":[{"name":"名称","desc":"一句画面描述","svg":"<svg ...>...</svg>"}]}',
        ].join('\n')
      : [
          '为儿童的唱歌表演设计 3 个可爱、有辨识度的原创卡通吉祥物角色候选，用于舞台专属角色。',
          `歌曲标题：《${title}》`,
          idea ? `孩子/家长的灵感描述：「${idea}」。请优先体现这些元素和氛围。` : '没有额外灵感，请围绕歌曲标题自由发挥，给 3 个不同方向。',
          '',
          '每个角色要求：',
          '- 全身居中、正面或微微侧身，圆润的大眼睛和亲切表情，比例 Q 萌，有辨识度的配色/头饰/服饰/小道具，贴合歌曲与灵感；',
          '- 三个方案差别明显；深色粗描边、明快配色、带高光/渐变/腮红等细节，扁平矢量卡通贴纸风；',
          '- 透明背景：禁止画背景矩形、底色、地面、投影背景；角色放在 512×512 画布中央，约占中间 80% 高度并四周留透明边距；',
          '- 每个 SVG 必须：根元素包含 xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"；',
          '- 每个 SVG 控制在约 50–140 行、不超过 8500 字符；',
          '- name 不超过 8 个汉字，desc 不超过 26 个汉字。',
          '',
          '只输出下面格式的 JSON（candidates 必须正好 3 项，svg 是完整 SVG 字符串）：',
          '{"candidates":[{"name":"名称","desc":"一句角色描述","svg":"<svg ...>...</svg>"}]}',
        ].join('\n')
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 180000)
    let text = ''
    let reasoningChars = 0
    let finish = null
    try {
      const stream = llm.stream({
        provider: route.provider,
        model: route.model,
        ...(route.reasoningEffort ? { reasoningEffort: 'off' } : {}),
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
        temperature: 0.9,
        maxTokens: isBg ? 11000 : 9000,
        signal: ac.signal,
      })
      for await (const chunk of stream) {
        if (!chunk) continue
        if (chunk.type === 'text-delta' && typeof chunk.text === 'string') text += chunk.text
        else if (chunk.type === 'reasoning-delta' && typeof chunk.text === 'string') reasoningChars += chunk.text.length
        else if (chunk.type === 'finish') finish = chunk.reason || chunk
        else if (chunk.type === 'error') throw new Error((chunk.error && chunk.error.message) || chunk.message || '模型返回错误')
      }
    } catch (e) {
      try { fs.writeFileSync(path.join(root, 'ai_last_error.txt'), String((e && e.message) || e), 'utf8') } catch {}
      throw new Error('AI 生成失败：' + clip((e && e.message) || String(e), 240))
    } finally { clearTimeout(timer) }
    const finishKind = finish && (finish.kind || finish.reason && finish.reason.kind) || ''
    if (finishKind === 'error' && finish.failure) {
      const msg = clip(String(finish.failure.message || finish.failure.code || '模型调用失败'), 240)
      try { fs.writeFileSync(path.join(root, 'ai_last_error.txt'), 'FINISH_ERROR route=' + JSON.stringify(route) + ' failure=' + JSON.stringify(finish.failure || {}), 'utf8') } catch {}
      throw new Error('AI 生成失败：' + msg)
    }
    if (!text.trim()) {
      const detail = 'NO_TEXT route=' + JSON.stringify(route) + ' finish=' + JSON.stringify(finish) + ' reasoningChars=' + reasoningChars
      try { fs.writeFileSync(path.join(root, 'ai_last_error.txt'), detail, 'utf8') } catch {}
      if (finishKind === 'aborted') throw new Error('AI 生成超时了，请再试一次（也可以把灵感描述写短一点）')
      if (finishKind === 'max-tokens') throw new Error('AI 输出太长被截断了，请再试一次')
      throw new Error('AI 没有返回内容（' + (finishKind || '未知原因') + '），请再试一次')
    }
    return { text, route }
  }

  function parseAiCandidates(raw, kind) {
    let s = String(raw || '').replace(/^\uFEFF/, '').trim()
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    let arr = null
    const tryParse = (t) => {
      try { return JSON.parse(t) } catch {}
      try { return JSON.parse(t.replace(/,\s*([}\]])/g, '$1')) } catch {}
      return null
    }
    let obj = null
    const a = s.indexOf('{'), b = s.lastIndexOf('}')
    if (a >= 0 && b > a) obj = tryParse(s.slice(a, b + 1))
    if (!obj) { const a2 = s.indexOf('['), b2 = s.lastIndexOf(']'); if (a2 >= 0 && b2 > a2) obj = tryParse(s.slice(a2, b2 + 1)) }
    if (Array.isArray(obj)) arr = obj
    else if (obj && Array.isArray(obj.candidates)) arr = obj.candidates
    if (!Array.isArray(arr) || !arr.length) {
      const svgs = [...s.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map((m) => m[0])
      const names = [...s.matchAll(/"name"\s*:\s*"([^"]*)"/g)].map((m) => m[1])
      const descs = [...s.matchAll(/"desc"\s*:\s*"([^"]*)"/g)].map((m) => m[1])
      if (!svgs.length) return []
      arr = svgs.map((svg, i) => ({ name: names[i] || ('推荐 ' + (i + 1)), desc: descs[i] || '', svg }))
    }
    const out = []
    for (const item of arr) {
      if (!item) continue
      const svg = sanitizeAiSvg(item.svg || (typeof item === 'string' ? item : ''), kind)
      if (!svg) continue
      out.push({
        name: clip(String(item.name || ('AI 推荐 ' + (out.length + 1))).replace(/\s+/g, ' ').trim(), kind === 'bg' ? 12 : 14),
        desc: clip(String(item.desc || '').replace(/\s+/g, ' ').trim(), 40),
        svg,
      })
      if (out.length >= 3) break
    }
    return out
  }

  function sanitizeAiSvg(raw, kind) {
    let s = String(raw || '').trim()
    s = s.replace(/^```(?:svg|xml)?\s*/i, '').replace(/\s*```$/i, '').trim()
    const i = s.toLowerCase().indexOf('<svg')
    const j = s.toLowerCase().lastIndexOf('</svg>')
    if (i < 0 || j < 0 || j <= i) return null
    s = s.slice(i, j + 6)
    if (s.length > 100000) return null
    s = s.replace(/<\?xml[\s\S]*?\?>/gi, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    for (const tag of ['script', 'foreignObject', 'style', 'image', 'use', 'text', 'tspan', 'animate', 'set', 'iframe', 'object', 'embed']) {
      s = s.replace(new RegExp('<' + tag + '\\b[\\s\\S]*?<\\/' + tag + '>', 'gi'), '')
      s = s.replace(new RegExp('<' + tag + '\\b[^>]*\\/>', 'gi'), '')
      s = s.replace(new RegExp('<' + tag + '\\b[^>]*>', 'gi'), '')
    }
    s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    s = s.replace(/\shref\s*=\s*("[^"]*"|'[^']*')/gi, (m, v) => (v.indexOf('#') >= 0 ? m : ''))
    s = s.replace(/url\(\s*(['"]?)(?!#)[^)]*\)/gi, 'none')
    s = s.replace(/@import[^;]*;?/gi, '')
    const openEnd = s.indexOf('>')
    if (openEnd < 0) return null
    let open = s.slice(0, openEnd + 1)
    const rest = s.slice(openEnd + 1)
    open = open.replace(/\s(?:xmlns(?::[a-z0-9]+)?|width|height|viewBox)\s*=\s*("[^"]*"|'[^']*')/gi, '')
    open = open.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"')
    const dims = kind === 'bg' ? ' width="1280" height="720" viewBox="0 0 1280 720"' : ' width="512" height="512" viewBox="0 0 512 512"'
    open = open.replace(/\s*\/?>$/, dims + '>')
    s = open + rest
    if ((s.match(/<svg\b/gi) || []).length !== 1) return null
    if (!/<\/svg>\s*$/i.test(s)) return null
    return s
  }

  function rasterizeAiSvg(svg, kind, dest) {
    if (!aiState.edge) throw new Error('本机未找到 Microsoft Edge，无法把 AI 生成的 SVG 转成图片；请继续自己上传素材')
    const w = kind === 'bg' ? 1280 : 512
    const h = kind === 'bg' ? 720 : 512
    const aiTmp = path.join(tmpDir, 'ai')
    fs.mkdirSync(aiTmp, { recursive: true })
    const base = 'svg_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex')
    const svgFile = path.join(aiTmp, base + '.svg')
    const profile = path.join(aiTmp, 'edge_' + base)
    try {
      fs.writeFileSync(svgFile, svg, 'utf8')
      const args = [
        '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
        '--disable-extensions', '--disable-background-networking', '--disable-sync', '--force-device-scale-factor=1',
        '--default-background-color=00000000', '--user-data-dir=' + profile,
        '--window-size=' + w + ',' + h, '--screenshot=' + dest, pathToFileURL(svgFile).href,
      ]
      const r = spawnSync(aiState.edge, args, { timeout: 45000, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
      if (!fs.existsSync(dest) || fs.statSync(dest).size < 600) {
        const msg = (r.stderr ? r.stderr.toString('utf8') : '').slice(-300)
        throw new Error('AI 生成的图片无法渲染' + (msg ? '：' + msg : ''))
      }
    } finally {
      try { fs.rmSync(svgFile, { force: true }) } catch {}
      try { fs.rmSync(profile, { recursive: true, force: true }) } catch {}
    }
  }

  async function generateAiCandidates({ kind, title, idea }) {
    if (aiState.busy) throw bad('AI 正在生成推荐素材，请等这一组出来再试', 429)
    if (!aiState.edge) throw bad('本机未找到 Microsoft Edge，无法把 AI 生成的 SVG 转成图片；可以继续自己上传素材', 503)
    aiState.busy = true
    try {
      const { text, route } = await askAiForSvg({ kind, title, idea })
      const parsed = parseAiCandidates(text, kind)
      if (!parsed.length) {
        try { fs.writeFileSync(path.join(root, 'ai_last_error.txt'), 'PARSE_FAILED\n' + text.slice(0, 6000), 'utf8') } catch {}
        throw new Error('AI 返回的推荐图片格式无法识别，请再试一次（或换个灵感描述）')
      }
      const candidates = []
      for (let i = 0; i < parsed.length; i++) {
        const c = parsed[i]
        const id = 'u_ai_' + kind + '_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex') + '.png'
        const dest = path.join(uploadsDir, id)
        rasterizeAiSvg(c.svg, kind, dest)
        const size = fs.statSync(dest).size
        candidates.push({
          fileId: id, id, kind, title: c.name, name: c.name, desc: c.desc,
          fileName: c.name + (kind === 'bg' ? '（AI 背景）' : '（AI 角色）') + '.png',
          size, url: `${PREFIX}/uploads/${encodeURIComponent(id)}`,
        })
      }
      return { candidates, model: route.model }
    } finally { aiState.busy = false }
  }

  function resolveAudio(body) {
    const audioId = String(body.audioId || '')
    const p = uploadPath(audioId)
    if (!p) throw bad('请先选择并上传一首歌曲或伴奏音频')
    return { audioPath: p, audioName: clip(body.audioName || '上传音频', 120), audioId }
  }

  function resolveVocal(body) {
    const id = String(body.vocalId || '').trim()
    if (!id) return { vocalPath: '', vocalId: null, vocalName: null }
    const p = uploadPath(id)
    if (!p) throw bad('参考原唱文件不存在，请重新上传或清空该项')
    return { vocalPath: p, vocalId: id, vocalName: clip(body.vocalName || '参考原唱', 120) }
  }

  async function createJob(body) {
    requireEngines()
    const wantCustom = body.mode === 'custom'
    const requestedTheme = body.themeId || body.theme
    let tdef
    if (requestedTheme) {
      tdef = themeDef(requestedTheme)
      if (!tdef) throw bad('未找到所选画面主题')
    } else {
      tdef = wantCustom ? themeDef('custom_stage') : themeDef('starry_night')
    }
    if (!themeReady(tdef)) throw bad(`主题「${tdef.name}」需要的素材未就绪，请重新安装插件或换一个主题`)
    const renderer = tdef.renderer
    const song = renderer === 'm1' ? 'custom' : tdef.songId
    const mode = renderer === 'm1' ? 'custom' : 'preset'
    const title = tdef.fixedTitle ? tdef.defaultTitle : (clip(body.title, 40) || tdef.defaultTitle || '小舞台')
    const artist = clip(body.artist, 40) || tdef.defaultArtist || ''
    const subs = body.subs !== false
    const badgeMode = ['brand', 'simple', 'none'].includes(body.badgeMode) ? body.badgeMode : 'simple'
    const allowedComplex = (tdef.complexities || []).map((c) => c.id)
    const complexity = allowedComplex.includes(body.complexity) ? body.complexity : tdef.defaultComplexity
    const theme = tdef.id
    let audioPath = ''; let audioName = ''; let audioId = ''
    let vocalPath = ''; let vocalId = null; let vocalName = null
    let bg = { id: null, name: null, path: '' }; let role = { id: null, name: null, path: '' }
    if (renderer === 'm1') {
      ({ audioPath, audioName, audioId } = resolveAudio(body))
      ;({ vocalPath, vocalId, vocalName } = resolveVocal(body))
      bg = resolveImageAsset(body.bgId, '自定义背景')
      role = resolveImageAsset(body.roleId, '自定义角色')
    }
    let preset = null
    let lyrics = ''
    let lyricsSource = null
    let lyricsDetail = ''
    if (renderer === 'm1') {
      lyrics = String(body.lyrics || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
      if (lyrics.length > 20000) throw bad('歌词内容过长，请控制在 20000 字以内')
      if (!lyrics) {
        if (subs) {
          const found = await lookupLyrics(title, artist)
          if (found.text) { lyrics = found.text; lyricsSource = found.source; lyricsDetail = found.detail }
          else throw bad('没有找到这首歌的歌词（' + (found.detail || '未搜索到') + '）。请粘贴歌词后重试，或改用「无字幕」直接生成画面。', 400)
        } else {
          lyricsSource = 'none'
        }
      }
    }
    const id = 'j_' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex')
    const dir = jobDir(id)
    fs.mkdirSync(dir, { recursive: true })
    const job = {
      id, title, artist, mode, song, renderer, audioId, audioName, vocalId, vocalName,
      theme, preset, complexity, subs, badgeMode, bgId: bg.id, bgName: bg.name, roleId: role.id, roleName: role.name,
      lyrics, status: 'preparing', progress: 0, phase: renderer === 'm1' ? '正在对齐歌词…' : '正在准备主题编排…',
      lyricsSource, previewCount: 0, error: null, outName: null, createdAt: Date.now(), finishedAt: null, planInfo: null, preview: [],
      dir, planPath: path.join(dir, 'plan.json'),
    }
    jobs.set(id, job)
    saveMeta(job)
    try {
      const e = requireEngines()
      let plan = null
      if (renderer === 'm1') {
        const reqPath = path.join(dir, 'request.json')
        const previewReq = [6, 9, 12].includes(Number(body.previewCount)) ? Number(body.previewCount) : 0
        fs.writeFileSync(reqPath, JSON.stringify({
          title, artist, theme, preset, complexity, subs, badgeMode, lyrics,
          previewCount: previewReq, audio: audioPath, vocal: vocalPath,
          label: `${title} · ${subs ? '带字幕' : '无字幕'}`,
        }, null, 2), 'utf8')
        const r = await runCapture(e.python, [path.join(engineDir, 'align.py'), 'prepare', '--plan-in', reqPath, '--job-dir', dir, '--out', job.planPath], {
          cwd: engineDir, env: childEnv(), timeout: 180000,
        })
        let result = null
        try { result = JSON.parse((r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || 'null') } catch {}
        if (r.code !== 0 || !result || result.ok === false) {
          throw new Error((result && result.error) || (r.stderr || '').trim().slice(-500) || '歌词对齐失败')
        }
        plan = JSON.parse(fs.readFileSync(job.planPath, 'utf8'))
        plan.customBg = bg.path || ''
        plan.customRole = role.path || ''
        plan.bgName = bg.name || ''
        plan.roleName = role.name || ''
        plan.renderer = 'm1'
        plan.song = song
        if (tdef.id === 'custom_stage') plan.theme = 'custom_stage'
        if (lyricsSource && plan.alignment) {
          if (plan.alignment.confidence === 'low') {
            plan.alignment.detail = '歌词已自动获取（' + (lyricsDetail || (lyricsSource === 'web' ? '联网搜索' : '内置歌名匹配')) + '）；因没有逐句时间戳，目前按能量/字数估算，请核对预览字幕或粘贴带时间戳的 LRC 精确卡点。'
          } else {
            plan.alignment.detail = (plan.alignment.detail || '') + '（' + (lyricsDetail || '歌词已自动获取') + '）'
          }
        }
        job.previewCount = Number(plan.previewCount) || Number((plan.previewTimes || []).length) || normalizePreviewCount(previewReq, plan.duration)
        fs.writeFileSync(job.planPath, JSON.stringify(plan, null, 2), 'utf8')
      } else if (renderer === 'star') {
        const audio = path.join(m2Dir, 'out', 'audio', '小星星_自制伴奏.wav')
        if (!fs.existsSync(audio)) throw new Error('星夜童话内置伴奏缺失，请重新安装插件')
        const starActions = ['twinkle', 'gather', 'shine', 'wink', 'twinkle', 'gather']
        const cues = STAR_LINES.map((l, i) => ({ start: l.start, end: l.end, text: l.text, action: starActions[i] || 'twinkle' }))
        let beats = []
        try {
          const tl = JSON.parse(fs.readFileSync(path.join(m2Dir, 'out', 'audio', 'timeline.json'), 'utf8'))
          beats = (tl.beats || []).map((b) => (typeof b === 'number' ? b : (b.t !== undefined ? b.t : b.start))).filter((x) => Number.isFinite(x))
        } catch {}
        const pcount = normalizePreviewCount(body.previewCount, 32.4)
        const previewTimes = previewList(STAR_PREVIEWS, STAR_PREVIEWS_EXTRA, pcount).map((p, i) => {
          const idx = cues.findIndex((c) => c.start <= p.t && c.end > p.t)
          return { t: p.t, index: idx >= 0 ? idx : i % cues.length, text: p.text, action: p.action }
        })
        plan = {
          schema: 'xiaowutai.plan/v1', title, artist, theme: 'starry_night', complexity: 'L4', subs,
          duration: 32.4, audio, cues, beats, beatSource: '内置伴奏', renderer: 'star', song: 'star',
          alignment: { source: 'builtin', confidence: 'high', detail: '内置原创歌曲主题：6 句歌词可直接渲染，无需上传或对齐。' },
          previewCount: pcount, previewTimes, createdAt: Date.now(),
        }
        job.previewCount = pcount
        fs.writeFileSync(job.planPath, JSON.stringify(plan, null, 2), 'utf8')
      }
      const cues = (plan && plan.cues) || []
      if (!job.previewCount) job.previewCount = Number(plan.previewCount) || Number((plan.previewTimes || []).length) || 6
      job.planInfo = {
        duration: plan.duration, cueCount: cues.length, beats: (plan.beats || []).length,
        beatSource: plan.beatSource || '', alignment: plan.alignment || null,
        previewCount: job.previewCount, lyricsSource: job.lyricsSource || null, lyricsDetail: lyricsDetail || null,
        cues: cues.slice(0, 8).map((c) => ({ start: c.start, end: c.end, text: c.text, action: c.action })),
        previewTimes: (plan.previewTimes || []).map((p) => {
          const c = cues[p.index] || {}
          return { t: p.t, index: p.index, text: p.text || c.text || '', action: p.action || c.action || '',
            scene: p.scene || 0, sceneTitle: p.sceneTitle || '', sceneKind: p.sceneKind || '' }
        }),
      }
      job.status = 'prepared'; job.progress = 0; job.phase = '等待预览'; job.error = null
      saveMeta(job)
      return job
    } catch (err) {
      job.status = 'error'; job.phase = renderer === 'm1' ? '对齐失败' : '准备失败'; job.error = err.message || String(err)
      saveMeta(job)
      throw err
    }
  }

  async function generatePreview(job) {
    const e = requireEngines()
    const outDir = path.join(job.dir, 'preview')
    fs.mkdirSync(outDir, { recursive: true })
    job.phase = '正在生成预览帧…'
    const ptimes = (job.planInfo && job.planInfo.previewTimes) || []
    if (job.renderer === 'star') {
      const script = 'render_star.py'
      const times = ptimes.map((p) => Number(p.t).toFixed(2)).join(',')
      const env = { ...childEnv(), XIAOWUTAI_SUBS: job.subs ? '1' : '0', XIAOWUTAI_ARTIST: job.artist || '', XIAOWUTAI_BADGE: job.badgeMode || 'simple' }
      const r = await runCapture(e.python, [path.join(m2Dir, script), 'preview', '--times', times, '--outdir', outDir], {
        cwd: m2Dir, env, timeout: 240000,
      })
      if (r.code !== 0) {
        job.phase = '预览失败'
        throw bad('预览生成失败：' + ((r.stderr || r.stdout || '').trim().slice(-500) || '未知错误'), 500)
      }
      const prefix = 'star'
      const re = new RegExp('^' + prefix + '_(\\d+\\.\\d{2})\\.jpg$')
      const srcFiles = fs.readdirSync(outDir).filter((f) => re.test(f)).sort((a, b) => parseFloat(a.match(re)[1]) - parseFloat(b.match(re)[1]))
      if (!srcFiles.length) { job.phase = '预览失败'; throw bad('预览生成失败：没有输出预览图', 500) }
      for (const f of fs.readdirSync(outDir)) if (/^pv_\d+\.jpg$/.test(f)) { try { fs.unlinkSync(path.join(outDir, f)) } catch {} }
      srcFiles.slice(0, Math.max(1, ptimes.length)).forEach((f, i) => fs.renameSync(path.join(outDir, f), path.join(outDir, `pv_${String(i).padStart(2, '0')}.jpg`)))
      job.preview = ptimes.slice(0, srcFiles.length).map((p, i) => ({
        file: `pv_${String(i).padStart(2, '0')}.jpg`, t: p.t, text: p.text || '', action: p.action || '',
      }))
      job.phase = '预览已生成'
      saveMeta(job)
      return job
    }
    const r = await runCapture(e.python, [path.join(engineDir, 'render_m1.py'), 'preview', '--plan', job.planPath, '--outdir', outDir], {
      cwd: engineDir, env: childEnv(), timeout: 180000,
    })
    let result = null
    try { result = JSON.parse((r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || 'null') } catch {}
    if (r.code !== 0 || !result || result.ok === false) {
      job.phase = '预览失败'
      throw bad('预览生成失败：' + ((result && result.error) || (r.stderr || '').trim().slice(-500) || '未知错误'), 500)
    }
    job.preview = (result.files || []).map((f, i) => ({
      file: f.file, t: f.t, text: f.text || '',
      action: f.action || (ptimes[i] && ptimes[i].action) || '',
      scene: f.scene || (ptimes[i] && ptimes[i].scene) || 0,
      sceneTitle: f.sceneTitle || (ptimes[i] && ptimes[i].sceneTitle) || '',
      sceneKind: f.sceneKind || (ptimes[i] && ptimes[i].sceneKind) || '',
    }))
    job.phase = '预览已生成'
    saveMeta(job)
    return job
  }

  function startRender(job, workers) {
    const e = requireEngines()
    if (job.status === 'rendering') throw bad('这个作品正在导出中')
    const outDir = path.join(outputsDir, job.id)
    fs.mkdirSync(outDir, { recursive: true })
    const outName = `${safeTitle(job.title)}_${job.subs ? '带字幕' : '无字幕'}_1080p.mp4`
    const outPath = path.join(outDir, outName)
    const n = Math.max(1, Math.min(16, Math.floor(Number(workers) || config.workers || 8)))
    job.status = 'rendering'; job.progress = 0; job.phase = '准备渲染…'; job.error = null
    job.outName = outName; job.finishedAt = null; job.cancelRequested = false
    saveMeta(job)
    let args; let cwd; let env; let totalSegs = 0
    if (job.renderer === 'star') {
      const script = 'render_star.py'
      totalSegs = n >= 8 ? 24 : 12
      args = [path.join(m2Dir, script), 'video', '--workers', String(n), '--segments', String(totalSegs), '--out', outPath]
      cwd = m2Dir
      env = { ...childEnv(), XIAOWUTAI_SUBS: job.subs ? '1' : '0', XIAOWUTAI_ARTIST: job.artist || '', XIAOWUTAI_BADGE: job.badgeMode || 'simple' }
    } else {
      args = [path.join(engineDir, 'render_m1.py'), 'video', '--plan', job.planPath, '--out', outPath,
        '--subs', job.subs ? 'on' : 'off', '--workers', String(n), '--parallel', String(Math.min(n, 8))]
      cwd = engineDir
      env = childEnv()
    }
    let child
    try {
      child = spawn(e.python, args, { cwd, env, windowsHide: true, detached: process.platform !== 'win32' })
    } catch (err) {
      job.status = 'error'; job.error = '无法启动渲染进程：' + (err.message || err); job.phase = '导出失败'; saveMeta(job)
      throw bad(job.error, 500)
    }
    job.child = child
    let stdoutTail = ''
    let stderrTail = ''
    let lineBuf = ''
    const onLine = (line) => {
      const t = line.trim()
      if (!t) return
      const m = /^PROGRESS\s+(\d+)\/(\d+)/.exec(t)
      if (m) {
        const done = Number(m[1]); const total = Math.max(1, Number(m[2]))
        job.progress = Math.max(0, Math.min(0.97, (done / total) * 0.97))
        job.phase = `渲染画面 ${Math.min(done, total)} / ${total} 帧`
        return
      }
      const ms = /^segment\s+(\d+)\s+done/i.exec(t)
      if (ms && totalSegs > 0) {
        const done = Math.min(totalSegs, Number(ms[1]) + 1)
        job.progress = Math.max(0, Math.min(0.97, (done / totalSegs) * 0.97))
        job.phase = `渲染分段 ${done} / ${totalSegs}`
        return
      }
      stdoutTail = (stdoutTail + '\n' + t).slice(-6000)
    }
    child.stdout?.on('data', (d) => {
      lineBuf += d.toString('utf8')
      let i
      while ((i = lineBuf.indexOf('\n')) >= 0) {
        const line = lineBuf.slice(0, i); lineBuf = lineBuf.slice(i + 1); onLine(line)
      }
    })
    child.stderr?.on('data', (d) => { stderrTail = (stderrTail + d.toString('utf8')).slice(-6000) })
    let finished = false
    const finalize = (code) => {
      if (finished) return
      finished = true
      if (lineBuf.trim()) onLine(lineBuf)
      job.child = null
      if (job.cancelRequested) {
        job.status = 'cancelled'; job.phase = '已停止'; job.error = null; job.progress = 0
      } else {
        let exists = false; let size = 0
        try { if (fs.existsSync(outPath)) { size = fs.statSync(outPath).size; exists = size > 0 } } catch {}
        if (code === 0 && exists) {
          job.status = 'done'; job.progress = 1; job.phase = '导出完成'; job.finishedAt = Date.now(); job.error = null
        } else {
          let detail = ''
          try {
            const j = JSON.parse(stdoutTail.trim().split(/\r?\n/).filter(Boolean).pop() || 'null')
            if (j && j.error) detail = String(j.error)
          } catch {}
          if (!detail) detail = (stderrTail || stdoutTail || '').trim().slice(-400)
          job.status = 'error'; job.phase = '导出失败'; job.progress = 0
          job.error = '导出失败：' + (detail || `渲染进程异常退出（code ${code}）`)
        }
      }
      saveMeta(job)
    }
    child.on('error', (err) => { stderrTail += '\n' + String(err.message || err); finalize(-1) })
    child.on('close', (code) => finalize(code == null ? -1 : code))
    return job
  }

  function getJob(id) {
    if (!validId(id)) throw bad('作品不存在或已失效')
    const job = jobs.get(id)
    if (!job) throw bad('作品不存在或已失效', 404)
    return job
  }

  function pruneJobs() {
    // 不自动删除历史成片：作品和输出文件保留给家长随时回来下载；界面可展示最近记录。
  }

  async function serveFile(req, res, file, opts = {}) {
    let st
    try { st = await fsp.stat(file) } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('文件不存在'); return }
    if (!st.isFile()) { res.writeHead(404); res.end(); return }
    const headers = {
      'Content-Type': opts.type || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'Content-Disposition': `${opts.download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(opts.name || path.basename(file))}`,
    }
    let start = 0; let end = st.size - 1; let status = 200
    const range = req.headers.range
    if (range && /^bytes=\d*-\d*$/.test(String(range))) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range))
      if (m[1] === '' && m[2] !== '') { start = Math.max(0, st.size - Number(m[2])); end = st.size - 1 }
      else if (m[1] !== '') { start = Number(m[1]); if (m[2] !== '') end = Math.min(st.size - 1, Number(m[2])) }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= st.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return
      }
      status = 206
      headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`
    }
    headers['Content-Length'] = Math.max(0, end - start + 1)
    res.writeHead(status, headers)
    if (req.method === 'HEAD') { res.end(); return }
    const stream = fs.createReadStream(file, { start, end })
    stream.on('error', () => { try { res.destroy() } catch {} })
    res.on('close', () => { try { stream.destroy() } catch {} })
    stream.pipe(res)
  }

  async function handle(req, res) {
    if (disposed) { sendJson(res, 503, { ok: false, error: '小舞台服务正在关闭' }); return }
    let pathname = '/'
    let url
    try {
      url = new URL(req.url || '/', 'http://localhost')
      pathname = decodeURIComponent(url.pathname)
    } catch { sendJson(res, 400, { ok: false, error: '请求地址无效' }); return }
    if (pathname === PREFIX || pathname === PREFIX + '/') pathname = '/'
    else if (pathname.startsWith(PREFIX + '/')) pathname = pathname.slice(PREFIX.length)
    const method = req.method || 'GET'
    if (method === 'OPTIONS') { res.writeHead(204, { 'Allow': 'GET,HEAD,POST,OPTIONS' }); res.end(); return }

    try {
      if (pathname === '/api/state' && method === 'GET') {
        const e = enginesInfo()
        return sendJson(res, 200, {
    ok: true, version: '0.5.3',
          engine: { ok: !e.error, error: e.error || null, python: e.python ? 'ready' : 'missing', ffmpeg: e.ffmpeg ? 'ready' : 'missing' },
          previewOptions: PREVIEW_COUNTS,
          web: { available: !!(web && typeof web.search === 'function') },
          ai: { available: !!(llm && typeof llm.stream === 'function' && aiState.edge) },
          themes: allThemesPublic(),
          songs: allSongsPublic(),
          dataDir: root,
        })
      }
      if (pathname === '/api/jobs' && method === 'GET') {
        const list = [...jobs.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 40).map(jobView)
        return sendJson(res, 200, { ok: true, jobs: list })
      }
      if (pathname === '/api/ai/candidates' && method === 'POST') {
        const body = await readJson(req)
        const kind = body.kind === 'role' ? 'role' : (body.kind === 'bg' ? 'bg' : null)
        if (!kind) throw bad('未知的 AI 推荐类型')
        const title = clip(body.title, 40) || '我的歌曲'
        const idea = clip(body.idea, 120)
        const r = await generateAiCandidates({ kind, title, idea })
        return sendJson(res, 200, { ok: true, kind, model: r.model, candidates: r.candidates })
      }
      if (pathname === '/api/upload' && method === 'POST') {
        const kindRaw = url.searchParams.get('kind')
        const kind = ['vocal', 'bg', 'role'].includes(kindRaw) ? kindRaw : 'audio'
        const isImage = kind === 'bg' || kind === 'role'
        const rawName = path.basename(String(url.searchParams.get('name') || 'audio.mp3')).replace(/[\u0000-\u001f]/g, '').slice(-120)
        const ext = path.extname(rawName).toLowerCase()
        if (isImage && !IMAGE_EXT.has(ext)) throw bad('不支持这种图片格式，请上传 PNG / JPG / WebP（透明角色推荐 PNG）')
        if (!isImage && !UPLOAD_EXT.has(ext)) throw bad('不支持这种文件格式，请上传 MP3 / WAV / M4A / FLAC 等音频文件')
        const maxBytes = isImage ? MAX_IMAGE_UPLOAD : MAX_UPLOAD
        const id = 'u_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex') + ext
        const dest = path.join(uploadsDir, id)
        const out = fs.createWriteStream(dest)
        let size = 0
        try {
          for await (const chunk of req) {
            size += chunk.length
            if (size > maxBytes) throw bad(isImage ? '图片超过 30 MB 上限，请压缩后重试' : '文件超过 300 MB 上限，请压缩后重试', 413)
            if (!out.write(chunk)) await once(out, 'drain')
          }
          await new Promise((resolve, reject) => { out.on('error', reject); out.end(resolve) })
        } catch (err) {
          try { out.destroy() } catch {}
          try { fs.rmSync(dest, { force: true }) } catch {}
          throw err
        }
        if (isImage) {
          let head = Buffer.alloc(0)
          try { const fd = fs.openSync(dest, 'r'); head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0); fs.closeSync(fd) } catch {}
          const isPng = head.length >= 8 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47
          const isJpg = head.length >= 3 && head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF
          const isWebp = head.length >= 12 && head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP'
          if (!isPng && !isJpg && !isWebp) { try { fs.rmSync(dest, { force: true }) } catch {} ; throw bad('图片文件内容无法识别，请上传有效的 PNG / JPG / WebP') }
        }
        if (size < 16) { try { fs.rmSync(dest, { force: true }) } catch {} ; throw bad('上传的文件为空') }
        return sendJson(res, 200, { ok: true, fileId: id, name: rawName, size, kind })
      }
      if (pathname === '/api/prepare' && method === 'POST') {
        const body = await readJson(req)
        const job = await createJob(body)
        pruneJobs()
        return sendJson(res, 200, { ok: true, job: jobView(job) })
      }
      if (pathname === '/api/preview' && method === 'POST') {
        const body = await readJson(req)
        const job = getJob(body.jobId)
        if (job.status === 'rendering') throw bad('正在导出中，暂时不能重新生成预览')
        await generatePreview(job)
        return sendJson(res, 200, { ok: true, job: jobView(job) })
      }
      if (pathname === '/api/render' && method === 'POST') {
        const body = await readJson(req)
        const job = getJob(body.jobId)
        startRender(job, body.workers)
        return sendJson(res, 200, { ok: true, job: jobView(job) })
      }
      if (pathname === '/api/cancel' && method === 'POST') {
        const body = await readJson(req)
        const job = getJob(body.jobId)
        if (job.status === 'rendering') {
          job.cancelRequested = true; job.phase = '正在停止…'
          killTree(job.child)
          saveMeta(job)
        }
        return sendJson(res, 200, { ok: true, job: jobView(job) })
      }
      if (pathname === '/api/job' && method === 'GET') {
        const job = getJob(url.searchParams.get('id'))
        return sendJson(res, 200, { ok: true, job: jobView(job) })
      }
      if (pathname === '/assets/theme_stage.jpg' && (method === 'GET' || method === 'HEAD')) {
        return await serveFile(req, res, path.join(engineDir, 'assets', 'theme_stage.jpg'), { type: 'image/jpeg', name: 'theme_stage.jpg' })
      }
      const mTheme = /^\/assets\/themes\/([a-z0-9_]+\.(?:jpg|jpeg|png|webp))$/i.exec(pathname)
      if (mTheme && (method === 'GET' || method === 'HEAD')) {
        const name = mTheme[1]
        const type = MIME_BY_EXT[path.extname(name).toLowerCase()] || 'image/jpeg'
        return await serveFile(req, res, path.join(assetsDir, 'themes', name), { type, name })
      }
      const mUpload = /^\/uploads\/(u_[a-z0-9_]+(?:\.[a-z0-9]+)?)$/i.exec(pathname)
      if (mUpload && (method === 'GET' || method === 'HEAD')) {
        const p = uploadPath(mUpload[1])
        if (!p) throw bad('上传文件不存在', 404)
        const ext = path.extname(p).toLowerCase()
        return await serveFile(req, res, p, { type: MIME_BY_EXT[ext] || 'application/octet-stream', name: path.basename(p) })
      }
      const mPrev = /^\/jobs\/(j_[a-z0-9_]{6,40})\/preview\/(pv_\d+\.jpg)$/.exec(pathname)
      if (mPrev && (method === 'GET' || method === 'HEAD')) {
        const file = path.join(jobsDir, mPrev[1], 'preview', mPrev[2])
        return await serveFile(req, res, file, { type: 'image/jpeg', name: mPrev[2] })
      }
      const mOut = /^\/outputs\/(j_[a-z0-9_]{6,40})\/([^/]+\.mp4)$/.exec(pathname)
      if (mOut && (method === 'GET' || method === 'HEAD')) {
        const job = jobs.get(mOut[1])
        if (!job || job.status !== 'done' || !job.outName || job.outName !== mOut[2]) throw bad('视频文件不存在或尚未导出完成', 404)
        const file = path.join(outputsDir, mOut[1], mOut[2])
        return await serveFile(req, res, file, { type: 'video/mp4', name: mOut[2], download: url.searchParams.has('download') })
      }
      sendJson(res, 404, { ok: false, error: '接口不存在' })
    } catch (err) {
      if (!res.headersSent) sendJson(res, err.status || 500, { ok: false, error: err.message || String(err) })
      else { try { res.end() } catch {} }
    }
  }

  function dispose() {
    disposed = true
    for (const job of jobs.values()) {
      if (job.child) { try { job.cancelRequested = true; killTree(job.child) } catch {} }
    }
  }

  return { handle, dispose, root }
}
