import type { ReactNode } from 'react'
import { IconBook } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import type { UrlPart } from '../../real/Browser'
import { Checks, Kv } from '../../real/ops'
import type { CheckItem, KvRow, LogLine } from '../../real/ops'
import { Raw, Sec, Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { CodeWin, IntBrowser, LogWin, TimeAxis, TimerBars } from './kit'
import type { AxisEvent, AxisSpan } from './kit'
import { ApiDocs } from './pages'
import type { DocSec } from './pages'
import { codeRows, logsAt, progress } from './rows'

/* ═══════════════════════════════════════════════════════════════
   串一支別人的 API
   情境：客戶的出貨系統（api.ship.example）開了一支 API，我們要每天把訂單拉回來。
   左邊是我們這邊（程式、log），右邊是對方回了什麼。
   順序：讀文件 → 認證 → 正常的 JSON → 429／5xx 怎麼重試 → 逾時。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.39, 0.22, 0.39]
const HOST = 'api.ship.example'

const CAST: SceneNode[] = [
  { id: 'app', kind: 'server', name: '我們的系統', at: [0.36, 0.27], info: '我們這邊的程式：照文件組請求、帶上認證，再把回來的資料存起來。' },
  { id: 'api', kind: 'server', name: '客戶的出貨 API', at: [0.64, 0.68], info: '對方的系統。我們看不到它的程式，只能照文件呼叫、照回應判斷。' },
  { id: 'key', kind: 'key', name: '認證', at: [0.22, 1.6], info: '證明「我是誰」的東西：API key，或用帳密換來、會過期的 OAuth token。' },
  { id: 'db', kind: 'database', name: '我們的資料庫', at: [0.3, 0.86], info: '拉回來的訂單存在這裡。' },
  { id: 'timer', kind: 'timer', name: '等待', at: [0.76, 0.2], info: '重試前要等多久、最多等對方多久——都是計時器。' },
]

/** 鑰匙只在用得到的幕才搬上台（藏起來時停在舞台外） */
const KEY_AT: [number, number] = [0.22, 0.74]

const BASE_LINKS: CanvasLink[] = [
  { from: 'code', to: 'app', kind: 'zoom' },
  { from: 'app', to: 'api' },
]

/* ───────── 1. 文件頁 ───────── */

const DOC_URL: UrlPart[] = [
  ['docs.ship.example', 'host'],
  ['/v1/orders', 'path'],
]

/* ───────── 2~5. 我們這邊的程式 ───────── */

const AUTH_SRC = [
  '// ① 先換 token（有效 1 小時，過期要重換）',
  "const { access_token } = await http.post('/oauth/token', {",
  "  grant_type: 'client_credentials', client_id: env.SHIP_CLIENT_ID,",
  '  client_secret: env.SHIP_CLIENT_SECRET,',
  '})',
  '// ② 之後每一個請求都帶上',
  "const res = await http.get('/v1/orders?since=2026-12-01', {",
  '  headers: { Authorization: `Bearer ${access_token}` },',
  '})',
]

const PAGE_SRC = [
  'let cursor = null',
  'do {',
  "  const res = await http.get('/v1/orders', { since, cursor })",
  '  for (const o of res.data) {',
  '    save({ id: o.id, status: o.status,',
  '           shippedAt: o.shipped_at ? new Date(o.shipped_at) : null })',
  '  }',
  '  cursor = res.next_cursor   // null 代表拿完了',
  '} while (cursor)',
]

const RETRY_SRC = [
  'async function call(path, tries = 3) {',
  '  for (let i = 1; i <= tries; i++) {',
  '    const res = await http.get(path)',
  '    if (res.ok) return res.data',
  '    if (res.status !== 429 && res.status < 500)',
  '      throw new Error(`${res.status}：請求有錯，重試沒用（401 先換新 token）`)',
  "    const wait = res.headers['retry-after'] ?? 2 ** i",
  '    await sleep(wait * 1000)   // 2 秒、4 秒…',
  '  }',
  "  throw new Error('試了 3 次都失敗：通知負責人')",
  '}',
]

const TIMEOUT_SRC = [
  'const http = createClient({',
  "  baseURL: 'https://api.ship.example',",
  '  timeout: {',
  '    connect: 3_000,   // 連線：3 秒連不上就放棄',
  '    read: 30_000,     // 讀取：連上之後最多等 30 秒',
  '  },',
  '})',
  '',
  '// Python 的 requests 也一樣分開寫：',
  '// requests.get(url, timeout=(3, 30))',
]

/* ───────── 共用的版面 ───────── */

interface View {
  code: { title: string; rows: ReturnType<typeof codeRows>; chip?: ReactNode }
  logs: LogLine[]
  right: ColumnItem[]
  logGrow?: number
}

function view(v: View): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: (
      <Column
        items={[
          { id: 'code', grow: 1.5, node: <CodeWin title={v.code.title} chip={v.code.chip ?? '我們的程式'} rows={v.code.rows} port="code" /> },
          { id: 'logs', grow: v.logGrow ?? 0.62, node: <LogWin lines={v.logs} chip="我們這邊" /> },
        ]}
      />
    ),
    right: <Column items={v.right} />,
  }
}

/** 右邊：HTTP 請求與回應 */
function httpWin(req: string | null, res: { head: string; body?: string; lang?: 'json' | 'http' } | null, grow = 1, reqMarks?: { text: string; tone: 'danger' | 'safe' | 'warn' }[]): ColumnItem {
  return {
    id: 'http',
    grow,
    node: (
      <Win title={`${HOST} 收到 / 回了什麼`} chip="對方的 API" chipTone="lav" port="http" portAt={0.3}>
        <Sec no={1} label="我們送出的請求" show={!!req} wait="還沒送出" flashKey={req ?? ''}>
          {req && <Raw text={req} lang="http" marks={reqMarks} />}
        </Sec>
        <Sec no={2} label="對方的回應" show={!!res} wait="等待回應…" grow flashKey={res?.head ?? ''}>
          {res && (
            <>
              <Raw text={res.head} lang="http" />
              {res.body && <Raw text={res.body} lang={res.lang ?? 'json'} />}
            </>
          )}
        </Sec>
      </Win>
    ),
  }
}

/** 長條：從 from 秒開始，dur 秒內從 0 長到 total（秒） */
function grow(t: Timeline, from: number, dur: number, total: number): number {
  return progress(t, from, from + dur, 0.1) * total
}

export const intRest: SimLessonData = {
  id: 'int-rest',
  title: '串一支別人的 API',
  cast: CAST,
  next: nextStop('int-rest'),
  beats: [
    /* ───────── 1. 讀文件 ───────── */
    {
      id: 'docs',
      label: '讀 API 文件',
      title: '動手之前：先把文件裡的四件事找出來',
      text: (
        <>
          <strong>先讀文件，再寫程式。</strong>文件裡最重要的是四件事：<strong>怎麼證明身分</strong>（認證）、<strong>成功時回什麼</strong>、<strong>出錯時回什麼</strong>、<strong>一分鐘能打幾次</strong>。文件沒寫的（例如有沒有測試環境），列下來問對方的窗口。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const order: [number, DocSec][] = [
          [0.6, 'auth'],
          [2.0, 'resp'],
          [3.4, 'err'],
          [4.8, 'limit'],
        ]
        const reached = order.filter(([s]) => t.at(s))
        const hot = t.at(6.2) ? null : (reached[reached.length - 1]?.[1] ?? null)
        const done = reached.map(([, id]) => id).filter((id) => id !== hot)
        const st = (id: DocSec): CheckItem['state'] => (hot === id ? 'now' : done.includes(id) ? 'ok' : 'todo')
        const items: CheckItem[] = [
          { id: 'auth', label: '怎麼證明「我是誰」', note: st('auth') === 'ok' ? 'OAuth token · 1 小時' : undefined, state: st('auth') },
          { id: 'resp', label: '成功時回什麼', note: st('resp') === 'ok' ? 'JSON · 一頁 100 筆' : undefined, state: st('resp') },
          { id: 'err', label: '出錯時回什麼', note: st('err') === 'ok' ? '400／401／429／5xx' : undefined, state: st('err') },
          { id: 'limit', label: '一分鐘能打幾次', note: st('limit') === 'ok' ? '60 次' : undefined, state: st('limit') },
          {
            id: 'sandbox',
            label: '有沒有測試環境',
            note: t.at(6.4) ? '文件沒寫 → 問窗口' : undefined,
            state: t.at(6.4) ? 'warn' : 'todo',
            desc: t.at(6.4) ? '在正式環境試打，可能真的改到客戶的資料。' : undefined,
          },
        ]
        return {
          cols: COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'docs',
                  node: (
                    <IntBrowser tab="API 文件 - 出貨系統" site="docs" url={DOC_URL}>
                      <ApiDocs hot={hot} done={done} />
                    </IntBrowser>
                  ),
                },
              ]}
            />
          ),
          right: (
            <Column
              items={[
                {
                  id: 'check',
                  node: (
                    <Win title="串之前先確認" icon={<IconBook size={14} />} chip="你的筆記" chipTone="yellow" port="check" portAt={0.3}>
                      <Checks items={items} numbered />
                    </Win>
                  ),
                },
              ]}
            />
          ),
          nodes: { app: {}, api: { badge: t.at(0.4) && !t.at(6.2) ? { text: '照文件呼叫', tone: 'lav' } : null } },
          links: [
            { from: 'browser', to: 'api' },
            { from: 'app', to: 'api' },
          ],
          cursor: t.at(6.0) ? null : reached.length ? { to: `you:doc-${reached[reached.length - 1][1]}`, dx: 0.85, dy: 0.3 } : { to: 'you:view' },
        }
      },
    },

    /* ───────── 2. 認證 ───────── */
    {
      id: 'auth',
      label: '認證',
      title: '認證：沒帶證明，對方一律拒絕',
      text: (
        <>
          <strong>沒有證明身分，對方一筆資料都不給。</strong>第一次沒帶 token，回 <code>401</code>。照文件先用 <code>client_id</code>、<code>client_secret</code> 換一張 <strong>token</strong>，之後每個請求都帶上它才拿得到資料。帳密從<strong>環境變數</strong>讀，不寫死在程式裡；token 會過期，要能自動重換。
        </>
      ),
      duration: 9.2,
      scene: (t) => {
        const p1 = t.at(0.4)
        const r1 = t.at(1.6)
        const tok = t.at(2.8)
        const tokBack = t.at(4.1)
        const p2 = t.at(5.0)
        const r2 = t.at(6.1)
        const types = t.at(6.8)
        const active = p2 ? [7, 8] : tok ? [2, 3, 4] : p1 ? [] : []
        const req = p2
          ? `GET /v1/orders?since=2026-12-01 HTTP/1.1\nHost: ${HOST}\nAuthorization: Bearer eyJhbGciOi…`
          : tok
            ? `POST /oauth/token HTTP/1.1\nHost: ${HOST}\n\ngrant_type=client_credentials&client_id=shop-sync&client_secret=••••••`
            : p1
              ? `GET /v1/orders?since=2026-12-01 HTTP/1.1\nHost: ${HOST}`
              : null
        const res = r2
          ? { head: 'HTTP/1.1 200 OK\nContent-Type: application/json', body: '{ "data": [ …100 筆 ], "next_cursor": "c_8f2a" }' }
          : tokBack
            ? { head: 'HTTP/1.1 200 OK', body: '{ "access_token": "eyJhbGciOi…",\n  "expires_in": 3600 }' }
            : tok
              ? null
              : r1
                ? { head: 'HTTP/1.1 401 Unauthorized\nWWW-Authenticate: Bearer', body: '{ "error": "invalid_token" }' }
                : null
        const authRows: KvRow[] = [
          { k: 'API key', v: '一組固定的字串，每次帶上', note: '外洩就要換' },
          { k: 'OAuth token', v: '用帳密換來，1 小時過期', note: '過期自動重換', tone: 'safe' },
        ]
        return {
          ...view({
            code: { title: 'orders-sync.js', rows: codeRows(AUTH_SRC, active, { 8: p2 ? [{ text: 'Authorization: `Bearer ${access_token}`', tone: 'safe' }] : undefined }) },
            logs: logsAt(t, [
              [0.4, { ts: '09:00:01', lv: 'INFO', text: 'GET /v1/orders（沒帶 token）' }],
              [1.6, { ts: '09:00:01', lv: 'ERROR', text: '401 Unauthorized：沒有認證', tone: 'danger' }],
              [4.1, { ts: '09:00:02', lv: 'OK', text: '取得 token，3600 秒後過期' }],
              [6.1, { ts: '09:00:02', lv: 'OK', text: '200 OK · 100 筆訂單', tone: 'safe' }],
            ]),
            right: [
              httpWin(req, res, 1.3, p2 ? [{ text: 'Authorization: Bearer eyJhbGciOi…', tone: 'safe' }] : undefined),
              ...(types
                ? [
                    {
                      id: 'types',
                      grow: 0.55,
                      node: (
                        <Win title="兩種常見的認證" chip="文件會寫是哪一種" chipTone="yellow">
                          <div style={{ padding: '6px 10px' }}>
                            <Kv rows={authRows} />
                          </div>
                        </Win>
                      ),
                    },
                  ]
                : []),
            ],
          }),
          nodes: {
            app: { busy: (p1 && !r1) || (tok && !tokBack) || (p2 && !r2), tone: r2 ? 'safe' : 'idle' },
            api: { tone: r1 && !tok ? 'warn' : r2 ? 'safe' : 'idle', badge: r1 && !tok ? { text: '401：你是誰？', tone: 'yellow' } : r2 ? { text: '200 OK', tone: 'green' } : null },
            key: { at: KEY_AT, busy: tok && !tokBack, badge: tokBack ? { text: 'token · 1 小時', tone: 'yellow' } : tok ? { text: '帳密從環境變數讀', tone: 'lav' } : null },
          },
          links: [...BASE_LINKS, { from: 'app', to: 'http', kind: 'zoom' }, { from: 'key', to: 'app' }],
          flows: [
            { id: 'p1', from: 'app', to: 'api', token: 'request', label: 'GET /v1/orders', start: 0.5, end: 1.2 },
            { id: 'r1', from: 'api', to: 'app', token: 'empty', label: '401', start: 1.3, end: 1.7 },
            { id: 'k', from: 'key', to: 'app', token: 'secret', label: 'client_secret', start: 2.8, end: 3.2 },
            { id: 'pt', from: 'app', to: 'api', token: 'request', label: 'POST /oauth/token', start: 3.3, end: 3.8 },
            { id: 'rt', from: 'api', to: 'app', token: 'secret', label: 'access_token', start: 3.8, end: 4.2 },
            { id: 'p2', from: 'app', to: 'api', token: 'request', label: 'GET + Bearer token', start: 5.1, end: 5.8 },
            { id: 'r2', from: 'api', to: 'app', token: 'response', label: '200 · JSON', start: 5.8, end: 6.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 正常的 JSON ───────── */
    {
      id: 'json',
      label: '正常回應',
      title: '正常回應：一包 JSON，照它的分頁拿完',
      text: (
        <>
          <strong>成功時對方回一包 JSON，我們只取需要的欄位。</strong>一次最多給 100 筆，還有下一頁時會附 <code>next_cursor</code>，帶著它再要一次，直到它是 <code>null</code>。欄位的意思要對照文件：時間有沒有<strong>時區</strong>、金額的<strong>單位</strong>、空值（<code>null</code>）長什麼樣——例如把 <code>null</code> 直接轉成日期，會變成 1970 年。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const q1 = t.at(0.4)
        const a1 = t.at(1.5)
        const q2 = t.at(3.6)
        const a2 = t.at(4.7)
        const end = t.at(6.0)
        const active = end ? [8, 9] : a2 ? [4, 5, 6] : q2 ? [3, 8] : a1 ? [4, 5, 6] : q1 ? [3] : []
        const page1 = `{\n  "data": [\n    { "id": "SO-1024", "status": "shipped",\n      "shipped_at": "2026-12-03T09:12:00+08:00" },\n    …共 100 筆\n  ],\n  "next_cursor": "c_8f2a"\n}`
        const page2 = `{\n  "data": [\n    { "id": "SO-1124", "status": "packing",\n      "shipped_at": null },\n    …共 37 筆\n  ],\n  "next_cursor": null\n}`
        return {
          ...view({
            code: { title: 'orders-sync.js', rows: codeRows(PAGE_SRC, active) },
            logs: logsAt(t, [
              [1.5, { ts: '09:00:03', lv: 'INFO', text: '第 1 頁：100 筆，還有下一頁' }],
              [4.7, { ts: '09:00:04', lv: 'INFO', text: '第 2 頁：37 筆，next_cursor = null' }],
              [6.0, { ts: '09:00:04', lv: 'OK', text: '完成：共 137 筆，存進資料庫', tone: 'safe' }],
            ]),
            right: [
              httpWin(
                q2 ? `GET /v1/orders?since=2026-12-01&cursor=c_8f2a HTTP/1.1\nHost: ${HOST}` : q1 ? `GET /v1/orders?since=2026-12-01 HTTP/1.1\nHost: ${HOST}` : null,
                a2 ? { head: 'HTTP/1.1 200 OK', body: page2 } : a1 && !q2 ? { head: 'HTTP/1.1 200 OK', body: page1 } : null,
                1,
                q2 ? [{ text: 'cursor=c_8f2a', tone: 'safe' }] : undefined,
              ),
            ],
          }),
          nodes: {
            app: { busy: (q1 && !a1) || (q2 && !a2), tone: end ? 'safe' : 'idle' },
            api: {},
            db: { busy: (a1 && !q2) || (a2 && !end), badge: end ? { text: '137 筆', tone: 'green' } : null },
          },
          links: [...BASE_LINKS, { from: 'app', to: 'http', kind: 'zoom' }, { from: 'app', to: 'db' }],
          flows: [
            { id: 'q1', from: 'app', to: 'api', token: 'request', label: '第 1 頁', start: 0.5, end: 1.1 },
            { id: 'a1', from: 'api', to: 'app', token: 'response', label: '100 筆 + next_cursor', start: 1.1, end: 1.6 },
            { id: 's1', from: 'app', to: 'db', token: 'safe', label: '存 100 筆', start: 2.0, end: 2.6 },
            { id: 'q2', from: 'app', to: 'api', token: 'request', label: 'cursor=c_8f2a', start: 3.7, end: 4.2 },
            { id: 'a2', from: 'api', to: 'app', token: 'response', label: '37 筆 · 沒有下一頁', start: 4.2, end: 4.8 },
            { id: 's2', from: 'app', to: 'db', token: 'safe', label: '存 37 筆', start: 5.2, end: 5.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 429／5xx：重試與退避 ───────── */
    {
      id: 'retry',
      label: '429／500 重試',
      title: '對方說「太頻繁」或「我出錯了」：等一下再試，而且越等越久',
      text: (
        <>
          <strong>對方暫時不行時，等一下再試；但要試幾次就停。</strong><code>429</code> 是「打太快了」，照 <code>Retry-After</code> 等；<code>5xx</code> 是對方出錯，等 2 秒、4 秒……一次比一次久（<strong>退避</strong>），不要一直猛打。<code>400</code>、<code>404</code> 是<strong>我們的請求有錯</strong>，重試幾次都一樣，要先修；<code>401</code> 多半是 token 過期，換新 token 再試一次，還是 401 才是帳號有問題。實務上等待時間還會加一點隨機差，避免大家同時重試；重試新增、扣款這類寫入前，要先確認對方支援重送（例如 idempotency key），不然可能重複建立。
        </>
      ),
      duration: 9.6,
      scene: (t) => {
        const s1 = t.at(0.4)
        const e1 = t.at(1.3)
        const s2 = t.at(3.4)
        const e2 = t.at(4.3)
        const s3 = t.at(7.6)
        const ok = t.at(8.5)
        const active = ok ? [4] : s3 ? [3] : e2 ? [7, 8] : s2 ? [3] : e1 ? [7, 8] : s1 ? [3] : []
        // 軸：0~9 秒（和這一幕的時間一致）
        const X = (sec: number) => sec / 9.4
        const events: AxisEvent[] = [
          ...(s1 ? [{ id: 'a1', at: X(0.6), label: '第 1 次', sub: e1 ? '429 太頻繁' : '送出…', state: e1 ? ('warn' as const) : ('now' as const) }] : []),
          ...(s2 ? [{ id: 'a2', at: X(3.6), label: '第 2 次', sub: e2 ? '503 對方出錯' : '送出…', state: e2 ? ('bad' as const) : ('now' as const) }] : []),
          ...(s3 ? [{ id: 'a3', at: X(7.8), label: '第 3 次', sub: ok ? '200 成功' : '送出…', state: ok ? ('ok' as const) : ('now' as const) }] : []),
        ]
        const spans: AxisSpan[] = [
          ...(e1 ? [{ id: 'w1', from: X(1.3), to: X(3.4), label: 'Retry-After：等 2 秒', tone: 'wait' as const }] : []),
          ...(e2 ? [{ id: 'w2', from: X(4.3), to: X(7.6), label: '退避：等 4 秒', tone: 'wait' as const }] : []),
        ]
        const rules: KvRow[] = [
          { k: '400／404', v: '我們的請求有錯：不重試，先修', note: '重試沒用', tone: ok ? 'warn' : undefined },
          { k: '401', v: '多半是 token 過期：換新 token 再試一次' },
          { k: '429 太頻繁', v: '照 Retry-After 指定的秒數再試', tone: e1 && !s2 ? 'warn' : undefined, fresh: e1 && !s2 },
          { k: '500／502／503', v: '退避重試：2 秒、4 秒、8 秒…', tone: e2 && !s3 ? 'warn' : undefined, fresh: e2 && !s3 },
          { k: '逾時、連不上', v: '一樣退避重試（下一幕）' },
          { k: '試了 3 次還不行', v: '停下來，記錄並通知負責人', note: '要有上限', tone: ok ? 'safe' : undefined },
        ]
        const waiting = (e1 && !s2) || (e2 && !s3)
        return {
          ...view({
            code: { title: 'api-client.js', rows: codeRows(RETRY_SRC, active) },
            logs: logsAt(t, [
              [0.4, { ts: '09:00:01', lv: 'INFO', text: 'GET /v1/orders（第 1 次）' }],
              [1.3, { ts: '09:00:01', lv: 'WARN', text: '429 Too Many Requests · Retry-After: 2' }],
              [3.4, { ts: '09:00:03', lv: 'INFO', text: 'GET /v1/orders（第 2 次）' }],
              [4.3, { ts: '09:00:03', lv: 'WARN', text: '503 Service Unavailable → 等 4 秒' }],
              [7.6, { ts: '09:00:07', lv: 'INFO', text: 'GET /v1/orders（第 3 次）' }],
              [8.5, { ts: '09:00:08', lv: 'OK', text: '200 OK · 100 筆', tone: 'safe' }],
            ]),
            right: [
              {
                id: 'axis',
                grow: 0.62,
                node: (
                  <Win title="這一次呼叫：重試了幾次" chip="時間軸" chipTone="yellow" port="axis" portAt={0.4}>
                    <TimeAxis
                      ticks={[0, 2, 4, 6, 8].map((s) => ({ at: X(s), label: `${s} 秒` }))}
                      events={events}
                      spans={spans}
                    />
                  </Win>
                ),
              },
              {
                id: 'rules',
                grow: 1,
                node: (
                  <Win title="哪些錯誤要重試？" chip="判斷的規則" chipTone="lav">
                    <div style={{ padding: '6px 10px' }}>
                      <Kv rows={rules} />
                    </div>
                  </Win>
                ),
              },
            ],
          }),
          nodes: {
            app: { busy: (s1 && !e1) || (s2 && !e2) || (s3 && !ok), tone: ok ? 'safe' : 'idle' },
            api: {
              tone: ok ? 'safe' : e2 ? 'danger' : e1 ? 'warn' : 'idle',
              badge: ok ? { text: '200 OK', tone: 'green' } : e2 ? { text: '503 暫時出錯', tone: 'pink' } : e1 ? { text: '429 太頻繁', tone: 'yellow' } : null,
            },
            timer: { busy: waiting, badge: e2 && !s3 ? { text: '等 4 秒', tone: 'yellow' } : e1 && !s2 ? { text: '等 2 秒', tone: 'yellow' } : null },
          },
          links: [...BASE_LINKS, { from: 'app', to: 'timer' }, { from: 'timer', to: 'axis', kind: 'zoom' }],
          flows: [
            { id: 'q1', from: 'app', to: 'api', token: 'request', label: '第 1 次', start: 0.5, end: 1.0 },
            { id: 'a1', from: 'api', to: 'app', token: 'empty', label: '429', start: 1.0, end: 1.4 },
            { id: 'q2', from: 'app', to: 'api', token: 'request', label: '第 2 次', start: 3.5, end: 4.0 },
            { id: 'a2', from: 'api', to: 'app', token: 'malicious', label: '503', start: 4.0, end: 4.4 },
            { id: 'q3', from: 'app', to: 'api', token: 'request', label: '第 3 次', start: 7.7, end: 8.2 },
            { id: 'a3', from: 'api', to: 'app', token: 'response', label: '200 OK', start: 8.2, end: 8.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 逾時 ───────── */
    {
      id: 'timeout',
      label: '逾時',
      title: '逾時：連線和讀取，分開設定「最多等多久」',
      text: (
        <>
          <strong>一定要設「最多等多久」，不然對方沒回應，我們就一直卡著。</strong>分成兩段：<strong>連線逾時</strong>短一點（對方在不在，幾秒就知道）；<strong>讀取逾時</strong>依資料量給足（連上之後，大報表要時間傳完）。兩個都設成 3 秒，正常的大查詢會被誤殺；都不設，對方掛了我們也跟著掛。
        </>
      ),
      duration: 10.2,
      scene: (t) => {
        // 情境 A：對方主機沒回應
        const aStart = 0.5
        const aFail = aStart + 3
        const aConn = grow(t, aStart, 3, 3)
        const failed = t.at(aFail)
        // 情境 B：連得上，查一份大報表（12.4 秒，畫面上用 3 秒播完）
        const bStart = 5.0
        const bConn = t.at(bStart) ? (t.at(bStart + 0.3) ? 0.2 : 0.1) : 0
        const bRead = grow(t, bStart + 0.4, 3, 12.4)
        const bDone = t.at(bStart + 3.5)
        const inB = t.at(bStart)
        return {
          ...view({
            code: { title: 'api-client.js', rows: codeRows(TIMEOUT_SRC, inB ? [5] : t.at(aStart) ? [4] : []) },
            logs: logsAt(t, [
              [aStart, { ts: '02:00:00', lv: 'INFO', text: `連線到 ${HOST}…` }],
              [aFail, { ts: '02:00:03', lv: 'ERROR', text: 'connect timeout（3 秒）→ 交給重試', tone: 'danger' }],
              [bStart, { ts: '09:00:00', lv: 'INFO', text: 'GET /v1/reports/monthly（整月報表）' }],
              [bStart + 3.5, { ts: '09:00:12', lv: 'OK', text: '200 OK · 2.3 萬筆 · 12.4 秒', tone: 'safe' }],
            ]),
            right: [
              {
                id: 'bars',
                node: (
                  <Win title={inB ? '情境 B：連得上，資料很多' : '情境 A：對方主機沒回應'} chip="最多等多久" chipTone={inB ? 'green' : 'pink'} port="bars" portAt={0.3}>
                    <TimerBars
                      bars={
                        inB
                          ? [
                              { id: 'c', label: '連線（connect）', limit: 3, max: 4, value: bConn, state: 'ok', note: '0.2 秒就連上了' },
                              {
                                id: 'r',
                                label: '讀取（read）',
                                limit: 30,
                                max: 34,
                                value: bRead,
                                state: bDone ? 'ok' : 'run',
                                note: bDone ? '12.4 秒傳完，在 30 秒內：正常完成' : '連上之後，等資料傳完…',
                              },
                            ]
                          : [
                              {
                                id: 'c',
                                label: '連線（connect）',
                                limit: 3,
                                max: 4,
                                value: aConn,
                                state: failed ? 'bad' : t.at(aStart) ? 'run' : 'idle',
                                note: failed ? '3 秒連不上：放棄，交給重試／通知' : t.at(aStart) ? '敲門中，對方沒有回應…' : undefined,
                              },
                              { id: 'r', label: '讀取（read）', limit: 30, max: 34, value: 0, state: 'idle', note: '連都連不上，還沒輪到這一段' },
                            ]
                      }
                      foot={
                        t.at(bStart + 4.1) ? (
                          <>
                            如果讀取也只給 <b>3 秒</b>，這份正常的報表會在第 3 秒被砍掉；如果<b>都沒設</b>，情境 A 會一直卡著，後面排隊的工作全部跟著等。
                          </>
                        ) : undefined
                      }
                    />
                  </Win>
                ),
              },
            ],
          }),
          nodes: {
            app: { busy: (t.at(aStart) && !failed) || (inB && !bDone), tone: bDone ? 'safe' : failed && !inB ? 'warn' : 'idle', badge: failed && !inB ? { text: '3 秒就放棄', tone: 'yellow' } : null },
            api: {
              tone: inB ? (bDone ? 'safe' : 'idle') : t.at(aStart) ? 'danger' : 'idle',
              busy: inB && !bDone,
              badge: inB ? (bDone ? { text: '12.4 秒傳完', tone: 'green' } : null) : t.at(aStart) ? { text: '沒有回應', tone: 'pink' } : null,
            },
            timer: { busy: (t.at(aStart) && !failed) || (inB && !bDone), tone: failed && !inB ? 'warn' : 'idle' },
          },
          links: [...BASE_LINKS, { from: 'app', to: 'timer' }, { from: 'timer', to: 'bars', kind: 'zoom' }],
          flows: [
            { id: 'a', from: 'app', to: 'api', token: 'request', label: '連線…', start: aStart, end: aFail },
            { id: 'b', from: 'app', to: 'api', token: 'request', label: '整月報表', start: bStart, end: bStart + 0.4 },
            { id: 'c', from: 'api', to: 'app', token: 'response', label: '2.3 萬筆', start: bStart + 0.6, end: bStart + 3.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('int-rest', {
      nodes: { app: { tone: 'safe' }, api: { tone: 'safe' }, key: { at: KEY_AT }, timer: {} },
      links: [
        { from: 'app', to: 'api' },
        { from: 'key', to: 'app' },
        { from: 'app', to: 'timer' },
      ],
    }),
  ],
}
