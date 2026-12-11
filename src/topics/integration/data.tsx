import type { ReactNode } from 'react'
import type { CodeLang } from '../../components/CodeBlock'
import { IconCode, IconGrid } from '../../components/icons'
import { Sheet } from '../../real/ops'
import type { SheetRow } from '../../real/ops'
import { CodeLines, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import './data.css'

/* ═══════════════════════════════════════════════════════════════
   「資料轉換與匯入」這一課和「匯入客戶的 CSV」實驗共用的面板：
     FileWin  —— 用文字編輯器打開的原始檔（連接埠可以放在右邊）
     SheetWin —— 試算表視窗
     Tally    —— 對帳：原始 = 成功 + 不合格 + 重複
   ═══════════════════════════════════════════════════════════════ */

type Chip = 'pink' | 'lav' | 'green' | 'yellow'
type Side = 'left' | 'right'

/** 用文字編輯器打開的檔案（左欄用：連接埠在右邊） */
export function FileWin({
  title,
  chip,
  chipTone = 'yellow',
  file,
  rows,
  lang = 'text',
  port,
  portSide = 'right',
  portAt,
  foot,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  file: string
  rows: (CodeRow | string)[]
  lang?: CodeLang
  port?: string
  portSide?: Side
  portAt?: number
  foot?: ReactNode
}) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <div className="ed-tabs">
        <span className="ed-tab on">{file}</span>
      </div>
      <div className="ed-body">
        <CodeLines rows={rows} lang={lang} />
      </div>
      {foot && <div className="ed-foot">{foot}</div>}
    </Win>
  )
}

/** 試算表視窗 */
export function SheetWin({
  title,
  chip,
  chipTone = 'green',
  head,
  rows,
  widths,
  tabs,
  port,
  portSide = 'right',
  portAt,
  foot,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: Chip
  head: ReactNode[]
  rows: SheetRow[]
  widths?: string[]
  tabs?: string[]
  port?: string
  portSide?: Side
  portAt?: number
  foot?: ReactNode
}) {
  return (
    <Win title={title} icon={<IconGrid size={14} />} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <Sheet head={head} rows={rows} widths={widths} tabs={tabs} />
      {foot && <div className="ed-foot">{foot}</div>}
    </Win>
  )
}

/* ───────── 對帳 ───────── */

export interface TallyPart {
  n: number | null
  /** 目標值（實驗用） */
  goal?: number
}

/**
 * 原始 = 成功 + 不合格 + 重複。
 * shown：依序露出幾個數字（0~4），verdict：最後的結論
 */
export function Tally({
  total,
  ok,
  bad,
  dup,
  shown = 4,
  verdict,
  unit = '筆',
  labels = ['原始', '成功', '不合格', '重複'],
}: {
  total: TallyPart
  ok: TallyPart
  bad: TallyPart
  dup: TallyPart
  shown?: number
  verdict?: { tone: 'safe' | 'danger' | 'warn'; text: ReactNode } | null
  unit?: string
  labels?: [string, string, string, string]
}) {
  const parts: [TallyPart, string, string][] = [
    [total, labels[0], 'total'],
    [ok, labels[1], 'ok'],
    [bad, labels[2], 'bad'],
    [dup, labels[3], 'dup'],
  ]
  const ops = ['=', '+', '+']
  return (
    <div className="tly">
      <div className="tly-eq">
        {parts.map(([p, label, cls], i) => {
          const on = i < shown && p.n !== null
          const hit = p.goal !== undefined && p.n !== null ? (p.n === p.goal ? ' hit' : ' miss') : ''
          return (
            <span key={cls} className="tly-cell">
              {i > 0 && <i className="tly-op">{ops[i - 1]}</i>}
              <span className={`tly-n ${cls}${on ? ' on' : ''}${on ? hit : ''}`}>
                <b key={on ? `${p.n}` : 'x'}>{on ? p.n : '–'}</b>
                <em>
                  {label}
                  {on && <small>{unit}</small>}
                </em>
                {p.goal !== undefined && <u>目標 {p.goal}</u>}
              </span>
            </span>
          )
        })}
      </div>
      {verdict && (
        <div className={`tly-verdict ${verdict.tone}`} key={String(verdict.tone)}>
          {verdict.text}
        </div>
      )}
    </div>
  )
}
