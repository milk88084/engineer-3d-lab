import type { ReactNode } from 'react'
import { IconCheck, IconCode, IconLayers, IconServer, IconSteps } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import type { UrlPart } from '../../real/Browser'
import { ApBtn, ApCard, AppPage, Checks } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { CodeLines, DataTable, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { CodeWin, OpsBrowser, SetWin, TermWin } from './kit'
import { cmd, dim, hit, line, mark, ok, reveal } from './lines'
import './cicd.css'

/* ═══════════════════════════════════════════════════════════════
   從 push 到上線：CI/CD
   手動部署靠人記步驟 → CI：push 就自動 lint／test／build，沒過擋合併
   → pipeline 寫在 .github/workflows/ 的 YAML → CD：打包成映像檔、推到 registry、
   部署到 staging → 正式環境人工核准、Secrets 注入 → 健康檢查失敗自動回滾。
   比喻：CI/CD＝自動化的生產線；CI＝每次交作業都自動改考卷；CD＝考卷通過就把成品備好（持續交付），或直接自動出貨（持續部署）。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.18, 0.4]

const CAST: SceneNode[] = [
  { id: 'dev', kind: 'person', name: '你（開發者）', at: [0.3, 0.14], info: '寫程式、push 程式碼的你。有了 CI/CD，push 之後的事交給機器。' },
  { id: 'repo', kind: 'doc', name: 'GitHub repo', at: [0.7, 0.3], info: '放程式碼的地方（Git 倉庫）。生產線的設定檔也放在這裡，跟程式一起被版本控管。' },
  { id: 'runner', kind: 'bot', name: 'runner', at: [0.3, 0.5], info: 'runner：幫你跑生產線的機器。每次 push，它就照設定檔一步一步做：裝套件、測試、打包、部署。' },
  { id: 'registry', kind: 'cache', name: 'registry', at: [0.72, 0.66], info: 'registry：放成品的倉庫。打包好的映像檔放在這裡，每一個都貼著 commit 編號當標籤。' },
  { id: 'staging', kind: 'server', name: '測試環境 staging', at: [0.3, 0.86], info: '測試環境（staging）：彩排舞台。設定跟正式環境一樣，但給自己人試，壞了也不影響客戶。' },
  { id: 'prod', kind: 'server', name: '正式環境', at: [0.7, 0.88], info: '正式環境（production）：客戶真的在用的那一台。' },
  { id: 'boss', kind: 'person', name: '主管（核准的人）', at: [0.72, 0.34], info: '人工核准：出貨前主管蓋章。流程跑到正式環境前會停下來，等有權限的人按下核准。' },
  { id: 'key', kind: 'key', name: 'Secrets', at: [0.3, 0.6], info: 'Secrets：平台幫你保管的密碼。部署那一刻才交給伺服器，程式碼和 git 裡都沒有。' },
]

const SHA = '3f9c2a1'
const PREV = '8d41e07'
const IMG = 'ghcr.io/acme/shop'
const RUN_URL: UrlPart[] = [
  ['github.com', 'host'],
  ['/acme/shop/actions/runs/812', 'path'],
]

function layout(left: ColumnItem[], right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left: <Column items={left} />, right: <Column items={right} /> }
}

/** [開始, 完成] 秒數 → 檢查項目的狀態 */
const st = (t: Timeline, on: number, done: number, bad = false): CheckItem['state'] => (t.at(done) ? (bad ? 'bad' : 'ok') : t.at(on) ? 'now' : 'todo')

/* ───────── 每一行附白話說明的 YAML ───────── */

interface YRow {
  code: string
  note?: string
  /** 這一行屬於哪一步：跑到這一步時亮起來 */
  step?: number
  marks?: CodeRow['marks']
}

function yamlNotes({ title, chip, rows, now, done, port, foot }: { title: string; chip: ReactNode; rows: YRow[]; now: number; done: number; port?: string; foot?: ReactNode }): ReactNode {
  return (
    <Win title={title} icon={<IconCode size={14} />} chip={chip} chipTone="lav" port={port} portAt={0.3} portSide="right">
      <div className="ci-yaml">
        {rows.map((r, i) => {
          const tone: CodeRow['tone'] = r.step === undefined ? undefined : r.step === now ? 'active' : r.step < done ? 'safe' : undefined
          return (
            <div key={i} className={`ci-yrow${r.step !== undefined && r.step === now ? ' on' : ''}`}>
              <div className="ci-ycode">
                <CodeLines rows={[{ text: r.code, tone, marks: r.marks }]} lang="yaml" start={i + 1} />
              </div>
              <span className="ci-ynote">{r.note}</span>
            </div>
          )
        })}
      </div>
      {foot && <div className="ci-yfoot">{foot}</div>}
    </Win>
  )
}

/** 依時間：現在跑到第幾步（-1 = 還沒開始） */
function stepAt(t: Timeline, starts: number[]): number {
  let n = -1
  starts.forEach((s, i) => {
    if (t.at(s)) n = i
  })
  return n
}

/* ───────── 1. 手動部署 ───────── */

function manualScene(t: Timeline): BeatScene {
  const broken = t.at(6.0)
  const steps: CheckItem[] = [
    { id: 'pull', label: '拉最新的程式', state: st(t, 0.2, 0.8) },
    { id: 'test', label: '跑測試', desc: t.at(1.2) ? '趕時間，這次跳過了' : undefined, state: t.at(1.2) ? 'bad' : 'todo' },
    { id: 'build', label: '在自己電腦 build', state: st(t, 1.6, 2.6) },
    { id: 'up', label: '把檔案上傳到伺服器', state: st(t, 2.8, 3.8) },
    { id: 'restart', label: '重開服務', state: st(t, 4.0, 4.8) },
  ]
  return {
    ...layout(
      [
        {
          id: 'term',
          node: (
            <TermWin
              chip="你的電腦"
              chipTone="green"
              port="term"
              portSide="right"
              portAt={0.3}
              lines={reveal(t, [
                [0.2, cmd('git pull')],
                [1.2, dim('# 趕著上線，測試這次先不跑了')],
                [1.6, cmd('npm run build')],
                [2.6, ok('✓ build 完成（用的是你電腦上的套件）')],
                [2.8, cmd('scp -r dist/ deploy@prod:/srv/shop')],
                [4.0, cmd('ssh deploy@prod "sudo systemctl restart shop"')],
                [5.0, dim('# 客戶打電話來：網站打不開')],
                [5.6, cmd('ssh deploy@prod "journalctl -u shop -n 3"')],
                [6.0, hit("Error: Cannot find module 'dayjs'")],
                [6.6, dim('# 你的電腦有裝 dayjs，伺服器沒有——「我電腦上明明可以跑」')],
              ])}
            />
          ),
        },
      ],
      [
        {
          id: 'steps',
          grow: 1.1,
          node: (
            <Win title="手動上線的 SOP" icon={<IconSteps size={14} />} chip="全靠人記" chipTone="yellow" port="sop" portAt={0.3}>
              <Checks items={steps} numbered compact />
            </Win>
          ),
        },
        {
          id: 'who',
          grow: 0.9,
          node: (
            <SetWin
              title="現在線上跑的是哪一版？"
              icon={<IconServer size={14} />}
              chip={t.at(7.2) ? '沒人說得出來' : '正式環境'}
              chipTone={t.at(7.2) ? 'pink' : 'lav'}
              rows={[
                { k: '版本', v: t.at(7.2) ? '不知道：某個人電腦上 build 的' : '…', tone: t.at(7.2) ? 'danger' : undefined },
                { k: '對應的 commit', v: t.at(7.6) ? '查不到' : '…', tone: t.at(7.6) ? 'danger' : undefined },
                { k: '有沒有跑過測試', v: t.at(8.0) ? '沒有' : '…', tone: t.at(8.0) ? 'danger' : undefined },
              ]}
            />
          ),
        },
      ],
    ),
    nodes: {
      dev: { at: [0.5, 0.2], busy: t.at(0.2) && !t.at(4.8), badge: t.at(6.6) ? { text: '我電腦上可以跑啊', tone: 'yellow' } : null },
      prod: { at: [0.5, 0.78], tone: broken ? 'danger' : 'idle', busy: t.at(4.0) && !t.at(4.8), badge: broken ? { text: '網站打不開', tone: 'pink' } : null },
    },
    links: [{ from: 'term', to: 'dev' }, { from: 'dev', to: 'prod' }],
    flows: [
      { id: 'scp', from: 'dev', to: 'prod', token: 'file', label: 'scp 上傳', start: 3.0, end: 3.8 },
      { id: 'rs', from: 'dev', to: 'prod', token: 'request', label: '重開服務', start: 4.1, end: 4.8 },
    ],
    cursor: null,
  }
}

/* ───────── 2. CI：push 之後自動檢查 ───────── */

function prCard(t: Timeline): ReactNode {
  const red = t.at(4.6)
  const fixed = t.at(6.4)
  const green = t.at(8.4)
  const checks: CheckItem[] = fixed
    ? [
        { id: 'lint', label: 'CI / lint', note: t.at(7.0) ? '寫法檢查通過' : '執行中…', state: st(t, 6.4, 7.0) },
        { id: 'test', label: 'CI / test', note: t.at(7.8) ? '24 個測試都過了' : undefined, state: st(t, 7.0, 7.8) },
        { id: 'build', label: 'CI / build', note: green ? '打包成功' : undefined, state: st(t, 7.8, 8.4) },
      ]
    : [
        { id: 'lint', label: 'CI / lint', note: t.at(2.4) ? '寫法檢查通過' : t.at(1.6) ? '執行中…' : '等待中', state: st(t, 1.6, 2.4) },
        { id: 'test', label: 'CI / test', note: red ? '1 個測試沒過' : undefined, state: st(t, 2.4, 4.6, true) },
        { id: 'build', label: 'CI / build', note: red ? '前一步沒過，沒有執行' : undefined, state: red ? 'skip' : 'todo' },
      ]
  const blocked = red && !fixed
  return (
    <Win title="Pull request #142" icon={<IconCheck size={14} />} chip={green ? '可以合併' : blocked ? '被擋下來' : 'CI 檢查中'} chipTone={green ? 'green' : blocked ? 'pink' : 'lav'} port="pr" portAt={0.3}>
      <div className="ci-pr">
        <div className="ci-pr-title">
          <span className={`ci-pr-state${green ? ' ok' : ''}`}>Open</span>
          新增「滿千折百」優惠
        </div>
        <div className="ci-pr-meta">feature/discount → main · {fixed ? '2 個 commit' : '1 個 commit'}</div>
        <Checks items={checks} compact />
        <div className={`ci-merge${green ? ' ok' : blocked ? ' bad' : ''}`}>
          {green ? (
            <>
              <b>✓ 所有檢查都通過</b>
              <span className="ci-merge-btn">Merge pull request</span>
            </>
          ) : blocked ? (
            <>
              <b>✕ Merging is blocked</b>
              <span>有必要的檢查沒過：壞掉的程式進不了 main</span>
            </>
          ) : (
            <span>檢查跑完之前，不能合併</span>
          )}
        </div>
      </div>
    </Win>
  )
}

function ciScene(t: Timeline): BeatScene {
  const red = t.at(4.6)
  const fixed = t.at(6.4)
  return {
    ...layout(
      [
        {
          id: 'term',
          grow: 0.8,
          node: (
            <TermWin
              chip="你的電腦"
              chipTone="green"
              port="term"
              portSide="right"
              portAt={0.3}
              lines={reveal(t, [
                [0.2, cmd('git push origin feature/discount')],
                [1.0, dim("remote: Create a pull request for 'feature/discount' on GitHub by visiting:")],
                [1.2, dim('# 開了 PR #142，CI 自動開工')],
                [5.4, dim('# 看 log：滿千折百算錯了。修好再 push 一次')],
                [5.8, cmd('git commit -am "修正折扣計算" && git push')],
              ])}
            />
          ),
        },
        {
          id: 'log',
          grow: 1.2,
          node: (
            <TermWin
              title="runner 的執行紀錄"
              chip={fixed ? '第二次' : 'CI / test'}
              chipTone={red && !fixed ? 'pink' : 'lav'}
              caret={false}
              lines={
                fixed
                  ? reveal(t, [
                      [7.0, cmd('npm test')],
                      [7.6, ok('PASS  src/cart.test.ts')],
                      [7.8, ok('Tests: 24 passed, 24 total')],
                      [7.9, cmd('npm run build')],
                      [8.4, ok('✓ build 完成')],
                    ])
                  : reveal(t, [
                      [2.4, cmd('npm test')],
                      [3.4, hit('FAIL  src/cart.test.ts')],
                      [3.6, line('  ✕ 滿千折百 (5 ms)')],
                      [3.8, line('    Expected: 900')],
                      [3.9, line('    Received: 1000')],
                      [4.2, hit('Tests: 1 failed, 23 passed, 24 total')],
                      [4.6, hit('Error: Process completed with exit code 1.')],
                    ])
              }
            />
          ),
        },
      ],
      [{ id: 'pr', node: prCard(t) }],
    ),
    nodes: {
      dev: { at: [0.3, 0.16], busy: (t.at(0.2) && !t.at(1.0)) || (t.at(5.8) && !t.at(6.4)) },
      repo: { at: [0.7, 0.42], badge: t.at(1.2) ? { text: 'PR #142', tone: 'lav' } : null },
      runner: {
        at: [0.36, 0.8],
        busy: (t.at(1.4) && !red) || (fixed && !t.at(8.4)),
        tone: t.at(8.4) ? 'safe' : red && !fixed ? 'danger' : 'idle',
        badge: t.at(8.4) ? { text: '全部通過', tone: 'green' } : red && !fixed ? { text: '測試沒過', tone: 'pink' } : null,
      },
    },
    links: [
      { from: 'term', to: 'dev' },
      { from: 'dev', to: 'repo' },
      { from: 'repo', to: 'runner' },
      { from: 'runner', to: 'pr', kind: 'zoom' },
    ],
    flows: [
      { id: 'p1', from: 'dev', to: 'repo', token: 'request', label: 'git push', start: 0.3, end: 1.0 },
      { id: 'c1', from: 'repo', to: 'runner', token: 'task', label: '開工', start: 1.0, end: 1.6 },
      { id: 'p2', from: 'dev', to: 'repo', token: 'request', label: '修好再 push', start: 5.9, end: 6.4 },
      { id: 'c2', from: 'repo', to: 'runner', token: 'task', label: '再檢查一次', start: 6.4, end: 6.9 },
    ],
    cursor: null,
  }
}

/* ───────── 3. pipeline：一個 YAML 檔 ───────── */

const CI_YAML: YRow[] = [
  { code: 'name: CI', note: '生產線的名字' },
  { code: 'on:', note: '什麼時候開工' },
  { code: '  push:', note: '有人 push 到 main 時' },
  { code: '    branches: [main]' },
  { code: '  pull_request:', note: '有人開 PR 時也跑' },
  { code: 'jobs:', note: '工作站（job）清單' },
  { code: '  test:', note: '第一站：檢查' },
  { code: '    runs-on: ubuntu-latest', note: 'runner：一台 Linux' },
  { code: '    steps:', note: '這一站的步驟（step）' },
  { code: '      - uses: actions/checkout@v4', note: '把程式碼拿下來', step: 0 },
  { code: '      - uses: actions/setup-node@v4', note: '裝好 Node.js', step: 1 },
  { code: '        with:', step: 1 },
  { code: '          node-version: 22', note: '固定版本：每次都一樣', step: 1 },
  { code: '          cache: npm', note: '套件快取，跑得比較快', step: 1 },
  { code: '      - run: npm ci', note: '照 lock 檔裝套件', step: 2 },
  { code: '      - run: npm run lint', note: '檢查寫法', step: 3 },
  { code: '      - run: npm test', note: '跑自動測試', step: 4 },
  { code: '      - run: npm run build', note: '打包', step: 5 },
]

const CI_STARTS = [1.2, 2.0, 2.8, 4.0, 4.8, 6.0, 7.2]

function pipelineScene(t: Timeline): BeatScene {
  const now = stepAt(t, CI_STARTS)
  const runs: [string, string][] = [
    ['Run actions/checkout@v4', '1s'],
    ['Run actions/setup-node@v4', '3s'],
    ['Run npm ci', '18s'],
    ['Run npm run lint', '6s'],
    ['Run npm test', '12s'],
    ['Run npm run build', '21s'],
  ]
  const checks: CheckItem[] = runs.map(([label, sec], i) => ({ id: label, label, note: now > i ? sec : now === i ? '執行中…' : undefined, state: now > i ? 'ok' : now === i ? 'now' : 'todo' }))
  return {
    ...layout(
      [
        {
          id: 'yml',
          node: yamlNotes({ title: '.github/workflows/ci.yml', chip: '生產線的設定檔', rows: CI_YAML, now, done: now, port: 'yml', foot: <>放在 <code>.github/workflows/</code>，跟程式一起進 git：誰改了流程都查得到</> }),
        },
      ],
      [
        {
          id: 'run',
          grow: 1.2,
          node: (
            <Win title="Actions · job「test」" icon={<IconSteps size={14} />} chip={now >= 6 ? '全部通過 · 1m 1s' : now >= 0 ? 'runner 執行中' : '等待開工'} chipTone={now >= 6 ? 'green' : 'lav'} port="run" portAt={0.3}>
              <Checks items={checks} compact />
            </Win>
          ),
        },
        {
          id: 'words',
          grow: 0.8,
          node: (
            <SetWin
              title="名詞對照"
              icon={<IconLayers size={14} />}
              chip="白話"
              chipTone="yellow"
              rows={[
                { k: 'pipeline', v: '整條生產線：從拿程式碼到打包完成' },
                { k: 'job', v: '一個工作站：在一台 runner 上跑' },
                { k: 'step', v: '工作站裡的一個步驟：一行指令或一個現成工具' },
                { k: 'runner', v: '幫你跑生產線的機器' },
              ]}
            />
          ),
        },
      ],
    ),
    nodes: {
      repo: { at: [0.5, 0.22], badge: { text: 'ci.yml', tone: 'lav' } },
      runner: { at: [0.5, 0.74], busy: now >= 0 && now < 6, tone: now >= 6 ? 'safe' : 'idle', badge: now >= 6 ? { text: '全部通過', tone: 'green' } : now >= 0 ? { text: `第 ${now + 1} 步`, tone: 'lav' } : null },
    },
    links: [
      { from: 'yml', to: 'repo' },
      { from: 'repo', to: 'runner' },
      { from: 'runner', to: 'run', kind: 'zoom' },
    ],
    flows: [{ id: 'go', from: 'repo', to: 'runner', token: 'task', label: '照設定檔開工', start: 0.4, end: 1.2 }],
    cursor: null,
  }
}

/* ───────── 4. CD：映像檔 → registry → staging ───────── */

const CD_YAML: YRow[] = [
  { code: '  deploy-staging:', note: '第二站：部署到測試環境' },
  { code: '    needs: test', note: '第一站過了才開工' },
  { code: "    if: github.ref == 'refs/heads/main'", note: '只有 main 才部署' },
  { code: '    runs-on: ubuntu-latest' },
  { code: '    environment: staging', note: '目標：彩排舞台' },
  { code: '    permissions:' },
  { code: '      contents: read' },
  { code: '      packages: write', note: '允許把成品推進倉庫' },
  { code: '    env:' },
  { code: '      IMAGE: ghcr.io/acme/shop:${{ github.sha }}', note: '標籤＝commit 編號', marks: [mark('${{ github.sha }}', 'safe')] },
  { code: '      STAGING_URL: https://staging.shop.example', note: '測試環境的網址' },
  { code: '    steps:' },
  { code: '      - uses: actions/checkout@v4', step: 0 },
  { code: '      - uses: docker/login-action@v3', note: '登入成品倉庫', step: 0 },
  { code: '        with:', step: 0 },
  { code: '          registry: ghcr.io', step: 0 },
  { code: '          username: ${{ github.actor }}', step: 0 },
  { code: '          password: ${{ secrets.GITHUB_TOKEN }}', step: 0 },
  { code: '      - run: docker build -t $IMAGE .', note: '打包成映像檔', step: 1 },
  { code: '      - run: docker push $IMAGE', note: '送進 registry', step: 2 },
  { code: '      - run: ./deploy.sh staging $IMAGE', note: '換上新版', step: 3 },
  { code: '      - run: curl -fsS $STAGING_URL/health', note: 'smoke test：活著嗎', step: 4 },
]

const CD_STARTS = [0.8, 1.6, 3.2, 4.6, 6.0, 7.2]

function stagingScene(t: Timeline): BeatScene {
  const now = stepAt(t, CD_STARTS)
  const pushed = t.at(4.2)
  const live = t.at(5.6)
  const healthy = t.at(7.0)
  const prog: CheckItem[] = [
    { id: 'build', label: '打包成映像檔', state: st(t, 1.6, 3.0) },
    { id: 'push', label: '推到 registry（成品倉庫）', state: st(t, 3.2, 4.2) },
    { id: 'stg', label: '部署到 staging', state: st(t, 4.6, 5.6) },
    { id: 'smoke', label: 'smoke test：最重要的功能點一遍', state: st(t, 6.0, 7.0) },
  ]
  return {
    ...layout(
      [{ id: 'yml', node: yamlNotes({ title: '.github/workflows/ci.yml（接著寫）', chip: 'CD 這一段', rows: CD_YAML, now, done: now, port: 'yml' }) }],
      [
        {
          id: 'log',
          grow: 1.15,
          node: (
            <TermWin
              title="runner 的執行紀錄"
              chip="deploy-staging"
              chipTone="lav"
              port="log"
              portAt={0.3}
              caret={false}
              lines={reveal(t, [
                [1.6, cmd(`docker build -t ${IMG}:${SHA} .`)],
                [2.5, line(' => [4/5] RUN npm ci --omit=dev')],
                [2.8, ok(' => exporting to image')],
                [3.2, cmd(`docker push ${IMG}:${SHA}`)],
                [4.0, ok(`${SHA}: digest: sha256:9b1e4c… size: 1784`)],
                [4.6, cmd(`./deploy.sh staging ${IMG}:${SHA}`)],
                [5.6, ok(`staging：已換上 shop:${SHA}`)],
                [6.0, cmd('curl -fsS https://staging.shop.example/health')],
                [7.0, ok(`{"status":"ok","version":"${SHA}"}`)],
              ])}
            />
          ),
        },
        {
          id: 'prog',
          grow: 0.85,
          node: (
            <Win title="生產線進度" icon={<IconSteps size={14} />} chip={healthy ? '彩排成功' : '出貨中'} chipTone={healthy ? 'green' : 'lav'}>
              <Checks items={prog} compact />
            </Win>
          ),
        },
      ],
    ),
    nodes: {
      runner: { at: [0.3, 0.18], busy: t.at(1.6) && !t.at(4.2) },
      registry: { at: [0.72, 0.46], tone: pushed ? 'safe' : 'idle', badge: pushed ? { text: `shop:${SHA}`, tone: 'green' } : null },
      staging: { at: [0.34, 0.84], busy: t.at(4.6) && !live, tone: healthy ? 'safe' : 'idle', badge: healthy ? { text: '彩排 OK', tone: 'green' } : live ? { text: `shop:${SHA}`, tone: 'lav' } : null },
    },
    links: [
      { from: 'runner', to: 'registry' },
      { from: 'registry', to: 'staging' },
      { from: 'runner', to: 'staging' },
      { from: 'runner', to: 'log', kind: 'zoom' },
    ],
    flows: [
      { id: 'push', from: 'runner', to: 'registry', token: 'layers', label: 'docker push', start: 3.3, end: 4.2 },
      { id: 'pull', from: 'registry', to: 'staging', token: 'layers', label: '換上新版', start: 4.7, end: 5.6 },
      { id: 'hc', from: 'runner', to: 'staging', token: 'request', label: '/health', start: 6.1, end: 6.6 },
      { id: 'hc2', from: 'staging', to: 'runner', token: 'response', label: 'ok', start: 6.6, end: 7.0 },
    ],
    cursor: null,
  }
}

/* ───────── 5. 正式環境：人工核准 ───────── */

function runPage(t: Timeline): ReactNode {
  const approved = t.at(2.6)
  const deploying = approved && !t.at(6.4)
  const done = t.at(6.4)
  const node = (name: string, state: 'ok' | 'wait' | 'run' | 'todo', sub: string) => (
    <div className={`ci-job ${state}`}>
      <i>{state === 'ok' ? '✓' : state === 'wait' ? '⏸' : state === 'run' ? '…' : ''}</i>
      <b>{name}</b>
      <span>{sub}</span>
    </div>
  )
  return (
    <OpsBrowser tab="Actions · CI/CD #812" site="git" url={RUN_URL} port="run" portY={0.5}>
      <AppPage brand={<span className="dp-repo-name">acme/shop</span>} color="#2c2823" crumb="Actions · CI/CD #812">
        <div className="ci-graph">
          {node('test', 'ok', '1m 1s')}
          <span className="ci-arrow">→</span>
          {node('deploy-staging', 'ok', '1m 48s')}
          <span className="ci-arrow">→</span>
          {node('deploy-production', done ? 'ok' : deploying ? 'run' : 'wait', done ? '52s' : deploying ? '部署中' : '等待核准')}
        </div>
        <ApCard title={approved ? '已核准，部署到 production' : '需要核准才能部署到 production'} tone={approved ? 'safe' : 'warn'} cur="card">
          <p className="ci-approve-p">
            {approved ? (
              <>主管 核准了這次部署 · 對應 commit {SHA}「修正折扣計算」</>
            ) : (
              <>
                production 設定了 <b>Required reviewers</b>：要有權限的人按下核准，流程才會繼續。
              </>
            )}
          </p>
          {!approved && (
            <div className="ci-approve-row">
              <span className="ci-check">☑ production</span>
              <ApBtn primary pressed={t.at(2.2)} cur="approve">
                Approve and deploy
              </ApBtn>
            </div>
          )}
        </ApCard>
      </AppPage>
    </OpsBrowser>
  )
}

function approveScene(t: Timeline): BeatScene {
  const approved = t.at(2.6)
  const inject = t.at(4.2)
  const done = t.at(6.4)
  return {
    ...layout(
      [{ id: 'page', node: runPage(t) }],
      [
        {
          id: 'yml',
          grow: 1.15,
          node: (
            <CodeWin
              title=".github/workflows/ci.yml（最後一站）"
              chip="正式環境"
              chipTone="lav"
              lang="yaml"
              portSide="left"
              port="prodyml"
              rows={[
                { text: '  deploy-production:' },
                { text: '    needs: deploy-staging' },
                { text: '    runs-on: ubuntu-latest' },
                { text: '    environment: production', tone: !approved ? 'active' : undefined, val: '要人核准', valTone: 'safe' },
                { text: '    steps:' },
                { text: '      - run: ./deploy.sh production $IMAGE', tone: approved && !done ? 'active' : undefined },
                { text: '        env:' },
                { text: '          DB_PASSWORD: ${{ secrets.DB_PASSWORD }}', tone: inject && !done ? 'active' : undefined, marks: [mark('${{ secrets.DB_PASSWORD }}', 'safe')] },
              ]}
              foot={<>密碼部署時才從 Secrets 注入：上一課「密鑰放哪裡」看過</>}
            />
          ),
        },
        {
          id: 'cmp',
          grow: 0.85,
          node: (
            <Win title="兩種 CD 差在哪" icon={<IconLayers size={14} />} chip="白話" chipTone="yellow">
              <div className="ci-cmp">
                <div className={approved ? 'on' : ''}>
                  <b>持續交付</b>
                  <em>Continuous Delivery</em>
                  <span>隨時可以出貨，但上正式環境要人按一下。這一幕就是。</span>
                </div>
                <div>
                  <b>持續部署</b>
                  <em>Continuous Deployment</em>
                  <span>測試過了就自動上正式環境，不用人按。靠很完整的自動測試撐著。</span>
                </div>
              </div>
            </Win>
          ),
        },
      ],
    ),
    nodes: {
      runner: { at: [0.3, 0.16], busy: approved && !done, badge: !approved ? { text: '停下來等核准', tone: 'yellow' } : null },
      boss: { at: [0.72, 0.36], busy: t.at(1.2) && !approved, tone: approved ? 'safe' : 'idle', badge: approved ? { text: '已核准', tone: 'green' } : null },
      key: { at: [0.3, 0.62], busy: inject && !t.at(5.0), tone: 'safe' },
      prod: { at: [0.68, 0.86], busy: t.at(5.0) && !done, tone: done ? 'safe' : 'idle', badge: done ? { text: `shop:${SHA}`, tone: 'green' } : null },
    },
    links: [
      { from: 'run', to: 'runner' },
      { from: 'boss', to: 'runner' },
      { from: 'runner', to: 'prod' },
      { from: 'key', to: 'prod' },
      { from: 'runner', to: 'prodyml', kind: 'zoom' },
    ],
    flows: [
      { id: 'ok', from: 'boss', to: 'runner', token: 'safe', label: '核准', start: 2.6, end: 3.2 },
      { id: 'dep', from: 'runner', to: 'prod', token: 'layers', label: `shop:${SHA}`, start: 3.4, end: 4.6 },
      { id: 'sec', from: 'key', to: 'prod', token: 'secret', label: '部署時才注入', start: 4.3, end: 5.0 },
    ],
    cursor: approved ? { to: 'other:approve', hide: true } : t.at(0.8) ? { to: 'other:approve', press: t.at(2.2) } : null,
  }
}

/* ───────── 6. 健康檢查與回滾 ───────── */

function rollbackScene(t: Timeline): BeatScene {
  const bad = t.at(3.2)
  const back = t.at(5.6)
  const ok2 = t.at(6.8)
  const history = [
    { cells: ['14:02', PREV, '新增發票下載', '✓ 正常'], tone: undefined },
    ...(t.at(1.0) ? [{ cells: ['16:20', SHA, '修正折扣計算', bad ? '✕ 健康檢查失敗' : '部署中…'], tone: bad ? ('danger' as const) : undefined, fresh: true }] : []),
    ...(back ? [{ cells: ['16:21', PREV, '自動回滾', ok2 ? '✓ 正常（線上這一版）' : '換回中…'], tone: ok2 ? ('safe' as const) : undefined, fresh: true }] : []),
  ]
  return {
    ...layout(
      [
        {
          id: 'log',
          node: (
            <TermWin
              title="runner 的執行紀錄"
              chip="deploy-production"
              chipTone={bad && !ok2 ? 'pink' : 'lav'}
              port="log"
              portSide="right"
              portAt={0.3}
              caret={false}
              lines={reveal(t, [
                [0.2, cmd(`./deploy.sh production ${IMG}:${SHA}`)],
                [1.0, line(`production：已換上 shop:${SHA}`)],
                [1.4, cmd('./healthcheck.sh https://shop.example/health')],
                [2.0, hit('第 1 次：500 Internal Server Error')],
                [2.5, hit('第 2 次：500 Internal Server Error')],
                [3.0, hit('第 3 次：500 Internal Server Error')],
                [3.2, hit('Error: Process completed with exit code 1.')],
                [3.8, dim('# 健康檢查沒過 → 下一步 if: failure() 自動執行')],
                [4.4, cmd('./rollback.sh production')],
                [5.0, line(`找到上一個正常的版本：shop:${PREV}`)],
                [5.6, ok(`production：已換回 shop:${PREV}`)],
                [6.0, cmd('curl -fsS https://shop.example/health')],
                [6.8, ok(`{"status":"ok","version":"${PREV}"}`)],
              ])}
            />
          ),
        },
      ],
      [
        {
          id: 'yml',
          grow: 0.85,
          node: (
            <CodeWin
              title="ci.yml（deploy-production 的步驟）"
              chip="失敗就回滾"
              chipTone="lav"
              lang="yaml"
              portSide="left"
              port="rbyml"
              rows={[
                { text: '    steps:' },
                { text: '      - run: ./deploy.sh production $IMAGE', tone: t.at(0.2) && !t.at(1.4) ? 'active' : undefined },
                { text: '      - run: ./healthcheck.sh https://shop.example/health', tone: t.at(1.4) && !bad ? 'active' : bad ? 'danger' : undefined },
                { text: '      - if: failure()', tone: t.at(3.8) && !back ? 'active' : undefined, val: t.at(3.8) ? '前面失敗才跑' : undefined },
                { text: '        run: ./rollback.sh production', tone: t.at(4.4) && !back ? 'active' : back ? 'safe' : undefined },
              ]}
            />
          ),
        },
        {
          id: 'hist',
          grow: 1.15,
          node: (
            <Win title="正式環境的部署紀錄" icon={<IconServer size={14} />} chip={ok2 ? '查得到每一版' : '版本＝commit 編號'} chipTone={ok2 ? 'green' : 'lav'} port="hist" portAt={0.3}>
              <DataTable cols={['時間', '版本', '改了什麼', '狀態']} widths={['15%', '20%', '30%', '35%']} rows={history} compact />
              {ok2 && <div className="ci-hist-foot">線上是哪一版、哪個 commit 改的，一查就知道：第一幕的問題有答案了。</div>}
            </Win>
          ),
        },
      ],
    ),
    nodes: {
      runner: { at: [0.3, 0.2], busy: (t.at(0.2) && !t.at(1.0)) || (t.at(4.4) && !back) },
      registry: { at: [0.72, 0.44], badge: back ? { text: `取出 shop:${PREV}`, tone: 'lav' } : null },
      prod: {
        at: [0.42, 0.84],
        tone: ok2 ? 'safe' : bad ? 'danger' : 'idle',
        busy: (t.at(0.2) && !t.at(1.0)) || (back && !ok2),
        badge: ok2 ? { text: `回到 shop:${PREV}`, tone: 'green' } : bad ? { text: '新版不健康', tone: 'pink' } : t.at(1.0) ? { text: `shop:${SHA}`, tone: 'lav' } : null,
      },
    },
    links: [
      { from: 'log', to: 'runner' },
      { from: 'runner', to: 'prod' },
      { from: 'registry', to: 'prod' },
      { from: 'prod', to: 'hist', kind: 'zoom' },
    ],
    flows: [
      { id: 'd', from: 'runner', to: 'prod', token: 'layers', label: `shop:${SHA}`, start: 0.3, end: 1.0 },
      { id: 'h', from: 'runner', to: 'prod', token: 'request', label: '/health', start: 1.5, end: 2.0 },
      { id: 'e', from: 'prod', to: 'runner', token: 'malicious', label: '500', start: 2.0, end: 2.5 },
      { id: 'r', from: 'registry', to: 'prod', token: 'layers', label: `換回 shop:${PREV}`, start: 4.8, end: 5.6 },
    ],
    cursor: null,
  }
}

/* ───────── 課程 ───────── */

export const deployCicd: SimLessonData = {
  id: 'deploy-cicd',
  title: '從 push 到上線：CI/CD',
  cast: CAST,
  next: nextStop('deploy-cicd'),
  beats: [
    {
      id: 'manual',
      label: '手動部署',
      title: '手動部署：每次上線都靠人記步驟',
      text: (
        <>
          <strong>沒有自動化的時候，上線全靠人記得每一步，忘一步就出事。</strong>你在自己電腦 build、把檔案傳到伺服器、重開服務；某天趕時間沒跑測試，伺服器又少裝一個套件——「我電腦上明明可以跑（works on my machine）」。出事時，也沒人說得出線上跑的是哪一版。這就是 <strong>CI/CD（自動化的生產線）</strong>要解決的事。
        </>
      ),
      duration: 8.6,
      scene: manualScene,
    },
    {
      id: 'ci',
      label: 'CI',
      title: 'CI（持續整合）：每次 push，機器自動改考卷',
      text: (
        <>
          <strong>每次 push 程式，機器就自動檢查一遍；沒過，就不能合併。</strong>
          <strong>CI（Continuous Integration，持續整合）</strong>就像每次交作業都自動改考卷：你一開 <strong>PR</strong>（Pull Request，請別人審核、合併的請求），<strong>runner</strong>（幫你跑生產線的機器）就自動跑 <strong>lint</strong>（檢查寫法）、<strong>test</strong>（自動測試）、<strong>build</strong>（打包）。有一項沒過，PR 就出現紅色 ✕；只要在 repo 把這些檢查設成必要（branch protection），合併就會被擋住——壞掉的程式進不了主線 main。
        </>
      ),
      duration: 9.2,
      scene: ciScene,
    },
    {
      id: 'pipeline',
      label: 'pipeline',
      title: 'pipeline（生產線）：一個 YAML 檔寫好每一站',
      text: (
        <>
          <strong>整條生產線寫在 repo 裡的一個設定檔，每一站做什麼都寫得清清楚楚。</strong>以 GitHub Actions 為例，檔案放在 <code>.github/workflows/</code>。<strong>pipeline</strong>（生產線上的一站一站）由幾個 <strong>job</strong>（工作站）組成，每個 job 在一台 runner 上照順序跑 <strong>step</strong>（步驟）。注意用 <code>npm ci</code> 而不是 <code>npm install</code>：照 lock 檔裝，每次裝到的版本都一樣。
        </>
      ),
      duration: 8.2,
      scene: pipelineScene,
    },
    {
      id: 'staging',
      label: 'CD 到測試環境',
      title: 'CD（持續交付）：打包成映像檔，先上彩排舞台',
      text: (
        <>
          <strong>檢查都過了，機器接著打包成品，先送到彩排舞台試演。</strong>
          <strong>CD</strong>（考卷通過就自動包裝好、隨時可以出貨）的第一步：用 Docker 把程式打包成 <strong>映像檔</strong>（打包好的成品），用這次 commit 的編號當標籤，推到 <strong>registry</strong>（放成品的倉庫）。再自動部署到 <strong>測試環境 staging</strong>（彩排舞台），跑 <strong>smoke test</strong>（冒煙測試：先把最重要的功能點一遍）。
        </>
      ),
      duration: 8.2,
      scene: stagingScene,
    },
    {
      id: 'approve',
      label: '人工核准',
      title: '人工核准：上正式環境前，主管蓋章',
      text: (
        <>
          <strong>要上正式環境，最後一步留給人按下確認。</strong>YAML 寫 <code>environment: production</code>，再在 repo 設定把 production 設成要 <strong>人工核准</strong>（出貨前主管蓋章）：流程跑到這裡會停下來等。核准後才部署，正式環境的密碼這時才從 <strong>Secrets</strong> 注入。兩種 CD 的差別：<strong>持續交付</strong>隨時可以出貨但要人按，<strong>持續部署</strong>測試過了就自動出貨。
        </>
      ),
      duration: 7.6,
      scene: approveScene,
    },
    {
      id: 'rollback',
      label: '健康檢查與回滾',
      title: '回滾（退回上一版）：新版不健康，自動換回舊的',
      text: (
        <>
          <strong>新版上線後先檢查它活得好不好；不好，就自動換回上一版。</strong>部署完，流程打 <code>/health</code>（<strong>健康檢查</strong>：確認服務正常回應）。這次連續三次 500，下一步 <code>if: failure()</code> 自動 <strong>回滾</strong>（退回上一版）：從 registry 取出上一個映像檔 <code>shop:{PREV}</code> 換回去。每一版都用 commit 編號當標籤，線上是哪一版、誰改的，一查就知道。
        </>
      ),
      duration: 8.0,
      scene: rollbackScene,
    },
    answerBeat('deploy-cicd', {
      nodes: { repo: { at: [0.5, 0.14] }, runner: { at: [0.5, 0.46], tone: 'safe' }, prod: { at: [0.5, 0.82], tone: 'safe' } },
      links: [
        { from: 'repo', to: 'runner' },
        { from: 'runner', to: 'prod' },
      ],
    }),
  ],
}
