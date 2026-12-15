import type { ReactNode } from 'react'
import { IconDoc, IconLock, IconServer } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Browser } from '../../real/Browser'
import type { UrlPart } from '../../real/Browser'
import { Checks, EditorWin, Kv, Logs } from '../../real/ops'
import type { CheckItem, KvRow, LogLine } from '../../real/ops'
import { Raw, Win } from '../../real/panels'
import type { CodeRow, TermLine } from '../../real/panels'
import { Column } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { ProfilePage, TermWin } from './wire'

/* ═══════════════════════════════════════════════════════════════
   傳輸加密與 log
   同一份個人資料，走過兩個容易外洩的地方：
     路上——沒加密的連線，同一個 Wi-Fi 的人都看得到（→ HTTPS）
     log ——連線加密了，到了伺服器卻整包寫進 log（→ 只記必要欄位、遮蔽）
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.2, 0.4]

const CAST: SceneNode[] = [
  { id: 'server', kind: 'server', name: 'member.example', at: [0.62, 0.22], info: '會員中心的伺服器：收到表單、存進資料庫，順手寫一筆 log。' },
  { id: 'evil', kind: 'evil', name: '同一個 Wi-Fi 的人', at: [0.3, 0.74], info: '咖啡店裡連同一個 Wi-Fi 的人。沒加密的連線，經過的內容他都看得到。' },
  { id: 'logs', kind: 'doc', name: 'log 檔', at: [0.76, 0.76], info: 'log：伺服器寫下的工作紀錄，查問題用。它會被送到 log 平台、被很多人看、保存很久。' },
  { id: 'reader', kind: 'person', name: '看得到 log 的人', at: [0.2, 0.76], info: '工程師、外包廠商、log 平台……看得到 log 的人，通常比看得到資料庫的人多。' },
]

const HTTP_URL: UrlPart[] = [
  ['http://', 'danger'],
  ['member.example', 'host'],
  ['/profile', 'path'],
]
const HTTPS_URL: UrlPart[] = [
  ['https://', 'safe'],
  ['member.example', 'host'],
  ['/profile', 'path'],
]

const PROFILE = { name: '王小明', phone: '0912-345-678', idno: 'A123456789' }
const SESSION = 'session=8f2a1c9d…'
const REQUEST = `POST /profile HTTP/1.1\nHost: member.example\nCookie: ${SESSION}\n\nname=${PROFILE.name}&phone=${PROFILE.phone}\n&id=${PROFILE.idno}`
const REQ_MARKS = [
  { text: SESSION, tone: 'danger' as const },
  { text: PROFILE.phone, tone: 'danger' as const },
  { text: PROFILE.idno, tone: 'danger' as const },
]

/* ───────── 共用的版面 ───────── */

function upto<T>(t: Timeline, list: [number, T][]): T[] {
  return list.filter(([s]) => t.at(s)).map(([, x]) => x)
}

interface BrowserState {
  https: boolean
  /** 鎖頭剛變綠 */
  fresh?: boolean
  loading?: boolean
  pressed?: boolean
  saving?: boolean
  saved?: boolean
}

function browser(b: BrowserState): ReactNode {
  return (
    <Browser
      who="victim"
      owner="王小明的瀏覽器 · 咖啡店 Wi-Fi"
      tab="個人資料 - 喵喵會員中心"
      site="app"
      lock={b.https ? (b.fresh ? 'fresh' : 'on') : 'off'}
      url={b.https ? HTTPS_URL : HTTP_URL}
      loading={b.loading}
      portY={0.42}
    >
      <ProfilePage data={PROFILE} pressed={b.pressed} saving={b.saving} toast={b.saved ? { text: '已儲存', tone: 'safe' } : null} />
    </Browser>
  )
}

/** 同一個 Wi-Fi 的人：把經過的封包印出來 */
function sniffer(lines: TermLine[]): ReactNode {
  return (
    <TermWin
      title="封包監聽"
      chip="同一個 Wi-Fi 的人"
      chipTone="pink"
      port="sniff"
      portSide="right"
      portAt={0.35}
      lines={[
        {
          text: (
            <>
              capture --iface wlan0 <span className="wr-hex"># 咖啡店的 Wi-Fi</span>
            </>
          ),
          kind: 'cmd',
        },
        ...lines,
      ]}
    />
  )
}

/** 伺服器收到（解密後）的請求 */
function received(show: boolean, label: ReactNode): ReactNode {
  return (
    <Win title="伺服器收到的請求" icon={<IconServer size={14} />} chip="member.example" chipTone="green" port="srv" portAt={0.3}>
      <div className="wr-adv">
        <p>{label}</p>
        {show ? <Raw text={REQUEST} marks={REQ_MARKS} /> : <p className="muted">等待請求…</p>}
      </div>
    </Win>
  )
}

function layout(left: ColumnItem[], right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left: <Column items={left} />, right: <Column items={right} /> }
}

/** 游標：移到「儲存」→ 按下去 */
function clickSave(t: Timeline, move: number, press: number): CursorSpec | null {
  if (t.at(press + 0.5)) return { to: 'victim:save', hide: true }
  if (t.at(move)) return { to: 'victim:save', press: t.at(press) }
  return { to: 'victim:view' }
}

/* ───────── 伺服器的程式與 log ───────── */

const CODE_BAD: CodeRow[] = [
  { text: `app.post('/profile', auth, async (req, res) => {` },
  { text: `  logger.info('update profile', req.headers, req.body)`, marks: [{ text: 'req.headers, req.body', tone: 'danger' }] },
  { text: `  await db.users.update(req.user.id, req.body)` },
  { text: `  res.json({ ok: true })` },
  { text: `})` },
]

const CODE_GOOD: CodeRow[] = [
  { text: `app.post('/profile', auth, async (req, res) => {` },
  { text: `  logger.info('update profile', req.headers, req.body)`, tone: 'del' },
  { text: `  await db.users.update(req.user.id, req.body)` },
  { text: `  logger.info('update profile', {`, tone: 'add' },
  { text: `    reqId: req.id, userId: req.user.id, status: 200,`, tone: 'add', marks: [{ text: 'reqId: req.id', tone: 'safe' }] },
  { text: `    phone: mask(req.body.phone), // 0912-***-678`, tone: 'add', marks: [{ text: 'mask(req.body.phone)', tone: 'safe' }] },
  { text: `  })`, tone: 'add' },
  { text: `  res.json({ ok: true })` },
  { text: `})` },
]

function codeWin(rows: CodeRow[], active: number | null, chip: string, chipTone: 'pink' | 'green'): ColumnItem {
  return {
    id: 'code',
    grow: 1.25,
    node: (
      <EditorWin
        title="server.js"
        chip={chip}
        chipTone={chipTone}
        files={[{ name: 'server.js' }]}
        active="server.js"
        rows={rows.map((r, i) => (i === active ? { ...r, tone: r.tone ?? 'active' } : r))}
        port="code"
        portAt={0.3}
      />
    ),
  }
}

function logWin(lines: LogLine[], chip: ReactNode): ColumnItem {
  return {
    id: 'logwin',
    grow: 0.85,
    node: (
      <Win dark title="logs/app.log → log 平台" icon={<IconDoc size={14} />} chip={chip} chipTone="lav" port="logwin" portAt={0.45}>
        <Logs lines={lines} />
      </Win>
    ),
  }
}

const OLD_LOG: LogLine = { ts: '10:41:55', lv: 'INFO', text: 'GET /profile 200 12ms' }

const LINKS_NET: CanvasLink[] = [
  { from: 'victim', to: 'server' },
  { from: 'evil', to: 'sniff', kind: 'zoom' },
  { from: 'server', to: 'srv', kind: 'zoom' },
]
const LINKS_LOG: CanvasLink[] = [
  { from: 'victim', to: 'server' },
  { from: 'server', to: 'logs' },
  { from: 'logs', to: 'reader' },
  { from: 'server', to: 'code', kind: 'zoom' },
  { from: 'logs', to: 'logwin', kind: 'zoom' },
]

export const deployHttpsLog: SimLessonData = {
  id: 'deploy-https-log',
  title: '傳輸加密與 log',
  cast: CAST,
  next: nextStop('deploy-https-log'),
  beats: [
    /* ───────── 1. HTTP：明文 ───────── */
    {
      id: 'http',
      label: 'HTTP 明文',
      title: '沒加密的連線：路上的人看得一清二楚',
      text: (
        <>
          <strong>沒加密的連線像寄明信片：路上經手的人都看得到內容。</strong>王小明在咖啡店連公共 Wi-Fi，打開 <code>http://</code> 開頭的會員中心改資料。按下儲存，表單以<strong>明文</strong>送出——同一個 Wi-Fi 上有心攔封包的人，能看到和伺服器收到的一模一樣的內容：手機、身分證字號都在裡面。連 cookie 都被看到，通常拿去就能冒用他的登入。
        </>
      ),
      duration: 7.2,
      scene: (t) => {
        const press = 1.4
        const arrived = t.at(2.8)
        return {
          ...layout(
            [
              { id: 'bw', grow: 1.25, node: browser({ https: false, pressed: t.at(press) && !t.at(press + 0.2), saving: t.at(press + 0.1) && !t.at(3.6), saved: t.at(3.6) }) },
              {
                id: 'sniff',
                grow: 0.8,
                node: sniffer(
                  upto(t, [
                    [2.5, { text: 'POST http://member.example/profile' }],
                    [2.8, { text: `Cookie: ${SESSION}`, kind: 'hit' as const }],
                    [3.1, { text: `name=${PROFILE.name} phone=${PROFILE.phone} id=${PROFILE.idno}`, kind: 'hit' as const }],
                  ]),
                ),
              },
            ],
            [{ id: 'srv', node: received(arrived, '伺服器收到的，和路上被看到的一模一樣：') }],
          ),
          nodes: {
            server: { busy: arrived && !t.at(3.3) },
            evil: { tone: t.at(3.2) ? 'danger' : 'idle', busy: t.at(1.5) && !t.at(2.5), badge: t.at(3.2) ? { text: '全部看得到', tone: 'pink' } : null },
          },
          links: LINKS_NET,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'POST /profile（明文）', start: press + 0.1, end: 2.8 },
            { id: 'copy', from: 'victim', to: 'evil', token: 'malicious', label: '路上被看到', start: press + 0.1, end: 2.5 },
            { id: 'res', from: 'server', to: 'victim', token: 'response', label: '200 已儲存', start: 3.1, end: 3.6 },
          ],
          cursor: clickSave(t, 0.3, press),
        }
      },
    },

    /* ───────── 2. HTTPS / TLS ───────── */
    {
      id: 'https',
      label: 'HTTPS／TLS',
      title: 'HTTPS：路上的人只拿到亂碼',
      text: (
        <>
          <strong>HTTPS 把內容封進信封：路上的人只知道寄到哪個網站，看不到裡面寫什麼。</strong>連線一開始，瀏覽器先用憑證（網站的身分證）確認對方真的是這個網站，再用 TLS 和它談好一把只有雙方知道的鑰匙，之後的內容全部加密。實務上憑證交給<strong>反向代理或雲端平台</strong>自動申請、續期；HTTP 一律轉到 HTTPS，再開 <strong>HSTS</strong>，讓瀏覽器在期限內自動直接走 HTTPS。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const redirected = t.at(1.7)
        const press = 2.9
        const arrived = t.at(4.2)
        const kv: KvRow[] = [
          { k: 'HTTP → HTTPS', v: '301 自動轉址', tone: t.at(1.1) ? 'safe' : undefined, fresh: t.at(1.1) && !t.at(2.2), note: t.at(1.1) ? '✓' : undefined },
          { k: '憑證', v: '平台自動申請、自動續期', tone: redirected ? 'safe' : undefined, note: redirected ? '✓' : undefined },
          { k: 'HSTS', v: 'max-age=31536000', tone: t.at(5.6) ? 'safe' : undefined, fresh: t.at(5.6) && !t.at(6.8), note: t.at(5.6) ? '期限內只走 HTTPS' : undefined },
        ]
        return {
          ...layout(
            [
              {
                id: 'bw',
                grow: 1.25,
                node: browser({ https: redirected, fresh: redirected && !t.at(3.2), loading: t.at(0.3) && !redirected, pressed: t.at(press) && !t.at(press + 0.2), saving: t.at(press + 0.1) && !t.at(4.9), saved: t.at(4.9) }),
              },
              {
                id: 'sniff',
                grow: 0.8,
                node: sniffer(
                  upto(t, [
                    [3.8, { text: 'TLS 1.3 → member.example:443' }],
                    [4.0, { text: <span className="wr-hex">17 03 03 01 a2 8f 3c d1 9e 44 0b 7e c2 5a e1 90 3f 6d 21 c8 0e b4 77 19 …</span> }],
                    [4.5, { text: '看得到：連到哪個網站　看不到：路徑、cookie、表單內容', kind: 'dim' as const }],
                  ]),
                ),
              },
            ],
            [
              {
                id: 'srv',
                grow: 1.2,
                node: received(
                  arrived,
                  <>
                    只有兩端看得到內容：伺服器<strong>解密後</strong>收到的是——
                  </>,
                ),
              },
              {
                id: 'tls',
                grow: 0.62,
                node: (
                  <Win title="HTTPS 設定" icon={<IconLock size={14} />} chip="反向代理／平台" chipTone="green">
                    <Kv rows={kv} />
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            server: { busy: (t.at(0.5) && !t.at(1.1)) || (arrived && !t.at(4.6)), tone: t.at(5.6) ? 'safe' : 'idle' },
            evil: { busy: t.at(3.0) && !t.at(3.8), badge: t.at(4.3) ? { text: '只拿到亂碼', tone: 'yellow' } : null },
          },
          links: LINKS_NET,
          flows: [
            { id: 'get', from: 'victim', to: 'server', token: 'request', label: 'GET http://…', start: 0.35, end: 0.9 },
            { id: '301', from: 'server', to: 'victim', token: 'response', label: '301 → https://', start: 1.05, end: 1.6 },
            { id: 'req', from: 'victim', to: 'server', token: 'safe', label: '加密的內容', start: press + 0.1, end: 4.2 },
            { id: 'copy', from: 'victim', to: 'evil', token: 'safe', label: '只拿到亂碼', start: press + 0.1, end: 3.8 },
            { id: 'res', from: 'server', to: 'victim', token: 'response', label: '200 已儲存', start: 4.4, end: 4.9 },
          ],
          cursor: clickSave(t, 2.0, press),
        }
      },
    },

    /* ───────── 3. log 寫進客戶資料 ───────── */
    {
      id: 'log',
      label: 'log 寫進個資',
      title: '到了伺服器，卻整包寫進 log',
      text: (
        <>
          <strong>連線加密了，資料到了伺服器，卻被原封不動寫進 log。</strong>為了方便查問題，程式把整個請求印出來：cookie、手機、身分證字號全在裡面。log 會被送到 log 平台、給工程師和外包查問題、保存好幾個月——看得到 log 的人，通常比看得到資料庫的人多得多。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const press = 0.9
        const run = t.at(1.9)
        return {
          ...layout(
            [{ id: 'bw', node: browser({ https: true, pressed: t.at(press) && !t.at(press + 0.2), saving: t.at(press + 0.1) && !t.at(2.6), saved: t.at(2.6) }) }],
            [
              codeWin(CODE_BAD, run && !t.at(3.0) ? 1 : t.at(3.0) ? 2 : null, '個資整包進 log', 'pink'),
              logWin(
                [
                  OLD_LOG,
                  ...upto(t, [
                    [2.7, { ts: '10:42:07', lv: 'INFO' as const, text: 'update profile', fresh: true }],
                    [2.9, { text: `  cookie: ${SESSION}`, tone: 'danger' as const }],
                    [3.1, { text: `  body: name=${PROFILE.name} phone=${PROFILE.phone}`, tone: 'danger' as const }],
                    [3.3, { text: `        id=${PROFILE.idno}`, tone: 'danger' as const }],
                  ]),
                ],
                t.at(5.4) ? '已送到 log 平台' : '伺服器上',
              ),
            ],
          ),
          nodes: {
            server: { busy: t.at(1.8) && !t.at(2.8) },
            logs: { tone: t.at(3.4) ? 'danger' : 'idle', busy: t.at(2.2) && !t.at(2.8), badge: t.at(3.6) ? { text: 'cookie＋個資', tone: 'pink' } : null },
            reader: { tone: t.at(5.8) ? 'warn' : 'idle', badge: t.at(5.8) ? { text: '一堆人看得到', tone: 'yellow' } : null },
          },
          links: LINKS_LOG,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'safe', label: 'HTTPS（加密）', start: press + 0.1, end: 1.8 },
            { id: 'log', from: 'server', to: 'logs', token: 'file', label: '整包寫進 log', start: 2.1, end: 2.7 },
            { id: 'ship', from: 'logs', to: 'reader', token: 'file', label: '送到 log 平台', start: 4.6, end: 5.4 },
          ],
          cursor: clickSave(t, 0.2, press),
        }
      },
    },

    /* ───────── 4. 只記必要欄位、遮蔽個資 ───────── */
    {
      id: 'mask',
      label: '只記必要的',
      title: 'log 只留查問題用得到的，敏感的遮掉',
      text: (
        <>
          <strong>log 是拿來查問題的：只留查問題用得到的欄位，敏感的遮掉或乾脆不寫。</strong>request id 能把同一個請求的每一行串起來，使用者 id 知道是誰，狀態碼知道結果。密碼、token、cookie 永遠不寫；手機、身分證號要遮蔽。log 本身也是資料：要控管誰能看、保存多久。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const press = 0.7
        const run = t.at(1.7)
        const st = (s: number): CheckItem['state'] => (t.at(s) ? 'ok' : 'todo')
        const checks: CheckItem[] = [
          { id: 'need', label: '查問題用得到嗎？', desc: 'request id、使用者 id、狀態碼', state: st(3.2) },
          { id: 'secret', label: '有密碼、token、cookie 嗎？', desc: '一律不寫', state: st(3.8) },
          { id: 'pii', label: '有手機、身分證號嗎？', desc: '遮蔽後再寫', state: st(4.4) },
          { id: 'who', label: '誰看得到、留多久？', desc: '限定權限、設保存期限', state: st(5.0) },
        ]
        return {
          ...layout(
            [
              { id: 'bw', grow: 1.22, node: browser({ https: true, pressed: t.at(press) && !t.at(press + 0.2), saving: t.at(press + 0.1) && !t.at(2.4), saved: t.at(2.4) }) },
              {
                id: 'ask',
                grow: 0.78,
                node: (
                  <Win title="寫進 log 之前先問" chip="四個問題" chipTone="green">
                    <div className="wr-ask">
                      <Checks items={checks} numbered compact />
                    </div>
                  </Win>
                ),
              },
            ],
            [
              codeWin(CODE_GOOD, run && !t.at(2.6) ? 3 : null, '只記需要的欄位', 'green'),
              logWin(
                [
                  OLD_LOG,
                  ...upto(t, [
                    [2.5, { ts: '10:45:31', lv: 'INFO' as const, text: 'update profile reqId=7f3a userId=1042', tone: 'safe' as const, fresh: true }],
                    [2.7, { text: '  status=200 phone=0912-***-678', tone: 'safe' as const }],
                  ]),
                ],
                '伺服器上',
              ),
            ],
          ),
          nodes: {
            server: { busy: t.at(1.6) && !t.at(2.5), tone: 'safe' },
            logs: { tone: t.at(2.8) ? 'safe' : 'idle', busy: t.at(1.9) && !t.at(2.5), badge: t.at(2.9) ? { text: '不含個資', tone: 'green' } : null },
            reader: {},
          },
          links: LINKS_LOG,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'safe', label: 'HTTPS（加密）', start: press + 0.1, end: 1.6 },
            { id: 'log', from: 'server', to: 'logs', token: 'safe', label: '只記需要的', start: 1.9, end: 2.5 },
          ],
          cursor: clickSave(t, 0.1, press),
        }
      },
    },

    /* ───────── 5. 面試這樣答 ───────── */
    answerBeat('deploy-https-log', {
      nodes: { server: { tone: 'safe' }, logs: { tone: 'safe' } },
      links: [{ from: 'server', to: 'logs' }],
    }),
  ],
}
