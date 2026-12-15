import type { ReactNode } from 'react'
import { IconClock, IconServer, IconShield, IconTerminal } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Kv } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import type { TermLine } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { TermWin } from '../deploy/kit'
import { cmd, dim, hit, line, ok, reveal } from '../deploy/lines'
import { answerBeat } from '../interview/beat'
import { Plain, WinApp } from './infKit'
import { ps } from './infLines'

/* ═══════════════════════════════════════════════════════════════
   Linux 與 Windows Server
   兩種伺服器做的是同一件事，只是名字和工具不一樣。
   每一幕：左邊是 Linux（終端機），右邊是 Windows（系統工具的畫面），
   中間兩台機器的名牌寫著「同一件事，兩個名字」。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.41, 0.18, 0.41]

const CAST: SceneNode[] = [
  { id: 'linux', kind: 'server', name: 'Linux 伺服器', at: [0.5, 0.24], info: 'Linux 伺服器：大多用打指令的方式管理。很多網站、容器都跑在 Linux 上。' },
  { id: 'win', kind: 'server', name: 'Windows 伺服器', at: [0.5, 0.78], info: 'Windows Server：大多用畫面（系統工具）管理，也可以用 PowerShell 打指令。很多企業內部系統跑在它上面。' },
]

const LINKS: CanvasLink[] = [
  { from: 'linux', to: 'lx', kind: 'zoom' },
  { from: 'win', to: 'wn', kind: 'zoom' },
]

/** 左欄：Linux 的終端機 */
function linuxSide(lines: TermLine[]): ReactNode {
  return <Stack items={[{ id: 'lx', node: <TermWin title="終端機" chip="Linux 伺服器" chipTone="yellow" port="lx" portSide="right" portAt={0.3} caret={false} lines={lines} /> }]} />
}

/** 右欄：Windows 的畫面（第一個面板接連線） */
const winSide = (items: ColumnItem[]) => <Column items={items} />

const winPs = (lines: TermLine[]) => <TermWin title="PowerShell" chip="Windows 伺服器" chipTone="lav" caret={false} lines={lines} />

/** 兩台機器上的名牌：同一件事的兩個名字 */
function names(t: Timeline, lx: string, wn: string, busy?: { lx?: boolean; wn?: boolean }) {
  const on = t.at(0.2)
  return {
    linux: { busy: busy?.lx, badge: on ? { text: lx, tone: 'yellow' as const } : null },
    win: { busy: busy?.wn, badge: on ? { text: wn, tone: 'lav' as const } : null },
  }
}

const st = (text: string, tone: 'ok' | 'bad' | 'warn') => <span className={`inf-st ${tone}`}>{text}</span>

export const infraServer: SimLessonData = {
  id: 'infra-server',
  title: 'Linux 與 Windows Server',
  cast: CAST,
  next: nextStop('infra-server'),
  beats: [
    /* ───────── 1. 讓程式一直開著 ───────── */
    {
      id: 'service',
      label: '服務常駐',
      title: '讓程式一直開著：systemd 和 Windows 服務',
      text: (
        <>
          <strong>伺服器上的程式要像員工一樣：開機就自己上班，倒下了也可以讓它自己爬起來（要設定重啟規則）。</strong>負責管這些「員工」的管家，Linux 叫 <code>systemd</code>，Windows 叫「服務」。名字不同、做的事一樣：看狀態、重新啟動、設定開機自動跑。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const restarting = t.at(3.6) && !t.at(4.4)
        return {
          cols: COLS,
          left: linuxSide(
            reveal(t, [
              [0.2, dim('# systemd：Linux 的管家，看著每個常駐的程式')],
              [0.4, cmd('systemctl status erp-app')],
              [1.4, line('● erp-app.service - ERP 介接服務')],
              [1.4, line('  Loaded: loaded (/etc/systemd/system/erp-app.service; enabled)')],
              [1.4, ok('  Active: active (running) since Mon 2026-12-07 09:12:03 CST')],
              [2.2, dim('# enabled ＝ 開機會自己上班；running ＝ 現在正在跑')],
              [3.6, cmd('sudo systemctl restart erp-app')],
              [4.2, dim('# 重新啟動。sudo ＝ 這一次借用管理員的權限')],
              [5.4, cmd('sudo systemctl enable erp-app')],
              [6.0, dim('# 設定成開機自動啟動')],
            ]),
          ),
          right: winSide([
            {
              id: 'svc',
              grow: 1.15,
              node: (
                <Win title="服務" icon={<IconServer size={14} />} chip="services.msc" chipTone="lav" port="wn" portAt={0.3}>
                  <WinApp path={<><b>服務（本機）</b>　每一列是一個常駐的程式</>} foot={<>啟動類型「<b>自動</b>」＝開機會自己上班；狀態「<b>執行中</b>」＝現在正在跑</>}>
                    <DataTable
                      cols={['名稱', '狀態', '啟動類型']}
                      widths={['48%', '26%', '26%']}
                      compact
                      rows={[
                        { cells: ['ERP 介接服務', restarting ? st('正在重新啟動…', 'warn') : st('執行中', 'ok'), '自動'], tone: t.at(1.4) ? 'safe' : undefined, fresh: t.at(1.4) && !t.at(2.4) },
                        { cells: ['Print Spooler', '執行中', '自動'] },
                        { cells: ['Windows Update', '', '手動'] },
                      ]}
                    />
                  </WinApp>
                </Win>
              ),
            },
            {
              id: 'ps',
              grow: 1,
              node: winPs(
                reveal(t, [
                  [0.4, ps('Get-Service ErpApp')],
                  [1.4, line('Status   Name     DisplayName')],
                  [1.4, line('------   ----     -----------')],
                  [1.4, ok('Running  ErpApp   ERP 介接服務')],
                  [3.6, ps('Restart-Service ErpApp')],
                  [5.4, ps('Set-Service ErpApp -StartupType Automatic')],
                ]),
              ),
            },
          ]),
          nodes: names(t, 'systemd', '服務', { lx: restarting, wn: restarting }),
          links: LINKS,
          cursor: null,
        }
      },
    },

    /* ───────── 2. log ───────── */
    {
      id: 'log',
      label: 'log 在哪',
      title: '出事先看紀錄：journalctl 和事件檢視器',
      text: (
        <>
          <strong>出事的時候先翻日記：程式把發生的事記在哪裡，就去哪裡看。</strong>Linux 用 <code>journalctl</code> 看某個服務的紀錄，網站這類程式也會把 log 寫在 <code>/var/log</code> 底下；Windows 打開「事件檢視器」，再加上程式自己寫的 log 檔。
        </>
      ),
      duration: 7.2,
      scene: (t) => ({
        cols: COLS,
        left: linuxSide(
          reveal(t, [
            [0.3, cmd('journalctl -u erp-app -n 4')],
            [1.3, line('Dec 11 09:15:02 erp-srv node[812]: 同步開始')],
            [1.3, line('Dec 11 09:15:03 erp-srv node[812]: 讀取訂單 1,204 筆')],
            [1.3, hit('Dec 11 09:15:04 erp-srv node[812]: Error: 連不到資料庫（逾時）')],
            [1.3, line("Dec 11 09:15:04 erp-srv systemd[1]: erp-app.service: Failed with result 'exit-code'.")],
            [2.4, dim('# -u 只看這個服務；-n 4 只看最後 4 行')],
            [4.0, cmd('tail -n 1 /var/log/nginx/error.log')],
            [5.0, line('2026/12/11 09:15:05 [error] 920#920: *57 connect() failed (111: Connection refused) while connecting to upstream')],
            [5.6, dim('# 網站（Nginx）自己的紀錄，放在 /var/log/nginx/')],
          ]),
        ),
        right: winSide([
          {
            id: 'ev',
            grow: 1.3,
            node: (
              <Win title="事件檢視器" icon={<IconTerminal size={14} />} chip="eventvwr.msc" chipTone="lav" port="wn" portAt={0.3}>
                <WinApp path={<>事件檢視器（本機） › Windows 記錄 › <b>應用程式</b></>}>
                  <DataTable
                    cols={['層級', '日期和時間', '來源', '事件識別碼']}
                    widths={['16%', '40%', '26%', '18%']}
                    compact
                    rows={[
                      { cells: ['資訊', '2026/12/11 09:15:02', 'ErpApp', '100'] },
                      { cells: [t.at(1.3) ? st('錯誤', 'bad') : '錯誤', '2026/12/11 09:15:04', 'ErpApp', '1000'], tone: t.at(1.3) ? 'danger' : undefined, fresh: t.at(1.3) && !t.at(2.4) },
                      { cells: ['資訊', '2026/12/11 08:00:00', 'ErpApp', '100'] },
                    ]}
                  />
                  {t.at(2.4) && (
                    <Plain tone="danger">
                      點開那一筆「錯誤」：<b>連不到資料庫（逾時）</b>——和左邊 Linux 看到的是同一件事。
                    </Plain>
                  )}
                </WinApp>
              </Win>
            ),
          },
          {
            id: 'ps',
            grow: 0.75,
            node: winPs(
              reveal(t, [
                [4.0, ps('Get-Content C:\\ErpApp\\logs\\app.log -Tail 1')],
                [5.0, hit('2026-12-11 09:15:04 ERROR 連不到資料庫（逾時）')],
                [5.6, dim('# 程式自己寫的 log 檔，和 Linux 的 tail 一樣')],
              ]),
            ),
          },
        ]),
        nodes: names(t, 'journalctl、/var/log', '事件檢視器'),
        links: LINKS,
        cursor: null,
      }),
    },

    /* ───────── 3. 帳號與權限 ───────── */
    {
      id: 'account',
      label: '帳號與權限',
      title: '帳號與權限：每個程式用自己的帳號，只拿需要的權限（鑰匙）',
      text: (
        <>
          <strong>每個程式用自己的帳號，只拿工作需要的鑰匙；最大的那把不給程式用。</strong>權限最大的帳號，Linux 叫 <code>root</code>，Windows 叫 Administrator（或「本機系統」）。程式用它來跑，一被攻破整台機器就跟著淪陷。所以替程式開一個專用帳號，只給它自己資料夾的權限。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const denied = t.at(7.0)
        return {
          cols: COLS,
          left: linuxSide(
            reveal(t, [
              [0.3, dim('# 開一個專門給程式用的帳號（不能登入、沒有家目錄）')],
              [0.5, cmd('sudo useradd --system --no-create-home --shell /usr/sbin/nologin erpapp')],
              [1.6, cmd('sudo chown -R erpapp:erpapp /opt/erp-app')],
              [2.2, dim('# 程式的資料夾，交給這個帳號')],
              [2.8, dim('# 服務設定裡寫 User=erpapp，程式就用這個帳號跑')],
              [3.4, cmd('ls -l /opt/erp-app/config.yml')],
              [4.2, line('-rw------- 1 erpapp erpapp 812 Dec 11 09:00 /opt/erp-app/config.yml')],
              [4.8, dim('# rw------- ＝ 只有 erpapp 能讀寫，其他人都不行')],
              [5.8, dim('# 換成別的帳號偷看看')],
              [6.0, cmd('cat /opt/erp-app/config.yml')],
              [7.0, hit('cat: /opt/erp-app/config.yml: Permission denied')],
            ]),
          ),
          right: winSide([
            {
              id: 'logon',
              grow: 0.9,
              node: (
                <Win title="ERP 介接服務 的內容" icon={<IconServer size={14} />} chip="登入" chipTone="lav" port="wn" portAt={0.3}>
                  <WinApp path={<>服務 › ERP 介接服務 › <b>登入</b>　這個程式用誰的身分跑</>}>
                    <Kv
                      rows={[
                        { k: '○ 本機系統帳戶', v: 'LocalSystem', note: '權限最大：不用', tone: t.at(0.5) ? 'dim' : undefined },
                        { k: '● 此帳戶', v: 'NT SERVICE\\ErpApp', note: '專用帳號', tone: t.at(0.5) ? 'safe' : undefined, fresh: t.at(0.5) && !t.at(1.6) },
                      ]}
                    />
                  </WinApp>
                </Win>
              ),
            },
            {
              id: 'acl',
              grow: 1,
              node: (
                <Win title="config 內容" icon={<IconShield size={14} />} chip="安全性" chipTone="lav">
                  <WinApp path={<>C:\ErpApp\config › 內容 › <b>安全性</b></>} foot={denied ? <>Users 沒有列權限 ＝ 一般帳號打不開，跟左邊的 Permission denied 一樣</> : <>只把鑰匙給需要的人</>}>
                    <DataTable
                      cols={['群組或使用者', '權限']}
                      widths={['55%', '45%']}
                      compact
                      rows={[
                        { cells: ['NT SERVICE\\ErpApp', '讀取、寫入'], tone: t.at(3.4) ? 'safe' : undefined, fresh: t.at(3.4) && !t.at(4.8) },
                        { cells: ['Administrators', '完全控制'] },
                        { cells: ['Users', denied ? st('（沒有權限）', 'bad') : '（沒有權限）'], tone: denied ? 'danger' : undefined },
                      ]}
                    />
                  </WinApp>
                </Win>
              ),
            },
          ]),
          nodes: names(t, 'root ↔ 專用帳號', 'Administrator ↔ 專用帳號'),
          links: LINKS,
          cursor: null,
        }
      },
    },

    /* ───────── 4. 排程 ───────── */
    {
      id: 'schedule',
      label: '排程',
      title: '固定時間要做的事：cron 和工作排程器',
      text: (
        <>
          <strong>每天固定時間要做的事，交給伺服器上的鬧鐘。</strong>Linux 的鬧鐘叫 <code>cron</code>，用一行五個欄位寫「什麼時候」；Windows 的叫「工作排程器」，用畫面設定。兩邊都要記得：把執行結果寫進 log，失敗了才查得到。
        </>
      ),
      duration: 7.6,
      scene: (t) => ({
        cols: COLS,
        left: linuxSide(
          reveal(t, [
            [0.3, cmd('crontab -e')],
            [0.9, dim('# 分 時 日 月 星期   要做的事')],
            [1.4, ok('0 6 * * *  /opt/erp-app/sync.sh >> /opt/erp-app/logs/sync.log 2>&1')],
            [2.4, dim('# 0 6 * * * ＝ 每天早上 6:00（* ＝ 每一個都算）')],
            [3.4, dim('# >> … 2>&1 ＝ 把結果和錯誤都寫進 log')],
            [4.8, cmd('crontab -l')],
            [5.6, line('0 6 * * *  /opt/erp-app/sync.sh >> /opt/erp-app/logs/sync.log 2>&1')],
            [6.4, dim('# 存好了：之後每天 6:00（伺服器的時區）cron 會執行')],
          ]),
        ),
        right: winSide([
          {
            id: 'task',
            grow: 1.25,
            node: (
              <Win title="工作排程器" icon={<IconClock size={14} />} chip="taskschd.msc" chipTone="lav" port="wn" portAt={0.3}>
                <WinApp path={<><b>工作排程器程式庫</b></>} foot={<>上次執行結果 <b>0x0</b> ＝ 成功；不是 0x0 通常代表失敗（0x41301 是還在執行中），就去看 log</>}>
                  <DataTable
                    cols={['名稱', '狀態', '觸發程序', '上次執行結果']}
                    widths={['26%', '14%', '24%', '36%']}
                    compact
                    rows={[
                      { cells: ['ERP 每日同步', '就緒', '每天 06:00', '作業已順利完成。(0x0)'], tone: t.at(1.4) ? 'safe' : undefined, fresh: t.at(1.4) && !t.at(2.6) },
                      { cells: ['備份資料庫', '就緒', '每天 02:00', '作業已順利完成。(0x0)'] },
                      { cells: ['清理暫存檔', '已停用', '每週日 03:00', '—'] },
                    ]}
                  />
                  {t.at(2.4) && (
                    <Plain>
                      動作：啟動程式 <b>powershell.exe -File C:\ErpApp\sync.ps1</b>
                    </Plain>
                  )}
                </WinApp>
              </Win>
            ),
          },
          {
            id: 'ps',
            grow: 0.8,
            node: winPs(
              reveal(t, [
                [4.8, ps('Get-ScheduledTaskInfo -TaskName "ERP 每日同步"')],
                [5.6, line('LastRunTime    : 2026/12/11 上午 06:00:00')],
                [5.6, ok('LastTaskResult : 0')],
                [5.6, line('NextRunTime    : 2026/12/12 上午 06:00:00')],
              ]),
            ),
          },
        ]),
        nodes: names(t, 'cron', '工作排程器'),
        links: LINKS,
        cursor: null,
      }),
    },

    /* ───────── 5. 網站 ───────── */
    {
      id: 'web',
      label: '網站',
      title: '網站伺服器（門口的接待員）：Nginx 和 IIS',
      text: (
        <>
          <strong>網站要有人在門口接待；Linux 常請 Nginx，Windows 常請 IIS。</strong>它們做的事一樣：守著 80、443 號門，處理 HTTPS 憑證，把請求交給後面的程式。Linux 改完設定先用 <code>nginx -t</code> 檢查有沒有寫錯，再重新載入；Windows 在「IIS 管理員」裡設定「繫結」——哪個名字、哪扇門要交給這個網站。
        </>
      ),
      duration: 7.8,
      scene: (t) => ({
        cols: COLS,
        left: linuxSide(
          reveal(t, [
            [0.3, cmd('cat /etc/nginx/sites-enabled/erp')],
            [0.9, line('server {')],
            [0.9, line('  listen 443 ssl;')],
            [0.9, line('  server_name erp.customer.com;')],
            [0.9, line('  ssl_certificate /etc/nginx/certs/erp.crt;')],
            [0.9, line('  ssl_certificate_key /etc/nginx/certs/erp.key;')],
            [0.9, line('  location / { proxy_pass http://127.0.0.1:8080; }')],
            [0.9, line('}')],
            [2.6, cmd('sudo nginx -t')],
            [3.4, ok('nginx: the configuration file /etc/nginx/nginx.conf syntax is ok')],
            [3.4, ok('nginx: configuration file /etc/nginx/nginx.conf test is successful')],
            [4.2, dim('# 先檢查有沒有寫錯，再重新載入：網站不會中斷')],
            [5.2, cmd('sudo systemctl reload nginx')],
          ]),
        ),
        right: winSide([
          {
            id: 'iis',
            node: (
              <Win title="IIS 管理員" icon={<IconServer size={14} />} chip="inetmgr" chipTone="lav" port="wn" portAt={0.3}>
                <WinApp path={<>ERP-SRV › 站台 › ERP › <b>站台繫結</b></>} foot={<>繫結 ＝「哪個名字、哪扇門」的訪客，交給這個網站接待</>}>
                  <DataTable
                    cols={['類型', '主機名稱', '連接埠', '憑證']}
                    widths={['14%', '38%', '16%', '32%']}
                    compact
                    rows={[
                      { cells: ['http', 'erp.customer.com', '80', '—'] },
                      { cells: ['https', 'erp.customer.com', '443', 'erp.customer.com'], tone: t.at(1.0) ? 'safe' : undefined, fresh: t.at(1.0) && !t.at(2.4) },
                    ]}
                  />
                  <Kv
                    rows={[
                      { k: '網站的檔案', v: 'C:\\inetpub\\erp' },
                      { k: '應用程式集區', v: 'ErpPool', note: t.at(5.2) ? '已重新啟動' : '執行中', tone: t.at(5.2) ? 'safe' : undefined, fresh: t.at(5.2) && !t.at(6.4) },
                    ]}
                  />
                  {t.at(2.4) && <Plain>應用程式集區：IIS 替網站開的「工作間」，網站的程式在裡面跑；卡住時「回收」（重新啟動）它就好，不用重開整台機器。</Plain>}
                </WinApp>
              </Win>
            ),
          },
        ]),
        nodes: names(t, 'Nginx', 'IIS', { lx: t.at(5.2) && !t.at(6.0) }),
        links: LINKS,
        cursor: null,
      }),
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('infra-server', {
      nodes: { linux: { tone: 'safe' }, win: {} },
      links: [],
    }),
  ],
}
