import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { renderCode } from '../components/CodeBlock'
import type { CodeMark, MarkTone } from '../components/CodeBlock'
import './real.css'

/* ═══════════════════════════════════════════════════════════════
   真實樣子的瀏覽器視窗：分頁、網址列、頁面、DevTools、alert 對話框。
   ═══════════════════════════════════════════════════════════════ */

export type Who = 'victim' | 'attacker' | 'other'
export type UrlTone = 'host' | 'path' | 'danger' | 'warn' | 'safe' | 'dim'
/** 網址的一段：[文字, 樣式] */
export type UrlPart = [text: string, tone?: UrlTone]

export interface CookieChip {
  /** 顯示的文字，例如 session=DEMO-7f3a… */
  text: string
  state?: 'ok' | 'read' | 'leaked' | 'stolen' | 'locked' | 'none'
  /** 後面的小註記，例如「已外洩」 */
  note?: string
}

/** 頁面裡的元素用它產生 data-cur，讓游標找得到（每個視窗有自己的前綴） */
const CurScope = createContext('page')
export function useCur() {
  const scope = useContext(CurScope)
  return (name: string) => ({ 'data-cur': `${scope}:${name}` })
}

const NAV = (
  <>
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
    <svg className="off" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  </>
)

export type SiteKind = 'forum' | 'mail' | 'shop' | 'blank' | 'bank' | 'cats' | 'api' | 'git' | 'cloud' | 'docs' | 'idp' | 'app'

/** 背景分頁：開著但不是目前這一頁 */
export interface BgTab {
  title: string
  site?: SiteKind
}

function Favicon({ site, loading }: { site: SiteKind; loading?: boolean }) {
  if (loading) return <span className="bw-fav spin" />
  return (
    <span className={`bw-fav f-${site}`}>
      {site === 'forum' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="6" cy="10" r="2.6" />
          <circle cx="11" cy="5.500" r="2.600" />
          <circle cx="17" cy="7" r="2.6" />
          <path d="M12 12c-4 0-7 3.500-6 7 .600 2 3 2.300 6 1s5.400 1 6-1c1-3.500-2-7-6-7z" />
        </svg>
      )}
      {site === 'shop' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 8h14l-1.500 12h-11zM9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      )}
      {site === 'mail' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6l9 7 9-7" />
        </svg>
      )}
      {site === 'bank' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10l9-6 9 6M6 11v7M12 11v7M18 11v7M3 21h18" />
        </svg>
      )}
      {site === 'cats' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
          <path d="M4 3l4.500 5h7L20 3l1 9c0 5-4 9-9 9s-9-4-9-9z" />
        </svg>
      )}
      {site === 'api' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 4c-3 0-3 2-3 4s0 4-3 4c3 0 3 2 3 4s0 4 3 4M15 4c3 0 3 2 3 4s0 4 3 4c-3 0-3 2-3 4s0 4-3 4" />
        </svg>
      )}
      {site === 'git' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="6" r="2.500" />
          <circle cx="6" cy="18" r="2.500" />
          <circle cx="18" cy="9" r="2.500" />
          <path d="M6 8.500v7M18 11.500c0 3-4 3-10 5" />
        </svg>
      )}
      {site === 'cloud' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7 19a5 5 0 0 1-.500-9.970A6 6 0 0 1 18 8a4.500 4.500 0 0 1-.500 11z" />
        </svg>
      )}
      {site === 'docs' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h9l3 3v15H6zM9 11h6M9 15h6" />
        </svg>
      )}
      {site === 'idp' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      )}
      {site === 'app' && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
          <rect x="4" y="4" width="7" height="7" rx="1.500" />
          <rect x="13" y="4" width="7" height="7" rx="1.500" />
          <rect x="4" y="13" width="7" height="7" rx="1.500" />
          <rect x="13" y="13" width="7" height="7" rx="1.500" />
        </svg>
      )}
    </span>
  )
}

export interface BrowserProps {
  /** 誰的瀏覽器（決定外框顏色，也是游標目標的前綴） */
  who: Who
  /** 視窗上的名牌，例如「小美的瀏覽器」 */
  owner: string
  /** 分頁標題 */
  tab: string
  site?: SiteKind
  /** 目前分頁左邊 / 右邊還開著的其他分頁 */
  tabsBefore?: BgTab[]
  tabsAfter?: BgTab[]
  /** 網址列的鎖頭：off = 還沒有安全連線；fresh = 剛建立好（變綠、跳一下） */
  lock?: 'on' | 'off' | 'fresh'
  url: UrlPart[]
  /** 網址列正在輸入（顯示游標、外框變藍） */
  urlFocus?: boolean
  /** 網址太長時顯示尾端（預設顯示開頭） */
  urlTail?: boolean
  loading?: boolean
  cookie?: CookieChip | null
  /** 左下角的連結預覽（滑鼠停在連結上時） */
  status?: ReactNode
  /** 瀏覽器原生的 alert 對話框 */
  dialog?: { origin: string; text: string } | null
  devtools?: ReactNode
  /** 封包進出的連接埠名稱（預設同 who） */
  port?: string
  /** 連接埠在視窗側邊的高度（0~1） */
  portY?: number
  /** 連接埠在哪一側（預設右側：瀏覽器在左欄時面向中間的伺服器） */
  portSide?: 'left' | 'right'
  /** 疊在頁面上的註解 */
  note?: ReactNode
  /** 游標目標的前綴（預設同 who） */
  scope?: string
  /** 載入中時頁面要不要變淡（預設會） */
  dimWhileLoading?: boolean
  children?: ReactNode
}

export function Browser({
  who,
  owner,
  tab,
  site = 'forum',
  tabsBefore,
  tabsAfter,
  lock = 'on',
  url,
  urlFocus,
  urlTail,
  loading,
  cookie,
  status,
  dialog,
  devtools,
  port,
  portY = 0.36,
  portSide = 'right',
  note,
  scope,
  dimWhileLoading = true,
  children,
}: BrowserProps) {
  const cur = scope ?? who
  return (
    <div className={`bw ${who}${loading ? ' loading' : ''}${dimWhileLoading ? '' : ' nodim'}`}>
      <div className="bw-tabs">
        {tabsBefore?.map((t) => (
          <div className="bw-tab bg" key={t.title}>
            <Favicon site={t.site ?? 'forum'} />
            <span className="bw-tab-title">{t.title}</span>
          </div>
        ))}
        <div className="bw-tab">
          <Favicon site={site} loading={loading} />
          <span className="bw-tab-title">{tab}</span>
          <span className="bw-tab-x">✕</span>
        </div>
        {tabsAfter?.map((t) => (
          <div className="bw-tab bg" key={t.title}>
            <Favicon site={t.site ?? 'forum'} />
            <span className="bw-tab-title">{t.title}</span>
          </div>
        ))}
        <span className="bw-plus">+</span>
        <span className="bw-owner">
          <i className={`avatar ${who === 'victim' ? '' : who}`} />
          {owner}
        </span>
        <span className="bw-ctl" aria-hidden="true">
          <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.2">
            <path d="M1 5h8" />
          </svg>
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
            <rect x="1.500" y="1.500" width="7" height="7" />
          </svg>
          <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.2">
            <path d="M1.500 1.500l7 7M8.500 1.500l-7 7" />
          </svg>
        </span>
      </div>

      <div className="bw-bar">
        <span className="bw-nav" aria-hidden="true">
          {NAV}
          <svg data-cur={`${cur}:reload`} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {loading ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M20 11a8 8 0 1 0-2.300 6.300M20 5v6h-6" />}
          </svg>
        </span>
        <div className={`bw-omni${urlFocus ? ' focus' : ''}`} data-cur={`${cur}:url`}>
          {lock === 'off' ? (
            <svg className="bw-lock off" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="8.500" />
              <path d="M12 11v5M12 7.500v.500" />
            </svg>
          ) : (
            <svg className={`bw-lock${lock === 'fresh' ? ' fresh' : ''}`} key={lock} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          )}
          <span className={`bw-url${urlTail ? ' tail' : ''}`}>
            {url.map(([text, tone], i) => (
              <span key={i} className={`u-${tone ?? 'path'}`}>
                {text}
              </span>
            ))}
            {urlFocus && <i className="bw-caret" />}
          </span>
        </div>
        {cookie && (
          <span className={`bw-cookie ${cookie.state ?? 'ok'}`} data-cur={`${cur}:cookie`} key={cookie.state ?? 'ok'} title="這個網站存在瀏覽器裡的 cookie">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20.500 12.500A8.500 8.500 0 1 1 11.500 3.500a3.500 3.500 0 0 0 4 4 3.500 3.500 0 0 0 5 5z" />
              <path d="M9 10h.01M8.500 15h.01M13.500 14.500h.01" strokeWidth={3} />
            </svg>
            <span>{cookie.text}</span>
            {cookie.note && <em>{cookie.note}</em>}
          </span>
        )}
      </div>
      <div className="bw-load" />

      <div className="bw-main">
        <div className="bw-view" data-cur={`${cur}:view`}>
          <CurScope.Provider value={cur}>
            <div className="bw-page">{children ?? <div className="bw-blank">about:blank</div>}</div>
            {note}
          </CurScope.Provider>
          {status && <div className="bw-status">{status}</div>}
          {dialog && (
            <div className="bw-dialog" role="alertdialog" aria-label="瀏覽器的警告視窗">
              <h5>{dialog.origin} 顯示</h5>
              <p>{dialog.text || ' '}</p>
              <div className="bw-dialog-foot">
                <button type="button" tabIndex={-1}>
                  確定
                </button>
              </div>
            </div>
          )}
        </div>
        {devtools}
      </div>

      <i className={`port ${portSide}`} data-anchor={port ?? who} data-trim="0.25" style={{ top: `${portY * 100}%` }} />
    </div>
  )
}

/* ═════════════ 教學註解 ═════════════ */

/** 把頁面上的一段內容圈起來 */
export function Mk({ tone, bare, children, cur }: { tone?: 'danger' | 'safe'; bare?: boolean; children: ReactNode; cur?: string }) {
  const c = useCur()
  return (
    <span className={`mk${tone ? ` ${tone}` : ''}${bare ? ' bare' : ''}`} {...(cur ? c(cur) : {})}>
      {children}
    </span>
  )
}

/** 貼在畫面上的便條（位置用 style 指定） */
export function Note({
  tone,
  arrow = 'none',
  style,
  children,
}: {
  tone?: 'danger' | 'safe' | 'info' | 'plain'
  arrow?: 'up' | 'down' | 'left' | 'right' | 'none'
  style: CSSProperties
  children: ReactNode
}) {
  return (
    <div className={`note ${arrow}${tone ? ` ${tone}` : ''}`} style={style}>
      {children}
    </div>
  )
}

/** 看不見的 <script>：在頁面上標出它其實在這裡 */
export function Ghost({ label = '</>', tone }: { label?: string; tone?: 'safe' }) {
  return <span className={`ghost${tone ? ` ${tone}` : ''}`}>{label}</span>
}

/* ═════════════ DevTools ═════════════ */

export type DtTab = 'Elements' | 'Console' | 'Sources' | 'Network' | 'Application' | 'Performance' | 'Layers' | 'Security'
const DT_TABS: DtTab[] = ['Elements', 'Console', 'Sources', 'Network', 'Application']

/** DevTools 裡「標出來」的列：可疑的 DOM、選取列、錯誤訊息、新的請求 */
const DT_MARKED =
  '.dt-dom-line.danger, .dt-dom-line.warn, .dt-dom-line.safe, .dt-dom-line.sel, tr.danger, tr.safe, tr.fresh, .dt-con-row.error, .dt-con-row.warn, .dt-hd-row.danger, .dt-hd-row.safe, .dt-hd-row.warn'

/** 內容比面板高的時候，像真的 DevTools 一樣捲到標出來的那幾列，重點才不會被切在面板外面 */
function useKeepMarkedInView(body: { current: HTMLDivElement | null }) {
  const scrolled = useRef(false)
  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    const marked = el.querySelectorAll<HTMLElement>(DT_MARKED)
    // 沒有標出來的列：不讀版面（面板可能每一幀都在更新），之前捲過才捲回頂端
    if (!marked.length) {
      if (scrolled.current) el.scrollTop = 0
      scrolled.current = false
      return
    }
    const room = el.clientHeight
    let s = 0
    if (el.scrollHeight > room + 1) {
      const box = el.getBoundingClientRect()
      // 舞台整個有縮放：把畫面上的距離換回面板自己的像素
      const k = el.offsetHeight ? box.height / el.offsetHeight : 1
      const top = (marked[0].getBoundingClientRect().top - box.top) / k + el.scrollTop
      const bottom = (marked[marked.length - 1].getBoundingClientRect().bottom - box.top) / k + el.scrollTop
      s = el.scrollTop
      if (bottom - s > room - 4) s = bottom - room + 4
      if (top - s < 2) s = top - 2
      s = Math.max(0, Math.min(s, el.scrollHeight - room))
    }
    if (Math.abs(s - el.scrollTop) > 0.5) el.scrollTop = s
    scrolled.current = s > 0
  })
}

export function DevTools({
  tab,
  tabs = DT_TABS,
  height = 150,
  fill,
  onTab,
  badges,
  children,
}: {
  tab: DtTab
  /** 要顯示哪些分頁 */
  tabs?: DtTab[]
  height?: number
  /** 填滿外層（獨立的 DevTools 視窗） */
  fill?: boolean
  /** 有給的話，分頁可以點（實驗室用） */
  onTab?: (tab: DtTab) => void
  /** 分頁上的小紅點（例如 Network 有新的請求） */
  badges?: Partial<Record<DtTab, boolean>>
  children: ReactNode
}) {
  const body = useRef<HTMLDivElement>(null)
  useKeepMarkedInView(body)
  return (
    <div className={`dt${fill ? ' fill' : ''}`} style={fill ? undefined : { height }}>
      <div className="dt-tabs">
        <svg className="dt-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 4h12v6M4 4v12h6M12 12l8 3-3.500 1.500L15 20z" />
        </svg>
        {tabs.map((t) =>
          onTab ? (
            <button type="button" key={t} className={`dt-tab${t === tab ? ' active' : ''}`} onClick={() => onTab(t)}>
              {t}
              {badges?.[t] && <b className="dt-dot" />}
            </button>
          ) : (
            <span key={t} className={`dt-tab${t === tab ? ' active' : ''}`}>
              {t}
              {badges?.[t] && <b className="dt-dot" />}
            </span>
          ),
        )}
        <i>✕</i>
      </div>
      <div className="dt-body" key={tab} ref={body}>
        {children}
      </div>
    </div>
  )
}

export interface DomLine {
  /** 縮排層級 */
  d: number
  html: string
  tone?: 'danger' | 'warn' | 'safe'
  /** DevTools 的藍色選取列 */
  sel?: boolean
  marks?: CodeMark[]
}

export function DtElements({ lines }: { lines: DomLine[] }) {
  return (
    <div className="dt-dom">
      {lines.map((l, i) => (
        <div key={`${i}-${l.html}`} className={`dt-dom-line${l.tone ? ` ${l.tone}` : ''}${l.sel ? ' sel' : ''}`} style={{ paddingLeft: 10 + l.d * 13 }}>
          <span>{renderCode(l.html, 'html', l.marks)}</span>
          {l.sel && <span className="dt-eq">== $0</span>}
        </div>
      ))}
    </div>
  )
}

export interface NetRow {
  name: string
  status: string
  type: string
  /** 送往哪個網域 */
  domain: string
  initiator: string
  tone?: 'danger' | 'safe' | 'dim'
  fresh?: boolean
}

export function DtNetwork({ rows }: { rows: NetRow[] }) {
  return (
    <table className="dt-table">
      <colgroup>
        <col style={{ width: '34%' }} />
        <col style={{ width: '13%' }} />
        <col style={{ width: '14%' }} />
        <col style={{ width: '21%' }} />
        <col style={{ width: '18%' }} />
      </colgroup>
      <thead>
        <tr>
          <th>Name</th>
          <th>Status</th>
          <th>Type</th>
          <th>Domain</th>
          <th>Initiator</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={`${i}-${r.name}`} className={`${r.tone ?? ''}${r.fresh ? ' fresh' : ''}`}>
            <td className="mono">{r.name}</td>
            <td>{r.status}</td>
            <td>{r.type}</td>
            <td>{r.domain}</td>
            <td>{r.initiator}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export interface CookieRow {
  name: string
  value: string
  domain: string
  httpOnly?: boolean
  secure?: boolean
  sameSite?: string
  tone?: 'danger' | 'safe'
  fresh?: boolean
}

export function DtCookies({ origin, rows, empty = '這個網站沒有存任何 cookie' }: { origin: string; rows: CookieRow[]; empty?: string }) {
  const c = useCur()
  return (
    <>
      <div className="dt-origin">Application › Cookies › {origin}</div>
      <table className="dt-table" {...c('cookies')}>
        <colgroup>
          <col style={{ width: '17%' }} />
          <col style={{ width: '33%' }} />
          <col style={{ width: '20%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '9%' }} />
          <col style={{ width: '10%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Name</th>
            <th>Value</th>
            <th>Domain</th>
            <th>HttpOnly</th>
            <th>Secure</th>
            <th>SameSite</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name + r.value} className={`${r.tone ?? ''}${r.fresh ? ' fresh' : ''}`}>
              <td className="mono">{r.name}</td>
              <td className="mono">{r.value}</td>
              <td>{r.domain}</td>
              <td className="dt-check">{r.httpOnly ? '✓' : ''}</td>
              <td className="dt-check">{r.secure ? '✓' : ''}</td>
              <td>{r.sameSite ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <div className="dt-empty">{empty}</div>}
    </>
  )
}

export interface ConsoleRow {
  kind: 'log' | 'error' | 'warn' | 'in' | 'out' | 'info'
  text: ReactNode
  /** 右側的來源，例如 search:1 */
  src?: string
}

const CON_ICON: Record<ConsoleRow['kind'], string> = { log: '', error: '✕', warn: '!', in: '›', out: '‹', info: 'i' }

export function DtConsole({ rows, empty = 'Console 目前沒有訊息' }: { rows: ConsoleRow[]; empty?: string }) {
  if (rows.length === 0) return <div className="dt-empty">{empty}</div>
  return (
    <div>
      {rows.map((r, i) => (
        <div key={i} className={`dt-con-row ${r.kind}`}>
          <i>{CON_ICON[r.kind]}</i>
          <span>{r.text}</span>
          {r.src && <em>{r.src}</em>}
        </div>
      ))}
    </div>
  )
}

export function DtSources({ file, children }: { file: string; children: ReactNode }) {
  return (
    <>
      <div className="dt-src-file">{file}</div>
      <div style={{ padding: '3px 11px' }}>{children}</div>
    </>
  )
}

export type { CodeMark, MarkTone }
