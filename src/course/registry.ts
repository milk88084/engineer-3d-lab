/**
 * 課程清單：側邊欄、學習地圖、進度統計都從這裡讀。
 *
 * 三種模式（對應頂部分頁）：
 *   learn  學習     —— 3D 劇情課，一步一步看流程
 *   lab    實驗室   —— 親手操作
 *   notes  速查表   —— 重點整理
 *
 * 新增內容：在對應模式的章節裡加一筆（path 留空代表「規劃中」），
 * 再到 src/App.tsx 註冊畫面即可。
 */

export type Mode = 'learn' | 'lab' | 'notes'

export interface CourseItem {
  id: string
  title: string
  /** 沒有 path = 規劃中（顯示鎖頭） */
  path?: string
  /** 學習地圖上顯示的一句話 */
  blurb?: string
}

export interface Chapter {
  id: string
  no: string
  title: string
  /** 資料夾圖示的顏色 */
  color: string
  items: CourseItem[]
}

export const MODE_LABEL: Record<Mode, string> = {
  learn: '學習',
  lab: '實驗室',
  notes: '速查表',
}

const SECURITY = { id: 'security', no: '01', title: '資安攻防', color: '#ef9d8f' }
const BROWSER = { id: 'browser', no: '02', title: '瀏覽器運作原理', color: '#b9a3ea' }
const DEPLOY = { id: 'deploy', no: '03', title: '部署與資安', color: '#8fc7b8' }
const INTEGRATION = { id: 'integration', no: '04', title: '系統整合', color: '#f2c879' }
const AI = { id: 'ai', no: '05', title: 'AI 應用與出錯處理', color: '#9cc3f0' }
const DELIVERY = { id: 'delivery', no: '06', title: '導入專案流程', color: '#d8b4a0' }

export const COURSE: Record<Mode, Chapter[]> = {
  learn: [
    {
      ...SECURITY,
      items: [
        { id: 'xss-stored', title: '儲存型 XSS', path: '/learn/xss-stored', blurb: '一則留言，如何偷走別人的登入身分' },
        { id: 'xss-reflected', title: '反射型 XSS', path: '/learn/xss-reflected', blurb: '藏在連結裡的攻擊' },
        { id: 'xss-dom', title: 'DOM 型 XSS', path: '/learn/xss-dom', blurb: '伺服器完全沒看到的攻擊' },
        { id: 'xss-defense', title: '四層防禦', path: '/learn/xss-defense', blurb: '同一招，為什麼這次失敗了' },
        { id: 'csrf', title: 'CSRF 跨站請求偽造', path: '/learn/csrf', blurb: '沒偷到 cookie，卻能用你的身分送出請求' },
        { id: 'sqli', title: 'SQL Injection', path: '/learn/sqli', blurb: '一句登入查詢，怎麼被改寫成「以管理員登入」' },
        { id: 'cors', title: '同源政策與 CORS', path: '/learn/cors', blurb: '為什麼明明有回應，網頁卻讀不到' },
      ],
    },
    {
      ...BROWSER,
      items: [
        { id: 'render-pipeline', title: '渲染流程', path: '/learn/render-pipeline', blurb: '從 HTML 到螢幕上的像素' },
        { id: 'event-loop', title: 'Event Loop', path: '/learn/event-loop', blurb: '為什麼網頁會卡住？JavaScript 怎麼排隊做事' },
        { id: 'url-to-page', title: '從網址到畫面', path: '/learn/url-to-page', blurb: '按下 Enter 之後，網路上發生了哪些事' },
        { id: 'http-cache', title: 'HTTP 快取', path: '/learn/http-cache', blurb: '同一個檔案，第二次為什麼快那麼多' },
      ],
    },
    {
      ...DEPLOY,
      items: [
        { id: 'deploy-secrets', title: '密鑰放哪裡', path: '/learn/deploy-secrets', blurb: '一行寫死的密碼，怎麼跟著 git 流出去' },
        { id: 'deploy-network', title: '最小權限與網路隔離', path: '/learn/deploy-network', blurb: '資料庫為什麼不該有公開 IP' },
        { id: 'deploy-input', title: '進來的東西都要檢查', path: '/learn/deploy-input', blurb: '上傳一個檔案，伺服器要擋哪幾關' },
        { id: 'deploy-https-log', title: '傳輸加密與 log', path: '/learn/deploy-https-log', blurb: '資料在路上和在 log 裡都可能外洩' },
        { id: 'deploy-supplychain', title: '套件漏洞與更新', path: '/learn/deploy-supplychain', blurb: '自己沒寫錯，也會因為套件被打' },
      ],
    },
    {
      ...INTEGRATION,
      items: [
        { id: 'int-rest', title: '串一支別人的 API', path: '/learn/int-rest', blurb: '文件、認證、錯誤碼，三件事先看懂' },
        { id: 'int-etl', title: '資料轉換與匯入', path: '/learn/int-etl', blurb: '客戶給的 Excel，為什麼不能直接倒進資料庫' },
        { id: 'int-schedule', title: '排程、重試與補跑', path: '/learn/int-schedule', blurb: '每天 6 點的工作，失敗了怎麼辦' },
        { id: 'int-sso', title: 'SSO 單一登入', path: '/learn/int-sso', blurb: '為什麼登入一次，就能進公司所有系統' },
        { id: 'int-enterprise', title: 'ERP／MES 怎麼串', path: '/learn/int-enterprise', blurb: '老系統沒有 API，還有哪些路' },
      ],
    },
    {
      ...AI,
      items: [
        { id: 'ai-prompt-skill', title: 'Prompt、Skill、Tool 差在哪', path: '/learn/ai-prompt-skill', blurb: '口頭交代、SOP 手冊、還是一把工具' },
        { id: 'ai-agent-loop', title: 'Agent 怎麼做事', path: '/learn/ai-agent-loop', blurb: '想、做、看結果、再想' },
        { id: 'ai-rag', title: 'RAG：讓 AI 讀你的文件', path: '/learn/ai-rag', blurb: '不是重新訓練，是先找再答' },
        { id: 'ai-errors', title: 'AI 會怎麼出錯', path: '/learn/ai-errors', blurb: '五種常見錯誤，各長什麼樣子' },
        { id: 'ai-guardrails', title: '怎麼發現、怎麼處理', path: '/learn/ai-guardrails', blurb: '不靠相信 AI，靠流程把錯擋下來' },
        { id: 'ai-security', title: 'AI 系統的資安', path: '/learn/ai-security', blurb: '客戶資料會不會被送出去' },
      ],
    },
  ],
  lab: [
    {
      ...SECURITY,
      items: [{ id: 'lab-xss', title: 'XSS 攻擊沙盒', path: '/lab/lab-xss', blurb: '換你當攻擊者，再把它擋下來' }],
    },
    {
      ...BROWSER,
      items: [{ id: 'lab-render', title: '渲染成本實驗', path: '/lab/lab-render', blurb: '改哪個 CSS 屬性最便宜？' }],
    },
    {
      ...DEPLOY,
      items: [{ id: 'lab-deploy-check', title: '部署前資安檢查', path: '/lab/lab-deploy-check', blurb: '一份有問題的部署設定：找出哪裡錯、選對修法' }],
    },
    {
      ...INTEGRATION,
      items: [{ id: 'lab-integration', title: '匯入客戶的 CSV', path: '/lab/lab-integration', blurb: '設定欄位對應與去重規則，看成功、失敗、重複各幾筆' }],
    },
    {
      ...AI,
      items: [{ id: 'lab-ai-check', title: '抓出 AI 的錯', path: '/lab/lab-ai-check', blurb: '五份 AI 產出：哪裡錯了、該怎麼處理' }],
    },
  ],
  notes: [
    {
      ...SECURITY,
      items: [{ id: 'notes-xss', title: 'XSS 防禦速查', path: '/notes/notes-xss' }],
    },
    {
      ...BROWSER,
      items: [{ id: 'notes-render', title: '渲染效能速查', path: '/notes/notes-render' }],
    },
    {
      ...DEPLOY,
      items: [{ id: 'notes-deploy', title: '部署資安速查', path: '/notes/notes-deploy' }],
    },
    {
      ...INTEGRATION,
      items: [{ id: 'notes-integration', title: '系統整合速查', path: '/notes/notes-integration' }],
    },
    {
      ...AI,
      items: [{ id: 'notes-ai', title: 'AI 應用速查', path: '/notes/notes-ai' }],
    },
    {
      ...DELIVERY,
      items: [{ id: 'notes-delivery', title: '導入專案檢查清單', path: '/notes/notes-delivery' }],
    },
  ],
}

/** 某個模式下，所有已上線的項目（依順序） */
export function readyItems(mode: Mode): CourseItem[] {
  return COURSE[mode].flatMap((c) => c.items).filter((i) => i.path)
}

/** 要算進「進度」的項目：所有課程 + 所有實驗 */
export const TRACKED: CourseItem[] = [...readyItems('learn'), ...readyItems('lab')]

export function findItem(id: string): { mode: Mode; chapter: Chapter; item: CourseItem; index: number; total: number } | null {
  for (const mode of Object.keys(COURSE) as Mode[]) {
    for (const chapter of COURSE[mode]) {
      const ready = chapter.items.filter((i) => i.path)
      const index = ready.findIndex((i) => i.id === id)
      if (index !== -1) return { mode, chapter, item: ready[index], index, total: ready.length }
    }
  }
  return null
}

/** 學習地圖的路線：課程與實驗穿插。
 *  03～05 章依面試的優先順序排：AI（P0）→ 部署與資安（P0）→ 系統整合（P1）→ 其餘的 AI 課。 */
export const JOURNEY: string[] = [
  'xss-stored',
  'xss-reflected',
  'xss-dom',
  'xss-defense',
  'lab-xss',
  'csrf',
  'sqli',
  'cors',
  'render-pipeline',
  'lab-render',
  'event-loop',
  'url-to-page',
  'http-cache',
  // P0：面試前一定要看完
  'ai-prompt-skill',
  'ai-errors',
  'ai-guardrails',
  'lab-ai-check',
  'deploy-secrets',
  'deploy-network',
  'deploy-input',
  'lab-deploy-check',
  // 之後依時間
  'deploy-https-log',
  'deploy-supplychain',
  'int-rest',
  'int-sso',
  'int-schedule',
  'int-etl',
  'int-enterprise',
  'lab-integration',
  'ai-rag',
  'ai-agent-loop',
  'ai-security',
]

/** 下一站：照學習地圖的路線（最後一站回地圖） */
export function nextStop(id: string): { label: string; to: string } {
  const i = JOURNEY.indexOf(id)
  const nextId = i === -1 ? undefined : JOURNEY[i + 1]
  const f = nextId ? findItem(nextId) : null
  if (!f || !f.item.path) return { label: '回到學習地圖', to: '/' }
  const here = findItem(id)
  const prefix = f.mode === 'lab' ? '換你動手' : here && here.chapter.id !== f.chapter.id ? '下一章' : '下一課'
  return { label: `${prefix}：${f.item.title}`, to: f.item.path }
}
