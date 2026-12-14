import { IconCheck, IconLayers, IconSteps } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Checks } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { CodeWin, SetWin, TermWin } from '../deploy/kit'
import type { SettingRow } from '../deploy/kit'
import { cmd, dim, hit, line, mark, ok, reveal } from '../deploy/lines'
import { answerBeat } from '../interview/beat'
import './infra2.css'

/* ═══════════════════════════════════════════════════════════════
   把產品裝進客戶環境
   手動安裝卡在「客戶環境跟你不一樣」→ 用 Docker 整箱交付。
   每個客戶不同的地方寫在 .env，程式只有一份。
   客戶不能上網：docker save 存成檔案帶進去，docker load 載入。
   裝好跑健康檢查；升級前先備份，出事改回版本號就能退回。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.22, 0.38]

const CAST: SceneNode[] = [
  { id: 'pkg', kind: 'cache', name: '映像檔（裝好的箱子）', at: [0.32, 0.22], info: 'Docker 映像檔：把產品和它需要的執行環境一起裝好的箱子。搬到哪台機器，打開都一樣能跑。' },
  { id: 'me', kind: 'person', name: '你的電腦', at: [0.3, 0.16], info: '你手上那台有網路的電腦：先把要帶去客戶那邊的東西準備好。' },
  { id: 'sA', kind: 'server', name: '甲公司伺服器', at: [0.68, 0.76], info: '甲公司的伺服器：可以上網，登入用帳號密碼。' },
  { id: 'sB', kind: 'server', name: '乙公司伺服器', at: [0.3, 0.5], info: '乙公司的伺服器：要接公司的單一登入（SSO）。' },
  { id: 'sC', kind: 'server', name: '丙公司伺服器', at: [0.3, 0.82], info: '丙公司的伺服器：在工廠內網，不能上網；介面要英文。' },
  { id: 'fw', kind: 'shield', name: '丙公司防火牆', at: [0.72, 0.42], info: '丙公司內網的大門：伺服器不能直接上網，外面的東西要用檔案帶進去。' },
  { id: 'db', kind: 'database', name: '產品資料庫', at: [0.5, 0.82], info: '產品自己的資料庫（也是一個箱子）。健康檢查要確認連得到它。' },
  { id: 'bak', kind: 'doc', name: '備份檔', at: [0.22, 0.84], info: '升級前留的資料庫備份：新版出問題、又改過資料時，用它把資料還原。' },
]

const col = (items: ColumnItem[]) => <Column items={items} />

/* ───────── docker-compose.yml：這套產品有哪幾個箱子 ───────── */
const COMPOSE = [
  'services:',
  '  app:',
  '    image: acme/report-app:${APP_VERSION}',
  '    ports:',
  '      - "80:3000"',
  '    env_file: .env',
  '    depends_on:',
  '      - db',
  '  db:',
  '    image: postgres:16',
  '    env_file: .env',
  '    volumes:',
  '      - db-data:/var/lib/postgresql/data',
  'volumes:',
  '  db-data:',
]

/** 三家客戶的 .env：只有設定不同 */
const ENV: Record<'A' | 'B' | 'C', { name: string; rows: string[]; diff: number[] }> = {
  A: { name: '甲公司', rows: ['APP_VERSION=2.3.0', 'COMPANY_NAME=甲公司', 'LOGIN_MODE=password', 'APP_LANG=zh-TW', 'POSTGRES_PASSWORD=…'], diff: [1, 2, 3] },
  B: { name: '乙公司', rows: ['APP_VERSION=2.3.0', 'COMPANY_NAME=乙公司', 'LOGIN_MODE=sso', 'SSO_URL=https://login.b-corp.example', 'POSTGRES_PASSWORD=…'], diff: [1, 2, 3] },
  C: { name: '丙公司', rows: ['APP_VERSION=2.3.0', 'COMPANY_NAME=Bing Corp', 'LOGIN_MODE=password', 'APP_LANG=en', 'POSTGRES_PASSWORD=…'], diff: [1, 3] },
}

function envWin(k: 'A' | 'B' | 'C', t: Timeline, at: number) {
  const e = ENV[k]
  const rows: CodeRow[] = e.rows.map((text, i) => {
    const [key, ...rest] = text.split('=')
    const v = rest.join('=')
    const diff = e.diff.includes(i) && t.at(at)
    return { text, marks: diff ? [mark(v, 'safe')] : i === 0 && t.at(at) ? [mark(key, 'info')] : undefined }
  })
  return <CodeWin title={`.env · ${e.name}`} chip="設定檔" chipTone="yellow" rows={rows} lang="sh" port={`env${k}`} portAt={0.4} />
}

const LINKS_THREE: CanvasLink[] = [
  { from: 'pkg', to: 'sA' },
  { from: 'pkg', to: 'sB' },
  { from: 'pkg', to: 'sC' },
]

export const infraInstall: SimLessonData = {
  id: 'infra-install',
  title: '把產品裝進客戶環境',
  cast: CAST,
  next: nextStop('infra-install'),
  beats: [
    /* ───────── 1. 為什麼用 Docker ───────── */
    {
      id: 'docker',
      label: '整箱交付',
      title: '為什麼用 Docker 交付：整箱搬，不要現場組裝',
      text: (
        <>
          <strong>把產品和它需要的東西一起裝箱，搬到哪裡打開都一樣能跑（CPU 架構要一樣）。</strong>直接在客戶伺服器上手動安裝，常常卡在「客戶的環境跟你的電腦不一樣」：版本太舊、少了套件。<strong>Docker</strong> 就是裝箱：產品連同執行環境，包成一個<strong>映像檔</strong>（裝好的箱子）。<code>docker-compose.yml</code> 是一張清單：這套產品有哪幾個箱子、怎麼接在一起，一行指令全部啟動。
        </>
      ),
      duration: 8.2,
      scene: (t) => {
        const boxed = t.at(3.4)
        const up = t.at(4.6)
        return {
          cols: COLS,
          left: col([
            {
              id: 'term',
              grow: 1.4,
              node: (
                <TermWin
                  title="甲公司伺服器"
                  chip={boxed ? '改用 Docker' : '手動安裝'}
                  chipTone={boxed ? 'green' : 'pink'}
                  port="term"
                  portSide="right"
                  portAt={0.3}
                  lines={reveal(t, [
                    [0.3, cmd('node -v')],
                    [0.7, line('v12.22.9')],
                    [1.1, cmd('npm install && npm start')],
                    [1.8, hit('錯誤：這個產品需要 Node 22 以上')],
                    [2.4, dim('# 客戶的環境跟你的電腦不一樣——改成整箱搬過來')],
                    [3.4, cmd('docker compose up -d')],
                    [4.3, ok('✔ Container report-db-1   Started')],
                    [4.6, ok('✔ Container report-app-1  Started')],
                  ])}
                />
              ),
            },
            {
              id: 'box',
              node: (
                <SetWin
                  title="箱子裡裝了什麼"
                  icon={<IconLayers size={14} />}
                  chip="acme/report-app"
                  rows={[
                    { k: '產品程式', v: 'report-app 2.3.0' },
                    { k: '執行環境', v: 'Node 22', tone: t.at(5.2) ? 'safe' : undefined, note: t.at(5.2) ? '不用客戶裝' : undefined },
                    { k: '需要的套件', v: '全部裝好了', tone: t.at(5.6) ? 'safe' : undefined },
                    { k: '搬到哪台', v: '打開都一樣', tone: t.at(6.0) ? 'safe' : undefined },
                  ]}
                />
              ),
            },
          ]),
          right: col([
            {
              id: 'compose',
              node: (
                <CodeWin
                  title="docker-compose.yml"
                  chip="Docker 裝箱清單"
                  chipTone="lav"
                  lang="yaml"
                  portSide="left"
                  rows={COMPOSE.map((text, i) => ({ text, tone: boxed && !up && (i === 2 || i === 9) ? 'active' : undefined }))}
                  foot={<>兩個箱子：產品（app）＋資料庫（db）</>}
                />
              ),
            },
          ]),
          nodes: {
            pkg: { at: [0.32, 0.22], busy: boxed && !up, badge: t.at(5.2) ? { text: '產品＋執行環境', tone: 'lav' } : null },
            sA: { at: [0.62, 0.72], tone: up ? 'safe' : t.at(1.8) ? 'danger' : 'idle', busy: t.at(1.1) && !t.at(1.8), badge: up ? { text: '一行指令就跑起來', tone: 'green' } : t.at(1.8) ? { text: '環境不一樣：裝不起來', tone: 'pink' } : null },
          },
          links: [
            { from: 'pkg', to: 'sA' },
            { from: 'sA', to: 'term', kind: 'zoom' },
          ],
          flows: [{ id: 'ship', from: 'pkg', to: 'sA', token: 'layers', label: '整箱搬過去', start: 3.5, end: 4.3 }],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 設定檔，不改程式 ───────── */
    {
      id: 'config',
      label: '設定不改程式',
      title: '每個客戶不一樣的地方，寫在設定檔',
      text: (
        <>
          <strong>程式只有一份，客戶之間的差別全部寫在設定檔裡。</strong>甲公司用帳號密碼登入、乙公司要接公司的單一登入（SSO）、丙公司要英文介面——三家裝的是<strong>同一個映像檔</strong>，只有 <code>.env</code> 不一樣。程式啟動時讀這些<strong>環境變數</strong>（寫在程式外面、給程式讀的設定值）。不要為某一家改程式：之後每次升級，都得再改一次。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const st = (s: number, end: CheckItem['state']): CheckItem['state'] => (t.at(s) ? end : 'todo')
        const same = (s: number): SettingRow['tone'] => (t.at(s) ? 'safe' : undefined)
        return {
          cols: COLS,
          left: col([
            { id: 'a', node: envWin('A', t, 2.4) },
            { id: 'b', node: envWin('B', t, 2.8) },
            { id: 'c', node: envWin('C', t, 3.2) },
          ]),
          right: col([
            {
              id: 'same',
              node: (
                <SetWin
                  title="三家裝的程式"
                  icon={<IconLayers size={14} />}
                  chip="同一份"
                  chipTone="green"
                  rows={[
                    { k: '甲公司', v: 'acme/report-app:2.3.0', tone: same(0.9), note: t.at(0.9) ? '同一個' : undefined },
                    { k: '乙公司', v: 'acme/report-app:2.3.0', tone: same(1.3), note: t.at(1.3) ? '同一個' : undefined },
                    { k: '丙公司', v: 'acme/report-app:2.3.0', tone: same(1.7), note: t.at(1.7) ? '同一個' : undefined },
                  ]}
                />
              ),
            },
            {
              id: 'rule',
              grow: 1.3,
              node: (
                <Win title="客戶要改東西時" icon={<IconSteps size={14} />} chip="改哪裡" chipTone="yellow">
                  <div className="inf2-pad">
                    <Checks
                      items={[
                        { id: 'n', label: '公司名稱、語言', note: '改設定檔', state: st(4.2, 'ok') },
                        { id: 'l', label: '登入方式（密碼／SSO）', note: '改設定檔', state: st(4.8, 'ok') },
                        { id: 'x', label: '為乙公司改一段程式', note: '不要', desc: '每次升級都要重改；十家客戶就有十個版本', state: st(5.6, 'bad') },
                      ]}
                    />
                  </div>
                </Win>
              ),
            },
          ]),
          nodes: {
            pkg: { at: [0.76, 0.5], badge: { text: '同一個映像檔', tone: 'lav' } },
            sA: { at: [0.26, 0.17], tone: t.at(2.4) ? 'safe' : 'idle' },
            sB: { at: [0.26, 0.5], tone: t.at(2.8) ? 'safe' : 'idle' },
            sC: { at: [0.26, 0.83], tone: t.at(3.2) ? 'safe' : 'idle' },
          },
          links: [...LINKS_THREE, { from: 'sA', to: 'envA', kind: 'zoom' }, { from: 'sB', to: 'envB', kind: 'zoom' }, { from: 'sC', to: 'envC', kind: 'zoom' }],
          flows: [
            { id: 'a', from: 'pkg', to: 'sA', token: 'layers', start: 0.6, end: 1.2 },
            { id: 'b', from: 'pkg', to: 'sB', token: 'layers', label: '同一個映像檔', start: 1.0, end: 1.6 },
            { id: 'c', from: 'pkg', to: 'sC', token: 'layers', start: 1.4, end: 2.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 離線安裝 ───────── */
    {
      id: 'offline',
      label: '離線安裝',
      title: '離線安裝：把映像檔（裝好的箱子）存成檔案帶進去',
      text: (
        <>
          <strong>客戶的伺服器不能上網，就把箱子存成一個檔案，親手帶進去。</strong>很多工廠、醫院的內網不能連外，<code>docker pull</code>（從網路下載映像檔）會失敗。做法是在有網路的電腦上用 <code>docker save</code> 把映像檔存成一個檔案，用隨身碟或客戶允許的方式帶進去，先比對<strong>檔案指紋</strong>（確認檔案傳過來沒壞；要防被換掉，指紋要另外用可信的管道給對方，不能跟檔案放在同一個隨身碟），再用 <code>docker load</code> 載入。
        </>
      ),
      duration: 9,
      scene: (t) => ({
        cols: [0.42, 0.2, 0.38],
        left: col([
          {
            id: 'mine',
            node: (
              <TermWin
                title="你的電腦"
                chip="有網路"
                chipTone="green"
                port="mine"
                portSide="right"
                portAt={0.3}
                lines={reveal(t, [
                  [1.9, cmd('docker pull acme/report-app:2.3.0')],
                  [2.2, cmd('docker pull postgres:16')],
                  [2.6, cmd('docker save -o app-2.3.0.tar acme/report-app:2.3.0 postgres:16')],
                  [3.1, dim('# 兩個箱子存成一個檔案：app-2.3.0.tar（約 600 MB，示意）')],
                  [3.5, cmd('sha256sum app-2.3.0.tar > app-2.3.0.tar.sha256')],
                  [3.9, dim('# 檔案指紋：到客戶那邊再比對一次')],
                  [4.2, dim('# 連同 docker-compose.yml、.env 一起帶過去')],
                ])}
              />
            ),
          },
        ]),
        right: col([
          {
            id: 'theirs',
            node: (
              <TermWin
                title="丙公司伺服器"
                chip="內網 · 不能上網"
                chipTone="pink"
                port="theirs"
                portAt={0.3}
                lines={reveal(t, [
                  [0.3, cmd('docker pull acme/report-app:2.3.0')],
                  [1.0, hit('Error response from daemon: … lookup registry-1.docker.io: no such host')],
                  [1.4, dim('# 連不到外面，下載不到')],
                  [5.2, cmd('sha256sum -c app-2.3.0.tar.sha256')],
                  [5.6, ok('app-2.3.0.tar: OK')],
                  [6.0, cmd('docker load -i app-2.3.0.tar')],
                  [6.6, line('Loaded image: acme/report-app:2.3.0')],
                  [6.8, line('Loaded image: postgres:16')],
                  [7.3, cmd('docker compose up -d')],
                  [7.9, ok('✔ Container report-app-1  Started')],
                ])}
              />
            ),
          },
        ]),
        nodes: {
          me: { at: [0.3, 0.14], busy: t.at(1.9) && !t.at(4.2) },
          pkg: { at: [0.3, 0.5], tone: t.at(3.1) ? 'safe' : 'idle', badge: t.at(3.1) ? { text: 'app-2.3.0.tar', tone: 'lav' } : null },
          fw: { at: [0.74, 0.3], tone: t.at(1.0) ? 'danger' : 'idle', badge: t.at(1.0) ? { text: '不能連外', tone: 'pink' } : null },
          sC: { at: [0.7, 0.8], tone: t.at(7.9) ? 'safe' : t.at(1.0) && !t.at(5.6) ? 'warn' : 'idle', busy: t.at(6.0) && !t.at(7.9), badge: t.at(7.9) ? { text: '離線也裝好了', tone: 'green' } : t.at(5.6) ? { text: '指紋相符', tone: 'green' } : null },
        },
        links: [
          { from: 'me', to: 'pkg' },
          { from: 'sC', to: 'fw' },
          { from: 'me', to: 'mine', kind: 'zoom' },
          { from: 'sC', to: 'theirs', kind: 'zoom' },
        ],
        flows: [
          { id: 'pull', from: 'sC', to: 'fw', token: 'request', label: 'docker pull', start: 0.3, end: 1.0 },
          { id: 'save', from: 'me', to: 'pkg', token: 'file', label: 'docker save', start: 2.6, end: 3.1 },
          { id: 'carry', from: 'pkg', to: 'sC', token: 'file', label: '隨身碟帶進去', start: 4.3, end: 5.1 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 4. 健康檢查 ───────── */
    {
      id: 'health',
      label: '健康檢查',
      title: '健康檢查：裝好之後，確認每樣都會動',
      text: (
        <>
          <strong>啟動成功不等於能用：要一項一項確認每樣都會動。</strong>這就是<strong>健康檢查</strong>：服務有沒有在跑、網頁打不打得開、連不連得到資料庫、版本對不對。產品可以準備一個 <code>/health</code> 網址，一次回報這些狀態；Docker 也能每 30 秒自動問一次（它只會標成「不健康」，不會自己重啟或換版）。最後請客戶用自己的電腦真的登入一次，才算裝好。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const st = (s: number): CheckItem['state'] => (t.at(s) ? 'ok' : t.at(s - 0.5) ? 'now' : 'todo')
        return {
          cols: COLS,
          left: col([
            {
              id: 'term',
              grow: 1.3,
              node: (
                <TermWin
                  title="丙公司伺服器"
                  chip="開箱檢查"
                  chipTone="green"
                  port="term"
                  portSide="right"
                  portAt={0.3}
                  lines={reveal(t, [
                    [0.3, cmd('docker compose ps')],
                    [0.8, dim('NAME           IMAGE                   STATUS')],
                    [1.0, line('report-app-1   acme/report-app:2.3.0   Up 2 minutes (healthy)')],
                    [1.2, line('report-db-1    postgres:16             Up 2 minutes')],
                    [2.4, cmd('curl -fsS http://localhost/health')],
                    [3.0, ok('{"status":"ok","db":"ok","version":"2.3.0"}')],
                  ])}
                />
              ),
            },
            {
              id: 'hc',
              node: (
                <CodeWin
                  title="docker-compose.yml（app 的健康檢查）"
                  chip="每 30 秒問一次"
                  chipTone="lav"
                  lang="yaml"
                  rows={[
                    '  app:',
                    '    healthcheck:',
                    '      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]',
                    '      interval: 30s',
                    '      retries: 3',
                  ]}
                />
              ),
            },
          ]),
          right: col([
            {
              id: 'checks',
              node: (
                <Win title="開箱檢查清單" icon={<IconCheck size={14} />} chip="每一項都要過" chipTone="green" port="checks" portAt={0.3}>
                  <div className="inf2-pad">
                    <Checks
                      numbered
                      items={[
                        { id: 'run', label: '每個服務都在跑嗎？', desc: 'docker compose ps：都是 Up（有設健康檢查的會標 healthy）', state: st(1.4) },
                        { id: 'web', label: '網頁打得開嗎？', desc: '/health 回應正常', state: st(3.2) },
                        { id: 'db', label: '連得到資料庫嗎？', desc: '"db": "ok"', state: st(3.8) },
                        { id: 'ver', label: '版本對嗎？', desc: '"version": "2.3.0"，跟交付單一樣', state: st(4.4) },
                        { id: 'user', label: '客戶真的登入一次', desc: '用客戶的帳號、客戶的電腦', state: st(5.8) },
                      ]}
                    />
                  </div>
                </Win>
              ),
            },
          ]),
          nodes: {
            sC: { at: [0.5, 0.3], busy: t.at(0.3) && !t.at(1.2), tone: t.at(5.8) ? 'safe' : 'idle', badge: t.at(5.8) ? { text: '健康檢查通過', tone: 'green' } : null },
            db: { at: [0.5, 0.8], tone: t.at(3.8) ? 'safe' : 'idle', badge: t.at(3.8) ? { text: 'db: ok', tone: 'green' } : null },
          },
          links: [
            { from: 'sC', to: 'db' },
            { from: 'sC', to: 'term', kind: 'zoom' },
            { from: 'sC', to: 'checks', kind: 'zoom' },
          ],
          flows: [
            { id: 'q', from: 'sC', to: 'db', token: 'request', label: '連得到嗎？', start: 2.6, end: 3.2 },
            { id: 'r', from: 'db', to: 'sC', token: 'response', label: 'ok', start: 3.2, end: 3.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 升級與回滾 ───────── */
    {
      id: 'upgrade',
      label: '升級與回滾',
      title: '升級前先備份，出事就回滾（退回上一版）',
      text: (
        <>
          <strong>升級前先留一條退路：先備份，出問題就退回上一版。</strong>版本號寫在設定檔裡，所以升級只要改一行 <code>APP_VERSION</code>，再重新啟動。升級完一樣跑健康檢查；這次失敗了，就把版本改回去——這叫<strong>回滾</strong>（退回上一版）。如果新版已經改過資料庫，就用剛才的備份把資料還原。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const edit = t.at(1.8)
        const back = t.at(5.0)
        const ver: CodeRow[] = back
          ? [{ text: 'APP_VERSION=2.3.0', tone: 'safe', val: '回滾到上一版', valTone: 'safe' }]
          : edit
            ? [
                { text: 'APP_VERSION=2.3.0', tone: 'del' },
                { text: 'APP_VERSION=2.4.0', tone: 'add', val: t.at(4.0) ? '有問題' : undefined, valTone: 'danger' },
              ]
            : [{ text: 'APP_VERSION=2.3.0' }]
        const hist: SettingRow[] = [
          { k: '10:00', v: '備份資料庫', tone: 'safe', note: '先留退路' },
          { k: '10:02', v: '升級到 2.4.0' },
          { k: '10:03', v: '健康檢查失敗（500）', tone: 'danger', note: '不能用' },
          { k: '10:05', v: '退回 2.3.0，檢查通過', tone: 'safe', note: '恢復正常' },
        ]
        const histAt = [1.0, 2.8, 4.0, 6.6]
        return {
          cols: COLS,
          left: col([
            {
              id: 'term',
              node: (
                <TermWin
                  title="甲公司伺服器"
                  chip={back ? '已退回' : '升級中'}
                  chipTone={back ? 'green' : 'yellow'}
                  port="term"
                  portSide="right"
                  portAt={0.3}
                  lines={reveal(t, [
                    [0.3, cmd('docker compose exec -T db pg_dump -U app report > backup.sql')],
                    [1.0, dim('# 備份完成：backup.sql（升級出事時的退路）')],
                    [2.2, cmd('docker compose up -d')],
                    [2.8, ok('✔ Container report-app-1  Started')],
                    [3.3, cmd('curl -fsS http://localhost/health')],
                    [4.0, hit('curl: (22) The requested URL returned error: 500')],
                    [4.5, dim('# 新版有問題：把版本改回 2.3.0')],
                    [5.6, cmd('docker compose up -d')],
                    [6.0, ok('✔ Container report-app-1  Started')],
                    [6.3, cmd('curl -fsS http://localhost/health')],
                    [6.6, ok('{"status":"ok","db":"ok","version":"2.3.0"}')],
                  ])}
                />
              ),
            },
          ]),
          right: col([
            {
              id: 'env',
              node: (
                <CodeWin
                  title=".env · 甲公司"
                  chip="只改一行"
                  chipTone="yellow"
                  lang="sh"
                  portSide="left"
                  rows={[...ver, 'COMPANY_NAME=甲公司', 'LOGIN_MODE=password', 'APP_LANG=zh-TW']}
                />
              ),
            },
            {
              id: 'hist',
              grow: 1.1,
              node: <SetWin title="這次升級的紀錄" icon={<IconSteps size={14} />} chip="甲公司" rows={hist.filter((_, i) => t.at(histAt[i])).map((r, i) => ({ ...r, fresh: !t.at(histAt[i] + 0.6) }))} />,
            },
          ]),
          nodes: {
            pkg: { at: [0.76, 0.2], name: back ? '映像檔 2.3.0' : edit ? '映像檔 2.4.0' : '映像檔 2.3.0', tone: t.at(4.0) && !back ? 'danger' : 'idle' },
            sA: { at: [0.6, 0.48], busy: (t.at(2.2) && !t.at(2.8)) || (t.at(5.6) && !t.at(6.0)), tone: t.at(6.6) ? 'safe' : t.at(4.0) ? 'danger' : 'idle', badge: t.at(6.6) ? { text: '恢復正常', tone: 'green' } : t.at(4.0) ? { text: '健康檢查失敗', tone: 'pink' } : null },
            bak: { at: [0.2, 0.86], tone: t.at(1.0) ? 'safe' : 'idle', badge: t.at(1.0) ? { text: '退路', tone: 'green' } : null },
          },
          links: [
            { from: 'pkg', to: 'sA' },
            { from: 'sA', to: 'bak' },
            { from: 'sA', to: 'term', kind: 'zoom' },
          ],
          flows: [
            { id: 'b', from: 'sA', to: 'bak', token: 'file', label: '先備份', start: 0.4, end: 1.0 },
            { id: 'up', from: 'pkg', to: 'sA', token: 'layers', label: '換成 2.4.0', start: 2.2, end: 2.8 },
            { id: 'down', from: 'pkg', to: 'sA', token: 'layers', label: '退回 2.3.0', start: 5.6, end: 6.0 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('infra-install', {
      nodes: {
        pkg: { at: [0.5, 0.2] },
        sB: { at: [0.5, 0.78], name: '每個客戶的伺服器', tone: 'safe' },
      },
      links: [{ from: 'pkg', to: 'sB' }],
    }),
  ],
}
