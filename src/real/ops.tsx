import type { CSSProperties, ReactNode } from 'react'
import { IconCode } from '../components/icons'
import { useCur } from './Browser'
import { CodeLines, Win } from './panels'
import type { CodeRow } from './panels'
import type { CodeLang } from '../components/CodeBlock'
import './ops.css'

/* ═══════════════════════════════════════════════════════════════
   部署、系統整合、AI 這幾章共用的「真實介面」：
     EditorWin —— 程式編輯器（檔案分頁 + 程式碼）
     Sheet     —— 試算表（欄位字母、列號、標出有問題的格子）
     Logs      —— 伺服器 / 排程的 log
     Checks    —— 一關一關的檢查（通過、擋下、還沒輪到）
     Chat      —— 和 AI 的對話（含載入 Skill、呼叫工具）
     Kv        —— 設定頁上的一列一列設定值
     AppPage   —— 瀏覽器裡的「後台頁面」外框
   ═══════════════════════════════════════════════════════════════ */

type Tone = 'danger' | 'warn' | 'safe' | 'dim' | 'info'

/* ───────── 程式編輯器 ───────── */

export interface EditorFile {
  name: string
  /** 還沒存檔（分頁上的小圓點） */
  dirty?: boolean
  /** 這個檔案被 git 忽略（灰色） */
  ignored?: boolean
}

export function EditorWin({
  title,
  chip,
  chipTone = 'yellow',
  files,
  active,
  rows,
  lang = 'js',
  start,
  port,
  portAt,
  foot,
  children,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: 'pink' | 'lav' | 'green' | 'yellow'
  files?: EditorFile[]
  /** 目前打開的檔案 */
  active?: string
  rows?: (CodeRow | string)[]
  lang?: CodeLang
  start?: number
  port?: string
  portAt?: number
  /** 底下的狀態列 */
  foot?: ReactNode
  children?: ReactNode
}) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone={chipTone} port={port} portAt={portAt}>
      {files && (
        <div className="ed-tabs">
          {files.map((f) => (
            <span key={f.name} className={`ed-tab${f.name === active ? ' on' : ''}${f.ignored ? ' ignored' : ''}`}>
              {f.name}
              {f.dirty && <i />}
            </span>
          ))}
        </div>
      )}
      <div className="ed-body">
        {rows && <CodeLines rows={rows} lang={lang} start={start} />}
        {children}
      </div>
      {foot && <div className="ed-foot">{foot}</div>}
    </Win>
  )
}

/* ───────── 試算表 ───────── */

export interface SheetCell {
  v: ReactNode
  tone?: Tone
  /** 被選取（綠色框） */
  sel?: boolean
}
export interface SheetRow {
  cells: (ReactNode | SheetCell)[]
  tone?: Tone
  /** 剛出現：閃一下 */
  fresh?: boolean
  /** 刪除線（被剔除的列） */
  strike?: boolean
  /** 列號（預設依順序） */
  no?: number | string
}

const isCell = (c: unknown): c is SheetCell => !!c && typeof c === 'object' && 'v' in (c as object)
const LETTERS = 'ABCDEFGHIJ'

export function Sheet({ head, rows, widths, formula, tabs, cur }: { head: ReactNode[]; rows: SheetRow[]; widths?: string[]; formula?: ReactNode; tabs?: string[]; cur?: string }) {
  const c = useCur()
  return (
    <div className="sht" {...(cur ? c(cur) : {})}>
      {formula !== undefined && (
        <div className="sht-fx">
          <b>fx</b>
          <span>{formula}</span>
        </div>
      )}
      <div className="sht-grid">
        <table>
          <colgroup>
            <col style={{ width: 26 }} />
            {head.map((_, i) => (
              <col key={i} style={widths?.[i] ? { width: widths[i] } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr className="sht-letters">
              <th />
              {head.map((_, i) => (
                <th key={i}>{LETTERS[i]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="sht-head">
              <td className="sht-no">1</td>
              {head.map((h, i) => (
                <td key={i}>{h}</td>
              ))}
            </tr>
            {rows.map((r, i) => (
              <tr key={i} className={`${r.tone ?? ''}${r.fresh ? ' fresh' : ''}${r.strike ? ' strike' : ''}`}>
                <td className="sht-no">{r.no ?? i + 2}</td>
                {r.cells.map((cell, j) =>
                  isCell(cell) ? (
                    <td key={j} className={`${cell.tone ?? ''}${cell.sel ? ' sel' : ''}`}>
                      {cell.v}
                    </td>
                  ) : (
                    <td key={j}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tabs && (
        <div className="sht-tabs">
          {tabs.map((t, i) => (
            <span key={t} className={i === 0 ? 'on' : ''}>
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/* ───────── Log ───────── */

export interface LogLine {
  ts?: string
  lv?: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG' | 'OK'
  text: ReactNode
  tone?: Tone
  fresh?: boolean
}

export function Logs({ lines, empty = '（還沒有任何紀錄）', light }: { lines: LogLine[]; empty?: string; light?: boolean }) {
  return (
    <div className={`logv${light ? ' light' : ''}`}>
      {lines.length === 0 && <div className="logv-empty">{empty}</div>}
      {lines.map((l, i) => (
        <div key={i} className={`logv-line${l.tone ? ` ${l.tone}` : ''}${l.fresh ? ' fresh' : ''}`}>
          {l.ts && <span className="logv-ts">{l.ts}</span>}
          {l.lv && <span className={`logv-lv ${l.lv.toLowerCase()}`}>{l.lv}</span>}
          <span className="logv-text">{l.text}</span>
        </div>
      ))}
    </div>
  )
}

/* ───────── 一關一關的檢查 ───────── */

export interface CheckItem {
  id: string
  label: ReactNode
  /** 右側的小字 */
  note?: ReactNode
  /** todo：還沒輪到；now：正在檢查；ok：通過；bad：擋下 / 有問題；warn：要注意；skip：不適用 */
  state: 'todo' | 'now' | 'ok' | 'bad' | 'warn' | 'skip'
  /** 第二行說明 */
  desc?: ReactNode
}

const CHECK_MARK: Record<CheckItem['state'], string> = { todo: '', now: '…', ok: '✓', bad: '✕', warn: '!', skip: '–' }

export function Checks({ items, numbered, compact }: { items: CheckItem[]; numbered?: boolean; compact?: boolean }) {
  return (
    <ol className={`ck${compact ? ' compact' : ''}`}>
      {items.map((it, i) => (
        <li key={it.id} className={`ck-item ${it.state}`}>
          <i>{numbered && (it.state === 'todo' || it.state === 'now') ? i + 1 : CHECK_MARK[it.state]}</i>
          <div>
            <b>{it.label}</b>
            {it.desc && <p>{it.desc}</p>}
          </div>
          {it.note && <em>{it.note}</em>}
        </li>
      ))}
    </ol>
  )
}

/* ───────── 和 AI 的對話 ───────── */

export interface ChatMsg {
  /** user：使用者；ai：AI 的回答；tool：呼叫工具；skill：載入 Skill；sys：系統訊息 */
  who: 'user' | 'ai' | 'tool' | 'skill' | 'sys' | 'think'
  text: ReactNode
  /** tool / skill 的名稱 */
  name?: string
  /** 工具回傳的結果（顯示在下面一行） */
  result?: ReactNode
  tone?: Tone
  /** 還在打字：顯示游標 */
  typing?: boolean
}

export function Chat({ msgs, input, inputFocus, placeholder = '輸入訊息…', cur, empty }: { msgs: ChatMsg[]; input?: string; inputFocus?: boolean; placeholder?: string; cur?: string; empty?: ReactNode }) {
  const c = useCur()
  return (
    <div className="ch">
      <div className="ch-log">
        {msgs.length === 0 && empty && <div className="ch-empty">{empty}</div>}
        {msgs.map((m, i) => (
          <div key={i} className={`ch-msg ${m.who}${m.tone ? ` ${m.tone}` : ''}`}>
            {m.who === 'tool' || m.who === 'skill' ? (
              <div className="ch-call">
                <span className="ch-tag">{m.who === 'tool' ? '工具' : 'Skill'}</span>
                <code>{m.name}</code>
                <span className="ch-call-text">{m.text}</span>
                {m.result && <div className="ch-result">{m.result}</div>}
              </div>
            ) : (
              <div className="ch-bubble">
                {m.text}
                {m.typing && <i className="ch-caret" />}
              </div>
            )}
          </div>
        ))}
      </div>
      {input !== undefined && (
        <div className={`ch-input${inputFocus ? ' focus' : ''}`} {...(cur ? c(cur) : {})}>
          <span className={input ? '' : 'ph'}>{input || placeholder}</span>
          {inputFocus && <i className="ch-caret" />}
          <b className="ch-send" {...(cur ? c(`${cur}-send`) : {})}>
            ↑
          </b>
        </div>
      )}
    </div>
  )
}

/* ───────── 設定值列表 ───────── */

export interface KvRow {
  k: ReactNode
  v: ReactNode
  tone?: Tone
  fresh?: boolean
  note?: ReactNode
}

export function Kv({ rows, title }: { rows: KvRow[]; title?: ReactNode }) {
  return (
    <div className="kv">
      {title && <h6>{title}</h6>}
      {rows.map((r, i) => (
        <div key={i} className={`kv-row${r.tone ? ` ${r.tone}` : ''}${r.fresh ? ' fresh' : ''}`}>
          <b>{r.k}</b>
          <span>{r.v}</span>
          {r.note && <em>{r.note}</em>}
        </div>
      ))}
    </div>
  )
}

/* ───────── 瀏覽器裡的後台頁面 ───────── */

export function AppPage({ brand, color = '#4a4640', crumb, side, children, style }: { brand: ReactNode; color?: string; crumb?: ReactNode; side?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="ap" style={{ '--ap': color, ...style } as CSSProperties}>
      <header className="ap-head">
        <span className="ap-brand">{brand}</span>
        {crumb && <span className="ap-crumb">{crumb}</span>}
      </header>
      <div className="ap-main">
        {side && <nav className="ap-side">{side}</nav>}
        <div className="ap-body">{children}</div>
      </div>
    </div>
  )
}

/** 後台頁面裡的一張卡片 */
export function ApCard({ title, tone, right, children, cur }: { title?: ReactNode; tone?: Tone; right?: ReactNode; children: ReactNode; cur?: string }) {
  const c = useCur()
  return (
    <section className={`ap-card${tone ? ` ${tone}` : ''}`} {...(cur ? c(cur) : {})}>
      {(title || right) && (
        <h5>
          <span>{title}</span>
          {right}
        </h5>
      )}
      {children}
    </section>
  )
}

/** 後台頁面裡的按鈕 */
export function ApBtn({ children, primary, danger, pressed, cur }: { children: ReactNode; primary?: boolean; danger?: boolean; pressed?: boolean; cur?: string }) {
  const c = useCur()
  return (
    <span className={`ap-btn${primary ? ' primary' : ''}${danger ? ' danger' : ''}${pressed ? ' pressed' : ''}`} {...(cur ? c(cur) : {})}>
      {children}
    </span>
  )
}

/** 小標籤 */
export function Tag({ tone, children }: { tone?: Tone | 'lav'; children: ReactNode }) {
  return <span className={`op-tag${tone ? ` ${tone}` : ''}`}>{children}</span>
}

/* ───────── 疊在畫面上的「重點卡」（說明一個概念，取代長長的便條） ───────── */

export function Callout({ title, tone, children, style }: { title?: ReactNode; tone?: 'danger' | 'safe' | 'info' | 'warn'; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className={`op-co${tone ? ` ${tone}` : ''}`} style={style}>
      {title && <b>{title}</b>}
      <div>{children}</div>
    </div>
  )
}
