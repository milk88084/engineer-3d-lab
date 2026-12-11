import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { IconArrowRight, IconBook, IconCheck, IconFlask, IconGrid, IconReplay } from '../components/icons'
import { CHAPTERS, chapterItems, currentChapterId, setChapter, useCurrent } from '../course/current'
import { TRACKED } from '../course/registry'
import type { Chapter, CourseItem } from '../course/registry'
import { resetProgress, useProgress } from '../course/progress'
import { AppShell } from '../shell/AppShell'
import './overview.css'

/* ═══════════════════════════════════════════════════════════════
   課程總覽：左邊選課程，右邊看這個課程的課表。
     左：六個課程，一行一個（顏色、編號、名稱、一句說明、進度）
     右：選到的課程——一個大按鈕「開始／繼續」，下面是照順序排的每一步
         （3D 課 → 動手實驗 → 速查表），做完的打勾，下一步會標出來
   左邊點一下就是「選這個課程」，頂列的學習／實驗室／速查表都會跟著換。
   ═══════════════════════════════════════════════════════════════ */

const PRIORITY_LABEL = { P0: '面試前必看', P1: '有空再看', P2: '最後補' } as const

type StepKind = 'learn' | 'lab' | 'notes'

interface Step {
  item: CourseItem
  kind: StepKind
}

const KIND: Record<StepKind, { label: string; icon: ReactNode }> = {
  learn: { label: '3D 課程', icon: <IconBook size={13} /> },
  lab: { label: '動手實驗', icon: <IconFlask size={13} /> },
  notes: { label: '速查表', icon: <IconGrid size={13} /> },
}

/** 一個課程的所有步驟：先上課，再動手，最後看速查表 */
function stepsOf(chapterId: string): Step[] {
  return [
    ...chapterItems(chapterId, 'learn').map((item) => ({ item, kind: 'learn' as const })),
    ...chapterItems(chapterId, 'lab').map((item) => ({ item, kind: 'lab' as const })),
    ...chapterItems(chapterId, 'notes').map((item) => ({ item, kind: 'notes' as const })),
  ]
}

/** 有完成紀錄的步驟（速查表沒有「完成」） */
const tracked = (s: Step) => s.kind !== 'notes'

function progressOf(chapterId: string, done: string[]) {
  const t = stepsOf(chapterId).filter(tracked)
  return { finished: t.filter((s) => done.includes(s.item.id)).length, total: t.length }
}

/* ───────── 左：課程清單 ───────── */

/** 選課程；窄螢幕上課表在清單下面，順便捲過去 */
function pick(id: string) {
  setChapter(id)
  if (window.matchMedia('(max-width: 1000px)').matches) requestAnimationFrame(() => document.querySelector('.ovc-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function CourseList({ selected, done }: { selected: string; done: string[] }) {
  return (
    <nav className="ovc-list" aria-label="課程">
      {CHAPTERS.map((c) => {
        const { finished, total } = progressOf(c.id, done)
        const on = c.id === selected
        return (
          <button key={c.id} type="button" className={`ovc-course${on ? ' on' : ''}`} style={{ ['--ch' as string]: c.color }} onClick={() => pick(c.id)} aria-pressed={on}>
            <span className="ovc-no">{c.no}</span>
            <span className="ovc-main">
              <span className="ovc-name">
                {c.title}
                {c.priority === 'P0' && <span className="ovc-tag">必看</span>}
              </span>
              <span className="ovc-desc">{c.desc}</span>
              {total > 0 ? (
                <span className="ovc-prog">
                  <span className="ovc-bar">
                    <i style={{ width: `${(finished / total) * 100}%` }} />
                  </span>
                  {finished}/{total}
                </span>
              ) : (
                <span className="ovc-prog">檢查清單</span>
              )}
            </span>
          </button>
        )
      })}
    </nav>
  )
}

/* ───────── 右：選到的課程 ───────── */

function Syllabus({ chapter, done, lastId }: { chapter: Chapter; done: string[]; lastId?: string }) {
  const steps = stepsOf(chapter.id)
  const { finished, total } = progressOf(chapter.id, done)
  const last = steps.find((s) => s.item.id === lastId && tracked(s))
  // 下一步：上次看到一半的那一項；否則第一個還沒完成的；全部完成就沒有
  const next = (last && !done.includes(last.item.id) ? last : undefined) ?? steps.find((s) => tracked(s) && !done.includes(s.item.id))
  const allDone = total > 0 && finished === total
  const start = next ?? steps[0]
  const cta = allDone
    ? '全部完成，從頭複習'
    : next && next === last
      ? `繼續：${next.item.title}`
      : finished > 0
        ? `下一步：${start.item.title}`
        : start?.kind === 'notes'
          ? `打開：${start.item.title}`
          : `開始第一課：${start?.item.title}`

  return (
    <section className="ovc-detail panel" style={{ ['--ch' as string]: chapter.color }} key={chapter.id}>
      <header className="ovc-head">
        <div className="ovc-head-text">
          <span className="ovc-kicker">
            課程 {chapter.no}
            {chapter.priority && <span className={`ovc-pri ${chapter.priority}`}>{PRIORITY_LABEL[chapter.priority]}</span>}
          </span>
          <h2>{chapter.title}</h2>
          <p>{chapter.desc}</p>
        </div>
        {start && (
          <Link to={start.item.path!} className="key primary lg ovc-cta">
            {allDone ? <IconReplay size={16} /> : KIND[start.kind].icon}
            <span>{cta}</span>
            <IconArrowRight size={16} />
          </Link>
        )}
      </header>

      {total > 0 && (
        <div className="ovc-meter">
          <span className="ovc-bar lg">
            <i style={{ width: `${(finished / total) * 100}%` }} />
          </span>
          <span>
            已完成 <b>{finished}</b> / {total}
          </span>
        </div>
      )}

      {total === 0 && <p className="ovc-note">這個課程是一份可以直接勾選的檢查清單，沒有 3D 課程和實驗。</p>}

      <ol className="ovc-steps">
        {steps.map((s, i) => {
          const isDone = tracked(s) && done.includes(s.item.id)
          const isNext = !allDone && s === next
          return (
            <li key={s.item.id}>
              <Link to={s.item.path!} className={`ovc-step ${s.kind}${isDone ? ' done' : ''}${isNext ? ' next' : ''}`}>
                <span className="ovc-dot">{isDone ? <IconCheck size={12} /> : s.kind === 'learn' ? i + 1 : KIND[s.kind].icon}</span>
                <span className="ovc-step-text">
                  <b>{s.item.title}</b>
                  {s.item.blurb && <small>{s.item.blurb}</small>}
                </span>
                <span className="ovc-kind">{KIND[s.kind].label}</span>
                {isNext && <span className="ovc-flag">{s === last ? '上次看到這裡' : '下一步'}</span>}
                <IconArrowRight size={14} className="ovc-go" />
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default function OverviewPage() {
  const { done } = useProgress()
  const cur = useCurrent()
  const chapterId = currentChapterId()
  const chapter = CHAPTERS.find((c) => c.id === chapterId) ?? CHAPTERS[0]
  const finished = TRACKED.filter((i) => done.includes(i.id)).length
  const lastId = cur.last[chapter.id]?.learn ?? cur.last[chapter.id]?.lab

  return (
    <AppShell mode="overview" layout="fill">
      <div className="ovc">
        <aside className="ovc-side">
          <div className="ovc-side-head">
            <h1>選一個課程</h1>
            <p>選好之後，上方的「學習／實驗室／速查表」都會停在這個課程。</p>
          </div>
          <CourseList selected={chapter.id} done={done} />
          <div className="ovc-side-foot">
            <span>
              全部進度 {finished} / {TRACKED.length}
            </span>
            {finished > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('清除所有課程與實驗的完成紀錄？')) resetProgress()
                }}
              >
                重設
              </button>
            )}
          </div>
        </aside>

        <Syllabus chapter={chapter} done={done} lastId={lastId} />
      </div>
    </AppShell>
  )
}
