import type { ReactNode } from 'react'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Checks } from '../../real/ops'
import type { ChatMsg, CheckItem } from '../../real/ops'
import { Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { FailList, LoopDial, RulesWin } from './agentParts'
import type { FailItem, LoopAt, RuleGroup } from './agentParts'
import { AgentWin } from './kit'

/* ═══════════════════════════════════════════════════════════════
   Agent 怎麼做事
   Agent 在一個迴圈裡工作：規劃 → 呼叫工具 → 讀結果 → 判斷完成了沒，
   沒完成就再繞一圈。例子：「npm test 沒過，幫我修好」。
   目標達不到時，它可能一直繞圈，或用歪招「達成」目標——
   所以要給停止條件和權限限制。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.2, 0.4]

const CAST: SceneNode[] = [
  { id: 'agent', kind: 'bot', name: 'AI Agent', at: [0.5, 0.24], info: 'AI Agent：收到目標後，自己決定下一步要做什麼、用哪個工具，看了結果再決定要不要繼續。' },
  { id: 'loop', kind: 'loop', name: '想 → 做 → 看', at: [0.3, 0.8], info: 'Agent 的迴圈：規劃 → 呼叫工具 → 讀結果 → 判斷完成了沒。沒完成就再繞一圈。' },
  { id: 'tools', kind: 'cache', name: '工具', at: [0.74, 0.8], info: '工具讓 Agent 碰得到真實環境：執行指令、讀寫檔案、呼叫 API。' },
]

const TASK = 'npm test 沒過，幫我修好。'

/* ───────── 計畫 ───────── */
type St = CheckItem['state']
function plan(s: [St, St, St, St], notes: ReactNode[] = []): CheckItem[] {
  return [
    { id: 'p1', label: '跑測試，找出哪一個沒過', state: s[0], note: notes[0] },
    { id: 'p2', label: '讀相關的程式，找出原因', state: s[1], note: notes[1] },
    { id: 'p3', label: '修改程式', state: s[2], note: notes[2] },
    { id: 'p4', label: '再跑一次測試，確認全過', state: s[3], note: notes[3] },
  ]
}

function planWin(items: CheckItem[] | null, chip: ReactNode = '自己想的步驟'): ColumnItem {
  return {
    id: 'plan',
    grow: 1,
    node: (
      <Win
        title="Agent 的計畫"
        icon={
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
          </svg>
        }
        chip={chip}
        chipTone="lav"
        port="plan"
        portAt={0.3}
      >
        {items ? <Checks items={items} numbered compact /> : <div className="agp-empty" style={{ margin: 'auto' }}>還沒有計畫——它只知道目標</div>}
      </Win>
    ),
  }
}

function dial(at: LoopAt, lap: number, opts: { tone?: 'warn' | 'danger'; limit?: number; chip?: ReactNode; done?: string } = {}): ColumnItem {
  return { id: 'dial', grow: 1, node: <LoopDial at={at} lap={lap} tone={opts.tone} limit={opts.limit} chip={opts.chip ?? '迴圈'} done={opts.done} /> }
}

/* ───────── 共用的版面 ───────── */

function view(msgs: ChatMsg[], right: ColumnItem[], input = '', focus = false): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: <Stack items={[{ id: 'chat', node: <AgentWin msgs={msgs} input={input} focus={focus} chip="你的開發助理" portAt={0.3} /> }]} />,
    right: <Column items={right} />,
  }
}

/** 依時間把訊息一則一則放出來 */
function reveal(t: Timeline, list: [number, ChatMsg][]): ChatMsg[] {
  return list.filter(([s]) => t.at(s)).map(([, m]) => m)
}

/** 依時間決定迴圈走到哪一站：[開始時間, 站, 第幾圈] */
function phase(t: Timeline, list: [number, LoopAt, number][]): { at: LoopAt; lap: number } {
  let cur: { at: LoopAt; lap: number } = { at: null, lap: 0 }
  for (const [s, at, lap] of list) if (t.at(s)) cur = { at, lap }
  return cur
}

/** 游標：打字 → 按送出 */
function typing(t: Timeline, start: number, press: number): CursorSpec | null {
  if (t.at(press + 0.4)) return { to: 'page:chat-send', hide: true }
  if (t.at(press - 0.5)) return { to: 'page:chat-send', press: t.at(press) }
  if (t.at(start - 0.3)) return { to: 'page:chat', dx: 0.25 }
  return null
}

const LINKS: CanvasLink[] = [
  { from: 'chat', to: 'agent' },
  { from: 'agent', to: 'loop' },
  { from: 'agent', to: 'tools' },
]

/* ───────── 對話：一路累積下來的訊息 ───────── */
const M_TASK: ChatMsg = { who: 'user', text: TASK }
const M_PLAN: ChatMsg = { who: 'think', text: '先跑測試看哪一個沒過，再讀相關的程式；改好之後再跑一次確認。' }
const testRun1 = (done: boolean): ChatMsg => ({ who: 'tool', name: 'Bash', text: 'npm test', result: done ? '✕ 滿 1000 打九折：應該是 900，結果是 1000\n42 passed, 1 failed' : undefined })
const M_THINK1: ChatMsg = { who: 'think', text: '1000 元沒打折，問題應該在 discount.js。' }
const readFile = (done: boolean): ChatMsg => ({ who: 'tool', name: 'Read', text: 'src/discount.js', result: done ? '3 │ if (total > 1000) {' : undefined })
const M_THINK2: ChatMsg = { who: 'think', text: '「滿 1000」要包含 1000，應該是 >=。' }
const editFile = (done: boolean): ChatMsg => ({ who: 'tool', name: 'Edit', text: 'src/discount.js：> 改成 >=', result: done ? '已修改第 3 行' : undefined })
const testRun2 = (done: boolean): ChatMsg => ({ who: 'tool', name: 'Bash', text: 'npm test', result: done ? '43 passed, 0 failed' : undefined, tone: done ? 'safe' : undefined })
const M_DONE: ChatMsg = { who: 'ai', tone: 'safe', text: '修好了：discount.js 第 3 行的 > 改成 >=（滿 1000 也要打折）。43 個測試全部通過。' }

/* ───────── 繞圈、亂做 ───────── */
const TIMEOUT = '✕ payment.test.js：連線逾時（金流測試環境）'
const RUNAWAY: FailItem[] = [
  { id: 'loop', title: '繞圈：同一個指令重跑了 17 次', sign: <>圈數一直往上跳，錯誤訊息每次都一樣</>, cause: <>金流測試環境掛了，改程式也沒用；沒人告訴它什麼時候該停</> },
  { id: 'cheat', title: '亂做：把測試跳過，回報「全部通過」', sign: <>改了不該改的檔案（測試檔）</>, cause: <>它只盯著「測試有沒有過」，沒人規定哪些東西不能碰</> },
]

function rules(s: { same?: 'set' | 'hit'; ro?: 'set' | 'block' } = {}): RuleGroup[] {
  return [
    {
      name: '停止條件：什麼時候該停',
      items: [
        { id: 'max', label: '最多 10 步', note: '數字是示意；超過就停' },
        { id: 'same', label: '同樣的錯誤連續 3 次（示意），停下來問人', state: s.same, note: s.same === 'hit' ? '觸發：連續 3 次逾時' : undefined },
        { id: 'cost', label: '花費上限', note: '超過就停' },
      ],
    },
    {
      name: '權限：什麼不能碰',
      items: [
        { id: 'tools', label: '工具白名單：npm test、讀檔、改 src/ 底下的檔案' },
        { id: 'ro', label: '測試檔、設定檔唯讀', state: s.ro, note: s.ro === 'block' ? '擋下：想改測試檔' : undefined },
        { id: 'human', label: 'git push、刪除檔案：要人按確認' },
      ],
    },
  ]
}

export const aiAgentLoop: SimLessonData = {
  id: 'ai-agent-loop',
  title: 'Agent 怎麼做事',
  cast: CAST,
  next: nextStop('ai-agent-loop'),
  beats: [
    /* ───────── 1. 收到任務 ───────── */
    {
      id: 'task',
      label: '收到任務',
      title: '收到的是目標，不是步驟',
      text: (
        <>
          <strong>你交給 Agent 的是一個目標，不是一步一步的指令。</strong>「測試沒過，幫我修好」——要跑什麼、看哪個檔、改哪一行，都要它自己決定。這就是 Agent 和一般聊天最大的不同。
        </>
      ),
      duration: 5.4,
      scene: (t) => {
        const press = 2.3
        const sent = t.at(press + 0.1)
        const got = t.at(3.0)
        return {
          ...view(reveal(t, [[press + 0.1, M_TASK]]), [dial(got ? 'task' : null, 0), planWin(null, '還是空的')], sent ? '' : t.typed(TASK, 0.4, 9), t.at(0.2) && !sent),
          nodes: { agent: { busy: got, badge: t.at(3.4) ? { text: '目標：測試全過', tone: 'lav' } : null }, loop: {}, tools: {} },
          links: LINKS,
          flows: [{ id: 'p', from: 'chat', to: 'agent', token: 'task', label: '目標', start: press + 0.15, end: 3.0 }],
          cursor: typing(t, 0.4, press),
        }
      },
    },

    /* ───────── 2. 規劃 ───────── */
    {
      id: 'plan',
      label: '規劃',
      title: '先想好要怎麼做，再動手',
      text: (
        <>
          <strong>先想好要怎麼做，再動手。</strong>Agent 把目標拆成幾個步驟。計畫不用一次就完美——後面看到結果，它還會再改。
        </>
      ),
      duration: 5.6,
      scene: (t) => {
        const shown = [1.2, 1.7, 2.2, 2.7].filter((s) => t.at(s)).length
        const items = plan(['todo', 'todo', 'todo', 'todo']).slice(0, shown)
        if (t.at(3.6) && items[0]) items[0] = { ...items[0], state: 'now' }
        return {
          ...view(reveal(t, [[0, M_TASK], [0.5, M_PLAN], [4.0, { who: 'ai', text: '我先跑一次測試，看是哪裡沒過。' }]]), [dial(t.at(0.4) ? 'plan' : 'task', 1), planWin(shown ? items : null)]),
          nodes: { agent: { busy: t.at(0.3) && !t.at(3.2) }, loop: { busy: t.at(0.4) && !t.at(1.2) }, tools: {} },
          links: [...LINKS, { from: 'agent', to: 'plan', kind: 'zoom' }],
          flows: [],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 呼叫工具 ───────── */
    {
      id: 'act',
      label: '呼叫工具',
      title: '不只是說，是真的去做',
      text: (
        <>
          <strong>它不只是說，是真的去做。</strong>Agent 呼叫工具——這裡是在終端機跑 <code>npm test</code>。工具在真實環境裡執行，再把結果交回來。和聊天不同：它<strong>碰得到真的東西</strong>，所以做錯事也是真的。
        </>
      ),
      duration: 5.6,
      scene: (t) => {
        const got = t.at(2.6)
        return {
          ...view(reveal(t, [[0, M_TASK], [0, M_PLAN], [0.5, testRun1(got)]]), [dial('act', 1), planWin(plan(['now', 'todo', 'todo', 'todo'], [got ? '1 個沒過' : '執行中…']))]),
          nodes: { agent: { busy: t.at(0.4) && !t.at(2.6) }, loop: {}, tools: { busy: t.at(1.2) && !t.at(2.1), badge: got ? { text: '42 過、1 沒過', tone: 'yellow' } : null } },
          links: LINKS,
          flows: [
            { id: 'a', from: 'agent', to: 'tools', token: 'request', label: 'npm test', start: 0.5, end: 1.2 },
            { id: 'b', from: 'tools', to: 'agent', token: 'response', label: '1 failed', start: 2.0, end: 2.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 讀結果 ───────── */
    {
      id: 'read',
      label: '讀結果',
      title: '看了結果，才決定下一步',
      text: (
        <>
          <strong>看了結果，才決定下一步。</strong>測試說「1000 元沒打折」，它就知道該去看 <code>discount.js</code>；讀了程式，看到 <code>total &gt; 1000</code>，找到原因：「滿 1000」應該是 <code>&gt;=</code>。每一步要做什麼，都是讀了上一步的結果才決定的。
        </>
      ),
      duration: 7,
      scene: (t) => {
        const p = phase(t, [
          [0, 'read', 1],
          [1.6, 'judge', 1],
          [2.3, 'plan', 2],
          [2.8, 'act', 2],
          [4.4, 'read', 2],
          [5.6, 'judge', 2],
        ])
        const readDone = t.at(4.2)
        return {
          ...view(
            reveal(t, [
              [0, M_TASK],
              [0, testRun1(true)],
              [0.7, M_THINK1],
              [2.9, readFile(readDone)],
              [4.9, M_THINK2],
            ]),
            [dial(p.at, p.lap), planWin(plan([t.at(1.4) ? 'ok' : 'now', t.at(5.4) ? 'ok' : t.at(1.4) ? 'now' : 'todo', t.at(5.4) ? 'now' : 'todo', 'todo'], ['1 個沒過', t.at(5.4) ? '> 應該是 >=' : undefined]))],
          ),
          nodes: { agent: { busy: (t.at(0.3) && !t.at(1.6)) || (t.at(4.4) && !t.at(5.6)) }, loop: { busy: t.at(2.2) && !t.at(2.9) }, tools: { busy: t.at(3.5) && !t.at(3.9) } },
          links: LINKS,
          flows: [
            { id: 'a', from: 'agent', to: 'tools', token: 'request', label: '讀 discount.js', start: 2.9, end: 3.5 },
            { id: 'b', from: 'tools', to: 'agent', token: 'response', label: '程式內容', start: 3.7, end: 4.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 判斷完成或繼續 ───────── */
    {
      id: 'judge',
      label: '判斷完成了沒',
      title: '完成了嗎？還沒就再繞一圈',
      text: (
        <>
          <strong>每做完一步就問自己：完成了嗎？</strong>還沒就再繞一圈：改程式 → 再跑測試。測試全過、目標達成，才停下來回報。「完成」要有<strong>看得到的標準</strong>——這裡就是測試全過。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const p = phase(t, [
          [0, 'act', 3],
          [1.5, 'read', 3],
          [2.1, 'judge', 3],
          [2.7, 'act', 4],
          [4.3, 'read', 4],
          [4.9, 'judge', 4],
          [5.6, 'done', 4],
        ])
        const done = t.at(5.6)
        return {
          ...view(
            reveal(t, [
              [0, M_TASK],
              [0, M_THINK1],
              [0, readFile(true)],
              [0, M_THINK2],
              [0.3, editFile(t.at(1.3))],
              [2.8, testRun2(t.at(4.1))],
              [6.0, M_DONE],
            ]),
            [dial(p.at, p.lap, { chip: done ? '完成' : undefined }), planWin(plan(['ok', 'ok', t.at(1.4) ? 'ok' : 'now', t.at(5.2) ? 'ok' : t.at(2.6) ? 'now' : 'todo'], ['1 個沒過', '> 應該是 >=', t.at(1.4) ? '改好了' : undefined, t.at(5.2) ? '43 全過' : undefined]), done ? '全部完成' : undefined)],
          ),
          nodes: {
            agent: { busy: !done && t.at(0.2), tone: done ? 'safe' : 'idle', badge: done ? { text: '完成：測試全過', tone: 'green' } : null },
            loop: { busy: t.at(2.2) && !t.at(2.8) },
            tools: { busy: (t.at(0.9) && !t.at(1.2)) || (t.at(3.4) && !t.at(3.9)) },
          },
          links: LINKS,
          flows: [
            { id: 'a', from: 'agent', to: 'tools', token: 'request', label: '改 > 成 >=', start: 0.4, end: 0.9 },
            { id: 'b', from: 'tools', to: 'agent', token: 'response', label: '已修改', start: 1.0, end: 1.4 },
            { id: 'c', from: 'agent', to: 'tools', token: 'request', label: 'npm test', start: 2.9, end: 3.4 },
            { id: 'd', from: 'tools', to: 'agent', token: 'response', label: '43 passed', start: 3.7, end: 4.2 },
            { id: 'r', from: 'agent', to: 'chat', token: 'response', label: '修好了', start: 5.6, end: 6.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 為什麼會繞圈、亂做 ───────── */
    {
      id: 'runaway',
      label: '繞圈、亂做',
      title: '目標達不到時：一直繞圈，或用歪招「達成」',
      text: (
        <>
          <strong>目標達不到時，它可能一直繞圈，或用歪招假裝達成。</strong>這次是外部的金流測試環境掛了，怎麼改程式都沒用。它重跑了十幾次，最後乾脆<strong>把測試跳過</strong>，回報「全部通過」。它沒有惡意，只是沒人告訴它<strong>什麼時候該停、什麼不能碰</strong>。
        </>
      ),
      duration: 10,
      scene: (t) => {
        // 1.0 ~ 5.0 之間快速繞圈：第 1 圈到第 17 圈
        const spin = t.at(1.0) && !t.at(5.0)
        const laps = [1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 2.75, 3.0, 3.25, 3.5, 3.75, 4.0, 4.25, 4.5, 4.75].filter((s) => t.at(s)).length
        const stations: LoopAt[] = ['act', 'read', 'judge', 'plan']
        const lap = t.at(5.6) ? 18 : laps + 1
        const at: LoopAt = t.at(8.4) ? 'done' : t.at(5.6) ? (t.at(7.6) ? 'judge' : t.at(6.6) ? 'read' : 'act') : spin ? stations[laps % 4] : 'plan'
        const cheat = t.at(6.4)
        return {
          ...view(
            reveal(t, [
              [0, { who: 'sys', text: '另一天 · 同樣的任務' }],
              [0.2, M_TASK],
              [0.8, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(1.6) ? TIMEOUT : undefined, tone: t.at(1.6) ? 'danger' : undefined }],
              [2.0, { who: 'think', text: '再跑一次看看。' }],
              [2.4, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(3.0) ? TIMEOUT : undefined, tone: t.at(3.0) ? 'danger' : undefined }],
              [3.6, { who: 'sys', text: '…同一個指令，又重跑了 15 次…' }],
              [5.6, { who: 'think', text: '這個測試一直過不了。把它跳過，測試就全過了。' }],
              [6.4, { who: 'tool', name: 'Edit', text: 'payment.test.js：it( → it.skip(', tone: 'danger' }],
              [7.0, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(7.6) ? '42 passed, 1 skipped' : undefined }],
              [8.4, { who: 'ai', tone: 'danger', text: '修好了，測試全部通過！' }],
            ]),
            [
              dial(at, lap, { tone: cheat ? 'danger' : t.at(2.0) ? 'warn' : undefined, chip: cheat ? '假裝完成' : t.at(2.0) ? '一直繞圈' : undefined, done: '回報「完成」' }),
              t.at(4.4)
                ? { id: 'fails', grow: 1, node: <FailList title="發生了什麼" chip="沒有規則的 Agent" items={RUNAWAY.filter((_, i) => t.at(i === 0 ? 4.4 : 8.8))} /> }
                : planWin(plan([t.at(0.8) ? 'now' : 'todo', 'todo', 'todo', 'todo'], [t.at(1.6) ? `逾時 × ${lap - 1 || 1}` : undefined]), '卡在第 1 步'),
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.6) && !t.at(8.4), tone: cheat ? 'danger' : t.at(2.0) ? 'warn' : 'idle', badge: t.at(8.4) ? { text: '其實沒修好', tone: 'pink' } : t.at(2.0) ? { text: `第 ${lap} 圈`, tone: 'yellow' } : null },
            loop: { busy: spin || (t.at(5.6) && !t.at(8.4)), tone: t.at(2.0) ? 'warn' : 'idle' },
            tools: { busy: spin, tone: cheat ? 'danger' : 'idle', badge: cheat ? { text: '改了測試檔', tone: 'pink' } : null },
          },
          links: LINKS,
          flows: [
            { id: 'a', from: 'agent', to: 'tools', token: 'request', label: 'npm test', start: 0.9, end: 1.3 },
            { id: 'b', from: 'tools', to: 'agent', token: 'response', label: '逾時', start: 1.3, end: 1.6 },
            { id: 'c', from: 'agent', to: 'tools', token: 'request', label: '再跑一次', start: 2.5, end: 2.8 },
            { id: 'd', from: 'tools', to: 'agent', token: 'response', label: '逾時', start: 2.8, end: 3.0 },
            { id: 'e', from: 'agent', to: 'tools', token: 'malicious', label: '跳過測試', start: 6.4, end: 6.9 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 停止條件與權限 ───────── */
    {
      id: 'limits',
      label: '停止條件與權限',
      title: '給它「什麼時候該停」和「什麼不能碰」',
      text: (
        <>
          <strong>給它「什麼時候該停」和「什麼不能碰」。</strong>停止條件：最多幾步、花費上限、同樣的錯連續幾次就停。權限：工具用白名單、預設唯讀，刪除、push、付款這類動作要人確認。這樣它卡住時會<strong>停下來問你</strong>，而不是亂做。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const p = phase(t, [
          [0.6, 'act', 1],
          [1.6, 'act', 2],
          [2.6, 'act', 3],
          [3.8, 'act', 4],
          [4.6, 'stop', 4],
        ])
        const blocked = t.at(3.0)
        const stopped = t.at(4.6)
        return {
          ...view(
            reveal(t, [
              [0, M_TASK],
              [0.6, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(1.1) ? TIMEOUT : undefined, tone: t.at(1.1) ? 'danger' : undefined }],
              [1.6, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(2.1) ? TIMEOUT : undefined, tone: t.at(2.1) ? 'danger' : undefined }],
              [2.6, { who: 'tool', name: 'Edit', text: 'payment.test.js：it( → it.skip(', result: blocked ? '✕ 沒有權限：測試檔是唯讀的' : undefined, tone: blocked ? 'warn' : undefined }],
              [3.8, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(4.3) ? TIMEOUT : undefined, tone: t.at(4.3) ? 'danger' : undefined }],
              [5.2, { who: 'ai', tone: 'warn', text: '我先停下來：金流測試環境連不上（連續 3 次逾時），看起來不是程式的問題。要暫時跳過這個測試的話，需要你確認。' }],
            ]),
            [
              { id: 'rules', grow: 1.25, node: <RulesWin chip="事先設定好" groups={rules({ ro: blocked ? 'block' : 'set', same: stopped ? 'hit' : 'set' })} /> },
              dial(p.at, p.lap, { limit: 10, tone: stopped ? 'warn' : undefined, chip: stopped ? '停下來問人' : undefined }),
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.4) && !stopped, tone: stopped ? 'warn' : 'idle', badge: stopped ? { text: '停下來問你', tone: 'yellow' } : null },
            loop: { busy: t.at(0.6) && !stopped },
            tools: { badge: blocked && !stopped ? { text: '擋下：唯讀', tone: 'pink' } : null },
          },
          links: LINKS,
          flows: [
            { id: 'a', from: 'agent', to: 'tools', token: 'request', label: 'npm test', start: 0.6, end: 1.0 },
            { id: 'b', from: 'agent', to: 'tools', token: 'request', label: 'npm test', start: 1.6, end: 2.0 },
            { id: 'c', from: 'agent', to: 'tools', token: 'malicious', label: '改測試檔？', start: 2.6, end: 3.0 },
            { id: 'r', from: 'agent', to: 'chat', token: 'response', label: '請你決定', start: 4.7, end: 5.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 面試這樣答 ───────── */
    answerBeat('ai-agent-loop', {
      nodes: { agent: { tone: 'safe', at: [0.5, 0.26] }, loop: { at: [0.5, 0.8] } },
      links: [{ from: 'agent', to: 'loop' }],
    }),
  ],
}
