import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { CodeMark } from '../../components/CodeBlock'
import { IconShield } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Browser, DevTools, DtNetwork, Note } from '../../real/Browser'
import type { NetRow, UrlPart } from '../../real/Browser'
import { ApBtn, ApCard, AppPage, Checks } from '../../real/ops'
import type { CheckItem } from '../../real/ops'
import { Raw, Sec, Win } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { TermWin } from './kit'
import { cmd, dim, hit, mark } from './lines'

/* ═══════════════════════════════════════════════════════════════
   進來的東西都要檢查
   所有 API 前面放一道門（apiGuard），一次看四件事：
   大小（413）、檔案真正的內容（415）、從哪個網站送來（403）、多頻繁（429）。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.2, 0.38]

const CAST: SceneNode[] = [
  { id: 'guard', kind: 'shield', name: 'apiGuard', at: [0.32, 0.5], info: 'apiGuard：放在所有 API 最前面的一層。進來的請求先在這裡檢查，過了才交給後面的程式。' },
  { id: 'api', kind: 'server', name: 'API 伺服器', at: [0.74, 0.18], info: '真正做事的程式：存檔、產生摘要、刪報告。它只處理通過檢查的請求。' },
  { id: 'evil', kind: 'evil', name: '攻擊者', at: [0.74, 0.84], info: '想讓伺服器當機、塞進惡意檔案、或冒用別人身分的人。' },
]

const SITE = 'report-app.example'
const UPLOAD_URL: UrlPart[] = [
  [SITE, 'host'],
  ['/reports/upload', 'path'],
]

/* ───────── 四道檢查 ───────── */

type Gate = 'size' | 'type' | 'site' | 'rate'
type GateState = { state: CheckItem['state']; note?: ReactNode }

const GATE_LABEL: Record<Gate, { label: string; desc: string }> = {
  size: { label: '大小 ≤ 10 MB', desc: '太大 → 413' },
  type: { label: '內容真的是 PDF（看檔頭）', desc: '不是 → 415' },
  site: { label: '從自己的網站送出（Sec-Fetch-Site）', desc: '別的網站 → 403' },
  rate: { label: '每分鐘 ≤ 20 次', desc: '太頻繁 → 429' },
}
const GATES: Gate[] = ['size', 'type', 'site', 'rate']

/**
 * 依時間一關一關檢查。plan：每一關的結果；start：第一關開始的秒數。
 * 擋下之後，後面的關卡標成「不用再看」。
 */
function runGates(t: Timeline, start: number, plan: Partial<Record<Gate, GateState>>, gap = 0.55): { items: CheckItem[]; stop: Gate | null; doneAt: number } {
  let stop: Gate | null = null
  const items: CheckItem[] = GATES.map((g, i) => {
    const at = start + i * gap
    const p = plan[g] ?? { state: 'ok' as const }
    const base = { id: g, label: GATE_LABEL[g].label, desc: GATE_LABEL[g].desc }
    if (stop) return { ...base, state: 'skip' as const, note: '不用再看' }
    if (!t.at(at)) return { ...base, state: 'todo' as const }
    if (!t.at(at + gap * 0.6)) return { ...base, state: 'now' as const }
    if (p.state === 'bad') stop = g
    return { ...base, state: p.state, note: p.note }
  })
  const last = stop ? GATES.indexOf(stop) : GATES.length - 1
  return { items, stop, doneAt: start + last * gap + gap * 0.6 }
}

interface Verdict {
  code: string
  text: string
  tone: 'ok' | 'bad'
}

function guardWin(p: { req: string; marks?: CodeMark[]; items: CheckItem[]; verdict?: Verdict | null; reqLabel?: string }) {
  return (
    <Win title="apiGuard" icon={<IconShield size={14} />} chip="所有 API 的入口" chipTone="green" port="gate" portAt={0.24}>
      <Sec no={1} label={p.reqLabel ?? '收到的請求'}>
        <Raw text={p.req} marks={p.marks} />
      </Sec>
      <Sec no={2} label="四道檢查" grow>
        <div className="dp-gates">
          <Checks items={p.items} compact />
        </div>
      </Sec>
      <div className={`dp-verdict${p.verdict ? ` ${p.verdict.tone}` : ''}`} key={p.verdict?.code ?? 'wait'}>
        {p.verdict ? (
          <>
            <span className={`dp-code${p.verdict.tone === 'bad' ? ' bad' : ''}`}>{p.verdict.code}</span>
            {p.verdict.text}
          </>
        ) : (
          <span className="dp-wait">檢查中…</span>
        )}
      </div>
    </Win>
  )
}

/* ───────── 左邊：上傳頁 ───────── */

function uploadPage(p: { file?: string; size?: string; icon?: string; pressed?: boolean; toast?: { text: string; tone: 'safe' | 'danger' } | null; who?: 'victim' | 'attacker'; note?: ReactNode; loading?: boolean }) {
  const who = p.who ?? 'victim'
  return (
    <Browser who={who} owner={who === 'victim' ? '使用者的瀏覽器' : '攻擊者的瀏覽器'} tab="上傳報告 - 報告平台" site="app" url={UPLOAD_URL} cookie={null} port="page" portY={0.42} loading={p.loading} note={p.note}>
      <AppPage brand="▦ 報告平台" color="#5b8f6a" crumb="報告 › 上傳" side={['我的報告', '上傳', '摘要', '設定'].map((s) => <span key={s} className={s === '上傳' ? 'on' : ''}>{s}</span>)}>
        <h4>上傳報告</h4>
        <p>只接受 PDF，10 MB 以內。上傳後會自動產生摘要。</p>
        <ApCard title="選擇檔案">
          <div className="dp-file-pick">
            <span className="dp-file-ico">{p.icon ?? 'PDF'}</span>
            <span className="dp-file-name">{p.file ?? '尚未選擇檔案'}</span>
            <span className="dp-file-size">{p.size ?? ''}</span>
            <ApBtn primary pressed={p.pressed} cur="upload">
              上傳
            </ApBtn>
          </div>
        </ApCard>
        {p.toast && <ApCard tone={p.toast.tone}>{p.toast.text}</ApCard>}
      </AppPage>
    </Browser>
  )
}

const left = (id: string, node: ReactNode) => <Stack items={[{ id, node }]} />
const right = (node: ReactNode) => <Column items={[{ id: 'guard', node }]} />

const LINKS: CanvasLink[] = [
  { from: 'guard', to: 'api' },
  { from: 'guard', to: 'gate', kind: 'zoom' },
]

/** 請求進門：瀏覽器 → apiGuard；通過的話 apiGuard → API */
function inFlows(from: string, label: string, at: number, pass: number | null, token: 'request' | 'malicious' | 'file' = 'request') {
  return [
    { id: 'in', from, to: 'guard', token, label, start: at, end: at + 0.8 },
    ...(pass !== null ? [{ id: 'pass', from: 'guard', to: 'api', token: 'safe' as const, label: '通過，交給程式', start: pass, end: pass + 0.7 }] : []),
  ]
}

export const deployInput: SimLessonData = {
  id: 'deploy-input',
  title: '進來的東西都要檢查',
  cast: CAST,
  next: nextStop('deploy-input'),
  beats: [
    /* ───────── 1. 正常上傳 ───────── */
    {
      id: 'normal',
      label: '正常上傳',
      title: '每個請求，先過一道門',
      text: (
        <>
          <strong>每個進來的請求，先過一道門檢查，過了才交給程式處理。</strong>這道門（apiGuard）放在所有 API 的最前面，一次看四件事：<strong>多大、是不是真的 PDF、從哪個網站送來、多頻繁</strong>。正常的上傳四關都過，伺服器才開始做事。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const press = 1.1
        const g = runGates(t, 2.3, { size: { state: 'ok', note: '2.3 MB' }, type: { state: 'ok', note: '%PDF-' }, site: { state: 'ok', note: 'same-origin' }, rate: { state: 'ok', note: '第 1 次' } })
        const passed = t.at(g.doneAt)
        const done = t.at(g.doneAt + 1.4)
        return {
          cols: COLS,
          left: left('page', uploadPage({ file: 'Q3 報告.pdf', size: '2.3 MB', pressed: t.at(press) && !t.at(press + 0.2), loading: t.at(press) && !done, toast: done ? { text: '✓ 已上傳，摘要產生中', tone: 'safe' } : null })),
          right: right(
            guardWin({
              req: t.at(press + 0.8) ? `POST /api/reports/upload\nContent-Type: application/pdf\nContent-Length: 2411724\nSec-Fetch-Site: same-origin\n檔案開頭：%PDF-1.7 …` : '（等待請求）',
              marks: [mark('%PDF-1.7', 'safe'), mark('same-origin', 'safe')],
              items: g.items,
              verdict: passed ? { code: '通過', text: '交給 API 處理 → 200 已上傳', tone: 'ok' } : null,
            }),
          ),
          nodes: {
            guard: { busy: t.at(2.3) && !passed, tone: passed ? 'safe' : 'idle', badge: passed ? { text: '四關都過', tone: 'green' } : null },
            api: { busy: passed && !done, tone: done ? 'safe' : 'idle' },
          },
          links: [{ from: 'page', to: 'guard' }, ...LINKS],
          flows: inFlows('page', 'POST /api/reports/upload', press + 0.2, g.doneAt),
          cursor: t.at(press + 0.5) ? { to: 'victim:upload', hide: true } : t.at(0.3) ? { to: 'victim:upload', press: t.at(press) } : null,
        }
      },
    },

    /* ───────── 2. 超大檔 ───────── */
    {
      id: 'size',
      label: '超大檔',
      title: '2 GB 的「PDF」：在門口就退回去',
      text: (
        <>
          <strong>太大的檔案，在門口就退回去。</strong>沒有上限的話，伺服器可能老實地把 2 GB 全收下來，塞滿記憶體或磁碟——一個請求就能讓整台卡住，所有人都不能用。先看 <code>Content-Length</code>，超過上限直接回 <strong>413</strong>；就算標頭說謊，讀到超過上限也立刻中斷。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const send = 1.6
        const g = runGates(t, 2.8, { size: { state: 'bad', note: '2 GB' } })
        const blocked = t.at(g.doneAt)
        return {
          cols: COLS,
          left: left(
            'atk',
            <TermWin
              title="終端機"
              chip="攻擊者的主機"
              chipTone="pink"
              portSide="right"
              port="atk"
              portAt={0.3}
              lines={[
                ...(t.at(0.2) ? [cmd('fallocate -l 2G big.pdf')] : []),
                ...(t.at(0.8) ? [cmd(`curl -i -F "file=@big.pdf" ${SITE}/api/reports/upload`)] : []),
                ...(t.at(send) ? [dim('上傳中…  0 / 2048 MB')] : []),
                ...(blocked ? [hit('HTTP/1.1 413 Payload Too Large')] : []),
                ...(t.at(g.doneAt + 0.6) ? [dim('（伺服器看到標頭就拒絕，檔案幾乎沒傳出去）')] : []),
              ]}
            />,
          ),
          right: right(
            guardWin({
              req: t.at(send + 0.8) ? `POST /api/reports/upload\nContent-Type: multipart/form-data; boundary=…\nContent-Length: 2147483648` : '（等待請求）',
              marks: [mark('Content-Length: 2147483648', 'danger')],
              items: g.items,
              verdict: blocked ? { code: '413', text: 'Payload Too Large：超過 10 MB 上限', tone: 'bad' } : null,
            }),
          ),
          nodes: {
            guard: { busy: t.at(2.8) && !blocked, tone: blocked ? 'safe' : 'idle', badge: blocked ? { text: '413：太大了', tone: 'green' } : null },
            api: { badge: blocked ? { text: '完全沒被打擾', tone: 'green' } : null },
            evil: { busy: t.at(0.8) && !blocked, tone: blocked ? 'warn' : 'danger' },
          },
          links: [{ from: 'evil', to: 'guard' }, { from: 'evil', to: 'atk', kind: 'zoom' }, ...LINKS],
          flows: [{ id: 'in', from: 'evil', to: 'guard', token: 'malicious', label: 'Content-Length: 2 GB', start: send, end: send + 0.9 }, ...(blocked ? [{ id: 'no', from: 'guard', to: 'evil', token: 'empty' as const, label: '413', start: g.doneAt + 0.1, end: g.doneAt + 0.7 }] : [])],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 偽裝副檔名 ───────── */
    {
      id: 'disguise',
      label: '偽裝副檔名',
      title: '改名成 .pdf 的執行檔：要看檔案真正的內容',
      text: (
        <>
          <strong>副檔名誰都能改，要看檔案真正的內容。</strong>把執行檔改名成 .pdf，看副檔名、看 Content-Type 都會被騙——那是送的人自己填的。多數檔案格式的開頭有固定的幾個位元組（magic number）：PDF 應該是 <code>%PDF-</code>，這個卻是 <code>MZ</code>（Windows 執行檔）。對不上就回 <strong>415</strong>。（檔頭只是第一關，通過的檔案仍要當成不可信的內容處理。）
        </>
      ),
      duration: 8,
      scene: (t) => {
        const press = 1.0
        const g = runGates(t, 2.4, { size: { state: 'ok', note: '312 KB' }, type: { state: 'bad', note: 'MZ ≠ %PDF-' } })
        const blocked = t.at(g.doneAt)
        return {
          cols: COLS,
          left: left(
            'page',
            uploadPage({
              who: 'attacker',
              file: '報價單.pdf',
              size: '312 KB',
              pressed: t.at(press) && !t.at(press + 0.2),
              loading: t.at(press) && !blocked,
              toast: blocked ? { text: '✕ 檔案格式不符：只接受 PDF（415）', tone: 'danger' } : null,
              note: t.at(0.3) && !t.at(press + 0.4) && (
                <Note tone="danger" arrow="down" style={{ left: 140, top: 92 }}>
                  其實是改了名字的 .exe
                </Note>
              ),
            }),
          ),
          right: right(
            guardWin({
              req: t.at(press + 0.8) ? `POST /api/reports/upload\nContent-Type: application/pdf   ← 送的人自己填的\nfilename="報價單.pdf"\n\n檔案開頭：4D 5A 90 00 …  （MZ）` : '（等待請求）',
              marks: [mark('4D 5A 90 00 …  （MZ）', 'danger'), mark('← 送的人自己填的', 'warn')],
              items: g.items,
              verdict: blocked ? { code: '415', text: 'Unsupported Media Type：不是 PDF', tone: 'bad' } : null,
            }),
          ),
          nodes: {
            guard: { busy: t.at(2.4) && !blocked, tone: blocked ? 'safe' : 'idle', badge: blocked ? { text: '415：不是 PDF', tone: 'green' } : null },
            api: { badge: blocked ? { text: '沒收到這個檔案', tone: 'green' } : null },
          },
          links: [{ from: 'page', to: 'guard' }, ...LINKS],
          flows: [...inFlows('page', '報價單.pdf（其實是 .exe）', press + 0.2, null, 'malicious'), ...(blocked ? [{ id: 'no', from: 'guard', to: 'page', token: 'empty' as const, label: '415', start: g.doneAt + 0.1, end: g.doneAt + 0.7 }] : [])],
          cursor: t.at(press + 0.5) ? { to: 'attacker:upload', hide: true } : t.at(0.2) ? { to: 'attacker:upload', press: t.at(press) } : null,
        }
      },
    },

    /* ───────── 4. 跨站請求 ───────── */
    {
      id: 'cross',
      label: '跨站請求',
      title: '別的網站代送的請求：看 Sec-Fetch-Site',
      text: (
        <>
          <strong>只接受從自己網站發出的請求。</strong>別的網站可以叫你的瀏覽器偷偷送請求過來，cookie 沒有 SameSite 限制時還會自動帶上——這就是{' '}
          <Link className="dp-link" to="/learn/csrf">
            CSRF
          </Link>
          。瀏覽器會在請求上標 <code>Sec-Fetch-Site</code>，說明它從哪裡發出；不是 same-origin 就回 <strong>403</strong>（很舊的瀏覽器不會送這個標頭，所以通常還會搭配 SameSite cookie 或 CSRF token）。（
          <Link className="dp-link" to="/learn/cors">
            CORS
          </Link>{' '}
          管的是別的網站「讀不讀得到回應」，一般的表單送出它擋不住。另外，這個標頭只能防「別的網站借用瀏覽器」：自己寫的程式可以亂填，很舊的瀏覽器也沒有，要搭配 CSRF token 或檢查 Origin。）
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const send = 1.8
        const g = runGates(t, 3.2, { size: { state: 'ok', note: '0.1 KB' }, type: { state: 'skip', note: '不是上傳' }, site: { state: 'bad', note: 'cross-site' } })
        const blocked = t.at(g.doneAt)
        return {
          cols: COLS,
          left: left(
            'evil',
            <Browser
              who="victim"
              owner="使用者的瀏覽器"
              tab="免費貓咪桌布"
              site="cats"
              url={[
                ['evil.example', 'host'],
                ['/wallpaper', 'path'],
              ]}
              tabsBefore={[{ title: '我的報告 - 報告平台', site: 'app' }]}
              cookie={null}
              port="page"
              portY={0.42}
              note={
                t.at(send) && (
                  <Note tone="danger" arrow="none" style={{ left: 24, top: 210 }}>
                    看不見的表單已經自動送出：刪除報告 #42
                  </Note>
                )
              }
            >
              <AppPage brand="🐾 貓咪桌布" color="#c27a3a" crumb="免費下載">
                <h4>今日精選：會握手的貓</h4>
                <p>點一下就能下載高解析度桌布。</p>
                <ApCard title="cat-1920x1080.jpg">
                  <div className="dp-cat">🐈</div>
                </ApCard>
              </AppPage>
            </Browser>,
          ),
          right: right(
            guardWin({
              req: t.at(send + 0.8) ? `POST /api/reports/42/delete\nOrigin: https://evil.example\nSec-Fetch-Site: cross-site\nCookie: session=7f3a…   ← 瀏覽器自動帶上` : '（等待請求）',
              marks: [mark('Sec-Fetch-Site: cross-site', 'danger'), mark('Cookie: session=7f3a…', 'warn')],
              items: g.items,
              verdict: blocked ? { code: '403', text: 'Forbidden：不是從自己的網站送出', tone: 'bad' } : null,
            }),
          ),
          nodes: {
            guard: { busy: t.at(3.2) && !blocked, tone: blocked ? 'safe' : 'idle', badge: blocked ? { text: '403：跨站請求', tone: 'green' } : null },
            api: { badge: blocked ? { text: '報告沒被刪', tone: 'green' } : null },
            evil: { name: 'evil.example', tone: 'danger', busy: t.at(0.4) && !t.at(send) },
          },
          links: [{ from: 'page', to: 'guard' }, { from: 'evil', to: 'page' }, ...LINKS],
          flows: [
            { id: 'trap', from: 'evil', to: 'page', token: 'malicious', label: '藏了表單的網頁', start: 0.4, end: 1.3 },
            { id: 'in', from: 'page', to: 'guard', token: 'malicious', label: 'POST …/delete（帶著 cookie）', start: send, end: send + 0.9 },
            ...(blocked ? [{ id: 'no', from: 'guard', to: 'page', token: 'empty' as const, label: '403', start: g.doneAt + 0.1, end: g.doneAt + 0.7 }] : []),
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 限流 429 ───────── */
    {
      id: 'rate',
      label: '限流 429',
      title: '一分鐘一千次：太頻繁就先等一下',
      text: (
        <>
          <strong>同一個人太頻繁，就先請他等一下。</strong>每個帳號或 IP 每分鐘只能呼叫固定次數，超過就回 <strong>429</strong>，並用 <code>Retry-After</code> 告訴對方多久後再來。這能大幅拖慢暴力嘗試，也避免一個人把伺服器——和背後的 AI 帳單——用光。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const run = 1.6
        const n = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => t.at(run + 0.3 + i * 0.3)).length
        const over = t.at(run + 0.3 + 4 * 0.3)
        const g = runGates(t, 3.2, { size: { state: 'ok', note: '0.2 KB' }, type: { state: 'skip', note: '不是上傳' }, site: { state: 'ok', note: 'same-origin' }, rate: { state: 'bad', note: '第 21 次' } }, 0.4)
        const blocked = t.at(g.doneAt)
        const rows: NetRow[] = Array.from({ length: n }, (_, i) => {
          const tooMany = i >= 4
          return { name: 'summarize', status: tooMany ? '429' : '200', type: 'fetch', domain: SITE, initiator: 'VM12:1', tone: tooMany ? 'danger' : undefined, fresh: i === n - 1 }
        })
        return {
          cols: COLS,
          left: left(
            'page',
            <Browser
              who="attacker"
              owner="攻擊者的瀏覽器"
              tab="我的報告 - 報告平台"
              site="app"
              url={[
                [SITE, 'host'],
                ['/reports', 'path'],
              ]}
              cookie={null}
              port="page"
              portY={0.3}
              devtools={
                <DevTools tab="Network" height={196}>
                  <div className="dp-console-in">
                    <b>&gt;</b> {t.typed("for (let i = 0; i < 1000; i++) fetch('/api/reports/summarize', { method: 'POST' })", 0.2, 60)}
                  </div>
                  <DtNetwork rows={rows.slice(-5)} />
                </DevTools>
              }
            >
              <AppPage brand="▦ 報告平台" color="#5b8f6a" crumb="我的報告">
                <h4>我的報告</h4>
                <p>每一份都可以按「產生摘要」（背後呼叫付費的 AI 服務）。</p>
              </AppPage>
            </Browser>,
          ),
          right: right(
            guardWin({
              req: t.at(run + 0.3) ? `POST /api/reports/summarize\nSec-Fetch-Site: same-origin\nCookie: session=…（攻擊者自己的帳號）\n\n這個帳號這一分鐘：第 ${over ? 21 : 1 + n} 次` : '（等待請求）',
              marks: over ? [mark('第 21 次', 'danger')] : [],
              items: over ? g.items : GATES.map((id) => ({ id, label: GATE_LABEL[id].label, desc: GATE_LABEL[id].desc, state: t.at(run + 0.4) ? ('ok' as const) : ('todo' as const) })),
              reqLabel: '收到的請求（一直來）',
              verdict: blocked ? { code: '429', text: 'Too Many Requests · Retry-After: 60', tone: 'bad' } : t.at(run + 0.5) && !over ? { code: '200', text: '通過', tone: 'ok' } : null,
            }),
          ),
          nodes: {
            guard: { busy: t.at(run + 0.3) && !blocked, tone: blocked ? 'safe' : 'idle', badge: blocked ? { text: '429：先等 60 秒', tone: 'green' } : null },
            api: { busy: t.at(run + 0.3) && !over, badge: blocked ? { text: '負載正常', tone: 'green' } : null },
          },
          links: [{ from: 'page', to: 'guard' }, ...LINKS],
          flows: [
            ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ id: `r${i}`, from: 'page', to: 'guard', token: (i >= 4 ? 'malicious' : 'request') as 'malicious' | 'request', label: i === 0 ? 'POST /summarize ×1000' : undefined, start: run + i * 0.3, end: run + 0.6 + i * 0.3 })),
            ...[0, 1, 2].map((i) => ({ id: `p${i}`, from: 'guard', to: 'api', token: 'safe' as const, start: run + 0.7 + i * 0.3, end: run + 1.2 + i * 0.3 })),
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('deploy-input', {
      nodes: { guard: { tone: 'safe' }, api: { tone: 'safe' } },
      links: [{ from: 'guard', to: 'api' }],
    }),
  ],
}

