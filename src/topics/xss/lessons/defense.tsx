import type { ReactNode } from 'react'
import { IconCode } from '../../../components/icons'
import { Recap } from '../../../lesson/Recap'
import type { SimLessonData } from '../../../lesson/SimLesson'
import { DevTools, DtConsole, DtCookies, DtElements, DtSources, Ghost, Mk, Note } from '../../../real/Browser'
import type { UrlPart } from '../../../real/Browser'
import { CodeLines, Sec, Win } from '../../../real/panels'
import type { CodeRow, TermLine } from '../../../real/panels'
import { BASE_COMMENTS, Forum, ForumHello, ForumPost } from '../../../real/sites'
import type { Comment } from '../../../real/sites'
import { Column, Stack } from '../../../scene/Scene'
import type { SceneNode } from '../../../scene/Scene'
import { CAST, CHIP_LEAKED, CHIP_LOCKED, CHIP_OK, CHIP_READ, COOKIE, COOKIE_VALUE, EvilTerminal, FORUM, IMG, SCRIPT, ServerPanel, VictimBrowser, XIAOMEI, clip } from '../kit'

/* ═══════════════════════════════════════════════════════════════
   四層防禦
   同一則惡意留言，一層一層把它擋下來：
   輸出編碼 → CSP → HttpOnly cookie → 安全的 DOM API
   ═══════════════════════════════════════════════════════════════ */

const POST_URL: UrlPart[] = [FORUM, ['/post/42', 'path']]
const HELLO_URL: UrlPart[] = [FORUM, ['/hello#', 'path'], [IMG, 'danger']]
const BAD_TEXT = `推推！${SCRIPT}`
const ENCODED = '推推！&lt;script&gt;new Image().src=…&lt;/script&gt;'
/** 盾牌往右站一點：最長的名牌「textContent」才不會貼到左邊的瀏覽器視窗 */
const SHIELD_AT: [number, number] = [0.25, 0.72]
/** 中欄要站三個東西（伺服器、盾牌、攻擊者主機），所以寬一點 */
const DEF_COLS: [number, number, number] = [0.47, 0.215, 0.315]

const DEF_CAST: SceneNode[] = [
  { ...CAST[0], at: [0.4, 0.27] },
  { ...CAST[2], at: [0.69, 0.76] },
  { id: 's1', kind: 'shield', name: '輸出編碼', at: SHIELD_AT, info: '把 < > & " \' 換成 HTML 實體，瀏覽器就只會把它當文字顯示。' },
  { id: 's2', kind: 'shield', name: 'CSP', at: SHIELD_AT, info: 'Content-Security-Policy：告訴瀏覽器「只准執行哪些來源的程式」。' },
  { id: 's3', kind: 'shield', name: 'HttpOnly', at: SHIELD_AT, info: '標了 HttpOnly 的 cookie，JavaScript 讀不到。' },
  { id: 's4', kind: 'shield', name: 'textContent', at: SHIELD_AT, info: '用 textContent 寫入的內容一定是文字，不會被解析成 HTML。' },
]

/** 產生文章頁的程式。fixed：是否已經加上 escapeHtml */
function pageCode(active: boolean, mode: 'raw' | 'diff' | 'fixed'): CodeRow[] {
  const head: CodeRow[] = [
    { text: `app.get('/post/42', async (req, res) => {` },
    { text: `  const rows = await db.all('comments')` },
    { text: `  res.send(page(rows.map(c =>`, tone: active ? 'active' : undefined },
  ]
  const raw: CodeRow = { text: '    `<li>${c.text}</li>`)))', tone: mode === 'diff' ? 'del' : active ? 'active' : undefined, marks: mode === 'raw' ? [{ text: '${c.text}', tone: 'danger' }] : undefined }
  const fixed: CodeRow = { text: '    `<li>${escapeHtml(c.text)}</li>`)))', tone: mode === 'diff' ? 'add' : active ? 'active' : undefined, marks: [{ text: 'escapeHtml(c.text)', tone: 'safe' }] }
  const tail: CodeRow = { text: `})` }
  if (mode === 'raw') return [...head, raw, tail]
  if (mode === 'diff') return [...head, raw, fixed, tail]
  return [...head, fixed, tail]
}

const ghostComment = (tone?: 'safe'): Comment => ({
  author: 'guest_77',
  who: 'attacker',
  body: (
    <>
      推推！{tone ? <Ghost label="已擋下" tone="safe" /> : <Ghost />}
    </>
  ),
  tone: tone ?? 'danger',
})

const textComment: Comment = {
  author: 'guest_77',
  who: 'attacker',
  body: <>推推！{SCRIPT}</>,
  tone: 'safe',
  fresh: true,
}

const QUIET: TermLine[] = [{ text: '（沒有任何請求進來）', kind: 'dim' }]

/** 小美的文章頁 */
function postPage(opts: { comment: Comment; cookie?: typeof CHIP_OK; loading?: boolean; devtools?: ReactNode; note?: ReactNode; scroll?: number }) {
  return (
    <VictimBrowser tab="貓咪不吃飼料怎麼辦？ - 喵喵論壇" url={POST_URL} cookie={opts.cookie} loading={opts.loading} devtools={opts.devtools} note={opts.note}>
      <Forum user={XIAOMEI} scroll={opts.scroll ?? 0}>
        <ForumPost comments={[...BASE_COMMENTS, opts.comment]} form={false} />
      </Forum>
    </VictimBrowser>
  )
}

export const xssDefense: SimLessonData = {
  id: 'xss-defense',
  title: '四層防禦',
  cast: DEF_CAST,
  next: { label: '換你動手：XSS 攻擊沙盒', to: '/lab/lab-xss' },
  beats: [
    /* ───────── 1. 沒有防禦 ───────── */
    {
      id: 'baseline',
      label: '沒有防禦時',
      title: '先看沒有任何防禦的樣子',
      text: (
        <>
          資料庫裡有一則帶著 <code>&lt;script&gt;</code> 的留言。小美重新整理文章：伺服器把它原樣放進 HTML，瀏覽器執行，<strong>cookie 被送走</strong>。接下來一層一層把這條路堵起來。
        </>
      ),
      duration: 6.4,
      scene: (t) => {
        const reload = t.at(0.5)
        const active = t.at(1.3) && !t.at(2.0)
        const back = t.at(2.6)
        const got = t.at(4.3)
        return {
          cols: DEF_COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: postPage({ comment: ghostComment(), loading: reload && !back, cookie: got ? CHIP_LEAKED : t.at(2.9) ? CHIP_READ : CHIP_OK }),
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
                  node: <ServerPanel code={pageCode(active, 'raw')} response={t.at(1.6) ? { text: `<li>${BAD_TEXT}</li>`, marks: [{ text: SCRIPT, tone: 'danger' }] } : null} />,
                },
                {
                  id: 'term',
                  grow: 1,
                  node: <EvilTerminal portAt={0.6} lines={got ? [{ text: `GET /c?${COOKIE}`, kind: 'hit' }] : []} />,
                },
              ]}
            />
          ),
          nodes: { server: { busy: active }, evil: { tone: got ? 'danger' : 'idle', badge: got ? { text: '收到 cookie！', tone: 'yellow' } : null } },
          links: [
            { from: 'victim', to: 'server' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'evil', to: 'term', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'GET /post/42', start: 0.6, end: 1.3 },
            { id: 'res', from: 'server', to: 'victim', token: 'malicious', label: 'HTML（夾著一段程式）', start: 1.8, end: 2.6 },
            { id: 'leak', from: 'victim', to: 'evil', token: 'cookie', label: `GET /c?${clip(COOKIE, 18)}`, start: 3.1, end: 4.3 },
          ],
          cursor: t.at(1.0) ? { to: 'victim:reload', hide: true } : { to: 'victim:reload', press: reload },
        }
      },
    },

    /* ───────── 2. 輸出編碼 ───────── */
    {
      id: 'encode',
      label: '① 輸出編碼',
      title: '第一層：輸出編碼——讓它只是一串字',
      text: (
        <>
          把留言放進 HTML 之前，先把 <code>&lt;</code> <code>&gt;</code> 換成 <code>&amp;lt;</code> <code>&amp;gt;</code>。瀏覽器看到的就不是標籤，而是<strong>要顯示出來的文字</strong>——整段程式原封不動出現在畫面上，但不會執行。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const diff = t.at(0.7)
        const reload = t.at(2.3)
        const active = t.at(3.2) && !t.at(4.0)
        const back = t.at(4.6)
        const dev = t.at(5.4)
        return {
          cols: DEF_COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: postPage({
                    comment: back ? textComment : ghostComment(),
                    loading: reload && !back,
                    scroll: dev ? 100 : back ? 52 : 0,
                    note:
                      t.at(6.2) && (
                        <Note tone="safe" arrow="down" style={{ left: 250, bottom: dev ? 86 : 110 }}>
                          整段被當成文字顯示，沒有執行
                        </Note>
                      ),
                    devtools: dev && (
                      <DevTools tab="Elements" height={100}>
                        <DtElements
                          lines={[
                            { d: 0, html: '<li>' },
                            { d: 1, html: `"${BAD_TEXT}"`, tone: 'safe' },
                            { d: 0, html: '</li>' },
                          ]}
                        />
                      </DevTools>
                    ),
                  }),
                },
              ]}
            />
          ),
          right: (
            <Column
              items={[
                {
                  id: 'server',
                  grow: 2.6,
                  node: (
                    <ServerPanel
                      code={pageCode(active, diff ? (t.at(1.7) ? 'fixed' : 'diff') : 'raw')}
                      response={
                        t.at(3.5)
                          ? {
                              text: `<li>${ENCODED}</li>`,
                              marks: [
                                { text: '&lt;script&gt;', tone: 'safe' },
                                { text: '&lt;/script&gt;', tone: 'safe' },
                              ],
                            }
                          : null
                      }
                    />
                  ),
                },
                { id: 'term', grow: 1, node: <EvilTerminal portAt={0.6} lines={t.at(5.4) ? QUIET : []} /> },
              ]}
            />
          ),
          nodes: { server: { busy: active, tone: back ? 'safe' : 'idle' }, evil: {}, s1: {} },
          links: [
            { from: 'victim', to: 'server' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'evil', to: 'term', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'GET /post/42', start: 2.4, end: 3.2 },
            { id: 'res', from: 'server', to: 'victim', token: 'safe', label: 'HTML（< 已經變成 &lt;）', start: 3.7, end: 4.6 },
          ],
          cursor: t.at(2.8) ? { to: 'victim:reload', hide: true } : t.at(1.6) ? { to: 'victim:reload', press: reload } : { to: 'victim:view', hide: true },
        }
      },
    },

    /* ───────── 3. CSP ───────── */
    {
      id: 'csp',
      label: '② CSP',
      title: '第二層：CSP——就算有漏網之魚，瀏覽器也不執行',
      text: (
        <>
          假設某一頁忘了編碼，程式還是被放進了 HTML。伺服器多回傳一個標頭 <code>Content-Security-Policy</code>，告訴瀏覽器「只准執行我自己網域的程式檔」——<strong>寫在頁面裡的 script 一律拒絕</strong>。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const reload = t.at(0.9)
        const active = t.at(1.8) && !t.at(2.6)
        const back = t.at(3.4)
        const dev = t.at(4.1)
        return {
          cols: DEF_COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: postPage({
                    comment: back ? ghostComment('safe') : ghostComment(),
                    loading: reload && !back,
                    scroll: dev ? 100 : 0,
                    note:
                      t.at(5.0) && (
                        <Note tone="safe" arrow="down" style={{ left: 300, bottom: 62 }}>
                          瀏覽器拒絕執行它
                        </Note>
                      ),
                    devtools: dev && (
                      <DevTools tab="Console" height={100}>
                        <DtConsole
                          rows={[
                            {
                              kind: 'error',
                              text: `Refused to execute inline script because it violates the following Content Security Policy directive: "script-src 'self'".`,
                              src: '42:18',
                            },
                          ]}
                        />
                      </DevTools>
                    ),
                  }),
                },
              ]}
            />
          ),
          right: (
            <Column
              items={[
                {
                  id: 'server',
                  grow: 2.6,
                  node: (
                    <ServerPanel
                      codeLabel="每個回應都加上一個標頭"
                      code={[
                        { text: `app.use((req, res, next) => {` },
                        { text: `  res.set('Content-Security-Policy',`, tone: active ? 'active' : 'add' },
                        { text: `          "script-src 'self'")`, tone: active ? 'active' : 'add', marks: [{ text: `script-src 'self'`, tone: 'safe' }] },
                        { text: `  next()` },
                        { text: `})` },
                      ]}
                      responseLabel="回傳的回應（標頭 + HTML）"
                      response={
                        t.at(2.1)
                          ? {
                              text: `Content-Security-Policy: script-src 'self'\n\n<li>推推！${clip(SCRIPT, 30)}</li>`,
                              lang: 'http',
                              marks: [
                                { text: `Content-Security-Policy: script-src 'self'`, tone: 'safe' },
                                { text: clip(SCRIPT, 30), tone: 'danger' },
                              ],
                            }
                          : null
                      }
                    />
                  ),
                },
                { id: 'term', grow: 1, node: <EvilTerminal portAt={0.6} lines={dev ? QUIET : []} /> },
              ]}
            />
          ),
          nodes: { server: { busy: active }, evil: {}, s2: {} },
          links: [
            { from: 'victim', to: 'server' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'evil', to: 'term', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'GET /post/42', start: 1.0, end: 1.8 },
            { id: 'res', from: 'server', to: 'victim', token: 'malicious', label: 'HTML（有程式）＋ CSP 標頭', start: 2.5, end: 3.4 },
          ],
          cursor: t.at(1.4) ? { to: 'victim:reload', hide: true } : t.at(0.3) ? { to: 'victim:reload', press: reload } : { to: 'victim:view', hide: true },
        }
      },
    },

    /* ───────── 4. HttpOnly ───────── */
    {
      id: 'httponly',
      label: '③ HttpOnly',
      title: '第三層：HttpOnly——程式跑了，也偷不到 cookie',
      text: (
        <>
          再退一步：假設那段程式真的跑起來了。登入時把 cookie 標成 <code>HttpOnly</code>，它就<strong>只會跟著請求送給伺服器，JavaScript 完全讀不到</strong>。攻擊者的主機只收到一個空字串。（但那段程式仍能在小美的瀏覽器裡「借用」她的身分發請求，所以這一層擋的是偷走 cookie，不是整個 XSS。）
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const consoleTab = t.at(2.2)
        const asked = t.at(2.6)
        const answered = t.at(3.3)
        const got = t.at(5.3)
        return {
          cols: DEF_COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: postPage({
                    comment: ghostComment(),
                    cookie: CHIP_LOCKED,
                    scroll: 100,
                    note:
                      t.at(6.0) && (
                        <Note tone="safe" arrow="down" style={{ left: 190, bottom: 8 }}>
                          JavaScript 讀不到 HttpOnly 的 cookie
                        </Note>
                      ),
                    devtools: consoleTab ? (
                      <DevTools tab="Console" height={104}>
                        <DtConsole
                          rows={[
                            ...(asked ? [{ kind: 'in' as const, text: 'document.cookie' }] : []),
                            ...(answered
                              ? [
                                  { kind: 'out' as const, text: '""' },
                                  { kind: 'info' as const, text: '那段惡意程式讀到的也是這個空字串' },
                                ]
                              : []),
                          ]}
                          empty="…"
                        />
                      </DevTools>
                    ) : (
                      <DevTools tab="Application" height={104}>
                        <DtCookies
                          origin="https://forum.example"
                          rows={[{ name: 'session', value: COOKIE_VALUE, domain: 'forum.example', httpOnly: true, secure: true, sameSite: 'Lax', tone: t.at(0.8) ? 'safe' : undefined, fresh: true }]}
                        />
                      </DevTools>
                    ),
                  }),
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
                    <ServerPanel
                      codeLabel="登入成功時，這樣設定 cookie"
                      code={[
                        { text: `res.cookie('session', id, {` },
                        { text: `  httpOnly: true,   // JavaScript 讀不到`, tone: 'add', marks: [{ text: 'httpOnly: true', tone: 'safe' }] },
                        { text: `  secure: true,     // 只在 HTTPS 傳送` },
                        { text: `  sameSite: 'lax',  // 別的網站發的 POST、圖片請求不帶` },
                        { text: `})` },
                      ]}
                      responseLabel="回應裡的標頭"
                      response={{ text: `Set-Cookie: ${COOKIE}; HttpOnly; Secure; SameSite=Lax`, lang: 'http', marks: [{ text: 'HttpOnly', tone: 'safe' }] }}
                    />
                  ),
                },
                {
                  id: 'term',
                  grow: 1,
                  node: (
                    <EvilTerminal
                      portAt={0.6}
                      lines={
                        got
                          ? [
                              { text: 'GET /c?' },
                              { text: '↳ 後面是空的，什麼都沒拿到', kind: 'dim' },
                            ]
                          : []
                      }
                    />
                  ),
                },
              ]}
            />
          ),
          nodes: { server: {}, evil: { badge: got ? { text: '什麼都沒拿到', tone: 'green' } : null }, s3: {} },
          links: [
            { from: 'victim', to: 'evil' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'evil', to: 'term', kind: 'zoom' },
          ],
          flows: [{ id: 'leak', from: 'victim', to: 'evil', token: 'empty', label: 'GET /c?（後面是空的）', start: 4.0, end: 5.3 }],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 安全的 DOM API ───────── */
    {
      id: 'dom',
      label: '④ DOM API',
      title: '第四層：前端用 textContent，不要用 innerHTML',
      text: (
        <>
          DOM 型 XSS 的惡意內容不經過伺服器，第一層的輸出編碼幫不上忙，CSP 和 HttpOnly 也只能減輕傷害。要改的是前端：<code>textContent</code> 寫進去的<strong>永遠是文字</strong>，那個 <code>&lt;img&gt;</code> 只會被原樣印出來。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const diff = t.at(0.8)
        const fixed = t.at(2.0)
        const reload = t.at(3.0)
        const back = t.at(3.9)
        return {
          cols: DEF_COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: (
                    <VictimBrowser
                      tab="歡迎 - 喵喵論壇"
                      url={HELLO_URL}
                      loading={reload && !back}
                      note={
                        t.at(4.6) && (
                          <Note tone="safe" arrow="up" style={{ left: 60, top: 134 }}>
                            只是一串字，沒有變成圖片，也沒有執行
                          </Note>
                        )
                      }
                      devtools={
                        <DevTools tab="Sources" height={104}>
                          <DtSources file="forum.example/hello.js">
                            <CodeLines
                              rows={[
                                { text: `const name = decodeURIComponent(location.hash.slice(1))` },
                                ...(fixed ? [] : [{ text: `document.querySelector('#hi').innerHTML = '嗨，' + name + '！'`, tone: diff ? ('del' as const) : undefined, marks: [{ text: 'innerHTML', tone: 'danger' as const }] }]),
                                ...(diff ? [{ text: `document.querySelector('#hi').textContent = '嗨，' + name + '！'`, tone: 'add' as const, marks: [{ text: 'textContent', tone: 'safe' as const }] }] : []),
                              ]}
                            />
                          </DtSources>
                        </DevTools>
                      }
                    >
                      <Forum user={XIAOMEI}>
                        <ForumHello
                          ready={!reload || back}
                          greeting={
                            back ? (
                              <>
                                嗨，<Mk tone="safe">{IMG}</Mk>！
                              </>
                            ) : (
                              <>
                                嗨，
                                <Mk tone="danger">
                                  <i className="f-broken" />
                                </Mk>
                                ！
                              </>
                            )
                          }
                        />
                      </Forum>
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
                  id: 'rules',
                  grow: 2.3,
                  node: (
                    <Win title="前端程式的原則" icon={<IconCode size={14} />} chip="寫在瀏覽器裡的程式" chipTone="green">
                      <Sec label="只是要顯示文字">
                        <CodeLines rows={[{ text: `el.textContent = userInput`, marks: [{ text: 'textContent', tone: 'safe' }] }]} />
                      </Sec>
                      <Sec label="要設定屬性">
                        <CodeLines rows={[{ text: `a.setAttribute('title', userInput)`, marks: [{ text: 'setAttribute', tone: 'safe' }] }]} />
                      </Sec>
                      <Sec label="真的需要插入 HTML（例如文章內容）" grow>
                        <CodeLines rows={[{ text: `el.innerHTML = DOMPurify.sanitize(userInput)`, marks: [{ text: 'DOMPurify.sanitize', tone: 'safe' }] }]} />
                      </Sec>
                    </Win>
                  ),
                },
                { id: 'term', grow: 1, node: <EvilTerminal portAt={0.6} lines={back ? QUIET : []} /> },
              ]}
            />
          ),
          nodes: { server: {}, evil: {}, s4: {} },
          links: [{ from: 'evil', to: 'term', kind: 'zoom' }],
          cursor: t.at(3.4) ? { to: 'victim:reload', hide: true } : t.at(2.4) ? { to: 'victim:reload', press: reload } : { to: 'victim:view', hide: true },
        }
      },
    },

    /* ───────── 6. 四層一起 ───────── */
    {
      id: 'all',
      label: '四層一起',
      title: '四層疊起來：任何一層漏了，還有下一層',
      text: (
        <>
          沒有哪一層是完美的：編碼可能漏掉一個欄位、CSP 可能設得太寬。所以實務上會<strong>全部一起用</strong>——這種做法叫「縱深防禦」。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        cols: DEF_COLS,
        left: <Stack items={[{ id: 'victim', node: postPage({ comment: textComment, cookie: CHIP_LOCKED, scroll: 52 }) }]} />,
        right: (
          <Column
            items={[
              {
                id: 'recap',
                node: (
                  <Recap
                    title="XSS 的四層防禦"
                    points={[
                      <>
                        <b>輸出編碼</b>——把 &lt; &gt; 變成文字。最根本的一層（放在 HTML 內文、屬性、JavaScript、網址，要用各自的編碼方式）。
                      </>,
                      <>
                        <b>CSP</b>——有漏網之魚時，瀏覽器拒絕執行來路不明的程式。
                      </>,
                      <>
                        <b>HttpOnly cookie</b>——程式真的跑了，也偷不到登入憑證。
                      </>,
                      <>
                        <b>安全的 DOM API</b>——前端用 textContent，不用 innerHTML。
                      </>,
                    ]}
                    footLabel="下一步"
                    foot={<>到實驗室親手試試：先當攻擊者把程式注入進去，再打開防禦，看同一招為什麼失效。</>}
                  />
                ),
              },
            ]}
          />
        ),
        nodes: {
          server: { tone: 'safe' },
          evil: {},
          s1: { at: [0.13, 0.6], name: '' },
          s2: { at: [0.33, 0.67], name: '' },
          s3: { at: [0.13, 0.85], name: '' },
          s4: { at: [0.33, 0.92], name: '' },
        },
        cursor: null,
      }),
    },
  ],
}
