import type { ReactNode } from 'react'
import { IconCode } from '../../components/icons'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Browser, DevTools, DtConsole, DtElements, Note } from '../../real/Browser'
import type { ConsoleRow, UrlPart } from '../../real/Browser'
import { CodeLines, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import { ElShop, RT_PORTS, Runtime, Status } from './kit'
import type { Frame, Lane, QItem } from './kit'

/* ═══════════════════════════════════════════════════════════════
   Event Loop
   左邊是你的瀏覽器（頁面 + Console），右上是這一頁的 JavaScript，
   右下把瀏覽器內部畫出來：呼叫堆疊、微任務佇列、任務佇列。
   中間的轉盤就是 Event Loop——堆疊一空，它就去佇列拿下一個工作。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.17, 0.43]
const SHOP_URL: UrlPart[] = [
  ['shop.example', 'host'],
  ['/', 'path'],
]

const CAST: SceneNode[] = [
  {
    id: 'loop',
    kind: 'loop',
    name: 'Event Loop',
    at: [0.46, 0.62],
    info: 'Event Loop：堆疊一空，就從佇列拿下一個工作放上去執行。分頁開著的時候，它一直在轉。',
  },
  {
    id: 'timer',
    kind: 'timer',
    name: '計時器',
    at: [0.64, 0.2],
    info: '瀏覽器提供的計時器（Web API）：倒數不會佔用 JavaScript 的堆疊，時間到了才把 callback 排進任務佇列。',
  },
  {
    id: 'api',
    kind: 'server',
    name: 'shop.example',
    at: [0.64, 0.22],
    info: '喵喵商店的伺服器。等它回應的這段時間，主執行緒可以去做別的事。',
  },
]

/** 佇列 → Event Loop → 堆疊 */
const LINKS: CanvasLink[] = [
  { from: 'tasks', to: 'loop' },
  { from: 'micro', to: 'loop' },
  { from: 'loop', to: 'stack' },
]

const CPU = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
  </svg>
)

/** 把原始碼變成一列一列；active = 目前執行到第幾行（從 1 算） */
function code(src: string[], active = 0, extra: Record<number, Partial<CodeRow>> = {}): CodeRow[] {
  return src.map((text, i) => ({ text, tone: i + 1 === active ? 'active' : undefined, ...extra[i + 1] }))
}

const log = (text: ReactNode, line: number): ConsoleRow => ({ kind: 'log', text, src: `app.js:${line}` })

interface View {
  page: ReactNode
  /** Console 目前印出來的內容 */
  logs?: ConsoleRow[]
  /** 改放別的 DevTools 分頁（預設是 Console） */
  devtools?: ReactNode
  note?: ReactNode
  code: CodeRow[]
  stack: Frame[]
  micro?: QItem[]
  tasks?: QItem[]
  hot?: Lane | null
  /** Event Loop 現在在做什麼（顯示在「瀏覽器內部」的名牌上） */
  say?: { text: string; tone?: 'pink' | 'green' | 'yellow' }
}

/** 每一幕共用的版面 */
function view(v: View): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: (
      <Stack
        items={[
          {
            id: 'browser',
            node: (
              <Browser
                who="other"
                owner="你的瀏覽器"
                scope="you"
                port="browser"
                portY={0.93}
                site="shop"
                tab="喵喵商店"
                url={SHOP_URL}
                cookie={null}
                note={v.note}
                devtools={
                  v.devtools ?? (
                    <DevTools tab="Console" height={118}>
                      <DtConsole rows={v.logs ?? []} empty="Console 目前沒有訊息" />
                    </DevTools>
                  )
                }
              >
                {v.page}
              </Browser>
            ),
          },
        ]}
      />
    ),
    right: (
      <Column
        items={[
          {
            id: 'code',
            grow: 1.05,
            node: (
              <Win title="app.js" icon={<IconCode size={14} />} chip="這一頁的 JavaScript" chipTone="yellow">
                <div className="el-code">
                  <CodeLines rows={v.code} />
                </div>
              </Win>
            ),
          },
          {
            id: 'rt',
            grow: 1,
            node: (
              <Win title="瀏覽器內部" icon={CPU} chip={v.say?.text ?? '主執行緒：一次只做一件事'} chipTone={v.say?.tone ?? 'lav'} ports={RT_PORTS}>
                <Runtime stack={v.stack} micro={v.micro} tasks={v.tasks} hot={v.hot} />
              </Win>
            ),
          },
        ]}
      />
    ),
  }
}

/* ───────── 每一幕的程式 ───────── */

const SRC_STACK = ['function add(item) {', '  cart.push(item)', '  render()             // 更新購物車的數字', '}', "button.onclick = () => add('貓窩')"]

const SRC_LONG = ['exportBtn.onclick = () => {', '  const csv = buildReport(orders)   // 50 萬筆，要算 3 秒', '  download(csv)', '}']

const SRC_TIMER = ["console.log('開始')", 'setTimeout(() => {', "  console.log('一秒到了')", '}, 1000)', "console.log('結束')"]

const SRC_ORDER = ["console.log('A')", "setTimeout(() => console.log('B'), 0)", "Promise.resolve().then(() => console.log('C'))", "console.log('D')"]

const SRC_PAINT = ['exportBtn.onclick = () => {', "  status.textContent = '處理中…'", '  const csv = buildReport(orders)   // 要算 3 秒', "  status.textContent = '完成！'", '}']

const SRC_YIELD = [
  'exportBtn.onclick = async () => {',
  "  status.textContent = '處理中…'",
  '  for (const part of chunks(orders)) {',
  '    build(part)             // 每一小段只要幾毫秒',
  '    await yieldToMain()     // 讓出主執行緒',
  '  }',
  "  status.textContent = '完成！'",
  '}',
]

const SRC_FETCH = [
  'async function load() {',
  "  console.log('送出')",
  "  const res = await fetch('/api/stock')",
  "  console.log('回來了', res.status)",
  '}',
  'load()',
  "console.log('先做別的')",
]

const MAIN: Frame = { id: 'main', label: 'app.js（主程式）' }

/** 頁面下方（橫幅底下）的便條 */
const UNDER_LIVE = { left: 104, top: 158 }

export const eventLoop: SimLessonData = {
  id: 'event-loop',
  title: 'Event Loop',
  cast: CAST,
  next: { label: '下一課：從網址到畫面', to: '/learn/url-to-page' },
  beats: [
    /* ───────── 1. 一次只做一件事 ───────── */
    {
      id: 'stack',
      label: '一次一件事',
      title: 'JavaScript 一次只做一件事',
      text: (
        <>
          瀏覽器裡的 JavaScript 只有<strong>一條主執行緒、一個呼叫堆疊</strong>：呼叫函式就疊上去，做完就拿掉。你點按鈕時，瀏覽器把「click」排進<strong>任務佇列</strong>；<strong>Event Loop</strong> 看到堆疊空了，才把它拿上去執行。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const pressed = t.at(1.0)
        const queued = t.at(1.9)
        const taken = t.at(2.4)
        const f1 = t.at(3.3)
        const f2 = t.at(4.0)
        const f3 = t.at(4.8)
        const p3 = t.at(5.5)
        const p2 = t.at(5.8)
        const p1 = t.at(6.1)
        const painted = t.at(6.9)
        const stack: Frame[] = [
          ...(f1 && !p1 ? [{ id: 'h', label: 'onclick' }] : []),
          ...(f2 && !p2 ? [{ id: 'a', label: "add('貓窩')" }] : []),
          ...(f3 && !p3 ? [{ id: 'r', label: 'render()' }] : []),
        ]
        const line = p1 ? 0 : p2 ? 5 : p3 ? 4 : f3 ? 3 : f2 ? 2 : f1 ? 5 : 0
        return {
          ...view({
            page: <ElShop cart={painted ? 1 : 0} pressed={pressed && !t.at(1.25) ? 'add' : null} />,
            note: t.at(7.3) && (
              <Note tone="safe" arrow="right" style={{ right: 98, top: 5 }}>
                堆疊清空之後，畫面才更新
              </Note>
            ),
            code: code(SRC_STACK, line),
            stack,
            tasks: queued && !taken ? [{ id: 'c', label: 'click' }] : [],
            hot: queued && !f1 ? 'tasks' : null,
          }),
          nodes: { loop: { busy: (taken && !f1) || (p1 && !painted) } },
          links: LINKS,
          flows: [
            { id: 'click', from: 'browser', to: 'tasks', token: 'task', label: 'click 事件', start: 1.1, end: 1.9 },
            { id: 'take', from: 'tasks', to: 'loop', token: 'task', start: 2.4, end: 2.85 },
            { id: 'push', from: 'loop', to: 'stack', token: 'task', label: '堆疊是空的 → 拿上去執行', start: 2.85, end: 3.3 },
            { id: 'paint', from: 'loop', to: 'browser', token: 'frame', label: '畫面更新', start: 6.15, end: 6.9 },
          ],
          cursor: t.at(1.7) ? { to: 'you:add', hide: true } : t.at(0.3) ? { to: 'you:add', press: pressed } : { to: 'you:view' },
        }
      },
    },

    /* ───────── 2. 卡住了 ───────── */
    {
      id: 'block',
      label: '卡住了',
      title: '堆疊被佔住的時候，整個頁面都在等',
      text: (
        <>
          如果堆疊上的工作要跑很久呢？主執行緒被佔住，<strong>其他事全部動不了</strong>：點擊只能在佇列裡排隊，動畫停住，連畫面都沒辦法重畫——這就是「網頁卡住」。所以要等很久的事，不能這樣硬做。
        </>
      ),
      duration: 10.2,
      scene: (t) => {
        const press0 = t.at(0.9)
        const q0 = t.at(1.5)
        const take0 = t.at(1.7)
        const run = t.at(2.4)
        const pressA = t.at(3.6)
        const qa = t.at(4.2)
        const pressB = t.at(4.9)
        const qb = t.at(5.5)
        const done = t.at(6.8)
        const free = t.at(7.05)
        const thawed = t.at(7.6)
        const h1 = t.at(8.25)
        const h1done = t.at(8.65)
        const h2 = t.at(9.25)
        const h2done = t.at(9.65)
        const stack: Frame[] =
          run && !free
            ? [{ id: 'h', label: 'onclick' }, ...(!done ? [{ id: 'b', label: 'buildReport(orders)', note: '還在算…', run: 4.4 }] : [])]
            : h1 && !h1done
              ? [{ id: 'h1', label: "onclick → add('貓窩')" }]
              : h2 && !h2done
                ? [{ id: 'h2', label: "onclick → add('貓窩')" }]
                : []
        const tasks: QItem[] = q0 && !take0 ? [{ id: 'e', label: 'click' }] : [...(qa && !t.at(7.75) ? [{ id: 'a', label: 'click' }] : []), ...(qb && !t.at(8.75) ? [{ id: 'b', label: 'click' }] : [])]
        const frozen = run && !thawed
        return {
          ...view({
            page: <ElShop cart={h2done ? 2 : h1done ? 1 : 0} frozen={frozen} pressed={press0 && !t.at(1.15) ? 'export' : null} />,
            logs: free ? [{ kind: 'warn', text: "[Violation] 'click' handler took 3012ms", src: 'app.js:1' }] : [],
            note:
              t.at(4.4) && !thawed ? (
                <Note tone="danger" arrow="up" style={UNDER_LIVE}>
                  動畫停了，點按鈕也沒有反應
                </Note>
              ) : (
                h2done && (
                  <Note arrow="right" style={{ right: 98, top: 5 }}>
                    等了 3 秒，才一口氣補做
                  </Note>
                )
              ),
            code: code(SRC_LONG, free ? 0 : done ? 3 : run ? 2 : 0),
            stack,
            tasks,
            hot: (q0 && !run) || (thawed && tasks.length > 0) ? 'tasks' : null,
            say: run && !free ? { text: 'Event Loop：堆疊沒空，只能等', tone: 'pink' } : undefined,
          }),
          nodes: { loop: { busy: (take0 && !run) || (free && !h2) } },
          links: LINKS,
          flows: [
            { id: 'c0', from: 'browser', to: 'tasks', token: 'task', label: 'click 事件', start: 0.9, end: 1.5 },
            { id: 't0', from: 'tasks', to: 'loop', token: 'task', start: 1.7, end: 2.05 },
            { id: 'p0', from: 'loop', to: 'stack', token: 'task', start: 2.05, end: 2.4 },
            { id: 'ca', from: 'browser', to: 'tasks', token: 'task', label: 'click（只能排隊）', start: 3.6, end: 4.2 },
            { id: 'cb', from: 'browser', to: 'tasks', token: 'task', label: 'click（只能排隊）', start: 4.9, end: 5.5 },
            { id: 'paint', from: 'loop', to: 'browser', token: 'frame', label: '終於能重畫了', start: 7.1, end: 7.6 },
            { id: 't1', from: 'tasks', to: 'loop', token: 'task', start: 7.7, end: 7.95 },
            { id: 'p1', from: 'loop', to: 'stack', token: 'task', start: 7.95, end: 8.25 },
            { id: 't2', from: 'tasks', to: 'loop', token: 'task', start: 8.7, end: 8.95 },
            { id: 'p2', from: 'loop', to: 'stack', token: 'task', start: 8.95, end: 9.25 },
          ],
          cursor: t.at(6.2)
            ? { to: 'you:add', hide: true }
            : t.at(2.9)
              ? { to: 'you:add', press: (pressA && !t.at(4.45)) || pressB }
              : t.at(0.3)
                ? { to: 'you:export', press: press0 }
                : { to: 'you:view' },
        }
      },
    },

    /* ───────── 3. setTimeout ───────── */
    {
      id: 'timer',
      label: 'setTimeout',
      title: '要等的事，交給瀏覽器去等',
      text: (
        <>
          <code>setTimeout</code> 不是「JavaScript 自己在那邊等」。它只是請<strong>瀏覽器</strong>幫忙計時，自己馬上往下跑——所以「結束」先印出來。時間到了，瀏覽器把那個函式（callback）放進任務佇列；Event Loop 等堆疊空了，才拿上去執行。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const start = t.at(0.5)
        const l1 = t.at(0.9)
        const l2 = t.at(1.5)
        const timing = t.at(2.3)
        const l5 = t.at(2.8)
        const end = t.at(3.5)
        const ring = t.at(5.3)
        const queued = t.at(6.1)
        const take = t.at(6.4)
        const cb = t.at(7.3)
        const cbLog = t.at(7.7)
        const cbEnd = t.at(8.2)
        const stack: Frame[] = start && !end ? [MAIN] : cb && !cbEnd ? [{ id: 'cb', label: "() => { console.log('一秒到了') }" }] : []
        const line = cbEnd ? 0 : cb ? 3 : end ? 0 : l5 ? 5 : l2 ? 2 : start ? 1 : 0
        return {
          ...view({
            page: <ElShop />,
            logs: [...(l1 ? [log('開始', 1)] : []), ...(l5 ? [log('結束', 5)] : []), ...(cbLog ? [log('一秒到了', 3)] : [])],
            note: end && !ring && t.at(3.8) && (
              <Note tone="safe" arrow="up" style={UNDER_LIVE}>
                倒數的這一秒，頁面沒有被卡住
              </Note>
            ),
            code: code(SRC_TIMER, line),
            stack,
            tasks: queued && !take ? [{ id: 'cb', label: 'setTimeout 的 callback' }] : [],
            hot: queued && !cb ? 'tasks' : null,
          }),
          nodes: {
            loop: { busy: take && !cb },
            timer: { busy: timing && !ring, name: ring ? '時間到！' : timing ? '倒數 1000 ms…' : '計時器' },
          },
          links: LINKS,
          flows: [
            { id: 'reg', from: 'stack', to: 'timer', token: 'task', label: 'callback ＋ 1000 ms', start: 1.6, end: 2.3 },
            { id: 'fire', from: 'timer', to: 'tasks', token: 'task', label: 'callback 去排隊', start: 5.3, end: 6.1 },
            { id: 'take', from: 'tasks', to: 'loop', token: 'task', start: 6.4, end: 6.85 },
            { id: 'push', from: 'loop', to: 'stack', token: 'task', start: 6.85, end: 7.3 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 任務 vs 微任務 ───────── */
    {
      id: 'order',
      label: '誰先誰後',
      title: 'Promise 走的是另一條隊伍：微任務',
      text: (
        <>
          <code>Promise</code> 的 <code>.then</code> 排的是<strong>微任務佇列</strong>。規則是：每做完一個任務，先把微任務<strong>全部清空</strong>，才輪到下一個任務。所以 <code>setTimeout</code> 就算設 0 毫秒、而且比較早登記，<code>C</code> 還是比 <code>B</code> 先印出來。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const start = t.at(0.4)
        const a = t.at(0.8)
        const l2 = t.at(1.4)
        const tq = t.at(2.7)
        const l3 = t.at(3.0)
        const mq = t.at(3.4)
        const l4 = t.at(3.9)
        const d = t.at(4.2)
        const end = t.at(4.7)
        const takeM = t.at(5.0)
        const cbC = t.at(5.8)
        const c = t.at(6.2)
        const cEnd = t.at(6.6)
        const takeT = t.at(6.9)
        const cbB = t.at(7.7)
        const b = t.at(8.1)
        const bEnd = t.at(8.5)
        const stack: Frame[] = start && !end ? [MAIN] : cbC && !cEnd ? [{ id: 'c', label: "() => console.log('C')" }] : cbB && !bEnd ? [{ id: 'b', label: "() => console.log('B')" }] : []
        const line = bEnd ? 0 : cbB ? 2 : cEnd ? 0 : cbC ? 3 : end ? 0 : l4 ? 4 : l3 ? 3 : l2 ? 2 : start ? 1 : 0
        return {
          ...view({
            page: <ElShop />,
            logs: [...(a ? [log('A', 1)] : []), ...(d ? [log('D', 4)] : []), ...(c ? [log('C', 3)] : []), ...(b ? [log('B', 2)] : [])],
            note: t.at(8.8) && (
              <Note arrow="down" style={{ left: 30, bottom: 6 }}>
                印出來的順序是 A → D → C → B
              </Note>
            ),
            code: code(SRC_ORDER, line),
            stack,
            micro: mq && !takeM ? [{ id: 'c', label: 'then：印 C' }] : [],
            tasks: tq && !takeT ? [{ id: 'b', label: 'setTimeout：印 B' }] : [],
            hot: end && !cbC ? 'micro' : cEnd && !cbB ? 'tasks' : null,
            say: end && !cEnd ? { text: 'Event Loop：先清空微任務' } : cEnd && !bEnd ? { text: 'Event Loop：再拿下一個任務', tone: 'yellow' } : undefined,
          }),
          nodes: {
            loop: { busy: (takeM && !cbC) || (takeT && !cbB) },
            timer: { busy: l2 && !tq, name: t.at(2.0) && !l3 ? '0 ms：馬上到' : '計時器' },
          },
          links: LINKS,
          flows: [
            { id: 'reg', from: 'stack', to: 'timer', token: 'task', label: 'callback ＋ 0 ms', start: 1.5, end: 2.0 },
            { id: 'fire', from: 'timer', to: 'tasks', token: 'task', label: '還是要排隊', start: 2.1, end: 2.7 },
            { id: 'tm', from: 'micro', to: 'loop', token: 'micro', start: 5.0, end: 5.4 },
            { id: 'pm', from: 'loop', to: 'stack', token: 'micro', label: '微任務優先', start: 5.4, end: 5.8 },
            { id: 'tt', from: 'tasks', to: 'loop', token: 'task', start: 6.9, end: 7.3 },
            { id: 'pt', from: 'loop', to: 'stack', token: 'task', start: 7.3, end: 7.7 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 畫面什麼時候更新 ───────── */
    {
      id: 'paint',
      label: '畫面更新',
      title: 'DOM 改了，不代表畫面馬上會變',
      text: (
        <>
          畫面更新也是 Event Loop 的其中一站，而且<strong>只排在任務和任務之間</strong>。這段程式先把文字改成「處理中…」，可是同一個任務還沒結束，瀏覽器沒機會重畫；等它做完，文字已經又被改成「完成！」——使用者從頭到尾沒看到「處理中…」。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const press = t.at(0.8)
        const q = t.at(1.3)
        const take = t.at(1.5)
        const h = t.at(2.2)
        const run = t.at(3.0)
        const done = t.at(6.4)
        const free = t.at(6.8)
        const painted = t.at(7.5)
        const dom = done ? '完成！' : h ? '處理中…' : ''
        const stack: Frame[] = h && !free ? [{ id: 'h', label: 'onclick' }, ...(run && !done ? [{ id: 'b', label: 'buildReport(orders)', note: '還在算…', run: 3.4 }] : [])] : []
        return {
          ...view({
            page: <ElShop frozen={run && !painted} status={painted ? <Status text="完成！" /> : null} pressed={press && !t.at(1.05) ? 'export' : null} />,
            devtools: (
              <DevTools tab="Elements" height={118}>
                <DtElements
                  lines={[
                    { d: 0, html: '<div class="actions">' },
                    { d: 1, html: '<button id="export">匯出訂單</button>' },
                    { d: 1, html: `<span id="status">${dom}</span>`, tone: dom ? 'warn' : undefined, marks: dom ? [{ text: dom, tone: 'warn' }] : undefined },
                    { d: 0, html: '</div>' },
                  ]}
                />
              </DevTools>
            ),
            note: painted ? (
              t.at(7.9) && (
                <Note arrow="up" style={{ left: 258, top: 122 }}>
                  「處理中…」沒出現過
                </Note>
              )
            ) : (
              t.at(3.4) && (
                <Note tone="danger" arrow="down" style={{ left: 96, bottom: 6 }}>
                  DOM 已經是「處理中…」，畫面卻還沒重畫
                </Note>
              )
            ),
            code: code(SRC_PAINT, free ? 0 : done ? 4 : run ? 3 : h ? 2 : 0),
            stack,
            tasks: q && !take ? [{ id: 'e', label: 'click' }] : [],
            hot: q && !h ? 'tasks' : null,
            say: run && !free ? { text: '任務還沒結束，不能重畫', tone: 'pink' } : undefined,
          }),
          nodes: { loop: { busy: (take && !h) || (free && !painted) } },
          links: LINKS,
          flows: [
            { id: 'click', from: 'browser', to: 'tasks', token: 'task', label: 'click 事件', start: 0.8, end: 1.3 },
            { id: 'take', from: 'tasks', to: 'loop', token: 'task', start: 1.5, end: 1.85 },
            { id: 'push', from: 'loop', to: 'stack', token: 'task', start: 1.85, end: 2.2 },
            { id: 'paint', from: 'loop', to: 'browser', token: 'frame', label: '任務做完，才畫一次', start: 6.85, end: 7.5 },
          ],
          cursor: t.at(1.5) ? { to: 'you:export', hide: true } : t.at(0.25) ? { to: 'you:export', press } : { to: 'you:view' },
        }
      },
    },

    /* ───────── 6. 拆開長任務 ───────── */
    {
      id: 'yield',
      label: '拆開長任務',
      title: '把長工作切成小段，中間讓出主執行緒',
      text: (
        <>
          解法是把長工作<strong>切成小段</strong>，每做完一段就 <code>await</code> 一下，把主執行緒讓出來。每段之間 Event Loop 都能轉一圈：重畫（「處理中…」出現了）、處理排隊的點擊，再回來做下一段。真的切不開的計算，可以交給另一條執行緒：<strong>Web Worker</strong>。
        </>
      ),
      duration: 10.8,
      scene: (t) => {
        const press = t.at(0.7)
        const q = t.at(1.2)
        const take = t.at(1.3)
        const h = t.at(1.9)
        const b1 = t.at(2.3)
        const y1 = t.at(2.8)
        const paint1 = t.at(3.6)
        const take2 = t.at(3.8)
        const b2 = t.at(4.4)
        const pressAdd = t.at(4.5)
        const qAdd = t.at(5.0)
        const y2 = t.at(5.2)
        const paint2 = t.at(5.8)
        const take3 = t.at(5.9)
        const add = t.at(6.5)
        const addEnd = t.at(6.9)
        const paint3 = t.at(7.5)
        const take4 = t.at(7.6)
        const b3 = t.at(8.2)
        const fin = t.at(8.7)
        const free = t.at(9.1)
        const paint4 = t.at(9.7)
        const RESUME = { id: 'h', label: 'onclick（接著跑）' }
        const stack: Frame[] =
          h && !y1
            ? [{ id: 'h', label: 'onclick' }, ...(b1 ? [{ id: 'b', label: 'build(第 1 段)' }] : [])]
            : b2 && !y2
              ? [RESUME, { id: 'b', label: 'build(第 2 段)' }]
              : add && !addEnd
                ? [{ id: 'a', label: "onclick → add('貓窩')" }]
                : b3 && !free
                  ? [RESUME, ...(!fin ? [{ id: 'b', label: 'build(第 3 段)' }] : [])]
                  : []
        const line = free ? 0 : fin ? 7 : b3 ? 4 : addEnd ? 0 : add ? 0 : y2 ? 5 : b2 ? 4 : y1 ? 5 : b1 ? 4 : h ? 2 : 0
        const resumeChip: QItem = { id: 'r', label: '接著跑 onclick' }
        const tasks: QItem[] =
          q && !take
            ? [{ id: 'e', label: 'click' }]
            : y1 && !take2
              ? [resumeChip]
              : [...(qAdd && !take3 ? [{ id: 'c', label: 'click' }] : []), ...(y2 && !take4 ? [resumeChip] : [])]
        const status = paint4 ? <Status text="完成！" p={1} /> : paint2 ? <Status text="處理中…" p={0.66} /> : paint1 ? <Status text="處理中…" p={0.33} /> : null
        return {
          ...view({
            page: <ElShop cart={paint3 ? 1 : 0} status={status} pressed={press && !t.at(0.95) ? 'export' : pressAdd && !t.at(4.75) ? 'add' : null} />,
            note: t.at(10) && (
              <Note tone="safe" arrow="up" style={UNDER_LIVE}>
                每一小段之間，畫面有更新，點擊也有回應
              </Note>
            ),
            code: code(SRC_YIELD, line),
            stack,
            tasks,
            hot: (q && !h) || (y1 && !b2 && paint1) || (y2 && !add && paint2) || (addEnd && !b3 && paint3) ? 'tasks' : null,
            say: (y1 && !take2) || (y2 && !take3) || (addEnd && !take4) || (free && !paint4) ? { text: 'Event Loop：有空檔，先重畫', tone: 'green' } : undefined,
          }),
          nodes: { loop: { busy: (take && !h) || (y1 && !b2) || (y2 && !add) || (addEnd && !b3) || (free && !paint4) } },
          links: LINKS,
          flows: [
            { id: 'click', from: 'browser', to: 'tasks', token: 'task', label: 'click 事件', start: 0.7, end: 1.2 },
            { id: 't1', from: 'tasks', to: 'loop', token: 'task', start: 1.3, end: 1.6 },
            { id: 'p1', from: 'loop', to: 'stack', token: 'task', start: 1.6, end: 1.9 },
            { id: 'f1', from: 'loop', to: 'browser', token: 'frame', label: '畫面更新', start: 3.0, end: 3.6 },
            { id: 't2', from: 'tasks', to: 'loop', token: 'task', start: 3.8, end: 4.1 },
            { id: 'p2', from: 'loop', to: 'stack', token: 'task', label: '下一段', start: 4.1, end: 4.4 },
            { id: 'cadd', from: 'browser', to: 'tasks', token: 'task', label: 'click', start: 4.5, end: 5.0 },
            { id: 'f2', from: 'loop', to: 'browser', token: 'frame', label: '畫面更新', start: 5.3, end: 5.8 },
            { id: 't3', from: 'tasks', to: 'loop', token: 'task', start: 5.9, end: 6.2 },
            { id: 'p3', from: 'loop', to: 'stack', token: 'task', label: '先處理點擊', start: 6.2, end: 6.5 },
            { id: 'f3', from: 'loop', to: 'browser', token: 'frame', label: '畫面更新', start: 7.0, end: 7.5 },
            { id: 't4', from: 'tasks', to: 'loop', token: 'task', start: 7.6, end: 7.9 },
            { id: 'p4', from: 'loop', to: 'stack', token: 'task', label: '下一段', start: 7.9, end: 8.2 },
            { id: 'f4', from: 'loop', to: 'browser', token: 'frame', label: '畫面更新', start: 9.15, end: 9.7 },
          ],
          cursor: t.at(5.4)
            ? { to: 'you:add', hide: true }
            : t.at(3.9)
              ? { to: 'you:add', press: pressAdd }
              : t.at(1.4)
                ? { to: 'you:export', hide: true }
                : t.at(0.2)
                  ? { to: 'you:export', press }
                  : { to: 'you:view' },
        }
      },
    },

    /* ───────── 7. await fetch ───────── */
    {
      id: 'await',
      label: 'await fetch',
      title: 'await 會暫停函式，但不會卡住主執行緒',
      text: (
        <>
          網路請求也是交給瀏覽器去等。跑到 <code>await</code>，函式就<strong>先暫停、讓出堆疊</strong>，外面的程式繼續往下跑。等回應到了，「<code>await</code> 後面那一段」被排進微任務佇列，輪到它時再接著執行。<code>async/await</code> 只是把 callback 寫得像一行一行的同步程式。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const start = t.at(0.4)
        const call = t.at(0.8)
        const sent = t.at(1.1)
        const l3 = t.at(1.7)
        const paused = t.at(2.3)
        const l7 = t.at(2.8)
        const end = t.at(3.4)
        const arrived = t.at(2.7)
        const replied = t.at(4.6)
        const mq = t.at(5.5)
        const take = t.at(5.8)
        const resume = t.at(6.6)
        const back = t.at(7.0)
        const fin = t.at(7.5)
        const stack: Frame[] =
          start && !end ? [MAIN, ...(call && !paused ? [{ id: 'l', label: 'load()' }] : [])] : resume && !fin ? [{ id: 'l', label: 'load()（接著跑）' }] : []
        const line = fin ? 0 : resume ? 4 : end ? 0 : l7 ? 7 : paused ? 3 : l3 ? 3 : call ? 2 : start ? 6 : 0
        return {
          ...view({
            page: <ElShop />,
            logs: [...(sent ? [log('送出', 2)] : []), ...(l7 ? [log('先做別的', 7)] : []), ...(back ? [log('回來了 200', 4)] : [])],
            note: end && !mq && t.at(3.7) && (
              <Note tone="safe" arrow="up" style={UNDER_LIVE}>
                等回應的時候，頁面沒有被卡住
              </Note>
            ),
            code: code(SRC_FETCH, line, paused && !resume ? { 3: { tone: l7 ? undefined : 'active', val: '⏸ load() 暫停在這裡' } } : {}),
            stack,
            micro: mq && !take ? [{ id: 'l', label: '接著跑 load()' }] : [],
            hot: mq && !resume ? 'micro' : null,
          }),
          // 伺服器比計時器高：Event Loop 往下站一點，兩個名牌才不會擠在一起
          nodes: { loop: { busy: take && !resume, at: [0.46, 0.67] }, api: { busy: arrived && !replied } },
          links: LINKS,
          flows: [
            { id: 'req', from: 'stack', to: 'api', token: 'request', label: 'GET /api/stock', start: 1.8, end: 2.7 },
            { id: 'res', from: 'api', to: 'micro', token: 'response', label: '200 OK', start: 4.6, end: 5.5 },
            { id: 'tm', from: 'micro', to: 'loop', token: 'micro', start: 5.8, end: 6.2 },
            { id: 'pm', from: 'loop', to: 'stack', token: 'micro', label: '回到 await 的下一行', start: 6.2, end: 6.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：Event Loop 每一圈在做什麼',
      text: (
        <>
          一個任務 → 清空微任務 → 需要的話重畫 → 下一個任務。主執行緒只有一條，所以每個任務都要夠短；要等的事交給瀏覽器，長的計算切開或交給 Worker。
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
                  <Browser who="other" owner="你的瀏覽器" scope="you" port="browser" portY={0.93} site="shop" tab="喵喵商店" url={SHOP_URL} cookie={null}>
                    <ElShop cart={1} status={<Status text="完成！" p={1} />} />
                  </Browser>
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
                    title="Event Loop 的一圈"
                    footLabel="寫程式時"
                    foot={
                      <>
                        一個任務盡量不要超過 50 毫秒。要等的事用 <code>await</code>／callback，長的計算切成小段，或交給 Web Worker。
                      </>
                    }
                    points={[
                      <>
                        <b>只有一條主執行緒。</b>堆疊上有工作時，點擊、計時器、重畫都得等。
                      </>,
                      <>
                        <b>要等的事交給瀏覽器。</b>計時、網路都在堆疊之外進行，好了才把 callback 排進佇列。
                      </>,
                      <>
                        <b>微任務比任務優先。</b>
                        <code>then</code>／<code>await</code> 之後的程式，會比 <code>setTimeout</code> 的 callback 先跑。
                      </>,
                    ]}
                  >
                    <pre className="el-loop">
                      <b>while</b> (分頁還開著) {'{'}
                      {'\n'}  做一個任務 <em>// click、setTimeout、收到回應…</em>
                      {'\n'}  清空所有微任務 <em>// then、await 之後</em>
                      {'\n'}  需要的話，重畫 <em>// 60Hz 螢幕約每 16.7 毫秒一次</em>
                      {'\n'}
                      {'}'}
                    </pre>
                  </Recap>
                ),
              },
            ]}
          />
        ),
        nodes: { loop: {} },
        cursor: null,
      }),
    },
  ],
}
