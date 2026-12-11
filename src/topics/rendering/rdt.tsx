import type { ReactNode } from 'react'
import { renderCode } from '../../components/CodeBlock'
import { DevTools, DtConsole } from '../../real/Browser'
import type { ConsoleRow, DtTab } from '../../real/Browser'
import { Win } from '../../real/panels'
import { SHOP_BOX, useShopSize } from './shop'
import type { ShopEl } from './shop'
import './rendering.css'

/* ═══════════════════════════════════════════════════════════════
   渲染課用的 DevTools 面板。
   都照著 Chrome DevTools 真正的樣子做：Network 的瀑布圖、Elements 的
   盒模型、Paint Profiler 的繪圖指令、Layers 的 3D 圖層、Performance 的時間軸。
   ═══════════════════════════════════════════════════════════════ */

export const RDT_TABS: DtTab[] = ['Elements', 'Console', 'Network', 'Performance', 'Layers']

const DT_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 4h12v6M4 4v12h6M12 12l8 3-3.500 1.500L15 20z" />
  </svg>
)

/** 獨立出來的 DevTools 視窗（Chrome 可以把 DevTools 拆成單獨的視窗） */
export function DevToolsWin({ tab, dots, children }: { tab: DtTab; dots?: Partial<Record<DtTab, boolean>>; children: ReactNode }) {
  return (
    <Win title="DevTools - shop.example/" icon={DT_ICON} chip="開發者工具" chipTone="lav">
      <DevTools fill tab={tab} tabs={RDT_TABS} badges={dots}>
        {children}
      </DevTools>
    </Win>
  )
}

/* ───────── Network：請求列表 + 瀑布圖 + 回應內容 ───────── */

export interface WfRow {
  name: string
  status: string
  type: string
  size: string
  time: string
  /** 瀑布圖上的開始 / 結束（毫秒） */
  start: number
  end: number
  pending?: boolean
  sel?: boolean
  fresh?: boolean
  /** 同名的請求（例如預檢和正式請求）用它區分 */
  id?: string
  tone?: 'danger' | 'safe' | 'dim'
}

export type NetDetailTab = 'Headers' | 'Preview' | 'Response' | 'Timing'

const NET_WIDTHS = [25, 12, 15, 11, 12, 25]

export function NetPanel({
  rows,
  span = 300,
  detail,
  detailLabel,
  detailTab = 'Response',
  empty = '按下 Enter 之後，這一頁發出的每個請求都會列在這裡。',
  foot,
  toolbar,
  widths = NET_WIDTHS,
}: {
  rows: WfRow[]
  span?: number
  detail?: ReactNode
  detailLabel?: string
  /** 下方詳細內容停在哪個分頁 */
  detailTab?: NetDetailTab
  empty?: string
  /** 列表底下的統計列，例如「4 requests · 233 kB transferred」 */
  foot?: ReactNode
  /** 列表上方的工具列（Disable cache 之類的勾選框） */
  toolbar?: ReactNode
  /** 六欄的寬度（%） */
  widths?: number[]
}) {
  return (
    <div className="rd-net">
      {toolbar}
      <table className="dt-table">
        <colgroup>
          {widths.map((w, i) => (
            <col key={i} style={{ width: `${w}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th>Type</th>
            <th>Size</th>
            <th>Time</th>
            <th>Waterfall</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id ?? r.name} className={`${r.sel ? 'rd-sel' : ''}${r.fresh ? ' fresh' : ''}${r.pending ? ' dim' : ''}${r.tone ? ` ${r.tone}` : ''}`}>
              <td className="mono">{r.name}</td>
              <td>{r.status}</td>
              <td>{r.type}</td>
              <td>{r.size}</td>
              <td>{r.time}</td>
              <td className="rd-wf">
                <i
                  className={r.pending ? 'pending' : ''}
                  style={{ left: `${(r.start / span) * 100}%`, width: `${Math.max(3, ((r.end - r.start) / span) * 100)}%` }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <div className="dt-empty">{empty}</div>}
      {foot && <div className="rd-net-foot">{foot}</div>}
      {detail && (
        <div className="rd-net-detail">
          <div className="rd-subtabs">
            <span className="x">✕</span>
            {(['Headers', 'Preview', 'Response', 'Timing'] as NetDetailTab[]).map((t) => (
              <span key={t} className={t === detailTab ? 'on' : ''}>
                {t}
              </span>
            ))}
            {detailLabel && <em>{detailLabel}</em>}
          </div>
          <div className="rd-net-body">{detail}</div>
        </div>
      )}
    </div>
  )
}

/* ───────── Elements：DOM 樹 + 側邊的 Styles / Computed / Layout ───────── */

export interface TreeLine {
  d: number
  html: string
  sel?: boolean
  /** 不在渲染樹裡（灰掉） */
  dim?: boolean
  tag?: { text: string; tone: 'ok' | 'off' }
}

export type SideTab = 'Styles' | 'Computed' | 'Layout'

export function ElementsPanel({ lines, strip, side, sideTab = 'Computed', sideKey }: { lines: TreeLine[]; strip?: ReactNode; side?: ReactNode; sideTab?: SideTab; sideKey?: string }) {
  return (
    <div className="rd-el">
      {strip && <div className="rd-strip">{strip}</div>}
      <div className="rd-tree">
        {lines.map((l, i) => (
          <div key={`${i}-${l.html}`} className={`dt-dom-line${l.sel ? ' sel' : ''}${l.dim ? ' rd-dim' : ''}`} style={{ paddingLeft: 10 + l.d * 13 }}>
            <span>{renderCode(l.html, 'html')}</span>
            {l.sel && <span className="dt-eq">== $0</span>}
            {l.tag && (
              <span className={`rd-tag ${l.tag.tone}`} key={l.tag.text}>
                {l.tag.text}
              </span>
            )}
          </div>
        ))}
      </div>
      {side && (
        <div className="rd-side">
          <div className="rd-side-tabs">
            {(['Styles', 'Computed', 'Layout'] as SideTab[]).map((t) => (
              <span key={t} className={t === sideTab ? 'on' : ''}>
                {t}
              </span>
            ))}
          </div>
          <div className="rd-side-body" key={sideKey}>
            {side}
          </div>
        </div>
      )}
    </div>
  )
}

export interface PropRow {
  prop: string
  value: string
  tone?: 'danger' | 'hot'
}

/** Computed 分頁：最後算出來的樣式 */
export function ComputedList({ rows }: { rows: PropRow[] }) {
  return (
    <div className="rd-computed">
      {rows.map((r) => (
        <div key={r.prop} className={`rd-prop${r.tone ? ` ${r.tone}` : ''}`}>
          <span className="k">{r.prop}</span>
          <span className="v">{r.value}</span>
        </div>
      ))}
    </div>
  )
}

/** Layout 分頁的盒模型：margin / border / padding / content */
export function BoxModel({ el }: { el: ShopEl }) {
  const b = useShopSize(el)
  const { m, p } = SHOP_BOX[el]
  const v = (n: number) => (n === 0 ? '-' : n)
  const cw = b ? b.w - p[1] - p[3] : 0
  const ch = b ? b.h - p[0] - p[2] : 0
  return (
    <div className="rd-bm" key={el}>
      <div className="rd-bm-m">
        <span className="lbl">margin</span>
        <span className="t">{v(m[0])}</span>
        <span className="r">{v(m[1])}</span>
        <span className="b">{v(m[2])}</span>
        <span className="l">{v(m[3])}</span>
        <div className="rd-bm-b">
          <span className="lbl">border</span>
          <span className="t">-</span>
          <span className="r">-</span>
          <span className="b">-</span>
          <span className="l">-</span>
          <div className="rd-bm-p">
            <span className="lbl">padding</span>
            <span className="t">{v(p[0])}</span>
            <span className="r">{v(p[1])}</span>
            <span className="b">{v(p[2])}</span>
            <span className="l">{v(p[3])}</span>
            <div className="rd-bm-c">{b ? `${cw} × ${ch}` : '—'}</div>
          </div>
        </div>
      </div>
      <div className="rd-bm-pos">{b ? `x ${b.x}　y ${b.y}` : ''}</div>
    </div>
  )
}

/* ───────── Paint Profiler：一條一條的繪圖指令 ───────── */

export interface PaintCmd {
  layer: string
  op: string
  arg: string
}

export function PaintProfiler({ cmds, done, drawer }: { cmds: PaintCmd[]; done: number; drawer?: ReactNode }) {
  let lastLayer = ''
  return (
    <div className="rd-pp">
      <div className="rd-pp-head">
        <span>Paint Profiler</span>
        <em>{done > 0 ? `已執行 ${done} / ${cmds.length} 條指令` : '等待繪製'}</em>
      </div>
      <div className="rd-pp-list">
        {cmds.map((c, i) => {
          const head = c.layer !== lastLayer
          lastLayer = c.layer
          const st = i < done - 1 ? 'done' : i === done - 1 ? 'now' : 'todo'
          return (
            <div key={i}>
              {head && <div className="rd-pp-layer">{c.layer}</div>}
              <div className={`rd-pp-row ${st}`}>
                <span className="no">{i + 1}</span>
                <span className="op">{c.op}</span>
                <span className="arg">{c.arg}</span>
              </div>
            </div>
          )
        })}
      </div>
      {drawer}
    </div>
  )
}

/** DevTools 下方的抽屜：Rendering 分頁的開關 */
export function RenderingDrawer({ items, onToggle }: { items: { label: string; on: boolean }[]; onToggle?: (label: string) => void }) {
  return (
    <div className="rd-drawer">
      <div className="rd-drawer-tabs">
        <span>Console</span>
        <span className="on">Rendering</span>
        <i>✕</i>
      </div>
      <div className="rd-drawer-body rd-checks">
        {items.map((it) =>
          onToggle ? (
            <button type="button" key={it.label} className={`rd-check${it.on ? ' on' : ''}`} onClick={() => onToggle(it.label)} aria-pressed={it.on}>
              <i>{it.on ? '✓' : ''}</i>
              {it.label}
            </button>
          ) : (
            <span key={it.label} className={`rd-check${it.on ? ' on' : ''}`}>
              <i>{it.on ? '✓' : ''}</i>
              {it.label}
            </span>
          ),
        )}
      </div>
    </div>
  )
}

/* ───────── Layers：把頁面拆成圖層，用 3D 看 ───────── */

function Mini({ el, scale, className }: { el: ShopEl; scale: number; className: string }) {
  const b = useShopSize(el)
  if (!b) return null
  return <i className={`rd-mini ${className}`} style={{ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale }} />
}

export function LayersPanel({ spread, sel, flat }: { spread: boolean; sel: 'root' | 'button' | null; flat?: boolean }) {
  const page = useShopSize('page')
  const btn = useShopSize('button')
  const W = 210
  const scale = page ? W / page.w : 0.4
  const H = page ? Math.round(page.h * scale) : 130
  const size = (m?: { w: number; h: number }) => (m ? `${m.w} × ${m.h}` : '—')
  return (
    <div className="rd-layers">
      <div className="rd-layers-top">
        <div className="rd-ll-list">
          <div className={`rd-ll${sel === 'root' ? ' on' : ''}`}>
            #document <em>{size(page)}</em>
          </div>
          <div className={`rd-ll sub${sel === 'button' ? ' on' : ''}`}>
            button <em>{size(btn)}</em>
          </div>
        </div>
        <div className="rd-3d">
          <div className={`rd-3d-stage${spread ? ' spread' : ''}${flat ? ' flat' : ''}`} style={{ width: W, height: H }}>
            <div className={`rd-plane root${sel === 'root' ? ' on' : ''}`}>
              <Mini el="header" scale={scale} className="header" />
              <Mini el="img" scale={scale} className="img" />
              <Mini el="h1" scale={scale} className="h1" />
            </div>
            <div className={`rd-plane top${sel === 'button' ? ' on' : ''}`}>
              <Mini el="button" scale={scale} className="btn" />
            </div>
          </div>
        </div>
      </div>
      <table className="rd-ldetail">
        <tbody>
          <tr>
            <th>Size</th>
            <td>{sel === 'button' ? size(btn) : size(page)}</td>
          </tr>
          <tr>
            <th>Compositing Reasons</th>
            <td className={sel === 'button' ? 'hot' : ''}>{sel === 'button' ? 'has a will-change: transform hint' : 'Root layer'}</td>
          </tr>
          <tr>
            <th>Paint Count</th>
            <td>1</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/* ───────── Performance：主執行緒上的工作 ───────── */

export type PerfCat = 'load' | 'style' | 'paint'
export interface PerfTask {
  name: string
  /** 顯示在「跑了哪些步驟」那一行的短名 */
  short: string
  ms: number
  cat: PerfCat
}
export interface PerfRow {
  id: string
  label: ReactNode
  tasks: PerfTask[]
}

export function PerfPanel({ rows, pxPerMs = 30, drawer }: { rows: PerfRow[]; pxPerMs?: number; drawer?: ReactNode }) {
  return (
    <div className="rd-perf">
      <div className="rd-perf-head">
        <span className="rd-rec" />
        Main 執行緒
        <span className="rd-note">數字為示範</span>
        <span className="rd-leg load">Loading</span>
        <span className="rd-leg style">Rendering</span>
        <span className="rd-leg paint">Painting</span>
      </div>
      <div className="rd-perf-rows">
        {rows.map((r) => {
          const total = r.tasks.reduce((s, t) => s + t.ms, 0)
          return (
            <div className="rd-pr" key={r.id}>
              <div className="rd-pr-label">
                <span>{r.label}</span>
                <span className="chain">
                  {r.tasks.map((t, i) => (
                    <span key={t.name}>
                      {i > 0 && <em>›</em>}
                      <i className={t.cat} />
                      {t.short}
                    </span>
                  ))}
                </span>
              </div>
              <div className="rd-pr-track">
                {r.tasks.map((t, i) => (
                  <i key={t.name} className={`rd-task ${t.cat}`} style={{ width: t.ms * pxPerMs, animationDelay: `${i * 0.12}s` }} title={`${t.name} ${t.ms} ms`}>
                    <span>{t.name}</span>
                  </i>
                ))}
                <em style={{ animationDelay: `${r.tasks.length * 0.12}s` }}>{total.toFixed(1)} ms</em>
              </div>
            </div>
          )
        })}
      </div>
      {drawer}
    </div>
  )
}

/** Console 分頁：上面是輸出，最後一行是輸入列 */
export function ConsolePanel({ rows, input, focus }: { rows: ConsoleRow[]; input: string; focus?: boolean }) {
  return (
    <div className="rd-console">
      {rows.length > 0 && <DtConsole rows={rows} />}
      <div className="rd-con-input">
        <b>›</b>
        <span>{input}</span>
        {focus && <i className="rd-caret" />}
      </div>
    </div>
  )
}

/** DevTools 下方的 Console 抽屜：最後一行是輸入列 */
export function ConsoleDrawer({ rows, input, focus }: { rows: ConsoleRow[]; input: string; focus?: boolean }) {
  return (
    <div className="rd-drawer con">
      <div className="rd-drawer-tabs">
        <span className="on">Console</span>
        <span>Rendering</span>
        <i>✕</i>
      </div>
      <div className="rd-drawer-body">
        {rows.length > 0 && <DtConsole rows={rows} />}
        <div className="rd-con-input">
          <b>›</b>
          <span>{input}</span>
          {focus && <i className="rd-caret" />}
        </div>
      </div>
    </div>
  )
}
