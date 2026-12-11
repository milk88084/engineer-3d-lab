import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { ClayStage } from './ClayStage'
import type { FitPoint, StagePad } from './ClayStage'
import { CLAY, INK, TOKEN_COLOR } from './palette'
import type { TokenKind } from './palette'
import { Blob, Database, Laptop, Platform, Pop, ServerBlock, ShieldProp, TokenMesh, useBounce } from './parts'
import type { Bouncer, ScreenState } from './parts'
import { Pin, createPinRegistry, pinEntry } from './pins'
import type { PinRegistry } from './pins'

/* ═══════════════════════════════════════════════════════════════
   Diagram：通用的「節點 + 連線 + 封包」3D 示意圖。
   課程只需要提供資料（有哪些節點、這一步誰傳了什麼給誰），
   不需要自己寫 3D。之後新增 CSRF、SQL Injection 這類主題可以直接重用。
   ═══════════════════════════════════════════════════════════════ */

export type NodeKind = 'user' | 'attacker' | 'server' | 'evil' | 'database'

export interface NodeSpec {
  id: string
  kind: NodeKind
  /** 地面座標 [x, z] */
  at: [number, number]
  name: string
  /** 點擊節點時顯示的一句話說明 */
  info: string
}

export type NodeTone = 'idle' | 'danger' | 'safe' | 'warn'

export interface Badge {
  text: string
  tone: 'pink' | 'yellow' | 'green' | 'lav' | 'blue'
}

export interface ShieldSpec {
  id: string
  /** 立在哪個節點旁邊 */
  at: string
  side: 'left' | 'right' | 'front'
  label: string
  tone?: 'green' | 'yellow'
}

export interface DiagramWorld {
  /** 目前出現在場上的節點 */
  show: string[]
  tone: Record<string, NodeTone>
  badge: Record<string, Badge | null>
  /** 筆電螢幕上的畫面 */
  screen: Record<string, ScreenState>
  shields: ShieldSpec[]
}

export interface FlowSpec {
  id: string
  from: string
  to: string
  token: TokenKind
  label?: string
  /** 在這一步的進度（0~1）中，何時出發、何時抵達 */
  start?: number
  end?: number
}

export interface Bubble {
  at: string
  text: string
}

/** 把多個狀態補丁依序疊起來 */
export function mergeWorld(base: DiagramWorld, ...patches: (Partial<DiagramWorld> | undefined)[]): DiagramWorld {
  let w = base
  for (const p of patches) {
    if (!p) continue
    w = {
      show: p.show ?? w.show,
      tone: p.tone ? { ...w.tone, ...p.tone } : w.tone,
      badge: p.badge ? { ...w.badge, ...p.badge } : w.badge,
      screen: p.screen ? { ...w.screen, ...p.screen } : w.screen,
      shields: p.shields ?? w.shields,
    }
  }
  return w
}

const METRIC: Record<NodeKind, { r: number; h: number; trim: number }> = {
  user: { r: 1.9, h: 1.75, trim: 1.75 },
  attacker: { r: 1.9, h: 1.75, trim: 1.75 },
  server: { r: 1.2, h: 1.65, trim: 1.25 },
  evil: { r: 1.2, h: 1.95, trim: 1.25 },
  database: { r: 1.05, h: 1.5, trim: 1.1 },
}

const SQ = Math.SQRT1_2

/* ───────────── 3D：節點 ───────────── */

function NodeBody({
  spec,
  tone,
  screen,
  focused,
  hovered,
  bouncers,
  onHover,
  onPick,
}: {
  spec: NodeSpec
  tone: NodeTone
  screen: ScreenState
  focused: boolean
  hovered: boolean
  bouncers: Map<string, Bouncer>
  onHover: (id: string | null) => void
  onPick: (id: string) => void
}) {
  const [bounceRef, bounce] = useBounce()
  const lift = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)

  useEffect(() => {
    bouncers.set(spec.id, bounce)
    return () => {
      bouncers.delete(spec.id)
    }
  }, [bouncers, bounce, spec.id])

  useFrame(({ clock }, delta) => {
    if (lift.current) {
      lift.current.position.y = THREE.MathUtils.damp(lift.current.position.y, hovered ? 0.14 : 0, 12, delta)
    }
    if (ring.current && ringMat.current) {
      const t = clock.elapsedTime
      // 只有「危險 / 安全」才畫光環，平常保持畫面乾淨
      const alert = tone === 'danger' || tone === 'safe'
      ring.current.visible = alert
      if (alert) {
        const k = (t * 0.9) % 1
        ring.current.scale.setScalar(1 + k * 0.28)
        ringMat.current.opacity = (1 - k) * 0.9
        ringMat.current.color.set(tone === 'danger' ? CLAY.red : CLAY.greenDeep)
      }
    }
  })

  const m = METRIC[spec.kind]
  const kind = spec.kind

  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover(spec.id)
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation()
        bounce.kick(1)
        onPick(spec.id)
      }}
    >
      {/* 地面光環：這一步的主角 / 危險 / 安全 */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} visible={false}>
        <ringGeometry args={[m.r * 1.02, m.r * 1.09, 72]} />
        <meshBasicMaterial ref={ringMat} color={INK} transparent opacity={0.2} depthWrite={false} />
      </mesh>

      <group ref={lift}>
        <group ref={bounceRef}>
          {(kind === 'user' || kind === 'attacker') && (
            <>
              <Platform color={kind === 'attacker' ? '#e9e1f0' : CLAY.cream} />
              <group position={[-0.5, 0.3, 0.1]} rotation={[0, 0.2, 0]}>
                <Laptop screen={screen} dark={kind === 'attacker'} />
              </group>
              <group position={[0.86, 0.3, -0.3]} rotation={[0, Math.PI / 4, 0]}>
                <Blob variant={kind === 'attacker' ? 'attacker' : 'victim'} mood={tone === 'danger' ? 'worried' : 'idle'} />
              </group>
            </>
          )}
          {kind === 'server' && <ServerBlock busy={focused} />}
          {kind === 'evil' && <ServerBlock evil busy={tone === 'danger'} />}
          {kind === 'database' && <Database tone={tone} />}
        </group>
      </group>
    </group>
  )
}

/* ───────────── 3D：地面連線 ───────────── */

function trimmed(a: NodeSpec, b: NodeSpec): { from: THREE.Vector3; to: THREE.Vector3; dir: THREE.Vector3; len: number } {
  const A = new THREE.Vector3(a.at[0], 0, a.at[1])
  const B = new THREE.Vector3(b.at[0], 0, b.at[1])
  const dir = B.clone().sub(A).normalize()
  const from = A.clone().addScaledVector(dir, METRIC[a.kind].trim)
  const to = B.clone().addScaledVector(dir, -METRIC[b.kind].trim)
  return { from, to, dir, len: from.distanceTo(to) }
}

function GroundLink({ a, b, active }: { a: NodeSpec; b: NodeSpec; active: boolean }) {
  const { from, to, dir } = useMemo(() => trimmed(a, b), [a, b])
  const y = 0.035
  // 箭頭：平貼地面的三角形
  const head = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.02, -0.17, 0, -0.34, 0.17, 0, -0.34], 3))
    g.computeVertexNormals()
    return g
  }, [])
  const end = useMemo(() => to.clone().addScaledVector(dir, -0.02), [to, dir])
  return (
    <group>
      <Line
        points={[
          [from.x, y, from.z],
          [to.x - dir.x * (active ? 0.3 : 0), y, to.z - dir.z * (active ? 0.3 : 0)],
        ]}
        color={active ? INK : '#b9ae9d'}
        lineWidth={active ? 2.4 : 1.6}
        dashed={!active}
        dashSize={0.2}
        gapSize={0.16}
      />
      {active && (
        <mesh geometry={head} position={[end.x, y, end.z]} rotation={[0, Math.atan2(dir.x, dir.z), 0]}>
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

/* ───────────── 3D：跳著走的封包 ───────────── */

function FlowToken({
  spec,
  a,
  b,
  progress,
  registry,
  onArrive,
}: {
  spec: FlowSpec
  a: NodeSpec
  b: NodeSpec
  progress: RefObject<number>
  registry: PinRegistry
  onArrive: (to: string, token: TokenKind) => void
}) {
  const { from, to, len } = useMemo(() => trimmed(a, b), [a, b])
  const hops = Math.max(2, Math.round(len / 1.45))
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const burst = useRef<THREE.Mesh>(null)
  const burstMat = useRef<THREE.MeshBasicMaterial>(null)
  const arrived = useRef(false)
  const arrivedAt = useRef(-1)
  const pinId = `tok-${spec.id}`
  const entry = useMemo(() => pinEntry(registry, pinId), [registry, pinId])

  useEffect(() => {
    entry.visible = false
    return () => {
      entry.visible = false
    }
  }, [entry])

  useFrame(({ clock }, delta) => {
    const p = progress.current ?? 0
    const t0 = spec.start ?? 0.08
    const t1 = spec.end ?? 0.9
    const raw = (p - t0) / Math.max(0.0001, t1 - t0)
    const started = raw > 0
    const done = raw >= 1
    const e = 0.5 - 0.5 * Math.cos(Math.PI * THREE.MathUtils.clamp(raw, 0, 1))

    const moving = started && !done
    if (g.current) {
      g.current.visible = moving
      if (moving) {
        const hop = Math.abs(Math.sin(e * Math.PI * hops))
        g.current.position.set(from.x + (to.x - from.x) * e, 0.36 + hop * 0.46, from.z + (to.z - from.z) * e)
        // 落地時壓扁一點
        const squash = 1 - (1 - hop) * 0.18
        g.current.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6)
        entry.pos.set(g.current.position.x, g.current.position.y + 0.42, g.current.position.z)
      }
    }
    entry.visible = moving
    if (spin.current) spin.current.rotation.y += delta * 2.2

    if (done && !arrived.current) {
      arrived.current = true
      arrivedAt.current = clock.elapsedTime
      onArrive(spec.to, spec.token)
    }
    if (!done) {
      arrived.current = false
      arrivedAt.current = -1
    }
    if (burst.current && burstMat.current) {
      const since = arrivedAt.current < 0 ? -1 : clock.elapsedTime - arrivedAt.current
      const show = since >= 0 && since < 0.55
      burst.current.visible = show
      if (show) {
        const k = since / 0.55
        burst.current.scale.setScalar(0.4 + k * 1.5)
        burstMat.current.opacity = (1 - k) * 0.85
      }
    }
  })

  return (
    <group>
      <group ref={g} visible={false}>
        <group ref={spin}>
          <TokenMesh kind={spec.token} />
        </group>
      </group>
      <mesh ref={burst} rotation={[-Math.PI / 2, 0, 0]} position={[to.x, 0.04, to.z]} visible={false}>
        <ringGeometry args={[0.42, 0.52, 40]} />
        <meshBasicMaterial ref={burstMat} color={TOKEN_COLOR[spec.token]} transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

/* ───────────── 3D 場景 ───────────── */

function shieldOffset(side: ShieldSpec['side'], d: number): [number, number] {
  if (side === 'left') return [-SQ * d, SQ * d]
  if (side === 'right') return [SQ * d, -SQ * d]
  return [SQ * d, SQ * d]
}

interface Diagram3DProps {
  nodes: NodeSpec[]
  world: DiagramWorld
  flows: FlowSpec[]
  /** 之前的步驟走過的連線（畫成淡淡的虛線） */
  history: [string, string][]
  progress: RefObject<number>
  focus: string[]
  registry: PinRegistry
  hovered: string | null
  onHover: (id: string | null) => void
  onPick: (id: string) => void
}

function Diagram3D({ nodes, world, flows, history, progress, focus, registry, hovered, onHover, onPick }: Diagram3DProps) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])
  const bouncers = useMemo(() => new Map<string, Bouncer>(), [])

  const links = useMemo(() => {
    const seen = new Map<string, { a: NodeSpec; b: NodeSpec; active: boolean }>()
    const key = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`)
    for (const [x, y] of history) {
      const a = byId.get(x)
      const b = byId.get(y)
      if (a && b && world.show.includes(x) && world.show.includes(y)) seen.set(key(x, y), { a, b, active: false })
    }
    for (const f of flows) {
      const a = byId.get(f.from)
      const b = byId.get(f.to)
      if (a && b) seen.set(key(f.from, f.to), { a, b, active: true })
    }
    return [...seen.entries()]
  }, [history, flows, byId, world.show])

  const onArrive = (to: string) => bouncers.get(to)?.kick(0.8)

  return (
    <>
      {nodes.map((n) => (
        <Pop key={n.id} show={world.show.includes(n.id)} position={[n.at[0], 0, n.at[1]]}>
          <NodeBody
            spec={n}
            tone={world.tone[n.id] ?? 'idle'}
            screen={world.screen[n.id] ?? (n.kind === 'attacker' ? 'dark' : 'page')}
            focused={focus.includes(n.id)}
            hovered={hovered === n.id}
            bouncers={bouncers}
            onHover={onHover}
            onPick={onPick}
          />
        </Pop>
      ))}

      {links.map(([k, l]) => (
        <GroundLink key={k} a={l.a} b={l.b} active={l.active} />
      ))}

      {flows.map((f) => {
        const a = byId.get(f.from)
        const b = byId.get(f.to)
        if (!a || !b) return null
        return <FlowToken key={f.id} spec={f} a={a} b={b} progress={progress} registry={registry} onArrive={onArrive} />
      })}

      {world.shields.map((s) => {
        const n = byId.get(s.at)
        if (!n) return null
        const [dx, dz] = shieldOffset(s.side, METRIC[n.kind].r + 0.75)
        return (
          <Pop key={s.id} show position={[n.at[0] + dx, 0, n.at[1] + dz]} rotation={[0, Math.PI / 4, 0]}>
            <ShieldProp tone={s.tone ?? 'green'} />
          </Pop>
        )
      })}
    </>
  )
}

/* ───────────── DOM：釘在場景上的標籤 ───────────── */

const KIND_ICON: Record<NodeKind, ReactNode> = {
  user: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="8" r="4.2" />
      <path d="M3.5 21c.6-4.6 4-7 8.5-7s7.900 2.400 8.500 7z" />
    </svg>
  ),
  attacker: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5 3l3.500 4.500h7L19 3l1 7.500c0 6-3.500 10.500-8 10.500s-8-4.500-8-10.500z" />
    </svg>
  ),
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
}

function DiagramPins({
  nodes,
  world,
  flows,
  bubble,
  hovered,
  picked,
  stepKey,
}: {
  nodes: NodeSpec[]
  world: DiagramWorld
  flows: FlowSpec[]
  bubble?: Bubble
  hovered: string | null
  picked: string | null
  stepKey: string
}) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])
  const visible = nodes.filter((n) => world.show.includes(n.id))
  const bubbleNode = bubble ? byId.get(bubble.at) : undefined
  const pickedNode = picked ? byId.get(picked) : undefined

  return (
    <>
      {visible.map((n) => {
        const m = METRIC[n.kind]
        const k = (m.r * 0.78 + 0.2) * SQ
        const badge = world.badge[n.id]
        return (
          <div key={n.id}>
            <Pin id={`name-${n.id}`} at={[n.at[0] + k, 0, n.at[1] + k]} className={`pin-name${hovered === n.id ? ' hot' : ''}${n.kind === 'attacker' || n.kind === 'evil' ? ' bad' : ''}`}>
              {KIND_ICON[n.kind]}
              {n.name}
            </Pin>
            {badge && (
              <Pin id={`badge-${n.id}`} at={[n.at[0], m.h + 0.35, n.at[1]]} className={`pin-badge pill ${badge.tone}`} key={`${n.id}-${badge.text}`}>
                {badge.text}
              </Pin>
            )}
          </div>
        )
      })}

      {world.shields.map((s) => {
        const n = byId.get(s.at)
        if (!n) return null
        const [dx, dz] = shieldOffset(s.side, METRIC[n.kind].r + 0.75)
        return (
          <Pin key={s.id} id={`shield-${s.id}`} at={[n.at[0] + dx, 1.75, n.at[1] + dz]} className={`pin-badge pill ${s.tone === 'yellow' ? 'yellow' : 'green'}`}>
            {s.label}
          </Pin>
        )
      })}

      {flows.map((f) =>
        f.label ? (
          <Pin key={f.id} id={`tok-${f.id}`} dynamic className={`pin-token ${f.token}`}>
            {f.label}
          </Pin>
        ) : null,
      )}

      {bubble && bubbleNode && world.show.includes(bubbleNode.id) && (
        <Pin
          key={`bubble-${stepKey}`}
          id="bubble"
          at={[bubbleNode.at[0], METRIC[bubbleNode.kind].h + (world.badge[bubbleNode.id] ? 1.05 : 0.5), bubbleNode.at[1]]}
          className="pin-bubble"
        >
          {bubble.text}
        </Pin>
      )}

      {pickedNode && world.show.includes(pickedNode.id) && (
        <Pin key={`info-${pickedNode.id}`} id="info" at={[pickedNode.at[0], METRIC[pickedNode.kind].h + 0.4, pickedNode.at[1]]} className="pin-info">
          <b>{pickedNode.name}</b>
          {pickedNode.info}
        </Pin>
      )}
    </>
  )
}

/* ───────────── 對外：整個示意圖舞台 ───────────── */

interface DiagramStageProps {
  nodes: NodeSpec[]
  world: DiagramWorld
  flows: FlowSpec[]
  history: [string, string][]
  progress: RefObject<number>
  focus: string[]
  bubble?: Bubble
  /** 目前步驟的 id（換步驟時用來重播進場動畫） */
  stepKey: string
  pad?: Partial<StagePad>
  /** 疊在舞台上的介面（狀態格、圖例、按鈕） */
  chrome?: ReactNode
  ariaLabel?: string
}

export function DiagramStage({ nodes, world, flows, history, progress, focus, bubble, stepKey, pad, chrome, ariaLabel }: DiagramStageProps) {
  const registry = useMemo(() => createPinRegistry(), [])
  const [hovered, setHovered] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  // 換步驟時收起說明卡
  useEffect(() => setPicked(null), [stepKey])
  // 說明卡幾秒後自動收起
  useEffect(() => {
    if (!picked) return
    const t = window.setTimeout(() => setPicked(null), 4200)
    return () => window.clearTimeout(t)
  }, [picked])

  const fit = useMemo<FitPoint[]>(
    () =>
      nodes
        .filter((n) => world.show.includes(n.id))
        .map((n) => ({ x: n.at[0], z: n.at[1], r: METRIC[n.kind].r + 0.35, h: METRIC[n.kind].h + 1.15 })),
    [nodes, world.show],
  )

  return (
    <ClayStage
      fit={fit}
      pad={pad}
      registry={registry}
      ariaLabel={ariaLabel}
      className={hovered ? 'hovering' : undefined}
      overlay={
        <>
          <DiagramPins nodes={nodes} world={world} flows={flows} bubble={picked ? undefined : bubble} hovered={hovered} picked={picked} stepKey={stepKey} />
          {chrome}
        </>
      }
    >
      <Diagram3D
        nodes={nodes}
        world={world}
        flows={flows}
        history={history}
        progress={progress}
        focus={focus}
        registry={registry}
        hovered={hovered}
        onHover={setHovered}
        onPick={(id) => setPicked((cur) => (cur === id ? null : id))}
      />
    </ClayStage>
  )
}
