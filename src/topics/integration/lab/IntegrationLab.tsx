import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowRight, IconDoc, IconReplay } from '../../../components/icons'
import { markDone } from '../../../course/progress'
import '../../../lesson/sim.css'
import type { SheetCell, SheetRow } from '../../../real/ops'
import { Win } from '../../../real/panels'
import { Column, Scene, Stack } from '../../../scene/Scene'
import type { SceneFlow, SceneNode } from '../../../scene/Scene'
import { useRunClock } from '../../../scene/useTimeline'
import { SheetWin, Tally } from '../data'

/* ═══════════════════════════════════════════════════════════════
   實驗：匯入客戶的 CSV
   客戶寄來一份兩個系統合併匯出的商品清單。
   設定價格要對應哪一欄、匯入前要做哪些清洗、怎麼判斷「同一個商品」，
   按下匯入，看成功、不合格、重複各幾筆——對到客戶說的數字就完成了。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.47, 0.15, 0.38]

/* ───────── 客戶的檔案 ───────── */

interface RawRow {
  sku: string
  name: string
  /** 原價 */
  list: string
  /** 售價 */
  sale: string
  url: string
  date: string
}

/** 第一個欄位名稱前面有 BOM（試算表裡看不出來） */
const HEAD = ['編號', '名稱', '原價', '售價', '商品網址', '上架日']

const ROWS: RawRow[] = [
  { sku: 'A001', name: '貓砂 10L', list: '1,500', sale: '1,200', url: 'https://shop.example/p/1', date: '2026-03-01' },
  { sku: 'A002', name: '逗貓棒', list: '', sale: '199', url: 'https://shop.example/p/2', date: '115/03/05' },
  { sku: 'A003', name: '貓抓板', list: '650', sale: '590', url: 'https://shop.example/p/3', date: '2026-03-08' },
  { sku: 'A004', name: '貓罐頭', list: '', sale: '１０８０', url: 'https://shop.example/p/4', date: '2026-03-10' },
  { sku: 'A005', name: '飲水機', list: '1,980', sale: '', url: 'https://shop.example/p/5', date: '2026-03-11' },
  { sku: 'A003', name: '貓抓板', list: '650', sale: '590', url: 'https://shop.example/p/3?utm_source=fb', date: '2026-03-08' },
  { sku: 'A006', name: '外出籠', list: '', sale: '899', url: 'https://shop.example/p/6', date: '115/13/01' },
  { sku: 'B-17', name: '自動餵食器', list: '3,200', sale: '2,880', url: 'http://SHOP.example/p/7/', date: '2026-03-12' },
  { sku: 'A007', name: '自動餵食器', list: '3,200', sale: '2,880', url: 'https://shop.example/p/7', date: '2026-03-12' },
  { sku: 'A008', name: '貓窩', list: '', sale: '750', url: 'https://shop.example/p/8', date: '115/03/15' },
  { sku: '', name: '梳子', list: '', sale: '120', url: 'https://shop.example/p/9', date: '2026-03-16' },
  { sku: 'A010', name: '貓草', list: '80', sale: '60', url: 'https://shop.example/p/10', date: '2026-03-18' },
]

/** 客戶說的數字 */
const GOAL = { ok: 7, bad: 3, dup: 2 }

/** 試算表上的列號（第 1 列是標題） */
const rowNo = (i: number) => i + 2

/* ───────── 設定 ───────── */

type PriceCol = 'list' | 'sale'
type Dedupe = 'none' | 'sku' | 'url' | 'norm'

interface Settings {
  price: PriceCol | null
  bom: boolean
  num: boolean
  roc: boolean
  dedupe: Dedupe
}

const START: Settings = { price: null, bom: false, num: false, roc: false, dedupe: 'none' }

const DEDUPE: { id: Dedupe; label: string; key: string }[] = [
  { id: 'none', label: '不去重', key: '（不比對）' },
  { id: 'sku', label: '商品編號', key: '編號' },
  { id: 'url', label: '網址原文', key: '商品網址（原文）' },
  { id: 'norm', label: '網址正規化', key: '商品網址（去協定、網域小寫、去參數、去結尾 /）' },
]

/* ───────── 匯入的規則 ───────── */

/** 全形英數 → 半形 */
const toHalf = (s: string) => s.replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))

/** 網址正規化：去掉協定、網域轉小寫、拿掉 ? 之後的參數、去掉結尾的 / */
function normUrl(u: string): string {
  const rest = u.trim().replace(/^https?:\/\//i, '')
  const cut = rest.search(/[?#]/)
  const noQuery = cut === -1 ? rest : rest.slice(0, cut)
  const slash = noQuery.indexOf('/')
  const host = (slash === -1 ? noQuery : noQuery.slice(0, slash)).toLowerCase()
  const path = slash === -1 ? '' : noQuery.slice(slash)
  return (host + path).replace(/\/+$/, '')
}

function realDate(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

type Outcome = { kind: 'ok' } | { kind: 'bad'; why: string; cause: 'bom' | 'sku' | 'empty' | 'num' | 'roc' | 'date' } | { kind: 'dup'; of: number }

interface RunResult {
  outcomes: Outcome[]
  ok: number
  bad: number
  dup: number
}

function runImport(s: Settings): RunResult {
  const seen = new Map<string, number>()
  const outcomes = ROWS.map((r, i): Outcome => {
    if (!s.bom) return { kind: 'bad', why: '找不到「編號」欄位', cause: 'bom' }
    const sku = r.sku.trim()
    if (!sku) return { kind: 'bad', why: '沒有商品編號', cause: 'sku' }

    const rawPrice = s.price === 'list' ? r.list : r.sale
    if (!rawPrice.trim()) return { kind: 'bad', why: '價格空白', cause: 'empty' }
    const p = s.num ? toHalf(rawPrice).replace(/,/g, '') : rawPrice
    if (!/^\d+(\.\d+)?$/.test(p) || Number(p) <= 0) return { kind: 'bad', why: `價格不是數字：${rawPrice}`, cause: 'num' }

    let d = r.date
    const roc = /^(\d{2,3})\/(\d{1,2})\/(\d{1,2})$/.exec(d)
    if (roc && s.roc) d = `${Number(roc[1]) + 1911}-${roc[2].padStart(2, '0')}-${roc[3].padStart(2, '0')}`
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { kind: 'bad', why: `日期格式不對：${r.date}`, cause: 'roc' }
    if (!realDate(d)) return { kind: 'bad', why: `日期不存在：${r.date}`, cause: 'date' }

    const key = s.dedupe === 'sku' ? sku : s.dedupe === 'url' ? r.url.trim() : s.dedupe === 'norm' ? normUrl(r.url) : null
    if (key !== null) {
      const first = seen.get(key)
      if (first !== undefined) return { kind: 'dup', of: first }
      seen.set(key, i)
    }
    return { kind: 'ok' }
  })
  return {
    outcomes,
    ok: outcomes.filter((o) => o.kind === 'ok').length,
    bad: outcomes.filter((o) => o.kind === 'bad').length,
    dup: outcomes.filter((o) => o.kind === 'dup').length,
  }
}

const isGoal = (r: RunResult) => r.ok === GOAL.ok && r.bad === GOAL.bad && r.dup === GOAL.dup

/** 結果跟目標對不上時，下一步該看哪裡（一次只講一件事） */
function hint(r: RunResult, s: Settings): { title: string; text: ReactNode } {
  const has = (c: string) => r.outcomes.some((o) => o.kind === 'bad' && o.cause === c)
  if (isGoal(r))
    return {
      title: '對帳通過：12 = 7 + 3 + 2',
      text: <>每一列都有去處：7 筆寫進資料庫、3 列連同原因另存給客戶、2 列重複略過。這就是「清洗 → 驗證 → 去重 → 對帳」。</>,
    }
  if (has('bom'))
    return {
      title: `${r.bad} 列全部失敗：找不到「編號」欄位`,
      text: <>試算表裡明明有「編號」——但檔案開頭有看不見的 <b>BOM</b>，程式讀到的欄位名稱是「{'\\uFEFF'}編號」。打開「去掉 BOM」。</>,
    }
  if (s.price === 'list' && has('empty'))
    return {
      title: '很多列「價格空白」',
      text: <>價格對應到「原價」，但很多商品沒有原價。客戶要上架的價格是哪一欄？</>,
    }
  if (has('num'))
    return {
      title: '有些價格「不是數字」',
      text: <>「1,200」「１０８０」其實是合法的價格，只是有千分位、全形字。打開「全形、千分位 → 數字」。</>,
    }
  if (has('roc'))
    return {
      title: '有些日期「格式不對」',
      text: <>「115/03/05」是民國年，不是錯的日期。打開「民國年 → 西元」——轉完還是不存在的日期，才是真的不合格。</>,
    }
  if (r.ok > GOAL.ok) {
    const why =
      s.dedupe === 'none' ? (
        <>沒有去重，重複的商品也寫進去了。</>
      ) : s.dedupe === 'url' ? (
        <>網址原文比不出來：一個多了 ?utm_source、一個是大寫加結尾 /。</>
      ) : s.dedupe === 'sku' ? (
        <>用編號只抓到一組：B-17 和 A007 是兩個系統的編號，其實是同一個商品。</>
      ) : null
    return { title: `成功 ${r.ok} 筆，比客戶說的 ${GOAL.ok} 筆多`, text: <>{why}客戶說：同一個商品，網址會一樣。</> }
  }
  return { title: '數字還對不上', text: <>看看左邊每一列的結果，和右邊的不合格原因。</> }
}

/* ───────── 畫面 ───────── */

const CAST: SceneNode[] = [
  { id: 'raw', kind: 'sheet', name: 'customer.csv', at: [0.34, 0.1], info: '客戶寄來的商品清單：兩個系統合併匯出的。' },
  { id: 'etl', kind: 'server', name: '匯入程式', at: [0.7, 0.42], info: '照下方的設定：對應欄位 → 清洗 → 驗證 → 去重 → 寫入。' },
  { id: 'rejects', kind: 'doc', name: '不合格清單', at: [0.24, 0.8], info: '沒過驗證的列和原因，交回給客戶。' },
  { id: 'db', kind: 'database', name: '商品資料表', at: [0.76, 0.86], info: '成功的列寫進這裡。' },
]

/** 試算表裡的結果欄放不下完整原因，用短的；完整原因列在 rejects.csv */
const SHORT: Record<'bom' | 'sku' | 'empty' | 'num' | 'roc' | 'date', string> = {
  bom: '找不到編號',
  sku: '沒有編號',
  empty: '價格空白',
  num: '價格非數字',
  roc: '日期格式',
  date: '日期不存在',
}

function sheetRows(res: RunResult | null, shownUpTo: number): SheetRow[] {
  return ROWS.map((r, i) => {
    const o = res && i < shownUpTo ? res.outcomes[i] : null
    const result: SheetCell = !o
      ? { v: '' }
      : o.kind === 'ok'
        ? { v: '✓ 成功', tone: 'safe' }
        : o.kind === 'dup'
          ? { v: `重複（第 ${rowNo(o.of)} 列）`, tone: 'warn' }
          : { v: `✕ ${SHORT[o.cause]}`, tone: 'danger' }
    return {
      cells: [r.sku, r.name, r.list, r.sale, r.url, r.date, result],
      tone: !o ? undefined : o.kind === 'ok' ? 'safe' : o.kind === 'dup' ? 'warn' : 'danger',
      strike: o?.kind === 'dup',
    }
  })
}

function MapWin({ s }: { s: Settings }) {
  const rows: { target: string; src: ReactNode; state: '' | 'danger' | 'warn' | 'pick'; note: string }[] = [
    {
      target: '商品編號',
      src: s.bom ? 'A 編號' : <><mark>{'\\uFEFF'}</mark>編號 ≠ 編號</>,
      state: s.bom ? '' : 'danger',
      note: s.bom ? '✓' : '對不到',
    },
    { target: '品名', src: 'B 名稱', state: '', note: '✓' },
    {
      target: '價格',
      src: s.price === 'list' ? 'C 原價' : s.price === 'sale' ? 'D 售價' : '（還沒選）',
      state: s.price ? 'pick' : 'warn',
      note: s.price ? '你選的' : '要選一欄',
    },
    { target: '網址', src: 'E 商品網址', state: '', note: '✓' },
    { target: '上架日', src: 'F 上架日', state: '', note: '✓' },
  ]
  return (
    <Win title="欄位對應" icon={<IconDoc size={14} />} chip="資料庫的欄位 ← 檔案的欄位" chipTone="lav" port="map" portAt={0.3}>
      <div className="il-map">
        {rows.map((r) => (
          <div key={r.target} className={`il-map-row${r.state ? ` ${r.state}` : ''}`}>
            <b>{r.target}</b>
            <i>←</i>
            <code>{r.src}</code>
            <em>{r.note}</em>
          </div>
        ))}
      </div>
    </Win>
  )
}

function OutWin({ res, on }: { res: RunResult | null; on: boolean }) {
  const shown = res && on ? res : null
  const rejects = shown ? shown.outcomes.map((o, i) => [o, i] as const).filter(([o]) => o.kind === 'bad') : []
  const MAX = 4
  return (
    <Win title="匯入結果" icon={<IconDoc size={14} />} chip={shown ? (isGoal(shown) ? '對帳通過' : '對不上') : '還沒匯入'} chipTone={shown ? (isGoal(shown) ? 'green' : 'pink') : 'yellow'} port="out" portAt={0.25}>
      <div className="il-out">
        <Tally
          unit="列"
          total={{ n: shown ? ROWS.length : null }}
          ok={{ n: shown?.ok ?? null, goal: GOAL.ok }}
          bad={{ n: shown?.bad ?? null, goal: GOAL.bad }}
          dup={{ n: shown?.dup ?? null, goal: GOAL.dup }}
        />
        <div className="il-rej">
          <h6>rejects.csv（不合格的列＋原因）</h6>
          {rejects.length === 0 ? (
            <p className="empty">{shown ? '沒有不合格的列' : '按下匯入之後，不合格的列會列在這裡'}</p>
          ) : (
            <ul>
              {rejects.slice(0, MAX).map(([o, i]) => (
                <li key={i}>
                  <b>第 {rowNo(i)} 列</b>
                  <span>{o.kind === 'bad' ? o.why : ''}</span>
                </li>
              ))}
              {rejects.length > MAX && <li className="more">…還有 {rejects.length - MAX} 列</li>}
            </ul>
          )}
        </div>
      </div>
    </Win>
  )
}

/* ───────── 實驗室 ───────── */

export function IntegrationLab() {
  const [s, setS] = useState<Settings>(START)
  /** 最後一次匯入用的設定與結果 */
  const [last, setLast] = useState<{ s: Settings; res: RunResult } | null>(null)
  const [runs, setRuns] = useState(0)
  const clock = useRunClock()

  const stale = !!last && JSON.stringify(last.s) !== JSON.stringify(s)
  const res = last?.res ?? null
  const done = !!res && isGoal(res)

  useEffect(() => {
    if (done) markDone('lab-integration')
  }, [done])

  const set = (p: Partial<Settings>) => setS((v) => ({ ...v, ...p }))

  const run = () => {
    if (!s.price) return
    setLast({ s, res: runImport(s) })
    setRuns((n) => n + 1)
    clock.start()
  }

  const reset = () => {
    setS(START)
    setLast(null)
    setRuns(0)
    clock.clear()
  }

  // 匯入的動畫：檔案送進匯入程式 → 一列一列出結果 → 成功的寫進資料庫、不合格的另存
  const ROW_AT = (i: number) => 0.7 + i * 0.07
  const shownUpTo = res ? ROWS.filter((_, i) => clock.at(ROW_AT(i))).length : 0
  const settled = !!res && clock.at(1.7)

  const flows: SceneFlow[] = res
    ? [
        { id: `in${runs}`, from: 'raw', to: 'etl', token: 'file', label: 'customer.csv', start: 0.05, end: 0.65 },
        ...(res.ok ? [{ id: `ok${runs}`, from: 'etl', to: 'db', token: 'layers' as const, label: `寫入 ${res.ok} 筆`, start: 1.05, end: 1.65 }] : []),
        ...(res.bad ? [{ id: `bad${runs}`, from: 'etl', to: 'rejects', token: 'file' as const, label: `不合格 ${res.bad} 列`, start: 1.05, end: 1.65 }] : []),
      ]
    : []

  const nodes: SceneNode[] = CAST.map((n) => {
    if (n.id === 'etl')
      return { ...n, busy: !!res && clock.at(0.6) && !settled, tone: settled ? (done ? 'safe' : 'warn') : 'idle', badge: settled ? (done ? { text: '對帳通過', tone: 'green' } : res.dup ? { text: `重複 ${res.dup} 列`, tone: 'yellow' } : null) : null }
    if (n.id === 'db') return { ...n, tone: settled && res.ok ? 'safe' : 'idle', badge: settled && res.ok ? { text: `+${res.ok} 筆`, tone: 'green' } : null }
    if (n.id === 'rejects') return { ...n, tone: settled && res.bad ? 'warn' : 'idle', badge: settled && res.bad ? { text: `${res.bad} 列`, tone: 'yellow' } : null }
    return n
  })

  const say = !last
    ? {
        title: '客戶寄來一份商品清單，要匯進你的系統',
        text: (
          <>
            客戶說：「這是兩個系統合併匯出的，同一個商品可能出現兩次、編號也不一定一樣，但<b>網址會一樣</b>。能上架的應該有 <b>7</b> 個；有 <b>3</b> 列資料本身有問題，請列出來給我們改。」先選價格要對應哪一欄，再按匯入。
          </>
        ),
      }
    : stale
      ? { title: '設定改了', text: <>再按一次「匯入」，看結果有什麼不一樣。</> }
      : hint(last.res, last.s)

  const chip = (on: boolean, onClick: () => void, children: ReactNode, title?: string) => (
    <button type="button" className={`key sm${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on} title={title}>
      {children}
    </button>
  )

  return (
    <div className="sim il">
      <div className="sim-stage">
        <Scene
          sceneKey={`lab-integration-${runs}`}
          cols={COLS}
          nodes={nodes}
          flows={flows}
          links={[
            { from: 'raw', to: 'etl' },
            { from: 'etl', to: 'db' },
            { from: 'etl', to: 'rejects' },
            { from: 'raw', to: 'csv', kind: 'zoom' },
            { from: 'etl', to: 'map', kind: 'zoom' },
          ]}
          time={clock.time}
          ariaLabel="匯入客戶的 CSV"
          left={
            <Stack
              items={[
                {
                  id: 'csv',
                  node: (
                    <SheetWin
                      title="customer.csv（客戶寄來的檔案）"
                      chip="12 列資料"
                      chipTone="pink"
                      head={[...HEAD, '匯入結果']}
                      widths={['8%', '13%', '8%', '11%', '26%', '15%', '19%']}
                      rows={sheetRows(stale ? null : res, shownUpTo)}
                      port="csv"
                      portAt={0.15}
                      tabs={['customer.csv']}
                    />
                  ),
                },
              ]}
            />
          }
          right={
            <Column
              items={[
                { id: 'map', grow: 0.84, node: <MapWin s={s} /> },
                { id: 'out', grow: 1.1, node: <OutWin res={stale ? null : res} on={settled} /> },
              ]}
            />
          }
        />
      </div>

      <div className="sim-bar panel il-bar">
        <div className="il-picks" role="group" aria-label="匯入設定">
          <div className="il-group">
            <span className="il-group-label">
              價格欄位<em>對應到哪一欄</em>
            </span>
            <div className="il-chips">
              {chip(s.price === 'list', () => set({ price: 'list' }), <><i>C</i> 原價</>)}
              {chip(s.price === 'sale', () => set({ price: 'sale' }), <><i>D</i> 售價</>)}
            </div>
          </div>
          <div className="il-group">
            <span className="il-group-label">
              清洗<em>匯入前先整理</em>
            </span>
            <div className="il-chips">
              {chip(s.bom, () => set({ bom: !s.bom }), '去掉 BOM', '檔案開頭看不見的字元')}
              {chip(s.num, () => set({ num: !s.num }), '全形、千分位 → 數字', '１０８０ → 1080、1,200 → 1200')}
              {chip(s.roc, () => set({ roc: !s.roc }), '民國年 → 西元', '115/03/05 → 2026-03-05')}
            </div>
          </div>
          <div className="il-group">
            <span className="il-group-label">
              去重<em>怎麼判斷同一個商品</em>
            </span>
            <div className="il-chips">
              {DEDUPE.map((d) => (
                <span key={d.id}>{chip(s.dedupe === d.id, () => set({ dedupe: d.id }), d.label, d.key)}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="sim-row">
          <button type="button" className="key lg icon" onClick={reset} aria-label="全部重來" title="設定和結果全部重來">
            <IconReplay size={15} />
          </button>

          <div className="sim-say" key={`${say.title}-${runs}`} aria-live="polite">
            <h2>{say.title}</h2>
            <p>{say.text}</p>
          </div>

          <div className="sim-tools">
            <span className={`pill sm ${done ? 'green' : 'yellow'}`}>
              目標：成功 {GOAL.ok} · 不合格 {GOAL.bad} · 重複 {GOAL.dup}
            </span>
            <span className="pill sm lav">已匯入 {runs} 次</span>
          </div>

          {done && !stale ? (
            <Link to="/notes/notes-integration" className="key primary lg sim-next">
              <span>看速查表：系統整合</span>
              <IconArrowRight size={15} />
            </Link>
          ) : (
            <button type="button" className="key primary lg sim-next" onClick={run} disabled={!s.price} title={s.price ? '照目前的設定匯入' : '先選價格要對應哪一欄'}>
              <span>{s.price ? (res ? '再匯入一次' : '匯入') : '先選價格欄位'}</span>
              <IconArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
