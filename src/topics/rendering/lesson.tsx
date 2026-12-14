import type { ReactNode } from 'react'
import { IconDoc } from '../../components/icons'
import { Recap } from '../../lesson/Recap'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Browser, Note } from '../../real/Browser'
import type { ConsoleRow, UrlPart } from '../../real/Browser'
import { CodeLines, Sec, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import { BoxModel, ComputedList, ConsoleDrawer, ConsolePanel, DevToolsWin, ElementsPanel, LayersPanel, NetPanel, PaintProfiler, PerfPanel, RenderingDrawer } from './rdt'
import type { PaintCmd, PerfRow, PropRow, TreeLine, WfRow } from './rdt'
import { NewTab, SHOP_ORDER, ShopPage } from './shop'
import type { ShopEl } from './shop'

/* ═══════════════════════════════════════════════════════════════
   渲染流程：從按下 Enter，到第一個畫面出現在螢幕上。
   左邊是你的瀏覽器，右邊是拆出來的 DevTools 視窗，
   中間是喵喵商店的伺服器和你電腦裡的顯示卡（GPU）。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.43, 0.16, 0.41]
const SHOP_URL: UrlPart[] = [
  ['shop.example', 'host'],
  ['/', 'path'],
]

const CAST: SceneNode[] = [
  {
    id: 'shop',
    kind: 'server',
    name: 'shop.example',
    at: [0.5, 0.27],
    info: '喵喵商店的伺服器：瀏覽器要什麼檔案（HTML、CSS、圖片），它就回傳什麼。',
  },
  {
    id: 'gpu',
    kind: 'gpu',
    name: 'GPU 顯示卡',
    at: [0.5, 0.75],
    info: '你電腦裡的顯示卡：把繪圖指令變成像素，再把各個圖層疊成最後看到的畫面。',
  },
]

/* ───────── 這一頁的原始碼 ───────── */

const HTML_SRC = [
  '<html>',
  '<head>',
  '  <title>喵喵商店</title>',
  '  <link rel="stylesheet" href="style.css">',
  '</head>',
  '<body>',
  '  <header>喵喵商店</header>',
  '  <img src="cat.jpg">',
  '  <h1>最舒服的貓窩</h1>',
  '  <button>加入購物車</button>',
  '  <div class="promo">限時優惠</div>',
  '</body>',
  '</html>',
]

const CSS_SRC = [
  'header { background: #f6d778; padding: 12px }',
  'img    { float: left; width: 140px; margin-right: 16px }',
  'h1     { font-size: 20px; overflow: hidden }',
  'button { background: #e8823a; will-change: transform }',
  '.promo { display: none }',
]
const SELECTORS = ['header', 'img', 'h1', 'button', '.promo']

/** DOM 樹（和 HTML 原始碼一行對一行）；rt = 會不會進入渲染樹 */
const DOM: { d: number; html: string; rt: boolean; msg: string }[] = [
  { d: 0, html: '<html>', rt: true, msg: '建立 html 節點：整棵樹的根' },
  { d: 1, html: '<head>', rt: false, msg: '建立 head 節點' },
  { d: 2, html: '<title>喵喵商店</title>', rt: false, msg: '建立 title 節點，分頁標題跟著變了' },
  { d: 2, html: '<link rel="stylesheet" href="style.css">', rt: false, msg: '發現 CSS：馬上去下載 style.css' },
  { d: 1, html: '</head>', rt: false, msg: 'head 結束，回到上一層' },
  { d: 1, html: '<body>', rt: true, msg: '建立 body 節點' },
  { d: 2, html: '<header>喵喵商店</header>', rt: true, msg: '建立 header 節點' },
  { d: 2, html: '<img src="cat.jpg">', rt: true, msg: '發現圖片：去下載 cat.jpg' },
  { d: 2, html: '<h1>最舒服的貓窩</h1>', rt: true, msg: '建立 h1 節點' },
  { d: 2, html: '<button>加入購物車</button>', rt: true, msg: '建立 button 節點' },
  { d: 2, html: '<div class="promo">限時優惠</div>', rt: false, msg: '建立 div.promo 節點' },
  { d: 1, html: '</body>', rt: true, msg: 'body 結束' },
  { d: 0, html: '</html>', rt: true, msg: '讀完了：DOM 樹完成' },
]
const LINE_OF: Record<ShopEl | 'promo' | 'head', number> = { head: 1, header: 6, img: 7, h1: 8, button: 9, promo: 10 }

/** head 收合起來的 DOM 樹（版面比較擠的那幾幕用） */
function collapsed(sel?: ShopEl | 'promo'): TreeLine[] {
  return [
    { d: 0, html: '<html>' },
    { d: 1, html: '<head>…</head>', dim: true },
    { d: 1, html: '<body>' },
    { d: 2, html: '<header>喵喵商店</header>', sel: sel === 'header' },
    { d: 2, html: '<img src="cat.jpg">', sel: sel === 'img' },
    { d: 2, html: '<h1>最舒服的貓窩</h1>', sel: sel === 'h1' },
    { d: 2, html: '<button>加入購物車</button>', sel: sel === 'button' },
    { d: 2, html: '<div class="promo">限時優惠</div>', dim: true, sel: sel === 'promo' },
    { d: 1, html: '</body>' },
    { d: 0, html: '</html>' },
  ]
}

/* ───────── Network 的列 ───────── */

const docRow = (done: boolean): WfRow => ({
  name: 'shop.example',
  status: done ? '200' : '(pending)',
  type: 'document',
  size: done ? '1.2 kB' : '—',
  time: done ? '41 ms' : 'Pending',
  start: 0,
  end: done ? 41 : 28,
  pending: !done,
  sel: true,
})

/* ───────── 共用的視窗 ───────── */

function YourBrowser({ tab, url = SHOP_URL, focus, loading, note, children }: { tab: string; url?: UrlPart[]; focus?: boolean; loading?: boolean; note?: ReactNode; children: ReactNode }) {
  return (
    <Browser
      who="other"
      owner="你的瀏覽器"
      scope="you"
      port="browser"
      portY={0.3}
      site={tab === '新分頁' ? 'blank' : 'shop'}
      tab={tab}
      url={url}
      urlFocus={focus}
      loading={loading}
      cookie={null}
      note={note}
      dimWhileLoading={false}
    >
      {children}
    </Browser>
  )
}

const left = (node: ReactNode) => <Stack items={[{ id: 'browser', node }]} />
const right = (...items: ColumnItem[]) => <Column items={items} />

/** 頁面中間的便條（頁面還是空白時用） */
const MID = { left: 128, top: 136 }
/** 頁面下方的便條（商品照片底下） */
const LOW = { left: 14, top: 226 }

/* ───────── Paint Profiler 的指令 ───────── */

const CMDS: PaintCmd[] = [
  { layer: '#document 圖層', op: 'drawRect', arg: 'header 背景 #f6d778' },
  { layer: '#document 圖層', op: 'drawTextBlob', arg: '"喵喵商店"' },
  { layer: '#document 圖層', op: 'drawImageRect', arg: 'cat.jpg → 140 × 140' },
  { layer: '#document 圖層', op: 'drawTextBlob', arg: '"最舒服的貓窩"' },
  { layer: 'button 圖層', op: 'drawRRect', arg: 'button 背景 #e8823a，圓角 8px' },
  { layer: 'button 圖層', op: 'drawTextBlob', arg: '"加入購物車"' },
]
/** 每畫完一個元素，累計執行到第幾條指令 */
const CMD_DONE = [2, 3, 4, 6]

/* ───────── Performance 的紀錄 ───────── */

const T_STYLE = { name: 'Recalculate Style', short: 'Style', cat: 'style' } as const
const T_LAYOUT = { name: 'Layout', short: 'Layout', cat: 'style' } as const
const T_PAINT = { name: 'Paint', short: 'Paint', cat: 'paint' } as const
const T_COMP = { name: 'Composite Layers', short: 'Composite', cat: 'paint' } as const

const ROW_LOAD: PerfRow = {
  id: 'load',
  label: '第一次載入',
  tasks: [
    { name: 'Parse HTML', short: 'HTML', ms: 1.2, cat: 'load' },
    { name: 'Parse Stylesheet', short: 'CSS', ms: 0.4, cat: 'load' },
    { ...T_STYLE, ms: 0.6 },
    { ...T_LAYOUT, ms: 0.9 },
    { ...T_PAINT, ms: 0.7 },
    { ...T_COMP, ms: 0.3 },
  ],
}
const ROW_WIDTH: PerfRow = {
  id: 'width',
  label: (
    <>
      改 <code>width</code>
    </>
  ),
  tasks: [
    { ...T_STYLE, ms: 0.3 },
    { ...T_LAYOUT, ms: 0.6 },
    { ...T_PAINT, ms: 0.5 },
    { ...T_COMP, ms: 0.2 },
  ],
}
const ROW_BG: PerfRow = {
  id: 'bg',
  label: (
    <>
      改 <code>background</code>
    </>
  ),
  tasks: [
    { ...T_STYLE, ms: 0.3 },
    { ...T_PAINT, ms: 0.5 },
    { ...T_COMP, ms: 0.2 },
  ],
}
const ROW_TF: PerfRow = {
  id: 'tf',
  label: (
    <>
      改 <code>transform</code>
    </>
  ),
  tasks: [
    { ...T_STYLE, ms: 0.3 },
    { ...T_COMP, ms: 0.2 },
  ],
}

const CMD_W = "btn.style.width = '160px'"
const CMD_BG = "btn.style.background = 'tomato'"
const CMD_TF = "btn.style.transform = 'translateX(30px)'"

/* ═════════════ 課程 ═════════════ */

export const renderPipeline: SimLessonData = {
  id: 'render-pipeline',
  title: '渲染流程',
  cast: CAST,
  next: { label: '換你動手：渲染成本實驗', to: '/lab/lab-render' },
  beats: [
    /* ───────── 1. 送出請求 ───────── */
    {
      id: 'request',
      label: '送出請求',
      title: '按下 Enter：瀏覽器先跟伺服器要 HTML',
      text: (
        <>
          瀏覽器送出 <code>GET /</code>，伺服器回傳一份<strong>純文字的 HTML</strong>——Network 面板裡看得到它的原始內容。可是拿到 HTML 之後，畫面還是一片白：要變成像素，還有好幾步。
        </>
      ),
      duration: 7.2,
      scene: (t) => {
        const focus = t.at(0.55)
        const typed = t.typed('shop.example', 0.75, 12)
        const enter = t.at(2.0)
        const arrived = t.at(3.0)
        const replied = t.at(3.4)
        const back = t.at(4.4)
        const shown = t.at(4.6)
        return {
          left: left(
            <YourBrowser
              tab={enter ? 'shop.example' : '新分頁'}
              url={enter ? SHOP_URL : focus ? [[typed, 'host']] : [['輸入網址', 'dim']]}
              focus={focus && !enter}
              loading={enter}
              note={
                t.at(5.3) && (
                  <Note tone="plain" style={MID}>
                    HTML 到了，畫面卻還是白的
                  </Note>
                )
              }
            >
              {enter ? <ShopPage stage="blank" /> : <NewTab />}
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Network">
                <NetPanel rows={enter ? [docRow(back)] : []} detail={shown && <CodeLines lang="html" rows={HTML_SRC} />} detailLabel="shop.example 的原始 HTML" />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: { busy: arrived && !replied } },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'get', from: 'browser', to: 'shop', token: 'request', label: 'GET /', start: 2.1, end: 3.0 },
            { id: 'html', from: 'shop', to: 'browser', token: 'response', label: '200 OK · index.html', start: 3.4, end: 4.4 },
          ],
          cursor: enter ? { to: 'you:url', hide: true } : t.at(0.25) ? { to: 'you:url', dx: 0.3, press: focus } : { to: 'you:view' },
        }
      },
    },

    /* ───────── 2. HTML → DOM ───────── */
    {
      id: 'dom',
      label: 'HTML → DOM',
      title: 'HTML 解析器：把文字一行行變成 DOM 樹',
      text: (
        <>
          瀏覽器由上往下讀 HTML，每讀到一個標籤就建立一個節點，依照巢狀關係長成一棵 <strong>DOM 樹</strong>——Elements 面板顯示的就是它。讀到 <code>&lt;link&gt;</code>、<code>&lt;img&gt;</code> 時，會順手再發請求去要 CSS 和圖片。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const P = (i: number) => 0.6 + i * 0.42
        let k = -1
        for (let i = 0; i < DOM.length; i++) if (t.at(P(i))) k = i
        const cssReq = t.at(P(3))
        const lines: TreeLine[] = DOM.slice(0, k + 1).map((l, i) => ({ d: l.d, html: l.html, sel: i === k && !l.html.startsWith('</') }))
        const strip =
          k >= 0 ? (
            <>
              <b>HTML 解析器</b>
              <span>
                讀到 <code>{HTML_SRC[k].trim()}</code>
              </span>
              <span className="arrow">→</span>
              <span>{DOM[k].msg}</span>
            </>
          ) : (
            <>
              <b>HTML 解析器</b>
              <span>準備開始讀 HTML…</span>
            </>
          )
        return {
          left: left(
            <YourBrowser
              tab={k >= 2 ? '喵喵商店' : 'shop.example'}
              loading
              note={
                t.at(6.5) && (
                  <Note tone="plain" style={MID}>
                    DOM 建好了，但 CSS 還沒到——先不畫
                  </Note>
                )
              }
            >
              <ShopPage stage="blank" />
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Elements" dots={{ Network: cssReq }}>
                <ElementsPanel lines={lines} strip={strip} />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: { busy: (t.at(2.8) && !t.at(3.3)) || (t.at(4.5) && !t.at(5.0)) } },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'css', from: 'browser', to: 'shop', token: 'request', label: 'GET /style.css', start: 1.95, end: 2.8 },
            { id: 'img', from: 'browser', to: 'shop', token: 'request', label: 'GET /cat.jpg', start: 3.65, end: 4.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. CSS → CSSOM ───────── */
    {
      id: 'cssom',
      label: 'CSS → CSSOM',
      title: 'CSS 也被解析成一份結構：CSSOM',
      text: (
        <>
          <code>style.css</code> 到了，瀏覽器把每一條規則解析成 <strong>CSSOM</strong>——在 Console 輸入 <code>document.styleSheets</code> 就看得到。CSS 會<strong>擋住渲染</strong>：CSSOM 準備好之前，瀏覽器寧可先不畫，也不要畫出沒有樣式的頁面。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const cssBack = t.at(1.2)
        const L = (i: number) => 1.5 + i * 0.42
        let k = -1
        for (let i = 0; i < CSS_SRC.length; i++) if (t.at(L(i))) k = i
        const parsed = t.at(L(CSS_SRC.length - 1) + 0.5)
        const typing = t.at(3.9)
        const cmd = t.typed('document.styleSheets[0].cssRules', 4.0, 24)
        const ran = t.at(5.6)
        const rows: CodeRow[] = CSS_SRC.map((text, i) => ({ text, tone: i === k && !parsed ? 'active' : i > k ? 'dimmed' : undefined }))
        const out: ConsoleRow[] = ran
          ? [
              { kind: 'in', text: 'document.styleSheets[0].cssRules' },
              { kind: 'out', text: <b>CSSRuleList {'{'}0: CSSStyleRule, 1: CSSStyleRule, …, length: 5{'}'}</b> },
              ...SELECTORS.map<ConsoleRow>((sel, i) => ({
                kind: 'log',
                text: (
                  <span className="rd-ind">
                    {i}: CSSStyleRule {'{'}selectorText: <span className="rd-str">'{sel}'</span>, style: …{'}'}
                  </span>
                ),
              })),
            ]
          : []
        return {
          left: left(
            <YourBrowser
              tab="喵喵商店"
              loading
              note={
                t.at(1.6) && (
                  <Note tone="info" style={MID}>
                    CSSOM 還沒好之前，瀏覽器一個像素都不畫
                  </Note>
                )
              }
            >
              <ShopPage stage="blank" />
            </YourBrowser>,
          ),
          right: right(
            {
              id: 'css',
              grow: 0.8,
              node: (
                <Win title="style.css" icon={<IconDoc size={14} />} chip="shop.example 傳來的檔案">
                  <Sec label={parsed ? '5 條規則都讀完了' : 'CSS 解析器一條一條讀'} show={cssBack} wait="下載中…" grow>
                    <CodeLines lang="css" rows={rows} />
                  </Sec>
                </Win>
              ),
            },
            {
              id: 'dt',
              grow: 1.2,
              node: (
                <DevToolsWin tab="Console">
                  <ConsolePanel rows={out} input={ran ? '' : typing ? cmd : ''} focus={typing} />
                </DevToolsWin>
              ),
            },
          ),
          cols: COLS,
          nodes: { shop: {} },
          links: [{ from: 'browser', to: 'shop' }],
          flows: [
            { id: 'css', from: 'shop', to: 'browser', token: 'response', label: '200 OK · style.css', start: 0.3, end: 1.2 },
            { id: 'img', from: 'shop', to: 'browser', token: 'response', label: '200 OK · cat.jpg', start: 2.2, end: 3.1 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 算出樣式 ───────── */
    {
      id: 'style',
      label: '算出樣式',
      title: 'DOM + CSSOM：替每個元素算出最後的樣式',
      text: (
        <>
          瀏覽器把兩棵樹對起來，算出每個節點最終的樣式（Recalculate Style），組成<strong>渲染樹</strong>。<code>display: none</code> 的元素——<code>&lt;head&gt;</code> 和 <code>.promo</code>——<strong>不會進入渲染樹</strong>，之後既不排版、也不畫。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const steps: { at: number; key: ShopEl | 'promo' | 'head'; rows: PropRow[] }[] = [
          {
            at: 0.5,
            key: 'header',
            rows: [
              { prop: 'display', value: 'block' },
              { prop: 'background-color', value: 'rgb(246, 215, 120)', tone: 'hot' },
              { prop: 'padding', value: '12px', tone: 'hot' },
            ],
          },
          {
            at: 1.4,
            key: 'img',
            rows: [
              { prop: 'display', value: 'block' },
              { prop: 'float', value: 'left', tone: 'hot' },
              { prop: 'width', value: '140px', tone: 'hot' },
            ],
          },
          {
            at: 2.3,
            key: 'h1',
            rows: [
              { prop: 'display', value: 'block' },
              { prop: 'font-size', value: '20px', tone: 'hot' },
              { prop: 'font-weight', value: '700' },
            ],
          },
          {
            at: 3.2,
            key: 'button',
            rows: [
              { prop: 'display', value: 'inline-block' },
              { prop: 'background-color', value: 'rgb(232, 130, 58)', tone: 'hot' },
              { prop: 'will-change', value: 'transform', tone: 'hot' },
            ],
          },
          { at: 4.1, key: 'promo', rows: [{ prop: 'display', value: 'none', tone: 'danger' }] },
          { at: 5.0, key: 'head', rows: [{ prop: 'display', value: 'none', tone: 'danger' }] },
        ]
        const cur = [...steps].reverse().find((s) => t.at(s.at))
        const tagged = t.at(5.9)
        const lines = DOM.map((l, i): TreeLine => {
          const isEl = [6, 7, 8, 9].includes(i)
          return {
            d: l.d,
            html: l.html,
            sel: !!cur && LINE_OF[cur.key] === i,
            dim: tagged && !l.rt,
            tag: !tagged ? undefined : isEl ? { text: '✓ 會顯示', tone: 'ok' } : i === 1 || i === 10 ? { text: '✕ display: none', tone: 'off' } : undefined,
          }
        })
        return {
          left: left(
            <YourBrowser
              tab="喵喵商店"
              loading
              note={
                t.at(6.3) && (
                  <Note tone="plain" style={MID}>
                    樣式算好了，但還不知道東西要放哪
                  </Note>
                )
              }
            >
              <ShopPage stage="blank" />
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Elements">
                <ElementsPanel lines={lines} side={cur && <ComputedList rows={cur.rows} />} sideTab="Computed" sideKey={cur?.key} />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: {} },
          links: [{ from: 'browser', to: 'shop' }],
          cursor: null,
        }
      },
    },

    /* ───────── 5. Layout ───────── */
    {
      id: 'layout',
      label: 'Layout',
      title: 'Layout：算出每個盒子的位置和大小',
      text: (
        <>
          接著是<strong>排版</strong>（Layout，也叫 Reflow）：由上往下算出每個盒子的 x、y、寬、高。這一步只有幾何、沒有顏色——就像在 DevTools 裡滑過元素時看到的藍色框。框上的尺寸，是這個頁面此刻在你瀏覽器裡實際量到的數字。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const n = [0.6, 1.8, 3.0, 4.2].filter((s) => t.at(s)).length
        const promo = t.at(5.4)
        const hot: ShopEl | null = n > 0 && !promo ? SHOP_ORDER[n - 1] : null
        return {
          left: left(
            <YourBrowser
              tab="喵喵商店"
              loading
              note={
                promo && (
                  <Note tone="plain" style={LOW}>
                    div.promo 沒有盒子：display: none 不參與排版
                  </Note>
                )
              }
            >
              <ShopPage stage="layout" n={n} hot={hot} />
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Elements">
                <ElementsPanel
                  lines={collapsed(hot ?? (promo ? 'promo' : undefined))}
                  side={hot ? <BoxModel el={hot} /> : promo ? <ComputedList rows={[{ prop: 'display', value: 'none', tone: 'danger' }]} /> : null}
                  sideTab={promo ? 'Computed' : 'Layout'}
                  sideKey={hot ?? (promo ? 'promo' : '')}
                />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: {} },
          links: [{ from: 'browser', to: 'shop' }],
          cursor: null,
        }
      },
    },

    /* ───────── 6. Paint ───────── */
    {
      id: 'paint',
      label: 'Paint',
      title: 'Paint：列出繪圖指令，把盒子畫成像素',
      text: (
        <>
          位置確定後才開始<strong>繪製</strong>：瀏覽器先列出一串繪圖指令（畫矩形、畫文字、畫圖片……），再交給 GPU 變成像素。打開 DevTools 的 Paint flashing，剛被畫的區域會閃一下綠色。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const n = [0.8, 2.0, 3.0, 4.0].filter((s) => t.at(s)).length
        const done = n === 0 ? 0 : CMD_DONE[n - 1]
        return {
          left: left(
            <YourBrowser
              tab="喵喵商店"
              loading
              note={
                t.at(4.6) && (
                  <Note tone="safe" style={LOW}>
                    綠色閃一下 = 這一塊剛被畫出來（Paint flashing）
                  </Note>
                )
              }
            >
              <ShopPage stage="paint" n={n} flash={n > 0 ? { ids: [SHOP_ORDER[n - 1]], key: n } : null} />
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Layers">
                <PaintProfiler
                  cmds={CMDS}
                  done={done}
                  drawer={
                    <RenderingDrawer
                      items={[
                        { label: 'Paint flashing', on: true },
                        { label: 'Layout shift regions', on: false },
                        { label: 'Layer borders', on: false },
                      ]}
                    />
                  }
                />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: {}, gpu: { busy: t.at(6.0) && !t.at(7.2), badge: t.at(6.0) ? { text: '點陣化：指令 → 像素', tone: 'lav' } : null } },
          links: [
            { from: 'browser', to: 'shop' },
            { from: 'browser', to: 'gpu' },
          ],
          flows: [{ id: 'raster', from: 'browser', to: 'gpu', token: 'layers', label: '繪圖指令', start: 5.0, end: 6.0 }],
          cursor: null,
        }
      },
    },

    /* ───────── 7. Composite ───────── */
    {
      id: 'composite',
      label: '合成',
      title: 'Composite：GPU 把圖層疊成一張畫面',
      text: (
        <>
          頁面其實被分成好幾個<strong>圖層</strong>：<code>will-change: transform</code> 讓按鈕自己一層。GPU 把圖層疊起來，送上螢幕——第一個畫面終於出現。之後只要移動或淡出某個圖層，GPU 重新疊一次就好，不必重新排版、重畫。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const borders = t.at(0.3) && !t.at(5.6)
        const spread = t.at(0.8) && !t.at(4.9)
        const sel = t.at(4.9) ? null : t.at(1.7) ? 'button' : t.at(0.8) ? 'root' : null
        const shown = t.at(5.3)
        return {
          left: left(
            <YourBrowser
              tab="喵喵商店"
              loading={!shown}
              note={
                shown &&
                t.at(5.6) && (
                  <Note tone="safe" style={LOW}>
                    第一個畫面上螢幕了！
                  </Note>
                )
              }
            >
              <ShopPage stage="done" layerBorders={borders} />
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Layers">
                <LayersPanel spread={spread} sel={sel} flat={shown} />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: {}, gpu: { busy: t.at(3.3) && !t.at(4.3), badge: t.at(3.3) && !t.at(5.3) ? { text: '合成：把圖層疊起來', tone: 'lav' } : null } },
          links: [
            { from: 'browser', to: 'shop' },
            { from: 'browser', to: 'gpu' },
          ],
          flows: [
            { id: 'layers', from: 'browser', to: 'gpu', token: 'layers', label: '2 個圖層', start: 2.3, end: 3.3 },
            { id: 'frame', from: 'gpu', to: 'browser', token: 'frame', label: '一幀畫面 → 螢幕', start: 4.3, end: 5.3 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 之後的改動 ───────── */
    {
      id: 'change',
      label: '改一個屬性',
      title: '之後改樣式：從哪一步開始重跑？',
      text: (
        <>
          頁面畫好之後，每次改樣式都要從某一步重跑。改 <code>width</code> 會影響版面，得重新 Layout → Paint → Composite；改顏色只要 Paint 開始；改 <code>transform</code> 只動到圖層，<strong>只要 Composite</strong>。
        </>
      ),
      duration: 10,
      scene: (t) => {
        const e1 = t.at(2.2)
        const e2 = t.at(5.3)
        const e3 = t.at(8.4)
        const input = e3 ? '' : e2 ? t.typed(CMD_TF, 6.3, 20) : e1 ? t.typed(CMD_BG, 3.4, 18) : t.typed(CMD_W, 0.6, 18)
        const typing = (t.at(0.6) && !e1) || (t.at(3.4) && !e2) || (t.at(6.3) && !e3)
        const last = e3 ? [CMD_TF, "'translateX(30px)'"] : e2 ? [CMD_BG, "'tomato'"] : e1 ? [CMD_W, "'160px'"] : ["const btn = document.querySelector('button')", 'undefined']
        const rows: ConsoleRow[] = [
          { kind: 'in', text: last[0] },
          { kind: 'out', text: last[1] },
        ]
        const perf = [ROW_LOAD, ...(e1 ? [ROW_WIDTH] : []), ...(e2 ? [ROW_BG] : []), ...(e3 ? [ROW_TF] : [])]
        const btn = {
          ...(e1 ? { width: 160, textAlign: 'center' as const } : {}),
          ...(e2 ? { background: 'tomato' } : {}),
          ...(e3 ? { transform: 'translateX(30px)' } : {}),
        }
        const flash = e3 ? null : e2 ? { ids: ['button' as ShopEl], key: 'bg' } : e1 ? { ids: ['button' as ShopEl], key: 'w' } : null
        const note = e3 ? (
          // 往下一點，讓出按鈕下方的「button 圖層」標籤
          <Note tone="safe" arrow="up" style={{ left: 200, top: 170 }}>
            只有 Composite：圖層直接移動
          </Note>
        ) : e2 ? (
          <Note arrow="up" style={{ left: 170, top: 150 }}>
            Paint → Composite
          </Note>
        ) : e1 ? (
          <Note tone="danger" arrow="up" style={{ left: 170, top: 150 }}>
            Layout → Paint → Composite
          </Note>
        ) : null
        const hop = (s: number) => ({ start: s + 0.15, end: s + 0.85 })
        return {
          left: left(
            <YourBrowser tab="喵喵商店" note={note}>
              <ShopPage stage="done" btn={btn} flash={flash} layerBorders={e3} />
            </YourBrowser>,
          ),
          right: right({
            id: 'dt',
            node: (
              <DevToolsWin tab="Performance">
                <PerfPanel rows={perf} pxPerMs={58} drawer={<ConsoleDrawer rows={rows} input={input} focus={typing} />} />
              </DevToolsWin>
            ),
          }),
          cols: COLS,
          nodes: { shop: {}, gpu: { busy: (e1 && !t.at(3.2)) || (e2 && !t.at(6.3)) || (e3 && !t.at(9.4)) } },
          links: [
            { from: 'browser', to: 'shop' },
            { from: 'browser', to: 'gpu' },
          ],
          flows: [
            { id: 'f1', from: 'browser', to: 'gpu', token: 'layers', label: '重新畫好的按鈕', ...hop(2.2) },
            { id: 'f2', from: 'browser', to: 'gpu', token: 'layers', label: '重新畫好的按鈕', ...hop(5.3) },
            { id: 'f3', from: 'browser', to: 'gpu', token: 'frame', label: '只要移動圖層', ...hop(8.4) },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 9. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：從網址到畫面',
      text: (
        <>
          請求 → DOM / CSSOM → 樣式 → Layout → Paint → Composite。你改的屬性落在越後面的步驟，瀏覽器要重做的事就越少——到實驗室親手比比看。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        left: left(
          <YourBrowser tab="喵喵商店">
            <ShopPage stage="done" />
          </YourBrowser>,
        ),
        right: right({
          id: 'recap',
          node: (
            <Recap
              title="從網址到畫面的六步"
              footLabel="寫動畫時"
              foot={
                <>
                  優先改 <code>transform</code> 和 <code>opacity</code>：只需要 Composite，不必重新 Layout、Paint，動起來最順。
                </>
              }
              points={[
                <>
                  <b>請求</b>：先拿到 HTML，邊讀邊去要 CSS、圖片
                </>,
                <>
                  <b>DOM / CSSOM</b>：HTML、CSS 各自解析成樹；CSS 沒好之前不畫
                </>,
                <>
                  <b>算樣式</b>：組成渲染樹，<code>display: none</code> 不在裡面
                </>,
                <>
                  <b>Layout</b>：算出每個盒子的位置和大小
                </>,
                <>
                  <b>Paint</b>：列出繪圖指令，畫成像素
                </>,
                <>
                  <b>Composite</b>：GPU 把圖層疊成最後的畫面
                </>,
              ]}
            />
          ),
        }),
        cols: COLS,
        nodes: { shop: {}, gpu: {} },
        cursor: null,
      }),
    },
  ],
}
