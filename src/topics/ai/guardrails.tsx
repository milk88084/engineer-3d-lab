import type { ReactNode } from 'react'
import { IconCode } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { ApBtn, ApCard, Checks, EditorWin, Kv, Logs, Sheet } from '../../real/ops'
import type { ChatMsg, CheckItem, KvRow, LogLine, SheetCell, SheetRow } from '../../real/ops'
import { CodeLines, Term, Win } from '../../real/panels'
import type { CodeRow, TermLine } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { AgentWin, BotIcon, Pad } from './kit'

/* ═══════════════════════════════════════════════════════════════
   怎麼發現、怎麼處理
   不靠相信 AI，靠流程把錯擋下來。七招，一幕一招：
     規則優先 → 只能引用給定資料 → schema 驗證＋重試 → 多次取多數
     → 對照原始資料 → 關鍵步驟留人工確認 → 測試與 code review
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.2, 0.4]

const CAST: SceneNode[] = [
  { id: 'agent', kind: 'bot', name: 'AI', at: [0.5, 0.24], info: 'AI 負責需要「理解」的部分：讀文字、分類、摘要、草擬。它的產出先當成草稿。' },
  { id: 'rule', kind: 'server', name: '規則程式', at: [0.26, 0.8], info: '有標準答案的事交給程式：加總、日期、格式轉換、比對。每次都算得一樣、算得對。' },
  { id: 'src', kind: 'doc', name: '原始資料', at: [0.26, 0.8], info: '交給 AI 的資料本身。AI 的每個數字，都要能在這裡找到出處。' },
  { id: 'human', kind: 'person', name: '人工確認', at: [0.26, 0.8], info: '關鍵、改不回來、或 AI 沒把握的那幾筆，由人按下確認。' },
  { id: 'guard', kind: 'shield', name: '檢查關卡', at: [0.74, 0.8], info: '擋在 AI 和使用者之間的程式檢查：驗證格式、比對原文、跑測試。' },
]

/* ───────── 共用的版面 ───────── */

function reveal<T>(t: Timeline, list: [number, T][]): T[] {
  return list.filter(([s]) => t.at(s)).map(([, m]) => m)
}

function chatLeft(msgs: ChatMsg[], chip: ReactNode = '一般使用'): ReactNode {
  return <Stack items={[{ id: 'chat', node: <AgentWin msgs={msgs} input="" title="和 AI 的對話" chip={chip} portAt={0.3} /> }]} />
}

function layout(left: ReactNode, right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left, right: <Column items={right} /> }
}

/** 左欄的程式碼視窗（連接埠在右邊） */
function codeWin({ title, chip, chipTone = 'yellow', rows, port, portAt = 0.3 }: { title: ReactNode; chip?: ReactNode; chipTone?: 'pink' | 'lav' | 'green' | 'yellow'; rows: CodeRow[]; port?: string; portAt?: number }): ReactNode {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone={chipTone} port={port} portSide="right" portAt={portAt}>
      <div className="ed-body">
        <CodeLines rows={rows} lang="js" />
      </div>
    </Win>
  )
}

/** 右欄的一般視窗 */
function panel(id: string, title: ReactNode, chip: ReactNode, body: ReactNode, grow = 1, chipTone: 'pink' | 'lav' | 'green' | 'yellow' = 'lav', port?: string): ColumnItem {
  return {
    id,
    grow,
    node: (
      <Win title={title} icon={<BotIcon />} chip={chip} chipTone={chipTone} port={port} portAt={0.35}>
        {body}
      </Win>
    ),
  }
}

/* ───────── 1. 規則優先 ───────── */
const EXPENSES: [string, string][] = [
  ['計程車', '1,280'],
  ['住宿', '3,450'],
  ['餐費', '860'],
  ['高鐵', '2,100'],
  ['設備', '4,320'],
  ['文具', '570'],
]

/* ───────── 2. 只能引用給定資料 ───────── */
const SYS_PROMPT = ['你是客服助理。', '只能根據 <資料> 裡的內容回答。', '資料裡沒有的，回答「資料中沒有」，不要推測。', '每個答案標出它在資料裡的出處。', '<資料>', '（CX-200 規格書全文）', '</資料>']

/* ───────── 3. schema 驗證＋重試 ───────── */
const VALIDATE = [
  'const Order = z.object({',
  '  name: z.string(),',
  '  email: z.string().email(),',
  '  amount: z.number(),',
  '})',
  '',
  'for (let i = 1; i <= 3; i++) {',
  '  const out = await askAI(prompt)',
  '  const r = Order.safeParse(JSON.parse(out))',
  '  if (r.success) return save(r.data)',
  '  prompt += `\\n上次的錯誤：${r.error.message}`',
  '}',
  'return sendToReview(prompt)',
]

/* ───────── 4. 多次取多數 ───────── */
const VOTES: { text: string; runs: ['正' | '負', '正' | '負', '正' | '負'] }[] = [
  { text: '很好用，會回購', runs: ['正', '正', '正'] },
  { text: '東西不錯，就是等了兩週', runs: ['正', '負', '正'] },
  { text: '包裝破了，很失望', runs: ['負', '負', '負'] },
  { text: '還行吧', runs: ['正', '負', '負'] },
]

/* ───────── 5. 對照原始資料 ───────── */
const CONTRACT = ['第 3 條　合約總價新台幣肆拾捌萬元整', '　　　　（NT$ 480,000）。', '第 4 條　交貨地點為甲方指定地點。', '第 5 條　甲方應於驗收合格後 45 日內付款。', '第 6 條　乙方應提供操作教育訓練。', '第 8 條　保固期間為驗收合格後一年。', '第 9 條　逾期交付者，每日按合約總價', '　　　　千分之一計罰。']

/* ───────── 7. 測試與 code review ───────── */
function codeRows(phase: 'write' | 'bad' | 'fixed'): CodeRow[] {
  return [
    { text: '// 算出總共有幾頁' },
    { text: 'export function pageCount(total, size) {' },
    ...(phase === 'fixed'
      ? [
          { text: '  return Math.floor(total / size)', tone: 'del' as const },
          { text: '  return Math.ceil(total / size)', tone: 'add' as const },
        ]
      : [{ text: '  return Math.floor(total / size)', tone: phase === 'bad' ? ('danger' as const) : undefined, val: phase === 'bad' ? '25 / 10 → 2' : undefined, valTone: 'danger' as const }]),
    { text: '}' },
  ]
}

function testRows(failing: boolean): CodeRow[] {
  return [
    { text: "test('剛好整除', () => {" },
    { text: '  expect(pageCount(20, 10)).toBe(2)' },
    { text: '})' },
    { text: "test('有零頭：最後一頁也要算', () => {" },
    { text: '  expect(pageCount(25, 10)).toBe(3)', tone: failing ? 'danger' : undefined },
    { text: '})' },
    { text: "test('沒有資料', () => {" },
    { text: '  expect(pageCount(0, 10)).toBe(0)' },
    { text: '})' },
  ]
}

export const aiGuardrails: SimLessonData = {
  id: 'ai-guardrails',
  title: '怎麼發現、怎麼處理',
  cast: CAST,
  next: nextStop('ai-guardrails'),
  beats: [
    /* ───────── 1. 能用規則做的不交給 AI ───────── */
    {
      id: 'rule',
      label: '規則優先',
      title: '能用規則算的，不交給 AI',
      text: (
        <>
          <strong>有標準答案的事，用程式做，不要問 AI。</strong>加總、日期計算、格式轉換，程式每次都算對；AI 是「猜」出最像的答案，6 個數字加起來也可能錯。讓 AI 做它擅長的——讀懂文字、分類、摘要——算的部分交給程式。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const wrong = t.at(1.5)
        const switched = t.at(4.0)
        const total = t.at(5.0)
        const rows: SheetRow[] = [
          ...EXPENSES.map(([k, v]) => ({ cells: [k, v] })),
          ...(total ? [{ cells: ['合計（程式算）', { v: '12,580', tone: 'safe', sel: true } as SheetCell], fresh: true }] : []),
          ...(t.at(5.6) ? [{ cells: ['AI 剛才說的', { v: '12,850', tone: 'danger' } as SheetCell], tone: 'dim' as const }] : []),
        ]
        return {
          ...layout(
            chatLeft(
              reveal(t, [
                [0.3, { who: 'user', text: '這 6 筆報帳加起來多少？' }],
                [1.5, { who: 'ai', text: '總共 12,850 元。', tone: switched ? 'danger' : undefined }],
                [4.0, { who: 'sys', text: '改成：加總交給程式，AI 只負責讀出每一筆' }],
                [5.8, { who: 'ai', text: '已讀出 6 筆金額，由程式加總：12,580 元。', tone: 'safe' }],
              ]),
            ),
            [
              panel('sheet', '報帳明細.xlsx', '試算表', <Sheet head={['項目', '金額']} rows={rows} widths={['55%', '45%']} formula={total ? '=SUM(B2:B7)' : ''} />, 1.25, 'green', 'sheet'),
              panel(
                'split',
                '誰做什麼',
                '分工',
                <Pad>
                  {t.at(6.4) ? (
                    <Kv
                      rows={[
                        { k: '交給程式', v: '加總、日期計算、格式轉換、比對', tone: 'safe', note: '有標準答案' },
                        { k: '交給 AI', v: '讀懂文字、分類、摘要、草擬', note: '要理解' },
                      ]}
                    />
                  ) : (
                    <p className="ai-q">6 個數字，AI 加錯了——差在哪？</p>
                  )}
                </Pad>,
                0.55,
              ),
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.5) && !t.at(1.5), tone: wrong && !switched ? 'warn' : 'idle', badge: wrong && !switched ? { text: '12,850？', tone: 'yellow' } : null },
            rule: { busy: t.at(4.5) && !total, tone: total ? 'safe' : 'idle', badge: total ? { text: '12,580', tone: 'green' } : null },
          },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'agent', to: 'rule' },
            { from: 'rule', to: 'sheet', kind: 'zoom' },
          ],
          flows: [
            { id: 'q', from: 'chat', to: 'agent', token: 'request', label: '加起來多少', start: 0.4, end: 1.0 },
            { id: 'a', from: 'agent', to: 'chat', token: 'response', label: '12,850', start: 1.1, end: 1.5 },
            { id: 'd', from: 'agent', to: 'rule', token: 'task', label: '6 筆金額', start: 4.3, end: 4.8 },
            { id: 's', from: 'rule', to: 'sheet', token: 'response', label: 'SUM', start: 4.7, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 只能引用給定資料 ───────── */
    {
      id: 'ground',
      label: '只用給的資料',
      title: '限制 AI 只能引用給定的資料',
      text: (
        <>
          <strong>叫 AI 只能用你給的資料回答，沒有就說沒有。</strong>在每次都會附上的指示（system prompt）裡寫清楚：資料以外的不要推測、答案要標出處。上一課那題「保固幾年」，這次它通常會說「資料中沒有」（寫在指示裡是請它照做，不是保證）；有了出處，人也才對照得了。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const hot = t.at(1.0) && !t.at(1.8) ? 2 : t.at(4.0) && !t.at(4.8) ? 3 : -1
        return {
          ...layout(
            chatLeft(
              reveal(t, [
                [0.3, { who: 'user', text: 'CX-200 的保固是幾年？' }],
                [1.8, { who: 'ai', text: '規格書裡沒有提到保固。建議向原廠確認。', tone: 'safe' }],
                [3.2, { who: 'user', text: '那電源規格呢？' }],
                [4.8, { who: 'ai', text: 'AC 110V，60Hz。（出處：規格書「電源」）', tone: 'safe' }],
              ]),
            ),
            [
              {
                id: 'sys',
                grow: 1.05,
                node: (
                  <EditorWin
                    title="system prompt（每次都附上）"
                    chip="給 AI 的規則"
                    chipTone="lav"
                    rows={SYS_PROMPT.map((text, i) => ({ text, tone: i === hot ? 'active' : i >= 4 ? 'dimmed' : undefined }))}
                    lang="text"
                    port="sysp"
                    portAt={0.35}
                  />
                ),
              },
              panel(
                'res',
                '結果',
                '對照得了',
                <Pad>
                  {t.at(1.9) ? (
                    <Checks
                      items={reveal(t, [
                        [1.9, { id: 'a', state: 'ok', label: '保固 → 「資料中沒有」', desc: '照實說，不會再編一個「3 年」' } as CheckItem],
                        [5.0, { id: 'b', state: 'ok', label: '電源 → AC 110V', desc: '附上出處，人可以回頭對照規格書' } as CheckItem],
                      ])}
                    />
                  ) : (
                    <p className="ai-q">同一個問題，加上規則再問一次……</p>
                  )}
                </Pad>,
                0.85,
                'green',
              ),
            ],
          ),
          nodes: {
            agent: { busy: (t.at(0.5) && !t.at(1.8)) || (t.at(3.4) && !t.at(4.8)), tone: t.at(5.0) ? 'safe' : 'idle', badge: t.at(5.0) ? { text: '只用給的資料', tone: 'green' } : null },
            src: { name: '規格書' },
          },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'src', to: 'agent' },
            { from: 'agent', to: 'sysp', kind: 'zoom' },
          ],
          flows: [
            { id: 'q', from: 'chat', to: 'agent', token: 'request', label: '保固？', start: 0.4, end: 0.9 },
            { id: 'd', from: 'src', to: 'agent', token: 'file', label: '只有這份', start: 0.5, end: 1.1 },
            { id: 'a', from: 'agent', to: 'chat', token: 'response', label: '資料中沒有', start: 1.4, end: 1.8 },
            { id: 'q2', from: 'chat', to: 'agent', token: 'request', label: '電源？', start: 3.3, end: 3.8 },
            { id: 'a2', from: 'agent', to: 'chat', token: 'response', label: '附出處', start: 4.4, end: 4.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. schema 驗證＋重試 ───────── */
    {
      id: 'schema',
      label: '驗證＋重試',
      title: '輸出先過 schema 驗證，不合格就重試',
      text: (
        <>
          <strong>AI 的輸出先過程式檢查，不合格就退回重做。</strong>用 schema 寫清楚要哪些欄位、什麼型別；不合格就把錯誤原因附上、請它重做。重試要有上限，還不行就交給人——程式只收「驗證過」的資料。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const second = t.at(4.4)
        const fail = t.at(2.2)
        const pass = t.at(5.2)
        const active = pass ? 9 : t.at(4.8) ? 8 : second ? 7 : t.at(2.8) ? 10 : fail ? 8 : t.at(1.0) ? 7 : -1
        const code: CodeRow[] = VALIDATE.map((text, i) => ({
          text,
          tone: i === active ? 'active' : undefined,
          val: i === 8 && active === 8 ? (second ? '✓ 通過' : '✕ 缺 email') : undefined,
          valTone: second ? 'safe' : 'danger',
        }))
        const out: CodeRow[] = second
          ? [{ text: '{' }, { text: '  "name": "林小姐",' }, { text: '  "email": "lin@example.com",', tone: pass ? 'safe' : undefined }, { text: '  "amount": 3200', tone: pass ? 'safe' : undefined }, { text: '}' }]
          : [{ text: '{' }, { text: '  "name": "林小姐",' }, { text: '  "phone": "0912-345-678",', tone: fail ? 'danger' : undefined }, { text: '  "amount": "3,200"', tone: fail ? 'danger' : undefined }, { text: '}' }]
        const lines: [number, LogLine][] = [
          [1.6, { ts: '10:02:14', lv: 'INFO', text: '第 1 次：呼叫 AI' }],
          [2.2, { ts: '10:02:16', lv: 'WARN', text: '驗證失敗：缺少 email；amount 應為數字', tone: 'warn' }],
          [3.0, { ts: '10:02:16', lv: 'INFO', text: '附上錯誤原因，重試（第 2 次）' }],
          [5.2, { ts: '10:02:19', lv: 'OK', text: '驗證通過 → 寫入資料庫', tone: 'safe' }],
          [6.4, { text: '最多 3 次；還不行就 sendToReview，交給人處理', tone: 'dim' }],
        ]
        return {
          ...layout(<Stack items={[{ id: 'code', node: codeWin({ title: 'validate.js', chip: '程式檢查', rows: code, port: 'code', portAt: 0.5 }) }]} />, [
            {
              id: 'out',
              grow: 0.85,
              node: <EditorWin title="AI 的輸出" chip={second ? '第 2 次' : '第 1 次'} chipTone={pass ? 'green' : fail && !second ? 'pink' : 'lav'} rows={t.at(1.6) ? out : []} lang="json" port="out" portAt={0.35} />,
            },
            {
              id: 'log',
              grow: 1,
              node: (
                <Win dark title="log" icon={<BotIcon />} chip="每一次都留紀錄" chipTone="yellow">
                  <Logs lines={reveal(t, lines)} empty="（等 AI 的輸出）" />
                </Win>
              ),
            },
          ]),
          nodes: {
            agent: { busy: (t.at(1.0) && !t.at(1.6)) || (t.at(3.6) && !second) },
            guard: { busy: (t.at(1.9) && !fail) || (t.at(4.8) && !pass), tone: pass ? 'safe' : fail && !second ? 'danger' : 'idle', badge: pass ? { text: '通過', tone: 'green' } : fail && !second ? { text: '退回', tone: 'pink' } : null },
          },
          links: [
            { from: 'code', to: 'guard' },
            { from: 'agent', to: 'guard' },
            { from: 'agent', to: 'out', kind: 'zoom' },
          ],
          flows: [
            { id: 'o1', from: 'agent', to: 'guard', token: 'file', label: '第 1 次', start: 1.5, end: 2.0 },
            { id: 'e', from: 'guard', to: 'agent', token: 'request', label: '錯誤原因', start: 3.0, end: 3.6 },
            { id: 'o2', from: 'agent', to: 'guard', token: 'file', label: '第 2 次', start: 4.3, end: 4.9 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 多次取多數 ───────── */
    {
      id: 'vote',
      label: '多次取多數',
      title: '同一題跑三次：一致就放行，分歧就降低可信度',
      text: (
        <>
          <strong>重要的判斷，讓 AI 做三次，看答案一不一致。</strong>三次一樣，可信度較高（但一致不代表正確）；有分歧就取多數，但標成「低信心」交給人看。分歧本身就是訊號——代表這題連 AI 都沒把握。代價是費用變三倍、時間也可能變長，所以只用在重要的判斷上。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const RUN_AT = [0.6, 1.8, 3.0]
        const done = t.at(4.2)
        const rows: SheetRow[] = VOTES.map((v) => {
          const pos = v.runs.filter((r) => r === '正').length
          const major = pos >= 2 ? '正' : '負'
          const split = pos !== 0 && pos !== 3
          return {
            tone: done && split ? 'warn' : undefined,
            cells: [
              v.text,
              ...v.runs.map((r, i) => (t.at(RUN_AT[i]) ? ({ v: r, tone: done && r !== major ? 'warn' : undefined } as SheetCell) : '')),
              done ? ({ v: split ? `${major === '正' ? '正面' : '負面'}・低信心` : major === '正' ? '正面' : '負面', tone: split ? 'warn' : 'safe' } as SheetCell) : '',
            ],
          }
        })
        return {
          ...layout(
            <Stack
              items={[
                {
                  id: 'runs',
                  node: (
                    <Win title="評論分類：同一題跑三次" icon={<BotIcon />} chip="每則問 3 次" chipTone="lav" port="runs" portSide="right" portAt={0.35}>
                      <Sheet head={['評論', '1', '2', '3', '結果']} rows={rows} widths={['42%', '8%', '8%', '8%', '34%']} formula={done ? '一致 → 直接用；有分歧 → 取多數，標成低信心' : '同一則評論，請 AI 判斷三次'} />
                    </Win>
                  ),
                },
              ]}
            />,
            [
              panel(
                'rule',
                '怎麼決定',
                '規則',
                <Pad>
                  {t.at(4.6) ? (
                    <Checks
                      items={reveal(t, [
                        [4.6, { id: 'a', state: 'ok', label: '三次一致', desc: '信心高，直接採用', note: '2 則' } as CheckItem],
                        [5.4, { id: 'b', state: 'warn', label: '有分歧', desc: '取多數，但標成「低信心」', note: '2 則' } as CheckItem],
                        [6.2, { id: 'c', state: 'now', label: '低信心的交給人確認', desc: '進待確認清單，不直接用', note: '→ 人' } as CheckItem],
                      ])}
                    />
                  ) : (
                    <p className="ai-q">三次的答案都出來之後再決定……</p>
                  )}
                </Pad>,
                1.1,
                'green',
              ),
              panel(
                'cost',
                '代價',
                '取捨',
                <Pad>
                  <p>
                    跑三次 ＝ 費用變<b>三倍</b>，時間也可能變長。只用在<b>重要的判斷</b>上；一般的問題跑一次就好。
                  </p>
                </Pad>,
                0.5,
                'yellow',
              ),
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.3) && !t.at(3.2) },
            guard: { busy: t.at(3.4) && !done, tone: t.at(5.4) ? 'warn' : 'idle', badge: t.at(5.4) ? { text: '2 則低信心', tone: 'yellow' } : null },
          },
          links: [
            { from: 'runs', to: 'agent' },
            { from: 'agent', to: 'guard' },
          ],
          flows: [
            { id: 'r1', from: 'agent', to: 'runs', token: 'response', label: '第 1 次', start: 0.25, end: 0.6 },
            { id: 'r2', from: 'agent', to: 'runs', token: 'response', label: '第 2 次', start: 1.45, end: 1.8 },
            { id: 'r3', from: 'agent', to: 'runs', token: 'response', label: '第 3 次', start: 2.65, end: 3.0 },
            { id: 'v', from: 'runs', to: 'guard', token: 'layers', label: '比對三次', start: 3.4, end: 4.1 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 與原始資料比對 ───────── */
    {
      id: 'compare',
      label: '對照原文',
      title: '每個數字都拿回原文對一次',
      text: (
        <>
          <strong>AI 抽出來的每一個數字，都拿回原文對一次。</strong>比對可以交給程式：原文裡找得到、而且一樣，才算過。付款期限 AI 寫 30 天，原文是 45 日——對不上的不要讓 AI 自己改，標出來交給人看原文決定。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const STEPS = [1.0, 2.4, 3.8, 5.0]
        const step = STEPS.filter((s) => t.at(s)).length
        const hotLine = [-1, 0, 3, 5, 6][step]
        const rows: KvRow[] = [
          { k: '合約總價', v: 'NT$ 480,000', tone: step >= 1 ? 'safe' : undefined, note: step >= 1 ? '第 3 條 ✓' : undefined },
          { k: '付款期限', v: '驗收後 30 天', tone: step >= 2 ? 'danger' : undefined, note: step >= 2 ? '原文是 45 日' : undefined },
          { k: '保固', v: '驗收後一年', tone: step >= 3 ? 'safe' : undefined, note: step >= 3 ? '第 8 條 ✓' : undefined },
          { k: '逾期罰款', v: '每日 0.1%', tone: step >= 4 ? 'safe' : undefined, note: step >= 4 ? '第 9 條 ✓' : undefined },
          ...(t.at(6.2) ? [{ k: '處理', v: '付款期限 → 交給人確認', tone: 'warn' as const, fresh: true }] : []),
        ]
        const contract: CodeRow[] = CONTRACT.map((text, i) => ({
          text,
          tone: i === hotLine || (i === hotLine + 1 && (hotLine === 0 || hotLine === 6)) ? 'active' : undefined,
          marks:
            i === 1 && step >= 1
              ? [{ text: '480,000', tone: 'safe' }]
              : i === 3 && step >= 2
                ? [{ text: '45 日', tone: 'danger' }]
                : i === 5 && step >= 3
                  ? [{ text: '一年', tone: 'safe' }]
                  : i === 7 && step >= 4
                    ? [{ text: '千分之一', tone: 'safe' }]
                    : undefined,
        }))
        return {
          ...layout(
            <Stack
              items={[
                {
                  id: 'ext',
                  node: (
                    <Win title="AI 從合約抽出的重點" icon={<BotIcon />} chip="AI 產生" chipTone="lav" port="ext" portSide="right" portAt={0.3}>
                      <Pad>
                        <Kv rows={rows} />
                      </Pad>
                    </Win>
                  ),
                },
              ]}
            />,
            [
              {
                id: 'contract',
                grow: 1.3,
                node: <EditorWin title="合約原文（採購合約.pdf）" chip="原始資料" chipTone="green" rows={contract} lang="text" port="contract" portAt={0.3} />,
              },
              panel(
                'how',
                '比對規則',
                '程式做',
                <Pad gap>
                  <p>
                    在原文裡找同一個數字：<b>找得到、而且一樣</b> → 通過；找不到、或不一樣 → 標出來。
                  </p>
                  {t.at(6.2) && <p className="ai-q">對不上的，不要叫 AI「再改一次」——交給人看原文決定。</p>}
                </Pad>,
                0.7,
                'yellow',
              ),
            ],
          ),
          nodes: {
            agent: {},
            src: { name: '合約原文' },
            guard: { busy: t.at(0.8) && !t.at(5.4), tone: t.at(5.4) ? 'warn' : 'idle', badge: step >= 2 ? { text: '1 處對不上', tone: 'pink' } : null },
          },
          links: [
            { from: 'ext', to: 'guard' },
            { from: 'src', to: 'guard' },
            { from: 'src', to: 'contract', kind: 'zoom' },
          ],
          flows: [
            { id: 'a', from: 'ext', to: 'guard', token: 'file', label: 'AI 的重點', start: 0.3, end: 0.9 },
            { id: 'b', from: 'src', to: 'guard', token: 'file', label: '原文', start: 0.4, end: 1.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 關鍵步驟留人工確認 ───────── */
    {
      id: 'human',
      label: '人工確認',
      title: '關鍵步驟留給人按下確認',
      text: (
        <>
          <strong>會出大事的那一步，留給人按下確認。</strong>付款、對外寄出、刪除這些改不回來的，加上前面被標成「沒把握」的，都進待確認清單。人不用每筆都看，只看被挑出來的那幾筆：AI 省下大部分的時間，人守住關鍵的那一關。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const PRESS = [2.2, 4.0, 5.8]
        const done = PRESS.map((p) => t.at(p + 0.1))
        const allDone = done.every(Boolean)
        const cursor: CursorSpec | null = t.at(PRESS[2] + 0.5)
          ? { to: 'page:c3', hide: true }
          : t.at(PRESS[2] - 0.7)
            ? { to: 'page:c3', press: t.at(PRESS[2]) }
            : t.at(PRESS[1] - 0.7)
              ? { to: 'page:c2', press: t.at(PRESS[1]) }
              : t.at(PRESS[0] - 0.8)
                ? { to: 'page:c1', press: t.at(PRESS[0]) }
                : null
        return {
          ...layout(
            <Stack
              items={[
                {
                  id: 'queue',
                  node: (
                    <Win title="待確認清單" icon={<BotIcon />} chip={allDone ? '全部確認完' : `待確認 ${done.filter((d) => !d).length} 筆`} chipTone={allDone ? 'green' : 'yellow'} port="queue" portSide="right" portAt={0.3}>
                      <Pad gap>
                        <p className="ai-q">
                          今天 AI 處理 <b>128 筆</b>：自動通過 125 筆，<b>挑出 3 筆</b>要人看。
                        </p>
                        <ApCard title="評論分類：三次分歧" tone={done[0] ? 'safe' : 'warn'} right={done[0] ? <b className="ai-ok">已確認：正面</b> : <ApBtn primary pressed={t.at(PRESS[0])} cur="c1">確認：正面</ApBtn>}>
                          「東西不錯，就是等了兩週」三次結果：正、負、正
                        </ApCard>
                        <ApCard title="合約付款期限對不上" tone={done[1] ? 'safe' : 'warn'} right={done[1] ? <b className="ai-ok">已採用原文</b> : <ApBtn primary pressed={t.at(PRESS[1])} cur="c2">採用原文</ApBtn>}>
                          AI：驗收後 30 天／原文第 5 條：45 日內
                        </ApCard>
                        <ApCard title="訂單 #1042：驗證失敗 3 次" tone={done[2] ? 'safe' : 'danger'} right={done[2] ? <b className="ai-ok">已手動補上</b> : <ApBtn pressed={t.at(PRESS[2])} cur="c3">手動填寫</ApBtn>}>
                          客戶來信裡找不到 email，AI 重試 3 次都沒有
                        </ApCard>
                      </Pad>
                    </Win>
                  ),
                },
              ]}
            />,
            [
              panel(
                'must',
                '哪些一定要人看',
                '規則',
                <Pad>
                  <Checks
                    items={[
                      { id: 'a', state: 'warn', label: '會花錢的', desc: '付款、退款、下單' },
                      { id: 'b', state: 'warn', label: '對外送出的', desc: '寄給客戶、報給主管機關' },
                      { id: 'c', state: 'warn', label: '改不回來的', desc: '刪除資料、覆寫正式資料' },
                      { id: 'd', state: 'warn', label: 'AI 沒把握的', desc: '答案分歧、和原文對不上、驗證失敗' },
                    ]}
                  />
                </Pad>,
                1.3,
                'yellow',
              ),
              panel(
                'why',
                '為什麼這樣分',
                '效率',
                <Pad>
                  <p>
                    AI 做完大部分，人只看<b>被挑出來的少數幾筆</b>。人改過的結果，也是之後改進規則和 prompt 的材料。
                  </p>
                </Pad>,
                0.55,
                'green',
              ),
            ],
          ),
          nodes: {
            agent: {},
            guard: { tone: 'warn', badge: { text: '挑出 3 筆', tone: 'yellow' } },
            human: { busy: t.at(1.2) && !allDone, tone: allDone ? 'safe' : 'warn', badge: allDone ? { text: '確認完畢', tone: 'green' } : null },
          },
          links: [
            { from: 'agent', to: 'guard' },
            { from: 'guard', to: 'human' },
            { from: 'human', to: 'queue' },
          ],
          flows: [
            { id: 'a', from: 'guard', to: 'human', token: 'task', label: '3 筆', start: 0.3, end: 0.9 },
            { id: 'b', from: 'human', to: 'queue', token: 'task', label: '待確認', start: 0.9, end: 1.4 },
          ],
          cursor,
        }
      },
    },

    /* ───────── 7. 測試與 code review ───────── */
    {
      id: 'test',
      label: '測試＋review',
      title: 'AI 寫的程式，一樣要過測試和 code review',
      text: (
        <>
          <strong>AI 寫的程式，跟人寫的一樣要過測試和 code review。</strong>它寫得快、看起來也對，但 25 筆資料、每頁 10 筆，它算出 2 頁——最後 5 筆不見了。把邊界情況寫成測試，每次改動都自動跑；review 看的是邏輯對不對，不是寫得像不像專業。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const failed = t.at(2.2)
        const fixed = t.at(4.8)
        const green = t.at(6.0)
        const term: [number, TermLine][] = [
          [0.6, { text: 'npm test', kind: 'cmd' }],
          [1.4, { text: '✓ 剛好整除', kind: 'ok' }],
          [2.2, { text: '✕ 有零頭：預期 3，得到 2', kind: 'hit' }],
          [2.6, { text: '✓ 沒有資料', kind: 'ok' }],
          [3.0, { text: '1 failed, 2 passed', kind: 'dim' }],
          [5.4, { text: 'npm test', kind: 'cmd' }],
          [6.0, { text: '✓ 3 passed', kind: 'ok' }],
        ]
        const review: CheckItem[] = [
          { id: 'edge', state: t.at(1.0) ? 'ok' : 'todo', label: '邊界值有測', desc: '0 筆、剛好整除、有零頭' },
          { id: 'test', state: green ? 'ok' : failed ? 'bad' : 'todo', label: '測試全部通過', note: green ? '3 / 3' : failed ? '2 / 3' : undefined },
          { id: 'rev', state: t.at(7.0) ? 'ok' : green ? 'now' : 'todo', label: '有人 review 過邏輯', desc: 'floor 改成 ceil：最後不滿一頁也要算一頁' },
          { id: 'merge', state: t.at(7.6) ? 'ok' : 'todo', label: '可以合併' },
        ]
        return {
          ...layout(
            <Column
              items={[
                { id: 'code', grow: 0.75, node: codeWin({ title: 'pageCount.js', chip: 'AI 寫的', chipTone: 'lav', rows: codeRows(fixed ? 'fixed' : failed ? 'bad' : 'write'), port: 'code', portAt: 0.4 }) },
                { id: 'spec', grow: 1, node: codeWin({ title: 'pageCount.test.js', chip: '測試', chipTone: 'green', rows: testRows(failed && !fixed) }) },
              ]}
            />,
            [
              {
                id: 'term',
                grow: 0.9,
                node: (
                  <Win dark title="終端機" icon={<IconCode size={14} />} chip="自動跑測試" chipTone="yellow" port="term" portAt={0.35}>
                    <Term lines={reveal(t, term)} caret={!green} />
                  </Win>
                ),
              },
              panel(
                'pr',
                'Pull Request #48',
                t.at(7.6) ? '可以合併' : '合併前',
                <Pad>
                  <Checks items={review} compact />
                </Pad>,
                1,
                t.at(7.6) ? 'green' : 'yellow',
              ),
            ],
          ),
          nodes: {
            agent: { busy: t.at(4.2) && !fixed },
            guard: { name: '測試＋review', busy: (t.at(0.6) && !failed) || (t.at(5.4) && !green), tone: green ? 'safe' : failed ? 'danger' : 'idle', badge: green ? { text: '3 passed', tone: 'green' } : failed ? { text: '1 failed', tone: 'pink' } : null },
          },
          links: [
            { from: 'code', to: 'agent' },
            { from: 'agent', to: 'guard' },
            { from: 'guard', to: 'term', kind: 'zoom' },
          ],
          flows: [
            { id: 'a', from: 'code', to: 'guard', token: 'file', label: '跑測試', start: 0.4, end: 1.0 },
            { id: 'f', from: 'guard', to: 'agent', token: 'request', label: '有零頭算錯', start: 3.4, end: 4.0 },
            { id: 'b', from: 'agent', to: 'code', token: 'file', label: '修正', start: 4.3, end: 4.8 },
            { id: 'c', from: 'code', to: 'guard', token: 'file', label: '再跑一次', start: 5.0, end: 5.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 面試這樣答 ───────── */
    answerBeat('ai-guardrails', {
      nodes: { agent: {}, guard: { tone: 'safe' }, human: { tone: 'safe' } },
      links: [
        { from: 'agent', to: 'guard' },
        { from: 'guard', to: 'human' },
      ],
    }),
  ],
}
