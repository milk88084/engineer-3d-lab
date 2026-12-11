import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { renderCode } from '../../../components/CodeBlock'
import { IconArrowLeft, IconArrowRight, IconCheck, IconGrid, IconReplay, IconTarget } from '../../../components/icons'
import { markDone } from '../../../course/progress'
import '../../../lab/spotlab.css'
import '../../../lesson/sim.css'
import { Win } from '../../../real/panels'
import { Column, Scene } from '../../../scene/Scene'
import type { SceneFlow, SceneNode } from '../../../scene/Scene'
import { useRunClock } from '../../../scene/useTimeline'
import { QTable } from '../sqlkit'
import type { QCol, QRow } from '../sqlkit'

/* ═══════════════════════════════════════════════════════════════
   實驗：SQL 練習台
   一份小小的「客戶、產品、訂單」資料，5 題由淺到深：
   篩選 → 接兩張表 → 分堆統計 → 找重複 → 找對不到的資料。
   每題給幾句候選的 SQL：選一句，就看到它真正跑出來的結果（用下面的資料算的），
   選錯了會說明錯在哪裡。全部完成後看「第一次就選對」幾題。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.44, 0.12, 0.44]
const STORE = 'sqllab-v1'

/* ───────── 練習資料 ───────── */

interface Customer {
  id: string
  name: string
  city: string
}
interface Product {
  id: string
  name: string
  price: number
}
interface Order {
  id: string
  cust: string
  prod: string
  qty: number
  date: string
}

const CUSTOMERS: Customer[] = [
  { id: 'C1', name: '王小明', city: '台北' },
  { id: 'C2', name: '陳美玲', city: '台中' },
  { id: 'C3', name: '林大同', city: '高雄' },
  { id: 'C4', name: '張雅婷', city: '台北' },
]

const PRODUCTS: Product[] = [
  { id: 'P1', name: '貓砂', price: 300 },
  { id: 'P2', name: '逗貓棒', price: 120 },
  { id: 'P3', name: '貓抓板', price: 590 },
  { id: 'P4', name: '飲水機', price: 1280 },
]

const ORDERS: Order[] = [
  { id: 'O1', cust: 'C1', prod: 'P1', qty: 2, date: '03-01' },
  { id: 'O2', cust: 'C2', prod: 'P3', qty: 1, date: '03-02' },
  { id: 'O3', cust: 'C1', prod: 'P2', qty: 3, date: '03-03' },
  { id: 'O4', cust: 'C3', prod: 'P4', qty: 1, date: '03-05' },
  { id: 'O5', cust: 'C2', prod: 'P1', qty: 1, date: '03-06' },
  { id: 'O6', cust: 'C1', prod: 'P1', qty: 2, date: '03-01' },
  { id: 'O7', cust: 'C9', prod: 'P2', qty: 1, date: '03-09' },
]

const findCust = (id: string) => CUSTOMERS.find((c) => c.id === id)
const NULL = <span className="sq-null">NULL</span>

/** 依某個鍵分堆（保留第一次出現的順序） */
function groupBy<T>(list: T[], key: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>()
  for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x])
  return [...m.entries()]
}

/* ───────── 題目 ───────── */

type Result = { cols: QCol[]; rows: ReactNode[][]; tone?: (row: number) => QRow['tone'] } | { error: string; plain: string }

interface Opt {
  id: string
  sql: string
  ok: boolean
  run: () => Result
  /** 選了之後的說明 */
  why: ReactNode
}

interface Question {
  id: string
  tab: string
  title: string
  /** 用白話問的問題 */
  ask: ReactNode
  /** 這題會用到的觀念（白話） */
  uses: ReactNode
  /** 會用到的表 */
  tables: ('customers' | 'products' | 'orders')[]
  opts: Opt[]
  takeaway: ReactNode
}

const C_COLS: QCol[] = [
  ['id', '編號'],
  ['name', '姓名'],
  ['city', '城市'],
]
const custRows = (list: Customer[]) => list.map((c) => [c.id, c.name, c.city])
const O_COLS: QCol[] = [
  ['id', '訂單'],
  ['customer_id', '客戶'],
  ['product_id', '產品'],
  ['qty', '數量'],
  ['order_date', '日期'],
]
const orderRows = (list: Order[]) => list.map((o) => [o.id, o.cust, o.prod, o.qty, o.date])

const QUESTIONS: Question[] = [
  {
    id: 'filter',
    tab: '篩選',
    title: '找出住在台北的客戶',
    ask: (
      <>
        業務想打電話給<b>台北</b>的客戶，請列出他們的資料。
      </>
    ),
    uses: (
      <>
        <code>WHERE</code>：篩選條件，只留下符合的列
      </>
    ),
    tables: ['customers'],
    opts: [
      {
        id: 'all',
        sql: 'SELECT * FROM customers;',
        ok: false,
        run: () => ({ cols: C_COLS, rows: custRows(CUSTOMERS) }),
        why: (
          <>
            沒有加 <code>WHERE</code>，所以全部 4 個客戶都出來了。<code>SELECT *</code> 的 * 是「所有欄位」，不是篩選。
          </>
        ),
      },
      {
        id: 'ok',
        sql: "SELECT * FROM customers\nWHERE city = '台北';",
        ok: true,
        run: () => ({ cols: C_COLS, rows: custRows(CUSTOMERS.filter((c) => c.city === '台北')), tone: () => 'hit' }),
        why: (
          <>
            對：<code>WHERE city = '台北'</code> 讓資料庫一列一列檢查，城市是台北的才留下來——王小明、張雅婷。
          </>
        ),
      },
      {
        id: 'not',
        sql: "SELECT * FROM customers\nWHERE city <> '台北';",
        ok: false,
        run: () => ({ cols: C_COLS, rows: custRows(CUSTOMERS.filter((c) => c.city !== '台北')) }),
        why: (
          <>
            <code>{'<>'}</code> 是「不等於」，剛好相反：找出來的是<b>不住台北</b>的人。「等於」用 <code>=</code>。
          </>
        ),
      },
      {
        id: 'col',
        sql: "SELECT city FROM customers\nWHERE city = '台北';",
        ok: false,
        run: () => ({ cols: [['city', '城市']], rows: CUSTOMERS.filter((c) => c.city === '台北').map((c) => [c.city]) }),
        why: (
          <>
            條件是對的，但 <code>SELECT</code> 後面只選了「城市」這一欄：結果只有兩個「台北」，看不出是誰、電話也打不了。
          </>
        ),
      },
    ],
    takeaway: (
      <>
        <code>SELECT</code> 決定看哪幾欄，<code>WHERE</code> 決定留下哪幾列。兩個都要對。
      </>
    ),
  },
  {
    id: 'join',
    tab: 'JOIN',
    title: '每一筆訂單是誰買的？',
    ask: (
      <>
        訂單表只記了客戶編號（C1、C2…）。請列出<b>訂單編號和客戶的姓名</b>。
      </>
    ),
    uses: (
      <>
        <code>JOIN … ON</code>：用兩張表都有的欄位（客戶編號）把它們接起來
      </>
    ),
    tables: ['orders', 'customers'],
    opts: [
      {
        id: 'noname',
        sql: 'SELECT id, customer_id\nFROM orders;',
        ok: false,
        run: () => ({
          cols: [
            ['id', '訂單'],
            ['customer_id', '客戶'],
          ],
          rows: ORDERS.map((o) => [o.id, o.cust]),
        }),
        why: (
          <>
            只查了訂單表，看到的還是 C1、C2 這種編號。名字在<b>客戶表</b>裡，要把兩張表接起來才拿得到。
          </>
        ),
      },
      {
        id: 'cross',
        sql: 'SELECT o.id, c.name\nFROM orders o, customers c;',
        ok: false,
        run: () => ({
          cols: [
            ['o.id', '訂單'],
            ['c.name', '姓名'],
          ],
          rows: ORDERS.flatMap((o) => CUSTOMERS.map((c) => [o.id, c.name])),
        }),
        why: (
          <>
            兩張表放在一起，卻<b>沒說要用哪一欄對</b>：每一筆訂單跟每一個客戶都配一次，7 × 4 = 28 列，全是錯的組合。
          </>
        ),
      },
      {
        id: 'ok',
        sql: 'SELECT o.id, c.name\nFROM orders o\nJOIN customers c\n  ON o.customer_id = c.id;',
        ok: true,
        run: () => ({
          cols: [
            ['o.id', '訂單'],
            ['c.name', '姓名'],
          ],
          rows: ORDERS.flatMap((o) => {
            const c = findCust(o.cust)
            return c ? [[o.id, c.name]] : []
          }),
          tone: () => 'hit',
        }),
        why: (
          <>
            對：<code>ON o.customer_id = c.id</code> 說「訂單上的客戶編號 = 客戶表的編號」才配在一起。仔細看——7 筆訂單只出來 6 筆，<b>O7 不見了</b>。為什麼？第 5 題會講。
          </>
        ),
      },
      {
        id: 'wrongkey',
        sql: 'SELECT o.id, c.name\nFROM orders o\nJOIN customers c\n  ON o.id = c.id;',
        ok: false,
        run: () => ({
          cols: [
            ['o.id', '訂單'],
            ['c.name', '姓名'],
          ],
          rows: [],
        }),
        why: (
          <>
            接錯欄位了：拿<b>訂單編號</b>（O1）去對<b>客戶編號</b>（C1），永遠對不上，所以 0 列。要用訂單上的 <code>customer_id</code>。
          </>
        ),
      },
    ],
    takeaway: (
      <>
        資料分在兩張表，就用兩邊都有的欄位 <code>JOIN … ON</code> 接起來。忘了寫 <code>ON</code>，就會變成「全部亂配」。
      </>
    ),
  },
  {
    id: 'group',
    tab: 'GROUP BY',
    title: '每個客戶各下了幾筆訂單？',
    ask: (
      <>
        老闆想知道：<b>每個客戶</b>各下了<b>幾筆</b>訂單？
      </>
    ),
    uses: (
      <>
        <code>GROUP BY</code>：同一個客戶放成一堆；<code>COUNT(*)</code>：數一堆有幾列
      </>
    ),
    tables: ['orders'],
    opts: [
      {
        id: 'total',
        sql: 'SELECT COUNT(*)\nFROM orders;',
        ok: false,
        run: () => ({ cols: [['COUNT(*)', '幾筆']], rows: [[ORDERS.length]] }),
        why: (
          <>
            沒有分堆，<code>COUNT(*)</code> 數的是<b>全部</b>訂單：7 筆。老闆要的是「每個客戶」各幾筆。
          </>
        ),
      },
      {
        id: 'sum',
        sql: 'SELECT customer_id, SUM(qty)\nFROM orders\nGROUP BY customer_id;',
        ok: false,
        run: () => ({
          cols: [
            ['customer_id', '客戶'],
            ['SUM(qty)', '數量加總'],
          ],
          rows: groupBy(ORDERS, (o) => o.cust).map(([k, list]) => [k, list.reduce((s, o) => s + o.qty, 0)]),
        }),
        why: (
          <>
            分堆是對的，但 <code>SUM(qty)</code> 是把<b>數量加起來</b>（買了幾件）。C1 下了 3 筆訂單、共 7 件——問的是「幾筆」，要用 <code>COUNT(*)</code>。
          </>
        ),
      },
      {
        id: 'ok',
        sql: 'SELECT customer_id, COUNT(*)\nFROM orders\nGROUP BY customer_id;',
        ok: true,
        run: () => ({
          cols: [
            ['customer_id', '客戶'],
            ['COUNT(*)', '幾筆'],
          ],
          rows: groupBy(ORDERS, (o) => o.cust).map(([k, list]) => [k, list.length]),
          tone: () => 'hit',
        }),
        why: <>對：先依客戶分成 4 堆，每一堆數有幾列。C1 有 3 筆、C2 有 2 筆……（C9 這個客戶有點奇怪，第 5 題再看。）</>,
      },
    ],
    takeaway: (
      <>
        「每個 ___ 各有多少」= <code>GROUP BY</code> 那個欄位。數幾筆用 <code>COUNT</code>，加總數字用 <code>SUM</code>。
      </>
    ),
  },
  {
    id: 'dup',
    tab: '找重複',
    title: '找出可能重複匯入的訂單',
    ask: (
      <>
        懷疑有訂單被<b>匯入了兩次</b>：同一個客戶、同一天、買同一個產品，出現兩次以上。請找出來。
      </>
    ),
    uses: (
      <>
        <code>GROUP BY</code> 好幾欄一起分堆，<code>HAVING</code>：分堆<b>之後</b>再挑（WHERE 是分堆之前挑）
      </>
    ),
    tables: ['orders'],
    opts: [
      {
        id: 'distinct',
        sql: 'SELECT DISTINCT customer_id,\n  product_id, order_date\nFROM orders;',
        ok: false,
        run: () => ({
          cols: [
            ['customer_id', '客戶'],
            ['product_id', '產品'],
            ['order_date', '日期'],
          ],
          rows: groupBy(ORDERS, (o) => `${o.cust}|${o.prod}|${o.date}`).map(([, [o]]) => [o.cust, o.prod, o.date]),
        }),
        why: (
          <>
            <code>DISTINCT</code> 是「一樣的只留一列」——它把重複的<b>藏起來</b>，不是把重複的<b>找出來</b>。6 列裡看不出哪一列原本有兩筆。
          </>
        ),
      },
      {
        id: 'where',
        sql: 'SELECT customer_id, product_id,\n  order_date, COUNT(*)\nFROM orders\nWHERE COUNT(*) > 1\nGROUP BY customer_id, product_id, order_date;',
        ok: false,
        run: () => ({ error: 'ERROR: aggregate functions are not allowed in WHERE', plain: 'WHERE 裡面不能用 COUNT' }),
        why: (
          <>
            資料庫直接報錯：<code>WHERE</code> 是在<b>分堆之前</b>一列一列挑，那時候還沒有「一堆有幾筆」可以數。分堆之後的條件要寫在 <code>HAVING</code>。
          </>
        ),
      },
      {
        id: 'onecol',
        sql: 'SELECT customer_id, COUNT(*)\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) > 1;',
        ok: false,
        run: () => ({
          cols: [
            ['customer_id', '客戶'],
            ['COUNT(*)', '幾筆'],
          ],
          rows: groupBy(ORDERS, (o) => o.cust)
            .filter(([, l]) => l.length > 1)
            .map(([k, l]) => [k, l.length]),
        }),
        why: (
          <>
            只用「客戶」分堆：C2 買了兩次<b>不同的</b>東西，也被當成重複。要客戶、產品、日期<b>三個都一樣</b>才算重複，三欄都要放進 <code>GROUP BY</code>。
          </>
        ),
      },
      {
        id: 'ok',
        sql: 'SELECT customer_id, product_id,\n  order_date, COUNT(*)\nFROM orders\nGROUP BY customer_id, product_id, order_date\nHAVING COUNT(*) > 1;',
        ok: true,
        run: () => ({
          cols: [
            ['customer_id', '客戶'],
            ['product_id', '產品'],
            ['order_date', '日期'],
            ['COUNT(*)', '幾筆'],
          ],
          rows: groupBy(ORDERS, (o) => `${o.cust}|${o.prod}|${o.date}`)
            .filter(([, l]) => l.length > 1)
            .map(([, l]) => [l[0].cust, l[0].prod, l[0].date, l.length]),
          tone: () => 'hit',
        }),
        why: (
          <>
            對：三欄一起分堆，再用 <code>HAVING COUNT(*) {'>'} 1</code> 挑出「一堆不只一筆」的。C1 在 03-01 買了兩次貓砂（O1 和 O6）——拿去問客戶是不是重複匯入。
          </>
        ),
      },
    ],
    takeaway: (
      <>
        找重複 = 用「怎樣算同一筆」的欄位分堆，再 <code>HAVING COUNT(*) {'>'} 1</code>。<code>WHERE</code> 在分堆前、<code>HAVING</code> 在分堆後。
      </>
    ),
  },
  {
    id: 'orphan',
    tab: '找對不到的',
    title: '找出客戶表裡查不到的訂單',
    ask: (
      <>
        匯入後對帳：有沒有訂單上寫的客戶編號，在客戶表裡<b>根本找不到這個人</b>？
      </>
    ),
    uses: (
      <>
        <code>LEFT JOIN</code>：左邊的表全部保留，右邊對不到就填空的（<code>NULL</code>）；判斷空的要用 <code>IS NULL</code>
      </>
    ),
    tables: ['orders', 'customers'],
    opts: [
      {
        id: 'inner',
        sql: 'SELECT o.*\nFROM orders o\nJOIN customers c\n  ON o.customer_id = c.id\nWHERE c.id IS NULL;',
        ok: false,
        run: () => ({ cols: O_COLS, rows: [] }),
        why: (
          <>
            一般的 <code>JOIN</code> 只留下<b>兩邊都對得到</b>的列——對不到的那筆一開始就被丟掉了，後面怎麼篩都找不回來。要用 <code>LEFT JOIN</code>。
          </>
        ),
      },
      {
        id: 'nowhere',
        sql: 'SELECT o.id, o.customer_id, c.name\nFROM orders o\nLEFT JOIN customers c\n  ON o.customer_id = c.id;',
        ok: false,
        run: () => ({
          cols: [
            ['o.id', '訂單'],
            ['customer_id', '客戶'],
            ['c.name', '姓名'],
          ],
          rows: ORDERS.map((o) => [o.id, o.cust, findCust(o.cust)?.name ?? NULL]),
          tone: (i) => (ORDERS[i].cust === 'C9' ? 'bad' : undefined),
        }),
        why: (
          <>
            方向對了：<code>LEFT JOIN</code> 保留了全部 7 筆訂單，O7 的姓名是 <code>NULL</code>（空的）。但還沒<b>挑出來</b>——要再加 <code>WHERE c.id IS NULL</code>，只留對不到的。
          </>
        ),
      },
      {
        id: 'eqnull',
        sql: 'SELECT o.*\nFROM orders o\nLEFT JOIN customers c\n  ON o.customer_id = c.id\nWHERE c.id = NULL;',
        ok: false,
        run: () => ({ cols: O_COLS, rows: [] }),
        why: (
          <>
            差一個字：<code>NULL</code> 是「什麼都沒有」，不能用 <code>=</code> 去比（比的結果永遠不是「是」），所以 0 列。要寫 <code>IS NULL</code>。
          </>
        ),
      },
      {
        id: 'ok',
        sql: 'SELECT o.*\nFROM orders o\nLEFT JOIN customers c\n  ON o.customer_id = c.id\nWHERE c.id IS NULL;',
        ok: true,
        run: () => ({ cols: O_COLS, rows: orderRows(ORDERS.filter((o) => !findCust(o.cust))), tone: () => 'bad' }),
        why: (
          <>
            對：先 <code>LEFT JOIN</code> 保留全部訂單，再挑「客戶那邊是空的」——O7 寫的是 C9，客戶表裡沒有這個人。這種資料叫<b>孤兒資料</b>，匯入後要列出來請客戶確認。
          </>
        ),
      },
    ],
    takeaway: (
      <>
        找「對不到的資料」：<code>LEFT JOIN</code> ＋ <code>WHERE 右邊.id IS NULL</code>。匯入客戶資料後很常用來對帳。
      </>
    ),
  },
]

/* ───────── 進度 ───────── */

interface Saved {
  solved: string[]
  /** 第一次就選對的題目 */
  first: string[]
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORE)
    if (raw) {
      const v = JSON.parse(raw) as Partial<Saved>
      const ids = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [])
      return { solved: ids(v.solved), first: ids(v.first) }
    }
  } catch {
    /* 讀不到就從頭開始 */
  }
  return { solved: [], first: [] }
}

/* ───────── 畫面 ───────── */

const CAST: SceneNode[] = [
  { id: 'me', kind: 'person', name: '你', at: [0.5, 0.12], info: '你：選一句 SQL 送給資料庫。' },
  { id: 'db', kind: 'database', name: '練習資料庫', at: [0.5, 0.48], info: '練習資料庫：裡面就是左邊那 3 張表。它照你選的 SQL 去找、算好再回給你。' },
  { id: 'out', kind: 'sheet', name: '查詢結果', at: [0.5, 0.85], info: '查詢結果：資料庫跑完之後回給你的表。' },
]

function DataWin({ q }: { q: Question }) {
  const used = (t: Question['tables'][number]) => (q.tables.includes(t) ? ' used' : '')
  return (
    <Win title="練習資料：3 張表" icon={<IconGrid size={14} />} chip="客戶 · 產品 · 訂單" chipTone="yellow" port="data" portSide="right" portAt={0.3}>
      <div className="sq-stack">
        <div className="sq-pair">
          <div>
            <p className="sq-cap">
              <code>customers</code>客戶
            </p>
            <div className={`sq-box${used('customers')}`}>
              <QTable flat cols={C_COLS} widths={['28%', '40%', '32%']} rows={custRows(CUSTOMERS).map((cells) => ({ cells }))} />
            </div>
          </div>
          <div>
            <p className="sq-cap">
              <code>products</code>產品
            </p>
            <div className={`sq-box${used('products')}`}>
              <QTable
                flat
                cols={[
                  ['id', '編號'],
                  ['name', '品名'],
                  ['price', '價格'],
                ]}
                widths={['28%', '40%', '32%']}
                rows={PRODUCTS.map((p) => ({ cells: [p.id, p.name, p.price] }))}
              />
            </div>
          </div>
        </div>
        <div>
          <p className="sq-cap">
            <code>orders</code>訂單<em>customer_id、product_id 對到上面兩張表的編號</em>
          </p>
          <div className={`sq-box${used('orders')}`}>
            <QTable flat cols={O_COLS} widths={['13%', '25%', '25%', '15%', '22%']} rows={orderRows(ORDERS).map((cells) => ({ cells }))} />
          </div>
        </div>
      </div>
    </Win>
  )
}

function ResultView({ res }: { res: Result }) {
  if ('error' in res)
    return (
      <div className="sq-err">
        <code>{res.error}</code>
        <span>白話：{res.plain}</span>
      </div>
    )
  const MAX = 7
  return (
    <QTable
      flat
      cols={res.cols}
      rows={res.rows.slice(0, MAX).map((cells, i) => ({ cells, tone: res.tone?.(i), fresh: true }))}
      empty="0 列：沒有任何資料符合"
      more={res.rows.length > MAX ? `…還有 ${res.rows.length - MAX} 列（共 ${res.rows.length} 列）` : `共 ${res.rows.length} 列`}
    />
  )
}

export function SqlLab() {
  const [idx, setIdx] = useState(0)
  const [saved, setSaved] = useState<Saved>(load)
  /** 這次打開頁面後，每題選過的選項 */
  const [tried, setTried] = useState<Record<string, string[]>>({})
  const judgeRef = useRef<HTMLDivElement>(null)
  const resRef = useRef<HTMLElement>(null)
  const clock = useRunClock()

  const q = QUESTIONS[idx]
  const solved = saved.solved.includes(q.id)
  const mine = tried[q.id] ?? []
  const lastId = mine[mine.length - 1] ?? (solved ? q.opts.find((o) => o.ok)?.id : undefined)
  const chosen = q.opts.find((o) => o.id === lastId)
  const res = chosen?.run() ?? null
  const allDone = QUESTIONS.every((x) => saved.solved.includes(x.id))
  const firstCount = saved.first.length

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(saved))
    } catch {
      /* 存不了也沒關係 */
    }
    if (QUESTIONS.every((x) => saved.solved.includes(x.id))) markDone('lab-sql')
  }, [saved])

  // 選了之後，把「執行結果」捲進畫面（右邊面板放不下全部時）
  useEffect(() => {
    if (!lastId) return
    const box = judgeRef.current
    const sec = resRef.current
    if (box && sec) box.scrollTo({ top: Math.max(0, sec.offsetTop - box.offsetTop - 8), behavior: 'smooth' })
  }, [lastId, q.id])

  const pick = (o: Opt) => {
    if (solved || mine.includes(o.id)) return
    setTried((t) => ({ ...t, [q.id]: [...mine, o.id] }))
    clock.start()
    if (o.ok) setSaved((s) => ({ solved: [...s.solved, q.id], first: mine.length === 0 ? [...s.first, q.id] : s.first }))
  }

  const go = (i: number) => {
    setIdx(Math.max(0, Math.min(QUESTIONS.length - 1, i)))
    clock.clear()
  }

  const reset = () => {
    setSaved({ solved: [], first: [] })
    setTried({})
    setIdx(0)
    clock.clear()
  }

  const isErr = !!res && 'error' in res
  const flows: SceneFlow[] = chosen
    ? [
        { id: `q-${q.id}-${lastId}`, from: 'me', to: 'db', token: 'request', label: 'SQL', start: 0.05, end: 0.5 },
        {
          id: `r-${q.id}-${lastId}`,
          from: 'db',
          to: 'out',
          token: isErr ? 'malicious' : 'response',
          label: isErr ? '錯誤' : `${res && 'rows' in res ? res.rows.length : 0} 列`,
          start: 0.6,
          end: 1.05,
        },
      ]
    : []
  const settled = !!chosen && clock.at(1.05)
  const nodes: SceneNode[] = CAST.map((n) => {
    if (n.id === 'db') return { ...n, busy: !!chosen && clock.at(0.5) && !clock.at(0.6) }
    if (n.id === 'out')
      return {
        ...n,
        tone: settled ? (chosen.ok ? 'safe' : 'warn') : 'idle',
        badge: settled ? (chosen.ok ? { text: '答對', tone: 'green' } : isErr ? { text: '報錯', tone: 'pink' } : { text: '不是要的', tone: 'yellow' }) : null,
      }
    return n
  })

  const judge = (
    <Win title="你的答案" icon={<IconTarget size={14} />} chip={solved ? '答對了' : `第 ${idx + 1} 題`} chipTone={solved ? 'green' : 'yellow'} port="res" portAt={0.12}>
      <div className="sl-judge sq-judge" key={q.id} ref={judgeRef}>
        <section className={`sl-step${solved ? ' done' : ' now'}`}>
          <h5>
            <i>{solved ? <IconCheck size={10} /> : 1}</i>
            選一句你覺得對的 SQL
          </h5>
          <div className="sl-opts">
            {q.opts.map((o, i) => {
              const was = mine.includes(o.id) || (solved && o.ok)
              return (
                <button type="button" key={o.id} className={`sl-opt sq-opt${was ? (o.ok ? ' ok' : ' bad') : ''}${o.id === lastId ? ' sq-last' : ''}`} disabled={solved || was} onClick={() => pick(o)}>
                  <i>{was ? (o.ok ? '✓' : '✕') : 'ABCD'[i]}</i>
                  <code className="sq-sql">{renderCode(o.sql, 'sql')}</code>
                </button>
              )
            })}
          </div>
        </section>

        <section className={`sl-step${chosen ? (chosen.ok ? ' done' : ' now') : ' todo'}`} ref={resRef}>
          <h5>
            <i>{chosen?.ok ? <IconCheck size={10} /> : 2}</i>
            執行結果{chosen && <em className={`sq-res-tag ${chosen.ok ? 'ok' : 'bad'}`}>{chosen.ok ? '答對了' : isErr ? '資料庫報錯' : '不是要的結果'}</em>}
          </h5>
          {chosen && <p className={`sl-fb ${chosen.ok ? 'found' : 'miss'}`} key={lastId}>{chosen.why}</p>}
          {res ? (
            <div className={`sq-box sq-res${isErr ? ' err' : ''}`} key={`${q.id}-${lastId}`}>
              <ResultView res={res} />
            </div>
          ) : (
            <p className="sl-hint">選了之後，資料庫真正跑出來的結果會出現在這裡。</p>
          )}
        </section>
      </div>
    </Win>
  )

  const nextUnsolved = QUESTIONS.findIndex((x, i) => i > idx && !saved.solved.includes(x.id))
  const say = allDone
    ? {
        title: `全部完成：第一次就選對 ${firstCount} / ${QUESTIONS.length} 題`,
        text:
          firstCount === QUESTIONS.length ? (
            <>五題都一次就對——篩選、接表、分堆、找重複、找對不到的資料，客戶給你資料庫帳號時最常用的就是這幾招。</>
          ) : (
            <>選錯的那幾題，回去看看「會用到」和錯的說明：錯在哪裡，比答案本身更重要。按「重來」可以再練一次。</>
          ),
      }
    : {
        title: `第 ${idx + 1} 題：${q.title}`,
        text: solved ? (
          <>
            <b>記住：</b>
            {q.takeaway}
          </>
        ) : (
          <>
            {q.ask}
            <span className="sq-say-uses">
              <b>會用到</b>
              {q.uses}
            </span>
          </>
        ),
      }

  return (
    <div className="sim sl sq-lab">
      <div className="sim-stage">
        <Scene
          sceneKey={`lab-sql-${q.id}-${lastId ?? ''}`}
          cols={COLS}
          nodes={nodes}
          flows={flows}
          links={[
            { from: 'me', to: 'db' },
            { from: 'db', to: 'out' },
            { from: 'db', to: 'data', kind: 'zoom' },
            { from: 'out', to: 'res', kind: 'zoom' },
          ]}
          time={clock.time}
          ariaLabel={`SQL 練習台：${q.title}`}
          left={<Column items={[{ id: 'data', node: <DataWin q={q} /> }]} />}
          right={<Column items={[{ id: 'judge', node: judge }]} />}
        />
      </div>

      <div className="sim-bar panel">
        <ol className="sim-line" aria-label="題目">
          {QUESTIONS.map((x, i) => {
            const done = saved.solved.includes(x.id)
            return (
              <li key={x.id} className={`${done ? 'past' : ''}${i === idx ? 'now' : ''}`}>
                <button type="button" onClick={() => go(i)} aria-current={i === idx ? 'step' : undefined} title={x.title}>
                  <i>{done && <IconCheck size={9} />}</i>
                  <span>{x.tab}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="sim-row">
          <button type="button" className="key lg icon" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="上一題" title="上一題">
            <IconArrowLeft size={15} />
          </button>

          <div className="sim-say" key={allDone ? 'done' : `${q.id}-${solved}`} aria-live="polite">
            <h2>{say.title}</h2>
            <p>{say.text}</p>
          </div>

          <div className="sim-tools sl-score">
            <span className={`pill sm ${allDone ? 'green' : 'yellow'}`}>
              完成 {saved.solved.length} / {QUESTIONS.length}
            </span>
            <span className="pill sm lav">一次就對 {firstCount} 題</span>
            <button type="button" className="key sm" onClick={reset} title="清除作答，從第一題重新開始">
              <IconReplay size={13} /> 重來
            </button>
          </div>

          {allDone ? (
            <Link to="/notes/notes-integration" className="key primary lg sim-next">
              <span>看速查表：系統整合</span>
              <IconArrowRight size={15} />
            </Link>
          ) : (
            <button
              type="button"
              className="key primary lg sim-next"
              onClick={() => go(nextUnsolved !== -1 ? nextUnsolved : QUESTIONS.findIndex((x) => !saved.solved.includes(x.id)))}
              disabled={!solved}
              title={solved ? '下一題' : '先完成這一題'}
            >
              <span>{solved ? '下一題' : '選對之後繼續'}</span>
              <IconArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
