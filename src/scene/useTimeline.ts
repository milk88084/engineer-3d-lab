import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'

/**
 * 場景時間軸。
 *
 * 場景（視窗裡顯示什麼、封包何時出發）是「時間的函式」：畫面在 render 時用 at(秒數)
 * 問「現在過了這個時間點了嗎？」。at() 同時會把那個時間點登記成 cue，
 * 時間跨過 cue 的那一刻自動 re-render——所以劇本只要寫條件，不必自己管計時器。
 */
export interface Timeline {
  /** 目前經過的秒數（每個 frame 更新，不會觸發 re-render；給 3D 動畫讀） */
  time: RefObject<number>
  /** 時間是否已經過了 sec */
  at: (sec: number) => boolean
  /** 打字效果：從 start 秒開始，每秒 cps 個字，回傳目前該顯示的部分 */
  typed: (text: string, start: number, cps?: number) => string
}

interface Core extends Timeline {
  /** 歸零並重新開始 */
  reset: () => void
  /** 暫停 / 繼續（暫停時時間不前進） */
  setRunning: (v: boolean) => void
}

function useTimelineCore(active: boolean, startRunning = true): Core {
  const time = useRef(0)
  const cues = useRef(new Set<number>())
  const running = useRef(startRunning)
  const [, setTick] = useState(0)

  useEffect(() => {
    if (!active) return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (running.current) {
        const prev = time.current
        const cur = prev + dt
        time.current = cur
        let crossed = false
        for (const c of cues.current) {
          if (prev < c && c <= cur) {
            crossed = true
            break
          }
        }
        if (crossed) setTick((n) => n + 1)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active])

  // 開發時的輔助：在 console 輸入 __simSeek(秒數) 可以直接跳到這一幕的某個時間點；
  // __simSeek(秒數, true) 會停在那一刻不往下播（檢查畫面用），換幕或再呼叫一次就恢復
  const held = useRef(false)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __simSeek?: (sec: number, hold?: boolean) => void }
    w.__simSeek = (sec: number, hold = false) => {
      time.current = sec
      if (hold) {
        held.current = true
        running.current = false
      } else if (held.current) {
        held.current = false
        running.current = true
      }
      setTick((n) => n + 1)
    }
    return () => {
      delete w.__simSeek
    }
  }, [])

  const at = useCallback((sec: number) => {
    cues.current.add(sec)
    return time.current >= sec
  }, [])

  const typed = useCallback((text: string, start: number, cps = 16) => {
    const chars = Array.from(text)
    const n = Math.floor((time.current - start) * cps)
    if (n < chars.length) cues.current.add(start + (Math.max(0, n) + 1) / cps)
    if (n <= 0) return ''
    return n >= chars.length ? text : chars.slice(0, n).join('')
  }, [])

  const reset = useCallback(() => {
    time.current = 0
    cues.current.clear()
    if (held.current) {
      held.current = false
      running.current = true
    }
    setTick((n) => n + 1)
  }, [])

  const setRunning = useCallback((v: boolean) => {
    running.current = v
  }, [])

  return useMemo(() => ({ time, at, typed, reset, setRunning }), [at, typed, reset, setRunning])
}

/* ───────── 課程用：一幕一幕的時鐘 ───────── */

export interface BeatTiming {
  /** 這一幕的動畫長度（秒） */
  duration: number
  /** 自動播放時，播完後停多久再換下一幕（秒） */
  hold?: number
}

export interface BeatClock extends Timeline {
  index: number
  count: number
  /** 這一幕的動畫是否播完 */
  done: boolean
  /** 是否自動播放下一幕 */
  auto: boolean
  go: (i: number) => void
  next: () => void
  prev: () => void
  replay: () => void
  toggleAuto: () => void
}

const DEFAULT_HOLD = 3

export function useBeatClock(beats: BeatTiming[], active = true): BeatClock {
  const core = useTimelineCore(active)
  const count = beats.length
  const [index, setIndex] = useState(0)
  const [auto, setAuto] = useState(false)
  const live = useRef({ index, count, auto, beats })
  live.current = { index, count, auto, beats }

  const go = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(live.current.count - 1, i))
      live.current.index = n
      core.reset()
      setIndex(n)
    },
    [core],
  )

  const beat = beats[index]
  const done = core.at(beat.duration)
  const holdOver = auto && core.at(beat.duration + (beat.hold ?? DEFAULT_HOLD))

  // 自動播放：這一幕播完、停一下之後換下一幕
  useEffect(() => {
    if (!holdOver) return
    if (index < count - 1) go(index + 1)
    else setAuto(false)
  }, [holdOver, index, count, go])

  const next = useCallback(() => go(live.current.index + 1), [go])
  const prev = useCallback(() => go(live.current.index - 1), [go])
  const replay = useCallback(() => go(live.current.index), [go])
  const toggleAuto = useCallback(() => {
    const s = live.current
    const turnOn = !s.auto
    // 已經停在最後一幕的結尾 → 從頭播
    const last = s.index >= s.count - 1 && core.time.current >= (s.beats[s.index]?.duration ?? 0)
    if (turnOn && last) go(0)
    setAuto(turnOn)
  }, [go, core])

  return { time: core.time, at: core.at, typed: core.typed, index, count, done, auto, go, next, prev, replay, toggleAuto }
}

/* ───────── 實驗室用：按下按鈕才開始跑的時間軸 ───────── */

export interface RunClock extends Timeline {
  /** 第幾次執行（0 = 還沒按過） */
  run: number
  /** 從頭開始跑 */
  start: () => void
  /** 回到還沒開始的狀態 */
  clear: () => void
}

export function useRunClock(): RunClock {
  const core = useTimelineCore(true, false)
  const [run, setRun] = useState(0)

  const start = useCallback(() => {
    core.reset()
    core.setRunning(true)
    setRun((n) => n + 1)
  }, [core])

  const clear = useCallback(() => {
    core.setRunning(false)
    core.reset()
    setRun(0)
  }, [core])

  return { time: core.time, at: core.at, typed: core.typed, run, start, clear }
}
