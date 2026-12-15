import type { ReactNode } from 'react'
import { IconCode, IconDatabase } from '../../components/icons'
import { Recap } from '../../lesson/Recap'
import type { SimLessonData } from '../../lesson/SimLesson'
import { DevTools, DtCookies, DtElements, DtNetwork, Note } from '../../real/Browser'
import type { BgTab, NetRow, UrlPart } from '../../real/Browser'
import { CodeLines, DataTable, Sec, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Bank, CatPage, Mail } from '../../real/sites'
import type { BankTx } from '../../real/sites'
import { Column, Stack } from '../../scene/Scene'
import type { SceneNode } from '../../scene/Scene'
import { AttackerBrowser, COOKIE, COOKIE_VALUE, ServerPanel, VictimBrowser, clip } from '../xss/kit'
import type { RawSpec } from '../xss/kit'

/* ═══════════════════════════════════════════════════════════════
   CSRF 跨站請求偽造
   攻擊者不偷 cookie，也讀不到回應——他只是讓小美的瀏覽器
   「替她」向銀行送出一個請求，而瀏覽器照慣例附上了 cookie。
   後兩幕示範怎麼擋：SameSite cookie、CSRF token。
   ═══════════════════════════════════════════════════════════════ */

/** 中欄要站伺服器、攻擊者主機和盾牌，所以寬一點 */
const COLS: [number, number, number] = [0.47, 0.215, 0.315]

const BANK: UrlPart = ['bank.example', 'host']
const BANK_URL: UrlPart[] = [BANK, ['/transfer', 'path']]
const CATS_URL: UrlPart[] = [
  ['evil.example', 'host'],
  ['/cats', 'path'],
]
const MAIL_URL: UrlPart[] = [
  ['mail.example', 'host'],
  ['/inbox', 'path'],
]
const TAB_BANK: BgTab = { title: '喵喵銀行', site: 'bank' }
const TAB_MAIL: BgTab = { title: '收件匣 - 喵郵', site: 'mail' }
const TAB_CATS: BgTab = { title: '會握手的貓', site: 'cats' }

const SHIELD_AT: [number, number] = [0.25, 0.72]
const CAST: SceneNode[] = [
  { id: 'bank', kind: 'server', name: 'bank.example', at: [0.4, 0.27], info: '喵喵銀行的伺服器：靠請求裡的 session cookie 認出「這是哪一位客戶」。' },
  { id: 'evil', kind: 'evil', name: 'evil.example', at: [0.69, 0.76], info: '攻擊者架的網站：一個看起來只是貓咪影片的網頁。' },
  { id: 's1', kind: 'shield', name: 'SameSite', at: SHIELD_AT, info: 'SameSite：cookie 的屬性。設成 Strict，別的網站發起的請求都不附上這個 cookie；設成 Lax，別的網站發起的 POST 不附上（點連結跳過來這類 GET 仍會附上）。' },
  { id: 's2', kind: 'shield', name: 'CSRF token', at: SHIELD_AT, info: 'CSRF token：伺服器放進表單的一段隨機字串，送出時要一起帶回來。別的網站讀不到，所以偽造不了。' },
]

/* ───────── 假資料 ───────── */

const TX_OLD: BankTx[] = [
  { what: '薪資入帳', amount: '+42,000', when: '週一' },
  { what: '貓砂 ×2', amount: '−598', when: '週日' },
]
const TX_FRIEND: BankTx = { what: '轉給 阿橘', amount: '−1,000', when: '09:12' }
const TX_FORGED: BankTx = { what: '轉給 attacker', amount: '−10,000', when: '剛剛', tone: 'danger', fresh: true }

/** 攻擊者網頁的原始碼（evil.example/cats） */
const TRAP = [
  '<h1>會握手的貓</h1>',
  '<video src="cat.mp4" autoplay></video>',
  '',
  '<form action="https://bank.example/transfer"',
  '      method="POST" hidden>',
  '  <input name="to" value="attacker">',
  '  <input name="amount" value="10000">',
  '</form>',
  '<script>document.forms[0].submit()</script>',
]

/** hot：目前要強調的那幾行（從 1 算） */
function trapPanel(hot: number[] = [], say?: ReactNode) {
  const rows: CodeRow[] = TRAP.map((text, i) => ({ text, tone: hot.includes(i + 1) ? 'danger' : undefined }))
  return (
    <Win title="cats.html" icon={<IconCode size={14} />} chip="evil.example 的網頁原始碼" chipTone="pink" port="page" portAt={0.7}>
      <Sec label="貓咪影片底下，藏著一張表單">
        <CodeLines lang="html" rows={rows} />
      </Sec>
      <Sec label="這幾行在做什麼" show={!!say} wait="…" grow flashKey={hot.join('-')}>
        {say}
      </Sec>
    </Win>
  )
}

/** /transfer 的伺服器程式；step：執行到哪一行（0 = 還沒開始） */
function transferCode(step: 0 | 1 | 2 | 3, who?: string, tone?: 'danger' | 'safe'): CodeRow[] {
  return [
    { text: `app.post('/transfer', (req, res) => {` },
    { text: `  const user = sessions[req.cookies.session]`, tone: step === 1 ? 'active' : undefined, val: step >= 1 && who ? `user = ${who}` : undefined, valTone: tone },
    { text: `  if (!user) return res.sendStatus(401)`, tone: step === 2 && tone === 'safe' ? 'active' : undefined },
    { text: `  transfer(user, req.body.to, req.body.amount)`, tone: step === 2 && tone !== 'safe' ? 'active' : undefined },
    { text: `  res.send('轉帳成功')`, tone: step === 3 ? 'active' : undefined },
    { text: `})` },
  ]
}

function bankPanel(p: { request?: RawSpec | null; code: (CodeRow | string)[]; response?: RawSpec | null; codeLabel?: string; responseLabel?: string }) {
  return <ServerPanel chip="bank.example 伺服器" request={p.request} code={p.code} codeLabel={p.codeLabel} response={p.response} responseLabel={p.responseLabel ?? '回傳給瀏覽器'} />
}

const FORGED_REQ = (cookie: boolean, extra = ''): RawSpec => ({
  text: `POST /transfer\nOrigin: https://evil.example\n${cookie ? `Cookie: ${COOKIE}` : '（沒有 Cookie 標頭）'}\n\nto=attacker&amount=10000${extra}`,
  marks: [
    { text: 'Origin: https://evil.example', tone: 'warn' },
    { text: `Cookie: ${COOKIE}`, tone: 'danger' },
    { text: '（沒有 Cookie 標頭）', tone: 'safe' },
    { text: 'to=attacker&amount=10000', tone: 'danger' },
  ],
})

/** 小美的瀏覽器停在貓咪網頁（銀行、信箱分頁還開著） */
function catsWindow(p: { loading?: boolean; ready?: boolean; hidden?: ReactNode; net?: NetRow[]; note?: ReactNode }) {
  return (
    <VictimBrowser
      tab={p.ready === false ? '載入中…' : '會握手的貓 - 貓奴日報'}
      site="cats"
      url={CATS_URL}
      tabsBefore={[TAB_BANK, TAB_MAIL]}
      cookie={null}
      loading={p.loading}
      note={p.note}
      devtools={
        p.net && (
          <DevTools tab="Network" height={112}>
            <DtNetwork rows={p.net} />
          </DevTools>
        )
      }
    >
      {p.ready !== false && <CatPage playing>{p.hidden}</CatPage>}
    </VictimBrowser>
  )
}

const NET_BASE: NetRow[] = [
  { name: 'cats', status: '200', type: 'document', domain: 'evil.example', initiator: 'Other' },
  { name: 'cat.mp4', status: '206', type: 'media', domain: 'evil.example', initiator: 'cats', tone: 'dim' },
]

const left = (...items: { id: string; node: ReactNode }[]) => <Stack items={items} />
const right = (node: ReactNode, id = 'side') => <Column items={[{ id, node }]} />

export const csrf: SimLessonData = {
  id: 'csrf',
  title: 'CSRF 跨站請求偽造',
  cast: CAST,
  next: { label: '下一課：SQL Injection', to: '/learn/sqli' },
  beats: [
    /* ───────── 1. 正常轉帳 ───────── */
    {
      id: 'normal',
      label: '正常轉帳',
      title: '小美轉帳給朋友：cookie 是瀏覽器自動附上的',
      text: (
        <>
          小美登入喵喵銀行後，瀏覽器裡多了一個 session cookie。之後她送給銀行的每個請求，瀏覽器都會<strong>自動附上這個 cookie</strong>——伺服器就是靠它認出「這是小美」。她轉 1,000 元給阿橘，一切正常。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const to = t.typed('阿橘', 0.8, 5)
        const amount = t.typed('1,000', 1.6, 9)
        const press = t.at(2.8)
        const arrived = t.at(3.9)
        const step = t.at(5.0) ? 3 : t.at(4.7) ? 2 : t.at(4.3) ? 1 : 0
        const back = t.at(6.4)
        return {
          cols: COLS,
          left: left({
            id: 'victim',
            node: (
              <VictimBrowser
                tab="轉帳 - 喵喵銀行"
                site="bank"
                url={BANK_URL}
                loading={press && !back}
                note={
                  t.at(6.9) && (
                    <Note arrow="up" style={{ right: 14, top: 6 }}>
                      每個送往銀行的請求，都會自動帶上它
                    </Note>
                  )
                }
              >
                <Bank
                  balance={back ? '49,000' : '50,000'}
                  txs={back ? [{ ...TX_FRIEND, when: '剛剛', fresh: true }, ...TX_OLD] : TX_OLD}
                  to={back ? '' : to}
                  amount={back ? '' : amount}
                  focus={press ? null : t.at(1.5) ? 'amount' : t.at(0.6) ? 'to' : null}
                  pressed={press && !t.at(3.0)}
                  toast={back ? { text: '轉帳成功：NT$ 1,000 → 阿橘' } : null}
                />
              </VictimBrowser>
            ),
          }),
          right: right(
            bankPanel({
              request: arrived ? { text: `POST /transfer\nCookie: ${COOKIE}\n\nto=阿橘&amount=1000`, marks: [{ text: `Cookie: ${COOKIE}`, tone: 'warn' }] } : null,
              code: transferCode(step as 0 | 1 | 2 | 3, '"小美"'),
              response: step === 3 ? { text: '200 OK　轉帳成功', lang: 'http' } : null,
            }),
          ),
          nodes: { bank: { busy: arrived && !t.at(5.4) } },
          links: [
            { from: 'victim', to: 'bank' },
            { from: 'bank', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'req', from: 'victim', to: 'bank', token: 'cookie', label: `POST /transfer ＋ ${clip(COOKIE, 18)}`, start: 2.9, end: 3.9 },
            { id: 'res', from: 'bank', to: 'victim', token: 'response', label: '200 OK · 轉帳成功', start: 5.4, end: 6.4 },
          ],
          cursor: t.at(3.4) ? { to: 'victim:send', hide: true } : t.at(2.3) ? { to: 'victim:send', press } : t.at(1.4) ? { to: 'victim:amount', dx: 0.4 } : t.at(0.3) ? { to: 'victim:to', dx: 0.4 } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 2. 攻擊者的網頁 ───────── */
    {
      id: 'trap',
      label: '攻擊者的網頁',
      title: '攻擊者做了一個貓咪網頁，裡面藏著一張表單',
      text: (
        <>
          攻擊者自己架了一個貓咪網頁，裡面藏著一張<strong>看不見的表單</strong>：目的地是銀行的轉帳網址，收款人填他自己，頁面一打開就自動送出。他不需要知道小美的密碼，也不需要偷到她的 cookie。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const k = t.at(5.2) ? 4 : t.at(3.8) ? 3 : t.at(2.4) ? 2 : t.at(1.0) ? 1 : 0
        const HOT = [[], [4], [5], [6, 7], [9]][k]
        const SAY = [
          null,
          <>
            表單要送去的地方，是<b>銀行的轉帳網址</b>。
          </>,
          <>
            <code>hidden</code>：整張表單藏起來，頁面上看不到。
          </>,
          <>
            收款人填 <b>attacker</b>，金額填 10,000。
          </>,
          <>
            頁面一載入就<b>自動送出</b>，不必等人按按鈕。
          </>,
        ][k]
        return {
          cols: COLS,
          left: left(
            {
              id: 'attacker',
              node: (
                <AttackerBrowser tab="會握手的貓 - 貓奴日報" site="cats" url={CATS_URL}>
                  <CatPage>{k >= 2 && <span className="ct-hidden">這裡有一張隱藏的表單</span>}</CatPage>
                </AttackerBrowser>
              ),
            },
            {
              id: 'victim',
              node: (
                <VictimBrowser tab="喵喵銀行" site="bank" url={[BANK, ['/', 'path']]}>
                  <Bank balance="49,000" txs={[TX_FRIEND, ...TX_OLD]} />
                </VictimBrowser>
              ),
            },
          ),
          right: right(trapPanel(HOT, SAY)),
          nodes: { bank: {}, evil: {} },
          links: [{ from: 'evil', to: 'page', kind: 'zoom' }],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 誘餌 ───────── */
    {
      id: 'bait',
      label: '誘餌',
      title: '一封信，一個看起來無害的連結',
      text: (
        <>
          小美早上登入過銀行，分頁還開著。這時她收到一封信，連結指向 <code>evil.example</code> 的貓咪影片——和銀行一點關係都沒有，看起來也沒什麼好怕的。她點了。
        </>
      ),
      duration: 6.4,
      scene: (t) => {
        const fresh = t.at(1.0)
        const open = t.at(2.3)
        const hover = t.at(3.6)
        return {
          cols: COLS,
          left: left({
            id: 'victim',
            node: (
              <VictimBrowser
                tab="收件匣 - 喵郵"
                site="mail"
                url={MAIL_URL}
                tabsBefore={[TAB_BANK]}
                cookie={null}
                status={hover && <>https://evil.example/cats</>}
                note={
                  t.at(4.3) && (
                    <Note tone="plain" arrow="down" style={{ left: 10, bottom: 30 }}>
                      只是貓咪網站的網址，看不出任何異狀
                    </Note>
                  )
                }
              >
                <Mail
                  fresh={fresh}
                  open={open}
                  hover={hover}
                  pressed={t.at(5.6)}
                  sender="貓奴日報"
                  subject="今日最療癒：會握手的貓（影片）"
                  from="貓奴日報 <daily@evil.example>"
                  button="看影片"
                  body={
                    <>
                      <p>小美您好，</p>
                      <p>今天的精選影片：一隻會握手的貓，3 小時就破 12 萬次觀看。</p>
                    </>
                  }
                />
              </VictimBrowser>
            ),
          }),
          right: right(trapPanel()),
          nodes: { bank: {}, evil: {} },
          links: [{ from: 'evil', to: 'page', kind: 'zoom' }],
          flows: [{ id: 'mail', from: 'evil', to: 'victim', token: 'mail', label: '一封「每日影片」', start: 0.15, end: 1.0 }],
          cursor: t.at(2.9) ? { to: 'victim:link', press: t.at(5.6) } : t.at(1.5) ? { to: 'victim:mail', press: open } : { to: 'victim:view' },
        }
      },
    },

    /* ───────── 4. 偷偷送出 ───────── */
    {
      id: 'forge',
      label: '偷偷送出',
      title: '頁面一打開，表單就替小美送出了轉帳',
      text: (
        <>
          貓咪頁面一載入，那張隱藏表單就自動送出。請求的目的地是 <code>bank.example</code>，所以瀏覽器<strong>照慣例附上銀行的 cookie</strong>。伺服器看到有效的 session，以為是小美自己按的，就照辦了。（這裡假設 cookie 沒有設 SameSite 限制；下面兩幕就是怎麼擋。）
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const loaded = t.at(2.2)
        const submit = t.at(3.1)
        const arrived = t.at(4.2)
        const step = t.at(5.6) ? 3 : t.at(5.2) ? 2 : t.at(4.7) ? 1 : 0
        return {
          cols: COLS,
          left: left({
            id: 'victim',
            node: catsWindow({
              loading: !loaded,
              ready: loaded,
              hidden: submit && <span className="ct-hidden">隱藏表單：已自動送出</span>,
              net: loaded
                ? [
                    ...NET_BASE,
                    ...(submit ? [{ name: 'transfer', status: t.at(6.6) ? '200' : '(pending)', type: 'document', domain: 'bank.example', initiator: 'cats:9', tone: 'danger' as const, fresh: true }] : []),
                  ]
                : undefined,
              note: t.at(6.9) && (
                <Note tone="danger" arrow="down" style={{ left: 170, bottom: 6 }}>
                  貓咪網頁發的請求，卻帶著銀行的 cookie
                </Note>
              ),
            }),
          }),
          right: right(
            bankPanel({
              request: arrived ? FORGED_REQ(true) : null,
              code: transferCode(step as 0 | 1 | 2 | 3, '"小美"', 'danger'),
              response: step === 3 ? { text: '200 OK　轉帳成功', lang: 'http', marks: [{ text: '轉帳成功', tone: 'danger' }] } : null,
            }),
          ),
          nodes: { bank: { busy: arrived && !t.at(5.9), tone: step >= 2 ? 'danger' : 'idle' }, evil: { busy: t.at(1.1) && !t.at(1.4) } },
          links: [
            { from: 'victim', to: 'bank' },
            { from: 'bank', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'get', from: 'victim', to: 'evil', token: 'request', label: 'GET /cats', start: 0.3, end: 1.1 },
            { id: 'html', from: 'evil', to: 'victim', token: 'malicious', label: 'HTML（藏著一張表單）', start: 1.4, end: 2.2 },
            { id: 'forged', from: 'victim', to: 'bank', token: 'cookie', label: `POST /transfer ＋ ${clip(COOKIE, 18)}`, start: 3.1, end: 4.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 錢轉走了 ───────── */
    {
      id: 'result',
      label: '錢轉走了',
      title: '小美什麼都沒按，錢已經轉出去了',
      text: (
        <>
          攻擊者從頭到尾<strong>沒看到小美的 cookie，也讀不到銀行的回應</strong>——他只是借小美的瀏覽器送了一個請求。這就是 CSRF（跨站請求偽造）：伺服器分不出「使用者自己按的」和「別的網站替他送的」。實際的攻擊還會把結果藏進看不見的框架，畫面上什麼都不會變。
        </>
      ),
      duration: 5.6,
      scene: (t) => {
        const shown = t.at(0.9)
        return {
          cols: COLS,
          left: left({
            id: 'victim',
            node: (
              <VictimBrowser
                tab="轉帳 - 喵喵銀行"
                site="bank"
                url={BANK_URL}
                tabsBefore={[TAB_BANK, TAB_MAIL]}
                loading={!shown}
                note={
                  t.at(2.4) && (
                    <Note tone="danger" arrow="up" style={{ left: 28, top: 208 }}>
                      剛才那個貓咪分頁，變成了銀行的「轉帳成功」
                    </Note>
                  )
                }
              >
                <Bank
                  balance={shown ? '39,000' : '49,000'}
                  txs={shown ? [TX_FORGED, TX_FRIEND, ...TX_OLD.slice(0, 1)] : [TX_FRIEND, ...TX_OLD]}
                  toast={shown ? { text: '轉帳成功：NT$ 10,000 → attacker', tone: 'danger' } : null}
                />
              </VictimBrowser>
            ),
          }),
          right: right(
            <Win title="transfers 資料表" icon={<IconDatabase size={14} />} chip="銀行的資料庫" chipTone="lav">
              <DataTable
                cols={['時間', '從', '到', '金額']}
                widths={['20%', '22%', '30%', '28%']}
                rows={[
                  { cells: ['09:12', '小美', '阿橘', '1,000'] },
                  ...(shown ? [{ cells: ['09:47', '小美', 'attacker', '10,000'], tone: 'danger' as const, fresh: true }] : []),
                ]}
              />
              <Sec label="在銀行看來" show={t.at(1.6)} wait="…" grow>
                <p style={{ fontFamily: 'var(--ui)', fontSize: 11.5, lineHeight: 1.6 }}>兩筆都帶著小美的 session cookie，看起來一模一樣——都是「小美本人」下的指令。</p>
              </Sec>
            </Win>,
            'db',
          ),
          nodes: { bank: { tone: 'danger' }, evil: { badge: shown ? { text: '收到 10,000 元', tone: 'yellow' } : null } },
          flows: [{ id: 'res', from: 'bank', to: 'victim', token: 'response', label: '200 OK · 轉帳成功', start: 0.1, end: 0.9 }],
          links: [{ from: 'victim', to: 'bank' }],
          cursor: null,
        }
      },
    },

    /* ───────── 6. SameSite ───────── */
    {
      id: 'samesite',
      label: '① SameSite',
      title: '第一層：SameSite——別的網站發的請求，不附 cookie',
      text: (
        <>
          登入時把 cookie 標成 <code>SameSite=Lax</code>。瀏覽器看到請求是<strong>別的網站發起的 POST</strong>，就不附上這個 cookie——伺服器收到的是一個沒登入的請求。Chrome 等瀏覽器已經把 Lax 當成預設值，但不是每個瀏覽器都一樣，明確寫出來最保險。
        </>
      ),
      duration: 9.6,
      scene: (t) => {
        const set = t.at(0.8)
        const visit = t.at(3.0)
        const submit = t.at(3.6)
        const arrived = t.at(4.6)
        const step = t.at(5.4) ? 2 : t.at(5.0) ? 1 : 0
        const back = t.at(6.7)
        return {
          cols: COLS,
          left: left({
            id: 'victim',
            node: visit ? (
              catsWindow({
                hidden: submit && <span className="ct-hidden">隱藏表單：已自動送出</span>,
                net: [...NET_BASE, ...(submit ? [{ name: 'transfer', status: back ? '401' : '(pending)', type: 'document', domain: 'bank.example', initiator: 'cats:9', tone: back ? ('safe' as const) : undefined, fresh: true }] : [])],
                note: back && t.at(7.2) && (
                  <Note tone="safe" arrow="down" style={{ left: 170, bottom: 6 }}>
                    跨站的 POST：瀏覽器沒有附上銀行的 cookie
                  </Note>
                ),
              })
            ) : (
              <VictimBrowser
                tab="喵喵銀行"
                site="bank"
                url={[BANK, ['/', 'path']]}
                devtools={
                  <DevTools tab="Application" height={104}>
                    <DtCookies
                      origin="https://bank.example"
                      rows={[{ name: 'session', value: COOKIE_VALUE, domain: 'bank.example', httpOnly: true, secure: true, sameSite: set ? 'Lax' : '', tone: set ? 'safe' : undefined, fresh: set }]}
                    />
                  </DevTools>
                }
              >
                <Bank balance="49,000" txs={[TX_FRIEND, ...TX_OLD]} />
              </VictimBrowser>
            ),
          }),
          right: right(
            visit ? (
              bankPanel({
                request: arrived ? FORGED_REQ(false) : null,
                code: transferCode(step as 0 | 1 | 2, 'undefined', 'safe'),
                response: step === 2 ? { text: '401 Unauthorized　請先登入', lang: 'http', marks: [{ text: '401 Unauthorized', tone: 'safe' }] } : null,
              })
            ) : (
              bankPanel({
                codeLabel: '登入成功時，這樣設定 cookie',
                code: [
                  { text: `res.cookie('session', id, {` },
                  { text: `  httpOnly: true,` },
                  ...(set ? [{ text: `  sameSite: 'lax',  // 別站發起的 POST 不附上`, tone: 'add' as const, marks: [{ text: `sameSite: 'lax'`, tone: 'safe' as const }] }] : []),
                  { text: `})` },
                ],
                responseLabel: '回應裡的標頭',
                response: { text: `Set-Cookie: ${COOKIE}; HttpOnly${set ? '; SameSite=Lax' : ''}`, lang: 'http', marks: [{ text: 'SameSite=Lax', tone: 'safe' }] },
              })
            ),
          ),
          nodes: { bank: { busy: arrived && !t.at(5.8), tone: back ? 'safe' : 'idle' }, evil: {}, s1: {} },
          links: [
            { from: 'victim', to: 'bank' },
            { from: 'bank', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'forged', from: 'victim', to: 'bank', token: 'empty', label: 'POST /transfer（沒有 cookie）', start: 3.6, end: 4.6 },
            { id: 'deny', from: 'bank', to: 'victim', token: 'safe', label: '401：沒登入', start: 5.8, end: 6.7 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. CSRF token ───────── */
    {
      id: 'token',
      label: '② CSRF token',
      title: '第二層：CSRF token——只有銀行自己的頁面知道的暗號',
      text: (
        <>
          銀行在每張表單裡放一個<strong>隨機的 token</strong>，送出時要一起帶回來。攻擊者的網頁可以替小美「送」請求，卻<strong>讀不到銀行的頁面</strong>（同源政策），所以不知道 token 是多少——伺服器一比對就拒絕。
        </>
      ),
      duration: 9.8,
      scene: (t) => {
        const shown = t.at(0.8)
        const visit = t.at(3.4)
        const submit = t.at(4.0)
        const arrived = t.at(5.0)
        const check = t.at(5.5)
        const deny = t.at(6.1)
        const back = t.at(7.2)
        const code: CodeRow[] = [
          { text: `app.post('/transfer', (req, res) => {` },
          { text: `  const user = sessions[req.cookies.session]` },
          {
            text: `  if (req.body.csrf !== user.csrf)`,
            tone: check && !deny ? 'active' : 'add',
            val: check ? '沒帶 token' : undefined,
            valTone: 'safe',
          },
          { text: `    return res.sendStatus(403)`, tone: deny ? 'active' : 'add' },
          { text: `  transfer(user, req.body.to, req.body.amount)` },
          { text: `})` },
        ]
        return {
          cols: COLS,
          left: left({
            id: 'victim',
            node: visit ? (
              catsWindow({
                hidden: submit && <span className="ct-hidden">隱藏表單：已自動送出</span>,
                net: [...NET_BASE, ...(submit ? [{ name: 'transfer', status: back ? '403' : '(pending)', type: 'document', domain: 'bank.example', initiator: 'cats:9', tone: back ? ('safe' as const) : undefined, fresh: true }] : [])],
                note: back && t.at(7.7) && (
                  <Note tone="safe" arrow="down" style={{ left: 170, bottom: 6 }}>
                    cookie 有帶，但少了 token：被拒絕
                  </Note>
                ),
              })
            ) : (
              <VictimBrowser
                tab="轉帳 - 喵喵銀行"
                site="bank"
                url={BANK_URL}
                devtools={
                  <DevTools tab="Elements" height={104}>
                    <DtElements
                      lines={[
                        { d: 0, html: '<form action="/transfer" method="POST">' },
                        ...(shown ? [{ d: 1, html: '<input type="hidden" name="csrf" value="k3J9…x7Qp">', tone: 'safe' as const, marks: [{ text: 'k3J9…x7Qp', tone: 'safe' as const }] }] : []),
                        { d: 1, html: '<input name="to"> <input name="amount">' },
                        { d: 0, html: '</form>' },
                      ]}
                    />
                  </DevTools>
                }
              >
                <Bank balance="49,000" txs={[TX_FRIEND, ...TX_OLD]} />
              </VictimBrowser>
            ),
          }),
          right: right(
            bankPanel({
              request: visit ? (arrived ? FORGED_REQ(true, '\n（沒有 csrf 欄位）') : null) : undefined,
              codeLabel: visit ? undefined : '送出時，多檢查一個 token',
              code,
              response: visit ? (deny ? { text: '403 Forbidden　token 不對', lang: 'http', marks: [{ text: '403 Forbidden', tone: 'safe' }] } : null) : undefined,
            }),
          ),
          nodes: { bank: { busy: arrived && !t.at(6.3), tone: back ? 'safe' : 'idle' }, evil: {}, s2: {} },
          links: [
            { from: 'victim', to: 'bank' },
            { from: 'bank', to: 'code', kind: 'zoom' },
          ],
          flows: [
            { id: 'forged', from: 'victim', to: 'bank', token: 'cookie', label: 'POST /transfer（有 cookie，沒有 token）', start: 4.0, end: 5.0 },
            { id: 'deny', from: 'bank', to: 'victim', token: 'safe', label: '403：拒絕', start: 6.3, end: 7.2 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 8. 回顧 ───────── */
    {
      id: 'recap',
      label: '回顧',
      title: '回顧：CSRF 是怎麼成立的',
      text: (
        <>
          XSS 是「在你的網站裡執行他的程式」；CSRF 是「從他的網站，借你的瀏覽器送請求」。兩者常被搞混，防法也不一樣。
        </>
      ),
      duration: 2.4,
      scene: () => ({
        cols: COLS,
        left: left({
          id: 'victim',
          node: (
            <VictimBrowser tab="喵喵銀行" site="bank" url={[BANK, ['/', 'path']]} tabsAfter={[TAB_CATS]}>
              <Bank balance="49,000" txs={[TX_FRIEND, ...TX_OLD]} />
            </VictimBrowser>
          ),
        }),
        right: right(
          <Recap
            title="CSRF 的三個環節"
            foot={
              <>
                cookie 設 <code>SameSite=Lax</code>（或 Strict），表單加 CSRF token，伺服器也可以檢查 <code>Origin</code>／<code>Sec-Fetch-Site</code>；會改資料的操作一律用 POST，不要用 GET。
              </>
            }
            points={[
              <>
                <b>瀏覽器會自動附上 cookie</b>，不管請求是哪個網頁發起的。
              </>,
              <>
                <b>伺服器只認 cookie</b>，分不出是使用者自己按的，還是別的網站替他送的。
              </>,
              <>
                <b>攻擊者讀不到回應</b>，但能讓轉帳、改密碼這類「動作」發生。
              </>,
            ]}
          />,
          'recap',
        ),
        nodes: { bank: { tone: 'safe' }, evil: {}, s1: { at: [0.16, 0.66], name: '' }, s2: { at: [0.36, 0.76], name: '' } },
        cursor: null,
      }),
    },
  ],
}
