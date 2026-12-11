import type { Timeline } from '../../scene/useTimeline'
import type { TalkMsg } from './kit'

/** 對話裡的一句：從 at 秒開始出現；type=true 的那句會一個字一個字打出來 */
export interface TalkLine {
  at: number
  who: TalkMsg['who']
  text: string
  tone?: TalkMsg['tone']
  type?: boolean
  /** 打字速度（每秒幾個字） */
  cps?: number
}

/** 依時間算出現在對話裡有哪幾句 */
export function talk(t: Timeline, lines: TalkLine[]): TalkMsg[] {
  return lines
    .filter((l) => t.at(l.at))
    .map((l) => {
      if (!l.type) return { who: l.who, text: l.text, tone: l.tone }
      const shown = t.typed(l.text, l.at, l.cps ?? 22)
      return { who: l.who, text: shown, tone: l.tone, typing: shown.length < l.text.length }
    })
}
