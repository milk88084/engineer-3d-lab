import type { ReactNode } from 'react'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Note } from '../../real/Browser'
import type { UrlPart } from '../../real/Browser'
import { DevToolsWindow, DtHeaders, DtTiming } from '../../real/net'
import type { HeaderSec, TimingRow } from '../../real/net'
import { Column, Stack } from '../../scene/Scene'
import type { SceneNode } from '../../scene/Scene'
import { NetPanel } from '../rendering/rdt'
import type { NetDetailTab, WfRow } from '../rendering/rdt'
import { NewTab, ShopPage } from '../rendering/shop'
import { Blank, Card, Check, NET_TABS, Row, SHOP_URL, Wire, YourBrowser } from './kit'
import type { WireLine } from './kit'

/* ═══════════════════════════════════════════════════════════════
   從網址到畫面
   按下 Enter 之後、畫面出現之前，瀏覽器在網路上做了哪些事：
   DNS → TCP → TLS → HTTP → 再去要 CSS / JS / 圖片 → 畫出來。
   右邊的 DevTools 一直停在 Network › Timing，每一幕填上一段。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.19, 0.39]

const CAST: SceneNode[] = [
  {
    id: 'dns',
    kind: 'dns',
    name: 'DNS 伺服器',
    at: [0.6, 0.2],
    info: 'DNS 伺服器：網路的通訊錄。你給它網域名稱，它回答對應的 IP 位址。',
  },
  {
    id: 'shop',
    kind: 'server',
    name: '203.0.113.10',
    at: [0.6, 0.72],
    info: '喵喵商店的伺服器。網路上的機器靠 IP 位址找到彼此，203.0.113.10 就是它的位址。',
  },
]

/* ───────── 這一個請求（shop.example 的 HTML）花的時間 ───────── */

const STEPS: Omit<TimingRow, 'state'>[] = [
  { label: 'DNS Lookup', ms: 23, kind: 'dns' },
  { label: 'Initial connection（TCP）', ms: 31, kind: 'conn' },
  { label: 'SSL（TLS）', ms: 34, kind: 'ssl' },
  { label: 'Request sent', ms: 0.2, kind: 'send' },
  { label: 'Waiting for server response', ms: 38, kind: 'wait' },
  { label: 'Content Download', ms: 4, kind: 'down' },
]
const TOTAL_MS = 130

/** done：前幾段已經完成；now：正在進行第幾段（從 0 算，-1 = 沒有） */
function docTiming(done: number, now = -1): TimingRow[] {
  return STEPS.map((s, i) => ({ ...s, state: i < done ? 'done' : i === now ? 'now' : 'todo' }))
}
const spent = (done: number) => STEPS.slice(0, done).reduce((s, r) => s + r.ms, 0)

/** Network 裡 HTML 那一列；done = 已經完成幾段 */
function docRow(done: number, sel = true): WfRow {
  const fin = done >= STEPS.length
  return {
    name: 'shop.example',
    status: fin ? '200' : '(pending)',
    type: 'document',
    size: fin ? '1.2 kB' : '—',
    time: fin ? `${TOTAL_MS} ms` : 'Pending',
    start: 0,
    end: fin ? TOTAL_MS : Math.max(8, spent(done) + 8),
    pending: !fin,
    sel,
  }
}

const sub = (name: string, type: string, size: string, ms: number, start: number, st: 'wait' | 'done', extra: Partial<WfRow> = {}): WfRow => ({
  name,
  status: st === 'done' ? '200' : '(pending)',
  type,
  size: st === 'done' ? size : '—',
  time: st === 'done' ? `${ms} ms` : 'Pending',
  start,
  end: start + ms,
  pending: st !== 'done',
  fresh: true,
  ...extra,
})

/* ───────── 共用的版面 ───────── */

interface View {
  tab: string
  blankTab?: boolean
  url?: UrlPart[]
  focus?: boolean
  loading?: boolean
  lock?: 'on' | 'off' | 'fresh'
  page: ReactNode
  note?: ReactNode
  rows: WfRow[]
  detail?: ReactNode
  detailTab?: NetDetailTab
  detailLabel?: string
  foot?: ReactNode
  wire: WireLine[]
  wireEmpty?: string
  /** 「線路上」小視窗的相對高度（預設放得下三行） */
  wireGrow?: number
}

function view(v: View): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: (
      <Stack
        items={[
          {
            id: 'browser',
            node: (
              <YourBrowser tab={v.tab} site={v.blankTab ? 'blank' : 'shop'} url={v.url} urlFocus={v.focus} loading={v.loading} lock={v.lock ?? 'on'} note={v.note}>
                {v.page}
              </YourBrowser>
            ),
          },
        ]}
      />
    ),
    right: (
      <Column
        items={[
          {
            id: 'dt',
            grow: 2.8,
            node: (
              <DevToolsWindow title="DevTools - shop.example/" tab="Network" tabs={NET_TABS}>
                <NetPanel rows={v.rows} detail={v.detail} detailTab={v.detailTab ?? 'Timing'} detailLabel={v.detailLabel} foot={v.foot} empty="按下 Enter 之後，這一頁發出的每個請求都會列在這裡。" />
              </DevToolsWindow>
            ),
          },
          { id: 'wire', grow: v.wireGrow ?? 1, node: <Wire lines={v.wire} empty={v.wireEmpty} /> },
        ]}
      />
    ),
  }
}

const HEADERS = (got: boolean): HeaderSec[] => [
  {
    title: 'General',
    rows: [
      { k: 'Request URL', v: 'https://shop.example/' },
      { k: 'Request Method', v: 'GET' },
      { k: 'Status Code', v: got ? '200 OK' : '（等待回應中）', tone: got ? 'safe' : 'dim', fresh: got },
    ],
  },
  {
    title: 'Request Headers',
    rows: [
      { k: 'accept', v: 'text/html,application/xhtml+xml' },
      { k: 'user-agent', v: 'Mozilla/5.0 (Windows NT 10.0…) Chrome/143' },
    ],
  },
  ...(got
    ? [
        {
          title: 'Response Headers',
          rows: [
            { k: 'content-type', v: 'text/html; charset=utf-8', fresh: true },
            { k: 'content-length', v: '1204', fresh: true },
          ],
        },
      ]
    : []),
]

/** 頁面中間偏下的便條 */
const MID = { left: 96, top: 150 }

export const urlToPage: SimLessonData = {
  id: 'url-to-page',
  title: '從網址到畫面',
  cast: CAST,
  next: { label: '下一課：HTTP 快取', to: '/learn/http-cache' },
  beats: [
    /* ───────── 1. 按下 Enter ───────── */
    {
      id: 'enter',
      label: '按下 Enter',
      title: '按下 Enter：瀏覽器先把網址拆開來看',
      text: (
        <>
          你輸入 <code>shop.example</code>、按下 Enter。瀏覽器先把它補成完整的網址，拆成幾個部分。可是網路上的機器只認得 <strong>IP 位址</strong>——「shop.example」這個名字對應到哪一台機器，瀏覽器還不知道。
        </>
      ),
      duration: 6.6,
      scene: (t) => {
        const focus = t.at(0.55)
        const typed = t.typed('shop.example', 0.75, 12)
        const enter = t.at(2.0)
        const n = [2.6, 3.2, 3.8, 4.4].filter((s) => t.at(s)).length
        const where = t.at(5.2)
        return {
          ...view({
            tab: enter ? 'shop.example' : '新分頁',
            blankTab: !enter,
            url: enter ? SHOP_URL : focus ? [[typed, 'host']] : [['輸入網址', 'dim']],
            focus: focus && !enter,
            loading: enter,
            lock: 'off',
            page: enter ? <Blank /> : <NewTab />,
            note: n > 0 && (
              <Card title="瀏覽器把它補成完整的網址" code="https://shop.example:443/">
                <Row code="https://">協定：用加密的 HTTPS 連線</Row>
                {n >= 2 && (
                  <Row code="shop.example" tone={where ? 'hot' : undefined}>
                    主機：要找的是哪一台伺服器
                  </Row>
                )}
                {n >= 3 && (
                  <Row code=":443" tone="dim">
                    連接埠：https 預設是 443，所以網址列省略不寫
                  </Row>
                )}
                {n >= 4 && <Row code="/">路徑：要那台伺服器上的哪一頁</Row>}
              </Card>
            ),
            rows: enter ? [docRow(0)] : [],
            detail: enter ? <DtTiming rows={docTiming(0)} total={TOTAL_MS} /> : undefined,
            detailLabel: 'shop.example',
            wire: where ? [{ text: '要先知道 shop.example 的 IP 位址，才有辦法送出第一個封包。' }] : [],
          }),
          nodes: (where ? { shop: { name: 'shop.example 在哪？' } } : {}) as BeatScene['nodes'],
          cursor: enter ? { to: 'you:url', hide: true } : t.at(0.25) ? { to: 'you:url', dx: 0.3, press: focus } : { to: 'you:view' },
        }
      },
    },

    /* ───────── 2. DNS ───────── */
    {
      id: 'dns',
      label: 'DNS',
      title: 'DNS：把名字換成 IP 位址',
      text: (
        <>
          瀏覽器先翻自己和作業系統的快取，沒有的話就去問 <strong>DNS 伺服器</strong>：「shop.example 的 IP 是多少？」DNS 就像網路的通訊錄，回答 <code>203.0.113.10</code>。這個答案會被快取一段時間，下次就不必再問。
        </>
      ),
      duration: 6.4,
      scene: (t) => {
        const ask = t.at(0.7)
        const arrived = t.at(1.7)
        const reply = t.at(2.6)
        const got = t.at(3.6)
        return {
          ...view({
            tab: 'shop.example',
            loading: true,
            lock: 'off',
            page: <Blank />,
            note: got && t.at(4.2) && (
              <Note tone="safe" style={MID}>
                查到了：之後就用這個 IP 去連線
              </Note>
            ),
            rows: [docRow(got ? 1 : 0)],
            detail: <DtTiming rows={docTiming(got ? 1 : 0, ask ? 0 : -1)} total={TOTAL_MS} />,
            detailLabel: 'shop.example',
            wire: [
              { text: '瀏覽器和作業系統的快取裡都沒有 shop.example → 去問 DNS' },
              ...(ask ? [{ dir: 'out' as const, head: 'DNS 查詢', text: 'shop.example 的 IP 位址是？' }] : []),
              ...(got
                ? [
                    {
                      dir: 'in' as const,
                      head: <mark>203.0.113.10</mark>,
                      text: '這個答案可以快取 5 分鐘',
                    },
                  ]
                : []),
            ],
          }),
          nodes: {
            dns: { busy: arrived && !reply },
            shop: got ? { badge: { text: 'shop.example 在這裡', tone: 'green' } } : { name: 'shop.example 在哪？' },
          },
          flows: [
            { id: 'q', from: 'browser', to: 'dns', token: 'request', label: 'shop.example 的 IP？', start: 0.7, end: 1.7 },
            { id: 'a', from: 'dns', to: 'browser', token: 'response', label: '203.0.113.10', start: 2.6, end: 3.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. TCP ───────── */
    {
      id: 'tcp',
      label: 'TCP 連線',
      title: 'TCP：先握手，建立一條可靠的連線',
      text: (
        <>
          知道 IP 了，還不能直接講話。瀏覽器要先和那台伺服器的 443 埠建立 <strong>TCP 連線</strong>：三個封包一來一回（三向交握），確認雙方都收得到、也送得出去。之後的資料就走這條不掉包、照順序的通道。
        </>
      ),
      duration: 6.4,
      scene: (t) => {
        const syn = t.at(0.5)
        const synAck = t.at(1.8)
        const ack = t.at(3.1)
        const open = t.at(4.0)
        return {
          ...view({
            tab: 'shop.example',
            loading: true,
            lock: 'off',
            page: <Blank />,
            note: open && t.at(4.5) && (
              <Note tone="safe" style={MID}>
                連線建立了，但內容還沒加密
              </Note>
            ),
            rows: [docRow(open ? 2 : 1)],
            detail: <DtTiming rows={docTiming(open ? 2 : 1, syn ? 1 : -1)} total={TOTAL_MS} />,
            detailLabel: 'shop.example',
            wire: [
              ...(syn ? [{ dir: 'out' as const, head: 'SYN', text: '我想和你的 443 埠建立連線' }] : []),
              ...(synAck ? [{ dir: 'in' as const, head: 'SYN-ACK', text: '收到，我這邊也準備好了' }] : []),
              ...(ack ? [{ dir: 'out' as const, head: 'ACK', text: '好，那就開始' }] : []),
            ],
            wireEmpty: '（準備連到 203.0.113.10:443）',
          }),
          nodes: { dns: {}, shop: { busy: t.at(1.4) && !synAck, badge: open ? { text: 'TCP 連線建立', tone: 'green' } : null } },
          links: open ? [{ from: 'browser', to: 'shop' }] : [],
          flows: [
            { id: 'syn', from: 'browser', to: 'shop', token: 'request', label: 'SYN', start: 0.5, end: 1.4 },
            { id: 'synack', from: 'shop', to: 'browser', token: 'response', label: 'SYN-ACK', start: 1.8, end: 2.7 },
            { id: 'ack', from: 'browser', to: 'shop', token: 'request', label: 'ACK', start: 3.1, end: 4.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. TLS ───────── */
    {
      id: 'tls',
      label: 'TLS 加密',
      title: 'TLS：確認對方身分，再把通道加密',
      text: (
        <>
          因為是 <code>https</code>，還要做一次 <strong>TLS 交握</strong>：伺服器出示憑證，瀏覽器確認它真的是 shop.example——由受信任的機構簽發、網域相符、還沒過期。接著雙方協商出一把只有彼此知道的金鑰，之後傳的內容，中途經手的人都看不懂。網址列的鎖頭就是這個意思。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const hello = t.at(0.5)
        const cert = t.at(2.8)
        const checks = [3.1, 3.6, 4.1].filter((s) => t.at(s)).length
        const secure = t.at(5.3)
        return {
          ...view({
            tab: 'shop.example',
            loading: true,
            lock: secure ? 'fresh' : 'off',
            page: <Blank />,
            note: secure ? (
              t.at(5.6) && (
                <Note tone="safe" arrow="up" style={{ left: 66, top: 6 }}>
                  鎖頭出現：這條連線加密了，對方也確實是 shop.example
                </Note>
              )
            ) : (
              cert && (
                <Card title="瀏覽器檢查伺服器出示的憑證">
                  {checks >= 1 && (
                    <Check label="發給誰">
                      <code>shop.example</code>　和網址列的網域相符
                    </Check>
                  )}
                  {checks >= 2 && (
                    <Check label="誰簽發的">
                      <code>Example Trust CA</code>　瀏覽器信任的機構
                    </Check>
                  )}
                  {checks >= 3 && (
                    <Check label="有效期限">
                      <code>到 2027-03-01</code>　還沒過期
                    </Check>
                  )}
                </Card>
              )
            ),
            rows: [docRow(secure ? 3 : 2)],
            detail: <DtTiming rows={docTiming(secure ? 3 : 2, hello ? 2 : -1)} total={TOTAL_MS} />,
            detailLabel: 'shop.example',
            wire: [
              ...(hello ? [{ dir: 'out' as const, head: 'ClientHello', text: '我支援 TLS 1.3，這是我的金鑰材料' }] : []),
              ...(cert ? [{ dir: 'in' as const, head: 'ServerHello', text: '附上我的憑證和金鑰材料' }] : []),
              ...(secure ? [{ dir: 'ok' as const, head: '加密通道建立', text: '雙方算出同一把金鑰（TLS 1.3）' }] : []),
            ],
            wireEmpty: '（TCP 連線已建立，接著要加密）',
          }),
          nodes: { dns: {}, shop: { busy: t.at(1.4) && !t.at(1.9), badge: secure ? { text: '已加密的連線', tone: 'green' } : null } },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'ch', from: 'browser', to: 'shop', token: 'request', label: 'ClientHello', start: 0.5, end: 1.4 },
            { id: 'sh', from: 'shop', to: 'browser', token: 'response', label: 'ServerHello ＋ 憑證', start: 1.9, end: 2.8 },
            { id: 'fin', from: 'browser', to: 'shop', token: 'safe', label: 'Finished（之後都加密）', start: 4.5, end: 5.3 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. HTTP ───────── */
    {
      id: 'http',
      label: 'HTTP 請求',
      title: 'HTTP：終於送出真正的請求',
      text: (
        <>
          通道準備好了，瀏覽器才送出真正的 <strong>HTTP 請求</strong>：<code>GET /</code>，加上幾行標頭，說明自己是誰、想要什麼格式。伺服器回 <code>200 OK</code>、標頭，然後是 HTML 的內容。從送出請求到收到第一個位元組的時間，就是常聽到的 <strong>TTFB</strong>。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const sent = t.at(0.5)
        const arrived = t.at(1.4)
        const reply = t.at(3.2)
        const got = t.at(4.2)
        const timing = t.at(5.6)
        return {
          ...view({
            tab: got ? '喵喵商店' : 'shop.example',
            loading: true,
            page: <Blank />,
            note: timing ? (
              t.at(6.2) && (
                <Note style={MID}>HTML 到了——但畫面還是白的</Note>
              )
            ) : (
              arrived && !reply && (
                <Note tone="plain" style={MID}>
                  等伺服器回應的這一段，就是 TTFB
                </Note>
              )
            ),
            rows: [docRow(got ? 6 : 3)],
            detail: timing ? <DtTiming rows={docTiming(6)} total={TOTAL_MS} footer="總共" /> : <DtHeaders sections={HEADERS(got)} />,
            detailTab: timing ? 'Timing' : 'Headers',
            detailLabel: 'shop.example',
            wire: [
              ...(sent ? [{ dir: 'out' as const, head: 'GET / HTTP/2', text: '加密之後才送出去' }] : []),
              ...(got ? [{ dir: 'in' as const, head: '200 OK', text: 'text/html，1.2 kB' }] : []),
            ],
            wireEmpty: '（加密通道準備好了）',
            wireGrow: 0.8,
          }),
          nodes: { dns: {}, shop: { busy: arrived && !reply } },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'get', from: 'browser', to: 'shop', token: 'request', label: 'GET /', start: 0.5, end: 1.4 },
            { id: 'res', from: 'shop', to: 'browser', token: 'response', label: '200 OK ＋ HTML', start: 3.2, end: 4.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 子資源 ───────── */
    {
      id: 'sub',
      label: '邊讀邊要',
      title: '邊讀 HTML，邊去要 CSS、JS、圖片',
      text: (
        <>
          HTML 一邊下載，瀏覽器一邊解析，讀到 <code>&lt;link&gt;</code>、<code>&lt;script&gt;</code>、<code>&lt;img&gt;</code> 就再去要那些檔案。這些請求<strong>共用剛才那條連線</strong>（HTTP/2 可以同時傳好幾個），不必再查 DNS、再握手一次——所以它們的 Timing 裡，前面三段都是空的。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const r1 = t.at(0.6)
        const r2 = t.at(0.9)
        const r3 = t.at(1.2)
        const d1 = t.at(2.2)
        const d2 = t.at(2.7)
        const d3 = t.at(3.4)
        const pick = t.at(4.2)
        return {
          ...view({
            tab: '喵喵商店',
            loading: true,
            page: <Blank />,
            note: r3 && !pick && (
              <Card title="HTML 裡提到了三個檔案">
                <Row code="<link>">style.css：頁面的樣式</Row>
                <Row code="<script>">app.js：頁面的程式</Row>
                <Row code="<img>">cat.jpg：商品照片</Row>
              </Card>
            ),
            rows: [
              docRow(6, !pick),
              ...(r1 ? [sub('style.css', 'stylesheet', '3.4 kB', 18, 136, d1 ? 'done' : 'wait', { sel: pick })] : []),
              ...(r2 ? [sub('app.js', 'script', '86 kB', 26, 137, d2 ? 'done' : 'wait')] : []),
              ...(r3 ? [sub('cat.jpg', 'jpeg', '142 kB', 44, 139, d3 ? 'done' : 'wait')] : []),
            ],
            detail: pick ? (
              <DtTiming
                rows={[
                  { ...STEPS[0], state: 'skip' },
                  { ...STEPS[1], state: 'skip' },
                  { ...STEPS[2], state: 'skip' },
                  { label: 'Waiting for server response', ms: 14, kind: 'wait', state: 'done' },
                  { label: 'Content Download', ms: 4, kind: 'down', state: 'done' },
                ]}
                skipText="沿用連線"
                footer={false}
              />
            ) : undefined,
            detailLabel: 'style.css',
            wire: [
              ...(r1 ? [{ dir: 'out' as const, head: 'GET ×3', text: 'style.css、app.js、cat.jpg（同一條連線）' }] : []),
              ...(d3 ? [{ dir: 'in' as const, head: '200 OK ×3', text: '三個檔案陸續回來' }] : []),
            ],
            wireEmpty: '（解析 HTML 中…）',
            wireGrow: 0.8,
          }),
          nodes: { dns: {}, shop: { busy: t.at(1.3) && !d3 } },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'g1', from: 'browser', to: 'shop', token: 'request', label: 'GET /style.css', start: 0.6, end: 1.3 },
            { id: 'g2', from: 'browser', to: 'shop', token: 'request', start: 0.9, end: 1.6 },
            { id: 'g3', from: 'browser', to: 'shop', token: 'request', label: 'GET /cat.jpg', start: 1.2, end: 1.9 },
            { id: 'b1', from: 'shop', to: 'browser', token: 'response', label: 'style.css', start: 1.5, end: 2.2 },
            { id: 'b2', from: 'shop', to: 'browser', token: 'response', start: 2.0, end: 2.7 },
            { id: 'b3', from: 'shop', to: 'browser', token: 'response', label: 'cat.jpg', start: 2.7, end: 3.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 畫到螢幕上 ───────── */
    {
      id: 'paint',
      label: '畫出來',
      title: '檔案到齊：把它們變成畫面',
      text: (
        <>
          檔案到齊，瀏覽器就照「渲染流程」那一課的步驟，把 HTML 和 CSS 變成畫面。HTML 解析完會觸發 <code>DOMContentLoaded</code>，圖片等資源也都載完，再觸發 <code>load</code>。從按下 Enter 到這裡，通常不到一秒。
        </>
      ),
      duration: 6,
      scene: (t) => {
        const n = [0.6, 1.1, 1.6, 2.1].filter((s) => t.at(s)).length
        const dcl = t.at(1.0)
        const loaded = t.at(2.7)
        return {
          ...view({
            tab: '喵喵商店',
            loading: !loaded,
            page: <ShopPage stage={n >= 4 ? 'done' : 'paint'} n={n} measure={false} />,
            note: loaded && t.at(3.3) && (
              <Note tone="safe" style={{ left: 16, top: 226 }}>
                畫面出現了：從按下 Enter 到這裡，大約 0.25 秒
              </Note>
            ),
            rows: [docRow(6, false), sub('style.css', 'stylesheet', '3.4 kB', 18, 136, 'done', { fresh: false }), sub('app.js', 'script', '86 kB', 26, 137, 'done', { fresh: false }), sub('cat.jpg', 'jpeg', '142 kB', 44, 139, 'done', { fresh: false })],
            foot: (
              <>
                <span>
                  <b>4</b> requests
                </span>
                <span>
                  <b>233 kB</b> transferred
                </span>
                {dcl && (
                  <span>
                    DOMContentLoaded: <b>196 ms</b>
                  </span>
                )}
                {loaded && (
                  <span>
                    Load: <b>248 ms</b>
                  </span>
                )}
              </>
            ),
            wire: [
              { text: '這條連線會留著：你再點別的頁面，不用重新查 DNS、重新握手。' },
              ...(dcl ? [{ dir: 'ok' as const, head: 'DOMContentLoaded', text: '196 ms：HTML 解析完' }] : []),
              ...(loaded ? [{ dir: 'ok' as const, head: 'load', text: '248 ms：圖片等資源也都到齊' }] : []),
            ],
          }),
          nodes: { dns: {}, shop: {} },
          links: [{ from: 'browser', to: 'shop' }],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：按下 Enter 之後的五件事',
      text: (
        <>
          DNS → TCP → TLS → HTTP → 下載其他檔案並畫出來。前三步都是「還沒開始要資料」的準備工作，所以同一個網站的第二個請求快很多。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        cols: COLS,
        left: (
          <Stack
            items={[
              {
                id: 'browser',
                node: (
                  <YourBrowser tab="喵喵商店">
                    <ShopPage stage="done" measure={false} />
                  </YourBrowser>
                ),
              },
            ]}
          />
        ),
        right: (
          <Column
            items={[
              {
                id: 'recap',
                node: (
                  <Recap
                    title="從網址到畫面"
                    footLabel="哪裡慢，就看哪一段"
                    foot={
                      <>
                        Network 的 Timing 會告訴你時間花在哪：連線慢 → 用 CDN、讓連線保持著；TTFB 長 → 查伺服器和資料庫；下載久 → 壓縮和快取（下一課）。
                      </>
                    }
                    points={[
                      <>
                        <b>DNS</b>：把網域名稱換成 IP 位址
                      </>,
                      <>
                        <b>TCP</b>：三向交握，建立可靠的連線
                      </>,
                      <>
                        <b>TLS</b>：驗證憑證、協商金鑰，之後全程加密
                      </>,
                      <>
                        <b>HTTP</b>：送出請求，等伺服器回應（TTFB）
                      </>,
                      <>
                        <b>其他檔案與渲染</b>：沿用同一條連線下載 CSS、JS、圖片，再畫成畫面
                      </>,
                    ]}
                  />
                ),
              },
            ]}
          />
        ),
        nodes: { dns: {}, shop: {} },
        links: [{ from: 'browser', to: 'shop' }],
        cursor: null,
      }),
    },
  ],
}
