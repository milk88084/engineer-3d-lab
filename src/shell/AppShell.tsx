import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { IconBook, IconChevron, IconDoc, IconFlask, IconFolder, IconGrid, IconHome, IconLock, IconPin, IconSidebar, IconX } from '../components/icons'
import { CHAPTERS, chapterById, chapterEntry, chapterItems, chapterPath, currentChapterId, rememberItem, setChapter, useCurrent } from '../course/current'
import { COURSE, MODE_LABEL, TRACKED, findItem } from '../course/registry'
import type { Mode } from '../course/registry'
import { useProgress } from '../course/progress'
import './shell.css'

export type ShellMode = Mode | 'overview'

const MODE_ICON: Record<Mode, ReactNode> = {
  learn: <IconBook size={15} />,
  lab: <IconFlask size={15} />,
  notes: <IconGrid size={15} />,
}

/* ───────── 側邊欄：釘選 / 隱藏 ─────────
   釘選：在畫面左邊佔一欄，一直留著（記在 localStorage）。
   沒釘選：平常隱藏；按「目錄」像抽屜一樣蓋在內容上，換頁、點外面或按 Esc 就收起。
   窄螢幕沒有空間佔一欄，一律用抽屜。 */

const PIN_KEY = 'interview-knowledge-side-pinned'
const PINNABLE_QUERY = '(min-width: 1000px)'

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

function readPinned(): boolean {
  try {
    return localStorage.getItem(PIN_KEY) === '1'
  } catch {
    return false
  }
}

function savePinned(v: boolean) {
  try {
    localStorage.setItem(PIN_KEY, v ? '1' : '0')
  } catch {
    /* 存不了就只留在記憶體 */
  }
}

function useSidebar() {
  const pinnable = useMedia(PINNABLE_QUERY)
  const [pinned, setPinned] = useState(readPinned)
  // 抽屜是在哪一頁打開的：換頁之後就不等於目前的網址，自然收起
  const [drawerAt, setDrawerAt] = useState<string | null>(null)
  const { pathname } = useLocation()

  const docked = pinned && pinnable
  const drawer = !docked && drawerAt === pathname
  const open = docked || drawer

  const setPin = useCallback((v: boolean) => {
    setPinned(v)
    savePinned(v)
  }, [])

  /** 頂列的「目錄」：釘選中 → 隱藏；沒釘選 → 開／關抽屜 */
  const toggle = useCallback(() => {
    if (docked) setPin(false)
    else setDrawerAt((at) => (at === pathname ? null : pathname))
  }, [docked, pathname, setPin])

  const pin = useCallback(() => {
    setPin(true)
    setDrawerAt(null)
  }, [setPin])

  /** 取消釘選：先留著當抽屜，點外面就收起 */
  const unpin = useCallback(() => {
    setPin(false)
    setDrawerAt(pathname)
  }, [pathname, setPin])

  const hide = useCallback(() => {
    if (docked) setPin(false)
    setDrawerAt(null)
  }, [docked, setPin])

  // 抽屜打開時，Esc 收起
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerAt(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])

  return { pinnable, docked, drawer, open, toggle, pin, unpin, hide }
}

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Interview Knowledge：回到課程總覽">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.500l8.500 4.700v9.600L12 21.500l-8.500-4.700V7.200z" fill="#cfe3b2" stroke="#1d1b18" strokeWidth="1.500" strokeLinejoin="round" />
        <path d="M3.500 7.200L12 12l8.500-4.800M12 12v9.500" fill="none" stroke="#1d1b18" strokeWidth="1.500" strokeLinejoin="round" />
      </svg>
      <span>
        Interview <mark>Knowledge</mark>
      </span>
    </Link>
  )
}

/* ───────── 頂列：目前的課程（章節切換） ───────── */

function chapterDone(chapterId: string, done: string[]) {
  const items = [...chapterItems(chapterId, 'learn'), ...chapterItems(chapterId, 'lab')]
  return { finished: items.filter((i) => done.includes(i.id)).length, total: items.length }
}

function ChapterSwitch({ chapterId, mode }: { chapterId: string; mode: ShellMode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { done } = useProgress()
  const ch = chapterById(chapterId) ?? CHAPTERS[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (id: string) => {
    setOpen(false)
    setChapter(id)
    // 總覽頁：只換章節；其他分頁：直接打開那一章同一個分頁的內容
    if (mode !== 'overview') navigate(chapterEntry(id, mode))
  }

  return (
    <div className="chsw" ref={ref}>
      <button type="button" className={`chsw-btn${open ? ' on' : ''}`} onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} title="切換課程">
        <i className="chsw-dot" style={{ background: ch.color }} />
        <span className="chsw-no">{ch.no}</span>
        <span className="chsw-name">{ch.title}</span>
        <IconChevron size={12} className="chsw-chev" />
      </button>
      {open && (
        <ul className="chsw-menu panel" role="listbox" aria-label="選擇課程">
          {CHAPTERS.map((c) => {
            const { finished, total } = chapterDone(c.id, done)
            return (
              <li key={c.id}>
                <button type="button" role="option" aria-selected={c.id === ch.id} className={`chsw-opt${c.id === ch.id ? ' on' : ''}`} onClick={() => pick(c.id)}>
                  <IconFolder size={16} color={c.color} />
                  <span className="chsw-opt-name">
                    {c.no}. {c.title}
                  </span>
                  {c.priority && <span className={`chsw-pri ${c.priority}`}>{c.priority}</span>}
                  <span className="chsw-opt-num">{total ? `${finished}/${total}` : '速查'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* ───────── 側邊欄 ───────── */

function Sidebar({ mode, activeId, chapterId, side }: { mode: ShellMode; activeId?: string; chapterId: string; side: ReturnType<typeof useSidebar> }) {
  const listMode: Mode = mode === 'overview' ? 'learn' : mode
  const chapters = COURSE[listMode]
  const { done } = useProgress()
  const active = activeId ? findItem(activeId) : null
  // 預設只展開目前的課程；使用者手動開合的會記住（這次瀏覽期間）
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const readyCount = chapters.reduce((n, c) => n + c.items.filter((i) => i.path).length, 0)
  const doneTracked = TRACKED.filter((i) => done.includes(i.id)).length

  return (
    <aside className="side">
      <div className="side-head">
        <span className="side-head-title">
          <IconFolder size={17} color="#1d1b18" />
          {listMode === 'learn' ? '課程' : listMode === 'lab' ? '實驗' : '速查表'}
          <span className="side-count">{readyCount} 項</span>
        </span>
        <span className="side-head-tools">
          {side.pinnable && (
            <button
              type="button"
              className={`side-tool${side.docked ? ' on' : ''}`}
              onClick={side.docked ? side.unpin : side.pin}
              aria-pressed={side.docked}
              title={side.docked ? '取消釘選（改成需要時才打開）' : '釘選：一直顯示在左邊'}
            >
              <IconPin size={14} />
            </button>
          )}
          <button type="button" className="side-tool" onClick={side.hide} title="隱藏目錄">
            <IconX size={14} />
          </button>
        </span>
      </div>

      <nav className="side-tree" aria-label="課程列表">
        {chapters.map((c) => {
          const ready = c.items.filter((i) => i.path)
          const finished = ready.filter((i) => done.includes(i.id)).length
          const isCurrent = c.id === chapterId
          const isOpen = toggled[c.id] ?? isCurrent
          return (
            <div className={`side-chapter${isCurrent ? ' current' : ''}`} key={c.id}>
              <button type="button" className="side-chapter-row" aria-expanded={isOpen} onClick={() => setToggled((s) => ({ ...s, [c.id]: !isOpen }))}>
                <IconChevron size={13} className={`side-chev${isOpen ? ' open' : ''}`} />
                <IconFolder size={17} color={c.color} />
                <span className="side-chapter-name">
                  {c.no}. {c.title}
                </span>
                {listMode !== 'notes' && (
                  <span className="side-count">
                    {finished}/{ready.length}
                  </span>
                )}
              </button>
              {isOpen && (
                <ul className="side-items">
                  {c.items.map((it) => {
                    const isActive = active?.item.id === it.id
                    const isDone = done.includes(it.id)
                    if (!it.path)
                      return (
                        <li key={it.id} className="side-item locked" title="規劃中">
                          <IconLock size={13} />
                          <span>{it.title}</span>
                        </li>
                      )
                    return (
                      <li key={it.id}>
                        <Link to={it.path} className={`side-item${isActive ? ' active' : ''}${isDone ? ' done' : ''}`}>
                          <IconDoc size={13} />
                          <span>{it.title}</span>
                          {isDone && <i className="side-done" aria-label="已完成" />}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </nav>

      <Link to="/" className="side-progress panel">
        <span className="side-progress-label">進度</span>
        <span className="side-progress-bar">
          <i style={{ width: `${(doneTracked / TRACKED.length) * 100}%` }} />
        </span>
        <span className="side-progress-num">
          {doneTracked} / {TRACKED.length}
        </span>
        <IconChevron size={13} />
      </Link>
    </aside>
  )
}

export function AppShell({
  mode,
  activeId,
  layout = 'cols',
  title,
  children,
}: {
  mode: ShellMode
  /** 目前開啟的課程 / 實驗 / 速查表 id */
  activeId?: string
  /** cols：內容 + 右欄（速查表）；fill：整個區域都給內容（課程、實驗室、總覽） */
  layout?: 'cols' | 'fill'
  /** 顯示在頂列右側的目前頁面名稱 */
  title?: string
  children: ReactNode
}) {
  const side = useSidebar()
  useCurrent() // 目前的課程改變時重畫頂列

  // 打開的頁面就是「目前的課程」；總覽頁沿用上次選的
  const found = activeId ? findItem(activeId) : null
  const chapterId = found?.chapter.id ?? currentChapterId()

  useEffect(() => {
    if (activeId) rememberItem(activeId)
  }, [activeId])

  return (
    <div className={`app${side.open ? ' side-open' : ''}${side.docked ? ' side-docked' : ''}`}>
      <header className="topbar">
        <button
          type="button"
          className={`key sm side-toggle${side.open ? ' on' : ''}`}
          onClick={side.toggle}
          aria-expanded={side.open}
          aria-controls="side"
          title={side.docked ? '隱藏目錄' : side.open ? '收起目錄' : '打開目錄'}
        >
          <IconSidebar size={15} />
          <span>目錄</span>
        </button>
        <Logo />
        <nav className="modes" aria-label="模式">
          <NavLink to="/" end className={`mode${mode === 'overview' ? ' active' : ''}`}>
            <IconHome size={15} />
            總覽
          </NavLink>
          <ChapterSwitch chapterId={chapterId} mode={mode} />
          {(Object.keys(MODE_LABEL) as Mode[]).map((m) => {
            const to = chapterPath(chapterId, m)
            if (!to)
              return (
                <span key={m} className="mode off" title={`這一章沒有${MODE_LABEL[m]}`} aria-disabled="true">
                  {MODE_ICON[m]}
                  {MODE_LABEL[m]}
                </span>
              )
            return (
              <Link key={m} to={to} className={`mode${mode === m ? ' active' : ''}`}>
                {MODE_ICON[m]}
                {MODE_LABEL[m]}
              </Link>
            )
          })}
        </nav>
        <div className="top-right">{title ? <b className="top-title">{title}</b> : <span className="top-note">面試前的工程知識 · 3D 互動課程</span>}</div>
      </header>

      <div className="shell">
        <div className="side-wrap" id="side">
          <Sidebar mode={mode} activeId={activeId} chapterId={chapterId} side={side} />
        </div>
        {side.drawer && <button type="button" className="side-scrim" aria-label="收起目錄" onClick={side.hide} />}
        <main className={`content ${layout}`}>{children}</main>
      </div>
    </div>
  )
}
