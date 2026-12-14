import type { ReactNode } from 'react'
import { IconFlag, IconSteps } from '../../components/icons'
import { nextStop } from '../../course/registry'
import type { SimLessonData } from '../../lesson/SimLesson'
import { Browser } from '../../real/Browser'
import type { UrlPart } from '../../real/Browser'
import { ApCard, AppPage, Checks, Tag } from '../../real/ops'
import type { CheckItem, LogLine } from '../../real/ops'
import { DataTable, Win } from '../../real/panels'
import type { DbRow } from '../../real/panels'
import { Column, Stack } from '../../scene/Scene'
import type { ColumnItem, SceneNode } from '../../scene/Scene'
import type { CanvasLink } from '../../scene/SceneCanvas'
import type { Timeline } from '../../scene/useTimeline'
import { LogWin, TermWin } from '../deploy/kit'
import { cmd, dim, ok, reveal } from '../deploy/lines'
import { answerBeat } from '../interview/beat'
import { DocWin, Gloss, TalkWin } from './kit'
import { talk } from './talk'
import type { TalkLine } from './talk'

/* ═══════════════════════════════════════════════════════════════
   UAT 到上線初期
   照客戶的工作情境寫測試案例 → 客戶在測試環境自己試 → 找到的問題分級 →
   上線前備份、準備好退回上一版的方法 → 上線後先點最重要的功能 →
   客戶說「不能用」：問清楚、重現、查 log、修好、回覆。
   延續上一課的「業績月報自動化」。
   ═══════════════════════════════════════════════════════════════ */

const COLS: [number, number, number] = [0.4, 0.22, 0.38]

const CAST: SceneNode[] = [
  { id: 'user', kind: 'person', name: '客戶使用者', at: [0.28, 0.14], info: '每天真的在用系統的人：業務助理。他的工作做不做得完，才是驗收的標準。' },
  { id: 'test', kind: 'server', name: '測試環境', at: [0.78, 0.32], info: '測試環境：跟正式的一模一樣的「練習場」。資料是複製來的，試壞了也不影響大家工作。' },
  { id: 'backup', kind: 'database', name: '備份', at: [0.78, 0.32], info: '上線前存的一份完整資料，像打遊戲前先存檔。出事時可以拿它回到原本的樣子。' },
  { id: 'prod', kind: 'server', name: '正式環境', at: [0.28, 0.8], info: '正式環境：大家每天真的在用的那一套。這裡出錯，就是客戶的工作停下來。' },
  { id: 'me', kind: 'person', name: '工程師（你）', at: [0.78, 0.84], info: '你：寫測試案例、陪客戶驗收、上線、處理上線初期的問題。' },
]

const left = (id: string, node: ReactNode) => <Stack items={[{ id, node }]} />
const right = (items: ColumnItem[]) => <Column items={items} />

const TEST_URL: UrlPart[] = [
  ['test.report.example', 'host'],
  ['/monthly', 'path'],
]
const PROD_URL: UrlPart[] = [
  ['report.example', 'host'],
  ['/monthly', 'path'],
]
const SIDE = ['月報', '上傳檔案', '待確認清單', '設定']
const side = (on: string) => SIDE.map((s) => <span key={s} className={s === on ? 'on' : ''}>{s}</span>)

/* ───────── 測試案例（照客戶的一天寫） ───────── */

const CASES = [
  { no: '1', name: '月初出月報', how: '1 號早上打開系統', want: '9 點前收到上個月的月報' },
  { no: '2', name: '有人晚交', how: '3 號補傳北區的 Excel', want: '月報自動重算，北區數字更新' },
  { no: '3', name: '退貨跨月', how: '2 月退掉 1 月出貨的單', want: '扣在 1 月，不是 2 月' },
  { no: '4', name: '檔案格式錯', how: '上傳少一欄的 Excel', want: '列進待確認清單，其他照常算' },
  { no: '5', name: '看不到別區', how: '南區業務登入', want: '只看得到南區的業績' },
]

/** UAT 的結果：ok 通過、bad 不通過、warn 通過但有意見 */
const RESULT: CheckItem['state'][] = ['ok', 'ok', 'bad', 'warn', 'ok']
const RESULT_NOTE = ['通過', '通過', '數字對不起來', '訊息看不懂', '通過']

function caseRows(t: Timeline, from: number): DbRow[] {
  return CASES.filter((_, i) => t.at(from + i * 0.5)).map((c, i) => ({ cells: [c.no, c.name, c.how, c.want], fresh: t.at(from + i * 0.5) && !t.at(from + i * 0.5 + 0.5) }))
}

/* ───────── 測試環境 / 正式環境的頁面 ───────── */

function envPage(p: { env: 'test' | 'prod'; port: string; children: ReactNode; loading?: boolean }) {
  const test = p.env === 'test'
  return (
    <Browser
      who="victim"
      owner={test ? '業務助理的瀏覽器' : '你的瀏覽器'}
      tab={`業績月報${test ? '（測試）' : ''}`}
      site="docs"
      url={test ? TEST_URL : PROD_URL}
      cookie={null}
      port={p.port}
      portY={0.42}
      loading={p.loading}
    >
      <AppPage brand="▦ 業績月報" color={test ? '#b38a1e' : '#5b8f6a'} crumb={test ? '測試環境' : '正式環境'} side={side('月報')}>
        <div className={`dv-env ${test ? 'test' : 'prod'}`}>{test ? '⚠ 測試環境：資料是複製來的，試壞了也沒關係' : '● 正式環境：大家每天真的在用'}</div>
        {p.children}
      </AppPage>
    </Browser>
  )
}

/* ───────── 問題分級 ───────── */

const ISSUES: { text: string; why: string; level: string; tone: 'danger' | 'warn' | 'lav' }[] = [
  { text: '退貨扣錯月份', why: '月報數字錯，主管會拿錯的數字做決定', level: '擋上線', tone: 'danger' },
  { text: '格式錯的訊息看不懂', why: '助理不知道改哪裡，但可以打電話問', level: '上線後修', tone: 'warn' },
  { text: '手機上表格要左右滑', why: '不方便，但電腦上完全正常', level: '上線後修', tone: 'warn' },
  { text: '想要加週報', why: '不是錯誤，是原本沒說要做的', level: '下一期', tone: 'lav' },
]

/* ───────── 上線初期：客戶來電 ───────── */

const CALL: TalkLine[] = [
  { at: 0.3, who: 'client', text: '月報不能用了！', tone: 'danger' },
  { at: 1.2, who: 'me', text: '別急，我來看。是哪一步？畫面上看到什麼？' },
  { at: 2.4, who: 'client', text: '按「產生月報」就一直轉圈圈。' },
  { at: 3.4, who: 'me', text: '只有您，還是大家都這樣？可以再按一次給我看嗎？' },
  { at: 4.6, who: 'client', text: '北區的人都這樣……你看，又在轉。' },
  { at: 5.4, who: 'note', text: '能重現了：問題是真的，而且擋住大家工作' },
  { at: 11.2, who: 'me', text: '修好了，請再按一次。北區有一列日期打錯，已經放進待確認清單，請助理改一下。', tone: 'safe' },
  { at: 12.6, who: 'client', text: '可以了，謝謝！', tone: 'safe' },
]

const SUPPORT_LOG: [number, LogLine][] = [
  [6.6, { ts: '09:02:11', lv: 'INFO', text: '開始產生 11 月月報（12 區）' }],
  [7.0, { ts: '09:02:14', lv: 'ERROR', text: '北區.xlsx 第 214 列：日期「2026/13/01」看不懂 → 整份停住', tone: 'danger' }],
  [9.0, { ts: '09:41:05', lv: 'OK', text: '修正後：看不懂的列放進待確認清單，其他照常算', tone: 'safe' }],
  [9.6, { ts: '09:41:09', lv: 'OK', text: '月報產生完成（待確認 1 列）', tone: 'safe' }],
]

function supportSteps(t: Timeline): CheckItem[] {
  const st = (start: number, done: number): CheckItem['state'] => (t.at(done) ? 'ok' : t.at(start) ? 'now' : 'todo')
  return [
    { id: 'rep', label: '問清楚、重現', desc: '哪一步、看到什麼、誰遇到', state: st(1.2, 5.4) },
    { id: 'lv', label: '判斷有多急', desc: '擋住大家工作 → 馬上處理', state: st(5.4, 6.2), note: t.at(6.2) ? '擋住工作' : undefined },
    { id: 'log', label: '查 log', desc: '系統自動寫下的工作紀錄', state: st(6.2, 7.4) },
    { id: 'fix', label: '修正', desc: '一列錯，不該讓整份停住', state: st(7.6, 9.6) },
    { id: 'reply', label: '回覆、回饋研發', desc: '請客戶再試一次；記下來，避免下個客戶再遇到', state: st(11.2, 12.8) },
  ]
}

const BASE_LINKS: CanvasLink[] = [
  { from: 'user', to: 'prod' },
  { from: 'me', to: 'prod' },
]

export const dlvGolive: SimLessonData = {
  id: 'dlv-golive',
  title: 'UAT 到上線初期',
  cast: CAST,
  next: nextStop('dlv-golive'),
  beats: [
    /* ───────── 1. 用客戶情境寫測試案例 ───────── */
    {
      id: 'cases',
      label: '測試案例',
      title: '測試案例照「客戶的一天」來寫',
      text: (
        <>
          <strong>測試要照客戶真正怎麼工作來寫，不是照工程師的想法。</strong>「按鈕按得下去」只證明程式會動；「1 號早上，助理 9 點前拿到月報」才證明客戶的工作做得完。這張表要和客戶一起看過，因為接下來的 <b>UAT</b>——客戶自己試用、確認能不能收——就是照它來試。
        </>
      ),
      duration: 9.0,
      scene: (t) => ({
        cols: COLS,
        left: left(
          'two',
          <Win title="兩種測試" icon={<IconSteps size={14} />} chip="差在哪裡" chipTone="lav" port="two" portSide="right" portAt={0.3}>
            <div className="dv-pad">
              <Checks
                items={[
                  { id: 'dev', label: '工程師的想法：「按鈕按得下去」「程式沒有報錯」', desc: '只證明程式會動', state: t.at(0.8) ? 'warn' : 'todo', note: t.at(0.8) ? '不夠' : undefined },
                  { id: 'biz', label: '客戶的情境：「1 號早上，助理 9 點前拿到月報」', desc: '證明客戶的工作真的做得完', state: t.at(2.0) ? 'ok' : 'todo', note: t.at(2.0) ? '要這種' : undefined },
                ]}
              />
              {t.at(6.6) && (
                <Gloss term="UAT" tone="yellow">
                  使用者驗收測試：客戶自己試用，確認能不能「收」這個系統。
                </Gloss>
              )}
            </div>
          </Win>,
        ),
        right: right([
          {
            id: 'cases',
            node: (
              <Win title="測試案例（照客戶的一天寫）" chip="和客戶一起確認" chipTone="green" port="cases" portAt={0.3}>
                <DataTable cols={['#', '情境', '怎麼試', '應該看到']} widths={['7%', '22%', '33%', '38%']} rows={caseRows(t, 2.8)} />
              </Win>
            ),
          },
        ]),
        nodes: {
          user: { badge: t.at(2.0) ? { text: '照他的工作來試', tone: 'yellow' } : null },
          me: { busy: t.at(2.8) && !t.at(5.4), badge: t.at(5.4) ? { text: '寫好 5 個案例', tone: 'lav' } : null },
        },
        links: [{ from: 'user', to: 'me' }, { from: 'me', to: 'cases', kind: 'zoom' }, { from: 'user', to: 'two', kind: 'zoom' }],
        flows: [{ id: 'd', from: 'user', to: 'me', token: 'mail', label: '每天怎麼工作', start: 1.0, end: 2.0 }],
        cursor: null,
      }),
    },

    /* ───────── 2. 客戶在測試環境驗收 ───────── */
    {
      id: 'uat',
      label: '客戶驗收',
      title: 'UAT 驗收：客戶在測試環境（練習場）上，照案例自己試一遍',
      text: (
        <>
          <strong>正式上線前，先讓客戶在「練習場」上照著案例試一遍。</strong>這個練習場叫<b>測試環境</b>：系統跟正式的一模一樣，資料是複製過來的，試壞了也不影響大家工作。客戶自己操作、自己判斷過不過，你在旁邊記錄——問題越早找到越好，總比上線後才發現好。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const done = (i: number) => t.at(1.4 + i * 1.2)
        const items: CheckItem[] = CASES.map((c, i) => ({
          id: c.no,
          label: `${c.no}. ${c.name}`,
          desc: c.want,
          state: done(i) ? RESULT[i] : t.at(0.8 + i * 1.2) ? 'now' : 'todo',
          note: done(i) ? RESULT_NOTE[i] : undefined,
        }))
        return {
          cols: COLS,
          left: left(
            'page',
            envPage({
              env: 'test',
              port: 'page',
              children: (
                <ApCard title="驗收清單" right={<Tag tone="warn">UAT 進行中</Tag>}>
                  <Checks items={items} compact />
                </ApCard>
              ),
            }),
          ),
          right: right([
            {
              id: 'gl',
              grow: 0.34,
              node: (
                <Win title="測試環境是什麼" chip="白話" chipTone="yellow">
                  <div className="dv-pad">
                    <Gloss term="測試環境" tone="yellow">
                      跟正式系統一模一樣的「練習場」。資料是複製來的（有個資的話要先遮蔽），怎麼試都不會弄壞大家真正在用的那一套。
                    </Gloss>
                  </div>
                </Win>
              ),
            },
            {
              id: 'rec',
              grow: 1,
              node: (
                <Win title="驗收紀錄" icon={<IconFlag size={14} />} chip="你在旁邊記" chipTone="lav" port="rec" portAt={0.3}>
                  <DataTable
                    cols={['案例', '結果', '客戶怎麼說']}
                    widths={['26%', '18%', '56%']}
                    rows={[
                      ...(done(2) ? [{ cells: ['3. 退貨跨月', '不通過', '「數字跟財務對不起來」'], tone: 'danger' as const, fresh: !done(3) }] : []),
                      ...(done(3) ? [{ cells: ['4. 檔案格式錯', '有意見', '「Error: col 7 是什麼？」'], fresh: !done(4) }] : []),
                      ...(t.at(7.6) ? [{ cells: ['（順便）', '有意見', '「手機上表格要左右滑」'], fresh: true }] : []),
                      ...(t.at(8.4) ? [{ cells: ['（順便）', '新想法', '「可以加週報嗎？」'], fresh: true }] : []),
                    ]}
                  />
                </Win>
              ),
            },
          ]),
          nodes: {
            user: { busy: t.at(0.8) && !t.at(7.4), badge: t.at(7.4) ? { text: '試完 5 個案例', tone: 'yellow' } : { text: '自己操作', tone: 'yellow' } },
            test: { busy: t.at(0.8) && !t.at(7.4), tone: done(2) ? 'warn' : 'idle', badge: { text: '練習場', tone: 'yellow' } },
            me: { busy: done(2) },
          },
          links: [{ from: 'user', to: 'test' }, { from: 'me', to: 'test' }, { from: 'user', to: 'page', kind: 'zoom' }, { from: 'me', to: 'rec', kind: 'zoom' }],
          flows: [0, 1, 2, 3, 4].map((i) => ({ id: `c${i}`, from: 'user', to: 'test', token: 'request' as const, label: i === 0 ? '照案例操作' : undefined, start: 0.6 + i * 1.2, end: 1.3 + i * 1.2 })),
          cursor: null,
        }
      },
    },

    /* ───────── 3. 問題分級 ───────── */
    {
      id: 'triage',
      label: '問題分級',
      title: '問題分級：擋上線的先修，其他的排在後面',
      text: (
        <>
          <strong>問題不是都一樣急：會擋住上線的先修，其他的排在上線之後。</strong>判斷很簡單：數字算錯、資料外洩、主要工作做不完——這種擋上線，一定先修好。不方便、但有別的方法繞過的，上線後再修。「想加週報」不是錯，是新需求，回到上一課的範圍表，排下一期。
        </>
      ),
      duration: 9.0,
      scene: (t) => ({
        cols: COLS,
        left: left(
          'rule',
          <Win title="怎麼分級" chip="三個問題問自己" chipTone="lav" port="rule" portSide="right" portAt={0.3}>
            <div className="dv-pad">
              <Checks
                items={[
                  { id: 'a', label: '擋上線', desc: '數字錯、資料外洩、主要工作做不完 → 上線前一定修好', state: t.at(0.6) ? 'bad' : 'todo' },
                  { id: 'b', label: '上線後修', desc: '不方便，但有別的方法可以繞過 → 排時間修，先告訴客戶暫時怎麼做', state: t.at(1.6) ? 'warn' : 'todo' },
                  { id: 'c', label: '下一期', desc: '原本沒說要做的新要求 → 回到範圍表，排進下一期', state: t.at(2.6) ? 'ok' : 'todo' },
                ]}
              />
            </div>
          </Win>,
        ),
        right: right([
          {
            id: 'issues',
            node: (
              <Win title="驗收找到的問題" icon={<IconFlag size={14} />} chip={t.at(7.2) ? '修好 1 個就能上線' : '分級中'} chipTone={t.at(7.2) ? 'green' : 'yellow'} port="issues" portAt={0.3}>
                <DataTable
                  cols={['問題', '影響', '分級']}
                  widths={['28%', '50%', '22%']}
                  rows={ISSUES.map((it, i) => {
                    const shown = t.at(3.4 + i * 0.9)
                    return {
                      cells: [it.text, it.why, shown ? <Tag tone={it.tone}>{it.level}</Tag> : '…'],
                      tone: shown && it.tone === 'danger' ? ('danger' as const) : undefined,
                      fresh: shown && !t.at(4.0 + i * 0.9),
                    }
                  })}
                />
              </Win>
            ),
          },
        ]),
        nodes: {
          user: {},
          me: { busy: t.at(3.4) && !t.at(7.0) },
          test: { tone: t.at(7.2) ? 'safe' : 'warn', badge: t.at(7.2) ? { text: '擋上線的已修好', tone: 'green' } : { text: '1 個擋上線', tone: 'pink' } },
        },
        links: [{ from: 'user', to: 'me' }, { from: 'me', to: 'test' }, { from: 'me', to: 'issues', kind: 'zoom' }],
        flows: [{ id: 'fix', from: 'me', to: 'test', token: 'safe', label: '修好退貨月份', start: 6.2, end: 7.1 }],
        cursor: null,
      }),
    },

    /* ───────── 4. 上線前：備份與退回上一版 ───────── */
    {
      id: 'rollback',
      label: '備份與回滾',
      title: '上線前先留退路：備份，和回滾（退回上一版）的方法',
      text: (
        <>
          <strong>上線前先留好退路：萬一出事，要能很快回到原本的樣子。</strong>先把資料整份備份（像打遊戲前先存檔），記下現在的版本，再準備好<b>回滾</b>的步驟——回滾就是退回上一版。注意：還原備份會丟掉上線之後新寫進去的資料，所以要先判斷是「只換回舊版程式」就夠，還是連資料一起退。也要先講好：多久修不好就直接退回去，不要半夜硬修。上線時間挑客戶沒在用的時候。
        </>
      ),
      duration: 10.0,
      scene: (t) => ({
        cols: COLS,
        left: left(
          'plan',
          <DocWin
            title="上線計畫"
            chip="客戶 IT 也看過"
            chipTone="green"
            port="plan"
            portSide="right"
            portAt={0.3}
            parts={[
              { id: 'when', label: '什麼時候上線', rows: [{ k: '時間', v: '週五晚上 7 點（下班後，沒人在用）' }] },
              {
                id: 'before',
                label: '上線前',
                wait: !t.at(0.6),
                rows: [
                  { k: '備份', v: '資料庫整份存一份', tone: t.at(3.0) ? 'safe' : undefined },
                  { k: '記版本', v: '現在跑的是 v1.3', tone: t.at(4.4) ? 'safe' : undefined },
                ],
              },
              {
                id: 'back',
                label: '回滾：退回上一版',
                wait: !t.at(5.0),
                rows: [
                  { k: '怎麼退', v: '換回 v1.3、還原備份（已演練：4 分鐘）', tone: t.at(7.6) ? 'safe' : undefined },
                  { k: '何時退', v: '30 分鐘內修不好 → 直接退，不硬修', tone: 'warn' },
                ],
              },
              { id: 'who', label: '聯絡人', wait: !t.at(8.4), rows: [{ k: '有事找', v: '客戶 IT、你（電話都寫好）' }] },
            ]}
          />,
        ),
        right: right([
          {
            id: 'gl',
            grow: 0.36,
            node: (
              <Win title="回滾是什麼" chip="白話" chipTone="yellow">
                <div className="dv-pad">
                  <Gloss term="回滾" tone="yellow">
                    退回上一版。就像打遊戲前先存檔：打輸了，讀檔回到存檔那一刻就好。
                  </Gloss>
                </div>
              </Win>
            ),
          },
          {
            id: 'term',
            grow: 1,
            node: (
              <TermWin
                title="上線前的準備（示意）"
                chip="正式環境"
                chipTone="green"
                port="term"
                portAt={0.3}
                lines={reveal(t, [
                  [0.8, dim('# 1. 資料庫整份存一份（像存檔）')],
                  [1.2, cmd('backup report-db > before-v1.4.dump')],
                  [3.0, ok('備份完成：1.2 GB')],
                  [3.6, dim('# 2. 記下現在的版本')],
                  [4.0, cmd('version')],
                  [4.4, ok('v1.3')],
                  [5.4, dim('# 3. 演練一次：真的退得回去嗎？')],
                  [5.8, cmd('rollback --to v1.3 --dry-run')],
                  [7.6, ok('可以退回 v1.3，約 4 分鐘')],
                ])}
              />
            ),
          },
        ]),
        nodes: {
          prod: { busy: t.at(1.2) && !t.at(3.0), badge: { text: '現在：v1.3', tone: 'lav' } },
          backup: { tone: t.at(3.0) ? 'safe' : 'idle', badge: t.at(3.0) ? { text: '存檔完成', tone: 'green' } : null },
          me: { busy: t.at(5.8) && !t.at(7.6), badge: t.at(7.6) ? { text: '退路準備好了', tone: 'green' } : null },
        },
        links: [{ from: 'prod', to: 'backup' }, { from: 'me', to: 'prod' }, { from: 'me', to: 'plan', kind: 'zoom' }, { from: 'prod', to: 'term', kind: 'zoom' }],
        flows: [
          { id: 'b', from: 'prod', to: 'backup', token: 'file', label: '整份資料', start: 1.4, end: 2.8 },
          { id: 'r', from: 'backup', to: 'prod', token: 'safe', label: '演練：還原', start: 6.0, end: 7.4 },
        ],
        cursor: null,
      }),
    },

    /* ───────── 5. 上線後冒煙測試 ───────── */
    {
      id: 'smoke',
      label: '冒煙測試',
      title: '上線後先點最重要的幾個功能：冒煙測試',
      text: (
        <>
          <strong>上線後先把最重要的幾個功能點一遍，確認沒問題才收工。</strong>這叫<b>冒煙測試</b>，名字來自修電器：通電之後先看有沒有冒煙，再做細的檢查。不用把所有案例重跑，只點最關鍵的：登得進去、月報產得出來、數字對、信寄得出去、權限正確。全部通過，才通知客戶開始用。
        </>
      ),
      duration: 9.4,
      scene: (t) => {
        const st = (i: number): CheckItem['state'] => (t.at(1.4 + i * 1.1) ? 'ok' : t.at(0.8 + i * 1.1) ? 'now' : 'todo')
        const report = t.at(2.5)
        const all = t.at(6.8)
        return {
          cols: COLS,
          left: left(
            'page',
            envPage({
              env: 'prod',
              port: 'page',
              loading: t.at(1.4) && !report,
              children: (
                <ApCard title="11 月業績月報" right={report ? <Tag tone="safe">已產生</Tag> : <Tag>尚未產生</Tag>}>
                  {report ? (
                    <DataTable
                      cols={['區域', '業績', '退貨', '淨額']}
                      rows={[
                        { cells: ['北區', '1,284,000', '-36,000', '1,248,000'] },
                        { cells: ['中區', '962,500', '-12,400', '950,100'] },
                        { cells: ['南區', '1,105,300', '-48,900', '1,056,400'] },
                        { cells: ['…（共 12 區）', '', '', ''] },
                      ]}
                      compact
                    />
                  ) : (
                    <p className="dv-wait">按「產生月報」後會出現在這裡</p>
                  )}
                </ApCard>
              ),
            }),
          ),
          right: right([
            {
              id: 'smoke',
              grow: 1,
              node: (
                <Win title="冒煙測試：只點最重要的" icon={<IconFlag size={14} />} chip={all ? '全部通過' : '檢查中'} chipTone={all ? 'green' : 'yellow'} port="smoke" portAt={0.3}>
                  <div className="dv-pad">
                    <Checks
                      numbered
                      items={[
                        { id: 'login', label: '登得進去', state: st(0) },
                        { id: 'gen', label: '月報產得出來', state: st(1) },
                        { id: 'num', label: '總數和財務對得上', state: st(2) },
                        { id: 'mail', label: '信有寄到主管信箱', state: st(3) },
                        { id: 'perm', label: '南區業務只看得到南區', state: st(4) },
                      ]}
                      compact
                    />
                    {all && (
                      <Gloss term="冒煙測試" tone="green">
                        修電器的說法：通電先看有沒有冒煙。上線後先確認最重要的功能活著，再交給客戶。
                      </Gloss>
                    )}
                  </div>
                </Win>
              ),
            },
          ]),
          nodes: {
            prod: { busy: t.at(0.8) && !all, tone: all ? 'safe' : 'idle', badge: all ? { text: 'v1.4 上線完成', tone: 'green' } : { text: '剛換成 v1.4', tone: 'lav' } },
            me: { busy: t.at(0.8) && !all },
            user: { badge: t.at(7.8) ? { text: '可以開始用了', tone: 'green' } : null },
          },
          links: [...BASE_LINKS, { from: 'me', to: 'smoke', kind: 'zoom' }, { from: 'prod', to: 'page', kind: 'zoom' }],
          flows: [
            ...[0, 1, 2, 3, 4].map((i) => ({ id: `s${i}`, from: 'me', to: 'prod', token: 'request' as const, label: i === 0 ? '點一遍' : undefined, start: 0.8 + i * 1.1, end: 1.3 + i * 1.1 })),
            { id: 'go', from: 'me', to: 'user', token: 'mail' as const, label: '可以開始用了', start: 7.0, end: 7.8 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 6. 上線初期：客戶說「不能用」 ───────── */
    {
      id: 'support',
      label: '不能用了',
      title: '客戶說「不能用」：問清楚、重現、查 log、修好、回覆',
      text: (
        <>
          <strong>客戶說「不能用」，先別慌：問清楚、請他做一次給你看，再動手。</strong>能重現，才找得到原因。擋住大家工作的就馬上處理。接著查 <b>log</b>（系統自動寫下的工作紀錄），找出是哪一列資料讓它卡住；修好後回覆客戶、請他再試一次，再把問題回饋給研發，下個客戶就不會再遇到。
        </>
      ),
      duration: 13.6,
      scene: (t) => {
        const broken = t.at(0.3) && !t.at(9.6)
        return {
          cols: COLS,
          left: left('talk', <TalkWin title="客戶來電" chip="上線後第 3 天" chipTone="pink" client="客戶" port="talk" portAt={0.3} msgs={talk(t, CALL)} />),
          right: right([
            {
              id: 'steps',
              grow: 1,
              node: (
                <Win title="處理順序" icon={<IconSteps size={14} />} chip={t.at(12.8) ? '結案' : '處理中'} chipTone={t.at(12.8) ? 'green' : 'yellow'}>
                  <div className="dv-pad">
                    <Checks items={supportSteps(t)} numbered compact />
                  </div>
                </Win>
              ),
            },
            {
              id: 'log',
              grow: 0.42,
              node: <LogWin title="系統 log" chip="正式環境" port="log" portAt={0.3} lines={SUPPORT_LOG.filter(([at]) => t.at(at)).map(([, l]) => l)} empty="（還沒開始查）" />,
            },
          ]),
          nodes: {
            user: { tone: broken ? 'danger' : t.at(12.6) ? 'safe' : 'idle', badge: broken ? { text: '一直轉圈圈', tone: 'pink' } : t.at(12.6) ? { text: '可以了', tone: 'green' } : null },
            prod: { tone: t.at(7.0) && !t.at(9.6) ? 'danger' : t.at(9.6) ? 'safe' : 'idle', busy: t.at(6.6) && !t.at(7.0), badge: t.at(7.0) && !t.at(9.6) ? { text: '一列日期錯，整份停住', tone: 'pink' } : t.at(9.6) ? { text: '修好了', tone: 'green' } : null },
            me: { busy: t.at(6.2) && !t.at(9.6), badge: t.at(12.8) ? { text: '回饋研發', tone: 'lav' } : null },
          },
          links: [...BASE_LINKS, { from: 'user', to: 'talk', kind: 'zoom' }, { from: 'prod', to: 'log', kind: 'zoom' }],
          flows: [
            { id: 'call', from: 'user', to: 'me', token: 'mail', label: '不能用了！', start: 0.4, end: 1.2 },
            { id: 'again', from: 'user', to: 'prod', token: 'request', label: '再按一次', start: 4.6, end: 5.4 },
            { id: 'look', from: 'me', to: 'prod', token: 'request', label: '查 log', start: 6.2, end: 6.9 },
            { id: 'fix', from: 'me', to: 'prod', token: 'safe', label: '修正', start: 8.0, end: 9.4 },
            { id: 'ok', from: 'prod', to: 'user', token: 'response', label: '月報', start: 11.8, end: 12.5 },
          ],
          cursor: null,
        }
      },
    },

    /* ───────── 7. 面試這樣答 ───────── */
    answerBeat('dlv-golive', {
      nodes: { user: { tone: 'safe', at: [0.5, 0.24] }, prod: { tone: 'safe', at: [0.5, 0.8] } },
      links: [{ from: 'user', to: 'prod' }],
    }),
  ],
}
