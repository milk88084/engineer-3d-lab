import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconDatabase, IconUser } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import type { UrlPart } from '../../real/Browser'
import { Checks } from '../../real/ops'
import type { CheckItem, LogLine } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import { answerBeat } from '../interview/beat'
import { CodeWin, ConsolePage, LogWin, OpsBrowser, Settings, TermWin } from './kit'
import type { SettingRow } from './kit'
import { cmd, dim, hit, line, mark, ok, reveal, step } from './lines'

/* ═══════════════════════════════════════════════════════════════
   最小權限與網路隔離
   資料庫開在公網 → 被掃到、日夜被試密碼 →
   收進內網，防火牆只讓 API 伺服器連 → 帳號也只給需要的權限。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.24, 0.36]

const CAST: SceneNode[] = [
  { id: 'api', kind: 'server', name: 'API 伺服器', at: [0.3, 0.14], info: '你的 API 伺服器：唯一真的需要連資料庫的程式。' },
  { id: 'evil', kind: 'evil', name: '掃描程式', at: [0.8, 0.3], info: '在網路上到處掃描的程式：找開著的資料庫連接埠，找到就開始猜密碼。' },
  { id: 'fw', kind: 'shield', name: '防火牆', at: [0.74, 0.74], info: '防火牆：只放行規則允許的連線。這裡的規則是「只有 API 伺服器能連 5432」。' },
  { id: 'db', kind: 'database', name: 'report-db', at: [0.3, 0.8], info: '存客戶與訂單的資料庫。它只該讓需要它的程式連得到。' },
]

const CONSOLE_URL: UrlPart[] = [
  ['console.cloud.example', 'host'],
  ['/databases/report-db', 'path'],
]
const SIDE = ['總覽', '資料庫', '網路與防火牆', '帳號與權限', '帳單']

/* ───────── 主控台上的設定 ───────── */
const PUBLIC: SettingRow[] = [
  { k: '執行個體', v: 'report-db（PostgreSQL 16）' },
  { k: '公開 IP', v: '34.80.12.7', tone: 'danger', note: '對外公開' },
  { k: '連接埠', v: '5432' },
  { k: '防火牆規則', v: '允許 0.0.0.0/0 → 5432', tone: 'danger', note: '＝任何人' },
  { k: '怎麼管理', v: '從自己的電腦直接連', tone: 'warn', note: '當初圖方便' },
]
const PRIVATE: SettingRow[] = [
  { k: '執行個體', v: 'report-db（PostgreSQL 16）' },
  { k: '公開 IP', v: '無', tone: 'safe', note: '已移除', fresh: true },
  { k: '內網 IP', v: '10.0.2.15', tone: 'safe', fresh: true },
  { k: '防火牆規則', v: '只允許 api-server（10.0.1.5）→ 5432', tone: 'safe', note: '只有它', fresh: true },
  { k: '怎麼管理', v: '先連 VPN／跳板機', tone: 'safe', fresh: true },
]

function consoleWin(rows: SettingRow[]) {
  return (
    <OpsBrowser tab="report-db · 雲端主控台" site="cloud" url={CONSOLE_URL} port="console" portY={0.42}>
      <ConsolePage crumb="資料庫 › report-db › 連線設定" side={SIDE} on="網路與防火牆" title="report-db · 連線設定" sub="誰可以從哪裡連到這個資料庫">
        <Settings rows={rows} title="網路" />
      </ConsolePage>
    </OpsBrowser>
  )
}

/** 「誰連得到資料庫」：after = 改成內網之後 */
function reachWin(after: boolean, fresh = false) {
  const items: CheckItem[] = after
    ? [
        { id: 'api', label: 'API 伺服器', desc: '它真的需要查資料', state: 'ok', note: '連得到' },
        { id: 'me', label: '你的電腦', desc: '要管理時，先連 VPN 或跳板機', state: 'warn', note: '先連 VPN' },
        { id: 'any', label: '網路上的任何人', desc: '沒有公開 IP，防火牆也不放行', state: 'ok', note: fresh ? '連不到了' : '連不到' },
      ]
    : [
        { id: 'api', label: 'API 伺服器', desc: '它真的需要查資料', state: 'ok', note: '連得到' },
        { id: 'me', label: '你的電腦', desc: '方便管理——但規則不是只寫給你', state: 'warn', note: '連得到' },
        { id: 'any', label: '網路上的任何人', desc: '0.0.0.0/0 的意思就是「所有人」', state: 'bad', note: '也連得到！' },
      ]
  return (
    <Win title="誰連得到資料庫" icon={<IconUser size={14} />} chip={after ? '只走內網' : '開在公網'} chipTone={after ? 'green' : 'pink'} port="reach" portAt={0.3}>
      <div className="dp-pad">
        <Checks items={items} compact />
      </div>
    </Win>
  )
}

const left = (id: string, node: ReactNode) => <Stack items={[{ id, node }]} />
const right = (items: ColumnItem[]) => <Column items={items} />

const BASE_LINKS: CanvasLink[] = [{ from: 'api', to: 'db' }]

const ATTEMPTS: LogLine[] = [
  { ts: '02:13:07', lv: 'ERROR', text: 'postgres 密碼錯誤 · 來自 185.220.101.4' },
  { ts: '02:13:07', lv: 'ERROR', text: 'admin 密碼錯誤 · 來自 185.220.101.4' },
  { ts: '02:13:08', lv: 'ERROR', text: 'postgres 密碼錯誤 · 來自 45.155.205.9' },
  { ts: '02:13:08', lv: 'ERROR', text: 'root 帳號不存在 · 來自 45.155.205.9' },
  { ts: '02:13:09', lv: 'ERROR', text: 'postgres 密碼錯誤 · 來自 103.99.0.122' },
  { ts: '02:13:09', lv: 'ERROR', text: 'postgres 密碼錯誤 · 來自 185.220.101.4' },
  { ts: '02:13:10', lv: 'WARN', text: '過去 24 小時：48,912 次登入失敗', tone: 'warn' },
]

export const deployNetwork: SimLessonData = {
  id: 'deploy-network',
  title: '最小權限與網路隔離',
  cast: CAST,
  next: nextStop('deploy-network'),
  beats: [
    /* ───────── 1. 開在公網 ───────── */
    {
      id: 'public',
      label: '開在公網',
      title: '資料庫有公開 IP：大門開在大馬路上',
      text: (
        <>
          <strong>資料庫有公開 IP，等於大門直接開在大馬路上。</strong>當初是為了方便：在自己電腦上就能直接連進去管理。但防火牆寫的是 <code>0.0.0.0/0</code>——意思是「任何人」，不是只有你。真正需要連資料庫的，其實只有 API 伺服器。
        </>
      ),
      duration: 7.2,
      scene: (t) => ({
        cols: COLS,
        left: left(
          'console',
          consoleWin(PUBLIC.map((r, i) => ({ ...r, tone: t.at(2.4 + i * 0.3) ? r.tone : undefined, note: t.at(2.4 + i * 0.3) ? r.note : undefined }))),
        ),
        right: right([{ id: 'reach', node: reachWin(false) }]),
        nodes: {
          api: { busy: t.at(0.6) && !t.at(1.6) },
          db: { tone: t.at(4.4) ? 'danger' : 'idle', badge: t.at(4.4) ? { text: '公開 IP：34.80.12.7', tone: 'pink' } : null },
          evil: { tone: t.at(5.6) ? 'danger' : 'idle', badge: t.at(5.6) ? { text: '也連得到', tone: 'pink' } : null },
        },
        links: [...BASE_LINKS, { from: 'db', to: 'console', kind: 'zoom' }],
        flows: [
          { id: 'q', from: 'api', to: 'db', token: 'request', label: 'SQL 查詢', start: 0.6, end: 1.4 },
          { id: 'r', from: 'db', to: 'api', token: 'response', label: '資料', start: 1.6, end: 2.2 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 2. 被掃描、被試密碼 ───────── */
    {
      id: 'brute',
      label: '被試密碼',
      title: '開在網路上，就一定會被找到、被一直試密碼',
      text: (
        <>
          <strong>開在網路上的資料庫，一定會被找到，然後被不停地試密碼。</strong>掃描程式會一段一段掃過所有 IP，看到 5432 開著就開始猜帳號密碼，日夜不停。密碼再強也是每天在挨打；只要猜中一次、或資料庫本身有漏洞，資料就整包出去。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const found = t.at(1.8)
        const trying = t.at(3.2)
        return {
          cols: COLS,
          left: left(
            'atk',
            <TermWin
              title="掃描程式"
              chip="攻擊者的主機"
              chipTone="pink"
              portSide="right"
              port="scanner"
              portAt={0.3}
              lines={reveal(t, [
                [0.2, cmd('scan 34.80.0.0/16 --port 5432')],
                [0.6, dim('掃描 65,536 個位址…')],
                [1.8, hit('34.80.12.7:5432   open   PostgreSQL')],
                [2.6, cmd('try-login 34.80.12.7 --user postgres --list common-passwords.txt')],
                [
                  trying ? 0 : 99,
                  line(
                    `嘗試中… ${step(t, [
                      [0, '120'],
                      [4.0, '1,840'],
                      [5.0, '4,410'],
                      [6.0, '7,962'],
                    ])} / 10,000`,
                  ),
                ],
              ])}
            />,
          ),
          right: right([
            { id: 'reach', grow: 0.85, node: reachWin(false) },
            {
              id: 'log',
              grow: 1,
              node: <LogWin title="資料庫 log" chip="report-db" lines={ATTEMPTS.filter((_, i) => t.at(3.4 + i * 0.5))} empty="（還沒有任何紀錄）" port="dblog" portAt={0.3} />,
            },
          ]),
          nodes: {
            api: {},
            evil: { busy: t.at(0.2) && !found, tone: found ? 'danger' : 'idle', badge: trying ? { text: '不停在試登入', tone: 'pink' } : found ? { text: '找到開著的 5432', tone: 'pink' } : null },
            db: { tone: 'danger', busy: trying, badge: t.at(6.4) ? { text: '日夜在挨打', tone: 'pink' } : { text: '公開 IP：34.80.12.7', tone: 'pink' } },
          },
          links: [...BASE_LINKS, { from: 'evil', to: 'db' }, { from: 'evil', to: 'scanner', kind: 'zoom' }, { from: 'db', to: 'dblog', kind: 'zoom' }],
          flows: [
            { id: 's', from: 'evil', to: 'db', token: 'malicious', label: '5432 開著嗎？', start: 0.9, end: 1.8 },
            ...[0, 1, 2, 3, 4].map((i) => ({ id: `b${i}`, from: 'evil', to: 'db', token: 'malicious' as const, label: i === 0 ? '猜密碼' : undefined, start: 3.2 + i * 0.9, end: 3.9 + i * 0.9 })),
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 只走內網 ───────── */
    {
      id: 'private',
      label: '只走內網',
      title: '收進內網：只讓需要它的程式連得到',
      text: (
        <>
          <strong>把資料庫收進內網，只讓真正需要它的程式連得到。</strong>拿掉公開 IP，防火牆只允許 <strong>API 伺服器</strong>連 5432；自己要管理時，先連 VPN 或跳板機再進去。攻擊者連門都看不到——掃描直接逾時，連猜密碼的機會都沒有。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const fixed = t.at(1.2)
        const blocked = t.at(4.6)
        return {
          cols: COLS,
          left: left(
            'console',
            consoleWin(fixed ? PRIVATE : PUBLIC),
          ),
          right: right([
            { id: 'reach', grow: 1, node: reachWin(fixed, fixed) },
            {
              id: 'atk',
              grow: 0.75,
              node: (
                <TermWin
                  title="掃描程式"
                  chip="攻擊者的主機"
                  chipTone="pink"
                  port="scanner"
                  portAt={0.3}
                  lines={reveal(t, [
                    [3.2, cmd('try-login 34.80.12.7 --user postgres')],
                    [4.6, dim('connect 34.80.12.7:5432 … timed out')],
                    [5.6, ok('（這個位址已經沒有資料庫了）')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            api: { tone: 'safe' },
            fw: { tone: fixed ? 'safe' : 'idle', busy: t.at(3.4) && !blocked, badge: blocked ? { text: '擋下：不在允許清單', tone: 'green' } : fixed ? { text: '只放行 API 伺服器', tone: 'green' } : null },
            evil: { tone: blocked ? 'warn' : 'idle', badge: blocked ? { text: '連線逾時', tone: 'yellow' } : null },
            db: { tone: fixed ? 'safe' : 'danger', badge: fixed ? { text: '內網 10.0.2.15', tone: 'green' } : { text: '公開 IP：34.80.12.7', tone: 'pink' } },
          },
          links: [...BASE_LINKS, { from: 'fw', to: 'db' }, { from: 'db', to: 'console', kind: 'zoom' }],
          flows: [
            { id: 'q', from: 'api', to: 'db', token: 'safe', label: '內網連線', start: 1.8, end: 2.6 },
            { id: 'x', from: 'evil', to: 'fw', token: 'malicious', label: '連 5432', start: 3.4, end: 4.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 帳號權限最小化 ───────── */
    {
      id: 'least',
      label: '權限最小化',
      title: '每個帳號，只給它工作需要的權限',
      text: (
        <>
          <strong>每個帳號只給它工作需要的權限，出事時損害才有上限。</strong>API 用的帳號能讀寫訂單，但不能刪表、不能開新帳號；報表只給唯讀；管理帳號只在人維護時用，不放進任何程式。就算 API 被{' '}
          <Link className="dp-link" to="/learn/sqli">
            SQL Injection
          </Link>{' '}
          打穿，攻擊者也只拿到 app_user 的權限——刪表會被拒絕（但 app_user 本來能讀寫的資料，一樣讀得到、改得到）。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const hot = (n: number[]) => (t.at(0.4) ? n : [])
        const row = t.at(3.4) ? 2 : t.at(2.2) ? 1 : t.at(0.8) ? 0 : -1
        const attack = t.at(4.8)
        const denied = t.at(5.8)
        return {
          cols: COLS,
          left: left(
            'sql',
            <CodeWin
              title="roles.sql"
              chip="資料庫的帳號設定"
              chipTone="lav"
              lang="sql"
              port="roles"
              rows={[
                { text: '-- API 伺服器用：只能讀寫它需要的表', tone: 'dimmed' },
                { text: "CREATE ROLE app_user LOGIN PASSWORD '…';", tone: row === 0 ? 'active' : undefined },
                { text: 'GRANT SELECT, INSERT, UPDATE', tone: row === 0 ? 'active' : undefined, marks: hot([0]).length ? [mark('SELECT, INSERT, UPDATE', 'safe')] : undefined },
                { text: '  ON orders, customers TO app_user;', tone: row === 0 ? 'active' : undefined },
                { text: '' },
                { text: '-- 報表用：只能讀', tone: 'dimmed' },
                { text: "CREATE ROLE report_reader LOGIN PASSWORD '…';", tone: row === 1 ? 'active' : undefined },
                { text: 'GRANT SELECT ON orders TO report_reader;', tone: row === 1 ? 'active' : undefined, marks: row >= 1 ? [mark('SELECT', 'safe')] : undefined },
                { text: '' },
                { text: '-- 管理帳號 postgres：只有人在維護時用，', tone: row === 2 ? 'active' : 'dimmed' },
                { text: '-- 不放進任何程式的設定裡', tone: row === 2 ? 'active' : 'dimmed' },
              ]}
              foot={<>沒有 GRANT 的資料表權限，這個帳號就用不到</>}
            />,
          ),
          right: right([
            {
              id: 'acct',
              grow: 0.62,
              node: (
                <Win title="帳號與權限" icon={<IconDatabase size={14} />} chip="report-db" chipTone="lav">
                  <DataTable
                    cols={['帳號', '誰在用', '能做什麼']}
                    widths={['31%', '27%', '42%']}
                    rows={[
                      { cells: ['app_user', 'API 伺服器', '讀、寫訂單和客戶'], tone: attack ? 'danger' : undefined, fresh: row === 0 },
                      { cells: ['report_reader', '報表', '只能讀訂單'], fresh: row === 1 },
                      { cells: ['postgres', '維護的人', '全部（不放進程式）'], fresh: row === 2 },
                    ]}
                    compact
                  />
                </Win>
              ),
            },
            {
              id: 'psql',
              grow: 1,
              node: (
                <TermWin
                  title="如果 API 被打穿"
                  chip="以 app_user 身分執行"
                  chipTone="pink"
                  port="psql"
                  portAt={0.3}
                  caret={false}
                  lines={reveal(t, [
                    [attack ? 0 : 99, dim('-- 攻擊者透過 SQL Injection 送進來的指令')],
                    [attack ? 0 : 99, hit('> DROP TABLE customers;')],
                    [denied ? 0 : 99, ok('ERROR:  must be owner of table customers')],
                    [6.6, hit('> CREATE ROLE evil SUPERUSER;')],
                    [7.4, ok('ERROR:  permission denied to create role')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            api: { tone: attack ? 'danger' : 'safe', badge: attack ? { text: '被打穿了', tone: 'pink' } : { text: '用 app_user 連線', tone: 'lav' } },
            fw: { tone: 'safe' },
            db: { tone: denied ? 'safe' : 'idle', busy: attack && !denied, badge: denied ? { text: '權限不足：拒絕', tone: 'green' } : null },
          },
          links: [...BASE_LINKS, { from: 'fw', to: 'db' }, { from: 'db', to: 'roles', kind: 'zoom' }],
          flows: [
            { id: 'd', from: 'api', to: 'db', token: 'malicious', label: 'DROP TABLE customers', start: 4.9, end: 5.7 },
            { id: 'n', from: 'db', to: 'api', token: 'empty', label: '拒絕', start: 5.9, end: 6.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 面試這樣答 ───────── */
    answerBeat('deploy-network', {
      nodes: { api: { tone: 'safe' }, fw: { tone: 'safe' }, db: { tone: 'safe' } },
      links: [...BASE_LINKS, { from: 'fw', to: 'db' }],
    }),
  ],
}
