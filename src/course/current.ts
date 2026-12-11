import { useSyncExternalStore } from 'react'
import { COURSE, findItem } from './registry'
import type { Chapter, Mode } from './registry'

/**
 * 「目前的課程」：使用者選定的章節，以及在這個章節裡、每個模式最後看的是哪一項。
 *
 * 頂列的「學習／實驗室／速查表」都依這裡決定要開哪一頁——
 * 選了「05 AI 應用」之後，不管切到哪個分頁，都停在 05 這一章，
 * 而且回到「學習」時，會接著上次看到的那一課。存在 localStorage，重新整理也記得。
 */

const KEY = 'interview-knowledge-current-v1'

const MODES: Mode[] = ['learn', 'lab', 'notes']

interface CurrentState {
  /** 目前選定的章節 id */
  chapter: string | null
  /** 每一章、每個模式最後看的項目 id */
  last: Record<string, Partial<Record<Mode, string>>>
}

/** 所有章節（依順序；同一章在三個模式裡共用 id） */
export const CHAPTERS: Chapter[] = (() => {
  const seen = new Map<string, Chapter>()
  for (const m of MODES) for (const c of COURSE[m]) if (!seen.has(c.id)) seen.set(c.id, { ...c, items: [] })
  return [...seen.values()].sort((a, b) => a.no.localeCompare(b.no))
})()

export function chapterById(id: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.id === id)
}

// 要在 CHAPTERS 之後才讀：load() 會用 chapterById 檢查存起來的章節還在不在
let state: CurrentState = load()
const listeners = new Set<() => void>()

function load(): CurrentState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const v = JSON.parse(raw) as Partial<CurrentState>
      return {
        chapter: typeof v.chapter === 'string' && chapterById(v.chapter) ? v.chapter : null,
        last: v.last && typeof v.last === 'object' ? v.last : {},
      }
    }
  } catch {
    /* 讀不到就從頭開始 */
  }
  return { chapter: null, last: {} }
}

function commit(next: CurrentState) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* 存不了就只留在記憶體 */
  }
  listeners.forEach((l) => l())
}

/** 這一章在某個模式下已上線的項目 */
export function chapterItems(chapterId: string, mode: Mode) {
  return COURSE[mode].find((c) => c.id === chapterId)?.items.filter((i) => i.path) ?? []
}

/** 打開了某一項：把它所在的章節設成「目前的課程」，並記住這個模式看到哪裡 */
export function rememberItem(id: string) {
  const f = findItem(id)
  if (!f) return
  const ch = f.chapter.id
  if (state.chapter === ch && state.last[ch]?.[f.mode] === id) return
  commit({ chapter: ch, last: { ...state.last, [ch]: { ...state.last[ch], [f.mode]: id } } })
}

/** 只切換章節（例如在總覽頁選了另一章） */
export function setChapter(id: string) {
  if (state.chapter === id || !chapterById(id)) return
  commit({ ...state, chapter: id })
}

/** 某一章在某個模式下要開哪一頁：上次看的那一項，沒有就從第一項開始；這一章沒有這個模式就回傳 null */
export function chapterPath(chapterId: string, mode: Mode): string | null {
  const items = chapterItems(chapterId, mode)
  const lastId = state.last[chapterId]?.[mode]
  return (items.find((i) => i.id === lastId) ?? items[0])?.path ?? null
}

/** 進到某一章時要開的頁面：優先用指定的模式，這一章沒有的話依 學習 → 實驗室 → 速查表 找 */
export function chapterEntry(chapterId: string, prefer: Mode = 'learn'): string {
  for (const m of [prefer, ...MODES.filter((x) => x !== prefer)]) {
    const p = chapterPath(chapterId, m)
    if (p) return p
  }
  return '/'
}

/** 目前的章節：沒選過就是第一章 */
export function currentChapterId(): string {
  return state.chapter ?? CHAPTERS[0].id
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useCurrent(): CurrentState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
}
