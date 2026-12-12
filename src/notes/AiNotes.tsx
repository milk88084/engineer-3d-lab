import { IconSpark } from '../components/icons'
import { Card, NotesFrame, Snip } from './Notes'

/* ═════════════ AI 應用速查 ═════════════ */

const PST: [string, string, string, string, string][] = [
  ['Prompt', '口頭交代', '這一次對話', '這次特有的要求', '「發 1.5.0，這次先不要推 tag」'],
  ['專案規則', '常駐的規定', '每次對話都載入', '短、每次都要遵守的規則', 'CLAUDE.md、system prompt'],
  ['Skill', 'SOP 手冊', '寫成檔案；用得到才載入', '重複的流程、團隊規範', '.claude/skills/dev-release/SKILL.md'],
  ['Tool／MCP', '工具箱', '接上就一直能用', '執行動作、查資料', 'Bash、讀寫檔案、GitHub（MCP）'],
]

const ERRORS: [string, string, string, string][] = [
  ['編造', '資料裡沒有的數字、出處，語氣一樣肯定', '對照原始資料：找不到出處', '只准引用給定資料、要附出處；找不到的刪掉或交給人'],
  ['讀錯', 'OCR／讀圖把字看錯，數字看起來很合理', '欄位互相驗算（數量 × 單價 ＝ 小計）；和原圖對照', '關鍵欄位一定驗算；對不上的進待確認清單'],
  ['格式錯', 'JSON 少欄位、改了名字、型別不對', 'schema 驗證', '附上錯誤原因重試，有次數上限；還不行交給人'],
  ['截斷', '回答停在半句；JSON 不完整', '停止原因是 max_tokens（OpenAI 是 length），不是正常結束', '調高上限、分段處理、要求精簡的輸出'],
  ['不穩定', '同一題問三次，答案不一樣', '重要的判斷多跑幾次，比對答案', '取多數；有分歧就標成低信心、交給人'],
]

const GUARDS: [string, string, string][] = [
  ['規則優先', '算錯', '加總、日期、格式轉換、比對交給程式；AI 只做要理解的部分'],
  ['只能引用給定資料', '編造', '資料外的不推測，沒有就說「資料中沒有」，答案附出處'],
  ['schema 驗證＋重試', '格式錯、截斷', '程式只收驗證過的資料；重試有上限'],
  ['多次取多數', '不穩定', '一致 → 採用；分歧 → 取多數但標低信心'],
  ['對照原始資料', '編造、讀錯', '每個數字回原文找：找得到而且一樣才算過'],
  ['關鍵步驟留人工確認', '所有漏網之魚', '付款、對外送出、刪除，加上被標成沒把握的'],
  ['測試＋code review', 'AI 寫的程式', '邊界值寫成測試；review 看邏輯，不看寫得像不像'],
]

export function AiNotes() {
  return (
    <NotesFrame
      crumb="05. AI 應用與出錯處理 / 速查表"
      title="AI 應用速查"
      subtitle="Prompt、Skill、Tool 差在哪；AI 會怎麼出錯、怎麼把錯擋下來——整理成一頁。"
      points={[
        'Prompt 一次性；Skill 是用得到才載入的 SOP；Tool 讓它能動手',
        'AI 的錯有五種：編造、讀錯、格式錯、截斷、不穩定',
        '有標準答案的交給程式，不交給 AI',
        '輸出先驗證、數字對原文、分歧交給人',
        '測試、比對原始資料、關鍵步驟留人工確認',
      ]}
      links={[
        { label: '回課程', to: '/learn/ai-prompt-skill' },
        { label: '去實驗室：抓出 AI 的錯', to: '/lab/lab-ai-check', primary: true },
      ]}
    >
      <div className="idea green notes-rule">
        <span className="idea-icon">
          <IconSpark size={14} />
        </span>
        <div>
          <span className="idea-label">一句話</span>
          不靠相信 AI，靠流程把錯擋下來：<b>測試、比對原始資料、關鍵步驟留人工確認。</b>
        </div>
      </div>

      <div className="notes-grid">
        <Card title="Prompt、Skill、Tool 差在哪" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th />
                  <th>像什麼</th>
                  <th>存在多久</th>
                  <th>適合放什麼</th>
                  <th>例子</th>
                </tr>
              </thead>
              <tbody>
                {PST.map(([name, like, life, fit, ex]) => (
                  <tr key={name}>
                    <td>
                      <b>{name}</b>
                    </td>
                    <td>{like}</td>
                    <td>{life}</td>
                    <td>{fit}</td>
                    <td className="muted">{ex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">Skill 管「怎麼做」，Tool 管「做得到」。流程要改就改 Skill 檔；要接新的系統就加一個 Tool。</p>
        </Card>

        <Card title="五種錯誤：怎麼發現、怎麼處理" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>錯誤</th>
                  <th>長什麼樣子</th>
                  <th>怎麼發現</th>
                  <th>怎麼處理</th>
                </tr>
              </thead>
              <tbody>
                {ERRORS.map(([name, look, find, fix]) => (
                  <tr key={name}>
                    <td>
                      <span className="pill sm pink">{name}</span>
                    </td>
                    <td>{look}</td>
                    <td>{find}</td>
                    <td>{fix}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">格式錯、截斷、不穩定可以直接用程式抓；讀錯和編造要靠驗算、對照原文，必要時交給人。</p>
        </Card>

        <Card title="七道關卡：一招擋一種錯" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>#</th>
                  <th>做法</th>
                  <th>擋什麼</th>
                  <th>重點</th>
                </tr>
              </thead>
              <tbody>
                {GUARDS.map(([name, stops, how], i) => (
                  <tr key={name}>
                    <td className="muted">{i + 1}</td>
                    <td>
                      <b>{name}</b>
                    </td>
                    <td>{stops}</td>
                    <td>{how}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card no="2" tone="lav" title="只能引用給定資料">
          <p>寫在每次都會附上的指示裡。答案附出處，人才對照得了。</p>
          <Snip
            title="system prompt"
            lang="text"
            code={`只能根據 <資料> 裡的內容回答。\n資料裡沒有的，回答「資料中沒有」，不要推測。\n每個答案標出它在資料裡的出處。`}
            marks={[{ text: '資料中沒有', tone: 'safe' }]}
          />
        </Card>

        <Card no="3" tone="green" title="schema 驗證＋重試">
          <p>程式只收驗證過的資料；不合格附上原因重試，有上限，還不行交給人。</p>
          <Snip
            title="validate.js"
            lang="js"
            code={`for (let i = 1; i <= 3; i++) {\n  const r = Order.safeParse(JSON.parse(await askAI(prompt)))\n  if (r.success) return save(r.data)\n  prompt += \`\\n上次的錯誤：\${r.error.message}\`\n}\nreturn sendToReview(prompt)`}
            marks={[
              { text: 'safeParse', tone: 'safe' },
              { text: 'sendToReview', tone: 'warn' },
            ]}
          />
        </Card>

        <Card no="6" tone="yellow" title="哪些一定要人看">
          <ul style={{ margin: 0, paddingLeft: 18, listStyle: 'disc', fontSize: 12.5, lineHeight: 1.75 }}>
            <li>會花錢的：付款、退款、下單</li>
            <li>對外送出的：寄給客戶、報給主管機關</li>
            <li>改不回來的：刪除、覆寫正式資料</li>
            <li>AI 沒把握的：答案分歧、和原文對不上、驗證失敗</li>
          </ul>
          <p className="muted">人不用每筆都看，只看被挑出來的那幾筆。</p>
        </Card>

        <Card no="7" tone="blue" title="AI 寫的程式">
          <p>跟人寫的一樣：過測試、過 code review 才合併。邊界值（0 筆、剛好整除、有零頭）一定要寫成測試。</p>
          <Snip title="pageCount.test.js" lang="js" code={`expect(pageCount(25, 10)).toBe(3) // 最後不滿一頁也算一頁`} marks={[{ text: '25, 10', tone: 'warn' }]} />
        </Card>

        <Card title="Agent、RAG、資安：各一句" wide>
          <div className="tbl-wrap">
            <table className="tbl">
              <tbody>
                <tr>
                  <td>
                    <b>Agent 迴圈</b>
                  </td>
                  <td>想下一步 → 呼叫工具 → 看結果 → 繼續或結束。要有停止條件（步數、花費、沒進展就停），工具用白名單、危險動作要人確認。</td>
                </tr>
                <tr>
                  <td>
                    <b>RAG</b>
                  </td>
                  <td>先找相關段落、再請模型根據段落回答，並附引用來源。答錯時多半是檢索出了問題：找錯段落、段落切壞。</td>
                </tr>
                <tr>
                  <td>
                    <b>資安</b>
                  </td>
                  <td>先問客戶資料會不會送出去（服務條款、去識別化、私有部署）；防 prompt injection：權限最小、工具白名單、輸出先檢查再執行；prompt 和回應不原文寫進 log。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </NotesFrame>
  )
}
