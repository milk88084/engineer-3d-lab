import { SpotLab } from '../../../lab/SpotLab'
import type { SpotCase } from '../../../lab/SpotLab'
import { DataTable } from '../../../real/panels'
import type { SceneNode } from '../../../scene/Scene'
import '../ai.css'

/* ═══════════════════════════════════════════════════════════════
   實驗：抓出 AI 的錯
   五份 AI 的產出——一段報告、一段 JSON、一段程式、一份讀圖結果、三次分類結果。
   每一份先點出哪裡露出問題，再選對處理方式。
   ═══════════════════════════════════════════════════════════════ */

const CAST: SceneNode[] = [
  { id: 'llm', kind: 'bot', name: 'AI', at: [0.5, 0.2], info: '產生這份內容的 AI。它常常不會告訴你哪裡沒把握——要靠流程把錯抓出來。' },
  { id: 'output', kind: 'doc', name: 'AI 的產出', at: [0.3, 0.62], info: '左邊那份內容。在被檢查過之前，先當成「草稿」。' },
  { id: 'check', kind: 'shield', name: '檢查關卡', at: [0.74, 0.8], info: '驗證、對照、測試、人工確認——擋在 AI 和使用者之間。' },
]

const LINKS = [
  { from: 'llm', to: 'output' },
  { from: 'output', to: 'check' },
  { from: 'output', to: 'doc', kind: 'zoom' as const },
]

/** 每一題共用的 3D 狀態：找到問題 → 產出變紅；處理對了 → 送進檢查關卡、變綠 */
function stage(badge: string) {
  return ({ found, solved }: { found: boolean; solved: boolean }) => ({
    nodes: {
      llm: {},
      output: { tone: solved ? ('safe' as const) : found ? ('danger' as const) : ('idle' as const), badge: found && !solved ? { text: badge, tone: 'pink' as const } : null },
      check: { tone: solved ? ('safe' as const) : ('idle' as const), busy: solved, badge: solved ? { text: '擋下來了', tone: 'green' as const } : null },
    },
    links: LINKS,
    flows: solved ? [{ id: 'chk', from: 'output', to: 'check', token: 'safe' as const, label: '檢查過再交出去', start: 0.1, end: 0.8 }] : [],
  })
}

/* ───────── 題目 1 的原始資料 ───────── */
const SALES = (
  <div className="ai-ref">
    <p>這是交給 AI 的全部資料（季報表）：</p>
    <DataTable
      cols={['項目', 'Q2', 'Q3']}
      widths={['40%', '30%', '30%']}
      rows={[{ cells: ['營收（萬元）', '1,200', '1,320'] }, { cells: ['客戶數', '85', '91'] }, { cells: ['退貨率', '2.1%', '1.8%'] }]}
    />
  </div>
)

/* ───────── 題目 4 的原圖 ───────── */
const RECEIPT = (
  <div className="ai-ref">
    <p>這是拍下來的收據原圖：</p>
    <div className="ai-receipt">
      <b>喵喵藥局</b>
      <span>2026/11/03 14:22</span>
      <span>貓咪保健品 × 2</span>
      <span className="ai-receipt-sum">
        合計 <em>NT$ 1,860</em>
      </span>
      <span>統一編號 12345678</span>
    </div>
  </div>
)

const CASES: SpotCase[] = [
  /* ───────── 1. 報告：編造 ───────── */
  {
    id: 'report',
    tab: '一段報告',
    title: 'AI 寫的季報摘要',
    brief: <>把左下的季報表交給 AI，請它寫一段摘要。每一句看起來都很專業——但有一句的內容，資料裡根本沒有。</>,
    doc: {
      title: 'AI 的產出：第三季摘要',
      chip: 'AI 產生',
      chipTone: 'lav',
      kind: 'text',
      rows: [
        { id: 'rev', text: '第三季營收 1,320 萬元，比第二季的 1,200 萬元成長 10%。' },
        { id: 'cust', text: '客戶數從 85 家增加到 91 家，新客戶主要來自中小企業。' },
        { id: 'sat', text: '客戶滿意度提升到 92 分，創下歷年新高。' },
        { id: 'ret', text: '退貨率由 2.1% 降到 1.8%。' },
        { id: 'adv', text: '建議下一季持續拓展中小企業客群。' },
      ],
    },
    refer: { title: '交給 AI 的資料', chip: '原始資料', body: SALES, grow: 0.85 },
    answer: 'sat',
    found: <>資料裡<strong>沒有任何「滿意度」</strong>——這個數字是 AI 編出來的（幻覺）。它的語氣和其他句子一樣肯定，所以很難一眼看出來。</>,
    miss: {
      rev: '1,320 ÷ 1,200 = 1.1，成長 10%，和資料對得上。',
      cust: '85 → 91 對得上。「主要來自中小企業」資料沒寫——可疑，但還有一句更明顯：它給了一個資料裡沒有的數字。',
      ret: '2.1% → 1.8% 對得上。',
      adv: '這是建議，不是事實；可以保留，但要讓讀的人知道這是 AI 的建議。',
    },
    ask: '該怎麼處理？',
    options: [
      { id: 'a', ok: true, text: '限制 AI 只能引用給定的資料；把每個數字和原始資料對照，找不到出處的刪掉', why: '對。幻覺的徵兆是「找不到出處」。限制引用範圍、再逐一對照，就能把它擋下來。' },
      { id: 'b', ok: false, text: '請 AI「再檢查一次」，它說沒問題就保留', why: 'AI 檢查自己，常會再幫它找理由。要拿原始資料來對照，不是問它。' },
      { id: 'c', ok: false, text: '把 temperature 調到 0，它就不會編造', why: '調低隨機性只會讓答案比較一致，不會讓它不編造。' },
    ],
    takeaway: <>幻覺的徵兆：出現資料裡<strong>找不到出處</strong>的內容。處理：只准引用給定資料，並和原始資料逐一對照。</>,
    scene: stage('編造的數字'),
  },

  /* ───────── 2. JSON：格式錯 ───────── */
  {
    id: 'json',
    tab: '一段 JSON',
    title: '請 AI 把報帳單整理成 JSON',
    brief: <>程式要把 AI 的輸出直接存進資料庫。左下是約定好的格式——AI 的輸出看起來是 JSON，但有一個欄位不符合。</>,
    doc: {
      title: 'AI 的產出：expense.json',
      chip: 'AI 產生',
      chipTone: 'lav',
      lang: 'json',
      rows: [{ text: '{' }, { id: 'name', text: '  "name": "王小明",' }, { id: 'amount', text: '  "amount": "1,200元",' }, { id: 'date', text: '  "date": "2026-11-03",' }, { id: 'cat', text: '  "category": "交通"' }, { text: '}' }],
    },
    refer: {
      title: '約定好的格式（schema）',
      chip: '規格',
      grow: 0.95,
      body: (
        <div className="ai-ref">
          <DataTable
            cols={['欄位', '型別', '規則']}
            widths={['26%', '24%', '50%']}
            rows={[
              { cells: ['name', 'string', '必填'] },
              { cells: ['amount', 'number', '必填，單位：元'] },
              { cells: ['date', 'string', 'YYYY-MM-DD'] },
              { cells: ['category', 'string', '交通／餐費／住宿'] },
            ]}
          />
        </div>
      ),
    },
    answer: 'amount',
    found: (
      <>
        <code>amount</code> 應該是<strong>數字</strong> <code>1200</code>，AI 給的是字串 <code>"1,200元"</code>。直接存進去，之後加總、比較都會出錯。
      </>
    ),
    miss: { name: 'name 是字串，有填，符合規格。', date: '日期格式 YYYY-MM-DD，符合。', cat: '「交通」在允許的清單裡。' },
    ask: '該怎麼處理？',
    options: [
      { id: 'a', ok: true, text: '用 schema 驗證輸出，不合格就自動重試；重試還是失敗就標記起來給人處理', why: '對。格式錯是最容易用程式抓的錯：驗證 → 重試 → 還不行就交給人。' },
      { id: 'b', ok: false, text: '在程式裡用 parseInt 把它硬轉成數字', why: 'parseInt("1,200元") 會得到 1——錯得更隱密。不合格要擋下來，不是去猜。' },
      { id: 'c', ok: false, text: '在 prompt 裡加一句「請務必輸出正確格式」就好', why: '會改善，但不能保證。程式驗證這一關一定要有。' },
    ],
    takeaway: <>格式錯用<strong>程式</strong>抓：schema 驗證、不合格重試、有上限，最後留給人。</>,
    scene: stage('格式不符'),
  },

  /* ───────── 3. 程式：邊界錯 ───────── */
  {
    id: 'code',
    tab: '一段程式',
    title: 'AI 寫的折扣函式',
    brief: <>需求是「消費滿 1,000 元打九折」。AI 很快寫好了，看起來也很合理——但有一個條件寫錯了。</>,
    doc: {
      title: 'AI 的產出：discount.js',
      chip: 'AI 產生',
      chipTone: 'lav',
      lang: 'js',
      rows: [
        { id: 'c1', text: '// 消費滿 1,000 元打九折' },
        { id: 'fn', text: 'function discount(total) {' },
        { id: 'if', text: '  if (total > 1000) {' },
        { id: 'ret', text: '    return Math.round(total * 0.9)' },
        { text: '  }' },
        { id: 'ret2', text: '  return total' },
        { text: '}' },
      ],
    },
    refer: {
      title: '需求',
      chip: '規格',
      grow: 0.5,
      body: (
        <div className="ai-ref">
          <p>
            消費<strong>滿 1,000 元</strong>（含 1,000 元）打九折，金額四捨五入到整數。
          </p>
        </div>
      ),
    },
    answer: 'if',
    found: (
      <>
        「滿 1,000」包含 1,000 元，應該是 <code>total &gt;= 1000</code>。剛好買 1,000 元的客人不會打折——這種<strong>邊界</strong>錯誤，看程式很難看出來。
      </>
    ),
    miss: { c1: '註解和需求一致。', fn: '函式宣告沒問題。', ret: '打九折、四捨五入，符合需求。', ret2: '沒達到門檻就原價，沒問題。' },
    ask: '怎麼確保這種錯不會上線？',
    options: [
      { id: 'a', ok: true, text: '寫測試涵蓋邊界值（999、1000、1001），測試通過、code review 後才合併', why: '對。AI 寫的程式和人寫的一樣：要用測試證明，特別是邊界。' },
      { id: 'b', ok: false, text: '請 AI 自己再看一次有沒有 bug', why: '可以當輔助，但它常回答「看起來沒問題」。要用測試證明，不是用感覺。' },
      { id: 'c', ok: false, text: '先上線，有客人反應再修', why: '等客人發現，錯誤已經發生在帳上了。' },
    ],
    takeaway: <>AI 寫的程式也要<strong>過測試和 code review</strong>；邊界值一定要測。</>,
    scene: stage('邊界寫錯'),
  },

  /* ───────── 4. 讀圖：讀錯 ───────── */
  {
    id: 'ocr',
    tab: '讀圖結果',
    title: 'AI 讀收據的結果',
    brief: <>請 AI 讀一張收據照片、填進報帳系統。五個欄位都有值、格式也對——但有一個數字讀錯了。和左下的原圖對照看看。</>,
    doc: {
      title: 'AI 的產出：收據辨識結果',
      chip: 'AI 產生',
      chipTone: 'lav',
      kind: 'text',
      rows: [
        { id: 'shop', text: '店名：喵喵藥局' },
        { id: 'date', text: '日期：2026/11/03' },
        { id: 'item', text: '品項：貓咪保健品 × 2' },
        { id: 'sum', text: '金額：NT$ 1,360' },
        { id: 'tax', text: '統一編號：12345678' },
      ],
    },
    refer: { title: '收據原圖', chip: '原始資料', body: RECEIPT, grow: 1 },
    answer: 'sum',
    found: (
      <>
        原圖是 <strong>1,860</strong>，AI 讀成 <strong>1,360</strong>——8 被看成 3。數字看起來完全合理，所以這種錯最難發現。
      </>
    ),
    miss: { shop: '店名和原圖一致。', date: '日期一致。', item: '品項一致。', tax: '統一編號一致。' },
    ask: '該怎麼處理？',
    options: [
      { id: 'a', ok: true, text: '金額這類關鍵欄位要驗算或和原圖對照；對不上、或 AI 沒把握的，放進待確認清單由人確認', why: '對。關鍵欄位不能只靠 AI 讀一次；驗算加上人工確認，才擋得住。' },
      { id: 'b', ok: false, text: '換一個更強的模型，就不會讀錯了', why: '會減少，但不會是零。關鍵欄位還是要驗算或人工確認。' },
      { id: 'c', ok: false, text: '格式都對、欄位都有值，直接入帳', why: '格式對不代表內容對。這正是讀錯最危險的地方。' },
    ],
    takeaway: <>讀圖／OCR 的錯看起來都很合理。<strong>關鍵欄位要驗算</strong>，沒把握的交給人確認。</>,
    scene: stage('讀錯數字'),
  },

  /* ───────── 5. 三次分類：不穩定 ───────── */
  {
    id: 'vote',
    tab: '三次分類',
    title: '同一則客服訊息，請 AI 分類三次',
    brief: <>客人留言：「上週買的貓砂到貨時袋子破了，可以處理一下嗎？」請 AI 分成「退款／客訴／詢問」其中一類，同樣的問題問了三次。</>,
    doc: {
      title: 'AI 的產出：分類結果（同題三次）',
      chip: 'AI 產生',
      chipTone: 'lav',
      kind: 'text',
      rows: [
        { id: 'r1', text: '第 1 次 → 退款' },
        { id: 'r2', text: '第 2 次 → 客訴' },
        { id: 'r3', text: '第 3 次 → 退款' },
      ],
    },
    answer: 'r2',
    found: <>同一題，三次答案<strong>不一樣</strong>——這就是「不穩定」的徵兆。不是哪一次特別錯，而是 AI 對這題沒把握。</>,
    miss: { r1: '單看這一次看不出問題。三次放在一起看，哪裡露出了徵兆？', r3: '單看這一次看不出問題。三次放在一起看，哪裡露出了徵兆？' },
    ask: '最後要怎麼決定？',
    options: [
      { id: 'a', ok: true, text: '取多數（退款），但因為三次有分歧，標成低信心、交給人確認', why: '對。多次取多數讓結果穩定；分歧本身就是訊號，代表要降低可信度、留給人。' },
      { id: 'b', ok: false, text: '只問一次，用第一次的答案', why: '只問一次，就永遠看不到它其實沒把握。' },
      { id: 'c', ok: false, text: '一直重問，直到三次答案都一樣', why: '硬湊出一致不代表正確，反而把「沒把握」這個訊號藏起來了。' },
    ],
    takeaway: <>重要的判斷<strong>多跑幾次</strong>：一致 → 可信度較高（但一致不代表正確）；有分歧 → 降低可信度、交給人。</>,
    scene: stage('三次不一樣'),
  },
]

export function AiLab() {
  return <SpotLab labId="lab-ai-check" title="抓出 AI 的錯" cast={CAST} cases={CASES} doneLink={{ label: '看速查表：AI 應用', to: '/notes/notes-ai' }} />
}
