import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { IconBook, IconChevron, IconDoc, IconFlask, IconFolder, IconGrid, IconLock, IconMap, IconSidebar } from '../components/icons'
import { COURSE, MODE_LABEL, TRACKED, findItem } from '../course/registry'
import type { Chapter, Mode } from '../course/registry'
import { useProgress } from '../course/progress'
import './shell.css'

export type ShellMode = Mode | 'map'

/** 切換模式時，盡量跳到「同一個章節」裡對應的內容 */
function modePath(target: Mode, activeId: string | undefined): string {
  const current = activeId ? findItem(activeId) : null
  const chapters = COURSE[target]
  const sameChapter = current ? chapters.find((c) => c.id === current.chapter.id) : undefined
  const pick = (c: Chapter | undefined) => c?.items.find((i) => i.path)?.path
  return pick(sameChapter) ?? chapters.map(pick).find(Boolean) ?? '/'
}

const MODE_ICON: Record<Mode, ReactNode> = {
  learn: <IconBook size={15} />,
  lab: <IconFlask size={15} />,
  notes: <IconGrid size={15} />,
}

/* ───────── 側邊欄的開合狀態 ─────────
   預設收起，把空間留給教學舞台。
   很寬的螢幕：打開後佔一欄，開合狀態會記住。
   一般寬度：打開時像抽屜一樣蓋在內容上面（不擠壓教學舞台），換頁後自動收起。 */

const SIDE_KEY = 'see-how-side-v2'
const WIDE_QUERY = '(min-width: 1700px)'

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

/** 預設收起：把空間留給教學內容，需要時再按「目錄」打開 */
function readPref(): boolean {
  try {
    return localStorage.getItem(SIDE_KEY) === 'open'
  } catch {
    return false
  }
}

function useSidebar() {
  const wide = useMedia(WIDE_QUERY)
  const [pref, setPref] = useState(readPref)
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()

  // 抽屜模式：換頁後自動收起
  useEffect(() => setDrawer(false), [pathname])

  const open = wide ? pref : drawer
  const toggle = useCallback(() => {
    if (wide) {
      setPref((v) => {
        try {
          localStorage.setItem(SIDE_KEY, v ? 'closed' : 'open')
        } catch {
          /* 存不了就只留在記憶體 */
        }
        return !v
      })
    } else setDrawer((v) => !v)
  }, [wide])
  const close = useCallback(() => setDrawer(false), [])
  return { wide, open, toggle, close }
}

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="看見原理：回到學習地圖">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.500l8.500 4.700v9.600L12 21.500l-8.500-4.700V7.200z" fill="#cfe3b2" stroke="#1d1b18" strokeWidth="1.500" strokeLinejoin="round" />
        <path d="M3.500 7.200L12 12l8.500-4.800M12 12v9.500" fill="none" stroke="#1d1b18" strokeWidth="1.500" strokeLinejoin="round" />
      </svg>
      <span>
        看見<mark>原理</mark>
      </span>
    </Link>
  )
}

function Sidebar({ mode, activeId }: { mode: ShellMode; activeId?: string }) {
  const listMode: Mode = mode === 'map' ? 'learn' : mode
  const chapters = COURSE[listMode]
  const { done } = useProgress()
  const active = activeId ? findItem(activeId) : null
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const readyCount = chapters.reduce((n, c) => n + c.items.filter((i) => i.path).length, 0)
  const doneTracked = TRACKED.filter((i) => done.includes(i.id)).length

  return (
    <aside className="side">
      <div className="side-head">
        <span className="side-head-title">
          <IconFolder size={17} color="#1d1b18" />
          {listMode === 'learn' ? '課程' : listMode === 'lab' ? '實驗' : '速查表'}
        </span>
        <span className="side-count">{readyCount} 項</span>
      </div>

      <nav className="side-tree" aria-label="課程列表">
        {chapters.map((c) => {
          const ready = c.items.filter((i) => i.path)
          const finished = ready.filter((i) => done.includes(i.id)).length
          const isClosed = closed[c.id] ?? false
          return (
            <div className="side-chapter" key={c.id}>
              <button
                type="button"
                className="side-chapter-row"
                aria-expanded={!isClosed}
                onClick={() => setClosed((s) => ({ ...s, [c.id]: !isClosed }))}
              >
                <IconChevron size={13} className={`side-chev${isClosed ? '' : ' open'}`} />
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
              {!isClosed && (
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
  crumb,
  title,
  children,
}: {
  mode: ShellMode
  /** 目前開啟的課程 / 實驗 / 速查表 id */
  activeId?: string
  /** cols：內容 + 右欄（地圖、速查表）；fill：整個區域都給教學舞台（課程、實驗室） */
  layout?: 'cols' | 'fill'
  /** 顯示在頂列右側的目前位置 */
  crumb?: string
  title?: string
  children: ReactNode
}) {
  const side = useSidebar()

  return (
    <div className={`app${side.open ? ' side-open' : ''}`}>
      <header className="topbar">
        <button
          type="button"
          className={`key sm side-toggle${side.open ? ' on' : ''}`}
          onClick={side.toggle}
          aria-expanded={side.open}
          aria-controls="side"
          title={side.open ? '收起目錄' : '打開目錄'}
        >
          <IconSidebar size={15} />
          <span>目錄</span>
        </button>
        <Logo />
        <nav className="modes" aria-label="模式">
          <NavLink to="/" end className={`mode${mode === 'map' ? ' active' : ''}`}>
            <IconMap size={15} />
            地圖
          </NavLink>
          {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
            <Link key={m} to={modePath(m, activeId)} className={`mode${mode === m ? ' active' : ''}`}>
              {MODE_ICON[m]}
              {MODE_LABEL[m]}
            </Link>
          ))}
        </nav>
        <div className="top-right">
          {title ? (
            <div className="top-title">
              {crumb && <span>{crumb}</span>}
              <b>{title}</b>
            </div>
          ) : (
            <span className="top-note">3D 工程知識實驗室</span>
          )}
        </div>
      </header>

      <div className="shell">
        <div className="side-wrap" id="side">
          <Sidebar mode={mode} activeId={activeId} />
        </div>
        {!side.wide && side.open && <button type="button" className="side-scrim" aria-label="收起目錄" onClick={side.close} />}
        <main className={`content ${layout}`}>{children}</main>
      </div>
    </div>
  )
}
