import type { CSSProperties, ReactNode } from 'react'
import { IconCode } from '../../components/icons'
import type { CodeLang } from '../../components/CodeBlock'
import { Browser, useCur } from '../../real/Browser'
import type { BrowserProps, UrlPart } from '../../real/Browser'
import { AppPage, Logs } from '../../real/ops'
import type { LogLine } from '../../real/ops'
import { CodeLines, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import './integration.css'

/* ═══════════════════════════════════════════════════════════════
   系統整合章節共用的畫面：
     IntBrowser —— 左邊的瀏覽器（看 API 文件、登入頁、後台）
     CodeWin    —— 我們這邊的程式（連接埠可以朝右，放在左欄）
     LogWin     —— 執行時印出來的 log
     TimeAxis   —— 一條時間軸：排程、重試、補跑發生在什麼時候
     TimerBars  —— 逾時：每一段最多等多久、實際等了多久
     LoginPage  —— 一個系統自己的登入頁（帳號、密碼、MFA）
   ═══════════════════════════════════════════════════════════════ */

type BrowserOpt = Omit<BrowserProps, 'who' | 'owner' | 'url'> & { owner?: string; url: UrlPart[] }

/** 你的瀏覽器：游標目標的前綴是 you，封包接到 browser */
export function IntBrowser({ owner = '你的瀏覽器', ...p }: BrowserOpt) {
  return <Browser who="other" owner={owner} scope="you" port="browser" portY={0.4} cookie={null} dimWhileLoading={false} {...p} />
}

/* ───────── 我們這邊的程式 ───────── */

export function CodeWin({
  title,
  chip,
  chipTone = 'green',
  rows,
  lang = 'js',
  port,
  portSide = 'right',
  portAt = 0.3,
  foot,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: 'pink' | 'lav' | 'green' | 'yellow'
  rows: (CodeRow | string)[]
  lang?: CodeLang
  port?: string
  portSide?: 'left' | 'right'
  portAt?: number
  foot?: ReactNode
}) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <div className="ed-body">
        <CodeLines rows={rows} lang={lang} />
      </div>
      {foot && <div className="ed-foot">{foot}</div>}
    </Win>
  )
}

export function LogWin({ lines, title = '執行 log', chip, port, portSide = 'right', portAt = 0.5, empty }: { lines: LogLine[]; title?: ReactNode; chip?: ReactNode; port?: string; portSide?: 'left' | 'right'; portAt?: number; empty?: string }) {
  return (
    <Win title={title} dark chip={chip} chipTone="lav" port={port} portSide={portSide} portAt={portAt}>
      <Logs lines={lines} empty={empty} />
    </Win>
  )
}

/* ───────── 時間軸 ───────── */

export type AxisState = 'ok' | 'bad' | 'warn' | 'todo' | 'now' | 'skip'

export interface AxisEvent {
  id: string
  /** 在軸上的位置（0~1） */
  at: number
  label: ReactNode
  /** 第二行小字 */
  sub?: ReactNode
  state: AxisState
  /** 標籤放在軸的下方（避開旁邊的標籤） */
  below?: boolean
}

export interface AxisSpan {
  id: string
  from: number
  to: number
  label?: ReactNode
  tone: 'wait' | 'down' | 'run'
}

const AXIS_MARK: Record<AxisState, string> = { ok: '✓', bad: '✕', warn: '!', todo: '', now: '…', skip: '–' }

export function TimeAxis({ ticks, events, spans = [], now }: { ticks: { at: number; label: string }[]; events: AxisEvent[]; spans?: AxisSpan[]; now?: number }) {
  return (
    <div className="ta">
      <div className="ta-track">
        {spans.map((s) => (
          <span key={s.id} className={`ta-span ${s.tone}`} style={{ left: `${s.from * 100}%`, width: `${(s.to - s.from) * 100}%` }}>
            {s.label && <em>{s.label}</em>}
          </span>
        ))}
        <i className="ta-line" />
        {ticks.map((k) => (
          <span key={k.label} className="ta-tick" style={{ left: `${k.at * 100}%` }}>
            {k.label}
          </span>
        ))}
        {now !== undefined && <span className="ta-now" style={{ left: `${now * 100}%` }} />}
        {events.map((e) => (
          <div key={e.id} className={`ta-ev ${e.state}${e.below ? ' below' : ''}`} style={{ left: `${e.at * 100}%` } as CSSProperties}>
            <i>{AXIS_MARK[e.state]}</i>
            <div className="ta-lbl">
              <b>{e.label}</b>
              {e.sub && <span>{e.sub}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ───────── 逾時：每一段最多等多久 ───────── */

export interface TimerBar {
  id: string
  label: ReactNode
  /** 這一段的上限（秒） */
  limit: number
  /** 長條的全長代表幾秒 */
  max: number
  /** 實際已經等了幾秒 */
  value: number
  /** run：還在等；ok：在時間內完成；bad：超過上限、放棄 */
  state: 'idle' | 'run' | 'ok' | 'bad'
  note?: ReactNode
}

export function TimerBars({ bars, foot }: { bars: TimerBar[]; foot?: ReactNode }) {
  return (
    <div className="tb">
      {bars.map((b) => (
        <div key={b.id} className={`tb-row ${b.state}`}>
          <div className="tb-head">
            <b>{b.label}</b>
            <span className="tb-val">
              {b.state === 'idle' ? '—' : `${b.value.toFixed(1)} 秒`}
              <em> / 上限 {b.limit} 秒</em>
            </span>
          </div>
          <div className="tb-track">
            <span className="tb-fill" style={{ width: `${Math.min(1, b.value / b.max) * 100}%` }} />
            <span className="tb-limit" style={{ left: `${(b.limit / b.max) * 100}%` }} />
          </div>
          {b.note && <p className="tb-note">{b.note}</p>}
        </div>
      ))}
      {foot && <div className="tb-foot">{foot}</div>}
    </div>
  )
}

/* ───────── 系統自己的登入頁 ───────── */

export function LoginPage({
  brand,
  color,
  title,
  account,
  password,
  mfa,
  focus,
  pressed,
  hint,
  foot,
  error,
}: {
  brand: ReactNode
  color: string
  title: ReactNode
  account?: string
  password?: string
  /** 有給才顯示「驗證碼」欄位 */
  mfa?: string
  focus?: 'account' | 'password' | 'mfa' | null
  pressed?: boolean
  /** 頁面上方的小字 */
  hint?: ReactNode
  /** 頁面下方的小字 */
  foot?: ReactNode
  error?: ReactNode
}) {
  const c = useCur()
  return (
    <AppPage brand={brand} color={color}>
      <div className="lp">
        <div className="lp-card">
          <h4>{title}</h4>
          {hint && <p className="lp-hint">{hint}</p>}
          <label>
            帳號
            <span className={`lp-field${focus === 'account' ? ' focus' : ''}`} {...c('account')}>
              {account || <i className="ph">name@corp.example</i>}
              {focus === 'account' && <i className="lp-caret" />}
            </span>
          </label>
          <label>
            密碼
            <span className={`lp-field${focus === 'password' ? ' focus' : ''}`} {...c('password')}>
              {password ? '•'.repeat(password.length) : <i className="ph">••••••••</i>}
              {focus === 'password' && <i className="lp-caret" />}
            </span>
          </label>
          {mfa !== undefined && (
            <label>
              驗證碼（手機 App）
              <span className={`lp-field code${focus === 'mfa' ? ' focus' : ''}`} {...c('mfa')}>
                {mfa || <i className="ph">6 位數字</i>}
                {focus === 'mfa' && <i className="lp-caret" />}
              </span>
            </label>
          )}
          {error && <p className="lp-error">{error}</p>}
          <span className={`lp-btn${pressed ? ' pressed' : ''}`} {...c('login')}>
            登入
          </span>
          {foot && <p className="lp-foot">{foot}</p>}
        </div>
      </div>
    </AppPage>
  )
}
