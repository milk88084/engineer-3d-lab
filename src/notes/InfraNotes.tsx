import type { ReactNode } from 'react'
import { IconSpark } from '../components/icons'
import { Card, NotesFrame } from './Notes'
import './infra-notes.css'

/* ═════════════ 客戶環境速查 ═════════════
   三張表：地端／雲端／混合怎麼選、Linux 與 Windows 指令對照、連不到時的排查順序。
   每一列都有一欄「這在做什麼」，用白話講。 */

/* ───────── 地端、雲端、混合 ───────── */

const PLACES: { id: string; name: string; tone: 'green' | 'blue' | 'lav'; gist: string }[] = [
  { id: 'onprem', name: '地端', tone: 'green', gist: '裝在客戶自己的機房' },
  { id: 'cloud', name: '雲端', tone: 'blue', gist: '跟雲端業者租機器' },
  { id: 'hybrid', name: '混合', tone: 'lav', gist: '資料留公司，服務放雲端' },
]

const COMPARE: { row: string; cells: [ReactNode, ReactNode, ReactNode] }[] = [
  { row: '資料在哪', cells: ['客戶公司裡，不出去', '雲端業者的機房', '重要資料留公司，其他放雲端'] },
  { row: '誰維護機器', cells: ['客戶的 IT：硬體、備份、更新都自己來', '雲端業者管硬體；系統設定、權限還是自己管', '兩邊都要顧，還要顧中間的連線'] },
  { row: '成本', cells: ['一開始要買機器，之後比較固定', '不用先買，用多少付多少；用量大會變貴', '兩邊的費用都有'] },
  { row: '要擴充時', cells: ['要買新機器、等到貨、裝機', '幾分鐘就能加機器', '雲端那一半擴充快'] },
  { row: '適合什麼客戶', cells: ['資料不能出公司（工廠、醫院、政府）', '想快速上線、沒有自己的機房', '資料有規定要留在公司，又想用雲端服務'] },
  { row: '中間怎麼連', cells: ['公司內網', '網際網路（HTTPS）', 'VPN 或專線：一條加密的專用通道'] },
]

/* ───────── Linux 與 Windows 指令對照 ───────── */

const CMDS: { task: string; what: string; linux: string[]; win: string[] }[] = [
  { task: '服務的狀態', what: '看網站程式現在是開著還是關著', linux: ['systemctl status nginx'], win: ['Get-Service W3SVC'] },
  { task: '重新啟動服務', what: '把程式關掉再打開', linux: ['sudo systemctl restart nginx'], win: ['Restart-Service W3SVC'] },
  { task: '開機自動啟動', what: '伺服器重開後，程式會自己起來', linux: ['sudo systemctl enable nginx'], win: ['Set-Service W3SVC -StartupType Automatic'] },
  { task: '看 log', what: '看程式留下的紀錄，找出錯在哪', linux: ['journalctl -u nginx -n 50', 'tail -f /var/log/nginx/error.log'], win: ['事件檢視器（eventvwr）', 'Get-WinEvent -LogName System -MaxEvents 50'] },
  { task: '定時執行的工作', what: '每天、每小時自動跑的工作', linux: ['crontab -l'], win: ['工作排程器（taskschd.msc）', 'schtasks /query'] },
  { task: '哪些門有人在等', what: '看哪些 port 有程式在聽', linux: ['sudo ss -tlnp'], win: ['netstat -ano'] },
  { task: '連得到對方的門嗎', what: '從這台敲另一台的某一扇門', linux: ['nc -zv 10.20.1.15 443', 'curl -v https://portal.example.com'], win: ['Test-NetConnection 10.20.1.15 -Port 443'] },
  { task: '查名字的地址', what: '查通訊錄：名字對到哪個 IP', linux: ['dig portal.example.com', 'nslookup portal.example.com'], win: ['nslookup portal.example.com'] },
  { task: '硬碟還剩多少', what: '硬碟滿了，程式會寫不進去而出錯', linux: ['df -h'], win: ['Get-PSDrive -PSProvider FileSystem'] },
  { task: '哪個程式在吃資源', what: '看誰佔用 CPU、記憶體', linux: ['top', 'ps aux'], win: ['工作管理員', 'Get-Process | Sort-Object CPU -Descending'] },
]

/* ───────── 連不到時的排查順序 ───────── */

const STEPS: { name: string; ask: string; cmd: string; ok: string; bad: string }[] = [
  {
    name: 'DNS',
    ask: '名字找得到地址嗎？',
    cmd: 'nslookup portal.example.com',
    ok: '回一個 IP，而且是對的那一個',
    bad: 'Non-existent domain：通訊錄裡沒這筆 → 請 IT 補 DNS 紀錄',
  },
  {
    name: '網路',
    ask: '路通嗎？',
    cmd: 'ping portal.example.com',
    ok: '有回應（Reply from…）',
    bad: '沒回應：可能路斷了，也可能防火牆不讓 ping 過——繼續查門',
  },
  {
    name: '門（port）',
    ask: '網站那扇門敲得開嗎？',
    cmd: 'Test-NetConnection portal.example.com -Port 443',
    ok: 'TcpTestSucceeded : True',
    bad: '等很久才逾時 → 通常是防火牆把請求丟掉；馬上被拒絕 → 通常是門後沒人，查服務（有些防火牆設成直接拒絕，也會馬上被拒）',
  },
  {
    name: '服務',
    ask: '程式有在跑、守在門後嗎？',
    cmd: 'systemctl status nginx\nss -tlnp | grep :443',
    ok: 'active (running)，而且 443 是 LISTEN',
    bad: 'inactive：啟動它，並設成開機自動啟動',
  },
  {
    name: 'log 與憑證',
    ask: '程式說了什麼？憑證過期了嗎？',
    cmd: 'journalctl -u nginx -n 50\nopenssl x509 -noout -enddate -in portal.crt',
    ok: 'log 沒有錯誤，憑證還沒到期',
    bad: '照 log 的錯誤處理；憑證過期就換新的，並設定到期提醒',
  },
]

export function InfraNotes() {
  return (
    <NotesFrame
      crumb="07. 客戶環境與基礎設施 / 速查表"
      title="客戶環境速查"
      subtitle="系統要裝在哪、兩種伺服器的指令怎麼對照、客戶說連不到時從哪裡查起。"
      points={[
        '先問：客戶的資料能不能離開公司？',
        '地端：資料不出去，機器靠客戶 IT',
        '雲端：上線快、用多少付多少，權限要設好',
        '混合：資料留公司，用 VPN 接雲端',
        'Linux、Windows 做的事一樣，只是指令不同',
        '連不到：DNS → 網路 → 門 → 服務 → log',
      ]}
      links={[
        { label: '回課程', to: '/learn/infra-network' },
        { label: '去實驗室', to: '/lab/lab-troubleshoot', primary: true },
      ]}
    >
      <div className="idea green notes-rule">
        <span className="idea-icon">
          <IconSpark size={14} />
        </span>
        <div>
          <span className="idea-label">一句話</span>
          先問資料能不能出公司，再決定裝在哪；出問題時，從使用者那一端開始，一層通了才往下一層。
        </div>
      </div>

      <div className="notes-grid">
        <Card title="先認識六個名詞" wide>
          <dl className="inn-terms">
            <div>
              <dt>DNS</dt>
              <dd>通訊錄：把名字（portal.example.com）換成地址（10.20.1.15）。</dd>
            </div>
            <div>
              <dt>port（連接埠）</dt>
              <dd>同一棟大樓裡不同的門。網站走 443（HTTPS）或 80，資料庫常是 5432、1433。</dd>
            </div>
            <div>
              <dt>防火牆</dt>
              <dd>門口的警衛：照規則決定誰可以走到哪一扇門。</dd>
            </div>
            <div>
              <dt>反向代理（Nginx）</dt>
              <dd>大樓的總機：外面的請求先到它，再轉給後面真正做事的程式，順便處理 HTTPS。</dd>
            </div>
            <div>
              <dt>憑證</dt>
              <dd>網站的身分證：證明「我真的是這個網站」。過期了，瀏覽器就跳紅色警告。</dd>
            </div>
            <div>
              <dt>VPN</dt>
              <dd>一條加密的專用通道，讓外面的人或雲端，像在公司內網一樣連進來。</dd>
            </div>
          </dl>
        </Card>

        <Card no="1" tone="green" title="地端、雲端、混合，怎麼選" wide>
          <p className="inn-lead">最先要問的一個問題：<b>客戶的資料能不能離開公司？</b>不能，通常就是地端或混合；可以，雲端通常最快。</p>
          <div className="tbl-wrap">
            <table className="tbl inn-compare">
              <thead>
                <tr>
                  <th />
                  {PLACES.map((p) => (
                    <th key={p.id}>
                      <span className={`pill sm ${p.tone}`}>{p.name}</span>
                      <small>{p.gist}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.row}>
                    <td className="inn-rowhead">{r.row}</td>
                    {r.cells.map((cell, i) => (
                      <td key={i}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="inn-foot">
            三大雲叫法不同、東西大致一樣：租的機器是 AWS EC2／Azure 虛擬機器／GCP Compute Engine；權限管理（誰可以動哪些東西）AWS、GCP 叫 IAM，Azure 是 Entra ID 加 RBAC。
          </p>
        </Card>

        <Card no="2" tone="blue" title="Linux 與 Windows Server 指令對照" wide>
          <p className="inn-lead">兩種伺服器做的是同一件事：讓程式一直開著、出事看紀錄、定時跑工作。差別只在指令和工具的名字。</p>
          <div className="tbl-wrap">
            <table className="tbl inn-cmds">
              <thead>
                <tr>
                  <th>要做的事</th>
                  <th>這在做什麼</th>
                  <th>Linux</th>
                  <th>Windows Server</th>
                </tr>
              </thead>
              <tbody>
                {CMDS.map((c) => (
                  <tr key={c.task}>
                    <td className="inn-rowhead">{c.task}</td>
                    <td className="muted">{c.what}</td>
                    <td>
                      {c.linux.map((x) => (
                        <code key={x}>{x}</code>
                      ))}
                    </td>
                    <td>
                      {c.win.map((x) => (
                        <code key={x}>{x}</code>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="inn-foot">
            範例用 Linux 上的 <code>nginx</code>、Windows 上的 IIS 網站服務（服務名稱 <code>W3SVC</code>）。Windows 的指令在 PowerShell 裡執行。
          </p>
        </Card>

        <Card no="3" tone="pink" title="客戶說連不到：排查順序" wide>
          <p className="inn-lead">從使用者那一端開始，<b>一層通了才往下一層</b>。前面一層不通，後面的結果都看不準。</p>
          <ol className="inn-steps">
            {STEPS.map((s, i) => (
              <li key={s.name}>
                <span className="inn-no">{i + 1}</span>
                <div className="inn-step-main">
                  <b>
                    {s.name}
                    <em>{s.ask}</em>
                  </b>
                  <code className="inn-cmd">{s.cmd}</code>
                </div>
                <div className="inn-result">
                  <span className="inn-ok">通：{s.ok}</span>
                  <span className="inn-bad">不通：{s.bad}</span>
                </div>
              </li>
            ))}
          </ol>
        </Card>

      </div>
    </NotesFrame>
  )
}
