import { useEffect, useState } from 'react'
import { IconCheck, IconReplay, IconSpark } from '../components/icons'
import { Card, NotesFrame } from './Notes'
import './delivery.css'

/* ═════════════ 導入專案檢查清單 ═════════════
   六個階段，每一項都可以勾；勾選存在這台電腦上，下次打開還在。 */

type Tone = 'green' | 'yellow' | 'lav' | 'pink' | 'blue'

interface Item {
  id: string
  text: string
  /** 為什麼要問／怎麼問 */
  how: string
}

interface Stage {
  id: string
  no: string
  title: string
  tone: Tone
  /** 一句話：這個階段在做什麼 */
  gist: string
  items: Item[]
  /** 常見地雷 */
  trap: string
}

const STAGES: Stage[] = [
  {
    id: 'interview',
    no: '1',
    title: '需求訪談',
    tone: 'green',
    gist: '先搞清楚客戶現在怎麼做、卡在哪、做到什麼程度算成功。',
    items: [
      { id: 'flow', text: '現況流程', how: '現在誰、在哪一步、用什麼工具做這件事？畫成流程圖請客戶確認。' },
      { id: 'pain', text: '痛點', how: '哪一步最花時間、最常出錯？盡量用數字講：每週幾小時、每月錯幾次。' },
      { id: 'scope', text: '範圍', how: '這一期做什麼、不做什麼。「不做的」也寫下來，範圍才不會一直長。' },
      { id: 'goal', text: '成功標準', how: '做完之後用什麼判斷成功？例如處理時間從兩天變兩小時。' },
      { id: 'owner', text: '窗口', how: '誰決定需求、誰負責驗收、IT 問題找誰。這三個常常是不同人。' },
    ],
    trap: '只訪談主管，沒問真正每天操作的人——流程細節常常只有他們知道。',
  },
  {
    id: 'env',
    no: '2',
    title: '環境',
    tone: 'blue',
    gist: '系統要裝在客戶的環境裡，先確認環境允許你做什麼。',
    items: [
      { id: 'where', text: '部署在哪', how: '地端、雲端，還是混合？地端的話，主機由誰準備、規格多少。' },
      { id: 'net', text: '網路', how: '能不能連外網？要不要 VPN？防火牆要開哪些 port，誰去申請？' },
      { id: 'perm', text: '權限', how: '我們拿到什麼帳號？資料庫是唯讀還是可寫？權限給最小、夠用就好。' },
      { id: 'data', text: '資料能不能出去', how: '能不能送到外部服務（包含外部 AI 模型）？不行的話，要改地端或私有部署的方案。' },
      { id: 'test', text: '測試環境', how: '有沒有和正式環境分開的測試區？沒有的話，測試要特別小心不寫壞正式資料。' },
    ],
    trap: '到了現場才發現連不上外網、或資料不能出客戶的網路——方案要整個改。',
  },
  {
    id: 'uat',
    no: '3',
    title: 'UAT 使用者驗收測試',
    tone: 'yellow',
    gist: '讓客戶用自己的情境測，確認「這就是我們要的」。',
    items: [
      { id: 'case', text: '測試案例由客戶情境寫', how: '照客戶每天真的會遇到的情況寫，不是照功能清單一項一項點。' },
      { id: 'accept', text: '驗收標準先講好', how: '測之前就寫下「怎樣算通過」，雙方確認，避免驗收時才開始討論。' },
      { id: 'level', text: '問題分級', how: '先定義等級：擋住上線／要修但可以上線／建議。不然什麼都會變成「擋住上線」。' },
      { id: 'track', text: '問題可追蹤', how: '每個問題有編號、負責人、狀態，修好後由回報的人確認關閉。' },
    ],
    trap: '驗收標準沒先講好，UAT 變成新需求大會。',
  },
  {
    id: 'golive',
    no: '4',
    title: '上線',
    tone: 'pink',
    gist: '上線要能「出事時退得回來」。',
    items: [
      { id: 'backup', text: '備份', how: '上線前備份資料和設定，並且真的還原過一次——沒還原過的備份不算數。' },
      { id: 'rollback', text: '回滾方案', how: '出問題時怎麼退回舊版、誰決定退、要花多久，事先寫好。' },
      { id: 'smoke', text: '冒煙測試', how: '上線後馬上跑一輪最重要的流程：登入、主要功能、資料有沒有正確寫入。' },
      { id: 'notice', text: '時段與通知', how: '選影響最小的時段，事先通知使用者，上線後回報結果。' },
    ],
    trap: '有備份但沒試過還原，真的要用時才發現還原不了。',
  },
  {
    id: 'train',
    no: '5',
    title: '教育訓練',
    tone: 'lav',
    gist: '系統裝好不等於有人會用；要讓不同角色都會用。',
    items: [
      { id: 'split', text: '使用者與管理者分開教', how: '使用者學操作流程；管理者學設定、帳號權限、常見問題怎麼排除。' },
      { id: 'manual', text: '手冊從操作步驟寫起', how: '「第一步點哪裡」開始寫，附截圖；不要從功能介紹寫起。' },
      { id: 'own', text: '用客戶自己的資料示範', how: '用他們熟悉的案例，比用假資料好懂得多。' },
      { id: 'contact', text: '留下求助方式', how: '常見問題清單、聯絡窗口、回報問題的方式。' },
    ],
    trap: '一場課教全部人，使用者聽不懂設定、管理者覺得太淺。',
  },
  {
    id: 'feedback',
    no: '6',
    title: '回饋',
    tone: 'green',
    gist: '把現場學到的帶回公司，讓下一個客戶更順。',
    items: [
      { id: 'faq', text: '整理常見問題', how: '上線後一兩週內，客戶問了什麼、卡在哪，整理成清單。' },
      { id: 'sort', text: '分清楚是哪一種問題', how: '操作問題 → 補教育訓練；設定問題 → 現場處理；產品問題 → 回報研發。' },
      { id: 'report', text: '回報研發要能重現', how: '附上重現步驟、環境、版本、截圖或 log（記得遮掉客戶個資）。' },
      { id: 'review', text: '回頭看成功標準', how: '當初說好的數字達成了沒？沒達成的原因是什麼？' },
    ],
    trap: '問題只在現場解掉，沒回報研發——下一個客戶又遇到一次。',
  },
]

const STORE = 'notes-delivery-checks-v1'

function loadChecks(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function StageCard({ s, checks, toggle }: { s: Stage; checks: Set<string>; toggle: (id: string) => void }) {
  const done = s.items.filter((it) => checks.has(`${s.id}.${it.id}`)).length
  return (
    <Card no={s.no} tone={s.tone} title={s.title}>
      <div className="dl-head">
        <p>{s.gist}</p>
        <span className={`pill sm ${done === s.items.length ? 'green' : ''}`}>
          {done} / {s.items.length}
        </span>
      </div>
      <ul className="dl-list">
        {s.items.map((it) => {
          const key = `${s.id}.${it.id}`
          const on = checks.has(key)
          return (
            <li key={key}>
              <button type="button" className={`dl-item${on ? ' on' : ''}`} onClick={() => toggle(key)} aria-pressed={on}>
                <i>{on && <IconCheck size={10} />}</i>
                <span>
                  <b>{it.text}</b>
                  {it.how}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="dl-trap">
        <b>常見地雷</b>
        {s.trap}
      </p>
    </Card>
  )
}

export function DeliveryNotes() {
  const [checks, setChecks] = useState<Set<string>>(() => new Set(loadChecks()))

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify([...checks]))
    } catch {
      /* 存不了也沒關係 */
    }
  }, [checks])

  const toggle = (id: string) =>
    setChecks((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const total = STAGES.reduce((n, s) => n + s.items.length, 0)

  return (
    <NotesFrame
      crumb="06. 導入專案流程 / 速查表"
      title="導入專案檢查清單"
      subtitle="從需求訪談到上線後回饋，六個階段各要確認什麼。可以直接拿來勾。"
      points={['先講好成功標準與驗收標準，再開始做', '先確認環境：資料能不能出去、網路、權限', 'UAT 案例用客戶的真實情境寫', '上線前：備份（還原過）、回滾方案、冒煙測試', '使用者與管理者分開教', '常見問題整理好，回報給研發']}
      links={[
        { label: '回到課程總覽', to: '/', primary: true },
        { label: '系統整合速查', to: '/notes/notes-integration' },
      ]}
    >
      <div className="idea green notes-rule">
        <span className="idea-icon">
          <IconSpark size={14} />
        </span>
        <div>
          <span className="idea-label">一句話</span>
          導入不是「把系統裝好」，是讓客戶「真的用起來」：先講好標準，每一步都驗證過再往下走。
        </div>
      </div>

      <ol className="dl-flow" aria-label="六個階段">
        {STAGES.map((s) => (
          <li key={s.id} className={s.tone}>
            <i>{s.no}</i>
            {s.title.replace(' 使用者驗收測試', '')}
          </li>
        ))}
      </ol>

      <div className="notes-grid">
        {STAGES.map((s) => (
          <StageCard key={s.id} s={s} checks={checks} toggle={toggle} />
        ))}

        <Card title="被問到導入經驗時" wide>
          <p>
            <strong>有做過哪一段，就講那一段的真實例子；沒做過的，先照實說，再用這張清單講你會怎麼做。</strong>
            例如：「完整的企業導入我還沒有從頭帶過。如果由我負責，我會先訪談現況流程和痛點、和客戶講好成功標準；確認環境——特別是資料能不能出客戶的網路；UAT 用他們的真實情境寫案例、驗收標準先寫好；上線前備份並準備回滾方案；最後把現場的常見問題整理回給研發。」
          </p>
        </Card>
      </div>

      <div className="dl-foot">
        <span>
          已勾 {checks.size} / {total} 項（只存在這台電腦）
        </span>
        <button type="button" className="key sm" onClick={() => setChecks(new Set())} disabled={!checks.size}>
          <IconReplay size={13} /> 清除勾選
        </button>
      </div>
    </NotesFrame>
  )
}
