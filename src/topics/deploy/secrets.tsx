import type { ReactNode } from 'react'
import { IconGauge, IconLock, IconMail } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Note } from '../../real/Browser'
import type { UrlPart } from '../../real/Browser'
import { ApBtn, ApCard, AppPage, EditorWin } from '../../real/ops'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import { answerBeat } from '../interview/beat'
import { CodeWin, LogWin, OpsBrowser, RepoPage, SetWin, TermWin } from './kit'
import { cmd, dim, hit, line, mark, ok, reveal, step } from './lines'

/* ═══════════════════════════════════════════════════════════════
   密鑰放哪裡
   一把 API key 寫死在程式碼裡 → 跟著 git push 公開 → 被掃描程式撿走、帳單暴增。
   解法：外洩的先作廢；程式只讀環境變數，值放 .env（不進 git）；
   正式環境由部署平台的 Secret 保管，部署時才注入。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.2, 0.38]

const CAST: SceneNode[] = [
  { id: 'dev', kind: 'person', name: '你（開發者）', at: [0.28, 0.14], info: '寫程式、push 程式碼的你。key 放在哪裡，是你決定的。' },
  { id: 'key', kind: 'key', name: 'API key', at: [0.72, 0.32], info: 'API key：呼叫付費服務的鑰匙。誰拿到它，誰就能用你的帳號、花你的錢。' },
  { id: 'repo', kind: 'doc', name: 'GitHub 公開 repo', at: [0.3, 0.56], info: '公開的 Git 倉庫：任何人都能看、能 clone，而且每一個 commit 的歷史都在。' },
  { id: 'evil', kind: 'evil', name: '掃描程式', at: [0.72, 0.82], info: '專門盯著公開 commit 的程式：看到長得像 key 的字串就撿走、拿去用。' },
  { id: 'server', kind: 'server', name: '正式伺服器', at: [0.72, 0.82], info: '正式環境的伺服器：從環境變數讀 key，程式碼裡沒有它。' },
]

const KEY = 'sk-live-7Hc2xQ9b4TnW'
const KEY_SHORT = 'sk-live-7Hc2…'
const NEW_KEY = 'sk-live-Np4w…'
const REPO_URL: UrlPart[] = [
  ['git.example', 'host'],
  ['/you/report-app/blob/main/src/ai.js', 'path'],
]
const SET_URL: UrlPart[] = [
  ['git.example', 'host'],
  ['/you/report-app/settings/secrets', 'path'],
]

/** src/ai.js。keyLine：第一行長什麼樣子 */
function aiCode(keyLine: CodeRow | CodeRow[]): CodeRow[] {
  return [
    ...(Array.isArray(keyLine) ? keyLine : [keyLine]),
    { text: '' },
    { text: 'export async function summarize(text) {' },
    { text: "  const res = await fetch('https://api.ai.example/v1/chat', {" },
    { text: "    method: 'POST'," },
    { text: '    headers: { Authorization: `Bearer ${API_KEY}` },' },
    { text: '    body: JSON.stringify({ text }),' },
    { text: '  })' },
    { text: '  return res.json()' },
    { text: '}' },
  ]
}

const HARD: CodeRow = { text: `const API_KEY = '${KEY}'`, marks: [mark(`'${KEY}'`, 'danger')] }

const left = (id: string, node: ReactNode) => <Stack items={[{ id, node }]} />
const right = (items: ColumnItem[]) => <Column items={items} />

/** AI 服務的用量頁（被盜用時數字一路往上跳） */
function usageWin(p: { calls: string; cost: string; from: string; bad: boolean; fresh?: boolean }) {
  return (
    <SetWin
      title="AI 服務 · 今天的用量"
      icon={<IconGauge size={14} />}
      chip="你的帳號"
      port="usage"
      portAt={0.3}
      rows={[
        { k: '呼叫次數', v: p.calls, tone: p.bad ? 'danger' : undefined, fresh: p.fresh },
        { k: '費用', v: p.cost, tone: p.bad ? 'danger' : undefined, note: p.bad ? '帳單算你的' : undefined, fresh: p.fresh },
        { k: '呼叫來源', v: p.from, tone: p.bad ? 'danger' : undefined },
      ]}
    />
  )
}

export const deploySecrets: SimLessonData = {
  id: 'deploy-secrets',
  title: '密鑰放哪裡',
  cast: CAST,
  next: nextStop('deploy-secrets'),
  beats: [
    /* ───────── 1. 寫死在程式碼裡 ───────── */
    {
      id: 'hardcode',
      label: '寫死在程式碼',
      title: '把 key 直接寫進程式碼：最快，也最危險',
      text: (
        <>
          <strong>key 寫在程式碼裡，程式碼去哪，key 就跟到哪。</strong>要呼叫 AI 服務，最快的寫法是把 API key 直接貼在第一行。程式跑得好好的，看不出任何問題——但這把 key 能用你的帳號呼叫付費服務，而且<strong>沒有設用量上限</strong>。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const typed = t.typed(KEY, 0.6, 14)
        const done = t.at(2.2)
        const run = t.at(3.4)
        return {
          cols: COLS,
          left: left(
            'ed',
            <CodeWin
              title="src/ai.js"
              chip="你的電腦"
              chipTone="green"
              files={[{ name: 'ai.js', dirty: !run }]}
              active="ai.js"
              port="code"
              portAt={0.2}
              rows={aiCode(done ? { ...HARD, tone: t.at(5.2) ? 'danger' : undefined } : { text: `const API_KEY = '${typed}`, tone: 'active' })}
              foot={<>第 1 行 · 已存檔{run ? ' · 測試通過' : ''}</>}
            />,
          ),
          right: right([
            {
              id: 'term',
              grow: 1,
              node: <TermWin chip="你的電腦" chipTone="green" lines={reveal(t, [[run ? 0 : 99, cmd('npm run dev')], [3.8, dim('伺服器啟動：http://localhost:3000')], [4.4, line('POST /api/summarize')], [4.8, ok('200 · 摘要完成（呼叫 AI 服務成功）')]])} />,
            },
            {
              id: 'power',
              grow: 1,
              node: (
                <SetWin
                  title="這把 key 能做什麼"
                  icon={<IconLock size={14} />}
                  chip="AI 服務後台"
                  rows={[
                    { k: '能做什麼', v: '呼叫所有付費 API' },
                    { k: '費用算誰的', v: '你的帳號', tone: t.at(5.2) ? 'warn' : undefined },
                    { k: '用量上限', v: '沒有設定', tone: t.at(5.2) ? 'danger' : undefined, note: t.at(5.2) ? '誰拿到都能一直用' : undefined },
                  ]}
                />
              ),
            },
          ]),
          nodes: {
            dev: { busy: t.at(0.5) && !done },
            key: { tone: t.at(5.2) ? 'danger' : 'idle', badge: done ? { text: '寫死在程式碼', tone: 'pink' } : null },
          },
          links: [
            { from: 'dev', to: 'key' },
            { from: 'key', to: 'code', kind: 'zoom' },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 2. push 上 GitHub ───────── */
    {
      id: 'push',
      label: 'push 上去',
      title: 'git push：key 跟著程式碼一起公開了',
      text: (
        <>
          <strong>push 出去的那一刻，key 就不再只是你的了。</strong>repo 是公開的，任何人打開 src/ai.js 都看得到第 1 行。就算是私人 repo，每個有權限的人、每一份 clone、每一台 CI 也都拿得到——而且它會永遠留在 <strong>git 的歷史</strong>裡。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const pushed = t.at(3.4)
        const shown = t.at(4.0)
        return {
          cols: COLS,
          left: left(
            'repo',
            <OpsBrowser
              tab={shown ? 'report-app/src/ai.js' : 'report-app'}
              site="git"
              url={shown ? REPO_URL : REPO_URL.slice(0, 1).concat([['/you/report-app', 'path']])}
              loading={pushed && !shown}
              port="repoview"
              portY={0.3}
              note={
                shown &&
                t.at(4.8) && (
                  <Note tone="danger" arrow="left" style={{ left: 300, top: 114 }}>
                    任何人打開這一頁都看得到
                  </Note>
                )
              }
            >
              {shown ? (
                <RepoPage repo="you/report-app" path="src/ai.js" commit={<><b>加上摘要功能</b> · 你 · 剛剛</>} rows={aiCode({ ...HARD, tone: 'danger' })} />
              ) : (
                <RepoPage repo="you/report-app" path="README.md" commit={<><b>初始化專案</b> · 你 · 3 天前</>} lang="text" rows={['# report-app', '', '把長文件整理成摘要的小工具。']} />
              )}
            </OpsBrowser>,
          ),
          right: right([
            {
              id: 'term',
              grow: 1,
              node: (
                <TermWin
                  chip="你的電腦"
                  chipTone="green"
                  port="term"
                  portAt={0.3}
                  lines={reveal(t, [
                    [0.3, cmd('git add .')],
                    [0.9, cmd('git commit -m "加上摘要功能"')],
                    [1.3, dim('1 file changed, 10 insertions(+)')],
                    [1.9, cmd('git push origin main')],
                    [2.6, dim('Writing objects: 100% (4/4), done.')],
                    [3.2, ok('main -> main')],
                  ])}
                />
              ),
            },
            {
              id: 'vis',
              grow: 0.72,
              node: (
                <SetWin
                  title="repo 設定"
                  chip="you/report-app"
                  rows={[
                    { k: '可見度', v: '公開', tone: shown ? 'danger' : undefined, note: shown ? '任何人' : undefined },
                    { k: '誰能 clone', v: '任何人', tone: shown ? 'danger' : undefined },
                    { k: '歷史紀錄', v: '每個 commit 都留著', tone: shown ? 'warn' : undefined },
                  ]}
                />
              ),
            },
          ]),
          nodes: {
            dev: { busy: t.at(0.2) && !pushed },
            key: { tone: 'danger', badge: shown ? { text: '跟著 push 出去了', tone: 'pink' } : null },
            repo: { busy: pushed && !shown, tone: shown ? 'danger' : 'idle', badge: shown ? { text: '公開：裡面有 key', tone: 'pink' } : null },
          },
          links: [
            { from: 'term', to: 'dev' },
            { from: 'dev', to: 'repo' },
            { from: 'repo', to: 'repoview', kind: 'zoom' },
          ],
          flows: [{ id: 'push', from: 'dev', to: 'repo', token: 'secret', label: 'git push（連 key 一起）', start: 2.4, end: 3.4 }],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 被掃到 ───────── */
    {
      id: 'scan',
      label: '被掃到',
      title: '公開的 key，很快就會被撿走',
      text: (
        <>
          <strong>有人專門跑程式找公開的 key，找到就拿去用。</strong>這些程式日夜盯著所有公開 repo 的新 commit，看到長得像 key 的字串就試試看——常常只要幾分鐘。之後的每一次呼叫都算在<strong>你的帳號</strong>上，直到你發現為止。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const found = t.at(2.4)
        const using = t.at(4.0)
        const bill = t.at(5.6)
        return {
          cols: COLS,
          left: left(
            'scan',
            <TermWin
              title="掃描程式"
              chip="攻擊者的主機"
              chipTone="pink"
              portSide="right"
              port="scanner"
              portAt={0.3}
              lines={reveal(t, [
                [0.2, cmd('watch-commits --public --match "sk-live-"')],
                [0.6, dim('盯著所有公開 repo 的新 commit…')],
                [1.3, dim('[14:02:07] 檢查 3,812 個新 commit')],
                [2.4, hit(`[14:02:09] 找到 ${KEY_SHORT}  you/report-app · src/ai.js:1`)],
                [3.2, line('[14:02:10] 試用這把 key… 有效')],
                [4.0, hit('[14:02:11] 開始呼叫：每秒 40 次')],
              ])}
            />,
          ),
          right: right([
            {
              id: 'usage',
              grow: 1,
              node: usageWin({
                calls: step(t, [
                  [0, '12'],
                  [4.4, '2,104'],
                  [5.0, '18,330'],
                  [5.6, '48,210'],
                ]),
                cost: step(t, [
                  [0, 'US$ 0.40'],
                  [4.4, 'US$ 61'],
                  [5.0, 'US$ 488'],
                  [5.6, 'US$ 1,284'],
                ]),
                from: using ? '不認識的 IP × 37' : '你的伺服器',
                bad: using,
                fresh: using,
              }),
            },
            {
              id: 'mail',
              grow: 0.62,
              node: (
                <SetWin
                  title="收件匣"
                  icon={<IconMail size={14} />}
                  chip="你的信箱"
                  chipTone="yellow"
                  rows={bill ? [{ k: 'AI 服務', v: '【用量異常】今日費用已超過 US$1,000', tone: 'danger', fresh: true }] : [{ k: '—', v: '沒有新郵件' }]}
                  foot={bill ? <>發現的時候，帳單已經在跑了。</> : undefined}
                />
              ),
            },
          ]),
          nodes: {
            repo: { tone: 'danger' },
            key: { tone: 'danger', badge: found ? { text: '已外洩', tone: 'pink' } : null },
            evil: { busy: t.at(0.2) && !found, tone: found ? 'danger' : 'idle', badge: found ? { text: using ? '用你的 key 呼叫中' : '撿到 key', tone: 'pink' } : null },
            dev: { tone: bill ? 'danger' : 'idle', badge: bill ? { text: '帳單暴增', tone: 'pink' } : null },
          },
          links: [
            { from: 'repo', to: 'evil' },
            { from: 'evil', to: 'scanner', kind: 'zoom' },
          ],
          flows: [
            { id: 'grab', from: 'repo', to: 'evil', token: 'secret', label: KEY_SHORT, start: 2.4, end: 3.1 },
            { id: 'use', from: 'evil', to: 'usage', token: 'malicious', label: '用你的 key 呼叫', start: 4.0, end: 4.7 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 改成環境變數 ───────── */
    {
      id: 'env',
      label: '改成環境變數',
      title: '程式碼只寫 key 的名字，值放在程式碼以外',
      text: (
        <>
          <strong>程式碼裡只留 key 的名字，真正的值放在 git 管不到的地方。</strong>第一件事是到後台<strong>作廢外洩的那把</strong>、換一把新的——刪掉那一行沒用，git 歷史裡還有。接著程式改讀環境變數；開發時值寫在 <code>.env</code>（Node.js 不會自動讀它，要用 dotenv 套件或 <code>node --env-file=.env</code> 載入），並把 <code>.env</code> 加進 <code>.gitignore</code>，git 從此不會收它。
        </>
      ),
      duration: 9,
      scene: (t) => {
        const revoked = t.at(1.0)
        const fresh = t.at(1.7)
        const edit = t.at(2.8)
        const env = t.at(4.0)
        const status = t.at(5.6)
        const pushed = t.at(7.0)
        return {
          cols: COLS,
          left: left(
            'ed',
            <CodeWin
              title="src/ai.js"
              chip="你的電腦"
              chipTone="green"
              files={[{ name: 'ai.js', dirty: edit && !status }, { name: '.env', ignored: true }, { name: '.gitignore' }]}
              active="ai.js"
              port="code"
              portAt={0.2}
              rows={aiCode(
                edit
                  ? [
                      { text: `const API_KEY = '${KEY}'`, tone: 'del' },
                      { text: 'const API_KEY = process.env.AI_API_KEY', tone: 'add', marks: [mark('process.env.AI_API_KEY', 'safe')] },
                    ]
                  : { ...HARD, tone: 'danger' },
              )}
              foot={edit ? <>程式碼裡只剩「AI_API_KEY」這個名字</> : <>修改前</>}
            />,
          ),
          right: right([
            {
              id: 'keys',
              grow: 0.74,
              node: (
                <SetWin
                  title="AI 服務 · API keys"
                  icon={<IconLock size={14} />}
                  chip="① 先作廢"
                  chipTone="pink"
                  rows={[
                    { k: KEY_SHORT, v: revoked ? '已作廢' : '有效', tone: revoked ? 'safe' : 'danger', note: revoked ? '外洩的先停掉' : '外洩中', fresh: revoked && !fresh },
                    ...(fresh ? [{ k: NEW_KEY, v: '有效 · 剛建立', note: '換一把新的', fresh: true }] : []),
                  ]}
                />
              ),
            },
            {
              id: 'env',
              grow: 0.95,
              node: (
                <EditorWin
                  title=".env 與 .gitignore"
                  chip="② 值放這裡"
                  chipTone="green"
                  lang="sh"
                  rows={
                    env
                      ? [
                          { text: '# .env（只在你的電腦上）', tone: 'dimmed' },
                          { text: `AI_API_KEY=${NEW_KEY}`, tone: t.at(4.6) ? undefined : 'add' },
                          { text: '' },
                          { text: '# .gitignore：叫 git 不要收這些', tone: 'dimmed' },
                          { text: '.env', tone: t.at(4.8) ? 'add' : undefined, marks: [mark('.env', 'safe')] },
                          { text: 'node_modules/' },
                        ]
                      : [{ text: '（還沒建立）', tone: 'dimmed' }]
                  }
                />
              ),
            },
            {
              id: 'term',
              grow: 0.8,
              node: (
                <TermWin
                  chip="你的電腦"
                  chipTone="green"
                  caret={false}
                  port="term"
                  portAt={0.4}
                  lines={reveal(t, [
                    [status ? 0 : 99, cmd('git status')],
                    [5.9, ok('modified:  src/ai.js')],
                    [6.0, ok('modified:  .gitignore')],
                    [6.3, dim('（.env 被 .gitignore 忽略，不會進 git）')],
                    [7.0, cmd('git commit -am "改讀環境變數"; git push')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            dev: { busy: edit && !status, tone: pushed ? 'safe' : 'idle' },
            key: { name: env ? '.env' : 'API key', tone: env ? 'safe' : 'danger', badge: env ? { text: '只在你的電腦', tone: 'green' } : null },
            repo: { tone: pushed ? 'safe' : 'warn', badge: pushed ? { text: '只有程式碼', tone: 'green' } : null },
            evil: { tone: 'idle', badge: revoked ? { text: '舊 key 失效了', tone: 'yellow' } : null },
          },
          links: [
            { from: 'dev', to: 'key' },
            { from: 'dev', to: 'repo' },
            { from: 'key', to: 'code', kind: 'zoom' },
          ],
          flows: [{ id: 'push', from: 'dev', to: 'repo', token: 'request', label: 'git push（沒有 key）', start: 7.2, end: 8.0 }],
          cursor: null,
        }
      },
    },

    /* ───────── 5. CI 從 Secret 注入 ───────── */
    {
      id: 'ci',
      label: 'Secret 注入',
      title: '正式環境：key 由平台保管，部署時才交給伺服器',
      text: (
        <>
          <strong>正式環境的 key 交給部署平台保管，部署那一刻才交給伺服器。</strong>把 key 存進 repo 的 <strong>Secrets</strong>（或雲端平台的 Secret 管理服務），GitHub 的 Secrets 存進去後畫面上就看不到值。CI 部署時把它<strong>注入成環境變數</strong>，部署腳本再設定到伺服器上；GitHub 會把 log 裡原樣出現的值遮成 <code>***</code>（值被改寫或編碼過就不一定遮得到，所以別把它印出來）——程式碼和 git 從頭到尾都沒有它。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const saved = t.at(1.4)
        const deploy = t.at(3.0)
        const inject = t.at(4.4)
        const done = t.at(6.4)
        return {
          cols: COLS,
          left: left(
            'set',
            <OpsBrowser tab="Settings · Secrets" site="git" url={SET_URL} port="secrets" portY={0.5}>
              <AppPage brand={<span className="dp-repo-name">you/report-app</span>} color="#2c2823" crumb="Settings" side={['General', 'Collaborators', 'Secrets', 'Actions'].map((s) => <span key={s} className={s === 'Secrets' ? 'on' : ''}>{s}</span>)}>
                <h4>Secrets</h4>
                <p>存進去之後只看得到名字，看不到值；只有部署流程讀得到。</p>
                {secretList(saved)}
                <ApCard title="新增一個 Secret" tone={saved ? undefined : 'info'}>
                  <div className="dp-form">
                    <label>名稱</label>
                    <span className="dp-input">AI_API_KEY</span>
                    <label>值</label>
                    <span className="dp-input">{saved ? '' : t.typed('••••••••••••••', 0.1, 16)}</span>
                    <ApBtn primary pressed={t.at(1.1) && !saved} cur="add">
                      儲存
                    </ApBtn>
                  </div>
                </ApCard>
              </AppPage>
            </OpsBrowser>,
          ),
          right: right([
            {
              id: 'yml',
              grow: 1,
              node: (
                <EditorWin
                  title=".github/workflows/deploy.yml"
                  chip="CI 的部署流程"
                  chipTone="lav"
                  lang="yaml"
                  port="ci"
                  portAt={0.3}
                  rows={[
                    { text: 'on:' },
                    { text: '  push: { branches: [main] }' },
                    { text: 'jobs:' },
                    { text: '  deploy:' },
                    { text: '    runs-on: ubuntu-latest' },
                    { text: '    steps:' },
                    { text: '      - uses: actions/checkout@v4' },
                    { text: '      - run: npm ci && npm run build' },
                    { text: '      - run: ./deploy.sh', tone: deploy && !done ? 'active' : undefined },
                    { text: '        env:' },
                    { text: '          AI_API_KEY: ${{ secrets.AI_API_KEY }}', tone: inject && !done ? 'active' : undefined, marks: [mark('${{ secrets.AI_API_KEY }}', 'safe')] },
                  ]}
                />
              ),
            },
            {
              id: 'log',
              grow: 0.72,
              node: (
                <LogWin
                  title="部署紀錄"
                  chip="CI"
                  empty="（等待 push 觸發部署）"
                  lines={reveal(t, [
                    [deploy ? 0 : 99, { lv: 'INFO', text: 'Run npm ci && npm run build' }],
                    [3.6, { lv: 'INFO', text: 'Run ./deploy.sh' }],
                    [inject ? 4.4 : 99, { lv: 'INFO', text: 'AI_API_KEY: ***', tone: 'safe' }],
                    [done ? 0 : 99, { lv: 'OK', text: '部署完成 · 伺服器已讀到 AI_API_KEY' }],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            dev: { tone: 'safe' },
            key: { name: 'Secrets', at: [0.74, 0.42], busy: inject && !t.at(5.2), tone: 'safe', badge: saved && !inject ? { text: '加密保管', tone: 'green' } : null },
            repo: { tone: 'safe', busy: deploy && !inject },
            server: { at: [0.62, 0.88], busy: t.at(5.2) && !done, tone: done ? 'safe' : 'idle', badge: done ? { text: '從環境變數讀 key', tone: 'green' } : null },
          },
          links: [
            { from: 'dev', to: 'repo' },
            { from: 'repo', to: 'server' },
            { from: 'key', to: 'server' },
            { from: 'key', to: 'secrets', kind: 'zoom' },
          ],
          flows: [
            { id: 'p', from: 'dev', to: 'repo', token: 'request', label: 'git push', start: 2.4, end: 3.0 },
            { id: 'd', from: 'repo', to: 'server', token: 'layers', label: 'CI 部署（程式碼）', start: 3.4, end: 4.4 },
            { id: 'k', from: 'key', to: 'server', token: 'secret', label: '部署時才注入', start: 4.5, end: 5.2 },
          ],
          cursor: saved ? (t.at(1.8) ? { to: 'other:add', hide: true } : { to: 'other:add' }) : t.at(0.5) ? { to: 'other:add', press: t.at(1.1) } : null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('deploy-secrets', {
      nodes: { key: { name: 'Secrets', at: [0.74, 0.42], tone: 'safe' }, repo: { tone: 'safe', at: [0.3, 0.3] }, server: { tone: 'safe', at: [0.5, 0.82] } },
      links: [
        { from: 'repo', to: 'server' },
        { from: 'key', to: 'server' },
      ],
    }),
  ],
}

/** repo 設定頁上的 Secret 清單 */
function secretList(saved: boolean) {
  const rows: { name: string; when: string; fresh?: boolean }[] = [
    ...(saved ? [{ name: 'AI_API_KEY', when: '剛剛', fresh: true }] : []),
    { name: 'DB_PASSWORD', when: '3 天前' },
  ]
  return (
    <div className="dp-set">
      <h6>Repository secrets</h6>
      {rows.map((r) => (
        <div key={r.name} className={`dp-set-row${r.fresh ? ' safe fresh' : ''}`}>
          <b>{r.name}</b>
          <span>••••••••••••</span>
          <em>更新於 {r.when}</em>
        </div>
      ))}
    </div>
  )
}

