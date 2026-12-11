import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowRight, IconCheck, IconGauge, IconPause, IconPlay } from '../../../components/icons'
import { markDone } from '../../../course/progress'
import '../../../lesson/sim.css'
import { Browser } from '../../../real/Browser'
import type { UrlPart } from '../../../real/Browser'
import { Column, Scene, Stack } from '../../../scene/Scene'
import type { SceneFlow, SceneNode } from '../../../scene/Scene'
import { useRunClock } from '../../../scene/useTimeline'
import { DevToolsWin, RenderingDrawer } from '../rdt'
import { ShopPage } from '../shop'
import { FRAME_BUDGET, PROPS, TIER_INFO, frameTasks } from './triggerData'
import type { FrameTask, PropSpec, Tier } from './triggerData'
import './renderlab.css'

/* ═══════════════════════════════════════════════════════════════
   渲染成本實驗：選一個 CSS 屬性，喵喵商店的頁面就真的用它跑動畫。
   Paint flashing 會標出每一幀被重畫的地方，Layer borders 標出獨立的圖層，
   右邊的 Performance 面板列出每一幀要做哪些工作。
   ═══════════════════════════════════════════════════════════════ */

const TIERS: Tier[] = ['cheap', 'mid', 'expensive']
const SHOP_URL: UrlPart[] = [
  ['shop.example', 'host'],
  ['/', 'path'],
]
const COLS: [number, number, number] = [0.43, 0.16, 0.41]
const LAP = 1.25

const STAGES: { id: 'style' | 'layout' | 'paint' | 'composite'; label: string }[] = [
  { id: 'style', label: 'Style' },
  { id: 'layout', label: 'Layout' },
  { id: 'paint', label: 'Paint' },
  { id: 'composite', label: 'Composite' },
]

const sum = (ts: FrameTask[]) => ts.reduce((s, t) => s + t.ms, 0)

/* ───────── 右邊：Performance 面板 ───────── */

/** 幾乎一樣、帶一點抖動的連續幀（看起來像真的錄製）。
 *  同一組幀畫兩次、往左捲一半，接起來才不會斷。 */
const FRAME_COUNT = 32
function FramesTrack({ main, comp }: { main: FrameTask[]; comp: FrameTask[] }) {
  const all = [...main, ...comp]
  const max = 26
  const bars = Array.from({ length: FRAME_COUNT * 2 }, (_, i) => {
    const k = i % FRAME_COUNT
    const jitter = 0.88 + ((k * 37) % 11) / 40
    return (
      <span className="rl-fbar" key={i}>
        {all.map((t) => (
          <i key={t.name} className={t.stage} style={{ height: `${Math.max(5, ((t.ms * jitter) / max) * 100)}%` }} />
        ))}
      </span>
    )
  })
  return (
    <div className="rl-frames">
      <span className="rl-frames-label">Frames</span>
      <div className="rl-frames-strip">
        <div className="rl-frames-move">{bars}</div>
        <i className="rl-budget" style={{ bottom: `${(FRAME_BUDGET / max) * 100}%` }}>
          <span>16.7 ms</span>
        </i>
      </div>
    </div>
  )
}

function ThreadTrack({ label, tasks, empty }: { label: string; tasks: FrameTask[]; empty?: string }) {
  const px = 100 / 26 // 寬度百分比 / 毫秒（整條代表 26 ms）
  return (
    <div className="rl-thread">
      <div className="rl-thread-head">
        <span>{label}</span>
        <em>{tasks.length ? tasks.map((t) => `${t.name} ${t.ms.toFixed(1)} ms`).join(' · ') : empty}</em>
      </div>
      <div className="rl-thread-track">
        {tasks.map((t, i) => (
          <i key={t.name} className={`rl-task ${t.stage}`} style={{ width: `${Math.max(0.8, t.ms * px)}%`, animationDelay: `${i * 0.08}s` }} />
        ))}
        <b className="rl-budget-line" style={{ left: `${FRAME_BUDGET * px}%` }} />
      </div>
    </div>
  )
}

function PerfRecording({ prop, heavy, playing, flashOn, layersOn, onToggle }: { prop: PropSpec; heavy: boolean; playing: boolean; flashOn: boolean; layersOn: boolean; onToggle: (label: string) => void }) {
  const { main, comp } = frameTasks(prop, heavy)
  const frame = sum(main) + sum(comp)
  const fps = Math.min(60, Math.round(1000 / Math.max(FRAME_BUDGET, frame)))
  return (
    <div className="rl-perf" key={`${prop.id}-${heavy}`}>
      <div className="rd-perf-head">
        <span className={`rd-rec${playing ? ' on' : ''}`} />
        {playing ? '錄製中：動畫的每一幀' : '已暫停'}
        <span className="rd-note">數字為示範{heavy ? '（模擬複雜頁面）' : ''}</span>
      </div>
      <FramesTrack main={main} comp={comp} />
      <div className="rl-threads">
        <ThreadTrack label="Main 主執行緒" tasks={main} empty="沒事做：整段動畫交給合成器" />
        <ThreadTrack label="Compositor / GPU" tasks={comp} />
      </div>
      <div className="rl-stagechips">
        {STAGES.map((s) => {
          const on = s.id === 'composite' || (s.id === 'style' ? prop.tier !== 'cheap' : prop.stages.includes(s.id))
          return (
            <span key={s.id} className={`rl-stage ${on ? s.id : 'skip'}`}>
              {on ? <IconCheck size={10} /> : null}
              {s.label}
              {!on && <em>略過</em>}
            </span>
          )
        })}
        <span className={`rl-fps${fps < 60 ? ' bad' : ''}`}>
          一幀 {frame.toFixed(1)} ms → <b>{fps} fps</b>
        </span>
      </div>
      <RenderingDrawer
        onToggle={onToggle}
        items={[
          { label: 'Paint flashing', on: flashOn },
          { label: 'Layer borders', on: layersOn },
        ]}
      />
    </div>
  )
}

/* ───────── 頁面上的 Frame Rendering Stats ───────── */

function FpsHud({ fps, playing }: { fps: number; playing: boolean }) {
  const bars = Array.from({ length: 18 }, (_, i) => (fps >= 60 ? 0.92 + ((i * 7) % 5) / 60 : fps / 60 + (((i * 13) % 7) - 3) / 40))
  return (
    <div className={`rl-hud${fps < 60 ? ' bad' : ''}`} aria-label={`畫面更新率 ${fps} fps`}>
      <span>Frame Rate</span>
      <b>{playing ? fps : '—'} fps</b>
      <div className="rl-hud-bars">
        {bars.map((h, i) => (
          <i key={i} style={{ height: `${Math.max(10, Math.min(100, h * 100))}%` }} />
        ))}
      </div>
    </div>
  )
}

/* ───────── 實驗室 ───────── */

export function RenderLab() {
  const [propId, setPropId] = useState('transform')
  const prop = PROPS.find((p) => p.id === propId) ?? PROPS[0]
  const [tried, setTried] = useState<Set<Tier>>(() => new Set<Tier>(['cheap']))
  const [playing, setPlaying] = useState(true)
  const [heavy, setHeavy] = useState(false)
  const [flashOn, setFlashOn] = useState(true)
  const [layersOn, setLayersOn] = useState(true)
  const clock = useRunClock()
  const { start } = clock

  useEffect(() => {
    start()
  }, [start])

  // 每一圈送一個封包給 GPU；跑完一圈就重新開始
  const lap = clock.at(LAP)
  useEffect(() => {
    if (lap) start()
  }, [lap, start])

  useEffect(() => {
    if (tried.size === TIERS.length) markDone('lab-render')
  }, [tried])

  const pick = (p: PropSpec) => {
    setPropId(p.id)
    setPlaying(true)
    setTried((prev) => (prev.has(p.tier) ? prev : new Set(prev).add(p.tier)))
  }

  const { main, comp } = frameTasks(prop, heavy)
  const fps = Math.min(60, Math.round(1000 / Math.max(FRAME_BUDGET, sum(main) + sum(comp))))
  const cheap = prop.tier === 'cheap'

  const nodes = useMemo<SceneNode[]>(
    () => [
      {
        id: 'gpu',
        kind: 'gpu',
        name: 'GPU 顯示卡',
        at: [0.5, 0.56],
        info: '每一幀最後都由 GPU 把圖層疊成畫面。transform、opacity 的動畫整段在這裡完成，主執行緒不用動。',
        busy: playing,
        badge: playing ? { text: cheap ? '只移動圖層' : '收到新的繪圖指令', tone: cheap ? 'green' : prop.tier === 'mid' ? 'yellow' : 'pink' } : null,
      },
    ],
    [playing, cheap, prop.tier],
  )

  const flows: SceneFlow[] = playing
    ? [
        {
          id: `f${clock.run}`,
          from: 'browser',
          to: 'gpu',
          token: cheap ? 'frame' : 'layers',
          label: cheap ? '圖層的新位置' : prop.tier === 'mid' ? '重畫後的內容' : '重排 + 重畫後的內容',
          start: 0.05,
          end: 0.95,
        },
      ]
    : []

  return (
    <div className="sim rl">
      <div className="sim-stage">
        <Scene
          sceneKey={`render-lab-${prop.id}`}
          cols={COLS}
          nodes={nodes}
          flows={flows}
          links={[{ from: 'browser', to: 'gpu' }]}
          time={clock.time}
          ariaLabel="渲染成本實驗"
          left={
            <Stack
              items={[
                {
                  id: 'browser',
                  node: (
                    <Browser
                      who="other"
                      owner="你的瀏覽器"
                      scope="you"
                      port="browser"
                      portY={0.42}
                      site="shop"
                      tab="喵喵商店"
                      url={SHOP_URL}
                      cookie={null}
                      note={
                        <>
                          <FpsHud fps={fps} playing={playing} />
                          <div className="rl-css" key={prop.id}>
                            <span>正在播放的動畫</span>
                            <code>
                              {prop.target} {'{'} {prop.css} {'}'}
                            </code>
                          </div>
                        </>
                      }
                    >
                      <ShopPage
                        stage="done"
                        plain
                        measure={false}
                        live={{
                          anim: playing ? prop.id : null,
                          target: prop.target,
                          flicker: playing && flashOn ? prop.repaint : [],
                          layer: playing && layersOn && cheap ? prop.target : null,
                        }}
                      />
                    </Browser>
                  ),
                },
              ]}
            />
          }
          right={
            <Column
              items={[
                {
                  id: 'dt',
                  node: (
                    <DevToolsWin tab="Performance">
                      <PerfRecording
                        prop={prop}
                        heavy={heavy}
                        playing={playing}
                        flashOn={flashOn}
                        layersOn={layersOn}
                        onToggle={(label) => (label === 'Paint flashing' ? setFlashOn((v) => !v) : setLayersOn((v) => !v))}
                      />
                    </DevToolsWin>
                  ),
                },
              ]}
            />
          }
        />
      </div>

      <div className="sim-bar panel rl-bar">
        <div className="rl-picks" role="group" aria-label="選一個 CSS 屬性來做動畫">
          {TIERS.map((tr) => (
            <div className={`rl-group ${TIER_INFO[tr].tone}`} key={tr}>
              <span className="rl-group-label">
                <i />
                {TIER_INFO[tr].label}
                <em>{TIER_INFO[tr].desc}</em>
              </span>
              <div className="rl-chips">
                {PROPS.filter((p) => p.tier === tr).map((p) => (
                  <button key={p.id} type="button" className={`key sm${p.id === propId ? ' primary' : ''}`} onClick={() => pick(p)} aria-pressed={p.id === propId}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="sim-row">
          <button type="button" className="key lg icon" onClick={() => setPlaying((v) => !v)} aria-label={playing ? '暫停動畫' : '播放動畫'} title={playing ? '暫停動畫' : '播放動畫'}>
            {playing ? <IconPause size={15} /> : <IconPlay size={15} />}
          </button>

          <div className="sim-say" key={prop.id} aria-live="polite">
            <h2>
              <code>{prop.label}</code>
              <span className={`pill sm ${TIER_INFO[prop.tier].tone}`}>
                {TIER_INFO[prop.tier].label} · {TIER_INFO[prop.tier].desc}
              </span>
            </h2>
            <p>{prop.blurb}</p>
          </div>

          <div className="sim-tools">
            {/* 簡單頁面上連 width 都還有 60fps；選到昂貴屬性時提醒去開「複雜頁面」 */}
            <button
              type="button"
              className={`key sm${heavy ? ' on' : ''}${!heavy && prop.tier === 'expensive' ? ' rl-nudge' : ''}`}
              onClick={() => setHeavy((v) => !v)}
              aria-pressed={heavy}
              title="模擬一個有上千個元素的頁面"
            >
              <IconGauge size={13} /> {heavy ? '複雜頁面：開' : '複雜頁面：關'}
            </button>
            <span className="rl-tried" aria-label="三種成本試過了沒">
              {TIERS.map((tr) => (
                <i key={tr} className={tried.has(tr) ? `got ${TIER_INFO[tr].tone}` : ''} title={`${TIER_INFO[tr].label}：${TIER_INFO[tr].desc}`}>
                  {tried.has(tr) && <IconCheck size={9} />}
                </i>
              ))}
              三種都試試
            </span>
          </div>

          <Link to="/notes/notes-render" className="key primary lg sim-next">
            <span>看速查表</span>
            <IconArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  )
}
