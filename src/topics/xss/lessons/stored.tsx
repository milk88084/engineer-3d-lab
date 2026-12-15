import type { ReactNode } from 'react'
import { Recap } from '../../../lesson/Recap'
import type { SimLessonData } from '../../../lesson/SimLesson'
import { DevTools, DtElements, DtNetwork, Ghost, Note } from '../../../real/Browser'
import type { UrlPart } from '../../../real/Browser'
import { IconCode } from '../../../components/icons'
import { CodeLines, Sec, Win } from '../../../real/panels'
import type { CodeRow, DbRow } from '../../../real/panels'
import { BASE_COMMENTS, Forum, ForumHome, ForumPost } from '../../../real/sites'
import type { Comment, ForumUser } from '../../../real/sites'
import { Column, Stack } from '../../../scene/Scene'
import {
  AttackerBrowser,
  CAST3,
  CHIP_LEAKED,
  CHIP_OK,
  CHIP_READ,
  COLS3,
  COOKIE,
  COOKIE_VALUE,
  DbPanel,
  EvilTerminal,
  FORUM,
  SCRIPT,
  ServerPanel,
  VictimBrowser,
  XIAOMEI,
  clip,
} from '../kit'

/* ═══════════════════════════════════════════════════════════════
   儲存型 XSS
   惡意程式被存進網站自己的資料庫；之後每個打開那一頁的人都會執行它。
   ═══════════════════════════════════════════════════════════════ */

const POST_URL: UrlPart[] = [FORUM, ['/post/42', 'path']]
const HOME_URL: UrlPart[] = [FORUM, ['/', 'path']]
const BAD_TEXT = `推推！${SCRIPT}`
const ATTACKER: ForumUser = { name: 'guest_77', who: 'attacker' }

/** 讀取文章頁的伺服器程式；step：執行到哪一行 */
function getCode(step: 0 | 1 | 2 | 3, bad = false): CodeRow[] {
  const building = step >= 2
  return [
    { text: `app.get('/post/42', async (req, res) => {` },
    { text: `  const rows = await db.all('comments')`, tone: step === 1 ? 'active' : undefined, val: building ? (bad ? '3 筆' : '2 筆') : undefined, valTone: bad ? 'danger' : undefined },
    { text: `  res.send(page(rows.map(c =>`, tone: building ? 'active' : undefined },
    { text: '    `<li>${c.text}</li>`)))', tone: building ? 'active' : undefined, marks: [{ text: '${c.text}', tone: bad && building ? 'danger' : 'warn' }] },
    { text: `})` },
  ]
}

function postCode(step: 0 | 1 | 2): CodeRow[] {
  return [
    { text: `app.post('/comments', async (req, res) => {` },
    { text: `  const text = req.body.text`, tone: step === 1 ? 'active' : undefined, val: step >= 1 ? '沒有任何檢查' : undefined, valTone: 'danger' },
    { text: `  await db.insert('comments', { text })`, tone: step === 2 ? 'active' : undefined },
    { text: `  res.redirect('/post/42')` },
    { text: `})` },
  ]
}

/** 留言送出時的伺服器面板（只看程式，不需要「回應」那一段） */
function PostPanel({ step }: { step: 0 | 1 | 2 }) {
  return (
    <Win title="server.js" icon={<IconCode size={14} />} chip="forum.example 伺服器" port="code" portAt={0.42}>
      <Sec label="收到留言時執行的程式" grow>
        <CodeLines rows={postCode(step)} />
      </Sec>
    </Win>
  )
}

const ROWS: DbRow[] = [{ cells: ['1', '咪醬', '可以先換個口味試試看～'] }, { cells: ['2', '小虎', '我家也是，後來混著罐頭餵就好了'] }]
const BAD_ROW = (fresh: boolean): DbRow => ({
  cells: [
    '3',
    'guest_77',
    <>
      推推！<mark>{SCRIPT}</mark>
    </>,
  ],
  tone: 'danger',
  fresh,
})

const GOOD_HTML = '<li>可以先換個口味試試看～</li>\n<li>我家也是，後來混著罐頭餵就好了</li>'
const BAD_HTML = `<li>我家也是，後來混著罐頭餵就好了</li>\n<li>推推！${SCRIPT}</li>`

/** 第三則留言在頁面上的樣子：只看得到「推推！」，後面的 script 看不見 */
const badComment = (fresh = false, ghost = true): Comment => ({
  author: 'guest_77',
  who: 'attacker',
  body: (
    <>
      推推！{ghost && <Ghost />}
    </>
  ),
  fresh,
  tone: ghost ? 'danger' : undefined,
})

/** 小美看到的文章頁（含惡意留言），在後面幾幕當底圖 */
function victimPage(opts: { cookie?: typeof CHIP_OK; devtools?: ReactNode; note?: ReactNode; scroll?: number } = {}) {
  return (
    <VictimBrowser tab="貓咪不吃飼料怎麼辦？ - 喵喵論壇" url={POST_URL} cookie={opts.cookie} devtools={opts.devtools} note={opts.note}>
      <Forum user={XIAOMEI} scroll={opts.scroll}>
        <ForumPost comments={[...BASE_COMMENTS, badComment()]} form={false} />
      </Forum>
    </VictimBrowser>
  )
}

export const xssStored: SimLessonData = {
  id: 'xss-stored',
  title: '儲存型 XSS',
  cast: CAST3,
  next: { label: '下一課：反射型 XSS', to: '/learn/xss-reflected' },
  beats: [
    /* ───────── 1. 正常的文章頁 ───────── */
    {
      id: 'post',
      label: '文章與留言',
      title: '留言存在資料庫，打開文章時才被拼進頁面',
      text: (
        <>
          小美點開一篇文章。伺服器從資料庫把留言一則一則讀出來，<strong>直接接進 HTML</strong> 再回傳。注意第 4 行：留言的內容 <code>c.text</code> 是原樣放進去的。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const clicked = t.at(1.0)
        const step = t.at(4.5) ? 3 : t.at(4.2) ? 2 : t.at(2.1) ? 1 : 0
        const back = t.at(5.8)
        return {
          cols: COLS3,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: (
                    <VictimBrowser tab={back ? '貓咪不吃飼料怎麼辦？ - 喵喵論壇' : '喵喵論壇'} url={clicked ? POST_URL : HOME_URL} loading={clicked && !back}>
                      <Forum user={XIAOMEI}>{back ? <ForumPost comments={BASE_COMMENTS} form={false} /> : <ForumHome />}</Forum>
                    </VictimBrowser>
                  ),
                },
              ]}
            />
          ),
          right: (
            <Column
              items={[
                { id: 'server', grow: 2, node: <ServerPanel code={getCode(step as 0 | 1 | 2 | 3)} response={step === 3 ? { text: GOOD_HTML } : null} /> },
                { id: 'db', grow: 1, node: <DbPanel rows={ROWS} compact /> },
              ]}
            />
          ),
          nodes: { server: { busy: t.at(2.1) && !t.at(4.9) }, db: {} },
          links: [
            { from: 'victim', to: 'server' },
            { from: 'server', to: 'db' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'db', to: 'dbview', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'GET /post/42', start: 1.1, end: 2.1 },
            { id: 'q', from: 'server', to: 'db', token: 'request', label: '讀取留言', start: 2.4, end: 3.2 },
            { id: 'rows', from: 'db', to: 'server', token: 'response', label: '2 筆留言', start: 3.4, end: 4.2 },
            { id: 'res', from: 'server', to: 'victim', token: 'response', label: '200 OK · HTML', start: 4.8, end: 5.8 },
          ],
          cursor: t.at(1.6) ? { to: 'victim:post', hide: true } : t.at(0.3) ? { to: 'victim:post', dx: 0.35, press: clicked } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 2. 攻擊者留言 ───────── */
    {
      id: 'plant',
      label: '攻擊者留言',
      title: '攻擊者在留言裡夾了一段程式',
      text: (
        <>
          他留的言是「推推！」後面接一段 <code>&lt;script&gt;</code>。伺服器沒有做任何檢查，就把整串內容<strong>原封不動存進資料庫</strong>——惡意程式從此「住」在論壇裡。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const typed = t.typed(BAD_TEXT, 0.9, 42)
        const sent = t.at(3.6)
        const step = t.at(5.0) ? 2 : t.at(4.6) ? 1 : 0
        const stored = t.at(5.8)
        const shown = t.at(6.7)
        return {
          cols: COLS3,
          left: (
            <Stack
              items={[
                {
                  id: 'attacker',
                  node: (
                    <AttackerBrowser tab="貓咪不吃飼料怎麼辦？ - 喵喵論壇" url={POST_URL} cookie={null} loading={sent && !shown}>
                      <Forum user={ATTACKER} scroll={64}>
                        <ForumPost
                          comments={shown ? [...BASE_COMMENTS, badComment(true, false)] : BASE_COMMENTS}
                          draft={shown ? '' : typed}
                          draftFocus={t.at(0.7) && !sent}
                          pressed={sent && !t.at(3.8)}
                        />
                      </Forum>
                    </AttackerBrowser>
                  ),
                },
                {
                  id: 'victim',
                  node: (
                    <VictimBrowser tab="貓咪不吃飼料怎麼辦？ - 喵喵論壇" url={POST_URL}>
                      <Forum user={XIAOMEI}>
                        <ForumPost comments={BASE_COMMENTS} form={false} />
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
                { id: 'server', grow: 1, node: <PostPanel step={step as 0 | 1 | 2} /> },
                { id: 'db', grow: 1.18, node: <DbPanel rows={stored ? [...ROWS, BAD_ROW(true)] : ROWS} /> },
              ]}
            />
          ),
          nodes: {
            server: { busy: t.at(4.6) && !stored },
            db: { tone: stored ? 'danger' : 'idle', badge: stored ? { text: '惡意內容存進來了', tone: 'pink' } : null },
          },
          links: [
            { from: 'attacker', to: 'server' },
            { from: 'server', to: 'db' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'db', to: 'dbview', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'attacker', to: 'server', token: 'malicious', label: 'POST /comments', start: 3.6, end: 4.6 },
            { id: 'ins', from: 'server', to: 'db', token: 'malicious', label: 'INSERT 一筆留言', start: 5.0, end: 5.8 },
            { id: 'res', from: 'server', to: 'attacker', token: 'response', label: '302 → 回到文章', start: 5.9, end: 6.7 },
          ],
          cursor: t.at(4.1)
            ? { to: 'attacker:comment-btn', hide: true }
            : t.at(3.0)
              ? { to: 'attacker:comment-btn', press: sent }
              : t.at(0.3)
                ? { to: 'attacker:comment', dx: 0.3, press: t.at(0.7) }
                : { to: 'attacker:view' },
        }
      },
    },

    /* ───────── 3. 小美打開文章 ───────── */
    {
      id: 'open',
      label: '小美來看文章',
      title: '小美只是打開文章，那段程式就跟著頁面一起送來',
      text: (
        <>
          沒有人騙她點任何連結。伺服器照常從資料庫讀出三則留言、拼進 HTML——其中一則帶著 <code>&lt;script&gt;</code>。<strong>畫面上只看得到「推推！」</strong>，要打開 DevTools 才看得到後面藏了什麼。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const clicked = t.at(0.9)
        const step = t.at(4.4) ? 3 : t.at(3.9) ? 2 : t.at(2.0) ? 1 : 0
        const back = t.at(5.6)
        const dev = t.at(6.3)
        return {
          cols: COLS3,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: (
                    <VictimBrowser
                      tab={back ? '貓咪不吃飼料怎麼辦？ - 喵喵論壇' : '喵喵論壇'}
                      url={clicked ? POST_URL : HOME_URL}
                      loading={clicked && !back}
                      note={
                        t.at(7.0) && (
                          <Note tone="danger" arrow="down" style={{ left: 300, bottom: 70 }}>
                            這則留言後面藏著一段看不見的程式
                          </Note>
                        )
                      }
                      devtools={
                        dev && (
                          <DevTools tab="Elements" height={124}>
                            <DtElements
                              lines={[
                                { d: 0, html: '<ul class="comments">' },
                                { d: 1, html: '<li>可以先換個口味試試看～</li>' },
                                { d: 1, html: '<li>我家也是，後來混著罐頭餵就好了</li>' },
                                { d: 1, html: `<li>推推！${SCRIPT}</li>`, tone: 'danger', marks: [{ text: SCRIPT, tone: 'danger' }] },
                              ]}
                            />
                          </DevTools>
                        )
                      }
                    >
                      <Forum user={XIAOMEI} scroll={dev ? 96 : 0}>
                        {back ? <ForumPost comments={[...BASE_COMMENTS, badComment(true)]} form={false} /> : <ForumHome />}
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
                  id: 'server',
                  grow: 2,
                  node: <ServerPanel code={getCode(step as 0 | 1 | 2 | 3, true)} response={step === 3 ? { text: BAD_HTML, marks: [{ text: SCRIPT, tone: 'danger' }] } : null} />,
                },
                { id: 'db', grow: 1, node: <DbPanel rows={[...ROWS, BAD_ROW(false)]} compact /> },
              ]}
            />
          ),
          nodes: { server: { busy: t.at(2.0) && !t.at(4.7), tone: step === 3 && !back ? 'danger' : 'idle' }, db: { tone: 'danger' }, evil: {} },
          links: [
            { from: 'victim', to: 'server' },
            { from: 'server', to: 'db' },
            { from: 'server', to: 'code', kind: 'zoom' },
            { from: 'db', to: 'dbview', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'server', token: 'request', label: 'GET /post/42', start: 1.0, end: 2.0 },
            { id: 'q', from: 'server', to: 'db', token: 'request', label: '讀取留言', start: 2.2, end: 3.0 },
            { id: 'rows', from: 'db', to: 'server', token: 'malicious', label: '3 筆留言（含那一則）', start: 3.1, end: 3.9 },
            { id: 'res', from: 'server', to: 'victim', token: 'malicious', label: '200 OK · HTML（夾著一段程式）', start: 4.6, end: 5.6 },
          ],
          cursor: t.at(1.5) ? { to: 'victim:post', hide: true } : t.at(0.3) ? { to: 'victim:post', dx: 0.35, press: clicked } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 4. 程式執行 ───────── */
    {
      id: 'run',
      label: '程式執行',
      title: '瀏覽器以論壇的身分執行它，cookie 被送走',
      text: (
        <>
          對瀏覽器來說，這段程式是 forum.example 自己回傳的，所以讀得到論壇的 cookie（只要 cookie 沒有設 HttpOnly）。它用「載入圖片」的名義，把 cookie 接在網址後面送到 evil.example。<strong>小美完全不會察覺。</strong>
        </>
      ),
      duration: 6.6,
      scene: (t) => {
        const read = t.at(0.6)
        const sent = t.at(1.3)
        const got = t.at(2.7)
        return {
          cols: COLS3,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: victimPage({
                    cookie: got ? CHIP_LEAKED : read ? CHIP_READ : CHIP_OK,
                    scroll: 96,
                    devtools: (
                      <DevTools tab="Network" height={112}>
                        <DtNetwork
                          rows={[
                            { name: '42', status: '200', type: 'document', domain: 'forum.example', initiator: 'Other' },
                            ...(sent
                              ? [
                                  {
                                    name: `c?${COOKIE}`,
                                    status: got ? '200' : '(pending)',
                                    type: 'img',
                                    domain: 'evil.example',
                                    initiator: '42:18',
                                    tone: 'danger' as const,
                                    fresh: true,
                                  },
                                ]
                              : []),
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
                  id: 'term',
                  node: (
                    <EvilTerminal
                      lines={
                        got
                          ? [
                              { text: `GET /c?${COOKIE}`, kind: 'hit' },
                              {
                                text: (
                                  <>
                                    ↳ 來自小美的瀏覽器　拿到 <mark>{COOKIE_VALUE}</mark>
                                  </>
                                ),
                                kind: 'ok',
                              },
                            ]
                          : []
                      }
                    />
                  ),
                },
              ]}
            />
          ),
          nodes: {
            server: {},
            db: { tone: 'danger' },
            evil: { tone: got ? 'danger' : 'idle', busy: got, badge: got ? { text: '收到 cookie！', tone: 'yellow' } : null },
          },
          links: [
            { from: 'victim', to: 'evil' },
            { from: 'evil', to: 'term', kind: 'zoom' },
          ],
          flows: [{ id: 'leak', from: 'victim', to: 'evil', token: 'cookie', label: `GET /c?${clip(COOKIE, 18)}`, start: 1.3, end: 2.7 }],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 每個訪客都中招 ───────── */
    {
      id: 'everyone',
      label: '人人中招',
      title: '這則留言會一直在：每個來看文章的人都中招',
      text: (
        <>
          這就是儲存型最危險的地方：攻擊者<strong>只要留言一次</strong>。之後阿橘、小虎、咪醬……誰打開這篇文章，誰的瀏覽器就執行同一段程式，cookie 一個接一個送進攻擊者的主機。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const who = [
          { name: '阿橘', id: '91bc04d7e2', cls: 'cat', show: 0.5, hit: 1.9 },
          { name: '小虎', id: '3e5a7710cf', cls: 'other', show: 1.7, hit: 3.3 },
          { name: '咪醬', id: 'c48d2be961', cls: 'cat', show: 2.9, hit: 4.7 },
        ]
        const hits = who.filter((w) => t.at(w.hit))
        return {
          cols: COLS3,
          left: (
            <Stack
              items={[
                {
                  id: 'victim',
                  node: victimPage({
                    cookie: CHIP_LEAKED,
                    note: (
                      <div className="visitors">
                        {who.map(
                          (w) =>
                            t.at(w.show) && (
                              <div key={w.name} className={`visitor${t.at(w.hit) ? ' hit' : ''}`}>
                                <i className={`avatar lg ${w.cls}`} />
                                {w.name}也來看了
                                <small>{t.at(w.hit) ? '已被偷' : '載入中'}</small>
                              </div>
                            ),
                        )}
                      </div>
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
                  id: 'term',
                  node: (
                    <EvilTerminal
                      lines={[
                        { text: `GET /c?${COOKIE}　← 小美`, kind: 'ok' },
                        ...hits.map((w) => ({ text: `GET /c?session=DEMO-${w.id}　← ${w.name}`, kind: 'hit' as const })),
                      ]}
                    />
                  ),
                },
              ]}
            />
          ),
          nodes: {
            server: {},
            db: { tone: 'danger', badge: { text: '惡意留言還在', tone: 'pink' } },
            evil: { tone: 'danger', busy: true, badge: { text: `已收集 ${1 + hits.length} 個 cookie`, tone: 'yellow' } },
          },
          links: [
            { from: 'victim', to: 'evil' },
            { from: 'evil', to: 'term', kind: 'zoom' },
          ],
          flows: who.map((w) => ({ id: w.name, from: 'victim', to: 'evil', token: 'cookie' as const, label: `${w.name}的 cookie`, start: w.hit - 1.2, end: w.hit })),
          cursor: null,
        }
      },
    },

    /* ───────── 6. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：儲存型 XSS 為什麼最危險',
      text: (
        <>
          惡意程式不在攻擊者手上，而是<strong>存在網站自己的資料庫裡</strong>，由網站親手發給每一位訪客。只要那筆資料還在，攻擊就一直持續。
        </>
      ),
      duration: 2.2,
      scene: () => ({
        cols: COLS3,
        left: <Stack items={[{ id: 'victim', node: victimPage({ cookie: CHIP_LEAKED }) }]} />,
        right: (
          <Column
            items={[
              {
                id: 'recap',
                node: (
                  <Recap
                    title="儲存型 XSS 的三個特點"
                    points={[
                      <>
                        <b>惡意程式存在網站的資料庫裡。</b>留言、暱稱、個人簡介……任何「存起來再顯示」的欄位都可能是入口。
                      </>,
                      <>
                        <b>不需要騙任何人點連結。</b>受害者只是正常地瀏覽網站。
                      </>,
                      <>
                        <b>所有訪客都受影響，</b>而且會一直持續到那筆資料被刪掉為止。
                      </>,
                    ]}
                    foot={
                      <>
                        資料庫裡的內容也是「使用者輸入」，一樣不能相信。把它放進 HTML 之前要先做<b style={{ display: 'inline', color: 'inherit', fontSize: 'inherit' }}>輸出編碼</b>——「四層防禦」那一課會示範。
                      </>
                    }
                  />
                ),
              },
            ]}
          />
        ),
        nodes: { server: {}, db: { tone: 'danger' }, evil: { tone: 'danger' } },
        cursor: null,
      }),
    },
  ],
}
