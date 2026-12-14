import type { ReactNode } from 'react'
import { nextStop } from '../../course/registry'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import type { UrlPart } from '../../real/Browser'
import { ApCard, Checks, Kv, Tag } from '../../real/ops'
import type { CheckItem, KvRow } from '../../real/ops'
import { DataTable, Raw, Sec, Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { IntBrowser, LoginPage } from './kit'
import { AppHome, IdpLogin } from './pages'

/* ═══════════════════════════════════════════════════════════════
   SSO 單一登入
   公司裡有請假、報帳、客戶管理好幾個系統。
   先看「每個系統各一組帳密」的問題，再看 SSO 怎麼把「確認你是誰」
   集中交給一個身分提供者：導過去登入 → 帶回有簽章的證明 → 系統驗證後放行。
   最後只講差異：OIDC、SAML、LDAP。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.41, 0.22, 0.37]

const CAST: SceneNode[] = [
  { id: 'leave', kind: 'server', name: '請假系統', at: [0.3, 0.22], info: '公司內部的一個系統。用了 SSO 之後，它不收密碼，只驗證身分提供者發的證明。' },
  { id: 'expense', kind: 'server', name: '報帳系統', at: [0.3, 0.72], info: '另一個內部系統。和請假系統信任同一個身分提供者。' },
  { id: 'crm', kind: 'server', name: '客戶管理', at: [0.3, 0.86], info: '第三個系統。沒有接 SSO 時，它有自己的一份帳號密碼。' },
  { id: 'idp', kind: 'shield', name: '身分提供者', at: [0.72, 0.46], info: '身分提供者（IdP）：公司統一的登入中心，例如 Entra ID、ADFS。只有它看得到密碼，驗證成功後發出有簽章的證明。' },
  { id: 'dir', kind: 'database', name: 'AD 公司目錄', at: [0.42, 0.8], info: '公司的帳號目錄（Active Directory）。員工帳號、群組都存在這裡。' },
]

const hostUrl = (h: string, path = '/'): UrlPart[] => [
  [h, 'host'],
  [path, 'path'],
]

/* ───────── 系統登入後的首頁 ───────── */

/** 打字的游標：account → password → mfa → 登入 */
function loginCursor(t: Timeline, times: { account?: number; password?: number; mfa?: number; press: number }): CursorSpec | null {
  if (t.at(times.press + 0.4)) return { to: 'you:login', hide: true }
  if (t.at(times.press - 0.5)) return { to: 'you:login', press: t.at(times.press) }
  if (times.mfa !== undefined && t.at(times.mfa - 0.2)) return { to: 'you:mfa', dx: 0.6 }
  if (times.password !== undefined && t.at(times.password - 0.2)) return { to: 'you:password', dx: 0.6 }
  if (times.account !== undefined && t.at(times.account - 0.3)) return { to: 'you:account', dx: 0.6 }
  return null
}

function focusAt(t: Timeline, times: { account?: number; password?: number; mfa?: number; press: number }): 'account' | 'password' | 'mfa' | null {
  if (t.at(times.press)) return null
  if (times.mfa !== undefined && t.at(times.mfa - 0.1)) return 'mfa'
  if (times.password !== undefined && t.at(times.password - 0.1)) return 'password'
  if (times.account !== undefined && t.at(times.account - 0.2)) return 'account'
  return null
}

/* ───────── 共用的版面 ───────── */

function view(left: ReactNode, right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: <Stack items={[{ id: 'browser', node: left }]} />,
    right: <Column items={right} />,
  }
}

const LEAVE_COLOR = '#5b8f6a'
const EXPENSE_COLOR = '#c27a3a'

const AUTHORIZE: UrlPart[] = [
  ['login.corp.example', 'host'],
  ['/authorize?client_id=leave-app&redirect_uri=…', 'path'],
]

/** 一個證明（ID token）的內容 */
const TOKEN_HEAD = '{ "alg": "RS256", "kid": "corp-2026" }'
const TOKEN_BODY = `{
  "iss": "https://login.corp.example",
  "aud": "leave-app",
  "sub": "u-1029",
  "name": "王小明",
  "exp": 1796979600
}`

export const intSso: SimLessonData = {
  id: 'int-sso',
  title: 'SSO 單一登入',
  cast: CAST,
  next: nextStop('int-sso'),
  beats: [
    /* ───────── 1. 每個系統各一組帳密 ───────── */
    {
      id: 'many',
      label: '各自一組帳密',
      title: '每個系統各一組帳密：記不住，離職也關不乾淨',
      text: (
        <>
          <strong>每個系統各記一組帳密，員工記不住，離職時也很難全部關掉。</strong>請假、報帳、客戶管理各有自己的登入頁、自己存一份密碼。員工離職，得記得到每一個系統去停用——漏掉一個，離職的人就還進得去。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const a = { account: 0.5, password: 1.2, press: 1.9 }
        const b = { account: 2.4, password: 3.1, press: 3.8 }
        const c = { account: 4.3, password: 5.0, press: 5.7 }
        const stage = t.at(c.account - 0.4) ? 'crm' : t.at(b.account - 0.4) ? 'expense' : 'leave'
        const left = t.at(6.4)
        const back = t.at(7.4)
        const rows = [
          { sys: '請假系統', acc: 'wang', shown: t.at(a.press) },
          { sys: '報帳系統', acc: 'wang01', shown: t.at(b.press) },
          { sys: '客戶管理', acc: 'xwang', shown: t.at(c.press) },
        ]
        const page =
          stage === 'leave' ? (
            <LoginPage brand="請假系統" color={LEAVE_COLOR} title="登入請假系統" account={t.typed('wang', a.account, 9)} password={t.typed('Leave#2024', a.password, 14)} focus={focusAt(t, a)} pressed={t.at(a.press) && !t.at(a.press + 0.2)} />
          ) : stage === 'expense' ? (
            <LoginPage brand="報帳系統" color={EXPENSE_COLOR} title="登入報帳系統" account={t.typed('wang01', b.account, 9)} password={t.typed('Exp!pass99', b.password, 14)} focus={focusAt(t, b)} pressed={t.at(b.press) && !t.at(b.press + 0.2)} />
          ) : back ? (
            <AppHome brand="客戶管理" color="#7a5fb0" user="xwang">
              <ApCard tone="danger" title="這個帳號的主人，三個月前就離職了">
                <p style={{ fontSize: 11, lineHeight: 1.6 }}>其他兩個系統都停用了，只有這裡忘了——客戶資料還看得到。</p>
              </ApCard>
            </AppHome>
          ) : (
            <LoginPage brand="客戶管理" color="#7a5fb0" title="登入客戶管理" account={t.typed('xwang', c.account, 9)} password={t.typed('Crm_7788', c.password, 14)} focus={focusAt(t, c)} pressed={t.at(c.press) && !t.at(c.press + 0.2)} />
          )
        const host = stage === 'leave' ? 'leave.corp.example' : stage === 'expense' ? 'expense.corp.example' : 'crm.corp.example'
        const tab = stage === 'leave' ? '請假系統' : stage === 'expense' ? '報帳系統' : '客戶管理'
        return {
          ...view(
            <IntBrowser owner="小王的瀏覽器" tab={tab} site="app" url={hostUrl(host, back ? '/home' : '/login')}>
              {page}
            </IntBrowser>,
            [
              {
                id: 'accounts',
                node: (
                  <Win title="小王的帳號，散在三個系統" chip={left ? '三個月後：小王離職' : '各自一份'} chipTone={left ? 'pink' : 'yellow'} port="accounts" portAt={0.3}>
                    <DataTable
                      cols={['系統', '帳號', '密碼存在哪', '離職後']}
                      widths={['22%', '18%', '30%', '30%']}
                      rows={rows
                        .filter((r) => r.shown)
                        .map((r, i) => ({
                          cells: [r.sys, r.acc, '它自己的資料庫', left ? (i < 2 ? '已停用' : <b key="x">忘了停用</b>) : '—'],
                          tone: left ? (i < 2 ? 'safe' : 'danger') : undefined,
                          fresh: !left,
                        }))}
                    />
                    {t.at(5.9) && (
                      <div style={{ padding: '8px 12px', fontSize: 11, lineHeight: 1.65, fontFamily: 'var(--ui)', color: '#5a544c' }}>
                        三組帳號、三組密碼。員工要記三組（常常就寫在便利貼上），IT 要管三份——離職時要記得每一個系統都去停。
                      </div>
                    )}
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            leave: { at: [0.3, 0.14], busy: stage === 'leave' && t.at(a.press) && !t.at(a.press + 0.4), tone: left ? 'safe' : 'idle', badge: t.at(a.press) ? { text: left ? '已停用' : '一組帳密', tone: left ? 'green' : 'yellow' } : null },
            expense: { at: [0.72, 0.44], busy: stage === 'expense' && t.at(b.press) && !t.at(b.press + 0.4), tone: left ? 'safe' : 'idle', badge: t.at(b.press) ? { text: left ? '已停用' : '一組帳密', tone: left ? 'green' : 'yellow' } : null },
            crm: { at: [0.32, 0.78], tone: left ? 'danger' : 'idle', badge: t.at(c.press) ? { text: left ? '還進得去' : '一組帳密', tone: left ? 'pink' : 'yellow' } : null },
          },
          links: [
            { from: 'browser', to: stage === 'leave' ? 'leave' : stage === 'expense' ? 'expense' : 'crm' },
            { from: 'crm', to: 'accounts', kind: 'zoom' },
          ],
          flows: [
            { id: 'a', from: 'browser', to: 'leave', token: 'secret', label: '帳密 #1', start: a.press, end: a.press + 0.4 },
            { id: 'b', from: 'browser', to: 'expense', token: 'secret', label: '帳密 #2', start: b.press, end: b.press + 0.4 },
            { id: 'c', from: 'browser', to: 'crm', token: 'secret', label: '帳密 #3', start: c.press, end: c.press + 0.4 },
            { id: 'd', from: 'browser', to: 'crm', token: 'malicious', label: '離職後登入', start: 6.9, end: 7.4 },
          ],
          cursor: stage === 'leave' ? loginCursor(t, a) : stage === 'expense' ? loginCursor(t, b) : t.at(6.0) ? null : loginCursor(t, c),
        }
      },
    },

    /* ───────── 2. 導向身分提供者 ───────── */
    {
      id: 'redirect',
      label: '導向登入',
      title: '導向身分提供者：系統不收密碼，把你送去統一的登入頁',
      text: (
        <>
          <strong>系統自己不收密碼，而是把你帶去公司統一的登入頁。</strong>打開請假系統，它回一個 <code>302</code>「請先去 login.corp.example 登入」。帳密和手機驗證碼（MFA）只輸入在<strong>身分提供者</strong>那一頁——請假系統從頭到尾看不到你的密碼。
        </>
      ),
      duration: 9.2,
      scene: (t) => {
        const go = t.at(0.9)
        const moved = t.at(1.7)
        const f = { account: 2.4, password: 3.8, mfa: 5.1, press: 6.4 }
        const sent = t.at(f.press + 0.1)
        const raw = moved
          ? 'HTTP/1.1 302 Found\nLocation: https://login.corp.example/authorize\n  ?client_id=leave-app\n  &redirect_uri=https://leave.corp.example/callback\n  &response_type=code\n  &scope=openid profile\n  &state=af0ifjsldkj'
          : null
        const who: KvRow[] = [
          { k: '請假系統', v: '看不到密碼，只等身分提供者的回覆', tone: moved ? 'safe' : undefined, note: '不收密碼' },
          { k: '身分提供者', v: '驗證帳密，再要手機驗證碼（MFA）', tone: t.at(f.account) ? 'info' : undefined, note: '只有它' },
        ]
        return {
          ...view(
            <IntBrowser owner="小王的瀏覽器" tab={moved ? '登入 - 公司帳號' : '請假系統'} site={moved ? 'idp' : 'app'} url={moved ? AUTHORIZE : hostUrl('leave.corp.example')} urlFocus={t.at(0.2) && !go} loading={go && !moved}>
              {moved ? (
                <IdpLogin
                  app="請假系統"
                  account={t.typed('wang@corp.example', f.account, 14)}
                  password={t.typed('Corp-2026!', f.password, 12)}
                  mfa={t.typed('482913', f.mfa, 8)}
                  focus={focusAt(t, f)}
                  pressed={t.at(f.press) && !t.at(f.press + 0.2)}
                />
              ) : (
                <div className="bw-blank">leave.corp.example</div>
              )}
            </IntBrowser>,
            [
              {
                id: 'raw',
                grow: 1.1,
                node: (
                  <Win title="請假系統回了什麼" chip="leave.corp.example" chipTone="green" port="raw" portAt={0.3}>
                    <Sec no={1} label="還沒登入：請你去身分提供者" show={!!raw} wait="等待回應…" grow>
                      {raw && <Raw text={raw} lang="http" marks={[{ text: 'login.corp.example', tone: 'warn' }, { text: 'client_id=leave-app', tone: 'safe' }]} />}
                    </Sec>
                  </Win>
                ),
              },
              {
                id: 'who',
                grow: 0.62,
                node: (
                  <Win title="誰看得到密碼？" chip="重點" chipTone="yellow">
                    <div style={{ padding: '6px 10px' }}>
                      <Kv rows={who} />
                    </div>
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            leave: { at: [0.3, 0.24], busy: go && !moved, badge: moved ? { text: '302：先去登入', tone: 'yellow' } : null },
            idp: { busy: (moved && !t.at(2.2)) || (sent && !t.at(f.press + 0.9)), badge: sent ? { text: '驗證帳密＋MFA', tone: 'blue' } : null },
          },
          links: [
            { from: 'browser', to: 'leave' },
            { from: 'browser', to: 'idp' },
            { from: 'leave', to: 'raw', kind: 'zoom' },
          ],
          flows: [
            { id: 'g', from: 'browser', to: 'leave', token: 'request', label: 'GET leave.corp.example', start: 0.9, end: 1.3 },
            { id: 'r', from: 'leave', to: 'browser', token: 'response', label: '302 → 去登入', start: 1.3, end: 1.7 },
            { id: 'l', from: 'browser', to: 'idp', token: 'request', label: '打開登入頁', start: 1.75, end: 2.2 },
            { id: 'p', from: 'browser', to: 'idp', token: 'secret', label: '帳密＋驗證碼', start: f.press + 0.1, end: f.press + 0.7 },
          ],
          cursor: go ? loginCursor(t, f) : { to: 'you:url', dx: 0.3 },
        }
      },
    },

    /* ───────── 3. 帶回 token／斷言 ───────── */
    {
      id: 'token',
      label: '帶回證明',
      title: '帶回證明：身分提供者發一張有簽章的 token',
      text: (
        <>
          <strong>登入成功後，身分提供者發一張「有簽章的證明」，帶回原本的系統。</strong>瀏覽器先帶著一次性的 <code>code</code> 回到請假系統，請假系統再拿 code 去身分提供者換 <strong>ID token</strong>。裡面寫著：誰發的（<code>iss</code>）、發給誰（<code>aud</code>）、這個人是誰、什麼時候過期。SAML 也是同一個想法，證明叫「斷言」，格式是 XML。
        </>
      ),
      duration: 9.0,
      scene: (t) => {
        const back = t.at(0.6)
        const code = t.at(1.5)
        const swap = t.at(2.6)
        const got = t.at(3.9)
        const n = [4.4, 5.2, 6.0].filter((s) => t.at(s)).length
        return {
          ...view(
            <IntBrowser
              owner="小王的瀏覽器"
              tab={back ? '請假系統' : '登入 - 公司帳號'}
              site={back ? 'app' : 'idp'}
              url={back ? hostUrl('leave.corp.example', '/callback?code=Xb7f…') : AUTHORIZE}
              loading={back && !t.at(8.2)}
            >
              {back ? (
                <div className="sso-wait">
                  <span className="sso-spin" />
                  <b>登入中…</b>
                  {t.at(2.4) && (
                    <p>
                      瀏覽器只轉交一次性的 <code>code</code>。真正的證明（token）由請假系統在<strong>後台</strong>直接跟身分提供者換，不經過瀏覽器。
                    </p>
                  )}
                </div>
              ) : (
                <IdpLogin app="請假系統" account="wang@corp.example" password="Corp-2026!" mfa="482913" />
              )}
            </IntBrowser>,
            [
              {
                id: 'token',
                node: (
                  <Win title="ID token：解開來看" chip="有簽章的證明" chipTone="lav" port="tok" portAt={0.3}>
                    <Sec no={1} label="標頭：用哪一把金鑰簽的" show={n >= 1} wait={got ? '…' : '還沒拿到'}>
                      <Raw text={TOKEN_HEAD} lang="json" />
                    </Sec>
                    <Sec no={2} label="內容：誰發的、發給誰、這個人是誰、何時過期" show={n >= 2} wait="—" grow>
                      <Raw
                        text={TOKEN_BODY}
                        lang="json"
                        marks={[
                          { text: '"https://login.corp.example"', tone: 'warn' },
                          { text: '"leave-app"', tone: 'warn' },
                          { text: '1796979600', tone: 'warn' },
                        ]}
                      />
                    </Sec>
                    <Sec no={3} label="簽章：身分提供者用私鑰簽的" show={n >= 3} wait="—">
                      <Raw text="Q2hlY2sgbWUgd2l0aCB0aGUgcHVibGljIGtleQ…" lang="text" marks={[{ text: 'Q2hlY2sgbWUgd2l0aCB0aGUgcHVibGljIGtleQ…', tone: 'safe' }]} />
                    </Sec>
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            leave: { at: [0.3, 0.24], busy: code && !got },
            idp: { busy: (t.at(0.1) && !back) || (swap && !got), tone: 'safe', badge: back && !swap ? { text: '登入成功', tone: 'green' } : null },
          },
          links: [
            { from: 'browser', to: 'leave' },
            { from: 'browser', to: 'idp' },
            { from: 'leave', to: 'idp' },
            { from: 'leave', to: 'tok', kind: 'zoom' },
          ],
          flows: [
            { id: 'b', from: 'idp', to: 'browser', token: 'response', label: '302 → 回請假系統（附 code）', start: 0.2, end: 0.7 },
            { id: 'c', from: 'browser', to: 'leave', token: 'secret', label: 'code=Xb7f…', start: 0.9, end: 1.5 },
            { id: 's', from: 'leave', to: 'idp', token: 'request', label: '用 code 換 token', start: 2.6, end: 3.2 },
            { id: 't', from: 'idp', to: 'leave', token: 'secret', label: 'ID token', start: 3.3, end: 3.9 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 驗證後放行 ───────── */
    {
      id: 'verify',
      label: '驗證後放行',
      title: '驗證後放行：是真的、是給我的、還沒過期——開第二個系統也不用再輸密碼',
      text: (
        <>
          <strong>系統先檢查這張證明，對了才讓你進去。</strong>用身分提供者公開的金鑰驗<strong>簽章</strong>（被改過一個字就對不上），再看<strong>發行者</strong>、<strong>對象</strong>、<strong>期限</strong>。接著打開報帳系統：一樣被導去身分提供者，但你剛剛登入過了，它直接發一張新證明——<strong>不用再輸密碼</strong>，這就是「單一登入」。
        </>
      ),
      duration: 10.4,
      scene: (t) => {
        const steps = [0.4, 1.2, 2.0, 2.8, 3.6]
        const k = steps.filter((s) => t.at(s)).length
        const st = (i: number): CheckItem['state'] => (k > i + 1 ? 'ok' : k === i + 1 ? 'now' : 'todo')
        const inLeave = t.at(4.0)
        const second = t.at(5.4)
        const toIdp = t.at(6.1)
        const backExp = t.at(7.0)
        const inExp = t.at(7.9)
        const items: CheckItem[] = [
          { id: 'sig', label: '簽章：用身分提供者公開的金鑰驗證', desc: second ? undefined : '內容被改過一個字，簽章就對不上', state: st(0) },
          { id: 'iss', label: '發行者 iss = login.corp.example', desc: second ? undefined : '是我們信任的那一個身分提供者', state: st(1) },
          { id: 'aud', label: '對象 aud = leave-app', desc: second ? undefined : '發給別的系統的證明，不能拿來這裡用', state: st(2) },
          { id: 'exp', label: '期限 exp 還沒過', desc: second ? undefined : '過期的證明不收', state: st(3) },
          { id: 'ok', label: '放行：請假系統建立自己的登入狀態', state: k >= 5 ? 'ok' : 'todo' },
        ]
        const sso: CheckItem[] = [
          { id: '1', label: '報帳系統：你還沒登入 → 導去身分提供者', state: toIdp ? 'ok' : second ? 'now' : 'todo' },
          { id: '2', label: '身分提供者：你剛剛登入過了', desc: '不用再輸帳密、不用再按驗證碼', state: backExp ? 'ok' : toIdp ? 'now' : 'todo' },
          { id: '3', label: '帶著新證明回來（aud = expense-app）', state: inExp ? 'ok' : backExp ? 'now' : 'todo' },
        ]
        const browser = second ? (
          <IntBrowser
            owner="小王的瀏覽器"
            tab="報帳系統"
            site="app"
            tabsBefore={[{ title: '請假系統', site: 'app' }]}
            url={toIdp && !backExp ? [['login.corp.example', 'host'], ['/authorize?client_id=expense-app…', 'path']] : hostUrl('expense.corp.example', inExp ? '/home' : '/')}
            loading={!inExp}
          >
            {inExp ? (
              <AppHome brand="報帳系統" color={EXPENSE_COLOR} user="王小明">
                <ApCard tone="safe" title="沒有輸入任何密碼就進來了">
                  <p style={{ fontSize: 11, lineHeight: 1.6 }}>
                    同一個身分提供者、同一次登入。<Tag tone="safe">單一登入</Tag>
                  </p>
                </ApCard>
              </AppHome>
            ) : (
              <div className="bw-blank">{toIdp && !backExp ? 'login.corp.example：你已經登入了，帶你回去…' : 'expense.corp.example'}</div>
            )}
          </IntBrowser>
        ) : (
          <IntBrowser owner="小王的瀏覽器" tab="請假系統" site="app" url={hostUrl('leave.corp.example', inLeave ? '/home' : '/callback?code=Xb7f…')} loading={!inLeave}>
            {inLeave ? (
              <AppHome brand="請假系統" color={LEAVE_COLOR} user="王小明">
                <ApCard title="剩餘特休" right={<Tag tone="info">7 天</Tag>}>
                  <p style={{ fontSize: 11, lineHeight: 1.6, color: '#6f6961' }}>請假系統沒有存你的密碼——它只相信身分提供者發的證明。</p>
                </ApCard>
              </AppHome>
            ) : (
              <div className="bw-blank">驗證中…</div>
            )}
          </IntBrowser>
        )
        return {
          ...view(browser, [
            {
              id: 'checks',
              grow: second ? 1 : 1.4,
              node: (
                <Win title="請假系統檢查這張證明" chip={k >= 5 ? '放行' : '檢查中'} chipTone={k >= 5 ? 'green' : 'yellow'} port="checks" portAt={0.3}>
                  <Checks items={items} compact />
                </Win>
              ),
            },
            ...(second
              ? [
                  {
                    id: 'sso',
                    grow: 0.85,
                    node: (
                      <Win title="再開一個系統：報帳系統" chip={inExp ? '不用再輸密碼' : '…'} chipTone={inExp ? 'green' : 'yellow'} port="sso" portAt={0.3}>
                        <Checks items={sso} compact />
                      </Win>
                    ),
                  },
                ]
              : []),
          ]),
          nodes: {
            leave: { at: [0.3, 0.2], busy: !inLeave, tone: k >= 5 ? 'safe' : 'idle', badge: k >= 5 && !second ? { text: '放行', tone: 'green' } : null },
            ...(second ? { expense: { at: [0.3, 0.74] as [number, number], busy: !inExp, tone: inExp ? ('safe' as const) : ('idle' as const), badge: inExp ? { text: '沒輸密碼就進來', tone: 'green' as const } : null } } : {}),
            idp: { tone: 'safe', busy: toIdp && !backExp, badge: toIdp && !inExp ? { text: '已經登入過了', tone: 'blue' } : null },
          },
          links: [
            { from: 'browser', to: second ? 'expense' : 'leave' },
            { from: 'browser', to: 'idp' },
            { from: 'leave', to: 'idp' },
            ...(second ? [{ from: 'expense', to: 'idp' }] : []),
            { from: second ? 'expense' : 'leave', to: second ? 'sso' : 'checks', kind: 'zoom' as const },
          ],
          flows: [
            { id: 'g', from: 'browser', to: 'expense', token: 'request', label: 'GET expense.corp.example', start: 5.5, end: 5.9 },
            { id: 'r', from: 'expense', to: 'browser', token: 'response', label: '302 → 去登入', start: 5.9, end: 6.2 },
            { id: 'i', from: 'browser', to: 'idp', token: 'request', label: '已經登入了', start: 6.2, end: 6.6 },
            { id: 'b', from: 'idp', to: 'browser', token: 'secret', label: '新的證明', start: 6.6, end: 7.0 },
            { id: 'e', from: 'browser', to: 'expense', token: 'secret', label: '證明（aud = expense-app）', start: 7.1, end: 7.7 },
          ],
          cursor: second && !toIdp ? { to: 'you:url', dx: 0.3 } : null,
        }
      },
    },

    /* ───────── 5. OIDC、SAML、LDAP ───────── */
    {
      id: 'protocols',
      label: 'OIDC／SAML／LDAP',
      title: 'OIDC、SAML、LDAP：差在「密碼輸入在哪、帶回什麼」',
      text: (
        <>
          <strong>三個名字都跟登入有關，差別在：密碼輸入在哪裡、帶回什麼。</strong><strong>OIDC</strong> 和 <strong>SAML</strong> 都是在身分提供者登入、帶回有簽章的證明（一個是 JSON 的 token，一個是 XML 的斷言）。<strong>LDAP</strong> 是去公司目錄（AD）查帳密對不對：系統自己收密碼，每個系統都要再輸一次，所以它本身不算 SSO。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const on = t.at(5.0) ? 'ldap' : t.at(2.8) ? 'saml' : t.at(0.5) ? 'oidc' : null
        return {
          cols: COLS,
          left: (
            <Stack
              items={[
                {
                  id: 'proto',
                  node: (
                    <Win title="三種做法，各帶回什麼" chip="只看差異" chipTone="yellow" port="proto" portSide="right" portAt={0.3}>
                      <div className="proto">
                        <div className={`proto-item${on === 'oidc' ? ' on' : ''}`}>
                          <h6>
                            OIDC <em>新的 Web／App、雲端服務</em>
                          </h6>
                          <p>建在 OAuth 2.0 上的登入標準。在身分提供者登入，帶回 ID token（JSON，有簽章）。</p>
                          <Raw text={'{ "iss": "https://login.corp.example", "aud": "leave-app", "name": "王小明" }'} lang="json" />
                        </div>
                        <div className={`proto-item${on === 'saml' ? ' on' : ''}`}>
                          <h6>
                            SAML <em>企業內的舊系統、SaaS 企業方案</em>
                          </h6>
                          <p>較早的企業 SSO 標準。一樣在身分提供者登入，帶回 XML 格式、有簽章的「斷言」。</p>
                          <Raw text={'<saml:Assertion>\n  <saml:NameID>wang@corp.example</saml:NameID>\n</saml:Assertion>'} lang="html" />
                        </div>
                        <div className={`proto-item ldap${on === 'ldap' ? ' on' : ''}`}>
                          <h6>
                            LDAP <em>地端 AD、內部系統直接接</em>
                          </h6>
                          <p>查詢公司目錄的協定。系統自己收帳密，再拿去問 AD 對不對——帳號集中了，但密碼會經過每個系統。</p>
                          <Raw text={'bind  cn=wang,ou=staff,dc=corp,dc=example  ••••••  →  成功'} lang="text" />
                        </div>
                      </div>
                    </Win>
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
                      title="只記差異"
                      footLabel="不管哪一種"
                      foot={<>帳號都集中在一個地方：員工離職，在 AD 停用一次，所有接上 SSO 的系統都登不進去（已經登入中的，要等登入狀態過期或另外撤銷）——第一幕的問題就解決了。</>}
                    >
                      <table>
                        <thead>
                          <tr>
                            <th />
                            <th>密碼輸入在哪</th>
                            <th>帶回什麼</th>
                            <th>單一登入</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className={on === 'oidc' ? 'me' : ''}>
                            <td>
                              <b>OIDC</b>
                            </td>
                            <td>身分提供者</td>
                            <td>ID token（JSON）</td>
                            <td>✓</td>
                          </tr>
                          <tr className={on === 'saml' ? 'me' : ''}>
                            <td>
                              <b>SAML</b>
                            </td>
                            <td>身分提供者</td>
                            <td>斷言（XML）</td>
                            <td>✓</td>
                          </tr>
                          <tr className={on === 'ldap' ? 'me' : ''}>
                            <td>
                              <b>LDAP</b>
                            </td>
                            <td>每個系統自己</td>
                            <td>只回答對不對</td>
                            <td>✕ 每次都要輸</td>
                          </tr>
                        </tbody>
                      </table>
                    </Recap>
                  ),
                },
              ]}
            />
          ),
          nodes: {
            leave: { at: [0.28, 0.16], tone: 'safe' },
            idp: { at: [0.74, 0.34], tone: 'safe', busy: on === 'oidc' || on === 'saml', badge: on === 'oidc' ? { text: 'ID token（JSON）', tone: 'blue' } : on === 'saml' ? { text: '斷言（XML）', tone: 'lav' } : null },
            dir: { busy: on === 'ldap', badge: on === 'ldap' ? { text: '帳密對不對？', tone: 'yellow' } : null },
          },
          links: [
            { from: 'proto', to: 'leave' },
            { from: 'leave', to: 'idp' },
            { from: 'idp', to: 'dir' },
            { from: 'leave', to: 'dir' },
          ],
          flows: [
            { id: 'o', from: 'idp', to: 'leave', token: 'secret', label: 'ID token', start: 0.7, end: 1.4 },
            { id: 's', from: 'idp', to: 'leave', token: 'file', label: 'SAML 斷言', start: 3.0, end: 3.7 },
            { id: 'l', from: 'leave', to: 'dir', token: 'secret', label: 'bind 帳密', start: 5.2, end: 5.9 },
            { id: 'r', from: 'dir', to: 'leave', token: 'response', label: '成功', start: 6.0, end: 6.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('int-sso', {
      nodes: { leave: { at: [0.3, 0.22], tone: 'safe' }, expense: { at: [0.3, 0.72], tone: 'safe' }, idp: { tone: 'safe' } },
      links: [
        { from: 'leave', to: 'idp' },
        { from: 'expense', to: 'idp' },
      ],
    }),
  ],
}
