import type { TermLine } from '../../real/panels'
import './infra.css'

/** PowerShell 的一行指令 */
export const ps = (text: string, dir = 'C:\\'): TermLine => ({
  text: (
    <span className="inf-pscmd">
      <span className="inf-ps">PS {dir}&gt; </span>
      {text}
    </span>
  ),
})
