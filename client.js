/* 小舞台 · Client 工作台（无构建，React.createElement + 自注入 CSS） */
window.__ModuleLoader__.load({
  id: '@local/xiaowutai-stage',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef } = React
    const API = '/xiaowutai'

    /* ---------- 图标 ---------- */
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
      caption: [['rect', { x: 3, y: 5, width: 18, height: 14, rx: 3 }], ['path', { d: 'M7 14h4M13 14h4M7 10.5h2.5M12 10.5h5' }]],
      refresh: [['path', { d: 'M20 11a8 8 0 1 0-2.3 6.3' }], ['path', { d: 'M20 4v7h-7' }]],
      film: [['rect', { x: 3, y: 4, width: 18, height: 16, rx: 2.5 }], ['path', { d: 'M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4' }]],
      arrow: [['path', { d: 'M5 12h14M13 6l6 6-6 6' }]],
      camera: [['path', { d: 'M4 7h3l2-2h6l2 2h3v12H4z' }], ['circle', { cx: 12, cy: 13, r: 3.5 }]],
      mask: [['path', { d: 'M4 6c5-2 11-2 16 0v6c0 4-3.6 8-8 8s-8-4-8-8z' }], ['circle', { cx: 9, cy: 11, r: 1.2, fill: 'currentColor', stroke: 'none' }], ['circle', { cx: 15, cy: 11, r: 1.2, fill: 'currentColor', stroke: 'none' }]],
      chevron: [['path', { d: 'M6 9l6 6 6-6' }]],
      sliders: [['path', { d: 'M4 7h10M18 7h2M4 17h2M10 17h10' }], ['circle', { cx: 16, cy: 7, r: 2 }], ['circle', { cx: 8, cy: 17, r: 2 }]],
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

    /* 品牌标记：幕布 + 聚光灯 + 星光，与示例歌曲无关 */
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

    const COMPLEXITY = [
      { id: 'L1', name: '轻量', desc: '柔焦花瓣缓缓飘落，安静不抢戏' },
      { id: 'L2', name: '标准', desc: '花瓣、飞鸟、音符与节拍微光' },
      { id: 'L3', name: '丰富', desc: '暖阳与光环、星点迸发、花雨、音符' },
    ]
    const STEPS = [
      { n: 1, title: '选择歌曲与画面' },
      { n: 2, title: '设置细节' },
      { n: 3, title: '预览与导出' },
    ]
    const STATUS_TEXT = { done: '已完成', rendering: '导出中', prepared: '待导出', error: '失败', cancelled: '已停止', preparing: '准备中' }
    const BADGE_OPTIONS = [
      { id: 'simple', label: '仅标题署名', preview: '《' },
      { id: 'brand', label: '带小舞台标识', preview: '小舞台 · 《' },
      { id: 'none', label: '不显示铭牌', preview: '' },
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
      const [step, setStep] = useState(1)
      const [showExtras, setShowExtras] = useState(false)
      const [showHistory, setShowHistory] = useState(false)
      const [lyricsOpen, setLyricsOpen] = useState(false)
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
      const preset = boot && boot.preset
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
      const navLocked = busy || busyUpload

      let blockReason = ''
      if (!boot) blockReason = '正在读取引擎状态…'
      else if (!engineOk) blockReason = (boot.engine && boot.engine.error) || '渲染引擎未就绪'
      else if (!curTheme) blockReason = '主题未就绪'
      else if (!curTheme.available) blockReason = '这个主题的素材未就绪，请重新安装插件或换一个主题'
      else if (isCustomSong && !audioFile) blockReason = '请先上传伴奏或原唱音频'
      else if (selectedSong === 'cuckoo' && !(preset && preset.hasDemo)) blockReason = '示例伴奏缺失，请重新安装插件'
      const canPreview = !blockReason && !busy && !busyUpload
      const step1Ready = selectedSong !== 'custom' || !!audioFile

      const pv = (job && job.preview) || []
      const pi = job && job.planInfo
      const isLowAlign = !!(pi && pi.alignment && pi.alignment.confidence === 'low')
      const pureMusic = !!(pi && pi.alignment && pi.alignment.source === 'none')
      const statusText = (() => {
        if (job && job.status === 'rendering') return '正在导出'
        if (busy) return '生成中…'
        if (pv.length) return dirty ? '设置已修改' : (job.status === 'done' ? '导出完成' : (job.status === 'cancelled' ? '已停止' : (job.status === 'error' ? '生成失败' : '待导出')))
        if (job && job.status === 'error') return '生成失败'
        return ''
      })()
      const previewStageTitle = pureMusic ? '画面联动预览' : '歌词联动预览'
      const previewCountLabel = previewCount === 'auto' ? '自动张数' : (previewCount + ' 张')
      const previewBtnLabel = (pv.length ? '重新生成' : '生成') + '预览' + (previewCount === 'auto' ? '（自动张数）' : '（' + previewCount + ' 张）')
      const coverSrc = showCustomAssets && bgFile ? uploadUrl(bgFile) : (curTheme ? curTheme.thumbUrl : '')
      const chosenExtras = (bgFile ? 1 : 0) + (roleFile ? 1 : 0)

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
      function goStep(n) {
        if (navLocked) return
        if (n > 1 && !step1Ready) { setError('请先上传伴奏或原唱音频，再继续下一步'); return }
        setError(''); setStep(n); scrollTop()
      }
      function applyTheme(t, songId) {
        if (!t) return
        setSelectedTheme(t.id)
        if (t.defaultComplexity) setComplexity(t.defaultComplexity)
        if (t.fixedTitle) setTitle(t.defaultTitle || '')
        else if (songId === 'cuckoo') setTitle('布谷鸟')
        else if (songId === 'custom') setTitle((prev) => (!prev || prev === '布谷鸟' || prev === '小星星 · 星夜童话' || prev === '布谷鸟 · L4电影感' ? '我的歌曲' : prev))
      }
      function selectSong(id) {
        if (navLocked) return
        const s = songs.find((x) => x.id === id); if (!s) return
        const first = themes.find((t) => s.candidateIds && s.candidateIds.indexOf(t.id) >= 0)
        setSelectedSong(id)
        if (first) applyTheme(first, id)
        setDirty(true); setError('')
      }
      function selectTheme(t) {
        if (navLocked || !t || !t.available) return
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
          themeId: t ? t.id : 'spring_valley', complexity: effComplexity, subs: !!subs, badgeMode,
          previewCount: previewCount === 'auto' ? 0 : Number(previewCount),
        }
        if (t && t.renderer === 'm1') {
          if (isCustomSong) {
            payload.audioId = audioFile ? audioFile.id : ''
            payload.audioName = audioFile ? audioFile.name : ''
            payload.vocalId = vocalFile ? vocalFile.id : null
            payload.vocalName = vocalFile ? vocalFile.name : null
            payload.lyrics = lyrics
          } else { payload.audioId = 'demo:cuckoo'; payload.audioName = '布谷鸟（示例伴奏）' }
          if (t.id === 'custom_stage') {
            payload.bgId = bgFile ? bgFile.id : null; payload.bgName = bgFile ? bgFile.name : null
            payload.roleId = roleFile ? roleFile.id : null; payload.roleName = roleFile ? roleFile.name : null
          }
        }
        return payload
      }
      async function makePreview() {
        if (navLocked) return
        if (!canPreview) { setError(blockReason || '请先完成设置'); return }
        setBusy(true); setStopping(false); setRenderStart(null); setError(''); setPhase('正在准备作品…'); setNowTick(Date.now())
        try {
          const prep = await postJson('/api/prepare', buildPayload())
          setJob(prep.job)
          setPhase(prep.job.previewCount ? ('正在生成 ' + prep.job.previewCount + ' 张预览…') : '正在生成预览…')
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
        if (navLocked) return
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
          if (kind === 'audio') { setAudioFile(file); setShowExtras(true) }
          else if (kind === 'vocal') setVocalFile(file)
          else if (kind === 'bg') { setBgFile(file); setShowExtras(true) }
          else if (kind === 'role') { setRoleFile(file); setShowExtras(true) }
          setDirty(true)
        } catch (e) { setError(e.message || String(e)) } finally { setUploading(null) }
      }
      async function generateAiCandidates(kind) {
        if (navLocked || !aiAvailable) return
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
        if (navLocked) return
        const file = { id: c.fileId || c.id, name: c.fileName || ((c.title || c.name || 'AI 推荐') + '.png'), size: c.size || 0 }
        if (kind === 'bg') setBgFile(file)
        else setRoleFile(file)
        setDirty(true); setError('')
      }

      /* ---------- 顶部：步骤 ---------- */
      function renderSteps() {
        return h('div', { className: 'xwt-steps', role: 'list', 'aria-label': '制作步骤' },
          STEPS.map((s, i) => h(React.Fragment, { key: s.n },
            h('button', {
              type: 'button', role: 'listitem', 'aria-current': step === s.n ? 'step' : undefined,
              className: 'xwt-step' + (step === s.n ? ' is-now' : '') + (step > s.n ? ' is-done' : ''),
              disabled: navLocked || (s.n > 1 && !step1Ready), onClick: () => goStep(s.n),
            },
              h('span', { className: 'xwt-step-num' }, step > s.n ? h(Icon, { name: 'check', size: 12 }) : s.n),
              h('span', { className: 'xwt-step-txt' }, s.title)),
            i < STEPS.length - 1 ? h(Icon, { name: 'chevron', size: 14, className: 'xwt-step-sep' }) : null)))
      }

      /* ---------- 历史作品（按需展开） ---------- */
      function renderHistoryPanel() {
        if (!showHistory) return null
        return h('div', { className: 'xwt-history-panel' },
          h('div', { className: 'xwt-history-head' },
            h('div', null, h('b', null, '历史作品'), h('span', null, history.length ? '共 ' + history.length + ' 个' : '')),
            h('button', { type: 'button', className: 'xwt-link-btn', disabled: historyLoading, onClick: loadHistory },
              h(Icon, { name: 'refresh', size: 13, className: historyLoading ? 'xwt-spin' : '' }), historyLoading ? '刷新中…' : '刷新')),
          history.length ? h('div', { className: 'xwt-history-list' },
            history.slice(0, 8).map((it) => h('div', { key: it.id, className: 'xwt-hrow' },
              h('span', { className: 'xwt-hdot is-' + (it.status || 'prepared') }, h(Icon, { name: it.status === 'done' ? 'check' : (it.status === 'error' ? 'alert' : (it.status === 'rendering' ? 'film' : 'clock')), size: 12 })),
              h('div', { className: 'xwt-hmain' }, h('b', null, it.title || '未命名作品'), h('small', null, (it.themeName || it.theme || '小舞台') + ' · ' + (STATUS_TEXT[it.status] || it.status || '') + (it.createdAt ? ' · ' + fmtDate(it.createdAt) : ''))),
              (it.status === 'done' && it.output) ? h('a', { className: 'xwt-hdl', href: it.output.downloadUrl, download: it.output.name }, h(Icon, { name: 'download', size: 12 }), '下载') : h('span', { className: 'xwt-hmeta' }, it.complexity || ''))))
            : h('div', { className: 'xwt-history-empty' }, '导出的成片会出现在这里，之后也可以回来下载。'))
      }

      /* ---------- 第一步 ---------- */
      function renderAudioUpload() {
        return h('div', { className: 'xwt-upload-block' },
          h('div', { className: 'xwt-audio-grid' },
            h('div', { className: 'xwt-audio-card' },
              h('div', { className: 'xwt-audio-head' }, h(Icon, { name: 'music', size: 15 }), h('b', null, '伴奏或原唱音频'), h('em', null, '必需')),
              h('small', null, 'MP3 / WAV / M4A / FLAC · 3 秒–15 分钟 · ≤300MB'),
              audioFile
                ? h('div', { className: 'xwt-file-chip' }, h(Icon, { name: 'file', size: 13 }), h('span', { className: 'xwt-file-name', title: audioFile.name }, audioFile.name), h('small', null, fmtSize(audioFile.size)), h('button', { type: 'button', className: 'xwt-icon-btn', 'aria-label': '移除音频', onClick: () => { setAudioFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })))
                : h('button', { type: 'button', className: 'xwt-btn xwt-btn-soft', disabled: navLocked, onClick: () => pickAsset('audio') }, h(Icon, { name: 'upload', size: 14 }), uploading === 'audio' ? '上传中…' : '选择音频')),
            h('div', { className: 'xwt-audio-card is-soft' },
              h('div', { className: 'xwt-audio-head' }, h(Icon, { name: 'mic', size: 15 }), h('b', null, '参考原唱'), h('em', null, '可选')),
              h('small', null, '只用来估算歌词时间，不会混进成片'),
              vocalFile
                ? h('div', { className: 'xwt-file-chip' }, h(Icon, { name: 'file', size: 13 }), h('span', { className: 'xwt-file-name', title: vocalFile.name }, vocalFile.name), h('small', null, fmtSize(vocalFile.size)), h('button', { type: 'button', className: 'xwt-icon-btn', 'aria-label': '移除参考原唱', onClick: () => { setVocalFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })))
                : h('button', { type: 'button', className: 'xwt-btn xwt-btn-ghost', disabled: navLocked, onClick: () => pickAsset('vocal') }, h(Icon, { name: 'upload', size: 14 }), uploading === 'vocal' ? '上传中…' : '选择参考原唱'))),
          h('p', { className: 'xwt-hint' }, '上传伴奏后即可继续。歌词、署名与字幕都在下一步设置，歌词可以不填。'))
      }

      function renderExtras() {
        return h('div', { className: 'xwt-extras' },
          h('button', { type: 'button', className: 'xwt-disclosure', 'aria-expanded': showExtras, disabled: navLocked, onClick: () => setShowExtras((v) => !v) },
            h(Icon, { name: 'image', size: 15 }),
            h('span', { className: 'xwt-disclosure-txt' }, h('b', null, '画面加分项'), h('small', null, '可选 · 专属背景、专属角色，或让 AI 画几张')),
            chosenExtras ? h('em', { className: 'xwt-disclosure-count' }, '已添加 ' + chosenExtras + ' 项') : null,
            h(Icon, { name: 'chevron', size: 14, className: 'xwt-chev' + (showExtras ? ' is-open' : '') })),
          showExtras ? h('div', { className: 'xwt-extras-body' },
            h('div', { className: 'xwt-uploads' },
              h('div', { className: 'xwt-utile' },
                bgFile ? h('div', { className: 'xwt-upic' }, h('img', { src: uploadUrl(bgFile), alt: '自定义背景预览' })) : h('div', { className: 'xwt-upic is-empty' }, h(Icon, { name: 'image', size: 22 })),
                h('div', { className: 'xwt-uinfo' }, h('b', null, '专属背景'), h('small', null, bgFile ? bgFile.name : '推荐 16:9，PNG/JPG/WebP，≤30MB')),
                h('div', { className: 'xwt-uact' },
                  h('button', { type: 'button', className: 'xwt-btn xwt-btn-soft', disabled: navLocked, onClick: () => pickAsset('bg') }, uploading === 'bg' ? '上传中…' : (bgFile ? '更换' : '上传')),
                  bgFile ? h('button', { type: 'button', className: 'xwt-icon-btn', 'aria-label': '移除自定义背景', onClick: () => { setBgFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })) : null)),
              h('div', { className: 'xwt-utile' },
                roleFile ? h('div', { className: 'xwt-upic is-role' }, h('img', { src: uploadUrl(roleFile), alt: '自定义角色预览' })) : h('div', { className: 'xwt-upic is-empty is-role' }, h(Icon, { name: 'mask', size: 22 })),
                h('div', { className: 'xwt-uinfo' }, h('b', null, '专属角色'), h('small', null, roleFile ? roleFile.name : '透明 PNG 最佳，会随节拍摇摆（单图不对口型）')),
                h('div', { className: 'xwt-uact' },
                  h('button', { type: 'button', className: 'xwt-btn xwt-btn-soft', disabled: navLocked, onClick: () => pickAsset('role') }, uploading === 'role' ? '上传中…' : (roleFile ? '更换' : '上传')),
                  roleFile ? h('button', { type: 'button', className: 'xwt-icon-btn', 'aria-label': '移除自定义角色', onClick: () => { setRoleFile(null); setDirty(true) } }, h(Icon, { name: 'x', size: 12 })) : null))),
            h('div', { className: 'xwt-ai' },
              h('div', { className: 'xwt-ai-head' }, h('b', null, '让 AI 推荐几张'), h('small', null, aiAvailable ? '由 Harness 模型生成本地插画' : '当前不可用')),
              h('div', { className: 'xwt-ai-actions' },
                h('input', { type: 'text', className: 'xwt-ai-idea', value: aiIdea, maxLength: 120, disabled: navLocked, placeholder: '一句灵感（可选）：海底世界、太空冒险、彩虹小马…', 'aria-label': 'AI 画面灵感', autoComplete: 'off', onChange: (e) => { setAiIdea(e.target.value); setAiErr('') } }),
                h('button', { type: 'button', className: 'xwt-btn xwt-btn-soft', disabled: navLocked || !aiAvailable, onClick: () => generateAiCandidates('bg') },
                  aiBusy === 'bg' ? h('span', { className: 'xwt-spin' }) : h(Icon, { name: 'image', size: 14 }), aiBusy === 'bg' ? 'AI 正在画…' : '画 3 张背景'),
                h('button', { type: 'button', className: 'xwt-btn xwt-btn-soft', disabled: navLocked || !aiAvailable, onClick: () => generateAiCandidates('role') },
                  aiBusy === 'role' ? h('span', { className: 'xwt-spin' }) : h(Icon, { name: 'mask', size: 14 }), aiBusy === 'role' ? 'AI 正在画…' : '画 3 个角色')),
              h('p', { className: 'xwt-hint' }, aiAvailable ? '生成通常需要十几秒。点选一张才会用于预览与成片，也可以随时替换成自己上传的图片。' : 'AI 生成暂不可用：请确认 DSH 已配置模型并且本机有 Microsoft Edge；仍可自己上传图片。'),
              aiErr ? h('div', { className: 'xwt-inline-alert', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, aiErr)) : null,
              aiBg.length ? h('div', { className: 'xwt-ai-gal' },
                h('div', { className: 'xwt-ai-galhead' }, h('b', null, '背景推荐'), h('small', null, '点选一张使用')),
                h('div', { className: 'xwt-ai-grid is-bg' }, aiBg.map((c) =>
                  h('button', { key: c.id, type: 'button', className: 'xwt-ai-card' + (bgFile && bgFile.id === c.id ? ' is-on' : ''), disabled: navLocked, onClick: () => chooseAiFile('bg', c), title: (c.title || '') + (c.desc ? ' · ' + c.desc : '') },
                    h('div', { className: 'xwt-ai-pic' }, h('img', { src: uploadUrl({ id: c.id }), alt: 'AI 背景推荐：' + (c.title || ''), loading: 'lazy' }),
                      bgFile && bgFile.id === c.id ? h('span', { className: 'xwt-ai-on' }, h(Icon, { name: 'check', size: 11 }), '已选') : null),
                    h('div', { className: 'xwt-ai-meta' }, h('b', null, c.title || c.name || 'AI 背景')))))) : null,
              aiRole.length ? h('div', { className: 'xwt-ai-gal' },
                h('div', { className: 'xwt-ai-galhead' }, h('b', null, '角色推荐'), h('small', null, '透明底 · 点选一张使用')),
                h('div', { className: 'xwt-ai-grid is-role' }, aiRole.map((c) =>
                  h('button', { key: c.id, type: 'button', className: 'xwt-ai-card' + (roleFile && roleFile.id === c.id ? ' is-on' : ''), disabled: navLocked, onClick: () => chooseAiFile('role', c), title: (c.title || '') + (c.desc ? ' · ' + c.desc : '') },
                    h('div', { className: 'xwt-ai-pic is-role' }, h('img', { src: uploadUrl({ id: c.id }), alt: 'AI 角色推荐：' + (c.title || ''), loading: 'lazy' }),
                      roleFile && roleFile.id === c.id ? h('span', { className: 'xwt-ai-on' }, h(Icon, { name: 'check', size: 11 }), '已选') : null),
                    h('div', { className: 'xwt-ai-meta' }, h('b', null, c.title || c.name || 'AI 角色')))))) : null)) : null)
      }

      function renderStep1() {
        const songSub = (s) => s.id === 'custom' ? '上传歌曲' : (s.id === 'star' ? '原创儿歌' : (s.byline ? '完整伴奏' : '示例歌曲'))
        return h('div', { className: 'xwt-card xwt-panel' },
          h('div', { className: 'xwt-panel-head' }, h('h2', null, '选择歌曲与画面'), h('p', null, '先选内容，细节可以下一步再调。')),
          h('div', { className: 'xwt-songs', role: 'tablist', 'aria-label': '选择歌曲' },
            songs.map((s) => h('button', {
              key: s.id, type: 'button', role: 'tab', 'aria-selected': selectedSong === s.id,
              className: 'xwt-song' + (selectedSong === s.id ? ' is-on' : '') + (!s.available ? ' is-off' : ''),
              disabled: navLocked || !s.available, onClick: () => selectSong(s.id),
            },
              h('span', { className: 'xwt-song-ic' }, h(Icon, { name: s.id === 'star' ? 'spark' : (s.id === 'custom' ? 'upload' : 'music'), size: 17 })),
              h('span', { className: 'xwt-song-txt' }, h('b', null, s.title), h('small', null, songSub(s)))))),
          curSong && curSong.desc ? h('p', { className: 'xwt-song-desc' }, curSong.desc) : null,
          h('div', { className: 'xwt-themes', role: 'radiogroup', 'aria-label': '选择画面主题' },
            songThemes.map((t) => h('button', {
              key: t.id, type: 'button', role: 'radio', 'aria-checked': selectedTheme === t.id,
              className: 'xwt-theme' + (selectedTheme === t.id ? ' is-on' : '') + (!t.available ? ' is-off' : ''),
              disabled: navLocked || !t.available, onClick: () => selectTheme(t),
            },
              h('div', { className: 'xwt-theme-pic' },
                h('img', { src: t.thumbUrl, alt: '', loading: 'lazy' }),
                h('span', { className: 'xwt-theme-badge' }, t.badge),
                h('span', { className: 'xwt-theme-len' }, t.durationLabel || ''),
                selectedTheme === t.id ? h('span', { className: 'xwt-theme-check' }, h(Icon, { name: 'check', size: 12 })) : null),
              h('div', { className: 'xwt-theme-body' },
                h('div', { className: 'xwt-theme-name' }, h('b', null, t.name), h('span', null, t.tier)),
                h('p', { className: 'xwt-theme-desc' }, t.desc))))),
          isCustomSong ? renderAudioUpload() : null,
          showCustomAssets ? renderExtras() : null,
          h('div', { className: 'xwt-panel-foot' },
            h('div', { className: 'xwt-foot-left' },
              !step1Ready ? h('span', { className: 'xwt-foot-hint is-warn' }, blockReason || '请先上传伴奏或原唱音频')
                : h('span', { className: 'xwt-foot-hint' }, '已选：' + (curTheme ? curTheme.name : '') + (isCustomSong ? '' : ' · ' + finalTitle))),
            h('button', { type: 'button', className: 'xwt-btn xwt-btn-primary', disabled: navLocked || !step1Ready, onClick: () => goStep(2) },
              '下一步：设置细节', h(Icon, { name: 'arrow', size: 15 }))))
      }

      /* ---------- 第二步 ---------- */
      function renderStep2() {
        const lyricsVisible = subs || lyricsOpen || !!lyrics.trim()
        const badgePreview = badgeMode === 'none' ? '不显示铭牌' : ((badgeMode === 'brand' ? '小舞台 · ' : '') + '《' + finalTitle + '》 · ' + finalArtist)
        return h('div', { className: 'xwt-card xwt-panel' },
          h('div', { className: 'xwt-panel-head' }, h('h2', null, '设置细节'), h('p', null, '只改你在意的项，其余保持默认就好。')),
          h('div', { className: 'xwt-group' },
            h('div', { className: 'xwt-group-title' }, '作品与铭牌'),
            h('div', { className: 'xwt-field-row' },
              h('label', { className: 'xwt-field' }, h('span', null, '标题', fixedTitle ? h('em', null, '主题固定') : null),
                h('input', { type: 'text', value: fixedTitle ? curTheme.defaultTitle : title, maxLength: 40, disabled: fixedTitle || busy, placeholder: '如：小星星', 'aria-label': '标题', autoComplete: 'off', onChange: (e) => changeTitle(e.target.value) })),
              h('label', { className: 'xwt-field' }, h('span', null, '演唱 / 班级 ', h('em', null, '可选')),
                h('input', { type: 'text', value: artist, maxLength: 40, disabled: busy, placeholder: '如：二年级 8 班', 'aria-label': '演唱或班级', autoComplete: 'off', onChange: (e) => changeArtist(e.target.value) }))),
            h('div', { className: 'xwt-sub-label' }, '画面左上角铭牌'),
            h('div', { className: 'xwt-seg cols-3', role: 'radiogroup', 'aria-label': '画面左上角铭牌' },
              BADGE_OPTIONS.map((o) => h('button', {
                key: o.id, type: 'button', role: 'radio', 'aria-checked': badgeMode === o.id,
                className: 'xwt-seg-btn' + (badgeMode === o.id ? ' is-on' : ''), disabled: busy, onClick: () => changeBadgeMode(o.id),
              }, o.label))),
            h('p', { className: 'xwt-muted-line' }, badgeMode === 'none' ? '画面更干净，不显示任何署名。' : '画面将显示：' + badgePreview)),
          h('div', { className: 'xwt-group' },
            h('div', { className: 'xwt-group-title' }, '字幕与歌词'),
            curTheme && curTheme.subsOption !== false ? h('div', { className: 'xwt-seg cols-2', role: 'radiogroup', 'aria-label': '字幕' },
              h('button', { type: 'button', role: 'radio', 'aria-checked': subs, className: 'xwt-seg-btn' + (subs ? ' is-on' : ''), disabled: busy, onClick: () => changeSubs(true) }, '带字幕'),
              h('button', { type: 'button', role: 'radio', 'aria-checked': !subs, className: 'xwt-seg-btn' + (!subs ? ' is-on' : ''), disabled: busy, onClick: () => changeSubs(false) }, '无字幕')) : null,
            lyricsVisible ? h('div', null,
              h('label', { className: 'xwt-field xwt-lyrics' }, h('span', null, '歌词 ', h('em', null, isCustomSong ? '可选' : '可选，留空用内置')),
                h('textarea', { rows: 4, value: lyrics, disabled: busy, maxLength: 12000, placeholder: isCustomSong ? '可留空：带字幕时会按歌名和歌手自动联网查找；也可粘贴带时间戳的 LRC 精确卡点。' : '留空使用内置歌词；也可以粘贴自己的歌词或带时间戳的 LRC。', 'aria-label': '歌词', onChange: (e) => { setLyrics(e.target.value); setDirty(true); setError('') } })),
              isCustomSong ? h('p', { className: 'xwt-hint' }, subs
                ? '留空时，Harness 会按歌名联网搜索歌词；没有逐句时间戳时会自动估算，可在预览里核对。'
                : '也可以填写歌词，字幕关闭时歌词只参与画面分镜。')
                : (subs ? null : h('p', { className: 'xwt-hint' }, '无字幕：将按内置节拍驱动画面，歌词可以不填。')))
              : h('div', { className: 'xwt-lyrics-off' },
                h('span', null, isCustomSong ? '无字幕 + 不填歌词：将按纯音乐生成节拍驱动画面。' : '无字幕：使用内置画面节奏，不需要填写歌词。'),
                h('button', { type: 'button', className: 'xwt-link-btn', disabled: busy, onClick: () => setLyricsOpen(true) }, '填写歌词（可选）'))),
            isCustomSong ? null : h('p', { className: 'xwt-muted-line' }, selectedSong === 'star' ? '内置编排：《小星星》· 6 句 · 32 秒完整主题' : '内置编排：《布谷鸟》· 61 句 · 343 个节拍 · 整首 03:41'),
          h('div', { className: 'xwt-group' },
            h('div', { className: 'xwt-group-title' }, '画面复杂度', h('small', null, '主题决定可用档位')),
            h('div', { className: 'xwt-choices cols-' + Math.min(3, compOpts.length), role: 'radiogroup', 'aria-label': '画面复杂度' },
              compOpts.map((o) => h('button', {
                key: o.id, type: 'button', role: 'radio', 'aria-checked': effComplexity === o.id,
                className: 'xwt-choice' + (effComplexity === o.id ? ' is-on' : ''), disabled: busy, onClick: () => changeComplexity(o.id),
              },
                h('b', null, o.name || o.id, h('i', null, o.id)),
                h('small', null, o.desc))))),
          h('div', { className: 'xwt-panel-foot' },
            h('button', { type: 'button', className: 'xwt-btn xwt-btn-ghost', disabled: navLocked, onClick: () => goStep(1) },
              h(Icon, { name: 'arrow', size: 15, className: 'xwt-flip' }), '上一步'),
            h('button', { type: 'button', className: 'xwt-btn xwt-btn-primary', disabled: navLocked || !step1Ready, onClick: () => goStep(3) },
              '下一步：预览与导出', h(Icon, { name: 'arrow', size: 15 }))))
      }

      /* ---------- 第三步 ---------- */
      function renderStep3() {
        const countHint = previewCount === 'auto' ? '自动：短歌约 6 张，长歌/整首最多 12 张，按曲长与歌词自动挑选。' : '将生成 ' + previewCount + ' 张预览（实际数量以歌词句数和时长为上限）。'
        return h('div', { className: 'xwt-card xwt-panel' },
          h('div', { className: 'xwt-panel-head' }, h('h2', null, '预览与导出'), h('p', null, '先生成几张联动瞬间核对效果，满意再做完整成片。')),
          h('div', { className: 'xwt-group' },
            h('div', { className: 'xwt-group-title' }, '预览张数', h('small', null, previewCount === 'auto' ? '按曲长自动推荐' : '固定 ' + previewCount + ' 张')),
            h('div', { className: 'xwt-pills', role: 'radiogroup', 'aria-label': '预览张数' },
              [['auto', '自动'], ['6', '6 张'], ['9', '9 张'], ['12', '12 张']].map(([val, label]) => h('button', {
                key: val, type: 'button', role: 'radio', 'aria-checked': String(previewCount) === val,
                className: 'xwt-pill' + (String(previewCount) === val ? ' is-on' : ''), disabled: navLocked, onClick: () => changePreviewCount(val),
              }, label))),
            h('p', { className: 'xwt-muted-line' }, countHint)),
          h('button', { type: 'button', className: 'xwt-btn xwt-btn-primary xwt-btn-block', disabled: !canPreview, onClick: makePreview },
            busy && job && job.status !== 'rendering' ? h('span', { className: 'xwt-spin' }) : h(Icon, { name: 'spark', size: 16 }),
            busy && job && job.status !== 'rendering' ? (phase || '正在生成预览…') : previewBtnLabel),
          blockReason ? h('p', { className: 'xwt-hint is-warn' }, blockReason)
            : h('p', { className: 'xwt-hint' }, (curTheme ? curTheme.name : '') + ' · ' + compLabel + ' · ' + (subs ? '带字幕' : '无字幕')),
          busy && job && job.status !== 'rendering' ? h('div', { className: 'xwt-inline-wait', role: 'status', 'aria-live': 'polite' }, h('span', { className: 'xwt-spin' }), h('span', null, phase || '正在生成预览…')) : null,
          h('div', { className: 'xwt-panel-foot' },
            h('button', { type: 'button', className: 'xwt-btn xwt-btn-ghost', disabled: navLocked, onClick: () => goStep(2) },
              h(Icon, { name: 'arrow', size: 15, className: 'xwt-flip' }), '上一步'),
            h('span', { className: 'xwt-foot-hint' }, '成片 1080p · 30fps · 带音轨')))
      }

      /* ---------- 预览与导出区 ---------- */
      function renderMeta() {
        if (!job || !pi || !pv.length) return null
        const parts = [fmtT(pi.duration)]
        parts.push(pi.cueCount > 0 ? (pi.cueCount + ' 句歌词') : '纯音乐模式')
        const pvN = job.previewCount || pi.previewCount || pv.length
        if (pvN) parts.push(pvN + ' 张预览')
        if (pi.lyricsSource === 'web') parts.push('歌词：联网查找')
        else if (pi.lyricsSource === 'builtin') parts.push('歌词：按歌名匹配')
        if (pi.alignment && pi.alignment.source !== 'none') parts.push(pi.alignment.confidence === 'high' ? '精确逐句对齐' : '基础估算对齐')
        return h('p', { className: 'xwt-meta-line' }, parts.join(' · '))
      }

      function renderCover() {
        const title = !boot ? '正在准备小舞台…'
          : step === 1 ? '先选一首歌和一个喜欢的画面'
            : step === 2 ? '细节设好，就可以看预览了'
              : '生成几张预览，看看效果'
        const text = !boot ? ''
          : step === 1 ? '选好后点「下一步」，再设置字幕、署名与画面细节。'
            : step === 2 ? '点「下一步」选择预览张数，然后生成几张联动瞬间。'
              : (isCustomSong ? '歌词可以不填：无字幕时按纯音乐生成；带字幕时会自动查找歌词。' : '点左侧「生成预览」，先看几张再决定是否导出成片。')
        return h('div', { className: 'xwt-cover' },
          coverSrc ? h('img', { src: coverSrc, alt: '' }) : null,
          h('div', { className: 'xwt-cover-ov' }),
          h('span', { className: 'xwt-cover-tag' }, curTheme ? curTheme.name : '画面示意'),
          h('div', { className: 'xwt-cover-txt' }, h('h3', null, title), text ? h('p', null, text) : null))
      }

      function renderPreviewGrid() {
        return h('div', { className: 'xwt-pv', 'aria-label': previewStageTitle },
          pv.map((p, i) => {
            const caption = p.text || (pureMusic && p.sceneTitle ? ('场景 ' + String(p.scene || 0).padStart(2, '0') + ' · ' + p.sceneTitle) : (pureMusic ? '纯音乐 · 节拍驱动画面' : ''))
            return h('figure', { key: p.file || i, className: 'xwt-pv-card' },
              h('div', { className: 'xwt-pv-pic' },
                h('img', { src: API + '/jobs/' + job.id + '/preview/' + p.file + '?v=' + i + '-' + (job.id || ''), alt: caption || '预览画面', loading: 'lazy' }),
                h('span', { className: 'xwt-pv-time' }, fmtT(p.t))),
              h('figcaption', { className: 'xwt-pv-text', title: caption }, caption))
          }))
      }

      function renderExportArea() {
        if (!job) return null
        if (job.status === 'rendering') {
          const pct = Math.round((job.progress || 0) * 100)
          return h('div', { className: 'xwt-export is-rendering' },
            h('div', { className: 'xwt-exp-head' }, h('div', { className: 'xwt-exp-main' }, h('b', null, '正在导出 1080p 成片'), h('small', null, '正在为 ' + (job.themeName || '主题') + ' 渲染画面并合成音轨…')), h('span', { className: 'xwt-pct' }, pct + '%')),
            h('div', { className: 'xwt-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct }, h('i', { style: { width: Math.max(2, Math.min(100, (job.progress || 0) * 100)) + '%' } })),
            h('div', { className: 'xwt-prog-sub' }, h('span', null, job.phase || '渲染中…'), h('span', null, '已用时 ' + fmtT(((nowTick || Date.now()) - (renderStart || nowTick || Date.now())) / 1000))),
            h('div', { className: 'xwt-rendering-row' }, h('span', { className: 'xwt-rendering-tip' }, '可以缩小窗口，但请不要关闭或刷新 DSH。'),
              h('button', { type: 'button', className: 'xwt-btn xwt-btn-danger-soft', disabled: stopping, onClick: cancelRender }, h(Icon, { name: 'stop', size: 13 }), stopping ? '正在停止…' : '停止导出')))
        }
        if (busy) return h('div', { className: 'xwt-notice' }, h('span', { className: 'xwt-spin' }), h('span', null, phase || '正在生成预览…'))
        if (pv.length && dirty) return h('div', { className: 'xwt-notice is-stale' }, h('span', null, job.status === 'done' ? '设置已修改。上一版成片已隐藏，重新生成预览并导出后即可下载新成片。' : '设置已修改。重新生成预览后才能导出成片。'))
        if (job.status === 'done' && job.output) return h('div', { className: 'xwt-export is-done' },
          h('video', { className: 'xwt-video', controls: true, playsInline: true, preload: 'metadata', src: job.output.url }),
          h('div', { className: 'xwt-done-row' }, h('div', null, h('b', null, '成片已就绪'), h('small', null, job.output.name + ' · ' + fmtSize(job.output.size) + ' · 1080p / 30fps')),
            h('a', { className: 'xwt-btn xwt-btn-primary', href: job.output.downloadUrl, download: job.output.name }, h(Icon, { name: 'download', size: 15 }), '下载视频')))
        if (job.status === 'cancelled') return h('div', { className: 'xwt-notice is-stale' }, h('span', null, '已停止导出，这次没有生成成片。'), h('button', { type: 'button', className: 'xwt-btn xwt-btn-ghost', disabled: busy, onClick: startRender }, h(Icon, { name: 'refresh', size: 14 }), '重新开始导出'))
        if (job.status === 'error') return h('div', { className: 'xwt-notice is-error' }, h('span', null, '导出没有完成：' + (job.error || '请重试')), h('button', { type: 'button', className: 'xwt-btn xwt-btn-ghost', disabled: busy, onClick: startRender }, h(Icon, { name: 'refresh', size: 14 }), '再试一次'))
        if (pv.length && !busy) return h('div', { className: 'xwt-export is-ready' },
          h('div', { className: 'xwt-exp-main' }, h('b', null, '预览没问题？导出完整成片'), h('small', null, (job.subs ? '带字幕' : '无字幕') + ' · 1080p / 30fps / MP4 · 包含音轨'),
            isLowAlign ? h('small', { className: 'is-warn-text' }, '当前歌词时间轴为自动估算，导出前建议先核对预览字幕。') : null),
          h('button', { type: 'button', className: 'xwt-btn xwt-btn-primary', disabled: busy || dirty, onClick: startRender }, h(Icon, { name: 'download', size: 15 }), '开始导出成片'))
        return null
      }

      function renderStage() {
        const showPreviews = step === 3 && pv.length > 0
        return h('div', { className: 'xwt-card xwt-stage' },
          h('div', { className: 'xwt-stage-head' },
            h('div', { className: 'xwt-stage-title' }, h('b', null, showPreviews ? previewStageTitle : '预览'),
              showPreviews ? h('span', { className: 'xwt-status' + (pv.length && !dirty && job && job.status === 'done' ? ' is-done' : ''), role: 'status', 'aria-live': 'polite' }, statusText) : null)),
          showPreviews ? renderMeta() : null,
          showPreviews ? h('div', null,
            isLowAlign && !dirty ? h('div', { className: 'xwt-notice is-warn' }, h(Icon, { name: 'alert', size: 15 }), h('span', null, (pi.alignment && pi.alignment.detail) || '当前是自动估算的歌词时间轴，建议先核对预览字幕；粘贴带时间戳的 LRC 可精确卡点。')) : null,
            renderPreviewGrid(),
            renderExportArea())
            : h('div', null, renderCover())
        )
      }

      return h('div', { className: 'xwt-root', ref: rootRef },
        h('input', { ref: fileInputRef, className: 'xwt-file', type: 'file', tabIndex: -1, 'aria-hidden': true, onChange: onFilePicked }),
        h('div', { className: 'xwt-wrap' },
          h('div', { className: 'xwt-head' },
            h('div', { className: 'xwt-brand' },
              h('div', { className: 'xwt-logo' }, h(StageMark, { size: 34 })),
              h('div', null, h('h1', null, '小舞台'), h('p', { className: 'xwt-tagline' }, '把一首歌，变成孩子身后的会动的舞台'))),
            h('div', { className: 'xwt-head-right' },
              h('div', { className: 'xwt-engine' + (engineOk ? ' is-ok' : ' is-bad') }, h('i', null), engineOk ? '1080p 引擎就绪' : '引擎未就绪'),
              h('button', { type: 'button', className: 'xwt-history-toggle' + (showHistory ? ' is-open' : ''), 'aria-expanded': showHistory, onClick: () => { setShowHistory((v) => !v); if (!showHistory) loadHistory() } },
                h(Icon, { name: 'clock', size: 15 }), '历史作品', history.length ? h('span', { className: 'xwt-history-count' }, history.length) : null,
                h(Icon, { name: 'chevron', size: 14, className: 'xwt-chev' + (showHistory ? ' is-open' : '') })))),
          renderHistoryPanel(),
          bootErr ? h('div', { className: 'xwt-banner is-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), h('span', null, bootErr)) : null,
          error ? h('div', { className: 'xwt-banner is-error', role: 'alert' },
            h(Icon, { name: 'alert', size: 15 }), h('span', null, error),
            h('button', { type: 'button', className: 'xwt-banner-x', 'aria-label': '关闭提示', onClick: () => setError('') }, h(Icon, { name: 'x', size: 13 }))) : null,
          renderSteps(),
          h('div', { className: 'xwt-grid' },
            step === 1 ? renderStep1() : (step === 2 ? renderStep2() : renderStep3()),
            renderStage()),
          h('p', { className: 'xwt-foot' }, '小舞台 · 所有处理都在本机完成，不上传云端')))
    }

    /* ---------- 样式 ---------- */
    const CSS = `
.xwt-root {
  --xwt-bg: var(--dsw-alias-bg-base, #f7f6f3);
  --xwt-card: var(--dsw-alias-bg-layer-1, #ffffff);
  --xwt-card2: var(--dsw-alias-bg-layer-2, #f4f2ee);
  --xwt-ink: var(--dsw-alias-label-primary, #202328);
  --xwt-sub: var(--dsw-alias-label-secondary, #71757d);
  --xwt-line: var(--dsw-alias-border-l1, #e7e4de);
  --xwt-line2: var(--dsw-alias-border-l2, #d8d4cc);
  --xwt-accent: #a9473c;
  --xwt-accent-hover: #91392f;
  --xwt-accent-soft: rgba(169, 71, 60, .08);
  --xwt-ok: #2b7a4b;
  --xwt-warn: #9a5b12;
  --xwt-err: #b3261e;
  height: 100%; overflow: auto; color: var(--xwt-ink); background: var(--xwt-bg);
  font-family: var(--dsw-font-family, "Microsoft YaHei UI", "PingFang SC", system-ui, -apple-system, sans-serif);
  font-size: 13px; line-height: 1.55; -webkit-font-smoothing: antialiased;
}
.xwt-root *, .xwt-root *::before, .xwt-root *::after { box-sizing: border-box; }
.xwt-root h1, .xwt-root h2, .xwt-root h3, .xwt-root p, .xwt-root figure { margin: 0; }
.xwt-root button, .xwt-root input, .xwt-root textarea { font: inherit; color: inherit; }
.xwt-root button { cursor: pointer; }
.xwt-root button:disabled { cursor: not-allowed; }
.xwt-root a { text-decoration: none; }
.xwt-file { position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none; }
.xwt-wrap { max-width: 1320px; margin: 0 auto; padding: 26px 28px 36px; }
.xwt-svg { display: block; flex: none; }
.xwt-spin { animation: xwt-spin 1s linear infinite; display: inline-block; width: 13px; height: 13px; border: 2px solid rgba(169,71,60,.25); border-top-color: var(--xwt-accent); border-radius: 50%; }
@keyframes xwt-spin { to { transform: rotate(360deg); } }

/* 顶部 */
.xwt-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.xwt-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
.xwt-logo { width: 46px; height: 46px; border-radius: 14px; flex: none; display: grid; place-items: center;
  background: linear-gradient(140deg, #c7653a 0%, #a9473c 60%, #8b3448 100%); box-shadow: 0 5px 14px rgba(150, 55, 40, .22); }
.xwt-brand h1 { font-size: 21px; line-height: 1.25; font-weight: 750; letter-spacing: .3px; }
.xwt-tagline { font-size: 12px; color: var(--xwt-sub); margin-top: 2px; }
.xwt-head-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
.xwt-engine { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--xwt-sub); white-space: nowrap; }
.xwt-engine i { width: 7px; height: 7px; border-radius: 50%; background: var(--xwt-sub); }
.xwt-engine.is-ok { color: var(--xwt-ok); }
.xwt-engine.is-ok i { background: #2c9a5d; }
.xwt-engine.is-bad { color: var(--xwt-err); }
.xwt-engine.is-bad i { background: var(--xwt-err); }
.xwt-history-toggle { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--xwt-line); background: var(--xwt-card); color: var(--xwt-sub); border-radius: 10px; padding: 7px 11px; font-size: 12px; font-weight: 600; }
.xwt-history-toggle:hover:not(:disabled) { border-color: var(--xwt-line2); color: var(--xwt-ink); }
.xwt-history-toggle.is-open { color: var(--xwt-accent); border-color: rgba(169, 71, 60, .4); background: var(--xwt-accent-soft); }
.xwt-history-count { min-width: 18px; height: 18px; display: inline-grid; place-items: center; padding: 0 5px; border-radius: 99px; background: var(--xwt-card2); font-size: 10.5px; font-weight: 700; color: var(--xwt-sub); }
.xwt-history-toggle.is-open .xwt-history-count { background: rgba(169, 71, 60, .14); color: var(--xwt-accent); }
.xwt-chev { transition: transform .18s ease; color: var(--xwt-sub); }
.xwt-chev.is-open { transform: rotate(180deg); }

/* 历史面板 */
.xwt-history-panel { background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 14px; padding: 14px 18px 16px; margin-bottom: 14px; box-shadow: 0 4px 18px rgba(30, 25, 20, .035); }
.xwt-history-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.xwt-history-head > div { display: flex; align-items: baseline; gap: 8px; }
.xwt-history-head b { font-size: 13.5px; font-weight: 700; }
.xwt-history-head span { font-size: 11.5px; color: var(--xwt-sub); }
.xwt-link-btn { display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; color: var(--xwt-accent); padding: 3px 2px; font-size: 12px; font-weight: 600; }
.xwt-link-btn:hover:not(:disabled) { text-decoration: underline; }
.xwt-link-btn:disabled { opacity: .6; }
.xwt-history-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.xwt-hrow { display: flex; align-items: center; gap: 9px; padding: 8px 10px; border-radius: 10px; background: var(--xwt-card2); border: 1px solid transparent; min-width: 0; }
.xwt-hrow:hover { border-color: var(--xwt-line); }
.xwt-hdot { width: 24px; height: 24px; border-radius: 8px; flex: none; display: grid; place-items: center; background: var(--xwt-card); border: 1px solid var(--xwt-line); color: var(--xwt-sub); }
.xwt-hdot.is-done { color: var(--xwt-ok); }
.xwt-hdot.is-error { color: var(--xwt-err); }
.xwt-hmain { flex: 1; min-width: 0; }
.xwt-hmain b { display: block; font-size: 12px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-hmain small { display: block; font-size: 10.5px; color: var(--xwt-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
.xwt-hdl { display: inline-flex; align-items: center; gap: 3px; flex: none; font-size: 11.5px; font-weight: 650; color: var(--xwt-accent); padding: 4px 7px; border-radius: 8px; background: var(--xwt-card); border: 1px solid var(--xwt-line); }
.xwt-hdl:hover { border-color: rgba(169, 71, 60, .45); }
.xwt-hmeta { flex: none; font-size: 10.5px; color: var(--xwt-sub); }
.xwt-history-empty { font-size: 12px; color: var(--xwt-sub); padding: 2px 0; }

/* 步骤条 */
.xwt-steps { display: flex; align-items: center; gap: 4px; margin: 0 0 20px; flex-wrap: wrap; }
.xwt-step { display: inline-flex; align-items: center; gap: 8px; border: 0; background: transparent; color: var(--xwt-sub); font-size: 12.5px; padding: 6px 11px; border-radius: 999px; }
.xwt-step:hover:not(:disabled) { background: var(--xwt-card2); }
.xwt-step.is-now { background: var(--xwt-accent-soft); color: var(--xwt-ink); font-weight: 700; }
.xwt-step.is-done { color: var(--xwt-sub); }
.xwt-step-num { width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--xwt-line2); display: grid; place-items: center; font-size: 11px; font-weight: 700; background: var(--xwt-card); color: var(--xwt-sub); flex: none; }
.xwt-step.is-now .xwt-step-num { background: var(--xwt-accent); border-color: var(--xwt-accent); color: #fff; }
.xwt-step.is-done .xwt-step-num { background: var(--xwt-ok); border-color: var(--xwt-ok); color: #fff; }
.xwt-step:disabled { opacity: .45; }
.xwt-step-sep { color: var(--xwt-line2); }

/* 提示 */
.xwt-banner { display: flex; align-items: flex-start; gap: 8px; padding: 9px 12px; border-radius: 11px; margin-bottom: 12px; font-size: 12px; }
.xwt-banner.is-error { background: rgba(179, 38, 30, .06); color: var(--xwt-err); border: 1px solid rgba(179, 38, 30, .2); }
.xwt-banner span { flex: 1; }
.xwt-banner-x { border: 0; background: transparent; opacity: .7; padding: 1px; }
.xwt-banner-x:hover { opacity: 1; }
.xwt-inline-alert { display: flex; align-items: flex-start; gap: 6px; margin-top: 8px; padding: 7px 9px; border-radius: 9px; background: rgba(179, 38, 30, .06); color: var(--xwt-err); font-size: 11.5px; line-height: 1.5; }

/* 主栅格 */
.xwt-grid { display: grid; grid-template-columns: minmax(0, 45fr) minmax(0, 55fr); gap: 20px; align-items: start; }
.xwt-card { background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 18px; box-shadow: 0 4px 18px rgba(30, 25, 20, .035); }
.xwt-panel { padding: 24px 24px 20px; min-width: 0; }
.xwt-stage { padding: 20px 20px 18px; min-width: 0; position: sticky; top: 10px; }
.xwt-panel-head { margin-bottom: 18px; }
.xwt-panel-head h2 { font-size: 18px; line-height: 1.35; font-weight: 750; letter-spacing: .2px; }
.xwt-panel-head p { font-size: 12.5px; color: var(--xwt-sub); margin-top: 3px; }
.xwt-group { padding-top: 18px; margin-top: 18px; border-top: 1px solid var(--xwt-line); }
.xwt-group:first-of-type { padding-top: 0; margin-top: 0; border-top: 0; }
.xwt-group-title { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 700; color: var(--xwt-ink); margin-bottom: 9px; }
.xwt-group-title > small { font-weight: 400; font-size: 11px; color: var(--xwt-sub); }
.xwt-sub-label { font-size: 12px; font-weight: 650; margin: 14px 0 7px; }

/* 歌曲选择 */
.xwt-songs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.xwt-song { display: flex; align-items: center; gap: 8px; text-align: left; padding: 10px 10px; border-radius: 12px; background: var(--xwt-card); border: 1px solid var(--xwt-line); transition: border-color .15s ease, background .15s ease; }
.xwt-song:hover:not(:disabled) { border-color: var(--xwt-line2); background: var(--xwt-card2); }
.xwt-song.is-on { border-color: var(--xwt-accent); background: var(--xwt-accent-soft); }
.xwt-song.is-off { opacity: .5; }
.xwt-song-ic { width: 26px; height: 26px; display: grid; place-items: center; flex: none; color: var(--xwt-sub); }
.xwt-song.is-on .xwt-song-ic { color: var(--xwt-accent); }
.xwt-song-txt { min-width: 0; }
.xwt-song-txt b { display: block; font-size: 13px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xwt-song-txt small { display: block; font-size: 10.5px; color: var(--xwt-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
.xwt-song-desc { font-size: 11.5px; color: var(--xwt-sub); margin: 10px 1px 12px; }

/* 主题卡片 */
.xwt-themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.xwt-theme { padding: 0; text-align: left; background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 14px; overflow: hidden; transition: border-color .15s ease, box-shadow .15s ease; }
.xwt-theme:hover:not(:disabled) { border-color: var(--xwt-line2); }
.xwt-theme.is-on { border-color: var(--xwt-accent); box-shadow: 0 0 0 1px var(--xwt-accent); }
.xwt-theme.is-off { opacity: .5; }
.xwt-theme-pic { position: relative; aspect-ratio: 16 / 9; background: #1c1730; overflow: hidden; }
.xwt-theme-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.xwt-theme-badge { position: absolute; top: 8px; left: 8px; font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 99px; background: rgba(20, 16, 28, .66); color: #fff; backdrop-filter: blur(4px); }
.xwt-theme-len { position: absolute; bottom: 8px; right: 8px; font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 99px; background: rgba(20, 16, 28, .62); color: #fff; backdrop-filter: blur(4px); }
.xwt-theme-check { position: absolute; top: 7px; right: 7px; width: 21px; height: 21px; border-radius: 50%; display: grid; place-items: center; background: var(--xwt-accent); color: #fff; }
.xwt-theme-body { padding: 10px 12px 12px; }
.xwt-theme-name { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.xwt-theme-name b { font-size: 13px; font-weight: 700; line-height: 1.35; }
.xwt-theme-name span { flex: none; font-size: 10.5px; color: var(--xwt-sub); }
.xwt-theme-desc { font-size: 11.5px; color: var(--xwt-sub); line-height: 1.55; margin-top: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

/* 上传 */
.xwt-upload-block { margin-top: 14px; }
.xwt-audio-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.xwt-audio-card { padding: 12px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); min-width: 0; }
.xwt-audio-card.is-soft { background: transparent; border-style: dashed; }
.xwt-audio-head { display: flex; align-items: center; gap: 6px; font-size: 12px; margin-bottom: 4px; }
.xwt-audio-head .xwt-svg { color: var(--xwt-accent); }
.xwt-audio-head b { font-weight: 650; }
.xwt-audio-head em { font-style: normal; color: var(--xwt-sub); font-weight: 400; font-size: 10.5px; margin-left: auto; }
.xwt-audio-card > small { display: block; font-size: 10.5px; color: var(--xwt-sub); line-height: 1.5; margin-bottom: 9px; }
.xwt-file-chip { display: flex; align-items: center; gap: 6px; background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 9px; padding: 6px 8px; font-size: 11.5px; min-width: 0; }
.xwt-file-chip .xwt-svg { color: var(--xwt-accent); }
.xwt-file-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
.xwt-file-chip small { flex: none; color: var(--xwt-sub); font-size: 10.5px; }
.xwt-icon-btn { width: 24px; height: 24px; flex: none; border: 0; background: transparent; display: grid; place-items: center; color: var(--xwt-sub); border-radius: 6px; }
.xwt-icon-btn:hover { color: var(--xwt-err); background: rgba(179, 38, 30, .07); }
.xwt-extras { margin-top: 12px; }
.xwt-disclosure { width: 100%; display: flex; align-items: center; gap: 8px; text-align: left; padding: 11px 12px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); color: var(--xwt-ink); }
.xwt-disclosure:hover:not(:disabled) { border-color: var(--xwt-line2); }
.xwt-disclosure > .xwt-svg:first-child { color: var(--xwt-accent); }
.xwt-disclosure-txt { flex: 1; min-width: 0; }
.xwt-disclosure-txt b { display: block; font-size: 12.5px; font-weight: 650; }
.xwt-disclosure-txt small { display: block; font-size: 11px; color: var(--xwt-sub); margin-top: 1px; }
.xwt-disclosure-count { flex: none; font-style: normal; font-size: 11px; color: var(--xwt-accent); background: var(--xwt-accent-soft); padding: 2px 7px; border-radius: 99px; }
.xwt-extras-body { margin-top: 12px; }
.xwt-uploads { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.xwt-utile { display: flex; align-items: center; gap: 8px; padding: 9px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); min-width: 0; flex-wrap: wrap; }
.xwt-upic { width: 48px; height: 48px; flex: none; border-radius: 9px; overflow: hidden; border: 1px solid var(--xwt-line); display: grid; place-items: center; background: var(--xwt-card); color: var(--xwt-sub); }
.xwt-upic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.xwt-upic.is-role { background-image: linear-gradient(45deg, #ece8e2 25%, transparent 25%), linear-gradient(-45deg, #ece8e2 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ece8e2 75%), linear-gradient(-45deg, transparent 75%, #ece8e2 75%); background-size: 10px 10px; background-position: 0 0, 0 5px, 5px -5px, -5px 0; background-color: #faf9f6; }
.xwt-upic.is-role img { object-fit: contain; padding: 3px; }
.xwt-uinfo { flex: 1; min-width: 70px; }
.xwt-uinfo b { display: block; font-size: 12px; font-weight: 650; }
.xwt-uinfo small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 10.5px; color: var(--xwt-sub); line-height: 1.4; margin-top: 2px; word-break: break-all; }
.xwt-uact { display: flex; align-items: center; gap: 3px; margin-left: auto; }
.xwt-uact .xwt-btn { padding: 5px 9px; font-size: 11px; }
.xwt-ai { margin-top: 12px; padding: 12px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); }
.xwt-ai-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.xwt-ai-head b { font-size: 12.5px; font-weight: 650; }
.xwt-ai-head small { font-size: 11px; color: var(--xwt-sub); margin-left: auto; }
.xwt-ai-actions { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.xwt-ai-idea { flex: 1 1 160px; min-width: 0; border: 1px solid var(--xwt-line2); background: var(--xwt-card); border-radius: 9px; padding: 7px 9px; font-size: 12px; outline: none; color: var(--xwt-ink); }
.xwt-ai-idea:focus { border-color: var(--xwt-accent); }
.xwt-ai-actions .xwt-btn { padding: 7px 9px; font-size: 11.5px; white-space: nowrap; }
.xwt-ai-actions .xwt-spin { width: 11px; height: 11px; }
.xwt-ai-gal { margin-top: 10px; }
.xwt-ai-galhead { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
.xwt-ai-galhead b { font-size: 12px; font-weight: 650; }
.xwt-ai-galhead small { font-size: 10.5px; color: var(--xwt-sub); }
.xwt-ai-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.xwt-ai-card { position: relative; display: block; text-align: left; padding: 0; border: 1px solid var(--xwt-line); border-radius: 10px; overflow: hidden; background: var(--xwt-card); cursor: pointer; transition: border-color .15s ease; }
.xwt-ai-card:hover:not(:disabled) { border-color: var(--xwt-line2); }
.xwt-ai-card.is-on { border-color: var(--xwt-accent); box-shadow: 0 0 0 1px var(--xwt-accent); }
.xwt-ai-card:disabled { cursor: default; opacity: .75; }
.xwt-ai-pic { position: relative; width: 100%; aspect-ratio: 16 / 9; background: var(--xwt-card2); overflow: hidden; }
.xwt-ai-pic.is-role { aspect-ratio: 1 / 1; background-image: linear-gradient(45deg, #ece8e2 25%, transparent 25%), linear-gradient(-45deg, #ece8e2 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ece8e2 75%), linear-gradient(-45deg, transparent 75%, #ece8e2 75%); background-size: 12px 12px; background-position: 0 0, 0 6px, 6px -6px, -6px 0; background-color: #faf9f6; }
.xwt-ai-pic img { display: block; width: 100%; height: 100%; object-fit: cover; }
.xwt-ai-pic.is-role img { object-fit: contain; padding: 4px; }
.xwt-ai-on { position: absolute; top: 5px; right: 5px; display: inline-flex; align-items: center; gap: 2px; padding: 2px 6px; border-radius: 999px; background: var(--xwt-accent); color: #fff; font-size: 10px; font-weight: 650; }
.xwt-ai-meta { padding: 6px 8px 7px; }
.xwt-ai-meta b { display: block; font-size: 11.5px; font-weight: 600; color: var(--xwt-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* 表单 */
.xwt-field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.xwt-field { display: block; }
.xwt-field > span { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; margin-bottom: 6px; }
.xwt-field em { font-style: normal; font-weight: 400; font-size: 10.5px; color: var(--xwt-sub); }
.xwt-field em.xwt-fixed { color: var(--xwt-warn); background: rgba(154, 91, 18, .09); padding: 0 5px; border-radius: 5px; }
.xwt-field input, .xwt-field textarea { width: 100%; border: 1px solid var(--xwt-line2); background: var(--xwt-card); border-radius: 9px; padding: 9px 11px; font-size: 13px; outline: none; transition: border-color .15s ease; }
.xwt-field input:focus, .xwt-field textarea:focus { border-color: var(--xwt-accent); }
.xwt-field input:disabled { opacity: .7; background: var(--xwt-card2); color: var(--xwt-sub); }
.xwt-field textarea { resize: vertical; min-height: 96px; line-height: 1.6; }
.xwt-lyrics { margin-top: 12px; }
.xwt-hint { font-size: 11.5px; color: var(--xwt-sub); margin: 7px 0 0; line-height: 1.55; }
.xwt-hint.is-warn { color: var(--xwt-warn); }
.xwt-muted-line { font-size: 11.5px; color: var(--xwt-sub); margin: 7px 0 0; line-height: 1.55; }
.xwt-lyrics-off { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 10px; padding: 10px 12px; border-radius: 10px; background: var(--xwt-card2); font-size: 11.5px; color: var(--xwt-sub); }
.xwt-lyrics-off span { flex: 1; min-width: 180px; }

/* 选项控件 */
.xwt-seg { display: grid; gap: 8px; }
.xwt-seg.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.xwt-seg.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.xwt-seg.cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.xwt-seg-btn { border: 1px solid var(--xwt-line); background: var(--xwt-card); border-radius: 10px; padding: 9px 8px; font-size: 12.5px; color: var(--xwt-ink); text-align: center; transition: border-color .15s ease, background .15s ease; }
.xwt-seg-btn:hover:not(:disabled) { border-color: var(--xwt-line2); background: var(--xwt-card2); }
.xwt-seg-btn.is-on { border-color: var(--xwt-accent); background: var(--xwt-accent-soft); color: var(--xwt-accent); font-weight: 650; }
.xwt-seg-btn:disabled { opacity: .55; }
.xwt-choices { display: grid; gap: 8px; }
.xwt-choices.cols-1 { grid-template-columns: 1fr; }
.xwt-choices.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.xwt-choices.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.xwt-choice { text-align: left; border: 1px solid var(--xwt-line); background: var(--xwt-card); border-radius: 11px; padding: 10px 11px; transition: border-color .15s ease, background .15s ease; min-width: 0; }
.xwt-choice:hover:not(:disabled) { border-color: var(--xwt-line2); background: var(--xwt-card2); }
.xwt-choice.is-on { border-color: var(--xwt-accent); background: var(--xwt-accent-soft); }
.xwt-choice b { display: block; font-size: 12.5px; font-weight: 650; }
.xwt-choice b i { font-style: normal; font-weight: 400; font-size: 10.5px; color: var(--xwt-sub); margin-left: 4px; }
.xwt-choice small { display: block; font-size: 11px; color: var(--xwt-sub); line-height: 1.45; margin-top: 3px; }
.xwt-choice:disabled { opacity: .55; }

/* 按钮 */
.xwt-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid var(--xwt-line2); background: var(--xwt-card); color: var(--xwt-ink); border-radius: 10px; padding: 9px 14px; font-size: 12.5px; font-weight: 600; transition: background .15s ease, border-color .15s ease, color .15s ease; white-space: nowrap; }
.xwt-btn:hover:not(:disabled) { background: var(--xwt-card2); border-color: var(--xwt-line2); }
.xwt-btn:disabled { opacity: .48; }
.xwt-btn-primary { border-color: transparent; background: var(--xwt-accent); color: #fff; }
.xwt-btn-primary:hover:not(:disabled) { background: var(--xwt-accent-hover); border-color: transparent; color: #fff; }
.xwt-btn-primary:disabled { opacity: .45; }
.xwt-btn-soft { background: var(--xwt-card); border-color: var(--xwt-line2); padding: 7px 10px; font-size: 12px; }
.xwt-btn-ghost { background: transparent; border-color: transparent; color: var(--xwt-sub); }
.xwt-btn-ghost:hover:not(:disabled) { background: var(--xwt-card2); border-color: transparent; color: var(--xwt-ink); }
.xwt-btn-danger-soft { background: transparent; border-color: rgba(179, 38, 30, .25); color: var(--xwt-err); }
.xwt-btn-danger-soft:hover:not(:disabled) { background: rgba(179, 38, 30, .06); border-color: rgba(179, 38, 30, .25); }
.xwt-btn-block { width: 100%; min-height: 44px; font-size: 13.5px; }
.xwt-flip { transform: rotate(180deg); }

.xwt-pills { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 4px; }
.xwt-pill { min-width: 68px; padding: 7px 16px; border-radius: 999px; border: 1px solid var(--xwt-line2); background: var(--xwt-card); color: var(--xwt-ink); font-size: 12.5px; font-weight: 600; }
.xwt-pill:hover:not(:disabled) { border-color: var(--xwt-accent); }
.xwt-pill.is-on { border-color: var(--xwt-accent); background: var(--xwt-accent-soft); color: var(--xwt-accent); font-weight: 700; }
.xwt-pill:disabled { opacity: .55; }

.xwt-panel-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--xwt-line); flex-wrap: wrap; }
.xwt-foot-left { flex: 1; min-width: 0; }
.xwt-foot-hint { display: block; font-size: 11.5px; color: var(--xwt-sub); line-height: 1.5; }
.xwt-foot-hint.is-warn { color: var(--xwt-warn); }
.xwt-inline-wait { display: flex; align-items: center; justify-content: center; gap: 7px; margin-top: 10px; font-size: 12px; color: var(--xwt-accent); font-weight: 600; }
.xwt-cta-sub { margin-top: 8px; font-size: 11.5px; color: var(--xwt-sub); text-align: center; }
.xwt-foot { margin: 16px 0 0; text-align: center; font-size: 11px; color: var(--xwt-sub); }

/* 右侧预览 */
.xwt-stage-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.xwt-stage-title { display: flex; align-items: center; gap: 8px; min-width: 0; }
.xwt-stage-title b { font-size: 17px; font-weight: 750; white-space: nowrap; }
.xwt-status { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 99px; background: var(--xwt-card2); color: var(--xwt-sub); white-space: nowrap; }
.xwt-status.is-done { color: var(--xwt-ok); background: rgba(43, 122, 75, .08); }
.xwt-meta-line { font-size: 11.5px; color: var(--xwt-sub); margin: 0 0 12px; }
.xwt-cover { position: relative; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden; background: #241a3a; }
.xwt-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.xwt-cover-ov { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12, 8, 24, .02) 25%, rgba(12, 8, 24, .28) 58%, rgba(12, 8, 24, .74) 100%); }
.xwt-cover-tag { position: absolute; top: 12px; left: 12px; font-size: 11px; font-weight: 600; color: #fff; background: rgba(20, 16, 28, .56); padding: 3px 9px; border-radius: 99px; backdrop-filter: blur(4px); }
.xwt-cover-txt { position: absolute; left: 20px; right: 20px; bottom: 20px; color: #fff; }
.xwt-cover-txt h3 { font-size: 20px; font-weight: 700; line-height: 1.35; text-shadow: 0 1px 10px rgba(0, 0, 0, .3); }
.xwt-cover-txt p { font-size: 12.5px; line-height: 1.55; color: rgba(255, 255, 255, .9); margin-top: 5px; max-width: 540px; text-shadow: 0 1px 8px rgba(0, 0, 0, .3); }

.xwt-notice { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border-radius: 11px; margin-bottom: 12px; font-size: 12px; line-height: 1.55; background: var(--xwt-card2); color: var(--xwt-sub); }
.xwt-notice.is-warn { justify-content: flex-start; color: var(--xwt-warn); background: rgba(154, 91, 18, .07); border: 1px solid rgba(154, 91, 18, .18); }
.xwt-notice.is-stale { color: var(--xwt-sub); border: 1px solid var(--xwt-line); }
.xwt-notice.is-error { color: var(--xwt-err); background: rgba(179, 38, 30, .05); border: 1px solid rgba(179, 38, 30, .18); }
.xwt-notice .xwt-svg { flex: none; }

.xwt-pv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.xwt-pv-card { background: var(--xwt-card); border: 1px solid var(--xwt-line); border-radius: 12px; overflow: hidden; min-width: 0; }
.xwt-pv-pic { position: relative; aspect-ratio: 16 / 9; background: #171324; overflow: hidden; }
.xwt-pv-pic img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .35s ease; }
.xwt-pv-card:hover .xwt-pv-pic img { transform: scale(1.025); }
.xwt-pv-time { position: absolute; left: 7px; bottom: 6px; font-size: 10.5px; font-weight: 600; font-variant-numeric: tabular-nums; color: #fff; background: rgba(16, 12, 24, .62); padding: 1px 6px; border-radius: 6px; backdrop-filter: blur(4px); }
.xwt-pv-text { padding: 9px 10px 10px; font-size: 12px; font-weight: 500; line-height: 1.4; min-height: 36px; color: var(--xwt-ink); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

/* 导出 */
.xwt-export { margin-top: 14px; }
.xwt-export.is-ready { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 16px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); flex-wrap: wrap; }
.xwt-exp-main { min-width: 0; flex: 1; }
.xwt-exp-main b { display: block; font-size: 13px; font-weight: 700; }
.xwt-exp-main small { display: block; font-size: 11.5px; color: var(--xwt-sub); line-height: 1.5; margin-top: 2px; }
.xwt-exp-main small.is-warn-text { color: var(--xwt-warn); }
.xwt-export.is-rendering { padding: 14px 16px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); }
.xwt-exp-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.xwt-pct { font-size: 18px; font-weight: 750; font-variant-numeric: tabular-nums; color: var(--xwt-accent); line-height: 1.2; }
.xwt-bar { height: 6px; border-radius: 99px; background: rgba(169, 71, 60, .12); overflow: hidden; }
.xwt-bar i { display: block; height: 100%; border-radius: 99px; background: var(--xwt-accent); transition: width .35s ease; min-width: 2px; }
.xwt-prog-sub { display: flex; justify-content: space-between; gap: 10px; font-size: 11.5px; color: var(--xwt-sub); margin-top: 7px; flex-wrap: wrap; }
.xwt-rendering-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; flex-wrap: wrap; }
.xwt-rendering-tip { font-size: 11.5px; color: var(--xwt-sub); line-height: 1.5; flex: 1; min-width: 160px; }
.xwt-export.is-done { padding: 14px 16px; border-radius: 12px; background: var(--xwt-card2); border: 1px solid var(--xwt-line); }
.xwt-video { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 12px; background: #000; border: 1px solid var(--xwt-line); margin-bottom: 12px; object-fit: contain; }
.xwt-done-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.xwt-done-row b { display: block; font-size: 13px; font-weight: 700; }
.xwt-done-row small { display: block; font-size: 11.5px; color: var(--xwt-sub); margin-top: 2px; word-break: break-all; }

/* 侧栏入口 */
.xwt-ic { display: inline-flex; align-items: center; justify-content: center; flex: none; line-height: 0; overflow: hidden; border-radius: 8px; background: linear-gradient(140deg, #c7653a, #8b3448); box-shadow: 0 3px 8px rgba(150, 55, 40, .22); }
.xwt-ic > svg { display: block; margin: 0; flex: none; }

.xwt-root button:focus-visible, .xwt-root a:focus-visible, .xwt-root textarea:focus-visible, .xwt-root input:focus-visible { outline: 2px solid var(--xwt-accent); outline-offset: 2px; }
.xwt-root ::-webkit-scrollbar { width: 9px; height: 9px; }
.xwt-root ::-webkit-scrollbar-thumb { background: var(--xwt-line2); border-radius: 9px; border: 2px solid transparent; background-clip: padding-box; }

@media (max-width: 980px) {
  .xwt-grid { grid-template-columns: 1fr; }
  .xwt-stage { position: static; order: 2; }
  .xwt-panel { order: 1; }
}
@media (max-width: 720px) {
  .xwt-wrap { padding: 18px 14px 28px; }
  .xwt-songs, .xwt-field-row, .xwt-audio-grid, .xwt-uploads, .xwt-seg.cols-3 { grid-template-columns: 1fr; }
  .xwt-themes { grid-template-columns: 1fr; }
  .xwt-pv { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .xwt-history-list { grid-template-columns: 1fr; }
  .xwt-step { padding: 5px 8px; }
  .xwt-head { align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .xwt-root *, .xwt-root *::before, .xwt-root *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
`
    const styleEl = document.createElement('style')
    styleEl.setAttribute('data-xiaowutai-style', 'clean-v1')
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
