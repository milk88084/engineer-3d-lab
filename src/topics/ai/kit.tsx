import type { ReactNode } from 'react'
import { Win } from '../../real/panels'
import { Chat } from '../../real/ops'
import type { ChatMsg } from '../../real/ops'
import './ai.css'

/* ═══════════════════════════════════════════════════════════════
   AI 章節共用的畫面：
     AgentWin   —— 左邊：和 AI Agent 的對話視窗
     ContextWin —— Agent 這一刻「看得到」的東西（context）：一塊一塊疊起來
     ToolsWin   —— Agent 接上了哪些工具（內建 / MCP）
   ═══════════════════════════════════════════════════════════════ */

export function BotIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 4v4M9 13v1M15 13v1" />
    </svg>
  )
}

export function AgentWin({
  msgs,
  input,
  focus,
  title = 'AI Agent',
  chip = '對話',
  chipTone = 'lav',
  port = 'chat',
  portAt = 0.5,
  placeholder,
  empty,
}: {
  msgs: ChatMsg[]
  input?: string
  focus?: boolean
  title?: ReactNode
  chip?: ReactNode
  chipTone?: 'pink' | 'lav' | 'green' | 'yellow'
  port?: string
  portAt?: number
  placeholder?: string
  empty?: ReactNode
}) {
  return (
    <div className="ai-left">
      <Win title={title} icon={<BotIcon />} chip={chip} chipTone={chipTone} port={port} portSide="right" portAt={portAt}>
        <Chat msgs={msgs} input={input ?? ''} inputFocus={focus} cur="chat" placeholder={placeholder} empty={empty} />
      </Win>
    </div>
  )
}

/* ───────── Context：Agent 這一刻看得到什麼 ───────── */

export interface CtxBlock {
  id: string
  label: ReactNode
  /** 右邊的小字（例如「每次都在」） */
  note?: ReactNode
  /** sys：系統設定；rule：專案規則；index：Skill 清單；prompt：你說的話；skill：載入的 Skill；tool：工具結果；doc：文件段落 */
  kind: 'sys' | 'rule' | 'index' | 'prompt' | 'skill' | 'tool' | 'doc' | 'bad'
  /** 佔了多少空間（0~1），畫成長條 */
  size: number
  fresh?: boolean
  /** 被清掉了（新的對話） */
  gone?: boolean
}

export function ContextWin({
  blocks,
  title = 'Agent 看得到的東西（context）',
  chip = '這一次對話',
  port = 'ctx',
  portAt = 0.3,
  foot,
}: {
  blocks: CtxBlock[]
  title?: ReactNode
  chip?: ReactNode
  port?: string
  portAt?: number
  foot?: ReactNode
}) {
  return (
    <Win title={title} icon={<BotIcon />} chip={chip} chipTone="lav" port={port} portAt={portAt}>
      <div className="ctx">
        {blocks.map((b) => (
          <div key={b.id} className={`ctx-b ${b.kind}${b.fresh ? ' fresh' : ''}${b.gone ? ' gone' : ''}`}>
            <span className="ctx-label">{b.label}</span>
            {b.note && <em>{b.note}</em>}
            <i style={{ width: `${Math.max(4, b.size * 100)}%` }} />
          </div>
        ))}
        {foot && <div className="ctx-foot">{foot}</div>}
      </div>
    </Win>
  )
}

/* ───────── 工具 ───────── */

export interface ToolGroup {
  name: string
  kind: 'builtin' | 'mcp' | 'none'
  tools: { name: string; desc: ReactNode; hot?: boolean; off?: boolean }[]
}

export function ToolsWin({ groups, title = 'Agent 接上的工具', port = 'toolwin', portAt = 0.3 }: { groups: ToolGroup[]; title?: ReactNode; port?: string; portAt?: number }) {
  return (
    <Win
      title={title}
      icon={
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.500 6.500a4 4 0 0 0-5.300 5.300L4 17l3 3 5.200-5.200a4 4 0 0 0 5.300-5.300l-2.500 2.500-2.500-2.500z" />
        </svg>
      }
      chip="工具箱"
      chipTone="yellow"
      port={port}
      portAt={portAt}
    >
      <div className="tl">
        {groups.map((g) => (
          <section key={g.name} className={`tl-g ${g.kind}`}>
            <h6>
              {g.kind === 'mcp' && <b>MCP</b>}
              {g.name}
            </h6>
            {g.tools.map((t) => (
              <div key={t.name} className={`tl-t${t.hot ? ' hot' : ''}${t.off ? ' off' : ''}`}>
                <code>{t.name}</code>
                <span>{t.desc}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </Win>
  )
}

/* ───────── 拍下來 / 掃描的紙本（讀圖、OCR 用） ───────── */

export interface ScanRow {
  k: ReactNode
  /** 手寫的值 */
  v: ReactNode
  /** 這一格字跡比較難認（加一點髒污） */
  smudge?: boolean
  /** 標出來：AI 讀錯的地方 */
  mark?: 'danger' | 'safe'
}

export function ScanPaper({ title, rows, foot }: { title: ReactNode; rows: ScanRow[]; foot?: ReactNode }) {
  return (
    <div className="scan-wrap">
      <div className="scan">
        <b className="scan-title">{title}</b>
        {rows.map((r, i) => (
          <div key={i} className={`scan-row${r.mark ? ` ${r.mark}` : ''}`}>
            <span>{r.k}</span>
            <em className={r.smudge ? 'smudge' : undefined}>{r.v}</em>
          </div>
        ))}
        {foot && <div className="scan-foot">{foot}</div>}
      </div>
    </div>
  )
}

/** 視窗裡加一層內距（放 Kv、說明文字用） */
export function Pad({ children, gap }: { children: ReactNode; gap?: boolean }) {
  return <div className={`ai-pad${gap ? ' gap' : ''}`}>{children}</div>
}
