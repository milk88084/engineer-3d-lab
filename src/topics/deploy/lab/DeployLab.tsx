import { SpotLab } from '../../../lab/SpotLab'
import type { SpotCase } from '../../../lab/SpotLab'
import type { SceneNode } from '../../../scene/Scene'

/* ═══════════════════════════════════════════════════════════════
   實驗：部署前資安檢查
   一份準備上線的部署設定，藏了五個問題：
   .env 進了版控、資料庫對外、CORS 開成 *、log 印出 token、上傳沒有大小上限。
   每一題先點出有問題的那一行，再選對修法。
   ═══════════════════════════════════════════════════════════════ */

const CAST: SceneNode[] = [
  { id: 'config', kind: 'doc', name: '部署設定', at: [0.3, 0.18], info: '準備上線的設定與程式。上線之前，先在這裡把問題抓出來。' },
  { id: 'check', kind: 'shield', name: '上線前檢查', at: [0.72, 0.5], info: '上線前的檢查關卡：問題修好了才放行。' },
  { id: 'evil', kind: 'evil', name: '攻擊者', at: [0.3, 0.84], info: '設定上的每一個小洞，都是攻擊者的入口。' },
]

/**
 * 3D 舞台：找到問題 → 設定變紅、攻擊者出現（說他能做什麼）；
 * 修好 → 檢查關卡放行，攻擊者那條路被堵住。
 * leak：問題是「東西流出去」（密鑰、token），否則是「有人打進來」。
 */
function stage(found: string, attacker: string, leak = false) {
  return ({ found: f, solved }: { found: boolean; solved: boolean }) => ({
    nodes: {
      config: { tone: solved ? ('safe' as const) : f ? ('danger' as const) : ('idle' as const), badge: f && !solved ? { text: found, tone: 'pink' as const } : null },
      check: { tone: solved ? ('safe' as const) : ('idle' as const), busy: solved, badge: solved ? { text: '修好才上線', tone: 'green' as const } : null },
      ...(f ? { evil: { tone: solved ? ('idle' as const) : ('danger' as const), badge: solved ? { text: '這條路堵住了', tone: 'yellow' as const } : { text: attacker, tone: 'pink' as const } } } : {}),
    },
    links: [
      { from: 'config', to: 'check' },
      { from: 'config', to: 'doc', kind: 'zoom' as const },
      ...(f ? [{ from: 'evil', to: solved ? 'check' : 'config' }] : []),
    ],
    flows: solved
      ? [{ id: 'blk', from: 'evil', to: 'check', token: 'malicious' as const, label: '進不來', start: 0.1, end: 0.8 }]
      : f
        ? [leak ? { id: 'out', from: 'config', to: 'evil', token: 'secret' as const, label: '流出去', start: 0.1, end: 0.9 } : { id: 'in', from: 'evil', to: 'config', token: 'malicious' as const, label: '從這裡進來', start: 0.1, end: 0.9 }]
        : [],
  })
}

const CASES: SpotCase[] = [
  /* ───────── 1. .env 進了版控 ───────── */
  {
    id: 'env',
    tab: '.env 進版控',
    title: '這次要 push 的 commit',
    brief: <>上線前最後一個 commit：加上 Docker 和部署設定。看看這次 commit 了哪些檔案——有一個不該出現在這裡。</>,
    doc: {
      title: 'git show --stat HEAD',
      chip: '準備 push',
      chipTone: 'yellow',
      lang: 'text',
      rows: [
        { text: 'commit 9f2c1a7  加上部署設定', dim: true },
        { text: '' },
        { id: 'docker', text: ' Dockerfile           | 12 ++++++++++++' },
        { id: 'compose', text: ' docker-compose.yml   | 18 ++++++++++++++++++' },
        { id: 'env', text: ' .env                 |  4 ++++' },
        { id: 'server', text: ' src/server.js        | 25 +++++++++++++++++++------' },
        { id: 'readme', text: ' README.md            |  6 ++++++' },
        { text: '' },
        { text: ' 5 files changed, 59 insertions(+), 6 deletions(-)', dim: true },
      ],
    },
    answer: 'env',
    found: (
      <>
        <code>.env</code> 裡是資料庫密碼和 API key，<strong>不該進 git</strong>。push 之後，每個拿得到 repo 的人都有，而且永遠留在歷史裡。
      </>
    ),
    miss: {
      docker: 'Dockerfile 是怎麼打包程式，本來就該進 git（只要裡面沒寫密碼）。',
      compose: 'docker-compose.yml 描述服務怎麼組起來，可以進 git；密碼應該用 ${變數} 從環境帶進來。',
      server: '程式碼本來就該進 git。',
      readme: '說明文件，沒問題。',
    },
    missDefault: '這一行沒問題。哪個檔案裝的是「值」，而不是程式？',
    ask: '該怎麼修？',
    options: [
      { id: 'a', ok: true, text: <>把 <code>.env</code> 移出 git（<code>git rm --cached .env</code>）並加進 <code>.gitignore</code>；裡面的密碼和 key 全部作廢換新</>, why: '對。移出 git 防止下一次；已經進過 git 的密鑰要當成外洩，作廢換新。' },
      { id: 'b', ok: false, text: '把 repo 改成私人就好', why: '私人 repo 一樣有很多人和系統拿得到，而且之後改回公開、或帳號被盜，就全部外洩。密鑰本來就不該進 git。' },
      { id: 'c', ok: false, text: '下一個 commit 再把 .env 刪掉', why: '刪掉只是「最新版」看不到，git 歷史裡還在，任何人都翻得出來。' },
    ],
    takeaway: (
      <>
        密鑰<strong>不進 git</strong>：<code>.env</code> 一開始就放進 <code>.gitignore</code>；萬一進去了，先作廢再清理。
      </>
    ),
    scene: stage('.env 進了 git', '翻 repo 拿到密碼', true),
  },

  /* ───────── 2. 資料庫對外 ───────── */
  {
    id: 'db',
    tab: '資料庫對外',
    title: 'docker-compose.yml：服務怎麼對外',
    brief: <>正式機上用 Docker 跑兩個服務：API 和資料庫。<code>ports</code> 決定哪些連接埠會開在主機上、讓外面連得到。哪一個不該開？</>,
    doc: {
      title: 'docker-compose.yml',
      chip: '正式機',
      chipTone: 'yellow',
      lang: 'yaml',
      rows: [
        { text: 'services:' },
        { id: 'api', text: '  api:' },
        { id: 'build', text: '    build: .' },
        { id: 'apiport', text: '    ports: ["443:3000"]' },
        { text: '' },
        { id: 'db', text: '  db:' },
        { id: 'image', text: '    image: postgres:16' },
        { id: 'dbport', text: '    ports: ["5432:5432"]' },
        { id: 'pw', text: '    environment:' },
        { id: 'pw2', text: '      POSTGRES_PASSWORD: ${DB_PASSWORD}' },
      ],
    },
    answer: 'dbport',
    found: (
      <>
        <code>"5432:5432"</code> 把資料庫的連接埠開在主機上——主機有公開 IP，資料庫就<strong>對整個網路開放</strong>，馬上會被掃到、被一直試密碼。
      </>
    ),
    miss: {
      apiport: 'API 本來就要讓使用者連，開 443 沒問題。',
      pw2: '密碼從環境變數帶進來，沒有寫死，這是對的。',
      image: '指定版本的官方映像檔，沒問題。',
    },
    missDefault: '這一行沒問題。誰需要連資料庫？外面的人需要嗎？',
    ask: '該怎麼修？',
    options: [
      { id: 'a', ok: true, text: <>拿掉 db 的 <code>ports</code>，API 透過 Docker 內部網路連 <code>db:5432</code>；要管理時走 VPN 或跳板機</>, why: '對。資料庫只讓 API 連得到，外面連門都看不到。' },
      { id: 'b', ok: false, text: '改成不常見的連接埠，例如 15432', why: '掃描程式會掃所有連接埠，換號碼只是晚一點被找到。' },
      { id: 'c', ok: false, text: '把資料庫密碼設得很長很複雜', why: '要設，但不夠：開在網路上就會一直挨打，資料庫本身有漏洞時密碼也幫不上忙。' },
    ],
    takeaway: (
      <>
        資料庫<strong>不對外</strong>：只讓需要它的程式連得到，管理走 VPN／跳板機。
      </>
    ),
    scene: stage('5432 對外開放', '一直試資料庫密碼'),
  },

  /* ───────── 3. CORS * ───────── */
  {
    id: 'cors',
    tab: 'CORS *',
    title: 'server.js：API 的共用設定',
    brief: <>這是內部報表 API 的進入點。前端只有一個：<code>https://app.example.com</code>。其中一行，讓「任何網站」的網頁都能透過使用者的瀏覽器讀到這支 API 的回應。</>,
    doc: {
      title: 'src/server.js',
      chip: 'API',
      chipTone: 'yellow',
      lang: 'js',
      rows: [
        { id: 'app', text: 'const app = express()' },
        { id: 'helmet', text: 'app.use(helmet())' },
        { id: 'cors', text: "app.use(cors({ origin: '*' }))" },
        { id: 'json', text: "app.use(express.json({ limit: '1mb' }))" },
        { id: 'route', text: "app.use('/api', apiGuard, routes)" },
        { text: '' },
        { id: 'listen', text: 'app.listen(process.env.PORT)' },
      ],
    },
    answer: 'cors',
    found: (
      <>
        <code>origin: '*'</code> 等於告訴瀏覽器：<strong>任何網站</strong>的網頁都可以讀到這支 API 的回應（不需要登入就拿得到的那些；內部 API 常常就是這樣）。前端明明只有一個，卻對所有網站開放。
      </>
    ),
    miss: {
      helmet: 'helmet 會加上一組安全相關的回應標頭，是好習慣。',
      json: 'JSON 本文限制 1 MB，很好。',
      route: '所有 API 先過 apiGuard，很好。',
      listen: '連接埠從環境變數讀，沒問題。',
    },
    missDefault: '這一行沒問題。哪一行決定了「哪些網站可以讀到回應」？',
    ask: '該怎麼修？',
    options: [
      { id: 'a', ok: true, text: <>改成白名單，只允許自己的前端：<code>origin: ['https://app.example.com']</code></>, why: '對。只開給需要的網站；預設不開放，需要再加。' },
      { id: 'b', ok: false, text: <>再加上 <code>credentials: true</code>，讓登入的使用者也能用</>, why: '更危險：這是想讓別的網站帶著使用者的登入狀態讀資料（瀏覽器也不接受 * 搭配 credentials）。' },
      { id: 'c', ok: false, text: <>留著 *，前端改用 <code>mode: 'no-cors'</code> 呼叫</>, why: '這是前端的設定，改不了伺服器對其他網站開放的事實。' },
    ],
    takeaway: (
      <>
        CORS 用<strong>白名單</strong>：只列出自己的前端網域，不要用 <code>*</code>。
      </>
    ),
    scene: stage('對所有網站開放', '從別的網站讀資料'),
  },

  /* ───────── 4. log 印出 token ───────── */
  {
    id: 'log',
    tab: 'log 印 token',
    title: 'auth.js：登入成功之後',
    brief: <>登入成功會發一個 token 給使用者，之後每個請求都靠它證明身分。log 會被收集到監控平台、保存好幾個月。有一行把不該留下的東西寫進去了。</>,
    doc: {
      title: 'src/auth.js',
      chip: 'API',
      chipTone: 'yellow',
      lang: 'js',
      rows: [
        { id: 'route', text: "app.post('/api/login', async (req, res) => {" },
        { id: 'check', text: '  const user = await checkPassword(req.body)' },
        { id: 'sign', text: '  const token = signToken(user.id)' },
        { id: 'info', text: "  logger.info('login ok', { userId: user.id })" },
        { id: 'debug', text: "  logger.debug('issued token', { token })" },
        { id: 'res', text: '  res.json({ token })' },
        { text: '})' },
      ],
    },
    answer: 'debug',
    found: (
      <>
        把完整的 <strong>token</strong> 寫進 log：任何看得到 log 的人——同事、監控平台、備份——都能<strong>直接冒用</strong>這個使用者登入。
      </>
    ),
    miss: {
      info: '記 userId 可以：查問題需要，它也不是密鑰。',
      sign: '發 token 是登入的正常流程。',
      res: 'token 本來就要回傳給使用者。',
      check: '驗證密碼，正常流程。',
    },
    missDefault: '這一行沒問題。哪一行把「拿到就能用」的東西寫到別的地方？',
    ask: '該怎麼修？',
    options: [
      { id: 'a', ok: true, text: 'log 不記 token（真的需要對照，只記前幾碼或雜湊）；只留查問題需要的欄位：時間、request id、userId、狀態碼', why: '對。log 只記「查問題需要的」，密鑰類的東西一律不寫。' },
      { id: 'b', ok: false, text: '沒關係，正式環境不會開 debug', why: '總有一天有人為了查問題把 debug 打開——那天的 token 就全進 log 了。' },
      { id: 'c', ok: false, text: '把 log 檔設成只有管理員能看', why: '有幫助但不夠：log 會被轉送、備份、保存很久。根本做法是不寫進去。' },
    ],
    takeaway: (
      <>
        log 只記<strong>查問題需要的</strong>；密碼、token、個資不寫，或先遮蔽。
      </>
    ),
    scene: stage('token 寫進 log', '從 log 撿 token 冒用', true),
  },

  /* ───────── 5. 上傳沒有大小上限 ───────── */
  {
    id: 'upload',
    tab: '上傳沒上限',
    title: 'upload.js：接收上傳的報告',
    brief: <>使用者可以上傳 PDF 報告，系統讀完內容後產生摘要。這段程式少設了一個限制——一個請求就能把伺服器拖垮。</>,
    doc: {
      title: 'src/upload.js',
      chip: 'API',
      chipTone: 'yellow',
      lang: 'js',
      rows: [
        { id: 'imp', text: "import multer from 'multer'" },
        { id: 'multer', text: "const upload = multer({ dest: 'uploads/' })" },
        { text: '' },
        { id: 'route', text: "app.post('/api/reports/upload'," },
        { id: 'single', text: "  upload.single('file')," },
        { id: 'handler', text: '  async (req, res) => {' },
        { id: 'pdf', text: '    const text = await extractPdf(req.file.path)' },
        { id: 'res', text: '    res.json({ ok: true, pages: text.pages })' },
        { text: '  })' },
      ],
    },
    answer: 'multer',
    found: (
      <>
        上傳設定<strong>沒有大小上限</strong>。有人上傳 2 GB 的檔案，伺服器就老實地收下、寫進硬碟、再讀進來解析——一個請求就能讓整台卡住。
      </>
    ),
    miss: {
      single: '只收一個名為 file 的欄位，沒問題——問題在它收多大。',
      pdf: '解析 PDF 是功能本身；要先確定進來的檔案不會太大、而且真的是 PDF。',
      route: '路由本身沒問題。',
    },
    missDefault: '這一行沒問題。是哪裡決定了「最多收多大」？',
    ask: '該怎麼修？',
    options: [
      { id: 'a', ok: true, text: <>設上限 <code>limits: {'{'} fileSize: 10 * 1024 * 1024 {'}'}</code>，超過回 413；前面的反向代理也設同樣的上限</>, why: '對。伺服器一定要自己設上限（multer 超過時會丟出錯誤，要自己接住並回 413）；反向代理再擋一層，太大的請求根本到不了程式。' },
      { id: 'b', ok: false, text: '在前端檢查檔案大小，太大就不讓使用者按上傳', why: '前端檢查只是體驗，攻擊者可以直接呼叫 API 繞過。檢查一定要在伺服器。' },
      { id: 'c', ok: false, text: '把伺服器的硬碟加大到 2 TB', why: '只是把問題延後，而且記憶體、解析時間一樣會被拖垮。' },
    ],
    takeaway: (
      <>
        進來的東西<strong>在伺服器檢查</strong>：大小上限（413）、檔案內容、來源、頻率。
      </>
    ),
    scene: stage('沒有大小上限', '上傳 2 GB 拖垮伺服器'),
  },
]

export function DeployLab() {
  return <SpotLab labId="lab-deploy-check" title="部署前資安檢查" cast={CAST} cases={CASES} cols={[0.45, 0.19, 0.36]} doneLink={{ label: '看速查表：部署資安', to: '/notes/notes-deploy' }} />
}
