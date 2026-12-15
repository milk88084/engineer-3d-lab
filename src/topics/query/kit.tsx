import type { ReactNode } from 'react'
import { IconLayers, IconMail } from '../../components/icons'
import { Browser, DevTools, useCur } from '../../real/Browser'
import type { DtTab, UrlPart } from '../../real/Browser'
import { Win } from '../../real/panels'
import { NetPanel } from '../rendering/rdt'
import type { WfRow } from '../rendering/rdt'
import { CatArt } from '../rendering/shop'
import './query.css'

/* ═══════════════════════════════════════════════════════════════
   TanStack Query 課的畫面元件：
     QBrowser   —— 你的瀏覽器：喵喵商店後台 + DevTools 的 Network
     AdminPage  —— 後台頁面。虛線框起來的是一個一個 React 元件（各自呼叫 useQuery）
     QueryPanel —— QueryClient 的快取：每一把 queryKey 一列，狀態、有幾個元件在用
     Flags      —— useQuery 回傳的幾個旗標（status、fetchStatus…）
     QcTree     —— QueryClient → QueryCache → Query → Observer 的結構
     Compare    —— 新舊資料逐筆比對（structural sharing）
   ═══════════════════════════════════════════════════════════════ */

/* ───────── 商品資料 ───────── */

export interface Product {
  id: number
  name: string
  price: number
  stock: number
}

export const PRODUCTS: Product[] = [
  { id: 42, name: '最舒服的貓窩', price: 1280, stock: 12 },
  { id: 7, name: '逗貓棒', price: 199, stock: 40 },
  { id: 15, name: '貓抓板', price: 450, stock: 8 },
]

/** 改一筆商品的某些欄位，回傳新的清單 */
export function patch(list: Product[], id: number, p: Partial<Product>): Product[] {
  return list.map((x) => (x.id === id ? { ...x, ...p } : x))
}

export const money = (n: number) => `NT$ ${n.toLocaleString('en-US')}`

/* ───────── 瀏覽器 ───────── */

const ADMIN_URL: UrlPart[] = [
  ['shop.example', 'host'],
  ['/admin/products', 'path'],
]
const MAIL_URL: UrlPart[] = [
  ['mail.example', 'host'],
  ['/inbox', 'path'],
]
const TABS: DtTab[] = ['Elements', 'Console', 'Network', 'Application']
/** Network 六欄的寬度 */
const NET_W = [31, 11, 10, 12, 12, 24]

export function QBrowser({
  page,
  net,
  netEmpty = '頁面發出的 API 請求會列在這裡。',
  loading,
  note,
  away,
  mailTab,
}: {
  page: ReactNode
  net: WfRow[]
  netEmpty?: string
  loading?: boolean
  note?: ReactNode
  /** 切到別的分頁（信箱）去了：DevTools 是跟著分頁的，一起收起來 */
  away?: boolean
  /** 旁邊多開一個「信箱」分頁 */
  mailTab?: boolean
}) {
  return (
    <Browser
      who="other"
      owner="你的瀏覽器"
      scope="you"
      port="browser"
      portY={0.3}
      site={away ? 'mail' : 'shop'}
      tab={away ? '收件匣' : '喵喵商店後台'}
      tabsBefore={away ? [{ title: '喵喵商店後台', site: 'shop' }] : undefined}
      tabsAfter={mailTab && !away ? [{ title: '收件匣', site: 'mail' }] : undefined}
      url={away ? MAIL_URL : ADMIN_URL}
      cookie={null}
      dimWhileLoading={false}
      loading={loading}
      note={note}
      devtools={
        away ? undefined : (
          <DevTools tab="Network" tabs={TABS} height={134}>
            {/* 最新的一列標成剛出現：列表放不下時，DevTools 會捲到它 */}
            <NetPanel rows={net.map((r, i) => (i === net.length - 1 ? { ...r, fresh: true } : r))} widths={NET_W} span={330} empty={netEmpty} />
          </DevTools>
        )
      }
    >
      {page}
    </Browser>
  )
}

/* ───────── 後台頁面 ───────── */

const BAG = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 8h14l-1.500 12h-11zM9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
)

/** 一個元件在畫面上的狀態 */
export interface CompView {
  /** pending：完全沒有資料（轉圈）；ok：有資料；error：放棄了 */
  state: 'pending' | 'ok' | 'error'
  /** 已經有資料，背景正在重抓（isFetching） */
  fetching?: boolean
  /** 名牌上的「重畫 N 次」 */
  renders?: number
  /** 名牌旁邊的小字 */
  tag?: ReactNode
  /** 轉圈時的文字 */
  wait?: ReactNode
}

/** 剛變的那一格：閃一下 */
export interface Changed {
  id: number
  field: 'price' | 'stock'
}

function Comp({ name, v, className = '', children, onError }: { name: string; v: CompView; className?: string; children: ReactNode; onError?: ReactNode }) {
  return (
    <section className={`tq-comp ${v.state}${v.fetching ? ' fetching' : ''} ${className}`}>
      <span className="tq-comp-name">
        {`<${name} />`}
        {v.renders !== undefined && (
          <em key={v.renders} className={v.renders > 0 ? 'bump' : ''}>
            重畫 {v.renders} 次
          </em>
        )}
        {v.tag && <b key={String(v.tag)}>{v.tag}</b>}
      </span>
      {v.fetching && v.state === 'ok' && (
        <span className="tq-upd">
          <i className="tq-spin" />
          背景更新中
        </span>
      )}
      {v.state === 'pending' ? (
        <div className="tq-wait">
          <i className="tq-spin" />
          {v.wait ?? '載入中…'}
        </div>
      ) : v.state === 'error' ? (
        onError
      ) : (
        children
      )}
    </section>
  )
}

function Cell({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? (
    <b className="tq-chg" key="chg">
      {children}
    </b>
  ) : (
    <span>{children}</span>
  )
}

function Table({ items, changed, compact }: { items: Product[]; changed?: Changed | null; compact?: boolean }) {
  return (
    <div className={`tq-table${compact ? ' compact' : ''}`}>
      <div className="tq-tr head">
        <span>商品</span>
        <span>價格</span>
        {!compact && <span>庫存</span>}
      </div>
      {items.map((p) => (
        <div className="tq-tr" key={p.id}>
          <span>
            <i>#{p.id}</i>
            {p.name}
          </span>
          <Cell on={changed?.id === p.id && changed.field === 'price'}>{money(p.price)}</Cell>
          {!compact && <Cell on={changed?.id === p.id && changed.field === 'stock'}>{p.stock}</Cell>}
        </div>
      ))}
    </div>
  )
}

export interface AdminPageProps {
  /** products：商品列表；orders：訂單；detail：單一商品；edit：列表＋編輯價格 */
  view: 'products' | 'orders' | 'detail' | 'edit'
  items?: Product[]
  changed?: Changed | null
  /** <ProductTable /> */
  table?: CompView
  /** <ProductCount /> */
  count?: CompView
  /** 錯誤訊息（table / count 是 error 時顯示） */
  error?: string
  pressed?: 'products' | 'orders' | 'retry' | 'save' | null
  /** detail：目前選的商品，和 <ProductDetail /> 的狀態 */
  detail?: { id: number | null; v: CompView }
  /** edit：價格欄位 */
  edit?: { value: string; focus?: boolean; saving?: boolean; saved?: boolean; v: CompView }
}

export function AdminPage({ view, items = PRODUCTS, changed, table = { state: 'ok' }, count = { state: 'ok' }, error = 'HTTP 503', pressed, detail, edit }: AdminPageProps) {
  const c = useCur()
  const onProducts = view !== 'orders'
  const errBox = (
    <div className="tq-err">
      <span>載入失敗：{error}</span>
      <span className={`tq-btn${pressed === 'retry' ? ' pressed' : ''}`} {...c('retry')}>
        重試
      </span>
    </div>
  )
  const totalStock = items.reduce((s, p) => s + p.stock, 0)
  return (
    <div className="tq-page">
      <header className="tq-top">
        <span className="tq-logo">
          {BAG}
          喵喵商店後台
        </span>
        <nav className="tq-nav">
          <span className={`${onProducts ? 'on' : ''}${pressed === 'products' ? ' pressed' : ''}`} {...c('nav-products')}>
            商品
          </span>
          <span className={`${view === 'orders' ? 'on' : ''}${pressed === 'orders' ? ' pressed' : ''}`} {...c('nav-orders')}>
            訂單
          </span>
        </nav>
      </header>

      <div className="tq-body">
        {view === 'products' && (
          <>
            <Comp name="ProductCount" v={count} className="tq-countbox" onError={<div className="tq-err small">—</div>}>
              <div className="tq-count">
                上架商品 <b>{items.length}</b> 件<span>・</span>庫存合計 <b key={totalStock}>{totalStock}</b>
              </div>
            </Comp>
            <Comp name="ProductTable" v={table} className="grow" onError={errBox}>
              <Table items={items} changed={changed} />
            </Comp>
          </>
        )}

        {view === 'orders' && (
          <section className="tq-orders">
            <h5>今天的訂單</h5>
            {[
              ['#1032', '小美', '貓窩 ×1', '已付款'],
              ['#1031', '阿哲', '逗貓棒 ×3', '出貨中'],
              ['#1030', '小芸', '貓抓板 ×2', '已送達'],
            ].map(([no, who, what, st]) => (
              <div className="tq-order" key={no}>
                <i>{no}</i>
                <span>{who}</span>
                <span>{what}</span>
                <em>{st}</em>
              </div>
            ))}
            <p>這一頁沒有用到商品資料：商品頁的元件都卸下了。</p>
          </section>
        )}

        {view === 'detail' && detail && (
          <>
            <div className="tq-chips">
              {PRODUCTS.map((p) => (
                <span key={p.id} className={detail.id === p.id ? 'on' : ''} {...c(`chip-${p.id}`)}>
                  #{p.id} {p.name.replace('最舒服的', '')}
                </span>
              ))}
            </div>
            {detail.id === null ? (
              <div className="tq-pick">點一個商品，看它的詳細資料</div>
            ) : (
              <Comp name="ProductDetail" v={detail.v} className="grow">
                {(() => {
                  const p = items.find((x) => x.id === detail.id) ?? PRODUCTS[0]
                  return (
                    <div className="tq-detail" key={p.id}>
                      <div className="tq-img">
                        <CatArt />
                      </div>
                      <div>
                        <h4>{p.name}</h4>
                        <p>
                          {money(p.price)}　・　庫存 {p.stock}
                        </p>
                        <code>{`queryKey: ['products', ${p.id}]`}</code>
                      </div>
                    </div>
                  )
                })()}
              </Comp>
            )}
          </>
        )}

        {view === 'edit' && edit && (
          <div className="tq-split">
            <Comp name="ProductTable" v={table} className="grow">
              <Table items={items} changed={changed} compact />
            </Comp>
            <Comp name="ProductEditor" v={edit.v} className="grow">
              <div className="tq-edit">
                <h4>
                  <i>#42</i> 最舒服的貓窩
                </h4>
                <label>價格</label>
                <span className={`tq-field${edit.focus ? ' focus' : ''}`} {...c('price')}>
                  NT$ {edit.value}
                  {edit.focus && <i className="tq-caret" />}
                </span>
                <span className={`tq-btn primary${pressed === 'save' ? ' pressed' : ''}${edit.saved ? ' done' : ''}`} {...c('save')}>
                  {edit.saved ? '已儲存 ✓' : edit.saving ? '儲存中…' : '儲存'}
                </span>
              </div>
            </Comp>
          </div>
        )}
      </div>
    </div>
  )
}

/** 切到別的分頁時看到的信箱 */
export function MailAway() {
  return (
    <div className="tq-mail">
      <header>
        <IconMail size={13} /> 收件匣
      </header>
      {[
        ['供應商', '下週貓砂到貨時間'],
        ['小美', 'Re: 退貨申請'],
        ['系統通知', '本月營收報表已產生'],
      ].map(([from, sub]) => (
        <div key={sub}>
          <b>{from}</b>
          <span>{sub}</span>
        </div>
      ))}
    </div>
  )
}

/* ───────── QueryClient 的快取 ───────── */

export type QState = 'pending' | 'fetching' | 'fresh' | 'stale' | 'inactive' | 'error' | 'gone'

export interface QRow {
  /** queryKey，例如 ['products', 42] */
  k: string
  state: QState
  /** 有幾個元件（Observer）在用 */
  obs: number
  info?: ReactNode
  /** 剛被動到：閃一下 */
  hot?: boolean
}

const STATE_LABEL: Record<QState, string> = {
  pending: 'pending',
  fetching: 'fetching',
  fresh: 'fresh',
  stale: 'stale',
  inactive: 'inactive',
  error: 'error',
  gone: '已刪除',
}

export function QueryPanel({ rows, foot, chip = '在 JavaScript 記憶體裡', port = 'qcp' }: { rows: QRow[]; foot?: ReactNode; chip?: ReactNode; port?: string }) {
  return (
    <Win title="QueryClient 的快取" icon={<IconLayers size={14} />} chip={chip} chipTone="lav" port={port} portAt={0.32}>
      <div className="tq-qc">
        <div className="tq-qc-row head">
          <span>queryKey</span>
          <span>狀態</span>
          <span title="有幾個元件在用">元件</span>
          <span />
        </div>
        {rows.length === 0 && <div className="tq-qc-empty">（快取是空的）</div>}
        {rows.map((r) => (
          <div key={r.k} className={`tq-qc-row ${r.state}${r.hot ? ' hot' : ''}`}>
            <code>{r.k}</code>
            <b className={`tq-st ${r.state}`} key={r.state}>
              {STATE_LABEL[r.state]}
            </b>
            <span className="tq-obs" key={r.obs}>
              {r.obs}
            </span>
            <em>{r.info}</em>
          </div>
        ))}
        {foot && <div className="tq-qc-foot">{foot}</div>}
      </div>
    </Win>
  )
}

/** useQuery 回傳的旗標：[名稱, 值, 剛變] */
export function Flags({ rows }: { rows: [string, string, boolean?][] }) {
  return (
    <div className="tq-flags">
      {rows.map(([k, v, hot]) => (
        <span key={k} className={hot ? 'hot' : ''}>
          {k}: <b key={v}>{v}</b>
        </span>
      ))}
    </div>
  )
}

/* ───────── 背後的結構 ───────── */

export interface TreeRow {
  id: string
  depth: number
  text: ReactNode
  note?: ReactNode
  /** hot：正在發生；skip：比對後決定不通知；last：同一層的最後一個（畫 └） */
  tone?: 'hot' | 'skip'
  last?: boolean
}

export function QcTree({ rows }: { rows: TreeRow[] }) {
  return (
    <div className="tq-tree">
      {rows.map((r) => (
        <div key={r.id} className={`tq-tree-row${r.tone ? ` ${r.tone}` : ''}`} style={{ paddingLeft: 8 + r.depth * 15 }}>
          {r.depth > 0 && <i>{r.last ? '└' : '├'}</i>}
          <code>{r.text}</code>
          {r.note && <em key={String(r.tone)}>{r.note}</em>}
        </div>
      ))}
    </div>
  )
}

export interface CmpRow {
  k: string
  old: string
  neu: string
  same: boolean
}

export function Compare({ rows, result }: { rows: CmpRow[]; result?: ReactNode }) {
  return (
    <div className="tq-cmp">
      <div className="tq-cmp-row head">
        <span />
        <span>舊的 data</span>
        <span />
        <span>新抓回來的</span>
        <span>結果</span>
      </div>
      {rows.map((r) => (
        <div key={r.k} className={`tq-cmp-row ${r.same ? 'same' : 'diff'}`}>
          <i>{r.k}</i>
          <span>{r.old}</span>
          <b>{r.same ? '=' : '≠'}</b>
          <span>{r.neu}</span>
          <em>{r.same ? '沿用舊物件' : '用新的'}</em>
        </div>
      ))}
      {result && <div className="tq-cmp-result">{result}</div>}
    </div>
  )
}
