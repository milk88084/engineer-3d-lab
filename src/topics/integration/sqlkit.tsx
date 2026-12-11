import type { ReactNode } from 'react'
import { IconCode } from '../../components/icons'
import { CodeLines, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import type { Timeline } from '../../scene/useTimeline'
import './sql.css'

/* ═══════════════════════════════════════════════════════════════
   「SQL 與資料庫基本功」這一課和「SQL 練習台」共用的小元件：
     QTable  —— 資料表（欄位名稱下面附中文，列可以標成符合 / 不符合 / 分組顏色）
     Verdict —— 一句結論（好 / 壞）
     SqlWin  —— 課程左邊的查詢視窗（每一行旁邊附白話翻譯）
     IndexRace —— 索引那一幕：一頁一頁翻 vs. 先查目錄
   ═══════════════════════════════════════════════════════════════ */

/** 欄位：英文欄位名稱＋中文意思 */
export type QCol = string | [string, string]

export interface QRow {
  cells: ReactNode[]
  /** hit：符合條件；dim：被篩掉；bad：失敗；g1~g4：分組的顏色 */
  tone?: 'hit' | 'dim' | 'bad' | 'g1' | 'g2' | 'g3' | 'g4'
  /** 刪除線（被退回的列） */
  strike?: boolean
  /** 剛出現：閃一下 */
  fresh?: boolean
  /** 列尾的小字（「✓ 寫進去了」） */
  note?: ReactNode
}

/** flat：欄位的中文意思放在同一行（省高度） */
export function QTable({
  cols,
  rows,
  widths,
  hl,
  empty = '（沒有資料）',
  more,
  notes,
  flat,
}: {
  cols: QCol[]
  rows: QRow[]
  widths?: string[]
  hl?: number[]
  empty?: ReactNode
  more?: ReactNode
  notes?: boolean
  flat?: boolean
}) {
  return (
    <div className={`sq-tbl${flat ? ' flat' : ''}`}>
      <table>
        {widths && (
          <colgroup>
            {widths.map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
            {notes && <col />}
          </colgroup>
        )}
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={i} className={hl?.includes(i) ? 'hl' : undefined}>
                {typeof c === 'string' ? (
                  <code>{c}</code>
                ) : (
                  <>
                    <code>{c[0]}</code>
                    <small>{c[1]}</small>
                  </>
                )}
              </th>
            ))}
            {notes && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr className="sq-empty">
              <td colSpan={cols.length + (notes ? 1 : 0)}>{empty}</td>
            </tr>
          )}
          {rows.map((r, i) => (
            <tr key={i} className={`${r.tone ?? ''}${r.strike ? ' strike' : ''}${r.fresh ? ' fresh' : ''}`}>
              {r.cells.map((c, j) => (
                <td key={j} className={hl?.includes(j) ? 'hl' : undefined}>
                  {c}
                </td>
              ))}
              {notes && <td className="sq-note">{r.note}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {more && <div className="sq-more">{more}</div>}
    </div>
  )
}

export function Verdict({ tone, children }: { tone: 'good' | 'bad' | 'info'; children: ReactNode }) {
  return (
    <p className={`sq-verdict ${tone}`} key={tone}>
      {children}
    </p>
  )
}

/** 課程左邊的查詢視窗：plain 是放在程式下面的「白話對照」 */
export function SqlWin({ title, chip, rows, foot, plain }: { title: ReactNode; chip?: ReactNode; rows: CodeRow[]; foot?: ReactNode; plain?: [ReactNode, ReactNode][] }) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip ?? '你打的 SQL ＋ 白話翻譯'} chipTone="lav" port="sql" portSide="right" portAt={0.2}>
      <div className="ed-tabs">
        <span className="ed-tab on">query.sql</span>
      </div>
      <div className="ed-body">
        <CodeLines rows={rows} lang="sql" />
      </div>
      {plain && (
        <dl className="sq-plain">
          <dt>白話對照</dt>
          {plain.map(([k, v], i) => (
            <div key={i}>
              <b>{k}</b>
              <span>{v}</span>
            </div>
          ))}
        </dl>
      )}
      {foot && <div className="ed-foot">{foot}</div>}
    </Win>
  )
}

const money = (n: number) => n.toLocaleString('en-US')

/** 索引那一幕：沒有索引從頭翻到尾、有索引先查目錄 */
export function IndexRace({ t }: { t: Timeline }) {
  const SCAN_FROM = 0.8
  const SCAN_TO = 4.0
  // 掃描進度：切成 32 小步（時間軸只在這些時間點重畫）
  const STEPS = 32
  const p = [...Array(STEPS).keys()].filter((k) => t.at(SCAN_FROM + ((k + 1) * (SCAN_TO - SCAN_FROM)) / STEPS)).length / STEPS
  const pages = 40
  const read = Math.round(p * pages)
  const HITS = [3, 17, 29]
  const fastOn = t.at(5.4)
  const tocShown = [5.9, 6.3, 6.6, 6.9].filter((s) => t.at(s)).length
  const scanned = t.at(SCAN_TO) ? 1000000 : Math.round(p * 1000000)
  return (
    <div className="sq-race">
      <div className={`sq-lane slow${t.at(0.2) ? '' : ' off'}`}>
        <h6>
          沒有索引<em>一頁一頁從頭翻到尾</em>
        </h6>
        <div className="sq-pages" aria-hidden="true">
          {Array.from({ length: pages }, (_, i) => (
            <i key={i} className={i < read ? (HITS.includes(i) ? 'hit' : 'read') : undefined} />
          ))}
        </div>
        <div className="sq-stat">
          <span>
            看過 <b>{money(scanned)}</b> 筆
          </span>
          <span>
            花了 <b className="t">{t.at(SCAN_TO) ? '2.4 秒' : '…'}</b>
          </span>
        </div>
      </div>
      <div className={`sq-lane fast${fastOn ? '' : ' off'}`}>
        <h6>
          有索引<em>先翻目錄，直接跳到那幾頁</em>
        </h6>
        <div className="sq-toc">
          {tocShown > 0 && <b>索引：C1 →</b>}
          {['第 3 頁', '第 17 頁', '第 29 頁'].slice(0, Math.max(0, tocShown - 1)).map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        <div className="sq-stat">
          <span>
            看過 <b>{fastOn && tocShown === 4 ? '37' : '–'}</b> 筆
          </span>
          <span>
            花了 <b className="t">{fastOn && tocShown === 4 ? '0.01 秒' : '…'}</b>
          </span>
        </div>
      </div>
      <div className="sq-race-foot">
        <b>代價：</b>目錄也要維護。每次新增、修改資料，資料庫都要順便更新目錄，所以<b>寫入會慢一點</b>。只幫「常常拿來找資料」的欄位建索引，不是越多越好。
      </div>
    </div>
  )
}
