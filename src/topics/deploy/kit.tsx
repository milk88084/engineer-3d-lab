import type { ReactNode } from 'react'
import type { CodeLang } from '../../components/CodeBlock'
import { IconCode, IconTerminal } from '../../components/icons'
import { Browser } from '../../real/Browser'
import type { BrowserProps } from '../../real/Browser'
import { AppPage, Logs } from '../../real/ops'
import type { EditorFile, LogLine } from '../../real/ops'
import { CodeLines, Term, Win } from '../../real/panels'
import type { CodeRow, TermLine } from '../../real/panels'
import './deploy.css'

/* ═══════════════════════════════════════════════════════════════
   部署與資安這一章共用的畫面：
     TermWin     —— 終端機（你的、或攻擊者的）
     LogWin      —— 伺服器 / 資料庫的 log
     OpsBrowser  —— 維運用的瀏覽器（看 repo、看雲端主控台）
     RepoPage    —— Git 倉庫的檔案頁（公開 repo 上的一個檔案）
     ConsolePage —— 雲端主控台（左邊選單 + 右邊設定）
     Setting     —— 主控台裡的一列設定值（可以標紅、標綠）
   ═══════════════════════════════════════════════════════════════ */

type Chip = 'pink' | 'lav' | 'green' | 'yellow'

/** 終端機 */
export function TermWin({
  title = '終端機',
  chip,
  chipTone = 'yellow',
  lines,
  caret = true,
  port,
  portAt = 0.5,
  portSide = 'left',
}: {
  title?: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  lines: TermLine[]
  caret?: boolean
  port?: string
  portAt?: number
  /** 視窗在左欄時，連接埠放右邊（面向中間） */
  portSide?: 'left' | 'right'
}) {
  return (
    <Win dark title={title} icon={<IconTerminal size={14} />} chip={chip} chipTone={chipTone} port={port} portAt={portAt} portSide={portSide}>
      <Term lines={lines} caret={caret} />
    </Win>
  )
}

/** 伺服器 / 資料庫的 log（深色，新的一行從下面冒出來） */
export function LogWin({
  title,
  chip,
  chipTone = 'lav',
  lines,
  empty,
  port,
  portAt = 0.5,
  portSide = 'left',
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  lines: LogLine[]
  empty?: string
  port?: string
  portAt?: number
  portSide?: 'left' | 'right'
}) {
  return (
    <Win dark title={title} icon={<IconTerminal size={14} />} chip={chip} chipTone={chipTone} port={port} portAt={portAt} portSide={portSide}>
      <Logs lines={lines} empty={empty} />
    </Win>
  )
}

/** 維運用的瀏覽器：看 repo、看雲端主控台 */
export function OpsBrowser({ owner = '你的瀏覽器', who = 'other', ...p }: Omit<BrowserProps, 'who' | 'owner'> & { owner?: string; who?: BrowserProps['who'] }) {
  return <Browser who={who} owner={owner} {...p} />
}

/* ───────── Git 倉庫的檔案頁 ───────── */

export function RepoPage({
  repo,
  visibility = '公開',
  branch = 'main',
  path,
  commit,
  rows,
  lang = 'js',
  banner,
}: {
  repo: string
  visibility?: '公開' | '私人'
  branch?: string
  path: string
  /** 最新一次 commit 的說明 */
  commit?: ReactNode
  rows: (CodeRow | string)[]
  lang?: CodeLang
  /** 檔案上方的提示（例如「偵測到金鑰」） */
  banner?: ReactNode
}) {
  return (
    <AppPage
      brand={
        <>
          <span className="dp-repo-name">{repo}</span>
          <span className={`dp-vis${visibility === '公開' ? ' pub' : ''}`}>{visibility}</span>
        </>
      }
      color="#2c2823"
      crumb={<>Code · Issues · Pull requests · Settings</>}
    >
      <div className="dp-path">
        <span className="dp-branch">⎇ {branch}</span>
        <b>{path}</b>
      </div>
      {commit && <div className="dp-commit">{commit}</div>}
      {banner}
      <div className="dp-file">
        <CodeLines rows={rows} lang={lang} />
      </div>
    </AppPage>
  )
}

/* ───────── 雲端主控台 ───────── */

export function ConsolePage({ crumb, side, on, title, sub, children }: { crumb: ReactNode; side: string[]; on: string; title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  return (
    <AppPage
      brand={<>☁ 雲端主控台</>}
      color="#3d79c4"
      crumb={crumb}
      side={side.map((s) => (
        <span key={s} className={s === on ? 'on' : ''}>
          {s}
        </span>
      ))}
    >
      <h4>{title}</h4>
      {sub && <p>{sub}</p>}
      {children}
    </AppPage>
  )
}

/** 主控台裡的一列設定值 */
export interface SettingRow {
  k: ReactNode
  v: ReactNode
  tone?: 'danger' | 'safe' | 'warn'
  /** 右邊的小字 */
  note?: ReactNode
  fresh?: boolean
}

export function Settings({ rows, title }: { rows: SettingRow[]; title?: ReactNode }) {
  return (
    <div className="dp-set">
      {title && <h6>{title}</h6>}
      {rows.map((r, i) => (
        <div key={i} className={`dp-set-row${r.tone ? ` ${r.tone}` : ''}${r.fresh ? ' fresh' : ''}`}>
          <b>{r.k}</b>
          <span>{r.v}</span>
          {r.note && <em>{r.note}</em>}
        </div>
      ))}
    </div>
  )
}

/** 一個視窗，裡面是一列一列設定值（雲端後台、repo 設定、API key 清單…） */
export function SetWin({
  title,
  icon,
  chip,
  chipTone = 'lav',
  rows,
  head,
  foot,
  port,
  portAt = 0.5,
}: {
  title: ReactNode
  icon?: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  rows: SettingRow[]
  /** 設定表上方的小標 */
  head?: ReactNode
  /** 底下的一段說明 */
  foot?: ReactNode
  port?: string
  portAt?: number
}) {
  return (
    <Win title={title} icon={icon} chip={chip} chipTone={chipTone} port={port} portAt={portAt}>
      <div className="dp-setwin">
        <Settings rows={rows} title={head} />
        {foot && <div className="dp-setwin-foot">{foot}</div>}
      </div>
    </Win>
  )
}

/** 程式編輯器（和 EditorWin 一樣的外觀，但連接埠可以放右邊：給左欄用） */
export function CodeWin({
  title,
  chip,
  chipTone = 'yellow',
  files,
  active,
  rows,
  lang = 'js',
  port,
  portAt = 0.3,
  portSide = 'right',
  foot,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  files?: EditorFile[]
  active?: string
  rows: (CodeRow | string)[]
  lang?: CodeLang
  port?: string
  portAt?: number
  portSide?: 'left' | 'right'
  foot?: ReactNode
}) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone={chipTone} port={port} portAt={portAt} portSide={portSide}>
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
        <CodeLines rows={rows} lang={lang} />
      </div>
      {foot && <div className="ed-foot">{foot}</div>}
    </Win>
  )
}
