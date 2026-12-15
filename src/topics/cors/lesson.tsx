import type { ReactNode } from 'react'
import { IconCode, IconDoc, IconTerminal } from '../../components/icons'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { DevTools, DtConsole, DtNetwork, Note } from '../../real/Browser'
import type { ConsoleRow, CookieChip, NetRow, UrlPart } from '../../real/Browser'
import { CodeLines, DataTable, Sec, Term, Win } from '../../real/panels'
import type { CodeRow, DbRow } from '../../real/panels'
import { CatPage } from '../../real/sites'
import { Column, Stack } from '../../scene/Scene'
import type { SceneNode } from '../../scene/Scene'
import { ElShop } from '../eventloop/kit'
import { Card, Row } from '../network/kit'
import { CHIP_OK, ServerPanel, VictimBrowser } from '../xss/kit'
import type { RawSpec } from '../xss/kit'

/* ═══════════════════════════════════════════════════════════════
   同源政策與 CORS
   瀏覽器預設不讓一個來源的程式讀另一個來源的回應（保護使用者），
   伺服器再用 CORS 的標頭，對特定來源開放。
   中間的盾牌是瀏覽器裡的同源政策：跨來源的回應都要先過它這一關。
   ═══════════════════════════════════════════════════════════════ */

/** 中欄要並排站「盾牌」和伺服器，所以寬一點 */
const COLS: [number, number, number] = [0.44, 0.23, 0.33]

const SHOP: UrlPart = ['shop.example', 'host']
const SHOP_URL: UrlPart[] = [SHOP, ['/bed', 'path']]
const EVIL_URL: UrlPart[] = [
  ['evil.example', 'host'],
  ['/cats', 'path'],
]
const API = 'https://api.shop.example'
const ORIGIN = 'https://shop.example'

/** 上面：這一頁自己的來源；下面：它想去拿資料的另一個來源；盾牌站在瀏覽器出口 */
const TOP: [number, number] = [0.7, 0.22]
const BOTTOM: [number, number] = [0.7, 0.72]

const CAST: SceneNode[] = [
  { id: 'shop', kind: 'server', name: 'shop.example', at: TOP, info: '喵喵商店的網頁伺服器：這一頁的 HTML、JS 是從這裡來的，所以這一頁的來源是 https://shop.example。' },
  { id: 'api', kind: 'server', name: 'api.shop.example', at: BOTTOM, info: '喵喵商店的 API 伺服器。主機名稱和網頁不一樣，對瀏覽器來說就是另一個來源。' },
  { id: 'mail', kind: 'server', name: 'mail.example', at: BOTTOM, info: '喵郵的伺服器：小美的信件都在這裡。' },
  { id: 'evil', kind: 'evil', name: 'evil.example', at: TOP, info: '攻擊者架的網站。它的網頁程式也在小美的瀏覽器裡執行，但來源是 evil.example。' },
  {
    id: 'sop',
    kind: 'shield',
    name: '同源政策',
    at: [0.24, 0.6],
    info: '同源政策是瀏覽器內建的規則：跨來源的回應，要伺服器明確許可，才會交給網頁的程式。',
  },
]

const BLOCKED = (url: string, from: string) =>
  `Access to fetch at '${url}' from origin '${from}' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.`

/* ───────── 共用的視窗 ───────── */

interface ShopView {
  stock?: ReactNode
  cart?: number
  pressed?: boolean
  cookie?: CookieChip | null
  note?: ReactNode
  /** 下方 DevTools：Console 的訊息，或 Network 的請求列表 */
  logs?: ConsoleRow[]
  net?: NetRow[]
}

/** 小美的瀏覽器：喵喵商店的商品頁 */
function shopWindow(v: ShopView) {
  return (
    <VictimBrowser
      tab="最舒服的貓窩 - 喵喵商店"
      site="shop"
      url={SHOP_URL}
      cookie={v.cookie ?? null}
      portY={0.5}
      note={v.note}
      devtools={
        v.net ? (
          <DevTools tab="Network" height={118}>
            <DtNetwork rows={v.net} />
          </DevTools>
        ) : (
          <DevTools tab="Console" height={118}>
            <DtConsole rows={v.logs ?? []} empty="Console 目前沒有訊息" />
          </DevTools>
        )
      }
    >
      <ElShop live={false} exportBtn={false} stock={v.stock} cart={v.cart ?? 0} pressed={v.pressed ? 'add' : null} />
    </VictimBrowser>
  )
}

const left = (node: ReactNode) => <Stack items={[{ id: 'victim', node }]} />

/** api.shop.example 的伺服器面板 */
function apiPanel(p: { request?: RawSpec | null; code: (CodeRow | string)[]; response?: RawSpec | null; codeLabel?: string }) {
  return (
    <ServerPanel
      chip="api.shop.example 伺服器"
      request={p.request}
      code={p.code}
      codeLabel={p.codeLabel ?? 'API 的程式'}
      response={p.response}
      responseLabel="回傳給瀏覽器的回應"
      portAt={0.62}
    />
  )
}

const STOCK_REQ: RawSpec = { text: `GET /stock?item=bed\nOrigin: ${ORIGIN}`, marks: [{ text: `Origin: ${ORIGIN}`, tone: 'info' }] }

const view = (l: ReactNode, r: ReactNode): Pick<BeatScene, 'left' | 'right' | 'cols'> => ({ cols: COLS, left: left(l), right: <Column items={[{ id: 'side', node: r }]} /> })

const ORIGIN_ROWS: { url: string; same: boolean; why: string }[] = [
  { url: 'https://shop.example/orders', same: true, why: '只有路徑不同' },
  { url: 'http://shop.example', same: false, why: '協定不同' },
  { url: 'https://api.shop.example', same: false, why: '主機不同（子網域也算）' },
  { url: 'https://shop.example:8443', same: false, why: '連接埠不同' },
  { url: 'https://evil.example', same: false, why: '主機不同' },
]

export const cors: SimLessonData = {
  id: 'cors',
  title: '同源政策與 CORS',
  cast: CAST,
  next: { label: '下一章：渲染流程', to: '/learn/render-pipeline' },
  beats: [
    /* ───────── 1. 什麼是來源 ───────── */
    {
      id: 'origin',
      label: '什麼是來源',
      title: '瀏覽器用「來源」分辨網頁是誰的',
      text: (
        <>
          <strong>來源</strong>（origin）＝<strong>協定 + 主機 + 連接埠</strong>，三個都一樣才算同一個來源。路徑不同沒關係；但 http 和 https、子網域、不同的埠，對瀏覽器來說全都是「別人」。在 Console 輸入 <code>location.origin</code> 就能看到這一頁的來源。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const n = [0.6, 1.1, 1.6].filter((s) => t.at(s)).length
        const typed = t.typed('location.origin', 2.2, 16)
        const ran = t.at(3.4)
        const k = [4.0, 4.6, 5.2, 5.8, 6.4].filter((s) => t.at(s)).length
        const rows: DbRow[] = ORIGIN_ROWS.slice(0, k).map((r) => ({
          cells: [r.url, r.same ? '✓ 同源' : '✕ 不同', r.why],
          tone: r.same ? 'safe' : undefined,
          fresh: true,
        }))
        return {
          ...view(
            shopWindow({
              logs: ran
                ? [
                    { kind: 'in', text: 'location.origin' },
                    { kind: 'out', text: `'${ORIGIN}'` },
                  ]
                : t.at(2.2)
                  ? [{ kind: 'in', text: typed }]
                  : [],
              note: n > 0 && (
                <Card title="這一頁的來源" code={ORIGIN}>
                  <Row code="https://">協定</Row>
                  {n >= 2 && <Row code="shop.example">主機</Row>}
                  {n >= 3 && (
                    <Row code=":443" tone="dim">
                      連接埠（https 預設 443，省略不寫）
                    </Row>
                  )}
                </Card>
              ),
            }),
            <Win title="和這一頁同源嗎？" icon={<IconDoc size={14} />} chip="瀏覽器的判斷" chipTone="yellow">
              <Sec label={`和 ${ORIGIN} 比`} grow>
                {k > 0 ? <DataTable cols={['另一個網址', '同源？', '差在哪裡']} widths={['49%', '16%', '35%']} rows={rows} /> : <div className="sec-wait">協定、主機、連接埠——三個都一樣才算同源。</div>}
              </Sec>
            </Win>,
          ),
          nodes: { shop: {} },
          links: [{ from: 'victim', to: 'shop' }],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 為什麼需要同源政策 ───────── */
    {
      id: 'why',
      label: '為什麼要擋',
      title: '如果任何網頁都能讀別的網站……',
      text: (
        <>
          為什麼要分這麼細？想像你開著信箱，又逛到一個惡意網頁。如果它的程式能向 <code>mail.example</code> 發請求、再把回應讀出來，你的信就全被看光了。所以瀏覽器有一條基本規則——<strong>同源政策</strong>：一個來源的程式，不能讀另一個來源的回應。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const run = t.at(0.8)
        const arrived = t.at(2.0)
        const reply = t.at(2.8)
        const blocked = t.at(3.8)
        const err = t.at(4.2)
        return {
          ...view(
            <VictimBrowser
              tab="會握手的貓 - 貓奴日報"
              site="cats"
              url={EVIL_URL}
              tabsBefore={[{ title: '收件匣 - 喵郵', site: 'mail' }]}
              cookie={null}
              portY={0.5}
              note={
                t.at(5.4) && (
                  <Note tone="safe" arrow="down" style={{ left: 250, bottom: 6 }}>
                    回應被擋下：這段程式什麼都讀不到
                  </Note>
                )
              }
              devtools={
                <DevTools tab="Console" height={118}>
                  <DtConsole rows={err ? [{ kind: 'error', text: BLOCKED('https://mail.example/inbox', 'https://evil.example'), src: 'cats.js:2' }] : []} empty="Console 目前沒有訊息" />
                </DevTools>
              }
            >
              <CatPage playing>{run && <span className="ct-hidden">背景裡有一段程式正在執行</span>}</CatPage>
            </VictimBrowser>,
            <Win title="cats.js" icon={<IconCode size={14} />} chip="evil.example 網頁裡的程式" chipTone="pink">
              <Sec label="它想做的事（小美的信箱分頁還登入著）" grow>
                <CodeLines
                  rows={[
                    { text: "const inbox = 'https://mail.example/inbox'" },
                    { text: 'const res = await fetch(inbox)', tone: blocked ? 'danger' : run ? 'active' : undefined, val: blocked ? '✕ 拿不到回應' : undefined, valTone: 'danger' },
                    { text: 'const html = await res.text()   // 想讀出信件', tone: blocked ? 'dimmed' : undefined },
                    { text: 'upload(html)                    // 傳回自己的主機', tone: blocked ? 'dimmed' : undefined },
                  ]}
                />
              </Sec>
            </Win>,
          ),
          nodes: {
            evil: {},
            mail: { busy: arrived && !reply },
            sop: { tone: blocked ? 'warn' : 'idle', badge: blocked ? { text: '跨來源：擋下回應', tone: 'yellow' } : null },
          },
          links: [{ from: 'victim', to: 'mail' }],
          flows: [
            { id: 'req', from: 'victim', to: 'mail', token: 'request', label: 'GET /inbox', start: 1.0, end: 2.0 },
            { id: 'res', from: 'mail', to: 'sop', token: 'response', label: '200 OK · 小美的信件', start: 2.8, end: 3.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 正當的用途也被擋 ───────── */
    {
      id: 'blocked',
      label: '自己人也被擋',
      title: '問題是：正當的請求也會被擋',
      text: (
        <>
          喵喵商店的網頁想跟自己的 API（<code>api.shop.example</code>）要庫存——主機不同，就是不同來源。請求送到了，伺服器也回了 <code>200</code>，但瀏覽器<strong>不把回應交給網頁的程式</strong>。注意：擋下來的是瀏覽器，不是伺服器。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const sent = t.at(0.8)
        const arrived = t.at(1.8)
        const reply = t.at(2.8)
        const blocked = t.at(3.8)
        const err = t.at(4.2)
        return {
          ...view(
            shopWindow({
              stock: blocked ? <b className="bad">庫存載入失敗</b> : <b className="wait">庫存查詢中…</b>,
              logs: err ? [{ kind: 'error', text: BLOCKED(`${API}/stock?item=bed`, ORIGIN), src: 'shop.js:4' }] : [],
              note: t.at(5.4) && (
                <Note tone="danger" arrow="down" style={{ left: 230, bottom: 6 }}>
                  伺服器明明回了 200，是瀏覽器不放行
                </Note>
              ),
            }),
            apiPanel({
              request: arrived ? STOCK_REQ : null,
              code: [{ text: `app.get('/stock', (req, res) => {` }, { text: `  res.json({ left: 3 })`, tone: arrived && !reply ? 'active' : undefined }, { text: `})` }],
              response: reply ? { text: 'HTTP/1.1 200 OK\nContent-Type: application/json\n\n{"left":3}', lang: 'http' } : null,
            }),
          ),
          nodes: {
            shop: {},
            api: { busy: arrived && !reply },
            sop: { tone: blocked ? 'warn' : 'idle', badge: blocked ? { text: '沒有許可：擋下回應', tone: 'yellow' } : null },
          },
          links: [
            { from: 'victim', to: 'api' },
            { from: 'api', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'api', token: 'request', label: 'GET /stock · Origin: shop.example', start: 0.8, end: 1.8 },
            { id: 'res', from: 'api', to: 'sop', token: 'response', label: '200 OK（沒有許可標頭）', start: 2.8, end: 3.8 },
          ],
          cursor: sent ? { to: 'victim:reload', hide: true } : { to: 'victim:reload', press: t.at(0.6) },
        }
      },
    },

    /* ───────── 4. Access-Control-Allow-Origin ───────── */
    {
      id: 'allow',
      label: 'CORS 許可',
      title: 'CORS：由伺服器說「這個來源可以讀」',
      text: (
        <>
          解法在伺服器這邊。<strong>CORS</strong>（跨來源資源共用）讓伺服器在回應裡加一個標頭 <code>Access-Control-Allow-Origin</code>，告訴瀏覽器：「這個來源可以讀我的回應。」瀏覽器拿它和請求的 <code>Origin</code> 比對，相符就放行。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const added = t.at(0.8)
        const sent = t.at(2.6)
        const arrived = t.at(3.6)
        const reply = t.at(4.5)
        const pass = t.at(5.5)
        const code: CodeRow[] = [
          { text: `app.get('/stock', (req, res) => {` },
          ...(added
            ? [
                { text: `  res.set('Access-Control-Allow-Origin',`, tone: 'add' as const },
                { text: `          '${ORIGIN}')`, tone: 'add' as const, marks: [{ text: ORIGIN, tone: 'safe' as const }] },
              ]
            : []),
          { text: `  res.json({ left: 3 })`, tone: arrived && !reply ? 'active' : undefined },
          { text: `})` },
        ]
        return {
          ...view(
            shopWindow({
              stock: pass ? <b>庫存：剩 3 件</b> : sent ? <b className="wait">庫存查詢中…</b> : <b className="bad">庫存載入失敗</b>,
              net: pass
                ? [
                    { name: 'bed', status: '200', type: 'document', domain: 'shop.example', initiator: 'Other', tone: 'dim' },
                    { name: 'stock?item=bed', status: '200', type: 'fetch', domain: 'api.shop.example', initiator: 'shop.js:4', tone: 'safe', fresh: true },
                  ]
                : undefined,
              logs: sent ? [] : [{ kind: 'error', text: BLOCKED(`${API}/stock?item=bed`, ORIGIN), src: 'shop.js:4' }],
              note: pass && t.at(6.2) && (
                <Note tone="safe" arrow="up" style={{ left: 120, top: 78 }}>
                  瀏覽器把回應交給程式，庫存出現了
                </Note>
              ),
            }),
            apiPanel({
              request: arrived ? STOCK_REQ : null,
              code,
              response: reply
                ? {
                    text: `HTTP/1.1 200 OK\nAccess-Control-Allow-Origin: ${ORIGIN}\n\n{"left":3}`,
                    lang: 'http',
                    marks: [{ text: `Access-Control-Allow-Origin: ${ORIGIN}`, tone: 'safe' }],
                  }
                : null,
            }),
          ),
          nodes: {
            shop: {},
            api: { busy: arrived && !reply },
            sop: { tone: pass ? 'safe' : 'idle', badge: pass ? { text: '來源相符：放行', tone: 'green' } : null },
          },
          links: [
            { from: 'victim', to: 'api' },
            { from: 'api', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'api', token: 'request', label: 'GET /stock · Origin: shop.example', start: 2.6, end: 3.6 },
            { id: 'res', from: 'api', to: 'victim', token: 'safe', label: '200 OK ＋ Allow-Origin', start: 4.5, end: 5.5 },
          ],
          cursor: t.at(3.2) ? { to: 'victim:reload', hide: true } : t.at(1.8) ? { to: 'victim:reload', press: t.at(2.4) } : { to: 'victim:view', hide: true },
        }
      },
    },

    /* ───────── 5. 預檢請求 ───────── */
    {
      id: 'preflight',
      label: '預檢請求',
      title: '會改資料的請求：先問一聲再送',
      text: (
        <>
          比較特別的請求（例如送 JSON 的 POST，或用 PUT、DELETE、帶自訂標頭），瀏覽器會先發一個 <code>OPTIONS</code> <strong>預檢請求</strong>問伺服器：「我可以用 POST、帶 Content-Type 嗎？」得到許可，真正的請求才會送出——所以 Network 裡同一個網址會出現兩次。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const click = t.at(0.9)
        const pre = t.at(1.1)
        const preArrived = t.at(2.0)
        const preReply = t.at(2.7)
        const preOk = t.at(3.5)
        const post = t.at(3.9)
        const postArrived = t.at(4.8)
        const postReply = t.at(5.4)
        const done = t.at(6.2)
        const net: NetRow[] = [
          { name: 'stock?item=bed', status: '200', type: 'fetch', domain: 'api.shop.example', initiator: 'shop.js:4', tone: 'dim' },
          ...(pre ? [{ name: 'cart', status: preOk ? '204' : '(pending)', type: 'preflight', domain: 'api.shop.example', initiator: 'Preflight', fresh: true }] : []),
          ...(post ? [{ name: 'cart', status: done ? '201' : '(pending)', type: 'fetch', domain: 'api.shop.example', initiator: 'shop.js:9', fresh: true }] : []),
        ]
        return {
          ...view(
            shopWindow({
              stock: <b>庫存：剩 3 件</b>,
              cart: done ? 1 : 0,
              pressed: click && !t.at(1.15),
              net,
              note: done && t.at(6.8) && (
                <Note arrow="down" style={{ left: 30, bottom: 6 }}>
                  同一個網址兩筆：先預檢，再正式送出
                </Note>
              ),
            }),
            apiPanel({
              request: postArrived
                ? { text: `POST /cart\nOrigin: ${ORIGIN}\nContent-Type: application/json\n\n{"item":"bed"}` }
                : preArrived
                  ? {
                      text: `OPTIONS /cart\nOrigin: ${ORIGIN}\nAccess-Control-Request-Method: POST\nAccess-Control-Request-Headers: content-type`,
                      marks: [
                        { text: 'Access-Control-Request-Method: POST', tone: 'warn' },
                        { text: 'Access-Control-Request-Headers: content-type', tone: 'warn' },
                      ],
                    }
                  : null,
              codeLabel: '實務上用 cors 套件一次設好',
              code: [
                { text: `app.use(cors({` },
                { text: `  origin: '${ORIGIN}',`, tone: preArrived && !preReply ? 'active' : undefined },
                { text: `  methods: ['GET', 'POST'],`, tone: preArrived && !preReply ? 'active' : undefined },
                { text: `  allowedHeaders: ['Content-Type'],`, tone: preArrived && !preReply ? 'active' : undefined },
                { text: `}))` },
              ],
              response: postReply
                ? { text: `HTTP/1.1 201 Created\nAccess-Control-Allow-Origin: ${ORIGIN}`, lang: 'http' }
                : preReply
                  ? {
                      text: `HTTP/1.1 204 No Content\nAccess-Control-Allow-Origin: ${ORIGIN}\nAccess-Control-Allow-Methods: GET, POST\nAccess-Control-Allow-Headers: Content-Type`,
                      lang: 'http',
                      marks: [
                        { text: 'Access-Control-Allow-Methods: GET, POST', tone: 'safe' },
                        { text: 'Access-Control-Allow-Headers: Content-Type', tone: 'safe' },
                      ],
                    }
                  : null,
            }),
          ),
          nodes: {
            shop: {},
            api: { busy: (preArrived && !preReply) || (postArrived && !postReply) },
            sop: { tone: preOk ? 'safe' : 'idle', badge: preOk && !done ? { text: '預檢通過：可以送了', tone: 'green' } : done ? { text: '放行', tone: 'green' } : null },
          },
          links: [
            { from: 'victim', to: 'api' },
            { from: 'api', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'pre', from: 'victim', to: 'api', token: 'empty', label: 'OPTIONS /cart（可以用 POST 嗎？）', start: 1.1, end: 2.0 },
            { id: 'preok', from: 'api', to: 'victim', token: 'safe', label: '204：可以', start: 2.7, end: 3.5 },
            { id: 'post', from: 'victim', to: 'api', token: 'request', label: 'POST /cart', start: 3.9, end: 4.8 },
            { id: 'ok', from: 'api', to: 'victim', token: 'response', label: '201 Created', start: 5.4, end: 6.2 },
          ],
          cursor: t.at(1.6) ? { to: 'victim:add', hide: true } : t.at(0.3) ? { to: 'victim:add', press: click } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 6. 帶 cookie ───────── */
    {
      id: 'credentials',
      label: '帶 cookie',
      title: '要帶 cookie：兩邊都要明講，而且不能用 *',
      text: (
        <>
          預設情況下，跨來源的請求<strong>不會帶 cookie</strong>。要帶，前端得寫 <code>credentials: 'include'</code>，伺服器也要回 <code>Access-Control-Allow-Credentials: true</code>，而且許可的來源<strong>不能寫 <code>*</code></strong>——「任何網站都能用使用者的身分讀資料」太危險，瀏覽器直接拒絕。
        </>
      ),
      duration: 10,
      scene: (t) => {
        const arrived1 = t.at(1.6)
        const reply1 = t.at(2.2)
        const blocked = t.at(3.1)
        const fixed = t.at(4.6)
        const sent2 = t.at(5.8)
        const arrived2 = t.at(6.7)
        const reply2 = t.at(7.3)
        const pass = t.at(8.2)
        const REQ: RawSpec = { text: `GET /cart\nOrigin: ${ORIGIN}\nCookie: session=DEMO-7f3a9c21e5`, marks: [{ text: 'Cookie: session=DEMO-7f3a9c21e5', tone: 'warn' }] }
        return {
          ...view(
            shopWindow({
              cookie: CHIP_OK,
              stock: pass ? <b>小美的購物車：2 件</b> : blocked && !sent2 ? <b className="bad">購物車載入失敗</b> : <b className="wait">讀取購物車…</b>,
              cart: pass ? 2 : 0,
              logs:
                blocked && !sent2
                  ? [
                      {
                        kind: 'error',
                        text: `Access to fetch at '${API}/cart' from origin '${ORIGIN}' has been blocked by CORS policy: The value of the 'Access-Control-Allow-Origin' header in the response must not be the wildcard '*' when the request's credentials mode is 'include'.`,
                        src: 'shop.js:12',
                      },
                    ]
                  : pass
                    ? [{ kind: 'log', text: "fetch(url, { credentials: 'include' }) → 200 OK", src: 'shop.js:12' }]
                    : [],
              note: pass && t.at(8.8) && (
                <Note tone="safe" arrow="up" style={{ left: 120, top: 78 }}>
                  指名來源 ＋ 允許憑證：放行
                </Note>
              ),
            }),
            apiPanel({
              request: arrived2 || (arrived1 && !fixed) ? REQ : null,
              codeLabel: 'cors 的設定',
              code: [
                { text: `app.use(cors({` },
                ...(fixed
                  ? [
                      { text: `  origin: '${ORIGIN}',`, tone: 'add' as const, marks: [{ text: ORIGIN, tone: 'safe' as const }] },
                      { text: `  credentials: true,`, tone: 'add' as const, marks: [{ text: 'credentials: true', tone: 'safe' as const }] },
                    ]
                  : [{ text: `  origin: '*',        // 所有來源都可以`, tone: blocked ? ('danger' as const) : undefined, marks: [{ text: `'*'`, tone: 'danger' as const }] }]),
                { text: `}))` },
              ],
              response: reply2
                ? {
                    text: `HTTP/1.1 200 OK\nAccess-Control-Allow-Origin: ${ORIGIN}\nAccess-Control-Allow-Credentials: true`,
                    lang: 'http',
                    marks: [
                      { text: `Access-Control-Allow-Origin: ${ORIGIN}`, tone: 'safe' },
                      { text: 'Access-Control-Allow-Credentials: true', tone: 'safe' },
                    ],
                  }
                : reply1 && !fixed
                  ? { text: 'HTTP/1.1 200 OK\nAccess-Control-Allow-Origin: *', lang: 'http', marks: [{ text: 'Access-Control-Allow-Origin: *', tone: 'danger' }] }
                  : null,
            }),
          ),
          nodes: {
            shop: {},
            api: { busy: (arrived1 && !reply1) || (arrived2 && !reply2) },
            sop: {
              tone: pass ? 'safe' : blocked && !sent2 ? 'warn' : 'idle',
              badge: pass ? { text: '放行', tone: 'green' } : blocked && !sent2 ? { text: '帶 cookie 不能用 *', tone: 'yellow' } : null,
            },
          },
          links: [
            { from: 'victim', to: 'api' },
            { from: 'api', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'r1', from: 'victim', to: 'api', token: 'cookie', label: 'GET /cart ＋ cookie', start: 0.7, end: 1.6 },
            { id: 'b1', from: 'api', to: 'sop', token: 'response', label: '200 OK · Allow-Origin: *', start: 2.2, end: 3.1 },
            { id: 'r2', from: 'victim', to: 'api', token: 'cookie', label: 'GET /cart ＋ cookie', start: 5.8, end: 6.7 },
            { id: 'b2', from: 'api', to: 'victim', token: 'safe', label: '200 OK ＋ Allow-Credentials', start: 7.3, end: 8.2 },
          ],
          cursor: t.at(6.3) ? { to: 'victim:reload', hide: true } : t.at(5.0) ? { to: 'victim:reload', press: sent2 } : { to: 'victim:view', hide: true },
        }
      },
    },

    /* ───────── 7. CORS 不是防火牆 ───────── */
    {
      id: 'misuse',
      label: '常見誤解',
      title: 'CORS 保護的是使用者，不是伺服器',
      text: (
        <>
          同源政策是<strong>瀏覽器</strong>為了保護使用者而做的限制。用 curl、或伺服器對伺服器呼叫，根本沒有這回事——所以 CORS 不能當成 API 的門禁，該驗的身分和權限一樣要驗。反過來，也別為了「讓它會動」就把請求的 Origin 原樣回傳：那等於對所有網站敞開。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const typed = t.typed('curl https://api.shop.example/stock?item=bed', 0.5, 30)
        const got = t.at(4.0)
        return {
          cols: COLS,
          left: left(shopWindow({ stock: <b>庫存：剩 3 件</b> })),
          right: (
            <Column
              items={[
                {
                  id: 'term',
                  grow: 1,
                  node: (
                    <Win dark title="終端機" icon={<IconTerminal size={14} />} chip="不是瀏覽器" chipTone="yellow" port="term" portAt={0.5}>
                      <Term
                        lines={[
                          { text: typed || ' ', kind: 'cmd' },
                          ...(got
                            ? [
                                { text: '{"left":3}', kind: 'hit' as const },
                                { text: '↳ 沒有瀏覽器，就沒有同源政策：照樣拿得到', kind: 'dim' as const },
                              ]
                            : []),
                        ]}
                        caret={!got}
                      />
                    </Win>
                  ),
                },
                {
                  id: 'bad',
                  grow: 1.25,
                  node: (
                    <Win title="server.js" icon={<IconCode size={14} />} chip="常見的危險寫法" chipTone="pink">
                      <Sec label="為了「讓它會動」，把誰來都照抄回去" show={t.at(4.8)} wait="…">
                        <CodeLines
                          rows={[
                            { text: `res.set('Access-Control-Allow-Origin',`, tone: 'danger' },
                            { text: `        req.headers.origin)`, tone: 'danger', marks: [{ text: 'req.headers.origin', tone: 'danger' }] },
                            { text: `res.set('Access-Control-Allow-Credentials', true)`, tone: 'danger' },
                          ]}
                        />
                      </Sec>
                      <Sec label="正確的做法" show={t.at(5.8)} wait="…" grow>
                        <CodeLines
                          rows={[
                            { text: `const ALLOW = ['${ORIGIN}']`, tone: 'safe' },
                            { text: `if (ALLOW.includes(req.headers.origin)) …`, tone: 'safe', marks: [{ text: 'ALLOW.includes', tone: 'safe' }] },
                          ]}
                        />
                      </Sec>
                    </Win>
                  ),
                },
              ]}
            />
          ),
          nodes: { shop: {}, api: { busy: t.at(3.0) && !t.at(3.3) }, sop: { badge: got ? { text: '只管得到瀏覽器', tone: 'lav' } : null } },
          links: [{ from: 'api', to: 'term' }],
          flows: [
            { id: 'curl', from: 'term', to: 'api', token: 'request', label: 'GET /stock（沒有 Origin）', start: 2.1, end: 3.0 },
            { id: 'back', from: 'api', to: 'term', token: 'response', label: '200 OK · {"left":3}', start: 3.3, end: 4.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：同源政策擋什麼，CORS 開什麼',
      text: (
        <>
          同源政策是預設的保護，CORS 是伺服器開的例外。看到 CORS 錯誤時記得：請求多半已經送到了，被擋的是「把回應交給網頁程式」這一步。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        ...view(
          shopWindow({ stock: <b>庫存：剩 3 件</b>, cart: 1 }),
          <Recap
            title="同源政策與 CORS"
            footLabel="看到 CORS 錯誤時"
            foot={
              <>
                要改的是<strong>伺服器的回應標頭</strong>，不是前端的程式。開發時也可以讓 dev server 幫忙轉送（proxy），讓前端和 API 變成同一個來源。
              </>
            }
            points={[
              <>
                <b>來源 = 協定 + 主機 + 連接埠。</b>三個都一樣才算同源。
              </>,
              <>
                <b>同源政策：</b>跨來源的回應，預設不交給網頁的程式。
              </>,
              <>
                <b>CORS：</b>伺服器用 <code>Access-Control-Allow-Origin</code> 指名可以讀的來源；比較特別的請求（例如送 JSON）先預檢。
              </>,
              <>
                <b>帶 cookie：</b>前端 <code>credentials: 'include'</code>，伺服器 <code>Allow-Credentials: true</code>，來源不能是 <code>*</code>。
              </>,
            ]}
          />,
        ),
        nodes: { shop: {}, api: {}, sop: { tone: 'safe' } },
        links: [{ from: 'victim', to: 'api' }],
        cursor: null,
      }),
    },
  ],
}
