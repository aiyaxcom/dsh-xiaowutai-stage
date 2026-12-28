/* 小舞台 M2 · Client 工作台（无构建，React.createElement + 自注入 CSS） */
window.__ModuleLoader__.load({
  id: '@local/xiaowutai-stage',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef } = React
    const API = '/xiaowutai'

    /* ---------- 小图标 ---------- */
    const ICONS = {
      spark: [['path', { d: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z' }], ['path', { d: 'M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z' }]],
      upload: [['path', { d: 'M12 16V4' }], ['path', { d: 'M7 9l5-5 5 5' }], ['path', { d: 'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4' }]],
      music: [['path', { d: 'M9 18V5l11-2v13' }], ['path', { d: 'M9 9l11-2' }], ['circle', { cx: 6.5, cy: 18, r: 2.6 }], ['circle', { cx: 17.5, cy: 16, r: 2.6 }]],
      mic: [['rect', { x: 9, y: 2.5, width: 6, height: 11, rx: 3 }], ['path', { d: 'M5 11a7 7 0 0 0 14 0' }], ['path', { d: 'M12 18v3.5M8.5 21.5h7' }]],
      file: [['path', { d: 'M6 2.5h7l5 5V21a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 21z' }], ['path', { d: 'M13 2.5V8h5' }]],
      image: [['rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }], ['circle', { cx: 8.5, cy: 9.5, r: 1.6 }], ['path', { d: 'M4 17l5-5 4 4 2-2 5 5' }]],
      x: [['path', { d: 'M6 6l12 12M18 6L6 18' }]],
      play: [['path', { d: 'M8 5.5v13l11-6.5z', fill: 'currentColor', stroke: 'none' }]],
      download: [['path', { d: 'M12 4v11' }], ['path', { d: 'M7 11l5 5 5-5' }], ['path', { d: 'M4 19.5h16' }]],
      stop: [['rect', { x: 6.5, y: 6.5, width: 11, height: 11, rx: 2 }]],
      alert: [['path', { d: 'M12 3.5l9.5 16.5h-19z' }], ['path', { d: 'M12 9.5v4.5' }], ['circle', { cx: 12, cy: 17, r: 0.7, fill: 'currentColor', stroke: 'none' }]],
      check: [['path', { d: 'M4.5 12.5l5 5L19.5 7' }]],
      clock: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 7v5l3.5 2' }]],
      layers: [['path', { d: 'M12 3l9 5-9 5-9-5z' }], ['path', { d: 'M3 13l9 5 9-5' }]],
      caption: [['rect', { x: 3, y: 5, width: 18, height: 14, rx: 3 }], ['path', { d: 'M7 14h4M13 14h4M7 10.5h2.5M12 10.5h5' }]],
      refresh: [['path', { d: 'M20 11a8 8 0 1 0-2.3 6.3' }], ['path', { d: 'M20 4v7h-7' }]],
      film: [['rect', { x: 3, y: 4, width: 18, height: 16, rx: 2.5 }], ['path', { d: 'M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4' }]],
      arrow: [['path', { d: 'M5 12h14M13 6l6 6-6 6' }]],
      camera: [['path', { d: 'M4 7h3l2-2h6l2 2h3v12H4z' }], ['circle', { cx: 12, cy: 13, r: 3.5 }]],
      mask: [['path', { d: 'M4 6c5-2 11-2 16 0v6c0 4-3.6 8-8 8s-8-4-8-8z' }], ['circle', { cx: 9, cy: 11, r: 1.2, fill: 'currentColor', stroke: 'none' }], ['circle', { cx: 15, cy: 11, r: 1.2, fill: 'currentColor', stroke: 'none' }]],
    }

    function Icon({ name, size = 16, className }) {
      const glyphs = ICONS[name] || []
      const kids = glyphs.map((g, i) => h(g[0], Object.assign({ key: i }, g[1])))
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
        className: 'xwt-svg ' + (className || ''),
      }, kids)
    }

    /* 小舞台品牌标记：幕布 + 聚光灯 + 星光，与任何示例歌曲角色无关。 */
    function StageMark({ size = 36 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 96 96', 'aria-hidden': true, className: 'xwt-mark' },
        h('path', { d: 'M48 25 L30 77 H66 Z', fill: '#fff6c7', opacity: 0.28 }),
        h('path', { d: 'M48 25 L41 77 H55 Z', fill: '#fff6c7', opacity: 0.20 }),
        h('path', { d: 'M17 19 C29 20 38 29 39 44 L34 73 C26 66 21 58 17 48 Z', fill: '#ffffff', opacity: 0.94 }),
        h('path', { d: 'M79 19 C67 20 58 29 57 44 L62 73 C70 66 75 58 79 48 Z', fill: '#ffffff', opacity: 0.80 }),
        h('path', { d: 'M17 19 Q48 30 79 19 L79 26 Q48 38 17 26 Z', fill: '#ffffff', opacity: 0.90 }),
        h('ellipse', { cx: 48, cy: 78, rx: 29, ry: 5.4, fill: '#fff3c4', opacity: 0.28 }),
        h('path', { d: 'M48 35 L52.2 45.6 L63 50 L52.2 54.4 L48 65 L43.8 54.4 L33 50 L43.8 45.6 Z', fill: '#fff9d6' }),
        h('path', { d: 'M70 34 l1.6 4.1 4.1 1.6 -4.1 1.6 -1.6 4.1 -1.6 -4.1 -4.1 -1.6 4.1 -1.6z', fill: '#fff9d6', opacity: 0.9 }),
        h('circle', { cx: 25, cy: 36, r: 1.8, fill: '#fff9d6', opacity: 0.85 }),
        h('circle', { cx: 72, cy: 64, r: 1.5, fill: '#fff9d6', opacity: 0.75 })
      )
    }

    /* ---------- 工具函数 ---------- */
    async function apiJson(path, opts) {
      let res
      try { res = await fetch(API + path, opts) } catch (e) { throw new Error('无法连接小舞台服务，请确认插件已启用后刷新页面') }
      let data = null
      try { data = await res.json() } catch (e) { /* ignore */ }
      if (!res.ok || !data || data.ok === false) {
        const err = new Error((data && data.error) || ('请求失败（HTTP ' + res.status + '）'))
        err.status = res.status
        throw err
      }
      return data
    }
    function postJson(path, body) {
      return apiJson(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
    }
    function pad2(n) { return String(n).padStart(2, '0') }
    function fmtT(sec) {
      const s = Math.max(0, Math.floor(Number(sec) || 0))
      return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60)
    }
    function fmtSize(bytes) {
      const n = Number(bytes) || 0
      if (n >= 1024 * 1024 * 1024) return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB'
      if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB'
      return Math.max(1, Math.round(n / 1024)) + ' KB'
    }
    function fmtDate(ts) {
      const d = new Date(Number(ts) || 0)
      if (!ts) return ''
      return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
    }
    function uploadUrl(file) { return API + '/uploads/' + encodeURIComponent(file.id) }

    const ACTIONS = {
      call: { label: '呼唤', tone: 'call' }, fly: { label: '飞翔', tone: 'fly' }, hug: { label: '拥抱', tone: 'hug' },
      brave: { label: '勇敢', tone: 'brave' }, soothe: { label: '安抚', tone: 'soothe' }, smile: { label: '微笑', tone: 'smile' },
      sing: { label: '歌唱', tone: 'sing' }, twinkle: { label: '闪耀', tone: 'twinkle' }, gather: { label: '汇聚', tone: 'gather' },
      shine: { label: '发光', tone: 'shine' }, wink: { label: '眨眼', tone: 'wink' },
      music: { label: '纯音乐', tone: 'music' },
    }
    const COMPLEXITY = [
      { id: 'L1', name: '轻量', desc: '柔焦花瓣缓缓飘落，安静不抢戏' },
      { id: 'L2', name: '标准', desc: '花瓣、飞鸟、音符与节拍微光' },
      { id: 'L3', name: '丰富', desc: '暖阳与光环、星点迸发、花雨、音符' },
    ]
    const STATUS_TEXT = { done: '已完成', rendering: '导出中', prepared: '待导出', error: '失败', cancelled: '已停止', preparing: '准备中' }
    const STEPS = [
      { n: 1, title: '选歌与主题', sub: '挑一首歌，再挑一个喜欢的画面' },
      { n: 2, title: '定效果与署名', sub: '署名、复杂度、字幕与素材' },
      { n: 3, title: '生成预览', sub: '先看歌词联动瞬间' },
      { n: 4, title: '导出成片', sub: '1080p / 30fps / 带音轨' },
    ]

    function PanelIcon(props) {
      const size = (props && props.size) || 18
      return h('span', { className: 'xwt-ic' + (props && props.active ? ' is-active' : ''), style: { width: size, height: size }, title: '小舞台' },
        h(StageMark, { size: Math.max(12, size - 2) }))
    }

    /* ---------- 主面板 ---------- */
    function Panel() {
      const [boot, setBoot] = useState(null)
      const [bootErr, setBootErr] = useState('')
      const [selectedSong, setSelectedSong] = useState('star')
      const [selectedTheme, setSelectedTheme] = useState('starry_night')
      const [title, setTitle] = useState('小星星 · 星夜童话')
      const [artist, setArtist] = useState('小歌手')
      const [complexity, setComplexity] = useState('L3')
      const [subs, setSubs] = useState(true)
      const [badgeMode, setBadgeMode] = useState('simple')
      const [previewCount, setPreviewCount] = useState('auto')
      const [lyrics, setLyrics] = useState('')
      const [audioFile, setAudioFile] = useState(null)
      const [vocalFile, setVocalFile] = useState(null)
      const [bgFile, setBgFile] = useState(null)
      const [roleFile, setRoleFile] = useState(null)
      const [uploading, setUploading] = useState(null)
      const [aiBusy, setAiBusy] = useState(null)
      const [aiIdea, setAiIdea] = useState('')
      const [aiBg, setAiBg] = useState([])
      const [aiRole, setAiRole] = useState([])
      const [aiErr, setAiErr] = useState('')
      const [busy, setBusy] = useState(false)
      const [phase, setPhase] = useState('')
      const [job, setJob] = useState(null)
      const [dirty, setDirty] = useState(false)
      const [error, setError] = useState('')
      const [stopping, setStopping] = useState(false)
      const [renderStart, setRenderStart] = useState(null)
      const [nowTick, setNowTick] = useState(Date.now())
      const [history, setHistory] = useState([])
      const [historyLoading, setHistoryLoading] = useState(false)
      const fileInputRef = useRef(null)
      const pendingKind = useRef(null)
      const rootRef = useRef(null)

      const themes = (boot && boot.themes) || []
      const songs = (boot && boot.songs) || []
      const curSong = songs.find((s) => s.id === selectedSong) || songs[0] || null
      const curTheme = themes.find((t) => t.id === selectedTheme) || (curSong && themes.find((t) => curSong.candidateIds && curSong.candidateIds.indexOf(t.id) >= 0)) || themes[0] || null
      const songThemes = curSong && curSong.candidateIds ? curSong.candidateIds.map((id) => themes.find((t) => t.id === id)).filter(Boolean) : []
      const compOpts = (curTheme && curTheme.complexities) || COMPLEXITY
      const effComplexity = compOpts.some((o) => o.id === complexity) ? complexity : ((curTheme && curTheme.defaultComplexity) || 'L3')
      const compLabel = (compOpts.find((o) => o.id === effComplexity) || {}).name || effComplexity
      const engineOk = !!(boot && boot.engine && boot.engine.ok)
      const fixedTitle = !!(curTheme && curTheme.fixedTitle)
      const finalTitle = fixedTitle ? curTheme.defaultTitle : (title.trim() || (curTheme && curTheme.defaultTitle) || '我的歌曲')
      const finalArtist = artist.trim() || '小歌手'
      const isCustomSong = selectedSong === 'custom'
      const showCustomAssets = !!(curTheme && curTheme.id === 'custom_stage')
      const busyUpload = !!uploading || !!aiBusy
      const aiAvailable = !!(boot && boot.ai && boot.ai.available)

      let blockReason = ''
      if (!boot) blockReason = '正在读取引擎状态…'
      else if (!engineOk) blockReason = (boot.engine && boot.engine.error) || '渲染引擎未就绪'
      else if (!curTheme) blockReason = '主题未就绪'
      else if (!curTheme.available) blockReason = '这个主题的素材未就绪，请重新安装插件或换一个主题'
      else if (isCustomSong && !audioFile) blockReason = '请先上传伴奏或原唱音频'
      const canPreview = !blockReason && !busy && !busyUpload

      const pv = (job && job.preview) || []
      const pi = job && job.planInfo
      const isLowAlign = !!(pi && pi.alignment && pi.alignment.confidence === 'low')
      const pureMusic = !!(pi && pi.alignment && pi.alignment.source === 'none')
      // Step 1 only counts as done once this song can actually start: built-in songs are ready;
      // a custom song needs its accompaniment (or reference vocal) uploaded first.
      const step1Ready = selectedSong !== 'custom' || !!audioFile
      const flowStep = !step1Ready ? 1
        : (job && (job.status === 'done' || job.status === 'rendering') && !dirty) ? 4
          : ((busy && job) || (pv.length && !dirty)) ? 3
            : dirty ? 2 : 1
      const statusText = (() => {
        if (job && job.status === 'rendering') return '正在导出'
        if (busy) return '生成中…'
        if (pv.length) return dirty ? '设置已修改' : (job.status === 'done' ? '导出完成' : (job.status === 'cancelled' ? '已停止' : (job.status === 'error' ? '生成失败' : '待导出')))
        if (job && job.status === 'error') return '生成失败'
        return '尚未生成'
      })()

      async function loadBoot() {
        try { const st = await apiJson('/api/state'); setBoot(st); setBootErr('') } catch (e) { setBootErr(e.message || String(e)) }
      }
      async function loadHistory() {
        setHistoryLoading(true)
        try { const r = await apiJson('/api/jobs'); setHistory(r.jobs || []) } catch (e) { /* 历史读取失败不打断主流程 */ }
        finally { setHistoryLoading(false) }
      }
      useEffect(() => { loadBoot(); loadHistory() }, [])
      useEffect(() => {
        if (!job || job.status !== 'rendering') return undefined
        let alive = true
        const poll = async () => {
          try {
            const r = await apiJson('/api/job?id=' + encodeURIComponent(job.id))
            if (!alive) return
            const nj = r.job
            setJob((prev) => (prev && prev.id === nj.id ? Object.assign({}, prev, nj, { preview: (nj.preview && nj.preview.length) ? nj.preview : (prev.preview || []) }) : nj))
            if (nj.status !== 'rendering') {
              setBusy(false); setStopping(false); setRenderStart(null)
              if (nj.status === 'done') { setDirty(false); setPhase('导出完成') }
              else if (nj.status === 'error') setError(nj.error || '导出失败')
              else if (nj.status === 'cancelled') setPhase('已停止')
              loadHistory()
            }
          } catch (e) {
            if (!alive) return
            if (e.status === 404) {
              setBusy(false); setStopping(false); setRenderStart(null); setJob(null)
              setError('导出任务已失效（服务可能已重新加载），请重新生成预览后再导出。')
            }
          }
        }
        poll()
        const iv = setInterval(poll, 900)
        return () => { alive = false; clearInterval(iv) }
      }, [job && job.id, job && job.status])
      useEffect(() => {
        if (!busy || !job || job.status !== 'rendering') return undefined
        const iv = setInterval(() => setNowTick(Date.now()), 1000)
        return () => clearInterval(iv)
      }, [busy, job && job.status])

      function scrollTop() {
        if (typeof requestAnimationFrame !== 'function') return
        requestAnimationFrame(() => { try { if (rootRef.current) rootRef.current.scrollTo({ top: 0, behavior: 'smooth' }) } catch (e) { /* ignore */ } })
      }
      function applyTheme(t, songId) {
        if (!t) return
        setSelectedTheme(t.id)
        if (t.defaultComplexity) setComplexity(t.defaultComplexity)
        if (t.fixedTitle) setTitle(t.defaultTitle || '')
        else if (songId === 'custom') setTitle((prev) => (!prev || prev === '小星星 · 星夜童话' ? '我的歌曲' : prev))
      }
      function selectSong(id) {
        if (busy || uploading || aiBusy) return
        const s = songs.find((x) => x.id === id); if (!s) return
        const first = themes.find((t) => s.candidateIds && s.candidateIds.indexOf(t.id) >= 0)
        setSelectedSong(id)
        if (first) applyTheme(first, id)
        setDirty(true); setError('')
      }
      function selectTheme(t) {
        if (busy || uploading || aiBusy || !t || !t.available) return
        applyTheme(t, selectedSong)
        setDirty(true); setError('')
      }
      function changeTitle(v) { setTitle(v); setDirty(true); setError('') }
      function changeArtist(v) { setArtist(v); setDirty(true); setError('') }
      function changeComplexity(id) { setComplexity(id); setDirty(true); setError('') }
      function changeSubs(v) { if (v === subs) return; setSubs(v); setDirty(true); setError('') }
      function changeBadgeMode(v) { if (v === badgeMode) return; setBadgeMode(v); setDirty(true); setError('') }
      function changePreviewCount(v) { if (String(v) === String(previewCount)) return; setPreviewCount(String(v)); setDirty(true); setError('') }

      function buildPayload() {
        const t = curTheme
        const payload = {
          mode: isCustomSong ? 'custom' : 'preset', title: finalTitle, artist: artist.trim(),
          themeId: t ? t.id : 'starry_night', complexity: effComplexity, subs: !!subs, badgeMode,
          previewCount: previewCount === 'auto' ? 0 : Number(previewCount),
        }
        if (t && t.renderer === 'm1') {
          payload.audioId = audioFile ? audioFile.id : ''
          payload.audioName = audioFile ? audioFile.name : ''
          payload.vocalId = vocalFile ? vocalFile.id : null
          payload.vocalName = vocalFile ? vocalFile.name : null
          payload.lyrics = lyrics
          if (t.id === 'custom_stage') {
            payload.bgId = bgFile ? bgFile.id : null; payload.bgName = bgFile ? bgFile.name : null
            payload.roleId = roleFile ? roleFile.id : null; payload.roleName = roleFile ? roleFile.name : null
          }
        }
        return payload
      }
      async function makePreview() {
        if (busy || uploading || aiBusy) return
        if (!canPreview) { setError(blockReason || '请先完成设置'); return }
        setBusy(true); setStopping(false); setRenderStart(null); setError(''); setPhase('正在准备作品…'); setNowTick(Date.now())
        try {
          const prep = await postJson('/api/prepare', buildPayload())
          setJob(prep.job)
          setPhase(prep.job.previewCount ? ('正在生成 ' + prep.job.previewCount + ' 张画面联动预览…') : '正在生成画面联动预览…')
          const out = await postJson('/api/preview', { jobId: prep.job.id })
          setJob(out.job); setPhase('预览已生成'); setDirty(false)
          loadHistory(); scrollTop()
        } catch (e) {
          setError(e.message || String(e)); setPhase('')
        } finally { setBusy(false) }
      }
      async function startRender() {
        if (busy || !job || dirty || aiBusy) return
        setBusy(true); setStopping(false); setError(''); setPhase('正在启动导出…'); setRenderStart(Date.now()); setNowTick(Date.now())
        try {
          const r = await postJson('/api/render', { jobId: job.id, workers: 8 })
          setJob((prev) => (prev && prev.id === r.job.id ? Object.assign({}, prev, r.job, { preview: (prev.preview && prev.preview.length) ? prev.preview : (r.job.preview || []) }) : r.job))
          setPhase('导出中'); loadHistory()
        } catch (e) { setBusy(false); setRenderStart(null); setError(e.message || String(e)) }
      }
      async function cancelRender() {
        if (!busy || stopping || !job || job.status !== 'rendering') return
        setStopping(true)
        try { await postJson('/api/cancel', { jobId: job.id }) } catch (e) { setError(e.message || String(e)); setStopping(false) }
      }
      function pickAsset(kind) {
        if (busy || uploading || aiBusy) return
        pendingKind.current = kind
        const inp = fileInputRef.current
        if (!inp) return
        inp.accept = (kind === 'bg' || kind === 'role') ? '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp' : '.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.wma,.mp4,.mov,.webm,.mkv,audio/*'
        inp.value = ''
        inp.click()
      }
      async function onFilePicked(ev) {
        const f = ev.target && ev.target.files && ev.target.files[0]
        const kind = pendingKind.current
        if (!f || !kind) return
        ev.target.value = ''
        if ((kind === 'bg' || kind === 'role') && f.size > 30 * 1024 * 1024) { setError('图片超过 30 MB 上限，请压缩后重试'); return }
        if ((kind === 'audio' || kind === 'vocal') && f.size > 300 * 1024 * 1024) { setError('音频超过 300 MB 上限，请压缩后重试'); return }
        setUploading(kind); setError('')
        try {
          let res
          try { res = await fetch(API + '/api/upload?kind=' + kind + '&name=' + encodeURIComponent(f.name), { method: 'POST', body: f }) }
          catch (e) { throw new Error('无法连接小舞台服务，请刷新页面后重试') }
          let data = null
          try { data = await res.json() } catch (e) { /* ignore */ }
          if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || ('上传失败（HTTP ' + res.status + '）'))
          const file = { id: data.fileId, name: data.name, size: data.size }
          if (kind === 'audio') setAudioFile(file)
          else if (kind === 'vocal') setVocalFile(file)
          else if (kind === 'bg') setBgFile(file)
          else if (kind === 'role') setRoleFile(file)
          setDirty(true)
        } catch (e) { setError(e.message || String(e)) } finally { setUploading(null) }
      }
      async function generateAiCandidates(kind) {
        if (busy || busyUpload || !aiAvailable) return
        setAiBusy(kind); setAiErr(''); setError('')
        try {
          const r = await postJson('/api/ai/candidates', { kind, title: finalTitle, idea: aiIdea.trim() })
          const list = (r.candidates || []).map((c) => Object.assign({}, c, { id: c.fileId || c.id }))
          if (!list.length) throw new Error('AI 没有返回可用的推荐项，请再试一次')
          if (kind === 'bg') setAiBg(list)
          else setAiRole(list)
        } catch (e) {
          setAiErr(e.message || String(e))
          setError(e.message || String(e))
        } finally { setAiBusy(null) }
      }
      function chooseAiFile(kind, c) {
        if (busy || busyUpload) return
        const file = { id: c.fileId || c.id, name: c.fileName || ((c.title || c.name || 'AI 推荐') + '.png'), size: c.size || 0 }
        if (kind === 'bg') setBgFile(file)
        else setRoleFile(file)
        setDirty(true); setError('')
      }

      const jobMetaChips = []
      if (job && pi) {
        jobMetaChips.push({ key: 'dur', icon: 'clock', text: fmtT(pi.duration) })
        if (pi.cueCount > 0) jobMetaChips.push({ key: 'cues', icon: 'caption', text: pi.cueCount + ' 句歌词' })
        else jobMetaChips.push({ key: 'cues', icon: 'film', text: '纯音乐模式' })
        jobMetaChips.push({ key: 'beats', icon: 'music', text: pi.beats ? (pi.beats + ' 拍 · ' + (pi.beatSource || '节拍')) : '节拍随内置伴奏' })
        const pvN = job.previewCount || pi.previewCount || pv.length
        if (pvN) jobMetaChips.push({ key: 'pv', icon: 'spark', text: pvN + ' 张预览' })
        if (pi.lyricsSource === 'web') jobMetaChips.push({ key: 'lyrics', icon: 'caption', text: '歌词来自联网查找' })
        else if (pi.lyricsSource === 'builtin') jobMetaChips.push({ key: 'lyrics', icon: 'caption', text: '歌词按歌名匹配' })
        if (pi.alignment && pi.alignment.source !== 'none') jobMetaChips.push({ key: 'align', icon: 'check', text: pi.alignment.confidence === 'high' ? '精确逐句对齐' : '基础估算对齐', warn: pi.alignment.confidence !== 'high' })
      }
      const previewCountLabel = previewCount === 'auto' ? '自动张数' : (previewCount + ' 张')
      const previewBtnLabel = (pv.length ? '重新生成' : '生成') + '歌词联动预览' + (previewCount === 'auto' ? '（自动张数）' : '（' + previewCount + ' 张）')
      const previewHeadSub = previewCount === 'auto' ? '自动挑选歌词联动瞬间，喜欢再导出成片' : '先看 ' + previewCount + ' 张歌词联动瞬间，喜欢再导出成片'
      const previewPlaceholderTitle = previewCount === 'auto' ? '先看自动挑选的歌词联动瞬间，再导出成片' : '先看 ' + previewCount + ' 个歌词联动瞬间，再导出成片'
      const previewStageTitle = pureMusic ? '画面联动预览' : '歌词联动预览'

      const rootClass = 'xwt-root'

      return h('div', { className: rootClass, ref: rootRef },
        h('input', { ref: fileInputRef, className: 'xwt-file', type: 'file', tabIndex: -1, 'aria-hidden': true, onChange: onFilePicked }),
        h('div', { className: 'xwt-wrap' },
          /* ---------- 顶部品牌 ---------- */
          h('div', { className: 'xwt-head' },
            h('div', { className: 'xwt-brand' },
              h('div', { className: 'xwt-logo' }, h(StageMark, { size: 42 })),
              h('div', null,
                h('div', { className: 'xwt-title-row' }, h('h1', null, '小舞台')),
                h('p', { className: 'xwt-tagline' }, '把一首歌，变成孩子身后的会动的舞台'))),
            h('div', { className: 'xwt-engine' + (engineOk ? ' is-ok' : ' is-bad') },
              h('i', null), engineOk ? '引擎就绪 · 1080p' : '引擎未就绪')),
          /* ---------- 四步流程条 ---------- */
          h('div', { className: 'xwt-flow', role: 'list', 'aria-label': '制作步骤' },
            STEPS.map((s, i) => h('div', { key: s.n, className: 'xwt-flow-item' + (flowStep === s.n ? ' is-now' : '') + (flowStep > s.n ? ' is-done' : ''), role: 'listitem' },
              h('span', { className: 'xwt-flow-num' }, flowStep > s.n ? h(Icon, { name: 'check', size: 12 }) : s.n),
              h('div', null, h('b', null, s.title), h('small', null, s.sub)),
              i < STEPS.length - 1 ? h(Icon, { name: 'arrow', size: 14, className: 'xwt-flow-arrow' }) : null))),
          bootErr ? h('div', { className: 'xwt-banner is-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), bootErr) : null,
          error ? h('div', { className: 'xwt-banner is-error', role: 'alert' },
            h(Icon, { name: 'alert', size: 15 }), h('span', null, error),
            h('button', { type: 'button', className: 'xwt-banner-x', 'aria-label': '关闭提示', onClick: () => setError('') }, h(Icon, { name: 'x', size: 13 }))) : null,
          h('div', { className: 'xwt-grid' },
            /* ================= 左：设置 ================= */
            h('div', { className: 'xwt-form' },
              /* 1 歌曲与主题 */
              h('section', { className: 'xwt-sec' },
                h('div', { className: 'xwt-sec-head' }, h('span', { className: 'xwt-num' }, '1'), h('div', null, h('h2', null, '歌曲与主题'), h('p', null, '选一首歌，再挑一个最合心意的画面'))),
                h('div', { className: 'xwt-songs', role: 'tablist', 'aria-label': '选择歌曲' },
                  songs.map((s) => h('button', {
                    key: s.id, type: 'button', role: 'tab', 'aria-selected': selectedSong === s.id,
                    className: 'xwt-song' + (selectedSong === s.id ? ' is-on' : '') + (!s.available ? ' is-off' : ''),
                    disabled: busy || busyUpload || !s.available, onClick: () => selectSong(s.id),
                  },
                    h('span', { className: 'xwt-song-ic' }, h(Icon, { name: s.id === 'star' ? 'spark' : (s.id === 'custom' ? 'upload' : 'music'), size: 16 })),
                    h('span', { className: 'xwt-song-txt' }, h('b', null, s.title), h('small', null, s.byline || (s.id === 'custom' ? '上传任意歌曲' : '儿歌')))) )),
                h('div', { className: 'xwt-song-desc' }, curSong ? curSong.desc : '' ),
                h('div', { className: 'xwt-themes', role: 'radiogroup', 'aria-label': '选择画面主题' },
                  songThemes.map((t) => h('button', {
                    key: t.id, type: 'button', role: 'radio', 'aria-checked': selectedTheme === t.id,
                    className: 'xwt-theme' + (selectedTheme === t.id ? ' is-on' : '') + (!t.available ? ' is-off' : ''),
                    disabled: busy || busyUpload || !t.available, onClick: () => selectTheme(t),
                  },
                    h('div', { className: 'xwt-theme-pic' },
                      h('img', { src: t.thumbUrl, alt: '', loading: 'lazy' }),
                      h('span', { className: 'xwt-theme-badge' }, t.badge),
                      h('span', { className: 'xwt-theme-len' }, t.durationLabel || ''),
                      selectedTheme === t.id ? h('span', { className: 'xwt-theme-check' }, h(Icon, { name: 'check', size: 12 })) : null),
                    h('div', { className: 'xwt-theme-body' },
                      h('div', { className: 'xwt-theme-name' }, h('b', null, t.name), h('span', null, t.tier)),
                      h('p', { className: 'xwt-theme-desc' }, t.desc))) )),
                curTheme && curTheme.id === 'starry_night' ? h('div', { className: 'xwt-note' }, h(Icon, { name: 'spark', size: 14 }), h('span', null, '全新原创小星星角色：月亮、星群、星座连线、流星与逐拍发光；内置 32 秒完整主题。')) : null,
                isCustomSong ? h('div', { className: 'xwt-assets xwt-song-upload' },
                  h('div', { className: 'xwt-assets-title' }, h(Icon, { name: 'music', size: 14 }), h('span', null, '第一步 · 上传我的歌曲'), h('small', null, '就在这里选择伴奏')),
                  h('div', { className: 'xwt-audio-grid' },
                    h('div', { className: 'xwt-audio-card' },
                      h('div', { className: 'xwt-audio-head' }, h(Icon, { name: 'music', size: 15 }), h('b', null, '伴奏或原唱音频 ', h('em', null, '*'))),
                      h('small', null, 'MP3 / WAV / M4A / FLAC 等，时长 3 秒–15 分钟，单个 ≤300MB'),
                      audioFile
                        ? h('div', { className: 'xwt-file-chip' }, h(Icon, { name: 'file', size: 13 }), h('span', { className: 'xwt-file-name', title: audioFile.name }, audioFile.name), h('small', null, fmtSize(audioFile.size)), h('button', { type: 'button', className: 'xwt-icon-btn', 'aria-label': '移除音频', onClick: () => { setAudioFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })))
                        : h('button', { type: 'button', className: 'xwt-upbtn', disabled: busy || busyUpload, onClick: () => pickAsset('audio') }, h(Icon, { name: 'upload', size: 14 }), uploading === 'audio' ? '上传中…' : '选择伴奏或原唱')),
                    h('div', { className: 'xwt-audio-card is-soft' },
                      h('div', { className: 'xwt-audio-head' }, h(Icon, { name: 'mic', size: 15 }), h('b', null, '参考原唱 ', h('em', null, '可选'))),
                      h('small', null, '只用来估算歌词时间，不会混进成片'),
                      vocalFile
                        ? h('div', { className: 'xwt-file-chip' }, h(Icon, { name: 'file', size: 13 }), h('span', { className: 'xwt-file-name', title: vocalFile.name }, vocalFile.name), h('small', null, fmtSize(vocalFile.size)), h('button', { type: 'button', className: 'xwt-icon-btn', 'aria-label': '移除参考原唱', onClick: () => { setVocalFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })))
                        : h('button', { type: 'button', className: 'xwt-upbtn is-soft', disabled: busy || busyUpload, onClick: () => pickAsset('vocal') }, h(Icon, { name: 'upload', size: 14 }), uploading === 'vocal' ? '上传中…' : '选择参考原唱'))),
                  h('p', { className: 'xwt-hint' }, '第一步上传音频并选好画面主题；歌词、署名、字幕在下一步设置，歌词可以不填。')) : null,
                showCustomAssets ? h('div', { className: 'xwt-assets' },
                  h('div', { className: 'xwt-assets-title' }, h(Icon, { name: 'camera', size: 14 }), h('span', null, '讲一个孩子自己的故事'), h('small', null, '可选 · 上传后立即参与预览与成片')),
                  h('div', { className: 'xwt-uploads' },
                    h('div', { className: 'xwt-utile' },
                      bgFile ? h('div', { className: 'xwt-upic' }, h('img', { src: uploadUrl(bgFile), alt: '自定义背景预览' })) : h('div', { className: 'xwt-upic is-empty' }, h(Icon, { name: 'image', size: 22 })),
                      h('div', { className: 'xwt-uinfo' }, h('b', null, '专属背景'), h('small', null, bgFile ? bgFile.name : '默认自然舞台；推荐 16:9，PNG/JPG/WebP ≤30MB')),
                      h('div', { className: 'xwt-uact' },
                        h('button', { type: 'button', className: 'xwt-mini', disabled: busy || busyUpload, onClick: () => pickAsset('bg') }, uploading === 'bg' ? '上传中…' : (bgFile ? '更换背景' : '上传背景')),
                        bgFile ? h('button', { type: 'button', className: 'xwt-mini-x', 'aria-label': '移除自定义背景', onClick: () => { setBgFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })) : null)),
                    h('div', { className: 'xwt-utile' },
                      roleFile ? h('div', { className: 'xwt-upic is-role' }, h('img', { src: uploadUrl(roleFile), alt: '自定义角色预览' })) : h('div', { className: 'xwt-upic is-empty is-role' }, h(Icon, { name: 'mask', size: 22 })),
                      h('div', { className: 'xwt-uinfo' }, h('b', null, '专属角色'), h('small', null, roleFile ? roleFile.name : '透明 PNG 最佳；随歌词呼吸、摇摆、跳跃（单张图不对口型）')),
                      h('div', { className: 'xwt-uact' },
                        h('button', { type: 'button', className: 'xwt-mini', disabled: busy || busyUpload, onClick: () => pickAsset('role') }, uploading === 'role' ? '上传中…' : (roleFile ? '更换角色' : '上传角色')),
                        roleFile ? h('button', { type: 'button', className: 'xwt-mini-x', 'aria-label': '移除自定义角色', onClick: () => { setRoleFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })) : null))),
                  h('div', { className: 'xwt-ai' },
                    h('div', { className: 'xwt-ai-head' }, h(Icon, { name: 'spark', size: 14 }), h('b', null, '不会画？让 AI 推荐几个'), h('small', null, aiAvailable ? 'Harness 模型生成 · 本机转图' : '当前 AI 推荐不可用')),
                    h('div', { className: 'xwt-ai-row' },
                      h('input', { type: 'text', className: 'xwt-ai-idea', value: aiIdea, maxLength: 120, disabled: busy || busyUpload, placeholder: '一句灵感（可选）：海底世界、太空冒险、彩虹小马…', 'aria-label': 'AI 画面灵感', autoComplete: 'off', onChange: (e) => { setAiIdea(e.target.value); setAiErr('') } }),
                      h('button', { type: 'button', className: 'xwt-mini xwt-ai-btn', disabled: busy || busyUpload || !aiAvailable, onClick: () => generateAiCandidates('bg') },
                        aiBusy === 'bg' ? h('span', { className: 'xwt-spin' }, h(Icon, { name: 'spark', size: 12 })) : h(Icon, { name: 'image', size: 12 }), aiBusy === 'bg' ? 'AI 正在画背景…' : 'AI 生成 3 个背景'),
                      h('button', { type: 'button', className: 'xwt-mini xwt-ai-btn', disabled: busy || busyUpload || !aiAvailable, onClick: () => generateAiCandidates('role') },
                        aiBusy === 'role' ? h('span', { className: 'xwt-spin' }, h(Icon, { name: 'spark', size: 12 })) : h(Icon, { name: 'mask', size: 12 }), aiBusy === 'role' ? 'AI 正在画角色…' : 'AI 生成 3 个角色')),
                    h('p', { className: 'xwt-ai-hint' }, aiAvailable ? '写一句灵感（可选），AI 会画 3 个背景或 3 个角色；点选一张才会用于预览与成片，也随时可以自己上传替换。生成通常需要十几秒到半分钟。' : 'AI 生成暂不可用：请确认 DSH 已配置可用模型，并且本机有 Microsoft Edge；你仍然可以在上面自己上传专属背景和透明角色。'),
                    aiErr ? h('div', { className: 'xwt-ai-err', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, aiErr)) : null,
                    aiBg.length ? h('div', { className: 'xwt-ai-gal' },
                      h('div', { className: 'xwt-ai-galhead' }, h('b', null, '背景推荐'), h('small', null, '点选一张就用于预览与成片')),
                      h('div', { className: 'xwt-ai-grid is-bg' }, aiBg.map((c) =>
                        h('button', { key: c.id, type: 'button', className: 'xwt-ai-card' + (bgFile && bgFile.id === c.id ? ' is-on' : ''), disabled: busy || busyUpload, onClick: () => chooseAiFile('bg', c), title: (c.title || '') + (c.desc ? ' · ' + c.desc : '') },
                          h('div', { className: 'xwt-ai-pic' }, h('img', { src: uploadUrl({ id: c.id }), alt: 'AI 背景推荐：' + (c.title || ''), loading: 'lazy' }),
                            bgFile && bgFile.id === c.id ? h('span', { className: 'xwt-ai-on' }, h(Icon, { name: 'check', size: 11 }), '已选') : null),
                          h('div', { className: 'xwt-ai-meta' }, h('b', null, c.title || c.name || 'AI 背景'), h('small', null, c.desc || '')))))) : null,
                    aiRole.length ? h('div', { className: 'xwt-ai-gal' },
                      h('div', { className: 'xwt-ai-galhead' }, h('b', null, '角色推荐'), h('small', null, '透明底 · 点选一张当专属角色')),
                      h('div', { className: 'xwt-ai-grid is-role' }, aiRole.map((c) =>
                        h('button', { key: c.id, type: 'button', className: 'xwt-ai-card' + (roleFile && roleFile.id === c.id ? ' is-on' : ''), disabled: busy || busyUpload, onClick: () => chooseAiFile('role', c), title: (c.title || '') + (c.desc ? ' · ' + c.desc : '') },
                          h('div', { className: 'xwt-ai-pic is-role' }, h('img', { src: uploadUrl({ id: c.id }), alt: 'AI 角色推荐：' + (c.title || ''), loading: 'lazy' }),
                            roleFile && roleFile.id === c.id ? h('span', { className: 'xwt-ai-on' }, h(Icon, { name: 'check', size: 11 }), '已选') : null),
                          h('div', { className: 'xwt-ai-meta' }, h('b', null, c.title || c.name || 'AI 角色'), h('small', null, c.desc || '')))))) : null)) : null),
              /* 2 作品与效果 */
              h('section', { className: 'xwt-sec' },
                h('div', { className: 'xwt-sec-head' }, h('span', { className: 'xwt-num' }, '2'), h('div', null, h('h2', null, '效果与署名'), h('p', null, '显示在画面铭牌，并决定画面细节多少'))),
                h('div', { className: 'xwt-field-row' },
                  h('label', { className: 'xwt-field' }, h('span', null, '标题', fixedTitle ? h('em', { className: 'xwt-fixed' }, '主题固定') : null),
                    h('input', { type: 'text', value: fixedTitle ? curTheme.defaultTitle : title, maxLength: 40, disabled: fixedTitle || busy, placeholder: '如：小星星', 'aria-label': '标题', autoComplete: 'off', onChange: (e) => changeTitle(e.target.value) })),
                  h('label', { className: 'xwt-field' }, h('span', null, '演唱 / 班级 ', h('em', null, '可选')),
                    h('input', { type: 'text', value: artist, maxLength: 40, disabled: busy, placeholder: '如：二年级 8 班', 'aria-label': '演唱或班级', autoComplete: 'off', onChange: (e) => changeArtist(e.target.value) }))),
                h('div', { className: 'xwt-opt-label' }, h('span', null, '画面左上角铭牌'), h('em', null, '可选择不显示小舞台')),
                h('div', { className: 'xwt-opts cols-3', role: 'radiogroup', 'aria-label': '画面左上角铭牌' },
                  [
                    { id: 'simple', name: '仅标题和署名', desc: '默认 · 不显示小舞台标识' },
                    { id: 'brand', name: '带小舞台标识', desc: '小舞台 · 标题 · 署名' },
                    { id: 'none', name: '不显示铭牌', desc: '画面更干净' },
                  ].map((o) => h('button', {
                    key: o.id, type: 'button', role: 'radio', 'aria-checked': badgeMode === o.id,
                    className: 'xwt-opt' + (badgeMode === o.id ? ' is-on' : ''), disabled: busy, onClick: () => changeBadgeMode(o.id),
                  },
                    h('span', { className: 'xwt-opt-dot' }, badgeMode === o.id ? h(Icon, { name: 'check', size: 11 }) : null),
                    h('span', { className: 'xwt-opt-txt' }, h('b', null, o.name), h('small', null, o.desc))))),
                h('div', { className: 'xwt-plate' }, h(Icon, { name: 'film', size: 13 }), h('span', null, badgeMode === 'none'
                  ? '画面铭牌预览：不显示铭牌'
                  : '画面铭牌预览：' + (badgeMode === 'brand' ? '小舞台 · ' : '') + '《' + finalTitle + '》 · ' + finalArtist)),
                h('label', { className: 'xwt-field xwt-lyrics' }, h('span', null, '歌词 ', h('em', null, isCustomSong ? '可选 · 无字幕可直接留空' : '可选')),
                  h('textarea', { rows: 4, value: lyrics, disabled: busy, maxLength: 12000, placeholder: (isCustomSong ? '歌词可不填：无字幕时直接生成纯音乐画面；带字幕时留空会按标题和歌手自动查找歌词。\n每行一句，或粘贴带时间戳的 LRC（如 [00:12.50] 小星星）精确卡点。' : '每行一句歌词。粘贴带时间戳的 LRC 可以精确卡点。'), 'aria-label': '歌词', onChange: (e) => { setLyrics(e.target.value); setDirty(true); setError('') } })),
                h('p', { className: 'xwt-hint' }, isCustomSong ? '歌词可选：留空且无字幕时按纯音乐模式生成（节拍驱动画面）；留空且带字幕时自动按歌名联网查找，查找失败会提示你粘贴歌词。' : '没有 LRC 时，会自动按能量与字数估算字幕时间，并在预览中给出低置信提示；也可粘贴 LRC 精确卡点。'),
                isCustomSong ? null : h('div', { className: 'xwt-lyric-peek' }, h('div', null, h('b', null, '歌词与编排'), h('small', null, '《小星星》· 6 句 · 内置原创主题')), h('span', null, '32 秒完整主题')),
                h('div', { className: 'xwt-opt-label' }, h('span', null, '画面复杂度'), h('em', null, '主题决定可用档位')),
                h('div', { className: 'xwt-opts cols-' + Math.min(3, compOpts.length), role: 'radiogroup', 'aria-label': '画面复杂度' },
                  compOpts.map((o, i) => h('button', {
                    key: o.id, type: 'button', role: 'radio', 'aria-checked': effComplexity === o.id,
                    className: 'xwt-opt' + (effComplexity === o.id ? ' is-on' : ''), disabled: busy, onClick: () => changeComplexity(o.id),
                  },
                    h('span', { className: 'xwt-opt-dot' }, effComplexity === o.id ? h(Icon, { name: 'check', size: 11 }) : null),
                    h('span', { className: 'xwt-opt-txt' }, h('b', null, o.name || o.id, h('i', null, o.id)), h('small', null, o.desc))))),
                curTheme && curTheme.subsOption !== false ? h('div', null,
                  h('div', { className: 'xwt-opt-label' }, h('span', null, '字幕')),
                  h('div', { className: 'xwt-opts cols-2', role: 'radiogroup', 'aria-label': '字幕' },
                    h('button', { type: 'button', role: 'radio', 'aria-checked': subs, className: 'xwt-opt' + (subs ? ' is-on' : ''), disabled: busy, onClick: () => changeSubs(true) },
                      h('span', { className: 'xwt-opt-dot' }, subs ? h(Icon, { name: 'check', size: 11 }) : null),
                      h('span', { className: 'xwt-opt-txt' }, h('b', null, '带字幕'), h('small', null, '逐字卡拉 OK 高亮'))),
                    h('button', { type: 'button', role: 'radio', 'aria-checked': !subs, className: 'xwt-opt' + (!subs ? ' is-on' : ''), disabled: busy, onClick: () => changeSubs(false) },
                      h('span', { className: 'xwt-opt-dot' }, !subs ? h(Icon, { name: 'check', size: 11 }) : null),
                      h('span', { className: 'xwt-opt-txt' }, h('b', null, '无字幕'), h('small', null, '纯净画面，方便自己配字幕'))))) : null),
              /* 3 生成预览 */
              h('section', { className: 'xwt-sec is-last' },
                h('div', { className: 'xwt-sec-head' }, h('span', { className: 'xwt-num' }, '3'), h('div', null, h('h2', null, '生成预览'), h('p', null, previewHeadSub))),
                h('div', { className: 'xwt-pvcount' },
                  h('div', { className: 'xwt-opt-label' }, h('span', null, '预览张数'), h('em', null, previewCount === 'auto' ? '按曲长自动推荐' : '固定 ' + previewCount + ' 张')),
                  h('div', { className: 'xwt-pvoptions', role: 'radiogroup', 'aria-label': '预览张数' },
                    [['auto', '自动'], ['6', '6 张'], ['9', '9 张'], ['12', '12 张']].map(([val, label]) => h('button', {
                      key: val, type: 'button', role: 'radio', 'aria-checked': String(previewCount) === val,
                      className: 'xwt-pvoption' + (String(previewCount) === val ? ' is-on' : ''), disabled: busy || uploading,
                      onClick: () => changePreviewCount(val),
                    }, label))),
                  h('p', { className: 'xwt-pvcount-hint' }, previewCount === 'auto' ? '自动：短歌约 6 张 · 中等曲长约 9 张 · 长歌 / 整首 12 张。选固定张数可覆盖自动推荐。' : '将生成 ' + previewCount + ' 张歌词联动瞬间（实际以歌词句数与时长为上限）。')),
                h('button', { type: 'button', className: 'xwt-primary', disabled: !canPreview, onClick: makePreview },
                  busy && job && job.status !== 'rendering' && !stopping ? h('span', { className: 'xwt-spin' }) : h(Icon, { name: busy && job && job.status !== 'rendering' ? 'clock' : 'spark', size: 17 }),
                  busy && job && job.status !== 'rendering' ? (phase || '正在生成预览…') : previewBtnLabel),
                h('div', { className: 'xwt-cta-sub' },
                  blockReason ? h('span', { className: 'xwt-block-reason' }, blockReason)
                    : (curTheme ? curTheme.name + ' · ' + compLabel + ' · ' + (subs ? '带字幕' : '无字幕') : '成片 1080p / 30fps')),
                busy && job && job.status !== 'rendering' ? h('div', { className: 'xwt-inline-wait', role: 'status', 'aria-live': 'polite' }, h('span', { className: 'xwt-spin' }), h('span', null, phase || '正在生成预览…')) : null,
                h('p', { className: 'xwt-foot' }, '小舞台 · 歌词对齐、画面绘制与视频合成均在本机完成，不上传云端'))),
            /* ================= 右：预览与导出 ================= */
            h('div', { className: 'xwt-stage' },
              h('div', { className: 'xwt-stage-head' },
                h('div', { className: 'xwt-stage-title' }, h(Icon, { name: 'film', size: 17 }), h('b', null, previewStageTitle), h('span', { className: 'xwt-status' + (pv.length && !dirty && job && job.status === 'done' ? ' is-done' : '') , role: 'status', 'aria-live': 'polite' }, statusText)),
                pi ? h('div', { className: 'xwt-meta' }, jobMetaChips.map((m) => h('span', { key: m.key, className: 'xwt-chip' + (m.warn ? ' is-warn' : '') }, h(Icon, { name: m.icon, size: 12 }), m.text))) : null),
              pv.length ? null : h('div', { className: 'xwt-placeholder' },
                curTheme ? h('img', { src: curTheme.thumbUrl, alt: '', loading: 'lazy' }) : null,
                h('div', { className: 'xwt-placeholder-ov' }),
                h('div', { className: 'xwt-placeholder-top' }, h('span', { className: 'xwt-chip is-dark' }, h(Icon, { name: 'layers', size: 12 }), curTheme ? curTheme.name : '画面示意')),
                h('div', { className: 'xwt-placeholder-txt' },
                  h('h3', null, previewPlaceholderTitle),
                  h('p', null, BlockPlaceholderText(isCustomSong, showCustomAssets, previewBtnLabel)))),
              isLowAlign && pv.length && !dirty ? h('div', { className: 'xwt-warn' }, h(Icon, { name: 'alert', size: 15 }), h('span', null, (pi.alignment && pi.alignment.detail) || '当前是自动估算的歌词时间轴，建议先核对预览字幕；粘贴带时间戳的 LRC 可精确卡点。')) : null,
              pv.length ? h('div', { className: 'xwt-pv', 'aria-label': previewStageTitle },
                pv.map((p, i) => {
                  const actKey = p.action || (pureMusic ? 'music' : '')
                  const act = ACTIONS[actKey] || { label: actKey || '画面', tone: 'sing' }
                  return h('figure', { key: p.file || i, className: 'xwt-pv-card' },
                    h('div', { className: 'xwt-pv-pic' }, h('img', { src: API + '/jobs/' + job.id + '/preview/' + p.file + '?v=' + i + '-' + (job.id || ''), alt: p.text || '预览画面', loading: 'lazy' }), h('span', { className: 'xwt-pv-time' }, fmtT(p.t))),
                h('figcaption', { className: 'xwt-pv-foot' }, h('span', { className: 'xwt-act tone-' + act.tone }, act.label), h('span', { className: 'xwt-pv-text' }, p.text || (pureMusic ? (p.sceneTitle ? ('场景 ' + String(p.scene || 0).padStart(2, '0') + ' · ' + p.sceneTitle) : '纯音乐 · 节拍驱动画面') : ''))))
                })) : null,
              /* ---------- 导出区 ---------- */
              (job && job.status === 'rendering') ? h('div', { className: 'xwt-export is-rendering' },
                h('div', { className: 'xwt-exp-head' }, h('div', { className: 'xwt-exp-main' }, h('b', null, '正在导出 1080p 成片'), h('small', null, '正在为 ' + (job.themeName || '主题') + ' 渲染画面并合成音轨…')), h('span', { className: 'xwt-pct' }, Math.round((job.progress || 0) * 100) + '%')),
                h('div', { className: 'xwt-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round((job.progress || 0) * 100) }, h('i', { style: { width: Math.max(2, Math.min(100, (job.progress || 0) * 100)) + '%' } })),
                h('div', { className: 'xwt-prog-sub' }, h('span', null, job.phase || '渲染中…'), h('span', null, '已用时 ' + fmtT(((nowTick || Date.now()) - (renderStart || nowTick || Date.now())) / 1000) + ' · 导出在后台进行')),
                h('div', { className: 'xwt-rendering-row' }, h('span', { className: 'xwt-rendering-tip' }, '可以缩小窗口，但请不要关闭或刷新 DSH；小星星约 1–2 分钟，L4 约 1–2 分钟，整首约 2 分钟。'),
                  h('button', { type: 'button', className: 'xwt-stop', disabled: stopping, onClick: cancelRender }, h(Icon, { name: 'stop', size: 13 }), stopping ? '正在停止…' : '停止导出')))
                : busy ? h('div', { className: 'xwt-export is-wait', role: 'status', 'aria-live': 'polite' }, h('span', { className: 'xwt-spin' }), h('div', null, h('b', null, phase || '正在生成预览…'), h('small', null, '本机正在准备主题编排并绘制预览画面，请稍候')))
                : (pv.length && dirty) ? h('div', { className: 'xwt-export is-stale' }, h('div', { className: 'xwt-exp-main' }, h('b', null, '设置已修改，请重新生成预览'), h('small', null, job && job.status === 'done' ? '上一版成片已隐藏，重新生成并导出后可下载新成片。' : '上一版预览已过期，生成新预览后才能导出。')))
                : (job && job.status === 'done' && job.output) ? h('div', { className: 'xwt-export is-done' },
                  h('video', { className: 'xwt-video', controls: true, playsInline: true, preload: 'metadata', src: job.output.url }),
                  h('div', { className: 'xwt-done-row' }, h('div', null, h('b', null, '成片已就绪 · 可下载保存'), h('small', null, job.output.name + ' · ' + fmtSize(job.output.size) + ' · 1920×1080 / 30fps / H.264 + AAC'),
                    h('small', null, '成片包含音轨，可直接投屏播放；带字幕 / 无字幕可在左侧切换后重新生成预览并导出。')),
                    h('a', { className: 'xwt-download', href: job.output.downloadUrl, download: job.output.name }, h(Icon, { name: 'download', size: 16 }), '下载视频')))
                : (job && job.status === 'cancelled') ? h('div', { className: 'xwt-export is-stopped' }, h('div', { className: 'xwt-exp-main' }, h('b', null, '已停止导出'), h('small', null, '这次导出没有生成成片。你可以直接重新开始，或调整设置后重新生成预览。')),
                  h('button', { type: 'button', className: 'xwt-restart', disabled: busy, onClick: startRender }, h(Icon, { name: 'refresh', size: 14 }), '重新开始导出'))
                : (job && job.status === 'error') ? h('div', { className: 'xwt-export is-error' }, h('div', { className: 'xwt-exp-main' }, h('b', null, '导出没有完成'), h('small', null, job.error || '请检查引擎状态后重试。')),
                  h('button', { type: 'button', className: 'xwt-restart', disabled: busy, onClick: startRender }, h(Icon, { name: 'refresh', size: 14 }), '再试一次'))
                : (pv.length && !busy) ? h('div', { className: 'xwt-export is-ready' },
                  h('div', { className: 'xwt-exp-main' }, h('b', null, '满意这版预览？导出完整成片'), h('small', null, (curTheme ? curTheme.name : '') + ' · ' + compLabel + ' · ' + (job.subs ? '带字幕（逐字高亮）' : '无字幕') + ' · 1080p / 30fps / MP4'),
                    isLowAlign ? h('small', { className: 'is-warn-text' }, '提示：当前是自动估算时间轴，导出前建议先核对预览中的字幕时间。') : null),
                  h('button', { type: 'button', className: 'xwt-export-btn', disabled: busy || dirty, onClick: startRender }, h(Icon, { name: 'download', size: 16 }), '开始导出成片'))
                : null,
              /* ---------- 最近作品 ---------- */
              h('div', { className: 'xwt-history' },
                h('div', { className: 'xwt-history-head' },
                  h('div', { className: 'xwt-history-title' }, h(Icon, { name: 'clock', size: 14 }), h('b', null, '最近作品'), h('span', null, history.length ? history.length + ' 个' : '')),
                  h('button', { type: 'button', className: 'xwt-history-refresh', disabled: historyLoading, onClick: loadHistory }, h(Icon, { name: 'refresh', size: 12, className: historyLoading ? 'xwt-spin' : '' }), historyLoading ? '刷新中' : '刷新')),
                history.length ? h('div', { className: 'xwt-history-list' },
                  history.slice(0, 8).map((it) => h('div', { key: it.id, className: 'xwt-hrow' },
                    h('span', { className: 'xwt-hdot is-' + (it.status || 'prepared') }, h(Icon, { name: it.status === 'done' ? 'check' : (it.status === 'error' ? 'alert' : (it.status === 'rendering' ? 'film' : 'clock')), size: 12 })),
                    h('div', { className: 'xwt-hmain' }, h('b', null, it.title || '未命名作品'), h('small', null, (it.themeName || it.theme || '小舞台') + ' · ' + (STATUS_TEXT[it.status] || it.status || '') + (it.createdAt ? ' · ' + fmtDate(it.createdAt) : ''))),
                    (it.status === 'done' && it.output) ? h('a', { className: 'xwt-hdl', href: it.output.downloadUrl, download: it.output.name }, h(Icon, { name: 'download', size: 12 }), '下载') : h('span', { className: 'xwt-hmeta' }, it.complexity || ''))))
                : h('div', { className: 'xwt-history-empty' }, '导出的成片会留在这里，刷新页面后仍可回来下载。')))),
                h('p', { className: 'xwt-foot xwt-foot-bottom' }, '小舞台 · 角色与画面主题随歌曲变化 · 所有处理均在本机完成，不上传云端')))
    }

    function BlockPlaceholderText(isCustomSong, showCustomAssets, previewLabel) {
      if (isCustomSong) return showCustomAssets ? '左侧上传伴奏，歌词可不填；还可上传专属背景与透明角色，让孩子的歌声有自己的舞台。' : '左侧上传伴奏，歌词可不填；点击「生成预览」查看画面联动效果。'
      return '左侧选好歌曲与画面主题，点击「' + (previewLabel || '生成预览') + '」。满意后再导出 1080p 成片。'
    }

    /* ---------- 样式 ---------- */
    const CSS = `
.xwt-root {
  --xwt-bg: var(--dsw-alias-bg-base, #fbfafc);
  --xwt-card: var(--dsw-alias-bg-layer-1, #ffffff);
  --xwt-card2: var(--dsw-alias-bg-layer-2, #f7f6fa);
  --xwt-ink: var(--dsw-alias-label-primary, #1f1b2e);
  --xwt-sub: var(--dsw-alias-label-secondary, #6d687e);
  --xwt-line: var(--dsw-alias-border-l1, #ebe8f2);
  --xwt-line2: var(--dsw-alias-border-l2, #e0dce9);
  --xwt-brand: #b8511f;
  --xwt-brand2: #a52c58;
  --xwt-brand-soft: rgba(200, 83, 45, .10);
  --xwt-ok: #1c7a45;
  --xwt-warn: #a8570d;
  --xwt-err: #b3261e;
  --xwt-shadow: 0 18px 44px rgba(58, 25, 48, .08);
  height: 100%; overflow: auto; color: var(--xwt-ink);
  background:
    radial-gradient(900px 420px at 8% -5%, rgba(255, 181, 112, .24), transparent 62%),
    radial-gradient(760px 380px at 96% 0%, rgba(244, 135, 170, .18), transparent 60%),
    var(--xwt-bg);
  font-family: var(--dsw-font-family, "Microsoft YaHei UI", "PingFang SC", system-ui, -apple-system, sans-serif);
  font-size: 13px; line-height: 1.5; -webkit-font-smoothing: antialiased;
}
.xwt-root *, .xwt-root *::before, .xwt-root *::after { box-sizing: border-box; }
.xwt-root h1, .xwt-root h2, .xwt-root h3, .xwt-root p, .xwt-root figure { margin: 0; }
.xwt-root button, .xwt-root input, .xwt-root textarea { font: inherit; color: inherit; }
.xwt-root button { cursor: pointer; }
.xwt-root button:disabled { cursor: not-allowed; }
.xwt-file { position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none; }
.xwt-wrap { max-width: 1480px; margin: 0 auto; padding: 22px 26px 30px; }
.xwt-svg { display: block; flex: none; }
.xwt-spin { animation: xwt-spin 1s linear infinite; display: inline-block; }
@keyframes xwt-spin { to { transform: rotate(360deg); } }
@keyframes xwt-pulse { 0%,100% { opacity: .55; } 50% { opacity: 1; } }

/* 顶部 */
.xwt-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
.xwt-brand { display: flex; align-items: center; gap: 13px; min-width: 0; }
.xwt-logo { width: 54px; height: 54px; border-radius: 16px; flex: none; display: grid; place-items: center;
  background: linear-gradient(140deg, #d66a2f 0%, #c14356 62%, #9e2e64 100%);
  box-shadow: 0 10px 24px rgba(178, 62, 72, .30), inset 0 1px 0 rgba(255,255,255,.35); }
.xwt-title-row { display: flex; align-items: center; gap: 8px; }
.xwt-title-row h1 { font-size: 26px; line-height: 1.2; font-weight: 800; letter-spacing: .5px; }
.xwt-ver { font-size: 11px; font-weight: 800; letter-spacing: .4px; color: #fff; padding: 2px 8px; border-radius: 99px;
  background: linear-gradient(135deg, #b8511f, #a52c58); }
.xwt-tagline { font-size: 12px; color: var(--xwt-sub); margin-top: 3px; }
.xwt-engine { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 650; padding: 6px 11px; border-radius: 99px;
  border: 1px solid var(--xwt-line2); background: var(--xwt-card); color: var(--xwt-sub); white-space: nowrap; }
.xwt-engine i { width: 7px; height: 7px; border-radius: 50%; background: var(--xwt-sub); }
.xwt-engine.is-ok { color: var(--xwt-ok); border-color: rgba(28, 122, 69, .25); background: rgba(28, 122, 69, .07); }
.xwt-engine.is-ok i { background: #22a05c; box-shadow: 0 0 0 3px rgba(34,160,92,.16); }
.xwt-engine.is-bad { color: var(--xwt-err); border-color: rgba(179, 38, 30, .25); background: rgba(179, 38, 30, .06); }
.xwt-engine.is-bad i { background: var(--xwt-err); }

/* 四步流程条 */
.xwt-flow { display: flex; align-items: stretch; gap: 0; background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 16px;
  padding: 8px 10px; margin-bottom: 16px; box-shadow: 0 8px 24px rgba(58, 25, 48, .04); overflow-x: auto; }
.xwt-flow-item { display: flex; align-items: center; gap: 9px; padding: 6px 12px; flex: 1; min-width: 168px; position: relative; color: var(--xwt-sub); }
.xwt-flow-num { width: 24px; height: 24px; border-radius: 50%; flex: none; display: grid; place-items: center; font-size: 12px; font-weight: 800;
  background: var(--xwt-card2); border: 1px solid var(--xwt-line2); color: var(--xwt-sub); }
.xwt-flow-item b { display: block; font-size: 12.5px; font-weight: 750; color: var(--xwt-ink); }
.xwt-flow-item small { display: block; font-size: 10.5px; color: var(--xwt-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-flow-item.is-now { background: linear-gradient(135deg, rgba(255, 171, 92, .16), rgba(214, 78, 112, .11)); border-radius: 11px; }
.xwt-flow-item.is-now .xwt-flow-num { background: linear-gradient(135deg, #b8511f, #a52c58); color: #fff; border-color: transparent; box-shadow: 0 4px 10px rgba(178, 62, 72, .28); }
.xwt-flow-item.is-done .xwt-flow-num { background: var(--xwt-ok); color: #fff; border-color: transparent; }
.xwt-flow-arrow { color: var(--xwt-line2); margin-left: auto; }

/* 提示条 */
.xwt-banner { display: flex; align-items: flex-start; gap: 8px; padding: 9px 12px; border-radius: 12px; margin-bottom: 12px; font-size: 12px; }
.xwt-banner.is-error { background: rgba(179, 38, 30, .07); color: var(--xwt-err); border: 1px solid rgba(179, 38, 30, .22); }
.xwt-banner span { flex: 1; }
.xwt-banner-x { border: 0; background: transparent; opacity: .7; padding: 1px; }
.xwt-banner-x:hover { opacity: 1; }

/* 主栅格 */
.xwt-grid { display: grid; grid-template-columns: minmax(0, 46fr) minmax(0, 54fr); gap: 18px; align-items: start; }
.xwt-form, .xwt-stage { background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 20px; box-shadow: var(--xwt-shadow); }
.xwt-form { padding: 6px 22px 2px; }
.xwt-stage { padding: 18px 18px 16px; min-width: 0; }
.xwt-sec { padding: 17px 0 18px; border-bottom: 1px dashed var(--xwt-line); }
.xwt-sec.is-last { border-bottom: 0; padding-bottom: 16px; }
.xwt-sec-head { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
.xwt-num { width: 26px; height: 26px; border-radius: 9px; flex: none; display: grid; place-items: center; font-size: 13px; font-weight: 800;
  color: var(--xwt-brand); background: var(--xwt-brand-soft); margin-top: 1px; }
.xwt-sec-head h2 { font-size: 16px; font-weight: 800; line-height: 1.35; letter-spacing: .2px; }
.xwt-sec-head p { font-size: 11.5px; color: var(--xwt-sub); margin-top: 1px; }

/* 歌曲选择 */
.xwt-songs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.xwt-song { display: flex; align-items: center; gap: 8px; text-align: left; padding: 9px 10px; border-radius: 12px;
  background: var(--xwt-card2); border: 1.5px solid transparent; transition: border-color .18s ease, background .18s ease, transform .18s ease; }
.xwt-song:hover:not(:disabled) { border-color: var(--xwt-line2); }
.xwt-song.is-on { background: linear-gradient(135deg, rgba(255, 181, 102, .18), rgba(231, 94, 124, .12)); border-color: rgba(184, 81, 31, .55); }
.xwt-song.is-off { opacity: .5; }
.xwt-song-ic { width: 28px; height: 28px; border-radius: 9px; background: var(--xwt-card); border: 1px solid var(--xwt-line); display: grid; place-items: center; flex: none; color: var(--xwt-brand); }
.xwt-song.is-on .xwt-song-ic { background: linear-gradient(135deg, #b8511f, #a52c58); color: #fff; border-color: transparent; }
.xwt-song-txt { min-width: 0; }
.xwt-song-txt b { display: block; font-size: 12.5px; font-weight: 750; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-song-txt small { display: block; font-size: 10px; color: var(--xwt-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-song-desc { font-size: 11px; color: var(--xwt-sub); margin: 8px 1px 10px; }

/* 主题候选 */
.xwt-themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.xwt-theme { padding: 0; text-align: left; background: var(--xwt-card2); border: 1.5px solid transparent; border-radius: 15px; overflow: hidden;
  transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease; }
.xwt-theme:hover:not(:disabled) { transform: translateY(-1px); border-color: var(--xwt-line2); }
.xwt-theme.is-on { border-color: rgba(184, 81, 31, .7); box-shadow: 0 8px 20px rgba(165, 44, 86, .14); background: var(--xwt-card); }
.xwt-theme.is-off { opacity: .5; }
.xwt-theme-pic { position: relative; aspect-ratio: 16 / 9; background: #1c1730; overflow: hidden; }
.xwt-theme-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.xwt-theme-badge { position: absolute; top: 7px; left: 7px; font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 99px;
  background: rgba(24, 16, 38, .72); color: #fff; backdrop-filter: blur(4px); }
.xwt-theme-len { position: absolute; bottom: 6px; right: 7px; font-size: 9.5px; font-weight: 650; padding: 1px 6px; border-radius: 99px;
  background: rgba(24, 16, 38, .66); color: #fff; backdrop-filter: blur(4px); }
.xwt-theme-check { position: absolute; top: 6px; right: 6px; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center;
  background: linear-gradient(135deg, #b8511f, #a52c58); color: #fff; box-shadow: 0 3px 8px rgba(0,0,0,.28); }
.xwt-theme-body { padding: 9px 10px 10px; }
.xwt-theme-name { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.xwt-theme-name b { font-size: 12.5px; font-weight: 780; line-height: 1.35; }
.xwt-theme-name span { flex: none; font-size: 9.5px; font-weight: 700; color: var(--xwt-brand); background: var(--xwt-brand-soft); padding: 1px 5px; border-radius: 6px; }
.xwt-theme-desc { font-size: 10.5px; color: var(--xwt-sub); line-height: 1.55; margin-top: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

.xwt-note { display: flex; align-items: flex-start; gap: 7px; margin-top: 10px; padding: 8px 10px; border-radius: 11px; font-size: 11px; line-height: 1.55;
  color: var(--xwt-sub); background: var(--xwt-card2); border: 1px solid var(--xwt-line); }
.xwt-note .xwt-svg { color: var(--xwt-brand); margin-top: 2px; }

/* 自定义素材 */
.xwt-assets { margin-top: 11px; padding: 11px; border-radius: 14px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); }
.xwt-assets-title { display: flex; align-items: center; gap: 6px; margin-bottom: 9px; color: var(--xwt-brand); }
.xwt-assets-title span { font-size: 12px; font-weight: 750; color: var(--xwt-ink); }
.xwt-assets-title small { font-size: 10px; color: var(--xwt-sub); margin-left: auto; }
.xwt-uploads { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.xwt-utile { display: flex; align-items: center; gap: 8px; padding: 8px; border-radius: 11px; background: var(--xwt-card); border: 1px solid var(--xwt-line); min-width: 0; flex-wrap: wrap; }
.xwt-upic { width: 50px; height: 50px; flex: none; border-radius: 9px; overflow: hidden; border: 1px solid var(--xwt-line2); display: grid; place-items: center; background: #f1edf6; color: var(--xwt-sub); }
.xwt-upic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.xwt-upic.is-role { background-image: linear-gradient(45deg, #ece8f3 25%, transparent 25%), linear-gradient(-45deg, #ece8f3 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ece8f3 75%), linear-gradient(-45deg, transparent 75%, #ece8f3 75%); background-size: 10px 10px; background-position: 0 0, 0 5px, 5px -5px, -5px 0; background-color: #faf8fc; }
.xwt-upic.is-role img { object-fit: contain; padding: 3px; }
.xwt-uinfo { flex: 1; min-width: 80px; }
.xwt-uinfo b { display: block; font-size: 11.5px; font-weight: 750; }
.xwt-uinfo small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 9.5px; color: var(--xwt-sub); line-height: 1.4; margin-top: 2px; word-break: break-all; }
.xwt-uact { display: flex; gap: 4px; margin-left: auto; }
.xwt-mini { border: 1px solid var(--xwt-line2); background: var(--xwt-card2); border-radius: 8px; padding: 3px 7px; font-size: 10px; font-weight: 650; white-space: nowrap; }
.xwt-mini:hover:not(:disabled) { border-color: rgba(184, 81, 31, .55); color: var(--xwt-brand); }
.xwt-mini-x { width: 22px; height: 22px; border-radius: 7px; border: 1px solid var(--xwt-line2); background: transparent; display: grid; place-items: center; color: var(--xwt-sub); }
.xwt-mini-x:hover { color: var(--xwt-err); border-color: rgba(179, 38, 30, .35); }

/* 第一步歌曲上传 & AI 推荐 */
.xwt-assets.xwt-song-upload { border-color: rgba(184, 81, 31, .28); }
.xwt-song-upload .xwt-audio-grid { margin-top: 2px; }
.xwt-ai { margin-top: 11px; padding: 11px; border-radius: 13px; background: linear-gradient(135deg, rgba(184, 81, 31, .075), rgba(255, 255, 255, .35)); border: 1px dashed var(--xwt-line2); }
.xwt-ai-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; color: var(--xwt-brand); }
.xwt-ai-head b { font-size: 12px; font-weight: 750; color: var(--xwt-ink); }
.xwt-ai-head small { margin-left: auto; font-size: 9.5px; color: var(--xwt-sub); }
.xwt-ai-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.xwt-ai-idea { flex: 1 1 170px; min-width: 0; border: 1.5px solid var(--xwt-line); background: var(--xwt-card); border-radius: 9px; padding: 7px 9px; font-size: 11.5px; outline: none; color: var(--xwt-ink); }
.xwt-ai-idea:focus { border-color: rgba(184, 81, 31, .65); }
.xwt-ai-idea:disabled { opacity: .7; }
.xwt-ai-btn { display: inline-flex; align-items: center; gap: 4px; padding: 6px 9px; background: var(--xwt-card); }
.xwt-ai-btn:disabled { opacity: .55; cursor: not-allowed; }
.xwt-ai-btn .xwt-spin { width: 12px; height: 12px; border: 2px solid rgba(184, 81, 31, .22); border-top-color: var(--xwt-brand); border-radius: 50%; }
.xwt-ai-hint { font-size: 10px; color: var(--xwt-sub); margin: 6px 0 0; line-height: 1.55; }
.xwt-ai-err { display: flex; align-items: flex-start; gap: 5px; margin-top: 7px; padding: 6px 8px; border-radius: 8px; background: rgba(179, 38, 30, .08); color: var(--xwt-err); font-size: 10.5px; line-height: 1.5; }
.xwt-ai-gal { margin-top: 9px; }
.xwt-ai-galhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 5px; }
.xwt-ai-galhead b { font-size: 11px; font-weight: 750; color: var(--xwt-ink); }
.xwt-ai-galhead small { font-size: 9.5px; color: var(--xwt-sub); }
.xwt-ai-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.xwt-ai-card { position: relative; display: block; text-align: left; padding: 0; border: 1.5px solid var(--xwt-line); border-radius: 10px; overflow: hidden; background: var(--xwt-card); cursor: pointer; transition: border-color .15s ease, transform .15s ease, box-shadow .15s ease; }
.xwt-ai-card:hover:not(:disabled) { border-color: rgba(184, 81, 31, .55); transform: translateY(-1px); }
.xwt-ai-card.is-on { border-color: var(--xwt-brand); box-shadow: 0 0 0 2px rgba(184, 81, 31, .14); }
.xwt-ai-card:disabled { cursor: default; opacity: .75; }
.xwt-ai-pic { position: relative; width: 100%; aspect-ratio: 16 / 9; background: #f1edf6; overflow: hidden; }
.xwt-ai-card:disabled .xwt-ai-pic img { pointer-events: none; }
.xwt-ai-pic.is-role { aspect-ratio: 1 / 1; background-image: linear-gradient(45deg, #ece8f3 25%, transparent 25%), linear-gradient(-45deg, #ece8f3 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ece8f3 75%), linear-gradient(-45deg, transparent 75%, #ece8f3 75%); background-size: 12px 12px; background-position: 0 0, 0 6px, 6px -6px, -6px 0; background-color: #faf8fc; }
.xwt-ai-pic img { display: block; width: 100%; height: 100%; object-fit: cover; }
.xwt-ai-pic.is-role img { object-fit: contain; padding: 4px; }
.xwt-ai-on { position: absolute; top: 4px; right: 4px; display: inline-flex; align-items: center; gap: 2px; padding: 2px 5px; border-radius: 999px; background: var(--xwt-brand); color: #fff; font-size: 9px; font-weight: 700; box-shadow: 0 2px 5px rgba(0, 0, 0, .18); }
.xwt-ai-meta { padding: 5px 7px 6px; }
.xwt-ai-meta b { display: block; font-size: 10.5px; font-weight: 750; color: var(--xwt-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-ai-meta small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 1px; font-size: 9px; color: var(--xwt-sub); line-height: 1.4; min-height: 2.7em; }

/* 表单 */
.xwt-field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.xwt-field { display: block; }
.xwt-field > span { display: flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 750; margin-bottom: 5px; }
.xwt-field em { font-style: normal; font-weight: 500; font-size: 10px; color: var(--xwt-sub); }
.xwt-field em.xwt-fixed { color: var(--xwt-warn); background: rgba(168, 87, 13, .10); padding: 0 5px; border-radius: 5px; }
.xwt-field em.xwt-req { color: var(--xwt-err); }
.xwt-field input, .xwt-field textarea { width: 100%; border: 1.5px solid var(--xwt-line); background: var(--xwt-card2); border-radius: 10px; padding: 8px 10px; font-size: 12.5px; outline: none; transition: border-color .15s ease, background .15s ease; }
.xwt-field input:focus, .xwt-field textarea:focus { border-color: rgba(184, 81, 31, .65); background: var(--xwt-card); }
.xwt-field input:disabled { opacity: .75; background: var(--xwt-card2); color: var(--xwt-sub); }
.xwt-field textarea { resize: vertical; min-height: 90px; line-height: 1.6; }
.xwt-plate { display: flex; align-items: center; gap: 6px; margin-top: 9px; padding: 6px 9px; border-radius: 9px; background: var(--xwt-card2); border: 1px dashed var(--xwt-line2); font-size: 10.5px; color: var(--xwt-sub); }
.xwt-plate span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-plate .xwt-svg { color: var(--xwt-brand); }
.xwt-audio-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
.xwt-audio-card { padding: 10px; border-radius: 13px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); min-width: 0; }
.xwt-audio-card.is-soft { background: transparent; border-style: dashed; }
.xwt-audio-head { display: flex; align-items: center; gap: 6px; font-size: 12px; margin-bottom: 3px; }
.xwt-audio-head .xwt-svg { color: var(--xwt-brand); }
.xwt-audio-head em { font-style: normal; color: var(--xwt-sub); font-weight: 500; font-size: 10px; }
.xwt-audio-card > small { display: block; font-size: 9.8px; color: var(--xwt-sub); line-height: 1.45; margin-bottom: 8px; }
.xwt-upbtn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 9px; border: 1px solid rgba(184, 81, 31, .45); background: var(--xwt-card); color: var(--xwt-brand); font-size: 11px; font-weight: 700; }
.xwt-upbtn:hover:not(:disabled) { background: var(--xwt-brand-soft); }
.xwt-upbtn.is-soft { border-color: var(--xwt-line2); color: var(--xwt-sub); }
.xwt-upbtn:disabled { opacity: .55; }
.xwt-file-chip { display: flex; align-items: center; gap: 6px; background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 9px; padding: 5px 7px; font-size: 10.5px; min-width: 0; }
.xwt-file-chip .xwt-svg { color: var(--xwt-brand); }
.xwt-file-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
.xwt-file-chip small { flex: none; color: var(--xwt-sub); font-size: 9.5px; }
.xwt-icon-btn { width: 20px; height: 20px; flex: none; border: 0; background: transparent; display: grid; place-items: center; color: var(--xwt-sub); border-radius: 6px; }
.xwt-icon-btn:hover { color: var(--xwt-err); background: rgba(179, 38, 30, .08); }
.xwt-lyrics { margin-top: 10px; }
.xwt-hint { font-size: 10.5px; color: var(--xwt-sub); margin: 5px 0 0; line-height: 1.55; }
.xwt-lyric-peek { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; padding: 8px 10px; border-radius: 11px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); }
.xwt-lyric-peek b { display: block; font-size: 11.5px; }
.xwt-lyric-peek small { display: block; font-size: 10px; color: var(--xwt-sub); }
.xwt-lyric-peek > span { flex: none; font-size: 10px; font-weight: 700; color: var(--xwt-brand); background: var(--xwt-brand-soft); padding: 3px 8px; border-radius: 99px; }

.xwt-opt-label { display: flex; align-items: baseline; justify-content: space-between; font-size: 11.5px; font-weight: 750; margin: 13px 0 6px; }
.xwt-opt-label em { font-style: normal; font-weight: 500; font-size: 10px; color: var(--xwt-sub); }
.xwt-opts { display: grid; gap: 8px; }
.xwt-opts.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.xwt-opts.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.xwt-opts.cols-1 { grid-template-columns: 1fr; }
.xwt-pvcount { margin: 12px 0 12px; }
.xwt-pvoptions { display: flex; flex-wrap: wrap; gap: 8px; margin: 7px 0 6px; }
.xwt-pvoption { min-width: 68px; padding: 7px 14px; border-radius: 999px; border: 1.5px solid var(--xwt-line2); background: var(--xwt-card); color: var(--xwt-ink); font-size: 12px; font-weight: 700; cursor: pointer; transition: border-color .15s ease, background .15s ease, color .15s ease; }
.xwt-pvoption:hover:not(:disabled) { border-color: var(--xwt-brand); }
.xwt-pvoption.is-on { border-color: var(--xwt-brand); background: var(--xwt-brand-soft); color: var(--xwt-brand); }
.xwt-pvoption:disabled { opacity: .55; cursor: not-allowed; }
.xwt-pvcount-hint { margin: 0; font-size: 10.5px; line-height: 1.55; color: var(--xwt-sub); }
.xwt-opt { display: flex; align-items: flex-start; gap: 7px; text-align: left; padding: 9px 10px; border-radius: 12px; background: var(--xwt-card2); border: 1.5px solid transparent; transition: border-color .16s ease, background .16s ease; }
.xwt-opt:hover:not(:disabled) { border-color: var(--xwt-line2); }
.xwt-opt.is-on { background: linear-gradient(135deg, rgba(255, 181, 102, .16), rgba(231, 94, 124, .10)); border-color: rgba(184, 81, 31, .6); }
.xwt-opt-dot { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid var(--xwt-line2); flex: none; margin-top: 1px; display: grid; place-items: center; background: var(--xwt-card); color: #fff; }
.xwt-opt.is-on .xwt-opt-dot { background: linear-gradient(135deg, #b8511f, #a52c58); border-color: transparent; }
.xwt-opt-txt { min-width: 0; }
.xwt-opt-txt b { display: block; font-size: 11.5px; font-weight: 750; line-height: 1.35; }
.xwt-opt-txt b i { font-style: normal; font-weight: 600; font-size: 9.5px; color: var(--xwt-sub); margin-left: 4px; }
.xwt-opt-txt small { display: block; font-size: 9.7px; color: var(--xwt-sub); line-height: 1.45; margin-top: 2px; }

.xwt-primary { width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 10px 16px; border: 0; border-radius: 13px;
  color: #fff; font-size: 13.5px; font-weight: 750; letter-spacing: .2px;
  background: linear-gradient(135deg, #bd5721 0%, #ab3850 55%, #9c2c5e 100%);
  box-shadow: 0 10px 22px rgba(165, 44, 86, .24), inset 0 1px 0 rgba(255,255,255,.22); transition: filter .16s ease, transform .16s ease; }
.xwt-primary:hover:not(:disabled) { filter: brightness(1.06); transform: translateY(-1px); }
.xwt-primary:disabled { opacity: .48; box-shadow: none; }
.xwt-cta-sub { margin-top: 8px; font-size: 11px; color: var(--xwt-sub); text-align: center; min-height: 16px; }
.xwt-block-reason { color: var(--xwt-warn); font-weight: 600; }
.xwt-inline-wait { display: flex; align-items: center; justify-content: center; gap: 7px; margin-top: 8px; font-size: 11px; color: var(--xwt-brand); font-weight: 650; }
.xwt-inline-wait .xwt-spin { width: 12px; height: 12px; border: 2px solid rgba(184,81,31,.22); border-top-color: var(--xwt-brand); border-radius: 50%; }
.xwt-foot { margin: 13px 0 0; text-align: center; font-size: 10.5px; color: var(--xwt-sub); opacity: .86; }

/* 右栏头 */
.xwt-stage-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.xwt-stage-title { display: flex; align-items: center; gap: 7px; min-width: 0; }
.xwt-stage-title > .xwt-svg { color: var(--xwt-brand); }
.xwt-stage-title b { font-size: 15px; font-weight: 800; white-space: nowrap; }
.xwt-status { font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: var(--xwt-card2); color: var(--xwt-sub); border: 1px solid var(--xwt-line); white-space: nowrap; }
.xwt-status.is-done { color: var(--xwt-ok); background: rgba(28, 122, 69, .09); border-color: rgba(28, 122, 69, .22); }
.xwt-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.xwt-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; font-weight: 600; color: var(--xwt-sub); background: var(--xwt-card2); border: 1px solid var(--xwt-line); padding: 3px 8px; border-radius: 99px; white-space: nowrap; }
.xwt-chip.is-warn { color: var(--xwt-warn); background: rgba(168, 87, 13, .08); border-color: rgba(168, 87, 13, .2); }
.xwt-chip.is-dark { color: #fff; background: rgba(22, 15, 35, .62); border-color: rgba(255,255,255,.18); backdrop-filter: blur(6px); }

/* 占位主视觉 */
.xwt-placeholder { position: relative; aspect-ratio: 16 / 9; border-radius: 16px; overflow: hidden; background: #241a3a; margin-bottom: 12px; }
.xwt-placeholder img { width: 100%; height: 100%; object-fit: cover; display: block; }
.xwt-placeholder-ov { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12, 8, 24, .05) 20%, rgba(12, 8, 24, .36) 55%, rgba(12, 8, 24, .82) 100%); }
.xwt-placeholder-top { position: absolute; top: 12px; left: 12px; }
.xwt-placeholder-txt { position: absolute; left: 18px; right: 18px; bottom: 16px; color: #fff; }
.xwt-placeholder-txt h3 { font-size: 19px; font-weight: 800; line-height: 1.35; text-shadow: 0 2px 12px rgba(0,0,0,.35); }
.xwt-placeholder-txt p { font-size: 11.5px; line-height: 1.6; color: rgba(255,255,255,.88); margin-top: 5px; max-width: 560px; text-shadow: 0 1px 8px rgba(0,0,0,.35); }

/* 预警条 */
.xwt-warn { display: flex; align-items: flex-start; gap: 7px; padding: 8px 10px; border-radius: 11px; margin-bottom: 10px; font-size: 11px; line-height: 1.55;
  color: #8a4a10; background: rgba(234, 160, 64, .13); border: 1px solid rgba(168, 87, 13, .22); }
.xwt-warn .xwt-svg { margin-top: 2px; }

/* 预览网格 */
.xwt-pv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }
.xwt-pv-card { background: var(--xwt-card2); border: 1px solid var(--xwt-line); border-radius: 14px; overflow: hidden; min-width: 0; }
.xwt-pv-pic { position: relative; aspect-ratio: 16 / 9; background: #171324; overflow: hidden; }
.xwt-pv-pic img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .5s ease; }
.xwt-pv-card:hover .xwt-pv-pic img { transform: scale(1.035); }
.xwt-pv-time { position: absolute; left: 7px; bottom: 6px; font-size: 10px; font-weight: 700; font-variant-numeric: tabular-nums; color: #fff; background: rgba(16, 10, 28, .66); padding: 1px 6px; border-radius: 6px; backdrop-filter: blur(4px); }
.xwt-pv-foot { display: flex; align-items: flex-start; gap: 6px; padding: 7px 8px 8px; min-height: 40px; }
.xwt-pv-text { font-size: 11.5px; font-weight: 600; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-width: 0; }
.xwt-act { flex: none; font-size: 9.5px; font-weight: 750; padding: 1px 5px; border-radius: 5px; margin-top: 1px; white-space: nowrap; color: #7a3b12; background: rgba(255, 181, 102, .24); }
.xwt-act.tone-fly { color: #185a8a; background: rgba(89, 172, 230, .18); }
.xwt-act.tone-hug { color: #9a2a5d; background: rgba(240, 116, 166, .18); }
.xwt-act.tone-brave { color: #8a4a10; background: rgba(255, 181, 102, .28); }
.xwt-act.tone-soothe { color: #3f5a94; background: rgba(130, 164, 235, .2); }
.xwt-act.tone-smile { color: var(--xwt-ok); background: rgba(70, 180, 120, .16); }
.xwt-act.tone-sing { color: #6b3aa0; background: rgba(165, 125, 235, .18); }
.xwt-act.tone-twinkle { color: #8a6a00; background: rgba(255, 220, 100, .28); }
.xwt-act.tone-gather { color: #1f6a75; background: rgba(110, 210, 220, .22); }
.xwt-act.tone-shine { color: #9a5a00; background: rgba(255, 200, 90, .3); }
.xwt-act.tone-wink { color: #7a3a80; background: rgba(220, 150, 240, .22); }
.xwt-act.tone-music { color: #7a4d00; background: rgba(255, 200, 90, .24); }

/* 导出区 */
.xwt-export { border-radius: 15px; padding: 13px 14px; margin-bottom: 12px; border: 1px solid var(--xwt-line); }
.xwt-export.is-rendering { background: linear-gradient(135deg, rgba(255, 181, 102, .14), rgba(240, 116, 166, .10)); border-color: rgba(184, 81, 31, .25); }
.xwt-export.is-ready { background: linear-gradient(135deg, rgba(255, 181, 102, .16), rgba(240, 116, 166, .12)); border-color: rgba(184, 81, 31, .26); display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.xwt-export.is-done { background: linear-gradient(135deg, rgba(70, 180, 120, .08), rgba(255, 181, 102, .06)); border-color: rgba(28, 122, 69, .22); }
.xwt-export.is-stale { background: var(--xwt-card2); color: var(--xwt-sub); }
.xwt-export.is-stopped { background: var(--xwt-card2); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.xwt-export.is-error { background: rgba(179, 38, 30, .06); border-color: rgba(179, 38, 30, .22); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.xwt-export.is-wait { display: flex; align-items: center; gap: 12px; background: var(--xwt-card2); padding: 18px 16px; }
.xwt-export.is-wait .xwt-spin { width: 18px; height: 18px; border: 2.5px solid rgba(184,81,31,.2); border-top-color: var(--xwt-brand); border-radius: 50%; flex: none; }
.xwt-export.is-wait b { display: block; font-size: 12.5px; font-weight: 750; }
.xwt-export.is-wait small { display: block; font-size: 10.5px; color: var(--xwt-sub); margin-top: 2px; line-height: 1.5; }
.xwt-exp-main { min-width: 0; flex: 1; }
.xwt-exp-main b { display: block; font-size: 12.5px; font-weight: 780; }
.xwt-exp-main small { display: block; font-size: 10.5px; color: var(--xwt-sub); line-height: 1.5; margin-top: 2px; }
.xwt-exp-main small.is-warn-text { color: var(--xwt-warn); font-weight: 600; }
.xwt-exp-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.xwt-pct { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--xwt-brand); line-height: 1.2; }
.xwt-bar { height: 8px; border-radius: 99px; background: rgba(184, 81, 31, .12); overflow: hidden; border: 1px solid rgba(184, 81, 31, .12); }
.xwt-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #d67f3f, #c14c60, #a52c58); transition: width .35s ease; position: relative; overflow: hidden; min-width: 2px; }
.xwt-bar i::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,.42), transparent); animation: xwt-shine 1.6s linear infinite; }
@keyframes xwt-shine { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
.xwt-prog-sub { display: flex; justify-content: space-between; gap: 10px; font-size: 10.5px; color: var(--xwt-sub); margin-top: 7px; flex-wrap: wrap; }
.xwt-rendering-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; flex-wrap: wrap; }
.xwt-rendering-tip { font-size: 10.5px; color: var(--xwt-sub); line-height: 1.5; flex: 1; min-width: 160px; }
.xwt-stop { display: inline-flex; align-items: center; gap: 5px; padding: 6px 11px; border-radius: 9px; border: 1px solid rgba(179, 38, 30, .28); background: transparent; color: var(--xwt-err); font-size: 11px; font-weight: 700; white-space: nowrap; }
.xwt-stop:hover:not(:disabled) { background: rgba(179, 38, 30, .07); }
.xwt-stop:disabled { opacity: .55; }
.xwt-export-btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border: 0; border-radius: 11px; color: #fff; font-size: 12px; font-weight: 750; white-space: nowrap;
  background: linear-gradient(135deg, #bd5721, #a52c58); box-shadow: 0 8px 18px rgba(165, 44, 86, .22); flex: none; }
.xwt-export-btn:hover:not(:disabled) { filter: brightness(1.06); }
.xwt-export-btn:disabled { opacity: .5; box-shadow: none; }
.xwt-restart { display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border: 1px solid rgba(184, 81, 31, .3); border-radius: 10px; background: var(--xwt-card); color: var(--xwt-brand); font-size: 11.5px; font-weight: 700; white-space: nowrap; flex: none; }
.xwt-video { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 12px; background: #000; border: 1px solid var(--xwt-line2); margin-bottom: 10px; object-fit: contain; }
.xwt-done-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.xwt-download { display: inline-flex; align-items: center; gap: 6px; padding: 9px 15px; border-radius: 11px; color: #fff; font-size: 12.5px; font-weight: 750; text-decoration: none; white-space: nowrap; flex: none;
  background: linear-gradient(135deg, #bd5721, #a52c58); box-shadow: 0 8px 18px rgba(165, 44, 86, .22); }
.xwt-download:hover { filter: brightness(1.06); }

/* 最近作品 */
.xwt-history { border-top: 1px solid var(--xwt-line); padding-top: 12px; }
.xwt-history-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.xwt-history-title { display: flex; align-items: center; gap: 6px; color: var(--xwt-sub); }
.xwt-history-title b { font-size: 12px; font-weight: 750; color: var(--xwt-ink); }
.xwt-history-title span { font-size: 10.5px; }
.xwt-history-refresh { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--xwt-line); background: var(--xwt-card2); border-radius: 8px; padding: 3px 8px; font-size: 10.5px; color: var(--xwt-sub); }
.xwt-history-refresh:hover:not(:disabled) { border-color: var(--xwt-line2); color: var(--xwt-ink); }
.xwt-history-empty { font-size: 11px; color: var(--xwt-sub); padding: 8px 2px 2px; line-height: 1.6; }
.xwt-history-list { display: flex; flex-direction: column; gap: 6px; }
.xwt-hrow { display: flex; align-items: center; gap: 8px; padding: 6px 9px; border-radius: 10px; background: var(--xwt-card2); border: 1px solid transparent; }
.xwt-hrow:hover { border-color: var(--xwt-line); }
.xwt-hdot { width: 24px; height: 24px; border-radius: 8px; flex: none; display: grid; place-items: center; background: var(--xwt-card); border: 1px solid var(--xwt-line); color: var(--xwt-sub); }
.xwt-hdot.is-done { color: var(--xwt-ok); background: rgba(28, 122, 69, .09); border-color: rgba(28, 122, 69, .2); }
.xwt-hdot.is-rendering { color: var(--xwt-brand); background: var(--xwt-brand-soft); border-color: rgba(184, 81, 31, .22); }
.xwt-hdot.is-error { color: var(--xwt-err); background: rgba(179, 38, 30, .07); border-color: rgba(179, 38, 30, .2); }
.xwt-hmain { flex: 1; min-width: 0; }
.xwt-hmain b { display: block; font-size: 11.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-hmain small { display: block; font-size: 9.8px; color: var(--xwt-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
.xwt-hdl { display: inline-flex; align-items: center; gap: 3px; flex: none; font-size: 10.5px; font-weight: 700; color: var(--xwt-brand); text-decoration: none; padding: 4px 8px; border-radius: 8px; background: var(--xwt-card); border: 1px solid var(--xwt-line); }
.xwt-hdl:hover { border-color: rgba(184, 81, 31, .45); background: var(--xwt-brand-soft); }
.xwt-hmeta { flex: none; font-size: 10px; color: var(--xwt-sub); }
.xwt-foot-bottom { margin-top: 18px; }

/* 侧栏入口 */
.xwt-ic { display: inline-flex; align-items: center; justify-content: center; flex: none; line-height: 0; overflow: hidden; border-radius: 8px; background: linear-gradient(140deg, #d66a2f, #a52c58); box-shadow: 0 3px 8px rgba(165, 44, 86, .24); }
.xwt-ic > svg { display: block; margin: 0; flex: none; }

.xwt-root button:focus-visible, .xwt-root a:focus-visible, .xwt-root textarea:focus-visible, .xwt-root input:focus-visible { outline: 2px solid var(--xwt-brand); outline-offset: 2px; }
.xwt-root ::-webkit-scrollbar { width: 9px; height: 9px; }
.xwt-root ::-webkit-scrollbar-thumb { background: var(--xwt-line2); border-radius: 9px; border: 2px solid transparent; background-clip: padding-box; }
.xwt-root .xwt-svg.xwt-spin { animation: xwt-spin 1s linear infinite; }

@media (max-width: 880px) {
  .xwt-grid { grid-template-columns: 1fr; }
  .xwt-form { order: 1; }
  .xwt-stage { order: 2; }
  .xwt-flow-item { min-width: 140px; }
}
@media (max-width: 720px) {
  .xwt-wrap { padding: 14px 12px 22px; }
  .xwt-flow-item small { display: none; }
  .xwt-themes { grid-template-columns: 1fr; }
  .xwt-songs { grid-template-columns: 1fr; }
  .xwt-field-row, .xwt-audio-grid, .xwt-uploads { grid-template-columns: 1fr; }
  .xwt-opts.cols-3 { grid-template-columns: 1fr; }
  .xwt-pv { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .xwt-export.is-ready { flex-direction: column; align-items: stretch; }
}
@media (prefers-reduced-motion: reduce) {
  .xwt-root *, .xwt-root *::before, .xwt-root *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
`
    const styleEl = document.createElement('style')
    styleEl.setAttribute('data-xiaowutai-style', 'm22')
    styleEl.textContent = CSS
    if (typeof document !== 'undefined' && document.head) {
      document.querySelectorAll('style[data-xiaowutai-style]').forEach((el) => el.remove())
      document.head.appendChild(styleEl)
    }

    return {
      inject: ['slots', 'layout'],
      apply(ctx) {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'xiaowutai', order: 55, label: '小舞台',
        }, PanelIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: 'xiaowutai',
        }, Panel))
      },
    }
  },
})
