import type { ReactNode } from 'react'
import './docker.css'

/* Docker 基本功用的小元件 */

/** 兩欄對照表（映像檔 vs 容器） */
export function Duo({ head, rows }: { head: [ReactNode, ReactNode]; rows: [ReactNode, ReactNode, ReactNode][] }) {
  return (
    <table className="dk-duo">
      <thead>
        <tr>
          <th />
          <th>{head[0]}</th>
          <th>{head[1]}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([k, a, b], i) => (
          <tr key={i}>
            <th>{k}</th>
            <td>{a}</td>
            <td>{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
