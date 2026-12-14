import { useState } from 'react'
import { IconCheck, IconSpark } from '../components/icons'
import '../topics/integration/notes.css'
import { Card, NotesFrame, Snip } from './Notes'

/* ═════════════ 系統整合速查 ═════════════
   最重要的是「串接之前問客戶的 10 個問題」：可以一鍵複製，貼進信件或會議記錄。
   其他卡片是這一章幾堂課的重點。 */

interface Question {
  q: string
  /** 為什麼要問 */
  why: string
  /** 沒問清楚會怎樣 */
  risk: string
}

const GROUPS: { title: string; tone: 'green' | 'yellow' | 'pink'; items: Question[] }[] = [
  {
    title: '接得上嗎',
    tone: 'green',
    items: [
      { q: '有沒有 API？有沒有文件？', why: '有 API 最單純；沒有的話，要談中介資料表、檔案交換或 Webhook。', risk: '做到一半才發現只能匯出 Excel' },
      { q: '認證方式是什麼？', why: 'API key、OAuth、帳密？誰發給我們、多久過期、怎麼換新、可不可以多組。', risk: 'token 過期，半夜排程全部 401' },
      { q: '有沒有測試環境？', why: '測試資料能不能隨便寫？和正式環境的差異是什麼？', risk: '在正式環境試打，改到真的客戶資料' },
      { q: '網路怎麼通？要開什麼權限？', why: '要不要 VPN、白名單 IP、防火牆；我們的帳號能讀哪些、寫哪些。', risk: '程式寫好了，連線卻要等兩週申請' },
    ],
  },
  {
    title: '資料長什麼樣',
    tone: 'yellow',
    items: [
      { q: '資料量多大？', why: '一次幾筆、總共幾筆、每個月長多少——決定分頁、批次大小和逾時。', risk: '測試 100 筆很順，上線 20 萬筆逾時' },
      { q: '多久要同步一次？', why: '要即時、每小時，還是每天一次？決定用排程還是 Webhook。', risk: '做成每天一次，客戶以為是即時' },
      { q: '欄位怎麼定義？', why: '日期與時區、金額單位、編碼（BOM）、空值、代碼對照表。', risk: '時差 8 小時、金額差 100 倍' },
      { q: '呼叫有沒有限制？', why: '每分鐘幾次？有沒有不能打的時段（月結、夜間批次）？', risk: '一直被 429，或拖慢對方的系統' },
    ],
  },
  {
    title: '出事的時候',
    tone: 'pink',
    items: [
      { q: '出錯了怎麼處理、怎麼對帳？', why: '對方錯誤怎麼通知？資料錯了誰修？可不可以重送？用什麼核對筆數？', risk: '兩邊數字對不起來，沒人知道該誰修' },
      { q: '誰是窗口？', why: '業務窗口、技術窗口，出事時找誰（包含假日）。', risk: '週末出問題，找不到任何人' },
    ],
  },
]

const ALL = GROUPS.flatMap((g) => g.items)

function copyText() {
  return ['串接前要確認的 10 件事', '', ...ALL.map((x, i) => `${i + 1}. ${x.q}\n   ${x.why}`)].join('\n')
}

function Questions() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* 瀏覽器不允許就算了 */
    }
  }
  const starts = GROUPS.map((_, i) => GROUPS.slice(0, i).reduce((sum, g) => sum + g.items.length, 0))
  return (
    <div className="iq">
      <div className="iq-head">
        <p>每一題右邊是「沒問清楚的話，常見的下場」。</p>
        <button type="button" className={`key sm${copied ? ' primary' : ''}`} onClick={copy}>
          {copied ? (
            <>
              <IconCheck size={12} /> 已複製
            </>
          ) : (
            '複製成清單'
          )}
        </button>
      </div>
      {GROUPS.map((g, gi) => (
        <section key={g.title} className="iq-group">
          <h4>
            <span className={`nt-no ${g.tone}`}>{g.items.length}</span>
            {g.title}
          </h4>
          <ol>
            {g.items.map((it, i) => (
              <li key={it.q}>
                <b className="iq-no">{starts[gi] + i + 1}</b>
                <div>
                  <b>{it.q}</b>
                  <p>{it.why}</p>
                </div>
                <span className="iq-risk">{it.risk}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

const STATUS: [string, string, string, 'retry' | 'fix' | 'ok' | 'auth'][] = [
  ['200／201', '成功', '檢查格式，只取需要的欄位', 'ok'],
  ['400', '請求格式錯', '不重試：修參數', 'fix'],
  ['401', '沒認證／token 過期', '重新取得 token，再試一次', 'auth'],
  ['403', '沒有權限', '不重試：請對方開權限', 'fix'],
  ['404', '找不到', '不重試：確認網址或資料', 'fix'],
  ['429', '呼叫太頻繁', '照 Retry-After 等，再試', 'retry'],
  ['500／502／503', '對方出錯', '退避重試（2、4、8 秒…），有上限', 'retry'],
  ['逾時', '等不到回應', '退避重試；連線、讀取逾時分開設', 'retry'],
]

const TAG: Record<(typeof STATUS)[number][3], { text: string; tone: string }> = {
  ok: { text: '成功', tone: 'green' },
  fix: { text: '先修', tone: 'pink' },
  auth: { text: '換 token', tone: 'lav' },
  retry: { text: '重試', tone: 'yellow' },
}

export function IntegrationNotes() {
  return (
    <NotesFrame
      crumb="04. 系統整合 / 速查表"
      title="系統整合速查"
      subtitle="串接之前要問客戶的 10 件事，加上 API、排程、資料匯入、SSO 的重點。"
      points={['動手之前，先問清楚 10 件事', '4xx 先修請求（401 先換新 token）；429、5xx 才退避重試', '逾時一定要設：連線、讀取分開', '排程要能重試、補跑，重跑也不重複', '匯入：清洗、驗證、去重，最後對帳', 'SSO：系統只驗證身分提供者發的證明']}
      links={[
        { label: '回課程', to: '/learn/int-rest' },
        { label: '去實驗室', to: '/lab/lab-integration', primary: true },
      ]}
    >
      <div className="idea green notes-rule">
        <span className="idea-icon">
          <IconSpark size={14} />
        </span>
        <div>
          <span className="idea-label">一句話</span>
          先問清楚再動手；假設每一個環節都會失敗；每一次執行都留下紀錄。
        </div>
      </div>

      <div className="notes-grid">
        <Card title="串接之前，問客戶的 10 個問題" wide>
          <Questions />
        </Card>

        <Card title="API 回了這個，該怎麼辦？" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>狀態</th>
                  <th>意思</th>
                  <th>怎麼處理</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {STATUS.map(([code, mean, how, kind]) => (
                  <tr key={code}>
                    <td>
                      <code>{code}</code>
                    </td>
                    <td>{mean}</td>
                    <td className="muted">{how}</td>
                    <td>
                      <span className={`pill sm ${TAG[kind].tone}`}>{TAG[kind].text}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card no="1" tone="yellow" title="認證與逾時">
          <p>
            API key 是一組固定字串；OAuth token 用帳密換來、會過期，要能自動重換。兩者都從<b>環境變數</b>讀，不寫死在程式裡。
          </p>
          <Snip
            title="逾時：連線和讀取分開"
            lang="js"
            code={`timeout: {\n  connect: 3_000,  // 連不上：3 秒就放棄\n  read: 30_000,    // 連上之後：最多等 30 秒\n}\n// Python：requests.get(url, timeout=(3, 30))`}
          />
        </Card>

        <Card no="2" tone="green" title="排程的五個要求">
          <ul className="iq-list">
            <li>
              <b>重試有上限：</b>例如每 30 分鐘一次、最多 3 次
            </li>
            <li>
              <b>失敗要通知：</b>附上來源、錯誤碼、重試次數
            </li>
            <li>
              <b>啟動時補跑：</b>查今天有沒有執行紀錄，沒有就補
            </li>
            <li>
              <b>冪等：</b>用唯一鍵 upsert，重跑不會多一份
            </li>
            <li>
              <b>執行紀錄：</b>時間、原因、各來源筆數、錯誤訊息
            </li>
          </ul>
          <Snip
            title="冪等寫入（upsert）"
            lang="sql"
            code={`INSERT INTO items (source, item_id, title)\nVALUES (?, ?, ?)\nON CONFLICT (source, item_id)\nDO UPDATE SET title = excluded.title`}
          />
        </Card>

        <Card no="3" tone="lav" title="匯入客戶資料的四步">
          <ol className="iq-steps">
            <li>
              <b>清洗</b>BOM、全半形、空白、日期格式；必要時把長格式轉成一筆一列
            </li>
            <li>
              <b>驗證</b>不合格的列不要默默丟掉：另存一份、寫上原因，交回客戶確認
            </li>
            <li>
              <b>去重</b>先正規化（網址、統編、電話），再用主鍵判斷重複
            </li>
            <li>
              <b>對帳</b>原始筆數 = 成功 + 不合格 + 重複，對得上才算完成
            </li>
          </ol>
        </Card>

        <Card no="4" tone="pink" title="對方沒有 API 的三條路">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>做法</th>
                  <th>怎麼運作</th>
                  <th>要注意</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>中介資料表</td>
                  <td>對方寫進交換用的表，我們定期讀、標記已處理</td>
                  <td className="muted">不碰對方的核心資料表</td>
                </tr>
                <tr>
                  <td>檔案交換</td>
                  <td>對方定時放 CSV 到 SFTP，我們取走、處理、歸檔</td>
                  <td className="muted">確認檔案寫完了才讀</td>
                </tr>
                <tr>
                  <td>Webhook</td>
                  <td>有事件時對方主動通知我們</td>
                  <td className="muted">先驗證簽章再處理</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="SSO：OIDC、SAML、LDAP 差在哪" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th />
                  <th>密碼輸入在哪</th>
                  <th>帶回什麼</th>
                  <th>常見在哪</th>
                  <th>單一登入</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <b>OIDC</b>
                  </td>
                  <td>身分提供者</td>
                  <td>ID token（JSON，有簽章）</td>
                  <td className="muted">新的 Web／App、雲端服務</td>
                  <td>✓</td>
                </tr>
                <tr>
                  <td>
                    <b>SAML</b>
                  </td>
                  <td>身分提供者</td>
                  <td>斷言（XML，有簽章）</td>
                  <td className="muted">企業內的舊系統、SaaS 企業方案</td>
                  <td>✓</td>
                </tr>
                <tr>
                  <td>
                    <b>LDAP</b>
                  </td>
                  <td>每個系統自己</td>
                  <td>只回答帳密對不對</td>
                  <td className="muted">地端 AD、內部系統直接接</td>
                  <td>✕</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            系統拿到證明後要驗四件事：<b>簽章</b>、<b>發行者（iss）</b>、<b>對象（aud）</b>、<b>期限（exp）</b>。好處是帳號集中：員工離職，在 AD 停用一次，所有接上 SSO 的系統都登不進去（已經登入中的，要等登入狀態過期或另外撤銷）。
          </p>
        </Card>
      </div>
    </NotesFrame>
  )
}
