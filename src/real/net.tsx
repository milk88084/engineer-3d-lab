import type { ReactNode } from 'react'
import { DevTools } from './Browser'
import type { DtTab } from './Browser'
import { Win } from './panels'
import './real.css'

/* ═══════════════════════════════════════════════════════════════
   DevTools 裡和「網路請求」有關的面板：
   一個請求的 Headers、Timing，以及 Security 分頁。
   ═══════════════════════════════════════════════════════════════ */

const DT_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 4h12v6M4 4v12h6M12 12l8 3-3.500 1.500L15 20z" />
  </svg>
)

/** 獨立出來的 DevTools 視窗（Chrome 可以把 DevTools 拆成單獨的視窗） */
export function DevToolsWindow({
  title,
  tab,
  tabs,
  dots,
  port,
  portAt,
  children,
}: {
  title: string
  tab: DtTab
  tabs?: DtTab[]
  /** 分頁上的小紅點 */
  dots?: Partial<Record<DtTab, boolean>>
  port?: string
  portAt?: number
  children: ReactNode
}) {
  return (
    <Win title={title} icon={DT_ICON} chip="開發者工具" chipTone="lav" port={port} portAt={portAt}>
      <DevTools fill tab={tab} tabs={tabs} badges={dots}>
        {children}
      </DevTools>
    </Win>
  )
}

/* ───────── Headers ───────── */

export interface HeaderRow {
  k: string
  v: ReactNode
  tone?: 'danger' | 'safe' | 'warn' | 'dim'
  /** 剛出現：閃一下 */
  fresh?: boolean
  /** 行尾的小標籤，例如「瀏覽器自動加上」 */
  note?: ReactNode
}

export interface HeaderSec {
  title: string
  rows: HeaderRow[]
}

/** Network › Headers：General / Response Headers / Request Headers */
export function DtHeaders({ sections }: { sections: HeaderSec[] }) {
  return (
    <div className="dt-hd">
      {sections.map((s) => (
        <section key={s.title}>
          <h6>▾ {s.title}</h6>
          {s.rows.map((r) => (
            <div key={r.k} className={`dt-hd-row${r.tone ? ` ${r.tone}` : ''}${r.fresh ? ' fresh' : ''}`}>
              <b>{r.k}:</b>
              <span>{r.v}</span>
              {r.note && <em>{r.note}</em>}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

/* ───────── Timing ───────── */

export interface TimingRow {
  label: string
  ms: number
  /** 分組標題（和上一列不同時才顯示；不給就不分組） */
  group?: string
  kind: 'dns' | 'conn' | 'ssl' | 'send' | 'wait' | 'down'
  /** todo：還沒發生；now：正在發生；done：已完成；skip：這個請求不需要這一段（沿用現成的連線） */
  state: 'todo' | 'now' | 'done' | 'skip'
}

const fmtMs = (ms: number) => (ms < 1 ? `${Math.round(ms * 1000)} μs` : `${ms >= 10 ? Math.round(ms) : ms.toFixed(1)} ms`)

/** Network › Timing：一個請求的時間花在哪幾段 */
export function DtTiming({ rows, footer, total: totalMs, skipText = '不需要' }: { rows: TimingRow[]; footer?: ReactNode | false; /** 時間軸的總長（毫秒），預設是各段加起來 */ total?: number; skipText?: string }) {
  const live = (r: TimingRow) => r.state === 'now' || r.state === 'done'
  const total = totalMs ?? rows.filter((r) => r.state !== 'skip').reduce((s, r) => s + r.ms, 0)
  const spent = rows.filter(live).reduce((s, r) => s + r.ms, 0)
  let at = 0
  let lastGroup = ''
  return (
    <div className="dt-tm">
      {rows.map((r) => {
        const start = at
        if (r.state !== 'skip') at += r.ms
        const head = !!r.group && r.group !== lastGroup
        lastGroup = r.group ?? ''
        return (
          <div key={r.label}>
            {head && <div className="dt-tm-g">{r.group}</div>}
            <div className={`dt-tm-row ${r.kind} ${r.state}`}>
              <span>{r.label}</span>
              <div className="dt-tm-track">
                <i style={{ left: `${(start / total) * 100}%`, width: `${(r.ms / total) * 100}%` }} />
              </div>
              <b>{r.state === 'todo' ? '—' : r.state === 'skip' ? skipText : fmtMs(r.ms)}</b>
            </div>
          </div>
        )
      })}
      {footer !== false && (
        <div className="dt-tm-total">
          <span>{footer ?? '到目前為止'}</span>
          <b>{fmtMs(spent)}</b>
        </div>
      )}
    </div>
  )
}

/* ───────── Security ───────── */

export interface SecurityItem {
  title: string
  /** 還沒確認（灰色）或已確認（綠色打勾） */
  ok: boolean
  lines: ReactNode[]
}

export function DtSecurity({ items }: { items: SecurityItem[] }) {
  return (
    <div className="dt-sec">
      {items.map((it) => (
        <div key={it.title} className={`dt-sec-item ${it.ok ? 'ok' : 'wait'}`}>
          <i>{it.ok ? '✓' : ''}</i>
          <b>{it.title}</b>
          {it.lines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      ))}
    </div>
  )
}
