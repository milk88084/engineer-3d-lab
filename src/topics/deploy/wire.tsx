import type { ReactNode } from 'react'
import { IconTerminal } from '../../components/icons'
import { useCur } from '../../real/Browser'
import { AppPage } from '../../real/ops'
import { Term, Win } from '../../real/panels'
import type { TermLine } from '../../real/panels'
import './wire.css'

/* ═══════════════════════════════════════════════════════════════
   「傳輸加密與 log」「套件漏洞與更新」兩課共用的小元件。
   ═══════════════════════════════════════════════════════════════ */

/** 會員中心的「個人資料」頁：三個欄位 + 儲存 */
export function ProfilePage({
  data,
  pressed,
  toast,
  saving,
}: {
  data: { name: string; phone: string; idno: string }
  pressed?: boolean
  saving?: boolean
  toast?: { text: ReactNode; tone?: 'safe' | 'danger' } | null
}) {
  const c = useCur()
  const rows: [string, string, string][] = [
    ['name', '姓名', data.name],
    ['phone', '手機', data.phone],
    ['idno', '身分證字號', data.idno],
  ]
  return (
    <div className="wr-page">
      <AppPage brand="喵喵會員中心" color="#c27a3a" crumb="帳號設定 / 個人資料">
        <div className="wr-form">
          {rows.map(([id, label, v]) => (
            <label key={id} className="wr-field">
              <span>{label}</span>
              <b {...c(id)}>{v}</b>
            </label>
          ))}
          <div className="wr-form-foot">
            <span className={`wr-save${pressed ? ' pressed' : ''}${saving ? ' saving' : ''}`} {...c('save')}>
              {saving ? '儲存中…' : '儲存'}
            </span>
            {toast && (
              <em className={`wr-toast${toast.tone ? ` ${toast.tone}` : ''}`} key={String(toast.text)}>
                {toast.text}
              </em>
            )}
          </div>
        </div>
      </AppPage>
    </div>
  )
}

/** 終端機視窗（攻擊者的、自己的都用它） */
export function TermWin({
  title = '終端機',
  chip,
  chipTone,
  lines,
  port,
  portAt,
  portSide,
  caret = true,
}: {
  title?: ReactNode
  chip?: ReactNode
  chipTone?: 'pink' | 'lav' | 'green' | 'yellow'
  lines: TermLine[]
  port?: string
  portAt?: number
  portSide?: 'left' | 'right'
  caret?: boolean
}) {
  return (
    <Win dark title={title} icon={<IconTerminal size={14} />} chip={chip} chipTone={chipTone} port={port} portAt={portAt} portSide={portSide}>
      <Term lines={lines} caret={caret} />
    </Win>
  )
}
