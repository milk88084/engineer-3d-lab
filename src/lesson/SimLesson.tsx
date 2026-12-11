import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowLeft, IconArrowRight, IconCheck, IconPause, IconPlay, IconReplay } from '../components/icons'
import { markDone } from '../course/progress'
import { Scene } from '../scene/Scene'
import type { CursorSpec, SceneFlow, SceneNode } from '../scene/Scene'
import type { CanvasLink } from '../scene/SceneCanvas'
import { useBeatClock } from '../scene/useTimeline'
import type { Timeline } from '../scene/useTimeline'
import './sim.css'

/* ═══════════════════════════════════════════════════════════════
   課程：一段「實際操作的重播」。

   畫面上是真實樣子的瀏覽器、伺服器程式、終端機；一堂課切成幾幕，
   每一幕的畫面是時間的函式（scene(t)）——游標自己移動、打字、按下按鈕，
   封包飛向黏土伺服器，再把結果帶回來。下方只有一條簡短的旁白。
   ═══════════════════════════════════════════════════════════════ */

export interface BeatScene {
  /** 左欄：通常是 <Stack>（瀏覽器視窗） */
  left: ReactNode
  /** 右欄：通常是 <Column>（伺服器程式、資料表、終端機） */
  right: ReactNode
  cols?: [number, number, number]
  /** 這一幕出現在場上的 3D 節點與它們的狀態（沒列出的不顯示） */
  nodes: Record<string, Partial<Pick<SceneNode, 'tone' | 'busy' | 'badge' | 'at' | 'name'>>>
  flows?: SceneFlow[]
  links?: CanvasLink[]
  cursor?: CursorSpec | null
  overlay?: ReactNode
}

export interface Beat {
  id: string
  /** 時間軸上的短標籤 */
  label: string
  title: string
  /** 一兩句旁白 */
  text: ReactNode
  /** 這一幕的動畫長度（秒） */
  duration: number
  hold?: number
  scene: (t: Timeline) => BeatScene
}

export interface SimLessonData {
  id: string
  title: string
  /** 所有會出場的 3D 節點（位置是預設值，每一幕可以覆寫） */
  cast: SceneNode[]
  beats: Beat[]
  /** 看完之後去哪裡 */
  next?: { label: string; to: string }
}

export function SimLesson({ data }: { data: SimLessonData }) {
  const clock = useBeatClock(data.beats)
  const beat = data.beats[clock.index]
  const scene = beat.scene(clock)
  const isLast = clock.index === clock.count - 1
  const nextBeat = data.beats[clock.index + 1]

  const nodes: SceneNode[] = data.cast.map((n) => {
    const st = scene.nodes[n.id]
    return st ? { ...n, ...st, show: true } : { ...n, show: false, badge: null }
  })

  // 看到最後一幕播完 → 記錄這一課已完成
  useEffect(() => {
    if (isLast && clock.done) markDone(data.id)
  }, [isLast, clock.done, data.id])

  // 鍵盤：← → 換幕、R 重播、Space 自動播放
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        clock.next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        clock.prev()
      } else if (e.key === 'r' || e.key === 'R') {
        clock.replay()
      } else if (e.key === ' ') {
        e.preventDefault()
        clock.toggleAuto()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clock])

  return (
    <div className="sim">
      <div className="sim-stage">
        <Scene
          sceneKey={beat.id}
          left={scene.left}
          right={scene.right}
          cols={scene.cols}
          nodes={nodes}
          flows={scene.flows}
          links={scene.links}
          time={clock.time}
          cursor={scene.cursor}
          overlay={scene.overlay}
          ariaLabel={`${data.title}：${beat.title}`}
        />
      </div>

      <div className="sim-bar panel">
        <ol className="sim-line" aria-label="這堂課的段落">
          {data.beats.map((b, i) => (
            <li key={b.id} className={`${i < clock.index ? 'past' : ''}${i === clock.index ? 'now' : ''}`}>
              <button type="button" onClick={() => clock.go(i)} aria-current={i === clock.index ? 'step' : undefined} title={b.title}>
                <i>{i < clock.index && <IconCheck size={9} />}</i>
                <span>{b.label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="sim-row">
          <button type="button" className="key lg icon" onClick={clock.prev} disabled={clock.index === 0} aria-label="上一段" title="上一段（←）">
            <IconArrowLeft size={15} />
          </button>

          <div className="sim-say" key={beat.id} aria-live="polite">
            <h2>{beat.title}</h2>
            <p>{beat.text}</p>
          </div>

          <div className="sim-tools">
            <button type="button" className="key sm" onClick={clock.replay} title="重播這一段（R）">
              <IconReplay size={13} /> 重播
            </button>
            <button type="button" className={`key sm${clock.auto ? ' on' : ''}`} onClick={clock.toggleAuto} title="自動播放（Space）">
              {clock.auto ? <IconPause size={13} /> : <IconPlay size={13} />}
              {clock.auto ? '暫停' : '自動'}
            </button>
          </div>

          {isLast ? (
            data.next ? (
              <Link to={data.next.to} className="key primary lg sim-next">
                <span>{data.next.label}</span>
                <IconArrowRight size={15} />
              </Link>
            ) : (
              <button type="button" className="key primary lg sim-next" onClick={() => clock.go(0)}>
                <span>從頭再看一次</span>
                <IconReplay size={14} />
              </button>
            )
          ) : (
            <button type="button" className="key primary lg sim-next" onClick={clock.next} title="下一段（→）">
              <span>接下來：{nextBeat?.label}</span>
              <IconArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
