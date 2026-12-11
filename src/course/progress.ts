import { useSyncExternalStore } from 'react'

/** 學習進度：存在 localStorage，側邊欄、課程總覽、進度條共用 */

const KEY = 'see-how-progress-v1'

interface ProgressState {
  /** 已完成的課程 / 實驗 id */
  done: string[]
}

let state: ProgressState = load()
const listeners = new Set<() => void>()

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressState>
      if (Array.isArray(parsed.done)) return { done: parsed.done.filter((x) => typeof x === 'string') }
    }
  } catch {
    /* 讀不到就當成全新開始 */
  }
  return { done: [] }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* 無法寫入（例如隱私模式）就只留在記憶體 */
  }
}

export function markDone(id: string) {
  if (state.done.includes(id)) return
  state = { done: [...state.done, id] }
  save()
  listeners.forEach((l) => l())
}

export function resetProgress() {
  state = { done: [] }
  save()
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
}
