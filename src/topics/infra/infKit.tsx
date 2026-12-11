import type { ReactNode } from 'react'
import './infra.css'

/* ═══════════════════════════════════════════════════════════════
   客戶環境這一章（網路、伺服器）共用的小東西：
     WinApp —— Windows 系統工具的視窗內容（上面一條路徑、下面是內容）
     Plain  —— 視窗裡的一段白話說明
   （PowerShell 的一行指令 ps 在 infLines.tsx）
   ═══════════════════════════════════════════════════════════════ */

/** Windows 系統工具（服務、事件檢視器、工作排程器、IIS 管理員）的內容區 */
export function WinApp({ path, children, foot }: { path: ReactNode; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="inf-app">
      <div className="inf-app-path">{path}</div>
      <div className="inf-app-body">{children}</div>
      {foot && <div className="inf-app-foot">{foot}</div>}
    </div>
  )
}

/** 視窗裡的一段白話說明（淡色底） */
export function Plain({ children, tone }: { children: ReactNode; tone?: 'safe' | 'danger' | 'warn' }) {
  return <div className={`inf-plain${tone ? ` ${tone}` : ''}`}>{children}</div>
}
