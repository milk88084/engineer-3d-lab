import type { ReactNode } from 'react'
import { IconDoc, IconUser } from '../../components/icons'
import { Win } from '../../real/panels'
import './dlv.css'

/* ═══════════════════════════════════════════════════════════════
   導入專案這一章共用的畫面：
     TalkWin   —— 和客戶的對話（左邊是客戶，右邊是你）
     BoardWin  —— 白板：把現在的流程一步一步貼出來，標出痛點
     DocWin    —— 一份文件：一段一段填上去（規格書、上線計畫）
     ScopeWin  —— 範圍三欄：這期做／下期做／不做
   ═══════════════════════════════════════════════════════════════ */

type Chip = 'pink' | 'lav' | 'green' | 'yellow'
type Tone = 'danger' | 'safe' | 'warn'

/* ───────── 對話 ───────── */

export interface TalkMsg {
  /** client：客戶；me：你（工程師）；note：旁邊的小註解 */
  who: 'client' | 'me' | 'note'
  text: ReactNode
  tone?: Tone
  typing?: boolean
}

export function TalkWin({
  title = '需求訪談',
  chip,
  chipTone = 'yellow',
  msgs,
  client = '客戶',
  port,
  portSide = 'right',
  portAt = 0.5,
}: {
  title?: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  msgs: TalkMsg[]
  /** 客戶那一側的名牌 */
  client?: string
  port?: string
  portSide?: 'left' | 'right'
  portAt?: number
}) {
  return (
    <Win title={title} icon={<IconUser size={14} />} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <div className="dv-talk">
        {msgs.map((m, i) => (
          <div key={i} className={`dv-msg dv-m-${m.who}${m.tone ? ` ${m.tone}` : ''}`}>
            {m.who !== 'note' && <span className="dv-who">{m.who === 'client' ? client : '你'}</span>}
            <div className="dv-bubble">
              {m.text}
              {m.typing && <i className="dv-caret" />}
            </div>
          </div>
        ))}
      </div>
    </Win>
  )
}

/* ───────── 白板 ───────── */

export interface BoardStep {
  id: string
  /** 這一步在做什麼 */
  text: ReactNode
  /** 誰在做 */
  who?: ReactNode
  /** 花多久（量出來之後才顯示） */
  time?: ReactNode
  /** pain：痛點；ok：沒問題；odd：例外 */
  mark?: 'pain' | 'ok' | 'odd'
  fresh?: boolean
}

export function BoardWin({
  title = '白板',
  chip,
  chipTone = 'lav',
  steps,
  foot,
  side,
  port,
  portSide = 'left',
  portAt = 0.5,
}: {
  title?: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  steps: BoardStep[]
  /** 白板下方的一行結論 */
  foot?: ReactNode
  /** 白板右下角貼的「例外」便條 */
  side?: ReactNode
  port?: string
  portSide?: 'left' | 'right'
  portAt?: number
}) {
  return (
    <Win title={title} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <div className="dv-board">
        <ol className="dv-steps">
          {steps.map((s, i) => (
            <li key={s.id} className={`dv-step${s.mark ? ` ${s.mark}` : ''}${s.fresh ? ' fresh' : ''}`}>
              <i>{i + 1}</i>
              <div>
                <b>{s.text}</b>
                {s.who && <span>{s.who}</span>}
              </div>
              {s.time && <em>{s.time}</em>}
            </li>
          ))}
        </ol>
        {side && <div className="dv-sticky">{side}</div>}
        {foot && <div className="dv-board-foot">{foot}</div>}
      </div>
    </Win>
  )
}

/* ───────── 文件（規格書、上線計畫） ───────── */

export interface DocRow {
  k: ReactNode
  v: ReactNode
  tone?: Tone
  fresh?: boolean
  /** 被劃掉的舊寫法 */
  old?: ReactNode
}

export interface DocPart {
  id: string
  label: ReactNode
  rows: DocRow[]
  /** 還沒寫到：只顯示標題和「待填」 */
  wait?: boolean
}

export function DocWin({
  title,
  chip,
  chipTone = 'green',
  parts,
  port,
  portSide = 'left',
  portAt = 0.5,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  parts: DocPart[]
  port?: string
  portSide?: 'left' | 'right'
  portAt?: number
}) {
  return (
    <Win title={title} icon={<IconDoc size={14} />} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <div className="dv-doc">
        {parts.map((p) => (
          <section key={p.id} className={`dv-part${p.wait ? ' wait' : ''}`}>
            <h6>{p.label}</h6>
            {p.wait ? (
              <p className="dv-wait">（待填）</p>
            ) : (
              p.rows.map((r, i) => (
                <div key={i} className={`dv-row${r.tone ? ` ${r.tone}` : ''}${r.fresh ? ' fresh' : ''}`}>
                  <b>{r.k}</b>
                  <span>
                    {r.old && <s>{r.old}</s>}
                    {r.v}
                  </span>
                </div>
              ))
            )}
          </section>
        ))}
      </div>
    </Win>
  )
}

/* ───────── 範圍三欄 ───────── */

export interface ScopeCol {
  id: 'now' | 'later' | 'no'
  label: ReactNode
  items: { text: ReactNode; fresh?: boolean }[]
}

export function ScopeWin({ cols, foot, port, portAt = 0.5 }: { cols: ScopeCol[]; foot?: ReactNode; port?: string; portAt?: number }) {
  return (
    <Win title="範圍：這次做到哪裡" chip="雙方簽名確認" chipTone="yellow" port={port} portAt={portAt}>
      <div className="dv-scope-wrap">
        <div className="dv-scope">
          {cols.map((c) => (
            <section key={c.id} className={`dv-col ${c.id}`}>
              <h6>{c.label}</h6>
              <ul>
                {c.items.map((it, i) => (
                  <li key={i} className={it.fresh ? 'fresh' : undefined}>
                    {it.text}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {foot && <div className="dv-board-foot">{foot}</div>}
      </div>
    </Win>
  )
}

/** 一塊小卡：說明一個詞（白話翻譯） */
export function Gloss({ term, children, tone }: { term: ReactNode; children: ReactNode; tone?: 'blue' | 'yellow' | 'green' | 'pink' }) {
  return (
    <div className={`dv-gloss${tone ? ` ${tone}` : ''}`}>
      <b>{term}</b>
      <span>{children}</span>
    </div>
  )
}
