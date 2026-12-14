import type { ReactNode } from 'react'
import { IconHome, IconLayers, IconLock, IconServer, IconSteps, IconUser } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import type { UrlPart } from '../../real/Browser'
import { Checks } from '../../real/ops'
import type { CheckItem, LogLine } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import type { DbRow } from '../../real/panels'
import { Column } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { ConsolePage, LogWin, OpsBrowser, Settings } from '../deploy/kit'
import type { SettingRow } from '../deploy/kit'
import { reveal } from '../deploy/lines'
import { answerBeat } from '../interview/beat'
import './infra2.css'

/* ═══════════════════════════════════════════════════════════════
   地端、雲端、混合
   地端＝自己買房子：資料不出公司，維護靠客戶 IT。
   雲端＝租房子：用多少付多少，但門禁（IAM）要自己設好。
   混合＝東西放家裡、工作在外面做，中間用 VPN／專線連起來。
   三大雲名字不同、賣的東西一樣；選哪種，先問客戶的規定和人力。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.24, 0.36]

const CAST: SceneNode[] = [
  { id: 'room', kind: 'server', name: '客戶機房', at: [0.28, 0.2], info: '客戶公司自己的機房：機器是客戶買的、放在客戶公司裡。就像自己買的房子。' },
  { id: 'data', kind: 'database', name: '客戶資料', at: [0.28, 0.8], info: '客戶的訂單、員工、生產資料。很多公司規定這些資料不能離開公司。' },
  { id: 'it', kind: 'person', name: '客戶 IT', at: [0.76, 0.5], info: '客戶公司的 IT 人員。機器裝在地端，壞了、要更新、要備份，都要靠他們。' },
  { id: 'cloud', kind: 'cloud', name: '雲端', at: [0.7, 0.24], info: '雲端業者（AWS、Azure、GCP）的機房：機器是租來的，用多少付多少。就像租房子。' },
  { id: 'iam', kind: 'key', name: '權限（IAM）', at: [0.72, 0.8], info: 'IAM：誰拿哪把鑰匙、能開哪扇門。雲端的房子是別人的，門禁要自己設好。' },
  { id: 'vpn', kind: 'shield', name: 'VPN 通道', at: [0.5, 0.55], info: 'VPN：在網路上挖一條只有自己人能走的加密通道。外面的人看不到裡面傳什麼。' },
  { id: 'aws', kind: 'cloud', name: 'AWS', at: [0.3, 0.2], info: 'Amazon 的雲端服務。' },
  { id: 'azure', kind: 'cloud', name: 'Azure', at: [0.72, 0.5], info: 'Microsoft 的雲端服務。很多企業已經在用它的帳號系統（Entra ID）。' },
  { id: 'gcp', kind: 'cloud', name: 'GCP', at: [0.3, 0.8], info: 'Google 的雲端服務（Google Cloud Platform）。' },
  { id: 'me', kind: 'person', name: '你（導入工程師）', at: [0.5, 0.18], info: '要幫客戶決定產品裝在哪裡的你：先問清楚，再建議。' },
]

const col = (items: ColumnItem[]) => <Column items={items} />

/** 依時間把設定列一列一列亮出來（還沒輪到的先不標顏色） */
function lit(t: Timeline, rows: SettingRow[], start: number, gap = 0.5): SettingRow[] {
  return rows.filter((_, i) => t.at(start + i * gap)).map((r, i) => ({ ...r, fresh: t.at(start + i * gap) && !t.at(start + i * gap + 0.6) }))
}

function pad(node: ReactNode) {
  return <div className="inf2-pad">{node}</div>
}

/* ───────── 1. 地端 ───────── */
const ONPREM: SettingRow[] = [
  { k: '機器在哪', v: '客戶公司的機房' },
  { k: '機器是誰的', v: '客戶自己買的' },
  { k: '資料在哪', v: '公司裡面，不出去', tone: 'safe', note: '最大的好處' },
  { k: '壞了誰修', v: '客戶的 IT 人員', tone: 'warn', note: '要有人顧' },
  { k: '要加機器', v: '採購、等貨、上架', tone: 'warn', note: '常要好幾週' },
]

/* ───────── 2. 雲端 ───────── */
const CONSOLE_URL: UrlPart[] = [
  ['console.cloud.example', 'host'],
  ['/resources', 'path'],
]
const RENT: SettingRow[] = [
  { k: '虛擬機（VM）', v: 'app-server（4 核）', note: '租來的一台電腦' },
  { k: '託管資料庫', v: 'report-db', note: '備份、更新業者顧' },
  { k: '物件儲存', v: 'report-files', note: '放檔案的倉庫' },
  { k: '本月費用', v: '約 US$ 180（示意）', tone: 'warn', note: '用多少付多少' },
]
const KEYS: DbRow[] = [
  { cells: ['工程師小王', '只能重開 app-server'] },
  { cells: ['報表程式', '只能讀 report-files'] },
  { cells: ['管理員（2 人）', '全部'] },
]

/* ───────── 3. 混合 ───────── */
const HYBRID: SettingRow[] = [
  { k: '客戶資料', v: '留在客戶機房', tone: 'safe', note: '不出公司' },
  { k: '我們的服務', v: '跑在雲端', note: '好擴充、好更新' },
  { k: '中間怎麼接', v: 'VPN 或專線', note: '專用通道' },
  { k: '通道裡的資料', v: '加密', tone: 'safe', note: '外人看不懂' },
  { k: '雲端連得到哪', v: '機房的一台資料庫、一個 port', tone: 'safe', note: '門只開一扇' },
]
const VPN_LOG: [number, LogLine][] = [
  [0.6, { ts: '10:02:11', lv: 'INFO', text: '通道建立：雲端 ↔ 客戶機房（加密）' }],
  [2.6, { ts: '10:02:14', lv: 'INFO', text: '報表服務 → 機房資料庫 10.0.2.15：查本月訂單' }],
  [4.8, { ts: '10:02:14', lv: 'OK', text: '回傳 1,284 筆（走加密通道）', tone: 'safe' }],
  [6.2, { ts: '10:02:20', lv: 'WARN', text: '外部有人想直接連 10.0.2.15 → 拒絕（不在通道裡）', tone: 'warn' }],
]

/* ───────── 4. 三大雲對照 ───────── */
const CLOUD_TABLE: DbRow[] = [
  { cells: ['租一台電腦（VM）', 'EC2', 'Virtual Machines', 'Compute Engine'] },
  { cells: ['代管的資料庫', 'RDS', 'Azure SQL Database 等', 'Cloud SQL'] },
  { cells: ['放檔案的倉庫', 'S3', 'Blob Storage', 'Cloud Storage'] },
  { cells: ['誰拿哪把鑰匙（權限）', 'IAM', 'Entra ID＋RBAC', 'Cloud IAM'] },
  { cells: ['連回客戶機房的通道', 'Site-to-Site VPN', 'VPN Gateway', 'Cloud VPN'] },
]

/* ───────── 5. 要問客戶的問題 ───────── */
const QUESTIONS: { id: string; label: string; desc: string; note: string }[] = [
  { id: 'q1', label: '資料能不能離開公司？', desc: '法規、合約、公司規定', note: '不能 → 地端／混合' },
  { id: 'q2', label: '有沒有人顧機器？', desc: '客戶有沒有 IT 人員', note: '沒有 → 雲端省事' },
  { id: 'q3', label: '用量會不會忽大忽小？', desc: '月底結帳、活動尖峰', note: '會 → 雲端好擴充' },
  { id: 'q4', label: '預算想怎麼付？', desc: '一次買機器，還是每月付租金', note: '看客戶習慣' },
  { id: 'q5', label: '現有系統放在哪？', desc: 'ERP、公司帳號系統（AD）在機房嗎', note: '在 → 常選混合' },
]
const PICK: DbRow[] = [
  { cells: ['資料不能出公司，有 IT 人員', <b key="a">地端</b>] },
  { cells: ['資料可以出去，沒人顧機器', <b key="b">雲端</b>] },
  { cells: ['資料要留下，服務想放雲端', <b key="c">混合</b>] },
]

const HYBRID_LINKS: CanvasLink[] = [
  { from: 'cloud', to: 'vpn' },
  { from: 'vpn', to: 'room' },
  { from: 'room', to: 'data' },
]

export const infraCloud: SimLessonData = {
  id: 'infra-cloud',
  title: '地端、雲端、混合',
  cast: CAST,
  next: nextStop('infra-cloud'),
  beats: [
    /* ───────── 1. 地端 ───────── */
    {
      id: 'onprem',
      label: '地端',
      title: '地端：產品裝在客戶自己的機房',
      text: (
        <>
          <strong>地端就像自己買房子：東西放在自己家，鑰匙在自己手上。</strong>產品裝在客戶公司機房的伺服器上，客戶資料從頭到尾不離開公司。代價是房子要自己顧：機器壞了、要更新、要備份，都靠<strong>客戶的 IT 人員</strong>；想多加一台機器，得先採購、等貨、上架。
        </>
      ),
      duration: 7.6,
      scene: (t) => {
        const st = (s: number, end: CheckItem['state']): CheckItem['state'] => (t.at(s) ? end : 'todo')
        return {
          cols: COLS,
          left: col([
            {
              id: 'onprem',
              node: (
                <Win title="部署方式：地端" icon={<IconHome size={14} />} chip="客戶機房" chipTone="green" port="onprem" portSide="right" portAt={0.3}>
                  {pad(<Settings title="產品裝在哪、誰來顧" rows={lit(t, ONPREM, 0.5)} />)}
                </Win>
              ),
            },
          ]),
          right: col([
            {
              id: 'house',
              node: (
                <Win title="地端：像自己買房子" icon={<IconHome size={14} />} chip="好處與代價" chipTone="yellow">
                  {pad(
                    <Checks
                      items={[
                        { id: 'a', label: '東西放在自己家', desc: '資料不出公司，最符合嚴格的規定', state: st(3.4, 'ok') },
                        { id: 'b', label: '想怎麼裝就怎麼裝', desc: '網路、帳號都照公司自己的規矩', state: st(4.0, 'ok') },
                        { id: 'c', label: '修繕要自己來', desc: '更新、備份、換硬碟，都靠客戶 IT', state: st(4.8, 'warn') },
                        { id: 'd', label: '要擴建得先蓋', desc: '用量變大，要先買新機器', state: st(5.4, 'warn') },
                      ]}
                    />,
                  )}
                </Win>
              ),
            },
          ]),
          nodes: {
            room: { busy: t.at(0.4) && !t.at(2.0), tone: 'idle' },
            data: { tone: t.at(1.6) ? 'safe' : 'idle', badge: t.at(1.6) ? { text: '資料不出公司', tone: 'green' } : null },
            it: { busy: t.at(4.8) && !t.at(6.0), badge: t.at(4.8) ? { text: '維護靠客戶 IT', tone: 'yellow' } : null },
          },
          links: [
            { from: 'room', to: 'data' },
            { from: 'it', to: 'room' },
            { from: 'room', to: 'onprem', kind: 'zoom' },
          ],
          flows: [{ id: 'fix', from: 'it', to: 'room', token: 'task', label: '更新、備份、修機器', start: 4.9, end: 5.8 }],
          cursor: null,
        }
      },
    },

    /* ───────── 2. 雲端 ───────── */
    {
      id: 'cloud',
      label: '雲端',
      title: '雲端：跟雲端業者租機器（VM）、資料庫和儲存空間',
      text: (
        <>
          <strong>雲端就像租房子：不用自己蓋，用多少付多少，水電有房東顧。</strong>跟雲端業者租需要的東西：<strong>VM</strong> 是租來的一台電腦；<strong>託管資料庫</strong>連備份、更新都由業者代管；<strong>物件儲存</strong>是放檔案的大倉庫。房子是別人的，門禁要自己設好——這就是 <strong>IAM</strong>：誰拿哪把鑰匙、能開哪扇門。
        </>
      ),
      duration: 8.4,
      scene: (t) => {
        const keys = KEYS.filter((_, i) => t.at(4.4 + i * 0.5)).map((r, i) => ({ ...r, tone: 'safe' as const, fresh: !t.at(4.4 + i * 0.5 + 0.6) }))
        return {
          cols: COLS,
          left: col([
            {
              id: 'console',
              node: (
                <OpsBrowser tab="雲端主控台" site="cloud" url={CONSOLE_URL} port="console" portY={0.36}>
                  <ConsolePage crumb="我的資源" side={['總覽', '虛擬機', '資料庫', '儲存', '權限（IAM）', '帳單']} on="總覽" title="租了哪些東西" sub="每一項都是按用量付費，不用了就退租">
                    <Settings title="資源" rows={lit(t, RENT, 0.6, 0.6)} />
                  </ConsolePage>
                </OpsBrowser>
              ),
            },
          ]),
          right: col([
            {
              id: 'iam',
              node: (
                <Win title="IAM：誰拿哪把鑰匙" icon={<IconLock size={14} />} chip="門禁" chipTone="lav" port="iamwin" portAt={0.3}>
                  {pad(
                    <>
                      <DataTable cols={['誰', '能開哪扇門']} widths={['42%', '58%']} rows={keys} />
                      {t.at(6.4) && <p className="inf2-foot">每個人、每支程式只拿需要的那把。鑰匙給太多，外洩一把，整棟都打得開。</p>}
                    </>,
                  )}
                </Win>
              ),
            },
          ]),
          nodes: {
            cloud: { busy: t.at(0.6) && !t.at(3.2), badge: t.at(3.4) ? { text: '用多少付多少', tone: 'blue' } : null },
            iam: { tone: t.at(6.0) ? 'safe' : 'idle', busy: t.at(4.4) && !t.at(5.8), badge: t.at(6.0) ? { text: '每人只拿需要的鑰匙', tone: 'green' } : null },
          },
          links: [
            { from: 'cloud', to: 'iam' },
            { from: 'cloud', to: 'console', kind: 'zoom' },
            { from: 'iam', to: 'iamwin', kind: 'zoom' },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 3. 混合 ───────── */
    {
      id: 'hybrid',
      label: '混合',
      title: '混合：資料留在家，工作在外面做',
      text: (
        <>
          <strong>混合就是：重要的東西留在家裡，工作交給外面做，中間用專用通道連起來。</strong>客戶資料留在機房；我們的服務跑在雲端，需要資料時經過 <strong>VPN</strong>——在網路上挖一條只有自己人能走的加密通道——回機房查。要更穩可以拉<strong>專線</strong>：電信公司拉一條只給你用的線，通常更穩，也更貴（AWS 叫 Direct Connect、Azure 叫 ExpressRoute、GCP 叫 Cloud Interconnect）。
        </>
      ),
      duration: 8.2,
      scene: (t) => ({
        cols: COLS,
        left: col([
          {
            id: 'hy',
            node: (
              <Win title="混合：東西放哪裡" icon={<IconLayers size={14} />} chip="資料留下、服務上雲" chipTone="green" port="hy" portSide="right" portAt={0.3}>
                {pad(<Settings title="怎麼分工" rows={lit(t, HYBRID, 0.4, 0.5)} />)}
              </Win>
            ),
          },
        ]),
        right: col([{ id: 'log', node: <LogWin title="VPN 通道 · 連線紀錄" chip="雲端 ↔ 機房" chipTone="green" port="vpnlog" portAt={0.3} lines={reveal(t, VPN_LOG)} /> }]),
        nodes: {
          room: { at: [0.22, 0.32] },
          data: { at: [0.22, 0.82], tone: 'safe', badge: t.at(1.0) ? { text: '留在機房', tone: 'green' } : null },
          vpn: { at: [0.52, 0.56], busy: (t.at(2.6) && !t.at(3.8)) || (t.at(4.2) && !t.at(5.4)), tone: t.at(6.4) ? 'safe' : 'idle', badge: t.at(6.4) ? { text: '外人進不來', tone: 'green' } : null },
          cloud: { at: [0.8, 0.26], badge: t.at(1.6) ? { text: '我們的服務', tone: 'blue' } : null },
        },
        links: [...HYBRID_LINKS, { from: 'room', to: 'hy', kind: 'zoom' }, { from: 'vpn', to: 'vpnlog', kind: 'zoom' }],
        flows: [
          { id: 'q1', from: 'cloud', to: 'vpn', token: 'request', label: '查本月訂單', start: 2.6, end: 3.2 },
          { id: 'q2', from: 'vpn', to: 'room', token: 'safe', label: '加密通道', start: 3.2, end: 3.8 },
          { id: 'r1', from: 'room', to: 'vpn', token: 'safe', label: '資料（加密）', start: 4.2, end: 4.8 },
          { id: 'r2', from: 'vpn', to: 'cloud', token: 'response', start: 4.8, end: 5.4 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 4. 三大雲對照 ───────── */
    {
      id: 'names',
      label: '三大雲對照',
      title: '三大雲（AWS／Azure／GCP）：名字不同，賣的大致是同一類東西',
      text: (
        <>
          <strong>三家雲端業者賣的東西幾乎一樣，只是名字不同。</strong>先記「要做的事」，再對名字：租一台電腦、代管的資料庫、放檔案的倉庫、誰拿哪把鑰匙、連回客戶機房的通道。客戶說「我們用 Azure」，你就知道該去找哪一項。
        </>
      ),
      duration: 8,
      scene: (t) => {
        const rows = CLOUD_TABLE.filter((_, i) => t.at(0.6 + i * 0.8)).map((r, i) => ({ ...r, fresh: !t.at(0.6 + i * 0.8 + 0.7) }))
        const st = (s: number): CheckItem['state'] => (t.at(s) ? 'ok' : 'todo')
        const pulse = (i: number) => t.at(0.6 + i * 0.25) && !t.at(4.6)
        return {
          cols: [0.46, 0.2, 0.34],
          left: col([
            {
              id: 'tbl',
              node: (
                <Win title="同一件事，三家叫什麼" icon={<IconServer size={14} />} chip="名稱對照" chipTone="lav" port="names" portSide="right" portAt={0.3}>
                  {pad(<DataTable cols={['要做的事', 'AWS', 'Azure', 'GCP']} widths={['30%', '22%', '26%', '22%']} rows={rows} />)}
                </Win>
              ),
            },
          ]),
          right: col([
            {
              id: 'how',
              node: (
                <Win title="怎麼記" icon={<IconSteps size={14} />} chip="面試時" chipTone="yellow">
                  {pad(
                    <Checks
                      items={[
                        { id: 'a', label: '先講要做的事，再講名字', desc: '「租一台電腦」比「EC2」好懂', state: st(5.0) },
                        { id: 'b', label: '名字對不上，就用類別說', desc: '「它就是代管資料庫那一類」', state: st(5.6) },
                        { id: 'c', label: '沒用過就照實說', desc: '概念相通，差的只是名字和介面', state: st(6.2) },
                      ]}
                    />,
                  )}
                </Win>
              ),
            },
          ]),
          nodes: {
            aws: { busy: pulse(0), badge: t.at(4.6) ? { text: '同樣五類', tone: 'blue' } : null },
            azure: { busy: pulse(1), badge: t.at(4.8) ? { text: '同樣五類', tone: 'blue' } : null },
            gcp: { busy: pulse(2), badge: t.at(5.0) ? { text: '同樣五類', tone: 'blue' } : null },
          },
          links: [{ from: 'azure', to: 'names', kind: 'zoom' }],
          cursor: null,
        }
      },
    },

    /* ───────── 5. 要問客戶的問題 ───────── */
    {
      id: 'ask',
      label: '先問客戶',
      title: '選哪一種？先問客戶這五個問題',
      text: (
        <>
          <strong>選哪一種，不是看技術，是看客戶的規定和人力。</strong>最先要問的是第一題：資料能不能離開公司？不能，通常就只剩地端或混合。再問有沒有人顧機器、用量會不會忽大忽小、預算想一次買斷還是每月付，以及現有的系統（ERP、公司帳號系統 AD）放在哪裡。
        </>
      ),
      duration: 8.6,
      scene: (t) => {
        const items: CheckItem[] = QUESTIONS.map((q, i) => {
          const s = 0.6 + i * 0.9
          return { id: q.id, label: q.label, desc: q.desc, note: t.at(s + 0.5) ? q.note : undefined, state: t.at(s + 0.5) ? 'ok' : t.at(s) ? 'now' : 'todo' }
        })
        const pick = PICK.filter((_, i) => t.at(5.6 + i * 0.5)).map((r, i) => ({ ...r, fresh: !t.at(5.6 + i * 0.5 + 0.6) }))
        return {
          cols: COLS,
          left: col([
            {
              id: 'qs',
              node: (
                <Win title="要先問客戶的問題" icon={<IconUser size={14} />} chip="訪談時" chipTone="yellow" port="qs" portSide="right" portAt={0.25}>
                  {pad(<Checks items={items} numbered />)}
                </Win>
              ),
            },
          ]),
          right: col([
            {
              id: 'pick',
              node: (
                <Win title="依答案選" icon={<IconLayers size={14} />} chip="建議" chipTone="green">
                  {pad(
                    <>
                      <DataTable cols={['客戶的情況', '建議']} widths={['72%', '28%']} rows={pick} />
                      {pick.length === 0 && <p className="inf2-foot">先把問題問完，再給建議。</p>}
                    </>,
                  )}
                </Win>
              ),
            },
          ]),
          nodes: {
            me: { at: [0.5, 0.16], busy: t.at(0.6) && !t.at(5.2), badge: t.at(5.4) ? { text: '先問，再選', tone: 'yellow' } : null },
            room: { at: [0.2, 0.6], busy: t.at(5.6) && !t.at(6.1), badge: t.at(5.6) ? { text: '地端', tone: 'green' } : null },
            cloud: { at: [0.8, 0.6], busy: t.at(6.1) && !t.at(6.6), badge: t.at(6.1) ? { text: '雲端', tone: 'blue' } : null },
            vpn: { at: [0.5, 0.86], busy: t.at(6.6) && !t.at(7.1), badge: t.at(6.6) ? { text: '混合', tone: 'lav' } : null },
          },
          links: [
            { from: 'room', to: 'vpn' },
            { from: 'vpn', to: 'cloud' },
            { from: 'me', to: 'qs', kind: 'zoom' },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 面試這樣答 ───────── */
    answerBeat('infra-cloud', {
      nodes: {
        cloud: { at: [0.5, 0.16] },
        vpn: { at: [0.5, 0.5], tone: 'safe' },
        room: { at: [0.5, 0.84], tone: 'safe' },
      },
      links: [
        { from: 'cloud', to: 'vpn' },
        { from: 'vpn', to: 'room' },
      ],
    }),
  ],
}
