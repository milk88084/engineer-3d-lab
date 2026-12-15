import type { CSSProperties, ReactNode } from 'react'
import { IconBug, IconClock, IconLayers, IconSteps } from '../../components/icons'
import { nextStop } from '../../course/registry'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Note } from '../../real/Browser'
import { Checks, EditorWin } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { reveal } from '../deploy/lines'
import { TimeAxis } from '../integration/kit'
import type { AxisEvent, AxisSpan } from '../integration/kit'
import { answerBeat } from '../interview/beat'
import type { WfRow } from '../rendering/rdt'
import { AdminPage, Compare, Flags, MailAway, PRODUCTS, QBrowser, QcTree, QueryPanel, patch } from './kit'
import type { CmpRow, CompView, Product, QRow, TreeRow } from './kit'

/* ═══════════════════════════════════════════════════════════════
   TanStack Query（React Query）
   情境：喵喵商店的後台。商品頁上有兩個元件都要用「商品列表」。
   左邊是你的瀏覽器（頁面 + Network），右邊是前端的程式和 QueryClient 的快取；
   中間是 QueryClient（記憶體裡的快取）和 API 伺服器。
   1 自己用 useEffect 抓 → 2 useQuery 去重 → 3 queryKey → 4 staleTime（先給舊的再更新）
   → 5 什麼時候自動重抓 → 6 gcTime → 7 失敗重試 → 8 useMutation + invalidateQueries
   → 9 背後的機制（Query、Observer、structural sharing）→ 回顧 → 面試這樣答
   數字都照 v5 的預設值：staleTime 0、gcTime 5 分鐘、瀏覽器裡重試 3 次（1、2、4 秒）。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.41, 0.19, 0.4]

const CAST: SceneNode[] = [
  {
    id: 'qc',
    kind: 'cache',
    name: 'QueryClient 快取',
    at: [0.4, 0.72],
    info: 'QueryClient：整個 App 共用一個，裡面的 QueryCache 依 queryKey 存放每一份伺服器資料。它在這一頁的 JavaScript 記憶體裡，重新整理頁面就清空。',
  },
  {
    id: 'api',
    kind: 'server',
    name: 'shop.example（API）',
    at: [0.62, 0.22],
    info: '喵喵商店的 API 伺服器。資料真正的主人：同事隨時可能在這裡改價格，顧客下單會改庫存。',
  },
  {
    id: 'timer',
    kind: 'timer',
    name: '計時器',
    at: [0.82, 0.62],
    info: 'staleTime 到期、gcTime 倒數、重試前的等待，都是 QueryClient 在瀏覽器裡開的計時器。',
  },
]

/** 瀏覽器 ⇄ QueryClient ⇄ API，QueryClient 放大就是右下的快取面板 */
const LINKS: CanvasLink[] = [
  { from: 'browser', to: 'qc' },
  { from: 'qc', to: 'api' },
  { from: 'qc', to: 'qcp', kind: 'zoom' },
]

/* ───────── 資料：每一幕之後，伺服器上的商品長這樣 ───────── */

/** 同事把逗貓棒改成 179 元（第 4 幕） */
const P1 = patch(PRODUCTS, 7, { price: 179 })
/** 貓抓板被買走 5 個（第 5 幕） */
const P2 = patch(P1, 15, { stock: 3 })
/** 你把貓窩改成 1,180 元（第 8 幕） */
const P3 = patch(P2, 42, { price: 1180 })

/* ───────── 小工具 ───────── */

/** 原始碼 → 一列一列；active 是要標亮的行號（從 1 算） */
function code(src: string[], active: number[] = [], extra: Record<number, Partial<CodeRow>> = {}): CodeRow[] {
  return src.map((text, i) => ({ text, tone: active.includes(i + 1) ? 'active' : undefined, ...extra[i + 1] }))
}

/** Network 的一列。sec：在這一幕第幾秒送出（瀑布圖照它排） */
function req(id: string, name: string, sec: number, s: 'wait' | 'ok' | 'err', extra: Partial<WfRow> = {}): WfRow {
  const ms = s === 'err' ? 31 : 48
  const start = sec * 26
  return {
    id,
    name,
    type: 'fetch',
    status: s === 'wait' ? '(pending)' : s === 'err' ? '503' : '200',
    size: s === 'wait' ? '—' : s === 'err' ? '0.2 kB' : '1.4 kB',
    time: s === 'wait' ? 'Pending' : `${ms} ms`,
    start,
    end: start + (s === 'wait' ? 18 : ms),
    pending: s === 'wait',
    tone: s === 'err' ? 'danger' : undefined,
    ...extra,
  }
}

/** 從 from 秒到 to 秒之間（含頭不含尾） */
const during = (t: Timeline, from: number, to: number) => t.at(from) && !t.at(to)

/** 頁面右上角的便條（過了多久、現在的狀況） */
const N_TOP: CSSProperties = { right: 10, top: 38 }
/** 元件框下半部的便條（避開錯誤訊息、重試按鈕） */
const N_LOW: CSSProperties = { left: 150, top: 152 }
/** 單一商品頁：詳細資料右邊的空白處 */
const N_SIDE: CSSProperties = { right: 16, top: 112 }

interface View {
  page: ReactNode
  net: WfRow[]
  netEmpty?: string
  loading?: boolean
  note?: ReactNode
  away?: boolean
  mailTab?: boolean
  right: ColumnItem[]
}

function view(v: View): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: (
      <Stack
        items={[
          {
            id: 'browser',
            node: <QBrowser page={v.away ? <MailAway /> : v.page} net={v.net} netEmpty={v.netEmpty} loading={v.loading} note={v.note} away={v.away} mailTab={v.mailTab} />,
          },
        ]}
      />
    ),
    right: <Column items={v.right} />,
  }
}

const codeWin = (title: string, rows: CodeRow[], grow = 1): ColumnItem => ({
  id: 'code',
  grow,
  node: <EditorWin title={title} chip="前端的程式" rows={rows} />,
})

const cacheWin = (rows: QRow[], foot?: ReactNode, grow = 0.85): ColumnItem => ({
  id: 'qc',
  grow,
  node: <QueryPanel rows={rows} foot={foot} />,
})

/** 點頂部的「商品」「訂單」：[移過去的秒數, 按下的秒數, 目標] */
function navCursor(t: Timeline, steps: [number, number, 'nav-products' | 'nav-orders'][]): CursorSpec | null {
  let cur: CursorSpec | null = null
  for (const [move, press, to] of steps) {
    if (t.at(move)) cur = t.at(press + 0.4) ? { to: `you:${to}`, hide: true } : { to: `you:${to}`, press: t.at(press) }
  }
  return cur
}

/* ───────── 每一幕的程式 ───────── */

const SRC_DIY = [
  'function useProducts() {',
  '  const [data, setData] = useState(null)',
  '  const [loading, setLoading] = useState(true)',
  '  useEffect(() => {',
  "    fetch('/api/products')",
  '      .then((res) => res.json()).then(setData)',
  '      .finally(() => setLoading(false))',
  '  }, [])          // 每個元件掛上時，各跑一次',
  '  return { data, loading }   // error 還沒處理…',
  '}',
]

const SRC_QUERY = [
  'const queryClient = new QueryClient()   // 整個 App 一個',
  'async function getProducts() {',
  "  const res = await fetch('/api/products')",
  '  if (!res.ok) throw new Error(`HTTP ${res.status}`)',
  '  return res.json()',
  '}',
  'const useProducts = () => useQuery({',
  "  queryKey: ['products'],   // 這份資料的名字",
  '  queryFn: getProducts,     // 怎麼抓',
  '})',
]

const SRC_KEY = [
  'function ProductDetail({ id }) {',
  '  const { data, isPending } = useQuery({',
  "    queryKey: ['products', id],    // id 要放進 key",
  '    queryFn: () => getProduct(id),',
  '  })',
  '  if (isPending) return <Spinner />',
  '  return <Detail product={data} />',
  '}',
  "// ['products', 42] 和 ['products', '42'] 是兩把不同的 key",
]

const SRC_STALE = [
  'function ProductTable() {',
  '  const { data, isPending, isFetching } = useQuery({',
  "    queryKey: ['products'],",
  '    queryFn: getProducts,',
  '    staleTime: 0,             // 預設：一抓回來就算過期',
  '  })',
  '  if (isPending) return <Spinner />      // 完全沒資料',
  '  return <Table rows={data} updating={isFetching} />',
  '}',
]
const STALE_60 = '    staleTime: 60_000,        // 一分鐘內都算新鮮'

const SRC_FOCUS = [
  'useQuery({',
  "  queryKey: ['products'],",
  '  queryFn: getProducts,',
  '  staleTime: 60_000,',
  '  // 下面都是預設值，不寫也一樣',
  '  refetchOnMount: true,         // 元件掛上',
  '  refetchOnWindowFocus: true,   // 切回這個分頁',
  '  refetchOnReconnect: true,     // 網路恢復',
  '  refetchInterval: false,       // 定時輪詢：預設不開',
  '})',
]

const SRC_RETRY = [
  'async function getProducts() {',
  "  const res = await fetch('/api/products')",
  '  // fetch 收到 503 不會丟錯：要自己檢查',
  '  if (!res.ok) throw new Error(`HTTP ${res.status}`)',
  '  return res.json()',
  '}',
  'useQuery({',
  "  queryKey: ['products'], queryFn: getProducts,",
  '  retry: 3,        // 預設：失敗再試 3 次（總共 4 次）',
  '  // retryDelay 預設：1 秒、2 秒、4 秒…每次加倍，最多 30 秒',
  '})',
]

const SRC_MUTATE = [
  'const queryClient = useQueryClient()',
  'const save = useMutation({',
  '  mutationFn: (p) => patchProduct(p.id, { price: p.price }),',
  '  onSuccess: () => {',
  "    // 開頭是 ['products'] 的快取，全部標成過期",
  "    queryClient.invalidateQueries({ queryKey: ['products'] })",
  '  },',
  '})',
  '// 按下儲存：save.mutate({ id: 42, price: 1180 })',
]

/* ───────── 第 6、7 幕的時間軸 ───────── */

/** 第 6 幕：牆上的時鐘（分鐘）→ 軸上的位置 */
const GC_X = (m: number) => 0.05 + m * 0.09
/** 第 7 幕：真實經過的秒數 → 軸上的位置 */
const RT_X = (s: number) => 0.06 + s * 0.12

const cmpRows = (list: Product[]): CmpRow[] =>
  list.map((p, i) => {
    const s = `#${p.id} ${p.name.replace('最舒服的', '')} ${p.price.toLocaleString('en-US')}`
    return { k: `[${i}]`, old: s, neu: s, same: true }
  })

export const tanstackQuery: SimLessonData = {
  id: 'tanstack-query',
  title: 'TanStack Query',
  cast: CAST,
  next: nextStop('tanstack-query'),
  beats: [
    /* ───────── 1. 自己用 useEffect 抓 ───────── */
    {
      id: 'diy',
      label: '自己抓',
      title: '自己用 useEffect 抓：同一份資料，抓了四次',
      text: (
        <>
          後台的商品頁有兩個元件都要用商品列表：上面的 <code>&lt;ProductCount /&gt;</code> 和下面的 <code>&lt;ProductTable /&gt;</code>。各自用 <code>useEffect</code> 抓，就是<strong>兩個一模一樣的請求</strong>；切到「訂單」再切回來，元件重新掛上，又從頭轉圈、再抓兩次。這份資料的主人是伺服器，別人隨時會改，你手上的只是某一刻的副本——這種資料叫 <strong>server state</strong>。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const got1 = t.at(2.3)
        const leave = t.at(4.0)
        const back = t.at(5.4)
        const got2 = t.at(7.2)
        const onOrders = leave && !back
        const waiting = !got1 || (back && !got2)
        const comp: CompView = { state: waiting ? 'pending' : 'ok' }
        const problems: CheckItem[] = reveal(t, [
          [2.8, { id: 'dup', label: '兩個元件各抓一次', desc: '一模一樣的請求，發了兩次', state: 'bad' as const }],
          [7.4, { id: 'again', label: '換頁回來，又從零開始', desc: '上一次抓的沒留下來：轉圈、再抓兩次', state: 'bad' as const }],
          [8.0, { id: 'diy', label: 'loading、error 每個地方自己寫', desc: '還沒算上失敗重試、資料過期、別人改了資料', state: 'warn' as const }],
        ])
        return {
          ...view({
            loading: t.at(0.4) && waiting,
            page: <AdminPage view={onOrders ? 'orders' : 'products'} table={comp} count={comp} />,
            note: got2 && t.at(7.4) ? (
              <Note tone="danger" style={N_TOP}>
                切回來：又抓了兩次
              </Note>
            ) : (
              got1 &&
              t.at(2.8) &&
              !leave && (
                <Note tone="danger" style={N_TOP}>
                  同一份資料，抓了兩次
                </Note>
              )
            ),
            net: [
              ...(t.at(0.5) ? [req('p1', 'products', 0.5, got1 ? 'ok' : 'wait'), req('p2', 'products', 0.7, got1 ? 'ok' : 'wait')] : []),
              ...(t.at(5.6) ? [req('p3', 'products', 5.6, got2 ? 'ok' : 'wait'), req('p4', 'products', 5.8, got2 ? 'ok' : 'wait')] : []),
            ],
            right: [
              codeWin('useProducts.js', code(SRC_DIY, waiting && t.at(0.4) ? [5] : [], { 8: { tone: t.at(5.6) && !got2 ? 'active' : undefined } }), 1.35),
              {
                id: 'pain',
                grow: 1,
                node: (
                  <Win title="自己抓的麻煩" icon={<IconBug size={14} />} chip="每個元件各管各的" chipTone="pink">
                    {problems.length ? <Checks items={problems} compact /> : <div className="dt-empty">兩個元件掛上去了，各自開始抓……</div>}
                  </Win>
                ),
              },
            ],
          }),
          nodes: {
            api: {
              busy: during(t, 1.2, 1.6) || during(t, 6.2, 6.6),
              badge: got2 ? { text: '同一份資料被要了 4 次', tone: 'pink' } : got1 ? { text: '同一份資料被要了 2 次', tone: 'yellow' } : null,
            },
          },
          links: [{ from: 'browser', to: 'api' }],
          flows: [
            { id: 'q1', from: 'browser', to: 'api', token: 'request', label: 'GET /api/products', start: 0.5, end: 1.2 },
            { id: 'q2', from: 'browser', to: 'api', token: 'request', label: '又一次 GET', start: 0.7, end: 1.4 },
            { id: 'a1', from: 'api', to: 'browser', token: 'response', label: '200 · 3 件商品', start: 1.6, end: 2.2 },
            { id: 'a2', from: 'api', to: 'browser', token: 'response', start: 1.8, end: 2.3 },
            { id: 'q3', from: 'browser', to: 'api', token: 'request', label: '切回來：再抓', start: 5.6, end: 6.2 },
            { id: 'q4', from: 'browser', to: 'api', token: 'request', start: 5.8, end: 6.4 },
            { id: 'a3', from: 'api', to: 'browser', token: 'response', start: 6.6, end: 7.1 },
            { id: 'a4', from: 'api', to: 'browser', token: 'response', start: 6.8, end: 7.2 },
          ],
          cursor: navCursor(t, [
            [3.4, 4.0, 'nav-orders'],
            [4.6, 5.4, 'nav-products'],
          ]),
        }
      },
    },

    /* ───────── 2. useQuery：同一把 key 只抓一次 ───────── */
    {
      id: 'query',
      label: 'useQuery',
      title: 'useQuery：同一把 key，只發一個請求',
      text: (
        <>
          換成 TanStack Query：最外層放一個 <code>QueryClient</code>（整個 App 共用的快取），元件裡呼叫 <code>useQuery</code>，給它兩樣東西——<strong>queryKey</strong>（這份資料叫什麼）和 <strong>queryFn</strong>（怎麼抓）。兩個元件要的是同一把 key，QueryClient 發現<strong>已經在抓了，就讓第二個一起等同一個請求</strong>：Network 只剩一列，抓回來的資料兩個元件共用。
        </>
      ),
      duration: 6.6,
      scene: (t) => {
        const k1 = t.at(0.9)
        const k2 = t.at(1.1)
        const sent = t.at(1.2)
        const back = t.at(2.8)
        const shown = t.at(3.5)
        const comp: CompView = { state: shown ? 'ok' : 'pending' }
        const rows: QRow[] = k1
          ? [
              {
                k: "['products']",
                state: back ? 'stale' : 'fetching',
                obs: k2 ? 2 : 1,
                info: back ? '剛抓回來，但已經算過期' : k2 ? '已經在抓了：一起等' : '沒有資料：去抓',
                hot: during(t, 1.1, 1.8),
              },
            ]
          : []
        return {
          ...view({
            loading: !shown,
            page: <AdminPage view="products" table={comp} count={comp} />,
            note: t.at(3.9) && (
              <Note tone="safe" style={N_TOP}>
                兩個元件，一個請求
              </Note>
            ),
            net: sent ? [req('p1', 'products', 1.2, back ? 'ok' : 'wait')] : [],
            right: [
              codeWin('useProducts.js', code(SRC_QUERY, during(t, 0.4, 1.2) ? [8] : during(t, 1.2, 2.8) ? [3] : during(t, 2.8, 3.5) ? [5] : []), 1.5),
              cacheWin(
                rows,
                k1 && (
                  <Flags
                    rows={[
                      ['status', back ? "'success'" : "'pending'", during(t, 2.8, 4)],
                      ['fetchStatus', back ? "'idle'" : "'fetching'", during(t, 2.8, 4)],
                      ['staleTime', '0（預設）'],
                    ]}
                  />
                ),
              ),
            ],
          }),
          nodes: {
            qc: {
              busy: during(t, 0.9, 1.2) || during(t, 2.8, 3.5),
              badge: shown ? { text: '1 份資料・2 個元件在用', tone: 'green' } : k2 ? { text: '同一把 key：等同一個請求', tone: 'yellow' } : null,
            },
            api: { busy: during(t, 1.8, 2.2) },
          },
          links: LINKS,
          flows: [
            { id: 'k1', from: 'browser', to: 'qc', token: 'request', label: "useQuery(['products'])", start: 0.4, end: 0.9 },
            { id: 'k2', from: 'browser', to: 'qc', token: 'request', label: '同一把 key', start: 0.6, end: 1.1 },
            { id: 'f', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products', start: 1.2, end: 1.8 },
            { id: 'r', from: 'api', to: 'qc', token: 'response', label: '200 · 3 件商品', start: 2.2, end: 2.8 },
            { id: 'd', from: 'qc', to: 'browser', token: 'response', label: '一份資料，兩個元件共用', start: 2.9, end: 3.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. queryKey 是快取的地址 ───────── */
    {
      id: 'key',
      label: 'queryKey',
      title: 'queryKey 是快取的地址：參數不同，就是不同的一份',
      text: (
        <>
          點進單一商品，key 寫成 <code>['products', id]</code>：#42 和 #7 各是一份，各自存在快取裡。再點回 #42，<strong>畫面馬上出來，不用轉圈</strong>（它已經過期，所以背景再確認一次）。規則只有一條：<strong>queryFn 用到的變數，全部放進 queryKey</strong>，不然換了 id 還拿到上一個商品的資料。key 會轉成字串比對，所以 <code>42</code> 和 <code>'42'</code> 是兩把不同的 key。
        </>
      ),
      duration: 9.6,
      scene: (t) => {
        const s42 = t.at(0.6)
        const s7 = t.at(3.5)
        const s42b = t.at(6.4)
        const sel = s42b ? 42 : s7 ? 7 : s42 ? 42 : null
        const got42 = t.at(3.0)
        const got7 = t.at(5.9)
        const bgOn = during(t, 6.5, 8.8)
        const dv: CompView = s42b ? { state: 'ok', fetching: bgOn } : s7 ? { state: got7 ? 'ok' : 'pending' } : { state: got42 ? 'ok' : 'pending' }
        const asking = during(t, 0.6, 1.2) || during(t, 3.5, 4.1) || during(t, 6.4, 7.0)
        const r42: QRow = {
          k: "['products', 42]",
          state: s42b ? (during(t, 6.9, 8.3) ? 'fetching' : 'stale') : s7 ? 'inactive' : t.at(2.5) ? 'stale' : 'fetching',
          obs: s7 && !s42b ? 0 : 1,
          info: s42b
            ? t.at(8.3)
              ? '剛確認過'
              : t.at(6.9)
                ? '過期了：背景再確認'
                : '快取裡有：先給'
            : s7
              ? '沒人在看，但還留著'
              : t.at(2.5)
                ? '剛抓回來'
                : '沒有資料：去抓',
          hot: during(t, 6.4, 7.2),
        }
        const r7: QRow = {
          k: "['products', 7]",
          state: s42b ? 'inactive' : t.at(5.4) ? 'stale' : 'fetching',
          obs: s42b ? 0 : 1,
          info: s42b ? '沒人在看，但還留著' : t.at(5.4) ? '剛抓回來' : '沒有資料：去抓',
        }
        return {
          ...view({
            loading: (s42 && !got42) || (s7 && !s42b && !got7),
            page: <AdminPage view="detail" detail={{ id: sel, v: dv }} />,
            note: s42b && t.at(6.6) && (
              <Note tone="safe" style={N_SIDE}>
                #42 馬上出來：快取裡有
              </Note>
            ),
            net: [
              ...(t.at(1.2) ? [req('a', 'products/42', 1.2, t.at(2.5) ? 'ok' : 'wait')] : []),
              ...(t.at(4.1) ? [req('b', 'products/7', 4.1, t.at(5.4) ? 'ok' : 'wait')] : []),
              ...(t.at(6.9) ? [req('c', 'products/42', 6.9, t.at(8.3) ? 'ok' : 'wait')] : []),
            ],
            right: [
              codeWin('ProductDetail.jsx', code(SRC_KEY, asking ? [3] : dv.state === 'pending' && sel !== null ? [6] : sel !== null ? [7] : [], { 9: { tone: t.at(8.9) ? 'active' : undefined } }), 1.05),
              cacheWin([{ k: "['products']", state: 'inactive', obs: 0, info: '列表頁沒開：沒有元件在用' }, ...(t.at(1.1) ? [r42] : []), ...(t.at(4.0) ? [r7] : [])]),
            ],
          }),
          nodes: {
            qc: {
              busy: during(t, 1.1, 1.2) || during(t, 4.0, 4.1),
              badge: t.at(8.8) ? { text: '一把 key，一份資料', tone: 'lav' } : s42b && t.at(6.8) ? { text: '#42 有：先給', tone: 'green' } : null,
            },
            api: { busy: during(t, 1.7, 2.0) || during(t, 4.6, 4.9) || during(t, 7.4, 7.8) },
          },
          links: LINKS,
          flows: [
            { id: 'k1', from: 'browser', to: 'qc', token: 'request', label: "['products', 42]", start: 0.7, end: 1.1 },
            { id: 'f1', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products/42', start: 1.2, end: 1.7 },
            { id: 'r1', from: 'api', to: 'qc', token: 'response', start: 2.0, end: 2.5 },
            { id: 'd1', from: 'qc', to: 'browser', token: 'response', start: 2.6, end: 3.0 },
            { id: 'k2', from: 'browser', to: 'qc', token: 'request', label: "['products', 7]", start: 3.6, end: 4.0 },
            { id: 'f2', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products/7', start: 4.1, end: 4.6 },
            { id: 'r2', from: 'api', to: 'qc', token: 'response', start: 4.9, end: 5.4 },
            { id: 'd2', from: 'qc', to: 'browser', token: 'response', start: 5.5, end: 5.9 },
            { id: 'k3', from: 'browser', to: 'qc', token: 'request', label: "['products', 42]", start: 6.5, end: 6.8 },
            { id: 'c3', from: 'qc', to: 'browser', token: 'frame', label: '快取裡有：先給', start: 6.8, end: 7.1 },
            { id: 'f3', from: 'qc', to: 'api', token: 'request', label: '背景再確認一次', start: 6.9, end: 7.4 },
            { id: 'r3', from: 'api', to: 'qc', token: 'response', start: 7.8, end: 8.3 },
            { id: 'd3', from: 'qc', to: 'browser', token: 'response', start: 8.4, end: 8.8 },
          ],
          cursor: t.at(7.0)
            ? { to: 'you:chip-42', hide: true }
            : t.at(6.0)
              ? { to: 'you:chip-42', press: s42b }
              : t.at(4.1)
                ? { to: 'you:chip-7', hide: true }
                : t.at(3.0)
                  ? { to: 'you:chip-7', press: s7 }
                  : t.at(1.2)
                    ? { to: 'you:chip-42', hide: true }
                    : { to: 'you:chip-42', press: s42 },
        }
      },
    },

    /* ───────── 4. staleTime：先給舊的，再背景更新 ───────── */
    {
      id: 'stale',
      label: 'staleTime',
      title: '先給舊的，背景再更新：staleTime 決定多久算過期',
      text: (
        <>
          回到商品頁：快取裡有上次的資料，<strong>畫面立刻出來，不轉圈</strong>；但它已經過期（stale），所以同時在背景重抓，回來發現逗貓棒降價了，表格自己更新——這叫 <strong>stale-while-revalidate</strong>。<code>staleTime</code> 預設是 0，<strong>一抓回來就算過期</strong>；改成一分鐘，這段時間內回來就直接用、不發請求。背景重抓時 <code>isPending</code> 是 false（有資料）、<code>isFetching</code> 是 true（正在抓）。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const go = t.at(0.7)
        const landed = t.at(2.8)
        const fresh = t.at(3.3)
        const set60 = t.at(4.4)
        const out2 = t.at(5.4)
        const back2 = t.at(6.2)
        const onOrders = !go || (out2 && !back2)
        const fetching = go && !fresh
        const rows = code(SRC_STALE, fetching ? [8] : [])
        if (set60) rows.splice(4, 1, { text: SRC_STALE[4], tone: 'del' }, { text: STALE_60, tone: 'add' })
        const row: QRow = {
          k: "['products']",
          state: fetching ? 'fetching' : onOrders ? 'inactive' : set60 ? 'fresh' : 'stale',
          obs: onOrders ? 0 : 2,
          info: !go
            ? '3 分鐘前抓的：已經過期'
            : fetching
              ? '先給舊的，背景重抓'
              : back2
                ? '還新鮮：直接給'
                : out2
                  ? '沒人在看，但還新鮮'
                  : set60
                    ? '60 秒內都算新鮮'
                    : '剛抓回來，又算過期了',
          hot: during(t, 0.7, 1.3) || during(t, 4.4, 5.0),
        }
        return {
          ...view({
            page: <AdminPage view={onOrders ? 'orders' : 'products'} items={fresh ? P1 : PRODUCTS} changed={fresh && !out2 ? { id: 7, field: 'price' } : null} table={{ state: 'ok', fetching }} />,
            note: back2
              ? t.at(6.8) && (
                  <Note tone="safe" style={N_TOP}>
                    這次沒有發任何請求
                  </Note>
                )
              : fresh
                ? !out2 && (
                    <Note tone="safe" style={N_TOP}>
                      背景抓回來：價格自己更新了
                    </Note>
                  )
                : go &&
                  t.at(1.0) && (
                    <Note tone="info" style={N_TOP}>
                      沒有轉圈：先顯示快取裡的
                    </Note>
                  ),
            net: t.at(1.3) ? [req('p1', 'products', 1.3, landed ? 'ok' : 'wait')] : [],
            netEmpty: '還沒有請求：剛剛是在「訂單」頁。',
            right: [
              codeWin('ProductTable.jsx', rows, 1.5),
              cacheWin(
                [row],
                <Flags
                  rows={[
                    ['isPending', 'false'],
                    ['isFetching', fetching ? 'true' : 'false', go && !t.at(3.8)],
                    ['staleTime', set60 ? '60_000' : '0', during(t, 4.4, 5.2)],
                  ]}
                />,
                1,
              ),
            ],
          }),
          nodes: {
            qc: {
              busy: during(t, 0.7, 1.3) || during(t, 2.8, 3.3) || during(t, 6.2, 6.8),
              badge: back2 ? { text: '還新鮮：直接給', tone: 'green' } : fetching ? { text: 'stale：先給，再重抓', tone: 'yellow' } : null,
            },
            api: { busy: during(t, 1.8, 2.3), badge: !t.at(1.3) ? { text: '同事剛把逗貓棒改成 179 元', tone: 'lav' } : null },
            ...(set60 ? { timer: { busy: during(t, 4.4, 5.0), badge: { text: 'staleTime：60 秒', tone: 'yellow' as const } } } : {}),
          },
          links: [...LINKS, ...(set60 ? [{ from: 'qc', to: 'timer' }] : [])],
          flows: [
            { id: 'c', from: 'qc', to: 'browser', token: 'frame', label: '先給快取裡的（stale）', start: 0.8, end: 1.3 },
            { id: 'f', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products（背景）', start: 1.3, end: 1.8 },
            { id: 'r', from: 'api', to: 'qc', token: 'response', label: '200 · 逗貓棒 179 元', start: 2.3, end: 2.8 },
            { id: 'd', from: 'qc', to: 'browser', token: 'response', label: '新資料', start: 2.9, end: 3.3 },
            { id: 'c2', from: 'qc', to: 'browser', token: 'frame', label: '還新鮮：不發請求', start: 6.3, end: 6.8 },
          ],
          cursor: navCursor(t, [
            [0.2, 0.7, 'nav-products'],
            [4.9, 5.4, 'nav-orders'],
            [5.8, 6.2, 'nav-products'],
          ]),
        }
      },
    },

    /* ───────── 5. 什麼時候會自動重抓 ───────── */
    {
      id: 'focus',
      label: '自動重抓',
      title: '切回分頁就自動重抓：只有過期的才會動',
      text: (
        <>
          你切去看信，五分鐘後切回來。TanStack Query 聽到「這個分頁又被看到了」（<code>visibilitychange</code>），發現資料已經超過 <code>staleTime</code>，就在背景重抓——剛被買走的庫存自己更新了。會自動重抓的時機有三個：<strong>元件掛上、切回分頁、網路重新連上</strong>，而且<strong>都只在資料過期時</strong>才發請求；要每隔幾秒輪詢，另外設 <code>refetchInterval</code>。
        </>
      ),
      duration: 7.8,
      scene: (t) => {
        const back1 = t.at(1.2)
        const sent = t.at(1.9)
        const landed = t.at(3.3)
        const fresh = t.at(3.8)
        const out2 = t.at(5.0)
        const back2 = t.at(6.0)
        const away = !back1 || (out2 && !back2)
        const fetching = t.at(1.8) && !fresh
        const row: QRow = {
          k: "['products']",
          state: fetching ? 'fetching' : fresh ? 'fresh' : 'stale',
          obs: 2,
          info: !back1
            ? '5 分鐘前抓的：過期了'
            : !t.at(1.8)
              ? '分頁又被看到了'
              : fetching
                ? '過期了：背景重抓'
                : back2
                  ? '才 30 秒：還新鮮，不重抓'
                  : out2
                    ? '元件還掛著（分頁在背景）'
                    : '剛抓回來',
          hot: during(t, 1.3, 1.9) || during(t, 6.0, 6.6),
        }
        return {
          ...view({
            away,
            mailTab: true,
            page: <AdminPage view="products" items={fresh ? P2 : P1} changed={fresh ? { id: 15, field: 'stock' } : null} table={{ state: 'ok', fetching }} />,
            note: !back1 ? (
              <Note tone="info" style={N_TOP}>
                你切去看信，過了 5 分鐘
              </Note>
            ) : out2 && !back2 ? (
              <Note tone="info" style={N_TOP}>
                又切去看信，30 秒後回來
              </Note>
            ) : back2 ? (
              t.at(6.6) && (
                <Note tone="safe" style={N_TOP}>
                  還新鮮：這次不重抓
                </Note>
              )
            ) : (
              fresh &&
              t.at(4.0) && (
                <Note tone="safe" style={N_TOP}>
                  庫存自己更新了
                </Note>
              )
            ),
            net: sent ? [req('p1', 'products', 1.9, landed ? 'ok' : 'wait')] : [],
            netEmpty: '切回來之前，這個分頁沒有發任何請求。',
            right: [
              codeWin('ProductTable.jsx', code(SRC_FOCUS, during(t, 1.2, 3.8) ? [7] : back2 && !t.at(7.2) ? [4, 7] : []), 1.5),
              cacheWin([row], <Flags rows={[['document.visibilityState', away ? "'hidden'" : "'visible'", during(t, 1.2, 2) || during(t, 6.0, 6.8)]]} />, 1),
            ],
          }),
          nodes: {
            qc: {
              busy: during(t, 1.8, 1.9) || during(t, 3.3, 3.8) || during(t, 6.5, 6.8),
              badge: back2 && t.at(6.5) ? { text: '還新鮮：不重抓', tone: 'green' } : fetching ? { text: '過期了：重抓', tone: 'yellow' } : null,
            },
            api: { busy: during(t, 2.4, 2.8), badge: !landed ? { text: '貓抓板剛被買走 5 個', tone: 'lav' } : null },
            timer: { badge: { text: 'staleTime：60 秒', tone: 'yellow' } },
          },
          links: [...LINKS, { from: 'qc', to: 'timer' }],
          flows: [
            { id: 'v', from: 'browser', to: 'qc', token: 'request', label: 'visibilitychange：又看得到了', start: 1.3, end: 1.8 },
            { id: 'f', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products', start: 1.9, end: 2.4 },
            { id: 'r', from: 'api', to: 'qc', token: 'response', label: '200 · 貓抓板剩 3 個', start: 2.8, end: 3.3 },
            { id: 'd', from: 'qc', to: 'browser', token: 'response', start: 3.4, end: 3.8 },
            { id: 'v2', from: 'browser', to: 'qc', token: 'request', label: '又看得到了', start: 6.1, end: 6.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. gcTime：沒人用的資料留多久 ───────── */
    {
      id: 'gc',
      label: 'gcTime',
      title: '沒有元件在用的資料：留 5 分鐘再丟（gcTime）',
      text: (
        <>
          離開商品頁，用這份資料的元件都卸下了，它變成 <strong>inactive</strong>。不會馬上刪掉，而是開始倒數 <code>gcTime</code>（預設 5 分鐘）：期間回來，畫面立刻有東西（過期了照樣背景重抓）；倒數完才從記憶體清掉，下次回來就得重新轉圈。<strong>staleTime 管「多久要重抓」，gcTime 管「多久要丟掉」</strong>，是兩件事。
        </>
      ),
      duration: 10.4,
      scene: (t) => {
        const out1 = t.at(0.5)
        const back1 = t.at(2.1)
        const bgDone = t.at(4.0)
        const out2 = t.at(4.6)
        const gone = t.at(5.9)
        const removed = t.at(6.5)
        const back2 = t.at(7.1)
        const got = t.at(9.5)
        const onOrders = (out1 && !back1) || (out2 && !back2)
        const comp: CompView = back2 ? { state: got ? 'ok' : 'pending' } : { state: 'ok', fetching: back1 && !bgDone }
        const row: QRow = {
          k: "['products']",
          state: back2 ? (t.at(9.0) ? 'fresh' : 'fetching') : gone ? 'gone' : onOrders ? 'inactive' : back1 ? (t.at(3.6) ? 'fresh' : 'fetching') : 'fresh',
          obs: onOrders || (gone && !back2) ? 0 : 2,
          info: back2
            ? t.at(9.0)
              ? '剛抓回來'
              : '快取裡沒有：從頭抓'
            : gone
              ? '5 分鐘到：從記憶體刪掉'
              : out2
                ? 'gcTime 重新倒數 5:00'
                : back1
                  ? bgDone
                    ? '剛抓回來'
                    : '還在：先給，背景重抓'
                  : out1
                    ? t.at(1.5)
                      ? 'gcTime 倒數：還剩 2:00'
                      : 'gcTime 倒數 5:00'
                    : '商品頁開著',
          hot: during(t, 0.5, 1.1) || during(t, 4.6, 5.2) || during(t, 5.9, 6.5),
        }
        const events: AxisEvent[] = reveal(t, [
          [0.5, { id: 'l1', at: GC_X(0), label: '離開', sub: '開始倒數', state: 'warn' as const }],
          [2.1, { id: 'b1', at: GC_X(3), label: '回來', sub: '還在：立刻有畫面', state: 'ok' as const }],
          [4.6, { id: 'l2', at: GC_X(4), label: '又離開', sub: '重新倒數', state: 'warn' as const, below: true }],
          [5.9, { id: 'gc', at: GC_X(9), label: '刪掉', sub: '5 分鐘到了', state: 'bad' as const }],
          [7.1, { id: 'b2', at: GC_X(10), label: '回來', sub: '重新轉圈', state: got ? ('ok' as const) : ('now' as const), below: true }],
        ])
        const spans: AxisSpan[] = reveal(t, [
          [0.5, { id: 's1', from: GC_X(0), to: GC_X(3), label: '倒數中', tone: 'wait' as const }],
          [4.6, { id: 's2', from: GC_X(4), to: GC_X(9), label: 'gcTime 5 分鐘', tone: 'down' as const }],
        ])
        return {
          ...view({
            loading: back2 && !got,
            page: <AdminPage view={onOrders ? 'orders' : 'products'} items={P2} table={comp} count={back2 ? comp : { state: 'ok' }} />,
            note: back2 ? (
              t.at(7.3) &&
              !got && (
                <Note tone="danger" style={N_LOW}>
                  快取被清掉了：從頭轉圈
                </Note>
              )
            ) : out2 ? (
              t.at(5.5) && (
                <Note tone="info" style={N_TOP}>
                  過了 5 分鐘
                </Note>
              )
            ) : back1 ? (
              t.at(2.3) && (
                <Note tone="safe" style={N_TOP}>
                  立刻有畫面：快取還在
                </Note>
              )
            ) : (
              out1 &&
              t.at(1.5) && (
                <Note tone="info" style={N_TOP}>
                  過了 3 分鐘
                </Note>
              )
            ),
            net: [...(t.at(2.3) ? [req('p1', 'products', 2.3, t.at(3.6) ? 'ok' : 'wait')] : []), ...(t.at(7.7) ? [req('p2', 'products', 7.7, t.at(9.0) ? 'ok' : 'wait')] : [])],
            netEmpty: '這段時間沒有任何請求。',
            right: [
              {
                id: 'axis',
                grow: 0.78,
                node: (
                  <Win title="離開商品頁之後" icon={<IconClock size={14} />} chip="gcTime：5 分鐘（預設）" chipTone="yellow" port="axis" portAt={0.4}>
                    <TimeAxis ticks={[0, 3, 9].map((m) => ({ at: GC_X(m), label: `10:${String(m).padStart(2, '0')}` }))} events={events} spans={spans} />
                  </Win>
                ),
              },
              cacheWin(removed && !back2 ? [] : [row], undefined, 0.72),
            ],
          }),
          nodes: {
            qc: {
              busy: during(t, 2.1, 2.3) || during(t, 7.1, 7.7),
              badge: removed && !back2 ? { text: '空的', tone: 'lav' } : null,
            },
            api: { busy: during(t, 2.8, 3.1) || during(t, 8.2, 8.5) },
            timer: {
              busy: (out1 && !back1) || (out2 && !gone),
              badge:
                gone && !back2
                  ? { text: '時間到：刪掉', tone: 'pink' }
                  : out2 && !back2
                    ? { text: 'gcTime 倒數 5:00', tone: 'yellow' }
                    : back1 && !out2
                      ? { text: '有人用了：停止倒數', tone: 'green' }
                      : out1 && !back1
                        ? { text: t.at(1.5) ? '還剩 2:00' : 'gcTime 倒數 5:00', tone: 'yellow' }
                        : null,
            },
          },
          links: [...LINKS, { from: 'qc', to: 'timer' }, { from: 'timer', to: 'axis', kind: 'zoom' }],
          flows: [
            { id: 'c1', from: 'qc', to: 'browser', token: 'frame', label: '還在：先給', start: 2.2, end: 2.6 },
            { id: 'f1', from: 'qc', to: 'api', token: 'request', label: 'GET（背景）', start: 2.3, end: 2.8 },
            { id: 'r1', from: 'api', to: 'qc', token: 'response', start: 3.1, end: 3.6 },
            { id: 'd1', from: 'qc', to: 'browser', token: 'response', start: 3.6, end: 4.0 },
            { id: 'k2', from: 'browser', to: 'qc', token: 'request', label: "useQuery(['products'])", start: 7.2, end: 7.6 },
            { id: 'f2', from: 'qc', to: 'api', token: 'request', label: '快取裡沒有：去抓', start: 7.7, end: 8.2 },
            { id: 'r2', from: 'api', to: 'qc', token: 'response', start: 8.5, end: 9.0 },
            { id: 'd2', from: 'qc', to: 'browser', token: 'response', start: 9.1, end: 9.5 },
          ],
          cursor: navCursor(t, [
            [0.1, 0.5, 'nav-orders'],
            [1.7, 2.1, 'nav-products'],
            [4.2, 4.6, 'nav-orders'],
            [6.7, 7.1, 'nav-products'],
          ]),
        }
      },
    },

    /* ───────── 7. 失敗會自動重試 ───────── */
    {
      id: 'retry',
      label: '重試',
      title: 'API 掛了：先自動重試 3 次，才告訴畫面出錯',
      text: (
        <>
          第一次打開，API 剛好回 <code>503</code>。queryFn 丟出錯誤後，TanStack Query 不會馬上放棄：在瀏覽器裡預設<strong>再試 3 次</strong>，間隔 1 秒、2 秒、4 秒（每次加倍，最多 30 秒）。重試期間畫面還是「載入中」；四次都失敗，<code>status</code> 才變成 <code>'error'</code>。注意 <code>fetch</code> 收到 503 <strong>不會自己丟錯</strong>，queryFn 要檢查 <code>res.ok</code> 再 throw，TanStack Query 才知道這次失敗了。
        </>
      ),
      duration: 12.2,
      scene: (t) => {
        const SENT = [0.5, 2.4, 4.7, 7.4]
        const FAILED = [1.6, 3.5, 5.8, 8.5]
        const fails = FAILED.filter((s) => t.at(s)).length
        const err = t.at(9.0)
        const retried = t.at(9.7)
        const ok = t.at(11.5)
        const waiting = fails > 0 && fails < 4 && !t.at(SENT[fails])
        const comp: CompView = ok
          ? { state: 'ok' }
          : retried
            ? { state: 'pending' }
            : err
              ? { state: 'error' }
              : { state: 'pending', wait: fails ? `載入中…（失敗 ${fails} 次，重試中）` : '載入中…' }
        const events: AxisEvent[] = reveal(t, [
          [1.6, { id: 'a1', at: RT_X(0), label: '第 1 次', sub: '503', state: 'bad' as const }],
          [3.5, { id: 'a2', at: RT_X(1), label: '第 2 次', sub: '503', state: 'bad' as const }],
          [5.8, { id: 'a3', at: RT_X(3), label: '第 3 次', sub: '503', state: 'bad' as const }],
          [8.5, { id: 'a4', at: RT_X(7), label: '第 4 次', sub: "放棄：status 'error'", state: 'bad' as const }],
        ])
        const spans: AxisSpan[] = reveal(t, [
          [1.6, { id: 'w1', from: RT_X(0), to: RT_X(1), label: '等 1 秒', tone: 'wait' as const }],
          [3.5, { id: 'w2', from: RT_X(1), to: RT_X(3), label: '等 2 秒', tone: 'wait' as const }],
          [5.8, { id: 'w3', from: RT_X(3), to: RT_X(7), label: '等 4 秒', tone: 'wait' as const }],
        ])
        return {
          ...view({
            loading: !err || (retried && !ok),
            page: <AdminPage view="products" items={P2} table={comp} count={comp} pressed={during(t, 9.7, 10.0) ? 'retry' : null} />,
            note: ok ? (
              t.at(11.6) && (
                <Note tone="safe" style={N_TOP}>
                  API 恢復了：按重試就好
                </Note>
              )
            ) : err ? (
              !retried && (
                <Note tone="danger" style={N_LOW}>
                  試了 4 次都失敗，才顯示錯誤
                </Note>
              )
            ) : (
              !t.at(1.6) && (
                <Note tone="info" style={N_TOP}>
                  第一次打開，API 剛好出問題
                </Note>
              )
            ),
            net: [
              ...SENT.flatMap((s, i) => (t.at(s) ? [req(`e${i}`, 'products', s, t.at(FAILED[i] - 0.4) ? 'err' : 'wait')] : [])),
              ...(t.at(9.8) ? [req('ok', 'products', 9.8, t.at(11.0) ? 'ok' : 'wait')] : []),
            ],
            right: [
              codeWin('useProducts.js', code(SRC_RETRY, err ? [] : waiting ? [9, 10] : t.at(0.5) ? [2, 4] : []), 1.6),
              {
                id: 'axis',
                grow: 0.8,
                node: (
                  <Win title="這一次 useQuery 的重試" icon={<IconClock size={14} />} chip={err ? "status: 'error'" : `failureCount: ${fails}`} chipTone={err ? 'pink' : 'yellow'} port="axis" portAt={0.4}>
                    <TimeAxis ticks={[0, 7].map((s) => ({ at: RT_X(s), label: `${s} 秒` }))} events={events} spans={spans} />
                  </Win>
                ),
              },
            ],
          }),
          nodes: {
            qc: {
              busy: waiting,
              badge: ok ? { text: '成功：存進快取', tone: 'green' } : err && !retried ? { text: "status: 'error'", tone: 'pink' } : fails > 0 && !err ? { text: `失敗 ${fails} 次：等一下再試`, tone: 'yellow' } : null,
            },
            api: {
              tone: retried ? (t.at(10.5) ? 'safe' : 'idle') : 'danger',
              busy: during(t, 10.3, 10.5),
              badge: retried ? { text: '恢復了', tone: 'green' } : { text: '503 暫時出問題', tone: 'pink' },
            },
            timer: { busy: waiting, badge: waiting ? { text: `等 ${[1, 2, 4][fails - 1]} 秒再試`, tone: 'yellow' } : null },
          },
          links: [{ from: 'browser', to: 'qc' }, { from: 'qc', to: 'api' }, { from: 'qc', to: 'timer' }, { from: 'timer', to: 'axis', kind: 'zoom' }],
          flows: [
            ...SENT.flatMap((s, i) => [
              { id: `q${i}`, from: 'qc', to: 'api', token: 'request' as const, label: `第 ${i + 1} 次`, start: s, end: s + 0.5 },
              { id: `e${i}`, from: 'api', to: 'qc', token: 'malicious' as const, label: '503', start: FAILED[i] - 0.4, end: FAILED[i] },
            ]),
            { id: 'x', from: 'qc', to: 'browser', token: 'empty', label: "status: 'error'", start: 8.6, end: 9.0 },
            { id: 'q5', from: 'qc', to: 'api', token: 'request', label: '重試：refetch()', start: 9.8, end: 10.3 },
            { id: 'r5', from: 'api', to: 'qc', token: 'response', label: '200 OK', start: 10.5, end: 11.0 },
            { id: 'd5', from: 'qc', to: 'browser', token: 'response', start: 11.1, end: 11.5 },
          ],
          cursor: t.at(9.95) ? { to: 'you:retry', hide: true } : t.at(9.2) ? { to: 'you:retry', press: retried } : null,
        }
      },
    },

    /* ───────── 8. 改資料：useMutation + invalidateQueries ───────── */
    {
      id: 'mutate',
      label: '改資料',
      title: '改了資料之後：invalidateQueries，讓相關的快取重抓',
      text: (
        <>
          在商品頁把貓窩改成 1,180 元，用 <code>useMutation</code> 送出 PATCH。成功之後<strong>不用自己去改列表</strong>，呼叫 <code>invalidateQueries({'{'} queryKey: ['products'] {'}'})</code>：開頭是 <code>['products']</code> 的快取全部標成過期，<strong>畫面上正在用的馬上重抓</strong>，沒在用的（#7）等下次用到才抓。伺服器才是正確答案，讓它再說一次。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const focus = t.at(0.6)
        const typing = t.at(0.9)
        const value = typing ? t.typed('1180', 1.0, 6) : '1,280'
        const save = t.at(2.2)
        const ok = t.at(4.1)
        const inval = t.at(4.2)
        const refetching = during(t, 4.5, 6.0)
        const updated = t.at(6.5)
        const busyUi = t.at(4.5) && !updated
        const active = (k: string, user: string): QRow => ({
          k,
          state: refetching ? 'fetching' : inval && !t.at(6.0) ? 'stale' : 'fresh',
          obs: 1,
          info: t.at(6.0) ? '重抓完：新價格' : refetching ? '畫面上在用：馬上重抓' : inval ? '標成過期（invalidated）' : `${user} 在用`,
          hot: during(t, 4.2, 4.9),
        })
        return {
          ...view({
            page: (
              <AdminPage
                view="edit"
                items={updated ? P3 : P2}
                changed={updated ? { id: 42, field: 'price' } : null}
                table={{ state: 'ok', fetching: busyUi }}
                pressed={during(t, 2.2, 2.5) ? 'save' : null}
                edit={{ value, focus: focus && !save, saving: save && !updated, saved: updated, v: { state: 'ok', fetching: busyUi } }}
              />
            ),
            note: updated && t.at(6.7) && (
              <Note tone="safe" style={N_LOW}>
                沒有自己改列表：重抓一次就對了
              </Note>
            ),
            net: [
              ...(t.at(2.8) ? [req('m', 'products/42 (PATCH)', 2.8, ok ? 'ok' : 'wait')] : []),
              ...(t.at(4.5) ? [req('g1', 'products', 4.5, t.at(6.0) ? 'ok' : 'wait'), req('g2', 'products/42', 4.7, t.at(6.0) ? 'ok' : 'wait')] : []),
            ],
            right: [
              codeWin('ProductEditor.jsx', code(SRC_MUTATE, focus && !save ? [9] : save && !ok ? [3] : ok && !updated ? [4, 5, 6] : []), 1.3),
              cacheWin(
                [active("['products']", '列表'), active("['products', 42]", '編輯框'), { k: "['products', 7]", state: 'inactive', obs: 0, info: inval ? '標成過期：下次用到才抓' : '沒人在看', hot: during(t, 4.2, 4.9) }],
                <Flags
                  rows={[
                    ['save.isPending', save && !ok ? 'true' : 'false', during(t, 2.2, 2.8) || during(t, 4.1, 4.6)],
                    ['refetchType', "'active'（預設）"],
                  ]}
                />,
                1,
              ),
            ],
          }),
          nodes: {
            qc: {
              busy: during(t, 2.3, 2.8) || during(t, 4.1, 4.5) || during(t, 6.0, 6.5),
              badge: updated ? { text: '和伺服器一致', tone: 'green' } : inval ? { text: '相關的 key：標成過期', tone: 'yellow' } : null,
            },
            api: { busy: during(t, 3.3, 3.6) || during(t, 5.2, 5.5), badge: ok && !updated ? { text: '貓窩：1,180 元', tone: 'green' } : null },
          },
          links: LINKS,
          flows: [
            { id: 'm', from: 'browser', to: 'qc', token: 'request', label: 'save.mutate()', start: 2.3, end: 2.7 },
            { id: 'p', from: 'qc', to: 'api', token: 'request', label: 'PATCH /api/products/42', start: 2.8, end: 3.3 },
            { id: 'ok', from: 'api', to: 'qc', token: 'response', label: '200 OK', start: 3.6, end: 4.1 },
            { id: 'g1', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products', start: 4.5, end: 5.0 },
            { id: 'g2', from: 'qc', to: 'api', token: 'request', label: 'GET /api/products/42', start: 4.7, end: 5.2 },
            { id: 'r1', from: 'api', to: 'qc', token: 'response', start: 5.5, end: 6.0 },
            { id: 'r2', from: 'api', to: 'qc', token: 'response', start: 5.6, end: 6.0 },
            { id: 'd', from: 'qc', to: 'browser', token: 'response', label: '新價格', start: 6.1, end: 6.5 },
          ],
          cursor: t.at(2.6) ? { to: 'you:save', hide: true } : t.at(1.8) ? { to: 'you:save', press: save } : t.at(0.9) ? { to: 'you:price', hide: true } : { to: 'you:price', press: focus },
        }
      },
    },

    /* ───────── 9. 背後的機制 ───────── */
    {
      id: 'inside',
      label: '背後的機制',
      title: '背後的機制：一把 key 一個 Query，每個 useQuery 一個 Observer',
      text: (
        <>
          <code>QueryClient</code> 裡的 <code>QueryCache</code> 把 queryKey 轉成字串當索引：<strong>一把 key 對應一個 Query</strong>，裡面放資料、狀態和正在跑的那個請求（所以同時要的元件共用同一個）。每個 <code>useQuery</code> 是一個 <strong>Observer</strong>，透過 React 的 <code>useSyncExternalStore</code> 訂閱 Query。資料回來先和舊的逐層比對，<strong>沒變的部分沿用舊物件</strong>；Observer 再看元件讀過哪些欄位，<strong>有變才通知 React 重畫</strong>。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const start = t.at(3.3)
        const landed = t.at(4.9)
        const end = t.at(6.8)
        const tableRenders = end ? 2 : t.at(3.8) ? 1 : 0
        const tree: TreeRow[] = reveal(t, [
          [0.4, { id: 'c', depth: 0, text: 'QueryClient', note: '整個 App 一個' }],
          [0.9, { id: 'cache', depth: 1, text: 'QueryCache', note: `用 key 轉成的字串當索引：'["products"]'`, last: true }],
          [1.4, { id: 'q', depth: 2, text: "Query ['products']", note: 'data、status、fetchStatus、正在跑的請求', last: true }],
          [2.0, { id: 'o1', depth: 3, text: 'Observer ← <ProductTable />', note: '讀了 data、isFetching' }],
          [2.4, { id: 'o2', depth: 3, text: 'Observer ← <ProductCount />', note: '只讀了 data', last: true }],
        ]).map((r): TreeRow => {
          if (r.id === 'q' && start && !t.at(6.4)) return { ...r, tone: 'hot', note: landed ? '資料回來了：和舊的逐筆比對' : "fetchStatus: 'fetching'" }
          if (r.id === 'o1' && (during(t, 3.4, 3.9) || during(t, 6.4, 7.0))) return { ...r, tone: 'hot', note: t.at(6.4) ? 'isFetching 變回 false：通知重畫' : 'isFetching 變了：通知重畫' }
          if (r.id === 'o2' && t.at(3.9)) return { ...r, tone: 'skip', note: t.at(7.0) ? 'data 還是同一個物件：不通知' : '沒讀 isFetching：不通知' }
          return r
        })
        return {
          ...view({
            page: (
              <AdminPage
                view="products"
                items={P3}
                table={{ state: 'ok', fetching: during(t, 3.8, 6.8), renders: tableRenders }}
                count={{ state: 'ok', renders: 0, tag: t.at(7.0) ? 'data 沒變：不重畫' : t.at(3.9) ? '沒讀 isFetching：不重畫' : undefined }}
              />
            ),
            net: start ? [req('p1', 'products', 3.3, t.at(4.4) ? 'ok' : 'wait')] : [],
            netEmpty: '（等一下會有一次背景重抓）',
            right: [
              {
                id: 'tree',
                grow: 1.1,
                node: (
                  <Win title="QueryClient 裡面" icon={<IconLayers size={14} />} chip="背後的結構" chipTone="lav" port="tree" portAt={0.3}>
                    <QcTree rows={tree} />
                  </Win>
                ),
              },
              {
                id: 'cmp',
                grow: 0.85,
                node: (
                  <Win title="新抓回來的 vs 快取裡的" icon={<IconSteps size={14} />} chip="structural sharing" chipTone="green">
                    {t.at(5.0) ? (
                      <Compare
                        rows={reveal(
                          t,
                          cmpRows(P3).map((r, i): [number, CmpRow] => [5.0 + i * 0.3, r]),
                        )}
                        result={t.at(6.0) && '三筆都一樣 → data 還是原本那個物件（只有一筆變了，就只換那一筆）'}
                      />
                    ) : (
                      <div className="dt-empty">背景重抓回來之後，會先和快取裡的舊資料逐筆比對。</div>
                    )}
                  </Win>
                ),
              },
            ],
          }),
          nodes: {
            qc: { busy: during(t, 4.9, 6.4), badge: t.at(7.0) ? { text: '只叫需要的元件重畫', tone: 'green' } : null },
            api: { busy: during(t, 3.8, 4.4) },
          },
          links: [{ from: 'browser', to: 'qc' }, { from: 'qc', to: 'api' }, { from: 'qc', to: 'tree', kind: 'zoom' }],
          flows: [
            { id: 's1', from: 'browser', to: 'qc', token: 'request', label: 'subscribe', start: 2.0, end: 2.4 },
            { id: 's2', from: 'browser', to: 'qc', token: 'request', label: 'subscribe', start: 2.4, end: 2.8 },
            { id: 'f', from: 'qc', to: 'api', token: 'request', label: '背景重抓', start: 3.3, end: 3.8 },
            { id: 'n1', from: 'qc', to: 'browser', token: 'micro', label: '通知：isFetching true', start: 3.4, end: 3.8 },
            { id: 'r', from: 'api', to: 'qc', token: 'response', label: '200 · 內容和上次一樣', start: 4.4, end: 4.9 },
            { id: 'n2', from: 'qc', to: 'browser', token: 'micro', label: '通知：isFetching false', start: 6.4, end: 6.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 10. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：伺服器的資料，交給 QueryClient 管',
      text: (
        <>
          TanStack Query 管的是 <strong>server state</strong>：資料的主人在伺服器，前端只是暫存一份。它替你決定什麼時候給快取裡的、什麼時候重抓、失敗怎麼辦。只存在前端的狀態（表單內容、開關、選了哪一頁）還是用 <code>useState</code> 或其他狀態管理。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        ...view({ page: <AdminPage view="products" items={P3} />, net: [], netEmpty: '（回顧）', right: [] }),
        right: (
          <Column
            items={[
              {
                id: 'recap',
                node: (
                  <Recap
                    title="TanStack Query 替你做的四件事"
                    footLabel="和 HTTP 快取差在哪"
                    foot={
                      <>
                        HTTP 快取聽伺服器的 <code>Cache-Control</code>，存在瀏覽器的快取裡，管的是一個一個網址；TanStack Query 聽前端的 <code>staleTime</code>，存在這一頁的 JavaScript 記憶體（重新整理就清空），管的是一份一份資料。兩層可以同時存在。
                      </>
                    }
                    points={[
                      <>
                        <b>queryKey 是地址：</b>同一把 key 共用一份快取、一個請求；queryFn 用到的變數都放進 key。
                      </>,
                      <>
                        <b>staleTime 管多久要重抓：</b>預設 0。過期的照樣先顯示，元件掛上、切回分頁、網路恢復時在背景重抓。
                      </>,
                      <>
                        <b>gcTime 管多久要丟掉：</b>沒有元件在用之後開始倒數，預設 5 分鐘。
                      </>,
                      <>
                        <b>失敗重試、改完 invalidate：</b>預設再試 3 次（1、2、4 秒）；<code>useMutation</code> 成功後 <code>invalidateQueries</code>，讓相關的 key 重抓。
                      </>,
                    ]}
                  />
                ),
              },
            ]}
          />
        ),
        nodes: { qc: { badge: { text: '3 把 key', tone: 'lav' } }, api: {} },
        links: [
          { from: 'browser', to: 'qc' },
          { from: 'qc', to: 'api' },
        ],
        cursor: null,
      }),
    },

    /* ───────── 11. 面試這樣答 ───────── */
    answerBeat('tanstack-query', {
      nodes: {
        qc: { at: [0.5, 0.3], tone: 'safe' },
        api: { at: [0.5, 0.76] },
      },
      links: [{ from: 'qc', to: 'api' }],
    }),
  ],
}
