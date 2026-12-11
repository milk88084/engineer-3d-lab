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

/** 學習地圖的路線：課程與實驗穿插 */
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
]
