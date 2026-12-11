import type { ReactNode } from 'react'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Checks } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { BoardWin, DocWin, Gloss, ScopeWin, TalkWin } from './kit'
import type { BoardStep, DocPart } from './kit'
import { talk } from './talk'
import type { TalkLine } from './talk'

/* ═══════════════════════════════════════════════════════════════
   把客戶的話翻成規格
   客戶說「報表太慢」→ 追問現在怎麼做、有哪些例外 → 拆成步驟找出痛點 →
   寫成可以驗收的規格 → 講好這期做什麼、不做什麼 → 用白話念一次給客戶確認。
   左邊是和客戶的對話；右邊是白板、規格書。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.22, 0.38]

const CAST: SceneNode[] = [
  { id: 'client', kind: 'person', name: '客戶', at: [0.3, 0.14], info: '業務部的主管。他很清楚哪裡不順，但講的是自己工作上的說法，不是規格。' },
  { id: 'me', kind: 'person', name: '工程師（你）', at: [0.78, 0.36], info: '你：負責把客戶的話翻成「能動手做、做完能檢查」的規格。' },
  { id: 'board', kind: 'sheet', name: '白板', at: [0.26, 0.8], info: '白板：把客戶現在的做法一步一步寫上去，誰做、花多久，一眼看出卡在哪裡。' },
  { id: 'spec', kind: 'doc', name: '規格書', at: [0.78, 0.84], info: '規格書：把「要做什麼、做到怎樣才算好」寫下來，雙方都同意的文件。' },
]

const BASE_LINKS: CanvasLink[] = [{ from: 'client', to: 'me' }]

const left = (id: string, node: ReactNode) => <Stack items={[{ id, node }]} />
const right = (items: ColumnItem[]) => <Column items={items} />

/* ───────── 白板上的流程 ───────── */

interface Step {
  id: string
  text: string
  who: string
  time: string
  pain?: boolean
}

const STEPS: Step[] = [
  { id: 's1', text: '等 12 區業務把訂單 Excel 寄來', who: '業務 → 助理', time: '半天（要催）' },
  { id: 's2', text: '把 12 個檔案一個一個貼成一份', who: '助理', time: '1 天', pain: true },
  { id: 's3', text: '從公司系統匯出退貨，手動一筆筆扣掉', who: '助理', time: '半天', pain: true },
  { id: 's4', text: '核對數字、改打錯的地方', who: '助理', time: '2 小時' },
  { id: 's5', text: '做成圖表，寄給主管', who: '助理', time: '1 小時' },
]

/** shown：已經寫上白板的步驟數；timed：有沒有量時間；pain：有沒有標出痛點 */
function boardSteps(shown: number, timed: boolean, pain: boolean, freshFrom = 99): BoardStep[] {
  return STEPS.slice(0, shown).map((s, i) => ({
    id: s.id,
    text: s.text,
    who: s.who,
    time: timed ? s.time : undefined,
    mark: pain ? (s.pain ? 'pain' : 'ok') : undefined,
    fresh: i >= freshFrom,
  }))
}

const EXCEPTION = (
  <>
    <b>例外：</b>有業務晚交、退貨跨到下個月 → 整份要重算
  </>
)

/* ───────── 規格書 ───────── */

function specParts(t: Timeline, from: number, opts: { fixed?: boolean } = {}): DocPart[] {
  const at = (i: number) => t.at(from + i * 1.1)
  return [
    {
      id: 'why',
      label: '要解決的問題',
      wait: !at(0),
      rows: [{ k: '現況', v: '每月整理業績要 2 天，其中 1.5 天是人工合併檔案、扣退貨' }],
    },
    {
      id: 'in',
      label: '輸入：要給系統什麼',
      wait: !at(1),
      rows: [
        { k: '訂單', v: '12 區業務的訂單 Excel（固定格式）' },
        { k: '退貨', v: '公司系統匯出的退貨清單' },
      ],
    },
    {
      id: 'out',
      label: '輸出：系統要產出什麼',
      wait: !at(2),
      rows: [{ k: '月報', v: '各區、各業務的業績，已扣掉退貨，寄給主管' }],
    },
    {
      id: 'ok',
      label: '成功標準：做到怎樣才算好',
      wait: !at(3),
      rows: [
        { k: '時間', v: '每月 1 號早上 9 點前產出', old: '報表要變快', tone: t.at(from + 3.6) ? 'safe' : undefined },
        { k: '人力', v: '從 2 天變 2 小時內（含人工核對）', tone: t.at(from + 3.6) ? 'safe' : undefined },
        { k: '正確', v: '總數和財務部的月結一致', tone: t.at(from + 3.6) ? 'safe' : undefined },
      ],
    },
    {
      id: 'odd',
      label: '例外怎麼處理',
      wait: !at(4),
      rows: [
        { k: '晚交', v: '補傳後自動重算' },
        { k: '格式不對', v: '列進「待確認清單」，不自己亂猜' },
        ...(opts.fixed ? [{ k: '退貨月份', v: '算在原本出貨的那個月（不是退貨那天）', tone: 'safe' as const, fresh: true }] : []),
      ],
    },
  ]
}

/* ───────── 對話 ───────── */

const ASK: TalkLine[] = [
  { at: 0.3, who: 'me', text: '可以帶我走一遍嗎？從拿到資料，到報表交到主管手上，現在是怎麼做的？', type: true },
  { at: 3.0, who: 'client', text: '月初各區業務把訂單 Excel 寄給助理，助理貼成一份，再扣掉退貨……' },
  { at: 5.4, who: 'me', text: '每一步大概是誰在做？' },
  { at: 6.2, who: 'client', text: '寄檔案是業務，後面全部是助理一個人。' },
  { at: 7.6, who: 'me', text: '有沒有特別麻煩的時候？' },
  { at: 8.4, who: 'client', text: '有人晚交，或退貨跨到下個月，整份就要重算。', tone: 'warn' },
  { at: 9.4, who: 'note', text: '例外：不照平常流程走的情況' },
]

const PAIN: TalkLine[] = [
  { at: 0.3, who: 'me', text: '每一步大概花多久？' },
  { at: 1.2, who: 'client', text: '等檔案半天，貼檔案一天，扣退貨半天，後面再幾個小時。' },
  { at: 5.6, who: 'me', text: '所以真正慢的是「貼檔案、扣退貨」，不是報表網頁？' },
  { at: 6.8, who: 'client', text: '對！網頁一下就開了，是我們整理要兩天。', tone: 'safe' },
]

const SCOPE: TalkLine[] = [
  { at: 0.3, who: 'client', text: '那可以順便做週報嗎？還有，手機也要能看！', tone: 'warn' },
  { at: 2.0, who: 'me', text: '好，我都記下來。這期先把月報做好，週報和手機版放下一期，可以嗎？', type: true },
  { at: 5.6, who: 'client', text: '可以，月報最急。' },
  { at: 6.4, who: 'me', text: '另外，公司原本的系統我們不會改，只讀它匯出的檔案。' },
  { at: 7.8, who: 'client', text: '了解。', tone: 'safe' },
]

const RECAP_SAY = '我用我的話說一次，您看對不對：以後每個月 1 號早上，系統會自動把 12 區的 Excel 合起來、扣掉退貨，9 點前把月報寄給主管。檔案格式不對的，會列在一張清單上請助理確認。週報和手機版下一期再做。'

const CONFIRM: TalkLine[] = [
  { at: 0.3, who: 'me', text: RECAP_SAY, type: true, cps: 26 },
  { at: 5.2, who: 'client', text: '對，就是這樣！啊，不過退貨要照「出貨的月份」算，不是退貨那天。', tone: 'warn' },
  { at: 7.0, who: 'me', text: '了解，我馬上改進規格書，改好再給您確認一次。' },
  { at: 8.4, who: 'note', text: '誤會在動工前就被抓到了' },
]

/* ───────── 第一幕：「報表太慢」可能是什麼意思 ───────── */

const MEANINGS = [
  { id: 'web', text: '打開報表網頁要等很久', kind: '網頁慢' },
  { id: 'calc', text: '報表上的數字要算很久', kind: '查詢慢' },
  { id: 'hand', text: '整理資料要人工花好幾天', kind: '流程慢' },
  { id: 'late', text: '主管拿到報表的時間太晚', kind: '交期晚' },
]

function meaningWin(t: Timeline) {
  return (
    <Win title="這句話可能是什麼意思" chip="還不知道是哪一種" chipTone="yellow" port="mean" portAt={0.3}>
      <div className="dv-pad">
        <div className="dv-meaning">
          <div className="dv-quote">「報表太慢」</div>
          {MEANINGS.filter((_, i) => t.at(2.6 + i * 0.7)).map((m, i) => (
            <div key={m.id} className="dv-maybe">
              <i>{i + 1}</i>
              <span>{m.text}</span>
              <em>{m.kind}</em>
            </div>
          ))}
        </div>
        {t.at(5.8) && (
          <Gloss term="業務語言" tone="yellow">
            客戶用自己工作上的說法描述問題。講的是「感覺」，還不是「要做什麼」。四種意思，做法完全不同。
          </Gloss>
        )}
      </div>
    </Win>
  )
}

/* ───────── 第四幕：怎樣才算「可以驗收」 ───────── */

function acceptWin(t: Timeline) {
  const items: CheckItem[] = [
    { id: 'bad', label: '「報表要變快」', desc: '快多少？誰來量？做完了雙方各說各話', state: t.at(1.0) ? 'bad' : 'todo', note: t.at(1.0) ? '沒辦法驗收' : undefined },
    { id: 'good', label: '「每月 1 號早上 9 點前產出，總數和財務對得上」', desc: '到時候打開信箱、對一下數字，就知道有沒有做到', state: t.at(2.4) ? 'ok' : 'todo', note: t.at(2.4) ? '可以驗收' : undefined },
  ]
  return (
    <Win title="怎樣才算「可以驗收」" chip="同一個需求，兩種寫法" chipTone="lav" port="acc" portSide="right" portAt={0.3}>
      <div className="dv-pad">
        <Checks items={items} />
        {t.at(4.0) && (
          <Gloss term="驗收" tone="green">
            客戶照事先講好的標準檢查成果，決定「收不收」。標準越具體，越不會吵架。
          </Gloss>
        )}
        {t.at(5.4) && (
          <Gloss term="規格" tone="blue">
            把「要做什麼、做到怎樣才算好」寫下來，雙方都同意的文件。
          </Gloss>
        )}
      </div>
    </Win>
  )
}

export const dlvInterview: SimLessonData = {
  id: 'dlv-interview',
  title: '把客戶的話翻成規格',
  cast: CAST,
  next: nextStop('dlv-interview'),
  beats: [
    /* ───────── 1. 客戶說的話 ───────── */
    {
      id: 'words',
      label: '客戶說的話',
      title: '客戶說「報表太慢」：這是感覺，還不是規格',
      text: (
        <>
          <strong>客戶說的是感覺，不是規格。</strong>「報表太慢」可能是網頁打開慢、數字算得慢、整理資料花人工，或主管拿到得太晚——四種意思，做法完全不同。這種用自己工作上的說法描述問題的話，叫「業務語言」；你的第一步，是把它翻成能動手做的事。
        </>
      ),
      duration: 7.4,
      scene: (t) => ({
        cols: COLS,
        left: left(
          'talk',
          <TalkWin
            chip="第一次開會"
            port="talk"
            portAt={0.3}
            msgs={talk(t, [
              { at: 0.3, who: 'client', text: '每個月的業績報表太慢了，可以幫我們弄快一點嗎？', type: true },
              { at: 6.4, who: 'me', text: '好，我先確認一下：「慢」是指哪個部分？' },
            ])}
          />,
        ),
        right: right([{ id: 'mean', node: meaningWin(t) }]),
        nodes: {
          client: { busy: t.at(0.3) && !t.at(2.4), badge: t.at(2.2) ? { text: '「報表太慢」', tone: 'yellow' } : null },
          me: { busy: t.at(2.6) && !t.at(5.6), badge: t.at(5.8) ? { text: '是哪一種慢？', tone: 'lav' } : null },
        },
        links: [...BASE_LINKS, { from: 'client', to: 'talk', kind: 'zoom' }, { from: 'me', to: 'mean', kind: 'zoom' }],
        flows: [{ id: 'w', from: 'client', to: 'me', token: 'mail', label: '報表太慢', start: 1.6, end: 2.5 }],
        cursor: null,
      }),
    },

    /* ───────── 2. 追問現況與例外 ───────── */
    {
      id: 'ask',
      label: '追問現況',
      title: '追問現況：先別想怎麼改，請客戶從頭走一遍「現在怎麼做」',
      text: (
        <>
          <strong>先別急著想怎麼改，先把「現在怎麼做」問清楚。</strong>請客戶從頭到尾走一遍：每一步在做什麼、誰在做。再問一句「什麼時候特別麻煩」——這叫<b>例外</b>，就是不照平常流程走的情況。很多需求真正卡住的地方，都藏在例外裡。
        </>
      ),
      duration: 10.4,
      scene: (t) => {
        const shown = step5(t)
        return {
          cols: COLS,
          left: left('talk', <TalkWin chip="追問" port="talk" portAt={0.3} msgs={talk(t, ASK)} />),
          right: right([
            {
              id: 'boardp',
              node: <BoardWin chip="現在的做法" port="boardp" portAt={0.35} steps={boardSteps(shown, false, false, shown - 1)} side={t.at(8.8) ? EXCEPTION : undefined} />,
            },
          ]),
          nodes: {
            client: { busy: t.at(3.0) && !t.at(9.0) },
            me: { busy: t.at(0.3) && !t.at(2.8) },
            board: { busy: t.at(3.4) && !t.at(9.2), badge: t.at(8.8) ? { text: '還有例外', tone: 'yellow' } : shown ? { text: `寫上 ${shown} 步`, tone: 'lav' } : null },
          },
          links: [...BASE_LINKS, { from: 'me', to: 'board' }, { from: 'client', to: 'talk', kind: 'zoom' }, { from: 'board', to: 'boardp', kind: 'zoom' }],
          flows: [
            { id: 'q', from: 'me', to: 'client', token: 'request', label: '現在怎麼做？', start: 1.6, end: 2.6 },
            { id: 'a', from: 'client', to: 'me', token: 'response', label: '流程', start: 3.2, end: 4.0 },
            { id: 'b', from: 'me', to: 'board', token: 'file', label: '寫上白板', start: 4.2, end: 5.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 拆成步驟，找出痛點 ───────── */
    {
      id: 'pain',
      label: '找出痛點',
      title: '找出痛點：每一步量時間，兩天裡一天半卡在兩個步驟',
      text: (
        <>
          <strong>把流程拆開、量時間，真正慢的通常只有一兩步。</strong>五個步驟各花多久寫上白板，一眼就看出來：兩天裡有一天半，花在「人工貼檔案、扣退貨」。這叫<b>痛點</b>，就是最痛、最值得先解決的那一步。報表網頁其實只要 3 秒——如果一開始就去改網頁，做完客戶還是一樣慢。
        </>
      ),
      duration: 9.0,
      scene: (t) => {
        const timed = t.at(1.8)
        const pain = t.at(3.4)
        return {
          cols: COLS,
          left: left('talk', <TalkWin chip="量時間" port="talk" portAt={0.3} msgs={talk(t, PAIN)} />),
          right: right([
            {
              id: 'boardp',
              node: (
                <BoardWin
                  chip={pain ? '痛點找到了' : '現在的做法'}
                  chipTone={pain ? 'pink' : 'lav'}
                  port="boardp"
                  portAt={0.35}
                  steps={boardSteps(5, timed, pain)}
                  side={EXCEPTION}
                  foot={
                    t.at(4.4) ? (
                      <>
                        兩天裡，<b>一天半</b>花在第 2、3 步：人工貼檔案、扣退貨。<strong>打開報表網頁只要 3 秒</strong>——網頁不慢。
                      </>
                    ) : undefined
                  }
                />
              ),
            },
          ]),
          nodes: {
            client: { busy: t.at(1.2) && !t.at(2.2), tone: t.at(6.8) ? 'safe' : 'idle' },
            me: { badge: t.at(5.6) ? { text: '不是網頁慢', tone: 'lav' } : null },
            board: { tone: pain ? 'danger' : 'idle', badge: pain ? { text: '痛點：第 2、3 步', tone: 'pink' } : timed ? { text: '寫上時間', tone: 'lav' } : null },
          },
          links: [...BASE_LINKS, { from: 'me', to: 'board' }, { from: 'client', to: 'talk', kind: 'zoom' }, { from: 'board', to: 'boardp', kind: 'zoom' }],
          flows: [{ id: 'b', from: 'me', to: 'board', token: 'file', label: '每步花多久', start: 1.0, end: 1.8 }],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 寫成可以驗收的規格 ───────── */
    {
      id: 'spec',
      label: '寫成規格',
      title: '寫成規格：輸入、輸出，和「做到怎樣才算好」',
      text: (
        <>
          <strong>規格要寫到雙方都能檢查「到底做到了沒」。</strong>寫清楚三件事：輸入（給系統什麼）、輸出（系統產出什麼）、成功標準（做到怎樣才算好）。「報表要變快」沒辦法驗收——快多少、誰來量？改成「每月 1 號早上 9 點前產出、總數和財務對得上」，到時候一看就知道。
        </>
      ),
      duration: 10.0,
      scene: (t) => ({
        cols: COLS,
        left: left('acc', acceptWin(t)),
        right: right([{ id: 'specp', node: <DocWin title="業績月報自動化 · 規格書" chip="v0.1 草稿" chipTone="yellow" port="specp" portAt={0.2} parts={specParts(t, 0.6)} /> }]),
        nodes: {
          me: { busy: t.at(0.6) && !t.at(5.4) },
          board: { tone: 'danger', badge: { text: '痛點：第 2、3 步', tone: 'pink' } },
          spec: { busy: t.at(0.6) && !t.at(5.4), tone: t.at(5.4) ? 'safe' : 'idle', badge: t.at(5.4) ? { text: '寫好了：可以驗收', tone: 'green' } : { text: '一段一段寫', tone: 'lav' } },
        },
        links: [{ from: 'board', to: 'spec' }, { from: 'me', to: 'spec' }, { from: 'me', to: 'acc', kind: 'zoom' }, { from: 'spec', to: 'specp', kind: 'zoom' }],
        flows: [{ id: 'p', from: 'board', to: 'spec', token: 'file', label: '痛點 → 規格', start: 0.3, end: 1.2 }],
        cursor: null,
      }),
    },

    /* ───────── 5. 講好範圍 ───────── */
    {
      id: 'scope',
      label: '講好範圍',
      title: '講好範圍：這期做、下期做、不做',
      text: (
        <>
          <strong>講清楚這次做什麼、不做什麼，專案才不會一直長大。</strong>聊開之後，客戶很自然會想多加：週報、手機版……全部答應，時間和品質一定出事。把要求分成三欄——這期做、下期做、不做——讓客戶自己挑最急的先做。這張表就是「範圍」，之後有新要求，就拿它出來討論要放哪一期。
        </>
      ),
      duration: 9.4,
      scene: (t) => ({
        cols: COLS,
        left: left('talk', <TalkWin chip="客戶想多加" port="talk" portAt={0.3} msgs={talk(t, SCOPE)} />),
        right: right([
          {
            id: 'scopep',
            node: (
              <ScopeWin
                port="scopep"
                portAt={0.3}
                cols={[
                  {
                    id: 'now',
                    label: '這期做',
                    items: [{ text: '自動合併 12 區的檔案' }, { text: '自動扣掉退貨' }, { text: '每月 1 號產出月報、寄信' }, { text: '格式不對的列進待確認清單' }],
                  },
                  { id: 'later', label: '下期做', items: t.at(3.8) ? [{ text: '週報', fresh: true }, { text: '手機版畫面', fresh: true }] : [] },
                  { id: 'no', label: '不做', items: t.at(7.0) ? [{ text: '修改公司原本的系統', fresh: true }] : [] },
                ]}
                foot={t.at(8.2) ? <>寫下來、雙方確認。之後多出來的要求，就照這張表討論要放哪一期。</> : undefined}
              />
            ),
          },
        ]),
        nodes: {
          client: { tone: t.at(0.3) && !t.at(5.6) ? 'warn' : 'idle', badge: t.at(0.3) && !t.at(5.6) ? { text: '週報？手機版？', tone: 'yellow' } : null },
          me: { busy: t.at(2.0) && !t.at(5.0) },
          spec: { tone: 'safe', badge: t.at(8.2) ? { text: '範圍寫進規格', tone: 'green' } : null },
        },
        links: [...BASE_LINKS, { from: 'me', to: 'spec' }, { from: 'client', to: 'talk', kind: 'zoom' }, { from: 'spec', to: 'scopep', kind: 'zoom' }],
        flows: [
          { id: 'x', from: 'client', to: 'me', token: 'request', label: '順便做週報', start: 0.6, end: 1.5 },
          { id: 'y', from: 'me', to: 'spec', token: 'file', label: '放進「下期做」', start: 3.0, end: 3.8 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 6. 用白話回講給客戶確認 ───────── */
    {
      id: 'confirm',
      label: '白話回講',
      title: '白話回講：用客戶的話念一遍，誤會在動工前就被抓出來',
      text: (
        <>
          <strong>用客戶聽得懂的話講一遍，誤會會在動工前就被抓出來。</strong>不要把規格書丟給客戶自己看——用他的說法、不用技術名詞，念給他聽。這次回講就抓到一個大問題：退貨要算在「原本出貨的那個月」。做完才發現，數字全錯、要重來；現在只要改一行字。
        </>
      ),
      duration: 10.0,
      scene: (t) => {
        const fixed = t.at(7.4)
        return {
          cols: COLS,
          left: left('talk', <TalkWin chip="回講確認" port="talk" portAt={0.3} msgs={talk(t, CONFIRM)} />),
          right: right([
            {
              id: 'specp',
              node: <DocWin title="業績月報自動化 · 規格書" chip={fixed ? 'v0.2 · 改好再確認' : 'v0.1 草稿'} chipTone={fixed ? 'green' : 'yellow'} port="specp" portAt={0.2} parts={specParts(t, -99, { fixed })} />,
            },
          ]),
          nodes: {
            client: { busy: t.at(5.2) && !t.at(6.6), tone: t.at(5.2) && !fixed ? 'warn' : fixed ? 'safe' : 'idle', badge: t.at(5.2) && !fixed ? { text: '退貨要照出貨月份！', tone: 'yellow' } : null },
            me: { busy: t.at(0.3) && !t.at(5.0) },
            spec: { tone: fixed ? 'safe' : 'idle', busy: t.at(7.0) && !fixed, badge: fixed ? { text: '改一行，不用重做', tone: 'green' } : null },
          },
          links: [...BASE_LINKS, { from: 'me', to: 'spec' }, { from: 'client', to: 'talk', kind: 'zoom' }, { from: 'spec', to: 'specp', kind: 'zoom' }],
          flows: [
            { id: 'r', from: 'me', to: 'client', token: 'mail', label: '用白話念一遍', start: 0.6, end: 1.6 },
            { id: 'c', from: 'client', to: 'me', token: 'request', label: '退貨月份', start: 5.4, end: 6.3 },
            { id: 'f', from: 'me', to: 'spec', token: 'file', label: '改規格', start: 6.6, end: 7.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('dlv-interview', {
      nodes: { client: { tone: 'safe', at: [0.5, 0.24] }, spec: { tone: 'safe', at: [0.5, 0.8] } },
      links: [{ from: 'client', to: 'spec' }],
    }),
  ],
}

/** 第二幕：客戶一邊講，白板一邊多一步 */
function step5(t: Timeline): number {
  if (t.at(6.4)) return 5
  if (t.at(5.4)) return 4
  if (t.at(4.6)) return 3
  if (t.at(4.0)) return 2
  if (t.at(3.4)) return 1
  return 0
}
