import type { ReactNode } from 'react'
import { nextStop } from '../../course/registry'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Checks, EditorWin, Kv, Logs } from '../../real/ops'
import type { ChatMsg, CheckItem, KvRow, LogLine } from '../../real/ops'
import type { CodeRow } from '../../real/panels'
import { Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { AgentWin, BotIcon, Pad, ScanPaper } from './kit'

/* ═══════════════════════════════════════════════════════════════
   AI 會怎麼出錯
   五種常見的錯：編造、讀錯、格式錯、截斷、不穩定。
   左邊是和 AI 的對話；右邊是原始資料，以及「對照之後發現的徵兆」。
   這一課只認錯——怎麼擋下來留到下一課〈怎麼發現、怎麼處理〉。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.2, 0.4]

const CAST: SceneNode[] = [
  { id: 'agent', kind: 'bot', name: 'AI', at: [0.5, 0.26], info: 'AI 每次都會給出「看起來像答案」的東西。它常常不會主動說自己沒把握——錯了也一樣肯定。' },
  { id: 'src', kind: 'doc', name: '原始資料', at: [0.5, 0.8], info: '你交給 AI 的資料：規格書、照片、來信、合約。要判斷 AI 有沒有錯，就是拿它的產出回來對照這裡。' },
]

const LINKS: CanvasLink[] = [
  { from: 'chat', to: 'agent' },
  { from: 'src', to: 'agent' },
  { from: 'src', to: 'srcwin', kind: 'zoom' },
]

/* ───────── 共用的版面 ───────── */

function reveal(t: Timeline, list: [number, ChatMsg][]): ChatMsg[] {
  return list.filter(([s]) => t.at(s)).map(([, m]) => m)
}

function chatView(msgs: ChatMsg[], right: ColumnItem[], input = '', focus = false): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: <Stack items={[{ id: 'chat', node: <AgentWin msgs={msgs} input={input} focus={focus} title="和 AI 的對話" chip="一般使用" portAt={0.3} /> }]} />,
    right: <Column items={right} />,
  }
}

/** 右上：原始資料 */
function srcWin(title: ReactNode, chip: ReactNode, body: ReactNode, grow = 1): ColumnItem {
  return {
    id: 'src',
    grow,
    node: (
      <Win title={title} icon={DOC_ICON} chip={chip} chipTone="green" port="srcwin" portAt={0.35}>
        {body}
      </Win>
    ),
  }
}

/** 右下：對照之後發現的徵兆 */
function signWin(items: CheckItem[], hint: ReactNode, grow = 0.9): ColumnItem {
  return {
    id: 'sign',
    grow,
    node: (
      <Win title="拿回原始資料對照" icon={<BotIcon />} chip="徵兆" chipTone="pink">
        <Pad>{items.length ? <Checks items={items} /> : <p className="ai-q">{hint}</p>}</Pad>
      </Win>
    ),
  }
}

/** 依時間放出檢查結果 */
function checks(t: Timeline, list: [number, CheckItem][]): CheckItem[] {
  return list.filter(([s]) => t.at(s)).map(([, c]) => c)
}

function typing(t: Timeline, start: number, press: number): CursorSpec | null {
  if (t.at(press + 0.4)) return { to: 'page:chat-send', hide: true }
  if (t.at(press - 0.5)) return { to: 'page:chat-send', press: t.at(press) }
  if (t.at(start - 0.3)) return { to: 'page:chat', dx: 0.25 }
  return null
}

const DOC_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H6v18h12V7z" />
    <path d="M14 3v4h4M9 12h6M9 16h6" />
  </svg>
)

/* ───────── 1. 編造 ───────── */
const Q1 = 'CX-200 的保固是幾年？'
const SPEC: KvRow[] = [
  { k: '型號', v: 'CX-200 空氣清淨機' },
  { k: '尺寸', v: '32 × 24 × 51 cm' },
  { k: '電源', v: 'AC 110V，60Hz' },
  { k: '重量', v: '6.2 kg' },
  { k: '保養', v: '每月清潔前置濾網' },
]

/* ───────── 3. 格式錯 ───────── */
function jsonRows(flag: boolean): CodeRow[] {
  return [
    { text: '{' },
    { text: '  "name": "林小姐",' },
    { text: '  "phone": "0912-345-678",', tone: flag ? 'danger' : undefined, val: flag ? '← 要的是 email' : undefined, valTone: 'danger' },
    { text: '  "amount": 3200' },
    { text: '}' },
  ]
}

/* ───────── 4. 截斷 ───────── */
const SUMMARY = ['1. 合約期間：2027/1/1 起，共兩年', '2. 合約總價：NT$ 480,000', '3. 付款：驗收合格後 45 日內', '4. 保固：驗收後一年', '5. 逾期罰款：每日千分之一', '6. 終止：任一方得於 30 日前書面通知', '7. 若乙方未於期限內交付，甲方得']

export const aiErrors: SimLessonData = {
  id: 'ai-errors',
  title: 'AI 會怎麼出錯',
  cast: CAST,
  next: nextStop('ai-errors'),
  beats: [
    /* ───────── 1. 編造（幻覺） ───────── */
    {
      id: 'made-up',
      label: '編造',
      title: '編造：講出資料裡沒有的東西，而且很有自信',
      text: (
        <>
          <strong>AI 會很有自信地講出資料裡沒有的東西。</strong>這叫「幻覺」：規格書從頭到尾沒提到保固，它卻答得像真的一樣，追問出處，連頁碼都編得出來。徵兆是<strong>拿回原始資料對照，找不到出處</strong>——光看語氣分不出來。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const press = 1.8
        const sent = t.at(press + 0.1)
        const caught = t.at(6.2)
        return {
          ...chatView(
            reveal(t, [
              [0, { who: 'sys', text: '附上檔案：CX-200 規格書（共 1 頁）' }],
              [press + 0.1, { who: 'user', text: Q1 }],
              [3.2, { who: 'ai', text: 'CX-200 保固 3 年，保固期間內可以免費到府維修。', tone: caught ? 'danger' : undefined }],
              [4.4, { who: 'user', text: '這寫在規格書哪裡？' }],
              [5.3, { who: 'ai', text: '在規格書第 4 頁的「保固條款」。', tone: caught ? 'danger' : undefined }],
            ]),
            [
              srcWin(
                '原始資料：CX-200 規格書',
                '共 1 頁',
                <Pad>
                  <Kv rows={SPEC} />
                  {caught && <b className="ai-src-foot">在整份規格書裡搜尋「保固」：0 筆</b>}
                </Pad>,
              ),
              signWin(
                checks(t, [
                  [6.2, { id: 'a', state: 'bad', label: '「保固 3 年」', desc: '規格書裡找不到「保固」兩個字', note: '找不到' }],
                  [6.9, { id: 'b', state: 'bad', label: '「免費到府維修」', desc: '也找不到', note: '找不到' }],
                  [7.6, { id: 'c', state: 'bad', label: '「第 4 頁的保固條款」', desc: '規格書只有 1 頁——連出處都是編的', note: '不存在' }],
                ]),
                <>AI 的每一句話，都拿回規格書找出處……</>,
              ),
            ],
            sent ? '' : t.typed(Q1, 0.4, 10),
            t.at(0.2) && !sent,
          ),
          nodes: {
            agent: { busy: (t.at(2.2) && !t.at(3.2)) || (t.at(4.6) && !t.at(5.3)), tone: caught ? 'danger' : 'idle', badge: caught ? { text: '編造', tone: 'pink' } : null },
            src: { name: '規格書' },
          },
          links: LINKS,
          flows: [
            { id: 'q', from: 'chat', to: 'agent', token: 'request', label: '問題', start: press + 0.15, end: 2.4 },
            { id: 'd', from: 'src', to: 'agent', token: 'file', label: '規格書', start: 2.0, end: 2.6 },
            { id: 'a', from: 'agent', to: 'chat', token: 'response', label: '保固 3 年', start: 2.7, end: 3.2 },
          ],
          cursor: typing(t, 0.4, press),
        }
      },
    },

    /* ───────── 2. 讀錯 ───────── */
    {
      id: 'misread',
      label: '讀錯',
      title: '讀錯：看圖、看掃描檔，把字看錯',
      text: (
        <>
          <strong>AI 看照片、看掃描檔，也會把字看錯。</strong>手寫的「12」被讀成「17」，結果完全像一個正常的數字，格式也都對。徵兆是<strong>欄位之間算不起來</strong>（數量 × 單價 ≠ 小計），或是回頭和原圖對照不一樣。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const caught = t.at(3.8)
        const traced = t.at(5.0)
        return {
          ...chatView(
            reveal(t, [
              [0, { who: 'sys', text: '附上照片：叫貨單.jpg' }],
              [0.5, { who: 'user', text: '幫我把這張叫貨單轉成表格。' }],
              [
                2.2,
                {
                  who: 'ai',
                  tone: caught ? 'danger' : undefined,
                  text: (
                    <>
                      品名：咖啡豆 1kg
                      <br />
                      數量：17
                      <br />
                      單價：450
                      <br />
                      小計：5,400
                    </>
                  ),
                },
              ],
            ]),
            [
              srcWin(
                '原始資料：叫貨單.jpg',
                '手機拍的',
                <ScanPaper
                  title="叫 貨 單"
                  rows={[
                    { k: '日期', v: '11/28' },
                    { k: '品名', v: '咖啡豆 1kg' },
                    { k: '數量', v: '12', smudge: true, mark: traced ? 'danger' : undefined },
                    { k: '單價', v: '450' },
                    { k: '小計', v: '5,400' },
                  ]}
                  foot="經手人：陳"
                />,
                1.15,
              ),
              signWin(
                checks(t, [
                  [3.8, { id: 'a', state: 'bad', label: '17 × 450 = 7,650', desc: '和小計 5,400 對不上——至少有一格不對', note: '算不起來' }],
                  [5.0, { id: 'b', state: 'warn', label: '回頭看原圖', desc: '手寫的「12」被讀成「17」；5,400 ÷ 450 = 12 才對', note: '讀錯' }],
                ]),
                <>欄位之間能不能互相驗算？</>,
                0.85,
              ),
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.8) && !t.at(2.2), tone: caught ? 'danger' : 'idle', badge: caught ? { text: '讀錯', tone: 'pink' } : null },
            src: { name: '叫貨單照片' },
          },
          links: LINKS,
          flows: [
            { id: 'q', from: 'chat', to: 'agent', token: 'request', label: '轉成表格', start: 0.6, end: 1.2 },
            { id: 'd', from: 'src', to: 'agent', token: 'file', label: '照片', start: 0.8, end: 1.4 },
            { id: 'a', from: 'agent', to: 'chat', token: 'response', label: '數量 17', start: 1.8, end: 2.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 格式錯 ───────── */
    {
      id: 'format',
      label: '格式錯',
      title: '格式錯：JSON 解析得過，卻少了程式要的欄位',
      text: (
        <>
          <strong>AI 給的資料看起來沒問題，卻少了程式要的欄位。</strong>要 <code>email</code>，它給了 <code>phone</code>；JSON 本身解析得過，程式卻在後面讀不到欄位而出錯——更糟的是，空值被默默存進資料庫。徵兆是<strong>欄位少了、改了名字、型別不對</strong>。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const broke = t.at(4.2)
        const lines: [number, LogLine][] = [
          [2.6, { ts: '10:02:14', lv: 'INFO', text: '收到 AI 的輸出，JSON.parse 成功' }],
          [3.4, { ts: '10:02:14', lv: 'INFO', text: '寄出訂單確認信…' }],
          [4.2, { ts: '10:02:14', lv: 'ERROR', text: "TypeError: Cannot read properties of undefined (reading 'toLowerCase')", tone: 'danger' }],
          [5.0, { ts: '10:02:14', lv: 'WARN', text: '訂單已存進資料庫，email 欄位是空的', tone: 'warn' }],
        ]
        return {
          ...chatView(
            reveal(t, [
              [0.3, { who: 'user', text: '把這封客戶來信整理成 JSON，欄位：name、email、amount（數字）。' }],
              [1.7, { who: 'ai', text: '好的，已整理成 JSON。' }],
              [6.2, { who: 'sys', text: '客戶沒收到確認信，也沒有人發現' }],
            ]),
            [
              {
                id: 'json',
                grow: 0.8,
                node: (
                  <EditorWin title="AI 的輸出 → order.json" chip="AI 產生" chipTone="lav" files={[{ name: 'order.json' }]} active="order.json" rows={t.at(1.8) ? jsonRows(broke) : []} lang="json" port="srcwin" portAt={0.35} />
                ),
              },
              {
                id: 'log',
                grow: 1,
                node: (
                  <Win dark title="伺服器 log" icon={<BotIcon />} chip="程式接著做" chipTone="pink">
                    <Logs lines={lines.filter(([s]) => t.at(s)).map(([, l]) => l)} empty="（等 AI 的輸出）" />
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.6) && !t.at(1.7), tone: broke ? 'danger' : 'idle', badge: broke ? { text: '少了 email', tone: 'pink' } : null },
            src: { name: 'AI 的輸出', tone: broke ? 'danger' : 'idle' },
          },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'agent', to: 'src' },
            { from: 'src', to: 'srcwin', kind: 'zoom' },
          ],
          flows: [
            { id: 'q', from: 'chat', to: 'agent', token: 'request', label: '整理成 JSON', start: 0.4, end: 1.0 },
            { id: 'o', from: 'agent', to: 'src', token: 'file', label: 'JSON', start: 1.2, end: 1.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 截斷 ───────── */
    {
      id: 'cut',
      label: '截斷',
      title: '截斷：輸出用完上限，停在半句',
      text: (
        <>
          <strong>AI 的回答有長度上限，用完就直接停在半句。</strong>設定的輸出上限（<code>max_tokens</code>）太小、或要它寫的內容太長，第 7 點就斷在「甲方得」。徵兆是<strong>結尾不完整</strong>，回應裡的停止原因寫著 <code>max_tokens</code>（Claude API 的寫法；OpenAI 是 <code>finish_reason: "length"</code>），不是正常結束；如果要的是 JSON，整段會解析失敗。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const steps: [number, number][] = [
          [1.6, 70],
          [2.3, 140],
          [3.0, 210],
          [3.7, 280],
          [4.4, 350],
          [5.0, 400],
        ]
        const used = steps.filter(([s]) => t.at(s)).pop()?.[1] ?? 0
        const lines = SUMMARY.filter((_, i) => t.at(1.6 + i * 0.55))
        const stopped = t.at(5.0)
        const flagged = t.at(5.6)
        return {
          ...chatView(
            reveal(t, [
              [0, { who: 'sys', text: '附上檔案：採購合約.pdf（40 頁）' }],
              [0.4, { who: 'user', text: '把這份合約整理成條列重點。' }],
              [
                1.6,
                {
                  who: 'ai',
                  tone: flagged ? 'warn' : undefined,
                  typing: !stopped,
                  text: (
                    <>
                      {lines.map((l, i) => (
                        <span key={i}>
                          {i > 0 && <br />}
                          {l}
                        </span>
                      ))}
                    </>
                  ),
                },
              ],
            ]),
            [
              {
                id: 'meta',
                grow: 0.8,
                node: (
                  <Win title="這次呼叫的設定與回應" icon={<BotIcon />} chip="API" chipTone="lav" port="srcwin" portAt={0.35}>
                    <Pad>
                      <Kv
                        rows={[
                          { k: '輸出上限', v: 'max_tokens: 400', note: '設定' },
                          { k: '已輸出', v: `output_tokens: ${used}`, tone: stopped ? 'warn' : undefined, note: stopped ? '用完了' : undefined },
                          { k: '停止原因', v: flagged ? 'stop_reason: "max_tokens"' : stopped ? 'stop_reason: …' : '（產生中）', tone: flagged ? 'danger' : undefined, note: flagged ? '不是正常結束' : undefined },
                          { k: '正常結束時', v: 'stop_reason: "end_turn"', tone: 'dim' },
                        ]}
                      />
                    </Pad>
                  </Win>
                ),
              },
              {
                id: 'json',
                grow: 1,
                node: (
                  <EditorWin
                    title="如果要的是 JSON"
                    chip="一樣被截斷"
                    chipTone="pink"
                    rows={t.at(6.4) ? [{ text: '{"items": [' }, { text: '  {"no": 1, "title": "合約期間"},' }, { text: '  {"no": 2, "ti', tone: 'danger' }] : []}
                    lang="json"
                    foot={t.at(6.4) ? <b className="ai-bad-foot">JSON.parse → SyntaxError：JSON 不完整，整段解析失敗</b> : <>（同樣的上限，換成 JSON 格式）</>}
                  />
                ),
              },
            ],
          ),
          nodes: {
            agent: { busy: t.at(0.8) && !stopped, tone: flagged ? 'danger' : 'idle', badge: flagged ? { text: '被截斷', tone: 'pink' } : null },
            src: { name: '合約（40 頁）' },
          },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'src', to: 'agent' },
            { from: 'agent', to: 'srcwin', kind: 'zoom' },
          ],
          flows: [
            { id: 'q', from: 'chat', to: 'agent', token: 'request', label: '整理重點', start: 0.5, end: 1.0 },
            { id: 'd', from: 'src', to: 'agent', token: 'file', label: '40 頁', start: 0.7, end: 1.3 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 不穩定 ───────── */
    {
      id: 'unstable',
      label: '不穩定',
      title: '不穩定：同一題問三次，答案不一樣',
      text: (
        <>
          <strong>同一個問題問三次，AI 可能給三個不同的答案。</strong>模型每次產生答案都有隨機性，題目本身模稜兩可（又好又壞）時最明顯。徵兆是<strong>重跑一次，答案就變</strong>——只問一次的話，你永遠看不到它其實沒把握。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const split = t.at(3.2)
        const runs: KvRow[] = [
          ...(t.at(1.4) ? [{ k: '第 1 次', v: '正面', fresh: !t.at(2.4) }] : []),
          ...(t.at(3.2) ? [{ k: '第 2 次', v: '負面', tone: 'danger' as const, fresh: !t.at(4.2) }] : []),
          ...(t.at(5.0) ? [{ k: '第 3 次', v: '正面，但有抱怨出貨速度', fresh: !t.at(6.0) }] : []),
          ...(t.at(6.0) ? [{ k: '結論', v: '答案不一致', tone: 'warn' as const, note: '它對這題沒把握' }] : []),
        ]
        return {
          ...chatView(
            reveal(t, [
              [0.3, { who: 'user', text: '這則評論是正面還是負面？「東西不錯，就是等了兩週才到。」' }],
              [1.4, { who: 'ai', text: '正面。' }],
              [2.4, { who: 'sys', text: '重新產生（同一個問題）' }],
              [3.2, { who: 'ai', text: '負面。', tone: 'warn' }],
              [4.2, { who: 'sys', text: '再重新產生一次' }],
              [5.0, { who: 'ai', text: '正面，但有抱怨出貨速度。' }],
            ]),
            [
              {
                id: 'runs',
                grow: 0.9,
                node: (
                  <Win title="同一題，三次的答案" icon={<BotIcon />} chip="徵兆" chipTone="pink" port="srcwin" portAt={0.35}>
                    <Pad>{runs.length ? <Kv rows={runs} /> : <p className="ai-q">同樣的問題、同樣的模型，問三次……</p>}</Pad>
                  </Win>
                ),
              },
              {
                id: 'why',
                grow: 1,
                node: (
                  <Win title="為什麼會這樣" icon={<BotIcon />} chip="原因" chipTone="lav">
                    <Pad gap>
                      <p>
                        模型是一小塊一小塊（token）<b>「依機率挑下一個字」</b>，挑的時候帶有隨機性，所以每次產生的答案可能不同。
                      </p>
                      {t.at(4.4) && (
                        <p>
                          題目越模稜兩可（又稱讚、又抱怨），分歧越大。<b>分歧本身就是訊號</b>：代表這題不該只問一次就相信。
                        </p>
                      )}
                      {t.at(6.4) && (
                        <p className="ai-q">
                          把 <b>temperature</b> 調低，答案會比較一致（但調到 0 也不保證每次完全一樣）——而且<b>一致不代表正確</b>，只是把「沒把握」藏起來。
                        </p>
                      )}
                    </Pad>
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            agent: { busy: (t.at(0.5) && !t.at(1.4)) || (t.at(2.5) && !t.at(3.2)) || (t.at(4.3) && !t.at(5.0)), tone: split ? 'warn' : 'idle', badge: split ? { text: '三次不一樣', tone: 'yellow' } : null },
          },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'agent', to: 'srcwin', kind: 'zoom' },
          ],
          flows: [
            { id: 'r1', from: 'agent', to: 'chat', token: 'response', label: '正面', start: 1.0, end: 1.4 },
            { id: 'r2', from: 'agent', to: 'chat', token: 'response', label: '負面', start: 2.8, end: 3.2 },
            { id: 'r3', from: 'agent', to: 'chat', token: 'response', label: '正面？', start: 4.6, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 每種錯誤的徵兆 ───────── */
    {
      id: 'signs',
      label: '徵兆',
      title: '五種錯，各有徵兆：其中三種程式就抓得到',
      text: (
        <>
          <strong>每一種錯都有徵兆，其中三種可以直接用程式抓。</strong>格式錯用 schema 驗證、截斷看停止原因、不穩定就多跑幾次比對；讀錯和編造比較難，要靠欄位互相驗算、對照原始資料，必要時交給人確認。AI 不會告訴你它錯了——先認得徵兆。
        </>
      ),
      duration: 6.6,
      scene: (t) => {
        const SIGNS: [string, string, string][] = [
          ['編造', '說得很肯定，對照原始資料卻找不到出處', '幻覺'],
          ['讀錯', '欄位之間算不起來；和原圖對照不一樣', 'OCR／讀圖'],
          ['格式錯', 'JSON 少欄位、改了名字、型別不對', '程式出錯'],
          ['截斷', '結尾停在半句；停止原因是 max_tokens', '輸出上限'],
          ['不穩定', '同一題重跑一次，答案就變', '隨機性'],
        ]
        const items: CheckItem[] = SIGNS.map(([label, desc, note], i) => ({ id: label, label, desc, note, state: t.at(0.3 + i * 0.5) ? 'warn' : 'todo' }))
        return {
          cols: COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'signs',
                  node: (
                    <Win title="五種錯誤，五個徵兆" icon={<BotIcon />} chip="交出去之前先看" chipTone="pink" port="chat" portSide="right" portAt={0.3}>
                      <Pad>
                        <Checks items={items} />
                      </Pad>
                    </Win>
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
                    <Recap title="哪些能用程式先抓" footLabel="一句話" foot={<>AI 不會告訴你它錯了。先認得徵兆；怎麼把錯擋下來，下一課講。</>}>
                      <table>
                        <thead>
                          <tr>
                            <th>錯誤</th>
                            <th>程式怎麼抓</th>
                            <th>抓得到嗎</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            ['格式錯', '用 schema 驗證欄位與型別', '能'],
                            ['截斷', '檢查停止原因是不是 max_tokens', '能'],
                            ['不穩定', '同一題多跑幾次，比對答案', '能'],
                            ['讀錯', '欄位互相驗算（數量 × 單價 ＝ 小計）', '部分'],
                            ['編造', '對照原始資料，找不到出處就標出來', '部分'],
                          ].map(([a, b, c], i) => (
                            <tr key={a} className={t.at(3.0 + i * 0.35) && i < 3 ? 'me' : undefined}>
                              <td>
                                <b>{a}</b>
                              </td>
                              <td>{b}</td>
                              <td>{c}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </Recap>
                  ),
                },
              ]}
            />
          ),
          nodes: { agent: { tone: 'warn' }, src: {} },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'src', to: 'agent' },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('ai-errors', {
      nodes: { agent: { tone: 'warn' }, src: {} },
      links: [{ from: 'src', to: 'agent' }],
    }),
  ],
}
