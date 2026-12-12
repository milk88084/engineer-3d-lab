import { IconDoc, IconFolder, IconTerminal } from '../../components/icons'
import { nextStop } from '../../course/registry'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Checks, EditorWin, Kv, Logs } from '../../real/ops'
import type { CheckItem, LogLine } from '../../real/ops'
import { DataTable, Raw, Sec, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import './data.css'

/* ═══════════════════════════════════════════════════════════════
   ERP／MES 怎麼串
   有 API 就直接串；沒有 API，還有三條路：中介資料表、檔案交換、Webhook。
   依「要多即時、會不會影響對方系統、拿得到什麼權限」來選。
   上面是我們的系統，下面是客戶的 ERP，中間是這一幕用來交換資料的東西。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.18, 0.4]

/** 中間那一格：每一幕只出現其中一個 */
const MID: [number, number] = [0.72, 0.47]

const CAST: SceneNode[] = [
  { id: 'app', kind: 'server', name: '我們的系統', at: [0.3, 0.12], info: '我們做的系統：要拿到 ERP 裡的訂單、庫存等資料。' },
  { id: 'erp', kind: 'server', name: '客戶的 ERP', at: [0.32, 0.85], info: '客戶的 ERP：跑著公司每天的訂單、庫存、帳務。不能被我們拖慢，更不能被改壞。' },
  { id: 'stage', kind: 'database', name: '中介資料表', at: MID, info: '雙方約好的「交換用的表」：ERP 寫進來，我們讀走、標記處理過。' },
  { id: 'drop', kind: 'doc', name: 'SFTP 資料夾', at: MID, info: '雙方約好的檔案交換位置：ERP 定時放檔案，我們定時拿走。' },
  { id: 'clock', kind: 'timer', name: '每天 02:30', at: [0.2, 0.48], info: '我們的排程：每天固定時間去拿檔案。' },
  { id: 'sig', kind: 'shield', name: '簽章驗證', at: MID, info: '每一則 Webhook 都要驗證簽章：用共享密鑰算一次，對得上才收。' },
]

const BASE: CanvasLink = { from: 'app', to: 'erp' }

function view(left: BeatScene['left'], right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left, right: <Column items={right} /> }
}

function step(t: Timeline, at: number, id: string, label: string, desc?: string): CheckItem {
  return { id, label, desc, state: t.at(at) ? 'ok' : 'todo' }
}

/* ───────── 2. 中介資料表 ───────── */

const SYNC_SQL = [
  '-- 每 10 分鐘：只拿還沒處理的',
  'SELECT * FROM exchange_orders',
  "  WHERE status = 'NEW'",
  '  ORDER BY id LIMIT 500;',
  '-- 寫進我們的系統之後，標成已處理',
  "UPDATE exchange_orders SET status = 'DONE'",
  '  WHERE id IN (101, 102, 103);',
]

function syncRows(t: Timeline): CodeRow[] {
  const sel = t.at(2.4) && !t.at(4.2)
  const upd = t.at(4.2) && !t.at(5.6)
  return SYNC_SQL.map((text, i) => ({ text, tone: (sel && i >= 1 && i <= 3) || (upd && i >= 5) ? 'active' : undefined }))
}

/* ───────── 4. Webhook ───────── */

const HOOK_JS = [
  "app.post('/webhooks/erp', async (req, res) => {",
  "  const sig = 'sha256=' + hmacSha256(SECRET, req.rawBody)",
  "  if (!safeEqual(sig, req.get('X-Signature')))",
  '    return res.status(401).end() // 簽章不對：不收',
  "  if (await seen(req.get('X-Event-Id')))",
  '    return res.status(200).end() // 收過了：不重做',
  '  await queue.add(req.body)      // 先收下，排隊處理',
  '  res.status(200).end()',
  '})',
]

function hookRows(t: Timeline): CodeRow[] {
  // 真的通知：1.6 算簽章 → 2.2 比對 ✓ → 2.8 排隊 → 3.2 回 200
  // 偽造的：5.6 算簽章 → 6.2 比對 ✕ → 6.6 回 401
  const fake = t.at(5.4)
  const active = fake ? (t.at(6.6) ? 3 : t.at(6.2) ? 2 : t.at(5.6) ? 1 : -1) : t.at(3.2) ? (t.at(4.0) ? -1 : 7) : t.at(2.8) ? 6 : t.at(2.2) ? 2 : t.at(1.6) ? 1 : -1
  return HOOK_JS.map((text, i) => {
    const row: CodeRow = { text, tone: i === active ? 'active' : undefined }
    if (i === 2 && !fake && t.at(2.2)) return { ...row, val: '對得上 ✓', valTone: 'safe' }
    if (i === 2 && fake && t.at(6.2)) return { ...row, val: '對不上 ✕', valTone: 'danger' }
    return row
  })
}

const LEGIT_REQ = `POST /webhooks/erp HTTP/1.1
Host: api.our-app.example
X-Event-Id: evt_8812
X-Signature: sha256=9f2c…a71e

{"event":"order.created","order_no":"SO-24018","amount":5600}`

const FAKE_REQ = `POST /webhooks/erp HTTP/1.1
Host: api.our-app.example
X-Event-Id: evt_0001
X-Signature: sha256=0000…0000

{"event":"order.cancelled","order_no":"SO-24018"}`

export const intEnterprise: SimLessonData = {
  id: 'int-enterprise',
  title: 'ERP／MES 怎麼串',
  cast: CAST,
  next: nextStop('int-enterprise'),
  beats: [
    /* ───────── 1. 有 API：直接串 ───────── */
    {
      id: 'api',
      label: '有 API',
      title: '有 API：照文件直接呼叫，是最好的情況',
      text: (
        <>
          <strong>對方有 API，就照文件直接呼叫——這是最好的情況。</strong>資料即時、權限由對方控管，我們也碰不到它的資料庫。要先確認：怎麼認證、一次能拿多少、有沒有測試環境（細節在〈串一支別人的 API〉那一課）。
        </>
      ),
      duration: 7.2,
      scene: (t) => ({
        ...view(
          <Stack
            items={[
              {
                id: 'api',
                node: (
                  <Win title="呼叫 ERP 的 API" icon={<IconTerminal size={14} />} chip="我們的系統" chipTone="lav" port="api" portSide="right" portAt={0.2}>
                    <Sec no={1} label="我們送出的請求" show={t.at(0.3)} flashKey="req">
                      <Raw
                        text={'GET /api/v1/orders?updated_since=2026-12-10 HTTP/1.1\nHost: erp.customer.example\nAuthorization: Bearer eyJhbGciOi…'}
                        marks={[{ text: 'Authorization: Bearer eyJhbGciOi…', tone: 'info' }]}
                      />
                    </Sec>
                    <Sec no={2} label="ERP 的回應" show={t.at(2.2)} wait="等回應…" grow flashKey="res">
                      <Raw
                        text={'HTTP/1.1 200 OK\nContent-Type: application/json\n\n{"data":[{"order_no":"SO-24017","amount":12800,\n          "status":"已出貨"}],"next_cursor":"c2"}'}
                        marks={[{ text: '200 OK', tone: 'safe' }]}
                      />
                    </Sec>
                  </Win>
                ),
              },
            ]}
          />,
          [
            {
              id: 'ask',
              node: (
                <Win title="串之前先問清楚" icon={<IconDoc size={14} />} chip="向客戶 IT 確認" chipTone="yellow">
                  <Checks
                    items={[
                      step(t, 3.0, 'auth', '怎麼認證', 'API key、OAuth token？誰發給我們、多久過期？'),
                      step(t, 3.7, 'limit', '一次能拿多少、能多常拿', '分頁、限流；超過會回 429'),
                      step(t, 4.4, 'test', '有沒有測試環境', '先在測試環境串好，不直接打正式的 ERP'),
                      step(t, 5.1, 'field', '欄位的意思', '「已出貨」「金額」的定義，和我們的系統一不一樣'),
                    ]}
                  />
                </Win>
              ),
            },
          ],
        ),
        nodes: { app: { busy: t.at(0.3) && !t.at(2.2) }, erp: { tone: t.at(2.2) ? 'safe' : 'idle', badge: t.at(2.2) ? { text: '有 API', tone: 'green' } : null } },
        links: [BASE, { from: 'app', to: 'api', kind: 'zoom' }],
        flows: [
          { id: 'q', from: 'app', to: 'erp', token: 'request', label: 'GET /orders', start: 0.5, end: 1.4 },
          { id: 'r', from: 'erp', to: 'app', token: 'response', label: 'JSON', start: 1.5, end: 2.2 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 2. 沒 API：中介資料表 ───────── */
    {
      id: 'staging',
      label: '中介資料表',
      title: '沒有 API：約好一張「交換用的表」',
      text: (
        <>
          <strong>沒有 API，就約好一張「交換用的表」。</strong>ERP 把要給我們的資料寫進中介資料表；我們定時讀「還沒處理」的列，處理完標成已處理。我們的帳號<strong>只能碰這張表</strong>，碰不到 ERP 的核心資料表——對方的系統不會被我們拖慢或改壞。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const ROWS: [number, string[]][] = [
          [0.7, ['101', 'SO-24017', '12,800', '01:58']],
          [1.0, ['102', 'SO-24018', '5,600', '02:01']],
          [1.3, ['103', 'SO-24019', '940', '02:03']],
        ]
        const done = t.at(4.6)
        return {
          ...view(
            <Stack
              items={[
                {
                  id: 'stage',
                  node: (
                    <Win title="exchange_orders（中介資料表）" icon={<IconDoc size={14} />} chip="雙方約好的表" chipTone="green" port="stagewin" portSide="right" portAt={0.25}>
                      <DataTable
                        cols={['id', '訂單號', '金額', '寫入時間', 'status']}
                        widths={['12%', '26%', '18%', '20%', '24%']}
                        rows={ROWS.filter(([s]) => t.at(s)).map(([s, c]) => ({
                          cells: [...c, <span key="status" className={`cell-flag ${done ? 'safe' : t.at(2.6) ? 'warn' : ''}`}>{done ? 'DONE' : 'NEW'}</span>],
                          tone: done ? ('safe' as const) : undefined,
                          fresh: !t.at(s + 0.5) || (done && !t.at(5.1)),
                        }))}
                      />
                      <p className="ed-foot">{done ? 'status = DONE：已處理，下一輪不會再拿' : t.at(2.6) ? '我們正在讀 status = NEW 的列' : 'ERP 把新的訂單寫進來，status = NEW'}</p>
                    </Win>
                  ),
                },
              ]}
            />,
            [
              {
                id: 'sql',
                grow: 1.15,
                node: <EditorWin title="我們的排程：sync_orders.sql" chip="每 10 分鐘" chipTone="lav" files={[{ name: 'sync_orders.sql' }]} active="sync_orders.sql" rows={syncRows(t)} lang="sql" port="sql" portAt={0.3} />,
              },
              {
                id: 'perm',
                grow: 0.75,
                node: (
                  <Win title="我們的資料庫帳號能碰什麼" icon={<IconDoc size={14} />} chip="權限最小" chipTone="yellow">
                    <Kv
                      rows={[
                        { k: 'exchange_orders', v: '讀、改 status', tone: 'safe', note: '✓ 只有這張' },
                        { k: 'ERP 的訂單主檔', v: '沒有權限', tone: 'danger', note: '✕ 碰不到' },
                        { k: 'ERP 的庫存、帳務', v: '沒有權限', tone: 'danger', note: '✕ 碰不到' },
                      ]}
                    />
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            app: { busy: (t.at(2.4) && !t.at(3.4)) || (t.at(4.2) && !t.at(4.6)), badge: t.at(5.6) ? { text: '只碰中介表', tone: 'green' } : null },
            erp: { busy: t.at(0.4) && !t.at(1.5) },
            stage: { tone: done ? 'safe' : 'idle', badge: t.at(1.4) && !done ? { text: '3 筆 NEW', tone: 'yellow' } : null },
          },
          links: [
            { from: 'erp', to: 'stage' },
            { from: 'app', to: 'stage' },
            { from: 'stage', to: 'stagewin', kind: 'zoom' },
            { from: 'app', to: 'sql', kind: 'zoom' },
          ],
          flows: [
            { id: 'w', from: 'erp', to: 'stage', token: 'request', label: 'ERP 寫入 3 筆', start: 0.3, end: 1.3 },
            { id: 'r', from: 'stage', to: 'app', token: 'response', label: '讀 NEW 的列', start: 2.6, end: 3.4 },
            { id: 'd', from: 'app', to: 'stage', token: 'request', label: '標成 DONE', start: 4.0, end: 4.6 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 檔案交換 ───────── */
    {
      id: 'file',
      label: '檔案交換',
      title: '檔案交換：約好每天幾點放一個檔案',
      text: (
        <>
          <strong>也可以約好「每天幾點放一個檔案」。</strong>ERP 每天 02:00 把 CSV 匯出到 SFTP 資料夾；我們 02:30 排程去拿、匯入、歸檔。重點是<strong>確定檔案寫完了才讀</strong>：對方寫完再放一個 .done 檔當信號，沒有 .done 的檔案先不碰。
        </>
      ),
      duration: 8.8,
      scene: (t) => {
        const writing = t.at(0.5) && !t.at(2.6)
        const doneFlag = t.at(2.6)
        const moved = t.at(6.6)
        const size = !t.at(0.5) ? '' : writing ? (t.at(1.6) ? '1.3 MB…' : '0.4 MB…') : '2.4 MB'
        const dim = (v: string) => (moved ? <span key={v} className="cell-dim">{v}</span> : v)
        const files = [
          ...(t.at(0.5) ? [{ cells: [dim('orders_20261211.csv'), writing ? <span key="size" className="cell-flag warn">{size}</span> : dim(size), writing ? <span key="time" className="cell-flag warn">寫入中</span> : dim('02:03')] }] : []),
          ...(doneFlag ? [{ cells: [dim('orders_20261211.csv.done'), dim('0 B'), dim('02:03')], tone: moved ? undefined : ('safe' as const), fresh: !t.at(3.1) }] : []),
        ]
        const LOG: [number, LogLine][] = [
          [3.6, { ts: '02:30:00', lv: 'INFO', text: '排程啟動：檢查 /outbox' }],
          [4.0, { ts: '02:30:00', lv: 'INFO', text: '有 orders_20261211.csv.done → 檔案寫完了，開始讀' }],
          [4.8, { ts: '02:30:04', lv: 'INFO', text: '1,284 列：清洗、驗證、去重（照〈資料轉換與匯入〉）' }],
          [5.6, { ts: '02:30:09', lv: 'OK', text: '成功 1,280 · 不合格 4（另存給客戶）· 重複 0', tone: 'safe' }],
          [6.6, { ts: '02:30:09', lv: 'INFO', text: '移到 /archive/2026-12-11/，下次不會重複拿' }],
        ]
        return {
          ...view(
            <Stack
              items={[
                {
                  id: 'sftp',
                  node: (
                    <Win title="SFTP：/outbox" icon={<IconFolder size={14} />} chip="雙方約好的資料夾" chipTone="green" port="sftp" portSide="right" portAt={0.25}>
                      <DataTable cols={['檔名', '大小', '時間']} widths={['58%', '20%', '22%']} rows={files} />
                      <p className="ed-foot">
                        {moved ? '已經移到 /archive：/outbox 只留還沒處理的檔案' : doneFlag ? '.done 出現了 = 對方寫完了，可以讀' : writing ? '對方還在寫：這時候讀，只會讀到一半' : '每天 02:00，ERP 把當天的訂單匯出成 CSV'}
                      </p>
                    </Win>
                  ),
                },
              ]}
            />,
            [
              {
                id: 'log',
                node: (
                  <Win title="我們的排程（每天 02:30）" icon={<IconTerminal size={14} />} chip="import_orders" chipTone="lav" port="log" portAt={0.3}>
                    <Logs light lines={LOG.filter(([s]) => t.at(s)).map(([s, l]) => ({ ...l, fresh: !t.at(s + 0.6) }))} empty="（02:30 才會啟動）" />
                  </Win>
                ),
              },
            ],
          ),
          nodes: {
            app: { busy: t.at(4.8) && !t.at(5.6), tone: t.at(5.6) ? 'safe' : 'idle' },
            erp: { busy: writing },
            drop: { tone: writing ? 'warn' : doneFlag ? 'safe' : 'idle', badge: writing ? { text: '寫入中', tone: 'yellow' } : doneFlag && !moved ? { text: '.done ✓', tone: 'green' } : null },
            clock: { busy: t.at(3.4) && !t.at(4.2), tone: t.at(3.4) ? 'safe' : 'idle' },
          },
          links: [
            { from: 'erp', to: 'drop' },
            { from: 'app', to: 'drop' },
            { from: 'clock', to: 'app' },
            { from: 'drop', to: 'sftp', kind: 'zoom' },
            { from: 'app', to: 'log', kind: 'zoom' },
          ],
          flows: [
            { id: 'x', from: 'erp', to: 'drop', token: 'file', label: '匯出 CSV', start: 0.2, end: 0.9 },
            { id: 'g', from: 'drop', to: 'app', token: 'file', label: '取檔', start: 4.0, end: 4.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. Webhook ───────── */
    {
      id: 'webhook',
      label: 'Webhook',
      title: 'Webhook：有事就主動通知，但每一則都要驗證',
      text: (
        <>
          <strong>Webhook 是對方「有事就主動通知我們」。</strong>訂單一成立，ERP 馬上 POST 到我們的網址——最即時。但這個網址是公開的，誰都能送，所以每一則都要<strong>驗證簽章</strong>：用雙方共享的密鑰算一次，對得上才收。同一個事件可能送兩次，用事件 id 去重。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const fake = t.at(4.4)
        return {
          ...view(
            <Column
              items={[
                {
                  id: 'legit',
                  node: (
                    <Win title="ERP 送來的通知" icon={<IconTerminal size={14} />} chip={t.at(3.2) ? '200 收下' : '收到'} chipTone="green" port="hook" portSide="right" portAt={0.3}>
                      <Sec label="收到的請求" grow>
                        <Raw text={LEGIT_REQ} marks={[{ text: 'X-Signature: sha256=9f2c…a71e', tone: t.at(2.2) ? 'safe' : 'info' }]} />
                      </Sec>
                    </Win>
                  ),
                },
                ...(fake
                  ? [
                      {
                        id: 'fake',
                        node: (
                          <Win title="不明來源送來的「通知」" icon={<IconTerminal size={14} />} chip={t.at(6.6) ? '401 擋下' : '收到'} chipTone="pink" port="fakehook" portSide="right" portAt={0.3}>
                            <Sec label="收到的請求（簽章是亂填的）" grow>
                              <Raw text={FAKE_REQ} marks={[{ text: 'X-Signature: sha256=0000…0000', tone: 'danger' }]} />
                            </Sec>
                          </Win>
                        ),
                      },
                    ]
                  : []),
              ]}
            />,
            [
              {
                id: 'code',
                node: <EditorWin title="我們的程式：webhook.js" chip="每一則都驗證" chipTone="lav" files={[{ name: 'webhook.js' }]} active="webhook.js" rows={hookRows(t)} port="code" portAt={0.3} foot={<>SECRET 只有雙方知道，放在環境變數裡，不寫進程式碼</>} />,
              },
            ],
          ),
          nodes: {
            app: { busy: (t.at(2.8) && !t.at(3.4)) || false, badge: t.at(3.2) ? { text: '收下訂單', tone: 'green' } : null },
            erp: {},
            sig: {
              tone: t.at(6.2) ? 'danger' : t.at(2.2) ? 'safe' : 'idle',
              busy: (t.at(1.4) && !t.at(2.2)) || (t.at(5.4) && !t.at(6.2)),
              badge: t.at(6.6) ? { text: '偽造的：401', tone: 'pink' } : t.at(2.2) ? { text: '簽章對得上', tone: 'green' } : null,
            },
          },
          links: [{ from: 'erp', to: 'sig' }, { from: 'sig', to: 'app' }, { from: 'app', to: 'code', kind: 'zoom' }],
          flows: [
            { id: 'e', from: 'erp', to: 'sig', token: 'request', label: 'order.created', start: 0.3, end: 1.4 },
            { id: 'ok', from: 'sig', to: 'app', token: 'safe', label: '驗證過', start: 2.4, end: 3.0 },
            { id: 'f', from: 'fakehook', to: 'sig', token: 'malicious', label: '偽造的通知', start: 4.6, end: 5.4 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 怎麼選 ───────── */
    {
      id: 'choose',
      label: '怎麼選',
      title: '沒有最好的方式，只有最適合的',
      text: (
        <>
          <strong>沒有最好的方式，只有最適合的。</strong>看三件事：<strong>要多即時</strong>、<strong>會不會影響對方的系統</strong>、<strong>拿得到什麼權限</strong>。有 API 先用 API；沒有，就跟客戶的 IT 一起看這三件事，再選中介資料表、檔案或 Webhook。
        </>
      ),
      duration: 6.6,
      scene: (t) => ({
        ...view(
          <Stack
            items={[
              {
                id: 'ask',
                node: (
                  <Win title="動手前，先跟客戶的 IT 確認" icon={<IconDoc size={14} />} chip="先問再做" chipTone="yellow" port="ask" portSide="right" portAt={0.25}>
                    <Checks
                      numbered
                      items={[
                        step(t, 0.6, 'api', '有沒有 API？有文件、測試環境嗎？'),
                        step(t, 1.3, 'fresh', '資料要多即時？量多大、多久更新一次？'),
                        step(t, 2.0, 'perm', '我們能拿到什麼權限？', '只讀？只開一張表？一個資料夾？'),
                        step(t, 2.7, 'net', '網路怎麼通？', '地端還是雲端、要不要 VPN、防火牆開哪個 port'),
                        step(t, 3.4, 'owner', '出錯時找誰？', '中介表、檔案格式由誰維護、改了怎麼通知'),
                      ]}
                    />
                  </Win>
                ),
              },
            ]}
          />,
          [
            {
              id: 'recap',
              node: (
                <Recap title="四種方式怎麼選" footLabel="一句話" foot={<>有 API 先用 API；沒有，就依即時性、對方系統的負擔、拿得到的權限，選中介資料表、檔案或 Webhook。</>}>
                  <table>
                    <thead>
                      <tr>
                        <th />
                        <th>多即時</th>
                        <th>對方要做什麼</th>
                        <th>我們要的權限</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <b>API</b>
                        </td>
                        <td>
                          <span className="cmp-pick good">隨時</span>
                        </td>
                        <td>已經有，不用做</td>
                        <td>API 帳號／token</td>
                      </tr>
                      <tr>
                        <td>
                          <b>中介資料表</b>
                        </td>
                        <td>
                          <span className="cmp-pick mid">幾分鐘</span>
                        </td>
                        <td>把資料寫進交換表</td>
                        <td>只能碰那張表</td>
                      </tr>
                      <tr>
                        <td>
                          <b>檔案交換</b>
                        </td>
                        <td>
                          <span className="cmp-pick bad">每天／每小時</span>
                        </td>
                        <td>定時匯出 CSV</td>
                        <td>SFTP 的一個資料夾</td>
                      </tr>
                      <tr>
                        <td>
                          <b>Webhook</b>
                        </td>
                        <td>
                          <span className="cmp-pick good">事件一發生</span>
                        </td>
                        <td>系統要支援、設定網址</td>
                        <td>公開網址＋共享密鑰</td>
                      </tr>
                    </tbody>
                  </table>
                </Recap>
              ),
            },
          ],
        ),
        nodes: { app: { tone: t.at(3.4) ? 'safe' : 'idle' }, erp: {} },
        links: [BASE, { from: 'app', to: 'ask' }],
        cursor: null,
      }),
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('int-enterprise', {
      nodes: { app: { tone: 'safe', at: [0.5, 0.26] }, erp: { at: [0.5, 0.8] } },
      links: [BASE],
    }),
  ],
}
