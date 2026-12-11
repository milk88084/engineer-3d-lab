import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { IsoGrid } from '../clay/ClayStage'
import { CLAY, INK, TOKEN_COLOR } from '../clay/palette'
import type { TokenKind } from '../clay/palette'
import { Blob, BotHead, CacheBox, CloudPuff, Database, DnsBook, DocSheet, GpuCard, KeyProp, LoopRing, Pop, ServerBlock, ShieldProp, TimerClock, TokenMesh, useBounce } from '../clay/parts'
import type { Bouncer } from '../clay/parts'
import { PinProjector, pinEntry } from '../clay/pins'
import type { PinRegistry } from '../clay/pins'

/* ═══════════════════════════════════════════════════════════════
   場景的 3D 層：黏土伺服器、資料庫、封包。

   這一層鋪在整個舞台底下，上面疊著真實樣子的視窗（DOM）。
   3D 物件「放在哪裡」由 DOM 決定：舞台上任何帶有 data-anchor 的元素，
   每個 frame 都會被換算成地面座標。所以版面完全交給 CSS，
   伺服器會自動站在中間那一欄，封包會從視窗邊緣的連接埠飛出去。
   ═══════════════════════════════════════════════════════════════ */

/** 設計尺寸下，1 個 3D 單位 = 幾個像素 */
export const BASE_ZOOM = 50

const AZ = Math.PI / 4 // 等角視角
const EL = 0.6
const DIST = 60
const SIN_EL = Math.sin(EL)
const HALF = Math.SQRT1_2

export type NodeKind = 'server' | 'evil' | 'database' | 'shield' | 'gpu' | 'dns' | 'cache' | 'loop' | 'timer' | 'bot' | 'doc' | 'sheet' | 'key' | 'person' | 'cloud'
export type NodeTone = 'idle' | 'danger' | 'safe' | 'warn'

export interface CanvasNode {
  id: string
  kind: NodeKind
  show: boolean
  tone: NodeTone
  busy: boolean
}

export interface CanvasFlow {
  /** 需為唯一值（換幕時用它判斷是不是新的封包） */
  key: string
  from: string
  to: string
  token: TokenKind
  /** 出發 / 抵達的時間（秒） */
  start: number
  end: number
}

export interface CanvasLink {
  from: string
  to: string
  /** cable：網路連線；zoom：「這個面板是這台機器的內部」 */
  kind?: 'cable' | 'zoom'
}

interface Anchor {
  pos: THREE.Vector3
  el: Element
  /** 封包 / 連線要離中心多遠才開始畫（避免穿進模型裡） */
  trim: number
}
type AnchorMap = Map<string, Anchor>

/* ───────── 等角鏡頭（跟著使用者的平移、縮放） ───────── */

/** 使用者拖曳 / 縮放後的視角：DOM 那層是 translate(x, y) scale(縮放 × z)，原點在左上角 */
export interface SceneView {
  x: number
  y: number
  z: number
}

/** 這一個 frame 的鏡頭：zoom，以及注視點在螢幕平面上偏移了多少（3D 單位） */
interface CamState {
  zoom: number
  u: number
  v: number
}

const SCREEN_RIGHT = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ))
const SCREEN_UP = new THREE.Vector3(-Math.sin(AZ) * SIN_EL, Math.cos(EL), -Math.cos(AZ) * SIN_EL)
const VIEW_DIR = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), SIN_EL, Math.cos(AZ) * Math.cos(EL))

/**
 * 地面要跟著 DOM 一起移動：DOM 把設計座標的點 p 移到 (x, y) + p·z，
 * 所以鏡頭的 zoom 乘上 z，注視點往反方向偏移 (x + 中心·(z−1)) / zoom。
 */
function Rig({ zoom, view, cam }: { zoom: number; view: RefObject<SceneView>; cam: RefObject<CamState> }) {
  const look = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    const vw = view.current
    const z = zoom * vw.z
    const u = -(vw.x + (size.width / 2) * (vw.z - 1)) / z
    const v = (vw.y + (size.height / 2) * (vw.z - 1)) / z
    const c = cam.current
    if (c.zoom === z && c.u === u && c.v === v) return
    c.zoom = z
    c.u = u
    c.v = v
    look.set(0, 0, 0).addScaledVector(SCREEN_RIGHT, u).addScaledVector(SCREEN_UP, v)
    camera.position.copy(look).addScaledVector(VIEW_DIR, DIST)
    camera.up.set(0, 1, 0)
    camera.lookAt(look)
    camera.zoom = z
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }, -2)
  return null
}

/* ───────── 把 DOM 上的定位點換算成地面座標 ───────── */

function AnchorTracker({ rootRef, anchors, cam, version }: { rootRef: RefObject<HTMLElement | null>; anchors: AnchorMap; cam: RefObject<CamState>; version: RefObject<number> }) {
  const els = useRef<Element[]>([])
  const seen = useRef(-1)
  const frame = useRef(0)

  useFrame(({ gl, size }) => {
    const root = rootRef.current
    if (!root) return
    // 版面有變（React 重新 render）或每隔一小段時間，重新找一次定位點
    if (seen.current !== version.current || frame.current % 30 === 0) {
      seen.current = version.current
      els.current = Array.from(root.querySelectorAll('[data-anchor]'))
      const alive = new Set(els.current)
      for (const [id, a] of anchors) if (!alive.has(a.el)) anchors.delete(id)
    }
    frame.current++

    const cr = gl.domElement.getBoundingClientRect()
    const { zoom, u: du, v: dv } = cam.current
    if (!zoom) return
    for (const el of els.current) {
      if (!el.isConnected) continue
      const id = el.getAttribute('data-anchor')
      if (!id) continue
      const r = el.getBoundingClientRect()
      const u = (r.left + r.width / 2 - cr.left - size.width / 2) / zoom + du
      const v = (size.height / 2 - (r.top + r.height / 2 - cr.top)) / zoom + dv
      const k = v / SIN_EL
      let a = anchors.get(id)
      if (!a) {
        a = { pos: new THREE.Vector3(), el, trim: 0 }
        anchors.set(id, a)
      }
      a.el = el
      a.trim = Number(el.getAttribute('data-trim') ?? 0)
      a.pos.set(HALF * (u - k), 0, HALF * (-u - k))
    }
  }, -1)
  return null
}

/* ───────── 燈光與地面 ───────── */

function Lights() {
  return (
    <>
      <ambientLight intensity={0.62} />
      <hemisphereLight args={['#ffffff', '#f1dfc8', 0.38]} />
      {/* 主光：左後上方 */}
      <directionalLight position={[-10, 14, 4]} intensity={1.35} color="#fff6e6" />
      <directionalLight position={[2, 7, 12]} intensity={0.85} color="#ffffff" />
      <Environment frames={1} resolution={128} environmentIntensity={0.28}>
        <color attach="background" args={['#f3ece0']} />
        <Lightformer form="rect" intensity={2.2} color="#ffffff" scale={[12, 12, 1]} position={[0, 9, 2]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#fff1dc" scale={[8, 8, 1]} position={[-7, 3, 5]} rotation={[0, Math.PI / 3, 0]} />
      </Environment>
    </>
  )
}

/**
 * 貼在地上的柔和陰影。
 * 舞台很大、物件很少，用整片地板接即時陰影太浪費；
 * 改成每個物件腳下貼一張「往右前方拉長」的模糊影子，效果接近，成本低很多。
 */
const SHADOW_TEX: Record<string, THREE.CanvasTexture> = {}
/** 影子被光線拉長的方向與長度（貼圖座標：x 向右、y 向下 = 3D 的 +x、+z） */
const SHADOW_DIR = { x: 0.71, z: -0.29 }

function shadowTexture(shape: 'box' | 'round'): THREE.CanvasTexture {
  if (SHADOW_TEX[shape]) return SHADOW_TEX[shape]
  const S = 256
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const x = c.getContext('2d')!
  // 物件的腳印佔貼圖中央 36%，周圍留給被拉長的影子與模糊
  const half = S * 0.18
  const cx = S * 0.4
  const cy = S * 0.56
  const dx = SHADOW_DIR.x * half * 1.5
  const dy = SHADOW_DIR.z * half * 1.5
  x.filter = 'blur(9px)'
  x.fillStyle = '#fff'
  if (shape === 'round') {
    for (let i = 0; i <= 10; i++) {
      x.beginPath()
      x.arc(cx + (dx * i) / 10, cy + (dy * i) / 10, half, 0, Math.PI * 2)
      x.fill()
    }
  } else {
    for (let i = 0; i <= 10; i++) {
      x.beginPath()
      x.roundRect(cx - half + (dx * i) / 10, cy - half + (dy * i) / 10, half * 2, half * 2, half * 0.28)
      x.fill()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  SHADOW_TEX[shape] = t
  return t
}

function GroundShadow({ shape, size, opacity = 0.34 }: { shape: 'box' | 'round'; size: number; opacity?: number }) {
  const tex = useMemo(() => shadowTexture(shape), [shape])
  // 貼圖中央 36% 是腳印 → 整張貼圖要放大成 size / 0.36；再把腳印的中心對回物件中心
  const full = size / 0.36
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[full * 0.1, 0.012, -full * 0.06]} scale={[full, full, 1]} renderOrder={-1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} color="#5a442c" transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

function Floor() {
  return <IsoGrid size={44} color="#e9dfce" />
}

/* ───────── 節點 ───────── */

const TRIM: Record<NodeKind, number> = { server: 1.3, evil: 1.3, database: 1.1, shield: 0.7, gpu: 1.35, dns: 1.0, cache: 1.25, loop: 1.2, timer: 0.95, bot: 1.2, doc: 0.9, sheet: 0.9, key: 0.75, person: 0.75, cloud: 1.15 }
/** 警示光圈的半徑 */
const RING: Record<NodeKind, number> = { server: 1.25, evil: 1.25, database: 1.05, shield: 0.8, gpu: 1.45, dns: 1.0, cache: 1.2, loop: 1.15, timer: 0.9, bot: 1.15, doc: 0.95, sheet: 0.95, key: 0.8, person: 0.8, cloud: 0.9 }
/** 腳下影子的形狀與大小 */
const SHADOW: Record<NodeKind, { shape: 'box' | 'round'; size: number }> = {
  server: { shape: 'box', size: 1.7 },
  evil: { shape: 'box', size: 1.7 },
  database: { shape: 'round', size: 1.64 },
  shield: { shape: 'box', size: 0.9 },
  gpu: { shape: 'box', size: 2.1 },
  dns: { shape: 'box', size: 1.15 },
  cache: { shape: 'box', size: 1.5 },
  loop: { shape: 'round', size: 1.96 },
  timer: { shape: 'round', size: 1.0 },
  bot: { shape: 'box', size: 1.5 },
  doc: { shape: 'box', size: 1.1 },
  sheet: { shape: 'box', size: 1.1 },
  key: { shape: 'round', size: 1.1 },
  person: { shape: 'round', size: 0.95 },
  cloud: { shape: 'round', size: 1.4 },
}

function NodeBody({
  node,
  anchors,
  bouncers,
  hovered,
  onHover,
  onPick,
}: {
  node: CanvasNode
  anchors: AnchorMap
  bouncers: Map<string, Bouncer>
  hovered: boolean
  onHover: (id: string | null) => void
  onPick: (id: string) => void
}) {
  const g = useRef<THREE.Group>(null)
  const lift = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const [bounceRef, bounce] = useBounce()
  const { id, kind, tone } = node
  const phase = useMemo(() => (id.charCodeAt(0) % 7) * 0.9, [id])

  useEffect(() => {
    bouncers.set(id, bounce)
    return () => {
      bouncers.delete(id)
    }
  }, [bouncers, bounce, id])

  useFrame(({ clock }, delta) => {
    const a = anchors.get(id)
    if (g.current) {
      g.current.visible = !!a
      if (a) g.current.position.copy(a.pos)
    }
    if (lift.current) {
      // 待機時輕輕起伏，滑鼠移上去會抬起來
      const idle = Math.sin(clock.elapsedTime * 1.7 + phase) * 0.028
      lift.current.position.y = THREE.MathUtils.damp(lift.current.position.y, (hovered ? 0.16 : 0) + idle, 12, delta)
    }
    if (ring.current && ringMat.current) {
      const alert = tone === 'danger' || tone === 'safe'
      ring.current.visible = alert && node.show
      if (alert) {
        const k = (clock.elapsedTime * 0.9) % 1
        ring.current.scale.setScalar(1 + k * 0.3)
        ringMat.current.opacity = (1 - k) * 0.9
        ringMat.current.color.set(tone === 'danger' ? CLAY.red : CLAY.greenDeep)
      }
    }
  })

  const r = RING[kind]

  return (
    <group ref={g} visible={false}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} visible={false}>
        <ringGeometry args={[r * 1.04, r * 1.12, 64]} />
        <meshBasicMaterial ref={ringMat} color={INK} transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <Pop show={node.show}>
        <GroundShadow shape={SHADOW[kind].shape} size={SHADOW[kind].size} />
        <group
          onPointerOver={(e) => {
            e.stopPropagation()
            onHover(id)
          }}
          onPointerOut={() => onHover(null)}
          onClick={(e) => {
            e.stopPropagation()
            bounce.kick(1)
            onPick(id)
          }}
        >
          <group ref={lift}>
            <group ref={bounceRef}>
              {kind === 'server' && <ServerBlock busy={node.busy} />}
              {kind === 'evil' && <ServerBlock evil busy={node.busy || tone === 'danger'} />}
              {kind === 'database' && <Database tone={tone} />}
              {kind === 'gpu' && <GpuCard busy={node.busy} />}
              {kind === 'dns' && <DnsBook busy={node.busy} />}
              {kind === 'cache' && <CacheBox busy={node.busy} />}
              {kind === 'loop' && <LoopRing busy={node.busy} />}
              {kind === 'timer' && <TimerClock busy={node.busy} />}
              {kind === 'bot' && <BotHead busy={node.busy} tone={tone} />}
              {kind === 'doc' && <DocSheet busy={node.busy} tone={tone} />}
              {kind === 'sheet' && <DocSheet variant="sheet" busy={node.busy} tone={tone} />}
              {kind === 'key' && <KeyProp busy={node.busy} />}
              {kind === 'cloud' && <CloudPuff busy={node.busy} tone={tone} />}
              {kind === 'person' && (
                <group rotation={[0, Math.PI / 4, 0]} scale={1.25}>
                  <Blob variant="victim" mood={tone === 'danger' || tone === 'warn' ? 'worried' : 'idle'} />
                </group>
              )}
              {kind === 'shield' && (
                <group rotation={[0, Math.PI / 4, 0]} scale={1.15}>
                  <ShieldProp tone={tone === 'warn' ? 'yellow' : 'green'} />
                </group>
              )}
            </group>
          </group>
        </group>
      </Pop>
    </group>
  )
}

/* ───────── 地面上的線（端點每個 frame 都可能移動） ───────── */

let dashSource: HTMLCanvasElement | null = null
function dashTexture(): THREE.CanvasTexture {
  if (!dashSource) {
    dashSource = document.createElement('canvas')
    dashSource.width = 2
    dashSource.height = 16
    const x = dashSource.getContext('2d')!
    x.fillStyle = '#fff'
    x.fillRect(0, 0, 2, 9)
  }
  const t = new THREE.CanvasTexture(dashSource)
  t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  return t
}

const ARROW = (() => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.02, -0.17, 0, -0.34, 0.17, 0, -0.34], 3))
  g.computeVertexNormals()
  return g
})()

/** 依兩個定位點算出「裁切後」的線段；任一端不存在就回傳 false */
function segment(anchors: AnchorMap, from: string, to: string, A: THREE.Vector3, B: THREE.Vector3, dir: THREE.Vector3): number {
  const a = anchors.get(from)
  const b = anchors.get(to)
  if (!a || !b) return -1
  dir.copy(b.pos).sub(a.pos)
  const full = dir.length()
  if (full < 0.001) return -1
  dir.multiplyScalar(1 / full)
  const ta = Math.min(a.trim, full * 0.45)
  const tb = Math.min(b.trim, full * 0.45)
  A.copy(a.pos).addScaledVector(dir, ta)
  B.copy(b.pos).addScaledVector(dir, -tb)
  return full - ta - tb
}

function GroundLine({
  anchors,
  from,
  to,
  color,
  width,
  dashed,
  arrow,
  opacity = 1,
  visibleAt,
  time,
}: {
  anchors: AnchorMap
  from: string
  to: string
  color: string
  /** 線寬（3D 單位） */
  width: number
  dashed?: boolean
  arrow?: boolean
  opacity?: number
  /** 只在這段時間內顯示（秒） */
  visibleAt?: [number, number]
  time?: RefObject<number>
}) {
  const g = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Mesh>(null)
  const tex = useMemo(() => (dashed ? dashTexture() : null), [dashed])
  useEffect(() => () => tex?.dispose(), [tex])
  const v = useMemo(() => ({ A: new THREE.Vector3(), B: new THREE.Vector3(), dir: new THREE.Vector3() }), [])

  useFrame(() => {
    const grp = g.current
    if (!grp) return
    const len = segment(anchors, from, to, v.A, v.B, v.dir)
    let show = len > 0.05
    if (show && visibleAt && time) {
      const t = time.current ?? 0
      show = t >= visibleAt[0] && t <= visibleAt[1]
    }
    grp.visible = show
    if (!show) return
    const bodyLen = arrow ? Math.max(0.01, len - 0.3) : len
    grp.position.set(v.A.x, 0.03, v.A.z)
    grp.rotation.y = Math.atan2(v.dir.x, v.dir.z)
    if (body.current) {
      body.current.position.z = bodyLen / 2
      body.current.scale.set(width, bodyLen, 1)
    }
    if (tex) tex.repeat.set(1, bodyLen / 0.36)
    if (head.current) head.current.position.z = len - 0.02
  })

  return (
    <group ref={g} visible={false}>
      <mesh ref={body} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color={color} map={tex ?? undefined} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {arrow && (
        <mesh ref={head} geometry={ARROW}>
          <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

/* ───────── 封包：沿著地面一跳一跳前進 ───────── */

function FlowToken({
  flow,
  anchors,
  time,
  registry,
  onArrive,
}: {
  flow: CanvasFlow
  anchors: AnchorMap
  time: RefObject<number>
  registry: PinRegistry
  onArrive: (flow: CanvasFlow) => void
}) {
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const burst = useRef<THREE.Mesh>(null)
  const burstMat = useRef<THREE.MeshBasicMaterial>(null)
  const shadow = useRef<THREE.Group>(null)
  const arrived = useRef(false)
  const arrivedAt = useRef(-1)
  const entry = useMemo(() => pinEntry(registry, `tok-${flow.key}`), [registry, flow.key])
  const v = useMemo(() => ({ A: new THREE.Vector3(), B: new THREE.Vector3(), dir: new THREE.Vector3() }), [])

  useEffect(() => {
    entry.visible = false
    return () => {
      entry.visible = false
    }
  }, [entry])

  useFrame(({ clock }, delta) => {
    const t = time.current ?? 0
    const raw = (t - flow.start) / Math.max(0.0001, flow.end - flow.start)
    const len = segment(anchors, flow.from, flow.to, v.A, v.B, v.dir)
    const ok = len > 0
    const done = raw >= 1
    const moving = ok && raw > 0 && !done
    const e = 0.5 - 0.5 * Math.cos(Math.PI * THREE.MathUtils.clamp(raw, 0, 1))

    if (g.current) {
      g.current.visible = moving
      if (moving) {
        const hops = Math.max(2, Math.round(len / 1.5))
        const hop = Math.abs(Math.sin(e * Math.PI * hops))
        g.current.position.set(v.A.x + (v.B.x - v.A.x) * e, 0.4 + hop * 0.5, v.A.z + (v.B.z - v.A.z) * e)
        const squash = 1 - (1 - hop) * 0.18
        g.current.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6)
        entry.pos.set(g.current.position.x, g.current.position.y + 0.5, g.current.position.z)
        if (shadow.current) {
          shadow.current.position.set(g.current.position.x, 0, g.current.position.z)
          shadow.current.scale.setScalar(1 - hop * 0.35)
        }
      }
    }
    if (shadow.current) shadow.current.visible = moving
    entry.visible = moving
    if (spin.current) spin.current.rotation.y += delta * 2.2

    if (ok && done && !arrived.current) {
      arrived.current = true
      // 一進到這一幕就已經「結束」的封包（例如往回跳）不用再演一次抵達
      if (raw < 1.6) {
        arrivedAt.current = clock.elapsedTime
        onArrive(flow)
      }
    }
    if (!done) {
      arrived.current = false
      arrivedAt.current = -1
    }
    if (burst.current && burstMat.current) {
      const since = arrivedAt.current < 0 ? -1 : clock.elapsedTime - arrivedAt.current
      const show = ok && since >= 0 && since < 0.55
      burst.current.visible = show
      if (show) {
        const k = since / 0.55
        burst.current.position.set(v.B.x, 0.04, v.B.z)
        burst.current.scale.setScalar(0.4 + k * 1.6)
        burstMat.current.opacity = (1 - k) * 0.85
      }
    }
  })

  return (
    <group>
      <group ref={g} visible={false}>
        <group ref={spin} scale={1.25}>
          <TokenMesh kind={flow.token} />
        </group>
      </group>
      <group ref={shadow} visible={false}>
        <GroundShadow shape="round" size={0.46} opacity={0.3} />
      </group>
      <mesh ref={burst} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.42, 0.54, 40]} />
        <meshBasicMaterial ref={burstMat} color={TOKEN_COLOR[flow.token]} transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* 封包飛行時，腳下的路線 */}
      <GroundLine anchors={anchors} from={flow.from} to={flow.to} color={INK} width={0.055} arrow visibleAt={[flow.start - 0.25, flow.end + 0.45]} time={time} />
    </group>
  )
}

/* ───────── 對外元件 ───────── */

export interface SceneCanvasProps {
  rootRef: RefObject<HTMLElement | null>
  /** 每次版面可能改變時 +1 */
  version: RefObject<number>
  /** 使用者拖曳 / 縮放後的視角 */
  view: RefObject<SceneView>
  /** 沒有縮放時，1 個 3D 單位 = 幾個像素 */
  zoom: number
  nodes: CanvasNode[]
  flows: CanvasFlow[]
  links: CanvasLink[]
  time: RefObject<number>
  registry: PinRegistry
  active: boolean
  hovered: string | null
  onHover: (id: string | null) => void
  onPick: (id: string) => void
}

function Content({ rootRef, version, view, zoom, nodes, flows, links, time, registry, hovered, onHover, onPick }: Omit<SceneCanvasProps, 'active'>) {
  const anchors = useMemo<AnchorMap>(() => new Map(), [])
  const bouncers = useMemo(() => new Map<string, Bouncer>(), [])
  const cam = useRef<CamState>({ zoom: 0, u: 0, v: 0 })

  const onArrive = (flow: CanvasFlow) => {
    bouncers.get(flow.to)?.kick(0.8)
    // 抵達的是視窗上的連接埠 → 讓它閃一下
    const el = anchors.get(flow.to)?.el
    if (el instanceof HTMLElement && el.classList.contains('port')) {
      el.classList.remove('hit')
      void el.offsetWidth
      el.classList.add('hit')
    }
  }

  return (
    <>
      <Rig zoom={zoom} view={view} cam={cam} />
      <AnchorTracker rootRef={rootRef} anchors={anchors} cam={cam} version={version} />
      <Lights />
      <Floor />
      {nodes.map((n) => (
        <NodeBody key={n.id} node={n} anchors={anchors} bouncers={bouncers} hovered={hovered === n.id} onHover={onHover} onPick={onPick} />
      ))}
      {links.map((l) => (
        <GroundLine
          key={`${l.from}>${l.to}`}
          anchors={anchors}
          from={l.from}
          to={l.to}
          color={l.kind === 'zoom' ? '#b9ae9d' : '#a2978a'}
          width={l.kind === 'zoom' ? 0.04 : 0.05}
          dashed
        />
      ))}
      {flows.map((f) => (
        <FlowToken key={f.key} flow={f} anchors={anchors} time={time} registry={registry} onArrive={onArrive} />
      ))}
      <PinProjector registry={registry} />
    </>
  )
}

export function SceneCanvas({ active, ...rest }: SceneCanvasProps) {
  return (
    <Canvas
      orthographic
      flat
      dpr={[1, 2]}
      frameloop={active ? 'always' : 'never'}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [30, 30, 30], zoom: rest.zoom, near: -200, far: 400 }}
      fallback={<div className="clay-fallback">這個區塊需要 WebGL 才能顯示 3D 動畫。</div>}
    >
      <Suspense fallback={null}>
        <Content {...rest} />
      </Suspense>
    </Canvas>
  )
}

// 讓節點的裁切半徑可以在 DOM 那邊共用
export { TRIM as NODE_TRIM }
