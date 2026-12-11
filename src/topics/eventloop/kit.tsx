import type { CSSProperties, ReactNode } from 'react'
import { useCur } from '../../real/Browser'
import { CatArt } from '../rendering/shop'
import './eventloop.css'

/* ═══════════════════════════════════════════════════════════════
   Event Loop 課的畫面元件：
     ElShop   —— 左邊瀏覽器裡的示範頁面（喵喵商店的商品頁）
     Runtime  —— 右下「瀏覽器內部」：呼叫堆疊、微任務佇列、任務佇列
   ═══════════════════════════════════════════════════════════════ */

const BAG = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 8h14l-1.500 12h-11zM9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
)

export function ElShop({
  cart = 0,
  status,
  stock,
  frozen,
  pressed,
  live = true,
  exportBtn = true,
}: {
  /** 購物車裡有幾件（數字變了會跳一下） */
  cart?: number
  /** 「匯出訂單」旁邊的狀態文字 */
  status?: ReactNode
  /** 價格後面的庫存文字 */
  stock?: ReactNode
  /** 主執行緒被佔住：動畫停住 */
  frozen?: boolean
  pressed?: 'add' | 'export' | null
  /** 要不要顯示一直在動的橫幅、「匯出訂單」按鈕（別堂課借用這個頁面時可以關掉） */
  live?: boolean
  exportBtn?: boolean
}) {
  const c = useCur()
  return (
    <div className={`el-page${frozen ? ' frozen' : ''}`}>
      <header className="el-top">
        <span className="el-logo">
          {BAG}
          喵喵商店
        </span>
        <span className="el-cart" {...c('cart')}>
          購物車
          <b key={cart} className={cart > 0 ? 'bump' : ''}>
            {cart}
          </b>
        </span>
      </header>
      <div className="el-body">
        <div className="el-prod">
          <div className="el-img">
            <CatArt />
          </div>
          <div className="el-info">
            <h3>最舒服的貓窩</h3>
            <p>
              NT$ 1,280{stock && <> ・ {stock}</>}
            </p>
            <div className="el-btns">
              <span className={`el-btn${pressed === 'add' ? ' pressed' : ''}`} {...c('add')}>
                加入購物車
              </span>
              {exportBtn && (
                <span className={`el-btn alt${pressed === 'export' ? ' pressed' : ''}`} {...c('export')}>
                  匯出訂單
                </span>
              )}
              {status}
            </div>
          </div>
        </div>
        {live && (
          <div className="el-live" {...c('live')}>
            <i />
            限時特賣進行中
            <span />
            <em>{frozen ? '（停住了）' : '動畫播放中'}</em>
          </div>
        )}
      </div>
    </div>
  )
}

/** 「匯出訂單」旁邊的狀態；p 有給的話多一條小進度條（0~1） */
export function Status({ text, p }: { text: string; p?: number }) {
  return (
    <span className="el-status" key={text}>
      {text}
      {p !== undefined && <i style={{ '--p': `${Math.round(p * 100)}%` } as CSSProperties} />}
    </span>
  )
}

/* ───────── 瀏覽器內部 ───────── */

export interface Frame {
  id: string
  label: string
  /** 右邊的小字，例如「要算 3 秒」 */
  note?: string
  /** 這一格要跑很久：底下畫一條進度條，跑完要幾秒 */
  run?: number
}

export interface QItem {
  id: string
  label: ReactNode
}

export type Lane = 'stack' | 'micro' | 'tasks'

export function Runtime({ stack, micro = [], tasks = [], hot = null }: { stack: Frame[]; micro?: QItem[]; tasks?: QItem[]; hot?: Lane | null }) {
  return (
    <div className="el-rt">
      <div className={`el-strip stack${hot === 'stack' ? ' hot' : ''}`}>
        <div className="el-strip-label">
          <b>Call Stack</b>
          <span>呼叫堆疊</span>
        </div>
        <div className="el-frames">
          {stack.length === 0 && <span className="el-none">空的——可以接下一個工作</span>}
          {stack.map((f) => (
            <div className="el-frame" key={f.id}>
              {f.label}
              {f.note && <small>{f.note}</small>}
              {f.run && <i className="el-prog" style={{ animationDuration: `${f.run}s` }} />}
            </div>
          ))}
        </div>
      </div>
      <Queue kind="micro" name="微任務" en="Microtasks" items={micro} hot={hot === 'micro'} />
      <Queue kind="tasks" name="任務" en="Tasks" items={tasks} hot={hot === 'tasks'} />
    </div>
  )
}

function Queue({ kind, name, en, items, hot }: { kind: 'micro' | 'tasks'; name: string; en: string; items: QItem[]; hot: boolean }) {
  return (
    <div className={`el-strip q ${kind}${hot ? ' hot' : ''}`}>
      <div className="el-strip-label">
        <b>{name}</b>
        <span>{en}</span>
      </div>
      <div className="el-chips">
        {items.length === 0 && <span className="el-none">（沒有在排隊的）</span>}
        {items.map((it) => (
          <span className="el-chip" key={it.id}>
            {it.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** 「瀏覽器內部」視窗左側的三個連接埠（對應三條的中心） */
export const RT_PORTS: { name: Lane; style: CSSProperties }[] = [
  { name: 'stack', style: { bottom: 114 } },
  { name: 'micro', style: { bottom: 56 } },
  { name: 'tasks', style: { bottom: 21 } },
]
