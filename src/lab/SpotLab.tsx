import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { renderCode } from '../components/CodeBlock'
import type { CodeLang } from '../components/CodeBlock'
import { IconArrowLeft, IconArrowRight, IconCheck, IconReplay, IconTarget } from '../components/icons'
import { markDone } from '../course/progress'
import '../lesson/sim.css'
import { Win } from '../real/panels'
import { Column, Scene, Stack } from '../scene/Scene'
import type { ColumnItem, SceneFlow, SceneNode } from '../scene/Scene'
import type { CanvasLink } from '../scene/SceneCanvas'
import { useRunClock } from '../scene/useTimeline'
import './spotlab.css'

/* ═══════════════════════════════════════════════════════════════
   「找出問題 → 選對處理方式」的實驗室外框。
   部署前資安檢查、抓出 AI 的錯都是這個形式：
     左邊：要檢查的東西（設定檔、AI 的產出），每一行都可以點
     右邊：你的判斷——先點出哪一行有問題，再選怎麼處理
     下方：題目分頁、進度、失誤次數
   每一題的內容由使用的那一課提供（SpotCase）。
   ═══════════════════════════════════════════════════════════════ */

export interface SpotRow {
  /** 這一行的 id：點錯時用它找對應的提示；正確答案也是用 id 比對 */
  id?: string
  text: string
  /** 縮排層級（文字模式） */
  dim?: boolean
}

export interface SpotOption {
  id: string
  text: ReactNode
  ok: boolean
  /** 選了之後的說明 */
  why: ReactNode
}

export interface SpotCase {
  id: string
  /** 下方分頁上的短名稱 */
  tab: string
  /** 題目標題 */
  title: string
  /** 一兩句說明（下方旁白） */
  brief: ReactNode
  /** 左邊要檢查的東西 */
  doc: { title: ReactNode; chip?: ReactNode; chipTone?: 'pink' | 'lav' | 'green' | 'yellow'; lang?: CodeLang; kind?: 'code' | 'text'; rows: SpotRow[] }
  /** 有問題的那一行（id） */
  answer: string
  /** 找到時的說明：這一行哪裡有問題 */
  found: ReactNode
  /** 點錯了的提示（依 id）；沒列到的用 missDefault */
  miss?: Record<string, ReactNode>
  missDefault?: ReactNode
  /** 找到之後要回答的問題 */
  ask: ReactNode
  options: SpotOption[]
  /** 解完之後的一句話 */
  takeaway: ReactNode
  /** 左下的參考資料（原始資料、規格），用來對照；沒有就不顯示 */
  refer?: { title: ReactNode; chip?: ReactNode; body: ReactNode; grow?: number }
  /** 3D 舞台：這一題的節點狀態 */
  scene: (s: { found: boolean; solved: boolean }) => { nodes: Record<string, Partial<Pick<SceneNode, 'tone' | 'busy' | 'badge'>>>; links?: CanvasLink[]; flows?: SceneFlow[] }
}

interface CaseState {
  found: boolean
  /** 最後點錯的那一行 */
  wrongRow: number | null
  /** 選過的選項 */
  tried: string[]
  solved: boolean
}

const EMPTY: CaseState = { found: false, wrongRow: null, tried: [], solved: false }

function loadSolved(key: string): string[] {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const v = JSON.parse(raw) as unknown
      if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string')
    }
  } catch {
    /* 讀不到就從頭開始 */
  }
  return []
}

export function SpotLab({
  labId,
  title,
  cast,
  cases,
  cols = [0.45, 0.16, 0.39],
  doneLink,
}: {
  labId: string
  title: string
  cast: SceneNode[]
  cases: SpotCase[]
  cols?: [number, number, number]
  /** 全部完成後的按鈕 */
  doneLink: { label: string; to: string }
}) {
  const storeKey = `spotlab-${labId}-v1`
  const [idx, setIdx] = useState(0)
  const [states, setStates] = useState<Record<string, CaseState>>(() => {
    const solved = loadSolved(storeKey)
    return Object.fromEntries(solved.map((id) => [id, { ...EMPTY, found: true, solved: true }]))
  })
  const [mistakes, setMistakes] = useState(0)
  const clock = useRunClock()
  const c = cases[idx]
  const st = states[c.id] ?? EMPTY
  const solvedCount = cases.filter((x) => states[x.id]?.solved).length
  const allDone = solvedCount === cases.length

  useEffect(() => {
    const ids = cases.filter((x) => states[x.id]?.solved).map((x) => x.id)
    try {
      localStorage.setItem(storeKey, JSON.stringify(ids))
    } catch {
      /* 存不了也沒關係 */
    }
    if (ids.length === cases.length) markDone(labId)
  }, [states, cases, storeKey, labId])

  const patch = (p: Partial<CaseState>) => setStates((s) => ({ ...s, [c.id]: { ...(s[c.id] ?? EMPTY), ...p } }))

  const pickRow = (i: number) => {
    if (st.found) return
    const row = c.doc.rows[i]
    if (row.id === c.answer) {
      patch({ found: true, wrongRow: null })
      clock.start()
    } else {
      patch({ wrongRow: i })
      setMistakes((m) => m + 1)
    }
  }

  const pickOption = (o: SpotOption) => {
    if (st.solved || st.tried.includes(o.id)) return
    patch({ tried: [...st.tried, o.id], solved: o.ok })
    if (o.ok) clock.start()
    else setMistakes((m) => m + 1)
  }

  const go = (i: number) => {
    setIdx(Math.max(0, Math.min(cases.length - 1, i)))
    clock.clear()
  }

  const reset = () => {
    setStates({})
    setMistakes(0)
    setIdx(0)
    clock.clear()
  }

  const wrong = st.wrongRow !== null ? c.doc.rows[st.wrongRow] : null
  const missText = wrong ? ((wrong.id && c.miss?.[wrong.id]) ?? c.missDefault ?? '這一行沒有問題，再看看別的地方。') : null
  const chosen = st.tried.length ? c.options.find((o) => o.id === st.tried[st.tried.length - 1]) : undefined
  const sc = c.scene({ found: st.found, solved: st.solved })

  const nodes: SceneNode[] = cast.map((n) => ({ ...n, ...(sc.nodes[n.id] ?? {}), show: n.id in sc.nodes }))

  const doc = (
    <Win title={c.doc.title} chip={c.doc.chip} chipTone={c.doc.chipTone} port="doc" portSide="right" portAt={0.3}>
      <div className={`sl-doc ${c.doc.kind ?? 'code'}`} key={c.id}>
        {c.doc.rows.map((r, i) => {
          const isAnswer = st.found && r.id === c.answer
          const isWrong = st.wrongRow === i && !st.found
          return (
            <button
              type="button"
              key={i}
              className={`sl-row${isAnswer ? ' hit' : ''}${isWrong ? ' miss' : ''}${r.dim ? ' dim' : ''}${st.found ? ' locked' : ''}`}
              onClick={() => pickRow(i)}
              aria-label={`第 ${i + 1} 行`}
            >
              {(c.doc.kind ?? 'code') === 'code' && <span className="sl-no">{i + 1}</span>}
              <span className="sl-text">{r.text ? renderCode(r.text, c.doc.lang ?? 'text') : ' '}</span>
            </button>
          )
        })}
      </div>
    </Win>
  )

  const judge = (
    <Win title="你的判斷" icon={<IconTarget size={14} />} chip={st.solved ? '完成' : st.found ? '第 2 步' : '第 1 步'} chipTone={st.solved ? 'green' : 'yellow'} port="judge" portAt={0.25}>
      <div className="sl-judge" key={c.id}>
        <section className={`sl-step${st.found ? ' done' : ' now'}`}>
          <h5>
            <i>{st.found ? <IconCheck size={10} /> : 1}</i>
            找出有問題的地方
          </h5>
          {!st.found && !missText && <p className="sl-hint">點左邊你覺得有問題的那一行。</p>}
          {!st.found && missText && (
            <p className="sl-fb miss" key={st.wrongRow}>
              {missText}
            </p>
          )}
          {st.found && <p className="sl-fb found">{c.found}</p>}
        </section>

        <section className={`sl-step${st.solved ? ' done' : st.found ? ' now' : ' todo'}`}>
          <h5>
            <i>{st.solved ? <IconCheck size={10} /> : 2}</i>
            {c.ask}
          </h5>
          {st.found && (
            <div className="sl-opts">
              {c.options.map((o) => {
                const tried = st.tried.includes(o.id)
                return (
                  <button
                    type="button"
                    key={o.id}
                    className={`sl-opt${tried ? (o.ok ? ' ok' : ' bad') : ''}`}
                    disabled={st.solved || tried}
                    onClick={() => pickOption(o)}
                  >
                    <i>{tried ? (o.ok ? '✓' : '✕') : ''}</i>
                    <span>{o.text}</span>
                  </button>
                )
              })}
            </div>
          )}
          {chosen && (
            <p className={`sl-fb ${chosen.ok ? 'found' : 'miss'}`} key={chosen.id}>
              {chosen.why}
            </p>
          )}
        </section>

        {st.solved && (
          <div className="sl-take">
            <b>記住這一條</b>
            {c.takeaway}
          </div>
        )}
      </div>
    </Win>
  )

  // 左邊：AI 的產出（上）＋對照用的原始資料（下）；右邊整欄留給判斷
  const left: ColumnItem[] = [
    { id: `doc-${c.id}`, grow: 1.2, node: doc },
    ...(c.refer ? [{ id: `refer-${c.id}`, grow: c.refer.grow ?? 0.8, node: <Win title={c.refer.title} chip={c.refer.chip ?? '參考'} chipTone="lav">{c.refer.body}</Win> }] : []),
  ]

  const nextUnsolved = cases.findIndex((x, i) => i > idx && !states[x.id]?.solved)

  return (
    <div className="sim sl">
      <div className="sim-stage">
        <Scene
          sceneKey={`${labId}-${c.id}-${st.found}-${st.solved}`}
          cols={cols}
          nodes={nodes}
          flows={sc.flows}
          links={sc.links}
          time={clock.time}
          ariaLabel={`${title}：${c.title}`}
          left={<Column items={left} />}
          right={<Stack items={[{ id: 'judge', node: judge }]} />}
        />
      </div>

      <div className="sim-bar panel">
        <ol className="sim-line" aria-label="題目">
          {cases.map((x, i) => {
            const done = states[x.id]?.solved
            return (
              <li key={x.id} className={`${done ? 'past' : ''}${i === idx ? 'now' : ''}`}>
                <button type="button" onClick={() => go(i)} aria-current={i === idx ? 'step' : undefined} title={x.title}>
                  <i>{done && <IconCheck size={9} />}</i>
                  <span>{x.tab}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="sim-row">
          <button type="button" className="key lg icon" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="上一題" title="上一題">
            <IconArrowLeft size={15} />
          </button>

          <div className="sim-say" key={c.id} aria-live="polite">
            <h2>
              第 {idx + 1} 題：{c.title}
            </h2>
            <p>{c.brief}</p>
          </div>

          <div className="sim-tools sl-score">
            <span className={`pill sm ${allDone ? 'green' : 'yellow'}`}>
              完成 {solvedCount} / {cases.length}
            </span>
            <span className={`pill sm ${mistakes ? 'pink' : 'lav'}`}>失誤 {mistakes} 次</span>
            <button type="button" className="key sm" onClick={reset} title="清除作答，從第一題重新開始">
              <IconReplay size={13} /> 重來
            </button>
          </div>

          {allDone ? (
            <Link to={doneLink.to} className="key primary lg sim-next">
              <span>{doneLink.label}</span>
              <IconArrowRight size={15} />
            </Link>
          ) : (
            <button
              type="button"
              className="key primary lg sim-next"
              onClick={() => go(nextUnsolved !== -1 ? nextUnsolved : cases.findIndex((x) => !states[x.id]?.solved))}
              disabled={!st.solved}
              title={st.solved ? '下一題' : '先完成這一題'}
            >
              <span>{st.solved ? '下一題' : '完成這題後繼續'}</span>
              <IconArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
