import { useEffect, useMemo, useRef, useState } from 'react'
import { DiagramStage } from '../../../clay/Diagram'
import type { DiagramWorld, FlowSpec, NodeSpec } from '../../../clay/Diagram'
import { renderCode } from '../../../components/CodeBlock'
import { IconBars, IconBolt, IconBug, IconCheck, IconCookie, IconFlag, IconLock, IconReplay, IconShield, IconSpark, IconTarget } from '../../../components/icons'
import { markDone } from '../../../course/progress'
import '../../../lesson/lesson.css'
import '../../../lab/lab.css'
import { CHALLENGES } from './challenges'
import { FAKE_COOKIE } from './sandbox'
import { useXssSandbox } from './useXssSandbox'

const STORAGE_KEY = 'xss-lab-solved-v1'
/** 一次「送出」的動畫總長（毫秒） */
const DURATION = 2800

const NODES: NodeSpec[] = [
  { id: 'attacker', kind: 'attacker', at: [-6.5, 1], name: '你（攻擊者）', info: '這次換你當攻擊者：想辦法讓你輸入的內容，被小美的瀏覽器當成程式執行。' },
  { id: 'server', kind: 'server', at: [0, 0], name: '論壇伺服器', info: '它會把你送出的內容放進頁面。開啟防禦後，它會先做輸出編碼。' },
  { id: 'user', kind: 'user', at: [7, -1], name: '小美', info: '受害者。她的瀏覽器就是下方的隔離沙盒。' },
  { id: 'evil', kind: 'evil', at: [-1, 7], name: 'evil.example', info: '你的伺服器：如果成功偷到 cookie，會出現在這裡。' },
]

function loadSolved(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return new Set(JSON.parse(raw) as string[])
  } catch {
    /* 讀不到就當成還沒破關 */
  }
  return new Set()
}

type Phase = 'idle' | 'flying' | 'landed' | 'settled'

export function XssLab() {
  const [levelId, setLevelId] = useState(CHALLENGES[0].id)
  const level = useMemo(() => CHALLENGES.find((c) => c.id === levelId) ?? CHALLENGES[0], [levelId])
  const levelIndex = CHALLENGES.indexOf(level)

  const [input, setInput] = useState('')
  const [defended, setDefended] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [solved, setSolved] = useState<Set<string>>(() => loadSolved())

  const { iframeRef, state, run, reset } = useXssSandbox()
  const taRef = useRef<HTMLTextAreaElement | null>(null)

  // ── 送出後的 3D 演出：封包飛過去 → 落地 → 顯示結果 ──
  const progress = useRef(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [shot, setShot] = useState<{ n: number; defended: boolean } | null>(null)
  const timers = useRef<number[]>([])
  const raf = useRef(0)

  const stopShow = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
    cancelAnimationFrame(raf.current)
  }
  useEffect(() => stopShow, [])

  // 換關卡：全部歸零
  useEffect(() => {
    stopShow()
    setInput('')
    setDefended(false)
    setShowSolution(false)
    setPhase('idle')
    setShot(null)
    progress.current = 0
    reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId])

  const send = () => {
    if (!input.trim()) {
      taRef.current?.focus()
      return
    }
    stopShow()
    const cfg = {
      input,
      sink: level.sink,
      defended,
      filter: level.filter,
    }
    setShot((s) => ({ n: (s?.n ?? 0) + 1, defended }))
    setPhase('flying')
    progress.current = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      progress.current = Math.min(1, (now - t0) / DURATION)
      if (progress.current < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    timers.current = [
      // 封包快到小美那邊時，才真的把內容放進沙盒執行
      window.setTimeout(() => run(cfg), DURATION * 0.5),
      window.setTimeout(() => setPhase('landed'), DURATION * 0.62),
      window.setTimeout(() => setPhase('settled'), DURATION),
    ]
  }

  const clear = () => {
    stopShow()
    setPhase('idle')
    setShot(null)
    progress.current = 0
    reset()
  }

  const landed = phase === 'landed' || phase === 'settled'
  const fired = landed && state.fired
  const stolen = fired ? (state.results.find((r) => r.stolen)?.stolen ?? null) : null
  const blockedByDefense = landed && !state.fired && !!shot?.defended
  const nothingRan = phase === 'settled' && !state.fired && !shot?.defended

  // 破關紀錄
  useEffect(() => {
    if (phase !== 'settled' || !state.fired || shot?.defended || solved.has(level.id)) return
    const next = new Set(solved)
    next.add(level.id)
    setSolved(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
    } catch {
      /* 存不了也沒關係 */
    }
    if (CHALLENGES.every((c) => next.has(c.id))) markDone('lab-xss')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, state.fired])

  // ── 3D 場景的狀態 ──
  const world = useMemo<DiagramWorld>(
    () => ({
      show: ['attacker', 'server', 'user', 'evil'],
      tone: { user: fired ? 'danger' : blockedByDefense ? 'safe' : 'idle', evil: stolen ? 'danger' : 'idle' },
      badge: {
        evil: phase === 'settled' && stolen ? { text: '收到 cookie！', tone: 'yellow' } : null,
        user:
          phase === 'settled' && fired && !stolen
            ? { text: '程式執行了', tone: 'pink' }
            : blockedByDefense && phase === 'settled'
              ? { text: '只是文字，沒有執行', tone: 'green' }
              : nothingRan
                ? { text: '沒有任何程式執行', tone: 'blue' }
                : null,
      },
      screen: {
        user: phase === 'idle' ? 'page' : phase === 'flying' ? 'loading' : fired ? (stolen ? 'leak' : 'exec') : blockedByDefense ? 'safe' : 'page',
      },
      shields: defended ? [{ id: 'encode', at: 'server', side: 'right', label: '輸出編碼' }] : [],
    }),
    [fired, stolen, blockedByDefense, nothingRan, phase, defended],
  )

  const flows = useMemo<FlowSpec[]>(() => {
    if (!shot || phase === 'idle') return []
    const id = `run${shot.n}`
    const list: FlowSpec[] = [
      { id: `${id}-a`, from: 'attacker', to: 'server', token: 'malicious', label: '你的輸入', start: 0.03, end: 0.3 },
      {
        id: `${id}-b`,
        from: 'server',
        to: 'user',
        token: shot.defended ? 'safe' : 'malicious',
        label: shot.defended ? '已編碼的文字' : '放進 HTML',
        start: 0.34,
        end: 0.6,
      },
    ]
    if (state.fired && state.results.some((r) => r.stolen)) {
      list.push({ id: `${id}-c`, from: 'user', to: 'evil', token: 'cookie', label: 'cookie', start: 0.66, end: 0.97 })
    }
    return list
  }, [shot, phase, state.fired, state.results])

  const allSolved = CHALLENGES.every((c) => solved.has(c.id))

  return (
    <>
      <section className="col-center panel lesson lab">
        <header className="lesson-head">
          <div className="lesson-head-text">
            <div className="crumb">01. 資安攻防 / 實驗室</div>
            <h1 className="lesson-title">XSS 攻擊沙盒</h1>
            <p className="lesson-sub">換你當攻擊者：把程式碼注入進去，再打開防禦看它為什麼失效。</p>
          </div>
          <div className="lesson-meta">
            <span className="pill yellow">
              <IconFlag size={12} /> {CHALLENGES.length} 關
            </span>
            <span className="pill green">
              <IconBars size={12} /> 動手做
            </span>
            <span className="pill lav">
              <IconLock size={12} /> 隔離沙盒
            </span>
          </div>
        </header>

        <div className="stage card lab-stage">
          <DiagramStage
            nodes={NODES}
            world={world}
            flows={flows}
            history={[]}
            progress={progress}
            focus={[]}
            stepKey={`${level.id}-${shot?.n ?? 0}`}
            bubble={phase === 'idle' ? { at: 'attacker', text: '在右邊輸入內容，按「送出攻擊」' } : undefined}
            pad={{ top: 58, bottom: 50, left: 30, right: 30 }}
            ariaLabel="XSS 實驗：3D 即時示意"
            chrome={
              <div className="stage-tiles">
                <div className={`tile${solved.size ? ' good' : ''}`}>
                  <span className="tile-label">
                    <IconFlag size={11} /> 已破解
                  </span>
                  <span className="tile-value" key={solved.size}>
                    {solved.size} / {CHALLENGES.length} 關
                  </span>
                </div>
                <div className={`tile${defended ? ' good' : ''}`}>
                  <span className="tile-label">
                    <IconShield size={11} /> 網站防禦
                  </span>
                  <span className="tile-value" key={String(defended)}>
                    {defended ? '已開啟' : '關閉'}
                  </span>
                </div>
                <div className={`tile${stolen ? ' bad' : ''}`}>
                  <span className="tile-label">
                    <IconCookie size={11} /> 小美的 cookie
                  </span>
                  <span className="tile-value" key={String(!!stolen)}>
                    {stolen ? '被偷走了' : '安全'}
                  </span>
                </div>
              </div>
            }
          />
        </div>

        <div className="lab-split">
          <div className={`sbx card${fired ? ' danger' : blockedByDefense ? ' safe' : ''}`}>
            <div className="sbx-bar">
              <span className="sbx-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="sbx-url">forum.example</span>
              <span className={`sbx-cookie${stolen ? ' leaked' : ''}`}>
                <IconCookie size={11} /> {FAKE_COOKIE}
              </span>
            </div>
            <iframe ref={iframeRef} className="sbx-frame" title="小美的瀏覽器（隔離沙盒）" sandbox="allow-scripts" />
            <div className="sbx-foot">小美的瀏覽器 · 隔離沙盒</div>
          </div>

          <div className={`log card${stolen ? ' hit' : ''}`}>
            <div className="log-head">
              <i />
              evil.example 收到的資料
            </div>
            <div className="log-body">
              {phase === 'settled' && state.results.length > 0 ? (
                state.results.map((r, i) => (
                  <div className="log-line" key={`${r.at}-${i}`}>
                    <span className={`log-via ${r.via === 'network' ? 'net' : 'js'}`}>{r.via === 'network' ? '連線' : `${r.via}()`}</span>
                    <code>{r.via === 'network' ? r.url : r.message || '(空字串)'}</code>
                  </div>
                ))
              ) : (
                <div className="log-idle">{phase === 'idle' || phase === 'settled' ? '等待資料中…' : '……'}</div>
              )}
              {phase === 'settled' && stolen && <div className="log-win">偷到了：{stolen}</div>}
            </div>
          </div>
        </div>

        <nav className="rail card" aria-label="關卡">
          <div className="rail-head">
            <b>關卡</b>
            <span>{allSolved ? '全部破解！' : `第 ${levelIndex + 1} 關 · 共 ${CHALLENGES.length} 關`}</span>
          </div>
          <ol className="rail-track">
            {CHALLENGES.map((c, i) => (
              <li key={c.id} className={`rail-step${solved.has(c.id) ? ' done' : ''}${c.id === levelId ? ' current' : ''}`}>
                <button type="button" onClick={() => setLevelId(c.id)} aria-current={c.id === levelId ? 'step' : undefined}>
                  <span className="rail-dot">{solved.has(c.id) && c.id !== levelId ? <IconCheck size={11} /> : i + 1}</span>
                  <span className="rail-label">{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </section>

      <aside className="col-right">
        <section className="step panel">
          <div className="step-scroll">
            <div className="step-top">
              <span className="step-no">
                第 {levelIndex + 1} / {CHALLENGES.length} 關
              </span>
              <span className={`pill sm ${solved.has(level.id) ? 'green' : 'pink'}`}>{solved.has(level.id) ? '已破解' : '挑戰中'}</span>
            </div>
            <div className="step-body rise" key={level.id}>
              <h2 className="step-title">{level.title}</h2>
              <div className="step-text">
                <p>{level.brief}</p>
              </div>

              <div className="idea green">
                <span className="idea-icon">
                  <IconTarget size={14} />
                </span>
                <div>
                  <span className="idea-label">目標</span>
                  {level.goal}
                </div>
              </div>

              {level.filter && (
                <div className="idea yellow">
                  <span className="idea-icon">
                    <IconBug size={14} />
                  </span>
                  <div>
                    <span className="idea-label">這一關的過濾規則</span>
                    {level.serverNote}
                  </div>
                </div>
              )}

              <div className="mission-input">
                <label htmlFor="lab-input">你要送出的內容</label>
                <textarea
                  id="lab-input"
                  ref={taRef}
                  className="field"
                  rows={3}
                  value={input}
                  spellCheck={false}
                  placeholder="輸入 payload，或點下面的範例…"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') send()
                  }}
                />
                <div className="chips">
                  {level.samples.map((s) => (
                    <button key={s.label} type="button" className="chip" title={s.note} onClick={() => setInput(s.code)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" className={`toggle${defended ? ' on' : ''}`} role="switch" aria-checked={defended} onClick={() => setDefended((v) => !v)}>
                <span className="toggle-track" />
                <span>
                  <span className="toggle-name">開啟網站防禦</span>
                  <span className="toggle-desc">輸出前先編碼，再送一次同樣的內容</span>
                </span>
              </button>

              <Result phase={phase} fired={state.fired} stolen={!!stolen} defended={!!shot?.defended} lesson={level.lesson} />

              <details className="more" open={showSolution} onToggle={(e) => setShowSolution((e.target as HTMLDetailsElement).open)}>
                <summary>
                  <IconSpark size={11} /> 卡住了？看一種解法
                </summary>
                <div className="code">
                  <div className="code-head">
                    <span>一種可行的解法</span>
                    <button type="button" className="code-fill" onClick={() => setInput(level.solution)}>
                      填入
                    </button>
                  </div>
                  <pre>{renderCode(level.solution, 'html')}</pre>
                </div>
              </details>
            </div>
          </div>

          <div className="step-nav">
            <div className="step-nav-row">
              <button type="button" className="key lg" onClick={clear} title="清除沙盒">
                <IconReplay size={14} /> 清除
              </button>
              <button type="button" className={`key lg step-next ${defended ? 'primary' : 'danger'}`} onClick={send} disabled={phase === 'flying' || phase === 'landed'}>
                <span>{defended ? '送出（防禦已開啟）' : '送出攻擊'}</span>
                <IconBolt size={15} />
              </button>
            </div>
            <div className="step-keys">
              <span className="kbd">Ctrl</span>
              <span className="kbd">Enter</span> 送出
            </div>
          </div>
        </section>

        <section className="learn panel">
          <h3>這裡是安全的</h3>
          <ul>
            <li className="got">
              <i>
                <IconCheck size={10} />
              </i>
              <span>程式只在隔離的 sandbox 裡執行</span>
            </li>
            <li className="got">
              <i>
                <IconCheck size={10} />
              </i>
              <span>所有對外連線都被 CSP 擋下、只做記錄</span>
            </li>
            <li className="got">
              <i>
                <IconCheck size={10} />
              </i>
              <span>cookie 是寫死的假資料</span>
            </li>
          </ul>
        </section>
      </aside>
    </>
  )
}

function Result({ phase, fired, stolen, defended, lesson }: { phase: Phase; fired: boolean; stolen: boolean; defended: boolean; lesson: string }) {
  if (phase === 'flying' || phase === 'landed') return <div className="result wait">封包飛過去了……</div>
  if (phase !== 'settled') return null
  if (fired)
    return (
      <div className="result bad">
        <b>
          <IconBolt size={14} /> 攻擊成功：你的程式碼執行了
        </b>
        <p>{stolen ? '而且 cookie 被送到了 evil.example。' : '程式跑起來了。試試看把 document.cookie 送出去。'}</p>
        <p className="result-lesson">{lesson}</p>
      </div>
    )
  if (defended)
    return (
      <div className="result good">
        <b>
          <IconShield size={14} /> 防禦成功：它只是一串文字
        </b>
        <p>同樣的內容，這次完全沒有執行。網站在輸出前做了編碼，瀏覽器把它當成文字顯示。</p>
      </div>
    )
  return (
    <div className="result idle">
      <b>沒有任何程式執行</b>
      <p>這次的輸入沒有被當成程式。換個寫法，或點上面的範例試試。</p>
    </div>
  )
}
