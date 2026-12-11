import type { ReactNode } from 'react'
import { useCur } from '../../real/Browser'
import { AppPage } from '../../real/ops'
import { LoginPage } from './kit'

/* 課程裡出現的「網頁內容」：放在只匯出元件的檔案裡（fast refresh 的規則）。 */

/* ───────── int-rest：API 文件頁 ───────── */

export type DocSec = 'auth' | 'resp' | 'err' | 'limit'

export function ApiDocs({ hot, done }: { hot: DocSec | null; done: DocSec[] }) {
  const c = useCur()
  const cls = (id: DocSec) => `apidoc-sec${hot === id ? ' hot' : done.includes(id) ? ' done' : ''}`
  return (
    <div className="apidoc">
      <nav className="apidoc-side">
        <b>出貨系統 API</b>
        <span>開始使用</span>
        <span>認證</span>
        <span className="on">GET /orders</span>
        <span>錯誤碼</span>
        <span>使用限制</span>
      </nav>
      <div className="apidoc-main">
        <div className="apidoc-ep">
          <i>GET</i>/v1/orders?since=2026-12-01
        </div>
        <section className={cls('auth')} {...c('doc-auth')}>
          <h6>認證</h6>
          <p>
            每個請求帶 <code>Authorization: Bearer &lt;token&gt;</code>。token 用 client_id、client_secret 向 <code>/oauth/token</code> 換，<b>1 小時過期</b>。
          </p>
        </section>
        <section className={cls('resp')} {...c('doc-resp')}>
          <h6>回應</h6>
          <p>
            <code>200</code> 回傳 JSON：<code>data</code> 訂單陣列、<code>next_cursor</code> 下一頁（沒有就是 null）。一頁最多 100 筆。
          </p>
        </section>
        <section className={cls('err')} {...c('doc-err')}>
          <h6>錯誤碼</h6>
          <p>
            <code>400</code> 參數錯 · <code>401</code> 沒認證／過期 · <code>404</code> 找不到 · <code>429</code> 太頻繁 · <code>5xx</code> 伺服器出錯
          </p>
        </section>
        <section className={cls('limit')} {...c('doc-limit')}>
          <h6>使用限制</h6>
          <p>
            每分鐘最多 60 次。超過回 <code>429</code>，依 <code>Retry-After</code> 等待後再試。
          </p>
        </section>
      </div>
    </div>
  )
}

/* ───────── int-sso：系統首頁、身分提供者登入頁 ───────── */

export function AppHome({ brand, color, user, children }: { brand: string; color: string; user: string; children?: ReactNode }) {
  return (
    <AppPage brand={brand} color={color} crumb="首頁" side={['首頁', '我的申請', '待簽核', '設定'].map((x, i) => <span key={x} className={i === 0 ? 'on' : ''}>{x}</span>)}>
      <h4>歡迎回來，{user}</h4>
      {children}
    </AppPage>
  )
}

/** 身分提供者的登入頁 */
export function IdpLogin(p: { app: string; account?: string; password?: string; mfa?: string; focus?: 'account' | 'password' | 'mfa' | null; pressed?: boolean; error?: ReactNode }) {
  return (
    <LoginPage
      brand={<>🔒 公司帳號登入</>}
      color="#2f62a8"
      title="登入你的公司帳號"
      hint={
        <>
          要登入的系統：<b>{p.app}</b>
        </>
      }
      account={p.account}
      password={p.password}
      mfa={p.mfa ?? ''}
      focus={p.focus}
      pressed={p.pressed}
      error={p.error}
      foot="login.corp.example · 只有這一頁會看到你的密碼"
    />
  )
}
