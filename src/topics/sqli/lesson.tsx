import type { ReactNode } from 'react'
import { IconCode, IconDatabase } from '../../components/icons'
import { Recap } from '../../lesson/Recap'
import type { SimLessonData } from '../../lesson/SimLesson'
import { DevTools, DtConsole, Note } from '../../real/Browser'
import type { UrlPart } from '../../real/Browser'
import { CodeLines, DataTable, Raw, Sec, Win } from '../../real/panels'
import type { CodeRow, DbRow } from '../../real/panels'
import { ForumLogin } from '../../real/sites'
import { Column, Stack } from '../../scene/Scene'
import type { SceneNode } from '../../scene/Scene'
import { VictimBrowser } from '../xss/kit'

/* ═══════════════════════════════════════════════════════════════
   SQL Injection
   伺服器把使用者輸入「黏進」SQL 字串時，輸入就可能被當成指令。
   這一課先看它怎麼成立（資料和指令混在一起），
   再看標準解法：參數化查詢，讓輸入永遠只是資料。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.46, 0.17, 0.37]
const FORUM: UrlPart = ['forum.example', 'host']
const LOGIN_URL: UrlPart[] = [FORUM, ['/login', 'path']]

const CAST: SceneNode[] = [
  { id: 'server', kind: 'server', name: 'forum.example', at: [0.3, 0.3], info: '論壇的伺服器：收到帳號密碼後，組一句 SQL 去資料庫查有沒有這個人。' },
  { id: 'db', kind: 'database', name: 'users 資料表', at: [0.72, 0.68], info: '論壇的資料庫：帳號、密碼（雜湊）都存在這裡。它只是忠實執行收到的 SQL。' },
]

/* ───────── 資料庫裡的使用者 ───────── */
const USERS: DbRow[] = [
  { cells: ['1', 'xiaomei', '會員', 'a1b2…9f'] },
  { cells: ['2', 'admin', '管理員', 'c3d4…7e'] },
]
function usersTable(hit?: 0 | 1 | null) {
  return (
    <Win title="users 資料表" icon={<IconDatabase size={14} />} chip="論壇的資料庫" chipTone="lav" port="dbview" portAt={0.4}>
      <DataTable
        cols={['id', 'name', 'role', 'password']}
        widths={['13%', '31%', '26%', '30%']}
        rows={USERS.map((r, i) => ({ ...r, tone: hit === i ? (i === 1 ? 'danger' : 'safe') : undefined, fresh: hit === i }))}
        compact
      />
    </Win>
  )
}

/** server.js：組 SQL 的那段。mode 決定是「黏字串」還是「參數化」 */
function loginCode(opts: { mode: 'concat' | 'param'; active?: number; account?: string; password?: string }): CodeRow[] {
  const { mode, active = 0, account = '', password = '' } = opts
  if (mode === 'param') {
    return [
      { text: `app.post('/login', (req, res) => {` },
      { text: `  const { account, password } = req.body` },
      { text: '  const sql =', tone: active === 2 ? 'active' : undefined },
      { text: `    'SELECT * FROM users WHERE name = ? AND password = ?'`, marks: [{ text: '?', tone: 'safe' }] },
      { text: `  const row = db.get(sql, [account, password])`, tone: active === 3 ? 'active' : undefined, marks: [{ text: '[account, password]', tone: 'safe' }] },
      { text: `  res.send(row ? login(row) : '錯誤')`, tone: active === 4 ? 'active' : undefined },
      { text: `})` },
    ]
  }
  return [
    { text: `app.post('/login', (req, res) => {` },
    { text: `  const { account, password } = req.body` },
    { text: '  const sql = `SELECT * FROM users WHERE', tone: active === 2 ? 'active' : undefined },
    { text: `    name = '${account}' AND password = '${password}'\``, tone: active === 2 ? 'active' : undefined, marks: account ? [{ text: `'${account}'`, tone: 'danger' }] : undefined },
    { text: `  const row = db.get(sql)`, tone: active === 3 ? 'active' : undefined },
    { text: `  res.send(row ? login(row) : '錯誤')`, tone: active === 4 ? 'active' : undefined },
    { text: `})` },
  ]
}

/** 真正送到資料庫的那一句 SQL */
function assembled(account: string, password: string, inject?: string): { text: string; marks: { text: string; tone: 'danger' | 'safe' | 'warn' }[] } {
  return {
    text: `SELECT * FROM users\nWHERE name = '${account}' AND password = '${password}'`,
    marks: inject ? [{ text: inject, tone: 'danger' }] : [],
  }
}

interface View {
  account?: string
  password?: string
  focus?: 'account' | 'password' | null
  pressed?: boolean
  loading?: boolean
  toast?: { text: ReactNode; tone?: 'danger' | 'safe' } | null
  user?: { name: string; admin?: boolean } | null
  note?: ReactNode
  logs?: { kind: 'error' | 'log' | 'warn'; text: ReactNode; src?: string }[]
  code: CodeRow[]
  codeLabel?: string
  sql?: { text: string; marks: { text: string; tone: 'danger' | 'safe' | 'warn' }[] } | null
  sqlLabel?: string
  hit?: 0 | 1 | null
}

function view(v: View): { left: ReactNode; right: ReactNode; cols: [number, number, number] } {
  return {
    cols: COLS,
    left: (
      <Stack
        items={[
          {
            id: 'victim',
            node: (
              <VictimBrowser
                tab="登入 - 喵喵論壇"
                site="forum"
                url={LOGIN_URL}
                cookie={null}
                loading={v.loading}
                note={v.note}
                devtools={
                  v.logs ? (
                    <DevTools tab="Console" height={104}>
                      <DtConsole rows={v.logs} empty="Console 目前沒有訊息" />
                    </DevTools>
                  ) : undefined
                }
              >
                <ForumLogin account={v.account} password={v.password} focus={v.focus} pressed={v.pressed} toast={v.toast} user={v.user} />
              </VictimBrowser>
            ),
          },
        ]}
      />
    ),
    right: (
      <Column
        items={[
          {
            id: 'server',
            grow: 2.3,
            node: (
              <Win title="server.js" icon={<IconCode size={14} />} chip="forum.example 伺服器" chipTone="green" port="code" portAt={0.3}>
                <Sec no={1} label={v.codeLabel ?? '處理登入的程式'}>
                  <CodeLines rows={v.code} />
                </Sec>
                <Sec no={2} label={v.sqlLabel ?? '真正送到資料庫的 SQL'} show={!!v.sql} wait="還沒送出查詢" grow flashKey={v.sql?.text}>
                  {v.sql && <Raw text={v.sql.text} lang="sql" marks={v.sql.marks} />}
                </Sec>
              </Win>
            ),
          },
          { id: 'db', grow: 0.95, node: usersTable(v.hit) },
        ]}
      />
    ),
  }
}

const SERVER_LINKS = [
  { from: 'victim', to: 'server' },
  { from: 'server', to: 'db' },
  { from: 'server', to: 'code', kind: 'zoom' as const },
  { from: 'db', to: 'dbview', kind: 'zoom' as const },
]

export const sqli: SimLessonData = {
  id: 'sqli',
  title: 'SQL Injection',
  cast: CAST,
  next: { label: '回到課程總覽', to: '/' },
  beats: [
    /* ───────── 1. 正常登入 ───────── */
    {
      id: 'normal',
      label: '正常登入',
      title: '登入背後，是一句到資料庫的查詢',
      text: (
        <>
          小美輸入帳號、密碼登入。伺服器把它們組成一句 <strong>SQL</strong>，拿去資料庫問：「有沒有 name 和 password 都對得上的人？」有，就讓她登入。這是最常見的寫法——也藏著一個問題。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const account = t.typed('xiaomei', 0.6, 9)
        const password = t.typed('cat123', 1.6, 9)
        const press = t.at(2.6)
        const arrived = t.at(3.6)
        const run = t.at(4.4)
        const found = t.at(5.3)
        const back = t.at(6.0)
        return {
          ...view({
            account: back ? '' : account,
            password: back ? '' : password,
            focus: press ? null : t.at(1.5) ? 'password' : t.at(0.4) ? 'account' : null,
            pressed: press && !t.at(2.8),
            loading: press && !back,
            user: back ? { name: 'xiaomei' } : null,
            toast: back ? { text: '登入成功，歡迎回來 xiaomei', tone: 'safe' } : null,
            code: loginCode({ mode: 'concat', active: run ? 3 : arrived ? 2 : 0, account: arrived ? 'xiaomei' : '', password: arrived ? 'cat123' : '' }),
            sql: run ? assembled('xiaomei', 'cat123') : null,
            hit: found ? 0 : null,
          }),
          nodes: { server: { busy: arrived && !found }, db: { busy: run && !found } },
          links: SERVER_LINKS,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'POST /login', start: 2.7, end: 3.6 },
            { id: 'q', from: 'server', to: 'db', token: 'request', label: 'SELECT … WHERE name=…', start: 4.4, end: 5.0 },
            { id: 'row', from: 'db', to: 'server', token: 'response', label: '1 筆：xiaomei', start: 5.3, end: 5.7 },
            { id: 'res', from: 'server', to: 'victim', token: 'response', label: '200 OK · 登入成功', start: 5.8, end: 6.3 },
          ],
          cursor: t.at(3.0) ? { to: 'victim:login', hide: true } : t.at(2.1) ? { to: 'victim:login', press } : t.at(1.4) ? { to: 'victim:password', dx: 0.4 } : t.at(0.2) ? { to: 'victim:account', dx: 0.4 } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 2. 一個單引號 ───────── */
    {
      id: 'probe',
      label: '一個單引號',
      title: '試探：在帳號裡打一個單引號',
      text: (
        <>
          有人在帳號欄只打了一個單引號 <code>'</code>，就送出。結果伺服器回報 <strong>資料庫語法錯誤</strong>。為什麼？因為那個引號被<strong>當成了 SQL 的一部分</strong>：它提早把字串結束掉，後面就變成不成句的指令。這代表——輸入和指令沒有分清楚。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const account = t.typed("'", 0.6, 4)
        const press = t.at(1.8)
        const arrived = t.at(2.8)
        const run = t.at(3.6)
        const err = t.at(4.5)
        return {
          ...view({
            account: account,
            focus: press ? null : t.at(0.4) ? 'account' : null,
            pressed: press && !t.at(2.0),
            loading: press && !err,
            toast: err ? { text: '500：資料庫語法錯誤（unrecognized token）', tone: 'danger' } : null,
            logs: err ? [{ kind: 'error', text: 'SqliteError: unrecognized token: "\'\'\'…"', src: 'server.js:4' }] : [],
            note: run && t.at(5.0) && (
              <Note tone="danger" arrow="right" style={{ right: 70, top: 108 }}>
                多出來的引號：字串提早結束了
              </Note>
            ),
            code: loginCode({ mode: 'concat', active: run ? 2 : arrived ? 2 : 0, account: arrived ? "'" : '', password: '' }),
            sql: run ? { text: "SELECT * FROM users\nWHERE name = ''' AND password = ''", marks: [{ text: "'''", tone: 'danger' }] } : null,
            sqlLabel: '組出來的 SQL（壞掉了）',
          }),
          nodes: { server: { busy: arrived && !err, tone: err ? 'warn' : 'idle' }, db: { busy: run && !err, tone: err ? 'warn' : 'idle', badge: err ? { text: '這句我看不懂', tone: 'yellow' } : null } },
          links: SERVER_LINKS,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'POST /login', start: 1.9, end: 2.8 },
            { id: 'q', from: 'server', to: 'db', token: 'malicious', label: "SELECT … name = '''", start: 3.6, end: 4.2 },
            { id: 'err', from: 'db', to: 'server', token: 'malicious', label: '語法錯誤', start: 4.5, end: 5.1 },
          ],
          cursor: t.at(2.2) ? { to: 'victim:login', hide: true } : t.at(1.3) ? { to: 'victim:login', press } : t.at(0.2) ? { to: 'victim:account', dx: 0.4 } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 3. 輸入被讀成指令 ───────── */
    {
      id: 'inject',
      label: '讀成了指令',
      title: '如果輸入剛好補成一句「成立」的查詢？',
      text: (
        <>
          既然引號會生效，就湊一個能成句的輸入：帳號打 <code>admin'--</code>。拼進去之後，前半句變成「找 name 是 admin 的人」，而 <code>--</code> 是 SQL 的<strong>註解符號</strong>，把後面的密碼檢查整段<strong>變成了註解</strong>——等於沒檢查密碼。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const account = t.typed("admin'--", 0.6, 7)
        const press = t.at(2.4)
        const arrived = t.at(3.4)
        const run = t.at(4.2)
        const n = [5.0, 5.8].filter((s) => t.at(s)).length
        return {
          ...view({
            account,
            focus: press ? null : t.at(0.4) ? 'account' : null,
            pressed: press && !t.at(2.6),
            loading: press && !run,
            code: loginCode({ mode: 'concat', active: arrived ? 2 : 0, account: arrived ? "admin'--" : '', password: arrived ? '' : '' }),
            sql: run
              ? {
                  text: "SELECT * FROM users\nWHERE name = 'admin'--' AND password = ''",
                  marks: [
                    { text: "'admin'", tone: 'danger' },
                    { text: "--' AND password = ''", tone: 'warn' },
                  ],
                }
              : null,
            sqlLabel: '組出來的 SQL',
            note: n >= 1 && (
              <Note tone="danger" arrow="right" style={{ right: 60, top: n >= 2 ? 150 : 128 }}>
                {n >= 2 ? '— 之後整段被當成註解，不再檢查密碼' : "name 剛好收在 'admin'"}
              </Note>
            ),
          }),
          nodes: { server: { busy: arrived && !run, tone: run ? 'danger' : 'idle' }, db: {} },
          links: SERVER_LINKS,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'malicious', label: "POST /login · account=admin'--", start: 2.5, end: 3.4 },
          ],
          cursor: t.at(2.8) ? { to: 'victim:login', hide: true } : t.at(1.9) ? { to: 'victim:login', press } : t.at(0.2) ? { to: 'victim:account', dx: 0.4 } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 4. 資料庫照做 ───────── */
    {
      id: 'bypass',
      label: '資料庫照做',
      title: '資料庫忠實地照辦：以管理員身分登入',
      text: (
        <>
          資料庫分不出「這段原本是使用者打的字」——它只看到一句語法正確的 SQL，就忠實執行：回傳 name 是 <code>admin</code> 的那一筆。伺服器拿到一筆資料，以為密碼也對了，就讓對方以<strong>管理員</strong>身分登入。密碼從頭到尾沒被比對過。
        </>
      ),
      duration: 7.8,
      scene: (t) => {
        const run = t.at(0.6)
        const found = t.at(1.6)
        const back = t.at(2.6)
        return {
          ...view({
            user: back ? { name: 'admin', admin: true } : null,
            loading: !back,
            toast: back ? { text: '登入成功，歡迎回來 admin（管理員）', tone: 'danger' } : null,
            note: back && t.at(3.4) && (
              <Note tone="danger" arrow="up" style={{ right: 12, top: 6 }}>
                沒有密碼，卻拿到了管理員權限
              </Note>
            ),
            code: loginCode({ mode: 'concat', active: run ? 3 : 4, account: "admin'--", password: '' }),
            sql: { text: "SELECT * FROM users\nWHERE name = 'admin'--' AND password = ''", marks: [{ text: "--' AND password = ''", tone: 'warn' }] },
            sqlLabel: '送到資料庫的 SQL',
            hit: found ? 1 : null,
          }),
          nodes: {
            server: { busy: run && !back, tone: 'danger' },
            db: { busy: run && !found, tone: found ? 'danger' : 'idle', badge: found ? { text: '回傳 admin 那一筆', tone: 'pink' } : null },
          },
          links: SERVER_LINKS,
          flows: [
            { id: 'q', from: 'server', to: 'db', token: 'malicious', label: "SELECT … name = 'admin'", start: 0.6, end: 1.2 },
            { id: 'row', from: 'db', to: 'server', token: 'malicious', label: '1 筆：admin（管理員）', start: 1.6, end: 2.2 },
            { id: 'res', from: 'server', to: 'victim', token: 'malicious', label: '200 OK · 以 admin 登入', start: 2.3, end: 2.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 參數化查詢 ───────── */
    {
      id: 'param',
      label: '參數化查詢',
      title: '解法：把輸入當資料傳，不要黏進字串',
      text: (
        <>
          根本的解法是<strong>參數化查詢</strong>：SQL 裡用 <code>?</code> 留位子，真正的值<strong>另外傳給資料庫</strong>。資料庫先把這句指令的結構定好，再把值填進位子——值永遠是<strong>資料</strong>，不會被重新解讀成指令。幾乎每種資料庫套件都內建這個寫法。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const diff = t.at(0.8)
        const ready = t.at(2.4)
        const show = t.at(3.6)
        return {
          ...view({
            code: loginCode({ mode: 'param', active: show ? 3 : ready ? 2 : 0 }),
            codeLabel: '改成參數化查詢',
            sql: show
              ? {
                  text: "SELECT * FROM users\nWHERE name = ?  ← 'admin''--'\nAND password = ?  ← ''",
                  marks: [
                    { text: '?', tone: 'safe' },
                    { text: "'admin''--'", tone: 'safe' },
                  ],
                }
              : null,
            sqlLabel: '資料庫收到的：指令和值分開',
            note: show && t.at(4.4) && (
              <Note tone="safe" style={{ left: 40, top: 150 }}>
                位子是 ?，值另外帶——輸入進不了指令的結構
              </Note>
            ),
          }),
          nodes: { server: { tone: diff ? 'safe' : 'idle' }, db: { tone: show ? 'safe' : 'idle' } },
          links: SERVER_LINKS,
          flows: show ? [{ id: 'q', from: 'server', to: 'db', token: 'safe', label: '指令 ＋ 值（分開傳）', start: 3.6, end: 4.2 }] : [],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 同一招失效 ───────── */
    {
      id: 'safe',
      label: '同一招失效',
      title: '同樣的 admin\'-- ，這次只是一個查無此人的帳號',
      text: (
        <>
          再打一次 <code>admin'--</code>。這次它被原封不動當成「帳號名稱」拿去比對——資料庫裡沒有人叫這個名字，自然查不到，登入失敗。那串引號和減號失去了魔力，變回<strong>普通的文字</strong>。這就是參數化查詢擋下 SQL Injection 的方式。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const press = t.at(1.4)
        const arrived = t.at(2.4)
        const run = t.at(3.2)
        const miss = t.at(4.2)
        const back = t.at(4.9)
        return {
          ...view({
            account: back ? '' : "admin'--",
            focus: press ? null : t.at(0.3) ? 'account' : null,
            pressed: press && !t.at(1.6),
            loading: press && !back,
            toast: back ? { text: '帳號或密碼錯誤', tone: 'danger' } : null,
            note: run && t.at(5.4) && (
              <Note tone="safe" arrow="right" style={{ right: 66, top: 128 }}>
                整串被當成一個帳號名稱，查無此人
              </Note>
            ),
            code: loginCode({ mode: 'param', active: run ? 3 : 0 }),
            codeLabel: '參數化查詢',
            sql: run ? { text: "SELECT * FROM users\nWHERE name = ?  ← 'admin''--'\nAND password = ?  ← ''", marks: [{ text: "'admin''--'", tone: 'safe' }] } : null,
            sqlLabel: '資料庫收到的',
            hit: null,
          }),
          nodes: { server: { busy: arrived && !back, tone: back ? 'safe' : 'idle' }, db: { busy: run && !miss, tone: miss ? 'safe' : 'idle', badge: miss ? { text: '查無此人', tone: 'green' } : null } },
          links: SERVER_LINKS,
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: "POST /login · account=admin'--", start: 1.5, end: 2.4 },
            { id: 'q', from: 'server', to: 'db', token: 'safe', label: "name = 'admin''--'（當成資料）", start: 3.2, end: 3.8 },
            { id: 'miss', from: 'db', to: 'server', token: 'empty', label: '0 筆', start: 4.2, end: 4.7 },
            { id: 'res', from: 'server', to: 'victim', token: 'response', label: '帳號或密碼錯誤', start: 4.8, end: 5.2 },
          ],
          cursor: t.at(1.8) ? { to: 'victim:login', hide: true } : t.at(0.9) ? { to: 'victim:login', press } : t.at(0.2) ? { to: 'victim:account', dx: 0.4 } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 7. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：SQL Injection 與怎麼擋',
      text: (
        <>
          問題的根源和 XSS 一樣：把「資料」直接當成「指令」的一部分。只要輸入可能進到 SQL 字串裡，就用參數化查詢——這是最可靠的那道防線。（表名、欄位名、排序方向這類不能當參數的地方，改用白名單只接受固定幾個值。）
        </>
      ),
      duration: 2.4,
      scene: () => ({
        cols: COLS,
        left: (
          <Stack
            items={[
              {
                id: 'victim',
                node: (
                  <VictimBrowser tab="登入 - 喵喵論壇" site="forum" url={LOGIN_URL} cookie={null}>
                    <ForumLogin user={{ name: 'xiaomei' }} toast={{ text: '登入成功，歡迎回來 xiaomei', tone: 'safe' }} />
                  </VictimBrowser>
                ),
              },
            ]}
          />
        ),
        right: (
          <Column
            items={[
              {
                id: 'recap',
                node: (
                  <Recap
                    title="SQL Injection"
                    footLabel="最該記住的一條"
                    foot={
                      <>
                        永遠用<strong>參數化查詢</strong>（prepared statement），不要用字串把輸入黏進 SQL。ORM 多半預設就是這樣做；要自己拼字串時，那就是最危險的地方。表名、欄位名這類不能用 <code>?</code> 帶入的，要用白名單。
                      </>
                    }
                    points={[
                      <>
                        <b>成因：</b>把使用者輸入直接黏進 SQL 字串，輸入就可能改變這句指令的意思。
                      </>,
                      <>
                        <b>後果：</b>繞過登入、讀出或竄改整個資料庫——權限往往比 XSS 更大。
                      </>,
                      <>
                        <b>解法：</b>參數化查詢讓輸入永遠是「值」；再加上最小權限、輸入驗證做縱深防禦。
                      </>,
                    ]}
                  />
                ),
              },
            ]}
          />
        ),
        nodes: { server: { tone: 'safe' }, db: { tone: 'safe' } },
        links: [
          { from: 'victim', to: 'server' },
          { from: 'server', to: 'db' },
        ],
        cursor: null,
      }),
    },
  ],
}
