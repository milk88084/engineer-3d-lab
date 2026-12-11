import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'
import { NO_PAN, swallowNextClick, wheelBelongsToInner, wheelPixels } from '../clay/ClayStage'
import type { TokenKind } from '../clay/palette'
import { Pin, PinProvider, createPinRegistry } from '../clay/pins'
import { useInView } from '../components/ui'
import { BASE_ZOOM, NODE_TRIM, SceneCanvas } from './SceneCanvas'
import type { CanvasFlow, CanvasLink, CanvasNode, NodeKind, NodeTone, SceneView } from './SceneCanvas'
import './scene.css'

/* ═══════════════════════════════════════════════════════════════
   Scene：教學舞台。

     左欄            中欄               右欄
   ┌──────────┐   （黏土 3D）      ┌──────────┐
   │ 真實樣子的 │    伺服器          │ 伺服器裡面 │
   │ 瀏覽器視窗 │ ⇄  資料庫    ⇄    │ 的程式、   │
   │           │    攻擊者的主機    │ 資料表、   │
   └──────────┘                    │ 終端機     │
                                   └──────────┘

   視窗是真的 DOM（字永遠清楚），伺服器和封包是 3D，鋪在視窗底下。
   整個舞台以「設計尺寸」排版後再等比例縮放去填滿可用空間，
   所以不管螢幕多大，畫面比例都一樣、東西不會互相遮住。
   ═══════════════════════════════════════════════════════════════ */

/** 設計尺寸（舞台最少要有這麼大的排版空間） */
export const DESIGN_W = 1240
export const DESIGN_H = 430
const NARROW = 900

export interface SceneNode {
  id: string
  kind: NodeKind
  name: string
  /** 在中欄裡的位置（0~1） */
  at: [number, number]
  /** 點擊時顯示的一句話 */
  info?: string
  show?: boolean
  tone?: NodeTone
  busy?: boolean
  badge?: { text: string; tone: 'pink' | 'yellow' | 'green' | 'lav' | 'blue' } | null
}

export interface SceneFlow {
  id: string
  /** 出發 / 抵達的定位點：節點 id，或視窗上的連接埠名稱 */
  from: string
  to: string
  token: TokenKind
  label?: string
  /** 出發 / 抵達時間（秒） */
  start: number
  end: number
}

export interface CursorSpec {
  /** 要移到哪個元素上（元素上的 data-cur） */
  to: string
  /** true 的那一刻會「按下去」 */
  press?: boolean
  hide?: boolean
  /** 落點在元素內的相對位置（預設 0.5, 0.6） */
  dx?: number
  dy?: number
}

export interface SceneProps {
  /** 目前這一幕的 id（用來區分不同幕的封包、收起說明卡） */
  sceneKey: string
  left: ReactNode
  right: ReactNode
  /** 三欄的寬度比例 */
  cols?: [number, number, number]
  nodes: SceneNode[]
  flows?: SceneFlow[]
  links?: CanvasLink[]
  time: RefObject<number>
  cursor?: CursorSpec | null
  /** 疊在舞台最上層（設計座標）的內容 */
  overlay?: ReactNode
  ariaLabel?: string
}

const NODE_ICON: Record<NodeKind, ReactNode> = {
  server: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <rect x="3.5" y="4" width="17" height="6.500" rx="1.600" />
      <rect x="3.5" y="13.500" width="17" height="6.500" rx="1.600" />
    </svg>
  ),
  evil: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5 3l3.500 4.500h7L19 3l1 7.500c0 6-3.500 10.500-8 10.500s-8-4.500-8-10.500z" />
    </svg>
  ),
  database: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3" />
    </svg>
  ),
  shield: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <path d="M12 3l7.500 3v5.500c0 4.600-3 8.300-7.500 9.500-4.500-1.200-7.500-4.900-7.500-9.500V6z" />
    </svg>
  ),
  gpu: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
    </svg>
  ),
  dns: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6" />
    </svg>
  ),
  cache: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 12h16M10 8h4M10 16h4" />
    </svg>
  ),
  loop: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11a8 8 0 0 0-14.500-4M4 5v4h4M4 13a8 8 0 0 0 14.500 4M20 19v-4h-4" />
    </svg>
  ),
  timer: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13" r="7.500" />
      <path d="M12 9v4l2.500 2M9 2.500h6" />
    </svg>
  ),
  bot: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 4v4M9 13v1M15 13v1" />
    </svg>
  ),
  doc: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6" />
    </svg>
  ),
  sheet: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 10h16M4 15h16M10 4v16" />
    </svg>
  ),
  key: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="14" r="4.500" />
      <path d="M11.500 11L20 3M16.500 6.500l2.500 2.500" />
    </svg>
  ),
  person: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.500 21a7.500 7.500 0 0 1 15 0" />
    </svg>
  ),
  cloud: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 18.500h10a4 4 0 0 0 .600-7.950A5.500 5.500 0 0 0 6.900 9.600 4.500 4.500 0 0 0 7 18.500z" />
    </svg>
  ),
}

/* ───────── 會自己移動、點擊的游標 ───────── */

function Cursor({ rootRef, scale, spec, layoutKey }: { rootRef: RefObject<HTMLDivElement | null>; scale: number; spec: CursorSpec | null; layoutKey: string }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [press, setPress] = useState(0)
  const to = spec?.to
  const dx = spec?.dx ?? 0.5
  const dy = spec?.dy ?? 0.6

  useEffect(() => {
    if (!to) return
    let raf = 0
    const t0 = performance.now()
    // 目標所在的視窗可能還在轉場移動中，所以追蹤一小段時間
    const seek = () => {
      const root = rootRef.current
      const el = root?.querySelector<HTMLElement>(`[data-cur="${to}"]`)
      if (root && el) {
        const r = el.getBoundingClientRect()
        const rr = root.getBoundingClientRect()
        // 實際的縮放倍率（含使用者的縮放）＝畫面上的寬 ÷ 排版寬
        const k = root.offsetWidth ? rr.width / root.offsetWidth : scale
        const x = (r.left - rr.left + r.width * dx) / k
        const y = (r.top - rr.top + r.height * dy) / k
        setPos((p) => (p && Math.abs(p.x - x) < 0.6 && Math.abs(p.y - y) < 0.6 ? p : { x, y }))
      }
      if (performance.now() - t0 < 900) raf = requestAnimationFrame(seek)
    }
    seek()
    return () => cancelAnimationFrame(raf)
  }, [to, dx, dy, scale, rootRef, layoutKey])

  const pressed = !!spec?.press
  useEffect(() => {
    if (pressed) setPress((n) => n + 1)
  }, [pressed, to])

  if (!pos) return null
  return (
    <div className={`cur${!spec || spec.hide ? ' hide' : ''}`} style={{ transform: `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px)` }} aria-hidden="true">
      {press > 0 && <i className="cur-ripple" key={press} />}
      <svg className={press > 0 ? 'cur-arrow pressed' : 'cur-arrow'} key={`a${press}`} width="22" height="24" viewBox="0 0 22 24">
        <path d="M3 2l15 11.500-6.800.800 3.900 7.200-2.900 1.500-3.800-7.300L3 20.500z" fill="#1d1b18" stroke="#fffdf8" strokeWidth="1.600" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

/* ───────── 左欄：前後疊放的視窗（第一個在最前面） ───────── */

export interface StackItem {
  id: string
  node: ReactNode
}

export function Stack({ items }: { items: StackItem[] }) {
  // DOM 順序固定（依 id 排），前後只用樣式切換，視窗才不會被重建
  const ordered = [...items].sort((a, b) => (a.id < b.id ? -1 : 1))
  return (
    <>
      {ordered.map((it) => {
        const depth = items.findIndex((x) => x.id === it.id)
        return (
          <div key={it.id} className="slot" data-depth={Math.min(depth, 2)} style={{ zIndex: 10 - depth }}>
            {it.node}
          </div>
        )
      })}
    </>
  )
}

/* ───────── 右欄：由上往下排的面板 ───────── */

export interface ColumnItem {
  id: string
  node: ReactNode
  /** 相對高度（預設 1） */
  grow?: number
}

export function Column({ items }: { items: ColumnItem[] }) {
  const ordered = [...items].sort((a, b) => (a.id < b.id ? -1 : 1))
  return (
    <div className="colstack">
      {ordered.map((it) => {
        const index = items.findIndex((x) => x.id === it.id)
        return (
          <div key={it.id} className="colstack-item" style={{ order: index, flexGrow: it.grow ?? 1 }}>
            {it.node}
          </div>
        )
      })}
    </div>
  )
}

/* ───────── 舞台 ───────── */

const MIN_VIEW_Z = 0.7
const MAX_VIEW_Z = 2.6

/** 舞台要怎麼放進可用的空間。
 *  寬度可以加寬（三欄跟著變寬），但高度固定是設計高度 430：課程的捲動位置、標註泡泡都是照這個高度排的，
 *  往下拉長的話，貼著底部定位的泡泡就會離開它指的東西。多出來的高度上下置中。 */
function fitStage(w: number, h: number) {
  const narrow = w > 0 && w < NARROW
  if (narrow || w === 0) return { narrow, scale: 1, dw: 0, dh: 0, homeY: 0 }
  const scale = Math.max(0.55, Math.min(1.7, w / DESIGN_W, h / DESIGN_H))
  const dh = Math.min(h / scale, DESIGN_H)
  return { narrow, scale, dw: w / scale, dh, homeY: Math.max(0, (h - dh * scale) / 2) }
}

/** 原位：上下置中的位移也算在視角裡，拖曳、縮放、3D 鏡頭的換算都不用另外處理 */
const homeOf = (homeY: number): SceneView => ({ x: 0, y: homeY, z: 1 })

export function Scene({ sceneKey, left, right, cols = [0.5, 0.17, 0.33], nodes, flows = [], links = [], time, cursor = null, overlay, ariaLabel }: SceneProps) {
  const [stageRef, inView] = useInView<HTMLDivElement>('160px')
  const rootRef = useRef<HTMLDivElement | null>(null)
  const version = useRef(0)
  const registry = useMemo(() => createPinRegistry(), [])
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [hovered, setHovered] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  /* 使用者拖曳 / 縮放後的視角：整個舞台（視窗 + 3D）一起平移、縮放。
     拖曳時直接改 DOM 的 transform，不經過 React 重新 render。 */
  const view = useRef<SceneView>(homeOf(0))
  const [moved, setMoved] = useState(false)
  const movedRef = useRef(false)
  const live = useRef({ scale: 1, w: 0, h: 0, narrow: false, homeY: 0 })
  const tween = useRef(0)

  const markMoved = useCallback((on: boolean) => {
    if (movedRef.current === on) return
    movedRef.current = on
    setMoved(on)
  }, [])

  const applyView = useCallback(() => {
    const root = rootRef.current
    const stage = stageRef.current
    if (!root || !stage || live.current.narrow) return
    const v = view.current
    const s = live.current.scale * v.z
    root.style.transform = `translate(${v.x}px, ${v.y}px) scale(${s})`
    stage.style.setProperty('--s', String(s))
  }, [stageRef])

  /** 不能把整個舞台拖出畫面：至少留三成在裡面 */
  const clampView = useCallback(() => {
    const v = view.current
    const { w, h } = live.current
    v.x = Math.min(w * 0.7, Math.max(w * 0.3 - w * v.z, v.x))
    v.y = Math.min(h * 0.7, Math.max(h * 0.3 - h * v.z, v.y))
  }, [])

  const resetView = useCallback(() => {
    cancelAnimationFrame(tween.current)
    const from = { ...view.current }
    const to = homeOf(live.current.homeY)
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 380)
      const e = 1 - Math.pow(1 - k, 3)
      view.current = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z + (to.z - from.z) * e }
      applyView()
      if (k < 1) tween.current = requestAnimationFrame(step)
    }
    tween.current = requestAnimationFrame(step)
    markMoved(false)
  }, [applyView, markMoved])

  useEffect(() => () => cancelAnimationFrame(tween.current), [])

  const measured = useRef({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (measured.current.w === w && measured.current.h === h) return
      measured.current = { w, h }
      // 舞台大小變了（視窗縮放、收合目錄）→ 視角回到原位
      cancelAnimationFrame(tween.current)
      view.current = homeOf(fitStage(w, h).homeY)
      markMoved(false)
      setBox({ w, h })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [stageRef, markMoved])

  // 每次 render 之後，請 3D 層重新找一次定位點
  useLayoutEffect(() => {
    version.current++
  })

  useEffect(() => setPicked(null), [sceneKey])
  useEffect(() => {
    if (!picked) return
    const t = window.setTimeout(() => setPicked(null), 4500)
    return () => window.clearTimeout(t)
  }, [picked])

  const { narrow, scale, dw, dh, homeY } = fitStage(box.w, box.h)
  live.current = { scale, w: box.w, h: box.h, narrow, homeY }
  const v = view.current
  const rootStyle: CSSProperties = narrow
    ? {}
    : {
        width: dw,
        height: dh,
        transform: `translate(${v.x}px, ${v.y}px) scale(${scale * v.z})`,
        gridTemplateColumns: `${cols[0]}fr ${cols[1]}fr ${cols[2]}fr`,
      }

  // 拖曳平移：超過 5px 才算拖曳，所以點擊照常運作
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (narrow || e.button !== 0 || e.pointerType === 'touch') return
    if ((e.target as HTMLElement).closest(NO_PAN)) return
    const stage = e.currentTarget
    cancelAnimationFrame(tween.current)
    const v0 = { ...view.current }
    const sx = e.clientX
    const sy = e.clientY
    let on = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx
      const dy = ev.clientY - sy
      if (!on) {
        if (Math.abs(dx) + Math.abs(dy) < 5) return
        on = true
        stage.classList.add('panning')
        window.getSelection()?.removeAllRanges()
      }
      view.current.x = v0.x + dx
      view.current.y = v0.y + dy
      clampView()
      applyView()
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!on) return
      stage.classList.remove('panning')
      swallowNextClick(stage)
      markMoved(true)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  // 滾輪縮放（以滑鼠所在的位置為中心）
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const onWheel = (e: WheelEvent) => {
      if (live.current.narrow || wheelBelongsToInner(e.target, stage, e.deltaY)) return
      e.preventDefault()
      cancelAnimationFrame(tween.current)
      const v = view.current
      const z2 = Math.min(MAX_VIEW_Z, Math.max(MIN_VIEW_Z, v.z * Math.exp(-wheelPixels(e) * 0.0016)))
      if (z2 === v.z) return
      const r = stage.getBoundingClientRect()
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      v.x = mx - (mx - v.x) * (z2 / v.z)
      v.y = my - (my - v.y) * (z2 / v.z)
      v.z = z2
      clampView()
      applyView()
      markMoved(true)
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [stageRef, applyView, clampView, markMoved])

  const canvasNodes = useMemo<CanvasNode[]>(
    () => nodes.map((n) => ({ id: n.id, kind: n.kind, show: n.show !== false, tone: n.tone ?? 'idle', busy: !!n.busy })),
    [nodes],
  )
  const canvasFlows = useMemo<CanvasFlow[]>(
    () => flows.map((f) => ({ key: `${sceneKey}:${f.id}`, from: f.from, to: f.to, token: f.token, start: f.start, end: f.end })),
    [flows, sceneKey],
  )

  return (
    <div
      ref={stageRef}
      className={`scene${narrow ? ' narrow' : ''}${hovered ? ' hovering' : ''}`}
      style={{ '--s': scale * v.z } as CSSProperties}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        if (!narrow && !(e.target as HTMLElement).closest(NO_PAN)) resetView()
      }}
    >
      <div className="scene-canvas">
        {box.w > 0 && (
          <SceneCanvas
            rootRef={rootRef}
            version={version}
            view={view}
            zoom={BASE_ZOOM * scale}
            nodes={canvasNodes}
            flows={canvasFlows}
            links={links}
            time={time}
            registry={registry}
            active={inView}
            hovered={hovered}
            onHover={setHovered}
            onPick={(id) => setPicked((cur) => (cur === id ? null : id))}
          />
        )}
      </div>

      <div className="scene-root" ref={rootRef} style={rootStyle}>
        <div className="lane lane-left">{left}</div>

        <div className="lane lane-mid">
          {nodes.map((n) => {
            const shown = n.show !== false
            const style: CSSProperties = narrow
              ? { left: `${(0.14 + n.at[1] * 0.72) * 100}%`, top: '60%' }
              : { left: `${n.at[0] * 100}%`, top: `${n.at[1] * 100}%` }
            return (
              <div key={n.id} className={`node-anchor n-${n.kind}${shown ? '' : ' off'}`} data-anchor={n.id} data-trim={NODE_TRIM[n.kind]} style={style}>
                {n.name && (
                  <span className={`node-name${hovered === n.id ? ' hot' : ''}`}>
                    {NODE_ICON[n.kind]}
                    {n.name}
                  </span>
                )}
                {shown && n.badge && (
                  <span className={`node-badge pill ${n.badge.tone}`} key={n.badge.text}>
                    {n.badge.text}
                  </span>
                )}
                {shown && picked === n.id && n.info && <span className="node-info">{n.info}</span>}
              </div>
            )
          })}
        </div>

        <div className="lane lane-right">{right}</div>

        {overlay}
        <Cursor rootRef={rootRef} scale={scale} spec={cursor} layoutKey={`${sceneKey}|${box.w}x${box.h}`} />
      </div>

      <PinProvider registry={registry}>
        <div className="scene-pins">
          {flows.map((f) =>
            f.label ? (
              <Pin key={`${sceneKey}:${f.id}`} id={`tok-${sceneKey}:${f.id}`} dynamic className={`pin-token ${f.token}`}>
                {f.label}
              </Pin>
            ) : null,
          )}
        </div>
      </PinProvider>

      {!narrow && (
        // 放在中欄（兩邊視窗之間）的上方，不會壓到視窗
        <div className="view-ctl" style={{ left: `${((cols[0] + cols[1] / 2) / (cols[0] + cols[1] + cols[2])) * 100}%` }}>
          {moved ? (
            <button type="button" className="view-reset" onClick={resetView} title="回到原本的視角（也可以在畫面上雙擊）">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 11a8 8 0 1 1 2.300 6.300M4 5v6h6" />
              </svg>
              回到原位
            </button>
          ) : (
            <span className="view-hint idle">拖曳移動 · 滾輪縮放</span>
          )}
        </div>
      )}
    </div>
  )
}
