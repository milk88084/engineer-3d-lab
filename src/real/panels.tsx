import type { CSSProperties, ReactNode } from 'react'
import { renderCode } from '../components/CodeBlock'
import type { CodeLang, CodeMark } from '../components/CodeBlock'
import './real.css'

/* ═══════════════════════════════════════════════════════════════
   右欄的面板：伺服器裡面在發生什麼。
   程式編輯器（server.js）、HTTP 訊息、資料表、攻擊者的終端機。
   ═══════════════════════════════════════════════════════════════ */

export function Win({
  title,
  icon,
  chip,
  chipTone,
  dark,
  port,
  portSide = 'left',
  portAt = 0.5,
  ports,
  children,
}: {
  title: ReactNode
  icon?: ReactNode
  /** 標題列右側的名牌（這是誰的東西） */
  chip?: ReactNode
  chipTone?: 'pink' | 'lav' | 'green' | 'yellow'
  dark?: boolean
  /** 連接埠名稱（封包、連線會接到這裡） */
  port?: string
  portSide?: 'left' | 'right' | 'top' | 'bottom'
  /** 連接埠在那一邊的位置（0~1） */
  portAt?: number
  /** 左側額外的連接埠（位置用 style 的 top / bottom 指定） */
  ports?: { name: string; style: CSSProperties }[]
  children: ReactNode
}) {
  const portStyle = portSide === 'left' || portSide === 'right' ? { top: `${portAt * 100}%` } : { left: `${portAt * 100}%` }
  return (
    <div className={`win${dark ? ' dark' : ''}`}>
      <div className="win-title">
        {icon}
        <span>{title}</span>
        {chip && <span className={`win-chip${chipTone ? ` ${chipTone}` : ''}`}>{chip}</span>}
      </div>
      <div className="win-body">{children}</div>
      {port && <i className={`port ${portSide}`} data-anchor={port} data-trim="0.25" style={portStyle} />}
      {ports?.map((p) => <i key={p.name} className="port left" data-anchor={p.name} data-trim="0.25" style={p.style} />)}
    </div>
  )
}

/** 面板裡的一段。show=false 時先佔位，顯示「等待中」 */
export function Sec({
  no,
  label,
  show = true,
  wait = '—',
  grow,
  flashKey,
  children,
}: {
  no?: number
  label: ReactNode
  show?: boolean
  wait?: string
  grow?: boolean
  /** 換成新的值時閃一下 */
  flashKey?: string | number
  children: ReactNode
}) {
  return (
    <section className={`sec${show ? ' on' : ''}${grow ? ' grow' : ''}${show && flashKey !== undefined ? ' flash' : ''}`} key={show ? `on-${flashKey ?? ''}` : 'off'}>
      <div className="sec-label">
        {no !== undefined && <b>{no}</b>}
        {label}
      </div>
      {show ? <div className="sec-content">{children}</div> : <div className="sec-wait">{wait}</div>}
    </section>
  )
}

export interface CodeRow {
  text: string
  /** active：正在執行的那一行；del / add：修改前後 */
  tone?: 'active' | 'danger' | 'safe' | 'del' | 'add' | 'dimmed'
  marks?: CodeMark[]
  /** 行尾的「這個變數現在的值」 */
  val?: ReactNode
  valTone?: 'danger' | 'safe'
}

export function CodeLines({ rows, lang = 'js', start = 1 }: { rows: (CodeRow | string)[]; lang?: CodeLang; start?: number }) {
  return (
    <div className="cl">
      {rows.map((r, i) => {
        const row = typeof r === 'string' ? { text: r } : r
        return (
          <div key={i} className={`cl-row${row.tone ? ` ${row.tone}` : ''}`}>
            <span className="cl-no">{start + i}</span>
            <span className="cl-text">
              {renderCode(row.text, lang, row.marks)}
              {row.val !== undefined && (
                <span className={`cl-val${row.valTone ? ` ${row.valTone}` : ''}`} key={String(row.val)}>
                  {row.val}
                </span>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** 一段原始的 HTTP 訊息或 HTML */
export function Raw({ text, lang = 'http', marks }: { text: string; lang?: CodeLang; marks?: CodeMark[] }) {
  return <div className="http">{renderCode(text, lang, marks)}</div>
}

export interface DbRow {
  cells: ReactNode[]
  tone?: 'danger' | 'safe'
  fresh?: boolean
}

export function DataTable({ cols, widths, rows, compact }: { cols: string[]; widths?: string[]; rows: DbRow[]; compact?: boolean }) {
  return (
    <table className={`dbt${compact ? ' compact' : ''}`}>
      {widths && (
        <colgroup>
          {widths.map((w, i) => (
            <col key={i} style={{ width: w }} />
          ))}
        </colgroup>
      )}
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={`${r.tone ?? ''}${r.fresh ? ' fresh' : ''}`}>
            {r.cells.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export interface TermLine {
  text: ReactNode
  kind?: 'cmd' | 'dim' | 'hit' | 'ok'
}

export function Term({ lines, caret = true }: { lines: TermLine[]; caret?: boolean }) {
  return (
    <div className="term">
      {lines.map((l, i) => (
        <div key={i} className={`term-line${l.kind ? ` ${l.kind}` : ''}`}>
          {l.text}
        </div>
      ))}
      {caret && (
        <div className="term-line">
          <i className="term-caret" />
        </div>
      )}
    </div>
  )
}
