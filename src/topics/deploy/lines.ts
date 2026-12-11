import type { ReactNode } from 'react'
import type { CodeMark } from '../../components/CodeBlock'
import type { TermLine } from '../../real/panels'
import type { Timeline } from '../../scene/useTimeline'

/* 部署這一章的小工具：終端機的一行、標記、依時間放出一行一行 */

export const cmd = (text: string): TermLine => ({ text, kind: 'cmd' })
export const dim = (text: ReactNode): TermLine => ({ text, kind: 'dim' })
export const hit = (text: ReactNode): TermLine => ({ text, kind: 'hit' })
export const ok = (text: ReactNode): TermLine => ({ text, kind: 'ok' })
export const line = (text: ReactNode): TermLine => ({ text })

export const mark = (text: string, tone: CodeMark['tone']): CodeMark => ({ text, tone })

/** 依時間把東西一個一個放出來：[出現的秒數, 內容] */
export function reveal<T>(t: Timeline, list: [number, T][]): T[] {
  return list.filter(([s]) => t.at(s)).map(([, v]) => v)
}

/** 隨時間跳動的數字：[從第幾秒起, 顯示的值]，回傳目前該顯示的那一個 */
export function step<T>(t: Timeline, list: [number, T][]): T {
  let v = list[0][1]
  for (const [s, x] of list) if (t.at(s)) v = x
  return v
}
