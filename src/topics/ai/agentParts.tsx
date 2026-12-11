import type { ReactNode } from 'react'
import { IconCode } from '../../components/icons'
import { useCur } from '../../real/Browser'
import { Win } from '../../real/panels'
import './agentParts.css'

/* ═══════════════════════════════════════════════════════════════
   RAG、Agent 迴圈、AI 資安這三課用到的畫面：
     ChunkDoc   —— 原始文件，依段落上色，切開的地方畫一條剪刀線
     ChunkList  —— 切好的段落（出處、相似度分數）
     VecMap     —— 「意思地圖」：意思接近的段落，點也靠得近
     Cite       —— 回答裡的引用小標籤
     LoopDial   —— Agent 迴圈：規劃 → 呼叫工具 → 讀結果 → 判斷
     FailList   —— 一張一張的失敗案例（徵兆、原因、怎麼改）
   ═══════════════════════════════════════════════════════════════ */

/** 段落的顏色（依段落編號輪流） */
const CHUNK_TONE = ['c0', 'c1', 'c2', 'c3', 'c4']

/* ───────── 原始文件 ───────── */

export interface DocLine {
  text: string
  /** 屬於第幾段（從 0 開始）；沒有就是不屬於任何段落 */
  chunk?: number
  /** 標題列 */
  head?: boolean
}

export function ChunkDoc({
  title,
  chip,
  chipTone = 'lav',
  lines,
  cuts = 0,
  colored = 0,
  hl,
  port = 'doc',
  portSide = 'right',
  portAt = 0.3,
  foot,
}: {
  title: ReactNode
  chip?: ReactNode
  chipTone?: 'pink' | 'lav' | 'green' | 'yellow'
  lines: DocLine[]
  /** 已經切了幾刀（段落之間的剪刀線，依順序出現） */
  cuts?: number
  /** 前幾段已經上色 */
  colored?: number
  /** 要特別標出來的行（引用的原文） */
  hl?: number[]
  port?: string
  portSide?: 'left' | 'right'
  portAt?: number
  foot?: ReactNode
}) {
  // 段落交界的行（依順序），只有前 cuts 個畫出剪刀線
  const boundaries = lines.map((l, i) => i > 0 && l.chunk !== undefined && lines[i - 1].chunk !== undefined && lines[i - 1].chunk !== l.chunk)
  const cutRows = new Set(boundaries.flatMap((b, i) => (b ? [i] : [])).slice(0, cuts))
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone={chipTone} port={port} portSide={portSide} portAt={portAt}>
      <div className="agp-doc">
        {lines.map((l, i) => {
          const showCut = cutRows.has(i)
          const tone = l.chunk !== undefined && l.chunk < colored ? CHUNK_TONE[l.chunk % CHUNK_TONE.length] : ''
          return (
            <div key={i} className="agp-doc-row">
              {showCut && (
                <div className="agp-cut" aria-hidden="true">
                  <span>✂</span>
                </div>
              )}
              <div className={`agp-line ${tone}${l.head ? ' head' : ''}${hl?.includes(i) ? ' hl' : ''}`}>{l.text || ' '}</div>
            </div>
          )
        })}
      </div>
      {foot && <div className="agp-foot">{foot}</div>}
    </Win>
  )
}

/* ───────── 切好的段落 ───────── */

export interface Chunk {
  id: string
  no: number
  title: ReactNode
  text: ReactNode
  src: ReactNode
  /** 顏色（和 ChunkDoc 的段落編號一致） */
  color: number
  score?: number
  /** hit：被找到、拿去用；bad：拿錯了；cut：被切壞；dim：沒被選上 */
  tone?: 'hit' | 'bad' | 'cut' | 'dim'
  fresh?: boolean
}

export function ChunkList({
  title = '切好的段落',
  chip,
  items,
  port = 'chunks',
  portAt = 0.3,
  foot,
  empty,
  compact,
}: {
  title?: ReactNode
  chip?: ReactNode
  items: Chunk[]
  port?: string
  portAt?: number
  foot?: ReactNode
  empty?: ReactNode
  /** 一段只佔一行（標題和內容排在同一行） */
  compact?: boolean
}) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone="green" port={port} portAt={portAt}>
      <div className={`agp-chunks${compact ? ' compact' : ''}`}>
        {items.length === 0 && empty && <div className="agp-empty">{empty}</div>}
        {items.map((c) => (
          <div key={c.id} className={`agp-chunk ${CHUNK_TONE[c.color % CHUNK_TONE.length]}${c.tone ? ` ${c.tone}` : ''}${c.fresh ? ' fresh' : ''}`}>
            <b className="agp-chunk-no">#{c.no}</b>
            <div className="agp-chunk-main">
              <span className="agp-chunk-title">{c.title}</span>
              <span className="agp-chunk-text">{c.text}</span>
            </div>
            <span className="agp-chunk-side">
              {c.score !== undefined && <em>{c.score.toFixed(2)}</em>}
              <small>{c.src}</small>
            </span>
          </div>
        ))}
      </div>
      {foot && <div className="agp-foot">{foot}</div>}
    </Win>
  )
}

/* ───────── 意思地圖 ───────── */

export interface VecPoint {
  id: string
  label: string
  /** 位置（0~1） */
  x: number
  y: number
  color: number
  hit?: boolean
  bad?: boolean
}

const MAP_W = 440
const MAP_H = 150

export function VecMap({
  title = '意思地圖（向量）',
  chip,
  points,
  query,
  linked = [],
  port = 'vmap',
  portAt = 0.4,
  foot,
}: {
  title?: ReactNode
  chip?: ReactNode
  points: VecPoint[]
  query?: { label: string; x: number; y: number } | null
  /** 和問題連起來的點（最相關的幾段） */
  linked?: string[]
  port?: string
  portAt?: number
  foot?: ReactNode
}) {
  const px = (x: number) => 24 + x * (MAP_W - 48)
  const py = (y: number) => 14 + y * (MAP_H - 28)
  return (
    <Win
      title={title}
      icon={
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="7" cy="8" r="2" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="14" cy="17" r="2" />
          <path d="M3 21h18M3 21V3" />
        </svg>
      }
      chip={chip}
      chipTone="lav"
      port={port}
      portAt={portAt}
    >
      <div className="agp-map">
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} width={MAP_W} height={MAP_H} aria-hidden="true">
          <defs>
            <pattern id="agp-grid" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M22 0H0V22" fill="none" stroke="#ece4d7" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={MAP_W} height={MAP_H} rx="8" fill="url(#agp-grid)" />
          {query &&
            linked.map((id) => {
              const p = points.find((q) => q.id === id)
              if (!p) return null
              return <line key={id} className={`agp-map-link${p.bad ? ' bad' : ''}`} x1={px(query.x)} y1={py(query.y)} x2={px(p.x)} y2={py(p.y)} />
            })}
          {points.map((p) => (
            <g key={p.id} className={`agp-map-pt ${CHUNK_TONE[p.color % CHUNK_TONE.length]}${p.hit ? ' hit' : ''}${p.bad ? ' bad' : ''}`} transform={`translate(${px(p.x)} ${py(p.y)})`}>
              <circle r={p.hit || p.bad ? 8 : 6.5} />
              <text x="11" y="4">
                {p.label}
              </text>
            </g>
          ))}
          {query && (
            <g className="agp-map-q" transform={`translate(${px(query.x)} ${py(query.y)})`}>
              <polygon points="0.0,-10.0 2.6,-3.6 9.5,-3.1 4.2,1.4 5.9,8.1 0.0,4.4 -5.9,8.1 -4.2,1.4 -9.5,-3.1 -2.6,-3.6" />
              <text x="-13" y="4" textAnchor="end">
                {query.label}
              </text>
            </g>
          )}
        </svg>
      </div>
      {foot && <div className="agp-foot">{foot}</div>}
    </Win>
  )
}

/* ───────── 引用 ───────── */

export function Cite({ n, children, tone, on }: { n: number; children: ReactNode; tone?: 'bad'; on?: boolean }) {
  const c = useCur()
  return (
    <span className={`agp-cite${tone ? ` ${tone}` : ''}${on ? ' on' : ''}`} {...c(`cite-${n}`)}>
      <b>{n}</b>
      {children}
    </span>
  )
}

/* ───────── Agent 迴圈 ───────── */

export type LoopAt = 'task' | 'plan' | 'act' | 'read' | 'judge' | 'done' | 'stop' | null

const STATIONS: { id: Exclude<LoopAt, 'task' | 'done' | 'stop' | null>; label: string; x: number; y: number }[] = [
  { id: 'plan', label: '規劃', x: 50, y: 13 },
  { id: 'act', label: '呼叫工具', x: 77, y: 50 },
  { id: 'read', label: '讀結果', x: 50, y: 87 },
  { id: 'judge', label: '判斷：完成了嗎？', x: 23, y: 50 },
]

export function LoopDial({
  at,
  lap = 0,
  limit,
  tone,
  title = 'Agent 現在在哪一步',
  chip,
  port = 'dial',
  portAt = 0.4,
  done = '完成，回報',
  stop = '停下來問人',
}: {
  at: LoopAt
  lap?: number
  /** 最多幾圈（停止條件） */
  limit?: number
  tone?: 'warn' | 'danger'
  title?: ReactNode
  chip?: ReactNode
  port?: string
  portAt?: number
  done?: string
  stop?: string
}) {
  return (
    <Win
      title={title}
      icon={
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 11a8 8 0 1 0-2.300 6.300M20 5v6h-6" />
        </svg>
      }
      chip={chip}
      chipTone={tone === 'danger' ? 'pink' : tone === 'warn' ? 'yellow' : 'lav'}
      port={port}
      portAt={portAt}
    >
      <div className={`agp-dial${tone ? ` ${tone}` : ''}`}>
        <svg className="agp-dial-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="27" ry="37" />
        </svg>
        <span className={`agp-dial-arrow a1${at === 'act' ? ' on' : ''}`}>➜</span>
        <span className={`agp-dial-arrow a2${at === 'read' ? ' on' : ''}`}>➜</span>
        <span className={`agp-dial-arrow a3${at === 'judge' ? ' on' : ''}`}>➜</span>
        <span className={`agp-dial-arrow a4${at === 'plan' && lap > 1 ? ' on' : ''}`}>➜</span>
        <div className="agp-dial-mid">
          <b key={lap}>{lap > 0 ? `第 ${lap} 圈` : '—'}</b>
          {limit !== undefined && <em>最多 {limit} 圈</em>}
        </div>
        {STATIONS.map((s) => (
          <span key={s.id} className={`agp-st${at === s.id ? ' on' : ''}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
            {s.label}
          </span>
        ))}
        <span className={`agp-st edge in${at === 'task' ? ' on' : ''}`}>收到任務 ➜</span>
        <span className={`agp-st edge out${at === 'done' ? (tone === 'danger' ? ' on bad' : ' on safe') : ''}`}>➜ {done}</span>
        <span className={`agp-st edge stop${at === 'stop' ? ' on warn' : ''}`}>➜ {stop}</span>
      </div>
    </Win>
  )
}

/* ───────── 失敗案例 ───────── */

export interface FailItem {
  id: string
  title: ReactNode
  sign: ReactNode
  cause: ReactNode
  fix?: ReactNode
  tone?: 'danger' | 'warn'
}

export function FailList({ title, chip, items, port = 'fails', portAt = 0.3 }: { title: ReactNode; chip?: ReactNode; items: FailItem[]; port?: string; portAt?: number }) {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone="pink" port={port} portAt={portAt}>
      <div className="agp-fails">
        {items.map((f) => (
          <section key={f.id} className={`agp-fail ${f.tone ?? 'danger'}`}>
            <h6>{f.title}</h6>
            <dl>
              <dt>徵兆</dt>
              <dd>{f.sign}</dd>
              <dt>原因</dt>
              <dd>{f.cause}</dd>
              {f.fix && (
                <>
                  <dt>怎麼改</dt>
                  <dd>{f.fix}</dd>
                </>
              )}
            </dl>
          </section>
        ))}
      </div>
    </Win>
  )
}

/* ───────── Agent 的規則（停止條件、權限） ───────── */

export interface RuleGroup {
  name: ReactNode
  items: { id: string; label: ReactNode; note?: ReactNode; state?: 'set' | 'hit' | 'block' }[]
}

export function RulesWin({ title = 'Agent 的規則', chip, groups, port = 'rules', portAt = 0.3 }: { title?: ReactNode; chip?: ReactNode; groups: RuleGroup[]; port?: string; portAt?: number }) {
  return (
    <Win
      title={title}
      icon={
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6z" />
        </svg>
      }
      chip={chip}
      chipTone="green"
      port={port}
      portAt={portAt}
    >
      <div className="agp-rules">
        {groups.map((g, gi) => (
          <section key={gi}>
            <h6>{g.name}</h6>
            {g.items.map((r) => (
              <div key={r.id} className={`agp-rule ${r.state ?? 'set'}`}>
                <i>{r.state === 'hit' ? '!' : r.state === 'block' ? '✕' : '✓'}</i>
                <span>{r.label}</span>
                {r.note && <em key={String(r.state)}>{r.note}</em>}
              </div>
            ))}
          </section>
        ))}
      </div>
    </Win>
  )
}
