import type { ReactNode } from 'react'
import { IconDoc, IconGrid } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Checks } from '../../real/ops'
import { Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { IndexRace, QTable, SqlWin, Verdict } from './sqlkit'
import type { QCol, QRow } from './sqlkit'

/* ═══════════════════════════════════════════════════════════════
   SQL 與資料庫基本功
   客戶給了資料庫帳號：先學會「跟資料庫要資料」的一句話——
   篩選（WHERE）、接兩張表（JOIN）、分堆統計（GROUP BY）；
   再懂為什麼要索引、為什麼多筆寫入要包交易、為什麼查正式資料要用唯讀帳號。
   左邊是你打的 SQL（每一行旁邊附白話翻譯）；右邊是資料表裡發生的事。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.41, 0.19, 0.4]

const CAST: SceneNode[] = [
  { id: 'app', kind: 'server', name: '你的程式', at: [0.5, 0.12], info: '你的程式（或你自己打的查詢）：用 SQL 這種語言告訴資料庫「我要哪些資料」。' },
  { id: 'db', kind: 'database', name: '資料庫', at: [0.5, 0.5], info: '資料庫：把資料一張表一張表存好的地方。你問它，它照著 SQL 去找、算好再回給你。' },
  { id: 'table', kind: 'sheet', name: '訂單資料表', at: [0.5, 0.86], info: '資料表：長得就像一張 Excel 工作表。一列是一筆資料（一張訂單），一欄是一種資訊（金額、日期）。' },
  { id: 'index', kind: 'doc', name: '索引（目錄）', at: [0.5, 0.86], info: '索引：像書最後面的目錄，記著「C1 的訂單在第幾頁」。查詢時先翻目錄，不用整本從頭翻。' },
  { id: 'me', kind: 'person', name: '你', at: [0.5, 0.1], info: '你：拿到客戶給的資料庫帳號，要去查客戶正在用的資料。' },
  { id: 'key', kind: 'key', name: '唯讀帳號', at: [0.5, 0.4], info: '唯讀帳號：只能看、不能改的帳號。就算打錯指令，也動不到客戶的資料。' },
]

const LINKS: CanvasLink[] = [
  { from: 'app', to: 'db' },
  { from: 'db', to: 'table' },
]

/* ───────── 範例資料 ───────── */

interface Order {
  id: string
  cust: string
  amount: number
  date: string
}

const ORDERS: Order[] = [
  { id: 'O101', cust: 'C1', amount: 1200, date: '03-01' },
  { id: 'O102', cust: 'C2', amount: 450, date: '03-02' },
  { id: 'O103', cust: 'C1', amount: 3200, date: '03-05' },
  { id: 'O104', cust: 'C3', amount: 800, date: '03-06' },
  { id: 'O105', cust: 'C2', amount: 1500, date: '03-08' },
  { id: 'O106', cust: 'C1', amount: 300, date: '03-09' },
]

const CUSTOMERS: Record<string, { name: string; city: string }> = {
  C1: { name: '王小明', city: '台北' },
  C2: { name: '陳美玲', city: '台中' },
  C3: { name: '林大同', city: '高雄' },
}

const GROUP: Record<string, QRow['tone']> = { C1: 'g1', C2: 'g2', C3: 'g3' }

const O_COLS: QCol[] = [
  ['id', '訂單編號'],
  ['customer_id', '客戶編號'],
  ['amount', '金額'],
  ['order_date', '日期'],
]
const O_W = ['22%', '28%', '24%', '26%']

const money = (n: number) => n.toLocaleString('en-US')

/* ───────── 共用 ───────── */

/** 左邊的 SQL 編輯器：每一行打完，行尾出現白話翻譯 */
interface SqlLine {
  text: string
  /** 白話翻譯 */
  say?: string
  /** 從第幾秒開始打這一行 */
  at: number
  tone?: CodeRow['tone']
  sayTone?: CodeRow['valTone']
}

function sqlRows(t: Timeline, lines: SqlLine[], active?: number): CodeRow[] {
  return lines.map((l, i) => {
    const text = t.typed(l.text, l.at, 26)
    const done = text.length === l.text.length && t.at(l.at)
    return {
      text: t.at(l.at) ? text : '',
      tone: l.tone ?? (i === active ? 'active' : undefined),
      val: done && l.say ? l.say : undefined,
      valTone: l.sayTone,
    }
  })
}

/** left：查詢視窗（＋查詢結果）；right：資料表裡發生的事 */
function view(left: ReactNode | ColumnItem[], right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left: Array.isArray(left) ? <Column items={left} /> : <Stack items={[{ id: 'sql', node: left }]} />, right: <Column items={right} /> }
}

/* ───────── 1. SELECT / WHERE ───────── */

const SELECT_SQL: SqlLine[] = [
  { text: 'SELECT id, customer_id, amount', say: '← 我要看這三欄', at: 0.4 },
  { text: 'FROM orders', say: '← 從「訂單」這張表', at: 1.8 },
  { text: 'WHERE amount >= 1000', say: '← 只要金額 ≥ 1000 的', at: 2.6 },
]
const SCAN_AT = 3.8
const SCAN_STEP = 0.4

/* ───────── 3. GROUP BY ───────── */

const GROUP_SQL: SqlLine[] = [
  { text: 'SELECT customer_id,', say: '← 每個客戶', at: 0.4 },
  { text: '  COUNT(*) AS cnt,', say: '← 數一數有幾筆', at: 1.3 },
  { text: '  SUM(amount) AS total', say: '← 金額加起來', at: 2.2 },
  { text: 'FROM orders', at: 3.1 },
  { text: 'GROUP BY customer_id', say: '← 同一個客戶放成一堆', at: 3.6 },
]

const SUMMARY = ['C1', 'C2', 'C3'].map((c) => {
  const mine = ORDERS.filter((o) => o.cust === c)
  return { cust: c, cnt: mine.length, total: mine.reduce((s, o) => s + o.amount, 0) }
})

/* ───────── 4. 索引 ───────── */

/* ───────── 5. 交易 ───────── */

const TX_SQL: SqlLine[] = [
  { text: 'BEGIN;', say: '← 開始：下面三行算同一批', at: 0.3 },
  { text: "INSERT INTO orders VALUES ('O107','C2',680);", at: 1.0 },
  { text: "INSERT INTO orders VALUES ('O108','C3',-50);", at: 2.0 },
  { text: "INSERT INTO orders VALUES ('O109','C3',920);", at: 3.0 },
  { text: 'COMMIT;', say: '← 全部成功，才真的存進去', at: 3.0 },
]

/* ───────── 6. 唯讀帳號 ───────── */

const RO_SQL: SqlLine[] = [
  { text: 'SELECT COUNT(*) FROM orders;', say: '✓ 1,000,000 筆', at: 0.5, sayTone: 'safe' },
  { text: 'SELECT * FROM orders LIMIT 20;', say: '✓ 先看 20 筆就好', at: 1.7, sayTone: 'safe' },
  { text: '', at: 2.9 },
  { text: '-- 手滑：忘了加 WHERE', at: 3.2 },
  { text: 'DELETE FROM orders;', say: '✕ 權限不足，被拒絕', at: 4.2, sayTone: 'danger' },
]

export const intSql: SimLessonData = {
  id: 'int-sql',
  title: 'SQL 與資料庫基本功',
  cast: CAST,
  next: nextStop('int-sql'),
  beats: [
    /* ───────── 1. SELECT / WHERE ───────── */
    {
      id: 'select',
      label: 'SELECT／WHERE',
      title: 'SELECT／WHERE：跟資料庫說我要哪些資料',
      text: (
        <>
          <strong>SQL 就是跟資料庫說「我要哪些資料」的一句話。</strong>資料表長得像一張 Excel 工作表。<b>SELECT</b> 說要看哪幾欄、<b>FROM</b> 說從哪張表、<b>WHERE</b>{' '}
          是篩選條件。沒有索引時，資料庫會一列一列檢查，符合條件的才交給你（索引在後面講）。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const checked = ORDERS.filter((_, i) => t.at(SCAN_AT + i * SCAN_STEP)).length
        const hits = ORDERS.slice(0, checked).filter((o) => o.amount >= 1000)
        const done = checked === ORDERS.length
        return {
          ...view(
            [
              {
                id: 'sql',
                grow: 0.62,
                node: <SqlWin title="查詢視窗" rows={sqlRows(t, SELECT_SQL, t.at(SCAN_AT) ? 2 : undefined)} foot={done ? <>✓ 找到 3 筆（6 筆裡面）</> : <>按下執行，資料庫一列一列檢查</>} />,
              },
              {
                id: 'result',
                grow: 1,
                node: (
                  <Win title="查詢結果" icon={<IconDoc size={14} />} chip={done ? '3 列' : '等待中'} chipTone="green">
                    <QTable
                      cols={[
                        ['id', '訂單編號'],
                        ['customer_id', '客戶編號'],
                        ['amount', '金額'],
                      ]}
                      rows={hits.map((o) => ({ cells: [o.id, o.cust, money(o.amount)], fresh: true }))}
                      empty="符合條件的列會出現在這裡"
                      more={done ? '只拿到要的 3 欄、符合條件的 3 列——日期那一欄沒選，就不會出現' : undefined}
                    />
                  </Win>
                ),
              },
            ],
            [
              {
                id: 'orders',
                grow: 1,
                node: (
                  <Win title="orders（訂單資料表）" icon={<IconGrid size={14} />} chip={checked ? `檢查到第 ${checked} 列` : '6 筆訂單'} chipTone="yellow" port="tbl" portAt={0.25}>
                    <QTable
                      cols={O_COLS}
                      widths={O_W}
                      hl={t.at(2.6) ? [2] : undefined}
                      notes
                      rows={ORDERS.map((o, i) => {
                        const seen = i < checked
                        const ok = o.amount >= 1000
                        return { cells: [o.id, o.cust, money(o.amount), o.date], tone: seen ? (ok ? 'hit' : 'dim') : undefined, note: seen ? (ok ? '✓ 符合' : '不符合') : '' }
                      })}
                    />
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            app: { busy: t.at(0.4) && !t.at(3.4) },
            db: { busy: t.at(SCAN_AT) && !done, badge: done ? { text: '找到 3 筆', tone: 'green' } : null },
            table: { tone: t.at(SCAN_AT) ? 'safe' : 'idle' },
          },
          links: [...LINKS, { from: 'app', to: 'sql', kind: 'zoom' }, { from: 'table', to: 'tbl', kind: 'zoom' }],
          flows: [
            { id: 'q', from: 'app', to: 'db', token: 'request', label: 'SELECT …', start: 3.3, end: 3.8 },
            { id: 'r', from: 'db', to: 'app', token: 'response', label: '3 列', start: SCAN_AT + 6 * SCAN_STEP, end: SCAN_AT + 6 * SCAN_STEP + 0.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 2. JOIN ───────── */
    {
      id: 'join',
      label: 'JOIN',
      title: 'JOIN：資料分在兩張表，用共同的欄位接起來',
      text: (
        <>
          <strong>資料分在兩張表，就用兩邊都有的欄位把它們接起來。</strong>訂單表只寫了「客戶編號 C1」，名字記在客戶表裡。<b>JOIN</b> 就像拿著編號去通訊錄查名字，<b>ON</b>{' '}
          後面寫的是「用哪一欄對」。表名後面的 o、c 是簡稱，少打幾個字。注意：這種寫法（INNER JOIN）只留兩邊都對得上的列，對不到客戶的訂單會直接消失；想保留就用 LEFT JOIN。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const matchAt = (i: number) => 4.2 + i * 0.45
        const matched = ORDERS.filter((_, i) => t.at(matchAt(i))).length
        const done = matched === ORDERS.length
        const onKey = t.at(3.4)
        return {
          ...view(
            [
              {
                id: 'sql',
                grow: 0.9,
                node: (
                  <SqlWin
                    title="查詢視窗"
                    rows={sqlRows(
                      t,
                      [
                        { text: 'SELECT o.id, c.name, o.amount', say: '← 訂單編號、客戶姓名、金額', at: 0.4 },
                        { text: 'FROM orders o', say: '← 從訂單表（簡稱 o）', at: 1.5 },
                        { text: 'JOIN customers c', say: '← 接上客戶表（簡稱 c）', at: 2.2 },
                        { text: '  ON o.customer_id = c.id', say: '← 用「客戶編號」對起來', at: 2.9 },
                      ],
                      onKey ? 3 : undefined,
                    )}
                    foot={done ? <>✓ 每一筆訂單都找到買的人了</> : <>訂單表只有編號，名字在另一張表</>}
                  />
                ),
              },
              {
                id: 'result',
                grow: 1,
                node: (
                  <Win title="查詢結果：訂單＋買的人" icon={<IconDoc size={14} />} chip={done ? '6 列' : '接起來中'} chipTone="green">
                    <QTable
                      cols={[
                        ['o.id', '訂單編號'],
                        ['c.name', '客戶姓名'],
                        ['o.amount', '金額'],
                      ]}
                      rows={ORDERS.slice(0, matched).map((o) => ({ cells: [o.id, CUSTOMERS[o.cust].name, money(o.amount)], tone: GROUP[o.cust], fresh: true }))}
                      empty="接好的列會出現在這裡"
                    />
                  </Win>
                ),
              },
            ],
            [
              {
                id: 'two',
                grow: 1,
                node: (
                  <Win title="兩張表：用客戶編號對起來" icon={<IconGrid size={14} />} chip={onKey ? '對同一個編號' : '兩張表'} chipTone="yellow" port="tbl" portAt={0.25}>
                    <div className="sq-stack">
                      <div className="sq-pair">
                        <div>
                          <p className="sq-cap">
                            <code>orders</code>訂單
                          </p>
                          <div className="sq-box">
                            <QTable
                              cols={[
                                ['id', '訂單'],
                                ['customer_id', '客戶編號'],
                                ['amount', '金額'],
                              ]}
                              widths={['30%', '38%', '32%']}
                              hl={onKey ? [1] : undefined}
                              rows={ORDERS.map((o, i) => ({ cells: [o.id, o.cust, money(o.amount)], tone: t.at(matchAt(i)) ? GROUP[o.cust] : undefined }))}
                            />
                          </div>
                        </div>
                        <div>
                          <p className="sq-cap">
                            <code>customers</code>客戶
                          </p>
                          <div className="sq-box">
                            <QTable
                              cols={[
                                ['id', '客戶編號'],
                                ['name', '姓名'],
                                ['city', '城市'],
                              ]}
                              widths={['34%', '36%', '30%']}
                              hl={onKey ? [0] : undefined}
                              rows={Object.entries(CUSTOMERS).map(([id, c]) => ({ cells: [id, c.name, c.city], tone: ORDERS.slice(0, matched).some((o) => o.cust === id) ? GROUP[id] : undefined }))}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Win>
                ),
              },
            ],
          ),
          nodes: { app: {}, db: { busy: t.at(3.6) && !done, badge: done ? { text: '兩張表接好了', tone: 'green' } : null }, table: { name: '訂單＋客戶', tone: done ? 'safe' : 'idle' } },
          links: [...LINKS, { from: 'app', to: 'sql', kind: 'zoom' }, { from: 'table', to: 'tbl', kind: 'zoom' }],
          flows: [{ id: 'q', from: 'app', to: 'db', token: 'request', label: 'JOIN …', start: 3.4, end: 4.0 }],
          cursor: null,
        }
      },
    },

    /* ───────── 3. GROUP BY ───────── */
    {
      id: 'group',
      label: 'GROUP BY',
      title: 'GROUP BY：「每個客戶各買了多少」，先分堆再算',
      text: (
        <>
          <strong>想知道「每個客戶各買了多少」，就把同一個客戶的列放成一堆，每一堆算一個數字。</strong>
          <b>GROUP BY</b> 是分堆；<b>COUNT</b> 數一堆有幾列、<b>SUM</b> 把一堆的數字加起來。報表上的「每月營收」「各門市銷量」都是這樣算出來的。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const colored = t.at(4.6)
        const shown = SUMMARY.filter((_, i) => t.at(5.6 + i * 0.5))
        return {
          ...view(
            [
              {
                id: 'sql',
                grow: 0.8,
                node: (
                  <SqlWin title="查詢視窗" rows={sqlRows(t, GROUP_SQL, colored ? 4 : undefined)} foot={shown.length === 3 ? <>✓ 6 筆訂單 → 3 個客戶、各一列</> : <>同一個客戶的訂單，要放成一堆</>} />
                ),
              },
              {
                id: 'result',
                grow: 0.7,
                node: (
                  <Win title="查詢結果：每個客戶一列" icon={<IconDoc size={14} />} chip={shown.length === 3 ? '3 列' : '計算中'} chipTone="green">
                    <QTable
                      cols={[
                        ['customer_id', '客戶'],
                        ['cnt', '幾筆（COUNT）'],
                        ['total', '總金額（SUM）'],
                      ]}
                      rows={shown.map((s) => ({ cells: [`${s.cust} ${CUSTOMERS[s.cust].name}`, s.cnt, money(s.total)], tone: GROUP[s.cust], fresh: true }))}
                      empty="每一堆算好，會變成這裡的一列"
                    />
                  </Win>
                ),
              },
            ],
            [
              {
                id: 'orders',
                grow: 1,
                node: (
                  <Win title="orders：依客戶分堆" icon={<IconGrid size={14} />} chip={colored ? '分成 3 堆' : '6 筆訂單'} chipTone="yellow" port="tbl" portAt={0.25}>
                    <QTable
                      cols={O_COLS}
                      widths={O_W}
                      hl={colored ? [1] : undefined}
                      rows={(colored ? [...ORDERS].sort((a, b) => a.cust.localeCompare(b.cust)) : ORDERS).map((o) => ({
                        cells: [o.id, o.cust, money(o.amount), o.date],
                        tone: colored ? GROUP[o.cust] : undefined,
                      }))}
                      more={colored ? '同一個顏色 = 同一堆。每一堆最後只會變成一列。' : undefined}
                    />
                  </Win>
                ),
              },
            ],
          ),
          nodes: { app: {}, db: { busy: t.at(4.4) && !t.at(6.8), badge: shown.length === 3 ? { text: '3 堆 → 3 列', tone: 'green' } : null }, table: { tone: colored ? 'safe' : 'idle' } },
          links: [...LINKS, { from: 'app', to: 'sql', kind: 'zoom' }, { from: 'table', to: 'tbl', kind: 'zoom' }],
          flows: [{ id: 'q', from: 'app', to: 'db', token: 'request', label: 'GROUP BY …', start: 4.0, end: 4.5 }],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 索引 ───────── */
    {
      id: 'index',
      label: '索引',
      title: '索引（書的目錄）：同一句查詢，為什麼有時候 2 秒、有時候一下就好',
      text: (
        <>
          <strong>索引就像書最後面的目錄：不用一頁一頁翻，直接翻到那一頁。</strong>訂單有 100
          萬筆時，沒有索引，資料庫只能從頭看到尾。幫「常拿來找資料的欄位」（這裡是客戶編號）建一個索引，資料庫就能直接跳到那幾筆。查詢很慢時，常見的第一步是看有沒有索引（用 <code>EXPLAIN</code> 看資料庫是怎麼找的）。
        </>
      ),
      duration: 8.6,
      scene: (t) => ({
        ...view(
          <SqlWin
            title="查詢視窗"
            chip="訂單有 100 萬筆（秒數為示意）"
            rows={sqlRows(
              t,
              [
                { text: '-- 找客戶 C1 的訂單', at: 0.1 },
                { text: 'SELECT * FROM orders', at: 0.2 },
                { text: "WHERE customer_id = 'C1';", say: t.at(4.0) ? '2.4 秒' : undefined, sayTone: 'danger', at: 0.4 },
                { text: '', at: 4.4 },
                { text: '-- 幫「客戶編號」建索引（像書的目錄）', at: 4.4 },
                { text: 'CREATE INDEX idx_orders_customer', say: '← 建索引', at: 4.6 },
                { text: '  ON orders (customer_id);', say: '← 依客戶編號排好', at: 5.0 },
              ],
              t.at(4.6) ? 5 : t.at(0.8) && !t.at(4.0) ? 2 : undefined,
            )}
            foot={t.at(6.9) ? <>✓ 同一句查詢：2.4 秒 → 0.01 秒（示意）</> : <>同一句查詢，先不加索引跑一次</>}
            plain={
              t.at(5.4)
                ? [
                    ['CREATE INDEX', '幫某一欄做一份目錄'],
                    ['ON orders (customer_id)', '索引依「客戶編號」排好'],
                    ['查詢要改嗎？', '不用。條件有用到這一欄，資料庫會自己先查索引'],
                  ]
                : undefined
            }
          />,
          [
            {
              id: 'race',
              node: (
                <Win
                  title="資料庫裡面：怎麼找到 C1 的訂單"
                  icon={<IconDoc size={14} />}
                  chip={t.at(6.9) ? '快了 240 倍' : '找資料中'}
                  chipTone={t.at(6.9) ? 'green' : 'yellow'}
                  port="race"
                  portAt={0.25}
                >
                  <IndexRace t={t} />
                </Win>
              ),
            },
          ],
        ),
        nodes: {
          app: {},
          db: {
            busy: (t.at(0.8) && !t.at(4.0)) || (t.at(5.6) && !t.at(6.9)),
            tone: t.at(6.9) ? 'safe' : t.at(4.0) ? 'warn' : 'idle',
            badge: t.at(6.9) ? { text: '0.01 秒', tone: 'green' } : t.at(4.0) ? { text: '2.4 秒', tone: 'yellow' } : null,
          },
          index: { tone: t.at(5.4) ? 'safe' : 'idle', badge: t.at(5.4) ? { text: '新建的目錄', tone: 'lav' } : null },
        },
        links: [
          { from: 'app', to: 'db' },
          { from: 'db', to: 'index' },
          { from: 'app', to: 'sql', kind: 'zoom' },
          { from: 'db', to: 'race', kind: 'zoom' },
        ],
        flows: [
          { id: 'q1', from: 'app', to: 'db', token: 'request', label: "customer_id = 'C1'", start: 0.3, end: 0.8 },
          { id: 'q2', from: 'app', to: 'db', token: 'request', label: '再查一次', start: 5.1, end: 5.6 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 5. 交易 ───────── */
    {
      id: 'tx',
      label: '交易',
      title: '交易（Transaction）：一次寫三筆，第二筆失敗了怎麼辦',
      text: (
        <>
          <strong>交易就是「全部成功才算數」：中間有一筆失敗，前面寫進去的也一起退回。</strong>匯入 3 筆訂單，第 2 筆金額是負的、被資料表的檢查規則（<code>CHECK (amount &gt;= 0)</code>）擋下來。沒包交易：程式遇到錯誤就停了，第 1 筆已經寫進去，資料只剩一半。包進交易（
          <b>BEGIN … COMMIT</b>）：一失敗就 <b>ROLLBACK</b>（整批退回），資料庫跟沒跑過一樣，修好資料再整批重跑。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const failed = t.at(2.5)
        const rolled = t.at(3.6)
        const lines: SqlLine[] = failed
          ? [
              TX_SQL[0],
              { ...TX_SQL[1], say: '✓ 寫入', sayTone: 'safe' },
              { ...TX_SQL[2], say: '✕ 金額不能是負的', sayTone: 'danger', tone: 'danger' },
              { ...TX_SQL[3], tone: 'dimmed', say: '沒執行', at: 0 },
              rolled ? { text: 'ROLLBACK;', say: '← 有一筆失敗：整批退回', at: 3.6, sayTone: 'danger' } : { ...TX_SQL[4], tone: 'dimmed', say: undefined, at: 0 },
            ]
          : [TX_SQL[0], { ...TX_SQL[1], say: t.at(1.6) ? '✓ 寫入' : undefined, sayTone: 'safe' }, TX_SQL[2]]
        const head: QRow = { cells: ['O106', 'C1', '300'], tone: 'dim', note: '原本就有' }
        const tail = (tx: boolean): QRow[] => {
          const rows: QRow[] = [head]
          if (t.at(1.6))
            rows.push({
              cells: ['O107', 'C2', '680'],
              tone: tx && rolled ? 'dim' : 'hit',
              strike: tx && rolled,
              note: tx ? (rolled ? '↩ 退回了' : '先寫著，還沒確定') : '✓ 寫進去了',
              fresh: !t.at(2.1),
            })
          if (failed) rows.push({ cells: ['O108', 'C3', '-50'], tone: 'bad', strike: true, note: '✕ 失敗' })
          if (failed) rows.push({ cells: ['O109', 'C3', '920'], tone: 'dim', note: '沒跑到' })
          return rows
        }
        const cols: QCol[] = [
          ['id', '訂單'],
          ['customer_id', '客戶'],
          ['amount', '金額'],
        ]
        const W = ['20%', '20%', '20%']
        return {
          ...view(
            <SqlWin
              title="匯入 3 筆訂單"
              chip="一次寫三筆"
              rows={sqlRows(t, lines, failed ? undefined : t.at(1.0) ? (t.at(2.0) ? 2 : 1) : 0)}
              foot={rolled ? <>↩ 已退回：一筆都沒寫進去，修好 O108 再整批跑一次</> : failed ? <>第 2 筆失敗了…</> : <>一行一行寫進去</>}
              plain={[
                ['BEGIN', '開始一批：接下來的動作算在一起'],
                ['COMMIT', '全部成功，確定存檔'],
                ['ROLLBACK', '有一筆失敗，整批退回、當作沒發生'],
              ]}
            />,
            [
              {
                id: 'no-tx',
                grow: 1,
                node: (
                  <Win title="沒包交易：寫到一半就停" icon={<IconGrid size={14} />} chip={failed ? '只剩一半' : '寫入中'} chipTone="pink" port="tbl" portAt={0.3}>
                    <QTable cols={cols} widths={W} notes rows={tail(false)} />
                    {failed && <Verdict tone="bad">資料庫多了 1 筆，另外 2 筆沒進去——帳對不起來，也不知道該從哪裡重跑。</Verdict>}
                  </Win>
                ),
              },
              {
                id: 'tx',
                grow: 1,
                node: (
                  <Win title="包在交易裡：全部成功才算數" icon={<IconGrid size={14} />} chip={rolled ? '整批退回' : '寫入中'} chipTone={rolled ? 'green' : 'lav'}>
                    <QTable cols={cols} widths={W} notes rows={tail(true)} />
                    {rolled && <Verdict tone="good">一筆都沒寫進去，跟沒跑過一樣。修好 O108，整批再跑一次就好。</Verdict>}
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            app: {},
            db: {
              busy: t.at(0.9) && !t.at(2.5),
              tone: rolled ? 'safe' : failed ? 'warn' : 'idle',
              badge: rolled ? { text: 'ROLLBACK', tone: 'green' } : failed ? { text: '第 2 筆失敗', tone: 'pink' } : null,
            },
            table: { tone: rolled ? 'safe' : 'idle' },
          },
          links: [...LINKS, { from: 'app', to: 'sql', kind: 'zoom' }, { from: 'table', to: 'tbl', kind: 'zoom' }],
          flows: [
            { id: 'w1', from: 'app', to: 'db', token: 'layers', label: 'O107', start: 1.0, end: 1.5 },
            { id: 'w2', from: 'app', to: 'db', token: 'malicious', label: 'O108 金額 -50', start: 2.0, end: 2.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 唯讀帳號 ───────── */
    {
      id: 'readonly',
      label: '唯讀帳號',
      title: '唯讀帳號：查客戶的正式資料，先用只能看的帳號',
      text: (
        <>
          <strong>查客戶正在用的資料，先用「只能看、不能改」的帳號。</strong>「正式資料」就是客戶每天在用的那一份，改錯了沒辦法說重來。<b>唯讀帳號</b>
          只能查詢（SELECT）；就算手滑打了刪除（DELETE）又忘了加條件，資料庫也會直接拒絕。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const denied = t.at(5.0)
        return {
          ...view(
            <SqlWin
              title="查詢視窗：以 report_reader 登入"
              chip="唯讀帳號"
              rows={sqlRows(t, RO_SQL, denied ? undefined : t.at(4.2) ? 4 : t.at(1.7) ? 1 : 0)}
              foot={denied ? <>✕ ERROR: permission denied for table orders（權限不足）——資料一筆都沒少</> : <>客戶給的帳號：只能看</>}
              plain={[
                ['COUNT(*)', '數一數總共幾筆，先知道資料有多大'],
                ['LIMIT 20', '只拿前 20 筆，不要一次全撈'],
                ['DELETE 沒加 WHERE', '整張表刪光——管理帳號真的會照做'],
              ]}
            />,
            [
              {
                id: 'perm',
                grow: 0.9,
                node: (
                  <Win title="兩種帳號能做的事" icon={<IconGrid size={14} />} chip="客戶 IT 設定的" chipTone="yellow" port="perm" portAt={0.3}>
                    <QTable
                      cols={['能做什麼', ['report_reader', '唯讀帳號（你）'], ['app_admin', '管理帳號']]}
                      widths={['40%', '30%', '30%']}
                      rows={[
                        { cells: ['看資料（SELECT）', '✓', '✓'], tone: t.at(0.9) && !t.at(4.2) ? 'hit' : undefined },
                        { cells: ['新增（INSERT）', '✕', '✓'] },
                        { cells: ['修改（UPDATE）', '✕', '✓'] },
                        { cells: ['刪除（DELETE）', '✕', '✓'], tone: denied ? 'bad' : undefined },
                      ]}
                    />
                  </Win>
                ),
              },
              {
                id: 'habits',
                grow: 1,
                node: (
                  <Win title="查正式資料的習慣" icon={<IconDoc size={14} />} chip="不拖慢、不改到" chipTone="green">
                    <Checks
                      compact
                      items={[
                        { id: 'ro', label: '用唯讀帳號', desc: '打錯指令也改不到資料', state: denied ? 'ok' : 'now' },
                        { id: 'limit', label: '先加 LIMIT，只看幾筆', desc: '一次撈 100 萬筆，會拖慢客戶正在用的系統', state: t.at(2.6) ? 'ok' : 'todo' },
                        { id: 'peak', label: '大查詢避開上班尖峰', desc: '要跑很久的統計，排在下班後', state: t.at(6.0) ? 'ok' : 'todo' },
                        { id: 'change', label: '真的要改資料：寫成腳本、先在測試環境跑、請客戶確認', state: t.at(6.6) ? 'ok' : 'todo' },
                      ]}
                    />
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            me: {},
            key: { tone: 'safe' },
            db: { at: [0.5, 0.76], tone: denied ? 'safe' : 'idle', badge: denied ? { text: '拒絕刪除', tone: 'pink' } : { text: '正式資料', tone: 'lav' } },
          },
          links: [
            { from: 'me', to: 'key' },
            { from: 'key', to: 'db' },
            { from: 'me', to: 'sql', kind: 'zoom' },
            { from: 'key', to: 'perm', kind: 'zoom' },
          ],
          flows: [
            { id: 's1', from: 'me', to: 'db', token: 'request', label: 'SELECT', start: 1.2, end: 1.7 },
            { id: 'd1', from: 'me', to: 'key', token: 'malicious', label: 'DELETE', start: 4.5, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('int-sql', {
      nodes: { app: { tone: 'safe', at: [0.5, 0.2] }, db: { tone: 'safe', at: [0.5, 0.72] } },
      links: [LINKS[0]],
    }),
  ],
}
