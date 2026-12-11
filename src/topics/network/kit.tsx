import type { ReactNode } from 'react'
import { IconTerminal } from '../../components/icons'
import { Browser } from '../../real/Browser'
import type { BrowserProps, DtTab, UrlPart } from '../../real/Browser'
import { Win } from '../../real/panels'
import './network.css'

/* ═══════════════════════════════════════════════════════════════
   「從網址到畫面」「HTTP 快取」兩堂課共用的東西。
   ═══════════════════════════════════════════════════════════════ */

export const SHOP_URL: UrlPart[] = [
  ['shop.example', 'host'],
  ['/', 'path'],
]

/** 這兩堂課的 DevTools 視窗要顯示的分頁 */
export const NET_TABS: DtTab[] = ['Elements', 'Console', 'Network', 'Application', 'Security']

/** 你的瀏覽器（預設停在喵喵商店） */
export function YourBrowser({ url = SHOP_URL, ...p }: Omit<BrowserProps, 'who' | 'owner' | 'url'> & { url?: UrlPart[] }) {
  return <Browser who="other" owner="你的瀏覽器" scope="you" port="browser" portY={0.45} site="shop" cookie={null} dimWhileLoading={false} url={url} {...p} />
}

/* ───────── 疊在頁面上的說明卡 ───────── */

export function Card({ title, code, children }: { title: ReactNode; code?: string; children: ReactNode }) {
  return (
    <div className="nw-card">
      <h4>
        {title}
        {code && <code>{code}</code>}
      </h4>
      {children}
    </div>
  )
}

/** 說明卡裡的一列：左邊是原文，右邊是白話 */
export function Row({ code, tone, children }: { code: string; tone?: 'dim' | 'hot'; children: ReactNode }) {
  return (
    <div className={`nw-row${tone ? ` ${tone}` : ''}`}>
      <code>{code}</code>
      <span>{children}</span>
    </div>
  )
}

/** 說明卡裡打勾的一列 */
export function Check({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="nw-row check">
      <i>✓</i>
      <b>{label}</b>
      <span>{children}</span>
    </div>
  )
}

/* ───────── 線路上傳了什麼 ───────── */

export interface WireLine {
  /** out：瀏覽器送出；in：收到；ok：結果。不給 = 一行灰色的說明 */
  dir?: 'out' | 'in' | 'ok'
  head?: ReactNode
  text: ReactNode
}

export function Wire({ lines, empty = '（還沒有任何封包送出去）', chip = '瀏覽器 ⇄ 網路' }: { lines: WireLine[]; empty?: string; chip?: string }) {
  return (
    <Win dark title="線路上傳了什麼" icon={<IconTerminal size={14} />} chip={chip} chipTone="yellow">
      <div className="nw-wire">
        {lines.length === 0 && <div className="nw-wire-line say">{empty}</div>}
        {lines.map((l, i) =>
          l.dir ? (
            <div key={i} className={`nw-wire-line ${l.dir}`}>
              <i>{l.dir === 'out' ? '→' : l.dir === 'in' ? '←' : '✓'}</i>
              <b>{l.head}</b>
              <span>{l.text}</span>
            </div>
          ) : (
            <div key={i} className="nw-wire-line say">
              {l.text}
            </div>
          ),
        )}
      </div>
    </Win>
  )
}

/** 還沒有內容的空白頁 */
export function Blank({ children }: { children?: ReactNode }) {
  return <div className="nw-blank">{children}</div>
}
