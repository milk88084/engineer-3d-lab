import type { ReactNode } from 'react'
import { IconDoc, IconTerminal } from '../../components/icons'
import { nextStop } from '../../course/registry'
import { Recap } from '../../lesson/Recap'
import type { BeatScene, SimLessonData } from '../../lesson/SimLesson'
import { Checks, EditorWin, Logs } from '../../real/ops'
import type { CheckItem, LogLine, SheetCell, SheetRow } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import type { CodeRow } from '../../real/panels'
import type { CodeMark } from '../../components/CodeBlock'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { answerBeat } from '../interview/beat'
import { FileWin, SheetWin, Tally } from './data'

/* ═══════════════════════════════════════════════════════════════
   資料轉換與匯入
   客戶給的檔案不能直接倒進資料庫：先清洗與正規化、驗證（不合格另存）、
   去重（正規化後的鍵），最後匯入並對帳。
   左邊是客戶的檔案 / 整理後的資料；右邊是匯入程式裡面在做的事。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.42, 0.2, 0.38]

const CAST: SceneNode[] = [
  { id: 'raw', kind: 'sheet', name: 'products.csv', at: [0.24, 0.1], info: '客戶給的原始檔。用 Excel 打開看起來很正常，用程式讀卻處處是坑。' },
  { id: 'etl', kind: 'server', name: '匯入程式', at: [0.72, 0.44], info: '匯入程式：清洗 → 驗證 → 去重 → 寫入，每一步都有紀錄、可以重跑。' },
  { id: 'rejects', kind: 'doc', name: '不合格清單', at: [0.22, 0.8], info: 'rejects.csv：沒過驗證的列，連同原始位置和原因，交回給客戶確認。' },
  { id: 'db', kind: 'database', name: '商品資料表', at: [0.76, 0.86], info: '商品資料表：只放清洗、驗證、去重過的資料。' },
]

/* ───────── 原始檔（長格式） ───────── */

const RAW = [
  '<BOM>商品編號,欄位,值',
  'A001,品名,貓砂 10L',
  'A001,價格,"1,200"',
  'A001,網址,https://shop.example/p/1',
  'A001,上架日,115/03/01',
  'A002,品名,逗貓棒',
  'A002,售價,１９９',
  'A002,網址,https://shop.example/p/2',
  'A002,上架日,2026-03-05',
  'A003,品名,貓抓板',
  'A003,價格,590',
  'A003,網址,https://shop.example/p/3?utm_source=fb',
  '……（後面還有 A004、a003、A005）',
]

function rawRows(t: Timeline): CodeRow[] {
  const bom = t.at(1.2)
  const long = t.at(3.0)
  const names = t.at(5.0)
  const fmt = t.at(6.8)
  return RAW.map((text, i) => {
    const marks: CodeMark[] = []
    if (i === 0 && bom) marks.push({ text: '<BOM>', tone: 'danger' })
    if (names && (i === 6 || i === 2 || i === 10)) marks.push({ text: i === 6 ? '售價' : '價格', tone: i === 6 ? 'danger' : 'info' })
    if (fmt) {
      if (i === 2) marks.push({ text: '"1,200"', tone: 'warn' })
      if (i === 6) marks.push({ text: '１９９', tone: 'warn' })
      if (i === 4) marks.push({ text: '115/03/01', tone: 'warn' })
    }
    const inA001 = i >= 1 && i <= 4
    return {
      text,
      tone: i === RAW.length - 1 ? 'dimmed' : long && !names && inA001 ? 'active' : undefined,
      marks,
    }
  })
}

/* ───────── 整理後：一個商品一列 ───────── */

interface Item {
  sku: string
  name: string
  /** 價格：清洗前 / 清洗後 */
  price: [string, string]
  url: string
  /** 上架日：清洗前 / 清洗後 */
  date: [string, string]
  /** 驗證沒過的欄位與原因 */
  bad?: { col: 'price' | 'date'; why: string; lines: string }
  /** 正規化後的比對鍵 */
  key: string
  dupOf?: string
}

const ITEMS: Item[] = [
  { sku: 'A001', name: '貓砂 10L', price: ['"1,200"', '1200'], url: 'https://shop.example/p/1', date: ['115/03/01', '2026-03-01'], key: 'shop.example/p/1' },
  { sku: 'A002', name: '逗貓棒', price: ['１９９', '199'], url: 'https://shop.example/p/2', date: ['2026-03-05', '2026-03-05'], key: 'shop.example/p/2' },
  { sku: 'A003', name: '貓抓板', price: ['590', '590'], url: 'https://shop.example/p/3?utm_source=fb', date: ['2026-03-08', '2026-03-08'], key: 'shop.example/p/3' },
  { sku: 'A004', name: '飲水機', price: ['', ''], url: 'https://shop.example/p/4', date: ['2026-03-10', '2026-03-10'], key: 'shop.example/p/4', bad: { col: 'price', why: '價格空白', lines: '第 14–17 行' } },
  { sku: 'a003', name: '貓抓板', price: ['590', '590'], url: 'http://SHOP.example/p/3/', date: ['2026-03-08', '2026-03-08'], key: 'shop.example/p/3', dupOf: 'A003' },
  { sku: 'A005', name: '自動餵食器', price: ['2880', '2880'], url: 'https://shop.example/p/5', date: ['115/02/30', '2026-02-30'], key: 'shop.example/p/5', bad: { col: 'date', why: '上架日 2026-02-30 不存在', lines: '第 22–25 行' } },
]

const HEAD = ['商品編號', '品名', '價格', '網址', '上架日']
const WIDTHS = ['15%', '19%', '13%', '33%', '20%']

/** 清洗那一幕：每一步做完，對應的格子才變成乾淨的樣子 */
function cleanRows(t: Timeline): SheetRow[] {
  const named = t.at(5.0)
  const num = t.at(5.8)
  const roc = t.at(6.6)
  return ITEMS.filter((_, i) => t.at(2.2 + i * 0.4)).map((it, i) => {
    const isA002 = it.sku === 'A002'
    let price: SheetCell
    if (isA002 && !named) price = { v: '（找不到）', tone: 'danger' }
    else if (it.price[0] !== it.price[1]) price = num ? { v: it.price[1], tone: 'safe' } : { v: it.price[0], tone: 'warn' }
    else price = { v: it.price[1] }
    const date: SheetCell = it.date[0] !== it.date[1] ? (roc ? { v: it.date[1], tone: 'safe' } : { v: it.date[0], tone: 'warn' }) : { v: it.date[1] }
    return { cells: [it.sku, it.name, price, it.url, date], fresh: t.at(2.2 + i * 0.4) && !t.at(2.6 + i * 0.4) }
  })
}

/** 驗證那一幕：一列一列檢查 */
function checkedRows(t: Timeline, from: number): SheetRow[] {
  return ITEMS.map((it, i) => {
    const done = t.at(from + i * 0.45)
    const bad = done && it.bad
    const price: SheetCell = { v: it.price[1], tone: bad && it.bad?.col === 'price' ? 'danger' : undefined, sel: !!bad && it.bad?.col === 'price' }
    const date: SheetCell = { v: it.date[1], tone: bad && it.bad?.col === 'date' ? 'danger' : undefined, sel: !!bad && it.bad?.col === 'date' }
    return { cells: [it.sku, it.name, price, it.url, date], tone: !done ? undefined : it.bad ? 'danger' : 'safe' }
  })
}

const CLEAN_CODE = [
  '// 1. 去掉 BOM',
  "text = text.replace(/^\\uFEFF/, '')",
  '// 2. 長格式 → 一個商品一列',
  "const items = pivot(parseCsv(text), '商品編號', '欄位', '值')",
  'for (const it of items) {',
  '  it.價格 ??= it.售價   // 3. 欄位名稱對齊',
  '  it.價格 = toNumber(toHalfWidth(it.價格)) // 4. 轉數字',
  '  it.上架日 = rocToIso(it.上架日) // 5. 民國 → 西元',
  '}',
]

function cleanCode(t: Timeline): CodeRow[] {
  const active = t.at(6.6) && !t.at(7.6) ? 7 : t.at(5.8) ? (t.at(6.6) ? -1 : 6) : t.at(5.0) ? 5 : t.at(1.8) ? (t.at(4.8) ? -1 : 3) : t.at(0.6) ? 1 : -1
  return CLEAN_CODE.map((text, i) => ({ text, tone: i === active ? 'active' : undefined }))
}

/* ───────── 共用 ───────── */

const LINKS: CanvasLink[] = [
  { from: 'raw', to: 'etl' },
  { from: 'etl', to: 'db' },
]

function view(left: BeatScene['left'], right: ColumnItem[]): Pick<BeatScene, 'left' | 'right' | 'cols'> {
  return { cols: COLS, left, right: <Column items={right} /> }
}

function issue(t: Timeline, at: number, id: string, label: string, desc: string, state: CheckItem['state'] = 'bad'): CheckItem {
  return { id, label, desc, state: t.at(at) ? state : 'todo', note: t.at(at) ? undefined : '檢查中…' }
}

export const intEtl: SimLessonData = {
  id: 'int-etl',
  title: '資料轉換與匯入',
  cast: CAST,
  next: nextStop('int-etl'),
  beats: [
    /* ───────── 1. 原始檔 ───────── */
    {
      id: 'raw',
      label: '原始檔',
      title: '客戶給的檔案，打開來跟你想的不一樣',
      text: (
        <>
          <strong>客戶給的檔案，用程式讀起來跟 Excel 看到的不一樣。</strong>第一個欄位名稱前面多了看不見的 <strong>BOM</strong>；一個商品被拆成好幾列（<strong>長格式</strong>）；同一個欄位有時叫「價格」、有時叫「售價」；數字還混著千分位、全形字和民國年。
        </>
      ),
      duration: 9.2,
      scene: (t) => ({
        ...view(
          <Stack
            items={[
              {
                id: 'file',
                node: (
                  <FileWin
                    title="products.csv（用文字編輯器打開）"
                    chip="客戶給的檔案"
                    chipTone="pink"
                    file="products.csv"
                    rows={rawRows(t)}
                    port="file"
                    portAt={0.2}
                    foot={<>UTF-8 with BOM · 24 列資料 · 6 個商品 × 4 個欄位</>}
                  />
                ),
              },
            ]}
          />,
          [
            {
              id: 'want',
              grow: 0.62,
              node: (
                <Win title="資料庫要的樣子" icon={<IconDoc size={14} />} chip="目標" chipTone="green">
                  <DataTable
                    cols={HEAD}
                    widths={WIDTHS}
                    compact
                    rows={[
                      { cells: ['A001', '貓砂 10L', '1200', 'https://shop.example/p/1', '2026-03-01'] },
                      { cells: ['A002', '逗貓棒', '199', 'https://shop.example/p/2', '2026-03-05'] },
                    ]}
                  />
                  <p className="ed-foot">一個商品一列 · 價格是數字 · 日期用西元</p>
                </Win>
              ),
            },
            {
              id: 'issues',
              grow: 1.15,
              node: (
                <Win title="這份檔案的問題" icon={<IconDoc size={14} />} chip={t.at(6.8) ? '4 個' : '找問題中'} chipTone="yellow">
                  <Checks
                    compact
                    items={[
                      issue(t, 1.2, 'bom', 'BOM：看不見的字元', '標題變成「\\uFEFF商品編號」，程式找不到「商品編號」這一欄'),
                      issue(t, 3.0, 'long', '長格式：一個商品拆成 4 列', '品名、價格、網址、上架日各佔一列，要轉成一列'),
                      issue(t, 5.0, 'name', '欄位名稱不一致', 'A002 用「售價」，其他用「價格」——是同一個東西'),
                      issue(t, 6.8, 'fmt', '格式不一致', '千分位 "1,200"、全形 １９９、民國年 115/03/01', 'warn'),
                    ]}
                  />
                </Win>
              ),
            },
          ],
        ),
        nodes: { raw: { tone: t.at(1.2) ? 'warn' : 'idle', badge: t.at(6.8) ? { text: '4 種問題', tone: 'yellow' } : null }, etl: {} },
        links: [{ from: 'raw', to: 'file', kind: 'zoom' }, LINKS[0]],
        flows: [{ id: 'in', from: 'raw', to: 'file', token: 'file', label: '客戶寄來的檔案', start: 0.1, end: 0.8 }],
        cursor: null,
      }),
    },

    /* ───────── 2. 清洗與正規化 ───────── */
    {
      id: 'clean',
      label: '清洗',
      title: '先整理成同一個樣子，再談匯入',
      text: (
        <>
          <strong>先把資料整理成同一個樣子，再談匯入。</strong>去掉 BOM、把長格式<strong>轉成一個商品一列</strong>、欄位名稱對齊（售價 → 價格）、全形和千分位轉成數字、民國年轉西元。每一步都寫成程式：同一份檔案再來一次，結果一模一樣。
        </>
      ),
      duration: 8.4,
      scene: (t) => ({
        ...view(
          <Stack
            items={[
              {
                id: 'clean',
                node: <SheetWin title="整理後：一個商品一列" chip="轉換結果" head={HEAD} widths={WIDTHS} rows={cleanRows(t)} port="clean" portAt={0.2} tabs={['整理後', '原始檔']} />,
              },
            ]}
          />,
          [
            {
              id: 'code',
              node: (
                <EditorWin
                  title="匯入程式：clean.js"
                  chip="每一步都寫成程式"
                  chipTone="lav"
                  files={[{ name: 'clean.js' }, { name: 'validate.js' }, { name: 'import.js' }]}
                  active="clean.js"
                  rows={cleanCode(t)}
                  port="code"
                  portAt={0.3}
                  foot={t.at(7.6) ? <>✓ 6 個商品都整理成同一個格式了</> : <>可以重跑：同一份檔案，結果一模一樣</>}
                />
              ),
            },
          ],
        ),
        nodes: { raw: {}, etl: { busy: t.at(0.9) && !t.at(7.6), badge: t.at(7.6) ? { text: '整理好了', tone: 'green' } : null } },
        links: [...LINKS.slice(0, 1), { from: 'etl', to: 'code', kind: 'zoom' }, { from: 'etl', to: 'clean' }],
        flows: [
          { id: 'f', from: 'raw', to: 'etl', token: 'file', label: 'products.csv', start: 0.1, end: 0.9 },
          { id: 'o', from: 'etl', to: 'clean', token: 'layers', label: '一個商品一列', start: 1.7, end: 2.2 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 3. 驗證：不合格另存 ───────── */
    {
      id: 'validate',
      label: '驗證',
      title: '不合格的列：另存一份、寫上原因',
      text: (
        <>
          <strong>不合格的資料不要默默丟掉。</strong>每一列照規則檢查：商品編號必填、價格是大於 0 的數字、上架日是真的存在的日期。沒過的<strong>另存一份、標出原始位置和原因</strong>，交回給客戶確認——直接刪掉，客戶永遠不知道少了什麼。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const swept = t.at(0.6 + 5 * 0.45)
        const rej = ITEMS.filter((it, i) => it.bad && t.at(0.6 + i * 0.45 + 0.3))
        return {
          ...view(<Stack items={[{ id: 'clean', node: <SheetWin title="整理後：一個商品一列" chip={swept ? '4 列通過 · 2 列不合格' : '逐列檢查中'} chipTone={swept ? 'yellow' : 'green'} head={HEAD} widths={WIDTHS} rows={checkedRows(t, 0.6)} port="clean" portAt={0.2} tabs={['整理後', '原始檔']} />, }]} />, [
            {
              id: 'rules',
              grow: 0.95,
              node: (
                <Win title="驗證規則（validate.js）" icon={<IconDoc size={14} />} chip="每一列都檢查" chipTone="lav">
                  <Checks
                    compact
                    items={[
                      { id: 'sku', label: '商品編號：必填', state: swept ? 'ok' : t.at(0.4) ? 'now' : 'todo' },
                      { id: 'price', label: '價格：大於 0 的數字', state: t.at(0.6 + 3 * 0.45) ? 'bad' : t.at(0.4) ? 'now' : 'todo', note: t.at(0.6 + 3 * 0.45) ? '擋下 1 列' : undefined },
                      { id: 'url', label: '網址：http(s):// 開頭', state: swept ? 'ok' : t.at(0.4) ? 'now' : 'todo' },
                      { id: 'date', label: '上架日：真的存在的日期', state: swept ? 'bad' : t.at(0.4) ? 'now' : 'todo', note: swept ? '擋下 1 列' : undefined },
                    ]}
                  />
                </Win>
              ),
            },
            {
              id: 'rej',
              grow: 1,
              node: (
                <Win title="rejects.csv（不合格清單）" icon={<IconDoc size={14} />} chip="交回給客戶" chipTone="pink" port="rej" portAt={0.35}>
                  <DataTable
                    cols={['原始位置', '商品編號', '原因']}
                    widths={['28%', '20%', '52%']}
                    rows={rej.map((it) => ({ cells: [it.bad?.lines ?? '', it.sku, it.bad?.why ?? ''], tone: 'danger', fresh: true }))}
                  />
                  <p className="ed-foot">{rej.length ? '標出原始位置和原因：客戶改完，整份再匯一次' : '（還沒有不合格的列）'}</p>
                </Win>
              ),
            },
          ]),
          nodes: { raw: {}, etl: { busy: !swept }, rejects: { tone: rej.length ? 'warn' : 'idle', badge: swept ? { text: '2 列＋原因', tone: 'yellow' } : null } },
          links: [{ from: 'etl', to: 'clean' }, { from: 'etl', to: 'rejects' }, { from: 'rejects', to: 'rej', kind: 'zoom' }],
          flows: [
            { id: 'r1', from: 'etl', to: 'rejects', token: 'file', label: 'A004 價格空白', start: 0.6 + 3 * 0.45, end: 0.6 + 3 * 0.45 + 0.5 },
            { id: 'r2', from: 'etl', to: 'rejects', token: 'file', label: 'A005 日期不存在', start: 0.6 + 5 * 0.45, end: 0.6 + 5 * 0.45 + 0.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 4. 去重 ───────── */
    {
      id: 'dedupe',
      label: '去重',
      title: '看起來不一樣的兩列，可能是同一個商品',
      text: (
        <>
          <strong>看起來不一樣的兩列，可能是同一個商品。</strong>A003 和 a003：編號大小寫不同，網址一個多了追蹤參數、一個多了結尾斜線。先把比對用的鍵<strong>正規化</strong>，再比對。有可靠的主鍵就用主鍵；兩邊編號對不起來，就用正規化後的網址這類「本來就唯一」的欄位。
        </>
      ),
      duration: 7.8,
      scene: (t) => {
        const steps = [0.7, 1.5, 2.3, 3.1].filter((s) => t.at(s)).length
        const same = t.at(3.9)
        const marked = t.at(4.8)
        const pass = ITEMS.filter((it) => !it.bad)
        const A = 'https://shop.example/p/3?utm_source=fb'
        const B = 'http://SHOP.example/p/3/'
        const STEPS: [string, ReactNode, ReactNode][] = [
          ['去掉協定', <><s>https://</s>shop.example/p/3?utm_source=fb</>, <><s>http://</s>SHOP.example/p/3/</>],
          ['網域轉小寫', 'shop.example/p/3?utm_source=fb', <>shop.example/p/3/</>],
          ['拿掉追蹤參數', <>shop.example/p/3<s>?utm_source=fb</s></>, 'shop.example/p/3/'],
          ['去掉結尾 /', 'shop.example/p/3', <>shop.example/p/3<s>/</s></>],
        ]
        return {
          ...view(
            <Stack
              items={[
                {
                  id: 'keys',
                  node: (
                    <SheetWin
                      title="通過驗證的 4 列：加上比對用的鍵"
                      chip={marked ? '重複 1 列' : '比對中'}
                      chipTone={marked ? 'yellow' : 'green'}
                      head={['商品編號', '品名', '網址（原文）', '比對用的鍵']}
                      widths={['15%', '16%', '38%', '31%']}
                      rows={pass.map((it) => ({
                        cells: [it.sku, it.name, it.url, same ? { v: it.key, tone: it.key === 'shop.example/p/3' ? 'warn' : undefined } : ''],
                        tone: marked && it.dupOf ? 'warn' : undefined,
                        strike: marked && !!it.dupOf,
                      }))}
                      port="keys"
                      portAt={0.2}
                      foot={marked ? <>a003 和 A003 的鍵一樣 → 同一個商品，只留一筆</> : <>原文直接比：A003 ≠ a003、兩個網址也不一樣</>}
                    />
                  ),
                },
              ]}
            />,
            [
              {
                id: 'norm',
                node: (
                  <Win title="網址正規化：一步一步" icon={<IconDoc size={14} />} chip="比對前先整理" chipTone="lav" port="norm" portAt={0.3}>
                    <div className="nk">
                      <div className="nk-row">
                        <b>原文</b>
                        <div>
                          <code>
                            <i>A003</i>
                            <span>{A}</span>
                          </code>
                          <code>
                            <i>a003</i>
                            <span>{B}</span>
                          </code>
                        </div>
                      </div>
                      {STEPS.slice(0, steps).map(([label, a, b], i) => (
                        <div className={`nk-row${i === 3 && same ? ' same' : ''}`} key={label}>
                          <b>{label}</b>
                          <div>
                            <code>
                              <i>A003</i>
                              <span>{a}</span>
                            </code>
                            <code>
                              <i>a003</i>
                              <span>{b}</span>
                            </code>
                          </div>
                        </div>
                      ))}
                      {same && <span className="nk-eq">兩個鍵一樣：shop.example/p/3 → 同一個商品</span>}
                      <div className="nk-foot">
                        <b>鍵怎麼選？</b>有可靠的主鍵（例如商品編號）就用主鍵，也要先正規化（去空白、轉大寫）；兩個系統的編號對不起來，就用網址、統編、Email 這類本來就唯一的欄位，正規化後再比。
                      </div>
                    </div>
                  </Win>
                ),
              },
            ],
          ),
          nodes: { raw: {}, etl: { busy: !marked, badge: marked ? { text: '重複 1 列', tone: 'yellow' } : null }, rejects: { tone: 'warn' } },
          links: [{ from: 'etl', to: 'keys' }, { from: 'etl', to: 'norm', kind: 'zoom' }],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 匯入與對帳 ───────── */
    {
      id: 'import',
      label: '匯入與對帳',
      title: '匯入完一定要對帳',
      text: (
        <>
          <strong>匯入完一定要對帳：每一筆都要有去處。</strong>24 列 ÷ 4 個欄位 = 6 個商品；6 = 成功 3 + 不合格 2 + 重複 1。最後再查資料庫，確定真的多了 3 筆。資料量大（幾十萬列）就<strong>分批寫入</strong>，每批包成一個交易，失敗了從中斷的那一批重跑。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const LOG: [number, LogLine][] = [
          [0.3, { ts: '02:00:01', lv: 'INFO', text: '讀取 products.csv：24 列資料（長格式）' }],
          [0.9, { ts: '02:00:01', lv: 'INFO', text: '轉成 6 個商品（24 ÷ 4 = 6 ✓）' }],
          [1.5, { ts: '02:00:02', lv: 'WARN', text: '不合格 2 個 → rejects.csv（含原因）', tone: 'warn' }],
          [2.1, { ts: '02:00:02', lv: 'INFO', text: '重複 1 個（鍵 shop.example/p/3），略過' }],
          [2.9, { ts: '02:00:03', lv: 'INFO', text: '寫入 3 筆（同一個交易：要嘛全成功、要嘛全還原）' }],
          [4.3, { ts: '02:00:03', lv: 'OK', text: '對帳：6 = 3 + 2 + 1 ✓', tone: 'safe' }],
          [5.1, { ts: '02:00:03', lv: 'OK', text: '資料庫 COUNT(*)：多了 3 筆 ✓', tone: 'safe' }],
        ]
        const shown = [3.6, 3.9, 4.1, 4.3].filter((s) => t.at(s)).length
        return {
          ...view(
            <Stack
              items={[
                {
                  id: 'log',
                  node: (
                    <Win title="匯入紀錄（import.log）" icon={<IconTerminal size={14} />} chip="每一步都留紀錄" chipTone="lav" port="log" portSide="right" portAt={0.2}>
                      <Logs light lines={LOG.filter(([s]) => t.at(s)).map(([s, l]) => ({ ...l, fresh: !t.at(s + 0.6) }))} />
                    </Win>
                  ),
                },
              ]}
            />,
            [
              {
                id: 'tally',
                grow: 0.62,
                node: (
                  <Win title="對帳" icon={<IconDoc size={14} />} chip="每一筆都有去處" chipTone="green">
                    <Tally
                      unit="個"
                      total={{ n: 6 }}
                      ok={{ n: 3 }}
                      bad={{ n: 2 }}
                      dup={{ n: 1 }}
                      shown={shown}
                      verdict={t.at(4.3) ? { tone: 'safe', text: <>對得上：6 = 3 + 2 + 1。資料庫也確實多了 3 筆。</> } : null}
                    />
                  </Win>
                ),
              },
              {
                id: 'recap',
                grow: 1,
                node: (
                  <Recap
                    title="匯入四步驟"
                    footLabel="一句話"
                    foot={<>不直接倒進資料庫：清洗、驗證、去重，最後對帳。</>}
                    points={[
                      <>
                        <b>清洗與正規化</b>：BOM、長格式、欄位名稱、數字和日期格式
                      </>,
                      <>
                        <b>驗證</b>：不合格的另存一份，寫上原因
                      </>,
                      <>
                        <b>去重</b>：用正規化後的鍵比對
                      </>,
                      <>
                        <b>匯入並對帳</b>：原始 = 成功 + 不合格 + 重複
                      </>,
                    ]}
                  />
                ),
              },
            ],
          ),
          nodes: {
            raw: {},
            etl: { busy: t.at(0.3) && !t.at(3.6), tone: t.at(4.3) ? 'safe' : 'idle' },
            rejects: { tone: 'warn', badge: { text: '2 個', tone: 'yellow' } },
            db: { tone: t.at(3.6) ? 'safe' : 'idle', busy: t.at(2.9) && !t.at(3.6), badge: t.at(3.6) ? { text: '+3 筆', tone: 'green' } : null },
          },
          links: [...LINKS, { from: 'etl', to: 'rejects' }, { from: 'etl', to: 'log', kind: 'zoom' }],
          flows: [{ id: 'w', from: 'etl', to: 'db', token: 'layers', label: '寫入 3 筆', start: 2.9, end: 3.6 }],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('int-etl', {
      nodes: { etl: { tone: 'safe', at: [0.5, 0.3] }, db: { tone: 'safe', at: [0.5, 0.8] } },
      links: [LINKS[1]],
    }),
  ],
}
