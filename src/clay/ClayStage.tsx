import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useInView } from '../components/ui'
import { PinProjector, PinProvider } from './pins'
import type { PinRegistry } from './pins'
import './clay.css'

/* ───────────── 拖曳平移、滾輪縮放（3D 舞台共用） ───────────── */

/** 從這些元素開始的拖曳不算「移動畫面」（按鈕、連結、輸入框…照常運作） */
export const NO_PAN = 'button, a, input, textarea, select, label, summary, iframe, [role="switch"], [contenteditable="true"], .no-pan'

/** 滾輪是不是應該留給裡面可以捲動的面板 */
export function wheelBelongsToInner(target: EventTarget | null, stage: HTMLElement, deltaY: number): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== stage; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY
    if (!/(auto|scroll)/.test(oy) || el.scrollHeight <= el.clientHeight + 1) continue
    if (deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true
  }
  return false
}

/** 舞台外面（整頁）能不能捲：能捲的話，滾輪要留給頁面，按住 Ctrl 才縮放 */
export function pageCanScroll(stage: HTMLElement): boolean {
  for (let el = stage.parentElement; el; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY
    if (/(auto|scroll)/.test(oy) && el.scrollHeight > el.clientHeight + 1) return true
  }
  return document.documentElement.scrollHeight > window.innerHeight + 1
}

/** 拖曳結束時，緊接著的那一次 click 不要觸發（避免拖完就點到 3D 物件） */
export function swallowNextClick(el: HTMLElement) {
  const block = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }
  el.addEventListener('click', block, { capture: true, once: true })
  window.setTimeout(() => el.removeEventListener('click', block, { capture: true }), 0)
}

/** 換算滾輪的捲動量（行 / 頁 → 像素） */
export function wheelPixels(e: WheelEvent): number {
  return e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1)
}

/** 鏡頭要「框住」的點：地面位置 + 半徑 + 高度 */
export interface FitPoint {
  x: number
  z: number
  r?: number
  h?: number
}

/** 舞台四周要留給介面元件（狀態格、圖例…）的空間，單位 px */
export interface StagePad {
  top: number
  right: number
  bottom: number
  left: number
}

interface PointerState {
  x: number
  y: number
  dragging: boolean
}

/** 使用者拖曳、縮放之後的視角（相對於「自動框住全部」的位置） */
interface ViewState {
  /** 平移量（3D 單位，螢幕平面上的左右 u／上下 v） */
  u: number
  v: number
  /** 縮放倍率（1 = 剛好框住全部） */
  z: number
  /** 這一刻鏡頭實際的 zoom（換算拖曳距離用） */
  zoomNow: number
}

const AZ = Math.PI / 4 // 等角視角：從 +x +z 方向看過去
const EL = 0.6 // 俯角（約 34°）
const DIST = 60
const MIN_VIEW_Z = 0.6
const MAX_VIEW_Z = 3

/**
 * 等角鏡頭：
 *  - 自動把 fit 裡的點框在可用範圍內（場景多了新角色會自動拉遠）
 *  - 滑鼠移動有輕微視差
 *  - 拖曳可以平移、滾輪可以縮放（view），雙擊回到原位
 */
function IsoRig({
  fit,
  pad,
  pointer,
  view,
  minZoom,
  maxZoom,
}: {
  fit: FitPoint[]
  pad: StagePad
  pointer: React.RefObject<PointerState>
  view: React.RefObject<ViewState>
  minZoom: number
  maxZoom: number
}) {
  const { camera, size } = useThree()
  const cur = useRef({ u: 0, v: 0, zoom: 60, az: 0, el: 0, ready: false })
  const t = useMemo(
    () => ({
      right: new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ)),
      up: new THREE.Vector3(-Math.sin(AZ) * Math.sin(EL), Math.cos(EL), -Math.cos(AZ) * Math.sin(EL)),
      look: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      base: new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)),
    }),
    [],
  )

  // 依要框住的點算出「目標中心」與「需要的範圍」
  const box = useMemo(() => {
    let umin = Infinity
    let umax = -Infinity
    let vmin = Infinity
    let vmax = -Infinity
    let depth = 0
    const p = new THREE.Vector3()
    const dir = t.base
    for (const f of fit) {
      const r = f.r ?? 1
      const h = f.h ?? 1.5
      p.set(f.x, 0, f.z)
      const u = p.dot(t.right)
      const v = p.dot(t.up)
      umin = Math.min(umin, u - r)
      umax = Math.max(umax, u + r)
      vmin = Math.min(vmin, v - r * Math.sin(EL))
      vmax = Math.max(vmax, v + h * Math.cos(EL) + r * Math.sin(EL))
      depth += p.dot(dir)
    }
    if (!isFinite(umin)) return { uc: 0, vc: 0, du: 10, dv: 8, depth: 0 }
    return {
      uc: (umin + umax) / 2,
      vc: (vmin + vmax) / 2,
      du: Math.max(2, umax - umin),
      dv: Math.max(2, vmax - vmin),
      depth: depth / fit.length,
    }
  }, [fit, t])

  useFrame((_, delta) => {
    const c = cur.current
    const ptr = pointer.current
    const vw = view.current
    const usableW = Math.max(120, size.width - pad.left - pad.right)
    const usableH = Math.max(120, size.height - pad.top - pad.bottom)
    const fitZoom = THREE.MathUtils.clamp(Math.min(usableW / box.du, usableH / box.dv), minZoom, maxZoom)
    // 平移不能把內容整個拖出畫面
    vw.u = THREE.MathUtils.clamp(vw.u, -(box.du / 2 + 1), box.du / 2 + 1)
    vw.v = THREE.MathUtils.clamp(vw.v, -(box.dv / 2 + 1), box.dv / 2 + 1)
    const zoomT = fitZoom * vw.z
    // 讓內容的中心落在「可用範圍」的中心（而不是整個畫布的中心），再加上使用者的平移
    const uT = box.uc - (pad.left - pad.right) / 2 / fitZoom + vw.u
    const vT = box.vc + (pad.top - pad.bottom) / 2 / fitZoom + vw.v

    if (!c.ready || ptr?.dragging) {
      // 拖曳中要跟手，不做緩動
      c.u = uT
      c.v = vT
      c.zoom = zoomT
      c.ready = true
    } else {
      const k = 1 - Math.exp(-delta * 7)
      c.u += (uT - c.u) * k
      c.v += (vT - c.v) * k
      c.zoom += (zoomT - c.zoom) * k
    }
    vw.zoomNow = c.zoom

    // 視差（拖曳時先停住，不然畫面會邊移動邊轉）
    if (ptr && !ptr.dragging) {
      const k2 = 1 - Math.exp(-delta * 6)
      c.az += (ptr.x * 0.045 - c.az) * k2
      c.el += (-ptr.y * 0.022 - c.el) * k2
    }

    const az = AZ + c.az
    const el = EL + c.el
    t.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    // 注視點：螢幕位置對齊 (u, v)，深度放在內容所在的那一層，轉動時才不會滑走
    t.look.set(0, 0, 0).addScaledVector(t.right, c.u).addScaledVector(t.up, c.v).addScaledVector(t.base, box.depth)

    camera.position.copy(t.look).addScaledVector(t.dir, DIST)
    camera.up.set(0, 1, 0)
    camera.lookAt(t.look)
    camera.zoom = c.zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  })
  return null
}

/** 地面上的等角格線 */
export function IsoGrid({ size = 36, step = 0.5, color = '#e6dccb' }: { size?: number; step?: number; color?: string }) {
  const geometry = useMemo(() => {
    const pts: number[] = []
    for (let i = -size; i <= size + 0.001; i += step) {
      pts.push(-size, 0, i, size, 0, i)
      pts.push(i, 0, -size, i, 0, size)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [size, step])
  return (
    <lineSegments geometry={geometry} position={[0, 0.004, 0]}>
      <lineBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} />
    </lineSegments>
  )
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.62} />
      <hemisphereLight args={['#ffffff', '#f1dfc8', 0.38]} />
      {/* 主光：左後上方 → 陰影落在物件的右前方 */}
      <directionalLight
        position={[-10, 14, 4]}
        intensity={1.35}
        color="#fff6e6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
      >
        <orthographicCamera attach="shadow-camera" args={[-16, 16, 16, -16, 1, 60]} />
      </directionalLight>
      {/* 補光：照亮面向鏡頭左側的那一面 */}
      <directionalLight position={[2, 7, 12]} intensity={0.85} color="#ffffff" />
      <Environment frames={1} resolution={128} environmentIntensity={0.28}>
        <color attach="background" args={['#f3ece0']} />
        <Lightformer form="rect" intensity={2.2} color="#ffffff" scale={[12, 12, 1]} position={[0, 9, 2]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#fff1dc" scale={[8, 8, 1]} position={[-7, 3, 5]} rotation={[0, Math.PI / 3, 0]} />
      </Environment>
    </>
  )
}

function Floor() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <shadowMaterial transparent opacity={0.13} color="#5a442c" />
      </mesh>
      <ContactShadows position={[0, 0.012, 0]} scale={34} far={5} blur={2.4} opacity={0.3} color="#5a442c" resolution={1024} />
      <IsoGrid />
    </>
  )
}

interface ClayStageProps {
  fit: FitPoint[]
  pad?: Partial<StagePad>
  registry: PinRegistry
  /** 3D 內容（放在 Canvas 裡） */
  children: ReactNode
  /** DOM 內容：Pin 標籤、狀態格、圖例… */
  overlay?: ReactNode
  minZoom?: number
  maxZoom?: number
  ariaLabel?: string
  className?: string
}

const DEFAULT_PAD: StagePad = { top: 70, right: 40, bottom: 56, left: 40 }

export function ClayStage({
  fit,
  pad,
  registry,
  children,
  overlay,
  // 下限要夠低：舞台再矮，也要把全部的東西框進來（不夠看再用滾輪放大）
  minZoom = 12,
  maxZoom = 84,
  ariaLabel,
  className,
}: ClayStageProps) {
  const [ref, inView] = useInView<HTMLDivElement>('120px')
  const pointer = useRef<PointerState>({ x: 0, y: 0, dragging: false })
  const view = useRef<ViewState>({ u: 0, v: 0, z: 1, zoomNow: 60 })
  const [moved, setMoved] = useState(false)
  const movedRef = useRef(false)
  const [ctrlHint, setCtrlHint] = useState(0)
  const fullPad = useMemo(() => ({ ...DEFAULT_PAD, ...pad }), [pad])

  const markMoved = (on: boolean) => {
    if (movedRef.current === on) return
    movedRef.current = on
    setMoved(on)
  }
  const resetView = () => {
    const vw = view.current
    vw.u = 0
    vw.v = 0
    vw.z = 1
    markMoved(false)
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const p = pointer.current
    p.x = ((e.clientX - r.left) / r.width) * 2 - 1
    p.y = ((e.clientY - r.top) / r.height) * 2 - 1
  }
  // 拖曳平移：用 window 層級的監聽，不搶走指標事件，
  // 這樣 3D 物件的點擊（onClick）才不會被吃掉。
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType === 'touch') return
    if ((e.target as HTMLElement).closest(NO_PAN)) return
    const el = e.currentTarget
    const p = pointer.current
    let lastX = e.clientX
    let lastY = e.clientY
    let travel = 0
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - lastX
      const dy = ev.clientY - lastY
      lastX = ev.clientX
      lastY = ev.clientY
      travel += Math.abs(dx) + Math.abs(dy)
      if (travel < 5) return
      if (!p.dragging) {
        p.dragging = true
        el.classList.add('dragging')
      }
      const vw = view.current
      vw.u -= dx / vw.zoomNow
      vw.v += dy / vw.zoomNow
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!p.dragging) return
      p.dragging = false
      el.classList.remove('dragging')
      swallowNextClick(el)
      markMoved(true)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  const onLeave = () => {
    const p = pointer.current
    p.x = 0
    p.y = 0
  }

  // 滾輪縮放（以滑鼠所在的位置為中心）。要用原生監聽才能 preventDefault。
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (wheelBelongsToInner(e.target, el, e.deltaY)) return
      if (!e.ctrlKey && !e.metaKey && pageCanScroll(el)) {
        setCtrlHint((n) => n + 1)
        return
      }
      e.preventDefault()
      const vw = view.current
      const z2 = THREE.MathUtils.clamp(vw.z * Math.exp(-wheelPixels(e) * 0.0016), MIN_VIEW_Z, MAX_VIEW_Z)
      if (z2 === vw.z) return
      const r = el.getBoundingClientRect()
      const mx = e.clientX - r.left - r.width / 2
      const my = e.clientY - r.top - r.height / 2
      const zoom2 = vw.zoomNow * (z2 / vw.z)
      // 讓滑鼠底下那一點在縮放前後保持不動
      vw.u += mx * (1 / vw.zoomNow - 1 / zoom2)
      vw.v -= my * (1 / vw.zoomNow - 1 / zoom2)
      vw.z = z2
      markMoved(true)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref])

  useEffect(() => {
    if (!ctrlHint) return
    const t = window.setTimeout(() => setCtrlHint(0), 1600)
    return () => window.clearTimeout(t)
  }, [ctrlHint])

  return (
    <div
      ref={ref}
      className={`clay-stage${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={ariaLabel}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onPointerLeave={onLeave}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest(NO_PAN)) resetView()
      }}
    >
      <Canvas
        orthographic
        flat
        shadows="percentage"
        dpr={[1, 2]}
        frameloop={inView ? 'always' : 'never'}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [30, 30, 30], zoom: 60, near: -200, far: 400 }}
        fallback={<div className="clay-fallback">這個區塊需要 WebGL 才能顯示 3D 動畫。</div>}
      >
        <Suspense fallback={null}>
          <IsoRig fit={fit} pad={fullPad} pointer={pointer} view={view} minZoom={minZoom} maxZoom={maxZoom} />
          <Lights />
          <Floor />
          {children}
          <PinProjector registry={registry} />
        </Suspense>
      </Canvas>
      <PinProvider registry={registry}>
        <div className="clay-overlay">{overlay}</div>
      </PinProvider>
      <div className="view-ctl" aria-live="polite">
        {ctrlHint > 0 ? (
          <span className="view-hint">按住 Ctrl 再滾動滾輪可以縮放</span>
        ) : moved ? (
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
    </div>
  )
}
