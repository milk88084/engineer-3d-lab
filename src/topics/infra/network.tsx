import type { ReactNode } from 'react'
import { IconServer, IconShield, IconUser } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Checks } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { CodeWin, Settings, TermWin } from '../deploy/kit'
import { cmd, dim, hit, line, ok, reveal } from '../deploy/lines'
import { answerBeat } from '../interview/beat'
import { Plain } from './infKit'
import { ps } from './infLines'

/* ═══════════════════════════════════════════════════════════════
   客戶環境的網路
   服務明明有開，客戶卻連不到——因為中間隔了好幾層：
   門牌（IP）與門（port）→ 通訊錄（DNS）→ 警衛（防火牆）
   → 總機（反向代理）→ 公司裡外（內網、外網、VPN）。
   最後一幕：連不到時，從外往裡一層一層查。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.39, 0.24, 0.37]

const CAST: SceneNode[] = [
  { id: 'pc', kind: 'person', name: '使用者電腦', at: [0.22, 0.12], info: '客戶公司的同事，坐在這台電腦前，要打開我們的系統。' },
  { id: 'dns', kind: 'dns', name: 'DNS（通訊錄）', at: [0.84, 0.1], info: 'DNS：網路上的通訊錄。你給它名字（例如 erp.customer.com），它告訴你門牌地址（IP）。' },
  { id: 'fw', kind: 'shield', name: '防火牆', at: [0.6, 0.4], info: '防火牆：大樓門口的警衛。手上有一張名單，只放行名單上的門，其他一律擋下。' },
  { id: 'proxy', kind: 'server', name: '反向代理（Nginx）', at: [0.26, 0.62], info: '反向代理：大樓的總機。外面的人只打總機，總機再把電話轉給裡面對的人；加密（HTTPS）也在這裡處理。' },
  { id: 'app', kind: 'server', name: '應用伺服器', at: [0.76, 0.9], info: '真正在跑我們系統的那台機器。門牌是 10.20.1.50，系統開在 8080 這扇門。' },
]

const left = (id: string, node: ReactNode) => <Stack items={[{ id, node }]} />
const right = (items: ColumnItem[]) => <Column items={items} />

/** 依時間決定一個檢查項目的狀態：[開始檢查, 有結果]，bad = 結果是壞的 */
function stateAt(t: Timeline, start: number, done: number, bad = false): CheckItem['state'] {
  if (t.at(done)) return bad ? 'bad' : 'ok'
  if (t.at(start)) return 'now'
  return 'todo'
}

/* ───────── 1. 門牌與門 ───────── */
function portsWin(t: Timeline) {
  const hl = t.at(0.4) && !t.at(3.2)
  const miss = t.at(4.4)
  return (
    <Win title="這台伺服器的 IP（門牌）和 port（門）" icon={<IconServer size={14} />} chip="應用伺服器" chipTone="lav" port="ports" portSide="right" portAt={0.3}>
      <div className="inf-pad">
        <Plain>
          <b>IP 是門牌地址</b>：找到是哪一棟樓。<b>port 是樓裡的哪一扇門</b>：一台機器上可以同時有很多服務，各自守一扇門。兩個都對，才找得到人。
        </Plain>
        <DataTable
          cols={['門（port）', '門後面是誰']}
          widths={['32%', '68%']}
          compact
          rows={[
            { cells: ['22', '遠端管理（給 IT 用）'] },
            { cells: ['443', '加密的網站（HTTPS）'] },
            { cells: ['5432', '資料庫'] },
            { cells: ['8080', '我們的系統'], tone: hl ? 'safe' : undefined, fresh: hl },
            { cells: ['9090', miss ? '（沒有人）' : '—'], tone: miss ? 'danger' : undefined, fresh: miss },
          ]}
        />
        <Plain>
          IP（門牌）：<b>10.20.1.50</b>　要找我們的系統，就是 <b>10.20.1.50 的 8080 號門</b>，寫成 <code>10.20.1.50:8080</code>。
        </Plain>
      </div>
    </Win>
  )
}

/* ───────── 2. 通訊錄 ───────── */
function bookWin(t: Timeline) {
  const found = t.at(1.6)
  const miss = t.at(6.4)
  return (
    <Win title="公司的通訊錄（DNS）" icon={<IconUser size={14} />} chip="dns.customer.local" chipTone="lav" port="book" portSide="right" portAt={0.3}>
      <div className="inf-pad">
        <Plain>
          人記得住名字，記不住一串數字；但機器只認門牌號碼。<b>DNS 就是幫你翻通訊錄的人</b>：給它名字，它回你門牌。
        </Plain>
        <DataTable
          cols={['名字', '門牌（IP）']}
          widths={['58%', '42%']}
          compact
          rows={[
            { cells: ['erp.customer.local', '10.20.1.50'], tone: found ? 'safe' : undefined, fresh: found && !t.at(3) },
            { cells: ['mail.customer.local', '10.20.1.8'] },
            { cells: ['files.customer.local', '10.20.1.12'] },
            { cells: ['report.customer.local', miss ? '（沒有登記）' : '—'], tone: miss ? 'danger' : undefined, fresh: miss },
          ]}
        />
        {miss && (
          <Plain tone="danger">
            DNS 這本通訊錄<b>沒登記</b>、或<b>登記錯 IP</b>，後面的一切都白搭——所以連不到時，第一個要查的就是它。
          </Plain>
        )}
      </div>
    </Win>
  )
}

/* ───────── 3. 防火牆名單 ───────── */
function rulesWin(t: Timeline) {
  const blocked = t.at(4.8)
  return (
    <Win title="防火牆的名單" icon={<IconShield size={14} />} chip="大樓警衛" chipTone="green" port="rules" portSide="right" portAt={0.3}>
      <div className="inf-pad">
        <Plain>
          防火牆像大樓警衛：<b>名單上的門才放人過去，其他一律擋</b>。門開得越少，壞人能試的地方就越少。
        </Plain>
        <Settings
          rows={[
            { k: '443 網站', v: '允許：任何人', tone: 'safe', note: '對外的大門' },
            { k: '8080 我們的系統', v: '允許：公司內部的電腦', tone: 'safe', note: '只給自己人' },
            { k: '22 遠端管理', v: '允許：IT 部門的電腦', tone: 'warn', note: '只給 IT' },
            { k: '其他所有的門', v: '一律擋下', tone: blocked ? 'danger' : undefined, note: blocked ? '5432 也在這裡' : '預設關門', fresh: blocked },
          ]}
        />
      </div>
    </Win>
  )
}

/* ───────── 4. 總機的轉接表 ───────── */
function confWin(t: Timeline) {
  const ph = t.at(3.4) ? 3 : t.at(1.8) ? 2 : t.at(0.4) ? 1 : 0
  return (
    <CodeWin
      title="nginx.conf"
      chip="反向代理（總機）的轉接表"
      chipTone="lav"
      lang="sh"
      port="conf"
      rows={[
        { text: '# 對外只開一扇門：443（加密的網站）', tone: 'dimmed' },
        'server {',
        { text: '  listen 443 ssl;', tone: ph === 1 ? 'active' : undefined },
        { text: '  server_name erp.customer.com;', tone: ph === 1 ? 'active' : undefined },
        { text: '  # 證明「我真的是 erp.customer.com」的身分證', tone: 'dimmed' },
        { text: '  ssl_certificate     certs/erp.crt;', tone: ph === 2 ? 'active' : undefined },
        { text: '  ssl_certificate_key certs/erp.key;', tone: ph === 2 ? 'active' : undefined },
        '',
        '  location / {',
        { text: '    # 轉給裡面真正的系統', tone: 'dimmed' },
        { text: '    proxy_pass http://10.20.1.50:8080;', tone: ph === 3 ? 'active' : undefined },
        '  }',
        '}',
      ]}
      foot={<>外面的人只看得到 erp.customer.com 的 443 號門；10.20.1.50 完全不用對外開門</>}
    />
  )
}

function routeWin(t: Timeline) {
  const items: CheckItem[] = [
    { id: 'a', label: '外面的人連 erp.customer.com', desc: 'DNS 查到的，是反向代理（總機）的 IP 203.0.113.20', state: stateAt(t, 0.4, 1.8) },
    { id: 'b', label: '總機（Nginx）在 443 號門接起來', desc: '先把加密的內容解開——加密就在這裡處理', state: stateAt(t, 1.8, 3.4) },
    { id: 'c', label: '轉給裡面的 10.20.1.50:8080', desc: '走公司內部的網路，外面看不到這台', state: stateAt(t, 3.4, 4.6) },
    { id: 'd', label: '回應照原路送回去', desc: '反向代理再把結果用 HTTPS 加密，交給使用者', state: stateAt(t, 4.6, 6.4) },
  ]
  return (
    <Win title="一個請求怎麼走" icon={<IconServer size={14} />} chip="經過反向代理" chipTone="lav">
      <div className="inf-pad">
        <Checks items={items} numbered compact />
        <Plain>
          <b>HTTPS</b>：資料先加密再送，路上的人偷看也只看到亂碼。<b>憑證</b>是證明「這真的是 erp.customer.com」的身分證，只要放在總機一個地方。總機轉進裡面那一段通常是沒加密的 HTTP，所以內網要信得過；要求更高的系統，裡面也會再加密。
        </Plain>
      </div>
    </Win>
  )
}

/* ───────── 5. 公司裡、公司外 ───────── */
function whereWin(t: Timeline) {
  const vpn = t.at(3.6)
  const items: CheckItem[] = [
    { id: 'in', label: '在公司裡（內網）', desc: '公司內部的網路，像大樓裡的分機：直接撥 10.20.1.50 就通', state: 'ok', note: '直接通' },
    { id: 'home', label: '在家裡，沒連 VPN（外網）', desc: '10.x、192.168.x 是「內部分機號碼」，從外面撥不進去', state: t.at(1.6) ? 'bad' : 'todo', note: t.at(1.6) ? '連不到' : undefined },
    { id: 'vpn', label: '在家裡，連上公司的 VPN', desc: 'VPN：從家裡挖一條加密的專用通道接回公司，就像人在公司裡', state: t.at(6.2) ? 'ok' : vpn ? 'now' : 'todo', note: t.at(6.2) ? '通了' : undefined },
  ]
  return (
    <Win title="從哪裡連，結果不一樣" icon={<IconUser size={14} />} chip="內網、外網、VPN" chipTone="yellow" port="where" portSide="right" portAt={0.3}>
      <div className="inf-pad">
        <Checks items={items} compact />
        <Plain>
          <b>內網</b>＝公司裡面的網路；<b>外網</b>＝外面的公共網路。人在外面要進內網，就走 <b>VPN</b> 這條專用通道。
        </Plain>
      </div>
    </Win>
  )
}

/* ───────── 6. 從外往裡查 ───────── */
const LAYER_T: [number, number][] = [
  [0.3, 1.6],
  [2.4, 3.7],
  [4.5, 5.8],
  [6.6, 7.9],
  [8.7, 11.6],
]

function layersWin(t: Timeline) {
  const [l1, l2, l3, l4, l5] = LAYER_T
  const found = t.at(l5[1])
  const items: CheckItem[] = [
    { id: 'dns', label: '① DNS（通訊錄）', desc: '名字查得到門牌嗎？', state: stateAt(t, ...l1), note: t.at(l1[1]) ? '查得到' : undefined },
    { id: 'net', label: '② 網路', desc: '那台機器通不通？（ping 常被防火牆擋，不通不代表機器掛了）', state: stateAt(t, ...l2), note: t.at(l2[1]) ? '通' : undefined },
    { id: 'port', label: '③ port（門）', desc: '那扇門有沒有開、防火牆有沒有放行？', state: stateAt(t, ...l3), note: t.at(l3[1]) ? '有開' : undefined },
    { id: 'svc', label: '④ 服務', desc: '裡面的程式有沒有在跑？', state: stateAt(t, l4[0], l4[1], true), note: t.at(l4[1]) ? '停了！' : undefined },
    { id: 'log', label: '⑤ log（紀錄）', desc: '程式自己寫下「為什麼」', state: found ? 'warn' : t.at(l5[0]) ? 'now' : 'todo', note: found ? '找到原因' : undefined },
  ]
  return (
    <Win title="從外往裡，一層一層查" icon={<IconShield size={14} />} chip="排查順序" chipTone="yellow">
      <div className="inf-pad">
        <Checks items={items} compact />
        {t.at(12) ? (
          <Plain tone="warn">
            前三層都通，問題在第 ④ 層：<b>程式停了</b>。log 說是<b>資料庫密碼過期</b>——找到原因，才知道該找誰、改什麼。
          </Plain>
        ) : (
          <Plain>每一層確認「通了」才往下查。不要一開始就去改程式。</Plain>
        )}
      </div>
    </Win>
  )
}

/* ───────── 線 ───────── */
const L_ALL: CanvasLink[] = [
  { from: 'pc', to: 'dns' },
  { from: 'pc', to: 'fw' },
  { from: 'fw', to: 'proxy' },
  { from: 'proxy', to: 'app' },
]

export const infraNetwork: SimLessonData = {
  id: 'infra-network',
  title: '客戶環境的網路',
  cast: CAST,
  next: nextStop('infra-network'),
  beats: [
    /* ───────── 1. IP 與 port ───────── */
    {
      id: 'ip-port',
      label: 'IP 與 port',
      title: 'IP 是門牌地址，port 是哪一扇門',
      text: (
        <>
          <strong>要找到一個服務，要知道兩件事：哪一棟樓、哪一扇門。</strong>
          <code>IP</code> 是機器的門牌地址；<code>port</code> 是這台機器上的哪一扇門。門牌對、門也對，才有人應門；門牌對但那扇門後面沒人，通常會看到「連線被拒絕」（如果中間有防火牆把請求丟掉，看到的反而是「逾時」）。
        </>
      ),
      duration: 7.4,
      scene: (t) => ({
        cols: COLS,
        left: left('ports', portsWin(t)),
        right: right([
          {
            id: 'term',
            node: (
              <TermWin
                title="PowerShell"
                chip="使用者電腦"
                port="term"
                portAt={0.25}
                lines={reveal(t, [
                  [0.3, dim('# 敲 10.20.1.50 的 8080 號門')],
                  [0.4, ps('curl.exe http://10.20.1.50:8080/health')],
                  [1.6, ok('OK')],
                  [2.0, dim('IP 對、port 也對 → 有人應門')],
                  [3.1, dim('# 換敲 9090 號門')],
                  [3.2, ps('curl.exe http://10.20.1.50:9090/health')],
                  [4.4, hit('curl: (7) Failed to connect to 10.20.1.50 port 9090 after 2046 ms: Could not connect to server')],
                  [5.2, dim('IP 對，但 port 9090 後面沒有程式 → 對方直接回絕（連線被拒絕）')],
                ])}
              />
            ),
          },
        ]),
        nodes: {
          pc: { at: [0.3, 0.2], busy: (t.at(0.4) && !t.at(1.6)) || (t.at(3.2) && !t.at(4.4)) },
          app: { at: [0.6, 0.78], tone: t.at(4.4) ? 'warn' : 'idle', badge: t.at(4.4) ? { text: '9090：沒有人應門', tone: 'yellow' } : t.at(1.6) ? { text: '10.20.1.50:8080', tone: 'lav' } : null },
        },
        links: [
          { from: 'pc', to: 'app' },
          { from: 'app', to: 'ports', kind: 'zoom' },
          { from: 'pc', to: 'term', kind: 'zoom' },
        ],
        flows: [
          { id: 'a', from: 'pc', to: 'app', token: 'request', label: '8080 號門', start: 0.5, end: 1.3 },
          { id: 'b', from: 'app', to: 'pc', token: 'response', label: 'OK', start: 1.4, end: 2.0 },
          { id: 'c', from: 'pc', to: 'app', token: 'empty', label: '9090 號門', start: 3.3, end: 4.2 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 2. DNS ───────── */
    {
      id: 'dns',
      label: 'DNS',
      title: 'DNS：把名字翻成門牌號碼的通訊錄',
      text: (
        <>
          <strong>人記名字，機器只認門牌號碼；DNS 就是中間那本通訊錄。</strong>使用者輸入 <code>erp.customer.local</code>，電腦先問 DNS「這個名字的門牌是多少」，拿到 <code>10.20.1.50</code> 才去敲門。通訊錄沒登記這個名字，就連門牌都拿不到。
        </>
      ),
      duration: 8.4,
      scene: (t) => ({
        cols: COLS,
        left: left('book', bookWin(t)),
        right: right([
          {
            id: 'term',
            node: (
              <TermWin
                title="PowerShell"
                chip="使用者電腦"
                port="term"
                portAt={0.25}
                lines={reveal(t, [
                  [0.3, ps('nslookup erp.customer.local')],
                  [1.6, line('名稱:    erp.customer.local')],
                  [1.6, ok('Address:  10.20.1.50')],
                  [2.8, ps('curl.exe http://erp.customer.local:8080/health')],
                  [3.8, ok('OK')],
                  [5.2, ps('nslookup report.customer.local')],
                  [6.4, hit('*** dns.customer.local 找不到 report.customer.local: Non-existent domain')],
                  [7.0, dim('DNS 查不到這個名字 → 連 IP 都拿不到')],
                ])}
              />
            ),
          },
        ]),
        nodes: {
          pc: { at: [0.25, 0.16] },
          dns: { at: [0.75, 0.36], busy: (t.at(0.4) && !t.at(1.3)) || (t.at(5.3) && !t.at(6.2)), tone: t.at(6.4) ? 'warn' : 'idle', badge: t.at(6.4) ? { text: '查無此人', tone: 'yellow' } : t.at(1.6) ? { text: '→ 10.20.1.50', tone: 'green' } : null },
          app: { at: [0.4, 0.84], badge: t.at(3.8) && !t.at(5.2) ? { text: '有人應門', tone: 'green' } : null },
        },
        links: [
          { from: 'pc', to: 'dns' },
          { from: 'pc', to: 'app' },
          { from: 'dns', to: 'book', kind: 'zoom' },
          { from: 'pc', to: 'term', kind: 'zoom' },
        ],
        flows: [
          { id: 'q', from: 'pc', to: 'dns', token: 'request', label: 'IP 是多少？', start: 0.4, end: 1.2 },
          { id: 'r', from: 'dns', to: 'pc', token: 'response', label: '10.20.1.50', start: 1.3, end: 1.9 },
          { id: 'g', from: 'pc', to: 'app', token: 'request', label: '8080 號門', start: 2.9, end: 3.6 },
          { id: 'q2', from: 'pc', to: 'dns', token: 'request', label: 'report…？', start: 5.3, end: 6.1 },
          { id: 'r2', from: 'dns', to: 'pc', token: 'empty', label: '沒有這個名字', start: 6.2, end: 6.9 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 3. 防火牆 ───────── */
    {
      id: 'firewall',
      label: '防火牆',
      title: '防火牆：警衛只開名單上的幾扇門',
      text: (
        <>
          <strong>防火牆是門口的警衛：名單上的門才放行，其他一律擋下。</strong>網站的 443、給自己人用的 8080 有開；資料庫的 5432 不在名單上，從使用者電腦連過去，警衛直接擋掉。服務明明有開卻連不到，很常就是卡在這一層。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const blocked = t.at(4.8)
        return {
          cols: COLS,
          left: left('rules', rulesWin(t)),
          right: right([
            {
              id: 'term',
              node: (
                <TermWin
                  title="PowerShell"
                  chip="使用者電腦"
                  port="term"
                  portAt={0.25}
                  lines={reveal(t, [
                    [0.2, dim('# Test-NetConnection：去敲某一扇門，看有沒有人應')],
                    [0.4, ps('Test-NetConnection 10.20.1.50 -Port 8080')],
                    [1.8, ok('TcpTestSucceeded : True')],
                    [3.4, ps('Test-NetConnection 10.20.1.50 -Port 5432')],
                    [4.8, hit('TcpTestSucceeded : False')],
                    [5.6, dim('5432（資料庫）不在名單上 → 被防火牆擋掉（False 本身分不出是被擋還是沒開，要對照規則）')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            pc: { at: [0.25, 0.14] },
            fw: { at: [0.6, 0.47], tone: 'safe', busy: (t.at(0.5) && !t.at(1.2)) || (t.at(3.5) && !blocked), badge: blocked ? { text: '擋下：5432 不在名單', tone: 'green' } : t.at(1.2) ? { text: '8080：放行', tone: 'green' } : null },
            app: { at: [0.34, 0.86] },
          },
          links: [
            { from: 'pc', to: 'fw' },
            { from: 'fw', to: 'app' },
            { from: 'fw', to: 'rules', kind: 'zoom' },
            { from: 'pc', to: 'term', kind: 'zoom' },
          ],
          flows: [
            { id: 'a', from: 'pc', to: 'fw', token: 'request', label: '8080 號門', start: 0.5, end: 1.1 },
            { id: 'b', from: 'fw', to: 'app', token: 'request', start: 1.1, end: 1.6 },
            { id: 'c', from: 'app', to: 'pc', token: 'response', label: '有人應', start: 1.7, end: 2.4 },
            { id: 'x', from: 'pc', to: 'fw', token: 'empty', label: '5432 號門', start: 3.5, end: 4.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 反向代理 ───────── */
    {
      id: 'proxy',
      label: '反向代理',
      title: '反向代理：外面的人只打總機，總機再轉進去',
      text: (
        <>
          <strong>外面的人只會碰到總機，真正的系統躲在裡面。</strong>反向代理（常用的是 <code>Nginx</code>）就是這個總機：它守在 443 號門，把加密的內容解開，再照轉接表把請求轉給裡面的 <code>10.20.1.50:8080</code>。加密用的憑證只要放在總機，裡面的系統完全不用對外開門。
        </>
      ),
      duration: 7.6,
      scene: (t) => ({
        cols: COLS,
        left: left('conf', confWin(t)),
        right: right([{ id: 'route', node: routeWin(t) }]),
        nodes: {
          pc: {},
          fw: { tone: 'safe' },
          proxy: { busy: t.at(1.8) && !t.at(3.4), tone: t.at(1.8) ? 'safe' : 'idle', badge: t.at(1.8) && !t.at(3.4) ? { text: '解開加密', tone: 'lav' } : t.at(3.4) ? { text: '轉給 :8080', tone: 'lav' } : null },
          app: { badge: t.at(4.2) ? { text: '只在內網', tone: 'green' } : null },
        },
        links: [...L_ALL.filter((l) => l.to !== 'dns'), { from: 'proxy', to: 'conf', kind: 'zoom' }],
        flows: [
          { id: 'a', from: 'pc', to: 'fw', token: 'secret', label: 'HTTPS（加密）', start: 0.4, end: 1.2 },
          { id: 'b', from: 'fw', to: 'proxy', token: 'secret', start: 1.2, end: 1.8 },
          { id: 'c', from: 'proxy', to: 'app', token: 'request', label: '轉進去', start: 3.4, end: 4.2 },
          { id: 'd', from: 'app', to: 'proxy', token: 'response', start: 4.6, end: 5.2 },
          { id: 'e', from: 'proxy', to: 'pc', token: 'secret', label: '加密送回', start: 5.4, end: 6.4 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 5. 內網、外網、VPN ───────── */
    {
      id: 'vpn',
      label: '內網與 VPN',
      title: '內網、外網，和中間那條 VPN 專用通道',
      text: (
        <>
          <strong>同一台機器，在公司裡連得到，在家裡就連不到。</strong>
          <code>10.20.1.50</code> 是公司內部的分機號碼（內網），從外面的公共網路（外網）撥不進去。要從家裡進來，先連上 <code>VPN</code>：一條從家裡接回公司的加密專用通道，連上之後就跟人在公司裡一樣。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const vpn = t.at(3.6)
        return {
          cols: COLS,
          left: left('where', whereWin(t)),
          right: right([
            {
              id: 'term',
              node: (
                <TermWin
                  title="PowerShell"
                  chip="在家裡的筆電"
                  port="term"
                  portAt={0.25}
                  lines={reveal(t, [
                    [0.3, ps('Test-NetConnection 10.20.1.50 -Port 8080')],
                    [1.6, hit('TcpTestSucceeded : False')],
                    [2.2, dim('人在外網，連不到公司內網的 IP')],
                    [3.6, ok('（已連上公司 VPN）')],
                    [4.8, ps('Test-NetConnection 10.20.1.50 -Port 8080')],
                    [6.2, ok('TcpTestSucceeded : True')],
                    [6.8, dim('走 VPN 通道進來，就跟在公司裡一樣')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            pc: { at: [0.24, 0.14], name: '在家裡的筆電', tone: vpn ? 'safe' : 'idle', badge: vpn ? { text: 'VPN 已連線', tone: 'green' } : { text: '外網', tone: 'yellow' } },
            fw: { at: [0.6, 0.47], tone: 'safe', badge: t.at(1.5) && !vpn ? { text: '外面進不來', tone: 'yellow' } : t.at(5.5) ? { text: 'VPN：放行', tone: 'green' } : null },
            app: { at: [0.34, 0.86], name: '應用伺服器（內網）' },
          },
          links: [
            { from: 'pc', to: 'fw' },
            { from: 'fw', to: 'app' },
            { from: 'pc', to: 'term', kind: 'zoom' },
            { from: 'fw', to: 'where', kind: 'zoom' },
          ],
          flows: [
            { id: 'x', from: 'pc', to: 'fw', token: 'empty', label: '10.20.1.50？', start: 0.4, end: 1.4 },
            { id: 'v', from: 'pc', to: 'fw', token: 'safe', label: 'VPN 通道', start: 4.9, end: 5.5 },
            { id: 'w', from: 'fw', to: 'app', token: 'safe', start: 5.5, end: 6.0 },
            { id: 'r', from: 'app', to: 'pc', token: 'response', start: 6.2, end: 6.9 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 連不到時怎麼查 ───────── */
    {
      id: 'debug',
      label: '從哪一層查',
      title: '客戶說「打不開」：從外往裡，一層一層查',
      text: (
        <>
          <strong>連不到的時候，不要猜，從外往裡一層一層確認。</strong>DNS（通訊錄）查得到 IP（門牌）嗎？網路通不通（ping 不通不一定是斷線，很多環境會擋 ping）？port（門）有沒有開？服務（程式）有沒有在跑？最後看 log——程式自己寫下的紀錄，會告訴你「為什麼」。每一層確認通了才往下，就不會在對的地方以外浪費時間。
        </>
      ),
      duration: 13.6,
      scene: (t) => {
        const [, , , l4, l5] = LAYER_T
        const down = t.at(l4[1])
        const why = t.at(l5[1])
        return {
          cols: COLS,
          left: left(
            'term',
            <TermWin
              title="排查紀錄"
              chip="遠端到客戶環境"
              port="term"
              portSide="right"
              portAt={0.2}
              caret={false}
              lines={reveal(t, [
                [0.3, dim('# 1. DNS：名字查得到 IP 嗎？')],
                [0.6, ps('nslookup erp.customer.com')],
                [1.6, ok('Address:  203.0.113.20')],
                [2.4, dim('# 2. 網路：那台機器通不通？')],
                [2.7, ps('ping 203.0.113.20')],
                [3.7, ok('回覆自 203.0.113.20: 位元組=32 時間=3ms TTL=57')],
                [4.5, dim('# 3. 門：443 有沒有開？')],
                [4.8, ps('Test-NetConnection erp.customer.com -Port 443')],
                [5.8, ok('TcpTestSucceeded : True')],
                [6.6, dim('# 4. 服務：裡面的程式有沒有在跑？')],
                [6.9, ps('curl.exe -I https://erp.customer.com')],
                [7.9, hit('HTTP/1.1 502 Bad Gateway   ← 反向代理轉不進去')],
                [8.9, cmd('systemctl status erp-app')],
                [9.9, hit('Active: failed (Result: exit-code)')],
                [10.5, dim('# 5. log：程式停之前寫了什麼？')],
                [10.8, cmd('journalctl -u erp-app -n 3')],
                [11.6, hit('Dec 12 09:14:02 app01 erp-app[2381]: Error: 資料庫登入失敗（密碼已過期）')],
              ])}
            />,
          ),
          right: right([{ id: 'layers', node: layersWin(t) }]),
          nodes: {
            pc: { badge: t.at(0.1) && !t.at(1.6) ? { text: '打不開！', tone: 'pink' } : null },
            dns: { tone: t.at(1.6) ? 'safe' : 'idle', busy: t.at(0.6) && !t.at(1.6) },
            fw: { tone: t.at(5.8) ? 'safe' : 'idle', busy: t.at(4.8) && !t.at(5.8) },
            proxy: { tone: down ? 'warn' : t.at(3.7) ? 'safe' : 'idle', badge: down ? { text: '502：轉不進去', tone: 'yellow' } : null },
            app: { tone: down ? 'danger' : 'idle', badge: why ? { text: '原因：密碼過期', tone: 'pink' } : t.at(9.9) ? { text: '程式停了', tone: 'pink' } : null },
          },
          links: [...L_ALL, { from: 'pc', to: 'term', kind: 'zoom' }],
          flows: [
            { id: 'd', from: 'pc', to: 'dns', token: 'request', label: '①', start: 0.7, end: 1.4 },
            { id: 'p', from: 'pc', to: 'fw', token: 'request', label: '②', start: 2.8, end: 3.3 },
            { id: 'p2', from: 'fw', to: 'proxy', token: 'request', start: 3.3, end: 3.7 },
            { id: 'o', from: 'pc', to: 'fw', token: 'request', label: '③', start: 4.9, end: 5.6 },
            { id: 'h', from: 'pc', to: 'fw', token: 'request', label: '④', start: 7.0, end: 7.3 },
            { id: 'h2', from: 'fw', to: 'proxy', token: 'request', start: 7.3, end: 7.6 },
            { id: 'h3', from: 'proxy', to: 'app', token: 'empty', label: '沒人接', start: 7.6, end: 7.9 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('infra-network', {
      nodes: { pc: {}, dns: { tone: 'safe' }, fw: { tone: 'safe' }, proxy: { tone: 'safe' }, app: { tone: 'safe' } },
      links: L_ALL,
    }),
  ],
}
