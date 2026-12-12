import type { ReactNode } from 'react'
import { nextStop } from '../../course/registry'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { EditorWin } from '../../real/ops'
import type { ChatMsg } from '../../real/ops'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, CursorSpec, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { AgentWin, ContextWin, ToolsWin } from './kit'
import type { CtxBlock, ToolGroup } from './kit'

/* ═══════════════════════════════════════════════════════════════
   Prompt、Skill、Tool 差在哪
   左邊是和 AI Agent 的對話；右邊是 Agent 這一刻「看得到」的東西（context）、
   寫成檔案的 Skill、接上的工具。中間：Agent、Skill 書架、工具箱。
   一句話：Prompt 是口頭交代、Skill 是 SOP 手冊、Tool 是工具。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.2, 0.4]

const CAST: SceneNode[] = [
  { id: 'agent', kind: 'bot', name: 'AI Agent', at: [0.5, 0.26], info: 'AI Agent：讀得懂你的話，會自己決定下一步。它只知道「這一刻 context 裡有的東西」。' },
  { id: 'skills', kind: 'dns', name: 'Skill 書架', at: [0.25, 0.8], info: 'Skill：寫成檔案的流程說明書（SKILL.md）。平常只露出書名和一句簡介，用得到時才整本翻開。' },
  { id: 'tools', kind: 'cache', name: '工具箱', at: [0.74, 0.8], info: 'Tool：讓 Agent 真的能動手——執行指令、讀寫檔案、呼叫 API。MCP 是把外部服務接成工具的標準接頭。' },
]

/* ───────── context 裡會出現的東西 ───────── */
const SYS: CtxBlock = { id: 'sys', label: '系統設定', note: '每次都在', kind: 'sys', size: 0.3 }
const RULES: CtxBlock = { id: 'rule', label: '專案規則（CLAUDE.md）', note: '每次都在', kind: 'rule', size: 0.26 }
const INDEX: CtxBlock = { id: 'index', label: 'Skill 清單：只有名稱＋一句描述', note: '很小', kind: 'index', size: 0.08 }

const P_LONG = '發 1.4.0 版：先跑 npm test，全過了再更新 CHANGELOG、改版本號、打 tag、push。'
const P_SHORT = '發 1.5.0'

const SKILL_SRC = [
  '---',
  'name: dev-release',
  'description: 發布新版本時使用（跑測試、更新 CHANGELOG、打 tag）',
  '---',
  '# 發版流程',
  '1. npm test，全部通過才繼續',
  '2. 依 git log 更新 CHANGELOG.md',
  '3. 改 package.json 的版本號',
  '4. commit 之後 git tag v<版本>，連同 tag push 到 main',
  '5. 回報：版本號與變更摘要',
]

function skillRows(loaded: boolean, focusHead: boolean): CodeRow[] {
  return SKILL_SRC.map((text, i) => {
    const head = i === 1 || i === 2
    return {
      text,
      tone: head && focusHead ? 'active' : !loaded && !head ? 'dimmed' : undefined,
      marks: i === 1 ? [{ text: 'dev-release', tone: 'info' }] : undefined,
    }
  })
}

const toolGroups = (hot: string | null): ToolGroup[] => [
  {
    name: '內建',
    kind: 'builtin',
    tools: [
      { name: 'Bash', desc: '執行終端機指令', hot: hot === 'Bash' },
      { name: 'Read / Write', desc: '讀寫專案裡的檔案', hot: hot === 'Write' },
    ],
  },
  {
    name: 'GitHub（MCP server）',
    kind: 'mcp',
    tools: [
      { name: 'create_release', desc: '建立 GitHub Release', hot: hot === 'release' },
    ],
  },
  {
    name: 'Slack（MCP server）',
    kind: 'mcp',
    tools: [{ name: 'post_message', desc: '發訊息到頻道' }],
  },
]

/* ───────── 共用的版面 ───────── */

interface View {
  msgs: ChatMsg[]
  input?: string
  focus?: boolean
  right: ColumnItem[]
}

function view(v: View): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return {
    cols: COLS,
    left: <Stack items={[{ id: 'chat', node: <AgentWin msgs={v.msgs} input={v.input} focus={v.focus} chip="你的開發助理" portAt={0.3} /> }]} />,
    right: <Column items={v.right} />,
  }
}

/** 依時間把訊息一則一則放出來 */
function reveal(t: Timeline, list: [number, ChatMsg][]): ChatMsg[] {
  return list.filter(([s]) => t.at(s)).map(([, m]) => m)
}

/** 游標：打字 → 按送出 */
function typing(t: Timeline, start: number, press: number): CursorSpec | null {
  if (t.at(press + 0.4)) return { to: 'page:chat-send', hide: true }
  if (t.at(press - 0.5)) return { to: 'page:chat-send', press: t.at(press) }
  if (t.at(start - 0.3)) return { to: 'page:chat', dx: 0.25 }
  return null
}

const LINKS: CanvasLink[] = [
  { from: 'chat', to: 'agent' },
  { from: 'agent', to: 'ctx', kind: 'zoom' },
]

function ctxWin(blocks: CtxBlock[], foot?: ReactNode, grow = 1): ColumnItem {
  return { id: 'ctx', grow, node: <ContextWin blocks={blocks} foot={foot} /> }
}

export const aiPromptSkill: SimLessonData = {
  id: 'ai-prompt-skill',
  title: 'Prompt、Skill、Tool 差在哪',
  cast: CAST,
  next: nextStop('ai-prompt-skill'),
  beats: [
    /* ───────── 1. Prompt：當下交代 ───────── */
    {
      id: 'prompt',
      label: 'Prompt',
      title: 'Prompt：當下的口頭交代，對話結束就沒了',
      text: (
        <>
          <strong>Prompt 就是你當下打給它的話。</strong>交代得越清楚，它做得越好。但它只活在<strong>這一次對話</strong>裡：右邊是 Agent 這一刻看得到的東西（context）——開一個新對話，你上次交代的全部不見了，得再講一次。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const press = 3.6
        const sent = t.at(press + 0.1)
        const newChat = t.at(6.6)
        return {
          ...view({
            input: sent ? '' : t.typed(P_LONG, 0.4, 22),
            focus: t.at(0.2) && !sent,
            msgs: reveal(t, [
              [press + 0.1, { who: 'user', text: P_LONG }],
              [5.0, { who: 'ai', text: '好，照你說的順序：npm test → CHANGELOG → 版本號 → tag → push。' }],
              [6.6, { who: 'sys', text: '隔天 · 開了一個新的對話' }],
              [7.2, { who: 'user', text: P_SHORT }],
              [8.2, { who: 'ai', text: '要發版的話，請問步驟是什麼？要先跑測試嗎？', tone: 'warn' }],
            ]),
            right: [
              ctxWin(
                [
                  SYS,
                  RULES,
                  ...(t.at(4.3) ? [{ id: 'p1', label: `你說的話：「${P_LONG.slice(0, 18)}……」`, kind: 'prompt' as const, size: 0.62, fresh: !newChat, gone: newChat }] : []),
                  ...(t.at(7.6) ? [{ id: 'p2', label: `你說的話：「${P_SHORT}」`, kind: 'prompt' as const, size: 0.06, fresh: true }] : []),
                ],
                newChat ? <b className="ctx-alert">新的對話：上一次交代的步驟，它看不到了</b> : <>這一次對話裡，Agent 只能根據這些東西做事。</>,
              ),
            ],
          }),
          nodes: { agent: { busy: (t.at(4.3) && !t.at(5.0)) || (t.at(7.6) && !t.at(8.2)), tone: t.at(8.2) ? 'warn' : 'idle', badge: t.at(8.2) ? { text: '步驟是什麼？', tone: 'yellow' } : null } },
          links: LINKS,
          flows: [
            { id: 'p1', from: 'chat', to: 'agent', token: 'request', label: '你的交代（prompt）', start: press + 0.2, end: 4.3 },
            { id: 'r1', from: 'agent', to: 'chat', token: 'response', label: '照做', start: 4.6, end: 5.0 },
            { id: 'p2', from: 'chat', to: 'agent', token: 'request', label: P_SHORT, start: 7.25, end: 7.6 },
          ],
          cursor: typing(t, 0.4, press),
        }
      },
    },

    /* ───────── 2. Skill：寫成檔案的 SOP ───────── */
    {
      id: 'skill',
      label: 'Skill',
      title: 'Skill：寫成檔案的流程說明書，需要時才翻開',
      text: (
        <>
          <strong>Skill 是寫成檔案的 SOP。</strong>平常 Agent 只看到每個 Skill 的<strong>名稱和一句描述</strong>（很省空間）；你說「發 1.5.0」，它判斷跟 dev-release 有關，才把<strong>整份說明</strong>讀進來照做。檔案放在專案裡，可以進 git、改版本、整個團隊用同一份。
        </>
      ),
      duration: 7.4,
      scene: (t) => {
        const press = 1.5
        const sent = t.at(press + 0.1)
        const loaded = t.at(4.3)
        return {
          ...view({
            input: sent ? '' : t.typed(P_SHORT, 0.4, 10),
            focus: t.at(0.2) && !sent,
            msgs: reveal(t, [
              [0, { who: 'sys', text: '新的對話' }],
              [press + 0.1, { who: 'user', text: P_SHORT }],
              [2.6, { who: 'think', text: '「發版」——符合 dev-release 的描述' }],
              [3.7, { who: 'skill', name: 'dev-release', text: '載入完整的發版步驟' }],
              [5.2, { who: 'ai', text: '照 dev-release：① npm test ② 更新 CHANGELOG ③ 改版本號 ④ 打 tag、push。' }],
            ]),
            right: [
              {
                id: 'skill',
                grow: 1.12,
                node: (
                  <EditorWin
                    title=".claude/skills/dev-release/SKILL.md"
                    chip="寫成檔案的 SOP"
                    chipTone="lav"
                    files={[{ name: 'SKILL.md' }]}
                    active="SKILL.md"
                    rows={skillRows(loaded, !loaded)}
                    lang="text"
                    port="skilldoc"
                    portAt={0.3}
                    foot={<>在 git 裡 · 團隊共用同一份 · 改流程就改這個檔</>}
                  />
                ),
              },
              ctxWin(
                [
                  SYS,
                  RULES,
                  { ...INDEX, label: 'Skill 清單：dev-release、db-backup…（名稱＋描述）', fresh: t.at(2.6) && !t.at(3.7) },
                  ...(t.at(2.1) ? [{ id: 'p2', label: `你說的話：「${P_SHORT}」`, kind: 'prompt' as const, size: 0.06 }] : []),
                  ...(loaded ? [{ id: 'sk', label: 'dev-release 全文', note: '這時才載入', kind: 'skill' as const, size: 0.42, fresh: true }] : []),
                ],
                undefined,
                0.95,
              ),
            ],
          }),
          nodes: { agent: { busy: t.at(2.1) && !t.at(5.2) }, skills: { busy: t.at(3.6) && !t.at(4.4), badge: loaded ? { text: '翻開 dev-release', tone: 'lav' } : null }, tools: {} },
          links: [...LINKS, { from: 'agent', to: 'skills' }, { from: 'skills', to: 'skilldoc', kind: 'zoom' }],
          flows: [
            { id: 'p', from: 'chat', to: 'agent', token: 'request', label: P_SHORT, start: press + 0.15, end: 2.1 },
            { id: 'sk', from: 'skills', to: 'agent', token: 'file', label: 'SKILL.md 全文', start: 3.65, end: 4.3 },
            { id: 'r', from: 'agent', to: 'chat', token: 'response', label: '照 SOP 做', start: 4.8, end: 5.2 },
          ],
          cursor: typing(t, 0.4, press),
        }
      },
    },

    /* ───────── 3. Tool / MCP：真的能動手 ───────── */
    {
      id: 'tool',
      label: 'Tool／MCP',
      title: 'Tool：讓 Agent 真的能動手做事',
      text: (
        <>
          <strong>沒有工具的 Agent 只能動口</strong>：「請你去跑 npm test，再把結果貼給我。」接上 Tool 之後，它能<strong>自己執行指令、讀寫檔案、呼叫 GitHub 的 API</strong>，再讀結果決定下一步。<strong>MCP</strong> 是一個公開的標準接頭：各種服務照同一個規格接上，就變成 Agent 的工具。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const hot = t.at(5.0) && !t.at(6.2) ? 'release' : t.at(3.2) && !t.at(4.4) ? 'Bash' : null
        return {
          ...view({
            input: '',
            msgs: reveal(t, [
              [0.3, { who: 'sys', text: '如果沒有接上工具' }],
              [0.8, { who: 'ai', text: '我沒辦法執行指令。請你在終端機跑 npm test，再把結果貼給我。', tone: 'warn' }],
              [2.4, { who: 'sys', text: '接上工具之後' }],
              [3.2, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(4.4) ? '42 passed, 0 failed' : undefined }],
              [5.0, { who: 'tool', name: 'github.create_release', text: 'tag: v1.5.0', result: t.at(6.2) ? '已建立 Release v1.5.0' : undefined }],
              [6.8, { who: 'ai', text: '測試全部通過，v1.5.0 已經發布。', tone: 'safe' }],
            ]),
            right: [
              { id: 'tools', grow: 1.1, node: <ToolsWin groups={toolGroups(hot)} /> },
              ctxWin(
                [
                  SYS,
                  RULES,
                  INDEX,
                  ...(t.at(4.6) ? [{ id: 't1', label: '工具結果：npm test → 42 passed', kind: 'tool' as const, size: 0.14, fresh: !t.at(6.4) }] : []),
                  ...(t.at(6.4) ? [{ id: 't2', label: '工具結果：Release v1.5.0 已建立', kind: 'tool' as const, size: 0.08, fresh: true }] : []),
                ],
                <>工具的結果也會放進 context，Agent 讀了才知道下一步。</>,
                0.9,
              ),
            ],
          }),
          nodes: {
            agent: { busy: (t.at(3.0) && !t.at(4.6)) || (t.at(4.8) && !t.at(6.4)), tone: t.at(0.8) && !t.at(2.4) ? 'warn' : 'idle', badge: t.at(0.8) && !t.at(2.4) ? { text: '只能動口', tone: 'yellow' } : t.at(6.8) ? { text: '自己做完了', tone: 'green' } : null },
            skills: {},
            tools: { busy: hot !== null },
          },
          links: [...LINKS, { from: 'agent', to: 'tools' }, { from: 'tools', to: 'toolwin', kind: 'zoom' }],
          flows: [
            { id: 'a', from: 'agent', to: 'tools', token: 'request', label: 'npm test', start: 3.3, end: 3.9 },
            { id: 'b', from: 'tools', to: 'agent', token: 'response', label: '42 passed', start: 4.1, end: 4.6 },
            { id: 'c', from: 'agent', to: 'tools', token: 'request', label: '建立 release', start: 5.1, end: 5.7 },
            { id: 'd', from: 'tools', to: 'agent', token: 'response', label: '已建立', start: 5.9, end: 6.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 三者組合 ───────── */
    {
      id: 'combo',
      label: '三個一起用',
      title: '三個一起用：Skill 告訴它怎麼做，Tool 讓它做得到',
      text: (
        <>
          <strong>你用 Prompt 說要什麼</strong>，Agent 依描述找到對的 <strong>Skill</strong>，知道該照哪些步驟；再用 <strong>Tool</strong> 一步一步實際做完、讀結果確認。流程要改，改 Skill 檔；要接新的系統，加一個 Tool。
        </>
      ),
      duration: 6.4,
      scene: (t) => {
        const done = t.at(4.6)
        return {
          ...view({
            input: '',
            msgs: reveal(t, [
              [0.3, { who: 'user', text: P_SHORT }],
              [1.2, { who: 'skill', name: 'dev-release', text: '載入發版步驟' }],
              [2.0, { who: 'tool', name: 'Bash', text: 'npm test', result: t.at(2.6) ? '42 passed' : undefined }],
              [3.0, { who: 'tool', name: 'Write', text: 'CHANGELOG.md、package.json' }],
              [3.6, { who: 'tool', name: 'Bash', text: 'git commit -am "release v1.5.0" && git tag v1.5.0 && git push origin main --tags' }],
              [4.6, { who: 'ai', text: '完成 v1.5.0：測試通過、CHANGELOG 已更新、tag 已推上去。', tone: 'safe' }],
            ]),
            right: [
              {
                id: 'recap',
                node: (
                  <Recap title="三個差在哪" footLabel="一句話" foot={<>Prompt 是口頭交代、Skill 是 SOP 手冊、Tool 是工具。Skill 管「怎麼做」，Tool 管「做得到」。</>}>
                    <table>
                      <thead>
                        <tr>
                          <th />
                          <th>像什麼</th>
                          <th>存在多久</th>
                          <th>適合放什麼</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>
                            <b>Prompt</b>
                          </td>
                          <td>口頭交代</td>
                          <td>這一次對話</td>
                          <td>這次特有的要求</td>
                        </tr>
                        <tr className="me">
                          <td>
                            <b>Skill</b>
                          </td>
                          <td>SOP 手冊</td>
                          <td>寫成檔案；用得到才載入</td>
                          <td>重複的流程、團隊規範</td>
                        </tr>
                        <tr>
                          <td>
                            <b>Tool／MCP</b>
                          </td>
                          <td>工具箱</td>
                          <td>接上就一直能用</td>
                          <td>執行動作、查資料</td>
                        </tr>
                      </tbody>
                    </table>
                  </Recap>
                ),
              },
            ],
          }),
          nodes: {
            agent: { busy: t.at(0.6) && !done, tone: done ? 'safe' : 'idle' },
            skills: { busy: t.at(0.9) && !t.at(1.5) },
            tools: { busy: t.at(1.9) && !t.at(4.2) },
          },
          links: [
            { from: 'chat', to: 'agent' },
            { from: 'agent', to: 'skills' },
            { from: 'agent', to: 'tools' },
          ],
          flows: [
            { id: 'p', from: 'chat', to: 'agent', token: 'request', label: P_SHORT, start: 0.35, end: 0.9 },
            { id: 's', from: 'skills', to: 'agent', token: 'file', label: '怎麼做', start: 0.95, end: 1.5 },
            { id: 't1', from: 'agent', to: 'tools', token: 'request', label: '做', start: 1.8, end: 2.3 },
            { id: 't2', from: 'tools', to: 'agent', token: 'response', label: '結果', start: 2.4, end: 2.8 },
            { id: 't3', from: 'agent', to: 'tools', token: 'request', label: '做', start: 3.0, end: 3.5 },
            { id: 't4', from: 'tools', to: 'agent', token: 'response', label: '結果', start: 3.7, end: 4.1 },
            { id: 'r', from: 'agent', to: 'chat', token: 'response', label: '完成', start: 4.3, end: 4.7 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 面試這樣答 ───────── */
    answerBeat('ai-prompt-skill', {
      nodes: { agent: { tone: 'safe' }, skills: {}, tools: {} },
      links: [
        { from: 'agent', to: 'skills' },
        { from: 'agent', to: 'tools' },
      ],
    }),
  ],
}
