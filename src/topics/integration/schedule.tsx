import type { ReactNode } from 'react'
import { IconDatabase } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import type { UrlPart } from '../../real/Browser'
import { AppPage, Checks, Kv, Logs, Tag } from '../../real/ops'
import type { CheckItem, KvRow, LogLine } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import type { DbRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import { answerBeat } from '../interview/beat'
import { CodeWin, IntBrowser, LogWin, TimeAxis } from './kit'
import type { AxisEvent, AxisSpan } from './kit'
import { codeRows, logsAt } from './rows'

/* ═══════════════════════════════════════════════════════════════
   排程、重試與補跑
   情境：一個每天早上收集資料的服務——06:00 從三個外部來源抓資料、存進資料庫。
   先看正常的一天，再看它一定會遇到的狀況：某個來源壞了、服務晚開機、重跑了兩次；
   最後看「執行紀錄」：出事的時候查得到。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.41, 0.2, 0.39]

const CAST: SceneNode[] = [
  { id: 'timer', kind: 'timer', name: '每天 06:00', at: [0.24, 0.16], info: '排程：時間到了就叫醒收集服務。它只負責「叫」，不知道上一次有沒有成功。' },
  { id: 'job', kind: 'server', name: '收集服務', at: [0.3, 0.6], info: '真正做事的程式：一個一個來源去抓資料、存進資料庫，並留下執行紀錄。' },
  { id: 'src', kind: 'server', name: '外部來源 ×3', at: [0.76, 0.26], info: 'news-api、blog-rss、forum-api：別人的系統，隨時可能變慢或壞掉。' },
  { id: 'db', kind: 'database', name: '資料庫', at: [0.74, 0.82], info: '收集到的資料，以及每一次執行的紀錄。' },
]

const LINKS: CanvasLink[] = [
  { from: 'timer', to: 'job' },
  { from: 'job', to: 'src' },
  { from: 'job', to: 'db' },
  { from: 'code', to: 'job', kind: 'zoom' },
]

/* ───────── 原始碼 ───────── */

const CRON_SRC = [
  '# 每天早上 6 點收集資料',
  'schedule: "0 6 * * *"    # 分 時 日 月 星期',
  'timezone: Asia/Taipei',
  'sources:',
  '  - news-api',
  '  - blog-rss',
  '  - forum-api',
]

const LOOP_SRC = [
  'for (const src of sources) {',
  '  try {',
  '    const items = await fetchFrom(src)',
  '    await saveAll(items)',
  '    ok.push(src.name)',
  '  } catch (err) {',
  '    failed.push(src.name)   // 記下來，等一下重試',
  '    log.error(src.name, err.message)',
  '  }',
  '}',
]

const RETRY_SRC = [
  'retry:',
  '  interval: 30m      # 每 30 分鐘',
  '  max: 3             # 最多 3 次',
  '  only: failed       # 只重跑失敗的來源',
  'on_give_up:',
  '  notify: "#data-alerts"   # 3 次都失敗：通知負責人',
]

const START_SRC = [
  '// 服務啟動時：今天跑過了嗎？',
  'onStart(async () => {',
  '  const run = await runs.findOne({ date: today() })',
  '  if (!run) {',
  "    log.warn('今天的排程沒跑到，補跑')",
  "    await runDaily({ reason: '補跑' })",
  '  }',
  '})',
]

const INSERT_SRC = ['-- 每一筆都直接新增', 'INSERT INTO items (source, item_id, title)', 'VALUES (?, ?, ?)']
const UPSERT_SRC = [
  '-- 前提：UNIQUE (source, item_id)；同一筆就更新',
  'INSERT INTO items (source, item_id, title)',
  'VALUES (?, ?, ?)',
  'ON CONFLICT (source, item_id)',
  'DO UPDATE SET title = excluded.title',
]

/* ───────── 共用的版面 ───────── */

function view(code: { title: string; rows: ReturnType<typeof codeRows>; lang?: 'yaml' | 'js' | 'sql' }, logs: LogLine[], right: ColumnItem[], codeGrow = 1): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: (
      <Column
        items={[
          { id: 'code', grow: codeGrow, node: <CodeWin title={code.title} chip="收集服務" rows={code.rows} lang={code.lang ?? 'js'} port="code" /> },
          { id: 'logs', grow: 0.85, node: <LogWin lines={logs} chip="收集服務" /> },
        ]}
      />
    ),
    right: <Column items={right} />,
  }
}

/** 一天的時間軸：from 點到 to 點 */
function dayAxis(from: number, to: number) {
  const X = (h: number, m = 0) => (h + m / 60 - from) / (to - from)
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => ({ at: i / (to - from), label: `${String(from + i).padStart(2, '0')}:00` }))
  return { X, ticks }
}

function axisWin(id: string, title: ReactNode, events: AxisEvent[], spans: AxisSpan[], range: [number, number], grow = 0.62, chip: ReactNode = '今天'): ColumnItem {
  const { ticks } = dayAxis(range[0], range[1])
  return {
    id,
    grow,
    node: (
      <Win title={title} chip={chip} chipTone="yellow" port="axis" portAt={0.4}>
        <TimeAxis ticks={ticks} events={events} spans={spans} />
      </Win>
    ),
  }
}

function sourceChecks(states: Record<string, { state: CheckItem['state']; note?: ReactNode; desc?: ReactNode }>): CheckItem[] {
  return [
    { id: 'news', label: 'news-api', ...states.news },
    { id: 'blog', label: 'blog-rss', ...states.blog },
    { id: 'forum', label: 'forum-api', ...states.forum },
  ]
}

const SAMPLE = [
  ['news-api', 'n-881', '新模型發布摘要'],
  ['blog-rss', 'b-120', '開源工具更新'],
  ['forum-api', 'f-077', '社群熱門討論'],
]

export const intSchedule: SimLessonData = {
  id: 'int-schedule',
  title: '排程、重試與補跑',
  cast: CAST,
  next: nextStop('int-schedule'),
  beats: [
    /* ───────── 1. 每天定時執行 ───────── */
    {
      id: 'daily',
      label: '每天定時跑',
      title: '每天定時執行：時間到了，自己去抓、自己存',
      text: (
        <>
          <strong>設好時間，它每天自己跑。</strong>早上 6 點，排程叫醒收集服務：一個一個來源去抓資料、存進資料庫。<code>0 6 * * *</code> 是 cron 的寫法（分、時、日、月、星期）；記得寫清楚<strong>時區</strong>，不然主機在 UTC 時區，會變成台灣下午 2 點才跑。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const fire = t.at(0.6)
        const s = [2.0, 3.1, 4.2].map((x) => t.at(x))
        const done = t.at(5.2)
        const { X } = dayAxis(5, 8)
        return {
          ...view(
            { title: 'jobs.yaml', rows: codeRows(CRON_SRC, fire && !done ? [2, 3] : []), lang: 'yaml' },
            logsAt(t, [
              [0.6, { ts: '06:00:00', lv: 'INFO', text: '排程觸發：run #131' }],
              [2.0, { ts: '06:00:03', lv: 'OK', text: 'news-api  42 筆' }],
              [3.1, { ts: '06:00:05', lv: 'OK', text: 'blog-rss  18 筆' }],
              [4.2, { ts: '06:00:08', lv: 'OK', text: 'forum-api 25 筆' }],
              [5.2, { ts: '06:00:09', lv: 'OK', text: '完成：共 85 筆，耗時 9 秒', tone: 'safe' }],
            ]),
            [
              axisWin('axis', '今天的排程', fire ? [{ id: 'r', at: X(6), label: '06:00 執行', sub: done ? '成功 85 筆' : '執行中…', state: done ? 'ok' : 'now' }] : [], [], [5, 8]),
              {
                id: 'src',
                grow: 0.9,
                node: (
                  <Win title="三個來源" chip={done ? '全部成功' : '…'} chipTone={done ? 'green' : 'yellow'} port="srcwin" portAt={0.3}>
                    <Checks
                      compact
                      items={sourceChecks({
                        news: { state: s[0] ? 'ok' : fire ? 'now' : 'todo', note: s[0] ? '42 筆' : undefined },
                        blog: { state: s[1] ? 'ok' : s[0] ? 'now' : 'todo', note: s[1] ? '18 筆' : undefined },
                        forum: { state: s[2] ? 'ok' : s[1] ? 'now' : 'todo', note: s[2] ? '25 筆' : undefined },
                      })}
                    />
                  </Win>
                ),
              },
            ],
            0.85,
          ),
          nodes: {
            timer: { busy: fire && !t.at(1.2), badge: fire ? { text: '06:00 到了', tone: 'yellow' } : null },
            job: { busy: fire && !done, tone: done ? 'safe' : 'idle' },
            src: { busy: fire && !s[2] },
            db: { badge: done ? { text: '+85 筆', tone: 'green' } : null },
          },
          links: [...LINKS, { from: 'src', to: 'srcwin', kind: 'zoom' }],
          flows: [
            { id: 'go', from: 'timer', to: 'job', token: 'task', label: '06:00 開始', start: 0.6, end: 1.1 },
            { id: 'q1', from: 'job', to: 'src', token: 'request', label: 'news-api', start: 1.3, end: 1.7 },
            { id: 'a1', from: 'src', to: 'job', token: 'response', label: '42 筆', start: 1.7, end: 2.0 },
            { id: 'q2', from: 'job', to: 'src', token: 'request', label: 'blog-rss', start: 2.4, end: 2.8 },
            { id: 'a2', from: 'src', to: 'job', token: 'response', label: '18 筆', start: 2.8, end: 3.1 },
            { id: 'q3', from: 'job', to: 'src', token: 'request', label: 'forum-api', start: 3.5, end: 3.9 },
            { id: 'a3', from: 'src', to: 'job', token: 'response', label: '25 筆', start: 3.9, end: 4.2 },
            { id: 'w', from: 'job', to: 'db', token: 'safe', label: '寫入 85 筆', start: 4.5, end: 5.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 某個來源失敗 ───────── */
    {
      id: 'fail',
      label: '某來源失敗',
      title: '某個來源失敗：成功的先存，壞掉的記下來',
      text: (
        <>
          <strong>三個來源壞了一個，不要整批放棄。</strong>每個來源<strong>分開處理</strong>：news、blog 成功的 60 筆先存好；forum-api 回 <code>503</code>，就把它記進「失敗清單」，等一下只重跑它。整批包在一起的寫法，一個出錯，三個都要重來。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const s1 = t.at(1.6)
        const s2 = t.at(2.7)
        const f = t.at(3.9)
        const saved = t.at(5.0)
        const cmp = t.at(5.8)
        const active = f ? [6, 7, 8] : t.at(0.4) ? [3, 4, 5] : []
        const cmpRows: KvRow[] = [
          { k: '整批包在一起', v: '一個失敗 → 0 筆，三個都要重跑', tone: 'danger', note: '✕' },
          { k: '一個一個處理', v: '先存 60 筆，只重跑 forum-api', tone: 'safe', note: '✓' },
        ]
        return {
          ...view(
            { title: 'collect.js', rows: codeRows(LOOP_SRC, active) },
            logsAt(t, [
              [0.4, { ts: '06:00:00', lv: 'INFO', text: '排程觸發：run #132' }],
              [1.6, { ts: '06:00:03', lv: 'OK', text: 'news-api  42 筆' }],
              [2.7, { ts: '06:00:05', lv: 'OK', text: 'blog-rss  18 筆' }],
              [3.9, { ts: '06:00:35', lv: 'ERROR', text: 'forum-api 503 Service Unavailable', tone: 'danger' }],
              [5.0, { ts: '06:00:35', lv: 'WARN', text: '已存 60 筆；失敗：forum-api → 30 分鐘後重試' }],
            ]),
            [
              {
                id: 'src',
                grow: 1,
                node: (
                  <Win title="三個來源" chip={f ? '1 個失敗' : '…'} chipTone={f ? 'pink' : 'yellow'} port="srcwin" portAt={0.3}>
                    <Checks
                      items={sourceChecks({
                        news: { state: s1 ? 'ok' : t.at(0.4) ? 'now' : 'todo', note: s1 ? '42 筆 · 已存' : undefined },
                        blog: { state: s2 ? 'ok' : s1 ? 'now' : 'todo', note: s2 ? '18 筆 · 已存' : undefined },
                        forum: { state: f ? 'bad' : s2 ? 'now' : 'todo', note: f ? '503' : undefined, desc: saved ? '記進失敗清單：30 分鐘後只重跑它' : undefined },
                      })}
                    />
                  </Win>
                ),
              },
              ...(cmp
                ? [
                    {
                      id: 'cmp',
                      grow: 0.6,
                      node: (
                        <Win title="兩種寫法的差別" chip="同一個失敗" chipTone="yellow">
                          <div style={{ padding: '6px 10px' }}>
                            <Kv rows={cmpRows} />
                          </div>
                        </Win>
                      ),
                    },
                  ]
                : []),
            ],
            1.3,
          ),
          nodes: {
            timer: {},
            job: { busy: t.at(0.4) && !saved, tone: f ? 'warn' : 'idle', badge: saved ? { text: '失敗清單：forum-api', tone: 'yellow' } : null },
            src: { tone: f ? 'danger' : 'idle', badge: f ? { text: 'forum-api 503', tone: 'pink' } : null },
            db: { badge: saved ? { text: '+60 筆', tone: 'green' } : null },
          },
          links: [...LINKS, { from: 'src', to: 'srcwin', kind: 'zoom' }],
          flows: [
            { id: 'go', from: 'timer', to: 'job', token: 'task', label: '06:00', start: 0.4, end: 0.8 },
            { id: 'q1', from: 'job', to: 'src', token: 'request', label: 'news-api', start: 1.0, end: 1.3 },
            { id: 'a1', from: 'src', to: 'job', token: 'response', label: '42 筆', start: 1.3, end: 1.6 },
            { id: 'q2', from: 'job', to: 'src', token: 'request', label: 'blog-rss', start: 2.1, end: 2.4 },
            { id: 'a2', from: 'src', to: 'job', token: 'response', label: '18 筆', start: 2.4, end: 2.7 },
            { id: 'q3', from: 'job', to: 'src', token: 'request', label: 'forum-api', start: 3.1, end: 3.5 },
            { id: 'a3', from: 'src', to: 'job', token: 'malicious', label: '503', start: 3.5, end: 3.9 },
            { id: 'w', from: 'job', to: 'db', token: 'safe', label: '先存 60 筆', start: 4.3, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 每 30 分鐘重試，最多 3 次 ───────── */
    {
      id: 'retry',
      label: '重試 3 次',
      title: '每 30 分鐘重試一次，最多 3 次；還不行就通知人',
      text: (
        <>
          <strong>失敗的那一個，隔一段時間再試；試幾次就停。</strong>對方暫時壞掉，通常過一陣子就好：每 30 分鐘只重跑 forum-api，最多 3 次。這次第 2 次就成功了；如果 3 次都失敗，就<strong>停下來、通知負責人</strong>，不要無限重試，也不要默默放棄。
        </>
      ),
      duration: 9.0,
      scene: (t) => {
        const { X } = dayAxis(6, 8)
        const r1 = t.at(1.4)
        const r1e = t.at(2.2)
        const r2 = t.at(3.6)
        const r2e = t.at(4.4)
        const ghost = t.at(5.4)
        const events: AxisEvent[] = [
          { id: 'f', at: X(6), label: '06:00', sub: 'forum 503', state: 'bad' },
          ...(r1 ? [{ id: 'r1', at: X(6, 30), label: '重試 1/3', sub: r1e ? '還是 503' : '執行中…', state: r1e ? ('bad' as const) : ('now' as const) }] : []),
          ...(r2 ? [{ id: 'r2', at: X(7), label: '重試 2/3', sub: r2e ? '成功 25 筆' : '執行中…', state: r2e ? ('ok' as const) : ('now' as const) }] : []),
          ...(ghost ? [{ id: 'r3', at: X(7, 30), label: '重試 3/3', sub: '用不到了', state: 'skip' as const }] : []),
        ]
        const spans: AxisSpan[] = [
          { id: 'w1', from: X(6, 1), to: X(6, 29), label: '等 30 分鐘', tone: 'wait' },
          ...(r1e ? [{ id: 'w2', from: X(6, 31), to: X(6, 59), label: '等 30 分鐘', tone: 'wait' as const }] : []),
        ]
        const giveUp: CheckItem[] = [
          { id: '1', label: '停止重試', desc: '對方可能壞很久，一直打只會增加它的負擔', state: ghost ? 'warn' : 'todo' },
          { id: '2', label: '通知負責人', desc: '訊息附上來源、錯誤碼、重試了幾次', state: ghost ? 'warn' : 'todo' },
          { id: '3', label: '明天照常執行', desc: '成功的資料已經存好；缺的那一份可以手動補跑', state: ghost ? 'warn' : 'todo' },
        ]
        return {
          ...view(
            { title: 'jobs.yaml', rows: codeRows(RETRY_SRC, ghost ? [5, 6] : t.at(0.4) ? [2, 3, 4] : []), lang: 'yaml' },
            logsAt(t, [
              [0.3, { ts: '06:00:35', lv: 'WARN', text: '失敗：forum-api → 06:30 重試' }],
              [2.2, { ts: '06:30:02', lv: 'WARN', text: '重試 1/3 forum-api 503 → 07:00 再試' }],
              [4.4, { ts: '07:00:04', lv: 'OK', text: '重試 2/3 forum-api 25 筆', tone: 'safe' }],
              [4.9, { ts: '07:00:04', lv: 'OK', text: 'run #132 完成：85 筆（重試 2 次）' }],
            ]),
            [
              axisWin('axis', 'forum-api 的重試', events, spans, [6, 8], 0.7),
              {
                id: 'give',
                grow: 0.95,
                node: (
                  <Win title="如果 3 次都失敗（這次沒用到）" chip="要有上限" chipTone="pink">
                    <Checks items={giveUp} compact />
                  </Win>
                ),
              },
            ],
            0.75,
          ),
          nodes: {
            timer: { busy: (r1 && !r1e) || (r2 && !r2e), badge: r2e ? null : r1 ? { text: '30 分鐘後', tone: 'yellow' } : null },
            job: { busy: (r1 && !r1e) || (r2 && !r2e), tone: r2e ? 'safe' : 'warn' },
            src: { tone: r2e ? 'safe' : 'danger', badge: r2e ? { text: '恢復了', tone: 'green' } : { text: 'forum-api 503', tone: 'pink' } },
            db: { badge: r2e ? { text: '+25 筆（補齊）', tone: 'green' } : null },
          },
          links: [...LINKS, { from: 'timer', to: 'axis', kind: 'zoom' }],
          flows: [
            { id: 'q1', from: 'job', to: 'src', token: 'request', label: '重試 1/3', start: 1.5, end: 1.9 },
            { id: 'a1', from: 'src', to: 'job', token: 'malicious', label: '503', start: 1.9, end: 2.2 },
            { id: 'q2', from: 'job', to: 'src', token: 'request', label: '重試 2/3', start: 3.7, end: 4.1 },
            { id: 'a2', from: 'src', to: 'job', token: 'response', label: '25 筆', start: 4.1, end: 4.4 },
            { id: 'w', from: 'job', to: 'db', token: 'safe', label: '補存 25 筆', start: 4.5, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 服務晚啟動也補跑 ───────── */
    {
      id: 'catchup',
      label: '晚啟動補跑',
      title: '服務晚啟動：一開機就檢查「今天跑過沒」，沒有就補跑',
      text: (
        <>
          <strong>06:00 那一刻服務沒在跑，排程就錯過了——所以啟動時要自己檢查。</strong>主機半夜更新重開機，服務 08:10 才起來。排程只會在 06:00 叫一次，錯過就沒了（一般的 cron 是這樣；systemd timer 設 <code>Persistent=true</code> 才會在開機後補跑）；所以服務一啟動，先查<strong>今天有沒有執行紀錄</strong>，沒有就立刻補跑。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const { X } = dayAxis(5, 9)
        const missed = t.at(0.6)
        const up = t.at(2.2)
        const check = t.at(3.0)
        const run = t.at(3.9)
        const done = t.at(5.8)
        const events: AxisEvent[] = [
          ...(missed ? [{ id: 'm', at: X(6), label: '06:00 排程', sub: '服務沒在跑：錯過', state: 'skip' as const }] : []),
          ...(up ? [{ id: 'u', at: X(8, 10), label: '08:10 啟動', sub: done ? '補跑成功 85 筆' : run ? '補跑中…' : '今天跑過了嗎？', state: done ? ('ok' as const) : ('now' as const) }] : []),
        ]
        const spans: AxisSpan[] = [{ id: 'd', from: X(5, 40), to: X(8, 10), label: '主機更新、重開機：服務沒在跑', tone: 'down' }]
        const rows: DbRow[] = [
          { cells: ['#130', '12/10 06:00', '排程', '成功 82 筆'] },
          ...(done ? [{ cells: ['#131', '12/11 08:10', <b key="r">補跑</b>, '成功 85 筆'], tone: 'safe' as const, fresh: true }] : []),
        ]
        return {
          ...view(
            { title: 'collect.js', rows: codeRows(START_SRC, run ? [5, 6] : check ? [3, 4] : up ? [2] : []) },
            logsAt(t, [
              [2.2, { ts: '08:10:02', lv: 'INFO', text: '收集服務啟動' }],
              [3.0, { ts: '08:10:02', lv: 'WARN', text: '找不到 12/11 的執行紀錄 → 補跑' }],
              [3.9, { ts: '08:10:02', lv: 'INFO', text: 'run #131（補跑）開始' }],
              [5.8, { ts: '08:10:11', lv: 'OK', text: '補跑完成：85 筆', tone: 'safe' }],
            ]),
            [
              axisWin('axis', '今天發生了什麼', events, spans, [5, 9], 0.75),
              {
                id: 'runs',
                grow: 0.7,
                node: (
                  <Win title="執行紀錄（runs）" icon={<IconDatabase size={14} />} chip={check && !done ? '今天：沒有紀錄' : '查得到'} chipTone={check && !done ? 'pink' : 'lav'} port="runs" portAt={0.3}>
                    <DataTable cols={['run', '時間', '原因', '結果']} widths={['16%', '30%', '20%', '34%']} rows={rows} compact />
                  </Win>
                ),
              },
            ],
            0.95,
          ),
          nodes: {
            timer: { tone: missed && !up ? 'warn' : 'idle', badge: missed ? { text: '06:00 錯過了', tone: 'yellow' } : null },
            job: { tone: up ? (done ? 'safe' : 'idle') : 'warn', busy: run && !done, badge: up ? (check && !done ? { text: '今天還沒跑 → 補跑', tone: 'yellow' } : null) : { text: '還沒啟動', tone: 'yellow' } },
            src: { busy: run && !done },
            db: { busy: check && !run, badge: done ? { text: '+85 筆', tone: 'green' } : null },
          },
          links: [...LINKS, { from: 'db', to: 'runs', kind: 'zoom' }],
          flows: [
            { id: 'c', from: 'job', to: 'db', token: 'request', label: '今天跑過了嗎？', start: 3.0, end: 3.4 },
            { id: 'n', from: 'db', to: 'job', token: 'empty', label: '沒有紀錄', start: 3.4, end: 3.8 },
            { id: 'q', from: 'job', to: 'src', token: 'request', label: '補跑：三個來源', start: 4.0, end: 4.6 },
            { id: 'a', from: 'src', to: 'job', token: 'response', label: '85 筆', start: 4.6, end: 5.1 },
            { id: 'w', from: 'job', to: 'db', token: 'safe', label: '寫入＋記錄', start: 5.2, end: 5.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 冪等：重跑不會重複寫入 ───────── */
    {
      id: 'idempotent',
      label: '冪等',
      title: '冪等：同一天跑兩次，資料也不會多一份',
      text: (
        <>
          <strong>同樣的工作跑兩次，結果要和跑一次一樣。</strong>補跑、重試、有人手動多按一次，都會讓同一批資料再寫一次。每一筆都直接新增，資料就重複了；改成用<strong>唯一鍵</strong>（來源＋編號）判斷：已經有的<strong>更新</strong>、沒有的才新增（upsert）。這叫<strong>冪等</strong>。（畫面上是 PostgreSQL／SQLite 的寫法 <code>ON CONFLICT</code>；MySQL 是 <code>ON DUPLICATE KEY UPDATE</code>。）
        </>
      ),
      duration: 9.6,
      scene: (t) => {
        const first = t.at(0.4)
        const dup = t.at(2.0)
        const fix = t.at(4.4)
        const rerun = t.at(6.0)
        const upsert = fix
        const total = upsert ? 85 : dup ? 170 : first ? 85 : 0
        const rows: DbRow[] = upsert
          ? SAMPLE.map((r) => ({ cells: [...r, rerun ? '更新' : '—'], tone: rerun ? ('safe' as const) : undefined, fresh: rerun }))
          : [
              ...(first ? SAMPLE.map((r) => ({ cells: [...r, '—'] })) : []),
              ...(dup ? SAMPLE.map((r) => ({ cells: [...r, '重複！'], tone: 'danger' as const, fresh: true })) : []),
            ]
        return {
          ...view(
            { title: 'save.sql', rows: codeRows(upsert ? UPSERT_SRC : INSERT_SRC, upsert ? [4, 5] : first ? [2, 3] : [], upsert ? { 4: [{ text: '(source, item_id)', tone: 'safe' }] } : {}), lang: 'sql' },
            logsAt(t, [
              [0.4, { ts: '06:00:09', lv: 'OK', text: 'run #133：新增 85 筆' }],
              [2.0, { ts: '08:15:20', lv: 'WARN', text: '有人手動重跑：再新增 85 筆 → 共 170 筆', tone: 'danger' }],
              [4.4, { ts: '—', lv: 'INFO', text: '改成 upsert，清掉重複的資料' }],
              [6.0, { ts: '08:30:04', lv: 'OK', text: '再重跑一次：新增 0、更新 85 → 共 85 筆', tone: 'safe' }],
            ]),
            [
              {
                id: 'tbl',
                node: (
                  <Win title="items 資料表" icon={<IconDatabase size={14} />} chip={total ? `共 ${total} 筆` : '空的'} chipTone={total === 170 ? 'pink' : 'green'} port="tbl" portAt={0.3}>
                    <DataTable cols={['source', 'item_id', 'title', '這次']} widths={['24%', '18%', '38%', '20%']} rows={rows} compact />
                    {(dup || upsert) && (
                      <div className={`sch-sum${upsert ? ' safe' : ' danger'}`} key={upsert ? 'u' : 'd'}>
                        {upsert ? (
                          rerun ? (
                            <>
                              重跑幾次都一樣：<b>85 筆</b>。同一個 <code>(source, item_id)</code> 只會有一筆。
                            </>
                          ) : (
                            <>
                              唯一鍵：<code>(source, item_id)</code>。遇到已經存在的，就更新它。
                            </>
                          )
                        ) : (
                          <>
                            同樣的 85 筆又新增一次，週報裡每則消息都會出現<b>兩次</b>。
                          </>
                        )}
                      </div>
                    )}
                  </Win>
                ),
              },
            ],
            0.75,
          ),
          nodes: {
            timer: {},
            job: { busy: (first && !t.at(1.0)) || (dup && !t.at(2.6)) || (rerun && !t.at(6.6)), tone: rerun ? 'safe' : dup && !fix ? 'warn' : 'idle' },
            db: {
              tone: dup && !fix ? 'danger' : rerun ? 'safe' : 'idle',
              badge: rerun ? { text: '還是 85 筆', tone: 'green' } : dup && !fix ? { text: '170 筆：重複了', tone: 'pink' } : null,
            },
          },
          links: [
            { from: 'timer', to: 'job' },
            { from: 'job', to: 'db' },
            { from: 'code', to: 'job', kind: 'zoom' },
            { from: 'db', to: 'tbl', kind: 'zoom' },
          ],
          flows: [
            { id: 'w1', from: 'job', to: 'db', token: 'safe', label: '新增 85 筆', start: 0.4, end: 1.0 },
            { id: 'w2', from: 'job', to: 'db', token: 'malicious', label: '又新增 85 筆', start: 2.0, end: 2.6 },
            { id: 'w3', from: 'job', to: 'db', token: 'safe', label: 'upsert 85 筆', start: 6.0, end: 6.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 執行紀錄可查 ───────── */
    {
      id: 'runlog',
      label: '執行紀錄',
      title: '執行紀錄：什麼時候跑、成功幾筆、哪裡失敗，都查得到',
      text: (
        <>
          <strong>每跑一次就留一筆紀錄，出事的時候才查得到。</strong>使用者說「12/8 的週報少了論壇的內容」，打開執行紀錄就看到：那天 forum-api 重試 3 次都失敗、已經通知過負責人。紀錄至少要有：<strong>開始和結束時間、觸發原因、各來源的結果與筆數、錯誤訊息</strong>。
        </>
      ),
      duration: 8.0,
      scene: (t) => {
        const pick = t.at(2.2)
        const runs: [string, string, string, ReactNode, string][] = [
          ['#131', '12/11 08:10', '補跑', <Tag key="r" tone="safe">成功</Tag>, '85'],
          ['#130', '12/10 06:00', '排程', <Tag key="r" tone="safe">成功</Tag>, '82'],
          ['#129', '12/09 06:00', '排程', <Tag key="r" tone="warn">重試後成功</Tag>, '85'],
          ['#128', '12/08 06:00', '排程', <Tag key="r" tone="danger">部分失敗</Tag>, '60'],
          ['#127', '12/07 06:00', '排程', <Tag key="r" tone="safe">成功</Tag>, '79'],
        ]
        const detail: KvRow[] = [
          { k: '時間', v: '06:00:00 → 07:30:41' },
          { k: '觸發', v: '排程（0 6 * * *）' },
          { k: '成功', v: 'news-api 42、blog-rss 18', tone: 'safe' },
          { k: '失敗', v: 'forum-api：503，重試 3 次', tone: 'danger' },
          { k: '通知', v: '07:30 已發到 #data-alerts' },
        ]
        const logLines: LogLine[] = [
          { ts: '06:00:35', lv: 'ERROR', text: 'forum-api 503 Service Unavailable' },
          { ts: '06:30:03', lv: 'WARN', text: '重試 1/3 forum-api 503' },
          { ts: '07:00:02', lv: 'WARN', text: '重試 2/3 forum-api 503' },
          { ts: '07:30:41', lv: 'ERROR', text: '重試 3/3 失敗 → 通知負責人', tone: 'danger' },
        ]
        const url: UrlPart[] = [
          ['jobs.internal.example', 'host'],
          ['/runs', 'path'],
        ]
        return {
          cols: COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'admin',
                  node: (
                    <IntBrowser tab="執行紀錄 - 資料服務" site="app" url={pick ? [...url, ['/128', 'path']] : url}>
                      <AppPage brand="資料服務後台" color="#4a6b8a" crumb="執行紀錄" side={['總覽', '執行紀錄', '來源設定', '通知'].map((x, i) => <span key={x} className={i === 1 ? 'on' : ''}>{x}</span>)}>
                        <h4>執行紀錄</h4>
                        <p>每一次執行（排程、重試、補跑）都會留一筆。</p>
                        <table className="runs">
                          <colgroup>
                            <col style={{ width: '13%' }} />
                            <col style={{ width: '27%' }} />
                            <col style={{ width: '15%' }} />
                            <col style={{ width: '30%' }} />
                            <col style={{ width: '15%' }} />
                          </colgroup>
                          <thead>
                            <tr>
                              <th>run</th>
                              <th>開始</th>
                              <th>原因</th>
                              <th>結果</th>
                              <th>筆數</th>
                            </tr>
                          </thead>
                          <tbody>
                            {runs.map(([id, when, why, res, n]) => (
                              <tr key={id} className={pick && id === '#128' ? 'sel' : ''} data-cur={id === '#128' ? 'you:run128' : undefined}>
                                <td className="mono">{id}</td>
                                <td className="mono">{when}</td>
                                <td>{why}</td>
                                <td>{res}</td>
                                <td className="mono">{n}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </AppPage>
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
                  id: 'detail',
                  grow: 1,
                  node: (
                    <Win title={pick ? 'run #128 · 12/08' : '點一筆看詳細'} chip={pick ? '部分失敗' : '—'} chipTone={pick ? 'pink' : 'lav'} port="detail" portAt={0.3}>
                      {pick ? (
                        <div style={{ padding: '6px 10px' }} key="d">
                          <Kv rows={detail} />
                        </div>
                      ) : (
                        <div className="sch-empty">左邊點一筆執行紀錄</div>
                      )}
                    </Win>
                  ),
                },
                {
                  id: 'log',
                  grow: 0.85,
                  node: (
                    <Win title="這一次的 log" chip="run #128" chipTone="lav">
                      <Logs lines={pick && t.at(3.0) ? logLines : []} empty="（選一筆執行紀錄）" light />
                    </Win>
                  ),
                },
              ]}
            />
          ),
          nodes: {
            timer: {},
            job: { tone: 'safe' },
            src: {},
            db: { busy: pick && !t.at(3.0), badge: pick ? { text: '查 run #128', tone: 'lav' } : null },
          },
          links: [
            { from: 'browser', to: 'db' },
            { from: 'db', to: 'detail', kind: 'zoom' },
            { from: 'timer', to: 'job' },
            { from: 'job', to: 'db' },
          ],
          flows: [
            { id: 'q', from: 'browser', to: 'db', token: 'request', label: 'run #128', start: 2.3, end: 2.7 },
            { id: 'a', from: 'db', to: 'browser', token: 'response', label: '紀錄＋log', start: 2.7, end: 3.0 },
          ],
          cursor: pick && t.at(2.8) ? null : t.at(0.6) ? { to: 'you:run128', dx: 0.3, press: t.at(2.1) } : null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('int-schedule', {
      nodes: { timer: {}, job: { tone: 'safe' }, src: {}, db: { tone: 'safe' } },
      links: [
        { from: 'timer', to: 'job' },
        { from: 'job', to: 'src' },
        { from: 'job', to: 'db' },
      ],
    }),
  ],
}
