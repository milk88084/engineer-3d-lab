import type { LogLine } from '../../real/ops'
import type { CodeRow } from '../../real/panels'
import type { Timeline } from '../../scene/useTimeline'

/** 把原始碼變成 CodeRow：active 是要標亮的行號（從 1 開始） */
export function codeRows(src: string[], active: number[] = [], marks: Record<number, CodeRow['marks']> = {}): CodeRow[] {
  return src.map((text, i) => ({ text, tone: active.includes(i + 1) ? 'active' : undefined, marks: marks[i + 1] }))
}

/** 依時間一則一則放出來（最後一則標成剛出現） */
export function reveal<T>(t: Timeline, list: [number, T][]): T[] {
  return list.filter(([s]) => t.at(s)).map(([, v]) => v)
}

/** log 依時間出現，最新的一行閃一下 */
export function logsAt(t: Timeline, list: [number, LogLine][]): LogLine[] {
  const shown = reveal(t, list)
  return shown.map((l, i) => (i === shown.length - 1 ? { ...l, fresh: true } : l))
}

/** 從 from 秒到 to 秒，每 step 秒更新一次的進度（0~1）；會登記重繪的時間點 */
export function progress(t: Timeline, from: number, to: number, step = 0.1): number {
  let p = 0
  for (let s = from; s <= to + 1e-6; s += step) if (t.at(s)) p = (s - from) / (to - from)
  return Math.min(1, p)
}
