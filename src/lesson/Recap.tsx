import type { ReactNode } from 'react'

/** 一堂課最後的回顧卡（放在右欄） */
export function Recap({
  title,
  points,
  foot,
  footLabel = '怎麼擋下來',
  footTone,
  children,
}: {
  title: string
  points?: ReactNode[]
  foot?: ReactNode
  footLabel?: string
  footTone?: 'pink'
  children?: ReactNode
}) {
  return (
    <div className="recap">
      <h3>{title}</h3>
      {points && (
        <ol>
          {points.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
      )}
      {children}
      {foot && (
        <div className={`recap-foot${footTone ? ` ${footTone}` : ''}`}>
          <b>{footLabel}</b>
          {foot}
        </div>
      )}
    </div>
  )
}
