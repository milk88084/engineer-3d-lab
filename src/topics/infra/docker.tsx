import type { ReactNode } from 'react'
import { IconCheck, IconLayers, IconServer, IconSteps } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Checks } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { Timeline } from '../../scene/useTimeline'
import { CodeWin, SetWin, TermWin } from '../deploy/kit'
import type { SettingRow } from '../deploy/kit'
import { cmd, dim, hit, line, mark, ok, reveal } from '../deploy/lines'
import { answerBeat } from '../interview/beat'
import { Duo } from './dkKit'
import './docker.css'

/* ═══════════════════════════════════════════════════════════════
   Docker 基本功（下一課「把產品裝進客戶環境」的地基）
   1 為什麼要 Docker：環境不一樣 → 連環境一起裝箱
   2 映像檔 vs 容器：一個箱子，可以打開好幾份；Registry 是倉庫
   3 Dockerfile：一行一個步驟，每一步一層；沒改的層直接重用
   4 docker run -p、ps、logs、exec、stop／rm
   5 Volume：容器刪掉資料就沒了 → 存到外接硬碟
   6 docker-compose：一張清單開好幾個箱子，用服務名稱互相找到
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.22, 0.38]

const CAST: SceneNode[] = [
  { id: 'me', kind: 'person', name: '你的電腦', at: [0.3, 0.2], info: '你寫程式、測試的那台電腦。在這裡可以跑，不代表換一台也能跑。' },
  { id: 'srv', kind: 'server', name: '伺服器', at: [0.7, 0.55], info: '要把產品放上去跑的那台機器。它裝的版本、套件，常常跟你的電腦不一樣。' },
  { id: 'reg', kind: 'cloud', name: 'Registry（箱子的倉庫）', at: [0.5, 0.14], info: 'Registry：存放映像檔的倉庫。最常見的是 Docker Hub；公司也可以有自己的私有倉庫。docker pull 從這裡下載。' },
  { id: 'df', kind: 'doc', name: 'Dockerfile（裝箱步驟清單）', at: [0.5, 0.2], info: 'Dockerfile：寫給 Docker 看的裝箱步驟清單。docker build 照著它一行一行做，做出映像檔。' },
  { id: 'img', kind: 'cache', name: '映像檔（裝好的箱子）', at: [0.5, 0.42], info: '映像檔（image）：程式加上它需要的環境，裝好的箱子。唯讀、不會被改；可以用它開出很多個容器。' },
  { id: 'c1', kind: 'server', name: '容器 web1', at: [0.28, 0.66], info: '容器（container）：把映像檔打開、正在跑的那一份。可以停、可以刪，刪掉後在裡面寫的東西就沒了。' },
  { id: 'c2', kind: 'server', name: '容器 web2', at: [0.72, 0.66], info: '同一個映像檔開出來的第二個容器：跟 web1 長得一樣，但各跑各的、互不影響。' },
  { id: 'app', kind: 'server', name: 'app 容器', at: [0.5, 0.18], info: '產品程式的容器。它連資料庫時寫的是服務名稱 db，不是 IP。' },
  { id: 'dbc', kind: 'server', name: '資料庫容器', at: [0.5, 0.5], info: '跑資料庫（PostgreSQL）的容器。容器本身可以丟，資料要放在 Volume。' },
  { id: 'vol', kind: 'database', name: 'Volume（外接硬碟）', at: [0.5, 0.84], info: 'Volume：Docker 在主機上準備的一塊儲存空間，接到容器裡用。容器刪掉，Volume 和裡面的資料還在。' },
]

const col = (items: ColumnItem[]) => <Column items={items} />

/** 依時間把「做到了」的項目打勾 */
const tick = (t: Timeline, s: number, end: CheckItem['state'] = 'ok'): CheckItem['state'] => (t.at(s) ? end : 'todo')

/* ───────── Dockerfile：一行一個步驟 ───────── */
const DOCKERFILE: { text: string; at: number; note: string }[] = [
  { text: 'FROM node:22-alpine', at: 0.5, note: '底座：裝好 Node 22 的小型 Linux' },
  { text: 'WORKDIR /app', at: 1.1, note: '箱子裡的工作資料夾' },
  { text: 'COPY package*.json ./', at: 1.7, note: '先放套件清單' },
  { text: 'RUN npm ci --omit=dev', at: 2.3, note: '照清單裝好套件' },
  { text: 'COPY . .', at: 2.9, note: '最後才放程式碼' },
  { text: 'EXPOSE 3000', at: 3.5, note: '註明：程式開在 3000 號門' },
  { text: 'CMD ["node", "server.js"]', at: 4.1, note: '箱子打開後執行這個' },
]

/* ───────── docker-compose.yml：兩個服務 ───────── */
const COMPOSE: { text: string; at?: number; note?: string; hl?: string }[] = [
  { text: 'services:' },
  { text: '  app:' },
  { text: '    image: acme/report-app:2.3.0', at: 0.6, note: '用做好的映像檔' },
  { text: '    ports:' },
  { text: '      - "8080:3000"', at: 1.2, note: '主機 8080 → 容器 3000' },
  { text: '    environment:' },
  { text: '      DB_HOST: db', at: 1.8, note: '用服務名稱找資料庫', hl: 'db' },
  { text: '      DB_PASSWORD: ${DB_PASSWORD}', at: 2.4, note: '密碼從 .env 帶進來' },
  { text: '    depends_on:' },
  { text: '      - db', at: 3.0, note: '先開 db，再開 app（不等它就緒）' },
  { text: '  db:', at: 3.6, note: '服務名稱＝網路上的名字', hl: 'db' },
  { text: '    image: postgres:16' },
  { text: '    environment:' },
  { text: '      POSTGRES_PASSWORD: ${DB_PASSWORD}' },
  { text: '    volumes:' },
  { text: '      - db-data:/var/lib/postgresql/data', at: 4.2, note: '資料存到 Volume' },
  { text: 'volumes:' },
  { text: '  db-data:' },
]

/** 依時間把「目前講到的那一行」標出來，講過的行尾留下白話註解 */
function codeRows(list: { text: string; at?: number; note?: string; hl?: string }[], t: Timeline, until: number): CodeRow[] {
  const ats = list.map((r) => r.at).filter((a): a is number => a !== undefined)
  return list.map((r) => {
    if (r.at === undefined || !t.at(r.at)) return { text: r.text }
    const nextAt = ats.find((a) => a > (r.at as number)) ?? until
    const now = !t.at(nextAt)
    return { text: r.text, tone: now ? 'active' : undefined, marks: r.hl ? [mark(r.hl, 'info')] : undefined, val: r.note, valTone: 'safe' }
  })
}

const ID_RUN = 'e4b7c1d09a2f5e83b6c4d7a1f0e92b3c5d8a7f6e1b0c9d2a3e4f5b6c7d8e9f0a'
const ID_W1 = 'b81f0c2d7e94a3b5c6d1e8f7a0b2c4d6e9f1a3b5c7d9e0f2a4b6c8d0e1f3a5b7'

const PG_INSERT = `docker exec db psql -U postgres -c "CREATE TABLE notes(t text); INSERT INTO notes VALUES ('客戶設定')"`
const PG_SELECT = `docker exec db psql -U postgres -c "SELECT * FROM notes"`

export const infraDocker: SimLessonData = {
  id: 'infra-docker',
  title: 'Docker 基本功',
  cast: CAST,
  next: nextStop('infra-docker'),
  beats: [
    /* ───────── 1. 為什麼要 Docker ───────── */
    {
      id: 'why',
      label: '為什麼要 Docker',
      title: 'Docker：解決「我的電腦可以跑，伺服器卻不行」',
      text: (
        <>
          <strong>同一份程式，換一台電腦就壞，通常不是程式寫錯，是環境不一樣。</strong>你的電腦裝 Node 22，伺服器只有 Node 18；你裝過的套件，伺服器上沒有。<strong>Docker</strong> 的做法是把程式連同它需要的環境，一起裝成一個<strong>映像檔（image，裝好的箱子）</strong>：箱子裡什麼都有，搬到哪台機器打開都一樣跑。伺服器只要裝好 Docker 這一樣東西（前提是 CPU 架構相同：在 Mac M 系列晶片上 build 的映像檔，要另外指定成 x86 版本，才能放到一般的 x86 伺服器跑）。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const boxed = t.at(4.4)
        const fixed = t.at(5.6)
        const envRows: SettingRow[] = [
          { k: '作業系統', v: 'macOS　／　Ubuntu 22.04', note: t.at(3.4) ? '不一樣' : undefined, tone: t.at(3.4) ? 'warn' : undefined },
          { k: 'Node 版本', v: '22.12　／　18.19', note: t.at(3.6) ? '不一樣' : undefined, tone: t.at(3.6) ? 'danger' : undefined },
          { k: '套件 sharp', v: '裝過　／　沒裝', note: t.at(3.8) ? '少一個' : undefined, tone: t.at(3.8) ? 'danger' : undefined },
          ...(fixed ? [{ k: '用 Docker 之後', v: '箱子裡自帶 Node 22 和所有套件', note: '兩邊一樣', tone: 'safe' as const, fresh: !t.at(6.4) }] : []),
        ]
        return {
          cols: COLS,
          left: col([
            {
              id: 'mine',
              node: (
                <TermWin
                  title="你的電腦"
                  chip="可以跑"
                  chipTone="green"
                  port="mine"
                  portSide="right"
                  portAt={0.25}
                  lines={reveal(t, [
                    [0.3, cmd('node -v')],
                    [0.6, line('v22.12.0')],
                    [0.9, cmd('npm start')],
                    [1.3, ok('Server listening on port 3000')],
                    [1.6, dim('# 在我的電腦上，一切正常')],
                  ])}
                />
              ),
            },
          ]),
          right: col([
            {
              id: 'srv',
              grow: 1.3,
              node: (
                <TermWin
                  title="伺服器"
                  chip={fixed ? '改用 Docker：跑起來了' : t.at(2.9) ? '跑不起來' : '照樣安裝'}
                  chipTone={fixed ? 'green' : t.at(2.9) ? 'pink' : 'yellow'}
                  port="srvTerm"
                  portAt={0.25}
                  lines={reveal(t, [
                    [1.9, cmd('node -v')],
                    [2.1, line('v18.19.0')],
                    [2.4, cmd('npm start')],
                    [2.9, hit("Error: Cannot find module 'sharp'")],
                    [3.2, dim('# 版本不一樣、還少一個套件')],
                    [4.6, cmd('docker run acme/report-app:2.3.0')],
                    [5.6, ok('Server listening on port 3000')],
                  ])}
                />
              ),
            },
            {
              id: 'env',
              node: <SetWin title="兩台電腦的環境" icon={<IconServer size={14} />} chip="你的電腦／伺服器" rows={envRows} />,
            },
          ]),
          nodes: {
            me: { at: [0.3, 0.18], tone: t.at(1.3) ? 'safe' : 'idle', badge: t.at(1.3) ? { text: '可以跑', tone: 'green' } : null },
            srv: { at: [0.68, 0.56], busy: t.at(2.4) && !t.at(2.9), tone: fixed ? 'safe' : t.at(2.9) ? 'danger' : 'idle', badge: fixed ? { text: '一樣跑起來', tone: 'green' } : t.at(2.9) ? { text: '環境不一樣', tone: 'pink' } : null },
            ...(boxed ? { img: { at: [0.3, 0.86] as [number, number], badge: { text: '程式＋Node 22＋套件', tone: 'lav' as const } } } : {}),
          },
          links: [{ from: 'me', to: 'srv' }, ...(boxed ? [{ from: 'img', to: 'srv' }] : []), { from: 'me', to: 'mine', kind: 'zoom' as const }, { from: 'srv', to: 'srvTerm', kind: 'zoom' as const }],
          flows: [
            { id: 'copy', from: 'me', to: 'srv', token: 'file', label: '只搬程式', start: 1.8, end: 2.4 },
            { id: 'box', from: 'img', to: 'srv', token: 'layers', label: '連環境整箱搬', start: 4.6, end: 5.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 映像檔 vs 容器 ───────── */
    {
      id: 'image',
      label: '映像檔與容器',
      title: '映像檔（image）和容器（container）：一個箱子，可以打開好幾份來跑',
      text: (
        <>
          <strong>映像檔是做好的箱子，容器是把箱子打開、正在跑的那一份。</strong>映像檔放在 <strong>Registry（箱子的倉庫）</strong>，最常見的是 Docker Hub，用 <code>docker pull</code> 下載。映像檔是唯讀的，做好就不會變；每次 <code>docker run</code> 就用它開出一個新的<strong>容器（container）</strong>。同一個映像檔可以同時開好幾個容器，各跑各的——像同一個模具，做出好幾個一樣的東西。
        </>
      ),
      duration: 9,
      scene: (t) => ({
        cols: COLS,
        left: col([
          {
            id: 'term',
            node: (
              <TermWin
                title="伺服器"
                chip="docker pull → run"
                port="term"
                portSide="right"
                portAt={0.2}
                lines={reveal(t, [
                  [0.3, cmd('docker pull acme/report-app:2.3.0')],
                  [0.9, line('2.3.0: Pulling from acme/report-app')],
                  [1.5, line('Status: Downloaded newer image for acme/report-app:2.3.0')],
                  [1.9, cmd('docker image ls acme/report-app')],
                  [2.2, line('REPOSITORY        TAG     IMAGE ID       CREATED      SIZE')],
                  [2.3, line('acme/report-app   2.3.0   3f1c2a9d8b7e   2 days ago   182MB')],
                  [3.0, cmd('docker run -d --name web1 acme/report-app:2.3.0')],
                  [3.3, line(ID_W1)],
                  [3.8, cmd('docker run -d --name web2 acme/report-app:2.3.0')],
                  [5.6, cmd("docker ps --format 'table {{.Names}}\\t{{.Image}}\\t{{.Status}}'")],
                  [6.0, line('NAMES   IMAGE                   STATUS')],
                  [6.1, ok('web2    acme/report-app:2.3.0   Up 5 seconds')],
                  [6.2, ok('web1    acme/report-app:2.3.0   Up 9 seconds')],
                  [6.8, dim('# 一個映像檔，開出兩個容器，各跑各的')],
                ])}
              />
            ),
          },
        ]),
        right: col([
          {
            id: 'duo',
            grow: 1.9,
            node: (
              <Win title="映像檔 vs 容器" icon={<IconLayers size={14} />} chip="差在哪" chipTone="lav">
                <div className="dk-pad">
                  <Duo
                    head={['映像檔（image）', '容器（container）']}
                    rows={reveal(t, [
                      [0.6, ['比喻', '裝好的箱子／模具', '打開箱子、正在跑的那一份']],
                      [1.8, ['從哪來', <><code>docker pull</code> 下載、<code>docker build</code> 做出來</>, <><code>docker run</code> 開出來</>]],
                      [3.4, ['數量', '一個', '同一個映像檔可以開很多個']],
                      [5.0, ['能不能改', '唯讀，做好就不變', '跑的時候可以寫東西，刪掉就沒了']],
                      [6.0, ['怎麼看', <code key="a">docker image ls</code>, <code key="b">docker ps</code>]],
                    ] as [number, [ReactNode, ReactNode, ReactNode]][])}
                  />
                </div>
              </Win>
            ),
          },
          {
            id: 'reg',
            node: (
              <SetWin
                title="Registry（箱子的倉庫）"
                icon={<IconSteps size={14} />}
                chip="映像檔放哪裡"
                rows={[
                  { k: 'Docker Hub', v: '公開的倉庫：node、postgres 的官方映像檔' },
                  { k: '公司自己的', v: '私有倉庫：放自家產品的映像檔' },
                  { k: '名字怎麼看', v: 'acme/report-app:2.3.0', note: t.at(1.5) ? '誰的／哪個產品：版本（tag）' : undefined, tone: t.at(1.5) ? 'safe' : undefined },
                ]}
              />
            ),
          },
        ]),
        nodes: {
          reg: { at: [0.5, 0.1] },
          img: { at: [0.5, 0.4], tone: t.at(1.5) ? 'safe' : 'idle', badge: t.at(1.5) ? { text: '下載好了', tone: 'lav' } : null },
          ...(t.at(3.3) ? { c1: { at: [0.22, 0.8] as [number, number], tone: 'safe' as const } } : {}),
          ...(t.at(4.1) ? { c2: { at: [0.78, 0.8] as [number, number], tone: 'safe' as const } } : {}),
        },
        links: [
          { from: 'reg', to: 'img' },
          ...(t.at(3.3) ? [{ from: 'img', to: 'c1' }] : []),
          ...(t.at(4.1) ? [{ from: 'img', to: 'c2' }] : []),
        ],
        flows: [
          { id: 'pull', from: 'reg', to: 'img', token: 'layers', label: 'docker pull', start: 0.3, end: 1.5 },
          { id: 'r1', from: 'img', to: 'c1', token: 'layers', label: 'docker run', start: 3.0, end: 3.4 },
          { id: 'r2', from: 'img', to: 'c2', token: 'layers', start: 3.8, end: 4.2 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 3. Dockerfile 與層 ───────── */
    {
      id: 'dockerfile',
      label: 'Dockerfile',
      title: 'Dockerfile（裝箱步驟清單）：一行一個步驟，照順序把箱子裝好',
      text: (
        <>
          <strong>箱子裡要放什麼、照什麼順序放，寫成一份清單，機器照著做。</strong>這份清單叫 <strong>Dockerfile（裝箱步驟清單）</strong>。<code>docker build</code> 照它一行一行做，每一步疊成一<strong>層（layer）</strong>，疊完就是映像檔。下次再 build，沒改到的層直接重用（畫面上的 <code>CACHED</code>）——所以先放套件清單、最後才放常改的程式碼，改一行程式重新打包通常只要幾秒。
        </>
      ),
      duration: 11,
      scene: (t) => {
        const second = t.at(8.4)
        const layer = (i: number): Pick<SettingRow, 'tone' | 'note'> => {
          if (second) return i < 4 ? { tone: 'safe', note: '直接重用' } : t.at(9.4) ? { tone: 'warn', note: '重做這層' } : {}
          return t.at(5.5 + i * 0.3) ? { note: '做好了' } : {}
        }
        const layers: SettingRow[] = [
          { k: '第 1 層', v: 'node:22-alpine 底座', ...layer(0) },
          { k: '第 2 層', v: '/app 資料夾', ...layer(1) },
          { k: '第 3 層', v: '套件清單 package.json', ...layer(2) },
          { k: '第 4 層', v: '裝好的套件（最大，約 120 MB）', ...layer(3) },
          { k: '第 5 層', v: '程式碼（最常改）', ...layer(4) },
        ]
        return {
          cols: COLS,
          left: col([
            {
              id: 'df',
              node: (
                <CodeWin
                  title="Dockerfile"
                  chip="裝箱步驟清單"
                  chipTone="lav"
                  lang="sh"
                  port="dfWin"
                  portAt={0.3}
                  rows={DOCKERFILE.map((r, i) => {
                    if (!t.at(r.at)) return { text: r.text }
                    const now = !t.at(DOCKERFILE[i + 1]?.at ?? 4.8)
                    return { text: r.text, tone: now ? 'active' : undefined, val: r.note, valTone: 'safe' }
                  })}
                />
              ),
            },
            {
              id: 'layers',
              node: <SetWin title="層（layer）：一層一層疊上去" icon={<IconLayers size={14} />} chip={second ? '第二次 build' : '第一次 build'} chipTone={second ? 'green' : 'yellow'} rows={layers} />,
            },
          ]),
          right: col([
            {
              id: 'build',
              node: (
                <TermWin
                  title="你的電腦"
                  chip="docker build"
                  port="build"
                  portAt={0.2}
                  lines={reveal(t, [
                    [5.0, cmd('docker build -t acme/report-app:2.3.0 .')],
                    [5.5, line(' => [1/5] FROM docker.io/library/node:22-alpine')],
                    [5.8, line(' => [2/5] WORKDIR /app')],
                    [6.1, line(' => [3/5] COPY package*.json ./')],
                    [6.4, line(' => [4/5] RUN npm ci --omit=dev')],
                    [6.7, line(' => [5/5] COPY . .')],
                    [7.0, ok(' => naming to docker.io/acme/report-app:2.3.0')],
                    [7.2, dim('# 第一次：每一層都要做（約 38 秒，示意）')],
                    [7.9, dim('# 改了 server.js 一行，再 build 一次')],
                    [8.4, cmd('docker build -t acme/report-app:2.3.1 .')],
                    [8.7, line(' => [1/5] FROM docker.io/library/node:22-alpine')],
                    [8.8, ok(' => CACHED [2/5] WORKDIR /app')],
                    [8.9, ok(' => CACHED [3/5] COPY package*.json ./')],
                    [9.0, ok(' => CACHED [4/5] RUN npm ci --omit=dev')],
                    [9.4, line(' => [5/5] COPY . .')],
                    [9.7, ok(' => naming to docker.io/acme/report-app:2.3.1')],
                    [9.9, dim('# 只重做最後一層（約 2 秒，示意）')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            df: { at: [0.5, 0.22], busy: t.at(5.0) && !t.at(7.0) },
            img: { at: [0.5, 0.74], busy: (t.at(5.0) && !t.at(7.0)) || (t.at(8.4) && !t.at(9.7)), tone: t.at(7.0) ? 'safe' : 'idle', badge: t.at(9.7) ? { text: '2.3.1：重用 4 層', tone: 'green' } : t.at(7.0) ? { text: '2.3.0：5 層', tone: 'lav' } : null },
          },
          links: [
            { from: 'df', to: 'img' },
            { from: 'df', to: 'dfWin', kind: 'zoom' },
          ],
          flows: [
            { id: 'b1', from: 'df', to: 'img', token: 'layers', label: 'docker build', start: 5.0, end: 7.0 },
            { id: 'b2', from: 'df', to: 'img', token: 'layers', label: '只做最後一層', start: 9.2, end: 9.7 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 跑起來：run、ps、logs、exec、stop／rm ───────── */
    {
      id: 'run',
      label: '跑起來',
      title: 'docker run：把箱子打開跑起來，再把箱子的門接到主機的門',
      text: (
        <>
          <strong>程式在箱子裡開了一扇門，外面要連得到，得把它接到主機的一扇門。</strong><code>docker run</code> 開出一個容器：<code>-d</code> 讓它在背景跑、<code>--name</code> 幫它取名字、<code>-p 8080:3000</code> 是 <strong>port 對應（把箱子裡的門接到主機的門）</strong>——外面連主機的 8080，會轉到容器裡的 3000。之後用 <code>docker ps</code> 看誰在跑、<code>docker logs</code> 看它的紀錄、<code>docker exec</code> 進到容器裡看、<code>docker stop</code>／<code>docker rm</code> 停掉、刪掉。
        </>
      ),
      duration: 10,
      scene: (t) => ({
        cols: COLS,
        left: col([
          {
            id: 'term',
            node: (
              <TermWin
                title="伺服器"
                chip="常用指令"
                port="term"
                portSide="right"
                portAt={0.2}
                lines={reveal(t, [
                  [0.3, cmd('docker run -d -p 8080:3000 --name report acme/report-app:2.3.0')],
                  [0.8, line(ID_RUN)],
                  [1.4, cmd("docker ps --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'")],
                  [1.8, line('NAMES    STATUS         PORTS')],
                  [1.9, ok('report   Up 6 seconds   0.0.0.0:8080->3000/tcp')],
                  [2.8, cmd('curl http://localhost:8080/health')],
                  [3.3, ok('{"status":"ok"}')],
                  [4.0, cmd('docker logs --tail 2 report')],
                  [4.3, line('Server listening on port 3000')],
                  [4.4, line('GET /health 200 2ms')],
                  [5.2, cmd('docker exec -it report sh')],
                  [5.6, line('/app # ls')],
                  [5.9, line('node_modules  package.json  server.js')],
                  [6.3, line('/app # exit')],
                  [7.0, cmd('docker stop report')],
                  [7.4, line('report')],
                  [7.8, cmd('docker rm report')],
                  [8.1, line('report')],
                ])}
              />
            ),
          },
        ]),
        right: col([
          {
            id: 'port',
            grow: 1.25,
            node: (
              <SetWin
                title="port 對應：-p 8080:3000"
                icon={<IconServer size={14} />}
                chip="把箱子的門接出來"
                rows={[
                  { k: '外面的人', v: '連 主機:8080', tone: t.at(2.8) ? 'safe' : undefined },
                  { k: 'Docker 轉接', v: '主機 8080 → 容器 3000', tone: t.at(3.0) ? 'safe' : undefined, note: t.at(3.0) ? '轉進去' : undefined },
                  { k: '程式在聽', v: '容器裡的 3000（由程式決定；EXPOSE 只是註明）', tone: t.at(3.2) ? 'safe' : undefined, note: t.at(3.2) ? '主機的一扇門只能接一個容器' : undefined },
                  { k: '小心', v: '-p 預設對所有網卡開放', tone: t.at(3.4) ? 'warn' : undefined, note: t.at(3.4) ? '只給本機用：-p 127.0.0.1:8080:3000' : undefined },
                ]}
              />
            ),
          },
          {
            id: 'cmds',
            grow: 1.6,
            node: (
              <Win title="六個最常用的指令" icon={<IconCheck size={14} />} chip="白話" chipTone="yellow">
                <div className="dk-pad">
                  <Checks
                    compact
                    items={[
                      { id: 'run', label: <code>docker run</code>, note: '把箱子打開跑起來', state: tick(t, 0.8) },
                      { id: 'ps', label: <code>docker ps</code>, note: '看有哪些容器在跑', state: tick(t, 1.9) },
                      { id: 'logs', label: <code>docker logs</code>, note: '看程式寫下的紀錄', state: tick(t, 4.4) },
                      { id: 'exec', label: <code>docker exec</code>, note: '進到容器裡面看', state: tick(t, 6.3) },
                      { id: 'stop', label: <code>docker stop</code>, note: '停下來（還在）', state: tick(t, 7.4) },
                      { id: 'rm', label: <code>docker rm</code>, note: '刪掉這個容器', state: tick(t, 8.1) },
                    ]}
                  />
                </div>
              </Win>
            ),
          },
        ]),
        nodes: {
          img: { at: [0.5, 0.08] },
          c1: { at: [0.5, 0.47], name: '容器 report', busy: t.at(0.3) && !t.at(0.8), tone: t.at(7.4) ? 'idle' : t.at(0.8) ? 'safe' : 'idle', badge: t.at(8.1) ? { text: '已刪除', tone: 'pink' } : t.at(7.4) ? { text: '已停止', tone: 'yellow' } : t.at(0.8) ? { text: ':8080 → :3000', tone: 'lav' } : null },
          me: { at: [0.5, 0.9], name: '使用者', badge: t.at(3.3) ? { text: '連得到', tone: 'green' } : null },
        },
        links: [
          { from: 'img', to: 'c1' },
          { from: 'me', to: 'c1' },
          { from: 'c1', to: 'term', kind: 'zoom' },
        ],
        flows: [
          { id: 'run', from: 'img', to: 'c1', token: 'layers', label: 'docker run', start: 0.3, end: 0.8 },
          { id: 'req', from: 'me', to: 'c1', token: 'request', label: '主機:8080', start: 2.8, end: 3.1 },
          { id: 'res', from: 'c1', to: 'me', token: 'response', start: 3.1, end: 3.4 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 5. Volume ───────── */
    {
      id: 'volume',
      label: 'Volume',
      title: 'Volume（外接硬碟）：容器刪掉，資料還留著',
      text: (
        <>
          <strong>容器刪掉，在裡面寫的東西就跟著沒了；要留下來的資料，得存到容器外面。</strong>容器是用完可以丟的：升級、重開，常常就是刪掉舊的、開一個新的。資料庫的資料如果寫在容器裡，會一起消失。<strong>Volume（外接硬碟）</strong>是 Docker 在主機上準備的一塊儲存空間，用 <code>-v 名稱:路徑</code> 接到容器裡；容器刪掉，Volume 還在，新的容器接上去，資料就回來了。
        </>
      ),
      duration: 10.4,
      scene: (t) => {
        const withVol = t.at(5.0)
        return {
          cols: [0.39, 0.22, 0.39],
          left: col([
            {
              id: 'noVol',
              node: (
                <TermWin
                  title="沒有 Volume"
                  chip={t.at(3.8) ? '資料不見了' : '資料寫在容器裡'}
                  chipTone={t.at(3.8) ? 'pink' : 'yellow'}
                  port="noVol"
                  portSide="right"
                  portAt={0.2}
                  lines={reveal(t, [
                    [0.3, cmd('docker run -d --name db -e POSTGRES_PASSWORD=pw postgres:16')],
                    [0.6, dim('# 先等資料庫啟動完成（幾秒鐘），再連進去')],
                    [0.9, cmd(PG_INSERT)],
                    [1.4, line('INSERT 0 1')],
                    [2.0, cmd('docker rm -f db')],
                    [2.3, line('db')],
                    [2.8, cmd('docker run -d --name db -e POSTGRES_PASSWORD=pw postgres:16')],
                    [3.4, cmd(PG_SELECT)],
                    [3.8, hit('ERROR:  relation "notes" does not exist')],
                    [4.2, dim('# 新的容器是全新的箱子：剛剛建的表不見了')],
                  ])}
                />
              ),
            },
          ]),
          right: col([
            {
              id: 'vol',
              node: (
                <TermWin
                  title="有 Volume"
                  chip={t.at(8.8) ? '資料還在' : '資料寫在 Volume'}
                  chipTone={t.at(8.8) ? 'green' : 'lav'}
                  port="volTerm"
                  portAt={0.2}
                  lines={reveal(t, [
                    [5.0, cmd('docker volume create db-data')],
                    [5.2, line('db-data')],
                    [5.6, cmd('docker run -d --name db -e POSTGRES_PASSWORD=pw \\')],
                    [5.6, line('    -v db-data:/var/lib/postgresql/data postgres:16')],
                    [5.9, dim('# 先等資料庫啟動完成，再連進去')],
                    [6.2, cmd(PG_INSERT)],
                    [6.6, line('INSERT 0 1')],
                    [7.2, cmd('docker rm -f db')],
                    [7.6, cmd('docker run -d --name db -e POSTGRES_PASSWORD=pw \\')],
                    [7.6, line('    -v db-data:/var/lib/postgresql/data postgres:16')],
                    [8.2, cmd(PG_SELECT)],
                    [8.6, line('    t')],
                    [8.6, line('----------')],
                    [8.7, ok(' 客戶設定')],
                    [8.7, line('(1 row)')],
                    [9.2, dim('# 容器換了一個，資料還在 Volume 裡')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            dbc: {
              at: [0.5, 0.3],
              busy: (t.at(0.3) && !t.at(0.9)) || (t.at(2.8) && !t.at(3.4)) || (t.at(5.6) && !t.at(6.2)) || (t.at(7.6) && !t.at(8.2)),
              tone: t.at(8.7) ? 'safe' : withVol ? 'idle' : t.at(3.8) ? 'danger' : 'idle',
              badge: t.at(8.7) ? { text: '新容器，資料都在', tone: 'green' } : t.at(7.2) && !t.at(7.6) ? { text: '刪掉了', tone: 'pink' } : withVol ? null : t.at(3.8) ? { text: '資料跟著消失', tone: 'pink' } : t.at(2.0) && !t.at(2.8) ? { text: '刪掉了', tone: 'pink' } : null,
            },
            ...(withVol ? { vol: { at: [0.5, 0.8] as [number, number], tone: t.at(6.6) ? ('safe' as const) : ('idle' as const), badge: t.at(7.2) ? { text: '容器刪了，它還在', tone: 'green' as const } : null } } : {}),
          },
          links: [...(withVol ? [{ from: 'dbc', to: 'vol' }] : []), { from: 'dbc', to: withVol ? 'volTerm' : 'noVol', kind: 'zoom' as const }],
          flows: [
            { id: 'w', from: 'dbc', to: 'vol', token: 'file', label: '寫進外接硬碟', start: 6.2, end: 6.6 },
            { id: 'r', from: 'vol', to: 'dbc', token: 'file', label: '新容器接上去', start: 8.2, end: 8.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. docker-compose ───────── */
    {
      id: 'compose',
      label: 'docker-compose',
      title: 'docker-compose（一張清單開好幾個箱子）：服務之間用名字互相找到',
      text: (
        <>
          <strong>一套產品通常不只一個箱子；把它們寫在同一張清單，一行指令全部開好、接好。</strong><code>docker-compose.yml</code> 列出每個服務（這裡是程式 app 和資料庫 db）：用哪個映像檔、開哪扇門、接哪個 Volume。<code>docker compose up -d</code> 時，Docker 會建一個<strong>容器網路（箱子之間的內部網路）</strong>，容器用<strong>服務名稱</strong>互相找到——所以程式連資料庫寫 <code>db:5432</code>，不用寫 IP。<code>depends_on</code> 讓 db 先開（只管啟動順序，不會等資料庫真的能連；要等就搭配 healthcheck）；<code>docker compose down</code> 把容器收掉，Volume 預設留著。
        </>
      ),
      duration: 10.6,
      scene: (t) => {
        const up = t.at(6.5)
        const down = t.at(9.0)
        return {
          cols: COLS,
          left: col([
            {
              id: 'yml',
              node: <CodeWin title="docker-compose.yml" chip="一張清單" chipTone="lav" lang="yaml" port="yml" portAt={0.3} rows={codeRows(COMPOSE, t, 5.0)} />,
            },
          ]),
          right: col([
            {
              id: 'term',
              node: (
                <TermWin
                  title="伺服器"
                  chip={down ? '收掉了' : up ? '兩個都在跑' : 'docker compose'}
                  chipTone={down ? 'yellow' : up ? 'green' : 'lav'}
                  port="term"
                  portAt={0.2}
                  lines={reveal(t, [
                    [5.0, cmd('docker compose up -d')],
                    [5.5, line('[+] Running 4/4')],
                    [5.7, ok(' ✔ Network report_default   Created')],
                    [5.9, ok(' ✔ Volume "report_db-data"  Created')],
                    [6.2, ok(' ✔ Container report-db-1    Started')],
                    [6.5, ok(' ✔ Container report-app-1   Started')],
                    [7.2, cmd('docker compose logs --tail 2 app')],
                    [7.6, line('app-1  | Connected to database at db:5432')],
                    [7.7, line('app-1  | Server listening on port 3000')],
                    [8.4, cmd('docker compose down')],
                    [8.8, line('[+] Running 3/3')],
                    [9.0, ok(' ✔ Container report-app-1  Removed')],
                    [9.1, ok(' ✔ Container report-db-1   Removed')],
                    [9.2, ok(' ✔ Network report_default  Removed')],
                    [9.6, dim('# Volume 沒刪：下次 up，資料還在')],
                    [9.8, dim('# （down -v 才會連 Volume 一起刪）')],
                  ])}
                />
              ),
            },
          ]),
          nodes: {
            app: { at: [0.3, 0.17], name: 'app 容器', busy: t.at(6.2) && !up, tone: down ? 'idle' : up ? 'safe' : 'idle', badge: down ? { text: '收掉了', tone: 'yellow' } : t.at(7.7) ? { text: '連到 db:5432', tone: 'green' } : null },
            dbc: { at: [0.72, 0.5], name: 'db 容器', busy: t.at(5.9) && !t.at(6.2), tone: down ? 'idle' : t.at(6.2) ? 'safe' : 'idle', badge: down ? { text: '收掉了', tone: 'yellow' } : t.at(6.2) ? { text: '服務名稱：db', tone: 'lav' } : null },
            vol: { at: [0.32, 0.84], tone: t.at(5.9) ? 'safe' : 'idle', badge: t.at(9.6) ? { text: '還在', tone: 'green' } : null },
          },
          links: [
            { from: 'app', to: 'dbc' },
            { from: 'dbc', to: 'vol' },
            { from: 'app', to: 'yml', kind: 'zoom' },
          ],
          flows: [
            { id: 'q', from: 'app', to: 'dbc', token: 'request', label: 'db:5432', start: 7.2, end: 7.6 },
            { id: 'w', from: 'dbc', to: 'vol', token: 'file', start: 6.2, end: 6.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('infra-docker', {
      nodes: {
        img: { at: [0.5, 0.26] },
        c1: { at: [0.5, 0.74], name: '容器', tone: 'safe' },
      },
      links: [{ from: 'img', to: 'c1' }],
    }),
  ],
}
