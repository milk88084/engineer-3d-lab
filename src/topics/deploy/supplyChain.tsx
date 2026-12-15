import type { ReactNode } from 'react'
import { IconBug, IconCheck, IconShield } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Browser } from '../../real/Browser'
import { AppPage, Checks, EditorWin } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import type { CodeRow, TermLine } from '../../real/panels'
import { Column } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { TermWin } from './wire'

/* ═══════════════════════════════════════════════════════════════
   套件漏洞與更新
   自己的程式沒寫錯，網站一樣會被打：漏洞在套件裡。
   以真實事件為例：CVE-2025-29927（Next.js middleware 可以被繞過），
   修補版本 15.2.3 / 14.2.25 / 13.5.9 / 12.3.5。
   公開漏洞 → 攻擊者照公告去試 → audit／Dependabot 發現 → 升級與回歸測試
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.18, 0.4]

const CAST: SceneNode[] = [
  { id: 'app', kind: 'server', name: 'shop.example', at: [0.56, 0.2], info: '你的網站：用 Next.js 做的電商後台。你自己寫的程式沒有錯。' },
  { id: 'pkgs', kind: 'cache', name: 'node_modules', at: [0.73, 0.8], info: '專案用到的套件：直接裝的只有幾個，加上它們依賴的，常常有好幾百個——大部分程式碼都在這裡。' },
  { id: 'evil', kind: 'evil', name: '攻擊者', at: [0.3, 0.64], info: '不需要懂你的程式：照著公開的漏洞公告，去掃還沒更新的網站。' },
  { id: 'bot', kind: 'bot', name: 'Dependabot', at: [0.28, 0.66], info: 'Dependabot：拿你用的套件版本去比對漏洞資料庫，有問題就開 PR 通知你升級。' },
]

const OLD = '14.2.20'
const FIX = '14.2.25'
const HEADER = 'x-middleware-subrequest'

function upto<T>(t: Timeline, list: [number, T][]): T[] {
  return list.filter(([s]) => t.at(s)).map(([, x]) => x)
}

function layout(left: ColumnItem[], right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left: <Column items={left} />, right: <Column items={right} /> }
}

/* ───────── 1. package.json 與安全公告 ───────── */

function pkgRows(bad: boolean): CodeRow[] {
  return [
    { text: '{' },
    { text: '  "name": "shop-admin",' },
    { text: '  "dependencies": {' },
    { text: `    "next": "${OLD}",`, tone: bad ? 'danger' : undefined, marks: bad ? [{ text: OLD, tone: 'danger' }] : undefined },
    { text: '    "react": "18.3.1",' },
    { text: '    "react-dom": "18.3.1",' },
    { text: '    "zod": "3.23.8"' },
    { text: '  }' },
    { text: '}' },
  ]
}

function advisory(opts: { loading: boolean; hit: boolean; mine: boolean }): ReactNode {
  return (
    <Browser
      who="other"
      owner="公開資訊：誰都看得到"
      tab="Security Advisory · next"
      site="git"
      url={[
        ['github.com', 'host'],
        ['/advisories', 'path'],
      ]}
      loading={opts.loading}
      portY={0.4}
    >
      <AppPage brand="Security Advisories" color="#2c2823" crumb="npm / next">
        <div className="wr-adv">
          <div className="wr-adv-head">
            <span className="wr-sev">Critical 9.1</span>
            <h5>Next.js middleware 的權限檢查可以被繞過</h5>
          </div>
          <p>
            <code>CVE-2025-29927</code> · 2025 年 3 月公開
          </p>
          <p>
            用 middleware 檢查登入的網站，攻擊者在請求裡加一個特定的 header，就能讓 middleware <strong>整段被跳過</strong>。
          </p>
          <div className="wr-ver">
            <div className={opts.hit ? 'bad' : ''}>
              <b>受影響的版本</b>
              <span>15.0.0 – 15.2.2</span>
              <span>14.0.0 – 14.2.24</span>
              <span>13.0.0 – 13.5.8</span>
              <span>11.1.4 – 12.3.4</span>
            </div>
            <div className={opts.hit ? 'good' : ''}>
              <b>修補版本</b>
              <span>15.2.3</span>
              <span>14.2.25</span>
              <span>13.5.9</span>
              <span>12.3.5</span>
            </div>
          </div>
          {opts.mine && (
            <div className="wr-you danger">
              <IconBug size={13} />
              你的 next {OLD}：在受影響的範圍內
            </div>
          )}
        </div>
      </AppPage>
    </Browser>
  )
}

/* ───────── 2. middleware 與後台 ───────── */

function mwRows(state: 'idle' | 'check' | 'skipped'): CodeRow[] {
  const rows: CodeRow[] = [
    { text: 'export function middleware(req: NextRequest) {' },
    { text: "  const loginUrl = new URL('/login', req.url)" },
    { text: "  if (!req.cookies.get('session')) {" },
    { text: '    return NextResponse.redirect(loginUrl)' },
    { text: '  }' },
    { text: '  return NextResponse.next()' },
    { text: '}' },
    { text: "export const config = { matcher: '/admin/:path*' }" },
  ]
  if (state === 'check') return rows.map((r, i) => (i === 2 || i === 3 ? { ...r, tone: 'active' } : r))
  if (state === 'skipped') return rows.map((r, i) => (i >= 1 && i <= 6 ? { ...r, tone: 'dimmed' } : r))
  return rows
}

const ORDERS = [
  { cells: ['#1042', '王小明', '0912-345-678', '1,280'] },
  { cells: ['#1043', '林小美', '0922-118-205', '560'] },
]

/* ───────── 3. Dependabot 的 PR ───────── */

function prCard(opts: { checks: CheckItem[] }): ReactNode {
  return (
    <Win title="Pull request #87" icon={<IconShield size={14} />} chip="Dependabot 開的" chipTone="lav" port="pr" portAt={0.3}>
      <div className="wr-adv">
        <div className="wr-pr">
          <div className="wr-pr-title">
            <span className="wr-pr-state">Open</span>
            Bump next from {OLD} to {FIX}
          </div>
          <div className="wr-pr-meta">dependabot · 標籤 security · 附上安全公告與 changelog 的連結</div>
          <div className="wr-diff">
            <div className="ctx">package.json</div>
            <div className="del">{`-    "next": "${OLD}",`}</div>
            <div className="add">{`+    "next": "${FIX}",`}</div>
            <div className="ctx">package-lock.json（lock 檔一起更新）</div>
            <div className="del">{`-      "version": "${OLD}",`}</div>
            <div className="add">{`+      "version": "${FIX}",`}</div>
          </div>
        </div>
        <Checks items={opts.checks} compact />
      </div>
    </Win>
  )
}

/* ───────── 共用 ───────── */

const LINKS: CanvasLink[] = [{ from: 'app', to: 'pkgs' }]

const MY_TERM = { title: '終端機', chip: '你的電腦', chipTone: 'green' as const, port: 'term', portSide: 'right' as const, portAt: 0.3 }

export const deploySupplyChain: SimLessonData = {
  id: 'deploy-supplychain',
  title: '套件漏洞與更新',
  cast: CAST,
  next: nextStop('deploy-supplychain'),
  beats: [
    /* ───────── 1. 套件有公開漏洞 ───────── */
    {
      id: 'deps',
      label: '套件有漏洞',
      title: '你的程式沒寫錯，漏洞在套件裡',
      text: (
        <>
          <strong>專案裡大部分的程式碼不是你寫的，是套件。</strong>package.json 只列了幾個，裝進來的卻有好幾百個（套件也有自己的套件）。有一天，你用的 Next.js 被公布一個嚴重漏洞 <strong>CVE-2025-29927</strong>：middleware 的權限檢查可以被繞過。你的版本 {OLD} 正好在受影響範圍（自己用 next start 架設的網站會中；部署在 Vercel、Netlify 的不受影響）——自己的程式一行都沒寫錯，網站一樣有洞。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const mine = t.at(3.2)
        return {
          ...layout(
            [{ id: 'adv', node: advisory({ loading: t.at(0.3) && !t.at(1.2), hit: t.at(2.4), mine }) }],
            [
              {
                id: 'pkg',
                node: (
                  <EditorWin
                    title="package.json"
                    chip={mine ? '這一版有漏洞' : '你的專案'}
                    chipTone={mine ? 'pink' : 'yellow'}
                    files={[{ name: 'package.json' }, { name: 'package-lock.json' }]}
                    active="package.json"
                    rows={pkgRows(mine)}
                    lang="json"
                    port="pkgjson"
                    portAt={0.3}
                    foot={<>直接裝了 4 個套件 · 加上它們依賴的，node_modules 裡有好幾百個</>}
                  />
                ),
              },
            ],
          ),
          nodes: {
            app: { tone: t.at(4.4) ? 'warn' : 'idle', badge: t.at(4.4) ? { text: '程式沒寫錯，但有洞', tone: 'yellow' } : { text: `next ${OLD}`, tone: 'lav' } },
            pkgs: { tone: mine ? 'danger' : 'idle', badge: mine ? { text: '有公開漏洞', tone: 'pink' } : null },
          },
          links: [...LINKS, { from: 'app', to: 'pkgjson', kind: 'zoom' }],
          flows: [{ id: 'vuln', from: 'pkgs', to: 'app', token: 'malicious', label: '漏洞跟著套件進來', start: 3.6, end: 4.4 }],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 攻擊者利用 ───────── */
    {
      id: 'exploit',
      label: '攻擊者利用',
      title: '攻擊者照著公告去試',
      text: (
        <>
          <strong>漏洞一公開，攻擊者就照著公告去試——不需要懂你的程式。</strong>沒登入打開 /admin，middleware 把他導去登入頁；照公告在請求裡加一個 <code>{HEADER}</code> header，Next.js 就把 middleware <strong>整段跳過</strong>，後台直接打開。這也提醒一件事：權限不要只靠一道關卡，讀資料的地方要再檢查一次。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const skipped = t.at(3.9)
        const leaked = t.at(4.8)
        const lines: TermLine[] = upto(t, [
          [0.3, { text: 'curl -i https://shop.example/admin', kind: 'cmd' as const }],
          [1.6, { text: 'HTTP/1.1 307 Temporary Redirect' }],
          [1.8, { text: 'location: https://shop.example/login', kind: 'dim' as const }],
          [2.2, { text: '# 沒登入 → 被導去登入頁。照公告加一個 header 再試：', kind: 'dim' as const }],
          [3.0, { text: 'curl -i https://shop.example/admin \\', kind: 'cmd' as const }],
          [3.0, { text: `  -H "${HEADER}: middleware:middleware:middleware:middleware:middleware"` }],
          [4.6, { text: 'HTTP/1.1 200 OK', kind: 'hit' as const }],
          [4.8, { text: '<h1>後台：訂單管理</h1>', kind: 'hit' as const }],
        ])
        return {
          ...layout(
            [{ id: 'atk', node: <TermWin title="終端機" chip="攻擊者" chipTone="pink" port="term" portSide="right" portAt={0.3} lines={lines} /> }],
            [
              {
                id: 'mw',
                grow: 1.35,
                node: (
                  <EditorWin
                    title="middleware.ts"
                    chip={skipped ? '整段被跳過' : '沒登入就導去登入頁'}
                    chipTone={skipped ? 'pink' : 'green'}
                    files={[{ name: 'middleware.ts' }]}
                    active="middleware.ts"
                    rows={mwRows(skipped ? 'skipped' : t.at(1.0) && !t.at(1.7) ? 'check' : 'idle')}
                    port="mw"
                    portAt={0.3}
                    foot={skipped ? <b className="wr-bad">帶著這個 header 的請求，這段程式根本沒有執行</b> : <>每個 /admin 開頭的請求，都要先經過這裡</>}
                  />
                ),
              },
              {
                id: 'admin',
                grow: 0.65,
                node: (
                  <Win title="/admin 回傳的內容" icon={<IconBug size={14} />} chip={leaked ? '被看光了' : '後台'} chipTone={leaked ? 'pink' : 'lav'}>
                    {leaked ? <DataTable cols={['訂單', '客戶', '手機', '金額']} widths={['18%', '22%', '36%', '24%']} rows={ORDERS.map((r) => ({ ...r, tone: 'danger' as const, fresh: true }))} compact /> : <div className="wr-adv muted">（還沒拿到任何後台資料）</div>}
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            evil: { busy: (t.at(0.3) && !t.at(1.0)) || (t.at(3.0) && !t.at(3.9)), badge: leaked ? { text: '照公告就打進來', tone: 'pink' } : null },
            app: { tone: t.at(4.4) ? 'danger' : 'idle', busy: (t.at(1.0) && !t.at(1.6)) || (t.at(3.9) && !t.at(4.4)), badge: t.at(4.4) ? { text: '沒檢查就放行', tone: 'pink' } : null },
            pkgs: { tone: 'danger' },
          },
          links: [{ from: 'term', to: 'app' }, ...LINKS, { from: 'app', to: 'mw', kind: 'zoom' }],
          flows: [
            { id: 'a1', from: 'term', to: 'app', token: 'request', label: 'GET /admin', start: 0.5, end: 1.0 },
            { id: 'a2', from: 'app', to: 'term', token: 'response', label: '307 → /login', start: 1.1, end: 1.6 },
            { id: 'b1', from: 'term', to: 'app', token: 'malicious', label: '加一個 header', start: 3.2, end: 3.9 },
            { id: 'b2', from: 'app', to: 'term', token: 'malicious', label: '200：後台資料', start: 4.1, end: 4.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. audit／Dependabot 發現 ───────── */
    {
      id: 'audit',
      label: 'audit／Dependabot',
      title: '讓工具幫你盯：npm audit 與 Dependabot',
      text: (
        <>
          <strong>不用自己每天追新聞：工具會拿你用的版本去比對漏洞資料庫，有問題就通知你。</strong>在自己電腦跑 <code>npm audit</code>，或在 GitHub 開 <strong>Dependabot</strong>，它會直接開一個升級的 PR。版本由 <strong>lock 檔</strong>固定，每台機器裝到的都一樣——工具才比對得準，升級時也看得到改了什麼。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const st = (on: number, ok: number): CheckItem['state'] => (t.at(ok) ? 'ok' : t.at(on) ? 'now' : 'todo')
        return {
          ...layout(
            [
              {
                id: 'my',
                node: (
                  <TermWin
                    {...MY_TERM}
                    lines={upto(t, [
                      [0.3, { text: 'npm audit', kind: 'cmd' as const }],
                      [1.1, { text: '# npm audit report', kind: 'dim' as const }],
                      [1.3, { text: `next  14.0.0 - 14.2.24` }],
                      [1.5, { text: 'Severity: critical', kind: 'hit' as const }],
                      [1.7, { text: 'Authorization Bypass in Next.js Middleware' }],
                      [1.9, { text: 'fix available via `npm audit fix --force`', kind: 'ok' as const }],
                      [2.2, { text: '1 critical severity vulnerability', kind: 'hit' as const }],
                    ])}
                  />
                ),
              },
            ],
            [
              {
                id: 'pr',
                node: t.at(3.3) ? (
                  prCard({
                    checks: [
                      { id: 'test', label: 'CI：npm test', note: t.at(5.4) ? '通過' : '執行中…', state: st(4.2, 5.4) },
                      { id: 'build', label: 'CI：npm run build', note: t.at(6.2) ? '通過' : undefined, state: st(5.4, 6.2) },
                    ],
                  })
                ) : (
                  <Win title="Pull requests" icon={<IconShield size={14} />} chip="GitHub" chipTone="lav" port="pr" portAt={0.3}>
                    <div className="wr-adv muted">Dependabot 正在比對套件版本…</div>
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            bot: { busy: t.at(0.6) && !t.at(2.6), badge: t.at(2.6) ? { text: '找到 1 個嚴重漏洞', tone: 'pink' } : null },
            app: { tone: t.at(6.2) ? 'idle' : 'warn' },
            pkgs: { tone: 'danger' },
          },
          links: [{ from: 'bot', to: 'app' }, ...LINKS, { from: 'app', to: 'pr', kind: 'zoom' }],
          flows: [{ id: 'pr', from: 'bot', to: 'app', token: 'file', label: `PR：升級到 next ${FIX}`, start: 2.7, end: 3.3 }],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 升級與回歸測試 ───────── */
    {
      id: 'upgrade',
      label: '升級與回歸測試',
      title: '升級，再證明沒有改壞東西',
      text: (
        <>
          <strong>升級不只是改版本號：先看變更、跑測試、確認關鍵流程沒壞，再上線。</strong>修補版本通常只修漏洞、風險小，但一樣要驗證：自動測試、手動走過登入和後台，再用公告裡的方式自己打一次，確定被擋下。真的沒辦法馬上升級，先在反向代理把這個 header 擋掉，爭取時間。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const st = (on: number, ok: number): CheckItem['state'] => (t.at(ok) ? 'ok' : t.at(on) ? 'now' : 'todo')
        const blocked = t.at(5.4)
        const checks: CheckItem[] = [
          { id: 'log', label: '看 changelog', desc: '這一版只修安全問題，沒有破壞性變更', state: st(0, 0.9) },
          { id: 'test', label: '自動測試全部通過', state: st(1.4, 2.5) },
          { id: 'flow', label: '手動走一遍關鍵流程', desc: '登入、後台權限、結帳', state: st(2.7, 4.0) },
          { id: 'atk', label: '用公告的方式再打一次', desc: '應該被導去登入頁', state: st(4.2, 5.4) },
          { id: 'ship', label: '部署上線，觀察 log 與錯誤率', state: st(5.6, 6.6) },
        ]
        return {
          ...layout(
            [
              {
                id: 'my',
                node: (
                  <TermWin
                    {...MY_TERM}
                    lines={upto(t, [
                      [0.2, { text: `npm install next@${FIX}`, kind: 'cmd' as const }],
                      [1.0, { text: 'changed 1 package', kind: 'dim' as const }],
                      [1.4, { text: 'npm test', kind: 'cmd' as const }],
                      [2.4, { text: '✓ 全部測試通過', kind: 'ok' as const }],
                      [2.7, { text: 'npm run build', kind: 'cmd' as const }],
                      [3.6, { text: '✓ Compiled successfully', kind: 'ok' as const }],
                      [4.0, { text: '# 在測試環境，用公告裡的方式自己打一次', kind: 'dim' as const }],
                      [4.2, { text: `curl -i staging.shop.example/admin -H "${HEADER}: …"`, kind: 'cmd' as const }],
                      [5.2, { text: 'HTTP/1.1 307 Temporary Redirect → /login', kind: 'ok' as const }],
                    ])}
                  />
                ),
              },
            ],
            [
              {
                id: 'ck',
                grow: 1.55,
                node: (
                  <Win title="升級前後的檢查" icon={<IconCheck size={14} />} chip="回歸測試" chipTone="green" port="ck" portAt={0.3}>
                    <Checks items={checks} numbered compact />
                  </Win>
                ),
              },
              {
                id: 'tmp',
                grow: 0.75,
                node: (
                  <Win title="來不及馬上升級？" chip="暫時的做法" chipTone="yellow">
                    <div className="wr-adv">
                      <p>
                        在反向代理把外部送進來的 <code>{HEADER}</code> header 擋掉——官方公告建議的暫時做法。
                      </p>
                      <p>權限不要只靠 middleware：讀資料的 API 再檢查一次身分。</p>
                    </div>
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            bot: {},
            app: { tone: blocked ? 'safe' : 'idle', busy: t.at(1.4) && !t.at(3.6), badge: blocked ? { text: `next ${FIX}`, tone: 'green' } : null },
            pkgs: { tone: t.at(1.0) ? 'safe' : 'danger', badge: t.at(1.0) ? { text: '已修補', tone: 'green' } : null },
          },
          links: [...LINKS, { from: 'app', to: 'ck', kind: 'zoom' }],
          flows: [
            { id: 'up', from: 'app', to: 'pkgs', token: 'request', label: `next@${FIX}`, start: 0.3, end: 0.9 },
            { id: 'atk', from: 'term', to: 'app', token: 'malicious', label: '同一招', start: 4.3, end: 4.9 },
            { id: 'no', from: 'app', to: 'term', token: 'response', label: '307 → /login', start: 5.0, end: 5.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 面試這樣答 ───────── */
    answerBeat('deploy-supplychain', {
      nodes: { app: { tone: 'safe', at: [0.5, 0.24] }, pkgs: { tone: 'safe', at: [0.5, 0.76] } },
      links: [{ from: 'app', to: 'pkgs' }],
    }),
  ],
}
