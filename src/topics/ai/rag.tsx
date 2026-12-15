import type { ReactNode } from 'react'
import { IconDatabase } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import type { ChatMsg } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { ChunkDoc, ChunkList, Cite, FailList, VecMap } from './agentParts'
import type { Chunk, DocLine, FailItem, VecPoint } from './agentParts'
import { AgentWin, ContextWin } from './kit'

/* ═══════════════════════════════════════════════════════════════
   RAG：讓 AI 讀你的文件
   模型沒讀過公司的手冊。RAG 的做法是「先找，再答」：
   事前把文件切塊、轉成向量存起來；問題進來先檢索最相關的幾段，
   連同問題交給模型，回答附上出處。答錯時，多半是檢索拿錯了段落。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.2, 0.4]

const CAST: SceneNode[] = [
  { id: 'docs', kind: 'doc', name: '員工手冊', at: [0.5, 0.24], info: '公司自己的文件。模型訓練時沒讀過它，所以要先整理成「找得到」的樣子。' },
  { id: 'api', kind: 'server', name: '知識庫後端', at: [0.5, 0.24], info: '知識庫的後端：收到問題 → 去向量資料庫找段落 → 把段落和問題一起交給模型 → 回傳答案和出處。' },
  { id: 'vdb', kind: 'database', name: '向量資料庫', at: [0.25, 0.8], info: '存著每一段文字和它的向量（一串數字）。問題進來時，找出向量最接近的幾段。' },
  { id: 'llm', kind: 'bot', name: 'AI 模型', at: [0.75, 0.8], info: '模型只負責「讀這幾段、組織成回答」。它答得對不對，取決於拿到的段落對不對。' },
]

/* ───────── 員工手冊 ───────── */
const MANUAL: DocLine[] = [
  { text: '# 喵喵科技 員工手冊（2025 版）', head: true },
  { text: '## 3.1 特休怎麼算', head: true, chunk: 0 },
  { text: '到職滿半年有 3 天特休，滿一年有 7 天，', chunk: 0 },
  { text: '之後依年資逐年增加。', chunk: 0 },
  { text: '## 3.2 特休沒休完', head: true, chunk: 1 },
  { text: '當年度沒休完的特休，可以遞延到', chunk: 1 },
  { text: '隔年 6 月 30 日前用完；', chunk: 1 },
  { text: '逾期沒休的天數，依日薪折算成工資。', chunk: 1 },
  { text: '## 3.3 病假', head: true, chunk: 2 },
  { text: '一年 30 天內，工資折半發給。', chunk: 2 },
  { text: '## 4.1 報帳', head: true, chunk: 3 },
  { text: '發票在 30 天內上傳到報帳系統，', chunk: 3 },
  { text: '主管核准後，隨下個月薪資撥款。', chunk: 3 },
]

const CHUNKS: Chunk[] = [
  { id: 'c1', no: 1, title: '特休怎麼算', text: '到職滿半年有 3 天、滿一年有 7 天…', src: '手冊 §3.1', color: 0 },
  { id: 'c2', no: 2, title: '特休沒休完', text: '可以遞延到隔年 6 月 30 日前用完；逾期折算工資', src: '手冊 §3.2', color: 1 },
  { id: 'c3', no: 3, title: '病假', text: '一年 30 天內，工資折半發給', src: '手冊 §3.3', color: 2 },
  { id: 'c4', no: 4, title: '報帳', text: '發票 30 天內上傳，隨下個月薪資撥款', src: '手冊 §4.1', color: 3 },
]

const POINTS: VecPoint[] = [
  { id: 'c1', label: '#1 特休怎麼算', x: 0.2, y: 0.2, color: 0 },
  { id: 'c2', label: '#2 特休沒休完', x: 0.38, y: 0.5, color: 1 },
  { id: 'c3', label: '#3 病假', x: 0.6, y: 0.18, color: 2 },
  { id: 'c4', label: '#4 報帳', x: 0.8, y: 0.82, color: 3 },
]

const VECTORS = [
  ['#1 特休怎麼算', '[ 0.12, −0.48, 0.33, 0.05, … ]', '§3.1'],
  ['#2 特休沒休完', '[ 0.15, −0.41, 0.29, 0.11, … ]', '§3.2'],
  ['#3 病假', '[ −0.22, 0.08, 0.41, −0.30, … ]', '§3.3'],
  ['#4 報帳', '[ 0.63, 0.27, −0.18, 0.44, … ]', '§4.1'],
]

const Q = '特休沒休完，可以留到明年嗎？'
const QUERY = { label: '你的問題', x: 0.3, y: 0.78 }
const ANSWER = '可以。當年度沒休完的特休，可以遞延到隔年 6 月 30 日前用完；逾期沒休的天數，會依日薪折算成工資。'

/* ───────── 共用的版面 ───────── */

function kbWin(msgs: ChatMsg[], input = '', focus = false) {
  return <AgentWin title="喵喵科技 知識庫" chip="知識庫介面" chipTone="green" msgs={msgs} input={input} focus={focus} portAt={0.3} placeholder="問問公司的規定…" empty={<>輸入問題，答案會附上出處</>} />
}

function manualWin(opts: { cuts?: number; colored?: number; hl?: number[]; chip?: ReactNode; foot?: ReactNode }) {
  return <ChunkDoc title="員工手冊.md" chip={opts.chip ?? '公司文件'} lines={MANUAL} cuts={opts.cuts} colored={opts.colored} hl={opts.hl} foot={opts.foot} />
}

function layout(left: { id: string; node: ReactNode }, right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left: <Stack items={[left]} />, right: <Column items={right} /> }
}

/** 依時間把訊息一則一則放出來 */
function reveal(t: Timeline, list: [number, ChatMsg][]): ChatMsg[] {
  return list.filter(([s]) => t.at(s)).map(([, m]) => m)
}

/** 游標：打字 → 按送出 */
function typing(t: Timeline, start: number, press: number): CursorSpec | null {
  if (t.at(press + 0.4)) return { to: 'page:chat-send', hide: true }
  if (t.at(press - 0.5)) return { to: 'page:chat-send', press: t.at(press) }
  if (t.at(start - 0.3)) return { to: 'page:chat', dx: 0.25 }
  return null
}

const ASKED: ChatMsg = { who: 'user', text: Q }
const answered = (on = false): ChatMsg => ({
  who: 'ai',
  tone: 'safe',
  text: (
    <>
      {ANSWER}
      <br />
      <Cite n={1} on={on}>
        員工手冊 §3.2
      </Cite>
    </>
  ),
})

const LINKS: CanvasLink[] = [
  { from: 'chat', to: 'api' },
  { from: 'api', to: 'vdb' },
  { from: 'api', to: 'llm' },
]

/* ───────── 常見失敗 ───────── */
const FAILS: FailItem[] = [
  {
    id: 'old',
    title: '找錯段落：拿到舊版手冊',
    sign: <>引用的出處是「2023 舊版」</>,
    cause: <>新舊兩版內容很像，舊版的分數剛好高一點</>,
    fix: <>舊文件下架或標上版本；只檢索有效的版本</>,
  },
  {
    id: 'cut',
    title: '段落切壞：答案只講一半',
    tone: 'warn',
    sign: <>答案停在「隔年 6 月」，少了期限和折算</>,
    cause: <>照固定字數切，一句話被切成兩段</>,
    fix: <>照標題、段落來切；相鄰段落留一點重疊</>,
  },
]

export const aiRag: SimLessonData = {
  id: 'ai-rag',
  title: 'RAG：讓 AI 讀你的文件',
  cast: CAST,
  next: nextStop('ai-rag'),
  beats: [
    /* ───────── 1. 文件切塊 ───────── */
    {
      id: 'chunk',
      label: '切塊',
      title: '文件太長，先切成一段一段',
      text: (
        <>
          <strong>文件太長，一次塞不進 AI，所以先切成一小段一小段。</strong>通常照標題或段落切，每段幾百字。每一段都記住<strong>它出自哪份文件、哪一節</strong>——之後回答時，要能指出答案是從哪裡來的。
        </>
      ),
      duration: 7.2,
      scene: (t) => {
        const steps = [1.0, 2.2, 3.4, 4.6]
        const colored = steps.filter((s) => t.at(s)).length
        const cuts = steps.filter((s) => t.at(s + 0.6)).length
        return {
          ...layout({ id: 'manual', node: manualWin({ colored, cuts: Math.min(cuts, 3), foot: <>照標題切：一節一段，每段記住出處</> }) }, [
            {
              id: 'chunks',
              node: (
                <ChunkList
                  chip="事前整理一次"
                  items={CHUNKS.filter((_, i) => t.at(steps[i] + 0.7)).map((c, i) => ({ ...c, fresh: !t.at(steps[i] + 2) }))}
                  empty="還沒切"
                  foot={<>每一段：一小段文字＋出處（哪份文件、哪一節）</>}
                />
              ),
            },
          ]),
          nodes: { docs: { busy: t.at(0.8) && !t.at(5.4), badge: t.at(5.4) ? { text: '切成 4 段', tone: 'green' } : null } },
          links: [
            { from: 'doc', to: 'docs', kind: 'zoom' },
            { from: 'docs', to: 'chunks' },
          ],
          flows: steps.map((s, i) => ({ id: `c${i}`, from: 'docs', to: 'chunks', token: 'file' as const, label: `#${i + 1}`, start: s, end: s + 0.7 })),
          cursor: null,
        }
      },
    },

    /* ───────── 2. 轉向量存起來 ───────── */
    {
      id: 'embed',
      label: '轉成向量',
      title: '每一段換成一串數字，存進向量資料庫',
      text: (
        <>
          <strong>每一段都換成一串數字，意思接近的段落，數字也接近。</strong>這串數字叫<strong>向量</strong>。畫成地圖來看（實際有上千個數字，這裡壓成平面示意）：兩段都在講特休，點就靠在一起；報帳離得很遠。全部存進<strong>向量資料庫</strong>，之後就能「找意思最接近的段落」，不必字面一模一樣。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const steps = [0.8, 1.7, 2.6, 3.5]
        const shown = steps.filter((s) => t.at(s + 0.6)).length
        const close = t.at(4.8)
        return {
          ...layout({ id: 'manual', node: manualWin({ colored: 4, cuts: 3, foot: <>照標題切：一節一段，每段記住出處</> }) }, [
            {
              id: 'vmap',
              grow: 1.05,
              node: (
                <VecMap
                  chip="意思近 → 點就近"
                  points={POINTS.slice(0, shown).map((p) => ({ ...p, hit: close && (p.id === 'c1' || p.id === 'c2') }))}
                  foot={close ? <>#1、#2 都在講特休，靠在一起；#4 報帳離得很遠。</> : <>每一段變成地圖上的一個點</>}
                />
              ),
            },
            {
              id: 'vtable',
              grow: 0.95,
              node: vecTable(VECTORS.slice(0, shown)),
            },
          ]),
          nodes: { docs: {}, vdb: { busy: t.at(0.9) && !t.at(4.2), badge: t.at(4.2) ? { text: '4 段都存好了', tone: 'green' } : null } },
          links: [
            { from: 'docs', to: 'vdb' },
            { from: 'vdb', to: 'vmap', kind: 'zoom' },
          ],
          flows: steps.map((s, i) => ({ id: `e${i}`, from: 'docs', to: 'vdb', token: 'file' as const, label: `#${i + 1} → 向量`, start: s, end: s + 0.6 })),
          cursor: null,
        }
      },
    },

    /* ───────── 3. 問題進來先檢索 ───────── */
    {
      id: 'retrieve',
      label: '先檢索',
      title: '問題進來，先找最相關的段落',
      text: (
        <>
          <strong>問題進來，先去資料庫找出最相關的幾段，還不急著問 AI。</strong>問題也換成向量，在地圖上落在「特休沒休完」旁邊；後端取分數最高的兩段。這一步叫<strong>檢索</strong>——答案好不好，很大一部分在這裡就決定了。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const press = 2.2
        const sent = t.at(press + 0.1)
        const qOn = t.at(3.7)
        const linked = t.at(4.3)
        const scored = t.at(4.7)
        const score: Record<string, number> = { c1: 0.78, c2: 0.91, c3: 0.35, c4: 0.12 }
        const ranked = [...CHUNKS].sort((a, b) => score[b.id] - score[a.id])
        return {
          ...layout({ id: 'chat', node: kbWin(reveal(t, [[press + 0.1, ASKED]]), sent ? '' : t.typed(Q, 0.5, 11), t.at(0.3) && !sent) }, [
            {
              id: 'vmap',
              grow: 1.05,
              node: <VecMap chip="找最近的點" points={POINTS.map((p) => ({ ...p, hit: linked && (p.id === 'c1' || p.id === 'c2') }))} query={qOn ? QUERY : null} linked={linked ? ['c2', 'c1'] : []} foot={linked ? <>離問題最近的兩個點：#2、#1</> : <>問題也換成向量，放上同一張地圖</>} />,
            },
            {
              id: 'chunks',
              grow: 0.95,
              node: (
                <ChunkList
                  title="找到的段落"
                  chip="取前 2 段（分數為示意）"
                  compact
                  items={scored ? ranked.map((c) => ({ ...c, score: score[c.id], tone: score[c.id] > 0.5 ? ('hit' as const) : ('dim' as const) })) : []}
                  empty="還沒開始找"
                />
              ),
            },
          ]),
          nodes: { api: { busy: t.at(2.9) && !t.at(5.8) }, vdb: { busy: t.at(3.6) && !t.at(4.9), badge: scored ? { text: '找到 #2、#1', tone: 'green' } : null }, llm: {} },
          links: [...LINKS, { from: 'vdb', to: 'vmap', kind: 'zoom' }],
          flows: [
            { id: 'q', from: 'chat', to: 'api', token: 'request', label: '問題', start: press + 0.15, end: 2.9 },
            { id: 's', from: 'api', to: 'vdb', token: 'request', label: '找相近的段落', start: 3.0, end: 3.6 },
            { id: 'r', from: 'vdb', to: 'api', token: 'file', label: '#2、#1', start: 5.1, end: 5.8 },
          ],
          cursor: typing(t, 0.5, press),
        }
      },
    },

    /* ───────── 4. 段落連同問題交給模型 ───────── */
    {
      id: 'generate',
      label: '交給 AI 回答',
      title: '把段落連同問題交給 AI，請它照著回答',
      text: (
        <>
          <strong>AI 沒讀過你們的手冊，它只是讀這兩段，再整理成回答。</strong>後端把「找到的段落＋你的問題」一起交給模型，並交代規則：<strong>只能根據這些段落回答</strong>，找不到就說手冊裡沒寫，每句都標出處（這是請模型照做，不是保證，所以才要附出處讓人核對）。不用重新訓練模型，文件更新了，把更新的部分重新切塊、存一次就好。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const done = t.at(5.0)
        return {
          ...layout({ id: 'chat', node: kbWin([ASKED, ...(done ? [answered()] : [])]) }, [
            {
              id: 'ctx',
              node: (
                <ContextWin
                  title="AI 這次看到的東西"
                  chip="這一個問題"
                  blocks={[
                    ...(t.at(0.4) ? [{ id: 'r', label: '規則：只能根據下面的段落回答；找不到就說「手冊裡沒有寫」；標出處', kind: 'rule' as const, size: 0.22, fresh: !t.at(2.2) }] : []),
                    ...(t.at(0.9) ? [{ id: 'd2', label: '段落 #2：特休沒休完（手冊 §3.2）', note: '0.91', kind: 'doc' as const, size: 0.3, fresh: !t.at(2.6) }] : []),
                    ...(t.at(1.3) ? [{ id: 'd1', label: '段落 #1：特休怎麼算（手冊 §3.1）', note: '0.78', kind: 'doc' as const, size: 0.26, fresh: !t.at(3.0) }] : []),
                    ...(t.at(1.7) ? [{ id: 'q', label: `問題：${Q}`, kind: 'prompt' as const, size: 0.08, fresh: !t.at(3.4) }] : []),
                  ]}
                  foot={<>整份手冊沒有交給 AI，只交了找到的兩段——所以「找得對不對」最重要。</>}
                />
              ),
            },
          ]),
          nodes: { api: { busy: t.at(0.3) && !t.at(1.6) }, vdb: {}, llm: { busy: t.at(1.6) && !t.at(3.7), tone: done ? 'safe' : 'idle', badge: done ? { text: '照段落回答', tone: 'green' } : null } },
          links: [...LINKS, { from: 'llm', to: 'ctx', kind: 'zoom' }],
          flows: [
            { id: 'p', from: 'api', to: 'llm', token: 'file', label: '問題＋2 段', start: 0.5, end: 1.6 },
            { id: 'a', from: 'llm', to: 'api', token: 'response', label: '回答＋出處', start: 3.7, end: 4.3 },
            { id: 'b', from: 'api', to: 'chat', token: 'response', label: '回答', start: 4.4, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 附引用來源 ───────── */
    {
      id: 'cite',
      label: '附出處',
      title: '回答附上出處，點一下就能核對原文',
      text: (
        <>
          <strong>答案後面附上出處，使用者點一下就能自己核對。</strong>不用「相信 AI」——打開原文看一眼就知道對不對。介面上要做的，就是把<strong>引用了哪幾段</strong>清楚地顯示出來，讓人一點就跳到原文。
        </>
      ),
      duration: 6.4,
      scene: (t) => {
        const open = t.at(1.5)
        return {
          ...layout({ id: 'chat', node: kbWin([ASKED, answered(t.at(1.3))]) }, [
            {
              id: 'src',
              node: open ? (
                manualWin({ colored: 0, hl: [4, 5, 6, 7], chip: '引用的原文', foot: <>§3.2 特休沒休完：和答案一字一句對得上</> })
              ) : (
                <ChunkList title="引用的原文" chip="點出處打開" items={[]} empty="點一下答案後面的出處" />
              ),
            },
          ]),
          nodes: { api: {}, vdb: { badge: open ? { text: '§3.2', tone: 'green' } : null }, llm: { tone: 'safe' } },
          links: LINKS,
          flows: [],
          cursor: t.at(2.4) ? null : t.at(0.5) ? { to: 'page:cite-1', press: t.at(1.3) && !t.at(1.6), dx: 0.5, dy: 0.5 } : null,
        }
      },
    },

    /* ───────── 6. 常見失敗 ───────── */
    {
      id: 'fail',
      label: '常見失敗',
      title: '答錯時，多半是一開始就拿錯了段落',
      text: (
        <>
          <strong>RAG 答錯，多半不是 AI 不會講，而是一開始就拿錯了資料。</strong>
          <strong>找錯段落</strong>：新舊兩版手冊很像，拿到了舊版。<strong>段落切壞</strong>：照固定字數切，一句話斷成兩半，答案只講一半。兩種都能從<strong>引用</strong>看出來——答錯時先看它引用了哪幾段。
        </>
      ),
      duration: 11,
      scene: (t) => {
        const b = t.at(5.6)
        const msgs = reveal(t, [
          [0.3, { who: 'user', text: '特休沒休完會怎樣？' }],
          [
            1.6,
            {
              who: 'ai',
              tone: 'danger',
              text: (
                <>
                  沒休完的特休，年底會直接折算成工資，不能留到隔年。
                  <br />
                  <Cite n={1} tone="bad">
                    員工手冊（2023 舊版）§3.2
                  </Cite>
                </>
              ),
            },
          ],
          [5.9, { who: 'user', text: '特休可以留到什麼時候？' }],
          [
            7.2,
            {
              who: 'ai',
              tone: 'warn',
              text: (
                <>
                  可以遞延到隔年 6 月。
                  <br />
                  <Cite n={2} tone="bad">
                    員工手冊 §3.2（第 1 段）
                  </Cite>
                </>
              ),
            },
          ],
        ])
        const retrieved: Chunk[] = b
          ? [
              { id: 'b1', no: 2, title: '特休沒休完（前半）', text: '當年度沒休完的特休，可以遞延到隔年 6 月', src: '§3.2', color: 1, score: 0.88, tone: 'cut', fresh: !t.at(8.5) },
              { id: 'b2', no: 2, title: '（後半，沒被找到）', text: '30 日前用完；逾期沒休的天數，依日薪折算…', src: '§3.2', color: 1, score: 0.41, tone: 'dim' },
            ]
          : t.at(1.0)
            ? [
                { id: 'a1', no: 7, title: '特休沒休完（2023 舊版）', text: '年底未休完的特休，一律折算工資，不得遞延', src: '舊版 §3.2', color: 4, score: 0.92, tone: 'bad', fresh: !t.at(3) },
                { id: 'a2', no: 2, title: '特休沒休完（2025 版）', text: '可以遞延到隔年 6 月 30 日前用完…', src: '§3.2', color: 1, score: 0.9, tone: 'dim' },
              ]
            : []
        return {
          ...layout({ id: 'chat', node: kbWin(msgs) }, [
            {
              id: 'chunks',
              grow: 0.75,
              node: <ChunkList title="這次找到的段落" chip={b ? '一句被切成兩段' : '新舊兩版很像'} items={retrieved} compact empty="—" />,
            },
            {
              id: 'fails',
              grow: 1.25,
              node: <FailList title="常見的兩種失敗" chip="從引用看得出來" items={FAILS.filter((_, i) => t.at(i === 0 ? 2.8 : 8.4))} />,
            },
          ]),
          nodes: {
            api: {},
            vdb: { tone: b ? 'warn' : t.at(1.0) ? 'danger' : 'idle', badge: b ? (t.at(6.6) ? { text: '只拿到半句', tone: 'yellow' } : null) : t.at(1.0) ? { text: '拿到舊版', tone: 'pink' } : null },
            llm: {},
          },
          links: LINKS,
          flows: [
            { id: 'a', from: 'vdb', to: 'api', token: 'file', label: '舊版 §3.2', start: 0.6, end: 1.2 },
            { id: 'b', from: 'vdb', to: 'api', token: 'file', label: '半句', start: 6.3, end: 6.9 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('ai-rag', {
      nodes: { vdb: { tone: 'safe', at: [0.5, 0.26] }, llm: { tone: 'safe', at: [0.5, 0.8] } },
      links: [{ from: 'vdb', to: 'llm' }],
    }),
  ],
}

/** 向量資料庫裡存了什麼（表格） */
function vecTable(rows: string[][]) {
  return (
    <Win title="向量資料庫裡存的東西" icon={<IconDatabase size={14} />} chip="一段一列" chipTone="lav" port="vtable" portAt={0.4}>
      <DataTable cols={['段落', '向量（只列前 4 個數字）', '出處']} widths={['30%', '52%', '18%']} rows={rows.map((r, i) => ({ cells: r, fresh: i === rows.length - 1 }))} compact />
      <div className="agp-foot">實際上每段有幾百到幾千個數字（看用哪個模型）；這裡只列前 4 個</div>
    </Win>
  )
}
