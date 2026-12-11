import type { ReactNode } from 'react'
import { IconDoc, IconServer } from '../../components/icons'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Note } from '../../real/Browser'
import { DevToolsWindow, DtHeaders } from '../../real/net'
import type { HeaderRow, HeaderSec } from '../../real/net'
import { Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { CursorSpec, SceneNode } from '../../scene/Scene'
import { NetPanel } from '../rendering/rdt'
import type { WfRow } from '../rendering/rdt'
import { ShopPage } from '../rendering/shop'
import { NET_TABS, Wire, YourBrowser } from './kit'
import type { WireLine } from './kit'

/* ═══════════════════════════════════════════════════════════════
   HTTP 快取
   同一個檔案，第二次為什麼快那麼多？瀏覽器手上有一份、
   伺服器說它能放多久、過期之後怎麼確認有沒有變。
   中間是喵喵商店的伺服器，和你瀏覽器自己的快取（一個小抽屜櫃）。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.19, 0.39]
/** Network 六欄的寬度：Size 要放得下「(disk cache)」 */
const WIDTHS = [26, 10, 16, 20, 11, 17]

const CAST: SceneNode[] = [
  {
    id: 'shop',
    kind: 'server',
    name: 'shop.example',
    at: [0.63, 0.24],
    info: '喵喵商店的伺服器：回傳檔案時，會用 Cache-Control 標頭告訴瀏覽器「這個檔案可以放多久」。',
  },
  {
    id: 'cache',
    kind: 'cache',
    name: '瀏覽器的快取',
    at: [0.4, 0.74],
    info: '瀏覽器在你電腦硬碟上留的一份副本（disk cache）。還在保存期限內的檔案，直接從這裡拿，不必上網。',
  },
]

/* ───────── Network 的列 ───────── */

const FILES = {
  doc: { name: 'shop.example', type: 'document', size: '1.2 kB', ms: 41, at: 0 },
  css: { name: 'style.css', type: 'stylesheet', size: '3.4 kB', ms: 18, at: 46 },
  js: { name: 'app.js', type: 'script', size: '86 kB', ms: 26, at: 47 },
  jpg: { name: 'cat.jpg', type: 'jpeg', size: '142 kB', ms: 44, at: 49 },
} as const
type FileKey = keyof typeof FILES
/** net：從伺服器下載；disk：從快取拿；304：問過伺服器，沒變；wait：還在等 */
type Src = 'net' | 'disk' | '304' | 'wait'

function row(k: FileKey, src: Src, extra: Partial<WfRow> = {}): WfRow {
  const f = FILES[k]
  const ms = src === 'disk' ? 2 : src === '304' ? 16 : f.ms
  return {
    name: f.name,
    type: f.type,
    status: src === 'wait' ? '(pending)' : src === '304' ? '304' : '200',
    size: src === 'wait' ? '—' : src === 'disk' ? '(disk cache)' : src === '304' ? '180 B' : f.size,
    time: src === 'wait' ? 'Pending' : `${ms} ms`,
    start: f.at,
    end: f.at + Math.max(ms, 4),
    pending: src === 'wait',
    ...extra,
  }
}

const hd = (status: HeaderRow, ...secs: HeaderSec[]): HeaderSec[] => [{ title: 'General', rows: [status] }, ...secs]

/* ───────── 共用的版面 ───────── */

interface View {
  loading?: boolean
  page?: ReactNode
  note?: ReactNode
  rows: WfRow[]
  detail?: HeaderSec[]
  detailLabel?: string
  foot?: ReactNode
  toolbar?: ReactNode
  wire?: WireLine[]
  wireEmpty?: string
  /** 右下改放別的面板（預設是「線路上傳了什麼」） */
  aux?: ReactNode
  /** DevTools 和右下面板的高度比例 */
  grow?: [number, number]
}

function view(v: View): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  const [g1, g2] = v.grow ?? [2.8, 1]
  return {
    cols: COLS,
    left: (
      <Stack
        items={[
          {
            id: 'browser',
            node: (
              <YourBrowser tab="喵喵商店" loading={v.loading} note={v.note}>
                {v.page ?? <ShopPage stage="done" measure={false} />}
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
            grow: g1,
            node: (
              <DevToolsWindow title="DevTools - shop.example/" tab="Network" tabs={NET_TABS}>
                <NetPanel
                  rows={v.rows}
                  widths={WIDTHS}
                  toolbar={v.toolbar}
                  detail={v.detail && <DtHeaders sections={v.detail} />}
                  detailTab="Headers"
                  detailLabel={v.detailLabel ?? 'cat.jpg'}
                  foot={v.foot}
                  empty="重新整理之後，這一頁發出的請求會列在這裡。"
                />
              </DevToolsWindow>
            ),
          },
          { id: 'aux', grow: g2, node: v.aux ?? <Wire lines={v.wire ?? []} empty={v.wireEmpty} /> },
        ]}
      />
    ),
  }
}

const foot = (transferred: string, resources = true) => (
  <>
    <span>
      <b>4</b> requests
    </span>
    <span>
      <b>{transferred}</b> transferred
    </span>
    {resources && (
      <span>
        <b>233 kB</b> resources
      </span>
    )}
  </>
)

/** 按重新整理：游標移過去 → 按下 → 藏起來 */
function reloadCursor(at: (s: number) => boolean, press: number): CursorSpec {
  return at(press + 0.7) ? { to: 'you:reload', hide: true } : { to: 'you:reload', press: at(press) }
}

/** 頁面右上角的便條：時間過了多久 */
const WHEN = { right: 10, top: 8 }
/** 商品照片下方的便條 */
const LOW = { left: 14, top: 226 }

const RULES: { k: string; say: string; use: string }[] = [
  { k: 'max-age=3600', say: '一小時內直接用，不發請求', use: '圖片、CSS、JS' },
  { k: 'no-cache', say: '可以存，但每次用之前都要先問伺服器', use: 'HTML' },
  { k: 'no-store', say: '完全不存，每次都重新下載', use: '帳戶明細這類含個資的內容' },
  { k: 'private', say: '只有使用者自己的瀏覽器能存，CDN 不行', use: '登入後才看得到的內容' },
]

export const httpCache: SimLessonData = {
  id: 'http-cache',
  title: 'HTTP 快取',
  cast: CAST,
  next: { label: '下一章：Prompt、Skill、Tool 差在哪', to: '/learn/ai-prompt-skill' },
  beats: [
    /* ───────── 1. 第一次造訪 ───────── */
    {
      id: 'first',
      label: '第一次造訪',
      title: '第一次造訪：全部下載，順便記下「可以放多久」',
      text: (
        <>
          第一次打開喵喵商店，四個檔案全部從伺服器下載。回應裡有一個標頭 <code>Cache-Control: max-age=3600</code>，意思是「這個檔案<strong>一小時內可以直接重複使用</strong>」。瀏覽器把檔案連同這張保存期限，一起存進自己的快取。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const go = t.at(0.6)
        const doc = t.at(2.3)
        const asked = t.at(2.5)
        const css = t.at(4.1)
        const js = t.at(4.5)
        const jpg = t.at(5.0)
        const pick = t.at(5.3)
        const stored = t.at(6.1)
        return {
          ...view({
            loading: go && !jpg,
            page: <ShopPage stage={jpg ? 'done' : 'blank'} measure={false} />,
            rows: go
              ? [
                  row('doc', doc ? 'net' : 'wait', { sel: !pick }),
                  ...(asked ? [row('css', css ? 'net' : 'wait'), row('js', js ? 'net' : 'wait'), row('jpg', jpg ? 'net' : 'wait', { sel: pick })] : []),
                ]
              : [],
            detail: pick
              ? hd(
                  { k: 'Status Code', v: '200 OK' },
                  {
                    title: 'Response Headers',
                    rows: [
                      { k: 'cache-control', v: 'max-age=3600', tone: 'warn', note: '可以重複用 1 小時' },
                      { k: 'etag', v: '"a1b2"', note: '這份內容的指紋' },
                    ],
                  },
                )
              : undefined,
            wire: [
              ...(go ? [{ dir: 'out' as const, head: 'GET ×4', text: 'HTML、style.css、app.js、cat.jpg' }] : []),
              ...(jpg ? [{ dir: 'in' as const, head: '200 OK ×4', text: '全部從伺服器下載，共 233 kB' }] : []),
            ],
            wireEmpty: '（第一次來，快取是空的）',
          }),
          nodes: {
            shop: { busy: (t.at(1.3) && !t.at(1.6)) || (t.at(3.1) && !jpg) },
            cache: { busy: stored && !t.at(7.4), badge: stored ? { text: '存了 3 個檔案', tone: 'yellow' } : { text: '空的', tone: 'lav' } },
          },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'get', from: 'browser', to: 'shop', token: 'request', label: 'GET /', start: 0.6, end: 1.3 },
            { id: 'html', from: 'shop', to: 'browser', token: 'response', label: '200 OK · HTML', start: 1.6, end: 2.3 },
            { id: 'subs', from: 'browser', to: 'shop', token: 'request', label: 'GET ×3', start: 2.5, end: 3.1 },
            { id: 'r1', from: 'shop', to: 'browser', token: 'response', start: 3.4, end: 4.1 },
            { id: 'r2', from: 'shop', to: 'browser', token: 'response', start: 3.8, end: 4.5 },
            { id: 'r3', from: 'shop', to: 'browser', token: 'response', label: 'cat.jpg ＋ Cache-Control', start: 4.3, end: 5.0 },
            { id: 'store', from: 'browser', to: 'cache', token: 'frame', label: '存一份，註明保存期限', start: 5.3, end: 6.1 },
          ],
          cursor: go ? { to: 'you:url', hide: true } : { to: 'you:url', dx: 0.3 },
        }
      },
    },

    /* ───────── 2. 還新鮮 ───────── */
    {
      id: 'fresh',
      label: '還沒過期',
      title: '十分鐘後再來：連問都不用問',
      text: (
        <>
          十分鐘後再打開一次。CSS、JS、圖片都還在保存期限內，瀏覽器<strong>連問都不問</strong>，直接從硬碟拿出來用：Network 的 Size 欄寫著 <code>(disk cache)</code>，時間只有幾毫秒。這三個請求，伺服器完全不知道。
        </>
      ),
      duration: 7.2,
      scene: (t) => {
        const go = t.at(0.6)
        const doc = t.at(2.1)
        const check = t.at(2.3)
        const hit = t.at(4.1)
        const pick = t.at(4.5)
        return {
          ...view({
            loading: go && !hit,
            note: !go && (
              <Note tone="info" style={WHEN}>
                10 分鐘後，再打開一次
              </Note>
            ),
            rows: go ? [row('doc', doc ? 'net' : 'wait', { sel: !pick }), ...(hit ? [row('css', 'disk', { fresh: true }), row('js', 'disk', { fresh: true }), row('jpg', 'disk', { fresh: true, sel: pick })] : [])] : [],
            detail: pick
              ? hd(
                  { k: 'Status Code', v: '200 OK (from disk cache)', tone: 'safe' },
                  { title: 'Response Headers', rows: [{ k: 'cache-control', v: 'max-age=3600', note: '才過 10 分鐘，還沒過期' }] },
                )
              : undefined,
            foot: hit && !pick ? foot('1.2 kB') : undefined,
            wire: [
              ...(go ? [{ dir: 'out' as const, head: 'GET /', text: '只有 HTML 這一個請求' }] : []),
              ...(doc ? [{ dir: 'in' as const, head: '200 OK', text: '1.2 kB' }] : []),
              ...(hit ? [{ text: '另外三個檔案：沒有任何封包送到伺服器。' }] : []),
            ],
            wireEmpty: '（快取裡有上次存的 3 個檔案）',
          }),
          nodes: {
            shop: { busy: t.at(1.3) && !t.at(1.5), badge: pick ? { text: '那三個請求，它沒收到', tone: 'lav' } : null },
            cache: { busy: t.at(2.9) && !hit, badge: hit ? { text: '還沒過期：直接給', tone: 'green' } : null },
          },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'get', from: 'browser', to: 'shop', token: 'request', label: 'GET /', start: 0.7, end: 1.3 },
            { id: 'html', from: 'shop', to: 'browser', token: 'response', label: '200 OK · HTML', start: 1.5, end: 2.1 },
            { id: 'ask', from: 'browser', to: 'cache', token: 'request', label: '這三個檔案，快取裡有嗎？', start: 2.3, end: 2.9 },
            { id: 'hit', from: 'cache', to: 'browser', token: 'frame', label: '有，而且還沒過期', start: 3.5, end: 4.1 },
          ],
          cursor: check ? { to: 'you:reload', hide: true } : reloadCursor(t.at, 0.6),
        }
      },
    },

    /* ───────── 3. 過期：重新驗證 ───────── */
    {
      id: 'revalidate',
      label: '過期了',
      title: '過期了：帶著 ETag 去問「還能用嗎？」',
      text: (
        <>
          兩小時後，保存期限過了。但「過期」不代表檔案變了——瀏覽器帶著上次的 <strong>ETag</strong>（這份內容的指紋）去問：「我手上這一版還能用嗎？」伺服器比對後發現沒變，只回一個 <code>304 Not Modified</code>，<strong>不必重傳內容</strong>。瀏覽器繼續用快取裡那一份，期限重新起算。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const go = t.at(0.6)
        const doc = t.at(2.1)
        const stale = t.at(3.4)
        const ask = t.at(3.6)
        const arrived = t.at(4.4)
        const same = t.at(5.2)
        const got = t.at(6.0)
        const pick = t.at(6.3)
        const src: Src = got ? '304' : 'wait'
        return {
          ...view({
            loading: go && !got,
            note: !go && (
              <Note tone="info" style={WHEN}>
                2 小時後，再打開一次
              </Note>
            ),
            rows: go ? [row('doc', doc ? 'net' : 'wait', { sel: !pick }), ...(ask ? [row('css', src, { fresh: got }), row('js', src, { fresh: got }), row('jpg', src, { fresh: got, sel: pick })] : [])] : [],
            detail: pick
              ? [
                  { title: 'Request Headers', rows: [{ k: 'if-none-match', v: '"a1b2"', tone: 'warn', note: '我手上是這一版' }] },
                  {
                    title: 'Response Headers',
                    rows: [
                      { k: 'status', v: '304 Not Modified', tone: 'safe' },
                      { k: 'etag', v: '"a1b2"', note: '一樣：沒變' },
                    ],
                  },
                ]
              : undefined,
            wire: [
              ...(ask ? [{ dir: 'out' as const, head: 'GET /cat.jpg', text: 'If-None-Match: "a1b2"（這一版還能用嗎？）' }] : []),
              ...(got ? [{ dir: 'in' as const, head: '304 Not Modified', text: '沒變，不用重傳（只有標頭，約 180 B）' }] : []),
            ],
            wireEmpty: '（快取裡的 3 個檔案已經放了 2 小時）',
          }),
          nodes: {
            shop: { busy: (t.at(1.3) && !t.at(1.5)) || (arrived && !same), badge: same ? { text: 'ETag 一樣：檔案沒變', tone: 'green' } : null },
            cache: { busy: t.at(2.8) && !stale, badge: got ? { text: '沿用，期限重新起算', tone: 'green' } : stale ? { text: '有，但過期了', tone: 'yellow' } : null },
          },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'get', from: 'browser', to: 'shop', token: 'request', label: 'GET /', start: 0.7, end: 1.3 },
            { id: 'html', from: 'shop', to: 'browser', token: 'response', label: '200 OK · HTML', start: 1.5, end: 2.1 },
            { id: 'ask', from: 'browser', to: 'cache', token: 'request', label: '快取裡有嗎？', start: 2.3, end: 2.8 },
            { id: 'stale', from: 'cache', to: 'browser', token: 'empty', label: '有，但過期了', start: 2.9, end: 3.4 },
            { id: 'cond', from: 'browser', to: 'shop', token: 'request', label: 'If-None-Match: "a1b2"', start: 3.6, end: 4.4 },
            { id: '304', from: 'shop', to: 'browser', token: 'empty', label: '304（沒有內容）', start: 5.2, end: 6.0 },
          ],
          cursor: t.at(2.3) ? { to: 'you:reload', hide: true } : reloadCursor(t.at, 0.6),
        }
      },
    },

    /* ───────── 4. 檔案改了 ───────── */
    {
      id: 'changed',
      label: '檔案改了',
      title: '檔案真的改了：ETag 對不上，才重新下載',
      text: (
        <>
          如果店家換了一張新照片，檔案的 ETag 就會不一樣。伺服器發現對不上，回 <code>200</code> 和完整的新檔案；瀏覽器用它換掉快取裡的舊版本。這套「先問有沒有變」的做法，叫做<strong>重新驗證</strong>（revalidation）。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const go = t.at(1.0)
        const doc = t.at(2.5)
        const ask = t.at(2.8)
        const arrived = t.at(3.6)
        const reply = t.at(4.3)
        const got = t.at(5.2)
        const pick = t.at(5.5)
        const quiet: Src = got ? '304' : 'wait'
        return {
          ...view({
            loading: go && !got,
            page: (
              <div className={`nw-photo${got ? ' is-new' : ''}`}>
                <ShopPage stage="done" measure={false} />
              </div>
            ),
            note: got && t.at(6.2) && (
              <Note tone="safe" arrow="up" style={{ left: 22, top: 150 }}>
                新照片：快取裡的舊版被換掉了
              </Note>
            ),
            rows: go ? [row('doc', doc ? 'net' : 'wait', { sel: !pick }), ...(ask ? [row('css', quiet), row('js', quiet), row('jpg', got ? 'net' : 'wait', got ? { size: '151 kB', time: '52 ms', fresh: true, sel: pick } : {})] : [])] : [],
            detail: pick
              ? [
                  { title: 'Request Headers', rows: [{ k: 'if-none-match', v: '"a1b2"', note: '瀏覽器手上的舊版' }] },
                  {
                    title: 'Response Headers',
                    rows: [
                      { k: 'status', v: '200 OK' },
                      { k: 'etag', v: '"c3d4"', tone: 'warn', fresh: true, note: '新的指紋' },
                    ],
                  },
                ]
              : undefined,
            wire: [
              ...(ask ? [{ dir: 'out' as const, head: 'GET /cat.jpg', text: 'If-None-Match: "a1b2"' }] : []),
              ...(got ? [{ dir: 'in' as const, head: '200 OK', text: 'ETag 對不上：附上完整的新檔案（151 kB）' }] : []),
            ],
            wireEmpty: '（快取裡的 cat.jpg 是舊版 "a1b2"）',
          }),
          nodes: {
            shop: { busy: (t.at(1.7) && !t.at(1.9)) || (arrived && !reply), badge: reply ? { text: 'ETag 對不上：給新的', tone: 'yellow' } : { text: '店家換了新照片 "c3d4"', tone: 'yellow' } },
            cache: { busy: t.at(6.1) && !t.at(7.2), badge: t.at(6.1) ? { text: '換成新版 "c3d4"', tone: 'green' } : { text: '舊版 "a1b2"（過期）', tone: 'lav' } },
          },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'get', from: 'browser', to: 'shop', token: 'request', label: 'GET /', start: 1.1, end: 1.7 },
            { id: 'html', from: 'shop', to: 'browser', token: 'response', label: '200 OK · HTML', start: 1.9, end: 2.5 },
            { id: 'cond', from: 'browser', to: 'shop', token: 'request', label: 'If-None-Match: "a1b2"', start: 2.8, end: 3.6 },
            { id: 'new', from: 'shop', to: 'browser', token: 'response', label: '200 OK ＋ 新的 cat.jpg', start: 4.3, end: 5.2 },
            { id: 'store', from: 'browser', to: 'cache', token: 'frame', label: '換掉舊的那一份', start: 5.4, end: 6.1 },
          ],
          cursor: t.at(2.6) ? { to: 'you:reload', hide: true } : t.at(0.3) ? reloadCursor(t.at, 1.0) : { to: 'you:view', hide: true },
        }
      },
    },

    /* ───────── 5. no-cache / no-store ───────── */
    {
      id: 'directives',
      label: 'no-cache',
      title: 'no-cache 不是「不要快取」',
      text: (
        <>
          不是所有東西都適合放一小時。HTML 通常用 <code>no-cache</code>——名字容易誤會，它的意思是「可以存，但<strong>每次用之前都要先問</strong>」，沒變就回 304。真的完全不能留在硬碟上的內容（例如帳戶明細），才用 <code>no-store</code>。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const go = t.at(0.6)
        const got = t.at(2.5)
        const rest = t.at(3.3)
        const n = [3.7, 4.4, 5.1, 5.8].filter((s) => t.at(s)).length
        return {
          ...view({
            loading: go && !rest,
            rows: go
              ? [row('doc', got ? '304' : 'wait', { size: got ? '187 B' : '—', fresh: got, sel: true }), ...(rest ? [row('css', 'disk'), row('js', 'disk'), row('jpg', 'disk')] : [])]
              : [],
            foot: rest ? foot('187 B') : undefined,
            grow: [1, 1.13],
            aux: (
              <Win title="Cache-Control 怎麼寫" icon={<IconDoc size={14} />} chip="伺服器回應的標頭" chipTone="yellow">
                <table className="nw-rules">
                  <tbody>
                    {RULES.slice(0, n).map((r) => (
                      <tr key={r.k} className={r.k === 'no-cache' && n < 3 ? 'hot' : ''}>
                        <td>{r.k}</td>
                        <td>
                          {r.say}
                          <em>適合：{r.use}</em>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {n === 0 && <div className="dt-empty">HTML 的回應標頭是 Cache-Control: no-cache——看它這次怎麼被處理。</div>}
              </Win>
            ),
          }),
          nodes: {
            shop: { busy: t.at(1.4) && !t.at(1.8), badge: got ? { text: 'HTML 沒變：304', tone: 'green' } : null },
            cache: { busy: t.at(2.7) && !rest },
          },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'cond', from: 'browser', to: 'shop', token: 'request', label: 'GET / · If-None-Match', start: 0.7, end: 1.4 },
            { id: '304', from: 'shop', to: 'browser', token: 'empty', label: '304（沒有內容）', start: 1.8, end: 2.5 },
            { id: 'rest', from: 'cache', to: 'browser', token: 'frame', label: '其他三個：直接用快取', start: 2.7, end: 3.3 },
          ],
          cursor: t.at(2.2) ? { to: 'you:reload', hide: true } : reloadCursor(t.at, 0.6),
        }
      },
    },

    /* ───────── 6. 改版的難題 ───────── */
    {
      id: 'bust',
      label: '改版的難題',
      title: '期限設很長，改版時怎麼辦？',
      text: (
        <>
          保存期限設得越長，回訪越快。可是你改了 CSS，舊訪客的瀏覽器還在用快取裡的舊版，而且<strong>根本不會來問</strong>。解法是把內容的雜湊放進檔名：內容一變，檔名就變，等於一個全新的網址；HTML 用 <code>no-cache</code>，永遠指向最新的檔名。Vite、webpack 打包時做的就是這件事。
        </>
      ),
      duration: 9.6,
      scene: (t) => {
        const go1 = t.at(0.6)
        const doc1 = t.at(2.1)
        const old = t.at(2.9)
        const fix = t.at(4.4)
        const go2 = t.at(5.2)
        const doc2 = t.at(6.7)
        const css2 = t.at(8.3)
        const rows: WfRow[] = fix
          ? go2
            ? [
                row('doc', doc2 ? 'net' : 'wait', { fresh: doc2 }),
                ...(doc2 ? [row('css', css2 ? 'net' : 'wait', { name: 'style.8b2e07.css', size: css2 ? '3.5 kB' : '—', fresh: css2, tone: css2 ? 'safe' : undefined })] : []),
                ...(css2 ? [row('js', 'disk'), row('jpg', 'disk')] : []),
              ]
            : []
          : go1
            ? [row('doc', doc1 ? '304' : 'wait', { size: doc1 ? '187 B' : '—' }), ...(old ? [row('css', 'disk', { tone: 'danger', fresh: true }), row('js', 'disk'), row('jpg', 'disk')] : [])]
            : []
        return {
          ...view({
            loading: (go1 && !old) || (go2 && !css2),
            page: <ShopPage stage="done" measure={false} btn={css2 ? { background: '#5f9340' } : undefined} />,
            note: css2 ? (
              t.at(8.6) && (
                <Note tone="safe" arrow="up" style={{ left: 198, top: 150 }}>
                  檔名變了＝新的網址：馬上拿到新版
                </Note>
              )
            ) : (
              old &&
              !go2 && (
                <Note tone="danger" arrow="up" style={{ left: 198, top: 150 }}>
                  伺服器上已經是綠色，這裡還是舊的
                </Note>
              )
            ),
            rows,
            grow: [1, 1.05],
            aux: (
              <Win title="伺服器上的檔案" icon={<IconServer size={14} />} chip="shop.example" port="files" portAt={0.3}>
                <table className="nw-rules" key={fix ? 'b' : 'a'}>
                  <tbody>
                    {fix ? (
                      <>
                        <tr className="hot">
                          <td>index.html</td>
                          <td>
                            {'<link href="/style.8b2e07.css">'}
                            <em>Cache-Control: no-cache</em>
                          </td>
                        </tr>
                        <tr className="hot">
                          <td>style.8b2e07.css</td>
                          <td>
                            新版：按鈕改成綠色
                            <em>max-age=31536000, immutable</em>
                          </td>
                        </tr>
                        <tr>
                          <td>style.3f9a1c.css</td>
                          <td>
                            舊版：已經沒有頁面在用
                            <em>留著也沒關係</em>
                          </td>
                        </tr>
                      </>
                    ) : (
                      <>
                        <tr>
                          <td>index.html</td>
                          <td>
                            {'<link href="/style.css">'}
                            <em>Cache-Control: no-cache</em>
                          </td>
                        </tr>
                        <tr className="hot">
                          <td>style.css</td>
                          <td>
                            剛改版：按鈕改成綠色
                            <em>max-age=31536000（一年）</em>
                          </td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </Win>
            ),
          }),
          nodes: {
            shop: { busy: (t.at(1.3) && !t.at(1.5)) || (t.at(5.9) && !t.at(6.1)) || (t.at(7.5) && !t.at(7.7)) },
            cache: {
              busy: t.at(2.3) && !old,
              badge: css2 ? { text: '沒有這個檔名：去下載', tone: 'yellow' } : old && !fix ? { text: '舊的 style.css 還有一年', tone: 'pink' } : null,
            },
          },
          links: [
            { from: 'browser', to: 'shop' },
            { from: 'shop', to: 'files', kind: 'zoom' },
          ],
          flows: [
            { id: 'c1', from: 'browser', to: 'shop', token: 'request', label: 'GET / · If-None-Match', start: 0.7, end: 1.3 },
            { id: 'n1', from: 'shop', to: 'browser', token: 'empty', label: '304', start: 1.5, end: 2.1 },
            { id: 'old', from: 'cache', to: 'browser', token: 'frame', label: '舊的 style.css（還沒過期）', start: 2.3, end: 2.9 },
            { id: 'c2', from: 'browser', to: 'shop', token: 'request', label: 'GET / · If-None-Match', start: 5.3, end: 5.9 },
            { id: 'n2', from: 'shop', to: 'browser', token: 'response', label: '200 OK · 新的 HTML', start: 6.1, end: 6.7 },
            { id: 'c3', from: 'browser', to: 'shop', token: 'request', label: 'GET /style.8b2e07.css', start: 6.9, end: 7.5 },
            { id: 'n3', from: 'shop', to: 'browser', token: 'response', label: '200 OK · 新的 CSS', start: 7.7, end: 8.3 },
          ],
          cursor: t.at(6.0) ? { to: 'you:reload', hide: true } : t.at(4.6) ? { to: 'you:reload', press: go2 } : t.at(1.4) ? { to: 'you:reload', hide: true } : { to: 'you:reload', press: go1 },
        }
      },
    },

    /* ───────── 7. 三種重新整理 ───────── */
    {
      id: 'reload',
      label: '重新整理',
      title: '「我明明改了，畫面怎麼沒變？」',
      text: (
        <>
          開發時遇到這種事，多半就是快取。一般的重新整理只會重新驗證 HTML；<strong>強制重新整理（Ctrl+Shift+R）</strong>會跳過快取，全部重新下載。DevTools 的 Network 分頁還有一個 <code>Disable cache</code>：DevTools 開著的時候，每個請求都不用快取。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const soft = t.at(0.9)
        const softDone = t.at(2.4)
        const hardKeys = t.at(3.4)
        const hard = t.at(3.9)
        const hardDone = t.at(5.8)
        const box = t.at(7.0)
        const rows: WfRow[] = hard
          ? [row('doc', hardDone ? 'net' : 'wait', { fresh: hardDone }), row('css', hardDone ? 'net' : 'wait', { fresh: hardDone }), row('js', hardDone ? 'net' : 'wait', { fresh: hardDone }), row('jpg', hardDone ? 'net' : 'wait', { fresh: hardDone })]
          : soft
            ? [row('doc', softDone ? '304' : 'wait', { size: softDone ? '187 B' : '—' }), ...(softDone ? [row('css', 'disk'), row('js', 'disk'), row('jpg', 'disk')] : [])]
            : []
        return {
          ...view({
            loading: (soft && !softDone) || (hard && !hardDone),
            note: box ? (
              <Note tone="info" style={LOW}>
                開著 DevTools 時，每個請求都跳過快取
              </Note>
            ) : hardKeys ? (
              <Note tone="safe" arrow="up" style={{ left: 40, top: 6 }}>
                <span className="nw-keys">
                  <kbd>Ctrl</kbd>
                  <kbd>Shift</kbd>
                  <kbd>R</kbd>
                </span>
                強制重新整理：跳過快取
              </Note>
            ) : (
              <Note arrow="up" style={{ left: 40, top: 6 }}>
                <span className="nw-keys">
                  <kbd>F5</kbd>
                </span>
                一般重新整理：只重新驗證 HTML
              </Note>
            ),
            toolbar: (
              <div className="nw-toolbar">
                <span className="nw-check">
                  <i />
                  Preserve log
                </span>
                <span className={`nw-check${box ? ' on' : ''}`} data-cur="dt:nocache">
                  <i>{box ? '✓' : ''}</i>
                  Disable cache
                </span>
              </div>
            ),
            rows,
            foot: hardDone ? foot('233 kB', false) : softDone && !hard ? foot('187 B') : undefined,
            wire: hard
              ? [
                  { dir: 'out' as const, head: 'GET ×4', text: 'cache-control: no-cache（不要給我快取的）' },
                  ...(hardDone ? [{ dir: 'in' as const, head: '200 OK ×4', text: '全部重新下載，233 kB' }] : []),
                ]
              : [
                  ...(soft ? [{ dir: 'out' as const, head: 'GET /', text: 'If-None-Match（只問 HTML）' }] : []),
                  ...(softDone ? [{ dir: 'in' as const, head: '304', text: '沒變' }, { text: '其他三個檔案：直接用快取。' }] : []),
                ],
            wireEmpty: '（按下重新整理…）',
          }),
          nodes: { shop: { busy: (t.at(1.6) && !t.at(1.8)) || (t.at(4.7) && !t.at(5.0)) }, cache: { badge: hard ? { text: '這次不用快取', tone: 'lav' } : null } },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 's1', from: 'browser', to: 'shop', token: 'request', label: 'GET / · If-None-Match', start: 1.0, end: 1.6 },
            { id: 's2', from: 'shop', to: 'browser', token: 'empty', label: '304', start: 1.8, end: 2.4 },
            { id: 'h1', from: 'browser', to: 'shop', token: 'request', label: 'GET ×4 · no-cache', start: 4.0, end: 4.7 },
            { id: 'h2', from: 'shop', to: 'browser', token: 'response', label: '200 OK ×4（233 kB）', start: 5.0, end: 5.8 },
          ],
          cursor: t.at(7.6)
            ? { to: 'dt:nocache', hide: true, dx: 0.1 }
            : t.at(6.3)
              ? { to: 'dt:nocache', press: box, dx: 0.1 }
              : t.at(4.6)
                ? { to: 'you:reload', hide: true }
                : t.at(3.0)
                  ? { to: 'you:reload', press: hard }
                  : t.at(1.6)
                    ? { to: 'you:reload', hide: true }
                    : { to: 'you:reload', press: soft },
        }
      },
    },

    /* ───────── 8. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：拿一個檔案之前，瀏覽器問自己三件事',
      text: (
        <>
          有沒有存過？還在期限內嗎？過期的話，內容變了嗎？三個問題答完，才決定要不要真的下載。快取設得好，回訪的使用者幾乎不必等。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        ...view({ rows: [] }),
        right: (
          <Column
            items={[
              {
                id: 'recap',
                node: (
                  <Recap
                    title="瀏覽器問自己的三件事"
                    footLabel="常用的配方"
                    foot={
                      <>
                        HTML 用 <code>no-cache</code>；檔名帶雜湊的 JS、CSS、圖片用 <code>max-age=31536000, immutable</code>；含個資的回應用 <code>no-store</code>。
                      </>
                    }
                    points={[
                      <>
                        <b>快取裡有嗎？</b>沒有就向伺服器下載，照 <code>Cache-Control</code> 存起來。
                      </>,
                      <>
                        <b>還在保存期限內嗎？</b>是的話直接用，連請求都不發（<code>disk cache</code>）。
                      </>,
                      <>
                        <b>過期了：內容變了嗎？</b>帶 ETag 去問——沒變回 <code>304</code> 沿用，變了回 <code>200</code> 換新。
                      </>,
                    ]}
                  />
                ),
              },
            ]}
          />
        ),
        nodes: { shop: {}, cache: { badge: { text: '3 個檔案', tone: 'yellow' } } },
        links: [{ from: 'browser', to: 'shop' }],
        cursor: null,
      }),
    },
  ],
}
