import { useCallback, useEffect, useRef, useState } from 'react'
import { buildSrcdoc } from './sandbox'
import type { SandboxConfig, SandboxEvent } from './sandbox'

export interface ExecResult {
  via: 'alert' | 'confirm' | 'prompt' | 'network' | 'manual'
  message?: string
  url?: string
  stolen?: string | null
  at: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface SandboxState {
  /** 目前這次提交，攻擊是否成功執行 */
  fired: boolean
  /** 擷取到的所有行為 */
  results: ExecResult[]
  /** 攻擊者那則留言在沙盒頁面上的位置（用來在外層標示它） */
  rect: Rect | null
}

const EMPTY: SandboxState = { fired: false, results: [], rect: null }
const BLANK: SandboxConfig = { input: null, sink: 'html', defended: false }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-2000, Math.min(4000, v)) : 0)

/**
 * 管理 XSS 實驗沙盒的 iframe。
 * 回傳 ref（掛到 <iframe>）、目前狀態，以及 run / reset 方法。
 *
 * 沙盒回報的訊息一律當成不可信的資料：只接受來自這個 iframe 的訊息，
 * 內容只取字串與數字，並且永遠用文字的方式顯示（不會被當成 HTML）。
 */
export function useXssSandbox() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [state, setState] = useState<SandboxState>(EMPTY)

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      const data = e.data as SandboxEvent | undefined
      if (!data || data.__xsslab !== true) return
      // 只接受來自我們這個 iframe 的訊息
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return

      if (data.kind === 'layout' && data.rect) {
        const r = data.rect
        const rect: Rect = { x: num(r.x), y: num(r.y), w: num(r.w), h: num(r.h) }
        setState((prev) => ({ ...prev, rect }))
        return
      }
      if (data.kind !== 'exec' || !data.detail) return
      const d = data.detail
      const via = (['alert', 'confirm', 'prompt', 'network', 'manual'] as const).find((v) => v === d.via)
      if (!via) return
      const result: ExecResult = {
        via,
        message: typeof d.message === 'string' ? d.message.slice(0, 400) : undefined,
        url: typeof d.url === 'string' ? d.url.slice(0, 400) : undefined,
        stolen: typeof d.stolen === 'string' ? d.stolen.slice(0, 100) : null,
        at: Date.now(),
      }
      setState((prev) => ({ ...prev, fired: true, results: [...prev.results, result].slice(-12) }))
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  /** 把這次的設定載入沙盒（真的執行） */
  const run = useCallback((cfg: SandboxConfig) => {
    setState(EMPTY)
    const iframe = iframeRef.current
    if (iframe) iframe.srcdoc = buildSrcdoc(cfg)
  }, [])

  /** 回到「還沒有人留言」的頁面 */
  const reset = useCallback(() => {
    setState(EMPTY)
    const iframe = iframeRef.current
    if (iframe) iframe.srcdoc = buildSrcdoc(BLANK)
  }, [])

  /** 只清掉紀錄，不重新載入頁面 */
  const clearResults = useCallback(() => setState((prev) => ({ ...prev, fired: false, results: [] })), [])

  return { iframeRef, state, run, reset, clearResults }
}
