import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CodeBlock } from '../components/CodeBlock'
import type { CodeLang, CodeMark } from '../components/CodeBlock'
import { IconArrowRight, IconCheck, IconSpark } from '../components/icons'
import '../styles/page.css'
import { PROPS, STAGE_LABEL, TIER_INFO } from '../topics/rendering/lab/triggerData'
import { htmlEncode } from '../topics/xss/lab/sandbox'
import './notes.css'

/* ═════════════ 速查表共用版面 ═════════════ */

export function NotesFrame({
  crumb,
  title,
  subtitle,
  children,
  points,
  links,
}: {
  crumb: string
  title: string
  subtitle: string
  children: ReactNode
  /** 右欄的「一頁重點」 */
  points: string[]
  links: { label: string; to: string; primary?: boolean }[]
}) {
  return (
    <>
      <section className="col-center panel lesson notes">
        <header className="lesson-head">
          <div className="lesson-head-text">
            <div className="crumb">{crumb}</div>
            <h1 className="lesson-title">{title}</h1>
            <p className="lesson-sub">{subtitle}</p>
          </div>
        </header>
        <div className="notes-scroll">{children}</div>
      </section>
      <aside className="col-right">
        <section className="learn panel notes-points">
          <h3>一頁重點</h3>
          <ul>
            {points.map((p) => (
              <li key={p} className="got">
                <i>
                  <IconCheck size={10} />
                </i>
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <div className="notes-links">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className={`key lg${l.primary ? ' primary step-next' : ''}`}>
                <span>{l.label}</span>
                {l.primary && <IconArrowRight size={15} />}
              </Link>
            ))}
          </div>
        </section>
      </aside>
    </>
  )
}

export function Card({ no, title, tone, children, wide }: { no?: string; title: string; tone?: 'green' | 'yellow' | 'lav' | 'pink' | 'blue'; children: ReactNode; wide?: boolean }) {
  return (
    <article className={`nt-card card${wide ? ' wide' : ''}`}>
      <h3 className="nt-title">
        {no && <span className={`nt-no ${tone ?? ''}`}>{no}</span>}
        {title}
      </h3>
      {children}
    </article>
  )
}

export function Snip({ title, lang, code, marks }: { title: string; lang: CodeLang; code: string; marks?: CodeMark[] }) {
  return <CodeBlock title={title} lang={lang} code={code} marks={marks} />
}

/* ═════════════ XSS 防禦速查 ═════════════ */

const ESCAPES = [
  { ch: '<', ent: '&lt;', why: '標籤的開始' },
  { ch: '>', ent: '&gt;', why: '標籤的結束' },
  { ch: '"', ent: '&quot;', why: '屬性值的引號' },
  { ch: "'", ent: '&#39;', why: '屬性值的引號（單引號）' },
  { ch: '&', ent: '&amp;', why: 'HTML 實體的開頭' },
]

function Encoder() {
  const [text, setText] = useState(`<img src=x onerror="alert(document.cookie)">`)
  const encoded = useMemo(() => htmlEncode(text), [text])
  const used = ESCAPES.filter((e) => text.includes(e.ch))
  const tags = (text.match(/<[a-zA-Z]/g) || []).length
  const runs = /on\w+\s*=|<script/i.test(text)
  return (
    <div className="enc">
      <textarea className="field" rows={2} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} aria-label="輸入要編碼的字串" />
      <div className="enc-out">
        <div className={`enc-col ${tags > 0 ? 'bad' : ''}`}>
          <span className="enc-label">沒有編碼 → 瀏覽器看到</span>
          <p>
            {tags > 0 ? (
              <>
                <b>{tags}</b> 個標籤{runs && '，而且會執行程式'}
              </>
            ) : (
              '純文字'
            )}
          </p>
        </div>
        <div className="enc-col good">
          <span className="enc-label">編碼之後 → 只是文字</span>
          <pre>{encoded}</pre>
        </div>
      </div>
      {used.length > 0 && (
        <div className="enc-chars">
          {used.map((e) => (
            <span key={e.ch} title={e.why}>
              <code>{e.ch}</code> → <code>{e.ent}</code>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function XssNotes() {
  return (
    <NotesFrame
      crumb="01. 資安攻防 / 速查表"
      title="XSS 防禦速查"
      subtitle="四堂課的重點整理成一頁：三種類型怎麼分、四層防禦各做什麼。"
      points={[
        'XSS = 資料被瀏覽器當成程式執行',
        '最重要的一層：輸出時依情境編碼',
        '黑名單過濾擋不完，不要當成防線',
        'CSP、HttpOnly 是保險，不是替代品',
        '顯示文字一律用 textContent',
      ]}
      links={[
        { label: '回課程', to: '/learn/xss-stored' },
        { label: '去實驗室', to: '/lab/lab-xss', primary: true },
      ]}
    >
      <div className="idea green notes-rule">
        <span className="idea-icon">
          <IconSpark size={14} />
        </span>
        <div>
          <span className="idea-label">一句話</span>
          永遠不要信任使用者輸入，並在「輸出」的那一刻，依情境做正確的編碼。
        </div>
      </div>

      <div className="notes-grid">
        <Card title="三種類型怎麼分" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>類型</th>
                  <th>惡意內容在哪</th>
                  <th>誰會中招</th>
                  <th>伺服器看得到嗎</th>
                  <th>修在哪</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <span className="pill sm pink">儲存型</span>
                  </td>
                  <td>資料庫</td>
                  <td>所有看到那一頁的人</td>
                  <td>看得到</td>
                  <td>伺服器輸出編碼</td>
                </tr>
                <tr>
                  <td>
                    <span className="pill sm yellow">反射型</span>
                  </td>
                  <td>請求（網址參數）</td>
                  <td>點了連結的人</td>
                  <td>看得到</td>
                  <td>伺服器輸出編碼</td>
                </tr>
                <tr>
                  <td>
                    <span className="pill sm lav">DOM 型</span>
                  </td>
                  <td>網址的 # 之後</td>
                  <td>點了連結的人</td>
                  <td>看不到</td>
                  <td>前端改用 textContent</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="親手試：輸出編碼在做什麼" wide>
          <Encoder />
        </Card>

        <Card no="1" tone="green" title="輸出編碼">
          <p>最重要的一層。把資料放進頁面的那一刻，讓它「只是文字」。現代框架預設就會做。</p>
          <Snip
            title="React"
            lang="js"
            code={`<p>{userInput}</p>          // ✓ 自動編碼\n<p dangerouslySetInnerHTML=… /> // ✗ 繞過保護`}
            marks={[
              { text: '<p>{userInput}</p>', tone: 'safe' },
              { text: 'dangerouslySetInnerHTML', tone: 'danger' },
            ]}
          />
        </Card>

        <Card no="2" tone="blue" title="CSP">
          <p>漏網之魚的保險。告訴瀏覽器只有帶著正確 nonce 的 script 才能執行。</p>
          <Snip title="回應標頭" lang="http" code={`Content-Security-Policy:\n  script-src 'nonce-r4nd0m';\n  object-src 'none'`} marks={[{ text: `'nonce-r4nd0m'`, tone: 'safe' }]} />
        </Card>

        <Card no="3" tone="yellow" title="HttpOnly Cookie">
          <p>把損害降到最低。JavaScript 讀不到 session，就算腳本執行也偷不走這個 cookie（但腳本仍能在瀏覽器裡借用登入身分發請求）。</p>
          <Snip title="設定 cookie" lang="http" code={`Set-Cookie: session=…;\n  HttpOnly; Secure; SameSite=Lax`} marks={[{ text: 'HttpOnly', tone: 'safe' }]} />
        </Card>

        <Card no="4" tone="lav" title="輸入驗證（白名單）">
          <p>在入口限制格式（Email、數字、日期）。對自由文字效果有限，不能當成唯一防線。</p>
          <Snip title="伺服器端" lang="js" code={`if (!/^[\\w.+-]+@[\\w-]+\\.[\\w.]+$/.test(email)) {\n  return res.status(400).end()\n}`} />
        </Card>

        <Card title="危險寫法 ↔ 安全替代" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>看到要小心</th>
                  <th>優先改用</th>
                  <th>說明</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['el.innerHTML = x', 'el.textContent = x', '只顯示文字時，永遠用 textContent'],
                  ['dangerouslySetInnerHTML / v-html', '{x} 直接插值', '真的需要 HTML 時，先用 DOMPurify 清洗'],
                  ['eval(x) / new Function(x)', 'JSON.parse(x)', '不要把字串當程式執行'],
                  ['href = x', '先檢查是否為 http(s):', '擋掉 javascript: 開頭的網址'],
                  ['document.write(x)', '建立節點 + textContent', '幾乎沒有安全的用法'],
                ].map(([bad, good, note]) => (
                  <tr key={bad}>
                    <td>
                      <code className="c-bad">{bad}</code>
                    </td>
                    <td>
                      <code className="c-good">{good}</code>
                    </td>
                    <td className="muted">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </NotesFrame>
  )
}

/* ═════════════ 渲染效能速查 ═════════════ */

const PIPE = [
  { name: 'DOM', does: '把 HTML 解析成節點樹', tone: 'blue' },
  { name: 'CSSOM', does: '把 CSS 解析成樣式結構（會阻塞渲染）', tone: 'lav' },
  { name: '渲染樹', does: '合併兩者，只留會顯示的節點', tone: 'green' },
  { name: 'Layout', does: '算出每個盒子的位置與大小', tone: 'green' },
  { name: 'Paint', does: '把盒子畫成像素', tone: 'yellow' },
  { name: 'Composite', does: '把圖層疊起來送上螢幕（GPU）', tone: 'pink' },
] as const

export function RenderNotes() {
  return (
    <NotesFrame
      crumb="02. 瀏覽器運作原理 / 速查表"
      title="渲染效能速查"
      subtitle="六個階段各做什麼、改哪個 CSS 屬性會從哪裡重跑。"
      points={[
        '順序：DOM → CSSOM → 渲染樹 → Layout → Paint → Composite',
        '改動發生得越後面，越便宜',
        '動畫優先用 transform 和 opacity',
        '讀版面、寫樣式要分開做',
        'CSS 會擋住第一個畫面，保持精簡',
      ]}
      links={[
        { label: '回課程', to: '/learn/render-pipeline' },
        { label: '去實驗室', to: '/lab/lab-render', primary: true },
      ]}
    >
      <div className="notes-grid">
        <Card title="管線的六個階段" wide>
          <ol className="pipe">
            {PIPE.map((p, i) => (
              <li key={p.name}>
                <span className={`nt-no ${p.tone}`}>{i + 1}</span>
                <b>{p.name}</b>
                <span>{p.does}</span>
              </li>
            ))}
          </ol>
        </Card>

        <Card title="改這個屬性，會重跑哪些階段？" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>屬性</th>
                  <th>Layout</th>
                  <th>Paint</th>
                  <th>Composite</th>
                  <th>成本</th>
                </tr>
              </thead>
              <tbody>
                {PROPS.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <code>{p.label}</code>
                    </td>
                    {(['layout', 'paint', 'composite'] as const).map((s) => (
                      <td key={s} aria-label={STAGE_LABEL[s]}>
                        {p.stages.includes(s) ? <span className="dot on" /> : <span className="dot" />}
                      </td>
                    ))}
                    <td>
                      <span className={`pill sm ${TIER_INFO[p.tier].tone}`}>{TIER_INFO[p.tier].label}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card no="1" tone="green" title="動畫用 transform / opacity">
          <p>它們通常只需要重做「合成」，比較容易穩定維持 60fps。</p>
          <Snip
            title="移動一個元素"
            lang="css"
            code={`/* ✗ 每一幀都重排 */\nleft: 100px;\n\n/* ✓ 只要合成 */\ntransform: translateX(100px);`}
            marks={[
              { text: 'left: 100px;', tone: 'danger' },
              { text: 'transform: translateX(100px);', tone: 'safe' },
            ]}
          />
        </Card>

        <Card no="2" tone="yellow" title="讀和寫要分開">
          <p>改了樣式又馬上讀版面，瀏覽器被迫立刻重排（強制同步佈局）。</p>
          <Snip
            title="避免在迴圈裡交錯讀寫"
            lang="js"
            code={`// ✗ 每一圈都強制重排\nfor (const el of items) {\n  el.style.width = box.offsetWidth + 'px'\n}\n\n// ✓ 先讀一次，再全部寫入\nconst w = box.offsetWidth\nfor (const el of items) el.style.width = w + 'px'`}
            marks={[{ text: 'const w = box.offsetWidth', tone: 'safe' }]}
          />
        </Card>

        <Card no="3" tone="lav" title="display:none 與 visibility:hidden">
          <p>
            <code>display:none</code> 不進渲染樹、不佔位置；<code>visibility:hidden</code> 看不到，但仍然佔著位置、仍會參與 Layout。
          </p>
        </Card>

        <Card no="4" tone="blue" title="CSS 會擋住第一個畫面">
          <p>CSSOM 準備好之前，瀏覽器不會畫出任何東西。關鍵 CSS 要盡早載入、保持精簡；用不到的延後。</p>
        </Card>
      </div>
    </NotesFrame>
  )
}
