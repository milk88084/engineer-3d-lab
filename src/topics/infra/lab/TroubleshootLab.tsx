import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowLeft, IconArrowRight, IconCheck, IconReplay, IconSearch, IconTerminal, IconUser } from '../../../components/icons'
import { markDone } from '../../../course/progress'
import '../../../lesson/sim.css'
import '../../../lab/spotlab.css'
import { Win } from '../../../real/panels'
import { Column, Scene, Stack } from '../../../scene/Scene'
import type { SceneFlow, SceneNode } from '../../../scene/Scene'
import { useRunClock } from '../../../scene/useTimeline'
import './troubleshoot.css'

/* ═══════════════════════════════════════════════════════════════
   實驗：客戶說連不到
   四個情境：DNS 少一筆、防火牆沒開、服務沒啟動、憑證過期。
   每一題從客戶的一句抱怨開始，你決定下一步查哪一層：
     DNS → 網路 → 門（port）→ 服務 → 憑證
   每查一層，左邊的終端機會跑出真實的指令結果，右邊用白話解釋它代表什麼。
   查到壞掉的那一層，再選修法。最後比較：你查了幾層、照順序最少要幾層。
   ═══════════════════════════════════════════════════════════════ */

type LayerId = 'dns' | 'net' | 'port' | 'svc' | 'cert'
type Tone = 'ok' | 'warn' | 'bad'

interface Layer {
  id: LayerId
  no: number
  /** 按鈕上的名稱 */
  name: string
  /** 一句白話：這一層在問什麼 */
  ask: string
  /** 在哪裡下指令 */
  where: 'client' | 'server'
  /** 3D 舞台上對應的節點 */
  node: string
}

const LAYERS: Layer[] = [
  { id: 'dns', no: 1, name: 'DNS：名字找得到嗎', ask: '查通訊錄：portal.example.com 的地址是多少？', where: 'client', node: 'dns' },
  { id: 'net', no: 2, name: '網路：路通不通', ask: '往那個地址丟個小封包，看會不會回來。', where: 'client', node: 'person' },
  { id: 'port', no: 3, name: '門（port）：敲得開嗎', ask: '敲網站那扇門（443），看有沒有人應門。', where: 'client', node: 'fw' },
  { id: 'svc', no: 4, name: '服務：程式有在跑嗎', ask: '連進伺服器，看網站程式是不是開著、有沒有守在門後。', where: 'server', node: 'server' },
  { id: 'cert', no: 5, name: '憑證：身分證過期了嗎', ask: '看網站的身分證（憑證）寫的名字和到期日。', where: 'server', node: 'cert' },
]

/** 每一層下的指令（四個情境都一樣，結果不同） */
const CMDS: Record<LayerId, string[]> = {
  dns: ['nslookup portal.example.com'],
  net: ['ping -n 2 portal.example.com'],
  port: ['curl.exe -v --connect-timeout 10 https://portal.example.com/'],
  svc: ['sudo systemctl status nginx --no-pager', "sudo ss -tlnp | grep ':443'"],
  cert: ['sudo openssl x509 -noout -subject -enddate -in /etc/nginx/ssl/portal.crt', 'date'],
}

const PROMPT = { client: 'PS C:\\Users\\it01>', server: 'admin@portal-01:~$' }

interface Result {
  tone: Tone
  /** 3D 舞台上的小標籤 */
  short: string
  /** 指令的輸出；開頭 '!' = 重點（紅底）、'+' = 正常（綠字）、'#' = 註解（灰字） */
  out: string[][]
  /** 白話解釋 */
  say: ReactNode
}

interface FixOption {
  id: string
  ok: boolean
  text: ReactNode
  why: ReactNode
}

interface Case {
  id: string
  tab: string
  title: string
  /** 客戶怎麼說 */
  complaint: ReactNode
  /** 客戶補充的背景 */
  context: ReactNode
  /** 下方旁白 */
  brief: ReactNode
  broken: LayerId
  results: Record<LayerId, Result>
  /** 找到時的說明 */
  found: ReactNode
  options: FixOption[]
  takeaway: ReactNode
}

/* ───────── 正常的結果（四個情境共用） ───────── */

const DNS_OK: Result = {
  tone: 'ok',
  short: '找到地址',
  out: [['Server:  dns01.corp.example', 'Address:  10.20.0.53', '', '+Name:    portal.example.com', '+Address:  10.20.1.15']],
  say: (
    <>
      <b>DNS（通訊錄）查得到。</b>名字 portal.example.com 對到地址 10.20.1.15，這一層沒問題。
    </>
  ),
}

const NET_OK: Result = {
  tone: 'ok',
  short: '路是通的',
  out: [
    [
      'Pinging portal.example.com [10.20.1.15] with 32 bytes of data:',
      '+Reply from 10.20.1.15: bytes=32 time=1ms TTL=63',
      '+Reply from 10.20.1.15: bytes=32 time=1ms TTL=63',
      '',
      'Ping statistics for 10.20.1.15:',
      '    Packets: Sent = 2, Received = 2, Lost = 0 (0% loss),',
    ],
  ],
  say: (
    <>
      <b>路是通的。</b>丟出 2 個小封包，2 個都回來了。不過 ping 走的不是網站那扇門，所以「ping 得到」還不代表網站連得到。
    </>
  ),
}

const SVC_OK: Result = {
  tone: 'ok',
  short: '有在跑',
  out: [
    [
      '● nginx.service - A high performance web server and a reverse proxy server',
      '     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; vendor preset: enabled)',
      '+     Active: active (running) since Mon 2026-12-07 09:12:44 CST; 4 days ago',
      '       Docs: man:nginx(8)',
      '   Main PID: 1123 (nginx)',
    ],
    ['+LISTEN 0      511          0.0.0.0:443        0.0.0.0:*    users:(("nginx",pid=1123,fd=7))'],
  ],
  say: (
    <>
      <b>網站程式好好的。</b>nginx 是 active (running)，而且守在 443 這扇門後面（LISTEN）。問題不在伺服器本身。
    </>
  ),
}

const CERT_OK: Result = {
  tone: 'ok',
  short: '還有效',
  out: [['subject=CN = portal.example.com', '+notAfter=Sep 30 23:59:59 2027 GMT'], ['Fri Dec 11 10:42:05 CST 2026']],
  say: (
    <>
      <b>憑證（身分證）還有效。</b>名字對、到期日是 2027 年 9 月，離今天還很久。
    </>
  ),
}

/* ───────── 四個情境 ───────── */

const CASES: Case[] = [
  /* 1. DNS 少了一筆 */
  {
    id: 'dns',
    tab: '找不到網站',
    title: '大家都說「無法連上這個網站」',
    complaint: <>「今天早上開始，公司所有人都打不開系統，瀏覽器說<b>『無法連上這個網站』</b>。」</>,
    context: <>客戶 IT 補充：昨天晚上把公司的 DNS 主機換成新的一台。系統的伺服器沒有動過。</>,
    brief: <>從客戶的電腦開始查。選右邊的一層，終端機會跑出結果；你要判斷問題卡在哪一層。</>,
    broken: 'dns',
    results: {
      dns: {
        tone: 'bad',
        short: '查不到這個名字',
        out: [['Server:  dns01.corp.example', 'Address:  10.20.0.53', '', "!*** dns01.corp.example can't find portal.example.com: Non-existent domain"]],
        say: (
          <>
            <b>通訊錄裡沒有這個名字。</b>DNS 主機回答「Non-existent domain（查無此名）」。電腦不知道要連去哪個地址，後面每一步都走不下去。
          </>
        ),
      },
      net: {
        tone: 'warn',
        short: '連名字都找不到',
        out: [['!Ping request could not find host portal.example.com. Please check the name and try again.']],
        say: (
          <>
            <b>ping 連名字都找不到。</b>它也要先查通訊錄才知道往哪裡丟——這不是路斷了，是更前面的 DNS 出了事。
          </>
        ),
      },
      port: {
        tone: 'warn',
        short: '連名字都找不到',
        out: [['* Could not resolve host: portal.example.com', '!curl: (6) Could not resolve host: portal.example.com']],
        say: (
          <>
            <b>還沒走到門口就停了。</b>「Could not resolve host」的意思是「名字換不成地址」——問題在 DNS，不在門。
          </>
        ),
      },
      svc: { ...SVC_OK, say: <><b>伺服器上的程式好好的。</b>nginx 有在跑，也守在 443 門後。客戶是根本找不到這台伺服器，問題在它前面。</> },
      cert: CERT_OK,
    },
    found: (
      <>
        找到了：新的 DNS 主機<strong>漏搬了 portal.example.com 這一筆</strong>。伺服器沒壞，只是通訊錄裡查不到它的地址，所以所有人都連不到。
      </>
    ),
    options: [
      {
        id: 'a',
        ok: true,
        text: <>請客戶 IT 在新的 DNS 主機補上紀錄：portal.example.com → 10.20.1.15，再用 <code>nslookup</code> 確認查得到</>,
        why: (
          <>
            對。把 DNS 記錄補齊，大家就找得到了。補完後，有些電腦還記著剛才「查不到」的答案，可以執行 <code>ipconfig /flushdns</code> 清掉，或等幾分鐘。
          </>
        ),
      },
      {
        id: 'b',
        ok: false,
        text: <>請大家先改用 IP 連：<code>https://10.20.1.15</code></>,
        why: <>只能暫時頂著。憑證上寫的是名字不是 IP，瀏覽器會跳警告；而且以後 IP 一換，又要通知所有人。根本原因還是 DNS 少一筆記錄。</>,
      },
      { id: 'c', ok: false, text: '重新啟動伺服器上的 nginx', why: '伺服器上的程式本來就好好的。重開它不會讓 DNS 多出那一筆記錄，只會讓正在用的人斷線。' },
      { id: 'd', ok: false, text: '請客戶 IT 在防火牆開放 443', why: '連門口都還沒走到——電腦根本不知道伺服器的地址。先讓名字查得到。' },
    ],
    takeaway: (
      <>
        瀏覽器說「找不到」、ping 說「could not find host」，<strong>先查 DNS</strong>。名字換不成地址，後面每一層都會跟著失敗，看起來像全部都壞了。
      </>
    ),
  },

  /* 2. 防火牆沒開 */
  {
    id: 'fw',
    tab: '一直轉圈圈',
    title: '機房的人可以用，辦公室的人不行',
    complaint: <>「系統裝好了，機房裡的同事可以用，但<b>辦公室的人都打不開</b>，一直轉圈圈，最後說『連線逾時』。」</>,
    context: <>客戶 IT 補充：辦公室和機房是不同的網段，中間隔著公司的防火牆。</>,
    brief: <>同一套系統，有人可以、有人不行——差別在哪裡？從辦公室的電腦一層一層查。</>,
    broken: 'port',
    results: {
      dns: DNS_OK,
      net: NET_OK,
      port: {
        tone: 'bad',
        short: '敲門沒人應',
        out: [['*   Trying 10.20.1.15:443...', '!curl: (28) Failed to connect to portal.example.com port 443 after 10012 ms: Timeout was reached']],
        say: (
          <>
            <b>敲了門，等了 10 秒都沒有任何回應。</b>不是「沒人在」，而是連回答都沒有——封包在半路被丟掉了。這是防火牆（門口的警衛）擋住時的常見樣子（不過其他原因也可能這樣，所以才要再往下查）。
          </>
        ),
      },
      svc: { ...SVC_OK, say: <><b>門後有人。</b>nginx 有在跑，也守在 443。程式沒問題，是有人不讓辦公室的請求走到這扇門。</> },
      cert: CERT_OK,
    },
    found: (
      <>
        找到了：路是通的（ping 會回），但 <strong>443 這扇門被防火牆擋住</strong>。機房的人和伺服器在同一邊、不經過防火牆，所以他們可以用。
      </>
    ),
    options: [
      {
        id: 'a',
        ok: true,
        text: '請客戶 IT 在防火牆加一條規則：辦公室網段 → 10.20.1.15 的 443 放行（只開這一扇門）',
        why: '對。只開需要的那扇門、只給需要的人，防火牆（警衛）還在，網站也連得到。改完再從辦公室跑一次 curl 確認。',
      },
      { id: 'b', ok: false, text: '把防火牆整個關掉，比較省事', why: '會通，但等於把警衛撤掉：所有的門都對外敞開。防火牆的規則要「開最少」。' },
      { id: 'c', ok: false, text: '重新啟動 nginx', why: '程式本來就有在跑、守在門後。問題是請求根本走不到門口。' },
      { id: 'd', ok: false, text: '請客戶 IT 檢查 DNS 設定', why: 'DNS 已經查得到正確的地址了（第 1 層通過），不是通訊錄的問題。' },
    ],
    takeaway: (
      <>
        <strong>ping 得到、但網站連不到，等很久才逾時</strong> → 多半是防火牆（也可能是服務卡死、不回應）。ping 和網站走的是不同的門，所以「ping 得到」不代表網站那扇門有開。
      </>
    ),
  },

  /* 3. 服務沒啟動 */
  {
    id: 'svc',
    tab: '拒絕連線',
    title: '停電之後，系統就打不開了',
    complaint: <>「昨晚機房停電，今天電都恢復了，可是系統打不開，瀏覽器說<b>『拒絕連線』</b>。」</>,
    context: <>客戶 IT 補充：伺服器有自動開機，網路和防火牆都沒有人動過。</>,
    brief: <>「逾時」和「拒絕連線」聽起來很像，意思差很多。照順序查，注意第 3 層的回應長什麼樣子。</>,
    broken: 'svc',
    results: {
      dns: DNS_OK,
      net: NET_OK,
      port: {
        tone: 'warn',
        short: '門後沒人',
        out: [
          [
            '*   Trying 10.20.1.15:443...',
            '!* connect to 10.20.1.15 port 443 from 10.20.1.99 port 53211 failed: Connection refused',
            'curl: (7) Failed to connect to portal.example.com port 443 after 2031 ms: Could not connect to server',
          ],
        ],
        say: (
          <>
            <b>門口很快就有回應：「這裡沒人。」</b>約 2 秒就被拒絕（Connection refused），不用等到 10 秒逾時；這通常表示路通、防火牆也放行了，只是門後沒有程式在接——往下查服務。
          </>
        ),
      },
      svc: {
        tone: 'bad',
        short: '沒在跑',
        out: [
          [
            '○ nginx.service - A high performance web server and a reverse proxy server',
            '!     Loaded: loaded (/lib/systemd/system/nginx.service; disabled; vendor preset: enabled)',
            '!     Active: inactive (dead)',
            '       Docs: man:nginx(8)',
          ],
          ['# 沒有任何輸出：沒有程式守在 443'],
        ],
        say: (
          <>
            <b>網站程式沒有在跑。</b>inactive (dead) 是「關著」；disabled 是「開機時不會自己啟動」。停電重開機之後，它就一直沒起來。
          </>
        ),
      },
      cert: CERT_OK,
    },
    found: (
      <>
        找到了：伺服器開機了，但 <strong>nginx 沒有設定開機自動啟動</strong>，所以停電重開之後，門後就沒人在接。
      </>
    ),
    options: [
      {
        id: 'a',
        ok: true,
        text: <><code>sudo systemctl enable --now nginx</code>：現在啟動，也設成開機自動啟動；再看一次 status 是 active (running)</>,
        why: <>對。<code>--now</code> 是「現在就啟動」，<code>enable</code> 是「以後開機也會自己啟動」。兩個都要，下次停電才不會再發生。</>,
      },
      {
        id: 'b',
        ok: false,
        text: <><code>sudo systemctl start nginx</code> 就好</>,
        why: <>現在會好，但它還是 disabled——下次重開機又會一樣。要用 <code>enable</code> 讓它開機自動啟動。</>,
      },
      { id: 'c', ok: false, text: '請客戶 IT 在防火牆開放 443', why: '門口有回「這裡沒人」，表示請求已經走到門口了，警衛有放行。問題在門後。' },
      { id: 'd', ok: false, text: '請使用者清除瀏覽器快取再試', why: '「拒絕連線」是伺服器那邊沒人接，跟使用者的瀏覽器無關。' },
    ],
    takeaway: (
      <>
        <strong>逾時</strong>＝敲門沒聲音，通常是防火牆擋住（也可能是中間路由不通、整台機器關機或卡死）；<strong>拒絕連線</strong>＝很快就有人說「沒人在」，通常是服務沒啟動或聽錯 port（防火牆設成「拒絕」也會長這樣）。這是經驗法則，不是定論，還是要往下一層確認。服務要記得 <code>enable</code>，重開機才會自己起來。
      </>
    ),
  },

  /* 4. 憑證過期 */
  {
    id: 'cert',
    tab: '紅色警告',
    title: '打開系統，跳出紅色警告畫面',
    complaint: <>「從前天開始，打開系統會跳出紅色畫面<b>『你的連線不是私人連線』</b>。有人按『繼續前往』還能用，但公司電腦不給按。」</>,
    context: <>客戶 IT 補充：這段時間沒有人改過任何設定。</>,
    brief: <>「沒有人改設定，卻突然壞了」——想想看，有什麼東西是時間到了就自己失效的？</>,
    broken: 'cert',
    results: {
      dns: DNS_OK,
      net: NET_OK,
      port: {
        tone: 'warn',
        short: '門開了，但不信任',
        out: [
          [
            '*   Trying 10.20.1.15:443...',
            '+* Connected to portal.example.com (10.20.1.15) port 443',
            '!curl: (60) schannel: next InitializeSecurityContext failed: SEC_E_CERT_EXPIRED (0x80090328) - A required certificate is not within its validity period when verifying against the current system clock or the timestamp in the signed file.',
          ],
        ],
        say: (
          <>
            <b>門開了，也接通了（Connected）。</b>但接通後，電腦檢查網站的身分證，發現「不在有效期間內」，就不肯繼續。往下查憑證。
          </>
        ),
      },
      svc: SVC_OK,
      cert: {
        tone: 'bad',
        short: '已經過期',
        out: [['subject=CN = portal.example.com', '!notAfter=Dec  9 23:59:59 2026 GMT'], ['!Fri Dec 11 10:42:05 CST 2026']],
        say: (
          <>
            <b>憑證（身分證）過期了。</b>到期日是 12 月 9 日，今天已經 12 月 11 日——剛好是客戶說的「從前天開始」。
          </>
        ),
      },
    },
    found: (
      <>
        找到了：網站的<strong>憑證（身分證）12/9 到期</strong>，沒有人換新的。瀏覽器不信任過期的身分證，所以跳出紅色警告。
      </>
    ),
    options: [
      {
        id: 'a',
        ok: true,
        text: <>換上新的憑證，<code>sudo nginx -t</code> 檢查設定沒寫錯，再 <code>sudo systemctl reload nginx</code> 讓它生效；之後設定自動更新或到期提醒</>,
        why: <>對。<code>nginx -t</code> 先確認設定檔沒錯，<code>reload</code> 不會中斷正在用的人。最後要處理「為什麼沒人發現快到期」：自動更新，或到期前 30 天提醒。</>,
      },
      { id: 'b', ok: false, text: '請大家先按「繼續前往」', why: '等於教使用者忽略警告。以後真的有人冒充網站，大家也會習慣性按下去。' },
      { id: 'c', ok: false, text: '把伺服器的時間調回 12 月 8 日', why: '瀏覽器是用使用者電腦的時間檢查；而且改伺服器時間會讓 log、排程全部亂掉。' },
      { id: 'd', ok: false, text: '重新啟動 nginx', why: '重開之後，拿出來的還是同一張過期的憑證。' },
    ],
    takeaway: (
      <>
        <strong>「沒人改設定，卻突然壞了」</strong>，先想會自己過期的東西：憑證、密碼、token、授權。憑證要有自動更新，或到期前提醒。
      </>
    ),
  },
]

/* ───────── 3D 舞台 ───────── */

const CAST: SceneNode[] = [
  { id: 'person', kind: 'person', name: '客戶電腦', at: [0.62, 0.05], info: '使用者的電腦。前三層（DNS、網路、門）都是從這裡查的。' },
  { id: 'dns', kind: 'dns', name: 'DNS 通訊錄', at: [0.22, 0.33], info: 'DNS 像通訊錄：把 portal.example.com 這種名字換成 10.20.1.15 這種地址。' },
  { id: 'fw', kind: 'shield', name: '防火牆', at: [0.72, 0.52], info: '防火牆像門口的警衛：照規則決定哪些請求可以走到哪一扇門。' },
  { id: 'server', kind: 'server', name: '伺服器', at: [0.32, 0.74], info: '網站程式（nginx）跑在這台伺服器上，守在 443 這扇門後面。' },
  { id: 'cert', kind: 'key', name: '憑證', at: [0.72, 0.94], info: '憑證像網站的身分證：證明「我真的是 portal.example.com」，過期了瀏覽器就不信任。' },
]

const NODE_TONE: Record<Tone, 'safe' | 'warn' | 'danger'> = { ok: 'safe', warn: 'warn', bad: 'danger' }
const BADGE_TONE: Record<Tone, 'green' | 'yellow' | 'pink'> = { ok: 'green', warn: 'yellow', bad: 'pink' }

/* ───────── 作答狀態 ───────── */

interface CaseState {
  /** 查過的層（依順序） */
  checks: LayerId[]
  found: boolean
  tried: string[]
  solved: boolean
}

const EMPTY: CaseState = { checks: [], found: false, tried: [], solved: false }
const STORE = 'lab-troubleshoot-v1'
const LAB_ID = 'lab-troubleshoot'

function loadSolved(): Record<string, CaseState> {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '{}') as unknown
    if (v && typeof v === 'object') {
      const out: Record<string, CaseState> = {}
      for (const c of CASES) {
        const s = (v as Record<string, unknown>)[c.id]
        if (s && typeof s === 'object' && Array.isArray((s as CaseState).checks) && (s as CaseState).solved) out[c.id] = { ...EMPTY, ...(s as CaseState), found: true }
      }
      return out
    }
  } catch {
    /* 讀不到就從頭開始 */
  }
  return {}
}

/** 照順序查，最少要查幾層 */
const ideal = (c: Case) => LAYERS.findIndex((l) => l.id === c.broken) + 1

function lineClass(t: string): [string, string] {
  if (t.startsWith('!')) return ['hit', t.slice(1)]
  if (t.startsWith('+')) return ['ok', t.slice(1)]
  if (t.startsWith('#')) return ['note', t]
  return ['', t]
}

function Terminal({ c, checks }: { c: Case; checks: LayerId[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [checks.length, c.id])
  return (
    <div className="ts-term" ref={ref}>
      {checks.length === 0 && (
        <p className="ts-term-empty">
          還沒查任何一層。
          <br />
          從右邊選一層，指令和結果會出現在這裡。
        </p>
      )}
      {checks.map((id, i) => {
        const layer = LAYERS.find((l) => l.id === id) as Layer
        const r = c.results[id]
        return (
          <section key={`${c.id}-${id}`} className={`ts-block ${r.tone}`}>
            <div className="ts-step">
              # 第 {i + 1} 次：{layer.name}（{layer.where === 'client' ? '在客戶電腦上' : '連進伺服器'}）
            </div>
            {CMDS[id].map((cmd, k) => (
              <div key={k}>
                <div className="ts-cmd">
                  <span className={`ts-prompt ${layer.where}`}>{PROMPT[layer.where]}</span> {cmd}
                </div>
                {(r.out[k] ?? []).map((t, j) => {
                  const [cls, text] = lineClass(t)
                  return (
                    <div key={j} className={`ts-line ${cls}`}>
                      {text || ' '}
                    </div>
                  )
                })}
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}

export function TroubleshootLab() {
  const [idx, setIdx] = useState(0)
  const [states, setStates] = useState<Record<string, CaseState>>(loadSolved)
  const [mistakes, setMistakes] = useState(0)
  const clock = useRunClock()
  const judgeRef = useRef<HTMLDivElement>(null)
  const c = CASES[idx]
  const st = states[c.id] ?? EMPTY
  const solvedCount = CASES.filter((x) => states[x.id]?.solved).length
  const allDone = solvedCount === CASES.length

  useEffect(() => {
    const saved = Object.fromEntries(Object.entries(states).filter(([, s]) => s.solved))
    try {
      localStorage.setItem(STORE, JSON.stringify(saved))
    } catch {
      /* 存不了也沒關係 */
    }
    if (CASES.every((x) => states[x.id]?.solved)) markDone(LAB_ID)
  }, [states])

  // 找到問題、修好之後，把右欄捲到下一步（舞台高度固定，右欄放不下全部）
  useEffect(() => {
    const box = judgeRef.current
    if (!box) return
    const target = box.querySelector(st.solved ? '.ts-score' : st.found ? '.ts-fix' : '.ts-layers')
    if (target instanceof HTMLElement) box.scrollTo({ top: Math.max(0, target.offsetTop - 8), behavior: 'smooth' })
  }, [st.found, st.solved, c.id])

  const patch = (p: Partial<CaseState>) => setStates((s) => ({ ...s, [c.id]: { ...(s[c.id] ?? EMPTY), ...p } }))

  const check = (id: LayerId) => {
    if (st.found || st.checks.includes(id)) return
    patch({ checks: [...st.checks, id], found: id === c.broken })
    clock.start()
  }

  const pick = (o: FixOption) => {
    if (st.solved || st.tried.includes(o.id)) return
    patch({ tried: [...st.tried, o.id], solved: o.ok })
    if (o.ok) clock.start()
    else setMistakes((m) => m + 1)
  }

  const go = (i: number) => {
    setIdx(Math.max(0, Math.min(CASES.length - 1, i)))
    clock.clear()
  }

  const reset = () => {
    setStates({})
    setMistakes(0)
    setIdx(0)
    clock.clear()
  }

  const last = st.checks.length ? st.checks[st.checks.length - 1] : null
  const lastLayer = last ? (LAYERS.find((l) => l.id === last) as Layer) : null
  const lastResult = last ? c.results[last] : null
  const chosen = st.tried.length ? c.options.find((o) => o.id === st.tried[st.tried.length - 1]) : undefined
  const best = ideal(c)
  // 正確答案不要老是在同一個位置
  const turn = (idx * 3 + 1) % c.options.length
  const options = [...c.options.slice(turn), ...c.options.slice(0, turn)]
  const used = st.checks.length

  /* 3D：查過的層換顏色、掛上結果；最後一次查的那一層有一個封包跑過去 */
  const nodes: SceneNode[] = CAST.map((n) => {
    const layer = LAYERS.find((l) => l.node === n.id)
    const r = layer && st.checks.includes(layer.id) ? c.results[layer.id] : null
    const fixed = st.solved && layer?.id === c.broken
    return {
      ...n,
      show: true,
      tone: fixed ? 'safe' : r ? NODE_TONE[r.tone] : 'idle',
      busy: last === layer?.id && !st.solved,
      badge: fixed ? { text: '修好了', tone: 'green' } : r ? { text: r.short, tone: BADGE_TONE[r.tone] } : null,
    }
  })
  const flows: SceneFlow[] = []
  if (st.solved) flows.push({ id: 'ok', from: 'person', to: 'server', token: 'response', label: '連上了', start: 0.1, end: 1.1 })
  else if (lastLayer && lastLayer.node !== 'person') {
    const from = lastLayer.where === 'client' ? 'person' : 'server'
    if (from !== lastLayer.node) flows.push({ id: `chk-${last}`, from, to: lastLayer.node, token: 'request', label: '查一下', start: 0.1, end: 0.9 })
  }

  const complaint = (
    <Win title="客戶來電" icon={<IconUser size={14} />} chip={c.tab} chipTone="pink">
      <div className="ts-call" key={c.id}>
        <p className="ts-quote">{c.complaint}</p>
        <p className="ts-ctx">{c.context}</p>
      </div>
    </Win>
  )

  const term = (
    <Win title="終端機" icon={<IconTerminal size={14} />} chip={used ? `查了 ${used} 次` : '還沒開始'} chipTone="lav" dark port="term" portSide="right" portAt={0.2}>
      <Terminal c={c} checks={st.checks} />
    </Win>
  )

  const judge = (
    <Win title="一層一層查" icon={<IconSearch size={14} />} chip={st.solved ? '完成' : st.found ? '第 2 步' : '第 1 步'} chipTone={st.solved ? 'green' : 'yellow'} port="judge" portAt={0.2}>
      <div className={`sl-judge ts-judge${st.found ? ' found' : ''}`} key={c.id} ref={judgeRef}>
        <section className={`sl-step${st.found ? ' done' : ' now'}`}>
          <h5>
            <i>{st.found ? <IconCheck size={10} /> : 1}</i>
            下一步要查哪一層？
          </h5>
          {!st.found && !st.checks.length && <p className="sl-hint">從外面往裡面查：先從使用者的電腦開始，一層通了再往下一層。</p>}
          <div className="ts-layers">
            {LAYERS.map((l) => {
              const done = st.checks.includes(l.id)
              const r = done ? c.results[l.id] : null
              return (
                <button type="button" key={l.id} className={`ts-layer${r ? ` ${r.tone}` : ''}${last === l.id ? ' last' : ''}`} disabled={st.found || done} onClick={() => check(l.id)}>
                  <i className="ts-no">{r ? (r.tone === 'ok' ? '✓' : r.tone === 'bad' ? '✕' : '!') : l.no}</i>
                  <span className="ts-name">
                    <b>{l.name}</b>
                    <small>{l.ask}</small>
                  </span>
                  <span className={`ts-where ${l.where}`}>{l.where === 'client' ? '客戶電腦' : '伺服器'}</span>
                </button>
              )
            })}
          </div>
          {lastResult && (
            <p className={`sl-fb ${lastResult.tone === 'ok' ? 'found' : lastResult.tone === 'bad' ? 'bad' : 'miss'}`} key={last}>
              {lastResult.say}
            </p>
          )}
          {st.found && <p className="sl-fb found">{c.found}</p>}
        </section>

        <section className={`sl-step ts-fix${st.solved ? ' done' : st.found ? ' now' : ' todo'}`}>
          <h5>
            <i>{st.solved ? <IconCheck size={10} /> : 2}</i>
            該怎麼修？
          </h5>
          {st.found && (
            <div className="sl-opts">
              {options.map((o) => {
                const tried = st.tried.includes(o.id)
                return (
                  <button type="button" key={o.id} className={`sl-opt${tried ? (o.ok ? ' ok' : ' bad') : ''}`} disabled={st.solved || tried} onClick={() => pick(o)}>
                    <i>{tried ? (o.ok ? '✓' : '✕') : ''}</i>
                    <span>{o.text}</span>
                  </button>
                )
              })}
            </div>
          )}
          {chosen && (
            <p className={`sl-fb ${chosen.ok ? 'found' : 'miss'}`} key={chosen.id}>
              {chosen.why}
            </p>
          )}
        </section>

        {st.solved && (
          <div className="ts-score">
            <div className="ts-score-row">
              <span className={`pill sm ${used === best ? 'green' : used > best ? 'yellow' : 'lav'}`}>
                你查了 {used} 層 · 照順序最少 {best} 層
              </span>
            </div>
            <p>
              {used === best && <>剛好照順序查到，一層都沒有多查。</>}
              {used > best && (
                <>
                  多查了 {used - best} 層。問題在前面的時候，後面幾層的結果不是「看起來沒事」，就是「跟著一起失敗」——都幫不上忙。
                </>
              )}
              {used < best && <>你從客戶的描述直接猜到了——客戶看到的錯誤訊息本身就是線索。沒把握的時候，再從外往裡一層一層查。</>}
            </p>
            <p className="ts-why">
              <b>為什麼從外往裡查比較快？</b>每一層都要前一層通了才有意義。DNS 查不到，ping、連線全部都會失敗，看起來像到處都壞；先確認前一層通了，就能一次排除一整段。
            </p>
          </div>
        )}

        {st.solved && (
          <div className="sl-take">
            <b>記住這一條</b>
            {c.takeaway}
          </div>
        )}
      </div>
    </Win>
  )

  const nextUnsolved = CASES.findIndex((x, i) => i > idx && !states[x.id]?.solved)

  return (
    <div className="sim sl ts">
      <div className="sim-stage">
        <Scene
          sceneKey={`${LAB_ID}-${c.id}-${used}-${st.solved}`}
          cols={[0.42, 0.2, 0.38]}
          nodes={nodes}
          flows={flows}
          links={[
            { from: 'person', to: 'dns' },
            { from: 'person', to: 'fw' },
            { from: 'fw', to: 'server' },
            { from: 'server', to: 'cert' },
            { from: 'person', to: 'term', kind: 'zoom' },
          ]}
          time={clock.time}
          ariaLabel={`客戶說連不到：${c.title}`}
          left={
            <Column
              items={[
                { id: `call-${c.id}`, grow: 0.56, node: complaint },
                { id: 'term', grow: 1.2, node: term },
              ]}
            />
          }
          right={<Stack items={[{ id: 'judge', node: judge }]} />}
        />
      </div>

      <div className="sim-bar panel">
        <ol className="sim-line" aria-label="情境">
          {CASES.map((x, i) => {
            const done = states[x.id]?.solved
            return (
              <li key={x.id} className={`${done ? 'past' : ''}${i === idx ? 'now' : ''}`}>
                <button type="button" onClick={() => go(i)} aria-current={i === idx ? 'step' : undefined} title={x.title}>
                  <i>{done && <IconCheck size={9} />}</i>
                  <span>{x.tab}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="sim-row">
          <button type="button" className="key lg icon" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="上一題" title="上一題">
            <IconArrowLeft size={15} />
          </button>

          <div className="sim-say" key={c.id} aria-live="polite">
            <h2>
              情境 {idx + 1}：{c.title}
            </h2>
            <p>{c.brief}</p>
          </div>

          <div className="sim-tools sl-score">
            <span className={`pill sm ${allDone ? 'green' : 'yellow'}`}>
              完成 {solvedCount} / {CASES.length}
            </span>
            <span className={`pill sm ${mistakes ? 'pink' : 'lav'}`}>修錯 {mistakes} 次</span>
            <button type="button" className="key sm" onClick={reset} title="清除作答，從第一題重新開始">
              <IconReplay size={13} /> 重來
            </button>
          </div>

          {allDone ? (
            <Link to="/notes/notes-infra" className="key primary lg sim-next">
              <span>看速查表：客戶環境</span>
              <IconArrowRight size={15} />
            </Link>
          ) : (
            <button
              type="button"
              className="key primary lg sim-next"
              onClick={() => go(nextUnsolved !== -1 ? nextUnsolved : CASES.findIndex((x) => !states[x.id]?.solved))}
              disabled={!st.solved}
              title={st.solved ? '下一題' : '先完成這一題'}
            >
              <span>{st.solved ? '下一題' : '完成這題後繼續'}</span>
              <IconArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
