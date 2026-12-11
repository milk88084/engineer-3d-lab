import type { ReactNode } from 'react'
import { useCur } from './Browser'
import type { Who } from './Browser'
import './sites.css'

/* ═══════════════════════════════════════════════════════════════
   示範用的假網站（畫在瀏覽器視窗裡）：
     喵喵論壇  forum.example   —— 被攻擊的網站
     喵郵      mail.example    —— 小美的信箱
   ═══════════════════════════════════════════════════════════════ */

/** 輸入框：顯示目前的值；focus 時有游標 */
export function Field({ value, placeholder, focus, cur, className = 'f-input' }: { value: string; placeholder?: string; focus?: boolean; cur?: string; className?: string }) {
  const c = useCur()
  return (
    <span className={`${className}${focus ? ' focus' : ''}`} {...(cur ? c(cur) : {})}>
      {value ? <span>{value}</span> : !focus && <span className="ph">{placeholder}</span>}
      {focus && <i className="f-caret" />}
    </span>
  )
}

const PAW = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5.500" cy="10.500" r="2.500" />
    <circle cx="10" cy="5.500" r="2.500" />
    <circle cx="15.500" cy="6" r="2.500" />
    <circle cx="19" cy="11.500" r="2.300" />
    <path d="M12 11.500c-3.800 0-6.800 3.300-6 6.600.500 2.200 3 2.600 6 1.400 2.700 1.200 5.300.800 6-1.400.900-3.300-2.200-6.600-6-6.600z" />
  </svg>
)

export interface ForumUser {
  name: string
  who?: Who
  /** 用偷來的 cookie 登入 */
  stolen?: boolean
}

/** 喵喵論壇的外框：站名、搜尋列、登入狀態 */
export function Forum({
  user,
  search = '',
  searchFocus,
  searchPressed,
  scroll = 0,
  children,
}: {
  user?: ForumUser | null
  /** 搜尋框裡的字 */
  search?: string
  searchFocus?: boolean
  searchPressed?: boolean
  /** 頁面往上捲了多少（px） */
  scroll?: number
  children: ReactNode
}) {
  const c = useCur()
  return (
    <div className="site forum">
      <header className="f-top">
        <span className="f-logo">
          {PAW}
          喵喵論壇
        </span>
        <span className="f-search">
          <Field value={search} placeholder="搜尋文章…" focus={searchFocus} cur="search" />
          <span className={`f-btn${searchPressed ? ' pressed' : ''}`} {...c('search-btn')}>
            搜尋
          </span>
        </span>
        {user ? (
          <span className={`f-user${user.stolen ? ' stolen' : ''}`} {...c('user')} key={user.name + (user.stolen ? '!' : '')}>
            <i className={`avatar lg ${user.who === 'victim' || !user.who ? '' : user.who}`} />
            {user.name}
            {user.stolen && <em>盜用中</em>}
          </span>
        ) : (
          <span className="f-login" {...c('user')}>
            登入
          </span>
        )}
      </header>
      <div className="f-body">
        <div className="f-scroll" style={{ transform: `translateY(${-scroll}px)` }}>
          {children}
        </div>
      </div>
    </div>
  )
}

export const POSTS = [
  { title: '貓咪不吃飼料怎麼辦？', meta: '阿橘 · 2 小時前 · 2 則留言' },
  { title: '貓罐頭開箱：這牌我家主子超愛', meta: '咪醬 · 昨天 · 12 則留言' },
  { title: '請問貓罐頭一天吃幾罐才夠？', meta: '小虎 · 3 天前 · 8 則留言' },
]

/** 首頁：文章列表 */
export function ForumHome() {
  const c = useCur()
  return (
    <>
      <h2 className="f-h">熱門文章</h2>
      <ul className="f-list">
        {POSTS.map((p, i) => (
          <li key={p.title} className="f-item">
            <b {...(i === 0 ? c('post') : {})}>{p.title}</b>
            <span>{p.meta}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** 搜尋結果頁。q 就是「被放回頁面」的那段內容 */
export function ForumSearch({ q, results = 0 }: { q: ReactNode; results?: number }) {
  return (
    <>
      <h2 className="f-h">
        「{q}」的搜尋結果
      </h2>
      {results > 0 ? (
        <>
          <p className="f-sub">找到 {results} 篇文章</p>
          <ul className="f-list">
            {POSTS.slice(1, 1 + results).map((p) => (
              <li key={p.title} className="f-item">
                <b>{p.title}</b>
                <span>{p.meta}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="f-sub">找不到相關的文章，換個關鍵字試試看。</p>
      )}
    </>
  )
}

export interface Comment {
  author: string
  who?: Who | 'cat'
  body: ReactNode
  /** 剛出現（播放進場動畫） */
  fresh?: boolean
  tone?: 'danger' | 'safe'
}

export const BASE_COMMENTS: Comment[] = [
  { author: '咪醬', who: 'cat', body: '可以先換個口味試試看～' },
  { author: '小虎', who: 'other', body: '我家也是，後來混著罐頭餵就好了' },
]

/** 文章頁：內文 + 留言 + 留言表單 */
export function ForumPost({
  comments,
  draft = '',
  draftFocus,
  pressed,
  form = true,
}: {
  comments: Comment[]
  /** 留言框裡正在輸入的內容 */
  draft?: string
  draftFocus?: boolean
  pressed?: boolean
  form?: boolean
}) {
  const c = useCur()
  return (
    <>
      <h2 className="f-h">貓咪不吃飼料怎麼辦？</h2>
      <p className="f-sub">阿橘 · 2 小時前</p>
      <p className="f-text">我家的貓最近都不吃飼料，只肯吃罐頭，大家有遇過嗎？</p>
      <div className="f-cm-head">留言（{comments.length}）</div>
      <ul className="f-cms" {...c('comments')}>
        {comments.map((m, i) => (
          <li key={`${i}-${m.author}`} className={`f-cm${m.fresh ? ' fresh' : ''}${m.tone ? ` ${m.tone}` : ''}`}>
            <i className={`avatar lg ${m.who === 'victim' || !m.who ? '' : m.who}`} />
            <div>
              <b>{m.author}</b>
              <p>{m.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {form && (
        <div className="f-form">
          <Field value={draft} placeholder="留言…" focus={draftFocus} cur="comment" className="f-ta" />
          <span className={`f-btn${pressed ? ' pressed' : ''}`} {...c('comment-btn')}>
            送出
          </span>
        </div>
      )}
    </>
  )
}

/** 歡迎頁（DOM 型 XSS）：歡迎詞是前端 JavaScript 寫進去的 */
export function ForumHello({ greeting, ready = true }: { greeting: ReactNode; ready?: boolean }) {
  const c = useCur()
  return (
    <>
      <div className="f-hello">
        <span className="f-hello-tag">邀請連結</span>
        <h2 className="f-h" {...c('hello')}>
          {ready ? greeting : <span className="f-skel" />}
        </h2>
        <p className="f-sub">朋友邀請你一起加入喵喵論壇的討論。</p>
      </div>
      <ul className="f-list">
        {POSTS.slice(0, 2).map((p) => (
          <li key={p.title} className="f-item">
            <b>{p.title}</b>
            <span>{p.meta}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** 私訊頁：只有登入的本人看得到 */
export function ForumInbox({ owner }: { owner: string }) {
  const c = useCur()
  return (
    <>
      <h2 className="f-h" {...c('inbox')}>
        {owner}的私訊
      </h2>
      <p className="f-sub">只有你自己看得到這一頁</p>
      <ul className="f-list">
        <li className="f-item">
          <b>阿橘</b>
          <span>週末的貓聚你會來嗎？地址我私訊你 →「中山區……」</span>
        </li>
        <li className="f-item">
          <b>喵喵論壇客服</b>
          <span>您的訂單 #20418 已出貨，收件電話 09xx-xxx-218</span>
        </li>
      </ul>
    </>
  )
}

/** 未登入時的首頁提示 */
export function ForumGuest() {
  return (
    <>
      <h2 className="f-h">私訊</h2>
      <p className="f-sub">請先登入才能查看私訊。</p>
      <div className="f-lock">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        尚未登入
      </div>
    </>
  )
}

/* ═════════════ 喵郵 ═════════════ */

export function Mail({
  fresh,
  open,
  hover,
  pressed,
  subject = '【喵喵論壇】有人回覆了你的文章',
  from = '喵喵論壇 <notice@forum.example>',
  button = '查看回覆',
  sender = '喵喵論壇',
  body,
  fromNote,
}: {
  /** 新信是否已經進來 */
  fresh: boolean
  /** 是否已經點開那封信 */
  open: boolean
  /** 滑鼠停在按鈕上 */
  hover?: boolean
  pressed?: boolean
  subject?: string
  from?: string
  button?: string
  /** 收件匣列表上顯示的寄件人 */
  sender?: string
  /** 信件內文（不給就是論壇的通知信） */
  body?: ReactNode
  /** 寄件者那一行後面的小標註 */
  fromNote?: ReactNode
}) {
  const c = useCur()
  return (
    <div className="site mail">
      <header className="m-top">
        <span className="m-logo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2.500" />
            <path d="M3.500 7l8.500 6.500L20.500 7" />
          </svg>
          喵郵
        </span>
        <span className="m-user">
          <i className="avatar lg" />
          xiaomei@mail.example
        </span>
      </header>
      <div className="m-cols">
        <ul className="m-list">
          {fresh && (
            <li className={`m-row unread${open ? ' active' : ''}`} {...c('mail')} key="new">
              <b>{sender}</b>
              <span>{subject}</span>
              <i>剛剛</i>
            </li>
          )}
          <li className="m-row">
            <b>阿橘</b>
            <span>週末貓聚的地點</span>
            <i>10:24</i>
          </li>
          <li className="m-row">
            <b>喵喵論壇</b>
            <span>歡迎加入喵喵論壇！</span>
            <i>週一</i>
          </li>
          <li className="m-row">
            <b>寵物用品店</b>
            <span>您的訂單已出貨</span>
            <i>上週</i>
          </li>
        </ul>
        <div className="m-read">
          {open ? (
            <div className="m-msg" key="msg">
              <h3>{subject}</h3>
              <p className="m-from">
                寄件者：{from}
                {fromNote}
              </p>
              {body ?? (
                <>
                  <p>小美您好，</p>
                  <p>您在「貓咪不吃飼料怎麼辦？」的留言有了新的回覆，點下面的按鈕就能看到。</p>
                </>
              )}
              <span className={`m-btn${hover ? ' hover' : ''}${pressed ? ' pressed' : ''}`} {...c('link')}>
                {button}
              </span>
            </div>
          ) : (
            <div className="m-empty">選一封信來閱讀</div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ═════════════ 貓奴日報（evil.example）：攻擊者架的網頁，看起來只是貓咪影片 ═════════════ */

export function CatPage({ playing, children }: { /** 影片開始播了 */ playing?: boolean; /** 影片說明下方額外的內容 */ children?: ReactNode }) {
  const c = useCur()
  return (
    <div className="site ct">
      <header className="ct-top">
        <span className="ct-logo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M4 3l4.500 5h7L20 3l1 9c0 5-4 9-9 9s-9-4-9-9z" />
          </svg>
          貓奴日報
        </span>
        <span className="ct-tag">每日療癒影片</span>
      </header>
      <div className="ct-body">
        <div className={`ct-video${playing ? ' playing' : ''}`} {...c('video')}>
          <svg viewBox="0 0 160 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect width="160" height="100" fill="#f7e3c8" />
            <ellipse cx="80" cy="96" rx="70" ry="14" fill="#eccf9f" />
            <path d="M52 44 L57 22 L70 36 Z M90 36 L103 22 L108 44 Z" fill="#fbf8f2" stroke="#2b2722" strokeWidth="2.200" strokeLinejoin="round" />
            <ellipse cx="80" cy="56" rx="31" ry="25" fill="#fbf8f2" stroke="#2b2722" strokeWidth="2.200" />
            <circle cx="69" cy="52" r="3" fill="#2b2722" />
            <circle cx="91" cy="52" r="3" fill="#2b2722" />
            <path d="M76 61 q4 4 8 0" stroke="#2b2722" strokeWidth="2" fill="none" strokeLinecap="round" />
            <ellipse cx="116" cy="80" rx="9" ry="7" fill="#fbf8f2" stroke="#2b2722" strokeWidth="2.200" />
          </svg>
          <i>{playing ? '❚❚' : '▶'}</i>
        </div>
        <div className="ct-info">
          <h2>會握手的貓</h2>
          <p>12 萬次觀看・3 小時前</p>
          {children}
        </div>
      </div>
    </div>
  )
}

/* ═════════════ 喵喵銀行（bank.example）：CSRF 課的受害網站 ═════════════ */

export interface BankTx {
  what: string
  amount: string
  when: string
  tone?: 'danger'
  fresh?: boolean
}

export function Bank({
  balance,
  txs,
  to = '',
  amount = '',
  focus,
  pressed,
  toast,
}: {
  /** 活存餘額（顯示用的字串，例如 50,000） */
  balance: string
  txs: BankTx[]
  /** 轉帳表單裡目前填的收款人、金額 */
  to?: string
  amount?: string
  focus?: 'to' | 'amount' | null
  pressed?: boolean
  /** 表單下方的結果訊息 */
  toast?: { text: string; tone?: 'danger' } | null
}) {
  const c = useCur()
  return (
    <div className="site bank">
      <header className="bk-top">
        <span className="bk-logo">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 10l9-6 9 6M6 11v7M12 11v7M18 11v7M3 21h18" />
          </svg>
          喵喵銀行
        </span>
        <span className="bk-user">
          <i className="avatar lg" />
          小美
        </span>
      </header>
      <div className="bk-body">
        <div className="bk-bal" {...c('balance')}>
          <span>活存餘額</span>
          <b key={balance}>NT$ {balance}</b>
        </div>
        <div className="bk-cols">
          <div className="bk-form">
            <h3>轉帳</h3>
            <div className="bk-fields">
              <label>
                <span>收款人</span>
                <Field value={to} placeholder="暱稱或帳號" focus={focus === 'to'} cur="to" />
              </label>
              <label>
                <span>金額</span>
                <Field value={amount} placeholder="0" focus={focus === 'amount'} cur="amount" />
              </label>
              <span className={`f-btn bk-btn${pressed ? ' pressed' : ''}`} {...c('send')}>
                轉帳
              </span>
            </div>
            {toast && (
              <p className={`bk-toast${toast.tone ? ` ${toast.tone}` : ''}`} key={toast.text}>
                {toast.text}
              </p>
            )}
          </div>
          <div className="bk-txs">
            <h3>最近的交易</h3>
            <ul>
              {txs.map((x) => (
                <li key={x.what + x.amount} className={`${x.tone ?? ''}${x.fresh ? ' fresh' : ''}`}>
                  <span>{x.what}</span>
                  <b>{x.amount}</b>
                  <i>{x.when}</i>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ═════════════ 論壇的登入頁（SQL Injection 課用） ═════════════ */

export function ForumLogin({
  account = '',
  password = '',
  focus,
  pressed,
  toast,
  user,
}: {
  account?: string
  password?: string
  focus?: 'account' | 'password' | null
  pressed?: boolean
  /** 送出之後的結果訊息 */
  toast?: { text: ReactNode; tone?: 'danger' | 'safe' } | null
  /** 登入成功後，右上角顯示的身分 */
  user?: { name: string; admin?: boolean } | null
}) {
  const c = useCur()
  return (
    <div className="site forum">
      <header className="f-top">
        <span className="f-logo">
          {PAW}
          喵喵論壇
        </span>
        {user ? (
          <span className={`f-user${user.admin ? ' stolen' : ''}`} key={user.name}>
            <i className="avatar lg" />
            {user.name}
            {user.admin && <em>管理員</em>}
          </span>
        ) : (
          <span className="f-login">登入</span>
        )}
      </header>
      <div className="f-body">
        <div className="f-scroll">
          <div className="sq-login">
            <h2>會員登入</h2>
            <label className="sq-field">
              <span>帳號</span>
              <Field value={account} placeholder="你的帳號" focus={focus === 'account'} cur="account" />
            </label>
            <label className="sq-field">
              <span>密碼</span>
              <Field value={password} placeholder="密碼" focus={focus === 'password'} cur="password" />
            </label>
            <span className={`f-btn sq-btn${pressed ? ' pressed' : ''}`} {...c('login')}>
              登入
            </span>
            {toast && (
              <p className={`sq-toast${toast.tone ? ` ${toast.tone}` : ''}`} key={String(toast.text)}>
                {toast.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
